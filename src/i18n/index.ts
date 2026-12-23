import React, {
  createContext,
  startTransition,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type { SongCategory } from '../types/piano';
import type { ViolinCameraPreset, ViolinCategory } from '../types/violin';
import type { GuitarCameraPreset, GuitarCategory, GuitarSheetMode } from '../types/guitar';
import type { DrumCameraPreset, DrumCategory } from '../types/drums';

export type AppLanguage = 'zh' | 'en';
export type AppTheme = 'dark' | 'light';

export interface AppPreferencesValue {
  lang: AppLanguage;
  setLang: (next: AppLanguage) => void;
  toggleLang: () => void;
  theme: AppTheme;
  setTheme: (next: AppTheme) => void;
  toggleTheme: () => void;
}

const LANG_STORAGE_KEY = 'pianovis.lang.v1';
const THEME_STORAGE_KEY = 'pianovis.theme.v1';

const APP_TITLES: Readonly<Record<AppLanguage, string>> = {
  zh: 'PianoVis — 3D 钢琴可视化演奏与指法练习',
  en: 'PianoVis — 3D Piano Visualizer & Fingering Practice',
};

function readStoredLang(): AppLanguage {
  if (typeof window === 'undefined') return 'zh';
  try {
    const val = window.localStorage.getItem(LANG_STORAGE_KEY);
    return val === 'en' ? 'en' : 'zh';
  } catch {
    return 'zh';
  }
}

function readStoredTheme(): AppTheme {
  if (typeof window === 'undefined') return 'dark';
  try {
    const val = window.localStorage.getItem(THEME_STORAGE_KEY);
    return val === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

function applyDocumentPreferences(lang: AppLanguage, theme: AppTheme): void {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.theme = theme;
  document.documentElement.lang = lang === 'en' ? 'en' : 'zh-CN';
  document.title = APP_TITLES[lang];
}

const DEFAULT_VALUE: AppPreferencesValue = {
  lang: 'zh',
  setLang: () => {},
  toggleLang: () => {},
  theme: 'dark',
  setTheme: () => {},
  toggleTheme: () => {},
};

const AppPreferencesContext = createContext<AppPreferencesValue>(DEFAULT_VALUE);

export interface AppPreferencesProviderProps {
  children: React.ReactNode;
}

export const AppPreferencesProvider: React.FC<AppPreferencesProviderProps> = ({
  children,
}) => {
  const [lang, setLangState] = useState<AppLanguage>(readStoredLang);
  const [theme, setThemeState] = useState<AppTheme>(readStoredTheme);

  useEffect(() => {
    applyDocumentPreferences(lang, theme);
  }, [lang, theme]);

  const setLang = useCallback((next: AppLanguage) => {
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, next);
    } catch {
      // Ignore storage quota / private mode failures
    }
    startTransition(() => {
      setLangState(next);
    });
  }, []);

  const toggleLang = useCallback(() => {
    setLangState((prev) => {
      const next: AppLanguage = prev === 'zh' ? 'en' : 'zh';
      try {
        window.localStorage.setItem(LANG_STORAGE_KEY, next);
      } catch {
        // Ignore storage failures
      }
      return next;
    });
  }, []);

  const setTheme = useCallback((next: AppTheme) => {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Ignore storage failures
    }
    startTransition(() => {
      setThemeState(next);
    });
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => {
      const next: AppTheme = prev === 'dark' ? 'light' : 'dark';
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // Ignore storage failures
      }
      return next;
    });
  }, []);

  const value = useMemo<AppPreferencesValue>(
    () => ({
      lang,
      setLang,
      toggleLang,
      theme,
      setTheme,
      toggleTheme,
    }),
    [lang, setLang, toggleLang, theme, setTheme, toggleTheme],
  );

  return React.createElement(
    AppPreferencesContext.Provider,
    { value },
    children,
  );
};

export function useAppPreferences(): AppPreferencesValue {
  return useContext(AppPreferencesContext);
}

export const CATEGORY_LABELS_BY_LANG: Readonly<
  Record<AppLanguage, Readonly<Record<SongCategory, string>>>
> = {
  zh: {
    beginner: '启蒙音乐',
    etude: '练习曲',
    classical: '古典音乐',
    modern: '现代钢琴',
    ost: '影视原声',
    pop: '流行音乐',
  },
  en: {
    beginner: 'Beginner',
    etude: 'Etudes',
    classical: 'Classical',
    modern: 'Modern Piano',
    ost: 'Soundtracks',
    pop: 'Pop',
  },
};

export const CATEGORY_BADGES_BY_LANG: Readonly<
  Record<AppLanguage, Readonly<Record<SongCategory, string>>>
> = {
  zh: {
    beginner: '启蒙',
    etude: '练习曲',
    classical: '古典',
    modern: '现代',
    ost: '影视',
    pop: '流行',
  },
  en: {
    beginner: 'Beginner',
    etude: 'Etude',
    classical: 'Classical',
    modern: 'Modern',
    ost: 'OST',
    pop: 'Pop',
  },
};

export const VIOLIN_CATEGORY_LABELS_BY_LANG: Readonly<
  Record<AppLanguage, Readonly<Record<ViolinCategory, string>>>
> = {
  zh: {
    beginner: '启蒙入门',
    etude: '练习曲',
    classical: '古典名曲',
    modern: '现代器乐',
    ost: '影视原声',
    pop: '流行音乐',
  },
  en: {
    beginner: 'Beginner',
    etude: 'Etudes',
    classical: 'Classical',
    modern: 'Modern',
    ost: 'Soundtracks',
    pop: 'Pop',
  },
};

export const VIOLIN_CATEGORY_BADGES_BY_LANG: Readonly<
  Record<AppLanguage, Readonly<Record<ViolinCategory, string>>>
> = {
  zh: {
    beginner: '启蒙',
    etude: '练习曲',
    classical: '古典',
    modern: '现代',
    ost: '影视',
    pop: '流行',
  },
  en: {
    beginner: 'Beginner',
    etude: 'Etude',
    classical: 'Classical',
    modern: 'Modern',
    ost: 'OST',
    pop: 'Pop',
  },
};

export const GUITAR_CATEGORY_LABELS_BY_LANG: Readonly<
  Record<AppLanguage, Readonly<Record<GuitarCategory, string>>>
> = {
  zh: {
    beginner: '启蒙入门',
    etude: '练习曲',
    classical: '古典吉他',
    modern: '现代指弹',
    ost: '影视原声',
    pop: '流行弹唱',
  },
  en: {
    beginner: 'Beginner',
    etude: 'Etudes',
    classical: 'Classical',
    modern: 'Modern Fingerstyle',
    ost: 'Soundtracks',
    pop: 'Pop',
  },
};

export const GUITAR_CATEGORY_BADGES_BY_LANG: Readonly<
  Record<AppLanguage, Readonly<Record<GuitarCategory, string>>>
> = {
  zh: {
    beginner: '启蒙',
    etude: '练习曲',
    classical: '古典',
    modern: '指弹',
    ost: '影视',
    pop: '流行',
  },
  en: {
    beginner: 'Beginner',
    etude: 'Etude',
    classical: 'Classical',
    modern: 'Fingerstyle',
    ost: 'OST',
    pop: 'Pop',
  },
};

export const DRUM_CATEGORY_LABELS_BY_LANG: Readonly<
  Record<AppLanguage, Readonly<Record<DrumCategory, string>>>
> = {
  zh: {
    beginner: '启蒙入门',
    etude: '基本功练习',
    classical: '古典跨界',
    modern: '爵士与现代律动',
    ost: '影视动漫游戏',
    pop: '流行摇滚',
  },
  en: {
    beginner: 'Beginner',
    etude: 'Rudiments',
    classical: 'Classical',
    modern: 'Jazz & Grooves',
    ost: 'OST & Games',
    pop: 'Pop & Rock',
  },
};

export const DRUM_CATEGORY_BADGES_BY_LANG: Readonly<
  Record<AppLanguage, Readonly<Record<DrumCategory, string>>>
> = {
  zh: {
    beginner: '启蒙',
    etude: '基本功',
    classical: '古典',
    modern: '律动',
    ost: '影视',
    pop: '流行摇滚',
  },
  en: {
    beginner: 'Beginner',
    etude: 'Rudiment',
    classical: 'Classical',
    modern: 'Groove',
    ost: 'OST',
    pop: 'Pop/Rock',
  },
};

