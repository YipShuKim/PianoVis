# PianoVis iOS 应用介绍与使用文档

PianoVis iOS 应用面向 **iPhone、iPhone Duo 与 iPad**（iOS 16.0+），基于 **SwiftUI + SceneKit / Metal + AVAudioEngine** 构建。默认安装包内置 **986 首公有领域**分级钢琴曲目（启蒙 58 / 练习曲 481 / 古典 447）、30 个 Salamander 三角钢琴采样、半透明水晶双手模型与 SolfeSinger 谐波人声音色库，飞行模式下即可完整弹奏与练琴；启动与日常练琴期间零网络请求、无账号、无广告、无追踪。用户亦可通过「曲库管理」主动导入本地 MIDI 或外部 SQLite 曲库包，并可随时一键恢复内置公有领域曲库。

> 返回项目主页：[README.md](../README.md) · 上架元数据：[ios/appstore/APP_STORE_METADATA.md](../ios/appstore/APP_STORE_METADATA.md) · 发布核查：[ios/appstore/RELEASE_CHECKLIST.md](../ios/appstore/RELEASE_CHECKLIST.md)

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

## 二、核心功能与亮点

- **88 键 3D 三角钢琴与多点触控**：基于 SceneKit 与 Metal 渲染，呈现乌木漆面琴身、酒红色琴呢、香槟金铭牌与随延音踏板升起的黄铜制音栏；校准 ACES Filmic 色调与深浅双主题影棚光照（暗黑 `#090c14` / 白昼 `#e6eaf2`），支持「经典 / 演奏者 / 电影」三组机位切换与多指滑奏弹琴。
- **半透明水晶双手与自然指法**：内置纯 Swift glTF 2.0 解析器加载双手关节模型（`left.glb` / `right.glb`），配合菲涅尔水晶玻璃材质与实时运动学求解，左右手分色呈现 1–5 指按压、手腕过渡与跨手避让，不遮挡琴键音名。
- **瀑布流与 GPU 瓦片缓存五线谱**：一键切换 3D 落下瀑布流与上谱下琴同步分屏的五线谱大谱表。五线谱按 8 拍切分静态瓦片并后台预热，配合 `CADisplayLink` 高刷平滑平移（启用 `CADisableMinimumFrameDurationOnPhone = true`），支持点击或拖动任意小节跳转，并标注指法、唱名、音名、简谱与力度记号。
- **64 复音钢琴引擎与共振峰唱名跟唱**：基于 `AVAudioEngine` / `AVAudioSourceNode` 实时合成 30 个 Salamander Grand Piano 采样与音乐厅混响，内置木鱼强弱拍节拍器与三踏板架；SolfeSinger 谐波人声音色库仅跟唱主旋律单音，支持「固定调 / 首调」切换与独立音量调节。切至后台时自动挂起音频引擎并在返回前台后恢复。
- **986 首公有领域分级曲库与动态分类**：默认打包 **986 首**经校验的公有领域乐谱（**启蒙 58 / 练习曲 481 / 古典 447**），首页分类胶囊自动仅展示数量大于零的分类；当用户导入包含更多分类的外部曲库包后，其余分类胶囊与来源致谢列表自动动态呈现。每首配备钢琴卷帘封面预览、1–10 级难度分级、热度加本地播放次数加权排序、调号筛选与搜索。
- **外部曲库导入、导出与一键恢复**：点击首页顶栏「曲库」或「设置 → 曲库管理」即可管理当前曲库状态、已安装包记录与来源明细，支持本地 `.sqlite` 文件导入（兼容 `.pvlib` / `.db` 后缀）、用户手动填写或确认的链接与清单 JSON 下载导入（支持 `pianovis://` 唤起二次确认，不自动下载）、`自动识别 / 合并去重 / 整库替换` 三种模式、单首 `.mid` / `.midi` 导入、**导出当前曲库（`.sqlite`）**，以及随时一键恢复内置 986 首曲库（完整保留界面设置、播放计数与本地导入 MIDI）。
- **iCloud 云同步与隐私友好**：无登录、无统计追踪、无广告；界面语言、主题、练习偏好与本地播放计数在应用沙盒 `UserDefaults` 中保存，登录 iCloud 后通过键值存储自动跨设备同步；已导入曲库与 MIDI 包同步于容器私有 `SyncData/` 目录（不对「文件」App 暴露内部文件），公开目录 `文件 → iCloud 云盘 → PianoVis` 仅用于拖入文件导入并在同步后自动收纳去重，不重复占用云盘空间。

---

## 三、多设备与折叠屏人体工学适配

