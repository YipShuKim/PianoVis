import { common } from '@kit.AbilityKit';
import { display, window } from '@kit.ArkUI';
import { deviceInfo } from '@kit.BasicServicesKit';
import { hilog } from '@kit.PerformanceAnalysisKit';
import {
  AdaptiveLayoutMetrics,
  CreaseRectVp,
  EdgeInsetsVp,
  ZERO_INSETS_VP
} from '../app/AdaptiveLayoutMetrics';
import { resolvePianoTheme } from '../app/Theme';
import { AppLanguage, AppLanguageStore } from '../app/AppLanguage';
import { AVSessionController } from '../audio/AVSessionController';
import { PianoAudioController } from '../audio/PianoAudioController';
import { AppStateSnapshot, AppStore } from '../engine/AppStore';
import { HandPlanner } from '../engine/HandPlanner';
import { LeadMelodyExtractor, LeadMelodyNote } from '../engine/LeadMelodyExtractor';
import {
  NoteEvent,
  PedalEvent,
  CameraPreset,
  getSongDisplayArtist,
  HandPracticeMode,
  KeyLabelMode,
  NoteBadgeMode,
  PlannedSongHands,
  SolfegeSystem,
  SongCatalogEntry,
  SongPreview,
  VisualMode,
  VocalSolfegeMode
} from '../model/PianoModels';
import { SheetMusicView } from '../sheet/SheetMusicView';
import { createEmptySheetScore, SheetOverlayState, SheetScoreData } from '../sheet/SheetTypes';
import { PianoStage3DView } from '../stage3d/PianoStage3DView';
import {
  createEmptyStage3DSnapshot,
  DEFAULT_STAGE3D_SETTINGS,
  Stage3DSettings,
  Stage3DSnapshot
} from '../stage3d/Stage3DTypes';
import {
  createEmptyPianoVisUiState,
  PianoVisRoot,
  PianoVisUiCallbacks,
  PianoVisUiState,
  UiActiveSheet,
  UiCameraPreset,
  UiDifficultyFilter,
  UiGroupMode,
  UiHandMode,
  UiKeyFilter,
  UiKeyLabelMode,
  UiLibraryImportMode,
  UiNoteBadgeMode,
  UiPlayOrderMode,
  UiRoute,
  UiSettingsPreset,
  UiSolfegeSystem,
  UiSongCategory,
  UiSongItem,
  UiSortMode,
  UiViewMode,
  UiVocalMode
} from '../views/PianoVisRoot';
import {
  buildSheetOverlayState,
  buildSheetScoreData,
  buildStage3DSettings,
  buildStage3DSnapshot,
  buildUiStateFromAppSnapshot,
  createHarmonyAudioDelegate,
  fromUiGroupMode,
  fromUiImportMode,
  fromUiKeyFilter,
  fromUiPlayOrderMode,
  fromUiSettingsPreset,
  fromUiSortMode,
  preloadVisiblePreviews
} from './HarmonyAppBridge';

const LOG_DOMAIN = 0x0001;
const LOG_TAG = 'PianoVisIndex';

function createInitialUiState(): PianoVisUiState {
  const s = createEmptyPianoVisUiState();
  s.isCatalogLoaded = false;
  return s;
}

@Entry
@Component
struct Index {
  @StorageProp('isDarkMode') @Watch('onSystemThemeChanged') isDarkMode: boolean = true;
  @StorageProp('isAppInForeground') @Watch('onForegroundChanged') isAppInForeground: boolean = true;
  @StorageProp('pianovisTestMuted') testMuted: boolean = false;
  @StorageProp('viewportWidthVp') viewportWidthVp: number = 390;
  @StorageProp('viewportHeightVp') viewportHeightVp: number = 844;
  @StorageProp('safeAreaInsetsVp') safeAreaInsetsVp: EdgeInsetsVp = ZERO_INSETS_VP;
  @StorageProp('foldStatus') foldStatus: display.FoldStatus = display.FoldStatus.FOLD_STATUS_UNKNOWN;
  @StorageProp('creaseRectsVp') creaseRectsVp: CreaseRectVp[] = [];
  @StorageProp('pendingImportUri') @Watch('onPendingImportUriChanged') pendingImportUri: string = '';

