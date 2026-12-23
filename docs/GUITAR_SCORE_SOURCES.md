# 吉他曲目乐谱与开源资源来源说明（Guitar Score Sources & Polyphony Audit）

本文档集中记录 PianoVis 吉他专区（`/guitar`）所收录的全部独奏古典吉他与原声指弹吉他开源乐谱仓库、许可证状态、分类数量统计、多弦复调和弦（双音至完整六弦大横按和弦）核验指标及解析规范。使用说明、快捷键与多视角界面截图画廊请见 [吉他专区使用文档与界面画廊](GUITAR.md)。

> **使用声明**：吉他专区收录的全部乐谱均源自公开开源数字乐谱仓库与公有领域学术语料库，仅供个人吉他学习、指板把位与横按指法研究及三维可视化演奏练习使用，不作任何商业用途。全部谱面均完整保留原谱低音声部、内声部伴奏与高音旋律的多弦复调织体，严禁使用音频自动转谱、严禁手工简化为单旋律或从钢琴曲库 `public/scores/` 剥离改写。如有版权疑问或需移除指定曲目，请通过 GitHub Issue 联系仓库维护者处理。

---

## 一、吉他曲库分类与多弦复调总览（392 首）

当前版本吉他专区共收录 **392 首** 经逐曲质量核验的完整独奏吉他作品（总计 **348,323 个音符**，其中 **380 首** 含真实多弦复调和弦，共保留 **68,245 处同时发声和弦**，含 **947 处完整六弦和弦**）：

| 分类 | 曲目数 | 单曲音符数（最少 / 中位 / 最多） | 含多弦和弦作品数 | 双音（2-Note） | 三音和弦（3-Note） | 四音和弦（4-Note） | 五音和弦（5-Note） | 六弦和弦（6-Note） | 最高同时发声弦数 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 启蒙（`beginner`） | 55 | 63 / 211 / 999 | 53 | 2,122 | 771 | 345 | 47 | 12 | 6 |
| 练习曲（`etude`） | 60 | 171 / 361 / 1,066 | 52 | 2,388 | 1,081 | 261 | 11 | 4 | 6 |
| 古典（`classical`） | 100 | 122 / 1,013 / 6,017 | 98 | 15,148 | 7,054 | 2,274 | 312 | 184 | 6 |
| 现代指弹（`modern`） | 26 | 510 / 1,140 / 2,494 | 26 | 2,521 | 1,862 | 1,048 | 180 | 83 | 6 |
| 影视原声（`ost`） | 36 | 258 / 655 / 1,679 | 36 | 3,237 | 1,405 | 994 | 138 | 147 | 6 |
| 流行（`pop`） | 115 | 338 / 903 / 3,247 | 115 | 10,743 | 6,197 | 5,791 | 1,368 | 517 | 6 |
| **合计** | **392** | **63 / 737 / 6,017** | **380** | **36,159** | **18,370** | **10,713** | **2,056** | **947** | **6** |

- **数据目录与按需代码切分**：
  - 谱面 JSON：`public/guitar-scores/{gbg,get,gcl,gmp,gpop}-*.json`（共 392 份，按需通过 `loadGuitarScoreJsonCached` 二级缓存加载，零首屏体积负担）
  - 分类目录：`src/data/guitar/catalog/{beginnerCatalog,etudeCatalog,classicalCatalog,modernOstPopCatalog,popExtraCatalog}.ts`（`previewNotes: []`，无内联英文长文），经 `src/data/guitar/guitarCatalogLoader.ts` 按需懒加载，英文详介独立存于 `src/data/guitar/guitarMetaEn.ts`
  - 溯源字段：每一份 JSON 与目录条目均完整记录外部仓库标识 `sourceRepo` 与上游精确文件路径 `sourceFile`

---

## 二、外部开源乐谱仓库与许可证汇总

