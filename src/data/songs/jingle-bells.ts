import type {
  DynamicEvent,
  FingerNumber,
  Hand,
  NoteEvent,
  PedalEvent,
  SongDefinition,
} from '../../types/piano';

interface NoteDraft {
  midi: number;
  startBeat: number;
  durationBeats: number;
  velocity: number;
  hand: Hand;
  finger: FingerNumber;
  accidental?: 'sharp' | 'flat' | 'natural';
  isCrossover?: boolean;
}

function buildNotes(drafts: NoteDraft[]): NoteEvent[] {
  return drafts
    .slice()
    .sort((a, b) => a.startBeat - b.startBeat || a.midi - b.midi)
    .map((d, i) => ({ id: `jb-${i}`, ...d }));
}

function n(
  midi: number,
  startBeat: number,
  durationBeats: number,
  velocity: number,
  hand: Hand,
  finger: FingerNumber,
  extra?: { accidental?: 'sharp' | 'flat' | 'natural'; isCrossover?: boolean },
): NoteDraft {
  return { midi, startBeat, durationBeats, velocity, hand, finger, ...extra };
}

function chord(
  midis: number[],
  fingers: FingerNumber[],
  startBeat: number,
  durationBeats: number,
  velocity: number,
  hand: Hand,
): NoteDraft[] {
  return midis.map((midi, i) =>
    n(midi, startBeat, durationBeats, velocity, hand, fingers[i] ?? 1),
  );
}

/** Bouncy two-beat boom-chuck accompaniment inside a 4/4 measure. */
function boomChuck(
  measureStart: number,
  bass1: number,
  bass2: number,
  triad: number[],
  triadFingers: FingerNumber[],
  velBase: number,
  accidental?: 'sharp' | 'flat' | 'natural',
): NoteDraft[] {
  return [
    n(bass1, measureStart + 0, 0.75, velBase, 'left', 5),
    ...triad.map((m, i) =>
      n(m, measureStart + 1, 0.65, velBase - 0.1, 'left', triadFingers[i], {
        accidental: accidental && m === triad[1] ? accidental : undefined,
      }),
    ),
    n(bass2, measureStart + 2, 0.75, velBase - 0.04, 'left', 5),
    ...triad.map((m, i) =>
      n(m, measureStart + 3, 0.65, velBase - 0.12, 'left', triadFingers[i], {
        accidental: accidental && m === triad[1] ? accidental : undefined,
      }),
    ),
  ];
}

/** Flowing Alberti eighth-note pattern inside a 4/4 measure. */
function albertiBar(
  measureStart: number,
  low: number,
  mid: number,
  high: number,
  velBase: number,
  fLow: FingerNumber = 5,
  fMid: FingerNumber = 3,
  fHigh: FingerNumber = 1,
): NoteDraft[] {
  const pattern: Array<[number, FingerNumber]> = [
    [low, fLow],
    [high, fHigh],
    [mid, fMid],
    [high, fHigh],
    [low, fLow],
    [high, fHigh],
    [mid, fMid],
    [high, fHigh],
  ];
  return pattern.map(([midi, finger], idx) =>
    n(
      midi,
      measureStart + idx * 0.5,
      0.46,
      idx % 4 === 0 ? velBase : velBase - 0.09,
      'left',
      finger,
    ),
  );
}

const d: NoteDraft[] = [];

// ===================== VERSE (M1 - M16, beats 0..64) =====================
// M1 (0..4): "Dash-ing through the snow" — C
d.push(
  n(67, 0, 0.9, 0.64, 'right', 1),
  n(76, 1, 0.9, 0.7, 'right', 5),
  n(74, 2, 0.9, 0.66, 'right', 4),
  n(72, 3, 0.9, 0.64, 'right', 3),
  ...boomChuck(0, 48, 55, [60, 64, 67], [3, 2, 1], 0.48),
);

// M2 (4..8): "snow, in a" — C
d.push(
  n(67, 4, 2.8, 0.66, 'right', 1),
  n(67, 7, 0.45, 0.56, 'right', 1),
  n(67, 7.5, 0.45, 0.6, 'right', 1),
  ...boomChuck(4, 48, 55, [60, 64], [3, 2], 0.46),
);

// M3 (8..12): "one-horse o-pen" — C
d.push(
  n(67, 8, 0.9, 0.65, 'right', 1),
  n(76, 9, 0.9, 0.72, 'right', 5),
  n(74, 10, 0.9, 0.67, 'right', 4),
  n(72, 11, 0.9, 0.64, 'right', 3),
  ...boomChuck(8, 48, 55, [60, 64, 67], [3, 2, 1], 0.48),
);

// M4 (12..16): "sleigh" — F
d.push(
  n(69, 12, 3.0, 0.68, 'right', 2),
  ...boomChuck(12, 41, 48, [53, 57, 60], [5, 3, 1], 0.48),
);

