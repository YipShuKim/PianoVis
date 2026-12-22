import type { ViolinSongCatalogEntry } from '../../../types/violin';

/**
 * Authentic public-domain Violin Etude & Caprice catalog (59 complete works).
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
    "description": "帕格尼尼《24 首随想曲》开篇杰作，以连续横跨四根弦的飞跳抛弓（Ricochet）与高把位三度双音下行震慑乐坛。",
    "techniqueFocus": [
      "四弦连续自然抛弓（Ricochet）弹性控制",
      "左手四弦同按和弦手型快速切换",
      "高把位平行三度双音与半音转调音准"
    ],
    "accentColor": "#e11d48",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.0179,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.0357,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0536,
        "d": 0.008,
        "m": 88,
        "h": 1
      },
      {
        "s": 0.0738,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.0857,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.0976,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1161,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.131,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.1429,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.1548,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1732,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.1881,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.2,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.2119,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2304,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.2452,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.2571,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.269,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.2875,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.3048,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.3167,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3286,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.3464,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.3619,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.3738,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.3857,
        "d": 0.008,
        "m": 58,
        "h": 1
      },
      {
        "s": 0.4036,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.4214,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.4393,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.4571,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.475,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4929,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.5107,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.5286,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.5464,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.5786,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.5964,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.6143,
        "d": 0.008,
        "m": 56,
        "h": 1
      },
      {
        "s": 0.6321,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.6518,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.6696,
        "d": 0.008,
        "m": 61,
        "h": 1
      },
      {
        "s": 0.6875,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.7054,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7232,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.7411,
        "d": 0.008,
        "m": 58,
        "h": 1
      },
      {
        "s": 0.7607,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.775,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.8018,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.8196,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8375,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.8524,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.8643,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.8804,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8982,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.9196,
        "d": 0.008,
        "m": 88,
        "h": 1
      },
      {
        "s": 0.9375,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.9554,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.969,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.981,
        "d": 0.008,
        "m": 80,
        "h": 1
      }
    ],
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
    "detailedIntro": "作为帕格尼尼《24 首无伴奏小提琴随想曲》（Op. 1，1820 年由米兰里科尔迪出版）的开山之作，《E 大调第 1 号随想曲》从第一小节起便将四弦抛弓（Ricochet）推向极致。全曲在 2/4 拍中以三十二分音符连绵横跨 G、D、A、E 四根琴弦，仿佛在独奏小提琴上同时奏响竖琴般的四声部柱式和声；中段频繁穿插高把位三度双音级进与远关系小调色彩转折，全谱保留 134 处多音和弦与双音结构。",
    "detailedIntroEn": "Opening Niccolò Paganini’s landmark 24 Caprices, Op. 1 (published by Ricordi in 1820), Caprice No. 1 in E Major launches directly into perpetual four-string ricochet arpeggios in thirty-second notes. Requiring the left hand to plant complete four-voice chord voicings across G, D, A, and E strings while the bow rebounds effortlessly over the curved bridge, the work weaves shimmering harmonic progressions with high-position parallel thirds across 134 multi-stop events.",
    "practiceTips": [
      "先省略抛弓，用稳健的分弓把每组四弦和弦像拉双音一样拉准，确认左手四个手指同时到位且不碰邻弦。",
      "练习自然抛弓时将触弦点选在中上弓弹性最佳处，依靠大臂顺滑引导过弦弧线，避免手腕僵硬死压弓杆。",
      "面对三度双音下行乐句，提前以低音手指为把位导引，保持指尖轻巧紧凑以稳固 E 大调高把位半音关系。"
    ],
    "practiceTipsEn": [
      "Block each four-string harmony first as sustained chords to ensure all four left-hand fingers land cleanly as a unit without muting adjacent strings.",
      "Initiate the ricochet drop slightly above the balance point and let upper-arm string-plane rotation—not stiff wrist pressure—carry the rebound across all four strings.",
      "In the descending parallel-third episodes, lead shifts with the lower finger while keeping left-thumb counter-pressure light in high E-major positions."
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
    "description": "6/8 拍暗涌的 b 小调跨弦大跳名篇，频繁跨越隔弦十度与双音半音进行，极度考验右手跳越邻弦的精准度。",
    "techniqueFocus": [
      "隔弦大跳（G 弦直跃 A/E 弦）的右臂平面切换",
      "左手大跨度十度伸展与保留指支点",
      "6/8 拍附点重音与双音半音声部线条"
    ],
    "accentColor": "#be123c",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.0174,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.0349,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.0552,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.0727,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.093,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.1105,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1279,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.1483,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.1657,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.186,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2035,
        "d": 0.008,
        "m": 61,
        "h": 1
      },
      {
        "s": 0.2238,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.2355,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.2471,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.2616,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.2733,
        "d": 0.008,
        "m": 61,
        "h": 1
      },
      {
        "s": 0.2849,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.2965,
        "d": 0.008,
        "m": 90,
        "h": 1
      },
      {
        "s": 0.3081,
        "d": 0.008,
        "m": 90,
        "h": 1
      },
      {
        "s": 0.3227,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.3343,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3488,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.3605,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.3721,
        "d": 0.008,
        "m": 91,
        "h": 1
      },
      {
        "s": 0.3837,
        "d": 0.008,
        "m": 91,
        "h": 1
      },
      {
        "s": 0.3983,
        "d": 0.008,
        "m": 95,
        "h": 1
      },
      {
        "s": 0.4186,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.436,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.4564,
        "d": 0.008,
        "m": 98,
        "h": 1
      },
      {
        "s": 0.4738,
        "d": 0.008,
        "m": 90,
        "h": 1
      },
      {
        "s": 0.4913,
        "d": 0.008,
        "m": 88,
        "h": 1
      },
      {
        "s": 0.5087,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.5203,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.532,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.5436,
        "d": 0.008,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.5581,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5698,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5872,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.6076,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.625,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.6453,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.6628,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6802,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.7006,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.718,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.7384,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7558,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.7762,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.7936,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.811,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.8314,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.8488,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.8692,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.8866,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.9041,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.9244,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9419,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.9622,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.9797,
        "d": 0.008,
        "m": 83,
        "h": 1
      }
    ],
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
    "detailedIntro": "《b 小调第 2 号随想曲》是一首专为征服极端隔弦大跳而写的试金石。在紧凑的 6/8 拍律动下，旋律不断在低音 G 弦与高音 A、E 弦之间做超过两个八度的闪电往返，右手必须在毫厘之间越过中间琴弦而不产生任何杂音；中段与再现部更融入密集双音与四音和弦支点（共 85 处和弦），展现出帕格尼尼阴郁而凌厉的戏剧张力。",
    "detailedIntroEn": "Paganini’s Caprice No. 2 in B Minor is the supreme conservatory study in non-adjacent string crossings and wide left-hand extensions. Cast in a restless 6/8 Moderato, its sixteen-note figures leap repeatedly over inner strings across intervals exceeding two octaves while weaving chromatic double stops and 85 polyphonic chordal punctuations with dark dramatic intensity.",
    "practiceTips": [
      "在跨过中间空闲琴弦的大跳处，尽量贴近两弦平面夹角中线做小幅手腕圆弧摆动，减少整条大臂的大幅上下颠簸。",
      "左手保留低音弦上的支点手指作为框架锚点，用四指伸展触及高音弦而非频繁整手跳把。",
      "将双音半音级进段落拆分为上下两个独立声部慢练，确保 b 小调导音 A♯ 与属和弦色彩纯净锐利。"
    ],
    "practiceTipsEn": [
      "Keep the right elbow hovering near the intermediate string plane and use compact wrist pivots to clear skipped inner strings silently.",
      "Anchor your lower finger on the bass string whenever possible so wide tenths and twelfths are reached by supple extension rather than frantic jumping.",
      "Voice the chromatic double-stop passages slowly one line at a time to lock in razor-sharp A♯ leading-tone intonation in B minor."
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
    "description": "首尾由庄严连绵的八度与换指八度双音颤音拱卫，中段爆发疾风骤雨般的跨把连弓急板（共 400 处双音与和弦）。",
    "techniqueFocus": [
      "高把位连弓八度与换指八度（Fingered Octaves）双音音准",
      "双音持续颤音下的左右手配重平衡",
      "Presto 中段大幅度指板纵跃与长连弓气息"
    ],
    "accentColor": "#9f1239",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.0116,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0262,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0334,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.0392,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.0465,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0538,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.0814,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.0959,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.1163,
        "d": 0.0116,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1366,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1512,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.1802,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.2006,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2791,
        "d": 0.0116,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.3067,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.3125,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.3198,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.327,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.3328,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.3837,
        "d": 0.0116,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.4012,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.407,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.4142,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4201,
        "d": 0.008,
        "m": 88,
        "h": 1
      },
      {
        "s": 0.4273,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.5,
        "d": 0.0174,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5252,
        "d": 0.008,
        "m": 91,
        "h": 1
      },
      {
        "s": 0.5359,
        "d": 0.0233,
        "m": 88,
        "h": 1
      },
      {
        "s": 0.6308,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.6424,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6541,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.6613,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.6672,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.6744,
        "d": 0.0116,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.7132,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7674,
        "d": 0.0233,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7965,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8038,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8096,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.8169,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8241,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8299,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.8372,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.843,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.8503,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.8576,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8677,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.8823,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.8895,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.8953,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.9026,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9099,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.9157,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.923,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.9302,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.936,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9433,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.9506,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.9608,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.9738,
        "d": 0.008,
        "m": 64,
        "h": 1
      }
    ],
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
    "detailedIntro": "《e 小调第 3 号随想曲》采用鲜明的三部曲式（Sostenuto – Presto – Sostenuto）：首尾两段以深沉宏大的双音八度与带颤音的十度/八度对位写成，要求左手在连续高把位滑移中保持浑然一体的管风琴音响；中间 Presto 乐段则化作狂飙的连弓琶音浪潮，在 G 弦深处与 E 弦极高音区之间大开大合，全曲完整保留 400 处双音与多音和弦。",
    "detailedIntroEn": "Framed in a dramatic Sostenuto–Presto–Sostenuto arch, Paganini’s Caprice No. 3 in E Minor opens and closes with dark, organ-like sustained octaves and trilled double stops (400 multi-stop onsets in total) before unleashing a turbulent Presto middle section of sweeping legato waves hurtling from the lowest G-string register to high E-string positions.",
    "practiceTips": [
      "首尾 Sostenuto 八度乐段必须以一指作为精准听觉标尺，四指随把位升高自然微收指距，切忌虎口夹紧琴颈。",
      "中段 Presto 长连弓内含频繁换把与换弦，需提前规划弓段分配，在波峰高音处留足弓速以防声音发虚。",
      "双音颤音处让持音手指稳定落于指板内侧，颤动指保持小幅高频弹性起落。"
    ],
    "practiceTipsEn": [
      "Guide every octave shift in the outer Sostenuto sections with the first finger, gradually narrowing the 1–4 frame as you ascend into higher positions.",
      "Ration bow length carefully across the long slurs of the Presto section so the crest of each ascending wave retains core tone.",
      "During trilled double stops, keep the sustaining finger poised upright while the trilling finger drops from the base knuckle without squeezing the thumb."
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
    "bpm": 76,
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
    "description": "帕格尼尼篇幅最宏伟的复调巨构，3045 个音符中囊括惊人的 1111 处三度、六度、八度、十度双音与三四音和弦。",
    "techniqueFocus": [
      "长篇幅平行三度、六度与十度双音耐力与纯净度",
      "持续低音上方或高音下方的独立双声部歌唱对位",
      "c 小调与 C 大调交替中的三音、四音柱式和弦滚奏"
    ],
    "accentColor": "#7c3aed",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0164,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.0328,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.0492,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.0656,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.082,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.1025,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.123,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.1434,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.1639,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.1844,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2049,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.2295,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.2459,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.2705,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.291,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3115,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.3279,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.3443,
        "d": 0.008,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.3607,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.377,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.3934,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.4057,
        "d": 0.008,
        "m": 88,
        "h": 1
      },
      {
        "s": 0.4221,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.4385,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.4508,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.4672,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.4877,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.5082,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5287,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.5492,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.5697,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5902,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.6148,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.6311,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6557,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.6762,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.6885,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.7049,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.7213,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.7377,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.7541,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.7705,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.7828,
        "d": 0.008,
        "m": 95,
        "h": 1
      },
      {
        "s": 0.7992,
        "d": 0.008,
        "m": 88,
        "h": 1
      },
      {
        "s": 0.8156,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.832,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.8525,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.877,
        "d": 0.008,
        "m": 99,
        "h": 1
      },
      {
        "s": 0.8934,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.9098,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9262,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.9358,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.944,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.9522,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.959,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9672,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.9754,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.9836,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.99,
        "d": 0.008,
        "m": 74,
        "h": 1
      }
    ],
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
    "detailedIntro": "《c 小调第 4 号随想曲》（Maestoso）是整套《24 首随想曲》中篇幅最庞大、复调密度最高的建筑杰作，常被小提琴家誉为浪漫派的“无伴奏赋格礼赞”。全曲多达 3,045 个音符中包含 1,111 处双音及三、四音和弦：悲怆庄严的平行三度与十度叹息主题、连绵不断的平行三度音阶流、以及宽广的三四弦和弦宣言交织成交响乐般的音响纵深。",
    "detailedIntroEn": "Towering over Op. 1 in sheer architectural breadth and contrapuntal density, Paganini’s Caprice No. 4 in C Minor (Maestoso) packs an astonishing 1,111 multi-stop chords into 3,045 notes. Tragic cantabile dialogues in tenths and sixths, torrential chromatic and diatonic runs in parallel thirds, and resonant three- and four-note chordal proclamations transform the solo violin into a full Romantic string symphony.",
    "practiceTips": [
      "十度双音段落宜将手肘适度向右前方微旋，使一指后撤伸展与四指前探共同分担跨度，避免单靠小指硬撑。",
      "面对成串平行三度十六分音阶，先放慢以分弓校准纯律差音（Tartini Tones），确认双弦共鸣丰满后再恢复连弓。",
      "长篇复调演奏极耗体力，需在乐句呼吸处主动松开左手拇指并在三四音和弦过桥后迅速释放右肩重量。"
    ],
    "practiceTipsEn": [
      "In tenth passages, swing the left elbow slightly inward and split the stretch evenly—extending the index finger backward rather than over-straining the pinky.",
      "Intone the long parallel-third runs slowly by listening for clean resultant difference tones before linking them under sweeping slurs.",
      "Build endurance across this monumental movement by consciously releasing left-thumb grip at phrase breaths and letting bow weight settle naturally without shoulder tension."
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
    "bpm": 76,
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
    "description": "宽广深情的歌剧咏叹调式八度与和弦（522 处双音及和弦），与一弓连贯的飞顿弓（Staccato）炫技乐句交相辉映。",
    "techniqueFocus": [
      "Posato 歌唱性八度双音与大跨度十度和弦揉弦连接",
      "一弓连续上弓连顿弓（Up-bow Staccato）颗粒控制",
      "三四音和弦低音至高音贴码柔顺滚奏"
    ],
    "accentColor": "#9333ea",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.0164,
        "m": 71,
        "h": 1
      },
      {
        "s": 0,
        "d": 0.0164,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.0164,
        "d": 0.0164,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.0328,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.041,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0492,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.0574,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0656,
        "d": 0.0164,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.082,
        "d": 0.0082,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.0984,
        "d": 0.0082,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.1148,
        "d": 0.0123,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.1393,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1475,
        "d": 0.0082,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1639,
        "d": 0.0123,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.1885,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.1967,
        "d": 0.0082,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.2131,
        "d": 0.0656,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.2787,
        "d": 0.0164,
        "m": 56,
        "h": 1
      },
      {
        "s": 0.2951,
        "d": 0.0164,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.3115,
        "d": 0.0246,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.3361,
        "d": 0.0082,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.3361,
        "d": 0.0082,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3443,
        "d": 0.0164,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3607,
        "d": 0.0164,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.377,
        "d": 0.0164,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.3934,
        "d": 0.0164,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.4098,
        "d": 0.0123,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.4344,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.4426,
        "d": 0.0164,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.459,
        "d": 0.0164,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.4754,
        "d": 0.0082,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.4918,
        "d": 0.0082,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.5082,
        "d": 0.0246,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.5328,
        "d": 0.0082,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.541,
        "d": 0.0164,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.5574,
        "d": 0.0246,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.582,
        "d": 0.0082,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.5902,
        "d": 0.0164,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.6066,
        "d": 0.0492,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.6721,
        "d": 0.0164,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6885,
        "d": 0.0164,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6885,
        "d": 0.0164,
        "m": 88,
        "h": 1
      },
      {
        "s": 0.7049,
        "d": 0.0246,
        "m": 96,
        "h": 1
      },
      {
        "s": 0.7295,
        "d": 0.0082,
        "m": 95,
        "h": 1
      },
      {
        "s": 0.7377,
        "d": 0.0164,
        "m": 93,
        "h": 1
      },
      {
        "s": 0.7541,
        "d": 0.0328,
        "m": 92,
        "h": 1
      },
      {
        "s": 0.7869,
        "d": 0.0164,
        "m": 95,
        "h": 1
      },
      {
        "s": 0.8033,
        "d": 0.0164,
        "m": 93,
        "h": 1
      },
      {
        "s": 0.8197,
        "d": 0.008,
        "m": 88,
        "h": 1
      },
      {
        "s": 0.8279,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.8361,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.8443,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8525,
        "d": 0.0164,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8689,
        "d": 0.0164,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.8852,
        "d": 0.0164,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.9016,
        "d": 0.0246,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.9262,
        "d": 0.0082,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.9344,
        "d": 0.0164,
        "m": 88,
        "h": 1
      },
      {
        "s": 0.9508,
        "d": 0.0246,
        "m": 88,
        "h": 1
      },
      {
        "s": 0.9754,
        "d": 0.0082,
        "m": 89,
        "h": 1
      }
    ],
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
    "detailedIntro": "《a 小调第 7 号随想曲》（Posato）完美融合了意大利美声歌剧的浓郁咏叹与魔鬼般的弓法技巧。乐曲以庄重哀婉的多音和弦与高把位八度双音缓缓铺陈，紧接着爆发出成串锋利清脆的一弓连顿弓与三十二分音符华彩走句；全谱共 2,544 个音符、522 处双音与三四音和弦，兼具戏剧张力与音响厚度。",
    "detailedIntroEn": "Marked Posato, Paganini’s Caprice No. 7 in A Minor marries Italian bel canto operatic pathos with dazzling bow virtuosity. Noble four-voice chords and singing octave cantilenas alternate with razor-sharp up-bow staccato cascades and sweeping thirty-second-note flourishes across 2,544 notes and 522 genuine multi-stop sonorities.",
    "practiceTips": [
      "开篇 Posato 和弦切忌生硬砸弦，应贴近琴码以紧凑柔韧的右腕画出由低向高的圆润弧线，让旋律顶音悠长延绵。",
      "一弓连顿弓练习时保持食指对弓杆的敏捷脉冲感，每颗音发声后立即释放压力以避免弓毛卡死。",
      "八度高音旋律换把时维持持续而克制的弓速，用右手气息掩盖左手大跨度滑移痕迹。"
    ],
    "practiceTipsEn": [
      "Roll the opening Posato three- and four-note chords warmly from bass to soprano without crunching, allowing the top melodic pitch to ring freely.",
      "For the flying up-bow staccato runs, generate crisp index-finger impulses from a relaxed forearm rather than locking the wrist.",
      "Sustain seamless bow speed through octave shifts so the operatic cantilena sings smoothly across registers."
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
    "bpm": 104,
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
    "description": "帕格尼尼最脍炙人口的双音标题名作（332 处双音与和弦），以 A/E 弦模仿清亮长笛、G/D 弦模仿浑厚猎号交替呼应。",
    "techniqueFocus": [
      "A/E 弦轻盈三度、六度双音模仿长笛（Sulla tastiera）音色",
      "G/D 弦饱满双音重音模仿圆号号角（Sul G & D）共鸣",
      "中段小调抛弓双音与快速和弦跳弓衔接"
    ],
    "accentColor": "#d97706",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.012,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.0271,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.0392,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.0542,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.0663,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.0843,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.0964,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.1114,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.1265,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1386,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1566,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.1687,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.1958,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.2078,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2229,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.241,
        "d": 0.008,
        "m": 56,
        "h": 1
      },
      {
        "s": 0.253,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.2681,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.2801,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2952,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3072,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3253,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.3404,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3524,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.3675,
        "d": 0.012,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.4006,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.4157,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.4337,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.4518,
        "d": 0.008,
        "m": 58,
        "h": 1
      },
      {
        "s": 0.4759,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.488,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.509,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.5241,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.5361,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5542,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.5843,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.5964,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.6205,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6446,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.6566,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.6807,
        "d": 0.008,
        "m": 88,
        "h": 1
      },
      {
        "s": 0.7018,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.7169,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7349,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.753,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7711,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.7892,
        "d": 0.008,
        "m": 58,
        "h": 1
      },
      {
        "s": 0.8012,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.8223,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8373,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8675,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.8825,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8976,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9096,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9277,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9398,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.9548,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9669,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.9819,
        "d": 0.008,
        "m": 68,
        "h": 1
      }
    ],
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
    "detailedIntro": "《E 大调第 9 号随想曲「狩猎」》（La Chasse）曾被舒曼改编为著名的钢琴音乐会练习曲，是帕格尼尼最具画面感的双音杰作。原谱在 A、E 两弦上标示“模仿长笛”（Sulla tastiera），以甜美灵动的三度、五度与六度双音吹奏田园牧歌；随即跳至 G、D 两弦标示“模仿圆号”，奏出雄浑嘹亮的狩猎号角，全曲 1,119 个音符中蕴含 332 处双音与和弦对比。",
    "detailedIntroEn": "Nicknamed \"La Chasse\" (\"The Hunt\") and famously transcribed by Robert Schumann, Paganini’s Caprice No. 9 in E Major turns the solo violin into a miniature wind ensemble across 332 double stops and chords. Paganini explicitly directs the player to imitate silvery flutes in thirds and sixths on the A and E strings near the fingerboard, answered immediately by brassy hunting horns resonating on the G and D strings.",
    "practiceTips": [
      "拉奏 A/E 弦“长笛”乐句时将触弦点移近指板末端，用轻快浮动的弓速营造通透清甜的木管音色。",
      "切入 G/D 弦“猎号”双音时果断将琴弓拉近琴码并加深起弓咬弦，形成鲜明的铜管号角回声对比。",
      "中段小调快速跳弓与和弦段落需保持弓毛紧贴中弓弹性点，使每个双音和声同步清脆发声。"
    ],
    "practiceTipsEn": [
      "Float the bow slightly toward the fingerboard with airy speed on the A and E strings to capture Paganini’s silvery flute timbre.",
      "Shift the contact point decisively toward the bridge with firm initial bite on the G and D strings for the resonant hunting-horn calls.",
      "In the minor middle section, keep spiccato and ricochet double stops centered near the balance point so both strings speak simultaneously."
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
    "bpm": 96,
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
    "description": "圣咏般肃穆的多声部四弦和弦行板序奏与尾声，夹裹着附点跳跃与六连音狂飙的 6/8 拍急板（共 109 处和弦）。",
    "techniqueFocus": [
      "首尾 Andante 多声部圣咏的平滑和弦连接与声部平衡",
      "Presto 段落附点跳跃弓法与快速六连音过弦切换",
      "高把位复调旋律声部的持续揉弦歌唱性"
    ],
    "accentColor": "#2563eb",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.026,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.026,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.0325,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.039,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.0649,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.0714,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0779,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.0887,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.1071,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.1169,
        "d": 0.008,
        "m": 56,
        "h": 1
      },
      {
        "s": 0.1266,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.1558,
        "d": 0.026,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.1948,
        "d": 0.013,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.2208,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.2468,
        "d": 0.026,
        "m": 58,
        "h": 1
      },
      {
        "s": 0.2727,
        "d": 0.008,
        "m": 56,
        "h": 1
      },
      {
        "s": 0.2792,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.2922,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.3052,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3247,
        "d": 0.013,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3409,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.3506,
        "d": 0.008,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.3766,
        "d": 0.013,
        "m": 56,
        "h": 1
      },
      {
        "s": 0.3815,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.3896,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.4026,
        "d": 0.013,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.4188,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.4286,
        "d": 0.008,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.4416,
        "d": 0.008,
        "m": 56,
        "h": 1
      },
      {
        "s": 0.4545,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.4675,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.4805,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.4935,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.5065,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.5195,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.5325,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5584,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5747,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5844,
        "d": 0.013,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.6169,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.6494,
        "d": 0.013,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.6623,
        "d": 0.013,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.6851,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.7143,
        "d": 0.013,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7403,
        "d": 0.013,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.7532,
        "d": 0.013,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.7662,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.7792,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.7922,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.8052,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.8247,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.8442,
        "d": 0.013,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.8571,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.8669,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.8766,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.8831,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8961,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.9091,
        "d": 0.013,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.9286,
        "d": 0.008,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.9351,
        "d": 0.026,
        "m": 72,
        "h": 1
      }
    ],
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
    "detailedIntro": "《C 大调第 11 号随想曲》以温暖虔诚的多声部管风琴圣咏拉开帷幕：独奏小提琴通过细腻的三音、四音和弦与双音留音编织出宛如弦乐四重奏的和声织体；进入中段 Presto 后骤然化作充满活力的附点跳弓与旋转六连音炫技风暴，尾声重返宁静崇高的圣咏主题，全谱保留 109 处真实复调和弦。",
    "detailedIntroEn": "Paganini’s Caprice No. 11 in C Major opens with a luminous, hymn-like Andante Prelude scored in rich three- and four-part contrapuntal chords reminiscent of a string quartet chorale (109 chord onsets total). Without warning, a mercurial Presto erupts in crisp dotted rhythms and whirling sextuplet string crossings before the serene polyphonic chorale returns to close the arch.",
    "practiceTips": [
      "圣咏段的三四音和弦应以柔和长弓连贯折转，重点突出最高音域的主旋律歌唱线，避免断成干涩的切分块。",
      "中段 Presto 附点十六分音符配三十二分音符切勿拖泥带水，利用手腕弹性让短音干净利落地贴入下一拍重音。",
      "再现 Tempo I 时迅速平复右臂呼吸与弓速，恢复温暖宽厚的圣咏共鸣。"
    ],
    "practiceTipsEn": [
      "Connect the Andante chorale chords with supple, unhurried bow rolls so the top soprano line floats continuously like a quartet melody.",
      "Keep the dotted rhythms in the Presto razor-crisp, never letting them sag into lazy triplets alongside the neighboring sextuplets.",
      "Settle your right-arm weight immediately upon returning to Tempo I so the closing hymn regains its calm, organ-like warmth."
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
    "description": "因连弓半音下行双音三度与八度酷似诡谲冷笑而得名「魔鬼的笑声」，全曲含 272 处高难度双音与和弦。",
    "techniqueFocus": [
      "连弓半音下行平行三度与六度双音的无痕指法滑移",
      "高把位快速双音八度与声部均衡发声",
      "中段 Minore 疾速分弓跳弓跑句与首尾双音风格反差"
    ],
    "accentColor": "#dc2626",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0139,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.0278,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.0417,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.0556,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0741,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.0926,
        "d": 0.0139,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1157,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.1296,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.1435,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.162,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.1759,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.1991,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.2222,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2361,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.25,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.2639,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.2778,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.2963,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.3287,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.3426,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3565,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.3704,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.3843,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.3981,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4213,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.4444,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4583,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.4769,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.4907,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.5046,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.5185,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.5324,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.5463,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5602,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.5741,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.588,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.6065,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.6204,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.6435,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.6667,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.6806,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.6944,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.7083,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.7222,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7361,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.75,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.7685,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.7824,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.7963,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.8102,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8241,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.838,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.8565,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.8694,
        "d": 0.0181,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.913,
        "d": 0.008,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.9324,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9491,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.9657,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9824,
        "d": 0.008,
        "m": 73,
        "h": 1
      }
    ],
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
    "detailedIntro": "《降 B 大调第 13 号随想曲》因开篇一连串诡秘诙谐的连弓半音下行平行三度双音与随后低音区沉重的八度狂笑，被后世冠以「魔鬼的笑声」（The Devil’s Laughter）之名。全曲在 272 处双音考验左手三度、六度、八度半音把位微调极限的同时，于 g 小调中段掀起疾风般的十六分音符跑动，戏剧性格独树一帜。",
    "detailedIntroEn": "Famous worldwide as \"The Devil’s Laughter,\" Paganini’s Caprice No. 13 in B-flat Major derives its eerie, chuckling character from slurred chromatic descents in parallel thirds answered by sardonic octave bursts across 272 double stops. A fiery G-minor middle episode of relentless sixteenth-note string crossings provides virtuosic contrast before the uncanny chromatic laughter returns.",
    "practiceTips": [
      "半音下行三度双音切忌手指死按指板拖出混浊滑音，应在指尖微抬的瞬间同步整手平滑下移半音。",
      "降 B 大调与 g 小调富含降号空弦参照较少的音程，建议先固定低音声部核对纯五度与大三度谐振。",
      "中段高速十六分音符跑句需收窄右腕换弦摆幅，确保颗粒紧实且不抢拍。"
    ],
    "practiceTipsEn": [
      "Lighten fingertip pressure slightly during the chromatic parallel-third glides so each semitone step sounds articulate rather than smeared.",
      "Check flat-key double-stop intonation systematically from the lower voice upward, where fewer open-string resonances are available.",
      "Keep wrist motion compact and close to the string crossings in the G-minor middle episode to maintain crisp rhythmic drive."
    ]
  },
  {
    "id": "vet-paganini-op1-14",
    "slug": "paganini-caprice-14-in-e-flat-major-op-1-no-14",
    "instrument": "violin",
    "titleZh": "降 E 大调第 14 号随想曲「军号和弦」Op. 1 No. 14",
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
    "description": "雄壮辉煌的三音与四音柱式和弦进行曲，944 个音符中密集排列 280 处多音和弦，宛如铜管军乐齐鸣。",
    "techniqueFocus": [
      "连续三音、四音柱式和弦的右臂自然落重与过桥滚奏",
      "降 E 大调与 c 小调无空弦辅助下的多指和弦手型",
      "附点军号节奏的弓根重音爆发力与清朗余韵"
    ],
    "accentColor": "#b45309",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.0063,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.0125,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.025,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0375,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.05,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.0688,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.0844,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.1,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.1156,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.1375,
        "d": 0.008,
        "m": 61,
        "h": 1
      },
      {
        "s": 0.15,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.1688,
        "d": 0.008,
        "m": 58,
        "h": 1
      },
      {
        "s": 0.1875,
        "d": 0.008,
        "m": 56,
        "h": 1
      },
      {
        "s": 0.2,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.2188,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.2375,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.25,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.2719,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.2875,
        "d": 0.008,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.3,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.3125,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.3594,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.3844,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.4,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.4125,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.425,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.4344,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.45,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.4656,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.4875,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.5,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.5188,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5375,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.55,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5719,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.5938,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.6125,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.625,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.6438,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6625,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.675,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6937,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.7094,
        "d": 0.008,
        "m": 89,
        "h": 1
      },
      {
        "s": 0.7344,
        "d": 0.008,
        "m": 89,
        "h": 1
      },
      {
        "s": 0.7562,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7625,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.775,
        "d": 0.008,
        "m": 89,
        "h": 1
      },
      {
        "s": 0.7875,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.8,
        "d": 0.025,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.875,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.8938,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.9063,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9187,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.9313,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.9375,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.95,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.9594,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.9688,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.9812,
        "d": 0.008,
        "m": 82,
        "h": 1
      }
    ],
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
    "detailedIntro": "《降 E 大调第 14 号随想曲》是小提琴文献中最纯粹的三、四音柱式和弦礼赞。在威武挺拔的进行曲附点节奏中，全曲 944 个音符共汇聚 280 次多音和弦齐奏：由于调性设在三个降号的降 E 大调，绝大部分三音与四音和弦无法依赖空弦，必须由左手四个手指在四根弦上精准搭起立体拱桥，音响气势如整支铜管军乐队齐奏。",
    "detailedIntroEn": "Caprice No. 14 in E-flat Major is Paganini’s ultimate study in three- and four-note chord projection, packing 280 multi-stop chord attacks into 944 notes like a blazing brass fanfare. Because the key of E-flat major offers almost no open-string shortcuts, the left hand must sculpt freestanding three- and four-finger chordal arches across the fingerboard while the bow draws resonant, bell-like attacks.",
    "practiceTips": [
      "拉奏密集三四音和弦切勿垂直往下硬砸琴弦，应以横向充沛弓速带动顺畅的低弦至高弦弧线，让琴板充分振动。",
      "降 E 大调和弦常需同一手指横按纯五度或四指并列高拱，务必在弓毛触弦前提前半拍摆好左手和弦框架。",
      "连续弓根下弓和弦之间利用提弓回落的自然圆周惯性，避免右肩和手肘肌肉僵死。"
    ],
    "practiceTipsEn": [
      "Draw horizontal bow speed across the strings rather than crushing vertically—clean sideways motion produces brassy resonance instead of scratch.",
      "Pre-set all three or four left-hand fingers slightly ahead of each chord attack, checking stopped fifths carefully in three-flat harmony.",
      "Use circular frog-retake rebounds between consecutive down-bow fanfare chords so the right shoulder stays loose and buoyant."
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
    "description": "高音区华丽八度双音序奏引出轻灵飞驰的连顿弓与三度双音快板（含 159 处双音与和弦）。",
    "techniqueFocus": [
      "Posato 序奏高把位歌唱性八度双音与大跨度跳跃",
      "Allegro 主部连顿弓与流畅连弓琶音交替控制",
      "双音和声收束处的音色统一与音准稳定性"
    ],
    "accentColor": "#4f46e5",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 91,
        "h": 1
      },
      {
        "s": 0.0097,
        "d": 0.008,
        "m": 91,
        "h": 1
      },
      {
        "s": 0.0195,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.026,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.039,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0487,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.0584,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.0714,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.0812,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.0909,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.1039,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.1136,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1234,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1364,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.1429,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.1558,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.1656,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.1753,
        "d": 0.008,
        "m": 90,
        "h": 1
      },
      {
        "s": 0.1883,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.2013,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.2143,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.2273,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.2403,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.2532,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.2727,
        "d": 0.013,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.2987,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.3117,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.3247,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.3377,
        "d": 0.013,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.3636,
        "d": 0.013,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3831,
        "d": 0.008,
        "m": 90,
        "h": 1
      },
      {
        "s": 0.3961,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.4091,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.4286,
        "d": 0.013,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.4545,
        "d": 0.013,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.4805,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.4935,
        "d": 0.0097,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.5195,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5325,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.5584,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.5714,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.5974,
        "d": 0.013,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.6234,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6494,
        "d": 0.0097,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6688,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.6883,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7013,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.7273,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7403,
        "d": 0.013,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.7792,
        "d": 0.013,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7922,
        "d": 0.013,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.8247,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.8312,
        "d": 0.013,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.8571,
        "d": 0.013,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8701,
        "d": 0.013,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.9026,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.9091,
        "d": 0.013,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.9351,
        "d": 0.013,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.9481,
        "d": 0.013,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.9805,
        "d": 0.008,
        "m": 67,
        "h": 1
      }
    ],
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
    "detailedIntro": "《e 小调第 15 号随想曲》以庄重宽广的 Posato 序奏开篇，高把位八度双音旋律在空旷音域中回荡出深邃高贵的歌剧宣叙气息；随后转入灵巧明快的 Allegro 主部，连弓折返跑句、清脆连顿弓与双音和声穿插辉映，全曲完整收录 159 处双音与多音和弦。",
    "detailedIntroEn": "Opening with a noble Posato introduction in soaring high-position octaves, Paganini’s Caprice No. 15 in E Minor unfolds like an operatic scena before plunging into an agile Allegro of slurred arpeggios, crisp flying staccato, and 159 multi-stop harmonies.",
    "practiceTips": [
      "序奏高把位八度需保持左手手掌框架恒定，让大臂带动整手在指板上顺滑定位。",
      "进入 Allegro 后把注意力转向右手指尖对弓杆的微控，使连弓与连顿弓在同一弓段内从容转换。",
      "快速琶音过弦时保持左手指尖提前预留，避免换弦瞬间出现左手滞后杂音。"
    ],
    "practiceTipsEn": [
      "Move the entire forearm and hand frame as one unit during the high-position octave introduction.",
      "In the Allegro, use nimble finger-flexibility on the bow stick to transition seamlessly between smooth slurs and crisp staccato.",
      "Prepare left-hand fingers slightly ahead of string crossings so arpeggiated harmonies ring cleanly."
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
    "description": "一气呵成、毫无喘息的 3/4 拍 g 小调无穷动急板，犀利的重音跨弦折返极具戏剧冲击力。",
    "techniqueFocus": [
      "高速无穷动分弓（Détaché）与棱角分明的切分重音咬弦",
      "四弦大幅度折返琶音中的右手手肘平面预判",
      "g 小调增二度（E♭–F♯）与高把位换把指距精准度"
    ],
    "accentColor": "#0284c7",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.0152,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.0326,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.05,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.0652,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.0826,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.1,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.1152,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1326,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.15,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.1652,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.1826,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.2,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.2152,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.2326,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.25,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.2652,
        "d": 0.008,
        "m": 61,
        "h": 1
      },
      {
        "s": 0.2826,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.3,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3152,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3326,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.35,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.3652,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.3826,
        "d": 0.008,
        "m": 58,
        "h": 1
      },
      {
        "s": 0.4,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.4152,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.4326,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.45,
        "d": 0.008,
        "m": 94,
        "h": 1
      },
      {
        "s": 0.4652,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4826,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.5152,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5326,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.55,
        "d": 0.008,
        "m": 89,
        "h": 1
      },
      {
        "s": 0.5652,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.5826,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.6,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.6152,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.6326,
        "d": 0.008,
        "m": 58,
        "h": 1
      },
      {
        "s": 0.65,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.6652,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6826,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.7,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7152,
        "d": 0.008,
        "m": 87,
        "h": 1
      },
      {
        "s": 0.7326,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.75,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.7652,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.7826,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8152,
        "d": 0.008,
        "m": 87,
        "h": 1
      },
      {
        "s": 0.8326,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.85,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.8652,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8826,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.9,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9152,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.9326,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.95,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.9652,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9826,
        "d": 0.008,
        "m": 60,
        "h": 1
      }
    ],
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
    "detailedIntro": "《g 小调第 16 号随想曲》（Presto）是帕格尼尼笔下最凌厉紧凑的无穷动风暴：从第一个十六分音符直至终末主和弦，715 个音符在 3/4 拍中全程疾驰、无一处休止。频繁突袭的不规则跨弦重音打破了常规三拍子惯性，在单旋律线条中折射出凌厉的低音支点与高音旋律隐伏复调。",
    "detailedIntroEn": "A breathless tempest from first bar to last, Paganini’s Caprice No. 16 in G Minor (Presto) hurtles through 715 uninterrupted sixteenth notes without a single rest. Fierce displaced accents on wide string-crossing leaps carve out dramatic compound-melody bass anchors against blazing scalar flights.",
    "practiceTips": [
      "将练习焦点放在中弓约十厘米的黄金区间，靠前臂平顺往复发力，仅在突强音（sf）瞬间用食指给予极短爆发咬弦。",
      "g 小调和声小调中的 E♭ 与 F♯ 构成增二度，高速跑动时注意二指与三指间距拉伸到位而不带起整手紧张。",
      "先以四音一组的虚线节奏型变奏慢练跨弦大跳，彻底消除换弦棱角后再恢复恒定急板。"
    ],
    "practiceTipsEn": [
      "Confine the basic détaché stroke to a compact zone near the middle of the bow, adding brief index-finger bite only on the accented leaps.",
      "Measure the augmented-second stretch (E♭ to F♯) cleanly from a relaxed hand frame without shifting wrist alignment.",
      "Practice wide string crossings in dotted rhythmic groupings at half tempo first to synchronize left fingers with right-arm elevation changes."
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
    "description": "先在浑厚 G 弦单弦飞跃至极高把位宣叙，随即化作灿烂欢腾的 6/8 拍高速平行三度双音库朗特舞曲（399 处双音）。",
    "techniqueFocus": [
      "G 弦单弦（Sul G）高把位歌唱与跨把大跳音色控制",
      "6/8 拍高速平行三度双音跳弓与连弓清晰度",
      "399 处双音进行中的指距微调与双弦均衡触发"
    ],
    "accentColor": "#0d9488",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.0215,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.0349,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.0484,
        "d": 0.008,
        "m": 89,
        "h": 1
      },
      {
        "s": 0.0618,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.078,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.0914,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1048,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.1183,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.1398,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.1801,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.1989,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.2124,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2285,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.2419,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.2554,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.2688,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2823,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.2957,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.3091,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3306,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.3629,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3763,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.3925,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4059,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.4194,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4328,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4462,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.4597,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.4731,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.4866,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5161,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.5403,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.5538,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5672,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.5806,
        "d": 0.0108,
        "m": 58,
        "h": 1
      },
      {
        "s": 0.6183,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.6344,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6478,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.6613,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.6909,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7043,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.7177,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.7366,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.75,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.7634,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.7823,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.7957,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8091,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8226,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.836,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.871,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8898,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.9032,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9167,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.9328,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9462,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9597,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9731,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9866,
        "d": 0.008,
        "m": 64,
        "h": 1
      }
    ],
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
    "detailedIntro": "《C 大调第 18 号随想曲》先以极具戏剧性的 G 弦独奏慢板（Sul G）开场，在单根低音弦上展现出男中音般的浓郁共鸣；紧接着骤然切入灿烂轻快的 6/8 拍「库朗特舞曲」（Corrente: Allegro），一连串令人目眩的高速平行三度双音在指板上轻灵跳跃，全谱 1,069 个音符中多达 399 处双音与和弦。",
    "detailedIntroEn": "Caprice No. 18 in C Major opens with a dramatic rhetorical introduction played entirely on the G string up into high positions, then bursts into a sparkling 6/8 \"Corrente: Allegro\" driven by 399 rapid parallel-third double stops dancing buoyantly across the fingerboard.",
    "practiceTips": [
      "开篇 G 弦高把位演奏时需将触弦点适度靠近指板一些并保持充沛弓速，防止粗弦高把位发音发闷或破音。",
      "进入库朗特平行三度快板后，左手一、三指与二、四指交替必须像双排琴键般轻快同步起落。",
      "右手在双音 6/8 拍律动中保持每小节两大拍的舞蹈弹性，切忌每颗八分音符平均死压。"
    ],
    "practiceTipsEn": [
      "Give the high-position Sul G introduction generous bow speed slightly away from the bridge so the thick G string speaks warmly without choking.",
      "Train the alternating 1–3 and 2–4 finger pairs in the Corrente to drop and release as synchronized units.",
      "Shape the 6/8 double-stop dance around two buoyant dotted-quarter pulses per bar rather than heavy note-by-note accents."
    ]
  },
  {
    "id": "vet-paganini-op1-20",
    "slug": "paganini-caprice-20-in-d-major-op-1-no-20",
    "instrument": "violin",
    "titleZh": "D 大调第 20 号随想曲「风笛田园」Op. 1 No. 20",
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
    "description": "在持续共鸣的 D 空弦低音长音上方编织柔美双音六度田园牧歌（174 处双音），中段绽放璀璨华丽的颤音与飞快跑句。",
    "techniqueFocus": [
      "D 空弦持续低音（Drone）与 A/E 弦高把位歌唱双音平面维持",
      "双音连弓揉弦中避免手指误触空弦共鸣",
      "中段小调高速十六分音符装饰跑句与连跳弓清晰度"
    ],
    "accentColor": "#16a34a",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.0286,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.019,
        "d": 0.008,
        "m": 88,
        "h": 1
      },
      {
        "s": 0.0429,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.0571,
        "d": 0.0286,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.0762,
        "d": 0.008,
        "m": 90,
        "h": 1
      },
      {
        "s": 0.1,
        "d": 0.0143,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.1333,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.1429,
        "d": 0.0143,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.1667,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1905,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.2,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2143,
        "d": 0.0095,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.231,
        "d": 0.008,
        "m": 61,
        "h": 1
      },
      {
        "s": 0.25,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.2607,
        "d": 0.008,
        "m": 61,
        "h": 1
      },
      {
        "s": 0.2738,
        "d": 0.008,
        "m": 61,
        "h": 1
      },
      {
        "s": 0.2929,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.3071,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.3179,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.3369,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.35,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.3714,
        "d": 0.008,
        "m": 97,
        "h": 1
      },
      {
        "s": 0.3929,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.4071,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.4232,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.4393,
        "d": 0.008,
        "m": 61,
        "h": 1
      },
      {
        "s": 0.45,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.4661,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.4857,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.4964,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.5095,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.5286,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.5393,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.5643,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.575,
        "d": 0.008,
        "m": 58,
        "h": 1
      },
      {
        "s": 0.594,
        "d": 0.008,
        "m": 61,
        "h": 1
      },
      {
        "s": 0.6071,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.6179,
        "d": 0.008,
        "m": 58,
        "h": 1
      },
      {
        "s": 0.6369,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.6536,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.6643,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6804,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6964,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.7179,
        "d": 0.008,
        "m": 90,
        "h": 1
      },
      {
        "s": 0.7429,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.7536,
        "d": 0.008,
        "m": 61,
        "h": 1
      },
      {
        "s": 0.7667,
        "d": 0.008,
        "m": 61,
        "h": 1
      },
      {
        "s": 0.7857,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.7964,
        "d": 0.008,
        "m": 61,
        "h": 1
      },
      {
        "s": 0.8095,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.8298,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.8429,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8536,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.8726,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.8857,
        "d": 0.008,
        "m": 90,
        "h": 1
      },
      {
        "s": 0.9071,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.9214,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.9429,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.9589,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.975,
        "d": 0.008,
        "m": 71,
        "h": 1
      }
    ],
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
    "detailedIntro": "《D 大调第 20 号随想曲》是帕格尼尼最温暖迷人的田园诗篇：首尾两段以绵延不绝的 D4 空弦作为风笛式持续低音（Musette Drone），上方声部在 A 弦与 E 弦高把位舒展优美的三连音与六度双音旋律（共 174 处双音和弦）；中段则转入明快炫技的十六分音符华彩跑动，动静相宜、韵味悠长。",
    "detailedIntroEn": "One of Paganini’s most enchanting lyrical inspirations, Caprice No. 20 in D Major sustains an unbroken open-D bagpipe drone beneath a warm, singing upper voice in high-position A-string cantilenas and double stops (174 multi-stop events), framing a sparkling sixteenth-note virtuoso middle episode.",
    "practiceTips": [
      "维持 D 空弦持续音与 A 弦高把位旋律同响时，左手手指必须高立垂直落弦，留出充足拱度以免擦碰振动的 D 弦。",
      "右手弓毛在 D、A 两弦平面上分配重量要“轻空弦、重按弦”，让高把位旋律声部自然浮现于风笛低音之上。",
      "中段快速十六分音符走句注重每拍首音的指尖清晰度，尾声重回持续低音时放缓呼吸营造田园余晖。"
    ],
    "practiceTipsEn": [
      "Arch the left-hand fingers steeply on the A string so the underside of the fingertips never brushes the vibrating open-D drone.",
      "Tilt bow weight slightly toward the stopped A-string melody so the singing upper line projects warmly above the open-D pedal.",
      "Articulate the agile middle episode with light, crystalline finger action before settling smoothly back into the pastoral drone."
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
    "description": "优雅俏皮的三度、六度双音装饰主题与激昂跨弦的 Minore 小调形成强烈戏剧对比（共 198 处双音与和弦）。",
    "techniqueFocus": [
      "Marcato 双音三度、六度与短促装饰音的干脆咬弦",
      "Minore 段落大幅隔弦跳越与左手高把位支撑",
      "3/4 拍舞曲弹性与多音和弦终止句控制"
    ],
    "accentColor": "#ca8a04",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.0174,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.0349,
        "d": 0.0174,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.0756,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0872,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0988,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.1221,
        "d": 0.0116,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.157,
        "d": 0.0174,
        "m": 88,
        "h": 1
      },
      {
        "s": 0.2151,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.2267,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2384,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2791,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2907,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.3023,
        "d": 0.008,
        "m": 94,
        "h": 1
      },
      {
        "s": 0.3198,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.3314,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.343,
        "d": 0.008,
        "m": 89,
        "h": 1
      },
      {
        "s": 0.3605,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.3721,
        "d": 0.008,
        "m": 96,
        "h": 1
      },
      {
        "s": 0.3837,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.4012,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.4128,
        "d": 0.008,
        "m": 91,
        "h": 1
      },
      {
        "s": 0.4302,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.4419,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.4535,
        "d": 0.0174,
        "m": 96,
        "h": 1
      },
      {
        "s": 0.4942,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.5058,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.5174,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5581,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.5756,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.5814,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.593,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.6047,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.6163,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.6221,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.6395,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.6512,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.657,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6686,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.6802,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.6919,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.6977,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.7093,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.7209,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7267,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.75,
        "d": 0.0174,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.7733,
        "d": 0.008,
        "m": 58,
        "h": 1
      },
      {
        "s": 0.7849,
        "d": 0.008,
        "m": 58,
        "h": 1
      },
      {
        "s": 0.7965,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.843,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8576,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.8692,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.875,
        "d": 0.008,
        "m": 61,
        "h": 1
      },
      {
        "s": 0.8895,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.9012,
        "d": 0.008,
        "m": 88,
        "h": 1
      },
      {
        "s": 0.9157,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.9302,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.9448,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.9564,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.9709,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.9855,
        "d": 0.008,
        "m": 77,
        "h": 1
      }
    ],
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
    "detailedIntro": "《F 大调第 22 号随想曲》（Marcato）在首尾乐段展现出古典宫廷舞曲般的风趣与精致，大量双音三度、六度与灵巧的三十二分音符装饰回音交织出明朗光泽；中段 Minore 则陡然掀起紧凑的跨弦风暴，全曲 1,169 个音符中保留 198 处真实双音与三音和弦。",
    "detailedIntroEn": "Paganini’s Caprice No. 22 in F Major pairs a poised, witty Marcato outer section rich in double-stop thirds, sixths, and sparkling ornamental turns (198 multi-stop events across 1,169 notes) with a fiery Minore middle episode of dramatic cross-string leaps.",
    "practiceTips": [
      "主部双音间的三十二分音符装饰音要紧贴拍点、轻盈弹射，切勿拖慢 3/4 拍 Marcato 的明快律动。",
      "F 大调含 B♭，双音六度转换时注意低音手指与高音手指之间大小六度的半音指距切换。",
      "Minore 段落跨弦时让右臂提前贴近目标弦平面，保证低音与高音两条隐伏声部线条同样清晰。"
    ],
    "practiceTipsEn": [
      "Snap the thirty-second-note ornamental turns cleanly inside the beat without delaying the buoyant 3/4 Marcato pulse.",
      "Track major- versus minor-sixth finger spacing carefully around B♭ in F-major double stops.",
      "Anticipate string-plane shifts in the Minore so both low bass anchors and high melodic peaks ring with equal clarity."
    ]
  },
  {
    "id": "vet-paganini-op1-24",
    "slug": "paganini-caprice-24-violin",
    "instrument": "violin",
    "titleZh": "a 小调第 24 号随想曲（完整主题、11 段变奏与终曲）Op. 1 No. 24",
    "titleEn": "Caprice No. 24 in A Minor, Op. 1 No. 24 (Complete Theme, 11 Variations & Finale)",
    "composer": "尼科罗·帕格尼尼 Niccolò Paganini",
    "category": "etude",
    "difficulty": 10,
    "difficultyLabel": "10 级",
    "bpm": 112,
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
    "description": "小提琴文献至高无上的压轴神作，完整呈现原谱主题、全部 11 段炫技变奏与辉煌终曲（1708 音符，261 处八度/三度/十度双音与三四音和弦）。",
    "techniqueFocus": [
      "全部 11 段变奏百科全书式炫技（飞跳抛弓、八度、平行三度与十度、四弦和弦、左手拨弦变奏与极高把位）",
      "第 3 变奏八度、第 6 变奏三度与十度、第 8 变奏连续三四音柱式和弦的立体声部控制",
      "终曲三八度大琶音与直抵 E7（MIDI 100）极高音区的明亮穿透力"
    ],
    "accentColor": "#f43f5e",
    "previewNotes": [
      {
        "s": 0.013,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.0213,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.0324,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0407,
        "d": 0.0167,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.0657,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0741,
        "d": 0.0111,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.1074,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1157,
        "d": 0.008,
        "m": 95,
        "h": 1
      },
      {
        "s": 0.1269,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.1491,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1602,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.1685,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.1935,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.2157,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.2296,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.238,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3037,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.3167,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.3333,
        "d": 0.008,
        "m": 89,
        "h": 1
      },
      {
        "s": 0.3556,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.3685,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.3944,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.4074,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.4241,
        "d": 0.008,
        "m": 88,
        "h": 1
      },
      {
        "s": 0.4463,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.4593,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.4852,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.4981,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.5111,
        "d": 0.008,
        "m": 88,
        "h": 1
      },
      {
        "s": 0.5333,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.5481,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.5704,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.5926,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.6056,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.6185,
        "d": 0.008,
        "m": 56,
        "h": 1
      },
      {
        "s": 0.6315,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.6778,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6889,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7056,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.7167,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7333,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.7444,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7556,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7722,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.7833,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.8,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8111,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8278,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.8389,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.85,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8667,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.8778,
        "d": 0.008,
        "m": 89,
        "h": 1
      },
      {
        "s": 0.8944,
        "d": 0.008,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.9056,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.9167,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.9333,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.9444,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9556,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9722,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.9833,
        "d": 0.008,
        "m": 72,
        "h": 1
      }
    ],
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
    "detailedIntro": "压轴整部《24 首无伴奏小提琴随想曲》的《a 小调第 24 号随想曲》是音乐史上最具传奇色彩的炫技丰碑，其凌厉干脆的 2/4 拍主题先后激发了李斯特、勃拉姆斯、拉赫玛尼诺夫与卢托斯瓦夫斯基创作传世变奏巨作。本完整原谱一音不删地收录了主题、全部 11 段变奏与大调终曲（共 1,708 个音符、261 处双音及三四音和弦）：涵盖飞跳琶音、忧郁八度（第 3 变奏）、半音飞驰（第 4 变奏）、平行三度与十度对歌（第 6 变奏）、密集三四音柱式和弦风暴（第 8 变奏）、著名的左右手交替拨奏音型（第 9 变奏）、极高把位歌唱（第 10 变奏）以及辉煌壮丽的 A 大调终曲。",
    "detailedIntroEn": "Crowning Niccolò Paganini’s Op. 1 and inspiring immortal variations by Liszt, Brahms, Rachmaninoff, and Lutosławski, Caprice No. 24 in A Minor stands as the ultimate touchstone of violin artistry. Presented here completely unabridged—Tema, all eleven Variations, and the A-major Finale (1,708 notes with 261 authentic double, triple, and quadruple stops)—it traverses flying spiccato arpeggios, brooding octaves (Var. 3), chromatic flights (Var. 4), singing parallel thirds and tenths (Var. 6), four-string chordal barrages (Var. 8), the famous left-hand pizzicato variation (Var. 9), stratospheric cantabile (Var. 10), and blazing finale arpeggios reaching high E7.",
    "practiceTips": [
      "主题每小节第一拍八分音符后的半拍休止是全曲弹性核心：利用这半拍轻巧将弓提回中弓平衡点，使第二拍四个十六分音符颗粒清脆。",
      "面对第 3 变奏八度、第 6 变奏十度与第 8 变奏密集三四音和弦，务必保持左手拇指随把位松弛滑动，用横向弓速拉出通透共鸣而非蛮力压弦。",
      "在第 10 变奏与终曲冲上 E 弦极高把位（C7–E7）时，半音指距窄如毫厘，需减轻指尖按压力度并以贴近琴码的快速运弓激发泛音光泽。"
    ],
    "practiceTipsEn": [
      "Use the eighth-note rest on the upbeat of beat 1 in the Tema to rebound lightly to the bow’s balance point before launching the four crisp sixteenth notes.",
      "Across the polyphonic landmarks—Variation 3 octaves, Variation 6 thirds and tenths, and Variation 8 three- and four-note chords—keep the left thumb mobile and draw fast horizontal bow strokes rather than vertical crunch.",
      "In Variation 10 and the A-major Finale ascending to high E7, lighten left-finger pressure on the ultra-narrow semitones and play close to the bridge with focused speed."
    ]
  },
  {
    "id": "vet-kreutzer-02",
    "slug": "kreutzer-etude-2-violin",
    "instrument": "violin",
    "titleZh": "克莱采尔第 2 号练习曲（C 大调分弓与弓法基石）",
    "titleEn": "Kreutzer Etude No. 2 in C Major (42 Études ou Caprices)",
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
    "description": "巴黎音乐学院小提琴教学体系第一块弓法试金石，据 G. Schirmer 1894 公版原谱完整收录（C5–E5–G5–F5 经典开篇）。",
    "techniqueFocus": [
      "上半弓与全弓宽广均匀的分弓（Détaché）发音",
      "第一至第三、四把位顺畅换把与调性转折音准",
      "二十余种经典连分弓变奏（2+2、3+1、1+3、顿弓）基础"
    ],
    "accentColor": "#3b82f6",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.0151,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.0331,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.0482,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.0663,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0813,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0994,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.1145,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1325,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.1476,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.1657,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.1807,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1988,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.2139,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2319,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.25,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.2651,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.2831,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.2982,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3163,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.3313,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.3494,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3645,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3825,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3976,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4157,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.4307,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4488,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4639,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.4819,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.5151,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.5331,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.5482,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5663,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.5813,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.5994,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6145,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6325,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6476,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.6657,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.6807,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.6988,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.7139,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.7319,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.75,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.7651,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.7831,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7982,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8163,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8313,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8494,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8645,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8825,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8976,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9157,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9307,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.9488,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.9639,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9819,
        "d": 0.008,
        "m": 77,
        "h": 1
      }
    ],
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
    "detailedIntro": "罗道夫·克莱采尔于 1796 年创作的《42 首练习曲或随想曲》被誉为“小提琴家的圣经”，而这首《C 大调第 2 号练习曲》（以标志性的 C5–E5–G5–F5–E5–F5–D5–E5 级进盘旋开篇）更是全世界每位小提琴学子锤炼右手运弓的必经之路。本谱据 1894 年纽约施尔默（G. Schirmer, Plate 11715）公版原谱完整收录全部 25 小节（393 个十六分音符），从明亮的 C 大调自然延展至属调 G 大调、关系小调 a 小调及下属调色彩，结构精炼而充满古典呼吸。",
    "detailedIntroEn": "Composed around 1796 by Paris Conservatoire pioneer Rodolphe Kreutzer, Etude No. 2 in C Major—instantly recognizable from its opening C5–E5–G5–F5–E5–F5–D5–E5 sixteenth-note contour—is the universal cornerstone of modern bow technique. Engraved complete from the 1894 G. Schirmer Urtext edition (25 bars, 393 notes), its clean harmonic journey through G major, A minor, and F major provides the definitive canvas for détaché, martelé, and slurred bowing variations.",
    "practiceTips": [
      "先用上半弓（中弓至弓尖）拉奏饱满连贯的分弓，依靠小臂如钟摆般顺畅开合，确保琴弓始终与琴码完全平行。",
      "进入升 F、升 G 与降 B 的转调乐句时，提前让左手手指预备半音指距，在高速十六分音符中做到换把无痕迹。",
      "熟练原谱分弓后，可依次套用“两连两分”、“一分三连”及中弓跳弓变奏，全面激活右腕与手指的协同弹性。"
    ],
    "practiceTipsEn": [
      "Master the study first in broad upper-half détaché, letting the forearm open and close smoothly from the elbow while keeping the hair strictly parallel to the bridge.",
      "Prepare F♯, G♯, and B♭ accidentals early in the left hand so the modulations through G major, A minor, and F major ring without pitch slides.",
      "Once evenness is secure, cycle through Kreutzer’s classic bowing variants (two-slurred/two-separate, one-separate/three-slurred, and spiccato)."
    ]
  },
  {
    "id": "vet-kreutzer-06",
    "slug": "kreutzer-etude-6-in-c-major",
    "instrument": "violin",
    "titleZh": "克莱采尔第 6 号练习曲（C 大调顿弓与跨弦大跳）",
    "titleEn": "Kreutzer Etude No. 6 in C Major (Martelé Study)",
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
    "description": "12/8 拍刚劲果断的弓尖与全弓重顿弓（Martelé）名篇，音域自 G3 空弦直冲极高把位 E7（MIDI 100）。",
    "techniqueFocus": [
      "锤击顿弓（Martelé）“先咬死、快抽弓、即刻放松”发力机制",
      "四弦大跨度分解和弦跳越中的右臂平面精准定位",
      "直达高把位的纵深音域爬升与音准框架"
    ],
    "accentColor": "#2563eb",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0143,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.0286,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.0429,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.0643,
        "d": 0.008,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.0786,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.0929,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.1071,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1286,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.1429,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.1571,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.1714,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.1929,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.2071,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2214,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.2429,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.2571,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2714,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.2857,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.3071,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3214,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.3357,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.35,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.3714,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.3857,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.4,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4143,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.4357,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.45,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.4643,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.4857,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.5,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.5143,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.5286,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.55,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.5643,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5786,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.5929,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.6143,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.6286,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.6429,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6571,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.6786,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.6929,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7071,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.7286,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.7429,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.7571,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.7714,
        "d": 0.008,
        "m": 88,
        "h": 1
      },
      {
        "s": 0.7929,
        "d": 0.008,
        "m": 93,
        "h": 1
      },
      {
        "s": 0.8071,
        "d": 0.0214,
        "m": 96,
        "h": 1
      },
      {
        "s": 0.8357,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.85,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.8714,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8857,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.9143,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.9357,
        "d": 0.008,
        "m": 88,
        "h": 1
      },
      {
        "s": 0.95,
        "d": 0.008,
        "m": 91,
        "h": 1
      },
      {
        "s": 0.9643,
        "d": 0.008,
        "m": 95,
        "h": 1
      }
    ],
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
    "detailedIntro": "克莱采尔《C 大调第 6 号练习曲》是小提琴重顿弓（Martelé）训练的最高典范。在宽阔的 12/8 拍中，音符以大幅度分解和弦自浑厚的 G3 空弦一路攀升至璀璨高把位，每一弓都要求在起音前先凝聚清晰的琴毛咬弦感（Pinch），随即在一瞬间果断释放弓速并留出干净休止共鸣。",
    "detailedIntroEn": "Kreutzer’s Etude No. 6 in C Major (12/8 Moderato) is the classic conservatory study for incisive martelé bowing across sweeping arpeggio leaps spanning from open G3 to the upper fingerboard. Every eighth note demands a crisp pre-attack pinch of the hair, an instantaneous horizontal release, and complete relaxation between strokes.",
    "practiceTips": [
      "每拉完一弓顿弓必须在弓毛停稳的瞬间彻底松开右手食指压力，绝不能带着死压去准备下一音，否则声音会干瘪刺耳。",
      "在跨弦大跳的停顿间隙内提前把右手肘调整到下一根目标弦的平面上，做到“先换弦、再发声”。",
      "高把位大跳音阶爬升时目光与听觉提前锁定顶音位置，保持左手拇指紧随手掌上移。"
    ],
    "practiceTipsEn": [
      "Release index-finger pressure completely the instant each martelé stroke stops; holding pressure during the silence chokes the violin’s ring.",
      "Pivot the right elbow silently onto the new string plane during the micro-pause between martelé notes before launching the next attack.",
      "Keep the left thumb advancing fluidly beneath the neck on the sweeping climbs into high positions."
    ]
  },
  {
    "id": "vet-kreutzer-08",
    "slug": "kreutzer-etude-8-in-e-major",
    "instrument": "violin",
    "titleZh": "克莱采尔第 8 号练习曲（E 大调琶音与把位贯通）",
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
    "description": "四个升号的 E 大调全指板分解和弦名篇（完整 56 小节，661 音符），锤炼无空弦把位框架与跨四弦流畅度。",
    "techniqueFocus": [
      "四个升号（E 大调及关系升 c 小调）纯正指距框架建立",
      "一至高把位连续分解和弦换把的无痕衔接",
      "6/8 拍连分弓中的右手大臂圆弧换弦轨迹"
    ],
    "accentColor": "#1d4ed8",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.0143,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.0321,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0464,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.0643,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.0821,
        "d": 0.008,
        "m": 58,
        "h": 1
      },
      {
        "s": 0.0964,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.1143,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.1286,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1464,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.1643,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.1786,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.1964,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.2143,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.2286,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.2464,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.2607,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.2786,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.2964,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.3107,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3286,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.3429,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.3607,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3786,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.3929,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.4107,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.4286,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.4429,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.4607,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.475,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.4929,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5107,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.525,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5429,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5571,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.575,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.5929,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.6071,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.625,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.6429,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6571,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.675,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.6893,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.7071,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.725,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.7393,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.7571,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.7714,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.7893,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.8071,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.8214,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8393,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.8571,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.8714,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.8893,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9036,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.9214,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9393,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.9536,
        "d": 0.008,
        "m": 88,
        "h": 1
      },
      {
        "s": 0.9714,
        "d": 0.008,
        "m": 83,
        "h": 1
      }
    ],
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
    "detailedIntro": "《E 大调第 8 号练习曲》以绵延起伏的 6/8 拍分解和弦贯穿全曲 56 小节（661 个音符）。由于四个升号的调性几乎排除了 G、D、A 空弦在主三和弦中的依赖，左手必须在第一把位至高把位的连续切换中建立极其稳固的四指手型框架，是打通全指板音准与四弦圆润过渡的核心练习曲。",
    "detailedIntroEn": "Spanning 56 measures (661 notes) in radiant four-sharp E major, Kreutzer’s Etude No. 8 drives continuous 6/8 broken-chord waves across all four strings and high positions. Because E major largely bypasses open-string crutches, the study builds rock-solid left-hand frame geometry alongside fluid, rounded string crossings.",
    "practiceTips": [
      "把每半小节六个音作为一个完整的和弦手型来思考，手指尽可能在弦上成组保留，以检验三度与四度音程框架。",
      "升 D、升 F、升 G、升 C 四个升号处贴紧高半音导音倾向，使 E 大调色彩清亮通透。",
      "右手跨越四弦拉奏琶音时走平滑弧线而非折线，避免换弦处产生突兀棱角。"
    ],
    "practiceTipsEn": [
      "Group each six-note arpeggio figure as a single left-hand chordal hand frame, keeping fingers down wherever possible to stabilize intonation.",
      "Place leading tones (D♯, G♯, and secondary sharps) cleanly high toward their resolutions for a radiant E-major ring.",
      "Guide the right arm in smooth, continuous arcs across the four strings rather than angular step-by-step jerks."
    ]
  },
  {
    "id": "vet-kreutzer-09",
    "slug": "kreutzer-etude-9-in-f-major",
    "instrument": "violin",
    "titleZh": "克莱采尔第 9 号练习曲（F 大调左手手指独立与耐力）",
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
    "description": "完整 102 小节（1166 音符）的左手手指交替耐力长卷，专攻相邻手指特别是三、四指在高、低把位下的敏捷独立。",
    "techniqueFocus": [
      "左手相邻手指（尤以 2–3 指、3–4 指）高频交替独立性",
      "长连弓运行中规避左前臂肌肉酸胀的省力起落指",
      "各把位固定手型内的音准零漂移控制"
    ],
    "accentColor": "#0369a1",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.013,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.0292,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.0455,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.0617,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0779,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0942,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.1104,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1266,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1429,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.1591,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1753,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.1916,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2078,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.224,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2403,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2565,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2727,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.289,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.3052,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3214,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.3344,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.3506,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.3669,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3831,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4351,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.4513,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4675,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.4838,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.5,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5162,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.5325,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.5487,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.5649,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.5812,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5974,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.6136,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.6299,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.6461,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.6623,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.6786,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6916,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7078,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.724,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.7403,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.7565,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.7727,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.789,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.8052,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.8214,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.8377,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.8539,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.8701,
        "d": 0.008,
        "m": 58,
        "h": 1
      },
      {
        "s": 0.8864,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.9026,
        "d": 0.008,
        "m": 58,
        "h": 1
      },
      {
        "s": 0.9188,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.9351,
        "d": 0.008,
        "m": 58,
        "h": 1
      },
      {
        "s": 0.9513,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.9675,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.9838,
        "d": 0.008,
        "m": 65,
        "h": 1
      }
    ],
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
    "detailedIntro": "长达 102 小节、共计 1,166 个音符的克莱采尔《F 大调第 9 号练习曲》，是一场针对左手手指独立性与放松耐力的马拉松试炼。乐曲通过密集重复的二度、三度回旋音型，在不同把位轮番锤炼每一对相邻手指（尤其是最薄弱的三指与四指），要求在漫长连弓下依然粒粒均匀、毫无粘连。",
    "detailedIntroEn": "Unfolding across 102 measures and 1,166 notes, Kreutzer’s Etude No. 9 in F Major is the definitive endurance marathon for left-hand finger independence. Persistent oscillating neighbor figures systematically work every adjacent finger pair—especially the third and fourth fingers—across positions under long, unforgiving slurs.",
    "practiceTips": [
      "练习此曲最大的忌讳是用力死敲指板：重点关注手指“敏捷抬离”的弹性，指尖只需最小必要重量触弦，小臂才能持久不酸。",
      "当音型移入三指与四指交替时，把左手肘适度向内微送，使小指呈自然圆拱站立于弦正上方。",
      "长连弓分配必须像刻度尺般均匀，不在左手费力处无意间加快弓速。"
    ],
    "practiceTipsEn": [
      "Focus on brisk, elastic finger release from the base knuckle rather than hammering downward—minimal stop weight prevents forearm fatigue over 102 bars.",
      "Bring the left elbow slightly inward during 3–4 finger oscillations so the pinky drops from a curved arch instead of collapsing flat.",
      "Keep bow speed steady across long slurs, resisting the reflex to rush the bow whenever the left hand works hard."
    ]
  },
  {
    "id": "vet-kreutzer-13",
    "slug": "kreutzer-etude-13-in-a-major",
    "instrument": "violin",
    "titleZh": "克莱采尔第 13 号练习曲（A 大调波浪换弦与色彩和声）",
    "titleEn": "Kreutzer Etude No. 13 in A Major (Bariolage Study)",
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
    "description": "音乐性极美的 A 大调长连弓波浪换弦（Bariolage）名作，完整 87 小节（1355 音符）展现出巴赫前奏曲般的和声律动。",
    "techniqueFocus": [
      "一弓多音连贯波浪换弦（Bariolage）的右腕柔韧摆动",
      "左手像拉双音与三音和弦一样整组保留手指",
      "半音和声推进中的动态渐强渐弱色彩层次"
    ],
    "accentColor": "#0f766e",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.0149,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0299,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.0485,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.0634,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0821,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.097,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1157,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1306,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1493,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.1642,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.1828,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1978,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.2164,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.2313,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.25,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.2649,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.2799,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.2985,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.3134,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.3321,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.347,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.3657,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.3806,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.3993,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.4142,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.4328,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.4478,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.4664,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.4813,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.5,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5149,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5299,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5485,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.5634,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.5821,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.597,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.6157,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6306,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6493,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.6642,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6828,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6978,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7164,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.7313,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.75,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7649,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7799,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.7985,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.8134,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.8321,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.847,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.8657,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.8806,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.8993,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9142,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9328,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.9478,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.9664,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9813,
        "d": 0.008,
        "m": 76,
        "h": 1
      }
    ],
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
    "detailedIntro": "《A 大调第 13 号练习曲》是《克莱采尔 42 首》中最富音乐魅力的篇章之一（完整 87 小节，1,355 个音符）。绵延不断的十六分音符连弓波浪在相邻两弦与三弦间轻柔起伏，层层推进的半音模进与挂留和声听似巴赫《E 大调无伴奏组曲前奏曲》的浪漫回响，要求左手始终以多音和弦手型成组预按。",
    "detailedIntroEn": "Beloved for its radiant harmonic poetry across 87 measures (1,355 notes), Kreutzer’s Etude No. 13 in A Major weaves undulating slurred bariolage waves reminiscent of Bach’s solo preludes. Chromatic voice-leading unfolds inside broken chords that require the left hand to hold complete double- and triple-stop voicings simultaneously.",
    "practiceTips": [
      "把每小节分解音型直接合并成双音或三音和弦慢拉一遍：左手必须全程保留共鸣指，绝不可按完一个抬一个。",
      "右手波浪换弦完全依靠手腕与手指的柔顺微动完成，大臂保持在相邻两弦之间的中间平面不动。",
      "倾听每小节和声内部的半音导音走向，用弓速深浅勾勒出浪潮般的渐强与收拢。"
    ],
    "practiceTipsEn": [
      "Practice blocking every broken figure first as simultaneous double or triple stops, keeping fingers planted across strings throughout each harmony.",
      "Generate the undulating bariolage from supple wrist oscillation while keeping the upper arm poised quietly on the shared midpoint plane.",
      "Bring out the inner chromatic voice-leading with subtle bow-speed swells and tapers across harmonic sequences."
    ]
  },
  {
    "id": "vet-kreutzer-24",
    "slug": "kreutzer-etude-24-in-g-minor-octaves",
    "instrument": "violin",
    "titleZh": "克莱采尔第 24 号练习曲（g 小调八度双音专修）",
    "titleEn": "Kreutzer Etude No. 24 in G Minor (Octave Study)",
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
    "description": "雄浑刚健的全程八度双音巨制（完整 46 小节，1392 音符，696 处纯八度双音），锻造左手一四指八度框架黄金标准。",
    "techniqueFocus": [
      "696 处纯八度双音的一、四指框架锁定与把位纵向间距微调",
      "双弦同步有力起弓与琴马中线平面稳定",
      "g 小调旋律与和声小调音阶在八度移把中的精准定位"
    ],
    "accentColor": "#7e22ce",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.0151,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.0301,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.0482,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0633,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.0813,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0964,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1114,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.1295,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1446,
        "d": 0.0241,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.1867,
        "d": 0.008,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.2018,
        "d": 0.008,
        "m": 56,
        "h": 1
      },
      {
        "s": 0.2169,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.2349,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.25,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.2681,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.2831,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.2982,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.3163,
        "d": 0.008,
        "m": 61,
        "h": 1
      },
      {
        "s": 0.3313,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.3494,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.3645,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.3795,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.3976,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.4127,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.4307,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.4458,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.4608,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.4789,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.494,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.512,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5271,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5422,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.5602,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5753,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.5934,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.6084,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.6235,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.6416,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6566,
        "d": 0.008,
        "m": 87,
        "h": 1
      },
      {
        "s": 0.6747,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.6898,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.7048,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.7229,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.738,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.756,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.7711,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.7861,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.8042,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.8193,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.8373,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8524,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.8675,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8855,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.9006,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.9187,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.9337,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.9488,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.9669,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9819,
        "d": 0.008,
        "m": 86,
        "h": 1
      }
    ],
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
    "detailedIntro": "克莱采尔《g 小调第 24 号练习曲》（Allegro energico）是小提琴八度双音技术的里程碑教材：全曲 46 小节、1,392 个音符由 696 组纯八度双音一气呵成。从浑厚的 G3–G4 空弦八度出发，音阶与分解和弦在全指板大步流星地上下驰骋，锤炼左手一、四指刚柔并济的八度手架与双弦洪亮均衡的共鸣。",
    "detailedIntroEn": "Kreutzer’s Etude No. 24 in G Minor (Allegro energico) is a powerhouse monument to octave technique: every single onset across its 46 measures (1,392 notes, 696 simultaneous double stops) is a resonant pure octave. Marching from the G3–G4 foundation up into brilliant upper positions, it forges an unshakable 1–4 hand frame and balanced two-string projection.",
    "practiceTips": [
      "八度移把时耳朵先追踪低音一指（向导指），同时记住把位越高指板半音越窄，一、四指距离必须随之上收微缩。",
      "左手二、三指轻柔悬空贴近一指，切勿高高翘起导致手背肌腱紧绷而影响滑移速度。",
      "右手将弓毛稳稳压在两根相邻琴弦的等分平面上，稍微多照顾低音粗弦一点重量，八度融合感便会倍增。"
    ],
    "practiceTipsEn": [
      "Lead every shift audibly and physically with the first finger while progressively narrowing the 1–4 span as you climb higher up the fingerboard.",
      "Keep the unused second and third fingers relaxed close above the strings—lifting them high locks the back of the hand.",
      "Balance bow weight slightly toward the thicker lower string on the shared double-stop plane for an organ-like blended octave."
    ]
  },
  {
    "id": "vet-kreutzer-32",
    "slug": "kreutzer-etude-32-in-f-major-double-stops",
    "instrument": "violin",
    "titleZh": "克莱采尔第 32 号练习曲（F 大调二声部复调双音开启篇）",
    "titleEn": "Kreutzer Etude No. 32 in F Major (Double-Stop Counterpoint)",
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
    "description": "正式揭开《克莱采尔》后十一首复调双音系列的序幕（44 小节，145 处双音），训练长音持续声部与流动对位声部并行。",
    "techniqueFocus": [
      "一指持续保留长音的同时其余手指在邻弦流畅走句",
      "二度、三度、六度与七度挂留双音的纯净解决",
      "双声部不同时值下的弓毛双弦平稳贴合"
    ],
    "accentColor": "#6d28d9",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.0094,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.0094,
        "d": 0.0094,
        "m": 88,
        "h": 1
      },
      {
        "s": 0.0377,
        "d": 0.0094,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.0472,
        "d": 0.0094,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.0755,
        "d": 0.0094,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.0943,
        "d": 0.0094,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.1132,
        "d": 0.0094,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.1321,
        "d": 0.0094,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.1509,
        "d": 0.0094,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1698,
        "d": 0.0094,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.1887,
        "d": 0.0094,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.1981,
        "d": 0.0094,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.217,
        "d": 0.0094,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.2264,
        "d": 0.0094,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.2358,
        "d": 0.0094,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.2547,
        "d": 0.0094,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.2642,
        "d": 0.0283,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.2925,
        "d": 0.0094,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.3396,
        "d": 0.0094,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.3491,
        "d": 0.0094,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.3585,
        "d": 0.0094,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.3679,
        "d": 0.0094,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.3868,
        "d": 0.0094,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4151,
        "d": 0.0094,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.4245,
        "d": 0.0094,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.434,
        "d": 0.0094,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4528,
        "d": 0.0094,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.4623,
        "d": 0.0094,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.4906,
        "d": 0.0094,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5,
        "d": 0.0094,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5189,
        "d": 0.0094,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5283,
        "d": 0.0094,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5377,
        "d": 0.0094,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.566,
        "d": 0.0094,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.5755,
        "d": 0.0094,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.6038,
        "d": 0.0094,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6132,
        "d": 0.0094,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.6226,
        "d": 0.0094,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.6415,
        "d": 0.0094,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.6604,
        "d": 0.0094,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6792,
        "d": 0.0094,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.6887,
        "d": 0.0094,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.7075,
        "d": 0.0094,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.7264,
        "d": 0.0094,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.7547,
        "d": 0.0094,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7642,
        "d": 0.0094,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.783,
        "d": 0.0094,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8019,
        "d": 0.0094,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.8208,
        "d": 0.0094,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8396,
        "d": 0.0094,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8491,
        "d": 0.0094,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8585,
        "d": 0.0094,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8774,
        "d": 0.0094,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.8868,
        "d": 0.0094,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8962,
        "d": 0.0094,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.9057,
        "d": 0.0094,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9245,
        "d": 0.0094,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.934,
        "d": 0.0094,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9623,
        "d": 0.0094,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.9811,
        "d": 0.0094,
        "m": 76,
        "h": 1
      }
    ],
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
    "detailedIntro": "自第 32 首起，《克莱采尔 42 首练习曲》正式迈入无伴奏复调双音殿堂，为演奏巴赫无伴奏奏鸣曲与赋格奠定直接根基。这首《F 大调第 32 号练习曲》（Andante，44 小节，含 145 处双音）以优美宁静的二声部对位写成：当一个声部保持悠长支点音时，另一声部在邻弦从容级进并制造动人的二度、七度挂留解决。",
    "detailedIntroEn": "Inaugurating Kreutzer’s celebrated closing cycle of eleven polyphonic double-stop studies—the direct gateway to Bach’s solo sonatas—Etude No. 32 in F Major (Andante, 44 bars, 145 double stops) teaches true two-voice independence as one voice sustains long pedal tones while its partner weaves lyrical stepwise counterpoint and expressive suspensions.",
    "practiceTips": [
      "按住持续长音的手指指尖必须竖直立稳，绝不能随另一声部手指的起落而晃动或碰哑邻弦。",
      "细心倾听二度紧邻双音向三度、七度挂留音向六度解决时的张力消融，让和声呼吸自然推动乐句。",
      "当动声部换指时，右手运弓切忌随之出现抖动重音，保持两条声部如同两把小提琴般独立平稳。"
    ],
    "practiceTipsEn": [
      "Plant the sustaining finger vertically on its tip so it stays rock-steady and clears the neighboring string while the moving voice articulates.",
      "Lean expressively into the major/minor second and seventh suspensions before resolving them cleanly into consonant thirds and sixths.",
      "Keep bow speed completely unruffled by left-hand finger motion in the active voice so the held voice never hiccups."
    ]
  },
  {
    "id": "vet-kreutzer-33",
    "slug": "kreutzer-etude-33-in-f-major-andante",
    "instrument": "violin",
    "titleZh": "克莱采尔第 33 号练习曲（F 大调三度与六度歌唱双音）",
    "titleEn": "Kreutzer Etude No. 33 in F Major (Cantabile Double Stops)",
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
    "description": "温润宽广的复调行板（完整 58 小节，684 音符，342 处双音），专攻双音连贯换指、揉弦衔接与绵长呼吸。",
    "techniqueFocus": [
      "342 处连续三度、六度双音之间的无断痕（Legatissimo）换指",
      "双音持续长音上的柔和同步揉弦与音色温暖感",
      "长句双弦运弓的弓速节制与音量层次塑造"
    ],
    "accentColor": "#4338ca",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.0098,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0098,
        "d": 0.0098,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.0294,
        "d": 0.0098,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.0392,
        "d": 0.0098,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.0588,
        "d": 0.0098,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0686,
        "d": 0.0098,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0882,
        "d": 0.0098,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1078,
        "d": 0.0098,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1176,
        "d": 0.0098,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.1373,
        "d": 0.0098,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.1471,
        "d": 0.0098,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.1667,
        "d": 0.0098,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.1863,
        "d": 0.0098,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1961,
        "d": 0.0098,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.2157,
        "d": 0.0098,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.2255,
        "d": 0.0098,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.2451,
        "d": 0.0098,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.2549,
        "d": 0.0098,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2745,
        "d": 0.0098,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.2941,
        "d": 0.0098,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.3039,
        "d": 0.0098,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.3235,
        "d": 0.0098,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.3333,
        "d": 0.0098,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.3529,
        "d": 0.0098,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.3725,
        "d": 0.0098,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.3824,
        "d": 0.0098,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.402,
        "d": 0.0098,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.4118,
        "d": 0.0098,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.4314,
        "d": 0.0196,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.451,
        "d": 0.0098,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.4706,
        "d": 0.0098,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.4902,
        "d": 0.0098,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.5,
        "d": 0.0098,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5196,
        "d": 0.0098,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.5294,
        "d": 0.0098,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.549,
        "d": 0.0098,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.5686,
        "d": 0.0098,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.5784,
        "d": 0.0098,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.6078,
        "d": 0.0098,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6176,
        "d": 0.0098,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.6373,
        "d": 0.0098,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6471,
        "d": 0.0098,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.6667,
        "d": 0.0098,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.6863,
        "d": 0.0098,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.6961,
        "d": 0.0098,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.7157,
        "d": 0.0098,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7255,
        "d": 0.0098,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.7451,
        "d": 0.0098,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.7647,
        "d": 0.0098,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.7745,
        "d": 0.0098,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.7941,
        "d": 0.0098,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8039,
        "d": 0.0098,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8235,
        "d": 0.0098,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8333,
        "d": 0.0098,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8529,
        "d": 0.0098,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8725,
        "d": 0.0098,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.8824,
        "d": 0.0098,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.902,
        "d": 0.0098,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9118,
        "d": 0.0098,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.9608,
        "d": 0.0196,
        "m": 60,
        "h": 1
      }
    ],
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
    "detailedIntro": "《F 大调第 33 号练习曲》（Andante）在全部 58 小节中几乎每一个音点都由温暖丰满的双音构成（684 个音符、342 组双音）。与技巧炫耀型练习曲不同，它像一首庄重圣洁的弦乐二重奏慢板，极度考验演奏者在双音换指、换把与换弓瞬间消除一切缝隙的歌唱功底。",
    "detailedIntroEn": "Across 58 serene measures where virtually every event is a resonant double stop (684 notes, 342 chords), Kreutzer’s Etude No. 33 in F Major unfolds like a noble string-duet Adagio, demanding seamless legatissimo finger substitutions, warm vibrato continuity, and disciplined bow economy.",
    "practiceTips": [
      "换双音手型时遵循“留指先行”原则：若有共用手指或同弦滑移指，务必保持在弦上做桥梁，切忌两指同时跳空。",
      "双弦耗弓量远大于单弦，起弓即需控制缓慢而深沉的贴弦密度，为长乐句后半程留足余弓。",
      "在长时值双音上加入舒缓宽广的手臂与手腕复合揉弦，避免因按双音过紧而使声音僵直。"
    ],
    "practiceTipsEn": [
      "Connect consecutive double stops via guide-finger bridges whenever one finger remains on the same string—never lift both fingers into thin air unnecessarily.",
      "Conserve bow from the very frog with dense, slow contact, as sustaining two vibrating strings demands steady core weight.",
      "Cultivate a relaxed, continuous vibrato through sustained sixths and thirds by releasing excess thumb counter-pressure."
    ]
  },
  {
    "id": "vet-kreutzer-34",
    "slug": "kreutzer-etude-34-in-d-major-double-stops",
    "instrument": "violin",
    "titleZh": "克莱采尔第 34 号练习曲（D 大调进行曲式连续双音）",
    "titleEn": "Kreutzer Etude No. 34 in D Major (Perpetual Double Stops)",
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
    "description": "辉煌灿烂的 D 大调十六分音符全程双音巨篇（完整 52 小节，1551 音符，多达 755 处双音），左手耐力与双弦清晰度试金石。",
    "techniqueFocus": [
      "755 处不间断十六分音符双音的左手敏捷换指与耐力",
      "固定支点音与活动声部在双弦上的清晰颗粒度",
      "D 大调明亮五度共鸣下的纯律三度与六度校准"
    ],
    "accentColor": "#b91c1c",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 58,
        "h": 1
      },
      {
        "s": 0.0205,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.0369,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.0533,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.0697,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.0861,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1025,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1189,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1352,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1516,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.168,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1844,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2008,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2172,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2336,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.25,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2664,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2869,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.3033,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.3197,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.3361,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.3525,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3689,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3852,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4016,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.418,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.4344,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.4549,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.4713,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.4877,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5041,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5205,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5369,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5533,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5697,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5861,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6025,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6189,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.6352,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.6516,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.668,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.6803,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.6967,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.7131,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.7295,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.7459,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.7623,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.7787,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.7951,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.8156,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.832,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.8484,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8648,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8811,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8975,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9139,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.9303,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.9467,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9631,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9836,
        "d": 0.008,
        "m": 67,
        "h": 1
      }
    ],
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
    "detailedIntro": "克莱采尔《D 大调第 34 号练习曲》以精神抖擞的进行曲气魄，在 52 小节内连续铺开多达 755 组十六分音符双音（共 1,551 个音符）。明亮的 D 大调激发小提琴全部空弦泛音共鸣，任何一丝音准偏差都会在双弦差音中暴露无遗，是通往浪漫派大型协奏曲双音华彩的必练重器。",
    "detailedIntroEn": "Radiant and relentless, Kreutzer’s Etude No. 34 in D Major marches through 755 sixteenth-note double stops across 52 measures (1,551 notes). Set in the violin’s most resonant key, it exposes every nuance of third, sixth, and perfect-fourth intonation while building concerto-level double-stop stamina.",
    "practiceTips": [
      "利用 D 大调丰富的 G、D、A、E 空弦共鸣逐拍慢速校音，直到双音拉响时琴箱产生浑厚的第三差音共鸣。",
      "连续双音跑动中最怕左手虎口越拉越紧：每四小节利用拍头自然重音微松拇指，让手指靠自重敏捷起落。",
      "右手分弓保持短促有弹性的中弓擦弦，保证上下两根琴弦的十六分音符起音整齐划一。"
    ],
    "practiceTipsEn": [
      "Tune each double-stop harmony slowly against D major’s sympathetic open strings until the instrument rings freely.",
      "Guard against creeping left-thumb squeeze over 755 consecutive double stops by micro-releasing thumb tension at four-bar phrase boundaries.",
      "Use an articulate, buoyant middle-bow détaché so both strings speak together cleanly on every sixteenth note."
    ]
  },
  {
    "id": "vet-kreutzer-42",
    "slug": "kreutzer-etude-42-in-d-minor-fugue",
    "instrument": "violin",
    "titleZh": "克莱采尔第 42 号练习曲（d 小调无伴奏赋格压轴曲）",
    "titleEn": "Kreutzer Etude No. 42 in D Minor (Solo Violin Fugue)",
    "composer": "罗道夫·克莱采尔 Rodolphe Kreutzer",
    "category": "etude",
    "difficulty": 9,
    "difficultyLabel": "9 级",
    "bpm": 66,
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
    "description": "整部《克莱采尔 42 首》皇冠上的压轴明珠——完整 119 小节 d 小调无伴奏小提琴赋格（1203 音符，401 处复调双音对位）。",
    "techniqueFocus": [
      "赋格主题（Subject）与答题（Answer）在高低声部交替出现时的音色凸显",
      "401 处严密二声部复调对位、模仿与密接和应（Stretto）",
      "6/8 拍复调织体中的声部呼吸与长结构驾驭"
    ],
    "accentColor": "#991b1b",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.0094,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.0142,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0283,
        "d": 0.0094,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.0472,
        "d": 0.0094,
        "m": 61,
        "h": 1
      },
      {
        "s": 0.0566,
        "d": 0.0094,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0802,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.0943,
        "d": 0.0094,
        "m": 61,
        "h": 1
      },
      {
        "s": 0.1132,
        "d": 0.0094,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.1321,
        "d": 0.0094,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.1509,
        "d": 0.0094,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1604,
        "d": 0.0094,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.184,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.1981,
        "d": 0.0094,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.217,
        "d": 0.0094,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.2264,
        "d": 0.0094,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.25,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.2642,
        "d": 0.0094,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.283,
        "d": 0.0094,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2972,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3113,
        "d": 0.0094,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.3302,
        "d": 0.0094,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.3491,
        "d": 0.0094,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3585,
        "d": 0.0094,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.3774,
        "d": 0.0094,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3962,
        "d": 0.0094,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4151,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.4245,
        "d": 0.0094,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.4434,
        "d": 0.0094,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.4623,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4811,
        "d": 0.0094,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.4906,
        "d": 0.0094,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.5094,
        "d": 0.0094,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.5283,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.5377,
        "d": 0.0094,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.5566,
        "d": 0.0094,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.5755,
        "d": 0.0094,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.5943,
        "d": 0.0094,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6132,
        "d": 0.0094,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.6274,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.6415,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.6604,
        "d": 0.0094,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6698,
        "d": 0.0094,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.6887,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7028,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.7264,
        "d": 0.0094,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.7358,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.7547,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7642,
        "d": 0.0094,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.783,
        "d": 0.0094,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.7972,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.816,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.8302,
        "d": 0.0094,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8679,
        "d": 0.0094,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.8774,
        "d": 0.0094,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8962,
        "d": 0.0094,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.9151,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.934,
        "d": 0.0094,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.9434,
        "d": 0.0094,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9623,
        "d": 0.0094,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9811,
        "d": 0.008,
        "m": 72,
        "h": 1
      }
    ],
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
      "officialZh": "d 小调第 42 号赋格练习曲（《42 首练习曲》终曲）",
      "officialEn": "Etude No. 42 in D Minor (Fugue) from 42 Études ou Caprices",
      "original": "42 Études ou Caprices, No. 42 en ré mineur",
      "originalLang": "French",
      "catalogOpus": "42 Études, No. 42"
    },
    "year": "1796",
    "eraOrStyle": "法国学派无伴奏赋格压轴篇 · Solo Violin Fugue",
    "detailedIntro": "作为整卷《克莱采尔 42 首练习曲》的终极压轴之作，《d 小调第 42 号练习曲》是一首气势恢宏、结构严谨的 6/8 拍无伴奏小提琴赋格（完整 119 小节，1,203 个音符，包含 401 处双音对位）。冷峻果敢的 d 小调赋格主题先以单声部呈示，随即在属调答题与对题交织中展开多轮转调、紧接段与双音高潮，直接架起通往巴赫《g 小调/C 大调无伴奏赋格》的桥梁。",
    "detailedIntroEn": "Crowning Rodolphe Kreutzer’s monumental 42 Études, No. 42 in D Minor is a full-scale 119-measure unaccompanied violin Fugue in 6/8 meter (1,203 notes, 401 contrapuntal double stops). From its incisive single-voice subject entry through tonal answers, countersubjects, modulatory episodes, and climactic stretti, it bridges classical French pedagogy directly to J.S. Bach’s solo violin fugues.",
    "practiceTips": [
      "在全谱中标出每一次赋格主题（八分音符同音切入后跳跃展开）进入的位置，无论主题藏在低音弦还是高音弦，都用更饱满的弓压将其清晰托出。",
      "对题伴奏声部应适度收轻并保持流畅弹性，切忌两根弦不分主次地同强同弱，掩盖了复调立体层次。",
      "跨弦双音换把前提前规划保留指支点，让 119 小节赋格建筑保持稳健庄严的节奏脉搏。"
    ],
    "practiceTipsEn": [
      "Identify every entry of the rhythmic fugue subject—whether in the bass string or upper soprano—and lean bow weight toward that string so the polyphonic architecture shines clearly.",
      "Keep accompanying countersubject voices slightly lighter and buoyant rather than playing both strings at identical volume.",
      "Plan pivot-finger anchors ahead of double-stop shifts to sustain a poised, inexorable 6/8 pulse across all 119 measures."
    ]
  },
  {
    "id": "vet-mazas-op36-01",
    "slug": "mazas-etude-speciale-op-36-no-1",
    "instrument": "violin",
    "titleZh": "马扎斯特殊练习曲第 1 号（G 大调宽广运弓与歌唱）Op. 36 No. 1",
    "titleEn": "Mazas Étude spéciale No. 1 in G Major, Op. 36 No. 1",
    "composer": "雅克·费雷奥尔·马扎斯 Jacques Féréol Mazas",
    "category": "etude",
    "difficulty": 5,
    "difficultyLabel": "5 级",
    "bpm": 100,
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
    "description": "马扎斯《特殊练习曲》（第一册）开卷名篇，以醇厚连贯的全弓歌唱线条、优雅揉弦换把与双音收束培养法派音色美学。",
    "techniqueFocus": [
      "全弓绵延歌唱（Cantabile）的弓速分配与弓根至弓尖音色均衡",
      "一至五把位富于表情的歌唱性换把连接",
      "双音和弦支点处的柔顺起音与揉弦衔接"
    ],
    "accentColor": "#059669",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.025,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.025,
        "d": 0.025,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.05,
        "d": 0.025,
        "m": 88,
        "h": 1
      },
      {
        "s": 0.075,
        "d": 0.05,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.125,
        "d": 0.0281,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.1531,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.1563,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1594,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1625,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.1656,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1688,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1719,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.175,
        "d": 0.05,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.225,
        "d": 0.05,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.275,
        "d": 0.05,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.325,
        "d": 0.05,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.375,
        "d": 0.025,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.4,
        "d": 0.025,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.425,
        "d": 0.025,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.45,
        "d": 0.025,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.475,
        "d": 0.0125,
        "m": 87,
        "h": 1
      },
      {
        "s": 0.4875,
        "d": 0.0125,
        "m": 88,
        "h": 1
      },
      {
        "s": 0.5,
        "d": 0.0125,
        "m": 90,
        "h": 1
      },
      {
        "s": 0.5125,
        "d": 0.0125,
        "m": 91,
        "h": 1
      },
      {
        "s": 0.525,
        "d": 0.05,
        "m": 91,
        "h": 1
      },
      {
        "s": 0.575,
        "d": 0.05,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.625,
        "d": 0.05,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.675,
        "d": 0.0125,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.6875,
        "d": 0.0125,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7,
        "d": 0.0125,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7125,
        "d": 0.0125,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.725,
        "d": 0.05,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.775,
        "d": 0.05,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.775,
        "d": 0.05,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.825,
        "d": 0.05,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.825,
        "d": 0.025,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.85,
        "d": 0.025,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.875,
        "d": 0.05,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.875,
        "d": 0.025,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.9,
        "d": 0.025,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.925,
        "d": 0.05,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.925,
        "d": 0.025,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.95,
        "d": 0.025,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.975,
        "d": 0.025,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.975,
        "d": 0.025,
        "m": 64,
        "h": 1
      }
    ],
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
    "detailedIntro": "法国小提琴教育家马扎斯的《75 首旋律与渐进练习曲》（Op. 36）是连接沃尔法特、开塞与克莱采尔之间最重要的浪漫派桥梁。第一册《特殊练习曲》开篇《G 大调第 1 号》从第一拍起便要求演奏者摆脱机械指法操练，以深沉饱满的全弓呼吸、从容优雅的高把位攀升以及温暖的双音和声塑造法比学派特有的丝绒音色。",
    "detailedIntroEn": "Bridging Kayser and Kreutzer in the standard conservatory curriculum, Jacques Féréol Mazas’s 75 Études mélodiques et progressives, Op. 36 opens Book 1 (Études spéciales) with this noble G-major study in sustained cantabile tone, expressive shifting up to fifth position, and resonant double-stop cadences.",
    "practiceTips": [
      "长连弓运行至弓尖时主动微微下沉右前臂重量，接近弓根换弓时提前软化手腕关节，使整弓音量浑然如一。",
      "换把滑移过程中保持左手手腕自然平直，依靠前臂整体牵引到位并立即接上温润揉弦。",
      "双音和弦出现时追求“唱出来”而非“敲出来”，让和声自然融入旋律呼吸。"
    ],
    "practiceTipsEn": [
      "Add gentle forearm pronation toward the tip and soften wrist joints approaching the frog so sustained cantabile bows maintain uniform core tone.",
      "Carry shifts smoothly from the forearm without bending the left wrist, re-engaging warm vibrato the instant the arrival finger settles.",
      "Blend the double-stop sonorities organically into the melodic line rather than chopping them abruptly."
    ]
  },
  {
    "id": "vet-mazas-op36-03",
    "slug": "mazas-etude-speciale-op-36-no-3",
    "instrument": "violin",
    "titleZh": "马扎斯特殊练习曲第 3 号（C 大调刚健断奏与三音和弦）Op. 36 No. 3",
    "titleEn": "Mazas Étude spéciale No. 3 in C Major, Op. 36 No. 3",
    "composer": "雅克·费雷奥尔·马扎斯 Jacques Féréol Mazas",
    "category": "etude",
    "difficulty": 6,
    "difficultyLabel": "6 级",
    "bpm": 100,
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
    "description": "挺拔果敢的 C 大调弓法练习曲（398 音符，含 28 处双音与三音和弦），训练果断和弦起奏与颗粒分明的顿断弓。",
    "techniqueFocus": [
      "28 处双音与三音柱式和弦的果敢折奏与高音延留",
      "坚定顿弓（Martelé）与连顿弓之间的弓压敏捷收放",
      "C 大调跨弦音阶跑句的节奏稳定性"
    ],
    "accentColor": "#10b981",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.0125,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.0156,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.025,
        "d": 0.0125,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0656,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.075,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.1,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.1125,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.15,
        "d": 0.008,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.1688,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.1875,
        "d": 0.008,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.2,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.2125,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.25,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.2687,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2781,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.2875,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.2938,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.3187,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3281,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3375,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.3438,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.35,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.3688,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.3781,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.3875,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.3937,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.4,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.425,
        "d": 0.0125,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.4625,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.4719,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4875,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.5125,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.525,
        "d": 0.0125,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.5656,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.575,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.5875,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.6125,
        "d": 0.008,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.65,
        "d": 0.0125,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.6687,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.6781,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.6844,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6937,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7125,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.7219,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.7281,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7375,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.7469,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7656,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.775,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7844,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.7906,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.8,
        "d": 0.008,
        "m": 87,
        "h": 1
      },
      {
        "s": 0.8375,
        "d": 0.0125,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.85,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.875,
        "d": 0.008,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.8875,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.925,
        "d": 0.0125,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.95,
        "d": 0.0187,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.9844,
        "d": 0.008,
        "m": 76,
        "h": 1
      }
    ],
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
    "detailedIntro": "马扎斯《C 大调第 3 号特殊练习曲》以精神饱满的柱式三音和弦与双音重音统领乐句骨架（全谱 398 个音符中含 28 处多音和弦），穿插以干脆利落的分顿弓与连弓级进音阶，专为锤炼右手果断的起奏爆发力与多弦和弦转换而设。",
    "detailedIntroEn": "Punctuated by 28 bold double- and triple-stop chords across 398 notes, Mazas’s Étude spéciale No. 3 in C Major develops decisive chordal attacks, crisp martelé articulation, and clean scalar follow-through across strings.",
    "practiceTips": [
      "三音和弦起奏时先将弓毛稳贴低音两弦，一气呵成折向高音两弦并顺势衔接后续八分或十六分音符走句。",
      "顿弓后的短促空隙绝不意味着节奏停滞，心里始终保持敏锐的四拍子内脉冲。",
      "左手按三音和弦时提前在上一拍末尾组好指型，避免临时抓弦造成音准偏低。"
    ],
    "practiceTipsEn": [
      "Plant the hair firmly on the lower pair of strings before rolling briskly onto the upper pair so triple stops ring out cleanly without halting the phrase.",
      "Maintain a strict internal pulse across martelé silences so scalar pickups enter squarely in time.",
      "Pre-form three-finger left-hand chord shapes during the preceding beat to prevent flat or scrambled attacks."
    ]
  },
  {
    "id": "vet-mazas-op36-09",
    "slug": "mazas-etude-speciale-op-36-no-9",
    "instrument": "violin",
    "titleZh": "马扎斯特殊练习曲第 9 号（D 大调多音和弦与对比句法）Op. 36 No. 9",
    "titleEn": "Mazas Étude spéciale No. 9 in D Major, Op. 36 No. 9",
    "composer": "雅克·费雷奥尔·马扎斯 Jacques Féréol Mazas",
    "category": "etude",
    "difficulty": 6,
    "difficultyLabel": "6 级",
    "bpm": 100,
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
    "description": "辉煌的 D 大调三音和弦与优美歌唱乐句对话（495 音符，含 35 处双音及三音和弦），兼具协奏曲风范与细腻弓段调配。",
    "techniqueFocus": [
      "35 处双音及三音和弦与柔美连弓旋律之间的刚柔对比",
      "利用提弓回弓根（Retake）从容衔接连续下弓和弦",
      "D 大调高至第六把位的明亮旋律揉弦"
    ],
    "accentColor": "#047857",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.0187,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.0219,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.0375,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0594,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.075,
        "d": 0.0125,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.1094,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.1125,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.125,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.1344,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1469,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.15,
        "d": 0.0125,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1688,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.2,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.2094,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.2219,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.225,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.2375,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.2469,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.2625,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.2719,
        "d": 0.008,
        "m": 88,
        "h": 1
      },
      {
        "s": 0.3,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3125,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.3219,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3344,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.3375,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.35,
        "d": 0.0125,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.3656,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.375,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.3875,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.4,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.4188,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.4375,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.45,
        "d": 0.008,
        "m": 58,
        "h": 1
      },
      {
        "s": 0.4594,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.475,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.4969,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.5125,
        "d": 0.0094,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.5344,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.55,
        "d": 0.0094,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.5719,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.5875,
        "d": 0.0094,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.6062,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6156,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.625,
        "d": 0.0125,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.6625,
        "d": 0.0094,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.6844,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.7,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7094,
        "d": 0.008,
        "m": 88,
        "h": 1
      },
      {
        "s": 0.7188,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.75,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.7719,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.7875,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8094,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.825,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8469,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.8625,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.8844,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.9,
        "d": 0.0125,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9469,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.975,
        "d": 0.0187,
        "m": 79,
        "h": 1
      }
    ],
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
    "detailedIntro": "《D 大调第 9 号特殊练习曲》宛如一首浓缩的古典协奏曲第一乐章呈示部：威严洪亮的 D 大调三音和弦宣言（共 35 处多音和弦）与温婉抒情的高把位连弓歌唱句频繁对话，教会演奏者在同一乐段内自如切换戏剧性重音与柔美室内乐音色。",
    "detailedIntroEn": "Reading like a miniature concerto exposition across 495 notes and 35 double/triple stops, Mazas’s Étude spéciale No. 9 in D Major alternates dramatic three-note chordal pronouncements with tender cantabile answers climbing smoothly into upper positions.",
    "practiceTips": [
      "在强奏三音和弦与随后的弱奏（p）抒情连弓之间，迅速把触弦点从贴近琴码稍移向指板，并立即放轻右臂落重。",
      "连续下弓和弦提弓回落时画自然椭圆弧线，让琴弦余振在空中自然延续而不被砸断。",
      "高把位 A 弦与 E 弦抒情句多用指腹柔软触弦，塑造圆润甜美的音色反差。"
    ],
    "practiceTipsEn": [
      "Shift your contact point swiftly from near the bridge on forte triple stops toward the fingerboard for the hushed piano cantabile responses.",
      "Describe smooth elliptical bow retakes between down-bow chords so open-D and open-A resonances continue ringing.",
      "Use fleshy fingertip pads with warm vibrato in upper-position lyrical answers to maximize dramatic contrast."
    ]
  },
  {
    "id": "vet-mazas-op36-25",
    "slug": "mazas-etude-speciale-op-36-no-25",
    "instrument": "violin",
    "titleZh": "马扎斯特殊练习曲第 25 号（A 大调复调双音与三音和弦）Op. 36 No. 25",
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
    "description": "《特殊练习曲》后半册重磅双音与和弦专修篇，1015 个音符中蕴含 336 处双音及三音和弦。",
    "techniqueFocus": [
      "336 处密集三度、六度双音与三音和弦的声部清晰度",
      "A 大调三个升号调性下双音把位切换的指架稳定性",
      "双弦连弓与分弓交替时的弓毛平面精准锁定"
    ],
    "accentColor": "#0d9488",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.0187,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0313,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0437,
        "d": 0.008,
        "m": 61,
        "h": 1
      },
      {
        "s": 0.0563,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.0688,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.0813,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0938,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.1062,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1187,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1313,
        "d": 0.008,
        "m": 88,
        "h": 1
      },
      {
        "s": 0.15,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.1688,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1812,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1938,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.225,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.25,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.2687,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.2875,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.3063,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.325,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.35,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.3688,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3875,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.4063,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.425,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.45,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.4688,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.4875,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.5062,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5313,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.55,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.575,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.5875,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.625,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6375,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.65,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.6625,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.675,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.6875,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7125,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.725,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.7438,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.7625,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7813,
        "d": 0.008,
        "m": 88,
        "h": 1
      },
      {
        "s": 0.8063,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8187,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8313,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.8438,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.8562,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8688,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8812,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8938,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9063,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9187,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9375,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.9563,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9688,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9812,
        "d": 0.008,
        "m": 81,
        "h": 1
      }
    ],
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
    "detailedIntro": "位于马扎斯第一册后半部的《A 大调第 25 号特殊练习曲》是一首货真价实的复调双音进阶重器：全曲 1,015 个音符中包含多达 336 处双音与三音和弦，将优美的法派旋律完全编织进饱满的双声部三度、六度与留音织体之中，为攻克克莱采尔双音系列铺平道路。",
    "detailedIntroEn": "A major polyphonic milestone in the latter half of Book 1, Mazas’s Étude spéciale No. 25 in A Major weaves 336 double and triple stops through 1,015 notes, embedding expressive French melody inside rich two-voice thirds, sixths, and chordal cadences.",
    "practiceTips": [
      "A 大调双音可充分利用 A4 与 E5 空弦检验纯律和谐度，重点校准升 C、升 F、升 G 作为三音时的明亮度。",
      "在双音与单音走句频繁交替处，右臂提前半拍沉入双弦共享平面，防止单弦过渡到双弦时漏掉低音声部。",
      "左手换把时保留共弦手指作为滑动导轨，保持双声部旋律连绵不断。"
    ],
    "practiceTipsEn": [
      "Reference resonant open A and E strings to tune three-sharp thirds and sixths with pure harmonic ring.",
      "Settle the bow onto the shared two-string plane just ahead of double-stop entries so lower harmonic voices never drop out.",
      "Use common-string guide fingers during shifts to preserve legato continuity across all 336 multi-stop events."
    ]
  },
  {
    "id": "vet-mazas-op36-29",
    "slug": "mazas-etude-speciale-op-36-no-29",
    "instrument": "violin",
    "titleZh": "马扎斯特殊练习曲第 29 号（A 大调四音和弦与辉煌终篇）Op. 36 No. 29",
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
    "description": "第一册压轴级炫技曲目（1346 音符，177 处双音及三四音和弦），以气势磅礴的四弦和弦与灵动跑句总结全册技巧。",
    "techniqueFocus": [
      "177 处双音与三、四音和弦的低至高弦流畅滚奏",
      "快速十六分音符走句与宽广多音和弦之间的瞬时切换",
      "A 大调全指板开阔共鸣与辉煌音乐会台风塑造"
    ],
    "accentColor": "#0284c7",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 88,
        "h": 1
      },
      {
        "s": 0.0219,
        "d": 0.008,
        "m": 88,
        "h": 1
      },
      {
        "s": 0.0437,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.0656,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.0875,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1094,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1344,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1531,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.1625,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.175,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.1844,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.1969,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.2094,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2188,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.2313,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.2406,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.2531,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.2625,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.275,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.2875,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2969,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.3094,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3187,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.3312,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3438,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.3531,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.375,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3969,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.4094,
        "d": 0.008,
        "m": 61,
        "h": 1
      },
      {
        "s": 0.4188,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4313,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4437,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.4625,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4875,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.5188,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.5406,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.5656,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5875,
        "d": 0.008,
        "m": 61,
        "h": 1
      },
      {
        "s": 0.6094,
        "d": 0.008,
        "m": 56,
        "h": 1
      },
      {
        "s": 0.6312,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.6531,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.675,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.7,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7094,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.7219,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.7312,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.7438,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.7531,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.7656,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.7781,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7875,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8187,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8406,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.8656,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.8875,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.9094,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.9313,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.9531,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.975,
        "d": 0.008,
        "m": 74,
        "h": 1
      }
    ],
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
    "detailedIntro": "临近马扎斯第一册《特殊练习曲》收官的《A 大调第 29 号》，以 1,346 个音符和 177 处多音和弦（最高四音齐鸣）展现出准音乐会随想曲的宏阔格局。饱满的四弦和弦滚奏与轻捷飞扬的十六分音符华彩交织推进，全面检验第一册所学的换把、双音与全弓控制能力。",
    "detailedIntroEn": "Near the close of Mazas’s Book 1, Étude spéciale No. 29 in A Major scales up to concert-caprice proportions across 1,346 notes and 177 double, triple, and quadruple stops, uniting sweeping four-string chord rolls with brilliant sixteenth-note passagework.",
    "practiceTips": [
      "四音和弦折奏时遵循“二加二”圆弧过桥法则，前两根低音弦短促饱满借力，后两根高音弦灿烂延展并无缝接入跑句。",
      "快速跑句紧接多音和弦前不要急促抢拍，留出毫厘弓段预备空间以保证和弦发声通透。",
      "充分发挥 A 大调四根弦的自然泛音共鸣，在开阔指板间拉出舒展大气的法派光泽。"
    ],
    "practiceTipsEn": [
      "Roll quadruple stops smoothly in a balanced two-plus-two arc across the bridge, letting the upper pair ring seamlessly into the ensuing passagework.",
      "Avoid rushing the final sixteenth notes before big chords; give the left hand a split-second to plant all four fingers cleanly.",
      "Exploit A major’s rich sympathetic open-string overtones for a spacious, resonant concert tone."
    ]
  },
  {
    "id": "vet-mazas-op36-46",
    "slug": "mazas-etude-brillante-op-36-no-46",
    "instrument": "violin",
    "titleZh": "马扎斯辉煌练习曲第 46 号（E 大调双音与华丽走句）Op. 36 No. 46",
    "titleEn": "Mazas Étude brillante No. 46 in E Major, Op. 36 No. 46",
    "composer": "雅克·费雷奥尔·马扎斯 Jacques Féréol Mazas",
    "category": "etude",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 100,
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
    "description": "选自马扎斯第二册《辉煌练习曲》，在灿烂的 E 大调 1269 个音符中编入 240 处双音与三音和弦。",
    "techniqueFocus": [
      "四个升号高亮度调性中 240 处双音与三音和弦的精准立指",
      "辉煌快板（Brillante）下富有光泽的快速贴弦运弓",
      "高把位换把与双音和声交替的左手敏捷度"
    ],
    "accentColor": "#d97706",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.0125,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.025,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0391,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.0516,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.0641,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0781,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.1016,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.1141,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.1281,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1406,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.1531,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.175,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.1891,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.2031,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2156,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2375,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.25,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2641,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.2766,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2891,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3031,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3156,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3375,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.35,
        "d": 0.008,
        "m": 61,
        "h": 1
      },
      {
        "s": 0.3625,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.4125,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.425,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4391,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.4516,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.4656,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.4781,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5016,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.5141,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.5281,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5406,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5531,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.575,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.5891,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.6031,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.625,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6375,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.65,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6641,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6766,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6906,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7031,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7156,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7375,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.75,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7625,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.8172,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8406,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.8641,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8797,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.9031,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.9266,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.95,
        "d": 0.0094,
        "m": 71,
        "h": 1
      }
    ],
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
    "detailedIntro": "进入马扎斯 Op. 36 第二册《辉煌练习曲》（Études brillantes），音乐风格由室内乐式的细腻转向独奏舞台的光彩夺目。《E 大调第 46 号》在 1,269 个音符中密集镶嵌 240 处双音与三音和弦，明亮的高把位 E 弦歌唱与饱满的双弦伴奏声部相映生辉。",
    "detailedIntroEn": "From Book 2 (Études brillantes) of Mazas’s Op. 36, Study No. 46 in four-sharp E Major sparkles with soloistic flair across 1,269 notes and 240 double and triple stops, combining radiant upper-register brilliance with rich harmonic support.",
    "practiceTips": [
      "四个升号下的大三度与大六度双音需注意高半音导音与低音基音之间的纯律微调，避免高音偏刺。",
      "“辉煌”（Brillante）音色源于贴近琴码的紧凑弓速与敏锐指尖发声，而非粗暴加压。",
      "在高把位双音与快速单音交替处保持左手手心放松，使指架收放自如。"
    ],
    "practiceTipsEn": [
      "Temper major thirds and sixths carefully in four-sharp E major so bright upper voices ring purely without harshness.",
      "Achieve a true brillante sheen through focused contact near the bridge and crisp left-finger articulation rather than heavy bow force.",
      "Keep the left palm supple when alternating between high-position double stops and rapid scalar runs."
    ]
  },
  {
    "id": "vet-mazas-op36-50",
    "slug": "mazas-etude-brillante-op-36-no-50",
    "instrument": "violin",
    "titleZh": "马扎斯辉煌练习曲第 50 号（降 E 大调浓密复调双音）Op. 36 No. 50",
    "titleEn": "Mazas Étude brillante No. 50 in E-flat Major, Op. 36 No. 50",
    "composer": "雅克·费雷奥尔·马扎斯 Jacques Féréol Mazas",
    "category": "etude",
    "difficulty": 8,
    "difficultyLabel": "8 级",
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
    "totalBeats": 252.1667,
    "noteCount": 1936,
    "description": "马扎斯第二册复调密度巅峰之作，1936 个音符中包含多达 811 处双音与三音和弦，锤炼三个降号无空弦复调纯度。",
    "techniqueFocus": [
      "降 E 大调三个降号调性中 811 处双音与三音和弦的独立定音能力",
      "双声部平行与斜向对位中的连贯揉弦与声部层次",
      "长篇多音织体中的左右手体力分配与松弛度"
    ],
    "accentColor": "#7c3aed",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.0125,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0266,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.0406,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0547,
        "d": 0.008,
        "m": 56,
        "h": 1
      },
      {
        "s": 0.0672,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.0813,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1,
        "d": 0.008,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.1141,
        "d": 0.008,
        "m": 58,
        "h": 1
      },
      {
        "s": 0.1266,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.1406,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.175,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.1922,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.2047,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.2188,
        "d": 0.008,
        "m": 58,
        "h": 1
      },
      {
        "s": 0.2375,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.25,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.2641,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2781,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.2922,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.3063,
        "d": 0.008,
        "m": 61,
        "h": 1
      },
      {
        "s": 0.3187,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.3375,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.35,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.375,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.4078,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.4219,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.4359,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.45,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.4625,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.4813,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.4953,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.5104,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.5333,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.5542,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.5771,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.6,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.6354,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.6563,
        "d": 0.008,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.675,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.6891,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.7016,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.7156,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.7297,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.7438,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.7562,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.775,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.7891,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.8203,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.8375,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.8531,
        "d": 0.008,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.8672,
        "d": 0.008,
        "m": 58,
        "h": 1
      },
      {
        "s": 0.8797,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.8938,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.9125,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.9266,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.9391,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.9531,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.9672,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.9812,
        "d": 0.008,
        "m": 70,
        "h": 1
      }
    ],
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
    "detailedIntro": "《降 E 大调第 50 号辉煌练习曲》是马扎斯第二册中复调织体最醇厚深邃的杰作：全曲 1,936 个音符里汇聚了惊人的 811 处双音与三音和弦。在几乎无法借力空弦的降 E 大调中，独奏小提琴宛如两把温暖的中高音提琴深情重奏，对左手纯正手型与听觉内省提出了极高要求。",
    "detailedIntroEn": "One of the richest contrapuntal studies in Mazas’s Book 2, Étude brillante No. 50 in E-flat Major packs 811 double and triple stops into 1,936 notes. With almost no open-string resonances in three flats, it cultivates true self-reliant double-stop intonation and velvety two-voice phrasing.",
    "practiceTips": [
      "脱离空弦参照的降 E 大调双音最检验左手真实框架：先固定低音一指或二指位置，用耳朵仔细寻找纯净协和共鸣。",
      "811 处双音切忌全程紧握琴颈，必须在每次换把与句逗处主动松开大拇指以保持血液循环顺畅。",
      "运弓追求温暖深沉的圆润贴弦，在三个降号特有的柔和暗金色音色中突出高音声部旋律走向。"
    ],
    "practiceTipsEn": [
      "Without open-string crutches in three flats, anchor the lower finger first and tune each upper interval by ear for beatless consonance.",
      "Release thumb pressure deliberately at shifts and phrase breaths across all 811 multi-stops to keep the left hand fresh.",
      "Draw a warm, velvety bow stroke that highlights E-flat major’s mellow color while projecting the upper melodic contour."
    ]
  },
  {
    "id": "vet-mazas-op36-60",
    "slug": "mazas-etude-artiste-op-36-no-60",
    "instrument": "violin",
    "titleZh": "马扎斯艺术家练习曲第 60 号（C 大调四弦交响和弦）Op. 36 No. 60",
    "titleEn": "Mazas Étude d'artiste No. 60 in C Major, Op. 36 No. 60",
    "composer": "雅克·费雷奥尔·马扎斯 Jacques Féréol Mazas",
    "category": "etude",
    "difficulty": 9,
    "difficultyLabel": "9 级",
    "bpm": 100,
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
    "description": "选自马扎斯最高阶第三册《艺术家练习曲》（帕格尼尼预备教材），1216 个音符中囊括 447 处双音及三、四音和弦。",
    "techniqueFocus": [
      "447 处双音、三音与四音和弦的交响化立体滚奏与声部穿透力",
      "高难度横按五度与多指立体搭桥手型",
      "音乐会独奏家级别的戏剧张力与宏大音响掌控"
    ],
    "accentColor": "#e11d48",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.0156,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.0313,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.0469,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.0656,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.0813,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.1031,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.1219,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.1437,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.1625,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1781,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.2,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.2188,
        "d": 0.008,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.2406,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.2594,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2813,
        "d": 0.008,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.3,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.3219,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.3406,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3625,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.3844,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.4,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.4188,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4344,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.4531,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.4688,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4875,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5031,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.5219,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.5375,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5563,
        "d": 0.008,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.5719,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.5875,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6031,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6188,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.6344,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.65,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.6656,
        "d": 0.008,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.6813,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.6906,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.7,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7469,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.7656,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.7844,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8031,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8219,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.8344,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.8469,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.8594,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.8703,
        "d": 0.008,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.8828,
        "d": 0.008,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.8938,
        "d": 0.008,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.9063,
        "d": 0.008,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.9172,
        "d": 0.008,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.9297,
        "d": 0.008,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.9406,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.95,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9594,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9688,
        "d": 0.008,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.975,
        "d": 0.008,
        "m": 74,
        "h": 1
      }
    ],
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
    "detailedIntro": "马扎斯 Op. 36 第三册原题为《艺术家练习曲——为研习帕格尼尼作品而作的终极预备》（Études d’artistes）。这首《C 大调第 60 号》在 1,216 个音符中密集锻造了 447 处双音及三、四音柱式和弦，气魄宏伟庄严，直接锤炼巴赫恰空与帕格尼尼随想曲所需的四弦立体控音功力。",
    "detailedIntroEn": "From Book 3 of Mazas’s Op. 36—originally subtitled Études d’artistes as direct preparation for Paganini—Study No. 60 in C Major commands 447 double, triple, and quadruple stops across 1,216 notes, forging symphonic four-string chord projection and polyphonic mastery.",
    "practiceTips": [
      "面对频繁连续的三音与四音和弦，右臂切勿靠耸肩施压，而要借助小臂自然悬垂重量贴近琴码做流畅折转。",
      "当同一手指需在相邻两弦横按纯五度时，将指腹稳稳压在两弦正中，微调手肘角度以校准双弦音高。",
      "始终区分和弦中的主旋律音与和声衬托音，让最高或最低的主导声部连缀成宏伟线条。"
    ],
    "practiceTipsEn": [
      "Channel natural arm weight close to the bridge when rolling successive three- and four-note chords, keeping the right shoulder low and free.",
      "For stopped fifths inside multi-note chords, center the finger pad squarely across both strings and fine-tune pitch via subtle elbow rotation.",
      "Shape the leading melodic voice across chord tops so the study projects long architectural lines rather than isolated blocks."
    ]
  },
  {
    "id": "vet-wohlfahrt-op45-01",
    "slug": "wohlfahrt-etude-op-45-no-1-in-c-major",
    "instrument": "violin",
    "titleZh": "沃尔法特练习曲第 1 号（C 大调第一把位分弓开篇）Op. 45 No. 1",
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
    "description": "全球小提琴初学步入正规练习曲的第一课（据 Philipp Büttgenbach 公版校订谱完整收录），巩固 C 大调第一把位指距与中弓分弓。",
    "techniqueFocus": [
      "C 大调第一把位四根弦自然音阶半音（E–F、B–C）指距精准定位",
      "中弓平稳匀称的分弓（Détaché）直线运行",
      "四指（小指）与邻弦空弦音高一致性的对比校音"
    ],
    "accentColor": "#f59e0b",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.013,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.0325,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0455,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0649,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.0779,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.0974,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.1104,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1299,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.1494,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1623,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1818,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.1948,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.2143,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.2273,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.2468,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2662,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.2792,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.2987,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3117,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.3312,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3442,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3636,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.3831,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.3961,
        "d": 0.008,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.4156,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.4286,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.4481,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.461,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.4805,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.5,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.513,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.5325,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.5455,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.5649,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.5779,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.5974,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6104,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.6299,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.6494,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.6623,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6818,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.6948,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.7143,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.7273,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.7468,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.7662,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.7792,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.7987,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.8117,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.8312,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8442,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8636,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.8831,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.8961,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.9156,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.9286,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.9481,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.961,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.9805,
        "d": 0.008,
        "m": 71,
        "h": 1
      }
    ],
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
    "detailedIntro": "德国小提琴教育家弗朗茨·沃尔法特（大卫的得意门生）于 1876 年出版的《60 首小提琴练习曲》（Op. 45）百余年来稳居初、中级练习曲之首。开篇《C 大调第 1 号》（217 个音符）以最纯粹的十六分音符级进与分解音型走遍 G、D、A、E 四弦第一把位，是建立标准左手手型框架与笔直运弓轨迹的基石。",
    "detailedIntroEn": "Published in 1876 by Ferdinand David’s pupil Franz Wohlfahrt, the 60 Studies, Op. 45 remain the world’s premier foundational violin etude book. Study No. 1 in C Major (217 notes) traverses all four strings in first position with crystal-clear stepwise and broken-chord patterns, establishing clean semitone finger spacing and straight middle-bow détaché.",
    "practiceTips": [
      "在每一根弦上明确记住无升降号时的半音紧靠位置（G 弦 2–3 指 B–C、D 弦 1–2 指 E–F、A 弦 1–2 指 B–C、E 弦低 1 指 F），切勿模糊指距。",
      "凡遇到上行或下行的四指音（D、A、E），多与相邻空弦核对同度共鸣，培养不躲避四指的良好习惯。",
      "对着镜子观察琴弓在中弓往返时是否始终与琴码保持平行，小臂自然开合不向身后扯弓。"
    ],
    "practiceTipsEn": [
      "Map the natural semitones (E–F and B–C) clearly on every string before playing—especially the low first finger F4 on the D string and F5 on the E string.",
      "Check fourth-finger pitches frequently against matching open strings to build a strong, rounded pinky frame.",
      "Watch in a mirror to ensure your forearm opens and closes smoothly so the bow travels strictly parallel to the bridge."
    ]
  },
  {
    "id": "vet-wohlfahrt-op45-03",
    "slug": "wohlfahrt-etude-op-45-no-3-in-g-major",
    "instrument": "violin",
    "titleZh": "沃尔法特练习曲第 3 号（G 大调分解三和弦与换弦）Op. 45 No. 3",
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
    "description": "明快流畅的 G 大调 2/4 拍分解和弦练习曲（237 音符），训练左手保留指意识与右臂跨四弦平滑过渡。",
    "techniqueFocus": [
      "分解三和弦中左手手指成组保留（不提前乱抬指）",
      "右手肘随 G–D–A–E 四弦高度柔和升降",
      "G 大调升 F 导音在 D 弦二指与 E 弦一指的清晰定位"
    ],
    "accentColor": "#eab308",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.0125,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0292,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0458,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0625,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0792,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0958,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.1125,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.1292,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.1458,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1625,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1792,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1958,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.2125,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.2292,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.2458,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.2625,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2792,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.2958,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3125,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3292,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.3417,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.3583,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.375,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.3917,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4083,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.425,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.4417,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.4583,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.475,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4917,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.5083,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.525,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.5417,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.5583,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.575,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.5917,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6083,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.625,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6417,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6583,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.6708,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6875,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7042,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.7208,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7375,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7542,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.7708,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7875,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8042,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8208,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8375,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8542,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8708,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.8875,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.9042,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9208,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.9375,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9542,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.9708,
        "d": 0.008,
        "m": 60,
        "h": 1
      }
    ],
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
    "detailedIntro": "《G 大调第 3 号练习曲》（237 个音符）通过轻快活泼的 2/4 拍分解和弦，训练初学者告别“按一指抬一指”的低效动作：当分解三和弦跨越两弦或三弦时，左手手指按和弦结构保留在指板上，右手肘则以圆润弧线顺滑切换琴弦平面。",
    "detailedIntroEn": "Wohlfahrt’s buoyant 2/4 Etude No. 3 in G Major (237 notes) teaches young violinists to think harmonically: keeping left-hand fingers down in triad formations across strings while guiding the right elbow smoothly through four-string arpeggio crossings.",
    "practiceTips": [
      "拉分解和弦时，只要已按下的手指不妨碍下一音发声，就让它留在原弦上做锚点，既省力又能稳固手架音准。",
      "换弦前提前半个音微调右手肘高度，避免临时用生硬手腕甩弓撞击邻弦。",
      "注意 D 弦高二指 F♯ 与 E 弦正常一指 F♯ 的八度呼应，使 G 大调和声色彩明亮统一。"
    ],
    "practiceTipsEn": [
      "Leave left-hand fingers down inside broken triads wherever possible to anchor your hand frame and stabilize intonation.",
      "Anticipate string crossings with smooth right-elbow elevation changes rather than abrupt wrist flips.",
      "Match high-second-finger F♯4 on the D string cleanly with first-finger F♯5 on the E string."
    ]
  },
  {
    "id": "vet-wohlfahrt-op45-28",
    "slug": "wohlfahrt-etude-op-45-no-28-in-g-major",
    "instrument": "violin",
    "titleZh": "沃尔法特练习曲第 28 号（G 大调第一把位双音与和弦启蒙）Op. 45 No. 28",
    "titleEn": "Wohlfahrt Etude in G Major, Op. 45 No. 28 (Chord & Double-Stop Study)",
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
    "description": "沃尔法特第一册最著名的多音和弦启蒙课（378 音符，多达 88 处双音、三音与四音和弦），打下四弦过桥滚奏第一块基石。",
    "techniqueFocus": [
      "第一把位 88 处双音、三音与四音和弦的“二加二”圆滑折奏",
      "左手指尖高拱直立以避免擦碰相邻共鸣空弦",
      "双弦等分平面上的弓压均匀控制"
    ],
    "accentColor": "#d97706",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.0519,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.0065,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.026,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.039,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.0519,
        "d": 0.013,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0779,
        "d": 0.013,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.1039,
        "d": 0.013,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.1169,
        "d": 0.013,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.1364,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.1494,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.1688,
        "d": 0.013,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.1818,
        "d": 0.013,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.1948,
        "d": 0.013,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.2143,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2273,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2468,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.2597,
        "d": 0.013,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.2727,
        "d": 0.013,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.2857,
        "d": 0.013,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.3117,
        "d": 0.013,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.3247,
        "d": 0.013,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.3377,
        "d": 0.013,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3506,
        "d": 0.013,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.3636,
        "d": 0.013,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.3766,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3896,
        "d": 0.013,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.4221,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4351,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4545,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.4675,
        "d": 0.013,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.4935,
        "d": 0.013,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.5195,
        "d": 0.013,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.5325,
        "d": 0.013,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.5519,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.5649,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.5844,
        "d": 0.013,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.5974,
        "d": 0.013,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.6104,
        "d": 0.013,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6234,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.6429,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6623,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.6753,
        "d": 0.013,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.6883,
        "d": 0.013,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7013,
        "d": 0.013,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.7273,
        "d": 0.013,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.7403,
        "d": 0.013,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.7532,
        "d": 0.013,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7662,
        "d": 0.013,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.7792,
        "d": 0.013,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.7792,
        "d": 0.013,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8052,
        "d": 0.013,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.8442,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8571,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8831,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8896,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9091,
        "d": 0.013,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.9221,
        "d": 0.013,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.9481,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.961,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.987,
        "d": 0.008,
        "m": 57,
        "h": 1
      }
    ],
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
    "detailedIntro": "位于沃尔法特第一册尾声的《G 大调第 28 号练习曲》是无数小提琴学习者人生第一首真正意义上的多音和弦练习曲（全谱 378 个音符中密集编排了 88 处双音及三、四音和弦）。作曲家巧妙借助 G 大调丰沛的空弦共鸣，让学习者在第一把位安全掌握多指立指与琴桥圆弧折奏法则。",
    "detailedIntroEn": "Standing near the climax of Wohlfahrt’s Book 1 (First Position), Study No. 28 in G Major introduces 88 genuine double, triple, and quadruple stops across 378 notes. By pairing stopped fingers with resonant G, D, A, and E open strings, it teaches clean finger-arch clearance and smooth curved-bridge chord rolling.",
    "practiceTips": [
      "三音与四音和弦折奏时先稳贴低音两弦起弓，顺滑滚向高音两弦，切忌在中间那根弦上砸出刺耳破音。",
      "按弦手指指一关节务必高立成拱形，若指腹塌陷碰到旁边空弦，双音共鸣会立刻发闷。",
      "借助空弦标准音高慢速校准每一组六度、三度与四度和弦，养成用耳朵听和声共鸣的习惯。"
    ],
    "practiceTipsEn": [
      "Break three- and four-note chords smoothly from the lower string pair to the upper string pair without crunching the middle pivot string.",
      "Keep left-hand base and tip joints well arched so stopped fingers never brush or dampen adjacent ringing open strings.",
      "Tune every stopped note carefully against its open-string partner until each chord rings clear and beatless."
    ]
  },
  {
    "id": "vet-wohlfahrt-op45-31",
    "slug": "wohlfahrt-etude-op-45-no-31-in-c-major",
    "instrument": "violin",
    "titleZh": "沃尔法特练习曲第 31 号（C 大调第三把位开篇）Op. 45 No. 31",
    "titleEn": "Wohlfahrt Etude in C Major, Op. 45 No. 31 (3rd Position Opener)",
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
    "description": "沃尔法特第二册开篇里程碑（313 音符），专为系统建立第三把位手掌依托感与四弦新指位音准而写。",
    "techniqueFocus": [
      "固定第三把位下左手腕自然平直与手掌轻触琴肩定位感",
      "第三把位一指（G 弦 C4、D 弦 G4、A 弦 D5、E 弦 A5）与空弦八度/同度校音",
      "第三把位缩短弦长后的弓速与触弦点适应"
    ],
    "accentColor": "#ea580c",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.013,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.0325,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.0455,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0649,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0779,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0974,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.1104,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.1299,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1494,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1623,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1818,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1948,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2143,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2273,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.2468,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.2662,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.2792,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2987,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3117,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3312,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3442,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.3636,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.3831,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.3961,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.4156,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.4286,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.4481,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.461,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4805,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.5,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.513,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.5325,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5455,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.5649,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.5779,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.5974,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.6104,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.6299,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6494,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6623,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6818,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.6948,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7143,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7273,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7468,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7662,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.7792,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.7987,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.8117,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.8312,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.8442,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.8636,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.8831,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.8961,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.9156,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.9286,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.9481,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.961,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.9805,
        "d": 0.008,
        "m": 74,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vet-wohlfahrt-op45-31.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "presto.fuzzylogic.co.za/etudes",
    "popularityScore": 88,
    "names": {
      "popular": [
        "沃尔法特第31课（第三把位第一课）"
      ],
      "officialZh": "C 大调第 31 号练习曲（第二册开篇），作品 45 之 31",
      "officialEn": "60 Studies for the Violin, Op. 45 No. 31 in C Major",
      "original": "60 Etüden für Violine, Op. 45 Nr. 31",
      "originalLang": "German",
      "catalogOpus": "Op. 45 No. 31"
    },
    "year": "1876",
    "eraOrStyle": "德国学派第三把位核心教材 · Third-Position Etude",
    "detailedIntro": "沃尔法特 Op. 45 自第 31 首开启第二册，正式带领学习者迈出第一把位、踏入小提琴最温暖常用的第三把位。《C 大调第 31 号练习曲》（313 个音符）全程稳居第三把位，让左手在不急于频繁跳把的前提下，彻底熟悉第三把位四根弦上的自然半音分布与空弦参照体系。",
    "detailedIntroEn": "Opening Book 2 of Wohlfahrt’s Op. 45, Study No. 31 in C Major (313 notes) is the classic first study entirely in third position. Remaining anchored in third position throughout, it builds reliable hand-frame geography and open-string pitch cross-checks across all four strings.",
    "practiceTips": [
      "在第三把位中，D 弦一指 G4 可与 G 空弦核对八度，A 弦一指 D5 可与 D 空弦核对八度，E 弦一指 A5 可与 A 空弦核对八度——随时用这些天然标尺校准把位。",
      "左手腕保持自然平直，切忌为了够高音而把手掌根部紧贴琴身下方凹槽导致手指僵硬。",
      "第三把位有效振动弦长比第一把位短，运弓触弦点可向琴码微移少许，以保持明亮结实的音质。"
    ],
    "practiceTipsEn": [
      "Cross-check your third-position first finger constantly against open-string octaves (G4 on D, D5 on A, A5 on E) to lock in the frame.",
      "Keep a straight, relaxed left wrist—do not collapse the palm heel tightly under the violin’s rib.",
      "Draw the bow slightly closer to the bridge than in first position to match the shorter vibrating string length."
    ]
  },
  {
    "id": "vet-wohlfahrt-op45-53",
    "slug": "wohlfahrt-etude-op-45-no-53-in-b-flat-major",
    "instrument": "violin",
    "titleZh": "沃尔法特练习曲第 53 号（降 B 大调歌唱双音）Op. 45 No. 53",
    "titleEn": "Wohlfahrt Etude in B-flat Major, Op. 45 No. 53 (Double-Stop Cantabile)",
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
    "description": "温润动人的降 B 大调三度与六度双音行板（176 音符，80 处双音），中级学习者进入双声部歌唱的最佳门径。",
    "techniqueFocus": [
      "80 处三度与六度双音在第一、三把位间的柔和衔接",
      "两个降号（B♭、E♭）调性下的纯正大小三度、六度听辨",
      "双弦连弓慢板中的平稳弓压与歌唱呼吸"
    ],
    "accentColor": "#c2410c",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.0328,
        "m": 76,
        "h": 1
      },
      {
        "s": 0,
        "d": 0.0164,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.0328,
        "d": 0.0164,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.0492,
        "d": 0.0164,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.0492,
        "d": 0.0164,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.0656,
        "d": 0.041,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.1148,
        "d": 0.0082,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.1311,
        "d": 0.0656,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.1311,
        "d": 0.0328,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.1803,
        "d": 0.0164,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.1967,
        "d": 0.0492,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.2459,
        "d": 0.0164,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.2623,
        "d": 0.0082,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.2705,
        "d": 0.0082,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.2787,
        "d": 0.0082,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.2787,
        "d": 0.0082,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.2869,
        "d": 0.0082,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2951,
        "d": 0.0164,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.3115,
        "d": 0.0164,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.3279,
        "d": 0.0492,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.377,
        "d": 0.0164,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.3934,
        "d": 0.0328,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.4262,
        "d": 0.0164,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.459,
        "d": 0.0492,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5082,
        "d": 0.0164,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.5082,
        "d": 0.0164,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.5246,
        "d": 0.0082,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.5328,
        "d": 0.0082,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.541,
        "d": 0.0082,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.5492,
        "d": 0.0082,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5574,
        "d": 0.0082,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.5656,
        "d": 0.0082,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5656,
        "d": 0.0082,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5738,
        "d": 0.0082,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.582,
        "d": 0.0082,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5902,
        "d": 0.0082,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.5984,
        "d": 0.0082,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.6066,
        "d": 0.0082,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6148,
        "d": 0.0082,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.6148,
        "d": 0.0082,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.623,
        "d": 0.0082,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6311,
        "d": 0.0082,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.6393,
        "d": 0.0082,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.6475,
        "d": 0.0082,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.6557,
        "d": 0.0328,
        "m": 58,
        "h": 1
      },
      {
        "s": 0.6885,
        "d": 0.0164,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.6885,
        "d": 0.0164,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.7049,
        "d": 0.0164,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.7213,
        "d": 0.0492,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.7705,
        "d": 0.0164,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7869,
        "d": 0.0082,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.8033,
        "d": 0.0164,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.8197,
        "d": 0.0328,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.8197,
        "d": 0.0164,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.8525,
        "d": 0.0656,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.918,
        "d": 0.0328,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9344,
        "d": 0.0164,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.9508,
        "d": 0.0082,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.9754,
        "d": 0.0082,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.9836,
        "d": 0.0164,
        "m": 69,
        "h": 1
      }
    ],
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
    "detailedIntro": "《降 B 大调第 53 号练习曲》是沃尔法特第二册中最优美隽永的双音慢板：全曲 176 个音符几乎全部配成温暖和谐的三度与六度双音（共 80 组双音）。舒缓的行板速度给予学习者充裕时间用耳朵细细打磨每一组和声音程，练就柔顺不破音的双弦运弓手感。",
    "detailedIntroEn": "A gem near the end of Wohlfahrt’s Book 2, Study No. 53 in B-flat Major pairs nearly every note into warm thirds and sixths (80 double stops across 176 notes). Its unhurried Andante pace lets intermediate players refine two-flat double-stop intonation and velvety two-string bow contact.",
    "practiceTips": [
      "每组双音先分拆听准低音与高音，再合并倾听两音是否融合成纯净无拍音的和声共鸣。",
      "在六度双音换指时，利用留在同一根弦上的手指轻滑过渡，避免双手手指全部抬空造成断音。",
      "右手手腕保持柔软负重，让弓毛平稳贴合两弦而不偏向单侧。"
    ],
    "practiceTipsEn": [
      "Tune the lower pitch of each double stop first, then adjust the upper finger until the interval locks in cleanly without beats.",
      "Keep a guide finger lightly on its string during sixth transitions so double-stop phrases stay connected.",
      "Let supple right-wrist weight keep the hair resting evenly on both strings throughout long slurs."
    ]
  },
  {
    "id": "vet-wohlfahrt-op45-59",
    "slug": "wohlfahrt-etude-op-45-no-59-in-g-major",
    "instrument": "violin",
    "titleZh": "沃尔法特练习曲第 59 号（G 大调双音与换把综合总结）Op. 45 No. 59",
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
    "description": "《沃尔法特 60 首》倒数第二首总结性大曲（667 音符，多达 164 处双音），融合跨把位双音与流畅跑句。",
    "techniqueFocus": [
      "164 处双音在一、三把位切换中的手型连贯性",
      "双音和声与十六分音符走句无缝衔接的右臂平面控制",
      "中级阶段完整的四弦共鸣与长曲耐力"
    ],
    "accentColor": "#b45309",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.0135,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0135,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.0236,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.0372,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0574,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0743,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.0946,
        "d": 0.0203,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.1149,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.1351,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1554,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1757,
        "d": 0.0135,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.1892,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.2095,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.2297,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.2432,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.2669,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.2838,
        "d": 0.0135,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.2973,
        "d": 0.0101,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.3176,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.3345,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.3514,
        "d": 0.0101,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.3682,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.3885,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.402,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.4155,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.4291,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4459,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.4561,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4662,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.4899,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5068,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.527,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.5473,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.5676,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5845,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.6081,
        "d": 0.0135,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.6216,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.6419,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6622,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.6757,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.6959,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.7162,
        "d": 0.0135,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.7297,
        "d": 0.0101,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.7466,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7669,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.7838,
        "d": 0.0101,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.7973,
        "d": 0.0135,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.8209,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8345,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8446,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.8615,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8784,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.8885,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8986,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.9088,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.9155,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.9257,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9392,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9561,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.973,
        "d": 0.008,
        "m": 79,
        "h": 1
      }
    ],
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
    "detailedIntro": "作为整部《沃尔法特 Op. 45》临近毕业的压轴双音大课，《G 大调第 59 号练习曲》在 667 个音符中编织了 164 处双音和声，将第一、三把位换把、双弦均衡发声与流畅旋律跑句融为一体，标志着演奏者已准备好迈向开塞后半册与马扎斯练习曲。",
    "detailedIntroEn": "Serving as the penultimate capstone of Wohlfahrt’s Op. 45, Study No. 59 in G Major weaves 164 double stops into 667 notes across first and third positions, uniting multi-stop intonation with agile scalar passagework as a springboard into Kayser and Mazas.",
    "practiceTips": [
      "在单音走句即将切入双音的前半拍，提前把第二个声部的手指准备到弦上方，做到双音同时落地。",
      "利用 G 大调空弦泛音检验一、三把位切换后的音准归位是否精确。",
      "篇幅较长时保持肩膀自然下沉，用均匀呼吸驱动四拍子从容向前。"
    ],
    "practiceTipsEn": [
      "Hover the second finger of each upcoming double stop over its string half a beat early so both pitches speak cleanly together.",
      "Use G major’s open strings as instant pitch checkpoints after shifts between first and third positions.",
      "Keep both shoulders relaxed across this extended 667-note study so tone stays warm to the final cadence."
    ]
  },
  {
    "id": "vet-kayser-op20-01",
    "slug": "kayser-etude-op-20-no-1-in-c-major",
    "instrument": "violin",
    "titleZh": "开塞练习曲第 1 号（C 大调宽广全弓分弓开篇）Op. 20 No. 1",
    "titleEn": "Kayser Etude No. 1 in C Major, Op. 20 No. 1",
    "composer": "海因里希·恩斯特·开塞 Heinrich Ernst Kayser",
    "category": "etude",
    "difficulty": 3,
    "difficultyLabel": "3 级",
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
    "pickupBeats": 0,
    "totalBeats": 151,
    "noteCount": 297,
    "description": "《开塞 36 首》开山第一课（297 音符），以大气磅礴的大跨度分解和弦与音阶锤炼充沛全弓发音与右手换弦。",
    "techniqueFocus": [
      "宽广饱满的大分弓（Grand Détaché）弓速与贴弦密度",
      "C 大调跨弦分解和弦（E5–G5–E5–C5）的清晰颗粒感",
      "全弓往返中手腕与小臂的顺畅延展"
    ],
    "accentColor": "#0891b2",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0125,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.0313,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.05,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.0625,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.0813,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.1,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1125,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1313,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.15,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1625,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1812,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.2125,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.2313,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.25,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.2625,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2813,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.3125,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3312,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.35,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3625,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.3812,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.4125,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4313,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.45,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.4625,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.4813,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.5125,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5313,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.55,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.5625,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.5813,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.6,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.6125,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.6312,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.65,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6625,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6813,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.7125,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.7312,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.75,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7625,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7813,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8125,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.8313,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.85,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8625,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8812,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.9125,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.9313,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.95,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.9625,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.9812,
        "d": 0.008,
        "m": 64,
        "h": 1
      }
    ],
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
    "detailedIntro": "海因里希·恩斯特·开塞于 1848 年创作的《36 首初、中级渐进小提琴练习曲》（Op. 20）与沃尔法特、克莱采尔并称小提琴基础训练三大支柱。开篇《C 大调第 1 号》（297 个音符）以挺拔明朗的 E5–G5–E5–C5–B4–D5–B4–G4 分解和弦席卷四弦，要求右手摆脱局促小弓，拉出宽阔通透的大分弓音响。",
    "detailedIntroEn": "Standing alongside Wohlfahrt and Kreutzer as one of violin pedagogy’s three foundational pillars, Heinrich Ernst Kayser’s 36 Etudes, Op. 20 (1848) opens with this vigorous C-major study (297 notes). Its sweeping broken-chord and scale patterns across all four strings cultivate generous grand détaché tone and clean string crossings.",
    "practiceTips": [
      "大胆用开上半弓乃至三分之二全弓，让右前臂舒展推拉，切忌缩在几厘米弓段内局促蹭弦。",
      "左手手指落弦要有清脆弹性，尤其在下行跨弦音阶时，低音弦上的手指必须提前于弓毛到位。",
      "可配合两音一连、四音一连与重顿弓变奏练习，打牢开塞全套的弓法根基。"
    ],
    "practiceTipsEn": [
      "Use generous bow length in the upper two-thirds of the stick, extending the forearm freely rather than scrubbing with a cramped stroke.",
      "Place left-hand fingers slightly ahead of descending string crossings so lower strings speak crisply on contact.",
      "Supplement plain détaché with two-note slurs, four-note slurs, and martelé variants to maximize bow control."
    ]
  },
  {
    "id": "vet-kayser-op20-07",
    "slug": "kayser-etude-op-20-no-7-in-b-flat-major",
    "instrument": "violin",
    "titleZh": "开塞练习曲第 7 号（降 B 大调多音和弦与顿弓）Op. 20 No. 7",
    "titleEn": "Kayser Etude No. 7 in B-flat Major, Op. 20 No. 7",
    "composer": "海因里希·恩斯特·开塞 Heinrich Ernst Kayser",
    "category": "etude",
    "difficulty": 4,
    "difficultyLabel": "4 级",
    "bpm": 96,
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
    "description": "英气勃发的降 B 大调练习曲（488 音符，含 13 处双音及三、四音柱式和弦），训练果敢和弦重音与降号调指位。",
    "techniqueFocus": [
      "13 处三音、四音柱式和弦的利落折转与饱满共鸣",
      "降 B 大调（B♭、E♭）低一指、低四指后退伸展手架",
      "和弦起奏后紧接快速单音跑句的弓段回收控制"
    ],
    "accentColor": "#0284c7",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.013,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.026,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.039,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0584,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0714,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.0844,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.1039,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.1169,
        "d": 0.008,
        "m": 58,
        "h": 1
      },
      {
        "s": 0.1299,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.1494,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1623,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.1753,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1883,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.2078,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.2208,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.2338,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2532,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.2662,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.2792,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.2987,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.3117,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.3247,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.3377,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3571,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.3701,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3831,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.4026,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4156,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.4286,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.4481,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.461,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.474,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.487,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.5065,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5195,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.5325,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.5519,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.5649,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.5779,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.5974,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.6104,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.6234,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6364,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.6558,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.6688,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.6818,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.7013,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.7143,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.7273,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.7403,
        "d": 0.013,
        "m": 58,
        "h": 1
      },
      {
        "s": 0.7792,
        "d": 0.013,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7922,
        "d": 0.013,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8182,
        "d": 0.013,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.8442,
        "d": 0.026,
        "m": 58,
        "h": 1
      },
      {
        "s": 0.8442,
        "d": 0.026,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8701,
        "d": 0.013,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.8961,
        "d": 0.013,
        "m": 58,
        "h": 1
      },
      {
        "s": 0.8961,
        "d": 0.013,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.9221,
        "d": 0.013,
        "m": 65,
        "h": 1
      }
    ],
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
    "detailedIntro": "开塞《降 B 大调第 7 号练习曲》（488 个音符）以铿锵有力的三音、四音柱式和弦锚定乐句开端（全曲含 13 处多音和弦），随即展开流畅紧凑的十六分音符走句，既强化了两个降号调性下无空弦依托的和弦立指准确度，又锻炼了右手大弓和弦与灵巧分弓之间的敏捷收放。",
    "detailedIntroEn": "Kayser’s Etude No. 7 in B-flat Major (488 notes) punctuates brisk sixteenth-note passagework with 13 decisive double, triple, and quadruple stops, training secure flat-key chordal hand frames alongside agile bow recovery.",
    "practiceTips": [
      "降 B 大调中按四弦和弦需格外留心 A 弦低一指 B♭ 与 E 弦低一指 F 的后退位置，避免整个手架被高音手指带偏偏高。",
      "拉完下弓四音和弦后顺势停在上半弓衔接紧随其后的十六分音符分弓，无需每次僵硬抢回弓根。",
      "十六分音符跑动保持拍点稳健，和弦重音果断而不拖拍。"
    ],
    "practiceTipsEn": [
      "Anchor low-first-finger B♭ and F securely when forming three- and four-note chords in B-flat major so the hand frame does not creep sharp.",
      "Stay comfortably in the upper half of the bow for the sixteenth-note runs immediately following down-bow chords.",
      "Deliver chord attacks briskly inside the pulse without stalling the rhythmic momentum."
    ]
  },
  {
    "id": "vet-kayser-op20-14",
    "slug": "kayser-etude-op-20-no-14-in-e-flat-major",
    "instrument": "violin",
    "titleZh": "开塞练习曲第 14 号（降 E 大调三音和弦与换把）Op. 20 No. 14",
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
    "description": "充满英雄气概的降 E 大调练习曲（597 音符，含 14 处双音与三音和弦），结合三个降号换把与强劲和弦发声。",
    "techniqueFocus": [
      "三个降号（B♭、E♭、A♭）调性下一至三把位精准换把",
      "14 处双音与三音和弦的厚重起音与音准锁定",
      "大跨度琶音与级进音阶的弓速对比"
    ],
    "accentColor": "#0e7490",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.0162,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.0325,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.0487,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.0649,
        "d": 0.008,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.0812,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.0974,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.1136,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.1331,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.1494,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.1656,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.1818,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.1981,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.2143,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.2305,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.25,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.2662,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.2825,
        "d": 0.008,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.2987,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.3149,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.3312,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3474,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.3636,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.3831,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.3994,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.4156,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.4318,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.4481,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.4643,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.4805,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.5,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.5162,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.5325,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.5487,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.5649,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5812,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5974,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.6136,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.6331,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.6494,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.6656,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.6818,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.6981,
        "d": 0.008,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.7143,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.7305,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.75,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7662,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7825,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7987,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8149,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.8312,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8474,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.8636,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.8831,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.8994,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.9156,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.9318,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.9481,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.9643,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.9805,
        "d": 0.008,
        "m": 74,
        "h": 1
      }
    ],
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
    "detailedIntro": "步入《开塞》中册的《降 E 大调第 14 号练习曲》（597 个音符，含 14 处双音与三音和弦）具有浓郁的贝多芬英雄调性气质。有力度的三音和弦重音与跨把位十六分音符巨浪相互激荡，全面提升三个降号调性下的把位掌控力与浑厚发音。",
    "detailedIntroEn": "From the middle book of Kayser’s Op. 20, Etude No. 14 in heroic E-flat Major (597 notes, 14 double and triple stops) combines bold three-string chordal accents with vigorous multi-position sixteenth-note waves.",
    "practiceTips": [
      "三个降号调性在第一把位与偶把位、第三把位切换时，务必以一指半音关系为明确参照，避免 A♭ 与 B♭ 音高游移。",
      "三音和弦折奏时让右前臂自然沉入弦中，拉出饱满温暖的暗金色共鸣而非尖锐杂音。",
      "利用长连弓与急促分弓的交替塑造鲜明的强弱呼吸对比。"
    ],
    "practiceTipsEn": [
      "Track B♭, E♭, and A♭ half-step relationships carefully through first-to-third position shifts.",
      "Sink natural forearm weight into the 14 triple-stop accents for a warm, heroic E-flat resonance free of surface grit.",
      "Contrast broad slurred phrases cleanly against crisp detached sixteenth-note figures."
    ]
  },
  {
    "id": "vet-kayser-op20-18",
    "slug": "kayser-etude-op-20-no-18-in-g-major",
    "instrument": "violin",
    "titleZh": "开塞练习曲第 18 号（G 大调四音和弦与高把位攀升）Op. 20 No. 18",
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
    "description": "《开塞》上半部收官名篇（625 音符，12 处双音及四音和弦），以洪亮四弦 G 大调和弦引领直达 E6 的明亮音域。",
    "techniqueFocus": [
      "G3–D4–B4–G5 等典型四弦 G 大调柱式和弦的通透滚奏",
      "一至五把位流畅换把与跨四弦大琶音衔接",
      "快速分弓与连弓混合弓法中的右臂平衡"
    ],
    "accentColor": "#155e75",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0125,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.0292,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.0458,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0625,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.075,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.0917,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1083,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.125,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1375,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.1542,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1708,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.1875,
        "d": 0.008,
        "m": 87,
        "h": 1
      },
      {
        "s": 0.2,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.2167,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.2333,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.25,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.275,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.2917,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.3083,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.325,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3375,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3542,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.3708,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.3875,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.4,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.4167,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4333,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.45,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.4625,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4792,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.4958,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.5125,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.525,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.5417,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.5583,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.575,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.5875,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.6042,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6208,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6375,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.65,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.6667,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.6833,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.7,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.7125,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7292,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.7458,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7625,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.775,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.7917,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8083,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.825,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.8375,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8542,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.8708,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.9,
        "d": 0.0125,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.925,
        "d": 0.0125,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.95,
        "d": 0.0125,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.975,
        "d": 0.0125,
        "m": 71,
        "h": 1
      }
    ],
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
    "detailedIntro": "作为《开塞 36 首》前半部第 18 首收束之作，《G 大调第 18 号练习曲》（625 个音符）以辉煌饱满的四弦 G 大调柱式和弦（最高四音齐鸣，共 12 处多音和弦）吹响号角，音域从最低 G3 空弦一路贯通至高把位 E6，展现出开阔明朗的古典奏鸣曲活力。",
    "detailedIntroEn": "Closing the first half of Kayser’s 36 Studies, Etude No. 18 in G Major (625 notes) rings out with resonant four-string G-major chords (12 multi-stop events up to 4 voices) and sweeping arpeggio climbs from open G3 to radiant high E6.",
    "practiceTips": [
      "开篇与再现处的四弦 G 大调和弦是小提琴最易共鸣的黄金和弦，用宽松充沛的横向弓速即可激发满堂琴箱余振。",
      "由第一把位向第三、五把位连续爬升时，大拇指务必提前解锁跟随，切勿滞留在低把位拖后腿。",
      "跨四弦回落时控制右肘平稳下降，防止落回 G 弦瞬间砸出重音。"
    ],
    "practiceTipsEn": [
      "Let G major’s natural four-string chord voicings ring effortlessly with broad horizontal bow speed rather than downward force.",
      "Keep the left thumb unlocking smoothly alongside the palm on climbs up to third and fifth positions.",
      "Lower the right elbow smoothly on four-string descents so low G-string arrivals stay poised and round."
    ]
  },
  {
    "id": "vet-kayser-op20-20",
    "slug": "kayser-etude-op-20-no-20-in-g-major",
    "instrument": "violin",
    "titleZh": "开塞练习曲第 20 号（G 大调双音与四弦和弦专修）Op. 20 No. 20",
    "titleEn": "Kayser Etude No. 20 in G Major, Op. 20 No. 20 (Double-Stop & Chord Study)",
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
    "description": "《开塞 36 首》中最著名的双音与多音和弦核心课（455 音符，多达 142 处双音及三、四音和弦）。",
    "techniqueFocus": [
      "142 处密集双音与三、四音和弦的手架转换与纯正音准",
      "双音跳弓/分弓与连弓和声之间的右腕弹性切换",
      "跨把位双音三度、六度与五度横按技术"
    ],
    "accentColor": "#1e40af",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0143,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0286,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0429,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0571,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0714,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.0929,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1071,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.1286,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.1429,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.1571,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.1714,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.1857,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2286,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.2429,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.2571,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.2714,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2857,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3071,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3214,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3429,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.3571,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.3714,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.3857,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.4143,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4357,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.4571,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4714,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.4857,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.5214,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.5357,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.5571,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.5714,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.5857,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.6071,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6214,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6357,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6571,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.6714,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.6857,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7143,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.7357,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.75,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.7714,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.7857,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.8,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.8143,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8286,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.8429,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8643,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.8786,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.9,
        "d": 0.008,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.9143,
        "d": 0.0143,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9286,
        "d": 0.0143,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.95,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.9714,
        "d": 0.008,
        "m": 86,
        "h": 1
      }
    ],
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
    "detailedIntro": "《G 大调第 20 号练习曲》是整卷《开塞 Op. 20》公认的双音与和弦核心重镇：全谱 455 个音符中密集排列了 142 处双音及三、四音和弦。轻巧明快的 2/4 拍舞曲律动将双弦同奏、多弦滚奏与把位切换巧妙融合，是迈向马扎斯与克莱采尔复调双音前的必修关口。",
    "detailedIntroEn": "Renowned as the premier multi-stop study in Kayser’s Op. 20, Etude No. 20 in G Major packs 142 double, triple, and quadruple stops into 455 notes of buoyant 2/4 Allegretto writing—an indispensable bridge toward Mazas and Kreutzer double stops.",
    "practiceTips": [
      "将连续双音分组慢练，确认左手两个手指每次都像印章一样同时落弦，消除一先一后的凌乱起音。",
      "在 2/4 拍轻快双音分弓中，利用中下弓自然弹性贴合双弦平面，保持声音圆润有光泽而不笨重。",
      "遇到横按纯五度双音时，稍微调整手指切入弦间的角度使两弦同时被扎实按实。"
    ],
    "practiceTipsEn": [
      "Train both left-hand fingers to drop simultaneously like a single stamp on every double-stop change.",
      "Play detached 2/4 double stops near the lower-middle balance zone for buoyant resonance without heaviness.",
      "Angle the finger pad cleanly across adjacent strings on stopped fifths so neither pitch buzzes or sags."
    ]
  },
  {
    "id": "vet-kayser-op20-36",
    "slug": "kayser-etude-op-20-no-36-in-c-major",
    "instrument": "violin",
    "titleZh": "开塞练习曲第 36 号（C 大调终极毕业练习曲）Op. 20 No. 36",
    "titleEn": "Kayser Etude No. 36 in C Major, Op. 20 No. 36 (Finale)",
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
    "description": "《开塞 36 首》首尾呼应的辉煌毕业终篇（485 音符），横跨 G3 至高音 E6 并以四音和弦庄严收束。",
    "techniqueFocus": [
      "全指板一至高把位快速音阶与大琶音纵贯能力",
      "高速分弓与长连弓在高音区的清晰穿透发音",
      "四弦柱式终止和弦的辉煌收束控制"
    ],
    "accentColor": "#1d4ed8",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.0145,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.032,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.0494,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.064,
        "d": 0.008,
        "m": 61,
        "h": 1
      },
      {
        "s": 0.0814,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0988,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.1163,
        "d": 0.008,
        "m": 61,
        "h": 1
      },
      {
        "s": 0.1308,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.1483,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1657,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1831,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.1977,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.2151,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.2326,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.25,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.2645,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.282,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.2994,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.314,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.3314,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.3488,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.3663,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.3808,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.3983,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.4157,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.4331,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.4477,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.4651,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.4826,
        "d": 0.008,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.5,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.5145,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.532,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5494,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.564,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.5814,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.5988,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.6163,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.6308,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6483,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6657,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6831,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6977,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.7151,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7326,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.75,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.7645,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.782,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.7994,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.814,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8314,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8488,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.8663,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.8808,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8983,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.9157,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9331,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9477,
        "d": 0.008,
        "m": 56,
        "h": 1
      },
      {
        "s": 0.9651,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.9826,
        "d": 0.008,
        "m": 88,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vet-kayser-op20-36.json",
    "maxPolyphony": 4,
    "chordCount": 1,
    "sourceRepo": "presto.fuzzylogic.co.za/etudes",
    "popularityScore": 86,
    "names": {
      "popular": [
        "开塞最后一课（第36课）"
      ],
      "officialZh": "C 大调第 36 号练习曲（全集终曲），作品 20 之 36",
      "officialEn": "36 Elementary and Progressive Etudes, Op. 20 No. 36 in C Major",
      "original": "36 Etüden für Violine, Op. 20 Nr. 36",
      "originalLang": "German",
      "catalogOpus": "Op. 20 No. 36"
    },
    "year": "1848",
    "eraOrStyle": "德国学派总结性毕业教材 · Capstone Conservatory Etude",
    "detailedIntro": "重返开卷调性 C 大调的《第 36 号练习曲》（485 个音符）是整部《开塞 36 首练习曲》意气风发的毕业礼：疾驰的十六分音符音阶与三八度大琶音自 G3 空弦一路冲上明亮的 E6 高把位，最后以一记铿锵洪亮的四弦柱式和弦画上圆满句号，直接通往克莱采尔《42 首练习曲》的大门。",
    "detailedIntroEn": "Returning triumphantly to the opening key of C Major, Etude No. 36 (485 notes) crowns Kayser’s Op. 20 with blazing multi-octave scales and arpeggios soaring from open G3 to high E6, sealing the collection with a resonant four-string C-major chord on the threshold of Kreutzer.",
    "practiceTips": [
      "三八度上行音阶与琶音换把时大拇指必须全程松弛跟随，切忌在高把位用虎口夹死琴颈。",
      "上冲 E 弦高把位时保持弓毛紧贴琴码附近快速平拉，让高音清澈透亮而不发飘。",
      "全曲收尾的四音大三和弦留足整弓长度从容滚奏，展现开阔辉煌的终曲气度。"
    ],
    "practiceTipsEn": [
      "Keep the left thumb gliding freely beneath the neck through three-octave climbs so upper-position shifts stay effortless.",
      "Draw a focused bow closer to the bridge as you ascend toward E6 to preserve ringing brilliance.",
      "Save full bow length for a grand, unhurried roll across the closing four-note C-major chord."
    ]
  },
  {
    "id": "vet-sitt-op32-01",
    "slug": "sitt-etude-op-32-no-1-in-c-major",
    "instrument": "violin",
    "titleZh": "西特练习曲第 1 号（C 大调第一把位连弓与歌唱）Op. 32 No. 1",
    "titleEn": "Hans Sitt Etude in C Major, Op. 32 No. 1",
    "composer": "汉斯·西特 Hans Sitt",
    "category": "etude",
    "difficulty": 2,
    "difficultyLabel": "2 级",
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
    "totalBeats": 272,
    "noteCount": 229,
    "description": "莱比锡音乐学院名师汉斯·西特《100 首练习曲》第一册开篇（229 音符），以舒展优美的连弓线条雕琢第一把位音准与弓段规划。",
    "techniqueFocus": [
      "长连弓四音与八音一弓的均匀弓段分配",
      "C 大调第一把位旋律级进中的手指柔和起落",
      "换弦连弓时手腕圆滑过渡避免棱角杂音"
    ],
    "accentColor": "#14b8a6",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.0125,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0125,
        "d": 0.0125,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.025,
        "d": 0.0125,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0375,
        "d": 0.0125,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.05,
        "d": 0.0125,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0625,
        "d": 0.0125,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.075,
        "d": 0.0125,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.0875,
        "d": 0.0125,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.15,
        "d": 0.0125,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.1625,
        "d": 0.0125,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.175,
        "d": 0.0125,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.1875,
        "d": 0.0125,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.2,
        "d": 0.025,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.225,
        "d": 0.025,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.25,
        "d": 0.0125,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.275,
        "d": 0.0125,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.2875,
        "d": 0.0125,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.3,
        "d": 0.025,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.325,
        "d": 0.025,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.35,
        "d": 0.0125,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.3625,
        "d": 0.0125,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.375,
        "d": 0.0125,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.3875,
        "d": 0.0125,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.425,
        "d": 0.025,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.45,
        "d": 0.0125,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4625,
        "d": 0.0125,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.475,
        "d": 0.0125,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.4875,
        "d": 0.0125,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5,
        "d": 0.025,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.525,
        "d": 0.025,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5625,
        "d": 0.0125,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.575,
        "d": 0.0125,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.5875,
        "d": 0.0125,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6,
        "d": 0.0125,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.6125,
        "d": 0.0125,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.625,
        "d": 0.0125,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6375,
        "d": 0.0125,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.65,
        "d": 0.0125,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.675,
        "d": 0.0125,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.6875,
        "d": 0.0125,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7,
        "d": 0.0125,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.7125,
        "d": 0.0125,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.725,
        "d": 0.0125,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7375,
        "d": 0.0125,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.75,
        "d": 0.0125,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.775,
        "d": 0.0125,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7875,
        "d": 0.0125,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8,
        "d": 0.0125,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8125,
        "d": 0.0125,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.825,
        "d": 0.0125,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8375,
        "d": 0.0125,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.85,
        "d": 0.0125,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8625,
        "d": 0.0125,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8875,
        "d": 0.0125,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9,
        "d": 0.0125,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.9125,
        "d": 0.0125,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.925,
        "d": 0.0125,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.9375,
        "d": 0.0125,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.95,
        "d": 0.025,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.975,
        "d": 0.0125,
        "m": 65,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vet-sitt-op32-01.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "presto.fuzzylogic.co.za/etudes",
    "popularityScore": 86,
    "names": {
      "officialZh": "C 大调第 1 号练习曲（第一册：第一把位），作品 32 之 1",
      "officialEn": "100 Etudes for Violin, Op. 32 Book 1, No. 1 in C Major",
      "original": "100 Etüden für Violine, Op. 32 Heft 1, Nr. 1",
      "originalLang": "German",
      "catalogOpus": "Op. 32 No. 1"
    },
    "year": "1890",
    "eraOrStyle": "莱比锡学派系统教学名篇 · Leipzig School Etude",
    "detailedIntro": "莱比锡皇家音乐学院教授汉斯·西特于 1890 年编撰的《100 首小提琴练习曲》（Op. 32）以把位进阶科学严密、旋律优美动听著称。第一册（第一把位 20 首）开篇《C 大调第 1 号》（229 个音符）从一开始就注重连弓呼吸与平稳弓速调配，与偏重短分弓的教材形成绝佳互补。",
    "detailedIntroEn": "Composed in 1890 by Leipzig Conservatory professor Hans Sitt, the 100 Etudes, Op. 32 are prized worldwide for their systematic positional design and lyrical grace. Book 1 (First Position) opens with this poised C-major study (229 notes) cultivating even bow division and smooth slurred string crossings.",
    "practiceTips": [
      "一弓连拉四个或八个音符时，心里将琴弓均分为等长刻度，切勿在前半弓把弓子一口气用光。",
      "连弓内部换弦时右手停止生硬折角，像画圆弧一样提前微调肘部与手腕平面。",
      "保持左手指尖圆润站立，让 C 大调每一颗半音（E–F、B–C）自然贴合。"
    ],
    "practiceTipsEn": [
      "Divide the bow mentally into equal fractions across multi-note slurs so you never run out of hair near the end of a beat.",
      "Curve slurred string crossings smoothly with anticipatory arm-plane motion rather than sudden jerks.",
      "Keep left fingertips rounded so natural E–F and B–C semitones nestle cleanly together."
    ]
  },
  {
    "id": "vet-sitt-op32-06",
    "slug": "sitt-etude-op-32-no-6-in-g-major",
    "instrument": "violin",
    "titleZh": "西特练习曲第 6 号（G 大调敏捷分弓与四弦收束）Op. 32 No. 6",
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
    "description": "充满活力的 G 大调第一把位十六分音符走句（468 音符），跨四弦灵巧穿梭并以饱满四音 G 大调和弦收尾。",
    "techniqueFocus": [
      "十六分音符跨四弦流畅穿梭中的左右手同步性",
      "四指（小指）与空弦交替使用时的音色无缝衔接",
      "终末四音 G 大调柱式和弦的通透折奏"
    ],
    "accentColor": "#0d9488",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0125,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.0313,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.05,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0625,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.0813,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.1,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.1125,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1313,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.15,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1625,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1812,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.2,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2125,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2313,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.25,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2625,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.2813,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.3,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.3125,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.3312,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.35,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.3625,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.3812,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.4125,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.4313,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.45,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.4625,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.4813,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5125,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5313,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.55,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5625,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5813,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.6125,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.6312,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.65,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.6625,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.6813,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.7,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.7125,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.7312,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.75,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7625,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7813,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.8,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.8125,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.8313,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.85,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8625,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8812,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9125,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.9313,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.95,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.9625,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.9812,
        "d": 0.008,
        "m": 69,
        "h": 1
      }
    ],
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
    "detailedIntro": "汉斯·西特《G 大调第 6 号练习曲》（468 个音符，选自 Mutopia #929 / Presto 公版谱）以轻盈明快的十六分音符走句走遍第一把位全部音区，训练左手敏捷起落与右手干净利落的中弓控制，并在全曲终点奏响一记洪亮的四弦 G 大调和弦。",
    "detailedIntroEn": "From Book 1 of Hans Sitt’s Op. 32 (468 notes), Etude No. 6 in G Major sends crisp sixteenth-note figures darting across all four strings in first position to synchronize left-hand agility with centered middle-bow détaché, culminating in a resonant four-string tonic chord.",
    "practiceTips": [
      "高速十六分音符换弦时尽量缩小右臂摆动幅度，贴近相邻两弦交界平面以提升清晰度。",
      "当音阶上下行经过 D、A、E 音时，合理搭配四指与空弦，使四指音色饱满不逊于空弦。",
      "收尾四音和弦先稳贴 G、D 两弦再滚向 A、E 两弦，让全曲余音悠长。"
    ],
    "practiceTipsEn": [
      "Keep string-crossing angles compact near the shared plane between adjacent strings for crisp sixteenth-note clarity.",
      "Match fourth-finger tone quality and pitch closely to neighboring open strings.",
      "Roll the closing four-note G-major chord warmly from G–D onto A–E so all four strings ring."
    ]
  },
  {
    "id": "vet-sitt-op32-21",
    "slug": "sitt-etude-op-32-no-21-second-position",
    "instrument": "violin",
    "titleZh": "西特练习曲第 21 号（C 大调第二把位专项开篇）Op. 32 No. 21",
    "titleEn": "Hans Sitt Etude in C Major, Op. 32 No. 21 (2nd Position Study)",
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
    "description": "西特《100 首练习曲》第二册著名的第二把位开山课（450 音符，CC0 公版），彻底扫清小提琴演奏者对偶把位的陌生盲区。",
    "techniqueFocus": [
      "固定第二把位下四根弦音名与半音关系的重构记忆",
      "第二把位三指（D 弦 A4、G 弦 D4）与邻弦空弦同度精准校音",
      "脱离第一、三把位惯性后的左手拇指平衡支撑"
    ],
    "accentColor": "#0f766e",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0125,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0313,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.05,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.0625,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.0813,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.1,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.1125,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1313,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.15,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1625,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1812,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.2,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.2125,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.2313,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.25,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.2625,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.2813,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3125,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.3312,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.35,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.3625,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.3812,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.4,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.4125,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4313,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.45,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.4625,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.4813,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.5,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5125,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5313,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.55,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5625,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.5813,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.6,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.6125,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.6312,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.65,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6625,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.6813,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.7,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.7125,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.7312,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.75,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7625,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.7813,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.8,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.8125,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8313,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.85,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.8625,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8812,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9125,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.9313,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.95,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.9625,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.9812,
        "d": 0.008,
        "m": 74,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vet-sitt-op32-21.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "presto.fuzzylogic.co.za/etudes",
    "popularityScore": 84,
    "names": {
      "popular": [
        "西特第二册第一课（第二把位专修）"
      ],
      "officialZh": "C 大调第 21 号练习曲（第二册：第二把位开篇），作品 32 之 21",
      "officialEn": "100 Etudes for Violin, Op. 32 Book 2, No. 21 in C Major",
      "original": "100 Etüden für Violine, Op. 32 Heft 2, Nr. 21",
      "originalLang": "German",
      "catalogOpus": "Op. 32 No. 21"
    },
    "year": "1890",
    "eraOrStyle": "莱比锡学派把位专修名篇 · Second-Position Etude",
    "detailedIntro": "许多小提琴学习者熟悉第一与第三把位，却对第二把位望而生畏；汉斯·西特《Op. 32》第二册正为此痛点而生。开篇《C 大调第 21 号练习曲》（450 个音符）全程扎根第二把位（一指置于 G 弦 B3、D 弦 F4、A 弦 C5、E 弦 G5），在自然悦耳的旋律推进中彻底打通偶把位读谱与手架直觉。",
    "detailedIntroEn": "While many violinists feel at home in first and third positions, second position often remains an uncomfortable blind spot—precisely the gap Hans Sitt’s Book 2 was famous for solving. Study No. 21 in C Major (450 notes) stays anchored in second position throughout, building fluent reading and hand-frame security across all four strings.",
    "practiceTips": [
      "牢记第二把位最可靠的“黄金校音锚”：G 弦三指 D4 核对 D 空弦、D 弦三指 A4 核对 A 空弦、A 弦三指 E5 核对 E 空弦。",
      "在 C 大调第二把位中，D 弦一指是自然 F4、A 弦一指是自然 C5，注意一指与二指（G4/D5）拉开全音，切勿按习惯缩成第一把位手感。",
      "左手拇指停在第一与第三把位正中间的舒适支点，手掌决不贴靠琴身。"
    ],
    "practiceTipsEn": [
      "Use third-finger unisons against open D, A, and E strings as your constant intonation compass in second position.",
      "Remember that in C-major second position, the first finger plays natural F4 on D and C5 on A—keep a full whole step up to the second finger.",
      "Rest the left thumb lightly midway between first and third positions without touching the violin’s upper bout."
    ]
  },
  {
    "id": "vet-sitt-op32-41",
    "slug": "sitt-etude-op-32-no-41-shifting",
    "instrument": "violin",
    "titleZh": "西特练习曲第 41 号（C 大调一至五把位换把专修）Op. 32 No. 41",
    "titleEn": "Hans Sitt Etude in C Major, Op. 32 No. 41 (Position-Shifting Opener)",
    "composer": "汉斯·西特 Hans Sitt",
    "category": "etude",
    "difficulty": 5,
    "difficultyLabel": "5 级",
    "bpm": 100,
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
    "description": "西特第三册《换把专修》开篇之作（245 音符，双音收束），系统串联第一至第五把位纵向滑移与媒介指引导法则。",
    "techniqueFocus": [
      "第一至第五把位之间利用导引指（Guide Finger）顺滑换把",
      "换把瞬间左手减压滑行与右手弓速微收的默契配合",
      "高把位归回第一把位时左拇指先行引导手掌平稳复位"
    ],
    "accentColor": "#115e59",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.0125,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.0125,
        "d": 0.0125,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.025,
        "d": 0.0125,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.05,
        "d": 0.0125,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.0625,
        "d": 0.0125,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.075,
        "d": 0.0125,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.1,
        "d": 0.0125,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.1125,
        "d": 0.0125,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.125,
        "d": 0.0125,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.15,
        "d": 0.0125,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1625,
        "d": 0.0125,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.175,
        "d": 0.0125,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.2,
        "d": 0.0125,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2125,
        "d": 0.0125,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.225,
        "d": 0.0125,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.25,
        "d": 0.0125,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.2625,
        "d": 0.0125,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.275,
        "d": 0.0125,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.3,
        "d": 0.0125,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.3125,
        "d": 0.0125,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.325,
        "d": 0.0125,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.35,
        "d": 0.0125,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3625,
        "d": 0.0125,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.375,
        "d": 0.0125,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4,
        "d": 0.0125,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.4125,
        "d": 0.0125,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.425,
        "d": 0.0125,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.45,
        "d": 0.0125,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4625,
        "d": 0.0125,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.475,
        "d": 0.0125,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5,
        "d": 0.0125,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5125,
        "d": 0.0125,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.525,
        "d": 0.0125,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.55,
        "d": 0.0125,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.5625,
        "d": 0.0125,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.575,
        "d": 0.0125,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6,
        "d": 0.0125,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6125,
        "d": 0.0125,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.625,
        "d": 0.0125,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.65,
        "d": 0.0125,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6625,
        "d": 0.0125,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.675,
        "d": 0.0125,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.7,
        "d": 0.0125,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.7125,
        "d": 0.0125,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.725,
        "d": 0.0125,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.75,
        "d": 0.0125,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.7625,
        "d": 0.0125,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.775,
        "d": 0.0125,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.8,
        "d": 0.0125,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.8125,
        "d": 0.0125,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.825,
        "d": 0.0125,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.85,
        "d": 0.0125,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8625,
        "d": 0.0125,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.875,
        "d": 0.0125,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.9,
        "d": 0.0125,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.9125,
        "d": 0.0125,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.925,
        "d": 0.0125,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.95,
        "d": 0.0125,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.9625,
        "d": 0.0125,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.975,
        "d": 0.0125,
        "m": 71,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vet-sitt-op32-41.json",
    "maxPolyphony": 2,
    "chordCount": 1,
    "sourceRepo": "presto.fuzzylogic.co.za/etudes",
    "popularityScore": 83,
    "names": {
      "popular": [
        "西特第三册第一课（换把专修）"
      ],
      "officialZh": "C 大调第 41 号换把练习曲（第三册开篇），作品 32 之 41",
      "officialEn": "100 Etudes for Violin, Op. 32 Book 3, No. 41 in C Major",
      "original": "100 Etüden für Violine, Op. 32 Heft 3, Nr. 41",
      "originalLang": "German",
      "catalogOpus": "Op. 32 No. 41"
    },
    "year": "1890",
    "eraOrStyle": "莱比锡学派换把专修名篇 · Position-Shifting Etude",
    "detailedIntro": "在分别夯实固定把位后，西特《Op. 32》第三册（第 41–60 首）专门聚焦跨把位自由换把。开篇《C 大调第 41 号练习曲》（245 个音符）以清晰的二二拍乐句串联第一、二、三、四、五把位，训练左手如丝绸般顺畅无痕地纵向贯通指板，并以饱满双音和声收束。",
    "detailedIntroEn": "Opening Book 3 of Hans Sitt’s Op. 32—devoted specifically to shifting across positions I through V—Etude No. 41 in C Major (245 notes) links clean Alla breve phrases vertically along the fingerboard, cultivating effortless guide-finger shifts and a resonant double-stop cadence.",
    "practiceTips": [
      "上行换把前先将按弦指轻浮至泛音般的轻触状态，由小臂平稳推送至新把位后再果断落指，绝不可死压滑出难听噪音。",
      "下行退回低把位时，让左手大拇指提前微向琴头方向松动引路，防止手掌卡滞导致换把偏高。",
      "右手在左手大跨度换把的瞬间微放轻一点弓压，待新音落稳即刻恢复饱满歌唱。"
    ],
    "practiceTipsEn": [
      "Release fingertip weight to harmonic-like lightness during the travel phase of every ascending shift, re-pressing cleanly upon arrival.",
      "Let the left thumb lead slightly toward the scroll just before descending shifts back to first position so the hand never lags sharp.",
      "Lighten bow pressure slightly at the exact instant of wide shifts to keep position changes seamless and cultivated."
    ]
  },
  {
    "id": "vet-dont-op37-01",
    "slug": "dont-etude-op-37-no-1-in-e-flat-major",
    "instrument": "violin",
    "titleZh": "顿特预备练习曲第 1 号（降 E 大调长连弓与保留指开篇）Op. 37 No. 1",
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
    "description": "维也纳大师顿特著名的「小顿特」Op. 37 开山第一课（完整 51 小节，582 音符，含 4 处双音），专攻一弓十二音绵长连弓与手指静稳度。",
    "techniqueFocus": [
      "整小节长连弓内跨弦起伏的弓速与弓压高度克制",
      "三个降号（降 E 大调）中左手保留指与无声换指技术",
      "室内乐般温润连贯的声部线条连接"
    ],
    "accentColor": "#6366f1",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.0143,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0321,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0464,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.0643,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.0786,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.0964,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.1143,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.1286,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1464,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.1607,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.1786,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1964,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.2107,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2286,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.2429,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.2607,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.275,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.2929,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3107,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.325,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.3429,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.3571,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.375,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.3929,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.4071,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.425,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.4393,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.4571,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.4714,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4893,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.5071,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.5214,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.5393,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.5536,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.5714,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.5893,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.6036,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.6214,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.6357,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.6536,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.6679,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.6857,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7036,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.7179,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.7357,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.75,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.7679,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.7857,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.8,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.8179,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.8321,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.85,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8643,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.8821,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.9,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.9143,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.9321,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.9464,
        "d": 0.008,
        "m": 58,
        "h": 1
      },
      {
        "s": 0.9643,
        "d": 0.008,
        "m": 67,
        "h": 1
      }
    ],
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
    "detailedIntro": "维也纳音乐学院传奇名师雅各布·顿特（奥尔与弗莱什学派的重要先驱）于 1852 年出版的《Op. 37 二十四首预备练习曲》（俗称“小顿特”）是通往克莱采尔与罗德随想曲的黄金阶梯。开卷《降 E 大调第 1 号》（完整 51 小节，582 个音符）从第一小节起就设在三个降号中，以一弓横贯整小节的绵长连弓锻造极致纯净的保留指与丝滑换弦。",
    "detailedIntroEn": "Published in 1852 by Viennese pedagogue Jakob Dont, the 24 Preparatory Exercises to Kreutzer and Rode, Op. 37 are revered for their compact contrapuntal rigor. Opening immediately in three-flat E-flat major across 51 measures (582 notes), Exercise No. 1 demands whole-bar legato control, disciplined finger retention across strings, and chamber-music poise.",
    "practiceTips": [
      "一弓拉满整小节十二个十六分音符时，前四音必须极度省弓，让弓毛匀速深贴琴弦滑行而非轻浮掠过。",
      "在跨弦分解和弦中把左手手指当作双音提前保留，杜绝抬指过早造成的断音与杂音。",
      "细听降 E 大调向属调降 B 大调与关系 c 小调转折时的导音变化，保持圆润内敛的维也纳音色。"
    ],
    "practiceTipsEn": [
      "Ration the first beat of every whole-bar slur strictly so the bow glides with steady, unhurried density all the way to the barline.",
      "Hold common chord fingers down across adjacent strings just as if playing sustained double stops.",
      "Track subtle chromatic inflections cleanly as the three-flat harmony modulates through B-flat major and C minor."
    ]
  },
  {
    "id": "vet-dont-op37-19",
    "slug": "dont-etude-op-37-no-19-in-d-minor",
    "instrument": "violin",
    "titleZh": "顿特预备练习曲第 19 号（d 小调抒情复调双音）Op. 37 No. 19",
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
    "description": "深沉动人的 d 小调全程复调双音行板（完整 33 小节，511 音符，多达 253 处双音），直通克莱采尔与巴赫双声部慢板。",
    "techniqueFocus": [
      "253 处连续三度、六度与挂留双音的声部无缝衔接",
      "d 小调升 C 导音与降 B 和声色彩中的纯律音程打磨",
      "双音连弓换指时消除声部断裂的指法桥梁意识"
    ],
    "accentColor": "#4f46e5",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.0094,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.0189,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0283,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0377,
        "d": 0.0094,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.0566,
        "d": 0.0094,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.0755,
        "d": 0.0283,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.1132,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.1226,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1321,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1415,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.1509,
        "d": 0.0283,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1887,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1981,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2075,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2217,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.2736,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.283,
        "d": 0.0094,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.2972,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.3208,
        "d": 0.0094,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.3349,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.3491,
        "d": 0.0094,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.3679,
        "d": 0.0094,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.4151,
        "d": 0.0189,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.4528,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.4623,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.4717,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.4811,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4906,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.5,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5142,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.5236,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.5566,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.566,
        "d": 0.0094,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.5802,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.5896,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.5991,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.6226,
        "d": 0.0094,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6368,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.6509,
        "d": 0.0094,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.6698,
        "d": 0.0094,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.717,
        "d": 0.0189,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.7547,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.7642,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.7736,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.7877,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.7972,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.8066,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.816,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.8255,
        "d": 0.008,
        "m": 61,
        "h": 1
      },
      {
        "s": 0.8585,
        "d": 0.0094,
        "m": 61,
        "h": 1
      },
      {
        "s": 0.8726,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.8821,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.8915,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.9009,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.934,
        "d": 0.0094,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9481,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9575,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.967,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9764,
        "d": 0.008,
        "m": 74,
        "h": 1
      }
    ],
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
    "detailedIntro": "「小顿特」后半册的《d 小调第 19 号练习曲》（Andante，完整 33 小节，511 个音符）蕴含高达 253 组双音，几乎每一拍都浸泡在浓郁的二声部和声对位之中。哀婉深邃的 d 小调挂留解决与跨把位双音级进，使其不仅是一首绝佳双音练习曲，更像一首凝练的浪漫派无伴奏挽歌。",
    "detailedIntroEn": "Packed with 253 expressive double stops across 33 measures (511 notes), Jakob Dont’s Op. 37 No. 19 in D Minor reads like a miniature Romantic elegy for solo violin, training unbroken two-voice legato, poignant d-minor suspensions, and pure contrapuntal intonation.",
    "practiceTips": [
      "分别单独拉唱高音声部与低音声部旋律线，记住每个声部的呼吸走向后，再在双弦同奏中维持两条线的独立歌唱。",
      "注意 d 小调中 B♭ 与 C♯ 引发的减七度和弦与增音程双音，提前微调指距确保和声张力准确到位。",
      "双音换弓时保持右腕如画“8”字般柔和缓冲，消除换弓痕迹。"
    ],
    "practiceTipsEn": [
      "Sing and play the soprano and alto lines separately first so both voices retain clear melodic direction when combined.",
      "Pay special care to diminished-seventh and augmented intervals involving B♭ and C♯ in D-minor harmony.",
      "Cushion bow changes with supple wrist compliance so the continuous two-voice texture never breaks."
    ]
  },
  {
    "id": "vet-dont-op37-22",
    "slug": "dont-etude-op-37-no-22-in-c-major",
    "instrument": "violin",
    "titleZh": "顿特预备练习曲第 22 号（C 大调精密二声部双音）Op. 37 No. 22",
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
    "description": "「小顿特」双音密度最高峰（完整 52 小节，731 音符，多达 359 处双音），全方位锤炼交叉换指与二声部对位纯度。",
    "techniqueFocus": [
      "359 处高密度三度、四度、六度双音的敏捷指位交换",
      "斜向与反向声部运动中的双指独立滑移与跨越",
      "C 大调纯净自然音阶与半音离调双音的精准校音"
    ],
    "accentColor": "#4338ca",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.0142,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.0283,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0425,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.066,
        "d": 0.0094,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.0849,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.0991,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.1179,
        "d": 0.008,
        "m": 61,
        "h": 1
      },
      {
        "s": 0.1321,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.1462,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.1651,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.1792,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.1934,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.217,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2311,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.2453,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.2642,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.2783,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2972,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.316,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.3302,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3443,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3585,
        "d": 0.0094,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.3821,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.3962,
        "d": 0.0094,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4198,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.4387,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4528,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.467,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.4953,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5142,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.5283,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5425,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.566,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.5849,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.5991,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6132,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.6321,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.6462,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6604,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6792,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.6934,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.717,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.7311,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.7453,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7642,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.7783,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.7925,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.8113,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.8255,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8396,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8585,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.8726,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.8868,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9057,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.9198,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.934,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.9528,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.967,
        "d": 0.008,
        "m": 61,
        "h": 1
      },
      {
        "s": 0.9811,
        "d": 0.008,
        "m": 64,
        "h": 1
      }
    ],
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
    "detailedIntro": "位于「小顿特」尾声的《C 大调第 22 号练习曲》（完整 52 小节，731 个音符）以高达 359 处双音创下全册复调密度之冠。纯净透明的 C 大调毫不留情地检验每一组三度、六度与四度双音的音准成色，频繁的反向与斜向声部对位使左手四个手指得到极致均衡的立体锻炼。",
    "detailedIntroEn": "Representing the contrapuntal peak of Jakob Dont’s Op. 37 across 52 measures (731 notes, 359 double stops), Exercise No. 22 in C Major puts every third, fourth, and sixth under a transparent C-major magnifying glass while working contrary and oblique two-voice motion.",
    "practiceTips": [
      "当上下两声部做反向双音运动（一指上移而另一指下退）时，手掌重心保持中立稳定，单靠手指指根关节灵巧伸屈完成交换。",
      "随时借助 C 大调周围的 G、D、A、E 空弦共鸣检验音准，决不允许手架在连续双音中逐渐滑偏。",
      "右手稳守双弦中分平面，让每一组十六分音符双音都拉出室内乐重奏般的澄澈音色。"
    ],
    "practiceTipsEn": [
      "During contrary-motion double stops, keep the hand frame centered while fingers extend and contract independently from the base knuckles.",
      "Check C-major resonances continually against sympathetic open strings so pitch never drifts mid-phrase.",
      "Maintain steady, centered two-string bow contact so sixteenth-note double stops speak with quartet-like transparency."
    ]
  },
  {
    "id": "vet-polo-double-stops-01",
    "slug": "polo-double-stop-study-no-1-in-d-major",
    "instrument": "violin",
    "titleZh": "波罗双音练习曲第 1 号（D 大调固定支点与双音启蒙）",
    "titleEn": "Enrico Polo Double-Stop Study No. 1 in D Major (30 Studi a corde doppie)",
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
    "description": "意大利名师恩里科·波罗（托斯卡尼尼连襟、约阿希姆高足）经典专著《双音 30 首》开卷第一课（完整 81 小节，147 处双音）。",
    "techniqueFocus": [
      "持续保留音（Oblique Motion）与邻弦级进旋律组成的双音手架训练",
      "D 大调自然泛音体系下的三度、四度、五度、六度纯律听辨",
      "双弦平稳长弓下各手指独立按抬而不牵动保留指"
    ],
    "accentColor": "#9333ea",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.0377,
        "m": 67,
        "h": 1
      },
      {
        "s": 0,
        "d": 0.0377,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0377,
        "d": 0.0377,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.0377,
        "d": 0.0377,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0755,
        "d": 0.0377,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0755,
        "d": 0.0377,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1132,
        "d": 0.0377,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.1132,
        "d": 0.0377,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1509,
        "d": 0.0377,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.1509,
        "d": 0.0377,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1887,
        "d": 0.0377,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.1887,
        "d": 0.0377,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.2264,
        "d": 0.0377,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.2264,
        "d": 0.0377,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.2642,
        "d": 0.0377,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.2642,
        "d": 0.0377,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3019,
        "d": 0.0377,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.3019,
        "d": 0.0377,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3396,
        "d": 0.0377,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.3396,
        "d": 0.0377,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3774,
        "d": 0.0377,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.3774,
        "d": 0.0377,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.4151,
        "d": 0.0377,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.4151,
        "d": 0.0377,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4528,
        "d": 0.0377,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4528,
        "d": 0.0377,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4906,
        "d": 0.0377,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4906,
        "d": 0.0377,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.5283,
        "d": 0.0377,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5283,
        "d": 0.0377,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.566,
        "d": 0.0377,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.566,
        "d": 0.0377,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.6038,
        "d": 0.0377,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6038,
        "d": 0.0377,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.6415,
        "d": 0.0377,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6415,
        "d": 0.0377,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.6792,
        "d": 0.0377,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6792,
        "d": 0.0377,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.717,
        "d": 0.0377,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.717,
        "d": 0.0377,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.7547,
        "d": 0.0377,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7547,
        "d": 0.0377,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.7925,
        "d": 0.0377,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7925,
        "d": 0.0377,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.8302,
        "d": 0.0377,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8302,
        "d": 0.0377,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.8679,
        "d": 0.0377,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8679,
        "d": 0.0377,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.9057,
        "d": 0.0377,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9057,
        "d": 0.0377,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9434,
        "d": 0.0377,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.9434,
        "d": 0.0377,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9811,
        "d": 0.0189,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9811,
        "d": 0.0189,
        "m": 76,
        "h": 1
      }
    ],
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
    "detailedIntro": "师从约阿希姆、长期执教米兰威尔第音乐学院的意大利小提琴大师恩里科·波罗，于 1922 年由里科尔迪出版的《30 首小提琴双音渐进练习曲》（30 Studi a corde doppie）是二十世纪最具系统性的双音专修宝典。开篇《D 大调第 1 号》（完整 81 小节，308 个音符、147 处双音）从最科学的斜向双音入手：一弦稳持长音锚点，另一弦从容级进，在不造成左手紧张的前提下唤醒敏锐的纯律双音听觉。",
    "detailedIntroEn": "Published by Ricordi in 1922 by Joachim pupil and Milan Conservatory master Enrico Polo, 30 Studi a corde doppie is one of violin pedagogy’s finest dedicated double-stop treatises. Study No. 1 in D Major (81 bars, 308 notes, 147 double stops) builds double-stop security systematically from oblique motion—anchoring one voice steadily while the partner voice steps cleanly through thirds, fourths, fifths, and sixths.",
    "practiceTips": [
      "严格保持长音支点指纹丝不动，把全部注意力放在活动手指轻轻落入纯律协和点的那一刻共鸣。",
      "左手手肘微向右调，确保高弦或低弦上的保留指拥有充足指腹空间，绝不擦碰邻弦。",
      "右手手腕放松端平，用平稳绵长的全弓把两条声部拉得像管风琴双声部一样融合。"
    ],
    "practiceTipsEn": [
      "Keep the anchor finger motionless on its string while placing each moving pitch gently into beatless pure intonation.",
      "Adjust left-elbow rotation subtly so arched fingers clear the neighboring string cleanly throughout held ties.",
      "Draw calm, level full bows across both strings so the two voices blend with organ-like steadiness."
    ]
  },
  {
    "id": "vet-polo-double-stops-25",
    "slug": "polo-double-stop-study-no-25-in-e-minor",
    "instrument": "violin",
    "titleZh": "波罗双音练习曲第 25 号（e 小调如歌复调双音）",
    "titleEn": "Enrico Polo Double-Stop Study No. 25 in E Minor (Andante cantabile)",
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
    "description": "波罗《双音 30 首》高阶抒情杰作（完整 45 小节，720 音符，多达 358 处双音），融合意大利歌剧式歌唱与高密度复调对位。",
    "techniqueFocus": [
      "358 处连续跨把位双音中的歌唱性揉弦与无痕换指",
      "e 小调忧郁半音和声与交叉手指双音（Crossed Double Stops）精准度",
      "高音声部旋律突出于低音伴奏声部之上的右臂配重微控"
    ],
    "accentColor": "#7e22ce",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.0094,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0189,
        "d": 0.0094,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0377,
        "d": 0.0094,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.0566,
        "d": 0.0094,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0755,
        "d": 0.0094,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.0943,
        "d": 0.0094,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.1132,
        "d": 0.0094,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1321,
        "d": 0.0094,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.1509,
        "d": 0.0094,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.1698,
        "d": 0.0094,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.1887,
        "d": 0.0094,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.2075,
        "d": 0.0094,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.2264,
        "d": 0.0094,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.2453,
        "d": 0.0094,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.2642,
        "d": 0.0094,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.283,
        "d": 0.0142,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.3019,
        "d": 0.0189,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3255,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3349,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3443,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3538,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3774,
        "d": 0.0189,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4009,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4104,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4198,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4292,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4528,
        "d": 0.0189,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4764,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4858,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4953,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5094,
        "d": 0.0189,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.5472,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.5566,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.566,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5755,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.5849,
        "d": 0.0189,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.6226,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6321,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.6415,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.6509,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6604,
        "d": 0.0189,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.6981,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.7075,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.717,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.7311,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.7547,
        "d": 0.0189,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7783,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7877,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8019,
        "d": 0.0094,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.8208,
        "d": 0.0094,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8349,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8443,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8585,
        "d": 0.0094,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.8774,
        "d": 0.0094,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8962,
        "d": 0.0094,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9151,
        "d": 0.0094,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.9292,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.9387,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9528,
        "d": 0.0094,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.9717,
        "d": 0.0094,
        "m": 67,
        "h": 1
      }
    ],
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
    "detailedIntro": "位于波罗《双音练习曲 30 首》后半高阶卷的《e 小调第 25 号》（Andante cantabile，完整 45 小节，720 个音符、358 处双音），将严苛的双音交叉换指与浓郁的意大利美声歌唱融为一炉。绵密流动的双声部对位在 e 小调深沉凄美的和声色彩中娓娓道来，极具音乐会无伴奏小品的艺术感染力。",
    "detailedIntroEn": "From the advanced closing tier of Enrico Polo’s 30 Studi a corde doppie, Study No. 25 in E Minor (Andante cantabile, 45 bars, 720 notes, 358 double stops) unites intricate crossed-finger double-stop voice-leading with deeply expressive Italian cantabile phrasing.",
    "practiceTips": [
      "交叉换指（如上弦低指接下弦高指）时提前收缩手掌横向指根间距，使双指交错顺滑而不带出滑音痕迹。",
      "右手在同时拉响两根弦的前提下，将约六成弓重微倾于旋律主声部所在琴弦，使双音层次立体鲜明。",
      "保持柔和持续的手腕揉弦，让 e 小调高音旋律线始终流淌着温暖光泽。"
    ],
    "practiceTipsEn": [
      "Keep base knuckles supple during crossed-finger double-stop substitutions so voices trade positions cleanly without audible smears.",
      "Shade roughly sixty percent of your bow weight toward whichever string carries the primary cantabile melody.",
      "Maintain a warm, continuous vibrato across shifts so E minor’s lyrical pathos never turns dry or mechanical."
    ]
  },
  {
    "id": "vet-dancla-op84-01",
    "slug": "dancla-melodic-etude-op-84-no-1-in-g-major",
    "instrument": "violin",
    "titleZh": "丹克拉旋律练习曲第 1 号（G 大调法派优雅歌唱开篇）Op. 84 No. 1",
    "titleEn": "Charles Dancla Melodic Etude in G Major, Op. 84 No. 1",
    "composer": "夏尔·丹克拉 Charles Dancla",
    "category": "etude",
    "difficulty": 2,
    "difficultyLabel": "2 级",
    "bpm": 100,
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
    "description": "巴黎音乐学院教授丹克拉《36 首旋律练习曲》开篇之作（225 音符，据 IMSLP #585323 公版谱录入），以纯净如歌的法派乐句滋养乐感。",
    "techniqueFocus": [
      "四小节一气的法派歌唱乐句呼吸与柔顺换弓",
      "G 大调第一把位圆润温暖的音质与自然指距",
      "长短音值交替时的弓速平衡控制"
    ],
    "accentColor": "#ec4899",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.0125,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0125,
        "d": 0.0125,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.025,
        "d": 0.0125,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.05,
        "d": 0.0125,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0625,
        "d": 0.0125,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.075,
        "d": 0.0125,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.1,
        "d": 0.0125,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.1125,
        "d": 0.0125,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.125,
        "d": 0.0125,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.15,
        "d": 0.0125,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1625,
        "d": 0.0125,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.175,
        "d": 0.0125,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.2,
        "d": 0.0125,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2125,
        "d": 0.0125,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.225,
        "d": 0.0125,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.25,
        "d": 0.0125,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2625,
        "d": 0.0125,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.275,
        "d": 0.0125,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.3,
        "d": 0.0125,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3125,
        "d": 0.0125,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.325,
        "d": 0.0125,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.35,
        "d": 0.0125,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3625,
        "d": 0.0125,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.375,
        "d": 0.0125,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4,
        "d": 0.0125,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.4125,
        "d": 0.0125,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.425,
        "d": 0.0125,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.45,
        "d": 0.0125,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4625,
        "d": 0.0125,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.475,
        "d": 0.0125,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.5,
        "d": 0.0125,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.5125,
        "d": 0.0125,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.525,
        "d": 0.0125,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.55,
        "d": 0.0125,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.5625,
        "d": 0.0125,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.575,
        "d": 0.0125,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6,
        "d": 0.0125,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6125,
        "d": 0.0125,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.625,
        "d": 0.0125,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.65,
        "d": 0.0125,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.6625,
        "d": 0.0125,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.675,
        "d": 0.0125,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.7,
        "d": 0.0125,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7125,
        "d": 0.0125,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.725,
        "d": 0.0125,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.75,
        "d": 0.0125,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.7625,
        "d": 0.0125,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.775,
        "d": 0.0125,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.8,
        "d": 0.0125,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8125,
        "d": 0.0125,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.825,
        "d": 0.0125,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.85,
        "d": 0.0125,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8625,
        "d": 0.0125,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.875,
        "d": 0.0125,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.9,
        "d": 0.0125,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9125,
        "d": 0.0125,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.925,
        "d": 0.0125,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.95,
        "d": 0.0125,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9625,
        "d": 0.0125,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.975,
        "d": 0.0125,
        "m": 69,
        "h": 1
      }
    ],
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
    "detailedIntro": "巴黎音乐学院名师夏尔·丹克拉（巴约的高足）于 1857 年创作的《36 首旋律而极简易练习曲》（Op. 84）完美体现了法国小提琴学派“一切技术皆服务于歌唱”的信条。开篇《G 大调第 1 号》（225 个音符）彻底摒弃枯燥机械的音阶堆砌，以优雅匀称的旋律起承转合教会初学者用琴弓呼吸与歌唱。",
    "detailedIntroEn": "Composed in 1857 by Paris Conservatoire professor Charles Dancla (pupil of Pierre Baillot), the 36 Études mélodiques et très faciles, Op. 84 embody the French school’s ideal that every technical gesture must sing. Study No. 1 in G Major (225 notes) shapes graceful four-bar cantabile arches and refined bow distribution right in first position.",
    "practiceTips": [
      "拉奏四分音符与二分音符交替的乐句时，主动为长音留足弓长，为短音节制弓段，防止上弓抢音突强。",
      "按指动作柔中带韧，让每一个音从起音到换弓都保持温润透亮的法派音色。",
      "顺着旋律高低起伏做出自然的渐强与收尾渐弱，避免平铺直叙。"
    ],
    "practiceTipsEn": [
      "Proportion bow length thoughtfully between half notes and quarter notes so shorter up-bows never bulge with accidental accents.",
      "Drop left-hand fingers with supple elasticity to produce a singing, bell-clear G-major tone.",
      "Shape natural dynamic rises and gentle phrase tapers following the melodic contour."
    ]
  },
  {
    "id": "vet-dancla-op84-06",
    "slug": "dancla-melodic-etude-op-84-no-6-in-c-major",
    "instrument": "violin",
    "titleZh": "丹克拉旋律练习曲第 6 号（C 大调二二拍轻快律动与双音收束）Op. 84 No. 6",
    "titleEn": "Charles Dancla Melodic Etude in C Major, Op. 84 No. 6",
    "composer": "夏尔·丹克拉 Charles Dancla",
    "category": "etude",
    "difficulty": 3,
    "difficultyLabel": "3 级",
    "bpm": 100,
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
    "description": "明朗俏皮的 C 大调二二拍旋律练习曲（246 音符，含双音终止和弦），训练轻盈步伐感与清晰连分弓转换。",
    "techniqueFocus": [
      "二二拍（Alla breve）以二分音符为单位的轻快流动律动",
      "连弓与轻巧分弓交替时的弓段精准归位",
      "终止句双音和弦的纯净协和发声"
    ],
    "accentColor": "#db2777",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.0125,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0125,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.025,
        "d": 0.0125,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.0437,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.0625,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.075,
        "d": 0.0125,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.0938,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.1125,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.125,
        "d": 0.0125,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.1437,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1625,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.175,
        "d": 0.0125,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1938,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.2125,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.225,
        "d": 0.0125,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.2437,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.25,
        "d": 0.0125,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.2687,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.2875,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3,
        "d": 0.0125,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.3187,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.3375,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.35,
        "d": 0.0125,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.3688,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.3875,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.4,
        "d": 0.0125,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.4188,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4375,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.45,
        "d": 0.0125,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4688,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.4875,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.4938,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5125,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.525,
        "d": 0.0125,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5437,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5625,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.575,
        "d": 0.0125,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5938,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6125,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.625,
        "d": 0.0125,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.65,
        "d": 0.0125,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.675,
        "d": 0.0125,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.7,
        "d": 0.0125,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.7188,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.7375,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.75,
        "d": 0.0125,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.7625,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.775,
        "d": 0.0125,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.7937,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.8125,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.825,
        "d": 0.0125,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8438,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.8625,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.875,
        "d": 0.0125,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8938,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.9125,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.925,
        "d": 0.0125,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9437,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9563,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9688,
        "d": 0.008,
        "m": 77,
        "h": 1
      }
    ],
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
    "detailedIntro": "丹克拉《C 大调第 6 号旋律练习曲》（246 个音符）采用轻盈明快的二二拍写成，旋律如法式古典小步舞与嘉禾舞曲般灵动洒脱，在流畅的单声部级进与跳进末尾点缀饱满的双音终止和弦，培养敏锐的大拍律动感与干净利落的弓段衔接。",
    "detailedIntroEn": "Set in a brisk Alla breve pulse across 246 notes, Charles Dancla’s Melodic Etude No. 6 in C Major dances with classic French elegance, training crisp slur-to-détaché bow recovery and closing on warm double-stop harmonies.",
    "practiceTips": [
      "以每小节两大拍（而非沉重的四小拍）来感受二二拍脉搏，让八分音符走句轻巧向前流动。",
      "两音一连配两音分弓时，分弓只用小幅手腕与前臂动作，保持停留在同一舒适弓段内。",
      "结尾双音先确认两指指距稳固，再用宽和弓速拉出清朗泛音。"
    ],
    "practiceTipsEn": [
      "Feel the Alla breve meter in two buoyant half-note beats per bar so eighth-note figures move with light forward momentum.",
      "Keep detached notes compact inside the same bow zone after two-note slurs rather than traveling across the whole stick.",
      "Set both fingers cleanly before drawing a resonant stroke on the closing double stops."
    ]
  },
  {
    "id": "vet-schradieck-bk1-chords",
    "slug": "schradieck-school-of-violin-technics-chords-in-g",
    "instrument": "violin",
    "titleZh": "施拉迪克《小提琴技术学校》第一册：G 大调双音与四弦和弦专练",
    "titleEn": "Henry Schradieck — School of Violin Technics, Book 1: Chords & Double Stops in G Major",
    "composer": "亨利·施拉迪克 Henry Schradieck",
    "category": "etude",
    "difficulty": 7,
    "difficultyLabel": "7 级",
    "bpm": 100,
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
    "description": "施拉迪克不朽名著《小提琴技术学校》第一册压轴多音和弦专修篇（474 音符，多达 206 处双音、三音与四音和弦）。",
    "techniqueFocus": [
      "206 处密集双音、三音与四音和弦的左手多指瞬时成型能力",
      "四根琴弦之间圆弧过桥的右手平面与弓速精准控制",
      "高密度和弦连续演奏下的虎口零僵硬训练"
    ],
    "accentColor": "#0284c7",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.0125,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.025,
        "d": 0.0125,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.05,
        "d": 0.0125,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.0667,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.0833,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0958,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.1083,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.125,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.1375,
        "d": 0.008,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.15,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.1667,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1792,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1917,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.2083,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.2208,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2333,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.2458,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.275,
        "d": 0.0125,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.3,
        "d": 0.0125,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.325,
        "d": 0.0125,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.35,
        "d": 0.0125,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.375,
        "d": 0.0125,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.4,
        "d": 0.0125,
        "m": 88,
        "h": 1
      },
      {
        "s": 0.4375,
        "d": 0.0125,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.4542,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.4708,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4833,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.4958,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.5125,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.525,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.5375,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5542,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5667,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5792,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.5917,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.6083,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.6208,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.6333,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.65,
        "d": 0.0125,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.675,
        "d": 0.0125,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.7,
        "d": 0.0125,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.725,
        "d": 0.0125,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.75,
        "d": 0.0125,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.7875,
        "d": 0.0125,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.8125,
        "d": 0.0125,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.8375,
        "d": 0.0125,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.8531,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.8625,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.875,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.8844,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.8938,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.9063,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.9156,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.925,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.9375,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.9469,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.9563,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.9688,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9781,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.9875,
        "d": 0.008,
        "m": 67,
        "h": 1
      }
    ],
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
      "officialZh": "G 大调双音与四弦和弦练习（选自《小提琴技术学校》第一册压轴篇）",
      "officialEn": "The School of Violin Technics, Book 1 — Chord & Double-Stop Study in G Major",
      "original": "Die Schule der Violintechnik, Heft 1 (Akkordstudie)",
      "originalLang": "German",
      "catalogOpus": "Book 1, No. 293"
    },
    "year": "1875",
    "eraOrStyle": "纯技术大师级多音和弦教本 · Technical Chord Treatise",
    "detailedIntro": "亨利·施拉迪克于 1875 年出版的《小提琴技术学校》（Die Schule der Violintechnik）百余年来一直是全世界职业小提琴家每日必练的案头秘籍。位于第一册压轴部分的这首《G 大调双音与四弦和弦专练》（474 个音符，囊括 206 处双音及三、四音和弦）系统浓缩了四弦和声组合规律，是锻造钢铁般左手和弦指架与丝滑过桥弓法的纯粹技术结晶。",
    "detailedIntroEn": "Henry Schradieck’s 1875 Die Schule der Violintechnik (The School of Violin Technics) has been a daily workbench for concert violinists for over a century. Drawn from the closing chordal capstone of Book 1 (474 notes, 206 double, triple, and quadruple stops in G Major), this study systematically drills rapid four-finger chordal formations and supple curved-bridge bowing.",
    "practiceTips": [
      "把每一组三音或四音和弦当作一次“左手同步抓握拍照”：四个手指在空中即排好间距，一齐轻巧精准落弦。",
      "右手过桥折奏和弦时保持右肘沿平滑圆弧摆动，依靠弓速而非砸弦蛮力带出四弦立体共鸣。",
      "每完成四小节立即检查左手大拇指是否松弛，严防高密度和弦诱发前臂紧绷。"
    ],
    "practiceTipsEn": [
      "Shape all three or four left-hand fingers in mid-air as a unified chord template before dropping them onto the fingerboard simultaneously.",
      "Sweep the right elbow along a smooth, unbroken arc across the curved bridge, letting horizontal bow speed awaken all four strings.",
      "Audit left-thumb relaxation every four bars so intensive chordal work builds supple strength rather than tension."
    ]
  },
  {
    "id": "vet-baltzar-division-13",
    "slug": "baltzar-divisions-on-john-come-kiss-me-now",
    "instrument": "violin",
    "titleZh": "托马斯·巴尔萨：G 大调无伴奏固定低音减值变奏练习曲（1684《分音小提琴》第 13 首）",
    "titleEn": "Thomas Baltzar — Divisions on \"John Come Kiss Me Now\" (The Division Violin, No. 13)",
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
    "description": "早于巴赫半个世纪的早期巴洛克无伴奏复调奇作（455 音符，25 处双音及三、四音和弦，据 Mutopia 公版谱完整收录）。",
    "techniqueFocus": [
      "早期巴洛克三音、四音无伴奏复调和弦的轻盈弹性折奏",
      "固定低音变奏（Divisions）从四分音符逐级加密至十六分音符的脉搏恒定",
      "跨四弦巴洛克分弓与隐伏二声部对位线条"
    ],
    "accentColor": "#b45309",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.0135,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0304,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.0439,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.0608,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0946,
        "d": 0.0135,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1351,
        "d": 0.0101,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.1486,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1746,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.1993,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.2128,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2162,
        "d": 0.0101,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.2297,
        "d": 0.0101,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.2432,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.2703,
        "d": 0.0135,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2838,
        "d": 0.0135,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3108,
        "d": 0.0135,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3378,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.3649,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.3784,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.3919,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4054,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.4257,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.4426,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.4595,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.473,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.4899,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5034,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5203,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.5338,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5507,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.5676,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.5811,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.598,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.6115,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6284,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6419,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6588,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6723,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6892,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7027,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.7196,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.7331,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.75,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.7635,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.7804,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.7939,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.8108,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8243,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.8412,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8547,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8716,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8851,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8986,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.9122,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.9291,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.9426,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.9595,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.973,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.9865,
        "d": 0.008,
        "m": 76,
        "h": 1
      }
    ],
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
      "officialZh": "G 大调固定低音减值变奏曲（选自普莱福德 1684 年《分音小提琴》第 13 首）",
      "officialEn": "Divisions on \"John Come Kiss Me Now\" from The Division Violin (1684), No. 13",
      "original": "John come kiss me now (The Division-Violin, No. 13)",
      "originalLang": "English",
      "catalogOpus": "The Division Violin (1684), No. 13"
    },
    "year": "ca. 1660 / pub. 1684",
    "eraOrStyle": "早期巴洛克无伴奏炫技变奏研究 · Baroque Division Study",
    "detailedIntro": "吕贝克小提琴奇才托马斯·巴尔萨于十七世纪中叶将令人惊叹的无伴奏多音和弦与高把位炫技带入英国，其代表作被约翰·普莱福德收录于 1684 年伦敦出版的史上首部无伴奏小提琴变奏教本《分音小提琴》（The Division Violin）。这首《G 大调第 13 首变奏研究》（455 个音符，包含 25 处双音及三、四音和弦）在古老的英国民谣和声地基上层层加密音符时值并织入灿烂的四弦复调和弦，直接预示了比贝尔与巴赫的无伴奏复调巅峰。",
    "detailedIntroEn": "Half a century before J.S. Bach’s Sei Solo, Lübeck virtuoso Thomas Baltzar astonished seventeenth-century England with polyphonic solo violin playing preserved in John Playford’s landmark 1684 anthology The Division Violin. No. 13 in G Major (455 notes, 25 double, triple, and quadruple stops) unfolds progressive rhythmic \"divisions\" and resonant four-string chordal counterpoint over a classic Renaissance ground.",
    "practiceTips": [
      "巴洛克四音和弦讲究通透轻盈的共鸣而非浪漫派沉重压弦，起音贴近自然重拍并迅速释放弓速让空弦泛音自由回荡。",
      "从主题简朴音型逐段进入密集十六分音符减值变奏（Divisions）时，底层二分音符大拍脉搏必须稳如磐石。",
      "在单线条大跳中区分低音伴奏音与高音旋律音，用微妙弓重变化勾勒出双声部立体对话。"
    ],
    "practiceTipsEn": [
      "Roll Baroque three- and four-note chords with airy, resonant bow speed rather than heavy Romantic pressure so sympathetic open strings shimmer.",
      "Hold the underlying ground-bass pulse rock-steady as each successive division doubles rhythmic density into brilliant sixteenths.",
      "Differentiate low bass anchor notes from upper melodic filigree in compound-melody leaps using light bow-weight shading."
    ]
  },
  {
    "id": "vet-farinel-ground-05",
    "slug": "farinel-divisions-on-la-folia-ground",
    "instrument": "violin",
    "titleZh": "米歇尔·法里内尔：佛利亚主题无伴奏变奏研究（1684《分音小提琴》第 5 首）",
    "titleEn": "Michel Farinel — Farinel's Ground / La Folia Divisions (The Division Violin, No. 5)",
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
    "description": "早于科雷利《佛利亚》十六年出版的无伴奏佛利亚变奏先声（556 音符，12 处双音，Mutopia 公版完整收录）。",
    "techniqueFocus": [
      "3/4 拍萨拉班德/佛利亚舞曲第二拍附点重音的高贵呼吸控制",
      "逐段变奏中跳跃琶音、级进跑句与双音终止的弓法多样切换",
      "d 小调自然导音（C♯）与降 B 色彩的纯净把位音准"
    ],
    "accentColor": "#9f1239",
    "previewNotes": [
      {
        "s": 0.0082,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.0164,
        "d": 0.0164,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.0492,
        "d": 0.0164,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.082,
        "d": 0.0246,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.1148,
        "d": 0.0164,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.1393,
        "d": 0.0082,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.1639,
        "d": 0.0082,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.1803,
        "d": 0.0246,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2131,
        "d": 0.0492,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2705,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2787,
        "d": 0.0082,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3033,
        "d": 0.0082,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.3197,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3279,
        "d": 0.0082,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.3443,
        "d": 0.0082,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3607,
        "d": 0.0082,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.373,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.3934,
        "d": 0.0082,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.4098,
        "d": 0.0082,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.4221,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.4344,
        "d": 0.0082,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.4508,
        "d": 0.0082,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4713,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.4836,
        "d": 0.0082,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.5,
        "d": 0.0082,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.5164,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.5246,
        "d": 0.0082,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.541,
        "d": 0.0082,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.5656,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.5738,
        "d": 0.0082,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.5902,
        "d": 0.0082,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.6066,
        "d": 0.0082,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.6189,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.6557,
        "d": 0.0082,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.668,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.6803,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.6885,
        "d": 0.0082,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7008,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.7131,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7295,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7377,
        "d": 0.0082,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.75,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.7623,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7705,
        "d": 0.0082,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.7869,
        "d": 0.0082,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.7992,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.8115,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.8197,
        "d": 0.0082,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.832,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.8443,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8607,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.8689,
        "d": 0.0082,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8811,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8934,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.9016,
        "d": 0.0082,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.918,
        "d": 0.0082,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9303,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9426,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9508,
        "d": 0.0082,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.9631,
        "d": 0.008,
        "m": 77,
        "h": 1
      }
    ],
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
      "officialZh": "d 小调法里内尔固定低音（佛利亚无伴奏变奏，1684《分音小提琴》第 5 首）",
      "officialEn": "Farinel's Ground (La Folia Divisions) from The Division Violin (1684), No. 5",
      "original": "Faronell's Ground (The Division-Violin, No. 5)",
      "originalLang": "English",
      "catalogOpus": "The Division Violin (1684), No. 5"
    },
    "year": "1684",
    "eraOrStyle": "巴洛克佛利亚变奏经典 · Baroque La Folia Divisions",
    "detailedIntro": "法国宫廷小提琴家米歇尔·法里内尔创作的《法里内尔固定低音》（收录于 1684 年普莱福德《分音小提琴》第 5 首，比科雷利著名的 Op. 5 No. 12《佛利亚》早出版整整十六年）是史上最早风靡全欧的独奏小提琴佛利亚变奏名曲。全曲 556 个音符在庄重典雅的 3/4 拍 d 小调十六小节和声循环上层层递进，融入灵巧跨弦变奏与 12 处双音和声，是研习巴洛克变奏句法与弓法控制的上乘范本。",
    "detailedIntroEn": "Published in John Playford’s 1684 The Division Violin sixteen years before Corelli’s famous Op. 5 Folia, Michel Farinel’s \"Farinel’s Ground\" (556 notes, 12 double stops) was one of seventeenth-century Europe’s most celebrated solo violin variation sets. Over the noble sixteen-bar D-minor Folia harmonic cycle in 3/4 time, each variation introduces fresh bowing patterns, cross-string divisions, and double-stop cadences.",
    "practiceTips": [
      "把握巴洛克佛利亚（萨拉班德律动）的灵魂：每小节微向第二拍附点音倾斜呼吸重量，第三拍轻盈提起衔接下一小节。",
      "随着每十六小节一轮的变奏音型转换，主动调整弓段位置——抒情主题用柔顺长弓，跳跃十六分音符变奏收至中弓灵巧运弓。",
      "在 d 小调终止式双音处细心校准升 C 导音向主音 D 的明亮解决。"
    ],
    "practiceTipsEn": [
      "Honor the classic 3/4 Folia/Sarabande lilt by leaning expressive bow weight gently toward beat two and lifting lightly through beat three.",
      "Adapt your bow zone deliberately at each sixteen-bar variation boundary—broad strokes for the noble theme, compact middle-bow agility for rapid divisions.",
      "Tune cadential C♯ leading tones brightly into D across the double-stop endings."
    ]
  }
];
