# PianoVis 多乐器代码复用、共用架构与工程规范

本文档总结 PianoVis 从单一钢琴应用拓展为多乐器（钢琴、小提琴及后续弦乐/拨弦乐器）3D 可视化演奏平台后的共用架构分层、核心工程原则、实测分包体积对照与新乐器标准接入清单。所有新增乐器与重构工作均须遵循“先复用再扩展”与“按需真懒加载”的设计准则，在保持 4K 渲染画质与微秒级音画同步的前提下消除重复代码，确保默认钢琴首页零字节下载非当前乐器数据。小提琴专区面向用户的功能介绍与多视角截图画廊请见 [小提琴专区使用文档与界面画廊](VIOLIN.md)。

---

## 一、共用架构分层与模块清单

```mermaid
flowchart TB
    subgraph Entry["路由、按需目录加载与持久缓存层"]
        SW["public/sw.js + /scores-manifest.json<br/>四层持久缓存与细粒度哈希控新"]
        PRE["src/utils/modulePreload.ts + violinModelCache.ts<br/>空闲预加载 · 单例 GLB 模板 · 二级曲谱缓存"]
        LDR["violinCatalogLoader.ts + violinMetaEnLoader.ts<br/>按乐器真懒加载目录 · 按语言懒加载英文详情"]
        APP["src/App.tsx + HomePage.tsx<br/>HomeFilterState · buildHomeUrl · SongCoverPreview"]
    end

    subgraph Core["跨乐器共享内核层"]
        CLK["src/engine/playbackEngine.ts + metronomeAudio.ts<br/>Web Worker 前瞻双时钟调度 · 共享 AudioContext 节拍器"]
        THY["src/utils/musicTheory.ts + difficulty.ts + playHistory.ts<br/>乐理拼写 · 1–10 级难度分级 · 本地热度加权"]
        UI["src/components/ControlBar.tsx + SongInfoDrawer.tsx + FpsMonitorBadge.tsx<br/>参数化播放底栏 · 双语曲目详情抽屉 · 零重渲染帧率徽章"]
        ENG["src/utils/sheetEngraving.ts + songPreviewPack.ts<br/>SVG 五线谱排版内核 · PVSP v1 二进制封面包解码"]
    end

    subgraph Inst["乐器专属差异化表现层（按需懒加载）"]
        PNO["钢琴演奏页 VisualizerPage.tsx (1,328 行)<br/>SheetMusicView · SettingsDrawer · PianoKeyboard3D · TranslucentHands3D"]
        VLN["小提琴演奏页 ViolinVisualizerPage.tsx (1,330 行)<br/>ViolinSheetMusicView · ViolinSettingsDrawer · ViolinSightReadRibbon · ViolinStage3D"]
    end

    Entry --> Core
    Core --> PNO
    Core --> VLN
```

### 1. 播放时钟与乐理层

| 模块路径 | 行数 | 核心导出符号与跨乐器复用职责 |
| --- | ---: | --- |
| `src/engine/playbackEngine.ts` | 1,270 | `PlaybackEngine`、`AudioClockSource`：双时钟播放调度内核。音频端在独立 Web Worker（`25 ms` 周期）上按硬件 `AudioContext.currentTime` 执行 `180 ms` 前瞻调度，免疫主线程 UI 重绘抖动；视觉端在 `requestAnimationFrame` 中扣除平滑输出延迟 `getOutputLatencySec()` 并经锁相环（PLL）平滑推进游标。`pianoAudio` 与 `violinAudio` 均通过实现 `AudioClockSource` 接入同一套引擎。 |
| `src/audio/metronomeAudio.ts` | 221 | `metronomeAudio`（`ensureStarted(sharedContext, sharedDestination)`、`playBeat`、`stopAll`）：木质声学节拍器合成器。直接挂载到当前活跃乐器的主 `AudioContext` 与主限幅器总线输入节点，确保节拍器重拍/弱拍与乐器音频同源零漂移。 |
| `src/utils/musicTheory.ts` | 827 | `midiToNoteName`、`midiToFreq`、`midiToSolfegeDisplay`、`midiToJianpu`、`getMovableDoRootPc`、`formatNoteBadgeText`、`getBeatsPerMeasure`、`beatToMeasureInfo`、`midiToStaffPosition`、`velocityToDynamic`、`dynamicToLabel`、`formatKeySignature`、`formatTempoMarking`、`formatTime`：统一四分音符拍时间基准、调号升降号拼写、固定调/首调唱名与双语音乐术语词表。 |
| `src/utils/difficulty.ts` | 144 | `ALL_DIFFICULTY_GRADES`、`DIFFICULTY_TIERS`、`getDifficultyTier`、`matchesDifficultyTier`、`formatGradeLabel`、`getGradeDescription`：全平台统一的 1–10 级难度与四档分级（1–2 级启蒙 `beginner`、3–5 级初中级 `intermediate`、6–8 级中高级 `advanced`、9–10 级演奏级 `virtuoso`）。 |

### 2. 首页筛选、路由、按需目录与历史层

