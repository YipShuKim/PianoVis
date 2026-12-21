import type { ViolinSongDefinition } from '../../../types/violin';
import { buildViolinNotes, type CompactViolinNote, type DynamicEvent } from '../scoreBuilder';

// Niccolò Paganini — Caprice No. 24 in A Minor, Op. 1 No. 24 (Tema quasi presto + Virtuoso Variations)
// A Minor (0 sharps), 2/4, 52 measures = 104 beats, spanning open G3 (55) to high E7 (100)!
function buildPaganini24Rows(): CompactViolinNote[] {
  const rows: CompactViolinNote[] = [];

  const pushAt = (
    beat: number,
    midi: number,
    dur: number,
    vel: number,
    acc?: 'sharp' | 'flat' | 'natural',
  ) => {
    rows.push([midi, beat, dur, vel, undefined, acc]);
  };

  let barStart = 0;

  // Helper for crisp Tema motif bar: Beat 1 eighth (0.5) + eighth rest (0.5) + Beat 2 four sixteenths (4 * 0.25)
  const pushTemaMotifBar = (
    downbeatMidi: number,
    s1: [number, ('sharp' | 'flat' | 'natural')?],
    s2: [number, ('sharp' | 'flat' | 'natural')?],
    s3: [number, ('sharp' | 'flat' | 'natural')?],
    s4: [number, ('sharp' | 'flat' | 'natural')?],
    vel: number,
    downbeatAcc?: 'sharp' | 'flat' | 'natural',
  ) => {
    pushAt(barStart, downbeatMidi, 0.5, Math.min(0.95, vel + 0.05), downbeatAcc);
    pushAt(barStart + 1.0, s1[0], 0.25, vel, s1[1]);
    pushAt(barStart + 1.25, s2[0], 0.25, vel - 0.02, s2[1]);
    pushAt(barStart + 1.5, s3[0], 0.25, vel, s3[1]);
    pushAt(barStart + 1.75, s4[0], 0.25, vel - 0.02, s4[1]);
    barStart += 2.0;
  };

  // === TEMA: Quasi Presto (mm. 1-24, beats 0-48) ===
  // Section A (4 bars x 2 repeats = 8 bars: mm. 1-8)
  for (let rep = 0; rep < 2; rep++) {
    const v = rep === 0 ? 0.80 : 0.68; // crisp repeat contrast!
    // m.1: A4 | A4-C5-B4-A4
    pushTemaMotifBar(69, [69], [72], [71], [69], v);
    // m.2: E5 | E4-G#4-F#4-E4
    pushTemaMotifBar(76, [64], [68, 'sharp'], [66, 'sharp'], [64], v);
    // m.3: A4 | A4-C5-B4-A4
    pushTemaMotifBar(69, [69], [72], [71], [69], v);
    // m.4: E5(1.0) -> E4(1.0) on first time, E5(1.0) -> A4(1.0) on repeat
    pushAt(barStart, 76, 1.0, v + 0.05);
    pushAt(barStart + 1.0, rep === 0 ? 64 : 69, 1.0, v);
    barStart += 2.0;
  }

  // Section B (8 bars x 2 repeats = 16 bars: mm. 9-24)
  for (let rep = 0; rep < 2; rep++) {
    const v = rep === 0 ? 0.86 : 0.78;
    // B1 (A7 -> Dm): A5 | A5-Bb5-A5-G5
    pushTemaMotifBar(81, [81], [82, 'flat'], [81], [79], v);
    // B2 (Dm): F5 | D5-F5-E5-D5
    pushTemaMotifBar(77, [74], [77], [76], [74], v);
    // B3 (G7 -> C): G5 | G5-A5-G5-F5
    pushTemaMotifBar(79, [79], [81], [79], [77, 'natural'], v);
    // B4 (C): E5 | C5-E5-D5-C5
    pushTemaMotifBar(76, [72], [76], [74], [72], v);
    // B5 (Bm7b5/Bb -> E): F5 | B4-D5-C5-B4
    pushTemaMotifBar(77, [71], [74], [72], [71], v);
    // B6 (Am): E5 | A4-C5-B4-A4
    pushTemaMotifBar(76, [69], [72], [71], [69], v);
    // B7 (Iconic French+6 -> E7): F4(0.75) D#5(0.25) | E4(0.25) E5(0.25) D5(0.25) B4(0.25)
    pushAt(barStart, 65, 0.75, v + 0.06);
    pushAt(barStart + 0.75, 75, 0.25, v + 0.05, 'sharp');
    pushAt(barStart + 1.0, 64, 0.25, v + 0.02);
    pushAt(barStart + 1.25, 76, 0.25, v + 0.05);
    pushAt(barStart + 1.5, 74, 0.25, v + 0.02, 'natural');
    pushAt(barStart + 1.75, 71, 0.25, v + 0.01);
    barStart += 2.0;
    // B8 (Am): A4(1.0) -> A5(1.0)
    pushAt(barStart, 69, 1.0, v + 0.06);
    pushAt(barStart + 1.0, 81, 1.0, v + 0.04);
    barStart += 2.0;
  }

  // === VARIATION I: Flying Three-Octave Arpeggio Spiccato (mm. 25-36, beats 48-72) ===
  const arpBars: readonly (readonly [number, ('sharp' | 'flat' | 'natural')?][])[] = [
    // m.25 (Am: A3 -> A6 sweep!)
    [[57],[60],[64],[69], [72],[76],[81],[84]],
    // m.26 (E7: G#6 -> E3/G#3 descent to G#3=56)
    [[88],[83],[80,'sharp'],[76], [71],[68,'sharp'],[64],[56,'sharp']],
    // m.27 (Am)
    [[57],[64],[69],[72], [76],[81],[84],[88]],
    // m.28 (E7 -> Am)
    [[92,'sharp'],[88],[83],[80,'sharp'], [76],[71],[68,'sharp'],[64]],
    // m.29 (A7 -> Dm, with C#5/C#6 & Bb)
    [[57],[61,'sharp'],[64],[69], [73,'sharp'],[76],[81],[85,'sharp']],
    // m.30 (Dm)
    [[86],[81],[77,'natural'],[74], [69],[65],[62],[57]],
    // m.31 (G7: G3=55 open G string up to F6=89!)
    [[55],[59],[62],[67], [71],[74],[79],[89]],
    // m.32 (C major)
    [[88],[84],[79],[76], [72],[67],[64],[60]],
    // m.33 (Dm7 / Bdim7)
    [[59],[62],[65],[71], [74],[77],[83],[86]],
    // m.34 (Am/E)
    [[84],[81],[76],[72], [69],[64],[60],[57]],
    // m.35 (Fr+6 -> E7 blazing sweep)
    [[65],[69],[71],[75,'sharp'], [76],[80,'sharp'],[83],[88]],
    // m.36 (Am arrival)
    [[81],[76],[72],[69], [64],[60],[57],[69]],
  ];

  for (const bar of arpBars) {
    for (let i = 0; i < bar.length; i++) {
      const [m, acc] = bar[i];
      pushAt(barStart + i * 0.25, m, 0.25, 0.84 + (i % 4 === 0 ? 0.05 : 0), acc);
    }
    barStart += 2.0;
  }

  // === VARIATION II & FINALE: Virtuoso Scales, Octave Leaps & High E7 Climax (mm. 37-52, beats 72-104) ===
  const finaleBars: readonly (readonly [number, ('sharp' | 'flat' | 'natural')?][])[] = [
    // m.37: Wide tenth/octave bariolage leaps on A minor
    [[69],[81],[72],[84], [71],[83],[69],[81]],
    // m.38: E7 leaps
    [[68,'sharp'],[80,'sharp'],[71],[83], [64],[76],[68,'sharp'],[80,'sharp']],
    // m.39: Chromatic/harmonic A-minor rocket scale from A3(57) to A5(81)
    [[57],[59],[60],[62], [64],[65],[68,'sharp'],[69]],
    // m.40: Continuing rocket from B4(71) to E6(88)
    [[71],[72],[74],[76], [77],[80,'sharp'],[81],[88]],
    // m.41: High-position A7 -> Dm brilliance (A5..A6)
    [[81],[85,'sharp'],[88],[93], [91],[88],[85,'sharp'],[81]],
    // m.42: Dm cascade
    [[89],[86],[81],[77], [86],[81],[77],[74]],
    // m.43: G7 cascade
    [[86],[83],[79],[74], [83],[79],[74],[71]],
    // m.44: C major -> E7
    [[84],[79],[76],[72], [80,'sharp'],[76],[71],[68,'sharp']],
    // m.45: Ascent into stratosphere (A5 -> A6 -> C7=96!)
    [[69],[72],[76],[81], [84],[88],[93],[96]],
    // m.46: Stratospheric E7 (midi 100!) peak descending through E7 dominant!
    [[95],[96],[98],[100], [95],[92,'sharp'],[88],[83]],
    // m.47: Cascading A-harmonic-minor brilliance
    [[84],[81],[80,'sharp'],[81], [76],[72],[71],[69]],
    // m.48: E7 dominant trill-like fire
    [[68,'sharp'],[76],[71],[76], [68,'sharp'],[76],[64],[76]],
    // m.49: Grand A-major Picardy / A-minor finale sweep (Paganini's famous bright finale flourish!)
    [[57],[64],[69],[72], [76],[81],[84],[88]],
    // m.50: Second sweep reaching high A6 (93)
    [[81],[84],[88],[93], [88],[84],[81],[76]],
  ];

  for (const bar of finaleBars) {
    for (let i = 0; i < bar.length; i++) {
      const [m, acc] = bar[i];
      pushAt(barStart + i * 0.25, m, 0.25, 0.88 + (i % 4 === 0 ? 0.05 : 0), acc);
    }
    barStart += 2.0;
  }

  // m.51: Decisive dominant-tonic cadential strikes: E5(0.5) E6(0.5) E5(0.5) G#5(0.5)
  pushAt(barStart, 76, 0.5, 0.92);
  pushAt(barStart + 0.5, 88, 0.5, 0.94);
  pushAt(barStart + 1.0, 76, 0.5, 0.91);
  pushAt(barStart + 1.5, 80, 0.5, 0.93, 'sharp');
  barStart += 2.0;

  // m.52: Final triumphant A5 (2.0 beats -> total 104.0 beats)
  pushAt(barStart, 81, 2.0, 0.96);

  return rows;
}

