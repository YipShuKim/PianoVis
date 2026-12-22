import type { GuitarSongCatalogEntry } from '../../../types/guitar';

/**
 * Authentic public-domain beginner, pedagogical, and traditional folk fingerstyle guitar works
 * (55 complete works).
 *
 * Includes Fernando Sor Op. 60 Nos. 1-12, Ferdinando Carulli Method & Op. 241 pieces,
 * Mauro Giuliani Op. 50 & Op. 100 studies, Matteo Carcassi Op. 4 waltzes, Joseph Kuffner
 * and Anton Diabelli miniatures, and traditional folk, carol, and Baroque/Classical standards.
 *
 * Sources:
 * - MutopiaProject/MutopiaProject (compiled MIDI from LilyPond scores)
 * - GCraftsman/pd-score-corpus (CC0 solo guitar MIDI scores)
 * - maximoskp/classical_guitar_midi (public solo guitar MIDI archive)
 */
export const GUITAR_BEGINNER_CATALOG: GuitarSongCatalogEntry[] = [
  {
    "id": "gbg-sor-op60-01",
    "slug": "sor-op60-no1-guitar",
    "instrument": "guitar",
    "titleZh": "索尔入门练习曲 Op. 60 No. 1（C 大调）",
    "titleEn": "Sor Easy Study Op. 60 No. 1 in C Major",
    "composer": "费尔南多·索尔 Fernando Sor",
    "category": "beginner",
    "difficulty": 1,
    "difficultyLabel": "1 级",
    "bpm": 108,
    "tempoMarking": "Andante",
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
    "totalBeats": 63,
    "noteCount": 63,
    "description": "《初级吉他引论》开篇之作，全部音符落于第一把位高音三弦，零基础即可清晰识谱并学会交替拨弦。",
    "techniqueFocus": [
      "第一把位 C 大调识谱",
      "右手 i/m 交替拨弦",
      "平稳四拍子数拍"
    ],
    "accentColor": "#0ea5e9",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gbg-sor-op60-01.json",
    "maxPolyphony": 3,
    "chordCount": 2,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 58,
    "names": {
      "popular": [
        "索尔入门练习曲 Op. 60 No. 1",
        "Sor Easy Study Op. 60 No. 1 in C Major"
      ],
      "officialZh": "索尔入门练习曲 Op. 60 No. 1（C 大调）",
      "officialEn": "Sor Easy Study Op. 60 No. 1 in C Major",
      "original": "Sor Easy Study Op. 60 No. 1 in C Major",
      "originalLang": "English",
      "catalogOpus": "Op. 60 No. 1"
    },
    "year": "1837",
    "eraOrStyle": "古典吉他入门练习 · Beginner Classical Study",
    "detailedIntro": "索尔《初级引论》（Introduction à l'étude de la guitare, Op. 60）专为初学吉他手设计。第一首将音域精炼在高音弦与 G 弦舒适区间，无需大跨度伸展即可完整弹奏清晰可爱的古典乐句，是建立右手食中指交替拨弦与稳健拍感的理想起点。",
    "practiceTips": [
      "右手食指 i 与中指 m 严格交替拨奏单音旋律，避免用同一根手指连续拨弦。",
      "左手指尖贴近品丝后方垂直下按，让每颗四分与二分音符清亮饱满不发哑。",
      "结尾三声部主和弦保持各指圆润整齐同时发声。"
    ]
  },
  {
    "id": "gbg-sor-op60-02",
    "slug": "sor-op60-no2-guitar",
    "instrument": "guitar",
    "titleZh": "索尔入门练习曲 Op. 60 No. 2（C 大调）",
    "titleEn": "Sor Easy Study Op. 60 No. 2 in C Major",
    "composer": "费尔南多·索尔 Fernando Sor",
    "category": "beginner",
    "difficulty": 1,
    "difficultyLabel": "1 级",
    "bpm": 100,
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
    "totalBeats": 119,
    "noteCount": 135,
    "description": "轻盈优雅的三拍子 C 大调小曲，在初阶识谱中加入简单的双音和声呼应。",
    "techniqueFocus": [
      "3/4 拍强弱律动",
      "初级双音同步拨弦",
      "高音三弦清晰过渡"
    ],
    "accentColor": "#0ea5e9",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gbg-sor-op60-02.json",
    "maxPolyphony": 2,
    "chordCount": 6,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 35,
    "names": {
      "popular": [
        "索尔入门练习曲 Op. 60 No. 2",
        "Sor Easy Study Op. 60 No. 2 in C Major"
      ],
      "officialZh": "索尔入门练习曲 Op. 60 No. 2（C 大调）",
      "officialEn": "Sor Easy Study Op. 60 No. 2 in C Major",
      "original": "Sor Easy Study Op. 60 No. 2 in C Major",
      "originalLang": "English",
      "catalogOpus": "Op. 60 No. 2"
    },
    "year": "1837",
    "eraOrStyle": "古典吉他入门练习 · Beginner Classical Study",
    "detailedIntro": "第二首切换为柔和的三拍子，在第一首单音旋律的基础上巧妙引入六处双音落点。它让初学者第一次在简单优美的圆舞曲气氛里，体会两根琴弦同步震动带来的立体和声魅力。",
    "practiceTips": [
      "体会三拍子“强—弱—弱”的自然摆动，轻柔带出句首音符。",
      "遇双音处先让两根右手指尖轻轻贴弦定位，再同步向掌心轻拨。",
      "注意保持左手拇指平贴琴颈后侧中央，不要翘出指板上沿。"
    ]
  },
  {
    "id": "gbg-sor-op60-03",
    "slug": "sor-op60-no3-guitar",
    "instrument": "guitar",
    "titleZh": "索尔入门练习曲 Op. 60 No. 3（C 大调）",
    "titleEn": "Sor Easy Study Op. 60 No. 3 in C Major",
    "composer": "费尔南多·索尔 Fernando Sor",
    "category": "beginner",
    "difficulty": 1,
    "difficultyLabel": "1 级",
    "bpm": 108,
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
    "totalBeats": 95,
    "noteCount": 115,
    "description": "专门巩固低音弦识谱的 C 大调小曲，以温厚沉稳的四、五、六弦音色打牢拇指拨奏基础。",
    "techniqueFocus": [
      "低音弦五线谱定位",
      "右手拇指 p 独立发声",
      "G2–C4 温暖音域"
    ],
    "accentColor": "#38bdf8",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gbg-sor-op60-03.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 32,
    "names": {
      "popular": [
        "索尔入门练习曲 Op. 60 No. 3",
        "Sor Easy Study Op. 60 No. 3 in C Major"
      ],
      "officialZh": "索尔入门练习曲 Op. 60 No. 3（C 大调）",
      "officialEn": "Sor Easy Study Op. 60 No. 3 in C Major",
      "original": "Sor Easy Study Op. 60 No. 3 in C Major",
      "originalLang": "English",
      "catalogOpus": "Op. 60 No. 3"
    },
    "year": "1837",
    "eraOrStyle": "古典吉他入门练习 · Beginner Classical Study",
    "detailedIntro": "第三首特意把舞台交给吉他的三根低音弦，音域落在深沉温厚的 G2–C4。通过清晰平稳的四拍子进行，初学者能轻松熟悉下加线低音谱号并练就稳定松弛的右手大拇指拨弦手型。",
    "practiceTips": [
      "拇指 p 拨弦后顺势落在外侧放松回弹，避免手腕僵硬跟着往下砸。",
      "记住低音弦余振较长，换音时适当让前一个左手手指轻抬止音。",
      "边弹边轻声念出唱名，能迅速建立低音弦品位与乐谱的直观对应。"
    ]
  },
  {
    "id": "gbg-sor-op60-04",
    "slug": "sor-op60-no4-guitar",
    "instrument": "guitar",
    "titleZh": "索尔入门练习曲 Op. 60 No. 4（降 E 大调）",
    "titleEn": "Sor Easy Study Op. 60 No. 4 in E-flat Major",
    "composer": "费尔南多·索尔 Fernando Sor",
    "category": "beginner",
    "difficulty": 2,
    "difficultyLabel": "2 级",
    "bpm": 100,
    "tempoMarking": "Moderato",
    "timeSignature": {
      "numerator": 3,
      "denominator": 4
    },
    "keySignature": {
      "tonic": "Eb",
      "mode": "major",
      "sharps": -3,
      "labelZh": "降 E 大调 (3♭)",
      "labelEn": "E♭ Major (3♭)"
    },
    "totalBeats": 72,
    "noteCount": 107,
    "description": "罕见而温润的降 E 大调入门练习，用单线三拍子带领学习者初步认识降号调性指板规律。",
    "techniqueFocus": [
      "降号调指板认知",
      "跨低中音弦平滑衔接",
      "三拍子圆滑连奏"
    ],
    "accentColor": "#38bdf8",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gbg-sor-op60-04.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 32,
    "names": {
      "popular": [
        "索尔入门练习曲 Op. 60 No. 4",
        "Sor Easy Study Op. 60 No. 4 in E-flat Major"
      ],
      "officialZh": "索尔入门练习曲 Op. 60 No. 4（降 E 大调）",
      "officialEn": "Sor Easy Study Op. 60 No. 4 in E-flat Major",
      "original": "Sor Easy Study Op. 60 No. 4 in E-flat Major",
      "originalLang": "English",
      "catalogOpus": "Op. 60 No. 4"
    },
    "year": "1837",
    "eraOrStyle": "古典吉他入门练习 · Beginner Classical Study",
    "detailedIntro": "第四首在温和的 3/4 拍中带领初学者走出纯粹白键 C 大调，初尝降 E 大调柔和暖融的音色魅力。无需复杂和弦，只需舒展平稳地控制单音跨弦，便能稳步熟悉降 B、降 E、降 A 的基础指位。",
    "practiceTips": [
      "练习前先单独弹一遍降 E 大调音阶，明确三个降音的准确品位。",
      "右手拇指负责低音弦、i/m 负责中高音弦，提前规划自然的交接点。",
      "尽量用连贯呼吸弹出三拍子柔和的歌谣感，避免音与音之间生硬断开。"
    ]
  },
  {
    "id": "gbg-sor-op60-05",
    "slug": "sor-op60-no5-guitar",
    "instrument": "guitar",
    "titleZh": "索尔入门练习曲 Op. 60 No. 5（C 大调）",
    "titleEn": "Sor Easy Study Op. 60 No. 5 in C Major",
    "composer": "费尔南多·索尔 Fernando Sor",
    "category": "beginner",
    "difficulty": 2,
    "difficultyLabel": "2 级",
    "bpm": 80,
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
    "totalBeats": 119.5,
    "noteCount": 211,
    "description": "轻盈摇曳的 6/8 拍 C 大调船歌练习，开始建立低音伴奏与高音旋律并行的协调手感。",
    "techniqueFocus": [
      "6/8 拍船歌式摇曳",
      "p 与 i/m/a 配合分工",
      "低音与旋律初阶对话"
    ],
    "accentColor": "#0ea5e9",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gbg-sor-op60-05.json",
    "maxPolyphony": 2,
    "chordCount": 3,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 46,
    "names": {
      "popular": [
        "索尔入门练习曲 Op. 60 No. 5",
        "Sor Easy Study Op. 60 No. 5 in C Major"
      ],
      "officialZh": "索尔入门练习曲 Op. 60 No. 5（C 大调）",
      "officialEn": "Sor Easy Study Op. 60 No. 5 in C Major",
      "original": "Sor Easy Study Op. 60 No. 5 in C Major",
      "originalLang": "English",
      "catalogOpus": "Op. 60 No. 5"
    },
    "year": "1837",
    "eraOrStyle": "古典吉他入门练习 · Beginner Classical Study",
    "detailedIntro": "第五首在柔和甜美的 6/8 拍中正式开启“拇指低音 + 手指旋律”的古典吉他经典织体。二百一十余个音符轻松覆盖 E2–A4 黄金音域，既优美动听又极具实用教学价值。",
    "practiceTips": [
      "按照每小节两个大拍子轻轻摇摆，突出第 1 与第 4 个八分音符的自然韵律。",
      "右手拇指拨奏低音时不要带动食中指位置大幅晃动，保持手掌稳定。",
      "优先保证节奏流畅不断，再细致润色句尾渐弱收音。"
    ]
  },
  {
    "id": "gbg-sor-op60-06",
    "slug": "sor-op60-no6-guitar",
    "instrument": "guitar",
    "titleZh": "索尔入门练习曲 Op. 60 No. 6（C 大调）",
    "titleEn": "Sor Easy Study Op. 60 No. 6 in C Major",
    "composer": "费尔南多·索尔 Fernando Sor",
    "category": "beginner",
    "difficulty": 2,
    "difficultyLabel": "2 级",
    "bpm": 84,
    "tempoMarking": "Allegretto",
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
    "noteCount": 141,
    "description": "轻巧明快的 2/4 拍 C 大调对位练习，借十二处简洁双音引导初学者聆听双声部线条。",
    "techniqueFocus": [
      "简洁双声部层次",
      "轻快 2/4 拍步态",
      "左手基础保留指"
    ],
    "accentColor": "#0284c7",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gbg-sor-op60-06.json",
    "maxPolyphony": 2,
    "chordCount": 12,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 35,
    "names": {
      "popular": [
        "索尔入门练习曲 Op. 60 No. 6",
        "Sor Easy Study Op. 60 No. 6 in C Major"
      ],
      "officialZh": "索尔入门练习曲 Op. 60 No. 6（C 大调）",
      "officialEn": "Sor Easy Study Op. 60 No. 6 in C Major",
      "original": "Sor Easy Study Op. 60 No. 6 in C Major",
      "originalLang": "English",
      "catalogOpus": "Op. 60 No. 6"
    },
    "year": "1837",
    "eraOrStyle": "古典吉他入门练习 · Beginner Classical Study",
    "detailedIntro": "第六首以活泼可爱的 2/4 拍展开，十二处双音点缀在干净利落的音阶与分解乐句中，教初学者第一次同时兼顾低音根音保持与高音小旋律的轻盈跳跃。",
    "practiceTips": [
      "逢双音落点检查低音是否比高音略微饱满，维持清晰平衡。",
      "遇短促的跳进时提前用眼睛瞄准下一个品格，减少迟疑停顿。",
      "保持手指尖轻盈有弹性，体现小快板清新愉快的氛围。"
    ]
  },
  {
    "id": "gbg-sor-op60-07",
    "slug": "sor-op60-no7-guitar",
    "instrument": "guitar",
    "titleZh": "索尔入门练习曲 Op. 60 No. 7（C 大调）",
    "titleEn": "Sor Easy Study Op. 60 No. 7 in C Major",
    "composer": "费尔南多·索尔 Fernando Sor",
    "category": "beginner",
    "difficulty": 2,
    "difficultyLabel": "2 级",
    "bpm": 84,
    "tempoMarking": "Allegretto",
    "timeSignature": {
      "numerator": 3,
      "denominator": 8
    },
    "keySignature": {
      "tonic": "C",
      "mode": "major",
      "sharps": 0,
      "labelZh": "C 大调",
      "labelEn": "C Major"
    },
    "totalBeats": 59.5,
    "noteCount": 189,
    "description": "灵巧清脆的 3/8 拍 C 大调圆舞曲练习，三十余处双音与三声部开启真正的多声部独奏大门。",
    "techniqueFocus": [
      "3/8 拍轻盈舞步",
      "三十处双/三音切换",
      "右手三指协调同步"
    ],
    "accentColor": "#0284c7",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gbg-sor-op60-07.json",
    "maxPolyphony": 3,
    "chordCount": 31,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 39,
    "names": {
      "popular": [
        "索尔入门练习曲 Op. 60 No. 7",
        "Sor Easy Study Op. 60 No. 7 in C Major"
      ],
      "officialZh": "索尔入门练习曲 Op. 60 No. 7（C 大调）",
      "officialEn": "Sor Easy Study Op. 60 No. 7 in C Major",
      "original": "Sor Easy Study Op. 60 No. 7 in C Major",
      "originalLang": "English",
      "catalogOpus": "Op. 60 No. 7"
    },
    "year": "1837",
    "eraOrStyle": "古典吉他入门练习 · Beginner Classical Study",
    "detailedIntro": "第七首在可爱的 3/8 拍中显著增加多声部色彩，包含三十一处双音与三声部和弦落点。轻快跳跃的古典小舞曲风格令人百弹不厌，是新手跨越单音走向复调独奏的关键里程碑。",
    "practiceTips": [
      "把每小节第一拍弹得清晰温暖，第二、三拍伴奏轻巧收短，立刻就能弹出俏皮舞步感。",
      "同步拨奏三声部和弦时让 p/i/m 贴近琴弦同时轻勾，音色自然统一。",
      "分句反复慢练，熟悉 C 大调到 G7 与 F 周边和弦的简洁转换。"
    ]
  },
  {
    "id": "gbg-sor-op60-08",
    "slug": "sor-op60-no8-guitar",
    "instrument": "guitar",
    "titleZh": "索尔入门练习曲 Op. 60 No. 8（C 大调）",
    "titleEn": "Sor Easy Study Op. 60 No. 8 in C Major",
    "composer": "费尔南多·索尔 Fernando Sor",
    "category": "beginner",
    "difficulty": 2,
    "difficultyLabel": "2 级",
    "bpm": 84,
    "tempoMarking": "Andante",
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
    "totalBeats": 63,
    "noteCount": 81,
    "description": "沉静典雅的 C 大调慢速圣咏练习，二十处同步双音以缓慢节奏雕琢纯净圆润的和弦音色。",
    "techniqueFocus": [
      "圣咏式双音平衡",
      "慢速音色纯净度",
      "连贯的呼吸与保留指"
    ],
    "accentColor": "#38bdf8",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gbg-sor-op60-08.json",
    "maxPolyphony": 2,
    "chordCount": 20,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 38,
    "names": {
      "popular": [
        "索尔入门练习曲 Op. 60 No. 8",
        "Sor Easy Study Op. 60 No. 8 in C Major"
      ],
      "officialZh": "索尔入门练习曲 Op. 60 No. 8（C 大调）",
      "officialEn": "Sor Easy Study Op. 60 No. 8 in C Major",
      "original": "Sor Easy Study Op. 60 No. 8 in C Major",
      "originalLang": "English",
      "catalogOpus": "Op. 60 No. 8"
    },
    "year": "1837",
    "eraOrStyle": "古典吉他入门练习 · Beginner Classical Study",
    "detailedIntro": "第八首节奏舒缓、音符精炼（共八十一音，含二十处同步双音），如同一首宁静的小教堂合唱曲。慢速结构留出充沛时间让初学者静心聆听自己拨出的每一个双音是否圆润、干净且长短相宜。",
    "practiceTips": [
      "利用慢速仔细聆听双音余音是否均衡衰减，调整指甲角度避免尖锐刮弦。",
      "保持左手所有未变动指头安静留在原品格上，使和弦转换连绵无断痕。",
      "尝试以四小节为一个乐句做出细腻的渐强渐弱变化。"
    ]
  },
  {
    "id": "gbg-sor-op60-09",
    "slug": "sor-op60-no9-guitar",
    "instrument": "guitar",
    "titleZh": "索尔入门练习曲 Op. 60 No. 9（C 大调）",
    "titleEn": "Sor Easy Study Op. 60 No. 9 in C Major",
    "composer": "费尔南多·索尔 Fernando Sor",
    "category": "beginner",
    "difficulty": 2,
    "difficultyLabel": "2 级",
    "bpm": 88,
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
    "totalBeats": 63,
    "noteCount": 125,
    "description": "轻柔流畅的 C 大调分解小品，重点锻炼低音空弦与高音旋律交替的轻松过渡。",
    "techniqueFocus": [
      "低音与高音无缝切换",
      "左手紧凑预置手指",
      "温和均匀触弦"
    ],
    "accentColor": "#0ea5e9",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gbg-sor-op60-09.json",
    "maxPolyphony": 2,
    "chordCount": 3,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 34,
    "names": {
      "popular": [
        "索尔入门练习曲 Op. 60 No. 9",
        "Sor Easy Study Op. 60 No. 9 in C Major"
      ],
      "officialZh": "索尔入门练习曲 Op. 60 No. 9（C 大调）",
      "officialEn": "Sor Easy Study Op. 60 No. 9 in C Major",
      "original": "Sor Easy Study Op. 60 No. 9 in C Major",
      "originalLang": "English",
      "catalogOpus": "Op. 60 No. 9"
    },
    "year": "1837",
    "eraOrStyle": "古典吉他入门练习 · Beginner Classical Study",
    "detailedIntro": "第九首回归柔美轻盈的 C 大调 4/4 拍行板，以清晰规律的分解织体巩固右手拇指与食中无名指之间的协调感。全曲跨度克制在 G2–G4 之间，弹奏起来顺手惬意且极富歌唱感。",
    "practiceTips": [
      "右手手指保持接近琴弦的紧凑弧度，让分解音如流水般平顺连贯。",
      "注意控制开放低音弦 G 弦和 D 弦的延音，避免混叠干扰和声清晰度。",
      "保持平和匀速，体会每小节强拍自然带来的稳健律动。"
    ]
  },
  {
    "id": "gbg-sor-op60-10",
    "slug": "sor-op60-no10-guitar",
    "instrument": "guitar",
    "titleZh": "索尔入门练习曲 Op. 60 No. 10（C 大调）",
    "titleEn": "Sor Easy Study Op. 60 No. 10 in C Major",
    "composer": "费尔南多·索尔 Fernando Sor",
    "category": "beginner",
    "difficulty": 2,
    "difficultyLabel": "2 级",
    "bpm": 84,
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
    "totalBeats": 65,
    "noteCount": 121,
    "description": "经典低音根音配高音旋律练习，开始将吉他音域向下延展至最低空弦 E2。",
    "techniqueFocus": [
      "六弦低音 E2 运用",
      "高音旋律清晰突出",
      "四拍子舒展呼吸"
    ],
    "accentColor": "#0284c7",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gbg-sor-op60-10.json",
    "maxPolyphony": 3,
    "chordCount": 4,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 34,
    "names": {
      "popular": [
        "索尔入门练习曲 Op. 60 No. 10",
        "Sor Easy Study Op. 60 No. 10 in C Major"
      ],
      "officialZh": "索尔入门练习曲 Op. 60 No. 10（C 大调）",
      "officialEn": "Sor Easy Study Op. 60 No. 10 in C Major",
      "original": "Sor Easy Study Op. 60 No. 10 in C Major",
      "originalLang": "English",
      "catalogOpus": "Op. 60 No. 10"
    },
    "year": "1837",
    "eraOrStyle": "古典吉他入门练习 · Beginner Classical Study",
    "detailedIntro": "第十首完整囊括从最低六弦空弦 E2 至一弦高音 G4 的两八度余音域，用典雅平和的中板旋律引导初学者自如驾驭全部六根琴弦的音色过渡。",
    "practiceTips": [
      "拨奏六弦空弦 E2 时拇指从容顺滑划过，切勿用力猛压导致打品杂音。",
      "及时区分高音旋律与伴奏内声部的音量比例，令乐句主次鲜明。",
      "保持身体坐姿舒展，避免为了看清低音弦指位而过分歪头俯身。"
    ]
  },
  {
    "id": "gbg-sor-op60-11",
    "slug": "sor-op60-no11-guitar",
    "instrument": "guitar",
    "titleZh": "索尔入门练习曲 Op. 60 No. 11（G 大调）",
    "titleEn": "Sor Easy Study Op. 60 No. 11 in G Major",
    "composer": "费尔南多·索尔 Fernando Sor",
    "category": "beginner",
    "difficulty": 2,
    "difficultyLabel": "2 级",
    "bpm": 88,
    "tempoMarking": "Allegretto",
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
    "totalBeats": 95,
    "noteCount": 177,
    "description": "清新欢快的 G 大调 6/8 拍牧歌小品，在轻快跳跃的升 F 调性里锻炼右手流畅跨弦。",
    "techniqueFocus": [
      "G 大调升 F 识别",
      "6/8 拍轻盈跳跃感",
      "三声部柔和收束"
    ],
    "accentColor": "#10b981",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gbg-sor-op60-11.json",
    "maxPolyphony": 3,
    "chordCount": 5,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 45,
    "names": {
      "popular": [
        "索尔入门练习曲 Op. 60 No. 11",
        "Sor Easy Study Op. 60 No. 11 in G Major"
      ],
      "officialZh": "索尔入门练习曲 Op. 60 No. 11（G 大调）",
      "officialEn": "Sor Easy Study Op. 60 No. 11 in G Major",
      "original": "Sor Easy Study Op. 60 No. 11 in G Major",
      "originalLang": "English",
      "catalogOpus": "Op. 60 No. 11"
    },
    "year": "1837",
    "eraOrStyle": "古典吉他入门练习 · Beginner Classical Study",
    "detailedIntro": "第十一首转入阳光明媚的 G 大调，在 6/8 拍摇曳的牧歌节奏里引入清晰明亮的升 F 音。简洁的旋律与五处双/三声部点缀令这首小品听起来格外生动活泼，是初级升号调的极佳入门曲。",
    "practiceTips": [
      "确认曲谱中每个 F 音都准确弹在升 F 品位上，形成明亮准确的 G 大调色彩。",
      "以每小节两个轻快大拍子带动句意，切忌在升号换弦处突然拖慢速度。",
      "注意高音 D5 处的指尖垂直立起，确保高音明亮圆润。"
    ]
  },
  {
    "id": "gbg-sor-op60-12",
    "slug": "sor-op60-no12-guitar",
    "instrument": "guitar",
    "titleZh": "索尔入门练习曲 Op. 60 No. 12（G 大调）",
    "titleEn": "Sor Easy Study Op. 60 No. 12 in G Major",
    "composer": "费尔南多·索尔 Fernando Sor",
    "category": "beginner",
    "difficulty": 2,
    "difficultyLabel": "2 级",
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
    "totalBeats": 50,
    "noteCount": 149,
    "description": "轻盈干脆的 G 大调 2/4 拍双音小曲，逾三十处同步双音巩固初学者双声部配合信心。",
    "techniqueFocus": [
      "三十余处双音齐奏",
      "G 大调低高音对话",
      "清晰俐落的分句"
    ],
    "accentColor": "#10b981",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gbg-sor-op60-12.json",
    "maxPolyphony": 2,
    "chordCount": 33,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 49,
    "names": {
      "popular": [
        "索尔入门练习曲 Op. 60 No. 12",
        "Sor Easy Study Op. 60 No. 12 in G Major"
      ],
      "officialZh": "索尔入门练习曲 Op. 60 No. 12（G 大调）",
      "officialEn": "Sor Easy Study Op. 60 No. 12 in G Major",
      "original": "Sor Easy Study Op. 60 No. 12 in G Major",
      "originalLang": "English",
      "catalogOpus": "Op. 60 No. 12"
    },
    "year": "1837",
    "eraOrStyle": "古典吉他入门练习 · Beginner Classical Study",
    "detailedIntro": "第十二首以爽朗工整的 G 大调 2/4 拍收束前半程入门训练，三十三处同步双音整齐排列于一百五十余音符之间，仿佛两把小号轻快对答，帮助初学者稳稳建立多声部合奏般的独立控指能力。",
    "practiceTips": [
      "确保每对双音同时落点、同时收声，切勿出现拖泥带水的滚动音头。",
      "右手低音与高音保持统一音色明暗，展现 G 大调明快干净的古典韵味。",
      "按两小节一个小乐句练习换气感，弹起来会格外轻盈有趣。"
    ]
  },
  {
    "id": "gbg-carulli-skole-01",
    "slug": "carulli-waltz-op241-no1-guitar",
    "instrument": "guitar",
    "titleZh": "卡鲁利 C 大调圆舞曲 Op. 241 No. 1",
    "titleEn": "Carulli Waltz in C Major, Op. 241 No. 1",
    "composer": "费尔南多·卡鲁利 Ferdinando Carulli",
    "category": "beginner",
    "difficulty": 1,
    "difficultyLabel": "1 级",
    "bpm": 78,
    "tempoMarking": "Tempo di valse",
    "timeSignature": {
      "numerator": 3,
      "denominator": 8
    },
    "keySignature": {
      "tonic": "C",
      "mode": "major",
      "sharps": 0,
      "labelZh": "C 大调",
      "labelEn": "C Major"
    },
    "totalBeats": 35.5,
    "noteCount": 99,
    "description": "无数吉他初学者学会的第一首完整独奏曲，清澈可爱的 3/8 拍双音圆舞曲。",
    "techniqueFocus": [
      "入门第一首双音独奏",
      "3/8 拍优雅摇曳",
      "简单开放和弦切换"
    ],
    "accentColor": "#f43f5e",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gbg-carulli-skole-01.json",
    "maxPolyphony": 2,
    "chordCount": 33,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 54,
    "names": {
      "popular": [
        "卡鲁利 C 大调圆舞曲 Op. 241 No. 1",
        "Carulli Waltz in C Major, Op. 241 No. 1"
      ],
      "officialZh": "卡鲁利 C 大调圆舞曲 Op. 241 No. 1",
      "officialEn": "Carulli Waltz in C Major, Op. 241 No. 1",
      "original": "Carulli Waltz in C Major, Op. 241 No. 1",
      "originalLang": "English",
      "catalogOpus": "Op. 241 No. 1"
    },
    "year": "1825",
    "eraOrStyle": "经典入门圆舞曲 · Classic Beginner Waltz",
    "detailedIntro": "费尔南多·卡鲁利《Op. 241 No. 1 圆舞曲》几乎是全世界吉他入门教材出镜率最高的“第一首独奏曲”。整曲三十三处双音轻松落于 C 大调第一把位，零压力即可弹出完整优雅的三拍子舞曲韵味。",
    "practiceTips": [
      "抓准每小节第一拍轻柔温暖的低音根音，二、三拍用轻巧双音自然承接。",
      "保持左手拇指位置不动，仅靠一二三指简洁切换就能流畅演奏整曲。",
      "适度控制速度，把每一个小节都弹成优美的圆舞曲旋转步伐。"
    ]
  },
  {
    "id": "gbg-carulli-skole-06",
    "slug": "carulli-waltz-op241-no4-guitar",
    "instrument": "guitar",
    "titleZh": "卡鲁利 G 大调圆舞曲 Op. 241 No. 4",
    "titleEn": "Carulli Waltz in G Major, Op. 241 No. 4",
    "composer": "费尔南多·卡鲁利 Ferdinando Carulli",
    "category": "beginner",
    "difficulty": 2,
    "difficultyLabel": "2 级",
    "bpm": 92,
    "tempoMarking": "Tempo di valse",
    "timeSignature": {
      "numerator": 3,
      "denominator": 8
    },
    "keySignature": {
      "tonic": "G",
      "mode": "major",
      "sharps": 1,
      "labelZh": "G 大调 (1♯)",
      "labelEn": "G Major (1♯)"
    },
    "totalBeats": 47.5,
    "noteCount": 101,
    "description": "轻快明亮的 G 大调入门圆舞曲，包含十处双音至四声部开放和弦衔接。",
    "techniqueFocus": [
      "G 大调开放和弦转换",
      "3/8 拍弹性律动",
      "四声部收束平衡"
    ],
    "accentColor": "#f43f5e",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gbg-carulli-skole-06.json",
    "maxPolyphony": 4,
    "chordCount": 10,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 40,
    "names": {
      "popular": [
        "卡鲁利 G 大调圆舞曲 Op. 241 No. 4",
        "Carulli Waltz in G Major, Op. 241 No. 4"
      ],
      "officialZh": "卡鲁利 G 大调圆舞曲 Op. 241 No. 4",
      "officialEn": "Carulli Waltz in G Major, Op. 241 No. 4",
      "original": "Carulli Waltz in G Major, Op. 241 No. 4",
      "originalLang": "English",
      "catalogOpus": "Op. 241 No. 4"
    },
    "year": "1825",
    "eraOrStyle": "经典入门圆舞曲 · Classic Beginner Waltz",
    "detailedIntro": "选自卡鲁利经典教材第 6 课的 G 大调圆舞曲（Op. 241 No. 4），在清澈欢快的升 F 调性里穿插灵巧的跑动音型与温暖的四声部和弦落点，让入门者体会越来越丰满的独奏音响。",
    "practiceTips": [
      "留意升 F 导音在 G 大调和声中的清晰解决，指尖贴近品丝按实。",
      "遇到四声部收束和弦提前做好 p/i/m/a 定位，温柔齐拨。",
      "保持轻快的舞步感，在句尾稍微放轻力度收音。"
    ]
  },
  {
    "id": "gbg-carulli-skole-08",
    "slug": "carulli-andantino-op241-no5-guitar",
    "instrument": "guitar",
    "titleZh": "卡鲁利小行板与行板 Op. 241 No. 5（G 大调）",
    "titleEn": "Carulli Andantino & Andante in G Major, Op. 241 No. 5",
    "composer": "费尔南多·卡鲁利 Ferdinando Carulli",
    "category": "beginner",
    "difficulty": 2,
    "difficultyLabel": "2 级",
    "bpm": 72,
    "tempoMarking": "Andantino",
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
    "totalBeats": 31.5,
    "noteCount": 142,
    "description": "沉静典雅的 G 大调 2/4 拍歌谣小品，二十四处双音营造温和舒展的古典歌唱感。",
    "techniqueFocus": [
      "歌唱性双音连奏",
      "温和慢板控制",
      "低音线条清晰走向"
    ],
    "accentColor": "#fb7185",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gbg-carulli-skole-08.json",
    "maxPolyphony": 2,
    "chordCount": 24,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 37,
    "names": {
      "popular": [
        "卡鲁利小行板与行板 Op. 241 No. 5",
        "Carulli Andantino & Andante in G Major, Op. 241 No. 5"
      ],
      "officialZh": "卡鲁利小行板与行板 Op. 241 No. 5（G 大调）",
      "officialEn": "Carulli Andantino & Andante in G Major, Op. 241 No. 5",
      "original": "Carulli Andantino & Andante in G Major, Op. 241 No. 5",
      "originalLang": "English",
      "catalogOpus": "Op. 241 No. 5"
    },
    "year": "1825",
    "eraOrStyle": "早期古典吉他小品 · Early Classical Easy Piece",
    "detailedIntro": "这首来自《Op. 241》第 5 号的 G 大调小行板以平稳优雅的 2/4 拍展开，二十四处精致双音勾勒出如同古典小夜曲般温柔舒展的旋律线条，非常适合训练初学者放慢节奏去打磨音色。",
    "practiceTips": [
      "避免因音符简单而仓促弹快，细品每个双音的温暖共鸣。",
      "右手拇指轻轻托起 G 与 D 低音弦，高音旋律保持平滑歌唱感。",
      "注意乐句中段微小的明暗对比，试着用触弦位置微调音色。"
    ]
  },
  {
    "id": "gbg-carulli-skole-11",
    "slug": "carulli-valse-skole-11-guitar",
    "instrument": "guitar",
    "titleZh": "卡鲁利 D 大调圆舞曲（教程 No. 11）",
    "titleEn": "Carulli Waltz in D Major (Method No. 11)",
    "composer": "费尔南多·卡鲁利 Ferdinando Carulli",
    "category": "beginner",
    "difficulty": 2,
    "difficultyLabel": "2 级",
    "bpm": 78,
    "tempoMarking": "Tempo di valse",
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
    "totalBeats": 35.5,
    "noteCount": 128,
    "description": "明亮通透的 D 大调入门圆舞曲，三十二处双音与三声部和弦呈现清脆悦耳的双升号色彩。",
    "techniqueFocus": [
      "D 大调开放 D 弦共鸣",
      "三声部和弦均匀发声",
      "3/8 拍舞曲轻盈弹性"
    ],
    "accentColor": "#e11d48",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gbg-carulli-skole-11.json",
    "maxPolyphony": 3,
    "chordCount": 32,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 34,
    "names": {
      "popular": [
        "卡鲁利 D 大调圆舞曲",
        "Carulli Waltz in D Major (Method No. 11)"
      ],
      "officialZh": "卡鲁利 D 大调圆舞曲（教程 No. 11）",
      "officialEn": "Carulli Waltz in D Major (Method No. 11)",
      "original": "Carulli Waltz in D Major (Method No. 11)",
      "originalLang": "English",
      "catalogOpus": "Guitar-Skole No. 11"
    },
    "year": "1825",
    "eraOrStyle": "经典入门圆舞曲 · Classic Beginner Waltz",
    "detailedIntro": "选自卡鲁利教程第 11 号的 D 大调圆舞曲，充分利用空弦 D 与 A 的丰满共鸣，在三十余处双音及三声部和弦中散发出意大利民谣般清脆愉快的气息。",
    "practiceTips": [
      "确认升 F 与升 C 音位精准，不要让相邻空弦干扰和弦纯净度。",
      "遇到三声部和弦时指尖保持贴弦整齐拨出，让 D 大调和声璀璨绽放。",
      "每小节第一拍略微加重并放松肩部，营造自然流动的圆舞曲波浪。"
    ]
  },
  {
    "id": "gbg-carulli-skole-13",
    "slug": "carulli-andante-grazioso-skole-13-guitar",
    "instrument": "guitar",
    "titleZh": "卡鲁利优美行板（教程 No. 13，D 大调）",
    "titleEn": "Carulli Andante grazioso in D Major (Method No. 13)",
    "composer": "费尔南多·卡鲁利 Ferdinando Carulli",
    "category": "beginner",
    "difficulty": 3,
    "difficultyLabel": "3 级",
    "bpm": 72,
    "tempoMarking": "Andante grazioso",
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
    "totalBeats": 49.875,
    "noteCount": 229,
    "description": "经典 D 大调三声部抒情小品，五十五处双至三声部和弦如弦乐三重奏般温润丰盈。",
    "techniqueFocus": [
      "三声部持续歌唱",
      "D 大调把位衔接",
      "温和连贯的分句呼吸"
    ],
    "accentColor": "#be123c",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gbg-carulli-skole-13.json",
    "maxPolyphony": 3,
    "chordCount": 55,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 39,
    "names": {
      "popular": [
        "卡鲁利优美行板",
        "Carulli Andante grazioso in D Major (Method No. 13)"
      ],
      "officialZh": "卡鲁利优美行板（教程 No. 13，D 大调）",
      "officialEn": "Carulli Andante grazioso in D Major (Method No. 13)",
      "original": "Carulli Andante grazioso in D Major (Method No. 13)",
      "originalLang": "English",
      "catalogOpus": "Guitar-Skole No. 13"
    },
    "year": "1825",
    "eraOrStyle": "早期古典吉他小品 · Early Classical Easy Piece",
    "detailedIntro": "这首《优美行板》显著丰富了初级教学曲集的音响厚度，全曲二百二十余音符里包含五十五处和弦落点（逾半数达三声部）。优美从容的 D 大调旋律在柔和伴奏上起伏，是迈向中阶古典小品的完美跳板。",
    "practiceTips": [
      "优先突出最高音旋律线的歌唱方向，让中低音声部温顺烘托。",
      "遇到三声部密集转换时提前找好共同保留指，避免乐句断开。",
      "用轻柔均匀的触弦力度演奏，凸显“优美”（grazioso）的雅致气质。"
    ]
  },
  {
    "id": "gbg-carulli-skole-17",
    "slug": "carulli-valse-skole-17-guitar",
    "instrument": "guitar",
    "titleZh": "卡鲁利 E 大调圆舞曲（教程 No. 17）",
    "titleEn": "Carulli Waltz in E Major (Method No. 17)",
    "composer": "费尔南多·卡鲁利 Ferdinando Carulli",
    "category": "beginner",
    "difficulty": 3,
    "difficultyLabel": "3 级",
    "bpm": 78,
    "tempoMarking": "Tempo di valse",
    "timeSignature": {
      "numerator": 3,
      "denominator": 8
    },
    "keySignature": {
      "tonic": "E",
      "mode": "major",
      "sharps": 4,
      "labelZh": "E 大调 (4♯)",
      "labelEn": "E Major (4♯)"
    },
    "totalBeats": 47.5,
    "noteCount": 212,
    "description": "光辉饱满的 E 大调入门进阶圆舞曲，五十四处和弦最高达四声部，初探四升号明亮指型。",
    "techniqueFocus": [
      "E 大调四升号熟悉",
      "四声部饱满和弦",
      "3/8 拍流畅换把"
    ],
    "accentColor": "#9f1239",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gbg-carulli-skole-17.json",
    "maxPolyphony": 4,
    "chordCount": 54,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 36,
    "names": {
      "popular": [
        "卡鲁利 E 大调圆舞曲",
        "Carulli Waltz in E Major (Method No. 17)"
      ],
      "officialZh": "卡鲁利 E 大调圆舞曲（教程 No. 17）",
      "officialEn": "Carulli Waltz in E Major (Method No. 17)",
      "original": "Carulli Waltz in E Major (Method No. 17)",
      "originalLang": "English",
      "catalogOpus": "Guitar-Skole No. 17"
    },
    "year": "1825",
    "eraOrStyle": "经典入门圆舞曲 · Classic Beginner Waltz",
    "detailedIntro": "第 17 号步入吉他音响最为辉煌的 E 大调，借助开放低音 E 与高音 e1 的天然泛音，五十四处双至四声部和弦在 3/8 拍中熠熠生辉。非常适合初学者第一次系统适应四个升号的标准指型。",
    "practiceTips": [
      "提前记住升 F、升 C、升 G、升 D 四个关键升音位置，尤其是三弦一品的升 G。",
      "四声部和弦释放时放松掌心，防止强力勾弦引起刺耳金属感。",
      "用轻盈流畅的舞步速度串起上下段对比，感受 E 大调温暖辉煌的色彩。"
    ]
  },
  {
    "id": "gbg-carulli-skole-20",
    "slug": "carulli-poco-allegro-skole-20-guitar",
    "instrument": "guitar",
    "titleZh": "卡鲁利稍快板小品（教程 No. 20，F 大调）",
    "titleEn": "Carulli Poco Allegro in F Major (Method No. 20)",
    "composer": "费尔南多·卡鲁利 Ferdinando Carulli",
    "category": "beginner",
    "difficulty": 3,
    "difficultyLabel": "3 级",
    "bpm": 84,
    "tempoMarking": "Poco allegro",
    "timeSignature": {
      "numerator": 3,
      "denominator": 8
    },
    "keySignature": {
      "tonic": "F",
      "mode": "major",
      "sharps": -1,
      "labelZh": "F 大调 (1♭)",
      "labelEn": "F Major (1♭)"
    },
    "totalBeats": 47.5,
    "noteCount": 186,
    "description": "轻快敏捷的 F 大调小品，锻炼降号调性下的快速分解音型与四声部收束和弦。",
    "techniqueFocus": [
      "F 大调降 B 熟悉",
      "灵巧 3/8 拍分解跑动",
      "四声部收束平衡"
    ],
    "accentColor": "#e11d48",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gbg-carulli-skole-20.json",
    "maxPolyphony": 4,
    "chordCount": 2,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 33,
    "names": {
      "popular": [
        "卡鲁利稍快板小品",
        "Carulli Poco Allegro in F Major (Method No. 20)"
      ],
      "officialZh": "卡鲁利稍快板小品（教程 No. 20，F 大调）",
      "officialEn": "Carulli Poco Allegro in F Major (Method No. 20)",
      "original": "Carulli Poco Allegro in F Major (Method No. 20)",
      "originalLang": "English",
      "catalogOpus": "Guitar-Skole No. 20"
    },
    "year": "1825",
    "eraOrStyle": "早期古典吉他小品 · Early Classical Easy Piece",
    "detailedIntro": "第 20 号转向温暖明亮的 F 大调，以轻巧敏捷的 3/8 拍音型串联近二百个音符与两处饱满四声部终止和弦。它既锻炼初学者适应降 B 音与小横按过渡，也带来愉快明朗的演奏成就感。",
    "practiceTips": [
      "练习降 B 音与自然 C 音的干净交替，保持手指紧贴品丝发力轻松。",
      "保持右手食中指在快速跑动中动作小巧均匀，避免换弦跳拍。",
      "结尾四声部和弦留出充分余振，享受 F 大调温暖厚实的共鸣。"
    ]
  },
  {
    "id": "gbg-carulli-op241-03",
    "slug": "carulli-allegretto-op241-no3-guitar",
    "instrument": "guitar",
    "titleZh": "卡鲁利小快板 Op. 241 No. 3（G 大调）",
    "titleEn": "Carulli Allegretto in G Major, Op. 241 No. 3",
    "composer": "费尔南多·卡鲁利 Ferdinando Carulli",
    "category": "beginner",
    "difficulty": 3,
    "difficultyLabel": "3 级",
    "bpm": 108,
    "tempoMarking": "Allegretto",
    "timeSignature": {
      "numerator": 3,
      "denominator": 8
    },
    "timeSignatureChanges": [
      {
        "beat": 1.5,
        "numerator": 6,
        "denominator": 8
      }
    ],
    "keySignature": {
      "tonic": "G",
      "mode": "major",
      "sharps": 1,
      "labelZh": "G 大调 (1♯)",
      "labelEn": "G Major (1♯)"
    },
    "totalBeats": 241.5,
    "noteCount": 557,
    "description": "经典 G 大调入门小快板，逾五百音符分布一百二十九处双音与三声部和弦，洋溢轻快舞曲活力。",
    "techniqueFocus": [
      "百余处轻巧双音切换",
      "3/8 拍敏捷舞步",
      "开放弦低音平衡"
    ],
    "accentColor": "#f43f5e",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gbg-carulli-op241-03.json",
    "maxPolyphony": 3,
    "chordCount": 129,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 42,
    "names": {
      "popular": [
        "卡鲁利小快板 Op. 241 No. 3",
        "Carulli Allegretto in G Major, Op. 241 No. 3"
      ],
      "officialZh": "卡鲁利小快板 Op. 241 No. 3（G 大调）",
      "officialEn": "Carulli Allegretto in G Major, Op. 241 No. 3",
      "original": "Carulli Allegretto in G Major, Op. 241 No. 3",
      "originalLang": "English",
      "catalogOpus": "Op. 241 No. 3"
    },
    "year": "1825",
    "eraOrStyle": "早期古典吉他小品 · Early Classical Easy Piece",
    "detailedIntro": "选自卡鲁利《Op. 241》的第三号小快板篇幅充沛（五百五十余音符），以明朗欢快的 G 大调 3/8 拍串联一百二十九处双音与三声部和弦（五十四处为三声部），极具现场表演趣味与双手协调训练价值。",
    "practiceTips": [
      "把全曲当作一首轻快跳跃的小圆舞曲去演绎，强调每小节第一拍的弹性。",
      "右手同步拨奏三声部和弦时手指放松整齐，高音主旋律清晰突出。",
      "分段巩固反复段落的指法一致性，让节奏越弹越从容流畅。"
    ]
  },
  {
    "id": "gbg-carulli-op241-10",
    "slug": "carulli-rondo-op241-no10-guitar",
    "instrument": "guitar",
    "titleZh": "卡鲁利回旋曲 Op. 241 No. 10（A 大调）",
    "titleEn": "Carulli Rondo in A Major, Op. 241 No. 10",
    "composer": "费尔南多·卡鲁利 Ferdinando Carulli",
    "category": "beginner",
    "difficulty": 3,
    "difficultyLabel": "3 级",
    "bpm": 108,
    "tempoMarking": "Allegretto",
    "timeSignature": {
      "numerator": 3,
      "denominator": 8
    },
    "timeSignatureChanges": [
      {
        "beat": 1.5,
        "numerator": 6,
        "denominator": 8
      }
    ],
    "keySignature": {
      "tonic": "A",
      "mode": "major",
      "sharps": 3,
      "labelZh": "A 大调 (3♯)",
      "labelEn": "A Major (3♯)"
    },
    "totalBeats": 289.5,
    "noteCount": 714,
    "description": "经典入门回旋曲，七百余音符与一百八十六处双音和弦带来充满惊喜的主题再现乐趣。",
    "techniqueFocus": [
      "回旋曲式结构对比",
      "高频双音轻快跳跃",
      "A 大调三个升号掌握"
    ],
    "accentColor": "#be123c",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gbg-carulli-op241-10.json",
    "maxPolyphony": 4,
    "chordCount": 186,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 45,
    "names": {
      "popular": [
        "卡鲁利回旋曲 Op. 241 No. 10",
        "Carulli Rondo in A Major, Op. 241 No. 10"
      ],
      "officialZh": "卡鲁利回旋曲 Op. 241 No. 10（A 大调）",
      "officialEn": "Carulli Rondo in A Major, Op. 241 No. 10",
      "original": "Carulli Rondo in A Major, Op. 241 No. 10",
      "originalLang": "English",
      "catalogOpus": "Op. 241 No. 10"
    },
    "year": "1825",
    "eraOrStyle": "早期古典吉他小品 · Early Classical Easy Piece",
    "detailedIntro": "这首 A 大调回旋曲是初级吉他学习者接触“大型曲式”的极佳范本。七百余音符中密布一百八十六处双音与三至四声部和弦，欢快的主题在对比插部后一次次光彩再现，弹奏起来成就感十足。",
    "practiceTips": [
      "用清晰的音色冷暖区分主题 A 与插部 B、C，讲出完整的音乐故事。",
      "遇密集双音换位保持左手腕放松微移，避免急躁造成按弦偏音。",
      "利用开放 A 与 E 低音弦衔接把位切换，使整首回旋曲听起来行云流水。"
    ]
  },
  {
    "id": "gbg-carulli-op241-21",
    "slug": "carulli-valse-op241-no21-guitar",
    "instrument": "guitar",
    "titleZh": "卡鲁利 e 小调圆舞曲 Op. 241 No. 21",
    "titleEn": "Carulli Waltz in E Minor, Op. 241 No. 21",
    "composer": "费尔南多·卡鲁利 Ferdinando Carulli",
    "category": "beginner",
    "difficulty": 3,
    "difficultyLabel": "3 级",
    "bpm": 84,
    "tempoMarking": "Tempo di valse",
    "timeSignature": {
      "numerator": 3,
      "denominator": 8
    },
    "timeSignatureChanges": [
      {
        "beat": 1,
        "numerator": 3,
        "denominator": 8
      }
    ],
    "keySignature": {
      "tonic": "E",
      "mode": "minor",
      "sharps": 1,
      "labelZh": "e 小调 (1♯)",
      "labelEn": "E Minor (1♯)"
    },
    "totalBeats": 121,
    "noteCount": 508,
    "description": "深情优美的 e 小调圆舞曲，五百余音符融汇七十四处双至四声部和弦，极具小品表现力。",
    "techniqueFocus": [
      "e 小调抒情圆舞曲",
      "四声部饱满和声",
      "低音与高音层次"
    ],
    "accentColor": "#6d28d9",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gbg-carulli-op241-21.json",
    "maxPolyphony": 4,
    "chordCount": 74,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 42,
    "names": {
      "popular": [
        "卡鲁利 e 小调圆舞曲 Op. 241 No. 21",
        "Carulli Waltz in E Minor, Op. 241 No. 21"
      ],
      "officialZh": "卡鲁利 e 小调圆舞曲 Op. 241 No. 21",
      "officialEn": "Carulli Waltz in E Minor, Op. 241 No. 21",
      "original": "Carulli Waltz in E Minor, Op. 241 No. 21",
      "originalLang": "English",
      "catalogOpus": "Op. 241 No. 21"
    },
    "year": "1825",
    "eraOrStyle": "经典入门圆舞曲 · Classic Beginner Waltz",
    "detailedIntro": "选自《Op. 241》的 e 小调圆舞曲（No. 21）宛如一首浪漫含蓄的小夜曲，借助开放低音 E 的悠长共振托起柔美忧伤的三拍子舞步，七十四处双音与三至四声部和弦层次丰润动人。",
    "practiceTips": [
      "放慢一拍仔细聆听 e 小调中升 D 导音的优雅张力，再温柔落回主和弦。",
      "右手贴近指板尾端拨奏，为小调圆舞曲渲染温暖幽静的木质音色。",
      "注意保持三拍子低音重音干净，切勿让前一小节空弦 E 拖混后一小节和声。"
    ]
  },
  {
    "id": "gbg-carulli-op241-56",
    "slug": "carulli-etude-op241-no56-guitar",
    "instrument": "guitar",
    "titleZh": "卡鲁利 C 大调练习曲 Op. 241 No. 56",
    "titleEn": "Carulli Study in C Major, Op. 241 No. 56",
    "composer": "费尔南多·卡鲁利 Ferdinando Carulli",
    "category": "beginner",
    "difficulty": 3,
    "difficultyLabel": "3 级",
    "bpm": 68,
    "tempoMarking": "Andante",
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
    "totalBeats": 198,
    "noteCount": 721,
    "description": "经典长篇 C 大调进阶小曲，七百余音符以流动分解音型与二十八处和弦巩固全面双手协调。",
    "techniqueFocus": [
      "七百音级琶音连贯性",
      "宽音域换把过渡",
      "四声部收束平衡"
    ],
    "accentColor": "#f43f5e",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gbg-carulli-op241-56.json",
    "maxPolyphony": 4,
    "chordCount": 28,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 36,
    "names": {
      "popular": [
        "卡鲁利 C 大调练习曲 Op. 241 No. 56",
        "Carulli Study in C Major, Op. 241 No. 56"
      ],
      "officialZh": "卡鲁利 C 大调练习曲 Op. 241 No. 56",
      "officialEn": "Carulli Study in C Major, Op. 241 No. 56",
      "original": "Carulli Study in C Major, Op. 241 No. 56",
      "originalLang": "English",
      "catalogOpus": "Op. 241 No. 56"
    },
    "year": "1825",
    "eraOrStyle": "早期古典吉他小品 · Early Classical Easy Piece",
    "detailedIntro": "紧邻终卷第 57 号的 Op. 241 No. 56，以从容明亮的 C 大调 4/4 拍铺展逾七百二十个音符，纵跨 F2 至高把位 E5，穿插二十八处饱满和弦落点，是从初级迈向正式练习曲体系的理想结业作品。",
    "practiceTips": [
      "先按每四小节为单位划分和声起伏，确保长篇流动乐句富有歌唱感。",
      "高音 E5 处提前规划左手指尖移位，避免匆忙滑碰相邻琴弦。",
      "保持右手掌心放松稳定，匀速推进直到最后的终止和弦。"
    ]
  },
  {
    "id": "gbg-giuliani-op50-01",
    "slug": "giuliani-op50-no1-guitar",
    "instrument": "guitar",
    "titleZh": "朱利亚尼轻松练习曲 Op. 50 No. 1（C 大调）",
    "titleEn": "Giuliani Easy Study Op. 50 No. 1 in C Major",
    "composer": "毛罗·朱利亚尼 Mauro Giuliani",
    "category": "beginner",
    "difficulty": 2,
    "difficultyLabel": "2 级",
    "bpm": 96,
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
    "totalBeats": 96,
    "noteCount": 177,
    "description": "《蝴蝶》同源时代轻松小品，五十四处整齐清脆的双音让初阶三拍子悦耳动听。",
    "techniqueFocus": [
      "整齐同步的五十四处双音",
      "3/4 拍柔和歌唱感",
      "中高把位舒适识谱"
    ],
    "accentColor": "#eab308",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gbg-giuliani-op50-01.json",
    "maxPolyphony": 2,
    "chordCount": 54,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 41,
    "names": {
      "popular": [
        "朱利亚尼轻松练习曲 Op. 50 No. 1",
        "Giuliani Easy Study Op. 50 No. 1 in C Major"
      ],
      "officialZh": "朱利亚尼轻松练习曲 Op. 50 No. 1（C 大调）",
      "officialEn": "Giuliani Easy Study Op. 50 No. 1 in C Major",
      "original": "Giuliani Easy Study Op. 50 No. 1 in C Major",
      "originalLang": "English",
      "catalogOpus": "Op. 50 No. 1"
    },
    "year": "1814",
    "eraOrStyle": "维也纳古典入门小品 · Viennese Classical Easy Piece",
    "detailedIntro": "朱利亚尼 Op. 50《休闲时光》（Le Papillon 的姐妹教程集）专为年轻琴童与爱好者创作。第一首在清澈优雅的 C 大调 3/4 拍里安排五十四处轻盈双音，旋律简洁上口、和声端正明快。",
    "practiceTips": [
      "右手同步轻勾双音时保持手指弧度自然一致，不要僵硬扣弦。",
      "留心高音线条 G5 的清脆度，指尖轻巧按实即可不必死压。",
      "把每小节第一拍弹得温和饱满，展现出维也纳圆舞曲的轻盈气息。"
    ]
  },
  {
    "id": "gbg-giuliani-op50-02",
    "slug": "giuliani-op50-no2-guitar",
    "instrument": "guitar",
    "titleZh": "朱利亚尼轻松练习曲 Op. 50 No. 2（C 大调）",
    "titleEn": "Giuliani Easy Study Op. 50 No. 2 in C Major",
    "composer": "毛罗·朱利亚尼 Mauro Giuliani",
    "category": "beginner",
    "difficulty": 3,
    "difficultyLabel": "3 级",
    "bpm": 92,
    "tempoMarking": "Allegretto",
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
    "totalBeats": 65.5,
    "noteCount": 287,
    "description": "轻快跳跃的 2/4 拍 C 大调小曲，八十七处和弦最高达五声部，短小精悍且音响丰满。",
    "techniqueFocus": [
      "八十七处双至五声部切换",
      "2/4 拍明朗节奏弹性",
      "轻快收放呼吸"
    ],
    "accentColor": "#eab308",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gbg-giuliani-op50-02.json",
    "maxPolyphony": 5,
    "chordCount": 87,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 37,
    "names": {
      "popular": [
        "朱利亚尼轻松练习曲 Op. 50 No. 2",
        "Giuliani Easy Study Op. 50 No. 2 in C Major"
      ],
      "officialZh": "朱利亚尼轻松练习曲 Op. 50 No. 2（C 大调）",
      "officialEn": "Giuliani Easy Study Op. 50 No. 2 in C Major",
      "original": "Giuliani Easy Study Op. 50 No. 2 in C Major",
      "originalLang": "English",
      "catalogOpus": "Op. 50 No. 2"
    },
    "year": "1814",
    "eraOrStyle": "维也纳古典入门小品 · Viennese Classical Easy Piece",
    "detailedIntro": "第二首在明朗利落的 2/4 拍中融入八十七处同步多音落点，并在高潮收束处呈现饱满五声部和弦！短小轻盈却毫不单薄，十分适合巩固快速换指与明朗清晰的右手颗粒感。",
    "practiceTips": [
      "把速度先控制在每分钟 72 拍练熟双音切换，确保音准扎实后再提速至轻快小快板。",
      "五声部终止和弦保持指尖齐整同时释放，获得饱满通透的收尾。",
      "注意弱拍短促休止处的轻柔止音，令曲趣更加活泼伶俐。"
    ]
  },
  {
    "id": "gbg-giuliani-op50-03",
    "slug": "giuliani-op50-no3-guitar",
    "instrument": "guitar",
    "titleZh": "朱利亚尼轻松练习曲 Op. 50 No. 3（C 大调）",
    "titleEn": "Giuliani Easy Study Op. 50 No. 3 in C Major",
    "composer": "毛罗·朱利亚尼 Mauro Giuliani",
    "category": "beginner",
    "difficulty": 3,
    "difficultyLabel": "3 级",
    "bpm": 108,
    "tempoMarking": "Allegro",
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
    "noteCount": 182,
    "description": "轻盈俐落的 C 大调快速练习，以明亮单音跑动与二十九处双至四声部和弦交错推进。",
    "techniqueFocus": [
      "明亮快速交替拨弦",
      "双音与四声部切换",
      "2/4 拍灵巧重音"
    ],
    "accentColor": "#ca8a04",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gbg-giuliani-op50-03.json",
    "maxPolyphony": 4,
    "chordCount": 29,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 33,
    "names": {
      "popular": [
        "朱利亚尼轻松练习曲 Op. 50 No. 3",
        "Giuliani Easy Study Op. 50 No. 3 in C Major"
      ],
      "officialZh": "朱利亚尼轻松练习曲 Op. 50 No. 3（C 大调）",
      "officialEn": "Giuliani Easy Study Op. 50 No. 3 in C Major",
      "original": "Giuliani Easy Study Op. 50 No. 3 in C Major",
      "originalLang": "English",
      "catalogOpus": "Op. 50 No. 3"
    },
    "year": "1814",
    "eraOrStyle": "维也纳古典入门小品 · Viennese Classical Easy Piece",
    "detailedIntro": "Op. 50 第三首充满阳光气息，明朗跳跃的级进旋律穿插二十九处干净利落的双音、三声部与四声部和弦，让学习者在愉快的维也纳小快板气氛里提升右手食中指速度与和弦定位精准度。",
    "practiceTips": [
      "单音跑动保持右手 i、m 严格交替，音量均等清脆。",
      "遇到四声部和弦提前做好指型准备，不要因为切换迟疑破坏拍子。",
      "句尾轻轻上扬收束，带出俏皮灵动的古典韵味。"
    ]
  },
  {
    "id": "gbg-giuliani-op50-08",
    "slug": "giuliani-op50-no8-guitar",
    "instrument": "guitar",
    "titleZh": "朱利亚尼轻松练习曲 Op. 50 No. 8（G 大调）",
    "titleEn": "Giuliani Easy Study Op. 50 No. 8 in G Major",
    "composer": "毛罗·朱利亚尼 Mauro Giuliani",
    "category": "beginner",
    "difficulty": 3,
    "difficultyLabel": "3 级",
    "bpm": 108,
    "tempoMarking": "Allegretto",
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
    "totalBeats": 65,
    "noteCount": 198,
    "description": "欢快摇曳的 G 大调 6/8 拍船歌，六十三处和弦最高达五声部，极富旋律魅力。",
    "techniqueFocus": [
      "6/8 拍欢快船歌",
      "五声部饱满和弦",
      "G 大调升 F 精准切换"
    ],
    "accentColor": "#16a34a",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gbg-giuliani-op50-08.json",
    "maxPolyphony": 5,
    "chordCount": 63,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 41,
    "names": {
      "popular": [
        "朱利亚尼轻松练习曲 Op. 50 No. 8",
        "Giuliani Easy Study Op. 50 No. 8 in G Major"
      ],
      "officialZh": "朱利亚尼轻松练习曲 Op. 50 No. 8（G 大调）",
      "officialEn": "Giuliani Easy Study Op. 50 No. 8 in G Major",
      "original": "Giuliani Easy Study Op. 50 No. 8 in G Major",
      "originalLang": "English",
      "catalogOpus": "Op. 50 No. 8"
    },
    "year": "1814",
    "eraOrStyle": "维也纳古典入门小品 · Viennese Classical Easy Piece",
    "detailedIntro": "第八首以欢快的 G 大调 6/8 拍展开，六十三处同步和弦最高囊括饱满的五声部织体，兼具轻松好听的民歌质感与扎实的多声部右手训练价值。",
    "practiceTips": [
      "抓住每小节两个欢快大拍子的摇摆节奏，弹起来格外自然流畅。",
      "五声部饱满和弦用温和的掌关节内收发声，维持甜美不刺耳的古典光泽。",
      "留意升 F 导音准确按实，令 G 大调色彩晶莹明亮。"
    ]
  },
  {
    "id": "gbg-giuliani-op100-01",
    "slug": "giuliani-op100-no1-guitar",
    "instrument": "guitar",
    "titleZh": "朱利亚尼练习曲 Op. 100 No. 1（C 大调）",
    "titleEn": "Giuliani Study Op. 100 No. 1 in C Major",
    "composer": "毛罗·朱利亚尼 Mauro Giuliani",
    "category": "beginner",
    "difficulty": 2,
    "difficultyLabel": "2 级",
    "bpm": 88,
    "tempoMarking": "Maestoso",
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
    "totalBeats": 38,
    "noteCount": 129,
    "description": "经典分解和弦入门练习，用稳健的 C 大调第一把位和声建立清晰均匀的右手琶音指法。",
    "techniqueFocus": [
      "标准 C 大调分解琶音",
      "第一把位和弦保留指",
      "温和均衡的四拍控制"
    ],
    "accentColor": "#ca8a04",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gbg-giuliani-op100-01.json",
    "maxPolyphony": 3,
    "chordCount": 1,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 38,
    "names": {
      "popular": [
        "朱利亚尼练习曲 Op. 100 No. 1",
        "Giuliani Study Op. 100 No. 1 in C Major"
      ],
      "officialZh": "朱利亚尼练习曲 Op. 100 No. 1（C 大调）",
      "officialEn": "Giuliani Study Op. 100 No. 1 in C Major",
      "original": "Giuliani Study Op. 100 No. 1 in C Major",
      "originalLang": "English",
      "catalogOpus": "Op. 100 No. 1"
    },
    "year": "1824",
    "eraOrStyle": "维也纳古典入门练习 · Viennese Classical Study",
    "detailedIntro": "选自朱利亚尼后期经典教学曲集《24 首练习曲》Op. 100 的开篇之作。全曲仅一百二十九个音符，结构清晰端庄，用最纯粹的 C 大调分解和弦帮助初学者养成“先按和弦、后依次拨响”的好习惯。",
    "practiceTips": [
      "提前把每小节需要用到的和弦指型完整按在指板上，使各音共振连贯自然。",
      "右手严格保持固定指法模式（如 p-i-m-a），确保强弱均匀稳定。",
      "结尾三声部终止和弦温柔齐拨，享受饱满清透的木质尾音。"
    ]
  },
  {
    "id": "gbg-giuliani-op100-02",
    "slug": "giuliani-op100-no2-guitar",
    "instrument": "guitar",
    "titleZh": "朱利亚尼练习曲 Op. 100 No. 2（G 大调）",
    "titleEn": "Giuliani Study Op. 100 No. 2 in G Major",
    "composer": "毛罗·朱利亚尼 Mauro Giuliani",
    "category": "beginner",
    "difficulty": 3,
    "difficultyLabel": "3 级",
    "bpm": 98,
    "tempoMarking": "Allegretto",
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
    "totalBeats": 117,
    "noteCount": 232,
    "description": "轻盈优雅的 G 大调 6/8 拍分解练习，借由开放弦共鸣打造流畅连绵的右手拨弦律动。",
    "techniqueFocus": [
      "6/8 拍连续琶音流畅",
      "G 大调开放弦共鸣",
      "四声部收束平衡"
    ],
    "accentColor": "#16a34a",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gbg-giuliani-op100-02.json",
    "maxPolyphony": 4,
    "chordCount": 1,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 36,
    "names": {
      "popular": [
        "朱利亚尼练习曲 Op. 100 No. 2",
        "Giuliani Study Op. 100 No. 2 in G Major"
      ],
      "officialZh": "朱利亚尼练习曲 Op. 100 No. 2（G 大调）",
      "officialEn": "Giuliani Study Op. 100 No. 2 in G Major",
      "original": "Giuliani Study Op. 100 No. 2 in G Major",
      "originalLang": "English",
      "catalogOpus": "Op. 100 No. 2"
    },
    "year": "1824",
    "eraOrStyle": "维也纳古典入门练习 · Viennese Classical Study",
    "detailedIntro": "第二首转入明朗宽阔的 G 大调 6/8 拍，二百三十余音符以悠扬不断的波浪式分解织体行进，并于收束处点缀饱满的四声部主和弦。非常适合作为每天练琴前松弛右手的优雅热身。",
    "practiceTips": [
      "按每拍三个音的波浪感推动乐句，切忌机械僵硬地平均敲击。",
      "右手手指拨完立刻贴回弦附近准备下一循环，减少多余晃动。",
      "留意升 F 导音与低音 G 的干净过渡。"
    ]
  },
  {
    "id": "gbg-giuliani-op100-05",
    "slug": "giuliani-op100-no5-guitar",
    "instrument": "guitar",
    "titleZh": "朱利亚尼练习曲 Op. 100 No. 5（E 大调）",
    "titleEn": "Giuliani Study Op. 100 No. 5 in E Major",
    "composer": "毛罗·朱利亚尼 Mauro Giuliani",
    "category": "beginner",
    "difficulty": 3,
    "difficultyLabel": "3 级",
    "bpm": 92,
    "tempoMarking": "Allegretto",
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
    "totalBeats": 84,
    "noteCount": 328,
    "description": "光辉温暖的 E 大调 6/8 拍琶音练习，三百余音符充分释放低音空弦 E 的饱满共振。",
    "techniqueFocus": [
      "E 大调低音共振",
      "三百音级琶音均匀度",
      "四升号把位舒适切换"
    ],
    "accentColor": "#7c3aed",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gbg-giuliani-op100-05.json",
    "maxPolyphony": 4,
    "chordCount": 1,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 40,
    "names": {
      "popular": [
        "朱利亚尼练习曲 Op. 100 No. 5",
        "Giuliani Study Op. 100 No. 5 in E Major"
      ],
      "officialZh": "朱利亚尼练习曲 Op. 100 No. 5（E 大调）",
      "officialEn": "Giuliani Study Op. 100 No. 5 in E Major",
      "original": "Giuliani Study Op. 100 No. 5 in E Major",
      "originalLang": "English",
      "catalogOpus": "Op. 100 No. 5"
    },
    "year": "1824",
    "eraOrStyle": "维也纳古典入门练习 · Viennese Classical Study",
    "detailedIntro": "第五首迈入色彩灿烂的 E 大调，三百二十余个连续分解音符在六弦空弦 E 的雄浑共振上闪烁发光，并收束于饱满的四声部终止和弦。极适合巩固四升号指型与柔和宽广的复拍子呼吸。",
    "practiceTips": [
      "充分利用 E 与 B 开放弦的延长共鸣衔接左手小幅换位。",
      "右手拇指拨奏低音 E 时从容饱满，高音三弦保持轻盈剔透。",
      "分段检查升 G 与升 D 的指尖垂直度，确保每根弦声音清澈无杂响。"
    ]
  },
  {
    "id": "gbg-carcassi-op4-01",
    "slug": "carcassi-waltz-op4-no1-guitar",
    "instrument": "guitar",
    "titleZh": "卡尔卡西 C 大调圆舞曲 Op. 4 No. 1",
    "titleEn": "Carcassi Waltz in C Major, Op. 4 No. 1",
    "composer": "马泰奥·卡尔卡西 Matteo Carcassi",
    "category": "beginner",
    "difficulty": 3,
    "difficultyLabel": "3 级",
    "bpm": 78,
    "tempoMarking": "Tempo di valse",
    "timeSignature": {
      "numerator": 3,
      "denominator": 8
    },
    "keySignature": {
      "tonic": "C",
      "mode": "major",
      "sharps": 0,
      "labelZh": "C 大调",
      "labelEn": "C Major"
    },
    "totalBeats": 180,
    "noteCount": 849,
    "description": "洋溢巴黎沙龙优雅风情的 C 大调圆舞曲，逾八百音符融汇一百五十余处双至四声部和弦。",
    "techniqueFocus": [
      "法式沙龙圆舞曲弹性",
      "百余处多声部伴奏",
      "高音旋律流畅歌唱"
    ],
    "accentColor": "#d97706",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gbg-carcassi-op4-01.json",
    "maxPolyphony": 4,
    "chordCount": 154,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 44,
    "names": {
      "popular": [
        "卡尔卡西 C 大调圆舞曲 Op. 4 No. 1",
        "Carcassi Waltz in C Major, Op. 4 No. 1"
      ],
      "officialZh": "卡尔卡西 C 大调圆舞曲 Op. 4 No. 1",
      "officialEn": "Carcassi Waltz in C Major, Op. 4 No. 1",
      "original": "Carcassi Waltz in C Major, Op. 4 No. 1",
      "originalLang": "English",
      "catalogOpus": "Op. 4 No. 1"
    },
    "year": "1828",
    "eraOrStyle": "浪漫早期沙龙圆舞曲 · Early Romantic Salon Waltz",
    "detailedIntro": "选自卡尔卡西《六首圆舞曲》Op. 4 首曲。虽然采用亲切的 C 大调，但八百四十九个音符与一百五十四处双至四声部和弦织就出丰满优雅的巴黎沙龙画面，弹奏起来轻快华丽且极为动听。",
    "practiceTips": [
      "掌握“强拍低音—弱拍轻巧和弦”的经典圆舞曲节奏骨架，切勿弹成僵直拍点。",
      "高音旋律跳跃至 C5 时指尖提前瞄准，保持优雅流畅的弧度。",
      "在重复段落适当改变触弦位置（靠近指板或琴桥），增加沙龙音乐的色彩对比。"
    ]
  },
  {
    "id": "gbg-carcassi-op4-02",
    "slug": "carcassi-waltz-op4-no2-guitar",
    "instrument": "guitar",
    "titleZh": "卡尔卡西 G 大调圆舞曲 Op. 4 No. 2",
    "titleEn": "Carcassi Waltz Op. 4 No. 2 in G Major",
    "composer": "马泰奥·卡尔卡西 Matteo Carcassi",
    "category": "beginner",
    "difficulty": 3,
    "difficultyLabel": "3 级",
    "bpm": 80,
    "tempoMarking": "Tempo di valse",
    "timeSignature": {
      "numerator": 3,
      "denominator": 8
    },
    "timeSignatureChanges": [
      {
        "beat": 1,
        "numerator": 3,
        "denominator": 8
      }
    ],
    "keySignature": {
      "tonic": "G",
      "mode": "major",
      "sharps": 1,
      "labelZh": "G 大调 (1♯)",
      "labelEn": "G Major (1♯)"
    },
    "totalBeats": 169,
    "noteCount": 764,
    "description": "清新甜美的 G 大调沙龙圆舞曲，近一百五十处双音与三声部和弦洋溢意大利歌唱韵律。",
    "techniqueFocus": [
      "G 大调轻盈圆舞曲",
      "双音与三声部均衡",
      "低音根音干净止音"
    ],
    "accentColor": "#b45309",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gbg-carcassi-op4-02.json",
    "maxPolyphony": 3,
    "chordCount": 147,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 43,
    "names": {
      "popular": [
        "卡尔卡西 G 大调圆舞曲 Op. 4 No. 2",
        "Carcassi Waltz Op. 4 No. 2 in G Major"
      ],
      "officialZh": "卡尔卡西 G 大调圆舞曲 Op. 4 No. 2",
      "officialEn": "Carcassi Waltz Op. 4 No. 2 in G Major",
      "original": "Carcassi Waltz Op. 4 No. 2 in G Major",
      "originalLang": "English",
      "catalogOpus": "Op. 4 No. 2"
    },
    "year": "1828",
    "eraOrStyle": "浪漫早期沙龙圆舞曲 · Early Romantic Salon Waltz",
    "detailedIntro": "紧随第一首之后，Op. 4 第二首转入更加通透明亮的 G 大调，七百六十余音符里分布一百四十七处双音与三声部和弦。轻松流畅的旋律如微风拂面，是巩固初级升号调多声部演奏的绝佳乐曲。",
    "practiceTips": [
      "第一拍低音轻弹但留足余韵，使三拍子舞步显出圆润摇摆的弹性。",
      "遇三声部和弦切忌用力猛拽，维持轻盈甜美的声音比例。",
      "分段检查中段换把处是否紧贴品丝，消除杂音。"
    ]
  },
  {
    "id": "gbg-kuffner-andante-am",
    "slug": "kuffner-andante-in-a-minor-guitar",
    "instrument": "guitar",
    "titleZh": "库夫纳 a 小调行板",
    "titleEn": "Küffner Andante in A Minor",
    "composer": "约瑟夫·库夫纳 Joseph Küffner",
    "category": "beginner",
    "difficulty": 2,
    "difficultyLabel": "2 级",
    "bpm": 84,
    "tempoMarking": "Andante",
    "timeSignature": {
      "numerator": 3,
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
    "noteCount": 237,
    "description": "经典温和的 a 小调三拍子教学小品，七十一处双音至四声部和弦塑造端庄细腻的歌唱感。",
    "techniqueFocus": [
      "温和 a 小调三拍子",
      "七十余处多音和弦",
      "右手柔润触弦"
    ],
    "accentColor": "#6366f1",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gbg-kuffner-andante-am.json",
    "maxPolyphony": 4,
    "chordCount": 71,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 33,
    "names": {
      "popular": [
        "库夫纳 a 小调行板",
        "Küffner Andante in A Minor"
      ],
      "officialZh": "库夫纳 a 小调行板",
      "officialEn": "Küffner Andante in A Minor",
      "original": "Küffner Andante in A Minor",
      "originalLang": "English",
      "catalogOpus": "Easy Piece"
    },
    "year": "1820",
    "eraOrStyle": "维也纳古典入门小品 · Early Classical Easy Piece",
    "detailedIntro": "约瑟夫·库夫纳的作品以结构工整、极度贴合吉他把位著称。这首《a 小调行板》在舒缓的 3/4 拍中融入七十一处双音与三至四声部和弦，末句还带有一抹温暖的同主音明朗色彩，是初级阶段极佳的抒情保留曲。",
    "practiceTips": [
      "保持平稳温和的行板速度，细细倾听每一拍和声的色彩转换。",
      "四声部和弦拨弦前略微贴弦定位，确保低音与高音同步温润发声。",
      "在结尾转亮的大调终止处自然放宽气息，增添诗意余韵。"
    ]
  },
  {
    "id": "gbg-kuffner-ecossaise",
    "slug": "kuffner-ecossaise-guitar",
    "instrument": "guitar",
    "titleZh": "库夫纳苏格兰舞曲（埃科塞兹）",
    "titleEn": "Küffner Scottish Dance (Écossaise)",
    "composer": "约瑟夫·库夫纳 Joseph Küffner",
    "category": "beginner",
    "difficulty": 2,
    "difficultyLabel": "2 级",
    "bpm": 108,
    "tempoMarking": "Allegretto",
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
    "totalBeats": 52,
    "noteCount": 103,
    "description": "短小精悍、欢快俏皮的苏格兰对舞，二十六处双至四声部和弦在 2/4 拍中跳跃生姿。",
    "techniqueFocus": [
      "轻快短促的舞曲节奏",
      "第一把位开放弦切换",
      "清晰俐落的和弦收音"
    ],
    "accentColor": "#6366f1",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gbg-kuffner-ecossaise.json",
    "maxPolyphony": 4,
    "chordCount": 26,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 32,
    "names": {
      "popular": [
        "库夫纳苏格兰舞曲",
        "Küffner Scottish Dance (Écossaise)"
      ],
      "officialZh": "库夫纳苏格兰舞曲（埃科塞兹）",
      "officialEn": "Küffner Scottish Dance (Écossaise)",
      "original": "Küffner Scottish Dance (Écossaise)",
      "originalLang": "English",
      "catalogOpus": "Écossaise"
    },
    "year": "1820",
    "eraOrStyle": "古典入门舞曲 · Classical Beginner Dance",
    "detailedIntro": "这首源自苏格兰乡村对舞传统的《埃科塞兹》短小活泼，仅一百零三个音符便完整勾勒出两段充满弹跳感的 2/4 拍舞步，伴随二十六处清爽的双至四声部和弦，非常适合初学者登台初试啼声。",
    "practiceTips": [
      "强调短促干脆的舞步弹性，每两小节的句尾干净利落抬指收音。",
      "确保四声部和弦节奏精准落在正拍上，避免抢拍或拖沓。",
      "反复段落可尝试从轻柔奏到明快，增强小品的舞台表现趣味。"
    ]
  },
  {
    "id": "gbg-diabelli-rondino-op140-1",
    "slug": "diabelli-rondino-op140-no1-guitar",
    "instrument": "guitar",
    "titleZh": "迪亚贝利小回旋曲 Op. 140 No. 1（C 大调）",
    "titleEn": "Diabelli Rondino No. 1 in C Major, Op. 140",
    "composer": "安东·迪亚贝利 Anton Diabelli",
    "category": "beginner",
    "difficulty": 4,
    "difficultyLabel": "4 级",
    "bpm": 88,
    "tempoMarking": "Allegretto",
    "timeSignature": {
      "numerator": 2,
      "denominator": 4
    },
    "timeSignatureChanges": [
      {
        "beat": 1,
        "numerator": 2,
        "denominator": 4
      }
    ],
    "keySignature": {
      "tonic": "C",
      "mode": "major",
      "sharps": 0,
      "labelZh": "C 大调",
      "labelEn": "C Major"
    },
    "totalBeats": 209,
    "noteCount": 967,
    "description": "幽默丰沛的维也纳小回旋曲，近千音符与一百九十五处和弦（最高六弦满把位）尽显古典魅力。",
    "techniqueFocus": [
      "满六弦和弦幽默重音",
      "近二百处双至四声部切换",
      "维也纳回旋曲式对比"
    ],
    "accentColor": "#f59e0b",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gbg-diabelli-rondino-op140-1.json",
    "maxPolyphony": 6,
    "chordCount": 195,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 43,
    "names": {
      "popular": [
        "迪亚贝利小回旋曲 Op. 140 No. 1",
        "Diabelli Rondino No. 1 in C Major, Op. 140"
      ],
      "officialZh": "迪亚贝利小回旋曲 Op. 140 No. 1（C 大调）",
      "officialEn": "Diabelli Rondino No. 1 in C Major, Op. 140",
      "original": "Diabelli Rondino No. 1 in C Major, Op. 140",
      "originalLang": "English",
      "catalogOpus": "Op. 140 No. 1"
    },
    "year": "1828",
    "eraOrStyle": "维也纳古典吉他小品 · Viennese Classical Guitar Piece",
    "detailedIntro": "安东·迪亚贝利既是贝多芬《迪亚贝利变奏曲》主题作者，也是维也纳古典吉他的重要推手。这首小回旋曲（Op. 140 No. 1）洋溢着俏皮的维也纳幽默感，近千音符里包含一百九十五处和弦落点，最高更达震撼饱满的六弦满把位和弦！",
    "practiceTips": [
      "抓住主题灵巧跳跃的节奏重音，与抒情中段形成鲜明性格反差。",
      "遇到五至六弦满把位和弦时用轻盈滚奏或扎实齐拨带出交响乐般的幽默气势。",
      "提前梳理转调段落中的临时升降号，让九百余音符一气呵成。"
    ]
  },
  {
    "id": "gbg-greensleeves",
    "slug": "greensleeves-guitar",
    "instrument": "guitar",
    "titleZh": "绿袖子（传统指弹版）",
    "titleEn": "Greensleeves (Traditional Solo Guitar)",
    "composer": "英国传统民谣 Traditional English",
    "category": "beginner",
    "difficulty": 3,
    "difficultyLabel": "3 级",
    "bpm": 96,
    "tempoMarking": "Andante con moto",
    "timeSignature": {
      "numerator": 6,
      "denominator": 8
    },
    "keySignature": {
      "tonic": "A",
      "mode": "minor",
      "sharps": 0,
      "labelZh": "a 小调",
      "labelEn": "A Minor"
    },
    "totalBeats": 51,
    "noteCount": 138,
    "description": "传唱四百年的英格兰文艺复兴民谣，在温柔摇曳的 a 小调 6/8 拍里融合三至五声部丰沛吉他和声。",
    "techniqueFocus": [
      "6/8 拍民谣深情歌唱",
      "五声部饱满和弦托底",
      "旋律突出与自然呼吸"
    ],
    "accentColor": "#059669",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gbg-greensleeves.json",
    "maxPolyphony": 5,
    "chordCount": 32,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 99,
    "names": {
      "popular": [
        "绿袖子",
        "Greensleeves (Traditional Solo Guitar)"
      ],
      "officialZh": "绿袖子（传统指弹版）",
      "officialEn": "Greensleeves (Traditional Solo Guitar)",
      "original": "Greensleeves (Traditional Solo Guitar)",
      "originalLang": "English",
      "catalogOpus": "Traditional"
    },
    "year": "16th c.",
    "eraOrStyle": "英国传统民谣指弹 · Traditional English Fingerstyle",
    "detailedIntro": "《绿袖子》是吉他史上最家喻户晓的传统旋律之一。这版独奏编配在深沉柔美的 a 小调 6/8 拍中保留了三十二处丰润和弦（含二十四处三声部及以上，最高五声部），古老的都铎民谣线条在尼龙弦低音余韵里显得格外苍凉动人。",
    "practiceTips": [
      "把高音主旋律弹出歌者般的自然换气感，每两小节柔和起伏。",
      "五声部饱满和弦可用极轻快的向上滚奏带出文艺复兴鲁特琴般的古朴光泽。",
      "保持每小节两个舒缓大拍子摇曳流动，避免把 6/8 拍弹得拖泥带水。"
    ]
  },
  {
    "id": "gbg-scarborough-fair",
    "slug": "scarborough-fair-guitar",
    "instrument": "guitar",
    "titleZh": "斯卡布罗集市（英国民谣指弹）",
    "titleEn": "Scarborough Fair (English Folksong Guitar)",
    "composer": "英国传统民谣 Traditional English",
    "category": "beginner",
    "difficulty": 2,
    "difficultyLabel": "2 级",
    "bpm": 96,
    "tempoMarking": "Andante",
    "timeSignature": {
      "numerator": 3,
      "denominator": 4
    },
    "keySignature": {
      "tonic": "A",
      "mode": "minor",
      "sharps": 0,
      "labelZh": "a 小调",
      "labelEn": "A Minor"
    },
    "totalBeats": 102,
    "noteCount": 133,
    "description": "经典多利亚调式民谣独奏编配，简洁清澈的双声部对位再现英格兰北部海风般的苍凉诗意。",
    "techniqueFocus": [
      "a 小调柔和双声部",
      "3/4 拍歌谣连奏",
      "温润空弦泛音共鸣"
    ],
    "accentColor": "#0d9488",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gbg-scarborough-fair.json",
    "maxPolyphony": 2,
    "chordCount": 31,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 98,
    "names": {
      "popular": [
        "斯卡布罗集市",
        "Scarborough Fair (English Folksong Guitar)"
      ],
      "officialZh": "斯卡布罗集市（英国民谣指弹）",
      "officialEn": "Scarborough Fair (English Folksong Guitar)",
      "original": "Scarborough Fair (English Folksong Guitar)",
      "originalLang": "English",
      "catalogOpus": "Traditional"
    },
    "year": "17th c.",
    "eraOrStyle": "英国多利亚调式民谣 · Dorian English Folk Guitar",
    "detailedIntro": "这首古老的英格兰约克郡民谣因独特的调式色彩与悠远歌词享誉全球。吉他独奏版以三十一处干净纯粹的双音伴随柔和三拍子旋律展开，音域舒适、极易上手，却能轻松弹奏出空灵寂静的诗意意境。",
    "practiceTips": [
      "用指腹偏肉部位轻轻触弦（或略靠近指板），渲染如雾霭般柔润的民谣音色。",
      "让低音伴奏轻盈持续，不要掩盖高音旋律的叙事感。",
      "在长音结尾轻施微幅揉弦，增添悠远的歌唱生命力。"
    ]
  },
  {
    "id": "gbg-auld-lang-syne",
    "slug": "auld-lang-syne-guitar",
    "instrument": "guitar",
    "titleZh": "友谊地久天长（苏格兰民谣指弹）",
    "titleEn": "Auld Lang Syne (Scottish Folk Guitar)",
    "composer": "苏格兰民谣 / 罗伯特·彭斯 Traditional Scottish / Robert Burns",
    "category": "beginner",
    "difficulty": 3,
    "difficultyLabel": "3 级",
    "bpm": 92,
    "tempoMarking": "Moderato con sentimento",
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
    "totalBeats": 126,
    "noteCount": 364,
    "description": "经典五声音阶苏格兰名谣，饱满的 D 大调四至五声部和弦赋予旋律浓厚温暖的聚会情怀。",
    "techniqueFocus": [
      "五十八处四声部和弦",
      "五声部满弦温暖共鸣",
      "附点节奏深情呼吸"
    ],
    "accentColor": "#0284c7",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gbg-auld-lang-syne.json",
    "maxPolyphony": 5,
    "chordCount": 76,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 96,
    "names": {
      "popular": [
        "友谊地久天长",
        "Auld Lang Syne (Scottish Folk Guitar)"
      ],
      "officialZh": "友谊地久天长（苏格兰民谣指弹）",
      "officialEn": "Auld Lang Syne (Scottish Folk Guitar)",
      "original": "Auld Lang Syne (Scottish Folk Guitar)",
      "originalLang": "English",
      "catalogOpus": "Traditional"
    },
    "year": "1788",
    "eraOrStyle": "苏格兰传统民谣指弹 · Traditional Scottish Fingerstyle",
    "detailedIntro": "罗伯特·彭斯采录的《友谊地久天长》是跨年与告别时刻的世界通用旋律。这版 D 大调独奏吉他编配极为厚实温暖，七十六处和弦落点中高达五十八处为四声部、十二处达五声部，让古老五声音阶焕发出合唱团般的宽广共鸣。",
    "practiceTips": [
      "把四至五声部和弦弹得圆润宽广，高音旋律微微靠前，展现全场齐唱的温情感染力。",
      "留意经典的附点节奏，切忌弹得过于僵硬刻板。",
      "尾声处适当放慢速度并渐弱，让 D 大调温暖低音缓缓消散。"
    ]
  },
  {
    "id": "gbg-canon-in-d-easy",
    "slug": "canon-in-d-easy-guitar",
    "instrument": "guitar",
    "titleZh": "帕赫贝尔 D 大调卡农（独奏吉他版）",
    "titleEn": "Pachelbel Canon in D (Solo Guitar)",
    "composer": "约翰·帕赫贝尔 Johann Pachelbel",
    "category": "beginner",
    "difficulty": 4,
    "difficultyLabel": "4 级",
    "bpm": 86,
    "tempoMarking": "Andante",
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
    "totalBeats": 243,
    "noteCount": 708,
    "description": "经典八和弦循环卡农独奏版，七百余音符以层层递进的分解与四声部和声再现永恒庄严。",
    "techniqueFocus": [
      "八小节固定低音循环",
      "一百一十九处多音和弦",
      "层次渐强推进控制"
    ],
    "accentColor": "#d97706",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gbg-canon-in-d-easy.json",
    "maxPolyphony": 4,
    "chordCount": 119,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 100,
    "names": {
      "popular": [
        "帕赫贝尔 D 大调卡农",
        "Pachelbel Canon in D (Solo Guitar)"
      ],
      "officialZh": "帕赫贝尔 D 大调卡农（独奏吉他版）",
      "officialEn": "Pachelbel Canon in D (Solo Guitar)",
      "original": "Pachelbel Canon in D (Solo Guitar)",
      "originalLang": "English",
      "catalogOpus": "P. 37"
    },
    "year": "1680",
    "eraOrStyle": "巴洛克名曲独奏吉他改编 · Baroque Classic for Guitar",
    "detailedIntro": "约翰·帕赫贝尔《D 大调卡农》那段历久弥新的八和弦低音循环在独奏吉他上拥有别样的清透诗意。本版保留逾七百个完整音符与一百一十九处双至四声部和弦（二十二处四声部），从静谧分解缓缓推向晶莹灿烂的卡农高潮。",
    "practiceTips": [
      "先单独背熟八小节的固定低音根音序列（D-A-B-F#-G-D-G-A），整曲结构便一目了然。",
      "随着织体从稀疏变得繁密，逐步由柔和指板音色推进到明亮音孔音色。",
      "注意保持四拍子沉稳匀速，卡农的动人之处正是克制而永恒的时间推进感。"
    ]
  },
  {
    "id": "gbg-bach-minuet-g",
    "slug": "minuet-in-g-guitar",
    "instrument": "guitar",
    "titleZh": "巴赫 / 佩措尔德 G 大调小步舞曲",
    "titleEn": "Minuet in G Major (Solo Guitar, CC0)",
    "composer": "约翰·塞巴斯蒂安·巴赫 J. S. Bach",
    "category": "beginner",
    "difficulty": 2,
    "difficultyLabel": "2 级",
    "bpm": 108,
    "tempoMarking": "Moderato grazioso",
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
    "totalBeats": 96,
    "noteCount": 196,
    "description": "源自《安娜·玛格达莱娜笔记本》的不朽经典，CC0 开源独奏吉他双声部版本纯净悦耳。",
    "techniqueFocus": [
      "巴洛克双声部清晰对位",
      "G 大调舒适指型",
      "典雅三拍子舞步"
    ],
    "accentColor": "#16a34a",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gbg-bach-minuet-g.json",
    "maxPolyphony": 2,
    "chordCount": 52,
    "sourceRepo": "GCraftsman/pd-score-corpus",
    "popularityScore": 93,
    "names": {
      "popular": [
        "巴赫 / 佩措尔德 G 大调小步舞曲",
        "Minuet in G Major (Solo Guitar, CC0)"
      ],
      "officialZh": "巴赫 / 佩措尔德 G 大调小步舞曲",
      "officialEn": "Minuet in G Major (Solo Guitar, CC0)",
      "original": "Minuet in G Major (Solo Guitar, CC0)",
      "originalLang": "English",
      "catalogOpus": "BWV Anh. 114"
    },
    "year": "1725",
    "eraOrStyle": "巴洛克小品独奏吉他 · Baroque Solo Guitar",
    "detailedIntro": "这首家喻户晓的《G 大调小步舞曲》（现代考证出自佩措尔德，载于《巴赫安娜·玛格达莱娜笔记本》）几乎是每个乐器学习者的童年记忆。这版 CC0 开源独奏吉他谱以五十二处干净的双声部对位原汁原味呈现优雅宫廷舞曲气质。",
    "practiceTips": [
      "把高音与低音两条旋律线分别练熟，让右手拇指与食中指形成清晰平等的对话。",
      "保持巴洛克舞曲轻盈端庄的弹性，在第二、三拍切忌拖沓过重。",
      "留意升 F 导音准确过渡，保持纯净优雅的古琴韵味。"
    ]
  },
  {
    "id": "gbg-bach-minuet-em",
    "slug": "minuet-in-e-minor-guitar",
    "instrument": "guitar",
    "titleZh": "巴赫 e 小调小步舞曲（独奏吉他版）",
    "titleEn": "Bach Minuet in E Minor (Solo Guitar, CC0)",
    "composer": "约翰·塞巴斯蒂安·巴赫 J. S. Bach",
    "category": "beginner",
    "difficulty": 3,
    "difficultyLabel": "3 级",
    "bpm": 88,
    "tempoMarking": "Andantino",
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
    "totalBeats": 144,
    "noteCount": 268,
    "description": "沉静典雅的 e 小调巴洛克小步舞曲，六十七处双声部对位展现深邃柔和的小调线条。",
    "techniqueFocus": [
      "e 小调巴洛克复调",
      "左手保留指与圆润换把",
      "安静优雅的强弱层次"
    ],
    "accentColor": "#6d28d9",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gbg-bach-minuet-em.json",
    "maxPolyphony": 2,
    "chordCount": 67,
    "sourceRepo": "GCraftsman/pd-score-corpus",
    "popularityScore": 75,
    "names": {
      "popular": [
        "巴赫 e 小调小步舞曲",
        "Bach Minuet in E Minor (Solo Guitar, CC0)"
      ],
      "officialZh": "巴赫 e 小调小步舞曲（独奏吉他版）",
      "officialEn": "Bach Minuet in E Minor (Solo Guitar, CC0)",
      "original": "Bach Minuet in E Minor (Solo Guitar, CC0)",
      "originalLang": "English",
      "catalogOpus": "BWV Anh. 115 / arr. Em"
    },
    "year": "1725",
    "eraOrStyle": "巴洛克小品独奏吉他 · Baroque Solo Guitar",
    "detailedIntro": "这版来自 CC0 开源谱库的《e 小调小步舞曲》将巴洛克精致的对位线条巧妙移入吉他共鸣最饱满的 e 小调，六十七处双音与低音空弦 E 呼应得天衣无缝，充满克制而动人的古典沉思气质。",
    "practiceTips": [
      "区分两条声部的起伏方向，当低音上行时留意高音是否下行呼应，弹出音乐呼吸。",
      "利用开放 E、B 低音弦支撑顺滑的把位切换，避免乐句间出现空隙。",
      "用克制温和的力度呈现巴洛克宫廷小品的典雅内敛。"
    ]
  },
  {
    "id": "gbg-beethoven-russian-folk",
    "slug": "beethoven-russian-folk-song-guitar",
    "instrument": "guitar",
    "titleZh": "贝多芬《俄罗斯民歌》（独奏吉他版）",
    "titleEn": "Beethoven Russian Folk Song (Solo Guitar, CC0)",
    "composer": "路德维希·凡·贝多芬 Ludwig van Beethoven",
    "category": "beginner",
    "difficulty": 2,
    "difficultyLabel": "2 级",
    "bpm": 108,
    "tempoMarking": "Allegretto",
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
    "totalBeats": 48,
    "noteCount": 137,
    "description": "质朴生动的 G 大调 2/4 拍民歌改编，四十八处双至三声部和弦洋溢斯拉夫民间活力。",
    "techniqueFocus": [
      "质朴民间舞步律动",
      "四十八处清晰双音",
      "轻松上手的开放和弦"
    ],
    "accentColor": "#0284c7",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gbg-beethoven-russian-folk.json",
    "maxPolyphony": 3,
    "chordCount": 48,
    "sourceRepo": "GCraftsman/pd-score-corpus",
    "popularityScore": 64,
    "names": {
      "popular": [
        "贝多芬《俄罗斯民歌》",
        "Beethoven Russian Folk Song (Solo Guitar, CC0)"
      ],
      "officialZh": "贝多芬《俄罗斯民歌》（独奏吉他版）",
      "officialEn": "Beethoven Russian Folk Song (Solo Guitar, CC0)",
      "original": "Beethoven Russian Folk Song (Solo Guitar, CC0)",
      "originalLang": "English",
      "catalogOpus": "Op. 107 No. 3"
    },
    "year": "1818",
    "eraOrStyle": "古典小品独奏吉他 · Classical Solo Guitar",
    "detailedIntro": "取自贝多芬晚年收集改编的民族曲集，这版 CC0 开源独奏吉他谱以明朗健壮的 G 大调 2/4 拍描绘出活泼爽朗的俄罗斯乡村舞曲画面。四十八处双音与三声部和弦短小精悍、上手极快。",
    "practiceTips": [
      "把每个强拍弹出踏实欢快的脚步感，弱拍轻快弹起。",
      "反复段落可适当加强力度对比，模仿民间乐队热情洋溢的合奏氛围。",
      "保持手指干净抬落，让简短的乐句颗粒饱满清脆。"
    ]
  },
  {
    "id": "gbg-brahms-lullaby",
    "slug": "brahms-lullaby-guitar",
    "instrument": "guitar",
    "titleZh": "勃拉姆斯《摇篮曲》（独奏吉他版）",
    "titleEn": "Brahms Lullaby Op. 49 No. 4 (Solo Guitar)",
    "composer": "约翰内斯·勃拉姆斯 Johannes Brahms",
    "category": "beginner",
    "difficulty": 2,
    "difficultyLabel": "2 级",
    "bpm": 88,
    "tempoMarking": "Andante con moto",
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
    "totalBeats": 50,
    "noteCount": 103,
    "description": "传唱世界的温柔摇篮曲，轻盈柔和的三拍子 G 大调伴奏营造宁静甜美的夜色摇曳感。",
    "techniqueFocus": [
      "柔和摇曳的三拍子",
      "甜美温柔的高音指触",
      "极简温暖的和声托底"
    ],
    "accentColor": "#ec4899",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gbg-brahms-lullaby.json",
    "maxPolyphony": 3,
    "chordCount": 16,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 93,
    "names": {
      "popular": [
        "勃拉姆斯《摇篮曲》",
        "Brahms Lullaby Op. 49 No. 4 (Solo Guitar)"
      ],
      "officialZh": "勃拉姆斯《摇篮曲》（独奏吉他版）",
      "officialEn": "Brahms Lullaby Op. 49 No. 4 (Solo Guitar)",
      "original": "Brahms Lullaby Op. 49 No. 4 (Solo Guitar)",
      "originalLang": "English",
      "catalogOpus": "Op. 49 No. 4"
    },
    "year": "1868",
    "eraOrStyle": "浪漫派抒情小品 · Romantic Lullaby Guitar",
    "detailedIntro": "勃拉姆斯《摇篮曲》（Op. 49 No. 4，又称“Wiegenlied”）以温存柔软的三拍子摇曳感抚慰了全世界无数童年。这版吉他独奏编配落在清透温和的 G 大调（仅百余音，含十六处轻柔双/三声部），最适合用来练习极致的柔声歌唱与放松触弦。",
    "practiceTips": [
      "将右手移至指板尾端附近，用指腹轻抚尼龙弦以弹出仿佛哄睡般的柔和音色。",
      "轻轻强调每小节第二拍略带浮动的摇篮感，让旋律格外亲切自然。",
      "尾声逐渐放慢并收至耳语般的弱音，留住温暖余韵。"
    ]
  },
  {
    "id": "gbg-brahms-waltz-op39-15",
    "slug": "brahms-waltz-op39-no15-guitar",
    "instrument": "guitar",
    "titleZh": "勃拉姆斯圆舞曲 Op. 39 No. 15（G 大调）",
    "titleEn": "Brahms Waltz Op. 39 No. 15 (Solo Guitar)",
    "composer": "约翰内斯·勃拉姆斯 Johannes Brahms",
    "category": "beginner",
    "difficulty": 3,
    "difficultyLabel": "3 级",
    "bpm": 92,
    "tempoMarking": "Grazioso",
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
    "totalBeats": 90,
    "noteCount": 219,
    "description": "勃拉姆斯最家喻户晓的温婉圆舞曲，近五十处饱满双至四声部和弦将钢琴杰作化为迷人吉他独奏。",
    "techniqueFocus": [
      "浪漫派圆舞曲弹性",
      "四声部醇厚和声平衡",
      "双音歌唱旋律突出"
    ],
    "accentColor": "#db2777",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gbg-brahms-waltz-op39-15.json",
    "maxPolyphony": 4,
    "chordCount": 49,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 83,
    "names": {
      "popular": [
        "勃拉姆斯圆舞曲 Op. 39 No. 15",
        "Brahms Waltz Op. 39 No. 15 (Solo Guitar)"
      ],
      "officialZh": "勃拉姆斯圆舞曲 Op. 39 No. 15（G 大调）",
      "officialEn": "Brahms Waltz Op. 39 No. 15 (Solo Guitar)",
      "original": "Brahms Waltz Op. 39 No. 15 (Solo Guitar)",
      "originalLang": "English",
      "catalogOpus": "Op. 39 No. 15"
    },
    "year": "1865",
    "eraOrStyle": "浪漫派圆舞曲改编 · Romantic Waltz for Guitar",
    "detailedIntro": "这首源自 Op. 39 的经典圆舞曲是勃拉姆斯最具亲和力的抒情杰作之一。独奏吉他版巧妙移至温暖共鸣极佳的 G 大调，四十九处和弦落点中逾半数达三至四声部，满溢着维也纳浪漫主义醇厚而克制的温柔光辉。",
    "practiceTips": [
      "善用微小的呼吸弹性（rubato）在每四小节高点处温柔舒展，切忌机械僵直。",
      "四声部和弦拨弦前轻贴定位，突出顶层温润歌唱的旋律线条。",
      "注意保持中段转折处低音延音饱满绵长。"
    ]
  },
  {
    "id": "gbg-la-malaguena",
    "slug": "la-malaguena-guitar",
    "instrument": "guitar",
    "titleZh": "马拉加舞曲（西班牙传统指弹版）",
    "titleEn": "La Malagueña (Traditional Spanish Guitar)",
    "composer": "西班牙传统名曲 Traditional Spanish",
    "category": "beginner",
    "difficulty": 4,
    "difficultyLabel": "4 级",
    "bpm": 116,
    "tempoMarking": "Allegro con fuoco",
    "timeSignature": {
      "numerator": 3,
      "denominator": 4
    },
    "timeSignatureChanges": [
      {
        "beat": 165,
        "numerator": 4,
        "denominator": 4
      },
      {
        "beat": 169,
        "numerator": 3,
        "denominator": 4
      }
    ],
    "keySignature": {
      "tonic": "E",
      "mode": "major",
      "sharps": 4,
      "labelZh": "E 大调 (4♯)",
      "labelEn": "E Major (4♯)"
    },
    "totalBeats": 274,
    "noteCount": 999,
    "description": "热血奔放的安达卢西亚名曲，近千音符与一百八十二处丰满和弦（含六弦满把位强奏）震撼全场！",
    "techniqueFocus": [
      "六弦满把位热烈和弦",
      "安达卢西亚终止式律动",
      "弗拉门戈式强弱张力"
    ],
    "accentColor": "#dc2626",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gbg-la-malaguena.json",
    "maxPolyphony": 6,
    "chordCount": 182,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 94,
    "names": {
      "popular": [
        "马拉加舞曲",
        "La Malagueña (Traditional Spanish Guitar)"
      ],
      "officialZh": "马拉加舞曲（西班牙传统指弹版）",
      "officialEn": "La Malagueña (Traditional Spanish Guitar)",
      "original": "La Malagueña (Traditional Spanish Guitar)",
      "originalLang": "English",
      "catalogOpus": "Traditional"
    },
    "year": "19th c.",
    "eraOrStyle": "西班牙弗拉门戈传统风 · Traditional Spanish Flamenco Style",
    "detailedIntro": "一曲《马拉加舞曲》瞬间点燃西班牙南部阳光！这版经典传统独奏吉他谱以近千个激昂音符在 E 大调/弗里吉亚调式上铺展出一百八十二处和弦落点（一百四十九处三声部及以上，最高满六弦狂烈扫拨），将吉他最纯粹的炽热张力展现得淋漓尽致。",
    "practiceTips": [
      "抓准经典安达卢西亚下行和声进行（Am–G–F–E）的炽热递进感，层层推向高潮。",
      "靠近琴桥拨奏可激发铿锵明亮的弗拉门戈金属光泽，抒情段落再回到音孔中心收敛。",
      "面对六弦满把位重音和弦，利用放松的拇指扫奏或齐拨释放充满弹性的爆发力。"
    ]
  },
  {
    "id": "gbg-beautiful-dreamer",
    "slug": "beautiful-dreamer-guitar",
    "instrument": "guitar",
    "titleZh": "美丽的梦神（美国经典民谣指弹）",
    "titleEn": "Beautiful Dreamer (Stephen Foster Guitar)",
    "composer": "史蒂芬·福斯特 Stephen Foster",
    "category": "beginner",
    "difficulty": 4,
    "difficultyLabel": "4 级",
    "bpm": 88,
    "tempoMarking": "Andantino cantabile",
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
    "totalBeats": 108,
    "noteCount": 428,
    "description": "史蒂芬·福斯特温柔绝唱，全曲七十四处和弦落点全部为三至六声部满弦织体！",
    "techniqueFocus": [
      "满三至六声部极丰沛和声",
      "二十六处五弦与四处六弦和弦",
      "三拍子柔情歌唱"
    ],
    "accentColor": "#a855f7",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gbg-beautiful-dreamer.json",
    "maxPolyphony": 6,
    "chordCount": 74,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 71,
    "names": {
      "popular": [
        "美丽的梦神",
        "Beautiful Dreamer (Stephen Foster Guitar)"
      ],
      "officialZh": "美丽的梦神（美国经典民谣指弹）",
      "officialEn": "Beautiful Dreamer (Stephen Foster Guitar)",
      "original": "Beautiful Dreamer (Stephen Foster Guitar)",
      "originalLang": "English",
      "catalogOpus": "1864 Serenade"
    },
    "year": "1864",
    "eraOrStyle": "美国十九世纪经典歌谣指弹 · Classic American Song Fingerstyle",
    "detailedIntro": "史蒂芬·福斯特临终前创作的《美丽的梦神》是最具夜曲美感的美国经典歌谣。本版 A 大调独奏吉他编配展现出令人惊叹的丰沛和声——全部七十四处和弦落点均为三至六声部，其中六十二处达四声部、二十六处五声部、四处六弦满把位，如梦似幻。",
    "practiceTips": [
      "对密集的四至六声部和弦采用温柔轻巧的滚奏或贴弦齐拨，让小夜曲充满朦胧梦幻的光晕。",
      "确保顶层主旋律长音清晰浮现，绝不被温暖丰厚的伴奏淹没。",
      "保持三拍子悠长柔缓的呼吸感，宛如窗外静静淌过的月光。"
    ]
  },
  {
    "id": "gbg-happy-birthday",
    "slug": "happy-birthday-guitar",
    "instrument": "guitar",
    "titleZh": "生日快乐歌（指弹独奏版）",
    "titleEn": "Happy Birthday to You (Fingerstyle Guitar)",
    "composer": "传统民谣与爵士圣咏 Traditional",
    "category": "beginner",
    "difficulty": 2,
    "difficultyLabel": "2 级",
    "bpm": 88,
    "tempoMarking": "Moderato affettuoso",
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
    "totalBeats": 30,
    "noteCount": 93,
    "description": "乌利·博格豪森风味经典指弹改编，精炼的 C 大调版本融汇二十一处温暖三至四声部和弦。",
    "techniqueFocus": [
      "简洁丰满的指弹和弦",
      "三拍子欢快祝福感",
      "高音旋律清晰引领"
    ],
    "accentColor": "#f59e0b",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gbg-happy-birthday.json",
    "maxPolyphony": 4,
    "chordCount": 21,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 98,
    "names": {
      "popular": [
        "生日快乐歌",
        "Happy Birthday to You (Fingerstyle Guitar)"
      ],
      "officialZh": "生日快乐歌（指弹独奏版）",
      "officialEn": "Happy Birthday to You (Fingerstyle Guitar)",
      "original": "Happy Birthday to You (Fingerstyle Guitar)",
      "originalLang": "English",
      "catalogOpus": "Traditional"
    },
    "year": "1893",
    "eraOrStyle": "经典聚会指弹独奏 · Fingerstyle Party Standard",
    "detailedIntro": "谁说《生日快乐》只能单音弹奏？这版独奏指弹编配（出自古典/指弹演奏家 Ulli Bögershausen）在亲切明亮的 C 大调里融入十五处三声部及五处四声部和弦，不到百音却温暖满满，非常适合随时随地露一手。",
    "practiceTips": [
      "在“Happy Birthday”句首弱起音处带出一丝期待的微笑感，重音自然落向第二小节。",
      "四声部和弦尽量轻盈齐拨，保持明朗喜悦而毫不沉重。",
      "末尾延长音处可顺手加一个轻柔自然的泛音或上滑音收尾。"
    ]
  },
  {
    "id": "gbg-the-first-noel",
    "slug": "the-first-noel-guitar",
    "instrument": "guitar",
    "titleZh": "第一首圣诞歌（传统指弹版）",
    "titleEn": "The First Noel (Solo Guitar)",
    "composer": "传统圣诞颂歌 Traditional Carol",
    "category": "beginner",
    "difficulty": 3,
    "difficultyLabel": "3 级",
    "bpm": 96,
    "tempoMarking": "Andante con moto",
    "timeSignature": {
      "numerator": 3,
      "denominator": 4
    },
    "timeSignatureChanges": [
      {
        "beat": 147,
        "numerator": 9,
        "denominator": 8
      }
    ],
    "keySignature": {
      "tonic": "G",
      "mode": "major",
      "sharps": 1,
      "labelZh": "G 大调 (1♯)",
      "labelEn": "G Major (1♯)"
    },
    "totalBeats": 271.5,
    "noteCount": 736,
    "description": "经典英国圣诞颂歌独奏改编，逾七百音符与一百六十一处丰满和弦（最高满六弦）如钟声回荡。",
    "techniqueFocus": [
      "百六十处丰润颂歌和弦",
      "六弦满把位温暖共振",
      "3/4 拍合唱式层次"
    ],
    "accentColor": "#059669",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gbg-the-first-noel.json",
    "maxPolyphony": 6,
    "chordCount": 161,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 82,
    "names": {
      "popular": [
        "第一首圣诞歌",
        "The First Noel (Solo Guitar)"
      ],
      "officialZh": "第一首圣诞歌（传统指弹版）",
      "officialEn": "The First Noel (Solo Guitar)",
      "original": "The First Noel (Solo Guitar)",
      "originalLang": "English",
      "catalogOpus": "Traditional"
    },
    "year": "17th c.",
    "eraOrStyle": "传统圣诞颂歌指弹 · Traditional Carol Fingerstyle",
    "detailedIntro": "《第一首圣诞歌》源于 17 世纪英格兰康沃尔传统颂歌，流畅舒展的三拍子旋律极具合唱感。这版 G 大调独奏吉他编配饱满大气，一百六十一处和弦落点中八十二处达三声部以上，最高更涵盖完整六弦共鸣。",
    "practiceTips": [
      "副歌“Noel, Noel”出现时略微展开音量并向音孔中央靠拢，展现明亮钟声感。",
      "五、六弦大终止和弦放松掌心柔顺齐拨，让温暖泛音盈满空间。",
      "留意旋律跨越三拍子小节线的连贯气息，避免逐拍切断。"
    ]
  },
  {
    "id": "gbg-we-wish-you",
    "slug": "we-wish-you-a-merry-christmas-guitar",
    "instrument": "guitar",
    "titleZh": "祝你圣诞快乐（传统指弹版）",
    "titleEn": "We Wish You a Merry Christmas (Solo Guitar)",
    "composer": "传统圣诞颂歌 Traditional Carol",
    "category": "beginner",
    "difficulty": 3,
    "difficultyLabel": "3 级",
    "bpm": 112,
    "tempoMarking": "Allegro giocoso",
    "timeSignature": {
      "numerator": 3,
      "denominator": 4
    },
    "keySignature": {
      "tonic": "D",
      "mode": "major",
      "sharps": 2,
      "labelZh": "D 大调 (2♯)",
      "labelEn": "D Major (2♯)"
    },
    "totalBeats": 267,
    "noteCount": 748,
    "description": "欢腾喜悦的 D 大调圣诞名曲，二百零二处多音和弦含七十处饱满四声部，满载节日活力！",
    "techniqueFocus": [
      "七十处四声部轻快切换",
      "3/4 拍欢快推进感",
      "D 大调明亮共鸣"
    ],
    "accentColor": "#dc2626",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gbg-we-wish-you.json",
    "maxPolyphony": 4,
    "chordCount": 202,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 88,
    "names": {
      "popular": [
        "祝你圣诞快乐",
        "We Wish You a Merry Christmas (Solo Guitar)"
      ],
      "officialZh": "祝你圣诞快乐（传统指弹版）",
      "officialEn": "We Wish You a Merry Christmas (Solo Guitar)",
      "original": "We Wish You a Merry Christmas (Solo Guitar)",
      "originalLang": "English",
      "catalogOpus": "Traditional"
    },
    "year": "16th c.",
    "eraOrStyle": "传统圣诞颂歌指弹 · Traditional Carol Fingerstyle",
    "detailedIntro": "欢快耳熟的英格兰西乡颂歌《祝你圣诞快乐》在独奏吉他上同样光芒四射！本版 D 大调编配极为充实，七百四十八个音符里密布二百零二处和弦落点（一百三十三处三声部、七十处四声部），弹奏起来满屋皆是欢声笑语。",
    "practiceTips": [
      "把每小节第一拍弹出轻盈喜悦的跳跃感，二、三拍和弦干脆利落收轻。",
      "遇密集四声部转换提前确立共同保留指，确保节奏流畅不卡顿。",
      "在各段重复处适当切换指板温暖与琴桥清脆两种音色，令节日气氛层次十足。"
    ]
  },
  {
    "id": "gbg-deck-the-halls",
    "slug": "deck-the-halls-guitar",
    "instrument": "guitar",
    "titleZh": "装饰大厅（威尔士圣诞名曲指弹）",
    "titleEn": "Deck the Halls (Traditional Welsh Guitar)",
    "composer": "传统圣诞颂歌 Traditional Carol",
    "category": "beginner",
    "difficulty": 3,
    "difficultyLabel": "3 级",
    "bpm": 104,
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
    "totalBeats": 146,
    "noteCount": 636,
    "description": "轻快活泼的威尔士传统颂歌，六百余音符穿插近百五十处和弦展现明快的“Fa-la-la”节奏。",
    "techniqueFocus": [
      "明快跳跃的 2/4 拍",
      "百四十余处双至四声部",
      "G 大调欢快流畅跑动"
    ],
    "accentColor": "#16a34a",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gbg-deck-the-halls.json",
    "maxPolyphony": 4,
    "chordCount": 146,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 79,
    "names": {
      "popular": [
        "装饰大厅",
        "Deck the Halls (Traditional Welsh Guitar)"
      ],
      "officialZh": "装饰大厅（威尔士圣诞名曲指弹）",
      "officialEn": "Deck the Halls (Traditional Welsh Guitar)",
      "original": "Deck the Halls (Traditional Welsh Guitar)",
      "originalLang": "English",
      "catalogOpus": "Traditional"
    },
    "year": "16th c.",
    "eraOrStyle": "传统威尔士民谣颂歌 · Traditional Welsh Carol Guitar",
    "detailedIntro": "源自古老威尔士旋律的《装饰大厅》因标志性的“Fa-la-la”乐句欢腾喜庆。这版 G 大调独奏编配保留六百三十余音符与一百四十六处双至四声部和弦，让明亮清脆的吉他声化身跃动的冬日舞曲。",
    "practiceTips": [
      "突出“Fa-la-la”段落轻盈有弹性的八分音符颗粒感，切勿弹得沉重粘连。",
      "右手食中指交替干净利落，伴奏低音短促轻巧托住拍点。",
      "分段检查中段换把流畅度，逐步提至爽朗欢快的节日速度。"
    ]
  },
  {
    "id": "gbg-god-rest-ye",
    "slug": "god-rest-ye-merry-gentlemen-guitar",
    "instrument": "guitar",
    "titleZh": "上帝赐福予诸位绅士（传统颂歌指弹）",
    "titleEn": "God Rest Ye Merry, Gentlemen (Solo Guitar)",
    "composer": "传统圣诞颂歌 Traditional Carol",
    "category": "beginner",
    "difficulty": 3,
    "difficultyLabel": "3 级",
    "bpm": 128,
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
    "totalBeats": 236,
    "noteCount": 423,
    "description": "经典英国小调叙事颂歌，一百三十三处丰满和弦最高达六弦满把位，庄严与欢欣并存。",
    "techniqueFocus": [
      "a 小调叙事推动力",
      "满六弦饱满和弦",
      "四拍子行进律动"
    ],
    "accentColor": "#b91c1c",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gbg-god-rest-ye.json",
    "maxPolyphony": 6,
    "chordCount": 133,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 76,
    "names": {
      "popular": [
        "上帝赐福予诸位绅士",
        "God Rest Ye Merry, Gentlemen (Solo Guitar)"
      ],
      "officialZh": "上帝赐福予诸位绅士（传统颂歌指弹）",
      "officialEn": "God Rest Ye Merry, Gentlemen (Solo Guitar)",
      "original": "God Rest Ye Merry, Gentlemen (Solo Guitar)",
      "originalLang": "English",
      "catalogOpus": "Traditional"
    },
    "year": "16th c.",
    "eraOrStyle": "传统英国小调颂歌 · Traditional English Minor Carol",
    "detailedIntro": "这首源自文艺复兴时期的英国小调颂歌兼具苍劲叙事与温暖安慰。本版 a 小调独奏编配囊括一百三十三处和弦落点（四十一处三声部以上、二十三处四声部、最高完整六弦和弦），展现出极富历史纵深感的木质音响。",
    "practiceTips": [
      "主歌部分以坚定稳健的步伐前进，进入“O tidings”副歌后舒展放开音量。",
      "五、六弦满把位和弦用均衡柔和的发力释放，避免低音混浊打品。",
      "留意自然小调七级音的色彩变化，唱出古朴厚重的民谣味道。"
    ]
  },
  {
    "id": "gbg-o-holy-night",
    "slug": "o-holy-night-guitar",
    "instrument": "guitar",
    "titleZh": "圣善夜（阿道夫·亚当独奏吉他）",
    "titleEn": "O Holy Night (Solo Guitar)",
    "composer": "阿道夫·亚当 Adolphe Charles Adam",
    "category": "beginner",
    "difficulty": 3,
    "difficultyLabel": "3 级",
    "bpm": 68,
    "tempoMarking": "Andante solenne",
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
    "totalBeats": 104,
    "noteCount": 392,
    "description": "深情宽广的法国圣诞经典，A 大调清澈分解织体托起跨越两个多八度的动人歌唱旋律。",
    "techniqueFocus": [
      "歌唱性长线条起伏",
      "高把位 E5 抒情延音",
      "柔和绵密的伴奏分解"
    ],
    "accentColor": "#4f46e5",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gbg-o-holy-night.json",
    "maxPolyphony": 4,
    "chordCount": 56,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 84,
    "names": {
      "popular": [
        "圣善夜",
        "O Holy Night (Solo Guitar)"
      ],
      "officialZh": "圣善夜（阿道夫·亚当独奏吉他）",
      "officialEn": "O Holy Night (Solo Guitar)",
      "original": "O Holy Night (Solo Guitar)",
      "originalLang": "English",
      "catalogOpus": "Cantique de Noël"
    },
    "year": "1847",
    "eraOrStyle": "浪漫派抒情圣咏 · Romantic Sacred Song Guitar",
    "detailedIntro": "阿道夫·亚当的《圣善夜》（Cantique de Noël）以极具戏剧张力的高潮旋律打动世界。本版 A 大调独奏编配保留近四百个晶莹音符与五十六处双至四声部和弦，把歌曲静谧神秘的夜色与璀璨高音完美浓缩在六根琴弦之间。",
    "practiceTips": [
      "主歌部分压低伴奏音量营造静谧星夜感，高潮段落再从容推高至高把位 E5。",
      "注意保持慢速分解音型的流动连贯，切忌卡顿断开。",
      "高潮长音上轻施温暖揉弦，模仿声乐家饱含深情的呼吸。"
    ]
  },
  {
    "id": "gbg-when-the-saints",
    "slug": "when-the-saints-go-marching-in-guitar",
    "instrument": "guitar",
    "titleZh": "圣徒进行曲（传统爵士指弹版）",
    "titleEn": "When the Saints Go Marching In (Solo Guitar)",
    "composer": "传统民谣与爵士圣咏 Traditional",
    "category": "beginner",
    "difficulty": 3,
    "difficultyLabel": "3 级",
    "bpm": 156,
    "tempoMarking": "Allegro marcia",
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
    "totalBeats": 260,
    "noteCount": 412,
    "description": "新奥尔良活力经典，百余处同步和弦最高达五声部，洋溢爽朗摇摆的行进乐趣。",
    "techniqueFocus": [
      "交替低音进行曲律动",
      "百余处多音和弦切分",
      "G 大调明朗摇摆"
    ],
    "accentColor": "#f59e0b",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gbg-when-the-saints.json",
    "maxPolyphony": 5,
    "chordCount": 105,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 85,
    "names": {
      "popular": [
        "圣徒进行曲",
        "When the Saints Go Marching In (Solo Guitar)"
      ],
      "officialZh": "圣徒进行曲（传统爵士指弹版）",
      "officialEn": "When the Saints Go Marching In (Solo Guitar)",
      "original": "When the Saints Go Marching In (Solo Guitar)",
      "originalLang": "English",
      "catalogOpus": "Traditional"
    },
    "year": "1896",
    "eraOrStyle": "传统美国福音爵士指弹 · Traditional Gospel Fingerstyle",
    "detailedIntro": "源自新奥尔良铜管游行传统的《圣徒进行曲》充满草根喜悦与自由摇摆感。这版 G 大调独奏吉他编配囊括四百一十余音符与一百零五处和弦落点（最高五声部），让你一人便能弹出一支欢快前进的小乐队！",
    "practiceTips": [
      "抓住轻松稳健的行进律动，适当让弱拍和弦带出一点爽朗的切分弹性。",
      "右手拇指稳稳踩住低音步伐，中高音手指清脆明亮地弹出铜管般的主旋律。",
      "留意五声部强音和弦后的干脆止音，增添爵士游行的俏皮韵味。"
    ]
  },
  {
    "id": "gbg-joy-to-the-world",
    "slug": "joy-to-the-world-guitar",
    "instrument": "guitar",
    "titleZh": "普世欢腾（亨德尔风格独奏吉他）",
    "titleEn": "Joy to the World (Solo Guitar)",
    "composer": "格奥尔格·弗里德里希·亨德尔 George Frideric Handel",
    "category": "beginner",
    "difficulty": 3,
    "difficultyLabel": "3 级",
    "bpm": 84,
    "tempoMarking": "Allegro maestoso",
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
    "totalBeats": 114,
    "noteCount": 508,
    "description": "经典下行大调音阶欢庆名曲，逾五百音符与一百一十七处双至四声部和弦光彩熠熠。",
    "techniqueFocus": [
      "明亮下行音阶齐奏",
      "百余处二至四声部和弦",
      "A 大调辉煌共鸣"
    ],
    "accentColor": "#d97706",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gbg-joy-to-the-world.json",
    "maxPolyphony": 4,
    "chordCount": 117,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 81,
    "names": {
      "popular": [
        "普世欢腾",
        "Joy to the World (Solo Guitar)"
      ],
      "officialZh": "普世欢腾（亨德尔风格独奏吉他）",
      "officialEn": "Joy to the World (Solo Guitar)",
      "original": "Joy to the World (Solo Guitar)",
      "originalLang": "English",
      "catalogOpus": "Traditional / Handel"
    },
    "year": "1719",
    "eraOrStyle": "巴洛克传统节日名曲 · Festive Baroque Carol Guitar",
    "detailedIntro": "以著名的完整大调下行音阶开篇，《普世欢腾》散发着明朗辉煌的巴洛克节庆光芒。本版 A 大调独奏编配包含五百零八个音符与一百一十七处和弦落点（四十七处三声部以上、十四处四声部），弹奏起来格外提气畅快。",
    "practiceTips": [
      "开头下行音阶从强到弱匀称有力，切忌把音符间距弹得参差不齐。",
      "保持 2/4 拍欢庆而端庄的行进速度，突出低音根音的坚实推进。",
      "遇十四处四声部饱满和弦时放松掌心整齐释放，释放明亮欢腾的节日音响。"
    ]
  },
  {
    "id": "gbg-bonaparte-rhine",
    "slug": "bonaparte-crossing-the-rhine-guitar",
    "instrument": "guitar",
    "titleZh": "波拿巴渡莱茵河（爱尔兰进行曲指弹）",
    "titleEn": "Bonaparte Crossing the Rhine (Irish March Guitar)",
    "composer": "爱尔兰传统民谣 Traditional Irish",
    "category": "beginner",
    "difficulty": 3,
    "difficultyLabel": "3 级",
    "bpm": 96,
    "tempoMarking": "Allegro marcia",
    "timeSignature": {
      "numerator": 2,
      "denominator": 4
    },
    "timeSignatureChanges": [
      {
        "beat": 2,
        "numerator": 4,
        "denominator": 4
      }
    ],
    "keySignature": {
      "tonic": "A",
      "mode": "minor",
      "sharps": 0,
      "labelZh": "a 小调",
      "labelEn": "A Minor"
    },
    "totalBeats": 98,
    "noteCount": 254,
    "description": "经典凯尔特小调进行曲，融合三至五声部宽广吉他伴奏再现苍茫高地风笛韵味。",
    "techniqueFocus": [
      "凯尔特小调进行曲",
      "五声部饱满开放和弦",
      "干脆有力的 2/4 律动"
    ],
    "accentColor": "#059669",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gbg-bonaparte-rhine.json",
    "maxPolyphony": 5,
    "chordCount": 35,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 56,
    "names": {
      "popular": [
        "波拿巴渡莱茵河",
        "Bonaparte Crossing the Rhine (Irish March Guitar)"
      ],
      "officialZh": "波拿巴渡莱茵河（爱尔兰进行曲指弹）",
      "officialEn": "Bonaparte Crossing the Rhine (Irish March Guitar)",
      "original": "Bonaparte Crossing the Rhine (Irish March Guitar)",
      "originalLang": "English",
      "catalogOpus": "Traditional Irish March"
    },
    "year": "19th c.",
    "eraOrStyle": "爱尔兰传统凯尔特指弹 · Traditional Celtic Fingerstyle",
    "detailedIntro": "这首苍劲豪迈的爱尔兰传统进行曲极富凯尔特民谣魅力。独奏吉他版在深沉的 a 小调 2/4 拍里以三十五处饱满和弦（含二十七处三声部以上、九处四声部、二处五声部）模拟风笛与军鼓般的壮阔气场。",
    "practiceTips": [
      "抓住每小节第一拍干净利落的踏步重音，营造行进感极强的凯尔特气质。",
      "五声部饱满和弦适当靠前拨弦，烘托出古朴厚重的木质张力。",
      "反复段落可尝试更轻柔的指板音色，讲述远行途中的悠远故事。"
    ]
  }
];