export interface UiTextBundle {
  common: {
    github: string;
    versionLabel: string;
    versionTitle: (version: string) => string;
    langSwitchLabel: string;
    langToggleTitle: string;
    themeToLight: string;
    themeToDark: string;
    rightHand: string;
    leftHand: string;
    bothHands: string;
    crossover: string;
    handShift: string;
    handShiftTitle: string;
    sustainPedal: string;
    unaCordaPedal: string;
    sostenutoPedal: string;
    off: string;
    resetView: string;
  };
  home: {
    subtitle: string;
    pill3dKeys: string;
    pillHands: string;
    pillModes: string;
    all: string;
    searchPlaceholder: string;
    searchAria: string;
    clearSearch: string;
    resetFilters: string;
    clearFiltersShowAll: string;
    noMatches: string;
    repertoireHeading: string;
    showingCount: (shown: number, total: number) => string;
    rhLegend: string;
    lhLegend: string;
    playCta: string;
    loading: string;
    noteEvents: (count: number) => string;
    songCountSuffix: (count: number) => string;
    alsoKnownAs: (alias: string) => string;
    footerPrefix: string;
    footerSuffix: string;
    artistFilterPop: string;
    artistFilterEtude: string;
    artistFilterModern: string;
    artistFilterOst: string;
    artistFilterClassical: string;
    expandAllArtists: (count: number) => string;
    collapseArtists: string;
    allArtists: string;
    allEtudes: string;
    allComposers: string;
    allGrades: string;
    tierBeginner: string;
    tierIntermediate: string;
    tierAdvanced: string;
    tierVirtuoso: string;
    gradeLabel: (grade: number) => string;
    prevPage: string;
    nextPage: string;
    paginationSummary: (total: number, page: number, totalPages: number, start: number, end: number) => string;
    filterToggle: string;
    filterToggleAria: string;
    groupByLabel: string;
    difficultyLabel: string;
    keyLabel: string;
    sortByLabel: string;
    importMidiBtn: string;
    importMidiTitle: string;
    importedSectionTitle: string;
    importedSectionSub: string;
    deleteImportedAria: (title: string) => string;
    dropMidiOverlayTitle: string;
    dropMidiOverlaySub: string;
    footerCreditsPrefix: string;
    importMidiError: (fileName: string, reason: string) => string;
  };
  visualizer: {
    backToLibrary: string;
    modeWaterfall: string;
    modeSheet: string;
    songInfo: string;
    settings: string;
    measureBeat: (measure: number, beat: number) => string;
    freePlayHint: string;
    stageLegendRh: string;
    stageLegendLh: string;
    stageLegendUser: string;
    audioUnlockHint: string;
  };
  controlBar: {
    ariaLabel: string;
    progressAria: string;
    play: string;
    pause: string;
    playTitle: string;
    pauseTitle: string;
    restart: string;
    restartTitle: string;
    speedTitle: string;
    speedDown: string;
    speedUp: string;
    speedSlider: string;
    originalSpeed: string;
    originalSpeedTitle: string;
    handsAria: string;
    badgeModeAria: string;
    metronomeAria: string;
    metronomeOn: string;
    metronomeOff: string;
    cameraAria: string;
    cameraHint: string;
    cameraClassic: string;
    cameraPerformer: string;
    cameraCinematic: string;
    cameraClassicTitle: string;
    cameraPerformerTitle: string;
    cameraCinematicTitle: string;
    handBothTitle: string;
    handRightTitle: string;
    handLeftTitle: string;
    badgeFinger: string;
    badgeSolfege: string;
    badgeNote: string;
    badgeJianpu: string;
    badgeOff: string;
    badgeOffTitle: string;
    mute: string;
    unmute: string;
    volumeAria: string;
    vocalSolfege: string;
    vocalSolfegeOn: string;
    vocalSolfegeOff: string;
    prevTrack: string;
    nextTrack: string;
    prevTrackTitle: (trackTitle?: string) => string;
    nextTrackTitle: (trackTitle?: string) => string;
    playlistToggle: string;
    playlistToggleTitle: (pos: number, total: number, nextTitle?: string, isSingleLoop?: boolean) => string;
    playModeListLoop: string;
    playModeSingleLoop: string;
    playModeShuffle: string;
    playModeButtonTitle: (mode: 'list-loop' | 'single-loop' | 'shuffle', nextTitle?: string) => string;
  };
  playlist: {
    title: string;
    closeAria: string;
    sourcePrefix: string;
    modeAria: string;
    modeListLoop: string;
    modeSingleLoop: string;
    modeShuffle: string;
    reshuffle: string;
    reshuffleTitle: string;
    upNextLabel: string;
    upNextPlayHint: string;
    singleLoopBannerTitle: string;
    singleLoopBannerDesc: (manualNextTitle?: string) => string;
    singleTrackLoopDesc: string;
    nextBadge: string;
    currentBadge: string;
    searchPlaceholder: string;
    searchAria: string;
    clearSearch: string;
    locateCurrent: string;
    locateCurrentTitle: string;
    emptyList: string;
    emptyMatch: string;
    filteredCount: (shown: number, total: number) => string;
    jumpNextBtn: string;
    importedTag: string;
    shortcutHint: string;
  };
  settingsDrawer: {
    title: string;
    closeAria: string;
    sectionPresets: string;
    resetDefaultsBtn: string;
    presetChoices: Readonly<{ value: 'practice' | 'sightRead' | 'concert'; label: string }[]>;
    sectionStage: string;
    waterfallOnlyBadge: string;
    cameraLabel: string;
    cameraResetBtn: string;
    cameraResetHint: string;
    handsLabel: string;
    handsDesc: string;
    fallRate: string;
    sectionPerformance: string;
    frameRateLabel: string;
    frameRateNativeOption: string;
    frameRate60Option: string;
    frameRateDesc: string;
    sectionNotation: string;
    sectionKeyLabels: string;
    sectionBadge: string;
    badgeHint: string;
    dynamicsLabel: string;
    dynamicsDesc: string;
    pedalDesc: string;
    showLyricsBarLabel: string;
    showLyricsBarDesc: string;
    sectionVocalLyrics: string;
    solfegeSystemLabel: string;
    fixedDoOption: string;
    movableDoOption: string;
    vocalModeLabel: string;
    vocalModeDesc: (system: 'fixed' | 'movable') => string;
    vocalVolumeLabel: string;
    sectionAudio: string;
    masterVolumeLabel: string;
    metronomeLabel: string;
    metronomeDesc: string;
    engineModeLabel: string;
    engineSalamander: string;
    engineLoading: (loaded: number, total: number) => string;
    engineSynth: string;
    sectionKeyboardGuide: string;
    keyboardGuideSummary: string;
    keyboardGuideAria: string;
    keyboardGuideNote: string;
    shortcutPlayPause: string;
    shortcutRestart: string;
    shortcutPedal: string;
    shortcutClose: string;
    sectionCredits: string;
    creditSalamanderDesc: string;
    creditSolfegeDesc: string;
    creditHandsDesc: string;
    creditAppDesc: string;
    badgeChoices: Readonly<{ value: 'finger' | 'solfege' | 'note' | 'jianpu' | 'none'; label: string }[]>;
    keyLabelChoices: Readonly<{ value: 'none' | 'note' | 'solfege'; label: string }[]>;
    cameraChoices: Readonly<{ value: 'classic' | 'performer' | 'cinematic'; label: string }[]>;
  };
  songInfoDrawer: {
    title: string;
    closeAria: string;
    sectionNames: string;
    popularLabel: string;
    officialZhLabel: string;
    officialEnLabel: string;
    originalLabel: string;
    opusLabel: string;
    sectionTheory: string;
    keyLabel: string;
    timeLabel: string;
    tempoLabel: string;
    difficultyLabel: string;
    notesLabel: string;
    durationLabel: string;
    tempoMarkingLabel: string;
    sectionIntro: string;
    sectionTips: string;
  };
  sheet: {
    seekHint: string;
    ariaLabel: string;
    crossoverTag: string;
    rh: string;
    lh: string;
    crossover: string;
    crossoverTitle: string;
    handShift: string;
    handShiftTitle: string;
  };
  pedalWidget: {
    ariaLabel: string;
    unaCordaTop: string;
    unaCordaSub: string;
    sostenutoTop: string;
    sostenutoSub: string;
    sustainTop: string;
    sustainSub: string;
    sustainTitle: string;
  };
  fpsBadge: {
    title: string;
  };
  lyricsBar: {
    ariaLabel: string;
    leadSolfegeLabel: string;
    movableDoBadge: string;
    fixedDoBadge: string;
    hideBarTitle: string;
    showBarBtn: string;
  };
  violin: {
    instrumentPiano: string;
    instrumentViolin: string;
    instrumentSwitcherAria: string;
    subtitle: string;
    pillStrings: string;
    pillBowing: string;
    pillModes: string;
    searchPlaceholder: string;
    repertoireHeading: string;
    modeStage: string;
    modeSheet: string;
    backToViolinLibrary: string;
    cameraChoices: Readonly<{ value: ViolinCameraPreset; label: string; title: string }[]>;
    stringLabel: string;
    fingerLabel: string;
    openString: string;
    positionLabel: (pos: number) => string;
    downBow: string;
    upBow: string;
    loopSetA: string;
    loopSetB: string;
    loopClear: string;
    loopLabel: string;
    settingsTitle: string;
    showBow: string;
    showBowDesc: string;
    showHands: string;
    showHandsDesc: string;
    showFingerMarkers: string;
    showFingerMarkersDesc: string;
    showNoteHighway: string;
    showNoteHighwayDesc: string;
    showStringLabels: string;
    showStringLabelsDesc: string;
    showPositionGuide: string;
    showPositionGuideDesc: string;
    showBowingMarks: string;
    showBowingMarksDesc: string;
    showDynamics: string;
    showDynamicsDesc: string;
    highwaySpeed: string;
    reverbMix: string;
    footerHint: string;
    doubleStop: string;
    tripleStop: string;
    quadrupleStop: string;
    polyChordBadge: (maxPoly: number) => string;
  };
  guitar: {
    instrumentGuitar: string;
    subtitle: string;
    pillStrings: string;
    pillTab: string;
    pillModes: string;
    searchPlaceholder: string;
    repertoireHeading: string;
    modeStage: string;
    modeSheet: string;
    backToGuitarLibrary: string;
    cameraChoices: Readonly<{ value: GuitarCameraPreset; label: string; title: string }[]>;
    sheetModeLabel: string;
    sheetModeChoices: Readonly<{ value: GuitarSheetMode; label: string }[]>;
    stringLabel: string;
    fretLabel: (fret: number) => string;
    fingerLabel: string;
    openString: string;
    positionLabel: (pos: number) => string;
    barreLabel: (romanFret: string) => string;
    strumDown: string;
    strumUp: string;
    loopSetA: string;
    loopSetB: string;
    loopClear: string;
    loopLabel: string;
    settingsTitle: string;
    showHands: string;
    showHandsDesc: string;
    showPluckIndicator: string;
    showPluckIndicatorDesc: string;
    showFingerMarkers: string;
    showFingerMarkersDesc: string;
    showNoteHighway: string;
    showNoteHighwayDesc: string;
    showStringLabels: string;
    showStringLabelsDesc: string;
    showFretGuide: string;
    showFretGuideDesc: string;
    showRightHandMarks: string;
    showRightHandMarksDesc: string;
    showDynamics: string;
    showDynamicsDesc: string;
    highwaySpeed: string;
    reverbMix: string;
    footerHint: string;
    chordBadgeCount: (count: number) => string;
    polyChordBadge: (maxPoly: number) => string;
    barreCue: string;
    notationSectionTitle: string;
  };
  drums: {
    instrumentDrums: string;
    subtitle: string;
    pillKit: string;
    pillNotation: string;
    pillBacking: string;
    searchPlaceholder: string;
    repertoireHeading: string;
    modeStage: string;
    modeSheet: string;
    backToDrumLibrary: string;
    cameraChoices: Readonly<{ value: DrumCameraPreset; label: string; title: string }[]>;
    backingTrackBadge: string;
    pureDrumBadge: string;
    backingEnabled: string;
    backingEnabledDesc: string;
    backingVolume: string;
    pureDrumHint: string;
    loopSetA: string;
    loopSetB: string;
    loopClear: string;
    loopLabel: string;
    settingsTitle: string;
    showHands: string;
    showHandsDesc: string;
    showFeet: string;
    showFeetDesc: string;
    showSticks: string;
    showSticksDesc: string;
    showNoteHighway: string;
    showNoteHighwayDesc: string;
    showPieceLabels: string;
    showPieceLabelsDesc: string;
    showSticking: string;
    showStickingDesc: string;
    showDynamics: string;
    showDynamicsDesc: string;
    highwaySpeed: string;
    drumVolume: string;
    reverbMix: string;
    metronome: string;
    footerHint: string;
    notationSectionTitle: string;
    legendTitle: string;
    keyboardHint: string;
  };
}

