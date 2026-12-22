# PianoVis 多乐器代码复用、共用架构与工程规范

本文档总结 PianoVis 从单一钢琴应用拓展为多乐器（钢琴、小提琴、吉他、架子鼓及后续管弦/民族乐器）3D 可视化演奏平台后的共用架构分层、核心工程原则、实测分包体积对照与新乐器标准接入清单。所有新增乐器与重构工作均须遵循“先复用再扩展”与“按需真懒加载”的设计准则，在保持 4K 渲染画质与微秒级音画同步的前提下消除重复代码，确保各乐器首页不下载其他乐器的数据分包。

- 小提琴专区面向用户的功能介绍与截图画廊：[小提琴专区使用文档与界面画廊](VIOLIN.md)
- 吉他专区面向用户的功能介绍与截图画廊：[吉他专区使用文档与界面画廊](GUITAR.md)
- 架子鼓专区面向用户的功能介绍与架构说明：[架子鼓专区使用文档与架构说明](DRUMS.md)

---

## 一、共用架构分层与模块清单

```mermaid
flowchart TB
    subgraph Entry["路由、按需目录加载与持久缓存层"]
        SW["public/sw.js + /scores-manifest.json<br/>四层持久缓存与四乐器细粒度哈希控新"]
        PRE["modulePreload.ts + violinModelCache.ts + guitarModelCache.ts + drumModelCache.ts<br/>按路由空闲预加载 · 单例 GLB 模板 · 二级曲谱缓存"]
        LDR["violinCatalogLoader / guitarCatalogLoader / drumCatalogLoader<br/>按乐器真懒加载目录 · 按语言懒加载英文详情"]
        APP["src/App.tsx + HomePage.tsx<br/>HomeFilterState · buildHomeUrl · SongCoverPreview"]
    end

    subgraph Core["跨乐器共享内核层"]
        CLK["src/engine/playbackEngine.ts + metronomeAudio.ts<br/>Web Worker 前瞻双时钟调度 · 共享 AudioContext 节拍器"]
        THY["src/utils/musicTheory.ts + difficulty.ts + playHistory.ts<br/>乐理拼写 · 1–10 级难度分级 · 本地热度加权"]
        UI["src/components/ControlBar.tsx + SongInfoDrawer.tsx + FpsMonitorBadge.tsx<br/>参数化播放底栏 · 双语曲目详情抽屉 · 零重渲染帧率徽章"]
        ENG["src/utils/sheetEngraving.ts + songPreviewPack.ts<br/>SVG 五线谱排版内核 · PVSP v1 二进制封面包解码"]
    end

    subgraph Inst["乐器专属差异化表现层（全部动态 import 按需加载）"]
        PNO["钢琴演奏页 VisualizerPage.tsx (1,328 行)<br/>SheetMusicView · SettingsDrawer · PianoKeyboard3D · TranslucentHands3D"]
        VLN["小提琴演奏页 ViolinVisualizerPage.tsx (1,330 行)<br/>ViolinSheetMusicView · ViolinSettingsDrawer · ViolinSightReadRibbon · ViolinStage3D"]
        GTR["吉他演奏页 GuitarVisualizerPage.tsx (1,348 行)<br/>GuitarSheetMusicView (8vb+TAB) · GuitarSettingsDrawer · GuitarSightReadRibbon · GuitarStage3D"]
        DRM["架子鼓演奏页 DrumVisualizerPage.tsx (1,562 行)<br/>DrumSheetMusicView (PAS) · DrumSettingsDrawer · DrumSightReadRibbon · DrumStage3D"]
    end

    Entry --> Core
    Core --> PNO
    Core --> VLN
    Core --> GTR
    Core --> DRM
```

### 1. 播放时钟与乐理层

| 模块路径 | 行数 | 核心导出符号与跨乐器复用职责 |
| --- | ---: | --- |
| `src/engine/playbackEngine.ts` | 1,270 | `PlaybackEngine`、`AudioClockSource`：双时钟播放调度内核。音频端在独立 Web Worker（`25 ms` 周期）上按硬件 `AudioContext.currentTime` 执行 `180 ms` 前瞻调度，免疫主线程 UI 重绘抖动；视觉端在 `requestAnimationFrame` 中扣除平滑输出延迟 `getOutputLatencySec()` 并经锁相环（PLL）平滑推进游标。`pianoAudio`、`violinAudio` 与 `guitarAudio` 均通过实现 `AudioClockSource` 接入同一套引擎。 |
| `src/audio/metronomeAudio.ts` | 221 | `metronomeAudio`（`ensureStarted(sharedContext, sharedDestination)`、`playBeat`、`stopAll`）：木质声学节拍器合成器。直接挂载到当前活跃乐器的主 `AudioContext` 与主限幅器总线输入节点，确保节拍器重拍/弱拍与乐器音频同源零漂移。 |
| `src/utils/musicTheory.ts` | 827 | `midiToNoteName`、`midiToFreq`、`midiToSolfegeDisplay`、`midiToJianpu`、`getMovableDoRootPc`、`formatNoteBadgeText`、`getBeatsPerMeasure`、`beatToMeasureInfo`、`midiToStaffPosition`、`velocityToDynamic`、`dynamicToLabel`、`formatKeySignature`、`formatTempoMarking`、`formatTime`：统一四分音符拍时间基准、调号升降号拼写、固定调/首调唱名与双语音乐术语词表。 |
| `src/utils/difficulty.ts` | 144 | `ALL_DIFFICULTY_GRADES`、`DIFFICULTY_TIERS`、`getDifficultyTier`、`matchesDifficultyTier`、`formatGradeLabel`、`getGradeDescription`：全平台统一的 1–10 级难度与四档分级（1–2 级启蒙 `beginner`、3–5 级初中级 `intermediate`、6–8 级中高级 `advanced`、9–10 级演奏级 `virtuoso`）。 |

