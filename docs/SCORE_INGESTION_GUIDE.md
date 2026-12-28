# 乐曲谱子录入、清洗与验收流程指南（Score Ingestion Guide）

本文档面向 PianoVis 维护者与开源贡献者，定义新增或修订钢琴乐谱的完整标准流程，覆盖选源核验、时间轴与空白裁切、双手人体工学治理、主旋律算法验收、调号与和弦核查、六处曲库注册以及构建上线验证，确保每一首入库曲目在三维钢琴瀑布流、五线谱大谱表与真人唱名跟唱中均表现准确自然。

---

## 一、总览与端到端录入流水线

PianoVis 采用「目录元数据前置 + 外置乐谱按需懒加载」架构：曲目基础信息与预览缩略条存放在 `src/data/` 下，完整音符、踏板与力度事件存放在 `public/scores/<song-id>.json` 中，路由通过可读短路径标识（Slug）访问 `/song/<slug>`。任何新曲从原始乐谱到上线发布，均须按以下六个阶段依次通过全部硬性门禁：

```mermaid
flowchart LR
    S1["1. 选源核验与完整度校验"] --> S2["2. 时间轴与前后空白裁切"]
    S2 --> S3["3. 双手分轨与指法治理"]
    S3 --> S4["4. 主旋律提取算法验收"]
    S4 --> S5["5. 调号和弦与渲染核验"]
    S5 --> S6["6. 六处曲库注册与上线验证"]
```

### 阶段总表

| 阶段 | 核心目标 | 涉及源码与脚本 | 硬性通过门禁 |
| --- | --- | --- | --- |
| 1. 选源核验 | 确认乐曲身份、完整度与合法开源来源 | `docs/SCORE_SOURCES.md` | 零编造音符、反复段完整展开、无节拍网格漂移 |
| 2. 时间轴与空白裁切 | 消除前后冗余静音与异常毛刺音符 | `src/types/piano.ts`、`src/utils/musicTheory.ts` | 零前导空小节（合法弱起除外）、总时长误差 `< 2%` |
| 3. 双手与指法治理 | 保障左右手声部正确与物理可弹奏性 | `src/utils/handReach.ts`、`scripts/audit_hand_key_alignment.mjs` | 跨度 `<= 14` 半音、并发 `<= 5` 音、`check:hands` 返回 `PASS` |
| 4. 主旋律算法验收 | 验证人声跟唱轨连续、准确、不渗伴奏 | `src/utils/leadMelody.ts`、`src/engine/playbackEngine.ts` | `EMPTY = 0`、`BAD_OVERLAP = 0`、左手主旋律不丢失 |
| 5. 调号、和弦与渲染核验 | 确保调号、和弦名称与预览条准确显示 | `src/utils/chordSymbol.ts`、`src/scene/`、`src/components/SheetMusicView.tsx` | 调拍吻合、三处和弦无重叠裁切、`previewNotes` 与 `preview` 同步 |
| 6. 曲库注册与上线验证 | 完成六处文件注册、构建与线上回归 | `src/data/`、`package.json` | `tsc --noEmit` 与 `npm run build` 零错、多视口零报错 |

### 外置乐谱 JSON 数据结构规范

每份外置乐谱文件位于 `public/scores/<song-id>.json`，对应 `src/data/songCatalog.ts` 中的 `LazyScorePayload` 与 `src/types/piano.ts` 中的 `NoteEvent`、`PedalEvent`、`DynamicEvent`。以下以真实曲目 `public/scores/ost-lalaland-mia-sebastian.json` 为例说明核心字段：

```json
{
  "totalBeats": 78.0,
  "pickupBeats": 0,
  "notes": [
    {
      "id": "n0",
      "midi": 45,
      "startBeat": 0.0,
      "durationBeats": 1.0,
      "velocity": 0.52,
      "hand": "left",
      "finger": 5
    },
    {
      "id": "n1",
      "midi": 61,
      "startBeat": 0.0,
      "durationBeats": 0.5,
      "velocity": 0.75,
      "hand": "right",
      "finger": 1
    }
  ],
  "pedalEvents": [
    { "startBeat": 0.0, "endBeat": 2.9 }
  ],
  "dynamics": [
    { "beat": 0.0, "marking": "p" }
  ]
}
```

- **全局节拍单位约定（Universal Timing Invariant）**：`startBeat` 与 `durationBeats` 始终以**四分音符拍（Quarter-note Beat）**计量（`1.0` 为四分音符，`0.5` 为八分音符，`0.25` 为十六分音符，`2.0` 为二分音符，`3.0` 为附点二分音符，`4.0` 为全音符），不受拍号分母为 `8`（如 `6/8`、`3/8`）影响。
- **可选音符属性**：`NoteEvent` 支持可选的 `accidental`（`'sharp' | 'flat' | 'natural'`）与 `isCrossover`（布尔值，用于标记作曲家原意的跨手音符）。
- **力度标记枚举**：`dynamics[].marking` 仅允许 `'pp' | 'p' | 'mp' | 'mf' | 'f' | 'ff'`。
- **首页封面预览（`preview`）**：文件第一行固定为 `{"preview":{...},`，第二行起是原样保留的音符、踏板与力度数据。该字段由 `npm run generate:previews` 生成，不要手工编辑，详见第六章第 4 节。

---

## 二、来源核对与乐曲完整性

入库质量问题大多源于原始文件本身存在错曲、残段或时间轴畸变，因此在进入脚本清洗前必须先完成人工与程序双重来源核验。

### 1. 乐曲身份与版本核实