const UI_TEXT_ZH: UiTextBundle = {
  common: {
    github: 'GitHub',
    versionLabel: '版本',
    versionTitle: (version: string) => `当前版本 ${version}`,
    langSwitchLabel: 'EN',
    langToggleTitle: '切换为英文界面 / Switch to English',
    themeToLight: '切换至日间模式',
    themeToDark: '切换至夜间模式',
    rightHand: '右手',
    leftHand: '左手',
    bothHands: '双手',
    crossover: '跨手',
    handShift: '移位',
    handShiftTitle: '手位移动提示：带圆圈的指法表示此处需要挪动手位',
    sustainPedal: '延音 Sustain',
    unaCordaPedal: '柔音 Una Corda',
    sostenutoPedal: '持音 Sostenuto',
    off: '关闭',
    resetView: '复位视角',
  },
  home: {
    subtitle: '3D 钢琴可视化演奏与指法练习',
    pill3dKeys: '88 键 3D 钢琴',
    pillHands: '双手自然指法',
    pillModes: '瀑布流 / 五线谱',
    all: '全部',
    searchPlaceholder: '搜索曲名、周杰伦、林俊杰、陈奕迅、肖邦、久石让或调号…',
    searchAria: '搜索曲目',
    clearSearch: '清空搜索',
    resetFilters: '重置筛选',
    clearFiltersShowAll: '清空筛选查看全部曲目',
    noMatches: '未找到符合当前筛选条件的曲目',
    repertoireHeading: '精选曲库',
    showingCount: (shown, total) => `显示 ${shown} / ${total} 首`,
    rhLegend: '右手旋律',
    lhLegend: '左手伴奏',
    playCta: '点击演奏',
    loading: '正在加载…',
    noteEvents: (count) => `${count} 个音符事件`,
    songCountSuffix: (count) => `${count} 首`,
    alsoKnownAs: (alias) => `又名 ${alias}`,
    footerPrefix: '支持电脑键盘',
    footerSuffix: '即兴弹奏，或进曲目页直接点击 / 滑动 3D 琴键',
    artistFilterPop: '歌手筛选',
    artistFilterEtude: '作曲家 / 教材筛选',
    artistFilterModern: '现代钢琴作曲家筛选',
    artistFilterOst: '影视原声作曲家筛选',
    artistFilterClassical: '古典作曲家筛选',
    expandAllArtists: (count) => `展开全部 (${count})`,
    collapseArtists: '收起',
    allArtists: '全部歌手',
    allEtudes: '全部练习曲',
    allComposers: '全部作曲家',
    allGrades: '全部级数',
    tierBeginner: '1–2 级 启蒙',
    tierIntermediate: '3–5 级 初中级',
    tierAdvanced: '6–8 级 中高级',
    tierVirtuoso: '9–10 级 演奏级',
    gradeLabel: (grade) => `${grade} 级`,
    prevPage: '上一页',
    nextPage: '下一页',
    paginationSummary: (total, page, totalPages, start, end) =>
      `共 ${total} 首 · 第 ${page} / ${totalPages} 页（显示 ${start}–${end} 首）`,
    filterToggle: '筛选',
    filterToggleAria: '展开或收起筛选条件',
    groupByLabel: '分区',
    difficultyLabel: '难度',
    keyLabel: '调号',
    sortByLabel: '排序',
    importMidiBtn: '导入 MIDI',
    importMidiTitle: '选择本地 .mid / .midi 文件导入并仅保存在当前浏览器',
    importedSectionTitle: '本地导入 MIDI',
    importedSectionSub: '仅保存在当前浏览器本地存储，不上传服务器',
    deleteImportedAria: (title) => `删除本地曲目 ${title}`,
    dropMidiOverlayTitle: '松开鼠标以导入 MIDI 文件',
    dropMidiOverlaySub: '支持标准 .mid / .midi（Format 0 / 1），导入后立即播放',
    footerCreditsPrefix: '音源致谢：',
    importMidiError: (fileName, reason) => `导入 ${fileName} 失败：${reason}`,
  },
  visualizer: {
    backToLibrary: '返回曲库',
    modeWaterfall: '琴键落下',
    modeSheet: '五线谱',
    songInfo: '曲目介绍',
    settings: '设置',
    measureBeat: (measure, beat) => `第 ${measure} 小节 · 第 ${beat} 拍`,
    freePlayHint: '支持 A–L 自由弹奏 / Shift 延音',
    stageLegendRh: '右手旋律',
    stageLegendLh: '左手伴奏',
    stageLegendUser: '自由弹奏',
    audioUnlockHint: '点击开启声音并开始演奏',
  },
  controlBar: {
    ariaLabel: '播放控制栏',
    progressAria: '播放进度',
    play: '播放',
    pause: '暂停',
    playTitle: '播放 (Space)',
    pauseTitle: '暂停 (Space)',
    restart: '从头开始',
    restartTitle: '从头开始 (R)',
    speedTitle: '调节播放速度',
    speedDown: '减速',
    speedUp: '加速',
    speedSlider: '速度倍率',
    originalSpeed: '原速',
    originalSpeedTitle: '恢复原速 (1.00x)',
    handsAria: '练习手部选择',
    badgeModeAria: '音符提示显示模式',
    metronomeAria: '节拍器 Metronome',
    metronomeOn: '关闭节拍器 Metronome',
    metronomeOff: '开启节拍器 Metronome',
    cameraAria: '相机视角',
    cameraHint: '左键/单指拖空白旋转 · 右键/双指平移缩放 · 滚轮缩放 · 双击或再点预设复位',
    cameraClassic: '经典',
    cameraPerformer: '演奏者',
    cameraCinematic: '电影',
    cameraClassicTitle: '经典视角 Classic',
    cameraPerformerTitle: '演奏者视角 Performer',
    cameraCinematicTitle: '电影视角 Cinematic',
    handBothTitle: '双手 Both Hands',
    handRightTitle: '右手 Right Hand (RH)',
    handLeftTitle: '左手 Left Hand (LH)',
    badgeFinger: '指法',
    badgeSolfege: '唱名',
    badgeNote: '音名',
    badgeJianpu: '简谱',
    badgeOff: '关',
    badgeOffTitle: '关闭提示 Off',
    mute: '静音',
    unmute: '取消静音',
    volumeAria: '音量',
    vocalSolfege: '人声唱音',
    vocalSolfegeOn: '关闭人声唱音 Vocal',
    vocalSolfegeOff: '开启人声唱音 Vocal',
    prevTrack: '上一首',
    nextTrack: '下一首',
    prevTrackTitle: (trackTitle?: string) =>
      trackTitle ? `上一首：${trackTitle} ([)` : '上一首 ([)',
    nextTrackTitle: (trackTitle?: string) =>
      trackTitle ? `下一首：${trackTitle} (])` : '下一首 (])',
    playlistToggle: '播放列表',
    playlistToggleTitle: (pos: number, total: number, nextTitle?: string, isSingleLoop?: boolean) => {
      const base = `播放列表 (${pos}/${total})`;
      if (isSingleLoop) return `${base} · 单曲循环中`;
      return nextTitle ? `${base} · 下一首：${nextTitle}` : base;
    },
    playModeListLoop: '列表循环',
    playModeSingleLoop: '单曲循环',
    playModeShuffle: '随机播放',
    playModeButtonTitle: (mode: 'list-loop' | 'single-loop' | 'shuffle', nextTitle?: string) => {
      const modeName =
        mode === 'single-loop' ? '单曲循环' : mode === 'shuffle' ? '随机播放' : '列表循环';
      if (mode === 'single-loop') return `播放顺序：${modeName}（点击切换为随机播放）`;
      const switchHint = mode === 'list-loop' ? '点击切换为单曲循环' : '点击切换为列表循环';
      return nextTitle
        ? `播放顺序：${modeName} · 下一首：${nextTitle}（${switchHint}）`
        : `播放顺序：${modeName}（${switchHint}）`;
    },
  },
  playlist: {
    title: '播放列表',
    closeAria: '关闭播放列表',
    sourcePrefix: '列表来源：',
    modeAria: '播放顺序模式',
    modeListLoop: '列表循环',
    modeSingleLoop: '单曲循环',
    modeShuffle: '随机播放',
    reshuffle: '重新洗牌',
    reshuffleTitle: '重新随机打乱播放顺序',
    upNextLabel: '下一首',
    upNextPlayHint: '点击立即播放',
    singleLoopBannerTitle: '单曲循环中（播完重播当前曲目）',
    singleLoopBannerDesc: (manualNextTitle?: string) =>
      manualNextTitle ? `手动切下一首：${manualNextTitle}` : '当前列表仅此一首',
    singleTrackLoopDesc: '当前列表仅一首曲目，播完后自动重播',
    nextBadge: '下一首',
    currentBadge: '当前',
    searchPlaceholder: '在当前列表中搜索曲名或作曲家…',
    searchAria: '筛选播放列表',
    clearSearch: '清空搜索',
    locateCurrent: '定位当前',
    locateCurrentTitle: '滚动定位到正在播放的曲目',
    emptyList: '播放列表为空',
    emptyMatch: '列表中未找到匹配的曲目',
    filteredCount: (shown: number, total: number) => `匹配 ${shown} / ${total} 首`,
    jumpNextBtn: '跳至此曲',
    importedTag: '本地',
    shortcutHint: '快捷键：[ 上一首 · ] 下一首',
  },
  settingsDrawer: {
    title: '演奏与显示设置',
    closeAria: '关闭设置',
    sectionPresets: '场景预设',
    resetDefaultsBtn: '恢复默认',
    presetChoices: [
      { value: 'practice', label: '练琴' },
      { value: 'sightRead', label: '视奏' },
      { value: 'concert', label: '欣赏' },
    ],
    sectionStage: '3D 舞台与视角',
    waterfallOnlyBadge: '瀑布流视图生效',
    cameraLabel: '镜头视角',
    cameraResetBtn: '恢复默认视角',
    cameraResetHint: '点击当前已选视角或右侧按钮可立即重置相机角度',
    handsLabel: '半透明演奏手模',
    handsDesc: '显示 3D 双手按压琴键与跨手避让动作',
    fallRate: '瀑布流下落速度',
    sectionPerformance: '显示与性能',
    frameRateLabel: '渲染帧率',
    frameRateNativeOption: '原生刷新率',
    frameRate60Option: '60 FPS 节能',
    frameRateDesc: '默认跟随显示器刷新率；高刷屏可切至 60 FPS 降低显卡占用与发热',
    sectionNotation: '琴键与谱面标注',
    sectionKeyLabels: '琴键标签',
    sectionBadge: '音符提示显示',
    badgeHint: '同步切换瀑布流、指尖与五线谱上的音符标注',
    dynamicsLabel: '力度记号 (pp–ff)',
    dynamicsDesc: '随触键轻重（pp–ff）显示按键发光与波纹',
    pedalDesc: '自动触发并显示踏板与止音器联动',
    showLyricsBarLabel: '唱名歌词条',
    showLyricsBarDesc: '显示分句高亮的主旋律唱名跟唱条（瀑布流视图）',
    sectionVocalLyrics: '唱名与人声跟唱',
    solfegeSystemLabel: '唱名体系',
    fixedDoOption: '固定调',
    movableDoOption: '首调',
    vocalModeLabel: '人声唱名领唱',
    vocalModeDesc: (system) =>
      `跟随当前${system === 'fixed' ? '固定调' : '首调'}主旋律领唱，不叠唱和弦`,
    vocalVolumeLabel: '人声音量',
    sectionAudio: '音频引擎',
    masterVolumeLabel: '主音量',
    metronomeLabel: '节拍器',
    metronomeDesc: '播放时提示每小节强弱拍',
    engineModeLabel: '当前音色引擎',
    engineSalamander: 'Salamander 真实采样',
    engineLoading: (loaded, total) => `采样加载中 (${loaded}/${total})`,
    engineSynth: '物理谐波合成',
    sectionKeyboardGuide: '键盘自由弹奏',
    keyboardGuideSummary: 'A–L · Space · R · Shift · Esc',
    keyboardGuideAria: '电脑键盘对应琴键示意图',
    keyboardGuideNote: '用电脑键盘 A–L / ;（白键）与 W E T Y U O P（黑键）弹奏，或直接点击 / 滑动下方 3D 琴键。',
    shortcutPlayPause: '播放 / 暂停',
    shortcutRestart: '重头开始演奏',
    shortcutPedal: '按住延音踏板',
    shortcutClose: '关闭设置面板',
    sectionCredits: '开源与音源致谢',
    creditSalamanderDesc: '钢琴采样 · Alexander Holm',
    creditSolfegeDesc: '唱名发音 · Frieve-A',
    creditHandsDesc: '3D 手部模型 · @webxr-input-profiles/assets',
    creditAppDesc: '应用程序源代码 · ypwhs/PianoVis',
    badgeChoices: [
      { value: 'finger', label: '指法 Fingering (1–5)' },
      { value: 'solfege', label: '唱名 Solfège (Do Re)' },
      { value: 'note', label: '音名 Pitch (C4)' },
      { value: 'jianpu', label: '简谱 Jianpu (1 2 3)' },
      { value: 'none', label: '关闭 Off' },
    ],
    keyLabelChoices: [
      { value: 'none', label: '隐藏' },
      { value: 'note', label: '音名 (C4)' },
      { value: 'solfege', label: '唱名 (Do)' },
    ],
    cameraChoices: [
      { value: 'classic', label: '经典' },
      { value: 'performer', label: '演奏者' },
      { value: 'cinematic', label: '电影' },
    ],
  },
  songInfoDrawer: {
    title: '曲目介绍',
    closeAria: '关闭曲目介绍',
    sectionNames: '名称档案',
    popularLabel: '大众俗称 / 别名',
    officialZhLabel: '官方中文名',
    officialEnLabel: '官方英文名',
    originalLabel: '原始语言原名',
    opusLabel: '作品编号 / 专辑出处',
    sectionTheory: '乐理参数概览',
    keyLabel: '调号 Key',
    timeLabel: '拍号 Time',
    tempoLabel: '速度 Tempo',
    difficultyLabel: '难度 Level',
    notesLabel: '音符 Notes',
    durationLabel: '时长 Duration',
    tempoMarkingLabel: '速度术语 Tempo Marking',
    sectionIntro: '作品详细介绍',
    sectionTips: '弹奏与练琴要点',
  },
  sheet: {
    seekHint: '点击五线谱任意位置即可跳转播放',
    ariaLabel: '五线谱乐谱视图，点击可跳转至对应小节与拍子',
    crossoverTag: '跨手',
    rh: '右手',
    lh: '左手',
    crossover: '跨手',
    crossoverTitle: '一只手跨越另一只手音区，或双手跨谱表接力',
    handShift: '移位',
    handShiftTitle: '手位移动提示：带圆圈的指法表示此处需要挪动手位',
  },
  pedalWidget: {
    ariaLabel: '钢琴三踏板',
    unaCordaTop: '柔音',
    unaCordaSub: 'Una Corda',
    sostenutoTop: '持音',
    sostenutoSub: 'Sostenuto',
    sustainTop: '延音',
    sustainSub: 'Sustain',
    sustainTitle: '延音踏板 Sustain',
  },
  fpsBadge: {
    title: '实时渲染帧率',
  },
  lyricsBar: {
    ariaLabel: '主旋律唱音栏',
    leadSolfegeLabel: '主旋律唱音',
    movableDoBadge: '首调',
    fixedDoBadge: '固定调',
    hideBarTitle: '隐藏主旋律唱音栏',
    showBarBtn: '唱音栏',
  },
  violin: {
    instrumentPiano: '钢琴',
    instrumentViolin: '小提琴',
    instrumentSwitcherAria: '乐器切换',
    subtitle: '3D 小提琴可视化演奏、把位指法与弓法练习',
    pillStrings: '四弦把位指板',
    pillBowing: '实时弓法演示',
    pillModes: '3D 舞台 / 五线谱',
    searchPlaceholder: '搜索曲名、作曲家、巴赫、维瓦尔第、帕格尼尼或调号…',
    repertoireHeading: '小提琴曲库',
    modeStage: '3D 舞台',
    modeSheet: '五线谱',
    backToViolinLibrary: '小提琴曲库',
    cameraChoices: [
      { value: 'third-person', label: '第三视角', title: '第三视角 · 观演全景 (1)' },
      { value: 'first-person', label: '第一视角', title: '第一视角 · 演奏者视点 (2)' },
      { value: 'fingerboard', label: '指板特写', title: '左手把位指板特写 (3)' },
      { value: 'bowing', label: '运弓特写', title: '右手运弓与琴码特写 (4)' },
    ],
    stringLabel: '弦',
    fingerLabel: '指',
    openString: '空弦',
    positionLabel: (pos: number) => `${pos} 把位`,
    downBow: '下弓',
    upBow: '上弓',
    loopSetA: '设为 A 点',
    loopSetB: '设为 B 点并循环',
    loopClear: '取消 A-B 循环',
    loopLabel: 'A-B 循环',
    settingsTitle: '小提琴演奏设置',
    showBow: '显示琴弓',
    showBowDesc: '实时演示上下弓运行与贴弦触点',
    showHands: '显示半透明双手',
    showHandsDesc: '在指板与弓根处实时演示左手按弦与右手运弓持弓手型',
    showFingerMarkers: '按弦指位标记',
    showFingerMarkersDesc: '在指板上高亮左手按弦手指与音准位置',
    showNoteHighway: '音符引导带',
    showNoteHighwayDesc: '在舞台底部显示四弦视奏引导带，并在指板表面呈现预判圆环',
    showStringLabels: '琴弦标签',
    showStringLabelsDesc: '在琴弦末端显示 G / D / A / E 弦标识',
    showPositionGuide: '把位参考线',
    showPositionGuideDesc: '标示 1–7 把位分区与换把提示',
    showBowingMarks: '弓法与指法标记',
    showBowingMarksDesc: '在五线谱上显示 ⊓/∨ 弓向与 0–4 指法',
    showDynamics: '力度动态响应',
    showDynamicsDesc: '音符亮度与弓速随强弱记号变化',
    highwaySpeed: '轨道流速',
    reverbMix: '音乐厅混响',
    footerHint: '打开曲目即可体验 3D 指板按弦与运弓演示，支持点击指板试音与 1–4 视角切换',
    doubleStop: '双音',
    tripleStop: '三音和弦',
    quadrupleStop: '四音和弦',
    polyChordBadge: (maxPoly: number) => (maxPoly >= 3 ? `${maxPoly}音和弦` : '双音 / 和弦'),
  },
  guitar: {
    instrumentGuitar: '吉他',
    subtitle: '3D 吉他可视化演奏、六线谱指法与拨弦演示',
    pillStrings: '六弦品位指板',
    pillTab: '五线谱 / 六线谱',
    pillModes: '3D 舞台 / 双谱视图',
    searchPlaceholder: '搜索曲名、塔雷加、阿尔贝尼斯、巴赫、索尔、卡鲁利或调号…',
    repertoireHeading: '吉他曲库',
    modeStage: '3D 舞台',
    modeSheet: '乐谱',
    backToGuitarLibrary: '吉他曲库',
    cameraChoices: [
      { value: 'third-person', label: '第三视角', title: '第三视角 · 观演全景 (1)' },
      { value: 'first-person', label: '第一视角', title: '第一视角 · 演奏者视点 (2)' },
      { value: 'fretboard', label: '指板特写', title: '左手品位与大横按特写 (3)' },
      { value: 'picking', label: '拨弦特写', title: '音孔与右手拨弦特写 (4)' },
    ],
    sheetModeLabel: '谱面显示模式',
    sheetModeChoices: [
      { value: 'both', label: '五线谱+六线谱' },
      { value: 'tab', label: '仅六线谱' },
      { value: 'staff', label: '仅五线谱' },
    ],
    stringLabel: '弦',
    fretLabel: (fret: number) => (fret === 0 ? '空弦' : `${fret} 品`),
    fingerLabel: '指',
    openString: '空弦',
    positionLabel: (pos: number) => `${pos} 把位`,
    barreLabel: (romanFret: string) => `大横按 ${romanFret}`,
    strumDown: '下扫',
    strumUp: '上扫',
    loopSetA: '设为 A 点',
    loopSetB: '设为 B 点并循环',
    loopClear: '取消 A-B 循环',
    loopLabel: 'A-B 循环',
    settingsTitle: '吉他演奏设置',
    showHands: '显示半透明双手',
    showHandsDesc: '在指板与音孔上方实时演示左右手按弦与拨弦指法',
    showPluckIndicator: '拨弦光环与扫弦提示',
    showPluckIndicatorDesc: '在音孔与琴弦上方显示右手 p/i/m/a 拨弦与扫弦脉冲',
    showFingerMarkers: '品位按弦标记',
    showFingerMarkersDesc: '在指板上高亮左手按弦指号与大横按条',
    showNoteHighway: '六线视奏引导带',
    showNoteHighwayDesc: '在舞台底部显示 1e–6E 横向六线谱滚动视奏带',
    showStringLabels: '琴弦标签',
    showStringLabelsDesc: '在琴弦与品格旁显示 E6–e1 弦名标识',
    showFretGuide: '品位与把位参考',
    showFretGuideDesc: '标示把位区间与大横按辅助线',
    showRightHandMarks: '右手 p/i/m/a 标记',
    showRightHandMarksDesc: '在谱面与视奏带显示右手拨弦指法与扫弦箭头',
    showDynamics: '力度动态响应',
    showDynamicsDesc: '弦振幅度、音色亮度与光环随强弱记号变化',
    highwaySpeed: '引导带流速',
    reverbMix: '音乐厅混响',
    footerHint: '打开曲目即可体验 3D 指板按弦与扫弦演示，支持点按琴弦试音、A–; 弹奏与 1–4 视角切换',
    chordBadgeCount: (count: number) => `${count} 处和弦`,
    polyChordBadge: (maxPoly: number) => (maxPoly >= 5 ? `${maxPoly}弦和弦` : maxPoly >= 3 ? `${maxPoly}音和弦` : '双音 / 复音'),
    barreCue: '大横按',
    notationSectionTitle: '谱面与奏法标注',
  },
  drums: {
    instrumentDrums: '架子鼓',
    subtitle: '3D 架子鼓与伴奏',
    pillKit: '9 件套鼓组',
    pillNotation: '标准 PAS 鼓谱',
    pillBacking: '原曲伴奏合奏',
    searchPlaceholder: '搜索曲名、海阔天空、卡农、Swing、Paradiddle 或律动风格…',
    repertoireHeading: '架子鼓曲库',
    modeStage: '3D 舞台',
    modeSheet: '鼓谱',
    backToDrumLibrary: '架子鼓曲库',
    cameraChoices: [
      { value: 'third-person', label: '第三视角', title: '第三视角 · 全套鼓组舞台 (1)' },
      { value: 'first-person', label: '鼓手视角', title: '鼓手视角 · 第一人称俯视 (2)' },
      { value: 'overhead', label: '俯拍全景', title: '垂直俯拍 · 鼓面布局全景 (3)' },
      { value: 'pedals', label: '双脚踏板', title: '底鼓踩槌与踩镲踏板特写 (4)' },
      { value: 'side-profile', label: '侧拍视角', title: '左前方侧拍 · 鼓手侧面与全套鼓组 (5)' },
    ],
    backingTrackBadge: '原曲伴奏',
    pureDrumBadge: '纯鼓曲目',
    backingEnabled: '同步原曲伴奏',
    backingEnabledDesc: '与鼓声共享前瞻时钟实时合奏同源原曲伴奏声部',
    backingVolume: '伴奏音量',
    pureDrumHint: '当前为纯鼓独奏/练习曲目，无附带原曲伴奏',
    loopSetA: '设为 A 点',
    loopSetB: '设为 B 点并循环',
    loopClear: '取消 A-B 循环',
    loopLabel: 'A-B 循环',
    settingsTitle: '架子鼓演奏设置',
    showHands: '显示双手',
    showHandsDesc: '在鼓棒支点上显示半透明对称握棒双手',
    showFeet: '显示双脚',
    showFeetDesc: '显示右脚底鼓踏板与左脚踩镲联动动作',
    showSticks: '显示鼓棒',
    showSticksDesc: '显示 5A 胡桃木鼓棒的预备抬棒与回弹轨迹',
    showNoteHighway: '视奏引导带',
    showNoteHighwayDesc: '在舞台底部显示四行肢体滚动击打提示带',
    showPieceLabels: '鼓件标签',
    showPieceLabelsDesc: '在鼓面与镲片上方显示简称标签',
    showSticking: '棒法标注 (R/L)',
    showStickingDesc: '在谱面与引导带显示 R/L/RF/LF 肢体分配',
    showDynamics: '力度与鬼音',
    showDynamicsDesc: '以重音记号与括号鬼音呈现强弱动态变化',
    highwaySpeed: '引导流速',
    drumVolume: '架子鼓音量',
    reverbMix: '混响空间',
    metronome: '节拍器',
    footerHint: '打开曲目即可体验 3D 鼓棒、双手与双脚踏板联动，支持点击鼓面或按键试打及 1–5 机位切换',
    notationSectionTitle: '谱面与视奏显示',
    legendTitle: '鼓谱图例',
    keyboardHint: '键盘试打：B/V 底鼓 · F/J 军鼓 · H 鼓边 · D/K 闭镲 · E 开镲 · C 踩镲踏板 · R/T/G 通鼓 · Q/U 吊镲 · I/O 叮叮镲',
  },
};

