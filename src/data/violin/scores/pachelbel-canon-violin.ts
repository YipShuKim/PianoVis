import type { ViolinSongDefinition } from '../../../types/violin';
import { buildViolinNotes, type CompactViolinNote, type DynamicEvent } from '../scoreBuilder';

// Johann Pachelbel — Canon in D (Solo Violin Edition, 25 measures = 100 beats)
// Six progressive variations over the iconic D - A - Bm - F#m - G - D - G - A ground.
function buildPachelbelRows(): CompactViolinNote[] {
  const rows: CompactViolinNote[] = [];
  let b = 0;
  const push = (midi: number, dur: number, vel: number, acc?: 'sharp' | 'flat' | 'natural') => {
    rows.push([midi, b, dur, vel, undefined, acc]);
    b += dur;
  };

  // Cycle 1 (mm. 1-4, beats 0-16, mp): Serene half-note cantabile opening
  const c1: readonly [number, number][] = [
    [78, 0.62], [76, 0.60], [74, 0.60], [73, 0.58],
    [71, 0.58], [69, 0.56], [71, 0.60], [73, 0.62],
  ];
  for (const [m, v] of c1) push(m, 2, v);

  // Cycle 2 (mm. 5-8, beats 16-32, mf): Quarter-note lyrical counterpoint
  const c2: readonly [number, number, number][] = [
    [74, 1, 0.72], [78, 1, 0.74], [81, 1, 0.76], [79, 1, 0.74],
    [78, 1, 0.74], [74, 1, 0.70], [78, 1.5, 0.75], [76, 0.5, 0.70],
    [74, 1, 0.73], [71, 1, 0.70], [74, 1, 0.74], [81, 1, 0.78],
    [79, 1, 0.76], [83, 1, 0.79], [81, 1, 0.77], [79, 1, 0.75],
  ];
  for (const [m, d, v] of c2) push(m, d, v);

  // Cycle 3 (mm. 9-12, beats 32-48, mf): Flowing eighth-note broken-chord cantabile
  const c3: readonly number[] = [
    78, 74, 76, 78, 76, 73, 74, 76,
    74, 71, 73, 74, 73, 69, 71, 73,
    71, 74, 79, 78, 76, 74, 78, 74,
    79, 78, 76, 79, 78, 76, 74, 73,
  ];
  for (let i = 0; i < c3.length; i++) {
    push(c3[i], 0.5, 0.73 + (i % 4 === 0 ? 0.04 : 0));
  }

  // Cycle 4 (mm. 13-16, beats 48-64, f): Iconic Pachelbel sixteenth-note variation (Part I)
  const c4: readonly [number, number][] = [
    // D -> A (m.13)
    [81, 0.5], [78, 0.25], [79, 0.25], [81, 0.5], [78, 0.25], [79, 0.25],
    [81, 0.25], [69, 0.25], [71, 0.25], [73, 0.25], [74, 0.25], [76, 0.25], [78, 0.25], [79, 0.25],
    // Bm -> F#m (m.14)
    [78, 0.5], [74, 0.25], [76, 0.25], [78, 0.5], [66, 0.25], [67, 0.25],
    [69, 0.25], [71, 0.25], [69, 0.25], [67, 0.25], [69, 0.25], [66, 0.25], [67, 0.25], [69, 0.25],
    // G -> D (m.15)
    [67, 0.5], [71, 0.25], [69, 0.25], [67, 0.5], [66, 0.25], [64, 0.25],
    [66, 0.25], [64, 0.25], [62, 0.25], [64, 0.25], [66, 0.25], [67, 0.25], [69, 0.25], [71, 0.25],
    // G -> A (m.16)
    [67, 0.5], [71, 0.25], [69, 0.25], [71, 0.5], [73, 0.25], [74, 0.25],
    [69, 0.25], [71, 0.25], [73, 0.25], [74, 0.25], [76, 0.25], [78, 0.25], [79, 0.25], [81, 0.25],
  ];
  for (const [m, d] of c4) {
    push(m, d, d >= 0.5 ? 0.85 : 0.80);
  }

  // Cycle 5 (mm. 17-20, beats 64-80, f): Iconic sixteenth-note variation (Part II)
  const c5: readonly [number, number][] = [
    // D -> A (m.17)
    [78, 0.5], [74, 0.25], [76, 0.25], [78, 0.5], [76, 0.25], [74, 0.25],
    [76, 0.25], [73, 0.25], [74, 0.25], [76, 0.25], [78, 0.25], [76, 0.25], [74, 0.25], [73, 0.25],
    // Bm -> F#m (m.18)
    [74, 0.5], [71, 0.25], [73, 0.25], [74, 0.5], [62, 0.25], [64, 0.25],
    [66, 0.25], [67, 0.25], [66, 0.25], [64, 0.25], [66, 0.25], [74, 0.25], [73, 0.25], [74, 0.25],
    // G -> D (m.19)
    [71, 0.5], [74, 0.25], [73, 0.25], [71, 0.5], [69, 0.25], [67, 0.25],
    [69, 0.25], [67, 0.25], [66, 0.25], [67, 0.25], [69, 0.25], [71, 0.25], [73, 0.25], [74, 0.25],
    // G -> A (m.20)
    [71, 0.5], [74, 0.25], [73, 0.25], [74, 0.5], [73, 0.25], [71, 0.25],
    [73, 0.25], [74, 0.25], [76, 0.25], [74, 0.25], [73, 0.25], [74, 0.25], [71, 0.25], [73, 0.25],
  ];
  for (const [m, d] of c5) {
    push(m, d, d >= 0.5 ? 0.84 : 0.79);
  }

  // Cycle 6 + Coda (mm. 21-25, beats 80-100, mf -> p): Poised high-register cantabile & D-major close
  const c6: readonly [number, number, number][] = [
    [74, 1.5, 0.76], [78, 0.5, 0.73], [76, 1.5, 0.74], [73, 0.5, 0.71],
    [74, 1.5, 0.74], [71, 0.5, 0.70], [73, 1.5, 0.72], [69, 0.5, 0.68],
    [71, 1, 0.70], [79, 1, 0.74], [78, 1, 0.72], [74, 1, 0.69],
    [71, 1, 0.68], [76, 1, 0.70], [76, 1.5, 0.70], [73, 0.5, 0.65],
    [74, 4, 0.64],
  ];
  for (const [m, d, v] of c6) push(m, d, v);

  return rows;
}