| 模块路径 | 行数 | 核心导出符号与跨乐器复用职责 |
| --- | ---: | --- |
| `src/App.tsx` | 765 | `buildHomeUrl(filters, instrument)`、`parseFiltersFromSearch(search)`：顶层路由与按需加载编排。钢琴首页对应 `/`，小提琴首页对应 `/violin`，共用同一套查询参数（`cat`、`group`、`diff`、`key`、`sort`、`artist`、`page`、`q`），并通过 `savedFiltersByInstrumentRef` 按乐器记忆筛选状态。解析 `/song/<slug>` 时优先匹配钢琴目录 `getCatalogEntryBySlug`，仅在未命中钢琴曲目时才动态调用 `loadViolinCatalogModule()`，保证访问钢琴首页 `/` 与钢琴曲目时下载 **`0` 字节**小提琴目录或英文分包，同时完整支持直达 `/song/<violin-slug>` 与返回还原筛选及滚动位置。 |
| `src/components/HomePage.tsx` | 1,992 | `HomeFilterState`、`DEFAULT_HOME_FILTERS`、`InstrumentMode`、`HomePage`：双乐器共用曲库主页。分类标签、分组模式、难度与调号胶囊、歌手/作曲家筛选栏、排序选择器与跨分类搜索回退均由同一套状态驱动；仅当 `instrument === 'violin'` 时动态加载 `violinCatalog` 与 `loadViolinPreviewPack()`（并在顶部“小提琴”切换按钮 `onMouseEnter` / `onFocus` 时提前预取，加载期展示平滑占位态），且仅在 `instrument === 'violin' && lang === 'en'` 时通过 `useViolinMetaEn(lang)` 懒加载英文简介分包。 |
| `src/data/violin/violinCatalogLoader.ts` | 32 | `getCachedViolinCatalogModule`、`loadViolinCatalogModule`：零静态数据依赖的轻量动态加载器，记忆化 `import('./violinCatalog')`（`src/data/violin/violinCatalog.ts`，`136` 行），彻底切断主入口对小提琴曲库数据的静态引用。 |
| `src/data/violin/violinMetaEnLoader.ts` | 68 | `getCachedViolinMetaEn`、`loadViolinMetaEn`、`useViolinMetaEn(lang)`：对标钢琴 `songMetaEnLoader.ts`，仅在 `lang === 'en'` 时按需动态加载 `src/data/violin/violinMetaEn.ts`（`2,375` 行，`296` 首曲目的 `detailedIntroEn` 与 `practiceTipsEn`），中文会话零流量开销。 |
| `src/components/SongCoverPreview.tsx` | 231 | `SongCoverPreview`：基于 `IntersectionObserver` 与 `ResizeObserver` 按视口懒绘制的 Canvas 横轴纯瀑布流封面组件，展示音高标尺、小节线网格与分层音符条（无面积填充与跳线），供各乐器曲目卡片复用。 |
| `src/utils/playHistory.ts` | 93 | `getPlayCounts`、`recordSongPlay`、`computeClickBoost`：基于 `localStorage`（`pianovis.playCounts.v1`，带 `3000 ms` 防重复计数窗口）的跨乐器本地播放历史与热度加权排序计算。 |
| `src/components/FpsMonitorBadge.tsx` | 217 | `FpsMonitorBadge`：零 React 重渲染的实时帧率监控徽章。直接通过 DOM 引用每 `333 ms` 刷新帧率与帧耗时悬停提示，并监听 `pianovis:render-activity` 事件在舞台静止节能时自动停表。 |

### 3. 播放页公共控件、专属子组件与音频唤醒机制

- **`src/components/ControlBar.tsx`（`748` 行）**：参数化播放底栏组件（`ControlBarProps`）。
  - **跨乐器共用区**：120 柱音符密度波形进度条（支持指针拖拽跳转、悬停显示目标小节/拍与时间戳，并由 `progressUpdaterRef` 在播放期零重渲染直写 DOM 裁切与游标位移）、播放/暂停、重播、可选 A-B 循环区间高亮与按钮（`loopA` / `loopB` / `onToggleLoop`）、速度倍率控制（`-` / 滑块 / `+` / `1.00x` 复位 / 实时有效 BPM）、机位预设切换（支持 `customCameraOptions` / `activeCameraValue` / `onSelectCamera`）、节拍器开关与音量静音滑块。
  - **按乐器自适应裁剪**：默认 `instrument="piano"` 显示左右手分练（左手/双手/右手）、音符标签模式、人声跟唱麦克风开关与三踏板架（`PedalLyreWidget`）；传入 `instrument="violin"` 时自动隐藏钢琴专属控件，切换渲染小提琴四机位按钮（`第三视角 / 第一视角 / 指板特写 / 运弓特写`）与 A-B 循环控制。
- **`src/components/SongInfoDrawer.tsx`（`349` 行）**：跨乐器曲目详情抽屉（`SongInfoDrawerProps`）。
  - 兼容钢琴外置详情与英文懒加载分片（`resolveSongDetails` + `useEnglishSongMeta`）以及小提琴中文目录字段与 `enMetaOverride`（由 `ViolinVisualizerPage.tsx` 调用 `useViolinMetaEn(lang)` 按需注入英文 `detailedIntro` 与 `practiceTips`）。
  - 支持可选 `pitchRangeFormatter`（如按小调和声音阶准确拼写升高导音与音域上下限）与 `extraBadge`（如多音和弦统计徽章 `458 处和弦` / `458 Chords`）。
- **演奏页职责对齐与专属子组件模块化**：
  - 钢琴演奏页 `src/components/VisualizerPage.tsx`（`1,328` 行）与小提琴演奏页 `src/components/ViolinVisualizerPage.tsx`（`1,330` 行）保持同等精简规模，专注负责引擎生命周期、快捷键与舞台编排；
  - 小提琴专属四弦横向视奏引导带独立为 `src/components/ViolinSightReadRibbon.tsx`（`447` 行），专属舞台与混响设置抽屉独立为 `src/components/ViolinSettingsDrawer.tsx`（`309` 行），与钢琴 `SettingsDrawer.tsx` 形成清晰对称结构。
