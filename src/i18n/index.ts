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
  zh: 'PianoVis — 3D 钢琴可视化演奏与指法教学',
  en: 'PianoVis — 3D Piano Visualizer & Fingering Coach',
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
    ost: '影视与纯音乐',
    pop: '流行音乐',
  },
  en: {
    beginner: 'Beginner',
    etude: 'Etudes',
    classical: 'Classical',
    ost: 'Film & OST',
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
    ost: '纯音乐',
    pop: '流行',
  },
  en: {
    beginner: 'Beginner',
    etude: 'Etude',
    classical: 'Classical',
    ost: 'OST',
    pop: 'Pop',
  },
};

export interface UiTextBundle {
  common: {
    github: string;
    langSwitchLabel: string;
    langToggleTitle: string;
    themeToLight: string;
    themeToDark: string;
    rightHand: string;
    leftHand: string;
    bothHands: string;
    crossover: string;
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
  };
  settingsDrawer: {
    title: string;
    closeAria: string;
    sectionVisual: string;
    handsLabel: string;
    handsDesc: string;
    dynamicsLabel: string;
    dynamicsDesc: string;
    pedalLabel: string;
    pedalDesc: string;
    metronomeLabel: string;
    metronomeDesc: string;
    sectionVocalLyrics: string;
    vocalModeLabel: string;
    vocalModeHint: string;
    vocalChoices: Readonly<{ value: 'off' | 'movable' | 'fixed'; label: string }[]>;
    vocalVolumeLabel: string;
    showLyricsBarLabel: string;
    showLyricsBarDesc: string;
    sectionBadge: string;
    badgeHint: string;
    sectionKeyLabels: string;
    sectionWaterfallSpeed: string;
    fallRate: string;
    sectionCamera: string;
    sectionKeyboardGuide: string;
    keyboardGuideAria: string;
    keyboardGuideNote: string;
    shortcutPlayPause: string;
    shortcutRestart: string;
    shortcutPedal: string;
    shortcutClose: string;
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
    noLyricsHint: string;
    importLrc: string;
    closeModalAria: string;
    modalTitle: string;
    pastePlaceholder: string;
    chooseFile: string;
    offsetLabel: string;
    clearLrc: string;
    save: string;
    cancel: string;
    sourceCustom: string;
    sourceBuiltin: string;
    movableDoBadge: string;
    fixedDoBadge: string;
    off: string;
    movableDo: string;
    fixedDo: string;
  };
}

