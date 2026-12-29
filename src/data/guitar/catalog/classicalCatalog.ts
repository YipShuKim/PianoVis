import type { GuitarSongCatalogEntry } from '../../../types/guitar';

/**
 * Authentic public-domain Classical Solo Guitar catalog (100 works).
 *
 * Open-Source Score Repositories:
 * - MutopiaProject/MutopiaProject (Tárrega, Anonymous Spanish Romance, J. S. Bach BWV 996/997/999/1006a,
 *   Milán, Carulli)
 * - GCraftsman/pd-score-corpus (CC0 PDMX: J. S. Bach BWV 1000 Fugue, Scarlatti K. 77)
 * - maximoskp/classical_guitar_midi (Tárrega, Albéniz, Bach Lute Suites & Chaconne BWV 1004,
 *   Barrios Mangoré, Sor, Giuliani, Sanz, Milán, Narváez, Mudarra, Dowland, Weiss, Visée,
 *   Mertz, Coste, Carulli, Carcassi, Paganini, Granados, Scarlatti, Chopin)
 */
export const GUITAR_CLASSICAL_CATALOG: GuitarSongCatalogEntry[] = [
  {
    "id": "gcl-anon-romance",
    "slug": "romance-anonimo-guitar",
    "instrument": "guitar",
    "titleZh": "爱的罗曼史（Romance Anónimo）",
    "titleEn": "Romance Anónimo (Spanish Romance)",
    "composer": "无名氏 Anonymous",
    "category": "classical",
    "difficulty": 4,
    "difficultyLabel": "4 级",
    "bpm": 112,
    "tempoMarking": "Andante",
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
    "totalBeats": 95,
    "noteCount": 308,
    "description": "十九世纪西班牙流传的吉他独奏小品，分为 e 小调与 E 大调两段，以三连音分解伴奏衬托高音旋律。",
    "techniqueFocus": [
      "三连音分解和弦",
      "高音弦旋律突出",
      "大横按转换"
    ],
    "accentColor": "#b45309",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-anon-romance.json",
    "maxPolyphony": 2,
    "chordCount": 36,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 100,
    "year": "19 c.",
    "eraOrStyle": "西班牙浪漫小品 · Spanish Romance",
    "detailedIntro": "《爱的罗曼史》是十九世纪末流传于西班牙吉他界、作者不详的独奏小品，二十世纪中叶因纳西索·耶佩斯为电影录制而广为人知。全曲采用 e 小调与 E 大调两段结构，每小节以低音和高音旋律配合连续的三连音分解音型构成，常用于训练右手均匀度与左手把位移动。",
    "practiceTips": [
      "右手按 p-a-m-i 顺序弹奏三连音，略微加强 a 指力度以突出第一弦旋律，保持 m、i 指音色平稳。",
      "左手从第七把位大横按移向第五、第二把位时，先放松指压，保留食指轻贴琴弦作导向以减少断音与杂音。",
      "中段转入 E 大调时可略微调整右手触弦位置，用前后两段的音色差异区分调性转换。"
    ],
    "names": {
      "officialZh": "爱的罗曼史（Romance Anónimo）",
      "officialEn": "Romance Anónimo (Spanish Romance)",
      "original": "Romance Anónimo",
      "originalLang": "Spanish"
    }
  },
  {
    "id": "gcl-tarrega-alhambra",
    "slug": "tarrega-recuerdos-de-la-alhambra-guitar",
    "instrument": "guitar",
    "titleZh": "阿尔罕布拉宫的回忆",
    "titleEn": "Recuerdos de la Alhambra",
    "composer": "弗朗西斯科·塔雷加 Francisco Tárrega",
    "category": "classical",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 62,
    "tempoMarking": "Andante (Tremolo)",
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
    "totalBeats": 174,
    "noteCount": 1338,
    "description": "塔雷加 1896 年创作的 a 小调轮指代表作，以连续的三十二分音符与低音分解和弦构成。",
    "techniqueFocus": [
      "p-a-m-i 轮指",
      "低音琶音平衡",
      "换把不断连"
    ],
    "accentColor": "#d97706",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-tarrega-alhambra.json",
    "maxPolyphony": 4,
    "chordCount": 2,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 99,
    "year": "1896",
    "eraOrStyle": "浪漫派轮指经典 · Romantic Tremolo",
    "detailedIntro": "《阿尔罕布拉宫的回忆》写于 1896 年，是塔雷加在格拉纳达旅行后创作的轮指独奏曲。全曲由 a 小调第一段、A 大调第二段与再现尾声组成，高音声部持续使用 p-a-m-i 轮指形成连贯长音效果，低音与内声部由拇指 p 在不同把位间弹奏分解和声。",
    "practiceTips": [
      "慢练轮指时让每拍四个音时值均匀，重点检查 a 指是否偏晚或偏弱，再用节拍器逐步提速。",
      "单独弹出拇指 p 的低音线条并核对指法，确认换把瞬间低音能够保持不断。",
      "转入 A 大调后适当减轻右手触弦力度，并注意控制手腕放松，避免长时间轮指引发紧张。"
    ],
    "names": {
      "officialZh": "阿尔罕布拉宫的回忆",
      "officialEn": "Recuerdos de la Alhambra",
      "original": "Recuerdos de la Alhambra",
      "originalLang": "Spanish"
    }
  },
  {
    "id": "gcl-tarrega-lagrima",
    "slug": "tarrega-lagrima-guitar",
    "instrument": "guitar",
    "titleZh": "泪（前奏曲）",
    "titleEn": "Lágrima (Prelude)",
    "composer": "弗朗西斯科·塔雷加 Francisco Tárrega",
    "category": "classical",
    "difficulty": 4,
    "difficultyLabel": "4 级",
    "bpm": 60,
    "tempoMarking": "Andante",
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
    "totalBeats": 47,
    "noteCount": 132,
    "description": "塔雷加 1891 年创作的 E 大调前奏曲，全曲仅十六小节，分为 E 大调与 e 小调两个对称乐段。",
    "techniqueFocus": [
      "高音连奏与揉弦",
      "横按与空弦衔接",
      "大小调力度对比"
    ],
    "accentColor": "#c2410c",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-tarrega-lagrima.json",
    "maxPolyphony": 4,
    "chordCount": 37,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 96,
    "year": "1891",
    "eraOrStyle": "浪漫派前奏曲 · Romantic Prelude",
    "detailedIntro": "《泪》作于 1891 年，是塔雷加篇幅最短的前奏曲之一。全曲采用 E 大调开篇，中段转入 e 小调后再回到 E 大调结束。乐谱以双声部和短小和弦为主，多处利用吉他高音空弦与按弦交替，适合练习低音保留与旋律连贯。",
    "practiceTips": [
      "第二小节起尽量保持低音持续到下一个和声变化，按弦手指立起以免碰哑相邻空弦。",
      "旋律停在高音 B 与升 G 时可加入幅度克制的左手揉弦，帮助延长余音。",
      "进入 e 小调中段时适当放低力度至 p 或 mp，回到 E 大调后再恢复清晰明亮的触弦。"
    ],
    "names": {
      "officialZh": "泪（前奏曲）",
      "officialEn": "Lágrima (Prelude)",
      "original": "Lágrima",
      "originalLang": "Spanish"
    }
  },
  {
    "id": "gcl-tarrega-adelita",
    "slug": "tarrega-adelita-guitar",
    "instrument": "guitar",
    "titleZh": "阿德莉塔（玛祖卡）",
    "titleEn": "Adelita (Mazurka)",
    "composer": "弗朗西斯科·塔雷加 Francisco Tárrega",
    "category": "classical",
    "difficulty": 5,
    "difficultyLabel": "5 级",
    "bpm": 80,
    "tempoMarking": "Andante",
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
    "totalBeats": 47,
    "noteCount": 122,
    "description": "塔雷加 1891 年写成的 e 小调玛祖卡舞曲，包含 e 小调与 E 大调两段，常用滑音与装饰倚音。",
    "techniqueFocus": [
      "圆润滑音控制",
      "第二拍重音弹性",
      "大小调换把"
    ],
    "accentColor": "#b45309",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-tarrega-adelita.json",
    "maxPolyphony": 4,
    "chordCount": 32,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 92,
    "year": "1891",
    "eraOrStyle": "浪漫派玛祖卡 · Romantic Mazurka",
    "detailedIntro": "《阿德莉塔》作于 1891 年，是塔雷加题献给友人女儿的玛祖卡小品。A 段为 e 小调，采用高把位下行滑音与半音经过音；B 段转为 E 大调，以双音三度和分解和弦推进，结构规整，体现了十九世纪西班牙吉他沙龙舞曲的特征。",
    "practiceTips": [
      "弹奏 A 段高把位下行滑音时减轻左手指压但不要离弦，减少手指刮弦声。",
      "玛祖卡舞曲的重音常略微偏向第二拍，练习时不要套用普通圆舞曲的强弱弱模式。",
      "B 段连续出现大横按与双音三度转换，提前安排导向指并保持拇指低音音量均衡。"
    ],
    "names": {
      "officialZh": "阿德莉塔（玛祖卡）",
      "officialEn": "Adelita (Mazurka)",
      "original": "Adelita",
      "originalLang": "Spanish"
    }
  },
  {
    "id": "gcl-tarrega-capricho-arabe",
    "slug": "tarrega-capricho-arabe-guitar",
    "instrument": "guitar",
    "titleZh": "阿拉伯风格随想曲",
    "titleEn": "Capricho Árabe",
    "composer": "弗朗西斯科·塔雷加 Francisco Tárrega",
    "category": "classical",
    "difficulty": 7,
    "difficultyLabel": "7 级",
    "bpm": 66,
    "tempoMarking": "Andantino",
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
    "totalBeats": 285,
    "noteCount": 1085,
    "description": "塔雷加 1892 年题献给布雷通的 d 小调随想曲，结合自由引子、切分伴奏与 D 大调尾段。",
    "techniqueFocus": [
      "自由引子与切分",
      "半音下行和声",
      "d 小调转 D 大调"
    ],
    "accentColor": "#9a3412",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-tarrega-capricho-arabe.json",
    "maxPolyphony": 4,
    "chordCount": 228,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 96,
    "year": "1892",
    "eraOrStyle": "西班牙摩尔风情 · Spanish Romanticism",
    "detailedIntro": "《阿拉伯风格随想曲》完成于 1892 年，题献给西班牙作曲家托马斯·布雷通。全曲以自由节奏的引子开篇，主部为 d 小调，伴奏采用持续的切分节奏型，旋律多用增二度音程，后段转入 D 大调。本标准定弦版将原曲降 D 调弦的超低音 D2 折合到 D3。",
    "practiceTips": [
      "引子的快速音阶乐句可先慢后快处理，落回低音和弦前略作停顿以分清乐句边界。",
      "主旋律频繁出现升 C 与降 B 的交替，左手移把时保持指型紧凑，右手可用适度靠弦突出旋律。",
      "本版已将原曲低音 D2 抬升至 D3，演奏低音 D 时可略增指肉触弦比例以保持扎实听感。"
    ],
    "names": {
      "officialZh": "阿拉伯风格随想曲",
      "officialEn": "Capricho Árabe",
      "original": "Capricho Árabe",
      "originalLang": "Spanish"
    }
  },
  {
    "id": "gcl-tarrega-gran-vals",
    "slug": "tarrega-gran-vals-guitar",
    "instrument": "guitar",
    "titleZh": "大圆舞曲",
    "titleEn": "Gran Vals",
    "composer": "弗朗西斯科·塔雷加 Francisco Tárrega",
    "category": "classical",
    "difficulty": 6,
    "difficultyLabel": "6 级",
    "bpm": 145,
    "tempoMarking": "Tempo di Vals",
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
    "totalBeats": 481,
    "noteCount": 948,
    "description": "塔雷加 1902 年创作的 A 大调音乐会圆舞曲，包含多段对比主题与大量大横按及跨把位跳进。",
    "techniqueFocus": [
      "大横按跨把跳跃",
      "圆舞曲伴奏弹性",
      "双音三度衔接"
    ],
    "accentColor": "#ea580c",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-tarrega-gran-vals.json",
    "maxPolyphony": 4,
    "chordCount": 317,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 95,
    "year": "1902",
    "eraOrStyle": "浪漫派华尔兹 · Romantic Waltz",
    "detailedIntro": "《大圆舞曲》写于 1902 年，是塔雷加为吉他创作的代表性圆舞曲。乐曲以 A 大调开篇，依次展开多段性格不同的圆舞曲主题，其中一段高音旋律后来被广泛用作手机提示音而广为人知。全曲穿插小调插部、双音三度与高把位和弦，对换把准确度要求较高。",
    "practiceTips": [
      "第二、三拍的伴奏和弦尽量轻短干脆，不要拖长粘滞，让第一拍低音推动三拍子律动。",
      "遇到高把位长距离跳进时，视线提前落向目标品格，带动前臂整体平移。",
      "将小调插部单独放慢练习声部衔接，不要为了追求整体速度而忽略乐句清晰度。"
    ],
    "names": {
      "officialZh": "大圆舞曲",
      "officialEn": "Gran Vals",
      "original": "Gran Vals",
      "originalLang": "Spanish"
    }
  },
  {
    "id": "gcl-tarrega-maria",
    "slug": "tarrega-maria-gavotte-guitar",
    "instrument": "guitar",
    "titleZh": "玛丽亚（加沃特舞曲）",
    "titleEn": "María (Gavota)",
    "composer": "弗朗西斯科·塔雷加 Francisco Tárrega",
    "category": "classical",
    "difficulty": 6,
    "difficultyLabel": "6 级",
    "bpm": 75,
    "tempoMarking": "Tempo di Gavotta",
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
    "totalBeats": 100,
    "noteCount": 406,
    "description": "塔雷加 1901 年题献给女儿的 a 小调加沃特舞曲，弱拍起句，中段转入 A 大调形成明暗对比。",
    "techniqueFocus": [
      "弱拍起句与断奏",
      "左手锤音勾音",
      "高低声部独立"
    ],
    "accentColor": "#b45309",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-tarrega-maria.json",
    "maxPolyphony": 4,
    "chordCount": 81,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 75,
    "year": "1901",
    "eraOrStyle": "加沃特舞曲 · Romantic Gavotte",
    "detailedIntro": "《玛丽亚》是塔雷加 1901 年为女儿写下的加沃特舞曲。全曲采用巴洛克加沃特的弱拍起句特征，先以 a 小调展开，配合清晰的断奏与左手圆滑音，随后转为 A 大调，并多次利用吉他空弦保持和声共鸣。",
    "practiceTips": [
      "注意每段弱起小节的节拍位置，避免重拍提前或拖后，让强弱关系清晰。",
      "左手锤音与勾音时指尖垂直起落，避免横拉琴弦导致音准偏移。",
      "对比 a 小调与 A 大调两段音色，重复时可稍微变换右手靠近琴桥或指板的位置。"
    ],
    "names": {
      "officialZh": "玛丽亚（加沃特舞曲）",
      "officialEn": "María (Gavota)",
      "original": "María (Gavota)",
      "originalLang": "Spanish"
    }
  },
  {
    "id": "gcl-tarrega-danza-mora",
    "slug": "tarrega-danza-mora-guitar",
    "instrument": "guitar",
    "titleZh": "摩尔人舞曲",
    "titleEn": "Danza Mora",
    "composer": "弗朗西斯科·塔雷加 Francisco Tárrega",
    "category": "classical",
    "difficulty": 6,
    "difficultyLabel": "6 级",
    "bpm": 110,
    "tempoMarking": "Allegro moderato",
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
    "totalBeats": 160,
    "noteCount": 657,
    "description": "塔雷加 1890 年创作的 e 小调舞曲，采用紧凑的 2/4 拍切分节奏与低音持续音型。",
    "techniqueFocus": [
      "切分和弦扫拨",
      "低音持续音推进",
      "弗里几亚音阶"
    ],
    "accentColor": "#9a3412",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-tarrega-danza-mora.json",
    "maxPolyphony": 4,
    "chordCount": 173,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 74,
    "year": "1890",
    "eraOrStyle": "安达卢西亚舞曲 · Andalusian Dance",
    "detailedIntro": "《摩尔人舞曲》完成于 1890 年，带有明显的安达卢西亚与北非节奏特点。全曲以 2/4 拍重复低音和切分和弦推进，穿插 e 小调与弗里几亚调式旋律以及高把位和弦跳跃。本标准定弦版将原曲部分超低音折合高八度处理。",
    "practiceTips": [
      "低音持续重复段落注意保持右手拇指关节自然回弹，避免手腕发紧导致速度失控。",
      "强拍和弦拨响后适度微松左手制音，让切分节奏干净利落。",
      "虽然部分超低音已折合高八度，演奏时仍须保持低音根音的节拍推动。"
    ],
    "names": {
      "officialZh": "摩尔人舞曲",
      "officialEn": "Danza Mora",
      "original": "Danza Mora",
      "originalLang": "Spanish"
    }
  },
  {
    "id": "gcl-tarrega-endecha",
    "slug": "tarrega-endecha-prelude-guitar",
    "instrument": "guitar",
    "titleZh": "哀歌（前奏曲）",
    "titleEn": "Endecha (Prelude)",
    "composer": "弗朗西斯科·塔雷加 Francisco Tárrega",
    "category": "classical",
    "difficulty": 5,
    "difficultyLabel": "5 级",
    "bpm": 66,
    "tempoMarking": "Andante",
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
    "totalBeats": 53.8333,
    "noteCount": 197,
    "description": "塔雷加 1909 年创作的 d 小调短小前奏曲，常与《祈祷》配对演奏，以慢速和弦连接为主。",
    "techniqueFocus": [
      "柱式和弦平衡",
      "低音与内声部延音",
      "弱力度触弦控制"
    ],
    "accentColor": "#c2410c",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-tarrega-endecha.json",
    "maxPolyphony": 4,
    "chordCount": 49,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 71,
    "year": "1909",
    "eraOrStyle": "哀歌前奏曲 · Romantic Prelude",
    "detailedIntro": "《哀歌》写于 1909 年，常与塔雷加的另一首前奏曲《祈祷》（Oremus）连演。全曲采用 d 小调、2/4 拍，篇幅短小，以缓慢移动的三音、四音柱式和弦和延留音为主要织体。本标准定弦谱面已将原曲超低音 D2 统一折合为 D3。",
    "practiceTips": [
      "速度宜稳而不宜快，先听清每两小节的和声走向与延留音解决。",
      "弹奏三音、四音柱式和弦时确保高音旋律略高于内声部和低音，减少不必要的大幅琶音。",
      "原曲降 D 调弦的低音 D2 已折合到 D3，拨弦时适当使用指肉增加低音厚度。"
    ],
    "names": {
      "officialZh": "哀歌（前奏曲）",
      "officialEn": "Endecha (Prelude)",
      "original": "Endecha",
      "originalLang": "Spanish"
    }
  },
  {
    "id": "gcl-tarrega-alborada",
    "slug": "tarrega-alborada-guitar",
    "instrument": "guitar",
    "titleZh": "晨歌（八音盒）",
    "titleEn": "Alborada (La Cajita de Música)",
    "composer": "弗朗西斯科·塔雷加 Francisco Tárrega",
    "category": "classical",
    "difficulty": 6,
    "difficultyLabel": "6 级",
    "bpm": 65,
    "tempoMarking": "Allegretto",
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
    "totalBeats": 163,
    "noteCount": 857,
    "description": "塔雷加 1899 年的 A 大调小品，副题“八音盒”，以高把位断奏、装饰倚音和快速交替模仿机械音乐盒。",
    "techniqueFocus": [
      "高把位清脆拨弦",
      "紧凑指型跳跃",
      "明亮均匀音色"
    ],
    "accentColor": "#d97706",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-tarrega-alborada.json",
    "maxPolyphony": 4,
    "chordCount": 220,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 71,
    "year": "1899",
    "eraOrStyle": "浪漫派小品 · Romantic Miniature",
    "detailedIntro": "《晨歌》作于 1899 年，副题为“八音盒”（La Cajita de Música）。全曲采用 A 大调、2/4 拍，高把位旋律结合短促断奏、倚音与快速交替分解音型，用来模仿老式八音盒清亮整齐的拨齿声响，在古典吉他曲目中很有辨识度。",
    "practiceTips": [
      "右手适当靠近琴桥拨弦以获得更明亮的音色，同时保持手掌稳定以免碰弦出杂音。",
      "跳跃音程处提前释放前一个音的指压，让短音干净分离。",
      "控制好低音支撑和弦的音量，不要掩盖高音旋律的清晰颗粒。"
    ],
    "names": {
      "officialZh": "晨歌（八音盒）",
      "officialEn": "Alborada (La Cajita de Música)",
      "original": "Alborada (La Cajita de Música)",
      "originalLang": "Spanish"
    }
  },
  {
    "id": "gcl-tarrega-claro-de-luna",
    "slug": "tarrega-claro-de-luna-guitar",
    "instrument": "guitar",
    "titleZh": "月光",
    "titleEn": "Claro de Luna",
    "composer": "弗朗西斯科·塔雷加 Francisco Tárrega",
    "category": "classical",
    "difficulty": 7,
    "difficultyLabel": "7 级",
    "bpm": 60,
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
    "totalBeats": 274,
    "noteCount": 961,
    "description": "收录于公开乐谱库的塔雷加 E 大调抒情慢板曲目，以连续三连音分解伴奏衬托上声部旋律。",
    "techniqueFocus": [
      "三声部织体平衡",
      "长乐句强弱控制",
      "均匀三连音伴奏"
    ],
    "accentColor": "#b45309",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-tarrega-claro-de-luna.json",
    "maxPolyphony": 4,
    "chordCount": 131,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 78,
    "year": "1902",
    "eraOrStyle": "浪漫派夜曲 · Romantic Nocturne",
    "detailedIntro": "这首塔雷加《月光》采用 E 大调、4/4 拍慢板速度，以摇曳的三连音分解伴奏配合上声部长线条旋律构成三声部织体。全曲考验左手保留指、跨弦大横按及右手不同声部间的力度分配，是练习歌唱性慢曲的合适材料。",
    "practiceTips": [
      "用不同力度层次区分低音长音、内声部三连音与高音旋律，避免三层混在一起。",
      "以每四小节为单位规划强弱起伏，只在关键和声转折点适度推高音量。",
      "大横按转换时保持肩臂放松，检查第一弦旋律是否被食指边缘闷住。"
    ],
    "names": {
      "officialZh": "月光",
      "officialEn": "Claro de Luna",
      "original": "Claro de Luna",
      "originalLang": "Spanish"
    }
  },
  {
    "id": "gcl-albeniz-asturias",
    "slug": "albeniz-asturias-guitar",
    "instrument": "guitar",
    "titleZh": "阿斯图里亚斯（传奇）",
    "titleEn": "Asturias (Leyenda)",
    "composer": "伊萨克·阿尔贝尼斯 Isaac Albéniz",
    "category": "classical",
    "difficulty": 9,
    "difficultyLabel": "9 级",
    "bpm": 112,
    "tempoMarking": "Allegro ma non troppo",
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
    "totalBeats": 593,
    "noteCount": 2494,
    "description": "阿尔贝尼斯 1892 年作于钢琴、后改编为吉他的 e 小调代表作，以高速交替拨奏和慢板中段构成。",
    "techniqueFocus": [
      "p-i-m 交替拨奏",
      "跨弦大横按",
      "中段慢板切换"
    ],
    "accentColor": "#991b1b",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-albeniz-asturias.json",
    "maxPolyphony": 6,
    "chordCount": 149,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 99,
    "year": "1892",
    "eraOrStyle": "西班牙民族主义 · Spanish Nationalism",
    "detailedIntro": "《阿斯图里亚斯（传奇）》原为阿尔贝尼斯钢琴套曲《西班牙之歌》首曲，作于 1892 年，经塔雷加与塞戈维亚改编为吉他独奏后成为古典吉他最常演奏的曲目之一。开篇 e 小调让低音旋律穿插在连续的开放高音 B 弦之中，中段转为自由慢板，后段再现快板与尾声。",
    "practiceTips": [
      "开篇交替段落保持高音 B 空弦轻巧均匀，用右手拇指稳定突出低音主旋律。",
      "中段强力柱式和弦与装饰轮指先练稳基本拍点，避免自由呼吸后丢拍。",
      "慢速分别练习右手 p-m-i 交替节奏，逐步提速时保持前臂下沉与手腕灵活。"
    ],
    "names": {
      "officialZh": "阿斯图里亚斯（传奇）",
      "officialEn": "Asturias (Leyenda)",
      "original": "Asturias (Leyenda)",
      "originalLang": "Spanish"
    }
  },
  {
    "id": "gcl-albeniz-granada",
    "slug": "albeniz-granada-guitar",
    "instrument": "guitar",
    "titleZh": "格拉纳达（小夜曲）",
    "titleEn": "Granada (Serenata)",
    "composer": "伊萨克·阿尔贝尼斯 Isaac Albéniz",
    "category": "classical",
    "difficulty": 7,
    "difficultyLabel": "7 级",
    "bpm": 56,
    "tempoMarking": "Allegretto",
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
    "totalBeats": 246,
    "noteCount": 1309,
    "description": "阿尔贝尼斯《西班牙组曲》首曲，1886 年写成，E 大调低音旋律与 e 小调中段构成三部结构。",
    "techniqueFocus": [
      "低音弦旋律歌唱",
      "3/8 拍小夜曲律动",
      "大小调音色对比"
    ],
    "accentColor": "#b91c1c",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-albeniz-granada.json",
    "maxPolyphony": 6,
    "chordCount": 356,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 89,
    "year": "1886",
    "eraOrStyle": "西班牙组曲 · Suite Española",
    "detailedIntro": "《格拉纳达（小夜曲）》创作于 1886 年，原为钢琴《西班牙组曲》第一首，因适合拨弦织体而常被改编为吉他独奏。A 段采用 E 大调，主旋律位于低音声部，配以连续十六分音符分解伴奏；中段转为 e 小调，最后再现 E 大调主题并减弱结束。",
    "practiceTips": [
      "主部旋律在低音弦上，右手拇指可略偏指板方向，用指肉与指甲结合弹奏浑厚音色。",
      "内声部十六分音符保持轻盈均匀，音量低于低音旋律线条。",
      "小调中段适当突出切分重音并加快内声部推动，与前后 E 大调段落形成对比。"
    ],
    "names": {
      "officialZh": "格拉纳达（小夜曲）",
      "officialEn": "Granada (Serenata)",
      "original": "Granada (Serenata)",
      "originalLang": "Spanish"
    }
  },
  {
    "id": "gcl-albeniz-sevilla",
    "slug": "albeniz-sevilla-guitar",
    "instrument": "guitar",
    "titleZh": "塞维利亚（塞维利亚娜）",
    "titleEn": "Sevilla (Sevillanas)",
    "composer": "伊萨克·阿尔贝尼斯 Isaac Albéniz",
    "category": "classical",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 112,
    "tempoMarking": "Allegretto",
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
    "totalBeats": 420,
    "noteCount": 2007,
    "description": "阿尔贝尼斯 1886 年《西班牙组曲》中的塞维利亚娜舞曲，G 大调外段快板与小调中段交替。",
    "techniqueFocus": [
      "切分舞曲与断奏",
      "高把位和弦定位",
      "中段如歌连奏"
    ],
    "accentColor": "#c2410c",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-albeniz-sevilla.json",
    "maxPolyphony": 5,
    "chordCount": 413,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 86,
    "year": "1886",
    "eraOrStyle": "塞维利亚娜舞曲 · Suite Española",
    "detailedIntro": "《塞维利亚》同样选自 1886 年的《西班牙组曲》，体裁取材于安达卢西亚传统舞曲塞维利亚娜。乐曲外段为 G 大调快板，节奏跳跃、包含多处大跨度和弦换把；中段转为节奏宽松的小调抒情段落（Copla），末尾再现开篇快板舞曲。",
    "practiceTips": [
      "外段舞曲的装饰倚音须干脆利落紧贴主音，不要拖慢整小节的律动。",
      "练习跨把位和弦跳跃时借助共同指或空弦过渡，逐步提高落位准确率。",
      "中段 Copla 放慢呼吸并加入克制揉弦，突出快慢两段之间的反差。"
    ],
    "names": {
      "officialZh": "塞维利亚（塞维利亚娜）",
      "officialEn": "Sevilla (Sevillanas)",
      "original": "Sevilla (Sevillanas)",
      "originalLang": "Spanish"
    }
  },
  {
    "id": "gcl-albeniz-cadiz",
    "slug": "albeniz-cadiz-guitar",
    "instrument": "guitar",
    "titleZh": "加的斯（小夜曲）",
    "titleEn": "Cádiz (Canción)",
    "composer": "伊萨克·阿尔贝尼斯 Isaac Albéniz",
    "category": "classical",
    "difficulty": 7,
    "difficultyLabel": "7 级",
    "bpm": 100,
    "tempoMarking": "Allegretto ma non troppo",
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
    "totalBeats": 312,
    "noteCount": 1289,
    "description": "阿尔贝尼斯《西班牙组曲》第四曲，1886 年写成，G 大调切分伴奏衬托民谣式高音旋律。",
    "techniqueFocus": [
      "切分低音与高音",
      "长距离滑音衔接",
      "大小调转折过渡"
    ],
    "accentColor": "#b45309",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-albeniz-cadiz.json",
    "maxPolyphony": 4,
    "chordCount": 347,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 73,
    "year": "1886",
    "eraOrStyle": "安达卢西亚歌曲 · Suite Española",
    "detailedIntro": "《加的斯（小夜曲）》作于 1886 年，原为《西班牙组曲》第四首。全曲以固定的切分节奏型作为伴奏框架，G 大调主旋律线条平稳流畅，中段转入小调后色调转为内敛，是训练摇摆切分感和双声部清晰度的常用改编曲。",
    "practiceTips": [
      "把握伴奏型里的切分轻重感，避免将其弹得过于平直呆板。",
      "高音旋律尽量使用靠弦或适度指尖支撑，保持民谣式句法清晰浮现。",
      "进入小调中段时略微收敛力度与速度，再现 G 大调时恢复明朗。"
    ],
    "names": {
      "officialZh": "加的斯（小夜曲）",
      "officialEn": "Cádiz (Canción)",
      "original": "Cádiz (Canción)",
      "originalLang": "Spanish"
    }
  },
  {
    "id": "gcl-albeniz-cordoba",
    "slug": "albeniz-cordoba-guitar",
    "instrument": "guitar",
    "titleZh": "科尔多瓦",
    "titleEn": "Córdoba",
    "composer": "伊萨克·阿尔贝尼斯 Isaac Albéniz",
    "category": "classical",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 92,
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
    "totalBeats": 510,
    "noteCount": 1836,
    "description": "阿尔贝尼斯 1892 年《西班牙之歌》中的 C 大调作品，慢速厚重和弦引子与快板舞曲中段交替。",
    "techniqueFocus": [
      "厚重柱式和弦",
      "泛音与低音延续",
      "引子与舞曲切换"
    ],
    "accentColor": "#7c2d12",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-albeniz-cordoba.json",
    "maxPolyphony": 6,
    "chordCount": 522,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 80,
    "year": "1892",
    "eraOrStyle": "西班牙之歌 · Cantos de España",
    "detailedIntro": "《科尔多瓦》作于 1892 年，收录于钢琴套曲《西班牙之歌》（Cantos de España）。乐曲开篇采用缓慢庄重的柱式和弦模仿晚钟与咏唱，中段转为节奏明快的舞曲段落。本吉他改编版保留超过五百处双音与多音和弦，织体层次丰富。",
    "practiceTips": [
      "引子中的大跨度和弦需要均匀饱满地齐奏或微滚奏，让低音与高音自然延续。",
      "进入中段舞曲时收紧右手触弦点，用更短促清晰的音色与开篇区别。",
      "提前梳理五声部和弦转换时的指法重心转移，及时放松不必要的手指按压。"
    ],
    "names": {
      "officialZh": "科尔多瓦",
      "officialEn": "Córdoba",
      "original": "Córdoba",
      "originalLang": "Spanish"
    }
  },
  {
    "id": "gcl-albeniz-cataluna",
    "slug": "albeniz-cataluna-guitar",
    "instrument": "guitar",
    "titleZh": "加泰罗尼亚（库兰特舞曲）",
    "titleEn": "Cataluña (Corranda)",
    "composer": "伊萨克·阿尔贝尼斯 Isaac Albéniz",
    "category": "classical",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 130,
    "tempoMarking": "Allegro",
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
    "totalBeats": 447,
    "noteCount": 2169,
    "description": "阿尔贝尼斯 1886 年《西班牙组曲》中的 6/8 拍舞曲，D 大调，节奏敏捷并包含密集和弦转换。",
    "techniqueFocus": [
      "6/8 拍重音交替",
      "密集和弦快换",
      "高把位左手耐力"
    ],
    "accentColor": "#991b1b",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-albeniz-cataluna.json",
    "maxPolyphony": 6,
    "chordCount": 494,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 61,
    "year": "1886",
    "eraOrStyle": "西班牙组曲 · Suite Española",
    "detailedIntro": "《加泰罗尼亚（库兰特舞曲）》取材于加泰罗尼亚传统环舞 Corranda，收录于 1886 年《西班牙组曲》。全曲采用 6/8 拍、D 大调，包含大量节奏切分、连续强音和弦与高把位跳跃，风格比安达卢西亚舞曲更加明朗规整。",
    "practiceTips": [
      "以每小节两大拍的复合脉冲感受节奏，避免逐个八分音符重压。",
      "面对密集多音和弦时先分块记住左手各把位指型，再以小节为单位衔接提速。",
      "适当利用右手休止断音增强欢快律动，确保高速下旋律线条干净。"
    ],
    "names": {
      "officialZh": "加泰罗尼亚（库兰特舞曲）",
      "officialEn": "Cataluña (Corranda)",
      "original": "Cataluña (Corranda)",
      "originalLang": "Spanish"
    }
  },
  {
    "id": "gcl-albeniz-torre-bermeja",
    "slug": "albeniz-torre-bermeja-guitar",
    "instrument": "guitar",
    "titleZh": "红塔（小夜曲）",
    "titleEn": "Torre Bermeja (Serenata)",
    "composer": "伊萨克·阿尔贝尼斯 Isaac Albéniz",
    "category": "classical",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 75,
    "tempoMarking": "Allegro",
    "timeSignature": {
      "numerator": 3,
      "denominator": 8
    },
    "timeSignatureChanges": [
      {
        "beat": 313.5,
        "numerator": 6,
        "denominator": 8
      }
    ],
    "keySignature": {
      "tonic": "D",
      "mode": "minor",
      "sharps": -1,
      "labelZh": "d 小调 (1♭)",
      "labelEn": "D Minor (1♭)"
    },
    "totalBeats": 316.5,
    "noteCount": 1583,
    "description": "阿尔贝尼斯 1888 年创作的 d 小调小夜曲，3/8 拍，外段快速琶音与中段抒情旋律形成对比。",
    "techniqueFocus": [
      "3/8 拍快速琶音",
      "持续低音与和弦",
      "中段旋律连奏"
    ],
    "accentColor": "#b91c1c",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-albeniz-torre-bermeja.json",
    "maxPolyphony": 4,
    "chordCount": 240,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 76,
    "year": "1888",
    "eraOrStyle": "小夜曲 · Piezas Características",
    "detailedIntro": "《红塔（小夜曲）》写于 1888 年，原属钢琴套曲《特征小品集》（Piezas Características），曲名源自格拉纳达古堡红塔。外段以急促的分解琶音和犀利和弦为主，中段转为舒展的抒情旋律。本标准定弦版将原曲超低音 D2 统一折合到 D3。",
    "practiceTips": [
      "开篇快速琶音保持手腕放松转动，让每小节第一拍低音带起后续八分音符。",
      "中段抒情段落立即放柔音色并强调长音连奏，避免沿用外段的紧张感。",
      "原曲降 D 调弦的 D2 已折合为 D3，演奏时适当加强指腹力度维持 d 小调低音根基。"
    ],
    "names": {
      "officialZh": "红塔（小夜曲）",
      "officialEn": "Torre Bermeja (Serenata)",
      "original": "Torre Bermeja (Serenata)",
      "originalLang": "Spanish"
    }
  },
  {
    "id": "gcl-albeniz-rumores",
    "slug": "albeniz-rumores-de-la-caleta-guitar",
    "instrument": "guitar",
    "titleZh": "卡莱塔的涛声（马拉盖尼亚）",
    "titleEn": "Rumores de la Caleta (Malagueña)",
    "composer": "伊萨克·阿尔贝尼斯 Isaac Albéniz",
    "category": "classical",
    "difficulty": 7,
    "difficultyLabel": "7 级",
    "bpm": 82,
    "tempoMarking": "Allegretto",
    "timeSignature": {
      "numerator": 3,
      "denominator": 8
    },
    "timeSignatureChanges": [
      {
        "beat": 105,
        "numerator": 4,
        "denominator": 4
      },
      {
        "beat": 113,
        "numerator": 3,
        "denominator": 8
      },
      {
        "beat": 254,
        "numerator": 4,
        "denominator": 4
      }
    ],
    "keySignature": {
      "tonic": "E",
      "mode": "minor",
      "sharps": 1,
      "labelZh": "e 小调 (1♯)",
      "labelEn": "E Minor (1♯)"
    },
    "totalBeats": 262,
    "noteCount": 1360,
    "description": "阿尔贝尼斯 1887 年《旅行记忆》中的马拉盖尼亚舞曲，e 小调 3/8 拍，包含快速琶音装饰与扫拨和弦。",
    "techniqueFocus": [
      "快速琶音装饰",
      "扫拨和弦控制",
      "强弱起伏规划"
    ],
    "accentColor": "#c2410c",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-albeniz-rumores.json",
    "maxPolyphony": 6,
    "chordCount": 256,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 82,
    "year": "1887",
    "eraOrStyle": "马拉盖尼亚舞曲 · Malagueña",
    "detailedIntro": "《卡莱塔的涛声》副题为马拉盖尼亚（Malagueña），作于 1887 年，是阿尔贝尼斯钢琴套曲《旅行记忆》中最常被吉他演奏的一首。全曲在 e 小调低音主题与密集装饰音群间交替，中段融入悠长歌唱句式，尾声渐弱收束。",
    "practiceTips": [
      "主题中的十六分音符装饰回旋须干净轻巧，确保旋律重音落稳在正拍。",
      "突然切入的柱式和弦前提前调整左手大横按角度，减少打品或闷音。",
      "尾声渐弱时可将右手逐渐移向指板上方轻弹，实现平缓收尾。"
    ],
    "names": {
      "officialZh": "卡莱塔的涛声（马拉盖尼亚）",
      "officialEn": "Rumores de la Caleta (Malagueña)",
      "original": "Rumores de la Caleta (Malagueña)",
      "originalLang": "Spanish"
    }
  },
  {
    "id": "gcl-albeniz-tango",
    "slug": "albeniz-tango-op165-no2-guitar",
    "instrument": "guitar",
    "titleZh": "探戈，Op. 165 No. 2",
    "titleEn": "Tango, Op. 165 No. 2",
    "composer": "伊萨克·阿尔贝尼斯 Isaac Albéniz",
    "category": "classical",
    "difficulty": 6,
    "difficultyLabel": "6 级",
    "bpm": 70,
    "tempoMarking": "Andantino",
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
    "totalBeats": 124,
    "noteCount": 566,
    "description": "阿尔贝尼斯 1890 年《西班牙》Op. 165 第二首，D 大调 2/4 拍，以附点切分节奏和双音连奏著称。",
    "techniqueFocus": [
      "探戈附点切分",
      "六度与三度双音",
      "弹性速度控制"
    ],
    "accentColor": "#b45309",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-albeniz-tango.json",
    "maxPolyphony": 5,
    "chordCount": 149,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 88,
    "year": "1890",
    "eraOrStyle": "西班牙探戈 · España Op. 165",
    "detailedIntro": "《探戈》Op. 165 No. 2 作于 1890 年，是阿尔贝尼斯流传最广的小品之一。全曲采用 D 大调、2/4 拍，具有哈巴涅拉与西班牙探戈的附点切分特征，旋律多配三度与六度双音。本标准定弦版已将原曲少数超低音 D2 折合到 D3。",
    "practiceTips": [
      "准确弹奏前附点八分、十六分与两八分的切分节奏型，保持拍点稳定。",
      "高音双音与装饰倚音用指尖轻柔衔接，右手不要过重拨弦。",
      "乐句结尾适当放慢并减轻音量，自然承接下一句的起拍。"
    ],
    "names": {
      "officialZh": "探戈，Op. 165 No. 2",
      "officialEn": "Tango, Op. 165 No. 2",
      "original": "Tango, Op. 165 No. 2",
      "originalLang": "Spanish"
    }
  },
  {
    "id": "gcl-bach-bwv996-bourree",
    "slug": "bach-bourree-bwv996-guitar",
    "instrument": "guitar",
    "titleZh": "e 小调琉特琴组曲 BWV 996：布列舞曲",
    "titleEn": "Lute Suite in E Minor, BWV 996: Bourrée",
    "composer": "约翰·塞巴斯蒂安·巴赫 J. S. Bach",
    "category": "classical",
    "difficulty": 5,
    "difficultyLabel": "5 级",
    "bpm": 132,
    "tempoMarking": "Allegro",
    "timeSignature": {
      "numerator": 2,
      "denominator": 2
    },
    "keySignature": {
      "tonic": "E",
      "mode": "minor",
      "sharps": 1,
      "labelZh": "e 小调 (1♯)",
      "labelEn": "E Minor (1♯)"
    },
    "totalBeats": 96,
    "noteCount": 233,
    "description": "巴赫 e 小调琉特琴组曲 BWV 996 的布列舞曲，2/2 拍二段体，高低两声部独立对位。",
    "techniqueFocus": [
      "双声部独立对位",
      "2/2 拍二拍子律动",
      "左手保留指技巧"
    ],
    "accentColor": "#a16207",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-bach-bwv996-bourree.json",
    "maxPolyphony": 4,
    "chordCount": 85,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 95,
    "year": "1708–1717",
    "eraOrStyle": "巴洛克琉特琴组曲 · Baroque Lute Suite",
    "detailedIntro": "《布列舞曲》出自巴赫 1708—1717 年间创作的 e 小调第一琉特琴组曲 BWV 996，是古典吉他巴洛克入门常见曲目。全曲为 2/2 拍二段体，上下两声部彼此独立呼应，常用于训练左右手声部平衡与保留指技巧。",
    "practiceTips": [
      "先将高音与低音声部彻底分开练熟，合奏时用耳朵同时追踪两条声部的走向与休止。",
      "按每小节两大拍推进，轻快处理弱起四分音符，不要弹成拖沓的四拍子。",
      "转换长音前注意左手手指保留，避免低音提前中断。"
    ],
    "names": {
      "officialZh": "e 小调琉特琴组曲 BWV 996：布列舞曲",
      "officialEn": "Lute Suite in E Minor, BWV 996: Bourrée",
      "original": "Suite e-Moll, BWV 996: Bourrée",
      "originalLang": "German"
    }
  },
  {
    "id": "gcl-bach-bwv999-prelude",
    "slug": "bach-prelude-bwv999-guitar",
    "instrument": "guitar",
    "titleZh": "d 小调前奏曲 BWV 999",
    "titleEn": "Prelude in D Minor, BWV 999",
    "composer": "约翰·塞巴斯蒂安·巴赫 J. S. Bach",
    "category": "classical",
    "difficulty": 5,
    "difficultyLabel": "5 级",
    "bpm": 80,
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
    "totalBeats": 127,
    "noteCount": 509,
    "description": "巴赫约 1720 年创作的前奏曲 BWV 999，吉他上常移调至 d 小调，全曲由固定分解和弦音型构成。",
    "techniqueFocus": [
      "p-i-m-a 分解循环",
      "低音半音阶走向",
      "宽把位扩展换指"
    ],
    "accentColor": "#854d0e",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-bach-bwv999-prelude.json",
    "maxPolyphony": 5,
    "chordCount": 1,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 92,
    "year": "1720",
    "eraOrStyle": "巴洛克前奏曲 · Baroque Prelude",
    "detailedIntro": "巴赫 BWV 999 原为 c 小调前奏曲，约作于 1720 年，在现代古典吉他上通常移调至更适合空弦共鸣的 d 小调演奏。全曲采用 3/4 拍，持续使用紧凑的分解和弦音型，和声经过多处半音转折后最终停留在属和弦上。",
    "practiceTips": [
      "固定右手分解指法循环，利用轻微的强拍低音支点梳理每小节的和声变化。",
      "中后段遇到跨品格扩张指型时，提前将左手拇指下移至琴颈中线以扩大伸展空间。",
      "随和声走向安排渐强与渐弱，避免全曲力度从头到尾过于平均。"
    ],
    "names": {
      "officialZh": "d 小调前奏曲 BWV 999",
      "officialEn": "Prelude in D Minor, BWV 999",
      "original": "Präludium in c-Moll, BWV 999",
      "originalLang": "German"
    }
  },
  {
    "id": "gcl-bach-bwv996-prelude",
    "slug": "bach-lute-suite-bwv996-prelude-guitar",
    "instrument": "guitar",
    "titleZh": "e 小调琉特琴组曲 BWV 996：前奏曲",
    "titleEn": "Lute Suite in E Minor, BWV 996: Prelude",
    "composer": "约翰·塞巴斯蒂安·巴赫 J. S. Bach",
    "category": "classical",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 93,
    "tempoMarking": "Passagio — Presto",
    "timeSignature": {
      "numerator": 4,
      "denominator": 4
    },
    "timeSignatureChanges": [
      {
        "beat": 60,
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
    "totalBeats": 148.5,
    "noteCount": 812,
    "description": "巴赫 BWV 996 的开篇前奏曲，前半段自由即兴通道乐段，后半段转入快板模仿赋格。",
    "techniqueFocus": [
      "自由华彩与拍点",
      "快速音阶清晰度",
      "三声部对位进入"
    ],
    "accentColor": "#a16207",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-bach-bwv996-prelude.json",
    "maxPolyphony": 4,
    "chordCount": 197,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 80,
    "year": "1708–1717",
    "eraOrStyle": "巴洛克琉特琴组曲 · BWV 996",
    "detailedIntro": "《e 小调琉特琴组曲》BWV 996 的前奏曲分为两部分：前半段 Passagio 类似自由即兴的宣叙段落，穿插和弦与快速琶音跑句；后半段转为规整紧凑的 Presto 模仿赋格，对左右手节奏切换与对位清晰度要求较高。",
    "practiceTips": [
      "前半段即兴音群不要死板套拍，应清楚呈现和声支点、跑句与落点之间的关系。",
      "进入 Presto 后立刻锁定稳定脉冲，将右手 i、m 交替拨弦练得均匀利落。",
      "每当赋格主题在新声部出现时略微加强该声部起音，便于听清复调层次。"
    ],
    "names": {
      "officialZh": "e 小调琉特琴组曲 BWV 996：前奏曲",
      "officialEn": "Lute Suite in E Minor, BWV 996: Prelude",
      "original": "Suite e-Moll, BWV 996: Prélude",
      "originalLang": "German"
    }
  },
  {
    "id": "gcl-bach-bwv996-allemande",
    "slug": "bach-lute-suite-bwv996-allemande-guitar",
    "instrument": "guitar",
    "titleZh": "e 小调琉特琴组曲 BWV 996：阿勒曼德",
    "titleEn": "Lute Suite in E Minor, BWV 996: Allemande",
    "composer": "约翰·塞巴斯蒂安·巴赫 J. S. Bach",
    "category": "classical",
    "difficulty": 7,
    "difficultyLabel": "7 级",
    "bpm": 67,
    "tempoMarking": "Moderato",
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
    "totalBeats": 145,
    "noteCount": 700,
    "description": "巴赫 BWV 996 的阿勒曼德舞曲，e 小调 4/4 拍，以连绵不断的十六分音符长线条构成。",
    "techniqueFocus": [
      "十六分音符均匀流动",
      "隐蔽内声部突出",
      "换把延音保持"
    ],
    "accentColor": "#854d0e",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-bach-bwv996-allemande.json",
    "maxPolyphony": 3,
    "chordCount": 124,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 60,
    "year": "1708–1717",
    "eraOrStyle": "巴洛克阿勒曼德 · BWV 996",
    "detailedIntro": "《阿勒曼德》紧随前奏曲之后，是 BWV 996 中节奏沉稳的 4/4 拍宫廷舞曲。表面上由流畅的十六分音符单音与双音组成，内部暗含多声部和声转折与严谨模进，考验演奏者的长线条分句与延音保持能力。",
    "practiceTips": [
      "标出十六分音符中隐含的低音支点与高音转折，练习时用力度差凸显双声部。",
      "弱起起句切勿急促抢拍，保持平稳均匀的 4/4 拍步伐。",
      "合理安排左手圆滑音与换把位置，尽量减少不必要的高把位跳跃噪响。"
    ],
    "names": {
      "officialZh": "e 小调琉特琴组曲 BWV 996：阿勒曼德",
      "officialEn": "Lute Suite in E Minor, BWV 996: Allemande",
      "original": "Suite e-Moll, BWV 996: Allemande",
      "originalLang": "German"
    }
  },
  {
    "id": "gcl-bach-bwv996-courante",
    "slug": "bach-lute-suite-bwv996-courante-guitar",
    "instrument": "guitar",
    "titleZh": "e 小调琉特琴组曲 BWV 996：库朗特",
    "titleEn": "Lute Suite in E Minor, BWV 996: Courante",
    "composer": "约翰·塞巴斯蒂安·巴赫 J. S. Bach",
    "category": "classical",
    "difficulty": 7,
    "difficultyLabel": "7 级",
    "bpm": 100,
    "tempoMarking": "Allegro",
    "timeSignature": {
      "numerator": 3,
      "denominator": 4
    },
    "timeSignatureChanges": [
      {
        "beat": 63,
        "numerator": 3,
        "denominator": 2
      },
      {
        "beat": 262,
        "numerator": 4,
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
    "totalBeats": 267.25,
    "noteCount": 794,
    "description": "巴赫 BWV 996 的库朗特舞曲，e 小调 3/4 拍快板，包含频繁的跨拍切分与高低声部交错。",
    "techniqueFocus": [
      "3/4 拍敏捷推进",
      "跨拍切分稳定",
      "高低音交替拨奏"
    ],
    "accentColor": "#a16207",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-bach-bwv996-courante.json",
    "maxPolyphony": 4,
    "chordCount": 206,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 58,
    "year": "1708–1717",
    "eraOrStyle": "巴洛克库朗特 · BWV 996",
    "detailedIntro": "BWV 996 的《库朗特》以较快的 3/4 拍接续阿勒曼德，融合了法国库朗特的节拍变化与意大利科伦塔的流动感。高低声部频繁交替抢拍，形成紧凑活泼的巴洛克舞曲节奏。",
    "practiceTips": [
      "留意乐段终止前的半拍置换（Hemiola），将原本两小节 3/4 拍临时感受为三个两拍。",
      "右手高低音交错繁忙时保持指尖贴弦预备，减少多余空摆以利提速。",
      "逐段慢练并明确分句断点，确保快速度下每个音符吐字清晰。"
    ],
    "names": {
      "officialZh": "e 小调琉特琴组曲 BWV 996：库朗特",
      "officialEn": "Lute Suite in E Minor, BWV 996: Courante",
      "original": "Suite e-Moll, BWV 996: Courante",
      "originalLang": "German"
    }
  },
  {
    "id": "gcl-bach-bwv996-sarabande",
    "slug": "bach-lute-suite-bwv996-sarabande-guitar",
    "instrument": "guitar",
    "titleZh": "e 小调琉特琴组曲 BWV 996：萨拉班德",
    "titleEn": "Lute Suite in E Minor, BWV 996: Sarabande",
    "composer": "约翰·塞巴斯蒂安·巴赫 J. S. Bach",
    "category": "classical",
    "difficulty": 7,
    "difficultyLabel": "7 级",
    "bpm": 84,
    "tempoMarking": "Andante",
    "timeSignature": {
      "numerator": 3,
      "denominator": 2
    },
    "keySignature": {
      "tonic": "E",
      "mode": "minor",
      "sharps": 1,
      "labelZh": "e 小调 (1♯)",
      "labelEn": "E Minor (1♯)"
    },
    "totalBeats": 288,
    "noteCount": 872,
    "description": "巴赫 BWV 996 的萨拉班德慢乐章，e 小调 3/2 拍，以第二拍延留和三四音和弦为核心特征。",
    "techniqueFocus": [
      "第二拍重音延留",
      "多音和弦平衡",
      "巴洛克装饰音"
    ],
    "accentColor": "#713f12",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-bach-bwv996-sarabande.json",
    "maxPolyphony": 5,
    "chordCount": 158,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 68,
    "year": "1708–1717",
    "eraOrStyle": "巴洛克萨拉班德 · BWV 996",
    "detailedIntro": "这首 3/2 拍《萨拉班德》是 BWV 996 的核心慢乐章。和声语言厚实，第二拍常见的延音与和弦变化体现了萨拉班德舞曲的典型特征，对柱式和弦齐整度、高音旋律连线与低音延续提出了较高要求。",
    "practiceTips": [
      "注意每小节第二拍的自然倾斜与延留，避免将三拍子弹得过于平均扁平。",
      "厚重和弦转换时可采用轻缓滚奏以改善和弦融合度与共鸣。",
      "在乐段反复处可克制加入少量颤音或前倚音作为装饰。"
    ],
    "names": {
      "officialZh": "e 小调琉特琴组曲 BWV 996：萨拉班德",
      "officialEn": "Lute Suite in E Minor, BWV 996: Sarabande",
      "original": "Suite e-Moll, BWV 996: Sarabande",
      "originalLang": "German"
    }
  },
  {
    "id": "gcl-bach-bwv996-gigue",
    "slug": "bach-lute-suite-bwv996-gigue-guitar",
    "instrument": "guitar",
    "titleZh": "e 小调琉特琴组曲 BWV 996：吉格",
    "titleEn": "Lute Suite in E Minor, BWV 996: Gigue",
    "composer": "约翰·塞巴斯蒂安·巴赫 J. S. Bach",
    "category": "classical",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 65,
    "tempoMarking": "Allegro",
    "timeSignature": {
      "numerator": 12,
      "denominator": 8
    },
    "keySignature": {
      "tonic": "E",
      "mode": "minor",
      "sharps": 1,
      "labelZh": "e 小调 (1♯)",
      "labelEn": "E Minor (1♯)"
    },
    "totalBeats": 240,
    "noteCount": 1374,
    "description": "巴赫 BWV 996 的终章吉格舞曲，e 小调 12/8 拍二段体，采用严密的两声部赋格倒影模仿。",
    "techniqueFocus": [
      "主题倒影模仿",
      "跳跃节奏颗粒感",
      "高速换弦独立"
    ],
    "accentColor": "#a16207",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-bach-bwv996-gigue.json",
    "maxPolyphony": 3,
    "chordCount": 406,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 65,
    "year": "1708–1717",
    "eraOrStyle": "巴洛克吉格 · BWV 996",
    "detailedIntro": "《吉格》是 BWV 996 的终乐章，采用 12/8 拍二段体结构。前半段由上行主题引出声部模仿，下半段则将主题倒影展开，既要求右手具备较快的跨弦交替速度，也要求演奏者维持清晰的双声部线条。",
    "practiceTips": [
      "先分别唱熟前半段主题与后半段倒影主题，演奏时用略微鲜明的音色标出每次进入。",
      "切分音与三连音交界处保持干净利落，不要含糊滑过。",
      "跨弦拨奏时稳住右手手掌重心，由指根发力以保证快速段的稳定性。"
    ],
    "names": {
      "officialZh": "e 小调琉特琴组曲 BWV 996：吉格",
      "officialEn": "Lute Suite in E Minor, BWV 996: Gigue",
      "original": "Suite e-Moll, BWV 996: Gigue",
      "originalLang": "German"
    }
  },
  {
    "id": "gcl-bach-bwv995-prelude",
    "slug": "bach-lute-suite-bwv995-prelude-guitar",
    "instrument": "guitar",
    "titleZh": "a 小调琉特琴组曲 BWV 995：前奏曲",
    "titleEn": "Lute Suite in A Minor, BWV 995: Prelude",
    "composer": "约翰·塞巴斯蒂安·巴赫 J. S. Bach",
    "category": "classical",
    "difficulty": 9,
    "difficultyLabel": "9 级",
    "bpm": 90,
    "tempoMarking": "Andante — Tres vite",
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
    "totalBeats": 400,
    "noteCount": 1682,
    "description": "巴赫改编自第五大提琴组曲的 BWV 995 前奏曲，吉他常弹 a 小调，含法国序曲与三拍子快板赋格。",
    "techniqueFocus": [
      "法国序曲附点",
      "三拍子赋格耐力",
      "低音线条支撑"
    ],
    "accentColor": "#854d0e",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-bach-bwv995-prelude.json",
    "maxPolyphony": 5,
    "chordCount": 234,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 76,
    "year": "1727–1731",
    "eraOrStyle": "巴洛克琉特琴组曲 · BWV 995",
    "detailedIntro": "BWV 995 是巴赫亲笔改写自《第五无伴奏大提琴组曲》BWV 1011 的琉特琴组曲，原调 g 小调，吉他上常移至 a 小调演奏。开篇前奏曲由缓慢的法国序曲附点段落转入超过百小节的快板赋格（Très vite），篇幅宏长且和声丰富。",
    "practiceTips": [
      "法国序曲慢段保持果断锐利的附点节奏，让短音轻捷推向下一拍主音。",
      "进入快板段后合理分配右手 i、m 与 p 交替，避免中段肌肉僵硬。",
      "通过低音休止与句尾落点把长篇赋格拆分为数个小乐段推进。"
    ],
    "names": {
      "officialZh": "a 小调琉特琴组曲 BWV 995：前奏曲",
      "officialEn": "Lute Suite in A Minor, BWV 995: Prelude",
      "original": "Suite g-Moll, BWV 995: Prélude",
      "originalLang": "German"
    }
  },
  {
    "id": "gcl-bach-bwv995-gavotte1",
    "slug": "bach-lute-suite-bwv995-gavotte-guitar",
    "instrument": "guitar",
    "titleZh": "a 小调琉特琴组曲 BWV 995：加沃特舞曲 I",
    "titleEn": "Lute Suite in A Minor, BWV 995: Gavotte I",
    "composer": "约翰·塞巴斯蒂安·巴赫 J. S. Bach",
    "category": "classical",
    "difficulty": 7,
    "difficultyLabel": "7 级",
    "bpm": 126,
    "tempoMarking": "Allegretto",
    "timeSignature": {
      "numerator": 4,
      "denominator": 4
    },
    "timeSignatureChanges": [
      {
        "beat": 46,
        "numerator": 2,
        "denominator": 4
      },
      {
        "beat": 50,
        "numerator": 4,
        "denominator": 4
      },
      {
        "beat": 94,
        "numerator": 2,
        "denominator": 4
      },
      {
        "beat": 98,
        "numerator": 4,
        "denominator": 4
      },
      {
        "beat": 143,
        "numerator": 3,
        "denominator": 4
      },
      {
        "beat": 146,
        "numerator": 4,
        "denominator": 4
      },
      {
        "beat": 239,
        "numerator": 3,
        "denominator": 4
      },
      {
        "beat": 242,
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
    "totalBeats": 288,
    "noteCount": 718,
    "description": "巴赫 BWV 995 的加沃特舞曲 I，a 小调 4/4 拍，以跨弦低音大跳与歌唱性上声部交替为主。",
    "techniqueFocus": [
      "跨弦大跳控制",
      "加沃特二拍弹性",
      "双音空弦衔接"
    ],
    "accentColor": "#a16207",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-bach-bwv995-gavotte1.json",
    "maxPolyphony": 4,
    "chordCount": 154,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 58,
    "year": "1727–1731",
    "eraOrStyle": "巴洛克加沃特 · BWV 995",
    "detailedIntro": "BWV 995 的《加沃特舞曲 I》保留了大提琴原作的骨架，并由巴赫补充了低音与内声部和声。全曲气质沉稳，在二拍子脉冲中穿插低音弦大跳与双音空弦共鸣，适合练习跨弦准确度。",
    "practiceTips": [
      "弱起半小节需带出稳定从容的拍感，避免第一拍过重或过快。",
      "跨弦低音与高音大跳处保持右手手掌稳定不漂移，保证音色统一。",
      "乐段反复时可稍微改变右手靠近琴桥或指板的位置制造音色对比。"
    ],
    "names": {
      "officialZh": "a 小调琉特琴组曲 BWV 995：加沃特舞曲 I",
      "officialEn": "Lute Suite in A Minor, BWV 995: Gavotte I",
      "original": "Suite g-Moll, BWV 995: Gavotte I",
      "originalLang": "German"
    }
  },
  {
    "id": "gcl-bach-bwv995-sarabande",
    "slug": "bach-lute-suite-bwv995-sarabande-guitar",
    "instrument": "guitar",
    "titleZh": "a 小调琉特琴组曲 BWV 995：萨拉班德",
    "titleEn": "Lute Suite in A Minor, BWV 995: Sarabande",
    "composer": "约翰·塞巴斯蒂安·巴赫 J. S. Bach",
    "category": "classical",
    "difficulty": 7,
    "difficultyLabel": "7 级",
    "bpm": 60,
    "tempoMarking": "Largo",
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
    "totalBeats": 120,
    "noteCount": 234,
    "description": "巴赫 BWV 995 的萨拉班德，a 小调 3/4 拍广板，几乎仅以稀疏单线条与休止构成。",
    "techniqueFocus": [
      "单线音色塑形",
      "揉弦与句间留白",
      "音准与衰减控制"
    ],
    "accentColor": "#713f12",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-bach-bwv995-sarabande.json",
    "maxPolyphony": 2,
    "chordCount": 14,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 60,
    "year": "1727–1731",
    "eraOrStyle": "巴洛克萨拉班德 · BWV 995",
    "detailedIntro": "BWV 995 的《萨拉班德》摒弃了繁密和弦，几乎全曲由简洁的单旋律线条与休止组成。正因织体极为稀疏，每一个音的音色、衰减长度、半音倾斜与休止呼吸都格外明显，很考验吉他演奏者的控音能力。",
    "practiceTips": [
      "尊重每个长音后的休止符，不要急躁提前进入下一小节，让余韵自然散开。",
      "使用圆润的指肉触弦拨出单旋律，尽量减少尖锐的指甲刮擦声。",
      "提前规划整乐章中最强的一处位置，让其余乐句保持克制平稳。"
    ],
    "names": {
      "officialZh": "a 小调琉特琴组曲 BWV 995：萨拉班德",
      "officialEn": "Lute Suite in A Minor, BWV 995: Sarabande",
      "original": "Suite g-Moll, BWV 995: Sarabande",
      "originalLang": "German"
    }
  },
  {
    "id": "gcl-bach-bwv997-prelude",
    "slug": "bach-lute-suite-bwv997-prelude-guitar",
    "instrument": "guitar",
    "titleZh": "a 小调琉特琴帕蒂塔 BWV 997：前奏曲",
    "titleEn": "Lute Partita in A Minor, BWV 997: Prelude",
    "composer": "约翰·塞巴斯蒂安·巴赫 J. S. Bach",
    "category": "classical",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 60,
    "tempoMarking": "Andante",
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
    "totalBeats": 221,
    "noteCount": 986,
    "description": "巴赫 BWV 997 帕蒂塔前奏曲，吉他常弹 a 小调，以持续低音步进衬托附点与装饰旋律。",
    "techniqueFocus": [
      "跨弦三声部平衡",
      "装饰音轻盈衔接",
      "半音下行低音"
    ],
    "accentColor": "#854d0e",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-bach-bwv997-prelude.json",
    "maxPolyphony": 5,
    "chordCount": 203,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 72,
    "year": "1738–1741",
    "eraOrStyle": "巴洛克琉特琴帕蒂塔 · BWV 997",
    "detailedIntro": "巴赫 BWV 997 原调 c 小调，吉他上常移调至 a 小调演奏，作于 1738—1741 年间。本版源自 Mutopia Project 公开乐谱。前奏曲以低音持续步进托起高声部歌唱线条，夹杂附点节奏与经过装饰，声部结构细腻。",
    "practiceTips": [
      "先听清低音半音阶步进骨架，让上声部装饰线条自然依托在和声基础之上。",
      "高把位换把时预先松开无关指力，减少杂音并维持延音。",
      "在长乐句中细致安排小幅强弱起伏，分清每句起点与落点。"
    ],
    "names": {
      "officialZh": "a 小调琉特琴帕蒂塔 BWV 997：前奏曲",
      "officialEn": "Lute Partita in A Minor, BWV 997: Prelude",
      "original": "Partita c-Moll, BWV 997: Prélude",
      "originalLang": "German"
    }
  },
  {
    "id": "gcl-bach-bwv997-fuga",
    "slug": "bach-lute-suite-bwv997-fuga-guitar",
    "instrument": "guitar",
    "titleZh": "a 小调琉特琴帕蒂塔 BWV 997：赋格",
    "titleEn": "Lute Partita in A Minor, BWV 997: Fuga",
    "composer": "约翰·塞巴斯蒂安·巴赫 J. S. Bach",
    "category": "classical",
    "difficulty": 9,
    "difficultyLabel": "9 级",
    "bpm": 96,
    "tempoMarking": "Allegro moderato",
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
    "totalBeats": 327,
    "noteCount": 1575,
    "description": "巴赫 BWV 997 的大型三声部达卡波赋格，a 小调 6/8 拍，含近五百处多音和弦织体。",
    "techniqueFocus": [
      "赋格主题凸显",
      "多音和弦与对位",
      "耐力与指法规划"
    ],
    "accentColor": "#713f12",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-bach-bwv997-fuga.json",
    "maxPolyphony": 4,
    "chordCount": 472,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 75,
    "year": "1738–1741",
    "eraOrStyle": "巴洛克赋格 · BWV 997",
    "detailedIntro": "BWV 997 的《赋格》采用宏大的 6/8 拍达卡波（Da Capo）三部结构，是巴赫琉特琴作品中技术难度很高的乐章。全曲包含超过四百七十处多音同时发声的和弦，维持高、中、低三声部清晰度需要严谨的保留指规划。",
    "practiceTips": [
      "先标出全曲每次主题进入的位置与声部，练习时略微突出该声部以训练多声部听觉。",
      "紧凑的三声部段落按两小节为一个模块慢练，核对每个手指的保留时值。",
      "保持右手手腕放松灵活，避免在大篇幅密集和弦中提前疲劳。"
    ],
    "names": {
      "officialZh": "a 小调琉特琴帕蒂塔 BWV 997：赋格",
      "officialEn": "Lute Partita in A Minor, BWV 997: Fuga",
      "original": "Partita c-Moll, BWV 997: Fuga",
      "originalLang": "German"
    }
  },
  {
    "id": "gcl-bach-bwv997-sarabande",
    "slug": "bach-lute-suite-bwv997-sarabande-guitar",
    "instrument": "guitar",
    "titleZh": "a 小调琉特琴帕蒂塔 BWV 997：萨拉班德",
    "titleEn": "Lute Partita in A Minor, BWV 997: Sarabande",
    "composer": "约翰·塞巴斯蒂安·巴赫 J. S. Bach",
    "category": "classical",
    "difficulty": 7,
    "difficultyLabel": "7 级",
    "bpm": 45,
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
    "noteCount": 483,
    "description": "巴赫 BWV 997 的萨拉班德，a 小调 3/4 拍慢板，以减七和弦与半音下行叹息动机为主。",
    "techniqueFocus": [
      "和弦平衡与断句",
      "高低声部呼应",
      "克制停顿与揉弦"
    ],
    "accentColor": "#a16207",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-bach-bwv997-sarabande.json",
    "maxPolyphony": 4,
    "chordCount": 117,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 64,
    "year": "1738–1741",
    "eraOrStyle": "巴洛克萨拉班德 · BWV 997",
    "detailedIntro": "BWV 997 的《萨拉班德》与巴赫《马太受难曲》末乐章在和声语汇上有相通之处，常运用减七和弦与半音下行两音动机。慢速 3/4 拍下需要清晰维持多声部音色平衡和句尾衰减。",
    "practiceTips": [
      "适当突出第二拍延留，让两音叹息动机呈现出清晰的重—轻衰减。",
      "在复杂减七和弦上逐弦检查发音是否完整，避免内声部半音被意外按哑。",
      "保持沉稳的节奏骨架，主要通过音色和力度变化而非频繁变速来塑造层次。"
    ],
    "names": {
      "officialZh": "a 小调琉特琴帕蒂塔 BWV 997：萨拉班德",
      "officialEn": "Lute Partita in A Minor, BWV 997: Sarabande",
      "original": "Partita c-Moll, BWV 997: Sarabande",
      "originalLang": "German"
    }
  },
  {
    "id": "gcl-bach-bwv997-gigue",
    "slug": "bach-lute-suite-bwv997-gigue-guitar",
    "instrument": "guitar",
    "titleZh": "a 小调琉特琴帕蒂塔 BWV 997：吉格",
    "titleEn": "Lute Partita in A Minor, BWV 997: Gigue",
    "composer": "约翰·塞巴斯蒂安·巴赫 J. S. Bach",
    "category": "classical",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 80,
    "tempoMarking": "Allegro",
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
    "totalBeats": 144,
    "noteCount": 473,
    "description": "巴赫 BWV 997 的终乐章吉格，a 小调 6/8 拍快板，上下声部以分解音型快速追逐呼应。",
    "techniqueFocus": [
      "迅疾分解音型",
      "复合拍子律动",
      "跨把位精准衔接"
    ],
    "accentColor": "#854d0e",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-bach-bwv997-gigue.json",
    "maxPolyphony": 2,
    "chordCount": 139,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 59,
    "year": "1738–1741",
    "eraOrStyle": "巴洛克吉格 · BWV 997",
    "detailedIntro": "BWV 997 的《吉格》以轻快紧凑的 6/8 拍收尾，与前面沉重的萨拉班德形成鲜明反差。高低两声部在较宽音域间展开对位模仿，包含大量连续跨弦分解与快速度音阶交替。",
    "practiceTips": [
      "先以平稳慢速确保每组跨弦分解和音阶跑句的节奏颗粒均匀无磕绊。",
      "突出乐句首音与转调支点，让快速的声部线理保持清晰。",
      "控制右手指甲角度与触弦深度，获得明亮且不刺耳的音色。"
    ],
    "names": {
      "officialZh": "a 小调琉特琴帕蒂塔 BWV 997：吉格",
      "officialEn": "Lute Partita in A Minor, BWV 997: Gigue",
      "original": "Partita c-Moll, BWV 997: Gigue",
      "originalLang": "German"
    }
  },
  {
    "id": "gcl-bach-bwv998-prelude",
    "slug": "bach-bwv998-prelude-guitar",
    "instrument": "guitar",
    "titleZh": "D 大调前奏曲 BWV 998",
    "titleEn": "Prelude in D Major, BWV 998",
    "composer": "约翰·塞巴斯蒂安·巴赫 J. S. Bach",
    "category": "classical",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 81,
    "tempoMarking": "Andante",
    "timeSignature": {
      "numerator": 12,
      "denominator": 8
    },
    "timeSignatureChanges": [
      {
        "beat": 235,
        "numerator": 9,
        "denominator": 8
      },
      {
        "beat": 244,
        "numerator": 12,
        "denominator": 8
      }
    ],
    "keySignature": {
      "tonic": "D",
      "mode": "major",
      "sharps": 2,
      "labelZh": "D 大调 (2♯)",
      "labelEn": "D Major (2♯)"
    },
    "totalBeats": 295,
    "noteCount": 664,
    "description": "巴赫 BWV 998 前奏曲，吉他移至 D 大调，12/8 拍，由均匀舒缓的分解和弦贯穿全曲。",
    "techniqueFocus": [
      "12/8 拍摇摆律动",
      "持续低音稳定",
      "D 大调空弦共鸣"
    ],
    "accentColor": "#a16207",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-bach-bwv998-prelude.json",
    "maxPolyphony": 4,
    "chordCount": 91,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 83,
    "year": "1740–1745",
    "eraOrStyle": "巴洛克前奏曲 · BWV 998",
    "detailedIntro": "《前奏曲、赋格与快板》BWV 998 约作于 1740—1745 年间，原调降 E 大调，吉他上常移至 D 大调演奏以利用空弦共鸣。开篇 12/8 拍前奏曲以平稳流动的分解和弦构成。本标准定弦版已将原曲少数超低音 D2 折合到 D3。",
    "practiceTips": [
      "按每小节四大拍的自然起伏推进，不要逐个八分音符硬砸。",
      "合理利用 D、G、A 等自然空弦保持共鸣，同时注意及时消去冲突的余音。",
      "本版已将原曲超低音 D2 折合至 D3，拇指拨弦时保持声音扎实稳定。"
    ],
    "names": {
      "officialZh": "D 大调前奏曲 BWV 998",
      "officialEn": "Prelude in D Major, BWV 998",
      "original": "Präludium, Fuge und Allegro Es-Dur, BWV 998: Prélude",
      "originalLang": "German"
    }
  },
  {
    "id": "gcl-bach-bwv998-fuga",
    "slug": "bach-bwv998-fuga-guitar",
    "instrument": "guitar",
    "titleZh": "D 大调赋格，BWV 998",
    "titleEn": "Fugue in D Major, BWV 998",
    "composer": "约翰·塞巴斯蒂安·巴赫 J. S. Bach",
    "category": "classical",
    "difficulty": 9,
    "difficultyLabel": "9 级",
    "bpm": 61,
    "tempoMarking": "Allegro moderato",
    "timeSignature": {
      "numerator": 4,
      "denominator": 4
    },
    "timeSignatureChanges": [
      {
        "beat": 112,
        "numerator": 2,
        "denominator": 4
      },
      {
        "beat": 114,
        "numerator": 3,
        "denominator": 4
      },
      {
        "beat": 117,
        "numerator": 4,
        "denominator": 4
      }
    ],
    "keySignature": {
      "tonic": "D",
      "mode": "major",
      "sharps": 2,
      "labelZh": "D 大调 (2♯)",
      "labelEn": "D Major (2♯)"
    },
    "totalBeats": 413,
    "noteCount": 1739,
    "description": "巴赫 BWV 998 的三声部达卡波赋格，D 大调 4/4 拍，中段转入 b 小调形成清晰三部结构。",
    "techniqueFocus": [
      "达卡波结构把握",
      "三声部延音交接",
      "中段转调指法"
    ],
    "accentColor": "#713f12",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-bach-bwv998-fuga.json",
    "maxPolyphony": 4,
    "chordCount": 440,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 74,
    "year": "1740–1745",
    "eraOrStyle": "巴洛克三声部赋格 · BWV 998",
    "detailedIntro": "BWV 998 的《赋格》采用大型达卡波三部曲式，全曲包含逾四百四十处多音和弦。第一段以平稳的 D 大调主题呈示，中段转入 b 小调与升 f 小调，随后再现开篇段落，对三声部独立性与耐力要求较高。",
    "practiceTips": [
      "将三声部各自单独弹唱数遍，确保在密集和弦段落中每个声部的进出清晰可辨。",
      "中段 b 小调与升 f 小调转折处放慢指法切换，确保和声色彩过渡顺滑。",
      "保持稳定节拍，避免因赶拍而压缩主题句尾的呼吸。"
    ],
    "names": {
      "officialZh": "D 大调赋格，BWV 998",
      "officialEn": "Fugue in D Major, BWV 998",
      "original": "Präludium, Fuge und Allegro Es-Dur, BWV 998: Fuga",
      "originalLang": "German"
    }
  },
  {
    "id": "gcl-bach-bwv998-allegro",
    "slug": "bach-bwv998-allegro-guitar",
    "instrument": "guitar",
    "titleZh": "D 大调快板，BWV 998",
    "titleEn": "Allegro in D Major, BWV 998",
    "composer": "约翰·塞巴斯蒂安·巴赫 J. S. Bach",
    "category": "classical",
    "difficulty": 9,
    "difficultyLabel": "9 级",
    "bpm": 71,
    "tempoMarking": "Allegro",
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
    "totalBeats": 194.5,
    "noteCount": 1010,
    "description": "巴赫 BWV 998 的终曲快板，D 大调 3/8 拍，由连续十六分音符的上下声部对答组成。",
    "techniqueFocus": [
      "高速连续音阶",
      "3/8 拍律动控制",
      "跨把位流畅滑行"
    ],
    "accentColor": "#854d0e",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-bach-bwv998-allegro.json",
    "maxPolyphony": 4,
    "chordCount": 254,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 64,
    "year": "1740–1745",
    "eraOrStyle": "巴洛克快板 · BWV 998",
    "detailedIntro": "BWV 998 的末乐章《快板》为明快的 3/8 拍，高低两声部以连续十六分音符展开紧凑模仿与分解对答，在 D 大调上形成利落轻快的收束。",
    "practiceTips": [
      "将快速十六分音符分解为简洁的左手把位块，避免无谓的反复换把。",
      "右手注意保持指尖贴弦发力，确保快速度下高低音音量依然均匀。",
      "突出低音拍点上的关键和声跳进，让高速乐章有清晰的结构支点。"
    ],
    "names": {
      "officialZh": "D 大调快板，BWV 998",
      "officialEn": "Allegro in D Major, BWV 998",
      "original": "Präludium, Fuge und Allegro Es-Dur, BWV 998: Allegro",
      "originalLang": "German"
    }
  },
  {
    "id": "gcl-bach-bwv1000-fuga",
    "slug": "bach-fuga-bwv1000-guitar",
    "instrument": "guitar",
    "titleZh": "g 小调琉特琴赋格，BWV 1000",
    "titleEn": "Lute Fugue in G Minor, BWV 1000",
    "composer": "约翰·塞巴斯蒂安·巴赫 J. S. Bach",
    "category": "classical",
    "difficulty": 10,
    "difficultyLabel": "10 级",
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
    "totalBeats": 384,
    "noteCount": 1676,
    "description": "巴赫改编自第一小提琴奏鸣曲的 BWV 1000 赋格，吉他常弹 a 小调，四声部复调结构严密。",
    "techniqueFocus": [
      "四声部复调控制",
      "大横按与分解衔接",
      "长篇耐力分配"
    ],
    "accentColor": "#713f12",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-bach-bwv1000-fuga.json",
    "maxPolyphony": 5,
    "chordCount": 340,
    "sourceRepo": "GCraftsman/pd-score-corpus",
    "popularityScore": 79,
    "year": "1725",
    "eraOrStyle": "巴洛克琉特琴赋格 · BWV 1000",
    "detailedIntro": "《琉特琴赋格》BWV 1000 改编自巴赫《g 小调第一无伴奏小提琴奏鸣曲》BWV 1001，本版取自 CC0 乐谱库 PDMX，并按吉他习惯移至 a 小调记谱。相比小提琴原作，巴赫补充了更多低音织体，同音重复的主题经多次模仿与紧缩展开，篇幅长达五分钟左右。",
    "practiceTips": [
      "将同音重复的赋格主题弹出方向感与轻微渐强，避免弹得机械僵硬。",
      "面对高密度四音柱式和弦时提前放松肩部与左手虎口，通过准确的指尖角度维持通透。",
      "将全曲拆分为主题呈示、发展插部与结尾高潮三部分巩固，避免后半段疲劳走音。"
    ],
    "names": {
      "officialZh": "g 小调琉特琴赋格，BWV 1000",
      "officialEn": "Lute Fugue in G Minor, BWV 1000",
      "original": "Fuge g-Moll, BWV 1000",
      "originalLang": "German"
    }
  },
  {
    "id": "gcl-bach-bwv1006a-prelude",
    "slug": "bach-lute-suite-bwv1006a-prelude-guitar",
    "instrument": "guitar",
    "titleZh": "E 大调琉特琴组曲 BWV 1006a：前奏曲",
    "titleEn": "Lute Suite in E Major, BWV 1006a: Prelude",
    "composer": "约翰·塞巴斯蒂安·巴赫 J. S. Bach",
    "category": "classical",
    "difficulty": 9,
    "difficultyLabel": "9 级",
    "bpm": 104,
    "tempoMarking": "Allegro",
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
    "totalBeats": 417,
    "noteCount": 1727,
    "description": "巴赫改编自第三小提琴帕蒂塔的 BWV 1006a 前奏曲，E 大调 3/4 拍，大量运用高音空弦交替。",
    "techniqueFocus": [
      "空弦与按弦衔接",
      "快速交替拨奏",
      "跨弦大跳落点"
    ],
    "accentColor": "#a16207",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-bach-bwv1006a-prelude.json",
    "maxPolyphony": 5,
    "chordCount": 85,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 87,
    "year": "1736–1737",
    "eraOrStyle": "巴洛克组曲前奏曲 · BWV 1006a",
    "detailedIntro": "《E 大调琉特琴组曲》BWV 1006a 改编自著名的《第三无伴奏小提琴帕蒂塔》。本版源自 Mutopia Project 吉他专用记谱（已校准至吉他真实音域）。前奏曲充分运用高音 E 与 B 空弦，在快速跨弦交替（Bariolage）音型中形成明快连续的流动织体。",
    "practiceTips": [
      "善用高音 E 与 B 空弦的自然共鸣，同时注意控制右手力度避免空弦显得过于刺耳。",
      "跨弦交替段落先慢速固定右手 p-i-m 组合，使每个音符的强弱颗粒保持均匀。",
      "关注每段模进结束处的和声解决点，用轻微呼吸停顿区分乐段。"
    ],
    "names": {
      "officialZh": "E 大调琉特琴组曲 BWV 1006a：前奏曲",
      "officialEn": "Lute Suite in E Major, BWV 1006a: Prelude",
      "original": "Suite E-Dur, BWV 1006a: Prélude",
      "originalLang": "German"
    }
  },
  {
    "id": "gcl-bach-bwv1006a-gavotte",
    "slug": "bach-lute-suite-bwv1006a-gavotte-guitar",
    "instrument": "guitar",
    "titleZh": "E 大调琉特琴组曲 BWV 1006a：回旋加沃特舞曲",
    "titleEn": "Lute Suite in E Major, BWV 1006a: Gavotte en Rondeau",
    "composer": "约翰·塞巴斯蒂安·巴赫 J. S. Bach",
    "category": "classical",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 84,
    "tempoMarking": "Allegretto",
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
    "totalBeats": 400,
    "noteCount": 846,
    "description": "巴赫 BWV 1006a 的回旋加沃特舞曲，E 大调 2/2 拍，主部主题与四个插部交替出现。",
    "techniqueFocus": [
      "回旋主题色彩变化",
      "加沃特切分连奏",
      "高低声部协调"
    ],
    "accentColor": "#854d0e",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-bach-bwv1006a-gavotte.json",
    "maxPolyphony": 4,
    "chordCount": 144,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 81,
    "year": "1736–1737",
    "eraOrStyle": "巴洛克回旋加沃特 · BWV 1006a",
    "detailedIntro": "《回旋加沃特》（Gavotte en Rondeau）是 BWV 1006a 中流传最广的舞曲乐章。E 大调回旋主题与四个性格各异的插部交替出现，琉特琴改编版补充的低音对位使结构更为丰满。本版采用 Mutopia Project 吉他谱并校准至实音八度。",
    "practiceTips": [
      "为每次回归的回旋主题设计小幅度的力度或触弦位置变化，避免多次重复显得单调。",
      "保持清脆有弹性的二拍子步伐，注意弱起半小节不要抢拍。",
      "大横按与双音三度转换提前预备共同指，保持舞曲线条不断。"
    ],
    "names": {
      "officialZh": "E 大调琉特琴组曲 BWV 1006a：回旋加沃特舞曲",
      "officialEn": "Lute Suite in E Major, BWV 1006a: Gavotte en Rondeau",
      "original": "Suite E-Dur, BWV 1006a: Gavotte en Rondeau",
      "originalLang": "German"
    }
  },
  {
    "id": "gcl-bach-bwv1004-chaconne",
    "slug": "bach-chaconne-bwv1004-guitar",
    "instrument": "guitar",
    "titleZh": "d 小调恰空（BWV 1004）",
    "titleEn": "Chaconne in D Minor, BWV 1004",
    "composer": "约翰·塞巴斯蒂安·巴赫 J. S. Bach",
    "category": "classical",
    "difficulty": 10,
    "difficultyLabel": "10 级",
    "bpm": 62,
    "tempoMarking": "Andante maestoso",
    "timeSignature": {
      "numerator": 3,
      "denominator": 4
    },
    "timeSignatureChanges": [
      {
        "beat": 21,
        "numerator": 2,
        "denominator": 4
      },
      {
        "beat": 26,
        "numerator": 3,
        "denominator": 4
      },
      {
        "beat": 36,
        "numerator": 2,
        "denominator": 4
      },
      {
        "beat": 38,
        "numerator": 3,
        "denominator": 4
      },
      {
        "beat": 591,
        "numerator": 2,
        "denominator": 4
      },
      {
        "beat": 593,
        "numerator": 3,
        "denominator": 4
      },
      {
        "beat": 747,
        "numerator": 2,
        "denominator": 4
      },
      {
        "beat": 752,
        "numerator": 3,
        "denominator": 4
      }
    ],
    "keySignature": {
      "tonic": "D",
      "mode": "minor",
      "sharps": -1,
      "labelZh": "d 小调 (1♭)",
      "labelEn": "D Minor (1♭)"
    },
    "totalBeats": 770,
    "noteCount": 3415,
    "description": "巴赫约 1720 年的 d 小调恰空，3/4 拍，围绕四小节低音骨架展开六十余组大型变奏。",
    "techniqueFocus": [
      "四小节低音骨架",
      "密集和弦与琶音",
      "三段大结构统筹"
    ],
    "accentColor": "#78350f",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-bach-bwv1004-chaconne.json",
    "maxPolyphony": 5,
    "chordCount": 341,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 94,
    "year": "1720",
    "eraOrStyle": "巴洛克变奏巨构 · Baroque Chaconne",
    "detailedIntro": "《d 小调恰空》BWV 1004 原为巴赫《第二无伴奏小提琴帕蒂塔》终乐章，经塞戈维亚等人改编为吉他独奏后成为高难度保留曲目。全曲围绕四小节下行低音和声框架衍生出六十余组变奏，分为 d 小调、D 大调、d 小调三大部分。本标准定弦版已将原曲少数超低音 D2 折合为 D3。",
    "practiceTips": [
      "始终在心中把握每四小节一次的低音下降和声支柱，避免迷失在局部炫技音型中。",
      "中段 D 大调可适当放轻触弦改用明净音色，为后段 d 小调回归留出动态空间。",
      "全曲长达十余分钟，务必分段规划体力，在高密度分解变奏中时刻保持肩臂放松。"
    ],
    "names": {
      "officialZh": "d 小调恰空（BWV 1004）",
      "officialEn": "Chaconne in D Minor, BWV 1004",
      "original": "Partita II in d-Moll, BWV 1004: Ciaccona",
      "originalLang": "German"
    }
  },
  {
    "id": "gcl-barrios-catedral-allegro",
    "slug": "barrios-la-catedral-allegro-guitar",
    "instrument": "guitar",
    "titleZh": "大教堂：第三乐章 庄严的快板",
    "titleEn": "La Catedral: III. Allegro solemne",
    "composer": "奥古斯丁·巴里奥斯·曼戈雷 Agustín Barrios Mangoré",
    "category": "classical",
    "difficulty": 9,
    "difficultyLabel": "9 级",
    "bpm": 112,
    "tempoMarking": "Allegro solemne",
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
    "totalBeats": 363,
    "noteCount": 1420,
    "description": "巴里奥斯 1921 年《大教堂》第三乐章，b 小调 6/8 拍快板，由连续十六分音符分解和弦构成。",
    "techniqueFocus": [
      "6/8 拍高速琶音",
      "大横按连续平移",
      "低音旋律突出"
    ],
    "accentColor": "#1e3a8a",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-barrios-catedral-allegro.json",
    "maxPolyphony": 4,
    "chordCount": 4,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 93,
    "year": "1921",
    "eraOrStyle": "拉美浪漫主义 · Latin American Classical",
    "detailedIntro": "《大教堂》作于 1921 年，创作灵感来自巴里奥斯在乌拉圭蒙得维的亚大教堂听到管风琴演奏巴赫后的感受。第三乐章《庄严的快板》采用 b 小调、6/8 拍，绵延不断的十六分音符琶音在全指板移动，是考验右手耐力与左手把位平移能力的经典乐章。",
    "practiceTips": [
      "先以中慢速练稳右手分解指法与重音位置，确保拇指低音旋律在高密度琶音中清晰可闻。",
      "面对高把位大跨度换把，借助空弦过渡瞬间迅速松指移动。",
      "按和声段落安排渐强与渐弱，避免从头到尾维持同一力度造成听觉疲劳。"
    ],
    "names": {
      "officialZh": "大教堂：第三乐章 庄严的快板",
      "officialEn": "La Catedral: III. Allegro solemne",
      "original": "La Catedral: III. Allegro solemne",
      "originalLang": "Spanish"
    }
  },
  {
    "id": "gcl-barrios-catedral-prelude",
    "slug": "barrios-la-catedral-preludio-guitar",
    "instrument": "guitar",
    "titleZh": "大教堂：第一乐章 乡愁前奏曲",
    "titleEn": "La Catedral: I. Preludio saudade",
    "composer": "奥古斯丁·巴里奥斯·曼戈雷 Agustín Barrios Mangoré",
    "category": "classical",
    "difficulty": 7,
    "difficultyLabel": "7 级",
    "bpm": 44,
    "tempoMarking": "Andante",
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
    "totalBeats": 98,
    "noteCount": 388,
    "description": "巴里奥斯 1938 年补写的《大教堂》第一乐章，b 小调 2/4 拍慢板，以舒展的分解和弦为主。",
    "techniqueFocus": [
      "宽指型延音保持",
      "高音旋律突出",
      "慢速呼吸弹性"
    ],
    "accentColor": "#1d4ed8",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-barrios-catedral-prelude.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 87,
    "year": "1938",
    "eraOrStyle": "拉美浪漫主义 · La Catedral",
    "detailedIntro": "《乡愁前奏曲》（Preludio saudade）是巴里奥斯在 1938 年为《大教堂》补写的第一乐章。全曲为 b 小调、2/4 拍，以缓慢均匀的分解和弦展开，高音旋律线条清晰连贯，整体情绪安静内敛，与第二乐章《宗教行板》衔接自然。",
    "practiceTips": [
      "按弦手指尽量立起，让低音根音与内声部和声充分延续重叠。",
      "遇到跨度较宽的高把位和弦时预先微移左手肘部向外展开，避免死拉手腕。",
      "控制好句尾小幅渐慢与力度减弱，平稳衔接到第二乐章《宗教行板》。"
    ],
    "names": {
      "officialZh": "大教堂：第一乐章 乡愁前奏曲",
      "officialEn": "La Catedral: I. Preludio saudade",
      "original": "La Catedral: I. Preludio saudade",
      "originalLang": "Spanish"
    }
  },
  {
    "id": "gcl-barrios-catedral-andante",
    "slug": "barrios-la-catedral-andante-guitar",
    "instrument": "guitar",
    "titleZh": "大教堂：第二乐章 宗教行板",
    "titleEn": "La Catedral: II. Andante religioso",
    "composer": "奥古斯丁·巴里奥斯·曼戈雷 Agustín Barrios Mangoré",
    "category": "classical",
    "difficulty": 7,
    "difficultyLabel": "7 级",
    "bpm": 60,
    "tempoMarking": "Andante religioso",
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
    "totalBeats": 100,
    "noteCount": 293,
    "description": "巴里奥斯 1921 年《大教堂》第二乐章，b 小调 4/4 拍行板，以缓慢厚实的柱式和弦织体为主。",
    "techniqueFocus": [
      "多声部柱式和弦",
      "声部平衡与连奏",
      "慢板呼吸控制"
    ],
    "accentColor": "#1e40af",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-barrios-catedral-andante.json",
    "maxPolyphony": 4,
    "chordCount": 47,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 83,
    "year": "1921",
    "eraOrStyle": "拉美浪漫主义 · La Catedral",
    "detailedIntro": "《宗教行板》是 1921 年初版《大教堂》的第一乐章，补写前奏曲后列为第二乐章。全曲采用 b 小调、4/4 拍，以密集的半音和弦进行与四至六音柱式和弦构成，末尾停在属和弦上，为第三乐章的快速琶音作铺垫。",
    "practiceTips": [
      "弹奏密集和弦时让高音旋律指力量略大于低音，确保主旋律在厚实织体中清晰突出。",
      "连续大横按和弦需提前规划换指，在乐句呼吸处短暂放松左手恢复耐力。",
      "尾声渐弱处适当拉长余音停顿，与终乐章《庄严的快板》形成静动对比。"
    ],
    "names": {
      "officialZh": "大教堂：第二乐章 宗教行板",
      "officialEn": "La Catedral: II. Andante religioso",
      "original": "La Catedral: II. Andante religioso",
      "originalLang": "Spanish"
    }
  },
  {
    "id": "gcl-barrios-ultimo-tremolo",
    "slug": "barrios-el-ultimo-tremolo-guitar",
    "instrument": "guitar",
    "titleZh": "最后的轮指（El Último Trémolo）",
    "titleEn": "El Último Trémolo (Una Limosna por el Amor de Dios)",
    "composer": "奥古斯丁·巴里奥斯·曼戈雷 Agustín Barrios Mangoré",
    "category": "classical",
    "difficulty": 9,
    "difficultyLabel": "9 级",
    "bpm": 72,
    "tempoMarking": "Andante (Tremolo)",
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
    "noteCount": 1842,
    "description": "巴里奥斯 1944 年晚年创作的轮指独奏曲，G 大调 3/4 拍，以柔和的 p-a-m-i 轮指配合低音线条。",
    "techniqueFocus": [
      "轻柔均匀轮指",
      "低音与旋律连贯",
      "弱力度层次控制"
    ],
    "accentColor": "#1e3a8a",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-barrios-ultimo-tremolo.json",
    "maxPolyphony": 2,
    "chordCount": 1,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 86,
    "year": "1944",
    "eraOrStyle": "浪漫派轮指 · Concert Tremolo",
    "detailedIntro": "《最后的轮指》（又名《看在主爱的份上给点施舍吧》）写于 1944 年巴里奥斯逝世前不久，是继《阿尔罕布拉宫的回忆》之后最常演奏的吉他轮指作品之一。全曲在 G 大调与 e 小调色彩间转换，高音轮指需保持细腻柔和，配合拇指弹奏的低音伴奏。",
    "practiceTips": [
      "不要追求机械速度，优先确保轮指轻柔圆润、四个音的时值与音量均匀连贯。",
      "练稳低音拇指柔和结实的敲击式动机，让高音轮指与低音呼应清楚。",
      "在高潮段落稳健推高力度后再逐渐收回至 pp，用自然的余音结束。"
    ],
    "names": {
      "officialZh": "最后的轮指（El Último Trémolo）",
      "officialEn": "El Último Trémolo (Una Limosna por el Amor de Dios)",
      "original": "Una limosna por el amor de Dios (El Último Trémolo)",
      "originalLang": "Spanish"
    }
  },
  {
    "id": "gcl-barrios-julia-florida",
    "slug": "barrios-julia-florida-guitar",
    "instrument": "guitar",
    "titleZh": "朱莉娅·弗洛里达（船歌）",
    "titleEn": "Julia Florida (Barcarola)",
    "composer": "奥古斯丁·巴里奥斯·曼戈雷 Agustín Barrios Mangoré",
    "category": "classical",
    "difficulty": 7,
    "difficultyLabel": "7 级",
    "bpm": 75,
    "tempoMarking": "Andante cantabile",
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
    "totalBeats": 264,
    "noteCount": 708,
    "description": "巴里奥斯 1938 年创作的 D 大调船歌，6/8 拍，采用摇曳节奏型及七、九和弦色彩。",
    "techniqueFocus": [
      "6/8 拍船歌律动",
      "高把位双音揉弦",
      "渐慢与弹性呼吸"
    ],
    "accentColor": "#2563eb",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-barrios-julia-florida.json",
    "maxPolyphony": 4,
    "chordCount": 135,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 84,
    "year": "1938",
    "eraOrStyle": "拉美船歌 · Barcarola",
    "detailedIntro": "《朱莉娅·弗洛里达（船歌）》创作于 1938 年哥斯达黎加，是巴里奥斯题献给弟子的抒情小品。全曲采用 D 大调、6/8 拍，伴奏带有典型船歌摇曳律动，和声大量运用七和弦与九和弦。本标准定弦版已将原曲超低音 D2 统一折合到 D3。",
    "practiceTips": [
      "按每小节两大拍感受船歌起伏，保持低音与内声部轻柔连贯。",
      "高把位滑音与揉弦保持克制适度，让七、九和弦的自然音色清楚泛开。",
      "原曲超低音 D2 已折合为 D3，演奏时用柔和指腹支撑根音共鸣。"
    ],
    "names": {
      "officialZh": "朱莉娅·弗洛里达（船歌）",
      "officialEn": "Julia Florida (Barcarola)",
      "original": "Julia Florida (Barcarola)",
      "originalLang": "Spanish"
    }
  },
  {
    "id": "gcl-barrios-sueno-floresta",
    "slug": "barrios-sueno-en-la-floresta-guitar",
    "instrument": "guitar",
    "titleZh": "森林之梦",
    "titleEn": "Sueño en la Floresta",
    "composer": "奥古斯丁·巴里奥斯·曼戈雷 Agustín Barrios Mangoré",
    "category": "classical",
    "difficulty": 10,
    "difficultyLabel": "10 级",
    "bpm": 76,
    "tempoMarking": "Andantino (Tremolo)",
    "timeSignature": {
      "numerator": 4,
      "denominator": 4
    },
    "timeSignatureChanges": [
      {
        "beat": 88,
        "numerator": 3,
        "denominator": 4
      },
      {
        "beat": 100,
        "numerator": 6,
        "denominator": 8
      },
      {
        "beat": 277,
        "numerator": 2,
        "denominator": 4
      },
      {
        "beat": 348,
        "numerator": 10,
        "denominator": 4
      },
      {
        "beat": 358,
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
    "totalBeats": 548,
    "noteCount": 2423,
    "description": "巴里奥斯 1918 年创作的 G 大调高难度轮指曲，4/4 拍，高音旋律延伸至指板十九至二十品。",
    "techniqueFocus": [
      "高把位轮指按弦",
      "引子琶音衔接",
      "宽把位音量平衡"
    ],
    "accentColor": "#1e3a8a",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-barrios-sueno-floresta.json",
    "maxPolyphony": 4,
    "chordCount": 69,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 82,
    "year": "1918",
    "eraOrStyle": "高把位轮指 · Virtuoso Tremolo",
    "detailedIntro": "《森林之梦》作于 1918 年，是古典吉他曲目中技术难度很高的轮指作品。全曲由 G 大调分解琶音引子开始，进入连续轮指主部后旋律一路延伸到十九至二十品的高把位区间，对高把位音准、指尖垂直度与右手持续耐力要求苛刻。",
    "practiceTips": [
      "高把位按弦时可将左手拇指适度移到琴颈侧缘支撑，指尖立起避免碰哑相邻震音弦。",
      "高音轮指移到高品格后，右手可略微靠近琴桥，保证高音发音清晰不发闷。",
      "将引子、主轮指段落与尾声分开巩固，合理分配左手耐力。"
    ],
    "names": {
      "officialZh": "森林之梦",
      "officialEn": "Sueño en la Floresta",
      "original": "Sueño en la Floresta",
      "originalLang": "Spanish"
    }
  },
  {
    "id": "gcl-barrios-vals-op8-no3",
    "slug": "barrios-vals-op8-no3-guitar",
    "instrument": "guitar",
    "titleZh": "圆舞曲，Op. 8 No. 3",
    "titleEn": "Vals, Op. 8 No. 3",
    "composer": "奥古斯丁·巴里奥斯·曼戈雷 Agustín Barrios Mangoré",
    "category": "classical",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 118,
    "tempoMarking": "Allegro vivace",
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
    "totalBeats": 690,
    "noteCount": 808,
    "description": "巴里奥斯 1923 年创作的 d 小调音乐会圆舞曲，3/4 拍，兼具歌唱滑音与跨把位分解跑句。",
    "techniqueFocus": [
      "3/4 拍圆舞曲弹性",
      "歌唱滑音与跑句",
      "大小调速度微调"
    ],
    "accentColor": "#1d4ed8",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-barrios-vals-op8-no3.json",
    "maxPolyphony": 4,
    "chordCount": 151,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 78,
    "year": "1923",
    "eraOrStyle": "拉美音乐会圆舞曲 · Concert Waltz",
    "detailedIntro": "《圆舞曲》Op. 8 No. 3 写于 1923 年，与同套曲第四首并列为巴里奥斯最具代表性的两首圆舞曲。全曲采用 d 小调，结构带有南美沙龙舞曲的自由弹性，中段插入明亮抒情乐句，包含多处高把位滑音和快速琶音。",
    "practiceTips": [
      "不要机械死板地数拍，可让圆舞曲带有微微向第二拍靠拢的弹性。",
      "跨把位快速琶音跑句先慢练确认右手换弦顺序顺畅不卡顿。",
      "区分小调主题的内敛与大调副部的开阔，用不同力度和音色表达对比。"
    ],
    "names": {
      "officialZh": "圆舞曲，Op. 8 No. 3",
      "officialEn": "Vals, Op. 8 No. 3",
      "original": "Vals, Op. 8 n.º 3",
      "originalLang": "Spanish"
    }
  },
  {
    "id": "gcl-barrios-vals-op8-no4",
    "slug": "barrios-vals-op8-no4-guitar",
    "instrument": "guitar",
    "titleZh": "圆舞曲，Op. 8 No. 4",
    "titleEn": "Vals, Op. 8 No. 4",
    "composer": "奥古斯丁·巴里奥斯·曼戈雷 Agustín Barrios Mangoré",
    "category": "classical",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 167,
    "tempoMarking": "Allegro",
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
    "totalBeats": 771,
    "noteCount": 1019,
    "description": "巴里奥斯 1923 年创作的 G 大调圆舞曲，3/4 拍快板，包含高频跳跃滑音与快速分解织体。",
    "techniqueFocus": [
      "高把位跳跃滑音",
      "轻快低音伴奏",
      "分解与和弦切换"
    ],
    "accentColor": "#2563eb",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-barrios-vals-op8-no4.json",
    "maxPolyphony": 4,
    "chordCount": 141,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 81,
    "year": "1923",
    "eraOrStyle": "拉美音乐会圆舞曲 · Concert Waltz",
    "detailedIntro": "《圆舞曲》Op. 8 No. 4 完成于 1923 年，是巴里奥斯演出频率很高的 G 大调音乐会圆舞曲。乐曲以明快的跳跃主题和快速音阶装饰为主，中段插入小调抒情乐段。本标准定弦版已将原曲超低音 D2 统一折合到 D3。",
    "practiceTips": [
      "第一拍低音轻快弹起，第二、三拍伴奏尽量轻盈短促，以免拖慢整体速度。",
      "练习高把位连续跳跃滑音时保持肩臂自然配合，视线提前锁定目标品格。",
      "快速上行音阶华彩前略留气口停顿，增强乐句衔接的清晰度。"
    ],
    "names": {
      "officialZh": "圆舞曲，Op. 8 No. 4",
      "officialEn": "Vals, Op. 8 No. 4",
      "original": "Vals, Op. 8 n.º 4",
      "originalLang": "Spanish"
    }
  },
  {
    "id": "gcl-barrios-choro-saudade",
    "slug": "barrios-choro-da-saudade-guitar",
    "instrument": "guitar",
    "titleZh": "乡愁肖罗舞曲",
    "titleEn": "Chôro da Saudade",
    "composer": "奥古斯丁·巴里奥斯·曼戈雷 Agustín Barrios Mangoré",
    "category": "classical",
    "difficulty": 9,
    "difficultyLabel": "9 级",
    "bpm": 61,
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
    "totalBeats": 283.5,
    "noteCount": 1153,
    "description": "巴里奥斯 1930 年代的 e 小调肖罗舞曲，2/4 拍，结合巴西切分律动与复杂半音和声。",
    "techniqueFocus": [
      "肖罗切分律动",
      "半音和声与换把",
      "高低音对位呼应"
    ],
    "accentColor": "#1e40af",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-barrios-choro-saudade.json",
    "maxPolyphony": 4,
    "chordCount": 248,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 77,
    "year": "1930",
    "eraOrStyle": "巴西肖罗风 · Chôro",
    "detailedIntro": "《乡愁肖罗舞曲》作于 1930 年代，借鉴了巴西城市民间音乐“肖罗”（Chôro）的切分节奏与对位传统。全曲为 e 小调、2/4 拍，包含大量半音进行、大跨度左手按弦与多音和弦，既有南美节奏的摇摆感，也强调复调声部的清晰度。",
    "practiceTips": [
      "肖罗律动切忌弹得过于方正，注意体会十六分切分与游走低音之间的松弛弹性。",
      "拆解复杂多音和弦时留意指型间的共同保留音，以降低左手换把负担。",
      "转入大调插部时适度放松并调整右手触弦位置，突出前后两段的明暗对比。"
    ],
    "names": {
      "officialZh": "乡愁肖罗舞曲",
      "officialEn": "Chôro da Saudade",
      "original": "Chôro da Saudade",
      "originalLang": "Portuguese"
    }
  },
  {
    "id": "gcl-barrios-madrigal-gavota",
    "slug": "barrios-madrigal-gavota-guitar",
    "instrument": "guitar",
    "titleZh": "牧歌—加沃特",
    "titleEn": "Madrigal-Gavota",
    "composer": "奥古斯丁·巴里奥斯·曼戈雷 Agustín Barrios Mangoré",
    "category": "classical",
    "difficulty": 7,
    "difficultyLabel": "7 级",
    "bpm": 128,
    "tempoMarking": "Moderato",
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
    "totalBeats": 383.5,
    "noteCount": 1058,
    "description": "巴里奥斯 1918 年的 e 小调加沃特小品，4/4 拍，融合古典舞曲弱起结构与多音和弦。",
    "techniqueFocus": [
      "加沃特弱起弹性",
      "多音和弦转换",
      "大小调音色变化"
    ],
    "accentColor": "#1d4ed8",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-barrios-madrigal-gavota.json",
    "maxPolyphony": 6,
    "chordCount": 319,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 57,
    "year": "1918",
    "eraOrStyle": "复古加沃特舞曲 · Neo-Baroque Gavotte",
    "detailedIntro": "《牧歌—加沃特》作于 1918 年，将巴洛克加沃特舞曲的规整结构与二十世纪初拉美抒情和声结合在一起。全曲保留三百余处双音与多音和弦，在稳健的二拍子感下穿插滑音与低音线条，适合用来训练多音和弦平衡。",
    "practiceTips": [
      "起句弱拍要轻盈提起，落向强拍和弦时保持手腕弹性，不要生硬砸弦。",
      "逐一核对密集和弦转换中的低音延续，确保声部之间衔接平顺。",
      "中段转为大调后可适度靠向音孔拨弦，营造更温厚的歌唱音色。"
    ],
    "names": {
      "officialZh": "牧歌—加沃特",
      "officialEn": "Madrigal-Gavota",
      "original": "Madrigal-Gavota",
      "originalLang": "Spanish"
    }
  },
  {
    "id": "gcl-sor-op22-allegro",
    "slug": "sor-grande-sonate-op22-allegro-guitar",
    "instrument": "guitar",
    "titleZh": "C 大调大奏鸣曲，Op. 22：第一乐章 快板",
    "titleEn": "Grande Sonate in C Major, Op. 22: I. Allegro",
    "composer": "费尔南多·索尔 Fernando Sor",
    "category": "classical",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 115,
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
    "totalBeats": 794,
    "noteCount": 3236,
    "description": "索尔 1825 年《C 大调大奏鸣曲》Op. 22 第一乐章快板，4/4 拍，结构完整的古典奏鸣曲式。",
    "techniqueFocus": [
      "奏鸣曲结构掌控",
      "双音三度与分解",
      "古典节奏稳定性"
    ],
    "accentColor": "#0f766e",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-sor-op22-allegro.json",
    "maxPolyphony": 5,
    "chordCount": 607,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 68,
    "year": "1825",
    "eraOrStyle": "古典主义奏鸣曲 · Classical Sonata",
    "detailedIntro": "费尔南多·索尔的《C 大调大奏鸣曲》Op. 22 出版于 1825 年，是古典主义时期吉他大型奏鸣曲的代表作。第一乐章《快板》采用标准奏鸣曲式，第一主题明亮坚定，第二主题抒情连贯，展开部转调频繁，对左右手耐力与整体结构安排提出较高要求。",
    "practiceTips": [
      "用不同触弦位置区分第一主题的清晰颗粒（略靠琴桥）与第二主题的柔和连奏（略靠指板）。",
      "展开部转调频繁，建议按和声区块分段练习以确保指法有序。",
      "避免过多使用浪漫派自由拖拍，保持古典主义端庄明快的脉冲。"
    ],
    "names": {
      "officialZh": "C 大调大奏鸣曲，Op. 22：第一乐章 快板",
      "officialEn": "Grande Sonate in C Major, Op. 22: I. Allegro",
      "original": "Grande Sonate en ut majeur, Op. 22: I. Allegro",
      "originalLang": "French"
    }
  },
  {
    "id": "gcl-sor-op22-adagio",
    "slug": "sor-grande-sonate-op22-adagio-guitar",
    "instrument": "guitar",
    "titleZh": "C 大调大奏鸣曲，Op. 22：第二乐章 柔板",
    "titleEn": "Grande Sonate in C Major, Op. 22: II. Adagio",
    "composer": "费尔南多·索尔 Fernando Sor",
    "category": "classical",
    "difficulty": 7,
    "difficultyLabel": "7 级",
    "bpm": 51,
    "tempoMarking": "Adagio",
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
    "totalBeats": 349.5,
    "noteCount": 1695,
    "description": "索尔《C 大调大奏鸣曲》Op. 22 第二乐章柔板，6/8 拍，本版移调为 a 小调，注重慢速歌唱连奏。",
    "techniqueFocus": [
      "慢速连奏长呼吸",
      "声乐化倚音处理",
      "低音与旋律分离"
    ],
    "accentColor": "#115e59",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-sor-op22-adagio.json",
    "maxPolyphony": 5,
    "chordCount": 405,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 48,
    "year": "1825",
    "eraOrStyle": "古典主义柔板 · Classical Sonata",
    "detailedIntro": "Op. 22 的第二乐章《柔板》为 6/8 拍慢乐章，原调 c 小调，本版按吉他演奏谱移为 a 小调记谱。高音旋律在克制的分解和弦伴奏上展开，大量运用声乐化倚音与装饰音，体现索尔受到维也纳古典歌剧影响的写作风格。",
    "practiceTips": [
      "把每处倚音与装饰音弹得自然连贯，避免仓促生硬地挤进拍内。",
      "尽量保持内声部十六分音符轻柔退后，不打断主旋律长音的连贯性。",
      "慢速度下注意稳住拍点，主要用细腻的强弱梯度表达乐句起伏。"
    ],
    "names": {
      "officialZh": "C 大调大奏鸣曲，Op. 22：第二乐章 柔板",
      "officialEn": "Grande Sonate in C Major, Op. 22: II. Adagio",
      "original": "Grande Sonate en ut majeur, Op. 22: II. Adagio",
      "originalLang": "French"
    }
  },
  {
    "id": "gcl-sor-op22-menuetto",
    "slug": "sor-grande-sonate-op22-menuetto-guitar",
    "instrument": "guitar",
    "titleZh": "C 大调大奏鸣曲，Op. 22：第三乐章 小步舞曲",
    "titleEn": "Grande Sonate in C Major, Op. 22: III. Menuetto",
    "composer": "费尔南多·索尔 Fernando Sor",
    "category": "classical",
    "difficulty": 6,
    "difficultyLabel": "6 级",
    "bpm": 112,
    "tempoMarking": "Allegretto",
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
    "totalBeats": 495,
    "noteCount": 1187,
    "description": "索尔《C 大调大奏鸣曲》Op. 22 第三乐章小步舞曲，C 大调 3/4 拍，含明快主段与 Trio 中段。",
    "techniqueFocus": [
      "3/4 拍小步舞步",
      "三连音和弦衔接",
      "Trio 柔和对比"
    ],
    "accentColor": "#0d9488",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-sor-op22-menuetto.json",
    "maxPolyphony": 4,
    "chordCount": 231,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 46,
    "year": "1825",
    "eraOrStyle": "古典主义小步舞曲 · Classical Minuet",
    "detailedIntro": "《大奏鸣曲》Op. 22 的第三乐章回归 C 大调，采用 3/4 拍小步舞曲与 Trio 三声中段结构。主段线条利落、节奏有弹性，中段 Trio 转为较为柔和的内声部对话，与前乐章的沉静慢板形成对比。",
    "practiceTips": [
      "把握住三拍子小步舞曲第一拍的重心与轻盈抬起，避免弹得过快失去舞步感。",
      "在 Trio 段落适度放柔音色并强调内声部的流畅起伏。",
      "准确处理反复记号与终止和弦，使乐章收束干净。"
    ],
    "names": {
      "officialZh": "C 大调大奏鸣曲，Op. 22：第三乐章 小步舞曲",
      "officialEn": "Grande Sonate in C Major, Op. 22: III. Menuetto",
      "original": "Grande Sonate en ut majeur, Op. 22: III. Menuetto",
      "originalLang": "French"
    }
  },
  {
    "id": "gcl-sor-sonata-op15-no3",
    "slug": "sor-sonata-op15-no3-guitar",
    "instrument": "guitar",
    "titleZh": "C 大调奏鸣曲，Op. 15 No. 3",
    "titleEn": "Sonata in C Major, Op. 15 No. 3",
    "composer": "费尔南多·索尔 Fernando Sor",
    "category": "classical",
    "difficulty": 7,
    "difficultyLabel": "7 级",
    "bpm": 105,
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
    "totalBeats": 688,
    "noteCount": 2252,
    "description": "索尔 1810 年的 C 大调单乐章奏鸣曲 Op. 15 No. 3，4/4 拍，结构简练规整。",
    "techniqueFocus": [
      "主题动机对比",
      "右手分解伴奏",
      "终止式干净收束"
    ],
    "accentColor": "#0f766e",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-sor-sonata-op15-no3.json",
    "maxPolyphony": 6,
    "chordCount": 440,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 40,
    "year": "1810",
    "eraOrStyle": "古典奏鸣曲 · Classical Sonata",
    "detailedIntro": "《C 大调奏鸣曲》Op. 15 No. 3 约作于 1810 年，篇幅精炼但结构完整，保留了古典奏鸣曲清晰的主题对比与模进展开。明亮的 C 大调配合整齐的伴奏织体，很适合作为吉他古典奏鸣曲的入门曲目。",
    "practiceTips": [
      "划分好乐句呼吸口，在句尾柔和减力收束，使段落结构清楚。",
      "右手阿尔贝蒂式分解伴奏不要喧宾夺主，始终突出高音主题曲线。",
      "高频出现的分解跑句反复慢练，确保各指触弦力度统一均衡。"
    ],
    "names": {
      "officialZh": "C 大调奏鸣曲，Op. 15 No. 3",
      "officialEn": "Sonata in C Major, Op. 15 No. 3",
      "original": "Sonate en ut majeur, Op. 15 n° 3",
      "originalLang": "French"
    }
  },
  {
    "id": "gcl-sor-folies",
    "slug": "sor-folies-despagne-op15-guitar",
    "instrument": "guitar",
    "titleZh": "西班牙弗利亚变奏曲，Op. 15a",
    "titleEn": "Folies d’Espagne Variations, Op. 15a",
    "composer": "费尔南多·索尔 Fernando Sor",
    "category": "classical",
    "difficulty": 7,
    "difficultyLabel": "7 级",
    "bpm": 84,
    "tempoMarking": "Andante",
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
    "totalBeats": 361,
    "noteCount": 1406,
    "description": "索尔 1810 年的《西班牙弗利亚变奏曲》Op. 15a，e 小调 3/4 拍，基于古老和声主题展开多组变奏。",
    "techniqueFocus": [
      "弗利亚第二拍重心",
      "变奏织体切换",
      "变奏间速度统一"
    ],
    "accentColor": "#115e59",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-sor-folies.json",
    "maxPolyphony": 4,
    "chordCount": 412,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 63,
    "year": "1810",
    "eraOrStyle": "弗利亚变奏曲 · Theme & Variations",
    "detailedIntro": "弗利亚（Folies d’Espagne）是欧洲数百年间广泛使用的古老和声骨架。索尔在 1810 年出版的 Op. 15a 中以 e 小调呈示主题，随后依次用分解和弦、音阶、切分与对位织体写成多组变奏，结构严谨。",
    "practiceTips": [
      "开篇主题稳健演奏，体现弗利亚舞曲第二拍略带重心的特征。",
      "不同变奏之间保持内在基本脉冲连贯，避免某一段突然过快。",
      "突出每组变奏新增的节奏特征，让各段性格区分清楚。"
    ],
    "names": {
      "officialZh": "西班牙弗利亚变奏曲，Op. 15a",
      "officialEn": "Folies d’Espagne Variations, Op. 15a",
      "original": "Variations sur les Folies d'Espagne, Op. 15a",
      "originalLang": "French"
    }
  },
  {
    "id": "gcl-sor-fantaisie-op30",
    "slug": "sor-fantaisie-op30-guitar",
    "instrument": "guitar",
    "titleZh": "第七幻想曲，Op. 30",
    "titleEn": "Fantaisie No. 7, Op. 30",
    "composer": "费尔南多·索尔 Fernando Sor",
    "category": "classical",
    "difficulty": 9,
    "difficultyLabel": "9 级",
    "bpm": 154,
    "tempoMarking": "Andante — Allegro",
    "timeSignature": {
      "numerator": 2,
      "denominator": 4
    },
    "timeSignatureChanges": [
      {
        "beat": 496,
        "numerator": 6,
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
    "totalBeats": 1287.75,
    "noteCount": 4440,
    "description": "索尔 1828 年出版的大型音乐会幻想曲 Op. 30，e 小调 2/4 拍，包含引子、主题与高难度变奏。",
    "techniqueFocus": [
      "大篇幅和弦统筹",
      "引子与快板切换",
      "高把位耐力分配"
    ],
    "accentColor": "#0f766e",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-sor-fantaisie-op30.json",
    "maxPolyphony": 6,
    "chordCount": 1161,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 54,
    "year": "1828",
    "eraOrStyle": "古典主义幻想曲 · Concert Fantasy",
    "detailedIntro": "《第七幻想曲》Op. 30 出版于 1828 年，是索尔规模较大、技术要求较高的独奏作品之一。全曲由慢速引子、歌唱性主题以及多组难度递增的变奏构成，包含逾千处双音与多音和弦，兼具古典结构与早期浪漫派戏剧感。",
    "practiceTips": [
      "引子段按乐句张力呼吸推进，用清楚的长和弦停顿为后续主题作铺垫。",
      "密集多音和弦段落合理安排手部放松节点，避免右手持续紧张。",
      "分段打磨各变奏技术难点，再连贯通练检验整体速度与耐力分配。"
    ],
    "names": {
      "officialZh": "第七幻想曲，Op. 30",
      "officialEn": "Fantaisie No. 7, Op. 30",
      "original": "Fantaisie n° 7, Op. 30",
      "originalLang": "French"
    }
  },
  {
    "id": "gcl-sor-elegiac-op59",
    "slug": "sor-fantaisie-elegiaque-op59-guitar",
    "instrument": "guitar",
    "titleZh": "哀歌幻想曲，Op. 59",
    "titleEn": "Fantaisie Élégiaque, Op. 59",
    "composer": "费尔南多·索尔 Fernando Sor",
    "category": "classical",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 82,
    "tempoMarking": "Andante — Marche funèbre",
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
    "totalBeats": 1006,
    "noteCount": 3309,
    "description": "索尔 1836 年悼念挚友的《哀歌幻想曲》Op. 59，e 小调 4/4 拍，核心段落为葬礼进行曲。",
    "techniqueFocus": [
      "葬礼进行曲附点",
      "复调和弦平衡",
      "克制强弱控制"
    ],
    "accentColor": "#134e4a",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-sor-elegiac-op59.json",
    "maxPolyphony": 6,
    "chordCount": 956,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 53,
    "year": "1836",
    "eraOrStyle": "哀歌幻想曲 · Elegiac Fantasy",
    "detailedIntro": "《哀歌幻想曲》Op. 59 作于 1836 年，副题为悼念早逝的挚友夏洛特·贝斯瓦。全曲由缓慢引子带出庄重的葬礼进行曲，全曲含近千处多音和弦，和声沉着克制，是索尔晚期最具代表性的大型独奏作品之一。",
    "practiceTips": [
      "仔细控制葬礼进行曲中附点音符的沉着弹性，避免弹得过于仓促尖锐。",
      "保持低音和弦共鸣浑厚，同时让高音旋律线柔和突出。",
      "尾声渐弱的和弦留足衰减时间，不要急于中断余音。"
    ],
    "names": {
      "officialZh": "哀歌幻想曲，Op. 59",
      "officialEn": "Fantaisie Élégiaque, Op. 59",
      "original": "Fantaisie élégiaque, Op. 59",
      "originalLang": "French"
    }
  },
  {
    "id": "gcl-sor-marlborough-op28",
    "slug": "sor-marlborough-variations-op28-guitar",
    "instrument": "guitar",
    "titleZh": "马尔伯勒主题变奏曲，Op. 28",
    "titleEn": "Introduction & Variations on a Theme from Marlborough, Op. 28",
    "composer": "费尔南多·索尔 Fernando Sor",
    "category": "classical",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 92,
    "tempoMarking": "Allegro",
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
    "totalBeats": 715.5,
    "noteCount": 2036,
    "description": "索尔 1827 年以法国民谣为主题的变奏曲 Op. 28，C 大调 6/8 拍，含序奏、主题与五段变奏。",
    "techniqueFocus": [
      "6/8 拍轻快推进",
      "双音三度与分解",
      "高把位换把稳定"
    ],
    "accentColor": "#0d9488",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-sor-marlborough-op28.json",
    "maxPolyphony": 4,
    "chordCount": 287,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 55,
    "year": "1827",
    "eraOrStyle": "变奏曲 · Theme & Variations",
    "detailedIntro": "《马尔伯勒主题变奏曲》Op. 28 出版于 1827 年，取材于法国民谣《马尔伯勒上战场》。全曲由序奏、主题与五段织体各异的变奏组成，兼顾明快趣味与六弦技巧展示。本标准定弦版已将原曲个别超低音 D2 折合到 D3。",
    "practiceTips": [
      "保持 6/8 拍轻快鲜活的两拍摇摆感，突出民谣主题简朴清晰的句法。",
      "在高把位快速变奏中提前放松拇指与肘部，确保换把轻巧精准。",
      "原曲少数低音 D2 已折合至 D3，演奏时注意保持低音支点的节拍弹性。"
    ],
    "names": {
      "officialZh": "马尔伯勒主题变奏曲，Op. 28",
      "officialEn": "Introduction & Variations on a Theme from Marlborough, Op. 28",
      "original": "Introduction et Variations sur un thème de Marlborough, Op. 28",
      "originalLang": "French"
    }
  },
  {
    "id": "gcl-giuliani-handel-var",
    "slug": "giuliani-handel-variations-op107-guitar",
    "instrument": "guitar",
    "titleZh": "亨德尔主题变奏曲，Op. 107",
    "titleEn": "Variations on a Theme of Handel, Op. 107",
    "composer": "毛罗·朱利亚尼 Mauro Giuliani",
    "category": "classical",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 88,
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
    "totalBeats": 716,
    "noteCount": 2928,
    "description": "朱利亚尼 1820 年的《亨德尔主题变奏曲》Op. 107，A 大调 2/4 拍，含六段古典炫技变奏。",
    "techniqueFocus": [
      "古典装饰音音阶",
      "高频分解衔接",
      "变奏节奏推进"
    ],
    "accentColor": "#047857",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-giuliani-handel-var.json",
    "maxPolyphony": 4,
    "chordCount": 638,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 63,
    "year": "1820",
    "eraOrStyle": "亨德尔主题变奏 · Classical Variations",
    "detailedIntro": "毛罗·朱利亚尼的《亨德尔主题变奏曲》Op. 107 写于 1820 年，采用亨德尔著名的“快乐的铁匠”主题。全曲为明朗的 A 大调、2/4 拍，依次展开六段变奏，涵盖六度双音、快速音阶、切分与分解琶音，是维也纳古典吉他曲目的常用保留曲。",
    "practiceTips": [
      "主题呈示保持端庄匀称的歌唱感，为后面技术密集的变奏留出对比空间。",
      "面对快速音阶跑句，用右手 i、m 均匀交替配合左手紧凑按指，防止抢拍黏连。",
      "收尾变奏不要盲目求快，确保每一个终止和弦清晰明亮。"
    ],
    "names": {
      "officialZh": "亨德尔主题变奏曲，Op. 107",
      "officialEn": "Variations on a Theme of Handel, Op. 107",
      "original": "Variazioni sopra un tema di Händel, Op. 107",
      "originalLang": "Italian"
    }
  },
  {
    "id": "gcl-giuliani-rossiniana-1",
    "slug": "giuliani-rossiniana-no1-op119-guitar",
    "instrument": "guitar",
    "titleZh": "第一罗西尼幻想曲，Op. 119：第一主题",
    "titleEn": "Rossiniana No. 1, Op. 119: Theme I",
    "composer": "毛罗·朱利亚尼 Mauro Giuliani",
    "category": "classical",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 147,
    "tempoMarking": "Allegretto",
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
    "totalBeats": 660,
    "noteCount": 2733,
    "description": "朱利亚尼 1820 年《第一罗西尼幻想曲》Op. 119 选段，A 大调 4/4 拍，改编自罗西尼歌剧旋律。",
    "techniqueFocus": [
      "歌剧式歌唱连奏",
      "华丽装饰音轻巧",
      "多音和弦与换把"
    ],
    "accentColor": "#059669",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-giuliani-rossiniana-1.json",
    "maxPolyphony": 4,
    "chordCount": 596,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 67,
    "year": "1820",
    "eraOrStyle": "罗西尼歌剧幻想 · Rossiniana",
    "detailedIntro": "《第一罗西尼幻想曲》Op. 119 作于 1820 年，是朱利亚尼六部罗西尼主题幻想曲系列的开篇。本选段聚焦第一主题部分，将罗西尼喜歌剧的明快旋律移植到 A 大调吉他织体中，包含大量倚音装饰和干净规整的伴奏型。",
    "practiceTips": [
      "参考歌剧咏叹调的呼吸方式构思每个高音旋律乐句，注意句首与句尾的力度收放。",
      "保持左手在快慢伴奏型间灵活轻盈，避免多余压弦造成生硬音色。",
      "控制好伴奏低音的弹性跳动，维持明快剧场风格。"
    ],
    "names": {
      "officialZh": "第一罗西尼幻想曲，Op. 119：第一主题",
      "officialEn": "Rossiniana No. 1, Op. 119: Theme I",
      "original": "Rossiniana n. 1, Op. 119",
      "originalLang": "Italian"
    }
  },
  {
    "id": "gcl-giuliani-rossiniana-5",
    "slug": "giuliani-rossiniana-no5-op123-guitar",
    "instrument": "guitar",
    "titleZh": "第五罗西尼幻想曲，Op. 123",
    "titleEn": "Rossiniana No. 5, Op. 123",
    "composer": "毛罗·朱利亚尼 Mauro Giuliani",
    "category": "classical",
    "difficulty": 9,
    "difficultyLabel": "9 级",
    "bpm": 110,
    "tempoMarking": "Maestoso — Allegro",
    "timeSignature": {
      "numerator": 4,
      "denominator": 4
    },
    "timeSignatureChanges": [
      {
        "beat": 380,
        "numerator": 2,
        "denominator": 4
      },
      {
        "beat": 382,
        "numerator": 4,
        "denominator": 4
      },
      {
        "beat": 655,
        "numerator": 2,
        "denominator": 4
      },
      {
        "beat": 803,
        "numerator": 6,
        "denominator": 8
      },
      {
        "beat": 950,
        "numerator": 4,
        "denominator": 4
      },
      {
        "beat": 1014,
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
    "totalBeats": 1232,
    "noteCount": 5479,
    "description": "朱利亚尼 1824 年的《第五罗西尼幻想曲》Op. 123，A 大调 4/4 拍，含逾千处和弦的大型歌剧幻想曲。",
    "techniqueFocus": [
      "多段落结构衔接",
      "千处和弦与耐力",
      "强烈强弱对比"
    ],
    "accentColor": "#047857",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-giuliani-rossiniana-5.json",
    "maxPolyphony": 6,
    "chordCount": 1231,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 56,
    "year": "1824",
    "eraOrStyle": "罗西尼歌剧幻想 · Rossiniana",
    "detailedIntro": "《第五罗西尼幻想曲》Op. 123 完成于 1824 年，是朱利亚尼篇幅最大的舞台独奏作品之一，全曲包含超过一千二百处双音及多音和弦。乐曲从庄重引子进入多段喜歌剧咏叹主题与炫技尾声，充分体现十九世纪初意大利歌剧吉他改编的风格。",
    "practiceTips": [
      "把长篇乐章拆分成各个独立主题段落精练，明确每段之间的性格与速度转折。",
      "弹奏“罗西尼式渐强”时逐层累积音量，到强奏和弦处保持音色圆润不炸裂。",
      "合理安排手臂放松节点，确保长达数分钟的高密度演奏保持稳定。"
    ],
    "names": {
      "officialZh": "第五罗西尼幻想曲，Op. 123",
      "officialEn": "Rossiniana No. 5, Op. 123",
      "original": "Rossiniana n. 5, Op. 123",
      "originalLang": "Italian"
    }
  },
  {
    "id": "gcl-giuliani-rondo-op5",
    "slug": "giuliani-rondo-carillon-op5-guitar",
    "instrument": "guitar",
    "titleZh": "“钟琴”回旋曲，Op. 5",
    "titleEn": "Rondo “Carillon”, Op. 5",
    "composer": "毛罗·朱利亚尼 Mauro Giuliani",
    "category": "classical",
    "difficulty": 6,
    "difficultyLabel": "6 级",
    "bpm": 126,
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
    "totalBeats": 537,
    "noteCount": 1561,
    "description": "朱利亚尼 1807 年的《“钟琴”回旋曲》Op. 5，G 大调 6/8 拍，主题明快并模仿钟琴高音效果。",
    "techniqueFocus": [
      "6/8 拍弹性律动",
      "柱式和弦转换",
      "高音清脆音色"
    ],
    "accentColor": "#10b981",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-giuliani-rondo-op5.json",
    "maxPolyphony": 4,
    "chordCount": 436,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 41,
    "year": "1807",
    "eraOrStyle": "古典回旋曲 · Classical Rondo",
    "detailedIntro": "《“钟琴”回旋曲》Op. 5 出版于 1807 年，是朱利亚尼在维也纳时期的早期回旋曲作品。全曲采用 G 大调、6/8 拍，主旋律轻快跳跃，局部通过清亮的高音音型与泛音模仿钟琴声响，结构工整。",
    "practiceTips": [
      "右手略微移近琴桥拨弦，突出清脆明亮的钟琴音色特征。",
      "控制好每小节两大拍点的轻重起伏，保持全曲轻快而不急躁。",
      "密集双音回旋主题转换时保持指型紧密有序，减少杂音。"
    ],
    "names": {
      "officialZh": "“钟琴”回旋曲，Op. 5",
      "officialEn": "Rondo “Carillon”, Op. 5",
      "original": "Rondò „Carillon“, Op. 5",
      "originalLang": "Italian"
    }
  },
  {
    "id": "gcl-giuliani-rondo-op8-1",
    "slug": "giuliani-rondo-op8-no1-guitar",
    "instrument": "guitar",
    "titleZh": "三首回旋曲，Op. 8 No. 1",
    "titleEn": "Three Rondos, Op. 8 No. 1",
    "composer": "毛罗·朱利亚尼 Mauro Giuliani",
    "category": "classical",
    "difficulty": 6,
    "difficultyLabel": "6 级",
    "bpm": 90,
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
    "totalBeats": 247.5,
    "noteCount": 1212,
    "description": "朱利亚尼 1808 年《三首回旋曲》Op. 8 第一首，C 大调 2/4 拍，旋律流畅且和弦布局规整。",
    "techniqueFocus": [
      "2/4 拍回旋弹跳",
      "分解音阶与终止",
      "高把位音色均衡"
    ],
    "accentColor": "#059669",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-giuliani-rondo-op8-1.json",
    "maxPolyphony": 4,
    "chordCount": 319,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 38,
    "year": "1808",
    "eraOrStyle": "古典回旋曲 · Classical Rondo",
    "detailedIntro": "《三首回旋曲》Op. 8 No. 1 出版于 1808 年，体现朱利亚尼早期清晰的维也纳沙龙风格。全曲为 C 大调、2/4 拍，明快的回旋主题与温暖的小调插部及分解琶音交替，结构清晰易于把握。",
    "practiceTips": [
      "牢牢把握轻快爽朗的 2/4 拍律动，句尾和弦轻柔收束并留出呼吸。",
      "分解琶音段落保持右手各指力度均匀，避免低音拇指抢过旋律。",
      "在插部回到主部主题时适当变换强弱对比，避免重复显得平淡。"
    ],
    "names": {
      "officialZh": "三首回旋曲，Op. 8 No. 1",
      "officialEn": "Three Rondos, Op. 8 No. 1",
      "original": "Tre rondò, Op. 8 n. 1",
      "originalLang": "Italian"
    }
  },
  {
    "id": "gcl-giuliani-op111-allegretto",
    "slug": "giuliani-ore-dapollo-op111-guitar",
    "instrument": "guitar",
    "titleZh": "阿波罗时光，Op. 111：小快板",
    "titleEn": "Le Ore d’Apollo, Op. 111: Allegretto",
    "composer": "毛罗·朱利亚尼 Mauro Giuliani",
    "category": "classical",
    "difficulty": 6,
    "difficultyLabel": "6 级",
    "bpm": 71,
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
    "totalBeats": 161,
    "noteCount": 756,
    "description": "朱利亚尼 1820 年小品集《阿波罗时光》Op. 111 选段，C 大调 3/8 拍小快板，织体简洁清晰。",
    "techniqueFocus": [
      "3/8 拍流畅推进",
      "轻巧倚音与勾音",
      "单双音线条对比"
    ],
    "accentColor": "#047857",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-giuliani-op111-allegretto.json",
    "maxPolyphony": 4,
    "chordCount": 165,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 37,
    "year": "1820",
    "eraOrStyle": "维也纳古典小品 · Viennese Classical",
    "detailedIntro": "《阿波罗时光》（Le Ore d’Apollo）Op. 111 是朱利亚尼 1820 年左右创作的吉他小品集。本首《小快板》采用 C 大调、3/8 拍，和声布局洗练克制，非常适合用来打磨右手音色控制与清晰的古典乐句分句。",
    "practiceTips": [
      "感受每小节一拍的整体轻盈摆动，避免逐个八分音符过重敲击。",
      "装饰性连奏练得干净敏捷，不要拖慢 3/8 拍的行进速度。",
      "乐段反复时适当改变触弦位置，展现细腻的音色对比。"
    ],
    "names": {
      "officialZh": "阿波罗时光，Op. 111：小快板",
      "officialEn": "Le Ore d’Apollo, Op. 111: Allegretto",
      "original": "Le ore d'Apollo, Op. 111: Allegretto",
      "originalLang": "Italian"
    }
  },
  {
    "id": "gcl-giuliani-giulianiate-allegria",
    "slug": "giuliani-allegria-op148-guitar",
    "instrument": "guitar",
    "titleZh": "朱利亚尼特性小品集，Op. 148：欢愉",
    "titleEn": "Le Giulianate, Op. 148: Allegria",
    "composer": "毛罗·朱利亚尼 Mauro Giuliani",
    "category": "classical",
    "difficulty": 7,
    "difficultyLabel": "7 级",
    "bpm": 56,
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
    "totalBeats": 194,
    "noteCount": 1124,
    "description": "朱利亚尼 1828 年《特性小品集》Op. 148 中的《欢愉》，C 大调 2/4 拍，多用断奏与连奏对比。",
    "techniqueFocus": [
      "断奏连奏对比",
      "中高音把位转移",
      "舞曲节奏弹性"
    ],
    "accentColor": "#059669",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-giuliani-giulianiate-allegria.json",
    "maxPolyphony": 4,
    "chordCount": 205,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 42,
    "year": "1828",
    "eraOrStyle": "特性小品 · Le Giulianate",
    "detailedIntro": "《朱利亚尼特性小品集》（Le Giulianate）Op. 148 作于 1828 年，共八首以情感或性格命名的标题小品。本首《欢愉》（Allegria）采用 C 大调、2/4 拍，通过简短动机、明亮和声与跳跃节奏刻画明快乐观的情绪。",
    "practiceTips": [
      "清晰区分谱面上的短促断音与柔和连奏，用触弦质感突出乐曲性格。",
      "注意低音声部的节奏支撑与句尾自然推进，让小品结构饱满。",
      "保持左手手指靠近指板和琴弦，提高快速跳进时的发音纯净度。"
    ],
    "names": {
      "officialZh": "朱利亚尼特性小品集，Op. 148：欢愉",
      "officialEn": "Le Giulianate, Op. 148: Allegria",
      "original": "Le Giulianate, Op. 148: Allegria",
      "originalLang": "Italian"
    }
  },
  {
    "id": "gcl-sanz-espanoleta",
    "slug": "sanz-espanoleta-guitar",
    "instrument": "guitar",
    "titleZh": "西班牙舞曲（埃斯帕尼奥莱塔）",
    "titleEn": "Españoleta",
    "composer": "加斯帕·桑斯 Gaspar Sanz",
    "category": "classical",
    "difficulty": 5,
    "difficultyLabel": "5 级",
    "bpm": 160,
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
    "totalBeats": 153,
    "noteCount": 300,
    "description": "加斯帕·桑斯 1674 年的巴洛克古舞曲《埃斯帕尼奥莱塔》，a 小调 3/4 拍，旋律简洁古朴。",
    "techniqueFocus": [
      "巴洛克三拍舞步",
      "空弦和声衔接",
      "克制颤音与延音"
    ],
    "accentColor": "#92400e",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-sanz-espanoleta.json",
    "maxPolyphony": 4,
    "chordCount": 56,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 61,
    "year": "1674",
    "eraOrStyle": "西班牙巴洛克舞曲 · Baroque Guitar",
    "detailedIntro": "《埃斯帕尼奥莱塔》收录于加斯帕·桑斯 1674 年出版的《西班牙吉他教学指南》中。全曲为 a 小调、3/4 拍，旋律简洁庄重，带有文艺复兴末期的古朴气质；二十世纪罗德里戈曾将其主题融入《绅士幻想曲》而广为流传。",
    "practiceTips": [
      "减少现代浪漫派的大幅度揉弦，以平稳直音配合克制微颤表现巴洛克质感。",
      "保持柔和清晰的 3/4 拍舞步律动，每小节第一拍轻稳托起旋律。",
      "充分利用空弦自然延音，让简洁的双声部听起来连贯饱满。"
    ],
    "names": {
      "officialZh": "西班牙舞曲（埃斯帕尼奥莱塔）",
      "officialEn": "Españoleta",
      "original": "Españoleta",
      "originalLang": "Spanish"
    }
  },
  {
    "id": "gcl-sanz-pavanas",
    "slug": "sanz-pavanas-guitar",
    "instrument": "guitar",
    "titleZh": "帕凡舞曲",
    "titleEn": "Pavanas",
    "composer": "加斯帕·桑斯 Gaspar Sanz",
    "category": "classical",
    "difficulty": 5,
    "difficultyLabel": "5 级",
    "bpm": 90,
    "tempoMarking": "Moderato",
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
    "totalBeats": 128,
    "noteCount": 296,
    "description": "桑斯 1674 年《西班牙吉他教学指南》中的《帕凡舞曲》，a 小调 4/4 拍，含经过音与扫拨装饰。",
    "techniqueFocus": [
      "稳健帕凡步伐",
      "柱式和弦滚奏",
      "经过音阶颗粒感"
    ],
    "accentColor": "#b45309",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-sanz-pavanas.json",
    "maxPolyphony": 4,
    "chordCount": 57,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 53,
    "year": "1674",
    "eraOrStyle": "西班牙帕凡舞曲 · Baroque Guitar",
    "detailedIntro": "《帕凡舞曲》同样出自桑斯 1674 年的《西班牙吉他教学指南》，是十七世纪西班牙五弦巴洛克吉他的代表舞曲。全曲采用 a 小调、4/4 拍，节奏沉稳方正，在和声间穿插流畅的经过音阶与柔和扫拨装饰。",
    "practiceTips": [
      "保持稳健克制的行进速度，不要将庄重的宫廷舞曲弹得仓促。",
      "长时值终止和弦可偶尔用轻柔的拇指扫拨处理，呼应巴洛克吉他音色习惯。",
      "注意维持内声部经过音均匀清晰，突出声部交替。"
    ],
    "names": {
      "officialZh": "帕凡舞曲",
      "officialEn": "Pavanas",
      "original": "Pavanas",
      "originalLang": "Spanish"
    }
  },
  {
    "id": "gcl-sanz-folias",
    "slug": "sanz-folias-guitar",
    "instrument": "guitar",
    "titleZh": "弗利亚舞曲",
    "titleEn": "Folías",
    "composer": "加斯帕·桑斯 Gaspar Sanz",
    "category": "classical",
    "difficulty": 5,
    "difficultyLabel": "5 级",
    "bpm": 92,
    "tempoMarking": "Andante",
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
    "totalBeats": 190.75,
    "noteCount": 404,
    "description": "桑斯 1674 年的 d 小调《弗利亚舞曲》，3/4 拍，围绕古老和声循环加入经过音与扫拨变奏。",
    "techniqueFocus": [
      "弗利亚重音分布",
      "巴洛克滚奏装饰",
      "和声框架推进"
    ],
    "accentColor": "#92400e",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-sanz-folias.json",
    "maxPolyphony": 3,
    "chordCount": 73,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 66,
    "year": "1674",
    "eraOrStyle": "巴洛克弗利亚 · Baroque Variations",
    "detailedIntro": "桑斯的《弗利亚舞曲》收录于 1674 年《西班牙吉他教学指南》，保留了这种古老西班牙舞曲朴素清晰的框架。全曲以 d 小调、3/4 拍和声循环为基础，穿插经过音群与和弦扫拨，是了解早期西班牙吉他传统的好材料。",
    "practiceTips": [
      "记住弗利亚舞曲第二拍略微强调的特征，使和声呼吸更有弹性。",
      "扫拨或分解过渡时保持手腕松弛，避免生硬摩擦出刺耳噪响。",
      "各段变化之间保持均匀稳定的节拍骨架，突出织体逐步丰富的过程。"
    ],
    "names": {
      "officialZh": "弗利亚舞曲",
      "officialEn": "Folías",
      "original": "Folías",
      "originalLang": "Spanish"
    }
  },
  {
    "id": "gcl-milan-pavana-1",
    "slug": "milan-pavana-no1-guitar",
    "instrument": "guitar",
    "titleZh": "第一帕凡舞曲",
    "titleEn": "Pavana No. 1",
    "composer": "路易斯·米兰 Luys Milán",
    "category": "classical",
    "difficulty": 4,
    "difficultyLabel": "4 级",
    "bpm": 108,
    "tempoMarking": "Moderato",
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
    "totalBeats": 237,
    "noteCount": 307,
    "description": "路易斯·米兰 1536 年《大师》中的《第一帕凡舞曲》，a 小调 4/4 拍，文艺复兴比维拉琴名曲。",
    "techniqueFocus": [
      "比维拉纯净音色",
      "双声部复调独立",
      "端庄平稳节奏"
    ],
    "accentColor": "#7c2d12",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-milan-pavana-1.json",
    "maxPolyphony": 4,
    "chordCount": 73,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 49,
    "year": "1536",
    "eraOrStyle": "文艺复兴比维拉琴 · Renaissance Vihuela",
    "detailedIntro": "路易斯·米兰 1536 年出版的《大师》（El Maestro）是史上第一部为比维拉琴印刷的乐谱集。《第一帕凡舞曲》采用 a 小调、4/4 拍，织体均衡、旋律平直清晰，是古典吉他追溯文艺复兴拨弦源头的常用曲目。",
    "practiceTips": [
      "尽量减少过度浪漫的滑音与浓烈揉弦，追求明亮干净的早期拨弦质感。",
      "划分清楚上下声部的起止呼吸，体会文艺复兴复调平等舒展的韵律。",
      "速度保持平稳庄重，突出简洁和弦转换的清晰度。"
    ],
    "names": {
      "officialZh": "第一帕凡舞曲",
      "officialEn": "Pavana No. 1",
      "original": "Pavana I (El Maestro)",
      "originalLang": "Spanish"
    }
  },
  {
    "id": "gcl-milan-pavana-2",
    "slug": "milan-pavana-no2-guitar",
    "instrument": "guitar",
    "titleZh": "第二帕凡舞曲",
    "titleEn": "Pavana No. 2",
    "composer": "路易斯·米兰 Luys Milán",
    "category": "classical",
    "difficulty": 4,
    "difficultyLabel": "4 级",
    "bpm": 150,
    "tempoMarking": "Andante",
    "timeSignature": {
      "numerator": 3,
      "denominator": 2
    },
    "keySignature": {
      "tonic": "E",
      "mode": "minor",
      "sharps": 1,
      "labelZh": "e 小调 (1♯)",
      "labelEn": "E Minor (1♯)"
    },
    "totalBeats": 144,
    "noteCount": 204,
    "description": "米兰 1536 年《大师》中的《第二帕凡舞曲》，e 小调 3/2 拍，源自 Mutopia Project 校订版。",
    "techniqueFocus": [
      "文艺复兴复调线",
      "柔和终止装饰音",
      "开放音色与指法"
    ],
    "accentColor": "#9a3412",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-milan-pavana-2.json",
    "maxPolyphony": 4,
    "chordCount": 49,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 47,
    "year": "1536",
    "eraOrStyle": "文艺复兴比维拉琴 · Renaissance Vihuela",
    "detailedIntro": "《第二帕凡舞曲》同样出自 1536 年《大师》，本版取自 Mutopia Project 公开吉他校订谱。相比第一首，本曲为 e 小调、3/2 拍，增加了更多流动经过音和声部对答，适合练习吉他中音区的澄澈发音。",
    "practiceTips": [
      "留意经过音连奏与终止和弦的平滑过渡，避免声部突然中断。",
      "中音区旋律可用柔和的指肉与指甲结合触弦，保持温厚共鸣。",
      "逐小节梳理低音行走方向，使舞曲推进自然连贯。"
    ],
    "names": {
      "officialZh": "第二帕凡舞曲",
      "officialEn": "Pavana No. 2",
      "original": "Pavana II (El Maestro)",
      "originalLang": "Spanish"
    }
  },
  {
    "id": "gcl-narvaez-vacas",
    "slug": "narvaez-guardame-las-vacas-guitar",
    "instrument": "guitar",
    "titleZh": "“看护奶牛”变奏曲",
    "titleEn": "Diferencias sobre “Guárdame las vacas”",
    "composer": "路易斯·德·纳瓦埃斯 Luys de Narváez",
    "category": "classical",
    "difficulty": 6,
    "difficultyLabel": "6 级",
    "bpm": 160,
    "tempoMarking": "Andante",
    "timeSignature": {
      "numerator": 3,
      "denominator": 2
    },
    "keySignature": {
      "tonic": "A",
      "mode": "minor",
      "sharps": 0,
      "labelZh": "a 小调",
      "labelEn": "A Minor"
    },
    "totalBeats": 480,
    "noteCount": 809,
    "description": "纳瓦埃斯 1538 年《海豚琴谱》中的《“看护奶牛”变奏曲》，a 小调 3/2 拍，早期器乐变奏典范。",
    "techniqueFocus": [
      "变奏脉搏稳定",
      "减值分割跑句",
      "双声部低音平衡"
    ],
    "accentColor": "#7c2d12",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-narvaez-vacas.json",
    "maxPolyphony": 4,
    "chordCount": 133,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 65,
    "year": "1538",
    "eraOrStyle": "文艺复兴变奏曲 · Diferencias",
    "detailedIntro": "路易斯·德·纳瓦埃斯 1538 年出版的《海豚琴谱》（Los seys libros del Delphín）收录了这首《看护奶牛》变奏曲（Diferencias），是欧洲史上较早成型的器乐主题变奏曲之一。全曲围绕西班牙流传的罗曼尼斯卡和声框架展开流畅的复调分割变奏。",
    "practiceTips": [
      "先单独弹出简化的罗曼尼斯卡和声骨架，确保在复杂变奏中不迷失方向。",
      "快速经过音阶保持轻盈干净的 i、m 交替，不要重压破坏流动感。",
      "适度保留低音根音支撑，衬托上方细腻的经过音线条。"
    ],
    "names": {
      "officialZh": "“看护奶牛”变奏曲",
      "officialEn": "Diferencias sobre “Guárdame las vacas”",
      "original": "Diferencias sobre «Guárdame las vacas»",
      "originalLang": "Spanish"
    }
  },
  {
    "id": "gcl-narvaez-emperador",
    "slug": "narvaez-cancion-del-emperador-guitar",
    "instrument": "guitar",
    "titleZh": "皇帝之歌（Canción del Emperador）",
    "titleEn": "Canción del Emperador",
    "composer": "路易斯·德·纳瓦埃斯 Luys de Narváez",
    "category": "classical",
    "difficulty": 6,
    "difficultyLabel": "6 级",
    "bpm": 88,
    "tempoMarking": "Andante",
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
    "totalBeats": 320,
    "noteCount": 497,
    "description": "纳瓦埃斯 1538 年改编自若斯坎声乐曲《千般悔恨》的比维拉琴曲，a 小调 4/4 拍，重在声部连奏。",
    "techniqueFocus": [
      "四声部声乐连奏",
      "强弱起伏长呼吸",
      "避免生硬切分"
    ],
    "accentColor": "#9a3412",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-narvaez-emperador.json",
    "maxPolyphony": 4,
    "chordCount": 105,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 52,
    "year": "1538",
    "eraOrStyle": "文艺复兴比维拉琴 · Renaissance Vihuela",
    "detailedIntro": "《皇帝之歌》（Canción del Emperador）出版于 1538 年，是纳瓦埃斯根据法佛兰德复调作曲家若斯坎的香颂《千般悔恨》（Mille regretz）改编而成，因据传受查理五世喜爱而得名。全曲保留四声部合唱的呼吸与模仿对位，并加入适度经过音装饰。",
    "practiceTips": [
      "将每一声部都当作歌唱线条来练习，尤其注意中声部持续音的平滑衔接。",
      "在每个乐句的换气处留出轻柔呼吸空间，避免从头到尾一气到底。",
      "使用圆润柔和的触弦音色，减少生硬棱角，贴近文艺复兴合唱的融合感。"
    ],
    "names": {
      "officialZh": "皇帝之歌（Canción del Emperador）",
      "officialEn": "Canción del Emperador",
      "original": "Canción del Emperador",
      "originalLang": "Spanish"
    }
  },
  {
    "id": "gcl-mudarra-fantasia-x",
    "slug": "mudarra-fantasia-x-ludovico-guitar",
    "instrument": "guitar",
    "titleZh": "第十幻想曲（模仿卢多维科）",
    "titleEn": "Fantasía X que contrahaze la harpa en la manera de Ludovico",
    "composer": "阿隆索·穆达拉 Alonso Mudarra",
    "category": "classical",
    "difficulty": 7,
    "difficultyLabel": "7 级",
    "bpm": 115,
    "tempoMarking": "Moderato",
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
    "totalBeats": 162,
    "noteCount": 527,
    "description": "穆达拉 1546 年的《第十幻想曲》，a 小调 2/2 拍，以大胆半音撞击与快速琶音模仿宫廷竖琴。",
    "techniqueFocus": [
      "轻盈快速琶音",
      "半音不协和色彩",
      "节奏弹性与清晰"
    ],
    "accentColor": "#78350f",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-mudarra-fantasia-x.json",
    "maxPolyphony": 4,
    "chordCount": 38,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 56,
    "year": "1546",
    "eraOrStyle": "文艺复兴幻想曲 · Renaissance Vihuela",
    "detailedIntro": "阿隆索·穆达拉作于 1546 年的《第十幻想曲》，副题注明模仿国王宫廷竖琴家卢多维科的演奏风格。曲中罕见地采用了大胆的半音不协和撞击与连续快速音阶跑句，在十六世纪文艺复兴拨弦文献中显得十分前卫。",
    "practiceTips": [
      "后半段的半音不协和音程不要刻意回避或弱化，应清晰干净地弹出来。",
      "模仿竖琴的快速分解与音阶跑句须保持轻盈清澈，减少指甲杂音。",
      "控制好自由段落的起落张力，体现幻想曲的即兴特征。"
    ],
    "names": {
      "officialZh": "第十幻想曲（模仿卢多维科）",
      "officialEn": "Fantasía X que contrahaze la harpa en la manera de Ludovico",
      "original": "Fantasía X que contrahaze la harpa en la manera de Ludovico",
      "originalLang": "Spanish"
    }
  },
  {
    "id": "gcl-dowland-melancholy-galliard",
    "slug": "dowland-melancholy-galliard-guitar",
    "instrument": "guitar",
    "titleZh": "忧郁加利亚德",
    "titleEn": "Melancholy Galliard",
    "composer": "约翰·道兰 John Dowland",
    "category": "classical",
    "difficulty": 7,
    "difficultyLabel": "7 级",
    "bpm": 80,
    "tempoMarking": "Moderato",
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
    "totalBeats": 147,
    "noteCount": 515,
    "description": "约翰·道兰 1596 年的琉特琴舞曲《忧郁加利亚德》，d 小调，本谱按 2/4 拍记谱。",
    "techniqueFocus": [
      "加利亚德跨拍切分",
      "多声部对位平衡",
      "暗色调音色控制"
    ],
    "accentColor": "#4c1d95",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-dowland-melancholy-galliard.json",
    "maxPolyphony": 5,
    "chordCount": 68,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 70,
    "year": "1596",
    "eraOrStyle": "伊丽莎白琉特琴 · Renaissance Lute",
    "detailedIntro": "《忧郁加利亚德》是英国伊丽莎白时期琉特琴作曲家约翰·道兰的代表舞曲之一，约作于 1596 年。原曲为典型加利亚德三拍子跨拍律动，本改编谱按 2/4 拍记谱，以 d 小调和声和三至四声部精细对位呈现内省忧郁的气质。",
    "practiceTips": [
      "留意乐句中的跨拍切分重音，保留加利亚德舞曲特有的摇曳律动。",
      "控制好低音持续根音的音量，不要压住高音旋律的细腻线条。",
      "在反复段落中适当改变明暗触弦点并微调装饰音，增加层次。"
    ],
    "names": {
      "officialZh": "忧郁加利亚德",
      "officialEn": "Melancholy Galliard",
      "original": "Melancholy Galliard",
      "originalLang": "English"
    }
  },
  {
    "id": "gcl-dowland-frog-galliard",
    "slug": "dowland-frog-galliard-guitar",
    "instrument": "guitar",
    "titleZh": "青蛙加利亚德",
    "titleEn": "The Frog Galliard",
    "composer": "约翰·道兰 John Dowland",
    "category": "classical",
    "difficulty": 6,
    "difficultyLabel": "6 级",
    "bpm": 92,
    "tempoMarking": "Allegretto",
    "timeSignature": {
      "numerator": 3,
      "denominator": 4
    },
    "timeSignatureChanges": [
      {
        "beat": 45,
        "numerator": 4,
        "denominator": 4
      },
      {
        "beat": 49,
        "numerator": 3,
        "denominator": 4
      },
      {
        "beat": 94,
        "numerator": 4,
        "denominator": 4
      },
      {
        "beat": 98,
        "numerator": 3,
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
    "totalBeats": 197,
    "noteCount": 585,
    "description": "道兰 1597 年创作的 A 大调欢快加利亚德舞曲，3/4 拍，旋律亦见于歌曲《此刻我必须离别》。",
    "techniqueFocus": [
      "三拍子跃动节奏",
      "复调装饰与交替",
      "明亮声部对话"
    ],
    "accentColor": "#5b21b6",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-dowland-frog-galliard.json",
    "maxPolyphony": 4,
    "chordCount": 80,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 62,
    "year": "1597",
    "eraOrStyle": "伊丽莎白加利亚德 · Renaissance Lute",
    "detailedIntro": "《青蛙加利亚德》作于 1597 年，是道兰作品中性格较为明快活泼的一首，其主旋律后来也被他填入歌词成为名曲《此刻我必须离别》（Now, O Now I Needs Must Part）。全曲采用 A 大调、3/4 拍，兼有精致对位与民谣亲切感。",
    "practiceTips": [
      "保持轻盈有弹性的三拍子律动，装饰性快速音型要弹得颗颗清晰。",
      "确保高音歌唱旋律始终清晰突出，避免伴奏和弦抢走注意力。",
      "用明亮积极的触弦角度呈现 A 大调爽朗的气质。"
    ],
    "names": {
      "officialZh": "青蛙加利亚德",
      "officialEn": "The Frog Galliard",
      "original": "The Frog Galliard",
      "originalLang": "English"
    }
  },
  {
    "id": "gcl-dowland-fantasia",
    "slug": "dowland-fantasia-guitar",
    "instrument": "guitar",
    "titleZh": "e 小调幻想曲（Poulton 7）",
    "titleEn": "Fantasia in E Minor (Poulton 7)",
    "composer": "约翰·道兰 John Dowland",
    "category": "classical",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 92,
    "tempoMarking": "Moderato",
    "timeSignature": {
      "numerator": 4,
      "denominator": 4
    },
    "timeSignatureChanges": [
      {
        "beat": 180,
        "numerator": 2,
        "denominator": 4
      },
      {
        "beat": 182,
        "numerator": 4,
        "denominator": 4
      },
      {
        "beat": 298,
        "numerator": 6,
        "denominator": 8
      },
      {
        "beat": 376,
        "numerator": 4,
        "denominator": 4
      }
    ],
    "keySignature": {
      "tonic": "E",
      "mode": "minor",
      "sharps": 1,
      "labelZh": "e 小调 (1♯)",
      "labelEn": "E Minor (1♯)"
    },
    "totalBeats": 379.75,
    "noteCount": 1231,
    "description": "道兰 1610 年的大型琉特琴幻想曲（Poulton 7），e 小调 4/4 拍，结合半音下行主题与模仿对位。",
    "techniqueFocus": [
      "复调幻想曲布局",
      "半音下行主题",
      "快速跑句与和弦"
    ],
    "accentColor": "#4c1d95",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-dowland-fantasia.json",
    "maxPolyphony": 6,
    "chordCount": 282,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 66,
    "year": "1610",
    "eraOrStyle": "文艺复兴复调幻想 · Renaissance Lute",
    "detailedIntro": "这首编号为 Poulton 7 的《e 小调幻想曲》约作于 1610 年，是道兰规模较大的复调琉特琴作品。乐曲以庄重的半音下行主题开启模仿呈示，逐步加密节奏进入快跑插部与厚实和弦段落，最终在充实的终止和声中结束。",
    "practiceTips": [
      "准确标出半音阶主题每次在各声部出现的节点，用清晰音色层次展现复调结构。",
      "中后段节奏逐级加密时保持稳健拍点，避免慌乱抢拍导致织体混乱。",
      "逐段梳理左手高把位交错指型，确保关键持续音不断开。"
    ],
    "names": {
      "officialZh": "e 小调幻想曲（Poulton 7）",
      "officialEn": "Fantasia in E Minor (Poulton 7)",
      "original": "Fantasia (Poulton 7)",
      "originalLang": "English"
    }
  },
  {
    "id": "gcl-dowland-semper",
    "slug": "dowland-semper-dowland-guitar",
    "instrument": "guitar",
    "titleZh": "永远的道兰，永远的忧伤",
    "titleEn": "Semper Dowland, Semper Dolens",
    "composer": "约翰·道兰 John Dowland",
    "category": "classical",
    "difficulty": 7,
    "difficultyLabel": "7 级",
    "bpm": 58,
    "tempoMarking": "Andante",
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
    "totalBeats": 143,
    "noteCount": 663,
    "description": "道兰 1604 年以自己姓氏为题的自传性帕凡舞曲，e 小调 4/4 拍，运用密集不协和延留音。",
    "techniqueFocus": [
      "缓慢帕凡延续",
      "四声部和声倾听",
      "叹息呼吸停顿"
    ],
    "accentColor": "#5b21b6",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-dowland-semper.json",
    "maxPolyphony": 5,
    "chordCount": 183,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 57,
    "year": "1604",
    "eraOrStyle": "伊丽莎白帕凡舞曲 · Renaissance Lute",
    "detailedIntro": "《永远的道兰，永远的忧伤》出版于 1604 年，曲名取自拉丁语双关句“Semper Dowland, semper dolens”。全曲采用严整的三段帕凡结构，在缓慢的 e 小调进行中频繁运用延留音与不协和解决，是道兰最著名的慢板独奏曲之一。",
    "practiceTips": [
      "放慢速度听清每一处不协和延留音的碰撞与解决，不要匆匆滑过。",
      "适当收敛厚重内声部的音量，让高音主旋律保持清晰连贯。",
      "各段反复时可采用微弱力度的回声处理，增强对比。"
    ],
    "names": {
      "officialZh": "永远的道兰，永远的忧伤",
      "officialEn": "Semper Dowland, Semper Dolens",
      "original": "Semper Dowland, Semper Dolens",
      "originalLang": "Latin"
    }
  },
  {
    "id": "gcl-weiss-tombeau",
    "slug": "weiss-tombeau-comte-de-logy-guitar",
    "instrument": "guitar",
    "titleZh": "悼念洛吉伯爵墓铭曲",
    "titleEn": "Tombeau sur la mort de M. Comte de Logy",
    "composer": "西尔维乌斯·利奥波德·魏斯 Silvius Leopold Weiss",
    "category": "classical",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 48,
    "tempoMarking": "Adagio",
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
    "totalBeats": 296,
    "noteCount": 1472,
    "description": "魏斯 1721 年悼念洛吉伯爵的琉特琴墓铭曲，d 小调 4/4 拍柔板，以宣叙调和半音转调为主。",
    "techniqueFocus": [
      "宣叙调呼吸控制",
      "半音阶和声张力",
      "宽把位纯净音色"
    ],
    "accentColor": "#6b21a8",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-weiss-tombeau.json",
    "maxPolyphony": 6,
    "chordCount": 188,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 70,
    "year": "1721",
    "eraOrStyle": "巴洛克琉特琴挽歌 · Baroque Tombeau",
    "detailedIntro": "西尔维乌斯·利奥波德·魏斯是巴赫同时代的德意志琉特琴作曲家。这首 1721 年的《悼念洛吉伯爵墓铭曲》属于法国传统的悼亡挽歌（Tombeau）体裁，采用 d 小调柔板，运用钟声般的低音和弦与徘徊的半音进行营造庄严肃穆的悼念氛围。",
    "practiceTips": [
      "不必死守机械节拍，让每组宣叙调式乐句保有自然的叹息与弹性。",
      "尽量保持低音根音共鸣直到和声彻底转换，托起上方哀伤旋律。",
      "在戏剧性停顿与减七和弦高点前稳住呼吸，保持情绪克制而不浮夸。"
    ],
    "names": {
      "officialZh": "悼念洛吉伯爵墓铭曲",
      "officialEn": "Tombeau sur la mort de M. Comte de Logy",
      "original": "Tombeau sur la mort de M. Comte de Logy",
      "originalLang": "French"
    }
  },
  {
    "id": "gcl-weiss-fantasie",
    "slug": "weiss-fantasie-guitar",
    "instrument": "guitar",
    "titleZh": "d 小调幻想曲",
    "titleEn": "Fantasie in D Minor",
    "composer": "西尔维乌斯·利奥波德·魏斯 Silvius Leopold Weiss",
    "category": "classical",
    "difficulty": 7,
    "difficultyLabel": "7 级",
    "bpm": 80,
    "tempoMarking": "Andante",
    "timeSignature": {
      "numerator": 3,
      "denominator": 4
    },
    "timeSignatureChanges": [
      {
        "beat": 61,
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
    "totalBeats": 261,
    "noteCount": 580,
    "description": "魏斯约 1720 年的巴洛克琉特琴幻想曲，3/4 拍，本版记为 a 小调，结合自由琶音与严谨对位。",
    "techniqueFocus": [
      "即兴与对位衔接",
      "巴洛克跨弦琶音",
      "低音行走线控制"
    ],
    "accentColor": "#7e22ce",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-weiss-fantasie.json",
    "maxPolyphony": 4,
    "chordCount": 74,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 49,
    "year": "1720",
    "eraOrStyle": "巴洛克琉特琴幻想曲 · Baroque Lute",
    "detailedIntro": "这首《幻想曲》约作于 1720 年，常见原调为 d 小调，本版吉他谱按 a 小调记谱。乐曲以自由展开的开篇和弦与琶音作引子，随后平顺转入结构严密、转调灵活的对位段落，体现了魏斯擅长即兴演奏的风格。",
    "practiceTips": [
      "把即兴引子与后续规整段落作出清楚的节奏松紧对比。",
      "琶音段落保持右手手腕放松灵活，避免切碎连贯的和声进行。",
      "注意梳理高音旋律线与低音行走线之间的交错呼吸。"
    ],
    "names": {
      "officialZh": "d 小调幻想曲",
      "officialEn": "Fantasie in D Minor",
      "original": "Fantasie in d-Moll",
      "originalLang": "German"
    }
  },
  {
    "id": "gcl-visee-passacaille",
    "slug": "visee-passacaille-guitar",
    "instrument": "guitar",
    "titleZh": "帕萨卡利亚",
    "titleEn": "Passacaille",
    "composer": "罗伯特·德·维泽 Robert de Visée",
    "category": "classical",
    "difficulty": 6,
    "difficultyLabel": "6 级",
    "bpm": 96,
    "tempoMarking": "Moderato",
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
    "totalBeats": 218,
    "noteCount": 350,
    "description": "罗伯特·德·维泽 1682 年创作的 d 小调帕萨卡利亚，3/2 拍，围绕固定低音循环展开变奏。",
    "techniqueFocus": [
      "法国巴洛克 3/2",
      "扫拨与颤音装饰",
      "固定低音循环"
    ],
    "accentColor": "#6b21a8",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-visee-passacaille.json",
    "maxPolyphony": 6,
    "chordCount": 78,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 50,
    "year": "1682",
    "eraOrStyle": "法国巴洛克吉他 · Baroque Passacaille",
    "detailedIntro": "罗伯特·德·维泽曾任职于法国路易十四宫廷，他的《帕萨卡利亚》约出版于 1682 年。全曲采用 d 小调、3/2 拍，以简洁的四小节低音和声循环为基础，逐步展开带有法式装饰音与柔和扫拨特点的变奏。",
    "practiceTips": [
      "突出每小节第一拍低音的平稳推进，并让装饰性经过音保持优雅弹性。",
      "部分长和弦可轻柔滚奏，呼应十七世纪五弦巴洛克吉他的音色特点。",
      "中段织体加密时保持稳健拍速，结尾沉稳放缓收束。"
    ],
    "names": {
      "officialZh": "帕萨卡利亚",
      "officialEn": "Passacaille",
      "original": "Passacaille",
      "originalLang": "French"
    }
  },
  {
    "id": "gcl-mertz-elegie",
    "slug": "mertz-elegie-guitar",
    "instrument": "guitar",
    "titleZh": "挽歌（Elegie）",
    "titleEn": "Elegie",
    "composer": "约翰·卡斯帕·梅尔茨 Johann Kaspar Mertz",
    "category": "classical",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 46,
    "tempoMarking": "Largo",
    "timeSignature": {
      "numerator": 12,
      "denominator": 8
    },
    "keySignature": {
      "tonic": "A",
      "mode": "minor",
      "sharps": 0,
      "labelZh": "a 小调",
      "labelEn": "A Minor"
    },
    "totalBeats": 144.5,
    "noteCount": 794,
    "description": "梅尔茨 1846 年创作的 a 小调浪漫主义挽歌，12/8 拍广板，包含抒情慢段与激昂琶音高潮。",
    "techniqueFocus": [
      "大呼吸揉弦控制",
      "分解琶音爆发",
      "广板与高潮对比"
    ],
    "accentColor": "#9f1239",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-mertz-elegie.json",
    "maxPolyphony": 4,
    "chordCount": 122,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 67,
    "year": "1846",
    "eraOrStyle": "浪漫主义挽歌 · Romantic Elegy",
    "detailedIntro": "约翰·卡斯帕·梅尔茨活跃于十九世纪中叶维也纳，常将浪漫派钢琴语汇移植进吉他独奏。这首《挽歌》（Elegie）作于 1846 年，采用 a 小调、12/8 拍，从缓慢低回的广板出发，中段推起大跨度分解琶音与和弦高潮，最后回到静谧哀思。",
    "practiceTips": [
      "开篇广板注重每句旋律的连贯呼吸，尽量减少换把造成的声音中断。",
      "面对突然增强的分解琶音高潮，以稳定重心与饱满低音推进而不要盲目抢速。",
      "高潮消退的过渡段逐步收拢音量与速度，凸显前后对比。"
    ],
    "names": {
      "officialZh": "挽歌（Elegie）",
      "officialEn": "Elegie",
      "original": "Elegie",
      "originalLang": "German"
    }
  },
  {
    "id": "gcl-mertz-tarantelle",
    "slug": "mertz-tarantelle-op13-no6-guitar",
    "instrument": "guitar",
    "titleZh": "塔兰泰拉舞曲，Op. 13 No. 6",
    "titleEn": "Tarantelle, Op. 13 No. 6",
    "composer": "约翰·卡斯帕·梅尔茨 Johann Kaspar Mertz",
    "category": "classical",
    "difficulty": 9,
    "difficultyLabel": "9 级",
    "bpm": 138,
    "tempoMarking": "Presto",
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
    "totalBeats": 757,
    "noteCount": 1887,
    "description": "梅尔茨 1847 年套曲《吟游诗人回响》中的塔兰泰拉舞曲，a 小调 6/8 拍急板，强调快速持续耐力。",
    "techniqueFocus": [
      "急板复合拍耐力",
      "跨弦分解快换",
      "小调与抒情插部"
    ],
    "accentColor": "#be123c",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-mertz-tarantelle.json",
    "maxPolyphony": 5,
    "chordCount": 386,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 55,
    "year": "1847",
    "eraOrStyle": "吟游诗人回响 · Bardenklänge",
    "detailedIntro": "《塔兰泰拉舞曲》Op. 13 No. 6 出自梅尔茨 1847 年的套曲《吟游诗人回响》（Bardenklänge）。全曲采用 a 小调、6/8 拍急板，高速连续的三连音舞步贯穿始终，中段穿插较为宽广的抒情旋律，对右手耐力与左手灵活性要求较高。",
    "practiceTips": [
      "从慢速节拍器逐步提速建立急板耐力，保持右手指根轻松且不要耸肩。",
      "快速跑句中抓住每小节第一拍重音作为坐标，防止高速下失去拍感。",
      "利用抒情中段迅速放松手部肌肉，为尾声冲刺保留体力。"
    ],
    "names": {
      "officialZh": "塔兰泰拉舞曲，Op. 13 No. 6",
      "officialEn": "Tarantelle, Op. 13 No. 6",
      "original": "Tarantelle, Op. 13 Nr. 6",
      "originalLang": "German"
    }
  },
  {
    "id": "gcl-mertz-malvina",
    "slug": "mertz-an-malvina-op13-no1-guitar",
    "instrument": "guitar",
    "titleZh": "致马尔维娜，Op. 13 No. 1",
    "titleEn": "An Malvina, Op. 13 No. 1",
    "composer": "约翰·卡斯帕·梅尔茨 Johann Kaspar Mertz",
    "category": "classical",
    "difficulty": 7,
    "difficultyLabel": "7 级",
    "bpm": 67,
    "tempoMarking": "Andante",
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
    "totalBeats": 287.125,
    "noteCount": 1222,
    "description": "梅尔茨 1847 年《吟游诗人回响》Op. 13 第一首，a 小调 4/4 拍行板，如无词歌般的夜曲小品。",
    "techniqueFocus": [
      "无词歌旋律突出",
      "内声部均匀伴奏",
      "滑奏与强弱规划"
    ],
    "accentColor": "#9f1239",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-mertz-malvina.json",
    "maxPolyphony": 6,
    "chordCount": 111,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 45,
    "year": "1847",
    "eraOrStyle": "吟游诗人回响 · Bardenklänge",
    "detailedIntro": "《致马尔维娜》是梅尔茨《吟游诗人回响》Op. 13 的开篇曲目，作于 1847 年，标题灵感源自苏格兰诗人莪相的作品意象。全曲为 a 小调、4/4 拍，高音旋律在柔和均匀的分解伴奏上展开，具有德奥浪漫派无词歌的特征。",
    "practiceTips": [
      "确保内声部伴奏轻盈柔和，音量不要盖过高音歌唱旋律线条。",
      "长连音句尾可加入克制温和的揉弦，维持自然衰减。",
      "提前规划全曲高潮与渐弱收束点，保持乐句推进清晰流畅。"
    ],
    "names": {
      "officialZh": "致马尔维娜，Op. 13 No. 1",
      "officialEn": "An Malvina, Op. 13 No. 1",
      "original": "An Malvina, Op. 13 Nr. 1",
      "originalLang": "German"
    }
  },
  {
    "id": "gcl-coste-andante-polonaise",
    "slug": "coste-andante-et-polonaise-op44-guitar",
    "instrument": "guitar",
    "titleZh": "行板与波兰舞曲，Op. 44",
    "titleEn": "Andante et Polonaise, Op. 44",
    "composer": "拿破仑·科斯特 Napoléon Coste",
    "category": "classical",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 90,
    "tempoMarking": "Andante — Polonaise",
    "timeSignature": {
      "numerator": 3,
      "denominator": 4
    },
    "timeSignatureChanges": [
      {
        "beat": 50.625,
        "numerator": 2,
        "denominator": 4
      },
      {
        "beat": 58.625,
        "numerator": 3,
        "denominator": 4
      },
      {
        "beat": 85.625,
        "numerator": 2,
        "denominator": 2
      },
      {
        "beat": 89.625,
        "numerator": 3,
        "denominator": 4
      },
      {
        "beat": 224.625,
        "numerator": 2,
        "denominator": 2
      },
      {
        "beat": 228.625,
        "numerator": 3,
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
    "totalBeats": 525.625,
    "noteCount": 2592,
    "description": "拿破仑·科斯特 1873 年的《行板与波兰舞曲》Op. 44，a 小调 3/4 拍，二联体音乐会独奏曲。",
    "techniqueFocus": [
      "行板与附点反差",
      "快速琶音与和弦",
      "二联体结构统筹"
    ],
    "accentColor": "#881337",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-coste-andante-polonaise.json",
    "maxPolyphony": 4,
    "chordCount": 510,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 44,
    "year": "1873",
    "eraOrStyle": "浪漫派波兰舞曲 · Romantic Concert Piece",
    "detailedIntro": "拿破仑·科斯特是索尔的学生与十九世纪法国吉他乐派的代表人物。《行板与波兰舞曲》Op. 44 出版于 1873 年，由柔和抒情的行板引出节奏锐利、多用附点重音的波兰舞曲，全曲含五百余处多音和弦。",
    "practiceTips": [
      "清楚区分行板的柔和连贯与波兰舞曲干脆挺拔的附点切分重音。",
      "波兰舞曲快速分解音型段保持指法紧凑，防止高速换把失准。",
      "利用大跨度终止和弦的饱满共鸣做好段落收束。"
    ],
    "names": {
      "officialZh": "行板与波兰舞曲，Op. 44",
      "officialEn": "Andante et Polonaise, Op. 44",
      "original": "Andante et Polonaise, Op. 44",
      "originalLang": "French"
    }
  },
  {
    "id": "gcl-coste-depart",
    "slug": "coste-le-depart-op31-guitar",
    "instrument": "guitar",
    "titleZh": "启程，Op. 31",
    "titleEn": "Le Départ, Op. 31",
    "composer": "拿破仑·科斯特 Napoléon Coste",
    "category": "classical",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 96,
    "tempoMarking": "Allegro moderato",
    "timeSignature": {
      "numerator": 6,
      "denominator": 8
    },
    "timeSignatureChanges": [
      {
        "beat": 69.25,
        "numerator": 4,
        "denominator": 4
      },
      {
        "beat": 182.25,
        "numerator": 3,
        "denominator": 8
      },
      {
        "beat": 193.25,
        "numerator": 2,
        "denominator": 4
      }
    ],
    "keySignature": {
      "tonic": "E",
      "mode": "minor",
      "sharps": 1,
      "labelZh": "e 小调 (1♯)",
      "labelEn": "E Minor (1♯)"
    },
    "totalBeats": 213.375,
    "noteCount": 1283,
    "description": "科斯特 1856 年的标题幻想曲《启程》Op. 31，e 小调 6/8 拍，含号角主题与骑行节奏型。",
    "techniqueFocus": [
      "号角动机与切分",
      "强弱戏剧层次",
      "连续换把耐力"
    ],
    "accentColor": "#9f1239",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-coste-depart.json",
    "maxPolyphony": 4,
    "chordCount": 218,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 43,
    "year": "1856",
    "eraOrStyle": "浪漫派戏剧幻想 · Dramatic Fantasy",
    "detailedIntro": "《启程》Op. 31 作于 1856 年，副题为“戏剧幻想曲”。科斯特运用类似号角的分解主题、类似马蹄奔跑的 6/8 拍推进节奏与舒缓的惜别插部，是一首具有清晰标题叙事感的十九世纪吉他作品。",
    "practiceTips": [
      "在号角式主题处略微靠近琴桥拨弦，突出明亮硬朗的音色特征。",
      "奔跑节奏段稳住拇指低音弹性，确保推进稳健而不慌乱。",
      "进入柔和插部时迅速将右手移向指板，拉开前后两段的音色反差。"
    ],
    "names": {
      "officialZh": "启程，Op. 31",
      "officialEn": "Le Départ, Op. 31",
      "original": "Le Départ, Op. 31",
      "originalLang": "French"
    }
  },
  {
    "id": "gcl-carulli-fughetta",
    "slug": "carulli-fughetta-guitar",
    "instrument": "guitar",
    "titleZh": "C 大调小赋格",
    "titleEn": "Fughetta in C Major",
    "composer": "费迪南多·卡鲁利 Ferdinando Carulli",
    "category": "classical",
    "difficulty": 5,
    "difficultyLabel": "5 级",
    "bpm": 114,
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
    "totalBeats": 95,
    "noteCount": 258,
    "description": "费迪南多·卡鲁利 1820 年的《C 大调小赋格》，2/4 拍，取自 Mutopia Project 公开校订谱。",
    "techniqueFocus": [
      "二三声部复调进入",
      "右手交替保留指",
      "C 大调清晰和声"
    ],
    "accentColor": "#0369a1",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-carulli-fughetta.json",
    "maxPolyphony": 3,
    "chordCount": 95,
    "sourceRepo": "MutopiaProject/MutopiaProject",
    "popularityScore": 36,
    "year": "1820",
    "eraOrStyle": "古典小赋格 · Classical Fughetta",
    "detailedIntro": "费迪南多·卡鲁利以系统清晰的吉他教学曲目著称。本首《C 大调小赋格》约作于 1820 年，取自 Mutopia Project 公开乐谱。全曲篇幅短小、对位规整，主题在上下声部间依次应答，适合训练复调听觉与手指独立性。",
    "practiceTips": [
      "标出每次赋格主题进入的位置，用略微鲜明的触弦力度让对位结构清楚可辨。",
      "不要无意识提前松开长音手指，尽量维持各声部应有的时值长度。",
      "以平和稳健的中速练习，优先追求声部清晰而非匆忙赶拍。"
    ],
    "names": {
      "officialZh": "C 大调小赋格",
      "officialEn": "Fughetta in C Major",
      "original": "Fughetta in do maggiore",
      "originalLang": "Italian"
    }
  },
  {
    "id": "gcl-carulli-sonate-op21-rondo",
    "slug": "carulli-sonata-op21-rondeau-guitar",
    "instrument": "guitar",
    "titleZh": "第一奏鸣曲，Op. 21：回旋曲",
    "titleEn": "Sonata No. 1, Op. 21: Rondeau",
    "composer": "费迪南多·卡鲁利 Ferdinando Carulli",
    "category": "classical",
    "difficulty": 6,
    "difficultyLabel": "6 级",
    "bpm": 130,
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
    "totalBeats": 618,
    "noteCount": 2224,
    "description": "卡鲁利 1811 年《第一奏鸣曲》Op. 21 的回旋曲终章，A 大调 6/8 拍，旋律轻快流畅。",
    "techniqueFocus": [
      "6/8 拍回旋脉冲",
      "音阶模进与空弦",
      "句逗与强弱对比"
    ],
    "accentColor": "#0284c7",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-carulli-sonate-op21-rondo.json",
    "maxPolyphony": 4,
    "chordCount": 580,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 39,
    "year": "1811",
    "eraOrStyle": "古典奏鸣曲 · Classical Rondo",
    "detailedIntro": "《第一奏鸣曲》Op. 21 出版于 1811 年卡鲁利活跃巴黎时期。终乐章《回旋曲》采用 A 大调、6/8 拍，明快的回旋主题与灵动琶音及小调插部交替出现，善用 A 大调空弦共鸣，是早期古典主义吉他的常见曲目。",
    "practiceTips": [
      "把握主题轻快跳跃的节奏，确保句尾终止和弦收束干脆。",
      "利用 A 大调丰富的空弦共鸣保持音色饱满，同时注意适时消音避免混浊。",
      "主题反复回归时适度调整强弱层次，避免听感重复。"
    ],
    "names": {
      "officialZh": "第一奏鸣曲，Op. 21：回旋曲",
      "officialEn": "Sonata No. 1, Op. 21: Rondeau",
      "original": "Sonate n° 1, Op. 21: Rondeau",
      "originalLang": "French"
    }
  },
  {
    "id": "gcl-carcassi-sonatina2-rondo",
    "slug": "carcassi-sonatina-op1-no2-rondo-guitar",
    "instrument": "guitar",
    "titleZh": "第二小奏鸣曲，Op. 1：回旋曲",
    "titleEn": "Sonatina No. 2, Op. 1: Rondo",
    "composer": "马特奥·卡尔卡西 Matteo Carcassi",
    "category": "classical",
    "difficulty": 6,
    "difficultyLabel": "6 级",
    "bpm": 115,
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
    "totalBeats": 217.5,
    "noteCount": 637,
    "description": "卡尔卡西 1822 年《第二小奏鸣曲》Op. 1 的回旋曲，C 大调 6/8 拍，融合双音与分解音型。",
    "techniqueFocus": [
      "6/8 拍轻快推进",
      "双音与分解衔接",
      "古典装饰音稳定"
    ],
    "accentColor": "#0e7490",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-carcassi-sonatina2-rondo.json",
    "maxPolyphony": 3,
    "chordCount": 148,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 35,
    "year": "1822",
    "eraOrStyle": "古典小奏鸣曲 · Classical Sonatina",
    "detailedIntro": "除了广为人知的 Op. 60 练习曲，马特奥·卡尔卡西也写过《三首小奏鸣曲》Op. 1（1822 年）。这首第二首回旋终曲为 C 大调、6/8 拍，在简洁清晰的框架中结合优雅的双音旋律与敏捷琶音。",
    "practiceTips": [
      "按每小节两大拍的流畅脉冲感受 6/8 拍，避免生硬切碎旋律。",
      "检查连续双音三度的指法连贯性，确保两个音同时发声且音量均衡。",
      "小曲收尾处可微微放宽呼吸后再利落收住末音和弦。"
    ],
    "names": {
      "officialZh": "第二小奏鸣曲，Op. 1：回旋曲",
      "officialEn": "Sonatina No. 2, Op. 1: Rondo",
      "original": "Sonatine n° 2, Op. 1: Rondo",
      "originalLang": "French"
    }
  },
  {
    "id": "gcl-carcassi-sonatina3-rondo",
    "slug": "carcassi-sonatina-op1-no3-rondo-guitar",
    "instrument": "guitar",
    "titleZh": "第三小奏鸣曲，Op. 1：回旋曲",
    "titleEn": "Sonatina No. 3, Op. 1: Rondo",
    "composer": "马特奥·卡尔卡西 Matteo Carcassi",
    "category": "classical",
    "difficulty": 6,
    "difficultyLabel": "6 级",
    "bpm": 76,
    "tempoMarking": "Allegro",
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
    "totalBeats": 173.0834,
    "noteCount": 752,
    "description": "卡尔卡西 1822 年《第三小奏鸣曲》Op. 1 的回旋曲，D 大调 2/4 拍快板，侧重十六分音符走句。",
    "techniqueFocus": [
      "2/4 拍快板推进",
      "D 大调空弦配合",
      "十六分音符均匀"
    ],
    "accentColor": "#0891b2",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-carcassi-sonatina3-rondo.json",
    "maxPolyphony": 4,
    "chordCount": 45,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 34,
    "year": "1822",
    "eraOrStyle": "古典小奏鸣曲 · Classical Sonatina",
    "detailedIntro": "《第三小奏鸣曲》Op. 1 的终乐章是 D 大调、2/4 拍快板回旋曲，比第二首节奏更紧凑、技术趣味更强。清脆上扬的旋律音型与整齐伴奏相互呼应，适合练习右手均匀颗粒感。",
    "practiceTips": [
      "确保十六分音符快速音群节奏均匀、颗粒清晰，右手尽量保持轻巧贴弦。",
      "突出每段新主题出现时的调性与强弱对比。",
      "避免在强拍过度砸弦，保持回旋曲明亮利落的古典弹性。"
    ],
    "names": {
      "officialZh": "第三小奏鸣曲，Op. 1：回旋曲",
      "officialEn": "Sonatina No. 3, Op. 1: Rondo",
      "original": "Sonatine n° 3, Op. 1: Rondo",
      "originalLang": "French"
    }
  },
  {
    "id": "gcl-paganini-grand-sonata",
    "slug": "paganini-grand-sonata-guitar",
    "instrument": "guitar",
    "titleZh": "A 大调大奏鸣曲",
    "titleEn": "Grand Sonata in A Major",
    "composer": "尼科洛·帕格尼尼 Niccolò Paganini",
    "category": "classical",
    "difficulty": 9,
    "difficultyLabel": "9 级",
    "bpm": 110,
    "tempoMarking": "Allegro risoluto",
    "timeSignature": {
      "numerator": 4,
      "denominator": 4
    },
    "timeSignatureChanges": [
      {
        "beat": 732,
        "numerator": 6,
        "denominator": 8
      },
      {
        "beat": 822,
        "numerator": 9,
        "denominator": 8
      },
      {
        "beat": 826.5,
        "numerator": 6,
        "denominator": 8
      },
      {
        "beat": 899.5,
        "numerator": 4,
        "denominator": 4
      },
      {
        "beat": 1027.5,
        "numerator": 2,
        "denominator": 2
      },
      {
        "beat": 1283.5,
        "numerator": 4,
        "denominator": 4
      },
      {
        "beat": 1411.5,
        "numerator": 2,
        "denominator": 2
      }
    ],
    "keySignature": {
      "tonic": "A",
      "mode": "major",
      "sharps": 3,
      "labelZh": "A 大调 (3♯)",
      "labelEn": "A Major (3♯)"
    },
    "totalBeats": 1601.5,
    "noteCount": 6017,
    "description": "帕格尼尼 1804 年创作的《A 大调大奏鸣曲》，4/4 拍，原配吉他主奏与小提琴伴奏，现常独奏演出。",
    "techniqueFocus": [
      "炫技跑句与华彩",
      "千处和弦统筹",
      "强弱戏剧对比"
    ],
    "accentColor": "#be185d",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-paganini-grand-sonata.json",
    "maxPolyphony": 6,
    "chordCount": 1096,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 62,
    "year": "1804",
    "eraOrStyle": "意大利浪漫派 · Grand Sonata",
    "detailedIntro": "帕格尼尼除了是小提琴演奏家，也精通并热爱吉他。《A 大调大奏鸣曲》作于 1804 年，原为吉他主奏、小提琴极简伴奏，现代音乐会多作为纯吉他独奏上演。全曲超过一千处多音和弦，篇幅宏长，充满意大利歌剧式的歌唱与跑句。",
    "practiceTips": [
      "长篇作品需分乐段梳理结构，明确呈示、炫技展开与尾声的节奏推进。",
      "遇到大跨度跑句与快速圆滑音，先以慢速固定清晰指法再逐步提速。",
      "突出歌唱主题的揉弦与强弱对比，避免淹没在密集织体中。"
    ],
    "names": {
      "officialZh": "A 大调大奏鸣曲",
      "officialEn": "Grand Sonata in A Major",
      "original": "Grande Sonata in la maggiore",
      "originalLang": "Italian"
    }
  },
  {
    "id": "gcl-paganini-caprice-5",
    "slug": "paganini-caprice-no5-guitar",
    "instrument": "guitar",
    "titleZh": "a 小调第 5 号随想曲 Op. 1 No. 5",
    "titleEn": "Caprice No. 5 in A Minor, Op. 1 No. 5",
    "composer": "尼科洛·帕格尼尼 Niccolò Paganini",
    "category": "classical",
    "difficulty": 9,
    "difficultyLabel": "9 级",
    "bpm": 125,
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
    "totalBeats": 217.25,
    "noteCount": 863,
    "description": "改编自帕格尼尼 1805 年《第 5 号随想曲》Op. 1 No. 5，a 小调 4/4 拍，几乎通篇高速单音跑句。",
    "techniqueFocus": [
      "连续十六分耐力",
      "快速跨弦按指",
      "强弱起伏爆发"
    ],
    "accentColor": "#db2777",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-paganini-caprice-5.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 52,
    "year": "1805",
    "eraOrStyle": "炫技随想曲改编 · Virtuoso Transcription",
    "detailedIntro": "原为无伴奏小提琴独奏所作的《第 5 号随想曲》Op. 1 No. 5（1805 年），以几乎不间断的高速单音琶音与音阶闻名。改编为吉他后，超过八百六十个急速单音连续流动，是对右手 i-m-a 均匀高速交替与左手准确度的集中考验。",
    "practiceTips": [
      "从极慢速配合节拍器练稳每个十六分音符的等距发声，不要靠惯性含混带过。",
      "把长串跑句拆成清晰的和声琶音骨架记忆，提高指板定位准确率。",
      "高速推进中时刻保持右肩与手腕松弛下沉，防止中途肌肉僵硬。"
    ],
    "names": {
      "officialZh": "a 小调第 5 号随想曲 Op. 1 No. 5",
      "officialEn": "Caprice No. 5 in A Minor, Op. 1 No. 5",
      "original": "Capriccio n. 5 in la minore, Op. 1",
      "originalLang": "Italian"
    }
  },
  {
    "id": "gcl-paganini-caprice-24",
    "slug": "paganini-caprice-24-guitar",
    "instrument": "guitar",
    "titleZh": "a 小调第 24 号随想曲 Op. 1 No. 24",
    "titleEn": "Caprice No. 24 in A Minor, Op. 1 No. 24",
    "composer": "尼科洛·帕格尼尼 Niccolò Paganini",
    "category": "classical",
    "difficulty": 10,
    "difficultyLabel": "10 级",
    "bpm": 104,
    "tempoMarking": "Quasi Presto",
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
    "totalBeats": 631.375,
    "noteCount": 4162,
    "description": "改编自帕格尼尼 1805 年《第 24 号随想曲》Op. 1 No. 24，a 小调 2/4 拍，含主题与十一组变奏。",
    "techniqueFocus": [
      "多组变奏切换",
      "八度跳跃与琶音",
      "紧凑戏剧推进"
    ],
    "accentColor": "#be185d",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-paganini-caprice-24.json",
    "maxPolyphony": 6,
    "chordCount": 886,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 92,
    "year": "1805",
    "eraOrStyle": "炫技随想曲改编 · Virtuoso Transcription",
    "detailedIntro": "《第 24 号随想曲》Op. 1 No. 24 作于 1805 年，是音乐史上被众多作曲家引用改编的著名主题。经吉他改编后，a 小调主题与十一组变奏涵盖跳跃八度、快速音阶、双音连奏与大跨度和弦，技术要求极高。",
    "practiceTips": [
      "先练稳简短主题的节奏弹性，让后续每一组变奏性格区分清楚。",
      "逐一攻克八度、跨弦跳跃与快速圆滑音变奏难点，统一各变奏间的内在脉搏。",
      "高潮变奏处适度渐强推进，避免从头到尾维持同一力度。"
    ],
    "names": {
      "officialZh": "a 小调第 24 号随想曲 Op. 1 No. 24",
      "officialEn": "Caprice No. 24 in A Minor, Op. 1 No. 24",
      "original": "Capriccio n. 24 in la minore, Op. 1",
      "originalLang": "Italian"
    }
  },
  {
    "id": "gcl-granados-danza-esp5",
    "slug": "granados-spanish-dance-no5-andaluza-guitar",
    "instrument": "guitar",
    "titleZh": "第五西班牙舞曲“安达卢西亚”",
    "titleEn": "Spanish Dance No. 5 (Andaluza)",
    "composer": "恩里克·格拉纳多斯 Enrique Granados",
    "category": "classical",
    "difficulty": 7,
    "difficultyLabel": "7 级",
    "bpm": 71,
    "tempoMarking": "Andantino quasi allegretto",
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
    "totalBeats": 283,
    "noteCount": 1347,
    "description": "格拉纳多斯 1890 年《十二首西班牙舞曲》第五首《安达卢西亚》，e 小调 6/8 拍，含 E 大调抒情中段。",
    "techniqueFocus": [
      "安达卢西亚切分",
      "高音连奏与滑音",
      "大小调段落反差"
    ],
    "accentColor": "#c2410c",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-granados-danza-esp5.json",
    "maxPolyphony": 4,
    "chordCount": 359,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 88,
    "year": "1890",
    "eraOrStyle": "西班牙舞曲 · Danzas Españolas",
    "detailedIntro": "《第五西班牙舞曲“安达卢西亚”》作于 1890 年，原为钢琴套曲《十二首西班牙舞曲》中最著名的一首，经略贝特等大师转写为吉他独奏后广为演奏。e 小调外段采用切分低音伴奏，中段转入 E 大调抒情旋律，最后再现开篇。",
    "practiceTips": [
      "外段的切分低音要弹得柔韧有弹性，节奏点清晰而不呆板。",
      "中段转为 E 大调旋律后适当放宽呼吸，加入克制揉弦。",
      "利用右手靠近琴桥与靠近指板的音色对比，拉开外段与中段的色彩差距。"
    ],
    "names": {
      "officialZh": "第五西班牙舞曲“安达卢西亚”",
      "officialEn": "Spanish Dance No. 5 (Andaluza)",
      "original": "Danzas españolas, Op. 37 n.º 5: Andaluza",
      "originalLang": "Spanish"
    }
  },
  {
    "id": "gcl-granados-maja-goya",
    "slug": "granados-la-maja-de-goya-guitar",
    "instrument": "guitar",
    "titleZh": "戈雅的玛哈",
    "titleEn": "La Maja de Goya",
    "composer": "恩里克·格拉纳多斯 Enrique Granados",
    "category": "classical",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 62,
    "tempoMarking": "Allegro moderato",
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
    "totalBeats": 172.5,
    "noteCount": 328,
    "description": "格拉纳多斯 1913 年声乐套曲《托纳迪亚》选曲《戈雅的玛哈》，A 大调 3/8 拍，由吉他改编演奏。",
    "techniqueFocus": [
      "西班牙多音和弦",
      "咏叹调弹性呼吸",
      "大小调明暗对比"
    ],
    "accentColor": "#ea580c",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-granados-maja-goya.json",
    "maxPolyphony": 3,
    "chordCount": 18,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 69,
    "year": "1913",
    "eraOrStyle": "戈雅之歌 · Tonadillas",
    "detailedIntro": "《戈雅的玛哈》（La Maja de Goya）出自格拉纳多斯 1913 年声乐套曲《托纳迪亚》（Tonadillas），受十八世纪西班牙画家戈雅作品启发。经改编为古典吉他独奏后，A 大调琶音与和弦织体交替，兼有明快段落与沉缓抒情乐句。",
    "practiceTips": [
      "切分伴奏处保持松弛优雅，长音歌唱句尾可适当给予轻柔停顿与渐慢。",
      "多音和弦中注意清晰突出高音主旋律，防止内声部盖住线条。",
      "对比明亮的 A 大调主体与小调色彩乐段，做好音色调度。"
    ],
    "names": {
      "officialZh": "戈雅的玛哈",
      "officialEn": "La Maja de Goya",
      "original": "La Maja de Goya (Tonadillas)",
      "originalLang": "Spanish"
    }
  },
  {
    "id": "gcl-granados-orientale",
    "slug": "granados-spanish-dance-no2-oriental-guitar",
    "instrument": "guitar",
    "titleZh": "第二西班牙舞曲“东方”",
    "titleEn": "Spanish Dance No. 2 (Oriental)",
    "composer": "恩里克·格拉纳多斯 Enrique Granados",
    "category": "classical",
    "difficulty": 6,
    "difficultyLabel": "6 级",
    "bpm": 92,
    "tempoMarking": "Andante",
    "timeSignature": {
      "numerator": 3,
      "denominator": 4
    },
    "timeSignatureChanges": [
      {
        "beat": 162,
        "numerator": 6,
        "denominator": 8
      },
      {
        "beat": 216,
        "numerator": 3,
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
    "totalBeats": 378,
    "noteCount": 1320,
    "description": "格拉纳多斯 1890 年《第二西班牙舞曲“东方”》，3/4 拍，原调 c 小调，本谱按 a 小调记谱。",
    "techniqueFocus": [
      "弱力度音色控制",
      "内声部高音对唱",
      "东方调式弹性"
    ],
    "accentColor": "#b45309",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-granados-orientale.json",
    "maxPolyphony": 3,
    "chordCount": 283,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 69,
    "year": "1890",
    "eraOrStyle": "西班牙舞曲 · Danzas Españolas",
    "detailedIntro": "《第二西班牙舞曲“东方”》同样作于 1890 年，原为钢琴 c 小调，本吉他谱移至 a 小调记谱。相比《安达卢西亚》，本曲织体更克制稀疏，以缓慢摇曳的伴奏衬托含蓄旋律，适合练习微弱力度下的音色微调。",
    "practiceTips": [
      "避免过重的拨弦力度，主要在 p 与 mp 之间安排细腻的色彩层次。",
      "保持低音持续节奏的柔和弹性，让上方旋律线顺畅悬浮。",
      "重复乐句中微调右手触弦位置，用明暗变化避免单调。"
    ],
    "names": {
      "officialZh": "第二西班牙舞曲“东方”",
      "officialEn": "Spanish Dance No. 2 (Oriental)",
      "original": "Danzas españolas, Op. 37 n.º 2: Oriental",
      "originalLang": "Spanish"
    }
  },
  {
    "id": "gcl-scarlatti-k77",
    "slug": "scarlatti-sonata-k77-guitar",
    "instrument": "guitar",
    "titleZh": "d 小调奏鸣曲 K. 77：小步舞曲",
    "titleEn": "Sonata in D Minor, K. 77: Minuetto",
    "composer": "多梅尼科·斯卡拉蒂 Domenico Scarlatti",
    "category": "classical",
    "difficulty": 6,
    "difficultyLabel": "6 级",
    "bpm": 85,
    "tempoMarking": "Minuetto — Moderato",
    "timeSignature": {
      "numerator": 3,
      "denominator": 8
    },
    "keySignature": {
      "tonic": "D",
      "mode": "minor",
      "sharps": -1,
      "labelZh": "d 小调 (1♭)",
      "labelEn": "D Minor (1♭)"
    },
    "totalBeats": 120,
    "noteCount": 546,
    "description": "斯卡拉蒂 1738 年《d 小调奏鸣曲》K. 77 小步舞曲，3/8 拍，选自 CC0 公开库 PDMX。",
    "techniqueFocus": [
      "3/8 拍小步舞曲",
      "颤音与跨弦对位",
      "双声部清晰运音"
    ],
    "accentColor": "#4338ca",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-scarlatti-k77.json",
    "maxPolyphony": 2,
    "chordCount": 126,
    "sourceRepo": "GCraftsman/pd-score-corpus",
    "popularityScore": 51,
    "year": "1738",
    "eraOrStyle": "巴洛克奏鸣曲改编 · Baroque Transcription",
    "detailedIntro": "多梅尼科·斯卡拉蒂的五百余首羽管键琴奏鸣曲多带有伊比利亚吉他音响特征。本首《d 小调奏鸣曲 K. 77：小步舞曲》取自 CC0 PDMX 公开乐谱库，采用 3/8 拍与简洁清晰的两声部对位，很适合移植到吉他独奏。",
    "practiceTips": [
      "保持干脆利落的巴洛克颗粒感，避免用过于黏稠的连奏模糊声部线条。",
      "留意 3/8 拍轻盈向前的小步舞步弹性，清晰区分每次声部呼应。",
      "高把位装饰音处保持左指放松贴弦，确保发音干净明亮。"
    ],
    "names": {
      "officialZh": "d 小调奏鸣曲 K. 77：小步舞曲",
      "officialEn": "Sonata in D Minor, K. 77: Minuetto",
      "original": "Sonata in re minore, K. 77: Minuetto",
      "originalLang": "Italian"
    }
  },
  {
    "id": "gcl-scarlatti-k11",
    "slug": "scarlatti-sonata-k11-guitar",
    "instrument": "guitar",
    "titleZh": "e 小调奏鸣曲 K. 11（L. 352）",
    "titleEn": "Sonata in E Minor, K. 11 (L. 352, orig. C minor)",
    "composer": "多梅尼科·斯卡拉蒂 Domenico Scarlatti",
    "category": "classical",
    "difficulty": 7,
    "difficultyLabel": "7 级",
    "bpm": 66,
    "tempoMarking": "Allegro",
    "timeSignature": {
      "numerator": 4,
      "denominator": 4
    },
    "timeSignatureChanges": [
      {
        "beat": 137.5,
        "numerator": 3,
        "denominator": 8
      },
      {
        "beat": 139,
        "numerator": 4,
        "denominator": 4
      },
      {
        "beat": 195.25,
        "numerator": 3,
        "denominator": 8
      },
      {
        "beat": 196.75,
        "numerator": 4,
        "denominator": 4
      }
    ],
    "keySignature": {
      "tonic": "E",
      "mode": "minor",
      "sharps": 1,
      "labelZh": "e 小调 (1♯)",
      "labelEn": "E Minor (1♯)"
    },
    "totalBeats": 228.5,
    "noteCount": 1016,
    "description": "斯卡拉蒂 1738 年《e 小调奏鸣曲》K. 11（L. 352），4/4 拍快板，包含二百余处多音和弦。",
    "techniqueFocus": [
      "快速音阶交叉",
      "紧凑多音和弦",
      "清晰节奏骨架"
    ],
    "accentColor": "#3730a3",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-scarlatti-k11.json",
    "maxPolyphony": 4,
    "chordCount": 234,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 51,
    "year": "1738",
    "eraOrStyle": "巴洛克奏鸣曲改编 · Baroque Transcription",
    "detailedIntro": "《e 小调奏鸣曲》K. 11（L. 352）约作于 1738 年，是塞戈维亚等吉他演奏家常演的斯卡拉蒂改编曲之一。紧凑的两声部对位结合西班牙吉他的切分律动，包含二百三十余处双音与多音和弦。",
    "practiceTips": [
      "针对高频出现的切分节奏与模进快速跑句，先慢练确保双手精准同步。",
      "右手略偏琴桥拨弦以呼应羽管键琴清澈明快的瞬态音色。",
      "把握两段体各自的调性转折，让第二段开篇呈现新鲜对比。"
    ],
    "names": {
      "officialZh": "e 小调奏鸣曲 K. 11（L. 352）",
      "officialEn": "Sonata in E Minor, K. 11 (L. 352, orig. C minor)",
      "original": "Sonata in do minore, K. 11 (L. 352)",
      "originalLang": "Italian"
    }
  },
  {
    "id": "gcl-chopin-prelude-op28-4",
    "slug": "chopin-prelude-op28-no4-guitar",
    "instrument": "guitar",
    "titleZh": "e 小调前奏曲 Op. 28 No. 4",
    "titleEn": "Prelude in E Minor, Op. 28 No. 4",
    "composer": "弗雷德里克·肖邦 Frédéric Chopin",
    "category": "classical",
    "difficulty": 5,
    "difficultyLabel": "5 级",
    "bpm": 58,
    "tempoMarking": "Largo",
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
    "totalBeats": 101,
    "noteCount": 440,
    "description": "肖邦 1839 年《e 小调前奏曲》Op. 28 No. 4，4/4 拍广板，塔雷加吉他改编版，以内声部半音下行为主。",
    "techniqueFocus": [
      "半音下行和弦",
      "高音旋律柔和突出",
      "广板长句塑形"
    ],
    "accentColor": "#334155",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-chopin-prelude-op28-4.json",
    "maxPolyphony": 4,
    "chordCount": 116,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 85,
    "year": "1839",
    "eraOrStyle": "浪漫派前奏曲改编 · Romantic Transcription",
    "detailedIntro": "塔雷加曾将肖邦《e 小调前奏曲》Op. 28 No. 4（作于 1839 年）改编为吉他独奏。左手伴奏和弦几乎每拍仅作半音下行移动，上方稀疏的长音旋律承载主要歌唱线，最后在三个低音和弦上结束。",
    "practiceTips": [
      "确保每一次半音下行和声转换都圆润无断隙，提前规划共同指以减少换把杂音。",
      "高音旋律虽音符稀疏但很重要，用温厚柔软的触弦使其充分延续。",
      "伴奏和弦不要过重加力，仅在高潮前的几小节平稳积聚情绪后再收回。"
    ],
    "names": {
      "officialZh": "e 小调前奏曲 Op. 28 No. 4",
      "officialEn": "Prelude in E Minor, Op. 28 No. 4",
      "original": "Prélude en mi mineur, Op. 28 n° 4",
      "originalLang": "French"
    }
  },
  {
    "id": "gcl-chopin-waltz-op69-2",
    "slug": "chopin-waltz-op69-no2-guitar",
    "instrument": "guitar",
    "titleZh": "b 小调圆舞曲 Op. 69 No. 2",
    "titleEn": "Waltz in B Minor, Op. 69 No. 2",
    "composer": "弗雷德里克·肖邦 Frédéric Chopin",
    "category": "classical",
    "difficulty": 7,
    "difficultyLabel": "7 级",
    "bpm": 152,
    "tempoMarking": "Moderato",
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
    "totalBeats": 581,
    "noteCount": 1615,
    "description": "肖邦 1829 年的《b 小调圆舞曲》Op. 69 No. 2，3/4 拍中板，吉他改编版保留抒情与大调插部对比。",
    "techniqueFocus": [
      "圆舞曲弹性速度",
      "高把位双音歌唱",
      "大小调中段对比"
    ],
    "accentColor": "#475569",
    "previewNotes": [],
    "scoreUrl": "/guitar-scores/gcl-chopin-waltz-op69-2.json",
    "maxPolyphony": 4,
    "chordCount": 461,
    "sourceRepo": "maximoskp/classical_guitar_midi",
    "popularityScore": 79,
    "year": "1829",
    "eraOrStyle": "浪漫派圆舞曲改编 · Romantic Transcription",
    "detailedIntro": "《b 小调圆舞曲》Op. 69 No. 2 是肖邦 1829 年十九岁时的作品，生前未出版。转写为古典吉他独奏后，原钢琴低音伴奏由尼龙弦温暖共鸣承接，包含 b 小调主题与 B 大调中段，全曲含逾四百六十处双音与多音和弦。",
    "practiceTips": [
      "控制好第二、三拍伴奏和弦轻柔收束，不要过重拖慢圆舞曲的轻盈推进。",
      "主要乐句可融入小幅弹性速度（Rubato），但低音根音仍需保持基本秩序。",
      "转为明亮大调插部时适当舒展音色，拉开与 b 小调主题的明暗对比。"
    ],
    "names": {
      "officialZh": "b 小调圆舞曲 Op. 69 No. 2",
      "officialEn": "Waltz in B Minor, Op. 69 No. 2",
      "original": "Valse en si mineur, Op. 69 n° 2",
      "originalLang": "French"
    }
  }
];