- **0.5 秒自动播放与点击手势音频唤醒（冷启动拦截提示）**：
  1. **曲库点击手势预解锁**：用户在首页点击卡片时，在点击事件同步调用栈内立即唤醒音频上下文（钢琴调用 `pianoAudio.recoverAfterBackground({ fromGesture: true })`，小提琴调用 `violinAudio.ensureReady()`），绝不等待异步曲谱请求或播放器分包下载完成后才请求音频权限。
  2. **首帧 UI 优先挂载与 `500 ms` 自动起播**：进入 `VisualizerPage.tsx` 或 `ViolinVisualizerPage.tsx` 后，先绘制顶部栏与底栏并在下一动画帧（`requestAnimationFrame`）挂载 WebGL 舞台（`mountStage = true`）；舞台挂载满 `500 ms` 后自动触发播放（小提琴在起播前执行 `await violinAudio.awaitSamplesReady(700)` 等待核心实录采样解码就绪，确保首音即为真实独奏录音；若用户在 `500 ms` 内主动操作播放或拖拽进度则立即取消定时器）。
  3. **冷启动直接访问拦截提示**：当用户从外部链接直接打开 `/song/<slug>` 或刷新页面时，浏览器自动播放策略可能将 `AudioContext` 保持在挂起态。此时严禁在无声状态下回退到 `performance.now()` 偷跑视觉游标，而是保持暂停并设置 `needsAudioUnlock = true`，在舞台顶部居中展示 `audio-unlock-banner` 点击开启声音提示条，待用户点击一次完成手势解锁后再同步启动音画时钟。

### 4. 共享五线谱排版内核

`src/utils/sheetEngraving.ts`（`503` 行）抽离了与具体乐器无关的纯函数 SVG 五线谱排版原语，统一支撑双谱表与单谱表渲染：

- **共用排版原语**：
  - **矢量字形路径**：高音谱号分层路径 `TREBLE_CLEF_PATHS` / `TREBLE_CLEF_PATH`、低音谱号路径 `BASS_CLEF_PATH`、大谱表花括线 `buildGrandBracePath`、八分/十六分独立符尾曲线 `buildStemFlagPath` 及变音符号常量 `ACCIDENTAL_GLYPHS`（`♯`、`♭`、`♮`）。
  - **调号与谱表坐标映射**：五度圈升降序 `SHARP_ORDER` / `FLAT_ORDER`、高/低音谱表调号音级表 `TREBLE_SHARP_STEPS` / `BASS_SHARP_STEPS` / `TREBLE_FLAT_STEPS` / `BASS_FLAT_STEPS`、`getKeySignatureMap`、`getKeyAlterationGlyph`、`STAFF_STEP_PX`（每音级 `5 px`、线距 `10 px`）、`staffStepToY` 与 `midiToDiatonicStaffStep`。
  - **小节内临时变音记忆**：`resolveMeasureAccidental` 按小节状态表跟踪每个七声音级的当前变音状态，自动省略同小节同音级的重复升降号，并在后续同音级回归调号音高时自动补齐还原号 `♮` 或调号原本升降号，跨小节延音续段不重复标号。
  - **拍号变更、时值分类与符尾连梁**：`sameTimeSignature`、`normalizeTimeSignatureChanges`、`getMeasureBeamUnit`（支持 `6/8`、`9/8`、`12/8` 复拍子按 `1.5` 拍附点四分音符分组）、`classifyDurationBeats`（输出空心/实心符头、符干、附点与符尾级数 `0 | 1 | 2`）及 `computeBeamGroupGeometry`（限斜率主副连梁几何求解）。
  - **多音和弦防碰撞、加线与连线弧线**：`computeChordNoteheadOffsets` 处理二度音程簇符头水平错位（上符干将上方二度音右移 `+9.6 px`，下符干将下方二度音左移 `-9.6 px`）；`packChordAccidentals2D` 对双音、三音、四音和弦的升降号执行二维垂直区间贪心分列，杜绝变音记号重叠；`computeLedgerLines` 生成上下加线音级；`buildSlurPath`、`evalCubicBezierY` 与 `buildTiePath` 生成平滑三次/二次贝塞尔连音线与延音线路径。
- **双视图差异化扩展**：
  - `src/components/SheetMusicView.tsx`（`2,046` 行，钢琴双行大谱表）：组合高音谱表（右手）与低音谱表（左手）及大谱表花括线，采用横向虚拟视口窗口裁剪，叠加和弦名称带（`src/utils/chordSymbol.ts`）、跨手引导线、指法/唱名/简谱标签与底部延音踏板区间线。
  - `src/components/ViolinSheetMusicView.tsx`（`2,196` 行，小提琴单行高音谱表）：基于同一套高音谱号、调号、小节变音记忆与多音和弦二维排布，按容器宽度自适应折行分系统（System Wrapping，每行 2–4 小节），并在五线谱上下分层排布下弓/上弓符号（`DownBowGlyph` / `UpBowGlyph`）、左手指法（`0..4`）、把位罗马数字胶囊（`I..VII`）、G/D/A/E 四弦彩色标识与连弓弧线（利用 `evalCubicBezierY` 实现弧线与上方弓法/指法二维避让）。

### 5. 曲谱存储、二进制封面包与代码分包

- **外置曲谱按需懒加载**：
  - 钢琴曲谱存放于 `public/scores/*.json`（`1,574` 份外置 JSON + `5` 首内置启蒙曲，共 `1,579` 首）；
  - 小提琴曲谱存放于 `public/violin-scores/*.json`（`296` 首真实开源多声部曲谱）；
  - 首屏绝不打包完整音符数组，仅在进入 `/song/<slug>` 或首页当前分页空闲预取时按需加载单曲 JSON。
