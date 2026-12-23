# 架子鼓曲库来源与真实鼓谱说明（Drum Score Sources & Audit）

本文档记录 `ypwhs/PianoVis` 架子鼓专区（`/drums`）全部 **83 首** 真实开源架子鼓谱与职业鼓手实录数据的来源仓库、许可证、分类统计、多格式解析规范、同源伴奏提取说明及逐曲文件索引。所有曲目均由可复现解析脚本 `scripts/drum_score_parser.mjs` 与入库脚本 `scripts/ingest_real_drum_scores.mjs` 直接从外部真实原谱生成，并通过 `scripts/drum_qa_check.mjs` 与 `scripts/drum_scores.test.mjs` 强制核验。

> **真实性声明**：架子鼓专区严禁使用程序自动编配鼓点或从钢琴独奏谱派生充数。所有 83 首曲目均在目录条目与 `public/drum-scores/*.json` 中如实登记外部公开仓库标识 `sourceRepo` 与精确文件路径 `sourceFile`；原有临时脚本生成器已被彻底移除并写入自动化测试门禁。

## 一、曲库分类与同源伴奏总览（83 首）

| 目录分包文件 | 类别 | 曲目数 | 同源伴奏曲数 | 总鼓击数 |
| --- | --- | ---: | ---: | ---: |
| `src/data/drums/catalog/popRockCatalog.ts` | 流行摇滚 (`pop`) | 34 | 34 | 42,644 |
| `src/data/drums/catalog/ostCatalog.ts` | 影视动漫游戏 (`ost`) | 11 | 11 | 13,444 |
| `src/data/drums/catalog/classicalCatalog.ts` | 古典与跨界 (`classical`) | 6 | 6 | 9,105 |
| `src/data/drums/catalog/modernGrooveCatalog.ts` | 爵士与现代律动 (`modern`) | 14 | 0 | 7,692 |
| `src/data/drums/catalog/etudeCatalog.ts` | 基本功与过门 (`etude`) | 10 | 0 | 888 |
| `src/data/drums/catalog/beginnerCatalog.ts` | 启蒙入门 (`beginner`) | 8 | 0 | 1,320 |
| **合计** | **全 6 分类** | **83** | **51** | **75,093** |

- **总伴奏音符数**：163,463（全部提取自与鼓轨完全相同的多轨 MIDI 或 AlphaTab 乐队总谱，拍号、速度、反复跳转与段落长度 100% 同步）。
- **质量门禁**：`offGrid = 0 (0.000%)`、`sameKey = 0`、`limbConflicts = 0`、`previewNotes = []`（构建期自动打包为 `previews/drum-previews.v1.bin`，不入库）。

## 二、外部开源乐谱与实录数据仓库汇总

