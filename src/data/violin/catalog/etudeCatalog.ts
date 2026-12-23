import type { ViolinSongCatalogEntry } from '../../../types/violin';

/**
 * Authentic public-domain Violin Etude & Caprice catalog (60 complete works).
 *
 * Sources:
 * - MutopiaProject/MutopiaProject (Paganini Op. 1 Caprices & 1684 Playford Division Violin)
 * - nctamer/violin-etudes (Paganini 24 Caprices Op. 1 complete polyphonic symbolic scores)
 * - presto.fuzzylogic.co.za/etudes (Philipp Buettgenbach & Fuzzy Logic CC0/CC-BY-SA MusicXML 4.0:
 *   Wohlfahrt Op. 45, Kayser Op. 20, Sitt Op. 32 Books 1-3, Mazas Op. 36 Books 1-3, Schradieck Book 1)
 * - rajeshprasanth/Violin-Etudes (Charles Dancla Op. 84 Melodic Etudes from IMSLP #585323)
 * - lemonzi/caprice-studio (Urtext transcriptions: Kreutzer 42 Etudes G. Schirmer 1894,
 *   Jakob Dont Op. 37 G. Schirmer 1902, Enrico Polo 30 Double-Stop Studies Ricordi 1922)
 */
export const VIOLIN_ETUDE_CATALOG: ViolinSongCatalogEntry[] = [
  {
    "id": "vet-paganini-op1-01",
    "slug": "paganini-caprice-1-in-e-major-op-1-no-1",
    "instrument": "violin",
    "titleZh": "E 大调第 1 号随想曲「琶音」Op. 1 No. 1",
    "titleEn": "Caprice No. 1 in E Major, Op. 1 No. 1 (\"The Arpeggio\")",
    "composer": "尼科罗·帕格尼尼 Niccolò Paganini",
    "category": "etude",
    "difficulty": 10,
    "difficultyLabel": "10 级",
    "bpm": 88,
    "tempoMarking": "Andante (Quasi allegro)",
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
    "pickupBeats": 0,
    "totalBeats": 153,
    "noteCount": 1242,
    "description": "帕格尼尼《24 首随想曲》第 1 首，E 大调 2/4 拍，以四弦抛弓琶音与三度双音下行著称。",
    "techniqueFocus": [
      "四弦自然抛弓",
      "四弦和弦手型",
      "高把位三度双音"
    ],
    "accentColor": "#e11d48",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vet-paganini-op1-01.json",
    "maxPolyphony": 3,
    "chordCount": 134,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 95,
    "names": {
      "popular": [
        "帕格尼尼第一随想曲",
        "The Arpeggio Caprice"
      ],
      "officialZh": "E 大调第 1 号随想曲，作品 1 之 1",
      "officialEn": "Caprice No. 1 in E Major, Op. 1 No. 1",
      "original": "Capriccio n. 1 in mi maggiore, Op. 1",
      "originalLang": "Italian",
      "catalogOpus": "Op. 1 No. 1, MS 25"
    },
    "year": "ca. 1805 / pub. 1820",
    "eraOrStyle": "浪漫派无伴奏炫技随想曲 · Virtuoso Caprice",
    "detailedIntro": "帕格尼尼《24 首无伴奏小提琴随想曲》（Op. 1）开篇曲目，1820 年由米兰里科尔迪出版。本谱取自 MutopiaProject，E 大调 2/4 拍、共 1,242 个音符、含 134 处双音与多音和弦，主体为横跨四根琴弦的三十二分音符抛弓琶音，中段穿插高把位三度双音与转调。",
    "practiceTips": [
      "先取消抛弓，用平稳分弓逐组拉准四弦和弦，确认左手四指同时落位且不碰哑邻弦。",
      "抛弓练习选在中上弓弹性较好的位置，依靠右臂顺滑引导过弦弧线，避免手腕死压弓杆。",
      "三度双音下行时以低音声部手指为把位参照，保持 E 大调高把位半音指距紧凑。"
    ]
  },
  {
    "id": "vet-paganini-op1-02",
    "slug": "paganini-caprice-2-in-b-minor-op-1-no-2",
    "instrument": "violin",
    "titleZh": "b 小调第 2 号随想曲 Op. 1 No. 2",
    "titleEn": "Caprice No. 2 in B Minor, Op. 1 No. 2",
    "composer": "尼科罗·帕格尼尼 Niccolò Paganini",
    "category": "etude",
    "difficulty": 10,
    "difficultyLabel": "10 级",
    "bpm": 108,
    "tempoMarking": "Moderato",
    "timeSignature": {
      "numerator": 6,
      "denominator": 8
    },
    "keySignature": {
      "tonic": "B",
      "mode": "minor",
      "sharps": 2,
      "labelZh": "b 小调 (2♯)",
      "labelEn": "B Minor (2♯)"
    },
    "pickupBeats": 0,
    "totalBeats": 352.5,
    "noteCount": 1450,
    "description": "帕格尼尼 Op. 1 第 2 首，b 小调 6/8 拍，集中训练隔弦大跳、十度伸展与双音半音进行。",
    "techniqueFocus": [
      "隔弦大跳换弦",
      "十度伸展指距",
      "双音半音线条"
    ],
    "accentColor": "#be123c",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vet-paganini-op1-02.json",
    "maxPolyphony": 4,
    "chordCount": 85,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 86,
    "names": {
      "officialZh": "b 小调第 2 号随想曲，作品 1 之 2",
      "officialEn": "Caprice No. 2 in B Minor, Op. 1 No. 2",
      "original": "Capriccio n. 2 in si minore, Op. 1",
      "originalLang": "Italian",
      "catalogOpus": "Op. 1 No. 2, MS 25"
    },
    "year": "ca. 1805 / pub. 1820",
    "eraOrStyle": "浪漫派无伴奏炫技随想曲 · Virtuoso Caprice",
    "detailedIntro": "帕格尼尼《24 首随想曲》第二首，b 小调 6/8 拍。本谱取自 MutopiaProject，共 1,450 个音符、含 85 处双音与多音和弦。乐曲频繁在 G 弦与 A、E 弦之间跨越中间琴弦大跳，并在中段与再现部加入双音半音进行。",
    "practiceTips": [
      "隔弦跳过中间空闲弦时，贴近目标两弦夹角中线做小幅手腕摆动，减少大臂大幅上下起伏。",
      "左手尽量保留低音弦上的支点手指，用四指伸展触及高音弦，减少不必要的整手跳把。",
      "双音半音段落先拆成上下两声部慢练，确认 b 小调导音 A♯ 与属和弦音准准确。"
    ]
  },
  {
    "id": "vet-paganini-op1-03",
    "slug": "paganini-caprice-3-in-e-minor-op-1-no-3",
    "instrument": "violin",
    "titleZh": "e 小调第 3 号随想曲 Op. 1 No. 3",
    "titleEn": "Caprice No. 3 in E Minor, Op. 1 No. 3",
    "composer": "尼科罗·帕格尼尼 Niccolò Paganini",
    "category": "etude",
    "difficulty": 10,
    "difficultyLabel": "10 级",
    "bpm": 108,
    "tempoMarking": "Sostenuto — Presto — Sostenuto",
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
    "pickupBeats": 0,
    "totalBeats": 292,
    "noteCount": 1506,
    "description": "帕格尼尼 Op. 1 第 3 首，e 小调 4/4 拍三部曲式，首尾为八度双音颤音，中段为连弓急板。",
    "techniqueFocus": [
      "高把位八度音准",
      "双音持续颤音",
      "长连弓急板跑动"
    ],
    "accentColor": "#9f1239",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vet-paganini-op1-03.json",
    "maxPolyphony": 3,
    "chordCount": 400,
    "sourceRepo": "nctamer/violin-etudes",
    "popularityScore": 84,
    "names": {
      "officialZh": "e 小调第 3 号随想曲，作品 1 之 3",
      "officialEn": "Caprice No. 3 in E Minor, Op. 1 No. 3",
      "original": "Capriccio n. 3 in mi minore, Op. 1",
      "originalLang": "Italian",
      "catalogOpus": "Op. 1 No. 3, MS 25"
    },
    "year": "ca. 1805 / pub. 1820",
    "eraOrStyle": "浪漫派无伴奏炫技随想曲 · Virtuoso Caprice",
    "detailedIntro": "帕格尼尼《24 首随想曲》第三首，采用慢—快—慢（Sostenuto–Presto–Sostenuto）三部曲式。本谱取自 nctamer/violin-etudes，e 小调 4/4 拍、共 1,506 个音符、含 400 处双音与和弦，首尾为持续八度及双音颤音，中段为跨把连弓急板。",
    "practiceTips": [
      "首尾八度段落以一指作为音高基准，四指随把位升高自然微收指距，避免虎口夹紧琴颈。",
      "中段急板长连弓内含频繁换把换弦，提前分配好弓段，在高音处留足弓速。",
      "双音颤音中保持持音手指稳落指板内侧，颤动指做小幅快速的弹性起落。"
    ]
  },
  {
    "id": "vet-paganini-op1-04",
    "slug": "paganini-caprice-4-in-c-minor-op-1-no-4",
    "instrument": "violin",
    "titleZh": "c 小调第 4 号随想曲 Op. 1 No. 4",
    "titleEn": "Caprice No. 4 in C Minor, Op. 1 No. 4",
    "composer": "尼科罗·帕格尼尼 Niccolò Paganini",
    "category": "etude",
    "difficulty": 10,
    "difficultyLabel": "10 级",
    "bpm": 104,
    "tempoMarking": "Maestoso",
    "timeSignature": {
      "numerator": 4,
      "denominator": 4
    },
    "keySignature": {
      "tonic": "C",
      "mode": "minor",
      "sharps": -3,
      "labelZh": "c 小调 (3♭)",
      "labelEn": "C Minor (3♭)"
    },
    "pickupBeats": 0,
    "totalBeats": 735,
    "noteCount": 3045,
    "description": "帕格尼尼 Op. 1 第 4 首，c 小调 4/4 拍，全曲 3,045 音含 1,111 处双音及三四音和弦。",
    "techniqueFocus": [
      "平行三六度双音",
      "双声部独立对位",
      "三四音和弦滚奏"
    ],
    "accentColor": "#7c3aed",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vet-paganini-op1-04.json",
    "maxPolyphony": 4,
    "chordCount": 1111,
    "sourceRepo": "nctamer/violin-etudes",
    "popularityScore": 88,
    "names": {
      "officialZh": "c 小调第 4 号随想曲，作品 1 之 4",
      "officialEn": "Caprice No. 4 in C Minor, Op. 1 No. 4",
      "original": "Capriccio n. 4 in do minore, Op. 1",
      "originalLang": "Italian",
      "catalogOpus": "Op. 1 No. 4, MS 25"
    },
    "year": "ca. 1805 / pub. 1820",
    "eraOrStyle": "浪漫派无伴奏复调炫技随想曲 · Polyphonic Caprice",
    "detailedIntro": "帕格尼尼《24 首随想曲》中篇幅较长、复调密度极高的一首，标示 Maestoso。本谱取自 nctamer/violin-etudes，c 小调 4/4 拍、共 3,045 个音符，完整保留 1,111 处三度、六度、八度、十度双音及三四音柱式和弦。",
    "practiceTips": [
      "十度双音段落可将左肘适度向右前方微旋，由一指后撤与四指前伸共同分担跨度。",
      "平行三度十六分音阶先放慢用分弓校准双音差音，确认谐振清晰后再恢复连弓。",
      "篇幅较长，注意在乐句呼吸处主动松开左手拇指，在和弦过桥后释放右肩压力。"
    ]
  },
  {
    "id": "vet-paganini-op1-07",
    "slug": "paganini-caprice-7-in-a-minor-op-1-no-7",
    "instrument": "violin",
    "titleZh": "a 小调第 7 号随想曲 Op. 1 No. 7",
    "titleEn": "Caprice No. 7 in A Minor, Op. 1 No. 7",
    "composer": "尼科罗·帕格尼尼 Niccolò Paganini",
    "category": "etude",
    "difficulty": 10,
    "difficultyLabel": "10 级",
    "bpm": 196,
    "tempoMarking": "Posato",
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
    "pickupBeats": 0,
    "totalBeats": 898,
    "noteCount": 2544,
    "description": "帕格尼尼 Op. 1 第 7 首，a 小调 6/8 拍，结合多音和弦、八度双音与连续一弓连顿弓。",
    "techniqueFocus": [
      "八度与和弦连接",
      "上弓连续连顿弓",
      "贴码柔顺滚奏"
    ],
    "accentColor": "#9333ea",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vet-paganini-op1-07.json",
    "maxPolyphony": 4,
    "chordCount": 522,
    "sourceRepo": "nctamer/violin-etudes",
    "popularityScore": 83,
    "names": {
      "officialZh": "a 小调第 7 号随想曲，作品 1 之 7",
      "officialEn": "Caprice No. 7 in A Minor, Op. 1 No. 7",
      "original": "Capriccio n. 7 in la minore, Op. 1",
      "originalLang": "Italian",
      "catalogOpus": "Op. 1 No. 7, MS 25"
    },
    "year": "ca. 1805 / pub. 1820",
    "eraOrStyle": "浪漫派无伴奏炫技随想曲 · Virtuoso Caprice",
    "detailedIntro": "帕格尼尼《24 首随想曲》第七首，标示 Posato。本谱取自 nctamer/violin-etudes，a 小调 6/8 拍、共 2,544 个音符、含 522 处双音及三四音和弦，将慢速歌唱性八度与和弦段落和快速连顿弓走句结合。",
    "practiceTips": [
      "开篇和弦避免硬砸琴弦，在靠近琴码处以柔韧右腕由低向高滚奏，使高音旋律延续。",
      "练习一弓连顿弓时保持食指脉冲式施压，每颗音发声后立即放松，防止弓毛卡弦。",
      "八度旋律大跨度换把时保持克制而连贯的弓速，衔接更平稳。"
    ]
  },
  {
    "id": "vet-paganini-op1-09",
    "slug": "paganini-caprice-9-in-e-major-la-chasse",
    "instrument": "violin",
    "titleZh": "E 大调第 9 号随想曲「狩猎」Op. 1 No. 9",
    "titleEn": "Caprice No. 9 in E Major, Op. 1 No. 9 (\"La Chasse / The Hunt\")",
    "composer": "尼科罗·帕格尼尼 Niccolò Paganini",
    "category": "etude",
    "difficulty": 9,
    "difficultyLabel": "9 级",
    "bpm": 88,
    "tempoMarking": "Allegretto",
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
    "pickupBeats": 0,
    "totalBeats": 223.5,
    "noteCount": 1119,
    "description": "帕格尼尼 Op. 1 第 9 首《狩猎》，E 大调 2/4 拍，用高低弦双音分别模仿长笛与猎号。",
    "techniqueFocus": [
      "高低弦音色切换",
      "三六度双音准度",
      "中段跳弓和弦"
    ],
    "accentColor": "#d97706",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vet-paganini-op1-09.json",
    "maxPolyphony": 4,
    "chordCount": 332,
    "sourceRepo": "nctamer/violin-etudes",
    "popularityScore": 94,
    "names": {
      "popular": [
        "狩猎随想曲",
        "La Chasse",
        "The Hunt"
      ],
      "officialZh": "E 大调第 9 号随想曲「狩猎」，作品 1 之 9",
      "officialEn": "Caprice No. 9 in E Major, Op. 1 No. 9 (\"The Hunt\")",
      "original": "Capriccio n. 9 in mi maggiore (\"La caccia\"), Op. 1",
      "originalLang": "Italian",
      "catalogOpus": "Op. 1 No. 9, MS 25"
    },
    "year": "ca. 1805 / pub. 1820",
    "eraOrStyle": "浪漫派标题炫技随想曲 · Programmatic Caprice",
    "detailedIntro": "帕格尼尼《24 首随想曲》第九首《狩猎》（La Chasse），舒曼曾将其改编为钢琴练习曲。本谱取自 nctamer/violin-etudes，E 大调 2/4 拍、共 1,119 个音符、含 332 处双音与和弦，A/E 弦模仿长笛、G/D 弦模仿圆号。",
    "practiceTips": [
      "演奏 A/E 弦长笛段落时把触弦点移近指板，用轻快弓速获得通透柔和的音色。",
      "切换至 G/D 弦猎号双音时把琴弓拉近琴码，增加起弓清晰度以拉开音色对比。",
      "中段小调快速跳弓与和弦保持在中弓弹性点，使双音同时清脆发声。"
    ]
  },
  {
    "id": "vet-paganini-op1-11",
    "slug": "paganini-caprice-11-in-c-major-op-1-no-11",
    "instrument": "violin",
    "titleZh": "C 大调第 11 号随想曲 Op. 1 No. 11",
    "titleEn": "Caprice No. 11 in C Major, Op. 1 No. 11",
    "composer": "尼科罗·帕格尼尼 Niccolò Paganini",
    "category": "etude",
    "difficulty": 10,
    "difficultyLabel": "10 级",
    "bpm": 76,
    "tempoMarking": "Andante — Presto — Tempo I",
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
    "pickupBeats": 0,
    "totalBeats": 252,
    "noteCount": 1121,
    "description": "帕格尼尼 Op. 1 第 11 首，C 大调 2/4 拍序奏与尾声夹裹快板中段，含 109 处复调和弦。",
    "techniqueFocus": [
      "四弦和弦连贯性",
      "附点快板跳弓",
      "六连音过弦切换"
    ],
    "accentColor": "#2563eb",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vet-paganini-op1-11.json",
    "maxPolyphony": 4,
    "chordCount": 109,
    "sourceRepo": "nctamer/violin-etudes",
    "popularityScore": 82,
    "names": {
      "officialZh": "C 大调第 11 号随想曲，作品 1 之 11",
      "officialEn": "Caprice No. 11 in C Major, Op. 1 No. 11",
      "original": "Capriccio n. 11 in do maggiore, Op. 1",
      "originalLang": "Italian",
      "catalogOpus": "Op. 1 No. 11, MS 25"
    },
    "year": "ca. 1805 / pub. 1820",
    "eraOrStyle": "浪漫派无伴奏复调炫技随想曲 · Polyphonic Caprice",
    "detailedIntro": "帕格尼尼《24 首随想曲》第十一首，采用 Andante–Presto–Tempo I 结构。本谱取自 nctamer/violin-etudes，C 大调 2/4 拍、共 1,121 个音符、含 109 处三四音和弦与双音，首尾为缓慢多声部段落，中段为附点跳弓与六连音快板。",
    "practiceTips": [
      "慢板段的三四音和弦用柔和长弓连贯过渡，突出最高声部的旋律线条。",
      "中段 Presto 的附点节奏保持紧凑，利用手腕弹性让短音干净接向下一拍。",
      "再现 Tempo I 时及时放慢弓速并放松右臂，恢复稳定的多声部音响。"
    ]
  },
  {
    "id": "vet-paganini-op1-13",
    "slug": "paganini-caprice-13-in-b-flat-major-devils-laughter",
    "instrument": "violin",
    "titleZh": "降 B 大调第 13 号随想曲「魔鬼的笑声」Op. 1 No. 13",
    "titleEn": "Caprice No. 13 in B-flat Major, Op. 1 No. 13 (\"The Devil's Laughter\")",
    "composer": "尼科罗·帕格尼尼 Niccolò Paganini",
    "category": "etude",
    "difficulty": 10,
    "difficultyLabel": "10 级",
    "bpm": 112,
    "tempoMarking": "Allegro",
    "timeSignature": {
      "numerator": 6,
      "denominator": 8
    },
    "keySignature": {
      "tonic": "Bb",
      "mode": "major",
      "sharps": -2,
      "labelZh": "降 B 大调 (2♭)",
      "labelEn": "B♭ Major (2♭)"
    },
    "pickupBeats": 0,
    "totalBeats": 264.0833,
    "noteCount": 1050,
    "description": "帕格尼尼 Op. 1 第 13 首《魔鬼的笑声》，降 B 大调 6/8 拍，含 272 处半音双音与八度。",
    "techniqueFocus": [
      "半音下行三度",
      "高把位双音八度",
      "小调中段分跳弓"
    ],
    "accentColor": "#dc2626",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vet-paganini-op1-13.json",
    "maxPolyphony": 3,
    "chordCount": 272,
    "sourceRepo": "nctamer/violin-etudes",
    "popularityScore": 93,
    "names": {
      "popular": [
        "魔鬼的笑声",
        "Devil's Laughter",
        "Il riso del diavolo"
      ],
      "officialZh": "降 B 大调第 13 号随想曲「魔鬼的笑声」，作品 1 之 13",
      "officialEn": "Caprice No. 13 in B-flat Major, Op. 1 No. 13 (\"The Devil's Laughter\")",
      "original": "Capriccio n. 13 in si bemolle maggiore, Op. 1",
      "originalLang": "Italian",
      "catalogOpus": "Op. 1 No. 13, MS 25"
    },
    "year": "ca. 1805 / pub. 1820",
    "eraOrStyle": "浪漫派标题炫技随想曲 · Programmatic Caprice",
    "detailedIntro": "帕格尼尼《24 首随想曲》第十三首，因连弓半音下行平行三度双音而得名《魔鬼的笑声》（The Devil's Laughter）。本谱取自 nctamer/violin-etudes，降 B 大调 6/8 拍、共 1,050 个音符、含 272 处双音与和弦，中段转入 g 小调十六分跑动。",
    "practiceTips": [
      "半音下行三度双音不要死压指板拖出浑浊滑音，在指尖微抬瞬间同步整手下移半音。",
      "降 B 大调与 g 小调可借助少量的空弦参照，先固定低音声部核准纯五度与大三度音准。",
      "中段十六分音符跑动收窄右手腕换弦幅度，确保音粒均匀不抢拍。"
    ]
  },
  {
    "id": "vet-paganini-op1-14",
    "slug": "paganini-caprice-14-in-e-flat-major-op-1-no-14",
    "instrument": "violin",
    "titleZh": "降 E 大调第 14 号随想曲 Op. 1 No. 14",
    "titleEn": "Caprice No. 14 in E-flat Major, Op. 1 No. 14",
    "composer": "尼科罗·帕格尼尼 Niccolò Paganini",
    "category": "etude",
    "difficulty": 9,
    "difficultyLabel": "9 级",
    "bpm": 100,
    "tempoMarking": "Moderato",
    "timeSignature": {
      "numerator": 4,
      "denominator": 4
    },
    "keySignature": {
      "tonic": "Eb",
      "mode": "major",
      "sharps": -3,
      "labelZh": "降 E 大调 (3♭)",
      "labelEn": "E♭ Major (3♭)"
    },
    "pickupBeats": 0,
    "totalBeats": 183,
    "noteCount": 944,
    "description": "帕格尼尼 Op. 1 第 14 首，降 E 大调 4/4 拍进行曲，944 音中含 280 处三四音柱式和弦。",
    "techniqueFocus": [
      "三四音柱式和弦",
      "降号调和弦指型",
      "弓根重音与回落"
    ],
    "accentColor": "#b45309",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vet-paganini-op1-14.json",
    "maxPolyphony": 4,
    "chordCount": 280,
    "sourceRepo": "nctamer/violin-etudes",
    "popularityScore": 85,
    "names": {
      "popular": [
        "军号随想曲",
        "Military Fanfare Caprice"
      ],
      "officialZh": "降 E 大调第 14 号随想曲，作品 1 之 14",
      "officialEn": "Caprice No. 14 in E-flat Major, Op. 1 No. 14",
      "original": "Capriccio n. 14 in mi bemolle maggiore, Op. 1",
      "originalLang": "Italian",
      "catalogOpus": "Op. 1 No. 14, MS 25"
    },
    "year": "ca. 1805 / pub. 1820",
    "eraOrStyle": "浪漫派多音和弦随想曲 · Chordal Caprice",
    "detailedIntro": "帕格尼尼《24 首随想曲》第十四首，标示 Moderato。本谱取自 nctamer/violin-etudes，降 E 大调 4/4 拍、共 944 个音符、含 280 处多音和弦。由于三个降号很少能借用空弦，绝大部分三四音和弦需由左手四指在四根弦上独立按奏。",
    "practiceTips": [
      "演奏连续三四音和弦时不要垂直硬砸琴弦，改用横向充沛弓速带动由低弦到高弦的平滑弧线。",
      "降 E 大调和弦常需横按纯五度或四指并列，在弓毛触弦前提前半拍摆好左手手型。",
      "连续下弓和弦之间利用提弓回落的圆弧惯性，避免右肩和手肘僵硬。"
    ]
  },
  {
    "id": "vet-paganini-op1-15",
    "slug": "paganini-caprice-15-in-e-minor-op-1-no-15",
    "instrument": "violin",
    "titleZh": "e 小调第 15 号随想曲 Op. 1 No. 15",
    "titleEn": "Caprice No. 15 in E Minor, Op. 1 No. 15",
    "composer": "尼科罗·帕格尼尼 Niccolò Paganini",
    "category": "etude",
    "difficulty": 9,
    "difficultyLabel": "9 级",
    "bpm": 96,
    "tempoMarking": "Posato — Allegro",
    "timeSignature": {
      "numerator": 6,
      "denominator": 8
    },
    "keySignature": {
      "tonic": "E",
      "mode": "minor",
      "sharps": 1,
      "labelZh": "e 小调 (1♯)",
      "labelEn": "E Minor (1♯)"
    },
    "pickupBeats": 0,
    "totalBeats": 325,
    "noteCount": 938,
    "description": "帕格尼尼 Op. 1 第 15 首，e 小调 6/8 拍，八度双音序奏后接连顿弓快板，含 159 处双音和弦。",
    "techniqueFocus": [
      "序奏高把位八度",
      "连顿弓与连琶音",
      "双音和声收束"
    ],
    "accentColor": "#4f46e5",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vet-paganini-op1-15.json",
    "maxPolyphony": 4,
    "chordCount": 159,
    "sourceRepo": "nctamer/violin-etudes",
    "popularityScore": 80,
    "names": {
      "officialZh": "e 小调第 15 号随想曲，作品 1 之 15",
      "officialEn": "Caprice No. 15 in E Minor, Op. 1 No. 15",
      "original": "Capriccio n. 15 in mi minore, Op. 1",
      "originalLang": "Italian",
      "catalogOpus": "Op. 1 No. 15, MS 25"
    },
    "year": "ca. 1805 / pub. 1820",
    "eraOrStyle": "浪漫派无伴奏炫技随想曲 · Virtuoso Caprice",
    "detailedIntro": "帕格尼尼《24 首随想曲》第十五首，结构为 Posato–Allegro。本谱取自 nctamer/violin-etudes，e 小调 6/8 拍、共 938 个音符、含 159 处双音与多音和弦，序奏为宽广高把位八度，主部穿插连顿弓与琶音。",
    "practiceTips": [
      "序奏高把位八度保持左手手掌框架稳定，依靠大臂带动整手平移定位。",
      "进入 Allegro 后集中注意力于右手指尖对弓杆的控制，使连弓与连顿弓转换顺畅。",
      "快速琶音换弦时左手提前保留或预落指，避免出现滞后杂音。"
    ]
  },
  {
    "id": "vet-paganini-op1-16",
    "slug": "paganini-caprice-16-in-g-minor-op-1-no-16",
    "instrument": "violin",
    "titleZh": "g 小调第 16 号随想曲 Op. 1 No. 16",
    "titleEn": "Caprice No. 16 in G Minor, Op. 1 No. 16",
    "composer": "尼科罗·帕格尼尼 Niccolò Paganini",
    "category": "etude",
    "difficulty": 9,
    "difficultyLabel": "9 级",
    "bpm": 144,
    "tempoMarking": "Presto",
    "timeSignature": {
      "numerator": 3,
      "denominator": 4
    },
    "keySignature": {
      "tonic": "G",
      "mode": "minor",
      "sharps": -2,
      "labelZh": "g 小调 (2♭)",
      "labelEn": "G Minor (2♭)"
    },
    "pickupBeats": 0,
    "totalBeats": 182.3334,
    "noteCount": 715,
    "description": "帕格尼尼 Op. 1 第 16 首，g 小调 3/4 拍急板无穷动，以持续分弓与跨弦重音为特点。",
    "techniqueFocus": [
      "高速无穷动分弓",
      "切分重音咬弦",
      "增二度指距控制"
    ],
    "accentColor": "#0284c7",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vet-paganini-op1-16.json",
    "maxPolyphony": 3,
    "chordCount": 1,
    "sourceRepo": "nctamer/violin-etudes",
    "popularityScore": 89,
    "names": {
      "officialZh": "g 小调第 16 号随想曲，作品 1 之 16",
      "officialEn": "Caprice No. 16 in G Minor, Op. 1 No. 16",
      "original": "Capriccio n. 16 in sol minore, Op. 1",
      "originalLang": "Italian",
      "catalogOpus": "Op. 1 No. 16, MS 25"
    },
    "year": "ca. 1805 / pub. 1820",
    "eraOrStyle": "浪漫派无伴奏炫技随想曲 · Perpetual Motion Caprice",
    "detailedIntro": "帕格尼尼《24 首随想曲》第十六首，标示 Presto。本谱取自 nctamer/violin-etudes，g 小调 3/4 拍、共 715 个音符、含 1 处终止和弦，从开头至结尾全程由无休止的十六分音符构成，频繁出现跨弦切分重音。",
    "practiceTips": [
      "把运弓集中在弓中约十厘米处，靠前臂平顺往返，只在突强重音处用食指短暂发力。",
      "和声小调中的 E♭ 与 F♯ 构成增二度，快速跑动时确保二三指伸展到位且不带动手掌紧绷。",
      "先用附点变奏节奏慢练跨弦大跳，理顺右肘高度后再恢复均匀急板。"
    ]
  },
  {
    "id": "vet-paganini-op1-18",
    "slug": "paganini-caprice-18-in-c-major-corrente",
    "instrument": "violin",
    "titleZh": "C 大调第 18 号随想曲「库朗特」Op. 1 No. 18",
    "titleEn": "Caprice No. 18 in C Major, Op. 1 No. 18 (\"Corrente\")",
    "composer": "尼科罗·帕格尼尼 Niccolò Paganini",
    "category": "etude",
    "difficulty": 10,
    "difficultyLabel": "10 级",
    "bpm": 116,
    "tempoMarking": "Corrente: Allegro",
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
    "pickupBeats": 0,
    "totalBeats": 243.25,
    "noteCount": 1069,
    "description": "帕格尼尼 Op. 1 第 18 首《库朗特》，C 大调 6/8 拍，G 弦序奏后接 399 处平行三度双音快板。",
    "techniqueFocus": [
      "G 弦高把位音色",
      "高速平行三度",
      "6/8 拍两大拍律动"
    ],
    "accentColor": "#0d9488",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vet-paganini-op1-18.json",
    "maxPolyphony": 4,
    "chordCount": 399,
    "sourceRepo": "nctamer/violin-etudes",
    "popularityScore": 84,
    "names": {
      "popular": [
        "库朗特随想曲",
        "Corrente Caprice"
      ],
      "officialZh": "C 大调第 18 号随想曲「库朗特」，作品 1 之 18",
      "officialEn": "Caprice No. 18 in C Major, Op. 1 No. 18 (\"Corrente\")",
      "original": "Capriccio n. 18 in do maggiore (\"Corrente\"), Op. 1",
      "originalLang": "Italian",
      "catalogOpus": "Op. 1 No. 18, MS 25"
    },
    "year": "ca. 1805 / pub. 1820",
    "eraOrStyle": "浪漫派双音炫技随想曲 · Double-Stop Caprice",
    "detailedIntro": "帕格尼尼《24 首随想曲》第十八首，标示 Corrente: Allegro。本谱取自 nctamer/violin-etudes，C 大调 6/8 拍、共 1,069 个音符、含 399 处双音与和弦，开篇为 G 弦高把位单弦宣叙，随后转为高速平行三度舞曲。",
    "practiceTips": [
      "G 弦高把位触弦点略靠指板并保持充沛弓速，防止粗弦高音发闷或破音。",
      "平行三度快板中一三指与二四指交替务必同步起落，保持两根弦同时发音。",
      "按每小节两大拍组织 6/8 拍弹性，不要每颗八分音符平均用力。"
    ]
  },
  {
    "id": "vet-paganini-op1-20",
    "slug": "paganini-caprice-20-in-d-major-op-1-no-20",
    "instrument": "violin",
    "titleZh": "D 大调第 20 号随想曲 Op. 1 No. 20",
    "titleEn": "Caprice No. 20 in D Major, Op. 1 No. 20",
    "composer": "尼科罗·帕格尼尼 Niccolò Paganini",
    "category": "etude",
    "difficulty": 9,
    "difficultyLabel": "9 级",
    "bpm": 88,
    "tempoMarking": "Allegretto",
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
    "pickupBeats": 0,
    "totalBeats": 293.6667,
    "noteCount": 1284,
    "description": "帕格尼尼 Op. 1 第 20 首，D 大调 3/4 拍，D 空弦持续低音配合双音六度及中段快板跑句。",
    "techniqueFocus": [
      "空弦持续音双弦",
      "高把位不碰空弦",
      "小调装饰快跑句"
    ],
    "accentColor": "#16a34a",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vet-paganini-op1-20.json",
    "maxPolyphony": 3,
    "chordCount": 174,
    "sourceRepo": "nctamer/violin-etudes",
    "popularityScore": 87,
    "names": {
      "popular": [
        "风笛随想曲",
        "Bagpipe Pastoral Caprice"
      ],
      "officialZh": "D 大调第 20 号随想曲，作品 1 之 20",
      "officialEn": "Caprice No. 20 in D Major, Op. 1 No. 20",
      "original": "Capriccio n. 20 in re maggiore, Op. 1",
      "originalLang": "Italian",
      "catalogOpus": "Op. 1 No. 20, MS 25"
    },
    "year": "ca. 1805 / pub. 1820",
    "eraOrStyle": "浪漫派田园复调随想曲 · Pastoral Drone Caprice",
    "detailedIntro": "帕格尼尼《24 首随想曲》第二十首，标示 Allegretto。本谱取自 nctamer/violin-etudes，D 大调 3/4 拍、共 1,284 个音符、含 174 处双音与和弦，首尾以 D4 空弦作持续低音配六度与三连音，中段为十六分音符跑动。",
    "practiceTips": [
      "维持 D 空弦与 A 弦高把位双音时，左手手指高立垂直落弦，留出空隙避免蹭哑 D 弦。",
      "右手在 D、A 弦平面上轻带空弦、稳托旋律弦，使高音声部清楚突出。",
      "中段十六分音符跑句注意每拍首音清晰，回到持续低音时放缓呼吸。"
    ]
  },
  {
    "id": "vet-paganini-op1-22",
    "slug": "paganini-caprice-22-in-f-major-op-1-no-22",
    "instrument": "violin",
    "titleZh": "F 大调第 22 号随想曲 Op. 1 No. 22",
    "titleEn": "Caprice No. 22 in F Major, Op. 1 No. 22",
    "composer": "尼科罗·帕格尼尼 Niccolò Paganini",
    "category": "etude",
    "difficulty": 9,
    "difficultyLabel": "9 级",
    "bpm": 108,
    "tempoMarking": "Marcato",
    "timeSignature": {
      "numerator": 3,
      "denominator": 4
    },
    "keySignature": {
      "tonic": "F",
      "mode": "major",
      "sharps": -1,
      "labelZh": "F 大调 (1♭)",
      "labelEn": "F Major (1♭)"
    },
    "pickupBeats": 0,
    "totalBeats": 292.5,
    "noteCount": 1169,
    "description": "帕格尼尼 Op. 1 第 22 首，F 大调 3/4 拍，主部为三六度双音装饰，中段为跨弦小调。",
    "techniqueFocus": [
      "双音装饰音咬弦",
      "六度指距切换",
      "隔弦跳越隐伏声部"
    ],
    "accentColor": "#ca8a04",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vet-paganini-op1-22.json",
    "maxPolyphony": 3,
    "chordCount": 198,
    "sourceRepo": "nctamer/violin-etudes",
    "popularityScore": 81,
    "names": {
      "officialZh": "F 大调第 22 号随想曲，作品 1 之 22",
      "officialEn": "Caprice No. 22 in F Major, Op. 1 No. 22",
      "original": "Capriccio n. 22 in fa maggiore, Op. 1",
      "originalLang": "Italian",
      "catalogOpus": "Op. 1 No. 22, MS 25"
    },
    "year": "ca. 1805 / pub. 1820",
    "eraOrStyle": "浪漫派无伴奏炫技随想曲 · Virtuoso Caprice",
    "detailedIntro": "帕格尼尼《24 首随想曲》第二十二首，标示 Marcato。本谱取自 nctamer/violin-etudes，F 大调 3/4 拍、共 1,169 个音符、含 198 处双音与和弦，主部注重双音三度、六度与短促装饰音，中段 Minore 转为跨弦跑动。",
    "practiceTips": [
      "主部双音之间的三十二分音符装饰音紧贴拍点轻巧弹出，不要拖慢三拍子速度。",
      "F 大调含 B♭，双音六度转换时注意区分大六度与小六度的半音指距变化。",
      "中段 Minore 跨弦时右臂提前贴近目标弦平面，保证高低声部同样清晰。"
    ]
  },
  {
    "id": "vet-paganini-op1-24",
    "slug": "paganini-caprice-24-violin",
    "instrument": "violin",
    "titleZh": "a 小调第 24 号随想曲 Op. 1 No. 24",
    "titleEn": "Caprice No. 24 in A Minor, Op. 1 No. 24",
    "composer": "尼科罗·帕格尼尼 Niccolò Paganini",
    "category": "etude",
    "difficulty": 10,
    "difficultyLabel": "10 级",
    "bpm": 100,
    "tempoMarking": "Tema: Quasi presto",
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
    "pickupBeats": 0,
    "totalBeats": 429.4167,
    "noteCount": 1708,
    "description": "帕格尼尼 Op. 1 第 24 首，a 小调 2/4 拍，收录主题、全部 11 段变奏与终曲（261 处双音和弦）。",
    "techniqueFocus": [
      "11 段综合炫技",
      "八度十度与和弦",
      "极高把位穿透力"
    ],
    "accentColor": "#f43f5e",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vet-paganini-op1-24.json",
    "maxPolyphony": 4,
    "chordCount": 261,
    "sourceRepo": "nctamer/violin-etudes",
    "popularityScore": 100,
    "names": {
      "popular": [
        "帕格尼尼第24随想曲",
        "帕格尼尼主题变奏曲",
        "Paganini 24th Caprice"
      ],
      "officialZh": "a 小调第 24 号随想曲，作品 1 之 24",
      "officialEn": "Caprice No. 24 in A Minor, Op. 1 No. 24",
      "original": "Capriccio n. 24 in la minore (Tema con variazioni), Op. 1",
      "originalLang": "Italian",
      "catalogOpus": "Op. 1 No. 24, MS 25"
    },
    "year": "ca. 1807 / pub. 1820",
    "eraOrStyle": "浪漫派无伴奏炫技巅峰 · Crowning Virtuoso Caprice",
    "detailedIntro": "帕格尼尼《24 首无伴奏小提琴随想曲》最后一首，李斯特、勃拉姆斯与拉赫玛尼诺夫均曾以该主题创作变奏曲。本谱取自 nctamer/violin-etudes，完整收录主题、11 段变奏与终曲，共 1,708 个音符、261 处双音及三四音和弦，涵盖八度、平行三度与十度、柱式和弦及左手拨弦等技法。",
    "practiceTips": [
      "主题每小节第一拍后的半拍休止用来轻巧提弓回中弓，使后续四个十六分音符清晰利落。",
      "第 3 变奏八度、第 6 变奏十度与第 8 变奏和弦中保持左手拇指随把位松弛移动，靠横向弓速发声。",
      "第 10 变奏及终曲进入极高把位（C7–E7）时指距极窄，减轻按指力度并将触弦点移近琴码。"
    ]
  },
  {
    "id": "vet-kreutzer-02",
    "slug": "kreutzer-etude-2-violin",
    "instrument": "violin",
    "titleZh": "克莱采尔第 2 号练习曲（C 大调）",
    "titleEn": "Kreutzer Etude No. 2 in C Major",
    "composer": "罗道夫·克莱采尔 Rodolphe Kreutzer",
    "category": "etude",
    "difficulty": 6,
    "difficultyLabel": "6 级",
    "bpm": 104,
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
    "pickupBeats": 0,
    "totalBeats": 100,
    "noteCount": 393,
    "description": "克莱采尔《42 首练习曲》第 2 首，C 大调 4/4 拍，经典基础分弓与弓法变奏练习。",
    "techniqueFocus": [
      "上半弓均匀分弓",
      "一至四把位换把",
      "多种连分弓变奏"
    ],
    "accentColor": "#3b82f6",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vet-kreutzer-02.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "lemonzi/caprice-studio",
    "popularityScore": 98,
    "names": {
      "popular": [
        "克莱采尔第二课",
        "Kreutzer No. 2"
      ],
      "officialZh": "C 大调第 2 号练习曲（选自《42 首小提琴练习曲或随想曲》）",
      "officialEn": "Etude No. 2 in C Major from 42 Études ou Caprices",
      "original": "42 Études ou Caprices, No. 2 en ut majeur",
      "originalLang": "French",
      "catalogOpus": "42 Études, No. 2"
    },
    "year": "1796",
    "eraOrStyle": "法国学派经典弓法教材 · French Violin School Etude",
    "detailedIntro": "罗道夫·克莱采尔于 1796 年创作的《42 首练习曲或随想曲》第 2 首，以 C5–E5–G5–F5 级进盘旋音型开篇。本谱据 G. Schirmer 1894 年公版原谱（经由 lemonzi/caprice-studio 收录）完整保留全部 25 小节、393 个十六分音符。",
    "practiceTips": [
      "先用上半弓拉奏饱满均匀的分弓，靠小臂自然开合带动，确保弓杆与琴码保持平行。",
      "转调出现升 F、升 G 与降 B 时提前调整手指半音指距，使十六分音符换把平滑。",
      "熟练原谱分弓后，可套用两连两分、一分三连及中弓跳弓等常见弓法变奏。"
    ]
  },
  {
    "id": "vet-kreutzer-06",
    "slug": "kreutzer-etude-6-in-c-major",
    "instrument": "violin",
    "titleZh": "克莱采尔第 6 号练习曲（C 大调）",
    "titleEn": "Kreutzer Etude No. 6 in C Major",
    "composer": "罗道夫·克莱采尔 Rodolphe Kreutzer",
    "category": "etude",
    "difficulty": 7,
    "difficultyLabel": "7 级",
    "bpm": 88,
    "tempoMarking": "Moderato",
    "timeSignature": {
      "numerator": 12,
      "denominator": 8
    },
    "keySignature": {
      "tonic": "C",
      "mode": "major",
      "sharps": 0,
      "labelZh": "C 大调",
      "labelEn": "C Major"
    },
    "pickupBeats": 0,
    "totalBeats": 192,
    "noteCount": 355,
    "description": "克莱采尔第 6 首练习曲，C 大调 12/8 拍，集中训练重顿弓（Martelé）与四弦大跨度跳越。",
    "techniqueFocus": [
      "重顿弓咬弦释放",
      "四弦大跳平面",
      "高把位音准爬升"
    ],
    "accentColor": "#2563eb",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vet-kreutzer-06.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "lemonzi/caprice-studio",
    "popularityScore": 85,
    "names": {
      "officialZh": "C 大调第 6 号练习曲（选自《42 首练习曲》）",
      "officialEn": "Etude No. 6 in C Major from 42 Études ou Caprices",
      "original": "42 Études ou Caprices, No. 6 en ut majeur",
      "originalLang": "French",
      "catalogOpus": "42 Études, No. 6"
    },
    "year": "1796",
    "eraOrStyle": "法国学派经典弓法教材 · French Violin School Etude",
    "detailedIntro": "选自克莱采尔《42 首练习曲》（1796 年），据 G. Schirmer 1894 年公版原谱录入。本谱为 C 大调 12/8 拍、共 355 个音符，音域自 G3 空弦延伸到高把位 E7，是训练重顿弓（Martelé）起音爆发与释放的典型教材。",
    "practiceTips": [
      "每拉完一弓顿弓在停弓瞬间立刻松开食指压力，避免带着僵硬压力准备下一个音。",
      "利用音符间的短暂停顿提前把右肘移至下一目标弦平面，做到先换弦后发声。",
      "爬升到高把位前提前听准目标顶音，左手拇指随手掌自然上移。"
    ]
  },
  {
    "id": "vet-kreutzer-08",
    "slug": "kreutzer-etude-8-in-e-major",
    "instrument": "violin",
    "titleZh": "克莱采尔第 8 号练习曲（E 大调）",
    "titleEn": "Kreutzer Etude No. 8 in E Major",
    "composer": "罗道夫·克莱采尔 Rodolphe Kreutzer",
    "category": "etude",
    "difficulty": 7,
    "difficultyLabel": "7 级",
    "bpm": 88,
    "tempoMarking": "Allegro non troppo",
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
    "pickupBeats": 0,
    "totalBeats": 168,
    "noteCount": 661,
    "description": "克莱采尔第 8 首练习曲，E 大调 6/8 拍，完整 56 小节，训练四升号分解和弦与四弦过渡。",
    "techniqueFocus": [
      "四升号指距框架",
      "连续分解琶音",
      "四弦圆弧换弦"
    ],
    "accentColor": "#1d4ed8",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vet-kreutzer-08.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "lemonzi/caprice-studio",
    "popularityScore": 87,
    "names": {
      "officialZh": "E 大调第 8 号练习曲（选自《42 首练习曲》）",
      "officialEn": "Etude No. 8 in E Major from 42 Études ou Caprices",
      "original": "42 Études ou Caprices, No. 8 en mi majeur",
      "originalLang": "French",
      "catalogOpus": "42 Études, No. 8"
    },
    "year": "1796",
    "eraOrStyle": "法国学派经典技术教材 · French Violin School Etude",
    "detailedIntro": "选自克莱采尔《42 首练习曲》，据 G. Schirmer 1894 年公版原谱录入。本谱为 E 大调 6/8 拍、完整 56 小节、661 个音符。四个升号减少了主三和弦对空弦的依赖，主要训练无空弦把位框架与连续跨弦衔接。",
    "practiceTips": [
      "将每半小节六个音视作一组和弦手型，手指成组保留在指板上核对音程关系。",
      "升 D、升 F、升 G、升 C 四个升号处保持指距准确，避免调性整体偏低。",
      "右手跨四弦拉奏琶音时走平滑弧线而非折线，消除换弦棱角。"
    ]
  },
  {
    "id": "vet-kreutzer-09",
    "slug": "kreutzer-etude-9-in-f-major",
    "instrument": "violin",
    "titleZh": "克莱采尔第 9 号练习曲（F 大调）",
    "titleEn": "Kreutzer Etude No. 9 in F Major",
    "composer": "罗道夫·克莱采尔 Rodolphe Kreutzer",
    "category": "etude",
    "difficulty": 7,
    "difficultyLabel": "7 级",
    "bpm": 96,
    "tempoMarking": "Allegro moderato",
    "timeSignature": {
      "numerator": 3,
      "denominator": 4
    },
    "keySignature": {
      "tonic": "F",
      "mode": "major",
      "sharps": -1,
      "labelZh": "F 大调 (1♭)",
      "labelEn": "F Major (1♭)"
    },
    "pickupBeats": 0,
    "totalBeats": 306,
    "noteCount": 1166,
    "description": "克莱采尔第 9 首练习曲，F 大调 3/4 拍，完整 102 小节，专攻左手相邻手指独立性与耐力。",
    "techniqueFocus": [
      "二三四指独立",
      "省力抬落指耐力",
      "长连弓平均分配"
    ],
    "accentColor": "#0369a1",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vet-kreutzer-09.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "lemonzi/caprice-studio",
    "popularityScore": 84,
    "names": {
      "officialZh": "F 大调第 9 号练习曲（选自《42 首练习曲》）",
      "officialEn": "Etude No. 9 in F Major from 42 Études ou Caprices",
      "original": "42 Études ou Caprices, No. 9 en fa majeur",
      "originalLang": "French",
      "catalogOpus": "42 Études, No. 9"
    },
    "year": "1796",
    "eraOrStyle": "法国学派左手技术教材 · French Violin School Etude",
    "detailedIntro": "选自克莱采尔《42 首练习曲》，据 G. Schirmer 1894 年公版原谱录入。本谱为 F 大调 3/4 拍、共 102 小节、1,166 个音符，以密集重复的二度与三度音型在不同把位轮番训练左手相邻手指（尤以三指与四指为主）。",
    "practiceTips": [
      "不要用力死敲指板，重点关注手指轻捷抬离指板的弹性，以减少左前臂疲劳。",
      "进入三指与四指频繁交替时，左肘适度向内微送，使小指保持圆拱站立。",
      "长连弓弓速保持均匀，不在左手吃力处下意识加快用弓。"
    ]
  },
  {
    "id": "vet-kreutzer-13",
    "slug": "kreutzer-etude-13-in-a-major",
    "instrument": "violin",
    "titleZh": "克莱采尔第 13 号练习曲（A 大调）",
    "titleEn": "Kreutzer Etude No. 13 in A Major",
    "composer": "罗道夫·克莱采尔 Rodolphe Kreutzer",
    "category": "etude",
    "difficulty": 7,
    "difficultyLabel": "7 级",
    "bpm": 84,
    "tempoMarking": "Moderato",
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
    "pickupBeats": 0,
    "totalBeats": 345,
    "noteCount": 1355,
    "description": "克莱采尔第 13 首练习曲，A 大调 4/4 拍，完整 87 小节，练习长连弓波浪换弦与和弦留指。",
    "techniqueFocus": [
      "长连弓波浪换弦",
      "左手成组保留指",
      "和声线条起伏"
    ],
    "accentColor": "#0f766e",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vet-kreutzer-13.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "lemonzi/caprice-studio",
    "popularityScore": 89,
    "names": {
      "officialZh": "A 大调第 13 号练习曲（选自《42 首练习曲》）",
      "officialEn": "Etude No. 13 in A Major from 42 Études ou Caprices",
      "original": "42 Études ou Caprices, No. 13 en la majeur",
      "originalLang": "French",
      "catalogOpus": "42 Études, No. 13"
    },
    "year": "1796",
    "eraOrStyle": "法国学派经典换弦教材 · French Violin School Etude",
    "detailedIntro": "选自克莱采尔《42 首练习曲》，据 G. Schirmer 1894 年公版原谱录入。本谱为 A 大调 4/4 拍、完整 87 小节、1,355 个音符，以持续十六分音符在两三根弦间波浪式换弦，配合半音模进与挂留和声。",
    "practiceTips": [
      "先将每小节分解音型合并为双音或三音和弦慢拉，训练左手按和弦手型成组保留。",
      "右手波浪换弦主要靠手腕和手指柔韧摆动，大臂保持在相邻琴弦的中间平面。",
      "留意每小节内半音导音的走向，用适度的弓速变化体现和声推进。"
    ]
  },
  {
    "id": "vet-kreutzer-24",
    "slug": "kreutzer-etude-24-in-g-minor-octaves",
    "instrument": "violin",
    "titleZh": "克莱采尔第 24 号练习曲（g 小调）",
    "titleEn": "Kreutzer Etude No. 24 in G Minor",
    "composer": "罗道夫·克莱采尔 Rodolphe Kreutzer",
    "category": "etude",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 104,
    "tempoMarking": "Allegro energico",
    "timeSignature": {
      "numerator": 4,
      "denominator": 4
    },
    "keySignature": {
      "tonic": "G",
      "mode": "minor",
      "sharps": -2,
      "labelZh": "g 小调 (2♭)",
      "labelEn": "G Minor (2♭)"
    },
    "pickupBeats": 0,
    "totalBeats": 183,
    "noteCount": 1392,
    "description": "克莱采尔第 24 首练习曲，g 小调 4/4 拍，完整 46 小节共 696 处纯八度双音。",
    "techniqueFocus": [
      "一四指八度框架",
      "高把位指距微缩",
      "双弦中线运弓"
    ],
    "accentColor": "#7e22ce",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vet-kreutzer-24.json",
    "maxPolyphony": 2,
    "chordCount": 696,
    "sourceRepo": "lemonzi/caprice-studio",
    "popularityScore": 86,
    "names": {
      "officialZh": "g 小调第 24 号八度练习曲（选自《42 首练习曲》）",
      "officialEn": "Etude No. 24 in G Minor (Octaves) from 42 Études ou Caprices",
      "original": "42 Études ou Caprices, No. 24 en sol mineur",
      "originalLang": "French",
      "catalogOpus": "42 Études, No. 24"
    },
    "year": "1796",
    "eraOrStyle": "法国学派双音技术教材 · Double-Stop Octave Etude",
    "detailedIntro": "选自克莱采尔《42 首练习曲》，据 G. Schirmer 1894 年公版原谱录入。本谱为 g 小调 4/4 拍、完整 46 小节、1,392 个音符，全部由 696 组纯八度双音组成，集中训练全指板八度音阶与分解和弦移把。",
    "practiceTips": [
      "八度移把时以一指作为主要听觉导向，随把位升高逐步收窄一四指间距。",
      "二三指轻柔靠近一指悬空放松，不要高翘导致手背紧绷影响换把。",
      "弓毛稳压在两弦等分平面，可略微偏向低音粗弦一点重量使八度更融合。"
    ]
  },
  {
    "id": "vet-kreutzer-32",
    "slug": "kreutzer-etude-32-in-f-major-double-stops",
    "instrument": "violin",
    "titleZh": "克莱采尔第 32 号练习曲（F 大调）",
    "titleEn": "Kreutzer Etude No. 32 in F Major",
    "composer": "罗道夫·克莱采尔 Rodolphe Kreutzer",
    "category": "etude",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 66,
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
    "pickupBeats": 0,
    "totalBeats": 175,
    "noteCount": 479,
    "description": "克莱采尔第 32 首练习曲，F 大调 4/4 拍行板，含 145 处双音，训练长音支点与对位声部。",
    "techniqueFocus": [
      "保留指长音支点",
      "挂留双音解决",
      "双弦平稳贴合"
    ],
    "accentColor": "#6d28d9",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vet-kreutzer-32.json",
    "maxPolyphony": 2,
    "chordCount": 145,
    "sourceRepo": "lemonzi/caprice-studio",
    "popularityScore": 87,
    "names": {
      "officialZh": "F 大调第 32 号双音练习曲（选自《42 首练习曲》）",
      "officialEn": "Etude No. 32 in F Major from 42 Études ou Caprices",
      "original": "42 Études ou Caprices, No. 32 en fa majeur",
      "originalLang": "French",
      "catalogOpus": "42 Études, No. 32"
    },
    "year": "1796",
    "eraOrStyle": "法国学派复调双音教材 · Polyphonic Double-Stop Etude",
    "detailedIntro": "克莱采尔《42 首练习曲》后段复调双音系列的开端之作，据 G. Schirmer 1894 年公版原谱录入。本谱为 F 大调 4/4 拍、共 44 小节、479 个音符、含 145 处双音，强调一个声部持续长音、另一声部级进对位。",
    "practiceTips": [
      "按住持续长音的手指指尖必须竖直立稳，不随活动手指起落而晃动或蹭哑邻弦。",
      "仔细听辨二度向三度、七度向六度挂留解决的音准与和声色彩变化。",
      "活动声部换指时右手弓速保持稳定，不要产生抖动重音。"
    ]
  },
  {
    "id": "vet-kreutzer-33",
    "slug": "kreutzer-etude-33-in-f-major-andante",
    "instrument": "violin",
    "titleZh": "克莱采尔第 33 号练习曲（F 大调）",
    "titleEn": "Kreutzer Etude No. 33 in F Major",
    "composer": "罗道夫·克莱采尔 Rodolphe Kreutzer",
    "category": "etude",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 64,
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
    "pickupBeats": 0,
    "totalBeats": 230,
    "noteCount": 684,
    "description": "克莱采尔第 33 首练习曲，F 大调 4/4 拍行板，完整 58 小节含 342 处连贯三度六度双音。",
    "techniqueFocus": [
      "双音无痕换指",
      "长句双弦配弓",
      "双音柔和揉弦"
    ],
    "accentColor": "#4338ca",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vet-kreutzer-33.json",
    "maxPolyphony": 2,
    "chordCount": 342,
    "sourceRepo": "lemonzi/caprice-studio",
    "popularityScore": 84,
    "names": {
      "officialZh": "F 大调第 33 号双音练习曲（选自《42 首练习曲》）",
      "officialEn": "Etude No. 33 in F Major from 42 Études ou Caprices",
      "original": "42 Études ou Caprices, No. 33 en fa majeur",
      "originalLang": "French",
      "catalogOpus": "42 Études, No. 33"
    },
    "year": "1796",
    "eraOrStyle": "法国学派复调双音教材 · Polyphonic Double-Stop Etude",
    "detailedIntro": "选自克莱采尔《42 首练习曲》，据 G. Schirmer 1894 年公版原谱录入。本谱为 F 大调 4/4 拍、完整 58 小节、684 个音符，包含 342 组双音，全曲几乎由双弦连奏构成，重点考察换指、换把与换弓的连贯性。",
    "practiceTips": [
      "更换双音手型时尽量利用共用指或同弦导引指平滑过渡，避免两指同时抬空。",
      "双弦耗弓较快，起弓即需控制较慢的匀弓速度，为乐句后半段留足余弓。",
      "长时值双音上加入舒缓的手臂或手腕揉弦，防止左指按弦过紧使声音发硬。"
    ]
  },
  {
    "id": "vet-kreutzer-34",
    "slug": "kreutzer-etude-34-in-d-major-double-stops",
    "instrument": "violin",
    "titleZh": "克莱采尔第 34 号练习曲（D 大调）",
    "titleEn": "Kreutzer Etude No. 34 in D Major",
    "composer": "罗道夫·克莱采尔 Rodolphe Kreutzer",
    "category": "etude",
    "difficulty": 9,
    "difficultyLabel": "9 级",
    "bpm": 76,
    "tempoMarking": "Moderato (Marcia)",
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
    "pickupBeats": 0,
    "totalBeats": 208,
    "noteCount": 1551,
    "description": "克莱采尔第 34 首练习曲，D 大调 4/4 拍进行曲，完整 52 小节含 755 处十六分音符双音。",
    "techniqueFocus": [
      "连续十六分双音",
      "空弦差音校准",
      "拇指周期性放松"
    ],
    "accentColor": "#b91c1c",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vet-kreutzer-34.json",
    "maxPolyphony": 2,
    "chordCount": 755,
    "sourceRepo": "lemonzi/caprice-studio",
    "popularityScore": 85,
    "names": {
      "officialZh": "D 大调第 34 号双音练习曲（选自《42 首练习曲》）",
      "officialEn": "Etude No. 34 in D Major from 42 Études ou Caprices",
      "original": "42 Études ou Caprices, No. 34 en ré majeur",
      "originalLang": "French",
      "catalogOpus": "42 Études, No. 34"
    },
    "year": "1796",
    "eraOrStyle": "法国学派复调双音教材 · Polyphonic Double-Stop Etude",
    "detailedIntro": "选自克莱采尔《42 首练习曲》，据 G. Schirmer 1894 年公版原谱录入。本谱为 D 大调 4/4 拍、完整 52 小节、1,551 个音符，包含高达 755 处双音，全程保持十六分音符双弦进行。",
    "practiceTips": [
      "借助 D 大调丰富的空弦共鸣逐拍慢练校音，听辨纯净双音产生的差音。",
      "连续双音容易导致虎口紧绷，可每四小节利用拍头自然微松大拇指。",
      "右手用短促有弹性的中弓分弓擦弦，保证两根弦的起音整齐一致。"
    ]
  },
  {
    "id": "vet-kreutzer-42",
    "slug": "kreutzer-etude-42-in-d-minor-fugue",
    "instrument": "violin",
    "titleZh": "克莱采尔第 42 号练习曲（d 小调赋格）",
    "titleEn": "Kreutzer Etude No. 42 in D Minor (Fugue)",
    "composer": "罗道夫·克莱采尔 Rodolphe Kreutzer",
    "category": "etude",
    "difficulty": 9,
    "difficultyLabel": "9 级",
    "bpm": 84,
    "tempoMarking": "Moderato (Fuga)",
    "timeSignature": {
      "numerator": 6,
      "denominator": 8
    },
    "keySignature": {
      "tonic": "D",
      "mode": "minor",
      "sharps": -1,
      "labelZh": "d 小调 (1♭)",
      "labelEn": "D Minor (1♭)"
    },
    "pickupBeats": 0,
    "totalBeats": 357,
    "noteCount": 1203,
    "description": "克莱采尔《42 首练习曲》终曲，d 小调 6/8 拍无伴奏赋格，119 小节含 401 处复调双音。",
    "techniqueFocus": [
      "赋格主题凸显",
      "二声部对位清晰",
      "长结构拍速稳定"
    ],
    "accentColor": "#991b1b",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vet-kreutzer-42.json",
    "maxPolyphony": 2,
    "chordCount": 401,
    "sourceRepo": "lemonzi/caprice-studio",
    "popularityScore": 92,
    "names": {
      "popular": [
        "克莱采尔压轴赋格",
        "Kreutzer No. 42 Fugue"
      ],
      "officialZh": "d 小调第 42 号赋格练习曲（选自《42 首练习曲》）",
      "officialEn": "Etude No. 42 in D Minor (Fugue) from 42 Études ou Caprices",
      "original": "42 Études ou Caprices, No. 42 en ré mineur",
      "originalLang": "French",
      "catalogOpus": "42 Études, No. 42"
    },
    "year": "1796",
    "eraOrStyle": "法国学派无伴奏赋格压轴篇 · Solo Violin Fugue",
    "detailedIntro": "克莱采尔《42 首练习曲》最后一首，据 G. Schirmer 1894 年公版原谱录入。本谱为 d 小调 6/8 拍、完整 119 小节、1,203 个音符，包含 401 处双音，采用无伴奏赋格体裁，包含主题呈示、属调答题、对题与密接和应段。",
    "practiceTips": [
      "提前在谱面标出每次赋格主题进入的位置，无论在高弦还是低弦都略增弓压使其清晰突出。",
      "对题伴奏声部适度收轻，避免两条声部同强同弱导致复调层次模糊。",
      "跨弦双音换把前提前规划支点指，确保 119 小节的拍速平稳连贯。"
    ]
  },
  {
    "id": "vet-mazas-op36-01",
    "slug": "mazas-etude-speciale-op-36-no-1",
    "instrument": "violin",
    "titleZh": "马扎斯特殊练习曲 Op. 36 No. 1（G 大调）",
    "titleEn": "Mazas Étude spéciale No. 1 in G Major, Op. 36 No. 1",
    "composer": "雅克·费雷奥尔·马扎斯 Jacques Féréol Mazas",
    "category": "etude",
    "difficulty": 5,
    "difficultyLabel": "5 级",
    "bpm": 84,
    "tempoMarking": "Moderato assai",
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
    "pickupBeats": 0,
    "totalBeats": 298,
    "noteCount": 162,
    "description": "马扎斯《特殊练习曲》Op. 36 第 1 首，G 大调 4/4 拍，训练全弓歌唱、换把与双音收束。",
    "techniqueFocus": [
      "全弓音色均衡",
      "一至五把位换把",
      "双音柔顺起奏"
    ],
    "accentColor": "#059669",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vet-mazas-op36-01.json",
    "maxPolyphony": 2,
    "chordCount": 6,
    "sourceRepo": "presto.fuzzylogic.co.za/etudes",
    "popularityScore": 88,
    "names": {
      "popular": [
        "马扎斯第一课"
      ],
      "officialZh": "G 大调第 1 号特殊练习曲，作品 36 之 1",
      "officialEn": "Étude spéciale No. 1 in G Major, Op. 36 No. 1",
      "original": "75 Études mélodiques et progressives, Op. 36 No. 1",
      "originalLang": "French",
      "catalogOpus": "Op. 36 No. 1"
    },
    "year": "ca. 1832",
    "eraOrStyle": "浪漫派音乐性练习曲 · Expressive Conservatory Etude",
    "detailedIntro": "雅克·费雷奥尔·马扎斯《75 首旋律与渐进练习曲》（Op. 36，约 1832 年）第一册开篇。本谱取自 presto.fuzzylogic.co.za/etudes，G 大调 4/4 拍、共 162 个音符、含 6 处双音，是连接沃尔法特、开塞与克莱采尔之间的常见教材。",
    "practiceTips": [
      "运弓接近弓尖时微微增加前臂自然重量，接近弓根换弓时放松手腕，使全弓音量均衡。",
      "换把滑移时保持左手腕平直，依靠前臂整体牵引到位后再接上适度揉弦。",
      "双音处用平稳柔和的弓速起奏，使和声自然融入旋律长句。"
    ]
  },
  {
    "id": "vet-mazas-op36-03",
    "slug": "mazas-etude-speciale-op-36-no-3",
    "instrument": "violin",
    "titleZh": "马扎斯特殊练习曲 Op. 36 No. 3（C 大调）",
    "titleEn": "Mazas Étude spéciale No. 3 in C Major, Op. 36 No. 3",
    "composer": "雅克·费雷奥尔·马扎斯 Jacques Féréol Mazas",
    "category": "etude",
    "difficulty": 6,
    "difficultyLabel": "6 级",
    "bpm": 112,
    "tempoMarking": "Allegro risoluto",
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
    "pickupBeats": 0,
    "totalBeats": 259,
    "noteCount": 398,
    "description": "马扎斯 Op. 36 第 3 首，C 大调 4/4 拍，398 音含 28 处双音及三音和弦，侧重顿弓与和弦起奏。",
    "techniqueFocus": [
      "三音和弦折奏",
      "坚定顿弓收放",
      "跨弦音阶稳拍"
    ],
    "accentColor": "#10b981",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vet-mazas-op36-03.json",
    "maxPolyphony": 3,
    "chordCount": 28,
    "sourceRepo": "presto.fuzzylogic.co.za/etudes",
    "popularityScore": 83,
    "names": {
      "officialZh": "C 大调第 3 号特殊练习曲，作品 36 之 3",
      "officialEn": "Étude spéciale No. 3 in C Major, Op. 36 No. 3",
      "original": "75 Études mélodiques et progressives, Op. 36 No. 3",
      "originalLang": "French",
      "catalogOpus": "Op. 36 No. 3"
    },
    "year": "ca. 1832",
    "eraOrStyle": "浪漫派音乐性练习曲 · Expressive Conservatory Etude",
    "detailedIntro": "选自马扎斯 Op. 36 第一册《特殊练习曲》。本谱取自 presto.fuzzylogic.co.za/etudes，C 大调 4/4 拍、共 398 个音符、含 28 处双音与三音和弦，将柱式和弦重音与顿弓、连弓级进音阶交替结合。",
    "practiceTips": [
      "三音和弦起奏时弓毛先稳贴低两弦，迅速折向高两弦并自然接入后续走句。",
      "顿弓后的短促停顿保持心里四拍子脉冲不断，避免节奏拖沓。",
      "左手提前在上一拍末尾组织好三音和弦指型，确保音准到位。"
    ]
  },
  {
    "id": "vet-mazas-op36-09",
    "slug": "mazas-etude-speciale-op-36-no-9",
    "instrument": "violin",
    "titleZh": "马扎斯特殊练习曲 Op. 36 No. 9（D 大调）",
    "titleEn": "Mazas Étude spéciale No. 9 in D Major, Op. 36 No. 9",
    "composer": "雅克·费雷奥尔·马扎斯 Jacques Féréol Mazas",
    "category": "etude",
    "difficulty": 6,
    "difficultyLabel": "6 级",
    "bpm": 80,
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
    "pickupBeats": 0,
    "totalBeats": 250,
    "noteCount": 495,
    "description": "马扎斯 Op. 36 第 9 首，D 大调 4/4 拍，495 音含 35 处和弦，练习强奏和弦与弱奏连弓对比。",
    "techniqueFocus": [
      "强弱触弦点切换",
      "提弓圆弧回根",
      "高把位揉弦连弓"
    ],
    "accentColor": "#047857",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vet-mazas-op36-09.json",
    "maxPolyphony": 3,
    "chordCount": 35,
    "sourceRepo": "presto.fuzzylogic.co.za/etudes",
    "popularityScore": 81,
    "names": {
      "officialZh": "D 大调第 9 号特殊练习曲，作品 36 之 9",
      "officialEn": "Étude spéciale No. 9 in D Major, Op. 36 No. 9",
      "original": "75 Études mélodiques et progressives, Op. 36 No. 9",
      "originalLang": "French",
      "catalogOpus": "Op. 36 No. 9"
    },
    "year": "ca. 1832",
    "eraOrStyle": "浪漫派音乐性练习曲 · Expressive Conservatory Etude",
    "detailedIntro": "选自马扎斯 Op. 36 第一册《特殊练习曲》。本谱取自 presto.fuzzylogic.co.za/etudes，D 大调 4/4 拍、共 495 个音符、含 35 处双音与三音和弦，穿插强奏和弦乐句与高至第六把位的连弓旋律。",
    "practiceTips": [
      "从强奏三音和弦切换到弱奏连弓时，及时把触弦点移离琴码并减轻右臂重量。",
      "连续下弓和弦提弓回根时划自然椭圆弧线，避免砸断琴弦余振。",
      "高把位 A 弦与 E 弦抒情句多用指腹触弦，保证音色圆润。"
    ]
  },
  {
    "id": "vet-mazas-op36-25",
    "slug": "mazas-etude-speciale-op-36-no-25",
    "instrument": "violin",
    "titleZh": "马扎斯特殊练习曲 Op. 36 No. 25（A 大调）",
    "titleEn": "Mazas Étude spéciale No. 25 in A Major, Op. 36 No. 25",
    "composer": "雅克·费雷奥尔·马扎斯 Jacques Féréol Mazas",
    "category": "etude",
    "difficulty": 7,
    "difficultyLabel": "7 级",
    "bpm": 100,
    "tempoMarking": "Allegro moderato",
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
    "pickupBeats": 0,
    "totalBeats": 351.5,
    "noteCount": 1015,
    "description": "马扎斯 Op. 36 第 25 首，A 大调 4/4 拍，1,015 音含 336 处双音与三音和弦。",
    "techniqueFocus": [
      "密集三六度双音",
      "单双弦无缝切换",
      "双音共弦滑动"
    ],
    "accentColor": "#0d9488",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vet-mazas-op36-25.json",
    "maxPolyphony": 3,
    "chordCount": 336,
    "sourceRepo": "presto.fuzzylogic.co.za/etudes",
    "popularityScore": 84,
    "names": {
      "officialZh": "A 大调第 25 号特殊练习曲，作品 36 之 25",
      "officialEn": "Étude spéciale No. 25 in A Major, Op. 36 No. 25",
      "original": "75 Études mélodiques et progressives, Op. 36 No. 25",
      "originalLang": "French",
      "catalogOpus": "Op. 36 No. 25"
    },
    "year": "ca. 1832",
    "eraOrStyle": "浪漫派复调练习曲 · Polyphonic Conservatory Etude",
    "detailedIntro": "位于马扎斯 Op. 36 第一册后半部的复调双音练习曲。本谱取自 presto.fuzzylogic.co.za/etudes，A 大调 4/4 拍、共 1,015 个音符、含 336 处双音与三音和弦，适合作为克莱采尔双音练习曲的预备。",
    "practiceTips": [
      "借助 A4 与 E5 空弦核对双音谐振，重点校准升 C、升 F、升 G 的音准。",
      "单音切入双音前半拍提前调整右臂进入双弦平面，避免漏掉低音弦。",
      "左手换把时保留共弦手指作为滑动参照，保证两声部连贯不断。"
    ]
  },
  {
    "id": "vet-mazas-op36-29",
    "slug": "mazas-etude-speciale-op-36-no-29",
    "instrument": "violin",
    "titleZh": "马扎斯特殊练习曲 Op. 36 No. 29（A 大调）",
    "titleEn": "Mazas Étude spéciale No. 29 in A Major, Op. 36 No. 29",
    "composer": "雅克·费雷奥尔·马扎斯 Jacques Féréol Mazas",
    "category": "etude",
    "difficulty": 7,
    "difficultyLabel": "7 级",
    "bpm": 100,
    "tempoMarking": "Allegro",
    "timeSignature": {
      "numerator": 4,
      "denominator": 4
    },
    "timeSignatureChanges": [
      {
        "beat": 100,
        "numerator": 2,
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
    "pickupBeats": 0,
    "totalBeats": 360,
    "noteCount": 1346,
    "description": "马扎斯 Op. 36 第 29 首，A 大调 4/4 拍，1,346 音含 177 处双音及三四音和弦。",
    "techniqueFocus": [
      "四音和弦滚奏",
      "和弦与跑句切换",
      "全指板开放共鸣"
    ],
    "accentColor": "#0284c7",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vet-mazas-op36-29.json",
    "maxPolyphony": 4,
    "chordCount": 177,
    "sourceRepo": "presto.fuzzylogic.co.za/etudes",
    "popularityScore": 82,
    "names": {
      "officialZh": "A 大调第 29 号特殊练习曲，作品 36 之 29",
      "officialEn": "Étude spéciale No. 29 in A Major, Op. 36 No. 29",
      "original": "75 Études mélodiques et progressives, Op. 36 No. 29",
      "originalLang": "French",
      "catalogOpus": "Op. 36 No. 29"
    },
    "year": "ca. 1832",
    "eraOrStyle": "浪漫派炫技练习曲 · Bravura Conservatory Etude",
    "detailedIntro": "接近马扎斯 Op. 36 第一册收尾的综合练习曲。本谱取自 presto.fuzzylogic.co.za/etudes，A 大调 4/4 拍、共 1,346 个音符、含 177 处双音与三四音和弦，结合四弦和弦滚奏与快速十六分音符走句。",
    "practiceTips": [
      "四音和弦按二加二圆弧过桥法则折奏，低两弦短促借力后顺滑延展到高两弦。",
      "快速跑句接多音和弦前不要抢拍，留出细微弓段预备空间。",
      "善用 A 大调四弦空弦共鸣，保持开放松弛的发音状态。"
    ]
  },
  {
    "id": "vet-mazas-op36-46",
    "slug": "mazas-etude-brillante-op-36-no-46",
    "instrument": "violin",
    "titleZh": "马扎斯辉煌练习曲 Op. 36 No. 46（E 大调）",
    "titleEn": "Mazas Étude brillante No. 46 in E Major, Op. 36 No. 46",
    "composer": "雅克·费雷奥尔·马扎斯 Jacques Féréol Mazas",
    "category": "etude",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 72,
    "tempoMarking": "Allegro brillante",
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
    "pickupBeats": 0,
    "totalBeats": 359,
    "noteCount": 1269,
    "description": "马扎斯第二册《辉煌练习曲》Op. 36 第 46 首，E 大调 4/4 拍，含 240 处双音与三音和弦。",
    "techniqueFocus": [
      "四升号双音准度",
      "贴码快速亮弓",
      "高把位双音敏捷"
    ],
    "accentColor": "#d97706",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vet-mazas-op36-46.json",
    "maxPolyphony": 3,
    "chordCount": 240,
    "sourceRepo": "presto.fuzzylogic.co.za/etudes",
    "popularityScore": 83,
    "names": {
      "officialZh": "E 大调第 46 号辉煌练习曲（第二册），作品 36 之 46",
      "officialEn": "Étude brillante No. 46 in E Major, Op. 36 No. 46",
      "original": "Études brillantes, Op. 36 Livre 2, No. 46",
      "originalLang": "French",
      "catalogOpus": "Op. 36 No. 46"
    },
    "year": "ca. 1832",
    "eraOrStyle": "浪漫派辉煌练习曲 · Étude brillante",
    "detailedIntro": "选自马扎斯 Op. 36 第二册《辉煌练习曲》（Études brillantes）。本谱取自 presto.fuzzylogic.co.za/etudes，E 大调 4/4 拍、共 1,269 个音符、含 240 处双音与三音和弦，结合高把位 E 弦旋律与双弦伴奏。",
    "practiceTips": [
      "四个升号的大三度与大六度双音注意微调导音与根音关系，避免高音偏刺。",
      "靠贴近琴码的清晰弓速获得明亮音色，而不是靠粗暴压弦。",
      "高把位双音与单音快速交替时保持左手掌心松弛，手指收放干脆。"
    ]
  },
  {
    "id": "vet-mazas-op36-50",
    "slug": "mazas-etude-brillante-op-36-no-50",
    "instrument": "violin",
    "titleZh": "马扎斯辉煌练习曲 Op. 36 No. 50（降 E 大调）",
    "titleEn": "Mazas Étude brillante No. 50 in E-flat Major, Op. 36 No. 50",
    "composer": "雅克·费雷奥尔·马扎斯 Jacques Féréol Mazas",
    "category": "etude",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 58,
    "tempoMarking": "Moderato",
    "timeSignature": {
      "numerator": 4,
      "denominator": 4
    },
    "keySignature": {
      "tonic": "Eb",
      "mode": "major",
      "sharps": -3,
      "labelZh": "降 E 大调 (3♭)",
      "labelEn": "E♭ Major (3♭)"
    },
    "pickupBeats": 0,
    "totalBeats": 252.1667,
    "noteCount": 1936,
    "description": "马扎斯 Op. 36 第 50 首，降 E 大调 4/4 拍，1,936 音含 811 处双音与三音和弦。",
    "techniqueFocus": [
      "三降号双音定音",
      "双声部揉弦层次",
      "长篇幅手指耐力"
    ],
    "accentColor": "#7c3aed",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vet-mazas-op36-50.json",
    "maxPolyphony": 3,
    "chordCount": 811,
    "sourceRepo": "presto.fuzzylogic.co.za/etudes",
    "popularityScore": 84,
    "names": {
      "officialZh": "降 E 大调第 50 号辉煌练习曲（第二册），作品 36 之 50",
      "officialEn": "Étude brillante No. 50 in E-flat Major, Op. 36 No. 50",
      "original": "Études brillantes, Op. 36 Livre 2, No. 50",
      "originalLang": "French",
      "catalogOpus": "Op. 36 No. 50"
    },
    "year": "ca. 1832",
    "eraOrStyle": "浪漫派复调辉煌练习曲 · Polyphonic Étude brillante",
    "detailedIntro": "选自马扎斯 Op. 36 第二册《辉煌练习曲》。本谱取自 presto.fuzzylogic.co.za/etudes，降 E 大调 4/4 拍、共 1,936 个音符、含 811 处双音与三音和弦。由于三个降号很少能依赖空弦，主要锻炼独立手型框架与双音听觉。",
    "practiceTips": [
      "脱离空弦参照时先稳固低音一指或二指位置，再用耳朵微调双音协和度。",
      "在换把和乐句间隙主动松开左手拇指，避免长时间连续双音造成酸胀。",
      "运弓贴弦平稳，重点突出高音声部旋律走向。"
    ]
  },
  {
    "id": "vet-mazas-op36-60",
    "slug": "mazas-etude-artiste-op-36-no-60",
    "instrument": "violin",
    "titleZh": "马扎斯艺术家练习曲 Op. 36 No. 60（C 大调）",
    "titleEn": "Mazas Étude d'artiste No. 60 in C Major, Op. 36 No. 60",
    "composer": "雅克·费雷奥尔·马扎斯 Jacques Féréol Mazas",
    "category": "etude",
    "difficulty": 9,
    "difficultyLabel": "9 级",
    "bpm": 76,
    "tempoMarking": "Maestoso",
    "timeSignature": {
      "numerator": 4,
      "denominator": 4
    },
    "timeSignatureChanges": [
      {
        "beat": 42.25,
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
    "pickupBeats": 2.25,
    "totalBeats": 192.25,
    "noteCount": 1216,
    "description": "马扎斯第三册《艺术家练习曲》Op. 36 第 60 首，C 大调 4/4 拍，含 447 处双音与三四音和弦。",
    "techniqueFocus": [
      "多音和弦立体滚奏",
      "纯五度横按手型",
      "主旋律声部凸显"
    ],
    "accentColor": "#e11d48",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vet-mazas-op36-60.json",
    "maxPolyphony": 4,
    "chordCount": 447,
    "sourceRepo": "presto.fuzzylogic.co.za/etudes",
    "popularityScore": 86,
    "names": {
      "officialZh": "C 大调第 60 号艺术家练习曲（第三册），作品 36 之 60",
      "officialEn": "Étude d'artiste No. 60 in C Major, Op. 36 No. 60",
      "original": "Études d'artistes, Op. 36 Livre 3, No. 60",
      "originalLang": "French",
      "catalogOpus": "Op. 36 No. 60"
    },
    "year": "ca. 1832",
    "eraOrStyle": "浪漫派艺术家音乐会练习曲 · Étude d'artiste",
    "detailedIntro": "选自马扎斯 Op. 36 第三册《艺术家练习曲》（Études d'artistes），原题注明为研习帕格尼尼作品的预备练习。本谱取自 presto.fuzzylogic.co.za/etudes，C 大调 4/4 拍、共 1,216 个音符、含 447 处双音及三四音和弦。",
    "practiceTips": [
      "连续三四音和弦时不要靠耸肩施压，借助前臂自然重力在琴码附近平稳折转。",
      "同一手指横按纯五度时将指腹放在两弦正中，微调手肘角度校准双弦音准。",
      "明确区分和弦中的主旋律音与和声衬托音，避免机械平均扫弦。"
    ]
  },
  {
    "id": "vet-wohlfahrt-op45-01",
    "slug": "wohlfahrt-etude-op-45-no-1-in-c-major",
    "instrument": "violin",
    "titleZh": "沃尔法特练习曲 Op. 45 No. 1（C 大调）",
    "titleEn": "Wohlfahrt Etude in C Major, Op. 45 No. 1",
    "composer": "弗朗茨·沃尔法特 Franz Wohlfahrt",
    "category": "etude",
    "difficulty": 2,
    "difficultyLabel": "2 级",
    "bpm": 96,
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
    "pickupBeats": 0,
    "totalBeats": 111,
    "noteCount": 217,
    "description": "沃尔法特《60 首练习曲》Op. 45 第 1 首，C 大调 4/4 拍，巩固第一把位指距与中弓分弓。",
    "techniqueFocus": [
      "自然音阶半音距",
      "中弓直线分弓",
      "四指与空弦校音"
    ],
    "accentColor": "#f59e0b",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vet-wohlfahrt-op45-01.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "presto.fuzzylogic.co.za/etudes",
    "popularityScore": 96,
    "names": {
      "popular": [
        "沃尔法特第一课",
        "Wohlfahrt No. 1"
      ],
      "officialZh": "C 大调第 1 号练习曲，作品 45 之 1",
      "officialEn": "60 Studies for the Violin, Op. 45 No. 1 in C Major",
      "original": "60 Etüden für Violine, Op. 45 Nr. 1",
      "originalLang": "German",
      "catalogOpus": "Op. 45 No. 1"
    },
    "year": "1876",
    "eraOrStyle": "德国学派初级权威教材 · Foundation Violin Etude",
    "detailedIntro": "德国小提琴教育家弗朗茨·沃尔法特于 1876 年出版的《60 首练习曲》（Op. 45）开篇。本谱取自 presto.fuzzylogic.co.za/etudes（Philipp Büttgenbach 校订公版谱），C 大调 4/4 拍、共 217 个音符，覆盖 G、D、A、E 四弦第一把位。",
    "practiceTips": [
      "记准无升降号时各弦半音紧靠位置（G 弦 2–3、D 弦 1–2、A 弦 1–2、E 弦空弦与低 1 指）。",
      "上行与下行遇到四指音（D、A、E）时多与邻弦空弦核对同度音高。",
      "对镜检查中弓往返时弓杆是否与琴码平行，小臂自然开合不向后拉肘。"
    ]
  },
  {
    "id": "vet-wohlfahrt-op45-03",
    "slug": "wohlfahrt-etude-op-45-no-3-in-g-major",
    "instrument": "violin",
    "titleZh": "沃尔法特练习曲 Op. 45 No. 3（G 大调）",
    "titleEn": "Wohlfahrt Etude in G Major, Op. 45 No. 3",
    "composer": "弗朗茨·沃尔法特 Franz Wohlfahrt",
    "category": "etude",
    "difficulty": 2,
    "difficultyLabel": "2 级",
    "bpm": 96,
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
    "pickupBeats": 0,
    "totalBeats": 60,
    "noteCount": 237,
    "description": "沃尔法特 Op. 45 第 3 首，G 大调 2/4 拍，共 237 音，练习分解和弦保留指与平滑换弦。",
    "techniqueFocus": [
      "分解和弦保留指",
      "四弦右肘高度",
      "G 大调升 F 定位"
    ],
    "accentColor": "#eab308",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vet-wohlfahrt-op45-03.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "presto.fuzzylogic.co.za/etudes",
    "popularityScore": 87,
    "names": {
      "officialZh": "G 大调第 3 号练习曲，作品 45 之 3",
      "officialEn": "60 Studies for the Violin, Op. 45 No. 3 in G Major",
      "original": "60 Etüden für Violine, Op. 45 Nr. 3",
      "originalLang": "German",
      "catalogOpus": "Op. 45 No. 3"
    },
    "year": "1876",
    "eraOrStyle": "德国学派初级权威教材 · Foundation Violin Etude",
    "detailedIntro": "选自沃尔法特《60 首练习曲》（Op. 45，1876 年）。本谱取自 presto.fuzzylogic.co.za/etudes，G 大调 2/4 拍、共 237 个音符，通过轻快的分解三和弦训练手指成组保留与右手肘跨四弦升降。",
    "practiceTips": [
      "已按下的手指若不妨碍下一音发声就暂留弦上作为支点，有助于稳定手型音准。",
      "换弦前提前半个音微调右手肘高度，避免临时甩手腕撞击邻弦。",
      "核对 D 弦高二指 F♯ 与 E 弦一指 F♯ 的纯八度关系。"
    ]
  },
  {
    "id": "vet-wohlfahrt-op45-28",
    "slug": "wohlfahrt-etude-op-45-no-28-in-g-major",
    "instrument": "violin",
    "titleZh": "沃尔法特练习曲 Op. 45 No. 28（G 大调）",
    "titleEn": "Wohlfahrt Etude in G Major, Op. 45 No. 28",
    "composer": "弗朗茨·沃尔法特 Franz Wohlfahrt",
    "category": "etude",
    "difficulty": 4,
    "difficultyLabel": "4 级",
    "bpm": 96,
    "tempoMarking": "Moderato",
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
    "pickupBeats": 0,
    "totalBeats": 191,
    "noteCount": 378,
    "description": "沃尔法特 Op. 45 第 28 首，G 大调 4/4 拍，378 音含 88 处第一把位双音、三音与四音和弦。",
    "techniqueFocus": [
      "二加二和弦折奏",
      "指尖高拱防碰弦",
      "双弦等分弓压"
    ],
    "accentColor": "#d97706",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vet-wohlfahrt-op45-28.json",
    "maxPolyphony": 4,
    "chordCount": 88,
    "sourceRepo": "presto.fuzzylogic.co.za/etudes",
    "popularityScore": 89,
    "names": {
      "officialZh": "G 大调第 28 号和弦练习曲，作品 45 之 28",
      "officialEn": "60 Studies for the Violin, Op. 45 No. 28 in G Major",
      "original": "60 Etüden für Violine, Op. 45 Nr. 28",
      "originalLang": "German",
      "catalogOpus": "Op. 45 No. 28"
    },
    "year": "1876",
    "eraOrStyle": "德国学派双音与和弦启蒙教材 · First-Position Chord Etude",
    "detailedIntro": "沃尔法特 Op. 45 第一册尾声的多音和弦入门练习曲。本谱取自 presto.fuzzylogic.co.za/etudes，G 大调 4/4 拍、共 378 个音符、含 88 处双音及三四音和弦，充分利用 G 大调空弦共鸣在第一把位引入多弦演奏。",
    "practiceTips": [
      "三四音和弦折奏先稳贴低音两弦起弓，再顺滑滚向高音两弦，避免卡在中间弦。",
      "按弦手指第一关节竖直立起成拱形，防止指腹塌陷碰哑旁边空弦。",
      "慢速借助空弦逐组校准三度、四度与六度音准。"
    ]
  },
  {
    "id": "vet-wohlfahrt-op45-31",
    "slug": "wohlfahrt-etude-op-45-no-31-in-c-major",
    "instrument": "violin",
    "titleZh": "沃尔法特练习曲 Op. 45 No. 31（C 大调）",
    "titleEn": "Wohlfahrt Etude in C Major, Op. 45 No. 31",
    "composer": "弗朗茨·沃尔法特 Franz Wohlfahrt",
    "category": "etude",
    "difficulty": 3,
    "difficultyLabel": "3 级",
    "bpm": 96,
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
    "pickupBeats": 0,
    "totalBeats": 159,
    "noteCount": 313,
    "description": "沃尔法特 Op. 45 第 31 首，C 大调 4/4 拍，第二册开篇，全程固定在第三把位演奏。",
    "techniqueFocus": [
      "固定第三把位",
      "空弦八度校音",
      "触弦点适应短弦"
    ],
    "accentColor": "#ea580c",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vet-wohlfahrt-op45-31.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "presto.fuzzylogic.co.za/etudes",
    "popularityScore": 88,
    "names": {
      "popular": [
        "沃尔法特第31课（第三把位第一课）"
      ],
      "officialZh": "C 大调第 31 号练习曲，作品 45 之 31",
      "officialEn": "60 Studies for the Violin, Op. 45 No. 31 in C Major",
      "original": "60 Etüden für Violine, Op. 45 Nr. 31",
      "originalLang": "German",
      "catalogOpus": "Op. 45 No. 31"
    },
    "year": "1876",
    "eraOrStyle": "德国学派第三把位核心教材 · Third-Position Etude",
    "detailedIntro": "沃尔法特 Op. 45 第二册（第 31–60 首）开篇曲目。本谱取自 presto.fuzzylogic.co.za/etudes，C 大调 4/4 拍、共 313 个音符，全程保持在第三把位，帮助学习者在不急于跳把的情况下熟悉四弦新音位。",
    "practiceTips": [
      "善用第三把位一指与空弦的八度关系校音：D 弦一指 G4 对 G 空弦，A 弦一指 D5 对 D 空弦，E 弦一指 A5 对 A 空弦。",
      "左手腕保持平直自然，避免掌根死顶琴肩影响手指活动。",
      "第三把位有效弦长较短，触弦点可略向琴码移动以保持音色清晰结实。"
    ]
  },
  {
    "id": "vet-wohlfahrt-op45-53",
    "slug": "wohlfahrt-etude-op-45-no-53-in-b-flat-major",
    "instrument": "violin",
    "titleZh": "沃尔法特练习曲 Op. 45 No. 53（降 B 大调）",
    "titleEn": "Wohlfahrt Etude in B-flat Major, Op. 45 No. 53",
    "composer": "弗朗茨·沃尔法特 Franz Wohlfahrt",
    "category": "etude",
    "difficulty": 5,
    "difficultyLabel": "5 级",
    "bpm": 76,
    "tempoMarking": "Andante",
    "timeSignature": {
      "numerator": 4,
      "denominator": 4
    },
    "keySignature": {
      "tonic": "Bb",
      "mode": "major",
      "sharps": -2,
      "labelZh": "降 B 大调 (2♭)",
      "labelEn": "B♭ Major (2♭)"
    },
    "pickupBeats": 0,
    "totalBeats": 125,
    "noteCount": 176,
    "description": "沃尔法特 Op. 45 第 53 首，降 B 大调 4/4 拍行板，176 音含 80 处三度与六度双音。",
    "techniqueFocus": [
      "三六度双音准度",
      "双音共弦滑移",
      "慢板双弦平稳"
    ],
    "accentColor": "#c2410c",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vet-wohlfahrt-op45-53.json",
    "maxPolyphony": 2,
    "chordCount": 80,
    "sourceRepo": "presto.fuzzylogic.co.za/etudes",
    "popularityScore": 84,
    "names": {
      "officialZh": "降 B 大调第 53 号双音练习曲，作品 45 之 53",
      "officialEn": "60 Studies for the Violin, Op. 45 No. 53 in B-flat Major",
      "original": "60 Etüden für Violine, Op. 45 Nr. 53",
      "originalLang": "German",
      "catalogOpus": "Op. 45 No. 53"
    },
    "year": "1876",
    "eraOrStyle": "德国学派中级双音教材 · Intermediate Double-Stop Etude",
    "detailedIntro": "选自沃尔法特 Op. 45 第二册。本谱取自 presto.fuzzylogic.co.za/etudes，降 B 大调 4/4 拍、共 176 个音符、含 80 处双音，以舒缓的行板速度练习一至三把位之间的三度与六度双音衔接。",
    "practiceTips": [
      "先分别拉准每组双音的低音和高音，再合并倾听是否融合无拍音。",
      "六度双音换指时保留留在同弦上的手指轻滑过渡，避免两指同时抬空。",
      "右手手腕放松平稳，让弓毛均匀贴住两根琴弦。"
    ]
  },
  {
    "id": "vet-wohlfahrt-op45-59",
    "slug": "wohlfahrt-etude-op-45-no-59-in-g-major",
    "instrument": "violin",
    "titleZh": "沃尔法特练习曲 Op. 45 No. 59（G 大调）",
    "titleEn": "Wohlfahrt Etude in G Major, Op. 45 No. 59",
    "composer": "弗朗茨·沃尔法特 Franz Wohlfahrt",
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
      "tonic": "G",
      "mode": "major",
      "sharps": 1,
      "labelZh": "G 大调 (1♯)",
      "labelEn": "G Major (1♯)"
    },
    "pickupBeats": 0,
    "totalBeats": 155,
    "noteCount": 667,
    "description": "沃尔法特 Op. 45 第 59 首，G 大调 4/4 拍，667 音含 164 处跨把位双音与十六分走句。",
    "techniqueFocus": [
      "跨把位双音连贯",
      "单双音快速切换",
      "长篇幅平稳呼吸"
    ],
    "accentColor": "#b45309",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vet-wohlfahrt-op45-59.json",
    "maxPolyphony": 2,
    "chordCount": 164,
    "sourceRepo": "presto.fuzzylogic.co.za/etudes",
    "popularityScore": 83,
    "names": {
      "officialZh": "G 大调第 59 号双音练习曲，作品 45 之 59",
      "officialEn": "60 Studies for the Violin, Op. 45 No. 59 in G Major",
      "original": "60 Etüden für Violine, Op. 45 Nr. 59",
      "originalLang": "German",
      "catalogOpus": "Op. 45 No. 59"
    },
    "year": "1876",
    "eraOrStyle": "德国学派中级总结性双音教材 · Intermediate Double-Stop Etude",
    "detailedIntro": "沃尔法特 Op. 45 第二册尾声的总结性练习曲。本谱取自 presto.fuzzylogic.co.za/etudes，G 大调 4/4 拍、共 667 个音符、含 164 处双音，将第一与第三把位切换、双音和声与十六分音符走句结合在一起。",
    "practiceTips": [
      "单音走句即将进入双音前半拍，提前将另一声部的手指准备在弦上方。",
      "利用 G 大调空弦泛音检验一、三把位切换后的归位音准。",
      "乐曲较长时保持双肩下沉，以平稳呼吸推进节奏。"
    ]
  },
  {
    "id": "vet-kayser-op20-01",
    "slug": "kayser-etude-op-20-no-1-in-c-major",
    "instrument": "violin",
    "titleZh": "开塞练习曲 Op. 20 No. 1（C 大调）",
    "titleEn": "Kayser Etude No. 1 in C Major, Op. 20 No. 1",
    "composer": "海因里希·恩斯特·开塞 Heinrich Ernst Kayser",
    "category": "etude",
    "difficulty": 3,
    "difficultyLabel": "3 级",
    "bpm": 126,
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
    "pickupBeats": 0,
    "totalBeats": 151,
    "noteCount": 297,
    "description": "开塞《36 首练习曲》Op. 20 第 1 首，C 大调 4/4 拍，重点训练大分弓与跨弦分解和弦。",
    "techniqueFocus": [
      "宽广饱满大分弓",
      "跨弦分解和弦",
      "前臂与手腕延展"
    ],
    "accentColor": "#0891b2",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vet-kayser-op20-01.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "presto.fuzzylogic.co.za/etudes",
    "popularityScore": 95,
    "names": {
      "popular": [
        "开塞第一课",
        "Kayser No. 1"
      ],
      "officialZh": "C 大调第 1 号练习曲，作品 20 之 1",
      "officialEn": "36 Elementary and Progressive Etudes, Op. 20 No. 1 in C Major",
      "original": "36 Etüden für Violine, Op. 20 Nr. 1",
      "originalLang": "German",
      "catalogOpus": "Op. 20 No. 1"
    },
    "year": "1848",
    "eraOrStyle": "德国学派三大基础教材之一 · Classic Conservatory Etude",
    "detailedIntro": "海因里希·恩斯特·开塞于 1848 年出版的《36 首初、中级渐进小提琴练习曲》（Op. 20）开篇。本谱取自 presto.fuzzylogic.co.za/etudes，C 大调 4/4 拍、共 297 个音符，以 E5–G5–E5–C5 分解和弦型贯穿四弦。",
    "practiceTips": [
      "大胆用开上半弓或三分之二全弓，让小臂舒展推拉，不要局促在几厘米弓段内。",
      "下行跨弦音阶中低音弦上的手指需提前于弓毛落稳。",
      "可配合两音一连、四音一连及顿弓变奏练习，提升弓法适应力。"
    ]
  },
  {
    "id": "vet-kayser-op20-07",
    "slug": "kayser-etude-op-20-no-7-in-b-flat-major",
    "instrument": "violin",
    "titleZh": "开塞练习曲 Op. 20 No. 7（降 B 大调）",
    "titleEn": "Kayser Etude No. 7 in B-flat Major, Op. 20 No. 7",
    "composer": "海因里希·恩斯特·开塞 Heinrich Ernst Kayser",
    "category": "etude",
    "difficulty": 4,
    "difficultyLabel": "4 级",
    "bpm": 120,
    "tempoMarking": "Allegro",
    "timeSignature": {
      "numerator": 4,
      "denominator": 4
    },
    "keySignature": {
      "tonic": "Bb",
      "mode": "major",
      "sharps": -2,
      "labelZh": "降 B 大调 (2♭)",
      "labelEn": "B♭ Major (2♭)"
    },
    "pickupBeats": 0,
    "totalBeats": 253,
    "noteCount": 488,
    "description": "开塞 Op. 20 第 7 首，降 B 大调 4/4 拍，488 音含 13 处双音及三四音柱式和弦。",
    "techniqueFocus": [
      "三四音柱式和弦",
      "两降号低指手架",
      "和弦后弓段衔接"
    ],
    "accentColor": "#0284c7",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vet-kayser-op20-07.json",
    "maxPolyphony": 4,
    "chordCount": 13,
    "sourceRepo": "presto.fuzzylogic.co.za/etudes",
    "popularityScore": 84,
    "names": {
      "officialZh": "降 B 大调第 7 号练习曲，作品 20 之 7",
      "officialEn": "36 Elementary and Progressive Etudes, Op. 20 No. 7 in B-flat Major",
      "original": "36 Etüden für Violine, Op. 20 Nr. 7",
      "originalLang": "German",
      "catalogOpus": "Op. 20 No. 7"
    },
    "year": "1848",
    "eraOrStyle": "德国学派经典进阶教材 · Classic Conservatory Etude",
    "detailedIntro": "选自开塞《36 首练习曲》（Op. 20，1848 年）。本谱取自 presto.fuzzylogic.co.za/etudes，降 B 大调 4/4 拍、共 488 个音符、含 13 处多音和弦，将柱式和弦重音与十六分音符走句结合。",
    "practiceTips": [
      "留意降 B 大调 A 弦低一指 B♭ 与 E 弦低一指 F 的后退位置，避免整个手型偏高。",
      "下弓四音和弦后顺势停在上半弓接十六分音符分弓，无需每次抢回弓根。",
      "十六分音符走句保持拍速稳定，和弦重音干脆不拖拍。"
    ]
  },
  {
    "id": "vet-kayser-op20-14",
    "slug": "kayser-etude-op-20-no-14-in-e-flat-major",
    "instrument": "violin",
    "titleZh": "开塞练习曲 Op. 20 No. 14（降 E 大调）",
    "titleEn": "Kayser Etude No. 14 in E-flat Major, Op. 20 No. 14",
    "composer": "海因里希·恩斯特·开塞 Heinrich Ernst Kayser",
    "category": "etude",
    "difficulty": 5,
    "difficultyLabel": "5 级",
    "bpm": 96,
    "tempoMarking": "Allegro energico",
    "timeSignature": {
      "numerator": 4,
      "denominator": 4
    },
    "keySignature": {
      "tonic": "Eb",
      "mode": "major",
      "sharps": -3,
      "labelZh": "降 E 大调 (3♭)",
      "labelEn": "E♭ Major (3♭)"
    },
    "pickupBeats": 1,
    "totalBeats": 272,
    "noteCount": 597,
    "description": "开塞 Op. 20 第 14 首，降 E 大调 4/4 拍，597 音含 14 处双音与三音和弦，练习三降号换把。",
    "techniqueFocus": [
      "三降号精准换把",
      "三音和弦厚重感",
      "长连与分弓对比"
    ],
    "accentColor": "#0e7490",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vet-kayser-op20-14.json",
    "maxPolyphony": 3,
    "chordCount": 14,
    "sourceRepo": "presto.fuzzylogic.co.za/etudes",
    "popularityScore": 82,
    "names": {
      "officialZh": "降 E 大调第 14 号练习曲，作品 20 之 14",
      "officialEn": "36 Elementary and Progressive Etudes, Op. 20 No. 14 in E-flat Major",
      "original": "36 Etüden für Violine, Op. 20 Nr. 14",
      "originalLang": "German",
      "catalogOpus": "Op. 20 No. 14"
    },
    "year": "1848",
    "eraOrStyle": "德国学派经典进阶教材 · Classic Conservatory Etude",
    "detailedIntro": "选自开塞《36 首练习曲》（Op. 20）。本谱取自 presto.fuzzylogic.co.za/etudes，降 E 大调 4/4 拍、共 597 个音符、含 14 处双音与三音和弦，在三个降号调性下训练换把音准与和弦发音。",
    "practiceTips": [
      "一至三把位切换时以一指半音关系为参照，防止 A♭ 与 B♭ 音高游移。",
      "三音和弦折奏时借助前臂自然重量，拉出饱满而非尖锐的音响。",
      "利用长连弓与分弓交替拉开强弱层次。"
    ]
  },
  {
    "id": "vet-kayser-op20-18",
    "slug": "kayser-etude-op-20-no-18-in-g-major",
    "instrument": "violin",
    "titleZh": "开塞练习曲 Op. 20 No. 18（G 大调）",
    "titleEn": "Kayser Etude No. 18 in G Major, Op. 20 No. 18",
    "composer": "海因里希·恩斯特·开塞 Heinrich Ernst Kayser",
    "category": "etude",
    "difficulty": 5,
    "difficultyLabel": "5 级",
    "bpm": 100,
    "tempoMarking": "Allegro",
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
    "pickupBeats": 0,
    "totalBeats": 221,
    "noteCount": 625,
    "description": "开塞 Op. 20 第 18 首，G 大调 4/4 拍，625 音含 12 处双音与四音和弦，音域直达 E6。",
    "techniqueFocus": [
      "四弦 G 大调和弦",
      "一至五把位换把",
      "跨四弦右肘控制"
    ],
    "accentColor": "#155e75",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vet-kayser-op20-18.json",
    "maxPolyphony": 4,
    "chordCount": 12,
    "sourceRepo": "presto.fuzzylogic.co.za/etudes",
    "popularityScore": 83,
    "names": {
      "officialZh": "G 大调第 18 号练习曲，作品 20 之 18",
      "officialEn": "36 Elementary and Progressive Etudes, Op. 20 No. 18 in G Major",
      "original": "36 Etüden für Violine, Op. 20 Nr. 18",
      "originalLang": "German",
      "catalogOpus": "Op. 20 No. 18"
    },
    "year": "1848",
    "eraOrStyle": "德国学派经典进阶教材 · Classic Conservatory Etude",
    "detailedIntro": "开塞《36 首练习曲》前半册第 18 首。本谱取自 presto.fuzzylogic.co.za/etudes，G 大调 4/4 拍、共 625 个音符、含 12 处双音与四音和弦，音域贯穿 G3 空弦到高把位 E6。",
    "practiceTips": [
      "四弦 G 大调和弦借助宽松横向弓速即可激发充分共鸣，避免猛砸琴弦。",
      "从第一把位向三、五把位上行时左手拇指提前解锁跟随，防止滞留低把位。",
      "跨四弦下行回到 G 弦时保持右肘平稳下降，防止出现砸弦重音。"
    ]
  },
  {
    "id": "vet-kayser-op20-20",
    "slug": "kayser-etude-op-20-no-20-in-g-major",
    "instrument": "violin",
    "titleZh": "开塞练习曲 Op. 20 No. 20（G 大调）",
    "titleEn": "Kayser Etude No. 20 in G Major, Op. 20 No. 20",
    "composer": "海因里希·恩斯特·开塞 Heinrich Ernst Kayser",
    "category": "etude",
    "difficulty": 6,
    "difficultyLabel": "6 级",
    "bpm": 88,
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
    "pickupBeats": 0,
    "totalBeats": 170.5,
    "noteCount": 455,
    "description": "开塞 Op. 20 第 20 首，G 大调 2/4 拍，455 音含 142 处双音及三四音和弦。",
    "techniqueFocus": [
      "密集双音手架",
      "双音分连弓切换",
      "纯五度横按技巧"
    ],
    "accentColor": "#1e40af",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vet-kayser-op20-20.json",
    "maxPolyphony": 4,
    "chordCount": 142,
    "sourceRepo": "presto.fuzzylogic.co.za/etudes",
    "popularityScore": 89,
    "names": {
      "popular": [
        "开塞第20课（双音专修）"
      ],
      "officialZh": "G 大调第 20 号双音与和弦练习曲，作品 20 之 20",
      "officialEn": "36 Elementary and Progressive Etudes, Op. 20 No. 20 in G Major",
      "original": "36 Etüden für Violine, Op. 20 Nr. 20",
      "originalLang": "German",
      "catalogOpus": "Op. 20 No. 20"
    },
    "year": "1848",
    "eraOrStyle": "德国学派双音核心教材 · Classic Double-Stop Etude",
    "detailedIntro": "开塞《36 首练习曲》中双音与和弦较为集中的一课。本谱取自 presto.fuzzylogic.co.za/etudes，G 大调 2/4 拍、共 455 个音符、含 142 处双音及三四音和弦，为后续马扎斯与克莱采尔双音打基础。",
    "practiceTips": [
      "连续双音分组慢练，确认左手两指同时落弦，消除先后落指造成的杂音。",
      "2/4 拍双音分弓使用中下弓自然弹性贴合双弦平面，保持发音利落。",
      "纯五度横按时微调手指触弦角度，让两根弦同时按实。"
    ]
  },
  {
    "id": "vet-kayser-op20-36",
    "slug": "kayser-etude-op-20-no-36-in-c-major",
    "instrument": "violin",
    "titleZh": "开塞练习曲 Op. 20 No. 36（C 大调）",
    "titleEn": "Kayser Etude No. 36 in C Major, Op. 20 No. 36",
    "composer": "海因里希·恩斯特·开塞 Heinrich Ernst Kayser",
    "category": "etude",
    "difficulty": 6,
    "difficultyLabel": "6 级",
    "bpm": 108,
    "tempoMarking": "Allegro assai",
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
    "pickupBeats": 0,
    "totalBeats": 125,
    "noteCount": 485,
    "description": "开塞 Op. 20 第 36 首终曲，C 大调 4/4 拍，485 音，涵盖三八度音阶琶音并以四音和弦收尾。",
    "techniqueFocus": [
      "全指板快速音阶",
      "高把位清晰发音",
      "四弦终止和弦"
    ],
    "accentColor": "#1d4ed8",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vet-kayser-op20-36.json",
    "maxPolyphony": 4,
    "chordCount": 1,
    "sourceRepo": "presto.fuzzylogic.co.za/etudes",
    "popularityScore": 86,
    "names": {
      "popular": [
        "开塞最后一课（第36课）"
      ],
      "officialZh": "C 大调第 36 号练习曲，作品 20 之 36",
      "officialEn": "36 Elementary and Progressive Etudes, Op. 20 No. 36 in C Major",
      "original": "36 Etüden für Violine, Op. 20 Nr. 36",
      "originalLang": "German",
      "catalogOpus": "Op. 20 No. 36"
    },
    "year": "1848",
    "eraOrStyle": "德国学派总结性毕业教材 · Capstone Conservatory Etude",
    "detailedIntro": "开塞《36 首练习曲》（Op. 20）最后一首，回到开卷的 C 大调。本谱取自 presto.fuzzylogic.co.za/etudes，4/4 拍、共 485 个音符，贯穿 G3 空弦到高把位 E6，末尾以 1 处四音柱式和弦收束。",
    "practiceTips": [
      "三八度上行音阶与琶音换把时左手拇指全程放松跟随，避免高把位夹紧琴颈。",
      "冲向 E 弦高把位时弓毛贴近琴码并保持均匀弓速，保证高音清澈稳定。",
      "结尾四音和弦留足弓长从容滚奏，音色饱满。"
    ]
  },
  {
    "id": "vet-sitt-op32-01",
    "slug": "sitt-etude-op-32-no-1-in-c-major",
    "instrument": "violin",
    "titleZh": "西特练习曲 Op. 32 No. 1（C 大调）",
    "titleEn": "Hans Sitt Etude in C Major, Op. 32 No. 1",
    "composer": "汉斯·西特 Hans Sitt",
    "category": "etude",
    "difficulty": 2,
    "difficultyLabel": "2 级",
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
    "pickupBeats": 0,
    "totalBeats": 272,
    "noteCount": 229,
    "description": "汉斯·西特《100 首练习曲》Op. 32 第 1 首，C 大调 4/4 拍，重点练习第一把位连弓与弓段分配。",
    "techniqueFocus": [
      "长连弓弓段等分",
      "第一把位半音距",
      "圆弧连弓换弦"
    ],
    "accentColor": "#14b8a6",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vet-sitt-op32-01.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "presto.fuzzylogic.co.za/etudes",
    "popularityScore": 86,
    "names": {
      "officialZh": "C 大调第 1 号练习曲（第一册），作品 32 之 1",
      "officialEn": "100 Etudes for Violin, Op. 32 Book 1, No. 1 in C Major",
      "original": "100 Etüden für Violine, Op. 32 Heft 1, Nr. 1",
      "originalLang": "German",
      "catalogOpus": "Op. 32 No. 1"
    },
    "year": "1890",
    "eraOrStyle": "莱比锡学派系统教学名篇 · Leipzig School Etude",
    "detailedIntro": "莱比锡音乐学院教授汉斯·西特于 1890 年编撰的《100 首小提琴练习曲》（Op. 32）第一册开篇。本谱取自 presto.fuzzylogic.co.za/etudes，C 大调 4/4 拍、共 229 个音符，侧重第一把位连弓呼吸与均匀弓速。",
    "practiceTips": [
      "一弓连拉四音或八音时将弓长心理等分，避免前半弓用弓过多导致后半弓局促。",
      "连弓内换弦时右臂走平滑弧线，提前过渡手腕和肘部平面。",
      "保持左手指尖圆润站立，让 E–F、B–C 半音准确贴靠。"
    ]
  },
  {
    "id": "vet-sitt-op32-06",
    "slug": "sitt-etude-op-32-no-6-in-g-major",
    "instrument": "violin",
    "titleZh": "西特练习曲 Op. 32 No. 6（G 大调）",
    "titleEn": "Hans Sitt Etude in G Major, Op. 32 No. 6",
    "composer": "汉斯·西特 Hans Sitt",
    "category": "etude",
    "difficulty": 3,
    "difficultyLabel": "3 级",
    "bpm": 100,
    "tempoMarking": "Allegro moderato",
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
    "pickupBeats": 0,
    "totalBeats": 233,
    "noteCount": 468,
    "description": "西特 Op. 32 第 6 首，G 大调 4/4 拍，468 音第一把位十六分跑动，结尾含 1 处四音和弦。",
    "techniqueFocus": [
      "快速四弦穿梭",
      "四指与空弦统一",
      "结尾四音和弦"
    ],
    "accentColor": "#0d9488",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vet-sitt-op32-06.json",
    "maxPolyphony": 4,
    "chordCount": 1,
    "sourceRepo": "presto.fuzzylogic.co.za/etudes",
    "popularityScore": 81,
    "names": {
      "officialZh": "G 大调第 6 号练习曲（第一册），作品 32 之 6",
      "officialEn": "100 Etudes for Violin, Op. 32 Book 1, No. 6 in G Major",
      "original": "100 Etüden für Violine, Op. 32 Heft 1, Nr. 6",
      "originalLang": "German",
      "catalogOpus": "Op. 32 No. 6"
    },
    "year": "1890",
    "eraOrStyle": "莱比锡学派系统教学名篇 · Leipzig School Etude",
    "detailedIntro": "选自汉斯·西特《100 首练习曲》（Op. 32，1890 年）第一册。本谱取自 presto.fuzzylogic.co.za/etudes，G 大调 4/4 拍、共 468 个音符，全程覆盖第一把位四根琴弦，终点以 1 处四音 G 大调和弦收尾。",
    "practiceTips": [
      "十六分音符频繁换弦时缩小右臂摆动幅度，贴近相邻两弦交界平面。",
      "遇到 D、A、E 音时合理搭配四指与空弦，使四指音色与空弦保持一致。",
      "收尾四音和弦先贴稳 G、D 弦再顺滑滚向 A、E 弦。"
    ]
  },
  {
    "id": "vet-sitt-op32-21",
    "slug": "sitt-etude-op-32-no-21-second-position",
    "instrument": "violin",
    "titleZh": "西特练习曲 Op. 32 No. 21（C 大调）",
    "titleEn": "Hans Sitt Etude in C Major, Op. 32 No. 21",
    "composer": "汉斯·西特 Hans Sitt",
    "category": "etude",
    "difficulty": 4,
    "difficultyLabel": "4 级",
    "bpm": 100,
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
    "pickupBeats": 0,
    "totalBeats": 256,
    "noteCount": 450,
    "description": "西特 Op. 32 第二册第 21 首，C 大调 4/4 拍，450 音，全程固定在第二把位练习。",
    "techniqueFocus": [
      "固定第二把位",
      "三指与空弦校音",
      "偶把位读谱直觉"
    ],
    "accentColor": "#0f766e",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vet-sitt-op32-21.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "presto.fuzzylogic.co.za/etudes",
    "popularityScore": 84,
    "names": {
      "popular": [
        "西特第二册第一课（第二把位专修）"
      ],
      "officialZh": "C 大调第 21 号练习曲（第二册），作品 32 之 21",
      "officialEn": "100 Etudes for Violin, Op. 32 Book 2, No. 21 in C Major",
      "original": "100 Etüden für Violine, Op. 32 Heft 2, Nr. 21",
      "originalLang": "German",
      "catalogOpus": "Op. 32 No. 21"
    },
    "year": "1890",
    "eraOrStyle": "莱比锡学派把位专修名篇 · Second-Position Etude",
    "detailedIntro": "汉斯·西特《100 首练习曲》（Op. 32）第二册开篇，专攻第二把位。本谱取自 presto.fuzzylogic.co.za/etudes，C 大调 4/4 拍、共 450 个音符，一指固定于 G 弦 B3、D 弦 F4、A 弦 C5、E 弦 G5。",
    "practiceTips": [
      "牢记第二把位同度校音点：G 弦三指 D4 对 D 空弦、D 弦三指 A4 对 A 空弦、A 弦三指 E5 对 E 空弦。",
      "D 弦一指 F4、A 弦一指 C5 与二指（G4、D5）之间是全音，切忌沿用第一把位窄距。",
      "左手拇指置于第一与第三把位之间，掌根不要贴靠琴肩。"
    ]
  },
  {
    "id": "vet-sitt-op32-41",
    "slug": "sitt-etude-op-32-no-41-shifting",
    "instrument": "violin",
    "titleZh": "西特练习曲 Op. 32 No. 41（C 大调）",
    "titleEn": "Hans Sitt Etude in C Major, Op. 32 No. 41",
    "composer": "汉斯·西特 Hans Sitt",
    "category": "etude",
    "difficulty": 5,
    "difficultyLabel": "5 级",
    "bpm": 112,
    "tempoMarking": "Moderato",
    "timeSignature": {
      "numerator": 2,
      "denominator": 2
    },
    "keySignature": {
      "tonic": "C",
      "mode": "major",
      "sharps": 0,
      "labelZh": "C 大调",
      "labelEn": "C Major"
    },
    "pickupBeats": 0,
    "totalBeats": 256,
    "noteCount": 245,
    "description": "西特 Op. 32 第三册第 41 首，C 大调 2/2 拍，245 音，系统练习第一至第五把位换把。",
    "techniqueFocus": [
      "导引指顺滑换把",
      "换把减压与收弓",
      "低把位拇指回领"
    ],
    "accentColor": "#115e59",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vet-sitt-op32-41.json",
    "maxPolyphony": 2,
    "chordCount": 1,
    "sourceRepo": "presto.fuzzylogic.co.za/etudes",
    "popularityScore": 83,
    "names": {
      "popular": [
        "西特第三册第一课（换把专修）"
      ],
      "officialZh": "C 大调第 41 号练习曲（第三册），作品 32 之 41",
      "officialEn": "100 Etudes for Violin, Op. 32 Book 3, No. 41 in C Major",
      "original": "100 Etüden für Violine, Op. 32 Heft 3, Nr. 41",
      "originalLang": "German",
      "catalogOpus": "Op. 32 No. 41"
    },
    "year": "1890",
    "eraOrStyle": "莱比锡学派换把专修名篇 · Position-Shifting Etude",
    "detailedIntro": "汉斯·西特《100 首练习曲》（Op. 32）第三册（第 41–60 首）开篇，专门训练跨把位换把。本谱取自 presto.fuzzylogic.co.za/etudes，C 大调 2/2 拍、共 245 个音符，串联第一至第五把位并以 1 处双音收束。",
    "practiceTips": [
      "上行换把前手指轻浮减压至接近泛音状态，由小臂平稳推送到位后再按实。",
      "下行回低把位时大拇指提前微松引路，防止手掌卡滞造成落点偏高。",
      "换把瞬间右手微收一点弓压，待目标音落稳后恢复饱满弓速。"
    ]
  },
  {
    "id": "vet-dont-op37-01",
    "slug": "dont-etude-op-37-no-1-in-e-flat-major",
    "instrument": "violin",
    "titleZh": "顿特预备练习曲 Op. 37 No. 1（降 E 大调）",
    "titleEn": "Jakob Dont Preparatory Exercise in E-flat Major, Op. 37 No. 1",
    "composer": "雅各布·顿特 Jakob Dont",
    "category": "etude",
    "difficulty": 6,
    "difficultyLabel": "6 级",
    "bpm": 88,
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
    "pickupBeats": 0,
    "totalBeats": 152,
    "noteCount": 582,
    "description": "顿特预备练习曲 Op. 37 第 1 首，降 E 大调 3/4 拍，完整 51 小节，专攻整小节长连弓。",
    "techniqueFocus": [
      "整小节长连弓",
      "三降号保留指",
      "柔和换弦连接"
    ],
    "accentColor": "#6366f1",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vet-dont-op37-01.json",
    "maxPolyphony": 2,
    "chordCount": 4,
    "sourceRepo": "lemonzi/caprice-studio",
    "popularityScore": 86,
    "names": {
      "popular": [
        "小顿特第一课",
        "Dont Op. 37 No. 1"
      ],
      "officialZh": "降 E 大调第 1 号练习曲（选自《克莱采尔与罗德预备练习曲 24 首》Op. 37）",
      "officialEn": "24 Preparatory Exercises to Kreutzer and Rode, Op. 37 No. 1 in E-flat Major",
      "original": "24 Vorübungen zu Kreutzer’s und Rode’s Etüden, Op. 37 Nr. 1",
      "originalLang": "German",
      "catalogOpus": "Op. 37 No. 1"
    },
    "year": "1852",
    "eraOrStyle": "维也纳学派克莱采尔预备教材 · Viennese Violin School Etude",
    "detailedIntro": "维也纳小提琴教师雅各布·顿特于 1852 年出版的《24 首预备练习曲》（Op. 37，常称小顿特）开篇。本谱据 G. Schirmer 1902 年公版原谱（lemonzi/caprice-studio 收录），降 E 大调 3/4 拍、完整 51 小节、582 个音符、含 4 处双音。",
    "practiceTips": [
      "一弓连拉整小节十二个十六分音符时，前四音务必省弓，保持均匀贴弦滑行。",
      "跨弦分解和弦尽量保留左手手指，减少多余抬指造成的断层与杂音。",
      "留意向降 B 大调与 c 小调转折时的导音变化，维持圆润均衡的音色。"
    ]
  },
  {
    "id": "vet-dont-op37-19",
    "slug": "dont-etude-op-37-no-19-in-d-minor",
    "instrument": "violin",
    "titleZh": "顿特预备练习曲 Op. 37 No. 19（d 小调）",
    "titleEn": "Jakob Dont Preparatory Exercise in D Minor, Op. 37 No. 19",
    "composer": "雅各布·顿特 Jakob Dont",
    "category": "etude",
    "difficulty": 7,
    "difficultyLabel": "7 级",
    "bpm": 66,
    "tempoMarking": "Andante",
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
    "pickupBeats": 0,
    "totalBeats": 130,
    "noteCount": 511,
    "description": "顿特 Op. 37 第 19 首，d 小调 4/4 拍行板，完整 33 小节含 253 处复调双音。",
    "techniqueFocus": [
      "三六度双音连接",
      "小调导音与挂留",
      "双音八字形换弓"
    ],
    "accentColor": "#4f46e5",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vet-dont-op37-19.json",
    "maxPolyphony": 2,
    "chordCount": 253,
    "sourceRepo": "lemonzi/caprice-studio",
    "popularityScore": 83,
    "names": {
      "popular": [
        "小顿特第19课（双音专修）"
      ],
      "officialZh": "d 小调第 19 号双音练习曲，作品 37 之 19",
      "officialEn": "24 Preparatory Exercises to Kreutzer and Rode, Op. 37 No. 19 in D Minor",
      "original": "24 Vorübungen zu Kreutzer’s und Rode’s Etüden, Op. 37 Nr. 19",
      "originalLang": "German",
      "catalogOpus": "Op. 37 No. 19"
    },
    "year": "1852",
    "eraOrStyle": "维也纳学派复调双音教材 · Polyphonic Double-Stop Etude",
    "detailedIntro": "选自雅各布·顿特《24 首预备练习曲》（Op. 37，1852 年），据 G. Schirmer 1902 年公版原谱录入。本谱为 d 小调 4/4 拍、完整 33 小节、511 个音符、含 253 处双音，以二声部和声对位与挂留解决为主。",
    "practiceTips": [
      "分别单独拉熟高音与低音声部，再合奏双弦并保持两条旋律各自连贯。",
      "留意 d 小调中 B♭ 与 C♯ 构成的减七和弦与增音程双音，提前微调指距。",
      "双音换弓时右腕柔和缓冲，尽量减弱换弓瞬间的停顿痕迹。"
    ]
  },
  {
    "id": "vet-dont-op37-22",
    "slug": "dont-etude-op-37-no-22-in-c-major",
    "instrument": "violin",
    "titleZh": "顿特预备练习曲 Op. 37 No. 22（C 大调）",
    "titleEn": "Jakob Dont Preparatory Exercise in C Major, Op. 37 No. 22",
    "composer": "雅各布·顿特 Jakob Dont",
    "category": "etude",
    "difficulty": 7,
    "difficultyLabel": "7 级",
    "bpm": 66,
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
    "pickupBeats": 0,
    "totalBeats": 104,
    "noteCount": 731,
    "description": "顿特 Op. 37 第 22 首，C 大调 2/4 拍行板，完整 52 小节含 359 处双音，练习交叉换指。",
    "techniqueFocus": [
      "双音交叉换指",
      "反向斜向对位",
      "空弦音准核对"
    ],
    "accentColor": "#4338ca",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vet-dont-op37-22.json",
    "maxPolyphony": 2,
    "chordCount": 359,
    "sourceRepo": "lemonzi/caprice-studio",
    "popularityScore": 82,
    "names": {
      "officialZh": "C 大调第 22 号双音练习曲，作品 37 之 22",
      "officialEn": "24 Preparatory Exercises to Kreutzer and Rode, Op. 37 No. 22 in C Major",
      "original": "24 Vorübungen zu Kreutzer’s und Rode’s Etüden, Op. 37 Nr. 22",
      "originalLang": "German",
      "catalogOpus": "Op. 37 No. 22"
    },
    "year": "1852",
    "eraOrStyle": "维也纳学派复调双音教材 · Polyphonic Double-Stop Etude",
    "detailedIntro": "选自雅各布·顿特《24 首预备练习曲》（Op. 37），据 G. Schirmer 1902 年公版原谱录入。本谱为 C 大调 2/4 拍、完整 52 小节、731 个音符、含 359 处双音，是该册双音密度较高的一首，包含大量反向与斜向声部对位。",
    "practiceTips": [
      "两声部做反向运动时保持手掌重心稳定，主要靠指根关节灵巧伸屈完成换指。",
      "随时借用 C 大调附近的 G、D、A、E 空弦共鸣核对音准，防止整体偏高或偏低。",
      "右手稳守双弦中分平面，保证十六分音符双音声音清晰匀称。"
    ]
  },
  {
    "id": "vet-polo-double-stops-01",
    "slug": "polo-double-stop-study-no-1-in-d-major",
    "instrument": "violin",
    "titleZh": "波罗双音练习曲第 1 号（D 大调）",
    "titleEn": "Enrico Polo Double-Stop Study No. 1 in D Major",
    "composer": "恩里科·波罗 Enrico Polo",
    "category": "etude",
    "difficulty": 6,
    "difficultyLabel": "6 级",
    "bpm": 66,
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
    "pickupBeats": 0,
    "totalBeats": 324,
    "noteCount": 308,
    "description": "恩里科·波罗《双音 30 首》第 1 首，D 大调 4/4 拍行板，完整 81 小节含 147 处双音。",
    "techniqueFocus": [
      "斜向双音保留指",
      "纯律音程听辨",
      "平稳长弓双弦"
    ],
    "accentColor": "#9333ea",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vet-polo-double-stops-01.json",
    "maxPolyphony": 2,
    "chordCount": 147,
    "sourceRepo": "lemonzi/caprice-studio",
    "popularityScore": 85,
    "names": {
      "popular": [
        "波罗双音第一课",
        "Polo Double Stops No. 1"
      ],
      "officialZh": "D 大调第 1 号双音练习曲（选自《小提琴双音渐进练习曲 30 首》）",
      "officialEn": "30 Progressive Studies in Double Stops, No. 1 in D Major",
      "original": "30 Studi progressivi per violino a corde doppie, n. 1 in re maggiore",
      "originalLang": "Italian",
      "catalogOpus": "30 Studi a corde doppie, No. 1"
    },
    "year": "1922",
    "eraOrStyle": "意大利学派双音权威专著 · Dedicated Double-Stop Treatise",
    "detailedIntro": "意大利小提琴家恩里科·波罗（曾师从约阿希姆）于 1922 年在米兰里科尔迪出版的《30 首双音渐进练习曲》开篇。本谱据 lemonzi/caprice-studio 收录，D 大调 4/4 拍、完整 81 小节、308 个音符、含 147 处双音，主要训练一弦持音、另一弦级进的斜向双音。",
    "practiceTips": [
      "长音支点手指稳立指板不动，将注意力放在活动指落入协和音准点的听觉反馈上。",
      "左肘适度向右微调，留出充足指腹空间避免擦碰相邻发声弦。",
      "右手腕保持平稳，用匀速全弓拉出融合的双声部音响。"
    ]
  },
  {
    "id": "vet-polo-double-stops-25",
    "slug": "polo-double-stop-study-no-25-in-e-minor",
    "instrument": "violin",
    "titleZh": "波罗双音练习曲第 25 号（e 小调）",
    "titleEn": "Enrico Polo Double-Stop Study No. 25 in E Minor",
    "composer": "恩里科·波罗 Enrico Polo",
    "category": "etude",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 66,
    "tempoMarking": "Andante cantabile",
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
    "pickupBeats": 0,
    "totalBeats": 180,
    "noteCount": 720,
    "description": "波罗《双音 30 首》第 25 首，e 小调 4/4 拍行板，完整 45 小节含 358 处双音与交叉换指。",
    "techniqueFocus": [
      "交叉双音换指",
      "主次声部弓重",
      "双音连贯揉弦"
    ],
    "accentColor": "#7e22ce",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vet-polo-double-stops-25.json",
    "maxPolyphony": 2,
    "chordCount": 358,
    "sourceRepo": "lemonzi/caprice-studio",
    "popularityScore": 83,
    "names": {
      "officialZh": "e 小调第 25 号如歌双音练习曲（选自《双音练习曲 30 首》）",
      "officialEn": "30 Progressive Studies in Double Stops, No. 25 in E Minor",
      "original": "30 Studi progressivi a corde doppie, n. 25 in mi minore",
      "originalLang": "Italian",
      "catalogOpus": "30 Studi a corde doppie, No. 25"
    },
    "year": "1922",
    "eraOrStyle": "意大利学派复调双音名作 · Cantabile Double-Stop Study",
    "detailedIntro": "选自恩里科·波罗《30 首双音渐进练习曲》（1922 年）。本谱据 lemonzi/caprice-studio 收录，e 小调 4/4 拍、完整 45 小节、720 个音符、含 358 处双音，结合交叉换指与连贯歌唱性乐句。",
    "practiceTips": [
      "交叉换指前略微收拢手掌横向指距，让手指交错过渡时干净不带滑音。",
      "双弦同时发声时将约六成弓重微倾于旋律主声部所在琴弦，使层次更分明。",
      "高音旋律长音加入平稳柔和的手腕揉弦，避免双指过度紧张。"
    ]
  },
  {
    "id": "vet-dancla-op84-01",
    "slug": "dancla-melodic-etude-op-84-no-1-in-g-major",
    "instrument": "violin",
    "titleZh": "丹克拉旋律练习曲 Op. 84 No. 1（G 大调）",
    "titleEn": "Charles Dancla Melodic Etude in G Major, Op. 84 No. 1",
    "composer": "夏尔·丹克拉 Charles Dancla",
    "category": "etude",
    "difficulty": 2,
    "difficultyLabel": "2 级",
    "bpm": 92,
    "tempoMarking": "Moderato",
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
    "pickupBeats": 0,
    "totalBeats": 228,
    "noteCount": 225,
    "description": "丹克拉《36 首旋律练习曲》Op. 84 第 1 首，G 大调 4/4 拍，共 225 音，培养连贯乐句呼吸。",
    "techniqueFocus": [
      "四小节歌唱呼吸",
      "第一把位自然音",
      "长短音弓速平衡"
    ],
    "accentColor": "#ec4899",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vet-dancla-op84-01.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "rajeshprasanth/Violin-Etudes",
    "popularityScore": 85,
    "names": {
      "officialZh": "G 大调第 1 号简易旋律练习曲，作品 84 之 1",
      "officialEn": "36 Melodious and Very Easy Studies, Op. 84 No. 1 in G Major",
      "original": "36 Études mélodiques et très faciles, Op. 84 No. 1",
      "originalLang": "French",
      "catalogOpus": "Op. 84 No. 1"
    },
    "year": "1857",
    "eraOrStyle": "巴黎音乐学院法派启蒙名篇 · French Melodic Etude",
    "detailedIntro": "巴黎音乐学院教授夏尔·丹克拉于 1857 年创作的《36 首旋律而极简易练习曲》（Op. 84）开篇。本谱取自 rajeshprasanth/Violin-Etudes（据 IMSLP #585323 公版谱），G 大调 4/4 拍、共 225 个音符。",
    "practiceTips": [
      "四分音符与二分音符交替时，长音多留弓长、短音节制用弓，避免上弓突强。",
      "左指按弦柔中带韧，使换弓前后音色连贯一致。",
      "按四小节乐句弧线自然做渐强与收尾渐弱，避免平淡机械。"
    ]
  },
  {
    "id": "vet-dancla-op84-06",
    "slug": "dancla-melodic-etude-op-84-no-6-in-c-major",
    "instrument": "violin",
    "titleZh": "丹克拉旋律练习曲 Op. 84 No. 6（C 大调）",
    "titleEn": "Charles Dancla Melodic Etude in C Major, Op. 84 No. 6",
    "composer": "夏尔·丹克拉 Charles Dancla",
    "category": "etude",
    "difficulty": 3,
    "difficultyLabel": "3 级",
    "bpm": 120,
    "tempoMarking": "Allegretto (Alla breve)",
    "timeSignature": {
      "numerator": 2,
      "denominator": 2
    },
    "keySignature": {
      "tonic": "C",
      "mode": "major",
      "sharps": 0,
      "labelZh": "C 大调",
      "labelEn": "C Major"
    },
    "pickupBeats": 0,
    "totalBeats": 177,
    "noteCount": 246,
    "description": "丹克拉 Op. 84 第 6 首，C 大调 2/2 拍，246 音含 2 处双音终止，训练轻快二二拍与弓段归位。",
    "techniqueFocus": [
      "二二拍大拍律动",
      "两连两分归位",
      "双音终止校音"
    ],
    "accentColor": "#db2777",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vet-dancla-op84-06.json",
    "maxPolyphony": 2,
    "chordCount": 2,
    "sourceRepo": "rajeshprasanth/Violin-Etudes",
    "popularityScore": 80,
    "names": {
      "officialZh": "C 大调第 6 号简易旋律练习曲，作品 84 之 6",
      "officialEn": "36 Melodious and Very Easy Studies, Op. 84 No. 6 in C Major",
      "original": "36 Études mélodiques et très faciles, Op. 84 No. 6",
      "originalLang": "French",
      "catalogOpus": "Op. 84 No. 6"
    },
    "year": "1857",
    "eraOrStyle": "巴黎音乐学院法派启蒙名篇 · French Melodic Etude",
    "detailedIntro": "选自夏尔·丹克拉《36 首旋律练习曲》（Op. 84，1857 年）。本谱取自 rajeshprasanth/Violin-Etudes，C 大调 2/2 拍、共 246 个音符、含 2 处双音终止和弦，节奏明快，适合练习大拍律动与弓段衔接。",
    "practiceTips": [
      "按每小节两大拍感受二二拍脉搏，避免把四拍都拉得沉重。",
      "两音连弓接两音分弓时，分弓控制在舒适弓段内小幅完成。",
      "结尾双音先确认两指音准到位，再用平稳弓速拉响。"
    ]
  },
  {
    "id": "vet-schradieck-bk1-chords",
    "slug": "schradieck-school-of-violin-technics-chords-in-g",
    "instrument": "violin",
    "titleZh": "小提琴技术学校第一册：和弦练习（G 大调）",
    "titleEn": "School of Violin Technics, Book 1: Chord Study in G Major",
    "composer": "亨利·施拉迪克 Henry Schradieck",
    "category": "etude",
    "difficulty": 7,
    "difficultyLabel": "7 级",
    "bpm": 76,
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
    "pickupBeats": 1,
    "totalBeats": 101,
    "noteCount": 474,
    "description": "施拉迪克《小提琴技术学校》第一册和弦专练，G 大调 2/4 拍，474 音含 206 处多音和弦。",
    "techniqueFocus": [
      "多指瞬时抓弦",
      "四弦圆弧过桥",
      "高密度和弦放松"
    ],
    "accentColor": "#0284c7",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vet-schradieck-bk1-chords.json",
    "maxPolyphony": 4,
    "chordCount": 206,
    "sourceRepo": "presto.fuzzylogic.co.za/etudes",
    "popularityScore": 87,
    "names": {
      "popular": [
        "施拉迪克和弦专练",
        "Schradieck Chord Exercise"
      ],
      "officialZh": "G 大调双音与和弦练习（选自《小提琴技术学校》第一册）",
      "officialEn": "The School of Violin Technics, Book 1 — Chord & Double-Stop Study in G Major",
      "original": "Die Schule der Violintechnik, Heft 1 (Akkordstudie)",
      "originalLang": "German",
      "catalogOpus": "Book 1, No. 293"
    },
    "year": "1875",
    "eraOrStyle": "纯技术大师级多音和弦教本 · Technical Chord Treatise",
    "detailedIntro": "亨利·施拉迪克 1875 年出版的《小提琴技术学校》（Die Schule der Violintechnik）第一册后段和弦练习。本谱取自 presto.fuzzylogic.co.za/etudes，G 大调 2/4 拍、共 474 个音符、含 206 处双音及三四音和弦。",
    "practiceTips": [
      "把三四音和弦当作左手手指在空中先排好间距、再同时轻巧落弦的整体动作。",
      "右手过桥折奏依靠右肘平滑摆动与横向弓速，避免垂直砸弦。",
      "每拉完四小节主动检查左手拇指是否松弛，防止前臂过度僵硬。"
    ]
  },
  {
    "id": "vet-baltzar-division-13",
    "slug": "baltzar-divisions-on-john-come-kiss-me-now",
    "instrument": "violin",
    "titleZh": "约翰快来吻我变奏曲（《分音小提琴》第 13 首）",
    "titleEn": "Divisions on \"John Come Kiss Me Now\" (The Division Violin, No. 13)",
    "composer": "托马斯·巴尔萨 Thomas Baltzar",
    "category": "etude",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 92,
    "tempoMarking": "Moderato — Vivace",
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
    "pickupBeats": 0,
    "totalBeats": 144,
    "noteCount": 455,
    "description": "1684 年《分音小提琴》第 13 首巴尔萨变奏曲，G 大调 4/4 拍，455 音含 25 处复调和弦。",
    "techniqueFocus": [
      "巴洛克轻盈和弦",
      "加密变奏稳拍",
      "隐伏二声部区分"
    ],
    "accentColor": "#b45309",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vet-baltzar-division-13.json",
    "maxPolyphony": 4,
    "chordCount": 25,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 82,
    "names": {
      "popular": [
        "分音小提琴第13首",
        "Baltzar Divisions"
      ],
      "officialZh": "G 大调固定低音变奏曲（《分音小提琴》第 13 首）",
      "officialEn": "Divisions on \"John Come Kiss Me Now\" from The Division Violin (1684), No. 13",
      "original": "John come kiss me now (The Division-Violin, No. 13)",
      "originalLang": "English",
      "catalogOpus": "The Division Violin (1684), No. 13"
    },
    "year": "ca. 1660 / pub. 1684",
    "eraOrStyle": "早期巴洛克无伴奏炫技变奏研究 · Baroque Division Study",
    "detailedIntro": "德国小提琴家托马斯·巴尔萨约 1660 年创作，1684 年由约翰·普莱福德收入伦敦出版的《分音小提琴》（The Division Violin）第 13 首。本谱取自 MutopiaProject，G 大调 4/4 拍、共 455 个音符、含 25 处双音及三四音和弦。",
    "practiceTips": [
      "巴洛克多音和弦以轻盈通透为主，起音顺应自然重拍后迅速释放弓速。",
      "从简朴主题逐步进入十六分音符加密变奏时，保持底层二分音符大拍稳健不变。",
      "单线条大跳中区分低音支点与高音旋律，通过弓重微调表现声部层次。"
    ]
  },
  {
    "id": "vet-farinel-ground-05",
    "slug": "farinel-divisions-on-la-folia-ground",
    "instrument": "violin",
    "titleZh": "法里内尔固定低音（佛利亚变奏曲）",
    "titleEn": "Farinel's Ground (La Folia Divisions)",
    "composer": "米歇尔·法里内尔 Michel Farinel",
    "category": "etude",
    "difficulty": 6,
    "difficultyLabel": "6 级",
    "bpm": 76,
    "tempoMarking": "Moderato (Sarabande / Folia)",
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
    "pickupBeats": 0,
    "totalBeats": 347,
    "noteCount": 556,
    "description": "法里内尔 1684 年佛利亚变奏曲，d 小调 3/4 拍，556 音含 12 处双音，早于科雷利同名作 16 年。",
    "techniqueFocus": [
      "第二拍附点重心",
      "逐段弓法切换",
      "导音升 C 校准"
    ],
    "accentColor": "#9f1239",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vet-farinel-ground-05.json",
    "maxPolyphony": 2,
    "chordCount": 12,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 84,
    "names": {
      "popular": [
        "法里内尔固定低音",
        "早期佛利亚变奏曲",
        "Farinel's Ground"
      ],
      "officialZh": "d 小调法里内尔固定低音（《分音小提琴》第 5 首）",
      "officialEn": "Farinel's Ground (La Folia Divisions) from The Division Violin (1684), No. 5",
      "original": "Faronell's Ground (The Division-Violin, No. 5)",
      "originalLang": "English",
      "catalogOpus": "The Division Violin (1684), No. 5"
    },
    "year": "1684",
    "eraOrStyle": "巴洛克佛利亚变奏经典 · Baroque La Folia Divisions",
    "detailedIntro": "法国宫廷小提琴家米歇尔·法里内尔创作，1684 年收入《分音小提琴》第 5 首，比科雷利 Op. 5 No. 12《佛利亚》早出版 16 年。本谱取自 MutopiaProject，d 小调 3/4 拍、共 556 个音符、含 12 处双音，围绕 16 小节固定低音循环变奏。",
    "practiceTips": [
      "把握佛利亚与萨拉班德舞曲特点，每小节略向第二拍附点音倾斜重心，第三拍轻提衔接。",
      "随变奏织体变化主动切换弓段：抒情段用长弓，十六分跳跃段收至中弓。",
      "终止式双音处细心校准升 C 导音解决回主音 D 的音准。"
    ]
  },
  {
    "id": "vet-paganini-op1-05",
    "slug": "paganini-caprice-5-in-a-minor-op-1-no-5",
    "instrument": "violin",
    "titleZh": "帕格尼尼第 5 号随想曲（a 小调 Op. 1 No. 5）",
    "titleEn": "Caprice No. 5 in A Minor, Op. 1 No. 5",
    "composer": "尼科洛·帕格尼尼 Niccolò Paganini",
    "category": "etude",
    "difficulty": 10,
    "difficultyLabel": "10 级",
    "bpm": 108,
    "tempoMarking": "Agitato",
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
    "pickupBeats": 0,
    "totalBeats": 355.75,
    "noteCount": 1582,
    "description": "帕格尼尼 Op. 1 第 5 首，a 小调 4/4 拍，首尾高速音阶和弦夹裹 1,582 音急板分弓或抛弓。",
    "techniqueFocus": [
      "首尾高速音阶",
      "急板抛弓与分弓",
      "调性转换指距"
    ],
    "accentColor": "#d97706",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vet-paganini-op1-05.json",
    "maxPolyphony": 3,
    "chordCount": 10,
    "sourceRepo": "Lynri-Watts/midi-model-fork",
    "bowingSource": "none",
    "popularityScore": 94,
    "names": {
      "officialZh": "帕格尼尼第 5 号随想曲",
      "officialEn": "Caprice No. 5 in A Minor, Op. 1 No. 5",
      "original": "Capriccio No. 5 in la minore, Op. 1",
      "originalLang": "Italian"
    },
    "year": "1820",
    "eraOrStyle": "帕格尼尼无伴奏炫技随想曲 · Virtuoso Caprice",
    "detailedIntro": "帕格尼尼《24 首无伴奏随想曲》第五首，标示 Agitato。本谱取自 Lynri-Watts/midi-model-fork，a 小调 4/4 拍、共 1,582 个音符、含 10 处和弦，首尾为跨四弦的高速音阶琶音与三音和弦，主体为持续急板跑动。",
    "practiceTips": [
      "首尾高速音阶提前标出换把支点音，用连贯整弓一气完成。",
      "主体急板先以中弓紧凑分弓慢练确保每四音均匀，熟练后再练习抛弓（Ricochet）。",
      "进入 A 大调段落时及时修正升 C、升 F、升 G 的高位指距，避免疲劳导致音准偏低。"
    ]
  }
];
