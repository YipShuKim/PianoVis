# PianoVis iOS 应用架构与完整能力文档

PianoVis iOS 应用面向 **iPhone、iPhone Duo 与 iPad**（iOS 16.0+），基于 **SwiftUI + SceneKit / Metal + AVAudioEngine + SQLite 3** 构建。当前仓库默认版本配置为 **1.2.1（Build 19）**，已正式上架 App Store。应用采用纯本地离线架构：启动与日常练琴全程零自定义网络请求、无第三方闭源 SDK、无账号、无广告、无统计追踪；飞行模式下即可完整运行全部演奏、五线谱、唱名跟唱与三维交互功能。

> 返回项目主页：[README.md](../README.md) · 多端对齐规范：[MOBILE_PARITY_SPEC.md](MOBILE_PARITY_SPEC.md) · 上架元数据：[ios/appstore/APP_STORE_METADATA.md](../ios/appstore/APP_STORE_METADATA.md) · 发布核查：[ios/appstore/RELEASE_CHECKLIST.md](../ios/appstore/RELEASE_CHECKLIST.md)

> [!NOTE]
> 本文档中出现的具体曲目数量属于**仓库构建与架构核验清单**，用于校验数据导出、合并去重与测试覆盖；面向用户的界面文案与商店介绍不得写死精确曲目总数，而应动态读取当前活动曲库的 `libraryInfo.songCount`。

---

## 一、界面效果总览

### iPhone Duo 内屏展开横屏（88 键 3D 瀑布流）