| 设备形态 | 视口与显示特征 | 曲库网格 | 演奏界面与操作优化 |
| --- | --- | :---: | --- |
| **iPhone 竖屏** | 灵动岛与底部安全区自动避让 | 单列 | 双层紧凑底栏、一键横竖屏切换与方向锁定 |
| **iPhone 横屏** | 全宽 88 键视野 | 三列 | 单行控制栏、波形进度条贴合底部并避让安全区 |
| **iPhone Duo 外屏（折叠）** | `466×678pt` @3x（`1398×2034`） | **双列** | 曲目封面和弦文本按可用宽度自动截断防重叠，避免遮挡摘录时长区间 |
| **iPhone Duo 内屏（展开横屏）** | `951×669pt` @3x（`2853×2007`，`460 PPI`），右侧系统状态栏宽 `84pt` | **三列** | 贴合右侧状态栏对称留白；交互控制区置上、细波形进度条置下避让底部横条；左上角返回键按 `460 PPI`（`6.04 pt/mm`）放大至 `44×40pt` 视觉胶囊 / `44×44pt` 触控热区（`7.3×7.3mm`） |
| **iPad 大屏** | 宽阔大屏与分屏工作区 | 三列 | 多小节五线谱大谱表与 3D 钢琴双手同步显示，支持日夜双主题 |

> [!TIP]
> 在 iPhone Duo 内屏展开横屏下，播放/暂停与模式按钮均位于进度波形条上方，高频触控区远离屏幕底部横条；低频拖拽的波形进度条下沉置于最底部并保留安全距离，兼顾纵向舞台视野与防误触。

---

## 四、手势与演奏控制

| 操作区域 | 手势 | 功能说明 |
| --- | --- | --- |
| 3D 舞台空白区 | 单指拖动 | 360° 自由旋转视角 |
| 3D 舞台空白区 | 双指捏合 / 拖动 | 缩放与平移视角 |
| 底部机位按钮 | 点击「经典 / 演奏者 / 电影」 | 切换机位并一键复位当前角度 |
| 3D 琴键 | 单指点按 / 多指按压 / 滑动 | 自由弹奏、多音和弦与滑奏 |
| 五线谱大谱表 | 点击或左右拖动 | 即时定位并跳转至目标小节 |
| 底部波形进度条 | 横向拖拽 | 快速定位全曲任意拍位 |
| 三踏板架 | 点按 / 按住 | 控制弱音、选择与延音踏板联动 |

---

## 五、Schema V2 单库打包、导入与恢复流程

所有曲谱、封面预览、音频采样与三维手模均在构建前通过 `ios/scripts/export_native_resources.mjs` 导出至 `ios/PianoVis/Resources/NativeData/`（该生成目录已在 `.gitignore` 中排除，不纳入 Git 仓库）：

- **`pianovis.sqlite`（Schema V2）**：单一 SQLite 数据库，默认 `--edition=public-domain` 导出 **986 首**公有领域曲目（启蒙 58 / 练习曲 481 / 古典 447）。结构包含曲库元信息、已安装包记录、来源归属明细、曲目目录、封面预览波形二进制数据、`deflate-raw` 压缩乐谱正文与 **10 个显式索引**；同时支持 `--edition=full`（完整曲库）与 `--edition=expansion`（增量扩展包）导出供授权或本地验证使用。
- **`audio/`（`2.3 MB`）**：30 个 Salamander Grand Piano MP3 采样与 SolfeSinger 谐波人声音色库 `voice-bank.json`。
- **`models/`（`188 KB`）**：`left.glb` 与 `right.glb` 三维水晶双手模型。

### 外部曲库导入与恢复工作流

1. **打开曲库管理**：点击首页顶栏「曲库」按钮，或在演奏页「设置 → 曲库管理」中点击「管理 / 导入外部曲库」。
2. **查看当前状态**：核对当前版本标签（`内置公有领域` / `外部扩展曲库`）、总曲目数、分类统计、库文件体积与已安装包列表；「设置 → 开源与致谢」同步读取当前活动曲库的来源归属明细与总数。
3. **选择导入方式与模式**：
   - **本地文件导入**：支持 `.sqlite`、`.pvlib`（自定义导出类型 `com.ypw.pianovis.library`）与 `.db` 文件。
   - **链接下载导入**：在输入框粘贴或填写 SQLite 曲库包或清单 JSON 链接，点击「下载并导入」后实时展示下载进度与取消按钮。
   - **外部链接唤起**：应用注册 `pianovis://` 地址方案（`com.ypw.pianovis.import`）；唤起后不会自动下载，而是在卡片中展示目标主机与完整路径，须用户点击「确认下载并导入」才会发起请求。
   - **导入模式**：默认「自动识别」（完整包替换、扩展包合并），亦可手动指定「合并去重」（按曲目编号与内容摘要自动去重）或「整库替换」。
