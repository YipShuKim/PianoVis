# PianoVis 多端 100% 行为对齐工程规范（iOS / Android / HarmonyOS）

本文档定义 **Android（`android/`）** 与 **HarmonyOS NEXT（`harmony/`）** 原生客户端相对 **iOS（`ios/`）** 参考实现达成 **100% 功能、视觉、数据、音频、合规与测试行为对齐** 的强制工程契约。

> 相关文档：[IOS_APP.md](IOS_APP.md) · [MULTI_INSTRUMENT_ARCHITECTURE.md](MULTI_INSTRUMENT_ARCHITECTURE.md) · [REGRESSION_TESTING_STRATEGY.md](REGRESSION_TESTING_STRATEGY.md) · [SCORE_INGESTION_GUIDE.md](SCORE_INGESTION_GUIDE.md)

---

## 一、三端架构与技术栈映射

| 能力层 | iOS 参考实现（`ios/`） | Android 目标实现（`android/`） | HarmonyOS NEXT 目标实现（`harmony/`） |
| --- | --- | --- | --- |
| 界面与导航 | SwiftUI + `NavigationStack` | Kotlin + Jetpack Compose + Material3 | ArkTS（ArkUI）+ 自定义导航容器 |
| 主题与设计令牌 | `Theme.swift`（暗/浅色票） | Compose `ColorScheme` / Theme 对象（逐值对齐） | `Theme.ets`（逐值对齐） |
| 自适应布局 | `AdaptiveLayoutMetrics.swift` | WindowSizeClass / `AdaptiveLayoutMetrics.kt` | `display` 折叠态 + `AdaptiveLayoutMetrics.ets` |
| SQLite 数据层 | 系统 `SQLite3` C API | `android.database.sqlite.SQLiteDatabase` | `@kit.ArkData` RDB / SQLite NDK |
| `deflate-raw` 解压 | Apple `Compression` (`COMPRESSION_ZLIB`) | `java.util.zip.Inflater(true)` | C++ NDK `libz.so` (`inflateInit2(&s, -MAX_WBITS)`) 经 NAPI 暴露 |
| 3D 渲染舞台 | SceneKit + Metal | OpenGL ES 3.0（`GLSurfaceView` / `TextureView` + EGL） | `XComponent` + C++ NDK `libEGL.so` + `libGLESv3.so` |
| 音频解码与采样 | `AVAudioEngine` + `AVAudioSourceNode` + `AVAudioUnitReverb` | `MediaCodec` / `MediaExtractor` 离线解码至 PCM + `AudioTrack` 低延迟流（或 Oboe/AAudio）+ C++/Kotlin 混音与混响 | C++ NDK `libohaudio.so` (`OH_AudioRenderer`) + 预解码 PCM + 实时混音与混响 |
| 后台与锁屏控制 | `AVAudioSession` + `MPNowPlayingInfoCenter` + `MPRemoteCommandCenter` | Foreground Service (`mediaPlayback`) + `MediaSessionCompat` / Notification | `KEEP_BACKGROUND_RUNNING` + `backgroundModes: ["audioPlayback"]` + `AVSession` |
| 五线谱绘制 | CoreGraphics / CoreText 静态瓦片缓存 | Android `Canvas` + 瓦片 `Bitmap` 预热缓存 | ArkUI `Canvas` / `OffscreenCanvas` 瓦片预热缓存 |
| 文件关联与导入 | `CFBundleDocumentTypes` + `UTExportedTypeDeclarations`（`.pianodb`） | `intent-filter` + SAF (`ACTION_OPEN_DOCUMENT` / `CREATE_DOCUMENT`) | `module.json5` skills/UTD + `picker.DocumentViewPicker` |
| 持久化偏好 | `UserDefaults` + iCloud KVS（可选） | `SharedPreferences` / DataStore（纯本地） | `Preferences`（纯本地） |

> [!IMPORTANT]
> C++ NDK 与 Native 层必须保持模块化插件结构（解压桥接、实时音频引擎、3D 渲染舞台解耦注册），禁止单文件堆叠或破坏无锁音频线程边界。

---

## 二、功能与行为对齐清单

