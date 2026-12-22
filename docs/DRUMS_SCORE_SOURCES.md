# 架子鼓曲库来源与编配说明

本文档记录 `ypwhs/PianoVis` 架子鼓曲库（共 53 首）的谱面来源、钢琴伴奏映射关系、自动能量分析编配策略、GM 打击乐映射规范以及质量核验结果。所有鼓谱均通过可复现脚本 `scripts/generate_drum_scores.mjs` 生成，并通过 `scripts/drum_qa_check.mjs` 与 `scripts/drum_scores.test.mjs` 全量校验。

## 1. 曲库结构总览

| 分包文件 | 类别 | 曲目数 | 伴奏模式 | 说明 |
| --- | --- | ---: | --- | --- |
| `src/data/drums/catalog/popRockCatalog.ts` | `pop` | 15 | 同步钢琴伴奏 | 华语与欧美经典流行摇滚配鼓 |
| `src/data/drums/catalog/ostCatalog.ts` | `ost` | 10 | 同步钢琴伴奏 | 影视、动漫与经典游戏原声配鼓 |
| `src/data/drums/catalog/classicalCatalog.ts` | `classical` | 8 | 同步钢琴伴奏 | 古典进行曲、圆舞曲、巴洛克与跨界配鼓 |
| `src/data/drums/catalog/modernGrooveCatalog.ts` | `modern` | 8 | 纯鼓独奏 | 爵士、放克、拉丁、蓝调、雷鬼与非古 6/8 律动 |
| `src/data/drums/catalog/etudeCatalog.ts` | `etude` | 6 | 纯鼓独奏 | 单双击、复合跳、线性十六分、左脚独立、鬼音与切分过门 |
| `src/data/drums/catalog/beginnerCatalog.ts` | `beginner` | 6 | 纯鼓独奏 | 零基础四拍、八拍、舞曲、圆舞曲、两拍过门与十六分踩镲 |

- 总计：**53 首**（33 首同步钢琴伴奏配鼓 + 20 首纯鼓曲目与练习曲）。
- 所有目录项保持 `previewNotes: []`，单曲封面预览数据存储在各外置 JSON 第一行 `{"preview":{...},`，构建期由 `scripts/pack_song_previews.mjs` 统一打包为 `previews/drum-previews.v1.bin`（不入库）。
- 英文详介与练习建议集中保存在独立懒加载分包 `src/data/drums/drumMetaEn.ts` 中，零 CJK 字符残留。

## 2. GM 打击乐音高映射

全库严格使用以下 13 个标准 GM Percussion（Channel 10）音高：

| MIDI | 鼓件 ID (`piece`) | 名称 | 默认肢体 | 通用 `hand` 兼容字段 |
| ---: | --- | --- | --- | --- |
| 36 | `kick` | 底鼓 Bass Drum | `RF` | `'left'` |
| 37 | `rimshot` | 敲鼓边 Cross-Stick | `LH` | `'right'` |
| 38 | `snare` | 军鼓 Snare Drum | `LH` | `'right'` |
| 42 | `hihat-closed` | 闭镲 Closed Hi-Hat | `RH` | `'right'` |
| 43 | `tom-floor` | 落地通鼓 Floor Tom | `RH` / `LH` | `'right'` |
| 44 | `hihat-pedal` | 踩镲踏板音 Pedal Hi-Hat | `LF` | `'left'` |
| 45 | `tom-mid` | 中音通鼓 Mid Tom | `RH` / `LH` | `'right'` |
| 46 | `hihat-open` | 开镲 Open Hi-Hat | `RH` | `'right'` |
| 48 | `tom-high` | 高音通鼓 High Tom | `RH` / `LH` | `'right'` |
| 49 | `crash-left` | 左吊镲 Crash 1 | `LH` | `'right'` |
| 51 | `ride` | 叮叮镲 Ride Bow | `RH` | `'right'` |
| 53 | `ride-bell` | 叮叮镲帽 Ride Bell | `RH` | `'right'` |
| 57 | `crash-right` | 右吊镲 Crash 2 | `RH` | `'right'` |

## 3. 33 首同步钢琴伴奏配鼓映射表

生成脚本逐首读取对应钢琴谱 JSON（`public/scores/*.json`）的真实音符密度、平均力度、低音起始点、总拍数与弱起拍信息：
1. **自动相位对齐**：对含不规则弱起标记（如 `1.3`、`2.3`）的古典谱面，基于低音声部起音分布确定实际小节强拍相位，确保底鼓精准落在和声重拍上。
2. **三小节滑动能量包络**：将乐曲划分为 `silence`（静默留白）、`intro`（克制前奏）、`verse`（闭镲/鼓边铺垫）、`prechorus`（逐步推高）、`chorus` / `climax`（吊镲重拍+开镲/叮叮镲+强反拍）与 `outro`（收束尾声）。
3. **风格化律动与过门**：为抒情摇滚、华语流行、舞厅电音、日系疾驰摇滚、古典军乐、拉格泰姆、维也纳圆舞曲与巴洛克风暴等 14 类音乐语汇分别编配独立鼓组织体，并在乐句边界及能量跃迁处插入通鼓/军鼓过门。

