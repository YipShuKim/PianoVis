import type { ViolinSongDefinition } from '../../../types/violin';
import { buildViolinNotes, type CompactViolinNote, type DynamicEvent } from '../scoreBuilder';

// Theme pitches in A major (Suzuki Book 1 canonical key on A & E strings):
// A4=69, B4=71, C#5=73, D5=74, E5=76, F#5=78, G#5=80, A5=81
const THEME_PAIRS: readonly [midi: number, isCadence: boolean][] = [
  // Phrase A (mm. 1-4)
  [69, false], [76, false], [78, false], [76, true],
  [74, false], [73, false], [71, false], [69, true],
  // Phrase B (mm. 5-8)
  [76, false], [74, false], [73, false], [71, true],
  [76, false], [74, false], [73, false], [71, true],
  // Phrase A' (mm. 9-12)
  [69, false], [76, false], [78, false], [76, true],
  [74, false], [73, false], [71, false], [69, true],
];

function buildTwinkleRows(): CompactViolinNote[] {
  const rows: CompactViolinNote[] = [];
  let cursor = 0;

  // Section I (mm. 1-12, beats 0-48): Pure cantabile theme
  for (let i = 0; i < THEME_PAIRS.length; i++) {
    const [midi, isCadence] = THEME_PAIRS[i];
    const inMiddle = i >= 8 && i < 16;
    const baseVel = inMiddle ? 0.66 : 0.76;
    if (isCadence) {
      rows.push([midi, cursor, 2, baseVel + 0.03]);
    } else {
      rows.push([midi, cursor, 1, baseVel]);
      rows.push([midi, cursor + 1, 1, baseVel - 0.02]);
    }
    cursor += 2;
  }

  // Section II (mm. 13-24, beats 48-96): Classic rhythmic variation (4 sixteenths + 2 eighths)
  for (let i = 0; i < THEME_PAIRS.length; i++) {
    const [midi] = THEME_PAIRS[i];
    const inMiddle = i >= 8 && i < 16;
    const v = inMiddle ? 0.70 : 0.80;
    rows.push([midi, cursor, 0.25, v]);
    rows.push([midi, cursor + 0.25, 0.25, v - 0.04]);
    rows.push([midi, cursor + 0.5, 0.25, v - 0.02]);
    rows.push([midi, cursor + 0.75, 0.25, v - 0.04]);
    rows.push([midi, cursor + 1.0, 0.5, v + 0.02]);
    rows.push([midi, cursor + 1.5, 0.5, v - 0.02]);
    cursor += 2;
  }

  // Section III (mm. 25-36, beats 96-144): Mozart-inspired flowing eighth-note melodic variation
  const varBMelody: readonly [midi: number, dur: number, vel: number][] = [
    // mm. 25-28
    [69, 0.5, 0.76], [71, 0.5, 0.74], [73, 0.5, 0.76], [69, 0.5, 0.74],
    [76, 0.5, 0.80], [78, 0.5, 0.78], [76, 0.5, 0.78], [73, 0.5, 0.74],
    [78, 0.5, 0.82], [80, 0.5, 0.80], [81, 0.5, 0.84], [78, 0.5, 0.78],
    [76, 1.5, 0.80], [73, 0.5, 0.72],
    [74, 0.5, 0.78], [76, 0.5, 0.76], [74, 0.5, 0.76], [71, 0.5, 0.74],
    [73, 0.5, 0.76], [74, 0.5, 0.74], [73, 0.5, 0.74], [69, 0.5, 0.72],
    [71, 0.5, 0.74], [68, 0.5, 0.72], [71, 0.5, 0.75], [76, 0.5, 0.76],
    [69, 2.0, 0.78],
    // mm. 29-32 (middle episode, softer dynamics)
    [76, 0.5, 0.68], [73, 0.5, 0.65], [76, 0.5, 0.68], [81, 0.5, 0.70],
    [74, 0.5, 0.67], [71, 0.5, 0.65], [74, 0.5, 0.67], [78, 0.5, 0.69],
    [73, 0.5, 0.66], [69, 0.5, 0.64], [73, 0.5, 0.66], [76, 0.5, 0.68],
    [71, 1.5, 0.68], [76, 0.5, 0.66],
    [76, 0.5, 0.72], [78, 0.5, 0.72], [76, 0.5, 0.71], [73, 0.5, 0.69],
    [74, 0.5, 0.72], [76, 0.5, 0.72], [74, 0.5, 0.70], [71, 0.5, 0.68],
    [73, 0.5, 0.72], [74, 0.5, 0.72], [73, 0.5, 0.70], [69, 0.5, 0.68],
    [71, 1.5, 0.72], [68, 0.5, 0.70],
    // mm. 33-36 (bright return & cadence)
    [69, 0.5, 0.80], [71, 0.5, 0.78], [73, 0.5, 0.80], [74, 0.5, 0.80],
    [76, 0.5, 0.84], [73, 0.5, 0.80], [76, 0.5, 0.84], [81, 0.5, 0.86],
    [78, 0.5, 0.85], [80, 0.5, 0.84], [81, 0.5, 0.87], [78, 0.5, 0.82],
    [76, 1.5, 0.84], [73, 0.5, 0.78],
    [74, 0.5, 0.82], [71, 0.5, 0.78], [74, 0.5, 0.82], [78, 0.5, 0.83],
    [73, 0.5, 0.80], [69, 0.5, 0.77], [73, 0.5, 0.80], [76, 0.5, 0.81],
    [71, 0.5, 0.78], [74, 0.5, 0.80], [73, 0.5, 0.78], [71, 0.5, 0.76],
    [69, 2.0, 0.84],
  ];

  for (const [midi, dur, vel] of varBMelody) {
    rows.push([midi, cursor, dur, vel, undefined, midi === 68 ? 'sharp' : undefined]);
    cursor += dur;
  }

  return rows;
}

