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
    .map((d, i) => ({ id: `hny-${i}`, ...d }));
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

/** Flowing 3/4 broken-chord accompaniment (6 eighth notes). */
function brokenWaltz(
  start: number,
  n1: number,
  n2: number,
  n3: number,
  velBase: number,
): NoteDraft[] {
  return [
    n(n1, start + 0.0, 0.45, velBase, 'left', 5),
    n(n2, start + 0.5, 0.45, velBase - 0.1, 'left', 3),
    n(n3, start + 1.0, 0.45, velBase - 0.08, 'left', 1),
    n(n2, start + 1.5, 0.45, velBase - 0.11, 'left', 3),
    n(n3, start + 2.0, 0.45, velBase - 0.08, 'left', 1),
    n(n2, start + 2.5, 0.45, velBase - 0.11, 'left', 3),
  ];
}

const d: NoteDraft[] = [];

// ===================== SECTION A (M1 - M8, beats 0..24) =====================
// M1 (0..3): 新年好呀 — C (C5 C5 C5 G4)
d.push(
  n(72, 0.0, 0.46, 0.58, 'right', 3),
  n(72, 0.5, 0.46, 0.54, 'right', 3),
  n(72, 1.0, 0.95, 0.62, 'right', 3),
  n(67, 2.0, 0.95, 0.58, 'right', 1),
  ...brokenWaltz(0, 48, 52, 55, 0.44),
);

// M2 (3..6): 新年好呀 — C (E5 E5 E5 C5)
d.push(
  n(76, 3.0, 0.46, 0.64, 'right', 5),
  n(76, 3.5, 0.46, 0.6, 'right', 5),
  n(76, 4.0, 0.95, 0.66, 'right', 5),
  n(72, 5.0, 0.95, 0.6, 'right', 3),
  ...brokenWaltz(3, 48, 55, 60, 0.44),
);

// M3 (6..9): 祝福大家 — C (C5 E5 G5 G5)
d.push(
  n(72, 6.0, 0.46, 0.64, 'right', 1, { isCrossover: true }),
  n(76, 6.5, 0.46, 0.68, 'right', 3),
  n(79, 7.0, 0.95, 0.72, 'right', 5),
  n(79, 8.0, 0.95, 0.68, 'right', 5),
  ...brokenWaltz(6, 48, 52, 55, 0.46),
);

// M4 (9..12): 新年好 — F -> G7 (F5 E5 D5)
d.push(
  n(77, 9.0, 0.46, 0.7, 'right', 4),
  n(76, 9.5, 0.46, 0.66, 'right', 3),
  n(74, 10.0, 1.9, 0.66, 'right', 2),
  n(41, 9.0, 0.9, 0.46, 'left', 5),
  n(48, 9.5, 0.45, 0.38, 'left', 2),
  n(53, 10.0, 0.45, 0.46, 'left', 1),
  n(43, 10.5, 0.45, 0.42, 'left', 5),
  n(50, 11.0, 0.45, 0.38, 'left', 3),
  n(55, 11.5, 0.45, 0.38, 'left', 1),
);

// M5 (12..15): 我们唱歌 — G7 / F (D5 E5 F5 F5)
d.push(
  n(74, 12.0, 0.46, 0.64, 'right', 2),
  n(76, 12.5, 0.46, 0.68, 'right', 3),
  n(77, 13.0, 0.95, 0.72, 'right', 4),
  n(77, 14.0, 0.95, 0.68, 'right', 4),
  ...brokenWaltz(12, 43, 53, 59, 0.46),
);

// M6 (15..18): 我们跳舞 — C (E5 D5 E5 C5)
d.push(
  n(76, 15.0, 0.46, 0.7, 'right', 3),
  n(74, 15.5, 0.46, 0.66, 'right', 2),
  n(76, 16.0, 0.95, 0.7, 'right', 3),
  n(72, 17.0, 0.95, 0.64, 'right', 1),
  ...brokenWaltz(15, 48, 52, 55, 0.46),
);