| 鼓谱 ID | Slug | 对应钢琴谱 ID | 伴奏文件 | BPM | 拍号 | 总拍数 | 编配风格 |
| --- | --- | --- | --- | ---: | --- | ---: | --- |
| `drm-pop-haikuo-tiankong` | `haikuo-tiankong-drums` | `pop-famous-beyond-haikuo-tiankong` | `/scores/pop-famous-beyond-haikuo-tiankong.json` | 72 | 4/4 | 416 | `ballad-rock` |
| `drm-pop-guanghui-suiyue` | `guanghui-suiyue-drums` | `pop-famous-beyond-guanghui-suiyue` | `/scores/pop-famous-beyond-guanghui-suiyue.json` | 66 | 4/4 | 340 | `ballad-rock` |
| `drm-pop-guyongzhe` | `guyongzhe-drums` | `pop-eason-guyongzhe` | `/scores/pop-eason-guyongzhe.json` | 65 | 4/4 | 276 | `ballad-rock` |
| `drm-pop-qifengle` | `qifengle-drums` | `pop-famous-qifengle` | `/scores/pop-famous-qifengle.json` | 80 | 4/4 | 276 | `mandopop-groove` |
| `drm-pop-jay-daoxiang` | `jay-daoxiang-drums` | `pop-famous-jay-daoxiang` | `/scores/pop-famous-jay-daoxiang.json` | 81 | 4/4 | 292 | `mandopop-groove` |
| `drm-pop-jay-qilixiang` | `jay-qilixiang-drums` | `pop-famous-jay-qilixiang` | `/scores/pop-famous-jay-qilixiang.json` | 75 | 4/4 | 328 | `mandopop-groove` |
| `drm-pop-gem-guangnian` | `gem-guangnian-drums` | `pop-famous-gem-guangnian` | `/scores/pop-famous-gem-guangnian.json` | 88 | 4/4 | 340 | `ballad-rock` |
| `drm-pop-beatles-hey-jude` | `beatles-hey-jude-drums` | `pop-famous-beatles-hey-jude` | `/scores/pop-famous-beatles-hey-jude.json` | 74 | 4/4 | 332 | `ballad-rock` |
| `drm-pop-lennon-imagine` | `lennon-imagine-drums` | `pop-famous-lennon-imagine` | `/scores/pop-famous-lennon-imagine.json` | 76 | 4/4 | 228 | `ballad-rock` |
| `drm-pop-ed-shape-of-you` | `ed-shape-of-you-drums` | `pop-famous-ed-shape-of-you` | `/scores/pop-famous-ed-shape-of-you.json` | 120 | 12/8 | 402 | `shape-of-you` |
| `drm-pop-alan-faded` | `alan-faded-drums` | `pop-famous-alan-faded` | `/scores/pop-famous-alan-faded.json` | 90 | 4/4 | 312 | `faded` |
| `drm-pop-queen-bohemian` | `queen-bohemian-drums` | `pop-famous-queen-bohemian` | `/scores/pop-famous-queen-bohemian.json` | 73 | 4/4 | 424 | `ballad-rock` |
| `drm-pop-coldplay-viva` | `coldplay-viva-drums` | `pop-famous-coldplay-viva` | `/scores/pop-famous-coldplay-viva.json` | 138 | 4/4 | 552 | `viva-la-vida` |
| `drm-pop-adele-rolling-deep` | `adele-rolling-deep-drums` | `pop-famous-adele-rolling-deep` | `/scores/pop-famous-adele-rolling-deep.json` | 100 | 4/4 | 208 | `rolling-deep` |
| `drm-pop-oasis-dont-look-back` | `oasis-dont-look-back-drums` | `oasis-dont-look-back-in-anger` | `/scores/oasis-dont-look-back-in-anger.json` | 82 | 4/4 | 380 | `ballad-rock` |
| `drm-ost-croatian-rhapsody` | `croatian-rhapsody-drums` | `ost-croatian-rhapsody` | `/scores/ost-croatian-rhapsody.json` | 96 | 4/4 | 332 | `crossover-epic` |
| `drm-ost-senbonzakura` | `senbonzakura-drums` | `ost-senbonzakura` | `/scores/ost-senbonzakura.json` | 154 | 4/4 | 616 | `anime-rock` |
| `drm-ost-gurenge` | `gurenge-drums` | `ost-gurenge` | `/scores/ost-gurenge.json` | 135 | 4/4 | 520 | `anime-rock` |
| `drm-ost-unravel` | `unravel-drums` | `ost-unravel` | `/scores/ost-unravel.json` | 120 | 4/4 | 481.5 | `anime-rock` |
| `drm-ost-blue-bird` | `blue-bird-drums` | `ost-blue-bird` | `/scores/ost-blue-bird.json` | 150 | 4/4 | 220 | `anime-rock` |
| `drm-ost-summer` | `summer-hisaishi-drums` | `ost-summer` | `/scores/ost-summer.json` | 90 | 4/4 | 218 | `cinematic-light` |
| `drm-ost-game-super-mario` | `super-mario-drums` | `ost-game-super-mario` | `/scores/ost-game-super-mario.json` | 100 | 4/4 | 140 | `game-arcade` |
| `drm-ost-game-tetris` | `tetris-theme-drums` | `ost-game-tetris` | `/scores/ost-game-tetris.json` | 180 | 4/4 | 192 | `anime-rock` |
| `drm-ost-game-zelda-theme` | `zelda-theme-drums` | `ost-game-zelda-theme` | `/scores/ost-game-zelda-theme.json` | 147 | 4/4 | 160 | `crossover-epic` |
| `drm-ost-river-flows` | `river-flows-in-you-drums` | `ost-river-flows` | `/scores/ost-river-flows.json` | 65 | 4/4 | 231.5 | `cinematic-light` |
| `drm-cls-canon-in-d` | `canon-in-d-drums` | `canon-in-d` | `/scores/mxl-canon-in-d.json` | 84 | 4/4 | 408 | `baroque-canon` |
| `drm-cls-turkish-march` | `turkish-march-drums` | `turkish-march` | `/scores/mxl-turkish-march.json` | 102 | 2/4 | 256 | `march-2-4` |
| `drm-cls-fur-elise` | `fur-elise-drums` | `fur-elise` | `/scores/mxl-fur-elise.json` | 60 | 3/8 | 158 | `delicate-3-8` |
| `drm-cls-strauss-radetzky` | `radetzky-march-drums` | `cls-strauss-radetzky` | `/scores/cls-strauss-radetzky.json` | 201 | 2/4 | 587 | `march-2-4` |
| `drm-cls-the-entertainer` | `the-entertainer-drums` | `the-entertainer` | `/scores/mxl-the-entertainer.json` | 66 | 2/4 | 184 | `ragtime-2-4` |
| `drm-cls-vivaldi-summer` | `vivaldi-summer-drums` | `cls-vivaldi-summer` | `/scores/cls-vivaldi-summer.json` | 150 | 3/4 | 390 | `waltz-storm` |
| `drm-cls-wedding-march` | `wedding-march-drums` | `cls-mendel-wedding-march` | `/scores/cls-mendel-wedding-march.json` | 96 | 4/4 | 210 | `wedding-march-4-4` |
| `drm-cls-blue-danube` | `blue-danube-drums` | `cls-strauss-blue-danube` | `/scores/cls-strauss-blue-danube.json` | 120 | 3/4 | 96 | `waltz-3-4` |