![iPhone Duo 内屏展开横屏 3D 瀑布流](https://github.com/user-attachments/assets/1fecc199-6887-4676-bf87-059a89115f19)

| 五线谱大谱表与 3D 双手同步分屏 | 三列曲库首页 |
| :---: | :---: |
| ![iPhone Duo 内屏展开五线谱分屏](https://github.com/user-attachments/assets/53efd06d-70e3-4831-af65-67bbb7fba0fd) | ![iPhone Duo 内屏展开三列曲库首页](https://github.com/user-attachments/assets/add7101b-3edb-4999-9d50-3d1712fd3606) |

### 多设备形态与深浅主题展示

| iPhone Duo 外屏折叠（双列曲库） | iPhone 竖屏（日间浅色曲库） |
| :---: | :---: |
| ![iPhone Duo 外屏折叠双列曲库](https://github.com/user-attachments/assets/6d309750-f484-4b36-a643-363e6dcc0105) | ![iPhone 竖屏日间浅色曲库](https://github.com/user-attachments/assets/07de9cf8-cc0a-4c21-8b2b-e24c3abcab9e) |

| iPhone 竖屏 3D 瀑布流 | iPhone 竖屏五线谱分屏 |
| :---: | :---: |
| ![iPhone 竖屏 3D 瀑布流](https://github.com/user-attachments/assets/0357f82e-c587-44da-8275-332f807990bf) | ![iPhone 竖屏五线谱分屏](https://github.com/user-attachments/assets/f0b65247-ac0f-40bc-9c1e-28e802f888ae) |

### iPhone 横屏宽视野演奏

![iPhone 横屏 88 键宽视野瀑布流](https://github.com/user-attachments/assets/a3022edf-7a1e-49ab-ba1f-4b2744688684)

### iPad 大屏工作室模式（竖屏）

| 五线谱与 3D 双手同步分屏 | 日间浅色模式 3D 瀑布流 |
| :---: | :---: |
| ![iPad 竖屏五线谱与 3D 双手分屏](https://github.com/user-attachments/assets/f620b727-9f39-40d9-8a09-baf361af3d3f) | ![iPad 竖屏日间浅色模式 3D 瀑布流](https://github.com/user-attachments/assets/cd31ea43-6df7-4f9d-b1c5-38d0881254ad) |

---

## 二、纯本地离线与合规边界

- **零自定义网络接口**：`ios/PianoVis/Sources/` 内严禁引入 `URLSession`、`URLRequest`、`CFNetwork`、`WKWebView`、`Darwin.socket` 等网络接口或网址下载逻辑，亦不集成任何第三方闭源 SDK。
- **文档类型与协议**：`ios/PianoVis/Info.plist` 声明 `CFBundlePackageType = APPL`、`LSSupportsOpeningDocumentsInPlace = true`、`ITSAppUsesNonExemptEncryption = false`、`CADisableMinimumFrameDurationOnPhone = true` 及 `UIBackgroundModes = ["audio"]`。
  - 专属导出文档类型：`com.ypw.pianovis.library`（扩展名 `.pianodb`，`LSHandlerRank = Owner`，底层为标准 SQLite 3 单文件，继承自 `public.database` 与 `public.data`）。
  - 兼容文档类型：`public.database`（`.sqlite` / `.db`，`LSHandlerRank = Alternate`）与 `public.midi-audio`（`.mid` / `.midi`，`LSHandlerRank = Alternate`）。
  - 无自定义协议：不注册 `CFBundleURLTypes`，不声明 `pianovis://` 或旧后缀 `.pvlib`。
- **隐私政策与支持页**：`ios/appstore/privacy-policy.html`、`ios/appstore/support.html` 与 `public/` 同名文件保持逐字节一致。
- **来源致谢与界面用语**：应用界面「开源与致谢」直接读取当前活动曲库的 `sources` 表，不在源码或界面中引用内部文档名 `SCORE_SOURCES.md`，不使用「完整曲库 / 公有领域」作为面向用户的宣传措辞。
- **TestFlight 内测策略**：应用已正式上架 App Store；后续推送 TestFlight 仅做**内部测试**（处理完成后设置非豁免加密为「否」并填写测试说明，自动分发内测组），不再挂载外部测试组，也不提交外测审核；App Store 正式审核待人工明确确认后再提交。

---

## 三、共享 `pianovis.sqlite` Schema V2 与资源清单

所有原生内置数据在构建前由 `ios/scripts/export_native_resources.mjs` 导出至 `ios/PianoVis/Resources/NativeData/`（已在 `.gitignore` 中排除，不入库）：

| 资源路径 | 仓库实测规模 | 说明 |
| --- | --- | --- |
| `NativeData/pianovis.sqlite` | 默认 `--edition=public-domain`：**1,002 首**（启蒙 58 / 练习曲 481 / 古典 463） | 单一 SQLite Schema V2 数据库；通过 `.pianodb` 导入或 iCloud 同步可扩展至 `--edition=full` **1,977 首**（启蒙 108 / 练习曲 481 / 古典 463 / 现代 217 / 影视 183 / 流行 525，24 个规范来源仓库）；`--edition=expansion` 为与 PD 互斥的 **975 首**增量扩展包（启蒙 50 / 现代 217 / 影视 183 / 流行 525），幂等合并后与 `full` 逐项一致 |
| `NativeData/audio/salamander/*.mp3` | 30 个 MP3 文件（约 2.0 MB） | Salamander Grand Piano 三角钢琴分层采样 |
| `NativeData/audio/solfege/voice-bank.json` | 约 97 KB | SolfeSinger 谐波与擦音共振峰唱名人声音色库 |
| `NativeData/models/hands/{left,right}.glb` | 左/右各约 92 KB（合计约 184 KB） | 25 骨骼半透明水晶双手三维模型 |

### Schema V2 数据表与索引

- **8 张核心表**：`meta`、`packs`、`sources`、`songs`、`scores`、`previews`、`assets`、`song_i18n`。
- **11 个显式索引**：`songs` 上 10 个（`idx_songs_sort_order`、`idx_songs_category_rank`、`idx_songs_difficulty_rank`、`idx_songs_key_sharps`、`idx_songs_duration`、`idx_songs_bpm`、`idx_songs_pack`、`idx_songs_source_repo`、`idx_songs_copyright`、`idx_songs_content_hash`），以及 `song_i18n` 上 1 个（`idx_song_i18n_locale`）。
- **压缩格式**：`scores.payload` 使用 `deflate-raw` 压缩，配合 `scores.raw_size` 由系统 `Compression` 框架解压至精确字节长度。
- **元数据感知的内容摘要**：`meta.content_digest` 对按字典序排列的 `<id>:<content_hash>:<sha256(json_payload)>\n` 行计算 SHA-256，确保难度、热度、简介或本地化元数据变更同样会刷新摘要，避免 iCloud 多端同步跳过更新。
- **曲库生命周期操作**：`LibraryManager` 支持 `.pianodb` / `.sqlite` / `.db` 校验（SQLite 魔数、`PRAGMA quick_check`、核心表与行数校验、首曲解压抽检）、自动识别 / 合并去重 / 整库替换三种导入模式、导出当前活动曲库为单一 `.pianodb`（`DELETE` 日志模式，无 WAL/SHM 残留），以及一键恢复内置曲库（保留界面设置、收藏、播放计数与本地导入 MIDI）。

---

## 四、8 语种完整国际化

应用与 Web 端统一采用**无地区后缀的 BCP 47 语言标识**（`CFBundleLocalizations` 完整声明）：

| 代码 | 原生名称 | 数据存储位置 |
| --- | --- | --- |
| `zh-Hans` | 简体中文 | `songs.json_payload` 基础字段 |
| `en` | English | `songs.json_payload` 英文回退字段 |
| `zh-Hant` | 繁體中文 | `song_i18n` 表 |
| `ja` | 日本語 | `song_i18n` 表 |
| `ko` | 한국어 | `song_i18n` 表 |
| `fr` | Français | `song_i18n` 表 |
| `de` | Deutsch | `song_i18n` 表 |
| `es` | Español | `song_i18n` 表 |

- `song_i18n` 主键为 `(song_id, locale)`，涵盖 `title`、`composer`、`catalog_opus`、`description`、`technique_focus_json`、`era_or_style`、`original_lang`、`detailed_intro`、`practice_tips_json`、`aliases_json`；PD 默认版含 6,012 行，完整库含 11,862 行，扩展包含 5,850 行。
- `AppLanguage.normalize` 自动将 `zh-CN`/`zh-SG` 归一化为 `zh-Hans`、`zh-TW`/`zh-HK`/`zh-MO` 归一化为 `zh-Hant`，其余语种回退至主标签或 `en`。
- 界面文案集中管理于 `WebStrings`、`NativeStrings`、`StateStrings` 与 `MusicStrings`，与 iCloud KVS 同步偏好时始终写入标准 BCP 47 代码（兼容读取旧布尔值与历史区域代码）。

---

## 五、音频引擎、节拍器、唱名跟唱与后台播放

- **无锁采样级实时排程**：`PianoAudioEngine` 基于 `AVAudioEngine` + `AVAudioSourceNode` + `AVAudioUnitReverb` 构建，支持 **64 复音**。控制线程与 CoreAudio 实时渲染线程之间通过固定容量环形缓冲区（`AudioCommandRingBuffer`）与原子量通信，渲染回调零锁、零堆分配、零 ARC 开销；播放进度经 seqlock 遥测快照无等待回传主线程。
- **30 个 Salamander 钢琴采样与大厅混响**：按中音区优先渐进加载 `audio/salamander/*.mp3`，采样未就绪前自动由 5 泛音合成器平滑兜底；内置 `AVAudioUnitReverb` 音乐厅混响。
- **三踏板模型与控制**：底栏 `PedalLyreView` 提供弱音（una corda）、选择（sostenuto）与延音（sustain）三枚黄铜踏板槽位；其中弱音与选择踏板为视觉展示槽位，延音踏板支持按住触控联动并与乐谱延音事件分层合并（乐谱踏板 + 手动延音踏板）。
- **唱名跟唱引擎（`SolfegeVoiceEngine`）**：加载 `voice-bank.json` 实时合成主旋律单音谐波与擦音共振峰（异步预热期间使用内置共振峰表无缝兜底），支持 `off` / `fixed`（固定调）/ `movable`（首调）三种模式及独立音量调节；仅演唱 `LeadMelodyExtractor` 提取的主旋律声部。
- **声学木鱼节拍器（`MetronomeEngine`）**：离线预合成强弱拍木鱼瞬态波形，通过无锁 SPSC 队列由实时排程器按采样偏移精确触发。
- **后台播放与锁屏控制**：`AudioSessionManager` 在独立 `.userInteractive` 队列异步配置 `AVAudioSession`（`.playback` 类别、约 `23.2 ms` IO 缓冲），避免主线程卡顿。`NowPlayingManager` 通过 `MPNowPlayingInfoCenter` 与 `MPRemoteCommandCenter` 提供曲名、作曲家、播放队列位置、时长、默认唱片封面及播放/暂停/切歌/拖动进度控制；进入后台时暂停 Metal 与五线谱刷新，仅保留音频排程与曲目结束看门狗。
- **音频中断与恢复**：正确处理来电等系统中断、耳机拔出（`.oldDeviceUnavailable`）与媒体服务重置；测试或 UI 自动化进程启用离线音频隔离（`usesOfflineAudio` / `PIANOVIS_UI_TEST=1`），全程不接管扬声器或系统媒体中心。

---

## 六、3D 舞台、水晶双手与五线谱大谱表

- **88 键桌面琴体**：`PianoKeyboard3DNode` 还原桌面级乌木漆面三角钢琴琴体（**无琴腿、无底部 3D 踏板架**），含前档板、后琴盖、流线侧颊板、随延音踏板平滑升起的黄铜制音栏与 9 枚升降支架，以及香槟金浮雕 `PIANOVIS` 铭牌。
- **瀑布流与深浅影棚光照**：`WaterfallNotes3DNode` 绘制左右手分色倒角玻璃瀑布流音符条，舞台背景与光照随深浅主题同步切换（暗色 `#090c14` / 浅色 `#e6eaf2`）。
- **半透明水晶双手与手部规划**：`GLBHandLoader` 纯 Swift 解析 `left.glb` / `right.glb`（25 骨骼）；`TranslucentHands3DNode` 实现乐谱级指法规划（`HandPlanner`）、耦合圆弧三段解析手指 IK、双手机身分离防碰撞、同键重击抬指过渡、**延音踏板接管后的自然收手放松（`pedalRelaxed`）** 与 **大跳提前移位**，并标注换把移位与跨手事件（`HandPositionShift`）。
- **机位与多点触控手势**：
  - 3 组预设机位：`classic`（高俯视教学视角，约 58°）、`performer`（坐姿演奏者视角，约 46–50°）、`cinematic`（音乐厅微动环绕视角，约 36–40°），垂直视场角 38°。
  - 手势交互：单指拖空白区 **360° 自由旋转**、双指捏合/拖动 **缩放与平移**、双击空白区复位、点按琴键自由弹奏与多指滑奏（第二指落下自动切换至双指手势并释放琴键避免误音）。
- **五线谱大谱表（`SheetMusicView`）**：上谱下琴分屏显示，按 8 拍切分静态瓦片后台预热与高刷平滑滚动；支持音符分段连线（延音线/跨小节连音、二度交错符头、滚奏对齐）、指法/唱名/音名/简谱/隐藏切换、**青色空心圆换把移位标记**与**紫色圆点跨手标记**，以及点击或拖动任意小节跳转。当前 iOS 实现统一以暖米白羊皮纸底色（`#FAF7F0`）与浅色谱面高对比墨色渲染大谱表（见 [MOBILE_PARITY_SPEC.md](MOBILE_PARITY_SPEC.md) 关于深浅双色谱面规范的跨端说明）。

---

## 七、界面结构、导航与交互

| 页面/抽屉 | 核心能力 |
| --- | --- |
| **首页曲库（`HomeView`）** | 顶栏含品牌标识、曲库入口、8 语种菜单与深浅主题切换；搜索框 **150 ms 防抖**，滚动立即收起键盘并保留已确认文字；支持「我的收藏」分区、本地导入 MIDI 分区、分类胶囊（仅展示曲目数 > 0 的分类）、作曲家/歌手筛选、难度/调号/排序/分组控制；无匹配时支持跨分类搜索回退提示 |
| **收藏页（`FavoritesView`）** | 独立搜索栏 + 作曲家筛选 + 自适应网格；单曲目列表首次上滑同样收起键盘；点击曲目以当前筛选结果作为播放队列进入演奏页 |
| **作曲家曲目页（`ComposerSongsView`）** | 从曲目详情页点击作曲家进入，支持页内搜索；点击同作曲家其他曲目时**不中断当前播放流程即可切换曲目**并更新队列来源 |
| **演奏页（`VisualizerView`）** | 顶栏 HUD（返回、曲名/小节拍号/力度、详情、设置、方向锁定）；舞台叠加 **唱名旋律带（`SolfegeRibbonView`）**、**触键力度条（velocity meter）** 与相机已偏离时的「复位视角」胶囊；底栏控制台（`ControlBarView`）在宽屏（`tabletRegular && width >= 1180`）为单行布局，其余形态居中双行布局，集成 **A–B 循环**、**收藏爱心**、三踏板组件、播放/暂停/重播、队列切换、速度滑杆（0.25×–1.50×）、音量滑杆、左右/双手模式、音符徽章模式、节拍器、唱名跟唱开关、三组机位与细波形进度拖拽条 |
| **曲目详情抽屉（`SongInfoSheet`）** | 展示分类、等级、年份、收藏按钮、多语言正副标题、曲目统计、原名/别名/目录编号、技巧标签、`detailedIntro` 详细介绍、练习建议，以及「查看该作曲家全部曲目」跳转入口 |
| **播放列表抽屉（`PlaylistSheet`）** | 展示队列来源与当前序号、三种模式（**列表循环 / 单曲循环 / 随机播放**）与重洗按钮、页内搜索（编辑时自动升至大高度挡位并在首次滑动收起键盘） |
| **设置抽屉（`SettingsSheet`）** | 语言切换、**三组画面预设**（音乐会 / 练习 / 视奏，仅改视觉不覆盖速度/分手/音量/跟唱）、**一键恢复默认**、舞台/显示/唱名/音频分区、曲库管理入口与基于 `sources` 表的「开源与致谢」折叠区 |
| **曲库管理抽屉（`LibraryManagerSheet`）** | 显示活动曲库状态、版本、构建时间、曲目数/体积/Schema 版本与分类分布；支持 iCloud 同步开关与手动同步、`.pianodb`/`.sqlite`/`.db` 导入（自动/合并/替换）、导出 `.pianodb` 分享、MIDI（SMF 0/1/2）导入，以及外部曲库状态下红框二次确认「恢复内置曲库」 |

### iCloud 同步与公开拖入目录

- 接入容器 `iCloud.com.ypw.pianovis`（`CloudDocuments`）与 `NSUbiquitousKeyValueStore`。
- 内部状态与上传快照保存在私有 `SyncData/` 目录，不对「文件」App 暴露内部数据库文件；公开目录 `文件 → iCloud 云盘 → PianoVis` 仅用于拖入 `.pianodb` / `.sqlite` / `.db` / `.mid` / `.midi`，通过指纹去重自动入库并收纳。
- 完整保留 `.icloud` 未下载存根识别与退避重试；运行时 SQLite 始终只读打开本地磁盘副本并经 `NSFileCoordinator` 协调快照复制；外部曲库上传成功后标记本地副本排除整机备份（未登录或关闭同步时仍保留整机备份兜底）。
- 偏好同步覆盖画面设置、语言（BCP 47 + 时间戳）、主题、播放计数、收藏记录（毫秒级时间戳，同毫秒冲突以取消为一致赢家）与已删除 MIDI 墓碑。

---

## 八、自适应布局（`AdaptiveLayoutMetrics`）

iOS 端定义了 4 类 `ViewportLayoutClass`，并结合 `homeColumnCount`、安全区非对称缺口与系统角落预留矩形适配折叠屏与平板：

| 布局分类 / 规则 | 判定条件 | 曲库列数 | 演奏页与导航特征 |
| --- | --- | :---: | --- |
| `compactPortrait` | `width < 560 && height >= width` | 1 列（宽直屏 / 折叠外屏满足 `width >= 450` 或 `width >= 420 && aspect >= 0.58` 时升为 **2 列**） | 双行控制栏（窄屏自动水平滚动兜底）、顶部 HUD 双行、安全区自动留白 |
| `compactLandscape` | `height < 520 && width > height` | 2 列（`width >= 600` 或 `fullBoundsWidth >= 640` 时升为 **3 列**） | 紧凑双行控制栏与低高度五线谱分屏（112–220 pt） |
| `squareExpanded` | `shortSide >= 520`（未达 `tabletRegular`） | 竖屏 2 列；横屏宽 ≥ 600 时 **3 列** | 折叠屏内屏展开布局，顶部额外呼吸留白避免贴边 |
| `tabletRegular` | `shortSide >= 560 && longSide >= 1050` | `width >= 980` 时 3 列；横屏 3 列 | 宽屏 `width >= 1180` 自动启用**单行控制台**（`ViewThatFits` 逐级降级防溢出）；最大内容宽度 1320 pt |

- **iPhone Duo 竖向工具栏与侧边安全区**：仅当 `interfaceIdiom == .phone && !isCompactHeight && layoutClass != .tabletRegular && safeAreaInsets.top < 28` 且左右安全区差值 `> 8 pt` 时启用竖向工具栏（`usesDuoVerticalToolbar`），普通手机横屏与 iPad 永不误触发；`duoCatalogViewport` 基于 `containerCornerInsets` 精确计算标题栏最小高度与侧边滚动裁剪边。
- **顶部呼吸留白**：当 `safeAreaInsets.top < 28` 时自动追加 `8–15 pt` 顶部额外间距，防止状态栏区域过浅导致标题贴顶。

---

## 九、源码目录概览（`ios/PianoVis/Sources/`）

| 模块目录 | 关键文件与职责 |
| --- | --- |
| `App/` | `PianoVisApp`、`AppViewModel`、`AdaptiveLayoutMetrics`、`AppLanguage`、`WebStrings`、`NativeStrings`、`StateStrings`、`MusicStrings`、`OrientationManager`、`Theme`、`HapticsManager` |
| `Audio/` | `AudioSessionManager`、`PianoAudioEngine`、`SolfegeVoiceEngine`、`MetronomeEngine`、`NowPlayingManager` |
| `Data/` | `SongDatabase`、`CatalogStore`、`CatalogOrdering`、`ScoreLoader`、`SongPreviewPack`、`ChordSymbolLookup`、`EnglishCatalogOpus`、`PianoDifficultyEstimator`、`LibraryManager`、`MidiFileParser`、`ImportedSongStore`、`ICloudSyncManager` |
| `Engine/` | `PlaybackEngine`、`LeadMelodyExtractor` |
| `Models/` | `PianoModels`、`MusicTheory`、`HandPositionShift`、`PlaylistQueue` |
| `Scene3D/` | `PianoStage3DView`、`PianoKeyboard3DNode`、`WaterfallNotes3DNode`、`GLBHandLoader`、`TranslucentHands3DNode`、`StageLabelRasterizer` |
| `Views/` | `HomeView`、`FavoritesView`、`ComposerSongsView`、`SongCardView`、`SongSearchField`、`LanguageMenu`、`VisualizerView`、`ControlBarView`、`PedalLyreView`、`SolfegeRibbonView`、`SheetMusicView`、`SongInfoSheet`、`PlaylistSheet`、`SettingsSheet`、`LibraryManagerSheet`、`DuoNavigationHelpers` |

---

## 十、自动化测试清单与构建命令

全部自动化测试全程静音隔离：进程启动时禁用硬件音频输出、不激活音频会话、不接管系统媒体中心，界面测试禁止延迟自动播放。

### 测试文件汇总（21 个单元测试 + 3 个 UI 测试）

- **单元测试（`ios/PianoVisTests/`，共 21 个文件）**：
  - 布局与本地化：`AdaptiveLayoutAndOrientationTests`、`AppLanguageTests`、`SongLocalizationTests`
  - 音频与并发安全：`BackgroundPlaybackTests`、`CallbackThreadSafetyTests`、`PedalAndRetriggerTests`、`PlaybackAndMusicTheoryTests`
  - 曲库、同步与解析：`CatalogOrderingTests`、`ICloudSyncManagerTests`、`LibraryManagerTests`、`MidiParserAndStoreTests`、`PianoDifficultyTests`、`PlaylistQueueTests`
  - 手部规划与移位：`HandPlannerTests`、`HandPositionShiftTests`、`HandReachTests`
  - 渲染、收藏与回归：`FavoritesAndComposerTests`、`SheetRasterizationTests`、`StageCameraAndTransitionTests`、`StageLabelRasterizationTests`、`VisualRegressionAuditTests`
- **UI 测试（`ios/PianoVisUITests/`，共 3 个文件）**：
  - `FavoritesNavigationTests`（收藏/详情/作曲家跳转验证）
  - `KeyboardScrollTests`（曲库与播放列表搜索框滚动收起键盘、保留已确认文字与点选验证）
  - `VisualRegressionUITests`（多形态截图与按钮可见/不越界审计）

### 常用脚本命令

```bash
# 1. 默认导出公有领域曲库（Schema V2 SQLite）及采样、手模至 NativeData/
node ios/scripts/export_native_resources.mjs

# 2. 按需导出完整库或增量扩展包（仅限授权或本地验证，不随默认上架包发布）
node ios/scripts/export_native_resources.mjs --edition=full --out=<output-dir>/pianovis-full.sqlite
node ios/scripts/export_native_resources.mjs --edition=expansion --out=<output-dir>/pianovis-expansion.sqlite

# 3. 校验 SQLite 导出、合并幂等性、索引与元数据摘要
node --test scripts/ios_library_sqlite.test.mjs

# 4. 生成常规工程 / 独立 UI 测试工程
python3 ios/scripts/generate_xcodeproj.py
python3 ios/scripts/generate_xcodeproj.py --ui-tests

# 5. 编译模拟器包 / 执行完整原生回归与页面切换检查
bash ios/scripts/build_simulator.sh --skip-export
bash ios/scripts/test_ios.sh --skip-export

# 6. 定向运行单个 XCTest 类（示例）
xcodebuild test -project ios/PianoVis.xcodeproj -scheme PianoVis \
  -destination 'platform=iOS Simulator,name=iPhone 16' \
  -only-testing:PianoVisTests/PlaylistQueueTests

# 7. 安装到已连接真机 / 生成 App Store 上传归档
bash ios/scripts/install_device.sh --skip-export --release
bash ios/scripts/archive_appstore.sh
```

- **App Store 元数据与核查**：[ios/appstore/APP_STORE_METADATA.md](../ios/appstore/APP_STORE_METADATA.md) · [ios/appstore/RELEASE_CHECKLIST.md](../ios/appstore/RELEASE_CHECKLIST.md)
- **隐私政策与技术支持**：[ios/appstore/privacy-policy.html](../ios/appstore/privacy-policy.html) · [ios/appstore/support.html](../ios/appstore/support.html)
- **回归测试策略**：[REGRESSION_TESTING_STRATEGY.md](REGRESSION_TESTING_STRATEGY.md)
- **开源协议**：基于 [MIT License](../LICENSE) 开源；曲谱与音频采样归属详见 [SCORE_SOURCES.md](SCORE_SOURCES.md)。
