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
    "description": "索尔《初级吉他引论》Op. 60 第一首，C 大调 4/4 拍，音符集中在第一把位高音三弦。",
    "techniqueFocus": [
      "第一把位识谱",
      "i/m 交替拨弦",
      "四拍子数拍"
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
    "detailedIntro": "费尔南多·索尔《初级吉他引论》（Op. 60）专为初学阶段编写。第一首采用 C 大调 4/4 拍，共 63 个音符，主要分布在 G、B、e 三根高音弦第一把位，结尾处加入一个三声部主和弦，适合建立基础识谱与交替拨弦习惯。",
    "practiceTips": [
      "右手食指 i 与中指 m 严格交替拨奏单音旋律，避免同一手指连续拨弦。",
      "左手指尖垂直贴近品丝后方按弦，确保四分与二分音符清晰发声。",
      "结尾三声部主和弦提前放好指型，各指同时拨响。"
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
    "description": "索尔 Op. 60 第二首，C 大调 3/4 拍小行板，在单音旋律中加入 6 处双音。",
    "techniqueFocus": [
      "3/4 拍强弱律动",
      "基础双音拨弦",
      "高音三弦过渡"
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
    "detailedIntro": "本作采用 C 大调 3/4 拍，共 135 个音符，速度为小行板。相较第一首，乐谱在单音线条中加入了 6 处同步双音，帮助初学者在基础三拍子练习中适应两根琴弦同时发声。",
    "practiceTips": [
      "按每小节“强—弱—弱”处理拍点，第一拍略带重心即可。",
      "遇到双音时先让两根右手指尖轻贴琴弦定位，再同时向掌心方向拨动。",
      "左手拇指保持在琴颈后方中部，不要翻出指板上沿。"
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
    "description": "索尔 Op. 60 第三首，C 大调 4/4 拍单音练习，专门巩固四、五、六根低音弦识谱。",
    "techniqueFocus": [
      "低音弦识谱",
      "右手拇指拨弦",
      "四拍子稳定"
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
    "detailedIntro": "本作共 115 个单音，采用 C 大调 4/4 拍中板，音域全部落在四、五、六根低音弦上。全曲不含和弦，重点用于熟悉低音下加线读谱和右手拇指 p 的稳定触弦。",
    "practiceTips": [
      "右手拇指 p 拨弦后顺势放松回位，避免带动手腕下压。",
      "低音弦余音较长，换音时适当抬起前一指轻触止音。",
      "练谱时同步轻念音名，加快下加线与低音弦品位的对应速度。"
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
    "description": "索尔 Op. 60 第四首，降 E 大调 3/4 拍单音练习，适合初步熟悉三个降号指位。",
    "techniqueFocus": [
      "降号调指位",
      "跨弦单音衔接",
      "三拍子连奏"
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
    "detailedIntro": "本作采用降 E 大调 3/4 拍，共 107 个单音，速度为中板。索尔在初学者熟悉的单音织体中引入降 B、降 E、降 A 三个降号，方便在不涉及复杂和弦的情况下认识降号调指板规律。",
    "practiceTips": [
      "弹奏前先慢速过一遍降 E 大调音阶，确认三个降音的准确品位。",
      "提前安排好右手拇指 p 与食中指 i/m 在低中音弦间的交接。",
      "注意音符间的连接时值，避免跨弦处出现明显断音。"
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
    "description": "索尔 Op. 60 第五首，C 大调 6/8 拍小行板，开始练习低音伴奏与高音旋律配合。",
    "techniqueFocus": [
      "6/8 拍律动",
      "p 与 i/m 分工",
      "低音与旋律配合"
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
    "detailedIntro": "本作采用 C 大调 6/8 拍，共 211 个音符，包含 3 处双音。乐曲由拇指拨奏低音、食中无名指弹奏中高音旋律构成基础独奏织体，覆盖从低音 E 弦到高音弦的常用音域。",
    "practiceTips": [
      "按每小节两个大拍子数拍，轻带第 1 和第 4 个八分音符。",
      "拇指拨奏低音时保持手掌稳定，不要带动食指和中指大幅晃动。",
      "先保证整体节奏不断，再逐步统一句尾收音力度。"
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
    "description": "索尔 Op. 60 第六首，C 大调 2/4 拍小快板，含 12 处双音，训练基础双声部读谱。",
    "techniqueFocus": [
      "基础双声部",
      "2/4 拍步态",
      "左手保留指"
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
    "detailedIntro": "本作采用 C 大调 2/4 拍，共 141 个音符，包含 12 处双音落点。乐句在级进、分解与简洁双音之间切换，用于练习同时保持低音根音与推进高音线条。",
    "practiceTips": [
      "双音处检查低音与高音的音量比例，避免低音过弱或过重。",
      "遇到跳进音符前先看清下一品格位置，减少左手停顿。",
      "控制指尖抬落幅度，保持 2/4 拍小快板的连贯均匀。"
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
    "description": "索尔 Op. 60 第七首，C 大调 3/8 拍小快板，含 31 处双音与三声部和弦。",
    "techniqueFocus": [
      "3/8 拍律动",
      "双音三音切换",
      "三指同步拨弦"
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
    "detailedIntro": "本作采用 C 大调 3/8 拍，共 189 个音符，多音落点增至 31 处，最高达到三声部。相比前几首，曲中明显增加了和弦与双音密度，适合从单音过渡到基础多声部独奏。",
    "practiceTips": [
      "突出每小节第一拍，第二、三拍伴奏音适当轻弹收短。",
      "三声部和弦拨弦前让 p/i/m 贴近琴弦定位，再同时拨出。",
      "分句慢练 C、F、G7 等基础和弦间的指型切换。"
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
    "description": "索尔 Op. 60 第八首，C 大调 4/4 拍慢速练习，含 20 处同步双音，侧重音色与时值。",
    "techniqueFocus": [
      "同步双音平衡",
      "慢速音色控制",
      "保留指衔接"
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
    "detailedIntro": "本作采用 C 大调 4/4 拍行板，全曲 81 个音符，包含 20 处同步双音。节奏舒缓、音符量不大，留出充足时间听辨每一对双音是否同时发声、时值是否完整。",
    "practiceTips": [
      "慢速聆听双音余音衰减是否均衡，微调拨弦角度避免刮弦杂音。",
      "左手未变动的手指留在原品格上，保持前后双音衔接连贯。",
      "以四小节为一句练习自然的强弱变化。"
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
    "description": "索尔 Op. 60 第九首，C 大调 4/4 拍分解小品，重点练习低音空弦与高音旋律交替。",
    "techniqueFocus": [
      "低高音交替",
      "左手预置手指",
      "均匀触弦"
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
    "detailedIntro": "本作采用 C 大调 4/4 拍小行板，共 125 个音符，含 3 处双音。全曲以规整的分解音型推进，用于巩固右手拇指与食、中、无名指之间的协调配合。",
    "practiceTips": [
      "右手手指贴近琴弦保持较小动作弧度，保证分解音粒均匀。",
      "注意适时止住 G 弦与 D 弦开放低音，避免和声转换时叠响浑浊。",
      "保持平稳速度，不要在换弦处忽快忽慢。"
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
    "description": "索尔 Op. 60 第十首，C 大调 4/4 拍中板，音域向下扩展至六弦空弦 E2。",
    "techniqueFocus": [
      "六弦 E2 运用",
      "高音旋律突出",
      "四拍子呼吸"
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
    "detailedIntro": "本作采用 C 大调 4/4 拍中板，共 121 个音符，含 4 处双音与三声部和弦。全曲覆盖从最低六弦空弦 E2 到高音弦的音域，适合练习全部六根琴弦间的音量与音色过渡。",
    "practiceTips": [
      "拨奏六弦空弦 E2 时拇指顺势划过，避免用力过猛造成打品。",
      "适当突出高音旋律，降低伴奏内声部音量。",
      "保持端正坐姿，减少为了看低音弦指位而过度低头侧身。"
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
    "description": "索尔 Op. 60 第十一首，G 大调 6/8 拍小快板，引入升 F 调号并训练跨弦流畅度。",
    "techniqueFocus": [
      "G 大调升 F",
      "6/8 拍律动",
      "三声部收束"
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
    "detailedIntro": "本作转入含一个升号的 G 大调，6/8 拍小快板，共 177 个音符，含 5 处双音与三声部和弦。适合初级阶段从 C 大调过渡到 G 大调，熟悉升 F 位置和复拍子节奏。",
    "practiceTips": [
      "核对谱中所有 F 音均按升 F 品位弹奏，保持调性准确。",
      "按每小节两个大拍子推进，避免在遇到升 F 换弦时拖慢节奏。",
      "按奏高音 D5 时指尖垂直立起，避免触碰到相邻琴弦。"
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
    "description": "索尔 Op. 60 第十二首，G 大调 2/4 拍中板，含 33 处同步双音，巩固双声部配合。",
    "techniqueFocus": [
      "同步双音齐奏",
      "G 大调双声部",
      "清晰分句"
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
    "detailedIntro": "本作采用 G 大调 2/4 拍中板，共 149 个音符，包含 33 处同步双音。两声部节奏工整，适合巩固初学者在升号调中的双音同时起音与同步收声能力。",
    "practiceTips": [
      "确认每处双音同时拨响、同时收音，避免弹成前后错开。",
      "保持低音与高音声部音色均衡统一，不过分压重某一根弦。",
      "按两小节为单位划分乐句，留出清晰的句间换气。"
    ]
  },
  {
    "id": "gbg-carulli-skole-01",
    "slug": "carulli-waltz-op241-no1-guitar",
    "instrument": "guitar",
    "titleZh": "卡鲁利 C 大调圆舞曲 Op. 241 No. 1",
    "titleEn": "Carulli Waltz in C Major, Op. 241 No. 1",
    "composer": "费迪南多·卡鲁利 Ferdinando Carulli",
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
    "description": "卡鲁利 C 大调 3/8 拍圆舞曲 Op. 241 No. 1，含 33 处双音，是常见初级独奏曲。",
    "techniqueFocus": [
      "初级双音独奏",
      "3/8 拍舞曲",
      "开放和弦切换"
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
    "detailedIntro": "费迪南多·卡鲁利《Op. 241 No. 1》是吉他入门教材中非常常见的短小圆舞曲。全曲共 99 个音符，含 33 处双音，全部位于 C 大调第一把位，适合初学者完整演奏三拍子双声部乐曲。",
    "practiceTips": [
      "每小节第一拍低音稳定落下，第二、三拍双音轻弹衔接。",
      "左手拇指稳住琴颈后方位置，依靠一二三指完成和弦切换。",
      "先以慢速弹匀三拍子节奏，再逐步接近圆舞曲速度。"
    ]
  },
  {
    "id": "gbg-carulli-skole-06",
    "slug": "carulli-waltz-op241-no4-guitar",
    "instrument": "guitar",
    "titleZh": "卡鲁利 G 大调圆舞曲 Op. 241 No. 4",
    "titleEn": "Carulli Waltz in G Major, Op. 241 No. 4",
    "composer": "费迪南多·卡鲁利 Ferdinando Carulli",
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
    "description": "卡鲁利 G 大调圆舞曲 Op. 241 No. 4，3/8 拍，含 10 处双音至四声部开放和弦。",
    "techniqueFocus": [
      "G 大调和弦",
      "3/8 拍律动",
      "四声部收束"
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
    "detailedIntro": "本作选自卡鲁利教程第 6 课，对应 Op. 241 No. 4。全曲采用 G 大调 3/8 拍，共 101 个音符，含 10 处和弦落点，最高达到四声部，在简单舞曲中练习升 F 解决与和弦收束。",
    "practiceTips": [
      "留意升 F 到 G 的导音解决，指尖贴近品丝按实。",
      "四声部收束和弦拨弦前先用 p/i/m/a 贴弦定位，同时拨出。",
      "乐句结尾处适度放轻力度，避免重砸收尾。"
    ]
  },
  {
    "id": "gbg-carulli-skole-08",
    "slug": "carulli-andantino-op241-no5-guitar",
    "instrument": "guitar",
    "titleZh": "卡鲁利小行板与行板 Op. 241 No. 5（G 大调）",
    "titleEn": "Carulli Andantino & Andante in G Major, Op. 241 No. 5",
    "composer": "费迪南多·卡鲁利 Ferdinando Carulli",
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
    "description": "卡鲁利 G 大调 2/4 拍小行板 Op. 241 No. 5，含 24 处双音，侧重慢速歌唱与音色。",
    "techniqueFocus": [
      "双音连奏",
      "慢板控制",
      "低音线条走向"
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
    "detailedIntro": "本作选自卡鲁利 Op. 241 No. 5，为 G 大调 2/4 拍小行板，共 142 个音符，包含 24 处双音。乐曲节奏平稳舒缓，适合放慢速度练习双音平衡与低高音声部衔接。",
    "practiceTips": [
      "不要因为音符密度不高而弹得偏快，注意每个双音的完整时值。",
      "右手拇指托稳低音弦，高音旋律保持平稳连贯。",
      "试着略微改变拨弦位置，体会音孔中心与靠近指板的音色差异。"
    ]
  },
  {
    "id": "gbg-carulli-skole-11",
    "slug": "carulli-valse-skole-11-guitar",
    "instrument": "guitar",
    "titleZh": "卡鲁利 D 大调圆舞曲（教程 No. 11）",
    "titleEn": "Carulli Waltz in D Major (Method No. 11)",
    "composer": "费迪南多·卡鲁利 Ferdinando Carulli",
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
    "description": "卡鲁利 D 大调圆舞曲（教程 No. 11），3/8 拍，含 32 处双音与三声部和弦。",
    "techniqueFocus": [
      "D 大调空弦",
      "三声部和弦",
      "3/8 拍弹性"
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
    "detailedIntro": "本作选自卡鲁利教程第 11 号，采用 D 大调 3/8 拍，共 128 个音符，包含 32 处双音与三声部和弦。曲中充分用到 D、A 空弦低音，适合初步适应双升号调的开放把位指型。",
    "practiceTips": [
      "确认升 F 与升 C 音位准确，防止误碰邻近空弦影响和弦纯净度。",
      "三声部和弦贴弦整齐拨出，注意三根弦的音量平衡。",
      "每小节第一拍略作强调，保持 3/8 拍流畅前行。"
    ]
  },
  {
    "id": "gbg-carulli-skole-13",
    "slug": "carulli-andante-grazioso-skole-13-guitar",
    "instrument": "guitar",
    "titleZh": "卡鲁利优美行板（教程 No. 13，D 大调）",
    "titleEn": "Carulli Andante grazioso in D Major (Method No. 13)",
    "composer": "费迪南多·卡鲁利 Ferdinando Carulli",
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
    "description": "卡鲁利 D 大调 2/4 拍优美行板（教程 No. 13），含 55 处双音与三声部和弦。",
    "techniqueFocus": [
      "三声部歌唱",
      "D 大调把位衔接",
      "分句呼吸"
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
    "detailedIntro": "本作选自卡鲁利教程第 13 号，为 D 大调 2/4 拍行板，共 229 个音符，含 55 处和弦落点，最高为三声部。相比前几课明显增加了三声部持续织体，适合锻炼多声部旋律平衡。",
    "practiceTips": [
      "让最高音旋律略高于中低音声部，保持主次清晰。",
      "密集三声部转换时提前寻找共同保留指，减少断音。",
      "触弦保持轻柔均匀，不要用力扣弦。"
    ]
  },
  {
    "id": "gbg-carulli-skole-17",
    "slug": "carulli-valse-skole-17-guitar",
    "instrument": "guitar",
    "titleZh": "卡鲁利 E 大调圆舞曲（教程 No. 17）",
    "titleEn": "Carulli Waltz in E Major (Method No. 17)",
    "composer": "费迪南多·卡鲁利 Ferdinando Carulli",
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
    "description": "卡鲁利 E 大调圆舞曲（教程 No. 17），3/8 拍，含 54 处和弦，最高达四声部。",
    "techniqueFocus": [
      "E 大调四升号",
      "四声部和弦",
      "3/8 拍换把"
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
    "detailedIntro": "本作选自卡鲁利教程第 17 号，转入含四个升号的 E 大调，3/8 拍圆舞曲，共 212 个音符，含 54 处双至四声部和弦。乐曲借助开放 E 弦共鸣，适合初学者系统熟悉 E 大调基础指型。",
    "practiceTips": [
      "提前记准升 F、升 C、升 G、升 D 的位置，留意三弦一品的升 G。",
      "拨奏四声部和弦时放松掌心，避免猛拉高音弦产生尖锐声响。",
      "先慢速熟悉上下段转折指法，再回到舞曲速度连贯演奏。"
    ]
  },
  {
    "id": "gbg-carulli-skole-20",
    "slug": "carulli-poco-allegro-skole-20-guitar",
    "instrument": "guitar",
    "titleZh": "卡鲁利稍快板小品（教程 No. 20，F 大调）",
    "titleEn": "Carulli Poco Allegro in F Major (Method No. 20)",
    "composer": "费迪南多·卡鲁利 Ferdinando Carulli",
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
    "description": "卡鲁利 F 大调稍快板（教程 No. 20），3/8 拍，侧重分解音型与四声部收束和弦。",
    "techniqueFocus": [
      "F 大调降 B",
      "3/8 拍分解跑动",
      "四声部收束"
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
    "detailedIntro": "本作选自卡鲁利教程第 20 号，采用 F 大调 3/8 拍，共 186 个音符，含 2 处四声部终止和弦。全曲以轻快分解音型为主，重点训练降 B 音位、基础小横按与右手快速换弦。",
    "practiceTips": [
      "反复练习降 B 与还原 C 之间的干净转换，指尖贴近品丝发力。",
      "快速分解跑动中保持右手食指、中指动作紧凑均匀。",
      "结尾四声部和弦留出充分余振，不要仓促抬手止音。"
    ]
  },
  {
    "id": "gbg-carulli-op241-03",
    "slug": "carulli-allegretto-op241-no3-guitar",
    "instrument": "guitar",
    "titleZh": "卡鲁利小快板 Op. 241 No. 3（G 大调）",
    "titleEn": "Carulli Allegretto in G Major, Op. 241 No. 3",
    "composer": "费迪南多·卡鲁利 Ferdinando Carulli",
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
    "description": "卡鲁利 G 大调小快板 Op. 241 No. 3，3/8 拍，共 557 音符与 129 处双至三声部和弦。",
    "techniqueFocus": [
      "连续双音切换",
      "3/8 拍舞步",
      "开放弦低音"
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
    "detailedIntro": "本作选自卡鲁利 Op. 241 第 3 号，为 G 大调 3/8 拍小快板，篇幅较长，共 557 个音符、129 处双音及三声部和弦，来自公开古典吉他 MIDI 档案，适合训练较长篇幅的双手协调与节奏稳定性。",
    "practiceTips": [
      "突出每小节第一拍拍点，第二、三拍伴奏音轻巧收短。",
      "三声部和弦同步拨奏时保持手指放松，高音旋律清晰突出。",
      "按段落反复固定左手按弦指法，提高换段流畅度。"
    ]
  },
  {
    "id": "gbg-carulli-op241-10",
    "slug": "carulli-rondo-op241-no10-guitar",
    "instrument": "guitar",
    "titleZh": "卡鲁利回旋曲 Op. 241 No. 10（A 大调）",
    "titleEn": "Carulli Rondo in A Major, Op. 241 No. 10",
    "composer": "费迪南多·卡鲁利 Ferdinando Carulli",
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
    "description": "卡鲁利 A 大调回旋曲 Op. 241 No. 10，3/8 拍，含 714 音符与 186 处多音和弦。",
    "techniqueFocus": [
      "回旋曲结构对比",
      "高频双音跳跃",
      "A 大调三升号"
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
    "detailedIntro": "本作选自卡鲁利 Op. 241 第 10 号，采用 A 大调 3/8 拍回旋曲式，共 714 个音符、186 处和弦落点，最高四声部。主题与对比插部交替再现，适合初学者接触较大的曲式结构与密集双音切换。",
    "practiceTips": [
      "用轻微的音量与拨弦位置差异区分主题段与对比插部。",
      "密集双音换位时保持左手腕放松移动，避免按弦偏移。",
      "借助开放 A、E 低音弦衔接把位切换，减少乐句间停顿。"
    ]
  },
  {
    "id": "gbg-carulli-op241-21",
    "slug": "carulli-valse-op241-no21-guitar",
    "instrument": "guitar",
    "titleZh": "卡鲁利 e 小调圆舞曲 Op. 241 No. 21",
    "titleEn": "Carulli Waltz in E Minor, Op. 241 No. 21",
    "composer": "费迪南多·卡鲁利 Ferdinando Carulli",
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
    "description": "卡鲁利 e 小调圆舞曲 Op. 241 No. 21，3/8 拍，含 508 音符与 74 处双至四声部和弦。",
    "techniqueFocus": [
      "e 小调圆舞曲",
      "四声部和弦",
      "高低音层次"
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
    "detailedIntro": "本作选自卡鲁利 Op. 241 第 21 号，为 e 小调 3/8 拍圆舞曲，共 508 个音符、74 处双至四声部和弦。全曲充分运用开放低音 E 弦共振，适合练习小调和弦连接与声部平衡。",
    "practiceTips": [
      "留意 e 小调中升 D 导音到主音 E 的解决，按弦扎实清晰。",
      "右手适当靠近指板方向拨奏，使小调旋律音色更柔和。",
      "及时止住上一小节空弦 E，避免和声转换时低音混叠。"
    ]
  },
  {
    "id": "gbg-carulli-op241-56",
    "slug": "carulli-etude-op241-no56-guitar",
    "instrument": "guitar",
    "titleZh": "卡鲁利 C 大调练习曲 Op. 241 No. 56",
    "titleEn": "Carulli Study in C Major, Op. 241 No. 56",
    "composer": "费迪南多·卡鲁利 Ferdinando Carulli",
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
    "description": "卡鲁利 C 大调练习曲 Op. 241 No. 56，4/4 拍行板，含 721 音符与 28 处和弦。",
    "techniqueFocus": [
      "长篇琶音连贯",
      "宽音域换把",
      "四声部收束"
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
    "detailedIntro": "本作编号紧邻 Op. 241 终曲第 57 号，采用 C 大调 4/4 拍行板，共 721 个音符、28 处和弦落点，最高达四声部。全曲以连续分解音型贯穿宽广音域，是从初级迈向正式练习曲的过渡曲目。",
    "practiceTips": [
      "按每四小节梳理和声起伏，避免长篇分解音型弹得平淡机械。",
      "弹奏高把位音符前提前移动左手视线与指尖，减少滑碰邻弦。",
      "右手掌心保持稳定放松，匀速推进至结尾终止和弦。"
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
    "description": "朱利亚尼轻松练习曲 Op. 50 No. 1，C 大调 3/4 拍小行板，含 54 处同步双音。",
    "techniqueFocus": [
      "同步双音控制",
      "3/4 拍歌唱",
      "中高把位识谱"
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
    "detailedIntro": "毛罗·朱利亚尼 Op. 50 专为初学与爱好者编写。第一首采用 C 大调 3/4 拍小行板，共 177 个音符、54 处双音，旋律简洁规整，适合巩固基础三拍子双音同步拨弦。",
    "practiceTips": [
      "右手同步拨奏双音时保持手指自然弯曲，不要僵硬扣弦。",
      "高音 G5 处指尖轻巧按实即可，不必过度用力下压。",
      "每小节第一拍略微饱满，二、三拍收轻保持拍感清晰。"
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
    "description": "朱利亚尼轻松练习曲 Op. 50 No. 2，C 大调 2/4 拍小快板，含 87 处和弦，最高五声部。",
    "techniqueFocus": [
      "多声部和弦切换",
      "2/4 拍节奏",
      "休止处止音"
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
    "detailedIntro": "本作选自朱利亚尼 Op. 50 第 2 号，为 C 大调 2/4 拍小快板，共 287 个音符，含 87 处多音落点，最高达五声部。篇幅短小但和弦较密，适合练习快速换指与右手颗粒清晰度。",
    "practiceTips": [
      "先以每分钟 72 拍慢练双音及和弦切换，音准稳定后再提速。",
      "五声部终止和弦提前放好指型，同时拨响避免错开。",
      "注意弱拍休止处的轻触止音，保持节奏利落。"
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
    "description": "朱利亚尼轻松练习曲 Op. 50 No. 3，C 大调 2/4 拍快板，单音跑动与 29 处和弦交替。",
    "techniqueFocus": [
      "快速交替拨弦",
      "双至四音切换",
      "2/4 拍重音"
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
    "detailedIntro": "本作选自朱利亚尼 Op. 50 第 3 号，采用 C 大调 2/4 拍快板，共 182 个音符、29 处双音至四声部和弦。级进跑动与柱式和弦穿插出现，适合提升右手食中指速度与和弦定位准确度。",
    "practiceTips": [
      "单音跑动段落保持右手 i、m 严格交替，音量均等。",
      "四声部和弦前提前做好左手准备，避免切换拖慢拍子。",
      "句尾轻轻收束，注意不要把最后一拍弹得过冲。"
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
    "description": "朱利亚尼轻松练习曲 Op. 50 No. 8，G 大调 6/8 拍小快板，含 63 处和弦，最高五声部。",
    "techniqueFocus": [
      "6/8 拍船歌律动",
      "五声部和弦",
      "G 大调升 F"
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
    "detailedIntro": "本作选自朱利亚尼 Op. 50 第 8 号，采用 G 大调 6/8 拍小快板，共 198 个音符、63 处和弦落点，最高达五声部。兼具明快的民谣式节奏与较饱满的多声部拨弦练习价值。",
    "practiceTips": [
      "以每小节两个大拍子带动律动，避免逐个八分音符平均重敲。",
      "五声部和弦从掌关节自然内收发声，防止高音尖锐。",
      "核对所有升 F 音准，保持 G 大调色彩清晰。"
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
    "description": "朱利亚尼 Op. 100 第一首，C 大调 4/4 拍分解练习，以第一把位琶音建立右手均匀度。",
    "techniqueFocus": [
      "C 大调分解琶音",
      "和弦保留指",
      "四拍子均衡"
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
    "detailedIntro": "本作选自朱利亚尼《24 首练习曲》Op. 100 开篇，为 C 大调 4/4 拍，共 129 个音符，结尾含 1 处三声部终止和弦。结构清晰，适合养成先完整按稳和弦再依次拨响的习惯。",
    "practiceTips": [
      "提前把每小节和弦指型完整按稳，让相邻音符自然延续共鸣。",
      "右手保持固定的琶音指法模式（如 p-i-m-a），确保力度均匀。",
      "结尾三声部和弦整齐拨响，留足自然余音。"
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
    "description": "朱利亚尼 Op. 100 第二首，G 大调 6/8 拍分解练习，利用开放弦训练连续右手琶音。",
    "techniqueFocus": [
      "6/8 拍连续琶音",
      "开放弦共鸣",
      "四声部收束"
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
    "detailedIntro": "本作选自朱利亚尼 Op. 100 第 2 号，转入 G 大调 6/8 拍小快板，共 232 个音符，结尾以四声部主和弦收束。全曲以流畅的连续分解织体推进，适合作为日常右手松弛热身。",
    "practiceTips": [
      "按每拍三个音的波浪感推动乐句，避免机械平敲。",
      "右手拨弦后迅速贴近原弦准备下一次循环，减少多余晃动。",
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
    "description": "朱利亚尼 Op. 100 第五首，E 大调 6/8 拍琶音练习，共 328 音符，突出六弦 E 低音。",
    "techniqueFocus": [
      "E 大调低音",
      "连续琶音均匀",
      "四升号换位"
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
    "detailedIntro": "本作选自朱利亚尼 Op. 100 第 5 号，采用 E 大调 6/8 拍小快板，共 328 个音符，结尾含四声部终止和弦。全曲充分依托六弦空弦 E 的低音共鸣，适合巩固四个升号调的指型与复拍子琶音。",
    "practiceTips": [
      "利用 E 与 B 空弦的延音衔接左手小幅换位。",
      "右手拇指拨奏低音 E 保持稳健，高音三弦轻盈均匀。",
      "分段检查升 G 与升 D 处的指尖垂直度，消除碰弦杂音。"
    ]
  },
  {
    "id": "gbg-carcassi-op4-01",
    "slug": "carcassi-waltz-op4-no1-guitar",
    "instrument": "guitar",
    "titleZh": "卡尔卡西 C 大调圆舞曲 Op. 4 No. 1",
    "titleEn": "Carcassi Waltz in C Major, Op. 4 No. 1",
    "composer": "马特奥·卡尔卡西 Matteo Carcassi",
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
    "description": "卡尔卡西 C 大调圆舞曲 Op. 4 No. 1，3/8 拍，含 849 音符与 154 处双至四声部和弦。",
    "techniqueFocus": [
      "圆舞曲弹性",
      "多声部伴奏",
      "高音旋律歌唱"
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
    "detailedIntro": "本作选自马特奥·卡尔卡西《六首圆舞曲》Op. 4 第一首，采用 C 大调 3/8 拍，共 849 个音符、154 处双至四声部和弦。篇幅完整，既有轻快舞曲节奏，也包含较丰富的多声部伴奏织体。",
    "practiceTips": [
      "掌握“第一拍低音、二三拍轻和弦”的圆舞曲骨架，避免弹成僵直拍点。",
      "高音跳转至 C5 前先瞄准品位，保持换把弧度平顺。",
      "重复段落可微调拨弦位置（偏指板或偏琴桥），做出音色对比。"
    ]
  },
  {
    "id": "gbg-carcassi-op4-02",
    "slug": "carcassi-waltz-op4-no2-guitar",
    "instrument": "guitar",
    "titleZh": "卡尔卡西 G 大调圆舞曲 Op. 4 No. 2",
    "titleEn": "Carcassi Waltz Op. 4 No. 2 in G Major",
    "composer": "马特奥·卡尔卡西 Matteo Carcassi",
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
    "description": "卡尔卡西 G 大调圆舞曲 Op. 4 No. 2，3/8 拍，含 764 音符与 147 处双音、三声部和弦。",
    "techniqueFocus": [
      "G 大调圆舞曲",
      "双音三声部",
      "低音止音"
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
    "detailedIntro": "本作选自卡尔卡西 Op. 4 第二首，转入 G 大调 3/8 拍，共 764 个音符、147 处双音与三声部和弦。旋律规整清晰，适合巩固初级升号调的较长篇幅多声部演奏。",
    "practiceTips": [
      "第一拍低音轻弹并保留足够时值，让三拍子节奏保持流畅。",
      "三声部和弦避免用力猛拽，维持轻巧平衡的音量比例。",
      "分段检查中段换把处是否紧贴品丝，减少杂音。"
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
    "description": "库夫纳 a 小调 3/4 拍行板，共 237 音符与 71 处双音至四声部和弦。",
    "techniqueFocus": [
      "a 小调三拍子",
      "多音和弦控制",
      "柔和触弦"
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
    "detailedIntro": "约瑟夫·库夫纳的作品以把位规整、便于教学著称。这首《a 小调行板》采用 3/4 拍，共 237 个音符、71 处双至四声部和弦，末句转向明亮大调收束，适合初级抒情曲目练习。",
    "practiceTips": [
      "保持平稳的行板速度，听清每一小节的和声走向。",
      "四声部和弦拨弦前先轻贴琴弦定位，确保各音整齐发声。",
      "结尾转向大调终止处自然放宽气息，平稳收音。"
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
    "description": "库夫纳苏格兰舞曲，e 小调 2/4 拍小快板，含 103 音符与 26 处双至四声部和弦。",
    "techniqueFocus": [
      "轻快舞曲节奏",
      "开放弦切换",
      "和弦收音利落"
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
    "detailedIntro": "这首源自苏格兰对舞传统的短小舞曲（Écossaise）采用 e 小调 2/4 拍，仅 103 个音符，含 26 处双至四声部和弦，结构工整简洁，适合初学者作为登台或展示练习。",
    "practiceTips": [
      "保持短促有弹性的舞步节奏，每两小节句尾干净抬指收音。",
      "确认四声部和弦准确落在正拍上，避免抢拍或拖拍。",
      "重复段落可尝试先轻后响的强弱变化，增加层次。"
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
    "description": "迪亚贝利小回旋曲 Op. 140 No. 1，C 大调 2/4 拍，含 967 音符与 195 处和弦，最高六弦。",
    "techniqueFocus": [
      "六弦满弦和弦",
      "高频和弦切换",
      "回旋曲对比"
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
    "detailedIntro": "安东·迪亚贝利是维也纳古典时期吉他音乐的重要作曲家与出版商。这首小回旋曲（Op. 140 No. 1）采用 C 大调 2/4 拍，共 967 个音符、195 处和弦落点，最高包含完整六弦满把位和弦。",
    "practiceTips": [
      "抓准主题段的轻快重音，与中段柔和旋律形成对比。",
      "五至六弦和弦可用紧凑的齐拨或轻快滚奏弹出，注意各弦均衡。",
      "提前标记转调乐句中的临时升降号，确保全曲流畅衔接。"
    ]
  },
  {
    "id": "gbg-greensleeves",
    "slug": "greensleeves-guitar",
    "instrument": "guitar",
    "titleZh": "绿袖子",
    "titleEn": "Greensleeves",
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
    "description": "英格兰传统民谣《绿袖子》，a 小调 6/8 拍独奏改编，含 32 处三至五声部为主的和弦。",
    "techniqueFocus": [
      "6/8 拍民谣旋律",
      "五声部和弦",
      "高音线条突出"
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
        "Greensleeves"
      ],
      "officialZh": "绿袖子",
      "officialEn": "Greensleeves",
      "original": "Greensleeves",
      "originalLang": "English",
      "catalogOpus": "Traditional"
    },
    "year": "16th c.",
    "eraOrStyle": "英国传统民谣指弹 · Traditional English Fingerstyle",
    "detailedIntro": "《绿袖子》是流传于 16 世纪英格兰的传统民谣。本版吉他独奏编配采用 a 小调 6/8 拍，共 138 个音符、32 处和弦落点，最高达到五声部，完整保留了旋律线条与饱满和声支撑。",
    "practiceTips": [
      "高音主旋律保持清晰连贯，按每两小节做自然起伏。",
      "五声部和弦可尝试轻快的向上滚奏，使各弦音响均匀。",
      "按每小节两个大拍子推进，避免把 6/8 拍弹得拖沓。"
    ]
  },
  {
    "id": "gbg-scarborough-fair",
    "slug": "scarborough-fair-guitar",
    "instrument": "guitar",
    "titleZh": "斯卡布罗集市",
    "titleEn": "Scarborough Fair",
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
    "description": "英格兰传统民谣《斯卡布罗集市》，a 小调 3/4 拍双声部独奏版，含 31 处双音。",
    "techniqueFocus": [
      "柔和双声部",
      "3/4 拍连奏",
      "空弦共鸣"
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
        "Scarborough Fair"
      ],
      "officialZh": "斯卡布罗集市",
      "officialEn": "Scarborough Fair",
      "original": "Scarborough Fair",
      "originalLang": "English",
      "catalogOpus": "Traditional"
    },
    "year": "17th c.",
    "eraOrStyle": "英国多利亚调式民谣 · Dorian English Folk Guitar",
    "detailedIntro": "这首流传自 17 世纪英格兰约克郡的传统民谣采用多利亚调式色彩。本版吉他独奏编配落在 a 小调 3/4 拍，共 133 个音符，包含 31 处干净的双音伴奏，音域舒适、易于上手。",
    "practiceTips": [
      "拨弦位置略微靠近指板，使民谣音色更柔和圆润。",
      "控制低音伴奏音量，不要盖过高音主旋律的走向。",
      "长音结尾可适当加入轻幅揉弦，延长自然歌唱感。"
    ]
  },
  {
    "id": "gbg-auld-lang-syne",
    "slug": "auld-lang-syne-guitar",
    "instrument": "guitar",
    "titleZh": "友谊地久天长",
    "titleEn": "Auld Lang Syne",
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
    "description": "苏格兰民谣《友谊地久天长》，D 大调 4/4 拍独奏版，含 76 处和弦（四至五声部为主）。",
    "techniqueFocus": [
      "四声部和弦",
      "五声部共鸣",
      "附点节奏"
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
        "Auld Lang Syne"
      ],
      "officialZh": "友谊地久天长",
      "officialEn": "Auld Lang Syne",
      "original": "Auld Lang Syne",
      "originalLang": "English",
      "catalogOpus": "Traditional"
    },
    "year": "1788",
    "eraOrStyle": "苏格兰传统民谣指弹 · Traditional Scottish Fingerstyle",
    "detailedIntro": "《友谊地久天长》由罗伯特·彭斯采录整理，常用于告别与新年聚会场合。这版 D 大调吉他独奏编配共 364 个音符、76 处和弦落点，以四声部与五声部和声为主，音响厚实饱满。",
    "practiceTips": [
      "四至五声部和弦保持圆润齐拨，突出位于顶层的高音主旋律。",
      "留意乐曲中的附点节奏，按准确时值比例弹奏不要拉平。",
      "结尾段落适当放慢速度并渐弱，留出 D 大调低音余振。"
    ]
  },
  {
    "id": "gbg-canon-in-d-easy",
    "slug": "canon-in-d-easy-guitar",
    "instrument": "guitar",
    "titleZh": "D 大调卡农（Canon in D）",
    "titleEn": "Canon in D Major, P. 37",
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
    "description": "帕赫贝尔《D 大调卡农》独奏吉他版，4/4 拍，共 708 音符与 119 处多音和弦。",
    "techniqueFocus": [
      "固定低音循环",
      "多音和弦",
      "分解渐强推进"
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
        "Canon in D"
      ],
      "officialZh": "D 大调卡农",
      "officialEn": "Canon in D Major, P. 37",
      "original": "Canon in D Major",
      "originalLang": "English",
      "catalogOpus": "P. 37"
    },
    "year": "1680",
    "eraOrStyle": "巴洛克名曲独奏吉他改编 · Baroque Classic for Guitar",
    "detailedIntro": "约翰·帕赫贝尔《D 大调卡农》（P. 37）以八小节低音和弦循环著称。本版吉他独奏共 708 个音符、119 处双至四声部和弦，从稀疏分解逐步过渡到较密集的织体，适合练习稳定拍速与声部推进。",
    "practiceTips": [
      "先单独记熟八小节固定低音顺序（D-A-B-F#-G-D-G-A），便于理解全曲结构。",
      "随着织体由稀到密，拨弦位置可逐步从指板侧移向音孔中心。",
      "全程保持 4/4 拍稳定匀速，不要因音符变密而无意抢拍。"
    ]
  },
  {
    "id": "gbg-bach-minuet-g",
    "slug": "minuet-in-g-guitar",
    "instrument": "guitar",
    "titleZh": "G 大调小步舞曲（BWV Anh. 114）",
    "titleEn": "Minuet in G Major, BWV Anh. 114",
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
    "description": "《G 大调小步舞曲》（BWV Anh. 114），3/4 拍，来自 CC0 开源谱库的清晰双声部版本。",
    "techniqueFocus": [
      "巴洛克双声部",
      "G 大调指型",
      "三拍子舞步"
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
        "G 大调小步舞曲",
        "Minuet in G Major"
      ],
      "officialZh": "G 大调小步舞曲（BWV Anh. 114）",
      "officialEn": "Minuet in G Major, BWV Anh. 114",
      "original": "Menuet in G-Dur, BWV Anh. 114",
      "originalLang": "English",
      "catalogOpus": "BWV Anh. 114"
    },
    "year": "1725",
    "eraOrStyle": "巴洛克小品独奏吉他 · Baroque Solo Guitar",
    "detailedIntro": "这首《G 大调小步舞曲》载于《巴赫安娜·玛格达莱娜笔记本》，现代考证实际作者为克里斯蒂安·佩措尔德。本版源自 GCraftsman/pd-score-corpus（CC0）开源谱库，共 196 个音符、52 处双声部对位。",
    "practiceTips": [
      "分别单练高音旋律与低音线条，再合奏时保持两声部同样清晰。",
      "保留巴洛克小步舞曲轻快端庄的拍感，二、三拍避免过重。",
      "注意升 F 导音的准确品位，保持音阶线条干净。"
    ]
  },
  {
    "id": "gbg-bach-minuet-em",
    "slug": "minuet-in-e-minor-guitar",
    "instrument": "guitar",
    "titleZh": "e 小调小步舞曲（BWV Anh. 115）",
    "titleEn": "Minuet in E Minor, BWV Anh. 115",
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
    "description": "《e 小调小步舞曲》（BWV Anh. 115），3/4 拍，来自 CC0 开源谱库的 67 处双声部编配。",
    "techniqueFocus": [
      "e 小调双声部",
      "左手保留指",
      "强弱层次"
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
        "巴赫小步舞曲",
        "Minuet in E Minor"
      ],
      "officialZh": "e 小调小步舞曲（BWV Anh. 115）",
      "officialEn": "Minuet in E Minor, BWV Anh. 115",
      "original": "Menuet in g-Moll, BWV Anh. 115",
      "originalLang": "English",
      "catalogOpus": "BWV Anh. 115 / arr. Em"
    },
    "year": "1725",
    "eraOrStyle": "巴洛克小品独奏吉他 · Baroque Solo Guitar",
    "detailedIntro": "这版源自 GCraftsman/pd-score-corpus（CC0）开源谱库的《e 小调小步舞曲》采用 3/4 拍，共 268 个音符、67 处双音。全曲利用吉他 e 小调开放弦共鸣，呈现清晰的巴洛克对位线条。",
    "practiceTips": [
      "留意高音与低音的反向进行，突出两声部的独立方向。",
      "借助开放 E、B 弦维持换把过渡，避免句间出现空白断痕。",
      "整体力度保持克制平稳，不要刻意夸张强弱。"
    ]
  },
  {
    "id": "gbg-beethoven-russian-folk",
    "slug": "beethoven-russian-folk-song-guitar",
    "instrument": "guitar",
    "titleZh": "俄罗斯民歌（Op. 107 No. 3）",
    "titleEn": "Russian Folk Song, Op. 107 No. 3",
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
    "description": "贝多芬《俄罗斯民歌》Op. 107 No. 3，G 大调 2/4 拍，含 48 处双至三声部和弦。",
    "techniqueFocus": [
      "民间舞步律动",
      "清晰双音",
      "开放和弦"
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
        "贝多芬俄罗斯民歌",
        "Beethoven Russian Folk Song"
      ],
      "officialZh": "俄罗斯民歌（Op. 107 No. 3）",
      "officialEn": "Russian Folk Song, Op. 107 No. 3",
      "original": "Russian Folk Song, Op. 107 No. 3",
      "originalLang": "English",
      "catalogOpus": "Op. 107 No. 3"
    },
    "year": "1818",
    "eraOrStyle": "古典小品独奏吉他 · Classical Solo Guitar",
    "detailedIntro": "本作改编自贝多芬民族曲集 Op. 107 第 3 首，源自 GCraftsman/pd-score-corpus（CC0）开源谱库。全曲采用 G 大调 2/4 拍小快板，共 137 个音符、48 处双音与三声部和弦，短小易上手。",
    "practiceTips": [
      "每小节第一拍稳健有力，第二拍轻巧带过。",
      "重复段落可尝试略微加大强弱对比，增加层次感。",
      "左手指尖干脆抬落，让短句保持颗粒清晰。"
    ]
  },
  {
    "id": "gbg-brahms-lullaby",
    "slug": "brahms-lullaby-guitar",
    "instrument": "guitar",
    "titleZh": "勃拉姆斯摇篮曲（Op. 49 No. 4）",
    "titleEn": "Lullaby (Wiegenlied), Op. 49 No. 4",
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
    "description": "勃拉姆斯《摇篮曲》Op. 49 No. 4，G 大调 3/4 拍独奏版，含 103 音符与 16 处和弦。",
    "techniqueFocus": [
      "柔和三拍子",
      "轻柔触弦",
      "简洁和声伴奏"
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
        "勃拉姆斯摇篮曲",
        "Brahms Lullaby"
      ],
      "officialZh": "摇篮曲 Op. 49 No. 4",
      "officialEn": "Lullaby (Wiegenlied), Op. 49 No. 4",
      "original": "Wiegenlied, Op. 49 No. 4",
      "originalLang": "English",
      "catalogOpus": "Op. 49 No. 4"
    },
    "year": "1868",
    "eraOrStyle": "浪漫派抒情小品 · Romantic Lullaby Guitar",
    "detailedIntro": "约翰内斯·勃拉姆斯《摇篮曲》（Wiegenlied, Op. 49 No. 4）作于 1868 年。本版吉他独奏移至 G 大调 3/4 拍，共 103 个音符、16 处双音与三声部和弦，适合练习轻柔弱音控制与放松触弦。",
    "practiceTips": [
      "将右手略微移向指板尾端拨奏，使音色柔和不刺耳。",
      "留意每小节第二拍略带推动的摇摆律动，保持节奏自然。",
      "结尾处放慢收轻，让末音自然衰减结束。"
    ]
  },
  {
    "id": "gbg-brahms-waltz-op39-15",
    "slug": "brahms-waltz-op39-no15-guitar",
    "instrument": "guitar",
    "titleZh": "勃拉姆斯圆舞曲 Op. 39 No. 15",
    "titleEn": "Waltz in G Major, Op. 39 No. 15",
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
    "description": "勃拉姆斯圆舞曲 Op. 39 No. 15，G 大调 3/4 拍吉他独奏版，含 49 处二至四声部和弦。",
    "techniqueFocus": [
      "圆舞曲弹性",
      "四声部平衡",
      "双音旋律突出"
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
        "Brahms Waltz Op. 39 No. 15"
      ],
      "officialZh": "圆舞曲 Op. 39 No. 15",
      "officialEn": "Waltz in G Major, Op. 39 No. 15",
      "original": "Walzer, Op. 39 No. 15",
      "originalLang": "English",
      "catalogOpus": "Op. 39 No. 15"
    },
    "year": "1865",
    "eraOrStyle": "浪漫派圆舞曲改编 · Romantic Waltz for Guitar",
    "detailedIntro": "本作源自勃拉姆斯钢琴曲集 Op. 39 第 15 首（原为降 A 大调）。本版独奏吉他移调至共鸣顺手的 G 大调 3/4 拍，共 219 个音符、49 处和弦落点，最高四声部，保留了饱满的双音与和声织体。",
    "practiceTips": [
      "每四小节高点处可做小幅呼吸放松，避免全程死板卡拍。",
      "四声部和弦拨弦前轻贴定位，重点突出顶层主旋律线条。",
      "注意保持中段和声转换时的低音时值完整。"
    ]
  },
  {
    "id": "gbg-la-malaguena",
    "slug": "la-malaguena-guitar",
    "instrument": "guitar",
    "titleZh": "马拉加舞曲（La Malagueña）",
    "titleEn": "La Malagueña",
    "composer": "西班牙传统民谣 Traditional Spanish",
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
    "description": "西班牙传统名曲《马拉加舞曲》，E 大调 3/4 拍，含 999 音符与 182 处和弦（最高六弦）。",
    "techniqueFocus": [
      "六弦满弦和弦",
      "安达卢西亚进行",
      "强弱对比"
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
        "La Malagueña"
      ],
      "officialZh": "马拉加舞曲",
      "officialEn": "La Malagueña",
      "original": "La Malagueña",
      "originalLang": "English",
      "catalogOpus": "Traditional"
    },
    "year": "19th c.",
    "eraOrStyle": "西班牙弗拉门戈传统风 · Traditional Spanish Flamenco Style",
    "detailedIntro": "《马拉加舞曲》（La Malagueña）是源自西班牙南部安达卢西亚的传统吉他名曲。本版采用 E 大调与弗里吉亚调式色彩，3/4 拍，共 999 个音符、182 处和弦落点，最高达到六弦满把位强奏。",
    "practiceTips": [
      "熟悉经典安达卢西亚下行和声（Am–G–F–E）的推进顺序。",
      "强奏段落可靠近琴桥拨弦增强亮度，柔和段落回到音孔中心。",
      "六弦满把位和弦保持手腕放松，用拇指扫拨或齐拨避免僵硬砸弦。"
    ]
  },
  {
    "id": "gbg-beautiful-dreamer",
    "slug": "beautiful-dreamer-guitar",
    "instrument": "guitar",
    "titleZh": "美丽的梦神",
    "titleEn": "Beautiful Dreamer",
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
    "description": "史蒂芬·福斯特《美丽的梦神》，A 大调 3/4 拍，全部 74 处和弦均为三至六声部。",
    "techniqueFocus": [
      "多声部满弦",
      "五六弦和弦",
      "三拍子歌唱"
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
        "Beautiful Dreamer"
      ],
      "officialZh": "美丽的梦神",
      "officialEn": "Beautiful Dreamer",
      "original": "Beautiful Dreamer",
      "originalLang": "English",
      "catalogOpus": "1864 Serenade"
    },
    "year": "1864",
    "eraOrStyle": "美国十九世纪经典歌谣指弹 · Classic American Song Fingerstyle",
    "detailedIntro": "史蒂芬·福斯特创作于 1864 年的《美丽的梦神》（Beautiful Dreamer）是经典美国歌谣。本版 A 大调 3/4 拍吉他独奏编配共 428 个音符、74 处和弦落点，全部为三至六声部，音响十分饱满。",
    "practiceTips": [
      "密集的四至六声部和弦可用轻巧滚奏或贴弦齐拨弹出，避免僵硬。",
      "始终让顶层高音旋律清晰浮出，不要被厚重伴奏遮盖。",
      "保持 3/4 拍舒缓平稳的节奏，注意句间换气。"
    ]
  },
  {
    "id": "gbg-happy-birthday",
    "slug": "happy-birthday-guitar",
    "instrument": "guitar",
    "titleZh": "生日快乐歌",
    "titleEn": "Happy Birthday to You",
    "composer": "传统民谣 Traditional",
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
    "description": "《生日快乐歌》C 大调 3/4 拍指弹改编（Ulli Bögershausen），含 21 处三至四声部和弦。",
    "techniqueFocus": [
      "指弹和弦",
      "三拍子律动",
      "高音旋律突出"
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
        "Happy Birthday to You"
      ],
      "officialZh": "生日快乐歌",
      "officialEn": "Happy Birthday to You",
      "original": "Happy Birthday to You",
      "originalLang": "English",
      "catalogOpus": "Traditional"
    },
    "year": "1893",
    "eraOrStyle": "经典聚会指弹独奏 · Fingerstyle Party Standard",
    "detailedIntro": "《生日快乐歌》本版为吉他指弹家 Ulli Bögershausen 的独奏改编（来源 maximoskp/classical_guitar_midi）。全曲采用 C 大调 3/4 拍，共 93 个音符、21 处三至四声部和弦，篇幅精简且和声完整。",
    "practiceTips": [
      "注意句首弱起拍的进入时机，将重心自然落到下一小节第一拍。",
      "四声部和弦尽量轻盈齐拨，避免伴奏音盖过高音主旋律。",
      "结尾延长音可保留充分余振，或用轻柔上滑音自然收尾。"
    ]
  },
  {
    "id": "gbg-the-first-noel",
    "slug": "the-first-noel-guitar",
    "instrument": "guitar",
    "titleZh": "第一首圣诞歌",
    "titleEn": "The First Noel",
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
    "description": "英国传统颂歌《第一首圣诞歌》，G 大调 3/4 拍，含 736 音符与 161 处和弦（最高六弦）。",
    "techniqueFocus": [
      "颂歌多音和弦",
      "六弦共鸣",
      "3/4 拍层次"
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
        "The First Noel"
      ],
      "officialZh": "第一首圣诞歌",
      "officialEn": "The First Noel",
      "original": "The First Noel",
      "originalLang": "English",
      "catalogOpus": "Traditional"
    },
    "year": "17th c.",
    "eraOrStyle": "传统圣诞颂歌指弹 · Traditional Carol Fingerstyle",
    "detailedIntro": "《第一首圣诞歌》源于 17 世纪英格兰康沃尔传统颂歌。本版 G 大调 3/4 拍独奏编配共 736 个音符、161 处和弦落点，最高包含完整六弦和弦，适合练习饱满的合唱式和弦推进。",
    "practiceTips": [
      "副歌“Noel”段落适当打开音量并移向音孔中心，突出旋律层次。",
      "五、六弦终止和弦放松掌心齐拨，确保各弦音量均衡。",
      "留意跨越小节线的长乐句连贯性，不要逐拍切断。"
    ]
  },
  {
    "id": "gbg-we-wish-you",
    "slug": "we-wish-you-a-merry-christmas-guitar",
    "instrument": "guitar",
    "titleZh": "祝你圣诞快乐",
    "titleEn": "We Wish You a Merry Christmas",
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
    "description": "传统圣诞颂歌《祝你圣诞快乐》，D 大调 3/4 拍，含 748 音符与 202 处多音和弦。",
    "techniqueFocus": [
      "四声部切换",
      "3/4 拍推进",
      "D 大调共鸣"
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
        "We Wish You a Merry Christmas"
      ],
      "officialZh": "祝你圣诞快乐",
      "officialEn": "We Wish You a Merry Christmas",
      "original": "We Wish You a Merry Christmas",
      "originalLang": "English",
      "catalogOpus": "Traditional"
    },
    "year": "16th c.",
    "eraOrStyle": "传统圣诞颂歌指弹 · Traditional Carol Fingerstyle",
    "detailedIntro": "《祝你圣诞快乐》是源自 16 世纪英格兰的传统颂歌。本版 D 大调 3/4 拍独奏编配共 748 个音符、202 处和弦落点，最高达四声部，节奏明快，适合巩固较密集的多声部快速切换。",
    "practiceTips": [
      "第一拍保持清楚的拍点重心，二、三拍和弦轻巧短促带过。",
      "密集四声部转换处提前确定共同保留指，避免节奏卡顿。",
      "重复段落可切换指板侧与琴桥侧拨弦位置，区分音色层次。"
    ]
  },
  {
    "id": "gbg-deck-the-halls",
    "slug": "deck-the-halls-guitar",
    "instrument": "guitar",
    "titleZh": "装饰大厅",
    "titleEn": "Deck the Halls",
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
    "description": "威尔士传统颂歌《装饰大厅》，G 大调 2/4 拍快板，含 636 音符与 146 处多音和弦。",
    "techniqueFocus": [
      "轻快 2/4 拍",
      "双至四声部",
      "G 大调跑动"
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
        "Deck the Halls"
      ],
      "officialZh": "装饰大厅",
      "officialEn": "Deck the Halls",
      "original": "Deck the Halls",
      "originalLang": "English",
      "catalogOpus": "Traditional"
    },
    "year": "16th c.",
    "eraOrStyle": "传统威尔士民谣颂歌 · Traditional Welsh Carol Guitar",
    "detailedIntro": "《装饰大厅》源自 16 世纪威尔士传统旋律，以“Fa-la-la”重复乐句闻名。本版 G 大调 2/4 拍独奏编配共 636 个音符、146 处双至四声部和弦，适合练习明快的八分音符与和弦切换。",
    "practiceTips": [
      "突出“Fa-la-la”段落八分音符的清晰颗粒，避免粘连含糊。",
      "右手食中指交替干脆利落，低音伴奏轻巧托住拍点。",
      "分段慢练中段换把位置，确认顺畅后再提至快板速度。"
    ]
  },
  {
    "id": "gbg-god-rest-ye",
    "slug": "god-rest-ye-merry-gentlemen-guitar",
    "instrument": "guitar",
    "titleZh": "上帝赐福予诸位绅士",
    "titleEn": "God Rest Ye Merry, Gentlemen",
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
    "description": "英国传统颂歌《上帝赐福予诸位绅士》，a 小调 4/4 拍，含 133 处和弦，最高六弦。",
    "techniqueFocus": [
      "a 小调律动",
      "六弦满弦和弦",
      "四拍子推进"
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
        "God Rest Ye Merry, Gentlemen"
      ],
      "officialZh": "上帝赐福予诸位绅士",
      "officialEn": "God Rest Ye Merry, Gentlemen",
      "original": "God Rest Ye Merry, Gentlemen",
      "originalLang": "English",
      "catalogOpus": "Traditional"
    },
    "year": "16th c.",
    "eraOrStyle": "传统英国小调颂歌 · Traditional English Minor Carol",
    "detailedIntro": "这首 16 世纪英国小调传统颂歌采用稳健的叙事性节奏。本版吉他独奏编配为 a 小调 4/4 拍中速快板，共 423 个音符、133 处和弦落点，最高包含完整六弦和弦。",
    "practiceTips": [
      "主歌保持平稳的行进拍速，进入副歌段落后适当展开音量。",
      "五、六弦满把位和弦发力均衡，防止低音用力过重打品。",
      "留意自然小调七级音的品位，保持小调色彩准确。"
    ]
  },
  {
    "id": "gbg-o-holy-night",
    "slug": "o-holy-night-guitar",
    "instrument": "guitar",
    "titleZh": "圣善夜",
    "titleEn": "O Holy Night",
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
    "description": "阿道夫·亚当《圣善夜》，A 大调 2/4 拍慢板，含 392 音符与 56 处双至四声部和弦。",
    "techniqueFocus": [
      "长线条起伏",
      "高把位延音",
      "分解伴奏控制"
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
        "O Holy Night"
      ],
      "officialZh": "圣善夜",
      "officialEn": "O Holy Night",
      "original": "Cantique de Noël (O Holy Night)",
      "originalLang": "English",
      "catalogOpus": "Cantique de Noël"
    },
    "year": "1847",
    "eraOrStyle": "浪漫派抒情圣咏 · Romantic Sacred Song Guitar",
    "detailedIntro": "阿道夫·亚当创作于 1847 年的《圣善夜》（Cantique de Noël）是经典法国圣诞歌曲。本版 A 大调 2/4 拍独奏吉他编配共 392 个音符、56 处双至四声部和弦，音域跨度较宽，高音到达 E5。",
    "practiceTips": [
      "主歌部分适当压低伴奏音量，副歌高潮再逐步推进到高把位 E5。",
      "保持慢速分解伴奏连贯不断，避免在换和弦处停顿。",
      "高音长音处可轻施微幅揉弦，让音色延续自然。"
    ]
  },
  {
    "id": "gbg-when-the-saints",
    "slug": "when-the-saints-go-marching-in-guitar",
    "instrument": "guitar",
    "titleZh": "圣徒进行曲",
    "titleEn": "When the Saints Go Marching In",
    "composer": "传统民谣 Traditional",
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
    "description": "传统民谣《圣徒进行曲》，G 大调 4/4 拍快板，含 412 音符与 105 处和弦（最高五声部）。",
    "techniqueFocus": [
      "交替低音律动",
      "多音和弦切分",
      "摇摆节奏感"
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
        "When the Saints Go Marching In"
      ],
      "officialZh": "圣徒进行曲",
      "officialEn": "When the Saints Go Marching In",
      "original": "When the Saints Go Marching In",
      "originalLang": "English",
      "catalogOpus": "Traditional"
    },
    "year": "1896",
    "eraOrStyle": "传统美国福音爵士指弹 · Traditional Gospel Fingerstyle",
    "detailedIntro": "《圣徒进行曲》源自 19 世纪末新奥尔良铜管游行与福音传统。本版 G 大调 4/4 拍独奏编配共 412 个音符、105 处和弦落点，最高五声部，适合练习明朗的行进低音与切分节奏。",
    "practiceTips": [
      "保持稳健的行进感，弱拍和弦带出轻微切分弹性。",
      "右手拇指踩稳低音拍点，中高音手指清脆弹出主旋律。",
      "五声部强音和弦后注意干净止音，突出节奏感。"
    ]
  },
  {
    "id": "gbg-joy-to-the-world",
    "slug": "joy-to-the-world-guitar",
    "instrument": "guitar",
    "titleZh": "普世欢腾",
    "titleEn": "Joy to the World",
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
    "description": "亨德尔《普世欢腾》，A 大调 2/4 拍，以大调下行音阶开篇，含 117 处多音和弦。",
    "techniqueFocus": [
      "下行音阶齐奏",
      "多音和弦衔接",
      "A 大调共鸣"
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
        "Joy to the World"
      ],
      "officialZh": "普世欢腾",
      "officialEn": "Joy to the World",
      "original": "Joy to the World",
      "originalLang": "English",
      "catalogOpus": "Traditional / Handel"
    },
    "year": "1719",
    "eraOrStyle": "巴洛克传统节日名曲 · Festive Baroque Carol Guitar",
    "detailedIntro": "《普世欢腾》以完整的大调下行音阶开头，曲调与亨德尔相关并广为流传。本版 A 大调 2/4 拍独奏编配共 508 个音符、117 处双至四声部和弦，适合练习音阶均匀度与齐奏和弦。",
    "practiceTips": [
      "开头下行音阶控制好音符间距和音量递进，保持清晰整齐。",
      "保持 2/4 拍稳健欢快的行进速度，低音根音清晰支撑。",
      "四声部和弦拨弦前放松掌心，各弦同时发声。"
    ]
  },
  {
    "id": "gbg-bonaparte-rhine",
    "slug": "bonaparte-crossing-the-rhine-guitar",
    "instrument": "guitar",
    "titleZh": "波拿巴渡莱茵河",
    "titleEn": "Bonaparte Crossing the Rhine",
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
    "description": "爱尔兰传统进行曲《波拿巴渡莱茵河》，a 小调 2/4 拍，含 35 处三至五声部为主和弦。",
    "techniqueFocus": [
      "凯尔特进行曲",
      "五声部开放和弦",
      "2/4 拍律动"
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
        "Bonaparte Crossing the Rhine"
      ],
      "officialZh": "波拿巴渡莱茵河",
      "officialEn": "Bonaparte Crossing the Rhine",
      "original": "Bonaparte Crossing the Rhine",
      "originalLang": "English",
      "catalogOpus": "Traditional Irish March"
    },
    "year": "19th c.",
    "eraOrStyle": "爱尔兰传统凯尔特指弹 · Traditional Celtic Fingerstyle",
    "detailedIntro": "《波拿巴渡莱茵河》是流传于 19 世纪的爱尔兰传统进行曲。本版独奏吉他编配采用 a 小调 2/4 拍，共 254 个音符、35 处和弦落点，最高达五声部，以饱满开放和弦衬托清晰的主旋律。",
    "practiceTips": [
      "突出每小节第一拍干净的踏步重音，保持行进节奏稳定。",
      "五声部和弦可适当靠前拨弦，增强低中音厚度。",
      "反复段落可移向指板侧柔声弹奏，形成强弱对比。"
    ]
  }
];
