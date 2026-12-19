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
    .map((d, i) => ({ id: `otj-${i}`, ...d }));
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

/** Flowing 4/4 broken-chord accompaniment in G major (F# handled by key sig). */
function brokenBar(
  start: number,
  low: number,
  mid: number,
  high: number,
  velBase: number,
): NoteDraft[] {
  const seq: Array<[number, FingerNumber]> = [
    [low, 5],
    [mid, 3],
    [high, 1],
    [mid, 3],
    [low, 5],
    [mid, 3],
    [high, 1],
    [mid, 3],
  ];
  return seq.map(([m, f], i) =>
    n(m, start + i * 0.5, 0.46, i % 4 === 0 ? velBase : velBase - 0.08, 'left', f),
  );
}

// Note: G major (sharps: 1) => F# is midi 42, 54, 66 with accidental: undefined!
const d: NoteDraft[] = [];

// ===================== PHRASE A1 (M1 - M4, beats 0..16, mp) =====================
// M1 (0..4): G — B4 B4 C5 D5
d.push(
  n(71, 0, 0.94, 0.54, 'right', 3),
  n(71, 1, 0.94, 0.52, 'right', 3),
  n(72, 2, 0.94, 0.56, 'right', 4),
  n(74, 3, 0.94, 0.6, 'right', 5),
  n(43, 0, 3.8, 0.42, 'left', 5), // G2
  n(55, 0, 3.8, 0.36, 'left', 1), // G3
);

// M2 (4..8): D — D5 C5 B4 A4
d.push(
  n(74, 4, 0.94, 0.58, 'right', 5),
  n(72, 5, 0.94, 0.56, 'right', 4),
  n(71, 6, 0.94, 0.54, 'right', 3),
  n(69, 7, 0.94, 0.52, 'right', 2),
  n(50, 4, 3.8, 0.42, 'left', 5), // D3
  n(54, 4, 3.8, 0.36, 'left', 3), // F#3
);

// M3 (8..12): G — G4 G4 A4 B4
d.push(
  n(67, 8, 0.94, 0.52, 'right', 1),
  n(67, 9, 0.94, 0.5, 'right', 1),
  n(69, 10, 0.94, 0.54, 'right', 2),
  n(71, 11, 0.94, 0.58, 'right', 3),
  n(43, 8, 3.8, 0.42, 'left', 5),
  n(55, 8, 3.8, 0.36, 'left', 1),
);

// M4 (12..16): D — B4. A8 A2
d.push(
  n(71, 12, 1.42, 0.58, 'right', 3),
  n(69, 13.5, 0.45, 0.52, 'right', 2),
  n(69, 14, 1.9, 0.54, 'right', 2),
  n(50, 12, 3.8, 0.42, 'left', 5),
  n(54, 12, 1.9, 0.36, 'left', 3), // F#3
  n(57, 14, 1.9, 0.38, 'left', 1), // A3
);

// ===================== PHRASE A2 (M5 - M8, beats 16..32, mf) =====================
// M5 (16..20): G — B4 B4 C5 D5
d.push(
  n(71, 16, 0.94, 0.64, 'right', 3),
  n(71, 17, 0.94, 0.62, 'right', 3),
  n(72, 18, 0.94, 0.66, 'right', 4),
  n(74, 19, 0.94, 0.7, 'right', 5),
  ...brokenBar(16, 43, 47, 55, 0.48), // G2 B2 G3
);

// M6 (20..24): D — D5 C5 B4 A4
d.push(
  n(74, 20, 0.94, 0.68, 'right', 5),
  n(72, 21, 0.94, 0.66, 'right', 4),
  n(71, 22, 0.94, 0.64, 'right', 3),
  n(69, 23, 0.94, 0.62, 'right', 2),
  ...brokenBar(20, 50, 54, 57, 0.48), // D3 F#3 A3
);

// M7 (24..28): Em -> C
d.push(
  n(67, 24, 0.94, 0.62, 'right', 1),
  n(67, 25, 0.94, 0.6, 'right', 1),
  n(69, 26, 0.94, 0.64, 'right', 2),
  n(71, 27, 0.94, 0.68, 'right', 3),
  n(40, 24, 1.85, 0.5, 'left', 5),
  n(47, 24.5, 0.45, 0.4, 'left', 2),
  n(52, 25.0, 0.9, 0.42, 'left', 1),
  n(48, 26, 1.85, 0.5, 'left', 5),
  n(52, 26.5, 0.45, 0.4, 'left', 3),
  n(55, 27.0, 0.9, 0.42, 'left', 1),
);