// M5 (16..20): "O'er the fields we" — Dm
d.push(
  n(69, 16, 0.9, 0.66, 'right', 1),
  n(77, 17, 0.9, 0.74, 'right', 5),
  n(76, 18, 0.9, 0.68, 'right', 4),
  n(74, 19, 0.9, 0.65, 'right', 3),
  ...boomChuck(16, 50, 45, [53, 57, 62], [4, 2, 1], 0.5),
);

// M6 (20..24): "go" — G7
d.push(
  n(71, 20, 3.0, 0.67, 'right', 2),
  ...boomChuck(20, 43, 50, [53, 55, 59], [4, 3, 1], 0.48),
);

// M7 (24..28): "laugh-ing all the" — G7
d.push(
  n(79, 24, 0.9, 0.74, 'right', 5),
  n(79, 25, 0.9, 0.7, 'right', 5),
  n(77, 26, 0.9, 0.68, 'right', 4),
  n(74, 27, 0.9, 0.65, 'right', 2),
  ...boomChuck(24, 43, 47, [53, 59, 62], [5, 2, 1], 0.5),
);

// M8 (28..32): "way" — C
d.push(
  n(76, 28, 3.0, 0.72, 'right', 3),
  ...boomChuck(28, 48, 52, [55, 60, 64], [5, 2, 1], 0.5),
);

// M9 (32..36): "Bells on bob-tails" — C
d.push(
  n(67, 32, 0.9, 0.66, 'right', 1),
  n(76, 33, 0.9, 0.74, 'right', 5),
  n(74, 34, 0.9, 0.7, 'right', 4),
  n(72, 35, 0.9, 0.66, 'right', 3),
  ...albertiBar(32, 48, 52, 55, 0.5),
);

// M10 (36..40): "ring" — C
d.push(
  n(67, 36, 3.0, 0.68, 'right', 1),
  ...albertiBar(36, 48, 52, 55, 0.48),
);

// M11 (40..44): "ma-king spi-rits" — C
d.push(
  n(67, 40, 0.9, 0.68, 'right', 1),
  n(76, 41, 0.9, 0.75, 'right', 5),
  n(74, 42, 0.9, 0.7, 'right', 4),
  n(72, 43, 0.9, 0.68, 'right', 3),
  ...albertiBar(40, 48, 52, 55, 0.5),
);

// M12 (44..48): "bright, what" — F
d.push(
  n(69, 44, 2.8, 0.72, 'right', 2),
  n(69, 47, 0.85, 0.68, 'right', 1, { isCrossover: true }),
  ...albertiBar(44, 41, 48, 53, 0.52),
);

// M13 (48..52): "fun it is to" — Dm
d.push(
  n(69, 48, 0.9, 0.72, 'right', 1),
  n(77, 49, 0.9, 0.78, 'right', 5),
  n(76, 50, 0.9, 0.74, 'right', 4),
  n(74, 51, 0.9, 0.72, 'right', 3),
  ...albertiBar(48, 50, 53, 57, 0.54),
);

// M14 (52..56): "ride and sing a" — G7
d.push(
  n(79, 52, 0.88, 0.76, 'right', 4),
  n(79, 53, 0.88, 0.78, 'right', 4),
  n(79, 54, 0.88, 0.8, 'right', 4),
  n(79, 55, 0.88, 0.82, 'right', 4),
  ...albertiBar(52, 43, 53, 59, 0.56),
);

// M15 (56..60): "sleigh-ing song to-" — G7 (thumb-under descent into C5!)
d.push(
  n(81, 56, 0.9, 0.84, 'right', 5),
  n(79, 57, 0.9, 0.8, 'right', 4),
  n(77, 58, 0.9, 0.78, 'right', 3),
  n(74, 59, 0.9, 0.76, 'right', 2),
  ...boomChuck(56, 43, 50, [53, 55, 59], [4, 3, 1], 0.58),
);

// M16 (60..64): "night!" — C -> pickup lift into Chorus
d.push(
  n(72, 60, 2.5, 0.82, 'right', 1, { isCrossover: true }),
  // Sparkling bell turnaround chord
  ...chord([64, 67, 72], [1, 2, 5], 63, 0.75, 0.68, 'right'),
  ...chord([48, 55, 60], [5, 2, 1], 60, 2.4, 0.58, 'left'),
  n(55, 63, 0.75, 0.56, 'left', 2),
);

// ===================== CHORUS (M17 - M32, beats 64..128) =====================
// M17 (64..68): "Jin-gle bells" — C
d.push(
  n(76, 64, 0.82, 0.82, 'right', 3),
  n(76, 65, 0.82, 0.78, 'right', 3),
  n(76, 66, 1.85, 0.84, 'right', 3),
  ...albertiBar(64, 48, 52, 55, 0.58),
);