### 2. 首页筛选、路由、按需目录与历史层

| 模块路径 | 行数 | 核心导出符号与跨乐器复用职责 |
| --- | ---: | --- |
| `src/App.tsx` | 951 | `buildHomeUrl(filters, instrument)`、`parseFiltersFromSearch(search)`：顶层三乐器路由与按需加载编排。钢琴首页 `/`、小提琴首页 `/violin`、吉他首页 `/guitar` 共用同一套查询参数（`cat`、`group`、`diff`、`key`、`sort`、`artist`、`page`、`q`），并通过 `savedFiltersByInstrumentRef` 按乐器独立记忆筛选状态。解析 `/song/<slug>` 时按“钢琴 → 小提琴 → 吉他”顺序惰性匹配，访问 `/` 时下载 **`0` 字节**小提琴或吉他分包，访问 `/violin` 时下载 **`0` 字节**吉他分包，同时完整支持直达任意 `/song/<slug>` 与返回还原筛选及滚动位置。 |
| `src/components/HomePage.tsx` | 2,262 | `HomeFilterState`、`DEFAULT_HOME_FILTERS`、`InstrumentMode`（`'piano' \| 'violin' \| 'guitar'`）、`HomePage`：三乐器共用曲库主页。顶部三胶囊切换器在 `onMouseEnter` / `onFocus` 时提前预取目标乐器目录与二进制封面包；分类、分组、难度、调号、歌手/作曲家筛选、热度+点击加权排序与跨分类搜索回退均由同一套状态驱动。 |
| `src/data/violin/violinCatalogLoader.ts` / `src/data/guitar/guitarCatalogLoader.ts` | 32 / 32 | `getCachedViolinCatalogModule` / `loadViolinCatalogModule`、`getCachedGuitarCatalogModule` / `loadGuitarCatalogModule`：零静态数据依赖的轻量动态加载器，分别记忆化 `import('./violinCatalog')`（`136` 行）与 `import('./guitarCatalog')`（`145` 行），彻底切断主入口对非默认乐器目录数据的静态引用。 |
| `src/data/violin/violinMetaEnLoader.ts` / `src/data/guitar/guitarMetaEnLoader.ts` | 68 / 68 | `useViolinMetaEn(lang)`、`useGuitarMetaEn(lang)`：对标钢琴 `songMetaEnLoader.ts`，仅在对应乐器视图且 `lang === 'en'` 时按需动态加载 `violinMetaEn.ts`（`2,375` 行，`296` 首）或 `guitarMetaEn.ts`（`2,327` 行，`290` 首），中文会话零流量开销。 |
| `src/components/SongCoverPreview.tsx` | 231 | `SongCoverPreview`：基于 `IntersectionObserver` 与 `ResizeObserver` 按视口懒绘制的 Canvas 横轴纯瀑布流封面组件，展示音高标尺、小节线网格与分层音符条（无面积填充与跳线），供三大乐器曲目卡片复用。 |
| `src/utils/playHistory.ts` | 93 | `getPlayCounts`、`recordSongPlay`、`computeClickBoost`：基于 `localStorage`（`pianovis.playCounts.v1`，带 `3000 ms` 防重复计数窗口）的跨乐器本地播放历史与热度加权排序计算。 |
| `src/components/FpsMonitorBadge.tsx` | 217 | `FpsMonitorBadge`：零 React 重渲染的实时帧率监控徽章。直接通过 DOM 引用每 `333 ms` 刷新帧率与帧耗时悬停提示，并监听 `pianovis:render-activity` 事件在舞台静止节能时自动停表。 |

### 3. 播放页公共控件、专属子组件与音频唤醒机制

- **`src/components/ControlBar.tsx`（`748` 行）**：参数化播放底栏组件（`ControlBarProps`）。
  - **跨乐器共用区**：120 柱音符密度波形进度条（支持指针拖拽跳转、悬停显示目标小节/拍与时间戳，并由 `progressUpdaterRef` 在播放期零重渲染直写 DOM 裁切与游标位移）、播放/暂停、重播、可选 A-B 循环区间高亮与按钮（`loopA` / `loopB` / `onToggleLoop`）、速度倍率控制（`-` / 滑块 / `+` / `1.00x` 复位 / 实时有效 BPM）、机位预设切换（支持 `customCameraOptions` / `activeCameraValue` / `onSelectCamera`）、节拍器开关与音量静音滑块。
  - **按乐器自适应裁剪**：默认 `instrument="piano"` 显示左右手分练、音符标签模式、人声跟唱麦克风开关与三踏板架；传入 `instrument="violin"` 或 `instrument="guitar"` 时自动隐藏钢琴专属控件，切换渲染对应乐器的四机位按钮（小提琴 `第三视角 / 第一视角 / 指板特写 / 运弓特写`，吉他 `第三视角 / 第一视角 / 指板特写 / 拨弦特写`）与 A-B 循环控制。