- **严禁自造旋律**：所有音符均须源自合法公开的开源曲谱仓库或公版乐谱（如 MusicXML、标准 MIDI 文件，Standard MIDI File, SMF），不得凭空编写或拼接旋律，并须在 [docs/SCORE_SOURCES.md](SCORE_SOURCES.md) 中如实注明来源仓库与处理说明。
- **核对作品号、调号与拍号**：逐项核实作曲家、作品编号（如 Op.、BWV、K.、Hob. 等）、原调调号、拍号与演奏版本，防范「同名不同曲」或「同一影视作品下多首主题混淆」。例如电影《爱乐之城》（La La Land）原声中同时存在多首代表性钢琴曲，录入时须严格区分《米娅与塞巴斯蒂安的主题曲》（`ost-lalaland-mia-sebastian`，f♯ 小调、`3/4` 拍圆舞曲、共 `237` 音）与《星光之城》（`ost-city-of-stars`）。
- **源谱完整度与半音簇门槛**：试听并统计总音符数、乐段完整性与半音密集度。对于音符过少、仅剩骨干单音的残缺简谱，或源文件中出现大面积异常半音簇（例如相邻半音堆积比例超过 30% 的劣质转谱文件），应直接拦截淘汰，不可勉强入库。

### 2. 展开反复记号

- 解析 MusicXML 或社区乐谱格式时，必须完整展开所有反复记号，包括从头反复至结束（`D.C. al Fine`）、从记号处反复（`D.S.`）、普通段落反复线以及一房子、二房子（反复跳房子，Volta Brackets）。
- 切忌直接按未展开的顺序遍历小节导出，否则会导致再现部或副歌整段缺失、曲目总时长相比标准演奏少一半。

### 3. 多曲串联 MIDI 精准裁切

- 部分公开数据集会将整套组曲或多首乐曲拼接在同一份 MIDI 文件中。录入单曲时必须按精确拍位边界裁切，严禁把下一乐章的前几个音符或过渡音带入当前曲目。
- **典型案例**：穆索尔斯基《图画展览会：漫步》（`cls-muss-1`）所在原始 MIDI 紧接下一乐章《侏儒》（Gnomus），清洗时需在进入《侏儒》前的第 `139.0` 拍干净裁切；若因上游套曲未附分首标记而节选单段（如石进《夜的钢琴曲（经典选段）》），必须在 `docs/SCORE_SOURCES.md` 与曲目档案中如实标明起止拍位。

### 4. 严禁错误时间拉伸与节拍网格漂移

- **防范节拍网格漂移（Grid Drift，`GRID_DRIFT`）**：解析带有变速（Tempo Map）或自由速度（Rubato）的 MIDI 时，应基于原文件内部的 Tick（音乐时钟最小刻度）与 PPQ（每四分音符刻度数，Pulses Per Quarter Note）精确换算四分音符拍位，切勿按固定秒数反推拍位，也不得为凑整数拍长对整曲做错误时间拉伸。
- **半拍记谱（Half-time）与伴奏重排校准**：
  - 若原数据集将四分音符整体记成八分音符（半拍记谱，常见于部分流行曲 MIDI），须同步对所有音符、踏板与力度拍位执行 `2×` 缩放，并将 `bpm` 同步翻倍，使小节线与强弱拍位置准确吻合。
  - 若源曲存在局部节拍错位或错误拉伸导致旋律卡顿、切分畸变（如历史修复中的《友谊地久天长》`beg-auld-lang-syne` 重排为标准 `4/4` 拍伴奏，以及《青花瓷》`pop-famous-jay-qinghuaci` 等流行与影视曲目的网格漂移精校），须在量化与重排后逐段对照五线谱小节线与强拍位置复核。

---

## 三、前后空白区域裁切与时间轴归一化

本节为**核心必检项 1**，目标是让每首曲目按下播放键即可立即进入音乐，进度条末端不留冗余空白，且五线谱小节线与节拍器重拍严丝合缝。

### 1. 前导空白裁切与弱起小节保护

- 计算整首曲目每小节所含四分音符拍数：`beatsPerMeasure = getBeatsPerMeasure(timeSignature)`（定义于 `src/utils/musicTheory.ts`，公式为 `numerator * (4 / denominator)`）。
- 扫描所有音符，取得最早起音拍位 `firstBeat = min(note.startBeat)`：
  - 若存在多余整小节静音（`firstBeat >= beatsPerMeasure`），按整小节数 `shiftMeasures = Math.floor(firstBeat / beatsPerMeasure)` 计算平移量 `shiftBeats = shiftMeasures * beatsPerMeasure`，将所有 `notes[].startBeat`、`pedalEvents[].startBeat`、`pedalEvents[].endBeat` 与 `dynamics[].beat` 统一减去 `shiftBeats`，同步扣减 `totalBeats`。
  - **合法弱起小节（Pickup Measure）保护**：仅当曲目乐理上确为不完全小节起拍时，保留拍内合法偏移并设置 `0 < pickupBeats < beatsPerMeasure`，确保首个完整小节的强拍严格落在小节线上。
  - **非弱起曲目归零**：无弱起曲目应消除毫秒级前导微抖动，确保 `firstBeat === 0.0` 且 `pickupBeats === 0`（仅对作曲家原谱明确以休止符开篇的极少数古典名作保留原休止，并在来源说明中登记）。

### 2. 尾部空白裁切

- 计算全曲最晚结束拍位 `maxEndBeat = max(note.startBeat + note.durationBeats)`。
- 将 `totalBeats` 裁切至 `maxEndBeat` 加上合理尾音延音余量（通常向上规整至所在小节结束拍，或额外保留不超过 `1` 个完整小节的尾音空间），同步截断超出新 `totalBeats` 的 `pedalEvents` 与 `dynamics`。
- 严禁放任原始 MIDI 的漫长尾随静音留在曲尾（例如《天鹅湖》曾通过尾随静音裁切将 `totalBeats` 从 `128` 拍修正至 `112` 拍），避免播放器进度条在音乐结束后长时间空走。