  private readonly store: AppStore = AppStore.shared;
  private readonly audio: PianoAudioController = PianoAudioController.getShared();
  private readonly avSession: AVSessionController = AVSessionController.getShared();
  private readonly previewCache: Map<string, SongPreview> = new Map<string, SongPreview>();
  private languageStore: AppLanguageStore = new AppLanguageStore();
  private stateListener?: (snap: AppStateSnapshot) => void;
  private currentSnapshot?: AppStateSnapshot;
  private currentSongId: string = '';
  private currentHandMode: HandPracticeMode = HandPracticeMode.Both;
  private currentHandPlan?: PlannedSongHands;
  private currentLeadNotes: LeadMelodyNote[] = [];
  private waveformBars: number[] = [];
  private waveformPedal: number[] = [];
  private frameTimerId?: number;
  private previewBatchTimerId?: number;
  private previewQueueTimerId?: number;
  private previewPendingIds: Set<string> = new Set<string>();
  private previewRevision: number = 0;
  private previewLoadGen: number = 0;
  private lastPreviewKey: string = '';
  private manualActiveNotes: number[] = [];
  private isStoreInitialized: boolean = false;
  private lastSyncedBarDark?: boolean;
  private hostContext?: common.UIAbilityContext;

  @State private uiState: PianoVisUiState = createInitialUiState();
  @State private route: UiRoute = 'home';
  @State private previousRoute: UiRoute = 'home';
  @State private activeSheet: UiActiveSheet = 'none';
  @State private composerName: string = '';
  @State private composerKey: string = '';
  @State private manualPedal: boolean = false;
  @State private cameraAdjusted: boolean = false;
  @State private cameraResetNonce: number = 0;
  @State private fps: number = 60;
  @State private stageSnapshot: Stage3DSnapshot = createEmptyStage3DSnapshot();
  @State private stageSettings: Stage3DSettings = DEFAULT_STAGE3D_SETTINGS;
  @State private sheetScore: SheetScoreData = createEmptySheetScore();
  @State private sheetOverlay: SheetOverlayState = { currentTimeSec: 0, isActive: false };

  aboutToAppear(): void {
    const hostContext = this.getUIContext().getHostContext() as common.UIAbilityContext | undefined;
    this.hostContext = hostContext;
    this.audio.setTestMuted(this.testMuted);
    this.avSession.setTestMuted(this.testMuted);
    this.audio.init(48000);

    if (hostContext !== undefined) {
      this.languageStore = new AppLanguageStore(hostContext.resourceManager);
      this.audio.loadSamplesFromRawfile(hostContext.resourceManager);
      this.avSession.initialize(hostContext, {
        onPlay: () => this.store.play(),
        onPause: () => this.store.pause(),
        onNext: () => { this.store.playlistNext(true).catch(() => {}); },
        onPrevious: () => { this.store.playlistPrev().catch(() => {}); },
        onSeek: (posSec: number) => this.store.seekToTimeSeconds(posSec)
      }).catch(() => {});
    }

    this.store.setAudioEngineDelegate(createHarmonyAudioDelegate(this.audio, this.avSession, this.store));
    this.stateListener = (snap: AppStateSnapshot): void => {
      this.handleStoreSnapshot(snap);
    };
    this.store.subscribe(this.stateListener);

    if (hostContext !== undefined) {
      this.store.initialize(hostContext).then(() => {
        this.isStoreInitialized = true;
        const snap = this.store.getStateSnapshot();
        hilog.info(
          LOG_DOMAIN,
          LOG_TAG,
          'Store initialized: catalog=%{public}d imported=%{public}d loaded=%{public}s err=%{public}s',
          snap.catalogEntries.length,
          snap.importedEntries.length,
          String(snap.isCatalogLoaded),
          snap.loadError ?? ''
        );
        this.handleStoreSnapshot(snap);
        this.consumePendingImportUri();
        this.schedulePreviewBatchLoad(snap.filteredEntries);
      }).catch((err: Object) => {
        hilog.error(LOG_DOMAIN, LOG_TAG, 'Store initialize failed: %{public}s', String(err));
      });
    }
  }