- **`src/components/SongInfoDrawer.tsx`（`381` 行）**：跨乐器曲目详情抽屉（`SongInfoDrawerProps`）。
  - 兼容钢琴外置详情与英文懒加载分片（`resolveSongDetails` + `useEnglishSongMeta`），以及小提琴/吉他的中文目录字段与 `enMetaOverride`（分别由 `useViolinMetaEn(lang)` / `useGuitarMetaEn(lang)` 按需注入，且在非钢琴乐器下不触发钢琴 `songMetaEn` 下载）。
  - 支持可选 `pitchRangeFormatter` 与 `extraBadge`（如巴赫恰空 `458 处和弦`、阿尔贝尼斯阿斯图里亚斯 `149 处和弦`）。
- **三大演奏页职责对称与专属子组件模块化**：
  - 钢琴 `VisualizerPage.tsx`（`1,328` 行）、小提琴 `ViolinVisualizerPage.tsx`（`1,330` 行）与吉他 `GuitarVisualizerPage.tsx`（`1,348` 行）保持高度一致的精简结构，专注负责引擎生命周期、快捷键与舞台编排；
  - 小提琴专属视奏引导带与设置面板独立为 `ViolinSightReadRibbon.tsx`（`447` 行）与 `ViolinSettingsDrawer.tsx`（`309` 行）；吉他专属六线 TAB 视奏引导带与设置面板独立为 `GuitarSightReadRibbon.tsx`（`535` 行）与 `GuitarSettingsDrawer.tsx`（`351` 行）。
- **0.5 秒自动播放与点击手势音频唤醒（冷启动拦截提示）**：
  1. **曲库点击手势预解锁**：用户在首页点击卡片时，在点击事件同步调用栈内立即唤醒对应音频引擎（`pianoAudio.recoverAfterBackground({ fromGesture: true })` / `violinAudio.ensureReady()` / `guitarAudio.ensureReady()`），绝不等待异步曲谱请求或播放器分包下载完成后才请求音频权限。
  2. **首帧 UI 优先挂载与 `500 ms` 自动起播**：进入演奏页后先绘制顶栏与底栏，在下一动画帧挂载 WebGL 舞台（`mountStage = true`）；舞台挂载满 `500 ms` 后自动触发播放（小提琴与吉他在起播前执行 `awaitSamplesReady(700)` 等待核心实录采样解码就绪，确保首音即为真实录音）。
  3. **冷启动直接访问拦截提示**：外部直链打开 `/song/<slug>` 若遇浏览器自动播放策略挂起 `AudioContext`，严禁无声偷跑视觉游标，而是保持暂停并展示舞台顶部 `audio-unlock-banner` 点击开启声音提示条，待用户点击解锁后同步起播。

### 4. 共享五线谱排版内核支撑三大谱面

`src/utils/sheetEngraving.ts`（`503` 行）抽离了与具体乐器无关的纯函数 SVG 五线谱排版原语，统一支撑三种差异化专业谱面：

- **共用排版原语**：
  - **矢量字形路径**：高音谱号分层路径 `TREBLE_CLEF_PATHS` / `TREBLE_CLEF_PATH`、低音谱号路径 `BASS_CLEF_PATH`、大谱表花括线 `buildGrandBracePath`、八分/十六分独立符尾曲线 `buildStemFlagPath` 及变音符号常量 `ACCIDENTAL_GLYPHS`（`♯`、`♭`、`♮`）。
  - **调号与谱表坐标映射**：五度圈升降序 `SHARP_ORDER` / `FLAT_ORDER`、高/低音谱表调号音级表 `TREBLE_SHARP_STEPS` / `BASS_SHARP_STEPS` / `TREBLE_FLAT_STEPS` / `BASS_FLAT_STEPS`、`getKeySignatureMap`、`getKeyAlterationGlyph`、`STAFF_STEP_PX`（每音级 `5 px`、线距 `10 px`）、`staffStepToY` 与 `midiToDiatonicStaffStep`。
  - **小节内临时变音记忆**：`resolveMeasureAccidental` 按小节状态表跟踪每个七声音级的当前变音状态，自动省略同小节同音级的重复升降号，并在后续同音级回归调号音高时自动补齐还原号 `♮` 或调号原本升降号，跨小节延音续段不重复标号。
  - **拍号变更、时值分类与符尾连梁**：`sameTimeSignature`、`normalizeTimeSignatureChanges`、`getMeasureBeamUnit`、`classifyDurationBeats` 及 `computeBeamGroupGeometry`。
  - **多音和弦防碰撞、加线与连线弧线**：`computeChordNoteheadOffsets`（二度音程符头水平错位）、`packChordAccidentals2D`（多音和弦升降号二维垂直区间贪心分列防重叠）、`computeLedgerLines`、`buildSlurPath`、`evalCubicBezierY` 与 `buildTiePath`。
