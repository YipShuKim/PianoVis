import type { DrumSongCatalogEntry } from '../../../types/drums';

/**
 * 6 approachable standalone beginner drum grooves covering fundamental beats, waltzes, fills & 16th hi-hats.
 */
export const DRUM_BEGINNER_CATALOG: DrumSongCatalogEntry[] = [
  {
    "id": "drm-beg-quarter-pulse",
    "slug": "basic-quarter-beat-drums",
    "instrument": "drums",
    "titleZh": "入门四分音符基础节奏",
    "titleEn": "Basic Quarter-Note Beat",
    "composer": "架子鼓启蒙 · Beginner Basics",
    "category": "beginner",
    "difficulty": 1,
    "difficultyLabel": "1 级",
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
      "labelZh": "无调号（打击乐）",
      "labelEn": "No Key (Percussion)"
    },
    "totalBeats": 64,
    "noteCount": 122,
    "description": "零基础第一课：右手均匀敲击四分闭镲，底鼓一三拍、军鼓二四拍轻松建立稳定协调。",
    "techniqueFocus": [
      "四拍平衡协调",
      "正确对称握棒",
      "放松自然触击"
    ],
    "accentColor": "#f59e0b",
    "previewNotes": [],
    "scoreUrl": "/drum-scores/drm-beg-quarter-pulse.json",
    "hasBackingTrack": false,
    "grooveStyle": "入门四拍启蒙 · First Beat",
    "kitPieces": [
      "kick",
      "snare",
      "hihat-closed",
      "crash-left"
    ],
    "sourceRepo": "ypwhs/PianoVis",
    "sourceFile": "scripts/generate_drum_scores.mjs#beg-quarter-pulse",
    "popularityScore": 86,
    "eraOrStyle": "零基础入门 · Beginner",
    "detailedIntro": "欢迎打响你的第一段架子鼓律动！全曲 16 小节 84 BPM 专为零基础新手设计：右手匀速打出每小节四下闭镲，右脚落在 1、3 拍底鼓，左手落在 2、4 拍军鼓，无需任何复杂切分即可立刻弹出好听稳健的乐队伴奏骨架。",
    "practiceTips": [
      "保持坐姿舒展挺拔，双肩自然下沉，感受双手轻盈落棒后的自然回弹。",
      "大声数出“1-2-3-4”，让耳朵先记住底鼓与军鼓一问一答的交替规律。",
      "注意右手敲击踩镲与同时落下的底鼓或军鼓尽量在同一瞬间发声。"
    ]
  },
  {
    "id": "drm-beg-classic-8beat",
    "slug": "classic-8beat-rock-drums",
    "instrument": "drums",
    "titleZh": "经典八分音符摇滚节奏",
    "titleEn": "Classic 8-Beat Rock Groove",
    "composer": "架子鼓启蒙 · Beginner Basics",
    "category": "beginner",
    "difficulty": 2,
    "difficultyLabel": "2 级",
    "bpm": 92,
    "tempoMarking": "Steady Rock",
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
    "totalBeats": 64,
    "noteCount": 189,
    "description": "全球流行摇滚使用率最高的“黄金八拍”，后半段加入反拍底鼓瞬间提升推进感。",
    "techniqueFocus": [
      "八分踩镲匀称",
      "反拍底鼓初探",
      "吊镲重拍切入"
    ],
    "accentColor": "#f59e0b",
    "previewNotes": [],
    "scoreUrl": "/drum-scores/drm-beg-classic-8beat.json",
    "hasBackingTrack": false,
    "grooveStyle": "经典八拍摇滚 · Money Beat",
    "kitPieces": [
      "kick",
      "snare",
      "hihat-closed",
      "crash-left",
      "crash-right"
    ],
    "sourceRepo": "ypwhs/PianoVis",
    "sourceFile": "scripts/generate_drum_scores.mjs#beg-classic-8beat",
    "popularityScore": 88,
    "eraOrStyle": "零基础入门 · Beginner",
    "detailedIntro": "这套被无数乐手称为“Money Beat”的八分音符节奏支撑起了成千上万首经典金曲。16 小节 92 BPM 由浅入深：前 8 小节稳固基础动次打次，第 9 小节敲响明亮右吊镲并引入 2.5 拍反拍底鼓，让你立刻拥有乐队副歌推进感。",
    "practiceTips": [
      "右手打八分音符时试试“重-轻-重-轻”自然起伏，听感马上更加立体。",
      "后半段新增的反拍底鼓要与右手踩镲同步落下，不要提前抢拍。",
      "学会用余光留意第 9 小节吊镲切入，打出果断帅气的换段信号。"
    ]
  },
  {
    "id": "drm-beg-four-on-floor",
    "slug": "four-on-floor-beat-drums",
    "instrument": "drums",
    "titleZh": "四四拍底鼓舞曲律动",
    "titleEn": "Four-on-the-Floor Dance Beat",
    "composer": "架子鼓启蒙 · Beginner Basics",
    "category": "beginner",
    "difficulty": 2,
    "difficultyLabel": "2 级",
    "bpm": 116,
    "tempoMarking": "Dance Tempo",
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
    "totalBeats": 64,
    "noteCount": 152,
    "description": "每拍都有稳健底鼓心跳的欢快舞曲节奏，后半段融入清脆反拍开镲尽显活力。",
    "techniqueFocus": [
      "连续四拍底鼓",
      "反拍踩镲位置",
      "开闭镲初体验"
    ],
    "accentColor": "#f59e0b",
    "previewNotes": [],
    "scoreUrl": "/drum-scores/drm-beg-four-on-floor.json",
    "hasBackingTrack": false,
    "grooveStyle": "迪斯科舞曲 · Disco / Pop Beat",
    "kitPieces": [
      "kick",
      "snare",
      "hihat-closed",
      "hihat-open",
      "crash-right"
    ],
    "sourceRepo": "ypwhs/PianoVis",
    "sourceFile": "scripts/generate_drum_scores.mjs#beg-four-on-floor",
    "popularityScore": 84,
    "eraOrStyle": "零基础入门 · Beginner",
    "detailedIntro": "从迪斯科到现代流行舞曲，每拍稳落底鼓的“Four-on-the-Floor”总能瞬间点燃氛围。16 小节 116 BPM 前半段轻松练习反拍踩镲与连续底鼓配合，后半段解锁清脆开镲，带来满满的舞蹈律动与成就感。",
    "practiceTips": [
      "四拍底鼓连续踩击时保持右脚跟轻抬或平稳落跟，找到最省力的发力点。",
      "反拍踩镲就像上下呼吸的跳板，与正拍底鼓形成欢快的“咚-呲”交替。",
      "后半段开镲记得在下一拍正拍准时闭拢，声音就会干净利落。"
    ]
  },
  {
    "id": "drm-beg-waltz-3-4",
    "slug": "beginner-waltz-3-4-drums",
    "instrument": "drums",
    "titleZh": "三拍子圆舞曲基础律动",
    "titleEn": "Beginner 3/4 Waltz Groove",
    "composer": "架子鼓启蒙 · Beginner Basics",
    "category": "beginner",
    "difficulty": 2,
    "difficultyLabel": "2 级",
    "bpm": 108,
    "tempoMarking": "Graceful",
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
    "totalBeats": 48,
    "noteCount": 92,
    "description": "轻松掌握“强-弱-弱”三拍子摇曳律动，后半段切换叮叮镲与柔和军鼓体验优雅层次。",
    "techniqueFocus": [
      "3/4 拍律动感",
      "鼓边与军鼓切换",
      "踩镲转叮叮镲"
    ],
    "accentColor": "#f59e0b",
    "previewNotes": [],
    "scoreUrl": "/drum-scores/drm-beg-waltz-3-4.json",
    "hasBackingTrack": false,
    "grooveStyle": "三拍启蒙 · Basic Waltz",
    "kitPieces": [
      "kick",
      "snare",
      "rimshot",
      "hihat-closed",
      "ride"
    ],
    "sourceRepo": "ypwhs/PianoVis",
    "sourceFile": "scripts/generate_drum_scores.mjs#beg-waltz-3-4",
    "popularityScore": 80,
    "eraOrStyle": "零基础入门 · Beginner",
    "detailedIntro": "并非所有音乐都是四拍子！这首 16 小节 108 BPM 的三拍圆舞曲启蒙练习带你轻松迈出奇数感第一步。前半段用柔和踩镲搭配鼓边稳住舞步，第 9 小节移至叮叮镲与轻盈军鼓，体会三拍旋律独有的优雅旋舞感。",
    "practiceTips": [
      "跟随音乐轻轻晃动身体，把“咚-哒-哒”三拍子当成轻松的小圆圈。",
      "二、三拍敲得稍微轻柔一点，才能凸显第一拍底鼓的优雅重心。",
      "切换到叮叮镲时放缓手腕，让清澈余韵自然连接每一小节。"
    ]
  },
  {
    "id": "drm-beg-backbeat-fills",
    "slug": "intro-backbeat-fills-drums",
    "instrument": "drums",
    "titleZh": "基础反拍与两拍过门",
    "titleEn": "Basic Backbeat & Two-Beat Fills",
    "composer": "架子鼓启蒙 · Beginner Basics",
    "category": "beginner",
    "difficulty": 3,
    "difficultyLabel": "3 级",
    "bpm": 96,
    "tempoMarking": "Upbeat",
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
    "totalBeats": 64,
    "noteCount": 174,
    "description": "每四小节末尾学会打出一记漂亮的“军鼓 → 高通 → 中通 → 落地通”两拍过门并砸回吊镲。",
    "techniqueFocus": [
      "两拍通鼓过门",
      "过门后回归吊镲",
      "四小节乐句感"
    ],
    "accentColor": "#f59e0b",
    "previewNotes": [],
    "scoreUrl": "/drum-scores/drm-beg-backbeat-fills.json",
    "hasBackingTrack": false,
    "grooveStyle": "基础加花入门 · First Drum Fills",
    "kitPieces": [
      "kick",
      "snare",
      "hihat-closed",
      "tom-high",
      "tom-mid",
      "tom-floor",
      "crash-left"
    ],
    "sourceRepo": "ypwhs/PianoVis",
    "sourceFile": "scripts/generate_drum_scores.mjs#beg-backbeat-fills",
    "popularityScore": 85,
    "eraOrStyle": "零基础入门 · Beginner",
    "detailedIntro": "学会基础节奏后，最令人兴奋的一步便是学会“加花过门”。16 小节 96 BPM 精心安排每四小节末尾留出两拍，让你顺手完成经典的“军鼓 → 高音通鼓 → 中音通鼓 → 落地通鼓”下行阶梯过门，并在下一小节第一拍帅气敲响左吊镲。",
    "practiceTips": [
      "过门时左右手自然交替（R-L-R-L），每一下音量均匀饱满。",
      "心里默默唱“1-2-加花去-砸镲”，帮助建立清晰牢固的四小节乐句感。",
      "敲完左吊镲后别忘了右手立即平滑回到踩镲继续稳打节奏。"
    ]
  },
  {
    "id": "drm-beg-sixteenth-hat",
    "slug": "sixteenth-hihat-first-drums",
    "instrument": "drums",
    "titleZh": "初识十六分音符踩镲",
    "titleEn": "First Sixteenth-Note Hi-Hat Groove",
    "composer": "架子鼓启蒙 · Beginner Basics",
    "category": "beginner",
    "difficulty": 3,
    "difficultyLabel": "3 级",
    "bpm": 86,
    "tempoMarking": "Smooth",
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
    "totalBeats": 64,
    "noteCount": 279,
    "description": "双手交替在踩镲上织出绵密顺滑的十六分音符，二四拍右手顺势下探军鼓，流行感立现。",
    "techniqueFocus": [
      "双手十六分交替",
      "顺畅移手击军鼓",
      "流畅耐力控制"
    ],
    "accentColor": "#f59e0b",
    "previewNotes": [],
    "scoreUrl": "/drum-scores/drm-beg-sixteenth-hat.json",
    "hasBackingTrack": false,
    "grooveStyle": "双手交替十六分 · Two-Handed 16th Hat",
    "kitPieces": [
      "kick",
      "snare",
      "hihat-closed",
      "crash-right"
    ],
    "sourceRepo": "ypwhs/PianoVis",
    "sourceFile": "scripts/generate_drum_scores.mjs#beg-sixteenth-hat",
    "popularityScore": 82,
    "eraOrStyle": "零基础入门 · Beginner",
    "detailedIntro": "许多动人的 R&B 与抒情流行金曲都由双手交替十六分踩镲编织而成。这首 16 小节 86 BPM 练习让你平稳掌握“右-左-右-左”均匀织体，在二、四拍轻松将手落向军鼓完成干净反拍，听起来立刻从入门跨向细腻流行鼓手。",
    "practiceTips": [
      "始终保持均匀的十六分呼吸感，不因移手打军鼓而卡顿慢半拍。",
      "右手继续守稳踩镲正拍与反拍，左手下探军鼓后干脆利落回位。",
      "放轻握棒力道，让绵密的十六分踩镲发出柔和清亮的沙沙质感。"
    ]
  }
];
