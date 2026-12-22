import type { DrumSongCatalogEntry } from '../../../types/drums';

/**
 * 8 authentic standalone modern drum grooves spanning Jazz, Funk, Bossa Nova, Blues, Reggae & Afro-Cuban styles.
 */
export const DRUM_MODERN_CATALOG: DrumSongCatalogEntry[] = [
  {
    "id": "drm-mod-swing-ride",
    "slug": "swing-ride-drums",
    "instrument": "drums",
    "titleZh": "Swing Ride 爵士摇摆骑钹",
    "titleEn": "Swing Ride Jazz Groove",
    "composer": "经典爵士标准 · Jazz Standard",
    "category": "modern",
    "difficulty": 6,
    "difficultyLabel": "6 级",
    "bpm": 144,
    "tempoMarking": "Swing Allegro",
    "timeSignature": {
      "numerator": 4,
      "denominator": 4
    },
    "keySignature": {
      "tonic": "C",
      "mode": "major",
      "sharps": 0,
      "labelZh": "无调号（打击乐）",
      "labelEn": "No Key (Percussion)"
    },
    "totalBeats": 128,
    "noteCount": 377,
    "description": "经典“咚-咚哒-咚-咚哒”三连音骑钹律动，左脚二四拍踩镲闭音配合自由对话的军鼓底鼓Comping。",
    "techniqueFocus": [
      "骑钹三连音摇摆",
      "左脚二四拍踩镲",
      "爵士即兴 Comping"
    ],
    "accentColor": "#d97706",
    "previewNotes": [],
    "scoreUrl": "/drum-scores/drm-mod-swing-ride.json",
    "hasBackingTrack": false,
    "grooveStyle": "波普爵士摇摆 · Bebop Swing",
    "kitPieces": [
      "kick",
      "snare",
      "hihat-pedal",
      "tom-high",
      "tom-mid",
      "tom-floor",
      "crash-left",
      "ride",
      "ride-bell"
    ],
    "sourceRepo": "ypwhs/PianoVis",
    "sourceFile": "scripts/generate_drum_scores.mjs#swing-ride",
    "popularityScore": 89,
    "eraOrStyle": "现代爵士 · Modern Jazz",
    "detailedIntro": "Swing Ride 是每一位爵士鼓手的母语。全曲 32 小节标准 AABA 爵士曲式，右手在叮叮镲上奏出弹性饱满的三连音摇摆线条，左脚精准踩响二、四拍“Chic”声，左手与右脚轻盈穿插即兴应答并在乐句交界点缀三连音通鼓过门，高潮段更升华至明亮的镲帽律动。",
    "practiceTips": [
      "让骑钹上的每一个三连音跳音自然融入节拍，避免机械地打成附点八分加十六分。",
      "左脚二、四拍声音必须清脆果断，像隐形指挥稳住全场摇摆核心。",
      "底鼓保持极轻的“羽毛般轻踩”（Feathering），切勿压重盖过摇摆弹性。"
    ]
  },
  {
    "id": "drm-mod-5-4-jazz",
    "slug": "five-four-jazz-drums",
    "instrument": "drums",
    "titleZh": "5/4 拍爵士律动",
    "titleEn": "5/4 Jazz Groove",
    "composer": "现代爵士经典 · Modern Jazz Etude",
    "category": "modern",
    "difficulty": 7,
    "difficultyLabel": "7 级",
    "bpm": 168,
    "tempoMarking": "Moderato Swing",
    "timeSignature": {
      "numerator": 5,
      "denominator": 4
    },
    "keySignature": {
      "tonic": "C",
      "mode": "major",
      "sharps": 0,
      "labelZh": "无调号（打击乐）",
      "labelEn": "No Key (Percussion)"
    },
    "totalBeats": 120,
    "noteCount": 299,
    "description": "致敬冷爵士经典的 3+2 五拍摇摆律动，在奇数循环中保持丝滑自如的拍感与过门。",
    "techniqueFocus": [
      "5/4 奇数拍分组",
      "3+2 骑钹摇摆",
      "跨小节过门定位"
    ],
    "accentColor": "#d97706",
    "previewNotes": [],
    "scoreUrl": "/drum-scores/drm-mod-5-4-jazz.json",
    "hasBackingTrack": false,
    "grooveStyle": "奇数拍冷爵士 · Odd-Meter Cool Jazz",
    "kitPieces": [
      "kick",
      "snare",
      "rimshot",
      "hihat-pedal",
      "tom-high",
      "tom-mid",
      "tom-floor",
      "crash-left",
      "crash-right",
      "ride"
    ],
    "sourceRepo": "ypwhs/PianoVis",
    "sourceFile": "scripts/generate_drum_scores.mjs#five-four-jazz",
    "popularityScore": 86,
    "eraOrStyle": "现代爵士 · Odd-Meter Jazz",
    "detailedIntro": "五拍子并非生硬的算术题，而是把三拍与两拍自然揉合的摇摆呼吸。全曲 24 小节以 168 BPM 展开经典 3+2 分组（1-2-3 / 4-5）：主段以温润鼓边切入，中段过渡到清朗军鼓应答与鬼音装饰，最后在饱满的五拍三连音过门中收束。",
    "practiceTips": [
      "练习时先反复默念“1-2-3, 1-2”找到舒适的重心循环，而非死数五个数字。",
      "记住左脚踩镲稳稳落在第 2 与第 4 拍，成为防止迷路的灯塔。",
      "进入五拍过门时提早瞄准下一小节第 1 拍重音，确保无缝回归循环。"
    ]
  },
  {
    "id": "drm-mod-funk-syncopation",
    "slug": "funk-syncopation-drums",
    "instrument": "drums",
    "titleZh": "Funk 放克切分十六分律动",
    "titleEn": "Funk Syncopation Groove",
    "composer": "经典放克律动 · Classic Funk",
    "category": "modern",
    "difficulty": 7,
    "difficultyLabel": "7 级",
    "bpm": 98,
    "tempoMarking": "In the Pocket",
    "timeSignature": {
      "numerator": 4,
      "denominator": 4
    },
    "keySignature": {
      "tonic": "C",
      "mode": "major",
      "sharps": 0,
      "labelZh": "无调号（打击乐）",
      "labelEn": "No Key (Percussion)"
    },
    "totalBeats": 112,
    "noteCount": 654,
    "description": "紧密如齿轮咬合的十六分踩镲、跳跃底鼓切分、极轻鬼音与清脆开镲叫声交织的放克精髓。",
    "techniqueFocus": [
      "十六分口袋稳度",
      "鬼音重音反差",
      "放克开镲呼吸"
    ],
    "accentColor": "#d97706",
    "previewNotes": [],
    "scoreUrl": "/drum-scores/drm-mod-funk-syncopation.json",
    "hasBackingTrack": false,
    "grooveStyle": "十六分放克口袋 · Tight Funk Pocket",
    "kitPieces": [
      "kick",
      "snare",
      "hihat-closed",
      "hihat-open",
      "tom-high",
      "tom-floor",
      "crash-left",
      "crash-right"
    ],
    "sourceRepo": "ypwhs/PianoVis",
    "sourceFile": "scripts/generate_drum_scores.mjs#funk-syncopation",
    "popularityScore": 88,
    "eraOrStyle": "放克律动 · Funk",
    "detailedIntro": "放克音乐的灵魂在于“Pocket（律动口袋）”——所有声部在十六分音符网格上精准留白与咬合。这首 28 小节 98 BPM 放克曲融合了双小节交替切分底鼓、贴皮轻滑的军鼓鬼音、极具张力的开镲短咬音，以及四拍干脆利落的放克收尾。",
    "practiceTips": [
      "将军鼓二、四拍重音与十六分鬼音做出至少 3 倍以上的音量反差。",
      "右手踩镲保持微微“强-弱-中-弱”的十六分波形，赋予律动生命力。",
      "反拍开镲只需轻开一瞬间随即紧合，发出经典的“呲-嗒”短脆声。"
    ]
  },
  {
    "id": "drm-mod-bossa-nova",
    "slug": "bossa-nova-drums",
    "instrument": "drums",
    "titleZh": "Bossa Nova 波萨诺瓦律动",
    "titleEn": "Bossa Nova Groove",
    "composer": "巴西爵士经典 · Brazilian Jazz",
    "category": "modern",
    "difficulty": 5,
    "difficultyLabel": "5 级",
    "bpm": 130,
    "tempoMarking": "Swaying",
    "timeSignature": {
      "numerator": 4,
      "denominator": 4
    },
    "keySignature": {
      "tonic": "C",
      "mode": "major",
      "sharps": 0,
      "labelZh": "无调号（打击乐）",
      "labelEn": "No Key (Percussion)"
    },
    "totalBeats": 128,
    "noteCount": 500,
    "description": "标志性两小节鼓边克拉维键型与摇曳底鼓心跳交融，营造海风微醺的里约午后。",
    "techniqueFocus": [
      "两小节鼓边键型",
      "拉丁底鼓律动",
      "四肢独立柔和"
    ],
    "accentColor": "#d97706",
    "previewNotes": [],
    "scoreUrl": "/drum-scores/drm-mod-bossa-nova.json",
    "hasBackingTrack": false,
    "grooveStyle": "巴西轻爵士 · Afro-Brazilian Bossa",
    "kitPieces": [
      "kick",
      "rimshot",
      "hihat-closed",
      "hihat-pedal",
      "tom-mid",
      "tom-floor",
      "ride"
    ],
    "sourceRepo": "ypwhs/PianoVis",
    "sourceFile": "scripts/generate_drum_scores.mjs#bossa-nova",
    "popularityScore": 87,
    "eraOrStyle": "拉丁爵士 · Latin Jazz",
    "detailedIntro": "波萨诺瓦将巴西桑巴的热带韵律浓缩为精致细腻的室内爵士。全曲 32 小节 130 BPM 展示了最地道的四肢分工：右手轻拂稳定八分踩镲/叮叮镲，左手演绎两小节循环的经典鼓边克拉维，右脚稳健踩出“长-短-长-短”底鼓脉搏，后半段融入左脚二四拍踩镲呼应。",
    "practiceTips": [
      "先单练“底鼓+左手鼓边”这对核心对话，练到完全无需思考再加入右手。",
      "鼓边音色力求清润木质感，像柔和的竹木叩击而非刺耳金属声。",
      "保持微醺放松的心境，让 130 BPM 流动出绵软迷人的海岸气息。"
    ]
  },
  {
    "id": "drm-mod-halftime-shuffle",
    "slug": "halftime-shuffle-drums",
    "instrument": "drums",
    "titleZh": "Half-Time Shuffle 半时值曳步",
    "titleEn": "Half-Time Shuffle Groove",
    "composer": "经典棚录大师律动 · Studio Shuffle",
    "category": "modern",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 132,
    "tempoMarking": "Half-Time Shuffle",
    "timeSignature": {
      "numerator": 4,
      "denominator": 4
    },
    "keySignature": {
      "tonic": "C",
      "mode": "major",
      "sharps": 0,
      "labelZh": "无调号（打击乐）",
      "labelEn": "No Key (Percussion)"
    },
    "totalBeats": 96,
    "noteCount": 348,
    "description": "致敬经典录音室大师的华丽三连音曳步，踩镲轻晃、军鼓鬼音与第三拍肥厚反拍浑然一体。",
    "techniqueFocus": [
      "三连音踩镲曳步",
      "中间粒轻声鬼音",
      "第三拍半时值重拍"
    ],
    "accentColor": "#d97706",
    "previewNotes": [],
    "scoreUrl": "/drum-scores/drm-mod-halftime-shuffle.json",
    "hasBackingTrack": false,
    "grooveStyle": "三连音曳步鬼音 · Purdie / Rosanna Shuffle",
    "kitPieces": [
      "kick",
      "snare",
      "hihat-closed",
      "hihat-open",
      "tom-high",
      "tom-floor",
      "crash-left",
      "crash-right"
    ],
    "sourceRepo": "ypwhs/PianoVis",
    "sourceFile": "scripts/generate_drum_scores.mjs#halftime-shuffle",
    "popularityScore": 86,
    "eraOrStyle": "现代融合 · Fusion / Pop",
    "detailedIntro": "Half-Time Shuffle 是流行与融合鼓手公认的试金石之一。132 BPM 下每拍内部都被精细拆成三连音：右手奏出首尾两音构成弹性曳步，左手在中间那粒缝隙悄然填上如丝绒般的轻声鬼音，直到第 3 拍才轰然砸落肥厚的半时值军鼓重拍，爽快感无与伦比。",
    "practiceTips": [
      "从慢速 72 BPM 开始拆解“右-左轻-右”三连音循环，确保间距均匀滚动。",
      "鬼音几乎贴着军鼓皮面轻触发出，将所有音量留给第三拍重拍。",
      "切记底鼓保持弹性反弹，与曳步节奏形成如弹簧般轻盈的推力。"
    ]
  },
  {
    "id": "drm-mod-blues-shuffle",
    "slug": "blues-shuffle-12-8-drums",
    "instrument": "drums",
    "titleZh": "12/8 蓝调曳步律动",
    "titleEn": "12/8 Blues Shuffle Groove",
    "composer": "经典蓝调标准 · 12-Bar Blues",
    "category": "modern",
    "difficulty": 5,
    "difficultyLabel": "5 级",
    "bpm": 88,
    "tempoMarking": "Slow Blues Shuffle",
    "timeSignature": {
      "numerator": 12,
      "denominator": 8
    },
    "keySignature": {
      "tonic": "C",
      "mode": "major",
      "sharps": 0,
      "labelZh": "无调号（打击乐）",
      "labelEn": "No Key (Percussion)"
    },
    "totalBeats": 144,
    "noteCount": 301,
    "description": "标准双段十二小节蓝调曲式，厚重深沉的 12/8 摇摆步伐与经典转身过门。",
    "techniqueFocus": [
      "12/8 三连音摇摆",
      "十二小节曲式感",
      "蓝调转身过门"
    ],
    "accentColor": "#d97706",
    "previewNotes": [],
    "scoreUrl": "/drum-scores/drm-mod-blues-shuffle.json",
    "hasBackingTrack": false,
    "grooveStyle": "芝加哥蓝调 · Classic 12/8 Blues",
    "kitPieces": [
      "kick",
      "snare",
      "hihat-closed",
      "hihat-pedal",
      "tom-high",
      "tom-floor",
      "crash-left",
      "crash-right",
      "ride"
    ],
    "sourceRepo": "ypwhs/PianoVis",
    "sourceFile": "scripts/generate_drum_scores.mjs#blues-shuffle-12-8",
    "popularityScore": 84,
    "eraOrStyle": "蓝调律动 · Blues",
    "detailedIntro": "十二小节蓝调是所有现代流行与摇滚的根源。这首 24 小节（两遍完整十二小节循环）88 BPM 蓝调律动采用深沉厚重的 12/8 摇摆结构，第一遍稳居闭镲铺垫韵味，第二遍转入明亮叮叮镲并叠加二四拍左脚踩镲，每遍第 12 小节用经典三连音过门漂亮转身。",
    "practiceTips": [
      "内心始终流动着稳健均匀的三连音长河，让重拍带着蓝调特有的微沉叹息感。",
      "熟悉每 12 小节一遍的段落周期，无需盯着小节数也能自然迎向转身过门。",
      "军鼓落拍饱满深厚，展现出老派酒吧乐队的醇厚温度。"
    ]
  },
  {
    "id": "drm-mod-reggae-one-drop",
    "slug": "reggae-one-drop-drums",
    "instrument": "drums",
    "titleZh": "Reggae One-Drop 雷鬼第三拍",
    "titleEn": "Reggae One-Drop Groove",
    "composer": "牙买加雷鬼经典 · Jamaican Reggae",
    "category": "modern",
    "difficulty": 5,
    "difficultyLabel": "5 级",
    "bpm": 76,
    "tempoMarking": "Laid Back",
    "timeSignature": {
      "numerator": 4,
      "denominator": 4
    },
    "keySignature": {
      "tonic": "C",
      "mode": "major",
      "sharps": 0,
      "labelZh": "无调号（打击乐）",
      "labelEn": "No Key (Percussion)"
    },
    "totalBeats": 96,
    "noteCount": 245,
    "description": "第一拍刻意留白、底鼓与鼓边齐鸣落于第三拍的魔性放松感，反拍踩镲轻快摇曳。",
    "techniqueFocus": [
      "第一拍留白定力",
      "第三拍齐奏重音",
      "慵懒松弛拍感"
    ],
    "accentColor": "#d97706",
    "previewNotes": [],
    "scoreUrl": "/drum-scores/drm-mod-reggae-one-drop.json",
    "hasBackingTrack": false,
    "grooveStyle": "牙买加雷鬼 · Roots One-Drop",
    "kitPieces": [
      "kick",
      "snare",
      "rimshot",
      "hihat-closed",
      "hihat-open",
      "tom-high",
      "tom-mid",
      "tom-floor",
      "crash-left"
    ],
    "sourceRepo": "ypwhs/PianoVis",
    "sourceFile": "scripts/generate_drum_scores.mjs#reggae-one-drop",
    "popularityScore": 83,
    "eraOrStyle": "雷鬼律动 · Reggae",
    "detailedIntro": "雷鬼音乐最迷人的魔力在于反直觉的“One-Drop”：第一拍干脆空出，让整首曲子悬浮起来，直到第三拍才让底鼓与敲鼓边/军鼓同时稳稳坠落。这首 24 小节 76 BPM 曲目以轻快反拍踩镲与慵懒留白，带你彻底体验海岛摇曳风情。",
    "practiceTips": [
      "克服习惯性在第一拍踩底鼓的本能，稳住呼吸享受第一拍空灵悬浮感。",
      "确保第三拍底鼓与鼓边严格同步落点，发出厚实清爽的合一重音。",
      "每四小节交替使用清脆军鼓代替鼓边，增添地道雷鬼音色变化。"
    ]
  },
  {
    "id": "drm-mod-afro-cuban-6-8",
    "slug": "afro-cuban-6-8-drums",
    "instrument": "drums",
    "titleZh": "Afro-Cuban 6/8 非古打击乐律动",
    "titleEn": "Afro-Cuban 6/8 Groove",
    "composer": "非古传统节奏 · Afro-Cuban Bembe",
    "category": "modern",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 120,
    "tempoMarking": "Vibrant",
    "timeSignature": {
      "numerator": 6,
      "denominator": 8
    },
    "keySignature": {
      "tonic": "C",
      "mode": "major",
      "sharps": 0,
      "labelZh": "无调号（打击乐）",
      "labelEn": "No Key (Percussion)"
    },
    "totalBeats": 96,
    "noteCount": 328,
    "description": "叮叮镲帽演绎经典 Bembe 钟键，左脚二脉稳定踩镲，通鼓与军鼓复节奏交织出炽热部落张力。",
    "techniqueFocus": [
      "6/8 Bembe 钟键",
      "三对二复节奏独立",
      "通鼓旋律对话"
    ],
    "accentColor": "#d97706",
    "previewNotes": [],
    "scoreUrl": "/drum-scores/drm-mod-afro-cuban-6-8.json",
    "hasBackingTrack": false,
    "grooveStyle": "非古 6/8 钟键律动 · Bembe Bell",
    "kitPieces": [
      "kick",
      "snare",
      "hihat-pedal",
      "tom-high",
      "tom-mid",
      "tom-floor",
      "ride-bell"
    ],
    "sourceRepo": "ypwhs/PianoVis",
    "sourceFile": "scripts/generate_drum_scores.mjs#afro-cuban-6-8",
    "popularityScore": 84,
    "eraOrStyle": "世界与拉丁 · Afro-Cuban",
    "detailedIntro": "非古 6/8（Bembe）是现代爵士与拉丁打击乐取之不尽的宝库。全曲 32 小节 120 BPM 中，右手在叮叮镲帽上敲出明亮穿透的两小节钟键循环，左脚稳踩附点四分脉冲，底鼓与高/中/落地通鼓编织出层层叠叠的跨节拍对话，极富身体律动感。",
    "practiceTips": [
      "先单练右手镲帽钟键与左脚踩镲踏板的对位关系，建立稳固框架。",
      "尝试跟着哼唱钟键旋律，用歌唱感带动复杂的四肢复节奏协调。",
      "通鼓旋律对话注意音高层次分明，像一套小型手鼓合奏。"
    ]
  }
];