- **三乐器谱面视图差异化扩展**：
  - `src/components/SheetMusicView.tsx`（`2,046` 行，钢琴双行大谱表）：组合高音与低音双谱表及大谱表花括线，横向虚拟视口裁剪，叠加和弦名称带、跨手引导线、指法/唱名/简谱标签与延音踏板线。
  - `src/components/ViolinSheetMusicView.tsx`（`2,196` 行，小提琴单行高音谱表）：自适应折行排版，上下分层排布下弓/上弓符号、左手指法（`0–4`）、把位罗马数字胶囊（`I–VII`）、G/D/A/E 四弦彩色标识与二维防碰撞连弓弧线。
  - `src/components/GuitarSheetMusicView.tsx`（`2,059` 行，吉他高音 `8vb` 五线谱 + 六线谱 `TAB` 同步谱表）：遵循吉他记谱比实音高八度的规范（`midi + 12` 映射至带底部 `8` 字标识的高音八度移调谱号），下方垂直逐拍同步渲染六线 `T A B` 谱（白底镂空品格数字、食指大横按 `C II` / `C VII` 括号、右手 `p/i/m/a` 与扫弦箭头），支持 `both` / `tab` / `staff` 三态切换与 3,000+ 音符长曲虚拟化渲染。

### 5. 曲谱存储、二进制封面包与代码分包

- **外置曲谱按需懒加载**：
  - 钢琴曲谱：`public/scores/*.json`（`1,574` 份外置 JSON + `5` 首内置启蒙曲，共 `1,579` 首）；
  - 小提琴曲谱：`public/violin-scores/*.json`（`296` 首开源原谱多声部作品）；
  - 吉他曲谱：`public/guitar-scores/*.json`（`290` 首开源原谱多弦复调作品）；
  - 首屏绝不打包完整音符数组，仅在进入 `/song/<slug>` 或首页当前分页空闲预取时按需请求单曲 JSON。
- **PVSP v1 二进制封面包流水线**：
  - **构建期打包（`scripts/pack_song_previews.mjs`，`428` 行）**：导出 `PREVIEW_ASSET`、`VIOLIN_PREVIEW_ASSET`、`GUITAR_PREVIEW_ASSET`（`previews/guitar-previews.v1.bin`）、`collectSongPreviews`、`collectViolinPreviews`、`collectGuitarPreviews` 与统一二进制编码器 `packSongPreviews`（小端序魔数 `0x50535650`，每音符 `4` 字节列式差分结构，零 esbuild 告警）。
  - **Vite 虚拟服务与产物输出（`vite.config.ts`，`524` 行）**：`songPreviewPack` 插件在开发期从内存响应三个 `.bin` 文件与 `/scores-manifest.json`，在生产构建期通过 `this.emitFile` 直接输出至 `dist/`，不向 `public/previews/` 落盘任何生成物。
  - **运行时惰性解码（`src/utils/songPreviewPack.ts`，`199` 行）**：导出 `parseSongPreviewPack`、`loadSongPreviewPack()`、`loadViolinPreviewPack()` 与 `loadGuitarPreviewPack()`（Promise 内存单例记忆化），各乐器首页仅需一次二进制请求即可水合全部封面。
- **Vite 精细化按需代码分包（`vite.config.ts` `manualChunks`）**：
  - **首屏 `dist/index.html` 预加载集合**：仅包含 `index-*.js`、`react-vendor-*.js`、`catalog-data-*.js` 与 `index-*.css`——钢琴首页 `/` 下载 **`0` 字节**小提琴与吉他分包，小提琴首页 `/violin` 下载 **`0` 字节**吉他分包；
  - `violin-catalog-data` / `guitar-catalog-data`：仅匹配纯数据目录 `src/data/violin/catalog/*` 与 `src/data/guitar/catalog/*`，通过各自 `*CatalogLoader.ts` 动态按需加载；
  - `songMetaEn` / `violin-meta-en` / `guitar-meta-en`：三套纯英文详情分包均仅在当前乐器且 `lang === 'en'` 时按需下载；
  - `three`、`react-vendor` 以及三个演奏页 `VisualizerPage`、`ViolinVisualizerPage`、`GuitarVisualizerPage` 均独立拆包缓存。

### 6. 多层缓存与空闲预加载

- **Service Worker 四层持久业务缓存（`public/sw.js`，`1,266` 行）**：
  1. `pianovis-models-v1`：缓存 `/models/hands/*.glb`、`/models/violin/*.glb`、`/models/guitar/*.glb` 与 `/models/drums/*.glb`（单文件上限 `15 MB`，总上限 `30 MB`）。
  2. `pianovis-audio-v1`：缓存 `/audio/salamander/*.mp3`（30 音）、`/audio/violin/*.mp3`（15 音）、`/audio/guitar/*.mp3`（18 音）与 `/audio/solfege/*`。
  3. `pianovis-previews-v1`：缓存 `song-previews.v1.bin`、`violin-previews.v1.bin` 与 `guitar-previews.v1.bin`。
  4. `pianovis-scores-v1`：统一缓存 `/scores/*.json`、`/violin-scores/*.json` 与 `/guitar-scores/*.json`（串行化 LRU 上限 `300` 首 / `45 MB`）。