const dynamics: DynamicEvent[] = [
  { beat: 0, marking: 'f' },
  { beat: 8, marking: 'mp' },
  { beat: 16, marking: 'f' },
  { beat: 32, marking: 'mf' },
  { beat: 48, marking: 'f' },
  { beat: 72, marking: 'ff' },
];

export const paganiniCaprice24ViolinSong: ViolinSongDefinition = {
  id: 'paganini-caprice-24-violin',
  slug: 'paganini-caprice-24-violin',
  instrument: 'violin',
  violinCategory: 'virtuoso',
  titleZh: '第 24 号随想曲主题与变奏',
  titleEn: 'Caprice No. 24 in A Minor, Op. 1 No. 24',
  composer: '尼科罗·帕格尼尼 Niccolò Paganini',
  difficulty: 10,
  difficultyLabel: '10 级',
  bpm: 108,
  tempoMarking: 'Quasi presto',
  timeSignature: { numerator: 2, denominator: 4 },
  keySignature: {
    tonic: 'A',
    mode: 'minor',
    sharps: 0,
    labelZh: 'a 小调',
    labelEn: 'A Minor',
  },
  pickupBeats: 0,
  totalBeats: 104,
  description:
    '小提琴炫技文献的终极图腾：棱角分明的 a 小调急板主题，接续横跨四根弦的三八度飞跃琶音与直冲极高音 E7 的音阶华彩。',
  detailedIntro:
    '帕格尼尼《24 首无伴奏小提琴随想曲》（Op. 1，1820 年出版）的压轴之作《a 小调第 24 号随想曲》，不仅浓缩了小提琴技艺的极限可能，其干脆利落的 2/4 拍主题更激发了李斯特、勃拉姆斯、拉赫玛尼诺夫与卢托斯瓦夫斯基等大师创作传世变奏曲。本谱先完整呈现原版 24 小节主题（含标志性的法国增六和弦 F4–D♯5 戏剧性解决），随即展开横跨 G3 空弦至高把位的三八度飞跳琶音变奏，以及八度大跳与和声小调疾驰音阶构成的炫技终曲，在第 46 小节一举触及小提琴指板极高音 E7（MIDI 100）。',
  detailedIntroEn:
    'Crowning Niccolò Paganini’s 24 Caprices for Solo Violin, Op. 1 (published 1820), Caprice No. 24 in A minor is the ultimate touchstone of violin virtuosity and one of music history’s most famous themes. This edition presents the complete 24-measure Quasi presto theme—complete with repeats and its dramatic French augmented-sixth cadence (F4–D♯5)—followed by three-octave flying-spiccato arpeggios from open G3 and blazing octave/harmonic-minor scalar fireworks culminating at stratospheric high E7 (MIDI 100).',
  techniqueFocus: [
    '主题八分音符断奏与四十六分音符跳弓（Spiccato）的弓段精准复位',
    '横跨 G3 至 E7 全音域的三八度琶音高速换把与过弦',
    '法国增六和弦（F♮4–D♯5）与和声小调增二度（F♮–G♯）指距定位',
  ],
  practiceTips: [
    '主题每小节第一拍短促八分音符后留有半拍呼吸：利用这半拍将琴弓轻巧提回中弓平衡点，为第二拍四个颗粒分明的十六分音符蓄力。',
    '第 25–36 小节的三八度大琶音变奏需让左手大拇指随手掌提前松弛滑移，利用空弦或一指支点完成一气呵成的跨把衔接。',
    '第 45–46 小节冲上 C7 至 E7 极高把位时，手指指尖间距缩至极窄，需依靠清晰的听觉预判与轻灵迅捷的贴码弓速确保穿透力。',
  ],
  practiceTipsEn: [
    'Use the eighth-note rest on the upbeat of beat 1 in the Tema to rebound lightly to the bow’s balance point before launching the four crisp sixteenth notes.',
    'In the three-octave arpeggio variation (mm. 25–36), release left-thumb tension ahead of every shift so the hand glides smoothly from first position up to fifth and seventh positions.',
    'Above C7 up to high E7 (mm. 45–46), semitone spacing becomes razor-thin—keep finger pressure light and draw a fast, focused bow close to the bridge.',
  ],
  names: {
    officialZh: 'a 小调第 24 号随想曲',
    officialEn: 'Caprice No. 24 in A Minor, Op. 1 No. 24',
    original: 'Capriccio n. 24 in la minore, Op. 1',
    originalLang: 'Italian',
    catalogOpus: 'Op. 1 No. 24',
  },
  year: 'ca. 1807 / 1820',
  eraOrStyle: '浪漫派无伴奏炫技巅峰 · Virtuoso Caprice',
  accentColor: '#ef4444',
  notes: buildViolinNotes('vln-pag24', buildPaganini24Rows()),
  pedalEvents: [],
  dynamics,
};
