import type { ViolinSongCatalogEntry } from '../../../types/violin';

/**
 * Exact upstream repository + file provenance for every beginner, Suzuki-tier,
 * and world folk/fiddle violin score in `VIOLIN_BEGINNER_CATALOG`.
 */
export const VIOLIN_BEGINNER_SOURCE_FILES: Readonly<Record<string, string>> = {
  "vbg-twinkle-variations": "crescendoacademyec/inicio/Transcripciones/Violin School/Volumen_01/01_Twinkle_Twinkle_Little_Star_Variations.musicxml",
  "vbg-lightly-row": "crescendoacademyec/inicio/Transcripciones/Violin School/Volumen_01/02_Lightly_Row.musicxml",
  "vbg-song-of-the-wind": "crescendoacademyec/inicio/Transcripciones/Violin School/Volumen_01/03_Song_of_the_Wind.musicxml",
  "vbg-go-tell-aunt-rhody": "crescendoacademyec/inicio/Transcripciones/Violin School/Volumen_01/04_Go_Tell_Aunt_Rhody.musicxml",
  "vbg-o-come-little-children": "crescendoacademyec/inicio/Transcripciones/Violin School/Volumen_01/05_O_Come_Little_Children.musicxml",
  "vbg-may-song": "crescendoacademyec/inicio/Transcripciones/Violin School/Volumen_01/06_May_Song.musicxml",
  "vbg-beethoven-ode-to-joy": "DIYgod/fiddlehead-library/scores/melodies/ode-to-joy.abc",
  "vbg-long-long-ago": "crescendoacademyec/inicio/Transcripciones/Violin School/Volumen_02/04_Long_Long_Ago.musicxml",
  "vbg-schumann-happy-farmer": "crescendoacademyec/inicio/Transcripciones/Violin School/Volumen_01/16_The_Happy_Farmer.musicxml",
  "vbg-bach-minuet-in-g": "MutopiaProject/ftp/BachJS/BWVAnh114/anna-magdalena-114-115-116/anna-magdalena-114-115-116_alto.mid",
  "vbg-bach-minuet-anh115": "MutopiaProject/ftp/BachJS/BWVAnh114/anna-magdalena-114-115-116/anna-magdalena-114-115-116_alto-1.mid",
  "vbg-bach-minuet-anh116": "MutopiaProject/ftp/BachJS/BWVAnh114/anna-magdalena-114-115-116/anna-magdalena-114-115-116_alto-2.mid",
  "vbg-bach-musette-anh126": "crescendoacademyec/inicio/Transcripciones/Violin School/Volumen_02/02_Musette.musicxml",
  "vbg-gossec-gavotte": "baobach/abc_search/database/abc/QmPRynGaBAwTWL3TSvKHrsKfai2N34Bg3uppFbNjoahZru.abc",
  "vbg-handel-judas-maccabaeus": "crescendoacademyec/inicio/Transcripciones/Violin School/Volumen_02/01_Chorus_from_Judas_Maccabaeus.musicxml",
  "vbg-weber-hunters-chorus": "baobach/abc_search/database/abc/QmRSeB7i4oDDDroFo3t9mVSg5BCfVdgeifdjMWaaUdhAo4.abc",
  "vbg-brahms-lullaby": "crescendoacademyec/inicio/Transcripciones/Violin School/Volumen_04/03b_Lullaby.musicxml",
  "vbg-brahms-waltz-op39": "crescendoacademyec/inicio/Transcripciones/Violin School/Volumen_02/05_Waltz.musicxml",
  "vbg-handel-bourree-hwv363b": "baobach/abc_search/database/abc/QmQTTy7qJUQkYWktvDo9egTdnNtoCXzQFtun7wenjviiDE.abc",
  "vbg-schumann-two-grenadiers": "crescendoacademyec/inicio/Transcripciones/Violin School/Volumen_02/07_The_Two_Grenadiers.musicxml",
  "vbg-paganini-witches-dance": "crescendoacademyec/inicio/Transcripciones/Violin School/Volumen_02/08_Theme_from_Witches_Dance.musicxml",
  "vbg-lully-gavotte": "crescendoacademyec/inicio/Transcripciones/Violin School/Volumen_02/10_Gavotte.musicxml",
  "vbg-beethoven-minuet-woo10": "baobach/abc_search/database/abc/QmdSH297g4ucXXWPUJcFSbh4Tpx2otYYbifkyJ4VnpMwkR.abc",
  "vbg-boccherini-minuet": "crescendoacademyec/inicio/Transcripciones/Violin School/Volumen_02/12_Minuet.musicxml",
  "vbg-martini-gavotte": "MutopiaProject/ftp/MartiniGB/Gavotte/Gavotte.mid",
  "vbg-bach-gavotte-gm": "crescendoacademyec/inicio/Transcripciones/Violin School/Volumen_03/03_Gavotte_in_G_Minor.musicxml",
  "vbg-dvorak-humoresque": "crescendoacademyec/inicio/Transcripciones/Violin School/Volumen_03/04_Humoresque.musicxml",
  "vbg-becker-gavotte-gm": "crescendoacademyec/inicio/Transcripciones/Violin School/Volumen_03/05_Gavotte.musicxml",
  "vbg-bach-gavotte-d": "crescendoacademyec/inicio/Transcripciones/Violin School/Volumen_03/06_Gavotte_in_D_Major_I_and_II.musicxml",
  "vbg-bach-bourree-g": "crescendoacademyec/inicio/Transcripciones/Violin School/Volumen_03/07_Bourree.musicxml",
  "vbg-rieding-op35-1": "MutopiaProject/ftp/RiedingO/O35/rieding_opus_35/rieding_opus_35_violin_score.mid",
  "vbg-rieding-op35-3": "MutopiaProject/ftp/RiedingO/O35/rieding_opus_35/rieding_opus_35_violin_score-2.mid",
  "vbg-amazing-grace": "baobach/abc_search/database/abc/QmPuNLPp9QQRgwASkgB4uVUcdLtZHxnd5DcR6xuJJ7rCQc.abc",
  "vbg-greensleeves": "MutopiaProject/ftp/Anonymous/division-violin-two-27/division-violin-two-27.mid",
  "vbg-auld-lang-syne": "baobach/abc_search/database/abc/QmPD9f1HqsgapM5ryVgwXU5fx96S1iD19DGGe5rmSFbtVm.abc",
  "vbg-scarborough-fair": "syntithenai/abc2book/abcresources/jc/abc_tune_jc_201334340.abc",
  "vbg-londonderry-air": "syntithenai/abc2book/abcresources/jc/abc_tune_jc_201266888.abc",
  "vbg-mo-li-hua": "cuthbertLab/music21/music21/corpus/essenFolksong/han1.abc",
  "vbg-sakura": "MutopiaProject/ftp/Traditional/JPM037-Sakura-Miyotote/JPM037-Sakura-Miyotote.mid",
  "vbg-song-bie": "DIYgod/fiddlehead-library/scores/melodies/farewell.abc",
  "vbg-sally-gardens": "jukedeck/nottingham-dataset/ABC_cleaned/reelsr-t.abc",
  "vbg-irish-washerwoman": "cuthbertLab/music21/music21/corpus/ryansMammoth/IrishWashWomanJig.abc",
  "vbg-swallowtail-jig": "cuthbertLab/music21/music21/corpus/ryansMammoth/SwallowTailJig.abc",
  "vbg-kesh-jig": "syntithenai/abc2book/abcresources/jc/abc_tune_jc_201214889.abc",
  "vbg-soldiers-joy": "cuthbertLab/music21/music21/corpus/ryansMammoth/SoldiersJoy.abc",
  "vbg-arkansas-traveler": "cuthbertLab/music21/music21/corpus/ryansMammoth/ArkansasTravellerReel.abc",
  "vbg-masons-apron": "Bill-Gray/abc/contra3.abc",
  "vbg-drowsy-maggie": "cuthbertLab/music21/music21/corpus/oneills1850/1376-1475.abc",
  "vbg-turkey-in-the-straw": "jukedeck/nottingham-dataset/ABC_cleaned/reelsr-t.abc",
  "vbg-sailors-hornpipe": "cuthbertLab/music21/music21/corpus/oneills1850/1556-1624.abc",
  "vbg-ocarolan-concerto": "cuthbertLab/music21/music21/corpus/oneills1850/0626-0700.abc",
  "vbg-red-apple-rag": "MutopiaProject/ftp/Traditional/RedAppleRag/RedAppleRag.mid",
  "vbg-weber-country-dance": "crescendoacademyec/inicio/Transcripciones/Violin School/Volumen_05/04_Country_Dance.musicxml",
  "vbg-dittersdorf-german-dance": "crescendoacademyec/inicio/Transcripciones/Violin School/Volumen_05/05_German_Dance.musicxml",
  "vbg-haste-to-the-wedding": "cuthbertLab/music21/music21/corpus/ryansMammoth/HasteToTheWeddingJig.abc",
  "vbg-devils-dream": "cuthbertLab/music21/music21/corpus/ryansMammoth/DevilsDreamReel.abc",
  "vbg-harvest-home-hornpipe": "cuthbertLab/music21/music21/corpus/oneills1850/1556-1624.abc",
  "vbg-flowers-of-edinburgh": "cuthbertLab/music21/music21/corpus/ryansMammoth/FlowersOfEdinburgReel.abc",
  "vbg-rieding-op35-2": "MutopiaProject/ftp/RiedingO/O35/rieding_opus_35/rieding_opus_35_violin_score-1.mid",
  "vbg-fairy-dance": "Bill-Gray/abc/contra3.abc"
};