- **PVSP v1 二进制封面包流水线**：
  - **构建期打包（`scripts/pack_song_previews.mjs`，`392` 行）**：导出 `PREVIEW_ASSET`（`previews/song-previews.v1.bin`）、`VIOLIN_PREVIEW_ASSET`（`previews/violin-previews.v1.bin`）、`collectSongPreviews`、`collectViolinPreviews`、`normalizeViolinPreviewField` 与统一二进制编码器 `packSongPreviews`（小端序魔数 `0x50535650`，每个预览音符压缩为 `4` 字节列式差分结构，零 esbuild 告警）。
  - **Vite 虚拟服务与产物输出（`vite.config.ts`，`445` 行）**：`songPreviewPack` 插件在 `vite dev` 期间从内存实时响应两个 `.bin` 文件与 `/scores-manifest.json`，在 `vite build` 期间通过 `this.emitFile` 直接输出至 `dist/`，不向 `public/previews/` 落盘任何生成物。
  - **运行时惰性解码（`src/utils/songPreviewPack.ts`，`178` 行）**：导出 `parseSongPreviewPack`、`loadSongPreviewPack()` 与 `loadViolinPreviewPack()`（Promise 内存单例记忆化）。`SongPreviewExcerpt` 仅预读 `36` 字节定长索引头，待卡片滚入视口时才展开对应曲目的四列音符字节，`HomePage.tsx` 仅需单次二进制请求即可水合全部封面。
- **Vite 精细化按需代码分包（`vite.config.ts` `manualChunks`）**：
  - **首屏 `dist/index.html` 预加载集合**：仅包含 `index-*.js`、`react-vendor-*.js`、`catalog-data-*.js` 与 `index-*.css`——钢琴首页 `/` 与钢琴演奏页下载 **`0` 字节**小提琴相关分包；
  - `three`：独立拆分 Three.js 三维引擎，仅在预热或进入 3D 演奏页时加载；
  - `react-vendor`：独立拆分 `react`、`react-dom` 与 `scheduler`；
  - `catalog-data` & `songMetaEn`：钢琴曲库目录与中文详情（`catalog-data`），以及仅在英文界面懒加载的钢琴英文元数据（`songMetaEn`）；
  - `violinCatalog` + `violin-catalog-data` + `violin-meta-en`：仅匹配纯数据目录 `src/data/violin/catalog/*` 进入 `violin-catalog-data`（避免把引用共享工具的 `violinCatalog.ts` 强塞进 `manualChunks` 导致 Rollup 将公共辅助函数提升进该分包并污染 `index.html` 的 `modulepreload`），仅在访问 `/violin`、悬停切换按钮或直达小提琴曲目时按需加载；英文详情 `src/data/violin/violinMetaEn.ts` 独立拆为 `violin-meta-en`，仅在 `lang === 'en'` 时按需下载；
  - `VisualizerPage` 与 `ViolinVisualizerPage` 均通过动态 `import()` 拆为各自独立的演奏页分包。

### 6. 多层缓存与空闲预加载

- **Service Worker 四层持久业务缓存（`public/sw.js`，`1,127` 行）**：
  除随版本轮换的应用外壳静态缓存 `pianovis-static-${SW_VERSION}` 外，Service Worker 维护四个跨发版持久保留的 `CacheStorage` 缓存桶，并严格校验 HTTP `200` 与 MIME 类型（拦截 SPA 回退的 `text/html` 误写入二进制/JSON 缓存）：
  1. `pianovis-models-v1`（`MODEL_CACHE`）：缓存 `/models/hands/*.glb` 与 `/models/violin/*.glb`（单文件上限 `15 MB`，总上限 `30 MB`）。
  2. `pianovis-audio-v1`（`AUDIO_CACHE`）：缓存 `/audio/salamander/*.mp3`、`/audio/violin/*.mp3` 与 `/audio/solfege/*` 采样音频。
  3. `pianovis-previews-v1`（`PREVIEW_CACHE`）：缓存 `/previews/song-previews.v1.bin`（元数据键 `/__pianovis_preview_meta__`）与 `/previews/violin-previews.v1.bin`（元数据键 `/__pianovis_violin_preview_meta__`）。
  4. `pianovis-scores-v1`（`SCORE_CACHE`）：统一缓存 `/scores/*.json` 与 `/violin-scores/*.json`，通过串行化队列维护 LRU 淘汰（上限 `300` 首、总容量 `45 MB`，元数据键 `/__pianovis_score_lru_meta__`）。
- **`/scores-manifest.json` 细粒度哈希控新**：
  - 构建期生成包含 `version`、`modelsHash`、`audioHash`、`previewsHash`、`violinPreviewsHash` 以及逐曲 8 位 SHA-256 哈希表 `scores` 与 `violinScores` 的清单文件。
  - 客户端与 SW 同步清单时（`syncScoresManifest` / `applyManifestDiff`），仅精准删除哈希发生变化的单曲 JSON 并向页面广播 `PIANOVIS_SCORES_INVALIDATED`（若失效曲目属于当前打开分页则自动后台重抓）；`previewsHash` 或 `violinPreviewsHash` 变更时单独刷新对应 `.bin` 预览包；`audioHash` 或 `modelsHash` 变更时才重建对应音频或模型缓存桶并广播 `PIANOVIS_AUDIO_INVALIDATED` / `PIANOVIS_MODELS_INVALIDATED`，未改动资源跨发版持续零流量命中。
- **单例 GLB 模板缓存与 GPU 资源共享（`src/utils/violinModelCache.ts`，`714` 行）**：
  - `getCachedViolinModelTemplate` 与 `getCachedBowModelTemplate` 优先从 `pianovis-models-v1` 读取字节并执行非 HTML 载荷检查，整个会话仅调用一次 `GLTFLoader.parse` 生成单例 `THREE.Group` 模板，遍历标记 `pianovisSharedResource: true`。
  - 每次挂载 3D 舞台时调用 `cloneModelSharingResources(template)` 克隆独立的节点变换与材质实例，同时按引用共享底层 GPU `BufferGeometry` 与 `Texture` 贴图；卸载舞台时通过 `isSharedViolinResource` 保护共享几何体与贴图不被 `.dispose()` 误销毁，并在收到 `PIANOVIS_MODELS_INVALIDATED` 时自动重置内存模板。
  - 同模块提供 `loadViolinScoreJsonCached`（`64` 首内存同步 LRU + `CacheStorage` 二级缓存 + 同路径在途请求合并）与 `invalidateViolinScoreCache`。
