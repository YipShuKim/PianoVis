# PianoVis iOS 应用介绍与使用文档

PianoVis iOS 应用面向 **iPhone、iPhone Duo 与 iPad**（iOS 16.0+），基于 **SwiftUI + SceneKit / Metal + AVAudioEngine** 构建。应用将全部 **1,579 首**分级钢琴曲目、30 个 Salamander 三角钢琴采样、半透明水晶双手模型与 SolfeSinger 谐波人声音色库打包进安装包，支持飞行模式下完整弹奏与练琴，零运行时网络请求、零账号体系、零广告与零追踪。

> 返回项目主页：[README.md](../README.md) · 上架元数据：[ios/appstore/APP_STORE_METADATA.md](../ios/appstore/APP_STORE_METADATA.md) · 发布核查：[ios/appstore/RELEASE_CHECKLIST.md](../ios/appstore/RELEASE_CHECKLIST.md)

---

## 一、界面效果总览

### iPhone Duo 内屏展开横屏（88 键 3D 瀑布流）

![iPhone Duo 内屏展开横屏 3D 瀑布流](https://github.com/user-attachments/assets/1fecc199-6887-4676-bf87-059a89115f19)

| 五线谱大谱表与 3D 双手同步分屏 | 三列曲库首页（1,579 首） |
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
- **1,579 首分级曲库与多维筛选**：内置 5 首启蒙乐曲与 1,574 份乐谱（覆盖 **启蒙 115 / 练习曲 482 / 古典 447 / 现代 56 / 影视 108 / 流行 371**），每首配备钢琴卷帘封面预览、1–10 级难度分级、热度加本地播放次数加权排序、调号与分类筛选及拼音搜索。
- **隐私友好与零联网运行**：不链接 `WebKit`、`CFNetwork`、`Network` 等网络框架，无登录、无统计追踪、无广告；界面语言、主题、练习偏好与本地播放计数仅保存在设备 `UserDefaults` 中。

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

## 五、本地单库打包与代码架构

所有曲谱、封面预览、音频采样与三维手模均在构建前通过 `ios/scripts/export_native_resources.mjs` 导出至 `ios/PianoVis/Resources/NativeData/`（该生成目录已在 `.gitignore` 中排除，不纳入 Git 仓库）：

- **`pianovis.sqlite`（`25.3 MB`）**：单一只读 SQLite 数据库，汇总全部 `1,579` 首曲目元数据、封面预览波形二进制包（`song_previews_v1`）与 `deflate-raw` 压缩乐谱正文（`193.12 MB` 原始 JSON 压缩至 `16.19 MB`，压缩率 `91.6%`）。
- **`audio/`（`2.3 MB`）**：30 个 Salamander Grand Piano MP3 采样与 SolfeSinger 谐波人声音色库 `voice-bank.json`。
- **`models/`（`188 KB`）**：`left.glb` 与 `right.glb` 三维水晶双手模型。

```mermaid
flowchart TB
    subgraph Export["构建期资源导出（不入库）"]
        SRC["曲库 TS / public/scores / 音频 / 手模"] --> EXP["ios/scripts/export_native_resources.mjs"]
        EXP --> DB["pianovis.sqlite (25.3 MB)"]
        EXP --> AUD["audio/ (2.3 MB)"]
        EXP --> MOD["models/ (188 KB)"]
    end

    subgraph App["iOS 应用分层（33 个 Swift 源文件）"]
        APP["App（6 个文件）<br/>自适应布局 · 方向锁定 · 状态管理 · 主题"]
        DATA["Data & Models（7 个文件）<br/>SQLite 读取 · 按需解压乐谱 · 乐理与和弦"]
        ENG["Engine & Audio（6 个文件）<br/>64 复音采样 · 主旋律提取 · 唱名合成 · 节拍器"]
        SCN["Scene3D（5 个文件）<br/>88 键琴台 · 瀑布流 · glTF 手模与水晶双手"]
        UI["Views（9 个文件）<br/>首页曲库 · 双列封面 · 五线谱瓦片 · 控制底栏"]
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

| 模块目录 | 文件数 | 主要职责 |
| --- | :---: | --- |
| `App/` | 6 | `PianoVisApp`、`AppViewModel`、`AdaptiveLayoutMetrics`、`OrientationManager`、`Theme`、`HapticsManager` |
| `Audio/` | 4 | `AudioSessionManager`、`PianoAudioEngine`、`SolfegeVoiceEngine`、`MetronomeEngine` |
| `Data/` | 5 | `SongDatabase`、`CatalogStore`、`ScoreLoader`、`SongPreviewPack`、`ChordSymbolLookup` |
| `Engine/` | 2 | `PlaybackEngine`、`LeadMelodyExtractor` |
| `Models/` | 2 | `PianoModels`、`MusicTheory` |
| `Scene3D/` | 5 | `PianoStage3DView`、`PianoKeyboard3DNode`、`WaterfallNotes3DNode`、`GLBHandLoader`、`TranslucentHands3DNode` |
| `Views/` | 9 | `HomeView`、`SongCardView`、`VisualizerView`、`ControlBarView`、`SheetMusicView`、`PedalLyreView`、`SolfegeRibbonView`、`SettingsSheet`、`SongInfoSheet` |

---

## 六、本地构建、真机安装与上架参考

```bash
# 1. 导出单文件 SQLite、采样与手模至 NativeData/
node ios/scripts/export_native_resources.mjs

# 2. 编译 iOS 模拟器包（已导出资源时可加 --skip-export 跳过导出）
bash ios/scripts/build_simulator.sh
bash ios/scripts/build_simulator.sh --skip-export

# 3. 覆盖安装到已连接真机（默认 Debug，传 --release 构建发布包）
bash ios/scripts/install_device.sh --skip-export --release

# 4. 生成 App Store 上传归档
bash ios/scripts/archive_appstore.sh
```

- **App Store 元数据与审核说明**：[ios/appstore/APP_STORE_METADATA.md](../ios/appstore/APP_STORE_METADATA.md)
- **上架前核查清单**：[ios/appstore/RELEASE_CHECKLIST.md](../ios/appstore/RELEASE_CHECKLIST.md)
- **隐私政策与技术支持模板**：[ios/appstore/privacy-policy.html](../ios/appstore/privacy-policy.html)、[ios/appstore/support.html](../ios/appstore/support.html)
- **开源协议**：本项目基于 [MIT License](../LICENSE) 开源；曲谱与音频采样归属详见 [docs/SCORE_SOURCES.md](SCORE_SOURCES.md)。