const UI_TEXT_EN: UiTextBundle = {
  common: {
    github: 'GitHub',
    versionLabel: 'Version',
    versionTitle: (version: string) => `Current version ${version}`,
    langSwitchLabel: '中文',
    langToggleTitle: 'Switch to Chinese / 切换为中文界面',
    themeToLight: 'Switch to Light Mode',
    themeToDark: 'Switch to Dark Mode',
    rightHand: 'RH',
    leftHand: 'LH',
    bothHands: 'Both',
    crossover: 'Hand Cross',
    handShift: 'Shift',
    handShiftTitle: 'Hand Position Shift: circled fingering marks a move to a new hand position',
    sustainPedal: 'Sustain Pedal',
    unaCordaPedal: 'Una Corda',
    sostenutoPedal: 'Sostenuto',
    off: 'Off',
    resetView: 'Reset View',
  },
  home: {
    subtitle: '3D piano visualizer and fingering practice',
    pill3dKeys: '88-Key 3D Piano',
    pillHands: 'Natural Fingering',
    pillModes: 'Waterfall / Sheet',
    all: 'All',
    searchPlaceholder: 'Search titles, composers, Jay Chou, Chopin, Hisaishi, or key…',
    searchAria: 'Search songs',
    clearSearch: 'Clear search',
    resetFilters: 'Reset filters',
    clearFiltersShowAll: 'Clear filters to view all songs',
    noMatches: 'No songs match the current filters',
    repertoireHeading: 'Repertoire',
    showingCount: (shown, total) => `${shown} / ${total} songs`,
    rhLegend: 'Right Hand',
    lhLegend: 'Left Hand',
    playCta: 'Play',
    loading: 'Loading…',
    noteEvents: (count) => `${count} notes`,
    songCountSuffix: (count) => `${count}`,
    alsoKnownAs: (alias) => `aka ${alias}`,
    footerPrefix: 'Play freely with keyboard',
    footerSuffix: 'or open a piece and click / slide on the 3D keys',
    artistFilterPop: 'Artist Filter',
    artistFilterEtude: 'Composer / Method',
    artistFilterModern: 'Modern Piano Composers',
    artistFilterOst: 'Soundtrack Composers',
    artistFilterClassical: 'Classical Composers',
    expandAllArtists: (count) => `Show all (${count})`,
    collapseArtists: 'Collapse',
    allArtists: 'All Artists',
    allEtudes: 'All Etudes',
    allComposers: 'All Composers',
    allGrades: 'All Grades',
    tierBeginner: 'Grades 1–2 · Starter',
    tierIntermediate: 'Grades 3–5 · Early-Int',
    tierAdvanced: 'Grades 6–8 · Upper-Int',
    tierVirtuoso: 'Grades 9–10 · Concert',
    gradeLabel: (grade) => `Grade ${grade}`,
    prevPage: 'Prev',
    nextPage: 'Next',
    paginationSummary: (total, page, totalPages, start, end) =>
      `${total} songs · Page ${page} / ${totalPages} (${start}–${end})`,
    filterToggle: 'Filter',
    filterToggleAria: 'Toggle filters',
    groupByLabel: 'Group',
    difficultyLabel: 'Grade',
    keyLabel: 'Key',
    sortByLabel: 'Sort',
    importMidiBtn: 'Import MIDI',
    importMidiTitle: 'Import local .mid / .midi files stored only in this browser',
    importedSectionTitle: 'Imported MIDI',
    importedSectionSub: 'Saved locally in your browser — never uploaded',
    deleteImportedAria: (title) => `Delete local song ${title}`,
    dropMidiOverlayTitle: 'Drop MIDI file to import',
    dropMidiOverlaySub: 'Supports standard .mid / .midi (Format 0 / 1)',
    footerCreditsPrefix: 'Audio: ',
    importMidiError: (fileName, reason) => `Failed to import ${fileName}: ${reason}`,
  },
  visualizer: {
    backToLibrary: 'Library',
    modeWaterfall: 'Waterfall',
    modeSheet: 'Sheet',
    songInfo: 'Info',
    settings: 'Settings',
    measureBeat: (measure, beat) => `Bar ${measure} · Beat ${beat}`,
    freePlayHint: 'A–L free play / Shift sustain',
    stageLegendRh: 'Right Hand',
    stageLegendLh: 'Left Hand',
    stageLegendUser: 'Free Play',
    audioUnlockHint: 'Click to enable sound & play',
  },
  controlBar: {
    ariaLabel: 'Playback controls',
    progressAria: 'Playback progress',
    play: 'Play',
    pause: 'Pause',
    playTitle: 'Play (Space)',
    pauseTitle: 'Pause (Space)',
    restart: 'Restart',
    restartTitle: 'Restart (R)',
    speedTitle: 'Adjust playback speed',
    speedDown: 'Slower',
    speedUp: 'Faster',
    speedSlider: 'Playback speed',
    originalSpeed: '1x',
    originalSpeedTitle: 'Reset speed (1.00x)',
    handsAria: 'Hand practice mode',
    badgeModeAria: 'Note label mode',
    metronomeAria: 'Metronome',
    metronomeOn: 'Disable Metronome',
    metronomeOff: 'Enable Metronome',
    cameraAria: 'Camera presets',
    cameraHint: 'Left/1-finger drag empty space to orbit · Right/2-finger drag to pan & pinch zoom · Scroll to zoom · Double-click or click preset to reset',
    cameraClassic: 'Classic',
    cameraPerformer: 'Performer',
    cameraCinematic: 'Cinema',
    cameraClassicTitle: 'Classic View',
    cameraPerformerTitle: 'Performer View',
    cameraCinematicTitle: 'Cinematic View',
    handBothTitle: 'Both Hands',
    handRightTitle: 'Right Hand (RH)',
    handLeftTitle: 'Left Hand (LH)',
    badgeFinger: 'Finger',
    badgeSolfege: 'Solfège',
    badgeNote: 'Pitch',
    badgeJianpu: 'Number',
    badgeOff: 'Off',
    badgeOffTitle: 'Hide labels',
    mute: 'Mute',
    unmute: 'Unmute',
    volumeAria: 'Volume',
    vocalSolfege: 'Vocal',
    vocalSolfegeOn: 'Disable Vocal Solfege',
    vocalSolfegeOff: 'Enable Vocal Solfege',
    prevTrack: 'Previous track',
    nextTrack: 'Next track',
    prevTrackTitle: (trackTitle?: string) =>
      trackTitle ? `Previous: ${trackTitle} ([)` : 'Previous track ([)',
    nextTrackTitle: (trackTitle?: string) =>
      trackTitle ? `Next: ${trackTitle} (])` : 'Next track (])',
    playlistToggle: 'Playlist',
    playlistToggleTitle: (pos: number, total: number, nextTitle?: string, isSingleLoop?: boolean) => {
      const base = `Playlist (${pos}/${total})`;
      if (isSingleLoop) return `${base} · Single loop`;
      return nextTitle ? `${base} · Up next: ${nextTitle}` : base;
    },
    playModeListLoop: 'List Loop',
    playModeSingleLoop: 'Single Loop',
    playModeShuffle: 'Shuffle',
    playModeButtonTitle: (mode: 'list-loop' | 'single-loop' | 'shuffle', nextTitle?: string) => {
      const modeName =
        mode === 'single-loop' ? 'Single Loop' : mode === 'shuffle' ? 'Shuffle' : 'List Loop';
      if (mode === 'single-loop') return `Order: ${modeName} (click for Shuffle)`;
      const switchHint = mode === 'list-loop' ? 'click for Single Loop' : 'click for List Loop';
      return nextTitle
        ? `Order: ${modeName} · Up next: ${nextTitle} (${switchHint})`
        : `Order: ${modeName} (${switchHint})`;
    },
  },
  playlist: {
    title: 'Playlist',
    closeAria: 'Close playlist',
    sourcePrefix: 'Source: ',
    modeAria: 'Play order mode',
    modeListLoop: 'List Loop',
    modeSingleLoop: 'Single Loop',
    modeShuffle: 'Shuffle',
    reshuffle: 'Reshuffle',
    reshuffleTitle: 'Randomize the queue order again',
    upNextLabel: 'Up Next',
    upNextPlayHint: 'Click to play now',
    singleLoopBannerTitle: 'Single loop active (replays current track)',
    singleLoopBannerDesc: (manualNextTitle?: string) =>
      manualNextTitle ? `Manual next: ${manualNextTitle}` : 'Only one track in this queue',
    singleTrackLoopDesc: 'Only one track in this queue — replays when finished',
    nextBadge: 'Next',
    currentBadge: 'Now',
    searchPlaceholder: 'Filter this playlist by title or composer…',
    searchAria: 'Filter playlist',
    clearSearch: 'Clear filter',
    locateCurrent: 'Locate',
    locateCurrentTitle: 'Scroll to the current track',
    emptyList: 'Playlist is empty',
    emptyMatch: 'No tracks match your filter',
    filteredCount: (shown: number, total: number) => `${shown} / ${total} matched`,
    jumpNextBtn: 'Play next',
    importedTag: 'Local',
    shortcutHint: 'Shortcuts: [ Prev · ] Next',
  },
  settingsDrawer: {
    title: 'Playback Settings',
    closeAria: 'Close settings',
    sectionPresets: 'Quick Presets',
    resetDefaultsBtn: 'Reset',
    presetChoices: [
      { value: 'practice', label: 'Practice' },
      { value: 'sightRead', label: 'Sight-Read' },
      { value: 'concert', label: 'Concert' },
    ],
    sectionStage: '3D Stage & Camera',
    waterfallOnlyBadge: 'Waterfall view',
    cameraLabel: 'Camera Preset',
    cameraResetBtn: 'Reset View',
    cameraResetHint: 'Click the active preset or Reset View to restore camera angle',
    handsLabel: 'Translucent Hands',
    handsDesc: 'Articulated 3D hands following fingering & crossovers',
    fallRate: 'Waterfall Speed',
    sectionPerformance: 'Display & Performance',
    frameRateLabel: 'Frame Rate',
    frameRateNativeOption: 'Native',
    frameRate60Option: '60 FPS Saver',
    frameRateDesc: 'Match display refresh by default; switch to 60 FPS on high-refresh screens to reduce GPU load',
    sectionNotation: 'Keyboard & Notation',
    sectionKeyLabels: 'Key Labels',
    sectionBadge: 'Note Hint Overlay',
    badgeHint: 'Sync labels across waterfall notes, fingertips, and sheet music',
    dynamicsLabel: 'Dynamic Markings',
    dynamicsDesc: 'Key glow and ripples respond to touch velocity (pp–ff)',
    pedalDesc: 'Apply and visualize damper pedal events',
    showLyricsBarLabel: 'Solfège Ribbon',
    showLyricsBarDesc: 'Show phrase-grouped melody solfège bar (waterfall view)',
    sectionVocalLyrics: 'Solfege & Vocal Guide',
    solfegeSystemLabel: 'Solfege System',
    fixedDoOption: 'Fixed-Do',
    movableDoOption: 'Movable-Do',
    vocalModeLabel: 'Vocal Solfege Guide',
    vocalModeDesc: (system) =>
      `Sings the lead melody in ${system === 'fixed' ? 'Fixed-Do' : 'Movable-Do'} without chords`,
    vocalVolumeLabel: 'Vocal Volume',
    sectionAudio: 'Audio Engine',
    masterVolumeLabel: 'Master Volume',
    metronomeLabel: 'Metronome',
    metronomeDesc: 'Click cue marking each bar downbeat',
    engineModeLabel: 'Engine Mode',
    engineSalamander: 'Salamander Grand',
    engineLoading: (loaded, total) => `Loading (${loaded}/${total})`,
    engineSynth: 'Harmonic Synth',
    sectionKeyboardGuide: 'Keyboard Free Play',
    keyboardGuideSummary: 'A–L · Space · R · Shift · Esc',
    keyboardGuideAria: 'Computer keyboard to piano key mapping',
    keyboardGuideNote: 'Play with A–L / ; (white) and W E T Y U O P (black), or click / slide on the 3D keys.',
    shortcutPlayPause: 'Play / Pause',
    shortcutRestart: 'Restart Song',
    shortcutPedal: 'Hold Sustain Pedal',
    shortcutClose: 'Close Drawer',
    sectionCredits: 'Credits & Licenses',
    creditSalamanderDesc: 'Piano Samples · Alexander Holm',
    creditSolfegeDesc: 'Vocal Solfège · Frieve-A',
    creditHandsDesc: '3D Hand Models · @webxr-input-profiles/assets',
    creditAppDesc: 'Application Source · ypwhs/PianoVis',
    badgeChoices: [
      { value: 'finger', label: 'Fingering (1–5)' },
      { value: 'solfege', label: 'Solfège (Do Re)' },
      { value: 'note', label: 'Pitch (C4)' },
      { value: 'jianpu', label: 'Jianpu (1 2 3)' },
      { value: 'none', label: 'Off' },
    ],
    keyLabelChoices: [
      { value: 'none', label: 'Off' },
      { value: 'note', label: 'Note (C4)' },
      { value: 'solfege', label: 'Solfège' },
    ],
    cameraChoices: [
      { value: 'classic', label: 'Classic' },
      { value: 'performer', label: 'Performer' },
      { value: 'cinematic', label: 'Cinematic' },
    ],
  },
  songInfoDrawer: {
    title: 'Piece Info',
    closeAria: 'Close piece info',
    sectionNames: 'Titles & Catalog',
    popularLabel: 'Aliases / Nicknames',
    officialZhLabel: 'Chinese Title',
    officialEnLabel: 'English Title',
    originalLabel: 'Original Title',
    opusLabel: 'Opus / Album',
    sectionTheory: 'Musical Parameters',
    keyLabel: 'Key Signature',
    timeLabel: 'Time Signature',
    tempoLabel: 'Tempo',
    difficultyLabel: 'Difficulty',
    notesLabel: 'Notes',
    durationLabel: 'Duration',
    tempoMarkingLabel: 'Tempo Marking',
    sectionIntro: 'Background & Notes',
    sectionTips: 'Practice Tips',
  },
  sheet: {
    seekHint: 'Click anywhere on the grand staff to jump',
    ariaLabel: 'Grand staff sheet music view; click to seek',
    crossoverTag: 'Cross',
    rh: 'RH',
    lh: 'LH',
    crossover: 'Hand Cross',
    crossoverTitle: 'One hand crosses over the other or hands alternate across staves',
    handShift: 'Shift',
    handShiftTitle: 'Hand Position Shift: circled fingering marks a move to a new hand position',
  },
  pedalWidget: {
    ariaLabel: 'Piano three-pedal lyre',
    unaCordaTop: 'Soft',
    unaCordaSub: 'Una Corda',
    sostenutoTop: 'Sost.',
    sostenutoSub: 'Sostenuto',
    sustainTop: 'Sustain',
    sustainSub: 'Damper',
    sustainTitle: 'Sustain / Damper Pedal',
  },
  fpsBadge: {
    title: 'Live rendering FPS',
  },
  lyricsBar: {
    ariaLabel: 'Lead solfège bar',
    leadSolfegeLabel: 'Lead Solfège',
    movableDoBadge: 'Movable Do',
    fixedDoBadge: 'Fixed Do',
    hideBarTitle: 'Hide lead solfège bar',
    showBarBtn: 'Solfège Bar',
  },
  violin: {
    instrumentPiano: 'Piano',
    instrumentViolin: 'Violin',
    instrumentSwitcherAria: 'Switch instrument',
    subtitle: '3D violin visualizer, fingerboard positions & bowing guide',
    pillStrings: 'G–D–A–E Fingerboard',
    pillBowing: 'Live Bowing Motion',
    pillModes: '3D Stage / Sheet',
    searchPlaceholder: 'Search titles, composers, Bach, Vivaldi, Paganini, or key…',
    repertoireHeading: 'Violin Repertoire',
    modeStage: '3D Stage',
    modeSheet: 'Sheet',
    backToViolinLibrary: 'Violin Library',
    cameraChoices: [
      { value: 'third-person', label: '3rd Person', title: 'Third-Person Concert View (1)' },
      { value: 'first-person', label: '1st Person', title: 'First-Person Player POV (2)' },
      { value: 'fingerboard', label: 'Fingerboard', title: 'Left-Hand Fingerboard Close-Up (3)' },
      { value: 'bowing', label: 'Bowing', title: 'Bridge & Bowing Angle (4)' },
    ],
    stringLabel: 'Str',
    fingerLabel: 'Fing',
    openString: 'Open',
    positionLabel: (pos: number) => `Pos ${pos}`,
    downBow: 'Down',
    upBow: 'Up',
    loopSetA: 'Set Loop A',
    loopSetB: 'Set Loop B',
    loopClear: 'Clear A-B Loop',
    loopLabel: 'A-B Loop',
    settingsTitle: 'Violin Playback Settings',
    showBow: 'Show Bow',
    showBowDesc: 'Animate down-bow / up-bow strokes and string contact',
    showHands: 'Translucent 3D Hands',
    showHandsDesc: 'Show articulated left stopping hand and right bow-hold hand',
    showFingerMarkers: 'Finger Markers',
    showFingerMarkersDesc: 'Highlight left-hand finger stops on the fingerboard',
    showNoteHighway: 'Note Guide Ribbon',
    showNoteHighwayDesc: 'Show 4-string sight-reading ribbon and on-fingerboard anticipation rings',
    showStringLabels: 'String Labels',
    showStringLabelsDesc: 'Display G / D / A / E string indicators',
    showPositionGuide: 'Position Guide',
    showPositionGuideDesc: 'Show hand position zones (1st–7th) along the neck',
    showBowingMarks: 'Bowing & Finger Marks',
    showBowingMarksDesc: 'Show ⊓/∨ bow direction and 0–4 fingering on sheet music',
    showDynamics: 'Dynamic Response',
    showDynamicsDesc: 'Scale glow and bow velocity with musical dynamics',
    highwaySpeed: 'Highway Speed',
    reverbMix: 'Hall Reverb',
    footerHint: 'Open a piece for 3D fingerboard & bowing playback, click strings to audition, or press 1–4 for cameras',
    doubleStop: 'Double Stop',
    tripleStop: 'Triple Stop',
    quadrupleStop: 'Quadruple Stop',
    polyChordBadge: (maxPoly: number) => (maxPoly >= 3 ? `${maxPoly}-Note Chords` : 'Double Stops'),
  },
  guitar: {
    instrumentGuitar: 'Guitar',
    subtitle: '3D guitar visualizer, TAB fingering & right-hand pluck guide',
    pillStrings: '6-String Fretboard',
    pillTab: 'Treble-8vb + TAB',
    pillModes: '3D Stage / Sheet',
    searchPlaceholder: 'Search titles, Tarrega, Albeniz, Bach, Sor, Carulli, or key…',
    repertoireHeading: 'Guitar Repertoire',
    modeStage: '3D Stage',
    modeSheet: 'Sheet',
    backToGuitarLibrary: 'Guitar Library',
    cameraChoices: [
      { value: 'third-person', label: '3rd Person', title: 'Third-Person Concert View (1)' },
      { value: 'first-person', label: '1st Person', title: 'First-Person Player POV (2)' },
      { value: 'fretboard', label: 'Fretboard', title: 'Left-Hand Frets & Barre Close-Up (3)' },
      { value: 'picking', label: 'Picking', title: 'Soundhole & Right-Hand Plucking (4)' },
    ],
    sheetModeLabel: 'Sheet Display',
    sheetModeChoices: [
      { value: 'both', label: 'Staff + TAB' },
      { value: 'tab', label: 'TAB Only' },
      { value: 'staff', label: 'Staff Only' },
    ],
    stringLabel: 'Str',
    fretLabel: (fret: number) => (fret === 0 ? 'Open' : `Fret ${fret}`),
    fingerLabel: 'Fing',
    openString: 'Open',
    positionLabel: (pos: number) => `Pos ${pos}`,
    barreLabel: (romanFret: string) => `Barre ${romanFret}`,
    strumDown: 'Down',
    strumUp: 'Up',
    loopSetA: 'Set Loop A',
    loopSetB: 'Set Loop B',
    loopClear: 'Clear A-B Loop',
    loopLabel: 'A-B Loop',
    settingsTitle: 'Guitar Playback Settings',
    showHands: 'Translucent 3D Hands',
    showHandsDesc: 'Show articulated left fretting & right plucking hands over strings',
    showPluckIndicator: 'Pluck & Strum Pulse',
    showPluckIndicatorDesc: 'Show p/i/m/a pluck rings and strum sweep pulses over the soundhole',
    showFingerMarkers: 'Fret Finger Markers',
    showFingerMarkersDesc: 'Highlight left-hand finger stops and barre bars on the fretboard',
    showNoteHighway: '6-String TAB Ribbon',
    showNoteHighwayDesc: 'Show the horizontal 1e–6E sight-reading TAB ribbon at the bottom',
    showStringLabels: 'String Labels',
    showStringLabelsDesc: 'Display E6–e1 string indicators along the fretboard',
    showFretGuide: 'Fret & Position Guide',
    showFretGuideDesc: 'Highlight hand position spans and barre fret cues',
    showRightHandMarks: 'Right-Hand p/i/m/a',
    showRightHandMarksDesc: 'Show p/i/m/a fingering and strum arrows on sheet music and ribbon',
    showDynamics: 'Dynamic Response',
    showDynamicsDesc: 'Scale string vibration, brightness, and glow with dynamics',
    highwaySpeed: 'Ribbon Speed',
    reverbMix: 'Hall Reverb',
    footerHint: 'Open a piece for 3D fretboard & plucking playback, click strings to audition, use A–; to play, or press 1–4 for cameras',
    chordBadgeCount: (count: number) => `${count} Chords`,
    polyChordBadge: (maxPoly: number) => (maxPoly >= 5 ? `${maxPoly}-String Chords` : maxPoly >= 3 ? `${maxPoly}-Note Chords` : 'Polyphonic'),
    barreCue: 'Barre',
    notationSectionTitle: 'Notation & Technique',
  },
  drums: {
    instrumentDrums: 'Drums',
    subtitle: '3D acoustic drum kit visualizer, matched-grip hands & dual-pedal mechanics',
    pillKit: '9-Piece Acoustic Kit',
    pillNotation: 'PAS Drum Notation',
    pillBacking: 'Backing Track Sync',
    searchPlaceholder: 'Search titles, Canon, Bohemian Rhapsody, Swing, Paradiddle, or groove…',
    repertoireHeading: 'Drum Repertoire',
    modeStage: '3D Stage',
    modeSheet: 'Sheet',
    backToDrumLibrary: 'Drum Library',
    cameraChoices: [
      { value: 'third-person', label: '3rd Person', title: 'Third-Person Stage Overview (1)' },
      { value: 'first-person', label: 'Drummer POV', title: 'First-Person Drummer View (2)' },
      { value: 'overhead', label: 'Overhead', title: 'Top-Down Kit Overview (3)' },
      { value: 'pedals', label: 'Pedals', title: 'Kick Beater & Hi-Hat Pedal Close-Up (4)' },
      { value: 'side-profile', label: 'Side View', title: 'Front-Left Side Profile of Drummer & Kit (5)' },
    ],
    backingTrackBadge: 'Backing Track',
    pureDrumBadge: 'Solo Drums',
    backingEnabled: 'Sync Backing Track',
    backingEnabledDesc: 'Play the same-source backing track in lockstep on the shared audio clock',
    backingVolume: 'Backing Volume',
    pureDrumHint: 'Solo drum piece / exercise without a backing track',
    loopSetA: 'Set Loop A',
    loopSetB: 'Set Loop B',
    loopClear: 'Clear A-B Loop',
    loopLabel: 'A-B Loop',
    settingsTitle: 'Drum Playback Settings',
    showHands: 'Show Hands',
    showHandsDesc: 'Render translucent matched-grip hands following both sticks',
    showFeet: 'Show Feet',
    showFeetDesc: 'Render right kick-pedal and left hi-hat pedal footwork',
    showSticks: 'Show Sticks',
    showSticksDesc: 'Animate 5A hickory drumsticks with anticipation and rebound',
    showNoteHighway: 'Sight-Read Ribbon',
    showNoteHighwayDesc: 'Show the 4-lane limb sight-reading ribbon along the bottom',
    showPieceLabels: 'Piece Labels',
    showPieceLabelsDesc: 'Display short kit piece labels above drums and cymbals',
    showSticking: 'Sticking (R/L)',
    showStickingDesc: 'Show R/L/RF/LF sticking cues on notation and ribbon',
    showDynamics: 'Dynamics & Ghosts',
    showDynamicsDesc: 'Display accent marks and parenthesized snare ghost notes',
    highwaySpeed: 'Ribbon Speed',
    drumVolume: 'Drum Volume',
    reverbMix: 'Hall Reverb',
    metronome: 'Metronome',
    footerHint: 'Open a chart for 3D sticks, hands & pedals playback, click drums or use keyboard to play, and press 1–5 for cameras',
    notationSectionTitle: 'Notation & Sight-Reading',
    legendTitle: 'Drum Key',
    keyboardHint: 'Keys: B/V Kick · F/J Snare · H Rim · D/K Closed HH · E Open HH · C Pedal HH · R/T/G Toms · Q/U Crash · I/O Ride',
  },
};

export function getUiText(lang: AppLanguage): UiTextBundle {
  return lang === 'en' ? UI_TEXT_EN : UI_TEXT_ZH;
}
