# 曲目乐谱与开源资源来源说明（Score & Asset Sources）

本文档集中记录 PianoVis（3D 钢琴可视化演奏与指法教学）所引用的全部乐谱数据集、3D 模型与音源资源来源、数量统计及加工处理说明。

> **使用声明**：本项目收录的全部乐谱数据仅供个人钢琴学习、乐理研究与可视化演奏练习使用，不作任何商业用途。相关乐曲的词曲著作权归原作曲家、作词人及版权方所有。如有版权疑问或需移除指定曲目，请通过 GitHub Issue 联系仓库维护者处理。

---

## 一、曲库总览

当前版本共收录 **1979 首** 钢琴曲目（全部 1979 份均统一存于 `public/scores/*.json`；已全部移除 GPL-3.0 来源乐谱，保留全部流行/影视/现代曲目）：

| 分类 | 数量 | 主要来源 |
| --- | ---: | --- |
| 启蒙音乐（Beginner） | 108 | `ypwhs/PianoVis` 教学编配 5 首 + `musetrainer/library` 4 首 + `POP909-Dataset` 经典儿歌 8 首 + `ya-luotao/dacapo` 14 首 + `hsdllcw/everyonepiano-music-database` 56 首 + `inq-OS/pianor` 2 首 + `HOAI-droid/Pianooo` 10 首 + Mutopia Project 9 首 |
| 练习曲（Etude） | 481 | `ya-luotao/dacapo` + `kimyir111/PPP`（CC0/PD） + `inq-OS/pianor`（MIT/CC0） + Mutopia Project（含 `HOAI-droid/Pianooo`） + `piano-midi.de` + `hsdllcw/everyonepiano-music-database` + `pianoml.org` + `wwelder/fur-elise` + `ArturoBarrios/MusicClassification` + `humdrum-tools/inventions` + `craigsapp/scarlatti-keyboard-sonatas` |
| 古典音乐（Classical） | 463 | `musetrainer/library` 37 首 + `piano-midi.de` / `ClassicalPianoMIDI-dataset` 181 首 + Mutopia Project 17 首 + `hsdllcw/everyonepiano-music-database` 27 首 + `humdrum-tools/bach-wtc` 92 乐章 + `pl-wnifc/humdrum-chopin-first-editions` + `craigsapp` Humdrum `**kern` 24 首 |
| 现代钢琴（Modern Piano） | 218 | 马克西姆、神秘园、李闰珉、班得瑞、DJ Okawari、高至豪 Pianoboy、雅尼、凯文·科恩、布莱恩·克莱恩、乔治·温斯顿、阿南亮子、奥拉维尔·阿纳尔兹、马克斯·里希特、乔恩·施密特、石进、理查德·克莱德曼、艾奥迪、喜多郎、坂本龙一、林海、久石让、The Daydream、July、S.E.N.S.、格什温、拉赫玛尼诺夫、皮亚佐拉、拉威尔、圣桑、沃洛多斯等（`everyonepiano-music-database` + `lucasnfe/adl-piano-midi` + `Lynri-Watts/midi-model-fork` + `quangvu16/Piano-Led` + `ypwhs/PianoVis`） |
| 影视原声（OST） | 184 | `Lynri-Watts/midi-model-fork` + `quangvu16/Piano-Led` + `hsdllcw/everyonepiano-music-database`（含汉斯·季默、1990–2025 奥斯卡音乐奖影片、《007》《碟中谍》《星球大战》《红色警戒3》《不能说的秘密》《海上钢琴师》《你的名字。》《言叶之庭》《爱乐之城》《魔法满屋》《花木兰》《传说之下》《塞尔达传说》等） |
| 华语与欧美流行（Pop） | 525 | `music-x-lab/POP909-Dataset` 205 首 + `hsdllcw/everyonepiano-music-database` 308 首 + `quangvu16/Piano-Led` 6 首 + `lucasnfe/adl-piano-midi` 6 首 |
| **合计** | **1979** | **全部统一存于 `public/scores/*.json`（1979 份）** |

---

## 二、启蒙与基础古典乐谱

### 1. 入门教学编配与 `musetrainer/library`（50 首）