| 领域 | 强制对齐契约 | iOS 基准 | Android 要求 | HarmonyOS 要求 |
| --- | --- | :---: | :---: | :---: |
| **SQLite 数据层** | 只读打开活动 `pianovis.sqlite` Schema V2；校验魔数、`quick_check`、8 张表、行数一致、`scores.payload` 为 `deflate-raw` 且解压后精确等于 `raw_size`；支持外部 `.pianodb`/`.sqlite`/`.db` 自动识别/合并去重/整库替换/导出（`DELETE` 日志模式）/一键恢复内置库 | 已实现 | 必选 100% | 必选 100% |
| **曲库元数据与预览** | 从 `previews.notes_blob`（每音 4 字节列式编码）与 `chords_json` 解码封面钢琴卷帘预览；`meta.content_digest` 含 `<id>:<content_hash>:<sha256(json_payload)>` | 已实现 | 必选 100% | 必选 100% |
| **MIDI 解析与导入** | 解析 SMF Format 0 / 1 / 2，处理 VLQ、running status、速度/拍号/调号元事件、延音踏板 CC64、排除打击乐通道 9、将音高折合至 A0–C8（21–108）；支持 Krumhansl-Schmuckler 调性估计与本地存储增删 | 已实现 | 必选 100% | 必选 100% |
| **乐理与和弦识别** | 88 键几何坐标、调号升降号映射、音名/唱名（固定调/首调）/简谱转换、和弦名称查表（`ChordSymbolLookup`） | 已实现 | 必选 100% | 必选 100% |
| **主旋律提取** | 与 `LeadMelodyExtractor` 一致的主旋律单音筛选与滚奏聚类规则，过滤伴奏声部，供唱名带与人声跟唱共用 | 已实现 | 必选 100% | 必选 100% |
| **手部规划与踏板放松** | 复现 `HandPlanner`：指法分配、双手交接、1–5 指不交叉伸展窗口、同键重击抬指、`HandPositionShift` 换把与跨手判定、`pedalRelaxed` 延音踏板接管后自然收手放松与大跳提前移位 | 已实现 | 必选 100% | 必选 100% |
| **难度评估** | 复现 `PianoDifficultyEstimator` 分手音群合并窗口（`0.04` 拍）、变音率与 1–10 级定级权重，与 Web/iOS 完全一致 | 已实现 | 必选 100% | 必选 100% |
| **曲库排序与筛选** | 复现 `CatalogOrdering`：点击量加权 `min(120, round(18·log2(n+1)+4n))` 与播放时长加权 `min(18, round(2.5·log2(s+1)+min(s,180)·0.03))`；支持分类（仅展示数量 > 0）、作曲家/歌手筛选、难度、调号、7 种排序、5 种分组、150 ms 搜索防抖与跨分类搜索回退 | 已实现 | 必选 100% | 必选 100% |
| **播放队列** | 复现 `PlaylistQueue`：列表循环（`list-loop`）、单曲循环（`single-loop`）、随机播放（`shuffle`，Fisher-Yates 将当前曲锚定在索引 0）与重新洗牌，保存队列来源上下文与位置 | 已实现 | 必选 100% | 必选 100% |
| **钢琴音频引擎** | 64 复音、30 个 Salamander MP3 采样渐进加载（中音区优先）、5 泛音合成兜底、立体声声像与力度滤波、乐谱踏板 + 手动延音踏板分层合并、音乐厅混响；音频回调零锁零堆分配 | 已实现 | 必选 100% | 必选 100% |
| **唱名跟唱引擎** | 读取 `audio/solfege/voice-bank.json` 实时合成 7 唱名（`do–si`）谐波与 8 带擦音共振峰（预热期使用内置共振峰兜底），仅演唱主旋律单音，支持 `off` / `fixed` / `movable` 与独立音量 | 已实现 | 必选 100% | 必选 100% |
| **木鱼节拍器** | 离线预合成强/弱拍木鱼瞬态波形，随拍号变化与弱起小节精准触发 | 已实现 | 必选 100% | 必选 100% |
| **后台播放与媒体控制** | 退后台暂停 3D 与五线谱刷新、保持音频平滑播放；系统锁屏/控制中心显示标题、作曲家、时长、进度与队列位置，响应播放/暂停/上曲/下曲/拖动；正确处理中断、耳机拔出与自动续播 | 已实现 | 必选 100% | 必选 100% |
| **3D 舞台与琴键** | 88 键桌面琴体（**无琴腿、无底部 3D 踏板架**）、流线侧颊、黄铜制音栏与 9 支架随延音踏板升降、`PIANOVIS` 香槟金铭牌、深浅双主题影棚背景（暗 `#090c14` / 浅 `#e6eaf2`）与倒角玻璃瀑布流 | 已实现 | 必选 100% | 必选 100% |
| **GLB 水晶双手** | 解析 `models/hands/{left,right}.glb`（25 骨骼），菲涅尔半透明水晶材质，左右手分色（右暖琥珀 / 左冷青蓝），三段解析手指 IK 与碰撞避让 | 已实现 | 必选 100% | 必选 100% |
| **3D 机位与手势** | 3 组预设（`classic` / `performer` / `cinematic`，38° vFov）；单指拖空白 360° 自由旋转、双指缩放与平移、双击复位、点按琴键与多指滑奏（第二指落下立即转入双指手势并释放琴键） | 已实现 | 必选 100% | 必选 100% |
| **五线谱大谱表** | 按 8 拍切分静态瓦片预热滚动；延音线/跨小节连音/二度交错/滚奏对齐；指法/唱名/音名/简谱/隐藏切换；换把圆环与跨手圆点标注；点击或拖动小节跳转；**支持深浅主题自动对比度配色**（见第四节） | 羊皮纸基准（浅色） | 必选双色 | 必选双色 |
| **8 语种国际化** | 完整支持 `zh-Hans`、`zh-Hant`、`en`、`ja`、`ko`、`fr`、`de`、`es` 区域中性 BCP 47 代码，界面字符串与 `song_i18n` 同步切换，零硬编码英文残留、零乱码或溢出 | 已实现 | 必选 100% | 必选 100% |
| **全页面与交互** | 首页（收藏/导入/筛选/排序/分组/搜索）、收藏页（搜索/作曲家）、作曲家曲目页（不中断播放切曲）、演奏页（HUD/唱名带/力度条/复位视角/控制台/A–B 循环/爱心/三踏板）、曲目详情抽屉、播放列表抽屉、设置抽屉（三预设/恢复默认/致谢）、曲库管理抽屉（MIDI/曲库包导入导出与恢复） | 已实现 | 必选 100% | 必选 100% |