- **`/scores-manifest.json` 细粒度哈希控新**：
  构建期生成包含 `version`、`modelsHash`、`audioHash`、`previewsHash`、`violinPreviewsHash`、`guitarPreviewsHash` 及逐曲短哈希表 `scores`（`1,574`）、`violinScores`（`296`）、`guitarScores`（`290`）的清单，仅对哈希变更的单曲、预览包、音频或模型执行精准差量更新并向客户端发送失效广播。
- **单例 GLB 模板缓存与 GPU 资源共享（`src/utils/violinModelCache.ts` `714` 行、`src/utils/guitarModelCache.ts` `669` 行）**：
  从 `pianovis-models-v1` 读取模型字节并校验非 HTML 载荷后仅执行一次 `GLTFLoader.parse` 生成单例模板；舞台挂载时经 `cloneModelSharingResources` 克隆独立材质与节点变换、按引用共享 GPU 几何体与贴图，并内置 `64` 首内存 LRU + `CacheStorage` 二级曲谱缓存。
- **按路由分流的主页空闲预加载（`src/utils/modulePreload.ts`，`2,321` 行）**：
  在 `/` 调度 `scheduleIdlePlayerPreload()`，仅在 `/violin` 调度 `scheduleIdleViolinPreload()`，仅在 `/guitar` 调度 `scheduleIdleGuitarPreload()`（预热 `loadGuitarCatalogModule()`、`GuitarVisualizerPage`、`preloadGuitarModels()` 与 `GUITAR_AUDIO_URLS` 18 个实录采样），遵循 `saveData` 省流策略并内置新版本发版分包自愈重试（`trySelfHealReload`）。

### 7. 四乐器生产构建分包与二进制预览包体积实测（`npm run build`，无报错）

| 构建产物（`dist/`） | 加载时机与跨乐器按需隔离策略 | 实测体积（Vite / gzip） | 说明 |
| --- | --- | --- | --- |
| `index.html` | 首屏文档入口 | `2.29 kB` / **gzip `1.01 kB`** | 仅预加载 `index`、`react-vendor`、`catalog-data` 与 `index.css`，**不夹带小提琴、吉他与架子鼓分包** |
| `assets/index-*.js` | 首屏主入口 | `488.73 kB` / **gzip `146.82 kB`** | 四乐器路由壳层、公共首页与按需加载调度 |
| `assets/catalog-data-*.js` | 钢琴曲库目录分包（`/` 预加载） | `1,851.81 kB` / **gzip `547.70 kB`** | `1,579` 首钢琴曲目录与中文详情 |
| `assets/songMetaEn-*.js` | 仅钢琴视图且 `lang === 'en'` 时加载 | `1,151.30 kB` / **gzip `253.20 kB`** | 中文会话与非钢琴视图下载 `0 B` |
| `assets/violinCatalog-*.js` + `violin-catalog-data-*.js` | **仅 `/violin`、悬停切换或直达小提琴曲目时加载** | `415.25 kB` / **gzip `213.42 kB`** | `296` 首小提琴目录（`/`、`/guitar`、`/drums` 下载 `0 B`） |
| `assets/violin-meta-en-*.js` | **仅小提琴视图且 `lang === 'en'` 时加载** | `227.17 kB` / **gzip `75.89 kB`** | `296` 首小提琴英文详介 |
| `assets/guitarCatalog-*.js` + `guitar-catalog-data-*.js` | **仅 `/guitar`、悬停切换或直达吉他曲目时加载** | `364.71 kB` / **gzip `152.54 kB`** | `290` 首吉他目录（`/`、`/violin`、`/drums` 下载 `0 B`） |
| `assets/guitar-meta-en-*.js` | **仅吉他视图且 `lang === 'en'` 时加载** | `188.58 kB` / **gzip `63.32 kB`** | `290` 首吉他英文详介 |
| `assets/drumCatalog-*.js` + `drum-catalog-data-*.js` | **仅 `/drums`、悬停切换或直达鼓谱曲目时加载** | `68.06 kB` / **gzip `28.18 kB`** | `53` 首架子鼓目录（`/`、`/violin`、`/guitar` 下载 `0 B`） |
| `assets/drum-meta-en-*.js` | **仅架子鼓视图且 `lang === 'en'` 时加载** | `33.13 kB` / **gzip `12.39 kB`** | `53` 首架子鼓英文详介 |
| `assets/VisualizerPage-*.js` | 进入钢琴曲目或 `/` 空闲预热 | `305.89 kB` / **gzip `95.41 kB`** | 3D 钢琴舞台与大谱表视图 |
| `assets/ViolinVisualizerPage-*.js` | 进入小提琴曲目或 `/violin` 空闲预热 | `112.03 kB` / **gzip `35.87 kB`** | 3D 小提琴舞台、单行高音谱表与专属抽屉 |
| `assets/GuitarVisualizerPage-*.js` | 进入吉他曲目或 `/guitar` 空闲预热 | `150.47 kB` / **gzip `49.33 kB`** | 3D 吉他舞台、高音 `8vb` + 六线 TAB 视图与专属抽屉 |
| `assets/DrumVisualizerPage-*.js` | 进入架子鼓曲目或 `/drums` 空闲预热 | `134.44 kB` / **gzip `43.56 kB`** | 3D 9 件套声学架子鼓舞台、完整坐姿鼓手 IK、PAS 五线鼓谱与同步伴奏引擎 |
| `assets/three-*.js` | 3D 舞台按需/空闲加载 | `627.22 kB` / **gzip `160.86 kB`** | 四乐器 3D 舞台共用同一份 Three.js 分包 |
| `assets/react-vendor-*.js` | 首屏框架运行时 | `141.83 kB` / **gzip `45.41 kB`** | 框架层长期稳定缓存 |
| `previews/song-previews.v1.bin` | `/` 首页单次二进制请求 | `1,543.85 kB`（`1,543,851 B`） / **gzip `589.08 kB`** | `1,579` 首钢琴封面预览 |
| `previews/violin-previews.v1.bin` | `/violin` 首页单次二进制请求 | `87.50 kB`（`87,496 B`） / **gzip `35.77 kB`** | `296` 首小提琴封面预览 |
| `previews/guitar-previews.v1.bin` | `/guitar` 首页单次二进制请求 | `91.08 kB`（`91,081 B`） / **gzip `38.27 kB`** | `290` 首吉他封面预览 |
| `previews/drum-previews.v1.bin` | `/drums` 首页单次二进制请求 | `59.39 kB`（`59,388 B`） / **gzip `11.65 kB`** | `53` 首架子鼓封面预览 |