### 3. 异常音符清理与总时长误差校验

在导出 JSON 前，对全曲音符执行以下清洗规则：

1. **删除零时长与负时长音符**：剔除 `durationBeats <= 0` 或 `startBeat < 0` 的非法记录，严禁出现 `NaN` 与无穷大数值。
2. **清理过短毛刺噪声**：剔除时长小于 `1/32` 拍（即 `< 0.03125` 拍）且非明确装饰音的误触碎片，防止三维瀑布流出现几乎不可见的闪点或音频咔哒杂音。
3. **清理卡死不松键音符**：拦截因 MIDI 缺少音符结束事件（Note Off）导致的异常超长悬空音符（例如持续跨越多个乐段、明显违背正常演奏与踏板换踏规律的音符），将其截断至合理乐句终点。
4. **总时长误差门禁**：核算外置 JSON 中的 `totalBeats`、实际最晚音符终点 `maxEndBeat` 与按 `bpm` 换算出的曲目总时长（`durationSec = totalBeats * 60 / bpm`），确保相对原曲有效演奏时长的误差控制在 **`< 2%`** 以内，同时确认目录表中的 `totalBeats` 与 `noteCount` 与外置 JSON 数值完全一致。
5. **核对换踏与低音叠响**。核查跨乐句持续踩踏、同键反复击打和低音相差一至两个半音时的松键位置。首尾相接的两段踏板表示换踏，只有时间重叠才合并。网页加载和原生曲库导出共用 `resolveScorePedals`，对规则伴奏或单次覆盖至少 48 个音的踏板，在已松开的相邻低音持续叠响或多组和声累积时短暂抬踏。保留原谱音符，勿将处理后的踏板反写到源文件。

---

## 四、主旋律提取算法检验（`extractLeadMelody` 与跟唱质量）

本节为**核心必检项 2**。PianoVis 的真人唱名跟唱功能（SolfeSinger 采样）并非人工手写第二条轨，而是由 `src/engine/playbackEngine.ts` 在加载曲目时实时调用 `src/utils/leadMelody.ts` 中的 `extractLeadMelody(song)` 自动提取单声部旋律轨 `LeadMelodyNote[]`。因此，新曲谱的声部与力度质量直接决定跟唱准确度。

### 1. 必跑离线检验与硬性门禁

每新增或修改一首乐谱，均须在离线检验脚本中构造完整的 `SongDefinition` 并调用 `extractLeadMelody(song)`，必须同时满足以下两项零容忍门禁：

- **`EMPTY = 0`**：所有有效曲目提取出的 `LeadMelodyNote[]` 长度必须大于 `0`，不得出现空主旋律轨。
- **`BAD_OVERLAP = 0`**：提取结果按 `startBeat` 严格非降序排列，且相邻音符满足 `cur.startBeat + cur.durationBeats <= next.startBeat + 1e-6`，零重叠冲突（`toLeadNotes` 会按后继起音截断单声部时值，但仍须离线断言最终结果无负时长、无零拍重叠）。

### 2. 典型漏唱与误唱伴奏排查要点

结合 `src/utils/leadMelody.ts` 的真实分段逻辑，清洗谱面时重点排查以下四类场景：

1. **高音点缀音与伴奏和弦渗漏**：
   - `collectOnsets` 以 `ONSET_WINDOW = 0.06` 拍聚合同时起音，右手默认选取最高音；仅当另一右手音的音高 `midi >= 55` 且力度高出顶音至少 `0.12` 时才切向重音内声部；右手并发 `>= 3` 音且顶音 `midi < 55` 的低音区伴奏厚和弦会被直接过滤。
   - `selectByDynamics` 仅在右手音符数 `>= 8` 且第 90 百分位与第 25 百分位力度差 `>= 0.12`（即 `hasContrast === true`）时启用动态力度分离。若清洗脚本把全曲力度暴力拉平为常数，将导致动态筛选全部失效，伴奏分解和弦与内声部大面积渗入人声跟唱。
2. **左手低音过门与填充音渗漏**：
   - 流行曲副歌或主歌换气空档常出现左手低音过门。算法通过 `removeBassFills` 识别位于两段右手主旋律之间 `0.5..2.0` 拍休止窗口内、连续不超过 `4` 个左手音、且音高比前后右手主旋律低至少一个八度（`<= min(before.midi, after.midi) - 12`）的低音填充并将其过滤；同时通过 `masksLeft` 防止右手保持音持续期间被左手分解和弦抢占唱名。
   - 录入流行曲时，应保持左手伴奏力度略低于右手主旋律，并避免把本属左手伴奏的过门音误标到右手轨道，否则会在换气处出现突兀的低音误唱。
3. **前奏、过门保护与级进回音豁免**：
   - 对右手入场前的单声部旋律前奏，`extractLeadMelody` 通过 `isMelodicLine(intro)` 自动识别并完整保留，不应在清洗时随意删减前奏。
   - 对夹在两个较强右手乐句之间的短弱间奏（`2..8` 音、持续 `>= 1.5` 拍、总跨度 `<= 6.5` 拍且力度低于两侧 `>= 0.14`），算法会滤除器乐过门，但对连接两端重音的级进音阶（`connectsAccents`）及快速旋律中的级进回音（`turn`）给予豁免保护。清洗时应保持乐句力度连贯，避免异常单音突变触发误滤。