---

## 三、多形态自适应布局矩阵（精确数值断点）

所有移动端必须实现统一五态视口分类模型（并支持折叠屏开合与旋屏时无重建状态丢失、实时刷新布局）。注：iOS 端在 `ViewportLayoutClass` 中使用 4 个枚举值，其中 `widePhonePortrait` 对应 `compactPortrait` 叠加 `homeColumnCount == 2`。

| 视口形态分类 | 精确判定条件（逻辑 pt / dp / vp） | 典型设备示例 | 曲库网格列数 | 控制台与五线谱布局 |
| --- | --- | --- | :---: | --- |
| **`compactPortrait`** | `width < 560 && height >= width` 且不满足 `widePhonePortrait`（即 `aspect < 0.58 && width < 450`） | 常规直屏手机竖屏 | **1 列** | 双行居中控制栏（最窄屏支持水平滑动兜底）；顶栏双行；五线谱分屏高度约 `43%`（210–350） |
| **`widePhonePortrait`** | `height >= width` 且 `(width >= 420 && aspect >= 0.58) || width >= 450` | 宽直屏、16:10 比例机型（如 Pura X 竖屏）、折叠外屏 | **2 列**（紧凑卡片） | 双行居中控制栏；封面与和弦标签按宽度截断防重叠，避免遮挡摘录时长 |
| **`compactLandscape`** | `height < 520 && width > height` | 手机横屏 | **2 列**（`width >= 600` 时升为 **3 列**） | **双行居中控制栏**（强制 8 语种零溢出、零截断）；五线谱分屏高度约 `44%`（112–220）；窄于 680 叠加元素分行避让 |
| **`squareExpanded`** | `shortSide >= 520 && longSide < 1050`（未命中 `compactLandscape`） | 双折屏内屏展开近正方形 | **2–3 列**（横屏 `width >= 600` 为 3 列） | 避让折痕/铰链区（hinge/crease）；**支持悬停/半折 tabletop 分屏**（上半屏五线谱或瀑布流、下半屏琴键与控制栏）；五线谱分屏约 `45%`（220–370） |
| **`tabletRegular`** | `shortSide >= 560 && longSide >= 1050` | 平板、三折屏全展开 | **3–4 列**（`width >= 980` 为 3 列，超宽 `>= 1280` 可升 4 列；最大内容宽 1320） | `width >= 1180` 启用**单行宽控制台**（否则退回居中双行）；五线谱分屏约 `46%`（250–396） |

