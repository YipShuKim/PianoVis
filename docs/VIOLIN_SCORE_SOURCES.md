# 小提琴曲目乐谱与开源资源来源说明（Violin Score Sources & Polyphony Audit）

本文档集中记录 PianoVis 小提琴专区（`/violin`）所收录的全部小提琴独奏与第一小提琴（Violin I）开源乐谱仓库、许可证状态、分类数量统计、多声部和弦（双音 / 三音和弦 / 四音和弦）核验指标及解析规范。使用说明、快捷键与多视角界面截图画廊请见 [小提琴专区使用文档与界面画廊](VIOLIN.md)。

> **使用声明**：小提琴专区收录的全部乐谱均源自公开开源数字乐谱仓库与公有领域学术语料库，仅供个人小提琴学习、把位弓法研究与三维可视化演奏练习使用，不作任何商业用途。全部谱面均完整保留原谱多声部双音与三、四音和弦，严禁使用音频自动转谱、严禁简化单音化或从钢琴谱抽离单旋律。如有版权疑问或需移除指定曲目，请通过 GitHub Issue 联系仓库维护者处理。

---

## 一、小提琴曲库分类与复调多音总览（340 首）

当前版本小提琴专区共收录 **340 首** 经逐曲质量核验的完整小提琴作品（总计 **212,831 个音符**，其中 **188 首** 含真实双音或多音和弦，共保留 **20,722 处同时发声和弦**）：

| 分类 | 曲目数 | 单曲音符数（最少 / 中位 / 最多） | 含多音作品数 | 双音（2-Note Stops） | 三/四音和弦（3/4-Note Chords） | 最高同时发声数 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 启蒙（`beginner`） | 60 | 34 / 134 / 798 | 11 | 114 | 7 | 3 |
| 练习曲（`etude`） | 60 | 162 / 664 / 3,045 | 48 | 9,635 | 1,113 | 4 |
| 古典（`classical`） | 129 | 63 / 624 / 5,137 | 84 | 4,787 | 1,884 | 4 |
| 现代（`modern`） | 24 | 92 / 277 / 1,266 | 11 | 526 | 62 | 4 |
| 影视原声（`ost`） | 40 | 107 / 321 / 891 | 21 | 1,391 | 206 | 4 |
| 流行（`pop`） | 27 | 127 / 411 / 1,423 | 13 | 910 | 87 | 4 |
| **合计** | **340** | **34 / 427 / 5,137** | **188** | **17,363** | **3,359** | **4** |

- **数据目录与代码切分**：
  - 谱面 JSON：`public/violin-scores/{vbg,vet,vcl,vmp}-*.json`（共 340 份，按需通过 `loadViolinScoreJsonCached` 缓存加载，无首屏体积负担）
  - 分类目录：`src/data/violin/catalog/{beginnerCatalog,etudeCatalog,classicalCatalog,modernOstPopCatalog}.ts`，由 `src/data/violin/violinCatalog.ts` 统一汇总导出 `VIOLIN_CATALOG`
  - 溯源字段：每一份 JSON 与目录条目均记录外部仓库标识 `sourceRepo` 与上游精确文件路径 `sourceFile`

---

## 二、外部开源乐谱仓库与许可证汇总

