# 曲目乐谱与开源资源来源说明（Score & Asset Sources）

本文档集中记录 PianoVis（3D 钢琴可视化演奏与指法教学）所引用的全部乐谱数据集、3D 模型与音源资源来源、数量统计及加工处理说明。

> **使用声明**：本项目收录的全部乐谱数据仅供个人钢琴学习、乐理研究与可视化演奏练习使用，不作任何商业用途。相关乐曲的词曲著作权归原作曲家、作词人及版权方所有。如有版权疑问或需移除指定曲目，请通过 GitHub Issue 联系仓库维护者处理。

---

## 一、曲库总览

当前版本共收录 **466 首** 曲目（5 首内置启蒙乐曲 + 461 份独立 JSON 乐谱）：

| 分类 | 数量 | 主要来源 |
| --- | ---: | --- |
| 启蒙音乐（Beginner） | 25 | 5 首内置编配 + `musetrainer/library` 4 首 + `POP909-Dataset` 经典儿歌 8 首 + `ya-luotao/dacapo` 8 首 |
| 练习曲（Etude） | 82 | `ya-luotao/dacapo`（MusicXML）+ Mutopia Project（`HOAI-droid/Pianooo`）+ `piano-midi.de` + `hsdllcw/everyonepiano-music-database`（车尔尼 599 新增 23 + 拜厄 101 新增 24） |
| 古典音乐（Classical） | 101 | `musetrainer/library` 41 首 + `piano-midi.de` / `ClassicalPianoMIDI-dataset` 60 首（首轮扩展 35 + 追加 25） |
| 影视与纯音乐（OST） | 38 | `Lynri-Watts/midi-model-fork` + `quangvu16/Piano-Led` 30 首 + `hsdllcw/everyonepiano-music-database` 8 首（全部为真实开源乐谱） |
| 华语流行音乐（Pop） | 220 | `music-x-lab/POP909-Dataset` 195 首（基础 45 + 扩展 150）+ `hsdllcw/everyonepiano-music-database` 25 首（陈奕迅专题 24 + 冯曦妤《A Little Love》1） |
| **合计** | **466** | **内置 5 首 + `public/scores/*.json` 461 份** |

---

## 二、启蒙与基础古典乐谱

### 1. 内置与 `musetrainer/library`（50 首）

