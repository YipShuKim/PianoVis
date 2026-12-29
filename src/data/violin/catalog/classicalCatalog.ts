import type { ViolinSongCatalogEntry } from '../../../types/violin';

/**
 * Authentic public-domain Classical Solo Violin & Violin I catalog (129 complete works).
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
    "description": "巴赫 1720 年《第一无伴奏小提琴奏鸣曲》BWV 1001 第一乐章，g 小调，520 个音符，含双音与三、四音和弦。",
    "techniqueFocus": [
      "三四音和弦滚奏",
      "慢拍花奏切分",
      "g 小调低把位音准"
    ],
    "accentColor": "#b45309",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-bach-bwv1001-1-adagio.json",
    "maxPolyphony": 4,
    "chordCount": 56,
    "sourceRepo": "salu133445/bach-violin-dataset",
    "popularityScore": 93,
    "year": "1720",
    "eraOrStyle": "巴洛克无伴奏奏鸣曲 · Baroque Solo Sonata",
    "detailedIntro": "《g 小调第一无伴奏小提琴奏鸣曲》BWV 1001 完成于 1720 年科滕时期，采用教堂奏鸣曲四乐章结构。第一乐章《柔板》为 4/4 拍，以 g 小调多音和弦起笔，在低音弦和声支点上展开三十二分音符装饰旋律，全曲包含多处真实双音与三、四音和弦。",
    "practiceTips": [
      "演奏四音和弦时采用两弦加两弦的分段折弓，触弦点偏近指板一侧，避免生硬压弦。",
      "把三十二分音符装饰连线先还原为八分音符拍点骨架，确保每次和声转换落在节拍上。",
      "结合空弦 G 与 D 核对降 E、降 B 与升 F 的音高关系，稳定小调属和弦音准。"
    ],
    "names": {
      "officialZh": "g 小调第一无伴奏小提琴奏鸣曲 BWV 1001：第一乐章 柔板",
      "officialEn": "Sonata No. 1 in G Minor, BWV 1001: I. Adagio",
      "original": "Sonata I in g-Moll, BWV 1001: I. Adagio",
      "originalLang": "German"
    }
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
    "description": "巴赫 BWV 1001 第二乐章《赋格》，g 小调 2/2 拍，1,619 个音符，包含密集的三、四声部对位和弦。",
    "techniqueFocus": [
      "赋格主题声部突出",
      "多音和弦留指延续",
      "跨弦分解琶音"
    ],
    "accentColor": "#b45309",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-bach-bwv1001-2-fuga.json",
    "maxPolyphony": 4,
    "chordCount": 295,
    "sourceRepo": "salu133445/bach-violin-dataset",
    "popularityScore": 95,
    "year": "1720",
    "eraOrStyle": "巴洛克无伴奏赋格 · Baroque Solo Fugue",
    "detailedIntro": "《g 小调第一无伴奏小提琴奏鸣曲》第二乐章《赋格》为 2/2 拍，主题由同音反复的八分音符构成，从中声部率先进入后在上下声部依次应答。巴赫后来曾将此乐章改编为管风琴与琉特琴版本。本谱共 1,619 个音符，包含大量双音及三、四音和弦，要求在连续和弦折奏中保持主题线条清晰。",
    "practiceTips": [
      "先单独抽练每次赋格主题进入的声部线条，熟悉走向后再加入其余和弦音。",
      "和弦折弓时将弓速和重量留给主题所在的琴弦，非主题弦触响后及时松指。",
      "中段长串跨弦分解琶音保持右手腕柔顺转动，借空弦余音衔接换把。"
    ],
    "names": {
      "officialZh": "g 小调第一无伴奏小提琴奏鸣曲 BWV 1001：第二乐章 赋格",
      "officialEn": "Sonata No. 1 in G Minor, BWV 1001: II. Fuga (Allegro)",
      "original": "Sonata I in g-Moll, BWV 1001: II. Fuga (Allegro)",
      "originalLang": "German"
    }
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
    "description": "巴赫 BWV 1001 第三乐章《西西里舞曲》，转入降 B 大调，12/8 拍，508 个音符，以双音与三音和弦织成两声部对话。",
    "techniqueFocus": [
      "12/8 拍附点律动",
      "三六度双音音准",
      "高低声部音色区分"
    ],
    "accentColor": "#d97706",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-bach-bwv1001-3-siciliana.json",
    "maxPolyphony": 4,
    "chordCount": 108,
    "sourceRepo": "salu133445/bach-violin-dataset",
    "popularityScore": 88,
    "year": "1720",
    "eraOrStyle": "巴洛克田园复调慢乐章 · Baroque Pastoral Polyphony",
    "detailedIntro": "继 g 小调赋格之后，BWV 1001 第三乐章《西西里舞曲》转入关系大调降 B 大调，采用 12/8 拍田园舞曲节奏。全谱共 508 个音符，上声部的歌唱旋律与下声部持续行走的低音通过双音和三音和弦并行推进，形成室内乐二重唱般的复调效果。",
    "practiceTips": [
      "把握 12/8 拍每小节四个附点四分音符的摇摆感，附点后的十六分音符轻巧带过。",
      "双音段落保持左手手指立直，不碰擦相邻琴弦，使上声部连贯、下声部轻盈托底。",
      "注意降 B 大调第一把位低 1 指（降 B、降 E）的位置，防止音高偏高。"
    ],
    "names": {
      "officialZh": "g 小调第一无伴奏小提琴奏鸣曲 BWV 1001：第三乐章 西西里舞曲",
      "officialEn": "Sonata No. 1 in G Minor, BWV 1001: III. Siciliana",
      "original": "Sonata I in g-Moll, BWV 1001: III. Siciliana",
      "originalLang": "German"
    }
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
    "description": "巴赫 BWV 1001 第四乐章《急板》，g 小调 3/8 拍，811 个音符，由连贯的十六分音符单线条与回声对比组成。",
    "techniqueFocus": [
      "高速连分弓交替",
      "隔弦隐伏低音",
      "长段快跑左手放松"
    ],
    "accentColor": "#b45309",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-bach-bwv1001-4-presto.json",
    "maxPolyphony": 4,
    "chordCount": 4,
    "sourceRepo": "salu133445/bach-violin-dataset",
    "popularityScore": 93,
    "year": "1720",
    "eraOrStyle": "巴洛克无伴奏终曲 · Baroque Moto Perpetuo Finale",
    "detailedIntro": "BWV 1001 第四乐章《急板》为二部曲式无穷动，全曲 811 个音符主要以连续十六分音符推进。巴赫借助高低音区的频繁跳进以及连二、连三与分弓交错的不对称弓法，在单声部线条中呈现出隐伏的和声层次与巴洛克式强弱回声对比。",
    "practiceTips": [
      "用中弓偏上半弓的紧凑弓段练习，依靠小臂与手腕自然摆动驱动，避免弓幅过大拖慢速度。",
      "按原谱区分两音一连、三音一连与分弓的弓法差异，清晰体现跨拍重音位置。",
      "在重复乐句上做好强奏（f）与回声弱奏（p）的力度对比，分出段落层次。"
    ],
    "names": {
      "officialZh": "g 小调第一无伴奏小提琴奏鸣曲 BWV 1001：第四乐章 急板",
      "officialEn": "Sonata No. 1 in G Minor, BWV 1001: IV. Presto",
      "original": "Sonata I in g-Moll, BWV 1001: IV. Presto",
      "originalLang": "German"
    }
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
    "description": "巴赫 1720 年《b 小调第一无伴奏组曲》BWV 1002 第一乐章，4/4 拍，536 个音符，采用法国序曲式附点织体。",
    "techniqueFocus": [
      "法国风附点运弓",
      "和弦接附点旋律",
      "切分节奏稳定性"
    ],
    "accentColor": "#92400e",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-bach-bwv1002-1-allemanda.json",
    "maxPolyphony": 4,
    "chordCount": 41,
    "sourceRepo": "salu133445/bach-violin-dataset",
    "popularityScore": 87,
    "year": "1720",
    "eraOrStyle": "巴洛克无伴奏舞曲组曲 · Baroque Solo Partita",
    "detailedIntro": "《b 小调第一无伴奏小提琴组曲》BWV 1002 采用四首舞曲各配一首变奏（Double）的结构。第一乐章《阿勒曼德舞曲》为 4/4 拍，共 536 个音符，融合了法国序曲常见的附点节奏与德国复调和声，穿插多处双音与三音和弦。",
    "practiceTips": [
      "附点后的短促三十二分音符拉得利落紧凑，在附点音符尾端略微松弓呼吸。",
      "校准 b 小调中升 A 导音与主音 B 的紧凑小二度关系，第 1 至第 3 把位换把保持干净。",
      "多音和弦折弓后立即稳住弓速，让顶音自然接续后面的附点旋律。"
    ],
    "names": {
      "officialZh": "b 小调第一无伴奏小提琴组曲 BWV 1002：第一乐章 阿勒曼德舞曲",
      "officialEn": "Partita No. 1 in B Minor, BWV 1002: I. Allemanda",
      "original": "Partita I in h-Moll, BWV 1002: I. Allemanda",
      "originalLang": "German"
    }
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
    "description": "巴赫 BWV 1002 第三乐章《库朗特舞曲》，b 小调 3/4 拍，476 个音符，以连续八分音符与跨弦大跳为特点。",
    "techniqueFocus": [
      "隔弦大跳肘部切换",
      "轻快分弓颗粒",
      "隐伏声部线条分离"
    ],
    "accentColor": "#92400e",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-bach-bwv1002-3-corrente.json",
    "maxPolyphony": 3,
    "chordCount": 1,
    "sourceRepo": "salu133445/bach-violin-dataset",
    "popularityScore": 86,
    "year": "1720",
    "eraOrStyle": "巴洛克意大利库朗特舞曲 · Italian Baroque Corrente",
    "detailedIntro": "BWV 1002 第三乐章《库朗特舞曲》采用意大利式 3/4 拍快步舞曲体裁，共 476 个音符。全曲几乎由均匀流畅的八分音符组成，旋律在 G 弦低音与 E 弦高音之间频繁大跳，依靠留指和跨弦交替听出高低两个隐伏声部。",
    "practiceTips": [
      "跨弦大跳音程中尽量保留低音手指，直到高音奏响后再松开，避免出现断音。",
      "在中弓偏弓根有弹性的区域拉轻巧分弓，提前调整右肘到目标琴弦平面。",
      "按每小节一大拍组织四小节或八小节乐句，保持舞曲平稳向前的律动。"
    ],
    "names": {
      "officialZh": "b 小调第一无伴奏小提琴组曲 BWV 1002：第三乐章 库朗特舞曲",
      "officialEn": "Partita No. 1 in B Minor, BWV 1002: III. Corrente",
      "original": "Partita I in h-Moll, BWV 1002: III. Corrente",
      "originalLang": "German"
    }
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
    "description": "巴赫 BWV 1002 第五乐章《萨拉班德舞曲》，b 小调 3/4 拍，268 个音符，几乎每拍由双音或三、四音和弦构成。",
    "techniqueFocus": [
      "第二拍重音控制",
      "连续双音无痕换指",
      "慢速四弦共鸣平衡"
    ],
    "accentColor": "#92400e",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-bach-bwv1002-5-sarabande.json",
    "maxPolyphony": 4,
    "chordCount": 66,
    "sourceRepo": "salu133445/bach-violin-dataset",
    "popularityScore": 90,
    "year": "1720",
    "eraOrStyle": "巴洛克复调萨拉班德 · Baroque Polyphonic Sarabande",
    "detailedIntro": "《萨拉班德舞曲》是 BWV 1002 中和声密度最高的慢乐章，全谱共 268 个音符，短小精悍的二部曲式内密集排布了多处双音、三音与四音和弦。乐曲遵循 3/4 拍第二拍略带停顿重音的萨拉班德律动，要求纯律双音与平稳贴弦运弓。",
    "practiceTips": [
      "突出 3/4 拍第二拍的附点和弦重心，用稍宽的弓速打开共鸣，第三拍轻收引向下一小节。",
      "连续双音换指前先找出共同保留指或同弦导指，不要所有手指同时离开指板。",
      "折奏三音和弦时不要猛压中间弦，让弓毛平贴两弦自然过渡。"
    ],
    "names": {
      "officialZh": "b 小调第一无伴奏小提琴组曲 BWV 1002：第五乐章 萨拉班德舞曲",
      "officialEn": "Partita No. 1 in B Minor, BWV 1002: V. Sarabande",
      "original": "Partita I in h-Moll, BWV 1002: V. Sarabande",
      "originalLang": "German"
    }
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
    "description": "巴赫 BWV 1002 第七乐章《勃列舞曲风格》，b 小调 2/2 拍，533 个音符，以弱起节奏与多音和弦穿插推进。",
    "techniqueFocus": [
      "弱起上弓衔接和弦",
      "双音手型提前预备",
      "二声部模仿对话"
    ],
    "accentColor": "#92400e",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-bach-bwv1002-7-borea.json",
    "maxPolyphony": 4,
    "chordCount": 97,
    "sourceRepo": "salu133445/bach-violin-dataset",
    "popularityScore": 89,
    "year": "1720",
    "eraOrStyle": "巴洛克二拍子双音舞曲 · Baroque Polyphonic Bourrée",
    "detailedIntro": "《勃列舞曲风格》（Tempo di Borea）是 BWV 1002 的第四首基础舞曲，为 2/2 拍，共 533 个音符。乐曲以四分音符弱起驱动，在八分音符对位跑动中穿插多处双音与三音和弦，兼具民间勃列舞曲的爽朗步态与二声部复调结构。",
    "practiceTips": [
      "按 2/2 拍每小节两大拍感受律动，弱起上弓轻盈起奏，把重量自然落到强拍和弦上。",
      "快速双音处提前同时按好两个手指再换弓，避免先后落指产生杂音。",
      "在反复段落中对比干脆的短分弓与连贯的次中声部连线，保持节拍稳定。"
    ],
    "names": {
      "officialZh": "b 小调第一无伴奏小提琴组曲 BWV 1002：第七乐章 勃列舞曲风格",
      "officialEn": "Partita No. 1 in B Minor, BWV 1002: VII. Tempo di Borea",
      "original": "Partita I in h-Moll, BWV 1002: VII. Tempo di Borea",
      "originalLang": "German"
    }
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
    "description": "巴赫 1720 年《a 小调第二无伴奏奏鸣曲》BWV 1003 第一乐章《庄板》，4/4 拍，543 个音符，含密集装饰音与和弦。",
    "techniqueFocus": [
      "慢速长弓与和弦滚奏",
      "密集花奏均匀分拍",
      "减七和弦音准控制"
    ],
    "accentColor": "#7c2d12",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-bach-bwv1003-1-grave.json",
    "maxPolyphony": 4,
    "chordCount": 53,
    "sourceRepo": "salu133445/bach-violin-dataset",
    "popularityScore": 90,
    "year": "1720",
    "eraOrStyle": "巴洛克无伴奏奏鸣曲 · Baroque Solo Sonata",
    "detailedIntro": "《a 小调第二无伴奏小提琴奏鸣曲》BWV 1003 第一乐章《庄板》为 4/4 拍，全谱 543 个音符。乐章在多处双音、三音与四音和弦的支撑下展开三十二分与六十四分音符的装饰旋律，末尾停在属和弦半终止上，直接引出第二乐章赋格。",
    "practiceTips": [
      "以八分音符为单位建立稳定的内心八拍，让细碎装饰走句在慢拍中从容展开。",
      "滚奏和弦时善用空弦 A、D、G 的自然泛音，右手过弦角度圆润，保持低音延续。",
      "高把位半音下行乐句采用适度克制的揉弦，保持巴洛克宣叙调的清晰发音。"
    ],
    "names": {
      "officialZh": "a 小调第二无伴奏小提琴奏鸣曲 BWV 1003：第一乐章 庄板",
      "officialEn": "Sonata No. 2 in A Minor, BWV 1003: I. Grave",
      "original": "Sonata II in a-Moll, BWV 1003: I. Grave",
      "originalLang": "German"
    }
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
    "description": "巴赫 BWV 1003 第二乐章《赋格》，a 小调 2/4 拍，2,364 个音符，包含大量双音与三、四音和弦以及倒影对位。",
    "techniqueFocus": [
      "密集和弦左手放松",
      "原型与倒影主题区分",
      "快速腕指弹性配合"
    ],
    "accentColor": "#7c2d12",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-bach-bwv1003-2-fuga.json",
    "maxPolyphony": 4,
    "chordCount": 463,
    "sourceRepo": "salu133445/bach-violin-dataset",
    "popularityScore": 93,
    "year": "1720",
    "eraOrStyle": "巴洛克无伴奏赋格 · Baroque Solo Fugue",
    "detailedIntro": "《a 小调第二无伴奏奏鸣曲》第二乐章《赋格》为 2/4 拍，全谱长达 2,364 个音符，和弦密度极高。主题以紧凑跳跃的八分音符开篇，中后段出现原型主题与倒影主题同时进入的对位段落，对左手独立按弦与右手折弓清晰度要求很高。",
    "practiceTips": [
      "不要死捏琴颈，每拉完一组三音或四音和弦就及时放松非保留指，防止左臂过早疲劳。",
      "赋格主题开头的两个跳跃八分音符拉得轻巧清晰，使其在和弦织体中易于辨认。",
      "慢练中后段高把位倒影主题对位段落，先固定双音纯五度与三度把位框架。"
    ],
    "names": {
      "officialZh": "a 小调第二无伴奏小提琴奏鸣曲 BWV 1003：第二乐章 赋格",
      "officialEn": "Sonata No. 2 in A Minor, BWV 1003: II. Fuga",
      "original": "Sonata II in a-Moll, BWV 1003: II. Fuga",
      "originalLang": "German"
    }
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
    "description": "巴赫 BWV 1003 第三乐章《行板》，转入 C 大调，3/4 拍，423 个音符，上声部连贯歌唱、下声部持续八分音符伴奏。",
    "techniqueFocus": [
      "双声部同弓控弓",
      "旋律留指与伴奏轻触",
      "C 大调三六度双音"
    ],
    "accentColor": "#9a3412",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-bach-bwv1003-3-andante.json",
    "maxPolyphony": 4,
    "chordCount": 120,
    "sourceRepo": "salu133445/bach-violin-dataset",
    "popularityScore": 94,
    "year": "1720",
    "eraOrStyle": "巴洛克自伴奏咏叹调 · Self-Accompanied Baroque Aria",
    "detailedIntro": "《a 小调第二无伴奏奏鸣曲》第三乐章《行板》转入明朗的 C 大调，3/4 拍，共 423 个音符。乐章采用典型的自伴奏双声部写法：下声部持续弹出均匀的八分音符低音脉搏，上声部在其上保持长线条连贯旋律，考验左手留指与右手双弦平衡。",
    "practiceTips": [
      "先单独练习高弦主旋律记住呼吸弧线，加入低弦伴奏时保持高弦弓毛不断触。",
      "右手腕做极小幅度的柔顺摆动，始终贴住旋律弦，仅以轻触带响低音伴奏音。",
      "负责高音旋律的左手手指稳稳留指直至下一旋律音接替，不随低音拍点提前抬起。"
    ],
    "names": {
      "officialZh": "a 小调第二无伴奏小提琴奏鸣曲 BWV 1003：第三乐章 行板",
      "officialEn": "Sonata No. 2 in A Minor, BWV 1003: III. Andante",
      "original": "Sonata II in a-Moll, BWV 1003: III. Andante",
      "originalLang": "German"
    }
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
    "description": "巴赫 BWV 1003 第四乐章《快板》，a 小调 2/2 拍，1,021 个音符，结合十六分音符跑动与突发三十二分音符花奏。",
    "techniqueFocus": [
      "十六与三十二分切换",
      "强弱回声触弦点挪移",
      "跨弦分解和弦换把"
    ],
    "accentColor": "#7c2d12",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-bach-bwv1003-4-allegro.json",
    "maxPolyphony": 2,
    "chordCount": 1,
    "sourceRepo": "salu133445/bach-violin-dataset",
    "popularityScore": 91,
    "year": "1720",
    "eraOrStyle": "巴洛克炫技回声终曲 · Baroque Virtuoso Finale",
    "detailedIntro": "BWV 1003 第四乐章《快板》为 2/2 拍，共 1,021 个音符。乐章并未采用单一时值的无穷动，而是在十六分音符骨架中穿插成串的三十二分音符装饰音。巴赫在谱中多次写出重复的回声小节，通过近琴码与近指板触弦点的切换做出明暗对比。",
    "practiceTips": [
      "用节拍器锁住十六分音符底拍，严格拉开十六分与三十二分音符二比一的速度比例。",
      "拉回声弱句时除减小弓幅外，将触弦点向指板侧微移，做出清晰的音量与音色落差。",
      "大跨度分解七和弦段落提前固定左手把位框架，指尖弹性起落保持颗粒感。"
    ],
    "names": {
      "officialZh": "a 小调第二无伴奏小提琴奏鸣曲 BWV 1003：第四乐章 快板",
      "officialEn": "Sonata No. 2 in A Minor, BWV 1003: IV. Allegro",
      "original": "Sonata II in a-Moll, BWV 1003: IV. Allegro",
      "originalLang": "German"
    }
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
    "description": "巴赫 1720 年《d 小调第二无伴奏组曲》BWV 1004 第一乐章《阿勒曼德》，4/4 拍，545 个音符，以单线条复合旋律为主。",
    "techniqueFocus": [
      "弱起长乐句连贯运弓",
      "多元节奏型平滑转换",
      "d 小调空弦共鸣音准"
    ],
    "accentColor": "#991b1b",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-bach-bwv1004-1-allemanda.json",
    "maxPolyphony": 4,
    "chordCount": 2,
    "sourceRepo": "salu133445/bach-violin-dataset",
    "popularityScore": 92,
    "year": "1720",
    "eraOrStyle": "巴洛克无伴奏组曲 · Baroque Solo Partita",
    "detailedIntro": "《d 小调第二无伴奏小提琴组曲》BWV 1004 由四首传统舞曲和终章《恰空》组成。第一乐章《阿勒曼德舞曲》为 4/4 拍，共 545 个音符，较少堆砌柱式和弦，主要以流畅的十六分音符、附点与三连音复合旋律展开，句中已暗含四度下行的低音走向。",
    "practiceTips": [
      "按两至四小节组织长呼吸线条，换弦与换弓边缘保持圆润，避免逐拍切碎重音。",
      "从十六分音符过渡到三连音或三十二分装饰音时，保持四分音符大拍稳定。",
      "借助 d 小调 D、A、G 空弦的自然共鸣，仔细校准降 B 与升 C 的音准。"
    ],
    "names": {
      "officialZh": "d 小调第二无伴奏小提琴组曲 BWV 1004：第一乐章 阿勒曼德舞曲",
      "officialEn": "Partita No. 2 in D Minor, BWV 1004: I. Allemanda",
      "original": "Partita II in d-Moll, BWV 1004: I. Allemanda",
      "originalLang": "German"
    }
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
    "description": "巴赫 BWV 1004 第二乐章《库朗特舞曲》，d 小调 3/4 拍，429 个音符，交替运用附点节奏与连弓三连音。",
    "techniqueFocus": [
      "三连音与附点弓段平衡",
      "跨弦分解和弦低音",
      "高速换把时值均匀"
    ],
    "accentColor": "#991b1b",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-bach-bwv1004-2-corrente.json",
    "maxPolyphony": 3,
    "chordCount": 5,
    "sourceRepo": "salu133445/bach-violin-dataset",
    "popularityScore": 89,
    "year": "1720",
    "eraOrStyle": "巴洛克意大利库朗特舞曲 · Baroque Corrente",
    "detailedIntro": "BWV 1004 第二乐章《库朗特舞曲》为 3/4 拍，共 429 个音符，以连续三连音连弓与鲜明附点节奏交替推进。谱面中的连弓与分弓混编容易造成弓段失衡，是训练右手弓段回收与节奏弹性的典型曲目。",
    "practiceTips": [
      "遇到三音连弓接单音分弓时，利用单音分弓加快弓速回收弓段，防止卡在弓尖。",
      "附点节奏拉得干脆清楚，与流畅的三连音跑动形成明确对比。",
      "在模进上行乐段中突出每小节第一拍的低音和声走向，带出推进感。"
    ],
    "names": {
      "officialZh": "d 小调第二无伴奏小提琴组曲 BWV 1004：第二乐章 库朗特舞曲",
      "officialEn": "Partita No. 2 in D Minor, BWV 1004: II. Corrente",
      "original": "Partita II in d-Moll, BWV 1004: II. Corrente",
      "originalLang": "German"
    }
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
    "description": "巴赫 BWV 1004 第三乐章《萨拉班德舞曲》，d 小调 3/4 拍，307 个音符，结合三四音和弦与三十二分音符装饰旋律。",
    "techniqueFocus": [
      "前两拍和弦重心转移",
      "装饰走句连贯歌唱",
      "小调减七和弦音准"
    ],
    "accentColor": "#991b1b",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-bach-bwv1004-3-sarabanda.json",
    "maxPolyphony": 4,
    "chordCount": 37,
    "sourceRepo": "salu133445/bach-violin-dataset",
    "popularityScore": 93,
    "year": "1720",
    "eraOrStyle": "巴洛克悲剧性慢舞曲 · Tragic Baroque Sarabande",
    "detailedIntro": "BWV 1004 第三乐章《萨拉班德舞曲》为 3/4 拍，共 307 个音符。开篇几小节的 d 小调和弦与第二拍附点重音在和声轮廓上与终章《恰空》主题相呼应，全曲在厚重和弦与十六分、三十二分音符单声部走句之间交替展开。",
    "practiceTips": [
      "开篇和弦折弓后让顶音饱满延续，自然向第二拍附点重心倾斜，不要短促切断。",
      "后半段繁密的十六分与三十二分音符走句拉得柔和连贯，减少机械按指声。",
      "结尾句从高音区回到主音 D 时，逐渐减小弓压与揉弦幅度，平稳收束。"
    ],
    "names": {
      "officialZh": "d 小调第二无伴奏小提琴组曲 BWV 1004：第三乐章 萨拉班德舞曲",
      "officialEn": "Partita No. 2 in D Minor, BWV 1004: III. Sarabanda",
      "original": "Partita II in d-Moll, BWV 1004: III. Sarabanda",
      "originalLang": "German"
    }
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
    "description": "巴赫 BWV 1004 第四乐章《吉格舞曲》，d 小调 12/8 拍，908 个音符，由密集的十六分音符音阶与折返琶音组成。",
    "techniqueFocus": [
      "12/8 拍高速音阶换把",
      "混合弓法节拍支点",
      "跨弦交替模进敏捷度"
    ],
    "accentColor": "#991b1b",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-bach-bwv1004-4-giga.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "salu133445/bach-violin-dataset",
    "popularityScore": 91,
    "year": "1720",
    "eraOrStyle": "巴洛克炫技吉格舞曲 · Virtuoso Baroque Gigue",
    "detailedIntro": "BWV 1004 第四乐章《吉格舞曲》位于《恰空》之前，为 12/8 拍，共 908 个音符。不同于一般以八分音符为主的吉格舞曲，本乐章大量采用高速十六分音符音阶与折返分解琶音，横跨 G 弦至 E 弦高把位，节奏紧凑连贯。",
    "practiceTips": [
      "抓住 12/8 拍每小节四个附点四分音符大拍点，指尖轻巧起落保持高速颗粒感。",
      "上下行音阶换把时拇指随手掌同步滑动，不要按完最后一个音才仓促跳把。",
      "利用模进乐句做出巴洛克式阶梯渐强与回声渐弱，避免音量全程单一。"
    ],
    "names": {
      "officialZh": "d 小调第二无伴奏小提琴组曲 BWV 1004：第四乐章 吉格舞曲",
      "officialEn": "Partita No. 2 in D Minor, BWV 1004: IV. Giga",
      "original": "Partita II in d-Moll, BWV 1004: IV. Giga",
      "originalLang": "German"
    }
  },
  {
    "id": "vcl-bach-bwv1004-5-chaconne",
    "slug": "bach-partita-2-bwv1004-chaconne-violin",
    "instrument": "violin",
    "titleZh": "d 小调恰空（第二无伴奏小提琴组曲 BWV 1004）",
    "titleEn": "Chaconne in D Minor (Partita No. 2, BWV 1004: V. Ciaccona)",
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
    "description": "巴赫 1720 年《d 小调恰空》（BWV 1004 第五乐章），3/4 拍，3,100 个音符，在四小节固定低音上展开多段变奏。",
    "techniqueFocus": [
      "三四音和弦滚奏",
      "跨弦分解琶音",
      "声部线条分离"
    ],
    "accentColor": "#7f1d1d",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-bach-bwv1004-5-chaconne.json",
    "maxPolyphony": 4,
    "chordCount": 458,
    "sourceRepo": "salu133445/bach-violin-dataset",
    "popularityScore": 100,
    "year": "1720",
    "eraOrStyle": "巴洛克无伴奏小提琴巅峰巨著 · Monumental Solo Violin Chaconne",
    "detailedIntro": "《恰空》（Ciaccona）是巴赫《d 小调第二无伴奏小提琴组曲》BWV 1004 的第五乐章，完成于 1720 年。全曲建立在 3/4 拍萨拉班德式的四小节固定低音和声框架之上，依次经历 d 小调第一部、D 大调中段与 d 小调再现部，涵盖柱式和弦、快速音阶、四弦跨弦分解琶音与双音对位等多种织体。本谱共 3,100 个音符，完整保留原谱双音与三、四音和弦。",
    "practiceTips": [
      "统筹三个大段落的基础速度比例，进入三十二分音符变奏时避免失控抢拍。",
      "密集三、四音和弦处突出萨拉班德第二拍的和声倾向，折弓圆润贴弦，避免硬砸。",
      "中段长篇跨弦分解琶音变奏中左手整组保留和弦指型，右手腕画椭圆弧线节省体力。"
    ],
    "names": {
      "officialZh": "d 小调恰空（第二无伴奏小提琴组曲 BWV 1004）",
      "officialEn": "Chaconne in D Minor (Partita No. 2, BWV 1004: V. Ciaccona)",
      "original": "Partita II in d-Moll, BWV 1004: V. Ciaccona",
      "originalLang": "German"
    }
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
    "description": "巴赫 1720 年《C 大调第三无伴奏奏鸣曲》BWV 1005 第一乐章《柔板》，3/4 拍，556 个音符，贯穿附点节奏型。",
    "techniqueFocus": [
      "附点动机音质统一",
      "挂留和弦纯律微调",
      "三声部慢弓连贯度"
    ],
    "accentColor": "#a16207",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-bach-bwv1005-1-adagio.json",
    "maxPolyphony": 4,
    "chordCount": 134,
    "sourceRepo": "salu133445/bach-violin-dataset",
    "popularityScore": 91,
    "year": "1720",
    "eraOrStyle": "巴洛克点描复调柔板 · Baroque Polyphonic Adagio",
    "detailedIntro": "《C 大调第三无伴奏小提琴奏鸣曲》BWV 1005 第一乐章《柔板》为 3/4 拍，共 556 个音符。全曲从头至尾建立在“附点八分音符接十六分音符”这一节奏型之上，由单音起步逐层叠出二、三、四声部的不协和挂留与解决和弦。",
    "practiceTips": [
      "不要把连续附点拉成生硬断奏，折弓后托住余音，听清挂留音向解决音的过渡。",
      "关注密集七和弦与二度音程的纯律共鸣，左手手指高立，避免误碰邻弦。",
      "从开篇较弱的单音起奏，随声部逐层增厚规划平滑渐强。"
    ],
    "names": {
      "officialZh": "C 大调第三无伴奏小提琴奏鸣曲 BWV 1005：第一乐章 柔板",
      "officialEn": "Sonata No. 3 in C Major, BWV 1005: I. Adagio",
      "original": "Sonata III in C-Dur, BWV 1005: I. Adagio",
      "originalLang": "German"
    }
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
    "bpm": 136,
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
    "description": "巴赫 BWV 1005 第二乐章《赋格》，C 大调 2/2 拍，3,042 个音符，基于路德圣咏主题构筑正反双向赋格。",
    "techniqueFocus": [
      "圣咏主题长线条呼吸",
      "多音和弦主次聚焦",
      "倒影赋格耐力分配"
    ],
    "accentColor": "#a16207",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-bach-bwv1005-2-fuga.json",
    "maxPolyphony": 4,
    "chordCount": 580,
    "sourceRepo": "salu133445/bach-violin-dataset",
    "popularityScore": 95,
    "year": "1720",
    "eraOrStyle": "巴洛克无伴奏圣咏大赋格 · Grand Choral Solo Fugue",
    "detailedIntro": "BWV 1005 第二乐章《赋格》是巴赫六首无伴奏作品中篇幅最长的一首赋格，全长 3,042 个音符，和弦密集。主题取材自路德圣咏《来吧，上帝圣灵》（Komm, Heiliger Geist），包含完整呈示、密接和应、跨弦间插段以及后半部整段主题倒影（Al rovescio）展开。",
    "practiceTips": [
      "按 2/2 拍每小节两大拍组织步幅，不要数成拖沓的四拍子，维持流动感。",
      "圣咏主题无论落在 E 弦还是 G 弦都用饱满弓速突出，其余伴随声部轻点即止。",
      "分段慢练呈示部、跨弦间插段、倒影部与再现部，单音间插段注意放松左手拇指。"
    ],
    "names": {
      "officialZh": "C 大调第三无伴奏小提琴奏鸣曲 BWV 1005：第二乐章 赋格",
      "officialEn": "Sonata No. 3 in C Major, BWV 1005: II. Fuga (Alla breve)",
      "original": "Sonata III in C-Dur, BWV 1005: II. Fuga (Alla breve)",
      "originalLang": "German"
    }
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
    "description": "巴赫 BWV 1005 第三乐章《广板》，转入 F 大调，4/4 拍，414 个音符，以双音衬托清晰的歌唱线条。",
    "techniqueFocus": [
      "F 大调无痕换弓",
      "双音低音留指支撑",
      "弱奏核心音质保持"
    ],
    "accentColor": "#ca8a04",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-bach-bwv1005-3-largo.json",
    "maxPolyphony": 4,
    "chordCount": 56,
    "sourceRepo": "salu133445/bach-violin-dataset",
    "popularityScore": 90,
    "year": "1720",
    "eraOrStyle": "巴洛克静谧抒情广板 · Serene Baroque Largo",
    "detailedIntro": "继 C 大调大赋格之后，BWV 1005 第三乐章《广板》转入下属调 F 大调，为 4/4 拍，共 414 个音符。乐曲以轻柔的双音与级进装饰旋律推进，结尾停留在 a 小调属和弦半终止上，自然衔接到第四乐章甚快板。",
    "practiceTips": [
      "选用略靠近指板的松弛弓毛与平缓弓速，保持透明清晰的室内乐音色。",
      "按稳双音低音支点指，让高声部十六分音符装饰走句轻盈流畅地展开。",
      "结尾半终止和弦让余音自然衰减，为终乐章快板留出短暂停顿。"
    ],
    "names": {
      "officialZh": "C 大调第三无伴奏小提琴奏鸣曲 BWV 1005：第三乐章 广板",
      "officialEn": "Sonata No. 3 in C Major, BWV 1005: III. Largo",
      "original": "Sonata III in C-Dur, BWV 1005: III. Largo",
      "originalLang": "German"
    }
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
    "description": "巴赫 BWV 1005 第四乐章《甚快板》，C 大调 3/4 拍，1,196 个音符，由快速音阶与跨弦分解琶音构成。",
    "techniqueFocus": [
      "连弓短分弓利落切换",
      "C 大调跨四弦琶音",
      "不对称连弓跨拍重音"
    ],
    "accentColor": "#a16207",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-bach-bwv1005-4-allegro-assai.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "salu133445/bach-violin-dataset",
    "popularityScore": 91,
    "year": "1720",
    "eraOrStyle": "巴洛克辉煌终曲 · Brilliant Baroque Finale",
    "detailedIntro": "BWV 1005 第四乐章《甚快板》为 C 大调 3/4 拍二部曲式终曲，全谱 1,196 个音符。乐章由连续不断的十六分音符构成，在级进音阶与跨四弦分解琶音之间频繁切换，充分利用无升降号调性的空弦泛音共鸣。",
    "practiceTips": [
      "在弓子重心稍偏上的灵巧区间演奏，弓毛弹性贴弦，保持快速分弓颗粒清晰。",
      "提前规划连二、连三、连四音弓法的上下弓转换，理清强拍与跨拍重音。",
      "慢练校准高把位 C 大调半音（B—C、E—F），防止快跑时指距偏宽。"
    ],
    "names": {
      "officialZh": "C 大调第三无伴奏小提琴奏鸣曲 BWV 1005：第四乐章 甚快板",
      "officialEn": "Sonata No. 3 in C Major, BWV 1005: IV. Allegro assai",
      "original": "Sonata III in C-Dur, BWV 1005: IV. Allegro assai",
      "originalLang": "German"
    }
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
    "description": "巴赫 1720 年《E 大调第三无伴奏组曲》BWV 1006 第一乐章《前奏曲》，3/4 拍，1,635 个十六分音符，以空弦跨弦交替见长。",
    "techniqueFocus": [
      "E 弦空弦跨弦交替",
      "十六分音符回声对比",
      "转调模进高把位音准"
    ],
    "accentColor": "#eab308",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-bach-bwv1006-1-preludio.json",
    "maxPolyphony": 4,
    "chordCount": 3,
    "sourceRepo": "salu133445/bach-violin-dataset",
    "popularityScore": 99,
    "year": "1720",
    "eraOrStyle": "巴洛克无伴奏辉煌前奏曲 · Brilliant Baroque Preludio",
    "detailedIntro": "《E 大调第三无伴奏小提琴组曲》BWV 1006 第一乐章《前奏曲》完成于 1720 年，巴赫后来将其改编为第 29 号康塔塔序曲。全曲 138 小节、1,635 个音符几乎全由不间断的十六分音符组成，核心特色是利用空弦 E 与 A、D 弦按音快速交替（Bariolage），形成持续高音泛音与流动低音的层次。",
    "practiceTips": [
      "演奏 E—A—D 三弦交替段落时固定大臂高度，仅靠手腕小幅画圆过弦，左手高指勿碰空弦 E。",
      "在重复模进小节做出明亮强奏（f）与轻柔回声（p）的阶梯对比，避免平铺直叙。",
      "全曲没有休止符，练习时沉肩放松左拇指，合理分配右臂体力。"
    ],
    "names": {
      "officialZh": "E 大调第三无伴奏小提琴组曲 BWV 1006：第一乐章 前奏曲",
      "officialEn": "Partita No. 3 in E Major, BWV 1006: I. Preludio",
      "original": "Partita III in E-Dur, BWV 1006: I. Preludio",
      "originalLang": "German"
    }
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
    "description": "巴赫 BWV 1006 第二乐章《卢尔舞曲》，E 大调 6/4 拍，288 个音符，采用舒缓的附点切分双音织体。",
    "techniqueFocus": [
      "6/4 拍附点摇曳律动",
      "四升号双音纯律音准",
      "连弓内轻柔脉动"
    ],
    "accentColor": "#ca8a04",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-bach-bwv1006-2-loure.json",
    "maxPolyphony": 3,
    "chordCount": 73,
    "sourceRepo": "salu133445/bach-violin-dataset",
    "popularityScore": 89,
    "year": "1720",
    "eraOrStyle": "巴洛克法国宫廷慢吉格 · French Baroque Loure",
    "detailedIntro": "《卢尔舞曲》（Loure）源自法国 6/4 拍慢速风笛舞曲体裁，常被称为“慢速吉格”。BWV 1006 第二乐章共 288 个音符，大量运用附点节奏与双音、三音和弦，让两个对位声部在柔和的律动中并行推进。",
    "practiceTips": [
      "按 6/4 拍每小节两大拍（每三拍一组）感受脉搏，不要拆成六个生硬单拍。",
      "E 大调有四个升号（升 F、升 C、升 G、升 D），拉双音时注意升 D 与空弦 E 的紧凑小二度。",
      "在同弓连奏内用食指微施柔压再释放，做出宫廷舞曲克制柔和的呼吸感。"
    ],
    "names": {
      "officialZh": "E 大调第三无伴奏小提琴组曲 BWV 1006：第二乐章 卢尔舞曲",
      "officialEn": "Partita No. 3 in E Major, BWV 1006: II. Loure",
      "original": "Partita III in E-Dur, BWV 1006: II. Loure",
      "originalLang": "German"
    }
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
    "description": "巴赫 BWV 1006 第三乐章《回旋曲式加沃特舞曲》，E 大调 2/2 拍，762 个音符，由主部与四段插部组成。",
    "techniqueFocus": [
      "加沃特两拍弱起弹性",
      "二二拍双音爽朗发音",
      "主部与插部音色区分"
    ],
    "accentColor": "#eab308",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-bach-bwv1006-3-gavotte.json",
    "maxPolyphony": 4,
    "chordCount": 98,
    "sourceRepo": "salu133445/bach-violin-dataset",
    "popularityScore": 96,
    "year": "1720",
    "eraOrStyle": "巴洛克经典回旋舞曲 · Famous Baroque Rondeau",
    "detailedIntro": "《回旋曲式加沃特舞曲》（Gavotte en Rondeau）为 E 大调 2/2 拍，共 762 个音符，1977 年由格鲁米奥演奏的版本被收录进“旅行者号”金唱片。全曲遵循法国回旋曲结构，八小节主题五次出现，中间穿插四段风格与调性各异的对位和跨弦插部。",
    "practiceTips": [
      "牢记加沃特从半小节（两拍）弱起：弱起音轻盈上扬，不要重砸起拍。",
      "每次主部再现时微调音量与音色，与转入升 c 小调、升 f 小调的插部形成对比。",
      "第四插部跨弦与双音密集，保持右肘在中间支点平面，用手腕灵活完成快速过弦。"
    ],
    "names": {
      "officialZh": "E 大调第三无伴奏小提琴组曲 BWV 1006：第三乐章 回旋曲式加沃特舞曲",
      "officialEn": "Partita No. 3 in E Major, BWV 1006: III. Gavotte en Rondeau",
      "original": "Partita III in E-Dur, BWV 1006: III. Gavotte en Rondeau",
      "originalLang": "German"
    }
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
    "description": "巴赫 BWV 1006 第四乐章《第一小步舞曲》，E 大调 3/4 拍，213 个音符，将三音和弦与流畅八分音符结合。",
    "techniqueFocus": [
      "3/4 拍和弦折弓弹性",
      "和弦接八分音符走句",
      "E 大调一至三把位"
    ],
    "accentColor": "#eab308",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-bach-bwv1006-4-menuet.json",
    "maxPolyphony": 4,
    "chordCount": 48,
    "sourceRepo": "salu133445/bach-violin-dataset",
    "popularityScore": 88,
    "year": "1720",
    "eraOrStyle": "巴洛克宫廷小步舞曲 · Baroque Court Minuet",
    "detailedIntro": "《第一小步舞曲》（Menuet I）是 BWV 1006 的第四乐章，E 大调 3/4 拍，共 213 个音符。乐曲结构对称工整，在各乐句支点上点缀双音与三音和弦，与轻快的八分音符级进旋律自然衔接。",
    "practiceTips": [
      "第一拍的三音和弦折奏干脆有弹性，不拖慢时值挤占第二、三拍的八分音符。",
      "以两小节或四小节为呼吸单位，第三拍上弓轻提，为下一小节重拍留出空间。",
      "注意高音区升 G 不要按偏高，使 E 大调主三和弦共鸣柔和圆润。"
    ],
    "names": {
      "officialZh": "E 大调第三无伴奏小提琴组曲 BWV 1006：第四乐章 第一小步舞曲",
      "officialEn": "Partita No. 3 in E Major, BWV 1006: IV. Menuet I",
      "original": "Partita III in E-Dur, BWV 1006: IV. Menuet I",
      "originalLang": "German"
    }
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
    "description": "巴赫 BWV 1006 第六乐章《勃列舞曲》，E 大调 2/2 拍，275 个音符，以利落的八分音符弱起与二部对答推进。",
    "techniqueFocus": [
      "二拍子弱起敏锐起弓",
      "连弓与短分弓对比",
      "大小调明暗音色转换"
    ],
    "accentColor": "#eab308",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-bach-bwv1006-6-bourree.json",
    "maxPolyphony": 2,
    "chordCount": 7,
    "sourceRepo": "salu133445/bach-violin-dataset",
    "popularityScore": 90,
    "year": "1720",
    "eraOrStyle": "巴洛克欢快舞曲 · Brisk Baroque Bourrée",
    "detailedIntro": "《勃列舞曲》（Bourrée）是 BWV 1006 的第六乐章，E 大调 2/2 拍，共 275 个音符。乐曲短小紧凑，由两个八分音符弱起引入，交替使用连弓级进与短分弓四分音符，后半段短暂转入关系升 c 小调后回到 E 大调收束。",
    "practiceTips": [
      "弱起两个八分音符贴弦轻快推向小节重拍，保持二二拍向前跳跃的律动。",
      "四分音符之间留出轻微间隙，与连贯的八分音符跑动区分开来。",
      "反复演奏时第二遍可适当做弱音回声渐强，增强简短二部舞曲的层次。"
    ],
    "names": {
      "officialZh": "E 大调第三无伴奏小提琴组曲 BWV 1006：第六乐章 勃列舞曲",
      "officialEn": "Partita No. 3 in E Major, BWV 1006: VI. Bourrée",
      "original": "Partita III in E-Dur, BWV 1006: VI. Bourrée",
      "originalLang": "German"
    }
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
    "description": "巴赫 BWV 1006 第七乐章《吉格舞曲》，E 大调 6/8 拍，333 个音符，下段以主题倒影开篇。",
    "techniqueFocus": [
      "6/8 拍手腕轻快运弓",
      "倒影主题线条突出",
      "高音区半音清晰发音"
    ],
    "accentColor": "#eab308",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-bach-bwv1006-7-gigue.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "salu133445/bach-violin-dataset",
    "popularityScore": 90,
    "year": "1720",
    "eraOrStyle": "巴洛克压轴吉格终曲 · Joyous Baroque Gigue Finale",
    "detailedIntro": "《吉格舞曲》（Gigue）是巴赫整部《六首无伴奏小提琴奏鸣曲与组曲》（BWV 1001–1006）的最后一乐章，E 大调 6/8 拍，共 333 个音符。按照巴洛克吉格传统，下半段开篇将上半段上行主题做上下倒影下行处理，在轻快的十六分音符中完成对位呼应。",
    "practiceTips": [
      "采用轻盈的中弓短弓幅，按每小节两大拍组织律动，避免弓压过重显得笨重。",
      "下半段倒影主题进入时清晰点出起音，突出与上半段上行主题的镜像关系。",
      "留意跨弦折返音型中隐伏的低声部级进走向，保持和声线条清楚。"
    ],
    "names": {
      "officialZh": "E 大调第三无伴奏小提琴组曲 BWV 1006：第七乐章 吉格舞曲",
      "officialEn": "Partita No. 3 in E Major, BWV 1006: VII. Gigue",
      "original": "Partita III in E-Dur, BWV 1006: VII. Gigue",
      "originalLang": "German"
    }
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
    "description": "巴赫约 1731 年《D 大调第三管弦乐组曲》BWV 1068 第二乐章《咏叹调》，原版第一小提琴声部，4/4 拍，149 个音符。",
    "techniqueFocus": [
      "慢速长音控弓",
      "延留音渐弱",
      "连续揉弦"
    ],
    "accentColor": "#d97706",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-bach-air-on-g-string.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 100,
    "year": "ca. 1731",
    "eraOrStyle": "巴洛克不朽抒情咏叹调 · Iconic Baroque Aria",
    "detailedIntro": "《咏叹调》原为巴赫《D 大调第三管弦乐组曲》（BWV 1068，约 1731 年）第二乐章，十九世纪德国小提琴家威廉密将其移调至 C 大调并单用 G 弦演奏后，遂广被称为“G 弦上的咏叹调”。本谱收录原调 D 大调第一小提琴声部（149 个音符），以跨拍长音接级进十六分、三十二分音符下行，重点考验慢速运弓与换弓平滑度。",
    "practiceTips": [
      "开篇长音前两拍节省弓速稳住声音，随跨小节延留音和声变化再逐步微推音量与揉弦。",
      "在弓尖与弓根换弓瞬间用手指和手腕柔顺缓冲，尽量消除换弓折痕。",
      "十六分与三十二分经过音群从容嵌入慢四拍脉搏中，避免抢拍或仓促滑过。"
    ],
    "names": {
      "officialZh": "G 弦上的咏叹调（D 大调第三管弦乐组曲 BWV 1068）",
      "officialEn": "Air on the G String (Orchestral Suite No. 3 in D Major, BWV 1068: II. Air)",
      "original": "Ouvertüre Nr. 3 in D-Dur, BWV 1068: II. Air",
      "originalLang": "German"
    }
  },
  {
    "id": "vcl-bach-bwv1041-1-allegro",
    "slug": "bach-violin-concerto-a-minor-bwv1041-1-violin",
    "instrument": "violin",
    "titleZh": "a 小调第一小提琴协奏曲 BWV 1041：第一乐章 快板",
    "titleEn": "Violin Concerto in A Minor, BWV 1041: I. Allegro moderato",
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
    "description": "巴赫约 1730 年《a 小调第一小提琴协奏曲》BWV 1041 第一乐章，2/4 拍，1,076 个音符，采用巴洛克全奏回旋结构。",
    "techniqueFocus": [
      "巴洛克宽分弓发音",
      "一至四把位换把",
      "全奏与独奏对比"
    ],
    "accentColor": "#b45309",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-bach-bwv1041-1-allegro.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 95,
    "year": "ca. 1730",
    "eraOrStyle": "巴洛克独奏小提琴协奏曲 · Baroque Violin Concerto",
    "detailedIntro": "《a 小调小提琴协奏曲》（BWV 1041）沿用维瓦尔第创立的全奏回旋（Ritornello）协奏曲结构，并融入德国复调对位写法。第一乐章为 2/4 拍（1,076 个音符），独奏小提琴在铿锵的全奏主题与跨弦模进的独奏插段之间频繁切换。",
    "practiceTips": [
      "开篇八分音符主题用有分量的巴洛克宽分弓演奏，不要拉成过短的现代跳弓。",
      "独奏长音登场时转为圆润的歌唱音色，拉开与乐队齐奏段落的层次。",
      "跨弦模进十六分音符段落先固定左手把位指距，避免换把影响右手过弦节奏。"
    ],
    "names": {
      "officialZh": "a 小调第一小提琴协奏曲 BWV 1041：第一乐章 快板",
      "officialEn": "Violin Concerto in A Minor, BWV 1041: I. Allegro moderato",
      "original": "Violinkonzert a-Moll, BWV 1041: I. Allegro moderato",
      "originalLang": "German"
    }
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
    "description": "巴赫 BWV 1041 第二乐章《行板》，转入 C 大调 4/4 拍，453 个音符，建立在固定低音音型之上。",
    "techniqueFocus": [
      "长连弓三十二分花奏",
      "转调半音色彩微调",
      "延留长音揉弦衔接"
    ],
    "accentColor": "#d97706",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-bach-bwv1041-2-andante.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 91,
    "year": "ca. 1730",
    "eraOrStyle": "巴洛克固定低音抒情慢乐章 · Ostinato Baroque Andante",
    "detailedIntro": "BWV 1041 第二乐章《行板》为 C 大调 4/4 拍，共 453 个音符。乐队低弦不断重复庄重的半小节固定低音音型，独奏小提琴在其上展开跨拍延留音与连续的三十二分音符装饰旋律，在 C 大调与关系小调之间平稳转换。",
    "practiceTips": [
      "内心默数低音部均匀的八分音符固定音型，使独奏装饰走句稳稳落在节拍里。",
      "长音以柔和弱音起弓再略微推暖，进入三十二分音符连线前留足剩余弓长。",
      "换把尽量顺着连弓气息保持干净，避免过多滑音影响巴洛克线条感。"
    ],
    "names": {
      "officialZh": "a 小调第一小提琴协奏曲 BWV 1041：第二乐章 行板",
      "officialEn": "Violin Concerto in A Minor, BWV 1041: II. Andante",
      "original": "Violinkonzert a-Moll, BWV 1041: II. Andante",
      "originalLang": "German"
    }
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
    "bpm": 162,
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
    "description": "巴赫 BWV 1041 第三乐章《甚快板》，a 小调 9/8 拍，1,247 个音符，中后段含 E 弦空弦跨弦琶音段落。",
    "techniqueFocus": [
      "9/8 拍旋转舞曲律动",
      "E 弦空弦跨弦琶音",
      "赋格切入把位衔接"
    ],
    "accentColor": "#b45309",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-bach-bwv1041-3-allegro-assai.json",
    "maxPolyphony": 3,
    "chordCount": 3,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 93,
    "year": "ca. 1730",
    "eraOrStyle": "巴洛克吉格风协奏终曲 · Fugato Gigue Concerto Finale",
    "detailedIntro": "BWV 1041 第三乐章《甚快板》融合了意大利协奏曲、9/8 拍吉格舞曲与赋格对位手法，共 1,247 个音符。尾声高潮前的独奏插段采用横跨 E、A、D 三弦的空弦交替琶音（Bariolage），以持续高音 E 衬托不断爬升的和声线条。",
    "practiceTips": [
      "按 9/8 拍每小节三个附点四分音符大拍组织运弓重心，轻点每组第一音。",
      "练习跨弦琶音时保持右肩平稳，把过弦动作集中在手腕与前臂的小幅旋转上。",
      "高速十六分音符连线后的八分音符用短促弹性弓速及时收弓，留在中弓舒适区。"
    ],
    "names": {
      "officialZh": "a 小调第一小提琴协奏曲 BWV 1041：第三乐章 甚快板",
      "officialEn": "Violin Concerto in A Minor, BWV 1041: III. Allegro assai",
      "original": "Violinkonzert a-Moll, BWV 1041: III. Allegro assai",
      "originalLang": "German"
    }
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
    "description": "巴赫约 1730 年《E 大调第二小提琴协奏曲》BWV 1042 第一乐章，2/2 拍，2,455 个音符，采用三部返始结构。",
    "techniqueFocus": [
      "大三和弦槌弓起奏",
      "四升号高把位音准",
      "大小调插部音色反差"
    ],
    "accentColor": "#eab308",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-bach-bwv1042-1-allegro.json",
    "maxPolyphony": 3,
    "chordCount": 28,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 95,
    "year": "ca. 1730",
    "eraOrStyle": "巴洛克辉煌独奏协奏曲 · Radiant Baroque Concerto",
    "detailedIntro": "《E 大调第二小提琴协奏曲》（BWV 1042）第一乐章《快板》为 2/2 拍，共 2,455 个音符，包含 28 处双音与和弦。开篇由三个干脆的 E 大调主三和弦音切入，全章采用巴洛克大型三部返始（Da Capo）结构，中段转入升 c 小调形成明暗对比。",
    "practiceTips": [
      "起首三个四分音符（E—升 G—B）在弓根至中弓做出饱满顿挫，定稳全曲速度。",
      "中段转入升 c 小调及双音段落时柔化触弦并拉宽弓幅，与首尾段拉开反差。",
      "校准四个升号中的升 D（导音）与升 G（大三音），借助空弦 E 核对音准。"
    ],
    "names": {
      "officialZh": "E 大调第二小提琴协奏曲 BWV 1042：第一乐章 快板",
      "officialEn": "Violin Concerto in E Major, BWV 1042: I. Allegro",
      "original": "Violinkonzert E-Dur, BWV 1042: I. Allegro",
      "originalLang": "German"
    }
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
    "description": "巴赫 BWV 1042 第二乐章《柔板》，升 c 小调 3/4 拍，478 个音符，谱首注明“始终轻柔”。",
    "techniqueFocus": [
      "长延留音渐强浮现",
      "微弱音量核心发音",
      "三十二分叹息分拍"
    ],
    "accentColor": "#ca8a04",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-bach-bwv1042-2-adagio.json",
    "maxPolyphony": 2,
    "chordCount": 2,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 91,
    "year": "ca. 1730",
    "eraOrStyle": "巴洛克帕萨卡利亚悲歌 · Baroque Passacaglia Lament",
    "detailedIntro": "BWV 1042 第二乐章《柔板》转入升 c 小调，3/4 拍，共 478 个音符。巴赫在谱首标注“Adagio e piano sempre”（柔板且始终轻柔）：伴随低弦重复的固定低音主题，独奏小提琴常以长音悄然切入，再展开半音攀升与三十二分音符下行乐句。",
    "practiceTips": [
      "长音进入时极轻起弓，在持续拍中慢慢推暖音量与揉弦，再柔顺接进后续音符。",
      "升 c 小调较少自然空弦辅助，需按实琴弦并校准升 B 导音与升 C 的半音关系。",
      "保持克制的室内乐呼吸与音量上限，遵循“始终轻柔”的谱面指示。"
    ],
    "names": {
      "officialZh": "E 大调第二小提琴协奏曲 BWV 1042：第二乐章 柔板",
      "officialEn": "Violin Concerto in E Major, BWV 1042: II. Adagio",
      "original": "Violinkonzert E-Dur, BWV 1042: II. Adagio",
      "originalLang": "German"
    }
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
    "bpm": 92,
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
    "description": "巴赫 BWV 1042 第三乐章《甚快板》，E 大调 3/8 拍，906 个音符，采用主部五次重现的回旋曲结构。",
    "techniqueFocus": [
      "3/8 拍一小节一拍",
      "四段插部逐级提速",
      "高把位跳弦与双音"
    ],
    "accentColor": "#eab308",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-bach-bwv1042-3-allegro-assai.json",
    "maxPolyphony": 2,
    "chordCount": 16,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 92,
    "year": "ca. 1730",
    "eraOrStyle": "巴洛克回旋舞曲终章 · Baroque Rondeau Finale",
    "detailedIntro": "BWV 1042 第三乐章《甚快板》采用法国回旋曲（Rondeau）结构，E 大调 3/8 拍，共 906 个音符。十六小节全奏主部先后五次登场，中间穿插四段难度递增的独奏插部，直至第四插段转为密集的三十二分音符跑动。",
    "practiceTips": [
      "从开篇就设定能容纳第四插段三十二分音符的合理速度，避免开头起得过快。",
      "3/8 拍主部按每四小节一个呼吸组运弓，减小多余弓压保持轻巧弹性。",
      "后两段跨弦与高速音阶跑动中提前预判右肘角度，保持 E 弦声音清亮不发虚。"
    ],
    "names": {
      "officialZh": "E 大调第二小提琴协奏曲 BWV 1042：第三乐章 甚快板",
      "officialEn": "Violin Concerto in E Major, BWV 1042: III. Allegro assai",
      "original": "Violinkonzert E-Dur, BWV 1042: III. Allegro assai",
      "originalLang": "German"
    }
  },
  {
    "id": "vcl-bach-bwv1043-1-vivace",
    "slug": "bach-double-violin-concerto-bwv1043-1-vivace-violin",
    "instrument": "violin",
    "titleZh": "d 小调双小提琴协奏曲 BWV 1043：第一乐章 活板",
    "titleEn": "Concerto for Two Violins in D Minor, BWV 1043: I. Vivace",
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
    "description": "巴赫约 1730 年《d 小调双小提琴协奏曲》BWV 1043 第一乐章第一独奏声部，4/4 拍，860 个音符。",
    "techniqueFocus": [
      "跨拍切分延留节奏",
      "一至四把位半音准",
      "主奏伴随音量收放"
    ],
    "accentColor": "#991b1b",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-bach-bwv1043-1-vivace.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 96,
    "year": "ca. 1730",
    "eraOrStyle": "巴洛克复调双协奏曲经典 · Iconic Baroque Double Concerto",
    "detailedIntro": "《d 小调双小提琴协奏曲》（BWV 1043）第一乐章《活板》以赋格呈示起笔，两把独奏小提琴以富有张力的跨拍切分主题交替应答。本谱收录第一独奏小提琴（Violino concertato I）完整声部，4/4 拍，共 860 个音符。",
    "practiceTips": [
      "切分副题登场时在跨小节连音中做出细微渐强，体现打破强拍的切分律动。",
      "当本声部拉长音或伴奏音型时主动收敛弓压，为另一独奏声部留出空间。",
      "快速十六分音符大跳音程注意保留左手支点指，确保 d 小调与 a 小调转调音准。"
    ],
    "names": {
      "officialZh": "d 小调双小提琴协奏曲 BWV 1043：第一乐章 活板",
      "officialEn": "Concerto for Two Violins in D Minor, BWV 1043: I. Vivace",
      "original": "Konzert für zwei Violinen d-Moll, BWV 1043: I. Vivace",
      "originalLang": "German"
    }
  },
  {
    "id": "vcl-bach-bwv1043-2-largo",
    "slug": "bach-double-violin-concerto-bwv1043-2-largo-violin",
    "instrument": "violin",
    "titleZh": "d 小调双小提琴协奏曲 BWV 1043：第二乐章 不太慢的广板",
    "titleEn": "Concerto for Two Violins in D Minor, BWV 1043: II. Largo ma non tanto",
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
    "description": "巴赫 BWV 1043 第二乐章《不太慢的广板》，F 大调 12/8 拍，第一独奏声部共 575 个音符。",
    "techniqueFocus": [
      "12/8 拍四大拍流动",
      "长音接花奏换弓",
      "柔和窄幅揉弦控制"
    ],
    "accentColor": "#b91c1c",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-bach-bwv1043-2-largo.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 95,
    "year": "ca. 1730",
    "eraOrStyle": "巴洛克天籁抒情慢乐章 · Sublime Baroque Largo",
    "detailedIntro": "BWV 1043 第二乐章《不太慢的广板》（Largo ma non tanto）转入 F 大调，12/8 拍，采用抒情流畅的田园舞曲律动。乐队以轻柔的和弦衬底，第一与第二独奏小提琴交错编织绵长线条。本谱收录第一独奏声部完整 575 个音符。",
    "practiceTips": [
      "注意“ma non tanto（不太慢）”提示，按每小节四个附点四分音符大拍流动行进。",
      "跨拍连线长音进入下行十六分音符时保持弓速均匀，让每个经过音清晰饱满。",
      "揉弦保持连续、柔和且幅度克制，契合巴洛克室内乐清澈的音色。"
    ],
    "names": {
      "officialZh": "d 小调双小提琴协奏曲 BWV 1043：第二乐章 不太慢的广板",
      "officialEn": "Concerto for Two Violins in D Minor, BWV 1043: II. Largo ma non tanto",
      "original": "Konzert für zwei Violinen d-Moll, BWV 1043: II. Largo ma non tanto",
      "originalLang": "German"
    }
  },
  {
    "id": "vcl-bach-bwv1043-3-allegro",
    "slug": "bach-double-violin-concerto-bwv1043-3-allegro-violin",
    "instrument": "violin",
    "titleZh": "d 小调双小提琴协奏曲 BWV 1043：第三乐章 快板",
    "titleEn": "Concerto for Two Violins in D Minor, BWV 1043: III. Allegro",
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
    "description": "巴赫 BWV 1043 第三乐章《快板》，d 小调 3/4 拍，1,403 个音符，包含密集的三音与双音和弦插部。",
    "techniqueFocus": [
      "连续三音和弦折奏",
      "三连音与切分切换",
      "d 小调高把位模进"
    ],
    "accentColor": "#991b1b",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-bach-bwv1043-3-allegro.json",
    "maxPolyphony": 2,
    "chordCount": 86,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 93,
    "year": "ca. 1730",
    "eraOrStyle": "巴洛克戏剧性协奏终曲 · Dramatic Baroque Concerto Finale",
    "detailedIntro": "BWV 1043 第三乐章《快板》回到 d 小调 3/4 拍，第一独奏小提琴共 1,403 个音符。中后段著名的和弦插部要求独奏者连续演奏数十组干脆有力的三音与双音和弦，全曲节奏紧凑、戏剧性鲜明。",
    "practiceTips": [
      "连续三音和弦使用靠近弓根下半弓的紧凑折弓，靠大臂自然重量拉透低中弦。",
      "从十六分音符模进切入三连音连弓时稳住四分音符底拍，防止越拉越快。",
      "切分延留音处略微加快弓速做出清晰重音，突出终乐章的紧凑推进感。"
    ],
    "names": {
      "officialZh": "d 小调双小提琴协奏曲 BWV 1043：第三乐章 快板",
      "officialEn": "Concerto for Two Violins in D Minor, BWV 1043: III. Allegro",
      "original": "Konzert für zwei Violinen d-Moll, BWV 1043: III. Allegro",
      "originalLang": "German"
    }
  },
  {
    "id": "vcl-bach-gounod-ave-maria",
    "slug": "bach-gounod-ave-maria-violin",
    "instrument": "violin",
    "titleZh": "圣母颂（巴赫/古诺）",
    "titleEn": "Ave Maria (Bach / Gounod)",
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
    "description": "古诺 1853 年在巴赫《平均律》第一首前奏曲上创作的《圣母颂》，C 大调 4/4 拍，475 个音符。",
    "techniqueFocus": [
      "慢速全音符匀速弓",
      "A 至 E 弦高把位换把",
      "高音区渐强不刺耳"
    ],
    "accentColor": "#eab308",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-bach-gounod-ave-maria.json",
    "maxPolyphony": 3,
    "chordCount": 1,
    "sourceRepo": "GCraftsman/pd-score-corpus",
    "popularityScore": 96,
    "year": "1722 / 1853",
    "eraOrStyle": "巴洛克-浪漫派跨时代抒情经典 · Sacred Romantic Cantilena",
    "detailedIntro": "1853 年，法国作曲家查尔斯·古诺在巴赫《平均律钢琴曲集》第一首 C 大调前奏曲之上写下《巴赫第一前奏曲之冥想曲》，后填入拉丁文《圣母颂》歌词广为流传。本谱收录 C 大调独奏小提琴完整声部，适合练习慢速长弓、连续揉弦与高把位换把。",
    "practiceTips": [
      "开篇长音不要拉得平直呆板，结合和声起伏给弓速自然的强弱呼吸。",
      "中后段五度、六度向上跳进时提前用导指柔和滑向高把位，减少突兀跳把。",
      "高音 A5 与 C6 处触弦点略靠近琴马并放宽弓速，使高音圆润明亮不发尖。"
    ],
    "names": {
      "officialZh": "圣母颂（巴赫/古诺）",
      "officialEn": "Ave Maria (Bach / Gounod)",
      "original": "Ave Maria (Méditation sur le premier prélude de J. S. Bach)",
      "originalLang": "Latin"
    }
  },
  {
    "id": "vcl-telemann-fantasia-1-allegro",
    "slug": "telemann-fantasia-1-twv40-14-allegro-violin",
    "instrument": "violin",
    "titleZh": "降 B 大调第一无伴奏幻想曲 TWV 40:14：第二乐章 快板",
    "titleEn": "Fantasia No. 1 in B-Flat Major, TWV 40:14: II. Allegro",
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
    "description": "泰勒曼 1735 年《第一无伴奏小提琴幻想曲》TWV 40:14 第二乐章《快板》，降 B 大调 4/4 拍，624 个音符。",
    "techniqueFocus": [
      "多音和弦接快跑动",
      "赋格对答重音标注",
      "降 B 调低一指指距"
    ],
    "accentColor": "#0f766e",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-telemann-fantasia-1-allegro.json",
    "maxPolyphony": 3,
    "chordCount": 59,
    "sourceRepo": "bel28kent/telemann",
    "popularityScore": 86,
    "year": "1735",
    "eraOrStyle": "巴洛克无伴奏幻想曲 · Baroque Solo Violin Fantasia",
    "detailedIntro": "1735 年汉堡出版的泰勒曼《十二首无伴奏小提琴幻想曲》（TWV 40:14–25）是巴洛克无伴奏文献的重要曲集。第一首第二乐章《快板》为降 B 大调 4/4 拍（624 个音符），以清晰的赋格主题与双音、三音和弦排布营造立体对位效果。",
    "practiceTips": [
      "折奏降 B 大调三音和弦时利落干脆，不要拖慢十六分音符主线的速度。",
      "赋格主题在 G、D 低弦再现时微加弓压倾斜，让听众分清高低声部问答。",
      "按完低 1 指（降 B、降 E）后保持其余手指手框架稳定，避免左手整体下移。"
    ],
    "names": {
      "officialZh": "降 B 大调第一无伴奏幻想曲 TWV 40:14：第二乐章 快板",
      "officialEn": "Fantasia No. 1 in B-Flat Major, TWV 40:14: II. Allegro",
      "original": "Fantasie Nr. 1 in B-Dur, TWV 40:14: II. Allegro",
      "originalLang": "German"
    }
  },
  {
    "id": "vcl-telemann-fantasia-2-allegro",
    "slug": "telemann-fantasia-2-twv40-15-allegro-violin",
    "instrument": "violin",
    "titleZh": "G 大调第二无伴奏幻想曲 TWV 40:15：第二乐章 快板",
    "titleEn": "Fantasia No. 2 in G Major, TWV 40:15: II. Allegro",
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
    "description": "泰勒曼《第二无伴奏小提琴幻想曲》TWV 40:15 第二乐章《快板》，G 大调 3/8 拍，635 个音符。",
    "techniqueFocus": [
      "3/8 拍单拍轻快律动",
      "空弦衬托双弦平衡",
      "快速跨弦手腕弹性"
    ],
    "accentColor": "#0f766e",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-telemann-fantasia-2-allegro.json",
    "maxPolyphony": 4,
    "chordCount": 103,
    "sourceRepo": "bel28kent/telemann",
    "popularityScore": 84,
    "year": "1735",
    "eraOrStyle": "巴洛克无伴奏幻想曲 · Baroque Solo Violin Fantasia",
    "detailedIntro": "《G 大调第二幻想曲》（TWV 40:15）第二乐章《快板》为 3/8 拍，共 635 个音符。泰勒曼借助 G 大调与四根自然空弦高度契合的声学特点，在轻快舞曲节奏中穿插三度、六度双音与简洁的赋格对答。",
    "practiceTips": [
      "按 3/8 拍一小节一拍的轻快步态运弓，使用中弓富有弹性的短擦弓。",
      "含空弦的双音段落按指必须立直，留出空弦振动空间，平衡双弦音量。",
      "在重复的回声乐句上设计明确的强弱对比，体现早期古典风格的轻盈趣味。"
    ],
    "names": {
      "officialZh": "G 大调第二无伴奏幻想曲 TWV 40:15：第二乐章 快板",
      "officialEn": "Fantasia No. 2 in G Major, TWV 40:15: II. Allegro",
      "original": "Fantasie Nr. 2 in G-Dur, TWV 40:15: II. Allegro",
      "originalLang": "German"
    }
  },
  {
    "id": "vcl-telemann-fantasia-3-presto",
    "slug": "telemann-fantasia-3-twv40-16-presto-violin",
    "instrument": "violin",
    "titleZh": "f 小调第三无伴奏幻想曲 TWV 40:16：第二乐章 急板",
    "titleEn": "Fantasia No. 3 in F Minor, TWV 40:16: II. Presto",
    "composer": "格奥尔格·菲利普·泰勒曼 Georg Philipp Telemann",
    "category": "classical",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 192,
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
    "description": "泰勒曼《第三无伴奏小提琴幻想曲》TWV 40:16 第二乐章《急板》，罕见的 f 小调，4/4 拍，481 个音符。",
    "techniqueFocus": [
      "f 小调半音指距定位",
      "急板双音清晰咬字",
      "无空弦调性按弦力"
    ],
    "accentColor": "#115e59",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-telemann-fantasia-3-presto.json",
    "maxPolyphony": 3,
    "chordCount": 84,
    "sourceRepo": "bel28kent/telemann",
    "popularityScore": 85,
    "year": "1735",
    "eraOrStyle": "巴洛克戏剧性小调幻想曲 · Dramatic Baroque Solo Fantasia",
    "detailedIntro": "《第三幻想曲》（TWV 40:16）选用了巴洛克独奏小提琴较少采用的四降号 f 小调。第二乐章《急板》为 4/4 拍，共 481 个音符，以紧迫的多声部赋格追逐与和弦碰撞展现出鲜明的戏剧对比。",
    "practiceTips": [
      "练习前先慢拉 f 和声小调音阶，重点巩固降 D 与还原 E 之间的增二度指距。",
      "四个降号较少自然空弦共鸣，右手需保持更稳定的弓毛贴弦力确保音质扎实。",
      "多声部双音切分处稳住底拍节奏，避免因临时升降号犹豫停顿。"
    ],
    "names": {
      "officialZh": "f 小调第三无伴奏幻想曲 TWV 40:16：第二乐章 急板",
      "officialEn": "Fantasia No. 3 in F Minor, TWV 40:16: II. Presto",
      "original": "Fantasie Nr. 3 in f-Moll, TWV 40:16: II. Presto",
      "originalLang": "German"
    }
  },
  {
    "id": "vcl-telemann-fantasia-4-vivace",
    "slug": "telemann-fantasia-4-twv40-17-vivace-violin",
    "instrument": "violin",
    "titleZh": "D 大调第四无伴奏幻想曲 TWV 40:17：第一乐章 活板",
    "titleEn": "Fantasia No. 4 in D Major, TWV 40:17: I. Vivace",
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
    "description": "泰勒曼《第四无伴奏小提琴幻想曲》TWV 40:17 第一乐章《活板》，D 大调 3/4 拍，573 个音符。",
    "techniqueFocus": [
      "柱式和弦接快走句",
      "全奏独奏音色对比",
      "跨弦琶音纯净共鸣"
    ],
    "accentColor": "#0f766e",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-telemann-fantasia-4-vivace.json",
    "maxPolyphony": 4,
    "chordCount": 108,
    "sourceRepo": "bel28kent/telemann",
    "popularityScore": 86,
    "year": "1735",
    "eraOrStyle": "巴洛克意大利协奏风幻想曲 · Italianate Solo Fantasia",
    "detailedIntro": "从《第四幻想曲》（TWV 40:17）起，泰勒曼融入更多意大利协奏曲风格。第一乐章 D 大调《活板》为 3/4 拍（573 个音符），用厚实的三、四音和弦模仿乐队全奏，再以轻快的单线条跨弦跑动表现独奏插句。",
    "practiceTips": [
      "区分全奏与独奏音色：和弦用宽厚下中弓，轻巧跑动切换到灵巧中弓。",
      "善用 D 大调空弦 D、A 的共鸣，奏完主和弦后让余音自然延长。",
      "跨弦十六分音符保持右肘平稳移动，避免急促换弦带出多余重音。"
    ],
    "names": {
      "officialZh": "D 大调第四无伴奏幻想曲 TWV 40:17：第一乐章 活板",
      "officialEn": "Fantasia No. 4 in D Major, TWV 40:17: I. Vivace",
      "original": "Fantasie Nr. 4 in D-Dur, TWV 40:17: I. Vivace",
      "originalLang": "German"
    }
  },
  {
    "id": "vcl-telemann-fantasia-5-allegro",
    "slug": "telemann-fantasia-5-twv40-18-allegro-violin",
    "instrument": "violin",
    "titleZh": "A 大调第五无伴奏幻想曲 TWV 40:18：第一乐章 快板—急板",
    "titleEn": "Fantasia No. 5 in A Major, TWV 40:18: I. Allegro – Presto",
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
    "description": "泰勒曼《第五无伴奏小提琴幻想曲》TWV 40:18 第一乐章《快板—急板》，A 大调 3/4 拍，678 个音符。",
    "techniqueFocus": [
      "快急板瞬间速度切换",
      "多音和弦跨弦琶音",
      "突强突弱节奏控制"
    ],
    "accentColor": "#0f766e",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-telemann-fantasia-5-allegro.json",
    "maxPolyphony": 4,
    "chordCount": 89,
    "sourceRepo": "bel28kent/telemann",
    "popularityScore": 86,
    "year": "1735",
    "eraOrStyle": "巴洛克多速度幻想曲 · Multi-Tempo Baroque Fantasia",
    "detailedIntro": "《A 大调第五幻想曲》（TWV 40:18）第一乐章为 3/4 拍，共 678 个音符，充满即兴对照：A 大调和弦《快板》与突如其来的《急板》单线条走句反复交替，双音、三音和弦与跨弦琶音穿插其间。",
    "practiceTips": [
      "提前确立快板与急板之间稳定的速度比例，每次切换果断干脆、不拖沓。",
      "进入急板时立刻收小弓幅，用指腕带动短促擦弓，保持每个音颗粒清楚。",
      "借助 A、E 空弦共鸣校准三升号调性的升 C 与升 G 音准。"
    ],
    "names": {
      "officialZh": "A 大调第五无伴奏幻想曲 TWV 40:18：第一乐章 快板—急板",
      "officialEn": "Fantasia No. 5 in A Major, TWV 40:18: I. Allegro – Presto",
      "original": "Fantasie Nr. 5 in A-Dur, TWV 40:18: I. Allegro – Presto",
      "originalLang": "German"
    }
  },
  {
    "id": "vcl-telemann-fantasia-6-siciliana",
    "slug": "telemann-fantasia-6-twv40-19-siciliana-violin",
    "instrument": "violin",
    "titleZh": "e 小调第六无伴奏幻想曲 TWV 40:19：第三乐章 西西里舞曲",
    "titleEn": "Fantasia No. 6 in E Minor, TWV 40:19: III. Siciliana",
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
    "description": "泰勒曼《第六无伴奏小提琴幻想曲》TWV 40:19 第三乐章《西西里舞曲》，e 小调 6/8 拍，138 个音符。",
    "techniqueFocus": [
      "西西里附点柔和运弓",
      "e 小调三六度双音",
      "双音高声部留指连贯"
    ],
    "accentColor": "#0d9488",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-telemann-fantasia-6-siciliana.json",
    "maxPolyphony": 4,
    "chordCount": 43,
    "sourceRepo": "bel28kent/telemann",
    "popularityScore": 87,
    "year": "1735",
    "eraOrStyle": "巴洛克田园复调舞曲 · Pastoral Baroque Siciliana",
    "detailedIntro": "《e 小调第六幻想曲》（TWV 40:19）第三乐章《西西里舞曲》为 6/8 拍，共 138 个音符。乐曲以简洁自然的双音与三音和弦同时呈现高音歌唱旋律与低音和声应答，节奏摇曳温和、织体清透。",
    "practiceTips": [
      "西西里节奏中的十六分音符不要拉得太尖，顺着弓速柔和带入下一音。",
      "连续三度与六度双音时左手拇指放松勿夹颈，多留意上声部旋律连贯度。",
      "乐句半终止收尾处略收弓速渐弱，留出清楚的乐句气口。"
    ],
    "names": {
      "officialZh": "e 小调第六无伴奏幻想曲 TWV 40:19：第三乐章 西西里舞曲",
      "officialEn": "Fantasia No. 6 in E Minor, TWV 40:19: III. Siciliana",
      "original": "Fantasie Nr. 6 in e-Moll, TWV 40:19: III. Siciliana",
      "originalLang": "German"
    }
  },
  {
    "id": "vcl-telemann-fantasia-7-dolce",
    "slug": "telemann-fantasia-7-twv40-20-dolce-violin",
    "instrument": "violin",
    "titleZh": "降 E 大调第七无伴奏幻想曲 TWV 40:20：第一乐章 柔美地",
    "titleEn": "Fantasia No. 7 in E-Flat Major, TWV 40:20: I. Dolce",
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
    "description": "泰勒曼《第七无伴奏小提琴幻想曲》TWV 40:20 第一乐章《柔美地》，降 E 大调 4/4 拍，249 个音符。",
    "techniqueFocus": [
      "降 E 调双音纯律",
      "两声部柔和贴弦弓",
      "双音低指静音换指"
    ],
    "accentColor": "#0d9488",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-telemann-fantasia-7-dolce.json",
    "maxPolyphony": 3,
    "chordCount": 8,
    "sourceRepo": "bel28kent/telemann",
    "popularityScore": 89,
    "year": "1735",
    "eraOrStyle": "巴洛克柔美复调首章 · Lyrical Polyphonic Fantasia",
    "detailedIntro": "《降 E 大调第七幻想曲》（TWV 40:20）第一乐章标记为“Dolce”（柔美地），4/4 拍，共 249 个音符。三降号调性带来温厚低沉的音色，上下两声部几乎贯穿全曲以精致双音与挂留对位携手推进。",
    "practiceTips": [
      "触弦点偏近指板侧，使用平缓温暖的弓速，呈现“Dolce”的柔和音色。",
      "仔细倾听降 E—G、降 B—D 等大三度双音融合度，防止高音手指偏高。",
      "一方长音一方流动时固定长音手指不晃动，让流动声部轻巧呼吸。"
    ],
    "names": {
      "officialZh": "降 E 大调第七无伴奏幻想曲 TWV 40:20：第一乐章 柔美地",
      "officialEn": "Fantasia No. 7 in E-Flat Major, TWV 40:20: I. Dolce",
      "original": "Fantasie Nr. 7 in Es-Dur, TWV 40:20: I. Dolce",
      "originalLang": "German"
    }
  },
  {
    "id": "vcl-telemann-fantasia-8-piacevolmente",
    "slug": "telemann-fantasia-8-twv40-21-piacevolmente-violin",
    "instrument": "violin",
    "titleZh": "E 大调第八无伴奏幻想曲 TWV 40:21：第一乐章 愉悦优美地",
    "titleEn": "Fantasia No. 8 in E Major, TWV 40:21: I. Piacevolmente",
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
    "description": "泰勒曼《第八无伴奏小提琴幻想曲》TWV 40:21 第一乐章《愉悦优美地》，E 大调 4/4 拍，241 个音符。",
    "techniqueFocus": [
      "E 大调三六度双音",
      "十六分与三连音交替",
      "中弓轻巧收尾控制"
    ],
    "accentColor": "#0f766e",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-telemann-fantasia-8-piacevolmente.json",
    "maxPolyphony": 3,
    "chordCount": 16,
    "sourceRepo": "bel28kent/telemann",
    "popularityScore": 84,
    "year": "1735",
    "eraOrStyle": "巴洛克华丽风格幻想曲 · Galant Baroque Solo Fantasia",
    "detailedIntro": "《E 大调第八幻想曲》（TWV 40:21）第一乐章标为“Piacevolmente”（愉悦优美地），4/4 拍，共 241 个音符。全曲结合了法式装饰趣味与二声部双音对话，穿插三连音、切分连线与简洁的终止和弦。",
    "practiceTips": [
      "运弓保持轻盈松弛不压重，发挥 E 大调自然明亮的泛音特点。",
      "同一小节交替出现十六分音符与三连音时稳住八分音符底拍，节奏切换从容。",
      "双音收尾处做克制的渐弱收弓，使句末显得轻巧干净。"
    ],
    "names": {
      "officialZh": "E 大调第八无伴奏幻想曲 TWV 40:21：第一乐章 愉悦优美地",
      "officialEn": "Fantasia No. 8 in E Major, TWV 40:21: I. Piacevolmente",
      "original": "Fantasie Nr. 8 in E-Dur, TWV 40:21: I. Piacevolmente",
      "originalLang": "German"
    }
  },
  {
    "id": "vcl-telemann-fantasia-9-vivace",
    "slug": "telemann-fantasia-9-twv40-22-vivace-violin",
    "instrument": "violin",
    "titleZh": "b 小调第九无伴奏幻想曲 TWV 40:22：第二乐章 活板",
    "titleEn": "Fantasia No. 9 in B Minor, TWV 40:22: II. Vivace",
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
    "description": "泰勒曼《第九无伴奏小提琴幻想曲》TWV 40:22 第二乐章《活板》，b 小调 2/4 拍，469 个音符。",
    "techniqueFocus": [
      "赋格大跳主题咬字",
      "快速多音和弦折弓",
      "交叉换弦留指稳定"
    ],
    "accentColor": "#115e59",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-telemann-fantasia-9-vivace.json",
    "maxPolyphony": 4,
    "chordCount": 4,
    "sourceRepo": "bel28kent/telemann",
    "popularityScore": 87,
    "year": "1735",
    "eraOrStyle": "巴洛克无伴奏赋格快板 · Baroque Solo Violin Fugue",
    "detailedIntro": "《b 小调第九幻想曲》（TWV 40:22）第二乐章《活板》为 2/4 拍无伴奏赋格，共 469 个音符。跳跃的八分音符主题在四根弦上陆续进入，伴随密集的多音和弦与跨弦跑动，结构紧凑、线条分明。",
    "practiceTips": [
      "赋格主题开头的大跳八分音符用短促结实的弓速咬清音头，与流利对题区分开。",
      "连续多音和弦前先在左手预摆整体和弦手型，避免逐指摸索拖慢速度。",
      "校对 b 小调中升 A 导音与升 F 属音的纯五度框架，保证小调和声清晰。"
    ],
    "names": {
      "officialZh": "b 小调第九无伴奏幻想曲 TWV 40:22：第二乐章 活板",
      "officialEn": "Fantasia No. 9 in B Minor, TWV 40:22: II. Vivace",
      "original": "Fantasie Nr. 9 in h-Moll, TWV 40:22: II. Vivace",
      "originalLang": "German"
    }
  },
  {
    "id": "vcl-telemann-fantasia-10-presto",
    "slug": "telemann-fantasia-10-twv40-23-presto-violin",
    "instrument": "violin",
    "titleZh": "D 大调第十无伴奏幻想曲 TWV 40:23：第一乐章 急板",
    "titleEn": "Fantasia No. 10 in D Major, TWV 40:23: I. Presto",
    "composer": "格奥尔格·菲利普·泰勒曼 Georg Philipp Telemann",
    "category": "classical",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 176,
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
    "description": "泰勒曼《第十无伴奏小提琴幻想曲》TWV 40:23 第一乐章《急板》，D 大调 4/4 拍，509 个音符。",
    "techniqueFocus": [
      "急板和弦瞬间爆发",
      "高速跨弦指腕协调",
      "巴洛克回声强弱切换"
    ],
    "accentColor": "#0f766e",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-telemann-fantasia-10-presto.json",
    "maxPolyphony": 3,
    "chordCount": 19,
    "sourceRepo": "bel28kent/telemann",
    "popularityScore": 87,
    "year": "1735",
    "eraOrStyle": "巴洛克炫技急板首章 · Virtuoso Baroque Presto",
    "detailedIntro": "打破慢板开场的常规，《D 大调第十幻想曲》（TWV 40:23）第一乐章直接以《急板》（Presto）开篇，4/4 拍，共 509 个音符。全曲以响亮的 D 大调多音和弦、高速跨弦十六分音符以及成对的强弱回声乐句推进。",
    "practiceTips": [
      "折奏三、四音和弦后顺势弹起向前推进，不要拉得沉重粘滞，保持急板冲劲。",
      "快速十六分音符在中弓用小弓幅演奏，手腕放松，确保音头清晰均匀。",
      "成对重复小节明确做出强音与轻巧回声弱音的落差，增加层次感。"
    ],
    "names": {
      "officialZh": "D 大调第十无伴奏幻想曲 TWV 40:23：第一乐章 急板",
      "officialEn": "Fantasia No. 10 in D Major, TWV 40:23: I. Presto",
      "original": "Fantasie Nr. 10 in D-Dur, TWV 40:23: I. Presto",
      "originalLang": "German"
    }
  },
  {
    "id": "vcl-telemann-fantasia-11-un-poco-vivace",
    "slug": "telemann-fantasia-11-twv40-24-un-poco-vivace-violin",
    "instrument": "violin",
    "titleZh": "F 大调第十一无伴奏幻想曲 TWV 40:24：第一乐章 稍活板",
    "titleEn": "Fantasia No. 11 in F Major, TWV 40:24: I. Un poco vivace",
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
    "description": "泰勒曼《第十一无伴奏小提琴幻想曲》TWV 40:24 第一乐章《稍活板》，F 大调 2/4 拍，459 个音符。",
    "techniqueFocus": [
      "F 大调纯律双音",
      "稍活板柔和分连弓",
      "隐伏低音托起旋律"
    ],
    "accentColor": "#0d9488",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-telemann-fantasia-11-un-poco-vivace.json",
    "maxPolyphony": 3,
    "chordCount": 33,
    "sourceRepo": "bel28kent/telemann",
    "popularityScore": 84,
    "year": "1735",
    "eraOrStyle": "巴洛克田园华丽幻想曲 · Pastoral Galant Fantasia",
    "detailedIntro": "《F 大调第十一幻想曲》（TWV 40:24）第一乐章标为“Un poco vivace”（稍活板），2/4 拍，共 459 个音符。乐曲没有过度密集的炫技压力，而是借助自然的三度、六度双音与流畅的跨弦琶音展开舒缓怡人的室内乐线条。",
    "practiceTips": [
      "掌握“稍活板”的速度分寸，轻快从容不匆忙，给双音共鸣留出足够时间。",
      "留意 F 大调中空弦 E（导音）与低 1 指 F、降 B 之间的半音贴合度。",
      "跨弦分解和弦走句保持弓毛贴弦圆滑，让隐伏低音自然托起高音旋律。"
    ],
    "names": {
      "officialZh": "F 大调第十一无伴奏幻想曲 TWV 40:24：第一乐章 稍活板",
      "officialEn": "Fantasia No. 11 in F Major, TWV 40:24: I. Un poco vivace",
      "original": "Fantasie Nr. 11 in F-Dur, TWV 40:24: I. Un poco vivace",
      "originalLang": "German"
    }
  },
  {
    "id": "vcl-telemann-fantasia-12-moderato",
    "slug": "telemann-fantasia-12-twv40-25-moderato-violin",
    "instrument": "violin",
    "titleZh": "a 小调第十二无伴奏幻想曲 TWV 40:25：第一乐章 中板",
    "titleEn": "Fantasia No. 12 in A Minor, TWV 40:25: I. Moderato",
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
    "description": "泰勒曼《第十二无伴奏小提琴幻想曲》TWV 40:25 第一乐章《中板》，a 小调 3/4 拍，309 个音符。",
    "techniqueFocus": [
      "波兰舞曲切分韵味",
      "双三音和弦内声部",
      "中板核心音色控制"
    ],
    "accentColor": "#115e59",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-telemann-fantasia-12-moderato.json",
    "maxPolyphony": 4,
    "chordCount": 51,
    "sourceRepo": "bel28kent/telemann",
    "popularityScore": 86,
    "year": "1735",
    "eraOrStyle": "巴洛克压轴复调幻想曲 · Contrapuntal Solo Fantasia",
    "detailedIntro": "作为 1735 年《十二首无伴奏幻想曲》的最后一首，《a 小调第十二幻想曲》（TWV 40:25）第一乐章《中板》为 3/4 拍，共 309 个音符。乐曲融入了泰勒曼常用的波兰民间舞曲切分节奏，并与 a 小调双音、三音和弦紧密结合。",
    "practiceTips": [
      "捕捉类似波洛奈兹舞曲的第二拍或弱位重音，用柔韧弓速推力表现舞曲节奏。",
      "借 a 小调四根自然空弦泛音校准纯五度与小三度双音音准。",
      "单声部与双声部交替时保持音色连贯，让第二声部自然浮现而非突兀砸入。"
    ],
    "names": {
      "officialZh": "a 小调第十二无伴奏幻想曲 TWV 40:25：第一乐章 中板",
      "officialEn": "Fantasia No. 12 in A Minor, TWV 40:25: I. Moderato",
      "original": "Fantasie Nr. 12 in a-Moll, TWV 40:25: I. Moderato",
      "originalLang": "German"
    }
  },
  {
    "id": "vcl-pachelbel-canon",
    "slug": "pachelbel-canon-violin",
    "instrument": "violin",
    "titleZh": "D 大调卡农（Canon in D）",
    "titleEn": "Canon in D Major, P. 37",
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
    "description": "帕赫贝尔约 1694 年《D 大调卡农》P. 37 原谱第一小提琴完整声部，4/4 拍，593 个音符，含全部 28 段变奏。",
    "techniqueFocus": [
      "十六分音符跑动",
      "一至三把位换把",
      "跨弦分解琶音"
    ],
    "accentColor": "#d97706",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-pachelbel-canon.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 100,
    "year": "ca. 1694",
    "eraOrStyle": "巴洛克固定低音卡农不朽名篇 · Iconic Baroque Ground-Bass Canon",
    "detailedIntro": "约翰·帕赫贝尔的《D 大调三小提琴与通奏低音卡农》（P. 37）在两小节八个低音的固定和声循环（D—A—Bm—F♯m—G—D—G—A）上展开 28 段严格卡农变奏。本谱收录完整第一小提琴（Violino I）声部（593 个音符），完整包含开篇长音、中段三十二分音符音阶与分解琶音变奏、后段切分对话以及稳重尾声。",
    "practiceTips": [
      "全曲核心是稳住统一底拍：开篇长音不要拉得太慢，为中段三十二分音符留出清晰空间。",
      "进入三十二分音符分解和弦与音阶段时收小弓幅至中弓区，左手轻快起落。",
      "后半段带十六分休止符的切分变奏须数准空拍，用轻巧提弓做好呼吸衔接。"
    ],
    "names": {
      "officialZh": "D 大调卡农（Canon in D）",
      "officialEn": "Canon in D Major, P. 37",
      "original": "Kanon und Gigue in D-Dur, P. 37",
      "originalLang": "German"
    }
  },
  {
    "id": "vcl-corelli-christmas-concerto-allegro",
    "slug": "corelli-christmas-concerto-op6-8-allegro-violin",
    "instrument": "violin",
    "titleZh": "圣诞协奏曲（g 小调大协奏曲 Op. 6 No. 8 第二乐章）",
    "titleEn": "Christmas Concerto (Concerto Grosso in G Minor, Op. 6 No. 8: II. Allegro)",
    "composer": "阿尔坎杰罗·科雷利 Arcangelo Corelli",
    "category": "classical",
    "difficulty": 6,
    "difficultyLabel": "6 级",
    "bpm": 176,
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
    "description": "科雷利《圣诞协奏曲》（g 小调大协奏曲 Op. 6 No. 8）第二乐章《快板》，4/4 拍，246 个音符。",
    "techniqueFocus": [
      "意大利中弓分弓",
      "五度循环渐强渐弱",
      "一至三把位换把"
    ],
    "accentColor": "#b45309",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-corelli-christmas-concerto-allegro.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 88,
    "year": "ca. 1690 / pub. 1714",
    "eraOrStyle": "意大利巴洛克大协奏曲经典 · Italian Baroque Concerto Grosso",
    "detailedIntro": "科雷利题献“为圣诞之夜而作”的《g 小调第八大协奏曲》（Op. 6 No. 8，1714 年出版）是巴洛克弦乐代表作。第二乐章《快板》为 4/4 拍（246 个音符），第一独奏小提琴以紧凑的八分与十六分音符走句推进，广泛运用五度循环模进。",
    "practiceTips": [
      "用结实且富有弹性的中弓分弓拉出清楚音头，避免弓毛浮在弦面发虚。",
      "配合五度循环模进做阶梯式渐强或渐弱，让连续走句具备明确方向感。",
      "校准 g 小调降 B、降 E 与导音升 F，借助空弦 G、D 增强低音共鸣。"
    ],
    "names": {
      "officialZh": "圣诞协奏曲（g 小调大协奏曲 Op. 6 No. 8 第二乐章）",
      "officialEn": "Christmas Concerto (Concerto Grosso in G Minor, Op. 6 No. 8: II. Allegro)",
      "original": "Concerto grosso in sol minore, Op. 6 n. 8: II. Allegro",
      "originalLang": "Italian"
    }
  },
  {
    "id": "vcl-corelli-gigue-polyphonic",
    "slug": "corelli-violin-sonata-giga-polyphonic-violin",
    "instrument": "violin",
    "titleZh": "降 B 大调吉格舞曲",
    "titleEn": "Giga in B-Flat Major",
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
    "description": "科雷利 1700 年《降 B 大调吉格舞曲》，1,042 个音符，密集编织双音与三音和弦对位。",
    "techniqueFocus": [
      "密集双三音和弦",
      "留指与跑动分离",
      "轻快折弓耐力"
    ],
    "accentColor": "#b45309",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-corelli-gigue-polyphonic.json",
    "maxPolyphony": 3,
    "chordCount": 360,
    "sourceRepo": "GCraftsman/pd-score-corpus",
    "popularityScore": 87,
    "year": "1700",
    "eraOrStyle": "意大利巴洛克复调炫技舞曲 · Polyphonic Baroque Violin Giga",
    "detailedIntro": "科雷利 1700 年出版的小提琴作品比巴赫《无伴奏奏鸣曲》早约二十年，已广泛运用多声部双音写法。这首《降 B 大调吉格舞曲》（1,042 个音符）在一把小提琴上密集安排了大量双音与三音和弦，融合跳跃的舞曲脉搏与平行三度、六度及持续音对位。",
    "practiceTips": [
      "面对密集的双音与三音和弦，右手不要死压两弦，以轻快柔顺的弓速擦响双弦。",
      "一声部拉持续长音而另一声部快速跑动时，长音指立稳，跑动指轻按并放松拇指。",
      "先分声部慢练核对降 B 大调平行三度与六度音准，框架稳固后再逐步提速。"
    ],
    "names": {
      "officialZh": "降 B 大调吉格舞曲",
      "officialEn": "Giga in B-Flat Major",
      "original": "Giga in si bemolle maggiore",
      "originalLang": "Italian"
    }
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
    "description": "亨德尔《A 大调小提琴奏鸣曲》Op. 1 No. 3（HWV 361）第二乐章《快板》，4/4 拍，534 个音符。",
    "techniqueFocus": [
      "挺拔宽分弓起奏",
      "A 大调跨弦琶音",
      "中弓弓段自如收放"
    ],
    "accentColor": "#ca8a04",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-handel-hwv361-2-allegro.json",
    "maxPolyphony": 3,
    "chordCount": 16,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 91,
    "year": "ca. 1725",
    "eraOrStyle": "盛期巴洛克小提琴奏鸣曲 · High Baroque Violin Sonata",
    "detailedIntro": "亨德尔《A 大调小提琴奏鸣曲》（HWV 361，Op. 1 No. 3，约 1725 年）是巴洛克小提琴常用曲目。第二乐章《快板》为 4/4 拍（534 个音符，含 16 处双音与三音和弦），以跃动的赋格主题开篇，十六分音符模进横跨四根琴弦，线条明快清楚。",
    "practiceTips": [
      "开篇主题的八分音符用饱满爽朗的宽分弓拉出，随后的十六分音符保持均匀。",
      "跨弦分解和弦模进段落保持右肘平稳移动，利用空弦 A 与 E 增加共鸣。",
      "乐句收束处的三音与双音和弦折奏干脆果断，保持清晰的和声终止。"
    ],
    "names": {
      "officialZh": "A 大调小提琴奏鸣曲 Op. 1 No. 3, HWV 361：第二乐章 快板",
      "officialEn": "Violin Sonata in A Major, Op. 1 No. 3, HWV 361: II. Allegro",
      "original": "Sonata in A Major, Op. 1 No. 3, HWV 361: II. Allegro",
      "originalLang": "English"
    }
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
    "description": "亨德尔《F 大调小提琴奏鸣曲》Op. 1 No. 12（HWV 370）第一乐章《柔板》，3/4 拍，427 个音符。",
    "techniqueFocus": [
      "慢速歌唱长线条",
      "附点与装饰音分拍",
      "一至三把位换把"
    ],
    "accentColor": "#ca8a04",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-handel-hwv370-1-adagio.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 88,
    "year": "ca. 1730",
    "eraOrStyle": "巴洛克歌剧风抒情奏鸣曲 · Cantabile Baroque Sonata",
    "detailedIntro": "《F 大调小提琴奏鸣曲》（HWV 370，Op. 1 No. 12，约 1730 年）是小提琴中高级教学与音乐会常用曲目。第一乐章《柔板》为 3/4 拍，共 427 个音符，结合庄重的附点宣叙乐句与流畅的长弧线歌唱，体现亨德尔典型的歌剧咏叹风格。",
    "practiceTips": [
      "下弓沉稳饱满，换弓边缘柔顺连贯，保持长乐句不断气。",
      "附点后的短促十六分与三十二分装饰音自然顺拍带出，避免抢拍。",
      "留意 F 大调中降 B 与空弦 A、D 的音程关系，配以适度柔和的揉弦。"
    ],
    "names": {
      "officialZh": "F 大调小提琴奏鸣曲 Op. 1 No. 12, HWV 370：第一乐章 柔板",
      "officialEn": "Violin Sonata in F Major, Op. 1 No. 12, HWV 370: I. Adagio",
      "original": "Sonata in F Major, Op. 1 No. 12, HWV 370: I. Adagio",
      "originalLang": "English"
    }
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
    "description": "亨德尔 1733 年《d 小调萨拉班德舞曲》HWV 437，3/2 拍，110 个音符，因电影《巴里·林登》配乐广为人知。",
    "techniqueFocus": [
      "第二拍重音步态",
      "低中弦长弓发音",
      "变奏力度层次递增"
    ],
    "accentColor": "#991b1b",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-handel-sarabande-hwv437.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "GCraftsman/pd-score-corpus",
    "popularityScore": 94,
    "year": "1733",
    "eraOrStyle": "巴洛克庄严舞曲经典 · Iconic Baroque Sarabande",
    "detailedIntro": "《d 小调萨拉班德舞曲》源自亨德尔 1733 年键盘组曲 HWV 437，采用简练的三拍子福利亚（Folia）式和声骨架，后因电影《巴里·林登》配乐而广为人知。本谱收录小提琴主奏声部（110 个音符），通过对称乐句的反复推进逐步增强力度与共鸣。",
    "practiceTips": [
      "每小节第二拍长音作为重心，用稳健弓速推开，第三拍留出清晰的呼吸停顿。",
      "前段在靠近指板处用克制弱音演奏，后段变奏逐步靠近琴码拉出浑厚强音。",
      "校准 d 小调降 B 与升 C 导音的音高倾向，借助空弦 D、A 丰富泛音。"
    ],
    "names": {
      "officialZh": "d 小调萨拉班德舞曲 HWV 437",
      "officialEn": "Sarabande in D Minor, HWV 437",
      "original": "Suite in d-Moll, HWV 437: Sarabande",
      "originalLang": "German"
    }
  },
  {
    "id": "vcl-vivaldi-spring-1",
    "slug": "vivaldi-spring-violin",
    "instrument": "violin",
    "titleZh": "四季·春（E 大调 Op. 8 No. 1 第一乐章 快板）",
    "titleEn": "The Four Seasons: Spring, Op. 8 No. 1, RV 269: I. Allegro",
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
    "description": "维瓦尔第 1725 年《四季·春》Op. 8 No. 1 第一乐章《快板》，E 大调 4/4 拍，820 个独奏音符。",
    "techniqueFocus": [
      "分弓强弱对比",
      "颤音与双音",
      "三十二分音符急句"
    ],
    "accentColor": "#16a34a",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-vivaldi-spring-1.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 100,
    "year": "ca. 1720 / pub. 1725",
    "eraOrStyle": "巴洛克标题小提琴协奏曲巅峰 · Iconic Baroque Program Concerto",
    "detailedIntro": "《E 大调第一协奏曲“春”》（RV 269）为维瓦尔第 1725 年出版《和声与创意的尝试》（Op. 8）开卷之作，谱上附有十四行诗标题。第一乐章《快板》围绕全奏回旋主题展开，独奏小提琴先后模仿鸟鸣高音颤音、溪流十六分音符连弓与雷电三十二分音符走句。本谱收录独奏小提琴完整声部，共 820 个音符。",
    "practiceTips": [
      "开篇主题第二遍重复时立刻退至指板侧弱奏，做出鲜明的强奏与回声对比。",
      "鸟鸣独奏插段位于 E 弦高把位，左手垂直轻快落指，右手用中上弓极小弓幅奏出清脆颗粒。",
      "低弦三十二分音符急句切入高把位琶音时保持手腕松活，果断切换大臂弦平面。"
    ],
    "names": {
      "officialZh": "四季·春（E 大调 Op. 8 No. 1 第一乐章 快板）",
      "officialEn": "The Four Seasons: Spring, Op. 8 No. 1, RV 269: I. Allegro",
      "original": "Le quattro stagioni: La primavera, Op. 8 n. 1, RV 269: I. Allegro",
      "originalLang": "Italian"
    }
  },
  {
    "id": "vcl-vivaldi-spring-2",
    "slug": "vivaldi-four-seasons-spring-2-largo-violin",
    "instrument": "violin",
    "titleZh": "四季·春（E 大调 Op. 8 No. 1 第二乐章 广板）",
    "titleEn": "The Four Seasons: Spring, Op. 8 No. 1, RV 269: II. Largo",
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
    "description": "维瓦尔第《四季·春》Op. 8 No. 1 第二乐章《广板》，升 c 小调 3/4 拍，85 个独奏音符。",
    "techniqueFocus": [
      "四升号慢速长线条",
      "3/4 拍附点换弓",
      "极弱音清晰发音"
    ],
    "accentColor": "#15803d",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-vivaldi-spring-2.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 90,
    "year": "ca. 1720 / pub. 1725",
    "eraOrStyle": "巴洛克田园牧歌慢乐章 · Pastoral Baroque Largo",
    "detailedIntro": "《四季·春》第二乐章转入升 c 小调，标记“Largo e pianissimo sempre”（广板且始终极弱），描绘牧羊人在草地上休憩。在乐队轻柔伴奏衬托下，独奏小提琴以 85 个精炼音符演奏舒缓的附点与延留音歌唱旋律。",
    "practiceTips": [
      "用平缓放松的长弓轻贴弦面推进，维持“始终极弱”的安静音量。",
      "附点四分音符与跨小节延留长音保持连贯气息，避免逐小节停弓断句。",
      "校准升 c 小调升 B 导音与升 C 主音的半音距离，配合柔和窄幅揉弦。"
    ],
    "names": {
      "officialZh": "四季·春（E 大调 Op. 8 No. 1 第二乐章 广板）",
      "officialEn": "The Four Seasons: Spring, Op. 8 No. 1, RV 269: II. Largo",
      "original": "Le quattro stagioni: La primavera, Op. 8 n. 1, RV 269: II. Largo",
      "originalLang": "Italian"
    }
  },
  {
    "id": "vcl-vivaldi-spring-3",
    "slug": "vivaldi-four-seasons-spring-3-danza-pastorale-violin",
    "instrument": "violin",
    "titleZh": "四季·春（E 大调 Op. 8 No. 1 第三乐章 快板）",
    "titleEn": "The Four Seasons: Spring, Op. 8 No. 1, RV 269: III. Allegro (Danza pastorale)",
    "composer": "安东尼奥·维瓦尔第 Antonio Vivaldi",
    "category": "classical",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 126,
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
    "description": "维瓦尔第《四季·春》Op. 8 No. 1 第三乐章《快板》（田园舞曲），E 大调 12/8 拍，794 个音符。",
    "techniqueFocus": [
      "12/8 拍附点律动",
      "空弦持续双音平衡",
      "小调插段连弓对比"
    ],
    "accentColor": "#16a34a",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-vivaldi-spring-3.json",
    "maxPolyphony": 2,
    "chordCount": 24,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 93,
    "year": "ca. 1720 / pub. 1725",
    "eraOrStyle": "巴洛克风笛田园终曲 · Pastoral Bagpipe Finale",
    "detailedIntro": "《四季·春》第三乐章标记为《田园舞曲》（Danza pastorale），E 大调 12/8 拍，独奏小提琴共 794 个音符，含 24 处双音。乐曲模仿乡村风笛的五度持续音织体，包含空弦持续双音段落以及转入小调的抒情插段。",
    "practiceTips": [
      "按 12/8 拍每小节四大拍的自然摇摆运弓，长短交替保持轻快弹性。",
      "演奏带持续空弦的双音时按指立直避开邻弦，维持双弦贴弓均匀。",
      "中段转入小调连弓乐句时立刻柔化触弦，重返 E 大调后再恢复明朗音色。"
    ],
    "names": {
      "officialZh": "四季·春（E 大调 Op. 8 No. 1 第三乐章 快板）",
      "officialEn": "The Four Seasons: Spring, Op. 8 No. 1, RV 269: III. Allegro (Danza pastorale)",
      "original": "Le quattro stagioni: La primavera, Op. 8 n. 1, RV 269: III. Allegro (Danza pastorale)",
      "originalLang": "Italian"
    }
  },
  {
    "id": "vcl-vivaldi-summer-1",
    "slug": "vivaldi-four-seasons-summer-1-allegro-non-molto-violin",
    "instrument": "violin",
    "titleZh": "四季·夏（g 小调 Op. 8 No. 2 第一乐章 快板）",
    "titleEn": "The Four Seasons: Summer, Op. 8 No. 2, RV 315: I. Allegro non molto",
    "composer": "安东尼奥·维瓦尔第 Antonio Vivaldi",
    "category": "classical",
    "difficulty": 9,
    "difficultyLabel": "9 级",
    "bpm": 66,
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
    "description": "维瓦尔第 1725 年《四季·夏》Op. 8 No. 2 第一乐章，g 小调 3/8 拍，1,230 个独奏音符。",
    "techniqueFocus": [
      "慢快节奏骤然切换",
      "拟声跳进华彩技巧",
      "三十二分音符急奏"
    ],
    "accentColor": "#dc2626",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-vivaldi-summer-1.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 95,
    "year": "ca. 1720 / pub. 1725",
    "eraOrStyle": "巴洛克戏剧性标题协奏曲 · Dramatic Baroque Program Concerto",
    "detailedIntro": "《四季·夏》（Op. 8 No. 2，RV 315）第一乐章为 g 小调 3/8 拍，独奏声部共 1,230 个音符。乐曲先以慵懒断续的八分音符开篇，随后独奏小提琴模仿布谷鸟、斑鸠与金翅雀啼鸣，并突然切入描写北风袭来的快速三十二分音符段落。",
    "practiceTips": [
      "开篇断续乐句用极轻柔松弛的触弦，为随后的急板爆发留出充足动态余量。",
      "布谷鸟重复跨弦跳音时保持右腕弹性稳定，左手两指预先按好把位。",
      "北风三十二分音符段靠近琴码用紧凑小弓幅演奏，保证快跑清晰穿透。"
    ],
    "names": {
      "officialZh": "四季·夏（g 小调 Op. 8 No. 2 第一乐章 快板）",
      "officialEn": "The Four Seasons: Summer, Op. 8 No. 2, RV 315: I. Allegro non molto",
      "original": "Le quattro stagioni: L'estate, Op. 8 n. 2, RV 315: I. Allegro non molto",
      "originalLang": "Italian"
    }
  },
  {
    "id": "vcl-vivaldi-summer-2",
    "slug": "vivaldi-four-seasons-summer-2-adagio-violin",
    "instrument": "violin",
    "titleZh": "四季·夏（g 小调 Op. 8 No. 2 第二乐章 柔板—急板）",
    "titleEn": "The Four Seasons: Summer, Op. 8 No. 2, RV 315: II. Adagio – Presto",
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
    "description": "维瓦尔第《四季·夏》Op. 8 No. 2 第二乐章《柔板—急板》，g 小调 4/4 拍，63 个独奏音符。",
    "techniqueFocus": [
      "弱奏长线条保持",
      "半音下行附点揉弦",
      "半终止休止衔接"
    ],
    "accentColor": "#b91c1c",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-vivaldi-summer-2.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 89,
    "year": "ca. 1720 / pub. 1725",
    "eraOrStyle": "巴洛克明暗戏剧慢乐章 · Chiaroscuro Baroque Adagio",
    "detailedIntro": "《四季·夏》第二乐章描绘暴风雨前的闷热夏夜，乐队急板强音震音模拟远处闷雷，独奏小提琴则在四次雷鸣间隙演奏 63 个音符组成的 g 小调歌唱旋律，结尾停在属和弦半终止，引出第三乐章。",
    "practiceTips": [
      "独奏长音与附点下行旋律保持极弱而凝聚的音色，与乐队雷声形成反差。",
      "每次被打断前的尾音不要松懈，带着紧凑呼吸进入休止拍。",
      "校准 g 小调降 E 与升 F 之间的音准，突出阴郁的小调色彩。"
    ],
    "names": {
      "officialZh": "四季·夏（g 小调 Op. 8 No. 2 第二乐章 柔板—急板）",
      "officialEn": "The Four Seasons: Summer, Op. 8 No. 2, RV 315: II. Adagio – Presto",
      "original": "Le quattro stagioni: L'estate, Op. 8 n. 2, RV 315: II. Adagio – Presto",
      "originalLang": "Italian"
    }
  },
  {
    "id": "vcl-vivaldi-summer-3",
    "slug": "vivaldi-four-seasons-summer-3-presto-storm-violin",
    "instrument": "violin",
    "titleZh": "四季·夏（g 小调 Op. 8 No. 2 第三乐章 急板）",
    "titleEn": "The Four Seasons: Summer, Op. 8 No. 2, RV 315: III. Presto",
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
    "description": "维瓦尔第《四季·夏》Op. 8 No. 2 第三乐章《急板》，g 小调 3/4 拍，1,400 个高速十六分音符与和弦。",
    "techniqueFocus": [
      "高速同音分弓耐力",
      "跨弦减七分解琶音",
      "高把位急板强音"
    ],
    "accentColor": "#dc2626",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-vivaldi-summer-3.json",
    "maxPolyphony": 3,
    "chordCount": 9,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 99,
    "year": "ca. 1720 / pub. 1725",
    "eraOrStyle": "巴洛克顶级炫技风暴终章 · Virtuoso Baroque Storm Finale",
    "detailedIntro": "《四季·夏》第三乐章标记为“Tempo impetuoso d'estate”（夏日狂暴气候），g 小调 3/4 拍，独奏小提琴共 1,400 个音符。全曲几乎由不间断的十六分音符组成，涵盖低音 G 弦同音急奏、快速下行音阶、跨四弦分解琶音与多音和弦。",
    "practiceTips": [
      "同音十六分音符急奏时保持大臂松沉，力量集中于前臂与手腕的小幅摆动，贴近琴码拉出颗粒感。",
      "跨弦琶音段先用慢速双音固定左手框架，确保高速过弦时指位不乱。",
      "清晰点出每小节第一拍重音，借助节拍支点稳定速度防止抢拍。"
    ],
    "names": {
      "officialZh": "四季·夏（g 小调 Op. 8 No. 2 第三乐章 急板）",
      "officialEn": "The Four Seasons: Summer, Op. 8 No. 2, RV 315: III. Presto",
      "original": "Le quattro stagioni: L'estate, Op. 8 n. 2, RV 315: III. Presto",
      "originalLang": "Italian"
    }
  },
  {
    "id": "vcl-vivaldi-autumn-1",
    "slug": "vivaldi-four-seasons-autumn-1-allegro-violin",
    "instrument": "violin",
    "titleZh": "四季·秋（F 大调 Op. 8 No. 3 第一乐章 快板）",
    "titleEn": "The Four Seasons: Autumn, Op. 8 No. 3, RV 293: I. Allegro",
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
    "description": "维瓦尔第 1725 年《四季·秋》Op. 8 No. 3 第一乐章《快板》，F 大调 4/4 拍，990 个音符，含 80 处双音。",
    "techniqueFocus": [
      "平行三度双音分弓",
      "音阶滑落变速控制",
      "急缓瞬间力度切换"
    ],
    "accentColor": "#ea580c",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-vivaldi-autumn-1.json",
    "maxPolyphony": 2,
    "chordCount": 80,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 93,
    "year": "ca. 1720 / pub. 1725",
    "eraOrStyle": "巴洛克丰收欢庆协奏曲 · Festive Baroque Harvest Concerto",
    "detailedIntro": "《四季·秋》（Op. 8 No. 3，RV 293）第一乐章为 F 大调 4/4 拍，独奏小提琴共 990 个音符，包含 80 处三度双音与和弦。乐章前半段描写丰收舞曲，中后段通过大跨度音阶与不规则节奏模拟微醺步态，末尾转入安静慢板收束。",
    "practiceTips": [
      "开篇平行三度双音提前双指同时按实，用中下弓短促有弹性的分弓演奏。",
      "大跨度上下行音阶走句先慢练理清把位接力点，保持高速颗粒清晰。",
      "尾声切入 Adagio 慢句时立即卸去弓压，改用极轻的长连弓完成转折。"
    ],
    "names": {
      "officialZh": "四季·秋（F 大调 Op. 8 No. 3 第一乐章 快板）",
      "officialEn": "The Four Seasons: Autumn, Op. 8 No. 3, RV 293: I. Allegro",
      "original": "Le quattro stagioni: L'autunno, Op. 8 n. 3, RV 293: I. Allegro",
      "originalLang": "Italian"
    }
  },
  {
    "id": "vcl-vivaldi-autumn-3",
    "slug": "vivaldi-four-seasons-autumn-3-hunt-violin",
    "instrument": "violin",
    "titleZh": "四季·秋（F 大调 Op. 8 No. 3 第三乐章 快板）",
    "titleEn": "The Four Seasons: Autumn, Op. 8 No. 3, RV 293: III. Allegro",
    "composer": "安东尼奥·维瓦尔第 Antonio Vivaldi",
    "category": "classical",
    "difficulty": 9,
    "difficultyLabel": "9 级",
    "bpm": 78,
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
    "description": "维瓦尔第《四季·秋》Op. 8 No. 3 第三乐章《快板》（秋猎），F 大调 3/8 拍，886 个音符，含 113 处双音与和弦。",
    "techniqueFocus": [
      "猎号附点双音运弓",
      "三六度与五度框架",
      "高速三连音换把"
    ],
    "accentColor": "#ea580c",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-vivaldi-autumn-3.json",
    "maxPolyphony": 4,
    "chordCount": 113,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 92,
    "year": "ca. 1720 / pub. 1725",
    "eraOrStyle": "巴洛克狩猎双音终曲 · Baroque Hunting Concerto Finale",
    "detailedIntro": "《四季·秋》第三乐章《秋猎》（La caccia）为 F 大调 3/8 拍，独奏小提琴共 886 个音符，包含 113 处双音、三音与四音和弦。乐曲交替呈现模仿猎号的附点双音全奏主题与模拟追逐的独奏三连音、跨弦走句。",
    "practiceTips": [
      "连续附点双音借下半弓平衡点的弹性演奏，附点干脆、短音轻巧勾回。",
      "纯五度双音一指横按时保持触弦角度居中，确保两弦共鸣纯净。",
      "追逐段落用紧凑的中弓擦奏，与猎号主题拉开速度和音量反差。"
    ],
    "names": {
      "officialZh": "四季·秋（F 大调 Op. 8 No. 3 第三乐章 快板）",
      "officialEn": "The Four Seasons: Autumn, Op. 8 No. 3, RV 293: III. Allegro",
      "original": "Le quattro stagioni: L'autunno, Op. 8 n. 3, RV 293: III. Allegro",
      "originalLang": "Italian"
    }
  },
  {
    "id": "vcl-vivaldi-winter-1",
    "slug": "vivaldi-four-seasons-winter-1-allegro-non-molto-violin",
    "instrument": "violin",
    "titleZh": "四季·冬（f 小调 Op. 8 No. 4 第一乐章 快板）",
    "titleEn": "The Four Seasons: Winter, Op. 8 No. 4, RV 297: I. Allegro non molto",
    "composer": "安东尼奥·维瓦尔第 Antonio Vivaldi",
    "category": "classical",
    "difficulty": 9,
    "difficultyLabel": "9 级",
    "bpm": 74,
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
    "description": "维瓦尔第 1725 年《四季·冬》Op. 8 No. 4 第一乐章，f 小调 4/4 拍，1,027 个音符，含 38 处双音与和弦。",
    "techniqueFocus": [
      "近琴码双音脉冲",
      "三十二分音符琶音",
      "四降号半音指距"
    ],
    "accentColor": "#0284c7",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-vivaldi-winter-1.json",
    "maxPolyphony": 2,
    "chordCount": 38,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 99,
    "year": "ca. 1720 / pub. 1725",
    "eraOrStyle": "巴洛克冰雪戏剧协奏曲名篇 · Iconic Baroque Winter Concerto",
    "detailedIntro": "《四季·冬》（Op. 8 No. 4，RV 297）第一乐章为四降号 f 小调 4/4 拍，独奏小提琴共 1,027 个音符，包含 38 处双音与和弦。乐章开篇以连续八分音符不协和双音逐层叠入，随后展开独奏三十二分音符分解琶音与同音高频震音段落。",
    "practiceTips": [
      "开篇连续八分音符双音可将触弦点靠近琴码，拉出冷峻锐利的音响与渐强感。",
      "三十二分音符独奏华彩先锁死四分音符底拍，左手预先摆稳小调分解和弦框架。",
      "尾段极弱高频同音震音移至中上弓，依靠手腕轻快微颤保持均匀。"
    ],
    "names": {
      "officialZh": "四季·冬（f 小调 Op. 8 No. 4 第一乐章 快板）",
      "officialEn": "The Four Seasons: Winter, Op. 8 No. 4, RV 297: I. Allegro non molto",
      "original": "Le quattro stagioni: L'inverno, Op. 8 n. 4, RV 297: I. Allegro non molto",
      "originalLang": "Italian"
    }
  },
  {
    "id": "vcl-vivaldi-winter-2",
    "slug": "vivaldi-four-seasons-winter-2-largo-violin",
    "instrument": "violin",
    "titleZh": "四季·冬（f 小调 Op. 8 No. 4 第二乐章 广板）",
    "titleEn": "The Four Seasons: Winter, Op. 8 No. 4, RV 297: II. Largo",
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
    "description": "维瓦尔第《四季·冬》Op. 8 No. 4 第二乐章《广板》，降 E 大调 4/4 拍，151 个独奏音符。",
    "techniqueFocus": [
      "降 E 调连弓歌唱",
      "六八度大跳顺滑换把",
      "温暖连续揉弦"
    ],
    "accentColor": "#0369a1",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-vivaldi-winter-2.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 96,
    "year": "ca. 1720 / pub. 1725",
    "eraOrStyle": "巴洛克温暖壁炉抒情名曲 · Beloved Baroque Fireside Largo",
    "detailedIntro": "《四季·冬》第二乐章《广板》转入温暖的三降号降 E 大调，描绘窗外冬雨、室内壁炉旁的安宁场景。乐队以轻巧拨弦模仿雨滴，独奏小提琴以 151 个歌唱音符铺展舒缓的宽广旋律。",
    "practiceTips": [
      "使用平缓悠长的弓速与柔和揉弦，展现降 E 大调温厚的音色，与首乐章形成反差。",
      "向上六度、八度大跳前放松右腕平滑换弦，让高音衔接柔和不突兀。",
      "结尾长音渐弱时稳住弓毛贴弦直至最后一个音自然收尽。"
    ],
    "names": {
      "officialZh": "四季·冬（f 小调 Op. 8 No. 4 第二乐章 广板）",
      "officialEn": "The Four Seasons: Winter, Op. 8 No. 4, RV 297: II. Largo",
      "original": "Le quattro stagioni: L'inverno, Op. 8 n. 4, RV 297: II. Largo",
      "originalLang": "Italian"
    }
  },
  {
    "id": "vcl-vivaldi-winter-3",
    "slug": "vivaldi-four-seasons-winter-3-allegro-violin",
    "instrument": "violin",
    "titleZh": "四季·冬（f 小调 Op. 8 No. 4 第三乐章 快板）",
    "titleEn": "The Four Seasons: Winter, Op. 8 No. 4, RV 297: III. Allegro",
    "composer": "安东尼奥·维瓦尔第 Antonio Vivaldi",
    "category": "classical",
    "difficulty": 9,
    "difficultyLabel": "9 级",
    "bpm": 74,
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
    "description": "维瓦尔第《四季·冬》Op. 8 No. 4 第三乐章《快板》，f 小调 3/8 拍，982 个独奏音符。",
    "techniqueFocus": [
      "冰上慢步连弓控制",
      "3/8 拍高速擦弓换把",
      "快慢性格切换"
    ],
    "accentColor": "#0284c7",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-vivaldi-winter-3.json",
    "maxPolyphony": 4,
    "chordCount": 1,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 95,
    "year": "ca. 1720 / pub. 1725",
    "eraOrStyle": "巴洛克压轴狂风终曲 · Dramatic Baroque Cycle Finale",
    "detailedIntro": "《四季·冬》第三乐章《快板》为 f 小调 3/8 拍，共 982 个音符。独奏小提琴在持续低音之上独自轻巧起句，随后穿插快速下行音阶模拟滑倒，中段短暂出现柔和抒情乐句，最后在快速的十六分音符跑动中收束整部《四季》。",
    "practiceTips": [
      "开篇长连弓十六分音符拉得轻巧谨慎，随后的下行音阶保持连贯顺滑。",
      "中段抒情插句立即放柔音色与弓压，与随后的强音疾奏拉开反差。",
      "终段 3/8 拍高速跑动紧盯每小节第一拍重音支点，指尖紧凑直达尾声。"
    ],
    "names": {
      "officialZh": "四季·冬（f 小调 Op. 8 No. 4 第三乐章 快板）",
      "officialEn": "The Four Seasons: Winter, Op. 8 No. 4, RV 297: III. Allegro",
      "original": "Le quattro stagioni: L'inverno, Op. 8 n. 4, RV 297: III. Allegro",
      "originalLang": "Italian"
    }
  },
  {
    "id": "vcl-vivaldi-op3-6-1-allegro",
    "slug": "vivaldi-concerto-a-minor-op3-6-1-allegro-violin",
    "instrument": "violin",
    "titleZh": "a 小调小提琴协奏曲 Op. 3 No. 6：第一乐章 快板",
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
    "description": "维瓦尔第 1711 年《a 小调小提琴协奏曲》Op. 3 No. 6 第一乐章《快板》，4/4 拍，895 个音符。",
    "techniqueFocus": [
      "中弓宽分弓发音",
      "一三把位干净换把",
      "全奏与独奏对比"
    ],
    "accentColor": "#dc2626",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-vivaldi-op3-6-1-allegro.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 96,
    "year": "1711",
    "eraOrStyle": "巴洛克经典教学与音乐会协奏曲 · Classic Baroque Violin Concerto",
    "detailedIntro": "《a 小调第六协奏曲》（RV 356）收录于维瓦尔第 1711 年出版的《和声的灵感》（Op. 3），是世界各地小提琴入门协奏曲的经典教材（铃木第四册核心曲目）。第一乐章《快板》为 4/4 拍，共 895 个音符，结构明晰，适合训练第 1、3 把位衔接与宽分弓。",
    "practiceTips": [
      "开篇八分音符主题先让弓毛咬住琴弦再果断推拉，保持声音扎实不飘。",
      "独奏连续跨弦十六分音符处让左手保留指按稳框架，再由右腕圆润过弦。",
      "第 1 与第 3 把位往返换把时保持手腕平直，左拇指随食指同步滑动。"
    ],
    "names": {
      "officialZh": "a 小调小提琴协奏曲 Op. 3 No. 6：第一乐章 快板",
      "officialEn": "Violin Concerto in A Minor, Op. 3 No. 6, RV 356 (L’estro armonico): I. Allegro",
      "original": "L'estro armonico, Op. 3 n. 6, RV 356: I. Allegro",
      "originalLang": "Italian"
    }
  },
  {
    "id": "vcl-vivaldi-op3-6-3-presto",
    "slug": "vivaldi-concerto-a-minor-op3-6-3-presto-violin",
    "instrument": "violin",
    "titleZh": "a 小调小提琴协奏曲 Op. 3 No. 6：第三乐章 急板",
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
    "description": "维瓦尔第《a 小调小提琴协奏曲》Op. 3 No. 6 第三乐章《急板》，2/4 拍，778 个音符。",
    "techniqueFocus": [
      "短促中弓快速分弓",
      "隔弦大跳右肘预判",
      "一至三把位半音模进"
    ],
    "accentColor": "#dc2626",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-vivaldi-op3-6-3-presto.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 93,
    "year": "1711",
    "eraOrStyle": "巴洛克急板协奏终曲 · Spirited Baroque Concerto Finale",
    "detailedIntro": "维瓦尔第《a 小调协奏曲》（Op. 3 No. 6，RV 356）第三乐章《急板》转为紧凑的 2/4 拍，共 778 个音符。独奏小提琴在全奏回旋主题间穿插跨弦跳进对话与连续十六分音符跑动，着重训练左右手快速同步。",
    "practiceTips": [
      "急板分弓幅度控制在两三寸内，留在中弓灵敏区，避免大弓幅导致脱节。",
      "跳过中间弦的大跨度交替段提前调整右肘高度，避免擦碰闲置弦。",
      "重复乐句做好强奏与弱回声对比，在弱奏处顺势放松右手肌肉。"
    ],
    "names": {
      "officialZh": "a 小调小提琴协奏曲 Op. 3 No. 6：第三乐章 急板",
      "officialEn": "Violin Concerto in A Minor, Op. 3 No. 6, RV 356 (L’estro armonico): III. Presto",
      "original": "L'estro armonico, Op. 3 n. 6, RV 356: III. Presto",
      "originalLang": "Italian"
    }
  },
  {
    "id": "vcl-vivaldi-op3-1-1-allegro",
    "slug": "vivaldi-concerto-d-major-op3-1-1-allegro-violin",
    "instrument": "violin",
    "titleZh": "D 大调协奏曲《和声的灵感》Op. 3 No. 1：第一乐章 快板",
    "titleEn": "Concerto in D Major, Op. 3 No. 1, RV 549 (L’estro armonico): I. Allegro",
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
    "description": "维瓦尔第 1711 年《D 大调协奏曲》Op. 3 No. 1 第一乐章《快板》，4/4 拍，650 个音符。",
    "techniqueFocus": [
      "D 大调音阶号角",
      "空弦衬托跨弦琶音",
      "独奏与全奏呼应"
    ],
    "accentColor": "#d97706",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-vivaldi-op3-1-1-allegro.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 86,
    "year": "1711",
    "eraOrStyle": "威尼斯巴洛克辉煌协奏曲 · Venetian Baroque Concerto",
    "detailedIntro": "《D 大调第一协奏曲》（RV 549）是维瓦尔第 1711 年曲集《和声的灵感》（Op. 3）的开卷作品。第一乐章《快板》为 4/4 拍，收录第一独奏小提琴声部共 650 个音符，包含明朗的音阶上冲与清晰的跨弦十六分音符。",
    "practiceTips": [
      "利用 D 大调与空弦 D、A 天然契合的共鸣，下弓果断清晰。",
      "十六分音符音阶走句抬落指均匀，留意升 F 与升 C 的音准倾向。",
      "独奏段落用轻巧的中上弓短擦奏，与厚实的全奏主题区分层次。"
    ],
    "names": {
      "officialZh": "D 大调协奏曲《和声的灵感》Op. 3 No. 1：第一乐章 快板",
      "officialEn": "Concerto in D Major, Op. 3 No. 1, RV 549 (L’estro armonico): I. Allegro",
      "original": "L'estro armonico, Op. 3 n. 1, RV 549: I. Allegro",
      "originalLang": "Italian"
    }
  },
  {
    "id": "vcl-vivaldi-op3-11-siciliano",
    "slug": "vivaldi-concerto-d-minor-op3-11-siciliano-violin",
    "instrument": "violin",
    "titleZh": "d 小调协奏曲《和声的灵感》Op. 3 No. 11：西西里舞曲",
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
    "description": "维瓦尔第《d 小调协奏曲》Op. 3 No. 11 慢乐章《西西里舞曲》，12/8 拍，134 个音符。",
    "techniqueFocus": [
      "12/8 拍西西里呼吸",
      "大跳音程洁净换把",
      "克制温暖揉弦"
    ],
    "accentColor": "#b91c1c",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-vivaldi-op3-11-siciliano.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "GCraftsman/pd-score-corpus",
    "popularityScore": 90,
    "year": "1711",
    "eraOrStyle": "巴洛克经典抒情西西里牧歌 · Beloved Baroque Siciliano",
    "detailedIntro": "d 小调《西西里舞曲》（RV 565，标记 Largo e spiccato）出自维瓦尔第《和声的灵感》第十一首，巴赫曾将其逐音改编为 d 小调管风琴协奏曲（BWV 596）。本谱收录独奏小提琴声部共 134 个音符，线条简洁而富有表现力。",
    "practiceTips": [
      "按 12/8 拍四组三连拍柔和推进，附点后的十六分音符轻柔带入下一拍。",
      "遇减七度与六度向上大跳时提前放松左肩平稳换把，避免高音突兀。",
      "结尾渐弱收拢弓速，让 d 小调尾音自然减弱至静默。"
    ],
    "names": {
      "officialZh": "d 小调协奏曲《和声的灵感》Op. 3 No. 11：西西里舞曲",
      "officialEn": "Concerto in D Minor, Op. 3 No. 11, RV 565 (L’estro armonico): Largo e spiccato (Siciliano)",
      "original": "L'estro armonico, Op. 3 n. 11, RV 565: Largo e spiccato (Siciliano)",
      "originalLang": "Italian"
    }
  },
  {
    "id": "vcl-vivaldi-op6-1-1-allegro",
    "slug": "vivaldi-concerto-g-minor-op6-1-1-allegro-violin",
    "instrument": "violin",
    "titleZh": "g 小调小提琴协奏曲 Op. 6 No. 1：第一乐章 快板",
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
    "description": "维瓦尔第 1716 年《g 小调小提琴协奏曲》Op. 6 No. 1 第一乐章《快板》，4/4 拍，951 个音符。",
    "techniqueFocus": [
      "g 小调主题重音咬合",
      "跨弦分解和弦换把",
      "原谱强弱光影对比"
    ],
    "accentColor": "#b91c1c",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-vivaldi-op6-1-1-allegro.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "craigsapp/vivaldi-op6",
    "popularityScore": 87,
    "year": "1716",
    "eraOrStyle": "威尼斯盛期巴洛克独奏协奏曲 · Venetian Solo Violin Concerto",
    "detailedIntro": "维瓦尔第 1716 年出版的《Op. 6 六首独奏小提琴协奏曲》写法更为凝练。开篇《g 小调第一协奏曲》（RV 324）第一乐章《快板》共 951 个音符，结合了紧凑的全奏回旋节奏与跨弦独奏跑动，保留原谱清晰的强弱标记。",
    "practiceTips": [
      "依照原谱强弱标记在全奏强音（f）与回声弱句（p）间果断调整弓速与触弦深度。",
      "独奏分解七和弦段落固定左手把位框架，借空弦 G、D 校准音准。",
      "长串十六分音符维持中弓紧凑擦奏，保持节奏笔挺均匀。"
    ],
    "names": {
      "officialZh": "g 小调小提琴协奏曲 Op. 6 No. 1：第一乐章 快板",
      "officialEn": "Violin Concerto in G Minor, Op. 6 No. 1, RV 324: I. Allegro",
      "original": "Concerto per violino in sol minore, Op. 6 n. 1, RV 324: I. Allegro",
      "originalLang": "Italian"
    }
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
    "description": "埃尔加 1888 年创作的《爱的致意》Op. 12，原调 E 大调 2/4 拍，253 个独奏音符。",
    "techniqueFocus": [
      "高把位歌唱揉弦",
      "跨拍切分气息起伏",
      "尾声极弱渐隐收音"
    ],
    "accentColor": "#e11d48",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-elgar-salut-damour.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "Tsung-Ping/Violin-Fingering-Generation",
    "popularityScore": 99,
    "year": "1888",
    "eraOrStyle": "浪漫派经典小提琴小品 · Beloved Romantic Encore",
    "detailedIntro": "1888 年夏天，英国作曲家爱德华·埃尔加将《爱的致意》（Salut d'Amour，Op. 12，原题德文 Liebesgruss）作为订婚礼物献给未婚妻爱丽丝。本谱收录原调 E 大调独奏小提琴完整声部（253 个音符），包含温柔切分主题、G 大调中段与高音区再现段。",
    "practiceTips": [
      "开篇升 G5 可选在 A 弦第 3 把位起奏，音色比 E 弦第一把位更为圆润柔和。",
      "每两小节一次的跨拍延留切分是主题特点，长音中间微渐强、解决音轻收。",
      "换把可带极克制的导引微滑音，切忌拖沓；尾声长音用慢弓平稳渐弱。"
    ],
    "names": {
      "officialZh": "爱的致意 Op. 12",
      "officialEn": "Salut d’Amour (Love’s Greeting), Op. 12",
      "original": "Salut d'Amour, Op. 12",
      "originalLang": "French"
    }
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
    "description": "马斯内 1894 年歌剧《泰伊思》幕间独奏《冥想曲》，原调 D 大调 4/4 拍，323 个音符。",
    "techniqueFocus": [
      "长连弓与高把位揉弦",
      "E 弦高把位大跳音准",
      "中段渐强与弱音再现"
    ],
    "accentColor": "#9333ea",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-massenet-meditation-thais.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "tedmuller.us/Piano/Meditation",
    "popularityScore": 100,
    "year": "1894",
    "eraOrStyle": "法国晚期浪漫派歌剧间奏名曲 · Iconic Romantic Violin Cantilena",
    "detailedIntro": "1894 年巴黎首演的马斯内歌剧《泰伊思》第二幕幕间曲《冥想曲》（Méditation），原为乐队首席小提琴独奏配竖琴与弦乐。本谱收录原调 D 大调独奏小提琴全谱（323 个音符），涵盖开篇高音主题、三连音与半音攀升中段以及高音区静谧再现。",
    "practiceTips": [
      "开篇高音 A5 先用稳健慢弓立住纯净音色，再自然带入温暖连续的揉弦。",
      "向上大跳高把位 F♯6 时提前放松左拇指轻准落位，右手放宽弓速勿硬压。",
      "中段标记“更热情地”处移近琴码推足弓幅，再现部迅速转回轻柔透明的弱音。"
    ],
    "names": {
      "officialZh": "泰伊思冥想曲",
      "officialEn": "Méditation from Thaïs",
      "original": "Méditation de Thaïs",
      "originalLang": "French"
    }
  },
  {
    "id": "vcl-mozart-k525-nachtmusik-1",
    "slug": "mozart-eine-kleine-nachtmusik-k525-1-violin",
    "instrument": "violin",
    "titleZh": "G 大调第十三号小夜曲 K. 525：第一乐章 快板",
    "titleEn": "Serenade No. 13 in G Major, K. 525 (\"Eine kleine Nachtmusik\"): I. Allegro",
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
    "description": "莫扎特 1787 年《G 大调第十三号小夜曲》K. 525 第一乐章第一小提琴声部，4/4 拍，1,380 个音符。",
    "techniqueFocus": [
      "开篇分解和弦槌弓",
      "古典轻跳弓与连弓",
      "休止留白节奏精准"
    ],
    "accentColor": "#2563eb",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-mozart-k525-nachtmusik-1.json",
    "maxPolyphony": 3,
    "chordCount": 49,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 97,
    "year": "1787",
    "eraOrStyle": "维也纳古典派弦乐不朽名作 · Iconic Classical String Serenade",
    "detailedIntro": "《G 大调第十三号弦乐小夜曲》（Eine kleine Nachtmusik，K. 525）完成于 1787 年 8 月维也纳。第一乐章为奏鸣曲式《快板》，本谱收录完整第一小提琴声部（1,380 个音符），包含开篇四度下跃与分解和弦上冲主题、D 大调副部及清晰的展开再现结构。",
    "practiceTips": [
      "开篇四分与八分音符干脆挺拔，严格止音于休止符，不要粘连拖拍。",
      "连续八分音符经过句采用中弓平衡点附近的轻盈跳弓，避免死贴琴弦。",
      "副部主题演奏两音连弓时轻巧提弓收尾，保持清晰的古典分句。"
    ],
    "names": {
      "officialZh": "G 大调第十三号小夜曲 K. 525：第一乐章 快板",
      "officialEn": "Serenade No. 13 in G Major, K. 525 (\"Eine kleine Nachtmusik\"): I. Allegro",
      "original": "Eine kleine Nachtmusik, KV 525: I. Allegro",
      "originalLang": "German"
    }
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
    "description": "莫扎特 1775 年《G 大调第三小提琴协奏曲》K. 216 第一乐章独奏声部，4/4 拍，1,118 个音符。",
    "techniqueFocus": [
      "大三和弦纯净起奏",
      "两音连弓轻盈叹息",
      "快速十六分音阶均匀"
    ],
    "accentColor": "#2563eb",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-mozart-k216-concerto3-1.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "Tsung-Ping/Violin-Fingering-Generation",
    "popularityScore": 95,
    "year": "1775",
    "eraOrStyle": "维也纳古典派小提琴协奏曲经典 · Classical Violin Concerto Masterpiece",
    "detailedIntro": "《G 大调第三小提琴协奏曲》（K. 216）写于 1775 年萨尔茨堡，是莫扎特十九岁创作的五首小提琴协奏曲中极常上演的一部。第一乐章《快板》（独奏声部 1,118 个音符）织体透明、线条规整，常作为乐团考核与比赛规定曲目。",
    "practiceTips": [
      "独奏开篇 G4—D5—G5 大跳主题用舒展无压迫感的弓速拉出，避免浓重滑音。",
      "古典“两音一连”的第二个音顺势轻收微短，体现清楚的句内呼吸。",
      "十六分音符音阶与分解和弦讲究手指起落均等，靠清晰发音而非重压。"
    ],
    "names": {
      "officialZh": "G 大调第三小提琴协奏曲 K. 216：第一乐章 快板",
      "officialEn": "Violin Concerto No. 3 in G Major, K. 216 (\"Strassburg\"): I. Allegro",
      "original": "Violinkonzert Nr. 3 G-Dur, KV 216: I. Allegro",
      "originalLang": "German"
    }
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
    "description": "莫扎特《G 大调第三小提琴协奏曲》K. 216 第三乐章《回旋曲》，3/8 拍，1,084 个独奏音符。",
    "techniqueFocus": [
      "3/8 拍回旋曲轻跳弓",
      "多段速度风格切换",
      "轻巧弱收尾句控制"
    ],
    "accentColor": "#2563eb",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-mozart-k216-concerto3-3.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "Tsung-Ping/Violin-Fingering-Generation",
    "popularityScore": 91,
    "year": "1775",
    "eraOrStyle": "维也纳古典派诙谐回旋终章 · Classical Rondeau Finale",
    "detailedIntro": "莫扎特《G 大调第三小提琴协奏曲》（K. 216）又称“斯特拉斯堡协奏曲”，源于第三乐章《回旋曲》（独奏声部 1,084 个音符）中段嵌入的斯特拉斯堡民间曲调。全曲在 3/8 拍活泼主部之间还穿插了一段庄重的 g 小调行板，最后以轻巧弱音结束。",
    "practiceTips": [
      "3/8 拍回旋主部在中弓用弹性擦跳弓演奏，保持轻盈流畅的推进感。",
      "切入 g 小调行板与斯特拉斯堡民间插段时及时调整揉弦与运弓性格。",
      "结尾几小节遵守原谱轻柔弱收写法，干脆轻盈地收弓。"
    ],
    "names": {
      "officialZh": "G 大调第三小提琴协奏曲 K. 216：第三乐章 回旋曲（快板）",
      "officialEn": "Violin Concerto No. 3 in G Major, K. 216 (\"Strassburg\"): III. Rondeau: Allegro",
      "original": "Violinkonzert Nr. 3 G-Dur, KV 216: III. Rondeau: Allegro",
      "originalLang": "German"
    }
  },
  {
    "id": "vcl-mozart-sonata-k379-allegro",
    "slug": "mozart-violin-sonata-g-minor-k379-allegro-violin",
    "instrument": "violin",
    "titleZh": "G 大调第二十七小提琴奏鸣曲 K. 379：快板",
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
    "description": "莫扎特 1781 年《G 大调第二十七小提琴奏鸣曲》K. 379《快板》乐章，g 小调 3/4 拍，376 个音符。",
    "techniqueFocus": [
      "g 小调突强和弦",
      "附点与连弓反差",
      "小调半音紧凑音准"
    ],
    "accentColor": "#1d4ed8",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-mozart-sonata-k379-allegro.json",
    "maxPolyphony": 3,
    "chordCount": 23,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 88,
    "year": "1781",
    "eraOrStyle": "莫扎特戏剧性小调奏鸣曲 · Dramatic Mozartian Minor Allegro",
    "detailedIntro": "《K. 379 小提琴奏鸣曲》写于 1781 年 4 月莫扎特初到维也纳时期，为首演仓促完成，甚至来不及抄出钢琴谱便凭记忆演奏。继 G 大调引子后爆发的 g 小调《快板》（376 个音符，含 23 处双音与三音和弦）情绪急迫，色彩冷峻鲜明。",
    "practiceTips": [
      "23 处 g 小调多音和弦用果断紧凑的下弓咬弦奏出，突出鲜明的戏剧棱角。",
      "强奏冲锋与突发弱奏半音叹息要在同一小节内迅速切换，避免过渡含糊。",
      "拉准 g 小调导音升 F 与降 E 的倾向关系，保持紧张紧凑的呼吸感。"
    ],
    "names": {
      "officialZh": "G 大调第二十七小提琴奏鸣曲 K. 379：快板",
      "officialEn": "Violin Sonata No. 27 in G Major / G Minor, K. 379: Allegro",
      "original": "Violinsonate G-Dur / g-Moll, KV 379: Allegro",
      "originalLang": "German"
    }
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
    "description": "贝多芬 1801 年《F 大调第五小提琴奏鸣曲「春」》Op. 24 第一乐章，4/4 拍，1,300 个音符。",
    "techniqueFocus": [
      "开篇长旋律连弓",
      "突强切分与伴奏切换",
      "F 大调高把位换把"
    ],
    "accentColor": "#16a34a",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-beethoven-spring-sonata-op24-1.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "Tsung-Ping/Violin-Fingering-Generation",
    "popularityScore": 98,
    "year": "1801",
    "eraOrStyle": "古典主义浪漫曙光名作 · Iconic Classical Violin Sonata",
    "detailedIntro": "《F 大调第五小提琴奏鸣曲》（Op. 24）完成于 1801 年，后世常称为《春之奏鸣曲》。第一乐章《快板》（完整小提琴声部 1,300 个音符）第一拍便由小提琴无前奏直接呈示十小节抒情主题，随后与钢琴交替承担主旋律与流动的十六分音符伴奏。",
    "practiceTips": [
      "开篇 A5 起弓前先默唱速度，柔和入弦，把前十小节连成一个完整的呼吸弧线。",
      "转为连续十六分音符伴奏时主动收轻音量，用中弓流畅连弓衬托钢琴主旋律。",
      "遇到弱拍突强（sf）八分音符用瞬间快速短弓点亮重音，不要死压琴弦。"
    ],
    "names": {
      "officialZh": "F 大调第五小提琴奏鸣曲「春」Op. 24：第一乐章 快板",
      "officialEn": "Violin Sonata No. 5 in F Major, Op. 24 (\"Spring\"): I. Allegro",
      "original": "Violinsonate Nr. 5 F-Dur, Op. 24 („Frühlingssonate“): I. Allegro",
      "originalLang": "German"
    }
  },
  {
    "id": "vcl-beethoven-sonata-op30-1-3-variations",
    "slug": "beethoven-violin-sonata-6-op30-1-variations-violin",
    "instrument": "violin",
    "titleZh": "A 大调第六小提琴奏鸣曲 Op. 30 No. 1：第三乐章 主题与变奏",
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
    "description": "贝多芬 1802 年《A 大调第六小提琴奏鸣曲》Op. 30 No. 1 第三乐章《主题与变奏》，2/2 拍，1,134 个音符。",
    "techniqueFocus": [
      "变奏段落性格转换",
      "一至五把位流畅换把",
      "6/8 拍尾声跳分弓"
    ],
    "accentColor": "#2563eb",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-beethoven-sonata-op30-1-3-variations.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "Tsung-Ping/Violin-Fingering-Generation",
    "popularityScore": 87,
    "year": "1802",
    "eraOrStyle": "贝多芬古典变奏曲杰作 · Beethovenian Variation Finale",
    "detailedIntro": "《A 大调第六小提琴奏鸣曲》（Op. 30 No. 1）写于 1802 年，题献给俄国沙皇亚历山大一世。第三乐章《主题与变奏》（1,134 个音符）以简朴的 2/2 拍主题为起点，依次展开三连音、十六分音符跑动与 a 小调等性格变奏，最后转入 6/8 拍快板尾声。",
    "practiceTips": [
      "呈示主题时用朴素平稳的长弓立住 2/2 拍脉搏，为后续变奏提供速度参照。",
      "三连音与十六分音符变奏保持左手手指均匀松活，借助 A、E 空弦校准音准。",
      "终段切入 6/8 拍快板后及时调整右腕弹性，拉出轻快的跳跃分弓。"
    ],
    "names": {
      "officialZh": "A 大调第六小提琴奏鸣曲 Op. 30 No. 1：第三乐章 主题与变奏",
      "officialEn": "Violin Sonata No. 6 in A Major, Op. 30 No. 1: III. Allegretto con variazioni",
      "original": "Violinsonate Nr. 6 A-Dur, Op. 30 Nr. 1: III. Allegretto con variazioni",
      "originalLang": "German"
    }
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
    "bpm": 220,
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
    "description": "贝多芬 1803 年《克莱采尔奏鸣曲》Op. 47 第一乐章《柔板—急板》，2,894 个音符，含 115 处双音与和弦。",
    "techniqueFocus": [
      "无伴奏四弦和弦引子",
      "急板爆裂分弓耐力",
      "快慢主题强弱对比"
    ],
    "accentColor": "#991b1b",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-beethoven-kreutzer-op47-1.json",
    "maxPolyphony": 4,
    "chordCount": 115,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 99,
    "year": "1803",
    "eraOrStyle": "协奏曲风英雄奏鸣曲巅峰 · Monumental Virtuoso Sonata",
    "detailedIntro": "《A 大调第九小提琴奏鸣曲》（Op. 47，题献克莱采尔）写于 1803 年，贝多芬在扉页注明采用近乎协奏曲的竞奏风格。第一乐章（2,894 个音符，含 115 处双音与三、四音和弦）以小提琴无伴奏的 A 大调柱式和弦引子开篇，随后转入紧张激烈的 a 小调《急板》。",
    "practiceTips": [
      "开篇无伴奏四弦和弦采用两弦接两弦圆润折开，让顶音饱满延续，切忌砍断。",
      "进入《急板》后紧抓突强休止留白，在弱奏过渡句及时放松右肩节省体力。",
      "第二主题出现时立即卸去攻击性，用平稳纯净的长弓形成清晰反差。"
    ],
    "names": {
      "officialZh": "A 大调第九小提琴奏鸣曲「克莱采尔」Op. 47：第一乐章 柔板—急板",
      "officialEn": "Violin Sonata No. 9 in A Major, Op. 47 (\"Kreutzer\"): I. Adagio sostenuto – Presto",
      "original": "Violinsonate Nr. 9 A-Dur, Op. 47 („Kreutzer-Sonate“): I. Adagio sostenuto – Presto",
      "originalLang": "German"
    }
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
    "bpm": 208,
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
    "description": "贝多芬《克莱采尔奏鸣曲》Op. 47 第三乐章《急板》终曲，A 大调 6/8 拍，2,208 个音符。",
    "techniqueFocus": [
      "6/8 拍跳跃弹性控弓",
      "多音和弦爆发衔接",
      "2/4与6/8拍错位"
    ],
    "accentColor": "#991b1b",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-beethoven-kreutzer-op47-3.json",
    "maxPolyphony": 3,
    "chordCount": 49,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 93,
    "year": "1803",
    "eraOrStyle": "塔兰泰拉风协奏奏鸣曲终章 · Virtuoso Tarantella Finale",
    "detailedIntro": "《克莱采尔奏鸣曲》第三乐章《终曲：急板》原为 Op. 30 No. 1 构思，后移作本曲终曲乐章。全谱 A 大调 6/8 拍，共 2,208 个音符，保留 49 处双音与三音和弦，采用欢快奔驰的塔兰泰拉式舞曲节奏，中后段穿插 2/4 拍节拍转换。",
    "practiceTips": [
      "借弓子平衡点的自然弹性演奏四分加八分音符核心动机，避免拉成粘连连音。",
      "连续八分音符急跑按每小节两大拍组织呼吸，左手贴近指板减少多余抬指。",
      "尾声节拍转换与和弦冲刺处稳住内心拍点，确保速度不失控。"
    ],
    "names": {
      "officialZh": "A 大调第九小提琴奏鸣曲「克莱采尔」Op. 47：第三乐章 终曲（急板）",
      "officialEn": "Violin Sonata No. 9 in A Major, Op. 47 (\"Kreutzer\"): III. Finale: Presto",
      "original": "Violinsonate Nr. 9 A-Dur, Op. 47 („Kreutzer-Sonate“): III. Finale: Presto",
      "originalLang": "German"
    }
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
    "description": "贝多芬约 1802 年《G 大调第一小提琴浪漫曲》Op. 40，4/4 拍，667 个音符，含 66 处双音与和弦。",
    "techniqueFocus": [
      "无伴奏双音纯律音准",
      "双音与单线跑动切换",
      "古典克制揉弦控制"
    ],
    "accentColor": "#1d4ed8",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-beethoven-romance-op40.json",
    "maxPolyphony": 3,
    "chordCount": 66,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 93,
    "year": "ca. 1802",
    "eraOrStyle": "古典主义双音抒情名作 · Classical Polyphonic Violin Romance",
    "detailedIntro": "《G 大调第一浪漫曲》（Op. 40，约 1802 年）是贝多芬两首小提琴浪漫曲之一。全曲直接由独奏小提琴以无伴奏的六度与三度双音主题开篇（全谱 667 个音符，含 66 处双音与三音和弦），随后交替展开轻快的十六分音符装饰走句与小调插部。",
    "practiceTips": [
      "开篇无伴奏双音保持两弦弓压均等、换弓平顺，借空弦 G、D 核对六度与三度纯度。",
      "双音主题后的十六分与三十二分音符单线条拉得轻巧通透，拉开织体层次。",
      "揉弦保持适度克制与端庄，避免过度宽幅晃动破坏古典线条。"
    ],
    "names": {
      "officialZh": "G 大调第一小提琴浪漫曲 Op. 40",
      "officialEn": "Romance No. 1 in G Major for Violin and Orchestra, Op. 40",
      "original": "Romanze Nr. 1 G-Dur, Op. 40",
      "originalLang": "German"
    }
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
    "description": "贝多芬《F 大调第二小提琴浪漫曲》Op. 50，4/4 拍，847 个音符，含戏剧性的 f 小调插部。",
    "techniqueFocus": [
      "中高把位长线条控弓",
      "三十二分装饰均分",
      "大小调插部音色对比"
    ],
    "accentColor": "#1d4ed8",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-beethoven-romance-op50.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 96,
    "year": "ca. 1798 / pub. 1805",
    "eraOrStyle": "古典主义抒情小提琴名篇 · Beloved Classical Violin Romance",
    "detailedIntro": "《F 大调第二小提琴浪漫曲》（Op. 50）写于约 1798 年、1805 年出版，采用回旋曲结构，共 847 个音符。温润的 F 大调歌唱主题三次回归，中间穿插情绪紧凑的 f 小调插部，尾声攀升到高音 F6 轻柔结束。",
    "practiceTips": [
      "开篇中高把位主题换把动作平稳洁净，用慢而匀速的弓毛保持圆润音色。",
      "遇到三十二分音符与六连音装饰走句时以八分音符为单位稳住慢拍底盘。",
      "尾声上行到高音 F6 时左手拇指顺畅绕位，右手轻掠琴弦渐弱收束。"
    ],
    "names": {
      "officialZh": "F 大调第二小提琴浪漫曲 Op. 50",
      "officialEn": "Romance No. 2 in F Major for Violin and Orchestra, Op. 50",
      "original": "Romanze Nr. 2 F-Dur, Op. 50",
      "originalLang": "German"
    }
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
    "description": "贝多芬 1806 年《D 大调小提琴协奏曲》Op. 61 第一乐章独奏声部，4/4 拍，3,287 个音符。",
    "techniqueFocus": [
      "高把位分解七和弦",
      "长篇幅气息与定力",
      "伴奏型花奏匀净"
    ],
    "accentColor": "#1e40af",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-beethoven-concerto-op61-1.json",
    "maxPolyphony": 3,
    "chordCount": 4,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 99,
    "year": "1806",
    "eraOrStyle": "“四大小提琴协奏曲”之首 · Supreme Classical Violin Concerto",
    "detailedIntro": "贝多芬《D 大调小提琴协奏曲》（Op. 61）写于 1806 年，是古典主义最重要的小提琴协奏曲之一。第一乐章《不太快的快板》（独奏声部 3,287 个音符）规模宏阔，开篇以四声定音鼓动机引出乐队呈示，独奏小提琴则以跨四弦攀升的分解七和弦与八度音型登场。",
    "practiceTips": [
      "独奏首句从低音攀升至 E 弦高把位时保持双肩下沉，慢练核准每一级换把音准。",
      "歌唱性的第二主题用宽广匀速的长弓与纯净克制的揉弦拉出清楚线条。",
      "围绕木管主旋律的十六分音符与三连音装饰织体控制轻柔音量，做好室内乐配合。"
    ],
    "names": {
      "officialZh": "D 大调小提琴协奏曲 Op. 61：第一乐章 不太快的快板",
      "officialEn": "Violin Concerto in D Major, Op. 61: I. Allegro ma non troppo",
      "original": "Violinkonzert D-Dur, Op. 61: I. Allegro ma non troppo",
      "originalLang": "German"
    }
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
    "description": "贝多芬《D 大调小提琴协奏曲》Op. 61 第二乐章《小广板》，G 大调 4/4 拍，715 个独奏音符。",
    "techniqueFocus": [
      "轻柔高音装饰控弓",
      "超长乐句无痕换弓",
      "尾声突强连接爆发"
    ],
    "accentColor": "#1e3a8a",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-beethoven-concerto-op61-2.json",
    "maxPolyphony": 2,
    "chordCount": 6,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 93,
    "year": "1806",
    "eraOrStyle": "崇高冥想协奏慢乐章 · Sublime Classical Larghetto",
    "detailedIntro": "Op. 61 第二乐章《小广板》转入 G 大调，4/4 拍，独奏声部共 715 个音符。前半段乐队弦乐与木管轮番演奏变奏主题，独奏小提琴以轻柔的三十二分音符环绕装饰；中段独奏亲自唱出新的歌唱主题，结尾以强音连接句直通第三乐章。",
    "practiceTips": [
      "前半程环绕乐队主题的三十二分音符装饰靠近指板轻拉，音量克制不喧宾夺主。",
      "中段独奏新主题处弓毛稳贴琴弦，保持跨小节长线条的连贯气息。",
      "结尾强音连接句果断满弓起奏，明确引出终乐章回旋曲。"
    ],
    "names": {
      "officialZh": "D 大调小提琴协奏曲 Op. 61：第二乐章 小广板",
      "officialEn": "Violin Concerto in D Major, Op. 61: II. Larghetto",
      "original": "Violinkonzert D-Dur, Op. 61: II. Larghetto",
      "originalLang": "German"
    }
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
    "description": "贝多芬《D 大调小提琴协奏曲》Op. 61 第三乐章《回旋曲》，6/8 拍，2,018 个音符，含 116 处双音和弦。",
    "techniqueFocus": [
      "G 弦与 E 弦八度对比",
      "6/8 拍双音弹性运弓",
      "g 小调插部连弓歌唱"
    ],
    "accentColor": "#1e40af",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-beethoven-concerto-op61-3.json",
    "maxPolyphony": 3,
    "chordCount": 116,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 96,
    "year": "1806",
    "eraOrStyle": "狩猎风古典协奏回旋终章 · Classic Hunting Rondo Finale",
    "detailedIntro": "Op. 61 第三乐章《回旋曲：快板》紧接第二乐章不间断进入，D 大调 6/8 拍，独奏声部 2,018 个音符，含 116 处双音与三音和弦。主题先在 G 弦上轻快起奏，随即高两个八度在 E 弦上重复，中段穿插柔和的 g 小调抒情插部。",
    "practiceTips": [
      "开篇 G 弦主题用略带弹性的指尖咬字，高两个八度重现时立即转为清亮音色。",
      "面对 116 处猎角式双音与和弦借手腕弹性反弹，保持响亮而不拖慢 6/8 拍律动。",
      "中段 g 小调插部与大管对话时放宽连弓，注意声部间的平衡配合。"
    ],
    "names": {
      "officialZh": "D 大调小提琴协奏曲 Op. 61：第三乐章 回旋曲（快板）",
      "officialEn": "Violin Concerto in D Major, Op. 61: III. Rondo: Allegro",
      "original": "Violinkonzert D-Dur, Op. 61: III. Rondo: Allegro",
      "originalLang": "German"
    }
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
    "bpm": 164,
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
    "description": "门德尔松 1844 年《e 小调小提琴协奏曲》Op. 64 第一乐章独奏声部，2/2 拍，3,634 个音符。",
    "techniqueFocus": [
      "E 弦高音直接起奏",
      "八度双音与和弦框架",
      "华彩段四弦跳弓琶音"
    ],
    "accentColor": "#7c3aed",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-mendelssohn-concerto-op64-1.json",
    "maxPolyphony": 4,
    "chordCount": 160,
    "sourceRepo": "GCraftsman/pd-score-corpus",
    "popularityScore": 100,
    "year": "1844",
    "eraOrStyle": "浪漫主义“四大小提琴协奏曲”经典 · Iconic Romantic Violin Concerto",
    "detailedIntro": "门德尔松《e 小调小提琴协奏曲》（Op. 64）完成于 1844 年、1845 年由费迪南德·大卫首演。第一乐章打破冗长乐队引子传统，仅一拍半伴奏后独奏小提琴便在高音 E 弦唱出主题；作曲家还将自撰华彩段置于展开部与再现部之间，接以四弦连续分解琶音引回主部。全谱 3,634 个音符，含 160 处八度与多音和弦。",
    "practiceTips": [
      "开篇高音 B5 起奏前沉肩深呼吸，用宽匀弓速与饱满揉弦稳定高音音色。",
      "连续八度与三音和弦处以 1 指为导引锚点，随把位升高自然收窄八度指距。",
      "华彩段末的四弦跳弓琶音选在中上弓弹性区间，右臂顺滑画圆衔接再现主题。"
    ],
    "names": {
      "officialZh": "e 小调小提琴协奏曲 Op. 64：第一乐章 甚快的热情快板",
      "officialEn": "Violin Concerto in E Minor, Op. 64: I. Allegro molto appassionato",
      "original": "Violinkonzert e-Moll, Op. 64: I. Allegro molto appassionato",
      "originalLang": "German"
    }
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
    "description": "柴可夫斯基 1878 年《D 大调小提琴协奏曲》Op. 35 第一乐章独奏声部，4/4 拍，5,137 个音符。",
    "techniqueFocus": [
      "密集柱式和弦与八度",
      "抒情长线条揉弦控制",
      "长乐章体能分配"
    ],
    "accentColor": "#be123c",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-tchaikovsky-concerto-op35-1.json",
    "maxPolyphony": 4,
    "chordCount": 572,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 100,
    "year": "1878",
    "eraOrStyle": "俄罗斯浪漫派“四大协奏曲”巨著 · Monumental Russian Romantic Concerto",
    "detailedIntro": "柴可夫斯基 1878 年春在日内瓦湖畔克拉伦斯仅用约四周写就《D 大调小提琴协奏曲》（Op. 35）。第一乐章《适度的快板》完整独奏声部达 5,137 个音符，包含 572 处双音、八度与三、四音和弦，囊括宽广的歌唱主题、波洛奈兹式和弦变奏以及作曲家自撰的完整华彩段。",
    "practiceTips": [
      "开篇引子与第一主题控制好从容速度，不要一登场就急躁抢拍。",
      "密集三、四音柱式和弦靠整条右臂自然重量贴近弓根擦透，避免僵腕蛮砸。",
      "长达五千余音需注意体力分配，在抒情副部与单音连接段及时放松左拇指。"
    ],
    "names": {
      "officialZh": "D 大调小提琴协奏曲 Op. 35：第一乐章 适度的快板",
      "officialEn": "Violin Concerto in D Major, Op. 35: I. Allegro moderato",
      "original": "Концерт для скрипки с оркестром ре мажор, Op. 35: I. Allegro moderato",
      "originalLang": "Russian"
    }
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
    "description": "柴可夫斯基《D 大调小提琴协奏曲》Op. 35 第三乐章《终曲》，2/4 拍，3,313 个音符，含 283 处双音和弦。",
    "techniqueFocus": [
      "快速自然跳弓弹性",
      "多音和弦斩奏衔接",
      "慢速副题宽厚歌唱"
    ],
    "accentColor": "#be123c",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-tchaikovsky-concerto-op35-3.json",
    "maxPolyphony": 4,
    "chordCount": 283,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 96,
    "year": "1878",
    "eraOrStyle": "俄罗斯特列帕克舞曲炫技终章 · Virtuoso Russian Dance Finale",
    "detailedIntro": "Op. 35 第三乐章《终曲：极活泼的快板》（独奏声部 3,313 个音符，含 283 处双音与多音和弦）取材自俄罗斯民间舞曲节奏。全章以疾驰的 D 大调十六分音符主部为主，中段穿插速度放缓、音色醇厚的 A 大调民谣副题，尾声加速收束。",
    "practiceTips": [
      "主部十六分音符舞曲采用中弓平衡点的弹性自然跳弓（Sautillé），手腕保持松活。",
      "中段 Meno mosso 副题将手臂重量沉入 G、D 弦，奏出宽厚饱满的低中音区。",
      "尾声加速段左手贴近指板减少多余抬指，靠每小节两拍支点稳住冲刺。"
    ],
    "names": {
      "officialZh": "D 大调小提琴协奏曲 Op. 35：第三乐章 终曲（极活泼的快板）",
      "officialEn": "Violin Concerto in D Major, Op. 35: III. Finale: Allegro vivacissimo",
      "original": "Концерт для скрипки с оркестром ре мажор, Op. 35: III. Finale: Allegro vivacissimo",
      "originalLang": "Russian"
    }
  },
  {
    "id": "vcl-tchaikovsky-swan-lake-solo",
    "slug": "tchaikovsky-swan-lake-white-swan-pas-de-deux-violin",
    "instrument": "violin",
    "titleZh": "天鹅湖（Op. 20 第二幕「白天鹅双人舞」）",
    "titleEn": "Swan Lake, Op. 20: Act II \"White Swan\" Pas de Deux",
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
    "description": "柴可夫斯基 1876 年芭蕾舞剧《天鹅湖》Op. 20 第二幕独奏小提琴片段，G 大调 6/8 拍，324 个音符。",
    "techniqueFocus": [
      "6/8 拍圆舞曲连弓",
      "高把位换把与华彩",
      "尾段轻快跳音颗粒"
    ],
    "accentColor": "#be123c",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-tchaikovsky-swan-lake-solo.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "GCraftsman/pd-score-corpus",
    "popularityScore": 96,
    "year": "1876",
    "eraOrStyle": "芭蕾交响首席小提琴独奏经典 · Iconic Ballet Concertmaster Solo",
    "detailedIntro": "《天鹅湖》（Op. 20，1876）第二幕《白天鹅双人舞》（No. 13 V. Pas d'action）是著名的乐队首席独奏选段，也常作为交响乐团首席考试曲目。本谱收录完整独奏声部（324 个音符），包含 6/8 拍抒情主题、高把位三十二分音符华彩走句与轻巧加速的尾段。",
    "practiceTips": [
      "开篇弱音起奏的大跳旋律用平稳长弓托起，换把滑音保持克制自然。",
      "旋律推至 E 弦高把位时适当加宽揉弦并将触弦点略移近琴码，避免声音发薄。",
      "后段舞步加快时迅速收轻弓幅，转为灵巧弹跳的中弓跳音。"
    ],
    "names": {
      "officialZh": "天鹅湖（Op. 20 第二幕「白天鹅双人舞」）",
      "officialEn": "Swan Lake, Op. 20: Act II \"White Swan\" Pas de Deux",
      "original": "Лебединое озеро, Op. 20: II действие (Pas d'action)",
      "originalLang": "Russian"
    }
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
    "description": "勃拉姆斯 1869 年《g 小调第五号匈牙利舞曲》WoO 1 No. 5，2/4 拍，424 个独奏音符。",
    "techniqueFocus": [
      "G 弦浓烈揉弦重音",
      "突快突慢弹性收放",
      "大调活板轻捷跑动"
    ],
    "accentColor": "#9f1239",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-brahms-hungarian-dance-5.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "GCraftsman/pd-score-corpus",
    "popularityScore": 98,
    "year": "1869",
    "eraOrStyle": "浪漫派吉普赛风格经典名曲 · Iconic Romantic Gypsy Dance",
    "detailedIntro": "勃拉姆斯的《匈牙利舞曲》于 1869 年出版，灵感来自匈牙利小提琴家雷门伊演奏的民间与吉普赛风格曲调，后由约阿希姆改编为小提琴常用曲目。第五号（g 小调，424 个音符）以浓厚的小调附点主题开篇，中段转入 G 大调《活板》，穿插明显的快慢停顿对照。",
    "practiceTips": [
      "开篇扎根 G 弦与 D 弦，采用贴弦宽幅揉弦与清晰果断的附点重音。",
      "第二乐句弱奏八分音符立即收至中上弓轻点，与前句强音形成鲜明落差。",
      "中段 G 大调《活板》在快速跑动与慢拉长音之间干脆切换，保持节奏张力。"
    ],
    "names": {
      "officialZh": "g 小调第五号匈牙利舞曲 WoO 1 No. 5",
      "officialEn": "Hungarian Dance No. 5 in G Minor, WoO 1 No. 5",
      "original": "Ungarischer Tanz Nr. 5 in g-Moll, WoO 1",
      "originalLang": "German"
    }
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
    "description": "萨拉萨蒂 1899 年《引子与塔兰泰拉舞曲》Op. 43，C 大调，1,869 个音符，含 210 处双音与和弦。",
    "techniqueFocus": [
      "三四音和弦干脆快擦",
      "极速 6/8 自然跳弓",
      "高把位换把与双音"
    ],
    "accentColor": "#e11d48",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-sarasate-introduccion-tarantela.json",
    "maxPolyphony": 4,
    "chordCount": 210,
    "sourceRepo": "wikimedia-commons/Antoni-Stewart",
    "popularityScore": 96,
    "year": "1899",
    "eraOrStyle": "浪漫派西班牙炫技小提琴巅峰 · Virtuoso Spanish Showpiece",
    "detailedIntro": "《引子与塔兰泰拉舞曲》（Op. 43）创作于 1899 年，是西班牙小提琴家萨拉萨蒂晚期的炫技代表作。全曲先由 C 大调《引子》的多音和弦与宣叙乐句铺垫，随后转入疾驰的 6/8 拍《塔兰泰拉》。本谱共 1,869 个音符，保留全部 210 处双音、三音与四音和弦。",
    "practiceTips": [
      "《引子》段三、四音和弦用利落手腕快擦完成，避免粗暴压弦造成杂音。",
      "进入《塔兰泰拉》后将弓子锁定在中弓偏上的自然跳弓甜点位，手腕小幅高频摆动。",
      "长段高速跑动中左手尽量贴近指板，遇到重音双音时瞬间发力后立即放松。"
    ],
    "names": {
      "officialZh": "引子与塔兰泰拉舞曲 Op. 43",
      "officialEn": "Introducción y Tarantela, Op. 43",
      "original": "Introducción y Tarantela, Op. 43",
      "originalLang": "Spanish"
    }
  },
  {
    "id": "vcl-kreisler-liebesleid",
    "slug": "kreisler-liebesleid-loves-sorrow-violin",
    "instrument": "violin",
    "titleZh": "爱的忧伤（Liebesleid）",
    "titleEn": "Liebesleid (Love’s Sorrow)",
    "composer": "弗里茨·克莱斯勒 Fritz Kreisler",
    "category": "classical",
    "difficulty": 7,
    "difficultyLabel": "7 级",
    "bpm": 138,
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
    "description": "克莱斯勒 1905 年《爱的忧伤》（Liebesleid），a 小调 3/4 拍，434 个独奏音符。",
    "techniqueFocus": [
      "圆舞曲微顿弹性呼吸",
      "大小调揉弦色彩切换",
      "优雅克制换把微滑"
    ],
    "accentColor": "#db2777",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-kreisler-liebesleid.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "Lynri-Watts/midi-model-fork",
    "popularityScore": 98,
    "year": "1905 / pub. 1910",
    "eraOrStyle": "维也纳黄金时代小提琴沙龙经典 · Viennese Salon Violin Classic",
    "detailedIntro": "弗里茨·克莱斯勒的《古典维也纳舞曲三首》包括《爱的喜悦》《爱的忧伤》与《美丽的罗丝玛琳》，完成于 1905 至 1910 年间。《爱的忧伤》（434 个音符）为 a 小调 3/4 拍维也纳圆舞曲体裁，中段转入明亮的 A 大调，再回到略带怅惘的小调主部。",
    "practiceTips": [
      "开篇 E4—A4—E5 弱起大跳不要拉得太死板，第一拍可略作轻柔呼吸微顿。",
      "换把可带克制的轻滑过渡，接近目标音前减轻弓压避免黏腻。",
      "中段转入 A 大调后适当加快弓速使音色更明亮，与小调段落形成对比。"
    ],
    "names": {
      "officialZh": "爱的忧伤（Liebesleid）",
      "officialEn": "Liebesleid (Love’s Sorrow)",
      "original": "Liebesleid",
      "originalLang": "German"
    }
  },
  {
    "id": "vcl-saint-saens-the-swan",
    "slug": "saint-saens-the-swan-le-cygne-violin",
    "instrument": "violin",
    "titleZh": "天鹅（选自《动物狂欢节》）",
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
    "description": "圣-桑 1886 年《动物狂欢节》选曲《天鹅》，G 大调 6/4 拍小提琴独奏版，113 个音符。",
    "techniqueFocus": [
      "6/4 拍长句匀速控弓",
      "大六八度顺滑换把",
      "尾声极弱长音收束"
    ],
    "accentColor": "#0284c7",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-saint-saens-the-swan.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "Lynri-Watts/midi-model-fork",
    "popularityScore": 97,
    "year": "1886",
    "eraOrStyle": "法国浪漫派优雅抒情名曲 · French Romantic Lyric Classic",
    "detailedIntro": "卡米尔·圣-桑于 1886 年创作组曲《动物狂欢节》，生前禁止全曲公开演出，唯独允许第十三曲《天鹅》（Le Cygne）以独奏版本出版。本谱为 G 大调 6/4 拍小提琴独奏版（113 个音符），全曲旋律舒缓连贯，没有尖锐重音。",
    "practiceTips": [
      "换弓前手指微做柔顺缓冲，尽量避免长音线条出现明显换弓痕迹。",
      "旋律跨越六度、八度上行时配合平稳均匀的渐强弓速，过渡自然。",
      "最后长达整小节以上的 G 大调尾音以极慢恒定弓速渐弱，保持弓毛稳定。"
    ],
    "names": {
      "officialZh": "天鹅（选自《动物狂欢节》）",
      "officialEn": "The Swan (Le Cygne, from The Carnival of the Animals)",
      "original": "Le Cygne (Le Carnaval des animaux)",
      "originalLang": "French"
    }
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
    "description": "圣-桑 1874 年《F 大调浪漫曲》Op. 36，3/4 拍，197 个独奏音符。",
    "techniqueFocus": [
      "法式长乐句呼吸控弓",
      "中高把位圆润音色",
      "半音转调柔和过渡"
    ],
    "accentColor": "#0369a1",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-saint-saens-romance-op36.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 86,
    "year": "1874",
    "eraOrStyle": "法兰西浪漫派温雅小品 · French Romantic Violin Romance",
    "detailedIntro": "《F 大调浪漫曲》（Op. 36）写于 1874 年，圣-桑亲自提供了圆号与小提琴两个独奏版本。全曲 3/4 拍，共 197 个音符，结构匀称，旋律流畅简洁，中段略带半音转调起伏后回归 F 大调主部。",
    "practiceTips": [
      "以四至八小节为一完整呼吸乐句统筹弓速，不要每小节第一拍都加重音。",
      "在 D 弦与 A 弦第 3、4 把位多用指腹丰满触弦，营造圆润暖音色。",
      "中段和声转暗时略增揉弦密度，回归主部时恢复平稳澄澈。"
    ],
    "names": {
      "officialZh": "F 大调浪漫曲 Op. 36",
      "officialEn": "Romance in F Major, Op. 36",
      "original": "Romance en fa majeur, Op. 36",
      "originalLang": "French"
    }
  },
  {
    "id": "vcl-mozart-quartet14-k387-1-spring",
    "slug": "mozart-string-quartet-14-k387-spring-1-violin",
    "instrument": "violin",
    "titleZh": "G 大调第十四弦乐四重奏「春」K. 387：第一乐章",
    "titleEn": "String Quartet No. 14 in G Major, K. 387 (\"Spring\"): I. Allegro vivace assai",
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
    "description": "莫扎特 1782 年《G 大调第十四弦乐四重奏「春」》K. 387 第一乐章第一小提琴，4/4 拍，992 个音符。",
    "techniqueFocus": [
      "强弱骤变弓速控制",
      "三连音与十六分切换",
      "四重奏领奏分寸感"
    ],
    "accentColor": "#2563eb",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-mozart-quartet14-k387-1-spring.json",
    "maxPolyphony": 2,
    "chordCount": 15,
    "sourceRepo": "OpenScore/StringQuartets",
    "popularityScore": 90,
    "year": "1782",
    "eraOrStyle": "莫扎特“海顿四重奏”开山杰作 · Classical String Quartet Masterpiece",
    "detailedIntro": "《G 大调第十四弦乐四重奏》（K. 387，1782 年，常称“春”）是莫扎特题献给海顿的六首弦乐四重奏之首。本谱收录第一小提琴完整声部（992 个音符，含 15 处双音与和弦），特点是细密的强弱对比、半音经过音装饰与清晰的古典乐句。",
    "practiceTips": [
      "开篇四小节内的强弱阶梯与半音滑行装饰须靠灵巧敏捷的弓速微调体现。",
      "三连音与十六分音符交替段落严格区分三等分与四等分比例，避免混淆。",
      "在切分音与休止拍处保持室内乐呼吸感，带头清晰而不压过内声部。"
    ],
    "names": {
      "officialZh": "G 大调第十四弦乐四重奏「春」K. 387：第一乐章",
      "officialEn": "String Quartet No. 14 in G Major, K. 387 (\"Spring\"): I. Allegro vivace assai",
      "original": "Streichquartett Nr. 14 G-Dur, KV 387 („Frühlingsquartett“): I. Allegro vivace assai",
      "originalLang": "German"
    }
  },
  {
    "id": "vcl-mozart-quartet17-k458-1-hunt",
    "slug": "mozart-string-quartet-17-k458-hunt-1-violin",
    "instrument": "violin",
    "titleZh": "降 B 大调第十七弦乐四重奏「狩猎」K. 458：第一乐章",
    "titleEn": "String Quartet No. 17 in B-Flat Major, K. 458 (\"The Hunt\"): I. Allegro vivace assai",
    "composer": "沃尔夫冈·阿马德乌斯·莫扎特 W. A. Mozart",
    "category": "classical",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 162,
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
    "description": "莫扎特 1784 年《降 B 大调第十七弦乐四重奏「狩猎」》K. 458 第一乐章第一小提琴，6/8 拍，1,190 个音符。",
    "techniqueFocus": [
      "6/8 拍号角弹性跳弓",
      "降 B 调高速音阶跑动",
      "副部抒情音色对比"
    ],
    "accentColor": "#2563eb",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-mozart-quartet17-k458-1-hunt.json",
    "maxPolyphony": 3,
    "chordCount": 3,
    "sourceRepo": "OpenScore/StringQuartets",
    "popularityScore": 91,
    "year": "1784",
    "eraOrStyle": "莫扎特著名“狩猎四重奏”首章 · Iconic Classical Quartet Movement",
    "detailedIntro": "《降 B 大调第十七弦乐四重奏》（K. 458，1784 年）因开篇 6/8 拍类似狩猎号角的分解三和弦主题而得名《狩猎》。本谱收录第一小提琴完整声部（1,190 个音符），融合跳跃的主部律动、快速的十六分音符走句与温柔的副部旋律。",
    "practiceTips": [
      "开篇 6/8 拍分解和弦主题用中下弓轻跳弓拉出，发音清亮有弹性。",
      "高速十六分音符抓紧每小节两大拍重心，留意第一把位低 1 指降 B、降 E。",
      "副部主题进入时及时柔化触弦边缘，与跳跃主部拉开对比。"
    ],
    "names": {
      "officialZh": "降 B 大调第十七弦乐四重奏「狩猎」K. 458：第一乐章",
      "officialEn": "String Quartet No. 17 in B-Flat Major, K. 458 (\"The Hunt\"): I. Allegro vivace assai",
      "original": "Streichquartett Nr. 17 B-Dur, KV 458 („Jagdquartett“): I. Allegro vivace assai",
      "originalLang": "German"
    }
  },
  {
    "id": "vcl-mozart-quartet19-k465-1-dissonance",
    "slug": "mozart-string-quartet-19-k465-dissonance-1-violin",
    "instrument": "violin",
    "titleZh": "C 大调第十九弦乐四重奏「不协和音」K. 465：第一乐章",
    "titleEn": "String Quartet No. 19 in C Major, K. 465 (\"Dissonance\"): I. Adagio – Allegro",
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
    "description": "莫扎特 1785 年《C 大调第十九弦乐四重奏「不协和音」》K. 465 第一乐章第一小提琴，1,390 个音符。",
    "techniqueFocus": [
      "引子微弱无痕起弓",
      "半音不协和纯律音准",
      "快板半音紧凑指距"
    ],
    "accentColor": "#1d4ed8",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-mozart-quartet19-k465-1-dissonance.json",
    "maxPolyphony": 4,
    "chordCount": 2,
    "sourceRepo": "OpenScore/StringQuartets",
    "popularityScore": 91,
    "year": "1785",
    "eraOrStyle": "古典主义革命性弦乐四重奏巅峰 · Milestone Classical Quartet",
    "detailedIntro": "《C 大调第十九弦乐四重奏》（K. 465，1785 年）是莫扎特“海顿四重奏”的最后一首。开篇二十二小节《柔板》引子以大胆的半音不协和和声闻名，随后转入明亮的 C 大调《快板》。本谱收录第一小提琴声部共 1,390 个音符。",
    "practiceTips": [
      "引子第一小提琴高音降 A 在休止后轻柔切入，随半音下行做细腻明暗变化。",
      "进入第 23 小节 C 大调《快板》时立即转用清澈温暖的音色，唱亮开篇动机。",
      "快板高把位十六分音符严格贴紧 E—F、B—C 半音指距，保证音准干净。"
    ],
    "names": {
      "officialZh": "C 大调第十九弦乐四重奏「不协和音」K. 465：第一乐章",
      "officialEn": "String Quartet No. 19 in C Major, K. 465 (\"Dissonance\"): I. Adagio – Allegro",
      "original": "Streichquartett Nr. 19 C-Dur, KV 465 („Dissonanzenquartett“): I. Adagio – Allegro",
      "originalLang": "German"
    }
  },
  {
    "id": "vcl-haydn-op64-5-1-lark",
    "slug": "haydn-string-quartet-op64-5-the-lark-1-violin",
    "instrument": "violin",
    "titleZh": "D 大调弦乐四重奏「云雀」Op. 64 No. 5：第一乐章",
    "titleEn": "String Quartet in D Major, Op. 64 No. 5 (\"The Lark\"): I. Allegro moderato",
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
    "description": "海顿 1790 年《D 大调弦乐四重奏「云雀」》Op. 64 No. 5 第一乐章第一小提琴，2/2 拍，696 个音符。",
    "techniqueFocus": [
      "E 弦高把位清亮歌唱",
      "高速三连音轻巧指腕",
      "高把位不压弦技巧"
    ],
    "accentColor": "#ca8a04",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-haydn-op64-5-1-lark.json",
    "maxPolyphony": 2,
    "chordCount": 2,
    "sourceRepo": "OpenScore/StringQuartets",
    "popularityScore": 93,
    "year": "1790",
    "eraOrStyle": "海顿最具代表性的云雀高歌四重奏 · Iconic Haydn Quartet",
    "detailedIntro": "海顿《D 大调弦乐四重奏》（Op. 64 No. 5，Hob. III:63，1790 年）因第一乐章第 9 小节第一小提琴在其余三件乐器断奏伴奏上高空独唱而得名《云雀》。本谱收录第一小提琴完整声部（696 个音符），包含轻巧切分与连续三连音跑动。",
    "practiceTips": [
      "第 9 小节高音 A5 起奏前先摆稳高把位左手，以轻快通透的弓速发出明亮声音。",
      "主题中的跨拍切分与三十二分装饰音拉得轻巧利落，不拖慢整体步态。",
      "中段连续三连音盘旋走句放松左手，采用均匀轻快的中弓连断弓。"
    ],
    "names": {
      "officialZh": "D 大调弦乐四重奏「云雀」Op. 64 No. 5：第一乐章",
      "officialEn": "String Quartet in D Major, Op. 64 No. 5 (\"The Lark\"): I. Allegro moderato",
      "original": "Streichquartett D-Dur, Op. 64 Nr. 5 („Lerchenquartett“): I. Allegro moderato",
      "originalLang": "German"
    }
  },
  {
    "id": "vcl-haydn-op76-2-1-fifths",
    "slug": "haydn-string-quartet-op76-2-fifths-1-violin",
    "instrument": "violin",
    "titleZh": "d 小调弦乐四重奏「五度」Op. 76 No. 2：第一乐章",
    "titleEn": "String Quartet in D Minor, Op. 76 No. 2 (\"Fifths\"): I. Allegro",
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
    "description": "海顿 1797 年《d 小调弦乐四重奏「五度」》Op. 76 No. 2 第一乐章第一小提琴，4/4 拍，1,066 个音符。",
    "techniqueFocus": [
      "纯五度下行厚重发音",
      "十六分音符凌厉跑动",
      "突强和弦干脆折弓"
    ],
    "accentColor": "#b45309",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-haydn-op76-2-1-fifths.json",
    "maxPolyphony": 3,
    "chordCount": 28,
    "sourceRepo": "OpenScore/StringQuartets",
    "popularityScore": 89,
    "year": "1797",
    "eraOrStyle": "海顿晚期交响化四重奏杰作 · Late Haydn Quartet Masterpiece",
    "detailedIntro": "《d 小调第二弦乐四重奏》（Op. 76 No. 2，Hob. III:76，1797 年）因开篇第一小提琴奏出两个纯五度下行二分音符（A—D、E—A）而得名《五度》。本谱收录第一小提琴完整声部（1,066 个音符，含 28 处双音与和弦）。",
    "practiceTips": [
      "开篇四个二分音符（两个下行五度）用沉稳宽阔的弓速拉出坚实清晰的音头。",
      "留意五度动机在全曲各处重现的位置，周围的十六分音符走句保持清晰均匀。",
      "28 处突强和弦与双音折弓干脆利落，支撑紧凑的小调结构。"
    ],
    "names": {
      "officialZh": "d 小调弦乐四重奏「五度」Op. 76 No. 2：第一乐章",
      "officialEn": "String Quartet in D Minor, Op. 76 No. 2 (\"Fifths\"): I. Allegro",
      "original": "Streichquartett d-Moll, Op. 76 Nr. 2 („Quintenquartett“): I. Allegro",
      "originalLang": "German"
    }
  },
  {
    "id": "vcl-haydn-op76-3-2-emperor",
    "slug": "haydn-string-quartet-op76-3-emperor-2-adagio-violin",
    "instrument": "violin",
    "titleZh": "C 大调弦乐四重奏「皇帝」Op. 76 No. 3：第二乐章",
    "titleEn": "String Quartet in C Major, Op. 76 No. 3 (\"Emperor\"): II. Poco adagio; cantabile",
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
    "description": "海顿 1797 年《C 大调弦乐四重奏「皇帝」》Op. 76 No. 3 第二乐章第一小提琴，G 大调 2/2 拍，751 个音符。",
    "techniqueFocus": [
      "圣咏主题平稳连弓",
      "弱音十六分音符花边",
      "高八度再现通透音色"
    ],
    "accentColor": "#ca8a04",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-haydn-op76-3-2-emperor.json",
    "maxPolyphony": 2,
    "chordCount": 2,
    "sourceRepo": "OpenScore/StringQuartets",
    "popularityScore": 95,
    "year": "1797",
    "eraOrStyle": "海顿不朽“皇帝颂歌”主题与变奏 · Iconic \"Emperor\" Hymn Variations",
    "detailedIntro": "1797 年海顿创作《上帝保佑弗兰茨皇帝》颂歌后，将其用作《C 大调弦乐四重奏》（Op. 76 No. 3）第二乐章变奏曲主题。本谱收录第一小提琴完整声部（751 个音符），依次承担首段主题呈示、第一变奏十六分音符伴奏织体以及第四变奏高八度主题再现。",
    "practiceTips": [
      "开篇二十小节主题标记 dolce，用朴素平稳的长弓与克制揉弦唱出清楚乐句。",
      "第一变奏主题移交第二小提琴时，把连续十六分音符音量收轻，不要盖过主旋律。",
      "第四变奏升入高八度演奏时在高把位保持轻盈透明的音色，切忌发紧。"
    ],
    "names": {
      "officialZh": "C 大调弦乐四重奏「皇帝」Op. 76 No. 3：第二乐章",
      "officialEn": "String Quartet in C Major, Op. 76 No. 3 (\"Emperor\"): II. Poco adagio; cantabile",
      "original": "Streichquartett C-Dur, Op. 76 Nr. 3 („Kaiserquartett“): II. Poco adagio; cantabile",
      "originalLang": "German"
    }
  },
  {
    "id": "vcl-haydn-op76-4-1-sunrise",
    "slug": "haydn-string-quartet-op76-4-sunrise-1-violin",
    "instrument": "violin",
    "titleZh": "降 B 大调弦乐四重奏「日出」Op. 76 No. 4：第一乐章",
    "titleEn": "String Quartet in B-Flat Major, Op. 76 No. 4 (\"Sunrise\"): I. Allegro con spirito",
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
    "description": "海顿 1797 年《降 B 大调弦乐四重奏「日出」》Op. 76 No. 4 第一乐章第一小提琴，4/4 拍，1,106 个音符。",
    "techniqueFocus": [
      "开篇渐升长句控弓",
      "快速十六分颗粒跑动",
      "急缓之间呼吸切换"
    ],
    "accentColor": "#d97706",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-haydn-op76-4-1-sunrise.json",
    "maxPolyphony": 3,
    "chordCount": 29,
    "sourceRepo": "OpenScore/StringQuartets",
    "popularityScore": 91,
    "year": "1797",
    "eraOrStyle": "海顿诗意日出意象四重奏杰作 · Poetic Late Haydn Quartet",
    "detailedIntro": "海顿《降 B 大调弦乐四重奏》（Op. 76 No. 4，1797 年）因第一乐章开篇第一小提琴在其余三件乐器长和弦之上由弱渐强、逐层向上攀升的乐句而得名《日出》。本谱收录第一小提琴声部（1,106 个音符，含 29 处双音与和弦）。",
    "practiceTips": [
      "开篇攀升乐句从轻柔弱音起步，随音高逐步上移自然增加弓速，不要急躁渐强。",
      "进入快板全奏与连续十六分音符跑动后收紧指尖弹性，保持音头清晰。",
      "展开部与再现部回到慢速长线条时稳住呼吸，精准衔接快慢变化。"
    ],
    "names": {
      "officialZh": "降 B 大调弦乐四重奏「日出」Op. 76 No. 4：第一乐章",
      "officialEn": "String Quartet in B-Flat Major, Op. 76 No. 4 (\"Sunrise\"): I. Allegro con spirito",
      "original": "Streichquartett B-Dur, Op. 76 Nr. 4 („Sonnenaufgang“): I. Allegro con spirito",
      "originalLang": "German"
    }
  },
  {
    "id": "vcl-beethoven-op18-4-1",
    "slug": "beethoven-string-quartet-4-op18-4-1-allegro-violin",
    "instrument": "violin",
    "titleZh": "c 小调第四弦乐四重奏 Op. 18 No. 4：第一乐章",
    "titleEn": "String Quartet No. 4 in C Minor, Op. 18 No. 4: I. Allegro ma non tanto",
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
    "description": "贝多芬 1800 年《c 小调第四弦乐四重奏》Op. 18 No. 4 第一乐章第一小提琴，4/4 拍，1,062 个音符。",
    "techniqueFocus": [
      "G 弦半音爬升弓压",
      "密集突强多音和弦",
      "大小调副部对比"
    ],
    "accentColor": "#991b1b",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-beethoven-op18-4-1.json",
    "maxPolyphony": 4,
    "chordCount": 32,
    "sourceRepo": "OpenScore/StringQuartets",
    "popularityScore": 90,
    "year": "1800",
    "eraOrStyle": "贝多芬“命运之调 c 小调”戏剧四重奏 · Beethovenian C-Minor Drama",
    "detailedIntro": "《c 小调第四弦乐四重奏》（Op. 18 No. 4，1800 年）是贝多芬早期六首四重奏中唯一的小调作品。第一乐章开篇第一小提琴直接在 G 弦上以半音攀升逼向突强高点，全章共 1,062 个音符，包含 32 处双音与三、四音和弦。",
    "practiceTips": [
      "开篇前十二小节在 G 弦及高把位逐步推高，保持贴弦稳健并随音高微增揉弦。",
      "面对 32 处多音和弦与弱位突强（sf），用下半弓干脆果断顿挫。",
      "转入关系大调降 E 大调副部时立刻放柔弓速，凸显明暗对比。"
    ],
    "names": {
      "officialZh": "c 小调第四弦乐四重奏 Op. 18 No. 4：第一乐章",
      "officialEn": "String Quartet No. 4 in C Minor, Op. 18 No. 4: I. Allegro ma non tanto",
      "original": "Streichquartett Nr. 4 c-Moll, Op. 18 Nr. 4: I. Allegro ma non tanto",
      "originalLang": "German"
    }
  },
  {
    "id": "vcl-beethoven-op59-3-4-razumovsky",
    "slug": "beethoven-string-quartet-9-op59-3-razumovsky-finale-violin",
    "instrument": "violin",
    "titleZh": "C 大调第九弦乐四重奏「拉祖莫夫斯基」Op. 59 No. 3：第四乐章",
    "titleEn": "String Quartet No. 9 in C Major, Op. 59 No. 3 (\"Razumovsky\"): IV. Allegro molto",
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
    "description": "贝多芬 1806 年《拉祖莫夫斯基》四重奏 Op. 59 No. 3 第四乐章第一小提琴，C 大调 2/2 拍，1,955 个音符。",
    "techniqueFocus": [
      "极速八分跳分弓耐力",
      "从极弱到强音推进",
      "C 大调高把位音阶"
    ],
    "accentColor": "#991b1b",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-beethoven-op59-3-4-razumovsky.json",
    "maxPolyphony": 4,
    "chordCount": 24,
    "sourceRepo": "OpenScore/StringQuartets",
    "popularityScore": 93,
    "year": "1806",
    "eraOrStyle": "英雄时代极限赋格终曲 · Heroic Virtuoso Fugato Finale",
    "detailedIntro": "《C 大调第九弦乐四重奏》（Op. 59 No. 3，1806 年）第四乐章《甚快板》是贝多芬“拉祖莫夫斯基”三部曲的终曲，采用快节奏赋格起笔。四声部依次以极弱八分音符加入，逐步推向全奏强音高潮。本谱收录第一小提琴声部共 1,955 个音符，含 24 处和弦。",
    "practiceTips": [
      "第一小提琴接棒进入赋格主题时保持极轻紧凑的弱音跑动，弓幅压在中弓几厘米内。",
      "按 2/2 拍每小节两大拍组织长句，左手贴近指板快动，保证高把位半音清楚。",
      "尾声连续三、四音和弦与长音充分释放右臂重量，拉出饱满的结尾音量。"
    ],
    "names": {
      "officialZh": "C 大调第九弦乐四重奏「拉祖莫夫斯基」Op. 59 No. 3：第四乐章",
      "officialEn": "String Quartet No. 9 in C Major, Op. 59 No. 3 (\"Razumovsky\"): IV. Allegro molto",
      "original": "Streichquartett Nr. 9 C-Dur, Op. 59 Nr. 3 („Rasumowski“): IV. Allegro molto",
      "originalLang": "German"
    }
  },
  {
    "id": "vcl-schubert-d810-death-and-maiden-1",
    "slug": "schubert-death-and-the-maiden-quartet-d810-1-violin",
    "instrument": "violin",
    "titleZh": "d 小调第十四弦乐四重奏「死神与少女」D. 810：第一乐章",
    "titleEn": "String Quartet No. 14 in D Minor, D. 810 (\"Death and the Maiden\"): I. Allegro",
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
    "description": "舒伯特 1824 年《死神与少女》四重奏 D. 810 第一乐章第一小提琴，d 小调 4/4 拍，2,047 个音符。",
    "techniqueFocus": [
      "强音三连音极弱反差",
      "密集和弦与三连音",
      "抒情副题歌唱连弓"
    ],
    "accentColor": "#7f1d1d",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-schubert-d810-death-and-maiden-1.json",
    "maxPolyphony": 4,
    "chordCount": 87,
    "sourceRepo": "OpenScore/StringQuartets",
    "popularityScore": 95,
    "year": "1824",
    "eraOrStyle": "浪漫主义悲剧室内乐巅峰巨著 · Monumental Romantic Quartet",
    "detailedIntro": "《d 小调第十四弦乐四重奏“死神与少女”》（D. 810）创作于 1824 年，因第二乐章引用同名艺术歌曲旋律而得名。第一乐章《快板》（第一小提琴 2,047 个音符，含 87 处双音与三、四音和弦）以齐奏强音和短促三连音开篇，贯穿全章的紧张三连音与柔和的 F 大调副题形成强烈对比。",
    "practiceTips": [
      "开篇强音与短促三连音拉得果断清楚，随后骤降极弱（pp）时立刻收住音量与气息。",
      "三连音贯穿全章，务必均匀拉满三个音头，避免在急躁时变成附点节奏。",
      "F 大调副部主题放柔手腕连贯歌唱，尾声转入弱音收束时稳住弓毛直至终音。"
    ],
    "names": {
      "officialZh": "d 小调第十四弦乐四重奏「死神与少女」D. 810：第一乐章",
      "officialEn": "String Quartet No. 14 in D Minor, D. 810 (\"Death and the Maiden\"): I. Allegro",
      "original": "Streichquartett Nr. 14 d-Moll, D. 810 („Der Tod und das Mädchen“): I. Allegro",
      "originalLang": "German"
    }
  },
  {
    "id": "vcl-borodin-quartet2-notturno",
    "slug": "borodin-string-quartet-2-notturno-andante-violin",
    "instrument": "violin",
    "titleZh": "D 大调第二弦乐四重奏：第三乐章 夜曲",
    "titleEn": "String Quartet No. 2 in D Major: III. Notturno (Andante)",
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
    "description": "鲍罗丁 1881 年《D 大调第二弦乐四重奏》第三乐章《夜曲》第一小提琴，A 大调 3/4 拍，497 个音符。",
    "techniqueFocus": [
      "高把位丰润歌唱揉弦",
      "卡农二重唱气息统筹",
      "尾声极弱高音控弓"
    ],
    "accentColor": "#7c3aed",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-borodin-quartet2-notturno.json",
    "maxPolyphony": 2,
    "chordCount": 3,
    "sourceRepo": "OpenScore/StringQuartets",
    "popularityScore": 95,
    "year": "1881",
    "eraOrStyle": "俄罗斯浪漫派室内乐至美情歌 · Iconic Russian Romantic Nocturne",
    "detailedIntro": "亚历山大·鲍罗丁 1881 年完成《D 大调第二弦乐四重奏》，题献给妻子叶卡捷琳娜。第三乐章 A 大调《夜曲》（Notturno，第一小提琴 497 个音符）由大提琴先唱出主旋律，随后第一小提琴在 E 弦高把位接棒，并与大提琴展开卡农二重唱。",
    "practiceTips": [
      "开篇大提琴唱主旋律时，第一小提琴的切分伴奏保持平稳轻柔，用中弓轻托。",
      "接棒进入 E 弦高把位卡农重唱时打开弓幅与暖揉弦，注意高音圆润不尖锐。",
      "尾声高把位渐弱（ppp）时将触弦点移向指板侧，平稳收尽余音。"
    ],
    "names": {
      "officialZh": "D 大调第二弦乐四重奏：第三乐章 夜曲",
      "officialEn": "String Quartet No. 2 in D Major: III. Notturno (Andante)",
      "original": "Струнный квартет № 2 ре мажор: III. Notturno (Andante)",
      "originalLang": "Russian"
    }
  },
  {
    "id": "vcl-tchaikovsky-quartet1-andante-cantabile",
    "slug": "tchaikovsky-string-quartet-1-op11-andante-cantabile-violin",
    "instrument": "violin",
    "titleZh": "D 大调第一弦乐四重奏 Op. 11：第二乐章 如歌的行板",
    "titleEn": "String Quartet No. 1 in D Major, Op. 11: II. Andante cantabile",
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
    "description": "柴可夫斯基 1871 年《第一弦乐四重奏》Op. 11 第二乐章《如歌的行板》，降 B 大调，444 个音符。",
    "techniqueFocus": [
      "2/4与3/4拍交替",
      "弱音器般柔和音色",
      "跨拍叹息连贯歌唱"
    ],
    "accentColor": "#be123c",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-tchaikovsky-quartet1-andante-cantabile.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "OpenScore/StringQuartets",
    "popularityScore": 96,
    "year": "1871",
    "eraOrStyle": "曾令托尔斯泰潸然泪下的俄罗斯抒情名曲 · Beloved Slavic Cantabile",
    "detailedIntro": "《D 大调第一弦乐四重奏》（Op. 11）写于 1871 年。第二乐章《如歌的行板》取材于柴可夫斯基在卡缅卡听到的民歌旋律，在 2/4 拍与 3/4 拍之间自然交替，1876 年曾令列夫·托尔斯泰听后动容。本谱收录第一小提琴声部（降 B 大调，444 个音符）。",
    "practiceTips": [
      "顺着民歌语感自然衔接 2/4 拍与 3/4 拍交替，不要因拍号变化生硬断气。",
      "在偏近指板的位置使用柔和弓毛与均匀揉弦，还原原谱加弱音器般的安静音色。",
      "第二主题的大提琴拨弦伴奏之上，把跨小节延留音连贯平稳地唱出来。"
    ],
    "names": {
      "officialZh": "D 大调第一弦乐四重奏 Op. 11：第二乐章 如歌的行板",
      "officialEn": "String Quartet No. 1 in D Major, Op. 11: II. Andante cantabile",
      "original": "Струнный квартет № 1 ре мажор, Op. 11: II. Andante cantabile",
      "originalLang": "Russian"
    }
  },
  {
    "id": "vcl-brahms-quartet1-op51-1-romanze",
    "slug": "brahms-string-quartet-1-op51-1-romanze-violin",
    "instrument": "violin",
    "titleZh": "c 小调第一弦乐四重奏 Op. 51 No. 1：第二乐章 浪漫曲",
    "titleEn": "String Quartet No. 1 in C Minor, Op. 51 No. 1: II. Romanze (Poco adagio)",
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
    "description": "勃拉姆斯 1873 年《c 小调第一弦乐四重奏》Op. 51 No. 1 第二乐章《浪漫曲》，降 A 大调 3/4 拍，499 个音符。",
    "techniqueFocus": [
      "四降号醇厚按弦音准",
      "附点与跨拍连线呼吸",
      "中段轻柔三连音转换"
    ],
    "accentColor": "#9f1239",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-brahms-quartet1-op51-1-romanze.json",
    "maxPolyphony": 2,
    "chordCount": 4,
    "sourceRepo": "OpenScore/StringQuartets",
    "popularityScore": 88,
    "year": "1873",
    "eraOrStyle": "勃拉姆斯深邃内省浪漫曲 · Brahmsian Late-Romantic Romanze",
    "detailedIntro": "勃拉姆斯于 1873 年正式发表《Op. 51 两首弦乐四重奏》。《c 小调第一首》第二乐章《浪漫曲：稍柔板》转入四降号降 A 大调，3/4 拍，第一小提琴声部共 499 个音符，交替呈现沉稳的附点主题与中段轻巧断续的三连音对话。",
    "practiceTips": [
      "降 A 大调较少自然空弦，左手需按实指板，配合深沉均匀的慢弓保持饱满音色。",
      "开篇附点节奏包在连弓内柔和过渡，不要拉出过硬的棱角重音。",
      "中段断续三连音处立即减轻弓重，改用指腕轻触拉出室内乐私语感。"
    ],
    "names": {
      "officialZh": "c 小调第一弦乐四重奏 Op. 51 No. 1：第二乐章 浪漫曲",
      "officialEn": "String Quartet No. 1 in C Minor, Op. 51 No. 1: II. Romanze (Poco adagio)",
      "original": "Streichquartett Nr. 1 c-Moll, Op. 51 Nr. 1: II. Romanze (Poco adagio)",
      "originalLang": "German"
    }
  },
  {
    "id": "vcl-debussy-quartet-op10-1",
    "slug": "debussy-string-quartet-g-minor-op10-1-violin",
    "instrument": "violin",
    "titleZh": "g 小调弦乐四重奏 Op. 10：第一乐章",
    "titleEn": "String Quartet in G Minor, Op. 10: I. Animé et très décidé",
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
    "description": "德彪西 1893 年《g 小调弦乐四重奏》Op. 10 第一乐章第一小提琴，4/4 拍，1,349 个音符，含 114 处双音和弦。",
    "techniqueFocus": [
      "弗里几亚调式重音",
      "平行双音色彩变换",
      "全音阶音准与触弦点"
    ],
    "accentColor": "#4f46e5",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-debussy-quartet-op10-1.json",
    "maxPolyphony": 3,
    "chordCount": 114,
    "sourceRepo": "OpenScore/StringQuartets",
    "popularityScore": 92,
    "year": "1893",
    "eraOrStyle": "法国印象派室内乐开山经典 · Impressionist String Quartet Landmark",
    "detailedIntro": "《g 小调弦乐四重奏》（Op. 10，1893 年）是德彪西唯一的一部弦乐四重奏，常被视为开启现代室内乐和声语言的重要作品。第一乐章标为“Animé et très décidé”（活跃而果断），第一小提琴共 1,349 个音符、114 处双音与三音和弦，核心动机带有鲜明的弗里几亚调式降 A 色彩。",
    "practiceTips": [
      "开篇主题突出降 A 落向主音 G 的弗里几亚色彩，三连音装饰果敢利落。",
      "强奏（ff）切入薄雾般弱双音（pp）时迅速在琴码与指板间移动触弦点。",
      "平行双音与全音阶走句跳出传统大小调手型习惯，靠耳朵监听和声融合度。"
    ],
    "names": {
      "officialZh": "g 小调弦乐四重奏 Op. 10：第一乐章",
      "officialEn": "String Quartet in G Minor, Op. 10: I. Animé et très décidé",
      "original": "Quatuor à cordes en sol mineur, Op. 10: I. Animé et très décidé",
      "originalLang": "French"
    }
  },
  {
    "id": "vcl-dvorak-american-quartet-op96-1",
    "slug": "dvorak-american-string-quartet-op96-1-violin",
    "instrument": "violin",
    "titleZh": "F 大调第十二弦乐四重奏「美国」Op. 96：第一乐章",
    "titleEn": "String Quartet No. 12 in F Major, Op. 96 (\"American\"): I. Allegro ma non troppo",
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
    "description": "德沃夏克 1893 年《F 大调第十二弦乐四重奏「美国」》Op. 96 第一乐章第一小提琴，4/4 拍，1,183 个音符。",
    "techniqueFocus": [
      "五声音阶主题与切分",
      "舞曲双音和弦共鸣",
      "伴奏震音与主奏切换"
    ],
    "accentColor": "#d97706",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-dvorak-american-quartet-op96-1.json",
    "maxPolyphony": 3,
    "chordCount": 95,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 94,
    "year": "1893",
    "eraOrStyle": "浪漫派民族风室内乐传世杰作 · Iconic Romantic Quartet",
    "detailedIntro": "1893 年夏，德沃夏克在美国爱荷华州捷克移民小镇斯皮尔维尔仅用约十五天写就《F 大调第十二弦乐四重奏》（Op. 96，通称“美国”）。第一乐章收录第一小提琴完整声部（1,183 个音符，含 95 处双音与三音和弦），广泛运用明亮的五声音阶与切分舞曲律动。",
    "practiceTips": [
      "开篇十六分音符轻柔铺垫中提琴主题，接棒主旋律上冲时释放明亮饱满的整弓。",
      "A 大调五声音阶副部主题用平顺连弓与柔和揉弦唱出，避免速度过于散漫。",
      "95 处双音与三音和弦在切分重音处干脆擦响，保持节奏活力。"
    ],
    "names": {
      "officialZh": "F 大调第十二弦乐四重奏「美国」Op. 96：第一乐章",
      "officialEn": "String Quartet No. 12 in F Major, Op. 96 (\"American\"): I. Allegro ma non troppo",
      "original": "Smyčcový kvartet č. 12 F dur, Op. 96 („Americký“): I. Allegro ma non troppo",
      "originalLang": "Czech"
    }
  },
  {
    "id": "vmp-garrett-monti-csardas",
    "slug": "monti-csardas-violin",
    "instrument": "violin",
    "titleZh": "查尔达什舞曲（Csárdás）",
    "titleEn": "Csárdás",
    "composer": "维托里奥·蒙蒂 Vittorio Monti",
    "category": "classical",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 96,
    "tempoMarking": "Lento — Allegro vivo",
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
    "totalBeats": 389,
    "noteCount": 1017,
    "description": "蒙蒂 1904 年《查尔达什舞曲》，d 小调 4/4 拍，1,017 个音符，含慢板、快板跳弓与高把位泛音段。",
    "techniqueFocus": [
      "慢板滑音与弹性节奏",
      "快板跳弓与双音和弦",
      "高把位人工泛音衔接"
    ],
    "accentColor": "#ef4444",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vmp-garrett-monti-csardas.json",
    "maxPolyphony": 3,
    "chordCount": 18,
    "sourceRepo": "thewildwestmidis/midis",
    "popularityScore": 97,
    "names": {
      "officialZh": "查尔达什舞曲",
      "officialEn": "Csárdás",
      "original": "Csárdás",
      "originalLang": "Hungarian"
    },
    "year": "1904",
    "eraOrStyle": "吉普赛浪漫炫技小品 · Gypsy Virtuoso Showpiece",
    "detailedIntro": "《查尔达什舞曲》（Csárdás）由意大利作曲家维托里奥·蒙蒂创作于 1904 年，采用匈牙利民间舞曲先慢（Lassú）后快（Friss）的结构。当代小提琴家大卫·加勒特在专辑《Virtuoso》与巡演中经常演出此曲。本谱收录完整独奏声部（1,017 个音符，含 18 处双音与三音和弦），包含慢板主题、快板跳弓、抒情中段与泛音急板尾声。",
    "practiceTips": [
      "开篇慢板以 G、D 弦饱满臂重贴弦发声，搭配宽幅揉弦与适当的自由速度伸缩。",
      "切入快板十六分音符时收弓至中弓平衡点，借弓杆自然回弹完成轻盈跳弓。",
      "中段泛音与高把位换把提前松弛左拇指，确保泛音通透后再冲刺尾声和弦。"
    ]
  },
  {
    "id": "vmp-garrett-flight-of-the-bumblebee",
    "slug": "flight-of-the-bumblebee-violin",
    "instrument": "violin",
    "titleZh": "野蜂飞舞（Flight of the Bumblebee）",
    "titleEn": "Flight of the Bumblebee",
    "composer": "尼古拉·里姆斯基-科萨科夫 Nikolai Rimsky-Korsakov",
    "category": "classical",
    "difficulty": 9,
    "difficultyLabel": "9 级",
    "bpm": 176,
    "tempoMarking": "Vivace — Presto",
    "timeSignature": {
      "numerator": 2,
      "denominator": 4
    },
    "timeSignatureChanges": [
      {
        "beat": 100,
        "numerator": 1,
        "denominator": 4
      },
      {
        "beat": 111,
        "numerator": 2,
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
    "totalBeats": 223.5,
    "noteCount": 846,
    "description": "里姆斯基-科萨科夫 1900 年《野蜂飞舞》，a 小调 2/4 拍，846 个密集半音十六分音符。",
    "techniqueFocus": [
      "极速半音分弓颗粒",
      "连续半音指距精准",
      "快速跨弦渐强渐弱"
    ],
    "accentColor": "#f59e0b",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vmp-garrett-flight-of-the-bumblebee.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "Lynri-Watts/midi-model-fork",
    "popularityScore": 98,
    "names": {
      "officialZh": "野蜂飞舞",
      "officialEn": "Flight of the Bumblebee",
      "original": "Полёт шмеля",
      "originalLang": "Russian"
    },
    "year": "1900",
    "eraOrStyle": "俄罗斯民族乐派炫技常动曲 · Russian Virtuoso Moto Perpetuo",
    "detailedIntro": "《野蜂飞舞》原为俄国作曲家里姆斯基-科萨科夫 1900 年歌剧《萨尔丹沙皇的故事》第三幕管弦乐间奏，经海菲兹等改编成为经典小提琴快速练习与演出曲目。大卫·加勒特曾于 2008 年以 66.56 秒创下该曲吉尼斯演奏纪录。本谱收录独奏声部 846 个音符，几乎全由连续半音阶十六分音符组成。",
    "practiceTips": [
      "先以 60% 速度配合节拍器拆分为附点与反附点练习，确保每个半音落指干脆不粘连。",
      "右手弓幅控制在约 3 至 5 厘米的中弓弹性区，以小臂和手腕细振带动自然跳弓。",
      "遵循乐句起伏做出由远及近的强弱变化，避免高速半音拉成平坦的机械音流。"
    ]
  },
  {
    "id": "vmp-garrett-danse-macabre",
    "slug": "saint-saens-danse-macabre-violin",
    "instrument": "violin",
    "titleZh": "骷髅之舞（Op. 40）",
    "titleEn": "Danse Macabre, Op. 40",
    "composer": "卡米尔·圣桑 Camille Saint-Saëns",
    "category": "classical",
    "difficulty": 7,
    "difficultyLabel": "7 级",
    "bpm": 140,
    "tempoMarking": "Mouvement modéré de Valse",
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
    "totalBeats": 337,
    "noteCount": 527,
    "description": "圣-桑 1874 年交响诗《骷髅之舞》Op. 40 独奏小提琴声部，g 小调 3/4 拍，527 个音符，含 54 处双音。",
    "techniqueFocus": [
      "三全音双音咬弦起奏",
      "3/4 拍圆舞曲重音",
      "连弓与顿弓性格对比"
    ],
    "accentColor": "#a855f7",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vmp-garrett-danse-macabre.json",
    "maxPolyphony": 2,
    "chordCount": 54,
    "sourceRepo": "Lynri-Watts/midi-model-fork",
    "popularityScore": 93,
    "names": {
      "officialZh": "骷髅之舞",
      "officialEn": "Danse Macabre, Op. 40",
      "original": "Danse macabre, Op. 40",
      "originalLang": "French",
      "catalogOpus": "Op. 40"
    },
    "year": "1874",
    "eraOrStyle": "法国浪漫派交响诗独奏 · French Romantic Symphonic Poem",
    "detailedIntro": "《骷髅之舞》（Danse Macabre，Op. 40）由圣-桑创作于 1874 年，以独奏小提琴奏出的增四度“魔鬼三全音”（A–E♭）作为开场标志，常在古典与跨界音乐会（如大卫·加勒特演出）中上演。本谱取自独奏小提琴声部（527 个音符），保留标志性三全音与 54 处双音和弦。",
    "practiceTips": [
      "开篇 A4–E♭5 三全音双音在偏近琴码处果断咬弦起奏，突出清晰的不协和张力。",
      "3/4 拍圆舞曲第一拍给出扎实下弓支撑，第二、三拍弹性收束保持舞蹈推进感。",
      "54 处双音重音前提前摆好左手双指框架，确保两条琴弦同时清晰发声。"
    ]
  },
  {
    "id": "vmp-garrett-mountain-king",
    "slug": "grieg-hall-of-the-mountain-king-violin",
    "instrument": "violin",
    "titleZh": "山魔王的宫殿（《培尔·金特》第一组曲）",
    "titleEn": "In the Hall of the Mountain King",
    "composer": "爱德华·格里格 Edvard Grieg",
    "category": "classical",
    "difficulty": 4,
    "difficultyLabel": "4 级",
    "bpm": 120,
    "tempoMarking": "Alla marcia e molto marcato",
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
    "totalBeats": 112,
    "noteCount": 160,
    "description": "格里格 1875 年《培尔·金特》第一组曲《山魔王的宫殿》，d 小调 4/4 拍，160 个音符。",
    "techniqueFocus": [
      "进行曲八分颗粒顿弓",
      "从极弱到强长程渐强",
      "加速推进拍感稳定"
    ],
    "accentColor": "#fb923c",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vmp-garrett-mountain-king.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "Lynri-Watts/midi-model-fork",
    "popularityScore": 92,
    "names": {
      "officialZh": "山魔王的宫殿",
      "officialEn": "In the Hall of the Mountain King",
      "original": "I Dovregubbens hall",
      "originalLang": "Norwegian"
    },
    "year": "1875",
    "eraOrStyle": "挪威民族浪漫派戏剧配乐 · Norwegian Romantic Incidental Music",
    "detailedIntro": "《山魔王的宫殿》出自挪威作曲家爱德华·格里格 1875 年为诗剧《培尔·金特》创作的配乐。全曲以一条小调主题不断反复、逐轮渐强并加速。本谱取自独奏小提琴轨（160 个音符），涵盖拨弦、短促顿弓与震音层次，结构紧凑，适合练习长线条渐强。",
    "practiceTips": [
      "开篇主题保持极轻贴弦与短弓段，音量压在 pp 至 p，为后续逐轮渐强留足空间。",
      "每句结尾的二分或四分重音给予清晰食指咬弦，再迅速回归轻巧八分音符步伐。",
      "随乐段反复逐步增加弓速并移近琴码，末段用饱满下半弓强奏收尾。"
    ]
  },
  {
    "id": "vcl-butterfly-lovers",
    "slug": "butterfly-lovers-violin",
    "instrument": "violin",
    "titleZh": "梁祝小提琴协奏曲",
    "titleEn": "The Butterfly Lovers Violin Concerto",
    "composer": "何占豪 / 陈钢 He Zhanhao & Chen Gang",
    "category": "classical",
    "difficulty": 7,
    "difficultyLabel": "7 级",
    "bpm": 68,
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
    "totalBeats": 206.5,
    "noteCount": 352,
    "description": "何占豪、陈钢 1959 年《梁祝小提琴协奏曲》引子与爱情主题独奏谱，G 大调 4/4 拍，352 个音符。",
    "techniqueFocus": [
      "戏曲风揉弦与慢弓",
      "跨八度圆润滑音换把",
      "三五连音上行渐强"
    ],
    "accentColor": "#e11d48",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-butterfly-lovers.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "eat-sleep-code-repeat-it/mumupu",
    "bowingSource": "unverified",
    "popularityScore": 98,
    "names": {
      "officialZh": "梁祝小提琴协奏曲",
      "officialEn": "The Butterfly Lovers Violin Concerto",
      "original": "梁山伯与祝英台小提琴协奏曲",
      "originalLang": "Chinese (Instrumental)"
    },
    "year": "1959",
    "eraOrStyle": "中国现当代民族交响协奏曲 · Chinese Violin Concerto",
    "detailedIntro": "《梁山伯与祝英台》小提琴协奏曲由何占豪与陈钢 1959 年创作完成，首演由俞丽拿担任独奏。作品采用奏鸣曲式结构并融入越剧唱腔音调与滑音手法。本谱为 G 大调引子与爱情主题独奏版本（352 个音符），涵盖高音区初呈、低八度重复、展开过渡与尾声收束。",
    "practiceTips": [
      "主题首次在 A、E 弦进入时用全弓平缓送气，揉弦由慢渐宽，避免换弓处出现断点。",
      "转入低八度 G、D 弦重复时触弦点略近琴马以保证穿透力，左手按弦扎实饱满。",
      "高潮段三连音与上行五连音提前规划好左手指位框架，借上弓渐强自然推向长音。"
    ]
  },
  {
    "id": "vcl-sarasate-zigeunerweisen",
    "slug": "sarasate-zigeunerweisen-op20-violin",
    "instrument": "violin",
    "titleZh": "流浪者之歌（Zigeunerweisen）",
    "titleEn": "Zigeunerweisen, Op. 20",
    "composer": "巴勃罗·德·萨拉萨蒂 Pablo de Sarasate",
    "category": "classical",
    "difficulty": 10,
    "difficultyLabel": "10 级",
    "bpm": 66,
    "tempoMarking": "Moderato - Lento - Allegro molto vivace",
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
    "totalBeats": 539.5,
    "noteCount": 1745,
    "description": "萨拉萨蒂 1878 年《流浪者之歌》Op. 20，c 小调 4/4 拍，1,745 个独奏音符，含多音和弦与快板。",
    "techniqueFocus": [
      "三四音和弦强奏滚弓",
      "高把位跳弓与拨弦",
      "慢板自由弹性揉弦"
    ],
    "accentColor": "#dc2626",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-sarasate-zigeunerweisen.json",
    "maxPolyphony": 4,
    "chordCount": 89,
    "sourceRepo": "Lynri-Watts/midi-model-fork",
    "bowingSource": "none",
    "popularityScore": 98,
    "names": {
      "officialZh": "流浪者之歌",
      "officialEn": "Zigeunerweisen",
      "original": "Zigeunerweisen, Op. 20",
      "originalLang": "German"
    },
    "year": "1878",
    "eraOrStyle": "浪漫派炫技小提琴独奏 · Romantic Virtuoso Showpiece",
    "detailedIntro": "《流浪者之歌》（Zigeunerweisen，Op. 20）由西班牙小提琴家萨拉萨蒂于 1878 年创作，采用匈牙利查尔达什舞曲先慢后快的典型结构。本独奏谱共 1,745 个音符，完整保留多声部三、四音和弦，涵盖开篇宣叙调、慢板歌唱与快速跳弓终段。",
    "practiceTips": [
      "开篇三音与四音和弦在弓根附近迅速抓弦发力，让低弦共鸣稳稳托起音响。",
      "慢板段采用贴弦慢弓与细腻渐进的揉弦，大跨度上行换把可保留自然微滑音。",
      "终曲快板先用 60% 速度练匀十六分音符，弓段留在中弓平衡点方便小跳弓和换弦。"
    ]
  },
  {
    "id": "vcl-saint-saens-rondo-capriccioso",
    "slug": "saint-saens-introduction-and-rondo-capriccioso-violin",
    "instrument": "violin",
    "titleZh": "引子与回旋随想曲（Op. 28）",
    "titleEn": "Introduction and Rondo Capriccioso, Op. 28",
    "composer": "卡米尔·圣-桑 Camille Saint-Saëns",
    "category": "classical",
    "difficulty": 10,
    "difficultyLabel": "10 级",
    "bpm": 104,
    "tempoMarking": "Andante - Allegro ma non troppo",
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
    "totalBeats": 962,
    "noteCount": 2821,
    "description": "圣-桑 1863 年《引子与回旋随想曲》Op. 28，a 小调 2/4 拍，2,821 个音符，含逾百处双三音和弦。",
    "techniqueFocus": [
      "切分回旋轻盈顿弓",
      "双三音和弦纯律把位",
      "急板跨弦琶音弹性"
    ],
    "accentColor": "#b45309",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-saint-saens-rondo-capriccioso.json",
    "maxPolyphony": 3,
    "chordCount": 113,
    "sourceRepo": "Lynri-Watts/midi-model-fork",
    "bowingSource": "none",
    "popularityScore": 97,
    "names": {
      "officialZh": "引子与回旋随想曲",
      "officialEn": "Introduction and Rondo Capriccioso",
      "original": "Introduction et Rondo capriccioso, Op. 28",
      "originalLang": "French"
    },
    "year": "1863",
    "eraOrStyle": "法国浪漫派协奏炫技曲 · French Romantic Virtuoso",
    "detailedIntro": "《引子与回旋随想曲》（Op. 28）由卡米尔·圣-桑于 1863 年专为十九岁的萨拉萨蒂创作，后也因出现在动画《四月是你的谎言》中而被年轻听众熟知。全谱共 2,821 个音符，保留百余处双音与三音和弦，由忧郁的 a 小调引子、切分回旋曲与 A 大调急板尾声构成。",
    "practiceTips": [
      "开篇 a 小调引子避免用力压弦，保持舒展连贯的弓速与适度克制的揉弦。",
      "回旋曲切分主题用中弓偏上半弓的轻盈弹跳带出节奏重音，切忌拉得沉重。",
      "转入 A 大调急板尾声前分段慢练双音三度与高把位换弦音阶，稳定左手框架。"
    ]
  },
  {
    "id": "vcl-chopin-nocturne-20-violin",
    "slug": "chopin-nocturne-20-c-sharp-minor-violin",
    "instrument": "violin",
    "titleZh": "升 c 小调第 20 号夜曲（Op. posth.）",
    "titleEn": "Nocturne No. 20 in C-sharp Minor, Op. posth.",
    "composer": "弗雷德里克·肖邦 / 纳坦·米尔斯坦改编 Chopin / arr. Milstein",
    "category": "classical",
    "difficulty": 7,
    "difficultyLabel": "7 级",
    "bpm": 66,
    "tempoMarking": "Lento con gran espressione",
    "timeSignature": {
      "numerator": 4,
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
    "totalBeats": 204,
    "noteCount": 478,
    "description": "肖邦 1830 年《升 c 小调第 20 号夜曲》（米尔斯坦改编小提琴版），4/4 拍，478 个音符。",
    "techniqueFocus": [
      "升 c 小调低音共鸣",
      "抒情双音与华彩连弓",
      "长乐句无痕换弓"
    ],
    "accentColor": "#6366f1",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-chopin-nocturne-20-violin.json",
    "maxPolyphony": 2,
    "chordCount": 34,
    "sourceRepo": "Lynri-Watts/midi-model-fork",
    "bowingSource": "none",
    "popularityScore": 96,
    "names": {
      "officialZh": "升 c 小调第 20 号夜曲",
      "officialEn": "Nocturne No. 20 in C-sharp Minor",
      "original": "Nocturne en ut dièse mineur, op. posth.",
      "originalLang": "French"
    },
    "year": "1830",
    "eraOrStyle": "浪漫派抒情小提琴改编名曲 · Romantic Lyric Transcription",
    "detailedIntro": "肖邦 1830 年创作的《升 c 小调夜曲》（遗作）经小提琴家纳坦·米尔斯坦改编为小提琴与钢琴曲，成为常用音乐会返场曲目，也曾出现在电影《钢琴家》配乐中。本谱共 478 个音符，含三十余处双音，保留歌唱主题、装饰音颤音、尾声快速音阶华彩与升 C 大调尾音。",
    "practiceTips": [
      "主题初现尽量用长连弓并在略近指板处触弦，呈现柔和内敛的音色。",
      "针对升 c 小调的升 G、升 D 与重升 F，借助空弦与纯五度细心核准指距。",
      "尾声轻盈的上下行音阶华彩保持右手腕完全松弛，自然落回平静尾音。"
    ]
  },
  {
    "id": "vcl-franck-violin-sonata-1",
    "slug": "franck-violin-sonata-in-a-major-1-violin",
    "instrument": "violin",
    "titleZh": "A 大调小提琴奏鸣曲（第一乐章）",
    "titleEn": "Violin Sonata in A Major: I. Allegretto ben moderato",
    "composer": "塞萨尔·弗兰克 César Franck",
    "category": "classical",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 78,
    "tempoMarking": "Allegretto ben moderato",
    "timeSignature": {
      "numerator": 9,
      "denominator": 8
    },
    "keySignature": {
      "tonic": "A",
      "mode": "major",
      "sharps": 3,
      "labelZh": "A 大调 (3♯)",
      "labelEn": "A Major (3♯)"
    },
    "pickupBeats": 0,
    "totalBeats": 507,
    "noteCount": 311,
    "description": "弗兰克 1886 年《A 大调小提琴奏鸣曲》第一乐章，9/8 拍，311 个音符，呈现循环主题动机。",
    "techniqueFocus": [
      "9/8 拍长句附点连弓",
      "频繁转调半音指距",
      "强弱交替音色梯度"
    ],
    "accentColor": "#0284c7",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-franck-violin-sonata-1.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "baojie/violin",
    "bowingSource": "unverified",
    "popularityScore": 93,
    "names": {
      "officialZh": "A 大调小提琴奏鸣曲第一乐章",
      "officialEn": "Violin Sonata in A Major: I",
      "original": "Sonate pour violon et piano en la majeur",
      "originalLang": "French"
    },
    "year": "1886",
    "eraOrStyle": "法比学派浪漫派室内乐巅峰 · Franco-Belgian Romantic Sonata",
    "detailedIntro": "《A 大调小提琴奏鸣曲》是塞萨尔·弗兰克于 1886 年献给比利时小提琴家欧仁·伊萨伊的结婚礼物，是十九世纪重要的室内乐奏鸣曲。第一乐章标为“Allegretto ben moderato”（中庸的小快板），采用 9/8 拍，围绕标志性的下行三度动机展开多次转调。",
    "practiceTips": [
      "按每小节三大拍（附点四分音符）推进 9/8 拍长句，避免把每个八分音符拉碎。",
      "中段频繁转调处提前预读临时升降号，左手导指换把平稳保持连贯线条。",
      "高潮段不要仅靠猛压增加音量，改为加快弓速并略贴近琴马以保持声音通透。"
    ]
  },
  {
    "id": "vcl-bach-bwv1007-prelude-violin",
    "slug": "bach-cello-suite-1-bwv1007-prelude-violin",
    "instrument": "violin",
    "titleZh": "第一无伴奏大提琴组曲前奏曲（BWV 1007）",
    "titleEn": "Cello Suite No. 1, BWV 1007: I. Prelude",
    "composer": "约翰·塞巴斯蒂安·巴赫 J. S. Bach",
    "category": "classical",
    "difficulty": 6,
    "difficultyLabel": "6 级",
    "bpm": 76,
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
    "totalBeats": 168,
    "noteCount": 656,
    "description": "巴赫 1720 年《第一无伴奏大提琴组曲》BWV 1007 前奏曲（小提琴移调 D 大调版），4/4 拍，656 个音符。",
    "techniqueFocus": [
      "十六分跨弦分解琶音",
      "空弦低音支点凸显",
      "属音持续音渐强推进"
    ],
    "accentColor": "#b45309",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-bach-bwv1007-prelude-violin.json",
    "maxPolyphony": 3,
    "chordCount": 1,
    "sourceRepo": "Lynri-Watts/midi-model-fork",
    "bowingSource": "none",
    "popularityScore": 95,
    "names": {
      "officialZh": "第一无伴奏大提琴组曲前奏曲",
      "officialEn": "Cello Suite No. 1: I. Prelude",
      "original": "Suite Nr. 1 in G-Dur, BWV 1007: Prélude",
      "originalLang": "German"
    },
    "year": "1720",
    "eraOrStyle": "巴洛克无伴奏分解和声名曲 · Baroque Solo Prelude",
    "detailedIntro": "巴赫《G 大调第一无伴奏大提琴组曲》（BWV 1007）开篇《前奏曲》以分解和弦织体著称。因小提琴定弦（G–D–A–E）比大提琴（C–G–D–A）高纯五度加八度，按原指法结构移调至 D 大调（2♯）演奏既能保留完整 656 个音符与尾声三音和弦，也便于发挥空弦共鸣。",
    "practiceTips": [
      "右肘随四根弦高度做柔顺小幅弧线运动，避免生硬折腕造成相邻弦杂音。",
      "每组十六分音符分解和弦轻托最低根音与最高旋律支点，分出和声层次。",
      "后半段反复回到空弦 A 的持续音爬坡乐句由弱渐强推进，稳落于终结和弦。"
    ]
  },
  {
    "id": "vcl-schubert-ave-maria-d839",
    "slug": "schubert-ave-maria-d839-violin",
    "instrument": "violin",
    "titleZh": "圣母颂（舒伯特 D. 839）",
    "titleEn": "Ave Maria, D. 839",
    "composer": "弗朗茨·舒伯特 Franz Schubert",
    "category": "classical",
    "difficulty": 5,
    "difficultyLabel": "5 级",
    "bpm": 56,
    "tempoMarking": "Adagio",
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
    "totalBeats": 214.0833,
    "noteCount": 240,
    "description": "舒伯特 1825 年《圣母颂》D. 839 第一小提琴旋律版，F 大调 4/4 拍，240 个音符。",
    "techniqueFocus": [
      "慢速长音匀速控弓",
      "三连音装饰气口呼吸",
      "中高把位柔和揉弦"
    ],
    "accentColor": "#38bdf8",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-schubert-ave-maria-d839.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "bitmidi.com",
    "bowingSource": "none",
    "popularityScore": 95,
    "names": {
      "officialZh": "舒伯特圣母颂",
      "officialEn": "Ave Maria (Schubert, D. 839)",
      "original": "Ellens dritter Gesang, D. 839",
      "originalLang": "German"
    },
    "year": "1825",
    "eraOrStyle": "浪漫派古典艺术歌曲改编 · Romantic Sacred Aria",
    "detailedIntro": "《爱伦的第三首诗——圣母颂》（D. 839，Op. 52 No. 6）由舒伯特于 1825 年根据沃尔特·司各特长诗谱曲，后经德国小提琴家威廉密改编为小提琴独奏版本。本谱取自 F 大调第一小提琴主旋律声部，共 240 个音符，节奏舒缓平稳。",
    "practiceTips": [
      "长音起弓前先轻柔贴弦再平稳送弓，避免弓根起音过于生硬。",
      "三连音与附点装饰音群轻柔嵌入 56 BPM 节拍底盘，不要抢拍。",
      "在乐句高点适当加入温暖连贯的揉弦，句末放慢弓速自然减弱。"
    ]
  },
  {
    "id": "vcl-ma-sicong-nostalgia",
    "slug": "ma-sicong-nostalgia-sixiangqu-violin",
    "instrument": "violin",
    "titleZh": "思乡曲（《内蒙组曲》第二首）",
    "titleEn": "Nostalgia (Sixiangqu)",
    "composer": "马思聪 Ma Sicong",
    "category": "classical",
    "difficulty": 6,
    "difficultyLabel": "6 级",
    "bpm": 68,
    "tempoMarking": "Andante espressivo",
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
    "totalBeats": 197.5,
    "noteCount": 373,
    "description": "马思聪 1937 年《思乡曲》（《内蒙组曲》第二首），C 大调 4/4 拍，373 个音符。",
    "techniqueFocus": [
      "宽广音域连弓揉弦",
      "五声民歌换把与滑音",
      "再现部高把位轻柔唱"
    ],
    "accentColor": "#be123c",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-ma-sicong-nostalgia.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "eat-sleep-code-repeat-it/mumupu",
    "bowingSource": "unverified",
    "popularityScore": 95,
    "names": {
      "officialZh": "思乡曲",
      "officialEn": "Nostalgia (Sixiangqu)",
      "original": "思乡曲（《内蒙组曲》第二首）",
      "originalLang": "Chinese (Instrumental)"
    },
    "year": "1937",
    "eraOrStyle": "中国近现代小提琴独奏经典 · Chinese Modern Violin Classic",
    "detailedIntro": "《思乡曲》创作于 1937 年，是马思聪《内蒙组曲》（原名《绥远组曲》）的第二首，旋律取材于绥远民歌《城墙上跑马》。全曲共 373 个音符，采用三部曲式结构，依次经历低中音区主题初呈、音区上扬的中段变奏以及高八度安静再现。",
    "practiceTips": [
      "第一段在低中音区保持贴弦稳健，换弓衔接尽量平滑均匀。",
      "中段节奏趋紧、音区升高时逐步加宽揉弦幅度并加快弓速，推开力度层次。",
      "再现部进入高把位轻唱时减轻右手下压力，保持慢弓通透干净。"
    ]
  },
  {
    "id": "vcl-fishermens-song-at-dusk",
    "slug": "fishermens-song-at-dusk-yuzhou-changwan-violin",
    "instrument": "violin",
    "titleZh": "渔舟唱晚",
    "titleEn": "Fishermen’s Song at Dusk (Yuzhou Changwan)",
    "composer": "娄树华 / 黎国荃改编 Lou Shuhua / arr. Li Guoquan",
    "category": "classical",
    "difficulty": 6,
    "difficultyLabel": "6 级",
    "bpm": 72,
    "tempoMarking": "Andante - Allegro",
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
    "totalBeats": 357,
    "noteCount": 486,
    "description": "娄树华曲、黎国荃改编《渔舟唱晚》小提琴独奏版，C 大调 4/4 拍，486 个音符。",
    "techniqueFocus": [
      "散板引子三十二分琶音",
      "五声音阶圆润连弓",
      "后段快弓递增推进"
    ],
    "accentColor": "#0d9488",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-fishermens-song-at-dusk.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "eat-sleep-code-repeat-it/mumupu",
    "bowingSource": "unverified",
    "popularityScore": 95,
    "names": {
      "officialZh": "渔舟唱晚",
      "officialEn": "Fishermen’s Song at Dusk",
      "original": "渔舟唱晚",
      "originalLang": "Chinese (Instrumental)"
    },
    "year": "1936",
    "eraOrStyle": "中国传统古典名曲小提琴改编 · Chinese Classical Masterpiece",
    "detailedIntro": "《渔舟唱晚》由古筝演奏家娄树华于二十世纪三十年代整理创作，经小提琴家黎国荃改编为小提琴独奏曲，后亦因长期用作中央电视台《天气预报》背景音乐而广为人知。本谱共 486 个音符，包含散板涟漪引子、慢板主题、渐快的归舟乐段与安静尾声。",
    "practiceTips": [
      "开篇仿古筝刮奏的快速三十二分音符保持左手松弛顺滑，用轻盈连弓带过。",
      "慢板主题突出五声音阶的音程起落，长音处加以适度克制的揉弦。",
      "后段快板归舟段落改用中弓紧凑分弓，由弱渐强加速后再平稳收静。"
    ]
  },
  {
    "id": "vcl-liu-tianhua-liangxiao",
    "slug": "liu-tianhua-liangxiao-beautiful-evening-violin",
    "instrument": "violin",
    "titleZh": "良宵（除夜小唱）",
    "titleEn": "Beautiful Evening (Liangxiao)",
    "composer": "刘天华 Liu Tianhua",
    "category": "classical",
    "difficulty": 5,
    "difficultyLabel": "5 级",
    "bpm": 64,
    "tempoMarking": "Andante con moto",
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
    "totalBeats": 130,
    "noteCount": 231,
    "description": "刘天华 1928 年除夕创作的《良宵》（原名《除夜小唱》），D 大调 4/4 拍，231 个音符。",
    "techniqueFocus": [
      "D 大调清亮歌唱音色",
      "十六分五声回旋灵活",
      "由弱至强弓段展开"
    ],
    "accentColor": "#f59e0b",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-liu-tianhua-liangxiao.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "eat-sleep-code-repeat-it/mumupu",
    "bowingSource": "unverified",
    "popularityScore": 91,
    "names": {
      "officialZh": "良宵",
      "officialEn": "Beautiful Evening (Liangxiao)",
      "original": "良宵（原名《除夜小唱》）",
      "originalLang": "Chinese (Instrumental)"
    },
    "year": "1928",
    "eraOrStyle": "中国近现代弓弦独奏名作 · Chinese Bowed-String Classic",
    "detailedIntro": "《良宵》（原名《除夜小唱》）由刘天华于 1928 年农历除夕即兴创作，与《病中吟》《空山鸟语》等并列为其代表性弓弦独奏小品。本谱采用明亮的 D 大调（231 个音符），旋律流畅简练，适合二胡与小提琴共同语汇的抒情练习。",
    "practiceTips": [
      "开篇中强（mf）乐句用舒展的中上半弓演奏，连弓内的换弦保持圆润柔和。",
      "连续四个十六分音符的五声回旋走句中左手抬落轻巧干脆，避免粘滞。",
      "中段从弱奏（p）渐强（f）时逐步加快弓速并加长用弓，自然推开音量。"
    ]
  },
  {
    "id": "vcl-teng-bang-chhun-hong",
    "slug": "teng-yu-hsien-bang-chhun-hong-violin",
    "instrument": "violin",
    "titleZh": "望春风",
    "titleEn": "Bāng Chhun-hong (Longing for the Spring Breeze)",
    "composer": "邓雨贤 Yu-hsien Teng",
    "category": "classical",
    "difficulty": 4,
    "difficultyLabel": "4 级",
    "bpm": 76,
    "tempoMarking": "Andante",
    "timeSignature": {
      "numerator": 4,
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
    "totalBeats": 140,
    "noteCount": 195,
    "description": "邓雨贤 1933 年《望春风》小提琴独奏版，降 A 大调 4/4 拍，195 个音符。",
    "techniqueFocus": [
      "降 A 调低指音准",
      "附点歌谣长弓连奏",
      "三四把位圆润换把"
    ],
    "accentColor": "#10b981",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-teng-bang-chhun-hong.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "Tsung-Ping/Violin-Fingering-Generation",
    "bowingSource": "none",
    "popularityScore": 91,
    "names": {
      "officialZh": "望春风",
      "officialEn": "Longing for the Spring Breeze",
      "original": "望春風",
      "originalLang": "Chinese (Hokkien)"
    },
    "year": "1933",
    "eraOrStyle": "经典华语民谣小提琴独奏 · Taiwanese Folk Violin Classic",
    "detailedIntro": "《望春风》（Bāng Chhun-hong）由邓雨贤作曲、李临秋填词，1933 年问世，是流传甚广的台湾五声音阶抒情民谣。本谱取自台北艺术大学小提琴指法学术语料库（TNUA Violin Fingering Dataset）降 A 大调独奏版本，共 195 个音符。",
    "practiceTips": [
      "降 A 大调含四个降号（B♭、E♭、A♭、D♭），练习时多核对低 1 指与半音指距。",
      "附点四分加八分音符乐句在长音后半拍自然送气，避免拉成生硬停顿。",
      "第二遍上行到高把位时保持左手虎口放松，揉弦均匀柔和。"
    ]
  },
  {
    "id": "vcl-teng-u-ia-hue",
    "slug": "teng-yu-hsien-u-ia-hue-violin",
    "instrument": "violin",
    "titleZh": "雨夜花",
    "titleEn": "Ú-iā-hue (Rainy Night Flower)",
    "composer": "邓雨贤 Yu-hsien Teng",
    "category": "classical",
    "difficulty": 4,
    "difficultyLabel": "4 级",
    "bpm": 72,
    "tempoMarking": "Andante espressivo",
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
    "totalBeats": 174,
    "noteCount": 226,
    "description": "邓雨贤 1934 年《雨夜花》G 大调小提琴独奏变奏版，4/4 拍，226 个音符。",
    "techniqueFocus": [
      "G 大调歌唱与变奏",
      "细密装饰音群连弓",
      "句末渐弱弓尖呼吸"
    ],
    "accentColor": "#06b6d4",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-teng-u-ia-hue.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "Tsung-Ping/Violin-Fingering-Generation",
    "bowingSource": "none",
    "popularityScore": 90,
    "names": {
      "officialZh": "雨夜花",
      "officialEn": "Rainy Night Flower",
      "original": "雨夜花",
      "originalLang": "Chinese (Hokkien)"
    },
    "year": "1934",
    "eraOrStyle": "经典华语民谣小提琴独奏 · Taiwanese Folk Violin Classic",
    "detailedIntro": "《雨夜花》（Ú-iā-hue）由邓雨贤作曲、周添旺填词，1934 年发表，以四句体五声音阶旋律著称。本谱源自 TNUA 专业小提琴指法学术语料库（G 大调，226 个音符），包含主题呈示以及进入高把位的装饰变奏段。",
    "practiceTips": [
      "主题呈示时采用平稳全弓连奏，发挥 G 大调空弦共鸣使中音区通透圆润。",
      "变奏段进入 E 弦高把位时提前规划换把导指，右手触弦点略靠近琴马。",
      "每句收尾逐步减轻弓压并放慢弓速，做好清晰的渐弱收束。"
    ]
  },
  {
    "id": "vcl-huang-haihuai-horse-racing",
    "slug": "horse-racing-saima-violin",
    "instrument": "violin",
    "titleZh": "赛马",
    "titleEn": "Horse Racing (Saima)",
    "composer": "黄海怀 Huang Haihuai",
    "category": "classical",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 156,
    "tempoMarking": "Allegro con brio",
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
    "totalBeats": 237.875,
    "noteCount": 545,
    "description": "黄海怀 1964 年《赛马》F 大调小提琴改编版，2/4 拍，545 个音符，含 47 处双音。",
    "techniqueFocus": [
      "高速快弓与马蹄切分",
      "47 处双音同时起振",
      "慢段长调与快弓切换"
    ],
    "accentColor": "#ea580c",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-huang-haihuai-horse-racing.json",
    "maxPolyphony": 2,
    "chordCount": 47,
    "sourceRepo": "hsdllcw/everyonepiano-music-database",
    "bowingSource": "none",
    "popularityScore": 97,
    "names": {
      "officialZh": "赛马",
      "officialEn": "Horse Racing (Saima)",
      "original": "赛马",
      "originalLang": "Chinese (Instrumental)"
    },
    "year": "1964",
    "eraOrStyle": "中国民族弓弦炫技经典 · Chinese Virtuoso String Showpiece",
    "detailedIntro": "《赛马》由黄海怀创作于 1964 年，原为二胡独奏曲，取材于内蒙古那达慕赛马场景，也常被改编用于小提琴独奏演出。本谱采用 F 大调（1♭），545 个音符落于 D4–F6 音域，保留 47 处双音、疾驰切分节奏、抒情中段与加速尾声。",
    "practiceTips": [
      "主部 156 BPM 保持中弓紧凑分弓，重拍附点音干脆抓弦加速做出清晰颗粒。",
      "47 处双音段落调整右臂高度贴合双弦平面，保证高音与低音同时清晰发声。",
      "中段转为宽广连弓的草原长调，为末段加速冲刺做好速度与力度反差。"
    ]
  },
  {
    "id": "vcl-abing-erquan-yingyue",
    "slug": "abing-erquan-yingyue-violin",
    "instrument": "violin",
    "titleZh": "二泉映月",
    "titleEn": "Moon Reflected on the Second Spring (Erquan Yingyue)",
    "composer": "阿炳（华彦钧） Abing (Hua Yanjun)",
    "category": "classical",
    "difficulty": 6,
    "difficultyLabel": "6 级",
    "bpm": 62,
    "tempoMarking": "Adagio",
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
    "totalBeats": 157.4167,
    "noteCount": 209,
    "description": "华彦钧（阿炳）创作、1950 年录音留存的《二泉映月》小提琴版，C 大调 4/4 拍，209 个音符。",
    "techniqueFocus": [
      "低中弦沉稳贴弦慢弓",
      "下行叹息气口呼吸",
      "变奏渐强弓速控制"
    ],
    "accentColor": "#475569",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vcl-abing-erquan-yingyue.json",
    "maxPolyphony": 3,
    "chordCount": 22,
    "sourceRepo": "hsdllcw/everyonepiano-music-database",
    "bowingSource": "none",
    "popularityScore": 96,
    "names": {
      "officialZh": "二泉映月",
      "officialEn": "Moon Reflected on the Second Spring",
      "original": "二泉映月",
      "originalLang": "Chinese (Instrumental)"
    },
    "year": "1950",
    "eraOrStyle": "中国传统民族弓弦巅峰 · Chinese Bowed-String Masterpiece",
    "detailedIntro": "《二泉映月》由无锡民间音乐家华彦钧（阿炳）创作，1950 年由杨荫浏录音留存，后多次被改编为小提琴独奏与弦乐合奏版本。本谱为 C 大调 4/4 拍，共 209 个音符，围绕五声下行叹息动机展开多段递进变奏，音区由低向高逐层推进后再回归沉静。",
    "practiceTips": [
      "以贴近琴弦的沉稳臂重缓慢送弓，模仿原曲二胡厚实凝练的音色，避免飘浮。",
      "在标志性下行乐句与长音转折处适当融入缓慢揉弦，分清句与句的气口。",
      "随各段变奏音区逐步升高，通过拉宽弓长与靠近琴马稳步增加音量。"
    ]
  }
];
