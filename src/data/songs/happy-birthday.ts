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
    .map((d, i) => ({ id: `hb-${i}`, ...d }));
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

/** Gentle 3/4 waltz accompaniment (um-pah-pah) in F major. */
function waltzBar(
  start: number,
  bass: number,
  pair: [number, number],
  pairFingers: [FingerNumber, FingerNumber],
  velBase: number,
): NoteDraft[] {
  return [
    n(bass, start, 0.9, velBase, 'left', 5),
    n(pair[0], start + 1, 0.72, velBase - 0.1, 'left', pairFingers[0]),
    n(pair[1], start + 1, 0.72, velBase - 0.1, 'left', pairFingers[1]),
    n(pair[0], start + 2, 0.72, velBase - 0.12, 'left', pairFingers[0]),
    n(pair[1], start + 2, 0.72, velBase - 0.12, 'left', pairFingers[1]),
  ];
}

// Note: F major (sharps: -1) => Bb is midi 46, 58, 70 with accidental: undefined!
const d: NoteDraft[] = [];

// ===================== CHORUS 1 (pickup 0..1, M1..M8 beats 1..25) =====================
// Pickup (0..1): "Hap-py"
d.push(
  n(60, 0, 0.7, 0.52, 'right', 1),
  n(60, 0.75, 0.24, 0.56, 'right', 1),
);

// M1 (1..4): "birth-day to" — F
d.push(
  n(62, 1, 0.95, 0.62, 'right', 2),
  n(60, 2, 0.95, 0.58, 'right', 1),
  n(65, 3, 0.95, 0.66, 'right', 4),
  ...waltzBar(1, 41, [53, 57], [2, 1], 0.42),
);

// M2 (4..7): "you, Hap-py" — C7
d.push(
  n(64, 4, 1.9, 0.62, 'right', 3),
  n(60, 6, 0.7, 0.54, 'right', 1),
  n(60, 6.75, 0.24, 0.58, 'right', 1),
  ...waltzBar(4, 48, [55, 58], [2, 1], 0.4), // C3 - G3+Bb3
);

// M3 (7..10): "birth-day to" — C7
d.push(
  n(62, 7, 0.95, 0.64, 'right', 2),
  n(60, 8, 0.95, 0.6, 'right', 1),
  n(67, 9, 0.95, 0.68, 'right', 5),
  ...waltzBar(7, 48, [55, 58], [2, 1], 0.42),
);

// M4 (10..13): "you, Hap-py" — F
d.push(
  n(65, 10, 1.9, 0.66, 'right', 4),
  n(60, 12, 0.7, 0.58, 'right', 1),
  n(60, 12.75, 0.24, 0.62, 'right', 1),
  ...waltzBar(10, 41, [53, 57], [2, 1], 0.44),
);

// M5 (13..16): "birth-day dear" — F (expressive octave leap C4 -> C5!)
d.push(
  n(72, 13, 0.95, 0.78, 'right', 5, { isCrossover: true }),
  n(69, 14, 0.95, 0.72, 'right', 3),
  n(65, 15, 0.95, 0.68, 'right', 1),
  ...waltzBar(13, 41, [53, 57], [2, 1], 0.46),
);

// M6 (16..19): "friend, Hap-py" — Bb (Bb2=46, Bb3=58, Bb4=70)
d.push(
  n(64, 16, 0.95, 0.7, 'right', 2, { isCrossover: true }),
  n(62, 17, 0.95, 0.66, 'right', 1),
  n(70, 18, 0.7, 0.74, 'right', 5),
  n(70, 18.75, 0.24, 0.72, 'right', 5),
  ...waltzBar(16, 46, [53, 58], [3, 1], 0.46),
);

// M7 (19..22): "birth-day to" — F / C7
d.push(
  n(69, 19, 0.95, 0.74, 'right', 4),
  n(65, 20, 0.95, 0.68, 'right', 2),
  n(67, 21, 0.95, 0.66, 'right', 3),
  n(41, 19, 0.9, 0.46, 'left', 5),
  n(53, 20, 0.72, 0.38, 'left', 2),
  n(57, 20, 0.72, 0.38, 'left', 1),
  n(48, 21, 0.9, 0.44, 'left', 5),
  n(55, 21, 0.72, 0.38, 'left', 2),
  n(58, 21, 0.72, 0.38, 'left', 1),
);