const dynamics: DynamicEvent[] = [
  { beat: 0, marking: 'mf' },
  { beat: 16, marking: 'mp' },
  { beat: 32, marking: 'mf' },
  { beat: 48, marking: 'f' },
  { beat: 64, marking: 'mf' },
  { beat: 80, marking: 'f' },
  { beat: 96, marking: 'mf' },
  { beat: 112, marking: 'p' },
  { beat: 128, marking: 'f' },
];

export const twinkleVariationsViolinSong: ViolinSongDefinition = {
  id: 'twinkle-variations-violin',
  slug: 'twinkle-variations-violin',
  instrument: 'violin',
  violinCategory: 'beginner',
  titleZh: '小星星主题与变奏',
  titleEn: 'Twinkle, Twinkle, Little Star Variations',
  composer: '莫扎特 / 铃木镇一编配 W. A. Mozart / Traditional',
  difficulty: 1,
  difficultyLabel: '1 级',
  bpm: 92,
  tempoMarking: 'Moderato',
  timeSignature: { numerator: 4, denominator: 4 },
  keySignature: {
    tonic: 'A',
    mode: 'major',
    sharps: 3,
    labelZh: 'A 大调 (3♯)',
    labelEn: 'A Major (3♯)',
  },
  pickupBeats: 0,
  totalBeats: 144,
  description:
    '以小提琴启蒙最经典的 A 大调第一把位写成，完整串联歌唱性主题、十六分音符分弓节奏变奏与古典流畅八分音符旋律变奏。',
  detailedIntro:
    '源自 18 世纪法国民谣《妈妈请听我说》，经莫扎特 K. 265 键盘变奏曲与铃木镇一小提琴教学体系发扬光大，成为全球小提琴初学者的第一首完整曲目。本谱采用最贴合琴弦共鸣的 A 大调第一把位，利用 A 弦与 E 弦两根明亮空弦建立纯五度过弦坐标：第一部分奏出饱满平稳的四分音符主题，第二部分引入训练右手中弓弹性分弓的“四十六加二八”经典节奏变奏，第三部分则以古典主义分解音型展开八分音符流动变奏。',
  detailedIntroEn:
    'Rooted in the 18th-century French melody "Ah! vous dirai-je, maman" immortalized by Mozart (K. 265) and Shinichi Suzuki’s violin pedagogy, this A-major solo edition sits naturally in first position across the resonant A and E strings. Across 36 measures it progresses from the cantabile quarter-note theme into the classic four-sixteenth/two-eighth détaché bow-control variation and concludes with a Mozart-inspired flowing eighth-note melodic variation.',
  techniqueFocus: [
    'A 弦与 E 弦第一把位指距（2、3 指半音紧靠）',
    '中弓短促分弓（Détaché）与换弦平面稳定',
    '空弦过弦时的右手手肘高度预备',
  ],
  practiceTips: [
    'A 大调在 A 弦与 E 弦上均为“1-2 指全音、2-3 指半音”，落指前先确认 3 指（D5 / A5）紧贴 2 指（C♯5 / G♯5）。',
    '从 A4 空弦换至 E5 空弦时，大臂提前微调平面，避免运弓途中擦碰相邻琴弦。',
    '第二段节奏变奏保持在弓杆中段区域演奏，十六分音符依靠小臂自然往复，八分音符略微放宽弓幅但不要压死琴弦。',
  ],
  practiceTipsEn: [
    'In A major first position, keep finger 3 (D5/A5) tucked right against finger 2 (C♯5/G♯5) on both the A and E strings.',
    'Pivot your right elbow cleanly between the A-string and E-string planes before starting the open-E bow stroke.',
    'Play the rhythmic variation in the middle third of the bow with relaxed forearm motion so the sixteenths speak crisply without crunching.',
  ],
  names: {
    officialZh: '小星星主题与变奏',
    officialEn: 'Twinkle, Twinkle, Little Star Variations',
    original: 'Ah! vous dirai-je, maman',
    originalLang: 'French',
  },
  year: '1761 / 1781',
  eraOrStyle: '古典启蒙 · Classical / Pedagogical',
  accentColor: '#f59e0b',
  notes: buildViolinNotes('vln-twinkle', buildTwinkleRows()),
  pedalEvents: [],
  dynamics,
};