| 上游开源仓库 / 语料库 (`sourceRepo`) | 收录曲数 | 原始格式 | 许可证 / 版权属性 | 代表曲目与覆盖分类 |
| --- | ---: | --- | --- | --- |
| [`Lynri-Watts/midi-model-fork`](https://github.com/Lynri-Watts/midi-model-fork) | 70 | `.mid` | 开源学术研究数据集（GM 40/41/44/45/48 弦乐声部） | `classical`、`etude`、`modern`、`ost`、`pop`：萨拉萨蒂《流浪者之歌》Op. 20、圣-桑《引子与回旋随想曲》Op. 28 与《骷髅之舞》Op. 40、帕格尼尼《第 5 号随想曲》、肖邦/米尔斯坦《升 c 小调第 20 号夜曲》、里姆斯基-科萨科夫《野蜂飞舞》、格里格《山魔王的宫殿》、查理·丹尼尔斯《魔鬼来到佐治亚》、久石让《人生的旋转木马》《那个夏天》、约翰·威廉姆斯《辛德勒的名单》、加德尔《一步之遥》、皮亚佐拉《自由探戈》、李闰珉《你的心河》、戴安娜·邦切娃/BanYa《贝多芬病毒》、《碟中谍主题曲》《钟声颂歌》《功夫熊猫组曲》《传说之下：瀑布》等 |
| [`MutopiaProject/MutopiaProject`](https://github.com/MutopiaProject/MutopiaProject)（含 `MutopiaProject` FTP 镜像） | 55 | `.mid` | Public Domain / CC0 / CC BY-SA | `classical`（41 首）、`beginner`（10 首）、`etude`（4 首）：维瓦尔第《四季》全套独奏主小提琴、巴赫小提琴协奏曲 BWV 1041–1043 与《G 弦上的咏叹调》、帕赫贝尔《卡农》、贝多芬《克鲁采奏鸣曲》与 D 大调协奏曲 Op. 61、柴可夫斯基 D 大调协奏曲 Op. 35、帕格尼尼第 1/2 号随想曲、里丁格 b 小调协奏曲 Op. 35 全三乐章、1684《The Division Violin》巴洛克变奏练习曲 |
| [`salu133445/bach-violin-dataset`](https://github.com/salu133445/bach-violin-dataset) | 27 | `.mxl` | 公有领域作品开源符号音乐语料库 | `classical`：J. S. 巴赫《六首无伴奏小提琴奏鸣曲与帕蒂塔》BWV 1001–1006 核心乐章全集（含 d 小调《恰空》BWV 1004 计 3,100 音符 / 458 处三四音和弦、C 大调《赋格》BWV 1005 计 580 处和弦、g 小调/a 小调赋格、E 大调《前奏曲》BWV 1006 等） |
| `presto.fuzzylogic.co.za/etudes` | 25 | `.musicxml` | CC0 1.0 / CC BY-SA 4.0（IMSLP 数字化排版谱） | `etude`：沃尔法特 Op. 45（6 首）、开塞 Op. 20（6 首）、马扎斯 Op. 36 第一至三册复调双音练习曲（8 首）、西特 Op. 32 把位练习曲（4 首）、施拉迪克第一册双音与四音和弦终章（1 首） |
| [`crescendoacademyec/inicio`](https://github.com/crescendoacademyec/inicio) | 23 | `.musicxml` | 公有领域曲目教学排版（显式 `Violín` 谱表） | `beginner`：《小星星主题与变奏》、铃木第 1–3 册公有领域古典舞曲与民谣（巴赫加沃特/布列/穆塞特、亨德尔《犹大·马卡比》合唱、舒曼《快乐的农夫》、博凯里尼《小步舞曲》、德沃夏克《幽默曲》、勃拉姆斯《摇篮曲》等） |
| [`lemonzi/caprice-studio`](https://github.com/lemonzi/caprice-studio) | 15 | 数字化净版谱 JSON | 公有领域净版（G. Schirmer 1894/1902、Ricordi 1922） | `etude`：克鲁采《42 首练习曲》10 首里程碑（含 No. 2、No. 13 换弦、No. 24 八度、No. 32–34 双音与 No. 42 无伴奏赋格）、顿特 Op. 37（3 首）、恩里科·波罗《30 首双音练习曲》（2 首） |
| [`OpenScore/StringQuartets`](https://github.com/OpenScore/StringQuartets) | 14 | `.mxl` | CC0 1.0 Universal | `classical`：莫扎特（K. 387《春》、K. 458《狩猎》、K. 465《不协和音》）、海顿（《云雀》《五度》《皇帝》《日出》）、贝多芬（Op. 18/4、Op. 59/3《拉祖莫夫斯基》终曲赋格）、舒伯特《死神与少女》、鲍罗丁《夜曲》、柴可夫斯基《如歌的行板》、勃拉姆斯、德彪西弦乐四重奏第一小提琴声部 |
| [`nctamer/violin-etudes`](https://github.com/nctamer/violin-etudes) | 13 | 符号事件表 `.csv` | 开源学术小提琴练习曲符号语料库 | `etude`：帕格尼尼《24 首随想曲》Op. 1 完整复调曲目 13 首（含 No. 3、No. 4 计 1,111 处和弦、No. 7、No. 9《狩猎》、No. 13《魔鬼的笑声》、No. 14、No. 16、No. 18、No. 24《主题与十一变奏及终曲》计 1,708 音符 / 261 处和弦） |
| [`ptigas/markovjam`](https://github.com/ptigas/markovjam) | 13 | `.xml` (MusicXML 2.0) | 开源研究语料库（独立小提琴分谱） | `modern`、`ost`、`pop`：亚历山大·雷巴克《Fairytale》（100 处双音）、《权力的游戏》主题曲、《加勒比海盗：He's a Pirate》（142 处双音）、《神探夏洛克》、《四月是你的谎言：光るなら》、科恩《Hallelujah》（四音和弦）、酷玩乐队《Viva La Vida》（210 处双音）等 |
| [`cuthbertLab/music21`](https://github.com/cuthbertLab/music21) | 12 | `.abc` | BSD-3-Clause / 公有领域传统民谣集 | `beginner`：1883《Ryan's Mammoth Collection》北美小提琴舞曲集、1903《O'Neill's Music of Ireland》爱尔兰吉格与里尔舞曲，以及江苏扬州传统民谣《茉莉花》 |
| [`bel28kent/telemann`](https://github.com/bel28kent/telemann) | 12 | `.krn` (Humdrum `**kern`) | 公有领域学术数字化乐谱 | `classical`：泰勒曼《12 首无伴奏小提琴幻想曲》TWV 40:14–25 全套代表乐章（完整保留巴洛克多声部赋格与三、四音和弦） |
| [`bitmidi.com`](https://bitmidi.com) | 11 | `.mid` | 公开社区标准 MIDI 档案（独立弦乐与独奏轨） | `classical`、`modern`、`ost`、`pop`：舒伯特《圣母颂》D. 839、The Verve《苦甜交响曲》、齐柏林飞艇《克什米尔》、Metallica《Nothing Else Matters》、枪炮与玫瑰《November Rain》（244 处多音和弦）、Queen《Who Wants to Live Forever》、韦伯《歌剧魅影》（181 处多音和弦）、久石让《永远同在》《风之甬道》《幽灵公主》、《上古卷轴 5：龙裔主题曲》 |
| [`GCraftsman/pd-score-corpus`](https://github.com/GCraftsman/pd-score-corpus) | 7 | `.mid` | CC0 1.0（PDMX 公有领域音乐集） | `classical`：门德尔松《e 小调小提琴协奏曲》Op. 64 第一乐章（3,634 音符 / 160 处和弦）、勃拉姆斯《第五号匈牙利舞曲》、柴可夫斯基《天鹅湖》第二幕白天鹅小提琴独奏、科雷利复调吉格舞曲、巴赫/古诺《圣母颂》等 |
| [`Tsung-Ping/Violin-Fingering-Generation`](https://github.com/Tsung-Ping/Violin-Fingering-Generation) | 7 | 符号小提琴指法集 `.csv` | 开源小提琴指法学术数据集（TNUA） | `classical`：埃尔加《爱的礼赞》Op. 12、莫扎特《G 大调第三小提琴协奏曲》K. 216（第一、三乐章）、贝多芬《春之奏鸣曲》Op. 24 第一乐章与 Op. 30 No. 1 变奏乐章、邓雨贤《望春风》与《雨夜花》 |
| [`thewildwestmidis/midis`](https://github.com/thewildwestmidis/midis) | 7 | `.mid` | 开源 MIDI 公开曲库（独立 GM 40 `Violin` 轨） | `classical`、`modern`、`ost`：蒙蒂《查尔达什舞曲》（Csárdás，1,017 音 / 18 处和弦）、Two Steps From Hell《勇气之心》、《星际穿越：无暇顾及》（146 处双音）、《空洞骑士：螳螂领主》与《大黄蜂》、《原神：世界皆舞台（芙宁娜）》、《OMORI：终章二重奏》 |
| [`baobach/abc_search`](https://github.com/baobach/abc_search) | 6 | `.abc` | 开源传统民谣与巴洛克小品 ABC 语料 | `beginner`：戈塞克《D 大调加沃特》（13 处双音/三音和弦）、韦伯《猎人合唱》、贝多芬《G 大调小步舞曲 WoO 10 No. 2》、亨德尔《布列舞曲》、《奇异恩典》、《斯卡布罗集市》 |
| [`eat-sleep-code-repeat-it/mumupu`](https://github.com/eat-sleep-code-repeat-it/mumupu) | 4 | `.jps` (简谱符号谱) | 开源社区数字乐谱仓库 | `classical`：何占豪/陈钢《梁祝小提琴协奏曲》（G 大调引子与爱情主题独奏全段，352 音）、马思聪《思乡曲》（1937）、娄树华《渔舟唱晚》、刘天华《良宵》 |
| [`hsdllcw/everyonepiano-music-database`](https://github.com/hsdllcw/everyonepiano-music-database) | 4 | `.eop` (经公开规范无损解码) | MIT License | `classical`、`modern`、`pop`：戴安娜·邦切娃《紫色激情（Purple Passion）》（a 小调 150 BPM，982 音 / 20 处双音）、黄海怀《赛马》（545 音 / 47 处双音）、阿炳《二泉映月》、周杰伦《青花瓷》小提琴版 |
| [`syntithenai/abc2book`](https://github.com/syntithenai/abc2book) | 3 | `.abc` | 开源凯尔特传统小提琴曲集（John Chambers Tunebook） | `beginner`：《伦敦德里小调（丹尼男孩）》《柳园畔》《爱丁堡之花》 |
| [`DIYgod/fiddlehead-library`](https://github.com/DIYgod/fiddlehead-library) | 2 | `.abc` | CC0 1.0 Universal | `beginner`：贝多芬《欢乐颂（小提琴版）》、李叔同/奥德威《送别》 |
| [`Bill-Gray/abc`](https://github.com/Bill-Gray/abc) | 2 | `.abc` | 开源北美小提琴双音舞曲谱库 | `beginner`：《友谊地久天长》（76 处三度/六度双音编配）、《The Mason's Apron》（16 处空弦持续低音双音） |
| [`jukedeck/nottingham-dataset`](https://github.com/jukedeck/nottingham-dataset) | 2 | `.abc` | 公有领域英伦传统舞曲集 | `beginner`：《水手号子舞曲（The Sailor's Hornpipe）》《丰收家园号子舞曲》 |
| [`rajeshprasanth/Violin-Etudes`](https://github.com/rajeshprasanth/Violin-Etudes) | 2 | `.musicxml` | 公有领域（源自 IMSLP #585323） | `etude`：丹克拉《36 首旋律练习曲》Op. 84 No. 1 与 No. 6 |
| [`craigsapp/vivaldi-op6`](https://github.com/craigsapp/vivaldi-op6) | 1 | `.krn` (Humdrum `**kern`) | CC BY 4.0 / 公有领域乐谱 | `classical`：维瓦尔第《g 小调小提琴协奏曲》Op. 6 No. 1, RV 324 第一乐章主小提琴 |
| `wikimedia-commons/Antoni-Stewart` | 1 | `.mid` | CC BY-SA 4.0（Wikimedia Commons） | `classical`：萨拉萨蒂《引子与塔兰泰拉》Op. 43（1,869 音符 / 210 处双音及四音和弦） |
| `tedmuller.us/Piano/Meditation` | 1 | `.xml` (MusicXML) | 公有领域作品数字化分谱 | `classical`：马斯奈《泰伊斯冥想曲》（D 大调小提琴独奏声部，323 音符） |
| [`baojie/violin`](https://github.com/baojie/violin) | 1 | `.abc` | 公有领域古典小提琴 ABC 谱库 | `classical`：塞萨尔·弗兰克《A 大调小提琴奏鸣曲》第一乐章（9/8 拍，311 音） |

---

## 三、多格式解析与质量核验标准

所有小提琴曲目均由 `scripts/violin_score_parser.mjs`（零第三方依赖，支持 SMF Type 0/1 `.mid`、MusicXML `.xml`/`.musicxml`、压缩 `.mxl`、Humdrum `**kern` `.krn`、ABC `.abc` 五种原生符号格式）统一解析，并通过 `scripts/violin_qa_check.mjs` 与 `scripts/violin_scores.test.mjs` 自动化核验：

1. **音域严格落在小提琴实体指板范围**：100% 音符满足 `55 <= midi <= 100`（G3 空弦至 E 弦高把位 E7），并与钢琴曲库 `src/data/songSlugs.ts` 保持 **零 ID / Slug 冲突**。
2. **节奏网格精度**：全库 340 首曲目全部满足 `offGrid < 2%`（十六分/三十二分音符与三连音/六连音合法音乐时值网格），保留原谱弱起小节（`pickupBeats`）、拍号变换（`timeSignatureChanges`）与表情力度标记（`dynamics`）。
3. **100% 真实多声部与双音保留**：解析器对同时发声的 2、3、4 音和弦不做单音化削减，指法规划引擎（`planViolinPerformance`）保证同一时刻和弦各音严格分配在不同琴弦（G/D/A/E 零同弦冲突），3/4 音和弦按低弦至高弦弧形过弦时序（`chordRollOffsetMs`）驱动三维运弓与单行高音谱表多音排版（`ViolinSheetMusicView`）。
4. **双语曲目导览与练习提示**：340 首曲目均配备针对小提琴把位、换弦平面、双音音准与弓法控制的原创中英文 `detailedIntro` / `detailedIntroEn` 与 `practiceTips` / `practiceTipsEn`，零模板套话。

---

## 四、自托管真实独奏小提琴录音采样与赫姆霍兹运弓物理引擎

为真实还原不同弓速、弓段配重与过弦接触点下的小提琴声学响应，小提琴专区采用 **真实独奏小提琴多采样录音 + 赫姆霍兹（Helmholtz）运弓物理包络引擎** 全自托管架构（零外部 CDN 请求）：

1. **真实独奏小提琴录音多采样库（`public/audio/violin/*.mp3`）**：
   - **采样音位（15 音覆盖 G3–C7）**：`G3`、`A3`、`C4`、`E4`、`G4`、`A4`、`C5`、`E5`、`G5`、`A5`、`C6`、`E6`、`G6`、`A6`、`C7`（按小三度/大三度密集分布，任意音高最大变调幅度不超过 `±2` 半音，避免共振峰偏移失真）。
   - **来源与开源许可**：源自开源乐器录音采样集 [`nbrosowsky/tonejs-instruments`](https://github.com/nbrosowsky/tonejs-instruments)（`samples/violin/`），遵循 **Creative Commons Attribution 3.0 Unported（CC BY 3.0）** 许可，署名说明详见 `public/audio/violin/ATTRIBUTION.md`。
   - **本地声学预处理**：裁剪前端无效静音并保留约 10 ms 自然松香擦弦起音，确保低延迟准拍发声；全音域 15 音按 RMS 响度均衡对齐，消除跨弦与跨八度音量跳变。
2. **弓速—响度—音色耦合模型（`src/utils/violinBowPhysics.ts` & `src/audio/violinAudio.ts`）**：
   - 音频引擎与三维弓杆渲染（`ViolinBow3D`）共享同一物理计算函数 `computeViolinBowPhysics`：单弓可用弓毛行程受限于物理弓长上限（`<= 0.88`），长时值慢弓因弓速下降自然衰减弦振动能量与高频泛音亮度（`speedLoudnessFactor` / `speedBrightnessFactor`），下弓（弓根至弓尖）呈现自然臂重渐弱而上弓（弓尖至弓根）自然渐强，并随力度与弓速动态调节近琴码（`sul ponticello`）与近指板（`sul tasto`）触弦位置。