const UI_TEXT_ZH: UiTextBundle = {
  common: {
    github: 'GitHub',
    langSwitchLabel: 'EN',
    langToggleTitle: '切换为英文界面 / Switch to English',
    themeToLight: '切换至日间模式',
    themeToDark: '切换至夜间模式',
    rightHand: '右手',
    leftHand: '左手',
    bothHands: '双手',
    crossover: '换手',
    sustainPedal: '延音 Sustain',
    unaCordaPedal: '柔音 Una Corda',
    sostenutoPedal: '持音 Sostenuto',
    off: '关闭',
    resetView: '复位视角',
  },
  home: {
    subtitle: '沉浸式 3D 钢琴可视化演奏与指法教学',
    pill3dKeys: '3D 琴键建模',
    pillHands: '半透明指法手势',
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
    footerSuffix: '即兴弹奏，或进入演奏厅直接点击 / 滑动 3D 琴键',
    artistFilterPop: '歌手筛选',
    artistFilterEtude: '作曲家 / 教材筛选',
    artistFilterOst: '作曲家筛选',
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
    audioUnlockHint: '浏览器已拦截自动放音 · 点击任意位置开启声音',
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
    cameraHint: '滚轮缩放 · 拖空白平移/俯仰 · 右键旋转 · 双击或再点预设复位',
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
  },
  settingsDrawer: {
    title: '演奏与视觉设置',
    closeAria: '关闭设置',
    sectionVisual: '视觉与指法教学',
    handsLabel: '半透明手势',
    handsDesc: '显示 3D 左右手掌与关节按压、换手抬腕动作',
    dynamicsLabel: '力度与波纹 Dynamics',
    dynamicsDesc: '按触键轻重（pp–ff）呈现发光与波纹',
    pedalLabel: '延音踏板 Sustain',
    pedalDesc: '显示乐谱 Ped. 延音记号、3D 踏板机构与实时状态',
    metronomeLabel: '节拍器 Metronome',
    metronomeDesc: '播放时以木质敲击声提示每小节强弱拍',
    sectionVocalLyrics: '歌词与人声唱音',
    vocalModeLabel: '主旋律唱音发音',
    vocalModeHint: '仅唱主旋律单音（和弦不唱，如有主音则唱主音）',
    vocalChoices: [
      { value: 'off', label: '关' },
      { value: 'movable', label: '首调唱音' },
      { value: 'fixed', label: '固定调唱音' },
    ],
    vocalVolumeLabel: '人声唱音音量',
    showLyricsBarLabel: '显示歌词与唱音字幕栏',
    showLyricsBarDesc: '在瀑布流顶部显示同步歌词与主旋律唱音预览',
    sectionBadge: '音符提示显示',
    badgeHint: '同步切换瀑布流音符条、半透明指尖与五线谱上方的提示标记',
    sectionKeyLabels: '琴键标注',
    sectionWaterfallSpeed: '瀑布流下落速度',
    fallRate: '下落速率',
    sectionCamera: '演奏视角',
    sectionKeyboardGuide: '键盘自由弹奏',
    keyboardGuideAria: '电脑键盘对应琴键示意图',
    keyboardGuideNote: '除使用电脑键盘 A–L / ; 与黑键 W E T Y U O P 自由演奏外，也可直接点击或滑奏下方 3D 钢琴琴键。',
    shortcutPlayPause: '播放 / 暂停',
    shortcutRestart: '重头开始演奏',
    shortcutPedal: '按住延音踏板',
    shortcutClose: '关闭设置面板',
    badgeChoices: [
      { value: 'finger', label: '指法 Fingering (1–5)' },
      { value: 'solfege', label: '唱名 Solfège (Do Re)' },
      { value: 'note', label: '音名 Pitch (C4)' },
      { value: 'jianpu', label: '简谱 Jianpu (1 2 3)' },
      { value: 'none', label: '关闭 Off' },
    ],
    keyLabelChoices: [
      { value: 'none', label: '关闭 Off' },
      { value: 'note', label: '音名 Pitch' },
      { value: 'solfege', label: '唱名 Solfège' },
    ],
    cameraChoices: [
      { value: 'classic', label: '经典视角' },
      { value: 'performer', label: '演奏者视角' },
      { value: 'cinematic', label: '电影视角' },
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
    crossoverTag: '换手',
    rh: '右手',
    lh: '左手',
    crossover: '换手',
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
    ariaLabel: '歌词与主旋律唱音字幕栏',
    leadSolfegeLabel: '主旋律唱音',
    noLyricsHint: '暂无歌词，可导入本地 LRC',
    importLrc: '导入 LRC',
    closeModalAria: '关闭 LRC 导入面板',
    modalTitle: '导入本地 LRC 歌词',
    pastePlaceholder: '粘贴 LRC 歌词或选择文件',
    chooseFile: '选择 .lrc 文件',
    offsetLabel: '时间偏移',
    clearLrc: '清除歌词',
    save: '保存',
    cancel: '取消',
    sourceCustom: '本地 LRC',
    sourceBuiltin: '内置公版',
    movableDoBadge: '首调',
    fixedDoBadge: '固定调',
    off: '关',
    movableDo: '首调唱音',
    fixedDo: '固定调唱音',
  },
};

const UI_TEXT_EN: UiTextBundle = {
  common: {
    github: 'GitHub',
    langSwitchLabel: '中文',
    langToggleTitle: 'Switch to Chinese / 切换为中文界面',
    themeToLight: 'Switch to Light Mode',
    themeToDark: 'Switch to Dark Mode',
    rightHand: 'RH',
    leftHand: 'LH',
    bothHands: 'Both',
    crossover: 'Cross',
    sustainPedal: 'Sustain Pedal',
    unaCordaPedal: 'Una Corda',
    sostenutoPedal: 'Sostenuto',
    off: 'Off',
    resetView: 'Reset View',
  },
  home: {
    subtitle: 'Immersive 3D Piano Visualizer & Fingering Coach',
    pill3dKeys: '3D Piano Modeling',
    pillHands: 'Translucent Hand IK',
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
    footerSuffix: 'or enter a song to click / slide on the 3D keys',
    artistFilterPop: 'Artist Filter',
    artistFilterEtude: 'Composer / Method',
    artistFilterOst: 'Composer Filter',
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
    audioUnlockHint: 'Autoplay muted by browser · Click anywhere to enable sound',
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
    cameraHint: 'Scroll to zoom · Drag empty space to pan/tilt · Right-drag to orbit · Double-click or click preset to reset',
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
  },
  settingsDrawer: {
    title: 'Playback & Visual Settings',
    closeAria: 'Close settings',
    sectionVisual: 'Visuals & Coaching',
    handsLabel: 'Translucent Hands',
    handsDesc: 'Show 3D articulated hands, finger strikes, and wrist lifts',
    dynamicsLabel: 'Dynamics & Ripples',
    dynamicsDesc: 'Scale key glow and ripples by velocity (pp–ff)',
    pedalLabel: 'Sustain Pedal',
    pedalDesc: 'Show score Ped. marks, 3D damper rail, and live pedal state',
    metronomeLabel: 'Metronome',
    metronomeDesc: 'Woodblock click accenting each bar downbeat',
    sectionVocalLyrics: 'Lyrics & Vocal Solfege',
    vocalModeLabel: 'Lead Solfege Voice',
    vocalModeHint: 'Sings only the lead melody line (no chord stacking)',
    vocalChoices: [
      { value: 'off', label: 'Off' },
      { value: 'movable', label: 'Movable Do' },
      { value: 'fixed', label: 'Fixed Do' },
    ],
    vocalVolumeLabel: 'Vocal Volume',
    showLyricsBarLabel: 'Lyrics & Solfege Bar',
    showLyricsBarDesc: 'Show synced lyrics and lead melody solfege preview above the waterfall',
    sectionBadge: 'Note Hint Overlay',
    badgeHint: 'Syncs labels on waterfall notes, fingertips, and sheet music',
    sectionKeyLabels: 'Key Labels',
    sectionWaterfallSpeed: 'Waterfall Fall Speed',
    fallRate: 'Fall Rate',
    sectionCamera: 'Camera Preset',
    sectionKeyboardGuide: 'Keyboard Free Play',
    keyboardGuideAria: 'Computer keyboard to piano key mapping',
    keyboardGuideNote: 'Use keys A–L / ; (white) and W E T Y U O P (black), or click/slide directly on the 3D piano keys.',
    shortcutPlayPause: 'Play / Pause',
    shortcutRestart: 'Restart Song',
    shortcutPedal: 'Hold Sustain Pedal',
    shortcutClose: 'Close Drawer',
    badgeChoices: [
      { value: 'finger', label: 'Fingering (1–5)' },
      { value: 'solfege', label: 'Solfège (Do Re)' },
      { value: 'note', label: 'Pitch (C4)' },
      { value: 'jianpu', label: 'Jianpu (1 2 3)' },
      { value: 'none', label: 'Off' },
    ],
    keyLabelChoices: [
      { value: 'none', label: 'Off' },
      { value: 'note', label: 'Pitch (C4)' },
      { value: 'solfege', label: 'Solfège (Do)' },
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
    crossover: 'Cross',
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
    ariaLabel: 'Lyrics and lead solfege bar',
    leadSolfegeLabel: 'Lead Solfege',
    noLyricsHint: 'No lyrics yet — import a local LRC',
    importLrc: 'Import LRC',
    closeModalAria: 'Close LRC import dialog',
    modalTitle: 'Import Local LRC Lyrics',
    pastePlaceholder: 'Paste LRC lyrics or choose file',
    chooseFile: 'Choose .lrc file',
    offsetLabel: 'Offset',
    clearLrc: 'Clear LRC',
    save: 'Save',
    cancel: 'Cancel',
    sourceCustom: 'Local LRC',
    sourceBuiltin: 'Built-in',
    movableDoBadge: 'Movable Do',
    fixedDoBadge: 'Fixed Do',
    off: 'Off',
    movableDo: 'Movable Do',
    fixedDo: 'Fixed Do',
  },
};

export function getUiText(lang: AppLanguage): UiTextBundle {
  return lang === 'en' ? UI_TEXT_EN : UI_TEXT_ZH;
}