### 安全区、挖孔、摄像头岛与折痕避让规则

- **全屏铺底 + 内容避让**：背景渐变与 3D 舞台延伸至屏幕边缘；交互控件、标题、控制栏与搜索框严格置于安全区内。
- **顶部呼吸留白**：当顶部安全区 `< 28`（折叠内屏、无刘海横屏或摄像头岛未撑开场景）时，必须额外追加顶部内边距（`< 12` 时：内屏横屏 `+10`、手机横屏 `+12`、其余 `+15`；`12–27` 时：横屏 `+8`、其余 `+12`），严禁顶栏贴边 `0`。
- **非对称侧边挖孔 / 状态栏**：左右安全区差值 `> 8` 时按较大侧单独预留；iOS 手机竖向工具栏仅在非平板、非低高度横屏且 `topInset < 28` 时启用。
- **Android 挖孔与折叠折痕**：监听 `WindowInsets`（`displayCutout` + `systemBars` + `ime`）与 Jetpack `WindowInfoTracker`（`FoldingFeature` 的 `occlusionType`、`state == HALF_OPENED`、`orientation`），折痕区不得摆放可点击主按钮或五线谱主音符行。
- **HarmonyOS 避让与悬停态**：监听 `window.getWindowAvoidArea`（系统栏 + 挖孔 + 键盘）、`display.getFoldStatus()` 与 `display.getCurrentFoldCreaseRegion()`，确保横竖屏、外屏/展开/悬停三态实时重排且零遮挡。
- **底部手势条避让**：高频触控按钮（播放/暂停/模式/踏板）位于波形进度条上方；低频拖拽的波形进度条置于底缘安全区上方（手势条存在时底部留白 `18–22`）。
- **键盘隔离**：曲库、收藏、作曲家与播放列表页启用底部键盘安全区隔离，滚动列表或单曲目首次上滑时立即收起软键盘并完整保留已确认输入文字。

---

## 四、色彩令牌与深浅五线谱对比度规范

### 应用主题令牌（对齐 `Theme.swift`）

| 令牌 | 暗黑主题（Dark） | 日间主题（Light） |
| --- | --- | --- |
| `background` | `#080A0F` | `#F6F1E7` |
| `backgroundElevated` | `#121621` | `#FFFFFF` |
| `cardBackground` | `#10141F` | `#FFFDF8` |
| `textPrimary` | `#F6F2E9` | `#1B1813` |
| `textSecondary` | `#D5CFC3` | `#4A4338` |
| `textMuted` | `#8F98A8` | `#665D50` |
| `gold` / `goldBright` | `#D4AF5A` / `#F5C85B` | `#805813` / `#714905` |
| `rightHand` / `leftHand` | `#F59E0B` / `#38BDF8` | `#D97706` / `#0284C7` |
| `emerald` / `rose` | `#34D399` / `#FB7185` | `#006447` / `#B9133B` |
| 3D 舞台背景 | `#090C14` | `#E6EAF2` |

### 五线谱深浅双色自动对比度规范