4. **左手主旋律曲目专项确认**：
   - `findLeftMelody` 专门处理「左手承担主旋律、右手承担重复伴奏」的钢琴作品（如肖邦《b 小调前奏曲 Op. 28 No. 6》，`cls-chpn-p6`）：当右手相邻同音重复率 `>= 60%`、左手构成贯穿全曲的级进旋律线且左手第 75 百分位力度高于右手至少 `0.05` 时，整曲切换为左手主旋律。
   - 录入此类左手歌唱性曲目时，必须人工抽检 `extractLeadMelody` 输出的 `hand` 字段，确认左手歌唱声部未被右手重复和弦伴奏覆盖。

### 3. 调号唱名制式与听感核查

- **首调（Movable Do）与固定调（Fixed Do）一致性**：`formatSolfegeSyllable` 根据 `keySignature.sharps < 0` 自动决定采用降号或升号唱名拼写；小调曲目在首调模式下采用国际通用的拉调式首调（La-based Movable Do，以平行大调主音 `tonic + 3` 半音作为 `Do`）。核查主旋律输出的 `solfegeFixed`、`solfegeMovable` 与 `degreeNumber` 是否与乐曲调号吻合。
- **人声唱名音域与乐句断句**：本地谐波人声引擎基于 SolfeSinger 真人采样分析，演唱音域折叠到 `C3..D5`，应抽听关键主歌与副歌段落，确认无极端高音或低音伴奏渗入引起的八度跳变刺耳现象，乐句起止呼吸自然。

---

## 五、双手分配、跨度与人体工学合理性

本节为**核心必检项 3**，直接决定三维半透明双手（`src/scene/TranslucentHands3D.ts`）的指法演示是否自然、真实且无穿模或幽灵亮键。

### 1. 左右手分轨原则

- **保留大谱表原声部**：解析 MusicXML 或双轨 MIDI 时，优先忠实保留原谱高音谱表（右手）与低音谱表（左手）的声部归属。
- **严禁双手平行声部合轨**：严禁将双手平行八度、双向反向音阶或复调双声部错误合并至单手轨道。仓库历史批量治理中曾修复 `25` 首哈农、拜厄与巴赫练习曲的合轨错手问题——单手不可能同时跨两个八度弹奏平行音阶，此类曲目必须拆回左右手独立轨道并重算各自指法。
- **非作曲家原意禁止双手交叉**：常规曲目与流行编配应执行音高有序分轨，在同时刻及重叠时窗内满足 `max(left.midi) <= min(right.midi)`，彻底消除左右手交叉打架。仅当古典原谱明确设计了跨手演奏（如拉赫玛尼诺夫、德彪西、肖邦部分作品）时，才保留原交叉声部并可配合 `isCrossover` 标记。

### 2. 硬性数值门禁

以下数值指标在谱面清洗阶段逐首校验，全部须满足零违例：

| 检验指标 | 离线清洗硬性标准 | 关联源码常量与说明 |
| --- | --- | --- |
| 单手同时跨度（同拍起音） | `maxOnsetSpan <= 14` 半音（常规尽量 `<= 12` 半音） | `src/utils/handReach.ts` 中 `MAX_HAND_SPAN_SEMITONES = 13`、对侧手援救上限 `OTHER_HAND_RESCUE_MAX_SPAN = 12`、邻近距离上限 `MAX_RESCUE_GAP_SEMITONES = 9`、自然音区边界 `MIN_RIGHT_RESCUE_MIDI = 52`（`E3`）与 `MAX_LEFT_RESCUE_MIDI = 72`（`C5`） |
| 单手跨拍持续保持音跨度 | `crossBeatSpan <= 10` 半音（合法琶音和弦豁免至 `<= 13` 半音） | `MAX_CROSS_BEAT_SPAN_SEMITONES = 10`；检查同手在 `startBeat <= b + 0.06` 且 `startBeat + durationBeats > b + 0.02` 窗口内的保持音与新起音组合跨度，超限长保持音必须在新音起音前干净抬指（如截断至 `nextBeat - startBeat - 0.05`），长和声交由延音踏板（`pedalEvents`）维持，并核实踏板覆盖被截断小节；对于同手连续滚动的琶音和弦（相邻起音组平均间隔 `<= 0.12` 拍，单步超过 `0.12` 拍时仅允许单调滚奏、共同延音至少 `0.20` 拍且收音相差不超过 `0.25` 拍，单步上限 `0.14` 拍、总展开 `<= 0.30` 拍、音符共同延音或单调滚奏且总跨度 `<= 13` 半音、并发 `<= 5` 音），`computeUnifiedAnchorCutoff` 将其视作统一和弦锚点完整保留，不被跨拍阈值误丢低音 |
| 单手同时发声上限 | `<= 5` 音 | `MAX_HAND_POLYPHONY = 5`（一只手最多五指同时按键） |
| 同手同音重叠 | `overlap = 0` | 同一只手在同一 MIDI 音高尚未松键前不得再次起音，须先截断前音留出起音间隙 |
| 同手同时刻同指法与倒置 | `sameFinger = 0`，指序无倒置 | 同手同时刻各音必须分配互异指号且遵循人体工学单调顺序 |
| 标准 88 键音域 | `MIDI 21..108`（`A0..C8`） | `src/utils/musicTheory.ts` 中 `KEY_RANGE` |
| 指法编号范围 | 整数 `1..5` | `src/types/piano.ts` 中 `FingerNumber`（1 为大拇指，5 为小指） |
| 力度归一化范围 | `0.15..1.0` | 保留音乐强弱对比，避免过小不可听或超出 `[0, 1]` |

**演奏时可以保持八度范围内的长音。** 这只影响播放中的手指分配，新谱入库仍按上表检查。同一只手按住一组长音再弹一个新音，合计最多三个音，且没有踩延音踏板、双手音区没有交叉时，才适用这条例外。长音需持续至少 0.8 拍，且新音开始后仍有至少 0.15 拍。短暂的连奏重叠、跨越多个起音组的琶音和新起的整组和弦仍按各自的规则处理。