// M18 (68..72): "jin-gle bells" — C
d.push(
  n(76, 68, 0.82, 0.82, 'right', 3),
  n(76, 69, 0.82, 0.78, 'right', 3),
  n(76, 70, 1.85, 0.85, 'right', 3),
  ...albertiBar(68, 48, 52, 55, 0.58),
);

// M19 (72..76): "jin-gle all the" — C
d.push(
  n(76, 72, 0.9, 0.82, 'right', 3),
  n(79, 73, 0.9, 0.86, 'right', 5),
  n(72, 74, 1.4, 0.8, 'right', 1),
  n(74, 75.5, 0.45, 0.78, 'right', 2),
  ...boomChuck(72, 48, 52, [55, 60, 64], [5, 2, 1], 0.58),
);

// M20 (76..80): "way!" — C (with cheerful RH chord + LH fill)
d.push(
  ...chord([67, 72, 76], [1, 2, 4], 76, 3.6, 0.84, 'right'),
  n(48, 76, 0.9, 0.62, 'left', 5),
  n(52, 77, 0.9, 0.56, 'left', 3),
  n(55, 78, 0.9, 0.58, 'left', 2),
  n(60, 79, 0.9, 0.6, 'left', 1),
);

// M21 (80..84): "Oh what fun it" — F
d.push(
  n(77, 80, 0.85, 0.82, 'right', 4),
  n(77, 81, 0.85, 0.78, 'right', 4),
  n(77, 82, 1.4, 0.84, 'right', 4),
  n(77, 83.5, 0.45, 0.76, 'right', 4),
  ...boomChuck(80, 41, 48, [53, 57, 60], [5, 3, 1], 0.6),
);

// M22 (84..88): "is to ride in a" — C
d.push(
  n(77, 84, 0.9, 0.8, 'right', 4),
  n(76, 85, 0.85, 0.82, 'right', 3),
  n(76, 86, 0.85, 0.78, 'right', 3),
  n(76, 87, 0.45, 0.74, 'right', 3),
  n(76, 87.5, 0.45, 0.76, 'right', 3),
  ...boomChuck(84, 48, 55, [52, 55, 60], [5, 3, 1], 0.58),
);

// M23 (88..92): "one-horse o-pen" — D7 (sparkling F# accidental!)
d.push(
  n(76, 88, 0.9, 0.82, 'right', 3),
  n(74, 89, 0.9, 0.78, 'right', 2),
  n(74, 90, 0.9, 0.76, 'right', 2),
  n(76, 91, 0.9, 0.8, 'right', 3),
  n(50, 88, 0.9, 0.6, 'left', 5),
  n(54, 89, 0.65, 0.54, 'left', 3, { accidental: 'sharp' }),
  n(57, 89, 0.65, 0.54, 'left', 2),
  n(60, 89, 0.65, 0.54, 'left', 1),
  n(45, 90, 0.9, 0.58, 'left', 5),
  n(54, 91, 0.65, 0.54, 'left', 3, { accidental: 'sharp' }),
  n(57, 91, 0.65, 0.54, 'left', 2),
  n(60, 91, 0.65, 0.54, 'left', 1),
);

// M24 (92..96): "sleigh! Hey!" — G7
d.push(
  n(74, 92, 1.85, 0.82, 'right', 2),
  n(79, 94, 1.85, 0.88, 'right', 5),
  ...chord([43, 50, 53], [5, 2, 1], 92, 1.7, 0.62, 'left'),
  ...chord([43, 47, 50, 53], [5, 3, 2, 1], 94, 1.7, 0.66, 'left'),
);

// M25 (96..100): "Jin-gle bells" — C (full bright climax!)
d.push(
  n(76, 96, 0.82, 0.86, 'right', 3),
  n(76, 97, 0.82, 0.82, 'right', 3),
  n(76, 98, 1.85, 0.88, 'right', 3),
  ...albertiBar(96, 48, 52, 55, 0.62),
);

// M26 (100..104): "jin-gle bells" — C
d.push(
  n(76, 100, 0.82, 0.86, 'right', 3),
  n(76, 101, 0.82, 0.82, 'right', 3),
  n(76, 102, 1.85, 0.88, 'right', 3),
  ...albertiBar(100, 48, 52, 55, 0.62),
);

// M27 (104..108): "jin-gle all the" — C
d.push(
  n(76, 104, 0.9, 0.86, 'right', 3),
  n(79, 105, 0.9, 0.9, 'right', 5),
  n(72, 106, 1.4, 0.84, 'right', 1),
  n(74, 107.5, 0.45, 0.8, 'right', 2),
  ...boomChuck(104, 48, 52, [55, 60, 64], [5, 2, 1], 0.64),
);