// M8 (28..32): D7 -> G
d.push(
  n(69, 28, 1.42, 0.66, 'right', 2),
  n(67, 29.5, 0.45, 0.62, 'right', 1),
  n(67, 30, 1.9, 0.64, 'right', 1),
  n(50, 28, 0.9, 0.5, 'left', 5),
  n(54, 28.5, 0.45, 0.42, 'left', 3), // F#3
  n(60, 29.0, 0.9, 0.42, 'left', 1),
  n(43, 30, 1.9, 0.52, 'left', 5),
  n(47, 30, 1.9, 0.44, 'left', 3),
  n(55, 30, 1.9, 0.46, 'left', 1),
);

// ===================== PHRASE B (M9 - M12, beats 32..48, f) =====================
// M9 (32..36): D -> G — A4 A4 B4 G4
d.push(
  n(69, 32, 0.94, 0.72, 'right', 2),
  n(69, 33, 0.94, 0.7, 'right', 2),
  n(71, 34, 0.94, 0.74, 'right', 3),
  n(67, 35, 0.94, 0.7, 'right', 1),
  ...brokenBar(32, 50, 54, 57, 0.56),
);

// M10 (36..40): D -> G — A4 B8 C8 B4 G4
d.push(
  n(69, 36, 0.94, 0.74, 'right', 2),
  n(71, 37, 0.45, 0.72, 'right', 3),
  n(72, 37.5, 0.45, 0.76, 'right', 4),
  n(71, 38, 0.94, 0.76, 'right', 3),
  n(67, 39, 0.94, 0.72, 'right', 1),
  n(50, 36, 0.9, 0.58, 'left', 5),
  n(54, 36.5, 0.45, 0.48, 'left', 3), // F#3
  n(57, 37, 0.9, 0.5, 'left', 1),
  n(43, 38, 0.9, 0.58, 'left', 5),
  n(47, 38.5, 0.45, 0.48, 'left', 3),
  n(55, 39, 0.9, 0.5, 'left', 1),
);

// M11 (40..44): D -> Am/C — A4 B8 C8 B4 A4
d.push(
  n(69, 40, 0.94, 0.76, 'right', 2),
  n(71, 41, 0.45, 0.74, 'right', 3),
  n(72, 41.5, 0.45, 0.78, 'right', 4),
  n(71, 42, 0.94, 0.78, 'right', 3),
  n(69, 43, 0.94, 0.74, 'right', 2),
  n(50, 40, 0.9, 0.58, 'left', 5),
  n(54, 40.5, 0.45, 0.48, 'left', 3),
  n(57, 41, 0.9, 0.5, 'left', 1),
  n(45, 42, 0.9, 0.58, 'left', 5),
  n(48, 42.5, 0.45, 0.48, 'left', 3),
  n(52, 43, 0.9, 0.5, 'left', 1),
);

// M12 (44..48): Em/D7 — G4 A4 D4 (expressive thumb-under crossover!)
d.push(
  n(67, 44, 0.94, 0.74, 'right', 2),
  n(69, 45, 0.94, 0.76, 'right', 3),
  n(62, 46, 1.9, 0.78, 'right', 1, { isCrossover: true }), // thumb-under drop to D4!
  n(43, 44, 0.9, 0.58, 'left', 5),
  n(45, 45, 0.9, 0.56, 'left', 4),
  n(50, 46, 1.85, 0.62, 'left', 5),
  n(54, 46.5, 1.35, 0.54, 'left', 3), // F#3
  n(57, 47, 0.9, 0.52, 'left', 2),
  n(60, 47.5, 0.45, 0.54, 'left', 1, { isCrossover: true }),
);

// ===================== PHRASE A3 (M13 - M16, beats 48..64, ff grandeur!) =====================
// M13 (48..52): G — harmonized thirds/sixths
d.push(
  n(62, 48, 0.94, 0.74, 'right', 1, { isCrossover: true }),
  n(71, 48, 0.94, 0.86, 'right', 4),
  n(67, 49, 0.94, 0.74, 'right', 1),
  n(71, 49, 0.94, 0.84, 'right', 3),
  n(64, 50, 0.94, 0.74, 'right', 1),
  n(72, 50, 0.94, 0.88, 'right', 4),
  n(67, 51, 0.94, 0.78, 'right', 1),
  n(74, 51, 0.94, 0.9, 'right', 5),
  ...brokenBar(48, 43, 47, 55, 0.64),
);

// M14 (52..56): D
d.push(
  n(66, 52, 0.94, 0.76, 'right', 1), // F#4
  n(74, 52, 0.94, 0.9, 'right', 5),
  n(64, 53, 0.94, 0.74, 'right', 1),
  n(72, 53, 0.94, 0.86, 'right', 4),
  n(62, 54, 0.94, 0.74, 'right', 1),
  n(71, 54, 0.94, 0.84, 'right', 3),
  n(60, 55, 0.94, 0.72, 'right', 1),
  n(69, 55, 0.94, 0.82, 'right', 5),
  ...brokenBar(52, 50, 54, 57, 0.64),
);