- **浅色谱面（当前 iOS 默认基准）**：底色 `#FAF7F0`（暖羊皮纸）、主墨色 `#1C1D22`、次级墨色 `#5A5D68`、五线谱线中等暖灰、换把标记 `#0D9488` 空心圆、跨手标记 `#9333EA` 实心圆、边框 `#D4AF5A`（约 34% 不透明度）。
- **深色谱面（Android / HarmonyOS 必选，并作为跨端深浅自动对比度统一标准）**：跟随暗黑主题自动切换为深墨底色 `#11151E`–`#141822`、主墨色与符头 `#F2ECE0`、次级文字 `#B4BAC7`、五线谱线 `#3A4150`、当前激活音符使用高对比左右手高亮色（右 `#FBBF24` / 左 `#38BDF8`）、换把标记 `#2DD4BF`、跨手标记 `#C084FC`。
- **对比度底线**：谱面符头、音名、指法徽章、唱名与底纸之间亮度对比度必须 `>= 4.5:1`，禁止深底黑字或浅底白字。当前 iOS 版本仍固定以浅色羊皮纸渲染大谱表；若后续统一启用深色谱面，须同步补齐 iOS 深色谱面单元测试与前后对比截图。

---

## 五、共享 `NativeData/` 资源布局与二进制数据格式

三端复用同一套构建期导出脚本（`ios/scripts/export_native_resources.mjs`）生成的数据资源包（**禁止提交至 Git 仓库**）：

```text
NativeData/                          # iOS Bundle / Android assets/NativeData / HarmonyOS rawfile/NativeData
├── pianovis.sqlite                  # Schema V2（默认 --edition=public-domain）
├── models/
│   └── hands/
│       ├── left.glb                 # 25 骨骼左手模型（~92 KB）
│       └── right.glb                # 25 骨骼右手模型（~92 KB）
└── audio/
    ├── solfege/
    │   └── voice-bank.json          # SolfeSinger 谐波/擦音音色库（~97 KB）
    └── salamander/
        └── *.mp3                    # 30 个 Salamander 三角钢琴采样（~2.0 MB）
```

### `pianovis.sqlite` Schema V2 核心约束

- `meta` 必备键：`schema_version` (`2`)、`format` (`pianovis-library`)、`edition` (`public-domain` / `full` / `expansion`)、`pack_id`、`pack_name_zh`、`pack_name_en`、`library_version`、`compression` (`deflate-raw`)、`song_count`、`score_count`、`preview_count`、`content_digest`、`i18n_locales` (`zh-Hans,zh-Hant,en,ja,ko,fr,de,es`)、`i18n_row_count`、`built_at`。
- 8 张表与 11 个显式索引详见 [IOS_APP.md](IOS_APP.md)。
- `scores.payload`：标准 RFC 1951 原始 deflate（无 zlib 头尾、无 gzip 头尾），解压后长度必须严格等于 `scores.raw_size`。
- `previews.notes_blob`：列式布局，长度严格等于 `note_count * 4` 字节（依次为 4 个长度为 `note_count` 的字节列）：
  1. `col0[i]`：`xDelta` 低 8 位（相对前一音符在 `0..4095` 归一化横轴上的增量）；
  2. `col1[i]`：位域标志 — bits `0..3` 为 `xDelta` 高 4 位，bit `4` (`0x10`) 为右手标志（1=右 / 0=左），bit `5` (`0x20`) 为主旋律标志，bits `6..7` 为力度等级（0–3）；
  3. `col2[i]`：音符宽度归一化平方根 `round(sqrt(widthNorm) * 255)`，还原时取 `(col2 / 255.0)^2`；
  4. `col3[i]`：MIDI 音高（`0..127`）。
- `previews.chords_json`：JSON 二维数组 `[[xByte, "Cmaj7"], ...]`，其中 `xByte` 为 `0..255` 归一化位置，最多 8 个和弦标注。
- **8 语种同步契约**：`zh-Hans` 与 `en` 源自 `songs.json_payload`；其余 6 语种（`zh-Hant`、`ja`、`ko`、`fr`、`de`、`es`）统一从 `song_i18n` 读取，界面翻译包直接与 Web 端及 iOS 端同源导出（`rawfile/i18n/<lang>.json` 或 Android `res/raw` / `assets/i18n/<lang>.json`），禁止三端各自手工翻译产生分叉。

---

## 六、纯本地离线合规与仓库安全红线

