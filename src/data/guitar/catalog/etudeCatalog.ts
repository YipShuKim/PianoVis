import type { GuitarSongCatalogEntry } from '../../../types/guitar';

/**
 * Authentic public-domain classical guitar etudes (60 complete works).
 *
 * Includes all 25 Matteo Carcassi Op. 60 studies, 15 Fernando Sor studies (Op. 6 & Op. 35),
 * 9 Mauro Giuliani studies (Op. 1, Op. 48 & Op. 100), 6 Dionisio Aguado studies, and
 * 5 Ferdinando Carulli preludes & studies.
 *
 * Sources:
 * - MutopiaProject/MutopiaProject (compiled MIDI from LilyPond urtext scores)
 * - maximoskp/classical_guitar_midi (public solo guitar MIDI archive)
 */
export const GUITAR_ETUDE_CATALOG: GuitarSongCatalogEntry[] = [
  {
    "id": "get-carcassi-op60-01",
    "slug": "carcassi-op60-no1-guitar",
    "instrument": "guitar",
    "titleZh": "卡尔卡西练习曲 Op. 60 No. 1（C 大调）",
    "titleEn": "Carcassi Etude Op. 60 No. 1 in C Major",
    "composer": "马泰奥·卡尔卡西 Matteo Carcassi",
    "category": "etude",
    "difficulty": 3,
    "difficultyLabel": "3 级",
    "bpm": 120,
    "tempoMarking": "Allegro",
    "timeSignature": {
      "numerator": 4,
      "denominator": 4
    },
    "keySignature": {
      "tonic": "C",
      "mode": "major",
      "sharps": 0,
      "labelZh": "C 大调",
      "labelEn": "C Major"
    },
    "totalBeats": 170,
    "noteCount": 339,
    "description": "《二十五首旋律与渐进练习曲》开篇之作，在 C 大调中交替训练自然音阶跑动与三声部分解和声衔接。",
    "techniqueFocus": [
      "右手 i/m 交替音阶",
      "分解和弦低音保持",
      "四声部收束和弦"
    ],
    "accentColor": "#d97706",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-carcassi-op60-01.json",
    "maxPolyphony": 4,
    "chordCount": 9,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 88,
    "names": {
      "popular": [
        "卡尔卡西练习曲 Op. 60 No. 1",
        "Carcassi Etude Op. 60 No. 1 in C Major"
      ],
      "officialZh": "卡尔卡西练习曲 Op. 60 No. 1（C 大调）",
      "officialEn": "Carcassi Etude Op. 60 No. 1 in C Major",
      "original": "Carcassi Etude Op. 60 No. 1 in C Major",
      "originalLang": "English",
      "catalogOpus": "Op. 60 No. 1"
    },
    "year": "1851",
    "eraOrStyle": "浪漫早期古典吉他练习曲 · Early Romantic Guitar Etude",
    "detailedIntro": "作为卡尔卡西《25 首旋律与渐进练习曲》（Op. 60）的第一首，本作以爽朗的 C 大调快板确立整部曲集“技术寓于歌唱”的基调。乐句在单音阶跑动与低音伴奏的八分音符分解间自由交替，全曲跨度适中并适时穿插三至四声部属主和弦，帮助演奏者建立清晰均衡的右手触弦感与左手指板定位。",
    "practiceTips": [
      "连续八分音符音阶段落保持右手 i、m 严格交替，落指均匀放松，避免因换弦造成强弱突跳。",
      "遇到低音与高音交错时，让右手拇指 p 靠弦或轻拨托住和声根音，确保声部层次分明。",
      "先以每分钟 84 拍慢练过渡到高把位的指型转换，确认指腹贴弦圆润后再逐步提至快板速度。"
    ]
  },
  {
    "id": "get-carcassi-op60-02",
    "slug": "carcassi-op60-no2-guitar",
    "instrument": "guitar",
    "titleZh": "卡尔卡西练习曲 Op. 60 No. 2（a 小调）",
    "titleEn": "Carcassi Etude Op. 60 No. 2 in A Minor",
    "composer": "马泰奥·卡尔卡西 Matteo Carcassi",
    "category": "etude",
    "difficulty": 3,
    "difficultyLabel": "3 级",
    "bpm": 88,
    "tempoMarking": "Moderato con espressivo",
    "timeSignature": {
      "numerator": 4,
      "denominator": 4
    },
    "keySignature": {
      "tonic": "A",
      "mode": "minor",
      "sharps": 0,
      "labelZh": "a 小调",
      "labelEn": "A Minor"
    },
    "totalBeats": 95,
    "noteCount": 366,
    "description": "沉静抒情的 a 小调分解和弦练习，借由连续四声部琶音织体刻画内声部旋律起伏。",
    "techniqueFocus": [
      "p-i-m-a 连贯琶音",
      "旋律指头突出层次",
      "和弦保留指控制"
    ],
    "accentColor": "#b45309",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-carcassi-op60-02.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 84,
    "names": {
      "popular": [
        "卡尔卡西练习曲 Op. 60 No. 2",
        "Carcassi Etude Op. 60 No. 2 in A Minor"
      ],
      "officialZh": "卡尔卡西练习曲 Op. 60 No. 2（a 小调）",
      "officialEn": "Carcassi Etude Op. 60 No. 2 in A Minor",
      "original": "Carcassi Etude Op. 60 No. 2 in A Minor",
      "originalLang": "English",
      "catalogOpus": "Op. 60 No. 2"
    },
    "year": "1851",
    "eraOrStyle": "浪漫早期古典吉他练习曲 · Early Romantic Guitar Etude",
    "detailedIntro": "第二首转入柔美的 a 小调，采用“富有表情的中板”，几乎通篇由连绵不断的三连与十六分琶音织成。和弦在第一把位与小幅换把间徐徐流动，考验演奏者在快速指法里精准保持左手按弦时值，并让内声部隐伏的抒情线条如歌唱般浮现。",
    "practiceTips": [
      "提前将完整的和弦指型“预按”在指板上，使相邻音自然延续共鸣，杜绝拨弦前逐指寻找的断层感。",
      "右手保持 p-i-m-a 弧形稳定，靠近音孔中心偏后位置触弦，以烘托温暖柔和的小调音色。",
      "把每组琶音的最高音或低音走向单独哼唱出来，再回到完整织体中用指尖力度做出微弱的强弱呼吸。"
    ]
  },
  {
    "id": "get-carcassi-op60-03",
    "slug": "carcassi-op60-no3-guitar",
    "instrument": "guitar",
    "titleZh": "卡尔卡西练习曲 Op. 60 No. 3（A 大调）",
    "titleEn": "Carcassi Etude Op. 60 No. 3 in A Major",
    "composer": "马泰奥·卡尔卡西 Matteo Carcassi",
    "category": "etude",
    "difficulty": 4,
    "difficultyLabel": "4 级",
    "bpm": 64,
    "tempoMarking": "Andantino",
    "timeSignature": {
      "numerator": 4,
      "denominator": 4
    },
    "keySignature": {
      "tonic": "A",
      "mode": "major",
      "sharps": 3,
      "labelZh": "A 大调 (3♯)",
      "labelEn": "A Major (3♯)"
    },
    "totalBeats": 95,
    "noteCount": 276,
    "description": "Op. 60 中最受欢迎的旋律琶音小品，在明朗的 A 大调中用细腻的 p-i-m-a 分解托起高音歌唱线。",
    "techniqueFocus": [
      "高音歌唱声部突出",
      "右手无名指 a 控制",
      "A 大调把位衔接"
    ],
    "accentColor": "#059669",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-carcassi-op60-03.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 89,
    "names": {
      "popular": [
        "卡尔卡西练习曲 Op. 60 No. 3",
        "Carcassi Etude Op. 60 No. 3 in A Major"
      ],
      "officialZh": "卡尔卡西练习曲 Op. 60 No. 3（A 大调）",
      "officialEn": "Carcassi Etude Op. 60 No. 3 in A Major",
      "original": "Carcassi Etude Op. 60 No. 3 in A Major",
      "originalLang": "English",
      "catalogOpus": "Op. 60 No. 3"
    },
    "year": "1851",
    "eraOrStyle": "浪漫早期古典吉他练习曲 · Early Romantic Guitar Etude",
    "detailedIntro": "这首 A 大调行板是无数吉他学习者最早接触的保留曲目之一。卡尔卡西把轻盈的伴奏藏在低音与中音弦的分解织体里，让一弦与二弦上的长线条旋律清澈流淌。它对右手无名指 a 的独立控弦与柔和的音色平衡提出了极佳的训练目标。",
    "practiceTips": [
      "练习时先将带旋律的高音用稍重的靠弦（apoyando）或扎实勾弦弹出，伴奏内声部保持轻柔贴弦。",
      "右手拇指 p 交替落在 A、E、D 三根低音弦上时注意及时止音，避免不同和声的低音混浊叠响。",
      "在 A 大调升记号密集的换把处提前规划共同保留指，让乐句的连贯感贯穿整首小品。"
    ]
  },
  {
    "id": "get-carcassi-op60-04",
    "slug": "carcassi-op60-no4-guitar",
    "instrument": "guitar",
    "titleZh": "卡尔卡西练习曲 Op. 60 No. 4（D 大调）",
    "titleEn": "Carcassi Etude Op. 60 No. 4 in D Major",
    "composer": "马泰奥·卡尔卡西 Matteo Carcassi",
    "category": "etude",
    "difficulty": 3,
    "difficultyLabel": "3 级",
    "bpm": 78,
    "tempoMarking": "Allegretto",
    "timeSignature": {
      "numerator": 2,
      "denominator": 4
    },
    "keySignature": {
      "tonic": "D",
      "mode": "major",
      "sharps": 2,
      "labelZh": "D 大调 (2♯)",
      "labelEn": "D Major (2♯)"
    },
    "totalBeats": 47.5,
    "noteCount": 273,
    "description": "轻快的 2/4 拍 D 大调连音练习，专门强化左手圆滑音（击弦与勾弦）的颗粒度与节奏均匀性。",
    "techniqueFocus": [
      "左手击弦与勾弦",
      "跨弦圆滑音清晰度",
      "2/4 拍舞曲律动"
    ],
    "accentColor": "#0284c7",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-carcassi-op60-04.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 79,
    "names": {
      "popular": [
        "卡尔卡西练习曲 Op. 60 No. 4",
        "Carcassi Etude Op. 60 No. 4 in D Major"
      ],
      "officialZh": "卡尔卡西练习曲 Op. 60 No. 4（D 大调）",
      "officialEn": "Carcassi Etude Op. 60 No. 4 in D Major",
      "original": "Carcassi Etude Op. 60 No. 4 in D Major",
      "originalLang": "English",
      "catalogOpus": "Op. 60 No. 4"
    },
    "year": "1851",
    "eraOrStyle": "浪漫早期古典吉他练习曲 · Early Romantic Guitar Etude",
    "detailedIntro": "第四首在明亮的 D 大调 2/4 拍中展开，重点打磨左手圆滑音（ligado）技术。几乎每小节都由击弦与勾弦组成灵巧的两音或三音装饰动机，与清晰的低音脉冲形成俏皮对答，是培养左手爆发力与指尖独立性的经典教材。",
    "practiceTips": [
      "勾弦时手指略向手心方向斜下方拨离琴弦，切勿直上直下抬指，这样副音才会响亮扎实。",
      "击弦落点紧贴品丝后侧，确保音高准确、节奏均等，切忌把圆滑音弹成急促的倚音。",
      "每小节强拍的低音保持轻快弹性，体现 2/4 拍活泼的舞步气息。"
    ]
  },
  {
    "id": "get-carcassi-op60-05",
    "slug": "carcassi-op60-no5-guitar",
    "instrument": "guitar",
    "titleZh": "卡尔卡西练习曲 Op. 60 No. 5（G 大调）",
    "titleEn": "Carcassi Etude Op. 60 No. 5 in G Major",
    "composer": "马泰奥·卡尔卡西 Matteo Carcassi",
    "category": "etude",
    "difficulty": 4,
    "difficultyLabel": "4 级",
    "bpm": 88,
    "tempoMarking": "Moderato",
    "timeSignature": {
      "numerator": 2,
      "denominator": 4
    },
    "keySignature": {
      "tonic": "G",
      "mode": "major",
      "sharps": 1,
      "labelZh": "G 大调 (1♯)",
      "labelEn": "G Major (1♯)"
    },
    "totalBeats": 74.5,
    "noteCount": 345,
    "description": "G 大调柱式和弦与分解织体交替练习，含完整六弦满把位和弦与高把位导音过渡。",
    "techniqueFocus": [
      "六弦和弦均衡拨奏",
      "拇指低音音阶线条",
      "半把位到三把位衔接"
    ],
    "accentColor": "#16a34a",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-carcassi-op60-05.json",
    "maxPolyphony": 6,
    "chordCount": 42,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 80,
    "names": {
      "popular": [
        "卡尔卡西练习曲 Op. 60 No. 5",
        "Carcassi Etude Op. 60 No. 5 in G Major"
      ],
      "officialZh": "卡尔卡西练习曲 Op. 60 No. 5（G 大调）",
      "officialEn": "Carcassi Etude Op. 60 No. 5 in G Major",
      "original": "Carcassi Etude Op. 60 No. 5 in G Major",
      "originalLang": "English",
      "catalogOpus": "Op. 60 No. 5"
    },
    "year": "1851",
    "eraOrStyle": "浪漫早期古典吉他练习曲 · Early Romantic Guitar Etude",
    "detailedIntro": "第五首迈入 G 大调并显著拓宽和声厚度，乐谱中包含了从双音到饱满六弦和弦的丰富多声部配置。卡尔卡西让低音弦与高音弦交替承担主旋律，要求左右手在短促的分解跑动和宽阔的柱式和弦之间自如切换。",
    "practiceTips": [
      "弹奏四至六弦和弦时先确认各指高度贴合弦面，发力从掌关节自然内收，避免个别高音被拉偏刺耳。",
      "留心低音声部的级进走向，让拇指 p 的音色线条圆润连续，不要只顾顶层高音。",
      "把和弦切换最密集的乐句拆出做“无声换指”慢练，让左手四指同时到位后再加快节奏。"
    ]
  },
  {
    "id": "get-carcassi-op60-06",
    "slug": "carcassi-op60-no6-guitar",
    "instrument": "guitar",
    "titleZh": "卡尔卡西练习曲 Op. 60 No. 6（C 大调）",
    "titleEn": "Carcassi Etude Op. 60 No. 6 in C Major",
    "composer": "马泰奥·卡尔卡西 Matteo Carcassi",
    "category": "etude",
    "difficulty": 4,
    "difficultyLabel": "4 级",
    "bpm": 120,
    "tempoMarking": "Moderato",
    "timeSignature": {
      "numerator": 4,
      "denominator": 4
    },
    "keySignature": {
      "tonic": "C",
      "mode": "major",
      "sharps": 0,
      "labelZh": "C 大调",
      "labelEn": "C Major"
    },
    "totalBeats": 158,
    "noteCount": 426,
    "description": "经典的双声部对位练习，将连绵的分解和弦与厚实的五弦柱式和弦结合在清晰的 C 大调框架里。",
    "techniqueFocus": [
      "p 拇指低音旋律",
      "五弦和弦快速换型",
      "节奏重音与声部独立"
    ],
    "accentColor": "#d97706",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-carcassi-op60-06.json",
    "maxPolyphony": 5,
    "chordCount": 92,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 77,
    "names": {
      "popular": [
        "卡尔卡西练习曲 Op. 60 No. 6",
        "Carcassi Etude Op. 60 No. 6 in C Major"
      ],
      "officialZh": "卡尔卡西练习曲 Op. 60 No. 6（C 大调）",
      "officialEn": "Carcassi Etude Op. 60 No. 6 in C Major",
      "original": "Carcassi Etude Op. 60 No. 6 in C Major",
      "originalLang": "English",
      "catalogOpus": "Op. 60 No. 6"
    },
    "year": "1851",
    "eraOrStyle": "浪漫早期古典吉他练习曲 · Early Romantic Guitar Etude",
    "detailedIntro": "第六首回到 C 大调，却显著提升了织体密度与右手拇指的独立要求。多达九十余处多音和弦（最高五声部）穿插于行云流水般的分解音型之间，重点锻炼演奏者在低音快速行进时保持高音长音与和弦平稳的协调能力。",
    "practiceTips": [
      "区分低音旋律音与伴奏音的触弦深度，让拇指在低音弦上走出清晰明亮的歌唱线条。",
      "五声部大跨度转换时优先稳住低音根指，其余手指借手腕微调顺势落位。",
      "分段检查右手手腕高度，避免遇到大跨度低音拨弦时整只手掌向外翻转偏移。"
    ]
  },
  {
    "id": "get-carcassi-op60-07",
    "slug": "carcassi-op60-no7-guitar",
    "instrument": "guitar",
    "titleZh": "卡尔卡西练习曲 Op. 60 No. 7（a 小调）",
    "titleEn": "Carcassi Etude Op. 60 No. 7 in A Minor",
    "composer": "马泰奥·卡尔卡西 Matteo Carcassi",
    "category": "etude",
    "difficulty": 5,
    "difficultyLabel": "5 级",
    "bpm": 98,
    "tempoMarking": "Allegro",
    "timeSignature": {
      "numerator": 4,
      "denominator": 4
    },
    "keySignature": {
      "tonic": "A",
      "mode": "minor",
      "sharps": 0,
      "labelZh": "a 小调",
      "labelEn": "A Minor"
    },
    "totalBeats": 111,
    "noteCount": 435,
    "description": "享誉世界的“震音准备练习曲”，以急促而均匀的同音反复训练右手 i/m/a 敏捷轮指耐力。",
    "techniqueFocus": [
      "同音反复轮指爆发",
      "低音与快速旋律分离",
      "腕部放松防酸僵"
    ],
    "accentColor": "#dc2626",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-carcassi-op60-07.json",
    "maxPolyphony": 2,
    "chordCount": 2,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 92,
    "names": {
      "popular": [
        "卡尔卡西练习曲 Op. 60 No. 7",
        "Carcassi Etude Op. 60 No. 7 in A Minor"
      ],
      "officialZh": "卡尔卡西练习曲 Op. 60 No. 7（a 小调）",
      "officialEn": "Carcassi Etude Op. 60 No. 7 in A Minor",
      "original": "Carcassi Etude Op. 60 No. 7 in A Minor",
      "originalLang": "English",
      "catalogOpus": "Op. 60 No. 7"
    },
    "year": "1851",
    "eraOrStyle": "浪漫早期古典吉他练习曲 · Early Romantic Guitar Etude",
    "detailedIntro": "第七首在紧张激昂的 a 小调中展开，是吉他文献中极具代表性的同音快速反复（tremolo/reiterated note）练习。旋律声部以密集的三连与十六分反复音在第一弦上疾驰，低音则在每拍稳定推进，对右手手指的弹性、耐力以及肌肉放松提出极高考验。",
    "practiceTips": [
      "把反复音的指法固定为均匀的 m-i 或 a-m-i 组合，从慢速节拍器开始确保每个音的音量和间距完全一致。",
      "每次拨弦后手指立刻回弹归位但绝不紧绷耸肩，保持前臂松弛下沉。",
      "在乐句换气或终止和弦处主动松开左手压力，避免长时间持续拨奏引发小臂酸胀。"
    ]
  },
  {
    "id": "get-carcassi-op60-08",
    "slug": "carcassi-op60-no8-guitar",
    "instrument": "guitar",
    "titleZh": "卡尔卡西练习曲 Op. 60 No. 8（E 大调）",
    "titleEn": "Carcassi Etude Op. 60 No. 8 in E Major",
    "composer": "马泰奥·卡尔卡西 Matteo Carcassi",
    "category": "etude",
    "difficulty": 4,
    "difficultyLabel": "4 级",
    "bpm": 58,
    "tempoMarking": "Moderato",
    "timeSignature": {
      "numerator": 2,
      "denominator": 4
    },
    "keySignature": {
      "tonic": "E",
      "mode": "major",
      "sharps": 4,
      "labelZh": "E 大调 (4♯)",
      "labelEn": "E Major (4♯)"
    },
    "totalBeats": 47.5,
    "noteCount": 183,
    "description": "沉静优雅的 E 大调连线练习，借助四升号指型与密集圆滑音塑造柔美连贯的声线。",
    "techniqueFocus": [
      "E 大调指型布局",
      "轻柔下行勾弦控制",
      "分句呼吸与延音处理"
    ],
    "accentColor": "#7c3aed",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-carcassi-op60-08.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 76,
    "names": {
      "popular": [
        "卡尔卡西练习曲 Op. 60 No. 8",
        "Carcassi Etude Op. 60 No. 8 in E Major"
      ],
      "officialZh": "卡尔卡西练习曲 Op. 60 No. 8（E 大调）",
      "officialEn": "Carcassi Etude Op. 60 No. 8 in E Major",
      "original": "Carcassi Etude Op. 60 No. 8 in E Major",
      "originalLang": "English",
      "catalogOpus": "Op. 60 No. 8"
    },
    "year": "1851",
    "eraOrStyle": "浪漫早期古典吉他练习曲 · Early Romantic Guitar Etude",
    "detailedIntro": "第八首是温暖恬静的 E 大调 2/4 拍中板，全曲虽然音符总量精炼，却密布跨弦与四升号把位上的细微圆滑音变化。它要求演奏者用轻盈精准的指尖动作避免空弦干扰，将每一个半音倾向与属主解决处理得丝滑自然。",
    "practiceTips": [
      "留意升 F、升 C、升 G、升 D 的准确指位，避免在第一至第四把位过渡时误碰邻弦产生杂音。",
      "勾弦音量控制与主音自然衔接，维持安静柔和的抒情氛围。",
      "在乐句末尾保留共鸣半拍后再换把，让 E 大调温暖的开放弦泛音自然消散。"
    ]
  },
  {
    "id": "get-carcassi-op60-09",
    "slug": "carcassi-op60-no9-guitar",
    "instrument": "guitar",
    "titleZh": "卡尔卡西练习曲 Op. 60 No. 9（A 大调）",
    "titleEn": "Carcassi Etude Op. 60 No. 9 in A Major",
    "composer": "马泰奥·卡尔卡西 Matteo Carcassi",
    "category": "etude",
    "difficulty": 5,
    "difficultyLabel": "5 级",
    "bpm": 108,
    "tempoMarking": "Allegretto grazioso",
    "timeSignature": {
      "numerator": 4,
      "denominator": 4
    },
    "keySignature": {
      "tonic": "A",
      "mode": "major",
      "sharps": 3,
      "labelZh": "A 大调 (3♯)",
      "labelEn": "A Major (3♯)"
    },
    "totalBeats": 247,
    "noteCount": 830,
    "description": "典雅飞扬的 A 大调小快板，八百余音符交织密集圆滑音、双音对话与优雅的舞曲节奏。",
    "techniqueFocus": [
      "长串圆滑音耐力",
      "高把位双音清晰度",
      "轻盈优雅分句"
    ],
    "accentColor": "#059669",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-carcassi-op60-09.json",
    "maxPolyphony": 4,
    "chordCount": 101,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 83,
    "names": {
      "popular": [
        "卡尔卡西练习曲 Op. 60 No. 9",
        "Carcassi Etude Op. 60 No. 9 in A Major"
      ],
      "officialZh": "卡尔卡西练习曲 Op. 60 No. 9（A 大调）",
      "officialEn": "Carcassi Etude Op. 60 No. 9 in A Major",
      "original": "Carcassi Etude Op. 60 No. 9 in A Major",
      "originalLang": "English",
      "catalogOpus": "Op. 60 No. 9"
    },
    "year": "1851",
    "eraOrStyle": "浪漫早期古典吉他练习曲 · Early Romantic Guitar Etude",
    "detailedIntro": "第九首《优美的小快板》是 Op. 60 中篇幅较长、音乐魅力十足的一首。A 大调明朗的色彩下串联了大量双音与三至四声部和弦伴奏（逾百处和弦落点），辅以连续上下行装饰圆滑音，充分检验演奏者左右手的敏捷配合与呼吸控制。",
    "practiceTips": [
      "连续击勾音段落里尽量减轻拇指在琴颈背部的握力，靠指根快速弹起保持流畅不发闷。",
      "双音与和弦的跳进提前用眼神定位目标品位，保持右手拨弦姿态平稳连贯。",
      "以“优雅”为总基调，切忌一味追求飙速，在每两小节的句尾做出灵巧的收音。"
    ]
  },
  {
    "id": "get-carcassi-op60-10",
    "slug": "carcassi-op60-no10-guitar",
    "instrument": "guitar",
    "titleZh": "卡尔卡西练习曲 Op. 60 No. 10（D 大调）",
    "titleEn": "Carcassi Etude Op. 60 No. 10 in D Major",
    "composer": "马泰奥·卡尔卡西 Matteo Carcassi",
    "category": "etude",
    "difficulty": 4,
    "difficultyLabel": "4 级",
    "bpm": 84,
    "tempoMarking": "Allegretto",
    "timeSignature": {
      "numerator": 3,
      "denominator": 8
    },
    "keySignature": {
      "tonic": "D",
      "mode": "major",
      "sharps": 2,
      "labelZh": "D 大调 (2♯)",
      "labelEn": "D Major (2♯)"
    },
    "totalBeats": 59.5,
    "noteCount": 352,
    "description": "轻盈活泼的 3/8 拍 D 大调圆滑音与三度双音练习，满布晶莹剔透的舞曲弹跳感。",
    "techniqueFocus": [
      "3/8 拍轻盈律动",
      "连续平行双音",
      "灵巧的击勾音衔接"
    ],
    "accentColor": "#0284c7",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-carcassi-op60-10.json",
    "maxPolyphony": 3,
    "chordCount": 115,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 78,
    "names": {
      "popular": [
        "卡尔卡西练习曲 Op. 60 No. 10",
        "Carcassi Etude Op. 60 No. 10 in D Major"
      ],
      "officialZh": "卡尔卡西练习曲 Op. 60 No. 10（D 大调）",
      "officialEn": "Carcassi Etude Op. 60 No. 10 in D Major",
      "original": "Carcassi Etude Op. 60 No. 10 in D Major",
      "originalLang": "English",
      "catalogOpus": "Op. 60 No. 10"
    },
    "year": "1851",
    "eraOrStyle": "浪漫早期古典吉他练习曲 · Early Romantic Guitar Etude",
    "detailedIntro": "第十首切换为明快摇曳的 3/8 拍，卡尔卡西在 D 大调中写入了逾百处双音与三声部轻巧和弦，配合精致的三连式装饰音与快速击勾，让整首练习曲洋溢着沙龙圆舞曲般的清新光彩。",
    "practiceTips": [
      "抓住每小节第一拍的舞步重音，第二、三拍收轻收短，呈现自然摇荡的三拍子韵味。",
      "右手同步拨奏双音时确保两指发力角度一致，避免某一音提前或发虚。",
      "面对高把位平行三度切换，沿共同琴弦做顺滑引导指移动，减少跳跃断音。"
    ]
  },
  {
    "id": "get-carcassi-op60-11",
    "slug": "carcassi-op60-no11-guitar",
    "instrument": "guitar",
    "titleZh": "卡尔卡西练习曲 Op. 60 No. 11（d 小调）",
    "titleEn": "Carcassi Etude Op. 60 No. 11 in D Minor",
    "composer": "马泰奥·卡尔卡西 Matteo Carcassi",
    "category": "etude",
    "difficulty": 5,
    "difficultyLabel": "5 级",
    "bpm": 88,
    "tempoMarking": "Agitato",
    "timeSignature": {
      "numerator": 2,
      "denominator": 4
    },
    "keySignature": {
      "tonic": "D",
      "mode": "minor",
      "sharps": -1,
      "labelZh": "d 小调 (1♭)",
      "labelEn": "D Minor (1♭)"
    },
    "totalBeats": 56.25,
    "noteCount": 225,
    "description": "情绪紧绷的 d 小调急板风格练习，强调和弦低音与切分反拍高音的强烈戏剧张力。",
    "techniqueFocus": [
      "d 小调紧迫切分感",
      "低音跨弦精准定位",
      "左右手同步制动"
    ],
    "accentColor": "#b91c1c",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-carcassi-op60-11.json",
    "maxPolyphony": 2,
    "chordCount": 1,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 80,
    "names": {
      "popular": [
        "卡尔卡西练习曲 Op. 60 No. 11",
        "Carcassi Etude Op. 60 No. 11 in D Minor"
      ],
      "officialZh": "卡尔卡西练习曲 Op. 60 No. 11（d 小调）",
      "officialEn": "Carcassi Etude Op. 60 No. 11 in D Minor",
      "original": "Carcassi Etude Op. 60 No. 11 in D Minor",
      "originalLang": "English",
      "catalogOpus": "Op. 60 No. 11"
    },
    "year": "1851",
    "eraOrStyle": "浪漫早期古典吉他练习曲 · Early Romantic Guitar Etude",
    "detailedIntro": "第十一首标注“激动地”（Agitato），转入充满戏剧色彩的 d 小调 2/4 拍。低音弦与高音弦交替迸发急促的分解脉冲，伴随半音化属七和弦推进，迫使演奏者在保持严格拍子的同时学会精准掌控紧张与释放。",
    "practiceTips": [
      "先把低音脉冲与高音回应分开练熟，明确每半拍交替推进的骨架后再合拢弹奏。",
      "遇减七与属七和弦半音走向时保持左手手腕稳定，靠手指伸展而非大臂乱晃覆盖品位。",
      "注意休止与短促音符的干净止音，让“激动”的情绪听起来锐利而有章法。"
    ]
  },
  {
    "id": "get-carcassi-op60-12",
    "slug": "carcassi-op60-no12-guitar",
    "instrument": "guitar",
    "titleZh": "卡尔卡西练习曲 Op. 60 No. 12（d 小调）",
    "titleEn": "Carcassi Etude Op. 60 No. 12 in D Minor",
    "composer": "马泰奥·卡尔卡西 Matteo Carcassi",
    "category": "etude",
    "difficulty": 5,
    "difficultyLabel": "5 级",
    "bpm": 88,
    "tempoMarking": "Andante mosso",
    "timeSignature": {
      "numerator": 4,
      "denominator": 4
    },
    "keySignature": {
      "tonic": "D",
      "mode": "minor",
      "sharps": -1,
      "labelZh": "d 小调 (1♭)",
      "labelEn": "D Minor (1♭)"
    },
    "totalBeats": 80,
    "noteCount": 317,
    "description": "沉稳而富推进感的 d 小调“稍快行板”，以连绵分解音型锤炼跨弦琶音与左手横按准备。",
    "techniqueFocus": [
      "跨弦琶音流畅度",
      "小调半音转调定位",
      "右手力度波浪起伏"
    ],
    "accentColor": "#991b1b",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-carcassi-op60-12.json",
    "maxPolyphony": 2,
    "chordCount": 3,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 79,
    "names": {
      "popular": [
        "卡尔卡西练习曲 Op. 60 No. 12",
        "Carcassi Etude Op. 60 No. 12 in D Minor"
      ],
      "officialZh": "卡尔卡西练习曲 Op. 60 No. 12（d 小调）",
      "officialEn": "Carcassi Etude Op. 60 No. 12 in D Minor",
      "original": "Carcassi Etude Op. 60 No. 12 in D Minor",
      "originalLang": "English",
      "catalogOpus": "Op. 60 No. 12"
    },
    "year": "1851",
    "eraOrStyle": "浪漫早期古典吉他练习曲 · Early Romantic Guitar Etude",
    "detailedIntro": "第十二首延续 d 小调（终段常带有明朗转换色彩），在“流动的行板”中铺开宽广连贯的琶音浪潮。乐句跨度跨越两个八度以上，从低音四五六弦顺畅爬升至高音弦，既锻炼左手把位连贯切换，也引导演奏者用渐强渐弱塑造长线条呼吸。",
    "practiceTips": [
      "右手跨弦上行时保持掌心相对静止，避免为了够高音弦而提前抬起手指。",
      "遇到宽音程和弦保持根音指头不离弦，让低音持续托举整小节的和声色彩。",
      "尝试以四小节为一个大呼吸单元安排力度起伏，使流动的行板富有叙事张力。"
    ]
  },
  {
    "id": "get-carcassi-op60-13",
    "slug": "carcassi-op60-no13-guitar",
    "instrument": "guitar",
    "titleZh": "卡尔卡西练习曲 Op. 60 No. 13（A 大调）",
    "titleEn": "Carcassi Etude Op. 60 No. 13 in A Major",
    "composer": "马泰奥·卡尔卡西 Matteo Carcassi",
    "category": "etude",
    "difficulty": 4,
    "difficultyLabel": "4 级",
    "bpm": 64,
    "tempoMarking": "Andante grazioso",
    "timeSignature": {
      "numerator": 2,
      "denominator": 4
    },
    "keySignature": {
      "tonic": "A",
      "mode": "major",
      "sharps": 3,
      "labelZh": "A 大调 (3♯)",
      "labelEn": "A Major (3♯)"
    },
    "totalBeats": 55.5,
    "noteCount": 336,
    "description": "恬静雅致的 A 大调分解和弦行板，是锻炼右手连续琶音颗粒均匀与内声部歌唱的典范。",
    "techniqueFocus": [
      "均匀 p-i-m-a 琶音",
      "柔美歌唱的旋律重音",
      "精致弱音控制"
    ],
    "accentColor": "#059669",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-carcassi-op60-13.json",
    "maxPolyphony": 4,
    "chordCount": 3,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 82,
    "names": {
      "popular": [
        "卡尔卡西练习曲 Op. 60 No. 13",
        "Carcassi Etude Op. 60 No. 13 in A Major"
      ],
      "officialZh": "卡尔卡西练习曲 Op. 60 No. 13（A 大调）",
      "officialEn": "Carcassi Etude Op. 60 No. 13 in A Major",
      "original": "Carcassi Etude Op. 60 No. 13 in A Major",
      "originalLang": "English",
      "catalogOpus": "Op. 60 No. 13"
    },
    "year": "1851",
    "eraOrStyle": "浪漫早期古典吉他练习曲 · Early Romantic Guitar Etude",
    "detailedIntro": "作为下半部的开篇，《优美的行板》在清透的 A 大调 2/4 拍里展开典雅细腻的三十二分感分解织体。右手几乎不停歇地在相邻四根弦间编织柔和涟漪，左手指位转换紧凑自然，十分适合用来打磨音色纯净度。",
    "practiceTips": [
      "触弦前让右手手指尖轻贴琴弦做短促准备（植指练习），确保每个分解音都有圆润稳定的起音。",
      "尽量减少左手滑弦时的指甲摩擦声，抬指先垂直离开弦面再移往下一个品格。",
      "注意强拍旋律的细腻延长感，切勿把整首曲子弹成毫无起伏的机械节拍。"
    ]
  },
  {
    "id": "get-carcassi-op60-14",
    "slug": "carcassi-op60-no14-guitar",
    "instrument": "guitar",
    "titleZh": "卡尔卡西练习曲 Op. 60 No. 14（D 大调）",
    "titleEn": "Carcassi Etude Op. 60 No. 14 in D Major",
    "composer": "马泰奥·卡尔卡西 Matteo Carcassi",
    "category": "etude",
    "difficulty": 5,
    "difficultyLabel": "5 级",
    "bpm": 88,
    "tempoMarking": "Allegretto moderato",
    "timeSignature": {
      "numerator": 2,
      "denominator": 4
    },
    "keySignature": {
      "tonic": "D",
      "mode": "major",
      "sharps": 2,
      "labelZh": "D 大调 (2♯)",
      "labelEn": "D Major (2♯)"
    },
    "totalBeats": 80,
    "noteCount": 342,
    "description": "明朗轻快的 D 大调音阶与双音练习，强化跨把位换指与双声部清晰对话。",
    "techniqueFocus": [
      "D 大调快速音阶",
      "双音与三声部过渡",
      "高把位音准与连贯"
    ],
    "accentColor": "#0284c7",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-carcassi-op60-14.json",
    "maxPolyphony": 4,
    "chordCount": 39,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 76,
    "names": {
      "popular": [
        "卡尔卡西练习曲 Op. 60 No. 14",
        "Carcassi Etude Op. 60 No. 14 in D Major"
      ],
      "officialZh": "卡尔卡西练习曲 Op. 60 No. 14（D 大调）",
      "officialEn": "Carcassi Etude Op. 60 No. 14 in D Major",
      "original": "Carcassi Etude Op. 60 No. 14 in D Major",
      "originalLang": "English",
      "catalogOpus": "Op. 60 No. 14"
    },
    "year": "1851",
    "eraOrStyle": "浪漫早期古典吉他练习曲 · Early Romantic Guitar Etude",
    "detailedIntro": "第十四首《中速小快板》在明亮的 D 大调 2/4 拍里融合了干净利落的级进音阶与近四十处双音及四声部和弦落点。乐曲在第一把位与中把位间频繁穿梭，帮助学生把基础音阶训练真正转化为音乐化乐句。",
    "practiceTips": [
      "快速音阶处保持右手靠弦与勾弦音量一致，换弦时借助手腕微小的纵向滑移缩短距离。",
      "遇三至四声部终止和弦提前收拢手指角度，确保高音主旋律音清晰压倒内声部。",
      "使用慢速分段反复打磨高把位换把节点，建立肌肉位置记忆后再整曲贯通。"
    ]
  },
  {
    "id": "get-carcassi-op60-15",
    "slug": "carcassi-op60-no15-guitar",
    "instrument": "guitar",
    "titleZh": "卡尔卡西练习曲 Op. 60 No. 15（C 大调）",
    "titleEn": "Carcassi Etude Op. 60 No. 15 in C Major",
    "composer": "马泰奥·卡尔卡西 Matteo Carcassi",
    "category": "etude",
    "difficulty": 5,
    "difficultyLabel": "5 级",
    "bpm": 84,
    "tempoMarking": "Allegro moderato",
    "timeSignature": {
      "numerator": 4,
      "denominator": 4
    },
    "keySignature": {
      "tonic": "C",
      "mode": "major",
      "sharps": 0,
      "labelZh": "C 大调",
      "labelEn": "C Major"
    },
    "totalBeats": 166,
    "noteCount": 645,
    "description": "经典的双声部流动琶音练习，六百余音符以紧密交织的波浪式音型锤炼右手跨弦耐力。",
    "techniqueFocus": [
      "六百余音琶音耐力",
      "拇指低音与高音交错",
      "C 大调远关系转调"
    ],
    "accentColor": "#d97706",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-carcassi-op60-15.json",
    "maxPolyphony": 4,
    "chordCount": 4,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 84,
    "names": {
      "popular": [
        "卡尔卡西练习曲 Op. 60 No. 15",
        "Carcassi Etude Op. 60 No. 15 in C Major"
      ],
      "officialZh": "卡尔卡西练习曲 Op. 60 No. 15（C 大调）",
      "officialEn": "Carcassi Etude Op. 60 No. 15 in C Major",
      "original": "Carcassi Etude Op. 60 No. 15 in C Major",
      "originalLang": "English",
      "catalogOpus": "Op. 60 No. 15"
    },
    "year": "1851",
    "eraOrStyle": "浪漫早期古典吉他练习曲 · Early Romantic Guitar Etude",
    "detailedIntro": "第十五首是 Op. 60 中极具训练价值的 C 大调耐力琶音名曲。全曲逾六百个音符以起伏不绝的十六分感分解音型奔涌向前，穿插丰富的调性色彩游移与饱满四声部终止和弦，能让右手手指获得全面而均衡的敏捷锻炼。",
    "practiceTips": [
      "为连续不断的三十二分感或十六分音型建立轻盈的每拍重心，避免整小节平铺直叙造成手腕疲劳。",
      "留意转调乐句中临时升降号指位的预读，提前调整左手掌面朝向减少跨度压力。",
      "每天先以三分之二速度流畅弹完一遍作为热身，再逐步提升至富有活力的中庸快板。"
    ]
  },
  {
    "id": "get-carcassi-op60-16",
    "slug": "carcassi-op60-no16-guitar",
    "instrument": "guitar",
    "titleZh": "卡尔卡西练习曲 Op. 60 No. 16（F 大调）",
    "titleEn": "Carcassi Etude Op. 60 No. 16 in F Major",
    "composer": "马泰奥·卡尔卡西 Matteo Carcassi",
    "category": "etude",
    "difficulty": 5,
    "difficultyLabel": "5 级",
    "bpm": 84,
    "tempoMarking": "Andante",
    "timeSignature": {
      "numerator": 4,
      "denominator": 4
    },
    "keySignature": {
      "tonic": "F",
      "mode": "major",
      "sharps": -1,
      "labelZh": "F 大调 (1♭)",
      "labelEn": "F Major (1♭)"
    },
    "totalBeats": 83,
    "noteCount": 280,
    "description": "温柔深情的 F 大调横按与双声部歌唱练习，逾百处双音三度/六度把吉他塑造成室内乐二重奏。",
    "techniqueFocus": [
      "F 大调小横按与大横按",
      "连续双音歌唱平衡",
      "低音线条平稳延续"
    ],
    "accentColor": "#0d9488",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-carcassi-op60-16.json",
    "maxPolyphony": 3,
    "chordCount": 114,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 81,
    "names": {
      "popular": [
        "卡尔卡西练习曲 Op. 60 No. 16",
        "Carcassi Etude Op. 60 No. 16 in F Major"
      ],
      "officialZh": "卡尔卡西练习曲 Op. 60 No. 16（F 大调）",
      "officialEn": "Carcassi Etude Op. 60 No. 16 in F Major",
      "original": "Carcassi Etude Op. 60 No. 16 in F Major",
      "originalLang": "English",
      "catalogOpus": "Op. 60 No. 16"
    },
    "year": "1851",
    "eraOrStyle": "浪漫早期古典吉他练习曲 · Early Romantic Guitar Etude",
    "detailedIntro": "第十六首转入温暖少见的 F 大调，几乎从头至尾以双声部和声歌唱的方式行进（超过一百一十处双音落点）。乐曲大量涉及第一把位横按与降 B 音指型，是攻克 F 大调大横按耐力与双音圆润连奏的绝佳台阶。",
    "practiceTips": [
      "大横按时用食指外侧略微贴近品丝发力，借助手臂自然下垂重量而非大拇指死捏琴颈。",
      "上下两声部尽量做到“谁动谁明显”，让旋律音温暖饱满，长持续音安稳绵长。",
      "遇到连续横按乐段，在换把间隙学会瞬间释放食指压力半拍，让左手迅速恢复弹性。"
    ]
  },
  {
    "id": "get-carcassi-op60-17",
    "slug": "carcassi-op60-no17-guitar",
    "instrument": "guitar",
    "titleZh": "卡尔卡西练习曲 Op. 60 No. 17（a 小调）",
    "titleEn": "Carcassi Etude Op. 60 No. 17 in A Minor",
    "composer": "马泰奥·卡尔卡西 Matteo Carcassi",
    "category": "etude",
    "difficulty": 5,
    "difficultyLabel": "5 级",
    "bpm": 84,
    "tempoMarking": "Moderato",
    "timeSignature": {
      "numerator": 2,
      "denominator": 4
    },
    "keySignature": {
      "tonic": "A",
      "mode": "minor",
      "sharps": 0,
      "labelZh": "a 小调",
      "labelEn": "A Minor"
    },
    "totalBeats": 90,
    "noteCount": 368,
    "description": "沉稳富有韵律的 a 小调分解与双音综合练习，兼顾低音节奏推进与中高音和声色彩。",
    "techniqueFocus": [
      "低音与内声部层次",
      "跨弦大音程精准度",
      "四声部收束平衡"
    ],
    "accentColor": "#b45309",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-carcassi-op60-17.json",
    "maxPolyphony": 4,
    "chordCount": 24,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 79,
    "names": {
      "popular": [
        "卡尔卡西练习曲 Op. 60 No. 17",
        "Carcassi Etude Op. 60 No. 17 in A Minor"
      ],
      "officialZh": "卡尔卡西练习曲 Op. 60 No. 17（a 小调）",
      "officialEn": "Carcassi Etude Op. 60 No. 17 in A Minor",
      "original": "Carcassi Etude Op. 60 No. 17 in A Minor",
      "originalLang": "English",
      "catalogOpus": "Op. 60 No. 17"
    },
    "year": "1851",
    "eraOrStyle": "浪漫早期古典吉他练习曲 · Early Romantic Guitar Etude",
    "detailedIntro": "第十七首回到熟悉的 a 小调 2/4 拍，将稳健的低音行进与灵巧的分解和弦、四声部柱式和弦自然糅合。丰富的换把与小横按交替出现，让演奏者在中等速度下打磨极高标准的声部清晰度与节奏控制力。",
    "practiceTips": [
      "确保每小节开头的低音根音饱含共鸣，与随后轻巧的中高音应答形成清晰层次。",
      "遇到宽跨度分解音程时保持右手稳定贴近弦面，用指关节灵活伸展而不是拽动肩膀。",
      "将反复出现的小节按和声功能归类记忆，能大幅提升背谱效率与舞台安全感。"
    ]
  },
  {
    "id": "get-carcassi-op60-18",
    "slug": "carcassi-op60-no18-guitar",
    "instrument": "guitar",
    "titleZh": "卡尔卡西练习曲 Op. 60 No. 18（A 大调）",
    "titleEn": "Carcassi Etude Op. 60 No. 18 in A Major",
    "composer": "马泰奥·卡尔卡西 Matteo Carcassi",
    "category": "etude",
    "difficulty": 5,
    "difficultyLabel": "5 级",
    "bpm": 132,
    "tempoMarking": "Allegretto",
    "timeSignature": {
      "numerator": 6,
      "denominator": 8
    },
    "keySignature": {
      "tonic": "A",
      "mode": "major",
      "sharps": 3,
      "labelZh": "A 大调 (3♯)",
      "labelEn": "A Major (3♯)"
    },
    "totalBeats": 131,
    "noteCount": 283,
    "description": "摇曳生姿的 6/8 拍 A 大调舞曲练习，以连贯的复拍子双音与分解织体描绘田园风情。",
    "techniqueFocus": [
      "6/8 拍摇摆律动",
      "平行三度与六度衔接",
      "换把干净无杂音"
    ],
    "accentColor": "#059669",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-carcassi-op60-18.json",
    "maxPolyphony": 4,
    "chordCount": 36,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 78,
    "names": {
      "popular": [
        "卡尔卡西练习曲 Op. 60 No. 18",
        "Carcassi Etude Op. 60 No. 18 in A Major"
      ],
      "officialZh": "卡尔卡西练习曲 Op. 60 No. 18（A 大调）",
      "officialEn": "Carcassi Etude Op. 60 No. 18 in A Major",
      "original": "Carcassi Etude Op. 60 No. 18 in A Major",
      "originalLang": "English",
      "catalogOpus": "Op. 60 No. 18"
    },
    "year": "1851",
    "eraOrStyle": "浪漫早期古典吉他练习曲 · Early Romantic Guitar Etude",
    "detailedIntro": "第十八首以明朗欢快的 6/8 拍船歌式律动展开，A 大调清新的空弦低音托起灵巧的复拍子旋律与近四十处多音和弦。乐句呼吸优雅流畅，特别适合练习复拍子中的双拍大韵律感与连贯的双音换把。",
    "practiceTips": [
      "不要把 6/8 拍生硬拆成六个平均重音，而要以“1、4”两个主拍为单位带出轻松的摇摆感。",
      "利用 A 大调空弦低音 A、E 的自然延音来掩护高把位左手换指，营造不断气的连奏错觉。",
      "在和弦与单音旋律切换间注意控制指甲角度，维持统一明亮的甜美音色。"
    ]
  },
  {
    "id": "get-carcassi-op60-19",
    "slug": "carcassi-op60-no19-guitar",
    "instrument": "guitar",
    "titleZh": "卡尔卡西练习曲 Op. 60 No. 19（e 小调）",
    "titleEn": "Carcassi Etude Op. 60 No. 19 in E Minor",
    "composer": "马泰奥·卡尔卡西 Matteo Carcassi",
    "category": "etude",
    "difficulty": 6,
    "difficultyLabel": "6 级",
    "bpm": 96,
    "tempoMarking": "Allegretto moderato",
    "timeSignature": {
      "numerator": 3,
      "denominator": 4
    },
    "keySignature": {
      "tonic": "E",
      "mode": "minor",
      "sharps": 1,
      "labelZh": "e 小调 (1♯)",
      "labelEn": "E Minor (1♯)"
    },
    "totalBeats": 107,
    "noteCount": 455,
    "description": "经典 e 小调高音歌唱琶音练习，借由绵密流畅的三拍子织体凸显深沉浪漫的吉他抒情性。",
    "techniqueFocus": [
      "三拍子旋律突出",
      "e 小调把位与横按",
      "连续右手琶音呼吸"
    ],
    "accentColor": "#6d28d9",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-carcassi-op60-19.json",
    "maxPolyphony": 4,
    "chordCount": 36,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 86,
    "names": {
      "popular": [
        "卡尔卡西练习曲 Op. 60 No. 19",
        "Carcassi Etude Op. 60 No. 19 in E Minor"
      ],
      "officialZh": "卡尔卡西练习曲 Op. 60 No. 19（e 小调）",
      "officialEn": "Carcassi Etude Op. 60 No. 19 in E Minor",
      "original": "Carcassi Etude Op. 60 No. 19 in E Minor",
      "originalLang": "English",
      "catalogOpus": "Op. 60 No. 19"
    },
    "year": "1851",
    "eraOrStyle": "浪漫早期古典吉他练习曲 · Early Romantic Guitar Etude",
    "detailedIntro": "第十九首堪称卡尔卡西 Op. 60 中最具诗意的作品之一。深沉优美的 e 小调 3/4 拍旋律在吉他共鸣最饱满的音域展开，高音与低音呼应紧密，内声部则以不息的分解音型轻柔托底，极富浪漫派小夜曲风韵。",
    "practiceTips": [
      "把第一拍低音与旋律高音做成温暖的对话，让中音内声部安静隐入背景。",
      "遇三拍子反复出现的过渡低音，仔细控制右手拇指触弦位置，靠近指板处能带来如丝绒般的柔和光泽。",
      "借助微小的自然弹性速度（rubato）在乐句高点轻轻停留，展现 e 小调深邃的内省情感。"
    ]
  },
  {
    "id": "get-carcassi-op60-20",
    "slug": "carcassi-op60-no20-guitar",
    "instrument": "guitar",
    "titleZh": "卡尔卡西练习曲 Op. 60 No. 20（A 大调）",
    "titleEn": "Carcassi Etude Op. 60 No. 20 in A Major",
    "composer": "马泰奥·卡尔卡西 Matteo Carcassi",
    "category": "etude",
    "difficulty": 6,
    "difficultyLabel": "6 级",
    "bpm": 138,
    "tempoMarking": "Allegretto brillante",
    "timeSignature": {
      "numerator": 12,
      "denominator": 8
    },
    "keySignature": {
      "tonic": "A",
      "mode": "major",
      "sharps": 3,
      "labelZh": "A 大调 (3♯)",
      "labelEn": "A Major (3♯)"
    },
    "totalBeats": 189.5,
    "noteCount": 376,
    "description": "光彩夺目的 12/8 拍 A 大调炫技琶音练习，连续跨弦飞驰直达高把位 A5。",
    "techniqueFocus": [
      "12/8 拍高速分解琶音",
      "高把位精准换把",
      "明亮辉煌的颗粒音色"
    ],
    "accentColor": "#047857",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-carcassi-op60-20.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 82,
    "names": {
      "popular": [
        "卡尔卡西练习曲 Op. 60 No. 20",
        "Carcassi Etude Op. 60 No. 20 in A Major"
      ],
      "officialZh": "卡尔卡西练习曲 Op. 60 No. 20（A 大调）",
      "officialEn": "Carcassi Etude Op. 60 No. 20 in A Major",
      "original": "Carcassi Etude Op. 60 No. 20 in A Major",
      "originalLang": "English",
      "catalogOpus": "Op. 60 No. 20"
    },
    "year": "1851",
    "eraOrStyle": "浪漫早期古典吉他练习曲 · Early Romantic Guitar Etude",
    "detailedIntro": "第二十首《辉煌的小快板》在宽广奔放的 12/8 拍中掀起璀璨的 A 大调琶音风暴。音域纵跨 E2 至高把位 A5，高速分解和弦在全指板上大开大合，既是对右手连续四指敏捷度的考验，也是展现吉他辉煌音响的音乐会小品。",
    "practiceTips": [
      "先按每拍三个音的节奏重心分解练熟，找到手指在琴弦上轻盈滑动的惯性。",
      "高把位攀升时左手拇指适时滑向琴颈下方边缘，为小指伸展到高品位腾出空间。",
      "在提速前反复检查每组和声变化的第一个低音，保证整曲辉煌而不凌乱。"
    ]
  },
  {
    "id": "get-carcassi-op60-21",
    "slug": "carcassi-op60-no21-guitar",
    "instrument": "guitar",
    "titleZh": "卡尔卡西练习曲 Op. 60 No. 21（A 大调）",
    "titleEn": "Carcassi Etude Op. 60 No. 21 in A Major",
    "composer": "马泰奥·卡尔卡西 Matteo Carcassi",
    "category": "etude",
    "difficulty": 6,
    "difficultyLabel": "6 级",
    "bpm": 76,
    "tempoMarking": "Andantino",
    "timeSignature": {
      "numerator": 2,
      "denominator": 4
    },
    "keySignature": {
      "tonic": "A",
      "mode": "major",
      "sharps": 3,
      "labelZh": "A 大调 (3♯)",
      "labelEn": "A Major (3♯)"
    },
    "totalBeats": 139,
    "noteCount": 671,
    "description": "精致典雅的 A 大调装饰音小行板，逾百处三声部以上和弦与细腻倚音交相辉映。",
    "techniqueFocus": [
      "三至四声部伴奏平衡",
      "精致倚音与圆滑音",
      "细腻歌唱的分句控制"
    ],
    "accentColor": "#059669",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-carcassi-op60-21.json",
    "maxPolyphony": 4,
    "chordCount": 148,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 80,
    "names": {
      "popular": [
        "卡尔卡西练习曲 Op. 60 No. 21",
        "Carcassi Etude Op. 60 No. 21 in A Major"
      ],
      "officialZh": "卡尔卡西练习曲 Op. 60 No. 21（A 大调）",
      "officialEn": "Carcassi Etude Op. 60 No. 21 in A Major",
      "original": "Carcassi Etude Op. 60 No. 21 in A Major",
      "originalLang": "English",
      "catalogOpus": "Op. 60 No. 21"
    },
    "year": "1851",
    "eraOrStyle": "浪漫早期古典吉他练习曲 · Early Romantic Guitar Etude",
    "detailedIntro": "第二十一首《小行板》呈现出一派温润细腻的室内乐气息。A 大调 2/4 拍织体中保留了一百四十余处饱满和弦落点（含百余处三声部及以上结构），高频穿插的装饰音与短促圆滑音让每一句旋律都闪烁着古典优雅的光泽。",
    "practiceTips": [
      "将装饰倚音处理得轻盈贴拍，落入主音时立即柔和释放，切忌因装饰音抢拍拖慢伴奏。",
      "面对密集的三、四声部和弦伴奏，右手保持指尖整齐贴合，避免拨出参差不齐的杂响。",
      "细听中段转调处色彩明暗的变化，适当微调触弦位置增添音色层次。"
    ]
  },
  {
    "id": "get-carcassi-op60-22",
    "slug": "carcassi-op60-no22-guitar",
    "instrument": "guitar",
    "titleZh": "卡尔卡西练习曲 Op. 60 No. 22（C 大调）",
    "titleEn": "Carcassi Etude Op. 60 No. 22 in C Major",
    "composer": "马泰奥·卡尔卡西 Matteo Carcassi",
    "category": "etude",
    "difficulty": 6,
    "difficultyLabel": "6 级",
    "bpm": 84,
    "tempoMarking": "Allegretto",
    "timeSignature": {
      "numerator": 6,
      "denominator": 8
    },
    "keySignature": {
      "tonic": "C",
      "mode": "major",
      "sharps": 0,
      "labelZh": "C 大调",
      "labelEn": "C Major"
    },
    "totalBeats": 102.25,
    "noteCount": 409,
    "description": "轻盈迅捷的 6/8 拍 C 大调快速连音练习，着重训练高把位半音过渡与左手柔韧度。",
    "techniqueFocus": [
      "6/8 拍快速级进跑动",
      "高把位半音化衔接",
      "右手轻盈指法切换"
    ],
    "accentColor": "#d97706",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-carcassi-op60-22.json",
    "maxPolyphony": 2,
    "chordCount": 2,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 79,
    "names": {
      "popular": [
        "卡尔卡西练习曲 Op. 60 No. 22",
        "Carcassi Etude Op. 60 No. 22 in C Major"
      ],
      "officialZh": "卡尔卡西练习曲 Op. 60 No. 22（C 大调）",
      "officialEn": "Carcassi Etude Op. 60 No. 22 in C Major",
      "original": "Carcassi Etude Op. 60 No. 22 in C Major",
      "originalLang": "English",
      "catalogOpus": "Op. 60 No. 22"
    },
    "year": "1851",
    "eraOrStyle": "浪漫早期古典吉他练习曲 · Early Romantic Guitar Etude",
    "detailedIntro": "第二十二首以清爽灵巧的 C 大调 6/8 拍构筑快速流畅的装饰音型。四百余个音符在轻柔稳健的节奏脉冲里穿行于各把位之间，对左手小指的灵活度、圆滑音清晰度及跨弦转换的平滑感是一次全面检验。",
    "practiceTips": [
      "确保每组六个八分/十六分音符里强弱分明，让乐句始终保持前进的波浪弹性。",
      "遇到高把位半音级进时尽量让前一手指保留轻触弦面，减少多余的抬指高度。",
      "先用稍慢的均匀分音练习音准与干净度，再逐步融入 6/8 拍轻快的呼吸感。"
    ]
  },
  {
    "id": "get-carcassi-op60-23",
    "slug": "carcassi-op60-no23-guitar",
    "instrument": "guitar",
    "titleZh": "卡尔卡西练习曲 Op. 60 No. 23（A 大调）",
    "titleEn": "Carcassi Etude Op. 60 No. 23 in A Major",
    "composer": "马泰奥·卡尔卡西 Matteo Carcassi",
    "category": "etude",
    "difficulty": 7,
    "difficultyLabel": "7 级",
    "bpm": 108,
    "tempoMarking": "Allegro",
    "timeSignature": {
      "numerator": 12,
      "denominator": 8
    },
    "keySignature": {
      "tonic": "A",
      "mode": "major",
      "sharps": 3,
      "labelZh": "A 大调 (3♯)",
      "labelEn": "A Major (3♯)"
    },
    "totalBeats": 180,
    "noteCount": 405,
    "description": "气势昂扬的 12/8 拍 A 大调快速双音与琶音练习，检验大跨度滑音与右手爆发控制。",
    "techniqueFocus": [
      "12/8 拍飞跃式双音",
      "双手同步爆发与放松",
      "高音弦辉煌亮度"
    ],
    "accentColor": "#047857",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-carcassi-op60-23.json",
    "maxPolyphony": 2,
    "chordCount": 50,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 83,
    "names": {
      "popular": [
        "卡尔卡西练习曲 Op. 60 No. 23",
        "Carcassi Etude Op. 60 No. 23 in A Major"
      ],
      "officialZh": "卡尔卡西练习曲 Op. 60 No. 23（A 大调）",
      "officialEn": "Carcassi Etude Op. 60 No. 23 in A Major",
      "original": "Carcassi Etude Op. 60 No. 23 in A Major",
      "originalLang": "English",
      "catalogOpus": "Op. 60 No. 23"
    },
    "year": "1851",
    "eraOrStyle": "浪漫早期古典吉他练习曲 · Early Romantic Guitar Etude",
    "detailedIntro": "第二十三首是 Op. 60 终段极具活力的 A 大调快板，在宽广奔放的 12/8 拍中密集运用双音呼应与跨把位分解音型（约五十处同步双音）。音乐充满推进力与舞台光彩，是进入高级演奏曲目前极佳的综合热身。",
    "practiceTips": [
      "面对跨度较大的把位跃进，先训练视线领先手指半拍落向目标品丝，提升切换命中率。",
      "右手拨奏双音时避免过分绷紧手腕，借助指根的自然爆发力带出清脆明亮的颗粒感。",
      "在强音和弦之后立刻顺势放松肩颈，避免高速行进中积攒疲劳。"
    ]
  },
  {
    "id": "get-carcassi-op60-24",
    "slug": "carcassi-op60-no24-guitar",
    "instrument": "guitar",
    "titleZh": "卡尔卡西练习曲 Op. 60 No. 24（E 大调）",
    "titleEn": "Carcassi Etude Op. 60 No. 24 in E Major",
    "composer": "马泰奥·卡尔卡西 Matteo Carcassi",
    "category": "etude",
    "difficulty": 7,
    "difficultyLabel": "7 级",
    "bpm": 84,
    "tempoMarking": "Andantino con espressione",
    "timeSignature": {
      "numerator": 6,
      "denominator": 8
    },
    "keySignature": {
      "tonic": "E",
      "mode": "major",
      "sharps": 4,
      "labelZh": "E 大调 (4♯)",
      "labelEn": "E Major (4♯)"
    },
    "totalBeats": 125.5,
    "noteCount": 677,
    "description": "深情宽广的 E 大调富有表情小行板，融合逾百处饱满三至四声部和弦与优雅的浪漫派歌唱线条。",
    "techniqueFocus": [
      "四声部浓郁和声层次",
      "E 大调高把位横按",
      "细腻揉弦与歌唱弹性"
    ],
    "accentColor": "#7c3aed",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-carcassi-op60-24.json",
    "maxPolyphony": 4,
    "chordCount": 104,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 85,
    "names": {
      "popular": [
        "卡尔卡西练习曲 Op. 60 No. 24",
        "Carcassi Etude Op. 60 No. 24 in E Major"
      ],
      "officialZh": "卡尔卡西练习曲 Op. 60 No. 24（E 大调）",
      "officialEn": "Carcassi Etude Op. 60 No. 24 in E Major",
      "original": "Carcassi Etude Op. 60 No. 24 in E Major",
      "originalLang": "English",
      "catalogOpus": "Op. 60 No. 24"
    },
    "year": "1851",
    "eraOrStyle": "浪漫早期古典吉他练习曲 · Early Romantic Guitar Etude",
    "detailedIntro": "第二十四首《富有表情的小行板》宛如一首精致的浪漫派无词歌，在 E 大调 6/8 拍里铺陈出逾百处和弦落点（含六十六处饱满四声部和声）。宽广的音域、深沉的低音共鸣与高音优雅的半音下行交织，是 Op. 60 音乐表现力的巅峰之一。",
    "practiceTips": [
      "把顶层高音旋律当成小提琴或男高音长线来歌唱，必要时在长音上轻施自然的横向揉弦。",
      "四声部和弦密集处提前规划好横按与换把路线，保持低音弦充沛温暖的余振。",
      "适度放慢中段转调乐句的呼吸节奏，让每一次属和声解决都显得水到渠成。"
    ]
  },
  {
    "id": "get-carcassi-op60-25",
    "slug": "carcassi-op60-no25-guitar",
    "instrument": "guitar",
    "titleZh": "卡尔卡西练习曲 Op. 60 No. 25（A 大调）",
    "titleEn": "Carcassi Etude Op. 60 No. 25 in A Major",
    "composer": "马泰奥·卡尔卡西 Matteo Carcassi",
    "category": "etude",
    "difficulty": 7,
    "difficultyLabel": "7 级",
    "bpm": 98,
    "tempoMarking": "Allegretto brillante",
    "timeSignature": {
      "numerator": 4,
      "denominator": 4
    },
    "keySignature": {
      "tonic": "A",
      "mode": "major",
      "sharps": 3,
      "labelZh": "A 大调 (3♯)",
      "labelEn": "A Major (3♯)"
    },
    "totalBeats": 218,
    "noteCount": 860,
    "description": "全集终曲炫技压轴之作，八百六十余音符横跨 E2–A5 串联快速分解、音阶飞驰与辉煌和弦。",
    "techniqueFocus": [
      "全指板纵横炫技琶音",
      "高速音阶与和弦切换",
      "终曲音乐会气魄与耐力"
    ],
    "accentColor": "#047857",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-carcassi-op60-25.json",
    "maxPolyphony": 4,
    "chordCount": 29,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 90,
    "names": {
      "popular": [
        "卡尔卡西练习曲 Op. 60 No. 25",
        "Carcassi Etude Op. 60 No. 25 in A Major"
      ],
      "officialZh": "卡尔卡西练习曲 Op. 60 No. 25（A 大调）",
      "officialEn": "Carcassi Etude Op. 60 No. 25 in A Major",
      "original": "Carcassi Etude Op. 60 No. 25 in A Major",
      "originalLang": "English",
      "catalogOpus": "Op. 60 No. 25"
    },
    "year": "1851",
    "eraOrStyle": "浪漫早期古典吉他练习曲 · Early Romantic Guitar Etude",
    "detailedIntro": "作为《25 首旋律与渐进练习曲》的收官杰作，第二十五首《辉煌的小快板》气势宏大，全曲逾八百六十个音符横跨三个多八度直至高把位 A5。它将前二十四首的琶音、圆滑音、高把位换把与多声部和弦悉数融会贯通，呈现出耀眼的音乐会终曲风范。",
    "practiceTips": [
      "把全曲拆解为四个技术段落逐一慢练巩固，特别注意从第一把位直冲高把位 A5 的滑行路线。",
      "高速琶音段落保持右手腕轻盈平直，利用手指自然交替避免后半段因肌肉发紧拖慢速度。",
      "在辉煌的四声部终止和弦上留出充沛气口，以饱满的全身共鸣为整部 Op. 60 画上圆满句号。"
    ]
  },
  {
    "id": "get-sor-op6-01",
    "slug": "sor-op6-no1-guitar",
    "instrument": "guitar",
    "titleZh": "索尔练习曲 Op. 6 No. 1（D 大调）",
    "titleEn": "Sor Etude Op. 6 No. 1 in D Major",
    "composer": "费尔南多·索尔 Fernando Sor",
    "category": "etude",
    "difficulty": 5,
    "difficultyLabel": "5 级",
    "bpm": 84,
    "tempoMarking": "Allegro moderato",
    "timeSignature": {
      "numerator": 4,
      "denominator": 4
    },
    "keySignature": {
      "tonic": "D",
      "mode": "major",
      "sharps": 2,
      "labelZh": "D 大调 (2♯)",
      "labelEn": "D Major (2♯)"
    },
    "totalBeats": 174,
    "noteCount": 517,
    "description": "索尔 Op. 6 首曲，近两百处同步双音贯穿始终，锻炼细腻的三声部对位呼吸与平衡。",
    "techniqueFocus": [
      "连续同步双音控制",
      "三声部古典对位",
      "D 大调共鸣与换把"
    ],
    "accentColor": "#2563eb",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-sor-op6-01.json",
    "maxPolyphony": 2,
    "chordCount": 172,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 83,
    "names": {
      "popular": [
        "索尔练习曲 Op. 6 No. 1",
        "Sor Etude Op. 6 No. 1 in D Major"
      ],
      "officialZh": "索尔练习曲 Op. 6 No. 1（D 大调）",
      "officialEn": "Sor Etude Op. 6 No. 1 in D Major",
      "original": "Sor Etude Op. 6 No. 1 in D Major",
      "originalLang": "English",
      "catalogOpus": "Op. 6 No. 1"
    },
    "year": "1815",
    "eraOrStyle": "古典主义吉他练习曲 · Classical Guitar Etude",
    "detailedIntro": "费尔南多·索尔《12 首练习曲》Op. 6 开篇之作展现出纯粹的古典室内乐气质。五百余个音符里包含一百七十二处双音落点，旋律与伴奏在严格的对位框架中交织行进，教会吉他手在多声部纹理中像钢琴家一样均衡把控每条声线。",
    "practiceTips": [
      "用清晰的声部分析标出高音主线与低音根音走向，分别单独弹奏聆听后再合声叠加。",
      "右手同步拨奏双音时确保拇指与食/中指发力自然贴合，避免音头参差分裂。",
      "D 大调低音空弦 D 共振极强，适时用右手拇指轻触止音以保持和声清晰透明。"
    ]
  },
  {
    "id": "get-sor-op6-02",
    "slug": "sor-op6-no2-guitar",
    "instrument": "guitar",
    "titleZh": "索尔练习曲 Op. 6 No. 2（A 大调）",
    "titleEn": "Sor Etude Op. 6 No. 2 in A Major",
    "composer": "费尔南多·索尔 Fernando Sor",
    "category": "etude",
    "difficulty": 5,
    "difficultyLabel": "5 级",
    "bpm": 88,
    "tempoMarking": "Andante allegro",
    "timeSignature": {
      "numerator": 4,
      "denominator": 4
    },
    "keySignature": {
      "tonic": "A",
      "mode": "major",
      "sharps": 3,
      "labelZh": "A 大调 (3♯)",
      "labelEn": "A Major (3♯)"
    },
    "totalBeats": 64,
    "noteCount": 192,
    "description": "经典双音三度/六度和声练习，精炼紧凑的 A 大调乐句蕴藏着纯正维也纳古典韵律。",
    "techniqueFocus": [
      "三度与六度双音连奏",
      "左手换把指型精准",
      "经典古典主义分句"
    ],
    "accentColor": "#2563eb",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-sor-op6-02.json",
    "maxPolyphony": 2,
    "chordCount": 64,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 82,
    "names": {
      "popular": [
        "索尔练习曲 Op. 6 No. 2",
        "Sor Etude Op. 6 No. 2 in A Major"
      ],
      "officialZh": "索尔练习曲 Op. 6 No. 2（A 大调）",
      "officialEn": "Sor Etude Op. 6 No. 2 in A Major",
      "original": "Sor Etude Op. 6 No. 2 in A Major",
      "originalLang": "English",
      "catalogOpus": "Op. 6 No. 2"
    },
    "year": "1815",
    "eraOrStyle": "古典主义吉他练习曲 · Classical Guitar Etude",
    "detailedIntro": "索尔 Op. 6 第二首短小精悍，六十四处双音如珠玉般错落于明朗的 A 大调结构之中。每一对音程都承担着和声功能与歌唱起伏，是磨炼左手双音换把同步与右手温润发声的必练经典。",
    "practiceTips": [
      "平行三度与六度切换时保持两个手指间距预塑成形，尽量同时抬落减少音程错位。",
      "右手拨弦略靠音孔前缘，为 A 大调细腻的古典乐句注入明亮圆润的木质音色。",
      "把每个双音小乐句的强弱走向控制在精微幅度内，体现古典主义的节制与优雅。"
    ]
  },
  {
    "id": "get-sor-op6-03",
    "slug": "sor-op6-no3-guitar",
    "instrument": "guitar",
    "titleZh": "索尔练习曲 Op. 6 No. 3（E 大调）",
    "titleEn": "Sor Etude Op. 6 No. 3 in E Major",
    "composer": "费尔南多·索尔 Fernando Sor",
    "category": "etude",
    "difficulty": 6,
    "difficultyLabel": "6 级",
    "bpm": 76,
    "tempoMarking": "Andante",
    "timeSignature": {
      "numerator": 4,
      "denominator": 4
    },
    "keySignature": {
      "tonic": "E",
      "mode": "major",
      "sharps": 4,
      "labelZh": "E 大调 (4♯)",
      "labelEn": "E Major (4♯)"
    },
    "totalBeats": 160,
    "noteCount": 482,
    "description": "深沉庄重的 E 大调和声研究，近百处三至四声部厚重织体展现宛如弦乐四重奏般的丰沛层次。",
    "techniqueFocus": [
      "四声部弦乐织体控音",
      "E 大调把位与大横按",
      "长时值保留指耐力"
    ],
    "accentColor": "#1d4ed8",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-sor-op6-03.json",
    "maxPolyphony": 4,
    "chordCount": 93,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 81,
    "names": {
      "popular": [
        "索尔练习曲 Op. 6 No. 3",
        "Sor Etude Op. 6 No. 3 in E Major"
      ],
      "officialZh": "索尔练习曲 Op. 6 No. 3（E 大调）",
      "officialEn": "Sor Etude Op. 6 No. 3 in E Major",
      "original": "Sor Etude Op. 6 No. 3 in E Major",
      "originalLang": "English",
      "catalogOpus": "Op. 6 No. 3"
    },
    "year": "1815",
    "eraOrStyle": "古典主义吉他练习曲 · Classical Guitar Etude",
    "detailedIntro": "Op. 6 第三首进入温润丰满的 E 大调，全曲四百八十余音符包含六十七处三声部以上和声落点（最高四声部）。索尔在这里把六弦吉他当作微缩弦乐四重奏来写作，考验演奏者长线条保留指功力与丰富的声部配色能力。",
    "practiceTips": [
      "用不同音色区分四条声部：高音温润明亮，内声部轻柔柔和，低音厚实支撑。",
      "遇跨品位伸展和弦时确保肘部放松垂落，利用手指自然拱度避免碰哑相邻空弦。",
      "慢速检查每个延长音的实际时值是否完整，切勿为了提前换把而过早截断共鸣。"
    ]
  },
  {
    "id": "get-sor-op6-04",
    "slug": "sor-op6-no4-guitar",
    "instrument": "guitar",
    "titleZh": "索尔练习曲 Op. 6 No. 4（G 大调）",
    "titleEn": "Sor Etude Op. 6 No. 4 in G Major",
    "composer": "费尔南多·索尔 Fernando Sor",
    "category": "etude",
    "difficulty": 6,
    "difficultyLabel": "6 级",
    "bpm": 78,
    "tempoMarking": "Allegro moderato",
    "timeSignature": {
      "numerator": 3,
      "denominator": 4
    },
    "keySignature": {
      "tonic": "G",
      "mode": "major",
      "sharps": 1,
      "labelZh": "G 大调 (1♯)",
      "labelEn": "G Major (1♯)"
    },
    "totalBeats": 143,
    "noteCount": 437,
    "description": "织体异常饱满的 G 大调三拍子练习，全部八十四处和弦落点均达三至五声部！",
    "techniqueFocus": [
      "满三至五声部柱式和弦",
      "大横按快速流畅转换",
      "三拍子声部重力分配"
    ],
    "accentColor": "#1e40af",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-sor-op6-04.json",
    "maxPolyphony": 5,
    "chordCount": 84,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 80,
    "names": {
      "popular": [
        "索尔练习曲 Op. 6 No. 4",
        "Sor Etude Op. 6 No. 4 in G Major"
      ],
      "officialZh": "索尔练习曲 Op. 6 No. 4（G 大调）",
      "officialEn": "Sor Etude Op. 6 No. 4 in G Major",
      "original": "Sor Etude Op. 6 No. 4 in G Major",
      "originalLang": "English",
      "catalogOpus": "Op. 6 No. 4"
    },
    "year": "1815",
    "eraOrStyle": "古典主义吉他练习曲 · Classical Guitar Etude",
    "detailedIntro": "第四首在宽阔的 G 大调 3/4 拍中展示了索尔令人惊叹的和声密度——全曲八十四处和弦落点全部为三声部及以上，其中三十九处为四声部、五处达五声部！它在端庄的古典框架里锤炼演奏者饱满而毫不刺耳的抓弦发声技巧。",
    "practiceTips": [
      "弹奏密集三至五声部和弦时采取贴弦发力再自然勾起的方法，避免猛拽弦面导致爆裂杂音。",
      "合理利用共同手指做锚点完成把位切换，减少全手同时腾空的失准风险。",
      "保持三拍子第一拍自然沉稳，第二、三拍的柱式和弦略微轻盈托起，避免沉重呆板。"
    ]
  },
  {
    "id": "get-sor-op6-06",
    "slug": "sor-op6-no6-guitar",
    "instrument": "guitar",
    "titleZh": "索尔练习曲 Op. 6 No. 6（A 大调）",
    "titleEn": "Sor Etude Op. 6 No. 6 in A Major",
    "composer": "费尔南多·索尔 Fernando Sor",
    "category": "etude",
    "difficulty": 7,
    "difficultyLabel": "7 级",
    "bpm": 84,
    "tempoMarking": "Allegro",
    "timeSignature": {
      "numerator": 3,
      "denominator": 8
    },
    "keySignature": {
      "tonic": "A",
      "mode": "major",
      "sharps": 3,
      "labelZh": "A 大调 (3♯)",
      "labelEn": "A Major (3♯)"
    },
    "totalBeats": 207,
    "noteCount": 824,
    "description": "经典音乐会练习曲，逾八百音符与三百处双/多音和弦交织成轻快敏捷的三度与琶音风暴。",
    "techniqueFocus": [
      "三百余处快速双音切换",
      "右手耐力与颗粒感",
      "3/8 拍高速舞动线条"
    ],
    "accentColor": "#1d4ed8",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-sor-op6-06.json",
    "maxPolyphony": 4,
    "chordCount": 306,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 85,
    "names": {
      "popular": [
        "索尔练习曲 Op. 6 No. 6",
        "Sor Etude Op. 6 No. 6 in A Major"
      ],
      "officialZh": "索尔练习曲 Op. 6 No. 6（A 大调）",
      "officialEn": "Sor Etude Op. 6 No. 6 in A Major",
      "original": "Sor Etude Op. 6 No. 6 in A Major",
      "originalLang": "English",
      "catalogOpus": "Op. 6 No. 6"
    },
    "year": "1815",
    "eraOrStyle": "古典主义吉他练习曲 · Classical Guitar Etude",
    "detailedIntro": "Op. 6 第六首广受演奏家青睐（塞戈维亚二十首精选练习曲收录名作），全曲八百二十余音符竟含三百零六处双音及多音和弦落点（逾百处达三至四声部）。轻快急促的 3/8 拍结构把左右手双音敏捷度与右手持久耐力推至全新高度。",
    "practiceTips": [
      "先放慢到每八分音符一拍稳扎稳打，确保连续双音切转换指毫无磕绊。",
      "右手保持紧凑低飞，切勿在高速 3/8 拍反复中大幅甩动手指。",
      "分段强化高把位小横按与低音空弦衔接处的音准，保持明快干净的古典光泽。"
    ]
  },
  {
    "id": "get-sor-op6-08",
    "slug": "sor-op6-no8-guitar",
    "instrument": "guitar",
    "titleZh": "索尔练习曲 Op. 6 No. 8（C 大调）",
    "titleEn": "Sor Etude Op. 6 No. 8 in C Major",
    "composer": "费尔南多·索尔 Fernando Sor",
    "category": "etude",
    "difficulty": 5,
    "difficultyLabel": "5 级",
    "bpm": 84,
    "tempoMarking": "Andantino",
    "timeSignature": {
      "numerator": 3,
      "denominator": 4
    },
    "keySignature": {
      "tonic": "C",
      "mode": "major",
      "sharps": 0,
      "labelZh": "C 大调",
      "labelEn": "C Major"
    },
    "totalBeats": 117,
    "noteCount": 295,
    "description": "经典塞戈维亚精选练习曲，恬淡温润的 C 大调三拍子织体以细腻的三声部平衡打动人心。",
    "techniqueFocus": [
      "三声部柔和声线分离",
      "C 大调精致延音控制",
      "温润圆滑的古典呼吸"
    ],
    "accentColor": "#2563eb",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-sor-op6-08.json",
    "maxPolyphony": 3,
    "chordCount": 93,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 84,
    "names": {
      "popular": [
        "索尔练习曲 Op. 6 No. 8",
        "Sor Etude Op. 6 No. 8 in C Major"
      ],
      "officialZh": "索尔练习曲 Op. 6 No. 8（C 大调）",
      "officialEn": "Sor Etude Op. 6 No. 8 in C Major",
      "original": "Sor Etude Op. 6 No. 8 in C Major",
      "originalLang": "English",
      "catalogOpus": "Op. 6 No. 8"
    },
    "year": "1815",
    "eraOrStyle": "古典主义吉他练习曲 · Classical Guitar Etude",
    "detailedIntro": "被安德烈斯·塞戈维亚选入经典教学曲集的 Op. 6 第八首，看似平和朴素，实则对音色美学与声部纯净要求极高。近百处双音与三声部和弦在 3/4 拍 C 大调里徐徐流淌，如同一首精致安静的古典弦乐三重奏。",
    "practiceTips": [
      "仔细聆听内声部的延续时值，不要让高音旋律掩盖掉中间温和的和声衬底。",
      "左手转换时尽量保留未变动指头按住琴弦，使各声部听起来真正像三位乐手共同呼吸。",
      "保持平和舒展的触弦力度，在终止乐句做细微渐弱收束。"
    ]
  },
  {
    "id": "get-sor-op6-11",
    "slug": "sor-op6-no11-guitar",
    "instrument": "guitar",
    "titleZh": "索尔练习曲 Op. 6 No. 11（e 小调）",
    "titleEn": "Sor Etude Op. 6 No. 11 in E Minor",
    "composer": "费尔南多·索尔 Fernando Sor",
    "category": "etude",
    "difficulty": 7,
    "difficultyLabel": "7 级",
    "bpm": 88,
    "tempoMarking": "Allegro moderato",
    "timeSignature": {
      "numerator": 4,
      "denominator": 4
    },
    "keySignature": {
      "tonic": "E",
      "mode": "minor",
      "sharps": 1,
      "labelZh": "e 小调 (1♯)",
      "labelEn": "E Minor (1♯)"
    },
    "totalBeats": 346,
    "noteCount": 1066,
    "description": "索尔最富戏剧张力的杰作之一，逾千音符如暴雨般在 e 小调中奔涌，低音旋律贯穿澎湃琶音。",
    "techniqueFocus": [
      "千音级高速琶音耐力",
      "拇指雄浑低音旋律",
      "e 小调强烈戏剧对比"
    ],
    "accentColor": "#4f46e5",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-sor-op6-11.json",
    "maxPolyphony": 3,
    "chordCount": 48,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 89,
    "names": {
      "popular": [
        "索尔练习曲 Op. 6 No. 11",
        "Sor Etude Op. 6 No. 11 in E Minor"
      ],
      "officialZh": "索尔练习曲 Op. 6 No. 11（e 小调）",
      "officialEn": "Sor Etude Op. 6 No. 11 in E Minor",
      "original": "Sor Etude Op. 6 No. 11 in E Minor",
      "originalLang": "English",
      "catalogOpus": "Op. 6 No. 11"
    },
    "year": "1815",
    "eraOrStyle": "古典主义吉他练习曲 · Classical Guitar Etude",
    "detailedIntro": "被后世誉为“索尔最伟大的练习曲”之一，Op. 6 第十一首（塞戈维亚精选第 17 首）以超过一千零六十个音符构筑出宏伟的 e 小调音画。深沉雄浑的拇指低音与高音处疾驰不断的波浪琶音激烈交锋，兼具巴赫式的严谨与浪漫派的澎湃激情。",
    "practiceTips": [
      "务必先把低音与高音隐含的主干和声练熟，让整曲听起来有清晰的建筑骨架而非一片散音。",
      "右手拇指在 E、A、D 弦间行走时略带靠弦感，稳稳撑起 e 小调深邃的悲壮情绪。",
      "高潮乐段注意适时放开左手大横按压力，避免在一千多音符的后半程失去爆发力。"
    ]
  },
  {
    "id": "get-sor-op6-12",
    "slug": "sor-op6-no12-guitar",
    "instrument": "guitar",
    "titleZh": "索尔练习曲 Op. 6 No. 12（A 大调）",
    "titleEn": "Sor Etude Op. 6 No. 12 in A Major",
    "composer": "费尔南多·索尔 Fernando Sor",
    "category": "etude",
    "difficulty": 7,
    "difficultyLabel": "7 级",
    "bpm": 84,
    "tempoMarking": "Andante",
    "timeSignature": {
      "numerator": 4,
      "denominator": 4
    },
    "keySignature": {
      "tonic": "A",
      "mode": "major",
      "sharps": 3,
      "labelZh": "A 大调 (3♯)",
      "labelEn": "A Major (3♯)"
    },
    "totalBeats": 252,
    "noteCount": 916,
    "description": "宏阔端庄的 Op. 6 终曲，逾九百音符与近三百处多音和弦织就如交响序曲般的丰沛音响。",
    "techniqueFocus": [
      "近三百处多音和弦掌控",
      "宽广呼吸与声部平衡",
      "高把位和弦音准"
    ],
    "accentColor": "#1e40af",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-sor-op6-12.json",
    "maxPolyphony": 4,
    "chordCount": 297,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 84,
    "names": {
      "popular": [
        "索尔练习曲 Op. 6 No. 12",
        "Sor Etude Op. 6 No. 12 in A Major"
      ],
      "officialZh": "索尔练习曲 Op. 6 No. 12（A 大调）",
      "officialEn": "Sor Etude Op. 6 No. 12 in A Major",
      "original": "Sor Etude Op. 6 No. 12 in A Major",
      "originalLang": "English",
      "catalogOpus": "Op. 6 No. 12"
    },
    "year": "1815",
    "eraOrStyle": "古典主义吉他练习曲 · Classical Guitar Etude",
    "detailedIntro": "索尔 Op. 6 第十二首以宏大端庄的 A 大调行板为全套曲集收尾。九百一十余个音符里密布二百九十七处双至四声部和弦落点（逾百处达三声部及以上），从明亮开放把位一路铺展到高把位浓厚和声，展现古典吉他无与伦比的交响潜质。",
    "practiceTips": [
      "区分弱拍的轻柔内声部脉冲与强拍的宽广和声重音，避免厚重织体陷入单调。",
      "遇跨把位四声部和弦转换时提前抬离无关手指，确保干净切换不带弦啸杂音。",
      "把全曲当作一首抒情变奏幻想曲去演奏，用丰富的音色冷暖展现 A 大调的辉煌层次。"
    ]
  },
  {
    "id": "get-sor-op35-13",
    "slug": "sor-op35-no13-guitar",
    "instrument": "guitar",
    "titleZh": "索尔练习曲 Op. 35 No. 13（C 大调）",
    "titleEn": "Sor Etude Op. 35 No. 13 in C Major",
    "composer": "费尔南多·索尔 Fernando Sor",
    "category": "etude",
    "difficulty": 4,
    "difficultyLabel": "4 级",
    "bpm": 84,
    "tempoMarking": "Andante",
    "timeSignature": {
      "numerator": 2,
      "denominator": 4
    },
    "keySignature": {
      "tonic": "C",
      "mode": "major",
      "sharps": 0,
      "labelZh": "C 大调",
      "labelEn": "C Major"
    },
    "totalBeats": 64,
    "noteCount": 334,
    "description": "闻名遐迩的塞戈维亚第 2 号练习曲，用极简优雅的 C 大调分解织体教人弹出现代吉他最动人的歌唱。",
    "techniqueFocus": [
      "歌唱旋律与轻柔琶音",
      "塞戈维亚经典声部分离",
      "C 大调极简音色平衡"
    ],
    "accentColor": "#2563eb",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-sor-op35-13.json",
    "maxPolyphony": 3,
    "chordCount": 82,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 90,
    "names": {
      "popular": [
        "索尔练习曲 Op. 35 No. 13",
        "Sor Etude Op. 35 No. 13 in C Major"
      ],
      "officialZh": "索尔练习曲 Op. 35 No. 13（C 大调）",
      "officialEn": "Sor Etude Op. 35 No. 13 in C Major",
      "original": "Sor Etude Op. 35 No. 13 in C Major",
      "originalLang": "English",
      "catalogOpus": "Op. 35 No. 13"
    },
    "year": "1828",
    "eraOrStyle": "古典主义吉他练习曲 · Classical Guitar Etude",
    "detailedIntro": "这首 C 大调行板（塞戈维亚精选第 2 首）堪称全球吉他初学者与大师共同钟爱的瑰宝。八十二处精致双音与流动的伴奏琶音构成清澈如泉的织体，任何细微的音色不均与指法毛躁都会一览无遗，因此极适合用来修炼“少即是多”的歌唱艺术。",
    "practiceTips": [
      "让高音旋律指（m/a）比伴奏内声部多一分柔和重力，始终保持旋律清晰高于伴奏一层。",
      "右手手指在拨完每个伴奏音后保持最小离弦距离，营造连绵柔润的琴音。",
      "慢速检查每个双音与分解低音的持续时值，体会和声自然融化的温润共鸣。"
    ]
  },
  {
    "id": "get-sor-op35-16",
    "slug": "sor-op35-no16-guitar",
    "instrument": "guitar",
    "titleZh": "索尔练习曲 Op. 35 No. 16（d 小调）",
    "titleEn": "Sor Etude Op. 35 No. 16 in D Minor",
    "composer": "费尔南多·索尔 Fernando Sor",
    "category": "etude",
    "difficulty": 5,
    "difficultyLabel": "5 级",
    "bpm": 88,
    "tempoMarking": "Moderato",
    "timeSignature": {
      "numerator": 3,
      "denominator": 4
    },
    "keySignature": {
      "tonic": "D",
      "mode": "minor",
      "sharps": -1,
      "labelZh": "d 小调 (1♭)",
      "labelEn": "D Minor (1♭)"
    },
    "totalBeats": 187,
    "noteCount": 526,
    "description": "沉郁高贵的 d 小调和弦练习，逾百处饱满三至四声部柱式和弦展现庄严的古典合唱气质。",
    "techniqueFocus": [
      "百处三至四声部和弦",
      "d 小调把位转换",
      "端庄均等的四指发声"
    ],
    "accentColor": "#4338ca",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-sor-op35-16.json",
    "maxPolyphony": 4,
    "chordCount": 176,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 80,
    "names": {
      "popular": [
        "索尔练习曲 Op. 35 No. 16",
        "Sor Etude Op. 35 No. 16 in D Minor"
      ],
      "officialZh": "索尔练习曲 Op. 35 No. 16（d 小调）",
      "officialEn": "Sor Etude Op. 35 No. 16 in D Minor",
      "original": "Sor Etude Op. 35 No. 16 in D Minor",
      "originalLang": "English",
      "catalogOpus": "Op. 35 No. 16"
    },
    "year": "1828",
    "eraOrStyle": "古典主义吉他练习曲 · Classical Guitar Etude",
    "detailedIntro": "Op. 35 第十六首采用沉静庄严的 d 小调 3/4 拍，全曲一百七十六处和弦落点中恰有一百处达三至四声部。宛如管风琴或混声合唱的丰满音响，非常适合打磨左手三指四指紧凑换位与右手温和饱满的柱式触弦。",
    "practiceTips": [
      "弹奏密集三声部和弦时让右手指尖贴近琴弦同时释放，避免弹出松散的琶音感。",
      "留意 d 小调中降 B 与升 C 的频繁交替，把每个转调段落的低音走向先梳理清晰。",
      "在每一句乐句末尾保持温和延音，凸显小调庄严肃穆的古典韵味。"
    ]
  },
  {
    "id": "get-sor-op35-17",
    "slug": "sor-op35-no17-guitar",
    "instrument": "guitar",
    "titleZh": "索尔练习曲 Op. 35 No. 17（D 大调）",
    "titleEn": "Sor Etude Op. 35 No. 17 in D Major",
    "composer": "费尔南多·索尔 Fernando Sor",
    "category": "etude",
    "difficulty": 5,
    "difficultyLabel": "5 级",
    "bpm": 92,
    "tempoMarking": "Moderato",
    "timeSignature": {
      "numerator": 4,
      "denominator": 4
    },
    "keySignature": {
      "tonic": "D",
      "mode": "major",
      "sharps": 2,
      "labelZh": "D 大调 (2♯)",
      "labelEn": "D Major (2♯)"
    },
    "totalBeats": 128,
    "noteCount": 265,
    "description": "经典塞戈维亚精选第 6 号练习曲，清澈明亮的 D 大调四拍子中蕴含着极致的音色平衡训练。",
    "techniqueFocus": [
      "明亮圆润的旋律指触",
      "D 大调低音空弦控音",
      "稳定温和的四拍呼吸"
    ],
    "accentColor": "#2563eb",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-sor-op35-17.json",
    "maxPolyphony": 2,
    "chordCount": 13,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 88,
    "names": {
      "popular": [
        "索尔练习曲 Op. 35 No. 17",
        "Sor Etude Op. 35 No. 17 in D Major"
      ],
      "officialZh": "索尔练习曲 Op. 35 No. 17（D 大调）",
      "officialEn": "Sor Etude Op. 35 No. 17 in D Major",
      "original": "Sor Etude Op. 35 No. 17 in D Major",
      "originalLang": "English",
      "catalogOpus": "Op. 35 No. 17"
    },
    "year": "1828",
    "eraOrStyle": "古典主义吉他练习曲 · Classical Guitar Etude",
    "detailedIntro": "被塞戈维亚钦点为精选第 6 首的 Op. 35 第十七首，在端庄明快的 D 大调 4/4 拍里展开温暖流畅的高音旋律与优雅分解伴奏。全曲节奏平稳舒展，没有夸张炫技，却以极纯粹的旋律线条考验演奏者的音乐修养与指尖控制力。",
    "practiceTips": [
      "注意保持四拍子均匀优雅的脉动，避免因长音处急于换把而抢拍。",
      "右手高音旋律靠近音孔边缘略微靠弦，能为 D 大调增添清越光洁的歌唱质感。",
      "遇低音交替时轻柔制动前一根空弦，保持和声背景干净如洗。"
    ]
  },
  {
    "id": "get-sor-op35-18",
    "slug": "sor-op35-no18-guitar",
    "instrument": "guitar",
    "titleZh": "索尔练习曲 Op. 35 No. 18（e 小调）",
    "titleEn": "Sor Etude Op. 35 No. 18 in E Minor",
    "composer": "费尔南多·索尔 Fernando Sor",
    "category": "etude",
    "difficulty": 5,
    "difficultyLabel": "5 级",
    "bpm": 84,
    "tempoMarking": "Andantino",
    "timeSignature": {
      "numerator": 2,
      "denominator": 4
    },
    "keySignature": {
      "tonic": "E",
      "mode": "minor",
      "sharps": 1,
      "labelZh": "e 小调 (1♯)",
      "labelEn": "E Minor (1♯)"
    },
    "totalBeats": 80,
    "noteCount": 308,
    "description": "沉静优雅的 e 小调双声部小行板，逾百四十处双音紧密对话勾勒出温柔哀婉的和声阴影。",
    "techniqueFocus": [
      "连续百四十处双音控制",
      "e 小调把位衔接",
      "哀婉细腻的力度渐变"
    ],
    "accentColor": "#6d28d9",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-sor-op35-18.json",
    "maxPolyphony": 3,
    "chordCount": 143,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 81,
    "names": {
      "popular": [
        "索尔练习曲 Op. 35 No. 18",
        "Sor Etude Op. 35 No. 18 in E Minor"
      ],
      "officialZh": "索尔练习曲 Op. 35 No. 18（e 小调）",
      "officialEn": "Sor Etude Op. 35 No. 18 in E Minor",
      "original": "Sor Etude Op. 35 No. 18 in E Minor",
      "originalLang": "English",
      "catalogOpus": "Op. 35 No. 18"
    },
    "year": "1828",
    "eraOrStyle": "古典主义吉他练习曲 · Classical Guitar Etude",
    "detailedIntro": "第十八首以简洁隽永的 e 小调 2/4 拍展开，三百余个音符里竟有一百四十三处双音与三声部落点。内敛含蓄的小调旋律伴随着连绵六度与三度行进，极适合练习在连续双音中保持丝滑不断的歌唱张力。",
    "practiceTips": [
      "把每小节的双音看作两条并行的提琴声线，先单练高音、再单练低音，最后合拢听出共鸣平衡。",
      "利用 e 小调丰富的低音空弦 E 为换把提供短暂支撑，维持连贯的乐句线条。",
      "在乐句重复时有意识地微调力度与音色明暗，避免陷入单一情绪。"
    ]
  },
  {
    "id": "get-sor-op35-20",
    "slug": "sor-op35-no20-guitar",
    "instrument": "guitar",
    "titleZh": "索尔练习曲 Op. 35 No. 20（A 大调）",
    "titleEn": "Sor Etude Op. 35 No. 20 in A Major",
    "composer": "费尔南多·索尔 Fernando Sor",
    "category": "etude",
    "difficulty": 6,
    "difficultyLabel": "6 级",
    "bpm": 98,
    "tempoMarking": "Tempo di minuetto",
    "timeSignature": {
      "numerator": 3,
      "denominator": 4
    },
    "keySignature": {
      "tonic": "A",
      "mode": "major",
      "sharps": 3,
      "labelZh": "A 大调 (3♯)",
      "labelEn": "A Major (3♯)"
    },
    "totalBeats": 168,
    "noteCount": 500,
    "description": "典雅从容的 A 大调小步舞曲速度练习，五百音符在优雅三拍子中展现灵巧跳音与高把位扩展。",
    "techniqueFocus": [
      "小步舞曲优雅律动",
      "跨弦敏捷分解跑动",
      "A 大调高把位清晰度"
    ],
    "accentColor": "#059669",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-sor-op35-20.json",
    "maxPolyphony": 2,
    "chordCount": 2,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 82,
    "names": {
      "popular": [
        "索尔练习曲 Op. 35 No. 20",
        "Sor Etude Op. 35 No. 20 in A Major"
      ],
      "officialZh": "索尔练习曲 Op. 35 No. 20（A 大调）",
      "officialEn": "Sor Etude Op. 35 No. 20 in A Major",
      "original": "Sor Etude Op. 35 No. 20 in A Major",
      "originalLang": "English",
      "catalogOpus": "Op. 35 No. 20"
    },
    "year": "1828",
    "eraOrStyle": "古典主义吉他练习曲 · Classical Guitar Etude",
    "detailedIntro": "Op. 35 第二十首标注“小步舞曲速度”，在明朗优雅的 A 大调 3/4 拍中融入大量灵巧的音阶跑动与跨弦分解音型。五百个音符横跨三个八度（E2–E5），兼具舞曲的轻盈仪式感与扎实的手指敏捷训练价值。",
    "practiceTips": [
      "突出小步舞曲高雅的强弱对比（强—弱—微弱），不要把流动音型弹得平淡急促。",
      "右手跨越相邻琴弦时依靠手指灵活伸屈而非大臂晃动，让快速乐句均匀明亮。",
      "留心高把位 E5 附近的音色稳定性，落指紧靠品丝避免音色发虚发闷。"
    ]
  },
  {
    "id": "get-sor-op35-22",
    "slug": "sor-op35-no22-guitar",
    "instrument": "guitar",
    "titleZh": "索尔练习曲 Op. 35 No. 22（b 小调）",
    "titleEn": "Sor Etude Op. 35 No. 22 in B Minor",
    "composer": "费尔南多·索尔 Fernando Sor",
    "category": "etude",
    "difficulty": 5,
    "difficultyLabel": "5 级",
    "bpm": 88,
    "tempoMarking": "Allegretto",
    "timeSignature": {
      "numerator": 3,
      "denominator": 4
    },
    "keySignature": {
      "tonic": "B",
      "mode": "minor",
      "sharps": 2,
      "labelZh": "b 小调 (2♯)",
      "labelEn": "B Minor (2♯)"
    },
    "totalBeats": 143,
    "noteCount": 304,
    "description": "经典吉他练习曲代名词（塞戈维亚第 5 首），忧郁诗意的 b 小调琶音托起永恒动人的歌唱旋律。",
    "techniqueFocus": [
      "b 小调大横按耐久度",
      "高音哀婉旋律突出",
      "声部清晰层次与呼吸"
    ],
    "accentColor": "#4338ca",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-sor-op35-22.json",
    "maxPolyphony": 3,
    "chordCount": 22,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 96,
    "names": {
      "popular": [
        "索尔练习曲 Op. 35 No. 22",
        "Sor Etude Op. 35 No. 22 in B Minor"
      ],
      "officialZh": "索尔练习曲 Op. 35 No. 22（b 小调）",
      "officialEn": "Sor Etude Op. 35 No. 22 in B Minor",
      "original": "Sor Etude Op. 35 No. 22 in B Minor",
      "originalLang": "English",
      "catalogOpus": "Op. 35 No. 22"
    },
    "year": "1828",
    "eraOrStyle": "古典主义吉他练习曲 · Classical Guitar Etude",
    "detailedIntro": "费尔南多·索尔《b 小调练习曲》（Op. 35 No. 22，塞戈维亚精选第 5 首）是古典吉他史上流传最广的练习曲之一。忧伤深沉的旋律在轻柔摇曳的 3/4 拍琶音中缓缓倾诉，虽然音符数量精炼，却要求演奏者驾驭第二把位 b 小调大横按与细腻无比的触弦歌唱。",
    "practiceTips": [
      "练习第二把位横按时放松拇指握力，借左臂自然下沉将 B2 与高音指位轻松压实而不酸痛。",
      "右手把旋律指的音量与伴奏内声部拉开明显层级，并让旋律音头圆润带歌唱性。",
      "在每一处大横按松开换入开放和弦时注意控制余音，维持哀而不伤的优雅呼吸。"
    ]
  },
  {
    "id": "get-sor-op35-24",
    "slug": "sor-op35-no24-guitar",
    "instrument": "guitar",
    "titleZh": "索尔练习曲 Op. 35 No. 24（e 小调）",
    "titleEn": "Sor Etude Op. 35 No. 24 in E Minor",
    "composer": "费尔南多·索尔 Fernando Sor",
    "category": "etude",
    "difficulty": 6,
    "difficultyLabel": "6 级",
    "bpm": 88,
    "tempoMarking": "Allegro moderato",
    "timeSignature": {
      "numerator": 4,
      "denominator": 4
    },
    "keySignature": {
      "tonic": "E",
      "mode": "minor",
      "sharps": 1,
      "labelZh": "e 小调 (1♯)",
      "labelEn": "E Minor (1♯)"
    },
    "totalBeats": 207,
    "noteCount": 799,
    "description": "宏伟紧凑的 Op. 35 终章，近八百音符在 e 小调中以不间断琶音浪潮锤炼双手持久协调。",
    "techniqueFocus": [
      "近八百音琶音持久力",
      "低音与高音声部交错",
      "e 小调戏剧性推进"
    ],
    "accentColor": "#6d28d9",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-sor-op35-24.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 83,
    "names": {
      "popular": [
        "索尔练习曲 Op. 35 No. 24",
        "Sor Etude Op. 35 No. 24 in E Minor"
      ],
      "officialZh": "索尔练习曲 Op. 35 No. 24（e 小调）",
      "officialEn": "Sor Etude Op. 35 No. 24 in E Minor",
      "original": "Sor Etude Op. 35 No. 24 in E Minor",
      "originalLang": "English",
      "catalogOpus": "Op. 35 No. 24"
    },
    "year": "1828",
    "eraOrStyle": "古典主义吉他练习曲 · Classical Guitar Etude",
    "detailedIntro": "作为《24 首循序渐进练习曲》Op. 35 的压轴终曲，第二十四首在深邃激越的 e 小调 4/4 拍中奔涌近八百个连贯音符。全曲以严密对称的琶音与隐伏旋律贯穿到底，充分锻炼演奏者的手指耐力、和声听觉与结构驾驭能力。",
    "practiceTips": [
      "预先标出每四小节一次的和声转折点，靠清晰的强弱拱形赋予长篇琶音生命力。",
      "右手拇指低音与 i/m/a 高音交替保持紧凑小幅动作，避免高速弹奏中重心偏移。",
      "先分块慢练最易卡顿的半音经过句，确认指型无缝连接后再一气呵成。"
    ]
  },
  {
    "id": "get-giuliani-op1-01",
    "slug": "giuliani-op1-no1-guitar",
    "instrument": "guitar",
    "titleZh": "朱利亚尼练习曲 Op. 1 No. 1（C 大调）",
    "titleEn": "Giuliani Etude Op. 1 No. 1 in C Major",
    "composer": "毛罗·朱利亚尼 Mauro Giuliani",
    "category": "etude",
    "difficulty": 4,
    "difficultyLabel": "4 级",
    "bpm": 100,
    "tempoMarking": "Allegro",
    "timeSignature": {
      "numerator": 4,
      "denominator": 4
    },
    "keySignature": {
      "tonic": "C",
      "mode": "major",
      "sharps": 0,
      "labelZh": "C 大调",
      "labelEn": "C Major"
    },
    "totalBeats": 131.5,
    "noteCount": 337,
    "description": "朱利亚尼《吉他教程》Op. 1 精选首曲，七十余处双音与饱满四声部终止和弦尽显维也纳明朗风格。",
    "techniqueFocus": [
      "清晰颗粒的双音触弦",
      "维也纳古典均衡感",
      "四声部终止和弦"
    ],
    "accentColor": "#ca8a04",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-giuliani-op1-01.json",
    "maxPolyphony": 4,
    "chordCount": 73,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 79,
    "names": {
      "popular": [
        "朱利亚尼练习曲 Op. 1 No. 1",
        "Giuliani Etude Op. 1 No. 1 in C Major"
      ],
      "officialZh": "朱利亚尼练习曲 Op. 1 No. 1（C 大调）",
      "officialEn": "Giuliani Etude Op. 1 No. 1 in C Major",
      "original": "Giuliani Etude Op. 1 No. 1 in C Major",
      "originalLang": "English",
      "catalogOpus": "Op. 1 No. 1"
    },
    "year": "1812",
    "eraOrStyle": "维也纳古典吉他练习曲 · Viennese Classical Etude",
    "detailedIntro": "毛罗·朱利亚尼是维也纳古典吉他的集大成者，本作取自其划时代的 Op. 1《吉他练习方法》。明快清透的 C 大调中分布七十三处双音与四声部和弦，配合规整清晰的分解织体，是培养右手亮丽音色与稳健拍感的入门利器。",
    "practiceTips": [
      "用节拍器保持爽利稳定的快板律动，双音起音整齐利落，避免拖泥带水。",
      "右手靠弦角度略微靠前，展现朱利亚尼特有的明亮、辉煌的维也纳古典质感。",
      "留意四声部收束和弦的音量平衡，让顶层主音清晰引领结束感。"
    ]
  },
  {
    "id": "get-giuliani-op1-02",
    "slug": "giuliani-op1-no2-guitar",
    "instrument": "guitar",
    "titleZh": "朱利亚尼练习曲 Op. 1 No. 2（C 大调）",
    "titleEn": "Giuliani Etude Op. 1 No. 2 in C Major",
    "composer": "毛罗·朱利亚尼 Mauro Giuliani",
    "category": "etude",
    "difficulty": 5,
    "difficultyLabel": "5 级",
    "bpm": 68,
    "tempoMarking": "Andantino",
    "timeSignature": {
      "numerator": 6,
      "denominator": 8
    },
    "keySignature": {
      "tonic": "C",
      "mode": "major",
      "sharps": 0,
      "labelZh": "C 大调",
      "labelEn": "C Major"
    },
    "totalBeats": 105.5,
    "noteCount": 361,
    "description": "6/8 拍 C 大调多声部和弦练习，七十四处和弦落点最高达五声部，锤炼细腻的摇曳呼吸。",
    "techniqueFocus": [
      "五声部满弦和弦控制",
      "6/8 拍柔美流动感",
      "三度六度连奏转换"
    ],
    "accentColor": "#a16207",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-giuliani-op1-02.json",
    "maxPolyphony": 5,
    "chordCount": 74,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 78,
    "names": {
      "popular": [
        "朱利亚尼练习曲 Op. 1 No. 2",
        "Giuliani Etude Op. 1 No. 2 in C Major"
      ],
      "officialZh": "朱利亚尼练习曲 Op. 1 No. 2（C 大调）",
      "officialEn": "Giuliani Etude Op. 1 No. 2 in C Major",
      "original": "Giuliani Etude Op. 1 No. 2 in C Major",
      "originalLang": "English",
      "catalogOpus": "Op. 1 No. 2"
    },
    "year": "1812",
    "eraOrStyle": "维也纳古典吉他练习曲 · Viennese Classical Etude",
    "detailedIntro": "第二首切换至抒情温婉的 6/8 拍，三百六十余音符里包含七十四处双至五声部和弦落点（其中二十四处达三声部及以上）。它把维也纳式的歌唱美感与扎实多声部抓弦结合起来，适合打磨柔润的复拍子和声衔接。",
    "practiceTips": [
      "感受 6/8 拍温柔摇曳的双拍脉冲，切忌把伴奏和弦弹得生硬机械。",
      "五声部饱满和弦发声前轻触定位，从掌关节匀速内收使五根弦如丝绒般齐鸣。",
      "注意保持高音线条的歌唱连贯，让内声部退后烘托空间感。"
    ]
  },
  {
    "id": "get-giuliani-op1-04",
    "slug": "giuliani-op1-no4-guitar",
    "instrument": "guitar",
    "titleZh": "朱利亚尼练习曲 Op. 1 No. 4（C 大调）",
    "titleEn": "Giuliani Etude Op. 1 No. 4 in C Major",
    "composer": "毛罗·朱利亚尼 Mauro Giuliani",
    "category": "etude",
    "difficulty": 5,
    "difficultyLabel": "5 级",
    "bpm": 64,
    "tempoMarking": "Moderato",
    "timeSignature": {
      "numerator": 2,
      "denominator": 4
    },
    "keySignature": {
      "tonic": "C",
      "mode": "major",
      "sharps": 0,
      "labelZh": "C 大调",
      "labelEn": "C Major"
    },
    "totalBeats": 64,
    "noteCount": 337,
    "description": "严谨精炼的 2/4 拍 C 大调双音与四声部和声练习，超过八十处同步多音训练紧凑切换。",
    "techniqueFocus": [
      "高频双音与三声部切换",
      "紧凑的 2/4 拍控制",
      "右手拇指低音精确度"
    ],
    "accentColor": "#b45309",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-giuliani-op1-04.json",
    "maxPolyphony": 4,
    "chordCount": 82,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 76,
    "names": {
      "popular": [
        "朱利亚尼练习曲 Op. 1 No. 4",
        "Giuliani Etude Op. 1 No. 4 in C Major"
      ],
      "officialZh": "朱利亚尼练习曲 Op. 1 No. 4（C 大调）",
      "officialEn": "Giuliani Etude Op. 1 No. 4 in C Major",
      "original": "Giuliani Etude Op. 1 No. 4 in C Major",
      "originalLang": "English",
      "catalogOpus": "Op. 1 No. 4"
    },
    "year": "1812",
    "eraOrStyle": "维也纳古典吉他练习曲 · Viennese Classical Etude",
    "detailedIntro": "第四首在工整的 2/4 拍 C 大调里塞入了八十二处同步和弦落点（十八处三至四声部），短促密集的低音推进与明亮的高音双音交错成趣。非常适合训练双音与四声部和弦间的快速手指转换与干净止音。",
    "practiceTips": [
      "逐小节检查低音根音的清晰度，不要让多余的空弦余振污染下一个属和弦。",
      "右手同步拨弦保持手指整齐划一，避免高低音出现无意错开。",
      "放慢节奏巩固三声部转双音的指法衔接，确保拍子始终稳定如钟。"
    ]
  },
  {
    "id": "get-giuliani-op1-05",
    "slug": "giuliani-op1-no5-guitar",
    "instrument": "guitar",
    "titleZh": "朱利亚尼练习曲 Op. 1 No. 5（G 大调）",
    "titleEn": "Giuliani Etude Op. 1 No. 5 in G Major",
    "composer": "毛罗·朱利亚尼 Mauro Giuliani",
    "category": "etude",
    "difficulty": 5,
    "difficultyLabel": "5 级",
    "bpm": 72,
    "tempoMarking": "Andantino",
    "timeSignature": {
      "numerator": 6,
      "denominator": 8
    },
    "keySignature": {
      "tonic": "G",
      "mode": "major",
      "sharps": 1,
      "labelZh": "G 大调 (1♯)",
      "labelEn": "G Major (1♯)"
    },
    "totalBeats": 114,
    "noteCount": 367,
    "description": "饱满丰润的 G 大调六弦和弦练习，逾百处和弦落点涵盖三、四、五至完整六声部满把位音响。",
    "techniqueFocus": [
      "六弦满把位饱满和弦",
      "G 大调 6/8 歌唱韵律",
      "三声部连续过渡"
    ],
    "accentColor": "#16a34a",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-giuliani-op1-05.json",
    "maxPolyphony": 6,
    "chordCount": 104,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 80,
    "names": {
      "popular": [
        "朱利亚尼练习曲 Op. 1 No. 5",
        "Giuliani Etude Op. 1 No. 5 in G Major"
      ],
      "officialZh": "朱利亚尼练习曲 Op. 1 No. 5（G 大调）",
      "officialEn": "Giuliani Etude Op. 1 No. 5 in G Major",
      "original": "Giuliani Etude Op. 1 No. 5 in G Major",
      "originalLang": "English",
      "catalogOpus": "Op. 1 No. 5"
    },
    "year": "1812",
    "eraOrStyle": "维也纳古典吉他练习曲 · Viennese Classical Etude",
    "detailedIntro": "朱利亚尼 Op. 1 第五首转入共鸣极其通透的 G 大调，全曲一百零四处和弦落点中三十四处达三声部及以上，最高更囊括完整六弦和弦！在优雅摇曳的 6/8 拍律动里，演奏者能尽情体会古典吉他饱满如竖琴般的和声共鸣。",
    "practiceTips": [
      "遇到五至六弦满把位和弦时，可以用轻盈迅速的琶音滚奏（arpeggiato）带出温暖圆润的音响层次。",
      "保持 6/8 拍从容优雅的脉动，避免厚重和弦拖慢整体行进感。",
      "确认左手各指弯曲角度充足，确保每根被按住或空弦发音的高音都不被碰哑。"
    ]
  },
  {
    "id": "get-giuliani-op1-10",
    "slug": "giuliani-op1-no10-guitar",
    "instrument": "guitar",
    "titleZh": "朱利亚尼练习曲 Op. 1 No. 10（D 大调）",
    "titleEn": "Giuliani Etude Op. 1 No. 10 in D Major",
    "composer": "毛罗·朱利亚尼 Mauro Giuliani",
    "category": "etude",
    "difficulty": 6,
    "difficultyLabel": "6 级",
    "bpm": 88,
    "tempoMarking": "Allegro spiritoso",
    "timeSignature": {
      "numerator": 2,
      "denominator": 4
    },
    "keySignature": {
      "tonic": "D",
      "mode": "major",
      "sharps": 2,
      "labelZh": "D 大调 (2♯)",
      "labelEn": "D Major (2♯)"
    },
    "totalBeats": 94.5,
    "noteCount": 417,
    "description": "精神抖擞的 D 大调炫技练习曲，逾四百音符融汇四十七处三至五声部和弦与明快舞动节奏。",
    "techniqueFocus": [
      "明朗锐利的快板爆发",
      "三至五声部快速切换",
      "D 大调高把位灵动感"
    ],
    "accentColor": "#ca8a04",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-giuliani-op1-10.json",
    "maxPolyphony": 5,
    "chordCount": 85,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 83,
    "names": {
      "popular": [
        "朱利亚尼练习曲 Op. 1 No. 10",
        "Giuliani Etude Op. 1 No. 10 in D Major"
      ],
      "officialZh": "朱利亚尼练习曲 Op. 1 No. 10（D 大调）",
      "officialEn": "Giuliani Etude Op. 1 No. 10 in D Major",
      "original": "Giuliani Etude Op. 1 No. 10 in D Major",
      "originalLang": "English",
      "catalogOpus": "Op. 1 No. 10"
    },
    "year": "1812",
    "eraOrStyle": "维也纳古典吉他练习曲 · Viennese Classical Etude",
    "detailedIntro": "第十首标注“精神饱满的快板”（Allegro spiritoso），在亮丽的 D 大调 2/4 拍中迸发出极强的维也纳歌剧序曲气息。全曲八十五处和弦落点里四十七处为三至五声部和声，音域纵跨 E2 至 E5，既练技术又极具演奏趣味。",
    "practiceTips": [
      "强调第一拍饱满亮丽的重音推进，弱拍伴奏利落干脆，展现“精神抖擞”的欢快气质。",
      "四至五声部密集转换处先做慢速定位练习，让左手四指像盖章一样同时落位。",
      "适当靠近琴桥拨弦以增强辉煌感，而在抒情回应乐句回到音孔中心软化音色。"
    ]
  },
  {
    "id": "get-giuliani-op48-01",
    "slug": "giuliani-op48-no1-guitar",
    "instrument": "guitar",
    "titleZh": "朱利亚尼练习曲 Op. 48 No. 1（C 大调）",
    "titleEn": "Giuliani Etude Op. 48 No. 1 in C Major",
    "composer": "毛罗·朱利亚尼 Mauro Giuliani",
    "category": "etude",
    "difficulty": 4,
    "difficultyLabel": "4 级",
    "bpm": 120,
    "tempoMarking": "Vivace",
    "timeSignature": {
      "numerator": 4,
      "denominator": 4
    },
    "keySignature": {
      "tonic": "C",
      "mode": "major",
      "sharps": 0,
      "labelZh": "C 大调",
      "labelEn": "C Major"
    },
    "totalBeats": 71.75,
    "noteCount": 171,
    "description": "《24 首练习曲》Op. 48 爽朗开篇，轻快跳跃的 C 大调和声跑动强化右手敏捷度。",
    "techniqueFocus": [
      "敏捷活泼的快板触弦",
      "C 大调音阶与双音衔接",
      "四声部收束平衡"
    ],
    "accentColor": "#eab308",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-giuliani-op48-01.json",
    "maxPolyphony": 4,
    "chordCount": 32,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 79,
    "names": {
      "popular": [
        "朱利亚尼练习曲 Op. 48 No. 1",
        "Giuliani Etude Op. 48 No. 1 in C Major"
      ],
      "officialZh": "朱利亚尼练习曲 Op. 48 No. 1（C 大调）",
      "officialEn": "Giuliani Etude Op. 48 No. 1 in C Major",
      "original": "Giuliani Etude Op. 48 No. 1 in C Major",
      "originalLang": "English",
      "catalogOpus": "Op. 48 No. 1"
    },
    "year": "1814",
    "eraOrStyle": "维也纳古典吉他练习曲 · Viennese Classical Etude",
    "detailedIntro": "朱利亚尼《24 首练习曲》Op. 48 是连接初级教程与音乐会文献的重要桥梁。第一首在清亮活泼的 C 大调 4/4 拍里展开流畅音阶与三十二处清晰和弦，短小精炼、能量十足，是训练右手敏锐反应与均匀粒度的上佳热身。",
    "practiceTips": [
      "控制好快板速度上限，优先追求每个音粒晶莹透彻，而非含糊飙速。",
      "遇到跨越三根弦的分解乐句时，右手腕保持轻盈居中，靠手指伸展完成衔接。",
      "在每一乐句结尾处果断收束低音共鸣，凸显清爽明快的古典结构。"
    ]
  },
  {
    "id": "get-giuliani-op48-11",
    "slug": "giuliani-op48-no11-guitar",
    "instrument": "guitar",
    "titleZh": "朱利亚尼练习曲 Op. 48 No. 11（D 大调）",
    "titleEn": "Giuliani Etude Op. 48 No. 11 in D Major",
    "composer": "毛罗·朱利亚尼 Mauro Giuliani",
    "category": "etude",
    "difficulty": 6,
    "difficultyLabel": "6 级",
    "bpm": 96,
    "tempoMarking": "Allegro",
    "timeSignature": {
      "numerator": 4,
      "denominator": 4
    },
    "keySignature": {
      "tonic": "D",
      "mode": "major",
      "sharps": 2,
      "labelZh": "D 大调 (2♯)",
      "labelEn": "D Major (2♯)"
    },
    "totalBeats": 77.75,
    "noteCount": 322,
    "description": "光彩四射的 D 大调高把位琶音练习，音域直抵高把位 A5，专攻快速跨把位与明亮泛音感。",
    "techniqueFocus": [
      "高把位 A5 精准换把",
      "宽音域流畅琶音",
      "D 大调共鸣控音"
    ],
    "accentColor": "#a16207",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-giuliani-op48-11.json",
    "maxPolyphony": 4,
    "chordCount": 11,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 78,
    "names": {
      "popular": [
        "朱利亚尼练习曲 Op. 48 No. 11",
        "Giuliani Etude Op. 48 No. 11 in D Major"
      ],
      "officialZh": "朱利亚尼练习曲 Op. 48 No. 11（D 大调）",
      "officialEn": "Giuliani Etude Op. 48 No. 11 in D Major",
      "original": "Giuliani Etude Op. 48 No. 11 in D Major",
      "originalLang": "English",
      "catalogOpus": "Op. 48 No. 11"
    },
    "year": "1814",
    "eraOrStyle": "维也纳古典吉他练习曲 · Viennese Classical Etude",
    "detailedIntro": "Op. 48 第十一首大胆拓展吉他高音疆域，从低音 E2 一路攀升至高把位 A5。灵动快速的分解织体在 D 大调共鸣中闪耀如水银泻地，帮助演奏者打破“高把位恐惧”，练就流畅无痕的纵向换把技术。",
    "practiceTips": [
      "上行攀升至第七把位以上时，左手肘略微前送并放松大拇指，顺畅支撑高品位手指落点。",
      "利用开放 D、A 低音弦的余振衔接高音换把，听感上保持绵密不断。",
      "慢速逐段校准高把位升 F 与升 C 的指尖压力，让高音听起来饱满甜美。"
    ]
  },
  {
    "id": "get-giuliani-op48-15",
    "slug": "giuliani-op48-no15-guitar",
    "instrument": "guitar",
    "titleZh": "朱利亚尼练习曲 Op. 48 No. 15（降 B 大调）",
    "titleEn": "Giuliani Etude Op. 48 No. 15 in B-flat Major",
    "composer": "毛罗·朱利亚尼 Mauro Giuliani",
    "category": "etude",
    "difficulty": 7,
    "difficultyLabel": "7 级",
    "bpm": 78,
    "tempoMarking": "Grazioso",
    "timeSignature": {
      "numerator": 3,
      "denominator": 8
    },
    "keySignature": {
      "tonic": "Bb",
      "mode": "major",
      "sharps": -2,
      "labelZh": "降 B 大调 (2♭)",
      "labelEn": "B♭ Major (2♭)"
    },
    "totalBeats": 72,
    "noteCount": 491,
    "description": "罕见而迷人的降 B 大调练习，一百二十七处多音和弦含七十四处三至四声部，极具高阶大横按挑战。",
    "techniqueFocus": [
      "降号大调全横按耐力",
      "丰满三至四声部和声",
      "3/8 拍典雅华尔兹感"
    ],
    "accentColor": "#b45309",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-giuliani-op48-15.json",
    "maxPolyphony": 4,
    "chordCount": 127,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 80,
    "names": {
      "popular": [
        "朱利亚尼练习曲 Op. 48 No. 15",
        "Giuliani Etude Op. 48 No. 15 in B-flat Major"
      ],
      "officialZh": "朱利亚尼练习曲 Op. 48 No. 15（降 B 大调）",
      "officialEn": "Giuliani Etude Op. 48 No. 15 in B-flat Major",
      "original": "Giuliani Etude Op. 48 No. 15 in B-flat Major",
      "originalLang": "English",
      "catalogOpus": "Op. 48 No. 15"
    },
    "year": "1814",
    "eraOrStyle": "维也纳古典吉他练习曲 · Viennese Classical Etude",
    "detailedIntro": "降 B 大调在古典吉他文献中极为少见，空弦辅助极少，却造就了温润独特的丝绒音响。Op. 48 第十五首近五百音符中遍布一百二十七处和弦落点（七十四处为三至四声部），堪称检验左手横按耐力与指板全景定位的高阶试金石。",
    "practiceTips": [
      "面对几乎无空弦可用的降 B 大调，优先做好横按食指与指根重心转移，切忌全程死夹琴颈。",
      "每小节抓住 3/8 拍优雅轻盈的第一拍重心，用呼吸感缓解密集按弦的疲劳。",
      "细听降号调性特有的柔和暗光泽，尽量靠近音孔中心演奏以放大温暖共鸣。"
    ]
  },
  {
    "id": "get-giuliani-op100-13",
    "slug": "giuliani-op100-no13-guitar",
    "instrument": "guitar",
    "titleZh": "朱利亚尼随想练习曲 Op. 100 No. 13（G 大调）",
    "titleEn": "Giuliani Caprice Op. 100 No. 13 in G Major",
    "composer": "毛罗·朱利亚尼 Mauro Giuliani",
    "category": "etude",
    "difficulty": 5,
    "difficultyLabel": "5 级",
    "bpm": 96,
    "tempoMarking": "Allegro grazioso",
    "timeSignature": {
      "numerator": 3,
      "denominator": 4
    },
    "keySignature": {
      "tonic": "G",
      "mode": "major",
      "sharps": 1,
      "labelZh": "G 大调 (1♯)",
      "labelEn": "G Major (1♯)"
    },
    "totalBeats": 240,
    "noteCount": 493,
    "description": "《24 首吉他练习曲》中最耀眼的随想曲之一，近五百音符在 G 大调三拍子中畅快跃动。",
    "techniqueFocus": [
      "随想曲式跳跃换把",
      "高音弦灵动炫技感",
      "三拍子和声收放"
    ],
    "accentColor": "#16a34a",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-giuliani-op100-13.json",
    "maxPolyphony": 4,
    "chordCount": 23,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 81,
    "names": {
      "popular": [
        "朱利亚尼随想练习曲 Op. 100 No. 13",
        "Giuliani Caprice Op. 100 No. 13 in G Major"
      ],
      "officialZh": "朱利亚尼随想练习曲 Op. 100 No. 13（G 大调）",
      "officialEn": "Giuliani Caprice Op. 100 No. 13 in G Major",
      "original": "Giuliani Caprice Op. 100 No. 13 in G Major",
      "originalLang": "English",
      "catalogOpus": "Op. 100 No. 13"
    },
    "year": "1824",
    "eraOrStyle": "维也纳古典吉他练习曲 · Viennese Classical Etude",
    "detailedIntro": "取自朱利亚尼后期杰作《24 首练习曲》Op. 100 的第十三首副题“随想曲”（Caprice）。近五百个音符横跨三个八度直达 G5，轻快的分解跑动与二十三处俐落和弦落点交错，充满自由洒脱的意大利式歌唱活力。",
    "practiceTips": [
      "抓住随想曲灵动不羁的性格，在音阶高点处适当做轻巧弹性处理。",
      "高音 G5 处保持指尖垂直立起，并预先做好右手靠弦准备确保高音晶亮不发干。",
      "低音根音保持简洁清晰，为飞跃的高音装饰留出充足音响空间。"
    ]
  },
  {
    "id": "get-aguado-aminor-study",
    "slug": "aguado-study-in-a-minor-guitar",
    "instrument": "guitar",
    "titleZh": "阿瓜多 a 小调琶音练习曲",
    "titleEn": "Aguado Study in A Minor (Method Ex. 10)",
    "composer": "迪奥尼西奥·阿瓜多 Dionisio Aguado",
    "category": "etude",
    "difficulty": 3,
    "difficultyLabel": "3 级",
    "bpm": 88,
    "tempoMarking": "Allegro moderato",
    "timeSignature": {
      "numerator": 4,
      "denominator": 4
    },
    "keySignature": {
      "tonic": "A",
      "mode": "minor",
      "sharps": 0,
      "labelZh": "a 小调",
      "labelEn": "A Minor"
    },
    "totalBeats": 63,
    "noteCount": 235,
    "description": "经典吉他教材中的必练 a 小调连续琶音小品，专攻右手 p-i-m-a 均匀流动与清晰声部轮廓。",
    "techniqueFocus": [
      "p-i-m-a 均匀分解琶音",
      "指腹干净触弦",
      "低音与和弦保留指"
    ],
    "accentColor": "#0f766e",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-aguado-aminor-study.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 85,
    "names": {
      "popular": [
        "阿瓜多 a 小调琶音练习曲",
        "Aguado Study in A Minor (Method Ex. 10)"
      ],
      "officialZh": "阿瓜多 a 小调琶音练习曲",
      "officialEn": "Aguado Study in A Minor (Method Ex. 10)",
      "original": "Aguado Study in A Minor (Method Ex. 10)",
      "originalLang": "English",
      "catalogOpus": "Method Sec. 2 Ex. 10"
    },
    "year": "1825",
    "eraOrStyle": "西班牙古典吉他练习曲 · Spanish Classical Etude",
    "detailedIntro": "西班牙吉他宗师迪奥尼西奥·阿瓜多的《吉他教程》（1825）奠定了现代右手演奏体系。这首选自第二部第 10 号的 a 小调练习曲简洁经典，通篇以连贯流动的分解和弦织成，是全世界初阶吉他手磨炼右手均匀性与左手预按和弦的首选试金石。",
    "practiceTips": [
      "保持右手掌稳定悬于音孔上方，严格按照固定琶音指法交替拨奏，杜绝连续使用同一手指。",
      "左手转换和弦时让所有手指提前就位并一直保留到小节结束，使和声自然连成一片。",
      "从每分钟 60 拍起练，确认每四个音粒强弱一致、绝无卡顿后再稳步提速。"
    ]
  },
  {
    "id": "get-aguado-gmajor-allegro",
    "slug": "aguado-allegro-in-g-major-guitar",
    "instrument": "guitar",
    "titleZh": "阿瓜多 G 大调快板练习曲",
    "titleEn": "Aguado Allegro in G Major",
    "composer": "迪奥尼西奥·阿瓜多 Dionisio Aguado",
    "category": "etude",
    "difficulty": 4,
    "difficultyLabel": "4 级",
    "bpm": 92,
    "tempoMarking": "Allegro",
    "timeSignature": {
      "numerator": 2,
      "denominator": 4
    },
    "keySignature": {
      "tonic": "G",
      "mode": "major",
      "sharps": 1,
      "labelZh": "G 大调 (1♯)",
      "labelEn": "G Major (1♯)"
    },
    "totalBeats": 96.5,
    "noteCount": 361,
    "description": "明朗活泼的 G 大调 2/4 拍练习，逾百处双音与三声部和弦构筑欢快跳跃的西班牙古典律动。",
    "techniqueFocus": [
      "百余处双音与三声部切换",
      "2/4 拍明快弹性",
      "右手清脆颗粒感"
    ],
    "accentColor": "#0d9488",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-aguado-gmajor-allegro.json",
    "maxPolyphony": 3,
    "chordCount": 116,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 79,
    "names": {
      "popular": [
        "阿瓜多 G 大调快板练习曲",
        "Aguado Allegro in G Major"
      ],
      "officialZh": "阿瓜多 G 大调快板练习曲",
      "officialEn": "Aguado Allegro in G Major",
      "original": "Aguado Allegro in G Major",
      "originalLang": "English",
      "catalogOpus": "Method Study"
    },
    "year": "1825",
    "eraOrStyle": "西班牙古典吉他练习曲 · Spanish Classical Etude",
    "detailedIntro": "这首 G 大调快板充分展示了阿瓜多作品中少见的轻巧活泼气质。全曲三百六十余音符里分布着一百一十六处双音与三声部和弦落点，明亮的开放低音托起俏皮的旋律动机，非常适合培养右手清晰脆亮的现代派触弦感。",
    "practiceTips": [
      "右手略向琴桥移动以增强颗粒亮度，让 2/4 拍舞步充满阳光弹性。",
      "遇三声部切换双音时保持手指弧度紧凑，确保高音旋律始终站在声部最前方。",
      "慢练中段转调处并标出共同指，让过渡干净利落。"
    ]
  },
  {
    "id": "get-aguado-op11-01",
    "slug": "aguado-op11-no1-guitar",
    "instrument": "guitar",
    "titleZh": "阿瓜多练习曲 Op. 11 No. 1（D 大调）",
    "titleEn": "Aguado Study Op. 11 No. 1 in D Major",
    "composer": "迪奥尼西奥·阿瓜多 Dionisio Aguado",
    "category": "etude",
    "difficulty": 4,
    "difficultyLabel": "4 级",
    "bpm": 78,
    "tempoMarking": "Allegretto",
    "timeSignature": {
      "numerator": 2,
      "denominator": 4
    },
    "keySignature": {
      "tonic": "D",
      "mode": "major",
      "sharps": 2,
      "labelZh": "D 大调 (2♯)",
      "labelEn": "D Major (2♯)"
    },
    "totalBeats": 111,
    "noteCount": 354,
    "description": "选自《最爱曲集》Op. 11，清朗的 D 大调融合近四十处三至四声部舞曲和弦与细腻切分。",
    "techniqueFocus": [
      "舞曲式对舞律动",
      "三至四声部和弦切换",
      "D 大调共鸣控音"
    ],
    "accentColor": "#0f766e",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-aguado-op11-01.json",
    "maxPolyphony": 4,
    "chordCount": 80,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 76,
    "names": {
      "popular": [
        "阿瓜多练习曲 Op. 11 No. 1",
        "Aguado Study Op. 11 No. 1 in D Major"
      ],
      "officialZh": "阿瓜多练习曲 Op. 11 No. 1（D 大调）",
      "officialEn": "Aguado Study Op. 11 No. 1 in D Major",
      "original": "Aguado Study Op. 11 No. 1 in D Major",
      "originalLang": "English",
      "catalogOpus": "Op. 11 No. 1"
    },
    "year": "1835",
    "eraOrStyle": "西班牙古典吉他练习曲 · Spanish Classical Etude",
    "detailedIntro": "选自阿瓜多广受欢迎的 Op. 11《最爱》（Les Favorites）首曲，D 大调 2/4 拍展现出浓郁的 19 世纪马德里沙龙对舞风格。八十处和弦落点中近半数达三至四声部，在愉悦的旋律中同步打磨右手多声部协调与节奏弹性。",
    "practiceTips": [
      "抓住乡村舞曲特有的轻快反拍弹性，强拍和弦扎实温暖、弱拍回应轻盈短促。",
      "遇到四声部收束和弦时保持掌面稳定，避免个别高音过度突出。",
      "适时用右手拇指轻抚低音弦止音，防止 D 大调低音混浊叠加。"
    ]
  },
  {
    "id": "get-aguado-estudio-16",
    "slug": "aguado-estudio-no16-guitar",
    "instrument": "guitar",
    "titleZh": "阿瓜多练习曲 No. 16（A 大调）",
    "titleEn": "Aguado Estudio No. 16 in A Major",
    "composer": "迪奥尼西奥·阿瓜多 Dionisio Aguado",
    "category": "etude",
    "difficulty": 6,
    "difficultyLabel": "6 级",
    "bpm": 76,
    "tempoMarking": "Moderato",
    "timeSignature": {
      "numerator": 4,
      "denominator": 4
    },
    "timeSignatureChanges": [
      {
        "beat": 1,
        "numerator": 4,
        "denominator": 4
      }
    ],
    "keySignature": {
      "tonic": "A",
      "mode": "major",
      "sharps": 3,
      "labelZh": "A 大调 (3♯)",
      "labelEn": "A Major (3♯)"
    },
    "totalBeats": 130,
    "noteCount": 432,
    "description": "厚重丰润的 A 大调多声部练习，四十八处和弦落点逾八成达三至五声部，深炼把位与琶音爆发。",
    "techniqueFocus": [
      "三至五声部丰沛织体",
      "A 大调高把位衔接",
      "琶音与和弦弹性转换"
    ],
    "accentColor": "#115e59",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-aguado-estudio-16.json",
    "maxPolyphony": 5,
    "chordCount": 48,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 78,
    "names": {
      "popular": [
        "阿瓜多练习曲 No. 16",
        "Aguado Estudio No. 16 in A Major"
      ],
      "officialZh": "阿瓜多练习曲 No. 16（A 大调）",
      "officialEn": "Aguado Estudio No. 16 in A Major",
      "original": "Aguado Estudio No. 16 in A Major",
      "originalLang": "English",
      "catalogOpus": "Estudio No. 16"
    },
    "year": "1825",
    "eraOrStyle": "西班牙古典吉他练习曲 · Spanish Classical Etude",
    "detailedIntro": "阿瓜多《练习曲第 16 号》在明亮却极具和声厚度的 A 大调中展开。全曲四百三十余音符囊括四十八处和弦，其中四十二处达三声部及以上、十八处为四声部、最高五声部，在流畅中速里扎实考验双手从密集和弦向快速单音跑动的自如过渡。",
    "practiceTips": [
      "面对频繁出现的三至五声部大跨度和弦，提前确立左手食指横按支点。",
      "右手在满弦和弦后迅速恢复轻松的勾弦弧度，确保紧接而来的分解音粒轻巧匀称。",
      "分段检查 A 大调高把位升 G 与升 C 的音准清晰度，稳步巩固整曲流畅感。"
    ]
  },
  {
    "id": "get-aguado-etude-15",
    "slug": "aguado-etude-no15-guitar",
    "instrument": "guitar",
    "titleZh": "阿瓜多练习曲 No. 15（A 大调）",
    "titleEn": "Aguado Etude No. 15 in A Major",
    "composer": "迪奥尼西奥·阿瓜多 Dionisio Aguado",
    "category": "etude",
    "difficulty": 4,
    "difficultyLabel": "4 级",
    "bpm": 96,
    "tempoMarking": "Allegretto",
    "timeSignature": {
      "numerator": 6,
      "denominator": 8
    },
    "keySignature": {
      "tonic": "A",
      "mode": "major",
      "sharps": 3,
      "labelZh": "A 大调 (3♯)",
      "labelEn": "A Major (3♯)"
    },
    "totalBeats": 96,
    "noteCount": 246,
    "description": "轻盈欢快的 6/8 拍 A 大调双音与三声部小品，注重摇摆律动与干脆利落的换把呼吸。",
    "techniqueFocus": [
      "6/8 拍轻盈摇摆感",
      "双音与三声部均匀触弦",
      "左手简洁经济指法"
    ],
    "accentColor": "#0d9488",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-aguado-etude-15.json",
    "maxPolyphony": 3,
    "chordCount": 62,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 76,
    "names": {
      "popular": [
        "阿瓜多练习曲 No. 15",
        "Aguado Etude No. 15 in A Major"
      ],
      "officialZh": "阿瓜多练习曲 No. 15（A 大调）",
      "officialEn": "Aguado Etude No. 15 in A Major",
      "original": "Aguado Etude No. 15 in A Major",
      "originalLang": "English",
      "catalogOpus": "Etude No. 15"
    },
    "year": "1825",
    "eraOrStyle": "西班牙古典吉他练习曲 · Spanish Classical Etude",
    "detailedIntro": "这首精炼的 6/8 拍 A 大调练习曲以六十二处双音与三声部和弦构建出活泼轻快的小步舞韵律。音域集中于 E2 至 A4 的温暖舒适区，让演奏者把全部精力放在双拍律动感与圆润无杂音的触弦品质上。",
    "practiceTips": [
      "始终以每小节两个大拍子带动呼吸，避免把 6/8 拍弹成死板的六个均等小拍。",
      "右手拨奏双音时保持手指松弛内收，让明亮的 A 大调和声自然延展。",
      "尽量减少左手不必要的高抬指动作，用最短路径完成把位过渡。"
    ]
  },
  {
    "id": "get-aguado-etude-20",
    "slug": "aguado-etude-no20-guitar",
    "instrument": "guitar",
    "titleZh": "阿瓜多练习曲 No. 20（G 大调）",
    "titleEn": "Aguado Etude No. 20 in G Major",
    "composer": "迪奥尼西奥·阿瓜多 Dionisio Aguado",
    "category": "etude",
    "difficulty": 5,
    "difficultyLabel": "5 级",
    "bpm": 74,
    "tempoMarking": "Andante",
    "timeSignature": {
      "numerator": 4,
      "denominator": 4
    },
    "keySignature": {
      "tonic": "G",
      "mode": "major",
      "sharps": 1,
      "labelZh": "G 大调 (1♯)",
      "labelEn": "G Major (1♯)"
    },
    "totalBeats": 128,
    "noteCount": 582,
    "description": "经典双声部与三声部绵密练习，近六百音符含二百二十四处同步多音和弦，深炼持久歌唱力。",
    "techniqueFocus": [
      "逾二百处多音和弦连奏",
      "声部层次与音色纯净",
      "右手持久稳定控制"
    ],
    "accentColor": "#0f766e",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-aguado-etude-20.json",
    "maxPolyphony": 3,
    "chordCount": 224,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 79,
    "names": {
      "popular": [
        "阿瓜多练习曲 No. 20",
        "Aguado Etude No. 20 in G Major"
      ],
      "officialZh": "阿瓜多练习曲 No. 20（G 大调）",
      "officialEn": "Aguado Etude No. 20 in G Major",
      "original": "Aguado Etude No. 20 in G Major",
      "originalLang": "English",
      "catalogOpus": "Etude No. 20"
    },
    "year": "1825",
    "eraOrStyle": "西班牙古典吉他练习曲 · Spanish Classical Etude",
    "detailedIntro": "阿瓜多《练习曲第 20 号》是一部极为扎实的多声部耐力杰作。在温润舒缓的 G 大调行板中，五百八十余音符密集分布着二百二十四处双音及三声部和弦落点（七十六处达三声部），如绵密的巴洛克圣咏般锤炼吉他手的和声听觉与持续发声。",
    "practiceTips": [
      "务必分开练习高音旋律与低音进行，确保整首厚实织体中始终有清晰的方向感。",
      "利用左手未变动手指作为支点完成下一拍的转换，杜绝频繁断开的音响缝隙。",
      "每弹完两句主动检查右手肩颈是否下沉放松，保证柔美行板全程温润如水。"
    ]
  },
  {
    "id": "get-carulli-prelude-01",
    "slug": "carulli-prelude-no1-guitar",
    "instrument": "guitar",
    "titleZh": "卡鲁利前奏曲 No. 1（C 大调）",
    "titleEn": "Carulli Prelude No. 1 in C Major",
    "composer": "费尔南多·卡鲁利 Ferdinando Carulli",
    "category": "etude",
    "difficulty": 3,
    "difficultyLabel": "3 级",
    "bpm": 92,
    "tempoMarking": "Andantino",
    "timeSignature": {
      "numerator": 4,
      "denominator": 4
    },
    "keySignature": {
      "tonic": "C",
      "mode": "major",
      "sharps": 0,
      "labelZh": "C 大调",
      "labelEn": "C Major"
    },
    "totalBeats": 47,
    "noteCount": 183,
    "description": "经典 C 大调热身分解和弦前奏曲，以清澈透明的和声拱形建立标准右手琶音手感。",
    "techniqueFocus": [
      "C 大调标准分解和弦",
      "低音与高音无缝衔接",
      "温和渐强渐弱呼吸"
    ],
    "accentColor": "#e11d48",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-carulli-prelude-01.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 80,
    "names": {
      "popular": [
        "卡鲁利前奏曲 No. 1",
        "Carulli Prelude No. 1 in C Major"
      ],
      "officialZh": "卡鲁利前奏曲 No. 1（C 大调）",
      "officialEn": "Carulli Prelude No. 1 in C Major",
      "original": "Carulli Prelude No. 1 in C Major",
      "originalLang": "English",
      "catalogOpus": "Prelude No. 1 (Op. 114)"
    },
    "year": "1816",
    "eraOrStyle": "早期古典吉他前奏曲 · Early Classical Guitar Prelude",
    "detailedIntro": "费尔南多·卡鲁利是 19 世纪巴黎最负盛名的吉他教育家，其前奏曲集至今仍是全球课堂热身必备。这首 C 大调第一号前奏曲以舒展透明的分解和弦勾勒经典的属主循环，让演奏者在上台前迅速找回温暖圆润的右手触弦状态。",
    "practiceTips": [
      "左手提前按稳每小节的完整和弦，让前后音符像竖琴一样交融共振。",
      "右手拇指低音保持稳健饱满，高音 i/m/a 顺次轻盈滑动。",
      "依据和声张力在中段渐强、尾声渐弱，让简短前奏曲富于呼吸感。"
    ]
  },
  {
    "id": "get-carulli-prelude-02",
    "slug": "carulli-prelude-no2-guitar",
    "instrument": "guitar",
    "titleZh": "卡鲁利前奏曲 No. 2（C 大调）",
    "titleEn": "Carulli Prelude No. 2 in C Major",
    "composer": "费尔南多·卡鲁利 Ferdinando Carulli",
    "category": "etude",
    "difficulty": 3,
    "difficultyLabel": "3 级",
    "bpm": 92,
    "tempoMarking": "Moderato",
    "timeSignature": {
      "numerator": 4,
      "denominator": 4
    },
    "keySignature": {
      "tonic": "C",
      "mode": "major",
      "sharps": 0,
      "labelZh": "C 大调",
      "labelEn": "C Major"
    },
    "totalBeats": 62,
    "noteCount": 184,
    "description": "轻盈优雅的 C 大调和声跑动前奏曲，尾声以饱满的四声部终止和弦圆满收束。",
    "techniqueFocus": [
      "连续均匀分解音型",
      "左手把位简洁保留",
      "四声部收束平衡"
    ],
    "accentColor": "#be123c",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-carulli-prelude-02.json",
    "maxPolyphony": 4,
    "chordCount": 1,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 76,
    "names": {
      "popular": [
        "卡鲁利前奏曲 No. 2",
        "Carulli Prelude No. 2 in C Major"
      ],
      "officialZh": "卡鲁利前奏曲 No. 2（C 大调）",
      "officialEn": "Carulli Prelude No. 2 in C Major",
      "original": "Carulli Prelude No. 2 in C Major",
      "originalLang": "English",
      "catalogOpus": "Prelude No. 2 (Op. 114)"
    },
    "year": "1816",
    "eraOrStyle": "早期古典吉他前奏曲 · Early Classical Guitar Prelude",
    "detailedIntro": "第二号前奏曲延续清晰的 C 大调第一把位框架，将琶音方向与音程跨度加以变化，并以饱满的四声部主和弦利落收尾。它是训练右手在不同琴弦组合间保持统一音色的绝佳每日小品。",
    "practiceTips": [
      "留意右手食指与中指在换弦时是否出现音量不均，放慢速度逐音聆听校验。",
      "保持手指尖圆润贴近弦面，杜绝不必要的指甲勾擦杂音。",
      "结尾四声部主和弦用温和均等的力度同时释放，带来庄重清澈的结束感。"
    ]
  },
  {
    "id": "get-carulli-prelude-05",
    "slug": "carulli-prelude-no5-guitar",
    "instrument": "guitar",
    "titleZh": "卡鲁利前奏曲 No. 5（a 小调）",
    "titleEn": "Carulli Prelude No. 5 in A Minor",
    "composer": "费尔南多·卡鲁利 Ferdinando Carulli",
    "category": "etude",
    "difficulty": 4,
    "difficultyLabel": "4 级",
    "bpm": 92,
    "tempoMarking": "Andante espressivo",
    "timeSignature": {
      "numerator": 4,
      "denominator": 4
    },
    "keySignature": {
      "tonic": "A",
      "mode": "minor",
      "sharps": 0,
      "labelZh": "a 小调",
      "labelEn": "A Minor"
    },
    "totalBeats": 50,
    "noteCount": 197,
    "description": "沉郁流畅的 a 小调分解前奏曲，借由连续十六分感流动营造细腻的夜曲氛围。",
    "techniqueFocus": [
      "a 小调情感色彩",
      "跨弦琶音均匀连奏",
      "半音过渡精准度"
    ],
    "accentColor": "#9f1239",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-carulli-prelude-05.json",
    "maxPolyphony": 2,
    "chordCount": 2,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 79,
    "names": {
      "popular": [
        "卡鲁利前奏曲 No. 5",
        "Carulli Prelude No. 5 in A Minor"
      ],
      "officialZh": "卡鲁利前奏曲 No. 5（a 小调）",
      "officialEn": "Carulli Prelude No. 5 in A Minor",
      "original": "Carulli Prelude No. 5 in A Minor",
      "originalLang": "English",
      "catalogOpus": "Prelude No. 5 (Op. 114)"
    },
    "year": "1816",
    "eraOrStyle": "早期古典吉他前奏曲 · Early Classical Guitar Prelude",
    "detailedIntro": "第五号前奏曲转入富于戏剧张力的 a 小调，近二百个音符以起伏跌宕的分解织体铺展开来，在属七和弦与导音张力间营造出经典的浪漫前夜气氛。十分适合打磨小调表现力与手指连续耐力。",
    "practiceTips": [
      "稍微把右手移向指板尾端拨奏，能立刻激发 a 小调深邃温柔的共鸣光泽。",
      "留意升 G 导音与低音 A 的呼应，避免左手在属和弦处按弦过松导致发虚。",
      "以每两小节一次起伏做渐强渐弱处理，令简短的小调前奏曲极具感染力。"
    ]
  },
  {
    "id": "get-carulli-prelude-07",
    "slug": "carulli-prelude-no7-guitar",
    "instrument": "guitar",
    "titleZh": "卡鲁利前奏曲 No. 7（G 大调）",
    "titleEn": "Carulli Prelude No. 7 in G Major",
    "composer": "费尔南多·卡鲁利 Ferdinando Carulli",
    "category": "etude",
    "difficulty": 4,
    "difficultyLabel": "4 级",
    "bpm": 92,
    "tempoMarking": "Allegretto",
    "timeSignature": {
      "numerator": 4,
      "denominator": 4
    },
    "keySignature": {
      "tonic": "G",
      "mode": "major",
      "sharps": 1,
      "labelZh": "G 大调 (1♯)",
      "labelEn": "G Major (1♯)"
    },
    "totalBeats": 54,
    "noteCount": 205,
    "description": "光彩开阔的 G 大调前奏曲，以清澈的快速琶音串联两处震撼饱满的六弦满把位主和弦。",
    "techniqueFocus": [
      "六弦满把位主和弦",
      "G 大调宽广共鸣",
      "琶音与和弦衔接"
    ],
    "accentColor": "#e11d48",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-carulli-prelude-07.json",
    "maxPolyphony": 6,
    "chordCount": 2,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 78,
    "names": {
      "popular": [
        "卡鲁利前奏曲 No. 7",
        "Carulli Prelude No. 7 in G Major"
      ],
      "officialZh": "卡鲁利前奏曲 No. 7（G 大调）",
      "officialEn": "Carulli Prelude No. 7 in G Major",
      "original": "Carulli Prelude No. 7 in G Major",
      "originalLang": "English",
      "catalogOpus": "Prelude No. 7 (Op. 114)"
    },
    "year": "1816",
    "eraOrStyle": "早期古典吉他前奏曲 · Early Classical Guitar Prelude",
    "detailedIntro": "第七号前奏曲步入明亮辉煌的 G 大调，在流动轻盈的分解音型之外更亮出两处满六弦和弦！这既是对开放和弦六根琴弦共鸣平衡的绝佳检验，也带来宛如音乐会定调序曲般的爽朗气度。",
    "practiceTips": [
      "弹奏六弦满把位和弦时可尝试柔和的拇指扫奏或快速滚奏，避免高音一弦刺耳突兀。",
      "分解段落维持均匀轻快的指法节奏，切勿在临近大终止和弦时仓促抢拍。",
      "确保左手按压 G 大调低音 G 时指尖竖直，避免误碰五弦空弦或相邻弦。"
    ]
  },
  {
    "id": "get-carulli-etude-op241-57",
    "slug": "carulli-op241-no57-guitar",
    "instrument": "guitar",
    "titleZh": "卡鲁利练习曲 Op. 241 No. 57（A 大调）",
    "titleEn": "Carulli Study Op. 241 No. 57 in A Major",
    "composer": "费尔南多·卡鲁利 Ferdinando Carulli",
    "category": "etude",
    "difficulty": 5,
    "difficultyLabel": "5 级",
    "bpm": 64,
    "tempoMarking": "Andante con moto",
    "timeSignature": {
      "numerator": 4,
      "denominator": 4
    },
    "keySignature": {
      "tonic": "A",
      "mode": "major",
      "sharps": 3,
      "labelZh": "A 大调 (3♯)",
      "labelEn": "A Major (3♯)"
    },
    "totalBeats": 198,
    "noteCount": 812,
    "description": "《卡鲁利吉他教程》Op. 241 终卷重量级练习，八百余音符融汇五十处双至四声部和弦。",
    "techniqueFocus": [
      "八百音级长篇耐力",
      "五十处和弦清晰衔接",
      "A 大调把位切换"
    ],
    "accentColor": "#be123c",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-carulli-etude-op241-57.json",
    "maxPolyphony": 4,
    "chordCount": 50,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 80,
    "names": {
      "popular": [
        "卡鲁利练习曲 Op. 241 No. 57",
        "Carulli Study Op. 241 No. 57 in A Major"
      ],
      "officialZh": "卡鲁利练习曲 Op. 241 No. 57（A 大调）",
      "officialEn": "Carulli Study Op. 241 No. 57 in A Major",
      "original": "Carulli Study Op. 241 No. 57 in A Major",
      "originalLang": "English",
      "catalogOpus": "Op. 241 No. 57"
    },
    "year": "1825",
    "eraOrStyle": "早期古典吉他练习曲 · Early Classical Guitar Etude",
    "detailedIntro": "选自卡鲁利经典《吉他教程》Op. 241 后期进阶卷的第 57 号练习曲，篇幅宏阔（逾八百一十个音符），在明亮的 A 大调中将流动琶音、级进音阶与五十处双至四声部和弦完美融合，是迈向索尔与卡尔卡西中阶练习曲的完美阶梯。",
    "practiceTips": [
      "将长篇作品划分为 A-B-A 几个大段落逐一巩固，关注每段结尾处和声转折的精准度。",
      "右手在持续分解与四声部柱式和弦之间自如切换，保持手腕轻盈不僵硬。",
      "用节拍器保持优雅稳健的流动行板，在长乐句中适当微调音色冷暖避免平淡。"
    ]
  }
];