---

## 二、代码原则与避坑规范

### 1. 先复用再扩展（严禁平行状态与重复造控件）

- **参数化扩展现有组件**：新增乐器时，必须优先复用并参数化 `PlaybackEngine`、`metronomeAudio`、`HomeFilterState`、`buildHomeUrl(filters, instrument)`、`ControlBar`、`SongInfoDrawer`、`SongCoverPreview`、`FpsMonitorBadge` 与 `sheetEngraving.ts`；乐器专属附属视图（如视奏引导带、专属设置抽屉）应拆为独立子组件，保持主 `VisualizerPage` 精简清晰（约 `1,330` 行量级）。
- **禁止另起平行筛选状态或手写第二套底栏/抽屉**：切勿在 `HomePage.tsx` 中为新乐器单独声明一套筛选 State；切勿在新乐器演奏页中复制波形进度条、倍速控件、音量滑块或曲目详情弹窗代码。

### 2. 严禁目录内联 `previewNotes`、严防非当前乐器或非当前语言数据污染首屏

- **目录 TS 只存轻量中文与检索元数据**：`src/data/<instrument>/catalog/*.ts` 中的 `previewNotes` 必须保持为空数组 `[]`（由静态检查脚本强制核验），英文长文（`detailedIntroEn`、`practiceTipsEn`）必须抽离至独立的 `<instrument>MetaEn.ts` 并经 `use<Instrument>MetaEn(lang)` 在 `lang === 'en'` 时按需动态加载（同时在 `SongInfoDrawer.tsx` 中避免非钢琴乐器误触发钢琴 `songMetaEn` 下载）。
- **通过零数据加载器实现跨乐器真懒加载（避开 Rollup `manualChunks` 提升陷阱）**：
  - `App.tsx` 与 `HomePage.tsx` 严禁静态 `import` 新乐器的 `catalog` 模块，必须通过零数据依赖的 `<instrument>CatalogLoader.ts` 动态 `import()`，配合顶部乐器切换按钮 `onMouseEnter` / `onFocus` 悬停预取；
  - `vite.config.ts` 的 `manualChunks` 规则对 `<instrument>-catalog-data` 只能匹配纯数据目录 `src/data/<instrument>/catalog/`，切勿将引用了公共运行时工具（如模型/曲谱缓存模块）的入口文件一并强制塞入该 `manualChunks`——否则 Rollup 会将共享模块或 Vite 动态加载辅助函数提升至 `<instrument>-catalog-data` 中，导致 `dist/index.html` 注入 `<link rel="modulepreload">` 泄露。每次构建后均须自动化测试断言 `dist/index.html` 零非首屏乐器分包引用。

### 3. 乐谱真实性要求（真实原谱、完整和弦、原版速度与逐曲溯源）

- **严禁手写简化谱或跨乐器剥离单音**：严禁凭空手写残段简谱、严禁收录劣质音频自动转谱、严禁从钢琴曲库 `public/scores/` 或其他乐器谱面剥离单音充当新乐器曲谱。
- **保留完整多音和弦与逐曲来源登记**：必须采用合法公开的该乐器真实开源原谱，完整保留原谱中的多声部织体与和弦（如小提琴双音至四音和弦、吉他双音至完整六弦大横按和弦与轮指），并在目录条目与每份外置曲谱 JSON 中如实记录 `sourceRepo` 与 `sourceFile`，同时注意在双谱表（五线谱 + TAB）MusicXML 解析中自动去重同音 TAB 轨并正确处理移调标签（如吉他高音 `8vb`）。
- **严查拍号记谱单位与原版演奏速度**：入库与批量清洗时必须结合实际记谱时值（`durationBeats`、相邻起音间隔）与标准音乐会/录音室演奏录音核对 `bpm`，重点防范拍号基准换算导致的倍速或半速（如 `2/4` 十六分音符脉冲、`2/2` 二二拍、`6/8` 复拍子）、导出器默认占位速度（`120` / `100 BPM`）残留及非轮指曲目的异常起音密度。