1. **禁止申请联网权限**：
   - **iOS**：`ios/PianoVis/Sources/` 严禁出现 `URLSession`、`URLRequest`、`CFNetwork`、`WKWebView`、`Darwin.socket`；禁止注册自定义 URL Scheme（无 `CFBundleURLTypes` / `pianovis://`）。
   - **Android**：`AndroidManifest.xml` **严禁声明 `android.permission.INTERNET`** 与 `ACCESS_NETWORK_STATE`；不得引入依赖联网或广告/统计 SDK 的第三方库。
   - **HarmonyOS**：`module.json5` **严禁申请 `ohos.permission.INTERNET`**；仅声明后台音频必需的 `ohos.permission.KEEP_BACKGROUND_RUNNING` 与 `backgroundModes: ["audioPlayback"]`。
2. **文件关联**：三端均支持打开 `.pianodb`、`.sqlite`、`.db` 曲库包与 `.mid` / `.midi` 文件，且导入前执行完整性与格式校验，失败不得破坏当前活动曲库。
3. **默认内置版本**：公开发行包默认 `--edition=public-domain`，不得内置未授权版权曲目；商店描述与界面文案不写死精确曲目总数；不展示内部文件名 `SCORE_SOURCES.md`。
4. **严禁提交签名与敏感信息**：严禁向 Git 仓库提交 `.p12`、`.cer`、`.csr`、`.p7b`、`.jks`、`.keystore`、签名密码、本机绝对路径、构建产物（`build/`、`.gradle/`、`.hvigor/`、`oh_modules/`、`*.apk`、`*.aab`、`*.hap`、`NativeData/`），提交记录与文档中严禁写入自动生成工具名称或非本人共同作者署名。

---

## 七、静音自动化测试与视觉验收契约

所有平台自动化测试与截图回归必须遵守**全程静音**铁律，不得修改宿主机、模拟器或真机的音量、静音开关或系统偏好设置：

| 平台 | 启动静音参数 | 进程内静音与隔离要求 | 必跑验收项 |
| --- | --- | --- | --- |
| **iOS** | `PIANOVIS_UI_TEST=1` | `usesOfflineAudio` 自动阻断硬件输出、音频会话与媒体中心；禁止延迟自动播放 | 21 个单元测试 + 3 个 UI 测试；关键页面切换与多形态截图 |
| **Android** | 模拟器带 `-no-audio -no-window` | 测试 Intent/Flag `pianovisTestMuted=true` 禁止创建 `AudioTrack` 输出与接管 `MediaSession`；使用离线混音缓冲验证 DSP | Gradle 单元测试 + Instrumentation/Robolectric；**不创建或删除既有模拟器**；深浅谱面 + 多形态截图 + logcat 零崩溃（无 `FATAL EXCEPTION` / `ANR`） |
| **HarmonyOS** | 模拟器带 `-noWindow`（无界面） | Want 参数 `pianovisTestMuted=true` 禁止启动 `OH_AudioRenderer` 输出与接管 `AVSession` | Hvigor 无签名 HAP 构建 + 单元/自动化验证；**不创建或删除既有模拟器**；深浅谱面 + 多形态截图（含 16:10 宽竖屏、双折展开与悬停）+ hilog 零崩溃（无 `CPP_CRASH` / `JS_ERROR`） |

### 视觉验收覆盖清单

- 曲库首页：暗黑 + 日间主题、`compactPortrait`、`widePhonePortrait`（16:10）、`compactLandscape`、`squareExpanded`、`tabletRegular`。
- 演奏页瀑布流：88 键对齐无裁切、左右手分色、水晶双手无穿模/重叠、顶栏 HUD 与控制台在 **8 语种**下均无文字截断或按钮溢出。
- 演奏页五线谱分屏：**浅色羊皮纸与深色高对比双模式截图**、换把圆环与跨手圆点清晰可见、点击小节精准跳转。
- 弹窗与抽屉：曲目详情、播放列表、设置（含三预设与致谢）、曲库管理在竖屏/横屏/折叠屏均正常滚动、安全区留白对称。
- 稳定性检查：反复进出演奏页无内存泄漏、无 3D 上下文丢失黑屏、无崩溃日志。
