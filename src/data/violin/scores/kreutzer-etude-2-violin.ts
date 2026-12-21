import type { ViolinSongDefinition } from '../../../types/violin';
import { buildViolinNotes, type CompactViolinNote, type DynamicEvent } from '../scoreBuilder';

// Rodolphe Kreutzer — 42 Études ou Caprices, No. 2 in C Major (28 measures = 112 beats)
// Continuous 16th-note bowing & string-crossing study spanning G3(55) to E6(88).
const KREUTZER_MEASURES: readonly (readonly [midi: number, acc?: 'sharp' | 'flat' | 'natural'][])[] = [
  // m.1 (C major tonic opening)
  [[60],[64],[67],[72], [71],[67],[65],[62], [64],[67],[72],[76], [74],[71],[67],[65]],
  // m.2 (C -> G7 -> C)
  [[64],[72],[71],[69], [67],[76],[74],[72], [71],[74],[79],[77], [76],[74],[72],[71]],
  // m.3 (F major / Dm7 subdominant expansion)
  [[69],[72],[77],[76], [74],[72],[71],[69], [67],[71],[74],[77], [76],[72],[67],[64]],
  // m.4 (G major secondary dominant with F#4/F#5)
  [[62],[66,'sharp'],[69],[74], [72],[69],[66,'sharp'],[62], [67],[71],[74],[79], [78,'sharp'],[76],[74],[72]],
  // m.5 (G major cascade across all 4 strings down to G3=55)
  [[71],[74],[67],[71], [62],[67],[59],[62], [55],[59],[62],[67], [71],[74],[79],[77,'natural']],
  // m.6 (Returning to C major)
  [[76],[72],[67],[76], [74],[71],[67],[74], [72],[69],[64],[72], [71],[67],[62],[65]],
  // m.7 (Sequential ascending broken thirds in C major)
  [[64],[67],[65],[69], [67],[71],[69],[72], [71],[74],[72],[76], [74],[77],[76],[79]],
  // m.8 (High C6 peak -> G dominant half cadence)
  [[84],[79],[76],[72], [74],[79],[76],[72], [71],[74],[67],[71], [62],[67],[65],[62]],

  // m.9 (A minor modulation with G#4/G#5)
  [[60],[64],[69],[72], [71],[68,'sharp'],[64],[71], [69],[72],[76],[81], [80,'sharp'],[76],[72],[71]],
  // m.10 (D minor -> E7)
  [[69],[74],[77],[81], [79],[77],[76],[74], [72],[76],[80,'sharp'],[83], [81],[76],[72],[69]],
  // m.11 (E7 bariolage-like string crossings)
  [[68,'sharp'],[76],[71],[76], [64],[76],[68,'sharp'],[76], [69],[76],[72],[76], [71],[76],[68,'sharp'],[76]],
  // m.12 (A minor cadence & descend to low register)
  [[69],[76],[72],[69], [64],[69],[60],[64], [57],[60],[64],[69], [72],[76],[74],[72]],

  // m.13 (F major warm lyrical modulation with Bb4=70 / Bb5=82)
  [[65],[69],[72],[77], [76],[72],[70,'flat'],[67], [65],[69],[72],[81], [79],[76],[72],[70,'flat']],
  // m.14 (Bb major -> Gm -> C7)
  [[69],[72],[77],[76], [74],[70,'flat'],[67],[74], [72],[69],[65],[72], [70,'flat'],[67],[64],[67]],
  // m.15 (F major sweeping arpeggio up to D6/C6)
  [[65],[69],[72],[77], [81],[77],[72],[69], [67],[70,'flat'],[76],[79], [84],[79],[76],[70,'flat']],
  // m.16 (F major -> G7 pivot with B natural)
  [[69],[77],[72],[69], [65],[69],[72],[76], [74],[71,'natural'],[67],[74], [77],[74],[71],[67]],

  // m.17 (Recapitulation in C major — vigorous detached string crossings)
  [[60],[64],[67],[72], [76],[72],[67],[64], [62],[65],[71],[74], [77],[74],[71],[65]],
  // m.18 (E minor / A minor sequence)
  [[64],[67],[71],[76], [79],[76],[71],[67], [64],[69],[72],[76], [81],[76],[72],[69]],
  // m.19 (D7 -> G7 bright climb)
  [[66,'sharp'],[69],[72],[78,'sharp'], [81],[78,'sharp'],[72],[69], [67],[71],[74],[79], [83],[79],[74],[71]],
  // m.20 (C major upper-position brilliance up to E6=88)
  [[72],[76],[79],[84], [88],[84],[79],[76], [77],[81],[84],[86], [84],[81],[77],[74]],

  // m.21 (Descending sequential waves across E, A, D, G strings)
  [[76],[79],[76],[72], [74],[77],[74],[71], [72],[76],[72],[69], [71],[74],[71],[67]],
  // m.22
  [[69],[72],[69],[65], [67],[71],[67],[64], [65],[69],[65],[62], [64],[67],[64],[60]],
  // m.23 (Low G-string resonant foundation climbing back up)
  [[59],[62],[67],[71], [74],[71],[67],[62], [55],[59],[62],[67], [71],[74],[77],[79]],
  // m.24 (C major tonic pedal brilliance)
  [[84],[79],[76],[79], [84],[79],[76],[79], [81],[77],[72],[77], [81],[77],[72],[77]],
  // m.25 (G7 dominant tension)
  [[79],[74],[71],[74], [79],[74],[71],[74], [77],[71],[67],[71], [77],[71],[67],[65]],
  // m.26 (Grand C-major 3-octave arpeggio sweep G3 -> E6)
  [[64],[60],[55],[60], [64],[67],[72],[76], [79],[84],[88],[84], [79],[76],[72],[67]],
  // m.27 (Cadential trill-like neighbor figure)
  [[69],[77],[76],[74], [72],[76],[74],[72], [71],[74],[79],[77], [76],[74],[71],[74]],
];

