import type { DrumSongCatalogEntry } from '../../../types/drums';

/**
 * 6 focused standalone rudiment, linear coordination, ghost-note, and fill technique studies.
 */
export const DRUM_ETUDE_CATALOG: DrumSongCatalogEntry[] = [
  {
    "id": "drm-etu-single-double-roll",
    "slug": "single-double-roll-drums",
    "instrument": "drums",
    "titleZh": "单击与双击滚奏基本功",
    "titleEn": "Single & Double Stroke Roll Study",
    "composer": "军鼓基础练习 · Rudiment Study",
    "category": "etude",
    "difficulty": 5,
    "difficultyLabel": "5 级",
    "bpm": 108,
    "tempoMarking": "Steady",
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
    "totalBeats": 96,
    "noteCount": 463,
    "description": "系统训练十六分单击（RLRL）、双击（RRLL）及跨鼓组横向编配，配合稳定双脚脉冲。",
    "techniqueFocus": [
      "单击手腕均匀度",
      "双击回弹控制",
      "通鼓横向迁移"
    ],
    "accentColor": "#ea580c",
    "previewNotes": [],
    "scoreUrl": "/drum-scores/drm-etu-single-double-roll.json",
    "hasBackingTrack": false,
    "grooveStyle": "基本功滚奏 · Basic Rudiments",
    "kitPieces": [
      "kick",
      "snare",
      "hihat-pedal",
      "tom-high",
      "tom-mid",
      "tom-floor",
      "crash-left"
    ],
    "sourceRepo": "ypwhs/PianoVis",
    "sourceFile": "scripts/generate_drum_scores.mjs#etude-single-double",
    "popularityScore": 84,
    "eraOrStyle": "基本功练习 · Technique Etude",
    "detailedIntro": "单击与双击是一切架子鼓技巧的基石。本练习曲共 24 小节 108 BPM，按每四小节一轮依次循环“纯军鼓单击 → 纯军鼓双击 → 跨通鼓编配”，同时双脚保持二四拍踩镲与正拍底鼓，帮助你把孤立的打板练习直接转化为实用的鼓组控制力。",
    "practiceTips": [
      "专注监听左右手声音是否一致，尽量消除弱手偏轻或偏慢的差距。",
      "双击第二粒音善用鼓面回弹与手指轻捏，避免用大臂硬敲两下。",
      "横向跨到通鼓时保持棒尖击打高度一致，过渡如流水顺滑。"
    ]
  },
  {
    "id": "drm-etu-paradiddle-kit",
    "slug": "paradiddle-kit-drums",
    "instrument": "drums",
    "titleZh": "Paradiddle 复合跳鼓组编配",
    "titleEn": "Paradiddle Drumkit Orchestration",
    "composer": "军鼓进阶练习 · Rudiment Study",
    "category": "etude",
    "difficulty": 6,
    "difficultyLabel": "6 级",
    "bpm": 112,
    "tempoMarking": "Grooving",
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
    "totalBeats": 96,
    "noteCount": 432,
    "description": "将经典 RLRR LRLL 复合跳逐步拆解至踩镲/军鼓与叮叮镲帽/通鼓，瞬间解锁高级律动语汇。",
    "techniqueFocus": [
      "RLRR LRLL 棒法",
      "强弱重音清晰",
      "分鼓编配转化"
    ],
    "accentColor": "#ea580c",
    "previewNotes": [],
    "scoreUrl": "/drum-scores/drm-etu-paradiddle-kit.json",
    "hasBackingTrack": false,
    "grooveStyle": "复合跳律动 · Paradiddle Groove",
    "kitPieces": [
      "kick",
      "snare",
      "hihat-closed",
      "tom-mid",
      "crash-right",
      "ride",
      "ride-bell"
    ],
    "sourceRepo": "ypwhs/PianoVis",
    "sourceFile": "scripts/generate_drum_scores.mjs#etude-paradiddle",
    "popularityScore": 85,
    "eraOrStyle": "基本功练习 · Technique Etude",
    "detailedIntro": "复合跳（Paradiddle）一旦离开军鼓分到不同鼓件上，便会立刻幻化出极具现代感的律动。24 小节 112 BPM 依次经历三阶段进化：第 1 阶段纯军鼓强弱重音，第 2 阶段右手移至踩镲形成流行律动，第 3 阶段拓展至叮叮镲帽与中音通鼓，让你的基本功直接登上舞台。",
    "practiceTips": [
      "牢记每一组四个音里的第一粒重音，其余三粒保持放松轻盈。",
      "右手移到踩镲时，左手自然在军鼓上形成鬼音与重音层次。",
      "熟练后可尝试将速度提升至 124 BPM，体验流动自如的手感。"
    ]
  },
  {
    "id": "drm-etu-linear-16th",
    "slug": "linear-16th-groove-drums",
    "instrument": "drums",
    "titleZh": "Linear 16th 线性十六分律动",
    "titleEn": "Linear 16th Groove Etude",
    "composer": "现代线性鼓法 · Linear Drumming",
    "category": "etude",
    "difficulty": 7,
    "difficultyLabel": "7 级",
    "bpm": 94,
    "tempoMarking": "Crisp",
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
    "totalBeats": 96,
    "noteCount": 369,
    "description": "全曲任意时刻严格只有一个肢体发声！极度干净利落的现代融合/放克线性乐句。",
    "techniqueFocus": [
      "严格无重叠击打",
      "四肢清晰接力",
      "现代融合语汇"
    ],
    "accentColor": "#ea580c",
    "previewNotes": [],
    "scoreUrl": "/drum-scores/drm-etu-linear-16th.json",
    "hasBackingTrack": false,
    "grooveStyle": "严格线性无重叠 · Pure Linear Pocket",
    "kitPieces": [
      "kick",
      "snare",
      "hihat-closed",
      "hihat-open",
      "hihat-pedal",
      "tom-high",
      "tom-mid",
      "tom-floor"
    ],
    "sourceRepo": "ypwhs/PianoVis",
    "sourceFile": "scripts/generate_drum_scores.mjs#etude-linear-16th",
    "popularityScore": 83,
    "eraOrStyle": "现代技巧 · Linear Technique",
    "detailedIntro": "线性打法的核心铁律是“任意同一时刻绝不同时敲响两个鼓件”。24 小节 94 BPM 的全曲编排严格满足这一约束：底鼓、军鼓重音、鬼音、踩镲及通鼓像接力棒一样在十六分网格上无缝传递，听起来无比通透干净、极富立体感。",
    "practiceTips": [
      "逐粒慢速核对每拍四个十六分音符对应的唯一肢体，切忌习惯性叠加击打。",
      "特别留意军鼓鬼音与底鼓之间的紧实衔接，这是线性律动成立的关键。",
      "打开节拍器核对匀称度，追求颗颗如珠落玉盘般的清晰度。"
    ]
  },
  {
    "id": "drm-etu-hihat-independence",
    "slug": "hihat-independence-drums",
    "instrument": "drums",
    "titleZh": "踩镲左脚独立控制练习",
    "titleEn": "Hi-Hat Left-Foot Independence",
    "composer": "四肢独立训练 · Coordination Study",
    "category": "etude",
    "difficulty": 6,
    "difficultyLabel": "6 级",
    "bpm": 100,
    "tempoMarking": "Steady",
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
    "totalBeats": 96,
    "noteCount": 360,
    "description": "右手稳居叮叮镲，左脚从四分脉冲逐步挑战二四拍乃至反拍八分，彻底唤醒左脚掌控力。",
    "techniqueFocus": [
      "左脚节奏独立",
      "踏板音色控制",
      "四肢稳定解耦"
    ],
    "accentColor": "#ea580c",
    "previewNotes": [],
    "scoreUrl": "/drum-scores/drm-etu-hihat-independence.json",
    "hasBackingTrack": false,
    "grooveStyle": "左脚独立 · Pedal Ostinato",
    "kitPieces": [
      "kick",
      "snare",
      "hihat-pedal",
      "ride"
    ],
    "sourceRepo": "ypwhs/PianoVis",
    "sourceFile": "scripts/generate_drum_scores.mjs#etude-hihat-independence",
    "popularityScore": 81,
    "eraOrStyle": "基本功练习 · Technique Etude",
    "detailedIntro": "许多鼓手左手右手愈发娴熟，却容易忽视左脚的独立表达。本练习 24 小节 100 BPM 将右手固定在柔和叮叮镲八分音符上，带领左脚踩镲踏板完成三级跳：第 1–8 小节四分正拍、第 9–16 小节二四拍、第 17–24 小节反拍八分，全面提升整体时间稳定度。",
    "practiceTips": [
      "尝试用脚掌前部利落压合踩镲踏板，获得清晰饱满的“Chic”声而非闷响。",
      "在后八小节反拍八分段落，保持腰背稳固端坐，避免重心左右摇晃。",
      "配合下方“双脚踏板”特写机位，直观对照左右脚交替抬落的精准节奏。"
    ]
  },
  {
    "id": "drm-etu-ghost-notes",
    "slug": "ghost-notes-groove-drums",
    "instrument": "drums",
    "titleZh": "鬼音律动与动态层次",
    "titleEn": "Ghost Note Dynamics Groove",
    "composer": "现代鼓面控制 · Dynamic Control",
    "category": "etude",
    "difficulty": 6,
    "difficultyLabel": "6 级",
    "bpm": 92,
    "tempoMarking": "Expressive",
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
    "totalBeats": 96,
    "noteCount": 393,
    "description": "将 33 级微弱鬼音与 108 级饱满重音并置在同一把军鼓上，雕琢大师级动态呼吸。",
    "techniqueFocus": [
      "极弱贴皮鬼音",
      "重音与轻音分离",
      "律动流动弹性"
    ],
    "accentColor": "#ea580c",
    "previewNotes": [],
    "scoreUrl": "/drum-scores/drm-etu-ghost-notes.json",
    "hasBackingTrack": false,
    "grooveStyle": "细腻动态层次 · Expressive Ghosting",
    "kitPieces": [
      "kick",
      "snare",
      "hihat-closed",
      "crash-left"
    ],
    "sourceRepo": "ypwhs/PianoVis",
    "sourceFile": "scripts/generate_drum_scores.mjs#etude-ghost-notes",
    "popularityScore": 84,
    "eraOrStyle": "基本功练习 · Technique Etude",
    "detailedIntro": "让一段简单四拍子瞬间拥有“专业唱片质感”的秘密武器便是军鼓鬼音。24 小节 92 BPM 中，左手需要在饱满炸裂的二、四拍重音前后瞬间切换至极轻贴皮轻触，用细腻的颗粒感编织出如丝绸般顺滑流动的内在律动。",
    "practiceTips": [
      "把鬼音的抬棒高度控制在距离鼓皮约 2–3 厘米以内，几乎靠棒头自重落下。",
      "刚打完强重音立刻顺势“抓停”降低棒位，为下一颗鬼音做好准备。",
      "想象鬼音不是被敲出来的，而是悄然“呼吸”在伴奏缝隙中的微光。"
    ]
  },
  {
    "id": "drm-etu-tom-fills",
    "slug": "syncopated-tom-fills-drums",
    "instrument": "drums",
    "titleZh": "通鼓切分过门组合",
    "titleEn": "Syncopated Tom Fill Combinations",
    "composer": "鼓组过门训练 · Fill Workshop",
    "category": "etude",
    "difficulty": 7,
    "difficultyLabel": "7 级",
    "bpm": 116,
    "tempoMarking": "Energetic",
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
    "totalBeats": 96,
    "noteCount": 314,
    "description": "“一小节律动 + 一小节炫技过门”交替训练，掌握三种手脚穿插的高级现代切分过门。",
    "techniqueFocus": [
      "手脚穿插过门",
      "三通鼓高低编排",
      "无缝回归重拍吊镲"
    ],
    "accentColor": "#ea580c",
    "previewNotes": [],
    "scoreUrl": "/drum-scores/drm-etu-tom-fills.json",
    "hasBackingTrack": false,
    "grooveStyle": "一槽一花实战 · Groove & Fill Trading",
    "kitPieces": [
      "kick",
      "snare",
      "hihat-closed",
      "hihat-open",
      "tom-high",
      "tom-mid",
      "tom-floor",
      "crash-left",
      "crash-right"
    ],
    "sourceRepo": "ypwhs/PianoVis",
    "sourceFile": "scripts/generate_drum_scores.mjs#etude-tom-fills",
    "popularityScore": 85,
    "eraOrStyle": "基本功练习 · Technique Etude",
    "detailedIntro": "真实乐队演出里最能展现鼓手张力的便是“一槽一花”的流畅衔接。这首 24 小节 116 BPM 专项练习每逢奇数小节打稳扎实律动，偶数小节轮番演绎三套经典“底鼓+军鼓+高中低通鼓”切分过门组合，最后一拍稳稳砸回交替吊镲。",
    "practiceTips": [
      "遇到“手-手-脚”三连组合时保持呼吸流畅，避免在底鼓那一下悄悄放慢。",
      "眼睛先于双手提前半拍看向下一个要击打的通鼓，移动更果断精准。",
      "确保过门后的第一拍吊镲与底鼓齐刷刷落回原位，节奏丝毫不乱。"
    ]
  }
];