## 4. 20 首纯鼓曲目与练习曲

全部由本项目原创节奏编排生成（MIT 协议随仓库开源）：

- **现代经典律动（8 首）**：Swing Ride（4/4, 144 BPM）、5/4 Jazz Groove（5/4, 168 BPM）、Funk Syncopation（4/4, 98 BPM）、Bossa Nova（4/4, 130 BPM）、Half-Time Shuffle（4/4, 132 BPM）、12/8 Blues Shuffle（12/8, 88 BPM）、Reggae One-Drop（4/4, 76 BPM）、Afro-Cuban 6/8（6/8, 120 BPM）。
- **基本功与进阶练习曲（6 首）**：单击与双击滚奏、Paradiddle 鼓组编配、Linear 16th 线性十六分律动（严格单肢体无重叠）、踩镲左脚独立控制、鬼音律动与动态层次、通鼓切分过门组合。
- **启蒙入门基础节奏（6 首）**：入门四分音符基础节奏、经典八分音符摇滚节奏、四四拍底鼓舞曲律动、三拍子圆舞曲基础律动、基础反拍与两拍过门、初识十六分音符踩镲。

## 5. 版权与合规说明

- 20 首纯鼓律动与教学练习曲均为本仓库原创编排，以 MIT 协议发布。
- 33 首同步钢琴伴奏配鼓的打击乐轨道为本仓库依据站内已有钢琴谱能量与节拍结构原创编配；所引用的伴奏钢琴谱来源与版权声明详见 [曲谱来源说明](SCORE_SOURCES.md)。
- 全部谱面与二进制预览包均为全自托管资源，不含任何外部 CDN 链接。