- **入门教学编配（5 首，存于 `public/scores/*.json`）**：《铃儿响叮当》（`jingle-bells`）、《生日快乐》（`happy-birthday`）、《新年好》（`happy-new-year`）、《欢乐颂》（`ode-to-joy`）、《两只老虎》（`two-tigers`）——为项目教学编配，与其余曲目使用完全统一的目录与 JSON 乐谱结构。
- **来源仓库**：[`musetrainer/library`](https://github.com/musetrainer/library)（MusicXML 格式），共 **45 首** 独立 JSON 乐谱：
  - **4 首启蒙与传统民谣**：《绿袖子》（`greensleeves`）、《钟声颂歌》（`carol-of-the-bells`）、《啊朋友再见》（`bella-ciao`）、《小星星十二段变奏曲》（`twinkle-variations`）。
  - **41 首基础古典与轻音乐经典**：覆盖巴洛克、古典主义、浪漫主义、印象派、拉格泰姆（Ragtime）与现代新世纪风格（巴赫、佩措尔德、帕赫贝尔、莫扎特、贝多芬、肖邦、李斯特、舒伯特、柴可夫斯基、勃拉姆斯、里姆斯基-科萨科夫、德彪西、萨蒂、乔普林、保罗·德·塞内维尔等）。

### 2. 启蒙曲库扩展（`beg-*.json`，共 69 首）

- **目录与文件**：`public/scores/beg-*.json`、`src/data/catalog/beginnerExtraCatalog.ts`、`src/data/songDetailsBeginnerExtra.ts`
- **经典华语儿歌（8 首）**：源自 [`music-x-lab/POP909-Dataset`](https://github.com/music-x-lab/POP909-Dataset)（`MELODY + PIANO` 左右手音高有序非倒置分轨）：
  - `326`《小兔子乖乖》、`332`《小毛驴》、`333`《小燕子》、`447`《我的好妈妈》、`655`《白龙马》、`672`《祖国祖国我们爱你》、`760`《葫芦娃》、`909`《蓝精灵》。
- **公版经典小品与民谣（8 首）**：源自 [`ya-luotao/dacapo`](https://github.com/ya-luotao/dacapo)（MIT License，MusicXML 格式）：
  - 《奇异恩典》、《友谊地久天长》、《哦，苏珊娜》、《划船歌》、《g 小调小步舞曲 BWV Anh. 115》、《D 大调穆塞特舞曲 BWV Anh. 126》、舒曼《旋律 Op. 68 No. 1》、舒曼《士兵进行曲 Op. 68 No. 2》。
- **中外启蒙经典扩充（53 首，+17,902 音符）**：源自 [`hsdllcw/everyonepiano-music-database`](https://github.com/hsdllcw/everyonepiano-music-database) 经 [`emizuki/eop2midi`](https://github.com/emizuki/eop2midi) 无损解码，涵盖 1 级（16 首：《伦敦桥》《数鸭子》《虫儿飞》《雪绒花》《世上只有妈妈好》《小蜜蜂》《鲁冰花》《让我们荡起双桨》《上学歌》《歌声与微笑》《平安夜》《布谷鸟》《小星星》《小白船》《小草》《十个小印第安人》）、2 级（22 首：《我是一个粉刷匠》《送别》《茉莉花》《康定情歌》《哆来咪》《洋娃娃和小熊跳舞》《舒伯特摇篮曲》《勃拉姆斯摇篮曲》《拔萝卜》《种太阳》《兰花草》《小螺号》《外婆的澎湖湾》《丢手绢》《一分钱》《幸福拍手歌》《三只小熊》《捉泥鳅》《踏浪》《大风车》《小红花》《半个月亮爬上来》）、3 级（15 首：《找朋友》《卖报歌》《蜗牛与黄鹂鸟》《小红帽》《采蘑菇的小姑娘》《娃哈哈》《春天在哪里》《勇敢的骑士 Op. 68 No. 8》《泥娃娃》《劳动最光荣》《小青蛙》《乡间的小路》《小鸭子》《数蛤蟆》《青春舞曲》）。

### 3. 世界民谣、童谣与古典启蒙公版扩充（`beg-world-*.json`，共 30 首）

- **目录与文件**：`public/scores/beg-world-*.json`、`src/data/catalog/pdBeginnerWorldCatalog.ts`、`src/data/songDetailsPdBeginnerWorld.ts`、`src/data/songMetaEnPdBeginnerWorld.ts`
- **公版来源与核验明细（共 30 首，剔除与既有曲库同曲重复的 4 首及 7 首无非 GPL 公开谱源的启蒙曲）**：
  - [`ya-luotao/dacapo`](https://github.com/ya-luotao/dacapo)（MIT License，MusicXML，6 首）：蒂尔克《钢琴初学小曲 60 首》5 首（《万事开头难》《无忧无虑的汉斯》《快乐的小男孩》《在摇篮旁》《疲惫与倦意》）及传统美国灵歌《摇啊摇，甜蜜的战车》。
  - [`inq-OS/pianor`](https://github.com/inq-OS/pianor)（MIT License，ABC，2 首）：《玛丽有只小羊羔》《扬基歌》（已替换原 GPL 谱源）。
  - [`hsdllcw/everyonepiano-music-database`](https://github.com/hsdllcw/everyonepiano-music-database)（MIT License，经 `emizuki/eop2midi` 规范解码，3 首）：《斯卡布罗集市》《很久以前》《老麦克唐纳的农场》（已替换原 GPL 谱源）。
  - [Mutopia Project](https://www.mutopiaproject.org/)（CC0-1.0 / 公有领域，9 首）：莫扎特《F 大调小步舞曲 K. 2》（`KV2/menuet_k2`，CC0-1.0）、福斯特《故乡的亲人》、贝多芬《降 E 大调小步舞曲 WoO 82》、《第一个圣诞夜》《好国王温塞斯拉斯》《泰恩河之水》、瑞典传统民谣《更安稳的怀抱》、日本传统民谣《樱花》《江户日本桥》。
  - [`HOAI-droid/Pianooo`](https://github.com/HOAI-droid/Pianooo)（收录 Mutopia Project 公有领域曲目，10 首）：克莱门蒂键盘教程选曲（亨德尔 4 首、莫扎特 1 首、科雷利 1 首、海顿 1 首、普莱耶尔 1 首，以及英法传统古典歌谣《法拉拉歌谣》《忧郁的理由》2 首）。
  - **已移除的无非 GPL 替代源曲目（7 首）**：《云雀》《告诉罗迪阿姨》《薰衣草之蓝》《这个老头》《当圣徒行进时》《筷子圆舞曲》《D 大调德国舞曲 WoO 13 No. 1》。

---

## 三、钢琴练习曲（`etude-*.json`，481 首）

- **目录与文件**：`public/scores/etude-*.json`、`src/data/catalog/etudeCatalog.ts`、`src/data/songDetailsEtude.ts`、`src/data/catalog/pdBurgCzernyCatalog.ts`、`src/data/songDetailsPdBurgCzerny.ts`、`src/data/songMetaEnPdBurgCzerny.ts`
- **来源汇总**：
  - [`ya-luotao/dacapo`](https://github.com/ya-luotao/dacapo)（MIT License，MusicXML，源自 IMSLP / Edition Peters 等公版乐谱）
  - [`kimyir111/PPP`](https://github.com/kimyir111/PPP)（CC0 / 公有领域 MusicXML，已替换拜厄 Op.101 No.8–31 共 24 首）
  - [`inq-OS/pianor`](https://github.com/inq-OS/pianor)（MIT License / CC0 `score.chart.json` v2，已替换车尔尼 Op.821 No.12/17 共 2 首及布格缪勒 Op.100 No.11/12/13/16/18 共 5 首）
  - **Mutopia Project** 公版 MIDI（经由 [`HOAI-droid/Pianooo`](https://github.com/HOAI-droid/Pianooo) 收录，含已替换的巴赫《安娜·玛格达莲娜笔记本》BWV Anh.113/117a/118/119/120/121 共 6 首）
  - [`piano-midi.de`](http://www.piano-midi.de/)（镜像数据集仓库：[`cheriell/ClassicalPianoMIDI-dataset`](https://github.com/cheriell/ClassicalPianoMIDI-dataset)，SMF MIDI 格式）
  - [`hsdllcw/everyonepiano-music-database`](https://github.com/hsdllcw/everyonepiano-music-database)（经公开规范 [`emizuki/eop2midi`](https://github.com/emizuki/eop2midi) 无损解码，用于补充车尔尼 Op. 599、拜厄 Op. 101 与哈农 No. 11–31）
  - [`inq-OS/pianor`](https://github.com/inq-OS/pianor)（MIT License，收编车尔尼 Op. 599 缺失 74 首：No. 23–27、29–35、37–43 共 19 首取自公有领域 **IMSLP #105466** G. Schirmer / Giuseppe Buonamici 版 ABC 人工逐小节录入并附指法；No. 44–46、48–99 共 55 首取自 **CC0-1.0 / IMSLP #856415** 排版谱经 Audiveris 识别并人工逐小节校对的 `score.chart.json` v2 数据）
  - [`wwelder/fur-elise`](https://github.com/wwelder/fur-elise)（MusicXML，`backend/static/backup/599-47.xml`，用于车尔尼 Op. 599 No. 47，并与 IMSLP #856415 版本完成 144/144 逐音符交叉核对零误差）
- **教材与作曲家明细（全部校准为英皇 / 中国考级 1–7 级）**：
  - **拜厄（Ferdinand Beyer，108 首，Op. 101 No. 1–106 全集齐全）**：原 80 首 + 补齐 28 首（No. 32–41、46 取自 `inq-OS/pianor` / IMSLP #105466 公有领域 ABC；No. 84、97、99、103 取自 `inq-OS/pianor` / IMSLP #856415 CC0 `score.chart.json`；No. 1–7、83、87、89、93、94、105 取自 `hsdllcw/everyonepiano-music-database`）。
  - **哈农（Charles-Louis Hanon，43 首：No. 1–31 与 No. 39–47、50、51、53）**：No. 1–10 源自 Mutopia Project（`HOAI-droid/Pianooo`）；No. 11–31 源自 `everyonepiano-music-database`；No. 39–47、50、51、53（12 首）源自 `ya-luotao/dacapo`（MIT License，据 IMSLP #91547 G. Schirmer 1900 公有领域版逐音符录入）。
  - **车尔尼（Carl Czerny，120 首）**：Op. 599 共 **100 首（100/100 齐全）**：
    - No. 11（`ya-luotao/dacapo` MusicXML，1 首）
    - No. 28（`pianoml.org` 公有领域 MusicXML，1 首）
    - No. 1–10、12–22、36、100（`hsdllcw/everyonepiano-music-database`，23 首）
    - No. 23–27、29–35、37–43（`inq-OS/pianor` / IMSLP #105466 ABC 乐谱转标准双轨 JSON，19 首）
    - No. 47（`wwelder/fur-elise` MusicXML，并与 IMSLP #856415 交叉核对 144/144 一致，1 首）
    - No. 44–46、48–99（`inq-OS/pianor` / IMSLP #856415 CC0 `score.chart.json` v2，55 首）
    - Op. 821 共 12 首（No. 1–10 Mutopia；No. 12/17 `inq-OS/pianor`），Op. 840 No. 1–8（8 首，Mutopia Project）。
    - Op. 849 共 **28 首（28/30）**：No. 1–27、30（`kimyir111/PPP`，Neru Hayashi CC0 排版谱 / PDMX MusicXML；尚缺 No. 28、29）。
    - Op. 299 共 **10 首（10/40）**：No. 1–10（`kimyir111/PPP`，PDMX CC0 MusicXML；尚缺 No. 11–40）。
  - **布格缪勒（Friedrich Burgmüller，31 首）**：Op. 100 共 **22 首（22/25）**（No. 1/2 `dacapo`；No. 3–10/15/17 Mutopia；No. 11/12/13/14/16/18 `inq-OS/pianor` `score.chart.json` v2；No. 19/21/23 `kimyir111/PPP` PDMX CC0 MusicXML；No. 25 `ArturoBarrios/MusicClassification` MusicXML；尚缺 No. 20、22、24）及 Op. 109 共 9 首（`piano-midi.de`，尚缺 No. 1、3、4、6、7、9、11、14、17）。
  - **克莱门蒂（Muzio Clementi，18 首）**：Op. 36 小奏鸣曲精选 16 个乐章（`piano-midi.de`）+ 键盘教程第 1–2 课（`Pianooo`）。
  - **库劳（Friedrich Kuhlau，3 首）**：小奏鸣曲 Op. 20 No. 1 三个乐章（Mutopia Project）。
  - **巴赫与亨德尔（59 首）**：二部创意曲 BWV 772–786（15/15 全套）、三部创意曲 BWV 787–801（15/15 全套）、小前奏曲 BWV 924/924a/926/928/933–943/999（16 首）、指法练习 BWV 994、进行曲 BWV Anh.127、波洛涅兹 BWV Anh.128、《安娜·玛格达莲娜笔记本》BWV Anh.113/116/117a/117b/118/119/120/121/131，及亨德尔 HWV 585（`humdrum-tools/inventions` / Mutopia Project / `HOAI-droid/Pianooo`）。
  - **巴赫《平均律键盘曲集》补全（新增 92 乐章）**：来源仓库 [`humdrum-tools/bach-wtc`](https://github.com/humdrum-tools/bach-wtc)（Humdrum `**kern` 公版乐谱，经 `src/data/catalog/pdBachCatalog.ts` 接入）。第一册（BWV 846–869）保留既有 `bach-prelude-1`（BWV 846 前奏曲）、`bach-prelude-2`（BWV 847 前奏曲）与 `cls-bach-850`（BWV 850 前奏曲与赋格），补齐其余 44 个乐章（**24/24 全套齐全**）；第二册（BWV 870–893）补齐全部 48 个乐章（**24/24 全套齐全**）。
  - **公版练习曲、小奏鸣曲与键盘练习扩充（`etude-pd-*.json` / `pdEtudeExpandCatalog.ts`，新增 62 首）**：
    - [`kimyir111/PPP`](https://github.com/kimyir111/PPP)（CC0 PDMX MusicXML，8 首）：库劳小奏鸣曲 Op. 55 No. 1（I–II）与 No. 3（I–II）、贝多芬小奏鸣曲 Anh. 5 No. 1（I–II）与 No. 2（I–II）。
    - （原 `etude-pd-kuhlau-88-3` 库劳 Op.88 No.3 源自 GPL 仓库，已移除。）
    - **Mutopia Project**（公有领域 / CC，14 首）：车尔尼 Op. 821 No. 11、13–16、18–19（7 首），车尔尼 Op. 840 No. 9–10（2 首），万哈尔回旋曲 Op. 42 No. 1，斯特里鲍格《金色星辰》第 1 首圆舞曲，普莱耶尔 C 大调小步舞曲，米勒《a 小调西西里舞曲》，C. P. E. 巴赫《降 E 大调回旋曲 H. 288》。
    - [`cheriell/ClassicalPianoMIDI-dataset`](https://github.com/cheriell/ClassicalPianoMIDI-dataset)（`piano-midi.de`，1 首）：莫什科夫斯基《火花》Op. 36 No. 6。
    - [`craigsapp/scarlatti-keyboard-sonatas`](https://github.com/craigsapp/scarlatti-keyboard-sonatas)（Humdrum `**kern` Ricordi 1906–1913 公版，38 首）：多梅尼科·斯卡拉蒂键盘练习奏鸣曲（K. 52、55、75、84、85、93、114、139、148、160、165、166、170、205、220、225、235、238、244、258、281、296、305、307、320、336、360、406、408、425、434、450、461、476、478、492、498、512）。

---

### 印刷指法对照

`scripts/etude_fingering.test.mjs` 按起音时间、音高和左右手匹配印刷指号，分别检查移除已有指号后的推算结果和保留指号的演奏结果。以下版本只用于核对指法。

- [拜厄 Op. 101，Peters 第 2721 号，版号 8033，约 1895 年](https://s9.imslp.org/files/imglnks/usimg/1/1c/IMSLP81208-PMLP31149-F_Beyer-Op101.pdf#page=24) 第 24、25、41、42、58 页。选取第 12、13、16、17、54、55、83 首。第 55 首第 6 小节低声部有音高差异，只核对共同的第一个音。第 83 首第 10 小节的长音与印刷谱不一致，未用该处判定指法对错。
- [哈农，Schirmer 第 925 号，版号 15538，约 1900 年](https://s9.imslp.org/files/imglnks/usimg/1/1b/IMSLP91547-PMLP03129-Hanon_Final.pdf#page=73) 第 8、72、78 页。选取第 7、44、47 首，覆盖连续移位和同键轮指。

---

## 四、扩展古典钢琴乐谱（`cls-*.json`，139 首）

- **来源数据库**：[`piano-midi.de`](http://www.piano-midi.de/)（镜像数据集仓库：[`cheriell/ClassicalPianoMIDI-dataset`](https://github.com/cheriell/ClassicalPianoMIDI-dataset)，SMF MIDI 格式，**126 首**）+ [`hsdllcw/everyonepiano-music-database`](https://github.com/hsdllcw/everyonepiano-music-database)（经 [`emizuki/eop2midi`](https://github.com/emizuki/eop2midi) 无损解码，**14 首**）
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
- **第三批扩充（34 首：`piano-midi.de` 26 首 + `everyonepiano-music-database` 8 首）**：
  - **`piano-midi.de`（26 首）**：贝多芬（《告别》《Op.10 No.1》《槌子键琴》《热情 II》）、莫扎特（K.332 I、K.311 I、K.545 III）、肖邦（Op.25 No.2/3、Op.33 No.2、Op.28 No.6/20/24）、李斯特（《狩猎》、匈牙利狂想曲第十二号、《拉科齐进行曲》）、拉赫玛尼诺夫（Op.23 No.2/3）、德彪西（贝加摩组曲小步舞曲/帕斯比叶舞曲）、拉威尔（《斯卡波》）、巴拉基列夫（《伊斯拉美》）、舒伯特（《流浪者幻想曲 I》、Op.142 No.3）、阿尔贝尼兹（Op.165 No.1）、格里格（《小矮人》）。
  - **`everyonepiano-music-database`（8 首）**：巴赫（《哥德堡变奏曲：咏叹调》《耶稣，世人仰望的喜悦》）、肖邦（《小狗圆舞曲 Op.64 No.1》《离别练习曲 Op.10 No.3》）、圣-桑（《天鹅》）、施特劳斯（《拉德斯基进行曲》《蓝色多瑙河》）、比才（《卡门：哈巴涅拉》）。
- **第四批扩充（第 6 波，45 首：`piano-midi.de` 40 首 + `everyonepiano-music-database` 5 首）**：
  - **`piano-midi.de`（40 首）**：贝多芬（Op.10 No.1 III、《告别 III》、Op.90 I、Op.22 I）、莫扎特（K.330 III、K.333 I、K.570 I）、海顿（Hob.XVI:33 I、Hob.XVI:35 I）、肖邦（Op.35 I/II/IV、Op.28 No.1/3/16/22、Op.25 No.4、Op.7 No.1）、李斯特（《帕格尼尼大练习曲》No.1/2/4/5/6、匈牙利狂想曲第十号）、勃拉姆斯（Op.118 No.2、Op.117 No.2）、拉赫玛尼诺夫（Op.23 No.7、Op.32 No.13）、阿尔贝尼兹（《格拉纳达》《加泰罗尼亚》《阿斯图里亚斯》）、舒伯特（D.960 I、Op.142 No.2）、舒曼（Op.15 No.4/12、Op.68 No.12）、德彪西（《洋娃娃的小夜曲》）、门德尔松（《猎歌》《晨歌》）、拉威尔（《夜蛾》）。
  - **`everyonepiano-music-database`（5 首）**：门德尔松《婚礼进行曲》、瓦格纳《婚礼合唱》、门德尔松《春之歌 Op.62 No.6》、舒伯特《鳟鱼 D.550》、奥芬巴赫《船歌（霍夫曼的故事）》。
- **乔治·温斯顿 C 大调《卡农变奏曲》（`canon-george-winston.json`，1 首）**：源自 [`hsdllcw/everyonepiano-music-database`](https://github.com/hsdllcw/everyonepiano-music-database)（`经典/帕赫贝尔的卡农变奏曲-我的野蛮女友`，`musicNo: 0001863`，经 [`emizuki/eop2midi`](https://github.com/emizuki/eop2midi) 无损解码，保留原谱逐音力度、完整 93 小节 C 大调变奏与左右手分轨，并与既有帕赫贝尔 D 大调原版 `mxl-canon-in-d.json` 独立并存）。
- **数据转换与整理说明**：
  - 使用 Python 标准库解析原 SMF MIDI 中的速度变化、拍号、调号、CC64 延音踏板事件与力度曲线。
  - 优先保留原曲双音轨左右手分轨，多声部与踏板低音轨（如 `mendel_op19_1`、`grieg_spring`、`rac_op3_2`、`rav_eau`）单独归并校验，同时保留作曲家原意的双手交叉演奏段落。
  - 单手同时发声上限为 5 个音，音高限制在 `21..108`（88 键标准音域），力度归一化至 `0.15..1.0`，并自动生成 `1..5` 实用指法与 56 音预览谱条。
  - `cls-muss-1`（《漫步》）在进入下一段《侏儒》（Gnomus）前于第 `139.0` 拍干净裁切。

### 浪漫派与近代经典套曲补全（`pdRomanticCatalog.ts`，新增 84 首，92,843 音符）

- **独立分片文件**：`src/data/catalog/pdRomanticCatalog.ts`、`src/data/songDetailsPdRomantic.ts`、`src/data/songMetaEnPdRomantic.ts`
- **萨蒂（Erik Satie，新增 4 首）**：源自 [Mutopia Project](https://www.mutopiaproject.org/) 公有领域 MIDI，补齐《裸体歌舞》No. 2、No. 3（**3/3 齐全**）与《玄秘曲》No. 2、No. 3（**3/6**；No. 4–6 暂无干净公有领域 MIDI 源）。
- **肖邦（Frédéric Chopin，新增 53 首）**：
  - **前奏曲 Op. 28（新增 14 首，24/24 齐全）**：No. 2、5、8–14、17–19、21、23，源自 `cheriell/ClassicalPianoMIDI-dataset`（`piano-midi.de`）。
  - **练习曲 Op. 10（新增 8 首，12/12 齐全）与 Op. 25（新增 6 首，12/12 齐全）**：源自 [`pl-wnifc/humdrum-chopin-first-editions`](https://github.com/pl-wnifc/humdrum-chopin-first-editions)（华沙肖邦研究院初版 Humdrum `**kern` 数字乐谱）。
  - **夜曲（新增 15 首）**：Op. 9 No. 3、Op. 15 No. 1–3、Op. 32 No. 1–2、Op. 37 No. 1–2、Op. 48 No. 1–2、Op. 55 No. 1–2、Op. 62 No. 1–2、Op. 72 No. 1，源自 `pl-wnifc/humdrum-chopin-first-editions`。
  - **圆舞曲（新增 10 首）**：Op. 34 No. 1–3、Op. 42、Op. 64 No. 3、Op. 69 No. 1–2、Op. 70 No. 1–3，源自 `pl-wnifc/humdrum-chopin-first-editions`。
- **舒曼（Robert Schumann，新增 24 首）**：
  - **《童年情景》Op. 15（新增 9 首，13/13 齐全）**：No. 2、3、5、6、8–11、13，源自 `cheriell/ClassicalPianoMIDI-dataset`（`piano-midi.de`）。
  - **《少年钢琴曲集》Op. 68（新增 15 首，20/43）**：No. 3–7、9、11、13、14、16、18、25、26、32、36，源自 [Mutopia Project](https://www.mutopiaproject.org/) 公有领域 MIDI。
- **柴可夫斯基（Pyotr Ilyich Tchaikovsky，新增 3 首）**：
  - **《儿童钢琴曲集》Op. 39（新增 3 首，3/24）**：No. 1《晨祷》、No. 5《木偶兵进行曲》、No. 16《古法国歌曲》，源自 [Mutopia Project](https://www.mutopiaproject.org/) 公有领域 MIDI。

### 巴洛克至印象派古典巨匠名作扩充（`pdClassicalMastersCatalog.ts`，新增 81 首）

- **独立分片文件**：`public/scores/cls-pd-*.json`、`src/data/catalog/pdClassicalMastersCatalog.ts`、`src/data/songDetailsPdClassicalMasters.ts`、`src/data/songMetaEnPdClassicalMasters.ts`
- **公版来源与作曲家明细（共 81 首非巴赫、非肖邦名家代表作，剔除与既有曲库重复的 7 首）**：
  - [`craigsapp/mozart-piano-sonatas`](https://github.com/craigsapp/mozart-piano-sonatas)、[`beethoven-piano-sonatas`](https://github.com/craigsapp/beethoven-piano-sonatas)、[`scarlatti-keyboard-sonatas`](https://github.com/craigsapp/scarlatti-keyboard-sonatas)、[`joplin`](https://github.com/craigsapp/joplin)（Humdrum `**kern` 权威公版，24 首）：莫扎特奏鸣曲 K. 310 I–III、K. 330 II、K. 331 II、K. 332 II–III、K. 333 II–III（9 首）；贝多芬《田园》Op. 28 I、《暴风雨》Op. 31 No. 2 I–III、Op. 79 I（5 首）；斯卡拉蒂键盘奏鸣曲 K. 1、K. 25、K. 60、K. 113、K. 491、K. 502（6 首）；乔普林拉格泰姆与圆舞曲《轻松赢家》《菠萝拉格》《贝瑟娜》《慰藉》（4 首）。
  - **Mutopia Project**（经 `HOAI-droid/Pianooo` 收录公有领域版本，13 首）：莫扎特《d 小调幻想曲 K. 397》、K. 457 I；贝多芬奏鸣曲 Op. 49 No. 1 & 2 全套；李斯特《安慰曲第三首》；勃拉姆斯《降 A 大调圆舞曲 Op. 39 No. 15》；门德尔松《威尼斯船歌 Op. 30 No. 6》；格里格《在山魔王的宫殿里》《奥丝之死》《册页 Op. 12 No. 7》；亨德尔《欢庆》HWV 351；拉莫《铃鼓舞曲》。
  - [`cheriell/ClassicalPianoMIDI-dataset`](https://github.com/cheriell/ClassicalPianoMIDI-dataset)（`piano-midi.de`，44 首）：贝多芬（Op. 10 No. 1 II、Op. 22 II–IV、Op. 53 II、Op. 81a II、Op. 90 II）、舒伯特（即兴曲 Op. 142 No. 1/4 齐套、《音乐瞬间》Op. 94 No. 1/2/4/5/6 齐套、奏鸣曲 D. 960 II–IV、D. 784 I–II）、李斯特《匈牙利狂想曲第九号》、德彪西《儿童乐园》No. 2/4/5（6/6 齐套）、拉赫玛尼诺夫（Op. 32 No. 1、《音画练习曲》Op. 33 No. 5/6/8）、海顿奏鸣曲（Hob. XVI:33 II–III、35 II–III、40 I、43 I）、勃拉姆斯 Op. 116 No. 5–6、门德尔松《无词歌》5 首、格里格抒情小品 2 首、拉威尔《夜之幽灵：绞刑架》。

---

## 五、现代钢琴与影视原声钢琴乐谱（`ost-*.json`，137 首）

- **目录与文件**：`public/scores/ost-*.json`、`src/data/catalog/modernPianoCatalog.ts`、`src/data/songDetailsModernPiano.ts`
- **真实来源汇总（共 38 首，全部源自公开开源乐谱，零自造旋律）**：
  1. **[`Lynri-Watts/midi-model-fork`](https://github.com/Lynri-Watts/midi-model-fork) 与 [`quangvu16/Piano-Led`](https://github.com/quangvu16/Piano-Led) 双轨 MIDI（30 首，41,820 个音符）**：
     - **DJ Okawari（1 首）**：《Flower Dance》（`ost-flower-dance`，2,332 个音符）。
     - **坂本龙一（Ryuichi Sakamoto，1 首）**：《Merry Christmas Mr. Lawrence》（`ost-merry-christmas-mr-lawrence`，2,032 个音符）。
       - **版本核对**　[雅马哈《PIANO WORKS selected from「/04」&「/05」》第 3 曲](https://www.ymm.co.jp/p/detail.php?code=GTP01080153&dm=sl&dso=3)为钢琴独奏，公开目录未提供全谱。[Faber 独奏版样页](https://www.fabermusic.com/shop/merry-christmas-mr-lawrence-d37210)同为五个降号，开头高音动机相符，但采用 6/8 拍、附点四分音符每分钟 69 拍，左手和弦配置也有区别。以下分段以[现有双轨谱源](https://github.com/Lynri-Watts/midi-model-fork/blob/56f7c58f31510fd1d667f87e540ad47ba811ab78/my_dataset/data/Merry_Christmas%2C_Mr_Lawrence_-_Ryuichi_Sakamoto.mid)为准，未认定与出版社全谱逐音一致。
       - **结构与速度**　保留降 D 大调、4/4 拍、104 小节。第 1–16 小节为高音三连音，第 17–32 小节引入主题，第 33–64 小节加厚和声，第 65–96 小节有八分音符和弦反复，第 97–103 小节为低音八度震音，第 104 小节收束。原文件共 2,033 次起音，第 94 拍有一处同键重复。原谱分段变速，曲库按约 4 分 10 秒的播放目标取固定四分音符每分钟 100 拍（Moderato），不作为出版谱的统一速度标记。
       - **尾声**　从第 384 拍起，左手每小节 32 音，末音均提前 0.031 拍。按每音间隔 0.125 拍规整，保留右手滚奏、装饰音及所有原始力度。统计节拍偏差时应单列连续三十二分音符。
     - **石进（Shi Jin，2 首）**：《夜的钢琴曲（经典选段）》（`ost-melody-of-the-night`，诚实节选自 `quangvu16/Piano-Led` 中 `en-Melody-of-the-Night-Full.mid` 第 794–1110 拍，因原套曲 MIDI 未附分首编号）、《花的微笑》（`ost-shi-jin-smile`，源自 `quangvu16/Piano-Led`）。
     - **吉卜力 / 久石让 & 木村弓（8 首）**：《永远同在 Always With Me》（`ost-always-with-me`）、《Summer》（`ost-summer`）、《那个夏天》（`ost-one-summers-day`）、《人生的旋转木马》（`ost-merry-go-round`）、《看得见海的街道》（`ost-ocean-view`）、《龙猫》（`ost-totoro`）、《阿席达卡传奇》（`ost-ashitaka`）、《生命之名》（`ost-name-of-life`）。
     - **李闰珉（Yiruma，3 首）**：《River Flows in You》、《Kiss the Rain》、《Maybe》。
     - **理查德·克莱德曼（Richard Clayderman，5 首）**：《水边的阿狄丽娜》、《秋日私语》、《童年的回忆》、《蓝色的爱》、《梁祝（钢琴版）》。
     - **电影配乐与新古典（5 首）**：汉斯·季默《星际穿越：玉米地追逐》、卢多维科·艾奥迪《白云》《Experience》、扬·提尔森《艾米丽圆舞曲》《另一个夏天的童谣》。
     - **动漫原声（5 首）**：《铃芽之旅》、《Sparkle（你的名字。）》、《Unravel》、《Orange（四月是你的谎言）》、《哀与悲》。
  2. **[`hsdllcw/everyonepiano-music-database`](https://github.com/hsdllcw/everyonepiano-music-database) 经 [`emizuki/eop2midi`](https://github.com/emizuki/eop2midi) 无损解码（107 首）**：
     - **首轮补齐（8 首，6,805 个音符）**：石进《夜的钢琴曲五/六/四/二》（4 首）、DJ Okawari《Luv Letter（情书）》、久石让《天空之城》、坂本龙一《Energy Flow》《Aqua》。
       - **《Luv Letter（情书）》**　现有编配共 2,073 个音符，4/4 拍，每分钟 90 拍。第 2 小节把同时起落、力度接近的四个低音分给左手，右手可以继续弹旋律。第 1、5、6、91、92、95、96 小节同样处理。未改动音高、起音、时值和力度。[中级独奏版](https://www.canon-score.com/scores/740)标有指号，[初级独奏版](https://www.kokomu.jp/sheet-music/luv-letter-dj-okawari-easy-138414)为每分钟 70 拍、104 小节。只比对公开的版本说明，未以其他编配替换曲库乐谱。
     - **二轮扩充（51 首）**：石进《夜的钢琴曲》其他独立编号（1/3/7/8/9/10/11/12/13/14/15/31，共 12 首）、吉卜力/久石让（6 首：《风之谷》《幽灵公主》《旅路（起风了）》《向日葵之家的圆舞曲》《世界的约定》《Mother》）、坂本龙一（4 首：`Forbidden Colours`/`Opus`/`andata`/`Solitude`）、克莱德曼（3 首：《星空》《罗密欧与朱丽叶》《乒乓之恋》）、马克西姆（2 首：《克罗地亚狂想曲》《出埃及记》）、新世纪纯音乐（4 首：《风居住的街道》《神秘园之歌》《安妮的仙境》《初雪》）、经典电影原声（6 首：《我心永恒》《星光之城》《加勒比海盗》《天堂电影院》《辛德勒的名单》《月亮河》）、动漫与 Vocaloid（14 首：《千本樱》《鸟之诗》《青鸟》《穿越时空的思念》《打上花火》《Lemon》《Secret Base》《名侦探柯南主题曲》《直到世界的尽头》《残酷天使的行动纲领》《潮鸣》《团子大家族》《红莲华》《亡灵序曲》）。
       - **《克罗地亚狂想曲》（`ost-croatian-rhapsody`）**　与首次入库的双手谱逐音核对，1,957 个音符的音高、起音、时值和力度均未改动。第 34–37 小节保留首次入库时每小节一段的延音踏板，播放与导出时按低音变化短换踏。此处依据人人钢琴社区编配的入库记录，未核实原演奏的实际踩踏。第 25–31、50–52、67–69 小节按拍换踏板，其他低音二度叠响处在第 3 拍换踏板。第 71 小节第 2 拍沿用第 55 小节同一乐句的分手和指法，避免左手食指同时按两键。
       - **《Lemon》（`ost-lemon`）**　以[《Unnatural》主题曲版（0008917）](https://www.everyonepiano.com/Music-8917.html)的[独奏谱文件](https://github.com/hsdllcw/everyonepiano-music-database/tree/688a6e3b4f274e74dec471a3956d20eaf20e46e2/影视/Lemon-Unnatural主题曲)替换[完美演奏版（0010208）](https://www.everyonepiano.com/Music-10208.html)。原谱由 C 大调整体降半音至 B 大调（五个升号），每分钟 174 拍按两拍合一折算为 87 拍。去掉开头空白，保留半拍弱起和 90 个 4/4 小节，共 360.5 拍。全部 1,772 个音符沿用原始力度。
       - **声部与节奏**　参照[原调双轨谱](https://github.com/Lynri-Watts/midi-model-fork/blob/56f7c58f31510fd1d667f87e540ad47ba811ab78/my_dataset/data/Lemon_-_Yonezu_Kenshi.mid)核对主歌与首段副歌。三段副歌的低音在第 114.5、218.5、334.5 拍落到升 G，左手八度支撑右手升 G 小三和弦。按和声换踏板，调整内声、同键交接与持音。切分节奏按十六分音符规整，保留三处装饰音与尾声上行琶音。按起音距最近十六分音符超过 0.02 拍统计，偏离比例从 83.19% 降至 0.90%（16 音）。
     - **第 6 波影视 / 电视剧 / 游戏扩充（48 首）**：华语电视剧/电影 17 首（《雨蝶》《六月的雨》《一直很安静》《逍遥叹》《三寸天堂》《凉凉》《无羁 / 忘羡》《红颜劫》《凤凰于飞》《情非得已》《千年等一回》《云宫迅音》《敢问路在何方》《铁血丹心》《倩女幽魂》《美丽的神话》《路小雨》）、《你的名字。》/ RADWIMPS 3 首（《没什么大不了》《前前前世》《梦灯笼》）、欧美影视原声 16 首（《七神之光》《海德薇变奏曲》《霍比特人的故乡》《May It Be》《教父圆舞曲》《温柔的倾诉》《贝拉的摇篮曲》《随它吧》《请记住我》《试飞》《侏罗纪公园主题曲》《阿甘正传》《飞屋环游记》《Now We Are Free》《戴维·琼斯》《地平线彼端》）、游戏原声 12 首（《扎纳尔坎德》《迷失森林》《塞尔达传说主题曲》《超级马里奥主题曲》《水下关卡》《草地关卡》《俄罗斯方块》《Megalovania》《Sweden》《Dearly Beloved》《去往遥远的时代》《Bad Apple!!》）。
- **收录边界说明**：坂本龙一《Rain》未在公开开源仓库命中独立可靠的完整钢琴谱；`ost-mia-sebastian`、`ost-film-star-wars-force`、`ost-film-inception-time` 音符数偏少未达完整版阈值；`ost-film-por-una-cabeza`（半音簇 34.3%）、`ost-game-un-owen`（半音簇 57.8%）被质量门禁拦截剔除。

---

### 《诀别书》（`mod-juebie-shu`，本 fork 补充收录）

- **`mod-juebie-shu`《诀别书》（Farewell Letter，邓垚）**：来自用户提供的多轨标准乐谱文件 `訣別書.mid`（SMF format 1，PPQ 384，固定基准速度头 100 BPM），结合公开资料与公开钢琴独奏/原调谱面演奏核验身份后整理为钢琴独奏谱；曲目版权归邓垚及原版权方所有，仅供个人学习练习，不纳入 App Store 内置公版曲库。
  - **作品身份与公开资料来源**：[百度百科《诀别书》（邓垚）](https://baike.baidu.com/item/诀别书/65725594)（邓垚作曲并演奏，改编自同名歌剧间奏，原版 2023-09-25 由网易云音乐与云上工作室联合出品）；[原曲视频与制作署名](https://www.youtube.com/watch?v=GlkProdMXEU)（编曲/制作韦伟，原曲编制含钢琴邓垚、古筝申依靖、笛子与箫赵雪、贝斯等）；[豆瓣音乐条目](https://music.douban.com/subject/36587386)（F 大调一个降号、前段跳音特征讨论）。
  - **调拍、速度与公开演奏参照**：原调 F 大调（`sharps = -1`）、4/4 拍、107 小节，与本文件最大小节号 106（0 起算）一致。原 MIDI 头仅含单一固定 100 BPM 速度事件（无变速事件），而公开原曲录音与 [MappleZS 钢琴独奏](https://www.bilibili.com/video/BV12F4m1T73S) 时长均为 **4:07**（同站公开钢琴独奏多在 4:04–4:07）；据此统一取固定四分音符 **104 BPM**（`Andante con moto`），428 拍折合 **246.92 秒（4:07）**，相对 4:07 公开演奏时长误差约 0.03%（远小于 `< 2%` 门禁），同时与首页卡片按 `totalBeats / bpm` 估算的时长保持一致。[原调谱面演示（BV1Nr1azeEzt）](https://www.bilibili.com/video/BV1Nr1azeEzt)提到的分段变速（96→100→112→120→105→96）与第 64 小节刮奏亦作为参考核对段落边界（第 9、25、64、97、101、104 小节与乐谱结构吻合），独奏版保留其段落与刮奏信息、不另加 `tempoChanges` 变速轨。
  - **多轨独奏归并与清洗**（可复现脚本 `scripts/ingest_juebie_shu.mjs`）：原文件含 `Flute (Classic)`（95 音）、`Xylophone`（292 音）、`Grand Piano`（813 音）、`Electric Piano`（835 音）与 `Grand Piano 2`（仅 1 个孤立音高 98）共 5 轨，全部音符原始力度均为常数 31 且无 CC64 踏板。处理如下：去除与钢琴主旋律高八度重复的长笛轨（95 音中 73 音与钢琴音高严格相差 12 半音且同拍起音，避免平行八度合轨）与 1 音孤立杂轨；`Xylophone` 轨对应古筝摇指/震音层，去除同音每 0.25 拍重复叠加（已由钢琴和弦保持替代），保留并提取其第 64 小节正拍起点的半音下行刮奏段并对齐十六分音符网格；合并 `Grand Piano`（旋律主体）与 `Electric Piano`（低音与和声伴奏）后调用共享记谱清洗器 `scripts/score_sheet_cleanup.mjs`：所有起音严格对齐 `0.25` 拍（十六分音符）网格，同一和弦组统一采用干净门控时值（`0.24 / 0.48 / 0.96 / 1.44 / 1.92 / 2.88 / 3.84` 拍）且严格不跨小节线（跨小节音符比例压至 0%，长延音全部交由踏板维持，杜绝五线谱连线链与符头叠压）；同音重叠与跨拍超跨度按整组和弦组统一缩短到相邻干净时值，单手并发 `<= 5` 音、起音跨度 `<= 12` 半音、跨拍跨度 `<= 10` 半音。
  - **力度、踏板与指法重建说明**：因原文件力度全为常数 31（无任何强弱对比），按乐句结构与公开乐评“前半段跳音、后半段推进至高潮”的层次重新映射力度曲线（右手旋律高于左手伴奏约 0.2–0.3，附小节/拍重音与确定性微变化，力度范围约 0.25–0.95），并同步写入 `pp–ff` 力度标记；原文件无踏板，参照前段跳音乐评在第 1–8 小节保持无踏板，自第 32 拍（第 9 小节主题进入）起按左手换和弦拍位生成带 `0.08` 拍抬放间隙的非重叠延音踏板（共 86 段），覆盖提前抬指的保持和弦。指法调用原生 `TranslucentHands3D.computePlannedHands` 与 `assignRolledVoices` 生成（`solidify_score_fingerings.mjs` 复核 0 改动）。
  - **离线门禁核验结果**：入库后共 **1636 个音符**、`totalBeats = 428`、`pickupBeats = 0`；`audit_candidate_score.mjs` 返回 PASS（`offGrid = 0%` `< 2%`，`sameKey = 0`，`rhStealsLhAccomp = 0`，非跨手倒置 0，最大跨拍跨度 10，主旋律提取 601 音且 `BAD_OVERLAP = 0`）；真实手模离线+多帧核验（`audit_hand_key_alignment.mjs`）Offline 与 Multi-Frame 双 PASS，幽灵亮键、指法冲突/倒置、越界、不合理跨手借音、音符复活、手掌瞬移、跨度超限、折指及全部生物力学与多帧指标均为 0（`maxErrKeys = 0.2124` 键宽）。
- **`mod-spider-at-midnight`《午夜蜘蛛（塔兰泰拉舞曲）》（Tarantella (Spider at Midnight)，Glenda Austin，© 1996 The Willis Music Co.）**：依据用户提供的三页印制琴谱照片逐小节核对录入，a 小调、6/8 拍、`Animato`（四分音符 144 BPM，相当于附点四分音符 96 BPM）。原谱 47 小节，按 `D.C. al Coda` 展开为 63 小节（189 拍，316 个音符，3 处延音踏板），完整保留原谱指法标注、力度起伏、`rit.` 及尾声渐强至 `a` 小调主和弦；版权归原作者及 The Willis Music Co. 所有，仅作个人学习练习，不纳入 App Store 内置公版曲库。

### 《Call of Silence》（`ost-call-of-silence`，1 首）

- **谱源文件与许可**：源自项目既有公开谱源仓库 [`Lynri-Watts/midi-model-fork`](https://github.com/Lynri-Watts/midi-model-fork)（Apache-2.0 License）中的 `my_dataset/data/Attack_on_Titan_-_Call_of_Silence_(Piano).mid`（[原文件直链](https://github.com/Lynri-Watts/midi-model-fork/blob/HEAD/my_dataset/data/Attack_on_Titan_-_Call_of_Silence_(Piano).mid)，SMF format 1，PPQ 480，2 个钢琴轨道、双轨均走 channel 0）。曲目歌曲版权归原作曲者及版权方所有，仅供个人钢琴学习练习，不纳入 App Store 内置公版曲库。
- **作品身份与公开资料来源**：[Attack on Titan Wiki · Call of Silence](https://attackontitan.fandom.com/wiki/Call_of_Silence)、[Apple Music 曲目页](https://music.apple.com/mv/song/call-of-silence/1239706932)（第二季原声专辑 2017-06-07 发行）、[Hiroyuki Sawano Wiki](https://hiroyuki-sawano.fandom.com/wiki/Call_of_Silence)（作曲与编曲 Hiroyuki Sawano／澤野弘之，作词 cAnON.，演唱 Gemie，Disc 1 第 5 轨，原曲时长约 2:59）；[OnlinePianist 曲目介绍](https://www.onlinepianist.com/piano-songs/attack-on-titan/call-of-silence)（又称 Ymir's Theme，出现在第二季第 10 集尤弥尔过往回忆段落，另有多个公开 S2 Episode 10 OST 条目互证）；[Musicnotes 公开谱页](https://www.musicnotes.com/sheetmusic/pianodeuss/call-of-silence/MN0229389)（调性标为 F# minor）与 [YouTube 公开钢琴教程（2:17）](https://www.youtube.com/results?search_query=Call+of+Silence+Piano+Tutorial)（公开精简教程版同为 2:17 时长）。
- **版本性质与时长核对**：原 MIDI 仅含单一 120 BPM 速度事件与开头 `2/4` 转 `4/4` 拍号事件（第 0 拍 2/4、第 2 拍起 4/4），有效末尾拍位 274.0 拍。整理为 `timeSignature = 4/4`、`pickupBeats = 2`（两拍弱起）、`totalBeats = 274`（弱起 2 拍 + 68 个完整 4/4 小节）、固定 `bpm = 120`，总时长精确为 **137.0 秒（2:17.0）**，与源 MIDI 时长 137.001 秒零误差，亦与公开 2:17 精简钢琴独奏版一致；相比 2:59 原曲录音浓缩了段落反复，属于完整收尾的精简独奏改编而非残段或多曲拼接。因无 `tempoChanges`，首页卡片与播放器总时长计算一致（均显示约 2:17 的向下取整读数）。
- **保留原谱力度与踏板**：原文件自带自然力度层次（右手均值约 81.9、范围 49–96；左手均值约 70.7、范围 49–80，归一化除以 127 并约束在 `0.15–1.0` 后原样保留，未拉平改写）与左手轨 87 组 `CC64` 延音踩放事件（0/127 二值）。转换 `CC64` 为 `pedalEvents` 时保留原始踩放拍位，并在每段末端留 `0.06` 拍抬脚间隙确保非重叠与换踏清晰，最终写入 **69 段**连续清晰的踏板区间。`dynamics` 力度标记按各 16 拍段右手平均原始力度自动映射 `p–ff`，不另造强弱变化。
- **清洗与双手归并**（可复现脚本 `scripts/ingest_call_of_silence.mjs`）：默认保留原文件左右手轨道归属（轨 0 右手 262 音、轨 1 左手 427 音）；仅 11 个右手琶音滚奏起点存在约 4–15 毫秒的微偏（原始拍位如 `84.1312` 拍），统一吸附到十六分音符网格（`k/16` 拍）消除毛刺；原始跨轨同音持续重叠为 0，6 个起音桶存在左手和弦顶音高于右手最低音的跨手倒置，优先将越界和弦内音移交给右手（右手跨度不超过 12 半音、并发不超过 5 音时）实现零丢音消除，个别超限和弦内音删减后仍保持同拍起音跨度 `<= 12` 半音与单手并发 `<= 5` 音；跨拍超限保持音在新起音前 `0.05` 拍干净截断抬指并交由原谱踏板延音维持。指法由 `computePlannedHands` 按和弦组整组校验唯一性与单调性后写入（不通过的组采用单调回退指法，绝不在同一和弦内混用两套指法），保证五线谱指法无重复与倒置。
- **调性与音级核验**：调号 3 个升号标定为 **f♯ 小调**（`tonic = F#`、`mode = minor`、`sharps = 3`），与原文件关系大调 key signature `'A'` 及尾声 `F#3–A3–C#4–F#4` 的 f♯ 小三和弦收束一致；统计全部音符十二音级仅为 `{F#, G#, A, B, C#, D, E}` 七个 f♯ 自然小调音级（其余 5 个调外音级出现次数均为 0），和弦识别在调号下以降/升拼写正确。
- **离线门禁与实机核验**：最终 **689 个音符**全部保留；`audit_candidate_score.mjs` PASS（`offGrid = 0%` `< 2%`，`sameKey = 0`，`rhStealsLhAccomp = 0`，非跨手倒置 0，最大跨拍跨度 `10` 半音，主旋律提取 155 音且 `BAD_OVERLAP = 0`）；本曲 `audit_hand_key_alignment.mjs` 与候选 `--check-hands` 离线+多帧双 PASS（幽灵亮键、指法冲突/倒置、越界、不合理跨手借音、跨度超限及生物力学指标均为 0，`maxErrKeys = 0.2533` 键宽）。


## 六、华语与欧美流行钢琴乐谱（346 首）

### 1. `POP909-Dataset`（205 首）

- **来源数据集**：[`music-x-lab/POP909-Dataset`](https://github.com/music-x-lab/POP909-Dataset)（Wang et al., *POP909: A Pop-song Dataset for Music Arrangement Generation*, ISMIR 2020）
- **目录与文件**：`public/scores/<slug>.json`、`src/data/catalog/popCatalog.ts`、`src/data/catalog/popExtraCatalog.ts`、`src/data/songDetails.ts`、`src/data/songDetailsPopExtra.ts`
- **收录范围（共 194 首，307,753 个音符）**：
  - **基础曲目（45 首）**：周杰伦（23 首）、林俊杰（16 首）、陈奕迅（6 首：`bu-yao-shuo-hua` 不要说话、`shi-nian` 十年、`wu-tiao-jian` 无条件、`ai-qing-zhuan-yi` 爱情转移、`yin-tian-kuai-le` 阴天快乐、`ke-yi-le` 可以了）。
  - **扩展曲目（149 首）**：覆盖 23 位华语歌手共 148 首（邓丽君 15、许嵩 10、王菲 9、梁静茹 8、薛之谦 8、林宥嘉 8、刘德华 8、张宇 8、蔡依林 7、张杰 7、张学友 6、张惠妹 6、李健 6、刘若英 6、张靓颖 6、田馥甄 5、张信哲 5、李荣浩 4、五月天 4、王力宏 4、毛不易 4、孙燕姿 3、陶喆 2），以及 `hong-mei-gui-diamond-zhang`《红玫瑰》（张碧晨翻唱版本，档案已明确标注原唱陈奕迅）。

### 《传奇》钢琴独奏（`chuan-qi`，1 首）

- **谱源**　采用[人人钢琴第 5746 号《传奇》](https://www.everyonepiano.cn/Music-5746.html)，[公开谱库中的原文件](https://github.com/hsdllcw/everyonepiano-music-database/tree/688a6e3b4f274e74dec471a3956d20eaf20e46e2/流行/传奇-王菲)署名 EOPer，按王菲演唱版记谱。核对[首页](https://www.everyonepiano.cn/Stave-5746-1.html)与[转调页](https://www.everyonepiano.cn/Stave-5746-3.html)，原谱为 E 大调，四四拍，每分钟 72 拍，第 34 至 41 小节转到 G 大调。
- **原唱与移调**　李健 2003 年《似水流年》[录音资料](https://songdata.io/track/2qb3FHsSBAHZXGfM2JtLir/-by-Li-Jian)标为 B 大调、每分钟 128 拍，按[弹唱谱](https://www.guitarworld.com.cn/pu/q69586)的慢拍记为 64 拍。[第 114 首的和弦标注](https://github.com/music-x-lab/POP909-Dataset/blob/master/POP909/114/chord_audio.txt)在约 128 秒处转为 D、G、A、D，随后经 F♯7 回到 B。自动调性标注将该段识别为关系小调 B 小调。独奏谱整体下移纯四度，保留间奏升高小三度的写法，第 42 小节回到 B 大调。
- **转换与核验**　直接读取双手音符与两次调性切换，去除开头两秒等待。共 76 小节、953 次起音，逐音力度除以 127，保留五位小数。第 6、22、38、138、170 拍（从 0 计）遇到左手与右手长音同键，由右手按原力度复按并延续到原长音结束。源文件没有独立踏板事件，按小节换踏板，旋律较密时在第三拍再换一次。指法由曲库计算。所有起音落在十六分音符网格上，无同键重叠、双手交叉或三维碰撞。
- **许可**　[谱库许可](https://github.com/hsdllcw/everyonepiano-music-database/blob/688a6e3b4f274e74dec471a3956d20eaf20e46e2/LICENSE)为 MIT。[维护者的说明](https://github.com/hsdllcw/everyonepiano-music-database/blob/688a6e3b4f274e74dec471a3956d20eaf20e46e2/README.md)附有同意分享 EOP 文件的记录，未见本曲词曲和独奏改编的单独授权。以下为谱库许可原文。

<details>
<summary>MIT License · hsdllcw</summary>

```text
MIT License

Copyright (c) 2020 hsdllcw

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

</details>

### 2. 陈奕迅专题扩展（`pop-eason-*.json`，24 首）

- **来源数据库与解析工具**：[`hsdllcw/everyonepiano-music-database`](https://github.com/hsdllcw/everyonepiano-music-database)（源自 EveryonePiano 社区分享 `.eop` 谱库，无单独 LICENSE 文件），通过公开规范 [`emizuki/eop2midi`](https://github.com/emizuki/eop2midi) 的纯 Python 移植脚本无损解码为标准 MIDI 后转换为 PianoVis 乐谱（零自造音符）。
- **目录与文件**：`public/scores/pop-eason-*.json`、`src/data/catalog/popExtraCatalog.ts`、`src/data/songDetailsPopExtra.ts`
- **收录明细（共 24 首，29,658 个音符；陈奕迅名下合计 30 首）**：
  - `pop-eason-fushishanxia`《富士山下》（2,634 音符，独立华彩独奏编配，区别于 `ai-qing-zhuan-yi`《爱情转移》1,608 音符）、`pop-eason-k-song-king`《K歌之王》、《浮夸》（`fukua`）、《孤勇者》（`guyongzhe`）、《好久不见》（`long-time-no-see`）、《淘汰》（`elimination`）、《最佳损友》（`best-friend`）、《你的背包》（`your-backpack`）、《稳稳的幸福》（`steady-happiness`）、《单车》（`bike`）、《红玫瑰（陈奕迅原版）》（`red-rose`）、《我们》（`us`）、《陪你度过漫长岁月》（`companion`）、《让我留在你身边》（`stay-with-me`）、《圣诞结》（`christmas`）、《人来人往》（`people-come-and-go`）、《一丝不挂》（`unattached`）、《苦瓜》（`bitter-melon`）、《倾城》（`qingcheng`）、《Lonely Christmas》（`lonely-christmas`）、《兄妹》（`xiongmei`）、《你给我听好》（`nigeiwotinghao`）、《婚礼的祝福》（`hunlidezhufu`）、《岁月如歌》（`suiyueruge`）。
- **《圣诞结》**　改用[人人钢琴第 14779 号《圣诞结》C 调简单版](https://www.everyonepiano.com/Music-14779.html)，替换第 8562 号编配。源文件标为 6/8 拍，四分音符每分钟 100 拍。每小节占 3 个四分音符，共 146 小节。第 41、74 小节起的副歌以八分音符为单位，保留九处滚奏。原始 1,287 次起音中，第 85、184 拍双手同弹中央 C，各保留旋律音，另在同键重奏前释放长音。按原力度除以 127 保留两位小数，共 1,285 音。指法、分段力度记号及踏板为曲库演奏标注。
- **《Lonely Christmas》**　沿用[人人钢琴第 1528 号谱](https://github.com/hsdllcw/everyonepiano-music-database/tree/688a6e3b4f274e74dec471a3956d20eaf20e46e2/流行/lonely%20christmas-陈奕迅-圣诞歌曲)。原文件标为 1/4，曲库曾按 4/4 分小节。开头两个八分音符弱起后，左手 524 音中的 508 音落在间隔 1.5 个四分音符的重拍上，与[同曲 6/8 拍编配](https://www.guitarworld.com.cn/pu/q51180)吻合。保留每分钟 104 个四分音符及全部音符事件，从第 1 拍起每 3 拍一小节，共 128 个完整小节。踏板随小节及尾声换和声，保留结尾放缓的时值。
- **加工与校验**：全部 24 首满足 `firstBeat === 0.0`、0 左右手倒置/重叠交叉、单手并发 ≤ 5、跨度 ≤ 13 半音、MIDI `21..108`、力度 `0.15..1.0`、指法 `1..5`、`tempoMarking` 与双语词表完全一致。

### 3. 其他点名流行曲目与华语/欧美金曲（109 首）

- **来源与解析**：[`hsdllcw/everyonepiano-music-database`](https://github.com/hsdllcw/everyonepiano-music-database)，经 [`emizuki/eop2midi`](https://github.com/emizuki/eop2midi) 无损解码。
- **冯曦妤《A Little Love》（1 首）**：`pop-fiona-a-little-love`（1,510 个音符，`80 BPM` `Andante`，`F 大调 (1♭)`，6 级）。
- **林俊杰《愿与愁》（`pop-famous-jj-yuanyuchou`，1 首）**：采用 [`hsdllcw/everyonepiano-music-database`](https://github.com/hsdllcw/everyonepiano-music-database/tree/688a6e3b4f274e74dec471a3956d20eaf20e46e2/流行/愿与愁-林俊杰)（`musicNo: 0015295`，`EOPer` 编配，v301 格式，MIT 仓库），经 `emizuki/eop2midi` 规范解码并保留原生双手分配标记。原 EOP 文件为全白键 a 小调记谱，入库时整体上移纯五度（`+7` 半音）还原至原曲 e 小调（1♯ `F♯`，音域 `B1–D6`），保留 `4/4` 拍、`72 BPM` `Andante`，去除开头 2 秒等待使首音归零，共 1,269 音符、278 拍（尾声前第 65 小节为原曲 2 拍呼吸过渡段）。原谱仅 1 处跨手同键重叠（第 8 小节第 3.75 拍左手 `G4` 与第 4.75 拍右手 `G4`），截断左手持音后同键冲突归零；保留原谱逐音力度，按和声低音换根周期补充 113 处延音踏板事件与 13 处力度记号。
- **华语世纪金曲第一批（`pop-famous-*.json`，54 首）**：周杰伦 12 首、林俊杰 8 首（含《愿与愁》）、冯曦妤《Proud of You》1 首、Beyond 3 首、张国荣 / 李宗盛 2 首、邓紫棋 3 首、邓丽君 2 首、孙燕姿 1 首、五月天 3 首及 19 首华语经典。（审计剔除 1 份半音簇异常源文件《朋友》。）
- **第 6 波华语精选与欧美流行经典（`pop-famous-*.json`，54 首，69,591 个音符；`pop-famous-*` 合计 108 首）**：
  - **华语精选（35 首）**：张学友 4 首（《吻别》《一千个伤心的理由》《她来听我的演唱会》《祝福》）、周杰伦 7 首（《星晴》《说好不哭》《退后》《轨迹》《借口》《给我一首歌的时间》《等你下课》）、其他华语经典 24 首（《冰雨》《我怀念的》《分手快乐》《慢冷》《寂寞寂寞就好》《刚刚好》《李白》《模特》《断桥残雪》《烟火里的尘埃》《以后别做朋友》《你，好不好？》《爱人错过》《欧若拉》《小半》《奇妙能力歌》《安和桥》《盛夏的果实》《这世界那么多人》《红色高跟鞋》《爱很简单》《普通朋友》《大城小爱》《来自天堂的魔鬼》）。
  - **欧美经典（19 首）**：`Someone Like You`、`Rolling in the Deep`、`Viva La Vida`、`Fix You`、`Hey Jude`、`Bohemian Rhapsody`、`Perfect`、`Shape of You`、`All of Me`、`Love Story`、`When I Was Your Man`、`You Raise Me Up`、`Right Here Waiting`、`Yesterday Once More`、`Imagine`、`Faded`、`Shallow`、`A Thousand Years`、`Just the Way You Are`。（跳过音符不足 350 的 `beatles-yesterday`。）

### 4. 1990–2020 经典钢琴流行精选（19 首）

- **来源与筛选**：仅收录发行于 1990–2020 年、原调准确、时长 >= 3 分钟、音符数 >= 800、节拍网格漂移率 `offGridRatio < 2%`、`rhStealsLhAccomp === 0`、保留原始力度且通过全量三维手键审计的精编独奏谱：
  - **华语经典（11 首，源自 [`music-x-lab/POP909-Dataset`](https://github.com/music-x-lab/POP909-Dataset)，原调原速与真实踏板事件）**：辛晓琪《味道》（`wei-dao`）、周华健《朋友》（`peng-you`）、莫文蔚《忽然之间》（`hu-ran-zhi-jian`）、周传雄《黄昏》（`huang-hun`）、飞儿乐团《我们的爱》（`wo-men-de-ai`）、周传雄《寂寞沙洲冷》（`ji-mo-sha-zhou-leng`）、南拳妈妈《下雨天》（`xia-yu-tian`）、杨宗纬《洋葱》（`yang-cong`）、范玮琪《最重要的决定》（`zui-zhong-yao-de-jue-ding`）、苏打绿《我好想你》（`wo-hao-xiang-ni`）、那英《默》（`mo-na-ying`）。
  - **欧美经典（6 首，源自 [`quangvu16/Piano-Led`](https://github.com/quangvu16/Piano-Led) 原调双轨 MIDI）**：Whitney Houston《I Will Always Love You》（`whitney-i-will-always-love-you`）、OneRepublic《Apologize》（`onerepublic-apologize`）、Adele《Hello》（`adele-hello`）、Adele《All I Ask》（`adele-all-i-ask`）、Sia《Unstoppable》（`sia-unstoppable`）、Lady Gaga《Always Remember Us This Way》（`lady-gaga-always-remember-us-this-way`）。
  - **欧美经典（2 首，源自 [`hsdllcw/everyonepiano-music-database`](https://github.com/hsdllcw/everyonepiano-music-database) 经 [`emizuki/eop2midi`](https://github.com/emizuki/eop2midi) 无损解码，0.00% 网格漂移原调）**：Oasis《Don't Look Back in Anger》（`oasis-dont-look-back-in-anger`）、Rihanna ft. Mikky Ekko《Stay》（`rihanna-stay`）。
  - **严格淘汰项**：网格漂移 >= 2% 的《爱》（2.97%）、《我的歌声里》（2.58%）、《独家记忆》（2.00%），以及左手响度高于右手的《In the End》等均已剔除。

### 5. 现代独奏钢琴、原生钢琴影视原声与钢琴流行扩充（44 首）

- **目录与文件**：`public/scores/{mod-ext,ost-piano,pop-ext}-*.json`、`src/data/catalog/modernPopExpandCatalog.ts`、`src/data/songDetailsModernPopExpand.ts`、`src/data/songMetaEnModernPopExpand.ts`
- **来源仓库与分类明细（共 44 首：现代钢琴 10 首 + 原生钢琴影视原声 9 首 + 钢琴流行 25 首）**：
  - [`hsdllcw/everyonepiano-music-database`](https://github.com/hsdllcw/everyonepiano-music-database)（MIT License，经 `emizuki/eop2midi` 规范解码，33 首）：包括艾奥迪《清晨》、克莱德曼《杜兰的微笑》《乡愁》、劳尔·迪·布拉西奥《童心》、林海《欢沁》、神秘园《诺言》，电影《海上钢琴师》《不能说的秘密》（5 首原生钢琴曲）、《你的名字。》《三叶的主题》与《言叶之庭》原生钢琴配乐，以及《Piano Man》《The Scientist》《Clocks》《If I Ain't Got You》《The Sound of Silence》《Easy on Me》《以父之名》《下一站天后》《漠河舞厅》等中外钢琴流行代表作（严格剔除非原生钢琴配乐《脚踏车》）。
  - [`lucasnfe/adl-piano-midi`](https://github.com/lucasnfe/adl-piano-midi)（精编双轨钢琴库，9 首）：艾奥迪《另一段人生》《美丽之夜》、喜多郎《喜悦》，披头士《Let It Be》《Yesterday》《Blackbird》、埃尔顿·约翰《Can You Feel the Love Tonight》《Circle of Life》、比利·乔尔《Honesty》。
  - [`Lynri-Watts/midi-model-fork`](https://github.com/Lynri-Watts/midi-model-fork)（Apache-2.0 License，双轨钢琴独奏谱，2 首）：李闰珉《Reason》、《你的名字。》插曲《黄昏之时》。

### 6. 用户提供乐谱手动校对录入

- **`mod-spider-at-midnight`《午夜蜘蛛（塔兰泰拉舞曲）》（Tarantella (Spider at Midnight)，Glenda Austin，© 1996 The Willis Music Co.）**：依据用户提供的三页印制琴谱照片逐小节核对录入，a 小调、6/8 拍、`Animato`（四分音符 144 BPM，相当于附点四分音符 96 BPM）。原谱 47 小节，按 `D.C. al Coda` 展开为 63 小节（189 拍，316 个音符，3 处延音踏板），完整保留原谱指法标注、力度起伏、`rit.` 及尾声渐强至 `a` 小调主和弦；版权归原作者及 The Willis Music Co. 所有，仅作个人学习练习，不纳入 App Store 内置公版曲库。

### 7. 2026 年现代钢琴、奥斯卡影视原声、华语流行与进行曲狂想曲扩充（127 首）

- **目录与文件**：`src/data/catalog/catalogExpand2026.ts`、`src/data/songDetailsExpand2026.ts`、`src/data/songMetaEnExpand2026.ts`
- **来源统计**：`hsdllcw/everyonepiano-music-database` +116 首、`Lynri-Watts/midi-model-fork` +7 首、`piano-midi.de` +2 首、`quangvu16/Piano-Led` +2 首，均经过人工独奏谱筛选、网格与声部核验、`solidify_score_fingerings.mjs` 指法固化及 `audit_candidate_score.mjs --check-hands` 三维手键检查。
- **分类明细（共 127 首）**：
  - **现代钢琴（+44 首）**：马克西姆《汉娜之眼》《古巴舞曲》《中国狂想曲》《新世界钢琴协奏曲》、邦德乐团《Victory》、神秘园《帕萨卡利亚》、李闰珉 7 首、班得瑞 6 首、DJ Okawari 2 首、雅尼 2 首、凯文·科恩 3 首、布莱恩·克莱恩《给西耶娜的歌》、乔治·温斯顿《渴望与爱》、高至豪 Pianoboy 5 首、阿南亮子、奥拉维尔·阿纳尔兹、马克斯·里希特、乔恩·施密特、喜多郎《丝绸之路》、格什温《蓝色狂想曲》、拉赫玛尼诺夫《帕格尼尼主题狂想曲第 18 变奏》、皮亚佐拉《自由探戈》、拉威尔《波莱罗舞曲》、《贝多芬病毒》、吴金黛/范宗沛《森林狂想曲》。
  - **影视原声（+27 首）**：汉斯·季默 7 首（含《盗梦空间：Time》《星际穿越：First Step / Day One》《达·芬奇密码》《珍珠港》《功夫熊猫》《超人：钢铁之躯》）、1990–2025 奥斯卡音乐奖影片代表曲（《美女与野兽》《阿拉丁》《勇敢的心》《泰坦尼克号》《美丽人生》《莎翁情史》《指环王 3》《放牛班的春天》《曾经》《贫民窟的百万富翁》《007：幽灵党》《黑豹》《007：无暇赴死》《奥本海默》《心灵奇旅》）、《真爱至上》《冰雪奇缘 2》、《星球大战：帝国反击战》《红色警戒 3：苏维埃进行曲》及《勇气之心》。
  - **华语流行（+46 首）**：周深 6 首、邓紫棋 6 首（含《喜欢你（邓紫棋版）》）、周杰伦 5 首、林俊杰 4 首、陈奕迅 4 首、薛之谦 4 首、李荣浩 4 首、许嵩 3 首、五月天 3 首、王力宏 3 首、张杰 3 首、毛不易 2 首（《平凡的一天》《故乡游》）。
  - **古典进行曲与舞曲（+10 首，仅收录公有领域作品）**：埃尔加《威风堂堂进行曲》、比才《斗牛士进行曲》、卡尔·泰克《旧友进行曲》、J. F. 瓦格纳《双头鹰进行曲》、《英国掷弹兵进行曲》、马奎纳《西班牙斗牛曲》、奥芬巴赫《康康舞曲》、罗西尼《威廉退尔序曲》、阿尔贝尼兹《卡迪斯 Op.47 No.4》、格拉纳多斯《西班牙舞曲第二号：东方》。

---

## 七、通用谱面清洗与质量校验

对全部钢琴乐谱（共 **1,979 份** 独立 JSON 乐谱）统一执行了以下清洗与校验流程：

1. **整小节前导空白与尾随静音裁剪（Leading/Trailing Silence Trim）**：
   - 针对原有 275 份乐谱执行整小节（`shiftMeasures * beatsPerMeasure`）偏移清洗，共裁剪 **37 首**（36 首前导空小节 + 1 首尾随长静音，完整保留弱起拍 `pickupBeats` 与小节强弱拍位置，同步更新 `pedalEvents`、`dynamics`、`totalBeats` 与预览谱条 `previewNotes`）。
   - 典型示例：`wo-zong-shi-yi-ge-ren-zai-lian-xi-yi-ge-ren`《我总是一个人在练习一个人》（`-28.0` 拍 / 7 个空小节）、`ri-bu-luo`《日不落》（`-20.0` 拍 / 5 个空小节）、`ke-bu-le` / `jian-ai` / `lian-ai-ing`（各 `-12.0` 拍 / 3 个空小节）、`ke-yi-le`《可以了》（`-8.0` 拍 / 2 个空小节）、`yin-tian-kuai-le`《阴天快乐》（`-4.0` 拍 / 1 个空小节）、`swan-lake`《天鹅湖》（裁剪尾随静音，`totalBeats` `128 → 112`）。
   - 全部新增曲目均在生成阶段保证 **0 个前导空小节**；同时对原有 381 份谱面完成 `pickupBeats > 0 && firstBeat > 0` 与前导微抖动归零清洗（跳过 `mxl-beethoven-symphony-5`、`mxl-clair-de-lune`、`mxl-la-campanella` 3 首 MusicXML 刻意前休止曲目）。
2. **音高有序的左右手分离**：在全量 194 首流行乐谱及 8 首 POP909 儿歌中实施动态音高排序分轨（保证同时及重叠时窗内满足 `max(left.midi) <= min(right.midi)`），彻底消除男声低音旋律与左手伴奏倒置引起的“手部重叠/打架”现象（校验结果：同时刻倒置为 `0`，延音重叠交叉为 `0`），单手并发上限 5 音，新增流行曲目单手跨度控制在 `14` 半音以内。
3. **人体工学指法与边界约束**：分轨后统一重算舒适的 `1..5` 指法编号，音高严格限定在 `21..108`，力度归一化至 `0.15..1.0`，零 `NaN` / `inf` / 负时间戳。
4. **倍速与调性校准**：对原数据集中出现半拍记谱（Half-time）的曲目（如 `ai-qing-zhuan-yi`、`hao-bu-rong-yi`、`ru-guo-ai-xia-qu`、`lian-ai-ing`、`wo-zou-yi-hou`、`xiao-chou`）统一进行 2× 节拍缩放与 BPM 修正；核校与实际主和弦走向不符的相对大小调标签（如 `bu-yao-shuo-hua` `B` 大调、`wu-tiao-jian` `C` 大调），并通过音高直方图与终结和弦核验修正 `beginnerExtraCatalog.ts` 中 9 首启蒙曲目的错标调号（包括 `beg-donkey`《小毛驴》`F 大调 → D♭ 大调 (5♭)`）。
5. **速度术语与元数据清理**：全部 941 首曲目的 `tempoMarking` 均与 `src/utils/musicTheory.ts` 的双语词表一一对应；清理全部 `names.popular` 中的专辑标签与宣传词，仅保留真实别名（如《十年》→《明年今日（粤语原版）》），并逐条核验歌词引用、专辑名称与发行年份。
6. **英皇 / 中国考级 1–10 级定级与纯英文元数据**：全库 941 首曲目完成 `1..10` 级难度校准（按考级锚点 + 谱面客观指标），并建立按需懒加载的纯英文零中文元数据分片（`songMetaEnCore.ts` 95 首、`songMetaEnClassical.ts` 427 首、`songMetaEnOst.ts` 211 首、`songMetaEnPopExtra.ts` 208 首，合计 **`941 / 941`，`CJK = 0`**）。

---

## 八、四乐器 3D 模型、实录音源、网页字体与分乐器来源索引

### 1. 分乐器曲库来源文档

| 乐器专区 | 曲目数 | 完整来源与核验文档 |
| --- | ---: | --- |
| 钢琴（`/`） | 1,977 | 本文档（1,977 份统一 JSON，覆盖 24 个谱源；`everyonepiano-music-database`、`piano-midi.de` 与 `POP909-Dataset` 为主要来源） |
| 小提琴（`/violin`） | 340 | [`VIOLIN_SCORE_SOURCES.md`](VIOLIN_SCORE_SOURCES.md)（27 个外部开源仓库 / 语料库） |
| 吉他（`/guitar`） | 361 | [`GUITAR_SCORE_SOURCES.md`](GUITAR_SCORE_SOURCES.md)（6 个外部开源仓库 / 语料库） |
| 架子鼓（`/drums`） | 83 | [`DRUMS_SCORE_SOURCES.md`](DRUMS_SCORE_SOURCES.md)（5 个真实开源/实录谱源，51 首附带同源多轨伴奏） |

### 2. 第二批扩充与邓紫棋《泡沫》原谱替换记录（2026-12）

- **《泡沫》（`pop-famous-gem-paomo`）原谱替换**：将旧版 `流行/泡沫-邓紫棋`（96 BPM、单一力度、0 踏板、主歌旋律落入低音区且右手反复敲击 E5+F5 小二度双音）替换为同仓库 [`hsdllcw/everyonepiano-music-database`](https://github.com/hsdllcw/everyonepiano-music-database) 的 `流行/泡沫-还原好听版`（C 大调、4/4 拍、68 BPM、71 个完整小节加 1.5 拍弱起、1,284 个音符、112 处踏板变化、6 档真实力度、时长约 4 分 12 秒，起音贴合节拍网点 100%）。手动将第 38.5 拍伴奏音 G3 归回左手后，已重新固化指法并通过离线与多帧三维手部审核。
- **第二批扩充（+137 首，`src/data/catalog/catalogExpand2026W2.ts`）**：净增现代钢琴 67 首、影视原声 15 首、华语流行 53 首与古典进行曲/画展名作 2 首（`hsdllcw/everyonepiano-music-database` 127 首、`Lynri-Watts/midi-model-fork` 9 首、`piano-midi.de` 1 首）。全部曲目通过去重、跨拍联合跨度裁剪、同键冲突清除、指法固化与离线/多帧三维手部审核，并同步更新 `src/data/songPopularity.ts`（全库 1,837 首均已评分）。
- **第三批扩充（+140 首，`src/data/catalog/catalogExpand2026W3.ts`）**：补全《海上钢琴师》4 首（`The Crave`、`Enduring Movement`、`A Mozart Reincarnated`、`平安夜（海上钢琴师版）`），并净增现代钢琴 49 首、影视与游戏原声 29 首（含《星球大战》《复仇者联盟》《驯龙高手》《头脑特工队》《美食总动员》《燃情岁月》《泰坦尼克号》《阿凡达》《哈利·波特》《放牛班的春天》《爱乐之城》《登月第一人》《魔女宅急便》《天空之城》《传说之下》《塞尔达传说》）、华语流行 12 位重点歌手 54 首及 1928 年前公有领域古典进行曲与拉格泰姆 4 首（`hsdllcw/everyonepiano-music-database` 137 首、`Lynri-Watts/midi-model-fork` 3 首）。4 首古典新增曲目已显式登记至 `EOP_CLASSICAL_IDS`，3 首 `Lynri-Watts/midi-model-fork` 曲目已登记至 `LYNRI_IDS` 并归入影视与游戏原声分区。全部 140 首通过指法固化、封面预览生成、6 语种词条同步与全量核验（全库 1,977 首均已评分）。

### 2. 3D 模型、音源采样与网页字体

| 资源 | 来源 | 协议 / 授权 | 用途 |
| --- | --- | --- | --- |
| 3D 手部模型（`left.glb`、`right.glb`） | [`@webxr-input-profiles/assets`](https://github.com/immersive-web/webxr-input-profiles) | **MIT License** | 四乐器共用 3D 半透明双手与指法演示（`public/models/hands/`） |
| 3D 鼓手人物模型（`drummer.glb`） | Three.js 官方示例（[`mrdoob/three.js`](https://github.com/mrdoob/three.js)，`readyplayer.me.glb`） | **MIT License** | 架子鼓专区 3D 鼓手人物与双臂双腿逆运动学演示（`public/models/drums/ATTRIBUTION.md`） |
| 3D 小提琴模型（`violin.glb`） | Voldepreuss（[Sketchfab](https://sketchfab.com/3d-models/violin-0162dea1b1044cd281c57af5e5fc2046)） | **CC-BY-4.0** | 小提琴专区三维琴体渲染（`public/models/violin/ATTRIBUTION.md`） |
| 3D 小提琴琴弓（`bow.glb`） | CharlotteMeehan（[Sketchfab](https://sketchfab.com/3d-models/violin-bow-af332828a42f4f8cbbe81bea3de0b00d)） | **CC-BY-4.0** | 小提琴专区三维运弓演示（`public/models/violin/ATTRIBUTION.md`） |
| 3D 古典吉他模型（`guitar.glb`） | Ya / `Yarik16`（[Sketchfab](https://sketchfab.com/3d-models/guitar-f8ccd75e8c2648ffbbc9e6208ed919c1)） | **CC-BY-4.0** | 吉他专区六弦三维琴体与品位渲染（`public/models/guitar/ATTRIBUTION.md`） |
| Salamander Grand Piano 三角钢琴采样 | Alexander Holm（[`sfzinstruments/SalamanderGrandPiano`](https://github.com/sfzinstruments/SalamanderGrandPiano) · MP3：[`Tonejs/audio`](https://github.com/Tonejs/audio)） | **CC-BY-3.0** | 30 个 MP3 采样自托管于 `public/audio/salamander/`（`1.92 MB`） |
| SolfeSinger 真人感唱名采样（`samples/010`） | Frieve-A（[`Frieve-A/solfesinger`](https://github.com/Frieve-A/solfesinger)） | **MIT License** | 21 个唱名采样经频谱分析后自托管于 `public/audio/solfege/` |
| 小提琴独奏实录多采样（15 音） | [`nbrosowsky/tonejs-instruments`](https://github.com/nbrosowsky/tonejs-instruments)（`samples/violin/`） | **CC-BY-3.0** | 自托管于 `public/audio/violin/`（`ATTRIBUTION.md`） |
| 古典尼龙弦吉他实录多采样（18 音） | [`nbrosowsky/tonejs-instruments`](https://github.com/nbrosowsky/tonejs-instruments) / Freesound `11573__quartertone__classicalguitar-multisampled` | **CC-BY-3.0** | 自托管于 `public/audio/guitar/`（`ATTRIBUTION.md`） |
| Salamander Drumkit 架子鼓实录多采样（20 音） | Alexander Holm / Rytmenpinne（[Internet Archive 原版归档](https://archive.org/details/SalamanderDrumkit) · SFZ：[`endolith/Salamander-Drumkit`](https://github.com/endolith/Salamander-Drumkit) · FLAC 镜像：[`studiorack/salamander-drumkit`](https://github.com/studiorack/salamander-drumkit)） | **CC-BY-SA-3.0** | 自托管于 `public/audio/drums/`（`ATTRIBUTION.md`） |
| 鸿蒙字体（HarmonyOS Sans SC） | jsDelivr CDN（`fastly.jsdelivr.net/npm/harmonyos-sans-sc-webfont-splitted@1.1.0`） | **免费商用** | 网页界面与 3D 钢琴铭牌文字，按 `unicode-range` 按需加载分片 `.woff2` |

---

## 九、项目开源协议

PianoVis 源代码本身基于 **MIT License** 开源发布，详见仓库根目录 [`LICENSE`](../LICENSE)。上述第三方乐谱、3D 模型与音源仍各自遵循其原始许可协议与版权声明。
