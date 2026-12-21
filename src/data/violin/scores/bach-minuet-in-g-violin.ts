import type { ViolinSongDefinition } from '../../../types/violin';
import { buildViolinNotes, type CompactViolinNote, type DynamicEvent } from '../scoreBuilder';

// Complete 32-measure Petzold / Bach Minuet in G Major, BWV Anh. 114 (A section mm.1-16 + B section mm.17-32)
const MINUET_A: readonly [midi: number, dur: number, vel: number, acc?: 'sharp' | 'flat' | 'natural'][] = [
  // m.1-2
  [74, 1, 0.78], [67, 0.5, 0.73], [69, 0.5, 0.74], [71, 0.5, 0.75], [72, 0.5, 0.76],
  [74, 1, 0.78], [67, 1, 0.72], [67, 1, 0.70],
  // m.3-4
  [76, 1, 0.80], [72, 0.5, 0.75], [74, 0.5, 0.76], [76, 0.5, 0.77], [78, 0.5, 0.78],
  [79, 1, 0.82], [67, 1, 0.74], [67, 1, 0.72],
  // m.5-6
  [72, 1, 0.76], [74, 0.5, 0.75], [72, 0.5, 0.74], [71, 0.5, 0.73], [69, 0.5, 0.72],
  [71, 1, 0.76], [72, 0.5, 0.75], [71, 0.5, 0.74], [69, 0.5, 0.72], [67, 0.5, 0.71],
  // m.7-8
  [66, 1, 0.74], [67, 0.5, 0.72], [69, 0.5, 0.74], [71, 0.5, 0.75], [67, 0.5, 0.72],
  [71, 1, 0.77], [69, 2, 0.74],
  // m.9-10
  [74, 1, 0.78], [67, 0.5, 0.73], [69, 0.5, 0.74], [71, 0.5, 0.75], [72, 0.5, 0.76],
  [74, 1, 0.78], [67, 1, 0.72], [67, 1, 0.70],
  // m.11-12
  [76, 1, 0.80], [72, 0.5, 0.75], [74, 0.5, 0.76], [76, 0.5, 0.77], [78, 0.5, 0.78],
  [79, 1, 0.82], [67, 1, 0.74], [67, 1, 0.72],
  // m.13-14
  [72, 1, 0.76], [74, 0.5, 0.75], [72, 0.5, 0.74], [71, 0.5, 0.73], [69, 0.5, 0.72],
  [71, 1, 0.76], [72, 0.5, 0.75], [71, 0.5, 0.74], [69, 0.5, 0.72], [67, 0.5, 0.71],
  // m.15-16
  [69, 1, 0.75], [71, 0.5, 0.74], [69, 0.5, 0.73], [67, 0.5, 0.72], [66, 0.5, 0.71],
  [67, 3, 0.78],
];

const MINUET_B: readonly [midi: number, dur: number, vel: number, acc?: 'sharp' | 'flat' | 'natural'][] = [
  // m.17-18 (f, bright high B5 entrance)
  [83, 1, 0.86], [79, 0.5, 0.81], [81, 0.5, 0.82], [83, 0.5, 0.84], [79, 0.5, 0.80],
  [81, 1, 0.85], [74, 0.5, 0.79], [76, 0.5, 0.80], [78, 0.5, 0.81], [74, 0.5, 0.78],
  // m.19-20 (modulating to D major with C#5)
  [79, 1, 0.84], [76, 0.5, 0.79], [78, 0.5, 0.80], [79, 0.5, 0.81], [74, 0.5, 0.78],
  [73, 1, 0.82, 'sharp'], [71, 0.5, 0.77], [73, 0.5, 0.79, 'sharp'], [69, 1, 0.78],
  // m.21-24
  [69, 0.5, 0.78], [71, 0.5, 0.79], [73, 0.5, 0.80, 'sharp'], [74, 0.5, 0.81], [76, 0.5, 0.82], [78, 0.5, 0.83],
  [79, 1, 0.86], [78, 1, 0.83], [76, 1, 0.81],
  [78, 1, 0.85], [69, 1, 0.77], [73, 1, 0.80, 'sharp'],
  [74, 3, 0.85],
  // m.25-28 (p, graceful echo episode returning to G major with C natural)
  [74, 1, 0.64], [67, 0.5, 0.60], [66, 0.5, 0.60], [67, 1, 0.63],
  [76, 1, 0.66], [67, 0.5, 0.60], [66, 0.5, 0.60], [67, 1, 0.63],
  [74, 1, 0.66], [72, 1, 0.64, 'natural'], [71, 1, 0.63],
  [69, 0.5, 0.63], [67, 0.5, 0.61], [66, 0.5, 0.61], [67, 0.5, 0.62], [69, 1, 0.64],
  // m.29-32 (crescendo back to mf/f final cadence)
  [62, 0.5, 0.68], [64, 0.5, 0.70], [66, 0.5, 0.72], [67, 0.5, 0.74], [69, 0.5, 0.76], [71, 0.5, 0.78],
  [72, 1, 0.82], [71, 1, 0.80], [69, 1, 0.78],
  [71, 0.5, 0.81], [74, 0.5, 0.83], [67, 1, 0.78], [66, 1, 0.77],
  [67, 3, 0.84],
];