### 4. 3D 与音频写实原则（实测顶点对齐、实录采样直通、物理声画联动与暂停静止）

- **3D 模型自托管与网格实测顶点对齐**：
  - 优先选用自托管开放授权（CC0 / CC-BY，同目录 `ATTRIBUTION.md` 保留完整署名）的写实 PBR GLB 模型，严禁外链任何外部 CDN。
  - 所有交互叠加层必须基于归一化后 GLB 网格的离线实测几何顶点定位（例如小提琴 `ViolinGeometry3D.ts` 实测琴枕与琴马弦槽，吉他 `GuitarGeometry3D.ts` 实测六根弦圆柱中心线与全部 20 根金属品丝 `FRET_Z[0..20]`、`12-TET` 拟合 `rms = 0.0011`），确保发光弦、按品环、大横按胶囊与原模型 100% 同心贴合，零双影视差与悬浮错位。
- **实录多采样自托管、严筛失准样本与无峰直通总线**：
  - 优先采用覆盖全音域的自托管实录独奏多采样（入库前执行基频音准检测，剔除如上游吉他库中偏高 `+99.9 cents` 的错标样本并微调校准至 `±3 cents` 内）。
  - **严禁对实录采样二次叠加合成共振峰滤波**：实录采样已含真实木质琴体共鸣，在 Web Audio 图谱中必须走无谐振峰直通总线 `sampleBusInput`（平坦巴特沃斯低通 `Q <= 0.65` + 音乐厅卷积混响），彻底绕开仅用于程序化合成回退的峰值共振峰滤波器组。
- **物理模型声画同源联动与暂停即刻阻尼**：
  - 由纯函数物理模型同步驱动音频与 3D 动作：弓弦乐器通过 `violinBowPhysics.ts` 耦合弓长、弓速、臂重与触弦点；拨弦乐器通过 `guitarPluckPhysics.ts` 与 `guitarAudio.ts` 还原同弦重拨 `20 ms` 单音交叉淡出止音、异弦自由共鸣（*let-ring*）及柱式扫弦过弦滚奏（`chordRollOffsetMs`）。
  - **纯横向弦振与暂停零抖动**：琴弦振动严格限制在平行指板/面板的横向平面内；当 `snapshot.isPlaying === false` 暂停或停止时，所有琴弦振幅、松香粒子或拨弦脉冲必须立即阻尼归零并停止闲置重绘。

### 5. 演奏视角人体工学原则

- **第一视角遵循真实持器眼位与身体朝向（严禁镜像反转模型或机械正中俯拍）**：
  - **小提琴第一视角（`ViolinSceneManager.ts`）**：小提琴斜置左锁骨与左颌下，视线居腮托上方偏右并带微幅顺时针头倾（`headRollRad = 0.22`），琴颈向左前方（约 10:30 方向）延伸，G 弦居左上、E 弦居右下，右手弓自右下方横扫向左上方。
  - **吉他第一视角（`GuitarSceneManager.ts`）**：保持真实右手吉他三维几何不镜像，相机置于坐姿演奏者头部上方自低音侧琴身上腰部俯视（`-X` 主导的 `camera.up`），使第 6 弦低音 `E6` 位于近眼上侧边缘、第 1 弦高音 `e1` 位于下侧边缘，琴头与指板向左上方自然延伸，雕花音孔与右手拨弦区位于右下方，并在窄屏与底部引导带显隐时动态微调视距以保证全画幅不裁切。

---

## 三、新增乐器标准接入清单（Checklist）

后续继续拓展大提琴（Cello）、长笛（Flute）、古筝/琵琶等新乐器时，请直接对照以下 8 步标准清单逐项接入与核验：

- [ ] **1. 类型定义与设置持久化**
  - 在 `src/types/<instrument>.ts` 定义曲目目录项、完整曲目结构（兼容 `SongDefinition` 基础字段以便直接复用 `PlaybackEngine`、`ControlBar` 与 `SongInfoDrawer`）、演奏规划结构与可视化设置项。
  - 在 `src/utils/<instrument>Settings.ts` 实现带字段校验与默认值合并的 `localStorage` 设置读写；在 `src/components/HomePage.tsx` 的 `InstrumentMode` 联合类型中注册新乐器标识。
- [ ] **2. 真实曲谱清洗、速度核查、英文档案拆分与溯源脚本**
  - 从合法开源原谱仓库解析完整多声部/和弦谱面存入 `public/<instrument>-scores/<id>.json`（注意移调记谱与双谱表同音去重），统一换算为四分音符拍基准，裁切首尾冗余空白小节并生成单曲 `preview` 字段。
  - 逐首核实拍号记谱单位（排查 `2/4` 十六分音符脉冲、`2/2` 二二拍、`6/8` 复拍子及默认 `120` / `100 BPM` 占位值），在目录与 JSON 中完整记录 `sourceRepo` 与 `sourceFile`，并在 `docs/<INSTRUMENT>_SCORE_SOURCES.md` 登记来源与许可。
  - 将英文详情与练习建议拆入 `src/data/<instrument>/<instrument>MetaEn.ts` 及按需加载器 `<instrument>MetaEnLoader.ts`；编写 `scripts/<instrument>_qa_check.mjs` 与 `scripts/<instrument>_scores.test.mjs`，强制校验 ID/Slug 全局唯一且不与现有乐器冲突、`entry.previewNotes.length === 0`、目录内不重复内联英文长文、音域合法、`offGrid < 2%`、双语文案无模板套话且英文零中文字符残留。