const dynamics: DynamicEvent[] = [
  { beat: 0, marking: 'mp' },
  { beat: 16, marking: 'mf' },
  { beat: 48, marking: 'f' },
  { beat: 80, marking: 'mp' },
  { beat: 92, marking: 'p' },
];

export const pachelbelCanonViolinSong: ViolinSongDefinition = {
  id: 'pachelbel-canon-violin',
  slug: 'pachelbel-canon-violin',
  instrument: 'violin',
  violinCategory: 'classical',
  titleZh: 'D 大调卡农（小提琴独奏）',
  titleEn: 'Canon in D (Violin Solo)',
  composer: '约翰·帕赫贝尔 Johann Pachelbel',
  difficulty: 4,
  difficultyLabel: '4 级',
  bpm: 72,
  tempoMarking: 'Andante',
  timeSignature: { numerator: 4, denominator: 4 },
  keySignature: {
    tonic: 'D',
    mode: 'major',
    sharps: 2,
    labelZh: 'D 大调 (2♯)',
    labelEn: 'D Major (2♯)',
  },
  pickupBeats: 0,
  totalBeats: 100,
  description:
    '围绕经典的八和弦顽固低音循环层层递进，从静谧的二分音符长弓一路推展至八分与十六分音符华彩变奏。',
  detailedIntro:
    '帕赫贝尔约作于 1680 年代的《D 大调卡农与吉格》原本为三把小提琴与通奏低音而作，三把小提琴以严格卡农追逐同一系列变奏。本独奏谱提炼了最深入人心的六轮核心段落：由高音 F♯5 缓步下行的二分音符长音启幕，渐次过渡至四分音符抒情旋律与八分音符分解和弦，随后在第 13 小节迎来脍炙人口的十六分音符明快音流，横跨 D、A、E 三弦交织出清澈光泽，最终回归沉静的长音收束于 D 大调主音。',
  detailedIntroEn:
    'Composed around the 1680s for three violins and basso continuo, Johann Pachelbel’s Canon in D builds hypnotic momentum over an unchanging eight-chord harmonic cycle. This solo violin arrangement traces six progressive stages—from the tranquil descending half-note opening and quarter-note cantabile counterpoint through flowing eighth-note arpeggios into the iconic sixteenth-note variation spanning the D, A, and E strings—before settling into a serene D-major close.',
  techniqueFocus: [
    '二分音符慢长弓的弓速匀速控制与柔和换弓',
    '十六分音符段落中“八分音符接两十六分音符”的运弓比例',
    'D 大调三弦（D/A/E）快速级进过弦清晰度',
  ],
  practiceTips: [
    '前四小节二分音符每弓持续两拍，起弓时用指尖柔韧带动弓根，在弓尖换弓前略微放慢弓速以消除折返痕迹。',
    '第 13–20 小节的经典华彩段频繁出现“一八分 + 两十六分”节奏，八分音符带出音乐线条支点，两个十六分音符用手腕轻巧过渡。',
    'A5 高音（E 弦三指）是变奏高潮的音准核心，落指时保持手型框架稳定，并与 A4 空弦核对纯八度共鸣。',
  ],
  practiceTipsEn: [
    'Sustain the opening two-beat half notes with steady bow speed and supple finger cushion at the frog and tip for seamless bow changes.',
    'In the famous sixteenth-note variation (mm. 13–20), lean gently into each eighth-note melody anchor and let the following pair of sixteenths flow lightly from the wrist.',
    'Check finger 3 on the E string (A5) against the open A4 string so the high-register peaks ring cleanly in tune.',
  ],
  names: {
    officialZh: 'D 大调卡农',
    officialEn: 'Canon in D Major, P. 37',
    original: 'Kanon und Gigue in D-Dur',
    originalLang: 'German',
    catalogOpus: 'P. 37',
  },
  year: 'ca. 1680',
  eraOrStyle: '巴洛克古典名篇 · Baroque / Classical Canon',
  accentColor: '#10b981',
  notes: buildViolinNotes('vln-canon', buildPachelbelRows()),
  pedalEvents: [],
  dynamics,
};