function buildMinuetRows(): CompactViolinNote[] {
  const rows: CompactViolinNote[] = [];
  let cursor = 0;
  // Full A (mm.1-16) + B (mm.17-32) + graceful Da Capo A reprise (mm.33-48) = 48 measures (144 beats)
  for (const [m, d, v, acc] of MINUET_A) {
    rows.push([m, cursor, d, v, undefined, acc]);
    cursor += d;
  }
  for (const [m, d, v, acc] of MINUET_B) {
    rows.push([m, cursor, d, v, undefined, acc]);
    cursor += d;
  }
  for (const [m, d, v, acc] of MINUET_A) {
    rows.push([m, cursor, d, Math.min(0.9, v + 0.03), undefined, acc]);
    cursor += d;
  }
  return rows;
}

const dynamics: DynamicEvent[] = [
  { beat: 0, marking: 'mf' },
  { beat: 48, marking: 'f' },
  { beat: 72, marking: 'p' },
  { beat: 84, marking: 'mf' },
  { beat: 96, marking: 'mf' },
];

export const bachMinuetInGViolinSong: ViolinSongDefinition = {
  id: 'bach-minuet-in-g-violin',
  slug: 'bach-minuet-in-g-violin',
  instrument: 'violin',
  violinCategory: 'beginner',
  titleZh: 'G 大调小步舞曲',
  titleEn: 'Minuet in G Major, BWV Anh. 114',
  composer: '佩措尔德 / 巴赫笔记本 C. Petzold / J. S. Bach',
  difficulty: 3,
  difficultyLabel: '3 级',
  bpm: 112,
  tempoMarking: 'Moderato',
  timeSignature: { numerator: 3, denominator: 4 },
  keySignature: {
    tonic: 'G',
    mode: 'major',
    sharps: 1,
    labelZh: 'G 大调 (1♯)',
    labelEn: 'G Major (1♯)',
  },
  pickupBeats: 0,
  totalBeats: 144,
  description:
    '出自《安娜·玛格达莲娜笔记本》的宫廷三拍子舞曲，完整呈现 A 段、D 大调属调 B 段与再现段，训练连跳弓与灵巧跨弦。',
  detailedIntro:
    '《G 大调小步舞曲》（BWV Anh. 114）收录于 1725 年巴赫赠予妻子安娜·玛格达莲娜的音乐笔记本，后经考证出自德累斯顿宫廷管风琴师佩措尔德之手，也是铃木小提琴教材第一册毕业进阶的标志曲目。乐曲以三拍子宫廷小步舞步展开：第一拍饱满落弓，第二、三拍同方向轻盈提弓或连弓级进；中段 B 部攀上 E 弦高音 B5 并借 C♯5 自然转入属调 D 大调，再经柔美的弱奏回声句重返 G 大调主段再现。',
  detailedIntroEn:
    'Preserved in J. S. Bach’s 1725 Notebook for Anna Magdalena Bach and attributed to Dresden court organist Christian Petzold, BWV Anh. 114 is a cornerstone of early violin repertoire. Its graceful 3/4 courtly lilt contrasts buoyant quarter-note steps on beats 2 and 3 against poised downbeat leans; the B section climbs to high B5 on the E string and modulates to D major via C♯5 before a quiet echo phrase leads back into the G-major da capo.',
  techniqueFocus: [
    '3/4 拍小步舞曲律动（第一拍重音与二三拍轻提）',
    '第 2、4 小节同弓向轻断奏（Portato / 连顿弓）',
    'B 段 C♯5 升号指位调整与 C♮5 还原指位切换',
  ],
  practiceTips: [
    '第 2、4 小节后两拍的两个 G4 四分音符不宜拉得笨重呆板，保持手腕松弛让音头轻盈有弹性。',
    '第 20–23 小节进入 D 大调属调区，A 弦二指需从低二指 C♮5 向琴码方向推高半音按准 C♯5；第 27 小节回到 G 大调时立刻退回低二指 C♮5。',
    '第 25–26 小节弱奏回声句可移向中上半弓，减少弓毛压力以营造巴洛克室内乐的明暗对比。',
  ],
  practiceTipsEn: [
    'Keep the repeated G4 quarter notes on beats 2 and 3 of measures 2 and 4 buoyant and gently separated rather than heavy.',
    'In measures 20–23, shift finger 2 up a half-step on the A string to a high-2 C♯5 for the D-major modulation, then pull it back to low-2 C♮5 in measure 27.',
    'Float in the upper half of the bow during the piano echo bars (mm. 25–28) for clean Baroque terraced contrast.',
  ],
  names: {
    officialZh: 'G 大调小步舞曲',
    officialEn: 'Minuet in G Major, BWV Anh. 114',
    original: 'Menuet in G-Dur, BWV Anh. 114',
    originalLang: 'German',
    catalogOpus: 'BWV Anh. 114',
  },
  year: '1725',
  eraOrStyle: '巴洛克宫廷舞曲 · Baroque Court Dance',
  accentColor: '#84cc16',
  notes: buildViolinNotes('vln-minuet', buildMinuetRows()),
  pedalEvents: [],
  dynamics,
};