- **内置启蒙乐曲（5 首）**：《铃儿响叮当》（`jingle-bells`）、《生日快乐》（`happy-birthday`）、《新年好》（`happy-new-year`）、《欢乐颂》（`ode-to-joy`）、《两只老虎》（`two-tigers`）——为项目内置教学编配，不依赖外部乐谱文件。
- **来源仓库**：[`musetrainer/library`](https://github.com/musetrainer/library)（MusicXML 格式），共 **45 首** 独立 JSON 乐谱：
  - **4 首启蒙与传统民谣**：《绿袖子》（`greensleeves`）、《钟声颂歌》（`carol-of-the-bells`）、《啊朋友再见》（`bella-ciao`）、《小星星十二段变奏曲》（`twinkle-variations`）。
  - **41 首基础古典与轻音乐经典**：覆盖巴洛克、古典主义、浪漫主义、印象派、拉格泰姆（Ragtime）与现代新世纪风格（巴赫、佩措尔德、帕赫贝尔、莫扎特、贝多芬、肖邦、李斯特、舒伯特、柴可夫斯基、勃拉姆斯、里姆斯基-科萨科夫、德彪西、萨蒂、乔普林、保罗·德·塞内维尔等）。

### 2. 启蒙曲库扩展（`beg-*.json`，+16 首）

- **目录与文件**：`public/scores/beg-*.json`、`src/data/catalog/beginnerExtraCatalog.ts`、`src/data/songDetailsBeginnerExtra.ts`
- **经典华语儿歌（8 首）**：源自 [`music-x-lab/POP909-Dataset`](https://github.com/music-x-lab/POP909-Dataset)（`MELODY + PIANO` 左右手音高有序非倒置分轨）：
  - `326`《小兔子乖乖》、`332`《小毛驴》、`333`《小燕子》、`447`《我的好妈妈》、`655`《白龙马》、`672`《祖国祖国我们爱你》、`760`《葫芦娃》、`909`《蓝精灵》。
- **公版经典小品与民谣（8 首）**：源自 [`ya-luotao/dacapo`](https://github.com/ya-luotao/dacapo)（MIT License，MusicXML 格式）：
  - 《奇异恩典》、《友谊地久天长》、《哦，苏珊娜》、《划船歌》、《g 小调小步舞曲 BWV Anh. 115》、《D 大调穆塞特舞曲 BWV Anh. 126》、舒曼《旋律 Op. 68 No. 1》、舒曼《士兵进行曲 Op. 68 No. 2》。

---

## 三、钢琴练习曲（`etude-*.json`，82 首）

- **目录与文件**：`public/scores/etude-*.json`、`src/data/catalog/etudeCatalog.ts`、`src/data/songDetailsEtude.ts`
- **来源汇总**：
  - [`ya-luotao/dacapo`](https://github.com/ya-luotao/dacapo)（MIT License，MusicXML，源自 IMSLP / Edition Peters 等公版乐谱）
  - **Mutopia Project** 公版 MIDI（经由 [`HOAI-droid/Pianooo`](https://github.com/HOAI-droid/Pianooo) 收录）
  - [`piano-midi.de`](http://www.piano-midi.de/)（镜像数据集仓库：[`cheriell/ClassicalPianoMIDI-dataset`](https://github.com/cheriell/ClassicalPianoMIDI-dataset)，SMF MIDI 格式）
  - [`hsdllcw/everyonepiano-music-database`](https://github.com/hsdllcw/everyonepiano-music-database)（经公开规范 [`emizuki/eop2midi`](https://github.com/emizuki/eop2midi) 无损解码，用于补充车尔尼 Op. 599 与拜厄 Op. 101）
- **教材与作曲家明细（共 82 首，全部校准为英皇 / 中国考级 1–10 级）**：
  - **拜厄（Ferdinand Beyer，27 首）**：原有 3 首 Op. 101 精选（源自 `ya-luotao/dacapo` MusicXML / IMSLP / Edition Peters c.1895）+ 新增 **24 首**（Op. 101 No. 42–106 核心里程碑，源自 `hsdllcw/everyonepiano-music-database` 经 `emizuki/eop2midi` 解码）。
  - **哈农（Charles-Louis Hanon，5 首）**：《钢琴练指法》第一部分 No. 1–5（`etude-hanon-1..5`，源自 Mutopia Project 公版 MIDI）。
  - **车尔尼（Carl Czerny，31 首）**：Op. 599 共 **24 首**（No. 11 源自 `ya-luotao/dacapo` MusicXML；No. 1–10、12–22、36、100 共 **23 首** 源自 `hsdllcw/everyonepiano-music-database` 经 `emizuki/eop2midi` 解码），以及 Op. 821 No. 1–5、Op. 840 No. 1–2（共 7 首，源自 Mutopia Project 公版 MIDI）。
  - **布格缪勒（Friedrich Burgmüller，13 首）**：Op. 100 No. 1、2（`ya-luotao/dacapo` MusicXML），Op. 100 No. 9、15（Mutopia Project MIDI），以及 Op. 109 No. 2、4、8、10、12、13、15、16、18（`piano-midi.de`）。
  - **克莱门蒂（Muzio Clementi，6 首）**：Op. 36 小奏鸣曲精选 6 个乐章（`etude-clem-36-*`，源自 `piano-midi.de`）。

---

## 四、扩展古典钢琴乐谱（`cls-*.json`，60 首）

- **来源数据库**：[`piano-midi.de`](http://www.piano-midi.de/)（镜像数据集仓库：[`cheriell/ClassicalPianoMIDI-dataset`](https://github.com/cheriell/ClassicalPianoMIDI-dataset)，SMF MIDI 格式）
- **目录与文件**：`public/scores/cls-*.json`、`src/data/catalog/classicalExtraCatalog.ts`、`src/data/songDetailsClassicalExtra.ts`、`src/data/catalog/classicalMoreCatalog.ts`、`src/data/songDetailsClassicalMore.ts`
- **首轮扩展（35 首，94,377 个音符）**：
  - **肖邦（Frédéric Chopin，9 首）**：《幻想即兴曲》（`cls-chpn-op66`）、《革命练习曲》（`cls-chpn-op10-e12`）、《黑键练习曲》（`cls-chpn-op10-e05`）、《冬风练习曲》（`cls-chpn-op25-e11`）、《英雄波兰舞曲》（`cls-chpn-op53`）、《华丽大圆舞曲》（`cls-chp-op18`）、《雨滴前奏曲 Op. 28 No. 15》（`cls-chpn-p15`）、《降 D 大调夜曲 Op. 27 No. 2》（`cls-chpn-op27-2`）、《葬礼进行曲 Op. 35 No. 3》（`cls-chpn-op35-3`）。
  - **贝多芬（Ludwig van Beethoven，4 首）**：《悲怆奏鸣曲 第一乐章》（`cls-pathetique-1`）、《悲怆奏鸣曲 第三乐章》（`cls-pathetique-3`）、《热情奏鸣曲 第一乐章》（`cls-appass-1`）、《华尔斯坦奏鸣曲 第一乐章》（`cls-waldstein-1`）。
  - **舒曼（Robert Schumann，3 首）**：《梦幻曲 Op. 15 No. 7》（`cls-scn15-7`）、《异国与异国人民》（`cls-scn15-1`）、《快乐的农夫》（`cls-scn68-10`）。
  - **舒伯特（Franz Schubert，3 首）**：《降 E 大调即兴曲 Op. 90 No. 2》（`cls-schuim-2`）、《降 G 大调即兴曲 Op. 90 No. 3》（`cls-schuim-3`）、《f 小调音乐瞬间 Op. 94 No. 3》（`cls-schumm-3`）。
  - **李斯特（Franz Liszt，2 首）**：《匈牙利狂想曲第二号》（`cls-liz-rhap02`）、《超技练习曲：鬼火》（`cls-liz-et-trans5`）。
  - **拉赫玛尼诺夫（Sergei Rachmaninoff，2 首）**：《升 c 小调前奏曲 Op. 3 No. 2》（`cls-rac-op3-2`）、《g 小调前奏曲 Op. 23 No. 5》（`cls-rac-op23-5`）。
  - **德彪西（Claude Debussy，2 首）**：《黑娃娃的步态舞》（`cls-debussy-cc-6`）、《贝加摩组曲前奏曲》（`cls-deb-prel`）。
  - **格里格（Edvard Grieg，2 首）**：《致春天 Op. 43 No. 6》（`cls-grieg-spring`）、《特罗尔德豪根的婚礼日》（`cls-grieg-wedding`）。
  - **门德尔松（Felix Mendelssohn，2 首）**：《威尼斯船歌 Op. 62 No. 5》（`cls-mnd-op62-5`）、《甜蜜的回忆》（`cls-mnd-op19-1`）。
  - **其他作曲家（6 首）**：克莱门蒂《C 大调小奏鸣曲 Op. 36 No. 1》（`cls-clementi-36-1`）、拉威尔《水之嬉戏》（`cls-rav-eau`）、勃拉姆斯《降 E 大调间奏曲 Op. 117 No. 1》（`cls-brahms-117-1`）、穆索尔斯基《图画展览会：漫步》（`cls-muss-1`）、辛丁《春之歌 Op. 32 No. 3》（`cls-sinding-spring`）、阿尔贝尼兹《探戈 Op. 165 No. 2》（`cls-alb-esp2`）。
- **追加扩展（25 首）**：
  - **肖邦（6 首）**：Op. 10 No. 1、Op. 25 No. 1、Op. 25 No. 12、Op. 27 No. 1、Op. 31、Op. 28 No. 7。
  - **柴可夫斯基（4 首）**：《四季》（六月《船歌》、十月《秋之歌》、十一月《雪橇》、四月《松雪草》）。
  - **贝多芬（3 首）**：《月光奏鸣曲 第二乐章》、《热情奏鸣曲 第三乐章》、《华尔斯坦奏鸣曲 第三乐章》。
  - **莫扎特（3 首）**：K. 331 第一乐章、K. 330 第一乐章、K. 545 第二乐章。
  - **格里格（2 首）**：《蝴蝶》（Butterfly）、《精灵之舞》（Elves' Dance）。
  - **舒伯特（2 首）**：即兴曲 Op. 90 No. 1、Op. 90 No. 4。
  - **巴赫（1 首）**：BWV 850；**李斯特（1 首）**：《马捷帕》（Mazeppa）；**德彪西（1 首）**：《博士步》（Dr. Gradus ad Parnassum）；**拉威尔（1 首）**：《水仙女 / 翁蒂娜》（Ondine）；**勃拉姆斯（1 首）**：狂想曲 Op. 79 No. 2。
- **数据转换与整理说明**：
  - 使用 Python 标准库解析原 SMF MIDI 中的速度变化、拍号、调号、CC64 延音踏板事件与力度曲线。
  - 优先保留原曲双音轨左右手分轨，多声部与踏板低音轨（如 `mendel_op19_1`、`grieg_spring`、`rac_op3_2`、`rav_eau`）单独归并校验，同时保留作曲家原意的双手交叉演奏段落。
  - 单手同时发声上限为 5 个音，音高限制在 `21..108`（88 键标准音域），力度归一化至 `0.15..1.0`，并自动生成 `1..5` 实用指法与 56 音预览谱条。
  - `cls-muss-1`（《漫步》）在进入下一段《侏儒》（Gnomus）前于第 `139.0` 拍干净裁切。

---

## 五、影视与纯音乐钢琴乐谱（`ost-*.json`，38 首）

- **目录与文件**：`public/scores/ost-*.json`、`src/data/catalog/modernPianoCatalog.ts`、`src/data/songDetailsModernPiano.ts`
- **真实来源汇总（共 38 首，全部源自公开开源乐谱，零自造旋律）**：
  1. **[`Lynri-Watts/midi-model-fork`](https://github.com/Lynri-Watts/midi-model-fork) 与 [`quangvu16/Piano-Led`](https://github.com/quangvu16/Piano-Led) 双轨 MIDI（30 首，41,820 个音符）**：
     - **DJ Okawari（1 首）**：《Flower Dance》（`ost-flower-dance`，2,332 个音符）。
     - **坂本龙一（Ryuichi Sakamoto，1 首）**：《Merry Christmas Mr. Lawrence》（`ost-merry-christmas-mr-lawrence`，2,032 个音符）。
     - **石进（Shi Jin，2 首）**：《夜的钢琴曲（经典选段）》（`ost-melody-of-the-night`，诚实节选自 `quangvu16/Piano-Led` 中 `en-Melody-of-the-Night-Full.mid` 第 794–1110 拍，因原套曲 MIDI 未附分首编号）、《花的微笑》（`ost-shi-jin-smile`，源自 `quangvu16/Piano-Led`）。
     - **吉卜力 / 久石让 & 木村弓（8 首）**：《永远同在 Always With Me》（`ost-always-with-me`）、《Summer》（`ost-summer`）、《那个夏天》（`ost-one-summers-day`）、《人生的旋转木马》（`ost-merry-go-round`）、《看得见海的街道》（`ost-ocean-view`）、《龙猫》（`ost-totoro`）、《阿席达卡传奇》（`ost-ashitaka`）、《生命之名》（`ost-name-of-life`）。
     - **李闰珉（Yiruma，3 首）**：《River Flows in You》、《Kiss the Rain》、《Maybe》。
     - **理查德·克莱德曼（Richard Clayderman，5 首）**：《水边的阿狄丽娜》、《秋日私语》、《童年的回忆》、《蓝色的爱》、《梁祝（钢琴版）》。
     - **电影配乐与新古典（5 首）**：汉斯·季默《星际穿越：玉米地追逐》、卢多维科·艾奥迪《白云》《Experience》、扬·提尔森《艾米丽圆舞曲》《另一个夏天的童谣》。
     - **动漫原声（5 首）**：《铃芽之旅》、《Sparkle（你的名字。）》、《Unravel》、《Orange（四月是你的谎言）》、《哀与悲》。
  2. **[`hsdllcw/everyonepiano-music-database`](https://github.com/hsdllcw/everyonepiano-music-database) 经 [`emizuki/eop2midi`](https://github.com/emizuki/eop2midi) 无损解码（8 首，6,805 个音符）**：
     - **石进（Shi Jin，4 首）**：《夜的钢琴曲五》（`ost-melody-of-the-night-5`，1,013 音符）、《夜的钢琴曲六》（`ost-melody-of-the-night-6`，954 音符）、《夜的钢琴曲四》（`ost-melody-of-the-night-4`，506 音符）、《夜的钢琴曲二》（`ost-melody-of-the-night-2`，497 音符）。
     - **DJ Okawari（1 首）**：《Luv Letter（情书）》（`ost-luv-letter`，2,073 音符）。
     - **久石让（Joe Hisaishi，1 首）**：《天空之城》（`ost-castle-in-the-sky`，984 音符）。
     - **坂本龙一（Ryuichi Sakamoto，2 首）**：《Energy Flow》（`ost-energy-flow`，677 音符）、《Aqua》（`ost-aqua`，701 音符）。
- **收录边界说明**：坂本龙一《Rain》未在公开开源仓库命中独立可靠的完整钢琴谱，故遵循“宁缺毋滥、零编造”原则暂不强行录入。

---

## 六、华语流行钢琴乐谱（`pop-*.json`，220 首）

### 1. `POP909-Dataset`（195 首）

- **来源数据集**：[`music-x-lab/POP909-Dataset`](https://github.com/music-x-lab/POP909-Dataset)（Wang et al., *POP909: A Pop-song Dataset for Music Arrangement Generation*, ISMIR 2020）
- **目录与文件**：`public/scores/pop-*.json`、`src/data/catalog/popCatalog.ts`、`src/data/catalog/popExtraCatalog.ts`、`src/data/songDetails.ts`、`src/data/songDetailsPopExtra.ts`
- **收录范围（共 195 首，309,174 个音符）**：
  - **基础曲目（45 首）**：周杰伦（23 首）、林俊杰（16 首）、陈奕迅（6 首：`pop-067` 不要说话、`pop-220` 十年、`pop-494` 无条件、`pop-609` 爱情转移、`pop-844` 阴天快乐、`pop-896` 可以了）。
  - **扩展曲目（150 首）**：覆盖 23 位华语歌手共 149 首（邓丽君 15、许嵩 10、王菲 9、梁静茹 8、薛之谦 8、林宥嘉 8、刘德华 8、张宇 8、蔡依林 7、张杰 7、张学友 6、张惠妹 6、李健 6、刘若英 6、张靓颖 6、田馥甄 5、张信哲 5、李荣浩 4、五月天 4、王力宏 4、毛不易 4、孙燕姿 3、陶喆 2），以及 `pop-712`《红玫瑰》（张碧晨翻唱版本，档案已明确标注原唱陈奕迅）。

### 2. 陈奕迅专题扩展（`pop-eason-*.json`，24 首）

- **来源数据库与解析工具**：[`hsdllcw/everyonepiano-music-database`](https://github.com/hsdllcw/everyonepiano-music-database)（源自 EveryonePiano 社区分享 `.eop` 谱库，无单独 LICENSE 文件），通过公开规范 [`emizuki/eop2midi`](https://github.com/emizuki/eop2midi) 的纯 Python 移植脚本无损解码为标准 MIDI 后转换为 PianoVis 乐谱（零自造音符）。
- **目录与文件**：`public/scores/pop-eason-*.json`、`src/data/catalog/popExtraCatalog.ts`、`src/data/songDetailsPopExtra.ts`
- **收录明细（共 24 首，31,194 个音符；陈奕迅名下合计 30 首）**：
  - `pop-eason-fushishanxia`《富士山下》（2,634 音符，独立华彩独奏编配，区别于 `pop-609`《爱情转移》1,608 音符）、`pop-eason-k-song-king`《K歌之王》、《浮夸》（`fukua`）、《孤勇者》（`guyongzhe`）、《好久不见》（`long-time-no-see`）、《淘汰》（`elimination`）、《最佳损友》（`best-friend`）、《你的背包》（`your-backpack`）、《稳稳的幸福》（`steady-happiness`）、《单车》（`bike`）、《红玫瑰（陈奕迅原版）》（`red-rose`）、《我们》（`us`）、《陪你度过漫长岁月》（`companion`）、《让我留在你身边》（`stay-with-me`）、《圣诞结》（`christmas`）、《人来人往》（`people-come-and-go`）、《一丝不挂》（`unattached`）、《苦瓜》（`bitter-melon`）、《倾城》（`qingcheng`）、《Lonely Christmas》（`lonely-christmas`，拍号修正为 `4/4`）、《兄妹》（`xiongmei`）、《你给我听好》（`nigeiwotinghao`）、《婚礼的祝福》（`hunlidezhufu`）、《岁月如歌》（`suiyueruge`）。
- **加工与校验**：全部 24 首满足 `firstBeat === 0.0`、`pickupBeats === 0`、0 左右手倒置/重叠交叉、单手并发 ≤ 5、跨度 ≤ 13 半音、MIDI `21..108`、力度 `0.15..1.0`、指法 `1..5`、`tempoMarking` 100% 对齐双语词表。

### 3. 其他点名流行曲目（`pop-fiona-a-little-love`，1 首）

- **来源与解析**：[`hsdllcw/everyonepiano-music-database`](https://github.com/hsdllcw/everyonepiano-music-database)（`流行/A Little Love-冯曦妤/`），经 [`emizuki/eop2midi`](https://github.com/emizuki/eop2midi) 无损解码。
- **明细**：冯曦妤（Fiona Fung）《A Little Love》（`pop-fiona-a-little-love`，1,510 个音符，`80 BPM` `Andante`，`F 大调 (1♭)`，`4/4`，`260.0` 拍，6 级；`firstBeat === 0.0`、0 左右手倒置/重叠交叉、单手并发 ≤ 4、跨度 ≤ 12）。

---

## 七、通用谱面清洗与质量校验

对全部乐谱（合计 **461 份** 独立 JSON 乐谱 + 5 首内置编配 = **466 首**）统一执行了以下清洗与校验流程：

1. **整小节前导空白与尾随静音裁剪（Leading/Trailing Silence Trim）**：
   - 针对原有 275 份乐谱执行整小节（`shiftMeasures * beatsPerMeasure`）偏移清洗，共裁剪 **37 首**（36 首前导空小节 + 1 首尾随长静音，完整保留弱起拍 `pickupBeats` 与小节强弱拍对齐，同步更新 `pedalEvents`、`dynamics`、`totalBeats` 与预览谱条 `previewNotes`）。
   - 典型示例：`pop-434`《我总是一个人在练习一个人》（`-28.0` 拍 / 7 个空小节）、`pop-495`《日不落》（`-20.0` 拍 / 5 个空小节）、`pop-172` / `pop-209` / `pop-386`（各 `-12.0` 拍 / 3 个空小节）、`pop-896`《可以了》（`-8.0` 拍 / 2 个空小节）、`pop-844`《阴天快乐》（`-4.0` 拍 / 1 个空小节）、`swan-lake`《天鹅湖》（裁剪尾随静音，`totalBeats` `128 → 112`）。
   - 全部新增曲目（第 3 轮 76 + 第 4 轮 30 + 陈奕迅专题 24 + 练习曲扩展 47 + OST 补齐 8 + 冯曦妤《A Little Love》1）均在生成阶段保证 **0 个前导空小节**；同时对原有 381 份谱面完成 `pickupBeats > 0 && firstBeat > 0` 与前导微抖动归零清洗（跳过 `mxl-beethoven-symphony-5`、`mxl-clair-de-lune`、`mxl-la-campanella` 3 首 MusicXML 刻意前休止曲目）。
2. **音高有序的左右手分离**：在全量 195 首流行乐谱及 8 首 POP909 儿歌中实施动态音高排序分轨（保证同时及重叠时窗内满足 `max(left.midi) <= min(right.midi)`），彻底消除男声低音旋律与左手伴奏倒置引起的“手部重叠/打架”现象（校验结果：同时刻倒置为 `0`，延音重叠交叉为 `0`），单手并发上限 5 音，新增流行曲目单手跨度控制在 `14` 半音以内。
3. **人体工学指法与边界约束**：分轨后统一重算舒适的 `1..5` 指法编号，音高严格限定在 `21..108`，力度归一化至 `0.15..1.0`，零 `NaN` / `inf` / 负时间戳。
4. **倍速与调性校准**：对原数据集中出现半拍记谱（Half-time）的曲目（如 `pop-609`、`pop-296`、`pop-304`、`pop-386`、`pop-462`、`pop-580`）统一进行 2× 节拍缩放与 BPM 修正；核校与实际主和弦走向不符的相对大小调标签（如 `pop-067` `B` 大调、`pop-494` `C` 大调），并通过音高直方图与终结和弦核验修正 `beginnerExtraCatalog.ts` 中 9 首启蒙曲目的错标调号（包括 `beg-donkey`《小毛驴》`F 大调 → D♭ 大调 (5♭)`）。
5. **速度术语与元数据清理**：全部 466 首曲目的 `tempoMarking` 均与 `src/utils/musicTheory.ts` 的双语词表一一对应；清理全部 `names.popular` 中的专辑标签与宣传词，仅保留真实别名（如《十年》→《明年今日（粤语原版）》），并逐条核验歌词引用、专辑名称与发行年份。
6. **英皇 / 中国考级 1–10 级定级与纯英文元数据**：全库 466 首曲目完成 `1..10` 级难度校准（按考级锚点 + 谱面客观指标），并建立按需懒加载的纯英文零中文元数据分片（`songMetaEnCore.ts` 95 首、`songMetaEnClassical.ts` 158 首、`songMetaEnOst.ts` 112 首、`songMetaEnPopExtra.ts` 101 首）。

---

## 八、3D 手模与钢琴音源

| 资源 | 来源 | 协议 / 授权 | 用途 |
| --- | --- | --- | --- |
| 通用 25 骨骼 3D 手模（`left.glb`、`right.glb`） | [`@webxr-input-profiles/assets`](https://github.com/immersive-web/webxr-input-profiles) | **MIT License** | 3D 半透明双手与逐指逆运动学（Inverse Kinematics, IK）指法演示（存放于 `public/models/hands/`） |
| Salamander Grand Piano 三角钢琴采样音源 | [`tonejs.github.io/audio/salamander/`](https://tonejs.github.io/audio/salamander/)（采样制作：Alexander Holm） | **CC-BY-3.0** | 演奏厅分层按需加载的 30 键位真实三角钢琴多采样音频（无网络或加载期间自动无缝降级至 Web Audio 合成钢琴） |

---

## 九、项目开源协议

PianoVis 源代码本身基于 **MIT License** 开源发布，详见仓库根目录 [`LICENSE`](../LICENSE)。上述第三方乐谱、3D 模型与音源仍各自遵循其原始许可协议与版权声明。