  aboutToDisappear(): void {
    this.stopFrameLoop();
    this.stopPreviewBatchLoad();
    if (this.stateListener !== undefined) {
      this.store.unsubscribe(this.stateListener);
      this.stateListener = undefined;
    }
    this.audio.stop(false);
    this.avSession.release();
  }

  private onSystemThemeChanged(): void {
    this.store.setDarkTheme(this.isDarkMode);
    this.syncSystemBarStyle(this.isDarkMode);
  }

  private onPendingImportUriChanged(): void {
    if (this.isStoreInitialized) {
      this.consumePendingImportUri();
    }
  }

  private consumePendingImportUri(): void {
    const uri = (AppStorage.get<string>('pendingImportUri') ?? '').trim();
    if (uri.length === 0) {
      return;
    }
    AppStorage.setOrCreate('pendingImportUri', '');
    const lower = uri.toLowerCase();
    const isMidi = lower.endsWith('.mid') || lower.endsWith('.midi');
    const isLibrary = lower.endsWith('.pianodb') || lower.endsWith('.sqlite') || lower.endsWith('.db');
    if (isMidi) {
      this.store.importMidiFromUri(uri).then((entry) => {
        if (entry !== undefined) {
          this.refreshUi();
        }
      }).catch(() => {});
    } else if (isLibrary) {
      this.store.importLibraryFromUri(uri).then(() => {
        this.refreshUi();
      }).catch(() => {});
    }
  }

  private syncSystemBarStyle(isDark: boolean): void {
    if (this.lastSyncedBarDark === isDark || this.hostContext === undefined || deviceInfo.deviceType === '2in1') {
      return;
    }
    this.lastSyncedBarDark = isDark;
    window.getLastWindow(this.hostContext).then((win) => {
      const barProps: window.SystemBarProperties = {
        statusBarColor: '#00000000',
        navigationBarColor: '#00000000',
        statusBarContentColor: isDark ? '#F6F2E9' : '#1B1813',
        navigationBarContentColor: isDark ? '#F6F2E9' : '#1B1813'
      };
      win.setWindowSystemBarProperties(barProps).catch(() => {});
    }).catch(() => {});
  }

  private onForegroundChanged(): void {
    this.store.setBackgroundMode(!this.isAppInForeground);
    if (!this.isAppInForeground) {
      this.stopFrameLoop();
    } else if (this.currentSnapshot?.playbackSnapshot.isPlaying === true) {
      this.startFrameLoop();
    }
    this.syncRenderModels();
  }

  private stopPreviewBatchLoad(): void {
    this.previewLoadGen += 1;
    if (this.previewBatchTimerId !== undefined) {
      clearTimeout(this.previewBatchTimerId);
      this.previewBatchTimerId = undefined;
    }
    if (this.previewQueueTimerId !== undefined) {
      clearTimeout(this.previewQueueTimerId);
      this.previewQueueTimerId = undefined;
    }
  }

  private requestSongPreview(songId: string): void {
    if (songId.length === 0 || this.previewCache.has(songId) || this.previewPendingIds.has(songId)) {
      return;
    }
    this.previewPendingIds.add(songId);
    if (this.previewQueueTimerId !== undefined) {
      return;
    }
    this.previewQueueTimerId = setTimeout(() => {
      this.previewQueueTimerId = undefined;
      const batchIds: string[] = Array.from(this.previewPendingIds);
      this.previewPendingIds.clear();
      const entries: SongCatalogEntry[] = [];
      for (let i = 0; i < batchIds.length; i++) {
        const e = this.findCatalogEntry(batchIds[i]);
        if (e !== undefined && !this.previewCache.has(e.id)) {
          entries.push(e);
        }
      }
      if (entries.length === 0) {
        return;
      }
      preloadVisiblePreviews(entries, this.previewCache, entries.length).then((loaded) => {
        if (loaded && this.currentSnapshot !== undefined) {
          this.previewRevision += 1;
          this.handleStoreSnapshot(this.currentSnapshot);
        }
      }).catch((err: Object) => {
        hilog.error(LOG_DOMAIN, LOG_TAG, 'Lazy preview load failed: %{public}s', String(err));
      });
    }, 60);
  }

