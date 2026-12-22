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
    "titleZh": "爱的罗曼史（西班牙浪漫曲）",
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
    "description": "古典吉他入门与舞台保留的永恒名曲，三连音分解和弦衬托如歌的高音弦旋律。",
    "techniqueFocus": [
      "右手 p-a-m-i 三连音均匀分解",
      "高音弦 a 指歌唱性突出",
      "大横按转换与 e 小调向 E 大调过渡"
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
    "detailedIntro": "流传于十九世纪末西班牙吉他界、由纳西索·耶佩斯演录而风靡全球的《爱的罗曼史》分为 e 小调忧郁主题与 E 大调明朗中段。全曲以稳定的低音—高音旋律双声部配合不断流动的三连音分解织体，既是最具代表性的古典吉他独奏诗篇，也是检验右手颗粒均匀度与左手高把位大横按控制力的经典曲目。",
    "practiceTips": [
      "右手严格采用 p-a-m-i 三连音循环，将 a 指略微加重或轻柔靠弦，确保第一弦旋律线连贯歌唱而中声部 m、i 指轻巧退居背景。",
      "左手从第七把位大横按移向第五、第二把位时，先松开握压但保留食指贴弦滑动作为导向，避免断奏和换把杂音。",
      "中段转为 E 大调后放宽呼吸，对比前后两段明暗音色，可将右手触弦点略向指板靠拢以增添温暖抒情感。"
    ]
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
    "description": "塔雷加为格拉纳达摩尔宫殿所作的轮指代表作，以连绵不断的三十二分音符再现喷泉波光。",
    "techniqueFocus": [
      "右手 p-a-m-i 连续均匀轮指",
      "低音琶音线条与高音持续震音平衡",
      "长时值指法换把保持旋律不断"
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
    "detailedIntro": "创作于 1896 年的《阿尔罕布拉宫的回忆》是塔雷加最具标志性的吉他轮指杰作，灵感源于格拉纳达红堡庭院中潺潺流水与午后微光。全曲由 a 小调沉思主部、A 大调温暖副部与再现尾声构成，右手以不间断的 p-a-m-i 轮指将高音旋律化为丝绸般连绵的声带，左手则在宽广把位间织就流动低音与内声部和声。",
    "practiceTips": [
      "练习轮指时先放慢至每拍四音清晰等距，着重检查 a 指切入是否偏晚或偏弱，并用节拍器逐步推进至从容歌唱速度。",
      "将拇指 p 的低音线条单独弹出并哼唱，确认换把瞬间低音不断裂、右手手腕放松不紧绷。",
      "转入 A 大调中段后适当减轻音量，把右手位置略微靠向音孔，使色彩从幽邃古堡平滑转向金色阳光。"
    ]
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
    "description": "塔雷加凝练动人的 E 大调迷你前奏曲，以短短十六小节勾勒晶莹剔透的西班牙抒情意境。",
    "techniqueFocus": [
      "高音弦靠弦连奏与柔美揉弦",
      "大横按与空弦共鸣自然衔接",
      "E 大调至 e 小调的细腻强弱对比"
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
    "detailedIntro": "写于 1891 年的《泪》虽篇幅短小，却堪称塔雷加“微型交响”美学的典范。E 大调开篇如露珠轻落，上声部以优美的三度与单音上行呼应低音伴奏，中段转为 e 小调则增添含蓄哀愁。本版取自双声部清晰分轨的公开记谱，完整呈现双音与空弦交错的精致和声呼吸。",
    "practiceTips": [
      "第二小节起尽量保持低音持续鸣响直至下一和声转换，注意指尖立起以免意外碰哑相邻空弦。",
      "旋律到达高音 B 与升 G 时施加克制柔和的左手横向揉弦，让“泪珠”般的句尾余韵自然绽放。",
      "e 小调中段放低整体力度至 p 与 mp，再通过渐慢回到明澈的 E 大调尾声。"
    ]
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
    "description": "塔雷加为友人之女谱写的优雅玛祖卡舞曲，e 小调叹息滑音与 E 大调轻盈摇曳相映成趣。",
    "techniqueFocus": [
      "圆润滑音（Portamento）与倚音控制",
      "三拍子第二拍玛祖卡轻重弹性",
      "大小调切换处的把位稳定"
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
    "detailedIntro": "《阿德莉塔》是塔雷加最广受喜爱的玛祖卡沙龙小品，结构工整而充满西班牙贵族气质。A 段 e 小调巧妙运用高把位滑音与下行半音线条营造细腻叹息感，B 段转为 E 大调后节奏骤然明快，双音三度与分解和弦交替闪耀，宛若月夜庭院中的翩然旋转。",
    "practiceTips": [
      "演奏 A 段高把位下行滑音时减轻左手指腹压力但不离弦，保证滑奏细腻如声乐换气而非生硬刮擦。",
      "玛祖卡舞曲重音常略倾向第二拍，避免机械套用普通圆舞曲“强弱弱”模式，使乐句富有轻微摇曳。",
      "在 B 段连续大横按与双音三度切换中提前准备导向指，并控制好右手拇指低音的轻重比例。"
    ]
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
    "description": "融合安达卢西亚弗拉门戈语汇与浪漫派夜曲气息的吉他名篇，极具戏剧张力与色彩对比。",
    "techniqueFocus": [
      "引子自由华彩与延留音处理",
      "连贯的半音下行和声与柱式和弦",
      "d 小调转为 D 大调的音色层次"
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
    "detailedIntro": "题献给友人托马斯·布雷通的《阿拉伯风格随想曲》作于 1892 年，浓缩了西班牙南部摩尔遗风与十九世纪浪漫主义诗意。引子如即兴吟唱般在低音泛音与快速跑句间苏醒，主部 d 小调以摇曳的切分伴奏衬托阿拉伯调式旋律，尾段 D 大调则如晨曦初现。本标准调弦版将原曲特殊低音 D2 统一抬升至 D3 以保留原调 d 小调色彩。",
    "practiceTips": [
      "引子部分的快速音阶跑句应由慢渐快、自由呼吸，落回低音和弦前稍作停顿以建立庄严叙事感。",
      "中段主旋律大量运用升 C—降 B 的增二度色彩，左手移把保持指型紧凑，右手可用适度靠弦突出主音。",
      "注：原曲六弦常降为 D 音演奏，本标准定弦谱面已将超低音 D2 折合至 D3 八度，练习时可在低音 D 处以柔厚拨法维持深沉基音。"
    ]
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
    "description": "塔雷加光芒四射的 A 大调音乐会圆舞曲，其中的高音旋律乐句更是享誉世界的经典主题。",
    "techniqueFocus": [
      "连续大横按与跨把位跳跃精准度",
      "三拍子圆舞曲轻盈弹性与低音伴奏控制",
      "多声部双音三度与分解华彩衔接"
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
    "detailedIntro": "写于 1902 年的《大圆舞曲》展现了塔雷加驾驭华丽沙龙体裁的非凡才华。乐曲在 A 大调明亮欢腾的引子后依次展开数段性格迥异的圆舞曲主题，既包含广为人知的跳跃旋律段落，也交织着富有肖邦韵味的抒情小调乐句与高把位和弦装饰，对左手耐力与右手轻巧弹跳均提出高要求。",
    "practiceTips": [
      "圆舞曲伴奏的第二、三拍和弦应短促轻盈，切忌重拍粘滞，使低音像弹性十足的舞步托起旋律。",
      "面对跨度较大的高把位跳进，提前将目光投向目标品格，让肘部与前臂整体平移而不是单指拉伸。",
      "将小调抒情插部单独放慢练出连贯声部，避免全曲一味追求速度而丢失浪漫层次。"
    ]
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
    "description": "塔雷加题献给女儿的优雅加沃特舞曲，融合古典舞曲弹性与细腻的切分低音对话。",
    "techniqueFocus": [
      "加沃特弱拍起句与清晰断奏颗粒",
      "左手圆滑音（锤音与勾音）敏捷度",
      "高把位双音与低音空弦声部独立"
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
    "detailedIntro": "《玛丽亚》是塔雷加为女儿谱写的代表作之一，体裁取自巴洛克加沃特舞曲，却注入了浓厚的浪漫派西班牙沙龙格调。全曲从第三拍弱起跃出，a 小调段轻快伶俐并穿插清脆连奏，转为 A 大调后旋律舒展明亮，多处和声转折巧用吉他空弦共鸣增强层次。",
    "practiceTips": [
      "注意每段弱起小节的弹性推动，使重拍落点清晰轻盈而非笨重砸响。",
      "左手装饰性锤音与勾音须保持指尖垂直弹性，避免拉扯弦身导致音高走偏。",
      "对比 a 小调的俏皮灵动与 A 大调的端庄甜美，在重复段适当变换右手靠近琴桥或指板的位置。"
    ]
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
    "description": "带有浓郁北非与安达卢西亚打击乐韵味的炫技小品，低音持续震荡衬托炽热旋律。",
    "techniqueFocus": [
      "切分和弦扫拨与闷音节奏控制",
      "低音持续音与高音疾走交替",
      "e 小调弗里几亚风味音阶吐字清晰度"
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
    "detailedIntro": "《摩尔人舞曲》充分体现了塔雷加将西班牙民族色彩凝练进古典吉他语汇的能力。乐曲以紧凑强劲的切分节奏与重复低音构建出沙漠驼铃般的异域氛围，穿插连串富于弹性的柱式和弦与高把位跳跃，既适合舞台返场点燃气氛，也是锤炼右手节拍稳定性与音色爆发力的佳作。",
    "practiceTips": [
      "练习低音持续重复段时尽量保持右手拇指关节自然回弹，避免手腕僵硬导致后半段速度失控。",
      "在强拍和弦重音后迅速微松左手制音，营造摩尔鼓点般干脆利落的节奏弹性。",
      "原谱部分超低音已按标准调弦折合高八度处理，演奏时仍须强化低音根音的推动感。"
    ]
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
    "description": "塔雷加晚年写就的简短哀挽前奏曲，以凝练的 d 小调和声抒发深沉静谧的思绪。",
    "techniqueFocus": [
      "多声部柱式和弦声部平衡",
      "低音与内声部延音保持",
      "微弱力度下的纯净触弦音色"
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
    "detailedIntro": "《哀歌》常与《祈祷》（Oremus）成对演出，完成于塔雷加生命晚期的 1909 年。全曲仅数十小节，却浓缩了极端纯粹的西班牙忧郁气质：d 小调和声如钟声般缓缓移动，内声部轻声应答，每一处延留音都充满沉静而真挚的情感重量。本标准定弦谱面已将原曲超低音 D2 统一折合为 D3。",
    "practiceTips": [
      "全曲避免过快推进，以沉稳呼吸感受每两小节的和声张力与解决。",
      "演奏三音与四音柱式和弦时确保高音旋律线始终略高于低中声部，切忌用生硬琶音破坏庄严感。",
      "原曲六弦降 D 记谱的个别低音 D2 已折合至 D3，演奏中可在低音出现处适当增加指肉比例以保持浑厚感。"
    ]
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
    "description": "以灵巧泛音与跳跃高音音型惟妙惟肖模仿清脆八音盒声响的 A 大调炫技小品。",
    "techniqueFocus": [
      "右手高把位清脆拨弦与断奏",
      "左手紧凑指型跳跃与滑音",
      "八音盒般均匀明亮的音色控制"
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
    "detailedIntro": "副题为“八音盒”的《晨歌》是塔雷加极具巧思的音响素描之作。明朗的 A 大调旋律在高把位闪烁跳跃，结合轻盈的拨奏、装饰倚音与快速交替分解，逼真再现老式机械音乐盒清亮叮咚的韵律，在全场音乐会中总能以灵动幽默赢得观众会心微笑。",
    "practiceTips": [
      "右手适度移向琴桥以获取晶莹清透的金属质感，同时保持手掌轻稳以免杂音干扰八音盒线条。",
      "跳跃音程处提前释放前音压力，使短促的音符粒粒分明、富有弹性。",
      "与低音支撑和弦形成鲜明质感对比，让高音旋律仿佛悬于清澈空气之中。"
    ]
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
    "description": "据贝多芬经典钢琴奏鸣曲慢乐章气质改编或致敬的抒情 E 大调/升 c 小调夜曲，强调极致歌唱连奏。",
    "techniqueFocus": [
      "三声部夜曲织体独立控制",
      "长线条渐强渐弱呼吸规划",
      "连续三连音轻柔均匀陪衬"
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
    "detailedIntro": "收录于公开乐谱档案库中的塔雷加《月光》展现了大师对键盘复调色彩的精湛吉他化转译。全曲在沉静摇曳的分解伴奏之上缓缓铺陈哀婉旋律，对左手保留指、跨弦横按以及右手强弱控制提出了极高要求，是领悟浪漫派吉他“歌唱性”的宝贵文献。",
    "practiceTips": [
      "用不同力度层次清晰区分低音长音、内声部流动分解与高音旋律，避免三层混作一团。",
      "规划每四小节一次的长呼吸起伏，只在关键和声转折点微幅推高音量。",
      "大横按转换时保持肩臂放松，确保高音弦旋律音不被食指边缘闷住。"
    ]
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
    "description": "西班牙吉他曲目中最具爆发力与震撼感的标志性巨作，以疾风骤雨般的交替拨弦与弗拉门戈和声著称。",
    "techniqueFocus": [
      "右手 p-i-m 高速交替固定弦拨奏",
      "跨弦大横按与强力扫拨和声",
      "自由咏叹中段与再现疾速切换"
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
    "detailedIntro": "原为阿尔贝尼斯钢琴套曲《西班牙之歌》首曲的《阿斯图里亚斯（传奇）》，经塔雷加与塞戈维亚改编后反而成为古典吉他最具代表性的图腾之作。开篇 e 小调以低音旋律穿插不断闪烁的开放高音 B 弦，蓄积出强烈的弗拉门戈戏剧张力；中段转入抒情自由的叹息咏叹调后，再次冲入烈焰般的疾速再现与庄严尾声。",
    "practiceTips": [
      "开篇高速交替段必须确保高音持续 B 弦轻巧均匀，将右手拇指低音旋律像定海神针般突出。",
      "面对中段强力柱式和弦与装饰轮指，先练稳拍点骨架，避免在自由呼吸后丢失后续脉冲。",
      "慢速分手练习右手 p-m-i 交替节奏循环，逐步加速时始终保持前臂下沉放松与手腕灵活微调。"
    ]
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
    "description": "《西班牙组曲》首曲，E 大调宽阔低音旋律与小调哀愁中段共同描绘月夜下的格拉纳达古城。",
    "techniqueFocus": [
      "低音弦宽厚歌唱性与琶音衔接",
      "3/8 拍舒展摇曳的西班牙小夜曲律动",
      "大调与小调间的色彩明暗调度"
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
    "detailedIntro": "完成于 1886 年的《格拉纳达》原为钢琴《西班牙组曲》开篇，被公认为阿尔贝尼斯最具吉他基因的作品。E 大调主题以丰厚低音在分解和弦波浪中款款歌唱，随后骤然潜入 e 小调忧郁而炽热的弗拉门戈叙事中段，尾声重返宁静月色并渐隐于泛音余韵之中。",
    "practiceTips": [
      "主部旋律位于低音声部，右手拇指可适当偏离指板、用柔和肉指甲结合拨出大提琴般的浑厚音色。",
      "内声部伴奏十六分音符保持轻盈均匀，切勿压过低音主旋律的歌唱连线。",
      "进入小调中段时适当加快内声部推动并突出切分重音，使古城夜色的戏剧反差鲜明立体。"
    ]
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
    "description": "热情洋溢的安达卢西亚节日舞曲，明快的 G 大调舞步与沉吟的小调民歌交织出南部阳光画卷。",
    "techniqueFocus": [
      "利落的切分舞曲重音与断奏控制",
      "大跨度高把位和弦快速定位",
      "中段如歌叹息旋律的连贯呼吸"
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
    "detailedIntro": "《塞维利亚》取材于安达卢西亚最具代表性的塞维利亚娜舞曲，处处洋溢着响板般的节奏跳跃与节日欢欣。外层快板以 G 大调爽利推进、充满大跨度和声换把；中段骤然转为柔肠百结的“科普拉”（Copla）抒情吟唱，宛若夏日广场骤暗后的深情夜歌，随后再度回到耀眼热烈的舞步狂欢。",
    "practiceTips": [
      "外段舞曲的装饰倚音须干脆利落紧贴主音，切勿拖慢节拍弹性。",
      "练习大跨度换把和弦时以低音指或空弦过渡为跳板，逐步提升连续跳跃的准确率。",
      "进入中段 Copla 时大幅放缓呼吸并增添细腻揉弦，突出快慢两极的戏剧反差。"
    ]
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
    "description": "以海风般轻盈的切分伴奏衬托甜美民谣主题，是阿尔贝尼斯最具亲和力与优雅气息的港口小夜曲。",
    "techniqueFocus": [
      "摇曳切分低音与清晰高音对唱",
      "长距离滑音与和弦衔接",
      "G 大调至小调转折的音色过渡"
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
    "detailedIntro": "作为《西班牙组曲》第四曲的《加的斯》描绘了大西洋畔白色港城的慵懒与浪漫。全曲以标志性的三连切分伴奏型缓缓律动，G 大调主旋律清丽动人、极具歌唱性，而中段转入小调后则弥漫出淡淡怀旧感，对吉他演奏者的节奏摇摆与双声部清晰度是绝佳考验。",
    "practiceTips": [
      "牢牢把握伴奏型里的切分轻重感，避免将其弹得过分方正呆板。",
      "高音旋律线条尽量选用靠弦或适度指尖支撑，令民谣般的抒情句式始终浮于前景。",
      "在小调中段略微内敛速度与力度，确保回到 G 大调再现时焕发海风拂面的清新感。"
    ]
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
    "description": "《西班牙之歌》中最富神秘与建筑感的一首，模仿教堂晚钟与摩尔庭院夜歌交相呼应。",
    "techniqueFocus": [
      "宽厚柱式和弦的庄严共鸣",
      "教堂钟声般的泛音与低音延续",
      "快速舞蹈插部与宁静圣咏反差"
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
    "detailedIntro": "灵感来自科尔多瓦古老清真寺与晚钟的《科尔多瓦》极具精神深度与管弦乐视野。开篇如远方圣咏般以庄严的厚重和弦徐徐铺开，随即融入充满西班牙民族节奏的灵动舞曲段落。本吉他改编版完整保留超过五百处双音与多音和弦织体，是展现古典吉他多声部纵深的辉煌篇章。",
    "practiceTips": [
      "圣咏引子中的大跨度和弦需均匀饱满地滚奏或齐奏，让每一声“钟响”自然余韵融汇。",
      "进入中段灵动舞曲后立即收紧右手触弦点，以明快的颗粒感区别于开篇宽阔音场。",
      "重点梳理五声部和弦转换时的指法重心转移，提前松开不必要按压以免手指过劳。"
    ]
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
    "description": "轻快敏捷的 6/8 拍加泰罗尼亚民间舞曲，节奏充满跳跃弹性与丰富和声变幻。",
    "techniqueFocus": [
      "6/8 拍疾速节奏弹跳与重音交替",
      "密集多音和弦快速转换",
      "左手高把位灵活性与耐力"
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
    "detailedIntro": "《加泰罗尼亚》源自阿尔贝尼斯故乡的传统双人环舞（Corranda），以生机勃勃的 6/8 拍贯穿全曲。曲中充满巧妙的节奏切分、连续和弦强音与迅疾跳动的高音织体，相较于其他安达卢西亚风格作品，更展现出伊比利亚东北部明朗犀利、富有古典框架感的舞曲神采。",
    "practiceTips": [
      "严格感受每小节两拍的复合脉冲，不要逐个八分音符重压，以免舞步失去轻盈弹性。",
      "密集多音和弦处先将左手各把位指型分块熟记，再以小节为单位衔接加速。",
      "适当运用右手休止断音增强欢快律动，让旋律层次在高速下依旧干净通透。"
    ]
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
    "description": "以格拉纳达古堡命名的炽热小夜曲，疾速琶音与苍凉弗拉门戈叹息形成鲜明张力。",
    "techniqueFocus": [
      "3/8 拍快速滚奏琶音与强拍重音",
      "d 小调持续低音下的和弦爆发",
      "浪漫中段如歌旋律与流畅换把"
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
    "detailedIntro": "完成于 1888 年的《红塔》是继《阿斯图里亚斯》之后吉他手最喜爱的阿尔贝尼斯名曲之一。乐曲借用格拉纳达红褐色古塔意象，外段以迅猛的分解琶音与犀利和弦描绘烈日下的苍劲城墙，中段转为缠绵优美的西班牙民歌旋律。本标准定弦谱面已将原曲超低音 D2 统一折合至 D3。",
    "practiceTips": [
      "开篇急促琶音要保持手腕圆融滚动，让每小节第一拍低音自然带起后续八分音符惯性。",
      "中段转为 D 大调/平行抒情句时立即放柔音色并突出长音连奏，避免沿用外段紧凑张力。",
      "原曲降 D 调弦的超低音 D2 已折合为 D3，演奏中注意用饱满指腹力度维持 d 小调低音根基。"
    ]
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
    "description": "海浪起伏般的低音旋律与西班牙南方马拉盖尼亚舞韵结合，画面感十足的海岸诗篇。",
    "techniqueFocus": [
      "快速琶音装饰与重音落点精准度",
      "弗拉门戈式扫拨和弦爆发力",
      "海浪起伏般的渐强渐弱控制"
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
    "detailedIntro": "《卡莱塔的涛声》副题“马拉盖尼亚”，是阿尔贝尼斯《旅行记忆》套曲中最常被搬上吉他舞台的瑰宝。全曲在 e 小调波澜起伏的低音主题与闪烁的装饰音群之间穿梭，中段以悠扬叹息模拟海岸渔歌，尾声则在远去的浪声余韵中悄然消散，充满灵动的光影变化。",
    "practiceTips": [
      "主题里的十六分音符装饰回旋须干净轻巧，让旋律重音落稳在正拍上。",
      "面对突然切入的强力柱式和弦，注意提前调整左手大横按角度以避免杂音或打品。",
      "尾声渐弱段落可逐渐将右手移向指板上方轻抚琴弦，生动再现海潮退去后的静谧。"
    ]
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
    "description": "阿尔贝尼斯最为家喻户晓的优雅西班牙探戈，柔韧附点切分与温暖双音令人过耳难忘。",
    "techniqueFocus": [
      "哈巴涅拉/探戈经典附点切分节奏",
      "流畅的六度与三度双音连奏",
      "微弱力度变化与慵懒弹性速度"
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
    "detailedIntro": "收录于套曲《西班牙》Op. 165 的第二首《探戈》作于 1890 年，以优雅慵懒的 D 大调摇曳旋律享誉世界。与炽热的阿根廷现代探戈不同，阿尔贝尼斯笔下流露出浓浓的十九世纪沙龙温婉与海港暮色，双音和弦如丝绸般顺滑缠绕，极富音乐魅力。本标准定弦版已将原曲少数超低音 D2 折合为 D3。",
    "practiceTips": [
      "精准掌握“前附点八分—十六分—两八分”的探戈律动，保持微弱的弹性而不失拍点稳定。",
      "高音双音与装饰倚音务必以指尖轻柔衔接，右手避免过重拨弦破坏优雅微醺感。",
      "在长乐句尾端适当放慢并压低音量，用余音承接下一乐句的温柔起拍。"
    ]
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
    "description": "巴洛克吉他复调入门的里程碑乐章，独立歌唱的上下声部交织出明快而富有张力的对位之美。",
    "techniqueFocus": [
      "两声部独立对位与声部线条分明",
      "2/2 拍布列舞曲轻快二拍子律动",
      "左手保留指技巧避免声部断裂"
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
    "detailedIntro": "出自巴赫 e 小调第一琉特琴组曲 BWV 996 的《布列舞曲》几乎是每位吉他学习者的巴洛克启蒙必弹曲目。全曲采用标准的 2/2 拍二段体结构，低音与高音两条独立旋律线条彼此追逐呼应、张弛有度，既训练左右手声部平衡与独立性，又洋溢着爽朗迷人的巴洛克舞曲活力。",
    "practiceTips": [
      "将高音与低音声部彻底分开单独练熟，再合奏时用耳朵同时追踪两条线各自的起伏与句尾休止。",
      "以二拍子而非四拍子推进，轻快处理弱起四分音符，使整首舞曲富有前进弹性。",
      "注意长音转换前的左手手指保留，防止低音过早切断而破坏对位连贯感。"
    ]
  },
  {
    "id": "gcl-bach-bwv999-prelude",
    "slug": "bach-prelude-bwv999-guitar",
    "instrument": "guitar",
    "titleZh": "d 小调前奏曲，BWV 999（原 c 小调）",
    "titleEn": "Prelude in D Minor, BWV 999 (orig. C Minor)",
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
    "description": "巴赫笔下极具流动感的分解和弦前奏曲，在固定低音脉冲与高音持续织体中层层推进和声悬念。",
    "techniqueFocus": [
      "右手 p-i-m-a 均匀持续分解和弦",
      "低音半音阶走向与内声部和声张力",
      "宽大把位扩展与连贯无间断换和弦"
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
    "detailedIntro": "巴赫《c 小调前奏曲》BWV 999 在现代古典吉他上通常移调至色彩最饱满的 d 小调演奏。整曲由紧凑循环的分解和弦节奏型构成，和声在不断上行下行的半音转折中积聚张力，最终停驻于期待解决的属和弦之上，仿佛一首永不停息的管风琴冥想前奏。",
    "practiceTips": [
      "牢记右手稳定一致的分解指法循环，利用轻微的强拍低音支点梳理每小节的和声转换。",
      "重点攻克中后段跨品格扩张指型，提前将拇指下移至琴颈中线以扩大左手伸展自由度。",
      "运用渐强渐弱塑造长距离和声走向，避免全曲沦为平淡无奇的分解练习曲。"
    ]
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
    "description": "由庄严即兴的“通道乐段”（Passagio）与疾风骤雨般的急板赋格段组成的宏伟组曲开篇。",
    "techniqueFocus": [
      "法国序曲式自由华彩与精确拍点对比",
      "快速音阶与分解跑句的清晰度",
      "三声部模仿对位进入层次"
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
    "detailedIntro": "BWV 996 的开篇前奏曲结构雄浑壮丽：前半段“Passagio”犹如即兴宣叙调，在庄重的和弦与绚丽快速的琶音跑句间自由舒展；后半段骤然切入急促精密的“Presto”模仿赋格织体，声部此起彼伏、丝丝入扣，充分展现出巴赫将键盘复调转化为拨弦乐器的卓越智慧。",
    "practiceTips": [
      "前半段即兴音群不要死板套拍，应清楚呈现“和声支点—快速奔跑—稳定落点”的修辞逻辑。",
      "进入 Presto 段后立即锁定紧凑稳健的脉冲，将右手 i、m 交替拨弦磨练得锋利均匀。",
      "每当主题在新声部重新进入时适当突出该声部起音，让听众清晰辨识复调结构。"
    ]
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
    "description": "宽广端庄的德国宫廷舞曲，绵密流水般的十六分音符织就优雅深沉的巴洛克长线条。",
    "techniqueFocus": [
      "沉稳的十六分音符流动与弱起呼吸",
      "隐蔽内声部线条的识别与突出",
      "高密度把位转换中的延音保持"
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
    "detailedIntro": "紧随前奏曲之后的《阿勒曼德》宛如一段凝神静气的哲学对话。巴赫以均衡舒缓的 4/4 拍承载绵延不断的十六分音符曲线，表面上是优美的单音与双音穿行，内里却暗藏着多声部和声转折与严谨的模进逻辑，考验演奏者长距离乐句呼吸与音色纯净度。",
    "practiceTips": [
      "把十六分音符中的低音柱点与高音转折音标注出来，练习时用轻重层次凸显隐含的双声部。",
      "弱起起句切勿急促抢拍，保持从容典雅的德国宫廷舞曲步伐。",
      "合理安排左手圆滑音与换把位置，减少不必要的高把位跳跃噪响。"
    ]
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
    "description": "活力奔放的 3/4 拍奔跑舞曲，充满跨拍切分与敏捷的声部对话。",
    "techniqueFocus": [
      "敏捷灵巧的 3/4 拍奔跑感",
      "二声部错位切分与复节奏稳定",
      "清晰干净的高低音交替拨奏"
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
    "detailedIntro": "BWV 996 的《库朗特》以疾走般的活力打破阿勒曼德的沉思氛围。乐曲融合了法国库朗特特有的微妙节拍摇曳与意大利科伦塔的明亮流动感，高低声部频繁交错抢拍，带来令人振奋的巴洛克动能与舞步趣味。",
    "practiceTips": [
      "特别留意每段终止式前的半拍置换（Hemiola），将原本三拍子临时感受为宽阔的两拍子推动。",
      "右手低音与高音交错繁忙时保持指尖贴弦预备，避免多余空摆耗费速度。",
      "逐段慢练并明确分句断点，确保快速度下每个乐句依然吐字清晰。"
    ]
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
    "description": "整套组曲最具精神重量的慢乐章，庄严的 3/2 拍重音在第二拍上孕育出深沉宗教张力。",
    "techniqueFocus": [
      "第二拍延留与重音抒情倾斜",
      "丰满四音与三音和弦的声部平衡",
      "克制典雅的巴洛克装饰音处理"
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
    "detailedIntro": "作为 BWV 996 的灵魂核心，这首 3/2 拍《萨拉班德》以厚重哀婉的和声语汇与细腻的经过装饰打动人心。第二拍常见的延音与和弦扩张赋予音乐独特的崇高与哀伤，对吉他演奏者控制柱式和弦齐整度、高音歌唱连线以及低音持续余震提出极高审美要求。",
    "practiceTips": [
      "遵循萨拉班德特性，将每小节第二拍温柔推起并延长共鸣，避免把三拍子弹得扁平。",
      "面对厚重和弦转换时尝试极细微的自然滚奏以模拟琉特琴古朴丰润的质感。",
      "在重复乐段克制加入少量巴洛克颤音或前倚音，令慢乐章焕发即兴生命力。"
    ]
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
    "description": "赋格风味的辉煌终章，活泼跳跃的附点复合拍子在两声部严密模仿中掀起收尾高潮。",
    "techniqueFocus": [
      "严密的赋格主题倒影模仿",
      "紧凑有力的跳跃节奏与颗粒感",
      "高速换弦中声部线条独立"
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
    "detailedIntro": "巴赫以一首充满智力与生命力的《吉格》为 BWV 996 画上辉煌句点。上半段由上行活泼主题引出严密模仿，下半段则将主题倒影展开，构思精巧而气势饱满。在吉他上演奏需要兼具迅疾的右手交替速度与敏锐的多声部平衡感。",
    "practiceTips": [
      "先将两段主题与倒影主题分别唱熟，在乐曲进行中用略微鲜明的音色标记每次主题再现。",
      "切分音符与三连音交界处保持干净利落，切忌含混滑过。",
      "练习右手跨弦拨奏时稳住手掌重心，以指根驱动发力保证高速稳定。"
    ]
  },
  {
    "id": "gcl-bach-bwv995-prelude",
    "slug": "bach-lute-suite-bwv995-prelude-guitar",
    "instrument": "guitar",
    "titleZh": "a 小调琉特琴组曲 BWV 995：前奏曲（原 g 小调）",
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
    "description": "改编自第五无伴奏大提琴组曲，以庄严法国序曲开篇并转入气势如虹的三拍子快板赋格。",
    "techniqueFocus": [
      "法国序曲附点双附点庄严气势",
      "快速三拍子赋格的声部层次与耐力",
      "宽广和声低音支撑"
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
    "detailedIntro": "巴赫亲笔改写自《第五无伴奏大提琴组曲》BWV 1011 的《g 小调琉特琴组曲》BWV 995 在吉他上常以 a 小调奏响。开篇《前奏曲》气魄恢弘：缓慢的法国序曲充满附点张力与厚重和弦，随后转入长达百余小节的极快板赋格段（Très vite），堪称巴洛克吉他最具史诗格局的独奏篇章之一。",
    "practiceTips": [
      "法国序曲慢段保持果断锐利的附点节奏，让短音轻捷地撞向下一拍厚重主音。",
      "进入快板段后合理分配右手 i、m 与 p 交替，切忌因篇幅宏大而在中段肌肉僵硬。",
      "用清晰的低音休止与句尾落点把长篇赋格拆分为数个清晰乐段推进。"
    ]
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
    "description": "线条洗练而充满韧性的巴洛克加沃特舞曲，在低音大跳与歌唱上声部间展现醇厚质感。",
    "techniqueFocus": [
      "跨弦八度与大跳的精准控制",
      "清晰的二拍子加沃特舞步弹性",
      "双音与空弦自然共鸣衔接"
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
    "detailedIntro": "BWV 995 的《加沃特舞曲 I》保留了大提琴原作苍劲挺拔的骨架，同时加入巴赫亲手润色的饱满低音与和声织体。乐曲气质端庄沉着，既有巴洛克宫廷舞步的从容律动，也不乏低音弦上令人回味的宽广抒情跳跃。",
    "practiceTips": [
      "弱起半小节带出稳定从容的拍感，避免开篇第一拍过重或过快。",
      "跨弦低音与高音大跳处保持右手手掌放松不漂移，保证每个音色饱满统一。",
      "在乐段反复处可稍稍调整触弦靠桥/靠指板位置，增添古朴音色对话感。"
    ]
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
    "description": "几乎剥离一切冗余装饰的纯粹单线条冥想，以稀疏却极具震撼力的音程叩击心灵深处。",
    "techniqueFocus": [
      "极简线条下的音色塑形与共鸣维持",
      "克制细腻的揉弦与句间留白",
      "纯正音准与自然衰减控制"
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
    "detailedIntro": "BWV 995 的《萨拉班德》是音乐史上最深邃内省的慢乐章之一。它摒弃了繁密和弦，仅以寥寥数音与沉默呼吸构筑出辽阔如圣堂般的音响空间，每一次半音倾斜与空弦共鸣都仿佛叩问灵魂，是检验吉他演奏者音乐境界与控音修为的终极试金石。",
    "practiceTips": [
      "珍惜每一个长音后的休止呼吸，切勿急躁切入下一小节，让吉他木质余韵充分散开。",
      "用极为圆润宽厚的指尖肉音拨出单旋律线条，避免尖锐指甲刮擦破坏静谧氛围。",
      "仔细规划整首乐章中唯一的力度高峰位置，让其余乐句克制内敛、娓娓道来。"
    ]
  },
  {
    "id": "gcl-bach-bwv997-prelude",
    "slug": "bach-lute-suite-bwv997-prelude-guitar",
    "instrument": "guitar",
    "titleZh": "a 小调琉特琴帕蒂塔 BWV 997：前奏曲（原 c 小调）",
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
    "description": "兼具意大利咏叹调与精致琉特琴装饰的开篇乐章，优雅低音步进托起绵延不断的旋律叹息。",
    "techniqueFocus": [
      "流畅的跨弦三声部声部平衡",
      "附点与经过装饰音轻盈衔接",
      "小调半音下行低音线条控制"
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
    "detailedIntro": "巴赫晚期琉特琴巨作 BWV 997 的《前奏曲》以从容哀婉的歌唱线条闻名。本版来自 Mutopia Project 公开乐谱，清晰记录了低音持续步进之上繁复交织的高声部抒情曲线，既充满巴洛克修辞张力，又兼具室内乐般的精致透明质感。",
    "practiceTips": [
      "重点聆听低音半音阶步进骨架，让上声部装饰线条自然漂浮于稳固和声地基之上。",
      "高把位换把时预先松开无关指力，减少杂音并维持优美延音。",
      "在长呼吸乐句中细致安排微幅强弱起伏，展现巴洛克咏叹调般的叙事温度。"
    ]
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
    "description": "巴洛克吉他最具挑战性的大型三声部赋格之一，结构严谨磅礴，充满戏剧性的密度积聚。",
    "techniqueFocus": [
      "多声部赋格主题清晰凸显",
      "密集三、四音和弦与快速对位衔接",
      "长时间专注下的体力与指法规划"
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
    "detailedIntro": "BWV 997 的《赋格》以宏大的 6/8 拍达卡波（Da Capo）规模著称，全曲包含近五百处多音同时发声的和声织体。在吉他上维持高、中、低三声部的独立清晰度并跨越漫长展开部，需要深厚的对位分析能力与极为严谨的左手保留指规划。",
    "practiceTips": [
      "先标出全曲每一次主题进入的位置与所属声部，练习时刻意突出该声部以训练多声部听觉。",
      "切分紧凑的三声部段建议按两小节为一个模块慢练，确保每指发声长度符合时值要求。",
      "注意保持右手手腕放松灵活，避免在大篇幅密集和弦中提前力竭。"
    ]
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
    "description": "宛如《马太受难曲》终曲回声的崇高悲歌，宽厚沉思的和弦与哀婉叹息声部令人动容。",
    "techniqueFocus": [
      "庄重缓慢的和弦平衡与叹息断句",
      "低音与高音大跨度声部呼应",
      "克制的呼吸停顿与温暖揉弦"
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
    "detailedIntro": "许多音乐学者将 BWV 997 的《萨拉班德》与巴赫《马太受难曲》宏大的末乐章相提并论。缓慢庄严的拍点上层层叠起充满悲悯张力的减七和弦与半音下行叹息，在吉他木质共鸣箱上散发出极为纯净而穿透人心的精神光芒。",
    "practiceTips": [
      "刻意放大第二拍的歌唱延留，让每组两音“叹息动机”呈现出重—轻自然衰减。",
      "在复杂减七和弦上仔细检查每根琴弦是否充分发声，避免某个关键内声部半音被意外按哑。",
      "保持极度沉稳的节奏骨架，用音色明暗而非频繁乱速表达悲悯深度。"
    ]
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
    "description": "充满跳跃律动与晶莹对位色彩的终乐章，敏捷的低音与高音追逐如火花四溅。",
    "techniqueFocus": [
      "迅疾分解音型与声部对答清晰度",
      "均匀流畅的复合拍子律动",
      "左手跨把位精准衔接"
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
    "detailedIntro": "BWV 997 的《吉格》以轻巧疾速的旋律线打破萨拉班德的沉痛凝重，上下声部在宽广音域间展开充满机智的追逐游戏，展现出巴赫晚年罕见的轻灵活力与严谨秩序的完美融合。",
    "practiceTips": [
      "先以平稳慢速确保每组跨弦分解和音阶跑句的节奏颗粒均匀无磕绊。",
      "突出乐句首音与转调支点，让快速的吉格线理清晰而不显得琐碎。",
      "控制好右手指甲角度与触弦深度，保持明亮轻快且不刺耳的音色。"
    ]
  },
  {
    "id": "gcl-bach-bwv998-prelude",
    "slug": "bach-bwv998-prelude-guitar",
    "instrument": "guitar",
    "titleZh": "降 E 大调前奏曲，BWV 998（吉他 D 大调）",
    "titleEn": "Prelude in D Major, BWV 998 (orig. E-flat)",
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
    "description": "巴赫最为阳光宁静的琉特琴杰作之一，如溪水般轻盈的 12/8 拍分解和弦流淌着金色光芒。",
    "techniqueFocus": [
      "12/8 拍宽广舒缓的摇摆律动",
      "清晰稳定的内声部持续低音",
      "D 大调明亮空弦泛音结合"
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
    "detailedIntro": "完成于 1740 年代前后的《前奏曲、赋格与快板》BWV 998 堪称巴赫献给琉特琴的温暖礼赞。在吉他上移至明澈丰满的 D 大调后，开篇 12/8 拍前奏曲宛若阳光穿透林间溪流，平稳温柔的和声涟漪贯穿始终。本标准定弦版已将原曲少数超低音 D2 折合为 D3。",
    "practiceTips": [
      "把握每小节四大拍的自然起伏，切勿逐个八分音符硬砸，令旋律像呼吸般舒展流动。",
      "多利用吉他 D、G、A 等自然空弦保持丰富共鸣，同时注意及时消去冲突泛音。",
      "注：原曲降 D 调弦的超低音 D2 已折合至 D3，演奏中以温暖稳健的拇指触弦烘托和声根基。"
    ]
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
    "description": "采用宏伟三部体裁写就的温柔赋格，圣咏般的主题在三声部严密织体中散发出恒久光辉。",
    "techniqueFocus": [
      "达卡波三部曲式宏大结构把握",
      "三声部纯净延音与连贯声部交接",
      "中段柔和转调处的指法规划"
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
    "detailedIntro": "BWV 998 的《赋格》以其温润高雅的歌唱主题闻名，整曲规模堪比大型键盘赋格，超过四百四十处多音和弦考验演奏者精准掌控每一声部的起止呼吸。从光明平稳的 D 大调主题呈示，到充满戏剧转折的 b 小调中段，再平稳归回辉煌再现，处处闪烁着巴赫晚年的从容智慧。",
    "practiceTips": [
      "将三声部各自单独弹唱数遍，确保在密集和弦段落中每个声部的进出清晰可辨。",
      "中段 b 小调与升 f 小调转折需放缓指法切换脚步，确保和声色彩过渡顺滑自然。",
      "适度控制速度并保持稳定节奏，切忌为了赶拍而压缩主题呼吸。"
    ]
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
    "description": "轻盈疾驰的巴洛克炫技终章，连绵十六分音符在上下声部呼应中洋溢着纯净喜悦。",
    "techniqueFocus": [
      "高速连续音阶与分解交替清晰度",
      "3/8 拍敏捷的轻重律动控制",
      "左手精准连贯的跨把位滑行"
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
    "detailedIntro": "作为 BWV 998 的耀眼收尾，《快板》仿佛一首欢快疾走的无词歌，上下声部在明朗的 D 大调上以丝丝入扣的节奏展开对答，将整套组曲带入灿烂通透的巅峰境界。",
    "practiceTips": [
      "将快速十六分音符分解为简洁的左手把位块，避免无谓的反复换把。",
      "右手注意保持指尖贴弦发力，确保极快速度下高音与低音依然明亮等距。",
      "突出低音拍点上的关键和声跳进，赋予高速乐章清晰的建筑层次。"
    ]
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
    "description": "源自巴赫第一无伴奏小提琴奏鸣曲的辉煌赋格杰作，经琉特琴扩充低音后更显雄浑宏伟。",
    "techniqueFocus": [
      "严密四声部复调层次控制",
      "连续大横按与厚重分解和弦衔接",
      "长达五分钟的高密度耐力规划"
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
    "detailedIntro": "改编自著名 g 小调无伴奏小提琴奏鸣曲 BWV 1001 的《赋格》BWV 1000 取自公开 CC0 乐谱库 PDMX，保留了丰富饱满的低音织体。经典的同音重复主题层层叠入，历经紧缩对位、和弦狂飙与低音宣叙，是古典吉他曲库中最具挑战性的巅峰复调作品之一。",
    "practiceTips": [
      "将反复敲击的主题音型处理出清晰的方向感与微弱渐强，切忌弹得僵硬机械。",
      "面对高密度四音柱式和弦，提前放松肩部与左手虎口，通过精准指尖角度维持声音通透。",
      "将全曲划分为主题呈示、发展插部与结尾高潮三部分分段巩固，避免疲劳走音。"
    ]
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
    "description": "光芒万丈的 E 大调无间断炫技前奏曲，清脆空弦与跳动音型交织出凯旋般的喜悦。",
    "techniqueFocus": [
      "E 大调空弦与按弦无缝衔接",
      "快速连续拨奏的匀称与弹性",
      "跨弦大跳跃精准落点"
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
    "detailedIntro": "改编自著名的《E 大调第三无伴奏小提琴帕蒂塔》的 BWV 1006a 前奏曲是吉他舞台上最令人振奋的巴洛克开场曲之一。本版源自 Mutopia Project 吉他专用记谱（已校准至吉他真实发声音域），充分运用明亮高音 E 弦空弦回声，在疾速跳跃的巴洛克巴里奥拉（Bariolage）织体中释放出辉煌灿烂的阳光气质。",
    "practiceTips": [
      "充分利用高音 E 与 B 空弦的清亮共鸣，同时注意右手不要过度发力导致空弦刺耳。",
      "Bariolage 跨弦交替段先以慢速固定右手 p-i-m 组合，使每个音符强弱颗粒完全均匀。",
      "关注每段模进结束处的和声解决点，用极轻的呼吸微顿凸显宏观结构。"
    ]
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
    "description": "欢欣典雅的回旋加沃特舞曲，每次重返明亮的 E 大调主题都焕发着节庆般的生机。",
    "techniqueFocus": [
      "回旋曲主题每次回归的色彩变化",
      "明朗利落的加沃特切分与连奏",
      "高音弦与丰富低音织体协调"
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
    "detailedIntro": "BWV 1006a 最广为人知的舞曲乐章当属这首《回旋加沃特》。乐曲在愉悦亲切的 E 大调回旋主题与四个性格鲜明的插部之间自如穿梭，巴赫为琉特琴版增添的温暖低音对位使本就光彩夺目的旋律更具丰厚质感。本版采用 Mutopia Project 吉他谱并校准至实音八度。",
    "practiceTips": [
      "为每次回归的回旋主题设计微妙的力度或触弦位置差异，令整首乐曲充满灵动层次。",
      "保持清脆而富于弹性的二拍子步伐，注意弱起半小节不要抢拍。",
      "大横按与双音三度转换提前预备共同指，保持欢快舞步毫不间断。"
    ]
  },
  {
    "id": "gcl-bach-bwv1004-chaconne",
    "slug": "bach-chaconne-bwv1004-guitar",
    "instrument": "guitar",
    "titleZh": "d 小调恰空，BWV 1004",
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
    "description": "西方独奏器乐史上的珠穆朗玛峰，六十余次宏伟变奏囊括了悲悯、抗争、光明与超越。",
    "techniqueFocus": [
      "四音低音通奏主题的贯穿与隐现",
      "密集柱式和弦与疾速琶音的耐力平衡",
      "三段宏大结构（d 小调—D 大调—d 小调）统筹"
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
    "detailedIntro": "自塞戈维亚将其搬上古典吉他舞台以来，巴赫《d 小调恰空》BWV 1004 便被公认为吉他独奏的至高试炼。全曲围绕四小节庄严低音骨架衍生出六十余组叹为观止的变奏：从深沉的 d 小调哀悼，到 D 大调仿若天门洞开的圣洁颂歌，再回归沧桑静谧的终曲，纵贯十一分钟气吞山河。本标准定弦版已将原曲少数超低音 D2 折合为 D3。",
    "practiceTips": [
      "切忌沉溺于局部炫技，始终将每四小节一次的低音下降和声支柱贯穿在胸中。",
      "中段 D 大调转为纯洁明净的音色，适当放松右手触弦，为后段 d 小调悲壮回归留出巨大情绪余量。",
      "长达十一分钟的巨构务必分段规划体力，在高密度分解变奏中时刻保持肩臂放松与指腹灵活。"
    ]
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
    "description": "巴里奥斯最令人震撼的音乐会炫技代表作，疾速分解和弦宛如管风琴声浪在大教堂穹顶间回荡。",
    "techniqueFocus": [
      "6/8 拍高速分解琶音的右手耐力与均匀度",
      "连续把位平移与大横按和弦流畅度",
      "强拍低音旋律线清晰凸显"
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
    "detailedIntro": "作于 1921 年的《大教堂》灵感源自巴里奥斯走进乌拉圭蒙得维的亚大教堂时听到的巴赫管风琴声与随后步出街头的喧嚣人声。终乐章《庄严的快板》是全曲最具震撼力的部分：绵延不绝的十六分音符琶音在全指板疾速穿梭，宏伟的 b 小调和声浪潮层层涌向穹顶，成就了二十世纪吉他艺术最具史诗气质的独奏杰作之一。",
    "practiceTips": [
      "先以中慢速练稳整曲右手分解模式与重音分布，确保拇指低音旋律线在高密度琶音中清晰可闻。",
      "面对高把位大跨度换把，利用空弦过渡时刻迅速松指移动，避免在高速下拖泥带水。",
      "把长篇乐章按和声段落合理分配渐强渐弱，避免从头到尾维持同一力度导致听觉疲劳。"
    ]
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
    "description": "巴里奥斯晚年补写的深情开篇，宽广柔美的分解和弦诉说着无尽乡愁与虔诚冥想。",
    "techniqueFocus": [
      "宽广指型延音与声部柔美过渡",
      "高音旋律突出与分解和声退让",
      "缓慢抒情拍感中的呼吸弹性"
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
    "detailedIntro": "巴里奥斯在 1938 年为《大教堂》补写了这首题为“乡愁”（Saudade）的前奏曲。它以温暖醇厚的 b 小调分解和弦徐徐铺展开教堂寂静晨曦，高音旋律如远方钟声般缓缓升起又温柔坠落，既有拉美民歌般的深情眷恋，也蕴藏着如巴赫般纯净庄严的精神秩序。",
    "practiceTips": [
      "保持手指圆润立起，让低音根音与中间内声部和声充分延续重叠，营造出温暖混响。",
      "遇到高把位舒展和弦时预先微移左手肘部向外侧展开，切忌僵硬死拉手腕。",
      "控制好句尾的微妙渐慢与力度减弱，自然衔接到第二乐章《宗教行板》的静谧祈祷。"
    ]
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
    "description": "凝重而圣洁的 b 小调柱式和弦圣咏，以管风琴般的饱满织体再现大教堂深处祈祷声。",
    "techniqueFocus": [
      "厚重多声部柱式和弦齐奏与滚奏",
      "声部之间的平衡与清晰连奏",
      "缓慢庄重的呼吸节奏控制"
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
    "detailedIntro": "作为《大教堂》最初的第一乐章，《宗教行板》犹如一座以和弦雕琢而成的音响圣堂。巴里奥斯运用浓郁的浪漫派半音进行与密集的低中音区四至六音和弦，再现教堂内庄严厚重的管风琴吟唱，随后悄无声息地悬停在令人屏息的属和弦上，引爆终乐章的澎湃风暴。",
    "practiceTips": [
      "演奏密集和弦时精确控制高音旋律指力量略大于低音，确保主旋律在厚重音响中澄澈挺立。",
      "对连续大横按和弦做好精确的换指规划，在每个呼吸处瞬间松开左手以恢复耐力。",
      "尾声渐弱处尽量拉长余音停顿，制造与终乐章《庄严的快板》之间戏剧性的静动对比。"
    ]
  },
  {
    "id": "gcl-barrios-ultimo-tremolo",
    "slug": "barrios-el-ultimo-tremolo-guitar",
    "instrument": "guitar",
    "titleZh": "最后的轮指（看在主爱的份上给点施舍吧）",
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
    "description": "巴里奥斯临终前的绝唱，如泣如诉的轮指在高音弦倾泻，凝结了一位吉他巨匠的毕生深情。",
    "techniqueFocus": [
      "p-a-m-i 轮指的极端柔和与绵密",
      "低音持续和声变化中的旋律连贯",
      "悲悯克制的长距离强弱层次"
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
    "detailedIntro": "写于 1944 年逝世前的《最后的轮指》（又名《看在主爱的份上给点施舍吧》）源于巴里奥斯听到老妇人敲门祈求时的深深触动。整首作品在 G 大调/e 小调交错的温暖哀愁中展开，高音轮指仿佛颤抖的祈求与无声的泪光，低音伴奏沉稳而充满怜悯，被誉为仅次于《阿尔罕布拉宫》的世界第二大吉他轮指经典。",
    "practiceTips": [
      "切忌追求冰冷的机械速度，优先确保轮指轻柔圆润、四音颗粒均匀连成丝绸般的长气息。",
      "重点练出低音拇指柔和厚重的敲门般动机，使高音震音与低音呼唤形成动人对话。",
      "在高潮段落稳健推进力度后再悄然褪回极轻（pp），以克制的余音收尾。"
    ]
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
    "description": "巴里奥斯献给弟子的梦幻船歌，优雅的 6/8 拍波浪与温暖 D 大调和声散发着浓郁拉美浪漫气息。",
    "techniqueFocus": [
      "6/8 拍船歌温柔摇曳的拍感",
      "高把位双音与抒情揉弦连奏",
      "自然流畅的渐慢与弹性呼吸"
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
    "detailedIntro": "创作于 1938 年哥斯达黎加海滨的《朱莉娅·弗洛里达》以清新迷人的 D 大调写就，是巴里奥斯最温柔优美的小品之一。全曲伴着摇曳的船歌律动铺陈出甜美悠扬的歌唱旋律，和声充满印象派般的七、九和弦微光，令人如置身于椰影月色下的静谧港湾。本标准定弦版已将原曲超低音 D2 统一折合为 D3。",
    "practiceTips": [
      "严格感受每小节两拍的船歌微荡，保持低音与内声部轻柔连贯而不沉重。",
      "高把位滑音与揉弦保持克制精致，让浪漫派七、九和弦的自然色彩柔和泛开。",
      "本标准调弦版已将原谱 D2 低音折合至 D3，演奏中注意用柔和指腹支撑根音共鸣。"
    ]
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
    "description": "将古典吉他高把位轮指推向极致的幻想巨作，清亮音符直抵十九至二十品边缘。",
    "techniqueFocus": [
      "超高把位（15–19 品）轮指精准按弦",
      "开篇柔和琶音引子与主题衔接",
      "宽大跨度把位转移与右手音量平衡"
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
    "detailedIntro": "作于 1918 年的《森林之梦》堪称吉他史上难度最高的轮指炫技诗篇。全曲以宁静梦幻的森林晨雾琶音引入，随即在连绵不绝的轮指波浪中一路攀升至指板尽头，清越晶莹的高音旋律宛如穿越林梢的鸟鸣与流光，对演奏者的左手超高把位把控与右手持久耐力均是一场华丽考验。",
    "practiceTips": [
      "高把位按弦时须将大拇指适度绕至琴颈侧边缘支撑，并保持指尖垂直以免碰哑相邻震音弦。",
      "在高音轮指奔向极限品格时适度收紧右手靠近琴桥，确保高把位发音依旧晶莹穿透。",
      "将引子、主轮指段落与尾声分别稳固，避免过早耗尽左手耐力。"
    ]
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
    "description": "洋溢着浓厚拉美乡愁与肖邦诗意的 d 小调音乐会圆舞曲，优雅旋转中暗藏激昂张力。",
    "techniqueFocus": [
      "富有弹性与旋舞感的 3/4 拍",
      "高音弦歌唱滑音与快速分解跑句",
      "小调与大调对比段落的速度微调"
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
    "detailedIntro": "与更为著名的第四首并列为巴里奥斯双壁的《圆舞曲》Op. 8 No. 3 写于 1923 年，洋溢着南美浪漫沙龙的深情与忧郁。d 小调主体旋律如夜幕下轻盈盘旋的舞影，中段插入流畅明亮的抒情华彩，充分展现巴里奥斯将古典圆舞曲融入拉丁美洲呼吸韵律的独特天赋。",
    "practiceTips": [
      "避免生硬地机械数一二三拍，赋予圆舞曲微微向第二拍滑动的南美弹性。",
      "面对跨把位快速琶音跑句，先慢练确认右手换弦衔接顺滑不卡顿。",
      "区分好小调主题的含蓄幽深与大调副部的舒展热情，打造立体叙事层次。"
    ]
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
    "description": "巴里奥斯最受追捧的辉煌 G 大调音乐会圆舞曲，飞瀑般的装饰跑句令人目不暇接。",
    "techniqueFocus": [
      "飞跃式高把位滑音与快速三拍子掌控",
      "轻盈跳跃的圆舞曲低音伴奏",
      "高密度分解与和弦重音切换"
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
    "detailedIntro": "完成于 1923 年的《圆舞曲》Op. 8 No. 4 堪称二十世纪古典吉他最具观众缘的圆舞曲杰作。明亮耀眼的 G 大调主题如同欢笑般在指板上翻飞跳跃，穿插着细腻如丝的抒情小调中段与充满炫技火花的尾声。本标准定弦版已将原曲超低音 D2 统一折合至 D3。",
    "practiceTips": [
      "低音第一拍轻快弹性地弹起，第二、三拍伴奏尽量轻盈简短，避免压慢全曲速度。",
      "练习高把位连续跳跃滑音时保持肩臂自然配合，目视目标品格精准落位。",
      "在快速上行音阶华彩前略作气口停顿，增强音乐会舞台的呼吸与光彩。"
    ]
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
    "description": "融合巴西民间切分律动与巴洛克复调技巧的传世名篇，浓郁眷恋令人回味无穷。",
    "techniqueFocus": [
      "巴西肖罗特有的弹性切分律动",
      "复杂半音和声与大跨度把位控制",
      "低音与高音之间的紧密对位呼应"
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
    "detailedIntro": "写于 1930 年代的《乡愁肖罗舞曲》是巴里奥斯向巴西城市民间音乐“肖罗”（Chôro）致敬的巅峰之作。乐曲在 e 小调醇厚的切分脉冲中展开层层叠加的半音旋律与精美对位，哀而不伤的“Saudade”（乡愁）情绪在指尖流转，既考验演奏者的节奏摇摆感，又展现出极高的作曲巧思。",
    "practiceTips": [
      "肖罗律动切忌弹得生硬方正，着重体会十六分切分与低音游走之间那种慵懒韧性。",
      "拆解复杂多音和弦时留意指型之间的保留共同音，可显著降低左手换把负担。",
      "在转向大调明亮插部时柔和打开音色，突出苦甜交织的巴西风味。"
    ]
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
    "description": "巴里奥斯兼具巴洛克典雅舞韵与拉美浪漫情怀的精致小品，多音和弦丰润饱满。",
    "techniqueFocus": [
      "典雅的加沃特弱起切分弹性",
      "三百余处双音与多音和弦平滑转换",
      "大小调对比下的细腻音色变化"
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
    "detailedIntro": "《牧歌—加沃特》创作于 1918 年，体现了巴里奥斯对古典舞曲结构的深刻热爱与南美抒情语汇的自然融合。乐曲保留超过三百处双音与饱满多音和弦，在优雅端庄的二拍子框架下穿插灵动的装饰滑音与醇厚低音线条，既适合作为音乐会中段调剂，也是打磨和弦平衡的绝佳曲目。",
    "practiceTips": [
      "起句弱拍要轻盈提起，落向强拍和弦时保持手腕弹性避免生硬砸弦。",
      "逐一核对密集和弦转换中的低音延续，确保复调织体平滑衔接。",
      "中段转为大调后适度靠向音孔拨弦，营造更加温厚歌唱的牧歌气质。"
    ]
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
    "description": "古典吉他史上最具交响气质的大型奏鸣曲开篇，结构宏阔、主题鲜明，尽显“吉他贝多芬”风范。",
    "techniqueFocus": [
      "古典奏鸣曲呈示—展开—再现结构掌控",
      "清晰明亮的双音三度与分解和声",
      "严谨稳定的古典主义节奏骨力"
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
    "detailedIntro": "费尔南多·索尔被誉为“吉他上的贝多芬”，其《C 大调大奏鸣曲》Op. 22 奠定了古典吉他大型纯器乐体裁的巅峰标杆。开篇《快板》以明朗昂扬的第一主题与优雅抒情的第二主题形成鲜明奏鸣曲戏剧对比，展开部和声转折跌宕起伏，对吉他演奏者的交响层次塑造能力提出全面考验。",
    "practiceTips": [
      "用不同音色鲜明区分第一主题的雄健有力（略靠琴桥）与第二主题的柔和如歌（略靠指板）。",
      "展开部转调频繁，建议按和声区块分段练习以确保指法严谨有序。",
      "切忌过度使用浪漫派自由拖拍，保持古典主义端庄明快的脉冲推进。"
    ]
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
    "description": "沉静典雅的 c 小调慢乐章，以海顿与莫扎特般的歌剧咏叹气度诉说深邃忧伤。",
    "techniqueFocus": [
      "慢速度下的纯净连奏与长呼吸规划",
      "声乐化倚音与装饰音精致处理",
      "低音持续伴奏与高音旋律层次分离"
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
    "detailedIntro": "Op. 22 的第二乐章《柔板》转入沉郁高贵的 c 小调，宛若一首无词的古典歌剧哀歌。高音旋律在克制而富有张力的分解和弦之上娓娓道来，处处体现出索尔深厚的声乐与管弦乐修养，对吉他演奏者在慢速中维持音色连贯与情绪张力提出高水准要求。",
    "practiceTips": [
      "将每处倚音与装饰音处理得像歌唱家换气般自然连贯，避免仓促生硬。",
      "尽量保持内声部十六分音符轻柔退后，确保主旋律长音的歌唱余韵不被打断。",
      "注意控制慢速度下的拍点稳定，用精细强弱梯度表达内在悲悯。"
    ]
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
    "description": "机智诙谐的古典小步舞曲，明亮的 C 大调舞步与优雅的 Trio 乐段相得益彰。",
    "techniqueFocus": [
      "优雅从容的 3/4 拍古典小步舞步",
      "清晰干脆的三连音与和弦衔接",
      "Trio 乐段的柔和连奏对比"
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
    "detailedIntro": "《大奏鸣曲》Op. 22 的第三乐章回归明朗清澈的 C 大调，以古典贵族舞曲的轻盈礼仪舒缓前乐章的沉郁。主段线条挺拔利落、节奏富有弹性，中段 Trio 则宛如细腻的弦乐三重奏般轻声对话，展现出索尔精雕细琢的室内乐品格。",
    "practiceTips": [
      "把握住三拍子小步舞曲的优雅第一拍重心与轻盈抬起，避免过快失去舞曲仪态。",
      "在 Trio 段落适度放柔音色并强调内声部的流畅起伏。",
      "准确执行反复记号与大跳终止和弦，使乐章收束干净利落。"
    ]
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
    "description": "索尔早期精炼明快的单乐章奏鸣曲，结构凝练流畅，是古典吉他奏鸣曲入门的经典阶梯。",
    "techniqueFocus": [
      "清晰的主题动机对比与模进发展",
      "均匀的右手分解伴奏与低音进行",
      "干净利落的终止式收束"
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
    "detailedIntro": "创作于 1810 年代的《奏鸣曲》Op. 15 No. 3 篇幅精悍却五脏俱全，浓缩了古典主义奏鸣曲的清晰骨架与明快活力。明亮的 C 大调主题在整齐的伴奏托举下流畅展开，对吉他演奏者掌握匀称的古典颗粒感与清晰的乐句划分大有裨益。",
    "practiceTips": [
      "逐一划分乐句呼吸口，以柔和减力收束句尾音符，令全曲听来井井有条。",
      "右手阿尔贝蒂式分解伴奏切忌音量喧宾夺主，始终突出高音主题曲线。",
      "针对高频出现的分解跑句反复慢练，确保每指触弦力度统一均衡。"
    ]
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
    "description": "以古老庄严的伊比利亚弗利亚主题谱就的经典变奏曲，逐步推展古典吉他多声部技巧。",
    "techniqueFocus": [
      "古朴主题的庄严第二拍重心",
      "各变奏织体（分解、音阶、切分）的风格切换",
      "稳健不乱的变奏间速度统一"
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
    "detailedIntro": "《弗利亚舞曲》是欧洲音乐史上流传数百年、从科雷利到拉赫玛尼诺夫都热衷采用的古老和声骨架。索尔在 Op. 15a 中以凝重高雅的 e 小调呈示主题，随后以流畅的分解和弦、灵活的音阶与典雅的对位逐一变奏，堪称吉他变奏曲文献的精致范本。",
    "practiceTips": [
      "开篇主题应稳健庄严，准确体现弗利亚舞曲经典的第二拍微重音。",
      "不同变奏之间保持内在基本脉冲的逻辑连贯，避免某段过快而失去整体感。",
      "突出每组变奏新增的节奏性格特征，令听众体验层层递进的构思巧思。"
    ]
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
    "description": "索尔晚期宏伟的音乐会幻想曲，包含深情引子、华丽主题与一连串充满戏剧张力的变奏。",
    "techniqueFocus": [
      "超过千处和弦的宏大声部统筹",
      "自由引子与快板变奏之间的气质切换",
      "高把位快速转换与左手耐力分配"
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
    "detailedIntro": "出版于 1828 年的《第七幻想曲》Op. 30 是索尔规模最宏伟、技术最精湛的独奏杰作之一。全曲融合了浪漫化的沉思序奏、极富歌唱性的核心主题以及层层升级的高难度变奏，保留逾千处多音和弦织体，充分展现出古典向早期浪漫过渡时期的宏阔气魄。",
    "practiceTips": [
      "引子段须富有戏剧张力地呼吸推进，用清晰的长和弦停顿为即将到来的主题蓄势。",
      "密集多音和弦段务必合理安排呼吸与放松节点，避免右手因持续高强度拨弦而僵硬。",
      "分段打磨各变奏的技术难点，最终以整曲连贯演奏检验情绪递进逻辑。"
    ]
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
    "description": "索尔晚年为悼念挚友夏洛特而作的动人杰作，以沉痛的葬礼进行曲刻画出真挚永恒的友谊。",
    "techniqueFocus": [
      "厚重庄严的葬礼进行曲附点节奏",
      "近千处复调和弦的深沉平衡",
      "极度克制而富于感染力的强弱控制"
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
    "detailedIntro": "写于 1836 年的《哀歌幻想曲》Op. 59 被公认为索尔感情最真挚深沉的巅峰之作，副题献给早逝的挚友夏洛特·贝斯瓦。全曲由苍凉宏大的引子缓缓引出庄严肃穆的葬礼进行曲，在近千处厚重饱满的多音和弦间回荡着不舍与慰藉，感人肺腑。",
    "practiceTips": [
      "仔细控制葬礼进行曲中附点音符的沉着弹性，避免弹得过于仓促尖锐。",
      "注重低音和弦的厚重共鸣与高音叹息旋律的柔和突出，让哀思显得高贵而克制。",
      "在尾声逐渐淡去的和弦中留足余韵停顿，体味乐曲宁静释然的精神归宿。"
    ]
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
    "description": "以脍炙人口的法国古老民谣为主题的炫技变奏曲，兼具幽默诙谐与辉煌音乐会气质。",
    "techniqueFocus": [
      "轻快跳跃的 6/8 拍叙事推进",
      "流畅的双音三度与分解和弦变奏",
      "大跨度高把位换把稳定性"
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
    "detailedIntro": "索尔的《马尔伯勒主题变奏曲》Op. 28 取材自广为传唱的法国歌谣《马尔伯勒上战场》，以构思严密的序奏、亲切明亮的主题与五段风格各异的精彩变奏，打造出既富戏剧趣味又展现卓越六弦掌控力的舞台宠儿。本标准定弦版已将原曲个别超低音 D2 折合为 D3。",
    "practiceTips": [
      "保持 6/8 拍鲜活轻快的二拍子摇摆感，突出民谣朴素爽朗的讲述口吻。",
      "在高把位炫技变奏中提前放松拇指与肘部，确保快速换把轻巧精准。",
      "注：原曲少数低音 D2 已折合至 D3，演奏中注意用干脆的低音支点维持进行曲趣味。"
    ]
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
    "description": "基于亨德尔“快乐的铁匠”主题写就的经典变奏曲，以清澈明亮的 A 大调闪耀着维也纳辉煌。",
    "techniqueFocus": [
      "清脆利落的古典装饰音与快速音阶",
      "右手琶音与轮指式高频分解衔接",
      "流畅严谨的变奏递进节奏掌控"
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
    "detailedIntro": "毛罗·朱利亚尼是十九世纪维也纳吉他黄金时代最闪耀的炫技大师。他的《亨德尔主题变奏曲》Op. 107 借用亨德尔著名的《快乐的铁匠》主题，在灿烂的 A 大调上展开六段层层递进的精彩变奏，囊括六度双音、急促音阶、轻巧切分与华丽终章，既讨好听众又极具技术锤炼价值。",
    "practiceTips": [
      "主题呈示保持端庄匀称的巴洛克歌唱感，为后面璀璨的维也纳炫技变奏留出鲜明反差。",
      "面对急速音阶跑句，以右手 i、m 均匀交替配合左手紧凑按指，杜绝抢拍黏连。",
      "收尾变奏切忌盲目求快，确保每一个终止和弦清亮饱满。"
    ]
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
    "description": "朱利亚尼致敬歌剧大师罗西尼的辉煌幻想曲选段，洋溢着意大利美声咏叹调般的明快热情。",
    "techniqueFocus": [
      "意大利美声歌剧般的歌唱连奏与弹性",
      "华丽装饰音轻盈敏捷的触弦处理",
      "丰富多音和弦与高把位流畅转换"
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
    "detailedIntro": "作为朱利亚尼六部《罗西尼幻想曲》系列的璀璨开端，Op. 119 巧将罗西尼多部喜歌剧的经典旋律融为一炉。本选段聚焦第一主题部分，明亮华丽的 A 大调旋律洋溢着那不勒斯阳光般的热烈活力，充满弹性倚音与干净利落的意大利式伴奏织体。",
    "practiceTips": [
      "以歌剧花腔女高音的呼吸方式去构思每个高音旋律乐句，突出句首强音与句尾微收。",
      "保持左手在快慢交替的伴奏型间灵活轻盈，避免多余压弦造成生硬音色。",
      "注意控制好伴奏低音的弹性跳动，令全曲始终散发欢欣剧场魅力。"
    ]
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
    "description": "规模磅礴的晚期歌剧主题幻想巨构，逾千处丰富和弦交织出恢弘热烈的戏剧画卷。",
    "techniqueFocus": [
      "宏大歌剧幻想曲多段落结构衔接",
      "逾千处和弦与疾速琶音的耐力统筹",
      "意大利美声式强弱极端对比"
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
    "detailedIntro": "完成于 1824 年的《第五罗西尼幻想曲》Op. 123 是朱利亚尼规模最为宏大的舞台独奏巨作之一，囊括超过一千二百处双音及多音和弦织体。从庄严雄浑的引子到热情奔放的喜歌剧咏叹与炫技尾声，整曲仿佛将整支意大利歌剧管弦乐队浓缩进六根琴弦之中。",
    "practiceTips": [
      "将宏大乐章拆分为各独立主题段落分别精练，明确每一段之间的性格与速度转折。",
      "充分利用“罗西尼式渐强”逐层积聚能量，在爆发和弦处保持音色圆润不炸裂。",
      "合理穿插手臂放松节点，确保长达数分钟的高密度演出依旧从容挺拔。"
    ]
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
    "description": "早期维也纳经典回旋曲，灵动欢快的 6/8 拍节奏如精致钟琴般叮咚跃动。",
    "techniqueFocus": [
      "明快清脆的 6/8 拍弹性律动",
      "干净齐整的古典柱式和弦换把",
      "高音主题反复的晶莹音色塑造"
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
    "detailedIntro": "《“钟琴”回旋曲》Op. 5 展现了年轻朱利亚尼在维也纳迅速风靡乐坛的绝佳秘诀：明澈爽朗的 G 大调主旋律配合轻巧跳跃的 6/8 拍律动，间或模仿悦耳钟琴的泛音叮咚声响，结构工整而充满欢欣活力。",
    "practiceTips": [
      "右手略微移近琴桥拨弦，突出清脆明亮的“钟琴”金属共鸣感。",
      "控制好六拍子内两处大拍点的轻重起伏，保持全曲轻快不显急躁。",
      "密集双音回旋主题转换时保持指型紧密有序，杜绝多余杂音。"
    ]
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
    "description": "明快优雅的 C 大调古典回旋曲，流畅线条与清晰和弦布局尽显意大利旋律魅力。",
    "techniqueFocus": [
      "2/4 拍清脆轻巧的回旋主题弹跳",
      "流畅分解音阶与清晰终止式衔接",
      "高把位切换时的音色均衡"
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
    "detailedIntro": "出版于 1808 年的《三首回旋曲》Op. 8 第一首堪称朱利亚尼精致沙龙曲风的典范。明朗的 C 大调主题在整齐的 2/4 拍上轻盈展开，插部巧妙穿插温暖的小调旋律与流畅琶音，为听众呈现纯粹而舒畅的古典愉悦。",
    "practiceTips": [
      "牢牢把握轻快爽朗的 2/4 拍律动，句尾和弦轻柔收束以留出干净呼吸。",
      "分解琶音段保持右手各指力度均匀，避免低音拇指反复抢走主旋律光彩。",
      "在不同插部回归主题时适当变换强弱对比，保持听觉新鲜感。"
    ]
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
    "description": "朱利亚尼精致小品集《阿波罗时光》选段，清新简朴的 3/8 拍线条洋溢着古典雅趣。",
    "techniqueFocus": [
      "3/8 拍简洁流畅的呼吸推进",
      "轻巧清晰的装饰倚音与勾音",
      "干净纯净的单线与双音对比"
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
    "detailedIntro": "题为《阿波罗时光》的 Op. 111 是朱利亚尼为吉他爱好者创作的雅致音乐会小品集。本首《小快板》在明朗的 C 大调上以优雅轻灵的 3/8 拍展开，和弦布局洗练克制，非常适合用来打磨右手细腻的音色变化与清晰的古典乐句控制。",
    "practiceTips": [
      "感受每小节轻盈的一拍子整体摆动，避免逐个八分音符过重敲击。",
      "将装饰性连奏练得干净敏捷，切忌破坏 3/8 拍轻快的行进速度。",
      "在反复处适当改变靠弦位置，展现维也纳沙龙精致的音色微调。"
    ]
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
    "description": "作曲家晚年颇具性格素描色彩的标题小品，以明快的 C 大调音型刻画爽朗乐观情绪。",
    "techniqueFocus": [
      "轻巧灵活的断奏与连奏交替对比",
      "中音区与高音区间的流畅把位转移",
      "鲜活欢欣的古典舞曲弹性"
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
    "detailedIntro": "作于 1828 年去世前夕的《朱利亚尼特性小品集》Op. 148 共有八首以人类情感命名的微型诗篇。其中这首《欢愉》以简洁灵巧的动机、明亮和声与富有跳跃感的节奏型呈现出作曲家明朗幽默的赤子之心，余韵悠长。",
    "practiceTips": [
      "清晰对照谱面中的轻盈断音与柔和连奏，让“欢愉”的个性通过触弦质感鲜活传达。",
      "注重低音声部支撑与句尾自然渐强推进，令小品结构充实饱满。",
      "保持手指靠近指板和琴弦，提高快速跳进间的发音纯净度。"
    ]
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
    "description": "西班牙巴洛克吉他巨匠桑斯的代表性古舞曲，庄重忧郁的旋律散发着十七世纪宫廷古韵。",
    "techniqueFocus": [
      "古朴温和的巴洛克三拍子舞步",
      "简洁纯澈的旋律与空弦和声交织",
      "适度克制的装饰颤音与延音控制"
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
    "detailedIntro": "收录于 1674 年里程碑著作《西班牙吉他教学指南》中的《埃斯帕尼奥莱塔》，是加斯帕·桑斯最广为后世喜爱的抒情名曲。庄重典雅的 a 小调三拍子缓缓诉说着伊比利亚古国风情，既保留了文艺复兴末期的古朴清澈，又因罗德里戈将其融入《绅士幻想曲》而蜚声全球。",
    "practiceTips": [
      "切忌过度使用现代浪漫派大揉弦，以温暖朴实的直音结合克制微颤凸显巴洛克古朴气韵。",
      "保持柔和而清晰的 3/4 拍舞步律动，在每小节第一拍温柔托起旋律。",
      "充分利用空弦自然延音，让简洁双声部显得丰润而宁静。"
    ]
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
    "description": "庄严端庄的十七世纪西班牙宫廷帕凡舞曲，以方正典雅的节奏展现巴洛克吉他古朴华彩。",
    "techniqueFocus": [
      "稳健庄重的二拍子/四拍子帕凡步伐",
      "饱满三音柱式和弦齐整与自然滚奏",
      "巴洛克经过句清晰颗粒"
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
    "detailedIntro": "桑斯《帕凡舞曲》同样出自 1674 年的《西班牙吉他教学指南》，以沉稳迈步的宫廷礼仪气质见长。典雅的 a 小调和声之间穿插着富有生命力的经过音阶与柔和扫拨装饰，宛如烛光摇曳的西班牙古堡大厅中缓缓行进的宫廷队列。",
    "practiceTips": [
      "保持稳健克制的慢板行进感，避免将庄重宫廷舞曲弹得轻浮仓促。",
      "偶尔以轻柔流畅的拇指扫拨处理长时值终止和弦，呼应五弦巴洛克吉他的历史音色。",
      "注意保持内声部经过音均匀清晰，突出声部交替呼吸。"
    ]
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
    "description": "西班牙巴洛克吉他经典弗利亚变奏，简洁古朴的 d 小调和声承载着生机盎然的装饰变化。",
    "techniqueFocus": [
      "d 小调古老弗利亚重音分布",
      "清楚利落的节奏与巴洛克滚奏装饰",
      "稳定的和声框架推进"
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
    "detailedIntro": "桑斯笔下的《弗利亚舞曲》保留了这项古老西班牙舞曲最原汁原味的质朴与烈度。d 小调庄重的三拍子和声骨架构成清晰循环，穿插以灵动清脆的经过音群与和弦扫拨，是进入西班牙早期拨弦传统的极佳入口。",
    "practiceTips": [
      "牢记弗利亚第二拍略微强调的古舞曲特征，使和声呼吸充满弹性。",
      "在扫拨或分解过渡处保持手腕松弛，防止刚硬摩擦刺耳。",
      "各段变化之间保持均匀稳定的节拍骨架，突出织体逐步丰富的层次感。"
    ]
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
    "description": "十六世纪文艺复兴比维拉琴名曲，纯粹优雅的旋律线条与质朴和弦宛若历史回音。",
    "techniqueFocus": [
      "文艺复兴比维拉琴纯净音色塑造",
      "清晰独立的复调双声部线条",
      "端庄平和的节奏把控"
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
    "detailedIntro": "路易斯·米兰于 1536 年出版的《大师》（El Maestro）是史上第一部为比维拉琴印刷的音乐典籍。其中《第一帕凡舞曲》风格高雅宁静，纯澈的旋律与均衡的四声部织体散发着浓厚的文艺复兴人文主义光辉，是每位古典吉他手追溯乐器源头的必修小品。",
    "practiceTips": [
      "尽量减少过度浪漫的滑音与浓烈揉弦，追求明亮纯净、如早期古琴般的拨弦质感。",
      "将上下声部的起止呼吸划分清楚，感受文艺复兴复调平等舒展的韵律。",
      "把速度稳定控制在庄重平和的范围，突出简洁和弦转换的澄澈美感。"
    ]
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
    "description": "米兰《大师》中最具典雅气质的帕凡舞曲之一，采用 Mutopia Project 公开校订吉他谱。",
    "techniqueFocus": [
      "稳健连贯的文艺复兴复调走句",
      "细腻柔和的终止式装饰音",
      "开放音色与清晰指法控制"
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
    "detailedIntro": "同样出自 1536 年《大师》典籍的《第二帕凡舞曲》取材自 Mutopia Project 公开记谱。相较第一首，此曲在 e 小调色彩中增添了更多流动经过音与优雅对答，和声转换庄重而微带忧郁，极能展现吉他温厚澄澈的中音区表现力。",
    "practiceTips": [
      "留意经过音连奏与终止和弦的平滑过渡，避免声部突然断裂。",
      "中音区旋律线条可用柔和的指肉与指甲结合触弦，散发温暖木质共鸣。",
      "逐小节梳理低音行走方向，使古老的舞步自然推进。"
    ]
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
    "description": "史上最早的器乐主题变奏典范之一，在朴素四小节和声上织就灵动精致的文艺复兴锦缎。",
    "techniqueFocus": [
      "稳健均匀的文艺复兴变奏脉搏",
      "清晰敏捷的减值分割跑句",
      "双声部与低音持续平衡"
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
    "detailedIntro": "路易斯·德·纳瓦埃斯在 1538 年《海豚琴谱》中写就的《看护奶牛》变奏曲（Diferencias）是西方器乐变奏曲历史的璀璨先驱。它围绕西班牙人人皆知的古老民谣低音框架，层层织出优雅流畅的文艺复兴复调变奏与明快经过音，古朴中闪烁着非凡创意。",
    "practiceTips": [
      "先弹出朴素清晰的罗曼尼斯卡和声骨架，确保在繁复分割变奏中不丢失方向。",
      "快速经过音阶保持轻盈干净的 i、m 交替，切忌重压破坏轻快流动感。",
      "让低音根音适度延长支撑，衬托出上方如同刺绣般细腻的文艺复兴线条。"
    ]
  },
  {
    "id": "gcl-narvaez-emperador",
    "slug": "narvaez-cancion-del-emperador-guitar",
    "instrument": "guitar",
    "titleZh": "皇帝之歌（改编自若斯坎《千般悔恨》）",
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
    "description": "改编自文艺复兴声乐宗师若斯坎的《千般悔恨》，据传为神圣罗马帝国皇帝查理五世挚爱之曲。",
    "techniqueFocus": [
      "声乐四声部复调的无痕连奏",
      "极其细腻温柔的强弱起伏与长呼吸",
      "避免生硬和弦切分的如歌处理"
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
    "detailedIntro": "《皇帝之歌》是纳瓦埃斯根据法佛兰德复调大师若斯坎《千般悔恨》（Mille regretz）改编的比维拉琴绝唱，因查理五世钟爱有加而得名。它保留了合唱声部般的庄严呼吸与哀愁绵长的模仿对位，同时加入极富品味的吉他式经过音装饰，散发着跨越五百年的深沉温柔。",
    "practiceTips": [
      "将每一声部视作真人歌唱线条来练习，尤其留意中声部持续音的平滑衔接。",
      "在每一乐句的声乐换气处留下轻柔呼吸空间，切忌一气到底缺少起伏。",
      "尽量用圆润柔软的触弦音色避免生硬棱角，再现文艺复兴合唱的圣洁融合感。"
    ]
  },
  {
    "id": "gcl-mudarra-fantasia-x",
    "slug": "mudarra-fantasia-x-ludovico-guitar",
    "instrument": "guitar",
    "titleZh": "第十幻想曲（模仿竖琴师卢多维科风格）",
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
    "description": "十六世纪最令人惊奇的前卫杰作，大胆运用半音撞击与飞瀑琶音模仿宫廷竖琴大师。",
    "techniqueFocus": [
      "竖琴般轻盈透明的快速琶音与滑音",
      "大胆的文艺复兴半音不协和色彩",
      "灵巧的节奏弹性与清晰触弦"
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
    "detailedIntro": "作于 1546 年的穆达拉《第十幻想曲》可谓文艺复兴拨弦音乐史上最具想象力的奇葩。为了模仿斐迪南国王宫廷竖琴大师卢多维科的即兴神技，穆达拉大胆写下惊人的半音冲突与华丽飞泻的快速音阶，令现代听众初听时常常难以置信这是近五百年前的作品。",
    "practiceTips": [
      "后半段大胆的不协和半音撞击切勿刻意躲避或弱化，应自信而清晰地展现其历史前卫色彩。",
      "快速模仿竖琴的分解与音阶跑句须保持轻盈清澈，适度减少指甲杂音。",
      "注意控制好自由段落的起落张力，把幻想曲的即兴趣味鲜活呈现。"
    ]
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
    "description": "伊丽莎白时代琉特琴诗人的经典三拍子舞曲，在轻盈舞步中透出令人难忘的高贵哀愁。",
    "techniqueFocus": [
      "加利亚德 3/4 拍（含切分跨拍）精妙弹性",
      "三至四声部精细对位线条平衡",
      "温柔内省的暗色调音色控制"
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
    "detailedIntro": "约翰·道兰是英国文艺复兴最伟大的琉特琴作曲家，“永远悲伤”的诗意气质贯穿其毕生作品。《忧郁加利亚德》将轻盈的三拍子宫廷跃步与哀婉沉吟的 d 小调和声巧妙熔于一炉，对吉他演奏者掌握细微复调节奏与优雅音色变化具有极高审美价值。",
    "practiceTips": [
      "特别留意每段后半拍的跨拍切分重音，展现加利亚德舞曲独有的摇曳节奏趣味。",
      "控制好低音持续根音的干净利落，不要压住高音旋律的细腻叹息。",
      "在反复段落中适度变换明暗触弦点并微调装饰音，仿佛诗人的低声再吟。"
    ]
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
    "description": "道兰最明快灵动、广受欢迎的欢快舞曲，以其同名歌曲《此刻我必须离别》而传唱不衰。",
    "techniqueFocus": [
      "欢欣活泼的三拍子跃动节奏",
      "清晰的复调装饰与敏捷交替拨奏",
      "A 大调明亮清澈的声部对话"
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
    "detailedIntro": "与道兰诸多忧郁作品不同，《青蛙加利亚德》散发着明媚俏皮的伊丽莎白田园欢快气息，其旋律亦被道兰谱成名曲《此刻我必须离别》。全曲在明朗的 A 大调上轻快跳跃，既保留精致多声部对位，又极具民谣般的亲切感。",
    "practiceTips": [
      "保持轻盈弹跳的三拍子律动，在装饰性快速音型上做到粒粒分明。",
      "注意保持高音歌唱旋律始终清晰挺立，避免伴奏和弦抢夺焦点。",
      "以积极明亮的触弦角度呈现 A 大调爽朗幽默的气质。"
    ]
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
    "description": "道兰最宏大辉煌的琉特琴复调幻想曲，融合半音阶哀吟与奔涌如潮的模仿对位高潮。",
    "techniqueFocus": [
      "宏伟复调幻想曲多段落结构布局",
      "半音阶下行主题的清晰连贯",
      "高速奔跑插部与厚重和弦转换"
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
    "detailedIntro": "这首宏伟的《幻想曲》在文艺复兴琉特琴作品中宛如一座复调大教堂。道兰以庄严的半音下行主题缓缓开启模仿呈示，逐步加速推入充满炫技活力与急促呼应的发展段，最终在辉煌充实的终止和中收束，被公认为吉他独奏中展现道兰大师造诣的必弹巨制。",
    "practiceTips": [
      "准确把握开篇半音阶主题每一次在各声部间的再现，用清晰音色层次勾勒复调大厦。",
      "中后段节奏逐级加密时沉稳保持基本拍点，切忌慌乱抢拍导致织体混乱。",
      "逐段梳理左手高把位交错指型，确保关键持续音不中断。"
    ]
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
    "description": "道兰以自己姓氏为双关题写的自传体悲歌帕凡，深沉而高贵地凝结了一生的孤寂情怀。",
    "techniqueFocus": [
      "缓慢帕凡舞步中的极致声部延续",
      "精密的四声部和声色彩倾听",
      "克制细腻的叹息呼吸停顿"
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
    "detailedIntro": "完成于 1604 年的《永远的道兰，永远的忧伤》取自拉丁语箴言“Semper Dowland, semper dolens”。三段严整的帕凡结构缓缓沉降于 e 小调哀愁之中，不协和延留音如暗夜星光般微弱闪烁却刻骨铭心，堪称文艺复兴个人抒情艺术的永恒巅峰。",
    "practiceTips": [
      "放慢节奏静静聆听每一处不协和延留音的碰撞与温柔化解，切勿匆匆掠过。",
      "将厚重内声部的音量轻巧收住，令苍凉哀婉的主旋律丝丝入扣。",
      "各段重复时可采用微弱力度回声处理，加深孤寂沉思的意境。"
    ]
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
    "description": "巴洛克琉特琴巨匠魏斯写给挚友的惊世挽歌，深邃幽微的半音转调与静谧哀伤震撼人心。",
    "techniqueFocus": [
      "极端缓慢的巴洛克宣叙调呼吸控制",
      "精密的半音阶和声张力塑形",
      "宽大把位间纯净静谧的音色保持"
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
    "detailedIntro": "西尔维乌斯·利奥波德·魏斯曾与巴赫在莱比锡切磋琉特琴技艺，这首写于 1721 年的《洛吉伯爵墓铭曲》堪称其最感人的不朽杰作。全曲以沉重钟声般的低音和弦与徘徊不去的半音叹息构筑出庄严肃穆的巴洛克告别式，音乐深度足以媲美任何巴赫慢乐章。",
    "practiceTips": [
      "不要拘泥于死板的节拍器机械感，让每组哀伤的宣叙调乐句保有自然的叹息伸缩。",
      "细心维持低音根音共鸣直到和声彻底转换，用深厚木质音色烘托悼念氛围。",
      "在戏剧性停顿与减七和弦高峰前稳住呼吸，释放真挚而克制的庄严悲痛。"
    ]
  },
  {
    "id": "gcl-weiss-fantasie",
    "slug": "weiss-fantasie-guitar",
    "instrument": "guitar",
    "titleZh": "d 小调/c 小调幻想曲",
    "titleEn": "Fantasie",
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
    "description": "魏斯最具即兴华彩气质的巴洛克琉特琴幻想曲，自由如歌的琶音与精密对位交织闪耀。",
    "techniqueFocus": [
      "即兴宣叙调与稳定对位段落自然衔接",
      "轻盈流畅的巴洛克跨弦琶音",
      "清晰细腻的低音行走线把控"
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
    "detailedIntro": "这首《幻想曲》鲜明展现了魏斯作为十八世纪欧洲最杰出琉特琴即兴演奏家的风采。自由展开的开篇和弦与琶音犹如试音吟诵，随即平滑融入结构严密、转调富于惊喜的对位段落，音色高贵而充满人文温度。",
    "practiceTips": [
      "将即兴引子与后续严谨段落作出鲜明的节奏松紧对比。",
      "琶音段落保持右手手腕放松灵活，避免生硬切碎连贯的和声流。",
      "注意梳理高音旋律线与低音对位线之间的交错呼吸。"
    ]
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
    "description": "太阳王路易十四宫廷吉他大师维泽的代表作，以庄重优雅的 3/2 拍低音循环展开精致变奏。",
    "techniqueFocus": [
      "优雅的法国巴洛克 3/2 拍律动",
      "温和细腻的古吉他扫拨与颤音装饰",
      "四小节固定低音骨架连贯把握"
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
    "detailedIntro": "罗伯特·德·维泽曾任法国路易十四宫廷御用吉他师，他的《帕萨卡利亚》以高贵典雅的凡尔赛宫廷气度名垂吉他史册。简洁迷人的低音和声循环托起流畅优雅的旋律变奏，余韵悠长而不失法式克制与精致。",
    "practiceTips": [
      "突出低音第一拍的平稳推进，并让装饰性经过音带着轻微优雅的法式弹性。",
      "部分长和弦可轻巧滚奏，呼应十七世纪法国巴洛克五弦吉他的醇柔音色。",
      "循序渐进提升中段织体活力，再沉稳归于宁静高贵的尾声。"
    ]
  },
  {
    "id": "gcl-mertz-elegie",
    "slug": "mertz-elegie-guitar",
    "instrument": "guitar",
    "titleZh": "挽歌（广板）",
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
    "description": "十九世纪匈牙利吉他浪漫巨匠梅尔茨最动人的诗篇，兼具舒伯特式歌唱与李斯特式戏剧风暴。",
    "techniqueFocus": [
      "浪漫派大呼吸揉弦与抒情旋律控制",
      "急促分解琶音下的厚重和声爆发",
      "广板到激昂高潮的戏剧张力转换"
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
    "detailedIntro": "活跃于十九世纪中叶维也纳的梅尔茨，将舒伯特、门德尔松与肖邦的浪漫主义钢琴语汇完美引入吉他世界。这首深沉壮阔的《挽歌》从低回呜咽的广板徐徐苏醒，中途掀起怒涛般的琶音与和弦狂飙，最终重返幽静微弱的哀思，极具交响戏剧感染力。",
    "practiceTips": [
      "开篇广板注重每句旋律如大提琴般的连贯呼吸，尽量减少无谓换把杂音。",
      "面对突然涌起的高强度分解琶音，以稳定重心与充沛低音推进而不盲目乱速。",
      "在高潮消退的过门处慢慢收拢音量与速度，凸显浪漫主义的凄美诗意。"
    ]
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
    "description": "选自著名套曲《吟游诗人回响》，炽热疾驰的急板舞步展现出绚烂惊人的浪漫派炫技火焰。",
    "techniqueFocus": [
      "急板复合拍子的持久右手爆发力",
      "连续跨弦分解与高把位快速转换",
      "小调风暴与大调抒情插部对比"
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
    "detailedIntro": "梅尔茨巅峰套曲《吟游诗人回响》Op. 13 中的《塔兰泰拉舞曲》堪称十九世纪浪漫派吉他的烈焰炫技名作。旋风般的急板三连音贯穿全曲，间或插入宽广热烈的旋律歌谣，把意大利南部的狂热舞步与维也纳钢琴式辉煌音响完美合一。",
    "practiceTips": [
      "从慢速逐级推进急板耐力，务必保证右手指根轻松弹性、杜绝肩臂耸起。",
      "在快速跑句中抓住每小节第一拍重音作为航标，避免在高速下丢失节拍方向。",
      "利用抒情中段快速调整手部疲劳与呼吸节奏，为终曲冲刺蓄满力量。"
    ]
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
    "description": "《吟游诗人回响》动人的开篇夜曲，宛如月光下舒伯特艺术歌曲般的深情吉他低语。",
    "techniqueFocus": [
      "浪漫派“无词歌”式旋律独立歌唱",
      "柔和均匀的三连音/十六分音符内声部陪衬",
      "流畅的把位滑奏与长乐句渐强渐弱"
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
    "detailedIntro": "《致马尔维娜》取材自苏格兰诗人莪相史诗意象，是梅尔茨套曲《吟游诗人回响》最令人动容的抒情诗篇。高音旋律宛如深情男中音在柔波般的分解和弦中悠然倾诉，和声色彩细腻温暖，堪称为吉他而写的舒伯特夜曲。",
    "practiceTips": [
      "确保内声部伴奏轻盈柔和，绝对不盖过高音歌唱旋律线的清晰线条。",
      "在长连音句尾施加细腻温和的揉弦，展现浓郁的德奥浪漫诗意。",
      "细致规划全曲高潮与渐弱收束，令乐曲宛如一首一气呵成的抒情诗。"
    ]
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
    "description": "法国浪漫吉他大师科斯特的辉煌音乐会名篇，深情行板引出骄傲华丽的波兰舞曲。",
    "techniqueFocus": [
      "行板如歌抒情与波兰舞曲骄傲附点反差",
      "高难度跨弦快速琶音与密集多音和弦",
      "宏大二联体结构气势统筹"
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
    "detailedIntro": "拿破仑·科斯特是索尔最钟爱的弟子与十九世纪法国吉他乐派中流砥柱。其《行板与波兰舞曲》Op. 44 以温润动人的序曲行板铺陈抒情张力，随即切入威风凛凛、节奏锐利的波兰舞曲，充满法国沙龙的高雅风范与惊人炫技光泽。",
    "practiceTips": [
      "仔细区别行板的柔美连贯与波兰舞曲干脆挺拔的附点切分重音。",
      "在波兰舞曲快速分解音阶段保持指法紧凑，防止高速换把失准。",
      "利用大跨度终止和弦的饱满共鸣，塑造璀璨昂扬的音乐会气度。"
    ]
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
    "description": "充满浪漫戏剧画面感的标题幻想曲，模仿骑士驰骋告别与号角远去的电影般配乐张力。",
    "techniqueFocus": [
      "号角般的主题动机与马蹄疾奔节奏",
      "丰富和声对比与强弱戏剧层次",
      "连续换把中的精准耐力控制"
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
    "detailedIntro": "副题为“戏剧幻想曲”的《启程》Op. 31 堪称十九世纪吉他界最具叙事野心的作品之一。科斯特以号角齐鸣般的庄严乐句、疾驰向前的节奏织体与依依惜别的柔和插部，用六根琴弦生动勾勒出骑士整装出征的壮丽画卷。",
    "practiceTips": [
      "在号角式主题处适当靠近琴桥拨弦，突出英武辉煌的金属光泽。",
      "疾奔节奏段控制好拇指低音弹性，确保推进感稳健有力不慌乱。",
      "惜别插部迅速转换至指板柔和音色，凸显电影般鲜明的戏剧反差。"
    ]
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
    "description": "古典吉他宗师卡鲁利写就的精巧复调小品，采用 Mutopia Project 公开乐谱校订版。",
    "techniqueFocus": [
      "清晰的二、三声部古典复调进入",
      "端庄均匀的右手交替与保留指",
      "明朗洁净的 C 大调和声色彩"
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
    "detailedIntro": "费迪南多·卡鲁利以其清晰严谨的古典教学体系闻名吉他史。本首取自 Mutopia Project 的《小赋格》篇幅精炼而对位规整，主题在明澈的 C 大调上下声部间优雅应答，是训练初学者及进阶演奏者多声部听觉与手指独立性的绝佳过渡曲目。",
    "practiceTips": [
      "标记每次赋格主题进入的位置，并用略微鲜明的触弦力度让对位结构清晰可读。",
      "避免无意识提前松开长音指法，让各声部保持应有的时值长度。",
      "以平和稳健的中速练习，优先追求清晰透明而非仓促赶拍。"
    ]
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
    "description": "明媚流畅的 A 大调古典回旋终章，充满那不勒斯阳光般的亲切旋律与优雅跳跃。",
    "techniqueFocus": [
      "清爽欢快的古典回旋曲脉冲",
      "均匀快速的音阶模进与空弦结合",
      "清晰的句逗停顿与强弱对比"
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
    "detailedIntro": "出版于 1811 年巴黎时期的《第一奏鸣曲》Op. 21 是卡鲁利早期最受欢迎的音乐会作品。其终乐章《回旋曲》以欢欣活泼的 A 大调主题引领全曲，穿插以灵动琶音与温暖小调插部，展现出早期古典主义优雅亲民的沙龙光芒。",
    "practiceTips": [
      "把握主题轻盈愉快的跳跃节奏，确保句尾终止和弦收束干脆。",
      "利用 A 大调丰富的空弦共鸣保持音色饱满亮丽，同时注意适时消音避免浑浊。",
      "在反复回归主题处灵活变换强弱层次，增添生动舞台魅力。"
    ]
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
    "description": "卡尔卡西早期代表性明快回旋曲，工整的 3/8 拍舞步充满古典轻灵与甜美和声。",
    "techniqueFocus": [
      "3/8 拍轻盈优雅的一拍子推进",
      "清晰利落的双音与分解衔接",
      "流畅稳定的古典装饰音"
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
    "detailedIntro": "除了家喻户晓的 Op. 60 练习曲之外，卡尔卡西的《三首小奏鸣曲》Op. 1 同样极富音乐性。这首第二首回旋终曲以清新爽朗的 C 大调写就，在精炼简洁的 3/8 拍中融合了优雅的双音旋律与敏捷琶音，令人倍感愉悦。",
    "practiceTips": [
      "用流畅的每小节一拍律动去感受 3/8 拍，避免生硬切碎轻快旋律。",
      "仔细核对连续双音三度的指法连贯性，确保两音齐整且音量均衡。",
      "小品收尾处可微微放宽呼吸后再利落收住末音和弦。"
    ]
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
    "description": "活泼明快的 D 大调快板回旋曲，爽利跳动的旋律线极适合磨炼右手颗粒与节奏活力。",
    "techniqueFocus": [
      "敏捷的 2/4 拍快板推进",
      "流畅 D 大调空弦与高把位配合",
      "清晰均匀的十六分音符走句"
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
    "detailedIntro": "作为 Op. 1 第三首小奏鸣曲的终章，这首 D 大调快板回旋曲比第二首更具活力与炫技趣味。清脆上扬的音型与整齐欢快的伴奏型彼此呼应，是一首兼顾舞台趣味与扎实古典功底的精致乐章。",
    "practiceTips": [
      "确保十六分音符快速音群节奏均匀颗粒清晰，右手尽量保持轻巧贴弦。",
      "注意突出每段新主题出现的调性明暗对比。",
      "避免在强拍过度砸弦，保持整首回旋曲亮丽爽朗的古典弹性。"
    ]
  },
  {
    "id": "gcl-paganini-grand-sonata",
    "slug": "paganini-grand-sonata-guitar",
    "instrument": "guitar",
    "titleZh": "A 大调大奏鸣曲（吉他独奏）",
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
    "description": "小提琴之神帕格尼尼专为心爱的吉他写就的宏伟巨作，展现其令人惊叹的六弦浪漫造诣。",
    "techniqueFocus": [
      "帕格尼尼式炫技跑句与华彩分解",
      "逾千处丰满和弦的声部统筹",
      "意大利浪漫歌剧般的激昂张力"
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
    "detailedIntro": "鲜为人知的是，帕格尼尼不仅征服了小提琴，同时也是一位极度痴迷的吉他演奏家。这部《A 大调大奏鸣曲》原配吉他主奏与小提琴极简伴奏，在现代音乐会上常以纯粹吉他独奏震撼上演。全曲超过一千处多音和弦与璀璨华彩，处处洋溢着意大利歌剧般的戏剧激情与辉煌光彩。",
    "practiceTips": [
      "长篇巨作务必分乐段梳理结构，明确呈示、炫技展开与辉煌尾声的节奏推进。",
      "遇到宽大跨度跑句与快速圆滑音，先以慢速固定清晰指法再逐步加速。",
      "突出歌唱主题的意大利式饱满揉弦与戏剧强弱对比，避免淹没在密集织体中。"
    ]
  },
  {
    "id": "gcl-paganini-caprice-5",
    "slug": "paganini-caprice-no5-guitar",
    "instrument": "guitar",
    "titleZh": "a 小调第五随想曲（吉他独奏改编）",
    "titleEn": "Caprice No. 5 in A Minor",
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
    "description": "帕格尼尼标志性的闪电般炫技风暴，经吉他改编后化作极致的右手交替与左手爬音试炼。",
    "techniqueFocus": [
      "高速连续十六分音符零停顿耐力",
      "极速跨弦转换与左手精确按指",
      "强烈锐利的强弱起伏与爆发力"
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
    "detailedIntro": "原为小提琴独奏所作的《第五随想曲》以暴风骤雨般无休止的急促音群震慑乐坛。搬上古典吉他后，连续八百余个急速单音在指板上如电光石火般飞掠，对演奏者的右手 i-m-a 均匀高速交替与左手高度敏捷精准度是一场酣畅淋漓的极限挑战。",
    "practiceTips": [
      "从极慢速以节拍器练稳每个十六分音符的等距发声，严禁依赖惯性糊弄快音。",
      "将长串跑句分解为清晰的和声琶音骨架来记忆，显著提升指板定位准确率。",
      "在疾风般的技术狂潮中时刻保持右肩与手腕松弛下沉，防止中途肌力僵死。"
    ]
  },
  {
    "id": "gcl-paganini-caprice-24",
    "slug": "paganini-caprice-24-guitar",
    "instrument": "guitar",
    "titleZh": "a 小调第二十四随想曲（吉他独奏改编）",
    "titleEn": "Caprice No. 24 in A Minor",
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
    "description": "西方音乐史最著名的炫技主题与十一组惊世变奏，将六弦吉他表现力推向令人屏息的极限。",
    "techniqueFocus": [
      "十一组迥异变奏的快速技巧切换",
      "八度跳跃、分解琶音与极速音阶控制",
      "贯穿全曲的紧凑戏剧推进"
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
    "detailedIntro": "从勃拉姆斯到拉赫玛尼诺夫都曾为其着迷的《第二十四随想曲》在古典吉他上同样散发着魔幻般的光芒。锐利难忘的 a 小调主题在十一组惊心动魄的变奏中化身为跳跃八度、疾速音阶、双音连奏与狂飙琶音，堪称舞台返场与炫技巅峰的不朽图腾。",
    "practiceTips": [
      "牢牢掌握简短精炼的主题节奏弹性，让后续每一组变奏性格鲜明、张弛有度。",
      "逐一攻克八度、跨弦跳跃与快速圆滑音变奏难点，注意统一各变奏之间的内在脉搏。",
      "在高潮变奏适当借助微弱渐强推进，令终章收束酣畅淋漓。"
    ]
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
    "description": "西班牙吉他文献中最具感召力的深情名曲之一，低沉切分拨奏与如火夜歌扣人心弦。",
    "techniqueFocus": [
      "经典安达卢西亚切分伴奏律动",
      "宽广高音歌谣的柔美连奏与滑音",
      "e 小调忧郁外段与 E 大调灿烂中段反差"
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
    "detailedIntro": "创作于 1890 年的《安达卢西亚》是恩里克·格拉纳多斯《十二首西班牙舞曲》中最享誉世界的瑰宝，经略贝特等大师转写为吉他独奏后更显浑然天成。开篇 e 小调以稳健摇曳的低音节奏勾勒出苍凉暮色下的安达卢西亚舞影，中段转为 E 大调如泣如诉的夜歌倾诉，感人至深。",
    "practiceTips": [
      "将外段标志性切分低音弹得柔韧有弹性，仿佛轻踏木地板的弗拉门戈鞋跟。",
      "中段转为 E 大调抒情咏叹后放慢呼吸并赋予饱满柔和的揉弦。",
      "利用右手靠桥与靠指板的音色对比，生动描绘黄昏明暗交替的西班牙意境。"
    ]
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
    "description": "灵感源于西班牙画圣戈雅名作的优雅咏叹调，热烈快板与悲悯叹息交相辉映。",
    "techniqueFocus": [
      "丰满华丽的西班牙式三音/四音和弦",
      "自由咏叹调般的弹性呼吸处理",
      "A 大调明亮华彩与小调忧郁反差"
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
    "detailedIntro": "出自格拉纳多斯声乐套曲《托纳迪亚》的《戈雅的玛哈》向十八世纪马德里画坛巨匠戈雅致敬。改编为古典吉他后，丰润的 A 大调琶音与炽热和弦如油画笔触般层层晕染，既有古老马德里市井的骄傲风情，又潜藏着令人动容的深沉浪漫哀愁。",
    "practiceTips": [
      "切分伴奏处保持松弛优雅，在长音歌唱句尾端大胆给予温柔停顿与渐慢。",
      "密集多音和弦需清晰突出高音主旋律，避免厚重内声部盖住优雅线条。",
      "对比明亮辉煌的 A 大调主体与暗涌悲情的转调乐段。"
    ]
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
    "description": "神秘含蓄的 c 小调异域舞曲，稀疏而富有呼吸感的和声线条流淌着淡淡忧愁。",
    "techniqueFocus": [
      "极度细腻克制的微弱音色控制",
      "连绵如歌的内声部与高音对唱",
      "西班牙东方调式的微妙弹性节奏"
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
    "detailedIntro": "《第二西班牙舞曲“东方”》以简洁幽微的笔触描绘出西班牙南部交融着北非摩尔风情的静谧夜色。相较于《安达卢西亚》的浓烈，本曲更显含蓄内敛，缓慢摇曳的和声伴奏衬托出宛若远方低语的忧伤旋律，是锤炼吉他音色微雕与诗意静谧感的上佳之选。",
    "practiceTips": [
      "避免过重的拨弦力度，尽量在 p 与 mp 之间构建精致丰富的色彩层次。",
      "保持低音持续节奏的柔和弹性，让旋律线条仿佛悬停在夜晚微风之中。",
      "在重复句段中细微变化触弦位置，展现如同光线折射般的神秘东方色调。"
    ]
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
    "description": "选自 PDMX CC0 公开库，斯卡拉蒂羽管键琴灵动光彩经吉他转译后散发古朴迷人的巴洛克雅趣。",
    "techniqueFocus": [
      "精致敏捷的 3/8 拍巴洛克小步舞曲",
      "干净清澈的装饰颤音与跨弦对位",
      "双声部独立清晰运音"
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
    "detailedIntro": "斯卡拉蒂的五百余首键盘奏鸣曲中蕴藏着浓厚的伊比利亚吉他音响印记。本首来自 CC0 PDMX 公开乐谱库的《d 小调奏鸣曲 K. 77：小步舞曲》以轻盈敏捷的 3/8 拍与干脆清爽的复调织体，宛若为六根琴弦量身定做一般生动迷人。",
    "practiceTips": [
      "保持干脆灵动的巴洛克颗粒感，避免用过于黏稠的浪漫派连奏模糊声部线条。",
      "留意 3/8 拍轻盈向前的小步舞步弹性，并清晰区分每次声部呼应。",
      "在高把位装饰音处保持左指放松贴弦，确保发音纯净明亮。"
    ]
  },
  {
    "id": "gcl-scarlatti-k11",
    "slug": "scarlatti-sonata-k11-guitar",
    "instrument": "guitar",
    "titleZh": "c 小调/e 小调奏鸣曲 K. 11（L. 352）",
    "titleEn": "Sonata in E Minor, K. 11 (L. 352)",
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
    "description": "斯卡拉蒂极富戏剧性的一首早期巴洛克奏鸣曲，犀利的西班牙节奏冲撞与清亮音阶尽显鬼才气韵。",
    "techniqueFocus": [
      "清晰俐落的快速音阶与交叉声部",
      "二百余处紧凑巴洛克多音和弦",
      "明快稳健的二拍子/四拍子节奏骨力"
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
    "detailedIntro": "被塞戈维亚等多位大师推崇的《奏鸣曲 K. 11》是斯卡拉蒂最具吉他色彩的名篇之一。紧凑饱满的两声部对位融合着西班牙民间吉他的切分扫拨精神，超过两百处清爽利落的双音与多音和弦让整曲充溢着阳光与机智。",
    "practiceTips": [
      "针对高频出现的切分节奏与模进快速跑句，先慢练确保双手精准同步。",
      "右手略偏琴桥拨弦以呼应羽管键琴清澈明快的瞬态颗粒。",
      "把握两段体各自的调性转折，让第二段开篇充满新鲜张力。"
    ]
  },
  {
    "id": "gcl-chopin-prelude-op28-4",
    "slug": "chopin-prelude-op28-no4-guitar",
    "instrument": "guitar",
    "titleZh": "e 小调前奏曲，Op. 28 No. 4（吉他独奏改编）",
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
    "description": "塔雷加挚爱并亲手改编的肖邦名篇，缓缓坠落的半音阶和声织就极致的深沉哀伤。",
    "techniqueFocus": [
      "极度连贯的柱式和弦低音与内声部半音下滑",
      "高音哀鸣旋律的柔和突出",
      "缓慢广板下的长气息强弱塑形"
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
    "detailedIntro": "塔雷加生前对肖邦音乐极为推崇，这首《e 小调前奏曲》Op. 28 No. 4 经吉他演绎后散发出甚至比钢琴更加亲密私密的凄美质感。左手在几乎每拍之间仅以一个半音悄然滑移，内声部如无声叹息般层层坠落，最后在凝重绝望的三个低音和弦中归于永恒沉寂。",
    "practiceTips": [
      "确保每一次半音下行和声转换都圆润无断隙，事先规划共同指以减少换把杂音。",
      "高音旋律虽音符稀疏却承载全部灵魂，请以温厚柔软的触弦使其长久歌唱。",
      "切忌在伴奏和弦上过度加力，仅在高潮爆发前的几小节平稳积聚情绪后再轻柔崩溃。"
    ]
  },
  {
    "id": "gcl-chopin-waltz-op69-2",
    "slug": "chopin-waltz-op69-no2-guitar",
    "instrument": "guitar",
    "titleZh": "b 小调圆舞曲，Op. 69 No. 2（吉他独奏改编）",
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
    "description": "肖邦十九岁写就的伤感青春圆舞曲，典雅忧郁的 b 小调旋律在吉他上流露出非凡温柔。",
    "techniqueFocus": [
      "细腻优雅的浪漫派圆舞曲弹性速度",
      "高把位双音歌唱与三拍子轻柔摆动",
      "小调柔情与大调明媚中段对比"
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
    "detailedIntro": "作于 1829 年的《b 小调圆舞曲》Op. 69 No. 2 充满了年轻肖邦特有的优雅忧伤。转写至吉他之后，原本清脆跳跃的钢琴低音伴奏化为醇厚亲切的尼龙弦共鸣，令每一处迂回哀怨的半音旋律都宛如贴近耳畔的温柔倾诉。",
    "practiceTips": [
      "控制好第二、三拍伴奏和弦轻柔收束，切忌过重拖慢圆舞曲的轻盈叹息。",
      "为主要乐句融入细腻微幅的肖邦式弹性速度（Rubato），但低音根音仍需保有内在稳定秩序。",
      "转为 B 大调/明亮插部时舒展音色，营造青春记忆骤然明媚的动人色彩。"
    ]
  }
];