若按音高分手把一个长音声部和另一串跑动音分到同一只手，先核对上下谱表。演奏前可以为起止清楚、互不交叉的两个声部重新分手。已经按下的长音不会中途转交给另一只手。

显示双手时，**逐个核对经过触键线的音柱、亮键和手指**。按键保持期间，原来的手指应继续按住原键。松键后由踏板维持的声音保留在音频和五线谱中，音柱在松键时结束。同键重弹按音符编号区分。可用 `node --test scripts/etude_fingering.test.mjs` 对照印刷指号，再用 `node --test scripts/hand_planner.test.mjs` 检查触键和实际手模表面。

> 说明：前端 `resolvePhysicalTwoHandNotes`（`src/utils/handReach.ts`）仅在单手同一拍起音窗口（`HAND_ANCHOR_WINDOW_BEATS = 0.06` 拍）出现同时跨度超限（`> 13` 半音）或同时发声超限（`> 5` 音），且对侧手当前已有有效按键、候选音位于对侧手自然音区（右手 `>= E3`、左手 `<= C5`）与邻近距离（`<= 9` 半音、合跨 `<= 12` 半音）且不导致对侧手过载时才执行跨手援救；严禁把跨拍持续保持音借给空闲对侧手，超限保持音统一交由 `resolveSingleHandWholeChords` 整和弦干净释放（音频由延音踏板继续维持），并在 `TranslucentHands3D.planHands` 中清理已物理释放音符以杜绝休止间隙复活回跳。这属于渲染期保护机制，绝不能替代谱面清洗阶段对 `maxOnsetSpan`、`crossBeatSpan` 与左右手分轨的源头治理。
>
> 典型案例：《星际穿越：玉米地追逐》（`ost-cornfield-chase`）原谱曾有大量 `6` 拍长保持音与同手后续高音分解和弦叠加，导致跨拍实际保持跨度达 `11–14` 半音（如右手保持 `D5+E5+G5` 的同时击打 `E6`，左手保持 `F3` 的同时扫到 `F4`）。按本规范将超限保持音截断至新音起音前 `0.05` 拍干净抬指并确认 `63` 处小节级延音踏板完整覆盖后，跨拍保持跨度全部降至 `<= 10` 半音，视觉手势与听感均恢复自然连贯。

### 3. 必跑手键几何位置与时序突变核验脚本

完成清洗与指法重算后，必须运行仓库内置的运动学与时序核验工具 `scripts/audit_hand_key_alignment.mjs`：

```bash
# 全库离线运动学与时序扫描（扫描全部 public/scores/*.json 的起音与松键全时间轴）
npm run check:hands

# 定向扫描单首新增或修订曲目（最快定位问题拍位）
node scripts/audit_hand_key_alignment.mjs --song ost-lalaland-mia-sebastian

# 输出完整 JSON 统计报告
node scripts/audit_hand_key_alignment.mjs --song ost-lalaland-mia-sebastian --json

# 离线扫描 + 无头浏览器 WebGL 运行时探针（校验 window.__PIANOVIS_AUDIT__()）
node scripts/audit_hand_key_alignment.mjs --live
```

该脚本直接加载真实三维手模骨骼 `public/models/hands/left.glb` 与 `public/models/hands/right.glb`，并直接执行实时 `src/utils/handReach.ts` 及同步 `src/utils/musicTheory.ts`、`src/scene/TranslucentHands3D.ts` 的求解常数，覆盖每首乐曲的全部起音与松键拍位。硬性通过门槛如下：

- **幽灵亮键（Ghost Lit Keys）**：`= 0`（谱面点亮的琴键集合与三维指尖按压集合严格一对一匹配）；
- **部分和弦丢音（Partial Chord Drops）**：`= 0`；
- **琶音和弦提前丢音（Rolled Chord Premature Drops）**：`= 0`（单手 `<= 13` 半音、`<= 5` 音的合法琶音和弦不得因跨拍跨度阈值丢弃先起低音或内声部）；
- **指法冲突与倒置（Finger Conflicts & Inversions）**：`= 0`；
- **指尖横向越界（Out-of-bounds X）**：`= 0`（离线阈值 `|tipWorld.x - keyX| <= 0.40 * WHITE_KEY_PITCH`；`--live` 模式要求 `maxErrKeys < 0.35`）；
- **黑键纵深越界（Out-of-bounds Black Z）**：`= 0`（指尖落点须处于 `[KEY_BACK_Z, KEY_BACK_Z + BLACK_KEY_DEPTH]` 内）；
- **不合理跨手借音（Unreasonable Cross-Hand Rescues）**：`= 0`（严禁借给空闲对侧手、严禁因跨拍保持跨度触发借音、严禁借早期保持音、严禁拉出自然音区或超出邻近距离上限 `9` 半音）；
- **已释放音符复活与延音中途换手（Note Resurrections & Mid-Sustain Hand Swaps）**：`= 0`（被提前抬指释放的长保持音不得在后续休止或松键帧重新亮起，也不得在持续期间无声切换至对侧手）；
- **非原谱折返闪现（Boomerang Jumps）**：`= 0`（严禁求解器引入 `<= 0.6s` 内先跳离 `>= 15` 半音再折返原位的幽灵来回闪现）；
- **非原谱手掌瞬移与速度尖峰（Teleport / Velocity Spikes）**：`= 0`（严禁求解器引入 `< 0.3s` 跳变 `>= 15` 半音或手掌移速 `> 70` 键/秒的非原谱突变）；
- **有效跨度超限（Excessive Active Spans）**：`= 0`（求解后单手同时跨度 `<= 13` 半音、跨拍跨度 `<= 10` 半音、同时按键 `<= 5` 音）；
- **短间隔琶音和弦中途换指与瀑布流指法一致（Rolled-Chord Mid-Roll Swaps & Waterfall Labels）**：`= 0`（同手短间隔滚动琶音和弦自首音起即采用最终单调和弦指法，不出现保持音中途换指或瀑布流重复/倒置指号）；
- **指节自然外凸弧度与零折指（Convex Posture & Zero DIP Hyperextension）**：`dipHyperextensionCount = 0`（所有活跃触键满足 `theta0 >= theta1 >= theta2`，零远端指节反弯折指，近端指节弯曲保持自然弧度）；
- 最终输出必须为 **`Offline Verdict: PASS`**（启用 `--live` 时同时要求 **`Live Verdict: PASS`**）。