  private schedulePreviewBatchLoad(entries: ReadonlyArray<SongCatalogEntry>): void {
    if (entries.length === 0) {
      return;
    }
    const key = `${entries.length}:${entries[0].id}:${entries[entries.length - 1].id}`;
    if (key === this.lastPreviewKey) {
      return;
    }
    this.lastPreviewKey = key;
    this.stopPreviewBatchLoad();
    const gen = this.previewLoadGen;
    const missing: SongCatalogEntry[] = [];
    for (let i = 0; i < entries.length; i++) {
      if (!this.previewCache.has(entries[i].id)) {
        missing.push(entries[i]);
      }
    }
    if (missing.length === 0) {
      return;
    }
    // Load only the visible initial window (<= 24 cards) to avoid 25x full-catalog @Prop clones.
    const windowSize = Math.min(missing.length, 24);
    const slice = missing.slice(0, windowSize);
    preloadVisiblePreviews(slice, this.previewCache, windowSize).then((loaded) => {
      if (gen !== this.previewLoadGen) {
        return;
      }
      hilog.info(
        LOG_DOMAIN,
        LOG_TAG,
        'Preview window loaded: requested=%{public}d loaded=%{public}s cache=%{public}d',
        slice.length,
        String(loaded),
        this.previewCache.size
      );
      if (loaded && this.currentSnapshot !== undefined) {
        this.previewRevision += 1;
        this.handleStoreSnapshot(this.currentSnapshot);
      }
    }).catch((err: Object) => {
      hilog.error(LOG_DOMAIN, LOG_TAG, 'Preview window load failed: %{public}s', String(err));
    });
  }

  private startFrameLoop(): void {
    if (this.frameTimerId !== undefined) {
      return;
    }
    this.frameTimerId = setInterval(() => {
      if (this.isAppInForeground && this.store.playbackEngine.isPlaying) {
        this.store.playbackEngine.stepExternalClock(Date.now() / 1000.0);
      } else {
        this.stopFrameLoop();
      }
    }, 33);
  }

  private stopFrameLoop(): void {
    if (this.frameTimerId !== undefined) {
      clearInterval(this.frameTimerId);
      this.frameTimerId = undefined;
    }
  }

