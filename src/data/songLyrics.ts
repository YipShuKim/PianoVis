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

// Built-in beat-aligned public-domain lyrics (35 classic songs).
// Each syllable startBeat is read directly from its real score JSON/TS lead melody.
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
        "durationBeats": 0.5,
        "text": "一",
        "lineIndex": 0
      },
      {
        "startBeat": 0.5,
        "durationBeats": 0.438,
        "text": "闪",
        "lineIndex": 0
      },
      {
        "startBeat": 1.0,
        "durationBeats": 0.5,
        "text": "一",
        "lineIndex": 0
      },
      {
        "startBeat": 1.5,
        "durationBeats": 0.438,
        "text": "闪",
        "lineIndex": 0
      },
      {
        "startBeat": 2.0,
        "durationBeats": 0.5,
        "text": "亮",
        "lineIndex": 0
      },
      {
        "startBeat": 2.5,
        "durationBeats": 0.438,
        "text": "晶",
        "lineIndex": 0
      },
      {
        "startBeat": 3.0,
        "durationBeats": 0.5,
        "text": "晶",
        "lineIndex": 0
      },
      {
        "startBeat": 3.5,
        "durationBeats": 0.438,
        "text": "满",
        "lineIndex": 1
      },
      {
        "startBeat": 4.0,
        "durationBeats": 0.5,
        "text": "天",
        "lineIndex": 1
      },
      {
        "startBeat": 4.5,
        "durationBeats": 0.438,
        "text": "都",
        "lineIndex": 1
      },
      {
        "startBeat": 5.0,
        "durationBeats": 0.5,
        "text": "是",
        "lineIndex": 1
      },
      {
        "startBeat": 5.5,
        "durationBeats": 0.438,
        "text": "小",
        "lineIndex": 1
      },
      {
        "startBeat": 6.0,
        "durationBeats": 0.5,
        "text": "星",
        "lineIndex": 1
      },
      {
        "startBeat": 6.5,
        "durationBeats": 0.438,
        "text": "星",
        "lineIndex": 1
      },
      {
        "startBeat": 7.5,
        "durationBeats": 0.438,
        "text": "挂",
        "lineIndex": 2
      },
      {
        "startBeat": 8.0,
        "durationBeats": 0.5,
        "text": "在",
        "lineIndex": 2
      },
      {
        "startBeat": 8.5,
        "durationBeats": 0.438,
        "text": "天",
        "lineIndex": 2
      },
      {
        "startBeat": 9.0,
        "durationBeats": 0.5,
        "text": "空",
        "lineIndex": 2
      },
      {
        "startBeat": 9.5,
        "durationBeats": 0.438,
        "text": "放",
        "lineIndex": 2
      },
      {
        "startBeat": 10.0,
        "durationBeats": 0.5,
        "text": "光",
        "lineIndex": 2
      },
      {
        "startBeat": 10.5,
        "durationBeats": 0.438,
        "text": "明",
        "lineIndex": 2
      },
      {
        "startBeat": 11.0,
        "durationBeats": 0.5,
        "text": "好",
        "lineIndex": 3
      },
      {
        "startBeat": 11.5,
        "durationBeats": 0.438,
        "text": "像",
        "lineIndex": 3
      },
      {
        "startBeat": 12.0,
        "durationBeats": 0.5,
        "text": "许",
        "lineIndex": 3
      },
      {
        "startBeat": 12.5,
        "durationBeats": 0.438,
        "text": "多",
        "lineIndex": 3
      },
      {
        "startBeat": 13.0,
        "durationBeats": 0.5,
        "text": "小",
        "lineIndex": 3
      },
      {
        "startBeat": 13.5,
        "durationBeats": 0.438,
        "text": "眼",
        "lineIndex": 3
      },
      {
        "startBeat": 14.0,
        "durationBeats": 0.5,
        "text": "睛",
        "lineIndex": 3
      },
      {
        "startBeat": 14.5,
        "durationBeats": 0.438,
        "text": "一",
        "lineIndex": 4
      },
      {
        "startBeat": 15.0,
        "durationBeats": 0.438,
        "text": "闪",
        "lineIndex": 4
      },
      {
        "startBeat": 15.5,
        "durationBeats": 0.438,
        "text": "一",
        "lineIndex": 4
      },
      {
        "startBeat": 16.0,
        "durationBeats": 0.5,
        "text": "闪",
        "lineIndex": 4
      },
      {
        "startBeat": 16.5,
        "durationBeats": 0.438,
        "text": "亮",
        "lineIndex": 4
      },
      {
        "startBeat": 17.0,
        "durationBeats": 0.5,
        "text": "晶",
        "lineIndex": 4
      },
      {
        "startBeat": 17.5,
        "durationBeats": 0.438,
        "text": "晶",
        "lineIndex": 4
      },
      {
        "startBeat": 18.0,
        "durationBeats": 0.5,
        "text": "满",
        "lineIndex": 5
      },
      {
        "startBeat": 18.5,
        "durationBeats": 0.438,
        "text": "天",
        "lineIndex": 5
      },
      {
        "startBeat": 19.0,
        "durationBeats": 0.5,
        "text": "都",
        "lineIndex": 5
      },
      {
        "startBeat": 19.5,
        "durationBeats": 0.438,
        "text": "是",
        "lineIndex": 5
      },
      {
        "startBeat": 20.0,
        "durationBeats": 0.5,
        "text": "小",
        "lineIndex": 5
      },
      {
        "startBeat": 20.5,
        "durationBeats": 0.438,
        "text": "星",
        "lineIndex": 5
      },
      {
        "startBeat": 21.0,
        "durationBeats": 0.5,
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
      "又香又白人人夸",
      "让我来将你摘下",
      "送给别人家",
      "茉莉花呀茉莉花"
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
        "startBeat": 5.5,
        "durationBeats": 0.438,
        "text": "好",
        "lineIndex": 1
      },
      {
        "startBeat": 6.0,
        "durationBeats": 1.938,
        "text": "一",
        "lineIndex": 1
      },
      {
        "startBeat": 8.0,
        "durationBeats": 0.938,
        "text": "朵",
        "lineIndex": 1
      },
      {
        "startBeat": 9.0,
        "durationBeats": 0.438,
        "text": "美",
        "lineIndex": 1
      },
      {
        "startBeat": 9.5,
        "durationBeats": 0.438,
        "text": "丽",
        "lineIndex": 1
      },
      {
        "startBeat": 10.0,
        "durationBeats": 0.438,
        "text": "的",
        "lineIndex": 1
      },
      {
        "startBeat": 10.5,
        "durationBeats": 0.438,
        "text": "茉",
        "lineIndex": 1
      },
      {
        "startBeat": 11.0,
        "durationBeats": 0.438,
        "text": "莉",
        "lineIndex": 1
      },
      {
        "startBeat": 11.5,
        "durationBeats": 0.438,
        "text": "花",
        "lineIndex": 1
      },
      {
        "startBeat": 12.0,
        "durationBeats": 0.938,
        "text": "芬",
        "lineIndex": 2
      },
      {
        "startBeat": 13.0,
        "durationBeats": 0.438,
        "text": "芳",
        "lineIndex": 2
      },
      {
        "startBeat": 13.5,
        "durationBeats": 0.438,
        "text": "美",
        "lineIndex": 2
      },
      {
        "startBeat": 14.0,
        "durationBeats": 1.938,
        "text": "丽",
        "lineIndex": 2
      },
      {
        "startBeat": 16.0,
        "durationBeats": 0.938,
        "text": "满",
        "lineIndex": 2
      },
      {
        "startBeat": 17.0,
        "durationBeats": 0.938,
        "text": "枝",
        "lineIndex": 2
      },
      {
        "startBeat": 18.0,
        "durationBeats": 0.938,
        "text": "桠",
        "lineIndex": 2
      },
      {
        "startBeat": 19.0,
        "durationBeats": 0.438,
        "text": "又",
        "lineIndex": 3
      },
      {
        "startBeat": 19.5,
        "durationBeats": 0.438,
        "text": "香",
        "lineIndex": 3
      },
      {
        "startBeat": 20.0,
        "durationBeats": 0.938,
        "text": "又",
        "lineIndex": 3
      },
      {
        "startBeat": 21.0,
        "durationBeats": 0.938,
        "text": "白",
        "lineIndex": 3
      },
      {
        "startBeat": 22.0,
        "durationBeats": 1.938,
        "text": "人",
        "lineIndex": 3
      },
      {
        "startBeat": 24.0,
        "durationBeats": 0.938,
        "text": "人",
        "lineIndex": 3
      },
      {
        "startBeat": 25.0,
        "durationBeats": 0.438,
        "text": "夸",
        "lineIndex": 3
      },
      {
        "startBeat": 25.5,
        "durationBeats": 0.438,
        "text": "让",
        "lineIndex": 4
      },
      {
        "startBeat": 26.0,
        "durationBeats": 0.938,
        "text": "我",
        "lineIndex": 4
      },
      {
        "startBeat": 27.0,
        "durationBeats": 0.438,
        "text": "来",
        "lineIndex": 4
      },
      {
        "startBeat": 27.5,
        "durationBeats": 0.438,
        "text": "将",
        "lineIndex": 4
      },
      {
        "startBeat": 28.0,
        "durationBeats": 0.938,
        "text": "你",
        "lineIndex": 4
      },
      {
        "startBeat": 29.0,
        "durationBeats": 0.438,
        "text": "摘",
        "lineIndex": 4
      },
      {
        "startBeat": 29.5,
        "durationBeats": 0.438,
        "text": "下",
        "lineIndex": 4
      },
      {
        "startBeat": 30.0,
        "durationBeats": 1.938,
        "text": "送",
        "lineIndex": 5
      },
      {
        "startBeat": 32.0,
        "durationBeats": 0.438,
        "text": "给",
        "lineIndex": 5
      },
      {
        "startBeat": 32.5,
        "durationBeats": 0.438,
        "text": "别",
        "lineIndex": 5
      },
      {
        "startBeat": 33.0,
        "durationBeats": 0.438,
        "text": "人",
        "lineIndex": 5
      },
      {
        "startBeat": 33.5,
        "durationBeats": 0.438,
        "text": "家",
        "lineIndex": 5
      },
      {
        "startBeat": 34.0,
        "durationBeats": 1.438,
        "text": "茉",
        "lineIndex": 6
      },
      {
        "startBeat": 35.5,
        "durationBeats": 0.438,
        "text": "莉",
        "lineIndex": 6
      },
      {
        "startBeat": 36.0,
        "durationBeats": 0.938,
        "text": "花",
        "lineIndex": 6
      },
      {
        "startBeat": 37.0,
        "durationBeats": 0.438,
        "text": "呀",
        "lineIndex": 6
      },
      {
        "startBeat": 37.5,
        "durationBeats": 0.438,
        "text": "茉",
        "lineIndex": 6
      },
      {
        "startBeat": 38.0,
        "durationBeats": 1.938,
        "text": "莉",
        "lineIndex": 6
      },
      {
        "startBeat": 40.0,
        "durationBeats": 0.938,
        "text": "花",
        "lineIndex": 6
      }
    ]
  },
  "beg-farewell": {
    "lines": [
      "长亭外古道边",
      "芳草碧连天",
      "晚风拂柳笛声残",
      "夕阳山外山",
      "天之涯地之角",
      "知交半零落",
      "一瓢浊酒尽余欢",
      "今宵别梦寒"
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
        "startBeat": 1.5,
        "durationBeats": 0.438,
        "text": "外",
        "lineIndex": 0
      },
      {
        "startBeat": 2.0,
        "durationBeats": 1.938,
        "text": "古",
        "lineIndex": 0
      },
      {
        "startBeat": 4.0,
        "durationBeats": 0.938,
        "text": "道",
        "lineIndex": 0
      },
      {
        "startBeat": 5.0,
        "durationBeats": 0.938,
        "text": "边",
        "lineIndex": 0
      },
      {
        "startBeat": 6.0,
        "durationBeats": 1.938,
        "text": "芳",
        "lineIndex": 1
      },
      {
        "startBeat": 8.0,
        "durationBeats": 0.938,
        "text": "草",
        "lineIndex": 1
      },
      {
        "startBeat": 9.0,
        "durationBeats": 0.438,
        "text": "碧",
        "lineIndex": 1
      },
      {
        "startBeat": 9.5,
        "durationBeats": 0.438,
        "text": "连",
        "lineIndex": 1
      },
      {
        "startBeat": 10.0,
        "durationBeats": 0.938,
        "text": "天",
        "lineIndex": 1
      },
      {
        "startBeat": 11.0,
        "durationBeats": 0.438,
        "text": "晚",
        "lineIndex": 2
      },
      {
        "startBeat": 11.5,
        "durationBeats": 0.438,
        "text": "风",
        "lineIndex": 2
      },
      {
        "startBeat": 12.0,
        "durationBeats": 3.938,
        "text": "拂",
        "lineIndex": 2
      },
      {
        "startBeat": 16.0,
        "durationBeats": 0.938,
        "text": "柳",
        "lineIndex": 2
      },
      {
        "startBeat": 17.0,
        "durationBeats": 0.438,
        "text": "笛",
        "lineIndex": 2
      },
      {
        "startBeat": 17.5,
        "durationBeats": 0.438,
        "text": "声",
        "lineIndex": 2
      },
      {
        "startBeat": 18.0,
        "durationBeats": 1.438,
        "text": "残",
        "lineIndex": 2
      },
      {
        "startBeat": 19.5,
        "durationBeats": 0.438,
        "text": "夕",
        "lineIndex": 3
      },
      {
        "startBeat": 20.0,
        "durationBeats": 0.938,
        "text": "阳",
        "lineIndex": 3
      },
      {
        "startBeat": 21.0,
        "durationBeats": 0.938,
        "text": "山",
        "lineIndex": 3
      },
      {
        "startBeat": 22.0,
        "durationBeats": 1.938,
        "text": "外",
        "lineIndex": 3
      },
      {
        "startBeat": 24.0,
        "durationBeats": 0.938,
        "text": "山",
        "lineIndex": 3
      },
      {
        "startBeat": 25.0,
        "durationBeats": 0.438,
        "text": "天",
        "lineIndex": 4
      },
      {
        "startBeat": 25.5,
        "durationBeats": 0.438,
        "text": "之",
        "lineIndex": 4
      },
      {
        "startBeat": 26.0,
        "durationBeats": 1.438,
        "text": "涯",
        "lineIndex": 4
      },
      {
        "startBeat": 27.5,
        "durationBeats": 0.438,
        "text": "地",
        "lineIndex": 4
      },
      {
        "startBeat": 28.0,
        "durationBeats": 2.438,
        "text": "之",
        "lineIndex": 4
      },
      {
        "startBeat": 30.5,
        "durationBeats": 0.438,
        "text": "角",
        "lineIndex": 4
      },
      {
        "startBeat": 31.0,
        "durationBeats": 0.438,
        "text": "知",
        "lineIndex": 5
      },
      {
        "startBeat": 31.5,
        "durationBeats": 0.438,
        "text": "交",
        "lineIndex": 5
      },
      {
        "startBeat": 32.0,
        "durationBeats": 0.5,
        "text": "半",
        "lineIndex": 5
      },
      {
        "startBeat": 32.5,
        "durationBeats": 0.438,
        "text": "零",
        "lineIndex": 5
      },
      {
        "startBeat": 33.0,
        "durationBeats": 0.938,
        "text": "落",
        "lineIndex": 5
      },
      {
        "startBeat": 34.0,
        "durationBeats": 1.938,
        "text": "一",
        "lineIndex": 6
      },
      {
        "startBeat": 36.0,
        "durationBeats": 0.938,
        "text": "瓢",
        "lineIndex": 6
      },
      {
        "startBeat": 37.0,
        "durationBeats": 0.438,
        "text": "浊",
        "lineIndex": 6
      },
      {
        "startBeat": 37.5,
        "durationBeats": 0.438,
        "text": "酒",
        "lineIndex": 6
      },
      {
        "startBeat": 38.0,
        "durationBeats": 1.938,
        "text": "尽",
        "lineIndex": 6
      },
      {
        "startBeat": 40.0,
        "durationBeats": 0.438,
        "text": "余",
        "lineIndex": 6
      },
      {
        "startBeat": 40.5,
        "durationBeats": 0.438,
        "text": "欢",
        "lineIndex": 6
      },
      {
        "startBeat": 41.0,
        "durationBeats": 0.438,
        "text": "今",
        "lineIndex": 7
      },
      {
        "startBeat": 41.5,
        "durationBeats": 0.438,
        "text": "宵",
        "lineIndex": 7
      },
      {
        "startBeat": 42.0,
        "durationBeats": 0.438,
        "text": "别",
        "lineIndex": 7
      },
      {
        "startBeat": 42.5,
        "durationBeats": 0.438,
        "text": "梦",
        "lineIndex": 7
      },
      {
        "startBeat": 43.0,
        "durationBeats": 0.438,
        "text": "寒",
        "lineIndex": 7
      }
    ]
  },
  "beg-auld-lang-syne": {
    "lines": [
      "Should auld acquaintance be forgot",
      "And never brought to mind",
      "Should auld acquaintance be forgot",
      "And days of auld lang syne",
      "For auld lang syne my dear",
      "For auld lang syne"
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
        "startBeat": 4.75,
        "durationBeats": 0.75,
        "text": "ver",
        "lineIndex": 1
      },
      {
        "startBeat": 5.5,
        "durationBeats": 0.5,
        "text": "brought",
        "lineIndex": 1
      },
      {
        "startBeat": 6.0,
        "durationBeats": 0.5,
        "text": "to",
        "lineIndex": 1
      },
      {
        "startBeat": 6.5,
        "durationBeats": 1.49,
        "text": "mind",
        "lineIndex": 1
      },
      {
        "startBeat": 8.0,
        "durationBeats": 0.5,
        "text": "Should",
        "lineIndex": 2
      },
      {
        "startBeat": 8.5,
        "durationBeats": 0.75,
        "text": "auld",
        "lineIndex": 2
      },
      {
        "startBeat": 9.25,
        "durationBeats": 0.24,
        "text": "ac",
        "lineIndex": 2
      },
      {
        "startBeat": 9.5,
        "durationBeats": 0.5,
        "text": "quain",
        "lineIndex": 2
      },
      {
        "startBeat": 10.0,
        "durationBeats": 0.5,
        "text": "tance",
        "lineIndex": 2
      },
      {
        "startBeat": 10.5,
        "durationBeats": 0.75,
        "text": "be",
        "lineIndex": 2
      },
      {
        "startBeat": 11.25,
        "durationBeats": 0.25,
        "text": "for",
        "lineIndex": 2
      },
      {
        "startBeat": 11.5,
        "durationBeats": 0.5,
        "text": "got",
        "lineIndex": 2
      },
      {
        "startBeat": 12.0,
        "durationBeats": 0.5,
        "text": "And",
        "lineIndex": 3
      },
      {
        "startBeat": 12.5,
        "durationBeats": 0.75,
        "text": "days",
        "lineIndex": 3
      },
      {
        "startBeat": 13.25,
        "durationBeats": 0.24,
        "text": "of",
        "lineIndex": 3
      },
      {
        "startBeat": 13.5,
        "durationBeats": 0.5,
        "text": "auld",
        "lineIndex": 3
      },
      {
        "startBeat": 14.0,
        "durationBeats": 0.5,
        "text": "lang",
        "lineIndex": 3
      },
      {
        "startBeat": 14.5,
        "durationBeats": 1.0,
        "text": "syne",
        "lineIndex": 3
      },
      {
        "startBeat": 16.0,
        "durationBeats": 0.5,
        "text": "For",
        "lineIndex": 4
      },
      {
        "startBeat": 16.5,
        "durationBeats": 0.75,
        "text": "auld",
        "lineIndex": 4
      },
      {
        "startBeat": 17.25,
        "durationBeats": 0.24,
        "text": "lang",
        "lineIndex": 4
      },
      {
        "startBeat": 17.5,
        "durationBeats": 0.75,
        "text": "syne",
        "lineIndex": 4
      },
      {
        "startBeat": 18.25,
        "durationBeats": 0.25,
        "text": "my",
        "lineIndex": 4
      },
      {
        "startBeat": 18.5,
        "durationBeats": 0.75,
        "text": "dear",
        "lineIndex": 4
      },
      {
        "startBeat": 19.25,
        "durationBeats": 0.25,
        "text": "For",
        "lineIndex": 5
      },
      {
        "startBeat": 19.5,
        "durationBeats": 0.5,
        "text": "auld",
        "lineIndex": 5
      },
      {
        "startBeat": 20.25,
        "durationBeats": 0.25,
        "text": "lang",
        "lineIndex": 5
      },
      {
        "startBeat": 20.5,
        "durationBeats": 0.75,
        "text": "syne",
        "lineIndex": 5
      }
    ]
  },
  "beg-silent-night": {
    "lines": [
      "Silent night, holy night",
      "All is calm, all is bright",
      "Round yon Virgin Mother and Child",
      "Holy Infant so tender and mild",
      "Sleep in heavenly peace",
      "Sleep in heavenly peace"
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
        "startBeat": 3.0,
        "durationBeats": 2.938,
        "text": "ho",
        "lineIndex": 0
      },
      {
        "startBeat": 6.0,
        "durationBeats": 1.438,
        "text": "ly",
        "lineIndex": 0
      },
      {
        "startBeat": 7.5,
        "durationBeats": 0.438,
        "text": "night",
        "lineIndex": 0
      },
      {
        "startBeat": 8.0,
        "durationBeats": 0.938,
        "text": "All",
        "lineIndex": 1
      },
      {
        "startBeat": 9.0,
        "durationBeats": 2.938,
        "text": "is",
        "lineIndex": 1
      },
      {
        "startBeat": 12.0,
        "durationBeats": 1.938,
        "text": "calm",
        "lineIndex": 1
      },
      {
        "startBeat": 14.0,
        "durationBeats": 0.938,
        "text": "all",
        "lineIndex": 1
      },
      {
        "startBeat": 15.0,
        "durationBeats": 2.938,
        "text": "is",
        "lineIndex": 1
      },
      {
        "startBeat": 18.0,
        "durationBeats": 1.938,
        "text": "bright",
        "lineIndex": 1
      },
      {
        "startBeat": 20.0,
        "durationBeats": 0.938,
        "text": "Round",
        "lineIndex": 2
      },
      {
        "startBeat": 21.0,
        "durationBeats": 2.938,
        "text": "yon",
        "lineIndex": 2
      },
      {
        "startBeat": 24.0,
        "durationBeats": 1.938,
        "text": "Vir",
        "lineIndex": 2
      },
      {
        "startBeat": 26.0,
        "durationBeats": 0.938,
        "text": "gin",
        "lineIndex": 2
      },
      {
        "startBeat": 27.0,
        "durationBeats": 1.438,
        "text": "Mo",
        "lineIndex": 2
      },
      {
        "startBeat": 28.5,
        "durationBeats": 0.438,
        "text": "ther",
        "lineIndex": 2
      },
      {
        "startBeat": 29.0,
        "durationBeats": 0.938,
        "text": "and",
        "lineIndex": 2
      },
      {
        "startBeat": 30.0,
        "durationBeats": 1.438,
        "text": "Child",
        "lineIndex": 2
      },
      {
        "startBeat": 31.5,
        "durationBeats": 0.438,
        "text": "Ho",
        "lineIndex": 3
      },
      {
        "startBeat": 32.0,
        "durationBeats": 0.938,
        "text": "ly",
        "lineIndex": 3
      },
      {
        "startBeat": 33.0,
        "durationBeats": 2.938,
        "text": "In",
        "lineIndex": 3
      },
      {
        "startBeat": 36.0,
        "durationBeats": 1.938,
        "text": "fant",
        "lineIndex": 3
      },
      {
        "startBeat": 38.0,
        "durationBeats": 0.938,
        "text": "so",
        "lineIndex": 3
      },
      {
        "startBeat": 39.0,
        "durationBeats": 1.438,
        "text": "ten",
        "lineIndex": 3
      },
      {
        "startBeat": 40.5,
        "durationBeats": 0.438,
        "text": "der",
        "lineIndex": 3
      },
      {
        "startBeat": 41.0,
        "durationBeats": 0.938,
        "text": "and",
        "lineIndex": 3
      },
      {
        "startBeat": 42.0,
        "durationBeats": 1.438,
        "text": "mild",
        "lineIndex": 3
      },
      {
        "startBeat": 43.5,
        "durationBeats": 0.438,
        "text": "Sleep",
        "lineIndex": 4
      },
      {
        "startBeat": 44.0,
        "durationBeats": 0.938,
        "text": "in",
        "lineIndex": 4
      },
      {
        "startBeat": 45.0,
        "durationBeats": 2.938,
        "text": "hea",
        "lineIndex": 4
      },
      {
        "startBeat": 48.0,
        "durationBeats": 1.938,
        "text": "ven",
        "lineIndex": 4
      },
      {
        "startBeat": 50.0,
        "durationBeats": 0.938,
        "text": "ly",
        "lineIndex": 4
      },
      {
        "startBeat": 51.0,
        "durationBeats": 1.438,
        "text": "peace",
        "lineIndex": 4
      },
      {
        "startBeat": 52.5,
        "durationBeats": 0.438,
        "text": "Sleep",
        "lineIndex": 5
      },
      {
        "startBeat": 53.0,
        "durationBeats": 0.938,
        "text": "in",
        "lineIndex": 5
      },
      {
        "startBeat": 54.0,
        "durationBeats": 2.938,
        "text": "hea",
        "lineIndex": 5
      },
      {
        "startBeat": 57.0,
        "durationBeats": 2.938,
        "text": "ven",
        "lineIndex": 5
      },
      {
        "startBeat": 60.0,
        "durationBeats": 0.938,
        "text": "ly",
        "lineIndex": 5
      },
      {
        "startBeat": 61.0,
        "durationBeats": 0.938,
        "text": "peace",
        "lineIndex": 5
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
        "startBeat": 3.5,
        "durationBeats": 0.5,
        "text": "grace",
        "lineIndex": 0
      },
      {
        "startBeat": 4.0,
        "durationBeats": 2.0,
        "text": "how",
        "lineIndex": 0
      },
      {
        "startBeat": 6.0,
        "durationBeats": 1.0,
        "text": "sweet",
        "lineIndex": 0
      },
      {
        "startBeat": 7.0,
        "durationBeats": 2.0,
        "text": "the",
        "lineIndex": 0
      },
      {
        "startBeat": 9.0,
        "durationBeats": 1.0,
        "text": "sound",
        "lineIndex": 0
      },
      {
        "startBeat": 10.0,
        "durationBeats": 1.99,
        "text": "That",
        "lineIndex": 1
      },
      {
        "startBeat": 12.0,
        "durationBeats": 1.0,
        "text": "saved",
        "lineIndex": 1
      },
      {
        "startBeat": 13.0,
        "durationBeats": 2.0,
        "text": "a",
        "lineIndex": 1
      },
      {
        "startBeat": 15.0,
        "durationBeats": 0.5,
        "text": "wretch",
        "lineIndex": 1
      },
      {
        "startBeat": 15.5,
        "durationBeats": 0.5,
        "text": "like",
        "lineIndex": 1
      },
      {
        "startBeat": 16.0,
        "durationBeats": 2.0,
        "text": "me",
        "lineIndex": 1
      },
      {
        "startBeat": 18.0,
        "durationBeats": 1.0,
        "text": "I",
        "lineIndex": 2
      },
      {
        "startBeat": 19.0,
        "durationBeats": 2.0,
        "text": "once",
        "lineIndex": 2
      },
      {
        "startBeat": 21.0,
        "durationBeats": 1.0,
        "text": "was",
        "lineIndex": 2
      },
      {
        "startBeat": 22.0,
        "durationBeats": 1.5,
        "text": "lost",
        "lineIndex": 2
      },
      {
        "startBeat": 23.5,
        "durationBeats": 0.5,
        "text": "but",
        "lineIndex": 2
      },
      {
        "startBeat": 24.0,
        "durationBeats": 0.5,
        "text": "now",
        "lineIndex": 2
      },
      {
        "startBeat": 24.5,
        "durationBeats": 0.5,
        "text": "am",
        "lineIndex": 2
      },
      {
        "startBeat": 25.0,
        "durationBeats": 2.0,
        "text": "found",
        "lineIndex": 2
      },
      {
        "startBeat": 27.0,
        "durationBeats": 1.0,
        "text": "Was",
        "lineIndex": 3
      },
      {
        "startBeat": 28.0,
        "durationBeats": 1.5,
        "text": "blind",
        "lineIndex": 3
      },
      {
        "startBeat": 29.5,
        "durationBeats": 0.49,
        "text": "but",
        "lineIndex": 3
      },
      {
        "startBeat": 30.0,
        "durationBeats": 0.5,
        "text": "now",
        "lineIndex": 3
      },
      {
        "startBeat": 30.5,
        "durationBeats": 0.5,
        "text": "I",
        "lineIndex": 3
      },
      {
        "startBeat": 31.0,
        "durationBeats": 1.99,
        "text": "see",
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
  "beg-count-ducks": {
    "lines": [
      "门前大桥下",
      "游过一群鸭",
      "快来快来数一数",
      "二四六七八",
      "咕嘎咕嘎真呀真多呀",
      "数不清到底多少鸭"
    ],
    "syllables": [
      {
        "startBeat": 0.0,
        "durationBeats": 0.438,
        "text": "门",
        "lineIndex": 0
      },
      {
        "startBeat": 0.5,
        "durationBeats": 0.438,
        "text": "前",
        "lineIndex": 0
      },
      {
        "startBeat": 1.0,
        "durationBeats": 0.438,
        "text": "大",
        "lineIndex": 0
      },
      {
        "startBeat": 1.5,
        "durationBeats": 0.438,
        "text": "桥",
        "lineIndex": 0
      },
      {
        "startBeat": 2.0,
        "durationBeats": 0.438,
        "text": "下",
        "lineIndex": 0
      },
      {
        "startBeat": 2.5,
        "durationBeats": 0.438,
        "text": "游",
        "lineIndex": 1
      },
      {
        "startBeat": 3.0,
        "durationBeats": 0.438,
        "text": "过",
        "lineIndex": 1
      },
      {
        "startBeat": 3.5,
        "durationBeats": 0.438,
        "text": "一",
        "lineIndex": 1
      },
      {
        "startBeat": 4.0,
        "durationBeats": 0.438,
        "text": "群",
        "lineIndex": 1
      },
      {
        "startBeat": 4.5,
        "durationBeats": 0.438,
        "text": "鸭",
        "lineIndex": 1
      },
      {
        "startBeat": 5.0,
        "durationBeats": 0.438,
        "text": "快",
        "lineIndex": 2
      },
      {
        "startBeat": 5.5,
        "durationBeats": 0.438,
        "text": "来",
        "lineIndex": 2
      },
      {
        "startBeat": 6.0,
        "durationBeats": 0.938,
        "text": "快",
        "lineIndex": 2
      },
      {
        "startBeat": 8.0,
        "durationBeats": 0.938,
        "text": "来",
        "lineIndex": 2
      },
      {
        "startBeat": 9.0,
        "durationBeats": 0.938,
        "text": "数",
        "lineIndex": 2
      },
      {
        "startBeat": 10.0,
        "durationBeats": 0.438,
        "text": "一",
        "lineIndex": 2
      },
      {
        "startBeat": 10.5,
        "durationBeats": 0.438,
        "text": "数",
        "lineIndex": 2
      },
      {
        "startBeat": 11.0,
        "durationBeats": 0.938,
        "text": "二",
        "lineIndex": 3
      },
      {
        "startBeat": 12.0,
        "durationBeats": 0.438,
        "text": "四",
        "lineIndex": 3
      },
      {
        "startBeat": 12.5,
        "durationBeats": 0.438,
        "text": "六",
        "lineIndex": 3
      },
      {
        "startBeat": 13.0,
        "durationBeats": 0.438,
        "text": "七",
        "lineIndex": 3
      },
      {
        "startBeat": 13.5,
        "durationBeats": 0.438,
        "text": "八",
        "lineIndex": 3
      },
      {
        "startBeat": 14.0,
        "durationBeats": 0.938,
        "text": "咕",
        "lineIndex": 4
      },
      {
        "startBeat": 16.0,
        "durationBeats": 0.438,
        "text": "嘎",
        "lineIndex": 4
      },
      {
        "startBeat": 16.5,
        "durationBeats": 0.438,
        "text": "咕",
        "lineIndex": 4
      },
      {
        "startBeat": 17.0,
        "durationBeats": 0.438,
        "text": "嘎",
        "lineIndex": 4
      },
      {
        "startBeat": 17.5,
        "durationBeats": 0.438,
        "text": "真",
        "lineIndex": 4
      },
      {
        "startBeat": 18.0,
        "durationBeats": 0.438,
        "text": "呀",
        "lineIndex": 4
      },
      {
        "startBeat": 18.5,
        "durationBeats": 0.438,
        "text": "真",
        "lineIndex": 4
      },
      {
        "startBeat": 19.0,
        "durationBeats": 0.938,
        "text": "多",
        "lineIndex": 4
      },
      {
        "startBeat": 20.0,
        "durationBeats": 0.438,
        "text": "呀",
        "lineIndex": 4
      },
      {
        "startBeat": 20.5,
        "durationBeats": 0.438,
        "text": "数",
        "lineIndex": 5
      },
      {
        "startBeat": 21.0,
        "durationBeats": 0.438,
        "text": "不",
        "lineIndex": 5
      },
      {
        "startBeat": 21.5,
        "durationBeats": 0.438,
        "text": "清",
        "lineIndex": 5
      },
      {
        "startBeat": 22.0,
        "durationBeats": 0.938,
        "text": "到",
        "lineIndex": 5
      },
      {
        "startBeat": 24.0,
        "durationBeats": 0.938,
        "text": "底",
        "lineIndex": 5
      },
      {
        "startBeat": 25.0,
        "durationBeats": 0.438,
        "text": "多",
        "lineIndex": 5
      },
      {
        "startBeat": 26.0,
        "durationBeats": 0.938,
        "text": "少",
        "lineIndex": 5
      },
      {
        "startBeat": 27.0,
        "durationBeats": 0.438,
        "text": "鸭",
        "lineIndex": 5
      }
    ]
  },
  "beg-find-friends": {
    "lines": [
      "找呀找呀找朋友",
      "找到一个好朋友",
      "敬个礼呀握握手",
      "你是我的好朋友",
      "再见"
    ],
    "syllables": [
      {
        "startBeat": 0.0,
        "durationBeats": 0.375,
        "text": "找",
        "lineIndex": 0
      },
      {
        "startBeat": 0.5,
        "durationBeats": 0.375,
        "text": "呀",
        "lineIndex": 0
      },
      {
        "startBeat": 1.0,
        "durationBeats": 0.875,
        "text": "找",
        "lineIndex": 0
      },
      {
        "startBeat": 2.0,
        "durationBeats": 0.375,
        "text": "呀",
        "lineIndex": 0
      },
      {
        "startBeat": 2.5,
        "durationBeats": 0.375,
        "text": "找",
        "lineIndex": 0
      },
      {
        "startBeat": 3.0,
        "durationBeats": 0.875,
        "text": "朋",
        "lineIndex": 0
      },
      {
        "startBeat": 4.0,
        "durationBeats": 0.375,
        "text": "友",
        "lineIndex": 0
      },
      {
        "startBeat": 4.5,
        "durationBeats": 0.375,
        "text": "找",
        "lineIndex": 1
      },
      {
        "startBeat": 5.0,
        "durationBeats": 0.375,
        "text": "到",
        "lineIndex": 1
      },
      {
        "startBeat": 5.5,
        "durationBeats": 0.375,
        "text": "一",
        "lineIndex": 1
      },
      {
        "startBeat": 6.0,
        "durationBeats": 0.375,
        "text": "个",
        "lineIndex": 1
      },
      {
        "startBeat": 6.5,
        "durationBeats": 0.375,
        "text": "好",
        "lineIndex": 1
      },
      {
        "startBeat": 7.0,
        "durationBeats": 0.375,
        "text": "朋",
        "lineIndex": 1
      },
      {
        "startBeat": 8.0,
        "durationBeats": 0.375,
        "text": "友",
        "lineIndex": 1
      },
      {
        "startBeat": 8.5,
        "durationBeats": 0.375,
        "text": "敬",
        "lineIndex": 2
      },
      {
        "startBeat": 9.0,
        "durationBeats": 0.375,
        "text": "个",
        "lineIndex": 2
      },
      {
        "startBeat": 9.5,
        "durationBeats": 0.375,
        "text": "礼",
        "lineIndex": 2
      },
      {
        "startBeat": 10.0,
        "durationBeats": 0.375,
        "text": "呀",
        "lineIndex": 2
      },
      {
        "startBeat": 10.5,
        "durationBeats": 0.375,
        "text": "握",
        "lineIndex": 2
      },
      {
        "startBeat": 11.0,
        "durationBeats": 0.875,
        "text": "握",
        "lineIndex": 2
      },
      {
        "startBeat": 12.0,
        "durationBeats": 0.375,
        "text": "手",
        "lineIndex": 2
      },
      {
        "startBeat": 12.5,
        "durationBeats": 0.375,
        "text": "你",
        "lineIndex": 3
      },
      {
        "startBeat": 13.0,
        "durationBeats": 0.375,
        "text": "是",
        "lineIndex": 3
      },
      {
        "startBeat": 13.5,
        "durationBeats": 0.375,
        "text": "我",
        "lineIndex": 3
      },
      {
        "startBeat": 14.0,
        "durationBeats": 0.375,
        "text": "的",
        "lineIndex": 3
      },
      {
        "startBeat": 14.5,
        "durationBeats": 0.375,
        "text": "好",
        "lineIndex": 3
      },
      {
        "startBeat": 15.0,
        "durationBeats": 0.875,
        "text": "朋",
        "lineIndex": 3
      },
      {
        "startBeat": 16.0,
        "durationBeats": 0.375,
        "text": "友",
        "lineIndex": 3
      },
      {
        "startBeat": 16.5,
        "durationBeats": 0.375,
        "text": "再",
        "lineIndex": 4
      },
      {
        "startBeat": 17.0,
        "durationBeats": 0.375,
        "text": "见",
        "lineIndex": 4
      }
    ]
  },
  "beg-pull-turnip": {
    "lines": [
      "拔萝卜拔萝卜",
      "嘿哟嘿哟拔萝卜",
      "嘿哟嘿哟拔不动",
      "小姑娘快快来",
      "快来帮我们拔萝卜"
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
      },
      {
        "startBeat": 12.5,
        "durationBeats": 0.438,
        "text": "小",
        "lineIndex": 3
      },
      {
        "startBeat": 13.0,
        "durationBeats": 0.438,
        "text": "姑",
        "lineIndex": 3
      },
      {
        "startBeat": 13.5,
        "durationBeats": 0.438,
        "text": "娘",
        "lineIndex": 3
      },
      {
        "startBeat": 14.0,
        "durationBeats": 0.438,
        "text": "快",
        "lineIndex": 3
      },
      {
        "startBeat": 14.5,
        "durationBeats": 0.438,
        "text": "快",
        "lineIndex": 3
      },
      {
        "startBeat": 15.0,
        "durationBeats": 0.938,
        "text": "来",
        "lineIndex": 3
      },
      {
        "startBeat": 16.0,
        "durationBeats": 0.688,
        "text": "快",
        "lineIndex": 4
      },
      {
        "startBeat": 16.75,
        "durationBeats": 0.188,
        "text": "来",
        "lineIndex": 4
      },
      {
        "startBeat": 17.0,
        "durationBeats": 0.938,
        "text": "帮",
        "lineIndex": 4
      },
      {
        "startBeat": 18.0,
        "durationBeats": 0.688,
        "text": "我",
        "lineIndex": 4
      },
      {
        "startBeat": 18.75,
        "durationBeats": 0.188,
        "text": "们",
        "lineIndex": 4
      },
      {
        "startBeat": 19.0,
        "durationBeats": 0.938,
        "text": "拔",
        "lineIndex": 4
      },
      {
        "startBeat": 20.0,
        "durationBeats": 0.438,
        "text": "萝",
        "lineIndex": 4
      },
      {
        "startBeat": 20.5,
        "durationBeats": 0.438,
        "text": "卜",
        "lineIndex": 4
      }
    ]
  },
  "beg-painter": {
    "lines": [
      "我是一个粉刷匠",
      "粉刷本领强",
      "我要把那新房子",
      "刷得很漂亮",
      "刷了房顶又刷墙",
      "刷子飞舞忙"
    ],
    "syllables": [
      {
        "startBeat": 0.0,
        "durationBeats": 0.15,
        "text": "我",
        "lineIndex": 0
      },
      {
        "startBeat": 0.5,
        "durationBeats": 0.15,
        "text": "是",
        "lineIndex": 0
      },
      {
        "startBeat": 1.0,
        "durationBeats": 0.15,
        "text": "一",
        "lineIndex": 0
      },
      {
        "startBeat": 1.5,
        "durationBeats": 0.15,
        "text": "个",
        "lineIndex": 0
      },
      {
        "startBeat": 2.0,
        "durationBeats": 0.15,
        "text": "粉",
        "lineIndex": 0
      },
      {
        "startBeat": 2.5,
        "durationBeats": 0.15,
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
        "durationBeats": 0.15,
        "text": "粉",
        "lineIndex": 1
      },
      {
        "startBeat": 4.5,
        "durationBeats": 0.15,
        "text": "刷",
        "lineIndex": 1
      },
      {
        "startBeat": 5.0,
        "durationBeats": 0.15,
        "text": "本",
        "lineIndex": 1
      },
      {
        "startBeat": 5.5,
        "durationBeats": 0.15,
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
        "durationBeats": 0.15,
        "text": "我",
        "lineIndex": 2
      },
      {
        "startBeat": 8.5,
        "durationBeats": 0.15,
        "text": "要",
        "lineIndex": 2
      },
      {
        "startBeat": 9.0,
        "durationBeats": 0.15,
        "text": "把",
        "lineIndex": 2
      },
      {
        "startBeat": 9.5,
        "durationBeats": 0.15,
        "text": "那",
        "lineIndex": 2
      },
      {
        "startBeat": 10.0,
        "durationBeats": 0.15,
        "text": "新",
        "lineIndex": 2
      },
      {
        "startBeat": 10.5,
        "durationBeats": 0.15,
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
        "durationBeats": 0.15,
        "text": "刷",
        "lineIndex": 3
      },
      {
        "startBeat": 12.5,
        "durationBeats": 0.15,
        "text": "得",
        "lineIndex": 3
      },
      {
        "startBeat": 13.0,
        "durationBeats": 0.15,
        "text": "很",
        "lineIndex": 3
      },
      {
        "startBeat": 13.5,
        "durationBeats": 0.15,
        "text": "漂",
        "lineIndex": 3
      },
      {
        "startBeat": 14.0,
        "durationBeats": 1.875,
        "text": "亮",
        "lineIndex": 3
      },
      {
        "startBeat": 16.0,
        "durationBeats": 0.15,
        "text": "刷",
        "lineIndex": 4
      },
      {
        "startBeat": 16.5,
        "durationBeats": 0.15,
        "text": "了",
        "lineIndex": 4
      },
      {
        "startBeat": 17.0,
        "durationBeats": 0.15,
        "text": "房",
        "lineIndex": 4
      },
      {
        "startBeat": 17.5,
        "durationBeats": 0.15,
        "text": "顶",
        "lineIndex": 4
      },
      {
        "startBeat": 18.0,
        "durationBeats": 0.15,
        "text": "又",
        "lineIndex": 4
      },
      {
        "startBeat": 18.5,
        "durationBeats": 0.15,
        "text": "刷",
        "lineIndex": 4
      },
      {
        "startBeat": 19.0,
        "durationBeats": 0.875,
        "text": "墙",
        "lineIndex": 4
      },
      {
        "startBeat": 20.0,
        "durationBeats": 0.15,
        "text": "刷",
        "lineIndex": 5
      },
      {
        "startBeat": 20.5,
        "durationBeats": 0.15,
        "text": "子",
        "lineIndex": 5
      },
      {
        "startBeat": 21.0,
        "durationBeats": 0.15,
        "text": "飞",
        "lineIndex": 5
      },
      {
        "startBeat": 21.5,
        "durationBeats": 0.15,
        "text": "舞",
        "lineIndex": 5
      },
      {
        "startBeat": 22.0,
        "durationBeats": 1.875,
        "text": "忙",
        "lineIndex": 5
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
        "durationBeats": 1.0,
        "text": "笑",
        "lineIndex": 1
      },
      {
        "startBeat": 7.0,
        "durationBeats": 0.375,
        "text": "小",
        "lineIndex": 2
      },
      {
        "startBeat": 8.0,
        "durationBeats": 0.375,
        "text": "鸟",
        "lineIndex": 2
      },
      {
        "startBeat": 8.5,
        "durationBeats": 0.375,
        "text": "说",
        "lineIndex": 2
      },
      {
        "startBeat": 9.0,
        "durationBeats": 0.875,
        "text": "早",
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
        "text": "你",
        "lineIndex": 3
      },
      {
        "startBeat": 12.0,
        "durationBeats": 0.375,
        "text": "为",
        "lineIndex": 3
      },
      {
        "startBeat": 12.5,
        "durationBeats": 0.375,
        "text": "什",
        "lineIndex": 3
      },
      {
        "startBeat": 13.0,
        "durationBeats": 0.375,
        "text": "么",
        "lineIndex": 3
      },
      {
        "startBeat": 13.5,
        "durationBeats": 0.375,
        "text": "背",
        "lineIndex": 3
      },
      {
        "startBeat": 14.0,
        "durationBeats": 0.375,
        "text": "上",
        "lineIndex": 3
      },
      {
        "startBeat": 14.5,
        "durationBeats": 0.375,
        "text": "小",
        "lineIndex": 3
      },
      {
        "startBeat": 15.0,
        "durationBeats": 0.375,
        "text": "书",
        "lineIndex": 3
      },
      {
        "startBeat": 15.5,
        "durationBeats": 0.375,
        "text": "包",
        "lineIndex": 3
      }
    ]
  },
  "beg-little-bee": {
    "lines": [
      "嗡嗡嗡嗡嗡嗡",
      "大家一起勤做工",
      "来匆匆去匆匆",
      "做工兴味浓",
      "天暖花好不做工",
      "将来哪里好过冬"
    ],
    "syllables": [
      {
        "startBeat": 0.0,
        "durationBeats": 0.5,
        "text": "嗡",
        "lineIndex": 0
      },
      {
        "startBeat": 0.5,
        "durationBeats": 0.438,
        "text": "嗡",
        "lineIndex": 0
      },
      {
        "startBeat": 1.0,
        "durationBeats": 0.5,
        "text": "嗡",
        "lineIndex": 0
      },
      {
        "startBeat": 1.5,
        "durationBeats": 0.438,
        "text": "嗡",
        "lineIndex": 0
      },
      {
        "startBeat": 2.0,
        "durationBeats": 0.938,
        "text": "嗡",
        "lineIndex": 0
      },
      {
        "startBeat": 3.0,
        "durationBeats": 0.438,
        "text": "嗡",
        "lineIndex": 0
      },
      {
        "startBeat": 3.5,
        "durationBeats": 0.438,
        "text": "大",
        "lineIndex": 1
      },
      {
        "startBeat": 4.0,
        "durationBeats": 0.438,
        "text": "家",
        "lineIndex": 1
      },
      {
        "startBeat": 4.5,
        "durationBeats": 0.438,
        "text": "一",
        "lineIndex": 1
      },
      {
        "startBeat": 5.0,
        "durationBeats": 0.438,
        "text": "起",
        "lineIndex": 1
      },
      {
        "startBeat": 5.5,
        "durationBeats": 0.438,
        "text": "勤",
        "lineIndex": 1
      },
      {
        "startBeat": 6.0,
        "durationBeats": 0.5,
        "text": "做",
        "lineIndex": 1
      },
      {
        "startBeat": 6.5,
        "durationBeats": 0.438,
        "text": "工",
        "lineIndex": 1
      },
      {
        "startBeat": 7.0,
        "durationBeats": 0.438,
        "text": "来",
        "lineIndex": 2
      },
      {
        "startBeat": 7.5,
        "durationBeats": 0.438,
        "text": "匆",
        "lineIndex": 2
      },
      {
        "startBeat": 8.0,
        "durationBeats": 0.438,
        "text": "匆",
        "lineIndex": 2
      },
      {
        "startBeat": 8.5,
        "durationBeats": 0.438,
        "text": "去",
        "lineIndex": 2
      },
      {
        "startBeat": 9.0,
        "durationBeats": 0.438,
        "text": "匆",
        "lineIndex": 2
      },
      {
        "startBeat": 9.5,
        "durationBeats": 0.438,
        "text": "匆",
        "lineIndex": 2
      },
      {
        "startBeat": 10.0,
        "durationBeats": 0.438,
        "text": "做",
        "lineIndex": 3
      },
      {
        "startBeat": 10.5,
        "durationBeats": 0.438,
        "text": "工",
        "lineIndex": 3
      },
      {
        "startBeat": 11.0,
        "durationBeats": 0.438,
        "text": "兴",
        "lineIndex": 3
      },
      {
        "startBeat": 11.5,
        "durationBeats": 0.438,
        "text": "味",
        "lineIndex": 3
      },
      {
        "startBeat": 12.0,
        "durationBeats": 0.438,
        "text": "浓",
        "lineIndex": 3
      },
      {
        "startBeat": 12.5,
        "durationBeats": 0.438,
        "text": "天",
        "lineIndex": 4
      },
      {
        "startBeat": 13.0,
        "durationBeats": 0.438,
        "text": "暖",
        "lineIndex": 4
      },
      {
        "startBeat": 13.5,
        "durationBeats": 0.438,
        "text": "花",
        "lineIndex": 4
      },
      {
        "startBeat": 14.0,
        "durationBeats": 0.438,
        "text": "好",
        "lineIndex": 4
      },
      {
        "startBeat": 14.5,
        "durationBeats": 0.438,
        "text": "不",
        "lineIndex": 4
      },
      {
        "startBeat": 15.0,
        "durationBeats": 0.438,
        "text": "做",
        "lineIndex": 4
      },
      {
        "startBeat": 15.5,
        "durationBeats": 0.438,
        "text": "工",
        "lineIndex": 4
      },
      {
        "startBeat": 16.0,
        "durationBeats": 0.5,
        "text": "将",
        "lineIndex": 5
      },
      {
        "startBeat": 16.5,
        "durationBeats": 0.438,
        "text": "来",
        "lineIndex": 5
      },
      {
        "startBeat": 17.0,
        "durationBeats": 0.5,
        "text": "哪",
        "lineIndex": 5
      },
      {
        "startBeat": 17.5,
        "durationBeats": 0.438,
        "text": "里",
        "lineIndex": 5
      },
      {
        "startBeat": 18.0,
        "durationBeats": 0.938,
        "text": "好",
        "lineIndex": 5
      },
      {
        "startBeat": 19.0,
        "durationBeats": 0.438,
        "text": "过",
        "lineIndex": 5
      },
      {
        "startBeat": 19.5,
        "durationBeats": 0.438,
        "text": "冬",
        "lineIndex": 5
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
        "startBeat": 16.0,
        "durationBeats": 0.875,
        "text": "dians",
        "lineIndex": 1
      },
      {
        "startBeat": 17.0,
        "durationBeats": 0.375,
        "text": "Se",
        "lineIndex": 2
      },
      {
        "startBeat": 17.5,
        "durationBeats": 0.375,
        "text": "ven",
        "lineIndex": 2
      },
      {
        "startBeat": 18.0,
        "durationBeats": 0.875,
        "text": "lit",
        "lineIndex": 2
      },
      {
        "startBeat": 19.0,
        "durationBeats": 0.375,
        "text": "tle",
        "lineIndex": 2
      },
      {
        "startBeat": 19.5,
        "durationBeats": 0.375,
        "text": "eight",
        "lineIndex": 2
      },
      {
        "startBeat": 20.0,
        "durationBeats": 0.875,
        "text": "lit",
        "lineIndex": 2
      },
      {
        "startBeat": 21.0,
        "durationBeats": 0.375,
        "text": "tle",
        "lineIndex": 2
      },
      {
        "startBeat": 21.5,
        "durationBeats": 0.375,
        "text": "nine",
        "lineIndex": 2
      },
      {
        "startBeat": 22.0,
        "durationBeats": 0.875,
        "text": "lit",
        "lineIndex": 2
      },
      {
        "startBeat": 23.0,
        "durationBeats": 0.875,
        "text": "tle",
        "lineIndex": 2
      },
      {
        "startBeat": 24.0,
        "durationBeats": 0.875,
        "text": "In",
        "lineIndex": 2
      },
      {
        "startBeat": 25.0,
        "durationBeats": 0.875,
        "text": "dians",
        "lineIndex": 2
      },
      {
        "startBeat": 26.0,
        "durationBeats": 0.875,
        "text": "Ten",
        "lineIndex": 3
      },
      {
        "startBeat": 27.0,
        "durationBeats": 0.875,
        "text": "lit",
        "lineIndex": 3
      },
      {
        "startBeat": 28.0,
        "durationBeats": 3.875,
        "text": "tle",
        "lineIndex": 3
      }
    ]
  },
  "beg-cuckoo": {
    "lines": [
      "布谷布谷",
      "树林里面叫",
      "春夏秋冬报时节",
      "大家都欢笑"
    ],
    "syllables": [
      {
        "startBeat": 0.0,
        "durationBeats": 0.938,
        "text": "布",
        "lineIndex": 0
      },
      {
        "startBeat": 1.0,
        "durationBeats": 0.438,
        "text": "谷",
        "lineIndex": 0
      },
      {
        "startBeat": 3.0,
        "durationBeats": 0.938,
        "text": "布",
        "lineIndex": 0
      },
      {
        "startBeat": 4.0,
        "durationBeats": 0.438,
        "text": "谷",
        "lineIndex": 0
      },
      {
        "startBeat": 6.0,
        "durationBeats": 0.938,
        "text": "树",
        "lineIndex": 1
      },
      {
        "startBeat": 7.0,
        "durationBeats": 0.938,
        "text": "林",
        "lineIndex": 1
      },
      {
        "startBeat": 8.0,
        "durationBeats": 0.938,
        "text": "里",
        "lineIndex": 1
      },
      {
        "startBeat": 9.0,
        "durationBeats": 2.938,
        "text": "面",
        "lineIndex": 1
      },
      {
        "startBeat": 12.0,
        "durationBeats": 0.938,
        "text": "叫",
        "lineIndex": 1
      },
      {
        "startBeat": 13.0,
        "durationBeats": 0.438,
        "text": "春",
        "lineIndex": 2
      },
      {
        "startBeat": 15.0,
        "durationBeats": 0.938,
        "text": "夏",
        "lineIndex": 2
      },
      {
        "startBeat": 16.0,
        "durationBeats": 0.438,
        "text": "秋",
        "lineIndex": 2
      },
      {
        "startBeat": 18.0,
        "durationBeats": 0.938,
        "text": "冬",
        "lineIndex": 2
      },
      {
        "startBeat": 19.0,
        "durationBeats": 0.938,
        "text": "报",
        "lineIndex": 2
      },
      {
        "startBeat": 20.0,
        "durationBeats": 0.938,
        "text": "时",
        "lineIndex": 2
      },
      {
        "startBeat": 21.0,
        "durationBeats": 2.938,
        "text": "节",
        "lineIndex": 2
      },
      {
        "startBeat": 24.0,
        "durationBeats": 0.938,
        "text": "大",
        "lineIndex": 3
      },
      {
        "startBeat": 25.0,
        "durationBeats": 0.938,
        "text": "家",
        "lineIndex": 3
      },
      {
        "startBeat": 26.0,
        "durationBeats": 0.938,
        "text": "都",
        "lineIndex": 3
      },
      {
        "startBeat": 27.0,
        "durationBeats": 1.938,
        "text": "欢",
        "lineIndex": 3
      },
      {
        "startBeat": 29.0,
        "durationBeats": 0.938,
        "text": "笑",
        "lineIndex": 3
      }
    ]
  },
  "beg-little-boat": {
    "lines": [
      "蓝蓝的天空银河里",
      "有只小白船",
      "船上有棵桂花树",
      "白兔在游玩",
      "桨儿桨儿看不见",
      "船上也没帆",
      "飘呀飘呀飘向西天"
    ],
    "syllables": [
      {
        "startBeat": 0.0,
        "durationBeats": 1.938,
        "text": "蓝",
        "lineIndex": 0
      },
      {
        "startBeat": 2.0,
        "durationBeats": 0.938,
        "text": "蓝",
        "lineIndex": 0
      },
      {
        "startBeat": 3.0,
        "durationBeats": 1.938,
        "text": "的",
        "lineIndex": 0
      },
      {
        "startBeat": 5.0,
        "durationBeats": 0.938,
        "text": "天",
        "lineIndex": 0
      },
      {
        "startBeat": 6.0,
        "durationBeats": 0.938,
        "text": "空",
        "lineIndex": 0
      },
      {
        "startBeat": 7.0,
        "durationBeats": 0.438,
        "text": "银",
        "lineIndex": 0
      },
      {
        "startBeat": 7.5,
        "durationBeats": 0.438,
        "text": "河",
        "lineIndex": 0
      },
      {
        "startBeat": 8.0,
        "durationBeats": 0.938,
        "text": "里",
        "lineIndex": 0
      },
      {
        "startBeat": 9.0,
        "durationBeats": 1.0,
        "text": "有",
        "lineIndex": 1
      },
      {
        "startBeat": 10.0,
        "durationBeats": 0.938,
        "text": "只",
        "lineIndex": 1
      },
      {
        "startBeat": 11.0,
        "durationBeats": 0.938,
        "text": "小",
        "lineIndex": 1
      },
      {
        "startBeat": 12.0,
        "durationBeats": 1.938,
        "text": "白",
        "lineIndex": 1
      },
      {
        "startBeat": 14.0,
        "durationBeats": 0.938,
        "text": "船",
        "lineIndex": 1
      },
      {
        "startBeat": 15.0,
        "durationBeats": 1.938,
        "text": "船",
        "lineIndex": 2
      },
      {
        "startBeat": 17.0,
        "durationBeats": 0.938,
        "text": "上",
        "lineIndex": 2
      },
      {
        "startBeat": 18.0,
        "durationBeats": 2.0,
        "text": "有",
        "lineIndex": 2
      },
      {
        "startBeat": 20.0,
        "durationBeats": 0.938,
        "text": "棵",
        "lineIndex": 2
      },
      {
        "startBeat": 23.0,
        "durationBeats": 0.938,
        "text": "桂",
        "lineIndex": 2
      },
      {
        "startBeat": 24.0,
        "durationBeats": 1.938,
        "text": "花",
        "lineIndex": 2
      },
      {
        "startBeat": 26.0,
        "durationBeats": 0.938,
        "text": "树",
        "lineIndex": 2
      },
      {
        "startBeat": 27.0,
        "durationBeats": 1.938,
        "text": "白",
        "lineIndex": 3
      },
      {
        "startBeat": 29.0,
        "durationBeats": 0.938,
        "text": "兔",
        "lineIndex": 3
      },
      {
        "startBeat": 30.0,
        "durationBeats": 0.938,
        "text": "在",
        "lineIndex": 3
      },
      {
        "startBeat": 31.0,
        "durationBeats": 0.438,
        "text": "游",
        "lineIndex": 3
      },
      {
        "startBeat": 31.5,
        "durationBeats": 0.438,
        "text": "玩",
        "lineIndex": 3
      },
      {
        "startBeat": 32.0,
        "durationBeats": 0.938,
        "text": "桨",
        "lineIndex": 4
      },
      {
        "startBeat": 33.0,
        "durationBeats": 1.0,
        "text": "儿",
        "lineIndex": 4
      },
      {
        "startBeat": 34.0,
        "durationBeats": 0.938,
        "text": "桨",
        "lineIndex": 4
      },
      {
        "startBeat": 35.0,
        "durationBeats": 0.938,
        "text": "儿",
        "lineIndex": 4
      },
      {
        "startBeat": 36.0,
        "durationBeats": 1.0,
        "text": "看",
        "lineIndex": 4
      },
      {
        "startBeat": 37.0,
        "durationBeats": 0.938,
        "text": "不",
        "lineIndex": 4
      },
      {
        "startBeat": 38.0,
        "durationBeats": 0.938,
        "text": "见",
        "lineIndex": 4
      },
      {
        "startBeat": 39.0,
        "durationBeats": 1.0,
        "text": "船",
        "lineIndex": 5
      },
      {
        "startBeat": 40.0,
        "durationBeats": 0.938,
        "text": "上",
        "lineIndex": 5
      },
      {
        "startBeat": 41.0,
        "durationBeats": 0.938,
        "text": "也",
        "lineIndex": 5
      },
      {
        "startBeat": 42.0,
        "durationBeats": 1.0,
        "text": "没",
        "lineIndex": 5
      },
      {
        "startBeat": 43.0,
        "durationBeats": 0.938,
        "text": "帆",
        "lineIndex": 5
      },
      {
        "startBeat": 44.0,
        "durationBeats": 0.938,
        "text": "飘",
        "lineIndex": 6
      },
      {
        "startBeat": 45.0,
        "durationBeats": 0.938,
        "text": "呀",
        "lineIndex": 6
      },
      {
        "startBeat": 46.0,
        "durationBeats": 0.938,
        "text": "飘",
        "lineIndex": 6
      },
      {
        "startBeat": 47.0,
        "durationBeats": 0.938,
        "text": "呀",
        "lineIndex": 6
      },
      {
        "startBeat": 48.0,
        "durationBeats": 1.0,
        "text": "飘",
        "lineIndex": 6
      },
      {
        "startBeat": 49.0,
        "durationBeats": 0.938,
        "text": "向",
        "lineIndex": 6
      },
      {
        "startBeat": 50.0,
        "durationBeats": 0.938,
        "text": "西",
        "lineIndex": 6
      },
      {
        "startBeat": 51.0,
        "durationBeats": 1.0,
        "text": "天",
        "lineIndex": 6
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
        "startBeat": 6.5,
        "durationBeats": 1.5,
        "text": "I",
        "lineIndex": 2
      },
      {
        "startBeat": 8.0,
        "durationBeats": 0.25,
        "text": "am",
        "lineIndex": 2
      },
      {
        "startBeat": 8.25,
        "durationBeats": 0.25,
        "text": "go",
        "lineIndex": 2
      },
      {
        "startBeat": 8.5,
        "durationBeats": 0.5,
        "text": "ing",
        "lineIndex": 2
      },
      {
        "startBeat": 9.0,
        "durationBeats": 0.49,
        "text": "to",
        "lineIndex": 2
      },
      {
        "startBeat": 9.5,
        "durationBeats": 0.75,
        "text": "Lou",
        "lineIndex": 2
      },
      {
        "startBeat": 10.25,
        "durationBeats": 0.25,
        "text": "i",
        "lineIndex": 2
      },
      {
        "startBeat": 10.5,
        "durationBeats": 0.5,
        "text": "si",
        "lineIndex": 2
      },
      {
        "startBeat": 11.0,
        "durationBeats": 0.5,
        "text": "a",
        "lineIndex": 2
      },
      {
        "startBeat": 11.5,
        "durationBeats": 0.75,
        "text": "na",
        "lineIndex": 2
      },
      {
        "startBeat": 12.25,
        "durationBeats": 0.25,
        "text": "My",
        "lineIndex": 3
      },
      {
        "startBeat": 12.5,
        "durationBeats": 0.49,
        "text": "true",
        "lineIndex": 3
      },
      {
        "startBeat": 13.0,
        "durationBeats": 0.5,
        "text": "love",
        "lineIndex": 3
      },
      {
        "startBeat": 13.5,
        "durationBeats": 0.49,
        "text": "for",
        "lineIndex": 3
      },
      {
        "startBeat": 14.0,
        "durationBeats": 0.5,
        "text": "to",
        "lineIndex": 3
      },
      {
        "startBeat": 14.5,
        "durationBeats": 1.0,
        "text": "see",
        "lineIndex": 3
      }
    ]
  },
  "beg-kangding": {
    "lines": [
      "跑马溜溜的山上",
      "一朵溜溜的云哟",
      "端端溜溜的照在",
      "康定溜溜的城哟",
      "月亮弯弯",
      "康定溜溜的城哟"
    ],
    "syllables": [
      {
        "startBeat": 0.0,
        "durationBeats": 0.25,
        "text": "跑",
        "lineIndex": 0
      },
      {
        "startBeat": 0.25,
        "durationBeats": 0.188,
        "text": "马",
        "lineIndex": 0
      },
      {
        "startBeat": 0.5,
        "durationBeats": 0.25,
        "text": "溜",
        "lineIndex": 0
      },
      {
        "startBeat": 0.75,
        "durationBeats": 0.188,
        "text": "溜",
        "lineIndex": 0
      },
      {
        "startBeat": 1.0,
        "durationBeats": 0.438,
        "text": "的",
        "lineIndex": 0
      },
      {
        "startBeat": 1.5,
        "durationBeats": 0.188,
        "text": "山",
        "lineIndex": 0
      },
      {
        "startBeat": 1.75,
        "durationBeats": 0.188,
        "text": "上",
        "lineIndex": 0
      },
      {
        "startBeat": 2.0,
        "durationBeats": 0.5,
        "text": "一",
        "lineIndex": 1
      },
      {
        "startBeat": 2.5,
        "durationBeats": 0.25,
        "text": "朵",
        "lineIndex": 1
      },
      {
        "startBeat": 2.75,
        "durationBeats": 0.188,
        "text": "溜",
        "lineIndex": 1
      },
      {
        "startBeat": 3.0,
        "durationBeats": 0.25,
        "text": "溜",
        "lineIndex": 1
      },
      {
        "startBeat": 3.25,
        "durationBeats": 0.188,
        "text": "的",
        "lineIndex": 1
      },
      {
        "startBeat": 3.5,
        "durationBeats": 0.188,
        "text": "云",
        "lineIndex": 1
      },
      {
        "startBeat": 3.75,
        "durationBeats": 0.188,
        "text": "哟",
        "lineIndex": 1
      },
      {
        "startBeat": 4.0,
        "durationBeats": 0.438,
        "text": "端",
        "lineIndex": 2
      },
      {
        "startBeat": 4.5,
        "durationBeats": 0.25,
        "text": "端",
        "lineIndex": 2
      },
      {
        "startBeat": 4.75,
        "durationBeats": 0.188,
        "text": "溜",
        "lineIndex": 2
      },
      {
        "startBeat": 5.0,
        "durationBeats": 0.438,
        "text": "溜",
        "lineIndex": 2
      },
      {
        "startBeat": 5.5,
        "durationBeats": 0.188,
        "text": "的",
        "lineIndex": 2
      },
      {
        "startBeat": 5.75,
        "durationBeats": 0.188,
        "text": "照",
        "lineIndex": 2
      },
      {
        "startBeat": 6.0,
        "durationBeats": 0.688,
        "text": "在",
        "lineIndex": 2
      },
      {
        "startBeat": 6.75,
        "durationBeats": 0.188,
        "text": "康",
        "lineIndex": 3
      },
      {
        "startBeat": 7.0,
        "durationBeats": 0.938,
        "text": "定",
        "lineIndex": 3
      },
      {
        "startBeat": 8.0,
        "durationBeats": 0.438,
        "text": "溜",
        "lineIndex": 3
      },
      {
        "startBeat": 8.5,
        "durationBeats": 0.25,
        "text": "溜",
        "lineIndex": 3
      },
      {
        "startBeat": 8.75,
        "durationBeats": 0.188,
        "text": "的",
        "lineIndex": 3
      },
      {
        "startBeat": 9.0,
        "durationBeats": 0.438,
        "text": "城",
        "lineIndex": 3
      },
      {
        "startBeat": 9.5,
        "durationBeats": 0.188,
        "text": "哟",
        "lineIndex": 3
      },
      {
        "startBeat": 9.75,
        "durationBeats": 0.188,
        "text": "月",
        "lineIndex": 4
      },
      {
        "startBeat": 10.0,
        "durationBeats": 0.5,
        "text": "亮",
        "lineIndex": 4
      },
      {
        "startBeat": 10.5,
        "durationBeats": 0.25,
        "text": "弯",
        "lineIndex": 4
      },
      {
        "startBeat": 10.75,
        "durationBeats": 0.188,
        "text": "弯",
        "lineIndex": 4
      },
      {
        "startBeat": 11.0,
        "durationBeats": 0.25,
        "text": "康",
        "lineIndex": 5
      },
      {
        "startBeat": 11.25,
        "durationBeats": 0.188,
        "text": "定",
        "lineIndex": 5
      },
      {
        "startBeat": 11.5,
        "durationBeats": 0.188,
        "text": "溜",
        "lineIndex": 5
      },
      {
        "startBeat": 11.75,
        "durationBeats": 0.188,
        "text": "溜",
        "lineIndex": 5
      },
      {
        "startBeat": 12.0,
        "durationBeats": 0.438,
        "text": "的",
        "lineIndex": 5
      },
      {
        "startBeat": 12.5,
        "durationBeats": 0.438,
        "text": "城",
        "lineIndex": 5
      },
      {
        "startBeat": 13.0,
        "durationBeats": 0.188,
        "text": "哟",
        "lineIndex": 5
      }
    ]
  },
  "beg-youth-dance": {
    "lines": [
      "太阳下山明朝依旧爬上来",
      "花儿谢了明年还是一样的开",
      "我的青春小鸟一样不回来",
      "别的那呀哟别的那呀哟"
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
        "durationBeats": 0.5,
        "text": "爬",
        "lineIndex": 0
      },
      {
        "startBeat": 4.5,
        "durationBeats": 0.15,
        "text": "上",
        "lineIndex": 0
      },
      {
        "startBeat": 5.0,
        "durationBeats": 0.375,
        "text": "来",
        "lineIndex": 0
      },
      {
        "startBeat": 5.5,
        "durationBeats": 0.375,
        "text": "花",
        "lineIndex": 1
      },
      {
        "startBeat": 6.0,
        "durationBeats": 1.875,
        "text": "儿",
        "lineIndex": 1
      },
      {
        "startBeat": 8.0,
        "durationBeats": 0.375,
        "text": "谢",
        "lineIndex": 1
      },
      {
        "startBeat": 8.5,
        "durationBeats": 0.375,
        "text": "了",
        "lineIndex": 1
      },
      {
        "startBeat": 9.0,
        "durationBeats": 0.375,
        "text": "明",
        "lineIndex": 1
      },
      {
        "startBeat": 9.5,
        "durationBeats": 0.375,
        "text": "年",
        "lineIndex": 1
      },
      {
        "startBeat": 10.0,
        "durationBeats": 0.375,
        "text": "还",
        "lineIndex": 1
      },
      {
        "startBeat": 10.5,
        "durationBeats": 0.375,
        "text": "是",
        "lineIndex": 1
      },
      {
        "startBeat": 11.0,
        "durationBeats": 0.375,
        "text": "一",
        "lineIndex": 1
      },
      {
        "startBeat": 11.5,
        "durationBeats": 0.375,
        "text": "样",
        "lineIndex": 1
      },
      {
        "startBeat": 12.0,
        "durationBeats": 0.5,
        "text": "的",
        "lineIndex": 1
      },
      {
        "startBeat": 12.5,
        "durationBeats": 0.15,
        "text": "开",
        "lineIndex": 1
      },
      {
        "startBeat": 13.0,
        "durationBeats": 0.5,
        "text": "我",
        "lineIndex": 2
      },
      {
        "startBeat": 13.5,
        "durationBeats": 0.15,
        "text": "的",
        "lineIndex": 2
      },
      {
        "startBeat": 13.75,
        "durationBeats": 0.15,
        "text": "青",
        "lineIndex": 2
      },
      {
        "startBeat": 14.0,
        "durationBeats": 0.5,
        "text": "春",
        "lineIndex": 2
      },
      {
        "startBeat": 14.5,
        "durationBeats": 0.15,
        "text": "小",
        "lineIndex": 2
      },
      {
        "startBeat": 15.5,
        "durationBeats": 0.15,
        "text": "鸟",
        "lineIndex": 2
      },
      {
        "startBeat": 16.0,
        "durationBeats": 0.375,
        "text": "一",
        "lineIndex": 2
      },
      {
        "startBeat": 16.5,
        "durationBeats": 0.375,
        "text": "样",
        "lineIndex": 2
      },
      {
        "startBeat": 17.0,
        "durationBeats": 0.375,
        "text": "不",
        "lineIndex": 2
      },
      {
        "startBeat": 17.5,
        "durationBeats": 0.375,
        "text": "回",
        "lineIndex": 2
      },
      {
        "startBeat": 18.0,
        "durationBeats": 0.875,
        "text": "来",
        "lineIndex": 2
      },
      {
        "startBeat": 19.0,
        "durationBeats": 0.375,
        "text": "别",
        "lineIndex": 3
      },
      {
        "startBeat": 19.5,
        "durationBeats": 0.375,
        "text": "的",
        "lineIndex": 3
      },
      {
        "startBeat": 20.0,
        "durationBeats": 0.875,
        "text": "那",
        "lineIndex": 3
      },
      {
        "startBeat": 21.0,
        "durationBeats": 0.625,
        "text": "呀",
        "lineIndex": 3
      },
      {
        "startBeat": 21.75,
        "durationBeats": 0.15,
        "text": "哟",
        "lineIndex": 3
      },
      {
        "startBeat": 22.0,
        "durationBeats": 1.875,
        "text": "别",
        "lineIndex": 3
      },
      {
        "startBeat": 24.0,
        "durationBeats": 0.375,
        "text": "的",
        "lineIndex": 3
      },
      {
        "startBeat": 24.5,
        "durationBeats": 0.375,
        "text": "那",
        "lineIndex": 3
      },
      {
        "startBeat": 25.0,
        "durationBeats": 0.375,
        "text": "呀",
        "lineIndex": 3
      },
      {
        "startBeat": 25.5,
        "durationBeats": 0.375,
        "text": "哟",
        "lineIndex": 3
      }
    ]
  },
  "beg-half-moon": {
    "lines": [
      "在那遥远的地方",
      "半个月亮爬上来",
      "依啦啦爬上来",
      "照着我的姑娘梳妆台"
    ],
    "syllables": [
      {
        "startBeat": 1.0,
        "durationBeats": 0.438,
        "text": "在",
        "lineIndex": 0
      },
      {
        "startBeat": 1.5,
        "durationBeats": 0.438,
        "text": "那",
        "lineIndex": 0
      },
      {
        "startBeat": 2.0,
        "durationBeats": 0.938,
        "text": "遥",
        "lineIndex": 0
      },
      {
        "startBeat": 3.0,
        "durationBeats": 0.938,
        "text": "远",
        "lineIndex": 0
      },
      {
        "startBeat": 4.0,
        "durationBeats": 0.938,
        "text": "的",
        "lineIndex": 0
      },
      {
        "startBeat": 5.0,
        "durationBeats": 0.438,
        "text": "地",
        "lineIndex": 0
      },
      {
        "startBeat": 5.5,
        "durationBeats": 0.438,
        "text": "方",
        "lineIndex": 0
      },
      {
        "startBeat": 6.0,
        "durationBeats": 0.438,
        "text": "半",
        "lineIndex": 1
      },
      {
        "startBeat": 6.5,
        "durationBeats": 0.438,
        "text": "个",
        "lineIndex": 1
      },
      {
        "startBeat": 7.0,
        "durationBeats": 0.5,
        "text": "月",
        "lineIndex": 1
      },
      {
        "startBeat": 7.5,
        "durationBeats": 0.438,
        "text": "亮",
        "lineIndex": 1
      },
      {
        "startBeat": 8.0,
        "durationBeats": 0.438,
        "text": "爬",
        "lineIndex": 1
      },
      {
        "startBeat": 8.5,
        "durationBeats": 0.438,
        "text": "上",
        "lineIndex": 1
      },
      {
        "startBeat": 9.0,
        "durationBeats": 0.438,
        "text": "来",
        "lineIndex": 1
      },
      {
        "startBeat": 9.5,
        "durationBeats": 0.438,
        "text": "依",
        "lineIndex": 2
      },
      {
        "startBeat": 10.0,
        "durationBeats": 0.438,
        "text": "啦",
        "lineIndex": 2
      },
      {
        "startBeat": 10.5,
        "durationBeats": 0.438,
        "text": "啦",
        "lineIndex": 2
      },
      {
        "startBeat": 11.0,
        "durationBeats": 0.938,
        "text": "爬",
        "lineIndex": 2
      },
      {
        "startBeat": 12.0,
        "durationBeats": 1.438,
        "text": "上",
        "lineIndex": 2
      },
      {
        "startBeat": 13.5,
        "durationBeats": 0.438,
        "text": "来",
        "lineIndex": 2
      },
      {
        "startBeat": 14.0,
        "durationBeats": 1.0,
        "text": "照",
        "lineIndex": 3
      },
      {
        "startBeat": 15.0,
        "durationBeats": 0.938,
        "text": "着",
        "lineIndex": 3
      },
      {
        "startBeat": 16.0,
        "durationBeats": 0.438,
        "text": "我",
        "lineIndex": 3
      },
      {
        "startBeat": 16.5,
        "durationBeats": 0.438,
        "text": "的",
        "lineIndex": 3
      },
      {
        "startBeat": 17.0,
        "durationBeats": 0.438,
        "text": "姑",
        "lineIndex": 3
      },
      {
        "startBeat": 17.5,
        "durationBeats": 0.438,
        "text": "娘",
        "lineIndex": 3
      },
      {
        "startBeat": 18.0,
        "durationBeats": 0.938,
        "text": "梳",
        "lineIndex": 3
      },
      {
        "startBeat": 19.0,
        "durationBeats": 0.938,
        "text": "妆",
        "lineIndex": 3
      },
      {
        "startBeat": 20.0,
        "durationBeats": 0.938,
        "text": "台",
        "lineIndex": 3
      }
    ]
  },
  "beg-donkey": {
    "lines": [
      "我有一只小毛驴",
      "我从来也不骑",
      "有一天我心血来潮",
      "骑着去赶集",
      "我手里拿着小皮鞭",
      "我心里正得意"
    ],
    "syllables": [
      {
        "startBeat": 0.0,
        "durationBeats": 3.325,
        "text": "我",
        "lineIndex": 0
      },
      {
        "startBeat": 4.0,
        "durationBeats": 3.062,
        "text": "有",
        "lineIndex": 0
      },
      {
        "startBeat": 8.0,
        "durationBeats": 3.125,
        "text": "一",
        "lineIndex": 0
      },
      {
        "startBeat": 12.0,
        "durationBeats": 3.223,
        "text": "只",
        "lineIndex": 0
      },
      {
        "startBeat": 17.0,
        "durationBeats": 1.452,
        "text": "小",
        "lineIndex": 0
      },
      {
        "startBeat": 19.0,
        "durationBeats": 1.254,
        "text": "毛",
        "lineIndex": 0
      },
      {
        "startBeat": 21.0,
        "durationBeats": 1.469,
        "text": "驴",
        "lineIndex": 0
      },
      {
        "startBeat": 23.5,
        "durationBeats": 0.61,
        "text": "我",
        "lineIndex": 1
      },
      {
        "startBeat": 25.0,
        "durationBeats": 1.544,
        "text": "从",
        "lineIndex": 1
      },
      {
        "startBeat": 27.0,
        "durationBeats": 1.185,
        "text": "来",
        "lineIndex": 1
      },
      {
        "startBeat": 29.0,
        "durationBeats": 0.644,
        "text": "也",
        "lineIndex": 1
      },
      {
        "startBeat": 30.0,
        "durationBeats": 1.073,
        "text": "不",
        "lineIndex": 1
      },
      {
        "startBeat": 32.0,
        "durationBeats": 0.49,
        "text": "骑",
        "lineIndex": 1
      },
      {
        "startBeat": 32.5,
        "durationBeats": 0.49,
        "text": "有",
        "lineIndex": 2
      },
      {
        "startBeat": 33.0,
        "durationBeats": 0.5,
        "text": "一",
        "lineIndex": 2
      },
      {
        "startBeat": 33.5,
        "durationBeats": 0.5,
        "text": "天",
        "lineIndex": 2
      },
      {
        "startBeat": 34.0,
        "durationBeats": 0.49,
        "text": "我",
        "lineIndex": 2
      },
      {
        "startBeat": 34.5,
        "durationBeats": 0.49,
        "text": "心",
        "lineIndex": 2
      },
      {
        "startBeat": 35.0,
        "durationBeats": 0.49,
        "text": "血",
        "lineIndex": 2
      },
      {
        "startBeat": 35.5,
        "durationBeats": 0.5,
        "text": "来",
        "lineIndex": 2
      },
      {
        "startBeat": 36.0,
        "durationBeats": 0.49,
        "text": "潮",
        "lineIndex": 2
      },
      {
        "startBeat": 36.5,
        "durationBeats": 0.49,
        "text": "骑",
        "lineIndex": 3
      },
      {
        "startBeat": 37.0,
        "durationBeats": 0.5,
        "text": "着",
        "lineIndex": 3
      },
      {
        "startBeat": 37.5,
        "durationBeats": 0.5,
        "text": "去",
        "lineIndex": 3
      },
      {
        "startBeat": 38.0,
        "durationBeats": 1.0,
        "text": "赶",
        "lineIndex": 3
      },
      {
        "startBeat": 39.0,
        "durationBeats": 0.5,
        "text": "集",
        "lineIndex": 3
      },
      {
        "startBeat": 39.5,
        "durationBeats": 0.479,
        "text": "我",
        "lineIndex": 4
      },
      {
        "startBeat": 40.0,
        "durationBeats": 0.49,
        "text": "手",
        "lineIndex": 4
      },
      {
        "startBeat": 40.5,
        "durationBeats": 0.49,
        "text": "里",
        "lineIndex": 4
      },
      {
        "startBeat": 41.0,
        "durationBeats": 0.5,
        "text": "拿",
        "lineIndex": 4
      },
      {
        "startBeat": 41.5,
        "durationBeats": 0.5,
        "text": "着",
        "lineIndex": 4
      },
      {
        "startBeat": 42.0,
        "durationBeats": 0.49,
        "text": "小",
        "lineIndex": 4
      },
      {
        "startBeat": 42.5,
        "durationBeats": 0.49,
        "text": "皮",
        "lineIndex": 4
      },
      {
        "startBeat": 43.0,
        "durationBeats": 0.49,
        "text": "鞭",
        "lineIndex": 4
      },
      {
        "startBeat": 43.5,
        "durationBeats": 0.5,
        "text": "我",
        "lineIndex": 5
      },
      {
        "startBeat": 44.0,
        "durationBeats": 0.49,
        "text": "心",
        "lineIndex": 5
      },
      {
        "startBeat": 44.5,
        "durationBeats": 0.49,
        "text": "里",
        "lineIndex": 5
      },
      {
        "startBeat": 45.0,
        "durationBeats": 0.49,
        "text": "正",
        "lineIndex": 5
      },
      {
        "startBeat": 45.5,
        "durationBeats": 0.5,
        "text": "得",
        "lineIndex": 5
      },
      {
        "startBeat": 46.0,
        "durationBeats": 1.5,
        "text": "意",
        "lineIndex": 5
      }
    ]
  },
  "beg-rabbit": {
    "lines": [
      "小兔子乖乖",
      "把门儿开开",
      "快点儿开开",
      "我要进来",
      "不开不开我不开",
      "妈妈没回来"
    ],
    "syllables": [
      {
        "startBeat": 0.0,
        "durationBeats": 5.269,
        "text": "小",
        "lineIndex": 0
      },
      {
        "startBeat": 6.0,
        "durationBeats": 3.727,
        "text": "兔",
        "lineIndex": 0
      },
      {
        "startBeat": 10.5,
        "durationBeats": 0.15,
        "text": "子",
        "lineIndex": 0
      },
      {
        "startBeat": 10.75,
        "durationBeats": 0.185,
        "text": "乖",
        "lineIndex": 0
      },
      {
        "startBeat": 11.5,
        "durationBeats": 0.348,
        "text": "乖",
        "lineIndex": 0
      },
      {
        "startBeat": 12.5,
        "durationBeats": 0.15,
        "text": "把",
        "lineIndex": 1
      },
      {
        "startBeat": 12.75,
        "durationBeats": 0.265,
        "text": "门",
        "lineIndex": 1
      },
      {
        "startBeat": 13.5,
        "durationBeats": 0.269,
        "text": "儿",
        "lineIndex": 1
      },
      {
        "startBeat": 14.5,
        "durationBeats": 0.331,
        "text": "开",
        "lineIndex": 1
      },
      {
        "startBeat": 15.5,
        "durationBeats": 0.573,
        "text": "开",
        "lineIndex": 1
      },
      {
        "startBeat": 16.5,
        "durationBeats": 0.533,
        "text": "快",
        "lineIndex": 2
      },
      {
        "startBeat": 17.5,
        "durationBeats": 0.212,
        "text": "点",
        "lineIndex": 2
      },
      {
        "startBeat": 18.0,
        "durationBeats": 0.5,
        "text": "儿",
        "lineIndex": 2
      },
      {
        "startBeat": 18.5,
        "durationBeats": 0.25,
        "text": "开",
        "lineIndex": 2
      },
      {
        "startBeat": 18.75,
        "durationBeats": 0.25,
        "text": "开",
        "lineIndex": 2
      },
      {
        "startBeat": 19.0,
        "durationBeats": 0.49,
        "text": "我",
        "lineIndex": 3
      },
      {
        "startBeat": 19.5,
        "durationBeats": 0.5,
        "text": "要",
        "lineIndex": 3
      },
      {
        "startBeat": 20.0,
        "durationBeats": 0.25,
        "text": "进",
        "lineIndex": 3
      },
      {
        "startBeat": 20.25,
        "durationBeats": 0.24,
        "text": "来",
        "lineIndex": 3
      },
      {
        "startBeat": 20.5,
        "durationBeats": 0.25,
        "text": "不",
        "lineIndex": 4
      },
      {
        "startBeat": 20.75,
        "durationBeats": 0.25,
        "text": "开",
        "lineIndex": 4
      },
      {
        "startBeat": 21.0,
        "durationBeats": 0.49,
        "text": "不",
        "lineIndex": 4
      },
      {
        "startBeat": 21.5,
        "durationBeats": 0.5,
        "text": "开",
        "lineIndex": 4
      },
      {
        "startBeat": 22.0,
        "durationBeats": 0.49,
        "text": "我",
        "lineIndex": 4
      },
      {
        "startBeat": 22.5,
        "durationBeats": 0.25,
        "text": "不",
        "lineIndex": 4
      },
      {
        "startBeat": 22.75,
        "durationBeats": 0.25,
        "text": "开",
        "lineIndex": 4
      },
      {
        "startBeat": 23.0,
        "durationBeats": 0.49,
        "text": "妈",
        "lineIndex": 5
      },
      {
        "startBeat": 23.5,
        "durationBeats": 0.5,
        "text": "妈",
        "lineIndex": 5
      },
      {
        "startBeat": 24.0,
        "durationBeats": 0.5,
        "text": "没",
        "lineIndex": 5
      },
      {
        "startBeat": 24.5,
        "durationBeats": 0.25,
        "text": "回",
        "lineIndex": 5
      },
      {
        "startBeat": 24.75,
        "durationBeats": 0.25,
        "text": "来",
        "lineIndex": 5
      }
    ]
  },
  "beg-swallow": {
    "lines": [
      "小燕子穿花衣",
      "年年春天来这里",
      "我问燕子你为啥来",
      "燕子说这里的春天最美丽"
    ],
    "syllables": [
      {
        "startBeat": 1.0,
        "durationBeats": 0.794,
        "text": "小",
        "lineIndex": 0
      },
      {
        "startBeat": 2.0,
        "durationBeats": 0.554,
        "text": "燕",
        "lineIndex": 0
      },
      {
        "startBeat": 3.0,
        "durationBeats": 0.5,
        "text": "子",
        "lineIndex": 0
      },
      {
        "startBeat": 3.5,
        "durationBeats": 0.487,
        "text": "穿",
        "lineIndex": 0
      },
      {
        "startBeat": 5.0,
        "durationBeats": 0.7,
        "text": "花",
        "lineIndex": 0
      },
      {
        "startBeat": 6.0,
        "durationBeats": 0.631,
        "text": "衣",
        "lineIndex": 0
      },
      {
        "startBeat": 7.0,
        "durationBeats": 0.923,
        "text": "年",
        "lineIndex": 1
      },
      {
        "startBeat": 8.0,
        "durationBeats": 0.5,
        "text": "年",
        "lineIndex": 1
      },
      {
        "startBeat": 8.5,
        "durationBeats": 0.5,
        "text": "春",
        "lineIndex": 1
      },
      {
        "startBeat": 9.0,
        "durationBeats": 0.5,
        "text": "天",
        "lineIndex": 1
      },
      {
        "startBeat": 9.5,
        "durationBeats": 0.5,
        "text": "来",
        "lineIndex": 1
      },
      {
        "startBeat": 10.0,
        "durationBeats": 1.0,
        "text": "这",
        "lineIndex": 1
      },
      {
        "startBeat": 11.0,
        "durationBeats": 0.5,
        "text": "里",
        "lineIndex": 1
      },
      {
        "startBeat": 11.5,
        "durationBeats": 0.5,
        "text": "我",
        "lineIndex": 2
      },
      {
        "startBeat": 12.0,
        "durationBeats": 0.5,
        "text": "问",
        "lineIndex": 2
      },
      {
        "startBeat": 12.5,
        "durationBeats": 0.5,
        "text": "燕",
        "lineIndex": 2
      },
      {
        "startBeat": 13.0,
        "durationBeats": 0.5,
        "text": "子",
        "lineIndex": 2
      },
      {
        "startBeat": 13.5,
        "durationBeats": 0.5,
        "text": "你",
        "lineIndex": 2
      },
      {
        "startBeat": 14.0,
        "durationBeats": 1.0,
        "text": "为",
        "lineIndex": 2
      },
      {
        "startBeat": 15.0,
        "durationBeats": 0.742,
        "text": "啥",
        "lineIndex": 2
      },
      {
        "startBeat": 16.0,
        "durationBeats": 1.0,
        "text": "来",
        "lineIndex": 2
      },
      {
        "startBeat": 17.0,
        "durationBeats": 0.5,
        "text": "燕",
        "lineIndex": 3
      },
      {
        "startBeat": 17.5,
        "durationBeats": 0.381,
        "text": "子",
        "lineIndex": 3
      },
      {
        "startBeat": 18.0,
        "durationBeats": 0.802,
        "text": "说",
        "lineIndex": 3
      },
      {
        "startBeat": 19.0,
        "durationBeats": 0.5,
        "text": "这",
        "lineIndex": 3
      },
      {
        "startBeat": 19.5,
        "durationBeats": 0.5,
        "text": "里",
        "lineIndex": 3
      },
      {
        "startBeat": 20.0,
        "durationBeats": 0.448,
        "text": "的",
        "lineIndex": 3
      },
      {
        "startBeat": 20.5,
        "durationBeats": 0.433,
        "text": "春",
        "lineIndex": 3
      },
      {
        "startBeat": 21.0,
        "durationBeats": 0.5,
        "text": "天",
        "lineIndex": 3
      },
      {
        "startBeat": 21.5,
        "durationBeats": 0.475,
        "text": "最",
        "lineIndex": 3
      },
      {
        "startBeat": 22.0,
        "durationBeats": 1.0,
        "text": "美",
        "lineIndex": 3
      },
      {
        "startBeat": 23.0,
        "durationBeats": 0.925,
        "text": "丽",
        "lineIndex": 3
      }
    ]
  },
  "greensleeves": {
    "lines": [
      "Alas my love you do me wrong",
      "To cast me off discourteously",
      "For I have loved you well and long",
      "Delighting in your company",
      "Greensleeves was all my joy",
      "Greensleeves was my delight"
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
      },
      {
        "startBeat": 38.5,
        "durationBeats": 0.5,
        "text": "Green",
        "lineIndex": 4
      },
      {
        "startBeat": 39.0,
        "durationBeats": 1.0,
        "text": "sleeves",
        "lineIndex": 4
      },
      {
        "startBeat": 40.0,
        "durationBeats": 1.49,
        "text": "was",
        "lineIndex": 4
      },
      {
        "startBeat": 41.5,
        "durationBeats": 0.5,
        "text": "all",
        "lineIndex": 4
      },
      {
        "startBeat": 42.0,
        "durationBeats": 1.0,
        "text": "my",
        "lineIndex": 4
      },
      {
        "startBeat": 43.0,
        "durationBeats": 5.99,
        "text": "joy",
        "lineIndex": 4
      },
      {
        "startBeat": 49.0,
        "durationBeats": 2.975,
        "text": "Green",
        "lineIndex": 5
      },
      {
        "startBeat": 52.0,
        "durationBeats": 1.49,
        "text": "sleeves",
        "lineIndex": 5
      },
      {
        "startBeat": 53.5,
        "durationBeats": 0.5,
        "text": "was",
        "lineIndex": 5
      },
      {
        "startBeat": 54.0,
        "durationBeats": 1.0,
        "text": "my",
        "lineIndex": 5
      },
      {
        "startBeat": 55.0,
        "durationBeats": 1.99,
        "text": "de",
        "lineIndex": 5
      },
      {
        "startBeat": 57.0,
        "durationBeats": 1.0,
        "text": "light",
        "lineIndex": 5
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
        "durationBeats": 0.5,
        "text": "by",
        "lineIndex": 0
      },
      {
        "startBeat": 1.5,
        "durationBeats": 0.438,
        "text": "and",
        "lineIndex": 0
      },
      {
        "startBeat": 2.5,
        "durationBeats": 0.438,
        "text": "good",
        "lineIndex": 0
      },
      {
        "startBeat": 3.0,
        "durationBeats": 0.5,
        "text": "night",
        "lineIndex": 0
      },
      {
        "startBeat": 3.5,
        "durationBeats": 0.438,
        "text": "With",
        "lineIndex": 1
      },
      {
        "startBeat": 4.0,
        "durationBeats": 0.5,
        "text": "ro",
        "lineIndex": 1
      },
      {
        "startBeat": 4.5,
        "durationBeats": 0.438,
        "text": "ses",
        "lineIndex": 1
      },
      {
        "startBeat": 5.5,
        "durationBeats": 0.438,
        "text": "be",
        "lineIndex": 1
      },
      {
        "startBeat": 6.0,
        "durationBeats": 0.438,
        "text": "dight",
        "lineIndex": 1
      },
      {
        "startBeat": 6.5,
        "durationBeats": 0.438,
        "text": "With",
        "lineIndex": 2
      },
      {
        "startBeat": 7.0,
        "durationBeats": 0.938,
        "text": "lil",
        "lineIndex": 2
      },
      {
        "startBeat": 8.0,
        "durationBeats": 1.438,
        "text": "ies",
        "lineIndex": 2
      },
      {
        "startBeat": 9.5,
        "durationBeats": 0.438,
        "text": "oer",
        "lineIndex": 2
      },
      {
        "startBeat": 10.0,
        "durationBeats": 0.938,
        "text": "spread",
        "lineIndex": 2
      },
      {
        "startBeat": 11.0,
        "durationBeats": 0.5,
        "text": "Is",
        "lineIndex": 3
      },
      {
        "startBeat": 11.5,
        "durationBeats": 0.438,
        "text": "ba",
        "lineIndex": 3
      },
      {
        "startBeat": 12.0,
        "durationBeats": 0.438,
        "text": "bys",
        "lineIndex": 3
      },
      {
        "startBeat": 12.5,
        "durationBeats": 0.438,
        "text": "wee",
        "lineIndex": 3
      },
      {
        "startBeat": 13.0,
        "durationBeats": 0.5,
        "text": "bed",
        "lineIndex": 3
      }
    ]
  },
  "beg-schubert-lullaby": {
    "lines": [
      "Schlafe schlafe holder süßer Knabe",
      "Leise wiegt dich deiner Mutter Hand",
      "Sanfte Ruhe und ein lindes Lächeln",
      "Schweben über deinem Schlummerland"
    ],
    "syllables": [
      {
        "startBeat": 0.0,
        "durationBeats": 0.438,
        "text": "Schla",
        "lineIndex": 0
      },
      {
        "startBeat": 0.5,
        "durationBeats": 0.438,
        "text": "fe",
        "lineIndex": 0
      },
      {
        "startBeat": 1.0,
        "durationBeats": 1.438,
        "text": "schla",
        "lineIndex": 0
      },
      {
        "startBeat": 2.5,
        "durationBeats": 0.438,
        "text": "fe",
        "lineIndex": 0
      },
      {
        "startBeat": 3.0,
        "durationBeats": 0.938,
        "text": "hol",
        "lineIndex": 0
      },
      {
        "startBeat": 4.0,
        "durationBeats": 1.938,
        "text": "der",
        "lineIndex": 0
      },
      {
        "startBeat": 6.0,
        "durationBeats": 0.438,
        "text": "sü",
        "lineIndex": 0
      },
      {
        "startBeat": 6.5,
        "durationBeats": 0.438,
        "text": "ßer",
        "lineIndex": 0
      },
      {
        "startBeat": 7.0,
        "durationBeats": 0.938,
        "text": "Kna",
        "lineIndex": 0
      },
      {
        "startBeat": 8.0,
        "durationBeats": 1.438,
        "text": "be",
        "lineIndex": 0
      },
      {
        "startBeat": 9.5,
        "durationBeats": 0.438,
        "text": "Lei",
        "lineIndex": 1
      },
      {
        "startBeat": 10.0,
        "durationBeats": 0.938,
        "text": "se",
        "lineIndex": 1
      },
      {
        "startBeat": 11.0,
        "durationBeats": 0.938,
        "text": "wiegt",
        "lineIndex": 1
      },
      {
        "startBeat": 12.0,
        "durationBeats": 0.438,
        "text": "dich",
        "lineIndex": 1
      },
      {
        "startBeat": 12.5,
        "durationBeats": 0.438,
        "text": "dei",
        "lineIndex": 1
      },
      {
        "startBeat": 13.0,
        "durationBeats": 0.938,
        "text": "ner",
        "lineIndex": 1
      },
      {
        "startBeat": 14.0,
        "durationBeats": 0.938,
        "text": "Mut",
        "lineIndex": 1
      },
      {
        "startBeat": 15.0,
        "durationBeats": 0.438,
        "text": "ter",
        "lineIndex": 1
      },
      {
        "startBeat": 15.5,
        "durationBeats": 0.438,
        "text": "Hand",
        "lineIndex": 1
      },
      {
        "startBeat": 16.0,
        "durationBeats": 1.938,
        "text": "Sanf",
        "lineIndex": 2
      },
      {
        "startBeat": 18.0,
        "durationBeats": 0.438,
        "text": "te",
        "lineIndex": 2
      },
      {
        "startBeat": 18.5,
        "durationBeats": 0.438,
        "text": "Ru",
        "lineIndex": 2
      },
      {
        "startBeat": 19.0,
        "durationBeats": 0.438,
        "text": "he",
        "lineIndex": 2
      },
      {
        "startBeat": 19.5,
        "durationBeats": 0.438,
        "text": "und",
        "lineIndex": 2
      },
      {
        "startBeat": 20.0,
        "durationBeats": 0.938,
        "text": "ein",
        "lineIndex": 2
      },
      {
        "startBeat": 21.0,
        "durationBeats": 0.938,
        "text": "lin",
        "lineIndex": 2
      },
      {
        "startBeat": 22.0,
        "durationBeats": 1.938,
        "text": "des",
        "lineIndex": 2
      },
      {
        "startBeat": 24.0,
        "durationBeats": 0.438,
        "text": "Lä",
        "lineIndex": 2
      },
      {
        "startBeat": 24.5,
        "durationBeats": 0.438,
        "text": "cheln",
        "lineIndex": 2
      },
      {
        "startBeat": 25.0,
        "durationBeats": 1.938,
        "text": "Schwe",
        "lineIndex": 3
      },
      {
        "startBeat": 27.0,
        "durationBeats": 0.438,
        "text": "ben",
        "lineIndex": 3
      },
      {
        "startBeat": 27.5,
        "durationBeats": 0.438,
        "text": "ü",
        "lineIndex": 3
      },
      {
        "startBeat": 28.0,
        "durationBeats": 1.938,
        "text": "ber",
        "lineIndex": 3
      },
      {
        "startBeat": 30.0,
        "durationBeats": 0.438,
        "text": "dei",
        "lineIndex": 3
      },
      {
        "startBeat": 30.5,
        "durationBeats": 0.438,
        "text": "nem",
        "lineIndex": 3
      },
      {
        "startBeat": 31.0,
        "durationBeats": 0.938,
        "text": "Schlum",
        "lineIndex": 3
      },
      {
        "startBeat": 32.0,
        "durationBeats": 0.938,
        "text": "mer",
        "lineIndex": 3
      },
      {
        "startBeat": 33.0,
        "durationBeats": 0.938,
        "text": "land",
        "lineIndex": 3
      }
    ]
  }
};

export function getSongLyrics(songId: string): SongLyricsData | null {
  return SONG_LYRICS[songId] ?? null;
}