---

## 六、调号、拍号、和弦识别与视觉呈现校验

### 1. 调号、拍号与速度标记核对

- **音高分布与终结和弦核验**：统计曲目音符的十二音级直方图并查看尾声终结和弦，确认 `keySignature`（`tonic`、`mode`、`sharps`、`labelZh`、`labelEn`）与实际升降号使用习惯吻合。严防「全白键曲目被错标多升多降调号」「关系大调与关系小调混标」「`sharps` 正负号与升降标签相反（升号调为正，降号调为负，C 大调与 a 小调为 `0`）」等问题。
- **拍号与强弱拍吻合**：核实 `timeSignature`（如 `4/4`、`3/4`、`6/8`、`2/4`）与五线谱小节线、左手低音律动周期一致（例如三拍子圆舞曲不应误标为 `4/4` 拍）。
- **速度术语词表一致**：`tempoMarking` 必须与 `src/utils/musicTheory.ts` 中 `TEMPO_MARKING_ZH` 或 `TEMPO_WORD_ZH` 词表匹配，使中英文界面均能自动呈现规范的速度术语（如 `Andante 行板`、`Allegretto 小快板`）。

### 2. 和弦识别与三处联动显示校验

PianoVis 通过 `src/utils/chordSymbol.ts` 统一执行和弦名称识别，并在界面三处同步渲染：

- **识别逻辑核查**：
  - `detectChordSymbol(midis, keySignature)` 要求至少 `3` 个音且精确匹配内置 `CHORD_TEMPLATES` 音程掩码（覆盖大、小、减、增三和弦，挂留和弦，七、六、加九、九和弦，以及省略五音的七和弦框架），原位和弦优先，转位自动输出斜杠和弦（如 `C/G`、`Am/G`），并根据 `keySignature.sharps < 0` 自动切换降号或升号拼写。
  - `buildChordSymbolLookup(notes, keySignature)` 先按单手在 `HAND_ANCHOR_WINDOW_BEATS`（`0.06` 拍）窗口内独立聚合起音，避免另一只手提前弹奏拆分琶音和弦；单手未命中完整和弦时，再合并双手同时起音或保持音识别跨手和声。
- **三处显示目视核查**：
  1. **三维瀑布流**（`src/scene/WaterfallNotes3D.ts`）：检查和弦柱体上的和弦名称是否准确、不因调号写错而出现反直觉升降号（如降 B 大调错显 `A#`）。
  2. **三维半透明双手**（`src/scene/TranslucentHands3D.ts`）：检查双手上方悬浮和弦徽章跟随自然、与实际按压和弦同步切换，不残留上一个和弦。
  3. **五线谱大谱表**（`src/components/SheetMusicView.tsx`）：检查五线谱上方和弦标记清晰可读，与音符、小节号及相邻和弦名称之间无重叠或边缘裁切。

### 3. 预览缩略条一致性校验

- 曲目目录中的 `previewNotes: PreviewNote[]`（每项为 `{ s, d, m, h }`，分别表示归一化起点 `0..1`、归一化时长 `0..1`、MIDI 音高、`h: 1` 代表右手、`h: 0` 代表左手）用于首页卡片渲染微缩乐谱条（`src/components/HomePage.tsx`）。
- 每次对 `public/scores/<song-id>.json` 执行前导或尾部裁切、左右手重新分轨或音区修正后，都必须重新按清洗后的音符采样生成 `previewNotes`，确保预览缩略条的左右手配色比例、音高走势与进入演奏页后的正式谱面完全一致。

### 4. 首页封面预览（`preview` 字段）

首页卡片封面绘制每首曲目中最有代表性的一段（约 36 到 48 秒，含和弦标记）。这份数据随曲目一起保存，构建时再打包成一个文件：

| 位置 | 内容 | 是否提交 |
| --- | --- | --- |
| `public/scores/<song-id>.json` 第一行 | 全部曲目统一的 `preview` 字段 | 提交 |
| `/previews/song-previews.v1.bin` | 全部曲目打包后的 PVSP v1 二进制，首页只请求这一个文件 | 不提交，由 `vite.config.ts` 插件在 `vite build` 时输出到 `dist/previews/`，`vite dev` 时从内存提供 |

- **字段内容**：`id`（目录中的曲目编号，部分文件名与编号不同，如 `mxl-fur-elise.json` 对应 `fur-elise`）、`startSec`、`endSec`、`totalSec`、`beatsPerMeasure`、`startBeat`、`endBeat`、`pickupBeats`、`minMidi`、`maxMidi`、`notes`（四列音符字节的 Base64 编码，每个音符 4 字节）与 `chords`（`[位置 × 255, 和弦名]`）。编码细节见 `scripts/pack_song_previews.mjs` 文件头注释。
- **修改单首曲目后**：运行 `node scripts/generate_song_previews.mjs --song <song-id>`，约 0.2 秒内只改写该曲目文件第一行，提交差异通常只有 1 到 3 KB。
- **调整选段算法后**：运行 `npm run generate:previews` 重新生成全部曲目，约 8 秒；脚本会把写回的数据重新打包并用 `parseSongPreviewPack` 逐首解码。
- **检查**：`npm run qa:check` 校验每份乐谱都有合法的 `preview` 并确认 `public/previews/song-previews.v1.bin` 没有被 Git 跟踪；`npm run pack:previews` 可单独打包并输出大小。缺少或损坏的预览会让 `npm run build` 直接失败，开发服务器只在终端警告并跳过该曲目。