- **主页空闲预加载与断网/发版自愈（`src/utils/modulePreload.ts`，`1,930` 行）**：
  - 在曲库首页空闲时段（`requestIdleCallback` + 回退延时），按当前 `instrument` 分流：在 `/` 调用 `scheduleIdlePlayerPreload()`（预热 `VisualizerPage`、双手 GLB 与 `SALAMANDER_AUDIO_URLS`）；仅在 `/violin` 调用 `scheduleIdleViolinPreload()`（静默预热 `loadViolinCatalogModule()`、`ViolinVisualizerPage`、`preloadViolinModels` 与 `VIOLIN_AUDIO_URLS` 15 个实录采样），并由 `prefetchPageScores` 以并发度 `4` 预取当前分页曲谱。
  - 自动遵循 `navigator.connection?.saveData` 省流设置；当新版本刚上线导致旧哈希动态分包加载失败时，由 `loadPlayerModule` / `loadViolinPlayerModule` 自动重试一次并在必要时通过 `trySelfHealReload`（基于 `sessionStorage` `15 s` 冷却锁）安全刷新自愈。

### 7. 实际代码复用与包体积对照（最终构建实测值）

#### 代码行数精简、拆分与复用统计

| 重构项 | 涉及模块 | 重构前行数 | 最终行数 | 实测变化与说明 |
| --- | --- | ---: | ---: | --- |
| 小提琴四份目录剥离内联预览与英文长文 | `src/data/violin/catalog/{classical,modernOstPop,etude,beginner}Catalog.ts` | 122,972 | 16,218 | **净减 `106,754` 行（`-86.8%`）**；`104,978` 行内联预览改走 `violin-previews.v1.bin`，`1,776` 行英文详情抽入按需分包 `violinMetaEn.ts`（`2,375` 行） |
| 播放页公共控件复用与专属子组件拆分 | `ViolinVisualizerPage.tsx`（`1,330`）+ `ViolinSightReadRibbon.tsx`（`447`）+ `ViolinSettingsDrawer.tsx`（`309`）+ `ControlBar.tsx`（`748`）+ `SongInfoDrawer.tsx`（`349`） | 3,689 | 3,183 | `ViolinVisualizerPage.tsx` 从 `2,705` 行精简至 **`1,330` 行**（与钢琴 `VisualizerPage.tsx` `1,328` 行完全对齐），消除全部重复底栏与详情弹窗，合计**净减 `506` 行** |
| 五线谱 SVG 排版内核提取 | `src/utils/sheetEngraving.ts`（`503`）+ `SheetMusicView.tsx`（`2,046`）+ `ViolinSheetMusicView.tsx`（`2,196`） | 4,553 | 4,745 | 新增 `503` 行共享纯函数排版内核，两份谱面视图合计删减 **`311` 行**重复谱号、调号、变音记忆与弧线代码 |
| 首页筛选状态统一与真懒加载接入 | `src/components/HomePage.tsx`（`1,992`）+ `src/App.tsx`（`765`）+ `violinCatalogLoader.ts`（`32`）+ `violinMetaEnLoader.ts`（`68`） | 3,181 | 2,857 | 移除小提琴平行筛选状态（约 `-470` 行），并实现小提琴目录与英文数据的 100% 按需懒加载与切换悬停预取 |

#### 生产构建分包与二进制预览包体积实测（`npm run build`，零构建告警）

| 构建产物（`dist/`） | 加载时机（`/` 钢琴首页零小提琴字节） | 重构前体积（Vite / gzip） | 最终体积（Vite / 磁盘 UTF-8 / gzip） | 实测优化效果 |
| --- | --- | --- | --- | --- |
| `assets/index-*.js` | 首屏主入口（`index.html` 预加载） | `1,402.79 kB` / gzip `524.15 kB` | `363.12 kB` / `372.75 kB` / **gzip `116.80 kB`** | **主入口 gzip 体积缩减 `-77.7%`** |
| `assets/violinCatalog-*.js` + `violin-catalog-data-*.js` | **仅访问 `/violin`、悬停切换按钮或直达小提琴曲目时按需加载** | 混入主入口（`/` 强制下载） | `415.14 kB` / `671.39 kB` / **gzip `213.38 kB`**（`1.94 + 413.20 kB`） | **钢琴 `/` 首屏下载 `0 B`**；剥离英文后目录分包再减 `-31.1%` gzip |
| `assets/violin-meta-en-*.js` | **仅在小提琴视图且 `lang === 'en'` 时按需加载** | 混入小提琴目录常驻下载 | `227.17 kB` / `229.14 kB` / **gzip `75.89 kB`** | 中文用户下载 `0 B` 小提琴英文长文 |
| `assets/catalog-data-*.js` | 钢琴曲库目录分包（`index.html` 预加载） | 独立分包 | `2,331.49 kB` / `2,609.50 kB` / **gzip `547.70 kB`** | `1,579` 首钢琴曲目录与中文详情独立缓存 |
| `assets/songMetaEn-*.js` | 仅在钢琴视图且 `lang === 'en'` 时按需加载 | 独立分包 | `1,160.66 kB` / **gzip `253.20 kB`** | 中文用户下载 `0 B` 钢琴英文元数据 |
| `assets/ViolinVisualizerPage-*.js` | 进入小提琴曲目或 `/violin` 空闲预热 | `167.48 kB` / gzip `51.95 kB` | `110.84 kB` / `111.26 kB` / **gzip `35.41 kB`** | **小提琴演奏页分包 gzip 缩减 `-31.8%`** |
| `assets/VisualizerPage-*.js` | 进入钢琴曲目或 `/` 空闲预热 | `325.80 kB` / gzip `98.73 kB` | `287.87 kB` / `288.19 kB` / **gzip `89.78 kB`** | 抽出共享排版内核后钢琴演奏页同步减重 |
| `assets/three-*.js` | 3D 舞台按需/空闲加载 | 独立分包 | `606.00 kB` / **gzip `154.79 kB`** | 钢琴与小提琴 3D 舞台共用同一份 Three.js 分包 |
| `assets/react-vendor-*.js` | 首屏框架运行时（`index.html` 预加载） | 独立分包 | `141.82 kB` / **gzip `45.41 kB`** | 框架层长期稳定缓存 |
| `previews/violin-previews.v1.bin` | `/violin` 首页单次二进制请求 | 无（原内联在 TS 目录中） | `87.50 kB`（`87,496 B`） / **gzip `35.75 kB`** | 一次请求加载全部 `296` 首小提琴封面预览 |
| `previews/song-previews.v1.bin` | `/` 首页单次二进制请求 | `1,543.85 kB` / gzip `589.06 kB` | `1,543.85 kB`（`1,543,851 B`） / **gzip `589.06 kB`** | 一次请求加载全部 `1,579` 首钢琴封面预览 |