| 上游开源仓库 / 语料库 (`sourceRepo`) | 收录曲数 | 原始格式 | 许可证 / 版权属性 | 代表曲目与覆盖分类 |
| --- | ---: | --- | --- | --- |
| [`maximoskp/classical_guitar_midi`](https://github.com/maximoskp/classical_guitar_midi) | 198 | `.mid` | 开源古典与独奏指弹吉他符号数据集 | `classical`（83 首）、`pop`（39 首）、`beginner`（26 首）、`modern`（26 首）、`etude`（12 首）、`ost`（12 首）：阿尔贝尼斯《阿斯图里亚斯（传奇）》《格拉纳达》、巴里奥斯《大教堂》全三乐章、塔雷加《阿拉伯风格随想曲》《泪》《阿德丽塔》、巴赫《BWV 996》《BWV 999》、安迪·麦基、唐·罗斯、若宾波萨诺瓦系列、皇后乐队《波西米亚狂想曲》《我们是冠军》《名为爱的疯狂小事》、弗利特伍德·麦克《滑坡》《永不回头》、史密斯飞船《继续追梦》、滚石《安吉》、西蒙与加芬克尔《斯卡布罗集市》、约翰·丹佛《安妮之歌》、弗兰克·辛纳屈《我的路》、乌利·伯格斯豪森系列指弹改编等 |
| [`MutopiaProject/MutopiaProject`](https://github.com/MutopiaProject/MutopiaProject) | 89 | `.mid` | Public Domain / CC0 / CC BY-SA（LilyPond 精校公版吉他谱） | `etude`（48 首）、`beginner`（26 首）、`classical`（15 首）：卡尔卡西《25 首渐进练习曲 Op. 60》中 24 首（与上库合齐 25/25 全集）、索尔《入门练习曲 Op. 60》《月光练习曲 Op. 35 No. 22》及 Op. 31/44 精选、朱利亚尼 Op. 48/50/51/100 练习曲、阿瓜多练习曲、卡鲁利《Op. 241 圆舞曲与行板》、塔雷加《阿尔罕布拉宫的回忆》、无名氏《爱的罗曼史（西班牙浪漫曲）》等 |
| [`jitashe.org`](https://www.jitashe.org/) | 83 | AlphaTab GTP `.json` | 公开分享独奏指弹吉他谱（经 AlphaTab 展开反复与一二房子） | `pop`（76 首）、`ost`（7 首）：**1994《冰封地狱（Hell Freezes Over）》不插电完整版《加州旅馆》**、**《Despacito》原版与 Justin Bieber Remix 双版本**、Justin Bieber《Love Yourself》、Ed Sheeran《Perfect》《Thinking Out Loud》、Coldplay《Yellow》《Fix You》、Oasis《Wonderwall》、OneRepublic《Counting Stars》、Alan Walker《Faded》（双版本）、John Legend《All of Me》、Adele《Someone Like You》、Radiohead《Creep》、Green Day《Wake Me Up When September Ends》、Guns N' Roses《Sweet Child O' Mine》、《See You Again》（双版本）、《Señorita》、《A Thousand Years》（郑成河）、《My Heart Will Go On》、米津玄师《Lemon》、《Unravel》、《千本樱》（武士桑）、许巍《曾经的你》《蓝莲花》、宋冬野《安和桥》《斑马，斑马》《董小姐》、筷子兄弟《老男孩》、胡夏《那些年》、周杰伦《晴天》《七里香》《青花瓷》《稻香》《告白气球》《花海》《一路向北》等 |
| [`amamiya-yuuko/AnimeTAB`](https://github.com/amamiya-yuuko/AnimeTAB) | 16 | `.xml` (MusicXML) | 开源动漫与游戏原声指弹吉他标准谱/六线谱仓库 | `ost`（16 首）：植松伸夫《最终幻想 X：致扎纳尔坎德》《Eyes on Me》、久石让《夏天（菊次郎的夏天）》、鹭巢诗郎《甘美之死，降临吧》、《EVA：带我飞向月球》、麻枝准《Angel Beats!：勇敢之歌》《Kanon：最后的遗憾》、武士桑版《随它吧（冰雪奇缘）》、ZONE《Secret Base（未闻花名）》、WANDS《直到世界的尽头（灌篮高手）》、秦基博《向日葵的约定（哆啦A梦）》等完整多声部指弹编配 |
| [`GCraftsman/pd-score-corpus`](https://github.com/GCraftsman/pd-score-corpus) | 5 | `.mid` | CC0 1.0（PDMX 公有领域音乐语料库） | `beginner`（3 首）、`classical`（2 首）：J. S. 巴赫《g 小调琉特琴赋格 BWV 1000》（1,676 音符 / 340 处复调和弦）、斯卡拉蒂《d 小调奏鸣曲 K. 77：小步舞曲》、巴赫/佩措尔德《G 大调小步舞曲》《e 小调小步舞曲》、贝多芬《俄罗斯民歌（独奏吉他版）》 |
| [`Lynri-Watts/midi-model-fork`](https://github.com/Lynri-Watts/midi-model-fork) | 1 | `.mid` | 开源学术研究数据集（显式 `Classical Guitar (Tablature)` 独奏轨） | `ost`（1 首）：久石让《人生的旋转木马（哈尔的移动城堡）》（589 音符 / 166 处多弦和弦） |

---

## 三、多格式解析与质量核验标准

所有吉他曲目均由 `scripts/guitar_score_parser.mjs`（零第三方依赖，支持 SMF Type 0/1 `.mid`、MusicXML `.xml`/`.musicxml`、压缩 `.mxl`、Humdrum `**kern` `.krn`、多声部 ABC `.abc` 与 AlphaTab/GTP `.json`）统一解析，并通过 `scripts/guitar_qa_check.mjs` 与 `scripts/guitar_scores.test.mjs` 自动化核验：

1. **音域与移调记谱严格准确**：自动识别吉他标准高音八度移调记谱（Treble 8vb `<transpose><octave-change>-1</octave-change></transpose>`）并在双谱表 MusicXML 中自动去重冗余 TAB 轨，避免同音双倍叠加；100% 音符实音落在 `40 <= midi <= 88`（第 6 弦空弦 `E2` 至第 1 弦高音区 `E6`），且与钢琴、小提琴、架子鼓曲库保持 **零 ID / Slug 冲突**。
2. **节奏网格与演奏速度核验**：全库 392 首曲目全部满足 `offGrid < 2%`，保留原谱弱起小节（`pickupBeats`）、拍号变换（`timeSignatureChanges`）、反复跳房子展开与表情力度（`dynamics`），并通过第 80 百分位起音密度（`computeOnsetDensityP80`）核查轮指曲（如《阿尔罕布拉宫的回忆》《最后的颤音》显式标注 `(Tremolo)`）与常规曲目的真实演奏速度。
3. **100% 多弦复调保留与维特比指板规划**：解析器完整保留 2–6 弦同时发声和弦（同一拍超出 6 音的极少数装饰叠音按高低外声部与核心内声部收敛至物理 6 弦上限）；`planGuitarPerformance` 通过维特比动态规划全局求解弦位、品格、食指大横按（`barreFret`）、右手 `p/i/m/a`、扫弦滚奏偏移（`chordRollOffsetMs`）与 `p-a-m-i` 轮指，同步驱动 3D 舞台与 `GuitarSheetMusicView`（高音 `8vb` 五线谱 + 六线 `T A B` 谱）。
4. **双语原创曲目导览与按需分包**：392 首曲目均配备针对吉他声部分离、横按省力支点、消音止弦与右手触弦音色的原创中文 `detailedIntro` / `practiceTips` 及纯英文按需分包 `src/data/guitar/guitarMetaEn.ts`（`CJK = 0`，零模板套话）。

---

## 四、自托管古典吉他实录多采样与同弦重拨声学物理引擎

为真实还原尼龙弦古典吉他的指甲拨弦瞬态、木质琴箱共鸣与六弦独立延音/止音规律，吉他专区采用 **18 音自托管实录多采样 + 同弦单音交叉淡出物理引擎** 架构（零外部 CDN 请求）：

1. **古典尼龙弦吉他录音多采样库（`public/audio/guitar/*.mp3`）**：
   - **采样音位（18 音覆盖 E2–A#5，共 1.163 MB）**：`E2`、`Fs2`、`A2`、`B2`、`D3`、`E3`、`G3`、`A3`、`B3`、`Cs4`、`E4`、`Fs4`、`A4`、`B4`、`Cs5`、`E5`、`G5`、`As5`——全部 6 根空弦（`E2, A2, D3, G3, B3, E4`）均为原音实录，标准 19 品（`E2–B5`，MIDI `40–83`）内任意音高距最近实录采样不超过 `±1` 半音。
   - **来源、筛查与开源许可**：源自开源乐器无损 WAV 采样集 [`nbrosowsky/tonejs-instruments`](https://github.com/nbrosowsky/tonejs-instruments)（`samples/guitar-nylon/`，上游录音署名 Freesound `11573__quartertone__classicalguitar-multisampled`），遵循 **CC BY 3.0** 许可（署名详见 `public/audio/guitar/ATTRIBUTION.md`）。入库基频检测发现上游 `D5.wav` 实测偏高 `+99.9 cents`（实为 `D#5`），已主动剔除并由实测准音 `Cs5` 与 `E5` 覆盖。
   - **本地声学预处理**：自 44.1 kHz 无损单声道 WAV 一次编码（杜绝二次有损转码），消除直流偏置并裁剪前导静音（保留约 `3.5 ms` 自然拨弦瞬态，并在播放期自动跳过浏览器 MP3 解码器前导帧填充），对偏差超过 `4 cents` 的采样完成线性重采样微调（全套 18 音误差控制在 `±2.7 cents` 内），同时按缠弦低音至裸尼龙高音平滑均衡初始 200 ms RMS 响度。
2. **无峰直通总线与同弦单音重拨物理模型（`src/audio/guitarAudio.ts` & `src/utils/guitarPluckPhysics.ts`）**：
   - 实录采样本身已具备饱满的云杉/雪松面板与音孔亥姆霍兹腔体共鸣，因此直接进入无谐振峰直通总线 `sampleBusInput`（仅经 `Q = 0.56` 平坦巴特沃斯力度/触弦点温润低通与独奏音乐厅立体声混响），避免叠加合成峰值滤波造成塑料鼻音；当采样尚未解码完成时无缝回退至 Karplus-Strong 拨弦物理合成模型。
   - 真实模拟六弦独立单音物理约束：同一根弦再次拨响时自动执行 **`20 ms` 柔和交叉淡出止音**（消除同弦音符不自然叠响与咔哒声），而其余 5 根弦继续保持自然余振（*let-ring*），并与三维舞台琴弦横向振幅包络 `samplePluckEnvelope` 严格同步。