// M28 (108..112): "way!" — C
d.push(
  ...chord([67, 72, 76], [1, 2, 4], 108, 3.6, 0.88, 'right'),
  n(48, 108, 0.9, 0.66, 'left', 5),
  n(55, 109, 0.9, 0.6, 'left', 2),
  n(60, 110, 0.9, 0.62, 'left', 1),
  n(64, 111, 0.9, 0.64, 'left', 1, { isCrossover: true }),
);

// M29 (112..116): "Oh what fun it" — F
d.push(
  n(77, 112, 0.85, 0.86, 'right', 4),
  n(77, 113, 0.85, 0.82, 'right', 4),
  n(77, 114, 1.4, 0.88, 'right', 4),
  n(77, 115.5, 0.45, 0.8, 'right', 4),
  ...boomChuck(112, 41, 48, [53, 57, 60], [5, 3, 1], 0.64),
);

// M30 (116..120): "is to ride in a" — C
d.push(
  n(77, 116, 0.9, 0.84, 'right', 4),
  n(76, 117, 0.85, 0.86, 'right', 3),
  n(76, 118, 0.85, 0.82, 'right', 3),
  n(76, 119, 0.45, 0.78, 'right', 3),
  n(76, 119.5, 0.45, 0.82, 'right', 3),
  ...boomChuck(116, 48, 55, [52, 55, 60], [5, 3, 1], 0.64),
);

// M31 (120..124): "one-horse o-pen" — G7
d.push(
  n(79, 120, 0.9, 0.88, 'right', 5),
  n(79, 121, 0.9, 0.86, 'right', 5),
  n(77, 122, 0.9, 0.84, 'right', 4),
  n(74, 123, 0.9, 0.82, 'right', 2),
  ...boomChuck(120, 43, 50, [53, 55, 59], [4, 3, 1], 0.66),
);

// M32 (124..128): "sleigh!" — triumphant C major finale!
d.push(
  // Pedal-sustained deep bass C2 jumping cleanly to a full 1-octave C major chord
  ...chord([64, 67, 72], [1, 2, 5], 124, 3.6, 0.9, 'right'),
  n(36, 124, 0.45, 0.88, 'left', 5),
  ...chord([48, 52, 55, 60], [5, 3, 2, 1], 124.5, 3.1, 0.82, 'left'),
);

const dynamics: DynamicEvent[] = [
  { beat: 0, marking: 'mf' },
  { beat: 32, marking: 'mf' },
  { beat: 52, marking: 'f' },
  { beat: 64, marking: 'f' },
  { beat: 96, marking: 'f' },
  { beat: 124, marking: 'ff' },
];

const pedalEvents: PedalEvent[] = [
  { startBeat: 0, endBeat: 11.8 },
  { startBeat: 12, endBeat: 15.8 },
  { startBeat: 16, endBeat: 19.8 },
  { startBeat: 20, endBeat: 27.8 },
  { startBeat: 28, endBeat: 31.8 },
  { startBeat: 32, endBeat: 43.8 },
  { startBeat: 44, endBeat: 47.8 },
  { startBeat: 48, endBeat: 51.8 },
  { startBeat: 52, endBeat: 59.8 },
  { startBeat: 60, endBeat: 63.8 },
  { startBeat: 64, endBeat: 79.8 },
  { startBeat: 80, endBeat: 83.8 },
  { startBeat: 84, endBeat: 87.8 },
  { startBeat: 88, endBeat: 91.8 },
  { startBeat: 92, endBeat: 95.8 },
  { startBeat: 96, endBeat: 111.8 },
  { startBeat: 112, endBeat: 115.8 },
  { startBeat: 116, endBeat: 119.8 },
  { startBeat: 120, endBeat: 123.8 },
  { startBeat: 124, endBeat: 127.8 },
];

export const jingleBellsSong: SongDefinition = {
  id: 'jingle-bells',
  titleZh: '铃儿响叮当',
  titleEn: 'Jingle Bells',
  composer: '詹姆斯·罗德·皮尔庞特 James Lord Pierpont',
  difficulty: 1,
  difficultyLabel: '1 级',
  bpm: 120,
  tempoMarking: 'Allegro',
  timeSignature: { numerator: 4, denominator: 4 },
  keySignature: {
    tonic: 'C',
    mode: 'major',
    sharps: 0,
    labelZh: 'C 大调',
    labelEn: 'C Major',
  },
  totalBeats: 128,
  description:
    '轻快明朗的圣诞经典，包含完整主歌与副歌。左手交替采用跳跃低音和弦与阿尔贝蒂分解和弦，副歌中段融入俏皮的 D7 升 F 色彩和弦。',
  techniqueFocus: ['跳跃低音和弦', '阿尔贝蒂伴奏', '双手节奏对齐', '轻快断奏与连奏对比'],
  accentColor: '#f59e0b',
  notes: buildNotes(d),
  pedalEvents,
  dynamics,
};