---

## 二、代码原则与避坑规范

### 1. 先复用再扩展（严禁平行状态与重复造控件）

- **参数化扩展现有组件**：新增乐器时，必须优先复用并参数化 `PlaybackEngine`、`metronomeAudio`、`HomeFilterState`、`buildHomeUrl(filters, instrument)`、`ControlBar`、`SongInfoDrawer`、`SongCoverPreview`、`FpsMonitorBadge` 与 `sheetEngraving.ts`；乐器专属附属视图（如视奏引导带、专属设置抽屉）应拆为独立子组件，保持主 `VisualizerPage` 精简清晰。
- **禁止另起平行筛选状态或手写第二套底栏/抽屉**：切勿在 `HomePage.tsx` 中为新乐器单独声明一套筛选 State（否则极易造成 URL 查询参数不同步、从播放页点击返回后分类被重置回“全部”等缺陷）；切勿在新乐器演奏页中复制波形进度条、倍速控件、音量滑块或曲目详情弹窗代码。

### 2. 严禁目录内联 `previewNotes`、严防非当前乐器或非当前语言数据污染首屏

- **目录 TS 只存轻量中文与检索元数据**：`src/data/<instrument>/catalog/*.ts` 中的 `previewNotes` 必须保持为空数组 `[]`（由静态检查脚本强制核验），英文长文（`detailedIntroEn`、`practiceTipsEn`）必须抽离至独立的 `<instrument>MetaEn.ts` 并经 `use<Instrument>MetaEn(lang)` 在 `lang === 'en'` 时按需动态加载。
- **通过零数据加载器实现跨乐器真懒加载（避开 Rollup `manualChunks` 提升陷阱）**：
  - `App.tsx` 与 `HomePage.tsx` 严禁静态 `import` 新乐器的 `catalog` 模块，必须通过零数据依赖的 `<instrument>CatalogLoader.ts` 动态 `import()`，配合顶部乐器切换按钮 `onMouseEnter` / `onFocus` 悬停预取；
  - `vite.config.ts` 的 `manualChunks` 规则对 `<instrument>-catalog-data` 只能匹配纯数据目录 `src/data/<instrument>/catalog/`，切勿将引用了公共运行时工具（如模型/曲谱缓存模块）的入口文件一并强制塞入该 `manualChunks`——否则 Rollup 会将共享模块或 Vite 动态加载辅助函数提升至 `<instrument>-catalog-data` 中，导致 `dist/index.html` 注入 `<link rel="modulepreload">`，使默认钢琴首页被迫下载其他乐器目录。每次构建后均须检查 `dist/index.html` 确认零非首屏乐器分包混入。

### 3. 乐谱真实性要求（真实原谱、完整和弦、原版速度与逐曲溯源）

- **严禁手写简化谱或跨乐器剥离单音**：严禁凭空手写残段简谱、严禁收录劣质音频自动转谱、严禁从钢琴曲库 `public/scores/` 或其他乐器谱面剥离最高单音充当新乐器曲谱。
- **保留完整多音和弦与逐曲来源登记**：必须采用合法公开的该乐器真实开源原谱，完整保留原谱中的多声部织体与和弦（如小提琴曲目中的双音、三音、四音和弦与音乐力度标记），并在目录条目与每份外置曲谱 JSON 中如实记录 `sourceRepo` 与 `sourceFile`，由静态检查脚本（如 `scripts/violin_qa_check.mjs`）逐首核验。
- **严查拍号记谱单位与原版演奏速度**：入库与批量清洗时必须结合实际记谱时值（`durationBeats`、相邻起音间隔）与标准音乐会/录音室演奏录音核对 `bpm`，重点防范三类速度失真：
  1. **拍号基准换算导致的倍速或半速**：全局时间轴规定 `1.0` 拍恒等于一个四分音符。当源谱采用十六分音符脉冲记于 `2/4` 拍（例如《一步之遥》*Por una Cabeza* 若误将八分音符速度 `♪ = 108` 直接填为四分音符 `BPM`，会导致整曲变成 `2x` 快进，实测核准应为 `57 BPM`）、或采用 `2/2` *Alla breve* 二二拍及 `6/8`、`9/8`、`12/8` 复拍子（需将 `♩.` 附点四分音符速度乘以 `1.5` 换算为四分音符 `BPM`）时，必须按实际四分音符拍长校准 `bpm` 与总时长；
  2. **导出器默认占位速度残留**：逐首排查并修正 MIDI 常见的默认 `120 BPM` 与 MusicXML 常见的回退 `100 BPM`；
  3. **起音密度异常**：在自动化测试中建立单曲每秒起音密度（Onset Density）与曲风合理时长区间检查，防止异常快放或拖慢漏网。