4. **单首 MIDI 导入**：点击「选择本地 MIDI 文件」打开 `.mid` / `.midi`，导入曲目独立保存于本机。
5. **恢复内置曲库**：仅当处于外部扩展曲库状态时，页面底部展示红框按钮「恢复内置公有领域曲库」；二次确认后清除外部曲库并切回内置 986 首公有领域曲库，保留界面偏好、播放计数与本地导入 MIDI，并将重置状态同步至同一 Apple ID 的其他设备。
6. **iCloud 换机与跨设备自动同步**：接入 `iCloud.com.ypw.pianovis`（`CloudDocuments`）与 `NSUbiquitousKeyValueStore`。在「文件 → iCloud 云盘 → PianoVis」可见同步目录，支持直接拖入 `.mid` / `.midi` / `.sqlite` / `.pvlib` 自动入库；运行时 SQLite 始终只读打开本机副本并通过 `NSFileCoordinator` 复制快照，杜绝多端锁库损坏。外部曲库上传成功后自动标记本机缓存不重复参与整机备份，关闭 iCloud 或未登录时保持整机备份兜底。

```mermaid
flowchart TB
    subgraph Export["构建期资源导出（不入库）"]
        SRC["曲库 TS / public/scores / 音频 / 手模"] --> EXP["ios/scripts/export_native_resources.mjs"]
        EXP --> DB["pianovis.sqlite (Schema V2 · 默认 PD 986 首)"]
        EXP --> AUD["audio/ (2.3 MB)"]
        EXP --> MOD["models/ (188 KB)"]
    end

    subgraph App["iOS 应用分层"]
        APP["App<br/>自适应布局 · 方向锁定 · 状态管理 · 主题"]
        DATA["Data & Models<br/>Schema V2 SQLite · 外部曲库导入与恢复 · 乐理"]
        ENG["Engine & Audio<br/>64 复音采样 · 主旋律提取 · 唱名合成 · 节拍器"]
        SCN["Scene3D<br/>88 键琴台 · 瀑布流 · glTF 手模与水晶双手"]
        UI["Views<br/>首页曲库 · 曲库管理 · 五线谱瓦片 · 设置致谢"]
    end

    DB --> DATA
    AUD --> ENG
    MOD --> SCN
    DATA --> ENG
    DATA --> UI
    ENG --> UI
    SCN --> UI
    APP --> UI
```

### 源码目录一览（`ios/PianoVis/Sources/`）

| 模块目录 | 主要文件与职责 |
| --- | --- |
| `App/` | `PianoVisApp`（含 URL 唤起分发）、`AppViewModel`、`AdaptiveLayoutMetrics`、`OrientationManager`、`Theme`、`HapticsManager` |
| `Audio/` | `AudioSessionManager`、`PianoAudioEngine`、`SolfegeVoiceEngine`、`MetronomeEngine` |
| `Data/` | `SongDatabase`、`CatalogStore`、`ScoreLoader`、`SongPreviewPack`、`ChordSymbolLookup` 及外部曲库管理存储 |
| `Engine/` | `PlaybackEngine`、`LeadMelodyExtractor` |
| `Models/` | `PianoModels`、`MusicTheory` 及曲库元信息模型 |
| `Scene3D/` | `PianoStage3DView`、`PianoKeyboard3DNode`、`WaterfallNotes3DNode`、`GLBHandLoader`、`TranslucentHands3DNode` |
| `Views/` | `HomeView`、`LibraryManagerSheet`、`SongCardView`、`VisualizerView`、`ControlBarView`、`SheetMusicView`、`PedalLyreView`、`SolfegeRibbonView`、`SettingsSheet`、`SongInfoSheet` |

---

## 六、本地构建、真机安装与上架参考

```bash
# 1. 默认导出公有领域曲库（986 首，Schema V2 SQLite）及采样、手模至 NativeData/
node ios/scripts/export_native_resources.mjs

# 2. 按需导出完整库或增量扩展包（仅限授权或本地验证，不随上架包发布）
node ios/scripts/export_native_resources.mjs --edition=full --out=<output-dir>/pianovis-full.sqlite
node ios/scripts/export_native_resources.mjs --edition=expansion --out=<output-dir>/pianovis-expansion.sqlite

# 3. 编译 iOS 模拟器包（已导出资源时可加 --skip-export 跳过导出）
bash ios/scripts/build_simulator.sh
bash ios/scripts/build_simulator.sh --skip-export

# 4. 覆盖安装到已连接真机（默认 Debug，传 --release 构建发布包）
bash ios/scripts/install_device.sh --skip-export --release

# 5. 生成 App Store 上传归档
bash ios/scripts/archive_appstore.sh
```

- **App Store 元数据与审核说明**：[ios/appstore/APP_STORE_METADATA.md](../ios/appstore/APP_STORE_METADATA.md)
- **上架前核查清单**：[ios/appstore/RELEASE_CHECKLIST.md](../ios/appstore/RELEASE_CHECKLIST.md)
- **隐私政策与技术支持模板**：[ios/appstore/privacy-policy.html](../ios/appstore/privacy-policy.html)、[ios/appstore/support.html](../ios/appstore/support.html)
- **开源协议**：本项目基于 [MIT License](../LICENSE) 开源；曲谱与音频采样归属详见 [docs/SCORE_SOURCES.md](SCORE_SOURCES.md)。