// M7 (18..21): 祝福大家 — C / G (C5 E5 D5 G4)
d.push(
  n(72, 18.0, 0.46, 0.66, 'right', 2),
  n(76, 18.5, 0.46, 0.7, 'right', 4),
  n(74, 19.0, 0.95, 0.68, 'right', 3),
  n(67, 20.0, 0.95, 0.64, 'right', 1),
  n(48, 18.0, 0.9, 0.46, 'left', 5),
  n(52, 18.5, 0.45, 0.38, 'left', 3),
  n(55, 19.0, 0.45, 0.42, 'left', 1),
  n(43, 19.5, 0.45, 0.42, 'left', 5),
  n(50, 20.0, 0.45, 0.38, 'left', 2),
  n(55, 20.5, 0.45, 0.38, 'left', 1),
);

// M8 (21..24): 新年好 — G7 -> C (B4 D5 C5)
d.push(
  n(71, 21.0, 0.46, 0.66, 'right', 2, { isCrossover: true }),
  n(74, 21.5, 0.46, 0.7, 'right', 4),
  n(72, 22.0, 1.85, 0.72, 'right', 3),
  n(43, 21.0, 0.45, 0.48, 'left', 5),
  n(53, 21.5, 0.45, 0.42, 'left', 2),
  n(48, 22.0, 1.8, 0.5, 'left', 5),
  n(52, 22.5, 1.3, 0.42, 'left', 3),
  n(55, 23.0, 0.9, 0.42, 'left', 1),
);

// ===================== SECTION A' (M9 - M16, beats 24..48, joyful reprise) =====================
// M9 (24..27): C — bright thirds harmony
d.push(
  n(72, 24.0, 0.46, 0.74, 'right', 4),
  n(64, 24.0, 0.46, 0.62, 'right', 1),
  n(72, 24.5, 0.46, 0.7, 'right', 4),
  n(72, 25.0, 0.95, 0.76, 'right', 4),
  n(64, 25.0, 0.95, 0.64, 'right', 1),
  n(67, 26.0, 0.95, 0.7, 'right', 2),
  ...brokenWaltz(24, 48, 52, 55, 0.54),
);

// M10 (27..30): C
d.push(
  n(76, 27.0, 0.46, 0.78, 'right', 5),
  n(67, 27.0, 0.46, 0.66, 'right', 1),
  n(76, 27.5, 0.46, 0.74, 'right', 5),
  n(76, 28.0, 0.95, 0.8, 'right', 5),
  n(67, 28.0, 0.95, 0.68, 'right', 1),
  n(72, 29.0, 0.95, 0.72, 'right', 3),
  ...brokenWaltz(27, 48, 55, 60, 0.54),
);

// M11 (30..33): C
d.push(
  n(72, 30.0, 0.46, 0.76, 'right', 1, { isCrossover: true }),
  n(76, 30.5, 0.46, 0.8, 'right', 3),
  n(79, 31.0, 0.95, 0.84, 'right', 5),
  n(72, 31.0, 0.95, 0.7, 'right', 2),
  n(79, 32.0, 0.95, 0.82, 'right', 5),
  n(72, 32.0, 0.95, 0.68, 'right', 2),
  ...brokenWaltz(30, 48, 52, 55, 0.56),
);

// M12 (33..36): F -> G7
d.push(
  n(77, 33.0, 0.46, 0.82, 'right', 4),
  n(69, 33.0, 0.46, 0.68, 'right', 1),
  n(76, 33.5, 0.46, 0.78, 'right', 3),
  n(74, 34.0, 1.9, 0.78, 'right', 4),
  n(67, 34.0, 1.9, 0.66, 'right', 1),
  n(41, 33.0, 0.9, 0.56, 'left', 5),
  n(48, 33.5, 0.45, 0.48, 'left', 2),
  n(53, 34.0, 0.45, 0.54, 'left', 1),
  n(43, 34.5, 0.45, 0.52, 'left', 5),
  n(50, 35.0, 0.45, 0.48, 'left', 3),
  n(55, 35.5, 0.45, 0.48, 'left', 1),
);

// M13 (36..39): G7
d.push(
  n(74, 36.0, 0.46, 0.76, 'right', 2),
  n(76, 36.5, 0.46, 0.8, 'right', 3),
  n(77, 37.0, 0.95, 0.84, 'right', 5),
  n(71, 37.0, 0.95, 0.68, 'right', 1),
  n(77, 38.0, 0.95, 0.8, 'right', 5),
  n(71, 38.0, 0.95, 0.66, 'right', 1),
  ...brokenWaltz(36, 43, 53, 59, 0.56),
);