  private handleStoreSnapshot(snap: AppStateSnapshot): void {
    this.currentSnapshot = snap;
    AppStorage.setOrCreate('isDarkMode', snap.isDarkTheme);
    AppStorage.setOrCreate('appLanguage', snap.language);
    this.syncSystemBarStyle(snap.isDarkTheme);

    const nextSongId = snap.selectedSong?.meta.id ?? '';
    const nextHandMode = snap.settings.handMode;
    if (nextSongId !== this.currentSongId || nextHandMode !== this.currentHandMode) {
      const songChanged = nextSongId !== this.currentSongId;
      this.currentSongId = nextSongId;
      this.currentHandMode = nextHandMode;
      if (snap.selectedSong !== undefined) {
        this.currentHandPlan = HandPlanner.computeAndCachePlan(
          snap.selectedSong.meta.id,
          snap.selectedSong.meta.bpm,
          snap.selectedSong.score.notes,
          snap.selectedSong.score.pedalEvents,
          nextHandMode
        );
        if (songChanged) {
          this.currentLeadNotes = LeadMelodyExtractor.extractFromSong(snap.selectedSong);
          const rawWave = this.buildWaveform(snap.selectedSong.score.totalBeats, snap.selectedSong.score.notes, snap.selectedSong.score.pedalEvents);
          this.waveformBars = rawWave[0];
          this.waveformPedal = rawWave[1];
        }
        this.sheetScore = buildSheetScoreData(snap.selectedSong, this.currentHandPlan, snap.language);
      } else {
        this.currentHandPlan = undefined;
        this.currentLeadNotes = [];
        this.sheetScore = createEmptySheetScore();
        this.waveformBars = [];
        this.waveformPedal = [];
      }
    }

    if (snap.playbackSnapshot.isPlaying && this.isAppInForeground) {
      this.startFrameLoop();
    } else if (!snap.playbackSnapshot.isPlaying) {
      this.stopFrameLoop();
    }

    this.syncRenderModels();
    const nextState = buildUiStateFromAppSnapshot(
      snap,
      this.store,
      this.route,
      this.activeSheet,
      this.composerName,
      this.composerKey,
      this.cameraAdjusted,
      this.fps,
      this.manualPedal,
      this.audio.getLoadedSampleCount(),
      this.previewCache,
      this.currentLeadNotes,
      this.waveformBars,
      this.waveformPedal,
      (this.currentHandPlan?.shiftedNoteIds.size ?? 0) > 0
    );
    nextState.previewRevision = this.previewRevision;
    this.uiState = nextState;
    if (this.isStoreInitialized && snap.isCatalogLoaded) {
      this.schedulePreviewBatchLoad(snap.filteredEntries);
    }
  }

  private buildWaveform(
    totalBeats: number,
    notes: ReadonlyArray<NoteEvent>,
    pedals: ReadonlyArray<PedalEvent>
  ): [number[], number[]] {
    const buckets = 72;
    if (totalBeats <= 0 || notes.length === 0) {
      return [[], []];
    }
    const bars: number[] = new Array<number>(buckets).fill(0);
    const ped: number[] = new Array<number>(buckets).fill(0);
    for (let i = 0; i < notes.length; i++) {
      const idx = Math.max(0, Math.min(buckets - 1, Math.floor((notes[i].startBeat / totalBeats) * buckets)));
      if (notes[i].velocity > bars[idx]) {
        bars[idx] = notes[i].velocity;
      }
    }
    for (let i = 0; i < pedals.length; i++) {
      const s = Math.max(0, Math.min(buckets - 1, Math.floor((pedals[i].startBeat / totalBeats) * buckets)));
      const e = Math.max(0, Math.min(buckets - 1, Math.floor((pedals[i].endBeat / totalBeats) * buckets)));
      for (let j = s; j <= e; j++) {
        ped[j] = 1;
      }
    }
    let maxV = 0.01;
    for (let i = 0; i < buckets; i++) {
      if (bars[i] > maxV) maxV = bars[i];
    }
    for (let i = 0; i < buckets; i++) {
      bars[i] = Math.max(0.08, Math.min(1, bars[i] / maxV));
    }
    return [bars, ped];
  }

  private syncRenderModels(): void {
    const snap = this.currentSnapshot;
    if (snap === undefined) {
      return;
    }
    this.stageSnapshot = buildStage3DSnapshot(
      snap.selectedSong,
      this.currentHandPlan,
      snap.playbackSnapshot,
      this.manualActiveNotes
    );
    this.stageSettings = buildStage3DSettings(snap.settings);
    this.sheetOverlay = buildSheetOverlayState(
      snap.playbackSnapshot,
      snap.settings,
      this.isAppInForeground && this.route === 'visualizer',
      this.languageStore,
      snap.language
    );
  }

  // [1] The window rectangle already contains the system bars.
  private getMetrics(): AdaptiveLayoutMetrics {
    return AdaptiveLayoutMetrics.fromWindow(
      this.viewportWidthVp,
      this.viewportHeightVp,
      this.safeAreaInsetsVp,
      this.foldStatus,
      this.creaseRectsVp
    );
  }