---

## 七、曲库接入、URL 命名规范与上线验收清单

### 1. 新增外置曲谱的标准六处注册文件

新增一首外置乐谱时，按仓库现有结构（可参考 `ost-lalaland-mia-sebastian` 的接入范例）必须同步维护以下 **6 处文件**：

| 序号 | 文件路径 | 职责与核心字段 |
| :---: | --- | --- |
| 1 | `public/scores/<song-id>.json` | 外置乐谱主体（第一行 `preview`，其后 `totalBeats`、`pickupBeats`、`notes`、`pedalEvents`、`dynamics`） |
| 2 | `src/data/catalog/<categoryCatalog>.ts` | 曲目目录记录（`id`、`titleZh`、`titleEn`、`composer`、`category`、`difficulty`、`difficultyLabel`、`bpm`、`tempoMarking`、`timeSignature`、`keySignature`、`totalBeats`、`noteCount`、`description`（缺少详情时备用）、`techniqueFocus`、`accentColor`、`scoreUrl`、`previewNotes`） |
| 3 | `src/data/songDetails*.ts` | 中文详细档案（`names` 多语言别名、`year`、`eraOrStyle`、`detailedIntro`、`practiceTips`） |
| 4 | `src/data/songMetaEn*.ts` | 纯英文懒加载元数据（`techniqueFocus`、`eraOrStyle`、`year`、`originalLang`、`catalogOpus`、`detailedIntro`、`practiceTips`，须保证零中文字符 `CJK = 0`） |
| 5 | `src/data/songPopularity.ts` | 在 `POPULARITY_BY_ID` 中配置 `0..100` 热度分值，确保分区默认排序合理 |
| 6 | `src/data/songSlugs.ts` | 在 `SONG_SLUGS` 中登记全局唯一的 URL 短路径标识 |

#### 曲目文案只维护一份正文

- 中文和英文各自以 `detailedIntro` 为唯一正文。首段第一句要能独立介绍作品，卡片由 `extractCardSummary` 提取整句，详情从同一句开始逐段展示。不要另写宣传语，也不要在正文前拼接卡片简介。
- 中文目录保留 `description` 以兼容旧曲目，缺少详情时才使用。新曲可用曲名作为备用值。英文分片只写正文，加载时生成 `description`。
- 优先写可核实的出处、作者、曲式或听得见的音乐特点。材料有限时一两句即可。避免空泛赞美、批量替换曲名的相同句式和重复罗列参数。练习建议写明要听什么、练哪一处。
- 导入工具、文件格式、分轨、指法处理、校验记录和来源网址不写进简介、标签或练习建议。来源记录放在 `docs/SCORE_SOURCES.md`，按许可保留必要署名。
- 发布前逐曲检查两种语言的卡片都是详情开头的完整句子，正文无格式标记。按句和子句统计高频重复内容，逐条复核。

#### 各分区对应的目录、详情与英文元数据分片

| 分区（`category`） | 目录文件（`src/data/catalog/`） | 中文详情文件（`src/data/`） | 纯英文元数据分片（`src/data/`） |
| --- | --- | --- | --- |
| 启蒙音乐（`beginner`） | `beginnerExtraCatalog.ts` | `songDetailsBeginnerExtra.ts` | `songMetaEnCore.ts` |
| 练习曲（`etude`） | `etudeCatalog.ts` | `songDetailsEtude.ts` | `songMetaEnClassical.ts` |
| 古典音乐（`classical`） | `classicalExtraCatalog.ts` 或 `classicalMoreCatalog.ts`（另有 `musetrainerCatalog.ts`） | `songDetailsClassicalExtra.ts` 或 `songDetailsClassicalMore.ts` | `songMetaEnClassical.ts` |
| 影视与纯音乐（`ost`） | `modernPianoCatalog.ts` | `songDetailsModernPiano.ts` | `songMetaEnOst.ts` |
| 流行音乐（`pop`） | `popCatalog.ts` 或 `popExtraCatalog.ts` | `songDetails.ts` 或 `songDetailsPopExtra.ts` | `songMetaEnCore.ts` 或 `songMetaEnPopExtra.ts` |

> 附加同步项：若新增了尚未收录的作曲家中文名，须同步检查 `src/data/songMetaEnLoader.ts` 中的 `KNOWN_COMPOSER_EN` 映射表以保证英文界面零中文残留；同时在 [docs/SCORE_SOURCES.md](SCORE_SOURCES.md) 记录来源与统计，必要时更新 [README.md](../README.md) 的曲库总数。

### 2. URL 短路径标识（Slug）命名规范

- **唯一小写格式**：全部采用 ASCII 小写字母、数字与连字符组成的短横线小写形式（kebab-case），严禁空格、大写字母、中文或标点符号。`src/data/songCatalog.ts` 的 `buildCatalog()` 会在启动时强制校验：缺失或重复的短路径将直接抛出异常。
- **按原语言分流命名**：
  - 外语来源作品：使用原语言拉丁转写或通行英文标题，并按需附加作品号或乐章序号（如 `mia-and-sebastians-theme`、`traumerei-op-15-no-7`、`la-valse-damelie`、`prelude-in-b-minor-op-28-no-6`）。
  - 中文来源作品：使用不带声调的汉语拼音按字以连字符拼接（如 `qing-hua-ci`、`xiao-tu-zi-guai-guai`、`ye-de-gang-qin-qu-5`）。