| 上游仓库 / 数据集 (`sourceRepo`) | 曲目数 | 原始格式 | 许可 / 属性 | 说明与代表内容 |
| --- | ---: | --- | --- | --- |
| [`thewildwestmidis/midis`](https://github.com/thewildwestmidis/midis) | 28 | `.mid` (SMF 多轨) | 公开开源 MIDI 档案（GM Channel 10） | Queen、Michael Jackson、Eagles、Guns N' Roses、Metallica、AC/DC、Nirvana、Linkin Park、Green Day、Pink Floyd、Oasis、The Beatles、RHCP、Europe、a-ha、The White Stripes 及星球大战、加勒比海盗、JoJo、空洞骑士、Undertale、拉德茨基进行曲、1812 序曲、贝多芬病毒 |
| [`jitashe.org`](https://www.jitashe.org/) | 22 | AlphaTab GTP `.json` | 公开乐队总谱（完整鼓轨 + 多轨伴奏） | Beyond、周杰伦、五月天、逃跑计划、许巍、伍佰、朴树、黑豹乐队、邓紫棋、赵雷、陈奕迅、JerryC《卡农摇滚版》、马克西姆《克罗地亚狂想曲（摇滚版）》、灌篮高手、EVA、火影忍者、鬼灭之刃 |
| [`jkobti/stickflow-drum-patterns`](https://github.com/jkobti/stickflow-drum-patterns) | 18 | `.musicxml` | **CC0-1.0** | 标准无音高五线鼓谱：Roll、Flam、Flam Accent/Tap/Paradiddle/Paradiddlediddle、Swiss Army Triplet、整小节通鼓过门、波萨诺瓦及零基础四拍/八拍/十六分/三拍子律动 |
| [`magenta/groove-midi-dataset`](https://magenta.tensorflow.org/datasets/groove) | 14 | `.mid` | **CC BY 4.0**（Google Magenta） | 职业鼓手在 Roland TD-11 电鼓上的真实表演录音，保留微时值摇摆与细腻鬼音，涵盖 Jazz Swing/Waltz/Linear/Fusion、Funk、Purdie Shuffle、Blues Shuffle、Afrobeat、Afro-Cuban Bembé、5/8 拍梅伦格、Second Line、Reggae、Motown Soul、5/4 前卫摇滚 |
| [`bitmidi.com`](https://bitmidi.com/) | 1 | `.mid` (SMF 多轨) | 公开交响多轨 MIDI | 拉威尔《波莱罗》（Boléro）完整小军鼓固定型渐强版 |

## 三、多格式解析与同源伴奏提取规范

1. **标准 13 件套 GM 打击乐映射**：统一将原始 MIDI 音高（含 Roland TD-11 闭镲边 `22`、开镲边 `26`、落地通鼓边 `58` 及底鼓 `35`/副军鼓 `40` 等）映射至 13 个标准音高（`36, 37, 38, 42, 43, 44, 45, 46, 48, 49, 51, 53, 57`）。
2. **SMF `.mid` 解析**：严格仅读取 Channel 10 作为鼓轨；同步提取同文件非 Channel 10 声部（过滤 GM 112–127 音效轨，折算至钢琴音域 `28–96`、每拍槽最多保留 6 声部、柔和力度 `34–88` 及 sustain CC64 踏板）作为同源伴奏 `backingNotes`。
3. **AlphaTab GTP 总谱解析**：对鼓轨与其他乐队声部（钢琴/键盘/吉他/贝斯）共用同一套 `masterbars` 反复与一二房子展开序列，确保全曲段落对齐一致。
4. **MusicXML 鼓谱解析**：严格按标准将 `<midi-unpitched>` 减 1 转换为 GM MIDI；短练习片段仅按原谱整段循环 6–8 遍方便连贯跟练，不改写任何原始音符。
5. **网格与四肢分配**：自动适配直拍（十六分）或摇摆/三连音细分，去重同拍同鼓件（`sameKey = 0`），限制每拍手部同时击打不超过 2 件并自动在快速连击时交替左右手（`limbConflicts = 0`）。

## 四、全量 83 首曲目逐曲溯源明细

| 鼓谱 ID | 曲名 | 作曲 / 艺人 | 分类 | BPM | 拍号 | 鼓击 | 同源伴奏 | 上游来源 (`sourceRepo`) | 文件路径 (`sourceFile`) |
| --- | --- | --- | --- | ---: | --- | ---: | ---: | --- | --- |
| `drm-pop-haikuo-tiankong` | 海阔天空 | Beyond | `pop` | 75 | 4/4 | 1304 | 4290 | `jitashe.org` | `tab/188469/` |
| `drm-pop-guanghui-suiyue` | 光辉岁月 | Beyond | `pop` | 72 | 4/4 | 814 | 5606 | `jitashe.org` | `tab/1348395/` |
| `drm-pop-buzai-youyu` | 不再犹豫 | Beyond | `pop` | 132 | 4/4 | 1558 | 5199 | `jitashe.org` | `tab/173426/` |
| `drm-pop-jay-daoxiang` | 稻香 | 周杰伦 | `pop` | 80 | 4/4 | 632 | 1186 | `jitashe.org` | `tab/1301331/` |
| `drm-pop-mayday-juejiang` | 倔强 | 五月天 | `pop` | 78 | 4/4 | 1415 | 3908 | `jitashe.org` | `tab/1404296/` |
| `drm-pop-mayday-turan` | 突然好想你 | 五月天 | `pop` | 70 | 4/4 | 649 | 2857 | `jitashe.org` | `tab/19235/` |
| `drm-pop-mayday-ganbei` | 干杯 | 五月天 | `pop` | 72 | 4/4 | 1067 | 2968 | `jitashe.org` | `tab/1406080/` |
| `drm-pop-yekongzhong` | 夜空中最亮的星 | 逃跑计划 | `pop` | 107 | 4/4 | 506 | 1676 | `jitashe.org` | `tab/29108/` |
| `drm-pop-xuwei-lanlianhua` | 蓝莲花 | 许巍 | `pop` | 90 | 4/4 | 1052 | 4181 | `jitashe.org` | `tab/1938/` |
| `drm-pop-xuwei-cengjing` | 曾经的你 | 许巍 | `pop` | 95 | 4/4 | 1160 | 5713 | `jitashe.org` | `tab/1925/` |
| `drm-pop-wubai-nuowei` | 挪威的森林 | 伍佰 & China Blue | `pop` | 70 | 4/4 | 1531 | 2699 | `jitashe.org` | `tab/1724/` |
| `drm-pop-pushu-pingfan` | 平凡之路 | 朴树 | `pop` | 84 | 4/4 | 766 | 1607 | `jitashe.org` | `tab/56535/` |
| `drm-pop-heibao-wudi` | 无地自容 | 黑豹乐队 | `pop` | 121 | 4/4 | 1543 | 4103 | `jitashe.org` | `tab/18579/` |
| `drm-pop-gem-guangnian` | 光年之外 | 邓紫棋 | `pop` | 88 | 4/4 | 687 | 2249 | `jitashe.org` | `tab/1332960/` |
| `drm-pop-zhaolei-chengdu` | 成都 | 赵雷 | `pop` | 85 | 6/8 | 401 | 1425 | `jitashe.org` | `tab/1310026/` |
| `drm-pop-eason-fukua` | 浮夸 | 陈奕迅 | `pop` | 102 | 6/8 | 705 | 2339 | `jitashe.org` | `tab/1294743/` |
| `drm-pop-queen-bohemian` | 波西米亚狂想曲 | Queen | `pop` | 71 | 4/4 | 1102 | 2811 | `thewildwestmidis/midis` | `Bohemian-Rhapsody-2.mid` |
| `drm-pop-mj-billie-jean` | Billie Jean | Michael Jackson | `pop` | 120 | 4/4 | 1686 | 2978 | `thewildwestmidis/midis` | `Michael Jackson - Billie Jean.mid` |
| `drm-pop-mj-beat-it` | Beat It | Michael Jackson | `pop` | 139 | 4/4 | 1669 | 3747 | `thewildwestmidis/midis` | `Michael Jackson - Beat It.mid` |
| `drm-pop-eagles-hotel` | 加州旅馆 | Eagles | `pop` | 75 | 4/4 | 1137 | 3368 | `thewildwestmidis/midis` | `Hotel-California.mid` |
| `drm-pop-gnr-sweet-child` | Sweet Child O' Mine | Guns N' Roses | `pop` | 128 | 4/4 | 1899 | 3949 | `thewildwestmidis/midis` | `Guns n Roses - Sweet Child O Mine.mid` |
| `drm-pop-metallica-sandman` | Enter Sandman | Metallica | `pop` | 130 | 4/4 | 2020 | 2756 | `thewildwestmidis/midis` | `Metallica - Enter Sandman.mid` |
| `drm-pop-metallica-nothing` | Nothing Else Matters | Metallica | `pop` | 69 | 6/8 | 902 | 2079 | `thewildwestmidis/midis` | `Metallica - Nothing Else Matters.mid` |
| `drm-pop-acdc-highway` | Highway to Hell | AC/DC | `pop` | 116 | 4/4 | 770 | 1913 | `thewildwestmidis/midis` | `ACDC.Highway to Hell K.mid` |
| `drm-pop-nirvana-lithium` | Lithium | Nirvana | `pop` | 123 | 4/4 | 1722 | 3054 | `thewildwestmidis/midis` | `Nirvana ~ Lithium - COMPLETE.mid` |
| `drm-pop-linkin-numb` | Numb | Linkin Park | `pop` | 110 | 4/4 | 1284 | 1167 | `thewildwestmidis/midis` | `linkin_park-numb.mid` |
| `drm-pop-greenday-idiot` | American Idiot | Green Day | `pop` | 186 | 4/4 | 1732 | 2797 | `thewildwestmidis/midis` | `American Idiot - Green Day (Fixed Drums).mid` |
| `drm-pop-pinkfloyd-brick` | Another Brick in the Wall | Pink Floyd | `pop` | 109 | 4/4 | 1513 | 2364 | `thewildwestmidis/midis` | `P.FLOYD.Another brick in the wall K.mid` |
| `drm-pop-oasis-wonderwall` | Wonderwall | Oasis | `pop` | 90 | 4/4 | 1405 | 3324 | `thewildwestmidis/midis` | `OASIS.Wonderwall K.mid` |
| `drm-pop-beatles-hey-jude` | Hey Jude | The Beatles | `pop` | 74 | 4/4 | 1163 | 2846 | `thewildwestmidis/midis` | `THE BEATLES.Hey Jude K.mid` |
| `drm-pop-rhcp-californication` | Californication | Red Hot Chili Peppers | `pop` | 96 | 4/4 | 2329 | 3866 | `thewildwestmidis/midis` | `Red Hot Chili Peppers - Californication.mid` |
| `drm-pop-europe-countdown` | The Final Countdown | Europe | `pop` | 118 | 4/4 | 1561 | 3494 | `thewildwestmidis/midis` | `EUROPE.The final countdown K.mid` |
| `drm-pop-aha-take-on-me` | Take On Me | a-ha | `pop` | 169 | 4/4 | 2061 | 1976 | `thewildwestmidis/midis` | `A HA.Take on me  K.mid` |
| `drm-pop-whitestripes-seven` | Seven Nation Army | The White Stripes | `pop` | 124 | 4/4 | 899 | 1430 | `thewildwestmidis/midis` | `White Stripes - Seven Nation Army .mid` |
| `drm-ost-slam-dunk` | 直到世界的尽头 | WANDS | `ost` | 104 | 4/4 | 1549 | 3403 | `jitashe.org` | `tab/12900/` |
| `drm-ost-cruel-angel` | 残酷天使的行动纲领 | 佐藤英敏 | `ost` | 90 | 4/4 | 846 | 1169 | `jitashe.org` | `tab/57464/` |
| `drm-ost-blue-bird` | 青鸟（Blue Bird） | 生物股长 | `ost` | 160 | 4/4 | 1613 | 3700 | `jitashe.org` | `tab/23476/` |
| `drm-ost-gurenge` | 红莲华 | LiSA | `ost` | 135 | 4/4 | 1961 | 2903 | `jitashe.org` | `tab/1349627/` |
| `drm-ost-star-wars` | 星球大战主题曲 | John Williams | `ost` | 125 | 4/4 | 1578 | 2326 | `thewildwestmidis/midis` | `DECO.Star wars.mid` |
| `drm-ost-pirates` | 加勒比海盗：He's a Pirate | Klaus Badelt / Hans Zimmer | `ost` | 200 | 4/4 | 704 | 957 | `thewildwestmidis/midis` | `Pirates of the Caribbean - He's a Pirate (2).mid` |
| `drm-ost-jojo-awaken` | Awaken（柱之男主题） | 岩崎琢 | `ost` | 90 | 4/4 | 2045 | 3533 | `thewildwestmidis/midis` | `Jojo's Bizarre Adventure- Awaken (Pillar Men theme).mid` |
| `drm-ost-hk-hallownest` | Enter Hallownest | Christopher Larkin | `ost` | 170 | 4/4 | 624 | 2282 | `thewildwestmidis/midis` | `Enter Hallownest - Hollow Knight.mid` |
| `drm-ost-hk-nightmare` | Nightmare King | Christopher Larkin | `ost` | 195 | 3/4 | 1350 | 6702 | `thewildwestmidis/midis` | `Nightmare King - Hollow Knight.mid` |
| `drm-ost-ut-hopes` | Hopes and Dreams | Toby Fox | `ost` | 170 | 4/4 | 850 | 1451 | `thewildwestmidis/midis` | `Hopes and Dreams - Undertale (WIP).mid` |
| `drm-ost-soviet-march` | Soviet March | James Hannigan | `ost` | 135 | 4/4 | 324 | 2626 | `thewildwestmidis/midis` | `Soviet March.mid` |
| `drm-cls-canon-rock` | 卡农（摇滚版） | Johann Pachelbel / JerryC | `classical` | 196 | 4/4 | 2008 | 5842 | `jitashe.org` | `tab/23523/` |
| `drm-cls-croatian-rhapsody` | 克罗地亚狂想曲（摇滚版） | Tonči Huljić / Maksim | `classical` | 190 | 4/4 | 876 | 1395 | `jitashe.org` | `tab/7413/` |
| `drm-cls-beethoven-virus` | 贝多芬病毒（悲怆改编） | Ludwig van Beethoven / BanYa | `classical` | 162 | 4/4 | 799 | 2432 | `thewildwestmidis/midis` | `Beethoven Virus (1).mid` |
| `drm-cls-radetzky` | 拉德茨基进行曲 | Johann Strauss I | `classical` | 190 | 4/4 | 768 | 2873 | `thewildwestmidis/midis` | `Radetzky-Marsch.mid` |
| `drm-cls-overture-1812` | 1812 序曲 | Pyotr Ilyich Tchaikovsky | `classical` | 60 | 4/4 | 574 | 5803 | `thewildwestmidis/midis` | `Overture 1812 - Peter Tchaikovsky.mid.mid` |
| `drm-cls-bolero` | 波莱罗（Boléro） | Maurice Ravel | `classical` | 62 | 3/4 | 4080 | 12141 | `bitmidi.com` | `bolero-3-mid` |
| `drm-mod-gmd-jazz-swing` | 爵士摇摆实录（4/4 Swing） | Magenta GMD · Drummer 1 | `modern` | 102 | 4/4 | 414 | — | `magenta/groove-midi-dataset` | `drummer1/session1/47_jazz_102_beat_4-4.mid` |
| `drm-mod-gmd-jazz-waltz` | 爵士圆舞曲实录（3/4 Jazz） | Magenta GMD · Drummer 1 | `modern` | 120 | 3/4 | 333 | — | `magenta/groove-midi-dataset` | `drummer1/session2/4_jazz_120_beat_3-4.mid` |
| `drm-mod-gmd-jazz-linear` | 线性爵士实录（Linear Jazz） | Magenta GMD · Drummer 1 | `modern` | 128 | 4/4 | 635 | — | `magenta/groove-midi-dataset` | `drummer1/session3/5_jazz-linear_128_beat_4-4.mid` |
| `drm-mod-gmd-jazz-fusion` | 融合爵士实录（Fusion） | Magenta GMD · Drummer 7 | `modern` | 96 | 4/4 | 511 | — | `magenta/groove-midi-dataset` | `drummer7/session2/115_jazz-fusion_96_beat_4-4.mid` |
| `drm-mod-gmd-funk` | 放克律动实录（Funk Pocket） | Magenta GMD · Drummer 8 | `modern` | 92 | 4/4 | 723 | — | `magenta/groove-midi-dataset` | `drummer8/session2/2_funk_92_beat_4-4.mid` |
| `drm-mod-gmd-purdie` | 半拍曳步实录（Purdie Shuffle） | Magenta GMD · Drummer 1 | `modern` | 130 | 4/4 | 508 | — | `magenta/groove-midi-dataset` | `drummer1/session1/239_funk-purdieshuffle_130_beat_4-4.mid` |
| `drm-mod-gmd-blues` | 蓝调曳步实录（Blues Shuffle） | Magenta GMD · Drummer 5 | `modern` | 72 | 4/4 | 580 | — | `magenta/groove-midi-dataset` | `drummer5/session1/17_blues-shuffle_72_beat_4-4.mid` |
| `drm-mod-gmd-afrobeat` | 阿非利加律动实录（Afrobeat） | Magenta GMD · Drummer 1 | `modern` | 94 | 4/4 | 715 | — | `magenta/groove-midi-dataset` | `drummer1/session3/11_afrobeat_94_beat_4-4.mid` |
| `drm-mod-gmd-afrocuban` | 非古贝姆贝实录（Afro-Cuban Bembé） | Magenta GMD · Drummer 1 | `modern` | 122 | 4/4 | 477 | — | `magenta/groove-midi-dataset` | `drummer1/session2/112_afrocuban-bembe_122_beat_4-4.mid` |
| `drm-mod-gmd-latin-merengue` | 5/8 拍梅伦格实录（Latin 5/8） | Magenta GMD · Drummer 5 | `modern` | 162 | 5/8 | 263 | — | `magenta/groove-midi-dataset` | `drummer5/session1/8_latin-venezuelan-merengue_162_beat_5-8.mid` |
| `drm-mod-gmd-secondline` | 新奥尔良第二线实录（Second Line） | Magenta GMD · Drummer 5 | `modern` | 99 | 4/4 | 843 | — | `magenta/groove-midi-dataset` | `drummer5/session2/6_neworleans-secondline_99_beat_4-4.mid` |
| `drm-mod-gmd-reggae` | 雷鬼律动实录（Reggae） | Magenta GMD · Drummer 5 | `modern` | 126 | 4/4 | 579 | — | `magenta/groove-midi-dataset` | `drummer5/session2/5_reggae_126_beat_4-4.mid` |
| `drm-mod-gmd-motown` | 摩城灵魂乐实录（Motown Soul） | Magenta GMD · Drummer 7 | `modern` | 148 | 4/4 | 564 | — | `magenta/groove-midi-dataset` | `drummer7/session2/54_soul-motown_148_beat_4-4.mid` |
| `drm-mod-gmd-prog-5-4` | 5/4 拍前卫摇滚实录（Prog 5/4） | Magenta GMD · Drummer 1 | `modern` | 110 | 5/4 | 547 | — | `magenta/groove-midi-dataset` | `drummer1/session2/111_rock-prog_110_beat_5-4.mid` |
| `drm-etu-sf-roll-1` | 基础军鼓滚奏练习 1（Roll 1） | StickFlow CC0 Collection | `etude` | 90 | 4/4 | 96 | — | `jkobti/stickflow-drum-patterns` | `rudiments/xml-rudiment-easy-roll-1.musicxml` |
| `drm-etu-sf-roll-3` | 十六分连击滚奏练习 3（Roll 3） | StickFlow CC0 Collection | `etude` | 90 | 4/4 | 128 | — | `jkobti/stickflow-drum-patterns` | `rudiments/xml-rudiment-easy-roll-3.musicxml` |
| `drm-etu-sf-flam` | 倚音击打（Flam） | StickFlow CC0 Collection | `etude` | 90 | 4/4 | 32 | — | `jkobti/stickflow-drum-patterns` | `rudiments/xml-rudiment-easy-flam-flam.musicxml` |
| `drm-etu-sf-flam-accent` | 重音倚音三连音（Flam Accent） | StickFlow CC0 Collection | `etude` | 90 | 4/4 | 36 | — | `jkobti/stickflow-drum-patterns` | `rudiments/xml-rudiment-easy-flam-flam-accent.musicxml` |
| `drm-etu-sf-flam-tap` | 倚音双击（Flam Tap） | StickFlow CC0 Collection | `etude` | 90 | 4/4 | 48 | — | `jkobti/stickflow-drum-patterns` | `rudiments/xml-rudiment-easy-flam-flam-tap.musicxml` |
| `drm-etu-sf-flam-paradiddle` | 倚音复合跳（Flam Paradiddle） | StickFlow CC0 Collection | `etude` | 90 | 4/4 | 48 | — | `jkobti/stickflow-drum-patterns` | `rudiments/xml-rudiment-easy-flam-flam-paradiddle.musicxml` |
| `drm-etu-sf-flam-pdd` | 倚音双复合跳（Flam Paradiddlediddle） | StickFlow CC0 Collection | `etude` | 90 | 4/4 | 72 | — | `jkobti/stickflow-drum-patterns` | `rudiments/xml-rudiment-easy-flam-flam-paradiddlediddle.musicxml` |
| `drm-etu-sf-swiss-triplet` | 瑞士军鼓三连音（Swiss Army Triplet） | StickFlow CC0 Collection | `etude` | 90 | 4/4 | 36 | — | `jkobti/stickflow-drum-patterns` | `rudiments/xml-rudiment-easy-flam-swiss-army-triplet.musicxml` |
| `drm-etu-sf-fill-1bar` | 整小节通鼓过门（1-Bar Fill #10） | StickFlow CC0 Collection | `etude` | 90 | 4/4 | 128 | — | `jkobti/stickflow-drum-patterns` | `fills/xml-fill-easy-standard-1-bar-10.musicxml` |
| `drm-etu-sf-bossa-clave` | 波萨诺瓦 Son Clave 律动 | StickFlow CC0 Collection | `etude` | 90 | 2/4 | 264 | — | `jkobti/stickflow-drum-patterns` | `grooves/xml-groove-medium-bossa-nova-w-son-clave-1.musicxml` |
| `drm-beg-sf-rock-q` | 零基础四分音符摇滚律动 | StickFlow CC0 Collection | `beginner` | 90 | 4/4 | 96 | — | `jkobti/stickflow-drum-patterns` | `grooves/xml-groove-easy-rock-1-quarter-note-feels.musicxml` |
| `drm-beg-sf-rock-8th` | 经典八分音符摇滚律动 | StickFlow CC0 Collection | `beginner` | 90 | 4/4 | 144 | — | `jkobti/stickflow-drum-patterns` | `grooves/xml-groove-easy-rock-2-8th-notes-feel.musicxml` |
| `drm-beg-sf-rock-16th` | 初识十六分音符踩镲律动 | StickFlow CC0 Collection | `beginner` | 90 | 4/4 | 240 | — | `jkobti/stickflow-drum-patterns` | `grooves/xml-groove-easy-rock-3-16th-notes-feel.musicxml` |
| `drm-beg-sf-rock-4` | 基础摇滚节奏变化练习 4 | StickFlow CC0 Collection | `beginner` | 90 | 4/4 | 156 | — | `jkobti/stickflow-drum-patterns` | `grooves/xml-groove-easy-rock-4.musicxml` |
| `drm-beg-sf-offbeat` | 反拍律动入门练习 | StickFlow CC0 Collection | `beginner` | 90 | 4/4 | 96 | — | `jkobti/stickflow-drum-patterns` | `grooves/xml-groove-easy-rock-9-off-beat-feel.musicxml` |
| `drm-beg-sf-waltz` | 三拍子圆舞曲基础律动 | StickFlow CC0 Collection | `beginner` | 90 | 3/4 | 192 | — | `jkobti/stickflow-drum-patterns` | `grooves/xml-groove-easy-standard-easy-3-4.musicxml` |
| `drm-beg-sf-waltz-triplet` | 三拍子三连音基础律动 | StickFlow CC0 Collection | `beginner` | 90 | 3/4 | 312 | — | `jkobti/stickflow-drum-patterns` | `grooves/xml-groove-easy-standard-easy-3-4-triplet.musicxml` |
| `drm-beg-sf-mozambique` | 入门莫桑比克通鼓律动 | StickFlow CC0 Collection | `beginner` | 90 | 4/4 | 84 | — | `jkobti/stickflow-drum-patterns` | `grooves/xml-groove-easy-mozambique-987.musicxml` |

## 五、版权与合规声明

- 本仓库不分发原始第三方 MIDI/GTP/MusicXML 下载包，仅保留解析规范化后的轻量化谱面 JSON 与逐曲溯源索引。
- Google Magenta Groove MIDI Dataset 遵循 **CC BY 4.0** 协议，StickFlow Drum Patterns 遵循 **CC0-1.0** 协议；其余公开社区乐谱仅供学习研究与三维可视化演奏练习使用。如有版权疑问或需移除指定曲目，请通过 GitHub Issue 联系维护者处理。
