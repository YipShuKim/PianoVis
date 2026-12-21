import type { ViolinSongDefinition } from '../../../types/violin';
import { buildViolinNotes, type CompactViolinNote, type DynamicEvent } from '../scoreBuilder';

// Antonio Vivaldi — The Four Seasons: "Spring" (La Primavera), Op. 8 No. 1, RV 269 — I. Allegro
// E Major (4 sharps), 4/4 with 0.5-beat eighth-note pickup, 26 full measures + pickup = 104.5 beats.
function buildVivaldiSpringRows(): CompactViolinNote[] {
  const rows: CompactViolinNote[] = [];
  let b = 0;
  const push = (midi: number, dur: number, vel: number, acc?: 'sharp' | 'flat' | 'natural') => {
    rows.push([midi, b, dur, vel, undefined, acc]);
    b += dur;
  };

  // Helper for opening ritornello phrase A (3 measures = 12 beats, starting after 0.5 pickup already pushed)
  const pushRitornelloA = (vel: number) => {
    // m.1: G#5(0.5) G#5(0.5) G#5(0.5) F#5(0.25) E5(0.25) B5(1.5) B5(0.25) A5(0.25) = 4.0
    push(80, 0.5, vel); push(80, 0.5, vel); push(80, 0.5, vel); push(78, 0.25, vel - 0.03); push(76, 0.25, vel - 0.03);
    push(83, 1.5, vel + 0.04); push(83, 0.25, vel); push(81, 0.25, vel - 0.02);
    // m.2: same joyous call
    push(80, 0.5, vel); push(80, 0.5, vel); push(80, 0.5, vel); push(78, 0.25, vel - 0.03); push(76, 0.25, vel - 0.03);
    push(83, 1.5, vel + 0.04); push(83, 0.25, vel); push(81, 0.25, vel - 0.02);
    // m.3: G#5(0.5) A5(0.25) B5(0.25) A5(0.5) G#5(0.5) F#5(0.5) D#5(0.5) B4(0.5) + next pickup(0.5) = 4.0
    push(80, 0.5, vel); push(81, 0.25, vel); push(83, 0.25, vel + 0.02);
    push(81, 0.5, vel); push(80, 0.5, vel - 0.02); push(78, 0.5, vel - 0.02); push(75, 0.5, vel - 0.04); push(71, 0.5, vel - 0.04);
  };

  // Helper for ritornello phrase B (3 measures + cadential measure)
  const pushRitornelloB = (vel: number, finalMeasureNoteDur: number) => {
    // m.a (4.0 beats): G#5(0.5) F#5(0.25) E5(0.25) F#5(0.5) G#5(0.5) A5(0.5) G#5(1.0) E5(0.5)
    push(80, 0.5, vel); push(78, 0.25, vel - 0.02); push(76, 0.25, vel - 0.02);
    push(78, 0.5, vel); push(80, 0.5, vel + 0.02); push(81, 0.5, vel + 0.03); push(80, 1.0, vel); push(76, 0.5, vel - 0.02);
    // m.b (4.0 beats): repeat motif
    push(80, 0.5, vel); push(78, 0.25, vel - 0.02); push(76, 0.25, vel - 0.02);
    push(78, 0.5, vel); push(80, 0.5, vel + 0.02); push(81, 0.5, vel + 0.03); push(80, 1.0, vel); push(76, 0.5, vel - 0.02);
    // m.c (4.0 beats): A5(0.5) G#5(1.0) F#5(0.5) E5(0.5) D#5(0.5) E5(0.25) F#5(0.25) D#5(0.5)
    push(81, 0.5, vel + 0.03); push(80, 1.0, vel + 0.01);
    push(78, 0.5, vel); push(76, 0.5, vel - 0.01);
    push(75, 0.5, vel); push(76, 0.25, vel); push(78, 0.25, vel + 0.01);
    push(75, 0.5, vel - 0.01);
    // cadential E5
    push(76, finalMeasureNoteDur, vel + 0.02);
  };

  // Pickup (beat 0..0.5): E5 eighth note
  push(76, 0.5, 0.84);

  // Ritornello A forte (mm. 1-3) + echo pickup E5 (0.5) -> total 12.0 beats
  pushRitornelloA(0.86);
  push(76, 0.5, 0.58); // beat 12.0..12.5

  // Ritornello A piano echo (mm. 4-6) + Phrase B forte pickup E5 (0.5) -> total 12.0 beats
  pushRitornelloA(0.58);
  push(76, 0.5, 0.84); // beat 24.0..24.5

  // Ritornello B forte (mm. 7-10: 3 bars + 1.5-beat cadence + 0.5 echo pickup = 14 beats? Keep exact 4-bar alignment!)
  // Note: 3 bars (12 beats) + 3.5-beat E5 cadence + 0.5 pickup = 16.0 beats (4 full measures: mm. 7-10)!
  pushRitornelloB(0.85, 3.5);
  push(76, 0.5, 0.56); // beat 40.0..40.5

  // Ritornello B piano echo (mm. 11-14: 4 full measures, ending with 4.0-beat E5 so next downbeat is beat 56.5!)
  pushRitornelloB(0.56, 4.0);

  // === Solo Violin Episode I: "Canto degl'uccelli" (Song of the Birds, mm. 15-20, beats 56.5-80.5) ===
  // m.15: High repeated staccato bird-calls on B5(83) & E6(88)
  push(83, 0.5, 0.84); push(83, 0.5, 0.82); push(83, 0.5, 0.84); push(83, 0.5, 0.82);
  push(88, 0.5, 0.88); push(83, 0.5, 0.82); push(83, 0.25, 0.82); push(81, 0.25, 0.80); push(80, 0.25, 0.80); push(78, 0.25, 0.78);

  // m.16: Rapid birdsong trill figures on G#5-A5 and B5-C#6
  const trillGA: readonly number[] = [80, 81, 80, 81, 80, 81, 80, 78];
  for (const m of trillGA) push(m, 0.25, 0.80);
  const trillBC: readonly number[] = [83, 85, 83, 85, 83, 85, 83, 80];
  for (const m of trillBC) push(m, 0.25, 0.84);

  // m.17: Cascading solo arpeggios across E, A, D strings
  const arp1: readonly number[] = [88, 83, 80, 76, 83, 80, 76, 71, 80, 76, 71, 68, 76, 71, 68, 64];
  for (let i = 0; i < arp1.length; i++) push(arp1[i], 0.25, 0.82 + (i % 4 === 0 ? 0.04 : 0));

  // m.18: Answering bird-chirp leaps & high E6 flourish
  push(71, 0.5, 0.78); push(83, 0.5, 0.85); push(80, 0.5, 0.82); push(88, 0.5, 0.88);
  push(85, 0.25, 0.84); push(87, 0.25, 0.85); push(88, 0.5, 0.88);
  push(83, 0.25, 0.82); push(81, 0.25, 0.80); push(80, 0.25, 0.79); push(78, 0.25, 0.78);

  // === Episode II: "Scorrono i fonti" (Murmuring Streams, mm. 19-22, beats 72.5-88.5, mp -> mf) ===
  // Flowing slurred 16th-note water ripples in E major / B major
  const streamBars: readonly (readonly number[])[] = [
    [76, 78, 80, 78, 76, 78, 80, 78, 76, 78, 80, 78, 75, 76, 78, 75],
    [76, 78, 80, 78, 76, 78, 80, 78, 80, 81, 83, 81, 80, 78, 76, 75],
    [73, 75, 76, 75, 73, 75, 76, 75, 71, 73, 75, 73, 71, 75, 78, 80],
  ];
  for (const bar of streamBars) {
    for (const m of bar) push(m, 0.25, 0.65);
  }
  // m.22: Cadence on B4 dominant + 0.5 pickup into grand closing ritornello!
  push(78, 1.0, 0.72); push(75, 1.0, 0.72); push(71, 1.5, 0.75);
  push(76, 0.5, 0.88); // beat 88.0..88.5 pickup!

  // === Grand Closing Ritornello (mm. 23-26, beats 88.5-104.5, ff) ===
  pushRitornelloB(0.89, 4.0);

  return rows;
}