### 4. 3D 与音频写实原则（实测顶点对齐、实录采样直通、物理声画联动与暂停静止）

- **3D 模型自托管与网格实测顶点对齐**：
  - 优先选用自托管开放授权（CC0 / CC-BY，在同目录 `ATTRIBUTION.md` 完整保留作者与许可说明）的写实 PBR GLB 模型，严禁外链任何外部 CDN。
  - 所有交互叠加层（发光琴弦、按指圆点、把位框、琴弓接触点、指尖落点）必须通过脚本离线读取并实测归一化后 GLB 网格的真实几何顶点坐标（如 `ViolinGeometry3D.ts` 中精确到小数点后四位的琴枕 `NUT_Z` / `STRING_NUT_X/Y` 与琴马弦槽 `BRIDGE_Z` / `STRING_BRIDGE_X/Y`），确保交互层与真实模型网格 100% 同心重合，杜绝肉眼估测引起的双影视差或指位处琴弦向上折角飞起。
- **实录多采样自托管与无峰直通音频总线**：
  - 优先采用覆盖全音域的自托管实录独奏多采样（如 `/audio/violin/G3..C7.mp3` 共 15 个按小三度/大三度分布的实录采样，任一音高最大变调不超过 `±2` 半音，并标定过零点稳态揉弦循环区间 `loopStart` / `loopEnd`）。
  - **严禁对实录采样二次叠加合成共振峰滤波**：实录独奏采样本身已包含真实的云杉面板与枫木背板共鸣，在 Web Audio 图谱中必须走无谐振峰直通总线（如 `ViolinAudioEngine` 中 `sampleBusInput` 仅通过 `Q <= 0.62` 的平坦巴特沃斯弓速温润低通滤波器与音乐厅立体声混响，彻底绕开仅用于程序化合成回退的 `SYNTH_FALLBACK_BODY_FORMANTS` 峰值滤波器组），避免双重共振峰叠加产生刺耳的“铜管味”或塑料鼻音。
- **物理模型声画同源联动与暂停即刻阻尼**：
  - 提取纯函数物理模型模块（如 `src/utils/violinBowPhysics.ts` 的 `computeViolinBowPhysics`、`sampleBowWeightProfile`、`buildBowGainCurve`），由音频引擎与 3D 渲染器共同调用：根据时值、力度、奏法（连弓、分弓、顿弓、跳弓、重音、震音、拨弦）与上下弓方向，统一解算单弓可用弓毛比例（`<= 0.88`）、物理弓速、赫姆霍兹弦振振幅与泛音明亮度因子、琴马距离偏移（强奏高速靠近琴马 *sul ponticello*，弱奏柔缓靠近指板 *sul tasto*）以及下弓（弓根至弓尖自然衰减）与上弓（弓尖起音渐强）的臂重包络曲线，消除长音像电子风琴一样平直死板的听感与整弓机械匀速抽拉的假动作。
  - **横向弦振与暂停零抖动**：琴弦受迫振动位移须严格限制在平行于指板表面的横向平面内，禁止产生垂直指板向上的飞弦分量；当 `snapshot.isPlaying === false` 暂停或停止时，所有琴弦振幅与松香粒子必须立即阻尼归零并停止闲置重绘（仅保留静态指位与把位标记供学习者观察），严禁暂停态出现琴弦持续弹跳抖动。

### 5. 演奏视角人体工学原则

- **第一视角遵循真实持器眼位与身体朝向**：设计 `first-person` 机位时，必须还原真实演奏者的头部眼位、持琴倾角与双手运动方向，避免把相机僵硬地摆在乐器正上方或几何中轴线上对称俯拍。
- **小提琴第一视角范例（`ViolinSceneManager.ts`）**：真实右手持弓演奏者将小提琴斜置于左锁骨与左颌下，双眼位于腮托上方偏右，胸腔与视线朝琴身中轴略偏右（`+X`），头部带微幅顺时针自然倾角（`headRollRad = 0.22` 注入 `camera.up`）。由此在画面中自然呈现：琴颈与琴头向左前方（约 10:30 方向）斜向延伸，低音 G 弦居左上、高音 E 弦居右下，右手琴弓从右下方（约 4:30 方向）横扫向左上方；同时结合窄屏视口系数（`narrowScale`）与底部视奏引导带显隐动态微调机位距离与注视点，确保各类屏幕比例下均完整入画不裁切。

---

## 三、新增乐器标准接入清单（Checklist）

后续拓展大提琴（Cello）、古典/木吉他（Guitar）等新乐器时，请直接对照以下 8 步标准清单逐项接入与核验：

- [ ] **1. 类型定义与设置持久化**
  - 在 `src/types/<instrument>.ts` 定义曲目目录项、完整曲目结构（兼容 `SongDefinition` 基础字段以便直接复用 `PlaybackEngine`、`ControlBar` 与 `SongInfoDrawer`）、演奏规划结构与可视化设置项。
  - 在 `src/utils/<instrument>Settings.ts` 实现带字段校验与默认值合并的 `localStorage` 设置读写；在 `src/components/HomePage.tsx` 的 `InstrumentMode` 联合类型中注册新乐器标识。
