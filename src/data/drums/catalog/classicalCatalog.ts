import type { DrumSongCatalogEntry } from '../../../types/drums';

/**
 * Drum accompaniment charts for 8 Classical crossover works paired with synced piano backing.
 */
export const DRUM_CLASSICAL_CATALOG: DrumSongCatalogEntry[] = [
  {
    "id": "drm-cls-canon-in-d",
    "slug": "canon-in-d-drums",
    "instrument": "drums",
    "titleZh": "D 大调卡农（架子鼓配鼓）",
    "titleEn": "Canon in D (Drum Backing)",
    "composer": "帕赫贝尔 Johann Pachelbel",
    "category": "classical",
    "difficulty": 4,
    "difficultyLabel": "4 级",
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
      "labelZh": "无调号（打击乐）",
      "labelEn": "No Key (Percussion)"
    },
    "totalBeats": 408,
    "noteCount": 791,
    "description": "伴随卡农声部逐层叠加而盛开的鼓组编配：静默开篇 → 鼓边 → 踩镲 → 明亮叮叮镲高潮。",
    "techniqueFocus": [
      "渐进式层次构建",
      "古典流行融合",
      "长篇平稳控速"
    ],
    "accentColor": "#eab308",
    "previewNotes": [],
    "scoreUrl": "/drum-scores/drm-cls-canon-in-d.json",
    "backingPianoSongId": "canon-in-d",
    "backingPianoScoreUrl": "/scores/mxl-canon-in-d.json",
    "hasBackingTrack": true,
    "grooveStyle": "巴洛克跨界流行 · Baroque Pop Crossover",
    "kitPieces": [
      "kick",
      "snare",
      "rimshot",
      "hihat-closed",
      "hihat-open",
      "hihat-pedal",
      "tom-mid",
      "tom-floor",
      "crash-left",
      "crash-right",
      "ride"
    ],
    "sourceRepo": "ypwhs/PianoVis",
    "sourceFile": "/scores/mxl-canon-in-d.json",
    "popularityScore": 95,
    "year": "1680",
    "eraOrStyle": "巴洛克跨界 · Baroque Crossover",
    "detailedIntro": "帕赫贝尔《D 大调卡农》那著名的八和弦进行天然适合逐步叠加现代鼓组层次。本谱紧跟站内钢琴谱 408 拍密度递增曲线：最开始的独奏主题保持留白，随变奏展开轻柔引入踩镲与鼓边，最终在辉煌密集的高潮段落绽放明亮叮叮镲与扎实反拍。",
    "practiceTips": [
      "牢记全曲 84 BPM 恒定优雅的脉搏，感受鼓组一点点“长出来”的过程。",
      "前段鼓边保持柔和圆润，不破坏巴洛克和声的清澈线条。",
      "进入高潮时用开放却克制的力度推动气氛，避免变成粗糙的重金属砸击。"
    ]
  },
  {
    "id": "drm-cls-turkish-march",
    "slug": "turkish-march-drums",
    "instrument": "drums",
    "titleZh": "土耳其进行曲（架子鼓配鼓）",
    "titleEn": "Turkish March (Drum Backing)",
    "composer": "莫扎特 Wolfgang Amadeus Mozart",
    "category": "classical",
    "difficulty": 5,
    "difficultyLabel": "5 级",
    "bpm": 102,
    "tempoMarking": "Allegretto",
    "timeSignature": {
      "numerator": 2,
      "denominator": 4
    },
    "pickupBeats": 1,
    "keySignature": {
      "tonic": "C",
      "mode": "major",
      "sharps": 0,
      "labelZh": "无调号（打击乐）",
      "labelEn": "No Key (Percussion)"
    },
    "totalBeats": 256,
    "noteCount": 807,
    "description": "灵感源自奥斯曼禁卫军乐传统，2/4 拍清脆军鼓进行曲与灵动吊镲重音点亮莫扎特名曲。",
    "techniqueFocus": [
      "2/4 进行曲军鼓",
      "短小清脆过门",
      "跨界弹性重音"
    ],
    "accentColor": "#eab308",
    "previewNotes": [],
    "scoreUrl": "/drum-scores/drm-cls-turkish-march.json",
    "backingPianoSongId": "turkish-march",
    "backingPianoScoreUrl": "/scores/mxl-turkish-march.json",
    "hasBackingTrack": true,
    "grooveStyle": "古典军乐跨界 · Classical Military March",
    "kitPieces": [
      "kick",
      "snare",
      "hihat-closed",
      "hihat-pedal",
      "crash-left",
      "crash-right"
    ],
    "sourceRepo": "ypwhs/PianoVis",
    "sourceFile": "/scores/mxl-turkish-march.json",
    "popularityScore": 93,
    "year": "1783",
    "eraOrStyle": "古典主义 · Classical",
    "detailedIntro": "莫扎特在《土耳其进行曲》中原本便模仿了奥斯曼军乐的底鼓、军鼓与镲片音效。这套 2/4 拍 102 BPM 配鼓将这一历史构思彻底实体化：正拍低音底鼓坚定迈步，反拍军鼓干净利落，在土耳其大调回旋段落响起欢快耀眼的吊镲与十六分小军鼓滚奏。",
    "practiceTips": [
      "把握 2/4 拍“强-弱”轻快步伐，避免敲出沉闷拖沓的四拍感。",
      "军鼓反拍干净脆亮，保持与莫扎特右手跳跃装饰音同步。",
      "高潮过渡处的小军鼓十六分短滚奏注意左右手音量均匀。"
    ]
  },
  {
    "id": "drm-cls-fur-elise",
    "slug": "fur-elise-drums",
    "instrument": "drums",
    "titleZh": "致爱丽丝（架子鼓配鼓）",
    "titleEn": "Für Elise (Drum Backing)",
    "composer": "贝多芬 Ludwig van Beethoven",
    "category": "classical",
    "difficulty": 4,
    "difficultyLabel": "4 级",
    "bpm": 60,
    "tempoMarking": "Poco moto",
    "timeSignature": {
      "numerator": 3,
      "denominator": 8
    },
    "pickupBeats": 0.5,
    "keySignature": {
      "tonic": "C",
      "mode": "major",
      "sharps": 0,
      "labelZh": "无调号（打击乐）",
      "labelEn": "No Key (Percussion)"
    },
    "totalBeats": 158,
    "noteCount": 382,
    "description": "罕见的 3/8 拍古典轻伴奏，开头静候著名动机响起，随戏剧性插部渐开叮叮镲与轻巧通鼓。",
    "techniqueFocus": [
      "3/8 复合微拍感",
      "极其克制的弱奏",
      "贝多芬戏剧对比"
    ],
    "accentColor": "#eab308",
    "previewNotes": [],
    "scoreUrl": "/drum-scores/drm-cls-fur-elise.json",
    "backingPianoSongId": "fur-elise",
    "backingPianoScoreUrl": "/scores/mxl-fur-elise.json",
    "hasBackingTrack": true,
    "grooveStyle": "3/8 古典轻盈律动 · Delicate 3/8 Waltz",
    "kitPieces": [
      "kick",
      "snare",
      "rimshot",
      "hihat-closed",
      "crash-left",
      "crash-right",
      "ride"
    ],
    "sourceRepo": "ypwhs/PianoVis",
    "sourceFile": "/scores/mxl-fur-elise.json",
    "popularityScore": 92,
    "year": "1810",
    "eraOrStyle": "古典主义 · Classical",
    "detailedIntro": "为《致爱丽丝》配鼓极考验品味——必须让开篇著名的半音动机安静悬浮。本谱精准契合 3/8 拍与 60 BPM，前两小节安静留白，主段轻点细腻闭镲和偶发底鼓，当进入激昂的大调与紧张小调插部时再温柔切换叮叮镲与鼓边。",
    "practiceTips": [
      "用“一拍三连”般的轻盈摇摆感数好每个 3/8 小节，保持圆润流畅。",
      "全曲大部分时间控制力度极轻，避免粗暴盖过贝多芬的精致旋律。",
      "在紧张的小调转折处稍微加深踏板与鼓边分量，呼应和声冲突。"
    ]
  },
  {
    "id": "drm-cls-strauss-radetzky",
    "slug": "radetzky-march-drums",
    "instrument": "drums",
    "titleZh": "拉德斯基进行曲（架子鼓配鼓）",
    "titleEn": "Radetzky March (Drum Backing)",
    "composer": "老约翰·施特劳斯 Johann Strauss I",
    "category": "classical",
    "difficulty": 6,
    "difficultyLabel": "6 级",
    "bpm": 201,
    "tempoMarking": "Tempo di marcia",
    "timeSignature": {
      "numerator": 2,
      "denominator": 4
    },
    "pickupBeats": 1.3,
    "keySignature": {
      "tonic": "C",
      "mode": "major",
      "sharps": 0,
      "labelZh": "无调号（打击乐）",
      "labelEn": "No Key (Percussion)"
    },
    "totalBeats": 587,
    "noteCount": 1742,
    "description": "201 BPM 维也纳新年音乐会级狂欢进行曲，利落军鼓、底鼓与喜庆吊镲点燃全场节奏。",
    "techniqueFocus": [
      "201 BPM 轻快进行曲",
      "强弱拍欢庆对比",
      "耐力与清晰军鼓"
    ],
    "accentColor": "#eab308",
    "previewNotes": [],
    "scoreUrl": "/drum-scores/drm-cls-strauss-radetzky.json",
    "backingPianoSongId": "cls-strauss-radetzky",
    "backingPianoScoreUrl": "/scores/cls-strauss-radetzky.json",
    "hasBackingTrack": true,
    "grooveStyle": "维也纳庆典进行曲 · Viennese Concert March",
    "kitPieces": [
      "kick",
      "snare",
      "hihat-closed",
      "hihat-pedal",
      "crash-left",
      "crash-right"
    ],
    "sourceRepo": "ypwhs/PianoVis",
    "sourceFile": "/scores/cls-strauss-radetzky.json",
    "popularityScore": 91,
    "year": "1848",
    "eraOrStyle": "浪漫主义进行曲 · Romantic March",
    "detailedIntro": "每年维也纳新年音乐会压轴曲《拉德斯基进行曲》天生为全场拍手互动而生。虽然标注 201 BPM 的快速 2/4 拍，但听感如约 100 BPM 般昂扬欢快。本谱全长 587 拍，紧贴钢琴低音与强拍重音，挥洒出喜气洋洋的军乐现场感。",
    "practiceTips": [
      "把每两拍视作一个整体“咚-啪”律动，心态更轻松也不易紧张跑拍。",
      "强段与弱段鲜明对比，模仿音乐厅里指挥示意观众轻拍与齐拍的乐趣。",
      "长时间保持 201 BPM 轻巧弹棒，避免手腕过度紧绷。"
    ]
  },
  {
    "id": "drm-cls-the-entertainer",
    "slug": "the-entertainer-drums",
    "instrument": "drums",
    "titleZh": "演艺人（架子鼓配鼓）",
    "titleEn": "The Entertainer (Drum Backing)",
    "composer": "斯科特·乔普林 Scott Joplin",
    "category": "classical",
    "difficulty": 5,
    "difficultyLabel": "5 级",
    "bpm": 66,
    "tempoMarking": "Not fast (Ragtime)",
    "timeSignature": {
      "numerator": 2,
      "denominator": 4
    },
    "keySignature": {
      "tonic": "C",
      "mode": "major",
      "sharps": 0,
      "labelZh": "无调号（打击乐）",
      "labelEn": "No Key (Percussion)"
    },
    "totalBeats": 184,
    "noteCount": 595,
    "description": "充满幽默感的 2/4 拉格泰姆律动，俏皮反拍开镲与鼓边点缀宛如默片剧场伴奏。",
    "techniqueFocus": [
      "拉格泰姆 2/4 弹性",
      "俏皮开镲点缀",
      "清晰切分同步"
    ],
    "accentColor": "#eab308",
    "previewNotes": [],
    "scoreUrl": "/drum-scores/drm-cls-the-entertainer.json",
    "backingPianoSongId": "the-entertainer",
    "backingPianoScoreUrl": "/scores/mxl-the-entertainer.json",
    "hasBackingTrack": true,
    "grooveStyle": "复古拉格泰姆 · Classic Ragtime 2/4",
    "kitPieces": [
      "kick",
      "snare",
      "rimshot",
      "hihat-closed",
      "hihat-open",
      "tom-high",
      "tom-mid",
      "tom-floor",
      "crash-left",
      "crash-right",
      "ride"
    ],
    "sourceRepo": "ypwhs/PianoVis",
    "sourceFile": "/scores/mxl-the-entertainer.json",
    "popularityScore": 90,
    "year": "1902",
    "eraOrStyle": "拉格泰姆 · Ragtime",
    "detailedIntro": "斯科特·乔普林的《演艺人》洋溢着二十世纪初剧院拉格泰姆的优雅诙谐。本谱在 66 BPM 的 2/4 拍中保持松弛清脆的摇摆弹性，轻巧踩镲与鼓边、军鼓交替呼应钢琴切分重音，时不时绽放一抹俏皮的开镲音色。",
    "practiceTips": [
      "遵循乔普林“不要过快”的叮嘱，把优雅俏皮的节奏弹性打出来。",
      "反拍偶发的开镲要短促明亮，像默片喜剧里恰到好处的笑点。",
      "细听钢琴左手低音交替进行，让底鼓与它形成愉快对话。"
    ]
  },
  {
    "id": "drm-cls-vivaldi-summer",
    "slug": "vivaldi-summer-drums",
    "instrument": "drums",
    "titleZh": "维瓦尔第《夏》（架子鼓配鼓）",
    "titleEn": "Vivaldi Summer Presto (Drum Backing)",
    "composer": "维瓦尔第 Antonio Vivaldi",
    "category": "classical",
    "difficulty": 8,
    "difficultyLabel": "8 级",
    "bpm": 150,
    "tempoMarking": "Presto",
    "timeSignature": {
      "numerator": 3,
      "denominator": 4
    },
    "keySignature": {
      "tonic": "C",
      "mode": "major",
      "sharps": 0,
      "labelZh": "无调号（打击乐）",
      "labelEn": "No Key (Percussion)"
    },
    "totalBeats": 390,
    "noteCount": 918,
    "description": "150 BPM 三拍子风暴疾驰！狂烈通鼓雷鸣与锋利镲帽复刻夏日暴雨雷霆万钧。",
    "techniqueFocus": [
      "高速 3/4 风暴律动",
      "雷霆通鼓连击",
      "极端能量推进"
    ],
    "accentColor": "#eab308",
    "previewNotes": [],
    "scoreUrl": "/drum-scores/drm-cls-vivaldi-summer.json",
    "backingPianoSongId": "cls-vivaldi-summer",
    "backingPianoScoreUrl": "/scores/cls-vivaldi-summer.json",
    "hasBackingTrack": true,
    "grooveStyle": "巴洛克风暴金属 · Baroque Storm Rock 3/4",
    "kitPieces": [
      "kick",
      "snare",
      "hihat-open",
      "tom-high",
      "tom-mid",
      "tom-floor",
      "crash-left",
      "crash-right",
      "ride-bell"
    ],
    "sourceRepo": "ypwhs/PianoVis",
    "sourceFile": "/scores/cls-vivaldi-summer.json",
    "popularityScore": 93,
    "year": "1725",
    "eraOrStyle": "巴洛克跨界 · Baroque Crossover",
    "detailedIntro": "维瓦尔第《夏》第三乐章急板被誉为“最早的金属乐章”，本身便充满雷霆暴雨般的毁灭张力。本谱以 150 BPM 三拍子编排厚重雷鸣般的落地通鼓、急促军鼓滚奏与锋利叮叮镲帽，将巴洛克急板化作畅快淋漓的跨界风暴。",
    "practiceTips": [
      "将高速三拍子视作滚滚向前的海浪重音（强-弱-弱），切忌碎成零散单点。",
      "风暴过渡段的高中低通鼓滚奏注重层次连贯，营造雷电劈落之感。",
      "高潮段保持充足耐力，先慢速跑顺 390 拍结构后再冲刺原速。"
    ]
  },
  {
    "id": "drm-cls-wedding-march",
    "slug": "wedding-march-drums",
    "instrument": "drums",
    "titleZh": "婚礼进行曲（架子鼓配鼓）",
    "titleEn": "Wedding March (Drum Backing)",
    "composer": "门德尔松 Felix Mendelssohn",
    "category": "classical",
    "difficulty": 5,
    "difficultyLabel": "5 级",
    "bpm": 96,
    "tempoMarking": "Tempo di marcia",
    "timeSignature": {
      "numerator": 4,
      "denominator": 4
    },
    "pickupBeats": 2.3,
    "keySignature": {
      "tonic": "C",
      "mode": "major",
      "sharps": 0,
      "labelZh": "无调号（打击乐）",
      "labelEn": "No Key (Percussion)"
    },
    "totalBeats": 210,
    "noteCount": 626,
    "description": "庄严璀璨的 96 BPM 仪式鼓组，礼炮般军鼓滚奏与宏大吊镲迎合华丽铜管开篇。",
    "techniqueFocus": [
      "庄严仪式军鼓滚奏",
      "宽广吊镲齐奏",
      "盛大庆典节拍"
    ],
    "accentColor": "#eab308",
    "previewNotes": [],
    "scoreUrl": "/drum-scores/drm-cls-wedding-march.json",
    "backingPianoSongId": "cls-mendel-wedding-march",
    "backingPianoScoreUrl": "/scores/cls-mendel-wedding-march.json",
    "hasBackingTrack": true,
    "grooveStyle": "庆典仪式进行曲 · Ceremonial Processional",
    "kitPieces": [
      "kick",
      "snare",
      "rimshot",
      "hihat-closed",
      "hihat-open",
      "hihat-pedal",
      "tom-floor",
      "crash-left",
      "crash-right",
      "ride"
    ],
    "sourceRepo": "ypwhs/PianoVis",
    "sourceFile": "/scores/cls-mendel-wedding-march.json",
    "popularityScore": 90,
    "year": "1842",
    "eraOrStyle": "浪漫主义进行曲 · Romantic March",
    "detailedIntro": "门德尔松《仲夏夜之梦》婚礼进行曲以辉煌庄严的小号三连音号角闻名于世。这套 96 BPM 配鼓以典礼感十足的军鼓小滚奏和稳重大气的四拍底鼓奠定宏伟基调，高潮处宽阔的交替吊镲更令整个礼堂般的声音画面熠熠生辉。",
    "practiceTips": [
      "开篇号角式弱起后第一拍务必稳健庄严，带出宏阔仪式感。",
      "过门处的军鼓十六分滚奏保持饱满均匀，如同迎宾鼓阵般大气。",
      "吊镲齐奏留意不要打得过于刺耳尖锐，追求温暖辉煌的金属延音。"
    ]
  },
  {
    "id": "drm-cls-blue-danube",
    "slug": "blue-danube-drums",
    "instrument": "drums",
    "titleZh": "蓝色多瑙河（架子鼓配鼓）",
    "titleEn": "The Blue Danube Waltz (Drum Backing)",
    "composer": "小约翰·施特劳斯 Johann Strauss II",
    "category": "classical",
    "difficulty": 3,
    "difficultyLabel": "3 级",
    "bpm": 120,
    "tempoMarking": "Tempo di valse",
    "timeSignature": {
      "numerator": 3,
      "denominator": 4
    },
    "pickupBeats": 2,
    "keySignature": {
      "tonic": "C",
      "mode": "major",
      "sharps": 0,
      "labelZh": "无调号（打击乐）",
      "labelEn": "No Key (Percussion)"
    },
    "totalBeats": 96,
    "noteCount": 206,
    "description": "优雅流畅的 120 BPM 三拍子圆舞曲鼓谱，轻盈“咚-嚓-嚓”舞步伴随柔和叮叮镲旋舞。",
    "techniqueFocus": [
      "标准 3/4 圆舞曲感",
      "轻巧优雅舞步",
      "柔和叮叮镲控制"
    ],
    "accentColor": "#eab308",
    "previewNotes": [],
    "scoreUrl": "/drum-scores/drm-cls-blue-danube.json",
    "backingPianoSongId": "cls-strauss-blue-danube",
    "backingPianoScoreUrl": "/scores/cls-strauss-blue-danube.json",
    "hasBackingTrack": true,
    "grooveStyle": "维也纳圆舞曲 · Viennese Waltz 3/4",
    "kitPieces": [
      "kick",
      "snare",
      "rimshot",
      "hihat-closed",
      "hihat-pedal",
      "tom-mid",
      "tom-floor",
      "crash-left",
      "crash-right",
      "ride"
    ],
    "sourceRepo": "ypwhs/PianoVis",
    "sourceFile": "/scores/cls-strauss-blue-danube.json",
    "popularityScore": 91,
    "year": "1866",
    "eraOrStyle": "浪漫主义圆舞曲 · Romantic Waltz",
    "detailedIntro": "《蓝色多瑙河》是维也纳圆舞曲最浪漫的化身。全曲 96 拍紧凑典雅，本谱以经典的“咚-嚓-嚓”三拍律动为主轴：第一拍轻沉底鼓托起舞步，二、三拍用轻柔鼓边和清透叮叮镲或踩镲轻轻托举，让整个鼓组仿佛在金色大厅中翩翩起舞。",
    "practiceTips": [
      "把第二拍稍微弹起一点点，体验地道维也纳圆舞曲的微醺摇曳感。",
      "保持整体音量轻盈通透，让钢琴三和弦分解流畅绽放。",
      "非常适合入门至中级鼓手建立稳健优雅的三拍子肌肉记忆。"
    ]
  }
];