// M8 (22..25): "you!" — F (smooth lead into octave-bright Chorus 2)
d.push(
  n(65, 22, 1.9, 0.68, 'right', 1),
  n(60, 24, 0.7, 0.64, 'right', 1),
  n(60, 24.75, 0.24, 0.68, 'right', 1),
  ...waltzBar(22, 41, [53, 57], [2, 1], 0.44),
);

// ===================== CHORUS 2 (M9..M16 beats 25..49, harmonized) =====================
// M9 (25..28): "birth-day to" — F
d.push(
  n(62, 25, 0.95, 0.74, 'right', 1),
  n(74, 25, 0.95, 0.76, 'right', 5),
  n(60, 26, 0.95, 0.68, 'right', 1),
  n(72, 26, 0.95, 0.72, 'right', 5),
  n(65, 27, 0.95, 0.74, 'right', 1),
  n(77, 27, 0.95, 0.78, 'right', 5),
  ...waltzBar(25, 41, [53, 57], [2, 1], 0.5),
);

// M10 (28..31): "you, Hap-py" — C7
d.push(
  n(64, 28, 1.9, 0.72, 'right', 1),
  n(76, 28, 1.9, 0.76, 'right', 5),
  n(60, 30, 0.7, 0.64, 'right', 1),
  n(72, 30, 0.7, 0.68, 'right', 5),
  n(60, 30.75, 0.24, 0.66, 'right', 1),
  n(72, 30.75, 0.24, 0.7, 'right', 5),
  ...waltzBar(28, 48, [55, 58], [2, 1], 0.48),
);

// M11 (31..34): "birth-day to" — C7
d.push(
  n(62, 31, 0.95, 0.74, 'right', 1),
  n(74, 31, 0.95, 0.78, 'right', 5),
  n(60, 32, 0.95, 0.7, 'right', 1),
  n(72, 32, 0.95, 0.74, 'right', 5),
  n(67, 33, 0.95, 0.76, 'right', 1),
  n(79, 33, 0.95, 0.82, 'right', 5),
  ...waltzBar(31, 48, [55, 58], [2, 1], 0.5),
);

// M12 (34..37): "you, Hap-py" — F
d.push(
  n(65, 34, 1.9, 0.76, 'right', 1),
  n(77, 34, 1.9, 0.8, 'right', 5),
  n(60, 36, 0.7, 0.66, 'right', 1),
  n(60, 36.75, 0.24, 0.7, 'right', 1),
  ...waltzBar(34, 41, [53, 57], [2, 1], 0.5),
);

// M13 (37..40): "birth-day dear" — F climax!
d.push(
  n(72, 37, 0.95, 0.82, 'right', 1, { isCrossover: true }),
  n(84, 37, 0.95, 0.88, 'right', 5),
  n(69, 38, 0.95, 0.78, 'right', 1),
  n(81, 38, 0.95, 0.84, 'right', 5),
  n(65, 39, 0.95, 0.74, 'right', 1),
  n(77, 39, 0.95, 0.8, 'right', 5),
  ...waltzBar(37, 41, [53, 57], [2, 1], 0.54),
);

// M14 (40..43): "friend, Hap-py" — Bb
d.push(
  n(64, 40, 0.95, 0.76, 'right', 1),
  n(76, 40, 0.95, 0.8, 'right', 5),
  n(62, 41, 0.95, 0.74, 'right', 1),
  n(74, 41, 0.95, 0.78, 'right', 5),
  n(70, 42, 0.7, 0.8, 'right', 1),
  n(82, 42, 0.7, 0.84, 'right', 5),
  n(70, 42.75, 0.24, 0.76, 'right', 1),
  n(82, 42.75, 0.24, 0.8, 'right', 5),
  ...waltzBar(40, 46, [53, 58], [3, 1], 0.54),
);