- [ ] **2. 真实曲谱清洗、速度核查、英文档案拆分与溯源脚本**
  - 从合法开源原谱仓库解析完整多声部/和弦谱面存入 `public/<instrument>-scores/<id>.json`，统一换算为四分音符拍基准，裁切首尾冗余空白小节并生成单曲 `preview` 字段。
  - 逐首核实拍号记谱单位（排查 `2/4` 十六分音符脉冲、`2/2` 二二拍、`6/8` 复拍子及默认 `120` / `100 BPM` 占位值），在目录与 JSON 中完整记录 `sourceRepo` 与 `sourceFile`，并在 `docs/SCORE_SOURCES.md` 登记来源与许可。
  - 将英文详情与练习建议拆入 `src/data/<instrument>/<instrument>MetaEn.ts` 及按需加载器 `<instrument>MetaEnLoader.ts`；编写 `scripts/<instrument>_qa_check.mjs` 与 `scripts/<instrument>_scores.test.mjs`，强制校验 ID/Slug 全局唯一且不与现有乐器冲突、`entry.previewNotes.length === 0`、目录内不重复内联英文长文、音域合法、`offGrid < 2%`、双语文案无模板套话且英文零中文字符残留。
- [ ] **3. 二进制封面包、按需目录加载器与 Vite 独立分包**
  - 编写零静态数据依赖的 `src/data/<instrument>/<instrument>CatalogLoader.ts` 动态加载曲库目录；在 `scripts/pack_song_previews.mjs` 新增 `collect<Instrument>Previews` 复用 `packSongPreviews` 编码 PVSP v1 二进制包 `/previews/<instrument>-previews.v1.bin`；在 `src/utils/songPreviewPack.ts` 导出记忆化的 `load<Instrument>PreviewPack()`。
  - 在 `vite.config.ts` 接入预览包开发期内存响应、生产期 `emitFile` 输出与 `<instrument>PreviewsHash` 清单签名（严禁将 `.bin` 写入 `public/`），并在 `manualChunks` 中仅将纯数据目录 `src/data/<instrument>/catalog/` 与 `<instrument>MetaEn.ts` 拆为 `<instrument>-catalog-data` 与 `<instrument>-meta-en`，构建后核验 `dist/index.html` 零非首屏乐器 `modulepreload` 泄露且零 esbuild/Vite 告警。
- [ ] **4. Service Worker 四层缓存与空闲预加载**
  - 在 `public/sw.js` 扩展模型（`pianovis-models-v1`）、实录采样音频（`pianovis-audio-v1`）、二进制封面包（`pianovis-previews-v1`）与曲谱 JSON（`pianovis-scores-v1`）的路径匹配规则及 `/scores-manifest.json` 差量失效广播。
  - 复用单例 GLB 模板加载与 `cloneModelSharingResources` 模式缓存新乐器 3D 模型，并在 `src/utils/modulePreload.ts` 中仅在 `/<instrument>` 路由空闲时预热该乐器目录、播放器模块、模型与采样（遵循 `saveData` 省流策略）。
- [ ] **5. 首页与全局路由接入**
  - 在 `src/App.tsx` 扩展 `buildHomeUrl(filters, instrument)`（如 `/<instrument>`）与 `loadSongBySlugInternal`（优先检查默认乐器目录，未命中时再动态加载新乐器目录，保持 `/` 零额外下载并支持 `/song/<slug>` 直达），确保切换乐器与从播放页返回时完整保留各自的 `HomeFilterState` 与滚动位置。
  - 在 `src/components/HomePage.tsx` 为切换按钮添加 `onMouseEnter` / `onFocus` 目录预取，接入 `load<Instrument>PreviewPack()` 与 `use<Instrument>MetaEn(lang)`，直接复用现有筛选栏、`SongCoverPreview` 与 `playHistory` 本地点击热度加权。
- [ ] **6. 实录采样音频引擎与声画物理模型**
  - 在 `src/audio/<instrument>Audio.ts` 实现 `AudioClockSource` 接口（接入 `PlaybackEngine` 并与 `metronomeAudio.ensureStarted` 共享主 `AudioContext`），仅前台发声、不注册后台系统媒体卡片，处理好桌面与 iOS/iPadOS 切屏恢复。
  - 自托管覆盖全音域的实录多采样 MP3（同目录附 `ATTRIBUTION.md`），实录采样走无谐振峰直通混响总线，并编写纯函数物理模型模块同步驱动音量/音色包络与 3D 演奏动作。
- [ ] **7. 3D 舞台、人体工学指法求解与多机位**
  - 编写基于动态规划（Viterbi）的人体工学指法/弦位/把位求解器及单元测试，覆盖多音和弦与高把位换把。
  - 离线实测 GLB 网格关键几何顶点对齐弦/品/键交互坐标；保持 `MAX_BACKING_PIXELS = 8_500_000` 与 `antialias: true` 高清按需渲染，支持自由旋转/平移/缩放且不与点按试奏冲突，暂停时立即阻尼一切振动与粒子，第一视角严格遵循真实持器人体工学几何。
- [ ] **8. 播放页公共控件、专属子组件拆分、五线谱复用与全量核验**
  - 将专属辅助引导视图与设置抽屉拆为独立子组件，在新乐器演奏页直接挂载共用 `ControlBar`、`SongInfoDrawer`（通过 `enMetaOverride` 接入懒加载英文详情）、`FpsMonitorBadge`、0.5 秒自动播放（起播前等待核心采样就绪）与冷启动点击唤醒提示条；基于 `src/utils/sheetEngraving.ts` 构建对应谱号与专属奏法标注视图。
  - 全量跑通 `npm test`、`npm run qa:check`、新乐器 QA 脚本、`npx tsc --noEmit` 与 `npm run build`（零告警），核验 `dist/index.html` 与 `index-*.js` 首屏体积无回退，并使用无界面浏览器在深浅双主题与多视口下逐项抓图目视核验零报错、零错位后方可交付。