export const VIOLIN_BEGINNER_CATALOG: ViolinSongCatalogEntry[] = [
  {
    "id": "vbg-twinkle-variations",
    "slug": "twinkle-variations-violin",
    "instrument": "violin",
    "titleZh": "小星星主题与变奏",
    "titleEn": "Twinkle, Twinkle, Little Star Variations",
    "composer": "法国传统民谣 / 莫扎特变奏主题 Traditional French / W. A. Mozart",
    "category": "beginner",
    "difficulty": 1,
    "difficultyLabel": "1 级",
    "bpm": 92,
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
    "totalBeats": 240,
    "noteCount": 594,
    "description": "法国传统民谣主题及五段节奏变奏，A 大调 4/4 拍，全部在 A 弦与 E 弦第一把位演奏。",
    "techniqueFocus": [
      "第一把位音准",
      "中弓短分弓",
      "空弦换弦"
    ],
    "accentColor": "#f59e0b",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vbg-twinkle-variations.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "crescendoacademyec/inicio",
    "popularityScore": 99,
    "names": {
      "officialZh": "小星星主题与变奏",
      "officialEn": "Twinkle, Twinkle, Little Star Variations",
      "original": "Ah! vous dirai-je, maman",
      "originalLang": "French",
      "catalogOpus": "K. 265 Theme & Violin Variations"
    },
    "year": "1761 / ca. 1781",
    "eraOrStyle": "小提琴启蒙经典 · Violin Foundation & Variations",
    "detailedIntro": "旋律源自 18 世纪法国歌曲《妈妈请听我说》（Ah! vous dirai-je, maman），莫扎特曾以此写出 K. 265 变奏曲。本谱为 A 大调第一把位小提琴启蒙版，共 240 拍、594 个音符，先依次练习五组节奏变奏，再演奏四分音符主题。",
    "practiceTips": [
      "A 大调在 A 弦与 E 弦上食指与中指隔全音、中指与无名指紧贴，按弦时保持左手拇指与虎口松弛。",
      "前五段节奏变奏保持在琴弓中段平衡点附近，用前臂和手腕带动短分弓，避免整条大臂僵硬发力。",
      "从 A 弦三指 D5 换至 E 弦空弦时，先轻微调整右手肘高度再起弓。"
    ]
  },
  {
    "id": "vbg-lightly-row",
    "slug": "lightly-row-suzuki-violin",
    "instrument": "violin",
    "titleZh": "小划船曲（小小汉斯）",
    "titleEn": "Lightly Row (Hänschen klein)",
    "composer": "德国传统民谣 Traditional German",
    "category": "beginner",
    "difficulty": 1,
    "difficultyLabel": "1 级",
    "bpm": 96,
    "tempoMarking": "Moderato",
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
    "totalBeats": 64,
    "noteCount": 57,
    "description": "19 世纪德国童谣《小小汉斯》，A 大调 2/2 拍，练习三度跳进落指与二分音符匀弓。",
    "techniqueFocus": [
      "跨弦预按指",
      "二分音符匀弓",
      "独立落指音准"
    ],
    "accentColor": "#38bdf8",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vbg-lightly-row.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "crescendoacademyec/inicio",
    "popularityScore": 91,
    "names": {
      "officialZh": "小划船曲",
      "officialEn": "Lightly Row",
      "original": "Hänschen klein",
      "originalLang": "German"
    },
    "year": "19th Century",
    "eraOrStyle": "德国传统童谣 · First-Position Folk Song",
    "detailedIntro": "改编自 19 世纪德国传统童谣《小小汉斯》（Hänschen klein）。本谱采用 A 大调 2/2 拍，共 16 小节、57 个音符，开头由 E 弦空弦直接跳至 A 弦二指 C♯5，适合练习脱离纯级进后的独立落指与长短音弓速分配。",
    "practiceTips": [
      "第一小节拉响 E 弦空弦时，左手二指提前悬停在 A 弦 C♯5 位置上方，做到换弦时指先到位。",
      "句尾二分音符的弓速放慢到四分音符的一半，保持弓毛均匀贴弦。",
      "同音反复乐句中指尖垂直立于指板，使连续的 B4 与 C♯5 音色一致。"
    ]
  },
  {
    "id": "vbg-song-of-the-wind",
    "slug": "song-of-the-wind-suzuki-violin",
    "instrument": "violin",
    "titleZh": "风之歌",
    "titleEn": "Song of the Wind",
    "composer": "德国传统民谣 Traditional German",
    "category": "beginner",
    "difficulty": 1,
    "difficultyLabel": "1 级",
    "bpm": 100,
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
    "totalBeats": 27,
    "noteCount": 46,
    "description": "德国民谣《狐狸你偷了鹅》，A 大调 2/4 拍，练习跨弦五度跳跃与休止符回弓。",
    "techniqueFocus": [
      "同指跨弦跳跃",
      "休止符圆弧回弓",
      "短分弓弹性"
    ],
    "accentColor": "#34d399",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vbg-song-of-the-wind.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "crescendoacademyec/inicio",
    "popularityScore": 87,
    "names": {
      "officialZh": "风之歌",
      "officialEn": "Song of the Wind",
      "original": "Fuchs, du hast die Gans gestohlen",
      "originalLang": "German"
    },
    "year": "1824",
    "eraOrStyle": "德国民间歌谣 · Staccato & Bow Retake Study",
    "detailedIntro": "曲调出自 1824 年整理的德国民歌《狐狸，你偷了鹅》（Fuchs, du hast die Gans gestohlen）。本谱为 A 大调 2/4 拍、46 个音符，包含 A 弦与 E 弦三指之间的五度跳跃，以及句末四分休止符上的提弓回弓动作。",
    "practiceTips": [
      "在 A 弦三指 D5 与 E 弦三指 A5 之间交替时，干净提指翻越，不要平躺同时压住两根弦。",
      "四分休止符期间顺着下弓惯性划小圆弧回到中下弓，下一句落弓前先轻贴琴弦再拉响。",
      "开头连续八分音符上行时保持指距稳定，避免三指 D5 按偏高。"
    ]
  },
  {
    "id": "vbg-go-tell-aunt-rhody",
    "slug": "go-tell-aunt-rhody-suzuki-violin",
    "instrument": "violin",
    "titleZh": "告诉罗迪阿姨",
    "titleEn": "Go Tell Aunt Rhody",
    "composer": "让-雅克·卢梭 / 欧美传统民谣 J.-J. Rousseau / Traditional",
    "category": "beginner",
    "difficulty": 1,
    "difficultyLabel": "1 级",
    "bpm": 88,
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
    "totalBeats": 48,
    "noteCount": 58,
    "description": "源自卢梭 1752 年歌剧《乡村卜者》的民谣，A 大调 4/4 拍，侧重连贯换弓与长音。",
    "techniqueFocus": [
      "连贯换弓控制",
      "高音下行换弦",
      "长音匀弓贴弦"
    ],
    "accentColor": "#fb923c",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vbg-go-tell-aunt-rhody.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "crescendoacademyec/inicio",
    "popularityScore": 89,
    "names": {
      "officialZh": "告诉罗迪阿姨",
      "officialEn": "Go Tell Aunt Rhody",
      "original": "Pantomime (Le Devin du village)",
      "originalLang": "French"
    },
    "year": "1752",
    "eraOrStyle": "十八世纪歌剧咏叹调民谣化 · Cantabile Bowing",
    "detailedIntro": "《告诉罗迪阿姨》的曲调源于让-雅克·卢梭 1752 年首演的喜歌剧《乡村卜者》（Le Devin du village）。本谱为 A 大调 4/4 拍、共 12 小节的再现三段体（ABA），首尾围绕 A 弦 C♯5 展开，中段升至 E 弦 F♯5 后级进下行。",
    "practiceTips": [
      "拉奏时让弓毛平稳贴住琴弦，尽量缩短换弓停顿，使四分音符与二分音符连成顺畅长句。",
      "第五小节进入 E 弦一指 F♯5 时，注意食指位置准确，不要受空弦影响按偏高。",
      "每句句尾的二分音符保持弓速均匀直到最后一拍，不要提前松掉弓压。"
    ]
  },
  {
    "id": "vbg-o-come-little-children",
    "slug": "o-come-little-children-suzuki-violin",
    "instrument": "violin",
    "titleZh": "来吧，孩子们",
    "titleEn": "O Come, Little Children (Ihr Kinderlein, kommet)",
    "composer": "约翰·亚伯拉罕·彼得·舒尔茨 J. A. P. Schulz",
    "category": "beginner",
    "difficulty": 1,
    "difficultyLabel": "1 级",
    "bpm": 84,
    "tempoMarking": "Andante",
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
    "pickupBeats": 0.5,
    "totalBeats": 32,
    "noteCount": 44,
    "description": "舒尔茨 1794 年创作的德国歌曲，A 大调 2/4 拍，重点练习上弓弱起与弓段分配。",
    "techniqueFocus": [
      "上弓弱起起奏",
      "弓段长度分配",
      "弱拍呼吸控制"
    ],
    "accentColor": "#a78bfa",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vbg-o-come-little-children.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "crescendoacademyec/inicio",
    "popularityScore": 84,
    "names": {
      "officialZh": "来吧，孩子们",
      "officialEn": "O Come, Little Children",
      "original": "Ihr Kinderlein, kommet",
      "originalLang": "German"
    },
    "year": "1794",
    "eraOrStyle": "德国古典艺术民歌 · Up-Bow Pickup Study",
    "detailedIntro": "由德国作曲家约翰·亚伯拉罕·彼得·舒尔茨于 1794 年创作，原名《Ihr Kinderlein, kommet》。本谱为 A 大调 2/4 拍、含半拍弱起，共 44 个音符，每句均以上弓八分音符弱起切入，适合初学者建立稳定的弓段循环。",
    "practiceTips": [
      "弱起八分音符 E5 从上半弓轻轻上弓进入，只用约四分之一弓长，留出空间给下一小节强拍。",
      "四分音符与八分音符交替时，四分音符用弓稍长、八分音符减半，避免弓位一路滑向弓尖。",
      "第十三小节上行至 E 弦三指 A5 时适当增加弓速，再平稳级进落回主音。"
    ]
  },
  {
    "id": "vbg-may-song",
    "slug": "may-song-suzuki-violin",
    "instrument": "violin",
    "titleZh": "五月之歌",
    "titleEn": "May Song (Alle Vögel sind schon da)",
    "composer": "德国传统民谣 Traditional German",
    "category": "beginner",
    "difficulty": 1,
    "difficultyLabel": "1 级",
    "bpm": 96,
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
    "totalBeats": 48,
    "noteCount": 44,
    "description": "德国传统春歌，A 大调 4/4 拍，开篇为主三和弦分解琶音并加入附点节奏。",
    "techniqueFocus": [
      "主三和弦琶音",
      "附点节奏配弓",
      "跨弦平面过渡"
    ],
    "accentColor": "#4ade80",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vbg-may-song.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "crescendoacademyec/inicio",
    "popularityScore": 86,
    "names": {
      "officialZh": "五月之歌",
      "officialEn": "May Song",
      "original": "Alle Vögel sind schon da",
      "originalLang": "German"
    },
    "year": "18th Century / 1835",
    "eraOrStyle": "德国迎春民歌 · Arpeggio & Dotted Rhythm",
    "detailedIntro": "源自德国民歌《百鸟归来》（Alle Vögel sind schon da，1835 年配词）。本谱为 A 大调 4/4 拍、44 个音符，第一小节使用跨越 A、E 两弦的 A 大调主三和弦琶音，第二小节出现附点四分音符接八分音符的节奏型。",
    "practiceTips": [
      "第一小节拉奏 A4–C♯5–E5–A5 琶音时，二指按住 C♯5 后可暂留指板作为支点，方便三指找准 E 弦 A5。",
      "第二小节附点四分音符后接八分音符时，短音用弓相应缩小，不要猛抽回整根弓导致重音偏硬。",
      "中段在 E 弦与 A 弦间反复切换时，手腕放松并跟随前臂小幅调整角度。"
    ]
  },
  {
    "id": "vbg-beethoven-ode-to-joy",
    "slug": "beethoven-ode-to-joy-violin",
    "instrument": "violin",
    "titleZh": "欢乐颂（Ode to Joy）",
    "titleEn": "Ode to Joy",
    "composer": "路德维希·凡·贝多芬 Ludwig van Beethoven",
    "category": "beginner",
    "difficulty": 1,
    "difficultyLabel": "1 级",
    "bpm": 104,
    "tempoMarking": "Allegro assai",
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
    "totalBeats": 64,
    "noteCount": 62,
    "description": "贝多芬《第九交响曲》终乐章主题，D 大调 4/4 拍，主要在 D 弦中低音区演奏。",
    "techniqueFocus": [
      "D 弦饱满发音",
      "附点节奏呼吸",
      "G 弦低音换弦"
    ],
    "accentColor": "#eab308",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vbg-beethoven-ode-to-joy.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "DIYgod/fiddlehead-library",
    "popularityScore": 98,
    "names": {
      "officialZh": "欢乐颂",
      "officialEn": "Ode to Joy (Symphony No. 9, Op. 125)",
      "original": "An die Freude",
      "originalLang": "German",
      "catalogOpus": "Op. 125, IV"
    },
    "year": "1824",
    "eraOrStyle": "维也纳古典交响圣咏 · Symphonic Anthem",
    "detailedIntro": "选自贝多芬 1824 年首演的《d 小调第九交响曲》（Op. 125）终乐章。本谱采自开源曲库 DIYgod/fiddlehead-library，定于 D 大调 4/4 拍第一把位，共 62 个音符，主体在 D 弦演奏，第十二小节下行至 G 弦一指属音 A3。",
    "practiceTips": [
      "D 弦较粗，拉奏时右手大臂比在 A 弦时略微抬高，用自然手臂重量带动琴弦振动。",
      "第四、八、十六小节的附点四分音符接八分音符时，提前留好弓段，让句尾二分音符保持平稳。",
      "第十二小节落向 G 弦一指 A3 时提前微抬右肘，并与空弦 A4 核对纯八度音准。"
    ]
  },
  {
    "id": "vbg-long-long-ago",
    "slug": "long-long-ago-suzuki-violin",
    "instrument": "violin",
    "titleZh": "很久以前（主题与变奏）",
    "titleEn": "Long, Long Ago (Theme & Variation)",
    "composer": "托马斯·海恩斯·贝利 Thomas Haynes Bayly",
    "category": "beginner",
    "difficulty": 2,
    "difficultyLabel": "2 级",
    "bpm": 84,
    "tempoMarking": "Moderato espressivo",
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
    "totalBeats": 127,
    "noteCount": 194,
    "description": "英国作曲家贝利 1833 年歌曲及变奏，G 大调 4/4 拍，包含十六分音符过弦变奏。",
    "techniqueFocus": [
      "高低二指切换",
      "连弓过弦变奏",
      "三弦音色统一"
    ],
    "accentColor": "#60a5fa",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vbg-long-long-ago.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "crescendoacademyec/inicio",
    "popularityScore": 90,
    "names": {
      "officialZh": "很久以前",
      "officialEn": "Long, Long Ago",
      "original": "Long, Long Ago",
      "originalLang": "English"
    },
    "year": "1833",
    "eraOrStyle": "英国抒情叙事歌谣与运弓变奏 · Song & Bowing Variation",
    "detailedIntro": "由英国诗人兼作曲家托马斯·海恩斯·贝利于 1833 年创作。本谱为 G 大调 4/4 拍完整版，共 32 小节、194 个音符：前 16 小节在 G、D、A 三弦演奏主题，第 17 小节起进入十六分音符分解过弦变奏，主旋律嵌入每组音型首音。",
    "practiceTips": [
      "G 大调中 G、D 弦为高二指（B3、F♯4），A 弦为低二指（C♮5），跨弦落指前提前区分指距。",
      "变奏段连弓十六分音符过弦时，大臂停在两弦中间平面，由手腕和小臂做小幅度往返。",
      "每拍第一个音是原曲旋律骨干，运弓时可稍加弓速让旋律线条清晰浮现。"
    ]
  },
  {
    "id": "vbg-schumann-happy-farmer",
    "slug": "schumann-happy-farmer-violin",
    "instrument": "violin",
    "titleZh": "快乐的农夫",
    "titleEn": "The Happy Farmer, Op. 68 No. 10",
    "composer": "罗伯特·舒曼 Robert Schumann",
    "category": "beginner",
    "difficulty": 2,
    "difficultyLabel": "2 级",
    "bpm": 108,
    "tempoMarking": "Allegro giocoso",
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
    "totalBeats": 79.5,
    "noteCount": 108,
    "description": "舒曼《少年曲集》Op. 68 第 10 首，G 大调 4/4 拍，以跨弦大三和弦琶音与附点节奏为主。",
    "techniqueFocus": [
      "跨弦分解琶音",
      "附点顿弓弹性",
      "四指与空弦校音"
    ],
    "accentColor": "#22c55e",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vbg-schumann-happy-farmer.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "crescendoacademyec/inicio",
    "popularityScore": 93,
    "names": {
      "officialZh": "快乐的农夫（田园归来）",
      "officialEn": "The Happy Farmer Returning from Work, Op. 68 No. 10",
      "original": "Fröhlicher Landmann, von der Arbeit zurückkehrend",
      "originalLang": "German",
      "catalogOpus": "Op. 68 No. 10"
    },
    "year": "1848",
    "eraOrStyle": "德国浪漫派性格小品 · Romantic Character Piece",
    "detailedIntro": "选自罗伯特·舒曼 1848 年创作的《少年曲集》（Op. 68）第十首《快乐的农夫》。本谱改编为 G 大调 4/4 拍小提琴独奏，含半拍弱起，共 108 个音符，主题从 D4 空弦弱起并沿主三和弦琶音上行，中段转入属和弦区域后返回主题。",
    "practiceTips": [
      "弱起上弓 D4 干脆短促，紧接第一拍下弓 G4 给足弓速，突出清楚的强拍起点。",
      "遇到附点四分音符接八分音符以及连弓接断奏时，在附点音末尾略作停顿，保持节奏鲜明。",
      "注意 A 弦低二指 C♮5 与 E 弦低二指 G5 都紧贴一指，避免按高。"
    ]
  },
  {
    "id": "vbg-bach-minuet-in-g",
    "slug": "bach-minuet-in-g-violin",
    "instrument": "violin",
    "titleZh": "G 大调小步舞曲（BWV Anh. 114）",
    "titleEn": "Minuet in G Major, BWV Anh. 114",
    "composer": "克里斯蒂安·佩措尔德 / 巴赫 C. Petzold / J. S. Bach",
    "category": "beginner",
    "difficulty": 2,
    "difficultyLabel": "2 级",
    "bpm": 112,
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
    "noteCount": 128,
    "description": "《安娜·玛格达莲娜笔记本》中的 G 大调小步舞曲，3/4 拍，共 32 小节含结尾双音。",
    "techniqueFocus": [
      "三拍子舞曲律动",
      "临时升号换指",
      "收束双音共鸣"
    ],
    "accentColor": "#10b981",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vbg-bach-minuet-in-g.json",
    "maxPolyphony": 2,
    "chordCount": 1,
    "sourceRepo": "MutopiaProject",
    "popularityScore": 98,
    "names": {
      "officialZh": "G 大调小步舞曲",
      "officialEn": "Minuet in G Major, BWV Anh. 114",
      "original": "Menuet in G-Dur, BWV Anh. 114",
      "originalLang": "German",
      "catalogOpus": "BWV Anh. 114"
    },
    "year": "1725",
    "eraOrStyle": "巴洛克宫廷三拍子舞曲 · Baroque Court Dance",
    "detailedIntro": "收录于 1725 年《安娜·玛格达莲娜·巴赫笔记本》，现代考证作者为德累斯顿管风琴师克里斯蒂安·佩措尔德。本谱取自 MutopiaProject 公版弦乐谱，G 大调 3/4 拍，共 32 小节、128 个音符，B 段短暂转入 D 大调并在结尾保留 1 处双音。",
    "practiceTips": [
      "三拍子每小节突出第一拍重心，后两拍的四分音符用轻巧的同向分停或平稳换弓，保持节奏轻盈。",
      "B 段转入 D 大调时将 A 弦二指从 C♮5 抬高半音按准 C♯5，回归 G 大调时再及时退回低二指。",
      "末尾双音让弓毛同时平稳贴住两根琴弦，匀速拉弓使音程融合。"
    ]
  },
  {
    "id": "vbg-bach-minuet-anh115",
    "slug": "bach-minuet-bwv-anh-115-violin",
    "instrument": "violin",
    "titleZh": "g 小调小步舞曲（BWV Anh. 115）",
    "titleEn": "Minuet in G Minor, BWV Anh. 115",
    "composer": "克里斯蒂安·佩措尔德 / 巴赫 C. Petzold / J. S. Bach",
    "category": "beginner",
    "difficulty": 2,
    "difficultyLabel": "2 级",
    "bpm": 104,
    "tempoMarking": "Andante con moto",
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
    "totalBeats": 96,
    "noteCount": 116,
    "description": "与 BWV Anh. 114 成对的 g 小调小步舞曲，3/4 拍，重点练习降号低一指与小调导音。",
    "techniqueFocus": [
      "降号低一指控制",
      "小调导音音准",
      "柔和连弓音色"
    ],
    "accentColor": "#8b5cf6",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vbg-bach-minuet-anh115.json",
    "maxPolyphony": 2,
    "chordCount": 2,
    "sourceRepo": "MutopiaProject",
    "popularityScore": 91,
    "names": {
      "officialZh": "g 小调小步舞曲",
      "officialEn": "Minuet in G Minor, BWV Anh. 115",
      "original": "Menuet in g-Moll, BWV Anh. 115",
      "originalLang": "German",
      "catalogOpus": "BWV Anh. 115"
    },
    "year": "1725",
    "eraOrStyle": "巴洛克抒情小调舞曲 · Baroque Minor Dance",
    "detailedIntro": "收录于 1725 年《安娜·玛格达莲娜·巴赫笔记本》，原稿与 G 大调小步舞曲 BWV Anh. 114 成对演奏（Menuet I & II），一般归于佩措尔德名下。本谱取自 MutopiaProject，g 小调 3/4 拍，共 32 小节、116 个音符，含 2 处双音。",
    "practiceTips": [
      "A 弦降 B4 与 D 弦降 E4 需要把食指向弦枕方向退回半音，同时维持手掌框架，避免带动三指偏低。",
      "遇到旋律小调上行的还原 E5 与升 F5 时，仔细区分相邻琴弦上食指的高低位置。",
      "触弦点可略靠指板一侧，用平稳连贯的弓速表现小调内敛音色。"
    ]
  },
  {
    "id": "vbg-bach-minuet-anh116",
    "slug": "bach-minuet-bwv-anh-116-violin",
    "instrument": "violin",
    "titleZh": "G 大调小步舞曲（BWV Anh. 116）",
    "titleEn": "Minuet in G Major, BWV Anh. 116",
    "composer": "约翰·塞巴斯蒂安·巴赫 J. S. Bach",
    "category": "beginner",
    "difficulty": 2,
    "difficultyLabel": "2 级",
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
    "totalBeats": 120,
    "noteCount": 144,
    "description": "《安娜·玛格达莲娜笔记本》中的 G 大调小步舞曲，3/4 拍，含跨三弦琶音与 40 小节曲式。",
    "techniqueFocus": [
      "跨三弦分解琶音",
      "四指替代空弦",
      "长曲式气息规划"
    ],
    "accentColor": "#14b8a6",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vbg-bach-minuet-anh116.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "MutopiaProject",
    "popularityScore": 90,
    "names": {
      "officialZh": "G 大调小步舞曲（BWV Anh. 116）",
      "officialEn": "Minuet in G Major, BWV Anh. 116",
      "original": "Menuet in G-Dur, BWV Anh. 116",
      "originalLang": "German",
      "catalogOpus": "BWV Anh. 116"
    },
    "year": "1725",
    "eraOrStyle": "巴洛克分解和弦与三连音小步舞曲 · Baroque Dance",
    "detailedIntro": "出自 1725 年《安娜·玛格达莲娜·巴赫笔记本》，在常用启蒙教材中常被称为第二首小步舞曲。本谱取自 MutopiaProject，G 大调 3/4 拍，共 40 小节、144 个音符，开篇以横跨 D、A、E 三弦的主和弦琶音起句，后段包含连续八分音符级进。",
    "practiceTips": [
      "开篇上行琶音横跨 D、A、E 三弦时，右手肘沿着连续弧线抬落，避免每换一弦才生硬拐角。",
      "A 弦与 E 弦之间快速折返时优先使用四指按 E5，减少往返空弦造成的音色跳变。",
      "B 段连续八分音符用中弓轻快拉奏，保持每小节第一拍的自然律动。"
    ]
  },
  {
    "id": "vbg-bach-musette-anh126",
    "slug": "bach-musette-bwv-anh-126-violin",
    "instrument": "violin",
    "titleZh": "D 大调穆塞特风笛舞曲",
    "titleEn": "Musette in D Major, BWV Anh. 126",
    "composer": "约翰·塞巴斯蒂安·巴赫 J. S. Bach",
    "category": "beginner",
    "difficulty": 2,
    "difficultyLabel": "2 级",
    "bpm": 100,
    "tempoMarking": "Allegretto pastorale",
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
    "pickupBeats": 2,
    "totalBeats": 64,
    "noteCount": 98,
    "description": "巴赫笔记本收录的 D 大调穆塞特舞曲，2/2 拍，以八度跳跃和连弓级进为主。",
    "techniqueFocus": [
      "八度跨弦音准",
      "二拍子连弓均匀",
      "弱起与强拍平衡"
    ],
    "accentColor": "#f97316",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vbg-bach-musette-anh126.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "crescendoacademyec/inicio",
    "popularityScore": 89,
    "names": {
      "officialZh": "D 大调穆塞特舞曲",
      "officialEn": "Musette in D Major, BWV Anh. 126",
      "original": "Musette in D-Dur, BWV Anh. 126",
      "originalLang": "German",
      "catalogOpus": "BWV Anh. 126"
    },
    "year": "1725",
    "eraOrStyle": "巴洛克田园风笛舞曲 · Baroque Pastoral Musette",
    "detailedIntro": "穆塞特（Musette）是 17 至 18 世纪法国流行的田园风笛及同名二拍子舞曲。本曲收录于 1725 年《安娜·玛格达莲娜·巴赫笔记本》，D 大调 2/2 拍、含 2 拍弱起，共 98 个音符，开篇在 A5 与低八度 A4 之间交替跳跃，随后展开连弓八分音符旋律。",
    "practiceTips": [
      "开篇 E 弦三指 A5 与空弦 A4 构成八度交替，拉奏时仔细听辨是否出现纯净八度共鸣。",
      "连弓下行级进中左手抬指要干脆，避免指尖黏连导致八分音符时值不均。",
      "2/2 拍按每小节两大拍感受律动，中段转入属调时可适当做轻重对比。"
    ]
  },
  {
    "id": "vbg-gossec-gavotte",
    "slug": "gossec-gavotte-violin",
    "instrument": "violin",
    "titleZh": "戈塞克 D 大调加沃特舞曲",
    "titleEn": "Gavotte in D Major",
    "composer": "弗朗索瓦-约瑟夫·戈塞克 François-Joseph Gossec",
    "category": "beginner",
    "difficulty": 3,
    "difficultyLabel": "3 级",
    "bpm": 116,
    "tempoMarking": "Allegretto",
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
    "totalBeats": 192,
    "noteCount": 278,
    "description": "戈塞克 1786 年歌剧舞曲，D 大调 4/4 拍，含跳弓八分音符及中段 13 处双音与三音和弦。",
    "techniqueFocus": [
      "中弓轻巧断跳弓",
      "双音与三音和弦",
      "八度跳进强弱对比"
    ],
    "accentColor": "#f43f5e",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vbg-gossec-gavotte.json",
    "maxPolyphony": 3,
    "chordCount": 13,
    "sourceRepo": "baobach/abc_search",
    "popularityScore": 95,
    "names": {
      "officialZh": "戈塞克加沃特舞曲",
      "officialEn": "Gavotte in D Major (from Rosine)",
      "original": "Gavotte de Rosine",
      "originalLang": "French"
    },
    "year": "1786",
    "eraOrStyle": "法国古典歌剧芭蕾舞曲 · Classical Gavotte with Double/Triple Stops",
    "detailedIntro": "法国作曲家弗朗索瓦-约瑟夫·戈塞克于 1786 年为歌剧《罗西娜》（Rosine）所写。本谱取自 baobach/abc_search 公版分谱，D 大调 4/4 拍，共 278 个音符，主部为轻快断奏八分音符与大跳，中段 Trio 完整保留 13 处双音与三音和弦。",
    "practiceTips": [
      "主部带点八分音符在中弓平衡点略偏下处以轻巧手腕弹性擦弦，不要用力下压弓杆。",
      "Trio 段出现双音与三音和弦时，左手手指竖直立起以免碰哑空弦 A4，弓子由低弦向高弦顺滑滚奏。",
      "后段大跳弱奏乐句利用休止符迅速调整弓段和手型，做好强弱反差。"
    ]
  },
  {
    "id": "vbg-handel-judas-maccabaeus",
    "slug": "handel-judas-maccabaeus-chorus-violin",
    "instrument": "violin",
    "titleZh": "得胜英雄归来（选自《犹大·马加比》）",
    "titleEn": "Chorus from Judas Maccabaeus, HWV 63",
    "composer": "乔治·弗里德里希·亨德尔 George Frideric Handel",
    "category": "beginner",
    "difficulty": 2,
    "difficultyLabel": "2 级",
    "bpm": 96,
    "tempoMarking": "Maestoso",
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
    "totalBeats": 95,
    "noteCount": 77,
    "description": "亨德尔清唱剧《犹大·马加比》合唱主题，G 大调 4/4 拍，练习全弓长音与附点连弓。",
    "techniqueFocus": [
      "全弓饱满长音",
      "附点连弓配速",
      "大小调音色对比"
    ],
    "accentColor": "#eab308",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vbg-handel-judas-maccabaeus.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "crescendoacademyec/inicio",
    "popularityScore": 88,
    "names": {
      "officialZh": "得胜英雄归来（选自《犹大·马加比》）",
      "officialEn": "See, the Conqu’ring Hero Comes! (Judas Maccabaeus, HWV 63)",
      "original": "See, the Conqu’ring Hero Comes!",
      "originalLang": "English",
      "catalogOpus": "HWV 63"
    },
    "year": "1747 / 1751",
    "eraOrStyle": "巴洛克清唱剧凯旋圣咏 · Baroque Oratorio Chorus",
    "detailedIntro": "选自亨德尔清唱剧《犹大·马加比》（HWV 63，1747 年首演）中的凯旋合唱，贝多芬曾据此创作大提琴与钢琴变奏曲 WoO 45。本谱为 G 大调 4/4 拍、共 24 小节（ABA 三段体）、77 个音符，首尾宽厚庄重，中段转入相对柔和的小调色彩。",
    "practiceTips": [
      "首句长音接附点节奏时放开使用全弓，保持弓毛与琴码平行，避免弓速发虚。",
      "连弓演奏附点四分音符加八分音符时，前一个半拍用去约四分之三弓长，最后半拍轻巧带过。",
      "第九至十六小节转为较轻力度，留意 D 弦与 A 弦上临时变音的指位调整。"
    ]
  },
  {
    "id": "vbg-weber-hunters-chorus",
    "slug": "weber-hunters-chorus-violin",
    "instrument": "violin",
    "titleZh": "猎人合唱（选自《自由射手》）",
    "titleEn": "Hunters' Chorus from Der Freischütz",
    "composer": "卡尔·玛丽亚·冯·韦伯 Carl Maria von Weber",
    "category": "beginner",
    "difficulty": 3,
    "difficultyLabel": "3 级",
    "bpm": 116,
    "tempoMarking": "Allegro vivace",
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
    "pickupBeats": 0.5,
    "totalBeats": 80.5,
    "noteCount": 184,
    "description": "韦伯歌剧《自由射手》第三幕选段，D 大调 2/4 拍，含四度弱起跳进与结尾八度双音。",
    "techniqueFocus": [
      "四度弱起顿弓",
      "连续八分跳弓",
      "纯八度双音校音"
    ],
    "accentColor": "#16a34a",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vbg-weber-hunters-chorus.json",
    "maxPolyphony": 2,
    "chordCount": 1,
    "sourceRepo": "baobach/abc_search",
    "popularityScore": 92,
    "names": {
      "officialZh": "猎人合唱",
      "officialEn": "Hunters' Chorus (Der Freischütz, Op. 77)",
      "original": "Jägerchor: Was gleicht wohl auf Erden",
      "originalLang": "German",
      "catalogOpus": "J. 277 / Op. 77"
    },
    "year": "1821",
    "eraOrStyle": "德国浪漫主义歌剧名曲 · Romantic Opera Horn Call",
    "detailedIntro": "选自卡尔·玛丽亚·冯·韦伯 1821 年首演的歌剧《自由射手》（Der Freischütz）第三幕。本谱为 D 大调 2/4 拍完整 40 小节、184 个音符，前段在 G、D 弦中低音区奏出四度号角动机，第 19 小节升高八度至 A、E 弦，第 35 小节包含 1 处纯八度双音。",
    "practiceTips": [
      "弱起拍 G 弦一指 A3 跳向强拍 D4 空弦时，上弓起奏短促有力，与第一拍形成清晰重音对比。",
      "第十至十七小节同音反复八分音符放松手腕，在中弓自然弹跳，不用大臂砸弦。",
      "第三十五小节拉奏 D4+D5 八度双音时，利用空弦 D4 核准 A 弦三指 D5 音高。"
    ]
  },
  {
    "id": "vbg-brahms-lullaby",
    "slug": "brahms-lullaby-op49-violin",
    "instrument": "violin",
    "titleZh": "勃拉姆斯摇篮曲",
    "titleEn": "Wiegenlied (Lullaby), Op. 49 No. 4",
    "composer": "约翰内斯·勃拉姆斯 Johannes Brahms",
    "category": "beginner",
    "difficulty": 2,
    "difficultyLabel": "2 级",
    "bpm": 72,
    "tempoMarking": "Teneramente, con moto",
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
    "pickupBeats": 0.5,
    "totalBeats": 50.5,
    "noteCount": 53,
    "description": "勃拉姆斯 1868 年创作的摇篮曲 Op. 49 No. 4，F 大调 3/4 拍，适合练习低一指音准与揉弦。",
    "techniqueFocus": [
      "低一指降号音准",
      "跨弦柔和过渡",
      "基础腕部揉弦"
    ],
    "accentColor": "#c084fc",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vbg-brahms-lullaby.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "crescendoacademyec/inicio",
    "popularityScore": 93,
    "names": {
      "officialZh": "摇篮曲",
      "officialEn": "Lullaby (Wiegenlied), Op. 49 No. 4",
      "original": "Guten Abend, gut’ Nacht, Op. 49 Nr. 4",
      "originalLang": "German",
      "catalogOpus": "Op. 49 No. 4"
    },
    "year": "1868",
    "eraOrStyle": "浪漫派艺术歌曲摇篮曲 · Romantic Lied",
    "detailedIntro": "约翰内斯·勃拉姆斯于 1868 年写成的艺术歌曲《摇篮曲》（Wiegenlied, Op. 49 No. 4）。本谱为 F 大调 3/4 拍、53 个音符，音域位于 D、A、E 三弦中音区，每句由双八分弱起进入，第九小节升至 E 弦低一指 F5，适合训练柔和连弓与入门揉弦。",
    "practiceTips": [
      "F 大调在 A 弦（B♭4）和 E 弦（F5）均使用紧靠弦枕的低一指，一指与二指之间留出宽全音间距。",
      "触弦点略微靠近指板，用平稳轻柔的弓速控制音量，避免弓压过重。",
      "跨越到高音 F5 前提前放平右肘，使换弦过渡自然无突兀重音。"
    ]
  },
  {
    "id": "vbg-brahms-waltz-op39",
    "slug": "brahms-waltz-op39-violin",
    "instrument": "violin",
    "titleZh": "勃拉姆斯圆舞曲",
    "titleEn": "Waltz, Op. 39 No. 15",
    "composer": "约翰内斯·勃拉姆斯 Johannes Brahms",
    "category": "beginner",
    "difficulty": 2,
    "difficultyLabel": "2 级",
    "bpm": 100,
    "tempoMarking": " Dolce, tempo giusto",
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
    "totalBeats": 131,
    "noteCount": 169,
    "description": "勃拉姆斯 Op. 39 第 15 首圆舞曲，G 大调 3/4 拍，共 44 小节，训练三拍子附点配弓。",
    "techniqueFocus": [
      "圆舞曲附点配弓",
      "手腕柔和换弓",
      "强弱起伏控制"
    ],
    "accentColor": "#ec4899",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vbg-brahms-waltz-op39.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "crescendoacademyec/inicio",
    "popularityScore": 89,
    "names": {
      "officialZh": "圆舞曲 Op. 39 No. 15",
      "officialEn": "Waltz, Op. 39 No. 15",
      "original": "Walzer Op. 39 Nr. 15",
      "originalLang": "German",
      "catalogOpus": "Op. 39 No. 15"
    },
    "year": "1865",
    "eraOrStyle": "维也纳浪漫派圆舞曲 · Viennese Romantic Waltz",
    "detailedIntro": "选自勃拉姆斯 1865 年出版的《十六首圆舞曲》（Op. 39）第十五首，原为钢琴四手联弹作品，后被广泛改编为小提琴小品。本谱为 G 大调 3/4 拍、44 小节完整版，共 169 个音符，以“附点四分音符 + 八分音符 + 四分音符”贯穿全曲。",
    "practiceTips": [
      "第三拍四分音符走弓稍轻稍快，顺势把弓带回合适的起弓位置，使每小节三拍衔接自然。",
      "第五至八小节下行模进时注意句尾轻收，做出清晰的乐句呼吸。",
      "中段出现高音 A5 与 F♯5 跳进时保留左手锚定手指，稳住把位手型。"
    ]
  },
  {
    "id": "vbg-handel-bourree-hwv363b",
    "slug": "handel-bourree-hwv363b-violin",
    "instrument": "violin",
    "titleZh": "亨德尔布列舞曲",
    "titleEn": "Bourrée from Sonata Op. 1 No. 5, HWV 363b",
    "composer": "乔治·弗里德里希·亨德尔 George Frideric Handel",
    "category": "beginner",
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
    "pickupBeats": 2,
    "totalBeats": 193,
    "noteCount": 254,
    "description": "亨德尔《奏鸣曲 Op. 1 No. 5》中的布列舞曲，C 大调 4/4 拍，涵盖四弦自然音阶与离调。",
    "techniqueFocus": [
      "弱起分弓推进",
      "四弦自然音阶",
      "临时升号转换"
    ],
    "accentColor": "#06b6d4",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vbg-handel-bourree-hwv363b.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "baobach/abc_search",
    "popularityScore": 88,
    "names": {
      "officialZh": "布列舞曲（选自奏鸣曲 HWV 363b）",
      "officialEn": "Bourrée from Sonata, Op. 1 No. 5, HWV 363b",
      "original": "Bourrée, HWV 363b",
      "originalLang": "French",
      "catalogOpus": "Op. 1 No. 5 / HWV 363b"
    },
    "year": "ca. 1712 / 1732",
    "eraOrStyle": "巴洛克奏鸣曲轻快舞曲 · Baroque Sonata Dance",
    "detailedIntro": "选自亨德尔《奏鸣曲集 Op. 1》第五首（HWV 363b，约 1712 年作），布列舞曲（Bourrée）起源于法国，常以弱起切入。本谱为 C 大调、共 48 小节、254 个音符，音域贯穿 G3 至 E5，中段包含向 G 大调（升 F）与 a 小调（升 G）的离调模进。",
    "practiceTips": [
      "理清 C 大调各弦半音位置：G 弦二三指（B3-C4）、D 弦一二指（E4-F4）、A 弦一二指（B4-C5）、E 弦空弦与低一指（E5-F5）。",
      "按每小节两大拍的感觉推动八分音符上行模进，避免拉得沉重拖沓。",
      "中段出现升 G4（D 弦高三指或四指）时，与后续 A4 保持紧凑的导音半音距离。"
    ]
  },
  {
    "id": "vbg-schumann-two-grenadiers",
    "slug": "schumann-two-grenadiers-violin",
    "instrument": "violin",
    "titleZh": "两个掷弹兵",
    "titleEn": "The Two Grenadiers, Op. 49 No. 1",
    "composer": "罗伯特·舒曼 Robert Schumann",
    "category": "beginner",
    "difficulty": 3,
    "difficultyLabel": "3 级",
    "bpm": 104,
    "tempoMarking": "Moderato marziale",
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
    "pickupBeats": 1,
    "totalBeats": 152,
    "noteCount": 155,
    "description": "舒曼 1840 年艺术歌曲 Op. 49 No. 1，由 a 小调转入同主音 A 大调并引用《马赛曲》旋律。",
    "techniqueFocus": [
      "同主音调性切换",
      "附点钩弓节奏",
      "强弱音色反差"
    ],
    "accentColor": "#ef4444",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vbg-schumann-two-grenadiers.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "crescendoacademyec/inicio",
    "popularityScore": 86,
    "names": {
      "officialZh": "两个掷弹兵",
      "officialEn": "The Two Grenadiers, Op. 49 No. 1",
      "original": "Die beiden Grenadiere, Op. 49 Nr. 1",
      "originalLang": "German",
      "catalogOpus": "Op. 49 No. 1"
    },
    "year": "1840",
    "eraOrStyle": "浪漫主义戏剧性叙事曲 · Dramatic Romantic Ballad",
    "detailedIntro": "罗伯特·舒曼于 1840 年据海涅诗作谱写的《两个掷弹兵》（Die beiden Grenadiere, Op. 49 No. 1）。本谱为 38 小节、155 个音符：前半段为 a 小调进行曲步伐，后半段转为三升号的 A 大调，引用法国《马赛曲》主题。",
    "practiceTips": [
      "转入后半段 A 大调瞬间，将 A 弦低二指 C♮5 切换为高二指 C♯5，E 弦低一指 F♮5 切换为常规一指 F♯5。",
      "进行曲附点节奏可用同方向连顿弓（钩弓）演奏，附点音结尾略停弓蓄力，短音干脆拉出。",
      "进入《马赛曲》段落时将触弦点向琴码靠近并加快弓速，与前段小调拉开音量层次。"
    ]
  },
  {
    "id": "vbg-paganini-witches-dance",
    "slug": "paganini-witches-dance-theme-violin",
    "instrument": "violin",
    "titleZh": "女巫之舞主题",
    "titleEn": "Theme from Witches' Dance (Le Streghe), Op. 8",
    "composer": "尼科罗·帕格尼尼 Niccolò Paganini",
    "category": "beginner",
    "difficulty": 3,
    "difficultyLabel": "3 级",
    "bpm": 84,
    "tempoMarking": "Larghetto scherzoso",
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
    "totalBeats": 81,
    "noteCount": 138,
    "description": "帕格尼尼 1813 年《女巫之舞》Op. 8 主题，D 大调 2/4 拍，练习附点跳跃与连弓装饰音型。",
    "techniqueFocus": [
      "附点轻巧钩弓",
      "快速连弓装饰",
      "强弱骤变对比"
    ],
    "accentColor": "#d946ef",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vbg-paganini-witches-dance.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "crescendoacademyec/inicio",
    "popularityScore": 92,
    "names": {
      "officialZh": "女巫之舞主题",
      "officialEn": "Theme from Witches' Dance, Op. 8",
      "original": "Le Streghe, Op. 8 (Tema di Süssmayr)",
      "originalLang": "Italian",
      "catalogOpus": "Op. 8 / MS 19"
    },
    "year": "1813",
    "eraOrStyle": "意大利小提琴大师幽默小品 · Virtuoso Character Theme",
    "detailedIntro": "帕格尼尼于 1813 年依据芭蕾舞剧《贝内文托的胡桃树》旋律创作了《女巫之舞变奏曲》（Le Streghe, Op. 8）。本谱呈现适合初中级学习的 D 大调 2/4 拍主题，共 41 小节、138 个音符，包含附点跳动节奏、半音邻音与轻巧的十六分连弓跑动。",
    "practiceTips": [
      "附点音型不要拉得太沉，起音清晰后立刻减压释放，保留轻快弹性。",
      "快速连弓装饰音要求左手手指靠近指板、低抬快落，避免节奏含糊。",
      "利用乐句中的休止符与骤弱记号做出清晰的强弱对比。"
    ]
  },
  {
    "id": "vbg-lully-gavotte",
    "slug": "lully-gavotte-violin",
    "instrument": "violin",
    "titleZh": "吕利 g 小调加沃特舞曲",
    "titleEn": "Gavotte in G Minor (en Rondeau)",
    "composer": "让-巴蒂斯特·吕利 / 马兰·马雷 J.-B. Lully / Marin Marais",
    "category": "beginner",
    "difficulty": 3,
    "difficultyLabel": "3 级",
    "bpm": 108,
    "tempoMarking": "Allegretto grazioso",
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
    "pickupBeats": 2,
    "totalBeats": 220,
    "noteCount": 286,
    "description": "传统归于吕利名下的 g 小调回旋加沃特舞曲，2/2 拍，音域从 G3 延展到高把位 C6。",
    "techniqueFocus": [
      "加沃特弱起韵律",
      "高把位音域拓展",
      "回旋曲式对比"
    ],
    "accentColor": "#6366f1",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vbg-lully-gavotte.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "crescendoacademyec/inicio",
    "popularityScore": 88,
    "names": {
      "officialZh": "g 小调加沃特舞曲",
      "officialEn": "Gavotte in G Minor",
      "original": "Rondeau en Gavotte",
      "originalLang": "French"
    },
    "year": "1686",
    "eraOrStyle": "法国路易十四宫廷回旋加沃特 · French Baroque Rondeau",
    "detailedIntro": "这首《g 小调加沃特舞曲》最早见于 1686 年马兰·马雷的《维奥尔琴曲集》第一卷，后在小提琴传统中常归于吕利名下。本谱为 2/2 拍、55 小节回旋曲式（A-B-A-C-A），共 286 个音符，音域横跨四弦，自 G3 空弦延伸至 E 弦高音 C6。",
    "practiceTips": [
      "加沃特舞曲常从每小节后半拍（两拍弱起）进入下一小节强拍，拉奏时突出从弱起走向强拍的方向感。",
      "g 小调注意降 B、降 E 与导音升 F 的指距变化，插部攀到高音 C6 时确保左手提前放松移把。",
      "回旋主题多次出现时，可通过轻重变化区分每次再现的层次。"
    ]
  },
  {
    "id": "vbg-beethoven-minuet-woo10",
    "slug": "beethoven-minuet-in-g-woo10-violin",
    "instrument": "violin",
    "titleZh": "贝多芬 G 大调小步舞曲",
    "titleEn": "Minuet in G Major, WoO 10 No. 2",
    "composer": "路德维希·凡·贝多芬 Ludwig van Beethoven",
    "category": "beginner",
    "difficulty": 3,
    "difficultyLabel": "3 级",
    "bpm": 92,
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
    "pickupBeats": 1,
    "totalBeats": 99,
    "noteCount": 160,
    "description": "贝多芬 1795 年《六首小步舞曲》WoO 10 第 2 首，G 大调 3/4 拍，含主部与流动 Trio。",
    "techniqueFocus": [
      "半音邻音连弓",
      "Trio 轻快分弓",
      "相邻指半音转换"
    ],
    "accentColor": "#f59e0b",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vbg-beethoven-minuet-woo10.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "baobach/abc_search",
    "popularityScore": 93,
    "names": {
      "officialZh": "G 大调小步舞曲 WoO 10 No. 2",
      "officialEn": "Minuet in G Major, WoO 10 No. 2",
      "original": "Menuett in G-Dur, WoO 10 Nr. 2",
      "originalLang": "German",
      "catalogOpus": "WoO 10 No. 2"
    },
    "year": "1795",
    "eraOrStyle": "维也纳古典沙龙小步舞曲 · Viennese Classical Minuet & Trio",
    "detailedIntro": "创作于 1795 年的贝多芬《G 大调小步舞曲》（WoO 10 No. 2），原为管弦乐与钢琴舞曲，后成为经典小提琴独奏小品。本谱取自 baobach/abc_search，G 大调 3/4 拍、160 个音符，主部以附点半音邻音（D–C♯–D）展开，第 20 小节起进入连续八分音符的 Trio。",
    "practiceTips": [
      "主部附点连弓要拉得柔和连贯，不要像军乐附点那样生硬切分。",
      "遇到 C♯5、A♯4 等半音邻音时优先用相邻手指紧贴按音，避免单指滑来滑去。",
      "第二十小节进入 Trio 后略微加快流动感，用中弓弹性分弓把八分音符拉均匀。"
    ]
  },
  {
    "id": "vbg-boccherini-minuet",
    "slug": "boccherini-minuet-beginner-violin",
    "instrument": "violin",
    "titleZh": "博凯里尼小步舞曲",
    "titleEn": "Minuet (from String Quintet in E, G. 275)",
    "composer": "路易吉·博凯里尼 Luigi Boccherini",
    "category": "beginner",
    "difficulty": 3,
    "difficultyLabel": "3 级",
    "bpm": 96,
    "tempoMarking": "Amoroso, tempo di menuetto",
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
    "pickupBeats": 1,
    "totalBeats": 136.5,
    "noteCount": 251,
    "description": "博凯里尼《E 大调弦乐五重奏》G. 275 第三乐章，移植为小提琴 A 大调 3/4 拍，含主部与 Trio。",
    "techniqueFocus": [
      "断连对比分句",
      "低音弦歌唱分弓",
      "大跨度音程准度"
    ],
    "accentColor": "#38bdf8",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vbg-boccherini-minuet.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "crescendoacademyec/inicio",
    "popularityScore": 95,
    "names": {
      "officialZh": "博凯里尼小步舞曲",
      "officialEn": "Minuet from String Quintet in E Major, Op. 11 No. 5 (G. 275)",
      "original": "Minuetto, Op. 11 No. 5 / G. 275",
      "originalLang": "Italian",
      "catalogOpus": "Op. 11 No. 5 / G. 275"
    },
    "year": "1771",
    "eraOrStyle": "古典洛可可室内乐名篇 · Classical Rococo Chamber Classic",
    "detailedIntro": "选自路易吉·博凯里尼 1771 年创作的《E 大调弦乐五重奏》（Op. 11 No. 5, G. 275）第三乐章。本谱为小提琴常用的 A 大调 3/4 拍版本，共 46 小节、251 个音符：主部在 A、E 弦交替断奏与装饰音型，Trio 则转向 G、D 弦连续流动的线条。",
    "practiceTips": [
      "主部带点八分音符用轻巧弹性点弓拉奏，重音放在每两小节的切分长音上。",
      "进入 Trio 后收起跳断感，改为贴弦饱满的歌唱性分弓，发挥 G、D 弦的中低音共鸣。",
      "六度与八度跳进处保持左手手腕自然直立，确认一指与四指音准稳定。"
    ]
  },
  {
    "id": "vbg-martini-gavotte",
    "slug": "martini-gavotte-violin",
    "instrument": "violin",
    "titleZh": "马尔蒂尼加沃特舞曲",
    "titleEn": "Gavotte (Les Moutons)",
    "composer": "乔万尼·巴蒂斯塔·马尔蒂尼 Giovanni Battista Martini",
    "category": "beginner",
    "difficulty": 3,
    "difficultyLabel": "3 级",
    "bpm": 116,
    "tempoMarking": "Allegro moderato",
    "timeSignature": {
      "numerator": 2,
      "denominator": 2
    },
    "keySignature": {
      "tonic": "G",
      "mode": "major",
      "sharps": 1,
      "labelZh": "G 大调 (1♯)",
      "labelEn": "G Major (1♯)"
    },
    "totalBeats": 352,
    "noteCount": 439,
    "description": "马尔蒂尼 1742 年键盘奏鸣曲终乐章《群羊》改编，G 大调 2/2 拍回旋曲，共 439 个音符。",
    "techniqueFocus": [
      "长曲式弓段管理",
      "断奏与连弓切换",
      "小调插部转调"
    ],
    "accentColor": "#10b981",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vbg-martini-gavotte.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "MutopiaProject",
    "popularityScore": 89,
    "names": {
      "officialZh": "马尔蒂尼加沃特舞曲",
      "officialEn": "Gavotte (from Sonata No. 12 in F, “Les Moutons”)",
      "original": "Gavotta",
      "originalLang": "Italian"
    },
    "year": "1742",
    "eraOrStyle": "意大利巴洛克晚期回旋舞曲 · Late Baroque Gavotte en Rondeau",
    "detailedIntro": "出自意大利博洛尼亚音乐理论家兼作曲家乔万尼·巴蒂斯塔·马尔蒂尼（Padre Martini）1742 年的键盘奏鸣曲终乐章，俗称《群羊》（Les Moutons）。本谱取自 MutopiaProject 公版谱，G 大调 2/2 拍、共 439 个音符，包含主部、g 小调插部及三连音跑动段落。",
    "practiceTips": [
      "主部两个弱起四分音符拉得干脆有弹性，随后第一拍二分音符舒展拉满。",
      "进入同名 g 小调插段时，左手迅速切换降 B、降 E 指位，并适当放轻音色。",
      "后半段连续三连音跑动时控制在中弓平衡点小幅走弓，靠左手清晰落指保持节奏均匀。"
    ]
  },
  {
    "id": "vbg-bach-gavotte-gm",
    "slug": "bach-gavotte-in-g-minor-violin",
    "instrument": "violin",
    "titleZh": "巴赫 g 小调加沃特舞曲",
    "titleEn": "Gavotte en Rondeau in G Minor, BWV 822",
    "composer": "约翰·塞巴斯蒂安·巴赫 J. S. Bach",
    "category": "beginner",
    "difficulty": 3,
    "difficultyLabel": "3 级",
    "bpm": 112,
    "tempoMarking": "Allegro moderato",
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
    "pickupBeats": 2,
    "totalBeats": 192,
    "noteCount": 308,
    "description": "巴赫《g 小调组曲》BWV 822 中的回旋加沃特，2/2 拍，含 48 小节三次回旋与多调插部。",
    "techniqueFocus": [
      "多插部调性转换",
      "两连两分弓法",
      "隐伏复调分句"
    ],
    "accentColor": "#8b5cf6",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vbg-bach-gavotte-gm.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "crescendoacademyec/inicio",
    "popularityScore": 91,
    "names": {
      "officialZh": "g 小调回旋加沃特舞曲 BWV 822",
      "officialEn": "Gavotte en Rondeau in G Minor, BWV 822",
      "original": "Gavotte en Rondeau (Ouverture in g-Moll, BWV 822)",
      "originalLang": "French",
      "catalogOpus": "BWV 822"
    },
    "year": "ca. 1707",
    "eraOrStyle": "巴洛克组曲回旋加沃特 · Baroque Suite Rondeau",
    "detailedIntro": "选自约翰·塞巴斯蒂安·巴赫早期作品《g 小调组曲》（BWV 822，约 1707 年）。本谱为 2/2 拍、共 48 小节、308 个音符，g 小调回旋主题出现三次，期间穿插降 B 大调第一插部以及连续八分音符的第二插部。",
    "practiceTips": [
      "回旋主题开篇弱起两拍四分音符速度稳重，不要抢拍，落到长音时保持平稳弓压。",
      "在两连两分混合弓法中，两个分弓用弓控制在连弓长度的一半以内，以免弓位越拉越偏。",
      "第二插部连续八分音符里留意低音弦上的和声骨干音，分句更清晰。"
    ]
  },
  {
    "id": "vbg-dvorak-humoresque",
    "slug": "dvorak-humoresque-op101-violin",
    "instrument": "violin",
    "titleZh": "德沃夏克幽默曲",
    "titleEn": "Humoresque, Op. 101 No. 7",
    "composer": "安东宁·德沃夏克 Antonín Dvořák",
    "category": "beginner",
    "difficulty": 4,
    "difficultyLabel": "4 级",
    "bpm": 52,
    "tempoMarking": "Poco lento e grazioso",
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
    "totalBeats": 112,
    "noteCount": 329,
    "description": "德沃夏克 1894 年《八首幽默曲》Op. 101 第 7 首，G 大调 2/4 拍，含 g 小调中段。",
    "techniqueFocus": [
      "切分留白与弹性",
      "同主音小调歌唱",
      "一三把位换把"
    ],
    "accentColor": "#f59e0b",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vbg-dvorak-humoresque.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "crescendoacademyec/inicio",
    "popularityScore": 97,
    "names": {
      "officialZh": "第七号幽默曲 Op. 101 No. 7",
      "officialEn": "Humoresque in G-flat / G Major, Op. 101 No. 7",
      "original": "Humoreska č. 7, Op. 101 / B. 187",
      "originalLang": "Czech",
      "catalogOpus": "Op. 101 No. 7 / B. 187"
    },
    "year": "1894",
    "eraOrStyle": "波西米亚浪漫派抒情名曲 · Bohemian Romantic Miniature",
    "detailedIntro": "安东宁·德沃夏克于 1894 年夏整理出版的钢琴集《八首幽默曲》（Op. 101）第七首，后经小提琴家克莱斯勒改编为经典独奏小品。本谱为 G 大调 2/4 拍完整版，共 329 个音符，包含轻巧的附点切分主题与转入 g 小调的中段。",
    "practiceTips": [
      "开篇切分动机保持轻巧从容，短音之间留出细小空隙，避免拉成生硬急促的顿音。",
      "中段 g 小调抒情句改用连贯饱满的长弓与持续揉弦，与首段俏皮节奏拉开对比。",
      "速度弹性（Rubato）建立在平稳的二拍子骨架内，避免打乱基本节拍。"
    ]
  },
  {
    "id": "vbg-becker-gavotte-gm",
    "slug": "becker-gavotte-in-g-minor-violin",
    "instrument": "violin",
    "titleZh": "贝克尔 g 小调加沃特舞曲",
    "titleEn": "Gavotte in G Minor",
    "composer": "让·贝克尔 Jean Becker",
    "category": "beginner",
    "difficulty": 4,
    "difficultyLabel": "4 级",
    "bpm": 112,
    "tempoMarking": "Allegro moderato",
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
    "totalBeats": 290,
    "noteCount": 376,
    "description": "让·贝克尔创作的 g 小调加沃特舞曲，4/4 拍，含双上弓断音、十六分音阶与 G 大调中段。",
    "techniqueFocus": [
      "双上弓短断音",
      "十六分音阶跑动",
      "大小调指位转换"
    ],
    "accentColor": "#a855f7",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vbg-becker-gavotte-gm.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "crescendoacademyec/inicio",
    "popularityScore": 87,
    "names": {
      "officialZh": "贝克尔加沃特舞曲",
      "officialEn": "Gavotte in G Minor",
      "original": "Gavotte in g-Moll",
      "originalLang": "German"
    },
    "year": "ca. 1875",
    "eraOrStyle": "十九世纪提琴名家拟古舞曲 · Romantic Neo-Baroque Violin Piece",
    "detailedIntro": "由德国小提琴家、佛罗伦萨弦乐四重奏创始人让·贝克尔（1833–1884）创作。本谱为 g 小调 4/4 拍、共 376 个音符，主部以带有休止符的双上弓短音和十六分音符音阶为特色，中段转为同主音 G 大调。",
    "practiceTips": [
      "开篇两个上弓短音在上半弓轻巧点触，给下一小节第一拍下弓重音留足弓长。",
      "第十一至十六小节十六分音符下行音阶中，右手走弓平稳克制，由左手手指均匀落点控制颗粒感。",
      "转入 G 大调中段时，立即将降 B4、降 E4 恢复为本位 B4 与 E4。"
    ]
  },
  {
    "id": "vbg-bach-gavotte-d",
    "slug": "bach-gavotte-in-d-bwv1068-violin",
    "instrument": "violin",
    "titleZh": "巴赫 D 大调加沃特舞曲 I & II",
    "titleEn": "Gavotte I & II in D Major, BWV 1068",
    "composer": "约翰·塞巴斯蒂安·巴赫 J. S. Bach",
    "category": "beginner",
    "difficulty": 4,
    "difficultyLabel": "4 级",
    "bpm": 116,
    "tempoMarking": "Allegro vivace",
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
    "pickupBeats": 2,
    "totalBeats": 232,
    "noteCount": 309,
    "description": "巴赫《第三管弦乐组曲》BWV 1068 选段，D 大调 4/4 拍，含三连音第二舞曲与 3 处双音。",
    "techniqueFocus": [
      "大跨度八度换弦",
      "三连音轻快跑动",
      "双音起奏平衡"
    ],
    "accentColor": "#eab308",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vbg-bach-gavotte-d.json",
    "maxPolyphony": 2,
    "chordCount": 3,
    "sourceRepo": "crescendoacademyec/inicio",
    "popularityScore": 92,
    "names": {
      "officialZh": "D 大调第三管弦乐组曲：加沃特舞曲 I & II",
      "officialEn": "Gavotte I & II from Orchestral Suite No. 3 in D Major, BWV 1068",
      "original": "Gavotte I & II, BWV 1068",
      "originalLang": "French",
      "catalogOpus": "BWV 1068, III"
    },
    "year": "ca. 1731",
    "eraOrStyle": "巴洛克管弦乐组曲辉煌舞曲 · Baroque Orchestral Suite Dance",
    "detailedIntro": "选自巴赫约 1731 年创作的《D 大调第三管弦乐组曲》（BWV 1068），紧接著名的第二乐章《咏叹调》。本谱为小提琴独奏版，共 58 小节、309 个音符，含 3 处双音，完整收录第一与第二加沃特舞曲。",
    "practiceTips": [
      "第一舞曲分弓四分音符用宽阔稳健的弓速拉奏，发挥 D、A 空弦的自然共鸣。",
      "三处双音及八度大跳处，左手稳住第一把位框架，右手提前找准双弦平面同时起弓。",
      "第二舞曲的三连音拉得轻巧灵动，与第一舞曲形成鲜明对比。"
    ]
  },
  {
    "id": "vbg-bach-bourree-g",
    "slug": "bach-bourree-in-g-violin",
    "instrument": "violin",
    "titleZh": "巴赫 G 大调布列舞曲 I & II",
    "titleEn": "Bourrée I & II in G Major (after BWV 1009)",
    "composer": "约翰·塞巴斯蒂安·巴赫 J. S. Bach",
    "category": "beginner",
    "difficulty": 4,
    "difficultyLabel": "4 级",
    "bpm": 120,
    "tempoMarking": "Allegro con spirito",
    "timeSignature": {
      "numerator": 2,
      "denominator": 2
    },
    "keySignature": {
      "tonic": "G",
      "mode": "major",
      "sharps": 1,
      "labelZh": "G 大调 (1♯)",
      "labelEn": "G Major (1♯)"
    },
    "pickupBeats": 1,
    "totalBeats": 208,
    "noteCount": 350,
    "description": "移植自巴赫《第三无伴奏大提琴组曲》BWV 1009，G 大调与 g 小调双舞曲，含 4 处双音。",
    "techniqueFocus": [
      "两连两分八分弓",
      "双音均衡共鸣",
      "大小调音色对比"
    ],
    "accentColor": "#14b8a6",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vbg-bach-bourree-g.json",
    "maxPolyphony": 3,
    "chordCount": 4,
    "sourceRepo": "crescendoacademyec/inicio",
    "popularityScore": 94,
    "names": {
      "officialZh": "布列舞曲 I & II（源自第三无伴奏组曲 BWV 1009）",
      "officialEn": "Bourrée I & II (from Suite No. 3, BWV 1009)",
      "original": "Bourrée I & II, BWV 1009",
      "originalLang": "French",
      "catalogOpus": "BWV 1009, V–VI"
    },
    "year": "ca. 1720",
    "eraOrStyle": "巴洛克无伴奏弦乐组曲名章 · Solo String Suite Bourrées",
    "detailedIntro": "改编自巴赫《C 大调第三无伴奏大提琴组曲》（BWV 1009，约 1720 年），移高五度至小提琴 G 大调/g 小调。本谱共 52 小节、350 个音符，含 4 处双音：第一舞曲明快活跃，第二舞曲转为安静的同名 g 小调。",
    "practiceTips": [
      "第一舞曲两音连弓接两音分弓时，连弓首音略带弹性，后两个分弓短促利落。",
      "演奏 4 处双音和弦时均衡分配两根弦的弓压，不要只重低音而盖过旋律。",
      "进入 g 小调第二舞曲后放慢呼吸，触弦点略移向指板，音色转为柔和。"
    ]
  },
  {
    "id": "vbg-rieding-op35-1",
    "slug": "rieding-concerto-op35-i-violin",
    "instrument": "violin",
    "titleZh": "里丁格 b 小调协奏曲（第一乐章）",
    "titleEn": "Concerto in B Minor, Op. 35: I. Allegro moderato",
    "composer": "奥斯卡·里丁格 Oskar Rieding",
    "category": "beginner",
    "difficulty": 4,
    "difficultyLabel": "4 级",
    "bpm": 116,
    "tempoMarking": "Allegro moderato",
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
    "totalBeats": 320,
    "noteCount": 355,
    "description": "里丁格《b 小调协奏曲》Op. 35 第一乐章，4/4 拍，全程在第一把位完成完整奏鸣曲式。",
    "techniqueFocus": [
      "第一把位全曲架构",
      "b 小调临时变音",
      "十六分快板分弓"
    ],
    "accentColor": "#3b82f6",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vbg-rieding-op35-1.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "MutopiaProject",
    "popularityScore": 95,
    "names": {
      "officialZh": "b 小调小提琴协奏曲 Op. 35 第一乐章",
      "officialEn": "Violin Concerto in B Minor, Op. 35: I. Allegro moderato",
      "original": "Konzert h-Moll für Violine, Op. 35 – I. Allegro moderato",
      "originalLang": "German",
      "catalogOpus": "Op. 35, I"
    },
    "year": "1909",
    "eraOrStyle": "浪漫派第一把位学生协奏曲典范 · First-Position Student Concerto",
    "detailedIntro": "奥斯卡·里丁格于 1909 年出版的《b 小调协奏曲》（Op. 35）是流传最广的入门学生协奏曲之一。本谱取自 MutopiaProject 公版独奏谱，为第一乐章完整版（355 个音符），音域限定在 G3–B5 第一把位，包含激昂主部、D 大调副部与十六分音符展开段。",
    "practiceTips": [
      "独奏开篇的长音 B4 用饱满全弓自信起奏，确立清楚稳定的节奏骨架。",
      "b 小调包含 F♯、C♯ 及和声小调导音 A♯，练习时仔细核对各弦上的半音位置。",
      "连续十六分音符分弓段落把弓段收至中上半弓，靠前臂和手腕紧凑发力保证均匀。"
    ]
  },
  {
    "id": "vbg-rieding-op35-3",
    "slug": "rieding-concerto-op35-iii-violin",
    "instrument": "violin",
    "titleZh": "里丁格 b 小调协奏曲（第三乐章）",
    "titleEn": "Concerto in B Minor, Op. 35: III. Allegro moderato",
    "composer": "奥斯卡·里丁格 Oskar Rieding",
    "category": "beginner",
    "difficulty": 4,
    "difficultyLabel": "4 级",
    "bpm": 124,
    "tempoMarking": "Allegro moderato",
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
    "totalBeats": 352,
    "noteCount": 728,
    "description": "里丁格《b 小调协奏曲》Op. 35 第三乐章，4/4 拍，共 728 个音符并以三音和弦收尾。",
    "techniqueFocus": [
      "快板分弓耐力",
      "左右手同步速度",
      "结尾三音和弦"
    ],
    "accentColor": "#2563eb",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vbg-rieding-op35-3.json",
    "maxPolyphony": 3,
    "chordCount": 1,
    "sourceRepo": "MutopiaProject",
    "popularityScore": 93,
    "names": {
      "officialZh": "b 小调小提琴协奏曲 Op. 35 第三乐章",
      "officialEn": "Violin Concerto in B Minor, Op. 35: III. Allegro moderato",
      "original": "Konzert h-Moll für Violine, Op. 35 – III. Allegro moderato",
      "originalLang": "German",
      "catalogOpus": "Op. 35, III"
    },
    "year": "1909",
    "eraOrStyle": "浪漫派第一把位辉煌终乐章 · Romantic Concerto Finale",
    "detailedIntro": "《b 小调协奏曲》（Op. 35，1909 年）的终乐章，MutopiaProject 公版独奏谱完整收录 728 个音符。全曲在第一把位内完成快板主题、连弓抒情插部与连续十六分音符跑句，最后一拍以一处 b 小调三音和弦收束。",
    "practiceTips": [
      "长段连续十六分音符先以 70% 速度练习，确认手指提前落位与弓毛发声完全同步。",
      "跨弦折返音型中保持右臂平面平稳微调，避免耸肩发紧。",
      "结尾三音和弦在弓根附近稳住低两弦，迅速滚向高两弦并延留共鸣。"
    ]
  },
  {
    "id": "vbg-amazing-grace",
    "slug": "amazing-grace-folk-violin",
    "instrument": "violin",
    "titleZh": "奇异恩典",
    "titleEn": "Amazing Grace",
    "composer": "英美传统赞美诗 Traditional Hymn",
    "category": "beginner",
    "difficulty": 2,
    "difficultyLabel": "2 级",
    "bpm": 76,
    "tempoMarking": "Adagio espressivo",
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
    "totalBeats": 84,
    "noteCount": 71,
    "description": "英美传统五声音阶赞美诗，G 大调 3/4 拍，本谱包含三连音前奏引子与宽广主歌。",
    "techniqueFocus": [
      "慢速长音匀弓",
      "五声音阶共鸣",
      "三连音引子衔接"
    ],
    "accentColor": "#38bdf8",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vbg-amazing-grace.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "baobach/abc_search",
    "popularityScore": 94,
    "names": {
      "officialZh": "奇异恩典",
      "officialEn": "Amazing Grace (New Britain)",
      "original": "Amazing Grace",
      "originalLang": "English"
    },
    "year": "1779 / 1835",
    "eraOrStyle": "英美五声音阶圣咏 · Pentatonic Folk Hymn",
    "detailedIntro": "歌词由约翰·牛顿于 1779 年创作，1835 年在《南方和声》中配上传统五声音阶曲调《新不列颠》（New Britain）。本谱为 G 大调 3/4 拍、共 28 小节、71 个音符，前 12 小节为含三连音的前奏引子，第 13 小节起进入经典主歌旋律。",
    "practiceTips": [
      "慢速 3/4 拍三拍长音需要匀速用弓，避免起弓过快导致后半弓声音发虚。",
      "旋律多落在空弦 G3、D4、G4、D5 共鸣音上，仔细核对指音与空弦泛音的谐振。",
      "第十九小节高音 D5 长音处平稳延续弓速，可加入适度揉弦。"
    ]
  },
  {
    "id": "vbg-greensleeves",
    "slug": "greensleeves-division-violin",
    "instrument": "violin",
    "titleZh": "绿袖子与低音变奏（Greensleeves to a Ground）",
    "titleEn": "Greensleeves to a Ground",
    "composer": "英格兰传统民谣 Traditional English",
    "category": "beginner",
    "difficulty": 4,
    "difficultyLabel": "4 级",
    "bpm": 96,
    "tempoMarking": "Andante grazioso — Divisions",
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
    "totalBeats": 726,
    "noteCount": 798,
    "description": "1684 年《变奏小提琴曲集》第 27 首原谱，d 小调 3/2 拍，含主题与多段分割变奏。",
    "techniqueFocus": [
      "多利亚调式变音",
      "分割变奏节奏",
      "长篇幅稳定拍速"
    ],
    "accentColor": "#10b981",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vbg-greensleeves.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "MutopiaProject",
    "popularityScore": 93,
    "names": {
      "officialZh": "绿袖子与低音变奏（选自《分音小提琴》）",
      "officialEn": "Greensleeves to a Ground with Division",
      "original": "27. Greensleeves to a Ground with Division (The Division Violin)",
      "originalLang": "English"
    },
    "year": "1580 / 1684",
    "eraOrStyle": "英国文艺复兴/巴洛克古提琴变奏曲 · English Division Violin Classic",
    "detailedIntro": "《绿袖子》是 16 世纪流传于英格兰的民谣。1684 年伦敦出版商约翰·普莱福德在《变奏小提琴曲集》（The Division Violin）中收录了这首《绿袖子与低音变奏》。本谱取自 MutopiaProject，d 小调 3/2 拍、798 个音符，在固定低音框架上逐段加密音符时值。",
    "practiceTips": [
      "注意原谱中多利亚与旋律小调交替出现的升降号变化（还原与升号 F/C/E 等），读谱时逐一标注。",
      "进入八分、十六分音符加密变奏时保持底层拍速不变，不要因音多而越拉越快。",
      "采用较为清透灵巧的弓速与轻适弓压，少用厚重持续的黏连运弓。"
    ]
  },
  {
    "id": "vbg-auld-lang-syne",
    "slug": "auld-lang-syne-folk-violin",
    "instrument": "violin",
    "titleZh": "友谊地久天长",
    "titleEn": "Auld Lang Syne",
    "composer": "苏格兰传统民谣 Traditional Scottish",
    "category": "beginner",
    "difficulty": 4,
    "difficultyLabel": "4 级",
    "bpm": 76,
    "tempoMarking": "Andante affettuoso",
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
    "pickupBeats": 1,
    "totalBeats": 96,
    "noteCount": 160,
    "description": "苏格兰传统民谣，F 大调 4/4 拍，本谱为双音编配版，共包含 76 处三度、四度与六度双音。",
    "techniqueFocus": [
      "双弦共面运弓",
      "双音换把指距",
      "附点叙事长弓"
    ],
    "accentColor": "#f59e0b",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vbg-auld-lang-syne.json",
    "maxPolyphony": 2,
    "chordCount": 76,
    "sourceRepo": "baobach/abc_search",
    "popularityScore": 91,
    "names": {
      "officialZh": "友谊地久天长",
      "officialEn": "Auld Lang Syne",
      "original": "Auld Lang Syne",
      "originalLang": "Scots"
    },
    "year": "1788",
    "eraOrStyle": "苏格兰传统五声音阶双音歌谣 · Scottish Double-Stop Air",
    "detailedIntro": "1788 年苏格兰诗人罗伯特·彭斯记录整理的传统曲调《Auld Lang Syne》。本谱取自 baobach/abc_search，为 F 大调 4/4 拍高音区双音独奏版，共 24 小节、160 个音符、76 处双音，高音声部奏主旋律，低音声部在 A 弦衬托和声。",
    "practiceTips": [
      "拉奏 A、E 弦双音时不要死压弓杆，找准两弦共面角度以平稳轻盈的弓速带动。",
      "一至三把位双音转换时放松拇指，随手型整体平移以保证音程间距稳定。",
      "先单独拉熟高音主旋律，再叠加低音声部，仔细听辨三度与六度双音是否和谐。"
    ]
  },
  {
    "id": "vbg-scarborough-fair",
    "slug": "scarborough-fair-folk-violin",
    "instrument": "violin",
    "titleZh": "斯卡布罗集市",
    "titleEn": "Scarborough Fair",
    "composer": "英格兰传统民谣 Traditional English",
    "category": "beginner",
    "difficulty": 1,
    "difficultyLabel": "1 级",
    "bpm": 84,
    "tempoMarking": "Andante misterioso",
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
    "totalBeats": 57,
    "noteCount": 34,
    "description": "英格兰多利亚调式传统民谣，e 小调 3/4 拍，仅 34 个音符，适合第一把位长音练习。",
    "techniqueFocus": [
      "多利亚调式升音",
      "纯五度同指搭桥",
      "跨小节慢速匀弓"
    ],
    "accentColor": "#34d399",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vbg-scarborough-fair.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "syntithenai/abc2book",
    "popularityScore": 92,
    "names": {
      "officialZh": "斯卡布罗集市",
      "officialEn": "Scarborough Fair",
      "original": "Scarborough Fair",
      "originalLang": "English"
    },
    "year": "17th Century",
    "eraOrStyle": "英格兰中世纪多利亚古谣 · English Dorian Ballad",
    "detailedIntro": "源自 17 世纪英格兰约克郡的传统民谣，采用多利亚（Dorian）调式。本谱为 e 小调（1♯）3/4 拍第一把位纯旋律版，共 19 小节、34 个音符，包含 D 弦与 A 弦一指纯五度跨弦，以及第七小节的特征音 C♯5。",
    "practiceTips": [
      "开头 D 弦一指 E4 到 A 弦一指 B4 为纯五度，食指可轻微平搭在两弦之间，减少跳跃断层。",
      "第七小节的 C♯5（A 弦高二指）要按准，体现多利亚调式区别于自然小调的色彩。",
      "跨越小节线的五拍至六拍长音需提前规划弓速，从弓根平稳走到弓尖。"
    ]
  },
  {
    "id": "vbg-londonderry-air",
    "slug": "londonderry-air-danny-boy-violin",
    "instrument": "violin",
    "titleZh": "伦敦德里小调（丹尼男孩）",
    "titleEn": "Londonderry Air (Danny Boy)",
    "composer": "爱尔兰传统民谣 Traditional Irish",
    "category": "beginner",
    "difficulty": 2,
    "difficultyLabel": "2 级",
    "bpm": 68,
    "tempoMarking": "Larghetto cantabile",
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
    "pickupBeats": 2,
    "totalBeats": 64,
    "noteCount": 90,
    "description": "爱尔兰传统抒情民谣《丹尼男孩》，F 大调 4/4 拍，音域舒展到高音 A5，适合训练揉弦。",
    "techniqueFocus": [
      "三连弱起渐强",
      "大跨度拱形分句",
      "连弓揉弦控制"
    ],
    "accentColor": "#2dd4bf",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vbg-londonderry-air.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "syntithenai/abc2book",
    "popularityScore": 94,
    "names": {
      "officialZh": "伦敦德里小调（丹尼男孩）",
      "officialEn": "Londonderry Air (Danny Boy)",
      "original": "Londonderry Air",
      "originalLang": "English"
    },
    "year": "1855 / 1913",
    "eraOrStyle": "爱尔兰抒情慢歌巅峰 · Irish Cantabile Air",
    "detailedIntro": "1855 年由北爱尔兰利马瓦迪的简·罗斯记谱留存的传统曲调，1913 年由弗雷德里克·威瑟利填词为《丹尼男孩》（Danny Boy），克莱斯勒也曾改编为小提琴曲。本谱为 F 大调 4/4 拍、16 小节、90 个音符，第 13 小节攀升到高音 A5 形成高潮。",
    "practiceTips": [
      "每句前的三个八分音符弱起适度渐强，自然推进到下一小节第一拍长音。",
      "第十三小节高音 A5（E 弦三指）用较充沛的弓速与稳定揉弦拉奏，随后两小节逐步减弱收尾。",
      "注意 F 大调 A 弦低一指 B♭4 与 E 弦低一指 F5 的音准，换弓时手腕保持柔和。"
    ]
  },
  {
    "id": "vbg-mo-li-hua",
    "slug": "mo-li-hua-jasmine-violin",
    "instrument": "violin",
    "titleZh": "茉莉花",
    "titleEn": "Mo Li Hua (Jasmine Flower)",
    "composer": "中国江南传统民歌 Traditional Chinese",
    "category": "beginner",
    "difficulty": 2,
    "difficultyLabel": "2 级",
    "bpm": 48,
    "tempoMarking": "Andantino grazioso",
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
    "totalBeats": 70,
    "noteCount": 174,
    "description": "江苏扬州传统五声音阶民歌，D 大调 2/4 拍，采自《埃森民歌数据库》三段体传谱。",
    "techniqueFocus": [
      "五声音阶音准",
      "十六分加花连弓",
      "长音先直后吟"
    ],
    "accentColor": "#f472b6",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vbg-mo-li-hua.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "cuthbertLab/music21",
    "popularityScore": 96,
    "names": {
      "officialZh": "茉莉花",
      "officialEn": "Mo Li Hua (Jasmine Flower)",
      "original": "鲜花调 / 好一朵美丽的茉莉花",
      "originalLang": "Chinese (Mandarin)"
    },
    "year": "18th Century (Qianlong Era)",
    "eraOrStyle": "江南五声小调国风经典 · Chinese Pentatonic Folk Classic",
    "detailedIntro": "流传自清乾隆年间的江南民歌，1804 年已有英译刊印，后被普契尼写入歌剧《图兰朵》。本谱直接采自学术数据库《埃森民歌数据库》（Essen Folksong Collection, C0328）中的江苏扬州传谱，D 大调 2/4 拍、共 35 小节、174 个音符。",
    "practiceTips": [
      "十六分音符迂回级进装饰音用柔和连弓带出，手指起落轻捷，避免生硬重音。",
      "利用空弦 D4、A4 的共鸣核对一指 E/B 与二指 F♯ 的音准。",
      "句尾长音起音先稳住半拍再慢慢加入轻柔揉弦，避免一按弦就急促抖动。"
    ]
  },
  {
    "id": "vbg-sakura",
    "slug": "sakura-japanese-folk-violin",
    "instrument": "violin",
    "titleZh": "樱花",
    "titleEn": "Sakura Sakura (Cherry Blossoms)",
    "composer": "日本江户传统古谣 Traditional Japanese",
    "category": "beginner",
    "difficulty": 2,
    "difficultyLabel": "2 级",
    "bpm": 76,
    "tempoMarking": "Andante tranquillo",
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
    "totalBeats": 119.5,
    "noteCount": 143,
    "description": "日本江户时期传统古谣，a 小调 4/4 拍都节音阶，含 3 处双音，取自 Mutopia 公版档案。",
    "techniqueFocus": [
      "都节音阶窄半音",
      "轻柔起音控制",
      "点缀双音共鸣"
    ],
    "accentColor": "#fb7185",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vbg-sakura.json",
    "maxPolyphony": 2,
    "chordCount": 3,
    "sourceRepo": "MutopiaProject",
    "popularityScore": 93,
    "names": {
      "officialZh": "樱花",
      "officialEn": "Sakura Sakura",
      "original": "さくらさくら",
      "originalLang": "Japanese"
    },
    "year": "Edo Period / 1888",
    "eraOrStyle": "日本都节音阶传统古谣 · Japanese In-Sen Pentatonic Air",
    "detailedIntro": "《樱花》（さくらさくら）原为日本江户幕末儿童学习十三弦筝的启蒙曲调，1888 年收录于东京音乐学校《筝曲集》。本谱取自 MutopiaProject，a 小调 4/4 拍、143 个音符，含 3 处双音，基于日本传统都节音阶（A–B–C–E–F）构成。",
    "practiceTips": [
      "都节音阶强调窄半音与大三度的对比：A 弦一指 B4 与低二指 C5 紧贴，E 弦空弦 E5 与低一指 F5 紧贴。",
      "从 C5 跨至 F5 或回落空弦 A4 时手腕放松，避免拉出杂音或滑音。",
      "整体用较轻的弓压与清透音色拉奏，3 处双音轻擦发声即可。"
    ]
  },
  {
    "id": "vbg-song-bie",
    "slug": "song-bie-farewell-violin",
    "instrument": "violin",
    "titleZh": "送别",
    "titleEn": "Farewell (Dreaming of Home and Mother)",
    "composer": "约翰·奥德威 / 李叔同 John P. Ordway / Li Shutong",
    "category": "beginner",
    "difficulty": 1,
    "difficultyLabel": "1 级",
    "bpm": 76,
    "tempoMarking": "Andante nostalgico",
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
    "totalBeats": 64,
    "noteCount": 58,
    "description": "奥德威 1851 年作曲、李叔同 1915 年填词的《送别》，D 大调 4/4 拍，适合初学者练习长音。",
    "techniqueFocus": [
      "四拍长音匀弓",
      "八度共鸣校音",
      "导音升号定位"
    ],
    "accentColor": "#60a5fa",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vbg-song-bie.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "DIYgod/fiddlehead-library",
    "popularityScore": 93,
    "names": {
      "officialZh": "送别",
      "officialEn": "Farewell (Dreaming of Home and Mother)",
      "original": "Dreaming of Home and Mother / 送别",
      "originalLang": "English / Chinese (Mandarin)"
    },
    "year": "1851 / 1915",
    "eraOrStyle": "学堂乐歌经典抒情慢板 · Lyrical Farewell Song",
    "detailedIntro": "美国作曲家约翰·奥德威于 1851 年谱写《梦见家和母亲》，1915 年经李叔同填词为《送别》。本谱采自开源曲库 DIYgod/fiddlehead-library，定于 D 大调 4/4 拍第一把位，共 16 小节、58 个音符，音域位于 C♯4 至 D5。",
    "practiceTips": [
      "每四小节句末的全音符保持匀速用弓，确保后两拍音量稳定不抖。",
      "副歌高音 D5（A 弦三指）按稳时，听辨低八度空弦 D4 是否随之自然共振。",
      "第七、十五小节下行至 G 弦高三指 C♯4 时，三指到位以衔接空弦 D4。"
    ]
  },
  {
    "id": "vbg-sally-gardens",
    "slug": "down-by-the-salley-gardens-violin",
    "instrument": "violin",
    "titleZh": "莎莉花园",
    "titleEn": "Down by the Salley Gardens (The Maids of Mourne Shore)",
    "composer": "爱尔兰传统民谣 Traditional Irish",
    "category": "beginner",
    "difficulty": 2,
    "difficultyLabel": "2 级",
    "bpm": 84,
    "tempoMarking": "Andante con moto",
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
    "pickupBeats": 1,
    "totalBeats": 72,
    "noteCount": 127,
    "description": "爱尔兰传统民谣《莎莉花园》，G 大调 4/4 拍，采自诺丁汉民谣库，音域延展到高音 B5。",
    "techniqueFocus": [
      "八分音符连弓",
      "高音 B5 伸展音准",
      "重复乐句强弱"
    ],
    "accentColor": "#34d399",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vbg-sally-gardens.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "jukedeck/nottingham-dataset",
    "popularityScore": 89,
    "names": {
      "officialZh": "莎莉花园",
      "officialEn": "Down by the Salley Gardens",
      "original": "The Maids of Mourne Shore",
      "originalLang": "English"
    },
    "year": "19th Century / 1889",
    "eraOrStyle": "爱尔兰田园叙事民谣 · Irish Lyrical Air",
    "detailedIntro": "1889 年爱尔兰诗人叶芝根据民间吟唱写下《Down by the Salley Gardens》，后配以古老曲调《莫恩海岸的少女》（The Maids of Mourne Shore）。本谱采自 Nottingham Dataset，G 大调 4/4 拍、共 127 个音符，后段升至 E 弦高音 B5。",
    "practiceTips": [
      "密集的八分音符级进装饰可按两拍一弓连贯拉奏，手指起落轻柔均匀。",
      "注意 G 大调在 A 弦（C♮5）与 E 弦（G5）均为低二指，高音 B5 处四指自然落弦不后缩。",
      "重复乐句可做轻柔的强弱回声对比，使结构层次更清楚。"
    ]
  },
  {
    "id": "vbg-irish-washerwoman",
    "slug": "irish-washerwoman-fiddle-jig",
    "instrument": "violin",
    "titleZh": "爱尔兰洗衣妇（吉格舞曲）",
    "titleEn": "The Irish Washerwoman (Jig)",
    "composer": "爱尔兰传统民谣 Traditional Irish",
    "category": "beginner",
    "difficulty": 3,
    "difficultyLabel": "3 级",
    "bpm": 162,
    "tempoMarking": "Allegro vivace (Jig)",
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
    "pickupBeats": 0.5,
    "totalBeats": 48,
    "noteCount": 96,
    "description": "1883 年《莱恩猛犸提琴曲集》收录的爱尔兰 6/8 拍双吉格舞曲，G 大调，以跨弦分解和弦为主。",
    "techniqueFocus": [
      "6/8 拍吉格律动",
      "跨弦保留指支点",
      "上下弓重音平衡"
    ],
    "accentColor": "#22c55e",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vbg-irish-washerwoman.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "cuthbertLab/music21",
    "popularityScore": 92,
    "names": {
      "officialZh": "爱尔兰洗衣妇",
      "officialEn": "The Irish Washerwoman",
      "original": "Irish Wash-Woman — Jig (Ryan’s Mammoth Collection)",
      "originalLang": "English"
    },
    "year": "ca. 1792 / 1883",
    "eraOrStyle": "爱尔兰 6/8 拍传统提琴吉格舞曲 · Traditional Irish Double Jig",
    "detailedIntro": "最早见于 1792 年文献记载的《爱尔兰洗衣妇》（The Irish Washerwoman），是广为流传的 6/8 拍双吉格舞曲。本谱采自 music21 语料库收录的 1883 年《莱恩猛犸提琴曲集》（Ryan's Mammoth Collection），G 大调、共 96 个音符。",
    "practiceTips": [
      "6/8 拍若全用分弓，第 1 与第 4 拍重音会分属下弓与上弓；也可试着在拍头使用两连一分弓法让弓向循环更顺。",
      "A 段频繁在 G4 与空弦 D4、A4 之间跳动时，左手三指按住 G4 可作为支点暂留弦上。",
      "B 段冲至 E 弦高音 B5 时把运弓收小至中弓，靠灵活手腕完成。"
    ]
  },
  {
    "id": "vbg-swallowtail-jig",
    "slug": "swallowtail-jig-fiddle",
    "instrument": "violin",
    "titleZh": "燕尾吉格舞曲",
    "titleEn": "Swallowtail Jig",
    "composer": "爱尔兰传统民谣 Traditional Irish",
    "category": "beginner",
    "difficulty": 3,
    "difficultyLabel": "3 级",
    "bpm": 159,
    "tempoMarking": "Allegro leggiero (Jig)",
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
    "totalBeats": 48,
    "noteCount": 87,
    "description": "爱尔兰 e 小调传统 6/8 拍吉格舞曲，采自 1883 年《莱恩猛犸提琴曲集》，练习纯五度搭桥。",
    "techniqueFocus": [
      "纯五度手指搭桥",
      "临时变音反应",
      "6/8 拍跨弦弹性"
    ],
    "accentColor": "#818cf8",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vbg-swallowtail-jig.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "cuthbertLab/music21",
    "popularityScore": 90,
    "names": {
      "officialZh": "燕尾吉格舞曲",
      "officialEn": "The Swallowtail Jig",
      "original": "Swallow-Tail — Jig (Ryan’s Mammoth Collection)",
      "originalLang": "English"
    },
    "year": "1883",
    "eraOrStyle": "爱尔兰 e 小调传统提琴吉格 · Irish Minor Fiddle Jig",
    "detailedIntro": "《燕尾吉格》（Swallowtail Jig）是凯尔特提琴入门常备的小调吉格舞曲。本谱取自 music21 收录的 1883 年《莱恩猛犸提琴曲集》，e 小调 6/8 拍、共 87 个音符，A 段在 e 小调与 D 大调三和弦间摆荡，B 段升至 E 弦音区。",
    "practiceTips": [
      "第一小节 D 弦一指 E4 与 A 弦一指 B4 交替时，食指可轻搭在两弦纯五度位置上，减少跳弦噪音。",
      "留意谱中两处变音：A 段的 C♯5（A 弦高二指）与 B 段的 D♯5（A 弦高三指）。",
      "用轻快的中弓拉奏，突出每小节第 1 与第 4 拍的舞蹈重心。"
    ]
  },
  {
    "id": "vbg-kesh-jig",
    "slug": "the-kesh-jig-fiddle",
    "instrument": "violin",
    "titleZh": "凯什吉格舞曲",
    "titleEn": "The Kesh Jig (Kerrigan's Jig)",
    "composer": "爱尔兰传统民谣 Traditional Irish",
    "category": "beginner",
    "difficulty": 2,
    "difficultyLabel": "2 级",
    "bpm": 156,
    "tempoMarking": "Allegro giocoso (Jig)",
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
    "pickupBeats": 0.5,
    "totalBeats": 48,
    "noteCount": 86,
    "description": "爱尔兰传统聚会常见的 G 大调 6/8 拍吉格舞曲，主段为六声音阶，尾句升到高音 B5。",
    "techniqueFocus": [
      "附点接三连八分",
      "三指保留换弦",
      "E 弦高音发音"
    ],
    "accentColor": "#10b981",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vbg-kesh-jig.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "syntithenai/abc2book",
    "popularityScore": 91,
    "names": {
      "officialZh": "凯什吉格舞曲",
      "officialEn": "The Kesh Jig",
      "original": "The Kesh Jig / Kerrigan's Jig",
      "originalLang": "English"
    },
    "year": "19th Century",
    "eraOrStyle": "爱尔兰传统聚会首席吉格 · Irish Session Standard Jig",
    "detailedIntro": "得名于北爱尔兰弗马纳郡凯什村的传统舞曲《凯什吉格》（The Kesh Jig），是爱尔兰传统音乐聚会（Session）的常见入门曲目。本谱取自 syntithenai/abc2book，G 大调 6/8 拍、16 小节、86 个音符，结尾直达高音 B5。",
    "practiceTips": [
      "每句开头的附点四分音符 G4 拉得饱满有弹性，带动后续三连八分音符自然推进。",
      "E 弦与 A 弦三指 D5 反复交替时，三指稳住 A 弦 D5 不抬，只靠右手手腕轻巧过弦。",
      "末句从 B5 回落主音 G5 时，确保 E 弦低二指 G5 音高稳定不偏高。"
    ]
  },
  {
    "id": "vbg-soldiers-joy",
    "slug": "soldiers-joy-fiddle-reel",
    "instrument": "violin",
    "titleZh": "士兵的喜悦（里尔舞曲）",
    "titleEn": "Soldier's Joy (Reel)",
    "composer": "苏格兰-美国传统民谣 Traditional",
    "category": "beginner",
    "difficulty": 3,
    "difficultyLabel": "3 级",
    "bpm": 108,
    "tempoMarking": "Allegro spirito (Reel)",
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
    "pickupBeats": 0.5,
    "totalBeats": 32,
    "noteCount": 111,
    "description": "1756 年已有记载的苏格兰与北美传统里尔舞曲，D 大调 2/4 拍，适合练习快速十六分分弓。",
    "techniqueFocus": [
      "保留指分解和弦",
      "十六分快弓颗粒",
      "A 弦与 E 弦快换"
    ],
    "accentColor": "#f59e0b",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vbg-soldiers-joy.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "cuthbertLab/music21",
    "popularityScore": 93,
    "names": {
      "officialZh": "士兵的喜悦",
      "officialEn": "Soldier's Joy",
      "original": "Soldiers' Joy (Ryan's Mammoth Collection)",
      "originalLang": "English"
    },
    "year": "1756 / 1883",
    "eraOrStyle": "苏格兰与北美古风提琴第一名曲 · Classic Scottish-American Reel",
    "detailedIntro": "早在 1756 年已有记载的传统里尔舞曲《士兵的喜悦》（Soldier's Joy），在苏格兰、爱尔兰与美国阿巴拉契亚地区均广为流传。本谱采自 music21 收录的 1883 年《莱恩猛犸提琴曲集》，D 大调 2/4 拍、共 111 个音符。",
    "practiceTips": [
      "A 段 A4–F♯4–D4–F♯4 音型中，二指稳按 D 弦 F♯4 保留不动，配合空弦 D4 和 A4 轻松完成。",
      "两个弱起十六分音符用轻巧上弓带入第一拍下弓，让强拍重音扎实清晰。",
      "B 段在 E 弦与 A 弦间模进时保持匀速，避免越拉越赶。"
    ]
  },
  {
    "id": "vbg-arkansas-traveler",
    "slug": "arkansas-traveler-fiddle-reel",
    "instrument": "violin",
    "titleZh": "阿肯色旅人（里尔舞曲）",
    "titleEn": "Arkansas Traveler (Reel)",
    "composer": "桑福德·福克纳 Sanford C. Faulkner",
    "category": "beginner",
    "difficulty": 3,
    "difficultyLabel": "3 级",
    "bpm": 104,
    "tempoMarking": "Allegro giocoso (Reel)",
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
    "pickupBeats": 0.5,
    "totalBeats": 32.5,
    "noteCount": 106,
    "description": "19 世纪美国传统里尔舞曲，D 大调 2/4 拍，横跨 G 弦低音区至 E 弦高音 A5。",
    "techniqueFocus": [
      "低音与高音对比",
      "弱起与同音连击",
      "快速交替过弦"
    ],
    "accentColor": "#fb923c",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vbg-arkansas-traveler.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "cuthbertLab/music21",
    "popularityScore": 90,
    "names": {
      "officialZh": "阿肯色旅人",
      "officialEn": "The Arkansas Traveler",
      "original": "Arkansas Traveller — Reel (Cole / Ryan 1883)",
      "originalLang": "English"
    },
    "year": "ca. 1840 / 1883",
    "eraOrStyle": "美国边疆传奇提琴里尔 · Classic American Frontier Reel",
    "detailedIntro": "约 1840 年流传于美国中南部的传统提琴曲，1949 年成为阿肯色州历史州歌，相传与福克纳上校补全后半段琴曲的民间故事有关。本谱取自 1883 年《莱恩猛犸提琴曲集》，D 大调 2/4 拍、106 个音符，A 段居低弦、B 段跃上高弦。",
    "practiceTips": [
      "A 段下行至 G 弦高二指 B3 与一指 A3 时，右肘自然抬高以拉出结实的低音。",
      "B 段进入 E 弦高音 A5 与自然 G5（低二指）交替，手指起落干净利落。",
      "结尾句连续跨三弦下行时，右手手腕顺势圆滑过渡。"
    ]
  },
  {
    "id": "vbg-masons-apron",
    "slug": "masons-apron-double-stop-reel",
    "instrument": "violin",
    "titleZh": "石匠的围裙（里尔舞曲）",
    "titleEn": "The Mason's Apron (Reel)",
    "composer": "凯尔特传统民谣 Traditional Celtic",
    "category": "beginner",
    "difficulty": 4,
    "difficultyLabel": "4 级",
    "bpm": 176,
    "tempoMarking": "Allegro vivace (Reel)",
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
    "pickupBeats": 1,
    "totalBeats": 72,
    "noteCount": 161,
    "description": "凯尔特传统炫技里尔舞曲，A 大调 4/4 拍，B 段保留 16 处真实双音持续音。",
    "techniqueFocus": [
      "双音持续音擦奏",
      "同音三连音快擦",
      "双弦五度共振"
    ],
    "accentColor": "#ec4899",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vbg-masons-apron.json",
    "maxPolyphony": 2,
    "chordCount": 16,
    "sourceRepo": "Bill-Gray/abc",
    "popularityScore": 93,
    "names": {
      "officialZh": "石匠的围裙",
      "officialEn": "The Mason's Apron",
      "original": "The Mason's Apron",
      "originalLang": "English"
    },
    "year": "ca. 1790",
    "eraOrStyle": "凯尔特双音换弦传统里尔 · Double-Stop Celtic Showpiece Reel",
    "detailedIntro": "诞生于 18 世纪末苏格兰并流传至爱尔兰与北美的传统里尔舞曲《石匠的围裙》（The Mason's Apron）。本谱取自 Bill-Gray/abc，A 大调 4/4 拍、共 161 个音符，B 段完整保留 16 处 A 弦与 E 弦同步发声的提琴双音。",
    "practiceTips": [
      "B 段拉奏 C♯5+E5 与 C♯5+F♯5 双音时，二指稳立 A 弦 C♯5 不动，同时避免碰哑空弦 E5。",
      "后续 D5+F♯5 与 D5+G♯5 双音小节里，三指按稳 A 弦 D5，一指与二指在 E 弦灵活交替。",
      "同音三连音装饰只用极小幅度的手腕快擦，避免拉大弓拖慢节奏。"
    ]
  },
  {
    "id": "vbg-drowsy-maggie",
    "slug": "drowsy-maggie-fiddle-reel",
    "instrument": "violin",
    "titleZh": "困倦的玛吉（里尔舞曲）",
    "titleEn": "Drowsy Maggie (Reel)",
    "composer": "爱尔兰传统民谣 Traditional Irish",
    "category": "beginner",
    "difficulty": 3,
    "difficultyLabel": "3 级",
    "bpm": 180,
    "tempoMarking": "Allegro energico (Reel)",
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
    "totalBeats": 64,
    "noteCount": 116,
    "description": "1903 年《奥尼尔爱尔兰音乐集》收录的经典里尔舞曲，2/2 拍，两升号调号呈 E 多利亚色彩。",
    "techniqueFocus": [
      "多利亚调式指位",
      "低音重音支点",
      "快速贴弦滚弓"
    ],
    "accentColor": "#14b8a6",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vbg-drowsy-maggie.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "cuthbertLab/music21",
    "popularityScore": 91,
    "names": {
      "officialZh": "困倦的玛吉",
      "officialEn": "Drowsy Maggie",
      "original": "Drowsy Maggie — Reel (O'Neill's Music of Ireland #1425)",
      "originalLang": "English"
    },
    "year": "1903",
    "eraOrStyle": "爱尔兰 E 多利亚模态首席里尔 · Iconic Irish Dorian Reel",
    "detailedIntro": "收录于 1903 年弗朗西斯·奥尼尔编撰的《爱尔兰音乐集》（O'Neill's Music of Ireland）第 1425 首。本谱采自 music21 语料库，2/2 拍、116 个音符，采用两升号调号（b 小调/D 大调音列），主音落在 E 上形成 E 多利亚调式特征。",
    "practiceTips": [
      "A 段开头 D 弦一指 E4 下弓咬弦明确，建立清晰的低音支点。",
      "因曲目为 E 多利亚调式，A 弦二指全程使用高二指 C♯5，不要误按为还原 C5。",
      "快速过弦乐句保持小臂和手腕松弛，让琴弓贴弦流畅转动。"
    ]
  },
  {
    "id": "vbg-turkey-in-the-straw",
    "slug": "turkey-in-the-straw-fiddle",
    "instrument": "violin",
    "titleZh": "草堆里的火鸡",
    "titleEn": "Turkey in the Straw",
    "composer": "美国传统民谣 Traditional American",
    "category": "beginner",
    "difficulty": 2,
    "difficultyLabel": "2 级",
    "bpm": 144,
    "tempoMarking": "Allegro giocoso",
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
    "pickupBeats": 1,
    "totalBeats": 64,
    "noteCount": 91,
    "description": "19 世纪美国传统乡村舞曲，G 大调 4/4 拍，音域覆盖 G3–B5，练习活泼分弓。",
    "techniqueFocus": [
      "四弦跨度分弓",
      "G 弦低音指位",
      "副歌切分重音"
    ],
    "accentColor": "#eab308",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vbg-turkey-in-the-straw.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "jukedeck/nottingham-dataset",
    "popularityScore": 89,
    "names": {
      "officialZh": "草堆里的火鸡",
      "officialEn": "Turkey in the Straw",
      "original": "Turkey in the Straw (Natchez Under the Hill)",
      "originalLang": "English"
    },
    "year": "ca. 1820s",
    "eraOrStyle": "美国乡村谷仓舞会提琴名曲 · American Barn-Dance Fiddle Tune",
    "detailedIntro": "约 1820 年代已流传于美国密西西比河流域，早期曾称《山脚下的纳奇兹》（Natchez Under the Hill）。本谱取自 Nottingham Dataset，G 大调 4/4 拍、共 91 个音符，A 段下行至 G 弦二指 B3，B 段转向 A 弦与 E 弦副歌。",
    "practiceTips": [
      "开篇两个弱起八分音符用轻快上弓带入第一拍强音 G4，把握欢快的舞曲节奏。",
      "A 段连接 G 弦高二指 B3 与空弦 D4 时，注意 B3 与一指 A3 保持全音间距。",
      "B 段副歌的四分音符接双八分动机中，四分音符略微加长用弓突出拍点。"
    ]
  },
  {
    "id": "vbg-sailors-hornpipe",
    "slug": "sailors-hornpipe-fiddle",
    "instrument": "violin",
    "titleZh": "水手号角舞曲",
    "titleEn": "The Sailor's Hornpipe (College Hornpipe)",
    "composer": "英国传统民谣 Traditional English",
    "category": "beginner",
    "difficulty": 3,
    "difficultyLabel": "3 级",
    "bpm": 148,
    "tempoMarking": "Allegro marziale (Hornpipe)",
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
    "pickupBeats": 1,
    "totalBeats": 64,
    "noteCount": 112,
    "description": "18 世纪英国传统航海号角舞曲，D 大调 2/2 拍，训练挺拔分弓与句尾重音收拍。",
    "techniqueFocus": [
      "句尾重音收拍",
      "跨弦清晰分弓",
      "临时升 G4 定位"
    ],
    "accentColor": "#0ea5e9",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vbg-sailors-hornpipe.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "cuthbertLab/music21",
    "popularityScore": 91,
    "names": {
      "officialZh": "水手号角舞曲（学院号角舞曲）",
      "officialEn": "The Sailor's Hornpipe (The College Hornpipe)",
      "original": "The Sailor's Hornpipe (O'Neill's #1577)",
      "originalLang": "English"
    },
    "year": "ca. 1797 / 1903",
    "eraOrStyle": "英伦航海提琴号角舞曲代表作 · Classic Nautical Hornpipe",
    "detailedIntro": "最早于 1797 年以《学院号角舞曲》（College Hornpipe）之名出版，源自英国帆船时代水手甲板舞蹈。本谱取自 1903 年《奥尼尔爱尔兰音乐集》（第 1577 首，经由 music21 收录），D 大调 2/2 拍、共 112 个音符。",
    "practiceTips": [
      "号角舞曲比里尔舞曲更注重稳健踏步感，不要一味求快，每四小节结尾收音干脆有力。",
      "第六小节向 A 大调过渡出现临时升 G4（D 弦高三指紧贴四指 A4），提前做好指距调整。",
      "中弓分弓保持弓毛贴弦清晰，让每颗八分音符粒粒分明。"
    ]
  },
  {
    "id": "vbg-ocarolan-concerto",
    "slug": "ocarolan-concerto-fiddle",
    "instrument": "violin",
    "titleZh": "奥卡罗兰协奏曲",
    "titleEn": "O'Carolan's Concerto",
    "composer": "图尔洛赫·奥卡罗兰 Turlough O'Carolan",
    "category": "beginner",
    "difficulty": 3,
    "difficultyLabel": "3 级",
    "bpm": 78,
    "tempoMarking": "Allegro grazioso",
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
    "pickupBeats": 0.75,
    "totalBeats": 64,
    "noteCount": 221,
    "description": "爱尔兰盲竖琴家奥卡罗兰约 1715 年作品，D 大调 2/4 拍，融合巴洛克模进与民谣旋律。",
    "techniqueFocus": [
      "十六分阶梯模进",
      "分解和弦跳进",
      "颗粒分明中弓"
    ],
    "accentColor": "#f59e0b",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vbg-ocarolan-concerto.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "cuthbertLab/music21",
    "popularityScore": 90,
    "names": {
      "officialZh": "奥卡罗兰协奏曲",
      "officialEn": "O'Carolan's Concerto (Mrs. Power)",
      "original": "O'Carolan's Concerto (Mrs. Power)",
      "originalLang": "Irish"
    },
    "year": "ca. 1715 / 1903",
    "eraOrStyle": "爱尔兰巴洛克吟游竖琴/提琴杰作 · Celtic-Baroque Crossover Masterpiece",
    "detailedIntro": "爱尔兰吟游竖琴师兼作曲家图尔洛赫·奥卡罗兰（1670–1738）受意大利巴洛克音乐影响创作，相传作于都柏林献给鲍尔夫人。本谱取自 1903 年《奥尼尔爱尔兰音乐集》（第 633 首），D 大调 2/4 拍、共 32 小节、221 个音符。",
    "practiceTips": [
      "十六分音符阶梯模进在每拍强位稍作重音提示，让和声走向清楚明了。",
      "空弦 D4、A4 与高音 F♯5、A5、B5 之间大幅折返时，保持左手掌稳定。",
      "用清晰干脆的中弓分弓拉奏，控制左右手整齐同步。"
    ]
  },
  {
    "id": "vbg-red-apple-rag",
    "slug": "red-apple-rag-fiddle",
    "instrument": "violin",
    "titleZh": "红苹果拉格",
    "titleEn": "Red Apple Rag",
    "composer": "美国传统民谣 Traditional American",
    "category": "beginner",
    "difficulty": 4,
    "difficultyLabel": "4 级",
    "bpm": 112,
    "tempoMarking": "Allegro swingato (Rag)",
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
    "totalBeats": 129,
    "noteCount": 241,
    "description": "20 世纪初美国拉格泰姆提琴曲，G 大调 4/4 拍，包含切分重音与蓝调半音经过音。",
    "techniqueFocus": [
      "切分摇摆运弓",
      "蓝调半音指法",
      "第一把位全四弦"
    ],
    "accentColor": "#ef4444",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vbg-red-apple-rag.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "MutopiaProject",
    "popularityScore": 88,
    "names": {
      "officialZh": "红苹果拉格",
      "officialEn": "Red Apple Rag",
      "original": "Red Apple Rag",
      "originalLang": "English"
    },
    "year": "Early 20th Century",
    "eraOrStyle": "美国乡村蓝草与拉格泰姆提琴名曲 · American Fiddle Rag",
    "detailedIntro": "20 世纪初拉格泰姆风潮影响北美乡村提琴音乐后形成的美式提琴曲，至今常用于老派提琴与蓝草演奏。本谱取自 MutopiaProject 公版提琴谱，G 大调 4/4 拍、241 个音符，穿插还原 F 与降 B 等蓝调色彩变音。",
    "practiceTips": [
      "遇到弱拍切分长音时给予果断弓速，突出反拍切分律动。",
      "留意还原 F5、降 B4 等半音经过音的指距变化，切换要干脆准确。",
      "G、D 低音弦段落适当增加手臂重量，E 弦段落则保持轻巧明亮。"
    ]
  },
  {
    "id": "vbg-weber-country-dance",
    "slug": "weber-country-dance-violin",
    "instrument": "violin",
    "titleZh": "韦伯乡村舞曲",
    "titleEn": "Country Dance (Écossaise)",
    "composer": "卡尔·玛丽亚·冯·韦伯 Carl Maria von Weber",
    "category": "beginner",
    "difficulty": 4,
    "difficultyLabel": "4 级",
    "bpm": 116,
    "tempoMarking": "Allegro scherzando",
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
    "pickupBeats": 1.5,
    "totalBeats": 219.5,
    "noteCount": 370,
    "description": "韦伯 1802 年创作的乡村舞曲（苏格兰风格），D 大调 3/4 拍，含 G 大调 Trio 与高音 F♯6。",
    "techniqueFocus": [
      "连十六分接跳弓",
      "G 大调 Trio 换色",
      "第三把位入门"
    ],
    "accentColor": "#22c55e",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vbg-weber-country-dance.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "crescendoacademyec/inicio",
    "popularityScore": 87,
    "names": {
      "officialZh": "乡村舞曲",
      "officialEn": "Country Dance (from Six Écossaises, J. 29–34)",
      "original": "Écossaise / Deutscher Tanz",
      "originalLang": "German"
    },
    "year": "1802",
    "eraOrStyle": "早期浪漫派轻巧跳弓舞曲 · Early Romantic Country Dance",
    "detailedIntro": "由卡尔·玛丽亚·冯·韦伯于 1802 年创作的早期舞曲小品。本谱共 73 小节、370 个音符，D 大调 3/4 拍，主部以轻快的十六分音符与断奏八分音符为主，中段 Trio 转为 G 大调连弓，最高音触及第三把位 F♯6。",
    "practiceTips": [
      "主部“两个连弓十六分音符 + 两个断奏八分音符”中，后两音在弓中平衡点轻提，不要拉重。",
      "移向第三把位 E6–F♯6 前，左手拇指提前放松随手掌平稳上移，不要靠手指硬够。",
      "进入 G 大调 Trio 后把弓毛平稳贴弦，改用流畅连贯的歌唱弓法。"
    ]
  },
  {
    "id": "vbg-dittersdorf-german-dance",
    "slug": "dittersdorf-german-dance-violin",
    "instrument": "violin",
    "titleZh": "迪特斯多夫德国舞曲",
    "titleEn": "German Dance (Deutscher Tanz)",
    "composer": "卡尔·迪特斯·冯·迪特斯多夫 Carl Ditters von Dittersdorf",
    "category": "beginner",
    "difficulty": 3,
    "difficultyLabel": "3 级",
    "bpm": 108,
    "tempoMarking": "Allegretto grazioso",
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
    "pickupBeats": 0.5,
    "totalBeats": 72,
    "noteCount": 156,
    "description": "维也纳古典名家迪特斯多夫的德国舞曲，D 大调 3/8 拍，共 48 小节含 G 大调 Trio。",
    "techniqueFocus": [
      "3/8 拍古典律动",
      "跨弦八度跳进",
      "乐句回声对比"
    ],
    "accentColor": "#f97316",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vbg-dittersdorf-german-dance.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "crescendoacademyec/inicio",
    "popularityScore": 85,
    "names": {
      "officialZh": "德国舞曲",
      "officialEn": "German Dance in D Major",
      "original": "Deutscher Tanz",
      "originalLang": "German"
    },
    "year": "ca. 1785",
    "eraOrStyle": "维也纳古典早期兰德勒舞曲 · Classical Viennese Deutscher Tanz",
    "detailedIntro": "卡尔·迪特斯·冯·迪特斯多夫（1739–1799）是 18 世纪维也纳著名小提琴家与作曲家，曾与海顿、莫扎特同台演奏弦乐四重奏。本谱为 D 大调 3/8 拍《德国舞曲》（Deutscher Tanz），共 48 小节、156 个音符，含 G 大调 Trio。",
    "practiceTips": [
      "3/8 拍每小节第一拍下弓稳健有力，第二、三拍自然轻收，体现兰德勒式三拍子步态。",
      "跨弦大跳（如 D4 跳向 B4 或 D5）时提前平滑过渡右肘，避免硬折换弦。",
      "重复乐句可做出清晰的强弱回声对比（f 与 p），让方整结构更生动。"
    ]
  },
  {
    "id": "vbg-haste-to-the-wedding",
    "slug": "haste-to-the-wedding-fiddle-jig",
    "instrument": "violin",
    "titleZh": "赶赴婚礼（吉格舞曲）",
    "titleEn": "Haste to the Wedding (Jig)",
    "composer": "英伦-爱尔兰传统民谣 Traditional",
    "category": "beginner",
    "difficulty": 2,
    "difficultyLabel": "2 级",
    "bpm": 156,
    "tempoMarking": "Allegro festivo (Jig)",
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
    "pickupBeats": 0.5,
    "totalBeats": 48,
    "noteCount": 91,
    "description": "1767 年起流传于英伦与爱尔兰的传统婚礼吉格舞曲，D 大调 6/8 拍，B 段跃到高音 B5。",
    "techniqueFocus": [
      "跨弦直跃高音",
      "四指轻巧伸展",
      "6/8 拍弓段回收"
    ],
    "accentColor": "#fbbf24",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vbg-haste-to-the-wedding.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "cuthbertLab/music21",
    "popularityScore": 87,
    "names": {
      "officialZh": "赶赴婚礼",
      "officialEn": "Haste to the Wedding",
      "original": "Haste to the Wedding — Jig (Ryan's Mammoth Collection)",
      "originalLang": "English"
    },
    "year": "1767 / 1883",
    "eraOrStyle": "凯尔特传统婚礼喜庆吉格 · Traditional Wedding Jig",
    "detailedIntro": "最早见于 1767 年詹姆斯·奥斯瓦尔德为伦敦哑剧《精灵的奇袭》所写配乐，后融入爱尔兰与苏格兰民间传统婚礼曲目。本谱采自 1883 年《莱恩猛犸提琴曲集》（music21 收录），D 大调 6/8 拍、共 91 个音符。",
    "practiceTips": [
      "A 段从 D 弦经 A 弦直接跨向 E 弦高音 A5 时，提前放低右肘对准 E 弦平面，避免蹭到邻弦。",
      "B 段频繁触及 E 弦四指 B5 与三指 A5，左手手掌略微靠向琴颈上方，让小指圆润落弦。",
      "保持 6/8 拍轻快的弹性律动，句尾主音 D4/D5 清晰收束。"
    ]
  },
  {
    "id": "vbg-devils-dream",
    "slug": "devils-dream-fiddle-reel",
    "instrument": "violin",
    "titleZh": "魔鬼之梦（里尔舞曲）",
    "titleEn": "The Devil's Dream (Reel)",
    "composer": "苏格兰-北美传统民谣 Traditional",
    "category": "beginner",
    "difficulty": 4,
    "difficultyLabel": "4 级",
    "bpm": 114,
    "tempoMarking": "Allegro fuoco (Reel)",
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
    "pickupBeats": 0.5,
    "totalBeats": 32,
    "noteCount": 120,
    "description": "源自 18 世纪末苏格兰的北美里尔舞曲，A 大调 2/4 拍，保留原谱四指与空弦交替指法。",
    "techniqueFocus": [
      "空弦四指交替",
      "高速过弦腕动",
      "A 大调高指框架"
    ],
    "accentColor": "#f43f5e",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vbg-devils-dream.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "cuthbertLab/music21",
    "popularityScore": 91,
    "names": {
      "officialZh": "魔鬼之梦",
      "officialEn": "The Devil's Dream",
      "original": "Devil's Dream — Reel (Ryan's Mammoth Collection)",
      "originalLang": "English"
    },
    "year": "ca. 1792 / 1883",
    "eraOrStyle": "经典跨弦交替炫技里尔 · Classic Bariolage Fiddle Reel",
    "detailedIntro": "源自 18 世纪末苏格兰舞曲《魔鬼混进裁缝铺》（The De'il Among the Tailors），后在北美定型为《魔鬼之梦》。本谱取自 1883 年《莱恩猛犸提琴曲集》（music21），A 大调 2/4 拍、120 个音符，B 段保留了四指按音与空弦交替的传统炫技指法。",
    "practiceTips": [
      "A 段 E 弦反复折返音型中，左手指尖低抬快落，保持清晰均匀的颗粒度。",
      "B 段可按原谱提示交替使用 A 弦四指 E5 与空弦 E5，体验双色交替过弦效果。",
      "右手大臂停留在 A、E 两弦交界平面，仅靠手腕小幅圆周摆动完成换弦。"
    ]
  },
  {
    "id": "vbg-harvest-home-hornpipe",
    "slug": "harvest-home-hornpipe-fiddle",
    "instrument": "violin",
    "titleZh": "丰收归家（号角舞曲）",
    "titleEn": "The Harvest Home (Hornpipe)",
    "composer": "爱尔兰传统民谣 Traditional Irish",
    "category": "beginner",
    "difficulty": 3,
    "difficultyLabel": "3 级",
    "bpm": 144,
    "tempoMarking": "Allegro moderato (Hornpipe)",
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
    "pickupBeats": 1,
    "totalBeats": 64,
    "noteCount": 130,
    "description": "1903 年《奥尼尔爱尔兰音乐集》收录的 D 大调号角舞曲，2/2 拍，含分解和弦与三连音装饰。",
    "techniqueFocus": [
      "分解和弦保留指",
      "三连音圆润加花",
      "号角舞曲弹性"
    ],
    "accentColor": "#f59e0b",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vbg-harvest-home-hornpipe.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "cuthbertLab/music21",
    "popularityScore": 88,
    "names": {
      "officialZh": "丰收归家号角舞曲",
      "officialEn": "The Harvest Home Hornpipe",
      "original": "The Harvest Home (O'Neill's #1603)",
      "originalLang": "English"
    },
    "year": "ca. 1830s / 1903",
    "eraOrStyle": "爱尔兰首席传统号角舞曲 · Classic Irish Session Hornpipe",
    "detailedIntro": "收录于 1903 年《奥尼尔爱尔兰音乐集》（第 1603 首，music21 收录）的传统爱尔兰号角舞曲《丰收归家》（The Harvest Home）。全曲 D 大调 2/2 拍、共 130 个音符，由主三和弦与属七和弦分解音型及三连音加花构成。",
    "practiceTips": [
      "第一小节 D4–A4–F♯4–A4 音型中，二指按住 D 弦 F♯4 保留不动，右手腕往返 D、A 两弦即可。",
      "八分三连音装饰音一弓三音紧凑顺滑，自然带入下一拍强音。",
      "保持稳健的中速步态，突出每小节两拍的支点重音。"
    ]
  },
  {
    "id": "vbg-flowers-of-edinburgh",
    "slug": "flowers-of-edinburgh-fiddle-reel",
    "instrument": "violin",
    "titleZh": "爱丁堡之花（里尔舞曲）",
    "titleEn": "The Flowers of Edinburgh (Reel)",
    "composer": "詹姆斯·奥斯瓦尔德 / 苏格兰传统民谣 James Oswald / Traditional Scottish",
    "category": "beginner",
    "difficulty": 3,
    "difficultyLabel": "3 级",
    "bpm": 172,
    "tempoMarking": "Allegro grazioso (Reel)",
    "timeSignature": {
      "numerator": 2,
      "denominator": 2
    },
    "keySignature": {
      "tonic": "G",
      "mode": "major",
      "sharps": 1,
      "labelZh": "G 大调 (1♯)",
      "labelEn": "G Major (1♯)"
    },
    "pickupBeats": 1,
    "totalBeats": 64,
    "noteCount": 112,
    "description": "约 1742 年苏格兰作曲家奥斯瓦尔德发表的里尔舞曲，G 大调 2/2 拍，音域舒展到高音 B5。",
    "techniqueFocus": [
      "拱形歌唱旋律",
      "高音区明亮发音",
      "跨弦低二指切换"
    ],
    "accentColor": "#a855f7",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vbg-flowers-of-edinburgh.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "cuthbertLab/music21",
    "popularityScore": 89,
    "names": {
      "officialZh": "爱丁堡之花",
      "officialEn": "The Flowers of Edinburgh",
      "original": "Flowers of Edinburg — Reel (Ryan's Mammoth Collection)",
      "originalLang": "English"
    },
    "year": "ca. 1742 / 1883",
    "eraOrStyle": "苏格兰低地古典提琴里尔名篇 · Classic Scottish Lowland Reel",
    "detailedIntro": "约 1742 年由苏格兰作曲家兼大提琴家詹姆斯·奥斯瓦尔德发表的《爱丁堡之花》（The Flowers of Edinburgh），至今在苏格兰与北美舞会中常见。本谱采自 1883 年《莱恩猛犸提琴曲集》，G 大调 2/2 拍、共 112 个音符。",
    "practiceTips": [
      "A 段旋律线条较长，拉奏时注意连贯舒展，不要把每个音都切得过短。",
      "B 段在高音 G5、A5、B5 间展开，触弦点略移近琴码以保证高音清晰饱满。",
      "注意 G 大调在 A、E 弦为低二指（C♮5、G5），D 弦为高二指（F♯4），快速上下行时避免混淆。"
    ]
  },
  {
    "id": "vbg-rieding-op35-2",
    "slug": "rieding-concerto-op35-ii-violin",
    "instrument": "violin",
    "titleZh": "里丁格 b 小调协奏曲（第二乐章）",
    "titleEn": "Concerto in B Minor, Op. 35: II. Andante",
    "composer": "奥斯卡·里丁格 Oskar Rieding",
    "category": "beginner",
    "difficulty": 3,
    "difficultyLabel": "3 级",
    "bpm": 66,
    "tempoMarking": "Andante espressivo",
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
    "totalBeats": 138,
    "noteCount": 178,
    "description": "里丁格《b 小调协奏曲》Op. 35 第二乐章，G 大调 6/8 拍行板，练习第一把位抒情长弓。",
    "techniqueFocus": [
      "6/8 拍连贯长弓",
      "宽幅强弱弧线",
      "柔和腕部揉弦"
    ],
    "accentColor": "#60a5fa",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vbg-rieding-op35-2.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "MutopiaProject",
    "popularityScore": 91,
    "names": {
      "officialZh": "b 小调小提琴协奏曲 Op. 35 第二乐章",
      "officialEn": "Violin Concerto in B Minor, Op. 35: II. Andante",
      "original": "Konzert h-Moll für Violine, Op. 35 – II. Andante",
      "originalLang": "German",
      "catalogOpus": "Op. 35, II"
    },
    "year": "1909",
    "eraOrStyle": "浪漫派第一把位抒情慢乐章 · Romantic Concerto Slow Movement",
    "detailedIntro": "《b 小调协奏曲》（Op. 35，1909 年）的抒情慢板核心乐章。本谱取自 MutopiaProject 公版独奏谱，G 大调 6/8 拍、178 个音符，采用三段式结构，音域覆盖 G3 空弦至 E 弦 B5，与第一、三乐章组成完整的第一把位学生协奏曲。",
    "practiceTips": [
      "6/8 拍慢板按每小节两大拍呼吸，运弓贴弦连贯，不要把六个八分音符数得零碎。",
      "长连弓横跨三弦上行时，右臂走出平滑弧线，在句顶高音处自然微增弓速。",
      "连弓换音间配合留指或平稳交接，适度加入温和的手腕揉弦。"
    ]
  },
  {
    "id": "vbg-fairy-dance",
    "slug": "fairy-dance-fiddle-reel",
    "instrument": "violin",
    "titleZh": "仙女之舞（里尔舞曲）",
    "titleEn": "Largo's Fairy Dance (Reel)",
    "composer": "纳撒尼尔·高 Nathaniel Gow",
    "category": "beginner",
    "difficulty": 3,
    "difficultyLabel": "3 级",
    "bpm": 112,
    "tempoMarking": "Allegro leggiero (Reel)",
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
    "totalBeats": 31.5,
    "noteCount": 108,
    "description": "苏格兰提琴家纳撒尼尔·高 1802 年作品，D 大调 2/4 拍，以跨弦三度与八度双音收尾。",
    "techniqueFocus": [
      "A/E 弦保留指交替",
      "四指模进下行",
      "结尾八度双音"
    ],
    "accentColor": "#34d399",
    "previewNotes": [],
    "scoreUrl": "/violin-scores/vbg-fairy-dance.json",
    "maxPolyphony": 2,
    "chordCount": 1,
    "sourceRepo": "Bill-Gray/abc",
    "popularityScore": 89,
    "names": {
      "officialZh": "仙女之舞",
      "officialEn": "Largo's Fairy Dance",
      "original": "Fairy Dance",
      "originalLang": "English"
    },
    "year": "1802",
    "eraOrStyle": "苏格兰提琴宗师经典里尔 · Classic Scottish Fiddle Masterpiece",
    "detailedIntro": "由苏格兰提琴世家传人纳撒尼尔·高（Nathaniel Gow，1763–1831）于 1802 年为爱丁堡舞会创作。本谱取自 Bill-Gray/abc，D 大调 2/4 拍、共 108 个音符，主部在 A、E 两弦间轻快交替，末拍以 1 处 D4+D5 纯八度双音收束。",
    "practiceTips": [
      "A 段 F♯5–F♯5–D5 动机中，E 弦一指 F♯5 与 A 弦三指 D5 可同时轻留弦上，靠手腕小幅摆动换弦。",
      "B 段冲上高音 A5、B5 时左手小指保持弯曲轻点弦面，确保音色清楚。",
      "最后一拍 D4+D5 纯八度双音用干脆下弓同时擦响空弦 D4 与 A 弦三指 D5。"
    ]
  }
];