// M15 (43..46): "birth-day to" — F / C7
d.push(
  n(69, 43, 0.95, 0.8, 'right', 1),
  n(81, 43, 0.95, 0.84, 'right', 5),
  n(65, 44, 0.95, 0.74, 'right', 1),
  n(77, 44, 0.95, 0.78, 'right', 5),
  n(67, 45, 0.95, 0.72, 'right', 1),
  n(79, 45, 0.95, 0.76, 'right', 5),
  n(41, 43, 0.9, 0.54, 'left', 5),
  n(53, 44, 0.75, 0.44, 'left', 2),
  n(57, 44, 0.75, 0.44, 'left', 1),
  n(48, 45, 0.9, 0.52, 'left', 5),
  n(55, 45, 0.75, 0.44, 'left', 2),
  n(58, 45, 0.75, 0.44, 'left', 1),
);

// M16 (46..49): "you!" — F resolution into tender coda arpeggio
d.push(
  n(65, 46, 2.8, 0.74, 'right', 1),
  n(72, 46, 2.8, 0.7, 'right', 3),
  n(77, 46, 2.8, 0.78, 'right', 5),
  n(41, 46, 2.7, 0.52, 'left', 5),
  n(48, 46.5, 2.2, 0.44, 'left', 2),
  n(53, 47, 1.7, 0.42, 'left', 1),
);

// M17 (49..52): Warm sparkling F major coda bell roll
d.push(
  n(57, 49, 2.6, 0.4, 'left', 1, { isCrossover: true }),
  n(65, 49.4, 2.3, 0.46, 'right', 1),
  n(69, 49.75, 2.0, 0.5, 'right', 2),
  n(72, 50.1, 1.7, 0.52, 'right', 3),
  n(77, 50.45, 1.4, 0.56, 'right', 5),
);

const dynamics: DynamicEvent[] = [
  { beat: 0, marking: 'mp' },
  { beat: 13, marking: 'mf' },
  { beat: 25, marking: 'mf' },
  { beat: 37, marking: 'f' },
  { beat: 46, marking: 'mf' },
  { beat: 49, marking: 'p' },
];

const pedalEvents: PedalEvent[] = [
  { startBeat: 1, endBeat: 3.85 },
  { startBeat: 4, endBeat: 9.85 },
  { startBeat: 10, endBeat: 15.85 },
  { startBeat: 16, endBeat: 18.85 },
  { startBeat: 19, endBeat: 20.85 },
  { startBeat: 21, endBeat: 21.85 },
  { startBeat: 22, endBeat: 24.85 },
  { startBeat: 25, endBeat: 27.85 },
  { startBeat: 28, endBeat: 33.85 },
  { startBeat: 34, endBeat: 39.85 },
  { startBeat: 40, endBeat: 42.85 },
  { startBeat: 43, endBeat: 44.85 },
  { startBeat: 45, endBeat: 45.85 },
  { startBeat: 46, endBeat: 51.85 },
];

export const happyBirthdaySong: SongDefinition = {
  id: 'happy-birthday',
  titleZh: '生日快乐',
  titleEn: 'Happy Birthday',
  composer: '米尔德里德 & 帕蒂·希尔 Mildred & Patty Hill',
  difficulty: 1,
  difficultyLabel: '1 级',
  bpm: 104,
  tempoMarking: 'Moderato',
  timeSignature: { numerator: 3, denominator: 4 },
  keySignature: {
    tonic: 'F',
    mode: 'major',
    sharps: -1,
    labelZh: 'F 大调',
    labelEn: 'F Major',
  },
  pickupBeats: 1,
  totalBeats: 52,
  description:
    '温暖抒情的 F 大调三拍子华尔兹改编，包含弱起小节与标志性八度大跳。第二遍升华加入饱满双音和声，最后以轻柔的琶音尾奏收束。',
  techniqueFocus: ['弱起拍进入', 'F 大调降 B 音位', '三拍子华尔兹伴奏', '八度大跳与延音踏板'],
  accentColor: '#fb7185',
  notes: buildNotes(d),
  pedalEvents,
  dynamics,
};