const dynamics: DynamicEvent[] = [
  { beat: 0, marking: 'f' },
  { beat: 12, marking: 'p' },
  { beat: 24, marking: 'f' },
  { beat: 40, marking: 'p' },
  { beat: 56.5, marking: 'f' },
  { beat: 72.5, marking: 'mp' },
  { beat: 88, marking: 'ff' },
];

export const vivaldiSpringViolinSong: ViolinSongDefinition = {
  id: 'vivaldi-spring-violin',
  slug: 'vivaldi-spring-violin',
  instrument: 'violin',
  violinCategory: 'baroque',
  titleZh: '《四季·春》第一乐章主题',
  titleEn: 'The Four Seasons: "Spring" I. Allegro, RV 269',
  composer: '安东尼奥·维瓦尔第 Antonio Vivaldi',
  difficulty: 6,
  difficultyLabel: '6 级',
  bpm: 106,
  tempoMarking: 'Allegro',
  timeSignature: { numerator: 4, denominator: 4 },
  keySignature: {
    tonic: 'E',
    mode: 'major',
    sharps: 4,
    labelZh: 'E 大调 (4♯)',
    labelEn: 'E Major (4♯)',
  },
  pickupBeats: 0.5,
  totalBeats: 104.5,
  description:
    '明媚的 E 大调巴洛克协奏曲经典，融合强弱阶梯回声主题、高音区欢快鸟鸣颤音华彩与潺潺泉水连弓波纹。',
  detailedIntro:
    '维瓦尔第于 1725 年出版在《和声与创意的尝试》（Op. 8）之首的《E 大调小提琴协奏曲“春”》（RV 269），是西方标题音乐最早的典范。维瓦尔第亲笔在总谱上方附有十四行诗：弱起八分音符引出欢欣雀跃的“春临大地”大合奏主题，每一次强奏（f）后紧随如山谷回响般的弱奏（p）阶梯对比；随后独奏小提琴以高音 E6 重复音、快速交替颤音与横跨三弦的琶音摹写“群鸟欢唱”，再化作柔顺连绵的十六分音符“微风泉涌”，最终在灿烂的合奏回归中收束。',
  detailedIntroEn:
    'Opening Antonio Vivaldi’s 1725 collection Il cimento dell’armonia e dell’inventione, Op. 8, "La Primavera" (RV 269) brings an Italian pastoral sonnet vividly to life on the violin. In bright four-sharp E major, the exuberant opening ritornello alternates bold forte statements with terraced piano echoes before giving way to the solo violin’s "Song of the Birds" high-register repeated calls, rapid trill figurations, and gently rippling sixteenth-note "Murmuring Streams."',
  techniqueFocus: [
    '巴洛克阶梯式强弱（f / p）弓段与贴弦点瞬间切换',
    'E 大调高音区（含 D♯5 / G♯5 / C♯6）指位精准度',
    '“鸟鸣”快速交替指颤音与“泉水”柔顺连弓对比',
  ],
  practiceTips: [
    '强奏主题置于中弓偏下、贴近琴码以获得挺拔音头；紧随其后的弱奏回声句顺势移至上半弓并靠近指板，拉开鲜明的空间层次。',
    'E 大调包含四个升号，注意 A 弦三指 D♯5 与 E 弦二指 G♯5 均需按在偏高位置，与空弦 E5 形成清亮导音倾向。',
    '第 19–21 小节“泉水”十六分音符波纹宜用连弓平稳带过，左手手指紧贴指板轻快起落，避免多余抬指造成节奏拖沓。',
  ],
  practiceTipsEn: [
    'Contrast the forte ritornello and its piano echo by shifting both bow region and sounding point—near the bridge in the middle bow for forte, floating near the fingerboard in the upper half for piano.',
    'Mind the four sharps of E major: place high finger 3 for D♯5 on the A string and high finger 2 for G♯5 on the E string so leading tones resolve brightly into open E5.',
    'Keep left-hand fingers close to the string during the slurred sixteenth-note "Murmuring Streams" episode (mm. 19–21) for effortless fluency.',
  ],
  names: {
    officialZh: 'E 大调小提琴协奏曲《春》第一乐章',
    officialEn: 'Violin Concerto in E Major "La Primavera", RV 269: I. Allegro',
    original: 'La Primavera, Op. 8 No. 1, RV 269',
    originalLang: 'Italian',
    catalogOpus: 'Op. 8 No. 1 / RV 269',
  },
  year: '1725',
  eraOrStyle: '巴洛克协奏曲 · Baroque Program Concerto',
  accentColor: '#22c55e',
  notes: buildViolinNotes('vln-spring', buildVivaldiSpringRows()),
  pedalEvents: [],
  dynamics,
};