- [ ] **3. 二进制封面包、按需目录加载器与 Vite 独立分包**
  - 编写零静态数据依赖的 `src/data/<instrument>/<instrument>CatalogLoader.ts` 动态加载曲库目录；在 `scripts/pack_song_previews.mjs` 新增 `collect<Instrument>Previews` 复用 `packSongPreviews` 编码 PVSP v1 二进制包 `/previews/<instrument>-previews.v1.bin`；在 `src/utils/songPreviewPack.ts` 导出记忆化的 `load<Instrument>PreviewPack()`。
  - 在 `vite.config.ts` 接入预览包开发期内存响应、生产期 `emitFile` 输出与 `<instrument>PreviewsHash` 清单签名（严禁将 `.bin` 写入 `public/`），并在 `manualChunks` 中仅将纯数据目录 `src/data/<instrument>/catalog/` 与 `<instrument>MetaEn.ts` 拆为 `<instrument>-catalog-data` 与 `<instrument>-meta-en`，构建后核验 `dist/index.html` 零非首屏乐器 `modulepreload` 泄露且零 esbuild/Vite 告警。
- [ ] **4. Service Worker 四层缓存与空闲预加载**
  - 在 `public/sw.js` 扩展模型（`pianovis-models-v1`）、实录采样音频（`pianovis-audio-v1`）、二进制封面包（`pianovis-previews-v1`）与曲谱 JSON（`pianovis-scores-v1`）的路径匹配规则及 `/scores-manifest.json` 差量失效广播。
  - 复用单例 GLB 模板加载与 `cloneModelSharingResources` 模式缓存新乐器 3D 模型，并在 `src/utils/modulePreload.ts` 中仅在 `/<instrument>` 路由空闲时预热该乐器目录、播放器模块、模型与采样（遵循 `saveData` 省流策略）。
- [ ] **5. 首页与全局路由接入**
  - 在 `src/App.tsx` 扩展 `buildHomeUrl(filters, instrument)`（如 `/<instrument>`）与 `loadSongBySlugInternal`（按乐器惰性匹配短路径，保持 `/` 及其他乐器首页零额外下载并支持 `/song/<slug>` 直达），确保切换乐器与从播放页返回时完整保留各自的 `HomeFilterState` 与滚动位置。
  - 在 `src/components/HomePage.tsx` 为切换按钮添加 `onMouseEnter` / `onFocus` 目录与封面包预取，接入 `load<Instrument>PreviewPack()` 与 `use<Instrument>MetaEn(lang)`，直接复用现有筛选栏、`SongCoverPreview` 与 `playHistory` 本地点击热度加权。
- [ ] **6. 实录采样音频引擎与声画物理模型**
  - 在 `src/audio/<instrument>Audio.ts` 实现 `AudioClockSource` 接口（接入 `PlaybackEngine` 并与 `metronomeAudio.ensureStarted` 共享主 `AudioContext`），仅前台发声、不注册后台系统媒体卡片，处理好桌面与 iOS/iPadOS 切屏恢复。
  - 自托管经基频音准与响度校准的全音域实录多采样 MP3（同目录附 `ATTRIBUTION.md`），实录采样走无谐振峰直通混响总线，并编写纯函数物理模型模块同步驱动音量/音色/止音包络与 3D 演奏动作。
- [ ] **7. 3D 舞台、人体工学指法求解与多机位**
  - 编写基于动态规划（Viterbi）的人体工学指法/弦位/品位/把位求解器及单元测试，覆盖多音和弦与高把位换把。
  - 离线实测 GLB 网格关键几何顶点对齐弦/品/键交互坐标；保持 `MAX_BACKING_PIXELS = 8_500_000` 与 `antialias: true` 高清按需渲染，支持自由旋转/平移/缩放且不与点按试奏冲突，暂停时立即阻尼一切振动与脉冲，第一视角严格遵循真实持器人体工学几何。
- [ ] **8. 播放页公共控件、专属子组件拆分、五线谱复用与全量核验**
  - 将专属辅助引导视图与设置抽屉拆为独立子组件，在新乐器演奏页直接挂载共用 `ControlBar`、`SongInfoDrawer`（通过 `enMetaOverride` 接入懒加载英文详情且不触发其他乐器英文包）、`FpsMonitorBadge`、0.5 秒自动播放（起播前等待核心采样就绪）与冷启动点击唤醒提示条；基于 `src/utils/sheetEngraving.ts` 构建对应谱号/移调谱表与专属奏法标注视图。
  - 编写 `docs/<INSTRUMENT>.md` 与 `docs/<INSTRUMENT>_SCORE_SOURCES.md`；全量跑通 `npm test`、`npm run qa:check`、各乐器 QA 脚本、`npx tsc --noEmit` 与 `npm run build`（零告警），核验 `dist/index.html` 与 `index-*.js` 首屏体积无回退，并使用无界面浏览器在深浅双主题与多视口下逐项抓图目视核验零报错、零错位后方可交付。
