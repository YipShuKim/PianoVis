# PianoVis 小提琴专区使用文档与界面画廊

PianoVis 小提琴专区（[`/violin`](https://piano.ypw.io/violin)）与 3D 钢琴共享同一套双时钟播放引擎、曲库筛选路由、底栏控制条、双语曲目介绍抽屉与五线谱排版内核，并在此基础上独立构建了 **CC-BY 4.0 真实 3D 琴弓建模**、**半透明 3D 双手按弦与持弓演奏演示**、**15 音自托管独奏小提琴实录采样与赫姆霍兹弓速声学模型** 以及 **340 首开源原谱多声部小提琴曲库**（合计 **212,831 个音符**，其中 **188 首** 含真实双音与三、四音和弦，共保留 **20,722 处同时发声和弦**）。

- [一、界面与多视角截图一览](#一界面与多视角截图一览)
- [二、核心特性与声学 / 三维设计](#二核心特性与声学--三维设计)
- [三、内置小提琴曲库（340 首）](#三内置小提琴曲库340-首)
- [四、快捷键与键盘自由拉奏](#四快捷键与键盘自由拉奏)
- [五、本地校验、开源署名与关联文档](#五本地校验开源署名与关联文档)

---

## 一、界面与多视角截图一览

### 曲库首页（深色中文 / 浅色英文）

小提琴曲库与钢琴曲库共用同一套分类标签、难度分级、调号筛选、排序、拼音/英文检索及 URL 查询参数（例如 `/violin?cat=pop` 在进入单曲后点击返回会完整还原筛选与滚动位置）。每张曲目卡片均通过构建期打包的二进制封面包（`violin-previews.v1.bin`）实时绘制横轴纯瀑布流预览，并在英文模式下按需懒加载 `violinMetaEn` 双语详介，确保卡片、标签与正文零中文残留。

| 深色模式 · 中文首页（340 首曲库与瀑布流封面） | 浅色模式 · 英文首页（按需懒加载英文详介） |
| :---: | :---: |
| ![小提琴专区深色中文首页](https://github.com/user-attachments/assets/e61140f5-6285-4b65-ac4b-e67e4633492a) | ![小提琴专区浅色英文首页](https://github.com/user-attachments/assets/77c08cb5-3037-462c-bc4b-f3804776302a) |

### 四大三维演奏视角与半透明 3D 双手（实机演示）

舞台基于实测 GLB 二进制网格顶点定位四根实体琴弦（G 琥珀 / D 翡翠 / A 天蓝 / E 玫红），并叠加半透明 3D 左右手按弦与马尾库持弓动力学演示（支持一键显隐），实时展示三音/四音柱式和弦的左手指位、把位标识、弓向（`⊓` 下弓 / `∨` 上弓）、贴弦触点与底部四弦横向视奏引导带：

| 第三视角 · 半透明双手按弦与持弓全貌（深色） | 第一视角 · 左肩斜前方人体工学持琴视角（深色） |
| :---: | :---: |
| ![第三视角半透明双手舞台全貌](https://github.com/user-attachments/assets/1a04a712-db41-42b4-a367-0bb18cce6ee6) | ![第一视角人体工学持琴与双手](https://github.com/user-attachments/assets/a27884cf-77e3-42f3-a4eb-05834ec78e48) |

| 第一把位琴颈斜下视角 · 拇指轻托与弦轴避让 | 第五把位高把位 · 越过琴肩上弧自然按弦 |
| :---: | :---: |
| ![第一把位琴颈斜下特写](https://github.com/user-attachments/assets/23524fc2-376a-446c-b910-f7c0ea32f278) | ![第五把位高把位特写](https://github.com/user-attachments/assets/4834ecd6-a3ab-4684-a8a6-a063c61a172c) |

| 右手马尾库持弓特写 · 五指包覆与小指平衡 | 四音和弦特写 · 巴赫《夏康舞曲》多指按弦 |
| :---: | :---: |
| ![右手马尾库持弓特写](https://github.com/user-attachments/assets/349eda32-41a2-4782-9a05-9b809931b8a3) | ![四音和弦多指按弦特写](https://github.com/user-attachments/assets/2b661236-e99f-4023-ad88-cf6e83e8f3a6) |

| 多声部双音连贯运弓（《生命万岁》第 22 小节） | 指板特写 · 日间四弦色彩编码与按弦落点光环（浅色） |
| :---: | :---: |
| ![生命万岁双音连贯运弓与双手](https://github.com/user-attachments/assets/76f948ee-633c-40f7-9ce3-04e9c8a0c36b) | ![日间指板把位特写](https://github.com/user-attachments/assets/7ce646db-8856-461f-9e7b-cc7dcc7bba83) |

### 单行高音五线谱与多音和弦排版

五线谱视图直接复用公共 SVG 排版内核 `src/utils/sheetEngraving.ts`，针对小提琴采用单行高音谱表排版，完整呈现三音/四音和弦、上下弓符号（`⊓` / `∨`）、左手 `0–4` 指法、把位提示与琴弦分组标签（如 `E/A/D/G`、`A/D/G`、`D/G`），支持点击任意小节或音符直接跳转，并与下方 3D 舞台实时联动。

![巴赫夏康舞曲单行高音五线谱与 3D 舞台联动](https://github.com/user-attachments/assets/c099ae3a-fd80-4edd-bc29-9f81fc912ef9)

### 曲目介绍与演奏设置抽屉

左侧复用跨乐器公共抽屉 `SongInfoDrawer`，叠加小提琴专属和弦数量徽章（如 `458 处和弦`）与双语原创导览、练习重点及名称档案；右侧 `ViolinSettingsDrawer` 与钢琴设置面板视觉对称，提供四机位切换、琴弓/指位/引导带/琴弦标签/把位参考线开关、轨道流速、弓法指法标记、力度动态响应与音频引擎音量调节。

| 曲目介绍抽屉（复用 `SongInfoDrawer` + 和弦徽章） | 小提琴演奏设置抽屉（`ViolinSettingsDrawer`） |
| :---: | :---: |
| ![小提琴曲目介绍抽屉](https://github.com/user-attachments/assets/9a17ef9c-0c9e-4405-964f-4c5fda4c94d2) | ![小提琴演奏设置抽屉](https://github.com/user-attachments/assets/d1946044-1fb2-4496-a1c9-54a98454e95c) |

---

## 二、核心特性与声学 / 三维设计

- **真实 3D 琴与弓建模及四机位视角**：
  - 自托管真实 CC-BY 4.0 三维模型（`public/models/violin/violin.glb` 与 `bow.glb`），配合 `RoomEnvironment` PBR 环境光照，维持 `MAX_BACKING_PIXELS = 8_500_000` 与 `antialias: true` 高清抗锯齿渲染。
  - 提供 **第三视角**、**第一视角**、**指板特写**、**运弓特写** 四个机位：第一视角还原右手拉琴者左肩托琴的人体工学斜向视野（琴颈向左上约 `10:30` 方向延伸、滚转约 `19°`、弓杆从右下方进入）；左键/单指拖拽支持 360° 自由旋转，右键/中键/双指平移与滚轮缩放。
  - 四根高亮发音弦的端点直接取自 `violin.glb` 二进制网格顶点实测坐标（`NUT_Z = -1.9604`、`BRIDGE_Z = 1.3440`），仅在按弦点至琴码的 `[stopT..1.0]` 有效弦长段沿弓毛切线方向做纯横向振动，暂停时立即阻尼归零，杜绝重影错位、向上飘弦或暂停晃动。
- **半透明 3D 小提琴双手模型（`ViolinHands3D` & `violinHandSolver`）**：
  - 复用自托管手部模型（`public/models/hands/{left,right}.glb`），默认开启并可在演奏设置抽屉中一键显隐。
  - **左手按弦与把位动力学**：遵循真实古典托琴手型，拇指位于琴颈左侧与食指相对轻托，掌心与手指随 `1–7` 把位自然滑移并在高把位越过琴肩上弧；支持空弦自然悬停、单音指尖竖直按弦、双音与三/四音和弦多指同时精准落位，自动避让弦轴与琴颈背面。
  - **右手俄罗斯/法比式持弓动力学**：完整贴合弓根马尾库（Frog）与弓杆，食指轻搭弓杆传导弓重、中指与无名指包覆马尾库、小指圆润立于弓杆上方平衡杠杆、拇指内弯顶于马尾库前凹槽；随运弓行程、弓平面（G/D/A/E 弦切换）、过弦和弦滚动与抬弓复位实时联动，并由 `npm run check:violin-hands` 对全部 **340 首**曲库做零穿模与指间防重叠审计。
- **自托管真实独奏小提琴采样与赫姆霍兹弓速物理**：
  - 内置 **15 音**覆盖 `G3–C7` 的独奏小提琴真实录音采样（`public/audio/violin/*.mp3`，约 `1.09 MB`，最大变调幅度不超过 `±2` 半音），经前端静音裁剪与 RMS 响度均衡后走无共振峰染色的直通总线 `sampleBusInput`，零外部 CDN 请求。
  - 音频引擎（`src/audio/violinAudio.ts`）与三维运弓（`ViolinBow3D`）共享物理模型 `src/utils/violinBowPhysics.ts`：单弓可用行程受限于物理弓长上限（`<= 0.88`），长时值慢弓自然衰减响度与高频泛音亮度，下弓（弓根至弓尖）呈现自然臂重渐弱而上弓渐强，并随力度动态切换近琴码（`sul ponticello`）与近指板（`sul tasto`）触弦点；针对多声部长音重叠段落采用按最新音头推进的运弓活动选择机制，确保连贯演奏时琴弓持续自然运动而不出现运弓停滞。
- **多声部指法引擎、四弦视奏引导带与单行五线谱**：
  - `planViolinPerformance` 支持 `1–7` 把位自动换把与弦位分配，保证同一时刻和弦各音严格落在不同琴弦（G/D/A/E 零同弦冲突）；三/四音和弦按低弦至高弦弧形过弦时序（`chordRollOffsetMs`）同步驱动音频与三维弓杆。
  - 底部 `ViolinSightReadRibbon` 以四条横向弦轨提前预告音符、指法与弓向；`ViolinSheetMusicView` 基于共享 `sheetEngraving.ts` 渲染单行高音谱表。
- **四层持久缓存、按需真懒加载与 0.5 秒自动起播**：
  - `public/sw.js` 对模型（`pianovis-models-v1`）、实录音频（`pianovis-audio-v1`）、二进制封面包（`pianovis-previews-v1`）与曲谱 JSON（`pianovis-scores-v1`）分层持久缓存，并按 `/scores-manifest.json` 哈希差量控新；模型 GPU 资源在 `violinModelCache.ts` 单例共享复用。
  - 小提琴目录、英文详介与二进制封面包均走独立异步分包，访问钢琴首页 `/` **零字节下载** 小提琴数据。在曲库点击曲目时于手势同步栈解锁 Web Audio，等待核心实录采样就绪后约 `0.5` 秒自动起播；冷启动直链访问若被浏览器拦截自动播放，将在舞台顶部展示点击开启声音提示条，绝不无声偷跑游标。

---

## 三、内置小提琴曲库（340 首）

全部曲目均源自 27 个公开开源数字乐谱仓库与公有领域学术语料库（详单见 [docs/VIOLIN_SCORE_SOURCES.md](VIOLIN_SCORE_SOURCES.md)），100% 满足音域 `G3–E7`（MIDI `55–100`）、`offGrid < 2%`、原谱速度校验与零钢琴 ID/Slug 冲突：

| 分类 | 数量 | 含多音作品 | 代表曲目 |
| --- | :---: | :---: | --- |
| **启蒙音乐（`beginner`）** | 60 | 11 | 《小星星主题与变奏》《欢乐颂》、铃木第 1–3 册巴洛克舞曲、《友谊地久天长》（76 处双音）、《茉莉花》、凯尔特传统吉格与里尔舞曲等 |
| **练习曲（`etude`）** | 60 | 48 | 帕格尼尼《24 首随想曲》14 首（含第 5 号、第 24 号及 1,113 处三/四音和弦）、克鲁采《42 首练习曲》10 首、沃尔法特 Op. 45、开塞 Op. 20、马扎斯 Op. 36、西特 Op. 32、顿特 Op. 37、施拉迪克双音与四音和弦练习等 |
| **古典音乐（`classical`）** | 129 | 84 | 巴赫六首无伴奏奏鸣曲与帕蒂塔 BWV 1001–1006（含《d 小调恰空》458 处三四音和弦）、维瓦尔第《四季》全套、泰勒曼《12 首无伴奏幻想曲》、门德尔松/贝多芬/柴可夫斯基协奏曲、萨拉萨蒂《流浪者之歌》、圣-桑《引子与回旋随想曲》《骷髅之舞》、蒙蒂《查尔达什舞曲》、里姆斯基-科萨科夫《野蜂飞舞》、肖邦/米尔斯坦《升 c 小调夜曲》、弗兰克《A 大调奏鸣曲》、何占豪/陈钢《梁祝小提琴协奏曲》、马思聪《思乡曲》、黄海怀《赛马》、阿炳《二泉映月》、娄树华《渔舟唱晚》、刘天华《良宵》等 |
| **现代小提琴（`modern`）** | 24 | 11 | 戴安娜·邦切娃《紫色激情（Purple Passion）》《贝多芬病毒（Beethoven Virus）》、皮亚佐拉《自由探戈》、李闰珉《你的心河》、鲁多维科·艾奥迪《Experience》、Two Steps From Hell《勇气之心》、查理·丹尼尔斯《魔鬼来到佐治亚》、The Verve《苦甜交响曲》等 |
| **影视原声（`ost`）** | 40 | 21 | 久石让《人生的旋转木马》《那个夏天》《千与千寻：永远同在》《风之甬道》《幽灵公主》、约翰·威廉姆斯《辛德勒的名单》、加德尔《一步之遥》（`57 BPM`）、韦伯《歌剧魅影》、汉斯·季默《星际穿越：无暇顾及》、《碟中谍》《权力的游戏》《加勒比海盗》《功夫熊猫》《空洞骑士》《原神：芙宁娜》《传说之下：瀑布》《上古卷轴 5：龙裔》等 |
| **流行音乐（`pop`）** | 27 | 13 | 周杰伦《青花瓷》、酷玩乐队《Viva La Vida》（210 处双音）、科恩《Hallelujah》、大卫·加勒特跨界演绎的齐柏林飞艇《克什米尔》、Metallica《Nothing Else Matters》、枪炮与玫瑰《November Rain》（244 处和弦）、Queen《Who Wants to Live Forever》等 |

### 代表曲目直达路径

- 小提琴曲库首页：`/violin`
- 巴赫《d 小调第二无伴奏小提琴组曲：夏康舞曲》：`/song/bach-partita-2-bwv1004-chaconne-violin`
- 何占豪 / 陈钢《梁祝小提琴协奏曲》：`/song/butterfly-lovers-violin`
- 萨拉萨蒂《流浪者之歌（Zigeunerweisen）》：`/song/sarasate-zigeunerweisen-op20-violin`
- 戴安娜·邦切娃《紫色激情（Purple Passion）》：`/song/diana-boncheva-purple-passion-violin`
- 帕格尼尼《第 24 号随想曲》：`/song/paganini-caprice-24-violin`
- 维瓦尔第《四季·春》第一乐章：`/song/vivaldi-spring-violin`
- 加德尔《一步之遥》（原版速度）：`/song/por-una-cabeza-violin`
- 酷玩乐队《Viva La Vida》：`/song/viva-la-vida-coldplay-violin`

---

## 四、快捷键与键盘自由拉奏

| 按键 / 手势 | 功能说明 |
| --- | --- |
| `Space` | 播放 / 暂停 |
| `R` | 从头重新开始 |
| `←` / `→` | 快退 / 快进 `2` 拍（按住 `Shift` 跳 `4` 拍） |
| `1` / `2` / `3` / `4` | 一键切换 `第三视角` / `第一视角` / `指板特写` / `运弓特写` |
| `Esc` | 关闭曲目介绍或演奏设置抽屉 |
| `A W S E D F T G Y H U J K O L P ;` | 键盘自由拉奏 `G3–B4`（也可直接点按 3D 指板任意弦位发声） |
| 左键 / 单指拖动 | 360° 自由旋转舞台视角 |
| 右键 / 中键 / 双指 / 滚轮 | 平移与缩放视角 |

---

## 五、本地校验、开源署名与关联文档

### 本地验证命令

```bash
npm run qa:violin          # 340 首小提琴曲库、溯源字段、音域、网格精度、速度与复调统计核验
npm run check:violin-hands # 全库 340 首小提琴 3D 半透明双手按弦/持弓碰撞与指间间距审计
npm test                   # 含小提琴指法、双手动力学、音频物理模型、曲谱解析与缓存懒加载在内的全部单元测试
npm run build              # TypeScript 类型检查与生产构建
```

### 三维模型与实录音频署名

- **3D 小提琴与琴弓模型**（CC-BY 4.0，全自托管）：详见 [public/models/violin/ATTRIBUTION.md](../public/models/violin/ATTRIBUTION.md)（Voldepreuss `violin.glb`、CharlotteMeehan `bow.glb`）。
- **独奏小提琴录音多采样库**（CC BY 3.0，全自托管）：详见 [public/audio/violin/ATTRIBUTION.md](../public/audio/violin/ATTRIBUTION.md)（源自 `nbrosowsky/tonejs-instruments`）。

### 关联文档

- [项目总览（README.md）](../README.md)
- [小提琴曲目来源与复调核验说明](VIOLIN_SCORE_SOURCES.md)
- [多乐器代码复用、共用架构与工程规范](MULTI_INSTRUMENT_ARCHITECTURE.md)
