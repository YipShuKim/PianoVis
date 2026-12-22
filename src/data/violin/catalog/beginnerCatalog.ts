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
    "description": "以小提琴最明亮通透的 A 大调第一把位写成，将五组核心运弓节奏变奏与纯正的歌唱性主题完整串联。",
    "techniqueFocus": [
      "A 弦与 E 弦第一把位指距（2 指升 C 与 3 指 D 半音紧靠）",
      "十六分音符与八分音符组合的中弓短分弓控制",
      "空弦 E5 换弦时的右手手肘平面预先过渡"
    ],
    "accentColor": "#f59e0b",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.0203,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0372,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0608,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.0777,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1014,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.1182,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.1419,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1588,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1824,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1993,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.223,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.2399,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2635,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2804,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3041,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.3209,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3446,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3615,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3784,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3919,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4088,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4223,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.4392,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.4527,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4696,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4831,
        "d": 0.008,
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
        "s": 0.5135,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.5304,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5439,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5574,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5743,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5878,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6047,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6182,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6351,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.6486,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.6655,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6791,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6959,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7095,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7264,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7399,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7568,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.7703,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7872,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8007,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8176,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8311,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.848,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8615,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.8784,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8919,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9088,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9223,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9392,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.9527,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.9696,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9831,
        "d": 0.008,
        "m": 71,
        "h": 1
      }
    ],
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
    "detailedIntro": "源自十八世纪法国牧歌《妈妈请听我说》（莫扎特曾据此谱写 K. 265 变奏曲），这首 A 大调《小星星主题与变奏》是全球小提琴教学体系的第一块基石。全曲仅使用 A 弦与 E 弦第一把位音高，先通过五段由浅入深的节奏变奏锤炼中弓短促分弓、附点停弓与三连音弹性颗粒感，最后回归宽广连贯的四分音符主题，帮助初学者在最自然的空弦共鸣中建立稳定音准与换弦轨迹。",
    "detailedIntroEn": "Built upon the eighteenth-century French pastoral melody Ah! vous dirai-je, maman immortalized by Mozart, this complete 60-measure A-major violin cycle anchors modern string pedagogy worldwide. Confined entirely to first position on the A and E strings, it progresses through five rhythmic bowing variations—training crisp middle-bow détaché, stopped strokes, and clean string crossings—before blossoming into the singing quarter-note theme.",
    "practiceTips": [
      "A 大调在 A 弦与 E 弦上均为“高二指”排列（1-2 指全音、2-3 指半音紧贴），按弦前保持左手拇指与食指根部松弛不夹琴颈。",
      "演奏前五段快速节奏变奏时将运弓锁定在琴弓中段平衡点附近，仅靠前臂与手腕自然开合驱动，避免大臂僵硬推拉。",
      "从 A 弦三指 D5 跨向 E 弦空弦时，先以右手手肘微调平面再起弓，同时左手手指保留在指板上方随时准备回落。"
    ],
    "practiceTipsEn": [
      "Keep fingers 2 and 3 snug together for the C♯5–D5 and G♯5–A5 semitones while maintaining a soft, unpinched left thumb.",
      "Anchor the rhythmic variations in the middle third of the bow, letting forearm flexion drive crisp strokes without shoulder tension.",
      "Pivot the right elbow quietly toward the E-string plane just ahead of open-E crossings so neighboring strings never whistle."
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
    "description": "旋律由下行的三度分解音程切入，是小提琴初学者摆脱纯级进音阶、建立独立落指与二分音符匀弓的首选小品。",
    "techniqueFocus": [
      "空弦 E5 直接落向 A 弦二指 C♯5 的跨弦预按",
      "四分音符与二分音符交替时的弓速加倍与减速控制",
      "A 弦四音上行级进的均匀弓压"
    ],
    "accentColor": "#38bdf8",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.0156,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.0156,
        "d": 0.0156,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.0313,
        "d": 0.0313,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.0625,
        "d": 0.0156,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0781,
        "d": 0.0156,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0938,
        "d": 0.0313,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.125,
        "d": 0.0156,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1406,
        "d": 0.0156,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1563,
        "d": 0.0156,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.1719,
        "d": 0.0156,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1875,
        "d": 0.0156,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2031,
        "d": 0.0156,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2188,
        "d": 0.0313,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.25,
        "d": 0.0156,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2656,
        "d": 0.0156,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.2813,
        "d": 0.0156,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.2969,
        "d": 0.0156,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.3125,
        "d": 0.0156,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3281,
        "d": 0.0156,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3438,
        "d": 0.0156,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3594,
        "d": 0.0156,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.375,
        "d": 0.0156,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3906,
        "d": 0.0156,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.4063,
        "d": 0.0156,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4219,
        "d": 0.0156,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4375,
        "d": 0.0156,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.4531,
        "d": 0.0156,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.4688,
        "d": 0.0313,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.5,
        "d": 0.0156,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5156,
        "d": 0.0156,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5313,
        "d": 0.0156,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5469,
        "d": 0.0156,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5625,
        "d": 0.0156,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5781,
        "d": 0.0156,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.5938,
        "d": 0.0313,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.625,
        "d": 0.0156,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.6406,
        "d": 0.0156,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.6563,
        "d": 0.0156,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.6719,
        "d": 0.0156,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.6875,
        "d": 0.0156,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.7031,
        "d": 0.0156,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7188,
        "d": 0.0313,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.75,
        "d": 0.0156,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7656,
        "d": 0.0156,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.7813,
        "d": 0.0156,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.7969,
        "d": 0.0156,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.8125,
        "d": 0.0156,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8281,
        "d": 0.0156,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8438,
        "d": 0.0156,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8594,
        "d": 0.0156,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.875,
        "d": 0.0156,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8906,
        "d": 0.0156,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.9063,
        "d": 0.0156,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9219,
        "d": 0.0156,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9375,
        "d": 0.0156,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.9531,
        "d": 0.0156,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.9688,
        "d": 0.0312,
        "m": 73,
        "h": 1
      }
    ],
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
    "detailedIntro": "改编自十九世纪德国经典童谣《小小汉斯》（Hänschen klein），《小划船曲》以明亮的 A 大调铺陈对称工整的十六小节结构。与纯级进旋律不同，乐曲开篇即由 E 弦空弦跳进至 A 弦二指 C♯5，紧接着由三指 D5 落向一指 B4，专门训练初学者在没有相邻手指引导时的独立落指准度，以及句尾二分音符长弓的平稳控速。",
    "detailedIntroEn": "Adapted from the nineteenth-century German children’s air Hänschen klein, Lightly Row introduces young violinists to skips of a third across the E and A strings in radiant A major. Its balanced sixteen-measure phrases pair immediate open-E to C♯5 finger placement with sustained half-note cadences that cultivate steady bow division and resonant tone.",
    "practiceTips": [
      "第一小节拉响 E 弦空弦的同时，左手二指应提前悬停并精准落向 A 弦 C♯5 音位，做到“弓到指先到”。",
      "遇到每两小节句尾的二分音符时，主动将弓速放慢至四分音符的一半，保持贴弦重量均匀而不压死琴弦。",
      "第九至十二小节同音反复乐句中保持指尖垂直立于指板，让四个连续的 B4 与 C♯5 音色通透一致。"
    ],
    "practiceTipsEn": [
      "Hover and place your second finger on C♯5 while open E5 is still ringing in measure 1 so the string crossing speaks cleanly.",
      "Halve your bow speed on the measure-ending half notes to keep bow distribution centered without starving the tone.",
      "Keep fingertips upright and steady during the repeated B4 and C♯5 quarter notes in measures 9–12 for uniform intonation."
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
    "description": "源自德国民谣《狐狸你偷了鹅》，兼具轻快八分音符级进、大跨度四度跳跃与休止符“圆圈回弓”训练。",
    "techniqueFocus": [
      "A 弦一指 B4 横跨至 E 弦三指 A5 的手指搭桥技术",
      "四分休止符期间平稳无声的圆弧提弓回根（Retake）",
      "轻巧颗粒感短分弓与断奏弹性"
    ],
    "accentColor": "#34d399",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.0185,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0185,
        "d": 0.0185,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.037,
        "d": 0.0185,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.0556,
        "d": 0.0185,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0741,
        "d": 0.0185,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.0926,
        "d": 0.0185,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1111,
        "d": 0.0185,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1296,
        "d": 0.0185,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1481,
        "d": 0.0185,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.1667,
        "d": 0.0185,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1852,
        "d": 0.0185,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.2037,
        "d": 0.0185,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.2222,
        "d": 0.037,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2963,
        "d": 0.0185,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.3148,
        "d": 0.0185,
        "m": 74,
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
        "d": 0.0185,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.3704,
        "d": 0.037,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4444,
        "d": 0.0185,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.463,
        "d": 0.0185,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4815,
        "d": 0.0185,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5,
        "d": 0.0185,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5185,
        "d": 0.0185,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.537,
        "d": 0.0185,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.5556,
        "d": 0.0185,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.5741,
        "d": 0.0185,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.5926,
        "d": 0.0185,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.6111,
        "d": 0.0185,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6296,
        "d": 0.0185,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6481,
        "d": 0.0185,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6667,
        "d": 0.0185,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6852,
        "d": 0.0185,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.7037,
        "d": 0.037,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7407,
        "d": 0.0185,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7593,
        "d": 0.0185,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7778,
        "d": 0.0185,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7963,
        "d": 0.0185,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8148,
        "d": 0.0185,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8333,
        "d": 0.0185,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.8519,
        "d": 0.0185,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.8704,
        "d": 0.0185,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.8889,
        "d": 0.0185,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.9074,
        "d": 0.0185,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9259,
        "d": 0.0185,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9444,
        "d": 0.0185,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.963,
        "d": 0.037,
        "m": 69,
        "h": 1
      }
    ],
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
    "detailedIntro": "《风之歌》源自恩斯特·安舒茨于 1824 年整理出版的德国民歌《狐狸，你偷了鹅》。在小提琴 A 大调编配中，这首十四小节短曲极具针对性地引入了两大关键技巧：中段由 E 弦三指高音 A5 与 A 弦三指 D5 构成的五度同指跨弦跳跃，以及句尾四分休止符上优雅划弧回到下半弓的“圆圈回弓”动作。",
    "detailedIntroEn": "Derived from the 1824 German folk tune Fuchs, du hast die Gans gestohlen published by Ernst Anschütz, Song of the Wind packs two essential violin milestones into fourteen spirited measures. Brisk eighth-note scale runs lead directly into fifth leaps across the A and E strings and silent circular bow retakes during the quarter rests.",
    "practiceTips": [
      "第三至六小节在 A 弦与 E 弦高音 A5 之间跳跃时，注意三指不可僵直平躺同时压两弦，而要干净地提指翻越以防杂音。",
      "句末遇到四分音符加四分休止符时，顺着下弓惯性在空中划出自然小圆弧落回中下弓，落弓瞬间先贴弦再发力，杜绝砸弦噪音。",
      "开头四个连续八分音符上行音阶保持指距舒展，三指 D5 切勿偏高。"
    ],
    "practiceTipsEn": [
      "Hop the third finger cleanly between D5 on the A string and A5 on the E string rather than flattening the knuckle across both strings.",
      "During the quarter rests, trace a relaxed circular retake in the air and land silently on the hair before initiating the next down-bow.",
      "Keep the opening eighth-note scale brisk and buoyant in the middle bow without rushing into the fourth-beat leap."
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
    "description": "曲调可追溯至卢梭 1752 年独幕歌剧《乡村卜者》，温暖醇厚的级进线条最适合打磨连贯饱满的歌唱性长弓。",
    "techniqueFocus": [
      "四分音符接两拍二分音符的绵长连贯换弓",
      "中段高音区 F♯5–E5–D5–C♯5 下行音阶的顺滑换弦",
      "指腹柔和触弦与弓毛贴弦深度的自然呼吸"
    ],
    "accentColor": "#fb923c",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.0208,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.0208,
        "d": 0.0104,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.0313,
        "d": 0.0104,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0417,
        "d": 0.0208,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0625,
        "d": 0.0208,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0833,
        "d": 0.0208,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1042,
        "d": 0.0208,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.125,
        "d": 0.0104,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.1354,
        "d": 0.0104,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1458,
        "d": 0.0208,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1667,
        "d": 0.0208,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1875,
        "d": 0.0104,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1979,
        "d": 0.0104,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2083,
        "d": 0.0208,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.2292,
        "d": 0.0208,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.25,
        "d": 0.0104,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.2604,
        "d": 0.0104,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2708,
        "d": 0.0104,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.2813,
        "d": 0.0104,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.2917,
        "d": 0.0417,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3333,
        "d": 0.0208,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.3542,
        "d": 0.0104,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.3646,
        "d": 0.0104,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.375,
        "d": 0.0208,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3958,
        "d": 0.0208,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4167,
        "d": 0.0208,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.4375,
        "d": 0.0208,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.4583,
        "d": 0.0104,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4688,
        "d": 0.0104,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4792,
        "d": 0.0208,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.5,
        "d": 0.0208,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.5208,
        "d": 0.0104,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.5313,
        "d": 0.0104,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5417,
        "d": 0.0208,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5625,
        "d": 0.0208,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5833,
        "d": 0.0208,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6042,
        "d": 0.0208,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.625,
        "d": 0.0417,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6667,
        "d": 0.0208,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.6875,
        "d": 0.0104,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.6979,
        "d": 0.0104,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7083,
        "d": 0.0208,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7292,
        "d": 0.0208,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.75,
        "d": 0.0208,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7708,
        "d": 0.0208,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7917,
        "d": 0.0104,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.8021,
        "d": 0.0104,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8125,
        "d": 0.0208,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8333,
        "d": 0.0208,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8542,
        "d": 0.0104,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8646,
        "d": 0.0104,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.875,
        "d": 0.0208,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.8958,
        "d": 0.0208,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.9167,
        "d": 0.0104,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9271,
        "d": 0.0104,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9375,
        "d": 0.0104,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9479,
        "d": 0.0104,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.9583,
        "d": 0.0417,
        "m": 69,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vbg-go-tell-aunt-rhody.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "crescendoacademyec/inicio",
    "popularityScore": 89,
    "names": {
      "officialZh": "告诉罗迪阿姨",
      "officialEn": "Go Tell Aunt Rhody",
      "original": "Air from Le Devin du village",
      "originalLang": "French"
    },
    "year": "1752",
    "eraOrStyle": "十八世纪歌剧咏叹调民谣化 · Cantabile Bowing",
    "detailedIntro": "美国家喻户晓的民谣《告诉罗迪阿姨》，其旋律真身源自启蒙思想家兼作曲家卢梭 1752 年在枫丹白露首演的喜歌剧《乡村卜者》（Le Devin du village）。A 大调小提琴谱共十二小节，采用经典的再现三段体（ABA）：首尾乐段围绕 A 弦二指 C♯5 温柔起伏，中段跃上 E 弦一指 F♯5 舒展歌唱，是训练右手贴弦深度与换弓无痕衔接的启蒙佳作。",
    "detailedIntroEn": "Tracing its melody back to a gavotte-like air in Jean-Jacques Rousseau’s 1752 opera Le Devin du village before becoming an American folk standard, Go Tell Aunt Rhody nurtures a warm, singing violin sound. Its twelve-measure A-B-A arch centers on C♯5 on the A string before arching gracefully up to F♯5 on the E string.",
    "practiceTips": [
      "与前三首轻快短弓曲目不同，本曲需让弓毛充分贴入琴弦，拉出如人声吟唱般饱满不间断的连音质感。",
      "第五小节跃上 E 弦一指 F♯5 时，注意一指紧靠弦枕侧全音位置，避免受空弦惯性影响按偏高。",
      "每句结尾的二分音符保持弓速平稳延展至最后一刻，不要在句尾过早抽离弓压。"
    ],
    "practiceTipsEn": [
      "Sink the bow hair warmly into the A string for a connected, vocal détaché rather than clipped staccato strokes.",
      "Intone F♯5 cleanly with the first finger on the E string in measure 5, listening against open A4 for a pure major sixth.",
      "Sustain full tone to the very end of each half-note cadence instead of letting the bow wispy out near the tip."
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
    "description": "德国古典作曲家舒尔茨 1794 年名曲，全曲每句均以轻盈的八分音符上弓弱起切入，精准培养弱拍呼吸与弓段分配。",
    "techniqueFocus": [
      "上弓（Up-bow）弱起拍的弓尖/上半弓轻巧起奏",
      "2/4 拍中“四分音符 + 八分音符”不对称时值的弓长平衡",
      "四句平行乐句的渐强与渐弱呼吸塑造"
    ],
    "accentColor": "#a78bfa",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.0156,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.0156,
        "d": 0.0313,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.0469,
        "d": 0.0156,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.0625,
        "d": 0.0156,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.0781,
        "d": 0.0313,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1094,
        "d": 0.0156,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.125,
        "d": 0.0156,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1406,
        "d": 0.0313,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1719,
        "d": 0.0156,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1875,
        "d": 0.0156,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.2031,
        "d": 0.0313,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.25,
        "d": 0.0156,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2656,
        "d": 0.0313,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2969,
        "d": 0.0156,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.3125,
        "d": 0.0156,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3281,
        "d": 0.0313,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3594,
        "d": 0.0156,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.375,
        "d": 0.0156,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3906,
        "d": 0.0313,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4219,
        "d": 0.0156,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.4375,
        "d": 0.0156,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.4531,
        "d": 0.0313,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.5,
        "d": 0.0156,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.5156,
        "d": 0.0313,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5469,
        "d": 0.0156,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5625,
        "d": 0.0156,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5781,
        "d": 0.0313,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6094,
        "d": 0.0156,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.625,
        "d": 0.0156,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6406,
        "d": 0.0313,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.6719,
        "d": 0.0156,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.6875,
        "d": 0.0156,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.7031,
        "d": 0.0313,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.75,
        "d": 0.0156,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.7656,
        "d": 0.0313,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7969,
        "d": 0.0156,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8125,
        "d": 0.0156,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8281,
        "d": 0.0313,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.8594,
        "d": 0.0156,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.875,
        "d": 0.0156,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.8906,
        "d": 0.0313,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9219,
        "d": 0.0156,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9375,
        "d": 0.0156,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9531,
        "d": 0.0469,
        "m": 69,
        "h": 1
      }
    ],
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
    "detailedIntro": "德国作曲家舒尔茨（J. A. P. Schulz）于 1794 年创作的《来吧，孩子们》以淳朴宁静的 2/4 拍律动传唱至今。在小提琴启蒙训练中，这是学生首次接触“上弓弱起（Anacrusis）”的核心教材：由于每小节包含一个四分音符与两个八分音符，必须在弱起上弓时克制用弓长度，才能使整首十六小节旋律始终稳定在舒适的中上半弓区域流淌。",
    "detailedIntroEn": "Composed in 1794 by Johann Abraham Peter Schulz, Ihr Kinderlein, kommet serves as the classic introduction to the up-bow anacrusis (pickup beat). Its gentle 2/4 lilt alternates quarter notes with pairs of eighth notes, teaching violinists how to proportion bow speed so the hand never drifts unintentionally toward the frog or tip.",
    "practiceTips": [
      "开篇弱起八分音符 E5 从上半弓轻轻推弓（上弓）进入，仅用约四分之一弓长，把充沛弓段留给第一拍强拍。",
      "在“一拍四分音符 + 半拍八分音符”交替时，四分音符走弓稍快、单个八分音符走弓减半，避免越拉越偏向弓尖。",
      "第十三小节攀升至 E 弦三指高音 A5 时，用柔和的弓压烘托高潮，再顺畅级进回落至主音。"
    ],
    "practiceTipsEn": [
      "Begin the eighth-note pickup gently on an up-bow in the upper half, using only a short stroke so beat 1 lands comfortably.",
      "Match bow speed to rhythmic duration so the alternating quarter-and-eighth pattern stays centered in the sweet spot of the bow.",
      "Float into high A5 in the third phrase with warm bow speed rather than pressing down tightly on the E string."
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
    "description": "以明朗的 A 大调主三和弦分解琶音（A4–C♯5–E5–A5）昂扬开篇，兼顾附点四分音符弓速控制与三和弦框架音准。",
    "techniqueFocus": [
      "A 大调主三和弦（空弦 A4–二指 C♯5–空弦 E5–三指 A5）八度框架音准",
      "附点四分音符接八分音符的弓段预留与平稳换弓",
      "跨弦分解和弦时的洁净右手平面转换"
    ],
    "accentColor": "#4ade80",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.0313,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0313,
        "d": 0.0104,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.0417,
        "d": 0.0208,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.0625,
        "d": 0.0208,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.0833,
        "d": 0.0208,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.1042,
        "d": 0.0104,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.1146,
        "d": 0.0104,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.125,
        "d": 0.0417,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1667,
        "d": 0.0313,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1979,
        "d": 0.0104,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2083,
        "d": 0.0208,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.2292,
        "d": 0.0208,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.25,
        "d": 0.0417,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.2917,
        "d": 0.0417,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3333,
        "d": 0.0208,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3542,
        "d": 0.0208,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.375,
        "d": 0.0208,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3958,
        "d": 0.0208,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4167,
        "d": 0.0208,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.4375,
        "d": 0.0104,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4479,
        "d": 0.0104,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.4583,
        "d": 0.0417,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5,
        "d": 0.0208,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5208,
        "d": 0.0208,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5417,
        "d": 0.0208,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5625,
        "d": 0.0208,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5833,
        "d": 0.0208,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.6042,
        "d": 0.0104,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6146,
        "d": 0.0104,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.625,
        "d": 0.0417,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6667,
        "d": 0.0313,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6979,
        "d": 0.0104,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.7083,
        "d": 0.0208,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7292,
        "d": 0.0208,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.75,
        "d": 0.0208,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.7708,
        "d": 0.0104,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.7813,
        "d": 0.0104,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.7917,
        "d": 0.0417,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8333,
        "d": 0.0313,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8646,
        "d": 0.0104,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.875,
        "d": 0.0208,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.8958,
        "d": 0.0208,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9167,
        "d": 0.0417,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9583,
        "d": 0.0417,
        "m": 69,
        "h": 1
      }
    ],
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
    "detailedIntro": "德国传统迎春民谣《百鸟归来》（Alle Vögel sind schon da，霍夫曼·冯·法勒斯莱本于 1835 年配词）洋溢着春日朝气。乐曲第一小节便以横跨 A、E 两弦的 A 大调主三和弦分解琶音直冲高音 A5，紧接着在第二小节引入“附点四分音符 + 八分音符”节奏型，是检验第一把位大三和弦共鸣音准与不均等时值弓段规划的理想试金石。",
    "detailedIntroEn": "Set to the beloved German spring air Alle Vögel sind schon da, May Song opens with a jubilant A-major tonic arpeggio spanning a full octave from open A4 to third-finger A5. Measure 2 immediately introduces the dotted-quarter-and-eighth rhythm, training clean chordal hand frames and disciplined bow division.",
    "practiceTips": [
      "第一小节拉奏 A4–C♯5–E5–A5 琶音时，二指按稳 C♯5 后可自然保留在指板上作为把位支点，辅助三指精准定位 E 弦 A5。",
      "第二小节附点四分音符 F♯5 占一拍半，随后的八分音符 G♯5 仅占半拍：上弓拉 G♯5 时切忌猛抽回整根弓而导致重音突兀。",
      "中段（第五至八小节）反复穿插 E 弦与 A 弦换弦，手腕保持柔韧跟随前臂摆动。"
    ],
    "practiceTipsEn": [
      "Keep your second finger lightly anchored on C♯5 during the opening A-major arpeggio to stabilize your first-position hand frame.",
      "On the dotted-quarter F♯5 in measure 2, conserve bow on the following up-bow eighth note G♯5 so it does not poke out with a harsh accent.",
      "Let open A4 and E5 ring sympathetically with third-finger A5 to verify pure octave intonation."
    ]
  },
  {
    "id": "vbg-beethoven-ode-to-joy",
    "slug": "beethoven-ode-to-joy-violin",
    "instrument": "violin",
    "titleZh": "欢乐颂（小提琴版）",
    "titleEn": "Ode to Joy (Violin Solo)",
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
    "description": "选自贝多芬《第九交响曲》终乐章，定于小提琴共鸣最浑厚的 D 大调中低音区，在 D 弦歌唱并下潜至 G 弦属音 A3。",
    "techniqueFocus": [
      "D 弦第一把位自然音阶（D4–E4–F♯4–G4–A4）浑厚饱满的走弓",
      "附点四分音符接八分音符的庄重切分呼吸",
      "第十二小节跨向 G 弦一指低音 A3 的手臂平面抬升"
    ],
    "accentColor": "#eab308",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.0156,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.0156,
        "d": 0.0156,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.0313,
        "d": 0.0156,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0469,
        "d": 0.0156,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0625,
        "d": 0.0156,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0781,
        "d": 0.0156,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0938,
        "d": 0.0156,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.1094,
        "d": 0.0156,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.125,
        "d": 0.0156,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.1406,
        "d": 0.0156,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.1563,
        "d": 0.0156,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.1719,
        "d": 0.0156,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.1875,
        "d": 0.0234,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.2109,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.2188,
        "d": 0.0313,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.25,
        "d": 0.0156,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.2656,
        "d": 0.0156,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.2813,
        "d": 0.0156,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.2969,
        "d": 0.0156,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3125,
        "d": 0.0156,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3281,
        "d": 0.0156,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.3438,
        "d": 0.0156,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.3594,
        "d": 0.0156,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.375,
        "d": 0.0156,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.3906,
        "d": 0.0156,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.4063,
        "d": 0.0156,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.4219,
        "d": 0.0156,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.4375,
        "d": 0.0234,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.4609,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.4688,
        "d": 0.0313,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.5156,
        "d": 0.0156,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.5313,
        "d": 0.0156,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.5469,
        "d": 0.0156,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.5625,
        "d": 0.0156,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.5781,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.5859,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.5938,
        "d": 0.0156,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.6094,
        "d": 0.0156,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.625,
        "d": 0.0156,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.6406,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.6484,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.6563,
        "d": 0.0156,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.6719,
        "d": 0.0156,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.6875,
        "d": 0.0156,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.7031,
        "d": 0.0156,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.7188,
        "d": 0.0313,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.75,
        "d": 0.0156,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.7656,
        "d": 0.0156,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.7813,
        "d": 0.0156,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.7969,
        "d": 0.0156,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8125,
        "d": 0.0156,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8281,
        "d": 0.0156,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.8438,
        "d": 0.0156,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.8594,
        "d": 0.0156,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.875,
        "d": 0.0156,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.8906,
        "d": 0.0156,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.9063,
        "d": 0.0156,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.9219,
        "d": 0.0156,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.9375,
        "d": 0.0234,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.9609,
        "d": 0.008,
        "m": 62,
        "h": 1
      }
    ],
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
    "detailedIntro": "贝多芬《d 小调第九交响曲》（Op. 125，1824 年首演）终乐章的《欢乐颂》主题，仅凭质朴的级进五度音程便铸就了音乐史上最恢宏博大的圣咏。本谱选自开源提琴曲库 D 大调第一把位版本：旋律全程扎根于温润醇厚的 D 弦音区（D4 至空弦 A4），并在第十二小节半终止处沉稳落向 G 弦一指低音属音 A3，让初学者完整体验小提琴中低音弦深沉宽广的箱体共鸣。",
    "detailedIntroEn": "From the choral finale of Beethoven’s Symphony No. 9 in D minor, Op. 125 (1824), the Ode to Joy melody achieves monumental grandeur almost entirely through stepwise motion. Set in resonant D major on the warm D string, this authentic sixteen-measure violin solo dips to first-finger A3 on the G string at the measure-12 half-cadence before returning triumphantly to the main hymn.",
    "practiceTips": [
      "D 弦比 A、E 弦更粗，运弓时右手大臂需自然略高于 A 弦平面，让手臂自然重量沉入琴弦激发琴箱浑厚低频。",
      "第四、八、十六小节的“附点四分音符 + 八分音符 + 二分音符”乐句中，附点音预留弓段，确保二分音符稳定悠长。",
      "第九至十二小节过门乐句连续出现八分音符级进与跨弦，落向 G 弦一指 A3 时提前微抬右肘并听辨与空弦 A4 的纯八度共鸣。"
    ],
    "practiceTipsEn": [
      "Allow natural arm weight to sink into the thicker D string with a slightly higher right-elbow plane for a noble, full-bodied tone.",
      "Save bow length at the end of the dotted quarter notes in measures 4, 8, and 16 so the eighth note transitions smoothly.",
      "At the measure-12 half-cadence on low A3 (G string, first finger), match its pitch cleanly to your open A4 string an octave above."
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
    "description": "英国诗人作曲家贝利 1833 年怀旧名曲，G 大调完整三十二小节含抒情主题与横跨 G、D、A 三弦的十六分音符过弦变奏。",
    "techniqueFocus": [
      "G 大调“低二指”（D 弦 F♯4 与 A 弦 C♮5 指位差异）的敏捷切换",
      "变奏段连弓十六分音符在相邻双弦间如波浪般的腕部换弦",
      "从 G3 空弦到 E5 的宽广音色统一"
    ],
    "accentColor": "#60a5fa",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.0149,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0224,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0448,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0597,
        "d": 0.0299,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.1269,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.1418,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1567,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.1716,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.1866,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.2015,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2164,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.2313,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.2463,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.2612,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.2761,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.291,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.306,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.3209,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3358,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.3507,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.3657,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.3806,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3955,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.4104,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.4254,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.4403,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4552,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.4701,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.4851,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.5,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5224,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5373,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.5522,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.5672,
        "d": 0.0149,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.6045,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.6194,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6343,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.6493,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.6642,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.6791,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.694,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.709,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.7239,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.7388,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7537,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.7687,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.7836,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.7985,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8134,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.8284,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.8433,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.8582,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8731,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.8881,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.903,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.9179,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9328,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.9478,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.9627,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.9776,
        "d": 0.008,
        "m": 71,
        "h": 1
      }
    ],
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
    "detailedIntro": "英国诗人兼作曲家托马斯·海恩斯·贝利于 1833 年谱写的《很久以前》满载温柔怀旧气息。本谱为完整的 G 大调两段式小提琴独奏（共 32 小节）：前半部分在 G、D、A 三根中低音弦上深情吟唱原主题；第十七小节起进入著名的十六分音符分解过弦变奏，主旋律巧妙隐藏在每组音型的骨架音中，是训练右手手腕柔顺换弦与“低二指”音准转换的经典进阶曲。",
    "detailedIntroEn": "Written in 1833 by English poet-composer Thomas Haynes Bayly, Long, Long Ago unfolds here in its complete 32-measure G-major violin setting with variation. The lyrical opening sixteen-bar song across the G, D, and A strings is followed by a flowing sixteenth-note string-crossing variation that teaches supple wrist motion and clear melodic voicing.",
    "practiceTips": [
      "G 大调中，G 弦与 D 弦使用高二指（B3、F♯4），而 A 弦则变为低二指（C♮5 紧贴一指 B4），换弦落指前务必在脑海中预判指距变化。",
      "后十六小节变奏段演奏成对连弓十六分音符过弦时，大臂保持在两弦中间平面，由手腕和小臂做最小幅度的柔顺摆动。",
      "变奏段每拍第一个音承载着原曲旋律线，运弓时给予微微的自然弓速倾斜，让旋律从伴奏音型中浮现出来。"
    ],
    "practiceTipsEn": [
      "Mind the second-finger geometry shift in G major: high 2nd finger for B3 and F♯4 on the G/D strings, versus low 2nd finger for C♮5 snug against B4 on the A string.",
      "In the sixteenth-note variation (mm. 17–32), poise your upper arm between the two active strings so gentle wrist undulation handles the crossings.",
      "Give a subtle expressive lean to the melody note of each sixteenth-note group so Bayly’s nostalgic tune shines through."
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
    "description": "选自舒曼《少年曲集》，G 大调豪迈上升的大三和弦琶音与附点步伐生动描绘农夫收工归家时的爽朗歌声。",
    "techniqueFocus": [
      "从 D4 空弦一路跨弦攀升的大三和弦琶音线条",
      "“附点八分音符 + 十六分音符”精神饱满的顿弓（Martelé）弹性",
      "四指（小指）与空弦交替运用时的音准闭环核对"
    ],
    "accentColor": "#22c55e",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.0063,
        "d": 0.0189,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0314,
        "d": 0.0189,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0566,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.0692,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.0818,
        "d": 0.0189,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1006,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1132,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1258,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.1384,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.1509,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1572,
        "d": 0.0126,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.1824,
        "d": 0.0126,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.2075,
        "d": 0.0189,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.2327,
        "d": 0.0189,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2579,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.2642,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2767,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3019,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3145,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.327,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.3333,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3459,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.3585,
        "d": 0.0126,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.3836,
        "d": 0.0126,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.4088,
        "d": 0.0189,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.4277,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.4528,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.4654,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.478,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.5031,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.5094,
        "d": 0.0189,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.5346,
        "d": 0.0189,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5597,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.5723,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.5849,
        "d": 0.0189,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6038,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6164,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6289,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.6415,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.6541,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6604,
        "d": 0.0126,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6855,
        "d": 0.0126,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.7107,
        "d": 0.0189,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.7358,
        "d": 0.0189,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.761,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.7673,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7799,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.805,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.8302,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8553,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.8616,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8742,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8868,
        "d": 0.0189,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9119,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.9245,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.9308,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.9434,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.956,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9748,
        "d": 0.0126,
        "m": 66,
        "h": 1
      }
    ],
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
    "detailedIntro": "罗伯特·舒曼于 1848 年为爱女谱写的《少年曲集》（Op. 68）第十首《快乐的农夫》，以豁达昂扬的田园步调成为跨乐器传世名篇。在 G 大调小提琴独奏编配中，乐曲以弱起上弓从 D4 空弦大步跨越主和弦琶音直达高点，中段转入属和弦区域形成呼应再现。明快的附点节奏与干脆利落的八分音符断奏相映成趣，极具音乐性格表现力。",
    "detailedIntroEn": "Originally composed in 1848 for his daughters in Album for the Young, Op. 68, Robert Schumann’s The Happy Farmer translates effortlessly to G-major violin solo. Buoyant tonic arpeggios stride upward from open D4 on a crisp up-bow pickup, pairing dotted rhythms and jovial detached eighths that demand ringing resonance and buoyant bow articulation.",
    "practiceTips": [
      "起奏弱起上弓 D4 要短促有弹性，紧接着第一拍下弓 G4 给足弓速，塑造农夫迈步歌唱的爽朗重音。",
      "处理曲中频繁出现的“附点四分音符 + 八分音符”与“连弓接断奏”组合时，在附点音末尾略微停弓留出呼吸感。",
      "A 弦低二指 C♮5 与 E 弦低二指 G5 均需紧靠一指，切勿滑向升号位置。"
    ],
    "practiceTipsEn": [
      "Launch the open-D4 pickup with a brisk, compact up-bow so the down-bow G4 on beat 1 rings with hearty rhythmic stride.",
      "Release pressure slightly at the end of dotted notes before articulating the quick pickup eighth so the rustic lilt stays buoyant.",
      "Keep low second fingers accurate on both C♮5 (A string) and G5 (E string) throughout the G-major phrases."
    ]
  },
  {
    "id": "vbg-bach-minuet-in-g",
    "slug": "bach-minuet-in-g-violin",
    "instrument": "violin",
    "titleZh": "G 大调小步舞曲第一首",
    "titleEn": "Minuet in G Major, BWV Anh. 114",
    "composer": "克里斯蒂安·佩措尔德 / 巴赫笔记本 C. Petzold / J. S. Bach",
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
    "description": "选自 1725 年《安娜·玛格达莲娜·巴赫笔记本》最著名的巴洛克小步舞曲，Mutopia 弦乐公版完整呈现 32 小节与收束双音。",
    "techniqueFocus": [
      "3/4 拍宫廷小步舞曲“强—弱—次弱”的优雅重音与同方向连断弓（Portato）",
      "B 段调性转向 D 大调时 A 弦二指由 C♮5 抬升至 C♯5 的精细调整",
      "大跨度五度/六度跳进时的洁净换弦与终局和弦共鸣"
    ],
    "accentColor": "#10b981",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.0111,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0167,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0278,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.0444,
        "d": 0.0111,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0667,
        "d": 0.0111,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.0833,
        "d": 0.008,
        "m": 74,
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
        "d": 0.0111,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.1333,
        "d": 0.0111,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.15,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.1611,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1778,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.1889,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2,
        "d": 0.0111,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.2167,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2278,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.2333,
        "d": 0.0333,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2778,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.2889,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3,
        "d": 0.0111,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3222,
        "d": 0.0111,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.3444,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.3556,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3667,
        "d": 0.0111,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.3889,
        "d": 0.0111,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.4111,
        "d": 0.008,
        "m": 74,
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
        "d": 0.0111,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.45,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.4611,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.4833,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4944,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.5333,
        "d": 0.0111,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.55,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.5611,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.5778,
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
        "s": 0.6,
        "d": 0.0111,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.6167,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6278,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6444,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6556,
        "d": 0.0111,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6722,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6833,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6944,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.7111,
        "d": 0.0111,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.7333,
        "d": 0.0111,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.7556,
        "d": 0.0111,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.8,
        "d": 0.0111,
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
        "d": 0.0111,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.85,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.8667,
        "d": 0.0111,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8889,
        "d": 0.0111,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9056,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.9167,
        "d": 0.008,
        "m": 67,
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
        "m": 66,
        "h": 1
      },
      {
        "s": 0.9556,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9667,
        "d": 0.0111,
        "m": 72,
        "h": 1
      }
    ],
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
    "detailedIntro": "收录于 1725 年《安娜·玛格达莲娜·巴赫笔记本》的《G 大调小步舞曲》（BWV Anh. 114，近代音乐学考证出自德累斯顿宫廷管风琴师佩措尔德笔下），是巴洛克舞曲步入每一位琴童生活的经典名作。本谱采用 Mutopia Project 专门排版的弦乐公版乐谱：前十六小节以端庄的“一拍四分音符 + 四连八分音符”勾勒典雅舞步，后十六小节跃上 E 弦高音 B5 并短暂转入属调 D 大调，最终在丰满的 G 大调主和弦双音上收束。",
    "detailedIntroEn": "Preserved in the 1725 Notebook for Anna Magdalena Bach and attributed to Dresden court organist Christian Petzold, Minuet in G Major, BWV Anh. 114 is the quintessential Baroque dance for developing violinists. Sourced from the Mutopia Project string edition, its 32 measures balance poised G-major steps with a bright B-section excursion to D major (introducing C♯5) and a resonant double-stop final cadence.",
    "practiceTips": [
      "第一、二小节“四分音符下弓 + 四个八分音符 + 两个带弹性断音的四分音符”中，后两拍四分音符采用轻巧同向分停或平稳回弓，保持三拍子舞步轻盈不拖沓。",
      "第十七小节进入 B 段冲上 E 弦四指（或三把位）高音 B5 时明亮歌唱，并在第二十小节注意将 A 弦二指推高半音按准导音 C♯5；第二十七小节回归本位 C♮5 时及时缩回低二指。",
      "全曲收尾双音和弦让弓毛同时平稳贴住两根琴弦，靠匀速拉弓带出纯净大三度/五度泛音共鸣。"
    ],
    "practiceTipsEn": [
      "Shape the 3/4 minuet pulse with a poised down-bow on beat 1 and light, lifted quarter notes on beats 2 and 3 of measures 2 and 4.",
      "Raise your second finger on the A string to C♯5 during the B-section modulation to D major (mm. 20–23), then return cleanly to low-2 C♮5 at measure 27.",
      "Balance the bow hair evenly across both strings on the closing chord so both pitches speak simultaneously without crunching."
    ]
  },
  {
    "id": "vbg-bach-minuet-anh115",
    "slug": "bach-minuet-bwv-anh-115-violin",
    "instrument": "violin",
    "titleZh": "g 小调小步舞曲",
    "titleEn": "Minuet in G Minor, BWV Anh. 115",
    "composer": "克里斯蒂安·佩措尔德 / 巴赫笔记本 C. Petzold / J. S. Bach",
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
    "description": "与 G 大调 BWV Anh. 114 成对写成的小调姊妹篇，含降 B 与降 E 调号色彩及和声小调导音升 F 的深邃对比。",
    "techniqueFocus": [
      "g 小调双降号指位（A 弦低一指 B♭4、D 弦低一指 E♭4）的精准后退半音",
      "旋律小调上行还原 E♮5、升 F♯5 与下行还原自然小调的音程伸缩",
      "内敛沉静的巴洛克小调揉弦与连弓气息"
    ],
    "accentColor": "#8b5cf6",
    "previewNotes": [
      {
        "s": 0.0241,
        "d": 0.012,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.0361,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.0482,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0602,
        "d": 0.012,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0723,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.0843,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.0964,
        "d": 0.012,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.1084,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1205,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.1325,
        "d": 0.0361,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1807,
        "d": 0.012,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.1928,
        "d": 0.012,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.2169,
        "d": 0.012,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.241,
        "d": 0.012,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.253,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.2651,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.2771,
        "d": 0.0361,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3133,
        "d": 0.012,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.3313,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.3434,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3614,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.3675,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.3795,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.3976,
        "d": 0.012,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.4096,
        "d": 0.012,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.4217,
        "d": 0.0361,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4699,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.4759,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.488,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.506,
        "d": 0.012,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.5301,
        "d": 0.012,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.5422,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.5542,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.5663,
        "d": 0.012,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.5783,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.5904,
        "d": 0.012,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.6084,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.6145,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6265,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.6386,
        "d": 0.012,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.6627,
        "d": 0.012,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.6747,
        "d": 0.012,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.6988,
        "d": 0.012,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.747,
        "d": 0.012,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.759,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7711,
        "d": 0.012,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7952,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.8012,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8193,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.8313,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.8434,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.8494,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.8916,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.9036,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.9096,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.9217,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.9398,
        "d": 0.012,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.9518,
        "d": 0.012,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9699,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.9759,
        "d": 0.012,
        "m": 67,
        "h": 1
      }
    ],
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
    "detailedIntro": "在 1725 年《安娜·玛格达莲娜·巴赫笔记本》原稿中，这首《g 小调小步舞曲》（BWV Anh. 115）与前曲《G 大调小步舞曲》（BWV Anh. 114）实为成对演奏的“大调—小调”舞曲组（Menuet I & II）。Mutopia 弦乐公版完整保留了其三十二小节典雅忧郁的线条与两处双音收束，让初学者在低一指（降 B、降 E）与升号导音（升 F）的交织中体会巴洛克小调独有的含蓄高贵。",
    "detailedIntroEn": "Originally paired with BWV Anh. 114 as Menuet I & II in the 1725 Anna Magdalena Bach Notebook, Petzold’s Minuet in G Minor, BWV Anh. 115 offers a poised, introspective counterpart to its sunny major sibling. This 32-measure Mutopia string edition introduces flat-key first-position geometry (low first fingers for B♭ and E♭ alongside raised leading-tone F♯) and resonant cadential double stops.",
    "practiceTips": [
      "A 弦一指按降 B4、D 弦一指按降 E4 时需将食指向弦枕方向退回半音，同时保持手掌框架稳定，不可连带把三指 D5、G4 也拉低。",
      "当遇到 g 和声/旋律小调上行导音升 F5（E 弦一指正常位）与低一指降 B4 同段出现时，仔细区分两根琴弦上一指的不同位置。",
      "用更温润绵密的弓毛贴弦角度与稍靠指板侧的触弦点，营造小调内敛深沉的室内乐音色。"
    ],
    "practiceTipsEn": [
      "Draw the first finger back cleanly toward the nut for B♭4 on the A string and E♭4 on the D string without collapsing your third-finger anchor.",
      "Differentiate first-finger placement across strings: low 1 for B♭4 on A, versus standard whole-step 1 for leading-tone F♯5 on E.",
      "Sound the two cadential double stops with warm, unforced bow speed slightly nearer the fingerboard to match the pensive G-minor mood."
    ]
  },
  {
    "id": "vbg-bach-minuet-anh116",
    "slug": "bach-minuet-bwv-anh-116-violin",
    "instrument": "violin",
    "titleZh": "G 大调小步舞曲第二首",
    "titleEn": "Minuet in G Major, BWV Anh. 116",
    "composer": "约翰·塞巴斯蒂安·巴赫（笔记本选曲） J. S. Bach",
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
    "description": "铃木教材第一册著名的“小步舞曲第二首”，以开阔的三和弦跨弦琶音与灵巧级进八分音符展现华丽巴洛克风范。",
    "techniqueFocus": [
      "开篇 G 大调主和弦（G4–B4–D5–G5）跨三弦分解琶音的圆润过弦",
      "四指（小指）独立按奏 A 弦 E5 与 D 弦 A4 避免不必要的频繁换弦",
      "四十小节较长曲式中的气息对比与乐句张力"
    ],
    "accentColor": "#14b8a6",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 78,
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
        "s": 0.0444,
        "d": 0.0111,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0611,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0722,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.0833,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0889,
        "d": 0.0222,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.1222,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.1333,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1444,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1556,
        "d": 0.0111,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.1778,
        "d": 0.0111,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.1889,
        "d": 0.0111,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.2111,
        "d": 0.0111,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.2333,
        "d": 0.0111,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.2556,
        "d": 0.0111,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.2778,
        "d": 0.0111,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.3,
        "d": 0.0111,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.3111,
        "d": 0.0111,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3333,
        "d": 0.0111,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3556,
        "d": 0.0111,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3778,
        "d": 0.0111,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.3944,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.4056,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.4111,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.4222,
        "d": 0.0111,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4444,
        "d": 0.0111,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.4667,
        "d": 0.0111,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.4889,
        "d": 0.0111,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.5111,
        "d": 0.0111,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5222,
        "d": 0.0333,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5667,
        "d": 0.0111,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5889,
        "d": 0.0111,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.6111,
        "d": 0.0111,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6333,
        "d": 0.0111,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6556,
        "d": 0.0111,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6667,
        "d": 0.0111,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6889,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.7,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.7111,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.7222,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.7333,
        "d": 0.008,
        "m": 79,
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
        "s": 0.7667,
        "d": 0.0111,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7889,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8,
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
        "s": 0.8167,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.8444,
        "d": 0.0111,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8611,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8722,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8833,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9111,
        "d": 0.0111,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9222,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.9333,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9444,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9556,
        "d": 0.0111,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.9778,
        "d": 0.0111,
        "m": 79,
        "h": 1
      }
    ],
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
    "detailedIntro": "《G 大调小步舞曲》（BWV Anh. 116）同样出自 1725 年《安娜·玛格达莲娜·巴赫笔记本》，在小提琴经典教材中被誉为“小步舞曲第二首”。相较于 BWV Anh. 114 的级进温婉，本曲开篇便以横跨 D、A、E 三弦的宽广琶音腾跃而起，篇幅扩展至四十小节，对右手跨多根琴弦的弧线过渡以及左手四指与空弦的合理调配提出了更高要求。",
    "detailedIntroEn": "Celebrated in violin pedagogy as “Minuet No. 2” alongside BWV Anh. 114, Minuet in G Major, BWV Anh. 116 from the 1725 Anna Magdalena Bach Notebook opens with sweeping broken-chord arpeggios across three strings. Spanning forty graceful measures in this Mutopia string edition, it builds bow-arm curvature control and fourth-finger dexterity.",
    "practiceTips": [
      "开篇大跨度上升琶音经过 D、A、E 三弦时，右手大臂走出平滑连续的抛物线轨迹，切忌每换一根弦才生硬折角一次。",
      "在 A 弦与 E 弦折返音型中积极使用左手四指按 E5，可省去往返空弦造成的音色突兀。",
      "B 段进入连续八分音符流淌乐句时保持中弓轻快灵动，让每小节第一拍自然带出舞曲弹性。"
    ],
    "practiceTipsEn": [
      "Trace a smooth, continuous arc with the right arm across the opening three-string G-major arpeggios rather than angular elbow jerks.",
      "Use fourth finger E5 on the A string during neighbor-tone turns so you avoid awkward back-and-forth crossings to open E.",
      "Keep the continuous eighth-note chains in the B section buoyant in the middle bow with a gentle lean on beat 1."
    ]
  },
  {
    "id": "vbg-bach-musette-anh126",
    "slug": "bach-musette-bwv-anh-126-violin",
    "instrument": "violin",
    "titleZh": "D 大调穆塞特风笛舞曲",
    "titleEn": "Musette in D Major, BWV Anh. 126",
    "composer": "约翰·塞巴斯蒂安·巴赫（笔记本选曲） J. S. Bach",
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
    "description": "模拟法国巴洛克田园风笛（Musette）欢快质朴的律动，连弓八分音符与跳跃八度赋予琴声鲜活的乡村舞会气息。",
    "techniqueFocus": [
      "A4 与高八度 A5 交替跳跃时的干净跨弦与四指/三指音准",
      "两音一弓与四音一弓连弓（Legato Slurs）中的均匀指落时值",
      "2/4 拍田园舞曲轻盈稳健的节拍律动"
    ],
    "accentColor": "#f97316",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.0156,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0156,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0313,
        "d": 0.0156,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0469,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0625,
        "d": 0.0156,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.0859,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.0938,
        "d": 0.0156,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.125,
        "d": 0.0156,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1484,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.1563,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1719,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.1797,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.1953,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.2109,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2188,
        "d": 0.0313,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.2656,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.2813,
        "d": 0.0156,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.2969,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.3125,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.3281,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3359,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.3594,
        "d": 0.0156,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.375,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3906,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4063,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.4141,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4297,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4453,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4531,
        "d": 0.0156,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5,
        "d": 0.0156,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5234,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5313,
        "d": 0.0156,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.5547,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5625,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.5781,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.5938,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.6016,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6172,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6328,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6406,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.6563,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6641,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6797,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6953,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7031,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.7188,
        "d": 0.0313,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7656,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7734,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.7969,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8125,
        "d": 0.0156,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.8281,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8438,
        "d": 0.0156,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8594,
        "d": 0.0156,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8828,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.8984,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9063,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.9219,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9375,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.9453,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.9609,
        "d": 0.008,
        "m": 69,
        "h": 1
      }
    ],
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
    "detailedIntro": "“穆塞特”（Musette）原指十七至十八世纪法国宫廷与乡间盛行的小型风笛，亦指模仿风笛持续低音与欢快跳跃曲调的田园二拍子舞曲。选自《安娜·玛格达莲娜·巴赫笔记本》的 BWV Anh. 126 在小提琴 D 大调版本中格外清亮：开篇即在属音 A5 与低八度 A4 之间轻盈跳跃，随后展开流畅的十六分音符与八分音符连弓级进，充满纯真烂漫的田园诗意。",
    "detailedIntroEn": "Named after the French Baroque pastoral bagpipe, Musette in D Major, BWV Anh. 126 from the Anna Magdalena Bach Notebook sparkles on the violin’s open-D and open-A resonances. Playful octave leaps between A5 and A4 frame flowing slurred scalar passages that cultivate clean left-hand finger articulation under a smooth bow.",
    "practiceTips": [
      "开篇高音 A5（E 弦三指）与空弦 A4 的八度交替跳跃是检验三指音准的天然标尺——倾听两者是否构成纯净无拍音的八度共鸣。",
      "连弓下行级进音阶中，左手抬指动作要干脆有弹性，不要因手指拖泥带水导致连弓内部节奏含糊。",
      "全曲保持温和愉悦的田园中强音色（mf），中段转入属调区域时可做细腻的强弱回声对比。"
    ],
    "practiceTipsEn": [
      "Tune third-finger A5 on the E string directly against open A4 during the opening octave leaps for crystal-clear resonance.",
      "Lift left-hand fingers crisply inside the slurred scalar runs so every eighth and sixteenth speaks with rhythmic clarity.",
      "Shape repeat phrases with terraced Baroque echo dynamics (mf answered by p) to highlight its pastoral charm."
    ]
  },
  {
    "id": "vbg-gossec-gavotte",
    "slug": "gossec-gavotte-violin",
    "instrument": "violin",
    "titleZh": "戈塞克 D 大调加沃特舞曲",
    "titleEn": "Gavotte in D Major (with Trio Chords)",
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
    "description": "小提琴初级阶段最具仪式感的毕业礼名曲！完整保留俏皮跳弓、十六分音符华彩及中段 Trio 十三处真实双音与三音和弦。",
    "techniqueFocus": [
      "中弓轻巧弹性跳弓/断弓（Spiccato / Light Staccato）八分音符串",
      "Trio 乐段真实的六度双音（A4+F♯5、A4+G5）与三音和弦滚奏过弦",
      "大跨度八度跳进与轻灵拨弦感断奏对话"
    ],
    "accentColor": "#f43f5e",
    "previewNotes": [
      {
        "s": 0.0108,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.0215,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.0323,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.0484,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.0645,
        "d": 0.0108,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.0968,
        "d": 0.0108,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.1075,
        "d": 0.0108,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.129,
        "d": 0.0108,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1398,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1452,
        "d": 0.008,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.1613,
        "d": 0.0108,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.1828,
        "d": 0.0108,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1935,
        "d": 0.0108,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2043,
        "d": 0.0108,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2151,
        "d": 0.0108,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2151,
        "d": 0.0108,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2258,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.2339,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.2392,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.2473,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2581,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.2796,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2903,
        "d": 0.0108,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.3118,
        "d": 0.0108,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3333,
        "d": 0.0108,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.3548,
        "d": 0.0108,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3763,
        "d": 0.0108,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3871,
        "d": 0.0108,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4113,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.4167,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.4516,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.457,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4624,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.4946,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5269,
        "d": 0.0108,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.543,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5484,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.5806,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6129,
        "d": 0.0108,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6263,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.6344,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.6559,
        "d": 0.0108,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.672,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6774,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.7097,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.7151,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.7204,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7527,
        "d": 0.0108,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7849,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.8011,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.8118,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.828,
        "d": 0.0108,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8495,
        "d": 0.0108,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8763,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.8925,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.9032,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.9247,
        "d": 0.0108,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.957,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.9731,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.9839,
        "d": 0.008,
        "m": 81,
        "h": 1
      }
    ],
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
    "detailedIntro": "法国作曲家戈塞克于 1786 年为巴黎歌剧《罗西娜》（Rosine）谱写的这首《D 大调加沃特舞曲》，被公认为小提琴第一阶段迈向进阶技艺的里程碑之作。本谱采用公版完整分谱，不仅囊括主部俏皮灵动的断奏八分音符与高音 D6 跳进，更在第十七小节起的田园风 Trio 中完整保留了十三处原汁原味的双音与三音和弦（`F♯4+A4+D5`、`A4+C♯5+E5` 等），让琴手真正体验小提琴多声部和弦共鸣的魅力！",
    "detailedIntroEn": "Composed in 1786 for François-Joseph Gossec’s Paris opera Rosine, this celebrated Gavotte in D Major crowns foundational violin study. Unlike stripped-down monophonic excerpts, this complete public-domain edition preserves both the sparkling staccato filigree and high D6 leaps of the main Gavotte and all thirteen authentic double- and triple-stop chords in the pastoral Musette Trio.",
    "practiceTips": [
      "主部连续四个带点八分音符（如 A5–B5–A5–F♯5）应在弓中平衡点略偏下处以极轻的手腕弹性擦弦，切忌死压琴弓。",
      "第十七至二十三小节 Trio 出现 `A4+F♯5` 双音与 `F♯4+A4+D5` 三音和弦时，左手手指立直避免碰哑空弦 A4，三音和弦由低弦向高弦顺滑滚弓带出饱满共鸣。",
      "第二十五小节起带大跳的俏皮弱奏（delicato）乐段，利用休止符迅速调整把位与弓段，做出灵巧幽默的强弱对比。"
    ],
    "practiceTipsEn": [
      "Play the opening staccato eighth-note groups near the bow’s balance point with a light, springy wrist so each note sparkles.",
      "In the Trio’s double and triple stops (mm. 17–23), keep stopped fingers arched cleanly clear of open A4 and roll three-note chords smoothly from low to high strings.",
      "Keep the delicate octave-leap episode at measure 25 playful and crisp, using the eighth rests to reset bow placement effortlessly."
    ]
  },
  {
    "id": "vbg-handel-judas-maccabaeus",
    "slug": "handel-judas-maccabaeus-chorus-violin",
    "instrument": "violin",
    "titleZh": "得胜英雄归来（犹大·马加比合唱）",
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
    "description": "亨德尔最庄严辉煌的凯旋大合唱主题，G 大调宽广长弓与附点节奏是打磨浑厚发音与分句气魄的巴洛克典范。",
    "techniqueFocus": [
      "宽广绵长的全弓歌唱性发音（Cantabile Full Bow）",
      "“附点四分音符 + 八分音符”连弓内部的弓速分配",
      "中段小调色彩转折（e 小调/B 大调属和弦）的柔和音色对比"
    ],
    "accentColor": "#eab308",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.026,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.026,
        "d": 0.0195,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0455,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.0519,
        "d": 0.026,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0779,
        "d": 0.026,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.1039,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1104,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1169,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.1234,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1299,
        "d": 0.013,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.1429,
        "d": 0.013,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1558,
        "d": 0.039,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2078,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.2143,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.2208,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2338,
        "d": 0.013,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2468,
        "d": 0.013,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2597,
        "d": 0.026,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.2857,
        "d": 0.026,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3117,
        "d": 0.013,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.3247,
        "d": 0.013,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3377,
        "d": 0.0195,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3571,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.3636,
        "d": 0.039,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.4156,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.4221,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4286,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.4351,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.4416,
        "d": 0.013,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.4545,
        "d": 0.013,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.4935,
        "d": 0.026,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.5195,
        "d": 0.013,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.5325,
        "d": 0.013,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5455,
        "d": 0.013,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5584,
        "d": 0.013,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.5714,
        "d": 0.039,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.6234,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6299,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.6364,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6429,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6494,
        "d": 0.013,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6623,
        "d": 0.013,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6753,
        "d": 0.026,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.7013,
        "d": 0.026,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7273,
        "d": 0.013,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.7468,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7532,
        "d": 0.0195,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.7727,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7792,
        "d": 0.039,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8312,
        "d": 0.026,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8571,
        "d": 0.0195,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8766,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8831,
        "d": 0.026,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9091,
        "d": 0.026,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.9351,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9416,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9481,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.9545,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.961,
        "d": 0.013,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.974,
        "d": 0.013,
        "m": 71,
        "h": 1
      }
    ],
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
    "detailedIntro": "亨德尔清唱剧《犹大·马加比》（HWV 63）中脍炙人口的凯旋合唱《看哪，得胜英雄归来》（贝多芬亦曾为该主题谱写大提琴与钢琴十二段变奏曲 WoO 45），具有堂皇庄严的巴洛克建筑美感。G 大调小提琴独奏共二十四小节（ABA 三段体）：首尾乐段要求拉出洪亮通透的全弓铜管般辉煌音色，中段八分音符连弓则在关系小调区域流露出温润柔美的室内乐气息。",
    "detailedIntroEn": "Handel’s triumphant chorus “See, the Conqu’ring Hero Comes!” from Judas Maccabaeus, HWV 63 (later varied by Beethoven in WoO 45) radiates ceremonial Baroque nobility. Spanning twenty-four measures in G major, this violin solo contrasts broad, full-bow majestic phrases in the outer sections with gentle slurred eighth-note counterpoint in the central episode.",
    "practiceTips": [
      "首句二分音符 D5 接附点节奏时大胆拉开全弓，保持弓毛与琴码平行，让琴声宏亮堂皇而不发虚。",
      "连弓演奏“附点四分音符 + 八分音符”时，前三个半拍用去约四分之三弓长，最后半拍轻巧顺带，切忌把八分音符拉得过重。",
      "第九至十六小节中段转为柔和的弱奏（mp），注意 D 弦四指或 A 弦升 D/还原 C 的指位转换。"
    ],
    "practiceTipsEn": [
      "Draw generous, parallel full bows on the opening G-major proclamation so the violin projects with warm, ceremonial resonance.",
      "Within slurred dotted-quarter-and-eighth figures, spend roughly three-quarters of the bow on the dotted note so the eighth note glides unaccented.",
      "Soften into an intimate mp in the middle eight measures (mm. 9–16) before building back to a majestic return of the main theme."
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
    "description": "韦伯 1821 年浪漫派歌剧《自由射手》第三幕森林号角名曲，D 大调跳跃四度、连断弓交替与辉煌八度双音气势如虹。",
    "techniqueFocus": [
      "模仿圆号号角的四度弱起跳进（A3→D4 与 A4→D5）与挺拔顿弓",
      "十六分音符连弓上行接果断八分音符断奏的敏捷收放",
      "高潮段 D4+D5 纯八度双音（Double Stop）的辉煌共鸣"
    ],
    "accentColor": "#16a34a",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.0217,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.0311,
        "d": 0.0124,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0559,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.0745,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.087,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.0994,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.1211,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.1304,
        "d": 0.0124,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1553,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.1739,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1894,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2019,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2143,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.2267,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2422,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2547,
        "d": 0.0124,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.2733,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.2919,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.3043,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3168,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.3292,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3416,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.354,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.3696,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3789,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3975,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4193,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4286,
        "d": 0.0124,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.4534,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4783,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.4876,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.5031,
        "d": 0.0124,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5217,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.5404,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.559,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.5776,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.5901,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6087,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6211,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6335,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.646,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6615,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.677,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6863,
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
        "s": 0.7236,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.7453,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.764,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7888,
        "d": 0.0124,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8137,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8385,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8571,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8758,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8944,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9193,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.9441,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.9627,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.9783,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9876,
        "d": 0.008,
        "m": 56,
        "h": 1
      }
    ],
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
    "detailedIntro": "1821 年在柏林首演的《自由射手》开启了德国浪漫主义歌剧纪元，其中第三幕《猎人合唱》（Was gleicht wohl auf Erden）以激昂爽朗的森林圆号号角风靡世界。本谱为完整的 D 大调四十小节小提琴演奏版：先在 G、D 弦中低音区吹响雄浑号角，第十九小节翻高八度跃上 A、E 弦辉煌齐鸣，并在尾声高潮处奏响纯八度双音 `[D4+D5]`，将狩猎队策马驰骋的英姿展现得淋漓尽致。",
    "detailedIntroEn": "Premiered in Berlin in 1821, Carl Maria von Weber’s Der Freischütz launched German Romantic opera, with its Act III Hunters’ Chorus (Jägerchor) becoming an instant violin favorite. This vibrant 40-measure D-major score captures the bounding horn calls across the lower strings before leaping an octave higher onto the A and E strings and crowning the coda with a ringing D4–D5 octave double stop.",
    "practiceTips": [
      "弱起拍 A3（G 弦一指）跳向强拍 D4 空弦时，上弓起奏要干脆果断，像森林圆号吐音一样富有金属光泽与弹性。",
      "第十至十七小节连续同音八分音符跳弓（A4-F♯4-F♯4-D5-D5）保持手腕放松，在中弓自然弹跳，切勿用大臂硬砸。",
      "第三十五小节奏响 D4 空弦与 A 弦三指 D5 构成的纯八度双音时，利用空弦 D4 精确校准三指音高，两弦同时饱满发声。"
    ],
    "practiceTipsEn": [
      "Articulate the fourth-leap horn pickups (A3 to D4, and later A4 to D5) with crisp martelé bite so the rhythm bounds forward.",
      "Keep the repeated eighth-note fanfare figures (mm. 10–17) buoyant at the bow’s balance point with a relaxed wrist.",
      "Tune third-finger D5 on the A string against open D4 so the climactic octave double stop at measure 35 rings pure and brilliant."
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
    "description": "勃拉姆斯 1868 年最温柔传世的艺术歌曲，F 大调温暖的三拍子摇曳连弓与八度大跳柔美训练左手温润揉弦。",
    "techniqueFocus": [
      "F 大调一降号指位（A 弦低一指 B♭4 与 E 弦低一指 F5）的柔和音准",
      "高潮句从 F4/C5 跨越至高音 F5（八度/四度大跳）的无痕过弦",
      "3/4 拍摇篮曲如丝绒般绵密柔和的弓速与指腹揉弦（Vibrato）入门"
    ],
    "accentColor": "#c084fc",
    "previewNotes": [
      {
        "s": 0.0495,
        "d": 0.0099,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0594,
        "d": 0.0099,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0693,
        "d": 0.0297,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.099,
        "d": 0.0099,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1089,
        "d": 0.0198,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1287,
        "d": 0.0198,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.1683,
        "d": 0.0099,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1782,
        "d": 0.0099,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.1881,
        "d": 0.0198,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.2079,
        "d": 0.0297,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2376,
        "d": 0.0099,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2475,
        "d": 0.0198,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2673,
        "d": 0.0198,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.2871,
        "d": 0.0099,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.297,
        "d": 0.0099,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3069,
        "d": 0.0198,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.3267,
        "d": 0.0198,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.3465,
        "d": 0.0099,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.3564,
        "d": 0.0099,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3663,
        "d": 0.0198,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.4059,
        "d": 0.0099,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.4158,
        "d": 0.0099,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.4257,
        "d": 0.0099,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4356,
        "d": 0.0099,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4455,
        "d": 0.0198,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.4653,
        "d": 0.0198,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4851,
        "d": 0.0198,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.5248,
        "d": 0.0099,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.5347,
        "d": 0.0099,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.5446,
        "d": 0.0396,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.5842,
        "d": 0.0099,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5941,
        "d": 0.0099,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.604,
        "d": 0.0396,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.6436,
        "d": 0.0099,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6535,
        "d": 0.0099,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.6634,
        "d": 0.0198,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.6832,
        "d": 0.0198,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.703,
        "d": 0.0198,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7228,
        "d": 0.0396,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.7624,
        "d": 0.0099,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.7723,
        "d": 0.0099,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.7822,
        "d": 0.0396,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.8218,
        "d": 0.0099,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8317,
        "d": 0.0099,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.8416,
        "d": 0.0396,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8812,
        "d": 0.0099,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8911,
        "d": 0.0099,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.901,
        "d": 0.0149,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.9158,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.9183,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.9208,
        "d": 0.0198,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9406,
        "d": 0.0198,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.9604,
        "d": 0.0396,
        "m": 65,
        "h": 1
      }
    ],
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
    "detailedIntro": "1868 年勃拉姆斯为汉堡挚友贝尔塔·法贝尔新生次子谱写的《摇篮曲》（Op. 49 No. 4），在温婉的 3/4 拍摇曳律动中暗藏一首奥地利兰德勒舞曲的对位深情。这首 F 大调小提琴独奏版音域恰好落于 D、A、E 三弦最甜美的中音区：从轻柔的上弓双八分音符弱起切入，到第九小节跃上 E 弦低一指高音 F5 轻轻舒展，是练习柔美连弓换弦与温暖腕揉的绝佳小品。",
    "detailedIntroEn": "Written in 1868 to celebrate the birth of Bertha Faber’s son in Hamburg, Johannes Brahms’s Wiegenlied, Op. 49 No. 4 cradles its melody in a gentle 3/4 Austrian Ländler sway. Set in warm F major for violin, it pairs hushed up-bow eighth-note pickups with tender octave reaches up to low-first-finger F5 on the E string—ideal for cultivating seamless bow changes and expressive vibrato.",
    "practiceTips": [
      "F 大调在 A 弦（B♭4）和 E 弦（F5）上均使用紧靠弦枕的“低一指”，而二指（C5、G5）与一指之间保持宽全音间距。",
      "触弦点可略微偏向指板一侧（sul tasto 倾向），用轻盈充沛的弓速代替重压，营造静谧朦胧的夜色音色。",
      "第九与第十三小节跨越至高音 F5 时，提前放平右肘过渡，避免大跳换弦时发出突兀重音惊破摇篮曲的宁静。"
    ],
    "practiceTipsEn": [
      "Place your first finger right back near the nut for both B♭4 (A string) and F5 (E string), keeping a full whole step up to second finger C5/G5.",
      "Draw a slightly faster, lighter bow nearer the fingerboard edge to create a veiled, velvety lullaby timbre.",
      "Cushion the upward reaches to F5 in measures 9 and 13 with smooth elbow preparation so the high note floats without accent."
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
    "description": "选自勃拉姆斯《十六首圆舞曲》压轴明珠，G 大调四十四小节完整版充分展现维也纳三拍子的柔美律动与优雅弧线。",
    "techniqueFocus": [
      "“附点四分音符 + 八分音符 + 四分音符”圆舞曲特征弓法的流畅配弓",
      "连弓同音或跨弦双音程切分中的柔和手腕呼吸",
      "44 小节完整再现曲式中的强弱层次（dolce 与中段色彩起伏）"
    ],
    "accentColor": "#ec4899",
    "previewNotes": [
      {
        "s": 0.0063,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0125,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.025,
        "d": 0.0187,
        "m": 76,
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
        "d": 0.0187,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.0813,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0938,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1062,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.125,
        "d": 0.0125,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.1375,
        "d": 0.0187,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1625,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.175,
        "d": 0.0187,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.2,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.2062,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.2313,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.2437,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.2625,
        "d": 0.0125,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.275,
        "d": 0.0125,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3063,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.3187,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3438,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.35,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3625,
        "d": 0.0187,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3875,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.4,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.4063,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.425,
        "d": 0.0125,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.4562,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.4688,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.475,
        "d": 0.0187,
        "m": 74,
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
        "d": 0.0187,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5375,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5437,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5687,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5813,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.6062,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6125,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.625,
        "d": 0.0187,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.65,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6625,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.6687,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6875,
        "d": 0.0125,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7188,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.7312,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7375,
        "d": 0.0187,
        "m": 71,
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
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8,
        "d": 0.0125,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8125,
        "d": 0.0187,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8375,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.85,
        "d": 0.0187,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.875,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8812,
        "d": 0.008,
        "m": 74,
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
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9313,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9375,
        "d": 0.0125,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.9625,
        "d": 0.0187,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.9875,
        "d": 0.008,
        "m": 71,
        "h": 1
      }
    ],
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
    "detailedIntro": "勃拉姆斯于 1865 年出版的《十六首圆舞曲》（Op. 39）中，第十五首凭借诗意盎然的维也纳风情成为最受喜爱的一首（大卫·霍赫斯坦与铃木体系均将其移植为小提琴经典曲目）。本谱采用对小提琴极为亲和的 G 大调四十四小节完整版：标志性的“长—短—平”三拍子摇曳节奏在 A 弦与 E 弦之间翩翩起舞，既考验右手弓段循环平衡，又赋予初学者浓郁的浪漫派抒情体验。",
    "detailedIntroEn": "The most beloved gem of Johannes Brahms’s Sixteen Waltzes, Op. 39 (1865), No. 15 captures warm Viennese lilt and intimate Romantic poetry. Transposed to resonant G major across forty-four complete measures for violin, its signature dotted-quarter, eighth, and quarter-note waltz rhythm teaches graceful bow recovery and expressive phrasing across the A and E strings.",
    "practiceTips": [
      "面对每小节“一拍半 + 半拍 + 一拍”的圆舞曲节奏，第三拍四分音符走弓稍轻稍快，顺势将弓带回理想起奏点，保持三拍摇曳不僵硬。",
      "第五至八小节下行模进乐句中做好细腻的渐强与渐弱弧线，让短句之间充满呼吸感。",
      "中段（第十七小节起）跃上高音 A5 与 F♯5 大跨度跌宕时，左手保留手指稳定手型，避免频繁跳跃导致音准漂移。"
    ],
    "practiceTipsEn": [
      "Float the third-beat quarter note lightly to recover bow position after the long first-beat dotted quarter so the Viennese lilt stays effortless.",
      "Taper the sequential two-bar sighs in measures 5–8 with natural dynamic hairpins rather than flat mechanical volume.",
      "Keep your first-position hand frame relaxed and centered during the wider sixth leaps of the middle section."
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
    "description": "选自亨德尔《奏鸣曲集 Op. 1》第五首的经典二拍子布列舞曲，四十八小节完整涵盖轻快弱起、连弓级进与全四弦自然音阶。",
    "techniqueFocus": [
      "二二拍（Alla breve）布列舞曲轻快利落的上弓弱起推动感",
      "C 大调无升降号体系在 G、D、A、E 四根琴弦上的低二指与低一指转换",
      "连续八分音符巴洛克跑动音型的手指颗粒度与升 F/升 G 临时变音"
    ],
    "accentColor": "#06b6d4",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.0104,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.0208,
        "d": 0.0104,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.0521,
        "d": 0.0104,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.0677,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.0781,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.0885,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.099,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.1094,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.125,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1354,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.1458,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1563,
        "d": 0.0104,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1771,
        "d": 0.0104,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.2188,
        "d": 0.0104,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.2396,
        "d": 0.0104,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.2552,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.2656,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.3021,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3125,
        "d": 0.0104,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.3281,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.3385,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.349,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.3646,
        "d": 0.0208,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.3958,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.4063,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.4219,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.4323,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.4427,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4531,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.4635,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.474,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4844,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.5,
        "d": 0.0104,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.5208,
        "d": 0.0313,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.5729,
        "d": 0.0104,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5885,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.599,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.6146,
        "d": 0.0208,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6458,
        "d": 0.0104,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.6667,
        "d": 0.0104,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6823,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6979,
        "d": 0.0208,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7396,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.75,
        "d": 0.0104,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.7708,
        "d": 0.0104,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.7865,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.8021,
        "d": 0.0104,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.8177,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8281,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.8385,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.849,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.8646,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.875,
        "d": 0.0104,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.8958,
        "d": 0.0104,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.9167,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.9271,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.9375,
        "d": 0.0104,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9688,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9792,
        "d": 0.0104,
        "m": 67,
        "h": 1
      }
    ],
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
    "detailedIntro": "布列舞曲（Bourrée）源于法国奥弗涅地区，以充满活力的二二拍与四分音符弱起著称。亨德尔《奏鸣曲 Op. 1 No. 5》（HWV 363b）中的这首布列舞曲是小提琴巴洛克教学的常青树。本谱完整收录四十八小节小提琴声部：不仅贯穿了 G3 空弦至 E5 的宽广自然音阶，更在中段巧妙穿插 G 大调（升 F）与 a 小调（升 G）离调模进，全面锻炼左手临时变音反应与右手分弓流畅度。",
    "detailedIntroEn": "Drawn from George Frideric Handel’s Sonata Op. 1 No. 5, HWV 363b, this brisk alla breve Bourrée is a cornerstone of Baroque violin training. Across forty-eight complete measures in C major, its crisp quarter-note pickups and running eighth-note sequences traverse all four strings down to open G3 while weaving through vivid G-major (F♯) and A-minor (G♯) modulations.",
    "practiceTips": [
      "C 大调在各弦指位不尽相同：G、D 弦为二三指半音（B3-C4、F♮4-G4? 注意 D 弦一指 E4 与二指 F♮4 半音紧靠！A 弦一指 B4 与二指 C5 半音紧靠，E 弦空弦与低一指 F5 半音紧靠），务必理清半音关系。",
      "把节拍感建立在“一大拍两个四分音符”的二二拍脉搏上，让第五至七小节的八分音符上行模进一气呵成冲向属音高点。",
      "第十九至二十小节转入 a 小调时，D 弦三指需伸展半音（或四指）按准升 G4，与随后的 A4 构成紧凑导音倾向。"
    ],
    "practiceTipsEn": [
      "Map C-major semitones carefully across all four strings: E4–F4 (1–2 on D), B4–C5 (1–2 on A), and open E5–low-1 F5 on E.",
      "Feel the brisk cut-time pulse in two buoyant half-note beats per bar so the sequential eighth-note climbs surge forward effortlessly.",
      "Reach cleanly for raised G♯4 during the A-minor inflection in measures 19–20 to highlight Handel’s harmonic direction."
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
    "description": "舒曼 1840 年为海涅诗作谱写的戏剧名篇，由深沉的小调进行曲骤然转入辉煌同主音大调并直接引用《马赛曲》高潮！",
    "techniqueFocus": [
      "同主音小调转大调（a 小调 → A 大调，C♮5 变为 C♯5、F♮ 变为 F♯）的戏剧性指位切换",
      "附点十六分音符进行曲节奏（钩弓 Hooked Bowing）的铿锵顿挫感",
      "《马赛曲》凯旋段落饱满豪迈的全弓强奏（forte）张力"
    ],
    "accentColor": "#ef4444",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.012,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.012,
        "d": 0.0181,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0301,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0542,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.0602,
        "d": 0.012,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.0964,
        "d": 0.012,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.1084,
        "d": 0.012,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.1265,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.1325,
        "d": 0.0181,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.1566,
        "d": 0.012,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1687,
        "d": 0.012,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1807,
        "d": 0.0181,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2048,
        "d": 0.012,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2169,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2289,
        "d": 0.0181,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.247,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2651,
        "d": 0.0241,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2892,
        "d": 0.012,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3193,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3253,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3373,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3434,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3494,
        "d": 0.012,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.3855,
        "d": 0.012,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3976,
        "d": 0.012,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4157,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4217,
        "d": 0.012,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4458,
        "d": 0.012,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.4578,
        "d": 0.012,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.494,
        "d": 0.012,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.506,
        "d": 0.012,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5181,
        "d": 0.012,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5422,
        "d": 0.0181,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.5602,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.5783,
        "d": 0.012,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5904,
        "d": 0.012,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6145,
        "d": 0.012,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6265,
        "d": 0.012,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6747,
        "d": 0.012,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6867,
        "d": 0.012,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7108,
        "d": 0.012,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7229,
        "d": 0.012,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7349,
        "d": 0.0181,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.759,
        "d": 0.012,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7711,
        "d": 0.012,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7952,
        "d": 0.012,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8072,
        "d": 0.012,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.8313,
        "d": 0.0301,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8675,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8795,
        "d": 0.012,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.8916,
        "d": 0.009,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.9006,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.9096,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.9157,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9277,
        "d": 0.012,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9398,
        "d": 0.009,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9518,
        "d": 0.012,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9639,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9759,
        "d": 0.012,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.988,
        "d": 0.009,
        "m": 79,
        "h": 1
      }
    ],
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
    "detailedIntro": "1840 年“艺术歌曲之年”，舒曼为海涅叙事长诗谱写了传世杰作《两个掷弹兵》（Op. 49 No. 1）。这首三十八小节的小提琴独奏浓缩了极强的戏剧张力：前半部分以阴郁沉重的 a 小调进行曲步伐诉说老兵的悲怆，后半部分豁然转为明朗辉煌的同主音 A 大调（三升号），高亢奏响法国《马赛曲》主题，是训练同主音大小调指距切换与戏剧性音色对比的绝佳曲目。",
    "detailedIntroEn": "Composed during Robert Schumann’s 1840 “Year of Song” to Heinrich Heine’s ballad, The Two Grenadiers, Op. 49 No. 1 packs operatic drama into thirty-eight measures for violin. Beginning as a brooding A-minor march, the piece suddenly blazes into parallel A major—quoting the French Marseillaise anthem in heroic dotted rhythms that demand instant finger-pattern adaptation and commanding bow power.",
    "practiceTips": [
      "前段 a 小调采用低二指（C♮5、F♮5），进入后半段《马赛曲》A 大调瞬间，所有二指必须果断推高半音切换为高二指（C♯5、G♯5）与 E 弦一指 F♯5！",
      "处理“附点八分音符 + 十六分音符”进行曲节奏时，采用同方向“钩弓”（连顿弓）：在附点音末尾果断停弓蓄力，十六分音符短促弹射而出。",
      "从小调暗淡压抑的内敛音色到《马赛曲》号角般的昂扬强奏，要有意识地把触弦点移近琴码并加快弓速。"
    ],
    "practiceTipsEn": [
      "Switch finger geometry decisively when A minor turns to parallel A major for the Marseillaise climax—moving low-2 C♮5/G♮5 instantly up to high-2 C♯5/G♯5.",
      "Execute the martial dotted-eighth-and-sixteenth figures with crisp hooked bowing, stopping cleanly on the string before snapping the sixteenth.",
      "Shift your sounding point closer to the bridge in the closing anthem so the fortissimo climax rings with brassy conviction."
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
    "bpm": 100,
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
    "description": "帕格尼尼 1813 年在米兰斯卡拉歌剧院惊艳四座的《女巫之舞》主题，充满诙谐俏皮的附点跳动、三连音与半音阶装饰。",
    "techniqueFocus": [
      "紧凑的“附点八分 + 十六分 + 八分”6/8 拍诙谐钩弓律动",
      "轻巧的三十二分/十六分连弓装饰华彩与敏捷手指跑动",
      "诙谐鬼魅的强弱骤变（subito p / sf）与弓尖轻巧跳断"
    ],
    "accentColor": "#d946ef",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.0094,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.0125,
        "d": 0.0094,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.025,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.05,
        "d": 0.0094,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.0719,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.0875,
        "d": 0.0125,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1094,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1219,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.15,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1583,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1667,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2,
        "d": 0.0094,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.2125,
        "d": 0.0094,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.225,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.25,
        "d": 0.0094,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.2719,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.2875,
        "d": 0.0125,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3094,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.325,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.35,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3583,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3667,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.4083,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.4167,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.45,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4583,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.4667,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.475,
        "d": 0.0125,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5083,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5167,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.525,
        "d": 0.0125,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.5542,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5625,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5708,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6,
        "d": 0.0094,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.6219,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6375,
        "d": 0.0125,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.6594,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.675,
        "d": 0.0125,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.7,
        "d": 0.0094,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.7125,
        "d": 0.0094,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.725,
        "d": 0.0125,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.775,
        "d": 0.0094,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.7875,
        "d": 0.0094,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8344,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.8469,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.8625,
        "d": 0.0125,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8844,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9,
        "d": 0.0094,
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
        "s": 0.9208,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.9333,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.9417,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.95,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.9583,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9708,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.9792,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.9875,
        "d": 0.008,
        "m": 74,
        "h": 1
      }
    ],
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
    "detailedIntro": "1813 年，帕格尼尼在米兰观赏苏斯迈尔芭蕾舞剧《贝内文托的胡桃树》后，提取其中女巫集会场面旋律创作了名震欧洲的《女巫之舞变奏曲》（Le Streghe, Op. 8）。本谱呈现适合初中级琴手演绎的 D 大调四十一小节完整主题：在摇摆诙谐的复拍子律动中穿插灵巧连弓跑动、半音邻音与戏剧性停顿，让琴童尽早领略帕格尼尼笔下机智幽默的意大利歌剧式魅力。",
    "detailedIntroEn": "Inspired in 1813 by Franz Xaver Süssmayr’s ballet Il noce di Benevento at La Scala, Niccolò Paganini’s Le Streghe (Witches’ Dance), Op. 8 became one of his signature showpieces. This complete 41-measure D-major setting of the famous theme gives developing violinists an authentic taste of Paganinian wit—combining impish dotted-rhythm hooks, nimble slurred flourishes, and theatrical dynamic surprises.",
    "practiceTips": [
      "开篇俏皮的附点跳跃音型切勿拉得沉重拖沓，弓毛轻轻咬住弦后即刻释放，保留神秘灵巧的“女巫蹑足”性格。",
      "遇到快速的连弓装饰跑句时，左手手指贴近指板低抬快落，确保每颗小音符清晰均匀而不糊成一片。",
      "善用乐句间的休止符与骤弱对比，在句尾收束音上留出俏皮的呼吸感。"
    ],
    "practiceTipsEn": [
      "Keep the opening dotted figures impish and light—bite softly with the index finger and release immediately so the dance stays airy.",
      "Hover left-hand fingers close to the ebony during the quick slurred filigree runs so rapid notes speak evenly without tension.",
      "Play up Paganini’s theatrical humor by contrasting bold forte statements with hushed, tip-toe piano echoes."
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
    "description": "路易十四凡尔赛宫廷最典雅的法式回旋加沃特舞曲，五十五小节横跨全四弦（G3 至 C6），锤炼精准装饰感与高雅连断弓。",
    "techniqueFocus": [
      "法式加沃特舞曲从第三拍（小节正中间两拍八分音符）优雅起奏的韵律",
      "g 小调横跨 G3 空弦至 E 弦高把位 C6 的全指板音域拓展",
      "回旋曲式（Rondeau A-B-A-C-A）主部叠句与插部之间的音色层次塑造"
    ],
    "accentColor": "#6366f1",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.0233,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0349,
        "d": 0.0116,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0581,
        "d": 0.0116,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0872,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.1047,
        "d": 0.0116,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.1337,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.1395,
        "d": 0.0116,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.1628,
        "d": 0.0116,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.1802,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.186,
        "d": 0.0233,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.2209,
        "d": 0.0116,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.2442,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.2558,
        "d": 0.0116,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2733,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.2907,
        "d": 0.0116,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.314,
        "d": 0.0116,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3372,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3488,
        "d": 0.0116,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3663,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3837,
        "d": 0.0116,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.407,
        "d": 0.0116,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4302,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4419,
        "d": 0.0116,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4651,
        "d": 0.0116,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.4826,
        "d": 0.008,
        "m": 69,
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
        "m": 72,
        "h": 1
      },
      {
        "s": 0.5291,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5407,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5523,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.6047,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6337,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6453,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.657,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6686,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6802,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.6919,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.7035,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.7151,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7267,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7384,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.75,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.7616,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.7733,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.7849,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8023,
        "d": 0.0116,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.8198,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8314,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.843,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.8547,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8663,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.8779,
        "d": 0.008,
        "m": 81,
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
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9128,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9244,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.936,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.9477,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.9593,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.9709,
        "d": 0.008,
        "m": 69,
        "h": 1
      }
    ],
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
    "detailedIntro": "这首典雅脱俗的《g 小调加沃特舞曲》（1686 年最早见于吕利弟子马兰·马雷《维奥尔琴曲集》第一卷，二十世纪初经小提琴传统归入吕利宫廷舞曲名下），完美体现了法国凡尔赛巴洛克学派的精致高贵。全曲共五十五小节，采用法式回旋曲结构（Rondeau）：轻灵跳跃的主题叠句多次重现，中间穿插绵延深情的连弓小调插部，音域从浑厚的 G3 空弦一路延伸至明亮的 C6。",
    "detailedIntroEn": "Steeped in the courtly elegance of Louis XIV’s Versailles (first published in 1686 by Lully’s pupil Marin Marais and long cherished in violin tradition under Lully’s name), this 55-measure Gavotte in G Minor unfolds as a true French Baroque Rondeau. Its recurring, crisply articulated refrain alternates with lyrical slurred couplets spanning the full register from open G3 up to C6.",
    "practiceTips": [
      "正统加沃特舞曲以小节后半拍（两个四分或四个八分弱起）步入下一小节强拍，务必做出“轻盈迈步 → 优雅屈膝落拍”的重音方向感。",
      "g 小调涉及降 B、降 E 与导音升 F（增二度注意避开生硬滑音），插部攀上高音 C6 时确认指位干净果断。",
      "每次回旋主题（Refrain）重现时，可通过微调力度（mf / p / f）赋予既熟悉又新鲜的宫廷趣味。"
    ],
    "practiceTipsEn": [
      "Lead every two-beat Gavotte pickup gracefully toward the following downbeat so the courtly dance pulse never sounds square.",
      "Keep B♭ and E♭ cleanly lowered while placing leading-tone F♯ crisply, and prepare cleanly for the peak excursion to C6.",
      "Vary your tone color and dynamic shading on each return of the Rondeau refrain to bring French Baroque elegance to life."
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
    "description": "青年贝多芬 1795 年在维也纳谱写的传世名曲，优雅如歌的半音附点叹息主部与轻快流淌的三拍连弓 Trio 珠联璧合。",
    "techniqueFocus": [
      "主部连续“附点八分 + 十六分”半音邻音（D5–C♯5–D5、B4–A♯4–B4）的甜美连弓歌唱",
      "Trio 中段连续跳动八分音符的轻巧分弓与跨弦均匀度",
      "半音阶过渡句中同一手指半音滑移与异指替换的清洁音准"
    ],
    "accentColor": "#f59e0b",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0135,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.027,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.0405,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0541,
        "d": 0.0135,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.0878,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.1081,
        "d": 0.0135,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.1351,
        "d": 0.027,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.1655,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.1723,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1892,
        "d": 0.0135,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.2128,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.2297,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2534,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2669,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.2838,
        "d": 0.0101,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.2973,
        "d": 0.027,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3345,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.3649,
        "d": 0.0101,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3784,
        "d": 0.0135,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.4257,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4392,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4527,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4662,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.4797,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.4932,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.5068,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5203,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.5338,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.5473,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5676,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5811,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5946,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6081,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6216,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6351,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6486,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.6622,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6757,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.6892,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.7027,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.7162,
        "d": 0.008,
        "m": 61,
        "h": 1
      },
      {
        "s": 0.7297,
        "d": 0.0135,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.7568,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.7703,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7905,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8041,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8176,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8311,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8446,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8581,
        "d": 0.008,
        "m": 72,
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
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9122,
        "d": 0.008,
        "m": 74,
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
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9527,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9662,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.9797,
        "d": 0.008,
        "m": 79,
        "h": 1
      }
    ],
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
    "detailedIntro": "贝多芬于 1795 年创作的《六首小步舞曲》（WoO 10）第二首《G 大调小步舞曲》，因其温婉高贵的旋律线条而在二十世纪初被改编为风靡世界的小提琴独奏小品。本谱完整收录主部与中部 Trio：主部以缠绵的半音邻音附点（`D–C♯–D`、`B–A♯–B`）勾勒出维也纳古典沙龙的柔情；第二十小节进入 Trio 后瞬间化作活泼流动的连续三连八分音型，动静相宜、韵味无穷。",
    "detailedIntroEn": "Composed in Vienna in 1795 as the second of Six Minuets, WoO 10, Beethoven’s Minuet in G Major quickly became one of the most cherished encore miniatures in the violin repertoire. This complete violin part pairs the aristocratic, chromatically inflected dotted melody of the opening Minuet (`D5–C♯5–D5`, `B4–A♯4–B4`) with the sparkling, running eighth-note triplets of the contrasting Trio.",
    "practiceTips": [
      "主部开篇的“附点八分 + 十六分”连弓旋律并非生硬的军乐附点，而应拉得如歌唱叹息般柔顺，配合温润揉弦让长音绽放光泽。",
      "注意主部频繁出现的半音辅助音（C♯5、A♯4、G♯4、D♯5/E♯4）：尽量用相邻手指紧贴按奏，避免单指来回涂抹产生油腻滑音。",
      "第二十小节进入 Trio 后速度感略微轻快流动，用中弓富有弹性的分弓拉出清澈均匀的八分音符珠串。"
    ],
    "practiceTipsEn": [
      "Shape the opening dotted-eighth-and-sixteenth chromatic neighbors with lyrical, singing warmth rather than clipped martial edges.",
      "Finger the chromatic lower neighbors (C♯5, A♯4, G♯4) cleanly with adjacent fingers instead of smearing single-finger slides.",
      "Let the Trio (from m. 20) flow slightly brighter with buoyant, even middle-bow strokes across the rolling eighth-note groups."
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
    "description": "古典室内乐最家喻户晓的洛可可名篇！A 大调四十六小节完整呈现典雅切分倚音、跳弓十六分音符与醇厚 G 弦中段 Trio。",
    "techniqueFocus": [
      "开篇优雅装饰感十六分音符接轻点八分断音的宫廷洛可可趣味",
      "Trio 中段下潜至 G 弦与 D 弦连续均匀十六分/八分音符流淌",
      "精致的分句呼吸、装饰音（Grace Note / Trill）韵味与弓尖细腻控弓"
    ],
    "accentColor": "#38bdf8",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.0065,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.013,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.0455,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.0584,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0812,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.0877,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1104,
        "d": 0.013,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1299,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1558,
        "d": 0.0097,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.1688,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1883,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.2045,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.2208,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.2338,
        "d": 0.0097,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.2532,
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
        "s": 0.2857,
        "d": 0.013,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3247,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.3474,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.3636,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.3766,
        "d": 0.0097,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3961,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.4091,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.4286,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.4416,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.4643,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.474,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.4935,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.5,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.513,
        "d": 0.013,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.539,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5519,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5747,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.5812,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6039,
        "d": 0.013,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6234,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6494,
        "d": 0.0097,
        "m": 74,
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
        "m": 68,
        "h": 1
      },
      {
        "s": 0.6981,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7143,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.7273,
        "d": 0.0097,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7468,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7597,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7922,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.8149,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.8312,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.8571,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.8701,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8896,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9026,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.9156,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9221,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.9351,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9448,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.9545,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.961,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.9805,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.99,
        "d": 0.008,
        "m": 66,
        "h": 1
      }
    ],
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
    "detailedIntro": "意大利古典作曲家博凯里尼于 1771 年谱写的《E 大调弦乐五重奏》（Op. 11 No. 5, G. 275）第三乐章，早已成为古典音乐中“优雅与精致”的代名词。在小提琴经典的 A 大调移植版（完整 46 小节）中，主部在 A、E 高音弦上以轻盈俏皮的断连对比翩然起舞；Trio 则沉入 G 弦与 D 弦浑厚温润的中低音区绵延流淌，一高一低、一断一连，极具洛可可沙龙画卷之美。",
    "detailedIntroEn": "Written in 1771 as the third movement of Luigi Boccherini’s String Quintet in E Major, Op. 11 No. 5 (G. 275), this Minuet stands as the timeless emblem of Rococo elegance. Set in luminous A major across forty-six complete measures for violin, its airy, delicately lifted high-register dance steps frame a warm Trio that winds smoothly down across the G and D strings.",
    "practiceTips": [
      "主部开篇每小节第二、三拍带点的八分音符要如足尖轻点地面般轻盈有弹性，把精致的重音留给每两小节的切分长音。",
      "进入 Trio 连续流动音型时，迅速收起主部的跳断感，转为饱满贴弦的歌唱性分弓，展现 G、D 弦醇厚深沉的木质共鸣。",
      "在大跨度六度与八度跳进处保持左手手腕自然直立，确保一指与四指跨弦音准纯净。"
    ],
    "practiceTipsEn": [
      "Lift the staccato eighth notes lightly in the upper half of the bow so Boccherini’s Rococo court step feels weightless and refined.",
      "Switch immediately to a warm, connected legato stroke when the Trio descends onto the G and D strings.",
      "Maintain a poised first-position hand frame across the wide sixth and octave intervals so high A5 and B5 ring effortlessly."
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
    "description": "曾指导少年莫扎特的博洛尼亚音乐宗师马尔蒂尼神父代表作，Mutopia 完整回旋版锤炼连顿弓、三连音与明亮音色切换。",
    "techniqueFocus": [
      "巴洛克回旋曲式长篇幅（439 音）的耐力、弓段管理与结构布局",
      "主部干脆明朗的断奏四分音符与连弓八分音符交替",
      "各插部（g 小调、G 大调三连音/跑动变奏）丰富的弓法与指法切换"
    ],
    "accentColor": "#10b981",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.0108,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0202,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0215,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0323,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.043,
        "d": 0.0215,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0753,
        "d": 0.008,
        "m": 78,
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
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1183,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.129,
        "d": 0.0108,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.1505,
        "d": 0.0108,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.172,
        "d": 0.0108,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1935,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.2043,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.2151,
        "d": 0.0215,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2473,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.2581,
        "d": 0.0108,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2742,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.2903,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3011,
        "d": 0.0215,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.3333,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.3441,
        "d": 0.0108,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.3602,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.3763,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.3871,
        "d": 0.0108,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.4086,
        "d": 0.0108,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.4247,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.4409,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.4516,
        "d": 0.0108,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.4677,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.4839,
        "d": 0.0108,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.5,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.5108,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5269,
        "d": 0.0108,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.543,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.5538,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5806,
        "d": 0.0108,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5968,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.6129,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6237,
        "d": 0.0108,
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
        "s": 0.6667,
        "d": 0.0108,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6882,
        "d": 0.0108,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7097,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7204,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7312,
        "d": 0.0215,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7634,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.7742,
        "d": 0.0108,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7903,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8065,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8172,
        "d": 0.0108,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.8387,
        "d": 0.0108,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8602,
        "d": 0.0108,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8817,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8925,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9032,
        "d": 0.0215,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9355,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.9462,
        "d": 0.0108,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9624,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9785,
        "d": 0.008,
        "m": 71,
        "h": 1
      }
    ],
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
    "detailedIntro": "马尔蒂尼神父（Padre Martini，1706–1784）是十八世纪欧洲最负盛名的音乐理论家与作曲大师，少年莫扎特与巴赫幼子约翰·克里斯蒂安皆曾向他问学。这首改编自其 1742 年键盘奏鸣曲终乐章（俗称《群羊》Les Moutons）的《G 大调加沃特舞曲》，在 Mutopia 小提琴公版中完整呈现全部回旋主题与多段华彩插部（共 439 音）：既有精神抖擞的跳音主部，又有柔美抒情的同名小调插段与欢畅流转的三连音跑动。",
    "detailedIntroEn": "Padre Giovanni Battista Martini—mentor to the young Mozart and J. C. Bach in Bologna—penned this sparkling Gavotte in 1742 (famously nicknamed Les Moutons). Presented here in its complete 439-note Mutopia Project violin edition, the grand Rondeau alternates a crisp, buoyant G-major refrain with lyrical G-minor episodes and sparkling triplet variations.",
    "practiceTips": [
      "主部开篇两个弱起四分音符要拉出果断有弹性的颗粒感，落地第一拍二分音符随即舒展揉弦，形成“动—静”鲜明对比。",
      "转入同名 g 小调插段时，左手一指与二指立即整体收缩至降 B、降 E 小调指位，同时将音色转为柔和内省。",
      "后半段遇到连续三连音跑动插部时，把琴弓控制在平衡点附近小幅匀速走弓，依靠敏锐均匀的左手指落带动节拍。"
    ],
    "practiceTipsEn": [
      "Give the two quarter-note Gavotte pickups crisp, bouncy articulation before blooming into warm vibrato on the downbeat half note.",
      "Adjust swiftly to flat-finger geometry (B♭ and E♭) and a softer, darker tone color during the contrasting G-minor couplet.",
      "Keep bow excursions compact near the balance point during the flowing triplet variation so every three-note group stays rhythmically even."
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
    "description": "选自巴赫《g 小调组曲》（BWV 822），挺拔庄重的回旋主题与连绵不断的八分音符巴洛克对位跑动尽显大师风骨。",
    "techniqueFocus": [
      "g 小调与关系大调（降 B 大调）、平行调（d 小调/c 小调）间的多插部调性转换",
      "四音一弓与两音一弓混合弓法下的弓段回收平衡",
      "巴洛克单声部隐伏复调旋律（高音骨架音与低音支点音交替）的立体分句"
    ],
    "accentColor": "#8b5cf6",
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
        "m": 70,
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
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0611,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.0778,
        "d": 0.0111,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0944,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1111,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.1222,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.1389,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.15,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1611,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.1778,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.1889,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.2111,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.2222,
        "d": 0.0111,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2444,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.2556,
        "d": 0.0111,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.2778,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2889,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.3056,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.3278,
        "d": 0.008,
        "m": 67,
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
        "m": 72,
        "h": 1
      },
      {
        "s": 0.3889,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.4111,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.4222,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.4444,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.4556,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4722,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.4833,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4944,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.5111,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.5222,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.5389,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.55,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.5722,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.5889,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.6056,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6222,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.6389,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.65,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.6611,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.6889,
        "d": 0.0222,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.7167,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.7333,
        "d": 0.0111,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.7556,
        "d": 0.008,
        "m": 79,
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
        "d": 0.0111,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8111,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8222,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8333,
        "d": 0.008,
        "m": 72,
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
        "m": 70,
        "h": 1
      },
      {
        "s": 0.8944,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.9056,
        "d": 0.008,
        "m": 75,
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
        "m": 75,
        "h": 1
      },
      {
        "s": 0.9667,
        "d": 0.0111,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.9833,
        "d": 0.008,
        "m": 70,
        "h": 1
      }
    ],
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
    "detailedIntro": "选自巴赫早期《g 小调组曲》（BWV 822）的这首《回旋加沃特舞曲》（Gavotte en Rondeau），是小提琴步入纯正巴洛克组曲风格的重要桥梁。全曲四十八小节结构严谨：庄重利落的八小节 g 小调主题（Refrain）三次回归，其间穿插明朗的降 B 大调第一插部与深沉绵延的连续八分音符第二插部，在单根旋律线中折射出巴赫特有的隐伏多声部和声张力。",
    "detailedIntroEn": "Taken from J. S. Bach’s Suite in G Minor, BWV 822, this 48-measure Gavotte en Rondeau introduces intermediate-bound beginners to authentic Baroque suite architecture and implied polyphony. Its noble eight-bar G-minor refrain returns cleanly between a warm B-flat-major first couplet and a driving, motoric eighth-note second couplet.",
    "practiceTips": [
      "回旋主题开篇的弱起两拍四分音符要挺拔稳重，切忌加速抢拍；落向主音长音时保持纯净的巴洛克中速弓压。",
      "在“两连音 + 两分弓”混合弓法中，两个分弓音符走弓幅度不宜超过连弓的一半，以免弓位逐渐失衡滑向弓尖。",
      "第二插部连续多小节无间断八分音符穿梭时，仔细辨认低音弦上的和声根音支点，做出立体对话层次。"
    ],
    "practiceTipsEn": [
      "Keep the opening two-quarter pickup stately and unhurried so Bach’s G-minor Rondeau theme carries dignified Baroque poise.",
      "Match bow lengths carefully when alternating two-note slurs with two separate eighth notes so your bow stays centered.",
      "Bring out the implied bass-and-treble dialogue during the continuous eighth-note second couplet with subtle dynamic contouring."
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
    "bpm": 76,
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
    "description": "德沃夏克 1894 年留美归国之夏谱写的波西米亚明珠，经克莱斯勒推向世界，俏皮切分钩弓与深情小调咏叹令人沉醉。",
    "techniqueFocus": [
      "标志性“十六分音符 + 休止/附点切分”轻灵俏皮的留白与手腕弹性",
      "从明媚 G 大调转入深情 g 小调中段时的宽幅揉弦与全弓歌唱",
      "第一至第三把位轻盈换把与尾声泛音式轻巧收束"
    ],
    "accentColor": "#f59e0b",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0123,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0246,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.041,
        "d": 0.0164,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.0717,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.082,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.0963,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1127,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.123,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1373,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1475,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1619,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.2029,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.2131,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.2295,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2439,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2541,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2684,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2787,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.293,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3361,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.3525,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.3689,
        "d": 0.0082,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.3934,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.4057,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.4221,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.4426,
        "d": 0.0164,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.4713,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.4877,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.5,
        "d": 0.008,
        "m": 58,
        "h": 1
      },
      {
        "s": 0.5123,
        "d": 0.0123,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.5328,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.5492,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.5656,
        "d": 0.0082,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.5984,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.6148,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.627,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6352,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.6434,
        "d": 0.0123,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.6639,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.6803,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6967,
        "d": 0.0082,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.709,
        "d": 0.0123,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.7295,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.7459,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7582,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7664,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.7869,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7992,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8115,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8279,
        "d": 0.008,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.8525,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.8668,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.877,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8934,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9078,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.918,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9324,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9426,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9836,
        "d": 0.008,
        "m": 62,
        "h": 1
      }
    ],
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
    "detailedIntro": "1894 年夏，德沃夏克自纽约返回故乡波西米亚维索卡度假，将旅美期间记录在袖珍笔记本上的旋律整理为《八首幽默曲》（Op. 101），其中第七首经小提琴巨匠弗里茨·克莱斯勒改编后风靡全球音乐厅。本谱为完整的 G 大调小提琴独奏版（329 音）：开篇以欲言又止的俏皮附点步态微笑漫步，随即舒展为宽广甘美的连弓长句，中段转入同名 g 小调倾诉浓郁乡愁，集灵巧控弓与浪漫歌唱于一身。",
    "detailedIntroEn": "Sketched in New York and completed during Antonín Dvořák’s 1894 summer return to Bohemia, Humoresque, Op. 101 No. 7 became an immortal violin gem after Fritz Kreisler championed it on concert stages worldwide. Set in resonant G major (329 notes), it pairs playful, capricious dotted-sixteenth skips with soaring legato lyricism and a deeply nostalgic G-minor central episode.",
    "practiceTips": [
      "开篇切分跳动动机贵在“轻巧从容、似断非断”：手指与弓毛在短音之间留出微妙呼吸，切忌拉成僵硬急促的机械锯弦。",
      "第十七小节宽广抒情句与中段 g 小调咏叹段落，应果断改用绵密深沉的长弓与温暖连续揉弦，与首段的俏皮形成鲜明戏剧反差。",
      "曲中含蓄的速度弹性（Rubato）应建立在平稳的二拍子骨架之上，句顶高音可稍作停留品味再温柔回落。"
    ],
    "practiceTipsEn": [
      "Give the famous opening dotted-sixteenth motif an airy, whimsical lilt—releasing bow weight lightly between skips rather than chopping stiffly.",
      "Open up into broad, singing full bows and warm continuous vibrato for the sweeping cantabile answer and the poignant G-minor middle section.",
      "Allow gentle bohemian rubato at phrase peaks while keeping the underlying 2/4 pulse gracefully poised."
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
    "description": "曼海姆小提琴大师让·贝克尔专为小提琴量身创作的拟巴洛克精品，融合利落双上弓断音、十六分跑动与明媚 G 大调中段。",
    "techniqueFocus": [
      "连续两个带休止八分音符同向双上弓（Up-Up Staccato）的清脆控制",
      "十六分音符音阶飞速掠过时的指尖敏捷度与换弦洁净度",
      "g 小调主部冷峻典雅与 G 大调 Musette 中段明朗田园风的色彩切换"
    ],
    "accentColor": "#a855f7",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.0111,
        "d": 0.0111,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0333,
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
        "d": 0.0222,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.0889,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.1056,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.1167,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1333,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1556,
        "d": 0.0111,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.1722,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1833,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1944,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2056,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.2222,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2667,
        "d": 0.0111,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2944,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.3,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.3111,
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
        "s": 0.3333,
        "d": 0.0111,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.3556,
        "d": 0.0111,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.3778,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.3889,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.4,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.4111,
        "d": 0.0111,
        "m": 74,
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
        "d": 0.0167,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.475,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4833,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5,
        "d": 0.0111,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5222,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.5333,
        "d": 0.0111,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.55,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.5667,
        "d": 0.0222,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.6111,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6333,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6444,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.6556,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.6778,
        "d": 0.0111,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.7,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.7111,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7222,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7333,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.7444,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.7583,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.7639,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.7778,
        "d": 0.0111,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.8167,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.8278,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8444,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8667,
        "d": 0.0111,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.8833,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8944,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9056,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9139,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.9194,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.9333,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9667,
        "d": 0.008,
        "m": 71,
        "h": 1
      }
    ],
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
    "detailedIntro": "德国曼海姆小提琴家、佛罗伦萨弦乐四重奏创始人让·贝克尔（Jean Becker，1833–1884）深谙小提琴指板与运弓特性，其代表作《g 小调加沃特舞曲》巧妙将巴洛克宫廷舞曲体裁与十九世纪浪漫派运弓技巧融为一体。全曲共 376 个音符：g 小调主部以极具辨识度的双上弓轻巧跳音切入，穿插流畅的十六分音符音阶跑句；中段豁然转为阳光明媚的同主音 G 大调，再现部首尾呼应、一气呵成。",
    "detailedIntroEn": "Composed by Mannheim virtuoso Jean Becker (1833–1884), founder of the famed Florentine Quartet, this idiomatic Gavotte in G Minor blends neo-Baroque courtly poise with nineteenth-century violinistic sparkle. Across 376 notes, crisp double-up-bow staccato pickups and agile sixteenth-note runs frame a sunny, pastoral parallel G-major Musette Trio.",
    "practiceTips": [
      "开篇带八分休止符的两个上弓短音要在上半弓轻巧点触，留足弓长给随后的第一拍下弓连音重音。",
      "第十一至十六小节快速十六分音符下行音阶中，右手走弓保持克制流畅，让左手清晰均等的落指主导颗粒度。",
      "转入中段同主音 G 大调时，A 弦一指立即从降 B4 回归标准位 B♮4，D 弦一指从降 E4 回归标准位 E♮4，音色随之明朗舒展。"
    ],
    "practiceTipsEn": [
      "Articulate the opening separated up-bow eighth notes lightly in the upper half so the downbeat slur lands with poised energy.",
      "Keep bow motion compact during the brisk sixteenth-note scalar cascades, letting crisp left-hand finger action drive clarity.",
      "Reset first-finger geometry promptly from B♭/E♭ to B♮/E♮ when the central Trio brightens into parallel G major."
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
    "description": "与《G 弦上的咏叹调》同属巴赫《第三管弦乐组曲》，辉煌灿烂的庆典大跳、三连音跑动与三处小提琴双音共鸣振奋人心。",
    "techniqueFocus": [
      "大跨度八度与六度跳跃中的干净换弦及双音和弦起奏",
      "Gavotte II 中轻巧连贯的三连音跑动与声部跳跃对答",
      "D 大调空弦泛音共鸣加持下的堂皇庆典气魄"
    ],
    "accentColor": "#eab308",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0108,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0215,
        "d": 0.0108,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.043,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.0591,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0753,
        "d": 0.0108,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0914,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1022,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.129,
        "d": 0.0161,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1505,
        "d": 0.0161,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.172,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1828,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2151,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.2258,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.2366,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.2473,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.2634,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.2742,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.2849,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.2957,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.3226,
        "d": 0.0108,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3441,
        "d": 0.0108,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.3602,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.3871,
        "d": 0.0161,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.4086,
        "d": 0.0161,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.4247,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.4355,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.4462,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.4731,
        "d": 0.0108,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.5054,
        "d": 0.0215,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5376,
        "d": 0.0108,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5591,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5753,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.586,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5968,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.6075,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.6452,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.6559,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6667,
        "d": 0.0108,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6882,
        "d": 0.0108,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.7312,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.7419,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.7527,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7634,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7796,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7903,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8011,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8118,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.828,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8387,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8495,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8602,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8763,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8925,
        "d": 0.0108,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9086,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9194,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.9462,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.957,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9677,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9785,
        "d": 0.008,
        "m": 73,
        "h": 1
      }
    ],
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
    "detailedIntro": "巴赫《D 大调第三管弦乐组曲》（BWV 1068）紧随不朽的《咏叹调》（即《G 弦上的咏叹调》）之后，便是这组光芒四射的《加沃特舞曲 I & II》。原曲配有三支高音巴洛克小号与定音鼓，移植到小提琴独奏（共 58 小节，含 3 处双音）后，充分利用 D、A 空弦的辉煌泛音：第一舞曲大气磅礴、大跳铿锵；第二舞曲则以灵动穿梭的三连音与高音点缀交相辉映，尽显莱比锡盛期巴洛克的灿烂光华。",
    "detailedIntroEn": "Immediately following the famous Air in J. S. Bach’s Orchestral Suite No. 3 in D Major, BWV 1068 comes this jubilant pair of Gavottes, originally scored with three ceremonial trumpets and timpani. Across fifty-eight measures with three resonant double stops, Gavotte I rings brilliantly over open-D and open-A sympathies before Gavotte II dances in fleet, sparkling triplets.",
    "practiceTips": [
      "第一加沃特舞曲蕴含巴洛克管弦乐与小号的辉煌庆典性格，分弓四分音符用宽阔果断的弓速拉出洪亮堂皇的共鸣。",
      "曲中三处双音和弦与大跨度八度跳进处，左手保持第一把位稳定框架，右手提前找准双弦共面角度同时起奏。",
      "第二加沃特舞曲的三连音音串应轻快灵巧，与第一舞曲的庄重宏伟拉开音色与弓重层次。"
    ],
    "practiceTipsEn": [
      "Channel the ceremonial trumpet character of BWV 1068 in Gavotte I with broad, ringing strokes that set open D and A vibrating.",
      "Set the bow hair cleanly across both strings before sounding the three double stops so both voices speak as one.",
      "Lighten bow weight in Gavotte II so its nimble triplet figures dance with chamber-like transparency."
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
    "description": "移植自巴赫《第三无伴奏大提琴组曲》最脍炙人口的双舞曲，明朗豪迈的 G 大调双音和弦与幽静深情的 g 小调第二舞曲完美交融。",
    "techniqueFocus": [
      "Bourrée I 四处饱满的巴洛克双音收束和弦与两连两分的活力律动",
      "Bourrée II 同名 g 小调温润绵长的连弓气息与内敛暗色音质",
      "大跨度过弦分解和弦中的隐伏低音与高音旋律声部平衡"
    ],
    "accentColor": "#14b8a6",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0104,
        "d": 0.0104,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0313,
        "d": 0.0104,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0521,
        "d": 0.0104,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0677,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.0833,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1042,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.125,
        "d": 0.0104,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1354,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.1458,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1667,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.1823,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.1979,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.2083,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.224,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.2396,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.2552,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.276,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2917,
        "d": 0.0104,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.3229,
        "d": 0.0104,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.3438,
        "d": 0.0104,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.3646,
        "d": 0.0104,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.3854,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.401,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.4219,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.4427,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4531,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.4688,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.4844,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.5052,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5208,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.5313,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.5469,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5625,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5781,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5885,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6042,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.625,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6458,
        "d": 0.0104,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6667,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6875,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.7083,
        "d": 0.0104,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7292,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.7396,
        "d": 0.0104,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.7604,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.776,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7917,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.8073,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8177,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8385,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8542,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8698,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8802,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8958,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.9115,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.9271,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9375,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.9531,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.9688,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9844,
        "d": 0.008,
        "m": 69,
        "h": 1
      }
    ],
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
    "detailedIntro": "巴赫《C 大调第三无伴奏大提琴组曲》（BWV 1009）中的《布列舞曲 I & II》是巴洛克独奏弦乐文献中最受欢迎的舞曲篇章，移植到高五度的小提琴 G 大调/g 小调后更是如鱼得水。本谱完整收录五十二小节双舞曲及四处原汁原味的双音和弦：第一布列舞曲在全四弦间豪迈腾跃、生机勃勃；第二布列舞曲骤然沉入静谧忧郁的同名 g 小调，如月光下的低语，动静明暗对比令人赞叹。",
    "detailedIntroEn": "Transcribed up a fifth from J. S. Bach’s celebrated Cello Suite No. 3, BWV 1009 into violin-friendly G major and G minor, Bourrée I & II is a beloved milestone of solo Baroque string playing. Spanning fifty-two complete measures with four authentic double-stop chords, the exuberant, striding first Bourrée frames a hushed, velvety G-minor second Bourrée.",
    "practiceTips": [
      "Bourrée I 典型的“两音连弓 + 两音分弓”八分音符句型中，连弓头一个音自然带出弹性倾向，后两个分弓短促利落不拖泥带水。",
      "奏响第一舞曲中的四处双音和弦时，让低音弦根音与高音旋律音均衡共鸣，切勿只砸低音而淹没旋律。",
      "进入 Bourrée II（g 小调）后立刻放缓心理呼吸，把弓毛贴向指板边缘，拉出柔和连绵、毫无棱角的暗雅音色。"
    ],
    "practiceTipsEn": [
      "In Bourrée I’s signature “two-slurred, two-separate” eighth-note groupings, lean warmly into the start of each slur and keep the separate notes crisp.",
      "Voice the four double-stop chords cleanly across adjacent strings so harmonic bass support and upper melody ring together.",
      "Draw the bow closer to the fingerboard with silky, unhurried changes for the intimate G-minor cantabile of Bourrée II."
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
    "description": "全球琴童人生第一部小提琴协奏曲！全程仅用第一把位（G3–B5），却展现出地道的浪漫派独奏家气魄、抒情副部与华丽十六分跑句。",
    "techniqueFocus": [
      "第一把位内完成完整协奏曲奏鸣曲式（激昂主部、D 大调抒情副部与辉煌尾声）的气息驾驭",
      "b 小调（升 F、升 C 及导音升 A）横跨四弦的音准框架",
      "十六分音符华丽分弓跑句中的右手前臂爆发力与均匀贴弦"
    ],
    "accentColor": "#3b82f6",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0054,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.0161,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0269,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.0376,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.0645,
        "d": 0.0108,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.086,
        "d": 0.0108,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.1075,
        "d": 0.0108,
        "m": 61,
        "h": 1
      },
      {
        "s": 0.129,
        "d": 0.0108,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.1505,
        "d": 0.0108,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.172,
        "d": 0.0161,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1935,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.2043,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.2097,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.2204,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.2312,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2419,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.2527,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2796,
        "d": 0.0215,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3226,
        "d": 0.0215,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.3548,
        "d": 0.0108,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.3763,
        "d": 0.0108,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4032,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.4301,
        "d": 0.0215,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4731,
        "d": 0.0215,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.4946,
        "d": 0.0215,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5269,
        "d": 0.0108,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.5484,
        "d": 0.0108,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.5753,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.6022,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.6129,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6237,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.6344,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.6452,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.6559,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.6667,
        "d": 0.0215,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6935,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6989,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7097,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.7204,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7312,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.7419,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7527,
        "d": 0.0161,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.7742,
        "d": 0.0161,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.7957,
        "d": 0.0108,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.8118,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.828,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.8387,
        "d": 0.0108,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.8548,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.8602,
        "d": 0.0108,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.8763,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.8871,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.8978,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.9086,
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
        "s": 0.9301,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9409,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.9624,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.9731,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9839,
        "d": 0.008,
        "m": 71,
        "h": 1
      }
    ],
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
    "detailedIntro": "曾任布达佩斯歌剧院乐团首席的德国小提琴教育家奥斯卡·里丁格于 1909 年出版的《b 小调协奏曲》（Op. 35），是世界小提琴教育史上最成功的“人生第一部协奏曲”。Mutopia 公版独奏谱（355 音）完整保留了第一乐章全貌：作曲家以惊人的巧思将全曲严格限定在第一把位（G3 至 B5），却写出了荡气回肠的浪漫派开篇主题、甜美宽广的 D 大调副部咏叹以及灿烂夺目的十六分音符炫技发展段。",
    "detailedIntroEn": "Published in 1909 by Budapest Opera concertmaster Oskar Rieding, the Concerto in B Minor, Op. 35 is universally beloved as a young violinist’s very first Romantic concerto. Sourced from the complete Mutopia Project solo violin edition (355 notes), this Allegro moderato first movement stays entirely within first position (G3 to B5) while delivering heroic opening declamation, a soaring D-major second theme, and thrilling sixteenth-note passagework.",
    "practiceTips": [
      "独奏开篇第一个长音 B4（A 弦一指）就要以独奏家的饱满全弓自信切入，确立浪漫派协奏曲宽宏的舞台气场。",
      "b 小调中注意 G 弦三指（或高二指? G 弦 A3 一指、B3 二指、C♯4 三指高位！）与 D 弦、A 弦导音升 A（高三指/低四指紧贴 B）的半音倾向。",
      "副部后进入连续十六分音符分弓炫技跑句时，将弓段收窄在中上半弓，靠手腕与前臂紧凑发力确保颗粒清晰、速度稳健。"
    ],
    "practiceTipsEn": [
      "Enter on the opening B4 with a commanding, resonant full-bow stroke worthy of a Romantic concerto soloist.",
      "Place raised leading-tone A♯4/A♯3 snugly below B4/B3 in B minor so dominant harmonies resolve with keen melodic tension.",
      "Focus the brilliant sixteenth-note détaché passages in the upper-middle bow so fast string crossings stay articulate and unforced."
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
    "description": "里丁格 b 小调协奏曲激情澎湃的压轴终曲！728 音完整涵盖进行曲风回旋主题、疾驰十六分跑句与压轴三音和弦华彩收官！",
    "techniqueFocus": [
      "长篇幅快板终乐章（728 音）的持续十六分音符分弓耐力与左右手同步",
      "6/8 或快二拍舞曲与宽广连弓抒情插部之间的节奏切换",
      "终曲压轴三音和弦（Triple Stop）由低弦向高弦果断利落的破弦滚奏"
    ],
    "accentColor": "#2563eb",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.0101,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0404,
        "d": 0.0101,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.0808,
        "d": 0.0101,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1212,
        "d": 0.0101,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.1616,
        "d": 0.0303,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.2121,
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
        "s": 0.2424,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2525,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.2626,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.2828,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.298,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3157,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3258,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.3359,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3535,
        "d": 0.0101,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3737,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3864,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.399,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.4141,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.4444,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4571,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4697,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.4848,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5051,
        "d": 0.0101,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.5278,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.5404,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5556,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.5682,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5808,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.596,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6111,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6313,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.6515,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6818,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.6944,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.7045,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.7121,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.7222,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.7323,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.7424,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.7525,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7626,
        "d": 0.008,
        "m": 73,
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
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7929,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.803,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.8131,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.8232,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8308,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.8409,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.851,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8611,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8712,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.8813,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.8914,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.9015,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.9116,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.9217,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.9495,
        "d": 0.0101,
        "m": 66,
        "h": 1
      }
    ],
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
    "detailedIntro": "作为里丁格《b 小调协奏曲》（Op. 35）的压轴终乐章，这首充满匈牙利与斯拉夫民间活力的快板在第一把位内掀起了令人热血沸腾的炫技高潮。Mutopia 完整独奏谱共 728 个音符：挺拔飒爽的主题与飞珠溅玉般的连续十六分音符音阶、折返音型交相推进，并在全曲最后一刻以一颗铿锵有力的 b 小调三音和弦辉煌收官，为初级迈向中级练习曲奠定坚实基础。",
    "detailedIntroEn": "Crowning Oskar Rieding’s Concerto in B Minor, Op. 35, this exhilarating 728-note finale unleashes full Romantic brilliance without ever leaving first position. Spirited dance-like themes alternate with cascades of rapid sixteenth-note scales and broken chords across all four strings, culminating in a resounding three-note B-minor violin chord at the final cadence.",
    "practiceTips": [
      "面对长达多行的连续十六分音符快速分弓，务必先以 70% 慢速练习“手指提前按稳、弓子随后擦响”的左右手绝对同步。",
      "跨弦折返音型中保持右臂平面平稳微调，切忌因紧张耸肩导致音色发紧发飘。",
      "全曲最后一颗三音和弦在弓根附近稳稳咬住低面两弦，瞬间发力滚向高面双弦并持续延留高音共鸣，奏出独奏家谢幕般的气势！"
    ],
    "practiceTipsEn": [
      "Practice the extended sixteenth-note détaché runs slowly first so left-hand fingers snap down a split-second ahead of every bow change.",
      "Keep your right shoulder dropped and relaxed through prolonged fast passages to maintain endurance and woody tone.",
      "Attack the final three-note B-minor chord decisively near the lower half, rolling cleanly onto the top pair of strings so it rings triumphantly."
    ]
  },
  {
    "id": "vbg-amazing-grace",
    "slug": "amazing-grace-folk-violin",
    "instrument": "violin",
    "titleZh": "奇异恩典",
    "titleEn": "Amazing Grace",
    "composer": "英美传统五声音阶赞美诗 Traditional Hymn (New Britain, 1835)",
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
    "description": "跨越世纪的治愈五声音阶圣咏，本 G 大调小提琴独奏谱特别带有优美三连音前奏引子与醇厚宽广的正歌长弓吟唱。",
    "techniqueFocus": [
      "慢速 3/4 拍三拍连弓长音的极稳弓速控制（Bow Control）",
      "G 大调大五声音阶（G–A–B–D–E）纯净通透的自然共鸣音准",
      "前奏三连音装饰句与主歌宽宏圣咏之间的呼吸衔接"
    ],
    "accentColor": "#38bdf8",
    "previewNotes": [
      {
        "s": 0.0164,
        "d": 0.0082,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.0246,
        "d": 0.0082,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.0328,
        "d": 0.0328,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.0656,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.071,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.0765,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.082,
        "d": 0.0164,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0984,
        "d": 0.0164,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1148,
        "d": 0.0164,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.1311,
        "d": 0.0328,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1639,
        "d": 0.0164,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1803,
        "d": 0.0328,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.2131,
        "d": 0.0082,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2213,
        "d": 0.0082,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.2295,
        "d": 0.0164,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2459,
        "d": 0.0164,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.2623,
        "d": 0.0082,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.2705,
        "d": 0.0082,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2787,
        "d": 0.0164,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.2951,
        "d": 0.0328,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3279,
        "d": 0.0164,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3443,
        "d": 0.0328,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.377,
        "d": 0.0246,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.4016,
        "d": 0.0082,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.4098,
        "d": 0.0082,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.418,
        "d": 0.0082,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.4262,
        "d": 0.0328,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.459,
        "d": 0.0164,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.4754,
        "d": 0.0328,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.5082,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5137,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5191,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.5246,
        "d": 0.0328,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5574,
        "d": 0.0164,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5738,
        "d": 0.0328,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.6066,
        "d": 0.0164,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.623,
        "d": 0.0328,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.6557,
        "d": 0.0164,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.6721,
        "d": 0.0328,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.7049,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7104,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7158,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.7213,
        "d": 0.0328,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7541,
        "d": 0.0164,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7705,
        "d": 0.082,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8525,
        "d": 0.0164,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8689,
        "d": 0.0246,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8934,
        "d": 0.0082,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9016,
        "d": 0.0082,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9098,
        "d": 0.0082,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.918,
        "d": 0.0328,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.9508,
        "d": 0.0164,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.9672,
        "d": 0.0246,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.99,
        "d": 0.0082,
        "m": 67,
        "h": 1
      }
    ],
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
    "detailedIntro": "约翰·牛顿于 1779 年写下词作、威廉·沃克于 1835 年《南方和声》中配以五声音阶古调《新不列颠》（New Britain）的《奇异恩典》，是人类最动人的精神赞歌之一。本谱选自公版小提琴独奏编配（共 28 小节）：前十二小节以悠扬高远的 G 大调抒情引子与柔美三连音缓缓铺垫，第十三小节起由低音 D4 庄重托起经典主歌旋律，让小提琴手在悠长连弓中尽情雕琢呼吸与揉弦温度。",
    "detailedIntroEn": "Pairing John Newton’s 1779 text with the 1835 pentatonic melody New Britain from William Walker’s Southern Harmony, Amazing Grace sings with natural warmth on the violin. This 28-measure G-major violin arrangement opens with a lyrical twelve-bar instrumental prelude graced by expressive triplets before unfolding the beloved hymn across the resonant D, A, and E strings.",
    "practiceTips": [
      "慢速 3/4 拍长音最忌弓速忽快忽慢：起弓时稳稳挂住琴弦，以均匀绵密的弓速从弓根流淌至弓尖。",
      "五声音阶旋律频繁落向空弦 G3/D4/G4/D5 共鸣点，左手指音务必与空弦泛音和谐融合，拉出澄澈透明的音质。",
      "第十九小节旋律冲上高音 D5 并延续六拍长音时，配合渐强与温润揉弦将全曲情感推向顶点。"
    ],
    "practiceTipsEn": [
      "Meter your bow speed evenly across the slow 3/4 sustained notes so long phrases never sag or run out of bow early.",
      "Listen for sympathetic ringing from open G and D strings to keep the G-major pentatonic intervals radiantly in tune.",
      "Swell warmly with expressive vibrato through the tied six-beat high D5 peak at measures 19–20."
    ]
  },
  {
    "id": "vbg-greensleeves",
    "slug": "greensleeves-division-violin",
    "instrument": "violin",
    "titleZh": "绿袖子与低音变奏（1684 古谱）",
    "titleEn": "Greensleeves to a Ground with Division (1684)",
    "composer": "英格兰传统 / 约翰·普莱福德《变奏小提琴曲集》 Traditional English (Playford)",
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
    "description": "伦敦出版商普莱福德 1684 年《变奏小提琴曲集》第 27 首珍贵历史原谱！在经典《绿袖子》主题之上层层展开绚丽古风变奏！",
    "techniqueFocus": [
      "多利亚/旋律小调色彩（还原 E 与降 E、还原 F 与升 F 交替）的英伦古风音准",
      "十七世纪英国“分割变奏”（Divisions）由慢歌逐步加密为八分、十六分跑动的控弓能力",
      "长篇幅主题与多段变奏（798 音）的节奏稳固性与古乐清透音色"
    ],
    "accentColor": "#10b981",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.039,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.039,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0519,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.0649,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0779,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.0909,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.1039,
        "d": 0.008,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.1169,
        "d": 0.026,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.1558,
        "d": 0.039,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2013,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2143,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.2273,
        "d": 0.008,
        "m": 75,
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
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.2662,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.2857,
        "d": 0.013,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.3117,
        "d": 0.0195,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.3377,
        "d": 0.013,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.3636,
        "d": 0.013,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3896,
        "d": 0.0195,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.4156,
        "d": 0.013,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.4675,
        "d": 0.039,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.513,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.526,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.539,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.5519,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5649,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.5779,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.5909,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.6039,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.6169,
        "d": 0.008,
        "m": 70,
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
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6494,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.6623,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.6753,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.6883,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.7013,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.7143,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.7273,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.7403,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7532,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7662,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.7792,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.7922,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.8052,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.8182,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.8312,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.8442,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8571,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.8701,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.8831,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8961,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.9091,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.9221,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.9351,
        "d": 0.008,
        "m": 69,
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
        "m": 72,
        "h": 1
      },
      {
        "s": 0.974,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.987,
        "d": 0.008,
        "m": 70,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vbg-greensleeves.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "MutopiaProject",
    "popularityScore": 93,
    "names": {
      "officialZh": "绿袖子（1684《变奏小提琴曲集》原谱）",
      "officialEn": "Greensleeves to a Ground with Division",
      "original": "27. Greensleeves to a Ground with Division (The Division Violin)",
      "originalLang": "English"
    },
    "year": "1580 / 1684",
    "eraOrStyle": "英国文艺复兴/巴洛克古提琴变奏曲 · English Division Violin Classic",
    "detailedIntro": "传唱自伊丽莎白女王时代的英格兰名曲《绿袖子》，早在 1684 年便由伦敦音乐出版商约翰·普莱福德收入史上第一部专供独奏小提琴炫技变奏的传奇曲集《变奏小提琴曲集》（The Division Violin）。Mutopia 公版忠实还原了这部跨越三百四十余年的古谱全貌（798 音）：小提琴先吟唱古朴哀婉的《绿袖子》原调主题，随即在固定低音和声框架上层层展开灵动璀璨的十七世纪“分割变奏”（Divisions），是不可多得的历史真迹级曲目！",
    "detailedIntroEn": "Published in London by John Playford in 1684 inside The Division Violin—history’s first printed collection of solo violin variations—Greensleeves to a Ground with Division is an authentic seventeenth-century treasure. Preserved complete in this 798-note Mutopia edition, it states the haunting Renaissance melody before spinning out increasingly ornate, dancing Baroque divisions.",
    "practiceTips": [
      "十六至十七世纪《绿袖子》原貌带有迷人的多利亚调式与旋律小调交替色彩（第六级音与第七级音随旋律上行升高、下行还原），读谱时仔细辨认变音记号。",
      "从开篇从容的三拍子歌唱主题进入后续加密变奏（Divisions）时，保持底层节拍脉搏稳如磐石，不要因音符变密而慌乱抢拍。",
      "模仿早期巴洛克提琴轻盈透明的运弓审美：少用厚重黏腻的持续压弦，多用清澈灵巧的弓速呼吸。"
    ],
    "practiceTipsEn": [
      "Watch the modal Renaissance inflections carefully as raised sixth and seventh scale degrees alternate with natural minor descents.",
      "Hold a rock-steady underlying ground pulse as Playford’s divisions accelerate from lyrical quarters into fleet running eighths and sixteenths.",
      "Favor a clear, buoyant Baroque bow stroke with light articulation rather than heavy modern pressure."
    ]
  },
  {
    "id": "vbg-auld-lang-syne",
    "slug": "auld-lang-syne-folk-violin",
    "instrument": "violin",
    "titleZh": "友谊地久天长（双音编配）",
    "titleEn": "Auld Lang Syne (Double-Stop Setting)",
    "composer": "苏格兰传统民谣 / 罗伯特·彭斯采风 Traditional Scottish",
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
    "description": "苏格兰诗人彭斯 1788 年整理的传世离别颂歌，本 F 大调双音版以 76 处温润三度与六度和声双音营造高音区重奏般的醇厚共鸣。",
    "techniqueFocus": [
      "A 弦与 E 弦一至三把位三度、四度与六度双音（如 C5+F5、F5+A5、B♭4+D5）的双弦共面运弓",
      "双音连贯换指与轻巧换把时保持两根琴弦均匀弓压与纯净协和音程",
      "附点四分音符接八分音符的温暖叙事呼吸"
    ],
    "accentColor": "#f59e0b",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.0246,
        "m": 76,
        "h": 1
      },
      {
        "s": 0,
        "d": 0.0246,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.0246,
        "d": 0.0082,
        "m": 77,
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
        "m": 72,
        "h": 1
      },
      {
        "s": 0.0656,
        "d": 0.0246,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0902,
        "d": 0.0082,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.0984,
        "d": 0.0164,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.0984,
        "d": 0.0164,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1148,
        "d": 0.0164,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.1311,
        "d": 0.0492,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.1803,
        "d": 0.0164,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.1967,
        "d": 0.0246,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.2213,
        "d": 0.0082,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.2295,
        "d": 0.0164,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.2295,
        "d": 0.0164,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.2623,
        "d": 0.0246,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2869,
        "d": 0.0082,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2869,
        "d": 0.0082,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.2951,
        "d": 0.0164,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.3115,
        "d": 0.0164,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.3279,
        "d": 0.0246,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.3525,
        "d": 0.0082,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.3607,
        "d": 0.0164,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.377,
        "d": 0.0164,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.377,
        "d": 0.0164,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.3934,
        "d": 0.0492,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.4426,
        "d": 0.0164,
        "m": 89,
        "h": 1
      },
      {
        "s": 0.459,
        "d": 0.0246,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.4836,
        "d": 0.0082,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.4918,
        "d": 0.0164,
        "m": 77,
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
        "d": 0.0246,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5492,
        "d": 0.0082,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5574,
        "d": 0.0164,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5738,
        "d": 0.0164,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5738,
        "d": 0.0164,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.5902,
        "d": 0.0246,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.6148,
        "d": 0.0082,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.623,
        "d": 0.0164,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.6393,
        "d": 0.0164,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.6557,
        "d": 0.0492,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7049,
        "d": 0.0164,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.7049,
        "d": 0.0164,
        "m": 86,
        "h": 1
      },
      {
        "s": 0.7213,
        "d": 0.0246,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.7459,
        "d": 0.0082,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.7541,
        "d": 0.0164,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.7705,
        "d": 0.0164,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.7869,
        "d": 0.0246,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8115,
        "d": 0.0082,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.8197,
        "d": 0.0164,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8361,
        "d": 0.0164,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8525,
        "d": 0.0246,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.8525,
        "d": 0.0246,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.877,
        "d": 0.0082,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.8852,
        "d": 0.0164,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.9016,
        "d": 0.0164,
        "m": 84,
        "h": 1
      },
      {
        "s": 0.918,
        "d": 0.0492,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.9672,
        "d": 0.0164,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.9836,
        "d": 0.0164,
        "m": 77,
        "h": 1
      }
    ],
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
    "detailedIntro": "1788 年苏格兰国民诗人罗伯特·彭斯自一位老人歌咏中记录下古老曲调《昔日时光》（Auld Lang Syne），使其成为全球辞旧迎新与挚友话别的不朽旋律。本谱采用极具提琴和声美感的 F 大调高音区双音编配（24 小节，含 76 处双音，音域 A4–F6）：高音声部在 E 弦上完整咏唱经典五声音阶主旋律，中音声部在 A 弦同步衬托温润的三度、四度与六度双音，在单把小提琴上奏出宛如双提琴重奏般的温暖和声！",
    "detailedIntroEn": "Collected in 1788 by Scottish poet Robert Burns from an old country singer, Auld Lang Syne has become the world’s universal anthem of friendship and remembrance. This rich 24-measure F-major violin setting pairs the soaring upper-register pentatonic melody (up to F6) with seventy-six resonant double stops in thirds, fourths, and sixths across the A and E strings for a glowing duet-like sonority.",
    "practiceTips": [
      "拉奏 A、E 双弦双音时最忌死压琴弓：找准两弦共同切面角度，以轻盈平稳的弓速匀速牵引，让高音双音清澈透亮而不尖锐。",
      "左手在第一把位与第三把位之间衔接双音（如 `F5+A5` 接 `A5+F6`）时，保持拇指松弛随手框整体平移，确保双音指距比例稳定。",
      "先单独拉熟上声部五声音阶主旋律线，再叠入 A 弦下声部伴唱音，仔细倾听三度与六度双音是否纯净融合。"
    ],
    "practiceTipsEn": [
      "Find the exact tangent plane bridging the A and E strings rather than pressing harder—smooth bow speed unlocks luminous double-stop resonance.",
      "Keep your left thumb relaxed when gliding between first and third positions for the high F6 peaks so both chord fingers move as one frame.",
      "Practice the upper pentatonic melody alone first, then add the A-string harmony line while listening for beatless third and sixth intervals."
    ]
  },
  {
    "id": "vbg-scarborough-fair",
    "slug": "scarborough-fair-folk-violin",
    "instrument": "violin",
    "titleZh": "斯卡布罗集市",
    "titleEn": "Scarborough Fair",
    "composer": "英格兰传统古民谣 Traditional English Ballad",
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
    "description": "流淌着约克郡海风气息的英格兰多利亚调式古歌谣，纯五度跳进与特征升 C5 音赋予第一把位长弓空灵深邃的古韵。",
    "techniqueFocus": [
      "E 多利亚调式特征第六级升音（A 弦高二指 C♯5）与自然第七级 D5 的古风色彩",
      "开篇 E4→B4 纯五度跨弦（D 弦一指横跨 A 弦一指）的指法搭桥",
      "跨小节延留长音（五拍至六拍连音）的极慢匀弓呼吸"
    ],
    "accentColor": "#34d399",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.0351,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.0351,
        "d": 0.0175,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.0526,
        "d": 0.0351,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0877,
        "d": 0.0175,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1053,
        "d": 0.0175,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.1228,
        "d": 0.0175,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.1404,
        "d": 0.0175,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.1579,
        "d": 0.0702,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.2281,
        "d": 0.0175,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.2456,
        "d": 0.0175,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2632,
        "d": 0.0351,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2982,
        "d": 0.0175,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3158,
        "d": 0.0175,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3333,
        "d": 0.0175,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.3509,
        "d": 0.0175,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3684,
        "d": 0.0877,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.4561,
        "d": 0.0175,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4737,
        "d": 0.0351,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5088,
        "d": 0.0175,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5263,
        "d": 0.0351,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5614,
        "d": 0.0175,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5789,
        "d": 0.0175,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5965,
        "d": 0.0175,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.614,
        "d": 0.0175,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.6316,
        "d": 0.0175,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.6491,
        "d": 0.0877,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.7368,
        "d": 0.0351,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.7719,
        "d": 0.0175,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7895,
        "d": 0.0351,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8246,
        "d": 0.0175,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.8421,
        "d": 0.0175,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.8596,
        "d": 0.0175,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.8772,
        "d": 0.0175,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.8947,
        "d": 0.1053,
        "m": 64,
        "h": 1
      }
    ],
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
    "detailedIntro": "源自中世纪约克郡海岸集镇贸易记忆的英格兰古叙事曲《斯卡布罗集市》，“欧芹、鼠尾草、迷迭香与百里香”的意象伴随古老的多利亚（Dorian）调式流传数百年。在 E 多利亚小提琴第一把位（19 小节纯旋律版）中，全曲不涉任何复杂快音，却处处考验精妙的基本功：开篇 D 弦一指 E4 到 A 弦一指 B4 的纯五度同指搭桥，第七小节一抹空灵明亮的升 C5，以及句尾跨越小节线的绵长呼吸。",
    "detailedIntroEn": "Rooted in medieval Yorkshire coastal balladry, Scarborough Fair owes its timeless, bittersweet atmosphere to the pure Dorian mode. Set cleanly in first-position E Dorian across nineteen measures, this serene melody highlights fifth placement between E4 and B4, the signature raised Dorian sixth (C♯5), and long tied phrase endings that reward patient bow control.",
    "practiceTips": [
      "第一、二小节从 D 弦一指 E4 跳向 A 弦一指 B4（纯五度）时，可将食指指腹稍稍平搭在两弦之间，避免抬指跳跃造成旋律断裂。",
      "第七小节出现的多利亚调式灵魂音 C♯5（A 弦高二指）要按得清亮精准，与随后的低位 A4 形成清冽古朴的色彩对比。",
      "多处跨越小节线的五至六拍延音长弓，提前规划从弓根到弓尖的慢速匀速推进，在尾音轻轻渐弱消散。"
    ],
    "practiceTipsEn": [
      "Prepare your first finger gently across the D and A strings for the opening E4-to-B4 perfect fifth so the line connects without a gap.",
      "Highlight the raised Dorian sixth C♯5 in measure 7 with clean high-second-finger intonation.",
      "Pace your bow speed thoughtfully across the five- and six-beat tied notes so phrases taper into a poised, misty close."
    ]
  },
  {
    "id": "vbg-londonderry-air",
    "slug": "londonderry-air-danny-boy-violin",
    "instrument": "violin",
    "titleZh": "伦敦德里小调（丹尼男孩）",
    "titleEn": "Londonderry Air (Danny Boy)",
    "composer": "爱尔兰传统民谣（简·罗斯 1855 采录） Traditional Irish",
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
    "description": "克莱斯勒生前最挚爱的返场圣品之一！宽广拱形旋律从温暖中音区一路攀升至高音 A5 盛放，是小提琴歌唱性与揉弦的试金石。",
    "techniqueFocus": [
      "三连八分弱起渐强推入下一小节附点长音的歌唱性呼吸塑造",
      "全曲大拱形曲线从 D4 一路攀升至 E 弦高音 A5 高潮的力度层层推进",
      "连绵换弦与指腹柔美揉弦（Vibrato）的情感张力"
    ],
    "accentColor": "#2dd4bf",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.0093,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0093,
        "d": 0.0093,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.0185,
        "d": 0.0185,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.0463,
        "d": 0.0093,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.0648,
        "d": 0.0093,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.0741,
        "d": 0.0278,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.1019,
        "d": 0.0093,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1111,
        "d": 0.0093,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.1296,
        "d": 0.0093,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.1389,
        "d": 0.0093,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1481,
        "d": 0.037,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.1944,
        "d": 0.0093,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.213,
        "d": 0.0093,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.2222,
        "d": 0.0278,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.25,
        "d": 0.0093,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.2685,
        "d": 0.0093,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2778,
        "d": 0.0093,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.287,
        "d": 0.0093,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2963,
        "d": 0.0093,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.3148,
        "d": 0.0185,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.3426,
        "d": 0.0093,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.3519,
        "d": 0.0093,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.3611,
        "d": 0.0093,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.3981,
        "d": 0.0093,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.4074,
        "d": 0.0093,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4167,
        "d": 0.0093,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.4259,
        "d": 0.0093,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.4444,
        "d": 0.037,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.4907,
        "d": 0.0093,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.5,
        "d": 0.0093,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5185,
        "d": 0.0278,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.5463,
        "d": 0.0093,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5556,
        "d": 0.0093,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5648,
        "d": 0.0093,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5833,
        "d": 0.0093,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5926,
        "d": 0.0093,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.6019,
        "d": 0.0093,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6111,
        "d": 0.0185,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.6481,
        "d": 0.0093,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6574,
        "d": 0.0093,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6667,
        "d": 0.0278,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.6944,
        "d": 0.0093,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.713,
        "d": 0.0093,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7222,
        "d": 0.0093,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.7315,
        "d": 0.0093,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.787,
        "d": 0.0093,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.7963,
        "d": 0.0093,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8056,
        "d": 0.0093,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8148,
        "d": 0.0278,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.8519,
        "d": 0.0093,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8611,
        "d": 0.0093,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.8704,
        "d": 0.0093,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8796,
        "d": 0.0093,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.8981,
        "d": 0.0093,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9074,
        "d": 0.0185,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.9352,
        "d": 0.0093,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.9444,
        "d": 0.0093,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.963,
        "d": 0.0093,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9722,
        "d": 0.0093,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9815,
        "d": 0.0093,
        "m": 72,
        "h": 1
      }
    ],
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
    "detailedIntro": "1855 年由北爱尔兰利马瓦迪的简·罗斯小姐从街头盲琴师琴声中记谱留存的《伦敦德里小调》（1913 年威瑟利配以《丹尼男孩》歌词，弗里茨·克莱斯勒更将其改编为举世闻名的安可名曲），被公认为西方民间音乐史上结构最完美的抒情曲调之一。F 大调十六小节原谱拥有令人屏息的黄金分割高潮：前八小节温婉诉说，第九小节步步攀升，直至第十三小节冲上 E 弦高音 A5 倾泻而出，感人至深。",
    "detailedIntroEn": "Transcribed in 1855 by Jane Ross in County Londonderry and immortalized both as “Danny Boy” and as one of Fritz Kreisler’s favorite violin encores, Londonderry Air boasts one of the finest melodic arches ever conceived. Across sixteen sweeping F-major measures, three-eighth-note pickups swell tenderly from D4 all the way up to a breathtaking fortissimo climax on high A5 in measure 13.",
    "practiceTips": [
      "每一句前的三个弱起八分音符（如 E4-F4-G4、C5-D5-E5）犹如深吸一口气后的深情呼唤，应做自然渐强把能量送入下一小节第一拍长音。",
      "第十三小节冲向全曲最高音 A5（E 弦三指）时，用最充沛的贴码弓速与饱满揉弦释放情感，随后在最后两小节温柔渐弱归于宁静。",
      "注意 F 大调中 A 弦低一指降 B4 与 E 弦低一指 F5 的柔和音准，换弓手腕如水波般无痕衔接。"
    ],
    "practiceTipsEn": [
      "Shape every three-eighth pickup group with a gentle crescendo that blossoms warmly onto the dotted-quarter downbeat.",
      "Save your richest bow speed and widest vibrato for the measure-13 climax on high A5 before tapering tenderly to the close.",
      "Keep bow changes cushioned at the wrist and fingers so the long legato line never breaks across string crossings."
    ]
  },
  {
    "id": "vbg-mo-li-hua",
    "slug": "mo-li-hua-jasmine-violin",
    "instrument": "violin",
    "titleZh": "茉莉花（江苏扬州民歌）",
    "titleEn": "Mo Li Hua (Jasmine Flower)",
    "composer": "中国江南传统民歌（埃森民歌库扬州原谱） Traditional Chinese (Jiangsu)",
    "category": "beginner",
    "difficulty": 2,
    "difficultyLabel": "2 级",
    "bpm": 84,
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
    "description": "取自学术权威《埃森民歌数据库》收录的江苏扬州原生态民歌谱，D 大调婉转五声羽/徵旋法在小提琴上绽放江南丝竹清香。",
    "techniqueFocus": [
      "中国江南五声音阶（D–E–F♯–A–B）柔美级进与跳进三度的圆润连弓",
      "十六分音符婉转装饰花音（江南丝竹加花韵味）的灵巧手指抬落",
      "G 弦低音 A3/B3 至 E 弦 F♯5 的清丽音色过渡"
    ],
    "accentColor": "#f472b6",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.0075,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.0187,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0299,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0522,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0709,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.0784,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0896,
        "d": 0.0299,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1269,
        "d": 0.0149,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1567,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1679,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1791,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1978,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.209,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.2388,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.2537,
        "d": 0.0112,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.2761,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.2836,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3022,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.3172,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3284,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.3507,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.3694,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.3806,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.3918,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.4216,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.4328,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.444,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.4515,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.4776,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4925,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5037,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.541,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.5597,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5784,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.5896,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6119,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.6231,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.6343,
        "d": 0.0224,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.6604,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.6828,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.6978,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7164,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7313,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.7388,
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
        "s": 0.7761,
        "d": 0.0112,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.7948,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.806,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.8358,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.8433,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.8657,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8806,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8993,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.9142,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9216,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.9328,
        "d": 0.0149,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.9664,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.9776,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9888,
        "d": 0.008,
        "m": 71,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vbg-mo-li-hua.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "cuthbertLab/music21",
    "popularityScore": 96,
    "names": {
      "officialZh": "茉莉花",
      "officialEn": "Mo Li Hua (Jasmine Flower)",
      "original": "鲜花调 / 好一朵美丽的茉莉花",
      "originalLang": "Chinese"
    },
    "year": "18th Century (Qianlong Era)",
    "eraOrStyle": "江南五声小调国风经典 · Chinese Pentatonic Folk Classic",
    "detailedIntro": "起源于清乾隆年间江南《鲜花调》的江苏民歌《茉莉花》（1804 年即由英国使团秘书巴罗刊印传入欧洲，后被普契尼写入歌剧《图兰朵》），是享誉世界的中国音乐名片。本谱直接采自国际学术《埃森民歌数据库》（Essen Folksong Collection, C0328）收录的江苏扬州完整三段体传谱（D 大调，35 小节）：小提琴以细腻温婉的十六分音符涟漪与空弦泛音共鸣，将江南水乡含蓄清雅的丝竹神韵刻画得丝丝入扣。",
    "detailedIntroEn": "Evolving from the eighteenth-century Jiangnan tune Xianhua Diao—printed in London as early as 1804 and famously woven into Puccini’s Turandot—Mo Li Hua (Jasmine Flower) is China’s most iconic folk melody worldwide. Drawn directly from the scholarly Essen Folksong Collection’s Yangzhou, Jiangsu transcription (C0328) in radiant D major, its 35 measures shimmer with graceful pentatonic turns across all four violin strings.",
    "practiceTips": [
      "江南民歌讲究“腔圆韵柔”：十六分音符迂回级进花音要用柔和连弓一气呵成带出，指尖轻捷圆润，避免生硬切分重音。",
      "D 大调五声音阶完全避开了半音尖锐冲突（无 G 与 C♯），充分利用空弦 D4、A4 的自然共鸣核对一指 E/B 与二指 F♯ 的纯正音准。",
      "句尾长音 A4 与 D4 可在起音稳定半拍后再渐入轻柔揉弦，摹写江南竹笛与二胡“先直后吟”的东方韵味。"
    ],
    "practiceTipsEn": [
      "Connect the delicate sixteenth-note ornamental turns under smooth, supple slurs to capture the fluid grace of Jiangnan silk-and-bamboo style.",
      "Let the pure D-major pentatonic pitches (D–E–F♯–A–B) ring freely against your open D4 and A4 strings.",
      "Allow long phrase-ending notes to speak purely before easing into a gentle vibrato, echoing traditional Chinese string inflection."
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
    "description": "Mutopia 日本传统音乐档案原谱，独特的“都节音阶”半音色彩（E–F–A–B–C）与筝曲风双音在小提琴上勾勒落樱缤纷意境。",
    "techniqueFocus": [
      "日本都节音阶“半音 + 大三度”（A–B–C 与 E–F–A）紧贴低二指/低一指的特异音程准度",
      "模仿日本古筝（Koto）余韵的轻柔起音与三处空灵双音共鸣",
      "宁静徐缓步调中的弓压渐变与清透泛音质感"
    ],
    "accentColor": "#fb7185",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.0082,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.0082,
        "d": 0.0164,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.0082,
        "d": 0.0164,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0246,
        "d": 0.0164,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.041,
        "d": 0.0246,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.0656,
        "d": 0.0082,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0738,
        "d": 0.0164,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0902,
        "d": 0.0328,
        "m": 71,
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
        "d": 0.0082,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1557,
        "d": 0.0164,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.1721,
        "d": 0.0164,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1885,
        "d": 0.0164,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.2049,
        "d": 0.0328,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.2377,
        "d": 0.0164,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.2705,
        "d": 0.0164,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.2869,
        "d": 0.0082,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2951,
        "d": 0.0082,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3033,
        "d": 0.0164,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.3197,
        "d": 0.0164,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.3525,
        "d": 0.0082,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3607,
        "d": 0.0082,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3689,
        "d": 0.0164,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3852,
        "d": 0.0082,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.3934,
        "d": 0.0082,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.418,
        "d": 0.0082,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4262,
        "d": 0.0082,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4344,
        "d": 0.0164,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.4672,
        "d": 0.0164,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4836,
        "d": 0.0164,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5123,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5164,
        "d": 0.0164,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.5328,
        "d": 0.0328,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.5656,
        "d": 0.0164,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.582,
        "d": 0.0164,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.6148,
        "d": 0.0164,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.6311,
        "d": 0.0164,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.6475,
        "d": 0.0082,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.6557,
        "d": 0.0082,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.6639,
        "d": 0.0164,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.6967,
        "d": 0.0082,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7049,
        "d": 0.0082,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7131,
        "d": 0.0082,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.7213,
        "d": 0.0082,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7295,
        "d": 0.0164,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7623,
        "d": 0.0164,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7787,
        "d": 0.0082,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7869,
        "d": 0.0082,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.7951,
        "d": 0.0164,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8115,
        "d": 0.0164,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8443,
        "d": 0.0164,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.8607,
        "d": 0.0082,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8689,
        "d": 0.0164,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8852,
        "d": 0.0082,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8934,
        "d": 0.0164,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.918,
        "d": 0.0082,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.9262,
        "d": 0.0164,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9426,
        "d": 0.0164,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.959,
        "d": 0.0164,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9754,
        "d": 0.0164,
        "m": 69,
        "h": 1
      }
    ],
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
    "detailedIntro": "《樱花》（さくらさくら）原为江户时代幕末儿童学习日本十三弦筝的启蒙曲调，1888 年正式收入东京音乐学校《筝曲集》。本谱采用 Mutopia Project 日本古曲专题公版档案（143 音，含 3 处双音）：旋律构建于极富东方幽玄美感的“都节音阶”（A–B–C–E–F）之上，小二度半音的微苦叹息与大三度空旷跳进交替出现，令小提琴流淌出春霞漫山、花瓣轻舞的静谧诗境。",
    "detailedIntroEn": "Originating in late-Edo Japan as a teaching melody for the thirteen-string koto and published by the Tokyo Academy of Music in 1888, Sakura Sakura evokes spring cherry blossoms in mist. Sourced from the Mutopia Project Japanese folk archive (143 notes with three delicate double stops), its haunting Miyako-bushi pentatonic scale (A–B–C–E–F) pairs poignant semitones with wide major-third leaps.",
    "practiceTips": [
      "都节音阶的精髓在于极窄半音与宽大三度的对比：A 弦一指 B4 与低二指 C5 必须紧密相贴，E 弦空弦 E5 与低一指 F5 同样紧靠弦枕！",
      "从 A 弦低二指 C5 直接跨向 E 弦低一指 F5，或从 F5 回落至空弦 A4 时，保持手腕松弛稳定，切忌滑出多余杂音。",
      "轻触琴弦拉出清冷通透如古筝余音般的质感，三处双音点缀轻轻擦响即可，无需浓重压弓。"
    ],
    "practiceTipsEn": [
      "Intone the signature Miyako-bushi semitones with razor-clean placement: low-2 C5 snug against B4 on A, and low-1 F5 right at the nut on E.",
      "Cross cleanly across the wide major-third skips (C5–E5 and F5–A4) without sliding.",
      "Use a translucent, unforced bow stroke so the melody and its three koto-inspired double stops shimmer delicately."
    ]
  },
  {
    "id": "vbg-song-bie",
    "slug": "song-bie-farewell-violin",
    "instrument": "violin",
    "titleZh": "送别（长亭外，古道边）",
    "titleEn": "Farewell (Dreaming of Home and Mother)",
    "composer": "约翰·奥德威（李叔同填词名曲） John P. Ordway",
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
    "description": "“长亭外，古道边，芳草碧连天”——D 大调第一把位纯正宽广的四拍子抒情曲，在 D 弦与 A 弦间流淌百年学堂乐歌的隽永深情。",
    "techniqueFocus": [
      "D 大调第一把位跨 D、A 两弦温润饱满的四拍长音控制",
      "四分音符、八分音符与全音符收束句的呼吸层次",
      "副歌高音 D5（A 弦三指）与空弦 D4 的八度共鸣校音"
    ],
    "accentColor": "#60a5fa",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.0164,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0164,
        "d": 0.0082,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.0246,
        "d": 0.0082,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0328,
        "d": 0.0328,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0656,
        "d": 0.0164,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.082,
        "d": 0.0164,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0984,
        "d": 0.0328,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1311,
        "d": 0.0164,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1475,
        "d": 0.0082,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.1557,
        "d": 0.0082,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.1639,
        "d": 0.0164,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.1803,
        "d": 0.0082,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.1885,
        "d": 0.0082,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.1967,
        "d": 0.0656,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.2623,
        "d": 0.0164,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2787,
        "d": 0.0082,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.2869,
        "d": 0.0082,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2951,
        "d": 0.0246,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3197,
        "d": 0.0082,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.3279,
        "d": 0.0164,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3443,
        "d": 0.0164,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3607,
        "d": 0.0328,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3934,
        "d": 0.0164,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4098,
        "d": 0.0082,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.418,
        "d": 0.0082,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.4262,
        "d": 0.0246,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.4508,
        "d": 0.0082,
        "m": 61,
        "h": 1
      },
      {
        "s": 0.459,
        "d": 0.0656,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.5246,
        "d": 0.0164,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.541,
        "d": 0.0164,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5574,
        "d": 0.0328,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5902,
        "d": 0.0164,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.6066,
        "d": 0.0082,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6148,
        "d": 0.0082,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.623,
        "d": 0.0328,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6557,
        "d": 0.0082,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6639,
        "d": 0.0082,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.6721,
        "d": 0.0082,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6803,
        "d": 0.0082,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6885,
        "d": 0.0082,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6967,
        "d": 0.0082,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7049,
        "d": 0.0082,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.7131,
        "d": 0.0082,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.7213,
        "d": 0.0656,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.7869,
        "d": 0.0164,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8033,
        "d": 0.0082,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.8115,
        "d": 0.0082,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8197,
        "d": 0.0246,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8443,
        "d": 0.0082,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.8525,
        "d": 0.0164,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8689,
        "d": 0.0164,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8852,
        "d": 0.0328,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.918,
        "d": 0.0164,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9344,
        "d": 0.0082,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.9426,
        "d": 0.0082,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.9508,
        "d": 0.0246,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.9754,
        "d": 0.0082,
        "m": 61,
        "h": 1
      },
      {
        "s": 0.9836,
        "d": 0.0164,
        "m": 62,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vbg-song-bie.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "DIYgod/fiddlehead-library",
    "popularityScore": 93,
    "names": {
      "officialZh": "送别",
      "officialEn": "Farewell (Dreaming of Home and Mother)",
      "original": "Dreaming of Home and Mother / 送别",
      "originalLang": "English / Chinese"
    },
    "year": "1851 / 1915",
    "eraOrStyle": "学堂乐歌经典抒情慢板 · Lyrical Farewell Song",
    "detailedIntro": "美国医师兼作曲家约翰·奥德威于 1851 年谱写《梦见家和母亲》，1915 年经弘一法师李叔同填配“长亭外，古道边”中文绝唱《送别》，从此成为华语世界最深入人心的离别诗篇。本谱采用 CC0 开源小提琴启蒙谱库的 D 大调十六小节版本：音域恰处小提琴最温暖感人的 C♯4 至 D5 区间，结构方整、气息悠长，让零基础初学者也能拉出动人心弦的歌唱线条。",
    "detailedIntroEn": "Composed in 1851 by John Pond Ordway as Dreaming of Home and Mother and immortalized in China by Li Shutong’s 1915 poetic lyrics Song Bie (“Outside the long pavilion, beside the ancient road”), this cherished melody sits right in the violin’s warmest D- and A-string register. Spanning sixteen serene D-major measures, it teaches beginners long-breathed bow control and resonant third-finger D5 intonation.",
    "practiceTips": [
      "每四小节句末的全音符（四整拍）需要从弓根至弓尖极平稳地匀速延展，保持最后两拍声音依然温润不发颤。",
      "主歌第一小节与第九小节副歌均攀上 A 弦三指 D5：按弦瞬间倾听低八度空弦 D4 是否随之自然泛振，以此确立零偏差音准。",
      "第七、十五小节下潜至 G 弦高三指 C♯4 导音解决回 D4 空弦时，注意三指尽力向四指方向舒展按准升 C4。"
    ],
    "practiceTipsEn": [
      "Pace your bow speed steadily across the four-beat whole notes at measures 4, 8, 12, and 16 so the tone glows evenly to the tip.",
      "Listen for your open D4 string vibrating sympathetically whenever third-finger D5 lands on the A string.",
      "Stretch third finger cleanly to high C♯4 on the G string at the cadences in measures 7 and 15 so it resolves warmly up to open D4."
    ]
  },
  {
    "id": "vbg-sally-gardens",
    "slug": "down-by-the-salley-gardens-violin",
    "instrument": "violin",
    "titleZh": "莎莉花园",
    "titleEn": "Down by the Salley Gardens (The Maids of Mourne Shore)",
    "composer": "爱尔兰传统歌谣（叶芝诗歌原曲） Traditional Irish",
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
    "description": "爱尔兰诗人叶芝 1889 年名诗配唱的传统曲调《莫恩海岸少女》，诺丁汉民谣库 G 大调原谱充满清澈悠远的凯尔特田园诗意。",
    "techniqueFocus": [
      "凯尔特五声倾向旋律中圆润优雅的八分音符连弓经过音",
      "首段中音区（D4–E5）低吟与高潮段跃上高音 G5–B5 的音色绽放",
      "二拍/四拍叙事步调中自然流畅的换弦弧线"
    ],
    "accentColor": "#34d399",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.0075,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.0299,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.0448,
        "d": 0.0149,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0672,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0821,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.097,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1119,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1269,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1493,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1642,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1791,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.194,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.209,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2239,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.2388,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.2537,
        "d": 0.0149,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.2761,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.2985,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.3134,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3284,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3433,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3582,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3731,
        "d": 0.0149,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3955,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4104,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.4254,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4403,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.4552,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.4776,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.4925,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5075,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5224,
        "d": 0.0149,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.5448,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.5597,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.5746,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.597,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6119,
        "d": 0.0149,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.6343,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.6493,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.6642,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6791,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.694,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.7164,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7313,
        "d": 0.0149,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.7537,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.7687,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.7836,
        "d": 0.008,
        "m": 79,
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
        "m": 78,
        "h": 1
      },
      {
        "s": 0.8358,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8507,
        "d": 0.0149,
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
        "m": 79,
        "h": 1
      },
      {
        "s": 0.903,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9254,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9403,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9552,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.9701,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9851,
        "d": 0.008,
        "m": 72,
        "h": 1
      }
    ],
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
    "detailedIntro": "1889 年爱尔兰大诗人叶芝根据斯莱戈郡乡间老妇吟唱的残句写下名诗《柳园下》（Down by the Salley Gardens），后与古老的爱尔兰曲调《莫恩海岸的少女》结合而传遍世界。本谱取自英国诺丁汉民谣数据库（Nottingham Dataset）收录的 G 大调传统器乐谱（127 音）：旋律在质朴的级进与温婉的六度拱形跳进中层层舒展，高潮处飞上 E 弦高音 B5 如清风拂过柳岸。",
    "detailedIntroEn": "Paired with W. B. Yeats’s famous 1889 poem Down by the Salley Gardens, the traditional Irish air The Maids of Mourne Shore is a jewel of Celtic lyricism. Drawn from the Nottingham Folk Music Database in bright G major (127 notes), its gently rolling eighth-note ornaments climb from the warm D string up to radiant high G5 and B5 peaks on the E string.",
    "practiceTips": [
      "曲中密集的八分音符级进装饰是凯尔特器乐化歌谣的特色，建议按两拍一弓连贯流淌，手指起落轻柔如歌。",
      "注意 G 大调在 A 弦（低二指 C♮5）与 E 弦（低二指 G5）的手型一致，高潮句四指伸向 B5 时手掌不要紧张后缩。",
      "利用首尾乐句相似的重复结构，在再现句做轻柔的回声处理（mp），营造悠远怀想的意境。"
    ],
    "practiceTipsEn": [
      "Group the flowing Celtic eighth-note ornaments smoothly in two-beat slurs so the ballad breathes like a voice rather than a fast reel.",
      "Keep low second fingers aligned on C5 (A string) and G5 (E string), extending fourth finger freely to high B5 at the climax.",
      "Shade repeated phrases with gentle dynamic contrast to evoke the nostalgic pastoral mood of Yeats’s lyric."
    ]
  },
  {
    "id": "vbg-irish-washerwoman",
    "slug": "irish-washerwoman-fiddle-jig",
    "instrument": "violin",
    "titleZh": "爱尔兰洗衣妇（吉格舞曲）",
    "titleEn": "The Irish Washerwoman (Jig)",
    "composer": "爱尔兰传统提琴舞曲（1883《莱恩提琴大全》） Traditional Irish Fiddle",
    "category": "beginner",
    "difficulty": 3,
    "difficultyLabel": "3 级",
    "bpm": 116,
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
    "description": "选自 1883 年波士顿《莱恩猛犸提琴曲集》的最著名爱尔兰 6/8 拍双吉格舞曲！欢腾的三连八分音符跨弦分解和弦活力四射。",
    "techniqueFocus": [
      "6/8 拍爱尔兰吉格舞曲“强—弱—弱、次强—弱—弱”的两大拍弹跳律动",
      "D、A、E 三弦间快速三和弦分解过弦（B4-G4-G4 / D4-G4-G4 与高音 B5-G5-G5）",
      "上下弓在每组三音单弓切换时的自然反方向重音平衡"
    ],
    "accentColor": "#22c55e",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0052,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.0208,
        "d": 0.0104,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0313,
        "d": 0.0104,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0521,
        "d": 0.0104,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0729,
        "d": 0.0104,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0833,
        "d": 0.0104,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.1042,
        "d": 0.0104,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1146,
        "d": 0.0104,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.1354,
        "d": 0.0104,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.1563,
        "d": 0.0104,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1667,
        "d": 0.0104,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.1875,
        "d": 0.0104,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1979,
        "d": 0.0104,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.2188,
        "d": 0.0104,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.2396,
        "d": 0.0104,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.25,
        "d": 0.0104,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.2708,
        "d": 0.0104,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.2813,
        "d": 0.0104,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.3021,
        "d": 0.0104,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.3229,
        "d": 0.0104,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3333,
        "d": 0.0104,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.3542,
        "d": 0.0104,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3646,
        "d": 0.0104,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.3854,
        "d": 0.0104,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.4063,
        "d": 0.0104,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.4167,
        "d": 0.0104,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4375,
        "d": 0.0104,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.4479,
        "d": 0.0104,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.4688,
        "d": 0.0104,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.5,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.5052,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.5208,
        "d": 0.0104,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.5313,
        "d": 0.0104,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.5521,
        "d": 0.0104,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.5729,
        "d": 0.0104,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.5833,
        "d": 0.0104,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.6042,
        "d": 0.0104,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.6146,
        "d": 0.0104,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.6354,
        "d": 0.0104,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.6563,
        "d": 0.0104,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6667,
        "d": 0.0104,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6875,
        "d": 0.0104,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6979,
        "d": 0.0104,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.7188,
        "d": 0.0104,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.7396,
        "d": 0.0104,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.75,
        "d": 0.0104,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.7708,
        "d": 0.0104,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.7813,
        "d": 0.0104,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8021,
        "d": 0.0104,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8229,
        "d": 0.0104,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8333,
        "d": 0.0104,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8542,
        "d": 0.0104,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8646,
        "d": 0.0104,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8854,
        "d": 0.0104,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9063,
        "d": 0.0104,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9167,
        "d": 0.0104,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9375,
        "d": 0.0104,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.9479,
        "d": 0.0104,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9688,
        "d": 0.0104,
        "m": 67,
        "h": 1
      }
    ],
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
    "detailedIntro": "最早见于 1792 年伦敦曲谱记载的《爱尔兰洗衣妇》，是全世界辨识度最高的凯尔特 6/8 拍吉格舞曲（Double Jig）。本谱直接采自 music21 学术语料库收录的 1883 年《莱恩猛犸提琴曲集》（Ryan’s Mammoth Collection of Fiddle Tunes）原版提琴谱：A 段在中音区围绕 G 大调主和弦与属七和弦欢快跳跃，B 段一跃冲上 E 弦高音 B5 与 A5 飞旋而下，将传统乡村舞会的热烈气氛点燃到极致！",
    "detailedIntroEn": "Printed as early as 1792 and preserved here from William Bradbury Ryan’s landmark 1883 Mammoth Collection of Fiddle Tunes (music21 corpus), The Irish Washerwoman is the world’s quintessential 6/8 Irish double jig. Its infectious broken-chord triplets bounce across the G, D, and A strings in the A-part before soaring up to high B5 on the E string in the exuberant B-part.",
    "practiceTips": [
      "6/8 拍每小节六个八分音符若全用分弓拉奏，第一拍重音在下弓、第四拍重音则落入上弓——也可在第一拍使用“两连一分”弓法使上下弓循环顺手。",
      "A 段频繁在 G4（D 弦三指）与空弦 D4、A4 之间弹跳：左手三指按住 G4 后尽量保留在弦上做支点，省去反复抬按的损耗！",
      "B 段冲上 E 弦四指 B5（或轻巧伸展）与二指 G5 时，把运弓缩小到中弓灵巧手腕动作，保持欢快不紧绷。"
    ],
    "practiceTipsEn": [
      "Feel the 6/8 jig in two buoyant compound beats per bar; try “slur-two, separate-one” bowing to keep down-bows aligned with pulse accents.",
      "Keep third-finger G4 lightly planted on the D string as an anchor during the A-part’s bounding broken-chord figures.",
      "Use compact wrist-driven strokes in the middle bow when the B-part leaps up to G5 and B5 on the E string."
    ]
  },
  {
    "id": "vbg-swallowtail-jig",
    "slug": "swallowtail-jig-fiddle",
    "instrument": "violin",
    "titleZh": "燕尾吉格舞曲",
    "titleEn": "Swallowtail Jig",
    "composer": "爱尔兰传统提琴舞曲（1883《莱恩提琴大全》） Traditional Irish Fiddle",
    "category": "beginner",
    "difficulty": 3,
    "difficultyLabel": "3 级",
    "bpm": 114,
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
    "description": "最受小提琴手钟爱的 e 小调凯尔特吉格名曲，如燕子掠水般在 D 弦与 A 弦一指五度（E4–B4）间轻盈穿梭，潇洒灵动。",
    "techniqueFocus": [
      "D 弦一指 E4 与 A 弦一指 B4 纯五度并按/滚动换指技巧",
      "e 小调与多利亚/和声变化音（升 C5 与升 D5）的敏锐切换",
      "6/8 拍轻灵燕尾般的腕部跨弦弹性"
    ],
    "accentColor": "#818cf8",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.0052,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.0104,
        "d": 0.0104,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0313,
        "d": 0.0104,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.0417,
        "d": 0.0104,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0625,
        "d": 0.0104,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.0729,
        "d": 0.0104,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0938,
        "d": 0.0104,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.1042,
        "d": 0.0104,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.125,
        "d": 0.0104,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.1354,
        "d": 0.0104,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.1458,
        "d": 0.0104,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.1667,
        "d": 0.0104,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1771,
        "d": 0.0104,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.1979,
        "d": 0.0104,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2083,
        "d": 0.0104,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.2292,
        "d": 0.0104,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2396,
        "d": 0.0104,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.2604,
        "d": 0.0104,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.2708,
        "d": 0.0104,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.2917,
        "d": 0.0104,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3021,
        "d": 0.0104,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.3125,
        "d": 0.0104,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.3333,
        "d": 0.0104,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.3438,
        "d": 0.0104,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.375,
        "d": 0.0104,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.3854,
        "d": 0.0104,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4063,
        "d": 0.0104,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4167,
        "d": 0.0104,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4375,
        "d": 0.0104,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.4479,
        "d": 0.0104,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.4583,
        "d": 0.0104,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.4792,
        "d": 0.0208,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.5,
        "d": 0.0104,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5208,
        "d": 0.0104,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.5313,
        "d": 0.0104,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.5625,
        "d": 0.0104,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.5729,
        "d": 0.0208,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6042,
        "d": 0.0104,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6146,
        "d": 0.0104,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6354,
        "d": 0.0104,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6458,
        "d": 0.0104,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.6563,
        "d": 0.0104,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.6875,
        "d": 0.0104,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6979,
        "d": 0.0104,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7188,
        "d": 0.0104,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7292,
        "d": 0.0313,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7708,
        "d": 0.0104,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.7813,
        "d": 0.0104,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.8125,
        "d": 0.0104,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.8229,
        "d": 0.0208,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8438,
        "d": 0.0104,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.8646,
        "d": 0.0104,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.875,
        "d": 0.0104,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8958,
        "d": 0.0104,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.9063,
        "d": 0.0104,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9271,
        "d": 0.0104,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.9375,
        "d": 0.0104,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.9583,
        "d": 0.0104,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.9688,
        "d": 0.0104,
        "m": 64,
        "h": 1
      }
    ],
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
    "detailedIntro": "《燕尾吉格》（Swallowtail Jig）是凯尔特提琴曲库中学习小调吉格律动的必拉经典。本谱取自 1883 年《莱恩猛犸提琴曲集》（music21 语料库）：A 段以燕子剪水般的姿态在 e 小调主三和弦（E4-G4-B4）与 D 大调三和弦（D4-F♯4-A4）之间轻快摆荡；B 段则扶摇直上 E 弦，借升 D5 导音紧扣高音 E5–F♯5 盘旋回翔，完美贴合小提琴第一把位的自然人体工学。",
    "detailedIntroEn": "A perennial favorite among fiddler-violinists, The Swallowtail Jig from the 1883 Ryan’s Mammoth Collection sits effortlessly under the left hand in resonant E minor. Its A-part darts like a swallow between E-minor and D-major triads across the D and A strings, before the B-part climbs onto the E string with crisp D♯5 leading-tone inflections.",
    "practiceTips": [
      "第一小节 `G4-E4-E4 B4-E4-E4` 中，食指可轻巧横搭在 D 弦 E4 与 A 弦 B4 的纯五度位置上，免去食指频繁跳弦造成的缝隙噪音。",
      "仔细区分原谱中的两个精细变音：第四、六小节出现的升 C5（A 弦高二指，多利亚色彩），以及 B 段第九小节出现的升 D5（A 弦高三指紧贴 E5，和声小调导音）！",
      "用轻巧富有弹性的中弓擦弦，突出每小节第 1、4 拍的舞蹈律动点。"
    ],
    "practiceTipsEn": [
      "Bridge your first finger smoothly across E4 (D string) and B4 (A string) in measure 1 so the fifth crossings speak cleanly without gaps.",
      "Distinguish the two colorful accidentals carefully: high-2 C♯5 in the A-part cadences versus high-3 D♯5 leading into E5 in the B-part.",
      "Keep the 6/8 pulse buoyant and feathery in the middle bow so the jig glides rather than plods."
    ]
  },
  {
    "id": "vbg-kesh-jig",
    "slug": "the-kesh-jig-fiddle",
    "instrument": "violin",
    "titleZh": "凯什吉格舞曲",
    "titleEn": "The Kesh Jig (Kerrigan's Jig)",
    "composer": "爱尔兰斯莱戈郡传统提琴曲 Traditional Irish Fiddle",
    "category": "beginner",
    "difficulty": 2,
    "difficultyLabel": "2 级",
    "bpm": 112,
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
    "description": "爱尔兰传统音乐聚会（Session）出镜率第一的入门吉格舞曲！阳光开阔的 G 大调六声音阶旋律朗朗上口、过耳不忘。",
    "techniqueFocus": [
      "G 大调六声音阶（无 C 音主段，仅 B 段点缀 C5/E5）在 D、A、E 三弦间的顺畅贯通",
      "6/8 拍长音（附点四分音符）接三连八分音符的潇洒弓速舒展",
      "高潮收尾句冲上高音 G5–A5–B5 的明亮 E 弦发音"
    ],
    "accentColor": "#10b981",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.0104,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.0104,
        "d": 0.0313,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0417,
        "d": 0.0104,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0625,
        "d": 0.0104,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0729,
        "d": 0.0104,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0938,
        "d": 0.0104,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1042,
        "d": 0.0104,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.125,
        "d": 0.0104,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1354,
        "d": 0.0104,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1458,
        "d": 0.0104,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1667,
        "d": 0.0104,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.1771,
        "d": 0.0104,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1979,
        "d": 0.0104,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2083,
        "d": 0.0104,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2292,
        "d": 0.0104,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2396,
        "d": 0.0104,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.25,
        "d": 0.0104,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2917,
        "d": 0.0104,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.3021,
        "d": 0.0104,
        "m": 69,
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
        "d": 0.0104,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3542,
        "d": 0.0104,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3646,
        "d": 0.0104,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.375,
        "d": 0.0104,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3958,
        "d": 0.0104,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4063,
        "d": 0.0104,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4271,
        "d": 0.0104,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4375,
        "d": 0.0104,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.4583,
        "d": 0.0104,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.4688,
        "d": 0.0104,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.5,
        "d": 0.0104,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5104,
        "d": 0.0313,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5417,
        "d": 0.0104,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5625,
        "d": 0.0104,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5729,
        "d": 0.0104,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5938,
        "d": 0.0104,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6042,
        "d": 0.0104,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.625,
        "d": 0.0104,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.6354,
        "d": 0.0313,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6667,
        "d": 0.0104,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6875,
        "d": 0.0104,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.6979,
        "d": 0.0104,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7188,
        "d": 0.0104,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7292,
        "d": 0.0104,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.75,
        "d": 0.0104,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7604,
        "d": 0.0104,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7708,
        "d": 0.0104,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7917,
        "d": 0.0104,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8021,
        "d": 0.0104,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8229,
        "d": 0.0104,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8333,
        "d": 0.0104,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8542,
        "d": 0.0104,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8646,
        "d": 0.0104,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.875,
        "d": 0.0104,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8958,
        "d": 0.0104,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.9063,
        "d": 0.0104,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.9271,
        "d": 0.0104,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.9375,
        "d": 0.0104,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.9583,
        "d": 0.0104,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.9688,
        "d": 0.0104,
        "m": 78,
        "h": 1
      }
    ],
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
    "detailedIntro": "得名于北爱尔兰弗马纳郡凯什村（或斯莱戈郡凯什科兰洞穴山）的《凯什吉格》（The Kesh Jig，曾作为电影《泰坦尼克号》三等舱爱尔兰舞会配乐原型之一享誉全球），是全球爱尔兰传统提琴聚会必演的第一首入门标准曲。全曲 G 大调十六小节：A 段以饱满的附点四分音符起舞，在 G4 至 G5 八度间层层推进；B 段在 B4–D5–E5–G5 之间欢快翻腾，最后直冲高音 B5 痛快收束！",
    "detailedIntroEn": "Named after the caves of Keshcorran in County Sligo (and heard in spirit at every Irish ceilidh from Dublin pubs to Titanic’s third-class dance scene), The Kesh Jig is universally the first session jig learned by traditional fiddlers. Its sunny sixteen-measure G-major melody bounds upward from dotted-quarter G4 anchors to an exhilarating high-B5 finish on the E string.",
    "practiceTips": [
      "第一、五小节开头的附点四分音符 G4（在传统爱尔兰提琴中常做轻巧同音弹指装饰 Roll），初学者可用饱满有弹性的长弓拉出摇摆推进感。",
      "第三、七小节 `E5-D5-D5 G5-D5-D5` 在 E 弦与 A 弦三指 D5 之间反复换弦，保持三指稳按 A 弦 D5 不抬起，仅靠右手手腕轻巧过弦！",
      "最后一小节从高音 B5 顺畅回落至主音 G5，确保 E 弦低二指 G5 音高稳定不偏高。"
    ],
    "practiceTipsEn": [
      "Give the opening dotted-quarter G4 and B4 notes a warm, swinging lilt that propels each subsequent three-eighth group forward.",
      "Leave third-finger D5 down on the A string during measures 3 and 7 (`E5–D5–D5, G5–D5–D5`) so your wrist crosses effortlessly.",
      "Keep low-second-finger G5 accurately placed on the E string during the sparkling final turnaround."
    ]
  },
  {
    "id": "vbg-soldiers-joy",
    "slug": "soldiers-joy-fiddle-reel",
    "instrument": "violin",
    "titleZh": "士兵的喜悦（里尔舞曲）",
    "titleEn": "Soldier's Joy (Reel)",
    "composer": "苏格兰-美国传统提琴舞曲（1883《莱恩提琴大全》） Traditional Fiddle",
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
    "description": "横扫苏格兰高地与美国阿巴拉契亚两百五十年的提琴第一名曲！D 大调十六分音符分解和弦完美契合小提琴空弦指板几何。",
    "techniqueFocus": [
      "D 大调主和弦分解音型（A4-F♯4-D4-F♯4）中二指稳驻 F♯4 的高效指板统筹",
      "快速十六分音符分弓（Shuffle / Détaché）的颗粒清晰度与右手手腕灵活性",
      "B 段 A 弦与 E 弦交替攀升至高音 A5 的敏捷换弦"
    ],
    "accentColor": "#f59e0b",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.0078,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0234,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.0391,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.0547,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.0703,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.0938,
        "d": 0.0156,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1094,
        "d": 0.0156,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1328,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1484,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.1641,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.1797,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.1953,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.2188,
        "d": 0.0156,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.2344,
        "d": 0.0156,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.2578,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.2734,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.2891,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.3047,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.3203,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.3438,
        "d": 0.0156,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3594,
        "d": 0.0156,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3828,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.3984,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.4141,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4297,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.4453,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.4531,
        "d": 0.0156,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4844,
        "d": 0.0156,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5078,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5234,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5391,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5547,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.5703,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.5781,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5938,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.6094,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.625,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.6406,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6563,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6719,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6797,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.6953,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.7109,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7266,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.75,
        "d": 0.0156,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.7734,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7813,
        "d": 0.008,
        "m": 74,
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
        "m": 81,
        "h": 1
      },
      {
        "s": 0.8281,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8438,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.8594,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.875,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8828,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8984,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.9141,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9297,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.9453,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.9688,
        "d": 0.0156,
        "m": 74,
        "h": 1
      }
    ],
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
    "detailedIntro": "早在 1756 年即有文献记载、罗伯特·彭斯曾为其填词、马克·吐温更在《汤姆·索亚历险记》中提及的《士兵的喜悦》（Soldier’s Joy），是英伦三岛与北美老派提琴（Old-Time Fiddle）共通的镇山之宝。本谱源自 1883 年《莱恩猛犸提琴曲集》（music21 语料库）：D 大调十六分音符旋风般穿梭于 D、A、E 三弦，每一个音型都如同为小提琴第一把位量身锻造般顺手畅快！",
    "detailedIntroEn": "Documented since the 1750s, set to verse by Robert Burns, and celebrated across both Scottish ceilidhs and American Appalachian front porches, Soldier’s Joy is arguably the most widely played fiddle reel in history. Taken from the 1883 Ryan’s Mammoth Collection (music21 corpus), its D-major broken-triad sixteenth notes fit first-position violin geometry like a glove.",
    "practiceTips": [
      "A 段标志性的 `A4-F♯4-D4-F♯4` 往返音型中，左手二指稳稳按在 D 弦 F♯4 上不动，配合空弦 A4 与空弦 D4 即可轻松奏出流利如飞的分解和弦！",
      "原谱开篇标注了正统提琴上弓弱起（`uFG`）：两个弱起十六分音符轻轻推弓带入第一拍强拍下弓，让舞曲重音始终扎实有力。",
      "B 段在 `F♯5-E5-D5-E5` 与 `E5-D5-C♯5-D5` 间模进时，注意 E 弦与 A 弦换弦干净利落，不要把速度越拉越赶。"
    ],
    "practiceTipsEn": [
      "Keep your second finger anchored on F♯4 (D string) during the famous `A4–F♯4–D4–F♯4` opening motif while rocking smoothly across open A and open D.",
      "Honor the authentic 1883 up-bow pickup (`FG`) so beat 1 lands squarely on a resonant down-bow.",
      "Maintain steady, compact middle-bow strokes in the B-part scalar turns without rushing the underlying two-beat reel groove."
    ]
  },
  {
    "id": "vbg-arkansas-traveler",
    "slug": "arkansas-traveler-fiddle-reel",
    "instrument": "violin",
    "titleZh": "阿肯色旅人（里尔舞曲）",
    "titleEn": "Arkansas Traveler (Reel)",
    "composer": "桑福德·福克纳上校（1883《莱恩提琴大全》） Sanford C. Faulkner",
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
    "description": "承载美国拓荒时代“旅人续拉下半段琴曲赢得农夫盛情款待”传奇典故的州歌原曲！横跨全四弦（A3–A5）幽默爽朗。",
    "techniqueFocus": [
      "G 弦低音区（A3–B3–D4）与 E 弦高音区（E5–F♯5–G5–A5）的鲜明两段式对比",
      "开篇三连音上弓弱起与同音连击八分/十六分音符的乡村节奏劲道",
      "B 段高音区连续十六分音符交替折返（Bariolage 雏形）的敏捷落指"
    ],
    "accentColor": "#fb923c",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.0051,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.0154,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.0308,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.0462,
        "d": 0.0154,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.0615,
        "d": 0.0154,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.0923,
        "d": 0.0154,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.1385,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.1538,
        "d": 0.0154,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.1692,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.1846,
        "d": 0.0154,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.2077,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.2231,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.2308,
        "d": 0.0154,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.2615,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.2769,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.2923,
        "d": 0.0154,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.3231,
        "d": 0.0154,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.3385,
        "d": 0.0154,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.3846,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4154,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.4231,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4385,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.4538,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.4692,
        "d": 0.008,
        "m": 61,
        "h": 1
      },
      {
        "s": 0.4769,
        "d": 0.0154,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.5154,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.5308,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.5462,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.5615,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.5692,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.5846,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6154,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.6231,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6385,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.6538,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6692,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6769,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6923,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.7077,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7231,
        "d": 0.0154,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7385,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.7538,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.7692,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.7846,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8077,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8231,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8385,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.8538,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8615,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.8769,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8923,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9077,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9154,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9308,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.9462,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.9615,
        "d": 0.008,
        "m": 61,
        "h": 1
      }
    ],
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
    "detailedIntro": "在美国十九世纪民间传说中，迷路的福克纳上校来到阿肯色木屋前，见屋主老汉只会反复拉奏一首曲子的前半段（A 段）而不理来客；上校接过小提琴流利拉出失传的高音后半段（B 段），老汉顿时欣喜若狂、倾囊相待——这首名曲便是 1949 年被定为阿肯色州历史州歌的《阿肯色旅人》！本谱取自 1883 年《莱恩猛犸提琴曲集》：A 段在 G、D 低弦憨厚问答，B 段跃上 E 弦高音 A5 欢腾飞舞，故事感十足！",
    "detailedIntroEn": "Immortalized in 1840s frontier folklore—where Colonel Sanford Faulkner won a skeptical squatter’s hospitality by picking up his fiddle and finishing the tune’s elusive high B-part—The Arkansas Traveler is an icon of American fiddling. Preserved here from the 1883 Ryan’s Mammoth Collection, its earthy A-part on the G and D strings leaps up to sparkling E-string sixteenth-note runs in the celebrated B-part.",
    "practiceTips": [
      "A 段第一、二小节下潜至 G 弦高二指 B3 与一指 A3 时，右臂手肘自然抬高，拉出木屋门前粗犷幽默的乡村低音韵味。",
      "传说中让木屋老汉拍案叫绝的 B 段（第九小节起）直冲 E 弦三指 A5 与二指 G5（注意本谱为 D 大调自然 G5 低二指！），手指交替起落务必干脆利落。",
      "结尾句 `D5-C♯5-D5-A4 B4-D5-A4-G4 F♯4-E4-D4-C♯4 D4` 一气呵成贯通高、中、低三弦，换弦手腕顺势圆滑下落。"
    ],
    "practiceTipsEn": [
      "Bring out the warm, conversational humor of the A-part on the G and D strings with firm first- and high-second-finger placement on A3 and B3.",
      "In the famous high B-part (`A5–G5–F♯5–A5, G5–F♯5–E5–G5`), keep low-2 G♮5 snug against first-finger F♯5 on the E string.",
      "Sweep smoothly down across three strings on the closing turnaround scale (`D5` down to `C♯4–D4`) without losing rhythmic drive."
    ]
  },
  {
    "id": "vbg-masons-apron",
    "slug": "masons-apron-double-stop-reel",
    "instrument": "violin",
    "titleZh": "石匠的围裙（双音持续弦里尔舞曲）",
    "titleEn": "The Mason's Apron (Double-Stop Reel)",
    "composer": "苏格兰-爱尔兰传统炫技提琴曲 Traditional Celtic Fiddle",
    "category": "beginner",
    "difficulty": 4,
    "difficultyLabel": "4 级",
    "bpm": 112,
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
    "description": "凯尔特传统提琴压轴名曲！B 段完整刻印 16 处真实提琴双音（A 弦按音与 E 弦空弦/按音同时共鸣），地道的民谣“花活”！",
    "techniqueFocus": [
      "B 段 16 处凯尔特提琴双音持续音（`C♯5+E5`、`C♯5+F♯5`、`D5+F♯5`、`D5+G♯5`）的双弦擦奏",
      "同音三连音装饰（Birls / Trebles，`A-A-A`、`B-B-B`、`C♯-C♯-C♯`）的手腕敏捷震动",
      "A 大调明亮高亢的五度双弦共鸣与快板舞曲爆发力"
    ],
    "accentColor": "#ec4899",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.0093,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.0278,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0417,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0556,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0764,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.0972,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.1111,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1319,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1481,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1597,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.1806,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.2014,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.2153,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2361,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.2546,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2639,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2847,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.3056,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3194,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.3403,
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
        "s": 0.3819,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.3958,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.4167,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.4444,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4537,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.4722,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.5,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5139,
        "d": 0.0139,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.5347,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.5486,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.5556,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5741,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.5833,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5972,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.6111,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.625,
        "d": 0.0139,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6389,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6528,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.6667,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6852,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6944,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7083,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.7292,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.75,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.7639,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.7778,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.7847,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.8009,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.8125,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.8194,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.8333,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8542,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.8681,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8889,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.9097,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9236,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9514,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9722,
        "d": 0.008,
        "m": 73,
        "h": 1
      }
    ],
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
    "detailedIntro": "诞生于十八世纪末苏格兰并风靡爱尔兰与北美新英格兰舞会的《石匠的围裙》（The Mason’s Apron），是传统提琴手展示左手双音与右手快弓“花活”的招牌炫技里尔舞曲。本谱完整保留了原汁原味的凯尔特提琴双音编配（含 16 处双音）：A 段以清脆的同音三连音震弓开道；B 段则在按住 A 弦 C♯5 与 D5 的同时，叠加 E 弦空弦 E5、一指 F♯5 与二指 G♯5 奏出轰鸣如风笛般的双音织体，酣畅淋漓！",
    "detailedIntroEn": "Dating back to late-eighteenth-century Scotland and beloved across Irish sessions and New England contra dances, The Mason’s Apron is a classic showpiece reel for traditional fiddle technique. This authentic A-major fiddle score features crisp bowed-triplet trebles in the A-part before unleashing sixteen genuine double-stop drone chords (`C♯5+E5`, `C♯5+F♯5`, `D5+F♯5`, `D5+G♯5`) across the A and E strings in the thrilling B-part.",
    "practiceTips": [
      "B 段演奏 `[C♯5+E5]` 与 `[C♯5+F♯5]` 双音时，左手二指像铆钉一样垂直立稳在 A 弦 C♯5 上绝不松动，一方面让空弦 E5 自由鸣响，另一方面一指轻巧按放 E 弦 F♯5！",
      "随后进入 `[D5+F♯5]` 与 `[D5+G♯5]` 双音小节时，换成 A 弦三指 D5 与 E 弦一指 F♯5 稳固搭档，二指顺势落向 E 弦高二指 G♯5。",
      "A 段与 B 段中的同音三连音（如 `(3AAA`、`(3ccc`）只需用极小幅度的手腕快擦完成，切忌拉大弓导致节奏滞后。"
    ],
    "practiceTipsEn": [
      "In the B-part double stops, keep second-finger C♯5 arched vertically on the A string so open E5 rings freely and first finger can drop onto F♯5 cleanly.",
      "Hold third-finger D5 and first-finger F♯5 steady as a double-stop frame in the D-chord bar while adding high-second-finger G♯5 on top.",
      "Execute the bowed triplet trebles (`AAA`, `BBB`, `C♯C♯C♯`) with tiny, flicked wrist strokes near the balance point."
    ]
  },
  {
    "id": "vbg-drowsy-maggie",
    "slug": "drowsy-maggie-fiddle-reel",
    "instrument": "violin",
    "titleZh": "困倦的玛吉（爱尔兰里尔舞曲）",
    "titleEn": "Drowsy Maggie (Irish Reel)",
    "composer": "爱尔兰传统提琴名曲（1903《奥尼尔爱尔兰音乐集》） Traditional Irish Fiddle",
    "category": "beginner",
    "difficulty": 3,
    "difficultyLabel": "3 级",
    "bpm": 110,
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
    "description": "选自 1903 年《奥尼尔爱尔兰音乐集》第 1425 首！与名字截然相反，这首 E 多利亚调式里尔舞曲疾风骤雨、充满狂野不羁的生命力！",
    "techniqueFocus": [
      "E 多利亚调式（两升号 F♯ 与 C♯，主音为 E）强健有力的低音 E4 重音支点",
      "D 弦一指 E4 与 A 弦一指 B4 / 三指 D5 之间的快速往返过弦",
      "B 段高音区 D 大调与 E 多利亚色彩交替盘旋的指法敏捷度"
    ],
    "accentColor": "#14b8a6",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.0156,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.0156,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0313,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0469,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0625,
        "d": 0.0156,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.0859,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.1016,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.1172,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.1406,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1563,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1719,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1875,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.2031,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.2188,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2344,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.25,
        "d": 0.0156,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.2656,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.2813,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2969,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3125,
        "d": 0.0156,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.3359,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.3516,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.3672,
        "d": 0.008,
        "m": 66,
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
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4219,
        "d": 0.008,
        "m": 71,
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
        "m": 71,
        "h": 1
      },
      {
        "s": 0.4688,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4844,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.5,
        "d": 0.0156,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5156,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.5313,
        "d": 0.0156,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.5547,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.5703,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5859,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.6016,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6172,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6406,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6563,
        "d": 0.0156,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.6797,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.6953,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7109,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.7266,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7422,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7656,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.7734,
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
        "s": 0.8125,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8281,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.8438,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.8594,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.875,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.8906,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.9063,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.9219,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9375,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9531,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9688,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9844,
        "d": 0.008,
        "m": 66,
        "h": 1
      }
    ],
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
    "detailedIntro": "尽管曲名叫做《困倦的玛吉》（Drowsy Maggie），这首收录于弗朗西斯·奥尼尔警长 1903 年巨著《爱尔兰音乐集》（O’Neill’s Music of Ireland，第 1425 首）的传奇里尔舞曲，实则是凯尔特提琴文献中最具爆发力与驱动感的燃情快曲！全曲建立在带有升 F 与升 C 的 E 多利亚（E Dorian）调式之上：A 段以铿锵低沉的 E4-B4-D5 跨弦重音震撼开场，B 段旋即冲上 E 弦高音区呼啸盘旋，令听者无不心潮澎湃。",
    "detailedIntroEn": "Despite its sleepy title, Drowsy Maggie—preserved as No. 1425 in Captain Francis O’Neill’s monumental 1903 Music of Ireland (music21 corpus)—is one of the fiercest, most driving E-Dorian reels in Celtic fiddling. Its famous opening motif hammers urgently across E4 and B4 before surging into fiery high-register arpeggiated turns on the A and E strings.",
    "practiceTips": [
      "A 段开篇标志性的 `E4 → B4-E5-D5-B4` 动机中，D 弦一指 E4 要用饱满果断的下弓咬住弦，赋予全曲粗犷苍劲的凯尔特骨力。",
      "本曲调性为 E 多利亚（等同 D 大调两升号音列，但以 E 为主音）：A 弦二指全程按高二指 C♯5，切勿按成 e 自然小调的 C♮5！",
      "快速过弦段落保持右手小臂与手腕松弛协同，让琴弓贴在弦上流畅滚动，避免离弦跳砸。"
    ],
    "practiceTipsEn": [
      "Dig warmly into first-finger E4 on the D string at the start of the signature opening riff to establish the reel’s driving pulse.",
      "Remember E Dorian shares D major’s two sharps—keep second finger high on C♯5 (A string) throughout both parts.",
      "Keep the bow hair smoothly connected to the strings through rapid D–A–E crossings rather than bouncing off the string."
    ]
  },
  {
    "id": "vbg-turkey-in-the-straw",
    "slug": "turkey-in-the-straw-fiddle",
    "instrument": "violin",
    "titleZh": "草堆里的火鸡",
    "titleEn": "Turkey in the Straw",
    "composer": "美国十九世纪传统乡村提琴曲 Traditional American Fiddle",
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
    "pickupBeats": 1,
    "totalBeats": 64,
    "noteCount": 91,
    "description": "美国家喻户晓的谷仓舞会提琴欢歌！G 大调幽默诙谐的下行五声音阶滑落与高音副歌对答让人忍俊不禁。",
    "techniqueFocus": [
      "G3–D4–A4–E5 四弦跨度的爽朗乡村分弓（Country Shuffle Feel）",
      "A 段下行五声音阶连接 G 弦二指 B3 的稳准落指",
      "B 段副歌（“Turkey in the straw, haw haw haw!”）明朗切分重音与弓段分配"
    ],
    "accentColor": "#eab308",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0078,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0234,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.0313,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0469,
        "d": 0.0156,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0625,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.0781,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.0859,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.1016,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.1094,
        "d": 0.0156,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.1328,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1406,
        "d": 0.0156,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1719,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1797,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1953,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2031,
        "d": 0.0156,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.2344,
        "d": 0.0156,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.25,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.2656,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.2734,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.2891,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2969,
        "d": 0.0156,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.3203,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.3281,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.3438,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.3516,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.375,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.3828,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3984,
        "d": 0.0156,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4141,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4297,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.4453,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4531,
        "d": 0.0156,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.4844,
        "d": 0.0156,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.5,
        "d": 0.0156,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5234,
        "d": 0.0156,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5391,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.5625,
        "d": 0.0156,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5781,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6016,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6094,
        "d": 0.0313,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6484,
        "d": 0.0156,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6641,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.6875,
        "d": 0.0156,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7031,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.7266,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.7344,
        "d": 0.0156,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7656,
        "d": 0.0156,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.7813,
        "d": 0.0156,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8125,
        "d": 0.0156,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8281,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8516,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8594,
        "d": 0.0156,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8828,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8906,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9141,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9219,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9375,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.9453,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9688,
        "d": 0.0156,
        "m": 69,
        "h": 1
      }
    ],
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
    "detailedIntro": "早在 1820 年代便以小提琴舞曲《山脚下的纳奇兹》（Natchez Under the Hill）流传于密西西比河流域的《草堆里的火鸡》，是十九至二十世纪美国乡村谷仓舞会、动画配乐与老派提琴比赛中最具欢乐感染力的国民曲调。本谱取自诺丁汉民谣库 G 大调器乐版：A 段带着俏皮弱起一路蹦跳下潜至 G 弦 B3，B 段副歌则在 A 弦与 E 弦上昂首高歌，妙趣横生。",
    "detailedIntroEn": "Circulating along the Mississippi River by the 1820s as the fiddle tune Natchez Under the Hill before gaining fame as Turkey in the Straw, this spirited G-major reel is pure American barn-dance joy. Drawn from the Nottingham Folk Music Database, its playful A-part tumbles down to B3 on the G string before launching into the unmistakable, declamatory B-part chorus on the upper strings.",
    "practiceTips": [
      "开篇两个八分音符弱起（`B4-A4`）用富有弹性的上弓带入第一拍 `G4`，拉出乡村舞曲特有的欢快摇摆劲。",
      "A 段下潜至 G 弦高二指 B3 与空弦 D4 往返时，注意高二指 B3 距离一指 A3 为全音，音高要明亮饱满。",
      "B 段副歌连续出现“四分音符 + 两个八分音符”欢呼动机（B4-D5-D5 / B4-G5-G5），给四分音符略微加宽弓速，模仿人声朗笑般的重音！"
    ],
    "practiceTipsEn": [
      "Swing the opening `B4–A4` pickup briskly on an up-bow into downbeat G4 to establish an infectious barn-dance bounce.",
      "Place high-second-finger B3 brightly on the G string when the A-part dips into the lower register.",
      "Give the quarter-note launches of the B-part chorus (`B4–D5–D5`, `E5–G5–G5`) hearty bow speed so the famous refrain rings out."
    ]
  },
  {
    "id": "vbg-sailors-hornpipe",
    "slug": "sailors-hornpipe-fiddle",
    "instrument": "violin",
    "titleZh": "水手号角舞曲",
    "titleEn": "The Sailor's Hornpipe (College Hornpipe)",
    "composer": "英伦航海传统提琴舞曲（1903《奥尼尔音乐集》） Traditional Maritime Fiddle",
    "category": "beginner",
    "difficulty": 3,
    "difficultyLabel": "3 级",
    "bpm": 104,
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
    "description": "从十八世纪皇家海军甲板一直拉到大力水手银幕与伦敦逍遥音乐节之夜的传奇航海提琴曲！D 大调神采奕奕、干脆挺拔！",
    "techniqueFocus": [
      "号角舞曲（Hornpipe）句尾三个挺拔四分/八分重音（“Pom-Pom-Pom”甲板跺脚收拍）",
      "跨弦分解和弦与级进音阶交替时的清晰分弓咬弦",
      "D 大调中穿插属之属调（升 G4 导音转向 A 大调）的精准指距微调"
    ],
    "accentColor": "#0ea5e9",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0078,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0234,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0391,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.0625,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0781,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.0938,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1094,
        "d": 0.0156,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.125,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1406,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1563,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1719,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.1875,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2031,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2188,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2344,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.2422,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.2578,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.2734,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2891,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.3125,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3281,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.3438,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3516,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.375,
        "d": 0.0156,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3984,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.4141,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.4297,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4453,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.4688,
        "d": 0.0156,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5078,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.5234,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.5391,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5625,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5781,
        "d": 0.008,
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
        "s": 0.6094,
        "d": 0.0156,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.625,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.6406,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.6563,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6719,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.6875,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7031,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.7188,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.7344,
        "d": 0.0156,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.75,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7656,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.7813,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.7969,
        "d": 0.0156,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.8203,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.8359,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.8516,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8594,
        "d": 0.0156,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8828,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8984,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.9141,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9297,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9453,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.9688,
        "d": 0.0156,
        "m": 74,
        "h": 1
      }
    ],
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
    "detailedIntro": "早在 1797 年即以《学院号角舞曲》（College Hornpipe）出版的《水手号角舞曲》，源于十八世纪帆船时代水手们在狭小甲板上伴随小提琴手琴声踏步锻炼的传统舞蹈（后更因《大力水手》动画与英国 BBC 逍遥音乐节压轴《不列颠海之歌》而家喻户晓）。本谱取自 1903 年《奥尼尔爱尔兰音乐集》（第 1577 首，D 大调）：步调矫健挺拔、棱角分明，是训练干脆分弓与句尾重音顿挫的经典舞曲。",
    "detailedIntroEn": "Printed by 1797 as The College Hornpipe—and universally famous from Royal Navy deck dances, Henry Wood’s Fantasia on British Sea Songs at the Last Night of the Proms, and Popeye cartoons—The Sailor’s Hornpipe (#1577 in O’Neill’s 1903 Music of Ireland) is the definitive nautical fiddle tune. Set in bright D major, its crisp arpeggios and three-stroke cadential stamps radiate maritime vigor.",
    "practiceTips": [
      "号角舞曲与里尔舞曲最大的区别在于稳健挺拔的踏步感（不可一味贪快），每四小节结尾的连续干脆收音要像水手靴跟跺响甲板般铿锵有力。",
      "第六小节向属调 A 大调半终止过渡时出现临时升 G4（D 弦高三指紧贴四指 A4），注意不要误按成自然 G4。",
      "保持弓毛紧贴琴弦中段做有弹性的分弓擦奏，让每一颗八分音符都饱满清晰。"
    ],
    "practiceTipsEn": [
      "Give the hornpipe a proud, buoyant deck-step stride rather than rushing it like a fast reel, stamping the phrase-ending cadence notes crisply.",
      "Raise third finger cleanly for G♯4 on the D string at the half-cadence modulation toward A major.",
      "Use firm, articulate middle-bow détaché strokes so every broken-chord leap speaks with nautical snap."
    ]
  },
  {
    "id": "vbg-ocarolan-concerto",
    "slug": "ocarolan-concerto-fiddle",
    "instrument": "violin",
    "titleZh": "奥卡罗兰协奏曲（凯尔特巴洛克）",
    "titleEn": "O'Carolan's Concerto (Mrs. Power)",
    "composer": "图尔洛赫·奥卡罗兰 Turlough O'Carolan",
    "category": "beginner",
    "difficulty": 3,
    "difficultyLabel": "3 级",
    "bpm": 104,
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
    "description": "爱尔兰传奇盲竖琴宗师奥卡罗兰与意大利巴洛克名家杰米尼亚尼斗琴而作的佳话名篇！完美交融维瓦尔第式音阶模进与凯尔特清泉韵味！",
    "techniqueFocus": [
      "意大利巴洛克协奏曲式十六分音符级进模进（Sequences）的流畅颗粒感",
      "D 大调两段共三十二小节丰富的分解三和弦与高音 B5 跳跃",
      "凯尔特传统灵巧分弓与巴洛克宫廷高雅气度的融合"
    ],
    "accentColor": "#f59e0b",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0117,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0352,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.0508,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0664,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0977,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1172,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1289,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1523,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.168,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1797,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1953,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.2109,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.2227,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.2383,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2539,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.2656,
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
        "s": 0.2969,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3086,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.3242,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.3398,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3555,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.3711,
        "d": 0.0117,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3945,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4102,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.4219,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.4375,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.457,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4727,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5195,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.5391,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5586,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.5859,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6016,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6133,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6328,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6484,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6602,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.6758,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.6914,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.707,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.7188,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.7344,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.75,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.7617,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.7773,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.793,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.8047,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.8203,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.8359,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8477,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.8633,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8789,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8906,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9063,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9219,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.9336,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9492,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9727,
        "d": 0.008,
        "m": 74,
        "h": 1
      }
    ],
    "scoreUrl": "/violin-scores/vbg-ocarolan-concerto.json",
    "maxPolyphony": 1,
    "chordCount": 0,
    "sourceRepo": "cuthbertLab/music21",
    "popularityScore": 90,
    "names": {
      "officialZh": "奥卡罗兰协奏曲",
      "officialEn": "O'Carolan's Concerto (Mrs. Power)",
      "original": "O'Carolan's Concerto (O'Neill's #633)",
      "originalLang": "English / Irish"
    },
    "year": "ca. 1715 / 1903",
    "eraOrStyle": "爱尔兰巴洛克吟游竖琴/提琴杰作 · Celtic-Baroque Crossover Masterpiece",
    "detailedIntro": "爱尔兰盲吟游竖琴大师图尔洛赫·奥卡罗兰（1670–1738）酷爱科雷利与维瓦尔第的意大利巴洛克音乐。相传他在都柏林与旅居当地的意大利小提琴大师杰米尼亚尼比试即兴作曲，遂挥洒出这首灿烂夺目的《奥卡罗兰协奏曲》（原献给赞助人鲍尔夫人）。本谱取自 1903 年《奥尼尔爱尔兰音乐集》（第 633 首，D 大调 32 小节）：既有纯正巴洛克协奏曲层层推进的十六分音符音阶模进，又流淌着爱尔兰山泉般清澈欢快的旋律美感！",
    "detailedIntroEn": "Blind Irish harper-composer Turlough O’Carolan (1670–1738) adored the Italian Baroque style of Corelli and Vivaldi; legend holds he composed this dazzling piece in friendly rivalry with violinist Francesco Geminiani in Dublin. Preserved as No. 633 in O’Neill’s 1903 Music of Ireland, O’Carolan’s Concerto blends Vivaldian sequential sixteenth-note cascades with unmistakable Celtic sparkle across thirty-two D-major measures.",
    "practiceTips": [
      "曲中成串的十六分音符阶梯模进极具维瓦尔第协奏曲神韵，可在每小节两拍强位给予轻微弓速倾向，勾勒清晰的和声阶梯感。",
      "A 段末尾与 B 段中段频繁在空弦 D4/A4 与高音 F♯5/A5/B5 之间做大跨度折返，保持左手手掌稳定不乱晃。",
      "用晶莹剔透、颗粒分明的中弓分弓拉奏，让巴洛克的端庄与凯尔特民谣的灵动交相辉映。"
    ],
    "practiceTipsEn": [
      "Shape the Vivaldi-inspired sixteenth-note sequences with gentle harmonic leans on each beat so the Baroque architecture shines.",
      "Anchor your first-position hand frame steadily during the sparkling wide-interval leaps between open D4/A4 and high A5/B5.",
      "Use bright, ringing middle-bow détaché strokes that blend Baroque poise with Irish dance vitality."
    ]
  },
  {
    "id": "vbg-red-apple-rag",
    "slug": "red-apple-rag-fiddle",
    "instrument": "violin",
    "titleZh": "红苹果拉格（美式古风提琴）",
    "titleEn": "Red Apple Rag (Old-Time Fiddle Rag)",
    "composer": "美国南方传统古风提琴曲 Traditional American Fiddle",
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
    "description": "Mutopia 收录的地道美式拉格提琴曲！G 大调全四弦（G3–B5）蓝调降七音（F♮/B♭）色彩与切分摇摆运弓趣味盎然！",
    "techniqueFocus": [
      "拉格泰姆提琴（Fiddle Rag）切分重音移位与“长—短”摇摆弓法（Georgia Shuffle 韵味）",
      "G 大调框架中穿插蓝调色彩变音（还原 F、降 B/升 A 滑向 B）的鲜活半音指法",
      "横跨 G3 空弦至 E 弦 B5 全第一把位四弦的畅快穿梭"
    ],
    "accentColor": "#ef4444",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.0111,
        "d": 0.008,
        "m": 55,
        "h": 1
      },
      {
        "s": 0.0278,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.0444,
        "d": 0.008,
        "m": 67,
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
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0944,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.1056,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.1222,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.1389,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1556,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1889,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.2056,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.2167,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.2333,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.25,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2667,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2833,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.3,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3111,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3278,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.3444,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.3611,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.3778,
        "d": 0.008,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.3944,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.4056,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4222,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.4389,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.4556,
        "d": 0.008,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.4722,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.4889,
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
        "s": 0.5167,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.55,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.5667,
        "d": 0.008,
        "m": 69,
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
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6111,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6278,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6444,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.6611,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.6778,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.6944,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.7056,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7222,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7444,
        "d": 0.0222,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.7778,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.7944,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8111,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8222,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8389,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8556,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8722,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8889,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9056,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.9167,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9333,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.95,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.9667,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.9833,
        "d": 0.008,
        "m": 78,
        "h": 1
      }
    ],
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
    "detailedIntro": "二十世纪初拉格泰姆（Ragtime）热潮席卷北美乡村弦乐队，催生出一批脍炙人口的美式提琴拉格（Fiddle Rags），其中《红苹果拉格》（Red Apple Rag）至今仍是全美老派提琴与蓝草提琴大赛的热门曲目。本谱采用 Mutopia Project 提琴公版原谱（241 音）：旋律在阳光明朗的 G 大调上大胆融入俏皮的切分重音与蓝调半音经过音，从浑厚的 G3 空弦一路欢跃至 E 弦 B5，为古典启蒙之外打开一片鲜活潇洒的美式弦乐天地！",
    "detailedIntroEn": "Born when turn-of-the-century ragtime collided with Southern string-band fiddling, Red Apple Rag remains an exhilarating staple of American old-time and bluegrass fiddle contests. Sourced from the Mutopia Project violin archive (241 notes), this G-major romp spans every string from open G3 to high B5 with infectious syncopated bow accents and bluesy chromatic passing tones.",
    "practiceTips": [
      "拉格提琴的灵魂在于反拍切分重音：遇到弱拍切分长音时用果断饱满的弓速给予弹性推动，营造摇摆昂扬的律动感。",
      "留心曲中极具美式蓝草韵味的半音经过音（如 F♯5 回退至 F♮5 属七色彩，或 B♭4 滑向 B♮4），指距切换要干脆俏皮。",
      "在 G、D 低音弦段落放开手臂重量拉出浑厚粗糙的乡村木质感，跃上 E 弦后则轻灵亮丽。"
    ],
    "practiceTipsEn": [
      "Lean energetically into the off-beat syncopations with crisp bow speed to bring out the tune’s infectious ragtime bounce.",
      "Finger the bluesy chromatic passing tones (such as F♮ natural seventh inflections in G major and B♭-to-B♮ pickups) cleanly and playfully.",
      "Dig warmly into the G and D strings for an earthy old-time bark, keeping upper-string runs bright and relaxed."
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
    "description": "少年韦伯谱写的活力二拍子苏格兰风乡村舞曲，七十三小节完整串联明快十六分跳动、G 大调柔美 Trio 与高把位 F♯6 亮彩。",
    "techniqueFocus": [
      "快速十六分音符连弓接轻巧八分跳断音的敏捷手腕弹性",
      "D 大调主部与下属 G 大调 Trio 之间的音色及指位切换",
      "第一把位向第三把位（延伸至 F♯6）的轻灵换把入门"
    ],
    "accentColor": "#22c55e",
    "previewNotes": [
      {
        "s": 0.0054,
        "d": 0.0161,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0269,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.043,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.0591,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0753,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.0914,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.1075,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.1237,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.1398,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.1505,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.1667,
        "d": 0.008,
        "m": 90,
        "h": 1
      },
      {
        "s": 0.1828,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.1989,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.2151,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2312,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.2473,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2634,
        "d": 0.0161,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2903,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.3011,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.3172,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.3333,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.3495,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.3656,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.3817,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.3978,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.414,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.4247,
        "d": 0.008,
        "m": 90,
        "h": 1
      },
      {
        "s": 0.4409,
        "d": 0.008,
        "m": 85,
        "h": 1
      },
      {
        "s": 0.457,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.4731,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4892,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5054,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.5215,
        "d": 0.0108,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.5538,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.5672,
        "d": 0.0081,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.578,
        "d": 0.0081,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5968,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6102,
        "d": 0.0081,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.629,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.6425,
        "d": 0.0081,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.6613,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6774,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.6935,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7043,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.7177,
        "d": 0.0081,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.7366,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.75,
        "d": 0.0081,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7688,
        "d": 0.008,
        "m": 61,
        "h": 1
      },
      {
        "s": 0.7957,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.8118,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.828,
        "d": 0.008,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.8441,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8548,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.8763,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.8925,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.914,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9301,
        "d": 0.0108,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9516,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.9677,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.9839,
        "d": 0.008,
        "m": 78,
        "h": 1
      }
    ],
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
    "detailedIntro": "十六岁的少年韦伯于 1802 年创作了一组清新欢快的苏格兰风乡村舞曲（Écossaises），后经小提琴传统编订为备受喜爱的进阶小品。本谱完整收录七十三小节（370 音）：主部在 D 大调上以轻捷跳跃的十六分音符簇与俏皮断音展开，仿佛乡间草地上的旋转舞步；中段 Trio 转为温润优雅的 G 大调连弓线条，更在顶峰处轻盈触及第三把位高音 F♯6，是连接初级第一把位与中级换把技艺的绝佳桥梁。",
    "detailedIntroEn": "Written in 1802 by the sixteen-year-old Carl Maria von Weber, this sparkling Country Dance (drawn from his youthful Écossaises) brims with early-Romantic charm and theatrical bounce. Across seventy-three complete measures (370 notes), nimble D-major sixteenth-note bursts and lifted staccato eighths frame a lyrical G-major Trio that gently introduces third-position excursions up to F♯6.",
    "practiceTips": [
      "主部“两个连弓十六分音符 + 两个轻断八分音符”句型中，后两个八分音符在弓中平衡点顺势轻提，切忌拉得死板笨重。",
      "攀上第三把位高音 E6–F♯6 乐句前，左手大拇指提前放松随手掌平稳上移，不要靠手指硬撑够音。",
      "Trio 转入 G 大调后将弓毛放平贴弦，拉出与主部跳跃性格截然不同的柔滑歌唱线条。"
    ],
    "practiceTipsEn": [
      "Let the staccato eighth notes rebound lightly off the string near the balance point right after each quick two-sixteenth slur.",
      "Release left-thumb pressure ahead of the brief third-position climb to F♯6 so the shift glides cleanly without tension.",
      "Contrast the crisp, percussive D-major outer dance with a smooth, singing legato touch in the G-major Trio."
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
    "description": "与海顿、莫扎特同组弦乐四重奏的维也纳名家迪特斯多夫作品，四十八小节质朴淳厚的奥地利三拍子舞步洋溢古典阳光。",
    "techniqueFocus": [
      "3/4 拍古典德国舞曲（圆舞曲前身）每小节第一拍温厚饱满的弹性重音",
      "D 大调主部与 G 大调中段 Trio 之间跨弦八度/六度跳进的圆润衔接",
      "分句对称工整的维也纳古典强弱回声对比"
    ],
    "accentColor": "#f97316",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.0139,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.0347,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0486,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.0694,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.0903,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.1042,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.125,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.1389,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.1667,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.1875,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.2014,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.2222,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.2361,
        "d": 0.008,
        "m": 68,
        "h": 1
      },
      {
        "s": 0.2569,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.2778,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.2917,
        "d": 0.008,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.3125,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3333,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.3472,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.3715,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.3819,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.4028,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.4167,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.4375,
        "d": 0.008,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.4583,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4722,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.5,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.5069,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.5278,
        "d": 0.0104,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.5486,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.5625,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.5833,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.5972,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6181,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.6389,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.6528,
        "d": 0.0139,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.6736,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.6806,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.691,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7083,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.7153,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.7257,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.7326,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.75,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.7708,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.7847,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.8056,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.8194,
        "d": 0.0139,
        "m": 63,
        "h": 1
      },
      {
        "s": 0.8403,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.8507,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.8576,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.875,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.8819,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.8924,
        "d": 0.008,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.9028,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.9167,
        "d": 0.008,
        "m": 75,
        "h": 1
      },
      {
        "s": 0.9375,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.9514,
        "d": 0.008,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.9722,
        "d": 0.008,
        "m": 67,
        "h": 1
      }
    ],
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
    "detailedIntro": "卡尔·迪特斯·冯·迪特斯多夫（1739–1799）不仅是十八世纪维也纳首屈一指的小提琴演奏名家，更曾与海顿、莫扎特、万哈尔同台组成著名的“大师弦乐四重奏”。作为圆舞曲的前身，“德国舞曲”（Deutscher Tanz）保有奥地利乡村兰德勒舞曲质朴稳健的三拍子律动。本谱完整呈现四十八小节（主部 + Trio）：阳光朗照的 D 大调跨弦跳进与柔美悠扬的 G 大调中段相得益彰，极具纯正维也纳古典室内乐气质。",
    "detailedIntroEn": "Celebrated Viennese violin virtuoso Carl Ditters von Dittersdorf (1739–1799)—chamber-music partner to Haydn and Mozart—captures the sunny, rustic charm of the Austrian Ländler in this 48-measure German Dance. A direct forerunner of the Viennese waltz, its poised 3/4 D-major leaps and warm G-major Trio cultivate balanced bow distribution and classical grace.",
    "practiceTips": [
      "德国舞曲速度比十九世纪圆舞曲更从容稳重，第一拍下弓给出温厚扎实的支持，第二、三拍自然轻盈上扬。",
      "主部跨弦大跳（如 D4 跳向 B4/D5，A4 跳向 F♯5/A5）处，右手手肘提前平滑过渡，杜绝换弦棱角感。",
      "在每八小节反复乐句中主动运用古典时期典型的强弱阶梯对比（f 与 p 对答），让方整舞曲鲜活耐听。"
    ],
    "practiceTipsEn": [
      "Keep the 3/4 Deutscher Tanz tempo unhurried and grounded, giving beat 1 a warm, resonant lean while beats 2 and 3 lift gracefully.",
      "Anticipate the wide sixth and octave string crossings with smooth right-elbow pivots so intervals sound effortless.",
      "Shape the eight-bar repeats with classic Viennese forte-and-piano echo contrasts."
    ]
  },
  {
    "id": "vbg-haste-to-the-wedding",
    "slug": "haste-to-the-wedding-fiddle-jig",
    "instrument": "violin",
    "titleZh": "赶赴婚礼（吉格舞曲）",
    "titleEn": "Haste to the Wedding (Jig)",
    "composer": "英伦-爱尔兰传统提琴喜庆舞曲（1883《莱恩提琴大全》） Traditional Fiddle",
    "category": "beginner",
    "difficulty": 2,
    "difficultyLabel": "2 级",
    "bpm": 112,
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
    "description": "自 1767 年伦敦歌剧传遍爱尔兰与苏格兰乡村婚礼的喜庆吉格舞曲！D 大调高音 B5 钟声般的跳跃满溢欢声笑语。",
    "techniqueFocus": [
      "D 大调从 A4 直跃 E 弦高音 A5/B5 的欢快跨弦与四指伸展",
      "6/8 拍“长—短”与“三连八分”交替时的匀称弓段回收",
      "清脆明亮的喜庆庆典发音"
    ],
    "accentColor": "#fbbf24",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.0104,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0104,
        "d": 0.0104,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0313,
        "d": 0.0104,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0417,
        "d": 0.0104,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0625,
        "d": 0.0104,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.0729,
        "d": 0.0104,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.0938,
        "d": 0.0104,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1042,
        "d": 0.0104,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.125,
        "d": 0.0104,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1354,
        "d": 0.0104,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1563,
        "d": 0.0104,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1667,
        "d": 0.0104,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1875,
        "d": 0.0104,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.1979,
        "d": 0.0104,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.2188,
        "d": 0.0104,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.2292,
        "d": 0.0208,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.2552,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.2604,
        "d": 0.0104,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2813,
        "d": 0.0104,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.2917,
        "d": 0.0104,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3125,
        "d": 0.0104,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.3229,
        "d": 0.0104,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3438,
        "d": 0.0104,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3542,
        "d": 0.0104,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.375,
        "d": 0.0104,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3854,
        "d": 0.0104,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4063,
        "d": 0.0104,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4167,
        "d": 0.0104,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.4375,
        "d": 0.0104,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.4479,
        "d": 0.0104,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4688,
        "d": 0.0104,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.5052,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.5208,
        "d": 0.0104,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.5313,
        "d": 0.0104,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.5521,
        "d": 0.0104,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.5625,
        "d": 0.0104,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.5833,
        "d": 0.0104,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.5938,
        "d": 0.0104,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.6146,
        "d": 0.0104,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.625,
        "d": 0.0104,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.6458,
        "d": 0.0104,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.6563,
        "d": 0.0104,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.6771,
        "d": 0.0104,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.6875,
        "d": 0.0104,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.7083,
        "d": 0.0104,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.7188,
        "d": 0.0104,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7396,
        "d": 0.0104,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.75,
        "d": 0.0104,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.7917,
        "d": 0.0313,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.8229,
        "d": 0.0104,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8438,
        "d": 0.0104,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8542,
        "d": 0.0104,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.875,
        "d": 0.0104,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8854,
        "d": 0.0104,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9063,
        "d": 0.0104,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9167,
        "d": 0.0104,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.9375,
        "d": 0.0104,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.9479,
        "d": 0.0104,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9688,
        "d": 0.0104,
        "m": 74,
        "h": 1
      }
    ],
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
    "detailedIntro": "最早出现于 1767 年詹姆斯·奥斯瓦尔德为伦敦哑剧《精灵的奇袭》谱写的《乡村婚礼》，随后迅速融入爱尔兰与苏格兰民间传统，成为两百余年来凯尔特乡村婚礼迎亲必拉的吉格舞曲《赶赴婚礼》（Haste to the Wedding）。本谱采自 1883 年《莱恩猛犸提琴曲集》（D 大调）：A 段轻快活泼地沿主三和弦拾级而上，B 段则在 E 弦高音 A5 与 B5 上如教堂婚礼钟声般清脆鸣响！",
    "detailedIntroEn": "Tracing back to 1767 in London as The Rural Felicity before becoming the beloved wedding processional jig of Ireland and Scotland, Haste to the Wedding radiates festive cheer. Taken from the 1883 Ryan’s Mammoth Collection in bright D major, its lively A-part arpeggios lead into bell-like B-part chimes on high A5 and B5.",
    "practiceTips": [
      "A 段第一小节 `A4-F♯4-A4 A5-G5-F♯5` 瞬间从 D 弦跨过 A 弦跃上 E 弦高音 A5：提前放低右肘对准 E 弦平面，确保高音清亮不蹭弦。",
      "B 段反复触及 E 弦四指高音 B5 与三指 A5，保持左手手掌略微向琴颈上方亲近，让小指自然圆润落弦而无需僵直伸撑。",
      "全曲保持轻快喜悦的弹性运弓，句末主音 D4/D5 稳稳收束。"
    ],
    "practiceTipsEn": [
      "Pivot the right arm smoothly across from F♯4 on the D string to high A5 on the E string in measure 1 without clipping the middle A string.",
      "Bring your left hand into a balanced frame so fourth-finger B5 drops curved and relaxed during the bell-like B-part.",
      "Keep the 6/8 pulse festive and crisp in the middle bow."
    ]
  },
  {
    "id": "vbg-devils-dream",
    "slug": "devils-dream-fiddle-reel",
    "instrument": "violin",
    "titleZh": "魔鬼之梦（换弦里尔舞曲）",
    "titleEn": "The Devil's Dream (Reel)",
    "composer": "苏格兰-北美传统炫技提琴曲（1883《莱恩提琴大全》） Traditional Fiddle",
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
    "description": "1883《莱恩提琴大全》原谱自带“0/4”空弦与四指交替指法标记！A 大调疾风般的双弦往返折返（Bariolage）过瘾至极！",
    "techniqueFocus": [
      "1883 原谱经典炫技指法：A 弦二指 C♯5、四指 E5 与空弦 A4/E5 的闪电交替（Bariolage）",
      "高速十六分音符分弓过弦时手腕的微幅圆周运动",
      "A 大调高二指、高三指框架在快速跑动中的绝对稳固"
    ],
    "accentColor": "#f43f5e",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.0156,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.0234,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.0391,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.0547,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.0703,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.0859,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.1016,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1172,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1328,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.1484,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.1641,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.1797,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.1953,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.2109,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.2266,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.2422,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.2578,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2734,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.2891,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3047,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.3203,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3359,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.3516,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3672,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3828,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.3984,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.4141,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4297,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4453,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4688,
        "d": 0.0156,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5,
        "d": 0.0156,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5234,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5391,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5547,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5703,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5859,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6016,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6172,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6328,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.6484,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6641,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6797,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6953,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.7109,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.7266,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.7422,
        "d": 0.008,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.7578,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7734,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7891,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8047,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8203,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8359,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8516,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8672,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8828,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.8984,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.9141,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9297,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9453,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9688,
        "d": 0.0156,
        "m": 69,
        "h": 1
      }
    ],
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
    "detailedIntro": "源自十八世纪末苏格兰舞曲《魔鬼混进裁缝铺》（The De’il Among the Tailors）并在北美演化定型的《魔鬼之梦》（Devil’s Dream），是每一位提琴手锤炼快速交替过弦（Bariolage）的试金石。尤为珍贵的是，这份 1883 年《莱恩猛犸提琴曲集》原谱在 B 段专门刻印了十九世纪提琴大师传授的“四指按音与空弦交替”实战指法（`c\"4\"e\"0\"A\"4\"e`），让你在第一把位即可拉出令人目眩神迷的炫技火花！",
    "detailedIntroEn": "Evolving from the late-eighteenth-century Scottish reel The De’il Among the Tailors, The Devil’s Dream is an electrifying workout in rapid string-crossing bariolage. Remarkably, this original 1883 Ryan’s Mammoth Collection score preserves authentic nineteenth-century violin fingerings (`\"4\"` and `\"0\"`), showing how alternating fourth-finger E5 with open strings creates dazzling A-major fireworks.",
    "practiceTips": [
      "A 段 `A5-G♯5-A5-E5` 连续四次折返音型全部落于 E 弦一、二、三指与空弦之间：左手指尖保持低抬快落，像小锤子般精准富有弹性！",
      "B 段 `C♯5-E5-A4-E5` 过弦炫技段，既可用空弦 E5 快速手腕换弦，也可按 1883 原谱提示将四指 E5 搭在 A 弦上配合空弦制造奇特的双色交替效果！",
      "手腕务必彻底放松，大臂保持在 A、E 两弦交界平面不动，避免大臂上下挥舞消耗体力。"
    ],
    "practiceTipsEn": [
      "Keep fingers 2 and 3 hovering right above G♯5 and A5 on the E string during the A-part’s blazing `A5–G♯5–A5–E5` figures.",
      "In the B-part (`C♯5–E5–A4–E5`), poise your upper arm between the A and E strings so effortless wrist motion drives the string crossings.",
      "Anchor second-finger D5/B4 cleanly in the contrasting `D5–F♯5–B4–F♯5` bars without letting the left thumb squeeze."
    ]
  },
  {
    "id": "vbg-harvest-home-hornpipe",
    "slug": "harvest-home-hornpipe-fiddle",
    "instrument": "violin",
    "titleZh": "丰收归家（号角舞曲）",
    "titleEn": "The Harvest Home (Hornpipe)",
    "composer": "爱尔兰传统提琴号角舞曲（1903《奥尼尔音乐集》） Traditional Irish Fiddle",
    "category": "beginner",
    "difficulty": 3,
    "difficultyLabel": "3 级",
    "bpm": 102,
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
    "description": "爱尔兰聚会最受欢迎的 D 大调传统号角舞曲！错落有致的大三和弦琶音跳跃与三连音装饰充满金秋丰收的喜悦与力量。",
    "techniqueFocus": [
      "D 大调主三和弦与属七和弦大跨度分解琶音（`D4-A4-F♯4-A4 D4-A4-F♯4-A4`）的扎实换弦",
      "号角舞曲特有的轻摇摆八分音符弹性（Hornpipe Bounce）与三连音闪亮加花",
      "句尾标准三连音接两个四分收拍（`D5-D5`）的稳健顿挫"
    ],
    "accentColor": "#f59e0b",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.0156,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.0313,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.0469,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.0625,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.0781,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1016,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1172,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.1328,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1484,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1641,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.1797,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2031,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.2188,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.2344,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.25,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.2656,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.2813,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.3047,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3203,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3359,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3516,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3672,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.3828,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4063,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.4219,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.4375,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4531,
        "d": 0.0156,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4844,
        "d": 0.0156,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5078,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5313,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5417,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5586,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5677,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5781,
        "d": 0.0117,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5938,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6094,
        "d": 0.0117,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.625,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6354,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6484,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6641,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.6797,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7031,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7135,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.724,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.7344,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7448,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7552,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.7734,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.7891,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8047,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8203,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8359,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8516,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8672,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.8906,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9063,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.9219,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.9375,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9531,
        "d": 0.0156,
        "m": 74,
        "h": 1
      }
    ],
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
    "detailedIntro": "收录于 1903 年《奥尼尔爱尔兰音乐集》（第 1603 首）的《丰收归家》（The Harvest Home），与《水手号角舞曲》并列为凯尔特提琴世界最经典的入门号角舞曲。全曲定于共鸣最洪亮的 D 大调：开篇便在空弦 D4、二指 F♯4 与空弦 A4 构成的开阔分解和弦上稳步昂首，穿插俏皮的三连音翻转与 B 段高音 E 弦音阶对答，洋溢着秋收时节质朴欢腾的田园气息。",
    "detailedIntroEn": "Cataloged as No. 1603 in Captain Francis O’Neill’s 1903 Music of Ireland, The Harvest Home stands alongside The Sailor’s Hornpipe as Ireland’s best-loved traditional hornpipe. Built on ringing D-major arpeggios across the D, A, and E strings and punctuated by crisp triplet rolls and three-beat cadential stamps, it radiates autumnal warmth and rhythmic poise.",
    "practiceTips": [
      "第一小节 `D4-A4-F♯4-A4` 跨弦琶音中，先把二指稳稳按在 D 弦 F♯4 上保留不动，右手腕轻巧往返 D、A 两弦即可拉得既干净又省力！",
      "曲中点缀的八分三连音装饰（如 `(3efg`）要拉得紧凑圆润，一弓三音顺滑带入下一拍强音。",
      "保持从容稳健的中速步态，突出每小节两拍沉稳有弹性的重音支点，切忌拉成平铺直叙的快练习曲。"
    ],
    "practiceTipsEn": [
      "Keep second-finger F♯4 planted on the D string throughout the opening `D4–A4–F♯4–A4` arpeggio rocking figure.",
      "Slur the ornamental three-note triplet bursts smoothly into the following beat so they sparkle without disrupting the stride.",
      "Maintain a stately, bouncy hornpipe groove with crisp cadential quarter notes at the end of each eight-bar strain."
    ]
  },
  {
    "id": "vbg-flowers-of-edinburgh",
    "slug": "flowers-of-edinburgh-fiddle-reel",
    "instrument": "violin",
    "titleZh": "爱丁堡之花（苏格兰里尔舞曲）",
    "titleEn": "The Flowers of Edinburgh (Scottish Reel)",
    "composer": "詹姆斯·奥斯瓦尔德 / 苏格兰传统提琴曲（1883《莱恩大全》） Traditional Scottish",
    "category": "beginner",
    "difficulty": 3,
    "difficultyLabel": "3 级",
    "bpm": 108,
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
    "description": "自 1742 年流传至今的苏格兰国宝级里尔舞曲！优雅舒展的 G 大调旋律兼具巴洛克室内乐的高贵线条与高地舞会的昂扬活力！",
    "techniqueFocus": [
      "横跨 D4 至高音 B5（G 大调近两个八度）的舒展拱形旋律与顺滑过弦",
      "苏格兰提琴特有的“附点切分顿挫（Scotch Snap / Dotted Reel）”与流畅十六分跑句结合",
      "B 段高音区 E 弦四指 B5 与低二指 G5 的明亮饱满音色"
    ],
    "accentColor": "#a855f7",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0078,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.0313,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.0417,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.0625,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.0781,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.0938,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1094,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.1172,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.1328,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.1484,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.1641,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.1797,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.1953,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.2109,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.2266,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.2344,
        "d": 0.0156,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.2578,
        "d": 0.008,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.2813,
        "d": 0.008,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.2917,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.3125,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.3281,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3438,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.3516,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3672,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.3828,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.3984,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.4141,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4297,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.4453,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4688,
        "d": 0.0156,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.4844,
        "d": 0.0156,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.5156,
        "d": 0.0156,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.5469,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.5625,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.5781,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.5938,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6094,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6172,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.6328,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6484,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6641,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6797,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6953,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7188,
        "d": 0.0156,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.7422,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.75,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.7656,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.7813,
        "d": 0.008,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.7969,
        "d": 0.0156,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8203,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8359,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8516,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.8594,
        "d": 0.0156,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8828,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8984,
        "d": 0.008,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.9141,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9297,
        "d": 0.008,
        "m": 66,
        "h": 1
      },
      {
        "s": 0.9453,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.9688,
        "d": 0.0156,
        "m": 67,
        "h": 1
      }
    ],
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
    "detailedIntro": "约于 1742 年由苏格兰大提琴家兼作曲家詹姆斯·奥斯瓦尔德发表的《爱丁堡之花》（The Flowers of Edinburgh），是苏格兰乡村舞会、北美新英格兰方阵舞与古典提琴跨界曲目中最优雅华丽的里尔舞曲之一。本谱采自 1883 年《莱恩猛犸提琴曲集》（G 大调）：A 段从温暖的 D4 从容铺展上扬，B 段一跃登顶 E 弦高音 G5–A5–B5 盛放如花，既有古典奏鸣曲般优美的旋律线条，又不失传统舞曲的勃勃生机！",
    "detailedIntroEn": "Published around 1742 by Scottish composer James Oswald and cherished equally in Edinburgh assembly rooms and New England contra halls, The Flowers of Edinburgh is one of the most melodically graceful reels in the fiddle canon. Sourced from the 1883 Ryan’s Mammoth Collection in G major, its sweeping A-part arch blossoms into a radiant B-part soaring up to high B5 on the E string.",
    "practiceTips": [
      "与纯节奏型快里尔不同，《爱丁堡之花》旋律性极强：A 段上行拱形线条要拉出连贯舒展的歌唱美感，不要把每个音切得过于干瘪。",
      "B 段开篇直接在高音 G5、A5、B5 之间辉煌唱响，提前调整右手触弦点略靠琴码，保证 E 弦高音清亮圆润而不刺耳。",
      "注意 G 大调在 A 弦（C♮5）与 E 弦（G♮5）均为低二指，唯独 D 弦（F♯4）为高二指，跨三弦快速上下行时保持指位精准切换。"
    ],
    "practiceTipsEn": [
      "Let the lyrical A-part phrases sing with generous middle-bow breadth rather than clipping the notes too short.",
      "Draw the bow slightly nearer the bridge with relaxed weight when the B-part opens triumphantly on high G5, A5, and B5.",
      "Keep second-finger placement sharp across strings: high 2 for F♯4 on D, versus low 2 for C♮5 on A and G♮5 on E."
    ]
  },
  {
    "id": "vbg-rieding-op35-2",
    "slug": "rieding-concerto-op35-ii-violin",
    "instrument": "violin",
    "titleZh": "里丁格 b 小调协奏曲（第二乐章：行板）",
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
    "description": "补齐里丁格《b 小调协奏曲》全三乐章的柔美核心慢板！在 6/8 拍 G 大调船歌般摇曳的长弓中尽显第一把位的深情歌唱力。",
    "techniqueFocus": [
      "6/8 拍慢板如船歌（Barcarolle）般绵长连贯的弓速分配与无痕换弓",
      "从浑厚 G3 空弦一路跨越至 E 弦 B5 的浪漫派宽广动态弧线",
      "第一把位持续柔美揉弦（Vibrato）与句尾渐弱收弓控制"
    ],
    "accentColor": "#60a5fa",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.0094,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.0094,
        "d": 0.0094,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.0189,
        "d": 0.0094,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.0283,
        "d": 0.0094,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.0377,
        "d": 0.0094,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.0566,
        "d": 0.0094,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.066,
        "d": 0.0094,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.0755,
        "d": 0.0094,
        "m": 65,
        "h": 1
      },
      {
        "s": 0.0849,
        "d": 0.0283,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.1132,
        "d": 0.0094,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.1321,
        "d": 0.0094,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.1415,
        "d": 0.0094,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1509,
        "d": 0.0094,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.1604,
        "d": 0.0094,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.1698,
        "d": 0.0189,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.1981,
        "d": 0.0189,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.217,
        "d": 0.0094,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2264,
        "d": 0.0094,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.2358,
        "d": 0.0094,
        "m": 70,
        "h": 1
      },
      {
        "s": 0.2453,
        "d": 0.0094,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2642,
        "d": 0.0094,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.2736,
        "d": 0.0094,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.283,
        "d": 0.0283,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.3113,
        "d": 0.0094,
        "m": 77,
        "h": 1
      },
      {
        "s": 0.3208,
        "d": 0.0094,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.3396,
        "d": 0.0283,
        "m": 82,
        "h": 1
      },
      {
        "s": 0.3679,
        "d": 0.0283,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.3962,
        "d": 0.0283,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.4245,
        "d": 0.0283,
        "m": 80,
        "h": 1
      },
      {
        "s": 0.4528,
        "d": 0.0094,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.4717,
        "d": 0.0094,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4811,
        "d": 0.0094,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.4906,
        "d": 0.0094,
        "m": 67,
        "h": 1
      },
      {
        "s": 0.5,
        "d": 0.0094,
        "m": 64,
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
        "d": 0.0094,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.5377,
        "d": 0.0094,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.5472,
        "d": 0.0094,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.5566,
        "d": 0.0094,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.566,
        "d": 0.0283,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.6132,
        "d": 0.0094,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.6226,
        "d": 0.0283,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.6509,
        "d": 0.0283,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6792,
        "d": 0.0189,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.6981,
        "d": 0.0094,
        "m": 74,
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
        "d": 0.0283,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7642,
        "d": 0.0094,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7925,
        "d": 0.0283,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.8208,
        "d": 0.0283,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8585,
        "d": 0.0094,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.8679,
        "d": 0.0094,
        "m": 72,
        "h": 1
      },
      {
        "s": 0.8774,
        "d": 0.0094,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.8868,
        "d": 0.0094,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.8962,
        "d": 0.0094,
        "m": 64,
        "h": 1
      },
      {
        "s": 0.9245,
        "d": 0.0094,
        "m": 62,
        "h": 1
      },
      {
        "s": 0.934,
        "d": 0.0094,
        "m": 60,
        "h": 1
      },
      {
        "s": 0.9434,
        "d": 0.0094,
        "m": 59,
        "h": 1
      },
      {
        "s": 0.9528,
        "d": 0.0094,
        "m": 57,
        "h": 1
      },
      {
        "s": 0.9623,
        "d": 0.0283,
        "m": 55,
        "h": 1
      }
    ],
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
    "detailedIntro": "作为里丁格《b 小调协奏曲》（Op. 35）全套三乐章的核心抒情慢板，这首 G 大调《行板》（Andante）采用柔美摇曳的 6/8 拍写成。Mutopia 公版独奏谱（178 音）完整呈现其三段式诗意结构：首尾段在温暖的 G、D、A 弦上悠然吟唱，中段推向激昂高亢的连弓高潮，与前后两个快板乐章共同构成琴童生涯第一部完整无缺的三乐章小提琴协奏曲！",
    "detailedIntroEn": "Completing all three movements of Oskar Rieding’s landmark Concerto in B Minor, Op. 35, this G-major Andante unfolds in a gently swaying 6/8 barcarolle meter. Drawn from the Mutopia Project solo violin score (178 notes), it challenges developing players to sustain long, seamless legato lines and warm vibrato from open G3 up to radiant high B5 entirely in first position.",
    "practiceTips": [
      "6/8 拍慢板按“每小节两大拍”的脉搏呼吸，运弓贴弦绵密深沉，避免把六个八分音符数得琐碎生硬。",
      "长连弓跨越三根琴弦攀升时，右手大臂走出圆润平滑的弧线，在句顶高音处自然加快弓速绽放光泽。",
      "左手手指在连弓换音间尽量保持保留指或平滑交接，配合温和腕揉营造浪漫派协奏曲慢乐章的歌唱张力。"
    ],
    "practiceTipsEn": [
      "Feel the 6/8 Andante in two broad, swaying beats per measure so long slurs glide with barcarolle warmth.",
      "Increase bow speed smoothly as phrases arch from the dark G string up toward the E-string climax.",
      "Cushion every bow change at the frog and tip with supple wrist and finger motion so the cantabile line never breaks."
    ]
  },
  {
    "id": "vbg-fairy-dance",
    "slug": "fairy-dance-fiddle-reel",
    "instrument": "violin",
    "titleZh": "仙女之舞（纳撒尼尔·高里尔舞曲）",
    "titleEn": "Largo's Fairy Dance (Scottish Reel)",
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
    "description": "苏格兰提琴巨匠尼尔·高之子纳撒尼尔·高 1802 年传世代表作！D 大调轻灵旋转的分解三度与八度双音收拍如精灵起舞。",
    "techniqueFocus": [
      "E 弦一指 F♯5 与 A 弦三指 D5 跨弦交替（`F♯5-F♯5-D5`）的轻盈手腕摆动",
      "B 段高音区 `A5–B5–G5–A5–F♯5–G5` 阶梯式模进下行的灵巧四指运用",
      "终局 D4+D5 纯八度双音（Double Stop）的清脆共鸣收束"
    ],
    "accentColor": "#34d399",
    "previewNotes": [
      {
        "s": 0,
        "d": 0.0159,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.0159,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.0317,
        "d": 0.0159,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.0556,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.0794,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.0952,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.1032,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.119,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.1429,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.1587,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.1746,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.1825,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.1984,
        "d": 0.008,
        "m": 69,
        "h": 1
      },
      {
        "s": 0.2143,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.2302,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.246,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.254,
        "d": 0.0159,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.2778,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3016,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.3175,
        "d": 0.0159,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.3413,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.3492,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.3651,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.381,
        "d": 0.0159,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.4048,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4206,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.4286,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.4444,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.4603,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.4762,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.4921,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.5,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.5238,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.5397,
        "d": 0.0159,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.5635,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.5873,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.5952,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.619,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.6349,
        "d": 0.0159,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6587,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.6746,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.6825,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.6984,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.7143,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.7302,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.746,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.754,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.7778,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.7937,
        "d": 0.0159,
        "m": 83,
        "h": 1
      },
      {
        "s": 0.8175,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.8413,
        "d": 0.008,
        "m": 79,
        "h": 1
      },
      {
        "s": 0.8492,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.873,
        "d": 0.008,
        "m": 81,
        "h": 1
      },
      {
        "s": 0.8889,
        "d": 0.0159,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.9127,
        "d": 0.008,
        "m": 74,
        "h": 1
      },
      {
        "s": 0.9286,
        "d": 0.008,
        "m": 78,
        "h": 1
      },
      {
        "s": 0.9365,
        "d": 0.008,
        "m": 76,
        "h": 1
      },
      {
        "s": 0.9524,
        "d": 0.008,
        "m": 73,
        "h": 1
      },
      {
        "s": 0.9683,
        "d": 0.008,
        "m": 71,
        "h": 1
      },
      {
        "s": 0.9841,
        "d": 0.0159,
        "m": 62,
        "h": 1
      }
    ],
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
    "detailedIntro": "苏格兰十八至十九世纪最显赫的提琴世家传人纳撒尼尔·高（Nathaniel Gow，1763–1831）于 1802 年为爱丁堡舞会创作的《拉戈的仙女之舞》（Largo’s Fairy Dance），至今仍是苏格兰、爱尔兰、设得兰群岛与阿巴拉契亚提琴手共通的保留名曲。全曲在明亮的 D 大调上以精灵般轻快跳跃的十六分音符穿梭于 A、E 两弦，并在最后一拍以清亮通透的 `D4+D5` 纯八度双音画上点睛句号！",
    "detailedIntroEn": "Composed in 1802 by Edinburgh fiddle master Nathaniel Gow (son of the legendary Niel Gow), Largo’s Fairy Dance has enchanted Scottish, Irish, Shetland, and American fiddlers for over two centuries. Sparkling across the A and E strings in D major, its sprite-like sixteenth-note turns and sequential B-part cascades conclude on a ringing D4–D5 octave double stop.",
    "practiceTips": [
      "A 段反复出现的 `F♯5 - F♯5-D5` 动机中，同时把 E 弦一指 F♯5 与 A 弦三指 D5 轻巧保留在各自弦上，靠手腕微摆即可拉出轻灵如飞的仙女舞步！",
      "B 段第一小节冲上 E 弦三指 A5 与四指 B5 时，左手小指保持自然弯曲轻点弦面，让高音清脆透亮。",
      "全曲收尾的 `D4+D5` 八度双音（空弦 D4 + A 弦三指 D5）用干脆利落的下弓同时擦响两弦，奏出地道苏格兰提琴收官风采！"
    ],
    "practiceTipsEn": [
      "Keep first-finger F♯5 (E string) and third-finger D5 (A string) lightly poised together during the A-part’s recurring motif for effortless crossings.",
      "Drop a curved, agile fourth finger onto high B5 in the B-part sequence without stiffening the left wrist.",
      "Finish crisply on the closing D4–D5 octave double stop, tuning third-finger D5 pure against your open D4 string."
    ]
  }
];
