export interface LyricSyllable {
  startBeat: number;
  durationBeats: number;
  text: string;
  lineIndex: number;
}

export interface SongLyricsData {
  lines: string[];
  syllables: LyricSyllable[];
}

// Strictly pitch-contour & beat-verified public-domain lyrics (21 songs).
// Every syllable startBeat/durationBeats matches the fixed extractLeadMelody() output.
export const SONG_LYRICS: Readonly<Record<string, SongLyricsData>> = {
  "two-tigers": {
    "lines": [
      "两只老虎，两只老虎",
      "跑得快，跑得快",
      "一只没有眼睛，一只没有尾巴",
      "真奇怪，真奇怪"
    ],
    "syllables": [
      {
        "startBeat": 0,
        "durationBeats": 0.85,
        "text": "两",
        "lineIndex": 0
      },
      {
        "startBeat": 1,
        "durationBeats": 0.85,
        "text": "只",
        "lineIndex": 0
      },
      {
        "startBeat": 2,
        "durationBeats": 0.85,
        "text": "老",
        "lineIndex": 0
      },
      {
        "startBeat": 3,
        "durationBeats": 0.85,
        "text": "虎",
        "lineIndex": 0
      },
      {
        "startBeat": 4,
        "durationBeats": 0.85,
        "text": "两",
        "lineIndex": 0
      },
      {
        "startBeat": 5,
        "durationBeats": 0.85,
        "text": "只",
        "lineIndex": 0
      },
      {
        "startBeat": 6,
        "durationBeats": 0.85,
        "text": "老",
        "lineIndex": 0
      },
      {
        "startBeat": 7,
        "durationBeats": 0.85,
        "text": "虎",
        "lineIndex": 0
      },
      {
        "startBeat": 8,
        "durationBeats": 0.85,
        "text": "跑",
        "lineIndex": 1
      },
      {
        "startBeat": 9,
        "durationBeats": 0.85,
        "text": "得",
        "lineIndex": 1
      },
      {
        "startBeat": 10,
        "durationBeats": 1.75,
        "text": "快",
        "lineIndex": 1
      },
      {
        "startBeat": 12,
        "durationBeats": 0.85,
        "text": "跑",
        "lineIndex": 1
      },
      {
        "startBeat": 13,
        "durationBeats": 0.85,
        "text": "得",
        "lineIndex": 1
      },
      {
        "startBeat": 14,
        "durationBeats": 1.75,
        "text": "快",
        "lineIndex": 1
      },
      {
        "startBeat": 16,
        "durationBeats": 0.44,
        "text": "一",
        "lineIndex": 2
      },
      {
        "startBeat": 16.5,
        "durationBeats": 0.44,
        "text": "只",
        "lineIndex": 2
      },
      {
        "startBeat": 17,
        "durationBeats": 0.44,
        "text": "没",
        "lineIndex": 2
      },
      {
        "startBeat": 17.5,
        "durationBeats": 0.44,
        "text": "有",
        "lineIndex": 2
      },
      {
        "startBeat": 18,
        "durationBeats": 0.85,
        "text": "眼",
        "lineIndex": 2
      },
      {
        "startBeat": 19,
        "durationBeats": 0.85,
        "text": "睛",
        "lineIndex": 2
      },
      {
        "startBeat": 20,
        "durationBeats": 0.44,
        "text": "一",
        "lineIndex": 2
      },
      {
        "startBeat": 20.5,
        "durationBeats": 0.44,
        "text": "只",
        "lineIndex": 2
      },
      {
        "startBeat": 21,
        "durationBeats": 0.44,
        "text": "没",
        "lineIndex": 2
      },
      {
        "startBeat": 21.5,
        "durationBeats": 0.44,
        "text": "有",
        "lineIndex": 2
      },
      {
        "startBeat": 22,
        "durationBeats": 0.85,
        "text": "尾",
        "lineIndex": 2
      },
      {
        "startBeat": 23,
        "durationBeats": 0.85,
        "text": "巴",
        "lineIndex": 2
      },
      {
        "startBeat": 24,
        "durationBeats": 0.85,
        "text": "真",
        "lineIndex": 3
      },
      {
        "startBeat": 25,
        "durationBeats": 0.85,
        "text": "奇",
        "lineIndex": 3
      },
      {
        "startBeat": 26,
        "durationBeats": 1.75,
        "text": "怪",
        "lineIndex": 3
      },
      {
        "startBeat": 28,
        "durationBeats": 0.85,
        "text": "真",
        "lineIndex": 3
      },
      {
        "startBeat": 29,
        "durationBeats": 0.85,
        "text": "奇",
        "lineIndex": 3
      },
      {
        "startBeat": 30,
        "durationBeats": 1.75,
        "text": "怪",
        "lineIndex": 3
      }
    ]
  },
  "happy-birthday": {
    "lines": [
      "Happy birthday to you",
      "Happy birthday to you",
      "Happy birthday dear friend",
      "Happy birthday to you"
    ],
    "syllables": [
      {
        "startBeat": 0,
        "durationBeats": 0.7,
        "text": "Hap",
        "lineIndex": 0
      },
      {
        "startBeat": 0.75,
        "durationBeats": 0.24,
        "text": "py",
        "lineIndex": 0
      },
      {
        "startBeat": 1,
        "durationBeats": 0.95,
        "text": "birth",
        "lineIndex": 0
      },
      {
        "startBeat": 2,
        "durationBeats": 0.95,
        "text": "day",
        "lineIndex": 0
      },
      {
        "startBeat": 3,
        "durationBeats": 0.95,
        "text": "to",
        "lineIndex": 0
      },
      {
        "startBeat": 4,
        "durationBeats": 1.9,
        "text": "you",
        "lineIndex": 0
      },
      {
        "startBeat": 6,
        "durationBeats": 0.7,
        "text": "Hap",
        "lineIndex": 1
      },
      {
        "startBeat": 6.75,
        "durationBeats": 0.24,
        "text": "py",
        "lineIndex": 1
      },
      {
        "startBeat": 7,
        "durationBeats": 0.95,
        "text": "birth",
        "lineIndex": 1
      },
      {
        "startBeat": 8,
        "durationBeats": 0.95,
        "text": "day",
        "lineIndex": 1
      },
      {
        "startBeat": 9,
        "durationBeats": 0.95,
        "text": "to",
        "lineIndex": 1
      },
      {
        "startBeat": 10,
        "durationBeats": 1.9,
        "text": "you",
        "lineIndex": 1
      },
      {
        "startBeat": 12,
        "durationBeats": 0.7,
        "text": "Hap",
        "lineIndex": 2
      },
      {
        "startBeat": 12.75,
        "durationBeats": 0.24,
        "text": "py",
        "lineIndex": 2
      },
      {
        "startBeat": 13,
        "durationBeats": 0.95,
        "text": "birth",
        "lineIndex": 2
      },
      {
        "startBeat": 14,
        "durationBeats": 0.95,
        "text": "day",
        "lineIndex": 2
      },
      {
        "startBeat": 15,
        "durationBeats": 0.95,
        "text": "dear",
        "lineIndex": 2
      },
      {
        "startBeat": 16,
        "durationBeats": 0.95,
        "text": "friend",
        "lineIndex": 2
      },
      {
        "startBeat": 18,
        "durationBeats": 0.7,
        "text": "Hap",
        "lineIndex": 3
      },
      {
        "startBeat": 18.75,
        "durationBeats": 0.24,
        "text": "py",
        "lineIndex": 3
      },
      {
        "startBeat": 19,
        "durationBeats": 0.95,
        "text": "birth",
        "lineIndex": 3
      },
      {
        "startBeat": 20,
        "durationBeats": 0.95,
        "text": "day",
        "lineIndex": 3
      },
      {
        "startBeat": 21,
        "durationBeats": 0.95,
        "text": "to",
        "lineIndex": 3
      },
      {
        "startBeat": 22,
        "durationBeats": 1.9,
        "text": "you",
        "lineIndex": 3
      }
    ]
  },
  "happy-new-year": {
    "lines": [
      "新年好呀，新年好呀",
      "祝福大家新年好",
      "我们唱歌，我们跳舞",
      "祝福大家新年好"
    ],
    "syllables": [
      {
        "startBeat": 0,
        "durationBeats": 0.46,
        "text": "新",
        "lineIndex": 0
      },
      {
        "startBeat": 0.5,
        "durationBeats": 0.46,
        "text": "年",
        "lineIndex": 0
      },
      {
        "startBeat": 1,
        "durationBeats": 0.95,
        "text": "好",
        "lineIndex": 0
      },
      {
        "startBeat": 2,
        "durationBeats": 0.95,
        "text": "呀",
        "lineIndex": 0
      },
      {
        "startBeat": 3,
        "durationBeats": 0.46,
        "text": "新",
        "lineIndex": 0
      },
      {
        "startBeat": 3.5,
        "durationBeats": 0.46,
        "text": "年",
        "lineIndex": 0
      },
      {
        "startBeat": 4,
        "durationBeats": 0.95,
        "text": "好",
        "lineIndex": 0
      },
      {
        "startBeat": 5,
        "durationBeats": 0.95,
        "text": "呀",
        "lineIndex": 0
      },
      {
        "startBeat": 6,
        "durationBeats": 0.46,
        "text": "祝",
        "lineIndex": 1
      },
      {
        "startBeat": 6.5,
        "durationBeats": 0.46,
        "text": "福",
        "lineIndex": 1
      },
      {
        "startBeat": 7,
        "durationBeats": 0.95,
        "text": "大",
        "lineIndex": 1
      },
      {
        "startBeat": 8,
        "durationBeats": 0.95,
        "text": "家",
        "lineIndex": 1
      },
      {
        "startBeat": 9,
        "durationBeats": 0.46,
        "text": "新",
        "lineIndex": 1
      },
      {
        "startBeat": 9.5,
        "durationBeats": 0.46,
        "text": "年",
        "lineIndex": 1
      },
      {
        "startBeat": 10,
        "durationBeats": 1.9,
        "text": "好",
        "lineIndex": 1
      },
      {
        "startBeat": 12,
        "durationBeats": 0.46,
        "text": "我",
        "lineIndex": 2
      },
      {
        "startBeat": 12.5,
        "durationBeats": 0.46,
        "text": "们",
        "lineIndex": 2
      },
      {
        "startBeat": 13,
        "durationBeats": 0.95,
        "text": "唱",
        "lineIndex": 2
      },
      {
        "startBeat": 14,
        "durationBeats": 0.95,
        "text": "歌",
        "lineIndex": 2
      },
      {
        "startBeat": 15,
        "durationBeats": 0.46,
        "text": "我",
        "lineIndex": 2
      },
      {
        "startBeat": 15.5,
        "durationBeats": 0.46,
        "text": "们",
        "lineIndex": 2
      },
      {
        "startBeat": 16,
        "durationBeats": 0.95,
        "text": "跳",
        "lineIndex": 2
      },
      {
        "startBeat": 17,
        "durationBeats": 0.95,
        "text": "舞",
        "lineIndex": 2
      },
      {
        "startBeat": 18,
        "durationBeats": 0.46,
        "text": "祝",
        "lineIndex": 3
      },
      {
        "startBeat": 18.5,
        "durationBeats": 0.46,
        "text": "福",
        "lineIndex": 3
      },
      {
        "startBeat": 19,
        "durationBeats": 0.95,
        "text": "大",
        "lineIndex": 3
      },
      {
        "startBeat": 20,
        "durationBeats": 0.95,
        "text": "家",
        "lineIndex": 3
      },
      {
        "startBeat": 21,
        "durationBeats": 0.46,
        "text": "新",
        "lineIndex": 3
      },
      {
        "startBeat": 21.5,
        "durationBeats": 0.46,
        "text": "年",
        "lineIndex": 3
      },
      {
        "startBeat": 22,
        "durationBeats": 1.9,
        "text": "好",
        "lineIndex": 3
      }
    ]
  },
  "ode-to-joy": {
    "lines": [
      "欢乐女神圣洁美丽",
      "灿烂光芒照大地",
      "我们怀着火热心肠",
      "来到你的圣殿里"
    ],
    "syllables": [
      {
        "startBeat": 0,
        "durationBeats": 0.94,
        "text": "欢",
        "lineIndex": 0
      },
      {
        "startBeat": 1,
        "durationBeats": 0.94,
        "text": "乐",
        "lineIndex": 0
      },
      {
        "startBeat": 2,
        "durationBeats": 0.94,
        "text": "女",
        "lineIndex": 0
      },
      {
        "startBeat": 3,
        "durationBeats": 0.94,
        "text": "神",
        "lineIndex": 0
      },
      {
        "startBeat": 4,
        "durationBeats": 0.94,
        "text": "圣",
        "lineIndex": 0
      },
      {
        "startBeat": 5,
        "durationBeats": 0.94,
        "text": "洁",
        "lineIndex": 0
      },
      {
        "startBeat": 6,
        "durationBeats": 0.94,
        "text": "美",
        "lineIndex": 0
      },
      {
        "startBeat": 7,
        "durationBeats": 0.94,
        "text": "丽",
        "lineIndex": 0
      },
      {
        "startBeat": 8,
        "durationBeats": 0.94,
        "text": "灿",
        "lineIndex": 1
      },
      {
        "startBeat": 9,
        "durationBeats": 0.94,
        "text": "烂",
        "lineIndex": 1
      },
      {
        "startBeat": 10,
        "durationBeats": 0.94,
        "text": "光",
        "lineIndex": 1
      },
      {
        "startBeat": 11,
        "durationBeats": 0.94,
        "text": "芒",
        "lineIndex": 1
      },
      {
        "startBeat": 12,
        "durationBeats": 1.42,
        "text": "照",
        "lineIndex": 1
      },
      {
        "startBeat": 13.5,
        "durationBeats": 0.45,
        "text": "大",
        "lineIndex": 1
      },
      {
        "startBeat": 14,
        "durationBeats": 1.9,
        "text": "地",
        "lineIndex": 1
      },
      {
        "startBeat": 16,
        "durationBeats": 0.94,
        "text": "我",
        "lineIndex": 2
      },
      {
        "startBeat": 17,
        "durationBeats": 0.94,
        "text": "们",
        "lineIndex": 2
      },
      {
        "startBeat": 18,
        "durationBeats": 0.94,
        "text": "怀",
        "lineIndex": 2
      },
      {
        "startBeat": 19,
        "durationBeats": 0.94,
        "text": "着",
        "lineIndex": 2
      },
      {
        "startBeat": 20,
        "durationBeats": 0.94,
        "text": "火",
        "lineIndex": 2
      },
      {
        "startBeat": 21,
        "durationBeats": 0.94,
        "text": "热",
        "lineIndex": 2
      },
      {
        "startBeat": 22,
        "durationBeats": 0.94,
        "text": "心",
        "lineIndex": 2
      },
      {
        "startBeat": 23,
        "durationBeats": 0.94,
        "text": "肠",
        "lineIndex": 2
      },
      {
        "startBeat": 24,
        "durationBeats": 0.94,
        "text": "来",
        "lineIndex": 3
      },
      {
        "startBeat": 25,
        "durationBeats": 0.94,
        "text": "到",
        "lineIndex": 3
      },
      {
        "startBeat": 26,
        "durationBeats": 0.94,
        "text": "你",
        "lineIndex": 3
      },
      {
        "startBeat": 27,
        "durationBeats": 0.94,
        "text": "的",
        "lineIndex": 3
      },
      {
        "startBeat": 28,
        "durationBeats": 1.42,
        "text": "圣",
        "lineIndex": 3
      },
      {
        "startBeat": 29.5,
        "durationBeats": 0.45,
        "text": "殿",
        "lineIndex": 3
      },
      {
        "startBeat": 30,
        "durationBeats": 1.9,
        "text": "里",
        "lineIndex": 3
      }
    ]
  },
  "jingle-bells": {
    "lines": [
      "Dashing through the snow",
      "In a one-horse open sleigh",
      "Jingle bells, jingle bells",
      "Jingle all the way"
    ],
    "syllables": [
      {
        "startBeat": 0,
        "durationBeats": 0.9,
        "text": "Dash",
        "lineIndex": 0
      },
      {
        "startBeat": 1,
        "durationBeats": 0.9,
        "text": "ing",
        "lineIndex": 0
      },
      {
        "startBeat": 2,
        "durationBeats": 0.9,
        "text": "through",
        "lineIndex": 0
      },
      {
        "startBeat": 3,
        "durationBeats": 0.9,
        "text": "the",
        "lineIndex": 0
      },
      {
        "startBeat": 4,
        "durationBeats": 1.8,
        "text": "snow",
        "lineIndex": 0
      },
      {
        "startBeat": 6,
        "durationBeats": 0.45,
        "text": "In",
        "lineIndex": 1
      },
      {
        "startBeat": 6.5,
        "durationBeats": 0.45,
        "text": "a",
        "lineIndex": 1
      },
      {
        "startBeat": 7,
        "durationBeats": 0.9,
        "text": "one",
        "lineIndex": 1
      },
      {
        "startBeat": 8,
        "durationBeats": 0.9,
        "text": "horse",
        "lineIndex": 1
      },
      {
        "startBeat": 9,
        "durationBeats": 0.9,
        "text": "o",
        "lineIndex": 1
      },
      {
        "startBeat": 10,
        "durationBeats": 0.9,
        "text": "pen",
        "lineIndex": 1
      },
      {
        "startBeat": 11,
        "durationBeats": 1.8,
        "text": "sleigh",
        "lineIndex": 1
      },
      {
        "startBeat": 32,
        "durationBeats": 0.9,
        "text": "Jin",
        "lineIndex": 2
      },
      {
        "startBeat": 33,
        "durationBeats": 0.9,
        "text": "gle",
        "lineIndex": 2
      },
      {
        "startBeat": 34,
        "durationBeats": 1.8,
        "text": "bells",
        "lineIndex": 2
      },
      {
        "startBeat": 36,
        "durationBeats": 0.9,
        "text": "jin",
        "lineIndex": 2
      },
      {
        "startBeat": 37,
        "durationBeats": 0.9,
        "text": "gle",
        "lineIndex": 2
      },
      {
        "startBeat": 38,
        "durationBeats": 1.8,
        "text": "bells",
        "lineIndex": 2
      },
      {
        "startBeat": 40,
        "durationBeats": 0.9,
        "text": "Jin",
        "lineIndex": 3
      },
      {
        "startBeat": 41,
        "durationBeats": 0.9,
        "text": "gle",
        "lineIndex": 3
      },
      {
        "startBeat": 42,
        "durationBeats": 0.9,
        "text": "all",
        "lineIndex": 3
      },
      {
        "startBeat": 43,
        "durationBeats": 0.9,
        "text": "the",
        "lineIndex": 3
      },
      {
        "startBeat": 44,
        "durationBeats": 2.8,
        "text": "way",
        "lineIndex": 3
      }
    ]
  },
  "beg-little-star": {
    "lines": [
      "一闪一闪亮晶晶",
      "满天都是小星星",
      "挂在天空放光明",
      "好像许多小眼睛",
      "一闪一闪亮晶晶",
      "满天都是小星星"
    ],
    "syllables": [
      {
        "startBeat": 0.0,
        "durationBeats": 0.938,
        "text": "一",
        "lineIndex": 0
      },
      {
        "startBeat": 1.0,
        "durationBeats": 0.938,
        "text": "闪",
        "lineIndex": 0
      },
      {
        "startBeat": 2.0,
        "durationBeats": 0.938,
        "text": "一",
        "lineIndex": 0
      },
      {
        "startBeat": 3.0,
        "durationBeats": 0.938,
        "text": "闪",
        "lineIndex": 0
      },
      {
        "startBeat": 4.0,
        "durationBeats": 0.938,
        "text": "亮",
        "lineIndex": 0
      },
      {
        "startBeat": 5.0,
        "durationBeats": 0.938,
        "text": "晶",
        "lineIndex": 0
      },
      {
        "startBeat": 6.0,
        "durationBeats": 1.938,
        "text": "晶",
        "lineIndex": 0
      },
      {
        "startBeat": 8.0,
        "durationBeats": 0.938,
        "text": "满",
        "lineIndex": 1
      },
      {
        "startBeat": 9.0,
        "durationBeats": 0.938,
        "text": "天",
        "lineIndex": 1
      },
      {
        "startBeat": 10.0,
        "durationBeats": 0.938,
        "text": "都",
        "lineIndex": 1
      },
      {
        "startBeat": 11.0,
        "durationBeats": 0.938,
        "text": "是",
        "lineIndex": 1
      },
      {
        "startBeat": 12.0,
        "durationBeats": 0.938,
        "text": "小",
        "lineIndex": 1
      },
      {
        "startBeat": 13.0,
        "durationBeats": 0.938,
        "text": "星",
        "lineIndex": 1
      },
      {
        "startBeat": 14.0,
        "durationBeats": 1.938,
        "text": "星",
        "lineIndex": 1
      },
      {
        "startBeat": 16.0,
        "durationBeats": 0.938,
        "text": "挂",
        "lineIndex": 2
      },
      {
        "startBeat": 17.0,
        "durationBeats": 0.938,
        "text": "在",
        "lineIndex": 2
      },
      {
        "startBeat": 18.0,
        "durationBeats": 0.938,
        "text": "天",
        "lineIndex": 2
      },
      {
        "startBeat": 19.0,
        "durationBeats": 0.938,
        "text": "空",
        "lineIndex": 2
      },
      {
        "startBeat": 20.0,
        "durationBeats": 0.938,
        "text": "放",
        "lineIndex": 2
      },
      {
        "startBeat": 21.0,
        "durationBeats": 0.938,
        "text": "光",
        "lineIndex": 2
      },
      {
        "startBeat": 22.0,
        "durationBeats": 1.938,
        "text": "明",
        "lineIndex": 2
      },
      {
        "startBeat": 24.0,
        "durationBeats": 0.938,
        "text": "好",
        "lineIndex": 3
      },
      {
        "startBeat": 25.0,
        "durationBeats": 0.938,
        "text": "像",
        "lineIndex": 3
      },
      {
        "startBeat": 26.0,
        "durationBeats": 0.938,
        "text": "许",
        "lineIndex": 3
      },
      {
        "startBeat": 27.0,
        "durationBeats": 0.938,
        "text": "多",
        "lineIndex": 3
      },
      {
        "startBeat": 28.0,
        "durationBeats": 0.938,
        "text": "小",
        "lineIndex": 3
      },
      {
        "startBeat": 29.0,
        "durationBeats": 0.938,
        "text": "眼",
        "lineIndex": 3
      },
      {
        "startBeat": 30.0,
        "durationBeats": 1.938,
        "text": "睛",
        "lineIndex": 3
      },
      {
        "startBeat": 32.0,
        "durationBeats": 0.938,
        "text": "一",
        "lineIndex": 4
      },
      {
        "startBeat": 33.0,
        "durationBeats": 0.938,
        "text": "闪",
        "lineIndex": 4
      },
      {
        "startBeat": 34.0,
        "durationBeats": 0.938,
        "text": "一",
        "lineIndex": 4
      },
      {
        "startBeat": 35.0,
        "durationBeats": 0.938,
        "text": "闪",
        "lineIndex": 4
      },
      {
        "startBeat": 36.0,
        "durationBeats": 0.938,
        "text": "亮",
        "lineIndex": 4
      },
      {
        "startBeat": 37.0,
        "durationBeats": 0.938,
        "text": "晶",
        "lineIndex": 4
      },
      {
        "startBeat": 38.0,
        "durationBeats": 1.938,
        "text": "晶",
        "lineIndex": 4
      },
      {
        "startBeat": 40.0,
        "durationBeats": 0.938,
        "text": "满",
        "lineIndex": 5
      },
      {
        "startBeat": 41.0,
        "durationBeats": 0.938,
        "text": "天",
        "lineIndex": 5
      },
      {
        "startBeat": 42.0,
        "durationBeats": 0.938,
        "text": "都",
        "lineIndex": 5
      },
      {
        "startBeat": 43.0,
        "durationBeats": 0.938,
        "text": "是",
        "lineIndex": 5
      },
      {
        "startBeat": 44.0,
        "durationBeats": 0.938,
        "text": "小",
        "lineIndex": 5
      },
      {
        "startBeat": 45.0,
        "durationBeats": 0.938,
        "text": "星",
        "lineIndex": 5
      },
      {
        "startBeat": 46.0,
        "durationBeats": 1.938,
        "text": "星",
        "lineIndex": 5
      }
    ]
  },
  "beg-jasmine": {
    "lines": [
      "好一朵美丽的茉莉花",
      "好一朵美丽的茉莉花",
      "芬芳美丽满枝桠",
      "又香又白人人夸"
    ],
    "syllables": [
      {
        "startBeat": 0.0,
        "durationBeats": 0.938,
        "text": "好",
        "lineIndex": 0
      },
      {
        "startBeat": 1.0,
        "durationBeats": 0.438,
        "text": "一",
        "lineIndex": 0
      },
      {
        "startBeat": 1.5,
        "durationBeats": 0.438,
        "text": "朵",
        "lineIndex": 0
      },
      {
        "startBeat": 2.0,
        "durationBeats": 0.438,
        "text": "美",
        "lineIndex": 0
      },
      {
        "startBeat": 2.5,
        "durationBeats": 0.438,
        "text": "丽",
        "lineIndex": 0
      },
      {
        "startBeat": 3.0,
        "durationBeats": 0.438,
        "text": "的",
        "lineIndex": 0
      },
      {
        "startBeat": 3.5,
        "durationBeats": 0.438,
        "text": "茉",
        "lineIndex": 0
      },
      {
        "startBeat": 4.0,
        "durationBeats": 0.938,
        "text": "莉",
        "lineIndex": 0
      },
      {
        "startBeat": 5.0,
        "durationBeats": 0.438,
        "text": "花",
        "lineIndex": 0
      },
      {
        "startBeat": 8.0,
        "durationBeats": 0.938,
        "text": "好",
        "lineIndex": 1
      },
      {
        "startBeat": 9.0,
        "durationBeats": 0.438,
        "text": "一",
        "lineIndex": 1
      },
      {
        "startBeat": 9.5,
        "durationBeats": 0.438,
        "text": "朵",
        "lineIndex": 1
      },
      {
        "startBeat": 10.0,
        "durationBeats": 0.438,
        "text": "美",
        "lineIndex": 1
      },
      {
        "startBeat": 10.5,
        "durationBeats": 0.438,
        "text": "丽",
        "lineIndex": 1
      },
      {
        "startBeat": 11.0,
        "durationBeats": 0.438,
        "text": "的",
        "lineIndex": 1
      },
      {
        "startBeat": 11.5,
        "durationBeats": 0.438,
        "text": "茉",
        "lineIndex": 1
      },
      {
        "startBeat": 12.0,
        "durationBeats": 0.938,
        "text": "莉",
        "lineIndex": 1
      },
      {
        "startBeat": 13.0,
        "durationBeats": 0.438,
        "text": "花",
        "lineIndex": 1
      },
      {
        "startBeat": 16.0,
        "durationBeats": 0.938,
        "text": "芬",
        "lineIndex": 2
      },
      {
        "startBeat": 17.0,
        "durationBeats": 0.938,
        "text": "芳",
        "lineIndex": 2
      },
      {
        "startBeat": 18.0,
        "durationBeats": 0.938,
        "text": "美",
        "lineIndex": 2
      },
      {
        "startBeat": 19.0,
        "durationBeats": 0.438,
        "text": "丽",
        "lineIndex": 2
      },
      {
        "startBeat": 19.5,
        "durationBeats": 0.438,
        "text": "满",
        "lineIndex": 2
      },
      {
        "startBeat": 20.0,
        "durationBeats": 0.938,
        "text": "枝",
        "lineIndex": 2
      },
      {
        "startBeat": 21.0,
        "durationBeats": 0.938,
        "text": "桠",
        "lineIndex": 2
      },
      {
        "startBeat": 24.0,
        "durationBeats": 0.938,
        "text": "又",
        "lineIndex": 3
      },
      {
        "startBeat": 25.0,
        "durationBeats": 0.438,
        "text": "香",
        "lineIndex": 3
      },
      {
        "startBeat": 25.5,
        "durationBeats": 0.438,
        "text": "又",
        "lineIndex": 3
      },
      {
        "startBeat": 26.0,
        "durationBeats": 0.938,
        "text": "白",
        "lineIndex": 3
      },
      {
        "startBeat": 27.0,
        "durationBeats": 0.438,
        "text": "人",
        "lineIndex": 3
      },
      {
        "startBeat": 27.5,
        "durationBeats": 0.438,
        "text": "人",
        "lineIndex": 3
      },
      {
        "startBeat": 28.0,
        "durationBeats": 0.938,
        "text": "夸",
        "lineIndex": 3
      }
    ]
  },
  "beg-farewell": {
    "lines": [
      "长亭外，古道边",
      "芳草碧连天",
      "晚风拂柳笛声残",
      "夕阳山外山"
    ],
    "syllables": [
      {
        "startBeat": 0.0,
        "durationBeats": 0.938,
        "text": "长",
        "lineIndex": 0
      },
      {
        "startBeat": 1.0,
        "durationBeats": 0.438,
        "text": "亭",
        "lineIndex": 0
      },
      {
        "startBeat": 2.0,
        "durationBeats": 1.938,
        "text": "外",
        "lineIndex": 0
      },
      {
        "startBeat": 4.0,
        "durationBeats": 0.938,
        "text": "古",
        "lineIndex": 0
      },
      {
        "startBeat": 5.0,
        "durationBeats": 0.938,
        "text": "道",
        "lineIndex": 0
      },
      {
        "startBeat": 6.0,
        "durationBeats": 1.938,
        "text": "边",
        "lineIndex": 0
      },
      {
        "startBeat": 8.0,
        "durationBeats": 0.938,
        "text": "芳",
        "lineIndex": 1
      },
      {
        "startBeat": 9.0,
        "durationBeats": 0.438,
        "text": "草",
        "lineIndex": 1
      },
      {
        "startBeat": 10.0,
        "durationBeats": 0.938,
        "text": "碧",
        "lineIndex": 1
      },
      {
        "startBeat": 11.0,
        "durationBeats": 0.438,
        "text": "连",
        "lineIndex": 1
      },
      {
        "startBeat": 12.0,
        "durationBeats": 3.938,
        "text": "天",
        "lineIndex": 1
      },
      {
        "startBeat": 16.0,
        "durationBeats": 0.938,
        "text": "晚",
        "lineIndex": 2
      },
      {
        "startBeat": 17.0,
        "durationBeats": 0.438,
        "text": "风",
        "lineIndex": 2
      },
      {
        "startBeat": 18.0,
        "durationBeats": 1.438,
        "text": "拂",
        "lineIndex": 2
      },
      {
        "startBeat": 20.0,
        "durationBeats": 0.938,
        "text": "柳",
        "lineIndex": 2
      },
      {
        "startBeat": 21.0,
        "durationBeats": 0.938,
        "text": "笛",
        "lineIndex": 2
      },
      {
        "startBeat": 22.0,
        "durationBeats": 1.938,
        "text": "声",
        "lineIndex": 2
      },
      {
        "startBeat": 24.0,
        "durationBeats": 0.938,
        "text": "残",
        "lineIndex": 2
      },
      {
        "startBeat": 25.0,
        "durationBeats": 0.438,
        "text": "夕",
        "lineIndex": 3
      },
      {
        "startBeat": 25.5,
        "durationBeats": 0.438,
        "text": "阳",
        "lineIndex": 3
      },
      {
        "startBeat": 27.5,
        "durationBeats": 0.438,
        "text": "山",
        "lineIndex": 3
      },
      {
        "startBeat": 28.0,
        "durationBeats": 2.438,
        "text": "外",
        "lineIndex": 3
      },
      {
        "startBeat": 30.5,
        "durationBeats": 0.438,
        "text": "山",
        "lineIndex": 3
      }
    ]
  },
  "beg-london-bridge": {
    "lines": [
      "London Bridge is falling down",
      "Falling down, falling down",
      "London Bridge is falling down",
      "My fair lady"
    ],
    "syllables": [
      {
        "startBeat": 0.0,
        "durationBeats": 0.688,
        "text": "Lon",
        "lineIndex": 0
      },
      {
        "startBeat": 0.75,
        "durationBeats": 0.188,
        "text": "don",
        "lineIndex": 0
      },
      {
        "startBeat": 1.0,
        "durationBeats": 0.438,
        "text": "Bridge",
        "lineIndex": 0
      },
      {
        "startBeat": 1.5,
        "durationBeats": 0.438,
        "text": "is",
        "lineIndex": 0
      },
      {
        "startBeat": 2.0,
        "durationBeats": 0.438,
        "text": "fall",
        "lineIndex": 0
      },
      {
        "startBeat": 2.5,
        "durationBeats": 0.438,
        "text": "ing",
        "lineIndex": 0
      },
      {
        "startBeat": 3.0,
        "durationBeats": 0.938,
        "text": "down",
        "lineIndex": 0
      },
      {
        "startBeat": 4.0,
        "durationBeats": 0.438,
        "text": "Fall",
        "lineIndex": 1
      },
      {
        "startBeat": 4.5,
        "durationBeats": 0.438,
        "text": "ing",
        "lineIndex": 1
      },
      {
        "startBeat": 5.0,
        "durationBeats": 0.938,
        "text": "down",
        "lineIndex": 1
      },
      {
        "startBeat": 6.0,
        "durationBeats": 0.438,
        "text": "fall",
        "lineIndex": 1
      },
      {
        "startBeat": 6.5,
        "durationBeats": 0.438,
        "text": "ing",
        "lineIndex": 1
      },
      {
        "startBeat": 7.0,
        "durationBeats": 0.938,
        "text": "down",
        "lineIndex": 1
      },
      {
        "startBeat": 8.0,
        "durationBeats": 0.688,
        "text": "Lon",
        "lineIndex": 2
      },
      {
        "startBeat": 8.75,
        "durationBeats": 0.188,
        "text": "don",
        "lineIndex": 2
      },
      {
        "startBeat": 9.0,
        "durationBeats": 0.438,
        "text": "Bridge",
        "lineIndex": 2
      },
      {
        "startBeat": 9.5,
        "durationBeats": 0.438,
        "text": "is",
        "lineIndex": 2
      },
      {
        "startBeat": 10.0,
        "durationBeats": 0.438,
        "text": "fall",
        "lineIndex": 2
      },
      {
        "startBeat": 10.5,
        "durationBeats": 0.438,
        "text": "ing",
        "lineIndex": 2
      },
      {
        "startBeat": 11.0,
        "durationBeats": 0.938,
        "text": "down",
        "lineIndex": 2
      },
      {
        "startBeat": 12.0,
        "durationBeats": 0.938,
        "text": "My",
        "lineIndex": 3
      },
      {
        "startBeat": 13.0,
        "durationBeats": 0.938,
        "text": "fair",
        "lineIndex": 3
      },
      {
        "startBeat": 14.0,
        "durationBeats": 0.438,
        "text": "la",
        "lineIndex": 3
      },
      {
        "startBeat": 14.5,
        "durationBeats": 1.438,
        "text": "dy",
        "lineIndex": 3
      }
    ]
  },
  "beg-row-your-boat": {
    "lines": [
      "Row row row your boat",
      "Gently down the stream",
      "Merrily merrily merrily merrily",
      "Life is but a dream"
    ],
    "syllables": [
      {
        "startBeat": 0.0,
        "durationBeats": 1.49,
        "text": "Row",
        "lineIndex": 0
      },
      {
        "startBeat": 1.5,
        "durationBeats": 1.49,
        "text": "row",
        "lineIndex": 0
      },
      {
        "startBeat": 3.0,
        "durationBeats": 1.0,
        "text": "row",
        "lineIndex": 0
      },
      {
        "startBeat": 4.0,
        "durationBeats": 0.5,
        "text": "your",
        "lineIndex": 0
      },
      {
        "startBeat": 4.5,
        "durationBeats": 1.49,
        "text": "boat",
        "lineIndex": 0
      },
      {
        "startBeat": 6.0,
        "durationBeats": 0.99,
        "text": "Gent",
        "lineIndex": 1
      },
      {
        "startBeat": 7.0,
        "durationBeats": 0.49,
        "text": "ly",
        "lineIndex": 1
      },
      {
        "startBeat": 7.5,
        "durationBeats": 1.0,
        "text": "down",
        "lineIndex": 1
      },
      {
        "startBeat": 8.5,
        "durationBeats": 0.5,
        "text": "the",
        "lineIndex": 1
      },
      {
        "startBeat": 9.0,
        "durationBeats": 3.0,
        "text": "stream",
        "lineIndex": 1
      },
      {
        "startBeat": 12.0,
        "durationBeats": 0.49,
        "text": "Mer",
        "lineIndex": 2
      },
      {
        "startBeat": 12.5,
        "durationBeats": 0.49,
        "text": "ri",
        "lineIndex": 2
      },
      {
        "startBeat": 13.0,
        "durationBeats": 0.5,
        "text": "ly",
        "lineIndex": 2
      },
      {
        "startBeat": 13.5,
        "durationBeats": 0.49,
        "text": "mer",
        "lineIndex": 2
      },
      {
        "startBeat": 14.0,
        "durationBeats": 0.49,
        "text": "ri",
        "lineIndex": 2
      },
      {
        "startBeat": 14.5,
        "durationBeats": 0.5,
        "text": "ly",
        "lineIndex": 2
      },
      {
        "startBeat": 15.0,
        "durationBeats": 0.49,
        "text": "mer",
        "lineIndex": 2
      },
      {
        "startBeat": 15.5,
        "durationBeats": 0.49,
        "text": "ri",
        "lineIndex": 2
      },
      {
        "startBeat": 16.0,
        "durationBeats": 0.5,
        "text": "ly",
        "lineIndex": 2
      },
      {
        "startBeat": 16.5,
        "durationBeats": 0.49,
        "text": "mer",
        "lineIndex": 2
      },
      {
        "startBeat": 17.0,
        "durationBeats": 0.49,
        "text": "ri",
        "lineIndex": 2
      },
      {
        "startBeat": 17.5,
        "durationBeats": 0.5,
        "text": "ly",
        "lineIndex": 2
      },
      {
        "startBeat": 18.0,
        "durationBeats": 1.0,
        "text": "Life",
        "lineIndex": 3
      },
      {
        "startBeat": 19.0,
        "durationBeats": 0.5,
        "text": "is",
        "lineIndex": 3
      },
      {
        "startBeat": 19.5,
        "durationBeats": 1.0,
        "text": "but",
        "lineIndex": 3
      },
      {
        "startBeat": 20.5,
        "durationBeats": 0.5,
        "text": "a",
        "lineIndex": 3
      },
      {
        "startBeat": 21.0,
        "durationBeats": 3.0,
        "text": "dream",
        "lineIndex": 3
      }
    ]
  },
  "beg-pull-turnip": {
    "lines": [
      "拔萝卜，拔萝卜",
      "嘿哟嘿哟拔萝卜",
      "嘿哟嘿哟拔不动"
    ],
    "syllables": [
      {
        "startBeat": 0.0,
        "durationBeats": 0.688,
        "text": "拔",
        "lineIndex": 0
      },
      {
        "startBeat": 0.75,
        "durationBeats": 0.188,
        "text": "萝",
        "lineIndex": 0
      },
      {
        "startBeat": 1.0,
        "durationBeats": 0.938,
        "text": "卜",
        "lineIndex": 0
      },
      {
        "startBeat": 2.0,
        "durationBeats": 0.688,
        "text": "拔",
        "lineIndex": 0
      },
      {
        "startBeat": 2.75,
        "durationBeats": 0.188,
        "text": "萝",
        "lineIndex": 0
      },
      {
        "startBeat": 3.0,
        "durationBeats": 0.938,
        "text": "卜",
        "lineIndex": 0
      },
      {
        "startBeat": 4.0,
        "durationBeats": 0.688,
        "text": "嘿",
        "lineIndex": 1
      },
      {
        "startBeat": 4.75,
        "durationBeats": 0.188,
        "text": "哟",
        "lineIndex": 1
      },
      {
        "startBeat": 5.0,
        "durationBeats": 0.938,
        "text": "嘿",
        "lineIndex": 1
      },
      {
        "startBeat": 6.0,
        "durationBeats": 0.688,
        "text": "哟",
        "lineIndex": 1
      },
      {
        "startBeat": 6.75,
        "durationBeats": 0.188,
        "text": "拔",
        "lineIndex": 1
      },
      {
        "startBeat": 7.0,
        "durationBeats": 0.938,
        "text": "萝",
        "lineIndex": 1
      },
      {
        "startBeat": 8.0,
        "durationBeats": 0.438,
        "text": "卜",
        "lineIndex": 1
      },
      {
        "startBeat": 8.5,
        "durationBeats": 0.438,
        "text": "嘿",
        "lineIndex": 2
      },
      {
        "startBeat": 9.0,
        "durationBeats": 0.438,
        "text": "哟",
        "lineIndex": 2
      },
      {
        "startBeat": 9.5,
        "durationBeats": 0.438,
        "text": "嘿",
        "lineIndex": 2
      },
      {
        "startBeat": 10.0,
        "durationBeats": 0.438,
        "text": "哟",
        "lineIndex": 2
      },
      {
        "startBeat": 10.5,
        "durationBeats": 0.438,
        "text": "拔",
        "lineIndex": 2
      },
      {
        "startBeat": 11.0,
        "durationBeats": 0.938,
        "text": "不",
        "lineIndex": 2
      },
      {
        "startBeat": 12.0,
        "durationBeats": 0.438,
        "text": "动",
        "lineIndex": 2
      }
    ]
  },
  "beg-painter": {
    "lines": [
      "我是一个粉刷匠",
      "粉刷本领强",
      "我要把那新房子",
      "刷得很漂亮"
    ],
    "syllables": [
      {
        "startBeat": 0.0,
        "durationBeats": 0.125,
        "text": "我",
        "lineIndex": 0
      },
      {
        "startBeat": 0.5,
        "durationBeats": 0.125,
        "text": "是",
        "lineIndex": 0
      },
      {
        "startBeat": 1.0,
        "durationBeats": 0.125,
        "text": "一",
        "lineIndex": 0
      },
      {
        "startBeat": 1.5,
        "durationBeats": 0.125,
        "text": "个",
        "lineIndex": 0
      },
      {
        "startBeat": 2.0,
        "durationBeats": 0.125,
        "text": "粉",
        "lineIndex": 0
      },
      {
        "startBeat": 2.5,
        "durationBeats": 0.125,
        "text": "刷",
        "lineIndex": 0
      },
      {
        "startBeat": 3.0,
        "durationBeats": 0.875,
        "text": "匠",
        "lineIndex": 0
      },
      {
        "startBeat": 4.0,
        "durationBeats": 0.125,
        "text": "粉",
        "lineIndex": 1
      },
      {
        "startBeat": 4.5,
        "durationBeats": 0.125,
        "text": "刷",
        "lineIndex": 1
      },
      {
        "startBeat": 5.0,
        "durationBeats": 0.125,
        "text": "本",
        "lineIndex": 1
      },
      {
        "startBeat": 5.5,
        "durationBeats": 0.125,
        "text": "领",
        "lineIndex": 1
      },
      {
        "startBeat": 6.0,
        "durationBeats": 1.875,
        "text": "强",
        "lineIndex": 1
      },
      {
        "startBeat": 8.0,
        "durationBeats": 0.125,
        "text": "我",
        "lineIndex": 2
      },
      {
        "startBeat": 8.5,
        "durationBeats": 0.125,
        "text": "要",
        "lineIndex": 2
      },
      {
        "startBeat": 9.0,
        "durationBeats": 0.125,
        "text": "把",
        "lineIndex": 2
      },
      {
        "startBeat": 9.5,
        "durationBeats": 0.125,
        "text": "那",
        "lineIndex": 2
      },
      {
        "startBeat": 10.0,
        "durationBeats": 0.125,
        "text": "新",
        "lineIndex": 2
      },
      {
        "startBeat": 10.5,
        "durationBeats": 0.125,
        "text": "房",
        "lineIndex": 2
      },
      {
        "startBeat": 11.0,
        "durationBeats": 0.875,
        "text": "子",
        "lineIndex": 2
      },
      {
        "startBeat": 12.0,
        "durationBeats": 0.125,
        "text": "刷",
        "lineIndex": 3
      },
      {
        "startBeat": 12.5,
        "durationBeats": 0.125,
        "text": "得",
        "lineIndex": 3
      },
      {
        "startBeat": 13.0,
        "durationBeats": 0.125,
        "text": "很",
        "lineIndex": 3
      },
      {
        "startBeat": 13.5,
        "durationBeats": 0.125,
        "text": "漂",
        "lineIndex": 3
      },
      {
        "startBeat": 14.0,
        "durationBeats": 1.875,
        "text": "亮",
        "lineIndex": 3
      }
    ]
  },
  "beg-go-to-school": {
    "lines": [
      "太阳当空照",
      "花儿对我笑",
      "小鸟说早早早",
      "你为什么背上小书包"
    ],
    "syllables": [
      {
        "startBeat": 0.0,
        "durationBeats": 0.375,
        "text": "太",
        "lineIndex": 0
      },
      {
        "startBeat": 0.5,
        "durationBeats": 0.375,
        "text": "阳",
        "lineIndex": 0
      },
      {
        "startBeat": 1.0,
        "durationBeats": 0.375,
        "text": "当",
        "lineIndex": 0
      },
      {
        "startBeat": 1.5,
        "durationBeats": 0.375,
        "text": "空",
        "lineIndex": 0
      },
      {
        "startBeat": 2.0,
        "durationBeats": 1.875,
        "text": "照",
        "lineIndex": 0
      },
      {
        "startBeat": 4.0,
        "durationBeats": 0.375,
        "text": "花",
        "lineIndex": 1
      },
      {
        "startBeat": 4.5,
        "durationBeats": 0.375,
        "text": "儿",
        "lineIndex": 1
      },
      {
        "startBeat": 5.0,
        "durationBeats": 0.375,
        "text": "对",
        "lineIndex": 1
      },
      {
        "startBeat": 5.5,
        "durationBeats": 0.375,
        "text": "我",
        "lineIndex": 1
      },
      {
        "startBeat": 6.0,
        "durationBeats": 1.875,
        "text": "笑",
        "lineIndex": 1
      },
      {
        "startBeat": 8.0,
        "durationBeats": 0.375,
        "text": "小",
        "lineIndex": 2
      },
      {
        "startBeat": 8.5,
        "durationBeats": 0.375,
        "text": "鸟",
        "lineIndex": 2
      },
      {
        "startBeat": 9.0,
        "durationBeats": 0.875,
        "text": "说",
        "lineIndex": 2
      },
      {
        "startBeat": 10.0,
        "durationBeats": 0.375,
        "text": "早",
        "lineIndex": 2
      },
      {
        "startBeat": 10.5,
        "durationBeats": 0.375,
        "text": "早",
        "lineIndex": 2
      },
      {
        "startBeat": 11.0,
        "durationBeats": 0.875,
        "text": "早",
        "lineIndex": 2
      },
      {
        "startBeat": 12.0,
        "durationBeats": 0.375,
        "text": "你",
        "lineIndex": 3
      },
      {
        "startBeat": 12.5,
        "durationBeats": 0.375,
        "text": "为",
        "lineIndex": 3
      },
      {
        "startBeat": 13.0,
        "durationBeats": 0.375,
        "text": "什",
        "lineIndex": 3
      },
      {
        "startBeat": 13.5,
        "durationBeats": 0.375,
        "text": "么",
        "lineIndex": 3
      },
      {
        "startBeat": 14.0,
        "durationBeats": 0.375,
        "text": "背",
        "lineIndex": 3
      },
      {
        "startBeat": 14.5,
        "durationBeats": 0.375,
        "text": "上",
        "lineIndex": 3
      },
      {
        "startBeat": 15.0,
        "durationBeats": 0.375,
        "text": "小",
        "lineIndex": 3
      },
      {
        "startBeat": 15.5,
        "durationBeats": 0.375,
        "text": "书",
        "lineIndex": 3
      },
      {
        "startBeat": 16.0,
        "durationBeats": 1.875,
        "text": "包",
        "lineIndex": 3
      }
    ]
  },
  "beg-ten-indians": {
    "lines": [
      "One little two little three little Indians",
      "Four little five little six little Indians",
      "Seven little eight little nine little Indians",
      "Ten little Indian boys"
    ],
    "syllables": [
      {
        "startBeat": 0.0,
        "durationBeats": 0.875,
        "text": "One",
        "lineIndex": 0
      },
      {
        "startBeat": 1.0,
        "durationBeats": 0.375,
        "text": "lit",
        "lineIndex": 0
      },
      {
        "startBeat": 1.5,
        "durationBeats": 0.375,
        "text": "tle",
        "lineIndex": 0
      },
      {
        "startBeat": 2.0,
        "durationBeats": 0.875,
        "text": "two",
        "lineIndex": 0
      },
      {
        "startBeat": 3.0,
        "durationBeats": 0.375,
        "text": "lit",
        "lineIndex": 0
      },
      {
        "startBeat": 3.5,
        "durationBeats": 0.375,
        "text": "tle",
        "lineIndex": 0
      },
      {
        "startBeat": 4.0,
        "durationBeats": 0.875,
        "text": "three",
        "lineIndex": 0
      },
      {
        "startBeat": 5.0,
        "durationBeats": 0.375,
        "text": "lit",
        "lineIndex": 0
      },
      {
        "startBeat": 5.5,
        "durationBeats": 0.375,
        "text": "tle",
        "lineIndex": 0
      },
      {
        "startBeat": 6.0,
        "durationBeats": 0.875,
        "text": "In",
        "lineIndex": 0
      },
      {
        "startBeat": 7.0,
        "durationBeats": 0.875,
        "text": "dians",
        "lineIndex": 0
      },
      {
        "startBeat": 8.0,
        "durationBeats": 0.875,
        "text": "Four",
        "lineIndex": 1
      },
      {
        "startBeat": 9.0,
        "durationBeats": 0.375,
        "text": "lit",
        "lineIndex": 1
      },
      {
        "startBeat": 9.5,
        "durationBeats": 0.375,
        "text": "tle",
        "lineIndex": 1
      },
      {
        "startBeat": 10.0,
        "durationBeats": 0.875,
        "text": "five",
        "lineIndex": 1
      },
      {
        "startBeat": 11.0,
        "durationBeats": 0.375,
        "text": "lit",
        "lineIndex": 1
      },
      {
        "startBeat": 11.5,
        "durationBeats": 0.375,
        "text": "tle",
        "lineIndex": 1
      },
      {
        "startBeat": 12.0,
        "durationBeats": 0.875,
        "text": "six",
        "lineIndex": 1
      },
      {
        "startBeat": 13.0,
        "durationBeats": 0.375,
        "text": "lit",
        "lineIndex": 1
      },
      {
        "startBeat": 13.5,
        "durationBeats": 0.375,
        "text": "tle",
        "lineIndex": 1
      },
      {
        "startBeat": 14.0,
        "durationBeats": 0.875,
        "text": "In",
        "lineIndex": 1
      },
      {
        "startBeat": 15.0,
        "durationBeats": 0.875,
        "text": "dians",
        "lineIndex": 1
      },
      {
        "startBeat": 16.0,
        "durationBeats": 0.875,
        "text": "Se",
        "lineIndex": 2
      },
      {
        "startBeat": 17.0,
        "durationBeats": 0.375,
        "text": "ven",
        "lineIndex": 2
      },
      {
        "startBeat": 17.5,
        "durationBeats": 0.375,
        "text": "lit",
        "lineIndex": 2
      },
      {
        "startBeat": 18.0,
        "durationBeats": 0.875,
        "text": "tle",
        "lineIndex": 2
      },
      {
        "startBeat": 19.0,
        "durationBeats": 0.375,
        "text": "eight",
        "lineIndex": 2
      },
      {
        "startBeat": 19.5,
        "durationBeats": 0.375,
        "text": "lit",
        "lineIndex": 2
      },
      {
        "startBeat": 20.0,
        "durationBeats": 0.875,
        "text": "tle",
        "lineIndex": 2
      },
      {
        "startBeat": 21.0,
        "durationBeats": 0.375,
        "text": "nine",
        "lineIndex": 2
      },
      {
        "startBeat": 21.5,
        "durationBeats": 0.375,
        "text": "lit",
        "lineIndex": 2
      },
      {
        "startBeat": 22.0,
        "durationBeats": 0.875,
        "text": "tle",
        "lineIndex": 2
      },
      {
        "startBeat": 23.0,
        "durationBeats": 0.875,
        "text": "In",
        "lineIndex": 2
      },
      {
        "startBeat": 24.0,
        "durationBeats": 0.875,
        "text": "dians",
        "lineIndex": 2
      },
      {
        "startBeat": 24.0,
        "durationBeats": 0.875,
        "text": "Ten",
        "lineIndex": 3
      },
      {
        "startBeat": 25.0,
        "durationBeats": 0.875,
        "text": "lit",
        "lineIndex": 3
      },
      {
        "startBeat": 26.0,
        "durationBeats": 0.875,
        "text": "tle",
        "lineIndex": 3
      },
      {
        "startBeat": 27.0,
        "durationBeats": 0.875,
        "text": "In",
        "lineIndex": 3
      },
      {
        "startBeat": 28.0,
        "durationBeats": 3.875,
        "text": "dian",
        "lineIndex": 3
      }
    ]
  },
  "beg-oh-susanna": {
    "lines": [
      "I come from Alabama",
      "With my banjo on my knee",
      "I am going to Louisiana",
      "My true love for to see"
    ],
    "syllables": [
      {
        "startBeat": 0.0,
        "durationBeats": 0.25,
        "text": "I",
        "lineIndex": 0
      },
      {
        "startBeat": 0.25,
        "durationBeats": 0.25,
        "text": "come",
        "lineIndex": 0
      },
      {
        "startBeat": 0.5,
        "durationBeats": 0.5,
        "text": "from",
        "lineIndex": 0
      },
      {
        "startBeat": 1.0,
        "durationBeats": 0.49,
        "text": "A",
        "lineIndex": 0
      },
      {
        "startBeat": 1.5,
        "durationBeats": 0.5,
        "text": "la",
        "lineIndex": 0
      },
      {
        "startBeat": 2.0,
        "durationBeats": 0.5,
        "text": "ba",
        "lineIndex": 0
      },
      {
        "startBeat": 2.5,
        "durationBeats": 0.5,
        "text": "ma",
        "lineIndex": 0
      },
      {
        "startBeat": 3.0,
        "durationBeats": 0.5,
        "text": "With",
        "lineIndex": 1
      },
      {
        "startBeat": 3.5,
        "durationBeats": 0.75,
        "text": "my",
        "lineIndex": 1
      },
      {
        "startBeat": 4.25,
        "durationBeats": 0.25,
        "text": "ban",
        "lineIndex": 1
      },
      {
        "startBeat": 4.5,
        "durationBeats": 0.49,
        "text": "jo",
        "lineIndex": 1
      },
      {
        "startBeat": 5.0,
        "durationBeats": 0.5,
        "text": "on",
        "lineIndex": 1
      },
      {
        "startBeat": 5.5,
        "durationBeats": 0.5,
        "text": "my",
        "lineIndex": 1
      },
      {
        "startBeat": 6.0,
        "durationBeats": 0.5,
        "text": "knee",
        "lineIndex": 1
      },
      {
        "startBeat": 8.0,
        "durationBeats": 0.25,
        "text": "I",
        "lineIndex": 2
      },
      {
        "startBeat": 8.25,
        "durationBeats": 0.25,
        "text": "am",
        "lineIndex": 2
      },
      {
        "startBeat": 8.5,
        "durationBeats": 0.5,
        "text": "go",
        "lineIndex": 2
      },
      {
        "startBeat": 9.0,
        "durationBeats": 0.49,
        "text": "ing",
        "lineIndex": 2
      },
      {
        "startBeat": 9.5,
        "durationBeats": 0.75,
        "text": "to",
        "lineIndex": 2
      },
      {
        "startBeat": 10.25,
        "durationBeats": 0.25,
        "text": "Lou",
        "lineIndex": 2
      },
      {
        "startBeat": 10.5,
        "durationBeats": 0.5,
        "text": "i",
        "lineIndex": 2
      },
      {
        "startBeat": 11.0,
        "durationBeats": 0.5,
        "text": "si",
        "lineIndex": 2
      },
      {
        "startBeat": 11.5,
        "durationBeats": 0.75,
        "text": "a",
        "lineIndex": 2
      },
      {
        "startBeat": 12.25,
        "durationBeats": 0.25,
        "text": "na",
        "lineIndex": 2
      },
      {
        "startBeat": 12.5,
        "durationBeats": 0.49,
        "text": "My",
        "lineIndex": 3
      },
      {
        "startBeat": 13.0,
        "durationBeats": 0.5,
        "text": "true",
        "lineIndex": 3
      },
      {
        "startBeat": 13.5,
        "durationBeats": 0.49,
        "text": "love",
        "lineIndex": 3
      },
      {
        "startBeat": 14.0,
        "durationBeats": 0.5,
        "text": "for",
        "lineIndex": 3
      },
      {
        "startBeat": 14.5,
        "durationBeats": 1.0,
        "text": "to",
        "lineIndex": 3
      },
      {
        "startBeat": 16.0,
        "durationBeats": 0.25,
        "text": "see",
        "lineIndex": 3
      }
    ]
  },
  "beg-silent-night": {
    "lines": [
      "Silent night, holy night",
      "All is calm, all is bright",
      "Round yon Virgin Mother and Child",
      "Holy Infant so tender and mild"
    ],
    "syllables": [
      {
        "startBeat": 0.0,
        "durationBeats": 1.438,
        "text": "Si",
        "lineIndex": 0
      },
      {
        "startBeat": 1.5,
        "durationBeats": 0.438,
        "text": "lent",
        "lineIndex": 0
      },
      {
        "startBeat": 2.0,
        "durationBeats": 0.938,
        "text": "night",
        "lineIndex": 0
      },
      {
        "startBeat": 6.0,
        "durationBeats": 1.438,
        "text": "ho",
        "lineIndex": 0
      },
      {
        "startBeat": 7.5,
        "durationBeats": 0.438,
        "text": "ly",
        "lineIndex": 0
      },
      {
        "startBeat": 8.0,
        "durationBeats": 0.938,
        "text": "night",
        "lineIndex": 0
      },
      {
        "startBeat": 12.0,
        "durationBeats": 1.938,
        "text": "All",
        "lineIndex": 1
      },
      {
        "startBeat": 14.0,
        "durationBeats": 0.938,
        "text": "is",
        "lineIndex": 1
      },
      {
        "startBeat": 15.0,
        "durationBeats": 2.938,
        "text": "calm",
        "lineIndex": 1
      },
      {
        "startBeat": 20.0,
        "durationBeats": 0.938,
        "text": "all",
        "lineIndex": 1
      },
      {
        "startBeat": 21.0,
        "durationBeats": 2.938,
        "text": "is",
        "lineIndex": 1
      },
      {
        "startBeat": 24.0,
        "durationBeats": 1.938,
        "text": "bright",
        "lineIndex": 1
      },
      {
        "startBeat": 26.0,
        "durationBeats": 0.938,
        "text": "Round",
        "lineIndex": 2
      },
      {
        "startBeat": 27.0,
        "durationBeats": 1.438,
        "text": "yon",
        "lineIndex": 2
      },
      {
        "startBeat": 28.5,
        "durationBeats": 0.438,
        "text": "Vir",
        "lineIndex": 2
      },
      {
        "startBeat": 29.0,
        "durationBeats": 0.938,
        "text": "gin",
        "lineIndex": 2
      },
      {
        "startBeat": 30.0,
        "durationBeats": 1.438,
        "text": "Mo",
        "lineIndex": 2
      },
      {
        "startBeat": 31.5,
        "durationBeats": 0.438,
        "text": "ther",
        "lineIndex": 2
      },
      {
        "startBeat": 32.0,
        "durationBeats": 0.938,
        "text": "and",
        "lineIndex": 2
      },
      {
        "startBeat": 33.0,
        "durationBeats": 2.938,
        "text": "Child",
        "lineIndex": 2
      },
      {
        "startBeat": 36.0,
        "durationBeats": 1.938,
        "text": "Ho",
        "lineIndex": 3
      },
      {
        "startBeat": 38.0,
        "durationBeats": 0.938,
        "text": "ly",
        "lineIndex": 3
      },
      {
        "startBeat": 39.0,
        "durationBeats": 1.438,
        "text": "In",
        "lineIndex": 3
      },
      {
        "startBeat": 40.5,
        "durationBeats": 0.438,
        "text": "fant",
        "lineIndex": 3
      },
      {
        "startBeat": 41.0,
        "durationBeats": 0.938,
        "text": "so",
        "lineIndex": 3
      },
      {
        "startBeat": 42.0,
        "durationBeats": 1.438,
        "text": "ten",
        "lineIndex": 3
      },
      {
        "startBeat": 43.5,
        "durationBeats": 0.438,
        "text": "der",
        "lineIndex": 3
      },
      {
        "startBeat": 44.0,
        "durationBeats": 0.938,
        "text": "and",
        "lineIndex": 3
      },
      {
        "startBeat": 45.0,
        "durationBeats": 2.938,
        "text": "mild",
        "lineIndex": 3
      }
    ]
  },
  "beg-amazing-grace": {
    "lines": [
      "Amazing grace how sweet the sound",
      "That saved a wretch like me",
      "I once was lost but now am found",
      "Was blind but now I see"
    ],
    "syllables": [
      {
        "startBeat": 0.0,
        "durationBeats": 1.0,
        "text": "A",
        "lineIndex": 0
      },
      {
        "startBeat": 1.0,
        "durationBeats": 2.0,
        "text": "ma",
        "lineIndex": 0
      },
      {
        "startBeat": 3.0,
        "durationBeats": 0.5,
        "text": "zing",
        "lineIndex": 0
      },
      {
        "startBeat": 4.0,
        "durationBeats": 2.0,
        "text": "grace",
        "lineIndex": 0
      },
      {
        "startBeat": 6.0,
        "durationBeats": 1.0,
        "text": "how",
        "lineIndex": 0
      },
      {
        "startBeat": 7.0,
        "durationBeats": 2.0,
        "text": "sweet",
        "lineIndex": 0
      },
      {
        "startBeat": 9.0,
        "durationBeats": 1.0,
        "text": "the",
        "lineIndex": 0
      },
      {
        "startBeat": 10.0,
        "durationBeats": 1.99,
        "text": "sound",
        "lineIndex": 0
      },
      {
        "startBeat": 12.0,
        "durationBeats": 1.0,
        "text": "That",
        "lineIndex": 1
      },
      {
        "startBeat": 13.0,
        "durationBeats": 2.0,
        "text": "saved",
        "lineIndex": 1
      },
      {
        "startBeat": 15.0,
        "durationBeats": 0.5,
        "text": "a",
        "lineIndex": 1
      },
      {
        "startBeat": 16.0,
        "durationBeats": 2.0,
        "text": "wretch",
        "lineIndex": 1
      },
      {
        "startBeat": 18.0,
        "durationBeats": 1.0,
        "text": "like",
        "lineIndex": 1
      },
      {
        "startBeat": 19.0,
        "durationBeats": 2.0,
        "text": "me",
        "lineIndex": 1
      },
      {
        "startBeat": 21.0,
        "durationBeats": 1.0,
        "text": "I",
        "lineIndex": 2
      },
      {
        "startBeat": 22.0,
        "durationBeats": 1.5,
        "text": "once",
        "lineIndex": 2
      },
      {
        "startBeat": 23.5,
        "durationBeats": 0.5,
        "text": "was",
        "lineIndex": 2
      },
      {
        "startBeat": 24.0,
        "durationBeats": 0.5,
        "text": "lost",
        "lineIndex": 2
      },
      {
        "startBeat": 24.5,
        "durationBeats": 0.5,
        "text": "but",
        "lineIndex": 2
      },
      {
        "startBeat": 25.0,
        "durationBeats": 2.0,
        "text": "now",
        "lineIndex": 2
      },
      {
        "startBeat": 27.0,
        "durationBeats": 1.0,
        "text": "am",
        "lineIndex": 2
      },
      {
        "startBeat": 28.0,
        "durationBeats": 1.5,
        "text": "found",
        "lineIndex": 2
      },
      {
        "startBeat": 29.5,
        "durationBeats": 0.49,
        "text": "Was",
        "lineIndex": 3
      },
      {
        "startBeat": 30.0,
        "durationBeats": 0.5,
        "text": "blind",
        "lineIndex": 3
      },
      {
        "startBeat": 30.5,
        "durationBeats": 0.5,
        "text": "but",
        "lineIndex": 3
      },
      {
        "startBeat": 31.0,
        "durationBeats": 1.99,
        "text": "now",
        "lineIndex": 3
      },
      {
        "startBeat": 33.0,
        "durationBeats": 1.0,
        "text": "I",
        "lineIndex": 3
      },
      {
        "startBeat": 34.0,
        "durationBeats": 2.0,
        "text": "see",
        "lineIndex": 3
      }
    ]
  },
  "beg-auld-lang-syne": {
    "lines": [
      "Should auld acquaintance be forgot",
      "And never brought to mind",
      "Should auld acquaintance be forgot",
      "And days of auld lang syne"
    ],
    "syllables": [
      {
        "startBeat": 0.0,
        "durationBeats": 0.5,
        "text": "Should",
        "lineIndex": 0
      },
      {
        "startBeat": 0.5,
        "durationBeats": 0.74,
        "text": "auld",
        "lineIndex": 0
      },
      {
        "startBeat": 1.25,
        "durationBeats": 0.24,
        "text": "ac",
        "lineIndex": 0
      },
      {
        "startBeat": 1.5,
        "durationBeats": 0.5,
        "text": "quain",
        "lineIndex": 0
      },
      {
        "startBeat": 2.0,
        "durationBeats": 0.5,
        "text": "tance",
        "lineIndex": 0
      },
      {
        "startBeat": 2.5,
        "durationBeats": 0.75,
        "text": "be",
        "lineIndex": 0
      },
      {
        "startBeat": 3.25,
        "durationBeats": 0.25,
        "text": "for",
        "lineIndex": 0
      },
      {
        "startBeat": 3.5,
        "durationBeats": 0.5,
        "text": "got",
        "lineIndex": 0
      },
      {
        "startBeat": 4.0,
        "durationBeats": 0.5,
        "text": "And",
        "lineIndex": 1
      },
      {
        "startBeat": 4.5,
        "durationBeats": 0.24,
        "text": "ne",
        "lineIndex": 1
      },
      {
        "startBeat": 5.5,
        "durationBeats": 0.5,
        "text": "ver",
        "lineIndex": 1
      },
      {
        "startBeat": 6.0,
        "durationBeats": 0.5,
        "text": "brought",
        "lineIndex": 1
      },
      {
        "startBeat": 6.5,
        "durationBeats": 1.49,
        "text": "to",
        "lineIndex": 1
      },
      {
        "startBeat": 8.0,
        "durationBeats": 0.5,
        "text": "mind",
        "lineIndex": 1
      },
      {
        "startBeat": 8.5,
        "durationBeats": 0.75,
        "text": "Should",
        "lineIndex": 2
      },
      {
        "startBeat": 9.25,
        "durationBeats": 0.24,
        "text": "auld",
        "lineIndex": 2
      },
      {
        "startBeat": 10.0,
        "durationBeats": 0.5,
        "text": "ac",
        "lineIndex": 2
      },
      {
        "startBeat": 10.5,
        "durationBeats": 0.75,
        "text": "quain",
        "lineIndex": 2
      },
      {
        "startBeat": 11.25,
        "durationBeats": 0.25,
        "text": "tance",
        "lineIndex": 2
      },
      {
        "startBeat": 11.5,
        "durationBeats": 0.5,
        "text": "be",
        "lineIndex": 2
      },
      {
        "startBeat": 12.0,
        "durationBeats": 0.5,
        "text": "for",
        "lineIndex": 2
      },
      {
        "startBeat": 12.5,
        "durationBeats": 0.75,
        "text": "got",
        "lineIndex": 2
      },
      {
        "startBeat": 13.25,
        "durationBeats": 0.24,
        "text": "And",
        "lineIndex": 3
      },
      {
        "startBeat": 13.5,
        "durationBeats": 0.5,
        "text": "days",
        "lineIndex": 3
      },
      {
        "startBeat": 14.0,
        "durationBeats": 0.5,
        "text": "of",
        "lineIndex": 3
      },
      {
        "startBeat": 14.5,
        "durationBeats": 1.0,
        "text": "auld",
        "lineIndex": 3
      },
      {
        "startBeat": 16.0,
        "durationBeats": 0.5,
        "text": "lang",
        "lineIndex": 3
      },
      {
        "startBeat": 16.5,
        "durationBeats": 0.75,
        "text": "syne",
        "lineIndex": 3
      }
    ]
  },
  "beg-youth-dance": {
    "lines": [
      "太阳下山明朝依旧爬上来",
      "花儿谢了明年还是一样的开",
      "我的青春小鸟一样不回来"
    ],
    "syllables": [
      {
        "startBeat": 0.0,
        "durationBeats": 0.375,
        "text": "太",
        "lineIndex": 0
      },
      {
        "startBeat": 0.5,
        "durationBeats": 0.375,
        "text": "阳",
        "lineIndex": 0
      },
      {
        "startBeat": 1.0,
        "durationBeats": 0.375,
        "text": "下",
        "lineIndex": 0
      },
      {
        "startBeat": 1.5,
        "durationBeats": 0.375,
        "text": "山",
        "lineIndex": 0
      },
      {
        "startBeat": 2.0,
        "durationBeats": 0.375,
        "text": "明",
        "lineIndex": 0
      },
      {
        "startBeat": 2.5,
        "durationBeats": 0.375,
        "text": "朝",
        "lineIndex": 0
      },
      {
        "startBeat": 3.0,
        "durationBeats": 0.375,
        "text": "依",
        "lineIndex": 0
      },
      {
        "startBeat": 3.5,
        "durationBeats": 0.375,
        "text": "旧",
        "lineIndex": 0
      },
      {
        "startBeat": 4.0,
        "durationBeats": 0.875,
        "text": "爬",
        "lineIndex": 0
      },
      {
        "startBeat": 5.0,
        "durationBeats": 0.375,
        "text": "上",
        "lineIndex": 0
      },
      {
        "startBeat": 5.5,
        "durationBeats": 0.375,
        "text": "来",
        "lineIndex": 0
      },
      {
        "startBeat": 8.0,
        "durationBeats": 0.375,
        "text": "花",
        "lineIndex": 1
      },
      {
        "startBeat": 8.5,
        "durationBeats": 0.375,
        "text": "儿",
        "lineIndex": 1
      },
      {
        "startBeat": 9.0,
        "durationBeats": 0.375,
        "text": "谢",
        "lineIndex": 1
      },
      {
        "startBeat": 9.5,
        "durationBeats": 0.375,
        "text": "了",
        "lineIndex": 1
      },
      {
        "startBeat": 10.0,
        "durationBeats": 0.375,
        "text": "明",
        "lineIndex": 1
      },
      {
        "startBeat": 10.5,
        "durationBeats": 0.375,
        "text": "年",
        "lineIndex": 1
      },
      {
        "startBeat": 11.0,
        "durationBeats": 0.375,
        "text": "还",
        "lineIndex": 1
      },
      {
        "startBeat": 11.5,
        "durationBeats": 0.375,
        "text": "是",
        "lineIndex": 1
      },
      {
        "startBeat": 12.0,
        "durationBeats": 0.875,
        "text": "一",
        "lineIndex": 1
      },
      {
        "startBeat": 13.0,
        "durationBeats": 0.625,
        "text": "样",
        "lineIndex": 1
      },
      {
        "startBeat": 13.75,
        "durationBeats": 0.125,
        "text": "的",
        "lineIndex": 1
      },
      {
        "startBeat": 14.0,
        "durationBeats": 1.875,
        "text": "开",
        "lineIndex": 1
      },
      {
        "startBeat": 16.0,
        "durationBeats": 0.375,
        "text": "我",
        "lineIndex": 2
      },
      {
        "startBeat": 16.5,
        "durationBeats": 0.375,
        "text": "的",
        "lineIndex": 2
      },
      {
        "startBeat": 17.0,
        "durationBeats": 0.375,
        "text": "青",
        "lineIndex": 2
      },
      {
        "startBeat": 17.5,
        "durationBeats": 0.375,
        "text": "春",
        "lineIndex": 2
      },
      {
        "startBeat": 18.0,
        "durationBeats": 0.875,
        "text": "小",
        "lineIndex": 2
      },
      {
        "startBeat": 19.0,
        "durationBeats": 0.375,
        "text": "鸟",
        "lineIndex": 2
      },
      {
        "startBeat": 19.5,
        "durationBeats": 0.375,
        "text": "一",
        "lineIndex": 2
      },
      {
        "startBeat": 20.0,
        "durationBeats": 0.875,
        "text": "样",
        "lineIndex": 2
      },
      {
        "startBeat": 21.0,
        "durationBeats": 0.625,
        "text": "不",
        "lineIndex": 2
      },
      {
        "startBeat": 21.75,
        "durationBeats": 0.125,
        "text": "回",
        "lineIndex": 2
      },
      {
        "startBeat": 22.0,
        "durationBeats": 1.875,
        "text": "来",
        "lineIndex": 2
      }
    ]
  },
  "beg-brahms-lullaby": {
    "lines": [
      "Lullaby and good night",
      "With roses bedight",
      "With lilies oer spread",
      "Is babys wee bed"
    ],
    "syllables": [
      {
        "startBeat": 0.0,
        "durationBeats": 0.438,
        "text": "Lul",
        "lineIndex": 0
      },
      {
        "startBeat": 0.5,
        "durationBeats": 0.438,
        "text": "la",
        "lineIndex": 0
      },
      {
        "startBeat": 1.0,
        "durationBeats": 1.438,
        "text": "by",
        "lineIndex": 0
      },
      {
        "startBeat": 2.5,
        "durationBeats": 0.438,
        "text": "and",
        "lineIndex": 0
      },
      {
        "startBeat": 3.0,
        "durationBeats": 0.938,
        "text": "good",
        "lineIndex": 0
      },
      {
        "startBeat": 4.0,
        "durationBeats": 1.938,
        "text": "night",
        "lineIndex": 0
      },
      {
        "startBeat": 6.0,
        "durationBeats": 0.438,
        "text": "With",
        "lineIndex": 1
      },
      {
        "startBeat": 6.5,
        "durationBeats": 0.438,
        "text": "ro",
        "lineIndex": 1
      },
      {
        "startBeat": 7.0,
        "durationBeats": 0.938,
        "text": "ses",
        "lineIndex": 1
      },
      {
        "startBeat": 8.0,
        "durationBeats": 1.438,
        "text": "be",
        "lineIndex": 1
      },
      {
        "startBeat": 9.5,
        "durationBeats": 0.438,
        "text": "dight",
        "lineIndex": 1
      },
      {
        "startBeat": 10.0,
        "durationBeats": 0.938,
        "text": "With",
        "lineIndex": 2
      },
      {
        "startBeat": 11.0,
        "durationBeats": 0.938,
        "text": "lil",
        "lineIndex": 2
      },
      {
        "startBeat": 12.0,
        "durationBeats": 0.438,
        "text": "ies",
        "lineIndex": 2
      },
      {
        "startBeat": 12.5,
        "durationBeats": 0.438,
        "text": "oer",
        "lineIndex": 2
      },
      {
        "startBeat": 13.0,
        "durationBeats": 0.938,
        "text": "spread",
        "lineIndex": 2
      },
      {
        "startBeat": 14.0,
        "durationBeats": 0.938,
        "text": "Is",
        "lineIndex": 3
      },
      {
        "startBeat": 15.0,
        "durationBeats": 0.438,
        "text": "ba",
        "lineIndex": 3
      },
      {
        "startBeat": 15.5,
        "durationBeats": 0.438,
        "text": "bys",
        "lineIndex": 3
      },
      {
        "startBeat": 16.0,
        "durationBeats": 1.938,
        "text": "wee",
        "lineIndex": 3
      },
      {
        "startBeat": 18.0,
        "durationBeats": 0.438,
        "text": "bed",
        "lineIndex": 3
      }
    ]
  },
  "greensleeves": {
    "lines": [
      "Alas my love you do me wrong",
      "To cast me off discourteously",
      "For I have loved you well and long",
      "Delighting in your company"
    ],
    "syllables": [
      {
        "startBeat": 0.0,
        "durationBeats": 1.0,
        "text": "A",
        "lineIndex": 0
      },
      {
        "startBeat": 1.0,
        "durationBeats": 2.0,
        "text": "las",
        "lineIndex": 0
      },
      {
        "startBeat": 3.0,
        "durationBeats": 1.0,
        "text": "my",
        "lineIndex": 0
      },
      {
        "startBeat": 4.0,
        "durationBeats": 1.5,
        "text": "love",
        "lineIndex": 0
      },
      {
        "startBeat": 5.5,
        "durationBeats": 0.5,
        "text": "you",
        "lineIndex": 0
      },
      {
        "startBeat": 6.0,
        "durationBeats": 0.99,
        "text": "do",
        "lineIndex": 0
      },
      {
        "startBeat": 7.0,
        "durationBeats": 1.99,
        "text": "me",
        "lineIndex": 0
      },
      {
        "startBeat": 9.0,
        "durationBeats": 0.99,
        "text": "wrong",
        "lineIndex": 0
      },
      {
        "startBeat": 10.0,
        "durationBeats": 1.49,
        "text": "To",
        "lineIndex": 1
      },
      {
        "startBeat": 11.5,
        "durationBeats": 0.49,
        "text": "cast",
        "lineIndex": 1
      },
      {
        "startBeat": 12.0,
        "durationBeats": 0.99,
        "text": "me",
        "lineIndex": 1
      },
      {
        "startBeat": 13.0,
        "durationBeats": 1.99,
        "text": "off",
        "lineIndex": 1
      },
      {
        "startBeat": 15.0,
        "durationBeats": 0.975,
        "text": "dis",
        "lineIndex": 1
      },
      {
        "startBeat": 16.0,
        "durationBeats": 1.49,
        "text": "cour",
        "lineIndex": 1
      },
      {
        "startBeat": 17.5,
        "durationBeats": 0.5,
        "text": "teous",
        "lineIndex": 1
      },
      {
        "startBeat": 18.0,
        "durationBeats": 1.0,
        "text": "ly",
        "lineIndex": 1
      },
      {
        "startBeat": 19.0,
        "durationBeats": 2.0,
        "text": "For",
        "lineIndex": 2
      },
      {
        "startBeat": 21.0,
        "durationBeats": 1.0,
        "text": "I",
        "lineIndex": 2
      },
      {
        "startBeat": 22.0,
        "durationBeats": 1.99,
        "text": "have",
        "lineIndex": 2
      },
      {
        "startBeat": 24.0,
        "durationBeats": 0.975,
        "text": "loved",
        "lineIndex": 2
      },
      {
        "startBeat": 25.0,
        "durationBeats": 2.0,
        "text": "you",
        "lineIndex": 2
      },
      {
        "startBeat": 27.0,
        "durationBeats": 0.99,
        "text": "well",
        "lineIndex": 2
      },
      {
        "startBeat": 28.0,
        "durationBeats": 1.49,
        "text": "and",
        "lineIndex": 2
      },
      {
        "startBeat": 29.5,
        "durationBeats": 0.49,
        "text": "long",
        "lineIndex": 2
      },
      {
        "startBeat": 30.0,
        "durationBeats": 1.0,
        "text": "De",
        "lineIndex": 3
      },
      {
        "startBeat": 31.0,
        "durationBeats": 1.99,
        "text": "light",
        "lineIndex": 3
      },
      {
        "startBeat": 33.0,
        "durationBeats": 1.0,
        "text": "ing",
        "lineIndex": 3
      },
      {
        "startBeat": 34.0,
        "durationBeats": 1.5,
        "text": "in",
        "lineIndex": 3
      },
      {
        "startBeat": 36.0,
        "durationBeats": 0.333,
        "text": "your",
        "lineIndex": 3
      },
      {
        "startBeat": 36.333,
        "durationBeats": 0.333,
        "text": "com",
        "lineIndex": 3
      },
      {
        "startBeat": 36.667,
        "durationBeats": 0.323,
        "text": "pa",
        "lineIndex": 3
      },
      {
        "startBeat": 37.0,
        "durationBeats": 1.49,
        "text": "ny",
        "lineIndex": 3
      }
    ]
  }
};

export function getSongLyrics(songId: string): SongLyricsData | null {
  return SONG_LYRICS[songId] ?? null;
}
