import type { ViolinSongCatalogEntry } from '../../../types/violin';

/**
 * Authentic public-domain Classical Solo Violin & Violin I catalog (111 complete works).
 *
 * External Open-Source Score Repositories:
 * - salu133445/bach-violin-dataset (J. S. Bach: 6 Sonatas & Partitas for Solo Violin, BWV 1001–1006)
 * - MutopiaProject/MutopiaProject (Vivaldi Four Seasons Op. 8 & L'estro armonico Op. 3, Bach Concertos
 *   BWV 1041–1043 & Air BWV 1068, Pachelbel Canon P. 37, Corelli Op. 6/8, Handel HWV 361 & 370,
 *   Mozart K. 525 & K. 379, Beethoven Kreutzer Op. 47, Romances Op. 40 & 50, Violin Concerto Op. 61,
 *   Tchaikovsky Violin Concerto Op. 35, Saint-Saëns Op. 36, Dvořák American Quartet Op. 96)
 * - bel28kent/telemann (G. P. Telemann: 12 Fantasias for Solo Violin without Bass, TWV 40:14–25)
 * - OpenScore/StringQuartets (Mozart K. 387/458/465, Haydn Op. 64/5 & Op. 76/2–4, Beethoven Op. 18/4 &
 *   Op. 59/3, Schubert D. 810, Borodin Quartet No. 2 Notturno, Tchaikovsky Op. 11, Brahms Op. 51/1, Debussy Op. 10)
 * - GCraftsman/pd-score-corpus (Mendelssohn Violin Concerto Op. 64, Brahms Hungarian Dance No. 5,
 *   Tchaikovsky Swan Lake Act II Violin Solo, Corelli Polyphonic Giga, Handel Sarabande HWV 437,
 *   Vivaldi Op. 3/11 Siciliano, Bach/Gounod Ave Maria)
 * - Tsung-Ping/Violin-Fingering-Generation (Elgar Salut d'Amour Op. 12, Mozart Concerto No. 3 K. 216,
 *   Beethoven Spring Sonata Op. 24 & Sonata No. 6 Op. 30 No. 1)
 * - craigsapp/vivaldi-op6 (Vivaldi Violin Concerto in G Minor, Op. 6 No. 1, RV 324)
 * - wikimedia-commons/Antoni-Stewart (Sarasate Introducción y Tarantela, Op. 43)
 * - tedmuller.us/Piano/Meditation (Massenet Méditation from Thaïs — dedicated Violin part)
 * - Lynri-Watts/midi-model-fork (Kreisler Liebesleid, Saint-Saëns Le Cygne / The Swan)
 */
export const VIOLIN_CLASSICAL_CATALOG: ViolinSongCatalogEntry[] = [
  {
    "id": "vcl-bach-bwv1001-1-adagio",
    "slug": "bach-sonata-1-bwv1001-adagio-violin",
    "instrument": "violin",
    "titleZh": "g 小调第一无伴奏小提琴奏鸣曲 BWV 1001：第一乐章 柔板",
    "titleEn": "Sonata No. 1 in G Minor, BWV 1001: I. Adagio",
    "composer": "约翰·塞巴斯蒂安·巴赫 J. S. Bach",
    "category": "classical",
    "difficulty": 9,
    "difficultyLabel": "9 级",
    "bpm": 48,
    "tempoMarking": "Adagio",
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
    "totalBeats": 88,
    "noteCount": 520,
    "description": "巴赫《六首无伴奏小提琴奏鸣曲与组曲》庄严的开篇乐章，以宽广的四音和弦与即兴幻想式三十二分音符花奏奠定全套巨著的复调基石。",
    "techniqueFocus": [
      "四弦柱式和弦低音向高音的自然滚奏与余振保持",
      "自由即兴花奏音群在慢拍骨架内的精确时值切分",
      "g 小调低把位延伸指与增二度（降 B—升 F）纯律音准"
    ],
    "accentColor": "#b45309",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.0263,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.0362,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.0439,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.0526,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.0625,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0855,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.102,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1053,
        "d": 0.0132,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.1283,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1414,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1546,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.1579,
        "d": 0.0263,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1842,
        "d": 0.0132,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.2007,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.2105,
        "d": 0.0132,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.2237,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2434,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2632,
        "d": 0.0132,
        "m": 56,
        "h": 1
      },
      {
        "s": 0.2763,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.2895,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.3158,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.3553,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.3684,
        "d": 0.008,
        "m": 56,
        "h": 1
      },
      {
        "s": 0.3816,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.3947,
        "d": 0.0132,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.4211,
        "d": 0.0263,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.4539,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.4671,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.4737,
        "d": 0.0099,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.489,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.4956,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.5099,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5263,
        "d": 0.0099,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.5461,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.5592,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.5724,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.5888,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.6184,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6294,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.6316,
        "d": 0.0296,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.6711,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.6842,
        "d": 0.0132,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.7061,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.7237,
        "d": 0.0132,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.7368,
        "d": 0.0132,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.7566,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.7763,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.7895,
        "d": 0.0099,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8059,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.8191,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8388,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.8421,
        "d": 0.0263,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8816,
        "d": 0.0132,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.8947,
        "d": 0.0132,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.9046,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.9342,
        "d": 0.0132,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.9474,
        "d": 0.0099,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.9638,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9715,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9847,
        "d": 0.008,
        "m": 66,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-bach-bwv1001-1-adagio.json",
    "maxPolyphony": 4,
    "chordCount": 56,
    "sourceRepo": "salu133445/bach-violin-dataset",
    "popularityScore": 93,
    "year": "1720",
    "eraOrStyle": "巴洛克无伴奏奏鸣曲 · Baroque Solo Sonata",
    "detailedIntro": "完成于 1720 年科滕宫廷手稿的《g 小调第一无伴奏奏鸣曲》BWV 1001 属典型的意大利教堂奏鸣曲（Sonata da chiesa）四乐章结构。开篇《柔板》以震撼人心的 g 小调四弦满弓和弦起笔，在低音弦浑厚和声支点之上展开绵延不绝的宣叙调华彩走句，全谱完整保留 56 处真实双音与三、四音和弦。",
    "detailedIntroEn": "Opening J. S. Bach’s 1720 Köthen autograph of the Six Sonatas and Partitas for Solo Violin, the Adagio of Sonata No. 1 in G Minor (BWV 1001) follows the stately Sonata da chiesa tradition. Towering three- and four-note chords anchor freely spun thirty-second-note arabesques across all four strings, preserving 56 authentic multi-stop harmonies.",
    "practiceTips": [
      "分解四音和弦时采用两弦加两弦的圆润折弓，触弦点靠近指板一侧以获得管风琴般的深沉共鸣，避免生硬砸弦。",
      "将复杂的三十二分音符连线先还原为八分拍点骨架，确保每次和声转换精准落在节拍支点上。",
      "用空弦 G 与 D 反复校对降 E 与升 F 的纯律倾向，使小调属和弦色彩澄澈通透。"
    ],
    "practiceTipsEn": [
      "Roll three- and four-note chords smoothly two strings at a time slightly closer to the fingerboard for organ-like resonance rather than harsh crunch.",
      "Map ornate thirty-second-note runs onto eighth-note subdivisions first so florid melismas never blur the underlying harmonic pulse.",
      "Tune E-flat and F-sharp carefully against open G and D resonance to keep the G-minor dominant harmonies luminous."
    ]
  },
  {
    "id": "vcl-bach-bwv1001-2-fuga",
    "slug": "bach-sonata-1-bwv1001-fuga-violin",
    "instrument": "violin",
    "titleZh": "g 小调第一无伴奏小提琴奏鸣曲 BWV 1001：第二乐章 赋格",
    "titleEn": "Sonata No. 1 in G Minor, BWV 1001: II. Fuga (Allegro)",
    "composer": "约翰·塞巴斯蒂安·巴赫 J. S. Bach",
    "category": "classical",
    "difficulty": 10,
    "difficultyLabel": "10 级",
    "bpm": 84,
    "tempoMarking": "Allegro (Fuga)",
    "timeSignature": {
      "numerator": 2,
      "denominator": 2
    },
    "keySignature": {
      "tonic": "G",
      "mode": "minor",
      "sharps": -2,
      "labelZh": "g 小调 (2♭)",
      "labelEn": "G Minor (2♭)"
    },
    "pickupBeats": 0,
    "totalBeats": 376,
    "noteCount": 1619,
    "description": "小提琴复调文献的里程碑乐章，在一把四弦弓弦乐器上严密织就三至四声部对位赋格、持续低音踏板与 295 处多音和弦。",
    "techniqueFocus": [
      "多声部赋格主题在中声部或低声部进入时的弓压层次分离",
      "连续三音与四音和弦中的主旋律线条留指延续",
      "跨弦分解琶音段落（Bariolage）的均整右臂过弦控制"
    ],
    "accentColor": "#b45309",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.0149,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.0373,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0597,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.0821,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.1045,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.1194,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.1343,
        "d": 0.008,
        "m": 67,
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
        "m": 65,
        "h": 1
      },
      {
        "s": 0.1791,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.194,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.209,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.2239,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2388,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.2612,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2687,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.291,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2985,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.3209,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.3433,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.3507,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.3731,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.3881,
        "d": 0.008,
        "m": 61,
        "h": 1
      },
      {
        "s": 0.403,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.4104,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4328,
        "d": 0.008,
        "m": 58,
        "h": 1
      },
      {
        "s": 0.4478,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.4627,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.4776,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.5,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5075,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.5224,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.5373,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.5597,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5746,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.5896,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.6119,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6194,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6418,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6642,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.6866,
        "d": 0.0299,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7015,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.7164,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7463,
        "d": 0.0299,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7612,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.7836,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.7985,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8134,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8284,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8433,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.8582,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8731,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8881,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.903,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.9179,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.9328,
        "d": 0.008,
        "m": 89,
        "h": 1
      },
      {
        "s": 0.9552,
        "d": 0.0299,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.9627,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.9851,
        "d": 0.0149,
        "m": 62,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-bach-bwv1001-2-fuga.json",
    "maxPolyphony": 4,
    "chordCount": 295,
    "sourceRepo": "salu133445/bach-violin-dataset",
    "popularityScore": 95,
    "year": "1720",
    "eraOrStyle": "巴洛克无伴奏赋格 · Baroque Solo Fugue",
    "detailedIntro": "《g 小调第一奏鸣曲》第二乐章《赋格》以紧凑短促的同音反复八分音符主题在中声部率先呈示，随后在上下声部层层应答，巴赫本人后来甚至将其改编为管风琴与琉特琴版本。全曲包含 295 处双音及三、四音和弦，要求独奏家在密集和弦滚奏中始终清晰勾勒出赋格主题的独立走向。",
    "detailedIntroEn": "Built on a terse, repeated-note eighth-note subject that Bach himself later transcribed for organ and lute, the Fuga of Sonata No. 1 in G Minor weaves three- and four-voice counterpoint on a single violin. Spanning 295 double-, triple-, and quadruple-stop events, it demands crystal-clear voice projection wherever the fugal subject enters.",
    "practiceTips": [
      "单独抽练每一次赋格主题进入的声部线条，再加入其余和弦音，切勿让伴奏和弦掩盖主题所在的琴弦。",
      "和弦折弓时将弓速留给主题所在的顶音或中声部，非主题弦触完即放以减轻左手持续按弦负担。",
      "中段长篇幅跨弦琶音保持右手腕柔顺画圆，利用空弦余振衔接把位转换。"
    ],
    "practiceTipsEn": [
      "Isolate and sing every fugue subject entry on its own string before adding accompanying chord tones so the contrapuntal thread always projects.",
      "Release non-melodic chord strings promptly after rolling so bow speed and left-hand finger weight sustain the active fugal voice.",
      "Keep a supple circular wrist motion through the central bariolage episodes, using open-string resonance to bridge position shifts."
    ]
  },
  {
    "id": "vcl-bach-bwv1001-3-siciliana",
    "slug": "bach-sonata-1-bwv1001-siciliana-violin",
    "instrument": "violin",
    "titleZh": "g 小调第一无伴奏小提琴奏鸣曲 BWV 1001：第三乐章 西西里舞曲",
    "titleEn": "Sonata No. 1 in G Minor, BWV 1001: III. Siciliana",
    "composer": "约翰·塞巴斯蒂安·巴赫 J. S. Bach",
    "category": "classical",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 52,
    "tempoMarking": "Siciliana",
    "timeSignature": {
      "numerator": 12,
      "denominator": 8
    },
    "keySignature": {
      "tonic": "G",
      "mode": "minor",
      "sharps": -2,
      "labelZh": "g 小调 (2♭)",
      "labelEn": "G Minor (2♭)"
    },
    "pickupBeats": 0,
    "totalBeats": 115,
    "noteCount": 508,
    "description": "转向温暖关系大调降 B 大调的 12/8 拍西西里牧歌，在摇曳的附点韵律中以 108 处双音与三音和弦交织出温柔的二重唱对话。",
    "techniqueFocus": [
      "12/8 拍附点牧歌律动的松弛弓速分配",
      "降 B 大调双音三度与六度平行声部的甜美音准",
      "高音歌唱线条与低音行走低音（Walking Bass）的音色对比"
    ],
    "accentColor": "#d97706",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.0119,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0238,
        "d": 0.0119,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.0476,
        "d": 0.0119,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.0714,
        "d": 0.0119,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0833,
        "d": 0.0119,
        "m": 58,
        "h": 1
      },
      {
        "s": 0.1071,
        "d": 0.0179,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.119,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.131,
        "d": 0.0119,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1548,
        "d": 0.0119,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.1786,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.1905,
        "d": 0.0119,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.2143,
        "d": 0.0119,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.2262,
        "d": 0.0119,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.25,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.2619,
        "d": 0.0119,
        "m": 58,
        "h": 1
      },
      {
        "s": 0.2798,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.2946,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.3095,
        "d": 0.0119,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.3214,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.3333,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.3571,
        "d": 0.0119,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.3631,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.381,
        "d": 0.0179,
        "m": 58,
        "h": 1
      },
      {
        "s": 0.3988,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.4226,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.4405,
        "d": 0.0119,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.4524,
        "d": 0.0119,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.4702,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.494,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.5119,
        "d": 0.0119,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.5238,
        "d": 0.0119,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.5357,
        "d": 0.0119,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.5595,
        "d": 0.0119,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.5833,
        "d": 0.0119,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.6071,
        "d": 0.0119,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.619,
        "d": 0.0119,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.6429,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.6548,
        "d": 0.0119,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.6786,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.6905,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.7054,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.7143,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.7232,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.7321,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.75,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.7798,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.7976,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8095,
        "d": 0.0119,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.8274,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.8512,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.869,
        "d": 0.0119,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.881,
        "d": 0.0119,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.8988,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9107,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9286,
        "d": 0.0119,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.9405,
        "d": 0.0119,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.9524,
        "d": 0.008,
        "m": 58,
        "h": 1
      },
      {
        "s": 0.9613,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.9702,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.9792,
        "d": 0.008,
        "m": 72,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-bach-bwv1001-3-siciliana.json",
    "maxPolyphony": 4,
    "chordCount": 108,
    "sourceRepo": "salu133445/bach-violin-dataset",
    "popularityScore": 88,
    "year": "1720",
    "eraOrStyle": "巴洛克田园复调慢乐章 · Baroque Pastoral Polyphony",
    "detailedIntro": "紧随严峻的 g 小调赋格之后，第三乐章《西西里舞曲》转入明朗温润的降 B 大调。巴赫以 12/8 拍特有的田园摇摆节奏，让高声部柔美歌唱与低声部拨奏般轻盈的对位低音彼此唱和，全曲保留 108 处真实双音与多音和弦，宛如一把小提琴同时演绎长笛与大提琴的室内乐重奏。",
    "detailedIntroEn": "Emerging in warm B-flat major after the stern G-minor Fugue, the 12/8 Siciliana of BWV 1001 unfolds with gentle pastoral lilt. Across 108 authentic double- and triple-stop harmonies, Bach pairs a singing upper cantilena with a walking bass line on the lower strings like an intimate chamber duet.",
    "practiceTips": [
      "把握 12/8 拍每三大拍的呼吸摇摆感，附点后的十六分音符轻巧带过，切忌拉成僵硬的机械切分。",
      "演奏双音旋律时保持左手手指立起不压塌邻弦，使上声部连贯如歌、下声部轻盈托底。",
      "注意降 B 大调中第一把位低 1 指（降 B、降 E）的后退幅度，避免音高偏高破坏大三度甜美融合度。"
    ],
    "practiceTipsEn": [
      "Feel the 12/8 meter in four gentle compound beats per bar, lightening the sixteenth note after each dotted eighth for a buoyant pastoral sway.",
      "Keep left-hand fingers well arched in double stops so the upper cantabile line sings freely over a lightly articulated bass.",
      "Reach back cleanly for low first-finger B-flat and E-flat to keep major thirds and sixths warm and Beat-free."
    ]
  },
  {
    "id": "vcl-bach-bwv1001-4-presto",
    "slug": "bach-sonata-1-bwv1001-presto-violin",
    "instrument": "violin",
    "titleZh": "g 小调第一无伴奏小提琴奏鸣曲 BWV 1001：第四乐章 急板",
    "titleEn": "Sonata No. 1 in G Minor, BWV 1001: IV. Presto",
    "composer": "约翰·塞巴斯蒂安·巴赫 J. S. Bach",
    "category": "classical",
    "difficulty": 9,
    "difficultyLabel": "9 级",
    "bpm": 138,
    "tempoMarking": "Presto",
    "timeSignature": {
      "numerator": 3,
      "denominator": 8
    },
    "keySignature": {
      "tonic": "G",
      "mode": "minor",
      "sharps": -2,
      "labelZh": "g 小调 (2♭)",
      "labelEn": "G Minor (2♭)"
    },
    "pickupBeats": 0,
    "totalBeats": 204,
    "noteCount": 811,
    "description": "疾风骤雨般的 3/8 拍无穷动急板终曲，1,452 个十六分音符在单线条起伏中暗藏精妙的隐伏复调与长跨度模进张力。",
    "techniqueFocus": [
      "3/8 拍高速十六分音符中分弓与连弓混合弓法的清晰咬字",
      "大跨度跳弦隐伏低音支点的轻微重音勾勒",
      "长时间快速跑动中的左右手同步与左拇指零紧张放松"
    ],
    "accentColor": "#b45309",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.0159,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0318,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.0477,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0659,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0818,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.0977,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.1136,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.1318,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1477,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.1636,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.1818,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1977,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.2136,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.2295,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.2477,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.2636,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2795,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.2977,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.3136,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.3295,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.3455,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.3636,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.3795,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.3955,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4136,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.4295,
        "d": 0.008,
        "m": 58,
        "h": 1
      },
      {
        "s": 0.4455,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.4614,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4795,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4955,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.5114,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.5295,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.5455,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.5614,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5773,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.5955,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.6114,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.6273,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.6455,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.6614,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.6773,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.6932,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.7114,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7227,
        "d": 0.0136,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.75,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7682,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.7841,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8159,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8341,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.85,
        "d": 0.008,
        "m": 58,
        "h": 1
      },
      {
        "s": 0.8659,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.8841,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.9,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.9159,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.9318,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.95,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9659,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.9818,
        "d": 0.008,
        "m": 58,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-bach-bwv1001-4-presto.json",
    "maxPolyphony": 4,
    "chordCount": 4,
    "sourceRepo": "salu133445/bach-violin-dataset",
    "popularityScore": 93,
    "year": "1720",
    "eraOrStyle": "巴洛克无伴奏终曲 · Baroque Moto Perpetuo Finale",
    "detailedIntro": "作为 BWV 1001 的压轴乐章，这首 3/8 拍《急板》由 1,452 个一气呵成的十六分音符构成二部曲式无穷动。巴赫利用高低音区的急速跳跃与巴洛克不对称连弓（连二、连三与分弓交错），在单声部音流中折射出澎湃的和声推进与回声强弱对比。",
    "detailedIntroEn": "Closing Sonata No. 1 in G Minor in a whirlwind 3/8 moto perpetuo of 1,452 sixteenth notes, the Presto hides multi-voice harmonic motion inside single-line compound melody. Asymmetric Baroque slurs cross the 3/8 bar pulse, generating thrilling rhythmic cross-accents and terraced echo contrasts.",
    "practiceTips": [
      "用中弓偏上半寸的紧凑弓段练习，只靠小臂与手腕自然摆动驱动，避免用过大弓幅拖慢急板速度。",
      "仔细区分原谱中“两音一连”与“三音一连”的弓法重音错位，展现巴洛克舞曲般灵动的跨拍律动。",
      "遇到重复乐句时设计鲜明的强（f）与回声弱（p）阶梯力度对比，赋予无穷动立体的建筑层次。"
    ],
    "practiceTipsEn": [
      "Keep bow strokes compact just above the middle of the stick, driven by relaxed forearm motion rather than wide upper-arm swings.",
      "Honor the contrasting two-note and three-note slur groupings to bring out Bach’s sparkling hemiola cross-rhythms inside 3/8 meter.",
      "Shape sequential repeats with terraced Baroque forte and piano echo shading to give architectural relief to the perpetual motion."
    ]
  },
  {
    "id": "vcl-bach-bwv1002-1-allemanda",
    "slug": "bach-partita-1-bwv1002-allemanda-violin",
    "instrument": "violin",
    "titleZh": "b 小调第一无伴奏小提琴组曲 BWV 1002：第一乐章 阿勒曼德舞曲",
    "titleEn": "Partita No. 1 in B Minor, BWV 1002: I. Allemanda",
    "composer": "约翰·塞巴斯蒂安·巴赫 J. S. Bach",
    "category": "classical",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 56,
    "tempoMarking": "Allemanda",
    "timeSignature": {
      "numerator": 4,
      "denominator": 4
    },
    "keySignature": {
      "tonic": "B",
      "mode": "minor",
      "sharps": 2,
      "labelZh": "b 小调 (2♯)",
      "labelEn": "B Minor (2♯)"
    },
    "pickupBeats": 0.25,
    "totalBeats": 103.75,
    "noteCount": 536,
    "description": "高贵凝重的法国序曲式阿勒曼德舞曲，以锐利的附点节奏、三连音走句与 41 处深沉和弦开启 b 小调组曲。",
    "techniqueFocus": [
      "法国风附点节奏的果断运弓与清晰留白",
      "b 小调三音和弦向单声部附点乐句的无缝衔接",
      "附点十六分音符与三十二分音符切分的节拍稳定性"
    ],
    "accentColor": "#92400e",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.0056,
        "d": 0.0167,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0278,
        "d": 0.0167,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.05,
        "d": 0.0167,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.0694,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.0917,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.0944,
        "d": 0.0167,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.125,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1389,
        "d": 0.0083,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.1611,
        "d": 0.0083,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.1833,
        "d": 0.0083,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2028,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.2167,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.2278,
        "d": 0.0167,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2583,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2722,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.2806,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2944,
        "d": 0.0083,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.3056,
        "d": 0.0083,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.3167,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.3259,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3472,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.3639,
        "d": 0.0083,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.3833,
        "d": 0.0083,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.4037,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.4222,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.4361,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.4583,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4806,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5028,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.525,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.5333,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.5583,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.5722,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.5833,
        "d": 0.0083,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.5926,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.6056,
        "d": 0.0111,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.6222,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6444,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.6574,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.6722,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.687,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.7056,
        "d": 0.0083,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.7241,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.7389,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7583,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.7611,
        "d": 0.0167,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.7917,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.8028,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.8056,
        "d": 0.0083,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.825,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.8472,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8694,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.8796,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.8944,
        "d": 0.0083,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.9167,
        "d": 0.0083,
        "m": 61,
        "h": 1
      },
      {
        "s": 0.9389,
        "d": 0.0111,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.9481,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.9583,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9778,
        "d": 0.008,
        "m": 78,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-bach-bwv1002-1-allemanda.json",
    "maxPolyphony": 4,
    "chordCount": 41,
    "sourceRepo": "salu133445/bach-violin-dataset",
    "popularityScore": 87,
    "year": "1720",
    "eraOrStyle": "巴洛克无伴奏舞曲组曲 · Baroque Solo Partita",
    "detailedIntro": "巴赫《b 小调第一组曲》BWV 1002 采用独特的“四首舞曲各配一首变奏（Double）”结构。开篇《阿勒曼德舞曲》融汇法国宫廷序曲的威严附点织体与德国复调和声，全曲保留 41 处饱满双音与多音和弦，在深邃的 b 小调音色中展现出雕塑般的线条张力。",
    "detailedIntroEn": "Structured around four Baroque dances paired with virtuoso Doubles, Bach’s Partita No. 1 in B Minor (BWV 1002) opens with a noble Allemanda steeped in French-overture dotted gestures. Its 41 multi-stop chords and incisive dotted figures demand poised rhythmic dignity across all four strings.",
    "practiceTips": [
      "附点音符后的短促三十二分音符应轻巧敏锐，在附点长音尾端略微松弓呼吸，塑造纯正的巴洛克发音。",
      "b 小调中注意升 A 导音与主音 B 的紧凑小二度倾向，保持第 1 至第 3 把位换把干净无滑音。",
      "多音和弦折弓后立即稳住弓速，使和弦顶音自然融入随后的附点旋律走向。"
    ],
    "practiceTipsEn": [
      "Release bow pressure slightly at the end of dotted notes so the ensuing thirty-second notes speak crisply in authentic French-overture style.",
      "Place leading-tone A-sharp close to tonic B and execute shifts between first and third positions cleanly without romantic slides.",
      "Stabilize bow speed immediately after rolling chords so the top note connects seamlessly into the continuing dotted phrase."
    ]
  },
  {
    "id": "vcl-bach-bwv1002-3-corrente",
    "slug": "bach-partita-1-bwv1002-corrente-violin",
    "instrument": "violin",
    "titleZh": "b 小调第一无伴奏小提琴组曲 BWV 1002：第三乐章 库朗特舞曲",
    "titleEn": "Partita No. 1 in B Minor, BWV 1002: III. Corrente",
    "composer": "约翰·塞巴斯蒂安·巴赫 J. S. Bach",
    "category": "classical",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 126,
    "tempoMarking": "Corrente",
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
    "pickupBeats": 0.5,
    "totalBeats": 239.5,
    "noteCount": 476,
    "description": "轻捷跳跃的 3/4 拍意大利式库朗特舞曲，全曲由跨弦大跳八分音符织成灵动立体声场。",
    "techniqueFocus": [
      "大跨度隔弦跳奏时的右臂肘部平面敏捷切换",
      "巴洛克轻快断分弓（Spiccato / Détaché）的颗粒度统一",
      "单旋律大跳音程中隐伏高低声部的听觉连贯"
    ],
    "accentColor": "#92400e",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0149,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.0297,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0495,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.0644,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.0792,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.099,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1139,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.1287,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.1485,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.1634,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.1832,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.198,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.2129,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.2327,
        "d": 0.008,
        "m": 61,
        "h": 1
      },
      {
        "s": 0.2475,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2525,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2723,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.2871,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.302,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.3218,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.3366,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3564,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3713,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.3861,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.4059,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4208,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.4356,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4554,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4703,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.4901,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.505,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.5198,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.5396,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.5545,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.5693,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5891,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.604,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.6188,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.6386,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6535,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6733,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.6881,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.703,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.7228,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.7376,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.7525,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.7723,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7871,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.802,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8218,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8366,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8564,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8713,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8861,
        "d": 0.008,
        "m": 61,
        "h": 1
      },
      {
        "s": 0.9059,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.9208,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9356,
        "d": 0.0149,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.9653,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.9802,
        "d": 0.008,
        "m": 62,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-bach-bwv1002-3-corrente.json",
    "maxPolyphony": 3,
    "chordCount": 1,
    "sourceRepo": "salu133445/bach-violin-dataset",
    "popularityScore": 86,
    "year": "1720",
    "eraOrStyle": "巴洛克意大利库朗特舞曲 · Italian Baroque Corrente",
    "detailedIntro": "不同于节奏错综的法国库朗特，BWV 1002 的《库朗特舞曲》采用热情明快的意大利 3/4 拍连续八分音符体裁。旋律在 G 弦浑厚低音与 E 弦清亮高音之间频繁大跳，依靠精妙的指法留指在听觉中勾勒出高低两个声部此起彼伏的轻盈追逐。",
    "detailedIntroEn": "Cast as a brisk 3/4 Italian Corrente, the third movement of BWV 1002 propels continuous eighth-note leaps across wide intervals between the G and E strings. Strategic finger retention lets the listener hear two independent registral voices conversing inside a single buoyant dance line.",
    "practiceTips": [
      "遇到跨越中间弦的大跳音程时，左手低音手指尽量留指直至高音奏响，避免过早抬指造成声音断层。",
      "用中弓偏弓根具有弹性的部位演奏轻巧分弓，靠大臂平稳预判目标琴弦平面，切忌手腕上下乱甩。",
      "按每小节一大拍（One-in-a-bar）来组织四小节或八小节长乐句，凸显舞曲向前的旋转动能。"
    ],
    "practiceTipsEn": [
      "Keep lower-string fingers planted briefly during wide string skips so resonance bridges the registral gap smoothly.",
      "Use a buoyant brush stroke slightly below the middle of the bow, anticipating string-skip angles quietly from the upper arm.",
      "Phrase in one flowing impulse per 3/4 measure so eight-bar dance periods spin forward effortlessly."
    ]
  },
  {
    "id": "vcl-bach-bwv1002-5-sarabande",
    "slug": "bach-partita-1-bwv1002-sarabande-violin",
    "instrument": "violin",
    "titleZh": "b 小调第一无伴奏小提琴组曲 BWV 1002：第五乐章 萨拉班德舞曲",
    "titleEn": "Partita No. 1 in B Minor, BWV 1002: V. Sarabande",
    "composer": "约翰·塞巴斯蒂安·巴赫 J. S. Bach",
    "category": "classical",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 54,
    "tempoMarking": "Sarabande",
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
    "pickupBeats": 0,
    "totalBeats": 99,
    "noteCount": 268,
    "description": "高贵深沉的 3/4 拍复调萨拉班德舞曲，几乎每拍均由双音或三、四音和弦托起（全曲共 66 处和弦），尽显庄重圣咏般的内省之美。",
    "techniqueFocus": [
      "萨拉班德舞曲第二拍和声重音的温润弓速倾斜",
      "密集双音与三音和弦连续连接时的无杂音换指",
      "四弦共鸣平衡与慢速运弓的绵密音质控制"
    ],
    "accentColor": "#92400e",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.0116,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.0116,
        "d": 0.0116,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.0349,
        "d": 0.0116,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.0581,
        "d": 0.0116,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.0698,
        "d": 0.0233,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.0698,
        "d": 0.0233,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.093,
        "d": 0.0233,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.093,
        "d": 0.0233,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.1163,
        "d": 0.0233,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1395,
        "d": 0.0349,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.1395,
        "d": 0.0349,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.1744,
        "d": 0.0116,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.1977,
        "d": 0.0116,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2093,
        "d": 0.0116,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.2326,
        "d": 0.0116,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.2558,
        "d": 0.0233,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.2674,
        "d": 0.0116,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.2791,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.2907,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.3023,
        "d": 0.0233,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.314,
        "d": 0.0116,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.3256,
        "d": 0.0233,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3488,
        "d": 0.0233,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.3488,
        "d": 0.0116,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.3721,
        "d": 0.0233,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.3721,
        "d": 0.0233,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3837,
        "d": 0.0116,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3953,
        "d": 0.0233,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.3953,
        "d": 0.0116,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4186,
        "d": 0.0349,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.4651,
        "d": 0.0116,
        "m": 61,
        "h": 1
      },
      {
        "s": 0.4884,
        "d": 0.0233,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.4884,
        "d": 0.0233,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.5116,
        "d": 0.0116,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5349,
        "d": 0.0233,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.5465,
        "d": 0.0116,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5581,
        "d": 0.0349,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.593,
        "d": 0.0116,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6047,
        "d": 0.0233,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6279,
        "d": 0.0233,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.6279,
        "d": 0.0233,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.6512,
        "d": 0.0233,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.6744,
        "d": 0.0233,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.6744,
        "d": 0.0233,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6977,
        "d": 0.0349,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.7326,
        "d": 0.0116,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.7442,
        "d": 0.0233,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.7674,
        "d": 0.0233,
        "m": 61,
        "h": 1
      },
      {
        "s": 0.7674,
        "d": 0.0116,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7849,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8023,
        "d": 0.0116,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8256,
        "d": 0.0116,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.8372,
        "d": 0.0465,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.8837,
        "d": 0.0233,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.8837,
        "d": 0.0233,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.907,
        "d": 0.0233,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.907,
        "d": 0.0233,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9302,
        "d": 0.0116,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9535,
        "d": 0.0233,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.9651,
        "d": 0.0116,
        "m": 71,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-bach-bwv1002-5-sarabande.json",
    "maxPolyphony": 4,
    "chordCount": 66,
    "sourceRepo": "salu133445/bach-violin-dataset",
    "popularityScore": 90,
    "year": "1720",
    "eraOrStyle": "巴洛克复调萨拉班德 · Baroque Polyphonic Sarabande",
    "detailedIntro": "BWV 1002 的《萨拉班德舞曲》是巴赫无伴奏作品中和声密度极高的抒情精品：短短三十二小节内密集排布了 66 处双音、三音与四音和弦。在 3/4 拍特有的第二拍停顿重音韵律中，层层叠叠的声部如同古教堂合唱般沉静铺展，要求极致的纯律双音控制与柔和绵长的弓毛贴弦感。",
    "detailedIntroEn": "Packing 66 rich double-, triple-, and quadruple-stop harmonies into thirty-two compact bars, the Sarabande of Partita No. 1 in B Minor radiates chorale-like warmth. Its characteristic Baroque emphasis on beat two invites unhurried chordal rolling and singing polyphonic sustain.",
    "practiceTips": [
      "3/4 拍第二拍的附点和弦是萨拉班德的灵魂支点，用略宽的暖弓速推开共鸣，第三拍轻盈收束引向下一小节。",
      "连续双音连接时先找出两和弦之间的共同保留指或同弦滑导指，严防全部手指同时悬空导致断音。",
      "折奏三音和弦时切勿猛压中弦，保持弓毛平贴两弦自然过渡，让和声如天鹅绒般柔和。"
    ],
    "practiceTipsEn": [
      "Lean into the characteristic beat-two harmonic weight of the Sarabande with warm bow speed, tapering gently across beat three.",
      "Identify common anchor fingers or guide fingers between consecutive double stops so harmonies connect legato without gaps.",
      "Roll three-note chords with supple hair contact rather than downward crunch so middle voices glow warmly."
    ]
  },
  {
    "id": "vcl-bach-bwv1002-7-borea",
    "slug": "bach-partita-1-bwv1002-tempo-di-borea-violin",
    "instrument": "violin",
    "titleZh": "b 小调第一无伴奏小提琴组曲 BWV 1002：第七乐章 勃列舞曲风格",
    "titleEn": "Partita No. 1 in B Minor, BWV 1002: VII. Tempo di Borea",
    "composer": "约翰·塞巴斯蒂安·巴赫 J. S. Bach",
    "category": "classical",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 112,
    "tempoMarking": "Tempo di Borea",
    "timeSignature": {
      "numerator": 2,
      "denominator": 2
    },
    "keySignature": {
      "tonic": "B",
      "mode": "minor",
      "sharps": 2,
      "labelZh": "b 小调 (2♯)",
      "labelEn": "B Minor (2♯)"
    },
    "pickupBeats": 1,
    "totalBeats": 272,
    "noteCount": 533,
    "description": "矫健明快的二拍子勃列舞曲，以充满弹性的弱起拍与 97 处清脆双音、三音和弦奏出铿锵有力的巴洛克舞步。",
    "techniqueFocus": [
      "弱起四分音符上弓起奏向强拍和弦下弓的干脆衔接",
      "快速二拍子中 97 处双音与三音和弦的敏捷左手手型预备",
      "二声部卡农模仿乐句的清晰声部对话"
    ],
    "accentColor": "#92400e",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.0111,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0111,
        "d": 0.0111,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0222,
        "d": 0.0111,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0444,
        "d": 0.0111,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0556,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.0778,
        "d": 0.0111,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.0889,
        "d": 0.0111,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.1,
        "d": 0.0111,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1222,
        "d": 0.0111,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.1333,
        "d": 0.0111,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.1444,
        "d": 0.0111,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.1667,
        "d": 0.0111,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.1889,
        "d": 0.0111,
        "m": 61,
        "h": 1
      },
      {
        "s": 0.2056,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.2222,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2333,
        "d": 0.0111,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.2833,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.3,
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
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3556,
        "d": 0.0111,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.3667,
        "d": 0.0333,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.4,
        "d": 0.0111,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4111,
        "d": 0.0111,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.4222,
        "d": 0.0111,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.4333,
        "d": 0.0111,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.4556,
        "d": 0.0111,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4667,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4889,
        "d": 0.0111,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.4889,
        "d": 0.0111,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.5,
        "d": 0.0111,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.5222,
        "d": 0.0111,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.5333,
        "d": 0.0111,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.5444,
        "d": 0.0111,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.5556,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.5667,
        "d": 0.0111,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.5778,
        "d": 0.0111,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.5889,
        "d": 0.0111,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6,
        "d": 0.0111,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.6222,
        "d": 0.0111,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6389,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.6444,
        "d": 0.0111,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6667,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6722,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6889,
        "d": 0.0111,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.7,
        "d": 0.0222,
        "m": 71,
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
        "d": 0.0111,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.7556,
        "d": 0.0111,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7667,
        "d": 0.0111,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.7889,
        "d": 0.0111,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.8111,
        "d": 0.0222,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8278,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8556,
        "d": 0.0111,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.8778,
        "d": 0.0111,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.9,
        "d": 0.0111,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.9111,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.9333,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.9556,
        "d": 0.0111,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9667,
        "d": 0.0111,
        "m": 76,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-bach-bwv1002-7-borea.json",
    "maxPolyphony": 4,
    "chordCount": 97,
    "sourceRepo": "salu133445/bach-violin-dataset",
    "popularityScore": 89,
    "year": "1720",
    "eraOrStyle": "巴洛克二拍子双音舞曲 · Baroque Polyphonic Bourrée",
    "detailedIntro": "《勃列舞曲风格》（Tempo di Borea）以生机勃勃的二拍子（2/2 拍 Alla breve）将 BWV 1002 推向挺拔利落的高潮。乐曲以典型的弱起节拍驱动，97 处双音与多音和弦穿插于矫健的八分音符对位跑动之中，既有民间勃列舞曲的爽朗步态，又兼具严整的二声部复调骨架。",
    "detailedIntroEn": "Driven by crisp upbeat launches in cut time (Alla breve), the Tempo di Borea of BWV 1002 blends rustic Bourrée vitality with taut two-voice counterpoint. Across 97 double- and triple-stop chords, snappy rhythmic articulation pairs with athletic left-hand chordal shifts.",
    "practiceTips": [
      "按二二拍（每小节两大拍）感受舞曲律动，弱起上弓轻盈富有弹性，把重量自然落向第一强拍和弦。",
      "快速双音段落要求两个手指在弓子换向之前瞬间同时按实琴弦，避免先后落指造成杂音。",
      "在反复段中对比干脆的短分弓与歌唱性的次中声部连线，保持节拍器般的稳定推进力。"
    ],
    "practiceTipsEn": [
      "Feel the movement in two buoyant half-note pulses per measure, lifting the upbeat up-bow cleanly into downbeat chord accents.",
      "Prepare both left-hand fingers simultaneously ahead of each double-stop bow stroke to keep fast chordal passages crisp.",
      "Contrast brisk détaché dance figures with singing inner-voice suspensions while holding a rock-steady cut-time pulse."
    ]
  },
  {
    "id": "vcl-bach-bwv1003-1-grave",
    "slug": "bach-sonata-2-bwv1003-grave-violin",
    "instrument": "violin",
    "titleZh": "a 小调第二无伴奏小提琴奏鸣曲 BWV 1003：第一乐章 庄板",
    "titleEn": "Sonata No. 2 in A Minor, BWV 1003: I. Grave",
    "composer": "约翰·塞巴斯蒂安·巴赫 J. S. Bach",
    "category": "classical",
    "difficulty": 9,
    "difficultyLabel": "9 级",
    "bpm": 44,
    "tempoMarking": "Grave",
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
    "totalBeats": 92,
    "noteCount": 543,
    "description": "深邃内敛的 a 小调庄板序奏，在 53 处醇厚和弦的支撑下铺展出充满装饰音叹息与半音和声张力的冥想旋律。",
    "techniqueFocus": [
      "极慢庄板中长弓匀速控制与和弦滚奏的宽广气息",
      "三十二分音符与六十四分音符密集装饰走句的从容分拍",
      "a 小调向属调半终止时的减七和弦纯律音准"
    ],
    "accentColor": "#7c2d12",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.0143,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0143,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.0286,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.0429,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.0571,
        "d": 0.0214,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.0857,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.1143,
        "d": 0.0179,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.1357,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.15,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.1643,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.1714,
        "d": 0.0143,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.2,
        "d": 0.0214,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.2643,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.275,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.2857,
        "d": 0.0143,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.3107,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.325,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.3429,
        "d": 0.0143,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.3643,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.375,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3893,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.4,
        "d": 0.0143,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.4071,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.4357,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.4571,
        "d": 0.0143,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.4643,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.4893,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.5036,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5143,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5286,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.5429,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.5536,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5679,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5821,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.5964,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.6179,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6286,
        "d": 0.0107,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.6464,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.6679,
        "d": 0.008,
        "m": 61,
        "h": 1
      },
      {
        "s": 0.6786,
        "d": 0.008,
        "m": 67,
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
        "m": 81,
        "h": 1
      },
      {
        "s": 0.7143,
        "d": 0.0143,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7429,
        "d": 0.0143,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.7571,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.769,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7821,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7952,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8,
        "d": 0.0143,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8179,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.825,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.8393,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8571,
        "d": 0.0179,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8821,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8964,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.9071,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9143,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9357,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9571,
        "d": 0.0107,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.9714,
        "d": 0.0179,
        "m": 71,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-bach-bwv1003-1-grave.json",
    "maxPolyphony": 4,
    "chordCount": 53,
    "sourceRepo": "salu133445/bach-violin-dataset",
    "popularityScore": 90,
    "year": "1720",
    "eraOrStyle": "巴洛克无伴奏奏鸣曲 · Baroque Solo Sonata",
    "detailedIntro": "《a 小调第二无伴奏奏鸣曲》BWV 1003 开篇《庄板》兼具管风琴前奏曲的宏伟架构与巴洛克歌剧宣叙调的悲怆呼吸。53 处双音、三音与四音和弦有如石柱般撑起华丽绵密的花奏旋律，结尾在震撼的属和弦半终止上悬停，直接引出紧随其后的宏大赋格。",
    "detailedIntroEn": "Combining organ-prelude grandeur with operatic recitative intensity, the opening Grave of Sonata No. 2 in A Minor (BWV 1003) unfolds across 53 resonant multi-stop pillars. Elaborate thirty-second-note melismas build steadily toward a dramatic half-cadence poised at the threshold of the ensuing Fugue.",
    "practiceTips": [
      "以八分音符为单位建立稳定的内心八拍律动，让繁复的花奏连音在宽广节拍中自然舒展而不抢拍。",
      "和弦滚奏时善用空弦 A、D、G 的自然泛音余振，右手过弦角度圆润连贯，避免切断低音持续感。",
      "高把位半音下行叹息动机可配合细腻节制的指腹揉音，突出巴洛克修辞学中的悲叹表情。"
    ],
    "practiceTipsEn": [
      "Subdivide silently in steady eighth-note pulses so florid thirty-second-note arabesques breathe spaciously without rushing.",
      "Exploit the sympathetic ring of open A, D, and G strings when rolling chords so bass harmonies linger beneath upper melismas.",
      "Shape chromatic sighing motifs with restrained, focused finger vibrato in keeping with Baroque rhetorical expressivity."
    ]
  },
  {
    "id": "vcl-bach-bwv1003-2-fuga",
    "slug": "bach-sonata-2-bwv1003-fuga-violin",
    "instrument": "violin",
    "titleZh": "a 小调第二无伴奏小提琴奏鸣曲 BWV 1003：第二乐章 赋格",
    "titleEn": "Sonata No. 2 in A Minor, BWV 1003: II. Fuga",
    "composer": "约翰·塞巴斯蒂安·巴赫 J. S. Bach",
    "category": "classical",
    "difficulty": 10,
    "difficultyLabel": "10 级",
    "bpm": 88,
    "tempoMarking": "Fuga (Allegro moderato)",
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
    "totalBeats": 578,
    "noteCount": 2364,
    "description": "长达 463 处双音与三、四音和弦的舞曲风无伴奏大赋格，包含精妙的正反倒影主题对位与辉煌的复调高潮。",
    "techniqueFocus": [
      "463 处密集双音与和弦持续演奏中的左手耐力与即时放松",
      "赋格原型主题与倒影主题（Inversion）同场交锋时的声部辨识",
      "短促舞曲式八分音符与十六分音符跑动的右手弹性腕指配合"
    ],
    "accentColor": "#7c2d12",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.0143,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.0393,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.0571,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.0714,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0857,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1,
        "d": 0.0107,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.125,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.15,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1643,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.1857,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.2071,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2286,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.25,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.2714,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2929,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3143,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.3286,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.3357,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.35,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3571,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.3714,
        "d": 0.008,
        "m": 66,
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
        "m": 62,
        "h": 1
      },
      {
        "s": 0.4214,
        "d": 0.008,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.4286,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.45,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.4679,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.4857,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.525,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5429,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.5536,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5714,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.5857,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6143,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.6286,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6429,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.6571,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.6714,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.6857,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.7,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.7214,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.7429,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.7571,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7786,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7929,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8071,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8357,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8429,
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
        "s": 0.8786,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.8857,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9071,
        "d": 0.008,
        "m": 61,
        "h": 1
      },
      {
        "s": 0.925,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.9429,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.9536,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.9714,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.9821,
        "d": 0.008,
        "m": 79,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-bach-bwv1003-2-fuga.json",
    "maxPolyphony": 4,
    "chordCount": 463,
    "sourceRepo": "salu133445/bach-violin-dataset",
    "popularityScore": 93,
    "year": "1720",
    "eraOrStyle": "巴洛克无伴奏赋格 · Baroque Solo Fugue",
    "detailedIntro": "BWV 1003 第二乐章《赋格》以轻盈跃动的 2/4 拍意大利协奏曲式主题起笔，在中后段更上演令无数音乐学家惊叹的“正题与倒影主题同时进入”的绝技。全曲完整保留高达 463 处真实双音与三、四音和弦，对左手跨弦手型独立性与右臂折弓清晰度提出了大师级挑战。",
    "detailedIntroEn": "Built on a sprightly 2/4 subject that later combines simultaneously with its own melodic inversion, the Fuga of BWV 1003 stands among Bach’s supreme contrapuntal feats. Preserving 463 authentic double-, triple-, and quadruple-stop events, it demands tireless left-hand independence and buoyant bow articulation.",
    "practiceTips": [
      "切勿用蛮力死捏琴颈：每奏完一组三音或四音和弦，立即释放非保留指的指压以防左前臂酸胀僵硬。",
      "赋予主题开头两个跳跃八分音符轻灵的舞曲弹性，使它在厚重和弦织体中一出现便格外醒目。",
      "针对中后段高把位倒影主题对位段落，慢练双音纯五度与三度把位框架，确保双声部反向进行均清晰可辨。"
    ],
    "practiceTipsEn": [
      "Release left-hand thumb and non-sustaining finger pressure immediately after each three- or four-note chord to maintain endurance across 463 multi-stops.",
      "Give the subject’s opening eighth-note leaps a crisp, dance-like lift so every thematic entry cuts clearly through dense harmony.",
      "Drill high-position double-stop frames slowly in the subject-inversion episodes so contrary-motion voices remain transparently in tune."
    ]
  },
  {
    "id": "vcl-bach-bwv1003-3-andante",
    "slug": "bach-sonata-2-bwv1003-andante-violin",
    "instrument": "violin",
    "titleZh": "a 小调第二无伴奏小提琴奏鸣曲 BWV 1003：第三乐章 行板",
    "titleEn": "Sonata No. 2 in A Minor, BWV 1003: III. Andante",
    "composer": "约翰·塞巴斯蒂安·巴赫 J. S. Bach",
    "category": "classical",
    "difficulty": 9,
    "difficultyLabel": "9 级",
    "bpm": 52,
    "tempoMarking": "Andante",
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
    "pickupBeats": 0,
    "totalBeats": 87,
    "noteCount": 423,
    "description": "巴赫笔下最圣洁的 C 大调小提琴自伴奏咏叹调：同一把弓在低弦奏出均匀搏动的八分音符脉搏，同时在高弦托起绵延不断的天籁长线条（120 处双音）。",
    "techniqueFocus": [
      "同一弓内兼顾高弦绵长连音与低弦均匀跳动伴奏的立体控弓",
      "120 处双音中上声部手指持续按弦与下声部轻触即离的分工",
      "C 大调无升降号纯净三度、六度双音共鸣"
    ],
    "accentColor": "#9a3412",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.0119,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.0119,
        "d": 0.0119,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.0298,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0417,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0595,
        "d": 0.0119,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0833,
        "d": 0.0119,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.1012,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.1131,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.125,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.131,
        "d": 0.0119,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.1607,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.1786,
        "d": 0.0119,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1905,
        "d": 0.0119,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.2202,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.2321,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.25,
        "d": 0.0119,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2619,
        "d": 0.0119,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.2738,
        "d": 0.0119,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.2857,
        "d": 0.0119,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.3095,
        "d": 0.0119,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3214,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.3333,
        "d": 0.0119,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3452,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.3571,
        "d": 0.0119,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.381,
        "d": 0.0119,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3929,
        "d": 0.0119,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.4048,
        "d": 0.0119,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.4405,
        "d": 0.0119,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4524,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.4643,
        "d": 0.0238,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.5,
        "d": 0.0119,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5238,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.5357,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.5595,
        "d": 0.0119,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5833,
        "d": 0.0119,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.5952,
        "d": 0.0119,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6071,
        "d": 0.0119,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.619,
        "d": 0.0119,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6429,
        "d": 0.0119,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.6667,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6845,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.7024,
        "d": 0.0119,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.7262,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.7381,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.756,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.7679,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.7917,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8095,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.8155,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8274,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.8333,
        "d": 0.0089,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8512,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8571,
        "d": 0.0238,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.877,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8988,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9048,
        "d": 0.0238,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.9286,
        "d": 0.0119,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.9524,
        "d": 0.0119,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.9643,
        "d": 0.0119,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.9821,
        "d": 0.008,
        "m": 72,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-bach-bwv1003-3-andante.json",
    "maxPolyphony": 4,
    "chordCount": 120,
    "sourceRepo": "salu133445/bach-violin-dataset",
    "popularityScore": 94,
    "year": "1720",
    "eraOrStyle": "巴洛克自伴奏咏叹调 · Self-Accompanied Baroque Aria",
    "detailedIntro": "《a 小调第二奏鸣曲》第三乐章 C 大调《行板》被誉为小提琴独奏文献中最动人的奇迹之一：独奏者必须让下声部连续不断的八分音符宛如羽管键琴低音脉搏般轻柔搏动，同时让上声部宽广悠长的咏叹调跨拍悬浮其上。全谱保留 120 处真实双音，将“一人双声部”的幻觉推向极致。",
    "detailedIntroEn": "Set in luminous C major, the Andante of Sonata No. 2 (BWV 1003) creates the astonishing illusion of a solo violin accompanying itself. Across 120 authentic double stops, a steadily pulsing eighth-note bass on the lower string supports a seamless, floating cantabile melody above.",
    "practiceTips": [
      "练习时先只拉高弦歌唱主旋律记住呼吸弧线，加入低弦八分音符伴奏时切忌每次触碰低弦都切断高弦弓毛接触。",
      "右手腕保持极小幅度的柔顺波浪运动：弓毛始终粘住旋律弦，仅以轻盈擦触带响低音伴奏音。",
      "左手负责旋律的高音手指必须沉稳留指直到下一旋律音接替，绝不能随低音伴奏拍点一同抬起。"
    ],
    "practiceTipsEn": [
      "Sing and bow the upper melody alone first; when adding the pulsing bass eighths, never break continuous hair contact on the melody string.",
      "Use a subtle undulating wrist motion so the bow caresses the lower accompaniment pulse lightly while sustaining the upper cantilena.",
      "Keep upper-voice fingers firmly down across full melodic note values rather than lifting them with the moving bass eighth notes."
    ]
  },
  {
    "id": "vcl-bach-bwv1003-4-allegro",
    "slug": "bach-sonata-2-bwv1003-allegro-violin",
    "instrument": "violin",
    "titleZh": "a 小调第二无伴奏小提琴奏鸣曲 BWV 1003：第四乐章 快板",
    "titleEn": "Sonata No. 2 in A Minor, BWV 1003: IV. Allegro",
    "composer": "约翰·塞巴斯蒂安·巴赫 J. S. Bach",
    "category": "classical",
    "difficulty": 9,
    "difficultyLabel": "9 级",
    "bpm": 104,
    "tempoMarking": "Allegro",
    "timeSignature": {
      "numerator": 2,
      "denominator": 2
    },
    "keySignature": {
      "tonic": "A",
      "mode": "minor",
      "sharps": 0,
      "labelZh": "a 小调",
      "labelEn": "A Minor"
    },
    "pickupBeats": 0,
    "totalBeats": 232,
    "noteCount": 1021,
    "description": "融合十六分音符与三十二分音符急速花奏的 a 小调快板终曲，以戏剧性的巴洛克强弱回声（Echo）与凌厉跨弦模进收束全曲。",
    "techniqueFocus": [
      "十六分音符与突发三十二分音符串之间的精准节奏切换",
      "同乐句强奏（f）与弱奏回声（p）的触弦点即时挪移",
      "高把位半音模进与跨弦分解和弦的左手敏捷换把"
    ],
    "accentColor": "#7c2d12",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.0166,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.0331,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0542,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.0723,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.0934,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.1114,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.1325,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.1506,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.1717,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.1898,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.2078,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2289,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.247,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.2681,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.2861,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.3012,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.3133,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.3283,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.3404,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.3554,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3735,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.3901,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.4096,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.4247,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.4428,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.4608,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4759,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.494,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.512,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.5271,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.5392,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.5527,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5633,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.5768,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.5904,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6069,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6235,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.6386,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.6551,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6717,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6867,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7018,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7169,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7289,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.75,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.7651,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.7831,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.8012,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8193,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8373,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8494,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.869,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.8825,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.8976,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.9157,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.9307,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.9428,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.9608,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.9789,
        "d": 0.008,
        "m": 74,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-bach-bwv1003-4-allegro.json",
    "maxPolyphony": 2,
    "chordCount": 1,
    "sourceRepo": "salu133445/bach-violin-dataset",
    "popularityScore": 91,
    "year": "1720",
    "eraOrStyle": "巴洛克炫技回声终曲 · Baroque Virtuoso Finale",
    "detailedIntro": "BWV 1003 第四乐章《快板》打破了单一时值的无穷动惯例，在矫健的十六分音符律动中频频引爆闪电般的三十二分音符装饰音束。巴赫在全谱多处嵌入完全相同的回声重奏小节，通过靠近琴码的辉煌强音与靠近指板的幽微回声形成极具戏剧张力的明暗对比。",
    "detailedIntroEn": "Unlike a uniform moto perpetuo, the Allegro finale of BWV 1003 punctuates driving sixteenth-note figuration with sudden bursts of thirty-second-note brilliance. Built-in Baroque echo measures invite vivid timbral contrasts between bright bridge-side forte and veiled fingerboard-side piano.",
    "practiceTips": [
      "严格区分十六分音符与三十二分音符的二倍速比例，练习时用节拍器锁住十六分音符底拍，防止三十二分音符糊成一团。",
      "演奏回声弱句时不仅减小弓幅，还可将触弦点向指板微移两毫米，制造出空间远近的立体音色变化。",
      "大跨度分解七和弦段落提前固定左手把位手框架，用指尖弹性起落保障高速颗粒感。"
    ],
    "practiceTipsEn": [
      "Lock the underlying sixteenth-note pulse with a metronome so sudden thirty-second-note flourishes remain razor-sharp rather than smeared.",
      "Shift the sounding point slightly toward the fingerboard on repeated echo bars to create genuine spatial contrast beyond mere volume drop.",
      "Pre-set left-hand chordal frames during wide arpeggiated seventh chords so rapid finger action stays crisp and articulate."
    ]
  },
  {
    "id": "vcl-bach-bwv1004-1-allemanda",
    "slug": "bach-partita-2-bwv1004-allemanda-violin",
    "instrument": "violin",
    "titleZh": "d 小调第二无伴奏小提琴组曲 BWV 1004：第一乐章 阿勒曼德舞曲",
    "titleEn": "Partita No. 2 in D Minor, BWV 1004: I. Allemanda",
    "composer": "约翰·塞巴斯蒂安·巴赫 J. S. Bach",
    "category": "classical",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 64,
    "tempoMarking": "Allemanda",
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
    "pickupBeats": 0.25,
    "totalBeats": 127.75,
    "noteCount": 545,
    "description": "深沉内省的 d 小调阿勒曼德舞曲，绵延起伏的十六分音符与三连音长线条为整部《夏康》组曲铺垫出庄严肃穆的叙事底色。",
    "techniqueFocus": [
      "弱起十六分音符引出长气息旋律弧线的流畅运弓",
      "十六分音符、附点音型与三连音无缝交替的节奏从容感",
      "d 小调空弦 D、A 共鸣驱动的深邃音色塑形"
    ],
    "accentColor": "#991b1b",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.0147,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.0343,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0539,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.0735,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.0907,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1029,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1176,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.1324,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1495,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1667,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.1765,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1912,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2108,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.2304,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.25,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.2647,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2843,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3039,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.3186,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.3333,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.3431,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.3554,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3725,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.3922,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.4044,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.4167,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.4297,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.4559,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.4755,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.4951,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5098,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.5147,
        "d": 0.0294,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.5735,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5931,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6078,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6225,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.6422,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.6618,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.6814,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.701,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.7157,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7353,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.7549,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7729,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.7859,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7966,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8137,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.8284,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.8431,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8578,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8725,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8873,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.902,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9167,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.9314,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.9412,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.9559,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9722,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.9853,
        "d": 0.008,
        "m": 82,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-bach-bwv1004-1-allemanda.json",
    "maxPolyphony": 4,
    "chordCount": 2,
    "sourceRepo": "salu133445/bach-violin-dataset",
    "popularityScore": 92,
    "year": "1720",
    "eraOrStyle": "巴洛克无伴奏组曲 · Baroque Solo Partita",
    "detailedIntro": "享誉世界的《d 小调第二组曲》BWV 1004 由四首传统舞曲引出终篇宏伟的《夏康》。首乐章《阿勒曼德舞曲》摒弃了繁重的柱式和弦堆砌，改以行云流水般的单线条复合旋律在 d 小调上蜿蜒铺展；潜伏于旋律高低转折间的核心四度下行音型，已悄然预示了《夏康》主题的宿命基因。",
    "detailedIntroEn": "Opening the celebrated D-minor Partita (BWV 1004) that culminates in the Chaconne, the Allemanda weaves a deeply expressive compound-melody tapestry. Flowing sixteenth notes, dotted figures, and triplets trace the descending-fourth harmonic DNA that unifies all five movements of the Partita.",
    "practiceTips": [
      "注意每句长达两至四小节的大呼吸线条，换弦与换弓边缘保持圆润无痕，切忌按拍子切割零碎重音。",
      "遇到十六分音符切入三连音或三十二分装饰音群时，保持四分音符大拍沉稳不摇晃。",
      "充分利用 d 小调天然契合小提琴 D、A、G 空弦的声学优势，校准降 B 与升 C 的色彩张力。"
    ],
    "practiceTipsEn": [
      "Shape long two- to four-bar melodic arches with seamless bow changes rather than accenting every quarter-note beat.",
      "Keep the underlying quarter-note pulse steady whenever flowing sixteenths yield to triplets or thirty-second turns.",
      "Tune B-flat and C-sharp expressively against resonant open D, A, and G strings to enrich the dark D-minor palette."
    ]
  },
  {
    "id": "vcl-bach-bwv1004-2-corrente",
    "slug": "bach-partita-2-bwv1004-corrente-violin",
    "instrument": "violin",
    "titleZh": "d 小调第二无伴奏小提琴组曲 BWV 1004：第二乐章 库朗特舞曲",
    "titleEn": "Partita No. 2 in D Minor, BWV 1004: II. Corrente",
    "composer": "约翰·塞巴斯蒂安·巴赫 J. S. Bach",
    "category": "classical",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 112,
    "tempoMarking": "Corrente",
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
    "pickupBeats": 0.25,
    "totalBeats": 162,
    "noteCount": 429,
    "description": "充满附点跳动活力与三连音奔涌动能的 3/4 拍 d 小调库朗特舞曲，在紧凑的连断弓交替中迸发炽热张力。",
    "techniqueFocus": [
      "快速三连音连弓与附点八分音符分弓之间的弓段平衡",
      "跨弦分解和弦走句中的隐伏低音线条勾勒",
      "高速换把中保持三连音三个音时值均等不粘连"
    ],
    "accentColor": "#991b1b",
    "previewNotes": [
      {
        "s": 0.0028,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.0176,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.0324,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0472,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.062,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.0769,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0917,
        "d": 0.008,
        "m": 56,
        "h": 1
      },
      {
        "s": 0.1065,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.1213,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1398,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1546,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.1917,
        "d": 0.0111,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.2102,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.225,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.2398,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.2546,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.2778,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.3,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.325,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.3398,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.3546,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.3778,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.3954,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.4102,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.425,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.4398,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.4583,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4731,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.488,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5111,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.5287,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5435,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.5583,
        "d": 0.008,
        "m": 58,
        "h": 1
      },
      {
        "s": 0.5731,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.588,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6065,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6213,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.6444,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.662,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.6769,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.6917,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.7065,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7213,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7398,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7546,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.7694,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7843,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.7991,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8139,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.825,
        "d": 0.0111,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.8472,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.862,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.8806,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.8954,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.9102,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.925,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.9398,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.9546,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.9694,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.9843,
        "d": 0.008,
        "m": 78,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-bach-bwv1004-2-corrente.json",
    "maxPolyphony": 3,
    "chordCount": 5,
    "sourceRepo": "salu133445/bach-violin-dataset",
    "popularityScore": 89,
    "year": "1720",
    "eraOrStyle": "巴洛克意大利库朗特舞曲 · Baroque Corrente",
    "detailedIntro": "BWV 1004 第二乐章《库朗特舞曲》以飞驰的 3/4 拍三连音连弓与棱角分明的附点节奏交替推进。巴赫将连弓与分弓精巧混编，使弓子极易滑向弓尖或弓根失衡，因此也是检验右手弓段回收（Bow Recovery）与节奏弹性的经典试金石。",
    "detailedIntroEn": "Alternating swirling 3/4 triplets with incisive dotted figures, the Corrente of Partita No. 2 in D Minor brims with restless forward drive. Asymmetric slur-and-separate bowings make disciplined bow-distribution recovery essential from start to finish.",
    "practiceTips": [
      "每逢“三音连弓接单音分弓”的不对称弓法时，在单音分弓上有意识地加快弓速回收弓段，防止越拉越卡在弓尖。",
      "附点节奏须保持鲜明果断，与圆滑流畅的三连音跑动形成鲜明的性格反差。",
      "在模进爬升乐段中关注每小节第一拍的低音和声走向，展现舞曲内在的戏剧推进感。"
    ],
    "practiceTipsEn": [
      "Use quick, light bow recovery on isolated separate strokes after three-note slurs so the bow never gets trapped at the tip.",
      "Keep dotted rhythms crisp and buoyant to contrast vividly against smooth, even triplet runs.",
      "Voice the downbeat bass notes through sequential climbs to clarify the underlying harmonic trajectory."
    ]
  },
  {
    "id": "vcl-bach-bwv1004-3-sarabanda",
    "slug": "bach-partita-2-bwv1004-sarabanda-violin",
    "instrument": "violin",
    "titleZh": "d 小调第二无伴奏小提琴组曲 BWV 1004：第三乐章 萨拉班德舞曲",
    "titleEn": "Partita No. 2 in D Minor, BWV 1004: III. Sarabanda",
    "composer": "约翰·塞巴斯蒂安·巴赫 J. S. Bach",
    "category": "classical",
    "difficulty": 9,
    "difficultyLabel": "9 级",
    "bpm": 48,
    "tempoMarking": "Sarabanda",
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
    "totalBeats": 90,
    "noteCount": 307,
    "description": "与终章《夏康》遥相呼应的 d 小调灵魂慢乐章，以凝重的三四音和弦（37 处多音和弦）与泣诉般的花奏描绘出崇高的悲剧意境。",
    "techniqueFocus": [
      "第一拍与第二拍附点和弦之间的重心转移与余韵衔接",
      "高音区单声部花奏对前拍厚重和弦情绪的自然延伸",
      "d 小调减七和弦与拿波里六和弦色彩转折的细腻揉弦控制"
    ],
    "accentColor": "#991b1b",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.0263,
        "m": 62,
        "h": 1
      },
      {
        "s": 0,
        "d": 0.0263,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0263,
        "d": 0.0395,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0658,
        "d": 0.0132,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.0789,
        "d": 0.0263,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0789,
        "d": 0.0263,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1053,
        "d": 0.0395,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1579,
        "d": 0.0263,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.1579,
        "d": 0.0132,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1842,
        "d": 0.0263,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.1842,
        "d": 0.0132,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.2105,
        "d": 0.0263,
        "m": 58,
        "h": 1
      },
      {
        "s": 0.2105,
        "d": 0.0132,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2368,
        "d": 0.0132,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.2434,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.2632,
        "d": 0.0526,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.2895,
        "d": 0.0099,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.3026,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.3092,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.3158,
        "d": 0.0132,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.3158,
        "d": 0.0132,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.3355,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.3487,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3618,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.375,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.3882,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.4013,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.4145,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.4605,
        "d": 0.0132,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.4737,
        "d": 0.0263,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.5,
        "d": 0.0263,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.5,
        "d": 0.0263,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.5263,
        "d": 0.0263,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5329,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.5461,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.5526,
        "d": 0.0263,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5789,
        "d": 0.0132,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.6053,
        "d": 0.0263,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.6316,
        "d": 0.0263,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.6513,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.6579,
        "d": 0.0526,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.6974,
        "d": 0.0132,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.7105,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7237,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7368,
        "d": 0.0132,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.7632,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7763,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.7862,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.7895,
        "d": 0.0263,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8158,
        "d": 0.0263,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.8158,
        "d": 0.0132,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.8421,
        "d": 0.0263,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.8421,
        "d": 0.0132,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.8684,
        "d": 0.0132,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.8684,
        "d": 0.0132,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8816,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8947,
        "d": 0.0329,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.9342,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.9474,
        "d": 0.0263,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.9737,
        "d": 0.0132,
        "m": 70,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-bach-bwv1004-3-sarabanda.json",
    "maxPolyphony": 4,
    "chordCount": 37,
    "sourceRepo": "salu133445/bach-violin-dataset",
    "popularityScore": 93,
    "year": "1720",
    "eraOrStyle": "巴洛克悲剧性慢舞曲 · Tragic Baroque Sarabande",
    "detailedIntro": "BWV 1004 的《萨拉班德舞曲》堪称《夏康》的精神序幕：开篇三小节低沉的 d 小调多音和弦与第二拍附点重音，几乎与《夏康》主题如出一辙。全曲在 37 处浑厚和弦与蜿蜒攀升的十六分、三十二分音符叹息旋律之间交替呼吸，凝聚着巴赫无伴奏作品中最深邃的悲悯情怀。",
    "detailedIntroEn": "Foreshadowing the rhythmic and harmonic ethos of the closing Chaconne, the Sarabanda of BWV 1004 opens with solemn D-minor multi-stop chords weighted on beat two. Across 37 double- and triple-stop harmonies intertwined with soaring florid melismas, it achieves poignant tragic nobility.",
    "practiceTips": [
      "开篇和弦切忌短促砍断，折弓后让顶音饱满延续并自然向第二拍附点重心倾斜，营造宽广沉静的气场。",
      "后半段繁复的十六分与三十二分音符走句应如人声吟唱般柔和连贯，避免过重的机械按弦声。",
      "结尾句从高音区缓缓沉降回主音 D 时，逐渐收敛弓压与揉音幅度，归于肃穆宁静。"
    ],
    "practiceTipsEn": [
      "Sustain the top voice of opening chords seamlessly into the weighted beat-two dotted harmony rather than chopping chords short.",
      "Spin the sixteenth- and thirty-second-note melismas in the second half like a vocal lament with velvety legato bow changes.",
      "Taper bow weight and vibrato intensity gradually through the final descent into low D for a hushed, reverent close."
    ]
  },
  {
    "id": "vcl-bach-bwv1004-4-giga",
    "slug": "bach-partita-2-bwv1004-giga-violin",
    "instrument": "violin",
    "titleZh": "d 小调第二无伴奏小提琴组曲 BWV 1004：第四乐章 吉格舞曲",
    "titleEn": "Partita No. 2 in D Minor, BWV 1004: IV. Giga",
    "composer": "约翰·塞巴斯蒂安·巴赫 J. S. Bach",
    "category": "classical",
    "difficulty": 9,
    "difficultyLabel": "9 级",
    "bpm": 118,
    "tempoMarking": "Giga",
    "timeSignature": {
      "numerator": 12,
      "denominator": 8
    },
    "keySignature": {
      "tonic": "D",
      "mode": "minor",
      "sharps": -1,
      "labelZh": "d 小调 (1♭)",
      "labelEn": "D Minor (1♭)"
    },
    "pickupBeats": 0.5,
    "totalBeats": 240,
    "noteCount": 908,
    "description": "12/8 拍奔流不息的炫技吉格舞曲，飞速流转的十六分音符音阶与琶音在《夏康》降临前掀起澎湃的动力风暴。",
    "techniqueFocus": [
      "12/8 拍高速十六分音符音阶与分解和弦的流畅换把",
      "连弓与分弓混合音型在四拍复合节拍中的清晰节拍支点",
      "高低音区交替对话模进中的右手跨弦敏捷性"
    ],
    "accentColor": "#991b1b",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.016,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0319,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0479,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.0665,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.0824,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0984,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1144,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.133,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.1489,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1649,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.1809,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1995,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2154,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.2314,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.25,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.266,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.2819,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.2979,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.3165,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3324,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.3484,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.3644,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.383,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3989,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.4149,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.4309,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.4495,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.4654,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.4814,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.5,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.516,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5319,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.5479,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5665,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.5824,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5984,
        "d": 0.008,
        "m": 61,
        "h": 1
      },
      {
        "s": 0.6144,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.633,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6489,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.6649,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6809,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.6995,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7154,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7314,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.75,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.766,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.7819,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7979,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8165,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8324,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8484,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8644,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.883,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.8989,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.9149,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.9309,
        "d": 0.008,
        "m": 58,
        "h": 1
      },
      {
        "s": 0.9495,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9654,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.9814,
        "d": 0.008,
        "m": 69,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-bach-bwv1004-4-giga.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "salu133445/bach-violin-dataset",
    "popularityScore": 91,
    "year": "1720",
    "eraOrStyle": "巴洛克炫技吉格舞曲 · Virtuoso Baroque Gigue",
    "detailedIntro": "作为《夏康》登场前的最后一首舞曲，BWV 1004 的 12/8 拍《吉格舞曲》不再停留在八分音符三连拍，而是成倍加速为绵延不绝的十六分音符激流。大跨度音阶疾驰与折返琶音在 G 弦至 E 弦高把位间往复穿梭，展现出意大利炫技小提琴学派的凌厉锋芒。",
    "detailedIntroEn": "Preceding the monumental Chaconne, the 12/8 Giga of BWV 1004 surges forward in torrential sixteenth-note scales and arpeggios. Sweeping across all four strings into radiant upper positions, it channels Italianate virtuoso brilliance within taut binary architecture.",
    "practiceTips": [
      "紧抓 12/8 拍每小节四个附点四分音符大拍点，用极轻巧的指尖落弦保持高速十六分音符串的清晰颗粒。",
      "上下行音阶换把时拇指随手掌同步轻滑，切勿等按完最后一个音才仓促跳把。",
      "善用模进乐句中的巴洛克阶梯渐强与回声渐弱，避免整首快曲沦为单一音量的机械跑动。"
    ],
    "practiceTipsEn": [
      "Anchor the 12/8 meter in four buoyant dotted-quarter beats per bar while keeping left-hand finger drops light and articulate.",
      "Let the left thumb glide smoothly ahead of rapid scalar shifts so high-position ascents stay seamless.",
      "Sculpt sequential episodes with terraced dynamic swells and echo drops to give shape and drama to the relentless figuration."
    ]
  },
  {
    "id": "vcl-bach-bwv1004-5-chaconne",
    "slug": "bach-partita-2-bwv1004-chaconne-violin",
    "instrument": "violin",
    "titleZh": "d 小调第二无伴奏小提琴组曲 BWV 1004：第五乐章 夏康舞曲",
    "titleEn": "Partita No. 2 in D Minor, BWV 1004: V. Ciaccona (Chaconne)",
    "composer": "约翰·塞巴斯蒂安·巴赫 J. S. Bach",
    "category": "classical",
    "difficulty": 10,
    "difficultyLabel": "10 级",
    "bpm": 56,
    "tempoMarking": "Ciaccona",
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
    "pickupBeats": 2,
    "totalBeats": 770,
    "noteCount": 3100,
    "description": "古典小提琴独奏艺术至高无上的巅峰圣殿：长达 3,100 个音符与 458 处三、四音和弦及双音，在四小节固定低音和声主题上展开 64 段横跨悲怆小调、圣洁 D 大调与壮丽终曲的史诗变奏。",
    "techniqueFocus": [
      "458 处三音、四音和弦滚奏与复调主旋律声部的宏大架构控制",
      "长篇四弦连续跨弦分解琶音（Bariolage）的右臂省力弧线与音色渐变",
      "d 小调悲剧张力向中段 D 大调圣咏光辉转折的音色与纯律塑造"
    ],
    "accentColor": "#7f1d1d",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0056,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0167,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.0333,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.0556,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.0667,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.0778,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.0889,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1111,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.1278,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.1389,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.15,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.1667,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.1833,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.1944,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.2056,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.2167,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.2333,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.2556,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2722,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.2833,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.2889,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3111,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.3222,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.3333,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.3444,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.3556,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.3778,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.3889,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.4,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.4111,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.4222,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.4333,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.4444,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.4556,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.4611,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4667,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4778,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4833,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.4889,
        "d": 0.0222,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.5444,
        "d": 0.0111,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.5667,
        "d": 0.0111,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6,
        "d": 0.0111,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6222,
        "d": 0.0111,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6556,
        "d": 0.0111,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6889,
        "d": 0.0222,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.7222,
        "d": 0.0111,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.7333,
        "d": 0.0111,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7444,
        "d": 0.0111,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.7667,
        "d": 0.0111,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.7889,
        "d": 0.0111,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8111,
        "d": 0.0111,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.8333,
        "d": 0.0111,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.8556,
        "d": 0.0111,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.8778,
        "d": 0.0111,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9,
        "d": 0.0111,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.9111,
        "d": 0.0111,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.9222,
        "d": 0.0111,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.9444,
        "d": 0.0111,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.9667,
        "d": 0.0111,
        "m": 74,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-bach-bwv1004-5-chaconne.json",
    "maxPolyphony": 4,
    "chordCount": 458,
    "sourceRepo": "salu133445/bach-violin-dataset",
    "popularityScore": 100,
    "year": "1720",
    "eraOrStyle": "巴洛克无伴奏小提琴巅峰巨著 · Monumental Solo Violin Chaconne",
    "detailedIntro": "勃拉姆斯曾赞叹道：“在一把小小乐器的五线谱上，竟能用如此简练的手段写尽一整个深邃的思想与磅礴情感的世界。”巴赫《夏康舞曲》（BWV 1004 第五乐章）以庄严的 3/4 拍萨拉班德式四小节和声低音为基石，串联起 64 段层层递进的变奏：从开篇震撼天地的四弦柱式和弦、疾风般的三十二分音符音阶、横跨四弦的竖琴式分解琶音，到中段豁然开朗如天国圣光般的 D 大调圣咏，最终重返 d 小调完成灵魂的洗礼。本谱完整收录全部 3,100 个音符与 458 处真实双音、三音及四音和弦。",
    "detailedIntroEn": "Praised by Johannes Brahms as “a whole world of the deepest thoughts and most powerful feelings” written for one small instrument, J. S. Bach’s Ciaccona from Partita No. 2 in D Minor (BWV 1004) is the undisputed Everest of the solo violin repertoire. Built over a four-bar harmonic ground in 3/4 meter, its 64 continuous variations span monumental four-string chords, blazing thirty-second-note cascades, hypnotic four-string bariolage arpeggios, and a transcendent central D-major chorale before returning to D minor—preserved complete here across 3,100 notes and 458 multi-stop harmonies.",
    "practiceTips": [
      "把握宏观三部曲式结构（d 小调第一部—D 大调中段—d 小调再现部）的速度脉搏统一，切勿在快速三十二分音符变奏中失控抢拍。",
      "面对开篇及高潮密集的三、四音和弦，始终聚焦萨拉班德第二拍的和声倾向，折弓圆润深沉，严防砸弦导致音准嘶裂。",
      "在中段长篇四弦分解琶音（Bariolage）变奏中，左手像按吉他和弦一样整组保留手型，右手腕放松画椭圆弧线以维持持久耐力。"
    ],
    "practiceTipsEn": [
      "Maintain an overarching architectural pulse across all three tonal arches (D minor — D major — D minor) so fast thirty-second-note variations grow organically from the opening chordal tempo.",
      "Lean warmly into beat two of the 3/4 Chaconne ground when rolling three- and four-note chords, drawing deep core resonance rather than percussive crunch.",
      "Hold complete left-hand chord voicings down during the extended four-string bariolage variations while letting a supple, elliptical right-wrist arc conserve stamina."
    ]
  },
  {
    "id": "vcl-bach-bwv1005-1-adagio",
    "slug": "bach-sonata-3-bwv1005-adagio-violin",
    "instrument": "violin",
    "titleZh": "C 大调第三无伴奏小提琴奏鸣曲 BWV 1005：第一乐章 柔板",
    "titleEn": "Sonata No. 3 in C Major, BWV 1005: I. Adagio",
    "composer": "约翰·塞巴斯蒂安·巴赫 J. S. Bach",
    "category": "classical",
    "difficulty": 9,
    "difficultyLabel": "9 级",
    "bpm": 46,
    "tempoMarking": "Adagio",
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
    "pickupBeats": 0,
    "totalBeats": 141,
    "noteCount": 556,
    "description": "围绕持续搏动的“附点八分音符接十六分音符”固定节奏型层层叠筑的 C 大调柔板，在 134 处三、四音和弦中构筑出大教堂般的和声穹顶。",
    "techniqueFocus": [
      "全曲贯穿的附点节奏动机在单音与多音和弦间的音质统一",
      "134 处密集不协和挂留和弦与解决和弦的纯律微调",
      "慢速运弓中维持三声部和声张力不断裂的弓速调配"
    ],
    "accentColor": "#a16207",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.027,
        "m": 58,
        "h": 1
      },
      {
        "s": 0,
        "d": 0.027,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.027,
        "d": 0.027,
        "m": 58,
        "h": 1
      },
      {
        "s": 0.027,
        "d": 0.0203,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.0541,
        "d": 0.027,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0743,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.0811,
        "d": 0.0203,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.1014,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.1081,
        "d": 0.0203,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.1351,
        "d": 0.027,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.1351,
        "d": 0.027,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.1622,
        "d": 0.027,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.1622,
        "d": 0.027,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.1824,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2095,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.2162,
        "d": 0.027,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.2365,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.2432,
        "d": 0.027,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2703,
        "d": 0.0203,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.2973,
        "d": 0.027,
        "m": 61,
        "h": 1
      },
      {
        "s": 0.2973,
        "d": 0.0203,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.3243,
        "d": 0.027,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3446,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.3514,
        "d": 0.0203,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.3784,
        "d": 0.0203,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3986,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.4054,
        "d": 0.027,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.4324,
        "d": 0.027,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.4324,
        "d": 0.0203,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.4595,
        "d": 0.027,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.4797,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.4865,
        "d": 0.0203,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.5068,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.5135,
        "d": 0.0203,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.5405,
        "d": 0.027,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.5405,
        "d": 0.027,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5676,
        "d": 0.027,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5878,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.6149,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.6216,
        "d": 0.0203,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.6419,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.6486,
        "d": 0.027,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.6689,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6959,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7027,
        "d": 0.0203,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.723,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.75,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7568,
        "d": 0.0203,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.7838,
        "d": 0.027,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.8041,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8108,
        "d": 0.0203,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8378,
        "d": 0.0203,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.8649,
        "d": 0.027,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.8851,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.8919,
        "d": 0.0203,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9189,
        "d": 0.027,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.9392,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.9459,
        "d": 0.0203,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.9662,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.973,
        "d": 0.027,
        "m": 72,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-bach-bwv1005-1-adagio.json",
    "maxPolyphony": 4,
    "chordCount": 134,
    "sourceRepo": "salu133445/bach-violin-dataset",
    "popularityScore": 91,
    "year": "1720",
    "eraOrStyle": "巴洛克点描复调柔板 · Baroque Polyphonic Adagio",
    "detailedIntro": "《C 大调第三无伴奏奏鸣曲》BWV 1005 第一乐章《柔板》展现出极致的作曲极简主义与宏大和声：从头至尾建立在“附点八分音符—十六分音符”这一单一节奏细胞之上。单音引入后声部逐层叠加为二声部、三声部乃至四声部不协和挂留和弦（全曲达 134 处多音和弦），如同管风琴音栓逐级开启般震撼人心。",
    "detailedIntroEn": "Built almost entirely from a single dotted-eighth-and-sixteenth rhythmic cell, the Adagio of Sonata No. 3 in C Major (BWV 1005) expands organically from a lone opening pitch into towering three- and four-voice suspensions. Its 134 multi-stop chords unfold like an organ registration swelling inside a vaulted cathedral.",
    "practiceTips": [
      "切勿把连续附点拉成生硬的断奏：每一次和弦折弓后都要托住余音，让挂留音向解决音的和声色彩充分融化。",
      "仔细倾听密集七和弦与二度碰撞双音的纯律共鸣，左手手指必须高高立起，绝不误触相邻共鸣弦。",
      "从开篇极弱（p）的单音起笔，随着和弦声部增厚做跨越数十小节的宏大渐强规划。"
    ],
    "practiceTipsEn": [
      "Avoid chopping the recurring dotted rhythm; sustain the top and inner voices after each chord roll so dissonant suspensions resolve audibly.",
      "Keep left-hand fingertips vertically arched in tight cluster harmonies and seventh chords so adjacent strings ring freely.",
      "Pace a long-range dynamic crescendo from the hushed single-note opening through the dense four-voice harmonic climax."
    ]
  },
  {
    "id": "vcl-bach-bwv1005-2-fuga",
    "slug": "bach-sonata-3-bwv1005-fuga-violin",
    "instrument": "violin",
    "titleZh": "C 大调第三无伴奏小提琴奏鸣曲 BWV 1005：第二乐章 赋格",
    "titleEn": "Sonata No. 3 in C Major, BWV 1005: II. Fuga (Alla breve)",
    "composer": "约翰·塞巴斯蒂安·巴赫 J. S. Bach",
    "category": "classical",
    "difficulty": 10,
    "difficultyLabel": "10 级",
    "bpm": 82,
    "tempoMarking": "Alla breve (Fuga)",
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
    "pickupBeats": 2,
    "totalBeats": 1416,
    "noteCount": 3042,
    "description": "巴赫篇幅最宏大、复调最艰深的无伴奏小提琴巨篇赋格（3,042 个音符、580 处双音与三四音和弦），以圣咏《来吧，圣灵》主题构筑正反双向大赋格奇迹。",
    "techniqueFocus": [
      "580 处多音和弦与四声部对位织体中的主次声部弓压聚焦",
      "二二拍（Alla breve）庄严圣咏主题跨越四弦连接时的长线条呼吸",
      "后半部整段反向赋格（Al rovescio）高把位双音音准与左臂耐力分配"
    ],
    "accentColor": "#a16207",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0152,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.0303,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0455,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.053,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.0682,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.0833,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.0985,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.1212,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.1364,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1515,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1667,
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
        "s": 0.197,
        "d": 0.0152,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.2121,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2273,
        "d": 0.0152,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.2424,
        "d": 0.0152,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.2576,
        "d": 0.0152,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.2727,
        "d": 0.0152,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.2879,
        "d": 0.0152,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.303,
        "d": 0.0152,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.3182,
        "d": 0.0152,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.3333,
        "d": 0.0152,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.3485,
        "d": 0.0152,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.3636,
        "d": 0.0152,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.3788,
        "d": 0.0152,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.3939,
        "d": 0.0152,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.4091,
        "d": 0.0152,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.4242,
        "d": 0.0152,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.4394,
        "d": 0.0152,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.4621,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.4773,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.4924,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.5076,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.5227,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.5379,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.553,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.5682,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.5833,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.5985,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.6136,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.6288,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.6439,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.6591,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.6742,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.697,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.7121,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7273,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.7424,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7576,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7727,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7879,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.803,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8182,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8333,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8485,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8636,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8788,
        "d": 0.0303,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.8788,
        "d": 0.0303,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.9545,
        "d": 0.008,
        "m": 60,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-bach-bwv1005-2-fuga.json",
    "maxPolyphony": 4,
    "chordCount": 580,
    "sourceRepo": "salu133445/bach-violin-dataset",
    "popularityScore": 95,
    "year": "1720",
    "eraOrStyle": "巴洛克无伴奏圣咏大赋格 · Grand Choral Solo Fugue",
    "detailedIntro": "长达 354 小节、包含 3,042 个音符与惊人的 580 处多音和弦，BWV 1005 第二乐章《赋格》是整个西方小提琴文献中规模最庞大的单乐章复调巨制。主题源自路德圣咏《来吧，上帝圣灵》（Komm, Heiliger Geist），不仅囊括完整的呈示、密接和应与跨弦间插段，更在后半程将长达四小节的圣咏主题完整上下倒影（Al rovescio）展开，堪称一把小提琴奏响的交响管风琴史诗。",
    "detailedIntroEn": "Spanning 354 bars, 3,042 notes, and an extraordinary 580 multi-stop chord onsets, the Fuga of Sonata No. 3 in C Major (BWV 1005) is the largest contrapuntal movement ever written for solo violin. Based on the Pentecost chorale “Komm, Heiliger Geist,” it encompasses stretti, bariolage episodes, and a full-scale inverted fugue (al rovescio) before its triumphant return.",
    "practiceTips": [
      "牢记二二拍（Alla breve）每小节两大拍的宏伟步幅，切忌数成沉重拖沓的四拍子，否则三千余音的长卷会失去向前流动的生命力。",
      "圣咏主题无论出现在高音 E 弦还是浑厚 G 弦，都应赋予歌唱性的饱满弓速，伴随声部则轻巧点到即止。",
      "将全曲按呈示部、跨弦间插段、反向倒影赋格部与再现部分段慢练，在单音间插段有意识地彻底放松左手拇指以储备体能。"
    ],
    "practiceTipsEn": [
      "Maintain a noble two-in-a-bar Alla breve stride rather than bogging down in four quarter-note beats so the 354-bar structure flows with architectural momentum.",
      "Project the four-bar chorale subject with singing bow speed whether it enters in the soprano register on E or deep on the G string.",
      "Use single-line bariolage episodes purposefully to release left-hand thumb tension and replenish stamina between dense chordal expositions."
    ]
  },
  {
    "id": "vcl-bach-bwv1005-3-largo",
    "slug": "bach-sonata-3-bwv1005-largo-violin",
    "instrument": "violin",
    "titleZh": "C 大调第三无伴奏小提琴奏鸣曲 BWV 1005：第三乐章 广板",
    "titleEn": "Sonata No. 3 in C Major, BWV 1005: III. Largo",
    "composer": "约翰·塞巴斯蒂安·巴赫 J. S. Bach",
    "category": "classical",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 44,
    "tempoMarking": "Largo",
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
    "totalBeats": 84,
    "noteCount": 414,
    "description": "在宏大 C 大调赋格之后步入温暖宁静的 F 大调广板，56 处柔和双音与如歌花奏流淌出牧歌般的澄澈诗意。",
    "techniqueFocus": [
      "F 大调温润柔和的绵长连弓与无痕迹换弓控制",
      "56 处双音低音支点留指与上声部装饰走句的独立歌唱",
      "弱奏（piano）音区中饱满通透的核心音质保持"
    ],
    "accentColor": "#ca8a04",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.0143,
        "m": 55,
        "h": 1
      },
      {
        "s": 0,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.0143,
        "d": 0.0143,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.0429,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.0536,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0643,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0929,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.1071,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.1143,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.1429,
        "d": 0.0107,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.1607,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1714,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.1929,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2143,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.2286,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.25,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.2714,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.2929,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3143,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.3286,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3429,
        "d": 0.0143,
        "m": 67,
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
        "d": 0.0143,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.3929,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4071,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.4286,
        "d": 0.0143,
        "m": 58,
        "h": 1
      },
      {
        "s": 0.45,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.4643,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.4929,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.5071,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.5214,
        "d": 0.008,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.5357,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.5429,
        "d": 0.0214,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.5857,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6071,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.6286,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.6393,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6571,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.6786,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.6964,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7071,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7179,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7286,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7393,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.7536,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.7821,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7929,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.8143,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8286,
        "d": 0.0286,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.85,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.8571,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8679,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8964,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.9071,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9143,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.925,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.9357,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9429,
        "d": 0.0286,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.9643,
        "d": 0.008,
        "m": 77,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-bach-bwv1005-3-largo.json",
    "maxPolyphony": 4,
    "chordCount": 56,
    "sourceRepo": "salu133445/bach-violin-dataset",
    "popularityScore": 90,
    "year": "1720",
    "eraOrStyle": "巴洛克静谧抒情广板 · Serene Baroque Largo",
    "detailedIntro": "历经第二乐章磅礴的 C 大调大赋格洗礼后，BWV 1005 第三乐章《广板》转入温暖静谧的下属调 F 大调。悠然流淌的旋律在 56 处精巧双音的衬托下如同室内乐二重奏般清澈透明，每一处细微的倚音与经过音都散发着安详自足的室内乐美感。",
    "detailedIntroEn": "Following the colossal C-major Fugue, the Largo of BWV 1005 settles into radiant, contemplative F major. Supported by 56 gentle double-stop harmonies, its spun-out cantabile lines and delicate sighing appoggiaturas offer an oasis of chamber-like intimacy.",
    "practiceTips": [
      "全曲基调安详澄澈，用略靠近指板的松弛弓毛与舒缓弓速奏出透明光泽，避免浓重煽情的浪漫派滑音。",
      "双音低音支点按实后保持手指稳定，让高声部十六分音符花奏自由轻盈地盘旋其上。",
      "结尾半终止停留在 a 小调属和弦上，最后一组和弦余音静静消散，为欢腾的终章快板留出悬念。"
    ],
    "practiceTipsEn": [
      "Draw a luminous, unforced tone slightly closer to the fingerboard, keeping shifts clean and vibrato warm yet understated.",
      "Hold lower double-stop anchor tones steadily while letting the upper sixteenth-note figuration float effortlessly above.",
      "Allow the closing Phrygian half-cadence to ring into stillness, setting up the brilliant return to C major in the finale."
    ]
  },
  {
    "id": "vcl-bach-bwv1005-4-allegro-assai",
    "slug": "bach-sonata-3-bwv1005-allegro-assai-violin",
    "instrument": "violin",
    "titleZh": "C 大调第三无伴奏小提琴奏鸣曲 BWV 1005：第四乐章 甚快板",
    "titleEn": "Sonata No. 3 in C Major, BWV 1005: IV. Allegro assai",
    "composer": "约翰·塞巴斯蒂安·巴赫 J. S. Bach",
    "category": "classical",
    "difficulty": 9,
    "difficultyLabel": "9 级",
    "bpm": 132,
    "tempoMarking": "Allegro assai",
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
    "pickupBeats": 0,
    "totalBeats": 306,
    "noteCount": 1196,
    "description": "阳光灿烂的 C 大调 3/4 拍甚快板终曲，飞驰的音阶串与跨弦琶音如欢庆钟声般将第三无伴奏奏鸣曲推向辉煌终点。",
    "techniqueFocus": [
      "高速 3/4 拍十六分音符跑动中连弓与短分弓的利落切换",
      "C 大调跨四弦分解和弦与空弦共振的清亮颗粒感",
      "不对称连弓跨拍音型的节奏敏锐度与右臂平衡"
    ],
    "accentColor": "#a16207",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.0165,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.033,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.0495,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.066,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.0825,
        "d": 0.008,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.0991,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.1156,
        "d": 0.008,
        "m": 61,
        "h": 1
      },
      {
        "s": 0.1321,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.1486,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.1651,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.1816,
        "d": 0.008,
        "m": 61,
        "h": 1
      },
      {
        "s": 0.1981,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.2146,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.2311,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.25,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.2665,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.283,
        "d": 0.008,
        "m": 56,
        "h": 1
      },
      {
        "s": 0.2995,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.316,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.3325,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3491,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3656,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.3821,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.3986,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4151,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.4316,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.4481,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4646,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.4811,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.5,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.5165,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.533,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.5495,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.566,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5825,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5991,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6156,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.6321,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6486,
        "d": 0.008,
        "m": 90,
        "h": 1
      },
      {
        "s": 0.6651,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.6816,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.6981,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.7146,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.7311,
        "d": 0.008,
        "m": 88,
        "h": 1
      },
      {
        "s": 0.75,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.7665,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.783,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.7995,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.816,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8325,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8491,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8656,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8821,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.8986,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.9151,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.9316,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9481,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.9646,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.9811,
        "d": 0.008,
        "m": 71,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-bach-bwv1005-4-allegro-assai.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "salu133445/bach-violin-dataset",
    "popularityScore": 91,
    "year": "1720",
    "eraOrStyle": "巴洛克辉煌终曲 · Brilliant Baroque Finale",
    "detailedIntro": "BWV 1005 第四乐章《甚快板》以灿烂夺目的 C 大调 3/4 拍疾驰收尾。奔涌不息的十六分音符在音阶上冲与跨弦折返琶音之间灵活切换，四根琴弦在无升降调号中充分激发自然泛音共鸣，奏响充满生命喜悦的巴洛克器乐礼赞。",
    "detailedIntroEn": "Bursting back into sunlit C major, the 3/4 Allegro assai finale of Sonata No. 3 (BWV 1005) sparkles with quicksilver scalar runs and across-the-strings bariolage. Open-string overtones ring brilliantly throughout its jubilant binary sweep.",
    "practiceTips": [
      "选择弓子重心稍靠上的灵巧区段演奏，保持弓毛弹性贴弦，让高速分弓粒粒晶莹剔透。",
      "面对频繁变换的连二、连三与连四音弓法，提前规划上下弓方向转换，确保强拍与跨拍重音清晰自然。",
      "高把位 C 大调半音关系（B—C 与 E—F）在极快速度下极易偏宽，慢练时重点校准半音紧靠的手指距离。"
    ],
    "practiceTipsEn": [
      "Work in the responsive region just above the balance point so rapid separate sixteenths sparkle without heaviness.",
      "Chart out asymmetric two-, three-, and four-note slur groupings carefully so bow distribution stays centered.",
      "Keep E–F and B–C semitones compact in upper positions where fast C-major passagework easily drifts sharp."
    ]
  },
  {
    "id": "vcl-bach-bwv1006-1-preludio",
    "slug": "bach-partita-3-preludio-violin",
    "instrument": "violin",
    "titleZh": "E 大调第三无伴奏小提琴组曲 BWV 1006：第一乐章 前奏曲",
    "titleEn": "Partita No. 3 in E Major, BWV 1006: I. Preludio",
    "composer": "约翰·塞巴斯蒂安·巴赫 J. S. Bach",
    "category": "classical",
    "difficulty": 9,
    "difficultyLabel": "9 级",
    "bpm": 132,
    "tempoMarking": "Preludio (Allegro)",
    "timeSignature": {
      "numerator": 3,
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
    "totalBeats": 413.5,
    "noteCount": 1635,
    "description": "巴赫无伴奏小提琴最辉煌夺目的标志性名篇：全曲 1,635 个十六分音符一气呵成，以 E 弦空弦持续泛音织体（Bariolage）奏响光芒四射的庆典号角。",
    "techniqueFocus": [
      "E 弦空弦与 A、D 弦按音快速交替（Bariolage）的圆润右腕画弧",
      "1,635 个不间断十六分音符分弓的恒定节拍与巴洛克阶梯回声力度",
      "高把位半音转调模进（升 C 小调与 A 大调）的指距精准控制"
    ],
    "accentColor": "#eab308",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.0165,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.033,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.0495,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.066,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.0825,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.0991,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1156,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1321,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.1486,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1651,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1816,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1981,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.2146,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2311,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.25,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.2665,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.283,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.2995,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.316,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.3325,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3491,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.3656,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3821,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.3986,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4151,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.4316,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4481,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.4646,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4811,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5165,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.533,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.5495,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.566,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.5825,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5991,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.6156,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.6321,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6486,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.6651,
        "d": 0.008,
        "m": 61,
        "h": 1
      },
      {
        "s": 0.6816,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.6981,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.7146,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.7311,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.75,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.7665,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.783,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.7995,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.816,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.8325,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.8491,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.8656,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.8821,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8986,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.9151,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.9316,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.9481,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.9646,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.9811,
        "d": 0.008,
        "m": 76,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-bach-bwv1006-1-preludio.json",
    "maxPolyphony": 4,
    "chordCount": 3,
    "sourceRepo": "salu133445/bach-violin-dataset",
    "popularityScore": 99,
    "year": "1720",
    "eraOrStyle": "巴洛克无伴奏辉煌前奏曲 · Brilliant Baroque Preludio",
    "detailedIntro": "完成于 1720 年的《E 大调第三无伴奏小提琴组曲》BWV 1006 第一乐章《前奏曲》是全球音乐会与大师返场率最高的巴赫独奏名作；巴赫本人对其钟爱有加，后来更亲自为其配上限量管风琴与铜管乐队伴奏，改编为第 29 号康塔塔庆典序曲。本谱完整呈现原版全曲 138 小节、1,635 个连绵不断的十六分音符，利用空弦 E 与相邻弦高把位同度/二度交织的跨弦绝技（Bariolage），在一把小提琴上折射出漫天钟声般的立体和声光芒。",
    "detailedIntroEn": "One of the most jubilant and celebrated showpieces in all violin literature, the opening Preludio of J. S. Bach’s Partita No. 3 in E Major (BWV 1006, 1720) spins 1,635 uninterrupted sixteenth notes across 138 radiant measures. So fond was Bach of its bell-like E-string bariolage and daring harmonic sequences that he later scored it with trumpets, timpani, and obbligato organ to open Cantata BWV 29.",
    "practiceTips": [
      "演奏著名的 E—A—D 三弦跨弦交替（Bariolage）段落时，固定大臂高度，仅靠手腕柔顺画小椭圆过弦，同时左手高把位手指紧贴指板绝不碰擦空弦 E。",
      "在重复模进小节中严格做出明亮强奏（f）与清透弱回声（p）的巴洛克阶梯对比，切忌全程平铺直叙。",
      "全曲无一处休止符，练习时注意双肩下沉、左拇指轻扶琴颈，借用 E 大调空弦泛音余振让音色自带辉煌穿透力。"
    ],
    "practiceTipsEn": [
      "In the iconic E–A–D string-crossing bariolage episodes, stabilize the upper arm and trace compact elliptical wrist arcs while keeping high-position left fingers clear of the ringing open E string.",
      "Sculpt repeated sequential bars with vivid Baroque forte and piano echo contrasts so the perpetual motion gleams with architectural relief.",
      "Keep shoulders low and left-thumb contact feather-light across all 138 nonstop bars, letting E-major open-string overtones carry the brilliance."
    ]
  },
  {
    "id": "vcl-bach-bwv1006-2-loure",
    "slug": "bach-partita-3-bwv1006-loure-violin",
    "instrument": "violin",
    "titleZh": "E 大调第三无伴奏小提琴组曲 BWV 1006：第二乐章 卢尔舞曲",
    "titleEn": "Partita No. 3 in E Major, BWV 1006: II. Loure",
    "composer": "约翰·塞巴斯蒂安·巴赫 J. S. Bach",
    "category": "classical",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 58,
    "tempoMarking": "Loure",
    "timeSignature": {
      "numerator": 6,
      "denominator": 4
    },
    "keySignature": {
      "tonic": "E",
      "mode": "major",
      "sharps": 4,
      "labelZh": "E 大调 (4♯)",
      "labelEn": "E Major (4♯)"
    },
    "pickupBeats": 1.5,
    "totalBeats": 144,
    "noteCount": 288,
    "description": "高雅沉静的 6/4 拍法国宫廷卢尔舞曲，以柔美的附点摇曳节奏与 73 处温润双音、三音和弦展现贵族般的歌唱气度。",
    "techniqueFocus": [
      "6/4 拍“慢速吉格”特有的优雅附点切分与长呼吸韵律",
      "73 处 E 大调双音三度、六度与声部交叉的纯正四升号音准",
      "连弓内轻柔脉动（Portato）的右手指弓敏感度"
    ],
    "accentColor": "#ca8a04",
    "previewNotes": [
      {
        "s": 0.0109,
        "d": 0.0435,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0109,
        "d": 0.0217,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.0489,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.0543,
        "d": 0.0217,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.0761,
        "d": 0.0217,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.0978,
        "d": 0.0217,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1087,
        "d": 0.0109,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.1196,
        "d": 0.0217,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.125,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.1413,
        "d": 0.0217,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.1413,
        "d": 0.0217,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.1739,
        "d": 0.0109,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.2065,
        "d": 0.0326,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2391,
        "d": 0.0109,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.25,
        "d": 0.0217,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.2717,
        "d": 0.0217,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.2717,
        "d": 0.0109,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2935,
        "d": 0.0217,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.337,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.3424,
        "d": 0.0163,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.3641,
        "d": 0.0109,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.3804,
        "d": 0.0217,
        "m": 58,
        "h": 1
      },
      {
        "s": 0.3804,
        "d": 0.0217,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.4022,
        "d": 0.0217,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.4022,
        "d": 0.0217,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4239,
        "d": 0.0163,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.4457,
        "d": 0.0217,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.4674,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.4746,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.4891,
        "d": 0.0217,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5109,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.5181,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5326,
        "d": 0.0326,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.5326,
        "d": 0.0326,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5652,
        "d": 0.0109,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.5978,
        "d": 0.0326,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.6304,
        "d": 0.0109,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.6413,
        "d": 0.0217,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.663,
        "d": 0.0326,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6848,
        "d": 0.0109,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6957,
        "d": 0.0109,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7065,
        "d": 0.0217,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.7283,
        "d": 0.0217,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7283,
        "d": 0.0326,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.7609,
        "d": 0.0109,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.7717,
        "d": 0.0109,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.7826,
        "d": 0.0109,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.7935,
        "d": 0.0109,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.8152,
        "d": 0.0109,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.8261,
        "d": 0.0109,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.8587,
        "d": 0.0326,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.8587,
        "d": 0.0326,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.8913,
        "d": 0.0109,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.9076,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.9239,
        "d": 0.0217,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.9239,
        "d": 0.0217,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.9457,
        "d": 0.0217,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9674,
        "d": 0.0217,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9674,
        "d": 0.0109,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.9891,
        "d": 0.0109,
        "m": 73,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-bach-bwv1006-2-loure.json",
    "maxPolyphony": 3,
    "chordCount": 73,
    "sourceRepo": "salu133445/bach-violin-dataset",
    "popularityScore": 89,
    "year": "1720",
    "eraOrStyle": "巴洛克法国宫廷慢吉格 · French Baroque Loure",
    "detailedIntro": "紧随灿烂的《前奏曲》之后，《卢尔舞曲》（Loure）以法国诺曼底风笛舞曲源流的 6/4 拍徐缓展开——这种常被称为“慢速吉格”的贵族舞曲兼具田园诗意与庄重礼仪。全曲保留 73 处双音与三音和弦，在温柔的附点起伏间将两个相互依偎的对位声部雕琢得玲珑剔透。",
    "detailedIntroEn": "Following the dazzling Preludio, the 6/4 Loure—often styled a “slow Gigue” in French court tradition—unfolds with poised pastoral grace. Across 73 double- and triple-stop harmonies in warm E major, gentle dotted lilts intertwine two singing contrapuntal voices.",
    "practiceTips": [
      "按 6/4 拍每小节两大拍（每三拍为一呼吸组）掌控节奏脉搏，避免拆成沉闷的六个单拍。",
      "E 大调含四个升号（升 F、升 C、升 G、升 D），拉双音时尤其留意升 D 与空弦 E 的紧凑小二度倾向。",
      "在同弓连奏的音符间用食指微施柔压再释放，塑造法国宫廷舞曲温雅含蓄的呼吸感。"
    ],
    "practiceTipsEn": [
      "Feel the 6/4 meter in two broad compound pulses per measure so the French dance lilt breathes effortlessly.",
      "Pay special care to four-sharp intonation—especially high D-sharp leading cleanly into E—within sustained double stops.",
      "Use gentle index-finger bow pulses inside slurs to articulate the noble portato inflection of the French Loure."
    ]
  },
  {
    "id": "vcl-bach-bwv1006-3-gavotte",
    "slug": "bach-partita-3-bwv1006-gavotte-en-rondeau-violin",
    "instrument": "violin",
    "titleZh": "E 大调第三无伴奏小提琴组曲 BWV 1006：第三乐章 回旋曲式加沃特舞曲",
    "titleEn": "Partita No. 3 in E Major, BWV 1006: III. Gavotte en Rondeau",
    "composer": "约翰·塞巴斯蒂安·巴赫 J. S. Bach",
    "category": "classical",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 108,
    "tempoMarking": "Gavotte en Rondeau",
    "timeSignature": {
      "numerator": 2,
      "denominator": 2
    },
    "keySignature": {
      "tonic": "E",
      "mode": "major",
      "sharps": 4,
      "labelZh": "E 大调 (4♯)",
      "labelEn": "E Major (4♯)"
    },
    "pickupBeats": 2,
    "totalBeats": 400,
    "noteCount": 762,
    "description": "入选“旅行者号”太空金唱片的巴赫不朽名曲！以欢欣雀跃的小节中段两拍弱起与 98 处清脆双音、和弦，串联起主部与四段妙趣横生的插部。",
    "techniqueFocus": [
      "加沃特舞曲标志性“从第三拍弱起跃向第一拍”的轻盈弹性运弓",
      "98 处双音与三四音和弦在欢快二二拍中的爽朗发音",
      "回旋主部五次重现与四个不同调性插部（Couplets）的音色性格塑造"
    ],
    "accentColor": "#eab308",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.0116,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.0233,
        "d": 0.0116,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0465,
        "d": 0.0116,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.0698,
        "d": 0.0233,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.093,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.1047,
        "d": 0.0116,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.1221,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.1279,
        "d": 0.0116,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.1453,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.1512,
        "d": 0.0116,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.1919,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.2093,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.2267,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.2442,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.2558,
        "d": 0.0116,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.2849,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.3023,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.314,
        "d": 0.0116,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3314,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.3372,
        "d": 0.0116,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.3488,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3663,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3721,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.3953,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.4012,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.4244,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.4419,
        "d": 0.0233,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.4651,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.4826,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.4942,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.5116,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.5291,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.5407,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.5581,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.5698,
        "d": 0.0116,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.5872,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6047,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.6163,
        "d": 0.0116,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.6279,
        "d": 0.0233,
        "m": 80,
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
        "d": 0.0116,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.6744,
        "d": 0.0233,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.6919,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7093,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.7209,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.7384,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7558,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.7733,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.7907,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.8081,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.8314,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.8488,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.8663,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.8837,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9012,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.9244,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9419,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.9593,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.9709,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.9845,
        "d": 0.008,
        "m": 75,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-bach-bwv1006-3-gavotte.json",
    "maxPolyphony": 4,
    "chordCount": 98,
    "sourceRepo": "salu133445/bach-violin-dataset",
    "popularityScore": 96,
    "year": "1720",
    "eraOrStyle": "巴洛克经典回旋舞曲 · Famous Baroque Rondeau",
    "detailedIntro": "《回旋曲式加沃特舞曲》（BWV 1006 第三乐章）是巴赫传唱最广的旋律之一，1977 年更由阿瑟·格鲁米奥演奏收录进美国宇航局“旅行者号”星际金唱片飞向深空。乐曲遵循纯正法国回旋曲（Rondeau）体裁：明快优雅的八小节主题五度回归，其间穿插四段风格各异、由浅入深的对位与跨弦插部，全谱完整保留 98 处多音和弦与双音。",
    "detailedIntroEn": "Immortalized on NASA’s Voyager Golden Record, the Gavotte en Rondeau of Partita No. 3 in E Major (BWV 1006) alternates a joyous eight-bar refrain five times with four contrasting couplets of increasing contrapuntal and string-crossing brilliance, preserving 98 crisp double-, triple-, and quadruple-stop harmonies.",
    "practiceTips": [
      "牢记加沃特舞曲永远从半小节（两拍四分音符）弱起：前两个弱起音要像舞者踮脚起跳般轻盈上扬，切忌重砸起拍。",
      "每次回旋主部（Refrain）再现时可微调音色光泽与强弱层次，与转向升 c 小调、升 f 小调的柔美插部形成鲜明对话。",
      "第四插部包含密集的跨弦连弓与双音，保持右肘平稳停留在中间支点平面，用灵巧手腕完成快速过弦。"
    ],
    "practiceTipsEn": [
      "Launch every two-quarter Gavotte upbeat with buoyant lift rather than downbeat weight so phrases land gracefully on barline one.",
      "Vary tonal color subtly across the five refrain appearances to frame the minor-key couplets with fresh charm.",
      "In the virtuosic fourth couplet, keep the right elbow poised on an intermediate plane so rapid string crossings stay effortless."
    ]
  },
  {
    "id": "vcl-bach-bwv1006-4-menuet",
    "slug": "bach-partita-3-bwv1006-menuet-1-violin",
    "instrument": "violin",
    "titleZh": "E 大调第三无伴奏小提琴组曲 BWV 1006：第四乐章 第一小步舞曲",
    "titleEn": "Partita No. 3 in E Major, BWV 1006: IV. Menuet I",
    "composer": "约翰·塞巴斯蒂安·巴赫 J. S. Bach",
    "category": "classical",
    "difficulty": 7,
    "difficultyLabel": "7 级",
    "bpm": 112,
    "tempoMarking": "Menuet I",
    "timeSignature": {
      "numerator": 3,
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
    "totalBeats": 102,
    "noteCount": 213,
    "description": "典雅明朗的 E 大调第一小步舞曲，在轻快的 3/4 拍三拍子步态中穿插 48 处亮丽和弦与流水般的八分音符连线。",
    "techniqueFocus": [
      "3/4 拍第一拍稳健和弦折弓与第二、三拍轻盈收束的舞曲平衡",
      "48 处三音和弦与双音同单声部八分音符走句的自然衔接",
      "E 大调第 1 至第 3 把位清脆透亮的发音控制"
    ],
    "accentColor": "#eab308",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.0111,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.0111,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.0222,
        "d": 0.0111,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.0444,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.0667,
        "d": 0.0111,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.0778,
        "d": 0.0111,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.1,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.1167,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.1333,
        "d": 0.0111,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1444,
        "d": 0.0111,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.1611,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.1667,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.1833,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.2,
        "d": 0.0111,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.2222,
        "d": 0.0111,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2333,
        "d": 0.0333,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.2778,
        "d": 0.0111,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.2889,
        "d": 0.0111,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3,
        "d": 0.0111,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.3222,
        "d": 0.0111,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.3444,
        "d": 0.0111,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.35,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.3556,
        "d": 0.0111,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.4,
        "d": 0.0111,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.4111,
        "d": 0.0111,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.4333,
        "d": 0.0111,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.4444,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.4556,
        "d": 0.0111,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4667,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.4778,
        "d": 0.0111,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.5,
        "d": 0.0111,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.5111,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.5222,
        "d": 0.0111,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.5333,
        "d": 0.0111,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.5444,
        "d": 0.0111,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.5667,
        "d": 0.0167,
        "m": 61,
        "h": 1
      },
      {
        "s": 0.5833,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.6167,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.6333,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.6556,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.6722,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.6889,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.7056,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.7222,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7333,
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
        "s": 0.7722,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.7889,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.8056,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8222,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.8389,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.8556,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.8667,
        "d": 0.0111,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.8889,
        "d": 0.0111,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9,
        "d": 0.0111,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9222,
        "d": 0.0111,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9444,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.9611,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9778,
        "d": 0.008,
        "m": 74,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-bach-bwv1006-4-menuet.json",
    "maxPolyphony": 4,
    "chordCount": 48,
    "sourceRepo": "salu133445/bach-violin-dataset",
    "popularityScore": 88,
    "year": "1720",
    "eraOrStyle": "巴洛克宫廷小步舞曲 · Baroque Court Minuet",
    "detailedIntro": "《第一小步舞曲》（BWV 1006 第四乐章）展现出盛期巴洛克宫廷舞曲最阳光端庄的一面。开篇挺拔的 E 大调三音和弦与轻巧跃动的八分音符级进相互辉映，全曲 48 处双音与和弦点缀在对称工整的乐句支点上，兼具练习亲和力与纯正的复调韵味。",
    "detailedIntroEn": "Radiating courtly poise in sunlit E major, Menuet I of Partita No. 3 (BWV 1006) pairs resonant downbeat three-note chords with graceful eighth-note garlands. Its 48 multi-stop harmonies punctuate symmetrical dance phrases with festive clarity.",
    "practiceTips": [
      "第一拍的三音和弦折奏要爽朗有弹性，不要拖慢时值挤占第二、三拍八分音符的轻快舞步。",
      "把每两小节或四小节连成一个优雅的呼吸弧线，第三拍上弓自然轻提，为下一小节重拍留出弹性空间。",
      "注意高音区升 G（大三音）不要按得偏高，使 E 大调主三和弦共鸣温暖圆润。"
    ],
    "practiceTipsEn": [
      "Roll downbeat three-note chords briskly and buoyantly so beats two and three keep their light Minuet dance lilt.",
      "Phrase in graceful two- and four-bar arches, lifting beat-three up-bows gently to prepare each new measure.",
      "Temper major-third G-sharps slightly sweet rather than sharp so E-major triads ring with warm purity."
    ]
  },
  {
    "id": "vcl-bach-bwv1006-6-bourree",
    "slug": "bach-partita-3-bwv1006-bourree-violin",
    "instrument": "violin",
    "titleZh": "E 大调第三无伴奏小提琴组曲 BWV 1006：第六乐章 勃列舞曲",
    "titleEn": "Partita No. 3 in E Major, BWV 1006: VI. Bourrée",
    "composer": "约翰·塞巴斯蒂安·巴赫 J. S. Bach",
    "category": "classical",
    "difficulty": 7,
    "difficultyLabel": "7 级",
    "bpm": 120,
    "tempoMarking": "Bourrée",
    "timeSignature": {
      "numerator": 2,
      "denominator": 2
    },
    "keySignature": {
      "tonic": "E",
      "mode": "major",
      "sharps": 4,
      "labelZh": "E 大调 (4♯)",
      "labelEn": "E Major (4♯)"
    },
    "pickupBeats": 1,
    "totalBeats": 144,
    "noteCount": 275,
    "description": "生机盎然的二二拍 E 大调勃列舞曲，以爽朗利落的八分音符弱起与高低声部对答掀起轻盈欢快的旋转热潮。",
    "techniqueFocus": [
      "快速二拍子弱起两个八分音符的敏锐起弓与节拍弹性",
      "连弓级进走句与清脆跳分弓四分音符的干脆对比",
      "E 大调与关系升 c 小调段落间的明暗音色转换"
    ],
    "accentColor": "#eab308",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.0156,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.0313,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.0469,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0625,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.0781,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.0938,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.1094,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.125,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1406,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.1563,
        "d": 0.0104,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.1771,
        "d": 0.0104,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1927,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.2083,
        "d": 0.0104,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.2292,
        "d": 0.0104,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.2604,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.276,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.2917,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.3073,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3229,
        "d": 0.0104,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.3438,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.3594,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.375,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.3906,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.4063,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.4219,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.4375,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.4531,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.4688,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.4844,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5052,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.5208,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.5365,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.5521,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.5677,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.5833,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.599,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.6146,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.6302,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.6458,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6667,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.6823,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6979,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.7135,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.7292,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.75,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.7656,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7813,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.7969,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.8125,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.8333,
        "d": 0.0104,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.8438,
        "d": 0.0104,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.8646,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.8802,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.8958,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.9115,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9271,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.9479,
        "d": 0.0104,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9583,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.974,
        "d": 0.008,
        "m": 71,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-bach-bwv1006-6-bourree.json",
    "maxPolyphony": 2,
    "chordCount": 7,
    "sourceRepo": "salu133445/bach-violin-dataset",
    "popularityScore": 90,
    "year": "1720",
    "eraOrStyle": "巴洛克欢快舞曲 · Brisk Baroque Bourrée",
    "detailedIntro": "BWV 1006 第六乐章《勃列舞曲》短小精悍、活力四射，是小提琴独奏会与进阶考级中的常青曲目。乐曲由神采飞扬的两个八分音符弱起引爆，流畅的两音、四音连弓跑动与铿锵顿挫的分弓支点交相辉映，后半段短暂掠过升 c 小调阴影后旋即重归明亮的 E 大调凯旋。",
    "detailedIntroEn": "Compact, infectious, and brimming with energy, the Bourrée of Partita No. 3 in E Major (BWV 1006) launches from snappy two-eighth upbeats into crisp cut-time motion. Fleet slurred eighth-note runs play against buoyant separate quarters across bright major and brief C-sharp-minor episodes.",
    "practiceTips": [
      "弱起的两个连弓或分弓八分音符应紧贴弦面轻快推向小节重拍，保持二二拍向前跳跃的脉冲感。",
      "四分音符之间留出微小的呼吸缝隙（有弹性的短分弓），与连贯流淌的八分音符跑动拉开层次。",
      "反复演奏时可在第二遍加入精巧的弱音回声（p）渐强变化，使简短的二部舞曲充满灵动妙趣。"
    ],
    "practiceTipsEn": [
      "Propel each two-eighth upbeat briskly across the barline so the cut-time pulse dances in two lively half-note beats.",
      "Separate quarter notes with crisp, resonant brush strokes to contrast cleanly against smooth slurred eighth-note runs.",
      "Introduce playful piano-to-forte dynamic shading on binary repeats to keep the compact dance sparkling."
    ]
  },
  {
    "id": "vcl-bach-bwv1006-7-gigue",
    "slug": "bach-partita-3-bwv1006-gigue-violin",
    "instrument": "violin",
    "titleZh": "E 大调第三无伴奏小提琴组曲 BWV 1006：第七乐章 吉格舞曲",
    "titleEn": "Partita No. 3 in E Major, BWV 1006: VII. Gigue",
    "composer": "约翰·塞巴斯蒂安·巴赫 J. S. Bach",
    "category": "classical",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 116,
    "tempoMarking": "Gigue",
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
    "pickupBeats": 0.5,
    "totalBeats": 96,
    "noteCount": 333,
    "description": "全套《六首无伴奏小提琴奏鸣曲与组曲》圆满收官的 6/8 拍欢庆吉格舞曲，在轻巧飞舞的十六分音符追逐中画下灿烂句号。",
    "techniqueFocus": [
      "6/8 拍快速十六分音符音阶与折返音型的轻巧手腕运弓",
      "二部曲式后半段倒影主题（反向动机）的对位线条勾勒",
      "E 大调高音区快速半音经过音的纯净透亮发音"
    ],
    "accentColor": "#eab308",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.0242,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.0376,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.0591,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.078,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.0941,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.1075,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.1263,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.1425,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.1559,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.172,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.1855,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2016,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.2151,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2285,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.25,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.2634,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.2849,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.2984,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3172,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.3333,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3468,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.3629,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.3763,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.3925,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4113,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.4247,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.4462,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.4597,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4785,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4946,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.5161,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.5403,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5538,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.5753,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5941,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6102,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6237,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.6398,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.6613,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.6747,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6909,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7043,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.7177,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7366,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7527,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.7796,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.793,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8091,
        "d": 0.008,
        "m": 75,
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
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8522,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.8683,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.8844,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8978,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.9113,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.9328,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9462,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.9677,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.9812,
        "d": 0.008,
        "m": 78,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-bach-bwv1006-7-gigue.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "salu133445/bach-violin-dataset",
    "popularityScore": 90,
    "year": "1720",
    "eraOrStyle": "巴洛克压轴吉格终曲 · Joyous Baroque Gigue Finale",
    "detailedIntro": "作为巴赫整部《六首无伴奏小提琴奏鸣曲与组曲》（BWV 1001–1006）的压轴终章，这首 6/8 拍《吉格舞曲》以清新明快的十六分音符旋风为宏伟巨著画上阳光灿烂的句点。按照巴洛克吉格传统，下半段开篇直接将上半段上冲主题巧妙上下倒影下行，在举重若轻的欢舞中尽显大师炉火纯青的对位智慧。",
    "detailedIntroEn": "Crowning the entire cycle of Bach’s Six Sonatas and Partitas (BWV 1001–1006), the 6/8 Gigue of Partita No. 3 in E Major dances with quicksilver grace. True to high-Baroque Gigue craft, its second half opens by inverting the rising opening motif upside down in sparkling contrapuntal play.",
    "practiceTips": [
      "保持极轻盈的中弓短弓幅，让 6/8 拍每小节两大拍如同旋转木马般轻快跳跃，避免弓压过重变成笨拙练习曲。",
      "下半段主题倒影下行进入时，清晰点亮起始重音，揭示出与开篇上行主题镜像呼应的妙处。",
      "留意跨弦折返音型中隐伏的低声部级进脉络，使单声部旋律自带晶莹剔透的和声光泽。"
    ],
    "practiceTipsEn": [
      "Keep strokes light and compact near the middle of the bow so the 6/8 meter spins in two airy compound beats per bar.",
      "Highlight the inverted descending opening of the second half to spotlight its mirror relationship with part one.",
      "Bring out the implied bass line tucked inside string-crossing turns so harmonic progressions shimmer clearly."
    ]
  },
  {
    "id": "vcl-bach-air-on-g-string",
    "slug": "bach-air-on-g-string-violin",
    "instrument": "violin",
    "titleZh": "G 弦上的咏叹调（D 大调第三管弦乐组曲 BWV 1068）",
    "titleEn": "Air on the G String (Orchestral Suite No. 3 in D Major, BWV 1068: II. Air)",
    "composer": "约翰·塞巴斯蒂安·巴赫 J. S. Bach",
    "category": "classical",
    "difficulty": 6,
    "difficultyLabel": "6 级",
    "bpm": 44,
    "tempoMarking": "Lento (Air)",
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
    "totalBeats": 76,
    "noteCount": 149,
    "description": "巴赫最广为人知的圣洁长线条旋律：源自《D 大调第三管弦乐组曲》原版第一小提琴声部，以横跨数拍的悬浮长音与细腻装饰叹息考验极致控弓。",
    "techniqueFocus": [
      "超慢速长音（全音符与跨小节延留音）的恒定弓速与绵密音质",
      "悬留音（Suspension）从不协和张力向解决音渐弱消融的微表情",
      "温暖节制的连续揉弦（Vibrato）与无痕迹弓根弓尖换弓"
    ],
    "accentColor": "#d97706",
    "previewNotes": [
      {
        "s": 0.0143,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.0214,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.025,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.0286,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.0429,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.05,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0571,
        "d": 0.025,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.0857,
        "d": 0.0286,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1143,
        "d": 0.0643,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.1786,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.1929,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.2,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2071,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.2143,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.2286,
        "d": 0.0643,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.2929,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3143,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3214,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.3286,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.3429,
        "d": 0.0429,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.3857,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.3929,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.4,
        "d": 0.0143,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4179,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4214,
        "d": 0.0143,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.4357,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.45,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4571,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.4643,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.475,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.4786,
        "d": 0.0214,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.5071,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5714,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.5786,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5857,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5929,
        "d": 0.0214,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6143,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.6214,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6857,
        "d": 0.0357,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.7214,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.725,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.7286,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7357,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7429,
        "d": 0.0429,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.7857,
        "d": 0.0143,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8143,
        "d": 0.0214,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.8357,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.8429,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8571,
        "d": 0.0321,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8893,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.8929,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8964,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9071,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9143,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.9214,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.95,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9571,
        "d": 0.0214,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9786,
        "d": 0.008,
        "m": 78,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-bach-air-on-g-string.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 100,
    "year": "ca. 1731",
    "eraOrStyle": "巴洛克不朽抒情咏叹调 · Iconic Baroque Aria",
    "detailedIntro": "《咏叹调》原为巴赫《D 大调第三管弦乐组曲》（BWV 1068，约 1731 年）第二乐章，十九世纪德国小提琴家威廉密（August Wilhelmj）将其移调至 C 大调单用 G 弦演奏后遂以“G 弦上的咏叹调”闻名天下。本谱完整收录 Mutopia 开源典藏的原调 D 大调第一小提琴声部（149 个音符）：高悬的长音如天穹浮云般舒展，继而化作柔美的十六分与三十二分音符级进叹息，是小提琴歌唱性运弓的最高典范。",
    "detailedIntroEn": "Originally scored in radiant D major as the second movement of J. S. Bach’s Orchestral Suite No. 3 (BWV 1068, ca. 1731)—and later nicknamed “Air on the G String” after August Wilhelmj’s famous C-major transcription—this authentic Violin I part spins one of music’s most serene melodies across long suspended ties and sighing ornamental resolutions.",
    "practiceTips": [
      "开篇长音切忌一口气用光弓长：前两拍极省弓速静静托住，随着跨小节挂留音和声色彩变化再注入温暖渐强与柔和揉弦。",
      "在弓尖与弓根换弓瞬间用手指与手腕柔顺缓冲，做到听不出任何换弓折痕的“无尽长弓”。",
      "十六分与三十二分经过音群要从容不迫地嵌在慢四拍脉搏里，如同深呼吸后的自然倾诉。"
    ],
    "practiceTipsEn": [
      "Conserve bow speed carefully at the start of tied whole notes, blooming with warm vibrato into harmonic suspensions before resolving gently.",
      "Cushion frog and tip bow changes with supple finger flexibility to sustain a seamless, unbroken vocal line.",
      "Place ornamental sixteenth- and thirty-second-note turns unhurriedly inside the slow 4/4 pulse without rushing cadences."
    ]
  },
  {
    "id": "vcl-bach-bwv1041-1-allegro",
    "slug": "bach-violin-concerto-a-minor-bwv1041-1-violin",
    "instrument": "violin",
    "titleZh": "a 小调第一小提琴协奏曲 BWV 1041：第一乐章 快板",
    "titleEn": "Violin Concerto in A Minor, BWV 1041: I. [Allegro moderato]",
    "composer": "约翰·塞巴斯蒂安·巴赫 J. S. Bach",
    "category": "classical",
    "difficulty": 7,
    "difficultyLabel": "7 级",
    "bpm": 96,
    "tempoMarking": "Allegro moderato",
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
    "totalBeats": 342,
    "noteCount": 1076,
    "description": "每位小提琴学子步入巴赫协奏曲殿堂的必修经典：2/4 拍严整刚健的全奏主题与独奏小提琴绵延穿梭的十六分音符复调走句交相辉映。",
    "techniqueFocus": [
      "巴洛克协奏曲扎实宽广的分弓（Détaché）核心发音",
      "独奏插段第 1 至第 4 把位顺畅换把与跨弦分解和弦",
      "全奏（Tutti）果断重音与独奏（Solo）柔韧歌唱线条的角色切换"
    ],
    "accentColor": "#b45309",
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
        "m": 73,
        "h": 1
      },
      {
        "s": 0.0422,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0552,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0714,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.0844,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.1266,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.1396,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.1558,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1688,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.211,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.224,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.2403,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.2532,
        "d": 0.0292,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.2955,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.3084,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.3247,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.3377,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.3539,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.3669,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.3831,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3961,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4123,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4253,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4416,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4545,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.4708,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4838,
        "d": 0.008,
        "m": 74,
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
        "m": 77,
        "h": 1
      },
      {
        "s": 0.5292,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.5519,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5844,
        "d": 0.008,
        "m": 56,
        "h": 1
      },
      {
        "s": 0.6006,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.6136,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.6299,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.6429,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.6591,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.6721,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.6883,
        "d": 0.008,
        "m": 61,
        "h": 1
      },
      {
        "s": 0.7013,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.7175,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.7305,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.7468,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.7597,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.776,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.789,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8019,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.8149,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.8344,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.8474,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8636,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.8766,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8929,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.9042,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.9188,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9351,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.9513,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.9643,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9805,
        "d": 0.008,
        "m": 68,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-bach-bwv1041-1-allegro.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 95,
    "year": "ca. 1730",
    "eraOrStyle": "巴洛克独奏小提琴协奏曲 · Baroque Violin Concerto",
    "detailedIntro": "巴赫《a 小调小提琴协奏曲》（BWV 1041）沿用维瓦尔第创立的巴洛克“全奏回旋（Ritornello）”协奏曲架构，并将其注入深沉绵密的德国对位逻辑。第一乐章在沉稳的 2/4 拍中进行（全谱 1,076 个音符），独奏小提琴既要与乐队齐奏铿锵有力的八分音符主部动机，又要在独奏插段中以大跨度跳进与模进展开扣人心弦的戏剧对话。",
    "detailedIntroEn": "Adopting Vivaldi’s Baroque ritornello design while infusing it with dense contrapuntal rigor, the opening 2/4 movement of Bach’s Violin Concerto in A Minor (BWV 1041, 1,076 notes) alternates stern tutti motifs with sweeping solo episodes across positions I through IV.",
    "practiceTips": [
      "开篇八分音符主题宜用有分量而不死硬的巴洛克宽分弓演奏，切勿拉成干瘪短促的现代跳弓。",
      "独奏登场时（高音 E5 长音接下行叹息）音色立即转为丰满圆润的歌唱线条，突显独奏家与乐队全奏的对话层次。",
      "连续跨弦模进十六分音符段落先固定左手把位指距，避免换把途中牵动右手过弦节奏不稳。"
    ],
    "practiceTipsEn": [
      "Articulate the opening eighth-note ritornello with resonant, weighted Baroque détaché rather than clipped modern staccato.",
      "Shift immediately to a singing, expressive cantabile character upon the solo entrance on E5 to contrast solo episodes against tutti pillars.",
      "Anchor left-hand finger frames cleanly through sequential sixteenth-note modulations so string crossings remain rhythmically rock-solid."
    ]
  },
  {
    "id": "vcl-bach-bwv1041-2-andante",
    "slug": "bach-violin-concerto-a-minor-bwv1041-2-andante-violin",
    "instrument": "violin",
    "titleZh": "a 小调第一小提琴协奏曲 BWV 1041：第二乐章 行板",
    "titleEn": "Violin Concerto in A Minor, BWV 1041: II. Andante",
    "composer": "约翰·塞巴斯蒂安·巴赫 J. S. Bach",
    "category": "classical",
    "difficulty": 7,
    "difficultyLabel": "7 级",
    "bpm": 52,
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
    "pickupBeats": 0,
    "totalBeats": 168,
    "noteCount": 453,
    "description": "建立在庄严 C 大调固定低音（Ostinato）之上的冥想行板，独奏小提琴以飘逸的三十二分音符华彩长线条翱翔于沉稳低音脉搏之上。",
    "techniqueFocus": [
      "长连弓三十二分音符花奏的绵滑气息与指尖均匀度",
      "C 大调向关系小调频繁转调时的半音色彩微调",
      "跨小节延留长音渐强汇入装饰走句的自然揉弦衔接"
    ],
    "accentColor": "#d97706",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.0079,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.0159,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.0238,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.0357,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.0437,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.0754,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.0833,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.0952,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.1032,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.1111,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.119,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.131,
        "d": 0.0159,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.1508,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1587,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.1706,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.1786,
        "d": 0.0159,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1984,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.2063,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.2183,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.2262,
        "d": 0.0089,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.2381,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.246,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2698,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2778,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.2857,
        "d": 0.0278,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.3175,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.3413,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.3611,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.369,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.381,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.3889,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.4018,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.4226,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.4365,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.4444,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.4524,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.4603,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.4722,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.6667,
        "d": 0.0992,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.7698,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.7778,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7897,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.7976,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.8056,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.8175,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.8254,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.8333,
        "d": 0.0278,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.8651,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.877,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8849,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8929,
        "d": 0.0159,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9127,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.9246,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.9325,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9405,
        "d": 0.0159,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9603,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.9722,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.9802,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.9881,
        "d": 0.008,
        "m": 67,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-bach-bwv1041-2-andante.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 91,
    "year": "ca. 1730",
    "eraOrStyle": "巴洛克固定低音抒情慢乐章 · Ostinato Baroque Andante",
    "detailedIntro": "BWV 1041 第二乐章 C 大调《行板》采用巴洛克帕萨卡利亚式的固定低音结构：在乐队低弦不断重复的半小节庄重音型之上，独奏小提琴自由舒展出长达 453 个音符的冥想宣叙旋律。绵延的延留长音与行云流水般的三十二分音符音阶花奏交融无间，营造出超凡脱俗的静谧光辉。",
    "detailedIntroEn": "Set in luminous C major over a recurring ostinato bass motto, the Andante of BWV 1041 lets the solo violin soar freely across 453 expressive notes. Sustained suspended tones dissolve organically into delicate thirty-second-note cantabile melismas.",
    "practiceTips": [
      "心里始终默唱低音部沉稳的八分音符固定音型脉搏，使独奏部自由华丽的装饰走句稳稳扎根在节拍网格里。",
      "长音起奏从柔和弱音（p）渐次推暖，在进入三十二分音符连线时预留充足弓长，避免弓尾局促挤压。",
      "换把多采用顺着连弓气息的巴洛克洁净换位，避免拖泥带水的滑音破坏圣洁质感。"
    ],
    "practiceTipsEn": [
      "Keep the steady ostinato eighth-note pulse alive internally so florid solo thirty-second-note flights never lose rhythmic poise.",
      "Bloom gently through sustained tied notes while saving ample bow length for the ensuing slurred melismas.",
      "Execute upper-position shifts cleanly within slurs without heavy portamento to preserve Baroque transparency."
    ]
  },
  {
    "id": "vcl-bach-bwv1041-3-allegro-assai",
    "slug": "bach-violin-concerto-a-minor-bwv1041-3-allegro-assai-violin",
    "instrument": "violin",
    "titleZh": "a 小调第一小提琴协奏曲 BWV 1041：第三乐章 甚快板",
    "titleEn": "Violin Concerto in A Minor, BWV 1041: III. Allegro assai",
    "composer": "约翰·塞巴斯蒂安·巴赫 J. S. Bach",
    "category": "classical",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 118,
    "tempoMarking": "Allegro assai",
    "timeSignature": {
      "numerator": 9,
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
    "totalBeats": 633.5,
    "noteCount": 1247,
    "description": "罕见而热烈的 9/8 拍吉格赋格风终曲（1,247 个音符），在高潮独奏华彩处以惊艳的空弦 E 持续跨弦琶音掀起全场高潮。",
    "techniqueFocus": [
      "9/8 拍每小节三大拍的旋转舞曲动能与十六分音符清晰颗粒",
      "高潮段 E 弦空弦与 A、D 弦高速交替（Bariolage）的右手腕过弦特技",
      "赋格化全奏主题切入独奏高把位模进的敏捷把位衔接"
    ],
    "accentColor": "#b45309",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.0213,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0479,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.0957,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.117,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1436,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1702,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.1888,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2048,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.2207,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2473,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.2606,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2766,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.2979,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.3138,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.3298,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3484,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.3644,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.3777,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.3883,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.4016,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.4149,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4282,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4415,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.4574,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.4734,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.4867,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.5027,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.5186,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.5319,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5479,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5638,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5745,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5904,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6064,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6197,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.6356,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.6516,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.6649,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6809,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6968,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7128,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7261,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.742,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.758,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.7713,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7872,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8032,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8138,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8298,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8457,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.859,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.875,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.891,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.9043,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9202,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9362,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9495,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.9654,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.9814,
        "d": 0.008,
        "m": 80,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-bach-bwv1041-3-allegro-assai.json",
    "maxPolyphony": 3,
    "chordCount": 3,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 93,
    "year": "ca. 1730",
    "eraOrStyle": "巴洛克吉格风协奏终曲 · Fugato Gigue Concerto Finale",
    "detailedIntro": "BWV 1041 终乐章《甚快板》巧妙融合了意大利协奏曲、巴洛克吉格舞曲（9/8 拍）与赋格对位三重元素，全谱共 1,247 个音符。在尾声高潮前的著名独奏插段中，小提琴突然展开横跨 E、A、D 三弦的飞速空弦交替琶音（Bariolage），闪烁的持续高音 E 与不断爬升的和声低音碰撞出令人屏息的炫技火花。",
    "detailedIntroEn": "Fusing 9/8 Gigue momentum with fugal ritornello entries across 1,247 notes, the Allegro assai finale of BWV 1041 culminates in a thrilling solo bariolage episode where rapid string crossings against the open E string ignite dazzling contrapuntal electricity.",
    "practiceTips": [
      "按 9/8 拍每小节三个附点四分音符大拍来组织运弓重心，重音轻盈点在每组三拍之首，展现吉格舞曲的旋转张力。",
      "练习高潮跨弦琶音（Bariolage）时切忌整个右肩上下颠簸，把过弦动作浓缩在手腕与前臂微旋之中。",
      "高速十六分音符连线后的八分音符要用短促有弹性的弓速及时收弓，保持弓段始终处于中弓舒适区。"
    ],
    "practiceTipsEn": [
      "Group the 9/8 meter into three buoyant dotted-quarter beats per bar so the Gigue pulse whirls forward effortlessly.",
      "Confine the climactic open-E bariolage string crossings to compact wrist and forearm rotation rather than shoulder pumping.",
      "Recover bow position crisply on eighth notes following fast sixteenth-note slurs to stay centered near the middle of the stick."
    ]
  },
  {
    "id": "vcl-bach-bwv1042-1-allegro",
    "slug": "bach-violin-concerto-e-major-bwv1042-1-allegro-violin",
    "instrument": "violin",
    "titleZh": "E 大调第二小提琴协奏曲 BWV 1042：第一乐章 快板",
    "titleEn": "Violin Concerto in E Major, BWV 1042: I. Allegro",
    "composer": "约翰·塞巴斯蒂安·巴赫 J. S. Bach",
    "category": "classical",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 106,
    "tempoMarking": "Allegro",
    "timeSignature": {
      "numerator": 2,
      "denominator": 2
    },
    "keySignature": {
      "tonic": "E",
      "mode": "major",
      "sharps": 4,
      "labelZh": "E 大调 (4♯)",
      "labelEn": "E Major (4♯)"
    },
    "pickupBeats": 0,
    "totalBeats": 695,
    "noteCount": 2455,
    "description": "号角般灿烂的 E 大调三和弦开篇（全曲 2,455 个音符、28 处双音与和弦），以宽博的三部再现结构展现出阳光奔放的协奏巨匠气魄。",
    "techniqueFocus": [
      "开篇大三和弦三个干脆利落的号角式槌弓起奏",
      "E 大调四升号调性在高把位快速十六分音符走句中的明亮音准",
      "中段转入升 c 小调抒情双音与分解和弦插部的细腻音色反差"
    ],
    "accentColor": "#eab308",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.0147,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.0294,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.0412,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.0559,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.0676,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0853,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1029,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1176,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.1353,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.15,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1676,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.1853,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.2,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2176,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2324,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.25,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.2647,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2824,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.3,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3147,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.3324,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.3471,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3647,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.3824,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.3971,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4147,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4294,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.4471,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.4618,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.4794,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.4971,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.5118,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.5294,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.5471,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.5676,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.5853,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6176,
        "d": 0.0118,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6441,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.6647,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.6882,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7059,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.7294,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7471,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.7618,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7765,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.7941,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8088,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.8235,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8441,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.8559,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.8706,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.8824,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.9,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.9147,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.9294,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9412,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.9588,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.9765,
        "d": 0.008,
        "m": 59,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-bach-bwv1042-1-allegro.json",
    "maxPolyphony": 3,
    "chordCount": 28,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 95,
    "year": "ca. 1730",
    "eraOrStyle": "巴洛克辉煌独奏协奏曲 · Radiant Baroque Concerto",
    "detailedIntro": "如果说《a 小调协奏曲》深沉内敛，那么《E 大调第二小提琴协奏曲》（BWV 1042）首乐章《快板》便是阳光普照的盛大庆典。开篇三个斩钉截铁的 E 大调主三和弦音如庆典号角般划破长空，整章采用罕见的巴洛克大型三部返始（Da Capo）架构，完整收录 2,455 个音符与 28 处真实双音和弦。",
    "detailedIntroEn": "Launching with three jubilant triad strokes that ring like festive fanfares, the opening Allegro of Bach’s Violin Concerto in E Major (BWV 1042) spans an expansive Da Capo concerto architecture across 2,455 notes and 28 authentic multi-stop chords.",
    "practiceTips": [
      "起首三个四分音符（E—升 G—B）要在弓根至中弓做出饱满而有弹性的共鸣顿挫，为全曲定下昂扬自信的基调。",
      "中段进入升 c 小调与多处挂留双音时，立刻柔化触弦边缘并拉宽弓幅，与首尾段辉煌的号角性格形成鲜明对比。",
      "注意四个升号调性中升 D（导音）与升 G（大三音）的明亮倾向，借空弦 E 与 B 音共鸣保持通透光泽。"
    ],
    "practiceTipsEn": [
      "Deliver the three opening E-major triad strokes with ringing, buoyant authority in the lower half of the bow.",
      "Soften bow attacks and widen singing strokes during the central C-sharp-minor and double-stop episodes for vivid structural contrast.",
      "Keep G-sharps and D-sharps luminously tuned against open E resonance throughout rapid upper-position passagework."
    ]
  },
  {
    "id": "vcl-bach-bwv1042-2-adagio",
    "slug": "bach-violin-concerto-e-major-bwv1042-2-adagio-violin",
    "instrument": "violin",
    "titleZh": "E 大调第二小提琴协奏曲 BWV 1042：第二乐章 柔板",
    "titleEn": "Violin Concerto in E Major, BWV 1042: II. Adagio",
    "composer": "约翰·塞巴斯蒂安·巴赫 J. S. Bach",
    "category": "classical",
    "difficulty": 7,
    "difficultyLabel": "7 级",
    "bpm": 44,
    "tempoMarking": "Adagio e piano sempre",
    "timeSignature": {
      "numerator": 3,
      "denominator": 4
    },
    "keySignature": {
      "tonic": "C#",
      "mode": "minor",
      "sharps": 4,
      "labelZh": "升 C 小调 (4♯)",
      "labelEn": "C♯ Minor (4♯)"
    },
    "pickupBeats": 0,
    "totalBeats": 134,
    "noteCount": 478,
    "description": "升 c 小调“始终柔弱（piano sempre）”的深沉悲歌，独奏小提琴从低音持续长音缓缓升起，在 3/4 拍固定低音之上倾诉动人心魄的哀思。",
    "techniqueFocus": [
      "升 c 小调超长延留音从无声渐强浮现（Messa di voce）的极细控弓",
      "标记“始终轻柔”语境下的微弱音量穿透力与指腹暖揉弦",
      "3/4 拍沉重慢步调中三十二分音符叹息音型的分拍精准度"
    ],
    "accentColor": "#ca8a04",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.0107,
        "d": 0.008,
        "m": 87,
        "h": 1
      },
      {
        "s": 0.0214,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.0429,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.0571,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.0786,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.0929,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.1,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1214,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1286,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.15,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1786,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.1929,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.2071,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.2143,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.2357,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.25,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.2714,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.2857,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.35,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.3571,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.3786,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3857,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.4071,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4214,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.4357,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.45,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4643,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4786,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4929,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.5071,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.525,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.5357,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5536,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5643,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.5857,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.5964,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6143,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.6393,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.65,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.6714,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6857,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.7,
        "d": 0.0143,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.7286,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.7429,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.7643,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.7786,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.8107,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8214,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8357,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8571,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.8679,
        "d": 0.008,
        "m": 71,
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
        "m": 80,
        "h": 1
      },
      {
        "s": 0.9143,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.9357,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.95,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.9643,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.9786,
        "d": 0.008,
        "m": 76,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-bach-bwv1042-2-adagio.json",
    "maxPolyphony": 2,
    "chordCount": 2,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 91,
    "year": "ca. 1730",
    "eraOrStyle": "巴洛克帕萨卡利亚悲歌 · Baroque Passacaglia Lament",
    "detailedIntro": "BWV 1042 第二乐章升 c 小调《柔板》与前后两个辉煌的 E 大调快板形成惊心动魄的明暗反差。巴赫在谱首特别注明“Adagio e piano sempre”（柔板且始终轻柔）：伴随低弦庄严沉重的帕萨卡利亚主题，独奏小提琴往往以一个长达数拍的单音静静渗入和声深处，继而化作凄美绝伦的半音攀升与叹息（共 478 个音符）。",
    "detailedIntroEn": "Marked “Adagio e piano sempre” in dark C-sharp minor, the slow movement of Bach’s E-major Concerto (BWV 1042, 478 notes) unfolds as a haunting 3/4 passacaglia lament. Solo entrances emerge imperceptibly out of long sustained tones before blossoming into poignant chromatic arabesques.",
    "practiceTips": [
      "每次独奏以长音进入时采用巴洛克“Messa di voce”技法：极轻起弓，在持续拍中缓缓推暖音量与揉弦，再柔顺融进后续旋律。",
      "升 c 小调缺少自然空弦辅助共鸣，更需依靠左手扎实按弦与精准的纯律半音（升 B 导音紧靠升 C）来维持音色温度。",
      "保持全曲内敛克制的室内乐呼吸，切勿因情绪激动破坏“始终轻柔”的幽邃意境。"
    ],
    "practiceTipsEn": [
      "Shape long solo entrances with subtle messa di voce swells, emerging softly from stillness before blooming into melodic motion.",
      "Because C-sharp minor offers few open-string resonances, rely on centered fingertip weight and tight B-sharp leading tones for warmth.",
      "Honor Bach’s “piano sempre” marking with intimate, focused bow contact rather than overt operatic fortissimos."
    ]
  },
  {
    "id": "vcl-bach-bwv1042-3-allegro-assai",
    "slug": "bach-violin-concerto-e-major-bwv1042-3-allegro-assai-violin",
    "instrument": "violin",
    "titleZh": "E 大调第二小提琴协奏曲 BWV 1042：第三乐章 甚快板",
    "titleEn": "Violin Concerto in E Major, BWV 1042: III. Allegro assai",
    "composer": "约翰·塞巴斯蒂安·巴赫 J. S. Bach",
    "category": "classical",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 120,
    "tempoMarking": "Allegro assai",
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
    "pickupBeats": 0,
    "totalBeats": 240,
    "noteCount": 906,
    "description": "轻捷欢腾的 3/8 拍回旋曲式终章（906 个音符、16 处双音），主部舞曲五次凯旋重现，独奏插部随着音程飞跃一路推向炫目三十二分音符顶点。",
    "techniqueFocus": [
      "3/8 拍“一小节一大拍”的轻灵舞曲脉冲与分弓弹性",
      "四个独奏插部从八分音符、十六分跨弦直至最终三十二分音符急流的逐级提速控制",
      "E 大调高把位大跨度跳弦与 16 处双音支点的干净咬字"
    ],
    "accentColor": "#eab308",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.0156,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.026,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0391,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.0521,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.0625,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.0781,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0911,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.1042,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.1198,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.1432,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.1615,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.1849,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.2031,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.2214,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2396,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.2578,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.2786,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.3125,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.3307,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.349,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3672,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3854,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4063,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.4401,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4583,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4844,
        "d": 0.0156,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5156,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5286,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5404,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5521,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.5651,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.582,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5938,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6068,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.6198,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6302,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.6445,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.6589,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6745,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.6914,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.7057,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.7188,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.7344,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7526,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.7656,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.7839,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.7969,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.8151,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8268,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.8385,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.8516,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.8646,
        "d": 0.013,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.8906,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.9063,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.9219,
        "d": 0.008,
        "m": 58,
        "h": 1
      },
      {
        "s": 0.9453,
        "d": 0.008,
        "m": 61,
        "h": 1
      },
      {
        "s": 0.957,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.9688,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.9844,
        "d": 0.008,
        "m": 68,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-bach-bwv1042-3-allegro-assai.json",
    "maxPolyphony": 2,
    "chordCount": 16,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 92,
    "year": "ca. 1730",
    "eraOrStyle": "巴洛克回旋舞曲终章 · Baroque Rondeau Finale",
    "detailedIntro": "BWV 1042 第三乐章《甚快板》采用与《第三无伴奏组曲》加沃特异曲同工的法国回旋曲（Rondeau）结构：欢欣明朗的十六小节 3/8 拍全奏舞曲首尾五次登场，中间夹着四段难度层层加码的独奏炫技插段，直至第四插段引爆疾风般的三十二分音符飞奔（全谱 906 个音符、16 处双音），在喜悦巅峰洒脱收束。",
    "detailedIntroEn": "Cast in a sparkling 3/8 French Rondeau form across 906 notes and 16 double stops, the Allegro assai finale of BWV 1042 brings back its sunny sixteen-bar refrain five times while escalating solo episodes from agile string crossings to dazzling thirty-second-note fireworks.",
    "practiceTips": [
      "从开篇第一小节起便确立能够容纳最后一段“三十二分音符插部”的合理速度，切忌开头起得过快导致终段失控。",
      "3/8 拍主部旋律按每四小节一个轻巧舞步呼吸，减少不必要的弓压以保持香槟气泡般的灵动感。",
      "第三、四插部跨弦与高速音阶跑动时保持右肘角度预判准确，让高音 E 弦音质清亮不发飘。"
    ],
    "practiceTipsEn": [
      "Choose an opening 3/8 tempo poised enough to accommodate the blazing thirty-second-note fourth episode cleanly.",
      "Phrase the sixteen-bar Rondeau refrain in buoyant four-measure dance gestures with light, sparkling bow strokes.",
      "Anticipate string-crossing planes smoothly in the late solo episodes so upper-register E-string runs stay crystalline."
    ]
  },
  {
    "id": "vcl-bach-bwv1043-1-vivace",
    "slug": "bach-double-violin-concerto-bwv1043-1-vivace-violin",
    "instrument": "violin",
    "titleZh": "d 小调双小提琴协奏曲 BWV 1043：第一乐章 活板（第一独奏小提琴）",
    "titleEn": "Concerto for Two Violins in D Minor, BWV 1043: I. Vivace (Solo Violin I)",
    "composer": "约翰·塞巴斯蒂安·巴赫 J. S. Bach",
    "category": "classical",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 100,
    "tempoMarking": "Vivace",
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
    "totalBeats": 336,
    "noteCount": 860,
    "description": "巴洛克协奏曲皇冠上的明珠：收录《d 小调双小提琴协奏曲》第一独奏小提琴声部（860 个音符），以扣人心弦的切分赋格主题与高把位华彩对位震撼人心。",
    "techniqueFocus": [
      "跨小节切分延留音与十六分音符爆发走句的节奏咬合",
      "d 小调第 1 至第 4 把位快速音程跳进与半音转调音准",
      "复调对位中主奏声部与伴随对题声部的音量收放意识"
    ],
    "accentColor": "#991b1b",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.0094,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0219,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.0344,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.0469,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.0594,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0719,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.0844,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.0969,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.1094,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.1219,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.15,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.1625,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.175,
        "d": 0.0281,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.2125,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.225,
        "d": 0.0281,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.2594,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2719,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2969,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.3094,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3219,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3344,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.3469,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.3594,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.3719,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3844,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.3969,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.4094,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.4219,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.4437,
        "d": 0.008,
        "m": 74,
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
        "m": 67,
        "h": 1
      },
      {
        "s": 0.5156,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.5281,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.5406,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.5531,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5656,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.5781,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5906,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.6031,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.6156,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6563,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6875,
        "d": 0.0187,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.725,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.7375,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.75,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.7594,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.7719,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.7844,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7969,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8094,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8344,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.8562,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.8812,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.9031,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.9187,
        "d": 0.0094,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.9375,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.95,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.9625,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.975,
        "d": 0.008,
        "m": 62,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-bach-bwv1043-1-vivace.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 96,
    "year": "ca. 1730",
    "eraOrStyle": "巴洛克复调双协奏曲经典 · Iconic Baroque Double Concerto",
    "detailedIntro": "巴赫《d 小调双小提琴协奏曲》（BWV 1043）是世界音乐史上最伟大的弦乐重奏协奏曲之一。首乐章《活板》以凌厉的赋格呈示起笔，两把独奏小提琴随即便以柔美而富有张力的跨拍切分新主题交替追逐、彼此缠绕。本谱完整呈现 Mutopia 原谱第一独奏小提琴（Violino concertato I）声部全部 860 个音符。",
    "detailedIntroEn": "Among the most beloved concertos of the Baroque era, J. S. Bach’s Concerto for Two Violins in D Minor (BWV 1043) opens with a taut fugal Vivace. This authentic Solo Violin I (Violino concertato I) part (860 notes) pairs driving sixteenth-note passagework with soaring syncopated cantabile dialogues.",
    "practiceTips": [
      "独奏著名的抒情切分副题登场时，在跨小节连音中做出细微的腹式渐强，凸显切分音打破常规强拍的律动张力。",
      "当本声部奏长音或分解伴奏音型（此时第二独奏声部正呈示主旋律）时，主动收敛弓压退居室内乐倾听位置。",
      "快速十六分音符大跳音程注意左手手指保留作支点，确保 d 小调与 a 小调转调段落粒粒铿锵。"
    ],
    "practiceTipsEn": [
      "Lean expressively into the tied syncopated solo theme so its cross-barline suspension glows against the steady 4/4 pulse.",
      "Drop dynamically to a supportive chamber texture whenever Solo Violin I weaves accompaniment figures beneath Violin II’s thematic entries.",
      "Keep anchor fingers down across wide sixteenth-note leaps to maintain crisp intonation through D-minor and A-minor modulations."
    ]
  },
  {
    "id": "vcl-bach-bwv1043-2-largo",
    "slug": "bach-double-violin-concerto-bwv1043-2-largo-violin",
    "instrument": "violin",
    "titleZh": "d 小调双小提琴协奏曲 BWV 1043：第二乐章 不太慢的广板（第一独奏小提琴）",
    "titleEn": "Concerto for Two Violins in D Minor, BWV 1043: II. Largo ma non tanto (Solo Violin I)",
    "composer": "约翰·塞巴斯蒂安·巴赫 J. S. Bach",
    "category": "classical",
    "difficulty": 7,
    "difficultyLabel": "7 级",
    "bpm": 48,
    "tempoMarking": "Largo ma non tanto",
    "timeSignature": {
      "numerator": 12,
      "denominator": 8
    },
    "keySignature": {
      "tonic": "F",
      "mode": "major",
      "sharps": -1,
      "labelZh": "F 大调 (1♭)",
      "labelEn": "F Major (1♭)"
    },
    "pickupBeats": 0,
    "totalBeats": 283.5,
    "noteCount": 575,
    "description": "古典音乐史上最温柔圣洁的慢乐章之一：F 大调 12/8 拍绵延摇曳的长线条（575 个音符），如春风拂水般在舒缓长弓中静静流淌。",
    "techniqueFocus": [
      "12/8 拍“不太慢的广板”四大拍流动脉搏与悠长连弓控制",
      "跨拍延留音向十六分音符花奏自然过渡的无缝换弓",
      "F 大调、C 大调与 d 小调色彩流转中的甜美揉弦表现"
    ],
    "accentColor": "#b91c1c",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.0132,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.0132,
        "d": 0.0132,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0395,
        "d": 0.0526,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.1053,
        "d": 0.0132,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.1316,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.1447,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.1579,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.1645,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.1776,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.1908,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.2039,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.2171,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.2303,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.2368,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.25,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.2632,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.2763,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.2895,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.3026,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.3092,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.3289,
        "d": 0.0132,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.3684,
        "d": 0.0132,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3947,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.4079,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.4211,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4276,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.4408,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.4539,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.4671,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.4803,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4934,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.5,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5132,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5263,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.5395,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.5526,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5658,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5724,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.5855,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5987,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6118,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.625,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.6382,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.6447,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6579,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.6711,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.6842,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6974,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.7105,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.7171,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.7303,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.75,
        "d": 0.0132,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7763,
        "d": 0.0132,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.8289,
        "d": 0.0132,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.8553,
        "d": 0.0132,
        "m": 58,
        "h": 1
      },
      {
        "s": 0.8684,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.8816,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.8947,
        "d": 0.0132,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.9211,
        "d": 0.0132,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9474,
        "d": 0.0132,
        "m": 65,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-bach-bwv1043-2-largo.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 95,
    "year": "ca. 1730",
    "eraOrStyle": "巴洛克天籁抒情慢乐章 · Sublime Baroque Largo",
    "detailedIntro": "BWV 1043 第二乐章 F 大调《不太慢的广板》（Largo ma non tanto）被公认为巴赫器乐抒情艺术的至高境界：乐队退化为轻柔如呼吸般的和弦衬底，全把舞台交给独奏小提琴在 12/8 拍田园韵律中编织永不停息的金色长线。本谱完整收录第一独奏小提琴声部全部 575 个音符。",
    "detailedIntroEn": "Universally revered among Bach’s supreme lyrical creations, the F-major 12/8 Largo ma non tanto of the Double Concerto (BWV 1043, Solo Violin I, 575 notes) spins an endless, luminous cantilena of suspended long tones and gentle sixteenth-note arabesques.",
    "practiceTips": [
      "谨记谱首“ma non tanto（不太慢）”提示：按每小节四个舒缓流动的附点四分音符大拍行进，避免拖得过于凝滞而失掉歌唱呼吸。",
      "跨拍连线长音在进入下行十六分音符时保持弓速平稳均匀，让每个经过音都饱满温润而不仓促滑过。",
      "揉弦宜连续、柔和而不过分宽大，追求纯净清澈的巴洛克室内乐光泽。"
    ],
    "practiceTipsEn": [
      "Observe “ma non tanto” by feeling four gently flowing dotted-quarter pulses per 12/8 bar so the long melody never stagnates.",
      "Maintain steady, unhurried bow speed as tied sustained notes blossom into descending sixteenth-note turns.",
      "Use warm, continuous, moderately narrow vibrato to preserve radiant Baroque chamber purity."
    ]
  },
  {
    "id": "vcl-bach-bwv1043-3-allegro",
    "slug": "bach-double-violin-concerto-bwv1043-3-allegro-violin",
    "instrument": "violin",
    "titleZh": "d 小调双小提琴协奏曲 BWV 1043：第三乐章 快板（第一独奏小提琴）",
    "titleEn": "Concerto for Two Violins in D Minor, BWV 1043: III. Allegro (Solo Violin I)",
    "composer": "约翰·塞巴斯蒂安·巴赫 J. S. Bach",
    "category": "classical",
    "difficulty": 9,
    "difficultyLabel": "9 级",
    "bpm": 108,
    "tempoMarking": "Allegro",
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
    "totalBeats": 460.5,
    "noteCount": 1403,
    "description": "疾风骤雨般的 3/4 拍终乐章（1,403 个音符、86 处爆发力十足的三音与双音和弦），以震撼的连续多音和弦斩奏与飞速三连音掀起戏剧风暴。",
    "techniqueFocus": [
      "86 处连续三音与双音柱式和弦在快速 3/4 拍中的果断折奏",
      "十六分音符跑动、三连音连弓与切分重音之间的高速切换",
      "d 小调高把位密集模进中的左右手爆发力与精准协同"
    ],
    "accentColor": "#991b1b",
    "previewNotes": [
      {
        "s": 0.0058,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.0174,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.0349,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.0465,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.064,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0814,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.093,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.1105,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1221,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.1395,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.157,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1686,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.186,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.1977,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.2151,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.2326,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.2442,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.2616,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2936,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.3169,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.3343,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3634,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3779,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3924,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.407,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4244,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.439,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4535,
        "d": 0.008,
        "m": 88,
        "h": 1
      },
      {
        "s": 0.4767,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.4913,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.5087,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.5233,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.5378,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.5523,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.5669,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.5843,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.5988,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6134,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6279,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.6424,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.6599,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.6744,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.689,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.7035,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.7384,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.7791,
        "d": 0.0116,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.811,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.8314,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8411,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.8547,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.8702,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.8808,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.8973,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.907,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.9186,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.936,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.9457,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.9593,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.9729,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.9826,
        "d": 0.008,
        "m": 74,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-bach-bwv1043-3-allegro.json",
    "maxPolyphony": 2,
    "chordCount": 86,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 93,
    "year": "ca. 1730",
    "eraOrStyle": "巴洛克戏剧性协奏终曲 · Dramatic Baroque Concerto Finale",
    "detailedIntro": "BWV 1043 第三乐章《快板》一扫第二乐章的温婉静谧，重返紧迫激昂的 d 小调 3/4 拍。全谱第一独奏小提琴包含 1,403 个音符，尤其在中后段著名的和弦华彩插部中，独奏家需一口气连续劈奏数十组铿锵有力的三音与双音和弦（全曲多达 86 处多音和弦），戏剧张力堪比维瓦尔第《夏》之暴风雨。",
    "detailedIntroEn": "Returning to urgent 3/4 D minor across 1,403 notes, the Allegro finale of Bach’s Double Concerto (BWV 1043, Solo Violin I) unleashes fiery sixteenth-note imitations, swirling triplets, and dramatic solo episodes packed with 86 emphatic double- and triple-stop chords.",
    "practiceTips": [
      "面对著名的连续三音和弦插段，使用靠近弓根下半弓的紧凑折弓，靠大臂自然重量拉透低中弦并迅速弹向顶音，切勿僵死压弦。",
      "十六分音符模进切入三连音连弓时严守四分音符底拍恒定，防止三连音因连弓惯性越拉越快。",
      "切分延留音处用弓速制造锐利的和声张力重音，突出终乐章紧凑凌厉的戏剧冲突。"
    ],
    "practiceTipsEn": [
      "Execute the famous bursts of consecutive triple stops in the lower half of the bow with crisp, resonant arm weight rather than stiff vertical crunch.",
      "Hold the underlying quarter-note beat rock-steady when driving sixteenth-note runs pivot suddenly into slurred triplets.",
      "Accent tied syncopations with quick bow-speed impulses to heighten the finale’s urgent contrapuntal drama."
    ]
  },
  {
    "id": "vcl-bach-gounod-ave-maria",
    "slug": "bach-gounod-ave-maria-violin",
    "instrument": "violin",
    "titleZh": "圣母颂（古诺据巴赫 C 大调第一前奏曲谱写）",
    "titleEn": "Ave Maria (Meditation on J. S. Bach’s Prelude No. 1 in C Major, BWV 846)",
    "composer": "巴赫 / 查尔斯·古诺 J. S. Bach / Charles Gounod",
    "category": "classical",
    "difficulty": 4,
    "difficultyLabel": "4 级",
    "bpm": 64,
    "tempoMarking": "Andante semplice",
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
    "totalBeats": 159.7979,
    "noteCount": 475,
    "description": "法国作曲家古诺于 1853 年在巴赫《平均律》第一首 C 大调前奏曲之上即兴谱就的永恒旋律，是磨炼小提琴绵长弓法与高把位圣洁歌唱的挚爱名篇。",
    "techniqueFocus": [
      "慢速 4/4 拍全音符与二分音符长弓的匀速呼吸与饱满核心音色",
      "A 弦与 E 弦第 1 至第 5 把位大音程向上换把的柔和圆润衔接",
      "高潮高音区（G5—A5—C6）渐强绽放时的弓速与揉弦协同"
    ],
    "accentColor": "#eab308",
    "previewNotes": [
      {
        "s": 0.0098,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0196,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.0343,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.0539,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.0686,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.0882,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1029,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1127,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.1373,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1471,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1716,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1814,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.2059,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.2157,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.2304,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.2549,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.2647,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2892,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.299,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.3235,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.3333,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.348,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.3676,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.3824,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.402,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.4167,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.4265,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.451,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.4608,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.4853,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.5,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.5196,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.5343,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.5441,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5686,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5784,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.6029,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.6127,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.6373,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.6471,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.6618,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.6814,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6961,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7157,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.7304,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.7549,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.7647,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7794,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.799,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.8137,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.8333,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.848,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.8578,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8824,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8922,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.9167,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.9265,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.951,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.9608,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.9755,
        "d": 0.008,
        "m": 65,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-bach-gounod-ave-maria.json",
    "maxPolyphony": 3,
    "chordCount": 1,
    "sourceRepo": "GCraftsman/pd-score-corpus",
    "popularityScore": 96,
    "year": "1722 / 1853",
    "eraOrStyle": "巴洛克-浪漫派跨时代抒情经典 · Sacred Romantic Cantilena",
    "detailedIntro": "1853 年，法国浪漫派作曲家查尔斯·古诺首先为小提琴与钢琴写下《巴赫第一前奏曲之冥想曲》（Méditation sur le Premier Prélude de Piano de S. Bach），随后才填入拉丁文《圣母颂》唱词传遍全球——因此小提琴实为这部跨时代名作最初的原版独奏乐器！本谱收录完整 C 大调独奏小提琴旋律声部（105 个音符），从宁静的低声祈祷一路攀升至高音区璀璨的情感顶点。",
    "detailedIntroEn": "Composed in 1853 by Charles Gounod originally for solo violin and piano as “Méditation sur le Premier Prélude de S. Bach” before Latin Ave Maria words were added, this beloved C-major cantilena (105 notes) arches from hushed prayer in first position to a radiant upper-register climax.",
    "practiceTips": [
      "开篇每小节四拍的长音切勿平淡僵直，顺着巴赫底层分解和弦的和声起伏赋予弓速温暖的呼吸波动。",
      "中后段旋律连续跨越五度、六度向上攀升时，提前用导引指轻柔滑向高把位，消除生硬突兀的跳把痕迹。",
      "全曲最高潮冲上高音 A5 与 C6 处，将触弦点微向琴码靠拢并放宽弓速，奏出明亮开阔而绝不刺耳的光辉音色。"
    ],
    "practiceTipsEn": [
      "Breathe subtle bow-speed warmth into the opening whole and half notes to mirror the shifting harmonies of Bach’s underlying C-major Prelude.",
      "Prepare ascending fifth and sixth leaps smoothly with light guide-finger shifts so the vocal line remains unbroken.",
      "Draw the bow slightly closer to the bridge with generous bow speed at the high A5–C6 climax so the tone glows without harshness."
    ]
  },
  {
    "id": "vcl-telemann-fantasia-1-allegro",
    "slug": "telemann-fantasia-1-twv40-14-allegro-violin",
    "instrument": "violin",
    "titleZh": "降 B 大调第一无伴奏小提琴幻想曲 TWV 40:14：第二乐章 快板（赋格）",
    "titleEn": "Fantasia No. 1 in B-Flat Major for Solo Violin, TWV 40:14: II. Allegro",
    "composer": "格奥尔格·菲利普·泰勒曼 Georg Philipp Telemann",
    "category": "classical",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 104,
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
    "totalBeats": 183,
    "noteCount": 624,
    "description": "泰勒曼 1735 年《十二首无伴奏小提琴幻想曲》首曲核心赋格快板，以爽朗明快的降 B 大调三音和弦与双声部模仿对位展现灵巧机智的巴洛克复调魅力。",
    "techniqueFocus": [
      "降 B 大调多音和弦与快速十六分音符走句之间的敏捷切换",
      "二声部赋格对答中主题声部的清晰重音勾勒",
      "第一、二把位降 B、降 E 半音指距的精准稳定"
    ],
    "accentColor": "#0f766e",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.012,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.0331,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.0602,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.0904,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1205,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.1386,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.1536,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.1837,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.1988,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2139,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.2289,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.244,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.256,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.2711,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.2861,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.3012,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.3163,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3313,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.3434,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.3584,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.3735,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.3886,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.4036,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.4187,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.4307,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.4458,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.4608,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.4789,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.503,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.5241,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.5361,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.5542,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5723,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.5904,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6024,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.6265,
        "d": 0.012,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.6386,
        "d": 0.012,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.6506,
        "d": 0.012,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.6627,
        "d": 0.012,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.6747,
        "d": 0.012,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.6988,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.7139,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.7259,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.741,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.756,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.7711,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.7831,
        "d": 0.012,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.7952,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8163,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8343,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.8494,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8645,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.8795,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.8946,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.9066,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.9217,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9337,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.9518,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.9759,
        "d": 0.012,
        "m": 65,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-telemann-fantasia-1-allegro.json",
    "maxPolyphony": 3,
    "chordCount": 59,
    "sourceRepo": "bel28kent/telemann",
    "popularityScore": 86,
    "year": "1735",
    "eraOrStyle": "巴洛克无伴奏幻想曲 · Baroque Solo Violin Fantasia",
    "detailedIntro": "1735 年汉堡出版的泰勒曼《十二首无伴奏小提琴幻想曲》（TWV 40:14–25）是巴洛克时代与巴赫《无伴奏》双峰并峙的独奏小提琴瑰宝。第一幻想曲第二乐章《快板》以神采奕奕的赋格主题开启，泰勒曼用极具小提琴人体工学智慧的双音与三音和弦排布，让一把琴轻松弹出丰满立体的重奏音响。",
    "detailedIntroEn": "Published in Hamburg in 1735, Georg Philipp Telemann’s Twelve Fantasias for Violin without Bass stand alongside Bach’s solo works as pillars of Baroque unaccompanied literature. The fugal Allegro of Fantasia No. 1 in B-Flat Major (TWV 40:14) sparkles with idiomatic double- and triple-stop counterpoint.",
    "practiceTips": [
      "折奏降 B 大调三音和弦时动作轻捷干脆，切忌因和弦拖慢十六分音符主线的活泼步态。",
      "留意每次赋格主题在低弦 G、D 再次进入时的弓压倾斜，让听众清晰捕捉高低声部的机智问答。",
      "注意第一把位低 1 指（降 B、降 E）按弦后迅速恢复其余手指自然手框架，防止整只左手向琴头塌缩。"
    ],
    "practiceTipsEn": [
      "Roll B-flat-major triple stops crisply and lightly so they propel rather than stall the brisk sixteenth-note pulse.",
      "Highlight every lower-string fugal entry on G and D so the witty two-voice dialogue rings out transparently.",
      "Reach back cleanly with low first finger for B-flat and E-flat without collapsing the rest of the left-hand frame."
    ]
  },
  {
    "id": "vcl-telemann-fantasia-2-allegro",
    "slug": "telemann-fantasia-2-twv40-15-allegro-violin",
    "instrument": "violin",
    "titleZh": "G 大调第二无伴奏小提琴幻想曲 TWV 40:15：第二乐章 快板",
    "titleEn": "Fantasia No. 2 in G Major for Solo Violin, TWV 40:15: II. Allegro",
    "composer": "格奥尔格·菲利普·泰勒曼 Georg Philipp Telemann",
    "category": "classical",
    "difficulty": 7,
    "difficultyLabel": "7 级",
    "bpm": 112,
    "tempoMarking": "Allegro",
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
    "pickupBeats": 0,
    "totalBeats": 160.5,
    "noteCount": 635,
    "description": "阳光轻快的 3/8 拍 G 大调无伴奏赋格舞曲，充分利用小提琴 G、D、A、E 四根自然空弦共鸣织出玲珑剔透的对位声部。",
    "techniqueFocus": [
      "3/8 拍轻灵单拍律动与双声部平行三度、六度双音音准",
      "利用 G、D 空弦持续音衬托高声部旋律的双弦平衡控弓",
      "快速跨弦跳进中的右腕柔韧弹性"
    ],
    "accentColor": "#0f766e",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0194,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.0278,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.0389,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0444,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.0694,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0889,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.1083,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1278,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.1444,
        "d": 0.0111,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.1611,
        "d": 0.0111,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.187,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.1981,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.2093,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.2204,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.2333,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.2444,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.2528,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.2611,
        "d": 0.0111,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.2861,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.3028,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.3222,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3444,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.3722,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.3875,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3944,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.4056,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4167,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.4389,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.4556,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.4778,
        "d": 0.0111,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4944,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.5111,
        "d": 0.0111,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5278,
        "d": 0.0111,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5519,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.563,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.5778,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.5944,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.6167,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6361,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6528,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6694,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.6861,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.7028,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.7167,
        "d": 0.0111,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.7417,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7583,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7722,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7889,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.8056,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.825,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.8444,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8611,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.8778,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.9,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.9167,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9278,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.9389,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.9611,
        "d": 0.0111,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.9778,
        "d": 0.008,
        "m": 68,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-telemann-fantasia-2-allegro.json",
    "maxPolyphony": 4,
    "chordCount": 103,
    "sourceRepo": "bel28kent/telemann",
    "popularityScore": 84,
    "year": "1735",
    "eraOrStyle": "巴洛克无伴奏幻想曲 · Baroque Solo Violin Fantasia",
    "detailedIntro": "《G 大调第二幻想曲》（TWV 40:15）第二乐章是一首融合了意大利舞曲轻盈感与德国赋格匠心的 3/8 拍《快板》。泰勒曼巧妙借助 G 大调与小提琴四根空弦完全契合的声学特性，在轻快飞舞的三拍子韵律中穿插清脆悦耳的双音与和弦对答。",
    "detailedIntroEn": "Blending buoyant 3/8 Italianate dance rhythm with contrapuntal wit, the Allegro of Telemann’s Fantasia No. 2 in G Major (TWV 40:15) exploits the violin’s natural G, D, A, and E open-string resonances across sparkling multi-stop passages.",
    "practiceTips": [
      "按 3/8 拍“一小节一拍”的轻盈舞步运弓，用中弓富有弹性的短擦弓奏出透明质感。",
      "双音中包含空弦音时，按弦手指必须立直避开空弦振动空间，使两弦音量自然融合。",
      "在回声式的重复乐句上大胆设计明暗力度对比，展现泰勒曼早期古典“华丽风格（Galant）”的幽默灵气。"
    ],
    "practiceTipsEn": [
      "Shape the 3/8 meter in one buoyant impulse per bar using light, springing brush strokes near the middle of the bow.",
      "Arch stopped fingers cleanly clear of ringing open G and D strings so double-stop resonances blend effortlessly.",
      "Bring out Telemann’s galant wit with crisp forte-and-piano echo contrasts on sequential repeats."
    ]
  },
  {
    "id": "vcl-telemann-fantasia-3-presto",
    "slug": "telemann-fantasia-3-twv40-16-presto-violin",
    "instrument": "violin",
    "titleZh": "f 小调第三无伴奏小提琴幻想曲 TWV 40:16：第二乐章 急板",
    "titleEn": "Fantasia No. 3 in F Minor for Solo Violin, TWV 40:16: II. Presto",
    "composer": "格奥尔格·菲利普·泰勒曼 Georg Philipp Telemann",
    "category": "classical",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 124,
    "tempoMarking": "Presto",
    "timeSignature": {
      "numerator": 4,
      "denominator": 4
    },
    "keySignature": {
      "tonic": "F",
      "mode": "minor",
      "sharps": -4,
      "labelZh": "f 小调 (4♭)",
      "labelEn": "F Minor (4♭)"
    },
    "pickupBeats": 0,
    "totalBeats": 322,
    "noteCount": 481,
    "description": "巴洛克独奏小提琴罕见的四降号 f 小调戏剧急板，以充满狂飙突进气息的半音对位与多音和弦打破传统调性边界。",
    "techniqueFocus": [
      "四降号 f 小调（降 A、降 D、降 E、还原 E 导音）复杂半音指距精准定位",
      "急板速度下多声部双音与隐伏低音线条的清晰咬字",
      "暗色小调无空弦辅助时的扎实指尖核心按弦"
    ],
    "accentColor": "#115e59",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.0202,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.0152,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.0303,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.0404,
        "d": 0.0202,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.0606,
        "d": 0.0101,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.0808,
        "d": 0.0101,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.096,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.1212,
        "d": 0.0101,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.1313,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.1414,
        "d": 0.0101,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.1616,
        "d": 0.0202,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.1818,
        "d": 0.0202,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1919,
        "d": 0.0101,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.2121,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.2323,
        "d": 0.0101,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.2525,
        "d": 0.0101,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.2626,
        "d": 0.0101,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.2828,
        "d": 0.0202,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.3131,
        "d": 0.0101,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.3333,
        "d": 0.0101,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.3434,
        "d": 0.0101,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.3636,
        "d": 0.0202,
        "m": 58,
        "h": 1
      },
      {
        "s": 0.3788,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.3939,
        "d": 0.0101,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.404,
        "d": 0.0101,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.4242,
        "d": 0.0101,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.4545,
        "d": 0.0101,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.4747,
        "d": 0.0101,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.4848,
        "d": 0.0101,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.5051,
        "d": 0.0202,
        "m": 58,
        "h": 1
      },
      {
        "s": 0.5202,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.5253,
        "d": 0.0101,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.5556,
        "d": 0.0101,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.5657,
        "d": 0.0101,
        "m": 58,
        "h": 1
      },
      {
        "s": 0.5657,
        "d": 0.0101,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.5859,
        "d": 0.0101,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.6162,
        "d": 0.0101,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.6263,
        "d": 0.0101,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6364,
        "d": 0.0101,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6667,
        "d": 0.0101,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.697,
        "d": 0.0101,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.7071,
        "d": 0.0101,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.7172,
        "d": 0.0101,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.7374,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.7576,
        "d": 0.0101,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.7677,
        "d": 0.0101,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.7879,
        "d": 0.0202,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.8081,
        "d": 0.0101,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.8232,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.8333,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.8485,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8636,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.8788,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.8889,
        "d": 0.0101,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.9091,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.9242,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.9394,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.9495,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.9646,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.9848,
        "d": 0.008,
        "m": 77,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-telemann-fantasia-3-presto.json",
    "maxPolyphony": 3,
    "chordCount": 84,
    "sourceRepo": "bel28kent/telemann",
    "popularityScore": 85,
    "year": "1735",
    "eraOrStyle": "巴洛克戏剧性小调幻想曲 · Dramatic Baroque Solo Fantasia",
    "detailedIntro": "泰勒曼在《十二首幻想曲》中大胆探索极端调性色彩：《第三幻想曲》（TWV 40:16）竟选用了巴洛克无伴奏提琴极少涉足的四降号 f 小调！第二乐章《急板》在幽暗紧迫的音色中展开激烈的多声部赋格追逐与和弦碰撞，充满预示“狂飙突进（Sturm und Drang）”时代的戏剧张力。",
    "detailedIntroEn": "Venturing into the rare, shadowy four-flat key of F minor, the Presto of Telemann’s Fantasia No. 3 (TWV 40:16) unleashes taut contrapuntal urgency and multi-stop harmonic tension that foreshadow the expressive drama of the Sturm und Drang style.",
    "practiceTips": [
      "开练前先慢拉两组 f 和声小调音阶，重点固定降 D（小六级）与还原 E（导音）之间的增二度指距伸展。",
      "由于四个降号几乎封锁了大部分自然空弦共鸣，右手需保持更紧实的弓毛贴弦力，奏出凝聚深沉的小调音质。",
      "在紧凑的多声部双音切分处稳住底拍节奏，切勿因复杂的临时升降号而出现犹豫停顿。"
    ],
    "practiceTipsEn": [
      "Warm up with F harmonic-minor scales first to lock in the augmented-second stretch between D-flat and leading-tone E-natural.",
      "Maintain focused bow-hair core contact since four flats suppress sympathetic open-string ring, giving the F-minor timbre dark intensity.",
      "Keep the underlying Presto pulse unflinching through chromatic double-stop suspensions and accidentals."
    ]
  },
  {
    "id": "vcl-telemann-fantasia-4-vivace",
    "slug": "telemann-fantasia-4-twv40-17-vivace-violin",
    "instrument": "violin",
    "titleZh": "D 大调第四无伴奏小提琴幻想曲 TWV 40:17：第一乐章 活板",
    "titleEn": "Fantasia No. 4 in D Major for Solo Violin, TWV 40:17: I. Vivace",
    "composer": "格奥尔格·菲利普·泰勒曼 Georg Philipp Telemann",
    "category": "classical",
    "difficulty": 7,
    "difficultyLabel": "7 级",
    "bpm": 112,
    "tempoMarking": "Vivace",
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
    "totalBeats": 216,
    "noteCount": 573,
    "description": "神采飞扬的 D 大调协奏曲式开篇活板，以嘹亮的四弦大三和弦与跨弦分解琶音在独奏小提琴上奏出整个弦乐队的辉煌气势。",
    "techniqueFocus": [
      "D 大调三音、四音柱式和弦向快速十六分音符走句的干脆切换",
      "独奏插段与全奏式和弦段落之间的巴洛克音色对比",
      "跨弦琶音与双音终终止式的纯净五度、三度共鸣"
    ],
    "accentColor": "#0f766e",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.0222,
        "d": 0.008,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.0389,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.0556,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0722,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.0889,
        "d": 0.0111,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.1,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.1222,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.1333,
        "d": 0.0111,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.15,
        "d": 0.008,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.1667,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1833,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.2,
        "d": 0.0111,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.2111,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.2333,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.2556,
        "d": 0.0111,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.2667,
        "d": 0.0222,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.2889,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3111,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3222,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.3472,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.3611,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3833,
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
        "s": 0.4222,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.4444,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.4556,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.4806,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.4944,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.5167,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.5333,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.55,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5667,
        "d": 0.0111,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5778,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.6167,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.6278,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.65,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6556,
        "d": 0.0167,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.6833,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.7167,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.7278,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7389,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.75,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7611,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7833,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7972,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.8111,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8222,
        "d": 0.0111,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8389,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8611,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8722,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8833,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8944,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.9056,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.9167,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.9278,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9444,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.9556,
        "d": 0.0167,
        "m": 61,
        "h": 1
      },
      {
        "s": 0.9722,
        "d": 0.008,
        "m": 69,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-telemann-fantasia-4-vivace.json",
    "maxPolyphony": 4,
    "chordCount": 108,
    "sourceRepo": "bel28kent/telemann",
    "popularityScore": 86,
    "year": "1735",
    "eraOrStyle": "巴洛克意大利协奏风幻想曲 · Italianate Solo Fantasia",
    "detailedIntro": "从《第四幻想曲》（TWV 40:17）开始，泰勒曼转向阳光灿烂的意大利协奏曲风格。第一乐章 D 大调《活板》一人分饰“弦乐合奏团”与“独奏家”两角：洪亮的多音柱式和弦模仿乐队全奏（Tutti），轻巧灵动的单线条跨弦跑动则化身独奏华彩，令整首无伴奏作品洋溢着剧场般的立体活力。",
    "detailedIntroEn": "Channeling brilliant Italian concerto style on a single unaccompanied violin, the opening Vivace of Telemann’s Fantasia No. 4 in D Major (TWV 40:17) alternates resonant multi-stop “tutti” pillars with agile, sparkling “solo” passagework.",
    "practiceTips": [
      "有意识地区分“乐队齐奏”与“独奏插句”两种音色：和弦与强奏主题用宽厚饱满的下中弓，轻巧跑动则移至灵巧的中弓。",
      "D 大调空弦 D、A 共鸣极佳，每次奏出主和弦后让空弦余音自由延长，营造饱满的立体音响。",
      "跨弦十六分音符保持右肘平稳过渡，避免急促换弦带出刺耳重音。"
    ],
    "practiceTipsEn": [
      "Dramatize the concerto illusion by contrasting broad, ringing lower-half strokes on chordal tutti motifs against airy middle-bow solo runs.",
      "Let sympathetic open D and A strings ring freely after multi-stop chords to amplify the festive D-major sonority.",
      "Pivot the right elbow smoothly across string crossings so fast sixteenth-note episodes stay polished."
    ]
  },
  {
    "id": "vcl-telemann-fantasia-5-allegro",
    "slug": "telemann-fantasia-5-twv40-18-allegro-violin",
    "instrument": "violin",
    "titleZh": "A 大调第五无伴奏小提琴幻想曲 TWV 40:18：第一乐章 快板—急板",
    "titleEn": "Fantasia No. 5 in A Major for Solo Violin, TWV 40:18: I. Allegro – Presto",
    "composer": "格奥尔格·菲利普·泰勒曼 Georg Philipp Telemann",
    "category": "classical",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 116,
    "tempoMarking": "Allegro – Presto",
    "timeSignature": {
      "numerator": 3,
      "denominator": 4
    },
    "timeSignatureChanges": [
      {
        "beat": 24,
        "numerator": 4,
        "denominator": 4
      },
      {
        "beat": 120,
        "numerator": 3,
        "denominator": 4
      },
      {
        "beat": 144,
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
    "pickupBeats": 0,
    "totalBeats": 235,
    "noteCount": 678,
    "description": "充满奇思妙想的 A 大调自由幻想乐章，在快板复调和弦与突如其来的急板炫技狂飙之间反复切换，尽显“幻想曲”即兴天性。",
    "techniqueFocus": [
      "快板（Allegro）与急板（Presto）频繁交替时的瞬间速度转换与节拍比例",
      "A 大调明亮多音和弦与高把位跨弦琶音的敏捷手指起落",
      "突强突弱与速度对比营造的巴洛克戏剧幽默感"
    ],
    "accentColor": "#0f766e",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.0108,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.0269,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.043,
        "d": 0.0108,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.0645,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.086,
        "d": 0.0108,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1022,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.1398,
        "d": 0.0108,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1613,
        "d": 0.0108,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.172,
        "d": 0.0108,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1935,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.2258,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.2366,
        "d": 0.0108,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2581,
        "d": 0.0215,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.2796,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3011,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.3145,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.328,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3414,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3548,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3683,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3817,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3952,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4086,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.422,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4355,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4462,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4597,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.4731,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.4866,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.5,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.5134,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5269,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.5484,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.5699,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.5914,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6102,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6237,
        "d": 0.0108,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6344,
        "d": 0.0108,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.6452,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6559,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6774,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6989,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.7204,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.7419,
        "d": 0.008,
        "m": 56,
        "h": 1
      },
      {
        "s": 0.7527,
        "d": 0.0215,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.7796,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7957,
        "d": 0.0108,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.828,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.8414,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8522,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8656,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.879,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8925,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.9059,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9194,
        "d": 0.008,
        "m": 87,
        "h": 1
      },
      {
        "s": 0.9328,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9462,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.9597,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9731,
        "d": 0.008,
        "m": 87,
        "h": 1
      },
      {
        "s": 0.9866,
        "d": 0.008,
        "m": 83,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-telemann-fantasia-5-allegro.json",
    "maxPolyphony": 4,
    "chordCount": 89,
    "sourceRepo": "bel28kent/telemann",
    "popularityScore": 86,
    "year": "1735",
    "eraOrStyle": "巴洛克多速度幻想曲 · Multi-Tempo Baroque Fantasia",
    "detailedIntro": "《A 大调第五幻想曲》（TWV 40:18）第一乐章将“幻想曲（Fantasia）”无拘无束的即兴精神发挥得淋漓尽致：端庄明朗的 A 大调和弦《快板》刚奏出几句，突然毫无预兆地跳入旋风般的《急板》走句，随后又戛然而止重回稳健快板。丰富的双音、三音和弦与灵动跨弦交替令全曲处处充满惊喜。",
    "detailedIntroEn": "True to the improvisatory spirit of the Baroque Fantasia, the opening movement of Telemann’s Fantasia No. 5 in A Major (TWV 40:18) pivots unpredictably between poised, chord-rich Allegro phrases and whirlwind Presto flourishes.",
    "practiceTips": [
      "提前设定好快板与急板之间清晰稳定的速度比例（如二比三或倍速感），每次切换都果断利落、绝不拖泥带水。",
      "急板段落弓幅必须立刻收小，仅用指腕敏捷驱动短促擦弓，才能在高速跳转中保持每个音符晶莹清晰。",
      "利用 A、E 空弦共鸣校准三升号调性的升 C 与升 G，使整首 A 大调作品散发明媚清亮的光泽。"
    ],
    "practiceTipsEn": [
      "Establish a clear, proportional gear shift between Allegro and Presto sections so sudden tempo changes sound decisive and theatrical.",
      "Narrow the bow stroke immediately upon entering Presto bursts, letting nimble wrist and finger motion keep fast notes crisp.",
      "Tune C-sharps and G-sharps brightly against open A and E resonance to bring out the sunny A-major brilliance."
    ]
  },
  {
    "id": "vcl-telemann-fantasia-6-siciliana",
    "slug": "telemann-fantasia-6-twv40-19-siciliana-violin",
    "instrument": "violin",
    "titleZh": "e 小调第六无伴奏小提琴幻想曲 TWV 40:19：第三乐章 西西里舞曲",
    "titleEn": "Fantasia No. 6 in E Minor for Solo Violin, TWV 40:19: III. Siciliana",
    "composer": "格奥尔格·菲利普·泰勒曼 Georg Philipp Telemann",
    "category": "classical",
    "difficulty": 7,
    "difficultyLabel": "7 级",
    "bpm": 56,
    "tempoMarking": "Siciliana",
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
    "pickupBeats": 0.5,
    "totalBeats": 36,
    "noteCount": 138,
    "description": "温婉忧郁的 e 小调西西里牧歌，在轻柔摇曳的附点节拍中以精致的双音三度、六度交织出深情委婉的田园诗篇。",
    "techniqueFocus": [
      "西西里舞曲典型“附点八分—十六分—八分”节奏的柔韧弓速控制",
      "e 小调与 G 大调双音二声部歌唱线条的纯律甜美音准",
      "双音连接中保持高声部旋律不断线的留指技巧"
    ],
    "accentColor": "#0d9488",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.0139,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0139,
        "d": 0.0208,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0347,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.0417,
        "d": 0.0139,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.0556,
        "d": 0.0278,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.0556,
        "d": 0.0278,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0833,
        "d": 0.0139,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.0972,
        "d": 0.0208,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.125,
        "d": 0.0139,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.125,
        "d": 0.0139,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1667,
        "d": 0.0139,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1806,
        "d": 0.0278,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.1806,
        "d": 0.0208,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.2083,
        "d": 0.0139,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.2222,
        "d": 0.0278,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.2222,
        "d": 0.0278,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.25,
        "d": 0.0139,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.2847,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.2917,
        "d": 0.0139,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3056,
        "d": 0.0278,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.3333,
        "d": 0.0139,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3472,
        "d": 0.0278,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.3472,
        "d": 0.0208,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.375,
        "d": 0.0139,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.3889,
        "d": 0.0139,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.3889,
        "d": 0.0139,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.4028,
        "d": 0.0139,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.4306,
        "d": 0.0278,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.4583,
        "d": 0.0139,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4722,
        "d": 0.0278,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.5139,
        "d": 0.0278,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.5139,
        "d": 0.0208,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5417,
        "d": 0.0139,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.5417,
        "d": 0.0139,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5556,
        "d": 0.0278,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5972,
        "d": 0.0278,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.5972,
        "d": 0.0208,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.625,
        "d": 0.0139,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.6389,
        "d": 0.0278,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.6389,
        "d": 0.0278,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.6806,
        "d": 0.0278,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.7014,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7083,
        "d": 0.0139,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.7222,
        "d": 0.0278,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.75,
        "d": 0.0139,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.7639,
        "d": 0.0278,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.7847,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7917,
        "d": 0.0139,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.8056,
        "d": 0.0278,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.8333,
        "d": 0.0139,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.8333,
        "d": 0.0139,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8472,
        "d": 0.0208,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.875,
        "d": 0.0139,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.875,
        "d": 0.0139,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.8889,
        "d": 0.0278,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.9306,
        "d": 0.0278,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.9306,
        "d": 0.0208,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.9583,
        "d": 0.0139,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.9583,
        "d": 0.0139,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.9722,
        "d": 0.0278,
        "m": 62,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-telemann-fantasia-6-siciliana.json",
    "maxPolyphony": 4,
    "chordCount": 43,
    "sourceRepo": "bel28kent/telemann",
    "popularityScore": 87,
    "year": "1735",
    "eraOrStyle": "巴洛克田园复调舞曲 · Pastoral Baroque Siciliana",
    "detailedIntro": "《e 小调第六幻想曲》（TWV 40:19）是全套十二首幻想曲中最富抒情诗意的一首。其第三乐章《西西里舞曲》在凄美柔和的 e 小调牧歌律动中，用精巧自然的双音与三音和弦同时托起高音吟唱与低音和声应答，旋律亲切动人而复调织体丝毫不显繁重。",
    "detailedIntroEn": "Celebrated for its lyrical intimacy, Fantasia No. 6 in E Minor (TWV 40:19) features an enchanting Siciliana third movement where gentle dotted pastoral rhythms carry intertwined two-voice double stops across plaintive E minor and warm G major.",
    "practiceTips": [
      "西西里节奏中的十六分音符切忌拉得尖锐突兀，应在柔顺的弓速余韵中轻轻带出，保持牧歌摇篮曲般的流动感。",
      "演奏连续三度与六度双音时，左手拇指放松勿夹紧琴颈，重点倾听上声部旋律走向的歌唱连贯性。",
      "在乐句收尾半终止处微收弓速做细腻渐弱，营造含蓄隽永的巴洛克室内乐意境。"
    ],
    "practiceTipsEn": [
      "Tuck the sixteenth note of each Siciliana dotted figure gently inside a warm, rocking pulse rather than snapping it sharply.",
      "Keep the left thumb relaxed during parallel thirds and sixths so the upper cantabile line glides smoothly above its companion voice.",
      "Taper phrase endings delicately into cadential stillness to highlight the movement’s wistful pastoral charm."
    ]
  },
  {
    "id": "vcl-telemann-fantasia-7-dolce",
    "slug": "telemann-fantasia-7-twv40-20-dolce-violin",
    "instrument": "violin",
    "titleZh": "降 E 大调第七无伴奏小提琴幻想曲 TWV 40:20：第一乐章 柔美地",
    "titleEn": "Fantasia No. 7 in E-Flat Major for Solo Violin, TWV 40:20: I. Dolce",
    "composer": "格奥尔格·菲利普·泰勒曼 Georg Philipp Telemann",
    "category": "classical",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 56,
    "tempoMarking": "Dolce",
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
    "totalBeats": 59,
    "noteCount": 249,
    "description": "泰勒曼无伴奏幻想曲中最负盛名的杰作开篇：醇厚温暖的三降号降 E 大调《柔美地》，在丰沛的双音与和弦对位中流淌出天鹅绒般的高贵光泽。",
    "techniqueFocus": [
      "三降号降 E 大调双音与三音和弦的圆润纯律音准",
      "“柔美地（Dolce）”表情下两声部相互追逐歌唱的弓毛柔韧触感",
      "第一至第三把位低指伸展与双音换指的静音衔接"
    ],
    "accentColor": "#0d9488",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0278,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0444,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0611,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0889,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.1167,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.1333,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.1556,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.1722,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.1833,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.1944,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.2028,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.2111,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.2194,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.2306,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.2389,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.2472,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.2583,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.2667,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.2833,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.3056,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.3222,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.3333,
        "d": 0.0167,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.3556,
        "d": 0.0222,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3944,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.4111,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4222,
        "d": 0.0222,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.45,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.4778,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.4944,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.5111,
        "d": 0.0222,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.537,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.5481,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.5593,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.5741,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.5852,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.5963,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.6111,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.6222,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6333,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.6481,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.6593,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.6704,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.6815,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.6963,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.7074,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.7278,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.7444,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.7667,
        "d": 0.0111,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.7889,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8167,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8333,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.8444,
        "d": 0.0222,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.8556,
        "d": 0.0111,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.8833,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.9,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.9111,
        "d": 0.0167,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.9444,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.9611,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.9778,
        "d": 0.008,
        "m": 62,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-telemann-fantasia-7-dolce.json",
    "maxPolyphony": 3,
    "chordCount": 8,
    "sourceRepo": "bel28kent/telemann",
    "popularityScore": 89,
    "year": "1735",
    "eraOrStyle": "巴洛克柔美复调首章 · Lyrical Polyphonic Fantasia",
    "detailedIntro": "《降 E 大调第七幻想曲》（TWV 40:20）常被小提琴大师列为泰勒曼整套作品的艺术巅峰。首乐章《柔美地》（Dolce）赋予小提琴少见的木管般醇厚暖调：在降 E 大调柔和的声学共鸣中，上下两个声部几乎全程以精致的双音与挂留对位携手漫步，温文尔雅而又情感充沛。",
    "detailedIntroEn": "Widely regarded as the crown jewel of Telemann’s solo violin cycle, Fantasia No. 7 in E-Flat Major (TWV 40:20) opens with a velvety Dolce movement whose warm three-flat sonority cradles rich two-voice double-stop counterpoint from first bar to last.",
    "practiceTips": [
      "触弦点选在琴码与指板中间偏指板处，使用蓬松温暖的弓速奏出“Dolce”特有的柔和丝绒音色。",
      "降 E 大调含降 B、降 E、降 A，拉双音时仔细倾听大三度（降 E—G、降 B—D）的差音共鸣，避免高音手指偏高。",
      "当低声部保持长音而高声部级进流动（或反之）时，固定长音手指不晃动，让流动声部轻巧呼吸。"
    ],
    "practiceTipsEn": [
      "Place the bow slightly toward the fingerboard with warm, cushioned speed to capture the movement’s woodwind-like Dolce glow.",
      "Listen closely to resultant tones in E-flat-major thirds and sixths so B-flat, E-flat, and A-flat settle into beatless purity.",
      "Keep sustaining fingers rock-steady whenever one contrapuntal voice moves gracefully against a held companion tone."
    ]
  },
  {
    "id": "vcl-telemann-fantasia-8-piacevolmente",
    "slug": "telemann-fantasia-8-twv40-21-piacevolmente-violin",
    "instrument": "violin",
    "titleZh": "E 大调第八无伴奏小提琴幻想曲 TWV 40:21：第一乐章 愉悦优美地",
    "titleEn": "Fantasia No. 8 in E Major for Solo Violin, TWV 40:21: I. Piacevolmente",
    "composer": "格奥尔格·菲利普·泰勒曼 Georg Philipp Telemann",
    "category": "classical",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 64,
    "tempoMarking": "Piacevolmente",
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
    "pickupBeats": 0.5,
    "totalBeats": 63.5,
    "noteCount": 241,
    "description": "阳光温煦的四升号 E 大调《愉悦优美地》，以洛可可式的精巧装饰三连音、切分叹息与甜美双音描绘出怡然自得的宫廷雅趣。",
    "techniqueFocus": [
      "四升号 E 大调双音三度、六度在第一至第三把位的明亮音准",
      "十六分音符、三连音与切分连线交织时的舒展节奏律动",
      "优雅愉悦（Piacevolmente）语气下的轻巧弓尖与中弓控制"
    ],
    "accentColor": "#0f766e",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0147,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.0392,
        "d": 0.0098,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.0556,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.0654,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.0719,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.085,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.098,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.1176,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.1324,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.1471,
        "d": 0.0098,
        "m": 61,
        "h": 1
      },
      {
        "s": 0.1667,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.1765,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1863,
        "d": 0.0196,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.1961,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2059,
        "d": 0.0196,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.2255,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2402,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.2549,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.2843,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.299,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.3186,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.3333,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.348,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3652,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.3775,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3873,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4118,
        "d": 0.0098,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.4363,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.4608,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.4804,
        "d": 0.0196,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.5196,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.5327,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.5425,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5556,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.5882,
        "d": 0.0098,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.6078,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.6348,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.6471,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.6691,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.6814,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.6961,
        "d": 0.0147,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.7206,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.7353,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.75,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7745,
        "d": 0.0196,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.7843,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.8039,
        "d": 0.0098,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8358,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.848,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8775,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.8922,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9069,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9314,
        "d": 0.0196,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.9412,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9559,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.9632,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.9706,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9804,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.9877,
        "d": 0.008,
        "m": 73,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-telemann-fantasia-8-piacevolmente.json",
    "maxPolyphony": 3,
    "chordCount": 16,
    "sourceRepo": "bel28kent/telemann",
    "popularityScore": 84,
    "year": "1735",
    "eraOrStyle": "巴洛克华丽风格幻想曲 · Galant Baroque Solo Fantasia",
    "detailedIntro": "紧接在醇厚低沉的降 E 大调第七首之后，《E 大调第八幻想曲》（TWV 40:21）瞬间将琴弦点亮为清脆辉煌的四升号 E 大调。开篇《愉悦优美地》（Piacevolmente）融合法国洛可可装饰趣味与二声部双音对话，在从容优雅的步调中流露出令人会心微笑的灵秀气质。",
    "detailedIntroEn": "Pivoting directly from warm E-flat major in Fantasia No. 7 to bright four-sharp E major, the opening Piacevolmente of Telemann’s Fantasia No. 8 (TWV 40:21) charms with galant rhythmic variety, graceful triplets, and luminous double-stop duets.",
    "practiceTips": [
      "运弓讲究轻盈松弛、不施重压，让 E 大调的自然明亮泛音在愉悦舒缓的呼吸中自然绽放。",
      "遇到十六分音符与三连音在同一小节交替时，稳住八分音符底拍，使节奏转换既灵巧又不慌乱。",
      "双音收尾处做精致的渐弱提弓（Taper），体现法国“华丽风格”讲究分寸的宫廷礼仪感。"
    ],
    "practiceTipsEn": [
      "Keep bow weight airy and unforced so E major’s bright natural overtones shimmer with effortless galant charm.",
      "Anchor the underlying eighth-note pulse cleanly where duple sixteenths and graceful triplets alternate within the same phrase.",
      "Taper double-stop phrase endings gently to capture the refined poise of Telemann’s Piacevolmente marking."
    ]
  },
  {
    "id": "vcl-telemann-fantasia-9-vivace",
    "slug": "telemann-fantasia-9-twv40-22-vivace-violin",
    "instrument": "violin",
    "titleZh": "b 小调第九无伴奏小提琴幻想曲 TWV 40:22：第二乐章 活板",
    "titleEn": "Fantasia No. 9 in B Minor for Solo Violin, TWV 40:22: II. Vivace",
    "composer": "格奥尔格·菲利普·泰勒曼 Georg Philipp Telemann",
    "category": "classical",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 112,
    "tempoMarking": "Vivace",
    "timeSignature": {
      "numerator": 2,
      "denominator": 4
    },
    "keySignature": {
      "tonic": "B",
      "mode": "minor",
      "sharps": 2,
      "labelZh": "b 小调 (2♯)",
      "labelEn": "B Minor (2♯)"
    },
    "pickupBeats": 0.5,
    "totalBeats": 140,
    "noteCount": 469,
    "description": "棱角分明的 b 小调无伴奏赋格活板，以矫健跃动的八分音符跳进主题与密集三、四音和弦迸发出凌厉紧凑的对位能量。",
    "techniqueFocus": [
      "b 小调赋格大跳主题与密集十六分音符对题的鲜明发音对比",
      "快速行进中多达百余处双音与三四音和弦的利落折弓",
      "高低声部频繁交叉换弦时的左手保留指与右臂平面稳定"
    ],
    "accentColor": "#115e59",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0278,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.0472,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.0611,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.0778,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.0944,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.1111,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.1333,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.1528,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1667,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.1806,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.1972,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2111,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2333,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.2611,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.275,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.3194,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.3444,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3611,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.375,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3889,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.4056,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.4194,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.4333,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.4472,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.4611,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.475,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.5,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.5167,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5306,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.5444,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.5583,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.575,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5889,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6111,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6333,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6556,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6694,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.6861,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.7139,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.7278,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.7417,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7583,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7722,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7889,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8111,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8306,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.85,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.875,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8917,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9019,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9139,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9241,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9389,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.9519,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.9611,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9704,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.9833,
        "d": 0.008,
        "m": 76,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-telemann-fantasia-9-vivace.json",
    "maxPolyphony": 4,
    "chordCount": 4,
    "sourceRepo": "bel28kent/telemann",
    "popularityScore": 87,
    "year": "1735",
    "eraOrStyle": "巴洛克无伴奏赋格快板 · Baroque Solo Violin Fugue",
    "detailedIntro": "《b 小调第九幻想曲》（TWV 40:22）是全集中备受音乐会青睐的名篇：继首乐章柔美的西西里牧歌后，第二乐章《活板》立即爆发为一首锋芒毕露的 b 小调无伴奏赋格。跳荡的主题在四根弦上层层叠入，伴以密集干脆的多音柱式和弦与跨弦跑动，展现出泰勒曼不亚于巴赫的复调掌控力。",
    "detailedIntroEn": "A concert favorite from the 1735 Hamburg set, Fantasia No. 9 in B Minor (TWV 40:22) follows its opening Siciliana with an athletic fugal Vivace packed with angular thematic leaps, contrapuntal double stops, and crisp triple- and quadruple-stop chords.",
    "practiceTips": [
      "赋格主题开头果断的八分音符跳进要用短促结实的弓速咬清音头，与流利的十六分音符对题拉开性格反差。",
      "面对连续出现的多音和弦，提前在脑中锁定整个左手和弦手型，避免逐指摸索拖慢活板脉冲。",
      "注意 b 小调中升 A 导音与升 F 属音的精准纯五度框架，让小调和声清冽有力。"
    ],
    "practiceTipsEn": [
      "Articulate the angular eighth-note leaps of the fugue subject crisply to set them apart from running sixteenth-note countersubjects.",
      "Pre-form complete left-hand chord shapes ahead of consecutive multi-stops so the Vivace drive never hesitates.",
      "Keep F-sharp and leading-tone A-sharp anchored cleanly to give the B-minor harmonies focused edge."
    ]
  },
  {
    "id": "vcl-telemann-fantasia-10-presto",
    "slug": "telemann-fantasia-10-twv40-23-presto-violin",
    "instrument": "violin",
    "titleZh": "D 大调第十无伴奏小提琴幻想曲 TWV 40:23：第一乐章 急板",
    "titleEn": "Fantasia No. 10 in D Major for Solo Violin, TWV 40:23: I. Presto",
    "composer": "格奥尔格·菲利普·泰勒曼 Georg Philipp Telemann",
    "category": "classical",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 126,
    "tempoMarking": "Presto",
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
    "totalBeats": 336,
    "noteCount": 509,
    "description": "开门见山直奔高速急板的 D 大调炫技开篇，辉煌的四弦大三和弦与疾驰跨弦音流一出场便点燃欢腾热烈的剧场气氛。",
    "techniqueFocus": [
      "急板（Presto）速度下多音柱式和弦的瞬间爆发与无停顿回收",
      "D 大调高速十六分音符音阶与跨弦跳进的指腕敏捷协调",
      "巴洛克鲜明回声强弱（f / p）在急速跑动中的即时切换"
    ],
    "accentColor": "#0f766e",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.0099,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0248,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.0396,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0545,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0792,
        "d": 0.0099,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1089,
        "d": 0.0099,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1238,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1386,
        "d": 0.0099,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1683,
        "d": 0.0099,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.198,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.2129,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2277,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.2426,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.2525,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.2673,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.2822,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.297,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3119,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3267,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3465,
        "d": 0.0099,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.3564,
        "d": 0.0198,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3762,
        "d": 0.0198,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.401,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.4158,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.4307,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.4455,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4554,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4703,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4851,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.5149,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5297,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5446,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.5545,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.5693,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5842,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.599,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6139,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6287,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6436,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6535,
        "d": 0.0099,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6733,
        "d": 0.0099,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.703,
        "d": 0.0099,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7228,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7426,
        "d": 0.0099,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7624,
        "d": 0.0099,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.7822,
        "d": 0.0099,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.802,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.8168,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8317,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8465,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8614,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8762,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8861,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.901,
        "d": 0.0099,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.9307,
        "d": 0.0198,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9505,
        "d": 0.0198,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.9653,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9802,
        "d": 0.0099,
        "m": 67,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-telemann-fantasia-10-presto.json",
    "maxPolyphony": 3,
    "chordCount": 19,
    "sourceRepo": "bel28kent/telemann",
    "popularityScore": 87,
    "year": "1735",
    "eraOrStyle": "巴洛克炫技急板首章 · Virtuoso Baroque Presto",
    "detailedIntro": "打破巴洛克奏鸣曲通常以慢板开场的惯例，泰勒曼《D 大调第十幻想曲》（TWV 40:23）第一乐章直接以热情奔放的《急板》（Presto）破门而出！嘹亮的 D 大调多音和弦如礼炮齐鸣，紧接着跨弦十六分音符疾流与机智的强弱回声对答一泻千里，充满歌剧序曲般的欢庆气魄。",
    "detailedIntroEn": "Defying the slow-opening convention, Telemann’s Fantasia No. 10 in D Major (TWV 40:23) bursts out of the gate with an exhilarating Presto where ringing D-major chords, rapid string-crossing runs, and playful echo contrasts suggest a sparkling opera sinfonia.",
    "practiceTips": [
      "和弦折奏时弓子顺势弹起向前推进，切勿把三音、四音和弦拉得沉重粘滞，保持急板一气呵成的冲劲。",
      "快速十六分音符用中弓紧凑小弓幅演奏，手腕放松微振，确保每个音头干净利落。",
      "遇到成对出现的重复小节，立即切换明亮强音与轻巧回声弱音，增添戏剧趣味。"
    ],
    "practiceTipsEn": [
      "Sweep through D-major multi-stop chords with brisk, rebounding bow energy so they launch rather than brake the Presto momentum.",
      "Keep sixteenth-note passagework compact in the middle of the bow with relaxed wrist articulation for pinpoint clarity.",
      "Contrast paired sequential bars sharply between bright forte andwhispered echo piano for theatrical sparkle."
    ]
  },
  {
    "id": "vcl-telemann-fantasia-11-un-poco-vivace",
    "slug": "telemann-fantasia-11-twv40-24-un-poco-vivace-violin",
    "instrument": "violin",
    "titleZh": "F 大调第十一无伴奏小提琴幻想曲 TWV 40:24：第一乐章 稍活板",
    "titleEn": "Fantasia No. 11 in F Major for Solo Violin, TWV 40:24: I. Un poco vivace",
    "composer": "格奥尔格·菲利普·泰勒曼 Georg Philipp Telemann",
    "category": "classical",
    "difficulty": 7,
    "difficultyLabel": "7 级",
    "bpm": 96,
    "tempoMarking": "Un poco vivace",
    "timeSignature": {
      "numerator": 2,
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
    "totalBeats": 171,
    "noteCount": 459,
    "description": "温润明朗的 F 大调《稍活板》，在从容舒展的步调中将圆润双音和声与行云流水般的跨弦旋律融为一炉。",
    "techniqueFocus": [
      "F 大调（一降号）第一至第三把位自然舒展的纯律双音控制",
      "“稍活板（Un poco vivace）”不急不躁的优雅分弓与连弓呼吸",
      "隐伏低音支点音与高音流动旋律线条的柔和立体层次"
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
        "s": 0.0195,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.0519,
        "d": 0.013,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.0779,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.0909,
        "d": 0.013,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.1136,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.1299,
        "d": 0.013,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.1494,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.1688,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.2078,
        "d": 0.013,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.2208,
        "d": 0.013,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2338,
        "d": 0.013,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.2597,
        "d": 0.013,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.2857,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.2987,
        "d": 0.0195,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3247,
        "d": 0.013,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.3377,
        "d": 0.013,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.3506,
        "d": 0.013,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.3636,
        "d": 0.0195,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.3961,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.4156,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.4286,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.4513,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4643,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.4838,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.4935,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5065,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.5162,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.5325,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.5519,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.5649,
        "d": 0.013,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.5844,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6039,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.6169,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.625,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6396,
        "d": 0.0097,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.6558,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6688,
        "d": 0.008,
        "m": 67,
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
        "m": 72,
        "h": 1
      },
      {
        "s": 0.7078,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.7305,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7403,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7597,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7792,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.7922,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8052,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.8247,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8409,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.8506,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8636,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.8766,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8896,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.8961,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.9134,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9199,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9416,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9513,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.961,
        "d": 0.013,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.9821,
        "d": 0.008,
        "m": 77,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-telemann-fantasia-11-un-poco-vivace.json",
    "maxPolyphony": 3,
    "chordCount": 33,
    "sourceRepo": "bel28kent/telemann",
    "popularityScore": 84,
    "year": "1735",
    "eraOrStyle": "巴洛克田园华丽幻想曲 · Pastoral Galant Fantasia",
    "detailedIntro": "《F 大调第十一幻想曲》（TWV 40:24）第一乐章《稍活板》（Un poco vivace）洋溢着温暖质朴的田园气息。泰勒曼不追求剑拔弩张的炫技压迫感，而是以润物无声的双音三度、六度与自然流淌的跨弦琶音，在独奏小提琴上描绘出阳光草地般开阔怡人的室内乐画卷。",
    "detailedIntroEn": "Basking in warm, pastoral F major, the opening Un poco vivace of Telemann’s Fantasia No. 11 (TWV 40:24) weaves gracious double-stop thirds and sixths with flowing string-crossing arpeggios in poised, unhurried motion.",
    "practiceTips": [
      "严格体会“Un poco vivace（稍活板）”的恬淡分寸：速度轻快从容而绝不匆忙，给每一处双音共鸣留足呼吸空间。",
      "F 大调中留意空弦 E（导音）与第 1 指低位 F（主音）、降 B（下属音）之间的半音贴合度。",
      "跨弦分解和弦走句保持弓毛圆滑贴弦，让隐含的低音和声自然托起上声部歌唱线。"
    ],
    "practiceTipsEn": [
      "Honor “Un poco vivace” with an easy, unhurried stride that gives every F-major double stop room to blossom.",
      "Place low first-finger F and B-flat accurately against open-string landmarks so fourths and thirds ring cleanly.",
      "Connect string-crossing arpeggios smoothly so implied bass notes gently cushion the upper melodic contour."
    ]
  },
  {
    "id": "vcl-telemann-fantasia-12-moderato",
    "slug": "telemann-fantasia-12-twv40-25-moderato-violin",
    "instrument": "violin",
    "titleZh": "a 小调第十二无伴奏小提琴幻想曲 TWV 40:25：第一乐章 中板",
    "titleEn": "Fantasia No. 12 in A Minor for Solo Violin, TWV 40:25: I. Moderato",
    "composer": "格奥尔格·菲利普·泰勒曼 Georg Philipp Telemann",
    "category": "classical",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 76,
    "tempoMarking": "Moderato",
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
    "pickupBeats": 0,
    "totalBeats": 144.25,
    "noteCount": 309,
    "description": "泰勒曼《十二首无伴奏幻想曲》收官之作首乐章，融汇波兰民间舞曲切分风韵与沉稳绵密的 a 小调多声部双音对位。",
    "techniqueFocus": [
      "波兰舞曲风重音切分与附点节奏的独特右手运弓韵味",
      "a 小调密集双音、三音和弦连接中的内声部对位清晰度",
      "中板速度下绵密饱满的巴洛克核心音色塑造"
    ],
    "accentColor": "#115e59",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.0123,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0123,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.0164,
        "d": 0.0164,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.0328,
        "d": 0.0164,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.0492,
        "d": 0.0164,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.082,
        "d": 0.0123,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.0984,
        "d": 0.0328,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.123,
        "d": 0.0082,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1311,
        "d": 0.0123,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1475,
        "d": 0.0123,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.1639,
        "d": 0.0123,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.1803,
        "d": 0.0123,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.1926,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.209,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.2131,
        "d": 0.0123,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.2295,
        "d": 0.0123,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.2459,
        "d": 0.0123,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2643,
        "d": 0.0123,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2807,
        "d": 0.0123,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.293,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.3094,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3135,
        "d": 0.0123,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.3299,
        "d": 0.0164,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3422,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3586,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.3627,
        "d": 0.0123,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.3791,
        "d": 0.0164,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.3791,
        "d": 0.0123,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.3955,
        "d": 0.0123,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.4242,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.4283,
        "d": 0.0246,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.457,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4775,
        "d": 0.0246,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.4775,
        "d": 0.0246,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.5082,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.5266,
        "d": 0.0246,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.5553,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.5594,
        "d": 0.0164,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.5881,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.625,
        "d": 0.0164,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.625,
        "d": 0.0246,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.6537,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6701,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.6906,
        "d": 0.0164,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.707,
        "d": 0.0164,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7234,
        "d": 0.0246,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.7541,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.7725,
        "d": 0.0246,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.7725,
        "d": 0.0246,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8033,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8217,
        "d": 0.0246,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8504,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.8545,
        "d": 0.0164,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8709,
        "d": 0.0123,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8873,
        "d": 0.0123,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9037,
        "d": 0.0123,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.9221,
        "d": 0.0123,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.9508,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.9672,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.9836,
        "d": 0.008,
        "m": 64,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-telemann-fantasia-12-moderato.json",
    "maxPolyphony": 4,
    "chordCount": 51,
    "sourceRepo": "bel28kent/telemann",
    "popularityScore": 86,
    "year": "1735",
    "eraOrStyle": "巴洛克压轴复调幻想曲 · Contrapuntal Solo Fantasia",
    "detailedIntro": "作为 1735 年《十二首无伴奏幻想曲》的压轴之卷，《a 小调第十二幻想曲》（TWV 40:25）首乐章《中板》融入了泰勒曼毕生钟爱的波兰民间舞曲韵味：微带棱角的切分节奏与深沉隽永的 a 小调双音、三音和弦水乳交融，既有北方巴洛克复调的庄重骨架，又散发着浓郁的东欧民谣风情。",
    "detailedIntroEn": "Closing Telemann’s 1735 solo violin collection, the opening Moderato of Fantasia No. 12 in A Minor (TWV 40:25) blends austere multi-stop counterpoint with subtle Polish-dance syncopations and expressive minor-key warmth.",
    "practiceTips": [
      "敏锐捕捉乐句中类似波洛奈兹（Polonaise）舞曲的第二拍或弱位重音倾向，用柔韧的弓速推力赋予节奏独特神采。",
      "a 小调空弦 A、D、G、E 均可参与共鸣，拉双音与和弦时借空弦泛音反复校对纯五度与小三度纯度。",
      "在单声部与双声部交替处保持音色连贯统一，使伴随声部自然浮现而不显生硬突兀。"
    ],
    "practiceTipsEn": [
      "Bring out the subtle Polish-dance syncopations and second-beat leans with warm bow-speed inflection.",
      "Use sympathetic open A, D, G, and E resonances to tune minor thirds and fifths cleanly inside multi-stop passages.",
      "Blend transitions between single-line phrases and two-voice double stops seamlessly without abrupt timbral bumps."
    ]
  },
  {
    "id": "vcl-pachelbel-canon",
    "slug": "pachelbel-canon-violin",
    "instrument": "violin",
    "titleZh": "D 大调卡农（原版三小提琴与通奏低音：第一小提琴全谱）",
    "titleEn": "Canon in D Major, P. 37 (Complete Original Violin I Part)",
    "composer": "约翰·帕赫贝尔 Johann Pachelbel",
    "category": "classical",
    "difficulty": 6,
    "difficultyLabel": "6 级",
    "bpm": 56,
    "tempoMarking": "Moderato (Andante)",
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
    "totalBeats": 217,
    "noteCount": 593,
    "description": "古典音乐史上流传最广的巴洛克杰作！收录帕赫贝尔《D 大调卡农》原谱完整第一小提琴声部（593 个音符），历经全套 28 段从沉静长音直至辉煌三十二分音符与切分跳进的层层变奏！",
    "techniqueFocus": [
      "从二分音符、四分音符逐步加密至十六分与三十二分音符走句的恒定节拍统御力",
      "D 大调第 1 至第 3 把位流畅换把与快速跨弦分解琶音",
      "中后段切分休止呼吸与亮丽高把位歌唱线条的动态渐强规划"
    ],
    "accentColor": "#d97706",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.0167,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0333,
        "d": 0.008,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.05,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0667,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.0889,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.1056,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1222,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.1389,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1556,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.1778,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.1944,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.2111,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2278,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.2444,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2667,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.2833,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3167,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.3333,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.3556,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.3722,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3889,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4056,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4222,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4444,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4611,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.4778,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4944,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5111,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.5333,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.55,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.5667,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.5833,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.6,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.6222,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6333,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.65,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.6611,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.675,
        "d": 0.008,
        "m": 61,
        "h": 1
      },
      {
        "s": 0.6944,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7056,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.7194,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.7333,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.7444,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.7639,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7778,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.7889,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.8056,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8167,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.8333,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.85,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8611,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.875,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8889,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9056,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.9194,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9333,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.9444,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9611,
        "d": 0.008,
        "m": 64,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-pachelbel-canon.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 100,
    "year": "ca. 1694",
    "eraOrStyle": "巴洛克固定低音卡农不朽名篇 · Iconic Baroque Ground-Bass Canon",
    "detailedIntro": "纽伦堡管风琴大师约翰·帕赫贝尔的《D 大调三小提琴与通奏低音卡农》（P. 37）在两小节八个低音组成的永恒和声循环（D—A—Bm—F♯m—G—D—G—A）之上，展开 28 段精妙绝伦的严格卡农变奏。不同于坊间简化的几十音片段，本谱源自 Mutopia 开源古谱库完整镌刻的第一小提琴（Violino I）全本（593 个音符），完整囊括开篇圣咏般的长音下沉、中段灿烂的三十二分音符音阶华彩、俏皮的切分对话以及庄严辉煌的尾声收束。",
    "detailedIntroEn": "Built over one of the most famous two-bar ground basses in music history, Johann Pachelbel’s Canon in D Major (P. 37) unfolds 28 cumulative variations in strict canon. Engraved complete from the Mutopia Project’s authentic Violino I part (593 notes—never a truncated excerpt!), it journeys from serene opening half notes through dazzling thirty-second-note runs and buoyant syncopations to its noble close.",
    "practiceTips": [
      "全曲最核心挑战是“稳住统一底拍”：开篇慢长音切勿起得太慢，为中段密集的三十二分音符华彩变奏预留从容清晰的跑动空间。",
      "进入著名的三十二分音符分解和弦与音阶高潮段时，收小弓幅至中弓灵敏区，左手手指轻快起落，让音流如清泉喷涌般晶莹。",
      "后半程带十六分休止符的切分变奏要准确数准空拍点，利用轻巧提弓展现室内乐重奏般的呼吸默契。"
    ],
    "practiceTipsEn": [
      "Choose a steady opening quarter-note pulse that allows the brilliant central thirty-second-note variations to articulate cleanly without dragging.",
      "Shift to compact, supple middle-bow strokes during the famous thirty-second-note scalar cascades while keeping left-hand finger action light.",
      "Count sixteenth-note rests precisely in the late syncopated variations so offbeat entrances sparkle with chamber poise."
    ]
  },
  {
    "id": "vcl-corelli-christmas-concerto-allegro",
    "slug": "corelli-christmas-concerto-op6-8-allegro-violin",
    "instrument": "violin",
    "titleZh": "g 小调大协奏曲「圣诞协奏曲」Op. 6 No. 8：第二乐章 快板（第一独奏小提琴）",
    "titleEn": "Concerto Grosso in G Minor, Op. 6 No. 8 (\"Christmas Concerto\"): II. Allegro",
    "composer": "阿尔坎杰罗·科雷利 Arcangelo Corelli",
    "category": "classical",
    "difficulty": 6,
    "difficultyLabel": "6 级",
    "bpm": 120,
    "tempoMarking": "Allegro",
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
    "totalBeats": 336,
    "noteCount": 246,
    "description": "现代小提琴学派奠基人科雷利最著名的《圣诞协奏曲》核心快板乐章，g 小调矫健奔放的连续八分与十六分音符走句尽显罗马巴洛克弦乐风范。",
    "techniqueFocus": [
      "意大利巴洛克学派饱满利落的中弓分弓（Détaché）发音",
      "g 小调模进链条（五度循环和声）的自然渐强渐弱呼吸",
      "第 1 至第 3 把位换把与跨弦跳进的干脆颗粒度"
    ],
    "accentColor": "#b45309",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.0104,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.0104,
        "d": 0.0208,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.0313,
        "d": 0.0104,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.0417,
        "d": 0.0313,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.0729,
        "d": 0.0104,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.1042,
        "d": 0.0208,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.125,
        "d": 0.0208,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.1458,
        "d": 0.0208,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.1667,
        "d": 0.0208,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.1875,
        "d": 0.0208,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.2292,
        "d": 0.0104,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.2396,
        "d": 0.0208,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.2604,
        "d": 0.0104,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.2708,
        "d": 0.0104,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.3021,
        "d": 0.0104,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.3125,
        "d": 0.0104,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3229,
        "d": 0.0104,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3333,
        "d": 0.0208,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.3542,
        "d": 0.0208,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.3958,
        "d": 0.0104,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.4063,
        "d": 0.0208,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.4271,
        "d": 0.0104,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.4375,
        "d": 0.0208,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.4583,
        "d": 0.0208,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.4896,
        "d": 0.0208,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.5104,
        "d": 0.0104,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5208,
        "d": 0.0208,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.5417,
        "d": 0.0208,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.5677,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.5729,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.5781,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.5833,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5885,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6094,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6146,
        "d": 0.0208,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.6354,
        "d": 0.0104,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.6458,
        "d": 0.0156,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6667,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.6719,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6771,
        "d": 0.0208,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.6979,
        "d": 0.0104,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.7083,
        "d": 0.0156,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7292,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.7344,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.7396,
        "d": 0.0208,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.7604,
        "d": 0.0104,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7708,
        "d": 0.0156,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.7917,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7969,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.8021,
        "d": 0.0104,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.8229,
        "d": 0.0104,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.8438,
        "d": 0.0104,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8646,
        "d": 0.0104,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.875,
        "d": 0.0104,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.8854,
        "d": 0.0104,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.9063,
        "d": 0.0104,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9271,
        "d": 0.0208,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.9479,
        "d": 0.0104,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.9583,
        "d": 0.0208,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9792,
        "d": 0.0104,
        "m": 67,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-corelli-christmas-concerto-allegro.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 88,
    "year": "ca. 1690 / pub. 1714",
    "eraOrStyle": "意大利巴洛克大协奏曲经典 · Italian Baroque Concerto Grosso",
    "detailedIntro": "阿尔坎杰罗·科雷利被尊为意大利巴洛克小提琴艺术之祖，其题献“为圣诞之夜而作”的《g 小调第八大协奏曲》（Op. 6 No. 8）享誉数百年。紧接在庄重引子之后的第二乐章《快板》（246 个音符）由第一独奏小提琴领衔冲锋，借经典的巴洛克五度循环模进迸发出炽热明朗的弦乐生命力。",
    "detailedIntroEn": "Inscribed “Fatto per la notte di Natale,” Arcangelo Corelli’s Concerto Grosso in G Minor, Op. 6 No. 8 stands as a cornerstone of Roman Baroque string writing. Its fiery second-movement Allegro (Concertino Violin I, 246 notes) propels crisp circle-of-fifths sequences with athletic détaché drive.",
    "practiceTips": [
      "用结实而富有弹性的中弓分弓拉出意大利巴洛克阳光饱满的音头，避免弓毛浮在弦面发虚。",
      "顺着科雷利标志性的五度循环模进设计阶梯式渐强或渐弱，让成串的八分、十六分音符富有方向感。",
      "注意 g 小调降 B、降 E 与导音升 F 的纯正音准，利用空弦 G、D 激发醇厚低音共鸣。"
    ],
    "practiceTipsEn": [
      "Engage the string cleanly in the middle of the bow for Corelli’s signature warm, ringing Italian détaché tone.",
      "Shape circle-of-fifths sequential chains with clear directional crescendos and terraced dynamic reliefs.",
      "Tune B-flat, E-flat, and leading-tone F-sharp against open G and D strings for resonant G-minor core sonority."
    ]
  },
  {
    "id": "vcl-corelli-gigue-polyphonic",
    "slug": "corelli-violin-sonata-giga-polyphonic-violin",
    "instrument": "violin",
    "titleZh": "降 B 大调小提琴复调吉格舞曲（科雷利独奏奏鸣曲选曲）",
    "titleEn": "Polyphonic Giga in B-Flat Major for Violin",
    "composer": "阿尔坎杰罗·科雷利 Arcangelo Corelli",
    "category": "classical",
    "difficulty": 9,
    "difficultyLabel": "9 级",
    "bpm": 132,
    "tempoMarking": "Allegro (Giga)",
    "timeSignature": {
      "numerator": 1,
      "denominator": 8
    },
    "timeSignatureChanges": [
      {
        "beat": 0.5,
        "numerator": 12,
        "denominator": 8
      },
      {
        "beat": 48.5,
        "numerator": 11,
        "denominator": 8
      },
      {
        "beat": 54,
        "numerator": 1,
        "denominator": 8
      },
      {
        "beat": 54.5,
        "numerator": 12,
        "denominator": 8
      },
      {
        "beat": 102.5,
        "numerator": 11,
        "denominator": 8
      },
      {
        "beat": 108,
        "numerator": 1,
        "denominator": 8
      },
      {
        "beat": 108.5,
        "numerator": 12,
        "denominator": 8
      },
      {
        "beat": 186.5,
        "numerator": 11,
        "denominator": 8
      },
      {
        "beat": 192,
        "numerator": 1,
        "denominator": 8
      },
      {
        "beat": 192.5,
        "numerator": 12,
        "denominator": 8
      },
      {
        "beat": 270.5,
        "numerator": 11,
        "denominator": 8
      }
    ],
    "keySignature": {
      "tonic": "Bb",
      "mode": "major",
      "sharps": -2,
      "labelZh": "降 B 大调 (2♭)",
      "labelEn": "B♭ Major (2♭)"
    },
    "pickupBeats": 0,
    "totalBeats": 276,
    "noteCount": 1042,
    "description": "直接启发巴赫与亨德尔的科雷利复调炫技吉格：全曲 1,042 个音符中密集编织了 360 处双音与三音和弦对位，展现罗马提琴学派的多声部绝技。",
    "techniqueFocus": [
      "高达 360 处双音与三音和弦在欢快吉格舞曲节奏中的敏捷连接",
      "持续低音或高音留指与另一声部快速流动音群的左右手分离控制",
      "降 B 大调多弦共鸣平衡与轻快折弓耐力"
    ],
    "accentColor": "#b45309",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 65,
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
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0425,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.0566,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.0708,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.0896,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.1038,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.1226,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.1462,
        "d": 0.008,
        "m": 89,
        "h": 1
      },
      {
        "s": 0.1604,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.1745,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.1887,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2028,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.217,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.2311,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.2547,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2783,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.3019,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.3113,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.3255,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3396,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3538,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.3632,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.3774,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.3868,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3962,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.4104,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.4198,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.434,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.4575,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.4764,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.4953,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.5142,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.5377,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5566,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5708,
        "d": 0.0142,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.5896,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.5991,
        "d": 0.0142,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.6179,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.6368,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.6557,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.6698,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.684,
        "d": 0.0236,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.7264,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.7406,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7689,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.7925,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8066,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.8208,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.8349,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8491,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.8679,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.8821,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.9009,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.9198,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.9434,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.9575,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.967,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.9811,
        "d": 0.008,
        "m": 79,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-corelli-gigue-polyphonic.json",
    "maxPolyphony": 3,
    "chordCount": 360,
    "sourceRepo": "GCraftsman/pd-score-corpus",
    "popularityScore": 87,
    "year": "1700",
    "eraOrStyle": "意大利巴洛克复调炫技舞曲 · Polyphonic Baroque Violin Giga",
    "detailedIntro": "早在巴赫创作《无伴奏奏鸣曲》之前二十年，科雷利 1700 年出版的小提琴作品便已将多声部双音赋格与炫技吉格推向高峰。这首《降 B 大调复调吉格舞曲》（1,042 个音符）在一把小提琴上密集交织出多达 360 处真实双音与三音和弦，跳跃的舞曲脉搏与连绵不绝的平行三度、六度及持续音对位令听者叹为观止。",
    "detailedIntroEn": "Two decades before Bach’s Köthen solos, Arcangelo Corelli pioneered multi-voice polyphonic brilliance on the violin. Spanning 1,042 notes and an astonishing 360 double- and triple-stop chord onsets, this B-Flat-Major Giga fuses infectious dance momentum with continuous contrapuntal mastery.",
    "practiceTips": [
      "面对密集的 360 处双音与三音和弦，右手切忌用力死压两弦：以轻快柔顺的弓速擦响双弦，保持吉格舞曲飞扬的弹性。",
      "当一声部奏持续长音而另一声部快速跑动时，长音手指稳定立住，跑动手指轻巧点按并及时放松拇指。",
      "先分声部慢练核对降 B 大调平行三度与六度纯律，待双指框架稳固后再逐步提至欢快舞曲速度。"
    ],
    "practiceTipsEn": [
      "Draw double and triple stops with buoyant bow speed rather than heavy vertical pressure so the Giga never loses its springing dance lilt.",
      "Keep sustaining pedal-tone fingers poised and arched while moving voices articulate lightly alongside a relaxed left thumb.",
      "Tune B-flat-major parallel thirds and sixths slowly in isolated pairs before accelerating to full performance tempo."
    ]
  },
  {
    "id": "vcl-handel-hwv361-2-allegro",
    "slug": "handel-violin-sonata-a-major-hwv361-allegro-violin",
    "instrument": "violin",
    "titleZh": "A 大调小提琴奏鸣曲 Op. 1 No. 3, HWV 361：第二乐章 快板",
    "titleEn": "Violin Sonata in A Major, Op. 1 No. 3, HWV 361: II. Allegro",
    "composer": "乔治·弗里德里希·亨德尔 George Frideric Handel",
    "category": "classical",
    "difficulty": 7,
    "difficultyLabel": "7 级",
    "bpm": 108,
    "tempoMarking": "Allegro",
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
    "totalBeats": 208,
    "noteCount": 534,
    "description": "亨德尔最光彩照人的小提琴奏鸣曲名章（534 个音符、16 处双音与三音和弦），神采奕奕的赋格风开篇主题与阳光清亮的跨弦十六分音符令人过耳难忘。",
    "techniqueFocus": [
      "亨德尔式挺拔自信的分弓起奏与十六分音符清晰颗粒",
      "A 大调高音区跨弦分解琶音与 16 处终止式多音和弦的爽朗共鸣",
      "连弓与分弓混合音型中的中弓弓段自如收放"
    ],
    "accentColor": "#ca8a04",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.0145,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0291,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.0436,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0581,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.0727,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.0872,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1047,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.1163,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.1308,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1483,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.1628,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.1744,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.1919,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.2064,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.2209,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.2326,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.25,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.2674,
        "d": 0.008,
        "m": 88,
        "h": 1
      },
      {
        "s": 0.2849,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.2994,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3198,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.3401,
        "d": 0.008,
        "m": 88,
        "h": 1
      },
      {
        "s": 0.3517,
        "d": 0.008,
        "m": 88,
        "h": 1
      },
      {
        "s": 0.3663,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.3808,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.3953,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.407,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4215,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.436,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4506,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.4622,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.4767,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4913,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.5029,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.5174,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.532,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.5465,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5581,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.5727,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.5872,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6017,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.6134,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.6279,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6424,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6744,
        "d": 0.0233,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.7151,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.7326,
        "d": 0.0116,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.7558,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7733,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8023,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.8256,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.8488,
        "d": 0.0116,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.8692,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8924,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.907,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.9215,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.936,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9593,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.9767,
        "d": 0.008,
        "m": 81,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-handel-hwv361-2-allegro.json",
    "maxPolyphony": 3,
    "chordCount": 16,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 91,
    "year": "ca. 1725",
    "eraOrStyle": "盛期巴洛克小提琴奏鸣曲 · High Baroque Violin Sonata",
    "detailedIntro": "亨德尔《A 大调小提琴奏鸣曲》（HWV 361，Op. 1 No. 3）是巴洛克小提琴文献中最受喜爱的阳光杰作。第二乐章《快板》（534 个音符，含 16 处双音与三音和弦）以跃动向上的赋格主题高调登场，明快流畅的十六分音符模进横跨四根琴弦，将意大利歌剧般的开朗歌唱性与器乐炫技完美融为一体。",
    "detailedIntroEn": "Celebrated as the brightest gem among George Frideric Handel’s violin sonatas, the second-movement Allegro of Sonata in A Major, HWV 361 (534 notes, 16 multi-stop chords) launches with a buoyant fugal theme and sweeps through radiant sixteenth-note sequences.",
    "practiceTips": [
      "开篇主题的前几个八分音符宜用饱满爽朗的巴洛克宽分弓奏出昂扬气势，随后的十六分音符保持均匀晶莹。",
      "跨弦分解和弦模进段落保持右臂肘部平稳移动，利用空弦 A 与 E 的自然明亮泛音放大共鸣。",
      "乐句收束处的三音与双音和弦折奏要干净果断，展现亨德尔音乐豪迈大气的剧场风范。"
    ],
    "practiceTipsEn": [
      "Launch the opening eighth-note motto with ringing, confident Baroque détaché before spinning crisp, even sixteenth-note runs.",
      "Guide string-crossing arpeggio sequences smoothly from the upper arm while letting open A and E strings add natural brilliance.",
      "Roll cadential double and triple stops decisively to capture Handel’s grand theatrical flair."
    ]
  },
  {
    "id": "vcl-handel-hwv370-1-adagio",
    "slug": "handel-violin-sonata-f-major-hwv370-adagio-violin",
    "instrument": "violin",
    "titleZh": "F 大调小提琴奏鸣曲 Op. 1 No. 12, HWV 370：第一乐章 柔板",
    "titleEn": "Violin Sonata in F Major, Op. 1 No. 12, HWV 370: I. Adagio",
    "composer": "乔治·弗里德里希·亨德尔 George Frideric Handel",
    "category": "classical",
    "difficulty": 6,
    "difficultyLabel": "6 级",
    "bpm": 52,
    "tempoMarking": "Adagio",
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
    "totalBeats": 162,
    "noteCount": 427,
    "description": "宽广温润的 F 大调巴洛克歌剧咏叹调式柔板（427 个音符），在庄重舒缓的 3/4 拍步调中流淌出尊贵高雅的抒情旋律与精致装饰走句。",
    "techniqueFocus": [
      "慢速 3/4 拍长线条歌唱弓法与细腻的渐强渐弱揉弦塑形",
      "附点节奏与三十二分音符装饰花奏在庄重慢拍中的从容嵌入",
      "F 大调第 1 至第 3 把位柔和顺畅的换把连接"
    ],
    "accentColor": "#ca8a04",
    "previewNotes": [
      {
        "s": 0.0238,
        "d": 0.0238,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.0476,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.0595,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0714,
        "d": 0.0119,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.0893,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.1071,
        "d": 0.0119,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.131,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.1429,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.1548,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1667,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1786,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.1905,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.2024,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2143,
        "d": 0.0119,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.2321,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.25,
        "d": 0.0119,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.2798,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.2857,
        "d": 0.0119,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.3095,
        "d": 0.0119,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3333,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.3452,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.3571,
        "d": 0.0119,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.381,
        "d": 0.0119,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.4048,
        "d": 0.0119,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.4226,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.4405,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.4524,
        "d": 0.0238,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.4821,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.494,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.506,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.5179,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.5298,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.5417,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5774,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.5893,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.6012,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.6131,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.6488,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.6607,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.6726,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.6845,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.7202,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.7321,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.744,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.756,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.7679,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.7798,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.7976,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.8095,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8214,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8333,
        "d": 0.0119,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8512,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.869,
        "d": 0.0119,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8929,
        "d": 0.0119,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.9107,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.9226,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9345,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.9464,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.9643,
        "d": 0.0119,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9881,
        "d": 0.008,
        "m": 76,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-handel-hwv370-1-adagio.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 88,
    "year": "ca. 1730",
    "eraOrStyle": "巴洛克歌剧风抒情奏鸣曲 · Cantabile Baroque Sonata",
    "detailedIntro": "作为世界各地小提琴中高级教学与音乐会的经典曲目，《F 大调小提琴奏鸣曲》（HWV 370，Op. 1 No. 12）第一乐章《柔板》充分展现了歌剧巨匠亨德尔无与伦比的旋律天赋。全曲 427 个音符在温暖醇厚的 F 大调 3/4 拍中徐徐铺开，既有威严高贵的附点宣叙姿态，又饱含柔情似水的歌唱长弧线。",
    "detailedIntroEn": "A beloved staple of recital and conservatory repertoire, the opening 3/4 Adagio of Handel’s Violin Sonata in F Major, HWV 370 (427 notes) channels the composer’s operatic bel canto gift through noble dotted gestures and warmly arched cantabile lines.",
    "practiceTips": [
      "想象意大利巴洛克歌剧歌唱家的宽广胸腔共鸣，下弓沉稳饱满，换弓边缘轻柔绵密不断气。",
      "附点后的短促十六分与三十二分装饰音应优雅含蓄，顺着节拍呼吸自然带出，切忌生硬抢拍。",
      "注意 F 大调中降 B 与空弦 A、D 的温润音程关系，配合温暖适度的揉弦奏出醇厚金色音质。"
    ],
    "practiceTipsEn": [
      "Model your bow stroke on an operatic bel canto voice, drawing deep, sustained tone with cushioned, seamless bow changes.",
      "Tuck short dotted pick-ups and thirty-second ornamental turns gracefully inside the slow 3/4 pulse without rushing.",
      "Tune B-flats warmly against open D and A resonance while shaping phrases with noble, singing vibrato."
    ]
  },
  {
    "id": "vcl-handel-sarabande-hwv437",
    "slug": "handel-sarabande-in-d-minor-hwv437-violin",
    "instrument": "violin",
    "titleZh": "d 小调萨拉班德舞曲 HWV 437",
    "titleEn": "Sarabande in D Minor, HWV 437",
    "composer": "乔治·弗里德里希·亨德尔 George Frideric Handel",
    "category": "classical",
    "difficulty": 4,
    "difficultyLabel": "4 级",
    "bpm": 64,
    "tempoMarking": "Largo (Sarabande)",
    "timeSignature": {
      "numerator": 3,
      "denominator": 2
    },
    "keySignature": {
      "tonic": "D",
      "mode": "minor",
      "sharps": -1,
      "labelZh": "d 小调 (1♭)",
      "labelEn": "D Minor (1♭)"
    },
    "pickupBeats": 0,
    "totalBeats": 238,
    "noteCount": 110,
    "description": "因库布里克电影《巴里·林登》响彻全球的亨德尔不朽名篇：庄严肃穆的三拍子萨拉班德节奏与跨越数十小节的宏大动力递增直击人心。",
    "techniqueFocus": [
      "萨拉班德舞曲“重音微倾第二拍”的古典庄严步态",
      "慢速长弓在 d 小调低中音区（G 弦与 D 弦）的浑厚核心发音",
      "主题与变奏逐段递增弓压与揉弦强度的宏观层次设计"
    ],
    "accentColor": "#991b1b",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.0392,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0392,
        "d": 0.0392,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.098,
        "d": 0.0196,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1176,
        "d": 0.0392,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.1569,
        "d": 0.0392,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.2353,
        "d": 0.0392,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.2745,
        "d": 0.0392,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.3333,
        "d": 0.0196,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.3529,
        "d": 0.0392,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.3922,
        "d": 0.0392,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.4706,
        "d": 0.0392,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5098,
        "d": 0.0392,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5686,
        "d": 0.0196,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.5882,
        "d": 0.0392,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.6275,
        "d": 0.0392,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.6863,
        "d": 0.0196,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7059,
        "d": 0.0392,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.7451,
        "d": 0.0392,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.8039,
        "d": 0.0196,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8235,
        "d": 0.0784,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9216,
        "d": 0.0196,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.9412,
        "d": 0.0196,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9608,
        "d": 0.0196,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9804,
        "d": 0.0196,
        "m": 77,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-handel-sarabande-hwv437.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "GCraftsman/pd-score-corpus",
    "popularityScore": 94,
    "year": "1733",
    "eraOrStyle": "巴洛克庄严舞曲经典 · Iconic Baroque Sarabande",
    "detailedIntro": "亨德尔《d 小调萨拉班德舞曲》（源自 1733 年组曲 HWV 437）以极致简练的法国福利亚（Folia）式三拍子庄严脉络，谱写出巴洛克时代最具宿命感与崇高感的旋律之一。本谱收录小提琴主奏声部（110 个音符），从深沉内敛的低语起步，在严谨对称的乐句重现中层层积蓄直抵灵魂深处的悲壮力量。",
    "detailedIntroEn": "Immortalized in concert halls and cinema alike, George Frideric Handel’s Sarabande in D Minor (HWV 437, 1733; 110 notes) builds extraordinary tragic grandeur out of spare, noble triple-meter phrases weighted on beat two.",
    "practiceTips": [
      "每一小节第二拍长音都是萨拉班德的灵魂重心，用稳健深沉的弓速轻轻推开，第三拍留出庄重的呼吸停顿。",
      "前段用靠近指板的克制弱音（p）营造肃穆远景，后段变奏逐步将触弦点移近琴码，释放浑厚磅礴的强音共鸣。",
      "严格校准 d 小调降 B 与升 C 导音的纯律张力，借空弦 D 与 A 的自然泛音赋予音色古朴苍劲的雕塑感。"
    ],
    "practiceTipsEn": [
      "Give beat two of each triple-meter bar a dignified bow-speed lean, leaving a poised breath after beat three.",
      "Begin in a hushed, veiled piano near the fingerboard and shift gradually closer to the bridge on later phrases for monumental dynamic growth.",
      "Tune B-flat and leading-tone C-sharp with expressive accuracy against open D and A strings for dark, sculptural resonance."
    ]
  },
  {
    "id": "vcl-vivaldi-spring-1",
    "slug": "vivaldi-spring-violin",
    "instrument": "violin",
    "titleZh": "四季·春 E 大调小提琴协奏曲 Op. 8 No. 1, RV 269：第一乐章 快板",
    "titleEn": "The Four Seasons, \"Spring\" in E Major, Op. 8 No. 1, RV 269: I. Allegro",
    "composer": "安东尼奥·维瓦尔第 Antonio Vivaldi",
    "category": "classical",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 108,
    "tempoMarking": "Allegro",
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
    "totalBeats": 328.5,
    "noteCount": 820,
    "description": "人类音乐史上辨识度最高的小提琴名篇！收录维瓦尔第《四季·春》第一乐章原谱完整独奏小提琴声部（820 个音符），生动再现春临大地的欢庆全奏、清脆鸟鸣颤音、潺潺春水连弓与骤雨雷电三十二分音符急流。",
    "techniqueFocus": [
      "开篇“春临大地”全奏主题爽朗利落的巴洛克分弓与明暗强弱回声（f / p）对比",
      "高把位“百鸟欢唱”同音反复、颤音与双音插段的清脆指尖弹性",
      "“春雷闪电”段落低弦三十二分音符急流与高把位大跳琶音的敏捷右臂爆发"
    ],
    "accentColor": "#16a34a",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.0145,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.0291,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.0465,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.061,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.0814,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.0959,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1105,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1279,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.1424,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1599,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1919,
        "d": 0.0233,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.3314,
        "d": 0.0116,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.3663,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4012,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.4302,
        "d": 0.0116,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.4709,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.4985,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.5058,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.5131,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.5218,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.5291,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.5378,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.5451,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5654,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.5727,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.5916,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.6003,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.6076,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.6163,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.6235,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.6308,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.6415,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.6512,
        "d": 0.008,
        "m": 88,
        "h": 1
      },
      {
        "s": 0.6628,
        "d": 0.008,
        "m": 87,
        "h": 1
      },
      {
        "s": 0.6725,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.7054,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.7151,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.7248,
        "d": 0.008,
        "m": 90,
        "h": 1
      },
      {
        "s": 0.7364,
        "d": 0.008,
        "m": 88,
        "h": 1
      },
      {
        "s": 0.7461,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.7791,
        "d": 0.008,
        "m": 92,
        "h": 1
      },
      {
        "s": 0.7888,
        "d": 0.008,
        "m": 87,
        "h": 1
      },
      {
        "s": 0.7984,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.8101,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.8198,
        "d": 0.0116,
        "m": 88,
        "h": 1
      },
      {
        "s": 0.8527,
        "d": 0.008,
        "m": 92,
        "h": 1
      },
      {
        "s": 0.8624,
        "d": 0.008,
        "m": 88,
        "h": 1
      },
      {
        "s": 0.874,
        "d": 0.008,
        "m": 87,
        "h": 1
      },
      {
        "s": 0.8837,
        "d": 0.008,
        "m": 92,
        "h": 1
      },
      {
        "s": 0.8934,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.905,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.9147,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.9264,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.936,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.9457,
        "d": 0.008,
        "m": 87,
        "h": 1
      },
      {
        "s": 0.9574,
        "d": 0.008,
        "m": 87,
        "h": 1
      },
      {
        "s": 0.9671,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.9787,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.9884,
        "d": 0.008,
        "m": 85,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-vivaldi-spring-1.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 100,
    "year": "ca. 1720 / pub. 1725",
    "eraOrStyle": "巴洛克标题小提琴协奏曲巅峰 · Iconic Baroque Program Concerto",
    "detailedIntro": "出版于 1725 年阿姆斯特丹《和声与创意的尝试》（Op. 8）之首的《E 大调第一协奏曲“春”》（RV 269），开创了西方标题协奏曲的壮丽先河。维瓦尔第在总谱上亲自附上十四行诗：欢乐的“春临大地”全奏回旋主题（Ritornello）先后引出独奏小提琴模仿百鸟争鸣的高音华彩、微风轻拂泉水潺潺的柔顺十六分音符连弓，以及乌云蔽日电闪雷鸣的三十二分音符风暴，最终鸟语重回晴空。本谱直接提取自 Mutopia 原谱独奏小提琴（Violino principale）声部，完整呈现全曲 820 个音符。",
    "detailedIntroEn": "Opening Antonio Vivaldi’s 1725 Amsterdam collection Il cimento dell’armonia e dell’inventione, Op. 8, “La Primavera” (RV 269) is the quintessential Baroque violin showpiece. Extracted complete from the Mutopia Project’s authentic Violino principale solo part (820 notes), its joyous E-major ritornellos frame vivid solo episodes depicting jubilant birdsong trills, murmuring streams, and flashing thirty-second-note spring thunder.",
    "practiceTips": [
      "开篇著名的八分音符主题必须做出斩钉截铁的强奏（f）与第二次重复时立刻退至指板侧的弱奏回声（p），这正是维瓦尔第巴洛克阳光对比的灵魂。",
      "“群鸟欢歌”独奏插段位于 E 弦高把位，左手手指垂直轻快敲击指板，右手用接近弓尖至中弓的极小弓幅奏出清脆透明的鸟鸣颗粒。",
      "“春雷闪电”段落从低音弦三十二分音符同音震音瞬间窜上高把位琶音时，提前固定右手腕弹性并用大臂果断切换弦平面。"
    ],
    "practiceTipsEn": [
      "Deliver the famous opening E-major ritornello with crisp terraced dynamics, contrasting a ringing bridge-side forte against an immediate fingerboard-side echo piano.",
      "In the high-register birdsong solo episode, keep left-hand fingertips light and vertical while using compact upper-middle bow strokes for crystalline chirp articulation.",
      "During the spring-thunderstorm episode, drive thirty-second-note tremolos from a relaxed wrist and pivot the upper arm decisively across wide ascending triad leaps."
    ]
  },
  {
    "id": "vcl-vivaldi-spring-2",
    "slug": "vivaldi-four-seasons-spring-2-largo-violin",
    "instrument": "violin",
    "titleZh": "四季·春 E 大调小提琴协奏曲 Op. 8 No. 1, RV 269：第二乐章 广板",
    "titleEn": "The Four Seasons, \"Spring\" in E Major, Op. 8 No. 1, RV 269: II. Largo e pianissimo sempre",
    "composer": "安东尼奥·维瓦尔第 Antonio Vivaldi",
    "category": "classical",
    "difficulty": 5,
    "difficultyLabel": "5 级",
    "bpm": 48,
    "tempoMarking": "Largo e pianissimo sempre",
    "timeSignature": {
      "numerator": 3,
      "denominator": 4
    },
    "keySignature": {
      "tonic": "C#",
      "mode": "minor",
      "sharps": 4,
      "labelZh": "升 C 小调 (4♯)",
      "labelEn": "C♯ Minor (4♯)"
    },
    "pickupBeats": 0,
    "totalBeats": 108,
    "noteCount": 85,
    "description": "描绘牧羊人在繁花草地上酣睡的升 c 小调静谧田园广板，独奏小提琴以悠长柔美的附点歌唱长线漂浮于春日下午的暖风之中。",
    "techniqueFocus": [
      "升 c 小调（四升号）慢速歌唱长线条的持续弓速与柔润音色",
      "3/4 拍舒缓附点音型与长延留音之间的无痕换弓连接",
      "“始终极弱（pianissimo sempre）”背景下的通透核心发音"
    ],
    "accentColor": "#15803d",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.0263,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.0263,
        "d": 0.0132,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.0395,
        "d": 0.0132,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.0526,
        "d": 0.0526,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.1053,
        "d": 0.0263,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.1316,
        "d": 0.0263,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.1579,
        "d": 0.0263,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.1842,
        "d": 0.0395,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2237,
        "d": 0.0132,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.2368,
        "d": 0.0263,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.2632,
        "d": 0.0263,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.2895,
        "d": 0.0263,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3158,
        "d": 0.0263,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.3421,
        "d": 0.0132,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.3553,
        "d": 0.0132,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.3684,
        "d": 0.0789,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.4474,
        "d": 0.0263,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.4737,
        "d": 0.0263,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.5,
        "d": 0.0132,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.5132,
        "d": 0.0132,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.5263,
        "d": 0.0526,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.5789,
        "d": 0.0263,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.6053,
        "d": 0.0263,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.6316,
        "d": 0.0263,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.6579,
        "d": 0.0263,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.6842,
        "d": 0.0263,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.7368,
        "d": 0.0263,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.7632,
        "d": 0.0263,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.7895,
        "d": 0.0263,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.8158,
        "d": 0.0263,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8421,
        "d": 0.0263,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.8684,
        "d": 0.0263,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.8947,
        "d": 0.0263,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9211,
        "d": 0.0526,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.9737,
        "d": 0.0263,
        "m": 73,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-vivaldi-spring-2.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 90,
    "year": "ca. 1720 / pub. 1725",
    "eraOrStyle": "巴洛克田园牧歌慢乐章 · Pastoral Baroque Largo",
    "detailedIntro": "按照维瓦尔第《春》十四行诗意象，第二乐章升 c 小调《广板》描绘牧羊人在树叶沙沙作响（乐队第一、二小提琴连绵起伏）与忠犬轻吠（中提琴短促重音）的陪伴下恬静安眠，而独奏小提琴则化作牧羊人梦境中悠然飘荡的歌咏旋律（85 个精炼歌唱音符）。",
    "detailedIntroEn": "Illustrating Vivaldi’s sonnet scene of a goatherd slumbering in a whispering meadow beside his faithful dog, the C-sharp-minor Largo of “Spring” (RV 269, Violino principale, 85 notes) floats an exquisite, dreamy cantilena above hushed string murmurs.",
    "practiceTips": [
      "用蓬松平缓的长弓轻轻浮在弦面上推进，让升 c 小调旋律如午后睡梦般宁静舒展。",
      "附点四分音符与跨小节延留长音之间保持连绵不断的气息支持，切忌每小节停弓断句。",
      "校准升 c 小调中升 B 导音与主音升 C 的细腻半音倾向，配合柔和窄幅揉弦营造诗意氛围。"
    ],
    "practiceTipsEn": [
      "Float the bow gently with unhurried speed to evoke the serene daydream atmosphere of Vivaldi’s slumbering shepherd.",
      "Sustain seamless air across tied long notes and dotted rhythms rather than breaking phrases at every barline.",
      "Intone leading-tone B-sharps sensitively into C-sharp while coloring sustained tones with gentle, narrow vibrato."
    ]
  },
  {
    "id": "vcl-vivaldi-spring-3",
    "slug": "vivaldi-four-seasons-spring-3-danza-pastorale-violin",
    "instrument": "violin",
    "titleZh": "四季·春 E 大调小提琴协奏曲 Op. 8 No. 1, RV 269：第三乐章 田园舞曲（快板）",
    "titleEn": "The Four Seasons, \"Spring\" in E Major, Op. 8 No. 1, RV 269: III. Allegro (Danza pastorale)",
    "composer": "安东尼奥·维瓦尔第 Antonio Vivaldi",
    "category": "classical",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 112,
    "tempoMarking": "Allegro (Danza pastorale)",
    "timeSignature": {
      "numerator": 12,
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
    "totalBeats": 534,
    "noteCount": 794,
    "description": "伴随乡村风笛声欢舞的 12/8 拍《春》之终章（794 个音符、24 处双音），在摇曳的西西里式舞步与辉煌高把位空弦持续双音华彩中喜庆收官。",
    "techniqueFocus": [
      "12/8 拍田园舞曲“长—短—长—短”摇摆附点律动的轻盈控弓",
      "模仿乡村风笛的持续空弦双音（24 处双音）与按音旋律的音量平衡",
      "转入小调阴影插段时的连弓叹息表情与大调回归的明亮音色反差"
    ],
    "accentColor": "#16a34a",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.0111,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.0222,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.0278,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.0444,
        "d": 0.0333,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.05,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.0667,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.0778,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.0861,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.0944,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1056,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1167,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.1333,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.1444,
        "d": 0.0111,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.1528,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1583,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1722,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.1778,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.1944,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.2111,
        "d": 0.0111,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2167,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.225,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2333,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.2444,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.2611,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.2722,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.2944,
        "d": 0.0167,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3111,
        "d": 0.1,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3444,
        "d": 0.0167,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.3778,
        "d": 0.0167,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.4111,
        "d": 0.0167,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.4611,
        "d": 0.0167,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.4833,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.5111,
        "d": 0.0167,
        "m": 87,
        "h": 1
      },
      {
        "s": 0.5444,
        "d": 0.0167,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.5778,
        "d": 0.0167,
        "m": 87,
        "h": 1
      },
      {
        "s": 0.6278,
        "d": 0.0167,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.6444,
        "d": 0.0167,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.6611,
        "d": 0.0167,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.6778,
        "d": 0.0167,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.6944,
        "d": 0.0667,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7111,
        "d": 0.0167,
        "m": 87,
        "h": 1
      },
      {
        "s": 0.7611,
        "d": 0.0167,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.7778,
        "d": 0.0167,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.7944,
        "d": 0.0167,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.8167,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.8278,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.8389,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8556,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.8639,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.8778,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.8889,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.9,
        "d": 0.008,
        "m": 87,
        "h": 1
      },
      {
        "s": 0.9111,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.9278,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.9389,
        "d": 0.008,
        "m": 87,
        "h": 1
      },
      {
        "s": 0.95,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.9639,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.9722,
        "d": 0.008,
        "m": 87,
        "h": 1
      },
      {
        "s": 0.9889,
        "d": 0.008,
        "m": 80,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-vivaldi-spring-3.json",
    "maxPolyphony": 2,
    "chordCount": 24,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 93,
    "year": "ca. 1720 / pub. 1725",
    "eraOrStyle": "巴洛克风笛田园终曲 · Pastoral Bagpipe Finale",
    "detailedIntro": "《四季·春》终乐章标记为《田园舞曲》（Danza pastorale）：在低弦模仿乡村风笛（Musette）的五度持续音衬托下，仙女与牧羊人在春日晴空下翩翩起舞。本谱收录完整独奏小提琴声部（794 个音符、24 处真实双音），包含极具特色的空弦持续双音华彩与充满戏剧性的小调半音转调插段。",
    "detailedIntroEn": "Crowning Vivaldi’s “Spring” (RV 269), the 12/8 Danza pastorale (Violino principale, 794 notes, 24 double stops) sets nymphs and shepherds dancing to rustic bagpipe drones, highlighted by drone-accompanied solo double stops and expressive minor-key chromatic detours.",
    "practiceTips": [
      "按 12/8 拍每小节四大拍的自然摇曳感运弓，让长短交替的牧歌舞步轻快富有弹性。",
      "演奏带持续空弦的风笛式双音华彩时，按音手指高高立起避开邻弦，保持双弦贴弓平稳均匀。",
      "中段滑入阴郁小调连弓叹息时立刻柔化触弦并拉长气息，待重返 E 大调主部时再度绽放阳光光彩。"
    ],
    "practiceTipsEn": [
      "Feel the 12/8 meter in four buoyant dotted-quarter beats per bar so the rustic pastoral dance swings naturally.",
      "Arch stopped fingers cleanly clear of ringing drone strings during the bagpipe-inspired double-stop solo episodes.",
      "Darken bow contact through the poignant minor-key chromatic episode before brightening brilliantly for the final E-major return."
    ]
  },
  {
    "id": "vcl-vivaldi-summer-1",
    "slug": "vivaldi-four-seasons-summer-1-allegro-non-molto-violin",
    "instrument": "violin",
    "titleZh": "四季·夏 g 小调小提琴协奏曲 Op. 8 No. 2, RV 315：第一乐章 不太快的快板",
    "titleEn": "The Four Seasons, \"Summer\" in G Minor, Op. 8 No. 2, RV 315: I. Allegro non molto",
    "composer": "安东尼奥·维瓦尔第 Antonio Vivaldi",
    "category": "classical",
    "difficulty": 9,
    "difficultyLabel": "9 级",
    "bpm": 96,
    "tempoMarking": "Allegro non molto – Allegro",
    "timeSignature": {
      "numerator": 3,
      "denominator": 8
    },
    "timeSignatureChanges": [
      {
        "beat": 45,
        "numerator": 4,
        "denominator": 4
      },
      {
        "beat": 129,
        "numerator": 3,
        "denominator": 8
      }
    ],
    "keySignature": {
      "tonic": "G",
      "mode": "minor",
      "sharps": -2,
      "labelZh": "g 小调 (2♭)",
      "labelEn": "G Minor (2♭)"
    },
    "pickupBeats": 0,
    "totalBeats": 315,
    "noteCount": 1230,
    "description": "从烈日炙烤下的困倦叹息突然引爆布谷鸟啼鸣与北风狂袭的《四季·夏》首乐章（1,230 个音符），集慵懒切分、清越鸟鸣与狂暴三十二分音符风暴于一身。",
    "techniqueFocus": [
      "开篇闷热慵懒的断续八分音符叹息向突发狂风急板的瞬间爆发切换",
      "模仿布谷鸟（大三度/小三度跳进）、斑鸠与金翅雀的独奏拟声华彩技巧",
      "“北风怒号”段落高速三十二分音符跨弦风暴的右手腕控制力"
    ],
    "accentColor": "#dc2626",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.013,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.0227,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.0341,
        "d": 0.008,
        "m": 91,
        "h": 1
      },
      {
        "s": 0.0455,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.0568,
        "d": 0.008,
        "m": 91,
        "h": 1
      },
      {
        "s": 0.0887,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.1039,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.119,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.1342,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.1494,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.1688,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.1932,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.2143,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.2386,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.2597,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.2841,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.3036,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.3182,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.3295,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3409,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.3523,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.3636,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.375,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3864,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.3977,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4091,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.4205,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4318,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.4432,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4545,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.4659,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4756,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.487,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.4984,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5097,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.5211,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5325,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.5438,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5552,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.5666,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.5779,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.5893,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.6006,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.612,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.6234,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.6347,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6445,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6558,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.6672,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6786,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6899,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.7013,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7532,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.8052,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.8312,
        "d": 0.0097,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.8604,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8896,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.9188,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.9416,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.9708,
        "d": 0.008,
        "m": 71,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-vivaldi-summer-1.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 95,
    "year": "ca. 1720 / pub. 1725",
    "eraOrStyle": "巴洛克戏剧性标题协奏曲 · Dramatic Baroque Program Concerto",
    "detailedIntro": "维瓦尔第《四季·夏》（Op. 8 No. 2, RV 315）第一乐章是一部跌宕起伏的微型自然戏剧（独奏小提琴声部共 1,230 个音符）：开篇在 3/8 拍沉重断续的闷热喘息中起步，独奏小提琴随即惟妙惟肖地唤醒布谷鸟、斑鸠与金翅雀的清啼；正当微风轻拂之际，凌厉的北风骤然席卷而来，三十二分音符风暴与牧羊人惊恐的哀叹交织成震撼人心的巴洛克音画。",
    "detailedIntroEn": "A miniature tone drama spanning 1,230 solo violin notes, the opening movement of Vivaldi’s “Summer” (Op. 8 No. 2, RV 315) moves from languid 3/8 heat-exhausted sighs to virtuosic imitations of the cuckoo, turtledove, and goldfinch before fierce Boreas north-wind gales erupt in thirty-second-note fury.",
    "practiceTips": [
      "开篇描绘酷暑困倦的断续音符要用极轻柔慵懒的触弦呼吸，为后面北风突袭预留巨大的戏剧爆发空间。",
      "模仿布谷鸟持续重复跨弦跳音时，保持右腕弹性稳定、左手两指预先按好把位，让鸟啼清亮精准。",
      "北风狂飙的三十二分音符风暴段紧贴琴码附近用小而紧实的弓幅疾奏，确保高速音流具有穿透力而不散乱。"
    ],
    "practiceTipsEn": [
      "Understate the opening heat-weary sighs with veiled, drooping bow releases to maximize the shock of the sudden storm eruptions.",
      "Keep fingers pre-planted across the cuckoo’s recurring third leaps so rapid string-crossing calls ring with crisp clarity.",
      "Play the Boreas windstorm bursts close to the bridge with compact, focused strokes so thirty-second-note cascades cut cleanly."
    ]
  },
  {
    "id": "vcl-vivaldi-summer-2",
    "slug": "vivaldi-four-seasons-summer-2-adagio-violin",
    "instrument": "violin",
    "titleZh": "四季·夏 g 小调小提琴协奏曲 Op. 8 No. 2, RV 315：第二乐章 柔板—急板",
    "titleEn": "The Four Seasons, \"Summer\" in G Minor, Op. 8 No. 2, RV 315: II. Adagio e piano – Presto e forte",
    "composer": "安东尼奥·维瓦尔第 Antonio Vivaldi",
    "category": "classical",
    "difficulty": 6,
    "difficultyLabel": "6 级",
    "bpm": 48,
    "tempoMarking": "Adagio e piano – Presto e forte",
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
    "totalBeats": 88,
    "noteCount": 63,
    "description": "雷暴逼近前夜的不安柔板：独奏小提琴凄婉绵长的 g 小调哀歌数度被远处闷雷惊断，为终乐章著名《夏暴风雨》蓄满千钧悬念。",
    "techniqueFocus": [
      "柔弱哀婉的慢速长线条（Adagio e piano）与远处突发雷声的心理张力衔接",
      "g 小调半音下行与附点叹息音型的细腻揉弦与弓速渐变",
      "结尾半终止悬停在属和弦上的紧凑戏剧留白"
    ],
    "accentColor": "#b91c1c",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.0395,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.0395,
        "d": 0.0132,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.0526,
        "d": 0.0395,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.0921,
        "d": 0.0132,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.1053,
        "d": 0.0263,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1316,
        "d": 0.0263,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.1579,
        "d": 0.0526,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.3158,
        "d": 0.0395,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.3553,
        "d": 0.0132,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.3684,
        "d": 0.0395,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.4079,
        "d": 0.0132,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.4211,
        "d": 0.0197,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.4408,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4474,
        "d": 0.0263,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.4737,
        "d": 0.0395,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.5132,
        "d": 0.0132,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.5263,
        "d": 0.0395,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.5658,
        "d": 0.0132,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.5789,
        "d": 0.0197,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.5987,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6053,
        "d": 0.0263,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6316,
        "d": 0.0395,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.6711,
        "d": 0.0132,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.6842,
        "d": 0.0395,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.7237,
        "d": 0.0132,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.7368,
        "d": 0.0395,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.7763,
        "d": 0.0132,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7895,
        "d": 0.0395,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.8289,
        "d": 0.0132,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8421,
        "d": 0.0395,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.8816,
        "d": 0.0132,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8947,
        "d": 0.0132,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.9079,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.9145,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.9211,
        "d": 0.0197,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.9408,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.9474,
        "d": 0.0263,
        "m": 79,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-vivaldi-summer-2.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 89,
    "year": "ca. 1720 / pub. 1725",
    "eraOrStyle": "巴洛克明暗戏剧慢乐章 · Chiaroscuro Baroque Adagio",
    "detailedIntro": "《四季·夏》第二乐章生动刻画了暴风雨降临前闷热难眠的夏夜：牧羊人在蚊蝇嗡鸣与远处滚滚闷雷（乐队突发的急板强音震音）惊扰下辗转反侧，独奏小提琴（Violino principale，63 个凝练音符）在四次雷鸣间隙反复吟唱出苍凉不安的 g 小调咏叹调，直接推开终乐章狂风暴雨的大门。",
    "detailedIntroEn": "Capturing the oppressive stillness before a summer tempest, the Adagio of Vivaldi’s “Summer” (RV 315, Violino principale, 63 notes) weaves a haunted, weary G-minor cantilena repeatedly interrupted by distant Presto thunderclaps.",
    "practiceTips": [
      "独奏长音与附点下行旋律保持极弱而凝聚的张力音色（如同屏息凝神），与乐队突然炸响的雷声形成强烈戏剧反差。",
      "在每一句被打断前的尾音不要松懈塌陷，带着悬而未决的紧迫呼吸接入休止。",
      "仔细校准 g 小调降 E 与升 F 之间的半音及增二度色彩，凸显暴风雨前夕的阴郁氛围。"
    ],
    "practiceTipsEn": [
      "Draw a hushed yet taut piano tone on the solo cantilena—like held breath—to heighten the drama of the interrupting thunder bursts.",
      "Keep inner tension alive right up to each interrupted phrase ending rather than letting the tone sag.",
      "Tune E-flat and F-sharp with dark expressive precision to underscore the brooding pre-storm atmosphere."
    ]
  },
  {
    "id": "vcl-vivaldi-summer-3",
    "slug": "vivaldi-four-seasons-summer-3-presto-storm-violin",
    "instrument": "violin",
    "titleZh": "四季·夏 g 小调小提琴协奏曲 Op. 8 No. 2, RV 315：第三乐章 急板「夏暴风雨」",
    "titleEn": "The Four Seasons, \"Summer\" in G Minor, Op. 8 No. 2, RV 315: III. Presto (\"Summer Storm\")",
    "composer": "安东尼奥·维瓦尔第 Antonio Vivaldi",
    "category": "classical",
    "difficulty": 10,
    "difficultyLabel": "10 级",
    "bpm": 136,
    "tempoMarking": "Presto (Tempo impetuoso d’estate)",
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
    "totalBeats": 390,
    "noteCount": 1400,
    "description": "古典小提琴炫技曲目中火力最猛烈的风暴名篇！全曲 1,400 个高速十六分音符与多音和弦倾泻而下，以闪电飞奔的音阶、冰雹砸落的大跳跨弦与狂烈震音横扫四弦！",
    "techniqueFocus": [
      "高速 3/4 拍同音十六分音符急奏（Tremolo Détaché）的手腕爆发力与持久耐力",
      "横跨四弦的闪电下行音阶与大跨度分解减七和弦（Bariolage）的零失误过弦",
      "高把位攀升模进与多音和弦重音在极限急板速度下的犀利咬字"
    ],
    "accentColor": "#dc2626",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.0161,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.0321,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.0482,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.0665,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.0826,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.1032,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.1216,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.1353,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1514,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1674,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.1835,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1972,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.211,
        "d": 0.0275,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.2294,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.2454,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.2615,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.2798,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.2959,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.3119,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.3303,
        "d": 0.008,
        "m": 89,
        "h": 1
      },
      {
        "s": 0.3463,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.3624,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.3784,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.3968,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.4128,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.4289,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.4472,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.4633,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.4794,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.4977,
        "d": 0.008,
        "m": 58,
        "h": 1
      },
      {
        "s": 0.5138,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.5298,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.5459,
        "d": 0.008,
        "m": 56,
        "h": 1
      },
      {
        "s": 0.5642,
        "d": 0.008,
        "m": 56,
        "h": 1
      },
      {
        "s": 0.5803,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.5963,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.6147,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.6307,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.6468,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.6651,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.6812,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.6972,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.7133,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.7317,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.7477,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.7638,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.7821,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.7982,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.8142,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.8326,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.8486,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8647,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.8807,
        "d": 0.008,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.8991,
        "d": 0.008,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.9151,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9312,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.9495,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.9656,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.9817,
        "d": 0.008,
        "m": 63,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-vivaldi-summer-3.json",
    "maxPolyphony": 3,
    "chordCount": 9,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 99,
    "year": "ca. 1720 / pub. 1725",
    "eraOrStyle": "巴洛克顶级炫技风暴终章 · Virtuoso Baroque Storm Finale",
    "detailedIntro": "维瓦尔第《四季·夏》第三乐章《急板》（谱首题为“夏日狂暴气候” Tempo impetuoso d’estate）是全世界小提琴家最钟爱的炫技终章之一。电闪雷鸣与漫天冰雹化作 1,400 个一泻千里的十六分音符与铿锵和弦：从低音 G 弦震天动地的同音急奏、劈空而下的音阶闪电，到独奏小提琴横跨四弦疯狂翻滚的跨弦琶音风暴，无一秒喘息直至雷霆落幕。",
    "detailedIntroEn": "Subtitled Tempo impetuoso d’estate, the blazing 3/4 Presto finale of Vivaldi’s “Summer” (Op. 8 No. 2, RV 315; Violino principale, 1,400 notes and multi-stop chords) unleashes relentless sixteenth-note tremolos, lightning scalar cascades, and ferocious four-string bariolage hailstorms.",
    "practiceTips": [
      "演奏连续同音十六分音符震音时，大臂绝对松沉不动，把力量集中在前臂与柔韧手腕的小幅高频摆动上，紧贴琴码拉出金属般的穿透力。",
      "独奏大跨度跨弦琶音段（高音持续或低音持续交替）先用慢速柱式双音固定左手框架，确保急板过弦时指尖纹丝不乱。",
      "每小节第一拍赋予刀锋般果断的弓速重音，利用清晰的节拍支点驾驭暴风骤雨般的速度而不致失控抢拍。"
    ],
    "practiceTipsEn": [
      "Generate rapid repeated-note sixteenth bursts from compact wrist-and-forearm motion close to the bridge while keeping the shoulder relaxed.",
      "Practice the wide string-crossing bariolage solos first as blocked double-stop frames so left-hand accuracy holds firm at Presto speed.",
      "Anchor beat one of every 3/4 measure with an incisive bow impulse to keep the whirlwind storm razor-sharp and rhythmically locked."
    ]
  },
  {
    "id": "vcl-vivaldi-autumn-1",
    "slug": "vivaldi-four-seasons-autumn-1-allegro-violin",
    "instrument": "violin",
    "titleZh": "四季·秋 F 大调小提琴协奏曲 Op. 8 No. 3, RV 293：第一乐章 快板",
    "titleEn": "The Four Seasons, \"Autumn\" in F Major, Op. 8 No. 3, RV 293: I. Allegro",
    "composer": "安东尼奥·维瓦尔第 Antonio Vivaldi",
    "category": "classical",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 108,
    "tempoMarking": "Allegro",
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
    "totalBeats": 460,
    "noteCount": 990,
    "description": "农夫举杯欢庆丰收的《四季·秋》首乐章（990 个音符、多达 80 处双音与和弦！），质朴欢快的双音乡间舞曲与惟妙惟肖的醉汉踉跄滑落走句妙趣横生。",
    "techniqueFocus": [
      "开篇丰收舞曲主题中 80 处平行三度双音的整齐干脆分弓发音",
      "描绘“酒神微醺踉跄”的大跨度音阶滑落、半音摇晃与突变速节奏控制",
      "末段进入“醉汉沉睡”柔板插段时的瞬间柔音切换"
    ],
    "accentColor": "#ea580c",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.0116,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.0291,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.0407,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.0581,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.0698,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.0814,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.093,
        "d": 0.0116,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.1105,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.1221,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.1279,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.1628,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.1744,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.186,
        "d": 0.0116,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.2035,
        "d": 0.008,
        "m": 79,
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
        "m": 79,
        "h": 1
      },
      {
        "s": 0.2442,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.2558,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.2645,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.2733,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.3023,
        "d": 0.008,
        "m": 89,
        "h": 1
      },
      {
        "s": 0.314,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.3256,
        "d": 0.0116,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.343,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.3547,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.3663,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.3837,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.3953,
        "d": 0.0116,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.4128,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.4302,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.4535,
        "d": 0.0116,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.4884,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.5,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.5116,
        "d": 0.0116,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5291,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.5407,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.5523,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.5698,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.5814,
        "d": 0.0116,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5988,
        "d": 0.008,
        "m": 72,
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
        "d": 0.0116,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.6628,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.686,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.7093,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.7297,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.7674,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7907,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.814,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8372,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8547,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.8924,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.9041,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.9157,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.9273,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.939,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.9506,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.9622,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.9738,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.9855,
        "d": 0.008,
        "m": 72,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-vivaldi-autumn-1.json",
    "maxPolyphony": 2,
    "chordCount": 80,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 93,
    "year": "ca. 1720 / pub. 1725",
    "eraOrStyle": "巴洛克丰收欢庆协奏曲 · Festive Baroque Harvest Concerto",
    "detailedIntro": "维瓦尔第《四季·秋》（Op. 8 No. 3, RV 293）第一乐章以朴实酣畅的 F 大调乡间丰收庆典开场：独奏小提琴全谱 990 个音符中包含多达 80 处真实三度双音与和弦！最令人拍案叫绝的是独奏插段——维瓦尔第用大跨度上下踉跄的十六分音符与三连音音阶描绘畅饮美酒后摇摇晃晃的醉农夫，最后在温柔宁静的沉睡柔板中滑稽落幕。",
    "detailedIntroEn": "Opening Vivaldi’s “Autumn” (Op. 8 No. 3, RV 293), this spirited F-major Allegro (Violino principale, 990 notes and 80 authentic double stops) celebrates the peasant harvest dance in crisp parallel thirds before depicting stumbling revelers in dazzlingly erratic scalar cascades that drift off into tipsy slumber.",
    "practiceTips": [
      "开篇主题成串的 F 大调平行三度双音要预先将两指同时按实，用中下弓短促有弹性的分弓奏出质朴热烈的乡村舞步。",
      "“醉汉踉跄”独奏华彩段包含急速下行音阶与不规则重音，慢练理清把位接力点，拉出似醉非醉却颗粒分明的幽默效果。",
      "乐章尾声突然切入醉眠慢句（Adagio）时，瞬间卸去弓压转为轻若游丝的长连弓，完成戏剧性的气氛转折。"
    ],
    "practiceTipsEn": [
      "Plant both fingers simultaneously for the opening F-major parallel-third double stops and articulate them with buoyant lower-middle brush strokes.",
      "Drill shift landmarks carefully in the “tipsy peasant” solo runs so staggering scalar plunges sound theatrical yet technically pristine.",
      "Drop instantly to a whispered, floating legato when the revelers nod off in the brief Adagio episode near the close."
    ]
  },
  {
    "id": "vcl-vivaldi-autumn-3",
    "slug": "vivaldi-four-seasons-autumn-3-hunt-violin",
    "instrument": "violin",
    "titleZh": "四季·秋 F 大调小提琴协奏曲 Op. 8 No. 3, RV 293：第三乐章 快板「秋猎」",
    "titleEn": "The Four Seasons, \"Autumn\" in F Major, Op. 8 No. 3, RV 293: III. Allegro (\"The Hunt\")",
    "composer": "安东尼奥·维瓦尔第 Antonio Vivaldi",
    "category": "classical",
    "difficulty": 9,
    "difficultyLabel": "9 级",
    "bpm": 112,
    "tempoMarking": "Allegro (La caccia)",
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
    "pickupBeats": 0,
    "totalBeats": 235.5,
    "noteCount": 886,
    "description": "破晓猎号齐鸣的 3/8 拍《秋猎》终乐章（886 个音符、高达 113 处双音与三四音和弦！），以密集的猎角五度/三度双音附点与猎犬追逐急流震撼全场。",
    "techniqueFocus": [
      "模仿猎人号角齐鸣的 113 处双音及三、四音和弦附点跳步运弓",
      "F 大调双音纯五度、大三度与六度在快速 3/8 拍中的精准手型固定",
      "“猎物奔逃”段落高速三连音与跨弦琶音的迅捷换把"
    ],
    "accentColor": "#ea580c",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.0083,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.0222,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.0361,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.05,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0667,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.075,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.0889,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.1056,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.1167,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.1361,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.1528,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.1611,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.1694,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.1778,
        "d": 0.0167,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.2167,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.2444,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.2778,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.3,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.3194,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.3306,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.3389,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.35,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.3583,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.3694,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.3778,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.3889,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3972,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.4083,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.4194,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.4278,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.4389,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.45,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.4583,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.4667,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.4778,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.4833,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.4898,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.4944,
        "d": 0.15,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.5444,
        "d": 0.0167,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5944,
        "d": 0.0167,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.6444,
        "d": 0.0167,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.6653,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.6889,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7222,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.7486,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7685,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.7796,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.7926,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.8037,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8167,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.8296,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8407,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.8537,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9296,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.9389,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.95,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9648,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.9741,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.987,
        "d": 0.008,
        "m": 62,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-vivaldi-autumn-3.json",
    "maxPolyphony": 4,
    "chordCount": 113,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 92,
    "year": "ca. 1720 / pub. 1725",
    "eraOrStyle": "巴洛克狩猎双音终曲 · Baroque Hunting Concerto Finale",
    "detailedIntro": "《四季·秋》第三乐章《秋猎》（La caccia）将巴洛克双音模拟猎角音响的技法发挥到极致：黎明时分猎人带着猎号、火枪与猎犬出发，本谱独奏小提琴 886 个音符中密集保留了 113 处双音、三音与四音和弦！铿锵昂扬的附点猎号全奏与惊慌奔逃的独奏高速三连音、跨弦走句交替上演，场面栩栩如生。",
    "detailedIntroEn": "Evoking dawn hunting horns, hounds, and fleeing quarry, “La caccia” closes Vivaldi’s “Autumn” (RV 293) in exhilarating 3/8 motion. Across 886 notes and 113 authentic double-, triple-, and quadruple-stop chords, horn-call dotted rhythms alternate with breathless solo flight episodes.",
    "practiceTips": [
      "演奏模仿猎角的连续附点双音时，利用下半弓靠近平衡点的弹性，附点音清脆挺拔、短音轻巧勾回，切忌拉得粘连笨重。",
      "遇到纯五度双音（需一指横按两弦）时调整手指触弦角度垂直居中，确保两弦五度纯澈无杂拍。",
      "独奏“追猎奔逃”段落保持极紧凑的中弓擦奏，凸显与全奏猎号主题截然不同的速度紧迫感。"
    ],
    "practiceTipsEn": [
      "Bounce the dotted hunting-horn double stops crisply near the balance point so horn calls ring with brassy buoyancy.",
      "Center the finger pad squarely across both strings on fifth double stops while keeping thirds sweet and resonant.",
      "Switch to tight, urgent middle-bow strokes during the quarry’s fleeing triplet and sixteenth-note solo episodes."
    ]
  },
  {
    "id": "vcl-vivaldi-winter-1",
    "slug": "vivaldi-four-seasons-winter-1-allegro-non-molto-violin",
    "instrument": "violin",
    "titleZh": "四季·冬 f 小调小提琴协奏曲 Op. 8 No. 4, RV 297：第一乐章 不太快的快板",
    "titleEn": "The Four Seasons, \"Winter\" in F Minor, Op. 8 No. 4, RV 297: I. Allegro non molto",
    "composer": "安东尼奥·维瓦尔第 Antonio Vivaldi",
    "category": "classical",
    "difficulty": 9,
    "difficultyLabel": "9 级",
    "bpm": 108,
    "tempoMarking": "Allegro non molto",
    "timeSignature": {
      "numerator": 4,
      "denominator": 4
    },
    "keySignature": {
      "tonic": "F",
      "mode": "minor",
      "sharps": -4,
      "labelZh": "f 小调 (4♭)",
      "labelEn": "F Minor (4♭)"
    },
    "pickupBeats": 0,
    "totalBeats": 240,
    "noteCount": 1027,
    "description": "与《春》《夏》并列全球最火爆的巴洛克炫技神作！四降号 f 小调凛冽寒颤主题、狂风呼啸的高速三十二分音符独奏华彩与 38 处冰晶般尖锐的不协和双音令人热血沸腾。",
    "techniqueFocus": [
      "紧贴琴码（Sul ponticello 质感）的不协和双音寒颤八分音符脉冲",
      "“凛冽寒风”独奏华彩段飞速三十二分音符琶音与音阶的指尖爆发力",
      "“跺脚御寒”连续同音震音与四降号 f 小调复杂半音指距精准度"
    ],
    "accentColor": "#0284c7",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.0116,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.0233,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.0363,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.0538,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.0654,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.0785,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.0901,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.1017,
        "d": 0.008,
        "m": 87,
        "h": 1
      },
      {
        "s": 0.1148,
        "d": 0.008,
        "m": 89,
        "h": 1
      },
      {
        "s": 0.1323,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.1439,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.157,
        "d": 0.008,
        "m": 87,
        "h": 1
      },
      {
        "s": 0.1686,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.1802,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.1991,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.2108,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.2224,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.2355,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.2471,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.2602,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.2718,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.2834,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.2965,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.3081,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3198,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.3561,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.3677,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.3794,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.3924,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.4041,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.4157,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.4288,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.4404,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.452,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.4651,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4767,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4884,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.5015,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.5131,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.5262,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.5378,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5494,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6395,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.686,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.7151,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.7529,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.7849,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.811,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.8372,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.8721,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.907,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.936,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.9564,
        "d": 0.008,
        "m": 87,
        "h": 1
      },
      {
        "s": 0.9622,
        "d": 0.008,
        "m": 87,
        "h": 1
      },
      {
        "s": 0.9695,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.9753,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.9811,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.9869,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.99,
        "d": 0.008,
        "m": 86,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-vivaldi-winter-1.json",
    "maxPolyphony": 2,
    "chordCount": 38,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 99,
    "year": "ca. 1720 / pub. 1725",
    "eraOrStyle": "巴洛克冰雪戏剧协奏曲名篇 · Iconic Baroque Winter Concerto",
    "detailedIntro": "维瓦尔第《四季·冬》（Op. 8 No. 4, RV 297）第一乐章以其超前时代的音响造型震撼了三百年听众：开篇在幽冷的四降号 f 小调上逐层叠入刺骨的寒颤双音（全曲保留 38 处真实双音与和弦），紧接着独奏小提琴如暴风雪般横扫三十二分音符飞奔华彩，又以急促跺脚与牙齿打颤的高频震音描绘冰天雪地中的刺骨严寒（全谱 1,027 个音符）。",
    "detailedIntroEn": "One of the most electrifying movements in Baroque music, the opening Allegro non molto of Vivaldi’s “Winter” (Op. 8 No. 4, RV 297; Violino principale, 1,027 notes and 38 biting multi-stop harmonies) conjures shivering F-minor dissonance, blistering thirty-second-note blizzard cadenzas, and chattering teeth tremolos.",
    "practiceTips": [
      "开篇严寒战栗的连续八分音符双音可将触弦点略微靠近琴码，拉出冰晶般清冷锐利的泛音光泽与层层逼近的渐强压迫感。",
      "“寒风狂飙”三十二分音符独奏段切忌一上场就慌乱抢拍：锁死四分音符底拍，左手四指先按稳 f 小调与 c 小调分解和弦把位框架。",
      "终段“牙齿打颤”极弱（pp）高频三十二分音符震音移至中上弓极轻手腕微颤，营造寒气彻骨的戏剧张力。"
    ],
    "practiceTipsEn": [
      "Place the bow slightly closer to the bridge on the opening shivering eighth-note double stops for an icy, crystalline edge that swells inexorably.",
      "Keep the quarter-note pulse rock-steady during the blazing thirty-second-note wind gusts, pre-setting F-minor and C-minor arpeggio hand frames.",
      "Drop to a whispered upper-middle wrist tremor for the closing “chattering teeth” episode to capture Vivaldi’s vivid winter imagery."
    ]
  },
  {
    "id": "vcl-vivaldi-winter-2",
    "slug": "vivaldi-four-seasons-winter-2-largo-violin",
    "instrument": "violin",
    "titleZh": "四季·冬 f 小调小提琴协奏曲 Op. 8 No. 4, RV 297：第二乐章 广板「炉火旁」",
    "titleEn": "The Four Seasons, \"Winter\" in F Minor, Op. 8 No. 4, RV 297: II. Largo",
    "composer": "安东尼奥·维瓦尔第 Antonio Vivaldi",
    "category": "classical",
    "difficulty": 6,
    "difficultyLabel": "6 级",
    "bpm": 52,
    "tempoMarking": "Largo",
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
    "totalBeats": 72,
    "noteCount": 151,
    "description": "《四季》全集中最温暖治愈的黄金慢乐章！窗外细雨淅沥，屋内壁炉融融，独奏小提琴在醇厚的降 E 大调上奏出如歌剧咏叹调般幸福安宁的抒情旋律（151 个独奏音符）。",
    "techniqueFocus": [
      "三降号降 E 大调宽广温润的连弓歌唱与大音程六度、八度优雅跳进",
      "长延留音向十六分音符级进装饰旋律过渡的丝滑换弓",
      "温暖丰满的连续揉弦与三降号调性柔和色彩塑造"
    ],
    "accentColor": "#0369a1",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.0119,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.0119,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.0238,
        "d": 0.0119,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.0357,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.0476,
        "d": 0.0119,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.0833,
        "d": 0.0119,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.0952,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.1071,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.1131,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.131,
        "d": 0.0119,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.1548,
        "d": 0.0119,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.1786,
        "d": 0.0119,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.2024,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.2083,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.2262,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.2381,
        "d": 0.0119,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.25,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.2619,
        "d": 0.0119,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.2738,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.2857,
        "d": 0.0119,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3036,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.3095,
        "d": 0.0119,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.3274,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.3333,
        "d": 0.0119,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.3512,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.369,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.375,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.4107,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.4167,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4286,
        "d": 0.0298,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.4643,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4702,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.506,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.5119,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5238,
        "d": 0.0298,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.5595,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.5655,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.5833,
        "d": 0.0119,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.6071,
        "d": 0.0119,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.625,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.6369,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.6429,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.6548,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.6607,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.7024,
        "d": 0.0119,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.7619,
        "d": 0.0119,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.7738,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.7857,
        "d": 0.0119,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7976,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8095,
        "d": 0.0119,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8452,
        "d": 0.0119,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.8571,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.869,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.875,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.8929,
        "d": 0.0119,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.9167,
        "d": 0.0119,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9405,
        "d": 0.0119,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.9583,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.9643,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.9762,
        "d": 0.0119,
        "m": 74,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-vivaldi-winter-2.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 96,
    "year": "ca. 1720 / pub. 1725",
    "eraOrStyle": "巴洛克温暖壁炉抒情名曲 · Beloved Baroque Fireside Largo",
    "detailedIntro": "夹在两个凛冽严寒的 f 小调快板之间，《四季·冬》第二乐章降 E 大调《广板》描绘出人间最温馨的冬日画面：“窗外冬雨淅沥（乐队小提琴轻巧拨弦雨滴），在壁炉暖火旁度过安宁满足的时光。”本谱精确提取原谱独奏小提琴（Violino principale）声部全部 151 个歌唱音符，温煦宽厚的旋律如炉火暖光般抚慰人心。",
    "detailedIntroEn": "Framed between two icy F-minor allegros, the E-flat-major Largo of Vivaldi’s “Winter” (RV 297, Violino principale solo, 151 notes) paints cozy contentment beside a crackling hearth while winter rain patters outside—one of the warmest cantabile melodies in Baroque music.",
    "practiceTips": [
      "充分释放降 E 大调特有的温暖丝绒质感：使用绵密悠长的弓速与柔和指腹揉弦，与首乐章冰冷锐利的音色形成天壤之别。",
      "面对旋律中频繁出现的向上六度、八度歌唱大跳，提前放松右腕平滑换弦，让高音如温暖火苗般柔和跃起而不突兀。",
      "结尾长音渐弱收束时稳住弓毛贴弦至最后一刻，留住冬夜炉火余温般的静谧回响。"
    ],
    "practiceTipsEn": [
      "Draw a plush, velvety E-flat-major cantabile with generous bow speed and warm vibrato—the polar opposite of the icy first movement.",
      "Cushion wide ascending sixth and octave melodic leaps with smooth wrist string crossings so upper notes glow gently.",
      "Sustain focused hair contact right through the final渐弱 cadence to leave a lingering fireside warmth."
    ]
  },
  {
    "id": "vcl-vivaldi-winter-3",
    "slug": "vivaldi-four-seasons-winter-3-allegro-violin",
    "instrument": "violin",
    "titleZh": "四季·冬 f 小调小提琴协奏曲 Op. 8 No. 4, RV 297：第三乐章 快板「冰上行走与寒风」",
    "titleEn": "The Four Seasons, \"Winter\" in F Minor, Op. 8 No. 4, RV 297: III. Allegro",
    "composer": "安东尼奥·维瓦尔第 Antonio Vivaldi",
    "category": "classical",
    "difficulty": 9,
    "difficultyLabel": "9 级",
    "bpm": 120,
    "tempoMarking": "Allegro",
    "timeSignature": {
      "numerator": 3,
      "denominator": 8
    },
    "keySignature": {
      "tonic": "F",
      "mode": "minor",
      "sharps": -4,
      "labelZh": "f 小调 (4♭)",
      "labelEn": "F Minor (4♭)"
    },
    "pickupBeats": 0,
    "totalBeats": 229.5,
    "noteCount": 982,
    "description": "整套《四季》惊心动魄的压轴终章（982 个音符）：从独奏小提琴小心翼翼在冰面滑行、跌倒，直至冰裂风起、南北狂风交战的十六分音符风暴收卷全篇！",
    "techniqueFocus": [
      "开篇独奏单人无伴奏“冰上小心慢步”连弓走句与“滑倒”急速下行音阶的戏剧表现",
      "3/8 拍高速十六分音符狂风席卷段落的紧凑右腕擦弓与高把位换把",
      "f 小调中段短暂追忆夏日暖风柔美旋律与终段凛冽狂飙的极端性格切换"
    ],
    "accentColor": "#0284c7",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.0313,
        "d": 0.008,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.0638,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0833,
        "d": 0.008,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.112,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1432,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.1641,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.2083,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.25,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.3333,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.3958,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.4427,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.4844,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.4961,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.5065,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.5169,
        "d": 0.008,
        "m": 58,
        "h": 1
      },
      {
        "s": 0.5273,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.5378,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.5495,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.5599,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.5703,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5807,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.5924,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.6029,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.6133,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.6237,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.6354,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.6458,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.6563,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.6667,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.6771,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.6888,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.6992,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.7096,
        "d": 0.008,
        "m": 87,
        "h": 1
      },
      {
        "s": 0.7201,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.7318,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.7422,
        "d": 0.008,
        "m": 91,
        "h": 1
      },
      {
        "s": 0.7526,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.763,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.7747,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.7852,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.7956,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.806,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.8177,
        "d": 0.008,
        "m": 58,
        "h": 1
      },
      {
        "s": 0.8281,
        "d": 0.008,
        "m": 56,
        "h": 1
      },
      {
        "s": 0.8385,
        "d": 0.008,
        "m": 56,
        "h": 1
      },
      {
        "s": 0.849,
        "d": 0.008,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.8594,
        "d": 0.008,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.8711,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.8815,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.8919,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.9023,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.9141,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.9245,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.9349,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.9453,
        "d": 0.008,
        "m": 58,
        "h": 1
      },
      {
        "s": 0.957,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.9674,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.9779,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.9883,
        "d": 0.008,
        "m": 64,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-vivaldi-winter-3.json",
    "maxPolyphony": 4,
    "chordCount": 1,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 95,
    "year": "ca. 1720 / pub. 1725",
    "eraOrStyle": "巴洛克压轴狂风终曲 · Dramatic Baroque Cycle Finale",
    "detailedIntro": "作为整部《四季》四首协奏曲的总结终章，《冬》第三乐章（982 个音符）罕见地由独奏小提琴在持续低音之上独自悄悄开场：小心翼翼试探着在冰面上滑行、趔趄跌倒、起身奔跑直至冰层碎裂；短暂掠过一缕追忆夏风的温柔甜美旋律后，所有凛冽寒风倾巢而出，在狂飙突进的 f 小调旋风中为《四季》画上震撼句号。",
    "detailedIntroEn": "Closing the entire Four Seasons cycle, the 3/8 Allegro of “Winter” (RV 297, Violino principale, 982 notes) opens quietly with the solo violin creeping across treacherous ice, slipping in sudden scalar plunges, pausing briefly in a wistful memory of warm breezes, and erupting into a ferocious F-minor gale.",
    "practiceTips": [
      "开篇独奏“冰面慢步”的长连弓十六分音符要拉得轻巧谨慎、顺滑无痕，随后的急速下行音阶则如脚底打滑般一溜到底！",
      "中段暖风回忆句音色立即放柔放甜，与紧随其后狂风大作的近琴码强音疾奏形成戏剧性的冰火对比。",
      "终段狂风风暴在 3/8 拍高速推进时紧盯每小节第一拍重音支点，保持左手指尖敏捷紧凑直冲终点和弦。"
    ],
    "practiceTipsEn": [
      "Glide stealthily through the opening long-slurred “walking on ice” solo before executing the sudden descending “slip-and-fall” scales with crisp speed.",
      "Warm the tone tenderly for the brief lyrical breeze recollection so the final F-minor windstorm erupts with maximum shock.",
      "Pulse beat one of each 3/8 measure firmly through the closing tempest to keep fast four-flat passagework razor-sharp."
    ]
  },
  {
    "id": "vcl-vivaldi-op3-6-1-allegro",
    "slug": "vivaldi-concerto-a-minor-op3-6-1-allegro-violin",
    "instrument": "violin",
    "titleZh": "a 小调小提琴协奏曲 Op. 3 No. 6, RV 356：第一乐章 快板",
    "titleEn": "Violin Concerto in A Minor, Op. 3 No. 6, RV 356 (L’estro armonico): I. Allegro",
    "composer": "安东尼奥·维瓦尔第 Antonio Vivaldi",
    "category": "classical",
    "difficulty": 5,
    "difficultyLabel": "5 级",
    "bpm": 104,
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
    "pickupBeats": 0,
    "totalBeats": 320.5,
    "noteCount": 895,
    "description": "全球小提琴学子人生第一首正式协奏曲的不二之选！出自维瓦尔第名集《和声的灵感》，挺拔昂扬的 a 小调八分音符全奏主题与流畅跨弦十六分音符独奏奠定纯正巴洛克协奏根基。",
    "techniqueFocus": [
      "巴洛克协奏曲扎实宽广的中弓分弓（Martelé / Détaché）发音训练",
      "第 1 把位与第 3 把位之间干净精准的换把及跨弦分解和弦",
      "全奏刚健主题与独奏柔韧模进走句之间的音量层次构建"
    ],
    "accentColor": "#dc2626",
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
        "m": 80,
        "h": 1
      },
      {
        "s": 0.0361,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.0602,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0753,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0964,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1265,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.1476,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.1687,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.1837,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.2048,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.2199,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2349,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.247,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.262,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.2771,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.2922,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3072,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3193,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3343,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.3494,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.3645,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3765,
        "d": 0.008,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.3916,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.4066,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.4217,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.4337,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.4488,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.4639,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.4789,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.494,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.506,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5211,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5361,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.5512,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5633,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5783,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5934,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6084,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.6205,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6416,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6627,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.6867,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7018,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7289,
        "d": 0.012,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.762,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7771,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.7922,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8042,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.8193,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8343,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8494,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.8614,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.8765,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8916,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.9066,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9187,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9337,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.9548,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9759,
        "d": 0.008,
        "m": 72,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-vivaldi-op3-6-1-allegro.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 96,
    "year": "1711",
    "eraOrStyle": "巴洛克经典教学与音乐会协奏曲 · Classic Baroque Violin Concerto",
    "detailedIntro": "1711 年出版于阿姆斯特丹《和声的灵感》（L’estro armonico，Op. 3）中的《a 小调第六协奏曲》（RV 356）在当年便席卷全欧，甚至促使巴赫亲自研究维瓦尔第协奏曲曲式；三百年来它更成为全世界小提琴进阶学习（铃木第四册核心曲目）最经典的里程碑。首乐章《快板》（895 个音符）结构清晰、气势挺拔，是掌握第 1、3 把位衔接与巴洛克宽分弓的黄金范本。",
    "detailedIntroEn": "Published in Vivaldi’s groundbreaking 1711 collection L’estro armonico, Op. 3, the Violin Concerto in A Minor, RV 356 has served for generations as every violinist’s gateway to solo concerto repertoire. Its 895-note opening Allegro pairs bold tutti ritornellos with idiomatic first- and third-position bariolage sequences.",
    "practiceTips": [
      "开篇前三个同音八分音符与跳进动机必须在弓毛咬住琴弦后再果断推拉，奏出饱满响亮的巴洛克核心音色，忌飘忌虚。",
      "独奏插段连续跨弦十六分音符处，先让左手保留指稳稳按在和弦框架上，再由右腕圆润过弦。",
      "第 1 把位上移第 3 把位（及回把）时手腕不可塌陷或外翻，保持左拇指随食指轻盈同步移动。"
    ],
    "practiceTipsEn": [
      "Grip the string cleanly before launching the opening repeated-eighth motto to establish a bold, resonant Baroque core tone.",
      "Hold left-hand anchor fingers down across string-crossing sixteenth-note episodes so arpeggios ring smoothly.",
      "Keep the left wrist straight and thumb light during shifts between first and third positions for clean, slide-free intonation."
    ]
  },
  {
    "id": "vcl-vivaldi-op3-6-3-presto",
    "slug": "vivaldi-concerto-a-minor-op3-6-3-presto-violin",
    "instrument": "violin",
    "titleZh": "a 小调小提琴协奏曲 Op. 3 No. 6, RV 356：第三乐章 急板",
    "titleEn": "Violin Concerto in A Minor, Op. 3 No. 6, RV 356 (L’estro armonico): III. Presto",
    "composer": "安东尼奥·维瓦尔第 Antonio Vivaldi",
    "category": "classical",
    "difficulty": 6,
    "difficultyLabel": "6 级",
    "bpm": 124,
    "tempoMarking": "Presto",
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
    "totalBeats": 290,
    "noteCount": 778,
    "description": "充满青春冲劲的《a 小调协奏曲》2/4 拍急板终乐章（778 个音符），飞速穿梭的十六分音符跨弦对话与高把位攀升华彩令人神清气爽。",
    "techniqueFocus": [
      "2/4 拍急板速度下短促紧凑的中弓快速分弓颗粒度",
      "高低弦大跳交替（G 弦低音支点与 A、E 弦高音应答）的右臂敏捷过弦",
      "第 1、2、3 把位半音模进爬升时的指距紧密度"
    ],
    "accentColor": "#dc2626",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.0126,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.0253,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.0404,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.053,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0657,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.0808,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.0934,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.1061,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1212,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1338,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1465,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.1616,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.1742,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.1869,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.202,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.2146,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.2273,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.2424,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.2626,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2929,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.3333,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.3687,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.3813,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.399,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.4116,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.4242,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.4419,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.4545,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4697,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.4848,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.5051,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.5227,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.5429,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.5606,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.601,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.6263,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6465,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6641,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.6869,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.7045,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.7273,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.7475,
        "d": 0.008,
        "m": 88,
        "h": 1
      },
      {
        "s": 0.7702,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7828,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.798,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.8106,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8232,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.8384,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.851,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.8636,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.8788,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8914,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.904,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.9192,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.9318,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.9444,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9596,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.9722,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.9848,
        "d": 0.008,
        "m": 76,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-vivaldi-op3-6-3-presto.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 93,
    "year": "1711",
    "eraOrStyle": "巴洛克急板协奏终曲 · Spirited Baroque Concerto Finale",
    "detailedIntro": "与首乐章庄重宽阔的四拍子不同，维瓦尔第《a 小调协奏曲》（Op. 3 No. 6, RV 356）第三乐章《急板》（778 个音符）采用紧凑疾驰的 2/4 拍。独奏小提琴在全奏回旋主题之间展开扣人心弦的跨弦追逐与高把位连续十六分音符冲刺，是检验左右手快速同步协调的经典炫技终章。",
    "detailedIntroEn": "Closing Vivaldi’s beloved A-minor Concerto, Op. 3 No. 6 (RV 356), this exhilarating 2/4 Presto (778 notes) propels nimble sixteenth-note runs and wide string-skipping dialogues across positions I through III.",
    "practiceTips": [
      "急板分弓幅度务必控制在两三寸以内，停留在中弓反应最灵敏的平衡区，切忌大弓幅拉扯导致左右手脱节。",
      "遇到跳过中间弦的大跨度高低音对话段，提前微调右肘高度，避免误碰中间闲置弦发出杂音。",
      "在同音型重复小节大胆运用强奏与弱回声对比，让快速跑动既富有层次又能在弱奏时顺势放松右手肌肉。"
    ],
    "practiceTipsEn": [
      "Confine fast Presto separate strokes to a compact region near the middle of the bow so left and right hands stay locked together.",
      "Pre-position the right elbow cleanly across string-skipping episodes to avoid brushing silent intermediate strings.",
      "Insert crisp Baroque echo pianos on repeated sequential bars to add sparkle while briefly relaxing right-arm muscles."
    ]
  },
  {
    "id": "vcl-vivaldi-op3-1-1-allegro",
    "slug": "vivaldi-concerto-d-major-op3-1-1-allegro-violin",
    "instrument": "violin",
    "titleZh": "D 大调协奏曲《和声的灵感》Op. 3 No. 1, RV 549：第一乐章 快板（第一独奏小提琴）",
    "titleEn": "Concerto in D Major, Op. 3 No. 1, RV 549 (L’estro armonico): I. Allegro (Violin I)",
    "composer": "安东尼奥·维瓦尔第 Antonio Vivaldi",
    "category": "classical",
    "difficulty": 7,
    "difficultyLabel": "7 级",
    "bpm": 108,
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
    "pickupBeats": 0,
    "totalBeats": 340,
    "noteCount": 650,
    "description": "整套名集《和声的灵感》Op. 3 辉煌灿烂的揭幕首章（650 个音符），阳光嘹亮的 D 大调音阶号角与灵巧跨弦跑动尽显威尼斯红发神父的器乐光芒。",
    "techniqueFocus": [
      "D 大调明亮欢快的十六分音符音阶上冲与主三和弦分弓顿挫",
      "空弦 D、A、E 共振衬托下的跨弦琶音清晰度",
      "独奏华彩走句与全奏柱式节拍支点的敏捷呼应"
    ],
    "accentColor": "#d97706",
    "previewNotes": [
      {
        "s": 0.0785,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.0872,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.0988,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1105,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1221,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1337,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1424,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.1541,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.1657,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.1773,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.189,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.1977,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.2093,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.2209,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.2326,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.2442,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2558,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.2645,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.2762,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.2878,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.2994,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.311,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.3198,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3314,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.343,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.3779,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.4186,
        "d": 0.0116,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.4593,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.4709,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.4826,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5174,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.5581,
        "d": 0.0116,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.5988,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6105,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6221,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6337,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.6453,
        "d": 0.008,
        "m": 79,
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
        "m": 81,
        "h": 1
      },
      {
        "s": 0.6773,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.689,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.7006,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.7122,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.7238,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.7326,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.7442,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.7558,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.7674,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.7878,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.8052,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.814,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.8314,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.843,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8605,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8779,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8866,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9041,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9302,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.9535,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.9767,
        "d": 0.008,
        "m": 66,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-vivaldi-op3-1-1-allegro.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 86,
    "year": "1711",
    "eraOrStyle": "威尼斯巴洛克辉煌协奏曲 · Venetian Baroque Concerto",
    "detailedIntro": "作为维瓦尔第震撼欧洲乐坛的里程碑曲集《和声的灵感》（Op. 3，1711）开卷第一首，《D 大调协奏曲》（RV 549）第一乐章《快板》以阳光四射的 D 大调音阶与铿锵同音号角揭开序幕。本谱收录第一独奏小提琴声部全部 650 个音符，将威尼斯弦乐学派明朗热烈的光泽展现无遗。",
    "detailedIntroEn": "Opening Vivaldi’s landmark 1711 Amsterdam set L’estro armonico, Op. 3, the first-movement Allegro of Concerto No. 1 in D Major (RV 549, Solo Violin I, 650 notes) blazes forth with jubilant scalar fanfares and sparkling Venetian string brilliance.",
    "practiceTips": [
      "充分激发 D 大调天然契合小提琴空弦 D、A 的洪亮共鸣，下弓果断昂扬，展现开卷首曲的庆典气度。",
      "十六分音符音阶飞奔时手指抬落紧凑均整，特别留意升 F 与升 C 的明亮大三度与导音倾向。",
      "独奏段落善用轻灵的中上弓短擦奏，与厚实饱满的全奏主题拉开立体音色对比。"
    ],
    "practiceTipsEn": [
      "Exploit the brilliant sympathetic ring of open D and A strings with energetic down-bows to capture Vivaldi’s festive opening fanfare.",
      "Keep scalar sixteenth-note runs crisp and even while placing F-sharp and C-sharp with radiant major-key intonation.",
      "Contrast airy upper-middle solo figuration against full-bodied tutti ritornello strokes."
    ]
  },
  {
    "id": "vcl-vivaldi-op3-11-siciliano",
    "slug": "vivaldi-concerto-d-minor-op3-11-siciliano-violin",
    "instrument": "violin",
    "titleZh": "d 小调协奏曲《和声的灵感》Op. 3 No. 11, RV 565：西西里舞曲（广板）",
    "titleEn": "Concerto in D Minor, Op. 3 No. 11, RV 565 (L’estro armonico): Largo e spiccato (Siciliano)",
    "composer": "安东尼奥·维瓦尔第 Antonio Vivaldi",
    "category": "classical",
    "difficulty": 6,
    "difficultyLabel": "6 级",
    "bpm": 48,
    "tempoMarking": "Largo e spiccato (Siciliano)",
    "timeSignature": {
      "numerator": 12,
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
    "totalBeats": 88.5,
    "noteCount": 134,
    "description": "令巴赫倾倒并亲自改编为管风琴协奏曲（BWV 596）的维瓦尔第绝美慢乐章：12/8 拍 d 小调西西里摇曳旋律凄美高贵、感人至深。",
    "techniqueFocus": [
      "12/8 拍西西里牧歌“附点八分—十六分—八分”柔婉呼吸与绵长连弓",
      "d 小调高音区大跳叹息音程（六度、七度与减七度）的纯净换把",
      "克制而温暖的持续揉弦塑造巴洛克哀歌高贵气质"
    ],
    "accentColor": "#b91c1c",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.0197,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.0197,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0263,
        "d": 0.0132,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0395,
        "d": 0.0395,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0789,
        "d": 0.0197,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.0987,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.1053,
        "d": 0.0132,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.1184,
        "d": 0.0197,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.1382,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1579,
        "d": 0.0197,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.1776,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1842,
        "d": 0.0132,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.1974,
        "d": 0.0263,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.2237,
        "d": 0.0132,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.2368,
        "d": 0.0263,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.2632,
        "d": 0.0132,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.2895,
        "d": 0.0132,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.3026,
        "d": 0.0132,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3355,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.3421,
        "d": 0.0132,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.3553,
        "d": 0.0197,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.375,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.3816,
        "d": 0.0132,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.3947,
        "d": 0.0263,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.4211,
        "d": 0.0132,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.4342,
        "d": 0.0197,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.4605,
        "d": 0.0132,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4737,
        "d": 0.0197,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.4934,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.5,
        "d": 0.0132,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5132,
        "d": 0.0197,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.5329,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.5395,
        "d": 0.0132,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5526,
        "d": 0.0197,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.5724,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5921,
        "d": 0.0197,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.6118,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.6184,
        "d": 0.0132,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6316,
        "d": 0.0197,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.6513,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.6579,
        "d": 0.0132,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6711,
        "d": 0.0263,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.6974,
        "d": 0.0132,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.75,
        "d": 0.0197,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.7697,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.7763,
        "d": 0.0132,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7895,
        "d": 0.0197,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8092,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8158,
        "d": 0.0132,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8289,
        "d": 0.0197,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.8487,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.8553,
        "d": 0.0132,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8882,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8947,
        "d": 0.0132,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.9079,
        "d": 0.0197,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.9276,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.9342,
        "d": 0.0132,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9474,
        "d": 0.0197,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.9671,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.9737,
        "d": 0.0132,
        "m": 74,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-vivaldi-op3-11-siciliano.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "GCraftsman/pd-score-corpus",
    "popularityScore": 90,
    "year": "1711",
    "eraOrStyle": "巴洛克经典抒情西西里牧歌 · Beloved Baroque Siciliano",
    "detailedIntro": "出自《和声的灵感》第十一首的 d 小调《西西里舞曲》（RV 565 慢乐章）是维瓦尔第笔下最深情隽永的旋律之一，巴赫对其推崇备至，曾逐音将其完整改编为 d 小调管风琴协奏曲（BWV 596）。在轻柔搏动的 12/8 拍摇篮曲韵律之上，独奏小提琴（134 个音符）倾吐出婉转凄美的歌唱弧线。",
    "detailedIntroEn": "So admired by J. S. Bach that he transcribed the entire work as his Organ Concerto in D Minor (BWV 596), the 12/8 Siciliano (Largo e spiccato) of Vivaldi’s Op. 3 No. 11 (RV 565; Solo Violin I, 134 notes) floats one of the Baroque era’s most hauntingly lyrical melodies.",
    "practiceTips": [
      "把握 12/8 拍四组三连拍的柔和摇摆，附点后的十六分音符轻轻衔入下一拍，切忌拉成生硬顿挫的进行曲。",
      "面对旋律中极具表现力的减七度与六度向上大跳，提前放松左肩轻盈换把，让高音如一声深情叹息般自然绽放。",
      "结尾处渐弱收拢弓速，让 d 小调余音静静消融在宁静夜色般的氛围中。"
    ],
    "practiceTipsEn": [
      "Let the 12/8 Siciliano lilt gently across four compound pulses per measure, softening the sixteenth note after each dotted eighth.",
      "Execute expressive ascending sixth and diminished-seventh leaps cleanly with a relaxed left shoulder so high notes bloom poetically.",
      "Taper bow speed delicately into the closing D-minor cadence for hushed, noble intimacy."
    ]
  },
  {
    "id": "vcl-vivaldi-op6-1-1-allegro",
    "slug": "vivaldi-concerto-g-minor-op6-1-1-allegro-violin",
    "instrument": "violin",
    "titleZh": "g 小调小提琴协奏曲 Op. 6 No. 1, RV 324：第一乐章 快板",
    "titleEn": "Violin Concerto in G Minor, Op. 6 No. 1, RV 324: I. Allegro",
    "composer": "安东尼奥·维瓦尔第 Antonio Vivaldi",
    "category": "classical",
    "difficulty": 7,
    "difficultyLabel": "7 级",
    "bpm": 112,
    "tempoMarking": "Allegro",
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
    "pickupBeats": 0.25,
    "totalBeats": 348.25,
    "noteCount": 951,
    "description": "维瓦尔第 1716 年《六首小提琴协奏曲》Op. 6 开卷力作（951 个音符），凛冽紧凑的 g 小调全奏律动与独奏高把位音阶琶音尽显成熟期威尼斯协奏风范。",
    "techniqueFocus": [
      "g 小调威严紧凑的八分、十六分音符主题分弓重音咬合",
      "独奏插段连续跨弦分解和弦与音阶模进的流畅把位转换",
      "原谱强弱力度标记（f / p）驱动的巴洛克明暗光影对比"
    ],
    "accentColor": "#b91c1c",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0111,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0222,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0444,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0556,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0694,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0806,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.0944,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.1056,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.1194,
        "d": 0.0111,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.1583,
        "d": 0.0111,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.1861,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2111,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.225,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.2361,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.2472,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.2611,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.275,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3083,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.325,
        "d": 0.0083,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.3722,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3792,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.4,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.4389,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.4458,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4681,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.4847,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.4917,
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
        "s": 0.5361,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.5472,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.5583,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.5722,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5833,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5972,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.6083,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6222,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.6472,
        "d": 0.0111,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.6694,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7056,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.7111,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.7333,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.7417,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.7556,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7667,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.7778,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7917,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8028,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.8333,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8444,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8583,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8694,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8806,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8972,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.9222,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9361,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9472,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.9611,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.9722,
        "d": 0.008,
        "m": 76,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-vivaldi-op6-1-1-allegro.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "craigsapp/vivaldi-op6",
    "popularityScore": 87,
    "year": "1716",
    "eraOrStyle": "威尼斯盛期巴洛克独奏协奏曲 · Venetian Solo Violin Concerto",
    "detailedIntro": "继《和声的灵感》与《异乎寻常》（La stravaganza）大获成功后，维瓦尔第于 1716 年推出更加凝练纯熟的《Op. 6 六首独奏小提琴协奏曲》。开篇《g 小调第一协奏曲》（RV 324）首乐章《快板》（源自 Humdrum 数字学术古谱库独奏主声部 951 个音符）兼具戏剧紧迫感与行云流水的独奏华彩跑动。",
    "detailedIntroEn": "Opening Vivaldi’s 1716 Amsterdam Concerto set, Op. 6, the Violin Concerto in G Minor, RV 324 (Violino principale from the Humdrum scholarly edition, 951 notes) combines taut, dramatic G-minor ritornellos with sweeping solo bariolage and scalar virtuosity.",
    "practiceTips": [
      "紧跟原谱保留的巴洛克强弱标记，在齐奏强音（f）与回声弱句（p）之间果断调整弓速与触弦深度。",
      "独奏大跨度分解七和弦段落中保持左手把位框架稳定，利用空弦 G、D 校准 g 小调纯律色彩。",
      "连续十六分音符跑动保持中弓紧凑擦奏，使长达九百余音的快板始终精力充沛、节奏笔挺。"
    ],
    "practiceTipsEn": [
      "Honor the original Baroque dynamic markings directly with decisive shifts in bow speed and contact weight between forte and echo piano.",
      "Stabilize left-hand frames across wide diminished- and minor-seventh arpeggios, checking intonation against open G and D strings.",
      "Keep sixteenth-note runs focused in the middle of the bow so rhythmic drive remains taut from start to finish."
    ]
  },
  {
    "id": "vcl-elgar-salut-damour",
    "slug": "elgar-salut-damour-violin",
    "instrument": "violin",
    "titleZh": "爱的致意 Op. 12",
    "titleEn": "Salut d’Amour (Love’s Greeting), Op. 12",
    "composer": "爱德华·埃尔加 Edward Elgar",
    "category": "classical",
    "difficulty": 6,
    "difficultyLabel": "6 级",
    "bpm": 68,
    "tempoMarking": "Andantino",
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
    "pickupBeats": 0.5,
    "totalBeats": 195,
    "noteCount": 253,
    "description": "爱德华·埃尔加献给未婚妻爱丽丝的定情传世名曲！原调 E 大调柔情蜜意的切分叹息旋律、G 大调甜美中段与高音区深情绽放的再现高潮温暖了无数听众。",
    "techniqueFocus": [
      "E 大调开篇 A 弦与 E 弦第 3 至第 5 把位浪漫派歌唱揉弦与温润换把滑音分寸",
      "标志性“弱拍起跨小节延留切分”旋律的柔和弓速腹式起伏",
      "中段转入温暖 G 大调与尾声高音泛音般极弱消逝（pp）的色彩层次"
    ],
    "accentColor": "#e11d48",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.037,
        "m": 100,
        "h": 1
      },
      {
        "s": 0.037,
        "d": 0.037,
        "m": 95,
        "h": 1
      },
      {
        "s": 0.0741,
        "d": 0.037,
        "m": 88,
        "h": 1
      },
      {
        "s": 0.1111,
        "d": 0.037,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.1481,
        "d": 0.037,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.2037,
        "d": 0.0093,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.213,
        "d": 0.0093,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.2222,
        "d": 0.0185,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.2407,
        "d": 0.0093,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.2593,
        "d": 0.0093,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.2685,
        "d": 0.0093,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2778,
        "d": 0.0093,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.287,
        "d": 0.0093,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3148,
        "d": 0.0185,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.3333,
        "d": 0.0185,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.3519,
        "d": 0.0093,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3704,
        "d": 0.0185,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.3889,
        "d": 0.0093,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.4074,
        "d": 0.0093,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.4167,
        "d": 0.0093,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4259,
        "d": 0.0093,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.4352,
        "d": 0.0093,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.463,
        "d": 0.0185,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.4815,
        "d": 0.0278,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.5093,
        "d": 0.0093,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.5185,
        "d": 0.0185,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.5463,
        "d": 0.0093,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.5556,
        "d": 0.0093,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.5648,
        "d": 0.0093,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5741,
        "d": 0.0093,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.5926,
        "d": 0.0185,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.6111,
        "d": 0.0185,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.6296,
        "d": 0.0185,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.6481,
        "d": 0.0093,
        "m": 87,
        "h": 1
      },
      {
        "s": 0.6574,
        "d": 0.0093,
        "m": 88,
        "h": 1
      },
      {
        "s": 0.6759,
        "d": 0.0185,
        "m": 90,
        "h": 1
      },
      {
        "s": 0.6944,
        "d": 0.0093,
        "m": 88,
        "h": 1
      },
      {
        "s": 0.7037,
        "d": 0.0093,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.713,
        "d": 0.0093,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.7361,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.7407,
        "d": 0.0093,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.75,
        "d": 0.0185,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.7685,
        "d": 0.0093,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.787,
        "d": 0.0093,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7963,
        "d": 0.0139,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8102,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8148,
        "d": 0.0093,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.8241,
        "d": 0.0185,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.8519,
        "d": 0.0093,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8611,
        "d": 0.0093,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8704,
        "d": 0.0139,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.8843,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.9074,
        "d": 0.0093,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9167,
        "d": 0.0093,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.9259,
        "d": 0.0093,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.9352,
        "d": 0.0093,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.9583,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.963,
        "d": 0.0093,
        "m": 61,
        "h": 1
      },
      {
        "s": 0.9722,
        "d": 0.0093,
        "m": 56,
        "h": 1
      },
      {
        "s": 0.9815,
        "d": 0.0093,
        "m": 57,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-elgar-salut-damour.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "Tsung-Ping/Violin-Fingering-Generation",
    "popularityScore": 99,
    "year": "1888",
    "eraOrStyle": "浪漫派经典小提琴小品 · Beloved Romantic Encore",
    "detailedIntro": "1888 年夏天，英国作曲家爱德华·埃尔加将这首原题为《Liebesgruss》（后由出版社定名为法文《Salut d’Amour / 爱的致意》，Op. 12）的小提琴与钢琴小品作为订婚礼物献给挚爱卡罗琳·爱丽丝·罗伯茨。本谱完整收录原调 E 大调全曲独奏小提琴声部（253 个音符）：温柔的跨小节切分主题在 A 弦高把位娓娓道来，历经明朗的 G 大调中段与高亢炽热的再现高潮，最终在静谧悠长的余韵中化作永恒深情。",
    "detailedIntroEn": "Composed in 1888 by Edward Elgar as an engagement gift for Caroline Alice Roberts, Salut d’Amour, Op. 12 remains one of the most cherished violin miniatures ever written. Presented complete in its original radiant E major (253 notes), its sighing cross-barline syncopations blossom through a warm G-major middle section to a soaring cantabile climax and whispered close.",
    "practiceTips": [
      "开篇第一个升 G5 宜在第 3 把位 A 弦上起奏（而非生硬空洞的 E 弦第一把位），利用 A 弦高把位丝绒般的暖音色与细腻揉弦道出温柔问候。",
      "主题每两小节一次的跨拍连线切分是全曲灵魂：在切分长音中间做轻柔渐强，解决音轻轻收拢提弓，宛如深情款款的呼吸。",
      "换把时可带入极其含蓄优雅的英伦浪漫派导引微滑音，但切忌油腻拖沓；尾声高音长音用极慢弓速化入无声。"
    ],
    "practiceTipsEn": [
      "Open on the A string in third position for G-sharp5 rather than bright first-position E string so the famous greeting glows with velvety warmth.",
      "Breathe gentle bow-speed swells through each tied syncopation, tapering softly onto its resolving eighth note.",
      "Keep romantic expressive shifts tasteful and light, floating the final high E-major sustained tones into hushed stillness."
    ]
  },
  {
    "id": "vcl-massenet-meditation-thais",
    "slug": "massenet-meditation-thais",
    "instrument": "violin",
    "titleZh": "泰伊思冥想曲",
    "titleEn": "Méditation from Thaïs",
    "composer": "儒勒·马斯内 Jules Massenet",
    "category": "classical",
    "difficulty": 7,
    "difficultyLabel": "7 级",
    "bpm": 56,
    "tempoMarking": "Andante religioso",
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
    "totalBeats": 276,
    "noteCount": 323,
    "description": "浪漫主义抒情小提琴至高无上的试金石！源自马斯内歌剧《泰伊思》第二幕幕间独奏（完整 D 大调原谱 323 个音符），从虔诚圣洁的祈祷主题升腾至激情澎湃的高把位戏剧高潮与天籁收束。",
    "techniqueFocus": [
      "“虔诚的行板（Andante religioso）”超长歌唱连弓与高把位丰沛温暖的连续揉弦",
      "E 弦第 5 至第 7 以上高把位大跳（高音 F♯6、A6）的精准换把与通透发音",
      "中段激情半音浪潮（Poco più appassionato）与再现部空灵弱奏的极端情感张力"
    ],
    "accentColor": "#9333ea",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.0111,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.0111,
        "d": 0.0111,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0222,
        "d": 0.0111,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.0333,
        "d": 0.0111,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.0444,
        "d": 0.0444,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.0889,
        "d": 0.0111,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.1,
        "d": 0.0111,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1111,
        "d": 0.0111,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.1222,
        "d": 0.0111,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.1333,
        "d": 0.0111,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.1444,
        "d": 0.0111,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.1556,
        "d": 0.0222,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.1778,
        "d": 0.0222,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.2,
        "d": 0.0444,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.2444,
        "d": 0.0222,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2667,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2722,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2778,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.2833,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2889,
        "d": 0.0444,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3333,
        "d": 0.0444,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.3778,
        "d": 0.0556,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.4333,
        "d": 0.0111,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4444,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4519,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4593,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.4667,
        "d": 0.0444,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.5111,
        "d": 0.0222,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.5333,
        "d": 0.0222,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.5556,
        "d": 0.0611,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6167,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6222,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6278,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6333,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6389,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.6444,
        "d": 0.0444,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.6889,
        "d": 0.0222,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.7111,
        "d": 0.0222,
        "m": 88,
        "h": 1
      },
      {
        "s": 0.7333,
        "d": 0.0556,
        "m": 90,
        "h": 1
      },
      {
        "s": 0.7889,
        "d": 0.0111,
        "m": 87,
        "h": 1
      },
      {
        "s": 0.8,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.8074,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.8148,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.8222,
        "d": 0.0148,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.837,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8444,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8519,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8593,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.8667,
        "d": 0.0148,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.8815,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8889,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8963,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.9037,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.9111,
        "d": 0.0148,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9259,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9333,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.9407,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.9481,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.9556,
        "d": 0.0222,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.9778,
        "d": 0.0111,
        "m": 61,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-massenet-meditation-thais.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "tedmuller.us/Piano/Meditation",
    "popularityScore": 100,
    "year": "1894",
    "eraOrStyle": "法国晚期浪漫派歌剧间奏名曲 · Iconic Romantic Violin Cantilena",
    "detailedIntro": "1894 年巴黎歌剧院首演的儒勒·马斯内歌剧《泰伊思》中，第二幕第一、二场之间由乐队首席小提琴独奏、竖琴与弦乐伴奏的《冥想曲》（Méditation），描写名妓泰伊思在修道士劝谕下彻夜沉思、灵魂顿悟归于宁静的动人转变。本谱完整收录原调 D 大调独奏小提琴全谱（323 个音符）：开篇高悬于 A5 之上的圣洁主题、精致的回音装饰与三连音倾诉、中段汹涌澎湃的半音激情攀升，直至高音区如圣光倾洒般的再现与极高音静谧升华，一音不缺。",
    "detailedIntroEn": "Written as the Act II orchestral intermezzo with solo violin in Jules Massenet’s 1894 Paris Opera Thaïs, the Méditation portrays Thaïs’s spiritual awakening in one of the most beloved melodies ever conceived for the instrument. Preserved complete in original D major (323 notes), it arches from serene Andante religioso prayer through an impassioned chromatic middle section to its luminous high-register apotheosis.",
    "practiceTips": [
      "开篇主题切忌急躁揉弦：先以沉静纯净的绵长弓速立住高音 A5，再让温暖连贯的臂指揉弦如涟漪般自然漾开。",
      "主题多次向上大跳冲击高把位 F♯6 时，提前放松左拇指并用指尖轻准落位，同时右手放宽弓速而不施蛮压，避免高音嘶哑紧绷。",
      "中段“更加热情地（Più appassionato）”连续半音与三连音浪潮要大胆靠近琴码推足弓幅，待主题重现时再瞬间化为天国般柔和透明的弱音。"
    ],
    "practiceTipsEn": [
      "Establish the opening A5 with calm, luminous bow speed before letting warm, continuous vibrato blossom naturally.",
      "Release left-thumb tension ahead of the soaring shifts up to high F-sharp6 and A6, matching upper positions with fast, buoyant bow speed near the bridge.",
      "Build passionate full-bow intensity through the central chromatic waves so the hushed return of the D-major prayer feels transcendent."
    ]
  },
  {
    "id": "vcl-mozart-k525-nachtmusik-1",
    "slug": "mozart-eine-kleine-nachtmusik-k525-1-violin",
    "instrument": "violin",
    "titleZh": "G 大调第十三号小夜曲 K. 525：第一乐章 快板（第一小提琴）",
    "titleEn": "Serenade No. 13 in G Major, K. 525 (\"Eine kleine Nachtmusik\"): I. Allegro (Violin I)",
    "composer": "沃尔夫冈·阿马德乌斯·莫扎特 W. A. Mozart",
    "category": "classical",
    "difficulty": 6,
    "difficultyLabel": "6 级",
    "bpm": 128,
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
    "totalBeats": 767,
    "noteCount": 1380,
    "description": "维也纳古典主义最家喻户晓的开门号角！完整收录莫扎特《G 大调弦乐小夜曲》第一乐章原版第一小提琴声部（1,380 个音符），集昂扬曼海姆火箭主题、优雅副部与晶莹跳弓于一体。",
    "techniqueFocus": [
      "开篇“曼海姆火箭”分解七和弦上冲主题的干脆槌弓与休止留白",
      "莫扎特古典轻巧跳弓（Spiccato）与细腻连弓叹息装饰音的敏捷转换",
      "G 大调与 D 大调透明弦乐织体中的绝对纯净音准与零拖沓节奏"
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
        "s": 0.0147,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.0294,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0441,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0588,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0784,
        "d": 0.0245,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.1042,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.1078,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1422,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.1471,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.1593,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1667,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.174,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1838,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1912,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.1985,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.2059,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.2132,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.223,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.2304,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.25,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.2647,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.2941,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.3113,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.3186,
        "d": 0.0098,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.3382,
        "d": 0.0098,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.3529,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3676,
        "d": 0.0098,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3775,
        "d": 0.0098,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.3922,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4069,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.4216,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.4363,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.451,
        "d": 0.0098,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4869,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.5098,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.549,
        "d": 0.0147,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.567,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.5882,
        "d": 0.0196,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6422,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.6569,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.6716,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.6863,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.7059,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.7255,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.7451,
        "d": 0.0098,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7696,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.7843,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.799,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.8137,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.8252,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.8382,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.8578,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.866,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.8824,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.8971,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.9069,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.9363,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.9412,
        "d": 0.0098,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.9755,
        "d": 0.008,
        "m": 79,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-mozart-k525-nachtmusik-1.json",
    "maxPolyphony": 3,
    "chordCount": 49,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 97,
    "year": "1787",
    "eraOrStyle": "维也纳古典派弦乐不朽名作 · Iconic Classical String Serenade",
    "detailedIntro": "1787 年 8 月完成于维也纳的《G 大调第十三号弦乐小夜曲》（Eine kleine Nachtmusik，K. 525）是古典主义均衡之美与生命欢愉的化身。第一乐章奏鸣曲式《快板》（完整第一小提琴声部 1,380 个音符）以人人耳熟能详的四度下跃号角冲天而起，在生机勃勃的震音推进、温文尔雅的歌剧喜剧式副部主题以及妙趣横生的展开与再现中闪耀着纯金般的光彩。",
    "detailedIntroEn": "Completed in Vienna in August 1787, W. A. Mozart’s Eine kleine Nachtmusik, K. 525 epitomizes Classical clarity, wit, and buoyancy. This complete authentic Violin I part of the opening sonata-form Allegro (1,380 notes) launches from its iconic Mannheim-rocket fanfare into sparkling spiccato transitions and operatic lyrical grace.",
    "practiceTips": [
      "开篇前两小节号角式四分与八分音符必须干脆挺拔，严格遵守每一个休止符的瞬间止音，拉出莫扎特阳光清朗的贵族神采。",
      "连续八分音符伴奏或经过句采用中弓平衡点附近的轻盈自然跳弓，切忌弓毛死贴琴弦拉得笨重滞涩。",
      "温婉的 D 大调副部主题登场时，指尖轻柔点按并配合纤细敏捷的揉弦，展现莫扎特喜歌剧女高音般的灵俏表情。"
    ],
    "practiceTipsEn": [
      "Deliver the opening G-major fanfare leaps with crisp martelé bite and razor-clean rests to set an infectious Classical pulse.",
      "Use an airy, natural brush spiccato near the balance point on running eighth-note figures so textures stay weightless.",
      "Shape the graceful D-major second theme with slender vibrato and delicate phrase tapers like a Mozartian opera buffa soprano."
    ]
  },
  {
    "id": "vcl-mozart-k216-concerto3-1",
    "slug": "mozart-violin-concerto-3-k216-1-allegro-violin",
    "instrument": "violin",
    "titleZh": "G 大调第三小提琴协奏曲 K. 216：第一乐章 快板",
    "titleEn": "Violin Concerto No. 3 in G Major, K. 216 (\"Strassburg\"): I. Allegro",
    "composer": "沃尔夫冈·阿马德乌斯·莫扎特 W. A. Mozart",
    "category": "classical",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 116,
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
    "totalBeats": 571,
    "noteCount": 1118,
    "description": "十九岁莫扎特笔下朝气蓬勃的协奏杰作（1,118 个独奏音符），明朗开阔的 G 大调主三和弦歌唱起句与晶莹剔透的十六分音符走句成为全球乐团招聘与大赛试金石。",
    "techniqueFocus": [
      "开篇独奏宽广G大调大三和弦跳进的纯净起奏与零杂质透明音质",
      "古典派精致两音连弓叹息（Slurred Pairs）与清脆轻跳弓的颗粒统一",
      "展开部转向小调抒情歌唱与高把位快速音阶琶音的敏捷呼吸衔接"
    ],
    "accentColor": "#2563eb",
    "previewNotes": [
      {
        "s": 0.0094,
        "d": 0.008,
        "m": 88,
        "h": 1
      },
      {
        "s": 0.0161,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.0376,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.0524,
        "d": 0.008,
        "m": 88,
        "h": 1
      },
      {
        "s": 0.0645,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.0806,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.0927,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.1035,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.1156,
        "d": 0.0081,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.164,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.172,
        "d": 0.008,
        "m": 90,
        "h": 1
      },
      {
        "s": 0.1801,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.1909,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.1989,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2097,
        "d": 0.0215,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.2392,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2473,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.2581,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2661,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2769,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2849,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.2957,
        "d": 0.0108,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.3306,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.3602,
        "d": 0.0161,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3817,
        "d": 0.0108,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4704,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.4785,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.4892,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.4973,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5081,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.5968,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.6048,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.6156,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6237,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6344,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6425,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6532,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.6613,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.672,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.6801,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6909,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6989,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.7097,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7177,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7285,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7392,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.7473,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.7581,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.7661,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7769,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7849,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.7957,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8038,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8159,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8226,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8656,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.8817,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.9032,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.9449,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.957,
        "d": 0.008,
        "m": 77,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-mozart-k216-concerto3-1.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "Tsung-Ping/Violin-Fingering-Generation",
    "popularityScore": 95,
    "year": "1775",
    "eraOrStyle": "维也纳古典派小提琴协奏曲经典 · Classical Violin Concerto Masterpiece",
    "detailedIntro": "1775 年，年仅十九岁的莫扎特在萨尔茨堡一口气写下五首小提琴协奏曲，其中《G 大调第三协奏曲》（K. 216）标志着他从宫廷消遣风格一跃迈入真正的歌剧戏剧深度。第一乐章《快板》（完整独奏声部 1,118 个音符）如晴空万里般舒展，任何一处微小的音准偏差或粗糙运弓在莫扎特水晶般清澈的织体下都会纤毫毕现，因而被公认为检验小提琴家艺术修养的至高标尺。",
    "detailedIntroEn": "Written in Salzburg in 1775 by the nineteen-year-old Mozart, Violin Concerto No. 3 in G Major, K. 216 leaps into mature operatic expressivity. Across 1,118 solo notes, its radiant opening triad theme, sparkling sixteenth-note filigree, and poignant minor-key development remain a universal audition touchstone.",
    "practiceTips": [
      "独奏第一句 G4—D5—G5 向上大跳主题要用饱满舒展而绝无压迫感的长弓唱出青春朝气，切忌加带浪漫派浓重滑音。",
      "莫扎特标志性的“两音一连”第二个音必须顺势轻提收短，让旋律如露珠滚动般灵巧呼吸。",
      "快速十六分音符音阶与分解和弦讲究四指起落时值绝对均等，保持右腕轻柔洁净，绝不靠死压琴弦换音量。"
    ],
    "practiceTipsEn": [
      "Launch the famous opening G4–D5–G5 triad gesture with open, ringing bow speed and clean Classical shifts free of heavy slides.",
      "Lighten and shorten the second note of Mozart’s two-note slurs so phrases breathe with operatic charm.",
      "Prioritize crystalline finger evenness and buoyant bow contact over raw force throughout the sixteenth-note passagework."
    ]
  },
  {
    "id": "vcl-mozart-k216-concerto3-3",
    "slug": "mozart-violin-concerto-3-k216-3-rondeau-violin",
    "instrument": "violin",
    "titleZh": "G 大调第三小提琴协奏曲 K. 216：第三乐章 回旋曲（快板）",
    "titleEn": "Violin Concerto No. 3 in G Major, K. 216 (\"Strassburg\"): III. Rondeau: Allegro",
    "composer": "沃尔夫冈·阿马德乌斯·莫扎特 W. A. Mozart",
    "category": "classical",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 118,
    "tempoMarking": "Rondeau: Allegro",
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
    "pickupBeats": 0,
    "totalBeats": 571,
    "noteCount": 1084,
    "description": "妙趣横生的莫扎特 3/8 拍回旋终章（1,071 个音符），在灵巧俏皮的 G 大调舞曲主部之间，突然穿插庄重典雅的 g 小调行板与质朴欢快的斯特拉斯堡民间加沃特插曲！",
    "techniqueFocus": [
      "3/8 拍轻盈跳跃的回旋曲主题跳分弓与精致装饰连线",
      "快板（3/8）突然切入庄重行板（Andante）与二拍子斯特拉斯堡民谣插段的角色瞬移",
      "结尾不出意料“悄然轻盈消散”而非喧嚣强奏收尾的莫扎特式幽默分寸"
    ],
    "accentColor": "#2563eb",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.016,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0532,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.0851,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1117,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.1277,
        "d": 0.0106,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1489,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.1596,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.1702,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.1809,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.1888,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.1995,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.2101,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.2207,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.2287,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.2394,
        "d": 0.008,
        "m": 88,
        "h": 1
      },
      {
        "s": 0.25,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.2606,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.2713,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.2793,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.2899,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.3005,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.3112,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3218,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.3298,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.3404,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.3537,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.3644,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.3936,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4043,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.4149,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4255,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.4362,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.4441,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4548,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.4654,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.4761,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.4867,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.5106,
        "d": 0.0106,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5319,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5532,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.5851,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6011,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6223,
        "d": 0.016,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.6543,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6755,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6968,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.7128,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.766,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8085,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.8298,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8457,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.867,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8883,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.9043,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.9149,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.9269,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9402,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.9574,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.9787,
        "d": 0.008,
        "m": 62,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-mozart-k216-concerto3-3.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "Tsung-Ping/Violin-Fingering-Generation",
    "popularityScore": 91,
    "year": "1775",
    "eraOrStyle": "维也纳古典派诙谐回旋终章 · Classical Rondeau Finale",
    "detailedIntro": "《G 大调第三小提琴协奏曲》（K. 216）之所以获称“斯特拉斯堡协奏曲”，正源于这首充满戏剧惊喜的第三乐章《回旋曲》（完整独奏声部 1,071 个音符）：活泼轻灵的 3/8 拍主部在飞舞之际，中段竟骤然停驻，先后嵌入一段古风浓郁的 g 小调《行板》与一段风笛伴奏式的质朴《斯特拉斯堡民歌快板》，最后在莫扎特狡黠一笑般的轻柔余音中飘然落幕。",
    "detailedIntroEn": "Earning K. 216 its “Strassburg” nickname, this witty 3/8 Rondeau finale (1,071 solo notes) interrupts its sparkling G-major refrain with two theatrical surprises—a stately G-minor Andante and a rustic musette-like “Strassburger” folk tune—before vanishing with a mischievous whisper.",
    "practiceTips": [
      "3/8 拍回旋主部使用中弓极轻巧的弹性擦跳弓，让每小节像足尖点地般灵动飞扬。",
      "当音乐突然切入 g 小调行板与斯特拉斯堡民间曲调时，立刻转换揉弦宽度与运弓性格，演绎出莫扎特戏剧舞台般的镜头切换。",
      "终曲最后几小节遵循莫扎特反传统的轻巧弱收设计，在灵动微笑中干净收弓。"
    ],
    "practiceTipsEn": [
      "Dance through the 3/8 Rondeau refrain with feather-light middle-bow brush strokes felt in one nimble beat per bar.",
      "Transform tone color instantly for the unexpected G-minor Andante and rustic Strassburger folk episode like quick-change theater scenes.",
      "Deliver Mozart’s understated, witty pianissimo close with poise and sparkle rather than heavy finality."
    ]
  },
  {
    "id": "vcl-mozart-sonata-k379-allegro",
    "slug": "mozart-violin-sonata-g-minor-k379-allegro-violin",
    "instrument": "violin",
    "titleZh": "G 大调/g 小调第二十七小提琴奏鸣曲 K. 379：快板（g 小调）",
    "titleEn": "Violin Sonata No. 27 in G Major / G Minor, K. 379: Allegro",
    "composer": "沃尔夫冈·阿马德乌斯·莫扎特 W. A. Mozart",
    "category": "classical",
    "difficulty": 7,
    "difficultyLabel": "7 级",
    "bpm": 124,
    "tempoMarking": "Allegro",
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
    "totalBeats": 391,
    "noteCount": 376,
    "description": "莫扎特定居维也纳首年仅用一个深夜写就的炽热篇章！罕见的暴烈 g 小调奏鸣曲《快板》（376 个音符、23 处凌厉和弦），涌动着《第四十交响曲》般的悲剧激情。",
    "techniqueFocus": [
      "莫扎特笔下最具命运冲击力的 g 小调突强（sf）多音和弦斩奏（23 处和弦）",
      "急促附点节奏与连弓半音叹息之间的戏剧反差控制",
      "g 小调高把位歌唱走句的紧凑指距与浓烈音色穿透力"
    ],
    "accentColor": "#1d4ed8",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.0152,
        "m": 62,
        "h": 1
      },
      {
        "s": 0,
        "d": 0.0152,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.0202,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.0303,
        "d": 0.0202,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.0606,
        "d": 0.0152,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.0808,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.0909,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.101,
        "d": 0.0101,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.1212,
        "d": 0.0152,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.1414,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1515,
        "d": 0.0101,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.1717,
        "d": 0.0101,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.1919,
        "d": 0.0101,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.2121,
        "d": 0.0202,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.2424,
        "d": 0.0101,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.2626,
        "d": 0.0101,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2828,
        "d": 0.0101,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.3106,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.3636,
        "d": 0.0101,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.3939,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.404,
        "d": 0.0101,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4747,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4848,
        "d": 0.0101,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.5051,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.5152,
        "d": 0.0101,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.5354,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.5455,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.5657,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.6061,
        "d": 0.0152,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.6263,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.6364,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.6465,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.6566,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.6667,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.6768,
        "d": 0.0101,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.6869,
        "d": 0.0101,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.697,
        "d": 0.0202,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.7071,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.7172,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.7273,
        "d": 0.0152,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.7475,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.7576,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.7677,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7778,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.7879,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.798,
        "d": 0.0101,
        "m": 61,
        "h": 1
      },
      {
        "s": 0.8081,
        "d": 0.0101,
        "m": 61,
        "h": 1
      },
      {
        "s": 0.8182,
        "d": 0.0202,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.8283,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.8384,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.8485,
        "d": 0.0101,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8586,
        "d": 0.0101,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8687,
        "d": 0.0101,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8788,
        "d": 0.0101,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8939,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.904,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9091,
        "d": 0.0101,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.9192,
        "d": 0.0101,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.9293,
        "d": 0.0101,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.9394,
        "d": 0.0101,
        "m": 69,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-mozart-sonata-k379-allegro.json",
    "maxPolyphony": 3,
    "chordCount": 23,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 88,
    "year": "1781",
    "eraOrStyle": "莫扎特戏剧性小调奏鸣曲 · Dramatic Mozartian Minor Allegro",
    "detailedIntro": "1781 年 4 月莫扎特初抵维也纳独立发展时，为宫廷小提琴家布鲁内蒂连夜赶写出《K. 379 小提琴奏鸣曲》（自己甚至只写了提琴谱便凭记忆上台弹钢琴伴奏首演！）。紧随宏伟 G 大调引子之后爆发的这首 g 小调《快板》（376 个音符、23 处双音与三音和弦），是莫扎特特有的“宿命之调 g 小调”杰作，其急促滚烫的戏剧张力直通日后的《唐·璜》与《第四十交响曲》。",
    "detailedIntroEn": "Composed overnight in April 1781 upon Mozart’s arrival in Vienna, the stormy G-minor Allegro of Violin Sonata K. 379 (376 notes, 23 emphatic multi-stop chords) burns with the same dark operatic urgency that later defined Don Giovanni and Symphony No. 40.",
    "practiceTips": [
      "23 处 g 小调多音和弦须以果断紧凑的下弓咬弦爆发，展现出不同于莫扎特大调作品的冷峻戏剧锋芒。",
      "强奏（f）冲锋与突如其来的弱奏（p）半音叹息必须在同一小节内瞬间切换，切忌温吞含糊。",
      "保持 g 小调导音升 F 与降 E 之间的高张力纯律，用加快的揉弦频率烘托急迫不安的呼吸感。"
    ],
    "practiceTipsEn": [
      "Attack the 23 G-minor double- and triple-stop chords with incisive lower-half bite to unleash Mozart’s stormy dramatic intensity.",
      "Execute razor-sharp dynamic drops from fiery forte outbursts into hushed chromatic piano sighs.",
      "Use focused, slightly faster vibrato and keen F-sharp/E-flat intonation to sustain the movement’s restless urgency."
    ]
  },
  {
    "id": "vcl-beethoven-spring-sonata-op24-1",
    "slug": "beethoven-spring-sonata-op24-1-allegro-violin",
    "instrument": "violin",
    "titleZh": "F 大调第五小提琴奏鸣曲「春」Op. 24：第一乐章 快板",
    "titleEn": "Violin Sonata No. 5 in F Major, Op. 24 (\"Spring\"): I. Allegro",
    "composer": "路德维希·凡·贝多芬 Ludwig van Beethoven",
    "category": "classical",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 120,
    "tempoMarking": "Allegro",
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
    "totalBeats": 849,
    "noteCount": 1300,
    "description": "小提琴奏鸣曲文献中最温暖明媚的国民级杰作！小提琴无需前奏第一秒便在 A 弦上唱响春风拂面般的 F 大调不朽长旋律（完整乐章 1,300 个音符）。",
    "techniqueFocus": [
      "开篇零前奏直接入拍的十小节一气呵成 F 大调歌唱长弧线",
      "贝多芬标志性突强（sf）切分与流动十六分音符伴奏织体的角色转换",
      "F 大调高把位清澈音准与温暖圆润的连弓换把连接"
    ],
    "accentColor": "#16a34a",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.0078,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.0182,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.026,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.0365,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.0833,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.0938,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.1016,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.112,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.1198,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.1693,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.1797,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.1875,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1979,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2057,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.2161,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.224,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2344,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2422,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.2526,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.263,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.2708,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2813,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2891,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.3073,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.3229,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.3438,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.3594,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.3802,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.3958,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.4167,
        "d": 0.008,
        "m": 58,
        "h": 1
      },
      {
        "s": 0.4375,
        "d": 0.008,
        "m": 58,
        "h": 1
      },
      {
        "s": 0.4531,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.474,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.4896,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.5104,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.526,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.5469,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.5625,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.5833,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.6042,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.6198,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6406,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6563,
        "d": 0.008,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.6719,
        "d": 0.008,
        "m": 58,
        "h": 1
      },
      {
        "s": 0.6797,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.6901,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.6979,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.7062,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.7318,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.7422,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.7708,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7786,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.7891,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8125,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.8333,
        "d": 0.0208,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8906,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.9063,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.9375,
        "d": 0.0104,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9792,
        "d": 0.008,
        "m": 74,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-beethoven-spring-sonata-op24-1.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "Tsung-Ping/Violin-Fingering-Generation",
    "popularityScore": 98,
    "year": "1801",
    "eraOrStyle": "古典主义浪漫曙光名作 · Iconic Classical Violin Sonata",
    "detailedIntro": "写于 1801 年的贝多芬《F 大调第五小提琴奏鸣曲》（Op. 24）因通篇洋溢着万物复苏的晴朗气息而被后世亲切冠名《春之奏鸣曲》。首乐章《快板》（完整小提琴声部 1,300 个音符）第一拍起便由小提琴毫无保留地唱出长达十小节的绝美 F 大调级进与回旋主题，随后在与钢琴此起彼伏的十六分音符清泉伴奏、精神抖擞的突强切分对话中铺开生机盎然的春日画卷。",
    "detailedIntroEn": "Composed in 1801, Beethoven’s Violin Sonata No. 5 in F Major, Op. 24 (“Spring”) is one of chamber music’s sunniest treasures. Opening immediately on beat one with its iconic ten-bar lyrical cantilena, this complete 1,300-note first-movement Allegro balances radiant songfulness with spirited Beethovenian sforzando dialogues.",
    "practiceTips": [
      "开篇第一音 A5 必须提前在心中默唱好春风般流动的速度与揉弦温度，起弓柔和圆润、毫无生硬棱角，将前十小节连成一道完整的彩虹弧线。",
      "当钢琴接过主旋律、小提琴转为连续十六分音符波浪伴奏时，主动将音量收至晶莹灵巧的弱音，用中弓流畅连弓托起声部对话。",
      "遇到副部与展开部中贝多芬特有的弱拍突强（sf）八分音符时，用瞬间的快速短弓冲力点亮性格，切忌死压琴弦破坏明亮美感。"
    ],
    "practiceTipsEn": [
      "Pre-hear the tempo and warm vibrato before touching the very first A5 so the famous ten-bar opening melody arches seamlessly like spring sunlight.",
      "Drop immediately to a shimmering, supportive mezzo-piano when the violin weaves undulating sixteenth-note accompaniment figures.",
      "Spark Beethoven’s offbeat sforzando accents with crisp bow-speed bursts rather than heavy, harsh downward pressure."
    ]
  },
  {
    "id": "vcl-beethoven-sonata-op30-1-3-variations",
    "slug": "beethoven-violin-sonata-6-op30-1-variations-violin",
    "instrument": "violin",
    "titleZh": "A 大调第六小提琴奏鸣曲 Op. 30 No. 1：第三乐章 主题与变奏（小快板）",
    "titleEn": "Violin Sonata No. 6 in A Major, Op. 30 No. 1: III. Allegretto con variazioni",
    "composer": "路德维希·凡·贝多芬 Ludwig van Beethoven",
    "category": "classical",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 96,
    "tempoMarking": "Allegretto con variazioni",
    "timeSignature": {
      "numerator": 2,
      "denominator": 2
    },
    "keySignature": {
      "tonic": "A",
      "mode": "major",
      "sharps": 3,
      "labelZh": "A 大调 (3♯)",
      "labelEn": "A Major (3♯)"
    },
    "pickupBeats": 0,
    "totalBeats": 898,
    "noteCount": 1134,
    "description": "温润明朗的贝多芬 A 大调主题与六段性格变奏终章（1,134 个音符），从纯真歌唱主题一路横跨轻巧跳音、深沉 a 小调与欢腾的 6/8 拍终曲尾声。",
    "techniqueFocus": [
      "A 大调如歌主题向三连音、十六分音符跑动及小调变奏的多重性格塑造",
      "第 1 至第 5 把位流畅换把与三升号调性清亮共鸣",
      "终段转为 6/8 拍快板尾声（Allegro）时的轻捷舞曲律动切换"
    ],
    "accentColor": "#2563eb",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.013,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.0325,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0455,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0649,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0779,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.0974,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.1104,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.1299,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1494,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.1623,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1818,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.1948,
        "d": 0.008,
        "m": 73,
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
        "m": 59,
        "h": 1
      },
      {
        "s": 0.2468,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.2662,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.2792,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.2987,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.3117,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.3312,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3442,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.3636,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.3831,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.3961,
        "d": 0.008,
        "m": 63,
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
        "m": 71,
        "h": 1
      },
      {
        "s": 0.4481,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.461,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.4805,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.5,
        "d": 0.008,
        "m": 88,
        "h": 1
      },
      {
        "s": 0.513,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.5325,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.5455,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.5649,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5779,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5974,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6104,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6299,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.6494,
        "d": 0.008,
        "m": 61,
        "h": 1
      },
      {
        "s": 0.6623,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.6818,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6948,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.7143,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.7273,
        "d": 0.008,
        "m": 78,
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
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7792,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.7987,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.8117,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.8312,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.8442,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8636,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.8831,
        "d": 0.008,
        "m": 80,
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
        "m": 88,
        "h": 1
      },
      {
        "s": 0.9286,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.9481,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.961,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.9805,
        "d": 0.008,
        "m": 74,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-beethoven-sonata-op30-1-3-variations.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "Tsung-Ping/Violin-Fingering-Generation",
    "popularityScore": 87,
    "year": "1802",
    "eraOrStyle": "贝多芬古典变奏曲杰作 · Beethovenian Variation Finale",
    "detailedIntro": "献给俄国沙皇亚历山大一世的《Op. 30 三首小提琴奏鸣曲》首篇《A 大调第六奏鸣曲》（1802）以这首优雅亲切的《主题与变奏》（1,134 个音符）收束全曲。贝多芬以一段温暖质朴的二二拍歌唱主题为圆心，依次展开灵动流利的跑动变奏、戏剧性的 a 小调变奏，并在最后豁然转入欢快飞扬的 6/8 拍狩猎风尾声。",
    "detailedIntroEn": "Dedicated to Tsar Alexander I in 1802, Beethoven’s Violin Sonata No. 6 in A Major, Op. 30 No. 1 concludes with this radiant Allegretto con variazioni (1,134 notes), unfolding from a poised lyrical theme through sparkling figural and dramatic A-minor variations into a joyous 6/8 finale.",
    "practiceTips": [
      "呈示主题时用朴素宽和的长弓唱出二二拍稳健脉搏，为后续各段节奏加密的变奏立下清晰的参照标尺。",
      "连续三连音与十六分音符变奏保持左手手指弹性均匀，借 A、E 空弦共鸣让三升号调性通透发光。",
      "终段切入 6/8 拍快板时果断提振手腕跳分弓弹性，以明朗欢快的神采收束全篇。"
    ],
    "practiceTipsEn": [
      "Present the opening Allegretto theme with simple, noble cut-time breadth to anchor the rhythmic proportions of the ensuing variations.",
      "Keep left-hand articulation even and buoyant across triplet and sixteenth-note variations while exploiting bright open A and E resonance.",
      "Shift cleanly into a springing 6/8 lilt for the closing Allegro coda."
    ]
  },
  {
    "id": "vcl-beethoven-kreutzer-op47-1",
    "slug": "beethoven-kreutzer-sonata-op47-1-presto-violin",
    "instrument": "violin",
    "titleZh": "A 大调第九小提琴奏鸣曲「克莱采尔」Op. 47：第一乐章 柔板—急板",
    "titleEn": "Violin Sonata No. 9 in A Major, Op. 47 (\"Kreutzer\"): I. Adagio sostenuto – Presto",
    "composer": "路德维希·凡·贝多芬 Ludwig van Beethoven",
    "category": "classical",
    "difficulty": 10,
    "difficultyLabel": "10 级",
    "bpm": 144,
    "tempoMarking": "Adagio sostenuto – Presto",
    "timeSignature": {
      "numerator": 3,
      "denominator": 4
    },
    "timeSignatureChanges": [
      {
        "beat": 53,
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
    "pickupBeats": 0,
    "totalBeats": 3088.5,
    "noteCount": 2894,
    "description": "激发托尔斯泰同名小说的传奇巨著！小提琴以无伴奏四弦宏大和弦孤身揭幕，旋即冲入狂风骤雨般的 a 小调《急板》（全章 2,894 个音符、115 处三四音和弦与双音！）。",
    "techniqueFocus": [
      "开篇无伴奏 A 大调四弦三音、四音柱式和弦庄严引子的恢弘发音与纯律",
      "急板（Presto）二二拍下爆裂分弓、飞速跨弦与 115 处激烈和弦的体能极限驾驭",
      "暴风骤雨的主部与圣咏般静谧的第二主题、柔板短暂回闪之间的极端戏剧张力"
    ],
    "accentColor": "#991b1b",
    "previewNotes": [
      {
        "s": 0.0065,
        "d": 0.0087,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.0239,
        "d": 0.0087,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.0413,
        "d": 0.0087,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0674,
        "d": 0.0087,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0848,
        "d": 0.0087,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.1022,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.1109,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.1196,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.1326,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1413,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1543,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.163,
        "d": 0.0087,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.2413,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.25,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.2587,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.2717,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2804,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2935,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.3022,
        "d": 0.0087,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.3283,
        "d": 0.0174,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.3717,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.3804,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.3935,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.4022,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.4152,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.4239,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.4326,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.4457,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.4543,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.4674,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.4761,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.4848,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.4978,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.5065,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.5196,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.5283,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.5413,
        "d": 0.008,
        "m": 56,
        "h": 1
      },
      {
        "s": 0.55,
        "d": 0.008,
        "m": 56,
        "h": 1
      },
      {
        "s": 0.5587,
        "d": 0.008,
        "m": 56,
        "h": 1
      },
      {
        "s": 0.5717,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.5804,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.5935,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6022,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6109,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.6239,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.6326,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.6457,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6674,
        "d": 0.0087,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7022,
        "d": 0.0087,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7022,
        "d": 0.0087,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.7196,
        "d": 0.0087,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.737,
        "d": 0.0087,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.7804,
        "d": 0.0087,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8065,
        "d": 0.0087,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8413,
        "d": 0.0087,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8587,
        "d": 0.0087,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.8761,
        "d": 0.0087,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9196,
        "d": 0.0087,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.9457,
        "d": 0.0087,
        "m": 88,
        "h": 1
      },
      {
        "s": 0.9804,
        "d": 0.0087,
        "m": 88,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-beethoven-kreutzer-op47-1.json",
    "maxPolyphony": 4,
    "chordCount": 115,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 99,
    "year": "1803",
    "eraOrStyle": "协奏曲风英雄奏鸣曲巅峰 · Monumental Virtuoso Sonata",
    "detailedIntro": "贝多芬本人在 1803 年手稿扉页上赫然写下：“以近乎协奏曲的宏大竞奏风格写成！”题献给法国提琴大师罗道夫·克莱采尔的《第九小提琴奏鸣曲》（Op. 47）彻底颠覆了室内乐传统。第一乐章（完整 2,894 个音符、保留 115 处真实双音与三四音和弦）由独奏小提琴在无任何钢琴伴奏的情况下，以震撼灵魂的 A 大调多弦柱式和弦庄严开篇；几小节后骤然坠入阴云密布的 a 小调《急板》，暴烈冲锋与圣洁安宁的碰撞更启发了列夫·托尔斯泰写下不朽名著《克莱采尔奏鸣曲》。",
    "detailedIntroEn": "Inscribed by Beethoven himself as “written in a highly concertante style, almost like a concerto,” the Kreutzer Sonata, Op. 47 (1803) revolutionized violin chamber music and inspired Tolstoy’s famous novella. Opening completely unaccompanied with towering A-major four-string chords before plunging into a volcanic A-minor Presto, this unabridged 2,894-note movement preserves all 115 multi-stop harmonies.",
    "practiceTips": [
      "开篇著名的四小节无伴奏四弦和弦引子必须沉着大气：两弦接两弦圆润深沉地折开，让和弦顶音饱满延续，切忌仓促砍断。",
      "进入二二拍《急板》后，前两个上扬音符接着愤怒的突强休止留白要如闪电劈空；连续八分与十六分音符奔跑时注意在弱奏句及时放松右肩蓄力。",
      "当音乐豁然转入圣洁平和的 E 大调/e 小调合唱式第二主题时，瞬间卸除攻击性，以最纯净无瑕的悠长慢弓形成震撼对比。"
    ],
    "practiceTipsEn": [
      "Roll the iconic unaccompanied opening A-major chords with monumental breadth and sustained top-voice resonance—never rushed or chopped.",
      "Drive the cut-time A-minor Presto with explosive bow-speed accents and razor-sharp rests while relaxing shoulder tension during quiet running passages.",
      "Transform instantly to a serene, chorale-like cantabile for the second theme to dramatize Beethoven’s vast emotional polarity."
    ]
  },
  {
    "id": "vcl-beethoven-kreutzer-op47-3",
    "slug": "beethoven-kreutzer-sonata-op47-3-finale-presto-violin",
    "instrument": "violin",
    "titleZh": "A 大调第九小提琴奏鸣曲「克莱采尔」Op. 47：第三乐章 终曲（急板）",
    "titleEn": "Violin Sonata No. 9 in A Major, Op. 47 (\"Kreutzer\"): III. Finale: Presto",
    "composer": "路德维希·凡·贝多芬 Ludwig van Beethoven",
    "category": "classical",
    "difficulty": 10,
    "difficultyLabel": "10 级",
    "bpm": 138,
    "tempoMarking": "Finale: Presto",
    "timeSignature": {
      "numerator": 6,
      "denominator": 8
    },
    "timeSignatureChanges": [
      {
        "beat": 378,
        "numerator": 2,
        "denominator": 4
      },
      {
        "beat": 392,
        "numerator": 6,
        "denominator": 8
      },
      {
        "beat": 395,
        "numerator": 2,
        "denominator": 4
      },
      {
        "beat": 421,
        "numerator": 6,
        "denominator": 8
      },
      {
        "beat": 886,
        "numerator": 2,
        "denominator": 4
      },
      {
        "beat": 900,
        "numerator": 6,
        "denominator": 8
      },
      {
        "beat": 903,
        "numerator": 2,
        "denominator": 4
      },
      {
        "beat": 929,
        "numerator": 6,
        "denominator": 8
      },
      {
        "beat": 1697,
        "numerator": 2,
        "denominator": 4
      },
      {
        "beat": 1711,
        "numerator": 6,
        "denominator": 8
      },
      {
        "beat": 1714,
        "numerator": 2,
        "denominator": 4
      },
      {
        "beat": 1740,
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
    "pickupBeats": 0,
    "totalBeats": 2083,
    "noteCount": 2208,
    "description": "万马奔腾的 A 大调 6/8 拍塔兰泰拉风《克莱采尔》压轴终章（2,208 个音符、49 处双音与三音和弦），以永不停歇的跳跃节奏与辉煌双音冲向凯旋巅峰！",
    "techniqueFocus": [
      "6/8 拍高速塔兰泰拉“长—短”与连续八分音符跳弓的持久弹性控制",
      "49 处明亮 A 大调双音、三音和弦与高把位大跨度琶音的爆发衔接",
      "二四拍（2/4）与六八拍（6/8）节拍错位段落的精准脉冲把控"
    ],
    "accentColor": "#991b1b",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.0182,
        "d": 0.0091,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0318,
        "d": 0.0091,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0455,
        "d": 0.0091,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0591,
        "d": 0.0091,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0727,
        "d": 0.0091,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0864,
        "d": 0.0091,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1,
        "d": 0.0091,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1136,
        "d": 0.0091,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.1364,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1545,
        "d": 0.0091,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.1773,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.1955,
        "d": 0.0091,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.2364,
        "d": 0.0091,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.2591,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.2727,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.2909,
        "d": 0.0091,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.3136,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.3545,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3727,
        "d": 0.0091,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.3955,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.4136,
        "d": 0.0091,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.4545,
        "d": 0.0091,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.4773,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.4909,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.5091,
        "d": 0.0091,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.5318,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.5455,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5591,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.5727,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.5864,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.6,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.6136,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.6273,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.6409,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.6545,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6682,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.6818,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.6955,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.7091,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.7227,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.7364,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.75,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.7636,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.7773,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.7909,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.8045,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.8182,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.8318,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.8455,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.8591,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.8727,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8864,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.9,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.9136,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.9273,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.9409,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.9545,
        "d": 0.008,
        "m": 61,
        "h": 1
      },
      {
        "s": 0.9682,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.9818,
        "d": 0.008,
        "m": 68,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-beethoven-kreutzer-op47-3.json",
    "maxPolyphony": 3,
    "chordCount": 49,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 93,
    "year": "1803",
    "eraOrStyle": "塔兰泰拉风协奏奏鸣曲终章 · Virtuoso Tarantella Finale",
    "detailedIntro": "《克莱采尔奏鸣曲》第三乐章《终曲：急板》原是贝多芬为 Op. 30 No. 1 构思的压轴曲，因气魄过于恢弘炽烈而被他留作《克莱采尔》的辉煌终点。全谱长达 2,208 个音符并保留 49 处双音与三音和弦，在 6/8 拍塔兰泰拉舞曲万马奔腾般的旋转脉冲中一路狂飙，以欢腾英雄气概驱散首乐章的一切阴霾。",
    "detailedIntroEn": "Originally conceived for Op. 30 No. 1 before Beethoven realized its incandescent scale belonged solely to the Kreutzer Sonata, this blazing 6/8 tarantella Finale: Presto (2,208 notes, 49 multi-stop chords) gallops relentlessly in radiant A major to an exhilarating heroic finish.",
    "practiceTips": [
      "6/8 拍“四分音符加八分音符”核心动机要借助弓子平衡点的天然弹性轻快弹跳，切忌拉成拖泥带水的平贴连音。",
      "连续高速八分音符跑动段以每小节两大拍统领呼吸，手指紧贴指板高效起落，防止长篇急板后半程左臂疲劳。",
      "尾声节拍转换与密集和弦冲刺处保持清晰理智的内心拍点，让辉煌终结句既狂热又严丝合缝。"
    ],
    "practiceTipsEn": [
      "Let the natural spring near the bow’s balance point propel the 6/8 quarter-eighth tarantella rhythm with infectious lift.",
      "Organize long running eighth-note passages in broad two-beat measures while keeping left-hand finger lift minimal to conserve stamina.",
      "Hold steady inner subdivision through the late metric shifts and closing multi-stop chordal bursts."
    ]
  },
  {
    "id": "vcl-beethoven-romance-op40",
    "slug": "beethoven-romance-1-in-g-major-op40-violin",
    "instrument": "violin",
    "titleZh": "G 大调第一小提琴浪漫曲 Op. 40",
    "titleEn": "Romance No. 1 in G Major for Violin and Orchestra, Op. 40",
    "composer": "路德维希·凡·贝多芬 Ludwig van Beethoven",
    "category": "classical",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 56,
    "tempoMarking": "Adagio cantabile",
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
    "totalBeats": 368,
    "noteCount": 667,
    "description": "贝多芬两首传世小提琴浪漫曲之首！独奏小提琴以纯洁崇高的无伴奏双音圣咏主题直接揭幕（全曲 667 个音符、多达 66 处高贵双音与三音和弦）。",
    "techniqueFocus": [
      "开篇无伴奏 G 大调双音六度与三度合唱式主题的极致纯律与平整控弓",
      "双音圣咏歌唱、轻巧十六分音符装饰走句与小调戏剧插部的音色切换",
      "高把位 G 大调双音换把的无滑痕洁净衔接"
    ],
    "accentColor": "#1d4ed8",
    "previewNotes": [
      {
        "s": 0.0667,
        "d": 0.0278,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.1,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.1111,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.1222,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.1333,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.1444,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.1556,
        "d": 0.0111,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.25,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.2611,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.2722,
        "d": 0.008,
        "m": 90,
        "h": 1
      },
      {
        "s": 0.2889,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.3,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.3111,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.3222,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.3333,
        "d": 0.0222,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3667,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.3778,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3889,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.4,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.4111,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4333,
        "d": 0.0111,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4556,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.4667,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4778,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.4889,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.5,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5111,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5222,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.5333,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5444,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.5611,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.5722,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.5833,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.5944,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6056,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6167,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.6278,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6389,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6444,
        "d": 0.0222,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.6667,
        "d": 0.0111,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.6889,
        "d": 0.0111,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.7,
        "d": 0.0111,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.7222,
        "d": 0.0111,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.7333,
        "d": 0.0111,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.7444,
        "d": 0.0111,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.7556,
        "d": 0.0167,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7722,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.7778,
        "d": 0.0222,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8,
        "d": 0.0111,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.8111,
        "d": 0.0111,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.8333,
        "d": 0.0111,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.8444,
        "d": 0.0222,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8667,
        "d": 0.0111,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.8778,
        "d": 0.0111,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.9,
        "d": 0.0111,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.9111,
        "d": 0.0111,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9222,
        "d": 0.0111,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.9333,
        "d": 0.0222,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.9556,
        "d": 0.0333,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.9833,
        "d": 0.008,
        "m": 73,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-beethoven-romance-op40.json",
    "maxPolyphony": 3,
    "chordCount": 66,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 93,
    "year": "ca. 1802",
    "eraOrStyle": "古典主义双音抒情名作 · Classical Polyphonic Violin Romance",
    "detailedIntro": "贝多芬《G 大调第一浪漫曲》（Op. 40，约 1802 年）与姊妹篇《F 大调第二浪漫曲》并称古典派小提琴抒情双璧。尤为独特的是，Op. 40 开篇完全摒弃乐队引子，由独奏小提琴孤身以端庄圣洁的双音六度与三度合唱直接呈示主部主题（全谱 667 个音符、完整保留 66 处双音与三音和弦），对小提琴家慢速双音的绝对纯度与古典克制美感提出了极高要求。",
    "detailedIntroEn": "Paired alongside Op. 50 as twin pillars of Classical violin lyricism, Beethoven’s Romance No. 1 in G Major, Op. 40 (667 notes, 66 authentic double- and triple-stop harmonies) opens completely unaccompanied with a noble two-voice double-stop chorale theme.",
    "practiceTips": [
      "开篇无伴奏双音主题是全曲成败关键：两根弦上的弓压须绝对均等、换弓柔和如丝，反复用空弦 G、D 校准六度与三度差音纯度。",
      "紧随双音主题后的轻灵十六分与三十二分音符单线条走句应如清风般飘逸透明，与庄重的双音圣咏拉开层次。",
      "揉弦保持古典主义端庄高贵的温润质感，避免过度煽情的宽幅摇晃破坏贝多芬纯净崇高的格调。"
    ],
    "practiceTipsEn": [
      "Balance bow weight evenly across both strings in the unaccompanied opening double-stop theme, tuning sixths and thirds to beatless Classical purity.",
      "Float the ensuing single-line sixteenth- and thirty-second-note filigree with airy grace to contrast against the solemn chordal refrain.",
      "Maintain a poised, singing vibrato free of romantic exaggeration so Beethoven’s noble architecture shines."
    ]
  },
  {
    "id": "vcl-beethoven-romance-op50",
    "slug": "beethoven-romance-2-in-f-major-op50-violin",
    "instrument": "violin",
    "titleZh": "F 大调第二小提琴浪漫曲 Op. 50",
    "titleEn": "Romance No. 2 in F Major for Violin and Orchestra, Op. 50",
    "composer": "路德维希·凡·贝多芬 Ludwig van Beethoven",
    "category": "classical",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 52,
    "tempoMarking": "Adagio cantabile",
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
    "totalBeats": 405,
    "noteCount": 847,
    "description": "贝多芬流传最广的纯美小提琴抒情诗篇（847 个音符）：高悬在 E 弦与 A 弦高把位的温暖 F 大调歌唱长线，融合戏剧性的 f 小调风暴插部与华丽三十二分音符花奏。",
    "techniqueFocus": [
      "F 大调高把位（第 3 至第 7 把位）宽广歌唱长线条的纯净音准与绵密控弓",
      "优雅三十二分音符装饰花奏在慢速四拍脉搏中的舒展均分",
      "温暖安详的 F 大调主部与阴云翻涌的 f 小调戏剧插部之间的音色张力"
    ],
    "accentColor": "#1d4ed8",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.0268,
        "m": 89,
        "h": 1
      },
      {
        "s": 0.0298,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.0387,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0476,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.0565,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.0655,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.0744,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.0804,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.0893,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.0982,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.1071,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.1161,
        "d": 0.008,
        "m": 87,
        "h": 1
      },
      {
        "s": 0.125,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.131,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.1399,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1488,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1577,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1667,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1756,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.1815,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1905,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1994,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.2083,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.2173,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.2262,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2321,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.244,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.253,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2619,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.2738,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.2827,
        "d": 0.008,
        "m": 89,
        "h": 1
      },
      {
        "s": 0.2976,
        "d": 0.0119,
        "m": 93,
        "h": 1
      },
      {
        "s": 0.3333,
        "d": 0.0476,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4137,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.5417,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5595,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.5774,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.5893,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.6071,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.7262,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.744,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.7619,
        "d": 0.0089,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.7827,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.8065,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.8175,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.8294,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.8413,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.8532,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.8651,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.873,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.8849,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.8968,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.9087,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.9206,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.9325,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.9405,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.9524,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.9643,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.9762,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.9881,
        "d": 0.008,
        "m": 81,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-beethoven-romance-op50.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 96,
    "year": "ca. 1798 / pub. 1805",
    "eraOrStyle": "古典主义抒情小提琴名篇 · Beloved Classical Violin Romance",
    "detailedIntro": "虽然出版编号晚于 Op. 40，但《F 大调第二小提琴浪漫曲》（Op. 50，创作于 1798 年前后）实为贝多芬更早写就的心灵颂歌，也是音乐会上演率最高的小提琴单乐章经典之一。全谱 847 个音符以高贵舒展的回旋结构铺陈：温煦如阳光般的 F 大调主题三次回归，中间夹着扣人心弦的 f 小调戏剧波澜，尾声独奏小提琴一路轻盈攀升至极高音 F6 缓缓化入天际。",
    "detailedIntroEn": "Among the most beloved single-movement works in the violin repertoire, Beethoven’s Romance No. 2 in F Major, Op. 50 (847 notes) spins a luminous high-register cantabile refrain alternating with dramatic F-minor episodes before ascending weightlessly to high F6 at its close.",
    "practiceTips": [
      "开篇主题直接位于 A、E 弦中高把位，换把动作需极为平稳洁净，配合慢而绵密的弓速拉出圆润如玉的核心光泽。",
      "面对频繁出现的三十二分音符与六连音华彩走句，以八分音符为单位稳住慢拍底盘，让装饰音串像珍珠滑落般从容不迫。",
      "尾声冲向极高音 F6 收束时，左手拇指顺畅绕过琴颈根部，右手弓毛轻柔掠弦，营造飘向云端的诗意余韵。"
    ],
    "practiceTipsEn": [
      "Sustain a round, luminous high-position tone on the opening F-major refrain with unhurried bow speed and seamless shifts.",
      "Subdivide steadily in eighth notes so ornate thirty-second-note and sextuplet garlands flow unhurriedly without rushing.",
      "Bring the left thumb smoothly around the neck heel for the final ascent to high F6, floating the bow into ethereal stillness."
    ]
  },
  {
    "id": "vcl-beethoven-concerto-op61-1",
    "slug": "beethoven-violin-concerto-op61-1-allegro-violin",
    "instrument": "violin",
    "titleZh": "D 大调小提琴协奏曲 Op. 61：第一乐章 不太快的快板",
    "titleEn": "Violin Concerto in D Major, Op. 61: I. Allegro ma non troppo",
    "composer": "路德维希·凡·贝多芬 Ludwig van Beethoven",
    "category": "classical",
    "difficulty": 10,
    "difficultyLabel": "10 级",
    "bpm": 116,
    "tempoMarking": "Allegro ma non troppo",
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
    "totalBeats": 1785,
    "noteCount": 3287,
    "description": "世界“四大小提琴协奏曲”至高王者！伴随著名的四声定音鼓动机，独奏小提琴以凌空攀升的八度分解和弦登台，在长达 3,287 个音符的宏伟交响画卷中展现神圣崇高的古典境界。",
    "techniqueFocus": [
      "独奏首登场横跨四弦直冲极高把位的分解属七和弦与八度走句绝对音准",
      "高音区纯洁如天籁的 G 弦至 E 弦歌唱副部主题与晶莹三连音伴奏花纹",
      "长达三千余音宏伟交响结构中的气息格局、音色层次与超凡定力"
    ],
    "accentColor": "#1e40af",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.0134,
        "d": 0.008,
        "m": 88,
        "h": 1
      },
      {
        "s": 0.0269,
        "d": 0.008,
        "m": 93,
        "h": 1
      },
      {
        "s": 0.0403,
        "d": 0.008,
        "m": 92,
        "h": 1
      },
      {
        "s": 0.0538,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.0672,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.0806,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.0941,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1075,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.1183,
        "d": 0.008,
        "m": 56,
        "h": 1
      },
      {
        "s": 0.1317,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.1452,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.1586,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.172,
        "d": 0.008,
        "m": 58,
        "h": 1
      },
      {
        "s": 0.1855,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.1989,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.2124,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.2258,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.2366,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.25,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2634,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.2769,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2903,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.3038,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3172,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.3306,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.3414,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.3548,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3683,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.3817,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.3952,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.4086,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.422,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.4355,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.4489,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.4597,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.4731,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.4866,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.5,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.5134,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.5269,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.5412,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.5591,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.5735,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5914,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6093,
        "d": 0.008,
        "m": 88,
        "h": 1
      },
      {
        "s": 0.6344,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6523,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.6703,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.6882,
        "d": 0.008,
        "m": 90,
        "h": 1
      },
      {
        "s": 0.7133,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.7312,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.7455,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7634,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.7814,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.8226,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.871,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.8978,
        "d": 0.008,
        "m": 88,
        "h": 1
      },
      {
        "s": 0.9194,
        "d": 0.008,
        "m": 92,
        "h": 1
      },
      {
        "s": 0.9462,
        "d": 0.008,
        "m": 97,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-beethoven-concerto-op61-1.json",
    "maxPolyphony": 3,
    "chordCount": 4,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 99,
    "year": "1806",
    "eraOrStyle": "“四大小提琴协奏曲”之首 · Supreme Classical Violin Concerto",
    "detailedIntro": "1806 年诞生的贝多芬《D 大调小提琴协奏曲》（Op. 61）被公认为整个小提琴协奏曲文献的“万王之王”。第一乐章《不太快的快板》（完整独奏小提琴声部多达 3,287 个音符）规模堪比一部交响曲：在定音鼓神秘庄严的四声敲击引领下，独奏小提琴不靠喧嚣强音，而是以一串晶莹向上攀升的分解七和弦与高空歌唱旋律圣洁降临，将宏博的建筑张力与至纯的诗意融于一身。",
    "detailedIntroEn": "Revered as the “King of Violin Concertos,” Beethoven’s Violin Concerto in D Major, Op. 61 (1806) opens with an epic Allegro ma non troppo of symphonic breadth. Across 3,287 solo notes, the violin enters atop the famous four-stroke timpani motto with soaring high-register arpeggios, celestial cantabile themes, and luminous Classical filigree.",
    "practiceTips": [
      "独奏第一次登场便是小提琴史上最著名的“试金石”：从低音一路攀上 E 弦高把位时，双肩彻底松沉，慢练校准每一级换把音准，奏出毫不紧绷的天穹高音。",
      "演绎崇高圣洁的第二主题（尤其高音区歌唱与随后的 G 弦温暖变奏）时，用宽广匀速的长弓与克制纯净的揉弦塑造高贵格调。",
      "缠绕在木管主旋律周围的大量十六分音符与三连音音阶花奏，要拉得如水银泻地般晶莹均匀，展现室内乐般的高超倾听修养。"
    ],
    "practiceTipsEn": [
      "Approach the legendary unaccompanied solo entrance with completely relaxed shoulders, drilling every ascending shift slowly for effortless upper-register purity.",
      "Draw broad, unhurried bow strokes and poised vibrato in the celestial second theme across both luminous E-string and warm G-string statements.",
      "Spin the extended sixteenth-note and triplet ornamental garlands around orchestral woodwind solos with silvery, chamber-like evenness."
    ]
  },
  {
    "id": "vcl-beethoven-concerto-op61-2",
    "slug": "beethoven-violin-concerto-op61-2-larghetto-violin",
    "instrument": "violin",
    "titleZh": "D 大调小提琴协奏曲 Op. 61：第二乐章 小广板",
    "titleEn": "Violin Concerto in D Major, Op. 61: II. Larghetto",
    "composer": "路德维希·凡·贝多芬 Ludwig van Beethoven",
    "category": "classical",
    "difficulty": 9,
    "difficultyLabel": "9 级",
    "bpm": 48,
    "tempoMarking": "Larghetto",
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
    "totalBeats": 368,
    "noteCount": 715,
    "description": "超凡入圣的 G 大调《小广板》（716 个音符），独奏小提琴如祈祷诗篇般在高音区静静盘旋、抚慰与歌唱，并于尾声以激动人心的强音华彩直通终乐章回旋曲。",
    "techniqueFocus": [
      "极慢速《小广板》中高音区飘逸纤细的三十二分音符装饰花纹（Dolce）控弓",
      "独奏自身首次完整唱响崇高第二主题时的超长无痕换弓呼吸",
      "尾声突强（ff）多弦爆发连接句的瞬间戏剧觉醒"
    ],
    "accentColor": "#1e3a8a",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0088,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.0175,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0263,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0395,
        "d": 0.0263,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.1491,
        "d": 0.008,
        "m": 90,
        "h": 1
      },
      {
        "s": 0.1579,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.1667,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.1776,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.1842,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.1908,
        "d": 0.008,
        "m": 88,
        "h": 1
      },
      {
        "s": 0.1974,
        "d": 0.0526,
        "m": 90,
        "h": 1
      },
      {
        "s": 0.2895,
        "d": 0.0132,
        "m": 89,
        "h": 1
      },
      {
        "s": 0.3289,
        "d": 0.0263,
        "m": 90,
        "h": 1
      },
      {
        "s": 0.386,
        "d": 0.008,
        "m": 87,
        "h": 1
      },
      {
        "s": 0.3947,
        "d": 0.008,
        "m": 87,
        "h": 1
      },
      {
        "s": 0.4079,
        "d": 0.008,
        "m": 88,
        "h": 1
      },
      {
        "s": 0.4167,
        "d": 0.008,
        "m": 87,
        "h": 1
      },
      {
        "s": 0.4254,
        "d": 0.008,
        "m": 92,
        "h": 1
      },
      {
        "s": 0.4342,
        "d": 0.0263,
        "m": 100,
        "h": 1
      },
      {
        "s": 0.4956,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.5044,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.5132,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.5219,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.5351,
        "d": 0.008,
        "m": 93,
        "h": 1
      },
      {
        "s": 0.6053,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.614,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.636,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.6623,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.6842,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.693,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.7533,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.7632,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.7697,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.7763,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.7829,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.7928,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.7993,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.8092,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.8158,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.8257,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.8355,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.8421,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.8487,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.8618,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.8684,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.875,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.8849,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.8947,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.9013,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.9079,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.9145,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.9243,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.9309,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.9364,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9386,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.9441,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.9474,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.9518,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.9561,
        "d": 0.008,
        "m": 88,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-beethoven-concerto-op61-2.json",
    "maxPolyphony": 2,
    "chordCount": 6,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 93,
    "year": "1806",
    "eraOrStyle": "崇高冥想协奏慢乐章 · Sublime Classical Larghetto",
    "detailedIntro": "贝多芬《D 大调小提琴协奏曲》第二乐章 G 大调《小广板》（716 个音符）营造出古典音乐中最静谧神圣的冥想空间：前半程乐队弦乐与单簧管、大管轮番陈述宁静的变奏主题，独奏小提琴化作天国光晕般盘旋其上；直至乐章中段，独奏小提琴才独自唱出那段令无数人热泪盈眶的圣洁新旋律，最后被威严的突强唤醒直奔终章《回旋曲》。",
    "detailedIntroEn": "Set in serene G major, the Larghetto of Beethoven’s Violin Concerto, Op. 61 (716 solo notes) lets the violin halo the orchestra’s hushed theme with gossamer arabesques before unveiling its own transcendent cantabile prayer—shattered at the close by dramatic fortissimo fanfares leading attacca into the Rondo.",
    "practiceTips": [
      "前半程环绕乐队主题的精致三十二分音符琶音装饰，须用靠近指板极轻柔透明的“羽毛弓”奏出光晕质感，绝不喧宾夺主。",
      "中段独奏亲自唱响高音圣咏新主题时，弓毛柔韧沉入琴弦，气息连绵跨越数小节不断线，达到“此时无声胜有声”的纯净深度。",
      "结尾突然炸响的强音连接句要果断满弓爆发，瞬间打破静谧步入欢腾的终乐章。"
    ],
    "practiceTipsEn": [
      "Float the delicate thirty-second-note filigree near the fingerboard like luminous mist enveloping the orchestral theme.",
      "Sink gently into the string with unbroken breath when the solo violin introduces its own hushed central cantabile melody.",
      "Shatter the stillness decisively on the closing fortissimo transitional outbursts."
    ]
  },
  {
    "id": "vcl-beethoven-concerto-op61-3",
    "slug": "beethoven-violin-concerto-op61-3-rondo-violin",
    "instrument": "violin",
    "titleZh": "D 大调小提琴协奏曲 Op. 61：第三乐章 回旋曲（快板）",
    "titleEn": "Violin Concerto in D Major, Op. 61: III. Rondo: Allegro",
    "composer": "路德维希·凡·贝多芬 Ludwig van Beethoven",
    "category": "classical",
    "difficulty": 10,
    "difficultyLabel": "10 级",
    "bpm": 112,
    "tempoMarking": "Rondo: Allegro",
    "timeSignature": {
      "numerator": 6,
      "denominator": 8
    },
    "keySignature": {
      "tonic": "D",
      "mode": "major",
      "sharps": 2,
      "labelZh": "D 大调 (2♯)",
      "labelEn": "D Major (2♯)"
    },
    "pickupBeats": 0,
    "totalBeats": 1080.5,
    "noteCount": 2018,
    "description": "先在浑厚 G 弦上俏皮跃起、随即高八度在 E 弦凌空飞扬的传奇 6/8 拍回旋主题（全章 2,018 个音符、116 处精彩双音与三音和弦）！",
    "techniqueFocus": [
      "开篇 G 弦高把位浑厚主题与紧接着高两个八度 E 弦清亮重现的音色跳跃对比",
      "116 处猎角风三度、六度双音与三音和弦在 6/8 拍中的爽朗弹性运弓",
      "g 小调柔美抒情大管对话插部与辉煌音阶琶音冲刺的全面技巧统御"
    ],
    "accentColor": "#1e40af",
    "previewNotes": [
      {
        "s": 0.0389,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.05,
        "d": 0.0111,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.0778,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.1722,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1944,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.2333,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.25,
        "d": 0.0111,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.2833,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.2944,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.3056,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3167,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.325,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3361,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3444,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.3583,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3694,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3778,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.3889,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.4,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4111,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.4222,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.4333,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4444,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.4528,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4667,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4778,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4861,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.4972,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.5056,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.5194,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.5361,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.55,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.5667,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.5806,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5944,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.6083,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.6222,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.6389,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6528,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6694,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6861,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.7167,
        "d": 0.008,
        "m": 88,
        "h": 1
      },
      {
        "s": 0.7306,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7472,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7611,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7778,
        "d": 0.008,
        "m": 61,
        "h": 1
      },
      {
        "s": 0.7944,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.8083,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.825,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8417,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.8556,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.8722,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.8861,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9028,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.9194,
        "d": 0.008,
        "m": 61,
        "h": 1
      },
      {
        "s": 0.9333,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.95,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.9639,
        "d": 0.008,
        "m": 61,
        "h": 1
      },
      {
        "s": 0.9806,
        "d": 0.008,
        "m": 61,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-beethoven-concerto-op61-3.json",
    "maxPolyphony": 3,
    "chordCount": 116,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 96,
    "year": "1806",
    "eraOrStyle": "狩猎风古典协奏回旋终章 · Classic Hunting Rondo Finale",
    "detailedIntro": "紧接《小广板》不间断进入的第三乐章《回旋曲：快板》（2,018 个音符、保留多达 116 处真实双音与三音和弦），拥有小提琴史上最具生命喜悦的开场之一：独奏小提琴先在深沉的 G 弦上奏出质朴诙谐的 6/8 拍田园狩猎主题，几小节后瞬间腾空两个八度在灿烂的 E 弦高空重复，伴随铿锵有力的双音猎角和弦与温婉的 g 小调抒情插段一路欢歌凯旋。",
    "detailedIntroEn": "Launching attacca from the Larghetto on the dark G string before vaulting two octaves skyward onto the E string, the 6/8 Rondo: Allegro finale of Beethoven’s Violin Concerto, Op. 61 (2,018 notes, 116 multi-stop chords) brims with rustic hunting-horn double stops, lyrical G-minor dialogue, and sparkling Classical exuberance.",
    "practiceTips": [
      "开篇 G 弦主题起奏要用略带幽默弹性的指尖咬字与弓根中弓反弹，高两个八度重现时立刻转为清脆明亮的云雀般音色。",
      "面对多达 116 处狩猎号角式双音与和弦，保持右手腕柔韧借力反弹，确保双音既响亮饱满又绝不拖慢 6/8 拍跳跃脉搏。",
      "中段 g 小调抒情插部与大管唱和时，放宽连弓奏出浓郁温润的歌唱线条，展现刚柔并济的大师风范。"
    ],
    "practiceTipsEn": [
      "Give the famous G-string opening refrain earthy, springing humor before answering two octaves higher on the E string with silvery brilliance.",
      "Use supple wrist rebound across the 116 hunting-horn double and triple stops so chords ring vibrantly within the 6/8 dance pulse.",
      "Spin warm, broad legato phrases throughout the plaintive G-minor central episode."
    ]
  },
  {
    "id": "vcl-mendelssohn-concerto-op64-1",
    "slug": "mendelssohn-violin-concerto-e-minor-op64-1-violin",
    "instrument": "violin",
    "titleZh": "e 小调小提琴协奏曲 Op. 64：第一乐章 甚快的热情快板",
    "titleEn": "Violin Concerto in E Minor, Op. 64: I. Allegro molto appassionato",
    "composer": "费利克斯·门德尔松 Felix Mendelssohn",
    "category": "classical",
    "difficulty": 10,
    "difficultyLabel": "10 级",
    "bpm": 132,
    "tempoMarking": "Allegro molto appassionato",
    "timeSignature": {
      "numerator": 2,
      "denominator": 2
    },
    "timeSignatureChanges": [
      {
        "beat": 1192,
        "numerator": 10,
        "denominator": 4
      },
      {
        "beat": 1202,
        "numerator": 2,
        "denominator": 2
      },
      {
        "beat": 1210,
        "numerator": 11,
        "denominator": 4
      },
      {
        "beat": 1221,
        "numerator": 2,
        "denominator": 2
      },
      {
        "beat": 1229,
        "numerator": 25,
        "denominator": 8
      },
      {
        "beat": 1241.5,
        "numerator": 2,
        "denominator": 2
      },
      {
        "beat": 1301.5,
        "numerator": 3,
        "denominator": 2
      },
      {
        "beat": 1307.5,
        "numerator": 2,
        "denominator": 2
      }
    ],
    "keySignature": {
      "tonic": "E",
      "mode": "minor",
      "sharps": 1,
      "labelZh": "e 小调 (1♯)",
      "labelEn": "E Minor (1♯)"
    },
    "pickupBeats": 0,
    "totalBeats": 2127.5,
    "noteCount": 3634,
    "description": "浪漫主义小提琴协奏曲至高杰作！仅一拍半轻柔伴奏后，独奏小提琴便在高音 E 弦上如天鹅掠水般唱出摄人心魄的激情旋律，囊括原创作曲家谱写的华彩段与四弦飞跳琶音（全章 3,634 个音符、160 处八度与多音和弦！）。",
    "techniqueFocus": [
      "开篇 E 弦高音区（B5—E6—F♯6—G6）零缓冲直接歌唱登场的丰沛揉弦与绵长高亢音色",
      "160 处浪漫派激情八度双音、三四音柱式和弦斩奏的爆发力与音准框架",
      "门德尔松独创“置于展开部末端的原谱华彩段”高速四弦跳弓琶音（Ricochet / Bariolage）衔接再现部"
    ],
    "accentColor": "#7c3aed",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 90,
        "h": 1
      },
      {
        "s": 0.0377,
        "d": 0.008,
        "m": 89,
        "h": 1
      },
      {
        "s": 0.0613,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.0896,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.1132,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.1368,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1651,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.1887,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.2123,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.239,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.25,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.2642,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.2783,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.2877,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3019,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.316,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.3255,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3396,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.3522,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.3585,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.3726,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.3868,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.4009,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.4151,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.4292,
        "d": 0.008,
        "m": 65,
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
        "m": 72,
        "h": 1
      },
      {
        "s": 0.467,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.4764,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4906,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5047,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.5142,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.5283,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.5425,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.5535,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.5692,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.5849,
        "d": 0.0094,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5975,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.6132,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.6258,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.6415,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.6572,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.6698,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.6855,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.6981,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.7138,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.7296,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.7421,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.7547,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.7736,
        "d": 0.0094,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.7862,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.7987,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8145,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.8302,
        "d": 0.0094,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8443,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.8726,
        "d": 0.008,
        "m": 88,
        "h": 1
      },
      {
        "s": 0.8962,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9198,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.9481,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.9717,
        "d": 0.008,
        "m": 76,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-mendelssohn-concerto-op64-1.json",
    "maxPolyphony": 4,
    "chordCount": 160,
    "sourceRepo": "GCraftsman/pd-score-corpus",
    "popularityScore": 100,
    "year": "1844",
    "eraOrStyle": "浪漫主义“四大小提琴协奏曲”经典 · Iconic Romantic Violin Concerto",
    "detailedIntro": "历时六年精心打磨并于 1845 年由费迪南德·大卫在莱比锡首演的门德尔松《e 小调小提琴协奏曲》（Op. 64），是浪漫派“四大协奏曲”中最受挚爱的明珠。门德尔松大胆废除了冗长的乐队呈示前奏，仅在小节轻叹一拍半后便令独奏小提琴在璀璨的 E 弦高空唱响滚烫的不朽主题；他更革命性地亲自谱写独奏华彩乐段并将其嵌于展开部与再现部之间——当独奏四弦飞跳分解琶音化作轻盈波浪时，乐队悄然将主旋律带回！本谱完整收录全章 3,634 个音符与 160 处真实八度、双音及三四音和弦。",
    "detailedIntroEn": "Premiered in Leipzig in 1845 by Ferdinand David, Felix Mendelssohn’s Violin Concerto in E Minor, Op. 64 stands at the pinnacle of Romantic concerto literature. Dispensing with an orchestral exposition so the solo violin soars immediately on the E string in bar two—and placing its famous composer-written ricochet cadenza seamlessly between development and recapitulation—this complete 3,634-note score preserves all 160 authentic octaves and multi-stop chords.",
    "practiceTips": [
      "开篇第一句高音 B5 起奏最忌声音发紧发抖：提前深呼吸沉肩，用宽阔温暖的弓速配以饱满连续的揉弦，从第一音便托起翱翔感。",
      "主题高潮连续攀升的八度双音与三音和弦冲刺处，以左手第 1 指为滑移导引锚点，保持第 1、4 指八度框架在高把位自然收窄。",
      "华彩段末著名的四弦连续抛跳琶音（接乐队再现主题）须将触弦点选在中上弓弹性甜区，让右臂顺滑画圆，化作托起全乐队的银色浪花。"
    ],
    "practiceTipsEn": [
      "Breathe deeply and launch the famous opening high B5 on the E string with generous bow speed and warm, continuous vibrato so it soars effortlessly.",
      "Guide the passionate octave climbs with the first finger while narrowing the 1–4 finger span naturally as you ascend into high positions.",
      "Let the cadenza’s famous four-string ricochet arpeggios rebound lightly above the balance point, shimmering seamlessly beneath the returning orchestral theme."
    ]
  },
  {
    "id": "vcl-tchaikovsky-concerto-op35-1",
    "slug": "tchaikovsky-violin-concerto-d-major-op35-1-violin",
    "instrument": "violin",
    "titleZh": "D 大调小提琴协奏曲 Op. 35：第一乐章 适度的快板",
    "titleEn": "Violin Concerto in D Major, Op. 35: I. Allegro moderato",
    "composer": "彼得·伊里奇·柴可夫斯基 Pyotr Ilyich Tchaikovsky",
    "category": "classical",
    "difficulty": 10,
    "difficultyLabel": "10 级",
    "bpm": 112,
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
    "pickupBeats": 0,
    "totalBeats": 1448,
    "noteCount": 5137,
    "description": "柴可夫斯基日内瓦湖畔灵感大爆发的不朽巨篇！本谱完整收录全章独奏小提琴声部惊人的 5,137 个音符与 572 处爆发性双音、八度及三四音和弦，集深情斯拉夫歌唱与极限炫技华彩于一身！",
    "techniqueFocus": [
      "开篇温暖醇厚的 D 大调抒情主题与柔情似水的 A 大调副部歌唱长线揉弦塑形",
      "高达 572 处密集三音、四音柱式和弦劈奏、平行三六度与飞速八度双音冲刺的体能与准度极限",
      "宏大原谱独奏华彩段（Cadenza）多声部双音、人工泛音级高音与飞跳弓法的全面炫技统御"
    ],
    "accentColor": "#be123c",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0194,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0389,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0611,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0778,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.0972,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.1167,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.1361,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1528,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.1667,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.1861,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.1972,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2139,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.2264,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.2444,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2625,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.275,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.2944,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.3139,
        "d": 0.008,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.3333,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3528,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.375,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3917,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.4139,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.4333,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.45,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.4722,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.4917,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5083,
        "d": 0.008,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.5222,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5389,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.5528,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5722,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.5861,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.6,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.6167,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.6306,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6444,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.6611,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.6778,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.6917,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.7056,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.7194,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7361,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.75,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.7667,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.7833,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.7972,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.8111,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.8278,
        "d": 0.008,
        "m": 89,
        "h": 1
      },
      {
        "s": 0.8444,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.8611,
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
        "s": 0.8889,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.9056,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9194,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.9333,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.95,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.9667,
        "d": 0.008,
        "m": 89,
        "h": 1
      },
      {
        "s": 0.9833,
        "d": 0.008,
        "m": 74,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-tchaikovsky-concerto-op35-1.json",
    "maxPolyphony": 4,
    "chordCount": 572,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 100,
    "year": "1878",
    "eraOrStyle": "俄罗斯浪漫派“四大协奏曲”巨著 · Monumental Russian Romantic Concerto",
    "detailedIntro": "1878 年春，柴可夫斯基在瑞士日内瓦湖畔克拉伦斯休养期间，在年轻小提琴家科捷克协助试奏下仅用四周便一气呵成写就《D 大调小提琴协奏曲》（Op. 35）。尽管当年曾遭保守乐评人汉斯立克非议“把小提琴拉得粉身碎骨”，它却凭借无与伦比的俄罗斯宽广旋律与雷霆万钧的技巧辉煌跻身世界“四大协奏曲”之列。本谱源自 Mutopia 完整交响总谱独奏小提琴轨，一音不删地囊括全部 5,137 个音符与 572 处真实双音、三音及四音和弦！",
    "detailedIntroEn": "Composed in a burst of inspiration beside Lake Geneva in 1878, Pyotr Ilyich Tchaikovsky’s Violin Concerto in D Major, Op. 35 stands among the four supreme concertos of the repertoire. Extracted unabridged from the Mutopia full orchestral score’s Solo Violin part—spanning 5,137 notes and 572 authentic double-, triple-, and quadruple-stop chords including Tchaikovsky’s dazzling solo cadenza—it unites sweeping Slavic lyricism with volcanic virtuosity.",
    "practiceTips": [
      "开篇简短自由宣叙引子与随后的 D 大调第一主题要拉得温暖宽厚、从容不迫，切忌一登场就急躁抢速，为后面狂风暴雨般的发展蓄足戏剧纵深。",
      "面对全章多达 572 处的密集三、四音柱式和弦风暴（Polonaise 式的辉煌主部变奏），必须依靠整条右臂的自然重力贴近弓根果断擦透，严禁用僵死手腕蛮砸琴弦。",
      "长达五千余音的巨篇要求严苛的体能分配：在抒情副部与单线条连接段有意识深呼吸松开左拇指，迎接华彩段与尾声（Più mosso）的极限冲刺。"
    ],
    "practiceTipsEn": [
      "Unfold the introductory recitative and opening D-major cantabile with spacious Slavic warmth rather than rushing, establishing grand symphonic poise.",
      "Drive the thunderous chordal variations (572 multi-stops!) with natural arm weight in the lower half of the bow rather than stiff wrist crunch.",
      "Pace left-hand stamina strategically across all 5,137 notes, releasing thumb pressure during lyrical episodes to stay fresh for the cadenza and blazing coda."
    ]
  },
  {
    "id": "vcl-tchaikovsky-concerto-op35-3",
    "slug": "tchaikovsky-violin-concerto-d-major-op35-3-finale-violin",
    "instrument": "violin",
    "titleZh": "D 大调小提琴协奏曲 Op. 35：第三乐章 终曲（极活泼的快板）",
    "titleEn": "Violin Concerto in D Major, Op. 35: III. Finale: Allegro vivacissimo",
    "composer": "彼得·伊里奇·柴可夫斯基 Pyotr Ilyich Tchaikovsky",
    "category": "classical",
    "difficulty": 10,
    "difficultyLabel": "10 级",
    "bpm": 138,
    "tempoMarking": "Finale: Allegro vivacissimo",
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
    "pickupBeats": 0,
    "totalBeats": 1244.5,
    "noteCount": 3313,
    "description": "火花四溅的俄罗斯民间特列帕克（Trepak）狂舞终章！3,313 个高速音符与 283 处双音、三四音和弦在极活泼的 2/4 拍中掀起令人屏息的炫技狂潮！",
    "techniqueFocus": [
      "极快 2/4 拍俄罗斯舞曲主题在 G 弦高把位起奏的火热跳分弓（Spiccato / Sautillé）",
      "283 处高速双音、多音和弦斩奏与闪电般跨弦十六分音符的爆发衔接",
      "中段憨厚豪迈的 A 大调俄罗斯民谣副题（Molto meno mosso）宽厚G弦歌唱对比"
    ],
    "accentColor": "#be123c",
    "previewNotes": [
      {
        "s": 0.0045,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.0136,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.025,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0341,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.0432,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.0818,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0909,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.1023,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.1114,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1523,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.1614,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.1705,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.1818,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.1909,
        "d": 0.008,
        "m": 88,
        "h": 1
      },
      {
        "s": 0.2295,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.2409,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.25,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.2614,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.2818,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.3182,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.3455,
        "d": 0.008,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.3636,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.3818,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4182,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.4364,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.4636,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.4795,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4932,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5091,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.5273,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.5591,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5909,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.6045,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.6205,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6341,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.65,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.6659,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.6795,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6955,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.7114,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.725,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.7409,
        "d": 0.008,
        "m": 88,
        "h": 1
      },
      {
        "s": 0.7545,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.7705,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.7841,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.7909,
        "d": 0.008,
        "m": 58,
        "h": 1
      },
      {
        "s": 0.7977,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.8114,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.8273,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.8432,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.8545,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.8636,
        "d": 0.008,
        "m": 58,
        "h": 1
      },
      {
        "s": 0.8705,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.8841,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.9,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9136,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.9295,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.9455,
        "d": 0.008,
        "m": 93,
        "h": 1
      },
      {
        "s": 0.9591,
        "d": 0.008,
        "m": 98,
        "h": 1
      },
      {
        "s": 0.9682,
        "d": 0.008,
        "m": 98,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-tchaikovsky-concerto-op35-3.json",
    "maxPolyphony": 4,
    "chordCount": 283,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 96,
    "year": "1878",
    "eraOrStyle": "俄罗斯特列帕克舞曲炫技终章 · Virtuoso Russian Dance Finale",
    "detailedIntro": "紧随凄美《短歌》之后轰然引爆的第三乐章《终曲：极活泼的快板》（完整独奏声部 3,313 个音符、283 处多音和弦），是一场彻头彻尾的俄罗斯狂欢节！独奏小提琴以炽热的华彩冲刺直接点燃风驰电掣的 D 大调特列帕克民间舞曲主题，其间穿插质朴醇厚如大地歌谣般的慢速民风副部，最终在令人目眩神迷的十六分音符与多弦和弦齐鸣中席卷全场。",
    "detailedIntroEn": "Erupting out of the Canzonetta with fiery Russian festival energy, the 2/4 Finale: Allegro vivacissimo of Tchaikovsky’s Violin Concerto, Op. 35 (3,313 solo notes, 283 multi-stop chords) pits dazzling Trepak spiccato velocity against earthy folk-like cantabile episodes before its breath-taking coda.",
    "practiceTips": [
      "主部飞驰的十六分音符舞曲主题宜用中弓平衡点极富弹性的快速自然跳弓（Sautillé），手腕松活如弹簧，配合每句结尾干脆果断的双音重音。",
      "中段速度放缓（Meno mosso）的俄罗斯民间风副题登场时，立刻将整条手臂重量沉入 G 弦与 D 弦，拉出粗犷豪迈的浓郁胸腔音色。",
      "尾声极限加速冲刺段左手手指紧贴指板减少多余抬高动作，依靠清晰的每小节两拍支点直冲凯旋终点。"
    ],
    "practiceTipsEn": [
      "Use a razor-crisp, springing sautillé right at the bow’s natural balance point for the main Russian dance theme, snapping phrase-ending chords cleanly.",
      "Sink full arm weight into the G and D strings during the broad Molto meno mosso folk episode for rich, earthy contrast.",
      "Keep left-hand fingers close to the fingerboard during the final vivacissimo sprint so high-speed passagework stays locked to the 2/4 pulse."
    ]
  },
  {
    "id": "vcl-tchaikovsky-swan-lake-solo",
    "slug": "tchaikovsky-swan-lake-white-swan-pas-de-deux-violin",
    "instrument": "violin",
    "titleZh": "天鹅湖 Op. 20：第二幕「白天鹅双人舞」小提琴独奏",
    "titleEn": "Swan Lake, Op. 20: Act II \"White Swan\" Pas de Deux (Solo Violin)",
    "composer": "彼得·伊里奇·柴可夫斯基 Pyotr Ilyich Tchaikovsky",
    "category": "classical",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 64,
    "tempoMarking": "Andante – Allegro",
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
    "pickupBeats": 0,
    "totalBeats": 183.5,
    "noteCount": 324,
    "description": "世界芭蕾与交响乐团首席小提琴最负盛名的浪漫独奏名篇！在竖琴水波伴奏之上，独奏小提琴以倾国倾城的圆舞曲长线条与高音华彩演绎奥杰塔公主与王子的月夜倾诉（324 个音符）。",
    "techniqueFocus": [
      "6/8 拍月夜圆舞曲绵长高雅的歌唱连弓与大跨度向上浪漫换把",
      "高把位（E 弦高空）深情揉弦与柔美三十二分音符华彩走句的气息衔接",
      "尾声加快舞步段落轻巧晶莹的跳弓与跳音颗粒控制"
    ],
    "accentColor": "#be123c",
    "previewNotes": [
      {
        "s": 0.1078,
        "d": 0.0098,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.1373,
        "d": 0.0098,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.1667,
        "d": 0.0098,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.1895,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.1961,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2034,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.219,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.2255,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.2328,
        "d": 0.008,
        "m": 87,
        "h": 1
      },
      {
        "s": 0.2647,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.2843,
        "d": 0.0098,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.3072,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.3162,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.3211,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.3366,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.3456,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.3505,
        "d": 0.008,
        "m": 87,
        "h": 1
      },
      {
        "s": 0.3676,
        "d": 0.008,
        "m": 90,
        "h": 1
      },
      {
        "s": 0.3824,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.3971,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.4118,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.4314,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.4412,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.4542,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.4608,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.4641,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.4706,
        "d": 0.008,
        "m": 90,
        "h": 1
      },
      {
        "s": 0.5147,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.5294,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.5458,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.5539,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.5588,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.5752,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.5833,
        "d": 0.008,
        "m": 87,
        "h": 1
      },
      {
        "s": 0.5882,
        "d": 0.008,
        "m": 90,
        "h": 1
      },
      {
        "s": 0.6324,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.6569,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.6634,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.6716,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.6863,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6928,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.701,
        "d": 0.008,
        "m": 87,
        "h": 1
      },
      {
        "s": 0.7157,
        "d": 0.008,
        "m": 89,
        "h": 1
      },
      {
        "s": 0.7255,
        "d": 0.008,
        "m": 90,
        "h": 1
      },
      {
        "s": 0.7451,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.7598,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.7745,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.781,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.7876,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.7917,
        "d": 0.008,
        "m": 89,
        "h": 1
      },
      {
        "s": 0.8072,
        "d": 0.008,
        "m": 88,
        "h": 1
      },
      {
        "s": 0.817,
        "d": 0.008,
        "m": 92,
        "h": 1
      },
      {
        "s": 0.8235,
        "d": 0.008,
        "m": 95,
        "h": 1
      },
      {
        "s": 0.8431,
        "d": 0.008,
        "m": 95,
        "h": 1
      },
      {
        "s": 0.8627,
        "d": 0.008,
        "m": 91,
        "h": 1
      },
      {
        "s": 0.8725,
        "d": 0.008,
        "m": 92,
        "h": 1
      },
      {
        "s": 0.8922,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.9069,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.9167,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.9314,
        "d": 0.008,
        "m": 66,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-tchaikovsky-swan-lake-solo.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "GCraftsman/pd-score-corpus",
    "popularityScore": 96,
    "year": "1876",
    "eraOrStyle": "芭蕾交响首席小提琴独奏经典 · Iconic Ballet Concertmaster Solo",
    "detailedIntro": "在柴可夫斯基不朽芭蕾舞剧《天鹅湖》（Op. 20，1876）第二幕湖畔月夜场景中，著名的《白天鹅双人舞》（No. 13 V. Pas d’action）几乎完全化作了一首浓缩的小提琴协奏曲乐章，也是全球顶级交响乐团考核乐队首席（Concertmaster）的必考王牌。伴随竖琴清澈的琶音涟漪，独奏小提琴（324 个音符）缓缓唱出温柔凄美而又高贵圣洁的爱情主题，一路攀升至璀璨动人的高潮。",
    "detailedIntroEn": "One of the most famous concertmaster solos in all orchestral and ballet literature, the Act II “White Swan” Pas d’action from Tchaikovsky’s Swan Lake, Op. 20 (324 notes) unfolds over shimmering harp arpeggios like a miniature Romantic violin concerto of aching tenderness and aristocratic grace.",
    "practiceTips": [
      "开篇在轻柔弱音（p）中登场的长音与大跳旋律，要用丝绒般绵密悠长的弓速托起，换把滑音如天鹅展翅般优雅含蓄、绝不夸张生硬。",
      "旋律向 E 弦高把位层层推升至情感顶点时，同步放宽揉弦幅度并将触弦点微移向琴码，奏出晶莹璀璨的银色月光音色。",
      "后半段转入轻快活泼的芭蕾舞步变奏时，迅速收轻弓幅转为灵巧弹跳的中弓跳音，展现舞者足尖旋转的轻盈姿态。"
    ],
    "practiceTipsEn": [
      "Float the opening moonlit melody on velvety bow speed with poised, understated expressive shifts worthy of Odette’s grace.",
      "Widen vibrato and draw closer to the bridge as the cantilena climbs into high E-string positions for a radiant climax.",
      "Switch nimbly to light, sparkling middle-bow brush strokes for the brisk concluding ballet variation."
    ]
  },
  {
    "id": "vcl-brahms-hungarian-dance-5",
    "slug": "brahms-hungarian-dance-5-g-minor-violin",
    "instrument": "violin",
    "titleZh": "g 小调第五号匈牙利舞曲 WoO 1 No. 5",
    "titleEn": "Hungarian Dance No. 5 in G Minor, WoO 1 No. 5",
    "composer": "约翰内斯·勃拉姆斯 Johannes Brahms",
    "category": "classical",
    "difficulty": 7,
    "difficultyLabel": "7 级",
    "bpm": 124,
    "tempoMarking": "Allegro – Vivace",
    "timeSignature": {
      "numerator": 2,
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
    "totalBeats": 282.3333,
    "noteCount": 424,
    "description": "勃拉姆斯灵感源自吉普赛小提琴大师雷门伊的传世名篇（424 个音符）！浓郁炽烈的 G 弦附点激情主题、俏皮急停与欢快大调《活板》中段点燃全场热情！",
    "techniqueFocus": [
      "开篇 G 弦与 D 弦浓郁宽厚的满弓歌唱揉弦与果断附点重音",
      "吉普赛查尔达什风格突快突慢（Vivace / Poco ritenuto）的瞬间弹性收放",
      "中段 G 大调《活板》轻捷十六分音符跑动与干脆跳分弓的火热对比"
    ],
    "accentColor": "#9f1239",
    "previewNotes": [
      {
        "s": 0.0051,
        "d": 0.0101,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.0177,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.0253,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0303,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.0606,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.0758,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.096,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.101,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.1086,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.1389,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.1515,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.1768,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.1919,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.2121,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.2222,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.2374,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.2626,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.2727,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.2879,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.298,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.3232,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.3333,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.3485,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.3636,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.3838,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.399,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.4091,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.4242,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.4444,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.4596,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.4747,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4848,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.5101,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.5303,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5404,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.5556,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5657,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.5808,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.596,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.6162,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.6465,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.6566,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6717,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6869,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7172,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7374,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.7475,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.7677,
        "d": 0.0152,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.7879,
        "d": 0.0152,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.8232,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.8283,
        "d": 0.0202,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.8662,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.8914,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.8965,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9091,
        "d": 0.0202,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.9369,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.9444,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.9495,
        "d": 0.0152,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.9848,
        "d": 0.008,
        "m": 82,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-brahms-hungarian-dance-5.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "GCraftsman/pd-score-corpus",
    "popularityScore": 98,
    "year": "1869",
    "eraOrStyle": "浪漫派吉普赛风格经典名曲 · Iconic Romantic Gypsy Dance",
    "detailedIntro": "年轻的勃拉姆斯正是早年为匈牙利流亡小提琴家雷门伊（Eduard Reményi）担任巡演钢琴伴奏时，深深迷上了狂放不羁的吉普赛提琴艺术，并于 1869 年推出轰动全欧的《匈牙利舞曲集》，后由挚友约阿希姆改编为小提琴经典曲目。第五号（g 小调，424 个音符）以摄人心魄的小调附点豪情开篇，在中段大调《活板》中上演欲擒故纵的俏皮急停与疾驰狂舞，是音乐会最具感染力的燃场名曲。",
    "detailedIntroEn": "Inspired by Brahms’s youthful concert tours accompanying Hungarian violinist Eduard Reményi—and immortalized on the violin by Joseph Joachim—Hungarian Dance No. 5 in G Minor (424 notes) pairs brooding, full-throated G-string passion with mercurial Vivace gypsy-dance fireworks.",
    "practiceTips": [
      "开篇第一句直接扎根深沉的 G 弦与 D 弦：使用整弓深厚贴弦的“俄派/匈牙利式”宽幅浓烈揉弦，拉出如烈酒般滚烫的音色。",
      "第二乐句突然出现的柔弱轻巧八分音符应立刻收至中上弓极轻点跳，与前句狂放强音形成戏剧性的欲扬先抑。",
      "中段 G 大调《活板》在飞速十六分音符与俏皮慢拉长音之间切换时，收放须干脆利落、充满舞台表现张力。"
    ],
    "practiceTipsEn": [
      "Dig deeply into the G and D strings with broad bow strokes and rich vibrato to unleash the opening theme’s fiery gypsy intensity.",
      "Contrast the brooding forte phrases sharply against feather-light, teasing mezzo-staccato answers.",
      "Snap between whirlwind sixteenth-note Vivace sprints and sudden playful pull-backs in the G-major Trio with theatrical flair."
    ]
  },
  {
    "id": "vcl-sarasate-introduccion-tarantela",
    "slug": "sarasate-introduccion-y-tarantela-op43-violin",
    "instrument": "violin",
    "titleZh": "引子与塔兰泰拉舞曲 Op. 43",
    "titleEn": "Introducción y Tarantela, Op. 43",
    "composer": "帕布罗·德·萨拉萨蒂 Pablo de Sarasate",
    "category": "classical",
    "difficulty": 10,
    "difficultyLabel": "10 级",
    "bpm": 148,
    "tempoMarking": "Andante – Allegro vivace",
    "timeSignature": {
      "numerator": 4,
      "denominator": 4
    },
    "timeSignatureChanges": [
      {
        "beat": 164,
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
    "pickupBeats": 0,
    "totalBeats": 793.5,
    "noteCount": 1869,
    "description": "西班牙琴圣萨拉萨蒂晚年最耀眼的炫技力作！集高贵拨奏和弦引子、210 处清脆三四音柱式和弦及双音、闪电般的 6/8 拍飞跳弓（Sautillé）塔兰泰拉狂舞于一身（1,869 个音符）！",
    "techniqueFocus": [
      "引子段优雅洒脱的三音、四音柱式和弦（共 210 处多音和弦）与歌唱长音对比",
      "塔兰泰拉正曲极速 6/8 拍自然跳弓（Sautillé）持续飞驰的手腕零僵硬弹性",
      "高把位换把冲刺、双音斩奏与西班牙舞曲鲜明重音的极致精准度"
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
        "s": 0.0169,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.0367,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0565,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.0763,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.0904,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.1017,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1102,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.1215,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1299,
        "d": 0.008,
        "m": 88,
        "h": 1
      },
      {
        "s": 0.1412,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.1497,
        "d": 0.008,
        "m": 90,
        "h": 1
      },
      {
        "s": 0.1653,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.178,
        "d": 0.008,
        "m": 95,
        "h": 1
      },
      {
        "s": 0.2006,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.2203,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2401,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2599,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2797,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.2994,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.3192,
        "d": 0.008,
        "m": 98,
        "h": 1
      },
      {
        "s": 0.3418,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.3616,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3814,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.4011,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.4209,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.4407,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.4661,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.4788,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4958,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.5085,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.5254,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.5452,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.565,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.5847,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.6045,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6158,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6271,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.6356,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.6469,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.6554,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6695,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6893,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.709,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.7288,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.7486,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7684,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.7881,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8051,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.8178,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8347,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8475,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8644,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.8771,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8941,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.9068,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.9237,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.9407,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.9605,
        "d": 0.008,
        "m": 91,
        "h": 1
      },
      {
        "s": 0.9802,
        "d": 0.008,
        "m": 85,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-sarasate-introduccion-tarantela.json",
    "maxPolyphony": 4,
    "chordCount": 210,
    "sourceRepo": "wikimedia-commons/Antoni-Stewart",
    "popularityScore": 96,
    "year": "1899",
    "eraOrStyle": "浪漫派西班牙炫技小提琴巅峰 · Virtuoso Spanish Showpiece",
    "detailedIntro": "帕布罗·德·萨拉萨蒂是十九世纪浪漫主义黄金时代纯净华丽炫技学派的最高化身。写于 1899 年的《引子与塔兰泰拉舞曲》（Op. 43）是他音乐会压轴绝活之一：庄重俏皮的 C 大调《引子》以一连串干脆利落的多音和弦与抒情宣叙调吊足悬念，旋即引爆风驰电掣的 6/8 拍《塔兰泰拉》狂舞！本谱源自开放共享乐谱完整镌刻（1,869 个音符），完整保留全部 210 处双音、三音与四音炫技和弦。",
    "detailedIntroEn": "Composed in 1899 by Spanish virtuoso legend Pablo de Sarasate, Introducción y Tarantela, Op. 43 is a dazzling concert showpiece. Opening with a proud, chord-studded Andante introduction before igniting a breathless 6/8 Tarantella sprint, this complete 1,869-note score preserves all 210 authentic double-, triple-, and quadruple-stop chords.",
    "practiceTips": [
      "《引子》段密集的三、四音和弦要用萨拉萨蒂标志性的“潇洒利落而非粗暴蛮压”手腕快擦完成，保持西班牙贵族般的优雅风度。",
      "进入《塔兰泰拉》正曲后，把弓子精准锁定在重心偏上最易产生自发弹跳的“甜点位（Sautillé Spot）”，依靠手腕细微水平摆动驱动连珠炮般的跳音。",
      "长篇幅高速跑动中左手手指起落幅度压至最小，遇到重音双音与四弦和弦突刺时瞬间发力旋即放松，一气呵成冲抵辉煌尾声。"
    ],
    "practiceTipsEn": [
      "Execute the opening Andante’s multi-stop chords with Sarasate’s trademark aristocratic snap and clarity rather than heavy crunch.",
      "Settle right onto the bow’s natural sautillé sweet spot for the 6/8 Tarantella so rapid perpetual notes bounce effortlessly from a loose wrist.",
      "Keep left-hand finger motion compact close to the strings, Punctuating sudden chordal bursts crisply without losing sprint momentum."
    ]
  },
  {
    "id": "vcl-kreisler-liebesleid",
    "slug": "kreisler-liebesleid-loves-sorrow-violin",
    "instrument": "violin",
    "titleZh": "爱的忧伤（古典维也纳舞曲之二）",
    "titleEn": "Liebesleid (Love’s Sorrow)",
    "composer": "弗里茨·克莱斯勒 Fritz Kreisler",
    "category": "classical",
    "difficulty": 7,
    "difficultyLabel": "7 级",
    "bpm": 108,
    "tempoMarking": "Tempo di Valse (con moto)",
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
    "pickupBeats": 1,
    "totalBeats": 498,
    "noteCount": 434,
    "description": "二十世纪“小提琴之王”克莱斯勒最动人心弦的维也纳圆舞曲名篇！a 小调忧郁叹息的五度/六度上扬主题与温暖甜蜜的 A 大调中段，道尽似喜还忧的维也纳旧梦（434 个音符）。",
    "techniqueFocus": [
      "维也纳兰德勒（Ländler）圆舞曲特有的微顿呼吸（Rubato）与柔滑换把风韵",
      "a 小调凄美感伤的连弓叹息与转入 A 大调中段时的明亮甜美揉弦对比",
      "持续高雅温润的克莱斯勒式连续指臂揉弦（Continuous Vibrato）音色塑造"
    ],
    "accentColor": "#db2777",
    "previewNotes": [
      {
        "s": 0.0087,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.032,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0552,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.1047,
        "d": 0.0203,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.1279,
        "d": 0.0436,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1948,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.218,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.2674,
        "d": 0.0203,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2907,
        "d": 0.0203,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.314,
        "d": 0.0203,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3605,
        "d": 0.0349,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.407,
        "d": 0.0203,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4506,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4738,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.5349,
        "d": 0.0116,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.5669,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5901,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6163,
        "d": 0.0436,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6628,
        "d": 0.0203,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7297,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.7529,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7907,
        "d": 0.032,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8256,
        "d": 0.032,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8605,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8648,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8677,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8721,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.875,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8794,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8823,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8866,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8895,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8924,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8968,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8997,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9041,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.907,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9113,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9142,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9172,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9215,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9244,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9288,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9317,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.936,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.939,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9419,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9462,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9491,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9535,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9564,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9608,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9637,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9666,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9709,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9738,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9782,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9811,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9855,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9884,
        "d": 0.008,
        "m": 69,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-kreisler-liebesleid.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "Lynri-Watts/midi-model-fork",
    "popularityScore": 98,
    "year": "1905 / pub. 1910",
    "eraOrStyle": "维也纳黄金时代小提琴沙龙经典 · Viennese Salon Violin Classic",
    "detailedIntro": "弗里茨·克莱斯勒的《古典维也纳舞曲三首》（Alt-Wiener Tanzweisen，1905–1910）——《爱的喜悦》《爱的忧伤》《美丽的罗丝玛琳》——定义了二十世纪小提琴的黄金温暖音色。其中《爱的忧伤》（Liebesleid，完整独奏声部 434 个音符）以一声轻柔的弱起 E4 叹息滑入略带惆怅的 a 小调维也纳三拍子圆舞曲，中段豁然绽放为阳光温煦的 A 大调幸福追忆，旋即又回归淡淡哀愁，余味无穷。",
    "detailedIntroEn": "Centerpiece of Fritz Kreisler’s beloved Alt-Wiener Tanzweisen alongside Liebesfreud and Schön Rosmarin, Liebesleid (Love’s Sorrow; complete 434-note violin part) captures bittersweet Viennese waltz nostalgia across plaintive A-minor sighs and a radiant, tender A-major Trio.",
    "practiceTips": [
      "开篇 E4—A4—E5 弱起大跳切忌拉成呆板节拍器：赋予第一拍轻柔的延长微叹，配合克莱斯勒标志性的温暖绵密揉弦道出维也纳式的怀旧风情。",
      "换把连接处可带有极其讲究分寸的“维也纳优雅轻滑”，在滑入目标音前瞬间减掉弓压，做到柔情而不黏腻。",
      "进入三升号 A 大调中段（Trio）时，瞬间点亮弓速光泽，如同阴雨午后推开窗看见一缕金色暖阳。"
    ],
    "practiceTipsEn": [
      "Inflect the opening upbeat E4–A4–E5 waltz leap with gentle Viennese lilt and Kreisler’s signature warm, continuous vibrato.",
      "Lighten bow weight subtly during expressive connecting shifts so vocal slides sound nostalgic and aristocratic rather than heavy.",
      "Brighten bow speed immediately upon entering the three-sharp A-major Trio like warm sunlight breaking through clouds."
    ]
  },
  {
    "id": "vcl-saint-saens-the-swan",
    "slug": "saint-saens-the-swan-le-cygne-violin",
    "instrument": "violin",
    "titleZh": "天鹅（选自《动物狂欢节》小提琴版）",
    "titleEn": "The Swan (Le Cygne, from The Carnival of the Animals)",
    "composer": "卡米尔·圣-桑 Camille Saint-Saëns",
    "category": "classical",
    "difficulty": 5,
    "difficultyLabel": "5 级",
    "bpm": 54,
    "tempoMarking": "Andantino grazioso",
    "timeSignature": {
      "numerator": 6,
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
    "totalBeats": 153.5,
    "noteCount": 113,
    "description": "圣-桑生前唯一允许公开出版的《动物狂欢节》选曲！6/4 拍 G 大调悠长无瑕的歌唱弧线（113 个音符），在小提琴丝滑长弓下宛如白鹅滑过静谧湖面。",
    "techniqueFocus": [
      "6/4 拍超长乐句一弓数拍的匀速控弓与零折痕弓尖弓根换弓",
      "G 大调大六度与八度向上延伸乐句的柔顺换把与连贯揉弦",
      "尾声极长延留音渐弱化入微光（pp / morendo）的极致右臂定力"
    ],
    "accentColor": "#0284c7",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.0233,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.0233,
        "d": 0.0233,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.0465,
        "d": 0.0233,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0698,
        "d": 0.0233,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.093,
        "d": 0.0233,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1163,
        "d": 0.0233,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.1395,
        "d": 0.0581,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1977,
        "d": 0.0116,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.2093,
        "d": 0.0465,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.2791,
        "d": 0.0465,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.3256,
        "d": 0.0116,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.3372,
        "d": 0.0116,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.3488,
        "d": 0.0116,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3605,
        "d": 0.0116,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3721,
        "d": 0.0116,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.3837,
        "d": 0.0116,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3953,
        "d": 0.0116,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.407,
        "d": 0.0116,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.4186,
        "d": 0.0814,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.5581,
        "d": 0.0233,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.5814,
        "d": 0.0233,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6047,
        "d": 0.0233,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6279,
        "d": 0.0233,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6512,
        "d": 0.0233,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6744,
        "d": 0.0233,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.6977,
        "d": 0.0581,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.7558,
        "d": 0.0116,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7674,
        "d": 0.0698,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.8372,
        "d": 0.0349,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.8721,
        "d": 0.0116,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.8837,
        "d": 0.0116,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.8953,
        "d": 0.0116,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.907,
        "d": 0.0116,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.9186,
        "d": 0.0116,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9302,
        "d": 0.0116,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9419,
        "d": 0.0116,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.9535,
        "d": 0.0116,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.9651,
        "d": 0.0116,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.9767,
        "d": 0.0233,
        "m": 86,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-saint-saens-the-swan.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "Lynri-Watts/midi-model-fork",
    "popularityScore": 97,
    "year": "1886",
    "eraOrStyle": "法国浪漫派优雅抒情名曲 · French Romantic Lyric Classic",
    "detailedIntro": "1886 年法国作曲家卡米尔·圣-桑写下幽默组曲《动物狂欢节》，出于维护严肃作曲家声誉的顾虑生前禁止全曲公演，唯独对第十三曲《天鹅》（Le Cygne）网开一面批准出版了大提琴与小提琴独奏版本。本谱完整收录 G 大调 6/4 拍小提琴独奏谱（113 个音符）：全曲没有一处突兀棱角，高贵洁白的长旋律在碧波般徐缓的六拍子中静静舒展、盘旋直至消隐于远方。",
    "detailedIntroEn": "The only movement of The Carnival of the Animals (1886) that Camille Saint-Saëns permitted to be published during his lifetime, Le Cygne (The Swan; 113 notes in serene 6/4 G major) glides across long, unbroken lyrical arches that demand supreme bow control and seamless legato poise.",
    "practiceTips": [
      "将整条右臂想象为没有关节折痕的水流：换弓前手指微做柔顺缓冲，绝不让任何一次换弓惊扰湖面般平静的长音。",
      "第一乐句结尾处从低音弦跨越六度、八度缓缓升起时，配合平稳均匀的渐强弓速，让旋律优雅昂首。",
      "全曲最后长达整小节以上的 G 大调终结长音，以极慢恒定弓速渐弱至几不可闻，切忌弓尖发抖断音。"
    ],
    "practiceTipsEn": [
      "Cushion every frog and tip bow change with supple finger flexibility so the 6/4 cantilena glides across the water without a ripple.",
      "Support ascending sixth and octave melodic swells with steady bow-speed crescendos and smooth, centered vibrato.",
      "Pace the final tied tonic long tone with rock-steady slow bow control as it fades imperceptibly into silence."
    ]
  },
  {
    "id": "vcl-saint-saens-romance-op36",
    "slug": "saint-saens-romance-f-major-op36-violin",
    "instrument": "violin",
    "titleZh": "F 大调浪漫曲 Op. 36",
    "titleEn": "Romance in F Major, Op. 36",
    "composer": "卡米尔·圣-桑 Camille Saint-Saëns",
    "category": "classical",
    "difficulty": 6,
    "difficultyLabel": "6 级",
    "bpm": 64,
    "tempoMarking": "Moderato",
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
    "totalBeats": 273,
    "noteCount": 197,
    "description": "圣-桑亲自推出小提琴与圆号双版本的法式抒情精品（197 个音符），温暖雅致的 F 大调 3/4 拍圆舞般旋律尽显法兰西学院派的高贵节制之美。",
    "techniqueFocus": [
      "3/4 拍法兰西优雅长乐句呼吸与温润饱满的中高把位歌唱",
      "F 大调温煦主部与中段半音转调起伏之间的柔和色彩过渡",
      "换把圆滑洁净与收尾长音的透明泛音控制"
    ],
    "accentColor": "#0369a1",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.0098,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.0098,
        "d": 0.0098,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.0196,
        "d": 0.0098,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0294,
        "d": 0.0098,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0392,
        "d": 0.0098,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.049,
        "d": 0.0098,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.0588,
        "d": 0.0147,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.0735,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.0784,
        "d": 0.0392,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.1176,
        "d": 0.0196,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.1373,
        "d": 0.0294,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.1667,
        "d": 0.0098,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.1765,
        "d": 0.0588,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.2353,
        "d": 0.0196,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.2549,
        "d": 0.0196,
        "m": 58,
        "h": 1
      },
      {
        "s": 0.2745,
        "d": 0.0196,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.2941,
        "d": 0.0392,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.3333,
        "d": 0.0098,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.3431,
        "d": 0.0098,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.3529,
        "d": 0.0588,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.4118,
        "d": 0.0392,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.4706,
        "d": 0.0098,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.4804,
        "d": 0.0098,
        "m": 62,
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
        "m": 65,
        "h": 1
      },
      {
        "s": 0.5098,
        "d": 0.0098,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.5196,
        "d": 0.0098,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.5294,
        "d": 0.0147,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.5441,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.549,
        "d": 0.0392,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.5882,
        "d": 0.0196,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.6078,
        "d": 0.0294,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.6373,
        "d": 0.0098,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.6471,
        "d": 0.0588,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7059,
        "d": 0.0196,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.7255,
        "d": 0.0196,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.7451,
        "d": 0.0196,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.7647,
        "d": 0.0392,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.8039,
        "d": 0.0098,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.8137,
        "d": 0.0098,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.8235,
        "d": 0.0588,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.8824,
        "d": 0.0588,
        "m": 65,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-saint-saens-romance-op36.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 86,
    "year": "1874",
    "eraOrStyle": "法兰西浪漫派温雅小品 · French Romantic Violin Romance",
    "detailedIntro": "写于 1874 年的《F 大调浪漫曲》（Op. 36）是卡米尔·圣-桑最受喜爱的器乐抒情小品之一，作曲家本人同时授权了圆号与小提琴独奏版本。全曲 197 个音符在从容温雅的 3/4 拍中娓娓道来，既拥有法国香颂般流畅清丽的旋律轮廓，又兼具古典主义匀称端庄的结构比例。",
    "detailedIntroEn": "Published in 1874 with solo versions authorized by Camille Saint-Saëns himself, the Romance in F Major, Op. 36 (197 notes) spins a poised, aristocratic French 3/4 cantilena through warm F-major arches and expressive chromatic inflections.",
    "practiceTips": [
      "按四小节至八小节为一完整法式歌唱呼吸句来统筹弓速，避免每小节第一拍都加生硬重音。",
      "在 D 弦与 A 弦第 3、4 把位演奏温暖中音区乐句时，利用指腹丰满触弦奏出近似圆号般醇厚圆润的暖音色。",
      "中段色彩转暗、和声加紧处稍增揉弦密度，再现回到 F 大调主题时恢复云淡风轻的澄澈优雅。"
    ],
    "practiceTipsEn": [
      "Shape phrases in broad four- and eight-bar French vocal arches rather than accenting every 3/4 downbeat.",
      "Use fleshy finger pads in third and fourth positions on the D and A strings to draw a warm, horn-like golden timbre.",
      "Intensify vibrato gently through the central chromatic excursion before returning to effortless F-major serenity."
    ]
  },
  {
    "id": "vcl-mozart-quartet14-k387-1-spring",
    "slug": "mozart-string-quartet-14-k387-spring-1-violin",
    "instrument": "violin",
    "titleZh": "G 大调第十四弦乐四重奏「春」K. 387：第一乐章 极活泼的快板（第一小提琴）",
    "titleEn": "String Quartet No. 14 in G Major, K. 387 (\"Spring\"): I. Allegro vivace assai (Violin I)",
    "composer": "沃尔夫冈·阿马德乌斯·莫扎特 W. A. Mozart",
    "category": "classical",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 124,
    "tempoMarking": "Allegro vivace assai",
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
    "pickupBeats": 0.5,
    "totalBeats": 679.5,
    "noteCount": 992,
    "description": "莫扎特耗时数年精心雕琢献给海顿的六首四重奏开卷之作！第一小提琴（992 个音符、15 处和弦）以春光明媚的歌唱半音装饰与晶莹十六分音符华彩领衔四声部对话。",
    "techniqueFocus": [
      "开篇强弱骤变（f — p）与精巧半音经过句的维也纳古典室内乐分寸",
      "高把位三连音与十六分音符流动音群的透明颗粒感",
      "室内乐第一小提琴领奏锋芒与倾听内声部对位之间的敏捷收放"
    ],
    "accentColor": "#2563eb",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.0101,
        "m": 58,
        "h": 1
      },
      {
        "s": 0.0202,
        "d": 0.0101,
        "m": 58,
        "h": 1
      },
      {
        "s": 0.0455,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.0783,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.0859,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.0909,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.0985,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.1061,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.1136,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1212,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1263,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.1414,
        "d": 0.0101,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.1515,
        "d": 0.0101,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.1717,
        "d": 0.0101,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.1818,
        "d": 0.0101,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.1919,
        "d": 0.0101,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.2071,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.2374,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2449,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.25,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.2576,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2652,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.2727,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.2803,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.2854,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.303,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3333,
        "d": 0.0101,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.3636,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.3788,
        "d": 0.0101,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.4066,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.4293,
        "d": 0.0101,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.4596,
        "d": 0.0101,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.4874,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.5,
        "d": 0.0101,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.5303,
        "d": 0.0101,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.5859,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.6111,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.6212,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.6389,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.6515,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.6705,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.7172,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.7222,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.7298,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.7424,
        "d": 0.0152,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.7626,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7702,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7778,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.8005,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.8081,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.8232,
        "d": 0.0101,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.8434,
        "d": 0.0101,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.8636,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.8838,
        "d": 0.0101,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.9141,
        "d": 0.0101,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9394,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.9444,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.952,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9747,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9899,
        "d": 0.008,
        "m": 66,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-mozart-quartet14-k387-1-spring.json",
    "maxPolyphony": 2,
    "chordCount": 15,
    "sourceRepo": "OpenScore/StringQuartets",
    "popularityScore": 90,
    "year": "1782",
    "eraOrStyle": "莫扎特“海顿四重奏”开山杰作 · Classical String Quartet Masterpiece",
    "detailedIntro": "莫扎特将《K. 387 G 大调第十四弦乐四重奏》（1782，昵称“春”）视作献给前辈海顿的“漫长而艰辛劳动的果实”。本谱源自 OpenScore 权威开源镌刻第一小提琴声部（992 个音符、15 处双音与和弦），在生机盎然的《极活泼的快板》中将半音表情妙趣、切分幽默与歌剧般的灿烂跑动融为一炉。",
    "detailedIntroEn": "Opening the six quartets Mozart famously dedicated to Joseph Haydn as “the fruit of a long and laborious effort,” String Quartet No. 14 in G Major, K. 387 (“Spring”, 1782; OpenScore Violin I, 992 notes, 15 chords) sparkles with operatic chromatic grace, sudden dynamic wit, and radiant Classical filigree.",
    "practiceTips": [
      "开篇前四小节内便包含细腻的强弱阶梯与半音滑行装饰，务必用灵巧敏锐的弓速微调把莫扎特的精妙表情刻画到位。",
      "遇到连续三连音与十六分音符交替段落时严格区分三等分与四等分比例，避免快跑时节奏含糊。",
      "切分音与休止留白处保持室内乐呼吸弹性，体现四重奏首席清晰带头而不霸道的风度。"
    ],
    "practiceTipsEn": [
      "Articulate the opening four-bar theme’s subtle forte-piano contrasts and chromatic turns with poised Classical finesse.",
      "Differentiate triplet subdivisions cleanly from duple sixteenths so fast passagework retains crystalline rhythmic precision.",
      "Give syncopations and rests buoyant chamber breath worthy of a string-quartet leader."
    ]
  },
  {
    "id": "vcl-mozart-quartet17-k458-1-hunt",
    "slug": "mozart-string-quartet-17-k458-hunt-1-violin",
    "instrument": "violin",
    "titleZh": "降 B 大调第十七弦乐四重奏「狩猎」K. 458：第一乐章 极活泼的快板（第一小提琴）",
    "titleEn": "String Quartet No. 17 in B-Flat Major, K. 458 (\"The Hunt\"): I. Allegro vivace assai (Violin I)",
    "composer": "沃尔夫冈·阿马德乌斯·莫扎特 W. A. Mozart",
    "category": "classical",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 120,
    "tempoMarking": "Allegro vivace assai",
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
    "pickupBeats": 0.5,
    "totalBeats": 841,
    "noteCount": 1190,
    "description": "森林猎角号声欢快破晓的莫扎特名篇《狩猎四重奏》首章！6/8 拍降 B 大调三和弦跳跃主题与飞旋十六分音符（第一小提琴 1,190 个音符）洋溢着无拘无束的晴朗喜悦。",
    "techniqueFocus": [
      "6/8 拍“狩猎号角”分解三和弦主题的弹性跳分弓与重音神采",
      "二降号降 B 大调高速十六分音符音阶与琶音走句的晶莹均匀度",
      "展开部半音转调与高把位歌唱副题的纯净音准控制"
    ],
    "accentColor": "#2563eb",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.0078,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.0208,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0313,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.0469,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0677,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.0833,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0938,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1146,
        "d": 0.0104,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.1953,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.2005,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.2083,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.2161,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.2214,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.2292,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.237,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.3125,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3229,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.3307,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.3359,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3438,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.3568,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.3646,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.3698,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.3776,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.3906,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3958,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.4036,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.4115,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.4427,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5417,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.5573,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.5677,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.5833,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.599,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.6094,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.625,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.6615,
        "d": 0.0313,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.724,
        "d": 0.0313,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.8021,
        "d": 0.0104,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.8255,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.8333,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.8385,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8464,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8542,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8594,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.8672,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.875,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8802,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.888,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8958,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.901,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9089,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.9167,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9219,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9297,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9375,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.9427,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9583,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.974,
        "d": 0.0104,
        "m": 77,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-mozart-quartet17-k458-1-hunt.json",
    "maxPolyphony": 3,
    "chordCount": 3,
    "sourceRepo": "OpenScore/StringQuartets",
    "popularityScore": 91,
    "year": "1784",
    "eraOrStyle": "莫扎特著名“狩猎四重奏”首章 · Iconic Classical Quartet Movement",
    "detailedIntro": "写于 1784 年的莫扎特《降 B 大调第十七弦乐四重奏》（K. 458）因开篇活灵活现的 6/8 拍猎角呼唤主题而得名《狩猎》（The Hunt），是“海顿四重奏”六部曲中最欢欣热闹的一首。本谱源自 OpenScore 原谱第一小提琴声部（1,190 个音符），从清晨号角齐鸣般的跳跃主部一路奔驰至阳光灿烂的华彩走句。",
    "detailedIntroEn": "Nicknamed “The Hunt” for its jubilant 6/8 horn-call opening in B-flat major, Mozart’s String Quartet No. 17, K. 458 (1784; OpenScore Violin I, 1,190 notes) is the most exuberant of his six “Haydn” Quartets, brimming with springing arpeggios and quicksilver Classical runs.",
    "practiceTips": [
      "开篇模仿森林猎角的 6/8 拍八分音符分解和弦要用中下弓充满弹性的轻跳弓演奏，像号角回荡山谷般清亮爽朗。",
      "高速十六分音符连弓与分弓交替跑动时，紧抓每小节两大拍重心，特别留意第一把位低 1 指降 B 与降 E 的敏捷回退。",
      "抒情副部登场时柔化触弦边缘，与欢腾跳跃的狩猎主部形成优雅对比。"
    ],
    "practiceTipsEn": [
      "Bounce the opening 6/8 hunting-horn triad motifs crisply near the balance point with brassy, outdoor buoyancy.",
      "Feel fast sixteenth-note runs in two sweeping compound beats per measure while keeping low first-finger B-flats and E-flats accurate.",
      "Smooth out bow attacks for the cantabile second theme to frame the exuberant hunting refrains."
    ]
  },
  {
    "id": "vcl-mozart-quartet19-k465-1-dissonance",
    "slug": "mozart-string-quartet-19-k465-dissonance-1-violin",
    "instrument": "violin",
    "titleZh": "C 大调第十九弦乐四重奏「不协和音」K. 465：第一乐章 柔板—快板（第一小提琴）",
    "titleEn": "String Quartet No. 19 in C Major, K. 465 (\"Dissonance\"): I. Adagio – Allegro (Violin I)",
    "composer": "沃尔夫冈·阿马德乌斯·莫扎特 W. A. Mozart",
    "category": "classical",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 124,
    "tempoMarking": "Adagio – Allegro",
    "timeSignature": {
      "numerator": 3,
      "denominator": 4
    },
    "timeSignatureChanges": [
      {
        "beat": 63,
        "numerator": 4,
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
    "pickupBeats": 0,
    "totalBeats": 956,
    "noteCount": 1390,
    "description": "惊世骇俗的神秘半音迷雾《柔板》引子豁然拨云见日，冲入阳光万丈的 C 大调《快板》！海顿听完首演后当场向莫扎特父亲盛赞“您的儿子是我所知最伟大的作曲家”（1,390 个音符）。",
    "techniqueFocus": [
      "开篇《柔板》引子从神秘降 A 破雾而出的微弱（p）无痕起弓与极端半音纯律",
      "豁然进入 C 大调《快板》后阳光灿烂的歌唱长句与高速十六分音符爆发力",
      "从幽暗半音迷宫到无升降号纯净 C 大调的戏剧性明暗音色塑造"
    ],
    "accentColor": "#1d4ed8",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.0152,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.0253,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.0379,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.0657,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.0758,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.0934,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.1111,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.1187,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1503,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.1591,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.1742,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1869,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1995,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.2146,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2247,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2374,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2525,
        "d": 0.0101,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2727,
        "d": 0.0152,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.2955,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.303,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.3131,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.3232,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3308,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3586,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.3687,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.3763,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.3864,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.3965,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.404,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.4141,
        "d": 0.0101,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4419,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4495,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4747,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.5051,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5253,
        "d": 0.0152,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.5556,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.5859,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.601,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.6313,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.6566,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.6768,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.702,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.7222,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.7374,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.7475,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7652,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7727,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7828,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.7929,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.8005,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.8106,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8207,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8283,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8384,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8485,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8561,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.9091,
        "d": 0.0101,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9394,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.9495,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.9672,
        "d": 0.008,
        "m": 71,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-mozart-quartet19-k465-1-dissonance.json",
    "maxPolyphony": 4,
    "chordCount": 2,
    "sourceRepo": "OpenScore/StringQuartets",
    "popularityScore": 91,
    "year": "1785",
    "eraOrStyle": "古典主义革命性弦乐四重奏巅峰 · Milestone Classical Quartet",
    "detailedIntro": "1785 年 1 月，莫扎特以这部《C 大调第十九弦乐四重奏》（K. 465）为整套“海顿四重奏”封顶；海顿亲临莫扎特家中聆听首演后震撼不已。开篇二十二小节《柔板》引子以超越时代近百年的浓重半音不协和碰撞笼罩全场，直至第 23 小节拨开乌云迎来光芒四射的 C 大调《快板》（OpenScore 第一小提琴声部完整 1,390 个音符）。",
    "detailedIntroEn": "Crowning Mozart’s six “Haydn” Quartets in January 1785—the very evening Haydn declared Mozart the greatest composer he knew—String Quartet No. 19 in C Major, K. 465 (“Dissonance”; OpenScore Violin I, 1,390 notes) emerges from its astonishingly chromatic Adagio mist into dazzling C-major Allegro sunlight.",
    "practiceTips": [
      "开篇《柔板》引子第一小提琴在休止后以高音降 A 悄然渗入不协和阴云，起弓须轻若呼吸，随半音下行做细腻的明暗微颤。",
      "一旦迈入第 23 小节 C 大调《快板》，音色立刻拨云见日变得清澈温暖，把开篇连线动机唱得舒展明亮。",
      "快板大量 C 大调高把位十六分音符跑动中严守半音（E—F、B—C）紧凑指距，让无升降号调性如水晶般剔透。"
    ],
    "practiceTipsEn": [
      "Enter almost imperceptibly on high A-flat in the chromatic Adagio introduction, shading its mysterious sighing descents with hushed tension.",
      "Transform tone color instantly into warm, radiant C-major daylight upon reaching the Allegro theme at measure 23.",
      "Keep E–F and B–C semitones razor-tight throughout the brilliant upper-position C-major sixteenth-note runs."
    ]
  },
  {
    "id": "vcl-haydn-op64-5-1-lark",
    "slug": "haydn-string-quartet-op64-5-the-lark-1-violin",
    "instrument": "violin",
    "titleZh": "D 大调弦乐四重奏「云雀」Op. 64 No. 5：第一乐章 适度的快板（第一小提琴）",
    "titleEn": "String Quartet in D Major, Op. 64 No. 5 (\"The Lark\"): I. Allegro moderato (Violin I)",
    "composer": "弗朗茨·约瑟夫·海顿 Joseph Haydn",
    "category": "classical",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 116,
    "tempoMarking": "Allegro moderato",
    "timeSignature": {
      "numerator": 2,
      "denominator": 2
    },
    "keySignature": {
      "tonic": "D",
      "mode": "major",
      "sharps": 2,
      "labelZh": "D 大调 (2♯)",
      "labelEn": "D Major (2♯)"
    },
    "pickupBeats": 0,
    "totalBeats": 685,
    "noteCount": 696,
    "description": "“弦乐四重奏之父”海顿最著名的开篇旋律！在三件乐器轻巧断奏铺垫后，第一小提琴在 E 弦高空如云雀冲上蓝天般唱出清越明亮的不朽主题（696 个音符）。",
    "techniqueFocus": [
      "E 弦高把位（第 5 把位以上 A5—F♯6—D6）“云雀主题”清亮纯净的歌唱与切分弹性",
      "飞速三连音回旋跑动与清脆古典跳音的轻巧指腕配合",
      "高空透明音质保持——高把位绝不死压琴弦导致声音发紧"
    ],
    "accentColor": "#ca8a04",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0072,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0143,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0269,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.0376,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0484,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.0645,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.0753,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.086,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1022,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.1129,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.1237,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.1398,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.1505,
        "d": 0.008,
        "m": 61,
        "h": 1
      },
      {
        "s": 0.1613,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.1774,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.1882,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.1989,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.2151,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2258,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.2366,
        "d": 0.0323,
        "m": 90,
        "h": 1
      },
      {
        "s": 0.3118,
        "d": 0.0108,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.3333,
        "d": 0.0108,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.3548,
        "d": 0.0108,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.4409,
        "d": 0.0215,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.5054,
        "d": 0.0215,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.5484,
        "d": 0.0215,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.6344,
        "d": 0.0215,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.7097,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7168,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.7276,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7348,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.7419,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7527,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7599,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.767,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.7778,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7849,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7921,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.8029,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.81,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.8172,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.828,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8351,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.8423,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.853,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8602,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.8674,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8781,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.8853,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.8925,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.9032,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.9104,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.9176,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.9283,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.9355,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.9427,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.9534,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.9606,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.9677,
        "d": 0.008,
        "m": 62,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-haydn-op64-5-1-lark.json",
    "maxPolyphony": 2,
    "chordCount": 2,
    "sourceRepo": "OpenScore/StringQuartets",
    "popularityScore": 93,
    "year": "1790",
    "eraOrStyle": "海顿最具代表性的云雀高歌四重奏 · Iconic Haydn Quartet",
    "detailedIntro": "写于 1790 年的海顿《D 大调弦乐四重奏》（Op. 64 No. 5, Hob. III:63）之所以赢得《云雀》（The Lark）这一传世美誉，全因第一乐章第 9 小节第一小提琴（OpenScore 原谱 696 个音符）那令人心旷神怡的高空登场：在低声部轻盈如麦浪般的断奏伴随下，第一小提琴直接在高音 E 弦上振翅高歌，切分跃动与晶莹三连音宛如云雀翱翔在晴朗苍穹。",
    "detailedIntroEn": "Famous for the soaring high-E-string entrance at measure 9 that gave the work its beloved nickname, Joseph Haydn’s String Quartet in D Major, Op. 64 No. 5 (“The Lark”, 1790; OpenScore Violin I, 696 notes) epitomizes Classical grace, wit, and sunlit upper-register brilliance.",
    "practiceTips": [
      "第 9 小节著名的“云雀”高音 A5 起奏前，提前将左手稳妥就位于高把位，用轻灵通透的快速弓毛掠出鸟鸣般清越甜美的光泽。",
      "主题中迷人的跨拍切分与三十二分音符小装饰音要拉得俏皮轻巧，展现云雀在空中悬停振翅的灵动神态。",
      "中段大篇幅连续三连音盘旋走句须保持左手手指极度松活，用均匀轻快的中弓连断弓织出阳光涟漪。"
    ],
    "practiceTipsEn": [
      "Pre-set the left hand silently in fifth position before measure 9 so the famous high A5 “Lark” entrance floats effortlessly into the sky.",
      "Give the theme’s syncopated ties and tiny ornamental turns a buoyant, hovering lightness.",
      "Keep left-hand fingers feather-light and rhythmically even across the swirling triplet development passages."
    ]
  },
  {
    "id": "vcl-haydn-op76-2-1-fifths",
    "slug": "haydn-string-quartet-op76-2-fifths-1-violin",
    "instrument": "violin",
    "titleZh": "d 小调弦乐四重奏「五度」Op. 76 No. 2：第一乐章 快板（第一小提琴）",
    "titleEn": "String Quartet in D Minor, Op. 76 No. 2 (\"Fifths\"): I. Allegro (Violin I)",
    "composer": "弗朗茨·约瑟夫·海顿 Joseph Haydn",
    "category": "classical",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 112,
    "tempoMarking": "Allegro",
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
    "totalBeats": 617,
    "noteCount": 1066,
    "description": "因开篇钟声般威严下行的两个纯五度动机名震乐坛！海顿仅凭这四个音符便构建出整座戏剧大厦，第一小提琴（1,066 个音符、28 处和弦）兼具冷峻张力与绚烂炫技。",
    "techniqueFocus": [
      "开篇钟声般庄严的两个纯五度下行二分音符（A5—D5, E5—A4）饱满威严的核心发音",
      "围绕五度动机衍生出的高速十六分音符跑动与 28 处有力双音、和弦斩奏",
      "d 小调严峻主部与关系 F 大调轻巧幽默插句之间的立体反差"
    ],
    "accentColor": "#b45309",
    "previewNotes": [
      {
        "s": 0.0056,
        "d": 0.0167,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.0389,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.05,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.0611,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.0722,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.0833,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.0944,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.1056,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1167,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.1611,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.2056,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.2222,
        "d": 0.008,
        "m": 87,
        "h": 1
      },
      {
        "s": 0.2472,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.2583,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.2694,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.2806,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.2917,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.3056,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.3333,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.3444,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3556,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.3667,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.3778,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3889,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.4111,
        "d": 0.0111,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.4306,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.4403,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.4514,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.4625,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.4736,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.4847,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.4958,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.5069,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.5181,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.5292,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.5403,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.5514,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.5625,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.5833,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.6056,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.6194,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.6306,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.65,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.6778,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.7,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.7278,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.75,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.7778,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.7889,
        "d": 0.0167,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.8139,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.825,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.8361,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8472,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.8611,
        "d": 0.008,
        "m": 93,
        "h": 1
      },
      {
        "s": 0.8833,
        "d": 0.008,
        "m": 91,
        "h": 1
      },
      {
        "s": 0.9056,
        "d": 0.008,
        "m": 93,
        "h": 1
      },
      {
        "s": 0.925,
        "d": 0.008,
        "m": 88,
        "h": 1
      },
      {
        "s": 0.9361,
        "d": 0.008,
        "m": 88,
        "h": 1
      },
      {
        "s": 0.9667,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.9778,
        "d": 0.008,
        "m": 84,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-haydn-op76-2-1-fifths.json",
    "maxPolyphony": 3,
    "chordCount": 28,
    "sourceRepo": "OpenScore/StringQuartets",
    "popularityScore": 89,
    "year": "1797",
    "eraOrStyle": "海顿晚期交响化四重奏杰作 · Late Haydn Quartet Masterpiece",
    "detailedIntro": "晚年海顿于 1797 年完成的《Op. 76 六首艾尔德迪四重奏》代表了古典弦乐四重奏的最高峰。其中《d 小调第二首》（Hob. III:76）开篇第一小提琴便敲响两个冷峻肃穆的纯五度下行（A—D、E—A），因而得名《五度四重奏》（Fifths）。在这四个音符统摄下，本谱第一小提琴（1,066 个音符、28 处多音和弦）展开惊心动魄的动机裂变与协奏曲般的高把位华彩。",
    "detailedIntroEn": "Named for the stern, bell-like pair of falling perfect fifths (A–D, E–A) announced by Violin I in bars 1–2, Joseph Haydn’s String Quartet in D Minor, Op. 76 No. 2 (“Fifths”, 1797; OpenScore Violin I, 1,066 notes, 28 chords) is a masterclass in dramatic motivic economy and fiery virtuosity.",
    "practiceTips": [
      "开篇前四个二分音符（两个下行五度）有如古钟轰鸣：用沉稳宽阔的弓速与扎实的指尖重量奏出威严庄重的宿命感。",
      "当全曲各个角落（或高亢或轻俏）重现五度动机时保持高度敏锐，而环绕其周围的十六分音符华彩跑动则要拉得凌厉清晰。",
      "28 处突强和弦与双音折弓须干脆果断，烘托 d 小调紧凑刚健的交响化气魄。"
    ],
    "practiceTipsEn": [
      "Intone the four opening half-note falling fifths like resonant cathedral bells with deep, steady bow contact.",
      "Keep sixteenth-note concertante passagework crisp and agile around every recurring appearance of the fifths motto.",
      "Deliver the 28 double- and triple-stop accents decisively to project the movement’s taut D-minor drama."
    ]
  },
  {
    "id": "vcl-haydn-op76-3-2-emperor",
    "slug": "haydn-string-quartet-op76-3-emperor-2-adagio-violin",
    "instrument": "violin",
    "titleZh": "C 大调弦乐四重奏「皇帝」Op. 76 No. 3：第二乐章 如歌的稍柔板（第一小提琴）",
    "titleEn": "String Quartet in C Major, Op. 76 No. 3 (\"Emperor\"): II. Poco adagio; cantabile (Violin I)",
    "composer": "弗朗茨·约瑟夫·海顿 Joseph Haydn",
    "category": "classical",
    "difficulty": 7,
    "difficultyLabel": "7 级",
    "bpm": 56,
    "tempoMarking": "Poco adagio; cantabile",
    "timeSignature": {
      "numerator": 2,
      "denominator": 2
    },
    "timeSignatureChanges": [
      {
        "beat": 160,
        "numerator": 4,
        "denominator": 4
      },
      {
        "beat": 240,
        "numerator": 2,
        "denominator": 2
      }
    ],
    "keySignature": {
      "tonic": "G",
      "mode": "major",
      "sharps": 1,
      "labelZh": "G 大调 (1♯)",
      "labelEn": "G Major (1♯)"
    },
    "pickupBeats": 2,
    "totalBeats": 418,
    "noteCount": 751,
    "description": "海顿毕生最心爱的庄严圣咏旋律！第一小提琴先以温暖虔诚的长弓完整唱响著名的《皇帝颂歌》G 大调主题，随后在变奏中化作精妙绝伦的十六分音符对位锦缎与高空回归（751 个音符）。",
    "techniqueFocus": [
      "开篇二十小节《皇帝颂歌》圣咏主题虔诚庄重、温暖平和的无痕连弓歌唱",
      "第一变奏中第一小提琴以连续柔美十六分音符花纹环绕第二小提琴主旋律的丝滑控弓",
      "终变奏高高悬浮于 E 弦高把位重唱圣咏时的圣洁泛音般光泽"
    ],
    "accentColor": "#ca8a04",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.0111,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.0444,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.0611,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.0778,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0944,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.1111,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1278,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.1444,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1611,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1778,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.1944,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.2111,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.2278,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2444,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.2611,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.2778,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.2944,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.3111,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.3278,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.3444,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.3611,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3778,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.3944,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.4111,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.4278,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.4444,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.4611,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.4778,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4944,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.5111,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5278,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.5444,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.5611,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5778,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.5944,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6111,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.6278,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.6444,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.6611,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6778,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6944,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.7111,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7278,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7444,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.7593,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.7704,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7833,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.8167,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.8333,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.85,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.8667,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8833,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.9,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.9167,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9333,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.95,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9667,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.9833,
        "d": 0.008,
        "m": 79,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-haydn-op76-3-2-emperor.json",
    "maxPolyphony": 2,
    "chordCount": 2,
    "sourceRepo": "OpenScore/StringQuartets",
    "popularityScore": 95,
    "year": "1797",
    "eraOrStyle": "海顿不朽“皇帝颂歌”主题与变奏 · Iconic \"Emperor\" Hymn Variations",
    "detailedIntro": "1797 年海顿谱写出庄严优美的《上帝保佑弗兰茨皇帝》颂歌（后亦沿用为德国国歌旋律），并随即将其化作《C 大调弦乐四重奏“皇帝”》（Op. 76 No. 3）的核心第二乐章《如歌的稍柔板》。海顿在晚年战火围城时仍每日在琴上弹奏此曲以慰心灵。本谱收录 OpenScore 完整第一小提琴声部（751 个音符）：从首段亲自呈示圣洁主题、第一变奏织就华美十六分音符花边，直至末段升入天穹高音区的庄严再现。",
    "detailedIntroEn": "Built on the noble hymn tune Haydn composed in 1797—and played daily for solace in his final years—the G-major Poco adagio; cantabile of the “Emperor” Quartet, Op. 76 No. 3 (OpenScore Violin I, 751 notes) presents the famous melody first in hushed simplicity, adorns it with shimmering sixteenth-note lace in Variation I, and crowns it high on the E string at the close.",
    "practiceTips": [
      "开篇呈示二十小节圣咏主题时标有“dolce（柔美地）”，用最质朴庄重、毫无炫技浮躁的长弓与温暖揉弦唱出赞美诗般的宁静力量。",
      "第一变奏中主题移交第二小提琴，第一小提琴全程编织连绵不断的十六分音符高音花边：务必收轻音量至清透的弱音（sempre piano），如金色丝线般轻柔缠绕。",
      "第四变奏第一小提琴升上高八度重新引领主题时，在高把位拉出空灵澄澈的光辉音色，迎接屏息般的宁静尾声。"
    ],
    "practiceTipsEn": [
      "Sing the opening twenty-bar hymn statement with simple, reverent dolce warmth and seamless legato bow changes.",
      "In Variation I, spin the continuous sixteenth-note filigree in a delicate, silvery sempre piano that halos Violin II’s melody without covering it.",
      "Float the high-register final variation on the E string with luminous poise into the hushed concluding cadence."
    ]
  },
  {
    "id": "vcl-haydn-op76-4-1-sunrise",
    "slug": "haydn-string-quartet-op76-4-sunrise-1-violin",
    "instrument": "violin",
    "titleZh": "降 B 大调弦乐四重奏「日出」Op. 76 No. 4：第一乐章 精神抖擞的快板（第一小提琴）",
    "titleEn": "String Quartet in B-Flat Major, Op. 76 No. 4 (\"Sunrise\"): I. Allegro con spirito (Violin I)",
    "composer": "弗朗茨·约瑟夫·海顿 Joseph Haydn",
    "category": "classical",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 116,
    "tempoMarking": "Allegro con spirito",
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
    "totalBeats": 749,
    "noteCount": 1106,
    "description": "音乐史上最美的“破晓日出”开场！第一小提琴在静谧和弦地平线上缓缓向上浮升，最终化作万道霞光般的辉煌十六分音符奔流（1,106 个音符、29 处和弦）。",
    "techniqueFocus": [
      "开篇“朝阳破晓”渐次攀升长线条的极细微渐强控弓与舒展呼吸",
      "霞光大放后爆发的高速十六分音符跑动与 29 处爽朗双音、和弦",
      "降 B 大调静谧诗意长句与精神抖擞快板冲刺之间的节奏收放"
    ],
    "accentColor": "#d97706",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.0108,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.0538,
        "d": 0.0161,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.0806,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.0968,
        "d": 0.0161,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.1237,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1398,
        "d": 0.0161,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.172,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.1989,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2151,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.2419,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2581,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.2849,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3065,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3172,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.3253,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.3333,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.3414,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.3495,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.3602,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3683,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3763,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.3844,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.3925,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.4005,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.4113,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4194,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4274,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.4355,
        "d": 0.008,
        "m": 58,
        "h": 1
      },
      {
        "s": 0.4435,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.4516,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.4624,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4704,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.4785,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.4946,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5161,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5484,
        "d": 0.0215,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.5914,
        "d": 0.0108,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.6129,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6237,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.6452,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6559,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.6667,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6774,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6828,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.6935,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7016,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.7097,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.7177,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.7285,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.7366,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.7527,
        "d": 0.0108,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.7849,
        "d": 0.0108,
        "m": 88,
        "h": 1
      },
      {
        "s": 0.8172,
        "d": 0.0108,
        "m": 89,
        "h": 1
      },
      {
        "s": 0.8495,
        "d": 0.0108,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.879,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8871,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8978,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.9059,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.914,
        "d": 0.0108,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.9409,
        "d": 0.008,
        "m": 84,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-haydn-op76-4-1-sunrise.json",
    "maxPolyphony": 3,
    "chordCount": 29,
    "sourceRepo": "OpenScore/StringQuartets",
    "popularityScore": 91,
    "year": "1797",
    "eraOrStyle": "海顿诗意日出意象四重奏杰作 · Poetic Late Haydn Quartet",
    "detailedIntro": "海顿《降 B 大调弦乐四重奏》（Op. 76 No. 4，1797）拥有整个室内乐史中最富诗意的开篇：在其余三件乐器宁静铺展的降 B 大调持续和弦地平线之上，第一小提琴（OpenScore 原谱 1,106 个音符、29 处和弦）从低处轻柔地一寸寸向上破云升腾，三次呼吸层层攀高，终如朝阳跃出天际般引爆光芒万丈的快板激流——《日出》（Sunrise）之名由此永载史册。",
    "detailedIntroEn": "Celebrated for one of chamber music’s most poetic openings, Joseph Haydn’s String Quartet in B-Flat Major, Op. 76 No. 4 (“Sunrise”, 1797; OpenScore Violin I, 1,106 notes, 29 chords) rises slowly over sustained horizon chords like dawn breaking before bursting into brilliant Allegro con spirito sixteenth-note radiance.",
    "practiceTips": [
      "开篇著名的“日出”攀升乐句切忌操之过急：从柔和静谧的弱音起步，顺着音高一阶阶上浮自然推暖弓速与揉弦，营造旭日东升的空间感。",
      "一旦进入全奏辉煌爆发与连续十六分音符跑动段，立刻收紧左手手指起落弹性，奏出阳光洒落般的清脆颗粒。",
      "在展开部与再现部重温“日出”长线条时，精准把控从疾驰快板瞬间沉静下来的呼吸转换。"
    ],
    "practiceTipsEn": [
      "Pace the famous opening “Sunrise” ascent with unhurried poise, blooming gradually in bow speed and vibrato as the line climbs over the horizon.",
      "Ignite crisp, sparkling articulation once the full Allegro con spirito sixteenth-note runs break forth.",
      "Master the instant atmospheric transition whenever torrential passagework yields suddenly back to hushed sunrise cantabile."
    ]
  },
  {
    "id": "vcl-beethoven-op18-4-1",
    "slug": "beethoven-string-quartet-4-op18-4-1-allegro-violin",
    "instrument": "violin",
    "titleZh": "c 小调第四弦乐四重奏 Op. 18 No. 4：第一乐章 不太快的快板（第一小提琴）",
    "titleEn": "String Quartet No. 4 in C Minor, Op. 18 No. 4: I. Allegro ma non tanto (Violin I)",
    "composer": "路德维希·凡·贝多芬 Ludwig van Beethoven",
    "category": "classical",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 120,
    "tempoMarking": "Allegro ma non tanto",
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
    "pickupBeats": 1,
    "totalBeats": 880,
    "noteCount": 1062,
    "description": "青年贝多芬最早引爆“命运 c 小调”烈焰的弦乐名篇！第一小提琴直接在深沉 G 弦上以炽热悲壮的半音攀升破门而出，全程涌动着 32 处凌厉和弦与澎湃激情（1,062 个音符）。",
    "techniqueFocus": [
      "开篇 G 弦低音区一路半音爬升冲向高音突强（sf）峰顶的浓烈弓压与揉弦推进",
      "贝多芬 c 小调特有的密集突强切分与 32 处三四音柱式和弦爆发力",
      "暴风骤雨的 c 小调主部与温暖舒展的降 E 大调歌唱副部之间的鲜明对比"
    ],
    "accentColor": "#991b1b",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0104,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.0208,
        "d": 0.0156,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.0417,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.0625,
        "d": 0.0208,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.0938,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.1094,
        "d": 0.0104,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.125,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.1406,
        "d": 0.0104,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.1615,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.1719,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.1823,
        "d": 0.0104,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.2083,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.2188,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.2292,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.2396,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.2552,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.2708,
        "d": 0.0208,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.3125,
        "d": 0.0208,
        "m": 90,
        "h": 1
      },
      {
        "s": 0.3438,
        "d": 0.008,
        "m": 58,
        "h": 1
      },
      {
        "s": 0.3516,
        "d": 0.008,
        "m": 58,
        "h": 1
      },
      {
        "s": 0.3568,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.362,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.3672,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.375,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3802,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.3854,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.3906,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3984,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4036,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4089,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.4141,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.4219,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.4271,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.4427,
        "d": 0.0104,
        "m": 91,
        "h": 1
      },
      {
        "s": 0.4583,
        "d": 0.008,
        "m": 94,
        "h": 1
      },
      {
        "s": 0.4896,
        "d": 0.0208,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.5313,
        "d": 0.0104,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.5521,
        "d": 0.0104,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.5729,
        "d": 0.0104,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.6146,
        "d": 0.0104,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.6563,
        "d": 0.0104,
        "m": 58,
        "h": 1
      },
      {
        "s": 0.6563,
        "d": 0.0104,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6667,
        "d": 0.0104,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.6771,
        "d": 0.0104,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.6979,
        "d": 0.0104,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.7188,
        "d": 0.0104,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.7396,
        "d": 0.0104,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.7813,
        "d": 0.0104,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.8229,
        "d": 0.0104,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.8229,
        "d": 0.0104,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8333,
        "d": 0.0104,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.8646,
        "d": 0.0104,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.8646,
        "d": 0.0104,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.875,
        "d": 0.0104,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8854,
        "d": 0.0104,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.8854,
        "d": 0.026,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.9167,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.9271,
        "d": 0.0208,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.9583,
        "d": 0.0104,
        "m": 79,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-beethoven-op18-4-1.json",
    "maxPolyphony": 4,
    "chordCount": 32,
    "sourceRepo": "OpenScore/StringQuartets",
    "popularityScore": 90,
    "year": "1800",
    "eraOrStyle": "贝多芬“命运之调 c 小调”戏剧四重奏 · Beethovenian C-Minor Drama",
    "detailedIntro": "c 小调是贝多芬一生书写英雄抗争与命运风暴的专属调性（《悲怆奏鸣曲》《第五交响曲》皆属此调）。在《Op. 18 六首早期四重奏》唯一的这首小调作品《c 小调第四四重奏》（1800）开篇，第一小提琴（OpenScore 原谱 1,062 个音符、32 处双音与三四音和弦）从第一拍起便在幽暗滚烫的 G 弦上压抑盘旋、节节进逼直至爆裂突强，戏剧张力扣人心弦。",
    "detailedIntroEn": "Cast in Beethoven’s signature stormy key of C minor, String Quartet No. 4, Op. 18 No. 4 (1800; OpenScore Violin I, 1,062 notes, 32 multi-stop chords) surges immediately from a brooding G-string climb into explosive sforzando peaks and sweeping dramatic contrasts.",
    "practiceTips": [
      "开篇前十二小节全部在 G 弦及其高把位层层向上逼近：保持厚实深沉的弓毛咬弦力与渐次加密的揉弦，把蓄势待发的火山张力推到顶点。",
      "面对频繁劈落的 32 处多音和弦与弱位突强（sf），利用下半弓果断顿挫，切忌软弱迟疑。",
      "转入关系大调降 E 大调歌唱副部时立刻放柔弓速，展现风暴眼中的温柔明亮。"
    ],
    "practiceTipsEn": [
      "Build relentless intensity across the opening G-string chromatic climb with deep hair contact and intensifying vibrato up to each sforzando peak.",
      "Attack the 32 dramatic multi-stop chords and offbeat sforzandi cleanly in the lower half of the bow.",
      "Broaden and warm the tone affectionately for the lyrical E-flat-major second theme."
    ]
  },
  {
    "id": "vcl-beethoven-op59-3-4-razumovsky",
    "slug": "beethoven-string-quartet-9-op59-3-razumovsky-finale-violin",
    "instrument": "violin",
    "titleZh": "C 大调第九弦乐四重奏「拉祖莫夫斯基第三」Op. 59 No. 3：第四乐章 甚快板（第一小提琴）",
    "titleEn": "String Quartet No. 9 in C Major, Op. 59 No. 3 (\"Razumovsky\"): IV. Allegro molto (Violin I)",
    "composer": "路德维希·凡·贝多芬 Ludwig van Beethoven",
    "category": "classical",
    "difficulty": 10,
    "difficultyLabel": "10 级",
    "bpm": 152,
    "tempoMarking": "Allegro molto",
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
    "totalBeats": 1593,
    "noteCount": 1955,
    "description": "室内乐史上最震撼人心的炫技狂飙终章之一！以电光火石的二二拍八分音符无伴奏赋格风暴席卷全场，第一小提琴一口气狂奔 1,955 个音符与 24 处雷霆和弦直冲凯旋！",
    "techniqueFocus": [
      "极限二二拍（Allegro molto）连续八分音符跑动的紧凑手腕自然跳分弓耐力",
      "赋格追逐从极弱暗流（pp）一路推升至全弓巨响（ff）的宏大动力递增",
      "高把位 C 大调闪电音阶、大跳琶音与 24 处三四音凯旋和弦的精准爆发"
    ],
    "accentColor": "#991b1b",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.0123,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0246,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.041,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.0533,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.0697,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.082,
        "d": 0.008,
        "m": 88,
        "h": 1
      },
      {
        "s": 0.0984,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1107,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.123,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.1393,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.1516,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.168,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.1803,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.1967,
        "d": 0.008,
        "m": 88,
        "h": 1
      },
      {
        "s": 0.209,
        "d": 0.008,
        "m": 91,
        "h": 1
      },
      {
        "s": 0.2213,
        "d": 0.008,
        "m": 89,
        "h": 1
      },
      {
        "s": 0.2377,
        "d": 0.008,
        "m": 88,
        "h": 1
      },
      {
        "s": 0.25,
        "d": 0.008,
        "m": 88,
        "h": 1
      },
      {
        "s": 0.2664,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.2787,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.2951,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.3074,
        "d": 0.008,
        "m": 88,
        "h": 1
      },
      {
        "s": 0.3197,
        "d": 0.008,
        "m": 89,
        "h": 1
      },
      {
        "s": 0.3361,
        "d": 0.008,
        "m": 91,
        "h": 1
      },
      {
        "s": 0.3484,
        "d": 0.008,
        "m": 91,
        "h": 1
      },
      {
        "s": 0.3648,
        "d": 0.008,
        "m": 89,
        "h": 1
      },
      {
        "s": 0.377,
        "d": 0.008,
        "m": 89,
        "h": 1
      },
      {
        "s": 0.3934,
        "d": 0.008,
        "m": 88,
        "h": 1
      },
      {
        "s": 0.4057,
        "d": 0.008,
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
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.4467,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.4631,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.5328,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.5492,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.5615,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.5779,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.5902,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.5984,
        "d": 0.0656,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.6762,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.7049,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.7377,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.75,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7664,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7787,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.791,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.8074,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.8197,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.8361,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.8484,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8648,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.877,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8893,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9057,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.918,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.9344,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.9467,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.9631,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9754,
        "d": 0.0082,
        "m": 74,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-beethoven-op59-3-4-razumovsky.json",
    "maxPolyphony": 4,
    "chordCount": 24,
    "sourceRepo": "OpenScore/StringQuartets",
    "popularityScore": 93,
    "year": "1806",
    "eraOrStyle": "英雄时代极限赋格终曲 · Heroic Virtuoso Fugato Finale",
    "detailedIntro": "作为贝多芬英雄时代三部《拉祖莫夫斯基四重奏》（1806）的总压轴终章，Op. 59 No. 3 第四乐章《甚快板》是令无数职业四重奏血脉偾张的试金石：中提琴率先以耳语般的极弱八分音符引燃赋格导火索，第二小提琴、大提琴与第一小提琴依次卷入漩涡，化作势不可挡的交响洪流！本谱完整收录 OpenScore 第一小提琴声部 1,955 个音符与 24 处多音和弦。",
    "detailedIntroEn": "Crowning Beethoven’s three heroic “Razumovsky” Quartets (1806), the cut-time Allegro molto fugato finale of Op. 59 No. 3 (OpenScore Violin I, 1,955 notes, 24 multi-stop chords) is an electrifying tour de force that hurtles from whispered contrapuntal sparks to an overwhelming C-major apotheosis.",
    "practiceTips": [
      "第一小提琴接棒赋格主题登场时必须处于极轻极紧凑的弱音疾跑（pp），把弓幅压缩在中弓平衡点几厘米内，严防过早耗尽体能与音量。",
      "务必按二二拍（每小节两大拍）把控宏观飞驰脉搏，左手手指贴近指板高速敏捷弹动，保证 C 大调高把位半音粒粒分明。",
      "尾声全奏凯旋的连续三、四音和弦与拉宽长音全力释放右臂重量，奏出交响乐团般的辉煌终结！"
    ],
    "practiceTipsEn": [
      "Enter the fugato subject in a taut, whispered pianissimo using minimal middle-bow motion so room remains for Beethoven’s massive crescendos.",
      "Lock into a driving two-in-a-bar cut-time pulse while keeping left-hand finger lift compact across nearly two thousand rapid notes.",
      "Unleash full symphonic bow weight on the triumphant closing multi-stop C-major chords."
    ]
  },
  {
    "id": "vcl-schubert-d810-death-and-maiden-1",
    "slug": "schubert-death-and-the-maiden-quartet-d810-1-violin",
    "instrument": "violin",
    "titleZh": "d 小调第十四弦乐四重奏「死神与少女」D. 810：第一乐章 快板（第一小提琴）",
    "titleEn": "String Quartet No. 14 in D Minor, D. 810 (\"Death and the Maiden\"): I. Allegro (Violin I)",
    "composer": "弗朗茨·舒伯特 Franz Schubert",
    "category": "classical",
    "difficulty": 10,
    "difficultyLabel": "10 级",
    "bpm": 132,
    "tempoMarking": "Allegro",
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
    "totalBeats": 1364,
    "noteCount": 2047,
    "description": "舒伯特震撼灵魂的室内乐巅峰《死神与少女》首乐章！开篇雷霆劈落般的 d 小调三连音命运号角、温柔凄美的 F 大调少女歌唱与 87 处激烈多音和弦交织成 2,047 个音符的生死史诗。",
    "techniqueFocus": [
      "开篇雷霆突强（ff）长音与凌厉三连音顿挫的爆发力及随后的极弱（pp）窒息对比",
      "87 处双音及三、四音戏剧和弦与持续紧迫三连音织体的耐力与清晰度",
      "优美甘甜的 F 大调抒情副题歌唱与阴冷死神脉搏重临时的音色剧变"
    ],
    "accentColor": "#7f1d1d",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.0307,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.0425,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.0566,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.0684,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.0802,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.0943,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.1061,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1179,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.1321,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.1439,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.158,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.1698,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.1816,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.1958,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.2075,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.2193,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.2335,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.2453,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.2571,
        "d": 0.008,
        "m": 88,
        "h": 1
      },
      {
        "s": 0.2712,
        "d": 0.008,
        "m": 88,
        "h": 1
      },
      {
        "s": 0.283,
        "d": 0.008,
        "m": 91,
        "h": 1
      },
      {
        "s": 0.3113,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.3467,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.3679,
        "d": 0.0165,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.4057,
        "d": 0.0094,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.434,
        "d": 0.0094,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.4528,
        "d": 0.0094,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.4811,
        "d": 0.0094,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5094,
        "d": 0.0094,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.5377,
        "d": 0.0094,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.5566,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.5684,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.5825,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.5943,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.6061,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6203,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6321,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.6439,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.658,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.6698,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.684,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.6958,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.7075,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.7217,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7335,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7429,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.7571,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.783,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7948,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8231,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8349,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.8632,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.875,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.8868,
        "d": 0.008,
        "m": 88,
        "h": 1
      },
      {
        "s": 0.9009,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9127,
        "d": 0.008,
        "m": 73,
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
        "m": 88,
        "h": 1
      },
      {
        "s": 0.9788,
        "d": 0.008,
        "m": 68,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-schubert-d810-death-and-maiden-1.json",
    "maxPolyphony": 4,
    "chordCount": 87,
    "sourceRepo": "OpenScore/StringQuartets",
    "popularityScore": 95,
    "year": "1824",
    "eraOrStyle": "浪漫主义悲剧室内乐巅峰巨著 · Monumental Romantic Quartet",
    "detailedIntro": "1824 年重病缠身的舒伯特在绝望与抗争中写下了震古烁今的《d 小调第十四弦乐四重奏“死神与少女”》（D. 810）。第一乐章《快板》（OpenScore 第一小提琴声部完整 2,047 个音符、87 处双音与三四音和弦）从第一秒齐奏炸裂的 d 小调强音与三连音战栗起便扼住听者呼吸；贯穿全章的三连音宿命阴影与温婉如歌的 F 大调抒情旋律生死博弈，尾声在凄冷幽微的弱音颤栗中黯然熄灭。",
    "detailedIntroEn": "Forged in 1824 amid Franz Schubert’s existential crisis, String Quartet No. 14 in D Minor, D. 810 (“Death and the Maiden”) opens with one of chamber music’s most gripping movements. Spanning 2,047 notes and 87 dramatic multi-stop chords, this complete Violin I part pits shattering D-minor triplet fate motifs against aching F-major Viennese lyricism.",
    "practiceTips": [
      "开篇第一个强音与紧随其后的短促三连音如死神叩门般斩钉截铁，而几小节后骤降为极弱（pp）和声呼吸时则要瞬间凝固空气。",
      "三连音节奏细胞贯穿全篇：务必清晰拉满三连音每一个音头，严防在高速激动时滑成模糊的附点十六分音符。",
      "F 大调柔美副部主题出现时放柔手腕流淌出舒伯特艺术歌曲般的甜美忧伤，尾声渐慢转入幽暗弱音收束时稳住弓毛直至最后一丝微光熄灭。"
    ],
    "practiceTipsEn": [
      "Strike the opening fortissimo attack and clipped triplets with fateful authority before dropping abruptly into icy pianissimo suspense.",
      "Keep every recurring triplet motif rhythmically distinct rather than letting fast excitement blur them into dotted sixteenths.",
      "Sing the F-major second theme with Lieder-like Viennese sweetness, and hold taut bow control through the haunting, hushed coda."
    ]
  },
  {
    "id": "vcl-borodin-quartet2-notturno",
    "slug": "borodin-string-quartet-2-notturno-andante-violin",
    "instrument": "violin",
    "titleZh": "D 大调第二弦乐四重奏：第三乐章 夜曲（行板·第一小提琴）",
    "titleEn": "String Quartet No. 2 in D Major: III. Notturno: Andante (Violin I)",
    "composer": "亚历山大·鲍罗丁 Alexander Borodin",
    "category": "classical",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 60,
    "tempoMarking": "Notturno: Andante",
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
    "pickupBeats": 0,
    "totalBeats": 471,
    "noteCount": 497,
    "description": "十九世纪最浪漫醉人的爱情夜曲！鲍罗丁献给妻子二十周年纪念的不朽名章：第一小提琴接过大提琴主题直冲 E 弦高空炽热绽放，并与大提琴展开如梦似幻的卡农追逐（497 个音符）。",
    "techniqueFocus": [
      "A 大调 3/4 拍《夜曲》主题在 E 弦极高把位（第 5 至第 8 把位）丰润炽热的歌唱揉弦",
      "切分伴奏脉搏向主旋律接棒以及高潮卡农二重唱的绵长气息统筹",
      "尾声极高把位飘逸长音化作星光渐隐（ppp）的羽毛控弓"
    ],
    "accentColor": "#7c3aed",
    "previewNotes": [
      {
        "s": 0.0208,
        "d": 0.026,
        "m": 58,
        "h": 1
      },
      {
        "s": 0.0469,
        "d": 0.008,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.0521,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.0625,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.0677,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.0781,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.0833,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0938,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.099,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.1094,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1146,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.1198,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.1458,
        "d": 0.0208,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.1667,
        "d": 0.0156,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.1849,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.1875,
        "d": 0.0104,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.2292,
        "d": 0.0156,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.2448,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.25,
        "d": 0.0104,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2708,
        "d": 0.0208,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2917,
        "d": 0.0208,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.3073,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.3099,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.3333,
        "d": 0.0208,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.3542,
        "d": 0.0156,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.3724,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.375,
        "d": 0.0104,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.4167,
        "d": 0.0156,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.4323,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.4375,
        "d": 0.0104,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.4583,
        "d": 0.0208,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.4792,
        "d": 0.0156,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.4974,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.5,
        "d": 0.0104,
        "m": 58,
        "h": 1
      },
      {
        "s": 0.5469,
        "d": 0.008,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.5521,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.5625,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.5677,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.5781,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.5833,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.5938,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.599,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.6042,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6146,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.6198,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.6458,
        "d": 0.0208,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.6667,
        "d": 0.0156,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.6849,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.6875,
        "d": 0.0104,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.7292,
        "d": 0.0156,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7448,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7474,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7708,
        "d": 0.0208,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7917,
        "d": 0.0156,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8099,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8125,
        "d": 0.0104,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8542,
        "d": 0.0156,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8698,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.875,
        "d": 0.0208,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.8958,
        "d": 0.0417,
        "m": 76,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-borodin-quartet2-notturno.json",
    "maxPolyphony": 2,
    "chordCount": 3,
    "sourceRepo": "OpenScore/StringQuartets",
    "popularityScore": 95,
    "year": "1881",
    "eraOrStyle": "俄罗斯浪漫派室内乐至美情歌 · Iconic Russian Romantic Nocturne",
    "detailedIntro": "俄国“强力集团”作曲家兼化学家亚历山大·鲍罗丁于 1881 年夏天将《D 大调第二弦乐四重奏》献给爱妻叶卡捷琳娜，追忆二十年前海德堡初恋岁月。其第三乐章 A 大调《夜曲》（Notturno，OpenScore 第一小提琴声部完整 497 个音符）享誉全球：在大提琴深情唱响首遍情歌后，第一小提琴先在热情旋转的中段层层推进，继而在高潮处将夜曲主题推上 E 弦极高音区与大提琴展开动人心魄的卡农重唱，美得令人屏息。",
    "detailedIntroEn": "Dedicated by Alexander Borodin to his wife Ekaterina in remembrance of their courtship twenty years earlier, the A-major Notturno from String Quartet No. 2 (1881; OpenScore Violin I, 497 notes) is one of Romanticism’s supreme love songs—soaring onto the high E string in an ecstatic canon duet before dissolving into starry pianissimo.",
    "practiceTips": [
      "开篇大提琴独唱主题时，第一小提琴轻柔的切分伴奏须如夏夜微风般静谧平稳，用柔和中弓轻轻托底。",
      "当第一小提琴在 E 弦高把位亲自接过《夜曲》主旋律并与大提琴形成卡农对唱时，彻底打开右臂弓幅与宽暖揉弦，在高把位奏出璀璨饱满而绝不尖刺的金色音流。",
      "尾声旋律一步步飘上极高音区消散（ppp），把触弦点轻移向指板侧，让余音如夜空星辰般静静隐没。"
    ],
    "practiceTipsEn": [
      "Cushion the opening syncopated accompaniment figures in a hushed, breathing piano beneath the cello’s first statement.",
      "Open up full bow speed and rich, singing vibrato when Violin I claims the famous Notturno melody high on the E string in canon.",
      "Float the ethereal high-position coda near the fingerboard so the closing A-major tones vanish into moonlit ppp stillness."
    ]
  },
  {
    "id": "vcl-tchaikovsky-quartet1-andante-cantabile",
    "slug": "tchaikovsky-string-quartet-1-op11-andante-cantabile-violin",
    "instrument": "violin",
    "titleZh": "D 大调第一弦乐四重奏 Op. 11：第二乐章 如歌的行板（第一小提琴）",
    "titleEn": "String Quartet No. 1 in D Major, Op. 11: II. Andante cantabile (Violin I)",
    "composer": "彼得·伊里奇·柴可夫斯基 Pyotr Ilyich Tchaikovsky",
    "category": "classical",
    "difficulty": 6,
    "difficultyLabel": "6 级",
    "bpm": 56,
    "tempoMarking": "Andante cantabile",
    "timeSignature": {
      "numerator": 2,
      "denominator": 4
    },
    "timeSignatureChanges": [
      {
        "beat": 4,
        "numerator": 3,
        "denominator": 4
      },
      {
        "beat": 7,
        "numerator": 2,
        "denominator": 4
      },
      {
        "beat": 21,
        "numerator": 3,
        "denominator": 4
      },
      {
        "beat": 24,
        "numerator": 2,
        "denominator": 4
      },
      {
        "beat": 72,
        "numerator": 3,
        "denominator": 4
      },
      {
        "beat": 75,
        "numerator": 2,
        "denominator": 4
      },
      {
        "beat": 89,
        "numerator": 3,
        "denominator": 4
      },
      {
        "beat": 92,
        "numerator": 2,
        "denominator": 4
      },
      {
        "beat": 202,
        "numerator": 3,
        "denominator": 4
      },
      {
        "beat": 205,
        "numerator": 2,
        "denominator": 4
      },
      {
        "beat": 219,
        "numerator": 3,
        "denominator": 4
      },
      {
        "beat": 222,
        "numerator": 2,
        "denominator": 4
      },
      {
        "beat": 236,
        "numerator": 3,
        "denominator": 4
      },
      {
        "beat": 239,
        "numerator": 2,
        "denominator": 4
      }
    ],
    "keySignature": {
      "tonic": "Bb",
      "mode": "major",
      "sharps": -2,
      "labelZh": "降 B 大调 (2♭)",
      "labelEn": "B♭ Major (2♭)"
    },
    "pickupBeats": 0,
    "totalBeats": 375,
    "noteCount": 444,
    "description": "曾让大文豪列夫·托尔斯泰在音乐会现场感动落泪的传世旋律！降 B 大调二四拍与三四拍自然交替的俄罗斯民歌主题（第一小提琴 444 个音符），温润质朴、沁人心脾。",
    "techniqueFocus": [
      "2/4 拍与 3/4 拍自由交替民歌韵律的自然呼吸与绵密歌唱连弓",
      "弱音器质感般（Con sordino 意境）柔和内敛的降 B 大调温暖核心音色",
      "第二主题优美悠长的跨拍叹息旋律与高潮强音绽放的层次过渡"
    ],
    "accentColor": "#be123c",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.0167,
        "m": 58,
        "h": 1
      },
      {
        "s": 0.0167,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.0222,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.0278,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.0333,
        "d": 0.0333,
        "m": 58,
        "h": 1
      },
      {
        "s": 0.1111,
        "d": 0.0222,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.1333,
        "d": 0.0167,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.15,
        "d": 0.008,
        "m": 58,
        "h": 1
      },
      {
        "s": 0.1556,
        "d": 0.0222,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.1778,
        "d": 0.0222,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.2,
        "d": 0.0444,
        "m": 58,
        "h": 1
      },
      {
        "s": 0.2667,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.2741,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.2815,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.2889,
        "d": 0.0222,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.3111,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.3185,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.3259,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.3333,
        "d": 0.0222,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3556,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.363,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.3704,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3778,
        "d": 0.0444,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.4222,
        "d": 0.0222,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4444,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.4519,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.4593,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.4667,
        "d": 0.0222,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4889,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4963,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.5111,
        "d": 0.0222,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.5333,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5407,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.5481,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.5556,
        "d": 0.0444,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.6222,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.6296,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.637,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.6444,
        "d": 0.0444,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.6889,
        "d": 0.0444,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.7333,
        "d": 0.0222,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.7556,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.7611,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.7667,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.7722,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.7778,
        "d": 0.0222,
        "m": 89,
        "h": 1
      },
      {
        "s": 0.8,
        "d": 0.0222,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.8222,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.8278,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.8333,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.8389,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.8444,
        "d": 0.0222,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8889,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8944,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.9,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9056,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.9111,
        "d": 0.0222,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9778,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.9833,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.9889,
        "d": 0.008,
        "m": 64,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-tchaikovsky-quartet1-andante-cantabile.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "OpenScore/StringQuartets",
    "popularityScore": 96,
    "year": "1871",
    "eraOrStyle": "曾令托尔斯泰潸然泪下的俄罗斯抒情名曲 · Beloved Slavic Cantabile",
    "detailedIntro": "1876 年莫斯科音乐学院为列夫·托尔斯泰举办专场音乐会时，柴可夫斯基《D 大调第一弦乐四重奏》（Op. 11，1871）的第二乐章《如歌的行板》令坐在柴可夫斯基身旁的托尔斯泰当场掩面落泪；柴可夫斯基感叹这是他作曲生涯最自豪的时刻。主题源自他在卡缅卡听木匠哼唱的乌克兰/俄罗斯民歌，2/4 与 3/4 拍自由流转（OpenScore 第一小提琴完整 444 个音符），散发着大地般深沉温柔的诗意。",
    "detailedIntroEn": "Famously moving Leo Tolstoy to tears as he sat beside Tchaikovsky in 1876, the B-flat-major Andante cantabile of String Quartet No. 1, Op. 11 (1871; OpenScore Violin I, 444 notes) sets a tender folk melody in gently shifting 2/4 and 3/4 meters alongside a soaring secondary theme over walking pizzicato.",
    "practiceTips": [
      "开篇民歌主题在 2/4 拍与 3/4 拍之间频繁自然切换：顺着民谣吟唱的语感一气呵成连贯运弓，切忌因拍号变化生硬顿挫。",
      "用靠近指板侧天鹅绒般温润柔和的弓毛触感与均匀暖揉弦，还原原谱加弱音器（Con sordino）般的内省静谧意境。",
      "在大提琴拨弦行走低音衬托下唱响高雅的第二主题时，把横跨数小节的延留叹息拉得悠远深情。"
    ],
    "practiceTipsEn": [
      "Let the opening folk melody flow seamlessly across its organic 2/4 and 3/4 meter changes like natural spoken song.",
      "Draw a warm, veiled tone slightly toward the fingerboard to evoke the intimate con sordino glow of Tchaikovsky’s score.",
      "Arch the nostalgic secondary theme across long, singing breaths before building to its heartfelt central climax."
    ]
  },
  {
    "id": "vcl-brahms-quartet1-op51-1-romanze",
    "slug": "brahms-string-quartet-1-op51-1-romanze-violin",
    "instrument": "violin",
    "titleZh": "c 小调第一弦乐四重奏 Op. 51 No. 1：第二乐章 浪漫曲（稍柔板·第一小提琴）",
    "titleEn": "String Quartet No. 1 in C Minor, Op. 51 No. 1: II. Romanze: Poco adagio (Violin I)",
    "composer": "约翰内斯·勃拉姆斯 Johannes Brahms",
    "category": "classical",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 48,
    "tempoMarking": "Romanze: Poco adagio",
    "timeSignature": {
      "numerator": 3,
      "denominator": 4
    },
    "keySignature": {
      "tonic": "Ab",
      "mode": "major",
      "sharps": -4,
      "labelZh": "降 A 大调 (4♭)",
      "labelEn": "A♭ Major (4♭)"
    },
    "pickupBeats": 0,
    "totalBeats": 287,
    "noteCount": 499,
    "description": "勃拉姆斯烧毁二十余首草稿后方才定稿的四重奏瑰宝：醇厚温暖的四降号降 A 大调 3/4 拍《浪漫曲》（第一小提琴 499 个音符），在深情歌唱与轻盈三连音细语间流淌出秋日黄昏般的暖光。",
    "techniqueFocus": [
      "四降号降 A 大调醇厚暗金音色的扎实按弦与纯律半音控制",
      "勃拉姆斯式“附点叹息与跨拍连线”的深沉弓速推力",
      "中段（轻柔断续三连音与高音攀升）的脆弱透明音质转换"
    ],
    "accentColor": "#9f1239",
    "previewNotes": [
      {
        "s": 0.0088,
        "d": 0.0088,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.0175,
        "d": 0.0154,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.0395,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0526,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.0592,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0724,
        "d": 0.0132,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.0921,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.0987,
        "d": 0.0132,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.1184,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.1316,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.1447,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.1513,
        "d": 0.0132,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.1711,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.1908,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.1974,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.2105,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.2237,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.2303,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.2434,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.2566,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.2697,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.2763,
        "d": 0.008,
        "m": 92,
        "h": 1
      },
      {
        "s": 0.2895,
        "d": 0.0088,
        "m": 92,
        "h": 1
      },
      {
        "s": 0.307,
        "d": 0.0175,
        "m": 92,
        "h": 1
      },
      {
        "s": 0.3246,
        "d": 0.0088,
        "m": 89,
        "h": 1
      },
      {
        "s": 0.3509,
        "d": 0.0088,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.3684,
        "d": 0.0088,
        "m": 92,
        "h": 1
      },
      {
        "s": 0.3772,
        "d": 0.0088,
        "m": 91,
        "h": 1
      },
      {
        "s": 0.4035,
        "d": 0.0088,
        "m": 89,
        "h": 1
      },
      {
        "s": 0.4298,
        "d": 0.0088,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.4561,
        "d": 0.0088,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.4649,
        "d": 0.0175,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.4912,
        "d": 0.0088,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.5066,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.5132,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.5263,
        "d": 0.0526,
        "m": 91,
        "h": 1
      },
      {
        "s": 0.5855,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.5921,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6053,
        "d": 0.0263,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.6382,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.6513,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6579,
        "d": 0.0263,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.6908,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.7039,
        "d": 0.008,
        "m": 87,
        "h": 1
      },
      {
        "s": 0.7105,
        "d": 0.0263,
        "m": 91,
        "h": 1
      },
      {
        "s": 0.7719,
        "d": 0.0088,
        "m": 91,
        "h": 1
      },
      {
        "s": 0.7895,
        "d": 0.0088,
        "m": 91,
        "h": 1
      },
      {
        "s": 0.7982,
        "d": 0.0088,
        "m": 88,
        "h": 1
      },
      {
        "s": 0.8158,
        "d": 0.0088,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.8333,
        "d": 0.0088,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.8509,
        "d": 0.0088,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8596,
        "d": 0.0088,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.8772,
        "d": 0.0088,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8947,
        "d": 0.0088,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.9035,
        "d": 0.0088,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.9211,
        "d": 0.0088,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.9386,
        "d": 0.0088,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.9474,
        "d": 0.0088,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.9649,
        "d": 0.0088,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.9825,
        "d": 0.0088,
        "m": 56,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-brahms-quartet1-op51-1-romanze.json",
    "maxPolyphony": 2,
    "chordCount": 4,
    "sourceRepo": "OpenScore/StringQuartets",
    "popularityScore": 88,
    "year": "1873",
    "eraOrStyle": "勃拉姆斯深邃内省浪漫曲 · Brahmsian Late-Romantic Romanze",
    "detailedIntro": "敬畏贝多芬盛名的勃拉姆斯直到四十岁（1873 年）才烧毁此前二十多部习作，正式发表《Op. 51 两首弦乐四重奏》。《c 小调第一首》在首乐章狂风巨浪之后，于第二乐章步入醇美静谧的四降号降 A 大调《浪漫曲：稍柔板》（OpenScore 第一小提琴声部 499 个音符）：庄重温润的附点圣咏主题与中段如落叶轻颤般的三连音细语交织出勃拉姆斯独有的深邃温柔。",
    "detailedIntroEn": "After destroying some twenty earlier quartet attempts, Johannes Brahms finally published his String Quartet No. 1 in C Minor, Op. 51 No. 1 in 1873. Its serene four-flat A-flat-major Romanze: Poco adagio (OpenScore Violin I, 499 notes) glows with autumnal warmth, pairing tender dotted chorale arches with delicate triplet murmurings.",
    "practiceTips": [
      "降 A 大调（降 B、降 E、降 A、降 D）赋予小提琴内敛醇厚的暗金色共鸣，左手手指需沉稳按实指板，配合深沉均匀的慢弓与饱满揉弦。",
      "开篇附点节奏切勿拉出尖锐棱角，在连弓包裹下做温柔呼吸，宛如低声倾诉。",
      "中段转入断续轻巧的三连音对话时，迅速减轻弓重改用指腕轻触，营造脆弱动人的室内乐私语感。"
    ],
    "practiceTipsEn": [
      "Sink warm fingertip weight into the four-flat A-flat-major fingerboard landmarks to draw Brahms’s rich, autumnal golden timbre.",
      "Soften the edges of the opening dotted figures inside cushioned slurs so phrases breathe with intimate tenderness.",
      "Lighten bow contact delicately for the central broken-triplet episode before returning to full-throated cantabile warmth."
    ]
  },
  {
    "id": "vcl-debussy-quartet-op10-1",
    "slug": "debussy-string-quartet-g-minor-op10-1-violin",
    "instrument": "violin",
    "titleZh": "g 小调弦乐四重奏 Op. 10：第一乐章 活跃而果断地（第一小提琴）",
    "titleEn": "String Quartet in G Minor, Op. 10: I. Animé et très décidé (Violin I)",
    "composer": "克劳德·德彪西 Claude Debussy",
    "category": "classical",
    "difficulty": 9,
    "difficultyLabel": "9 级",
    "bpm": 126,
    "tempoMarking": "Animé et très décidé",
    "timeSignature": {
      "numerator": 4,
      "denominator": 4
    },
    "timeSignatureChanges": [
      {
        "beat": 728,
        "numerator": 6,
        "denominator": 4
      }
    ],
    "keySignature": {
      "tonic": "G",
      "mode": "minor",
      "sharps": -2,
      "labelZh": "g 小调 (2♭)",
      "labelEn": "G Minor (2♭)"
    },
    "pickupBeats": 0,
    "totalBeats": 795,
    "noteCount": 1349,
    "description": "推开二十世纪印象派音乐大门的划时代杰作！弗里几亚调式色彩循环主题、114 处斑斓双音与三音和弦及波光粼粼的三连音织体（第一小提琴 1,349 个音符）美轮美奂。",
    "techniqueFocus": [
      "开篇弗里几亚调式（降 A 特征音）循环主题“活跃而果断”的结实弓速与三连音弹性",
      "114 处印象派平行色彩双音、三音和弦与高空飘逸旋律的光影层次切换",
      "全音阶与教会调式频繁流转中的敏锐色彩音准与丝滑弓速渐变"
    ],
    "accentColor": "#4f46e5",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.0149,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.0297,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.0396,
        "d": 0.0099,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.0693,
        "d": 0.0099,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.0842,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1287,
        "d": 0.0149,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.1551,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.1733,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.2079,
        "d": 0.0149,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.2475,
        "d": 0.0149,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.297,
        "d": 0.008,
        "m": 88,
        "h": 1
      },
      {
        "s": 0.3416,
        "d": 0.0099,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.3812,
        "d": 0.0099,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4208,
        "d": 0.0099,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4389,
        "d": 0.008,
        "m": 58,
        "h": 1
      },
      {
        "s": 0.4455,
        "d": 0.008,
        "m": 58,
        "h": 1
      },
      {
        "s": 0.4521,
        "d": 0.008,
        "m": 58,
        "h": 1
      },
      {
        "s": 0.4587,
        "d": 0.008,
        "m": 58,
        "h": 1
      },
      {
        "s": 0.4653,
        "d": 0.008,
        "m": 58,
        "h": 1
      },
      {
        "s": 0.4719,
        "d": 0.008,
        "m": 58,
        "h": 1
      },
      {
        "s": 0.4901,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.5149,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5396,
        "d": 0.0099,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.5743,
        "d": 0.0149,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.6139,
        "d": 0.0149,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.6485,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.6733,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.698,
        "d": 0.0099,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7228,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.7327,
        "d": 0.0198,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7624,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.7723,
        "d": 0.0248,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.802,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8119,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.8292,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.835,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8416,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8482,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8548,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8614,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.868,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8746,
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
        "s": 0.8878,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8944,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.901,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.9076,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.9142,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9208,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9274,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.934,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9406,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9472,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9538,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9604,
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
        "s": 0.9736,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.9802,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.9868,
        "d": 0.008,
        "m": 73,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-debussy-quartet-op10-1.json",
    "maxPolyphony": 3,
    "chordCount": 114,
    "sourceRepo": "OpenScore/StringQuartets",
    "popularityScore": 92,
    "year": "1893",
    "eraOrStyle": "法国印象派室内乐开山经典 · Impressionist String Quartet Landmark",
    "detailedIntro": "1893 年巴黎首演的德彪西《g 小调弦乐四重奏》（Op. 10，也是他一生唯一的弦乐四重奏）彻底打破了德奥传统和声清规，开启了印象主义音响光影的新纪元。首乐章《活跃而果断地》（OpenScore 第一小提琴完整 1,349 个音符、保留多达 114 处真实双音与三音和弦）以充满古风棱角的 g 弗里几亚调式核心动机统摄全篇，在激越奔涌的波浪、梦幻浮动的双音色彩与迷离全音阶之间变幻莫测。",
    "detailedIntroEn": "Premiered in Paris in 1893, Claude Debussy’s String Quartet in G Minor, Op. 10 ushered in musical Impressionism. Spanning 1,349 notes and 114 shimmering double- and triple-stop chords, this complete OpenScore Violin I part transforms its cyclic Phrygian-mode motto across surging triplet waves and iridescent whole-tone colors.",
    "practiceTips": [
      "开篇第一小节果断昂扬的循环主题中，特别突出降 A（弗里几亚小二级）落向主音 G 的异域调式色彩，三连音装饰果敢利落。",
      "德彪西的强弱与速度流转极其灵动：从近琴码灿烂强奏（ff）瞬间化入指板侧薄雾般的轻柔双音（pp），全靠触弦点与弓速的敏捷滑移。",
      "面对多达 114 处平行双音与全音阶走句，摆脱传统大小调惯性手型，用耳朵紧盯印象派和声的纯净泛音融合。"
    ],
    "practiceTipsEn": [
      "Project the cyclic opening theme with decisive bow energy, spotlighting its characteristic Phrygian A-flat inflection and crisp triplet snap.",
      "Glide the sounding point fluidly between bridge-side brilliance and fingerboard-side mist to realize Debussy’s mercurial dynamic light and shadow.",
      "Adjust left-hand spacing attentively through whole-tone and modal double-stop passages (114 multi-stops) rather than relying on routine diatonic habits."
    ]
  },
  {
    "id": "vcl-dvorak-american-quartet-op96-1",
    "slug": "dvorak-american-string-quartet-op96-1-violin",
    "instrument": "violin",
    "titleZh": "F 大调第十二弦乐四重奏「美国」Op. 96：第一乐章 不太快的快板（第一小提琴）",
    "titleEn": "String Quartet No. 12 in F Major, Op. 96 (\"American\"): I. Allegro ma non troppo (Violin I)",
    "composer": "安东宁·德沃夏克 Antonín Dvořák",
    "category": "classical",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 116,
    "tempoMarking": "Allegro ma non troppo",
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
    "totalBeats": 711,
    "noteCount": 1183,
    "description": "德沃夏克在北美旷野仅用十五天一气呵成的阳光杰作！充满生机的 F 大调五声音阶主题、黑人灵歌切分律动与 95 处饱满双音、三音和弦（第一小提琴 1,183 个音符）令人心旷神怡。",
    "techniqueFocus": [
      "F 大调五声音阶主题爽朗昂扬的附点切分与高把位甜美歌唱副题",
      "95 处饱满双音与三音和弦在波西米亚-美洲舞曲律动中的热烈共鸣",
      "十六分音符震音涟漪伴奏与主奏高歌之间的敏捷角色切换"
    ],
    "accentColor": "#d97706",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.0108,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.0323,
        "d": 0.0108,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.0591,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.0753,
        "d": 0.0108,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.0968,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.1075,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.129,
        "d": 0.0161,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.1505,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.172,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.1828,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.1935,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2151,
        "d": 0.0081,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.2285,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.2473,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.2661,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.2823,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.3011,
        "d": 0.0161,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.3333,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.3441,
        "d": 0.0161,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.3763,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.3871,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.4032,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.4194,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.4516,
        "d": 0.0108,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4731,
        "d": 0.043,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.5591,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.5645,
        "d": 0.0108,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.578,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.5806,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5968,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.6022,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.6075,
        "d": 0.0108,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.621,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.6237,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6398,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.6425,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6505,
        "d": 0.0108,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.6613,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6667,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6828,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.6855,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6935,
        "d": 0.0108,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.7043,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7097,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.7151,
        "d": 0.0108,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7285,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7419,
        "d": 0.0215,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7634,
        "d": 0.0108,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8065,
        "d": 0.0108,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.8172,
        "d": 0.0108,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8495,
        "d": 0.0108,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.8602,
        "d": 0.0215,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9032,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.9194,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.9247,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9409,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.9462,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9624,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.9677,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9839,
        "d": 0.008,
        "m": 67,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vcl-dvorak-american-quartet-op96-1.json",
    "maxPolyphony": 3,
    "chordCount": 95,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 94,
    "year": "1893",
    "eraOrStyle": "浪漫派民族风室内乐传世杰作 · Iconic Romantic Quartet",
    "detailedIntro": "1893 年夏天，旅居美国的德沃夏克来到爱荷华州捷克移民小镇斯皮尔维尔度假，在广袤草原、鸟鸣与故土乡音的感召下，仅用短短十五天便写就室内乐史上最受喜爱的作品之一——《F 大调第十二弦乐四重奏“美国”》（Op. 96）。首乐章（Mutopia 第一小提琴完整 1,183 个音符、95 处双音与三音和弦）在中提琴率先奏响阳光明媚的五声音阶号角后，由第一小提琴接棒冲向开阔晴空，又在 A 大调第二主题中流淌出温情脉脉的乡愁。",
    "detailedIntroEn": "Written in just fifteen joyful summer days in Spillville, Iowa, in 1893, Antonín Dvořák’s String Quartet No. 12 in F Major, Op. 96 (“American”) radiates open-prairie pentatonic sunshine and nostalgic lyricism. This complete Mutopia Violin I part (1,183 notes, 95 double- and triple-stop chords) brims with infectious syncopation and warm Slavic-American song.",
    "practiceTips": [
      "开篇第一小提琴轻柔的十六分音符涟漪震音为中提琴五声音阶主题铺垫晨光，待自己接过主旋律冲上高音时立刻释放明亮开阔的整弓共鸣！",
      "温柔深情的 A 大调五声音阶副部主题登场时，用绵长甜美的连弓与略带乡愁温度的揉弦唱出悠远意境，自由伸缩而绝不失脉搏。",
      "95 处双音与三音和弦在切分重音上果断擦响，展现德沃夏克血脉中奔放的民间舞蹈生命力。"
    ],
    "practiceTipsEn": [
      "Shimmer lightly on the opening sixteenth-note accompaniment ripples before launching Violin I’s statement of the pentatonic F-major theme with open-air brilliance.",
      "Sing the nostalgic A-major second theme with warm, vocal bow speed and affectionate vibrato.",
      "Snap the 95 syncopated double- and triple-stop chords with earthy rhythmic vitality."
    ]
  }
];