- **同名消歧**：若存在同名作品或不同演唱者版本，在末尾附加作曲家或演唱者英文名消歧（如 `hong-mei-gui-eason-chan` 与 `hong-mei-gui-diamond-zhang`、`prelude-claude-debussy` 与 `prelude-isaac-albeniz`）。
- **不保留旧编号映射**：页面路由固定为 `/song/<slug>`，`getCatalogEntryBySlug` 与 `loadSongBySlug` 严格按可读短路径解析，不维护也不重定向非短路径内部标识地址（如 `/song/pop-famous-jay-qinghuaci`）。

### 3. 本地构建、多视口验图与线上同步核验

1. **静态类型检查与生产构建**：
   ```bash
   npx tsc --noEmit
   npm run qa:check
   npm run build
   ```
   要求零 TypeScript 类型报错、`qa:check` 输出 `PASS`、零 Vite 打包报错，且 `dist/previews/song-previews.v1.bin` 已生成。
2. **手键运动学全库核验**：
   ```bash
   npm run check:hands
   ```
   要求 `Offline Verdict: PASS`（有本地浏览器环境时建议追加 `--live` 验证 WebGL 实时探针）。
3. **无头浏览器（Headless Browser）多视口验图**：
   - 运行 `npm run preview` 启动本地生产预览服务，分别在桌面横屏（如 `1440×900`）与平板或手机视口下直接访问 `/song/<slug>`：
     - 核查 **3D 瀑布流模式**：琴键高亮、瀑布流落条、半透明双手与和弦名称渲染完整，播放进度推进顺畅；
     - 核查 **五线谱模式**：大谱表调号、拍号、小节线、音符、唱名标注与上方和弦符号清晰完整、无截断或重叠；
     - 核查 **中英文语言切换**：切换至英文界面后，首页卡片、详情抽屉、作曲家与速度标识零中文残留；
     - 核查 **运行健康度**：浏览器控制台零 `console.error`、零未捕获异常、零 `404` 或静态资源加载失败。
4. **线上同步 JSON 核验**：
   - 合并发布至线上环境后，直接请求线上 `/scores/<song-id>.json`，确认返回 `HTTP 200` 且文件哈希、音符数与仓库提交一致；
   - 浏览器打开线上 `/song/<slug>` 试播前奏、主歌、副歌与尾声，确认加载迅速、跟唱准确且无旧缓存污染。

---

### 4. 新曲录入自检清单（Checklist）

提交拉取请求（Pull Request）前，请复制以下清单逐项勾选确认：

```markdown
### 新曲录入自检清单
- [ ] **来源与完整性**：核实作品号、调号、拍号与演奏版本，未混用同名或同片其他主题；反复记号（`D.C. al Fine`、`D.S.`、跳房子）已完整展开；多曲串联 MIDI 已精准裁切；无节拍网格漂移（`GRID_DRIFT`）或错误拉伸。
- [ ] **空白与时间轴**：前导空小节已裁切（非弱起曲目满足 `firstBeat === 0.0` 且 `pickupBeats === 0`，弱起曲目保留合法拍内偏移）；尾部静音已截断；无零时长、过短毛刺（`< 1/32` 拍）与悬空不松键音符；总时长与参考误差 `< 2%`。
- [ ] **主旋律与跟唱**：已离线运行 `extractLeadMelody(song)`，确认 `EMPTY = 0`、`BAD_OVERLAP = 0`；无高音点缀音、伴奏和弦或左手低音过门渗入主唱；左手主旋律曲目已专项确认命中正确；固定调与首调唱名及音域自然。
- [ ] **双手与人体工学**：左右手声部保留原谱大谱表归属，无平行八度合轨错手，非原意无双手交叉；满足同拍起音跨度 `maxOnsetSpan <= 14` 半音（常规尽量 `<= 12`）、跨拍持续保持音跨度 `crossBeatSpan <= 10` 半音（超限长和声提前抬指并交由 `pedalEvents` 延音踏板维持）、单手并发 `<= 5` 音、`overlap = 0`、`sameFinger = 0`、`MIDI 21..108`、指法 `1..5`、力度 `0.15..1.0`；`npm run check:hands` 空间与时序门禁（含不合理跨手借音、音符复活、折返闪现与非原谱速度尖峰均为 `0`）全部通过（`PASS`）。
- [ ] **调号、和弦与预览**：`keySignature`、`timeSignature`、`bpm`、`tempoMarking` 与实际音符吻合；`chordSymbol` 在 3D 瀑布流、半透明双手与五线谱三处显示清晰无重叠裁切；`previewNotes`、`totalBeats`、`noteCount` 与外置 JSON 同步一致；已运行 `npm run generate:previews -- --song <song-id>` 更新首页封面预览。
- [ ] **六处注册与 URL**：已完成 `public/scores/*.json`、`src/data/catalog/*`、`src/data/songDetails*`、`src/data/songMetaEn*`（`CJK = 0`）、`src/data/songPopularity.ts`、`src/data/songSlugs.ts` 全部六处登记，并同步更新 `docs/SCORE_SOURCES.md`；URL 短路径遵循全库唯一 kebab-case 原语言与拼音规范。
- [ ] **构建与验图上线**：`npx tsc --noEmit` 与 `npm run build` 零错误；无头浏览器多视口验证 3D 瀑布流、五线谱与中英文界面零报错；上线后已核验线上 `/scores/<song-id>.json` 与 `/song/<slug>` 同步生效。
```