// M14 (39..42): C
d.push(
  n(76, 39.0, 0.46, 0.8, 'right', 4),
  n(67, 39.0, 0.46, 0.66, 'right', 1),
  n(74, 39.5, 0.46, 0.76, 'right', 3),
  n(76, 40.0, 0.95, 0.8, 'right', 4),
  n(67, 40.0, 0.95, 0.66, 'right', 1),
  n(72, 41.0, 0.95, 0.74, 'right', 2),
  ...brokenWaltz(39, 48, 52, 55, 0.56),
);

// M15 (42..45): C / G7
d.push(
  n(72, 42.0, 0.46, 0.78, 'right', 2),
  n(76, 42.5, 0.46, 0.82, 'right', 4),
  n(74, 43.0, 0.95, 0.8, 'right', 3),
  n(65, 43.0, 0.95, 0.66, 'right', 1),
  n(67, 44.0, 0.95, 0.74, 'right', 1),
  n(48, 42.0, 0.9, 0.56, 'left', 5),
  n(52, 42.5, 0.45, 0.48, 'left', 3),
  n(55, 43.0, 0.45, 0.5, 'left', 1),
  n(43, 43.5, 0.45, 0.52, 'left', 5),
  n(50, 44.0, 0.45, 0.48, 'left', 2),
  n(55, 44.5, 0.45, 0.48, 'left', 1),
);

// M16 (45..48): 新年好！ — festive G7 -> C ending chord
d.push(
  n(71, 45.0, 0.46, 0.78, 'right', 2),
  n(74, 45.5, 0.46, 0.84, 'right', 4),
  n(64, 46.0, 1.9, 0.76, 'right', 1),
  n(67, 46.0, 1.9, 0.78, 'right', 2),
  n(72, 46.0, 1.9, 0.86, 'right', 5),
  n(43, 45.0, 0.45, 0.58, 'left', 5),
  n(53, 45.5, 0.45, 0.52, 'left', 2),
  n(36, 46.0, 0.45, 0.72, 'left', 5),
  n(48, 46.5, 1.4, 0.66, 'left', 5),
  n(52, 46.5, 1.4, 0.62, 'left', 3),
  n(55, 46.5, 1.4, 0.62, 'left', 2),
  n(60, 46.5, 1.4, 0.64, 'left', 1),
);

const dynamics: DynamicEvent[] = [
  { beat: 0, marking: 'mp' },
  { beat: 12, marking: 'mf' },
  { beat: 24, marking: 'mf' },
  { beat: 36, marking: 'f' },
  { beat: 46, marking: 'f' },
];

const pedalEvents: PedalEvent[] = [
  { startBeat: 0, endBeat: 8.85 },
  { startBeat: 9, endBeat: 10.4 },
  { startBeat: 10.5, endBeat: 14.85 },
  { startBeat: 15, endBeat: 19.35 },
  { startBeat: 19.5, endBeat: 21.85 },
  { startBeat: 22, endBeat: 23.85 },
  { startBeat: 24, endBeat: 32.85 },
  { startBeat: 33, endBeat: 34.4 },
  { startBeat: 34.5, endBeat: 38.85 },
  { startBeat: 39, endBeat: 43.35 },
  { startBeat: 43.5, endBeat: 45.85 },
  { startBeat: 46, endBeat: 47.85 },
];

export const happyNewYearSong: SongDefinition = {
  id: 'happy-new-year',
  titleZh: '新年好',
  titleEn: 'Happy New Year',
  composer: '传统民歌 Traditional',
  difficulty: 1,
  difficultyLabel: '1 级',
  bpm: 112,
  tempoMarking: 'Allegretto',
  timeSignature: { numerator: 3, denominator: 4 },
  keySignature: {
    tonic: 'C',
    mode: 'major',
    sharps: 0,
    labelZh: 'C 大调',
    labelEn: 'C Major',
  },
  totalBeats: 48,
  description:
    '亲切喜庆的经典三拍子旋律。第一遍以流畅的分解和弦营造温暖氛围，第二遍右手加入清亮的六度/三度双音重奏，展现由 mp 到 f 的饱满层次。',
  techniqueFocus: ['流动分解和弦', '三拍子强弱弱律动', '渐强乐句呼吸', '双音齐奏控制'],
  accentColor: '#fb923c',
  notes: buildNotes(d),
  pedalEvents,
  dynamics,
};
