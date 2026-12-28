# PianoVis — 3D 在线钢琴、小提琴与吉他可视化演奏网页

[![License: MIT](https://img.shields.io/badge/License-MIT-d4af37.svg)](LICENSE)
[![GitHub](https://img.shields.io/badge/GitHub-ypwhs%2FPianoVis-181717?logo=github)](https://github.com/ypwhs/PianoVis)
[![GitHub Stars](https://img.shields.io/github/stars/ypwhs/PianoVis?style=flat&logo=github&color=d4af37)](https://github.com/ypwhs/PianoVis/stargazers)

基于 **React + TypeScript + Three.js + Web Audio API** 打造的开源沉浸式 3D 多乐器可视化演奏与指法教学应用，当前内置三大乐器共 **2,711 首** 开源精品曲目：

- **3D 钢琴专区（`/`）**：**1979 首**经人体工学跨度、左右手分离、前导空白清理与指法校验的完整独奏曲目；
- **3D 小提琴专区（`/violin`）**：**340 首**开源原谱多声部小提琴作品（保留完整双音与三、四音和弦，配备半透明 3D 双手按弦/持弓演示，详请查阅 [小提琴使用文档与截图画廊](docs/VIOLIN.md)）；
- **3D 吉他专区（`/guitar`）**：**392 首**公开原谱多声部古典、民谣与流行指弹独奏吉他作品（含 1994《冰封地狱》完整版《加州旅馆》、《Despacito》原版与 Justin Bieber 版、《老男孩》《那些年》《成都》《晴天》《海阔天空》等，保留完整 2–6 弦和弦、食指大横按与轮指，配备高音 `8vb` 五线谱 + 六线谱 TAB 同步视图，详请查阅 [吉他使用文档与截图画廊](docs/GUITAR.md)）；
- **iOS 应用**：适配 iPhone、iPhone Duo（折叠与展开双形态）及 iPad 的 SwiftUI + SceneKit / Metal 独立应用（详见 [iOS 应用图文介绍与构建文档](docs/IOS_APP.md)）。

## 界面预览

### 钢琴专区（`/`）

![首页曲库（1979 首）](https://github.com/user-attachments/assets/9980a4f0-16b3-4551-bc0a-17b474a5f9fe)

| 3D 瀑布流演奏（生日快乐） | 五线谱大谱表与 3D 钢琴同步演奏 |
| :---: | :---: |
| ![生日快乐 3D 瀑布流演奏](https://github.com/user-attachments/assets/00c35128-0049-439f-818c-15268b03f7ac) | ![五线谱与 3D 钢琴同步演奏](https://github.com/user-attachments/assets/d9c271f6-b8fc-451a-8388-1ea195e445b7) |

![双八度实机演奏（Bohemian Rhapsody）](https://github.com/user-attachments/assets/0d197fe7-c387-405f-b72c-264198ded02f)

### MIDI 键盘与跟弹练习

支持外接 MIDI 电钢琴（USB / 蓝牙 MIDI）实时发声、3D 琴键高亮与延音踏板联动，并提供弹对目标音才前进的跟弹练习模式。iPad 可通过 USB 直连电钢琴并配合免费的 MIDIWeb Browser 使用（详见 [MIDI 键盘与跟弹练习使用文档](docs/WEB_MIDI_PRACTICE.md)）。

| 桌面宽屏：目标音符与指法提示、88 键迷你键盘定位 | 竖屏 / 平板视图：左右手筛选与跟弹进度统计 |
| :---: | :---: |
| ![桌面宽屏跟弹练习面板](docs/images/midi-practice-follow-along.png) | ![竖屏平板跟弹练习面板](docs/images/midi-practice-portrait.png) |

### 小提琴专区（`/violin`）

![小提琴专区首页曲库（340 首）](https://github.com/user-attachments/assets/e61140f5-6285-4b65-ac4b-e67e4633492a)

| 第三视角舞台全貌（半透明 3D 双手按弦与持弓） | 第一视角左肩人体工学持琴视角 |
| :---: | :---: |
| ![小提琴第三视角半透明双手舞台全貌](https://github.com/user-attachments/assets/1a04a712-db41-42b4-a367-0bb18cce6ee6) | ![小提琴第一视角持琴与双手](https://github.com/user-attachments/assets/a27884cf-77e3-42f3-a4eb-05834ec78e48) |

![小提琴单行高音五线谱与 3D 舞台联动](https://github.com/user-attachments/assets/c099ae3a-fd80-4edd-bc29-9f81fc912ef9)

更多多视角特写（运弓与琴码特写、日间指板把位、浅色英文首页、曲目介绍与演奏设置抽屉）请见 **[docs/VIOLIN.md（小提琴专区使用文档与界面画廊）](docs/VIOLIN.md)**。

### 吉他专区（`/guitar`）

![吉他专区首页曲库（290 首）](https://github.com/user-attachments/assets/fc0bf9bb-a934-4ed8-a80a-43611c9e3683)

| 第三视角舞台全貌（《阿斯图里亚斯》半透明双手与 VII 品大横按） | 第一视角坐姿右手持琴俯视视角（e1 居上对齐 TAB） |
| :---: | :---: |
| ![吉他第三视角舞台全貌与半透明双手大横按](https://github.com/user-attachments/assets/71386cd9-377b-4206-a937-0378e8757c16) | ![吉他第一视角坐姿右手持琴](https://github.com/user-attachments/assets/980ded6b-b1f1-406d-bf60-49e65a729195) |

![高音 8vb 五线谱与六线谱 TAB 同步排版](https://github.com/user-attachments/assets/ba592617-82ee-40f0-873a-d8c2de82d463)

更多多视角特写（雕花音孔拨弦特写、暂停态即刻阻尼对比、日间 20 品金属品丝与大横按特写、浅色英文首页、曲目介绍与设置抽屉）请见 **[docs/GUITAR.md（吉他专区使用文档与界面画廊）](docs/GUITAR.md)**。

## 核心特性

- **三乐器共用内核与按需真懒加载**：钢琴、小提琴与吉他共享同一套双时钟播放引擎、筛选路由、播放底栏、双语曲目介绍抽屉、五线谱排版内核与二进制封面包；默认访问钢琴首页 `/` 零字节下载小提琴或吉他的目录、英文详介与预览包，四层 Service Worker 缓存统一覆盖三维模型、实录音频、封面与曲谱。
- **3D 钢琴与指法演示**：88 键 3D 钢琴、半透明双手自然指法与跨手避让，支持 360° 自由旋转、缩放、平移、一键复位视角及鼠标/键盘自由弹奏；大谱表五线谱自动标注单音唱名、音名、简谱与和弦名称（如 `C/G`、`G`、`Am`、`Em`）。
- **Web MIDI 电钢琴联动与跟弹练习**：支持通过 Web MIDI 连接外接电钢琴（如美得理 SAP200），实时力度发声、3D 琴键高亮与延音踏板联动（CC64），自由弹奏与跟弹模式一键切换；跟弹模式弹齐目标音符自动前进，支持左右手筛选、和弦分步按齐、错音计数、进度条/五线谱跳转对齐与跳步重来，面板内置目标音符+指法徽章和 88 键迷你键盘提示；iPad 可 USB 直连配合 MIDIWeb Browser 使用。
- **实模 3D 小提琴、半透明双手与四机位视角**：自托管 CC-BY 4.0 真实小提琴与琴弓 GLB 模型，复用自托管手部模型实时演示半透明左手按弦/换把与右手马尾库持弓运弓（支持一键显隐），提供第三视角、第一视角（左肩人体工学斜向视野）、指板特写与运弓特写；四根发音弦直接实测模型顶点坐标对齐，纯横向振动且暂停即刻静止。
- **实模 3D 六弦吉他、半透明双手与五线谱 + TAB 双谱联动**：自托管 CC-BY 4.0 真实六弦吉他 GLB 模型（实测 20 根金属品丝与六弦顶点坐标，`12-TET` 拟合 `rms = 0.0011`），复用自托管手部模型实时演示半透明左手大横按/指法与右手 `p/i/m/a` 拨弦/扫弦（支持一键显隐），提供第三视角、第一视角（坐姿右手抱琴俯视，`e1` 居上、`E6` 居下与 TAB 一致）、指板特写与拨弦特写；维特比指法引擎自动规划六弦品位、食指大横按（`C II`、`C VII`）、右手 `p/i/m/a`、扫弦与轮指，并支持高音 `8vb` 五线谱与六线 `T A B` 谱三态切换。
- **自托管实录采样与物理声画联动**：钢琴内置 30 个 Salamander 钢琴采样与开源真人唱名（SolfeSinger）音色库；小提琴内置 15 个 CC BY 3.0 独奏实录采样与赫姆霍兹弓速物理模型；吉他内置 18 个 CC BY 3.0 古典尼龙弦实录采样（`E2–A#5`），走无谐振峰直通总线并还原同弦重拨 `20 ms` 单音交叉淡出与五弦自由余振，全链路零外部 CDN 请求。
- **分级曲库与实用演奏辅助**：钢琴 **1977 首** + 小提琴 **340 首** + 吉他 **392 首**均按 6 大分类与 1–10 级难度分级，支持歌手/作曲家筛选、无变音符与拼音搜索、`0.25x–1.5x` 变速、节拍器、A-B 循环、中英文切换、日夜双主题、点击 0.5 秒自动起播与移动端竖屏适配。

## 内置曲库

### 钢琴曲库（1979 首）

| 分区 | 数量 | 代表曲目 |
| --- | :---: | --- |
| **启蒙音乐** | 108 | 欢乐颂、生日快乐、铃儿响叮当、两只老虎、小星星十二段变奏曲、绿袖子、斯卡布罗集市、樱花、玛丽有只小羊羔、老麦克唐纳的农场、友谊地久天长、奇异恩典、g 小调小步舞曲 BWV Anh.115、蒂尔克启蒙小品等 |
| **练习曲** | 481 | **拜厄** Op.101（108/108 齐全）、**车尔尼** Op.599（100/100 齐全）/ 821（19）/ 840（10）/ 849（28/30）/ 299（10/40）（共 167）、**哈农**（43）、**布格缪勒** Op.100（22/25）/ 109（9/18）（共 31）、**斯卡拉蒂**键盘练习奏鸣曲（38）、**克莱门蒂** Op.36 等（18）、**库劳** Op.20/55/88（7）、**贝多芬**小奏鸣曲 Anh.5（4）、莫什科夫斯基《火花》、巴赫创意曲与小前奏曲等 |
| **古典音乐** | 463 | 致爱丽丝、D 大调卡农、土耳其进行曲、月光/悲怆/热情/暴风雨/田园/华尔斯坦奏鸣曲、威廉退尔序曲、康康舞曲、威风堂堂进行曲、星条旗永不落、斯拉夫女人的告别、美国巡逻兵进行曲、幸福拉格、斗牛士进行曲、西班牙斗牛曲、旧友进行曲、双头鹰进行曲、玩具兵进行曲、图画展览会：基辅大门、莫扎特/海顿/舒伯特/李斯特/德彪西/拉赫玛尼诺夫/阿尔贝尼兹/格拉纳多斯/巴赫与肖邦经典等 |
| **现代钢琴** | 218 | 马克西姆（含《克罗地亚狂想曲》《新世界钢琴协奏曲》《中国狂想曲》《新丝绸之路》《胜利》《仙境》《克劳汀幻想曲》《蜂鸟》等）、神秘园、李闰珉、班得瑞、DJ Okawari、雅尼、高至豪 Pianoboy、Kevin Kern、Brian Crain、George Winston、Ludovico Einaudi（含《Fly》）、July、Ólafur Arnalds、S.E.N.S.（含《故宫的记忆》）、保罗·莫里哀、林海、石进、久石让、The Daydream、沃洛多斯版与爵士版《土耳其进行曲》、巴托克保加利亚节奏舞曲等 |
| **影视原声** | 184 | 《海上钢琴师》系列（`Playing Love`、`Magic Waltz`、`Peacherine Rag`、`The Crave`、`Enduring Movement`、`A Mozart Reincarnated`、`平安夜`）、汉斯·季默、1990–2025 奥斯卡音乐获奖影片（《星际穿越》《盗梦空间》《泰坦尼克号》《燃情岁月》《阿凡达》《哈利·波特》《指环王》《放牛班的春天》《美丽人生》《爱乐之城》《登月第一人》《花木兰》《魔法满屋》《心灵奇旅》《奥本海默》等）、《星球大战》《复仇者联盟》《驯龙高手》《头脑特工队》《美食总动员》《传说之下》《塞尔达传说》《007》《碟中谍》《不能说的秘密》等 |
| **流行音乐** | 525 | 覆盖华语流行经典与欧美流行金曲，重点涵盖周杰伦（60 首）、陈奕迅（40 首）、林俊杰（38 首）、薛之谦（24 首）、许嵩（21 首）、五月天（20 首）、张杰（20 首）、李荣浩（19 首）、毛不易（19 首）、周深（19 首）、邓紫棋（18 首，含还原版《泡沫》）、王力宏（15 首）等歌手及 49 首欧美经典 |

所有 1979 个 `public/scores/*.json` 钢琴曲谱均按需懒加载，保证首屏体积轻量且加载迅速。

### 小提琴曲库（340 首）

| 分区 | 数量 | 代表曲目 |
| --- | :---: | --- |
| **启蒙音乐** | 108 | 小星星主题与变奏、欢乐颂、铃木第 1–3 册巴洛克舞曲、友谊地久天长（76 处双音）、茉莉花、凯尔特传统舞曲等 |
| **练习曲** | 481 | 帕格尼尼《24 首随想曲》14 首（含第 5 号、第 24 号与多音和弦）、克鲁采《42 首练习曲》10 首、沃尔法特 Op. 45、开塞 Op. 20、马扎斯 Op. 36、西特 Op. 32、顿特 Op. 37、施拉迪克双音与四音和弦练习等 |
| **古典音乐** | 463 | 巴赫六首无伴奏奏鸣曲与帕蒂塔 BWV 1001–1006（含《d 小调恰空》458 处三四音和弦）、维瓦尔第《四季》全套、泰勒曼《12 首无伴奏幻想曲》、门德尔松/贝多芬/柴可夫斯基协奏曲、萨拉萨蒂《流浪者之歌》、圣-桑《引子与回旋随想曲》《骷髅之舞》、蒙蒂《查尔达什舞曲》、里姆斯基-科萨科夫《野蜂飞舞》、何占豪/陈钢《梁祝小提琴协奏曲》、马思聪《思乡曲》、黄海怀《赛马》、阿炳《二泉映月》等 |
| **现代小提琴** | 24 | 戴安娜·邦切娃《紫色激情》《贝多芬病毒》、皮亚佐拉《自由探戈》、李闰珉《你的心河》、鲁多维科·艾奥迪《Experience》、Two Steps From Hell《勇气之心》、查理·丹尼尔斯《魔鬼来到佐治亚》、The Verve《苦甜交响曲》等 |
| **影视原声** | 184 | 久石让《人生的旋转木马》《那个夏天》《永远同在》《风之甬道》《幽灵公主》、约翰·威廉姆斯《辛德勒的名单》、加德尔《一步之遥》（`57 BPM`）、韦伯《歌剧魅影》、《星际穿越》《碟中谍》《权力的游戏》《加勒比海盗》《功夫熊猫》《空洞骑士》《原神：芙宁娜》《传说之下》等 |
| **流行音乐** | 525 | 周杰伦《青花瓷》、酷玩乐队《Viva La Vida》（210 处双音）、科恩《Hallelujah》、大卫·加勒特跨界代表曲（《克什米尔》《Nothing Else Matters》《November Rain》《Who Wants to Live Forever》）等 |

全部 340 个 `public/violin-scores/*.json` 均按需懒加载，完整统计、多音和弦核验指标与上游仓库许可详见 [docs/VIOLIN.md](docs/VIOLIN.md) 与 [docs/VIOLIN_SCORE_SOURCES.md](docs/VIOLIN_SCORE_SOURCES.md)。

### 吉他曲库（392 首）

| 分区 | 数量 | 代表曲目 |
| --- | :---: | --- |
| **启蒙音乐** | 108 | 索尔《入门练习曲 Op. 60》精选、卡鲁利《Op. 241 圆舞曲与行板》、巴赫/佩措尔德《G 大调小步舞曲》《e 小调小步舞曲》、绿袖子、友谊地久天长、美丽的梦神、勃拉姆斯《摇篮曲》等 |
| **练习曲** | 481 | **卡尔卡西《25 首渐进练习曲 Op. 60》（25/25 全集）**、索尔练习曲（含《月光练习曲 Op. 35 No. 22》）、朱利亚尼右手琶音练习曲、阿瓜多练习曲、塔雷加《e 小调练习曲》等 |
| **古典音乐** | 463 | 阿尔贝尼斯《阿斯图里亚斯（传奇）》《格拉纳达》、塔雷加《阿尔罕布拉宫的回忆》（轮指）《阿拉伯风格随想曲》《泪》《阿德丽塔》《大圆舞曲》、无名氏《爱的罗曼史》、巴里奥斯《大教堂》《最后的颤音》、巴赫《布列舞曲 BWV 996》《前奏曲 BWV 999》《琉特琴赋格 BWV 1000》、维拉-罗伯斯、横尾幸弘《樱花主题与变奏》等 |
| **现代指弹** | 26 | 罗兰·迪昂斯《皮革探戈》《摩羯座之梦》、安迪·麦基《Rylynn》《Ebon Coast》《Africa》、唐·罗斯《Bluefinger》、汤米·伊曼纽尔、切特·阿特金斯、皮埃尔·本苏桑等 |
| **影视原声** | 184 | 迈尔斯《短歌（猎鹿人主题 Cavatina）》、莫里康内《天堂电影院》《海上钢琴师：Playing Love》、尼诺·罗塔《教父：柔声倾诉》、曼西尼《月亮河》《粉红豹》、久石让《人生的旋转木马》《夏天》、植松伸夫《致扎纳尔坎德》《Eyes on Me》、武士桑版《随它吧》《千本樱》、《See You Again》《A Thousand Years》《My Heart Will Go On》《Unravel》《Secret Base》、《直到世界的尽头》、《向日葵的约定》等 |
| **流行音乐** | 525 | **华语流行与民谣指弹**（《老男孩》《那些年》《曾经的你》《蓝莲花》《成都》《安和桥》《斑马，斑马》《南山南》《同桌的你》《夜空中最亮的星》《海阔天空》《光辉岁月》《后来》《月亮代表我的心》《晴天》《青花瓷》《七里香》《稻香》《告白气球》《花海》《一路向北》《起风了》《小幸运》等）+ **欧美与全球热门指弹**（**1994 冰封地狱不插电完整版《加州旅馆》**、**《Despacito》原版与 Justin Bieber 版**、《Love Yourself》《Perfect》《Thinking Out Loud》《Yellow》《Fix You》《Wonderwall》《Counting Stars》《Faded》双版本、《All of Me》《Someone Like You》《Lemon》等） |

全部 392 个 `public/guitar-scores/*.json` 均按需懒加载（合计保留 68,245 处多弦同时发声和弦与 947 处完整六弦和弦），完整统计与上游仓库许可详见 [docs/GUITAR.md](docs/GUITAR.md) 与 [docs/GUITAR_SCORE_SOURCES.md](docs/GUITAR_SCORE_SOURCES.md)。

## 本地开发与构建

```bash
npm install
npm run dev          # 默认 http://localhost:5173
npm run build        # TypeScript 检查后生成生产构建 dist/
npm run preview      # 本地预览 dist/ 构建产物
npm test             # 运行钢琴、小提琴与吉他全量单元测试
npm run check:hands        # 全库钢琴手键几何位置核验
npm run check:violin-hands # 全库 340 首小提琴 3D 半透明双手碰撞与指间间距审计
npm run check:guitar-hands # 全库 392 首吉他 3D 双手碰撞与指间间距审计
npm run qa:check     # 钢琴曲库一致性、文档计数与文案套话静态检查
npm run qa:violin    # 小提琴曲库溯源、音域、网格精度、速度与复调统计核验
npm run qa:guitar    # 吉他曲库溯源、音域、网格精度、速度与多弦复调统计核验
```

## 快捷键说明

- **通用**：`Space` 播放 / 暂停、`R` 重新开始、`Esc` 关闭侧边抽屉
- **钢琴专区**：`Shift`（按住）踩下延音踏板、`A W S E D F T G Y H U J K O L P ;` 自由弹奏 `C4–E5`（也可直接点击/拖动 3D 琴键）
- **小提琴专区**：`1–4` 一键切换 `第三视角 / 第一视角 / 指板特写 / 运弓特写`、`← / →` 快退/快进 `2` 拍（按住 `Shift` 为 `4` 拍）、`A W S E D F T G Y H U J K O L P ;` 自由拉奏 `G3–B4`（也可直接点按 3D 指板弦位）
- **吉他专区**：`1–4` 一键切换 `第三视角 / 第一视角 / 指板特写 / 拨弦特写`、`← / →` 快退/快进 `2` 拍（按住 `Shift` 为 `4` 拍）、`A W S E D F T G Y H U J K O L P ;` 自由弹拨 `E3–G#4`（按住 `Shift` 降八度弹拨 `E2–G#3`，也可直接点击 3D 指板品位或音孔弦位）

## 文档与开源协议

- 本项目基于 [MIT License](LICENSE) 开源（Copyright © 2026 ypwhs）。仓库地址：<https://github.com/ypwhs/PianoVis>
- MIDI 键盘连接、跟弹练习与 iPad 接入说明：[docs/WEB_MIDI_PRACTICE.md](docs/WEB_MIDI_PRACTICE.md)
- 小提琴专区使用文档与多视角截图画廊：[docs/VIOLIN.md](docs/VIOLIN.md)
- 吉他专区使用文档与多视角截图画廊：[docs/GUITAR.md](docs/GUITAR.md)
- iOS 应用图文介绍与构建说明：[docs/IOS_APP.md](docs/IOS_APP.md)
- 小提琴曲目来源、复调指标与实录采样署名：[docs/VIOLIN_SCORE_SOURCES.md](docs/VIOLIN_SCORE_SOURCES.md)
- 吉他曲目来源、多弦复调指标与实录采样署名：[docs/GUITAR_SCORE_SOURCES.md](docs/GUITAR_SCORE_SOURCES.md)
- 多乐器代码复用、共用架构与工程规范：[docs/MULTI_INSTRUMENT_ARCHITECTURE.md](docs/MULTI_INSTRUMENT_ARCHITECTURE.md)
- 钢琴曲目与开源资源来源说明：[docs/SCORE_SOURCES.md](docs/SCORE_SOURCES.md)
- 钢琴乐谱录入、清洗与验收流程：[docs/SCORE_INGESTION_GUIDE.md](docs/SCORE_INGESTION_GUIDE.md)

## Star History

<a href="https://www.star-history.com/#ypwhs/PianoVis&Date">
 <picture>
   <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/svg?repos=ypwhs/PianoVis&type=Date&theme=dark" />
   <source media="(prefers-color-scheme: light)" srcset="https://api.star-history.com/svg?repos=ypwhs/PianoVis&type=Date" />
   <img alt="Star History Chart" src="https://api.star-history.com/svg?repos=ypwhs/PianoVis&type=Date" />
 </picture>
</a>