  private findCatalogEntry(songId: string): SongCatalogEntry | undefined {
    const snap = this.currentSnapshot;
    if (snap === undefined) {
      return undefined;
    }
    for (let i = 0; i < snap.catalogEntries.length; i++) {
      if (snap.catalogEntries[i].id === songId) return snap.catalogEntries[i];
    }
    for (let i = 0; i < snap.importedEntries.length; i++) {
      if (snap.importedEntries[i].id === songId) return snap.importedEntries[i];
    }
    return undefined;
  }

  private buildCallbacks(): PianoVisUiCallbacks {
    return {
      onToggleTheme: () => this.store.toggleTheme(),
      onChangeLanguage: (lang: AppLanguage) => {
        this.store.setLanguage(lang);
        if (this.currentSnapshot?.selectedSong !== undefined) {
          this.sheetScore = buildSheetScoreData(this.currentSnapshot.selectedSong, this.currentHandPlan, lang);
        }
      },
      onNavigate: (next: UiRoute) => {
        if ((this.route === 'visualizer' || this.route === 'composer') && next === 'home') {
          this.store.exitPlayer();
        }
        this.previousRoute = this.route;
        this.route = next;
        this.refreshUi();
      },
      onOpenSheet: (sheet: UiActiveSheet) => {
        this.activeSheet = sheet;
        this.refreshUi();
      },
      onDismissBanner: () => this.store.clearBanner(),
      onSearchQueryChange: (q: string) => this.store.setSearchQuery(q),
      onSelectCategory: (cat: 'all' | UiSongCategory) => this.store.setCategory(cat === 'all' ? undefined : cat as import('../model/PianoModels').SongCategory),
      onSelectComposerKey: (k: string) => this.store.setArtistKey(k.length > 0 ? k : undefined),
      onChangeSortMode: (m: UiSortMode) => this.store.setSortBy(fromUiSortMode(m)),
      onChangeGroupMode: (g: UiGroupMode) => this.store.setGroupBy(fromUiGroupMode(g)),
      onChangeKeyFilter: (k: UiKeyFilter) => this.store.setKeyFilter(fromUiKeyFilter(k)),
      onChangeDifficultyFilter: (f: UiDifficultyFilter, exact: number) => {
        this.store.setDifficulty(f === 'exact' && exact > 0 ? exact : undefined);
      },
      onResetFilters: () => this.store.resetFilters(),
      onSelectSong: (song: UiSongItem, source: UiRoute, contextEntries?: UiSongItem[]) => {
        const entry = this.findCatalogEntry(song.id);
        if (entry === undefined) return;
        this.previousRoute = source;
        this.route = 'visualizer';
        if (source === 'composer') {
          this.store.selectComposerTrack(entry).then(() => {
            const loaded = this.store.getStateSnapshot().selectedSong;
            hilog.info(
              LOG_DOMAIN,
              LOG_TAG,
              'selectComposerTrack done: id=%{public}s notes=%{public}d beats=%{public}f err=%{public}s',
              entry.id,
              loaded?.score.notes.length ?? 0,
              loaded?.score.totalBeats ?? 0,
              this.store.getStateSnapshot().loadError ?? ''
            );
          }).catch((err: Object) => {
            hilog.error(LOG_DOMAIN, LOG_TAG, 'selectComposerTrack failed: id=%{public}s err=%{public}s', entry.id, String(err));
          });
        } else {
          const list: SongCatalogEntry[] = [];
          if (contextEntries !== undefined) {
            for (let i = 0; i < contextEntries.length; i++) {
              const e = this.findCatalogEntry(contextEntries[i].id);
              if (e !== undefined) list.push(e);
            }
          }
          this.store.selectSong(entry, list.length > 0 ? list : undefined).then(() => {
            const loaded = this.store.getStateSnapshot().selectedSong;
            hilog.info(
              LOG_DOMAIN,
              LOG_TAG,
              'selectSong done: id=%{public}s notes=%{public}d beats=%{public}f err=%{public}s',
              entry.id,
              loaded?.score.notes.length ?? 0,
              loaded?.score.totalBeats ?? 0,
              this.store.getStateSnapshot().loadError ?? ''
            );
          }).catch((err: Object) => {
            hilog.error(LOG_DOMAIN, LOG_TAG, 'selectSong failed: id=%{public}s err=%{public}s', entry.id, String(err));
          });
        }
        this.refreshUi();
      },
      onOpenComposer: (song: UiSongItem) => {
        this.activeSheet = 'none';
        this.composerName = song.composer;
        this.composerKey = song.composerKey || song.composer.trim().toLowerCase();
        this.previousRoute = this.route;
        this.route = 'composer';
        this.refreshUi();
      },
      onToggleFavorite: (id: string) => { this.store.toggleFavorite(id); },
      onDeleteImportedMidi: (id: string) => this.store.deleteImportedMidi(id),
      onTogglePlay: () => this.store.togglePlay(),
      onRestart: () => this.store.playbackEngine.restart(),
      onSeekBeat: (beat: number) => this.store.seekToBeat(beat),
      onTogglePracticeLoop: () => {
        this.store.playbackEngine.togglePracticeLoop();
        const loop = this.store.playbackEngine.practiceLoop;
        this.audio.setPracticeLoop(loop.startBeat, loop.endBeat, loop.state === 'active');
        this.refreshUi();
      },
      onPrevTrack: () => { this.store.playlistPrev().catch(() => {}); },
      onNextTrack: () => { this.store.playlistNext(true).catch(() => {}); },
      onCyclePlayOrderMode: () => {
        const cur = this.store.getStateSnapshot().playOrderMode;
        const next: UiPlayOrderMode = cur === 'list-loop' ? 'single-loop' : (cur === 'single-loop' ? 'shuffle' : 'list-loop');
        this.store.setPlayOrderMode(fromUiPlayOrderMode(next));
      },
      onSetPlayOrderMode: (mode: UiPlayOrderMode) => this.store.setPlayOrderMode(fromUiPlayOrderMode(mode)),
      onReshufflePlaylist: () => this.store.reshufflePlaylist(),
      onManualPedalChange: (active: boolean) => {
        this.manualPedal = active;
        this.store.setManualPedals(active, false, false);
        this.refreshUi();
      },
      onResetCamera: () => {
        this.cameraResetNonce += 1;
        this.cameraAdjusted = false;
        this.refreshUi();
      },
      onChangeViewMode: (m: UiViewMode) => this.store.updateSettings((s) => { s.mode = m === 'sheet' ? VisualMode.Sheet : VisualMode.Waterfall; }),
      onChangeHandMode: (m: UiHandMode) => this.store.updateSettings((s) => { s.handMode = m as HandPracticeMode; }),
      onChangeNoteBadgeMode: (m: UiNoteBadgeMode) => this.store.updateSettings((s) => { s.noteBadgeMode = m as NoteBadgeMode; }),
      onChangeKeyLabelMode: (m: UiKeyLabelMode) => this.store.updateSettings((s) => { s.keyLabelMode = m as KeyLabelMode; }),
      onChangeCameraPreset: (p: UiCameraPreset) => this.store.updateSettings((s) => { s.cameraPreset = p as CameraPreset; }),
      onChangeSolfegeSystem: (sys: UiSolfegeSystem) => this.store.updateSettings((s) => { s.solfegeSystem = sys as SolfegeSystem; }),
      onChangeVocalMode: (v: UiVocalMode) => this.store.updateSettings((s) => { s.vocalSolfegeMode = v as VocalSolfegeMode; }),
      onChangeShowHands: (v: boolean) => this.store.updateSettings((s) => { s.showHands = v; }),
      onChangeShowPedal: (v: boolean) => this.store.updateSettings((s) => { s.showPedal = v; }),
      onChangeShowDynamics: (v: boolean) => this.store.updateSettings((s) => { s.showDynamics = v; }),
      onChangeShowLyricsBar: (v: boolean) => this.store.updateSettings((s) => { s.showLyricsBar = v; }),
      onChangeMetronome: (v: boolean) => this.store.updateSettings((s) => { s.metronomeEnabled = v; }),
      onChangeFallSpeed: (v: number) => this.store.updateSettings((s) => { s.waterfallSpeed = v; }),
      onChangeTempoScale: (v: number) => this.store.updateSettings((s) => { s.tempoScale = v; }),
      onChangeMasterVolume: (v: number) => this.store.updateSettings((s) => { s.volume = v; }),
      onChangeVocalVolume: (v: number) => this.store.updateSettings((s) => { s.vocalSolfegeVolume = v; }),
      onApplyPreset: (p: UiSettingsPreset) => this.store.applySettingsPreset(fromUiSettingsPreset(p)),
      onResetSettingsDefaults: () => {
        this.store.resetDrawerSettings();
        this.cameraResetNonce += 1;
      },
      onImportLibrary: (mode: UiLibraryImportMode) => { this.store.importLibraryFromPicker(fromUiImportMode(mode)).catch(() => {}); },
      onExportLibrary: () => { this.store.exportLibrary().catch(() => {}); },
      onImportMidi: () => { this.store.importMidiFromPicker().catch(() => {}); },
      onResetToBuiltInLibrary: () => { this.store.resetToBuiltInLibrary().catch(() => {}); },
      onRequestPreview: (songId: string) => this.requestSongPreview(songId)
    };
  }

