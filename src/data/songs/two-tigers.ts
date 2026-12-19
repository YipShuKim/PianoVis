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
    .map((d, i) => ({ id: `tt-${i}`, ...d }));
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

/** Places one full 8-measure Frère Jacques voice starting at `offset` in octave root `base`. */
function frereJacquesVoice(
  offset: number,
  base: number,
  hand: Hand,
  vel: number,
  crossoverFirstBar = false,
): NoteDraft[] {
  const r = base;
  return [
    // Bar 1: C D E C
    n(r + 0, offset + 0, 0.85, vel, hand, hand === 'right' ? 1 : 5, {
      isCrossover: crossoverFirstBar || undefined,
    }),
    n(r + 2, offset + 1, 0.85, vel - 0.02, hand, hand === 'right' ? 2 : 4),
    n(r + 4, offset + 2, 0.85, vel, hand, hand === 'right' ? 3 : 3),
    n(r + 0, offset + 3, 0.85, vel - 0.04, hand, hand === 'right' ? 1 : 5),
    // Bar 2: C D E C
    n(r + 0, offset + 4, 0.85, vel, hand, hand === 'right' ? 1 : 5),
    n(r + 2, offset + 5, 0.85, vel - 0.02, hand, hand === 'right' ? 2 : 4),
    n(r + 4, offset + 6, 0.85, vel, hand, hand === 'right' ? 3 : 3),
    n(r + 0, offset + 7, 0.85, vel - 0.04, hand, hand === 'right' ? 1 : 5),
    // Bar 3: E F G-
    n(r + 4, offset + 8, 0.85, vel + 0.02, hand, hand === 'right' ? 3 : 3),
    n(r + 5, offset + 9, 0.85, vel + 0.04, hand, hand === 'right' ? 4 : 2),
    n(r + 7, offset + 10, 1.75, vel + 0.06, hand, hand === 'right' ? 5 : 1),
    // Bar 4: E F G-
    n(r + 4, offset + 12, 0.85, vel + 0.02, hand, hand === 'right' ? 3 : 3),
    n(r + 5, offset + 13, 0.85, vel + 0.04, hand, hand === 'right' ? 4 : 2),
    n(r + 7, offset + 14, 1.75, vel + 0.06, hand, hand === 'right' ? 5 : 1),
    // Bar 5: G A G F E C
    n(r + 7, offset + 16, 0.44, vel + 0.04, hand, hand === 'right' ? 4 : 2),
    n(r + 9, offset + 16.5, 0.44, vel + 0.06, hand, hand === 'right' ? 5 : 1),
    n(r + 7, offset + 17, 0.44, vel + 0.02, hand, hand === 'right' ? 4 : 2),
    n(r + 5, offset + 17.5, 0.44, vel, hand, hand === 'right' ? 3 : 3),
    n(r + 4, offset + 18, 0.85, vel, hand, hand === 'right' ? 2 : 4),
    n(r + 0, offset + 19, 0.85, vel - 0.04, hand, hand === 'right' ? 1 : 5),
    // Bar 6: G A G F E C
    n(r + 7, offset + 20, 0.44, vel + 0.04, hand, hand === 'right' ? 4 : 2),
    n(r + 9, offset + 20.5, 0.44, vel + 0.06, hand, hand === 'right' ? 5 : 1),
    n(r + 7, offset + 21, 0.44, vel + 0.02, hand, hand === 'right' ? 4 : 2),
    n(r + 5, offset + 21.5, 0.44, vel, hand, hand === 'right' ? 3 : 3),
    n(r + 4, offset + 22, 0.85, vel, hand, hand === 'right' ? 2 : 4),
    n(r + 0, offset + 23, 0.85, vel - 0.04, hand, hand === 'right' ? 1 : 5),
    // Bar 7: C G_ C-
    n(r + 0, offset + 24, 0.85, vel, hand, hand === 'right' ? 2 : 2),
    n(r - 5, offset + 25, 0.85, vel - 0.02, hand, hand === 'right' ? 1 : 5),
    n(r + 0, offset + 26, 1.75, vel + 0.04, hand, hand === 'right' ? 2 : 2),
    // Bar 8: C G_ C-
    n(r + 0, offset + 28, 0.85, vel, hand, hand === 'right' ? 2 : 2),
    n(r - 5, offset + 29, 0.85, vel - 0.02, hand, hand === 'right' ? 1 : 5),
    n(r + 0, offset + 30, 1.75, vel + 0.06, hand, hand === 'right' ? 2 : 2),
  ];
}