// M15 (56..60): G / Em / C
d.push(
  n(59, 56, 0.94, 0.74, 'right', 1),
  n(67, 56, 0.94, 0.82, 'right', 3),
  n(59, 57, 0.94, 0.72, 'right', 1),
  n(67, 57, 0.94, 0.8, 'right', 3),
  n(60, 58, 0.94, 0.74, 'right', 1),
  n(69, 58, 0.94, 0.84, 'right', 4),
  n(62, 59, 0.94, 0.78, 'right', 1),
  n(71, 59, 0.94, 0.88, 'right', 5),
  n(43, 56, 1.85, 0.66, 'left', 5),
  n(55, 56, 1.85, 0.58, 'left', 1),
  n(48, 58, 1.85, 0.68, 'left', 5),
  n(52, 58, 1.85, 0.58, 'left', 3),
  n(55, 58, 1.85, 0.6, 'left', 1),
);

// M16 (60..64): D7 -> triumphant G major finale!
d.push(
  n(62, 60, 1.42, 0.76, 'right', 1),
  n(69, 60, 1.42, 0.86, 'right', 4),
  n(62, 61.5, 0.45, 0.74, 'right', 1),
  n(67, 61.5, 0.45, 0.84, 'right', 3),
  n(59, 62, 1.9, 0.8, 'right', 1),
  n(62, 62, 1.9, 0.82, 'right', 2),
  n(67, 62, 1.9, 0.92, 'right', 5),
  n(50, 60, 1.85, 0.68, 'left', 5),
  n(54, 60, 1.85, 0.6, 'left', 3), // F#3
  n(57, 60, 1.85, 0.6, 'left', 1),
  n(31, 62, 0.45, 0.86, 'left', 5), // G1 deep concert bass (pedal-sustained)
  n(43, 62.5, 1.4, 0.82, 'left', 5), // G2
  n(47, 62.5, 1.4, 0.76, 'left', 3), // B2
  n(50, 62.5, 1.4, 0.76, 'left', 2), // D3
  n(55, 62.5, 1.4, 0.78, 'left', 1), // G3
);

const dynamics: DynamicEvent[] = [
  { beat: 0, marking: 'mp' },
  { beat: 16, marking: 'mf' },
  { beat: 32, marking: 'f' },
  { beat: 48, marking: 'ff' },
];

const pedalEvents: PedalEvent[] = [
  { startBeat: 0, endBeat: 3.85 },
  { startBeat: 4, endBeat: 7.85 },
  { startBeat: 8, endBeat: 11.85 },
  { startBeat: 12, endBeat: 15.85 },
  { startBeat: 16, endBeat: 19.85 },
  { startBeat: 20, endBeat: 23.85 },
  { startBeat: 24, endBeat: 25.85 },
  { startBeat: 26, endBeat: 27.85 },
  { startBeat: 28, endBeat: 29.85 },
  { startBeat: 30, endBeat: 31.85 },
  { startBeat: 32, endBeat: 35.85 },
  { startBeat: 36, endBeat: 37.85 },
  { startBeat: 38, endBeat: 39.85 },
  { startBeat: 40, endBeat: 41.85 },
  { startBeat: 42, endBeat: 43.85 },
  { startBeat: 44, endBeat: 45.85 },
  { startBeat: 46, endBeat: 47.85 },
  { startBeat: 48, endBeat: 51.85 },
  { startBeat: 52, endBeat: 55.85 },
  { startBeat: 56, endBeat: 57.85 },
  { startBeat: 58, endBeat: 59.85 },
  { startBeat: 60, endBeat: 61.85 },
  { startBeat: 62, endBeat: 63.85 },
];

export const odeToJoySong: SongDefinition = {
  id: 'ode-to-joy',
  titleZh: '欢乐颂',
  titleEn: 'Ode to Joy',
  composer: '贝多芬 Ludwig van Beethoven',
  difficulty: 2,
  difficultyLabel: '2 级',
  bpm: 108,
  tempoMarking: 'Allegro moderato',
  timeSignature: { numerator: 4, denominator: 4 },
  keySignature: {
    tonic: 'G',
    mode: 'major',
    sharps: 1,
    labelZh: 'G 大调',
    labelEn: 'G Major',
  },
  totalBeats: 64,
  description:
    '贝多芬《第九交响曲》庄严而振奋的主题。全曲呈现清晰的四段递进渐强（mp → mf → f → ff），第 12 小节包含穿指下行转换，末段以饱满六度双音和低音 G1 收尾。',
  techniqueFocus: ['G 大调升 F 调号', '长线条递进渐强', '穿指下行转换', '六度双音与和声织体'],
  accentColor: '#10b981',
  notes: buildNotes(d),
  pedalEvents,
  dynamics,
};