  private refreshUi(): void {
    if (this.currentSnapshot !== undefined) {
      this.handleStoreSnapshot(this.currentSnapshot);
    }
  }

  @Builder
  private buildStage3D() {
    PianoStage3DView({
      snapshot: this.stageSnapshot,
      settings: this.stageSettings,
      isDark: this.uiState.isDarkMode,
      cameraPreset: this.stageSettings.cameraPreset,
      renderActive: this.isAppInForeground && this.route === 'visualizer',
      cameraResetNonce: this.cameraResetNonce,
      onManualNoteOn: (midi: number, velocity: number) => {
        if (this.manualActiveNotes.indexOf(midi) < 0) {
          this.manualActiveNotes = this.manualActiveNotes.concat([midi]);
        }
        this.audio.triggerNote(midi, velocity, 0, 0);
        this.syncRenderModels();
      },
      onManualNoteOff: (midi: number) => {
        this.manualActiveNotes = this.manualActiveNotes.filter((m: number) => m !== midi);
        this.audio.releaseNote(midi);
        this.syncRenderModels();
      },
      onCameraAdjusted: (adjusted: boolean) => {
        if (this.cameraAdjusted !== adjusted) {
          this.cameraAdjusted = adjusted;
          this.refreshUi();
        }
      },
      onFpsUpdate: (nextFps: number) => {
        this.fps = Math.round(nextFps);
      }
    })
  }

  @Builder
  private buildSheetMusic() {
    SheetMusicView({
      score: this.sheetScore,
      overlayState: this.sheetOverlay,
      isDark: this.uiState.isDarkMode,
      onSeekBeat: (beat: number) => this.store.seekToBeat(beat)
    })
  }

  build() {
    Stack() {
      PianoVisRoot({
        state: $uiState,
        callbacks: this.buildCallbacks(),
        metrics: this.getMetrics(),
        languageStore: this.languageStore,
        stage3dBuilder: () => {
          this.buildStage3D();
        },
        sheetMusicBuilder: () => {
          this.buildSheetMusic();
        }
      })
    }
    .width('100%')
    .height('100%')
    .backgroundColor(resolvePianoTheme(this.uiState.isDarkMode).background)
    .expandSafeArea([SafeAreaType.SYSTEM, SafeAreaType.CUTOUT], [SafeAreaEdge.TOP, SafeAreaEdge.BOTTOM,
      SafeAreaEdge.START, SafeAreaEdge.END])
  }
}
