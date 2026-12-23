# PianoVis 架子鼓专区使用文档与架构说明

PianoVis 架子鼓专区（`/drums`）与 3D 钢琴、小提琴、吉他共享同一套双时钟播放引擎、曲库筛选路由、底栏控制条、双语曲目介绍抽屉与五线谱排版内核，并独立构建了 **9 件套声学架子鼓 3D 舞台（含双柱底鼓踏板与上下联动踩镲）**、**20 份自托管 Salamander Drumkit 实录采样无峰直通音频引擎**、**标准 PAS 五线架子鼓谱（双声部独立连梁）** 以及 **53 首曲库**（含 **33 首带同步钢琴伴奏的经典曲目配鼓** 与 **20 首纯鼓现代律动/练习曲**，共 **36,916** 次击打）。

- [一、核心功能与声学三维设计](#一核心功能与声学三维设计)
- [二、内置曲库概览（53 首）](#二内置曲库概览53-首)
- [三、操作说明与键盘快捷键](#三操作说明与键盘快捷键)
- [四、模块架构与按需加载](#四模块架构与按需加载)
- [五、本地校验、音频来源与关联文档](#五本地校验音频来源与关联文档)

---

## 一、核心功能与声学三维设计

1. **完整 9 件套声学鼓组 PBR 3D 舞台**
   - 22" 底鼓（木纹鼓腔、镀铬压圈、张力耳钩、双柱底鼓踏板总成、链条与毛毡踩槌）
   - 14" 军鼓与三脚镀铬支架、10" 高音悬挂通鼓、12" 中音悬挂通鼓、16" 落地通鼓
   - 14" 上下两片联动踩镲与左脚踏板总成、16" 左吊镲、20" 叮叮镲（含凸起镲帽区分 `ride` / `ride-bell`）、18" 右吊镲，采用程序化同心车纹拉丝青铜 PBR 贴图
   - 鼓凳、防滑编织鼓毯与 4 机位预设（`第三视角` / `鼓手视角` / `俯拍全景` / `双脚踏板`），支持左键/单指 360° 自由旋转、右键/中键/双指平移缩放，点按任意鼓件可直接试打且不与拖拽冲突
2. **写实坐姿 3D 鼓手与真实挥棒、脚法运动学**
   - 自托管 MIT 许可写实人物模型 `/models/drums/drummer.glb`（源自 Three.js 官方 `readyplayer.me.glb`，含真实头部、发丝、帽饰、服饰与球鞋纹理，约 1.72 m 成人比例）
   - 基于实测 A-pose 绑定态的正交基二段解析逆向运动学（IK）：稳坐鼓凳（`x = 0.0, z = 0.62, topY = 0.50`），军鼓居中微偏左（`x = -0.08`）、底鼓微偏右（`x = +0.10`）形成自然 V 字双腿站位，常规律动双肘放松低于肩部并贴近肋侧
   - **手腕支点旋转挥击**：5A 胡桃木鼓棒绕低位放松手腕支点旋转抬落（轻鬼音 `+15°..+22°`、常规 `+30°..+45°`、强重音/吊镲 `+55°..+75°`），叠加克制 Moeller 手腕起伏（常规 `< 2 cm`），俯拍双手呈约 `82°` 自然 V 字夹角，击打吊镲带斜向掠击随挥
   - **真实双脚脚法**：右脚底鼓采用抬跟脚法（Heel-Up，中强力度脚跟自然抬起 `3.8–4.5 cm`，轻音平滑放跟）驱动踩槌精准触皮；左脚踩镲采用放跟脚法（Heel-Down，整脚平稳贴合踏板）控制开闭镲升降
   - 第一视角自动隐藏头部、眼球、牙齿、胡须与帽饰网格并微抬前移机位；暂停或停止时所有躯干摆动、鼓棒、镲片与踏板立即静止归零并停止闲置重绘
3. **20 份自托管实录采样与无峰直通总线**
   - 采样源于 Alexander Holm（Rytmenpinne）录制的开源 Salamander Drumkit（CC BY-SA 3.0，原版归档于 Internet Archive，经 `endolith/Salamander-Drumkit` 的 StudioRack FLAC 镜像提取），经去直流、起音瞬态校准、峰值归一化与尾部淡出转码为 44.1kHz CBR MP3，完整覆盖全部 13 种标准 GM 打击乐音色
   - 实录采样走无谐振峰直通总线（零二次共振峰滤镜），内置 25 ms 开闭镲止音组（`hihat-closed` / `hihat-pedal` 立即止音 `hihat-open`）、多层力度与轮循微幅音高/音量变化、鼓手视角声像定位及音乐厅卷积混响
   - 首音未解码前自动回退至程序化 Web Audio 鼓声合成，确保冷启动试奏零延迟
4. **同步钢琴伴奏与双时钟零漂移**
   - 33 首经典配鼓曲目支持一键开启/关闭同步钢琴伴奏并独立调节伴奏音量；钢琴伴奏与鼓声共用 `drumAudio` 的硬件 `AudioContext` 时间轴前瞻调度，暂停、跳转、重播、切歌或离开页面时同步清空残留音符
5. **标准 PAS 五线架子鼓谱与 4 行肢体视奏引导带**
   - 复用 `src/utils/sheetEngraving.ts` 绘制中性双竖杠打击乐谱号与无调号五线谱，手部（`RH`/`LH`）朝上符干、脚部（`RF`/`LF`）朝下符干，双声部各自独立计算连梁与休止符
   - 支持全 13 种鼓件标准音位与符头（`×`、实心椭圆、菱形镲帽、带圈吊镲/鼓边、括号鬼音、开闭镲 `o`/`+`、重音 `>`）、可选 `R`/`L`/`RF`/`LF` 棒法标注、可折叠图例条、多屏宽折行、长曲虚拟化及点击任意小节跳转
   - 舞台底部配备紧凑 4 行肢体视奏引导带（`HH/CYM`、`SD/TOM`、`BD`、`HH-P`），实时显示即将到来的打击与当前击打脉冲

---

## 二、内置曲库概览（53 首）

| 类别 | 数量 | 伴奏模式 | 代表曲目 |
| --- | ---: | --- | --- |
| 流行摇滚 (`pop`) | 15 | 同步钢琴伴奏 | 《海阔天空》《光辉岁月》《孤勇者》《起风了》《稻香》《Hey Jude》《Bohemian Rhapsody》《Viva La Vida》 |
| 影视动漫游戏 (`ost`) | 10 | 同步钢琴伴奏 | 《克罗地亚狂想曲》《千本樱》《红莲华》《Unravel》《青鸟》《Summer》《超级马里奥主题曲》《塞尔达主题曲》 |
| 古典跨界 (`classical`) | 8 | 同步钢琴伴奏 | 《D 大调卡农》《土耳其进行曲》《致爱丽丝》《拉德茨基进行曲》《娱乐者》《维瓦尔第·夏》《婚礼进行曲》《蓝色多瑙河》 |
| 爵士与现代律动 (`modern`) | 8 | 纯鼓独奏 | Swing Ride、5/4 Jazz Groove、Funk Syncopation、Bossa Nova、Half-Time Shuffle、12/8 Blues Shuffle、Reggae One-Drop、Afro-Cuban 6/8 |
| 基本功练习 (`etude`) | 6 | 纯鼓独奏 | 单击与双击滚奏、Paradiddle 鼓组编配、Linear 16th 线性十六分、踩镲左脚独立、鬼音律动、通鼓切分过门 |
| 启蒙入门 (`beginner`) | 6 | 纯鼓独奏 | 四分音符基础脉冲、经典八拍摇滚、四四拍底鼓舞曲、三拍子圆舞曲、基础反拍过门、十六分踩镲入门 |

完整伴奏映射关系、编配策略与版权说明见 [架子鼓曲库来源与编配说明](DRUMS_SCORE_SOURCES.md)。

---

## 三、操作说明与键盘快捷键

在架子鼓播放页中，所有按键监听基于物理键码 `e.code`（兼容中文输入法，忽略输入框焦点）：

| 按键 | 触发动作 / 鼓件 | 默认肢体 | GM MIDI |
| --- | --- | --- | ---: |
| `Space` | 播放 / 暂停 | — | — |
| `B` / `V` | 底鼓 (Kick) | `RF` | 36 |
| `F` / `J` | 军鼓 (Snare) | `LH` / `RH` | 38 |
| `H` | 敲鼓边 (Cross-Stick / Side Stick) | `LH` | 37 |
| `D` / `K` | 闭镲 (Closed Hi-Hat) | `LH` / `RH` | 42 |
| `E` | 开镲 (Open Hi-Hat) | `RH` | 46 |
| `C` | 踩镲踏板音 (Pedal Hi-Hat) | `LF` | 44 |
| `R` | 高音通鼓 (High Tom) | `RH` | 48 |
| `T` | 中音通鼓 (Mid Tom) | `RH` | 45 |
| `G` | 落地通鼓 (Floor Tom) | `RH` | 43 |
| `Q` | 左吊镲 (Crash 1) | `LH` | 49 |
| `U` | 右吊镲 (Crash 2) | `RH` | 57 |
| `I` | 叮叮镲 (Ride Bow) | `RH` | 51 |
| `O` | 叮叮镲帽 (Ride Bell) | `RH` | 53 |

此外，在 3D 舞台中直接左键点按任意鼓面或镲片即可实时试打；点击底部控制栏或视图切换标签可在 `第三视角`、`鼓手视角`、`俯拍全景`、`双脚踏板` 与 `架子鼓谱` 之间无缝切换。

---

## 四、模块架构与按需加载

| 模块路径 | 职责说明 |
| --- | --- |
| `src/types/drums.ts` | 13 种鼓件、肢体、演奏法、机位、规划节点、目录与设置类型定义 |
| `src/utils/drumSettings.ts` | `pianovis.drumSettings.v1` 本地设置持久化、校验与默认值合并 |
| `src/utils/drumPhysics.ts` | 打击动力学、抬棒预备、回弹衰减、开闭镲开度、镲片阻尼与踏板运动纯函数 |
| `src/utils/drumSticking.ts` | GM 音高映射、鼓件元数据与自动左右手棒法/开闭镲状态规划 |
| `src/audio/drumAudio.ts` | `DrumAudioEngine` 与单例 `drumAudio`，实录直通总线、止音组与合成回退 |
| `src/utils/drumModelCache.ts` | 复用 `pianovis-models-v2` 的鼓手 GLB 单例模板解析与 64 首鼓谱内存 LRU |
| `src/scene/drums/DrumGeometry3D.ts` | 9 件套声学架子鼓 PBR 几何、车纹青铜贴图、鼓凳/鼓毯与踏板联动节点 |
| `src/scene/drums/DrumSticks3D.ts` | 5A 胡桃木鼓棒建模、手腕支点旋转挥击、Moeller 微波浪与吊镲斜向掠击 |
| `src/scene/drums/DrumDrummer3D.ts` | 写实坐姿 3D 鼓手驱动、绑定态正交基二段解析 IK、卷指握棒、抬跟底鼓与放跟踩镲 |
| `src/scene/drums/DrumSceneManager.ts` | 4K 高清按需渲染舞台、双主题灯光、4 机位预设、点按试打与暂停静止控制 |
| `src/components/DrumStage3D.tsx` | React 舞台挂载封装与外部控制句柄 |
| `src/components/DrumSheetMusicView.tsx` | 标准 PAS 五线架子鼓谱（双声部独立连梁、图例、虚拟化与点击跳转） |
| `src/components/DrumSightReadRibbon.tsx` | 4 行肢体横向视奏引导带（Canvas 零重渲染绘制） |
| `src/components/DrumSettingsDrawer.tsx` | 架子鼓视图、机位、显示、钢琴伴奏、音频与快捷键设置抽屉 |
| `src/components/DrumVisualizerPage.tsx` | 架子鼓演奏页，复用 `ControlBar`、`SongInfoDrawer`、`FpsMonitorBadge` 与同步伴奏引擎 |
| `src/data/drums/drumCatalogLoader.ts` | 不含静态数据的按需目录加载器（访问 `/`、`/violin`、`/guitar` 时不下载鼓目录） |
| `src/data/drums/drumMetaEnLoader.ts` | 英文模式下按需加载 `drumMetaEn.ts` 的 Hook |

---

## 五、本地校验、音频来源与关联文档

```bash
# 运行架子鼓曲库质量检查
npm run qa:drums

# 运行 3D 鼓组运动学与接触贴合审计
npm run check:drums

# 运行架子鼓相关单元测试（包含棒法、音频、曲库与缓存隔离）
node --test scripts/drum_sticking.test.mjs scripts/drum_audio.test.mjs scripts/drum_scores.test.mjs scripts/drum_cache.test.mjs
```

- 音频采样来源与处理参数：`public/audio/drums/ATTRIBUTION.md`
- 3D 鼓手人形模型来源与许可：`public/models/drums/ATTRIBUTION.md`
- 曲库来源与编配说明：[架子鼓曲库来源与编配说明](DRUMS_SCORE_SOURCES.md)
- 多乐器共用架构与分包体积表：[多乐器复用与架构规范](MULTI_INSTRUMENT_ARCHITECTURE.md)