const d: NoteDraft[] = [];

// ===================== SECTION 1: ALTERNATING-HAND CALL & RESPONSE (M1-M8, beats 0..32) =====================
// Odd bars lead with RH (C5..A5), even bars hand off melody directly to LH (C4..A4)!
// M1 (0..4): RH melody + soft LH tonic pedal
d.push(
  n(72, 0, 0.85, 0.68, 'right', 1),
  n(74, 1, 0.85, 0.66, 'right', 2),
  n(76, 2, 0.85, 0.7, 'right', 3),
  n(72, 3, 0.85, 0.64, 'right', 1),
  n(48, 0, 1.8, 0.42, 'left', 5),
  n(55, 2, 1.8, 0.4, 'left', 1),
);

// M2 (4..8): LH takes the melody right around Middle C! (isCrossover handoff!)
d.push(
  n(60, 4, 0.85, 0.7, 'left', 5, { isCrossover: true }),
  n(62, 5, 0.85, 0.68, 'left', 4),
  n(64, 6, 0.85, 0.72, 'left', 3),
  n(60, 7, 0.85, 0.66, 'left', 5),
  n(72, 4, 1.7, 0.4, 'right', 1),
  n(76, 6, 1.7, 0.4, 'right', 3),
);

// M3 (8..12): RH takes back melody ("跑得快")
d.push(
  n(76, 8, 0.85, 0.72, 'right', 3, { isCrossover: true }),
  n(77, 9, 0.85, 0.74, 'right', 4),
  n(79, 10, 1.75, 0.76, 'right', 5),
  n(48, 8, 0.9, 0.44, 'left', 5),
  n(52, 9, 0.9, 0.4, 'left', 3),
  n(55, 10, 1.8, 0.44, 'left', 1),
);

// M4 (12..16): LH echoes ("跑得快")!
d.push(
  n(64, 12, 0.85, 0.74, 'left', 3, { isCrossover: true }),
  n(65, 13, 0.85, 0.76, 'left', 2),
  n(67, 14, 1.75, 0.78, 'left', 1),
  n(76, 12, 1.8, 0.42, 'right', 3),
  n(79, 14, 1.8, 0.42, 'right', 5),
);

// M5 (16..20): RH playful eighth-note run
d.push(
  n(79, 16.0, 0.44, 0.74, 'right', 4, { isCrossover: true }),
  n(81, 16.5, 0.44, 0.76, 'right', 5),
  n(79, 17.0, 0.44, 0.72, 'right', 4),
  n(77, 17.5, 0.44, 0.7, 'right', 3),
  n(76, 18.0, 0.85, 0.72, 'right', 2),
  n(72, 19.0, 0.85, 0.68, 'right', 1),
  n(48, 16, 1.8, 0.44, 'left', 5),
  n(55, 18, 1.8, 0.42, 'left', 1),
);

// M6 (20..24): LH playful eighth-note answer!
d.push(
  n(67, 20.0, 0.44, 0.76, 'left', 2, { isCrossover: true }),
  n(69, 20.5, 0.44, 0.78, 'left', 1),
  n(67, 21.0, 0.44, 0.74, 'left', 2),
  n(65, 21.5, 0.44, 0.72, 'left', 3),
  n(64, 22.0, 0.85, 0.72, 'left', 4),
  n(60, 23.0, 0.85, 0.68, 'left', 5),
  n(72, 20, 1.8, 0.42, 'right', 1),
  n(76, 22, 1.8, 0.42, 'right', 3),
);

// M7 (24..28): RH cheeky bell bounce (C5 G4 C5)
d.push(
  n(72, 24, 0.85, 0.72, 'right', 2, { isCrossover: true }),
  n(67, 25, 0.85, 0.68, 'right', 1),
  n(72, 26, 1.75, 0.74, 'right', 2),
  n(48, 24, 0.9, 0.46, 'left', 5),
  n(43, 25, 0.9, 0.46, 'left', 5),
  n(48, 26, 1.8, 0.48, 'left', 2),
);

