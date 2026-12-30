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
    "composer": "马特奥·卡尔卡西 Matteo Carcassi",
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
    "description": "卡尔卡西《25 首练习曲》Op. 60 第一首，C 大调快板，交替训练音阶跑动与分解和声。",
    "techniqueFocus": [
      "i/m 交替音阶",
      "低音保持",
      "四声部收束"
    ],
    "accentColor": "#d97706",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-carcassi-op60-01.json",
    "maxPolyphony": 4,
    "chordCount": 9,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 90,
    "names": {
      "popular": [
        "卡尔卡西练习曲 Op. 60 No. 1",
        "Carcassi Etude Op. 60 No. 1 in C Major"
      ],
      "officialZh": "卡尔卡西练习曲 Op. 60 No. 1（C 大调）",
      "officialEn": "Carcassi Etude Op. 60 No. 1 in C Major",
      "original": "25 Études mélodiques et progressives, Op. 60 n° 1",
      "originalLang": "French",
      "catalogOpus": "Op. 60 No. 1"
    },
    "year": "1851",
    "eraOrStyle": "浪漫早期古典吉他练习曲 · Early Romantic Guitar Etude",
    "detailedIntro": "作为马特奥·卡尔卡西《25 首旋律与渐进练习曲》（Op. 60）的第一首，本作采用 C 大调 4/4 拍快板，共 339 个音符、9 处和弦落点，最高四声部。乐曲将单音阶跑动与低音伴奏分解音型交替编排，用于建立清晰的右手触弦与左手指板定位。",
    "practiceTips": [
      "连续八分音符音阶保持右手 i、m 严格交替，避免换弦时强弱突跳。",
      "低音与高音交错时，右手拇指 p 稳住和声根音，确保声部清晰。",
      "先以每分钟 84 拍慢练过渡到高把位的指型转换，熟练后再提至快板。"
    ]
  },
  {
    "id": "get-carcassi-op60-02",
    "slug": "carcassi-op60-no2-guitar",
    "instrument": "guitar",
    "titleZh": "卡尔卡西练习曲 Op. 60 No. 2（a 小调）",
    "titleEn": "Carcassi Etude Op. 60 No. 2 in A Minor",
    "composer": "马特奥·卡尔卡西 Matteo Carcassi",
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
    "description": "卡尔卡西 Op. 60 第二首，a 小调 4/4 拍中板，以连续琶音练习右手均匀与内声部。",
    "techniqueFocus": [
      "p-i-m-a 琶音",
      "旋律指突出",
      "保留指控制"
    ],
    "accentColor": "#b45309",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-carcassi-op60-02.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 78,
    "names": {
      "popular": [
        "卡尔卡西练习曲 Op. 60 No. 2",
        "Carcassi Etude Op. 60 No. 2 in A Minor"
      ],
      "officialZh": "卡尔卡西练习曲 Op. 60 No. 2（a 小调）",
      "officialEn": "Carcassi Etude Op. 60 No. 2 in A Minor",
      "original": "25 Études mélodiques et progressives, Op. 60 n° 2",
      "originalLang": "French",
      "catalogOpus": "Op. 60 No. 2"
    },
    "year": "1851",
    "eraOrStyle": "浪漫早期古典吉他练习曲 · Early Romantic Guitar Etude",
    "detailedIntro": "本作采用 a 小调 4/4 拍中板，共 366 个音符，全曲以连续分解琶音构成，没有柱式和弦。和弦在第一把位与小幅换把间转换，重点练习左手预按保留指以及突出内声部旋律线条。",
    "practiceTips": [
      "提前将整小节和弦指型预按在指板上，使相邻音符自然延续共鸣。",
      "右手保持 p-i-m-a 弧形稳定，靠近音孔中心偏后位置拨弦。",
      "先单独哼出每组琶音的最高音或低音走向，再回到完整织体中突出。"
    ]
  },
  {
    "id": "get-carcassi-op60-03",
    "slug": "carcassi-op60-no3-guitar",
    "instrument": "guitar",
    "titleZh": "卡尔卡西练习曲 Op. 60 No. 3（A 大调）",
    "titleEn": "Carcassi Etude Op. 60 No. 3 in A Major",
    "composer": "马特奥·卡尔卡西 Matteo Carcassi",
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
    "description": "卡尔卡西 Op. 60 第三首，A 大调 4/4 拍小行板，用分解伴奏托起高音旋律。",
    "techniqueFocus": [
      "高音旋律突出",
      "无名指 a 控制",
      "A 大调换把"
    ],
    "accentColor": "#059669",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-carcassi-op60-03.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 90,
    "names": {
      "popular": [
        "卡尔卡西练习曲 Op. 60 No. 3",
        "Carcassi Etude Op. 60 No. 3 in A Major"
      ],
      "officialZh": "卡尔卡西练习曲 Op. 60 No. 3（A 大调）",
      "officialEn": "Carcassi Etude Op. 60 No. 3 in A Major",
      "original": "25 Études mélodiques et progressives, Op. 60 n° 3",
      "originalLang": "French",
      "catalogOpus": "Op. 60 No. 3"
    },
    "year": "1851",
    "eraOrStyle": "浪漫早期古典吉他练习曲 · Early Romantic Guitar Etude",
    "detailedIntro": "本作采用 A 大调 4/4 拍小行板，共 276 个音符，全曲以分解音型编排。卡尔卡西把轻伴奏放在低中音弦上，让一、二弦承载连续旋律，适合练习右手无名指 a 的独立发声与伴奏音量平衡。",
    "practiceTips": [
      "高音旋律用稍实的靠弦或清晰勾弦弹出，内声部伴奏保持轻柔。",
      "右手拇指 p 在 A、E、D 弦间交替时及时止音，防止不同和声低音叠响。",
      "在升记号较多的换把处提前规划共同保留指，保持乐句连贯。"
    ]
  },
  {
    "id": "get-carcassi-op60-04",
    "slug": "carcassi-op60-no4-guitar",
    "instrument": "guitar",
    "titleZh": "卡尔卡西练习曲 Op. 60 No. 4（D 大调）",
    "titleEn": "Carcassi Etude Op. 60 No. 4 in D Major",
    "composer": "马特奥·卡尔卡西 Matteo Carcassi",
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
    "description": "卡尔卡西 Op. 60 第四首，D 大调 2/4 拍小快板，专攻左手击弦与勾弦圆滑音。",
    "techniqueFocus": [
      "左手击弦勾弦",
      "跨弦圆滑音",
      "2/4 拍律动"
    ],
    "accentColor": "#0284c7",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-carcassi-op60-04.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 53,
    "names": {
      "popular": [
        "卡尔卡西练习曲 Op. 60 No. 4",
        "Carcassi Etude Op. 60 No. 4 in D Major"
      ],
      "officialZh": "卡尔卡西练习曲 Op. 60 No. 4（D 大调）",
      "officialEn": "Carcassi Etude Op. 60 No. 4 in D Major",
      "original": "25 Études mélodiques et progressives, Op. 60 n° 4",
      "originalLang": "French",
      "catalogOpus": "Op. 60 No. 4"
    },
    "year": "1851",
    "eraOrStyle": "浪漫早期古典吉他练习曲 · Early Romantic Guitar Etude",
    "detailedIntro": "本作采用 D 大调 2/4 拍小快板，共 273 个音符，重点训练左手圆滑音（ligado）。几乎每小节都包含两音或三音的击弦、勾弦动机，并与低音拍点配合，用于提高左手手指独立性与节奏均匀度。",
    "practiceTips": [
      "勾弦时手指向掌心斜下方拨离琴弦，避免直上直下抬指导致副音发虚。",
      "击弦落点紧贴品丝后侧，保证音高准确、时值均匀不抢拍。",
      "每小节强拍低音保持清晰稳定，支撑 2/4 拍轻快节奏。"
    ]
  },
  {
    "id": "get-carcassi-op60-05",
    "slug": "carcassi-op60-no5-guitar",
    "instrument": "guitar",
    "titleZh": "卡尔卡西练习曲 Op. 60 No. 5（G 大调）",
    "titleEn": "Carcassi Etude Op. 60 No. 5 in G Major",
    "composer": "马特奥·卡尔卡西 Matteo Carcassi",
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
    "description": "卡尔卡西 Op. 60 第五首，G 大调 2/4 拍中板，柱式和弦与分解织体交替，含六弦和弦。",
    "techniqueFocus": [
      "六弦和弦拨奏",
      "低音音阶线条",
      "三把位衔接"
    ],
    "accentColor": "#16a34a",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-carcassi-op60-05.json",
    "maxPolyphony": 6,
    "chordCount": 42,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 57,
    "names": {
      "popular": [
        "卡尔卡西练习曲 Op. 60 No. 5",
        "Carcassi Etude Op. 60 No. 5 in G Major"
      ],
      "officialZh": "卡尔卡西练习曲 Op. 60 No. 5（G 大调）",
      "officialEn": "Carcassi Etude Op. 60 No. 5 in G Major",
      "original": "25 Études mélodiques et progressives, Op. 60 n° 5",
      "originalLang": "French",
      "catalogOpus": "Op. 60 No. 5"
    },
    "year": "1851",
    "eraOrStyle": "浪漫早期古典吉他练习曲 · Early Romantic Guitar Etude",
    "detailedIntro": "本作采用 G 大调 2/4 拍中板，共 345 个音符、42 处多音落点，最高达六弦满把位和弦。低音弦与高音弦交替承担旋律线条，重点训练在分解音型与柱式和弦间平稳切换。",
    "practiceTips": [
      "弹奏四至六弦和弦前先确认各指贴合弦面，从掌关节自然内收发力。",
      "留意低音声部的级进走向，让拇指 p 的线条保持连续清晰。",
      "将和弦切换最密集的乐句拆出做无声换指慢练，熟记指型后再提速。"
    ]
  },
  {
    "id": "get-carcassi-op60-06",
    "slug": "carcassi-op60-no6-guitar",
    "instrument": "guitar",
    "titleZh": "卡尔卡西练习曲 Op. 60 No. 6（C 大调）",
    "titleEn": "Carcassi Etude Op. 60 No. 6 in C Major",
    "composer": "马特奥·卡尔卡西 Matteo Carcassi",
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
    "description": "卡尔卡西 Op. 60 第六首，C 大调 4/4 拍中板，含 92 处多音和弦，最高五声部。",
    "techniqueFocus": [
      "拇指低音旋律",
      "五弦和弦换型",
      "声部独立控制"
    ],
    "accentColor": "#d97706",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-carcassi-op60-06.json",
    "maxPolyphony": 5,
    "chordCount": 92,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 46,
    "names": {
      "popular": [
        "卡尔卡西练习曲 Op. 60 No. 6",
        "Carcassi Etude Op. 60 No. 6 in C Major"
      ],
      "officialZh": "卡尔卡西练习曲 Op. 60 No. 6（C 大调）",
      "officialEn": "Carcassi Etude Op. 60 No. 6 in C Major",
      "original": "25 Études mélodiques et progressives, Op. 60 n° 6",
      "originalLang": "French",
      "catalogOpus": "Op. 60 No. 6"
    },
    "year": "1851",
    "eraOrStyle": "浪漫早期古典吉他练习曲 · Early Romantic Guitar Etude",
    "detailedIntro": "本作回到 C 大调 4/4 拍中板，共 426 个音符、92 处和弦落点，最高达五声部。分解音型与厚实柱式和弦频繁交错，重点锻炼拇指 p 弹奏低音旋律时的独立性以及高音长音保持能力。",
    "practiceTips": [
      "区分低音旋律音与伴奏音的触弦深度，让拇指线条清晰突出。",
      "五声部跨度切换时先稳住低音根指，其余手指随手腕微调落位。",
      "分段检查右手手腕高度，防止大跨度低音拨弦时手掌向外翻转。"
    ]
  },
  {
    "id": "get-carcassi-op60-07",
    "slug": "carcassi-op60-no7-guitar",
    "instrument": "guitar",
    "titleZh": "卡尔卡西练习曲 Op. 60 No. 7（a 小调）",
    "titleEn": "Carcassi Etude Op. 60 No. 7 in A Minor",
    "composer": "马特奥·卡尔卡西 Matteo Carcassi",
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
    "description": "卡尔卡西 Op. 60 第七首，a 小调 4/4 拍快板，以快速同音反复训练右手轮指。",
    "techniqueFocus": [
      "同音反复轮指",
      "低音旋律分离",
      "腕部放松"
    ],
    "accentColor": "#dc2626",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-carcassi-op60-07.json",
    "maxPolyphony": 2,
    "chordCount": 2,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 91,
    "names": {
      "popular": [
        "卡尔卡西练习曲 Op. 60 No. 7",
        "Carcassi Etude Op. 60 No. 7 in A Minor"
      ],
      "officialZh": "卡尔卡西练习曲 Op. 60 No. 7（a 小调）",
      "officialEn": "Carcassi Etude Op. 60 No. 7 in A Minor",
      "original": "25 Études mélodiques et progressives, Op. 60 n° 7",
      "originalLang": "French",
      "catalogOpus": "Op. 60 No. 7"
    },
    "year": "1851",
    "eraOrStyle": "浪漫早期古典吉他练习曲 · Early Romantic Guitar Etude",
    "detailedIntro": "本作采用 a 小调 4/4 拍快板，共 435 个音符，是吉他练习曲中常见的同音快速反复（震音准备）练习。高音声部在第一弦上连续快速重复，低音声部每拍稳定推进，考验右手手指均匀度与耐力。",
    "practiceTips": [
      "固定反复音的右手组合（如 m-i 或 a-m-i），用慢速节拍器对齐音量与间距。",
      "每次拨弦后手指迅速放松回位，避免耸肩或前臂持续紧绷。",
      "在乐句间隙与终止和弦处主动卸力，减轻持续拨奏带来的疲劳。"
    ]
  },
  {
    "id": "get-carcassi-op60-08",
    "slug": "carcassi-op60-no8-guitar",
    "instrument": "guitar",
    "titleZh": "卡尔卡西练习曲 Op. 60 No. 8（E 大调）",
    "titleEn": "Carcassi Etude Op. 60 No. 8 in E Major",
    "composer": "马特奥·卡尔卡西 Matteo Carcassi",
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
    "description": "卡尔卡西 Op. 60 第八首，E 大调 2/4 拍中板，集中练习四升号把位上的圆滑音。",
    "techniqueFocus": [
      "E 大调指型",
      "下行勾弦控制",
      "分句延音处理"
    ],
    "accentColor": "#7c3aed",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-carcassi-op60-08.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 45,
    "names": {
      "popular": [
        "卡尔卡西练习曲 Op. 60 No. 8",
        "Carcassi Etude Op. 60 No. 8 in E Major"
      ],
      "officialZh": "卡尔卡西练习曲 Op. 60 No. 8（E 大调）",
      "officialEn": "Carcassi Etude Op. 60 No. 8 in E Major",
      "original": "25 Études mélodiques et progressives, Op. 60 n° 8",
      "originalLang": "French",
      "catalogOpus": "Op. 60 No. 8"
    },
    "year": "1851",
    "eraOrStyle": "浪漫早期古典吉他练习曲 · Early Romantic Guitar Etude",
    "detailedIntro": "本作采用 E 大调 2/4 拍中板，共 183 个音符，虽然篇幅精简，但密集安排了跨弦与四升号把位上的圆滑音。重点在于用精准的指尖动作避免误碰空弦，使半音进行干净连贯。",
    "practiceTips": [
      "核对升 F、升 C、升 G、升 D 指位，在一至四把位过渡时防止碰响邻弦。",
      "控制勾弦音量与主音接近，不要出现一强一弱的突兀反差。",
      "乐句结尾适当保留半拍共鸣再换把，避免声音突然截断。"
    ]
  },
  {
    "id": "get-carcassi-op60-09",
    "slug": "carcassi-op60-no9-guitar",
    "instrument": "guitar",
    "titleZh": "卡尔卡西练习曲 Op. 60 No. 9（A 大调）",
    "titleEn": "Carcassi Etude Op. 60 No. 9 in A Major",
    "composer": "马特奥·卡尔卡西 Matteo Carcassi",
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
    "description": "卡尔卡西 Op. 60 第九首，A 大调 4/4 拍小快板，含 830 音符与 101 处多音和弦。",
    "techniqueFocus": [
      "长串圆滑音",
      "高把位双音",
      "优雅分句"
    ],
    "accentColor": "#059669",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-carcassi-op60-09.json",
    "maxPolyphony": 4,
    "chordCount": 101,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 65,
    "names": {
      "popular": [
        "卡尔卡西练习曲 Op. 60 No. 9",
        "Carcassi Etude Op. 60 No. 9 in A Major"
      ],
      "officialZh": "卡尔卡西练习曲 Op. 60 No. 9（A 大调）",
      "officialEn": "Carcassi Etude Op. 60 No. 9 in A Major",
      "original": "25 Études mélodiques et progressives, Op. 60 n° 9",
      "originalLang": "French",
      "catalogOpus": "Op. 60 No. 9"
    },
    "year": "1851",
    "eraOrStyle": "浪漫早期古典吉他练习曲 · Early Romantic Guitar Etude",
    "detailedIntro": "本作标注“优美的小快板”，采用 A 大调 4/4 拍，共 830 个音符、101 处双音至四声部和弦。全曲篇幅较长，将连续上下行圆滑音与舞曲式双音和弦伴奏结合，综合考验双手敏捷度与节奏控制。",
    "practiceTips": [
      "连续击勾音段落适当减轻左手拇指握力，保持手指起落灵活。",
      "跳进的双音与和弦提前用视线定位品位，保持右手姿态稳定。",
      "先保证圆滑音颗粒清晰、拍子准确，不要一味追求过快速度。"
    ]
  },
  {
    "id": "get-carcassi-op60-10",
    "slug": "carcassi-op60-no10-guitar",
    "instrument": "guitar",
    "titleZh": "卡尔卡西练习曲 Op. 60 No. 10（D 大调）",
    "titleEn": "Carcassi Etude Op. 60 No. 10 in D Major",
    "composer": "马特奥·卡尔卡西 Matteo Carcassi",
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
    "description": "卡尔卡西 Op. 60 第十首，D 大调 3/8 拍小快板，含 115 处双音与三声部和弦。",
    "techniqueFocus": [
      "3/8 拍律动",
      "连续平行双音",
      "击勾音衔接"
    ],
    "accentColor": "#0284c7",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-carcassi-op60-10.json",
    "maxPolyphony": 3,
    "chordCount": 115,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 48,
    "names": {
      "popular": [
        "卡尔卡西练习曲 Op. 60 No. 10",
        "Carcassi Etude Op. 60 No. 10 in D Major"
      ],
      "officialZh": "卡尔卡西练习曲 Op. 60 No. 10（D 大调）",
      "officialEn": "Carcassi Etude Op. 60 No. 10 in D Major",
      "original": "25 Études mélodiques et progressives, Op. 60 n° 10",
      "originalLang": "French",
      "catalogOpus": "Op. 60 No. 10"
    },
    "year": "1851",
    "eraOrStyle": "浪漫早期古典吉他练习曲 · Early Romantic Guitar Etude",
    "detailedIntro": "本作采用 D 大调 3/8 拍小快板，共 352 个音符、115 处双音与三声部和弦，配合装饰性的击弦与勾弦，重点训练三拍子轻快律动与高把位平行三度双音的干净切换。",
    "practiceTips": [
      "突出每小节第一拍，第二、三拍伴奏音收轻收短。",
      "同步拨奏双音时确保两指发力角度一致，避免音头前后错开。",
      "平行三度换把时利用共同琴弦做引导滑动，减少断音。"
    ]
  },
  {
    "id": "get-carcassi-op60-11",
    "slug": "carcassi-op60-no11-guitar",
    "instrument": "guitar",
    "titleZh": "卡尔卡西练习曲 Op. 60 No. 11（d 小调）",
    "titleEn": "Carcassi Etude Op. 60 No. 11 in D Minor",
    "composer": "马特奥·卡尔卡西 Matteo Carcassi",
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
    "description": "卡尔卡西 Op. 60 第十一首，d 小调 2/4 拍，强调低音脉冲与反拍高音的切分推进。",
    "techniqueFocus": [
      "d 小调切分",
      "低音跨弦定位",
      "双手同步制动"
    ],
    "accentColor": "#b91c1c",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-carcassi-op60-11.json",
    "maxPolyphony": 2,
    "chordCount": 1,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 57,
    "names": {
      "popular": [
        "卡尔卡西练习曲 Op. 60 No. 11",
        "Carcassi Etude Op. 60 No. 11 in D Minor"
      ],
      "officialZh": "卡尔卡西练习曲 Op. 60 No. 11（d 小调）",
      "officialEn": "Carcassi Etude Op. 60 No. 11 in D Minor",
      "original": "25 Études mélodiques et progressives, Op. 60 n° 11",
      "originalLang": "French",
      "catalogOpus": "Op. 60 No. 11"
    },
    "year": "1851",
    "eraOrStyle": "浪漫早期古典吉他练习曲 · Early Romantic Guitar Etude",
    "detailedIntro": "本作标注“激动地”（Agitato），采用 d 小调 2/4 拍，共 225 个音符。乐曲通过急促交替的低音与高音分解音型配合半音化属七和弦，训练在严格拍子下的张力控制与止音技巧。",
    "practiceTips": [
      "先分别练熟低音推进线与高音反拍回应，明确节奏骨架后再合奏。",
      "遇减七与属七和弦半音走向时保持左手手腕稳定，靠手指伸展覆盖品位。",
      "注意短音与休止符的及时止音，保持急促感但节奏不乱。"
    ]
  },
  {
    "id": "get-carcassi-op60-12",
    "slug": "carcassi-op60-no12-guitar",
    "instrument": "guitar",
    "titleZh": "卡尔卡西练习曲 Op. 60 No. 12（d 小调）",
    "titleEn": "Carcassi Etude Op. 60 No. 12 in D Minor",
    "composer": "马特奥·卡尔卡西 Matteo Carcassi",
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
    "description": "卡尔卡西 Op. 60 第十二首，d 小调 4/4 拍行板，以宽音域跨弦琶音训练把位转换。",
    "techniqueFocus": [
      "跨弦琶音流畅",
      "半音转调定位",
      "强弱起伏"
    ],
    "accentColor": "#991b1b",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-carcassi-op60-12.json",
    "maxPolyphony": 2,
    "chordCount": 3,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 53,
    "names": {
      "popular": [
        "卡尔卡西练习曲 Op. 60 No. 12",
        "Carcassi Etude Op. 60 No. 12 in D Minor"
      ],
      "officialZh": "卡尔卡西练习曲 Op. 60 No. 12（d 小调）",
      "officialEn": "Carcassi Etude Op. 60 No. 12 in D Minor",
      "original": "25 Études mélodiques et progressives, Op. 60 n° 12",
      "originalLang": "French",
      "catalogOpus": "Op. 60 No. 12"
    },
    "year": "1851",
    "eraOrStyle": "浪漫早期古典吉他练习曲 · Early Romantic Guitar Etude",
    "detailedIntro": "本作标注“稍快的行板”，采用 d 小调 4/4 拍，共 317 个音符、3 处双音。琶音从四五六低音弦跨越两个八度以上连贯上行到高音弦，用于训练左手把位转换与长乐句强弱控制。",
    "practiceTips": [
      "右手跨弦上行时保持掌心稳定，不要为了够高音弦而提前抬腕。",
      "宽音程和弦尽量保留根音手指不离弦，延续小节和声支撑。",
      "以四小节为一个乐句单位安排渐强渐弱，避免平铺直叙。"
    ]
  },
  {
    "id": "get-carcassi-op60-13",
    "slug": "carcassi-op60-no13-guitar",
    "instrument": "guitar",
    "titleZh": "卡尔卡西练习曲 Op. 60 No. 13（A 大调）",
    "titleEn": "Carcassi Etude Op. 60 No. 13 in A Major",
    "composer": "马特奥·卡尔卡西 Matteo Carcassi",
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
    "description": "卡尔卡西 Op. 60 第十三首，A 大调 2/4 拍行板，训练连续右手琶音均匀与内声部歌唱。",
    "techniqueFocus": [
      "p-i-m-a 琶音",
      "旋律重音控制",
      "弱音稳定性"
    ],
    "accentColor": "#059669",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-carcassi-op60-13.json",
    "maxPolyphony": 4,
    "chordCount": 3,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 62,
    "names": {
      "popular": [
        "卡尔卡西练习曲 Op. 60 No. 13",
        "Carcassi Etude Op. 60 No. 13 in A Major"
      ],
      "officialZh": "卡尔卡西练习曲 Op. 60 No. 13（A 大调）",
      "officialEn": "Carcassi Etude Op. 60 No. 13 in A Major",
      "original": "25 Études mélodiques et progressives, Op. 60 n° 13",
      "originalLang": "French",
      "catalogOpus": "Op. 60 No. 13"
    },
    "year": "1851",
    "eraOrStyle": "浪漫早期古典吉他练习曲 · Early Romantic Guitar Etude",
    "detailedIntro": "作为 Op. 60 下半部开篇，本作采用 A 大调 2/4 拍行板，共 336 个音符、3 处和弦，最高四声部。右手连续在相邻四根弦间拨奏分解音型，左手指位转换紧凑，适合打磨起音均匀度与音色洁净度。",
    "practiceTips": [
      "触弦前可做贴弦准备（植指练习），使每个分解音起音清晰稳定。",
      "左手换把时先垂直抬离弦面再移动，尽量减少摩擦杂音。",
      "适当突出强拍上的旋律音，避免把全曲弹成毫无起伏的练习音流。"
    ]
  },
  {
    "id": "get-carcassi-op60-14",
    "slug": "carcassi-op60-no14-guitar",
    "instrument": "guitar",
    "titleZh": "卡尔卡西练习曲 Op. 60 No. 14（D 大调）",
    "titleEn": "Carcassi Etude Op. 60 No. 14 in D Major",
    "composer": "马特奥·卡尔卡西 Matteo Carcassi",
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
    "description": "卡尔卡西 Op. 60 第十四首，D 大调 2/4 拍小快板，结合级进音阶与 39 处多音和弦。",
    "techniqueFocus": [
      "D 大调音阶",
      "双至三音过渡",
      "高把位音准"
    ],
    "accentColor": "#0284c7",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-carcassi-op60-14.json",
    "maxPolyphony": 4,
    "chordCount": 39,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 44,
    "names": {
      "popular": [
        "卡尔卡西练习曲 Op. 60 No. 14",
        "Carcassi Etude Op. 60 No. 14 in D Major"
      ],
      "officialZh": "卡尔卡西练习曲 Op. 60 No. 14（D 大调）",
      "officialEn": "Carcassi Etude Op. 60 No. 14 in D Major",
      "original": "25 Études mélodiques et progressives, Op. 60 n° 14",
      "originalLang": "French",
      "catalogOpus": "Op. 60 No. 14"
    },
    "year": "1851",
    "eraOrStyle": "浪漫早期古典吉他练习曲 · Early Romantic Guitar Etude",
    "detailedIntro": "本作标注“中速小快板”，采用 D 大调 2/4 拍，共 342 个音符、39 处双音至四声部和弦。全曲在第一把位与中把位间频繁切换，将音阶跑动与基础和弦衔接结合在同一乐句中。",
    "practiceTips": [
      "快速音阶保持右手拨弦音量一致，换弦时借助手腕小幅平顺移动。",
      "三至四声部终止和弦提前收拢手指角度，突出高音旋律。",
      "慢速反复练习高把位换把节点，稳定后再通篇串联。"
    ]
  },
  {
    "id": "get-carcassi-op60-15",
    "slug": "carcassi-op60-no15-guitar",
    "instrument": "guitar",
    "titleZh": "卡尔卡西练习曲 Op. 60 No. 15（C 大调）",
    "titleEn": "Carcassi Etude Op. 60 No. 15 in C Major",
    "composer": "马特奥·卡尔卡西 Matteo Carcassi",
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
    "description": "卡尔卡西 Op. 60 第十五首，C 大调 4/4 拍中速快板，共 645 音符的连续耐力琶音练习。",
    "techniqueFocus": [
      "长篇琶音耐力",
      "低高音交错",
      "临时转调适应"
    ],
    "accentColor": "#d97706",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-carcassi-op60-15.json",
    "maxPolyphony": 4,
    "chordCount": 4,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 69,
    "names": {
      "popular": [
        "卡尔卡西练习曲 Op. 60 No. 15",
        "Carcassi Etude Op. 60 No. 15 in C Major"
      ],
      "officialZh": "卡尔卡西练习曲 Op. 60 No. 15（C 大调）",
      "officialEn": "Carcassi Etude Op. 60 No. 15 in C Major",
      "original": "25 Études mélodiques et progressives, Op. 60 n° 15",
      "originalLang": "French",
      "catalogOpus": "Op. 60 No. 15"
    },
    "year": "1851",
    "eraOrStyle": "浪漫早期古典吉他练习曲 · Early Romantic Guitar Etude",
    "detailedIntro": "本作采用 C 大调 4/4 拍中速快板，共 645 个音符、4 处和弦落点，最高四声部。全曲以连续波浪式分解音型推进，期间伴有远关系调性过渡，是检验右手持久耐力与手指均匀度的重点练习曲。",
    "practiceTips": [
      "给每拍建立清晰轻盈的拍点重心，避免整小节平推造成手腕疲劳。",
      "预读转调段落中的临时升降号，提前调整左手掌面朝向。",
      "可先以三分之二速度完整弹一遍热身，再逐步提至标定速度。"
    ]
  },
  {
    "id": "get-carcassi-op60-16",
    "slug": "carcassi-op60-no16-guitar",
    "instrument": "guitar",
    "titleZh": "卡尔卡西练习曲 Op. 60 No. 16（F 大调）",
    "titleEn": "Carcassi Etude Op. 60 No. 16 in F Major",
    "composer": "马特奥·卡尔卡西 Matteo Carcassi",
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
    "description": "卡尔卡西 Op. 60 第十六首，F 大调 4/4 拍行板，含 114 处双音与三声部，重点练横按。",
    "techniqueFocus": [
      "F 大调大横按",
      "双音平衡",
      "低音线条延续"
    ],
    "accentColor": "#0d9488",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-carcassi-op60-16.json",
    "maxPolyphony": 3,
    "chordCount": 114,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 60,
    "names": {
      "popular": [
        "卡尔卡西练习曲 Op. 60 No. 16",
        "Carcassi Etude Op. 60 No. 16 in F Major"
      ],
      "officialZh": "卡尔卡西练习曲 Op. 60 No. 16（F 大调）",
      "officialEn": "Carcassi Etude Op. 60 No. 16 in F Major",
      "original": "25 Études mélodiques et progressives, Op. 60 n° 16",
      "originalLang": "French",
      "catalogOpus": "Op. 60 No. 16"
    },
    "year": "1851",
    "eraOrStyle": "浪漫早期古典吉他练习曲 · Early Romantic Guitar Etude",
    "detailedIntro": "本作转入 F 大调 4/4 拍行板，共 280 个音符，含 114 处双音与三声部和弦。全曲大量使用第一把位大横按与降 B 音指型，适合攻克横按耐力与连续三度、六度双音连奏。",
    "practiceTips": [
      "大横按时用食指略微偏外侧贴近品丝发力，借手臂自然重量而非拇指死捏。",
      "双声部演奏时注意突出活动声部，保持长音持续不断。",
      "连续横按间隙适时放松食指半拍，防止左手僵硬酸痛。"
    ]
  },
  {
    "id": "get-carcassi-op60-17",
    "slug": "carcassi-op60-no17-guitar",
    "instrument": "guitar",
    "titleZh": "卡尔卡西练习曲 Op. 60 No. 17（a 小调）",
    "titleEn": "Carcassi Etude Op. 60 No. 17 in A Minor",
    "composer": "马特奥·卡尔卡西 Matteo Carcassi",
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
    "description": "卡尔卡西 Op. 60 第十七首，a 小调 2/4 拍中板，综合训练低音推进、分解与四声部和弦。",
    "techniqueFocus": [
      "内声部层次",
      "跨弦大音程",
      "四声部收束"
    ],
    "accentColor": "#b45309",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-carcassi-op60-17.json",
    "maxPolyphony": 4,
    "chordCount": 24,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 51,
    "names": {
      "popular": [
        "卡尔卡西练习曲 Op. 60 No. 17",
        "Carcassi Etude Op. 60 No. 17 in A Minor"
      ],
      "officialZh": "卡尔卡西练习曲 Op. 60 No. 17（a 小调）",
      "officialEn": "Carcassi Etude Op. 60 No. 17 in A Minor",
      "original": "25 Études mélodiques et progressives, Op. 60 n° 17",
      "originalLang": "French",
      "catalogOpus": "Op. 60 No. 17"
    },
    "year": "1851",
    "eraOrStyle": "浪漫早期古典吉他练习曲 · Early Romantic Guitar Etude",
    "detailedIntro": "本作采用 a 小调 2/4 拍中板，共 368 个音符、24 处双音至四声部和弦。曲中穿插小横按与换把，将低音线条与中高音分解、柱式和弦结合，重点锻炼中速下的声部清晰度。",
    "practiceTips": [
      "确保每小节开头低音根音清晰饱满，与随后轻巧的中高音区分层次。",
      "宽跨度分解音程保持右手贴近弦面，依靠指关节伸展拨弦。",
      "按和声功能归类记忆重复乐句，加快熟谱速度。"
    ]
  },
  {
    "id": "get-carcassi-op60-18",
    "slug": "carcassi-op60-no18-guitar",
    "instrument": "guitar",
    "titleZh": "卡尔卡西练习曲 Op. 60 No. 18（A 大调）",
    "titleEn": "Carcassi Etude Op. 60 No. 18 in A Major",
    "composer": "马特奥·卡尔卡西 Matteo Carcassi",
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
    "description": "卡尔卡西 Op. 60 第十八首，A 大调 6/8 拍小快板，含 36 处多音和弦与平行双音。",
    "techniqueFocus": [
      "6/8 拍律动",
      "平行三度六度",
      "换把降噪"
    ],
    "accentColor": "#059669",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-carcassi-op60-18.json",
    "maxPolyphony": 4,
    "chordCount": 36,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 48,
    "names": {
      "popular": [
        "卡尔卡西练习曲 Op. 60 No. 18",
        "Carcassi Etude Op. 60 No. 18 in A Major"
      ],
      "officialZh": "卡尔卡西练习曲 Op. 60 No. 18（A 大调）",
      "officialEn": "Carcassi Etude Op. 60 No. 18 in A Major",
      "original": "25 Études mélodiques et progressives, Op. 60 n° 18",
      "originalLang": "French",
      "catalogOpus": "Op. 60 No. 18"
    },
    "year": "1851",
    "eraOrStyle": "浪漫早期古典吉他练习曲 · Early Romantic Guitar Etude",
    "detailedIntro": "本作采用 A 大调 6/8 拍小快板，共 283 个音符、36 处双音至四声部和弦。利用 A 大调开放低音 A、E 衔接复拍子旋律与平行双音，适合练习两拍大律动与干净换把。",
    "practiceTips": [
      "以每小节“1、4”两个大拍子带动律动，避免平均重敲六个八分音符。",
      "借助开放弦 A、E 的自然延音衔接左手换把，保持乐句连续。",
      "切换和弦与单音旋律时统一拨弦角度，保持音色一致。"
    ]
  },
  {
    "id": "get-carcassi-op60-19",
    "slug": "carcassi-op60-no19-guitar",
    "instrument": "guitar",
    "titleZh": "卡尔卡西练习曲 Op. 60 No. 19（e 小调）",
    "titleEn": "Carcassi Etude Op. 60 No. 19 in E Minor",
    "composer": "马特奥·卡尔卡西 Matteo Carcassi",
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
    "description": "卡尔卡西 Op. 60 第十九首，e 小调 3/4 拍小快板，以连续分解伴奏衬托高音旋律。",
    "techniqueFocus": [
      "三拍子旋律",
      "e 小调横按",
      "连续琶音呼吸"
    ],
    "accentColor": "#6d28d9",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-carcassi-op60-19.json",
    "maxPolyphony": 4,
    "chordCount": 36,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 75,
    "names": {
      "popular": [
        "卡尔卡西练习曲 Op. 60 No. 19",
        "Carcassi Etude Op. 60 No. 19 in E Minor"
      ],
      "officialZh": "卡尔卡西练习曲 Op. 60 No. 19（e 小调）",
      "officialEn": "Carcassi Etude Op. 60 No. 19 in E Minor",
      "original": "25 Études mélodiques et progressives, Op. 60 n° 19",
      "originalLang": "French",
      "catalogOpus": "Op. 60 No. 19"
    },
    "year": "1851",
    "eraOrStyle": "浪漫早期古典吉他练习曲 · Early Romantic Guitar Etude",
    "detailedIntro": "本作采用 e 小调 3/4 拍中速小快板，共 455 个音符、36 处和弦落点，最高四声部。乐曲将低音、高音旋律与连续分解内声部并列编排，是 Op. 60 中极具代表性的三声部抒情练习。",
    "practiceTips": [
      "清晰区分第一拍低音与顶层旋律，让中间分解伴奏保持柔和背景音量。",
      "右手适当靠近指板方向拨奏，使 e 小调旋律更显温润。",
      "乐句高点处可做小幅速度放松，注意整体三拍子骨架不散。"
    ]
  },
  {
    "id": "get-carcassi-op60-20",
    "slug": "carcassi-op60-no20-guitar",
    "instrument": "guitar",
    "titleZh": "卡尔卡西练习曲 Op. 60 No. 20（A 大调）",
    "titleEn": "Carcassi Etude Op. 60 No. 20 in A Major",
    "composer": "马特奥·卡尔卡西 Matteo Carcassi",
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
    "description": "卡尔卡西 Op. 60 第二十首，A 大调 12/8 拍快板，高音直达 A5 的连续跨弦琶音练习。",
    "techniqueFocus": [
      "12/8 拍琶音",
      "高把位换把",
      "颗粒清晰度"
    ],
    "accentColor": "#047857",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-carcassi-op60-20.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 59,
    "names": {
      "popular": [
        "卡尔卡西练习曲 Op. 60 No. 20",
        "Carcassi Etude Op. 60 No. 20 in A Major"
      ],
      "officialZh": "卡尔卡西练习曲 Op. 60 No. 20（A 大调）",
      "officialEn": "Carcassi Etude Op. 60 No. 20 in A Major",
      "original": "25 Études mélodiques et progressives, Op. 60 n° 20",
      "originalLang": "French",
      "catalogOpus": "Op. 60 No. 20"
    },
    "year": "1851",
    "eraOrStyle": "浪漫早期古典吉他练习曲 · Early Romantic Guitar Etude",
    "detailedIntro": "本作标注“明亮的小快板”，采用 A 大调 12/8 拍，共 376 个音符，全曲以高速跨弦分解琶音构成，音域从低音 E2 延展到高把位 A5，重点检验右手四指敏捷度与全指板纵向换把。",
    "practiceTips": [
      "先按每拍三个音分组慢练，找到手指顺畅过弦的节奏惯性。",
      "向高把位移动时左手拇指适当下移至琴颈下缘，便于小指按奏高品。",
      "提速前检查每组和声变化的第一个低音，确保清晰不凌乱。"
    ]
  },
  {
    "id": "get-carcassi-op60-21",
    "slug": "carcassi-op60-no21-guitar",
    "instrument": "guitar",
    "titleZh": "卡尔卡西练习曲 Op. 60 No. 21（A 大调）",
    "titleEn": "Carcassi Etude Op. 60 No. 21 in A Major",
    "composer": "马特奥·卡尔卡西 Matteo Carcassi",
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
    "description": "卡尔卡西 Op. 60 第二十一首，A 大调 2/4 拍小行板，含 148 处和弦与密集倚音装饰。",
    "techniqueFocus": [
      "三四声部平衡",
      "倚音与圆滑音",
      "细腻分句"
    ],
    "accentColor": "#059669",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-carcassi-op60-21.json",
    "maxPolyphony": 4,
    "chordCount": 148,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 55,
    "names": {
      "popular": [
        "卡尔卡西练习曲 Op. 60 No. 21",
        "Carcassi Etude Op. 60 No. 21 in A Major"
      ],
      "officialZh": "卡尔卡西练习曲 Op. 60 No. 21（A 大调）",
      "officialEn": "Carcassi Etude Op. 60 No. 21 in A Major",
      "original": "25 Études mélodiques et progressives, Op. 60 n° 21",
      "originalLang": "French",
      "catalogOpus": "Op. 60 No. 21"
    },
    "year": "1851",
    "eraOrStyle": "浪漫早期古典吉他练习曲 · Early Romantic Guitar Etude",
    "detailedIntro": "本作采用 A 大调 2/4 拍小行板，共 671 个音符、148 处和弦落点，最高四声部。乐曲中高频出现装饰倚音与短促圆滑音，适合练习多声部伴奏平衡与装饰音的贴拍处理。",
    "practiceTips": [
      "装饰倚音轻巧贴拍，落回主音后及时放松，不要拖慢整拍时值。",
      "面对密集三、四声部伴奏，右手指尖保持整齐贴弦拨出。",
      "注意中段转调处的明暗变化，适度微调触弦位置。"
    ]
  },
  {
    "id": "get-carcassi-op60-22",
    "slug": "carcassi-op60-no22-guitar",
    "instrument": "guitar",
    "titleZh": "卡尔卡西练习曲 Op. 60 No. 22（C 大调）",
    "titleEn": "Carcassi Etude Op. 60 No. 22 in C Major",
    "composer": "马特奥·卡尔卡西 Matteo Carcassi",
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
    "description": "卡尔卡西 Op. 60 第二十二首，C 大调 6/8 拍小快板，侧重快速级进跑动与半音过渡。",
    "techniqueFocus": [
      "快速级进跑动",
      "高把位半音",
      "左手柔韧度"
    ],
    "accentColor": "#d97706",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-carcassi-op60-22.json",
    "maxPolyphony": 2,
    "chordCount": 2,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 50,
    "names": {
      "popular": [
        "卡尔卡西练习曲 Op. 60 No. 22",
        "Carcassi Etude Op. 60 No. 22 in C Major"
      ],
      "officialZh": "卡尔卡西练习曲 Op. 60 No. 22（C 大调）",
      "officialEn": "Carcassi Etude Op. 60 No. 22 in C Major",
      "original": "25 Études mélodiques et progressives, Op. 60 n° 22",
      "originalLang": "French",
      "catalogOpus": "Op. 60 No. 22"
    },
    "year": "1851",
    "eraOrStyle": "浪漫早期古典吉他练习曲 · Early Romantic Guitar Etude",
    "detailedIntro": "本作采用 C 大调 6/8 拍小快板，共 409 个音符、2 处双音。全曲以快速连贯的装饰音型穿梭于各把位，重点训练左手小指灵活度、圆滑音清晰度与跨弦过渡平滑度。",
    "practiceTips": [
      "每组六个音注意强弱清晰，避免全程平均平推。",
      "高把位半音级进时尽量让前一手指轻留弦面，减少抬指高度。",
      "先用稍慢均匀速度打磨音准和干净度，再融入 6/8 拍律动。"
    ]
  },
  {
    "id": "get-carcassi-op60-23",
    "slug": "carcassi-op60-no23-guitar",
    "instrument": "guitar",
    "titleZh": "卡尔卡西练习曲 Op. 60 No. 23（A 大调）",
    "titleEn": "Carcassi Etude Op. 60 No. 23 in A Major",
    "composer": "马特奥·卡尔卡西 Matteo Carcassi",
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
    "description": "卡尔卡西 Op. 60 第二十三首，A 大调 12/8 拍快板，含 50 处双音与大跨度换把。",
    "techniqueFocus": [
      "12/8 拍双音",
      "双手同步放松",
      "高音弦控制"
    ],
    "accentColor": "#047857",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-carcassi-op60-23.json",
    "maxPolyphony": 2,
    "chordCount": 50,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 64,
    "names": {
      "popular": [
        "卡尔卡西练习曲 Op. 60 No. 23",
        "Carcassi Etude Op. 60 No. 23 in A Major"
      ],
      "officialZh": "卡尔卡西练习曲 Op. 60 No. 23（A 大调）",
      "officialEn": "Carcassi Etude Op. 60 No. 23 in A Major",
      "original": "25 Études mélodiques et progressives, Op. 60 n° 23",
      "originalLang": "French",
      "catalogOpus": "Op. 60 No. 23"
    },
    "year": "1851",
    "eraOrStyle": "浪漫早期古典吉他练习曲 · Early Romantic Guitar Etude",
    "detailedIntro": "本作采用 A 大调 12/8 拍快板，共 405 个音符、50 处同步双音。曲中结合快速跨把位分解与双音推进，重点锻炼大跨度换把命中率与高速弹奏时的肌肉放松。",
    "practiceTips": [
      "跨把位跳跃前让视线提前半拍瞄准目标品丝，提升按弦准确度。",
      "双音拨奏靠指根干脆发力，避免手腕过分僵硬紧绷。",
      "每遇强音后立即放松肩颈，避免后半程疲劳。"
    ]
  },
  {
    "id": "get-carcassi-op60-24",
    "slug": "carcassi-op60-no24-guitar",
    "instrument": "guitar",
    "titleZh": "卡尔卡西练习曲 Op. 60 No. 24（E 大调）",
    "titleEn": "Carcassi Etude Op. 60 No. 24 in E Major",
    "composer": "马特奥·卡尔卡西 Matteo Carcassi",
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
    "description": "卡尔卡西 Op. 60 第二十四首，E 大调 6/8 拍小行板，含 104 处三至四声部和弦。",
    "techniqueFocus": [
      "四声部和声",
      "E 大调横按",
      "揉弦与歌唱"
    ],
    "accentColor": "#7c3aed",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-carcassi-op60-24.json",
    "maxPolyphony": 4,
    "chordCount": 104,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 70,
    "names": {
      "popular": [
        "卡尔卡西练习曲 Op. 60 No. 24",
        "Carcassi Etude Op. 60 No. 24 in E Major"
      ],
      "officialZh": "卡尔卡西练习曲 Op. 60 No. 24（E 大调）",
      "officialEn": "Carcassi Etude Op. 60 No. 24 in E Major",
      "original": "25 Études mélodiques et progressives, Op. 60 n° 24",
      "originalLang": "French",
      "catalogOpus": "Op. 60 No. 24"
    },
    "year": "1851",
    "eraOrStyle": "浪漫早期古典吉他练习曲 · Early Romantic Guitar Etude",
    "detailedIntro": "本作标注“富有表情的小行板”，采用 E 大调 6/8 拍，共 677 个音符、104 处和弦落点，最高四声部。全曲音域宽广，高音旋律线条与半音下行和声并行，注重多声部音色层次与横按衔接。",
    "practiceTips": [
      "高音主旋律保持长线连贯，长音处可适当施以自然横向揉弦。",
      "四声部密集段落提前规划横按与换把路线，保持低音持续不断。",
      "中段转调乐句适当放宽气息，使属主解决清晰自然。"
    ]
  },
  {
    "id": "get-carcassi-op60-25",
    "slug": "carcassi-op60-no25-guitar",
    "instrument": "guitar",
    "titleZh": "卡尔卡西练习曲 Op. 60 No. 25（A 大调）",
    "titleEn": "Carcassi Etude Op. 60 No. 25 in A Major",
    "composer": "马特奥·卡尔卡西 Matteo Carcassi",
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
    "description": "卡尔卡西 Op. 60 第二十五首，A 大调 4/4 拍快板，全集终曲，含 860 音符横跨三个多八度。",
    "techniqueFocus": [
      "全指板琶音",
      "音阶和弦切换",
      "长篇耐力控制"
    ],
    "accentColor": "#047857",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-carcassi-op60-25.json",
    "maxPolyphony": 4,
    "chordCount": 29,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 83,
    "names": {
      "popular": [
        "卡尔卡西练习曲 Op. 60 No. 25",
        "Carcassi Etude Op. 60 No. 25 in A Major"
      ],
      "officialZh": "卡尔卡西练习曲 Op. 60 No. 25（A 大调）",
      "officialEn": "Carcassi Etude Op. 60 No. 25 in A Major",
      "original": "25 Études mélodiques et progressives, Op. 60 n° 25",
      "originalLang": "French",
      "catalogOpus": "Op. 60 No. 25"
    },
    "year": "1851",
    "eraOrStyle": "浪漫早期古典吉他练习曲 · Early Romantic Guitar Etude",
    "detailedIntro": "作为 Op. 60 的收官练习曲，本作标注“明亮的小快板”，采用 A 大调 4/4 拍，共 860 个音符、29 处和弦落点，最高四声部，音域从 E2 延展到高把位 A5，综合了琶音、音阶、圆滑音与多声部和弦技术。",
    "practiceTips": [
      "将全曲拆分为四个段落逐段慢练，重点巩固从第一把位到高把位 A5 的换把。",
      "高速琶音段落保持右手腕平直轻盈，避免后半程因发紧拖慢速度。",
      "结尾四声部终止和弦留足气口，各弦音量均衡齐响。"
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
    "description": "索尔 Op. 6 第一首，D 大调 4/4 拍中速快板，含 172 处同步双音训练声部平衡。",
    "techniqueFocus": [
      "连续同步双音",
      "多声部对位",
      "D 大调换把"
    ],
    "accentColor": "#2563eb",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-sor-op6-01.json",
    "maxPolyphony": 2,
    "chordCount": 172,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 63,
    "names": {
      "popular": [
        "索尔练习曲 Op. 6 No. 1",
        "Sor Etude Op. 6 No. 1 in D Major"
      ],
      "officialZh": "索尔练习曲 Op. 6 No. 1（D 大调）",
      "officialEn": "Sor Etude Op. 6 No. 1 in D Major",
      "original": "12 Études, Op. 6 n° 1",
      "originalLang": "French",
      "catalogOpus": "Op. 6 No. 1"
    },
    "year": "1815",
    "eraOrStyle": "古典主义吉他练习曲 · Classical Guitar Etude",
    "detailedIntro": "费尔南多·索尔《12 首练习曲》Op. 6 第一首采用 D 大调 4/4 拍，共 517 个音符、172 处同步双音。全曲以规整的对位织体展开，重点训练多声部同时进行时的独立性与音色平衡。",
    "practiceTips": [
      "先区分标出高音与低音两条声部，分别单独练熟后再合奏。",
      "右手拨奏双音时确保拇指与食、中指发力同步，避免音头参差。",
      "D 大调开放 D 弦共振较强，适时轻触止音保持和声清晰。"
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
    "description": "索尔 Op. 6 第二首，A 大调 4/4 拍行板至快板，精炼的 64 处三度与六度双音练习。",
    "techniqueFocus": [
      "三度六度双音",
      "双音换把同步",
      "古典分句"
    ],
    "accentColor": "#2563eb",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-sor-op6-02.json",
    "maxPolyphony": 2,
    "chordCount": 64,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 58,
    "names": {
      "popular": [
        "索尔练习曲 Op. 6 No. 2",
        "Sor Etude Op. 6 No. 2 in A Major"
      ],
      "officialZh": "索尔练习曲 Op. 6 No. 2（A 大调）",
      "officialEn": "Sor Etude Op. 6 No. 2 in A Major",
      "original": "12 Études, Op. 6 n° 2",
      "originalLang": "French",
      "catalogOpus": "Op. 6 No. 2"
    },
    "year": "1815",
    "eraOrStyle": "古典主义吉他练习曲 · Classical Guitar Etude",
    "detailedIntro": "本作选自索尔 Op. 6 第二首，采用 A 大调 4/4 拍，共 192 个音符、64 处双音。全曲结构紧凑，重点锻炼左手平行三度、六度双音同时抬落换把以及右手均衡拨弦。",
    "practiceTips": [
      "切换平行三度与六度时预先固定两指间距，尽量同时起落。",
      "右手略靠音孔前缘拨弦，保持 A 大调音色清晰明亮。",
      "小乐句强弱幅度保持节制，避免生硬突强。"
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
    "description": "索尔 Op. 6 第三首，E 大调 4/4 拍行板，含 93 处和弦落点，最高四声部，侧重声部保留。",
    "techniqueFocus": [
      "四声部织体",
      "E 大调大横按",
      "保留指耐力"
    ],
    "accentColor": "#1d4ed8",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-sor-op6-03.json",
    "maxPolyphony": 4,
    "chordCount": 93,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 55,
    "names": {
      "popular": [
        "索尔练习曲 Op. 6 No. 3",
        "Sor Etude Op. 6 No. 3 in E Major"
      ],
      "officialZh": "索尔练习曲 Op. 6 No. 3（E 大调）",
      "officialEn": "Sor Etude Op. 6 No. 3 in E Major",
      "original": "12 Études, Op. 6 n° 3",
      "originalLang": "French",
      "catalogOpus": "Op. 6 No. 3"
    },
    "year": "1815",
    "eraOrStyle": "古典主义吉他练习曲 · Classical Guitar Etude",
    "detailedIntro": "本作选自索尔 Op. 6 第三首，采用 E 大调 4/4 拍行板，共 482 个音符、93 处和弦落点，最高四声部。全曲接近弦乐四重奏式的声部写作，重点考验长时值保留指功力与四条声线的音量分配。",
    "practiceTips": [
      "用清晰音色层次区分四声部：高音略突出，内声部轻柔，低音稳健。",
      "跨品伸展和弦时放松肘部垂落，保持手指弯曲弧度避免碰哑邻弦。",
      "慢速核对每个延长音实际时值，避免因急于换把而提前截断。"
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
    "description": "索尔 Op. 6 第四首，G 大调 3/4 拍中速快板，84 处和弦全部为三至五声部柱式织体。",
    "techniqueFocus": [
      "满弦柱式和弦",
      "大横按转换",
      "三拍子重心"
    ],
    "accentColor": "#1e40af",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-sor-op6-04.json",
    "maxPolyphony": 5,
    "chordCount": 84,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 51,
    "names": {
      "popular": [
        "索尔练习曲 Op. 6 No. 4",
        "Sor Etude Op. 6 No. 4 in G Major"
      ],
      "officialZh": "索尔练习曲 Op. 6 No. 4（G 大调）",
      "officialEn": "Sor Etude Op. 6 No. 4 in G Major",
      "original": "12 Études, Op. 6 n° 4",
      "originalLang": "French",
      "catalogOpus": "Op. 6 No. 4"
    },
    "year": "1815",
    "eraOrStyle": "古典主义吉他练习曲 · Classical Guitar Etude",
    "detailedIntro": "本作选自索尔 Op. 6 第四首，采用 G 大调 3/4 拍中速快板，共 437 个音符、84 处和弦落点，全部在三至五声部之间。重点训练连续密集柱式和弦的干净转换与均匀发声。",
    "practiceTips": [
      "三至五声部和弦贴弦发力再自然勾起，防止猛拽产生杂音。",
      "尽量借助共同手指作为支点切换把位，减少全手同时离开指板。",
      "第一拍自然沉稳，二、三拍柱式和弦略微轻盈托起。"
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
    "description": "索尔 Op. 6 第六首，A 大调 3/8 拍快板，含 824 音符与 306 处双音及多音和弦。",
    "techniqueFocus": [
      "高频双音切换",
      "右手耐久度",
      "3/8 拍舞动"
    ],
    "accentColor": "#1d4ed8",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-sor-op6-06.json",
    "maxPolyphony": 4,
    "chordCount": 306,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 73,
    "names": {
      "popular": [
        "索尔练习曲 Op. 6 No. 6",
        "Sor Etude Op. 6 No. 6 in A Major"
      ],
      "officialZh": "索尔练习曲 Op. 6 No. 6（A 大调）",
      "officialEn": "Sor Etude Op. 6 No. 6 in A Major",
      "original": "12 Études, Op. 6 n° 6",
      "originalLang": "French",
      "catalogOpus": "Op. 6 No. 6"
    },
    "year": "1815",
    "eraOrStyle": "古典主义吉他练习曲 · Classical Guitar Etude",
    "detailedIntro": "本作入选塞戈维亚二十首精选练习曲，采用 A 大调 3/8 拍快板，共 824 个音符、306 处双音与三至四声部和弦。高密度双音与快速舞曲拍型对左右手协调和右手耐力要求较高。",
    "practiceTips": [
      "先放慢到每八分音符一拍巩固指法，确认连续双音切换无卡顿。",
      "右手动作保持紧凑贴弦，避免高速 3/8 拍中大幅甩指。",
      "分段核查高把位小横按与低音空弦衔接处的音准。"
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
    "description": "索尔 Op. 6 第八首，C 大调 3/4 拍小行板，含 93 处双音与三声部和弦，侧重内声部。",
    "techniqueFocus": [
      "三声部声线分离",
      "延音时值控制",
      "古典呼吸"
    ],
    "accentColor": "#2563eb",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-sor-op6-08.json",
    "maxPolyphony": 3,
    "chordCount": 93,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 67,
    "names": {
      "popular": [
        "索尔练习曲 Op. 6 No. 8",
        "Sor Etude Op. 6 No. 8 in C Major"
      ],
      "officialZh": "索尔练习曲 Op. 6 No. 8（C 大调）",
      "officialEn": "Sor Etude Op. 6 No. 8 in C Major",
      "original": "12 Études, Op. 6 n° 8",
      "originalLang": "French",
      "catalogOpus": "Op. 6 No. 8"
    },
    "year": "1815",
    "eraOrStyle": "古典主义吉他练习曲 · Classical Guitar Etude",
    "detailedIntro": "本作同样被塞戈维亚选入经典教学曲集，采用 C 大调 3/4 拍小行板，共 295 个音符、93 处双音与三声部和弦。织体平和规整，重点训练内声部持续时值与三声部音色均衡。",
    "practiceTips": [
      "留意内声部的延续时值，不要让高音旋律完全遮盖中间声部。",
      "和弦转换时保留未变动手指，使前后声部连接自然。",
      "保持平稳克制的触弦力度，在终止乐句做轻微渐弱。"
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
    "description": "索尔 Op. 6 第十一首，e 小调 4/4 拍中速快板，含 1066 音符，突出低音旋律与连续琶音。",
    "techniqueFocus": [
      "长篇琶音耐力",
      "拇指低音旋律",
      "e 小调对比"
    ],
    "accentColor": "#4f46e5",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-sor-op6-11.json",
    "maxPolyphony": 3,
    "chordCount": 48,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 84,
    "names": {
      "popular": [
        "索尔练习曲 Op. 6 No. 11",
        "Sor Etude Op. 6 No. 11 in E Minor"
      ],
      "officialZh": "索尔练习曲 Op. 6 No. 11（e 小调）",
      "officialEn": "Sor Etude Op. 6 No. 11 in E Minor",
      "original": "12 Études, Op. 6 n° 11",
      "originalLang": "French",
      "catalogOpus": "Op. 6 No. 11"
    },
    "year": "1815",
    "eraOrStyle": "古典主义吉他练习曲 · Classical Guitar Etude",
    "detailedIntro": "本作入选塞戈维亚精选练习曲第 17 首，采用 e 小调 4/4 拍中速快板，全曲共 1066 个音符、48 处双音与三声部和弦。拇指弹奏的低音旋律贯穿连续密集的分解音型，兼具对位感与体能考验。",
    "practiceTips": [
      "先练熟低音与高音组成的主干和声，梳理清楚全曲结构。",
      "右手拇指在 E、A、D 弦上可略带靠弦感，稳稳突出低音线条。",
      "高潮段落适时释放左手大横按压力，保证后半程持续发力。"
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
    "description": "索尔 Op. 6 终曲第十二首，A 大调 4/4 拍行板，含 916 音符与 297 处多音和弦。",
    "techniqueFocus": [
      "高频多音和弦",
      "声部平衡",
      "高把位音准"
    ],
    "accentColor": "#1e40af",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-sor-op6-12.json",
    "maxPolyphony": 4,
    "chordCount": 297,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 66,
    "names": {
      "popular": [
        "索尔练习曲 Op. 6 No. 12",
        "Sor Etude Op. 6 No. 12 in A Major"
      ],
      "officialZh": "索尔练习曲 Op. 6 No. 12（A 大调）",
      "officialEn": "Sor Etude Op. 6 No. 12 in A Major",
      "original": "12 Études, Op. 6 n° 12",
      "originalLang": "French",
      "catalogOpus": "Op. 6 No. 12"
    },
    "year": "1815",
    "eraOrStyle": "古典主义吉他练习曲 · Classical Guitar Etude",
    "detailedIntro": "索尔 Op. 6 第十二首为全套曲集的收尾曲，采用 A 大调 4/4 拍行板，共 916 个音符、297 处双至四声部和弦。音域从开放把位延伸到高把位厚重和声，对双手控制力提出综合要求。",
    "practiceTips": [
      "区分弱拍内声部脉冲与强拍厚重和声，避免织体显得僵硬。",
      "跨把位四声部和弦切换前提前抬离无关手指，减少弦噪。",
      "分段规划音量与音色明暗对比，保持长篇行板的方向感。"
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
    "description": "索尔 Op. 35 第十三首（塞戈维亚第 2 首），C 大调 2/4 拍行板，训练柔和伴奏与旋律突出。",
    "techniqueFocus": [
      "旋律与伴奏分离",
      "声部平衡",
      "C 大调音色"
    ],
    "accentColor": "#2563eb",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-sor-op35-13.json",
    "maxPolyphony": 3,
    "chordCount": 82,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 86,
    "names": {
      "popular": [
        "索尔练习曲 Op. 35 No. 13",
        "Sor Etude Op. 35 No. 13 in C Major"
      ],
      "officialZh": "索尔练习曲 Op. 35 No. 13（C 大调）",
      "officialEn": "Sor Etude Op. 35 No. 13 in C Major",
      "original": "24 Exercices très faciles, Op. 35 n° 13",
      "originalLang": "French",
      "catalogOpus": "Op. 35 No. 13"
    },
    "year": "1828",
    "eraOrStyle": "古典主义吉他练习曲 · Classical Guitar Etude",
    "detailedIntro": "本作是广受教学采用的索尔 Op. 35 第 13 首（塞戈维亚精选第 2 首），采用 C 大调 2/4 拍行板，共 334 个音符、82 处双音与三声部和弦。织体清澈稀疏，任何音色不均都很明显，适合打磨指触平衡。",
    "practiceTips": [
      "让高音旋律指（m/a）略重于伴奏内声部，始终维持主次清晰。",
      "拨完伴奏音后保持最小离弦距离，避免音色突兀跳跃。",
      "慢速核查每个双音与低音的延续时值，保证和声完整。"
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
    "description": "索尔 Op. 35 第十六首，d 小调 3/4 拍中板，含 176 处和弦落点，最高达四声部。",
    "techniqueFocus": [
      "三四声部和弦",
      "d 小调换把",
      "整齐发声"
    ],
    "accentColor": "#4338ca",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-sor-op35-16.json",
    "maxPolyphony": 4,
    "chordCount": 176,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 49,
    "names": {
      "popular": [
        "索尔练习曲 Op. 35 No. 16",
        "Sor Etude Op. 35 No. 16 in D Minor"
      ],
      "officialZh": "索尔练习曲 Op. 35 No. 16（d 小调）",
      "officialEn": "Sor Etude Op. 35 No. 16 in D Minor",
      "original": "24 Exercices très faciles, Op. 35 n° 16",
      "originalLang": "French",
      "catalogOpus": "Op. 35 No. 16"
    },
    "year": "1828",
    "eraOrStyle": "古典主义吉他练习曲 · Classical Guitar Etude",
    "detailedIntro": "本作选自索尔 Op. 35 第 16 首，采用 d 小调 3/4 拍中板，共 526 个音符、176 处和弦落点，其中包含大量三至四声部柱式和弦。适合训练左手三、四指紧凑换位与右手整齐柱式触弦。",
    "practiceTips": [
      "密集三声部和弦拨弦前贴近琴弦同时释放，避免弹松散。",
      "留意 d 小调中降 B 与升 C 的交替，先理顺转调低音走向。",
      "每一句乐句结尾保持充分延音，不要急躁断开。"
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
    "description": "索尔 Op. 35 第十七首（塞戈维亚第 6 首），D 大调 4/4 拍中板，侧重平稳线条与音色。",
    "techniqueFocus": [
      "旋律指触清晰",
      "空弦低音控制",
      "四拍子稳定"
    ],
    "accentColor": "#2563eb",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-sor-op35-17.json",
    "maxPolyphony": 2,
    "chordCount": 13,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 82,
    "names": {
      "popular": [
        "索尔练习曲 Op. 35 No. 17",
        "Sor Etude Op. 35 No. 17 in D Major"
      ],
      "officialZh": "索尔练习曲 Op. 35 No. 17（D 大调）",
      "officialEn": "Sor Etude Op. 35 No. 17 in D Major",
      "original": "24 Exercices très faciles, Op. 35 n° 17",
      "originalLang": "French",
      "catalogOpus": "Op. 35 No. 17"
    },
    "year": "1828",
    "eraOrStyle": "古典主义吉他练习曲 · Classical Guitar Etude",
    "detailedIntro": "本作入选塞戈维亚精选第 6 首，采用 D 大调 4/4 拍中板，共 265 个音符、13 处双音。全曲节奏平稳舒展，没有密集炫技跑动，重点考验指尖音色控制、低音止音与流畅分句。",
    "practiceTips": [
      "保持四拍子均匀稳定的脉动，长音处不要因急于换把抢拍。",
      "右手旋律靠近音孔边缘略微靠弦，使 D 大调高音清晰。",
      "交替低音时轻柔止住前一根空弦，保持和声背景干净。"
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
    "description": "索尔 Op. 35 第十八首，e 小调 2/4 拍小行板，含 143 处双音与三声部连续对位。",
    "techniqueFocus": [
      "连续双音控制",
      "e 小调把位",
      "细腻力度渐变"
    ],
    "accentColor": "#6d28d9",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-sor-op35-18.json",
    "maxPolyphony": 3,
    "chordCount": 143,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 52,
    "names": {
      "popular": [
        "索尔练习曲 Op. 35 No. 18",
        "Sor Etude Op. 35 No. 18 in E Minor"
      ],
      "officialZh": "索尔练习曲 Op. 35 No. 18（e 小调）",
      "officialEn": "Sor Etude Op. 35 No. 18 in E Minor",
      "original": "24 Exercices très faciles, Op. 35 n° 18",
      "originalLang": "French",
      "catalogOpus": "Op. 35 No. 18"
    },
    "year": "1828",
    "eraOrStyle": "古典主义吉他练习曲 · Classical Guitar Etude",
    "detailedIntro": "本作选自索尔 Op. 35 第 18 首，采用 e 小调 2/4 拍小行板，共 308 个音符、143 处双音与三声部和弦。全曲大量采用六度与三度双音进行，适合练习连续双音中的连奏保持。",
    "practiceTips": [
      "将双音拆分为高低两条声部单独练熟，再合奏聆听共鸣平衡。",
      "利用 e 小调低音空弦 E 为换把提供衔接支撑，保持不断音。",
      "乐句重复时可微调音量与拨弦位置，避免音响单一。"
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
    "description": "索尔 Op. 35 第二十首，A 大调 3/4 拍小步舞曲速度，含 500 音符横跨三个八度。",
    "techniqueFocus": [
      "小步舞曲律动",
      "跨弦分解跑动",
      "高把位清晰度"
    ],
    "accentColor": "#059669",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-sor-op35-20.json",
    "maxPolyphony": 2,
    "chordCount": 2,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 56,
    "names": {
      "popular": [
        "索尔练习曲 Op. 35 No. 20",
        "Sor Etude Op. 35 No. 20 in A Major"
      ],
      "officialZh": "索尔练习曲 Op. 35 No. 20（A 大调）",
      "officialEn": "Sor Etude Op. 35 No. 20 in A Major",
      "original": "24 Exercices très faciles, Op. 35 n° 20",
      "originalLang": "French",
      "catalogOpus": "Op. 35 No. 20"
    },
    "year": "1828",
    "eraOrStyle": "古典主义吉他练习曲 · Classical Guitar Etude",
    "detailedIntro": "本作标注“小步舞曲速度”，采用 A 大调 3/4 拍，共 500 个音符、2 处双音，音域覆盖 E2–E5 三个八度。全曲将优雅舞曲律动与灵巧的音阶跑动、跨弦分解音型结合在一起。",
    "practiceTips": [
      "突出小步舞曲“强—弱—微弱”的重音感，避免跑动段落平淡急促。",
      "跨弦时依靠手指灵活伸屈而非大臂晃动，维持颗粒均匀。",
      "高把位 E5 附近指尖紧靠品丝按实，防止音色发闷。"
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
    "description": "索尔 Op. 35 第二十二首（塞戈维亚第 5 首），b 小调 3/4 拍，经典大横按与旋律练习。",
    "techniqueFocus": [
      "b 小调大横按",
      "高音旋律突出",
      "声部层次清晰"
    ],
    "accentColor": "#4338ca",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-sor-op35-22.json",
    "maxPolyphony": 3,
    "chordCount": 22,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 92,
    "names": {
      "popular": [
        "索尔练习曲 Op. 35 No. 22",
        "Sor Etude Op. 35 No. 22 in B Minor"
      ],
      "officialZh": "索尔练习曲 Op. 35 No. 22（b 小调）",
      "officialEn": "Sor Etude Op. 35 No. 22 in B Minor",
      "original": "24 Exercices très faciles, Op. 35 n° 22",
      "originalLang": "French",
      "catalogOpus": "Op. 35 No. 22"
    },
    "year": "1828",
    "eraOrStyle": "古典主义吉他练习曲 · Classical Guitar Etude",
    "detailedIntro": "费尔南多·索尔《b 小调练习曲》（Op. 35 No. 22，塞戈维亚精选第 5 首）是广泛流传的古典吉他练习曲。全曲采用 3/4 拍小快板，共 304 个音符、22 处和弦落点，最高三声部，重点在于第二把位大横按控制与三拍子分解伴奏中突出高音旋律。",
    "practiceTips": [
      "第二把位大横按放松拇指握力，借左臂自然下沉将琴弦轻松按实。",
      "将旋律指音量与伴奏内声部拉开明显层级，维持高音清晰连贯。",
      "大横按松开换入开放和弦时及时控制余音，避免低音混浊。"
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
    "description": "索尔 Op. 35 第二十四首，e 小调 4/4 拍中速快板，共 799 音符的连续琶音终曲。",
    "techniqueFocus": [
      "长篇琶音持久",
      "低高音声部交错",
      "半音过渡衔接"
    ],
    "accentColor": "#6d28d9",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-sor-op35-24.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 59,
    "names": {
      "popular": [
        "索尔练习曲 Op. 35 No. 24",
        "Sor Etude Op. 35 No. 24 in E Minor"
      ],
      "officialZh": "索尔练习曲 Op. 35 No. 24（e 小调）",
      "officialEn": "Sor Etude Op. 35 No. 24 in E Minor",
      "original": "24 Exercices très faciles, Op. 35 n° 24",
      "originalLang": "French",
      "catalogOpus": "Op. 35 No. 24"
    },
    "year": "1828",
    "eraOrStyle": "古典主义吉他练习曲 · Classical Guitar Etude",
    "detailedIntro": "作为《24 首循序渐进练习曲》Op. 35 的最后一首，本作采用 e 小调 4/4 拍中速快板，共 799 个音符，全曲以连续对称的琶音与隐伏旋律贯穿，综合训练手指耐力、和声听觉与结构推进。",
    "practiceTips": [
      "预先标记每四小节一次的和声转折点，靠强弱起伏理清乐句。",
      "右手拇指低音与 i/m/a 高音交替保持紧凑小幅动作。",
      "先分块慢练易卡顿的半音经过句，熟练后再通篇连贯。"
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
    "description": "朱利亚尼 Op. 1 第一首，C 大调 4/4 拍快板，含 73 处双音与四声部终止和弦。",
    "techniqueFocus": [
      "双音起音整齐",
      "均衡快板律动",
      "四声部收束"
    ],
    "accentColor": "#ca8a04",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-giuliani-op1-01.json",
    "maxPolyphony": 4,
    "chordCount": 73,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 43,
    "names": {
      "popular": [
        "朱利亚尼练习曲 Op. 1 No. 1",
        "Giuliani Etude Op. 1 No. 1 in C Major"
      ],
      "officialZh": "朱利亚尼练习曲 Op. 1 No. 1（C 大调）",
      "officialEn": "Giuliani Etude Op. 1 No. 1 in C Major",
      "original": "Studio per la chitarra, Op. 1 n. 1",
      "originalLang": "Italian",
      "catalogOpus": "Op. 1 No. 1"
    },
    "year": "1812",
    "eraOrStyle": "维也纳古典吉他练习曲 · Viennese Classical Etude",
    "detailedIntro": "本作选自毛罗·朱利亚尼 Op. 1《吉他练习方法》，采用 C 大调 4/4 拍快板，共 337 个音符、73 处和弦落点，最高四声部。分解音型与规整双音交替，适合培养清晰的右手起音与稳定拍速。",
    "practiceTips": [
      "用节拍器保持稳定快板速度，双音起音整齐一致。",
      "右手靠弦角度略微靠前，保持音色明亮干净。",
      "留意结尾四声部和弦音量平衡，突出顶层主音。"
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
    "description": "朱利亚尼 Op. 1 第二首，C 大调 6/8 拍小行板，含 74 处和弦，最高五声部。",
    "techniqueFocus": [
      "五声部和弦",
      "6/8 拍流动",
      "三度六度连奏"
    ],
    "accentColor": "#a16207",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-giuliani-op1-02.json",
    "maxPolyphony": 5,
    "chordCount": 74,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 38,
    "names": {
      "popular": [
        "朱利亚尼练习曲 Op. 1 No. 2",
        "Giuliani Etude Op. 1 No. 2 in C Major"
      ],
      "officialZh": "朱利亚尼练习曲 Op. 1 No. 2（C 大调）",
      "officialEn": "Giuliani Etude Op. 1 No. 2 in C Major",
      "original": "Studio per la chitarra, Op. 1 n. 2",
      "originalLang": "Italian",
      "catalogOpus": "Op. 1 No. 2"
    },
    "year": "1812",
    "eraOrStyle": "维也纳古典吉他练习曲 · Viennese Classical Etude",
    "detailedIntro": "本作选自朱利亚尼 Op. 1 第 2 号，采用 C 大调 6/8 拍小行板，共 361 个音符、74 处双至五声部和弦。重点在复拍子律动中兼顾多声部和弦抓弦与三度、六度连奏过渡。",
    "practiceTips": [
      "保持 6/8 拍两个大拍子的流动感，避免把伴奏和弦弹得生硬。",
      "五声部和弦拨弦前轻触定位，从掌关节匀速内收齐拨。",
      "突出高音主线条连贯度，内声部适度退后。"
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
    "description": "朱利亚尼 Op. 1 第四首，C 大调 2/4 拍中板，含 82 处双音至四声部同步和弦。",
    "techniqueFocus": [
      "高频双音切换",
      "2/4 拍控制",
      "拇指低音精确"
    ],
    "accentColor": "#b45309",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-giuliani-op1-04.json",
    "maxPolyphony": 4,
    "chordCount": 82,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 35,
    "names": {
      "popular": [
        "朱利亚尼练习曲 Op. 1 No. 4",
        "Giuliani Etude Op. 1 No. 4 in C Major"
      ],
      "officialZh": "朱利亚尼练习曲 Op. 1 No. 4（C 大调）",
      "officialEn": "Giuliani Etude Op. 1 No. 4 in C Major",
      "original": "Studio per la chitarra, Op. 1 n. 4",
      "originalLang": "Italian",
      "catalogOpus": "Op. 1 No. 4"
    },
    "year": "1812",
    "eraOrStyle": "维也纳古典吉他练习曲 · Viennese Classical Etude",
    "detailedIntro": "本作选自朱利亚尼 Op. 1 第 4 号，采用 C 大调 2/4 拍中板，共 337 个音符、82 处和弦落点，最高四声部。短促低音与明亮双音交错，适合练习双音与四声部和弦间的快速手指转换。",
    "practiceTips": [
      "逐小节检查低音根音清晰度，避免多余空弦余振污染下一和弦。",
      "同步拨弦保持右手指尖整齐划一，避免高低音无意错开。",
      "慢练三声部转双音的指法衔接，确保拍速稳定。"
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
    "description": "朱利亚尼 Op. 1 第五首，G 大调 6/8 拍小行板，含 104 处和弦，最高完整六弦。",
    "techniqueFocus": [
      "六弦满弦和弦",
      "6/8 拍律动",
      "三声部过渡"
    ],
    "accentColor": "#16a34a",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-giuliani-op1-05.json",
    "maxPolyphony": 6,
    "chordCount": 104,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 50,
    "names": {
      "popular": [
        "朱利亚尼练习曲 Op. 1 No. 5",
        "Giuliani Etude Op. 1 No. 5 in G Major"
      ],
      "officialZh": "朱利亚尼练习曲 Op. 1 No. 5（G 大调）",
      "officialEn": "Giuliani Etude Op. 1 No. 5 in G Major",
      "original": "Studio per la chitarra, Op. 1 n. 5",
      "originalLang": "Italian",
      "catalogOpus": "Op. 1 No. 5"
    },
    "year": "1812",
    "eraOrStyle": "维也纳古典吉他练习曲 · Viennese Classical Etude",
    "detailedIntro": "本作选自朱利亚尼 Op. 1 第 5 号，转入开放共鸣良好的 G 大调 6/8 拍小行板，共 367 个音符、104 处和弦落点，最高达完整六弦和弦，适合练习饱满和弦的均衡拨奏与复拍子衔接。",
    "practiceTips": [
      "五至六弦满把位和弦可用轻快滚奏弹出，使各弦音响圆润。",
      "保持 6/8 拍匀速流动，防止厚重和弦拖慢整体节奏。",
      "检查左手各指弯曲角度，确保高音弦不被相邻手指碰哑。"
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
    "description": "朱利亚尼 Op. 1 第十首，D 大调 2/4 拍快板，含 417 音符与 85 处三至五声部为主和弦。",
    "techniqueFocus": [
      "快板颗粒清晰",
      "多声部切换",
      "高把位灵动"
    ],
    "accentColor": "#ca8a04",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-giuliani-op1-10.json",
    "maxPolyphony": 5,
    "chordCount": 85,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 61,
    "names": {
      "popular": [
        "朱利亚尼练习曲 Op. 1 No. 10",
        "Giuliani Etude Op. 1 No. 10 in D Major"
      ],
      "officialZh": "朱利亚尼练习曲 Op. 1 No. 10（D 大调）",
      "officialEn": "Giuliani Etude Op. 1 No. 10 in D Major",
      "original": "Studio per la chitarra, Op. 1 n. 10",
      "originalLang": "Italian",
      "catalogOpus": "Op. 1 No. 10"
    },
    "year": "1812",
    "eraOrStyle": "维也纳古典吉他练习曲 · Viennese Classical Etude",
    "detailedIntro": "本作标注“精神饱满的快板”（Allegro spiritoso），采用 D 大调 2/4 拍，共 417 个音符、85 处和弦落点，最高五声部，音域跨度 E2–E5。兼具快速多声部转换与舞台演奏趣味。",
    "practiceTips": [
      "第一拍重音清晰饱满，弱拍伴奏短促利落。",
      "四至五声部密集转换先做慢速定位练习，让左手四指同步落位。",
      "可适当靠近琴桥增强亮度，回应乐句回到音孔中心柔和音色。"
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
    "description": "朱利亚尼 Op. 48 第一首，C 大调 4/4 拍活泼快板，训练音阶跑动与右手敏捷度。",
    "techniqueFocus": [
      "快板敏捷触弦",
      "音阶双音衔接",
      "四声部收束"
    ],
    "accentColor": "#eab308",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-giuliani-op48-01.json",
    "maxPolyphony": 4,
    "chordCount": 32,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 42,
    "names": {
      "popular": [
        "朱利亚尼练习曲 Op. 48 No. 1",
        "Giuliani Etude Op. 48 No. 1 in C Major"
      ],
      "officialZh": "朱利亚尼练习曲 Op. 48 No. 1（C 大调）",
      "officialEn": "Giuliani Etude Op. 48 No. 1 in C Major",
      "original": "24 Exercices pour la guitare, Op. 48 n. 1",
      "originalLang": "Italian",
      "catalogOpus": "Op. 48 No. 1"
    },
    "year": "1814",
    "eraOrStyle": "维也纳古典吉他练习曲 · Viennese Classical Etude",
    "detailedIntro": "朱利亚尼《24 首练习曲》Op. 48 常作为进阶前后的衔接教材。第一首采用 C 大调 4/4 拍活泼快板（Vivace），共 171 个音符、32 处和弦落点，最高四声部，篇幅短小，适合右手热身。",
    "practiceTips": [
      "控制速度上限，优先确保每个音符清晰均匀不糊成一片。",
      "跨越三根弦的分解乐句保持手腕居中，依靠手指伸展衔接。",
      "乐句结尾及时收束低音共鸣，突出清晰结构。"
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
    "description": "朱利亚尼 Op. 48 第十一首，D 大调 4/4 拍快板，音域直达高把位 A5 的琶音练习。",
    "techniqueFocus": [
      "高把位 A5 换把",
      "宽音域琶音",
      "D 大调共鸣"
    ],
    "accentColor": "#a16207",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-giuliani-op48-11.json",
    "maxPolyphony": 4,
    "chordCount": 11,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 40,
    "names": {
      "popular": [
        "朱利亚尼练习曲 Op. 48 No. 11",
        "Giuliani Etude Op. 48 No. 11 in D Major"
      ],
      "officialZh": "朱利亚尼练习曲 Op. 48 No. 11（D 大调）",
      "officialEn": "Giuliani Etude Op. 48 No. 11 in D Major",
      "original": "24 Exercices pour la guitare, Op. 48 n. 11",
      "originalLang": "Italian",
      "catalogOpus": "Op. 48 No. 11"
    },
    "year": "1814",
    "eraOrStyle": "维也纳古典吉他练习曲 · Viennese Classical Etude",
    "detailedIntro": "本作选自朱利亚尼 Op. 48 第 11 号，采用 D 大调 4/4 拍快板，共 322 个音符、11 处和弦，最高四声部。分解音型从低音 E2 攀升到高把位 A5，专攻流畅的纵向换把技术。",
    "practiceTips": [
      "攀升至第七把位以上时左手肘略微前送，放松大拇指支撑高品按弦。",
      "利用开放 D、A 低音弦余振衔接高音换把，听感上保持不断。",
      "慢速核准高把位升 F 与升 C 的按弦力度，防止音色发干。"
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
    "description": "朱利亚尼 Op. 48 第十五首，罕见的降 B 大调 3/8 拍，含 127 处和弦，考验全横按。",
    "techniqueFocus": [
      "降号大调横按",
      "三四声部和声",
      "3/8 拍圆舞感"
    ],
    "accentColor": "#b45309",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-giuliani-op48-15.json",
    "maxPolyphony": 4,
    "chordCount": 127,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 49,
    "names": {
      "popular": [
        "朱利亚尼练习曲 Op. 48 No. 15",
        "Giuliani Etude Op. 48 No. 15 in B-flat Major"
      ],
      "officialZh": "朱利亚尼练习曲 Op. 48 No. 15（降 B 大调）",
      "officialEn": "Giuliani Etude Op. 48 No. 15 in B-flat Major",
      "original": "24 Exercices pour la guitare, Op. 48 n. 15",
      "originalLang": "Italian",
      "catalogOpus": "Op. 48 No. 15"
    },
    "year": "1814",
    "eraOrStyle": "维也纳古典吉他练习曲 · Viennese Classical Etude",
    "detailedIntro": "降 B 大调在古典吉他曲目中较少见，空弦辅助有限。本作采用 3/8 拍优美速度（Grazioso），共 491 个音符、127 处和弦落点，最高四声部，重点检验左手横按耐力与指板定位准确度。",
    "practiceTips": [
      "合理转移横按食指与指根重心，避免全程死夹琴颈。",
      "抓住每小节第一拍重心，借呼吸放松缓解连续按弦疲劳。",
      "拨弦位置靠近音孔中心，使降号调音色圆润饱满。"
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
    "description": "朱利亚尼 Op. 100 第十三首随想曲，G 大调 3/4 拍快板，共 493 音符横跨三个八度。",
    "techniqueFocus": [
      "跳跃换把练习",
      "高音弦清晰度",
      "三拍子和声"
    ],
    "accentColor": "#16a34a",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-giuliani-op100-13.json",
    "maxPolyphony": 4,
    "chordCount": 23,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 54,
    "names": {
      "popular": [
        "朱利亚尼随想练习曲 Op. 100 No. 13",
        "Giuliani Caprice Op. 100 No. 13 in G Major"
      ],
      "officialZh": "朱利亚尼随想练习曲 Op. 100 No. 13（G 大调）",
      "officialEn": "Giuliani Caprice Op. 100 No. 13 in G Major",
      "original": "Capriccio, Op. 100 n. 13",
      "originalLang": "Italian",
      "catalogOpus": "Op. 100 No. 13"
    },
    "year": "1824",
    "eraOrStyle": "维也纳古典吉他练习曲 · Viennese Classical Etude",
    "detailedIntro": "本作选自朱利亚尼 Op. 100 第 13 号，副题“随想曲”（Caprice），采用 G 大调 3/4 拍快板，共 493 个音符、23 处和弦，最高四声部，音域到达 G5，结合快速分解与利落和弦落点。",
    "practiceTips": [
      "音阶高点处可做小幅弹性处理，注意不破坏整体三拍子骨架。",
      "高音 G5 处指尖垂直立起，确保高音清晰不发虚。",
      "低音根音保持简洁清晰，为高音装饰音留出音响空间。"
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
    "description": "阿瓜多 a 小调连续琶音练习曲，4/4 拍，专攻右手 p-i-m-a 均匀度与左手预按和弦。",
    "techniqueFocus": [
      "p-i-m-a 琶音",
      "指腹干净触弦",
      "和弦保留指"
    ],
    "accentColor": "#0f766e",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-aguado-aminor-study.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 72,
    "names": {
      "popular": [
        "阿瓜多 a 小调琶音练习曲",
        "Aguado Study in A Minor (Method Ex. 10)"
      ],
      "officialZh": "阿瓜多 a 小调琶音练习曲",
      "officialEn": "Aguado Study in A Minor (Method Ex. 10)",
      "original": "Nuevo método para guitarra: Estudio en la menor (Ej. 10)",
      "originalLang": "Spanish",
      "catalogOpus": "Method Sec. 2 Ex. 10"
    },
    "year": "1825",
    "eraOrStyle": "西班牙古典吉他练习曲 · Spanish Classical Etude",
    "detailedIntro": "迪奥尼西奥·阿瓜多《吉他教程》（1825）奠定了现代吉他右手演奏体系。这首第二部第 10 号 a 小调练习曲共 235 个音符，全部由连续分解和弦构成，适合训练右手拨弦均匀性与左手提前按好和弦。",
    "practiceTips": [
      "右手掌稳悬于音孔上方，严格按固定琶音指法交替，不重复同指。",
      "左手换和弦时各指提前就位并保留至小节结束，延续自然和声。",
      "从每分钟 60 拍起练，确认每四个音力度均匀后再稳步提速。"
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
    "description": "阿瓜多 G 大调 2/4 拍快板练习，含 116 处双音与三声部和弦，训练右手颗粒清晰度。",
    "techniqueFocus": [
      "双音三音切换",
      "2/4 拍弹性",
      "右手颗粒感"
    ],
    "accentColor": "#0d9488",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-aguado-gmajor-allegro.json",
    "maxPolyphony": 3,
    "chordCount": 116,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 46,
    "names": {
      "popular": [
        "阿瓜多 G 大调快板练习曲",
        "Aguado Allegro in G Major"
      ],
      "officialZh": "阿瓜多 G 大调快板练习曲",
      "officialEn": "Aguado Allegro in G Major",
      "original": "Allegro en sol mayor",
      "originalLang": "Spanish",
      "catalogOpus": "Method Study"
    },
    "year": "1825",
    "eraOrStyle": "西班牙古典吉他练习曲 · Spanish Classical Etude",
    "detailedIntro": "本作采用 G 大调 2/4 拍快板，共 361 个音符、116 处双音与三声部和弦。开放低音托起简短清晰的旋律动机，适合训练右手触弦颗粒感与快速多声部切换。",
    "practiceTips": [
      "右手略向琴桥侧移动，提高音头亮度与颗粒清晰度。",
      "三声部切换双音时保持手指紧凑，突出顶层高音旋律。",
      "慢练中段转调处并标记共同指，使过渡顺畅。"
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
    "description": "阿瓜多《最爱》Op. 11 第一首，D 大调 2/4 拍小快板，含 80 处舞曲式多音和弦。",
    "techniqueFocus": [
      "对舞节奏律动",
      "三四声部切换",
      "D 大调止音"
    ],
    "accentColor": "#0f766e",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-aguado-op11-01.json",
    "maxPolyphony": 4,
    "chordCount": 80,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 36,
    "names": {
      "popular": [
        "阿瓜多练习曲 Op. 11 No. 1",
        "Aguado Study Op. 11 No. 1 in D Major"
      ],
      "officialZh": "阿瓜多练习曲 Op. 11 No. 1（D 大调）",
      "officialEn": "Aguado Study Op. 11 No. 1 in D Major",
      "original": "Estudio, Op. 11 n.º 1",
      "originalLang": "Spanish",
      "catalogOpus": "Op. 11 No. 1"
    },
    "year": "1835",
    "eraOrStyle": "西班牙古典吉他练习曲 · Spanish Classical Etude",
    "detailedIntro": "本作选自阿瓜多 Op. 11《最爱》（Les Favorites）首曲，采用 D 大调 2/4 拍小快板，共 354 个音符、80 处双至四声部和弦，具有 19 世纪马德里对舞风格，适合同时训练多声部协调与节奏弹性。",
    "practiceTips": [
      "强拍和弦扎实稳健，弱拍回应轻盈短促，保持舞曲步态。",
      "四声部收束和弦掌面保持稳定，防止某一高音过度突兀。",
      "适时用右手拇指轻触低音弦止音，防止 D 弦低音混浊。"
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
    "description": "阿瓜多练习曲 No. 16，A 大调 4/4 拍中板，含 48 处多音和弦，最高达五声部。",
    "techniqueFocus": [
      "三至五声部",
      "A 大调高把位",
      "和弦琶音转换"
    ],
    "accentColor": "#115e59",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-aguado-estudio-16.json",
    "maxPolyphony": 5,
    "chordCount": 48,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 39,
    "names": {
      "popular": [
        "阿瓜多练习曲 No. 16",
        "Aguado Estudio No. 16 in A Major"
      ],
      "officialZh": "阿瓜多练习曲 No. 16（A 大调）",
      "officialEn": "Aguado Estudio No. 16 in A Major",
      "original": "Estudio n.º 16 en la mayor",
      "originalLang": "Spanish",
      "catalogOpus": "Estudio No. 16"
    },
    "year": "1825",
    "eraOrStyle": "西班牙古典吉他练习曲 · Spanish Classical Etude",
    "detailedIntro": "本作采用 A 大调 4/4 拍中板，共 432 个音符、48 处和弦落点，最高五声部。全曲在密集多声部和弦与流畅单音跑动之间交替，重点训练高把位横按支点与右手姿势迅速切换。",
    "practiceTips": [
      "三至五声部大跨度和弦前提前确定左手食指横按支点。",
      "拨完满弦和弦后迅速恢复轻松勾弦弧度，保证后续分解音匀称。",
      "分段检查 A 大调高把位升 G 与升 C 的音准。"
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
    "description": "阿瓜多练习曲 No. 15，A 大调 6/8 拍小快板，含 62 处双音与三声部，注重两拍律动。",
    "techniqueFocus": [
      "6/8 拍摇摆感",
      "双音三音触弦",
      "经济指法换把"
    ],
    "accentColor": "#0d9488",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-aguado-etude-15.json",
    "maxPolyphony": 3,
    "chordCount": 62,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 34,
    "names": {
      "popular": [
        "阿瓜多练习曲 No. 15",
        "Aguado Etude No. 15 in A Major"
      ],
      "officialZh": "阿瓜多练习曲 No. 15（A 大调）",
      "officialEn": "Aguado Etude No. 15 in A Major",
      "original": "Estudio n.º 15 en la mayor",
      "originalLang": "Spanish",
      "catalogOpus": "Etude No. 15"
    },
    "year": "1825",
    "eraOrStyle": "西班牙古典吉他练习曲 · Spanish Classical Etude",
    "detailedIntro": "本作采用 A 大调 6/8 拍小快板，共 246 个音符、62 处双音与三声部和弦。音域集中于 E2 至 A4 常用区间，适合集中训练复拍子两拍大律动与干净换把。",
    "practiceTips": [
      "以每小节两个大拍子推进，避免死板重敲六个八分音符。",
      "拨奏双音时保持手指松弛内收，声音圆润均衡。",
      "尽量减少左手不必要的高抬指，用最短路径完成换把。"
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
    "description": "阿瓜多练习曲 No. 20，G 大调 4/4 拍行板，含 582 音符与 224 处双音及三声部和弦。",
    "techniqueFocus": [
      "密集多音连奏",
      "声部层次纯净",
      "右手稳定控制"
    ],
    "accentColor": "#0f766e",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-aguado-etude-20.json",
    "maxPolyphony": 3,
    "chordCount": 224,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 45,
    "names": {
      "popular": [
        "阿瓜多练习曲 No. 20",
        "Aguado Etude No. 20 in G Major"
      ],
      "officialZh": "阿瓜多练习曲 No. 20（G 大调）",
      "officialEn": "Aguado Etude No. 20 in G Major",
      "original": "Estudio n.º 20 en sol mayor",
      "originalLang": "Spanish",
      "catalogOpus": "Etude No. 20"
    },
    "year": "1825",
    "eraOrStyle": "西班牙古典吉他练习曲 · Spanish Classical Etude",
    "detailedIntro": "本作采用 G 大调 4/4 拍行板，共 582 个音符、224 处双音与三声部和弦，织体较为厚实。重点考验持续多声部连奏中的手指耐力、共同指保留与声部走向清晰度。",
    "practiceTips": [
      "分开单独练习高音旋律与低音线条，理清整体方向后再合奏。",
      "利用未变动手指作为支点完成下一拍转换，减少音响断缝。",
      "每弹两句检查肩颈是否放松，避免僵硬发力。"
    ]
  },
  {
    "id": "get-carulli-prelude-01",
    "slug": "carulli-prelude-no1-guitar",
    "instrument": "guitar",
    "titleZh": "卡鲁利前奏曲 No. 1（C 大调）",
    "titleEn": "Carulli Prelude No. 1 in C Major",
    "composer": "费迪南多·卡鲁利 Ferdinando Carulli",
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
    "description": "卡鲁利前奏曲 No. 1，C 大调 4/4 拍小行板，经典的连续分解和弦热身小品。",
    "techniqueFocus": [
      "C 大调分解",
      "低高音衔接",
      "强弱自然起伏"
    ],
    "accentColor": "#e11d48",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-carulli-prelude-01.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 47,
    "names": {
      "popular": [
        "卡鲁利前奏曲 No. 1",
        "Carulli Prelude No. 1 in C Major"
      ],
      "officialZh": "卡鲁利前奏曲 No. 1（C 大调）",
      "officialEn": "Carulli Prelude No. 1 in C Major",
      "original": "Prélude n° 1 en ut majeur",
      "originalLang": "French",
      "catalogOpus": "Prelude No. 1 (Op. 114)"
    },
    "year": "1816",
    "eraOrStyle": "早期古典吉他前奏曲 · Early Classical Guitar Prelude",
    "detailedIntro": "费迪南多·卡鲁利是 19 世纪巴黎知名吉他教育家。这首 C 大调 4/4 拍第一号前奏曲共 183 个音符，全曲以规整的分解和弦展开属主进行，适合作为日常练琴前的右手触弦热身。",
    "practiceTips": [
      "左手提前按稳每小节完整和弦，让相邻音符自然延续共振。",
      "右手拇指低音保持稳定，i/m/a 顺次轻盈拨动。",
      "中段可略微渐强、尾声渐弱，避免平铺直叙。"
    ]
  },
  {
    "id": "get-carulli-prelude-02",
    "slug": "carulli-prelude-no2-guitar",
    "instrument": "guitar",
    "titleZh": "卡鲁利前奏曲 No. 2（C 大调）",
    "titleEn": "Carulli Prelude No. 2 in C Major",
    "composer": "费迪南多·卡鲁利 Ferdinando Carulli",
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
    "description": "卡鲁利前奏曲 No. 2，C 大调 4/4 拍中板，变化琶音方向并以四声部主和弦收束。",
    "techniqueFocus": [
      "连续分解音型",
      "简洁把位保留",
      "四声部收束"
    ],
    "accentColor": "#be123c",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-carulli-prelude-02.json",
    "maxPolyphony": 4,
    "chordCount": 1,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 33,
    "names": {
      "popular": [
        "卡鲁利前奏曲 No. 2",
        "Carulli Prelude No. 2 in C Major"
      ],
      "officialZh": "卡鲁利前奏曲 No. 2（C 大调）",
      "officialEn": "Carulli Prelude No. 2 in C Major",
      "original": "Prélude n° 2 en ut majeur",
      "originalLang": "French",
      "catalogOpus": "Prelude No. 2 (Op. 114)"
    },
    "year": "1816",
    "eraOrStyle": "早期古典吉他前奏曲 · Early Classical Guitar Prelude",
    "detailedIntro": "本作延续 C 大调 4/4 拍第一把位框架，共 184 个音符，结尾处含 1 处四声部终止和弦。通过变化分解方向与音程跨度，重点训练右手在不同琴弦组合间的统一音色。",
    "practiceTips": [
      "慢速聆听食指与中指换弦时的音量是否一致。",
      "保持指尖圆润贴近弦面，减少不必要的指甲擦弦杂音。",
      "结尾四声部主和弦用均等力度同时拨响。"
    ]
  },
  {
    "id": "get-carulli-prelude-05",
    "slug": "carulli-prelude-no5-guitar",
    "instrument": "guitar",
    "titleZh": "卡鲁利前奏曲 No. 5（a 小调）",
    "titleEn": "Carulli Prelude No. 5 in A Minor",
    "composer": "费迪南多·卡鲁利 Ferdinando Carulli",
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
    "description": "卡鲁利前奏曲 No. 5，a 小调 4/4 拍行板，以连续分解织体练习小调半音过渡。",
    "techniqueFocus": [
      "a 小调色彩",
      "跨弦琶音连奏",
      "半音过渡准确"
    ],
    "accentColor": "#9f1239",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-carulli-prelude-05.json",
    "maxPolyphony": 2,
    "chordCount": 2,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 41,
    "names": {
      "popular": [
        "卡鲁利前奏曲 No. 5",
        "Carulli Prelude No. 5 in A Minor"
      ],
      "officialZh": "卡鲁利前奏曲 No. 5（a 小调）",
      "officialEn": "Carulli Prelude No. 5 in A Minor",
      "original": "Prélude n° 5 en la mineur",
      "originalLang": "French",
      "catalogOpus": "Prelude No. 5 (Op. 114)"
    },
    "year": "1816",
    "eraOrStyle": "早期古典吉他前奏曲 · Early Classical Guitar Prelude",
    "detailedIntro": "本作转入 a 小调 4/4 拍行板，共 197 个音符、2 处双音。全曲通过连续分解和弦与属七导音张力交替推进，适合打磨小调音色控制与右手连续均匀度。",
    "practiceTips": [
      "右手适当向指板尾端移动拨奏，让小调音色更加柔和。",
      "核对升 G 导音与低音 A 的呼应，按弦扎实不发虚。",
      "以每两小节一次起伏做渐强渐弱处理，理清乐句走向。"
    ]
  },
  {
    "id": "get-carulli-prelude-07",
    "slug": "carulli-prelude-no7-guitar",
    "instrument": "guitar",
    "titleZh": "卡鲁利前奏曲 No. 7（G 大调）",
    "titleEn": "Carulli Prelude No. 7 in G Major",
    "composer": "费迪南多·卡鲁利 Ferdinando Carulli",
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
    "description": "卡鲁利前奏曲 No. 7，G 大调 4/4 拍小快板，串联快速琶音与两处六弦满把位主和弦。",
    "techniqueFocus": [
      "六弦满弦和弦",
      "G 大调共鸣",
      "琶音和弦衔接"
    ],
    "accentColor": "#e11d48",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-carulli-prelude-07.json",
    "maxPolyphony": 6,
    "chordCount": 2,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 37,
    "names": {
      "popular": [
        "卡鲁利前奏曲 No. 7",
        "Carulli Prelude No. 7 in G Major"
      ],
      "officialZh": "卡鲁利前奏曲 No. 7（G 大调）",
      "officialEn": "Carulli Prelude No. 7 in G Major",
      "original": "Prélude n° 7 en sol majeur",
      "originalLang": "French",
      "catalogOpus": "Prelude No. 7 (Op. 114)"
    },
    "year": "1816",
    "eraOrStyle": "早期古典吉他前奏曲 · Early Classical Guitar Prelude",
    "detailedIntro": "本作采用 G 大调 4/4 拍小快板，共 205 个音符，包含 2 处完整六弦主和弦。在轻快分解音型之外，重点检验开放六弦和弦的音量均衡与琶音到和弦的顺畅切换。",
    "practiceTips": [
      "六弦满把位和弦可用柔和拇指扫奏或轻快滚奏，避免高音突兀。",
      "分解段落保持均匀节奏，临近终止和弦时不要抢拍。",
      "左手按低音 G 时指尖竖直，防止误碰五弦空弦。"
    ]
  },
  {
    "id": "get-carulli-etude-op241-57",
    "slug": "carulli-op241-no57-guitar",
    "instrument": "guitar",
    "titleZh": "卡鲁利练习曲 Op. 241 No. 57（A 大调）",
    "titleEn": "Carulli Study Op. 241 No. 57 in A Major",
    "composer": "费迪南多·卡鲁利 Ferdinando Carulli",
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
    "description": "卡鲁利 Op. 241 第五十七首终卷练习，A 大调 4/4 拍，含 812 音符与 50 处多音和弦。",
    "techniqueFocus": [
      "长篇耐力控制",
      "和弦清晰衔接",
      "A 大调换把"
    ],
    "accentColor": "#be123c",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/get-carulli-etude-op241-57.json",
    "maxPolyphony": 4,
    "chordCount": 50,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 47,
    "names": {
      "popular": [
        "卡鲁利练习曲 Op. 241 No. 57",
        "Carulli Study Op. 241 No. 57 in A Major"
      ],
      "officialZh": "卡鲁利练习曲 Op. 241 No. 57（A 大调）",
      "officialEn": "Carulli Study Op. 241 No. 57 in A Major",
      "original": "Méthode complète pour guitare, Op. 241 n° 57",
      "originalLang": "French",
      "catalogOpus": "Op. 241 No. 57"
    },
    "year": "1825",
    "eraOrStyle": "早期古典吉他练习曲 · Early Classical Guitar Etude",
    "detailedIntro": "本作选自卡鲁利《吉他教程》Op. 241 后期进阶卷第 57 号，采用 A 大调 4/4 拍流动行板，共 812 个音符、50 处双至四声部和弦。全曲融合分解琶音、音阶与多声部和弦，是从初级走向中阶练习曲的综合作品。",
    "practiceTips": [
      "按 A-B-A 段落划分练习，重点巩固每段结尾的和声转折。",
      "在持续分解与四声部柱式和弦之间切换时，保持手腕轻盈放松。",
      "配合节拍器维持稳定行板速度，长乐句中适当微调音色冷暖。"
    ]
  }
];