function buildKreutzerRows(): CompactViolinNote[] {
  const rows: CompactViolinNote[] = [];
  let cursor = 0;

  for (let m = 0; m < KREUTZER_MEASURES.length; m++) {
    const bar = KREUTZER_MEASURES[m];
    const baseVel = m >= 12 && m < 16 ? 0.66 : m >= 16 ? 0.82 : 0.76;
    for (let i = 0; i < bar.length; i++) {
      const [midi, acc] = bar[i];
      const beatAccent = i % 4 === 0 ? 0.04 : 0;
      rows.push([midi, cursor, 0.25, Math.min(0.92, baseVel + beatAccent), undefined, acc]);
      cursor += 0.25;
    }
  }

  // m.28 (Final decisive C-major cadence: C5 quarter, G4 quarter, C5 half = 4 beats -> total 112 beats)
  rows.push([72, cursor, 1, 0.88]);
  rows.push([67, cursor + 1, 1, 0.84]);
  rows.push([72, cursor + 2, 2, 0.90]);

  return rows;
}

const dynamics: DynamicEvent[] = [
  { beat: 0, marking: 'mf' },
  { beat: 24, marking: 'f' },
  { beat: 32, marking: 'mf' },
  { beat: 48, marking: 'p' },
  { beat: 64, marking: 'f' },
  { beat: 96, marking: 'ff' },
];

export const kreutzerEtude2ViolinSong: ViolinSongDefinition = {
  id: 'kreutzer-etude-2-violin',
  slug: 'kreutzer-etude-2-violin',
  instrument: 'violin',
  violinCategory: 'etude',
  titleZh: '克莱采尔 C 大调练习曲（第 2 首）',
  titleEn: 'Étude No. 2 in C Major (42 Studies)',
  composer: '罗道夫·克莱采尔 Rodolphe Kreutzer',
  difficulty: 5,
  difficultyLabel: '5 级',
  bpm: 100,
  tempoMarking: 'Allegro moderato',
  timeSignature: { numerator: 4, denominator: 4 },
  keySignature: {
    tonic: 'C',
    mode: 'major',
    sharps: 0,
    labelZh: 'C 大调',
    labelEn: 'C Major',
  },
  pickupBeats: 0,
  totalBeats: 112,
  description:
    '《克莱采尔 42 首小提琴练习曲》最负盛名的右手运弓基石之作，以绵延不绝的十六分音符锤炼分弓均匀度与四弦换弦控制。',
  detailedIntro:
    '罗道夫·克莱采尔于 1796 年出版的《42 首练习曲或随想曲》被誉为小提琴教学的“圣经”（贝多芬曾将著名的《第九小提琴奏鸣曲》题献给他），其中第 2 首 C 大调更是每位小提琴学习者打磨右手基本功的必经之路。全曲由均衡推进的十六分音符构成，横跨 G3 空弦至高把位 E6，依次经历 C 大调主和弦分解、G 大调属调扩展、a 小调跨弦音型与 F 大调柔美转调，既可练习中上半弓饱满分弓，也是检验两连一分、四连弓等数十种经典变奏弓法的试金石。',
  detailedIntroEn:
    'Published in 1796 by French violinist Rodolphe Kreutzer—dedicatee of Beethoven’s "Kreutzer" Sonata—the 42 Études ou Caprices form the bedrock of modern conservatory violin study, and Étude No. 2 in C major is its most celebrated bowing laboratory. Unfolding in an unbroken stream of sixteenth notes from open G3 up to high E6 across C major, G major, A minor, and F major, it builds effortless forearm détaché, clean string crossings, and even tone across all four strings.',
  techniqueFocus: [
    '上半弓与中弓均匀分弓（Détaché）颗粒感',
    '四根琴弦大跨度琶音换弦时的平面顺滑过渡',
    '第一把位至第三、五把位 C 大调纯净音准',
  ],
  practiceTips: [
    '先以中上半弓平稳分弓练习，小臂自然开合，手腕保持柔性跟随，确保每拍四个十六分音符音量与时值完全均等。',
    '第 5、23、26 小节横跨 G、D、A、E 四根弦的大琶音中，右臂按弧线轨迹连续升降，避免阶梯式生硬折角。',
    'C 大调无升降号却最考验音准：多利用 G3、D4、A4、E5 空弦共鸣校验手指按音的纯五度与纯八度协和度。',
  ],
  practiceTipsEn: [
    'Practice first with smooth forearm détaché in the upper-middle bow, keeping all four sixteenth notes per beat equal in weight and length.',
    'During the four-string arpeggio sweeps (mm. 5, 23, 26), guide your right elbow along a continuous arc rather than jerky step-changes.',
    'Use sympathetic resonance against open G3, D4, A4, and E5 strings to check pure intonation in C major, especially when ascending to C6 and E6.',
  ],
  names: {
    officialZh: '克莱采尔小提琴练习曲第 2 首',
    officialEn: 'Étude No. 2 in C Major (42 Études ou Caprices)',
    original: '42 Études ou Caprices, No. 2',
    originalLang: 'French',
  },
  year: '1796',
  eraOrStyle: '法国古典学派练习曲 · French Violin School Etude',
  accentColor: '#06b6d4',
  notes: buildViolinNotes('vln-kreutzer2', buildKreutzerRows()),
  pedalEvents: [],
  dynamics,
};