// M8 (28..32): LH answers bell bounce (C4 G3 C4) leading straight into canon!
d.push(
  n(60, 28, 0.85, 0.74, 'left', 2, { isCrossover: true }),
  n(55, 29, 0.85, 0.7, 'left', 5),
  n(60, 30, 1.75, 0.76, 'left', 2),
  n(72, 28, 0.9, 0.44, 'right', 3),
  n(67, 29, 0.9, 0.42, 'right', 1),
  n(72, 30, 1.7, 0.46, 'right', 3),
);

// ===================== SECTION 2: TRUE TWO-HAND CANON (M9 - M18, beats 32..72) =====================
// RH enters at beat 32 (C5 octave); LH enters 2 measures later at beat 40 (C3 octave)!
d.push(...frereJacquesVoice(32, 72, 'right', 0.74, false));
d.push(...frereJacquesVoice(40, 48, 'left', 0.7, true));

// Light bass pulse in M9-M10 before LH canon voice enters at M11
d.push(
  n(48, 32, 1.7, 0.46, 'left', 5),
  n(55, 34, 1.7, 0.42, 'left', 1),
  n(48, 36, 1.7, 0.46, 'left', 5),
  n(55, 38, 1.7, 0.42, 'left', 1),
);

// Playful RH bell ostinato in M17-M18 (beats 64..72) while LH completes the canon
d.push(
  n(72, 64, 0.85, 0.62, 'right', 1),
  n(67, 65, 0.85, 0.56, 'right', 1, { isCrossover: true }),
  n(72, 66, 1.7, 0.64, 'right', 3),
  n(72, 68, 0.85, 0.62, 'right', 1),
  n(76, 68, 0.85, 0.64, 'right', 3),
  n(67, 69, 0.85, 0.58, 'right', 1),
  // Final unison-framed C major landing!
  n(64, 70, 1.85, 0.68, 'right', 1),
  n(67, 70, 1.85, 0.72, 'right', 2),
  n(72, 70, 1.85, 0.82, 'right', 5),
);

const dynamics: DynamicEvent[] = [
  { beat: 0, marking: 'mp' },
  { beat: 16, marking: 'mf' },
  { beat: 32, marking: 'mf' },
  { beat: 40, marking: 'f' },
  { beat: 64, marking: 'mf' },
  { beat: 70, marking: 'f' },
];

const pedalEvents: PedalEvent[] = [
  { startBeat: 0, endBeat: 3.8 },
  { startBeat: 4, endBeat: 7.8 },
  { startBeat: 8, endBeat: 11.8 },
  { startBeat: 12, endBeat: 15.8 },
  { startBeat: 16, endBeat: 19.8 },
  { startBeat: 20, endBeat: 23.8 },
  { startBeat: 24, endBeat: 27.8 },
  { startBeat: 28, endBeat: 31.8 },
  { startBeat: 32, endBeat: 39.8 },
  { startBeat: 40, endBeat: 47.8 },
  { startBeat: 48, endBeat: 55.8 },
  { startBeat: 56, endBeat: 63.8 },
  { startBeat: 64, endBeat: 69.8 },
  { startBeat: 70, endBeat: 71.8 },
];

export const twoTigersSong: SongDefinition = {
  id: 'two-tigers',
  titleZh: '两只老虎',
  titleEn: 'Frère Jacques',
  composer: '法国民歌 Traditional',
  difficulty: 1,
  difficultyLabel: '1 级',
  bpm: 116,
  tempoMarking: 'Allegretto',
  timeSignature: { numerator: 4, denominator: 4 },
  keySignature: {
    tonic: 'C',
    mode: 'major',
    sharps: 0,
    labelZh: 'C 大调',
    labelEn: 'C Major',
  },
  totalBeats: 72,
  description:
    '专为双手可视化打造的趣味对答与卡农版：前 8 小节左右手交替接力主旋律（清晰展示交接手势），后 10 小节进入错开两小节的经典双声部轮唱卡农！',
  techniqueFocus: ['双手交替接力主旋律', '二声部卡农轮唱', '独立节奏控制', '清脆八分音符跑动'],
  accentColor: '#38bdf8',
  notes: buildNotes(d),
  pedalEvents,
  dynamics,
};
