import type { ViolinSongDefinition } from '../../../types/violin';
import { buildViolinNotes, type CompactViolinNote, type DynamicEvent } from '../scoreBuilder';

// J. S. Bach — Partita No. 3 in E Major for Solo Violin, BWV 1006: I. Preludio
// E Major (4 sharps), 3/4 with 2.5-beat opening cascade (10 sixteenths), 34 full measures + pickup = 104.5 beats.
const PRELUDIO_PICKUP: readonly [number, ('sharp' | 'flat' | 'natural')?][] = [
  // Authentic Bach BWV 1006 opening 10-sixteenth cascade: E6-D#6-E6-B5-G#5-B5-E5-D#5-E5-B4
  [88], [87], [88], [83], [80], [83], [76], [75], [76], [71],
];

const PRELUDIO_BARS: readonly (readonly [number, ('sharp' | 'flat' | 'natural')?][])[] = [
  // m.1 (f): E-major full arpeggio sweep from G#4/E4 back up to E6
  [[68],[71],[64],[68], [71],[76],[80],[83], [88],[83],[80],[83]],
  // m.2 (p echo): Exact Baroque echo repeat!
  [[68],[71],[64],[68], [71],[76],[80],[83], [88],[83],[80],[83]],
  // m.3 (f): Subdominant A-major cascade over E pedal (C#6-A5-E5...)
  [[85],[88],[81],[85], [76],[81],[73],[76], [69],[73],[76],[81]],
  // m.4 (p echo)
  [[85],[88],[81],[85], [76],[81],[73],[76], [69],[73],[76],[81]],
  // m.5 (f): Dominant seventh over E pedal (D#6-B5-F#5-A5...)
  [[87],[88],[83],[87], [78],[83],[75],[78], [71],[75],[78],[81]],
  // m.6 (p echo)
  [[87],[88],[83],[87], [78],[83],[75],[78], [71],[75],[78],[81]],
  // m.7 (f): E-major resolution & scalar sprint
  [[80],[83],[88],[87], [85],[83],[81],[80], [78],[76],[75],[73]],
  // m.8: B-major dominant arrival
  [[71],[75],[78],[83], [87],[83],[78],[75], [71],[78],[75],[71]],

  // === Famous Bariolage Episode I across open E5(76), A string, and D string (mm. 9-16) ===
  // m.9 (f): Iconic Bach bariolage alternating stopped A-string G#5(80)/A5(81)/F#5(78) with open E5(76)!
  [[80],[76],[76],[80], [81],[76],[76],[81], [80],[76],[76],[80]],
  // m.10
  [[78],[76],[76],[78], [80],[76],[76],[80], [78],[76],[76],[78]],
  // m.11: Alternating 16th bariolage wave
  [[80],[76],[81],[76], [78],[76],[80],[76], [75],[76],[78],[76]],
  // m.12
  [[73],[76],[75],[76], [71],[76],[73],[76], [68],[76],[71],[76]],
  // m.13 (p echo bariolage)
  [[80],[76],[76],[80], [81],[76],[76],[81], [80],[76],[76],[80]],
  // m.14
  [[78],[76],[76],[78], [80],[76],[76],[80], [78],[76],[76],[78]],
  // m.15 (cresc -> f): Rising harmonic tension with A#5 (82) modulating toward B major!
  [[80],[76],[82,'sharp'],[76], [83],[76],[85],[76], [82,'sharp'],[76],[83],[76]],
  // m.16: B-major secondary dominant arrival with A#5
  [[78],[82,'sharp'],[85],[82,'sharp'], [78],[75],[73],[70,'sharp'], [71],[75],[78],[83]],

  // === Sequential Modulating Episode through C# minor & F# minor (mm. 17-24) ===
  // m.17: B major bright scalar cascade
  [[83],[82,'sharp'],[83],[78], [75],[78],[71],[70,'sharp'], [71],[66],[63],[66]],
  // m.18: B major sweep back up
  [[71],[75],[78],[83], [87],[85],[83],[81,'natural'], [80],[78],[76],[75]],
  // m.19: C# minor dramatic turn with B#4 (72 -> C♮5 enharmonic / B# leading to C#5=73!)
  [[73],[76],[80],[85], [84,'sharp'],[85],[80],[76], [73],[72,'natural'],[73],[68]],
  // m.20: F# minor response
  [[69],[73],[78],[81], [80],[81],[78],[73], [69],[68],[69],[66]],
  // m.21: Circle-of-fifths sequence (B7 -> E)
  [[68],[71],[75],[80], [78],[80],[75],[71], [68],[66],[68],[64]],
  // m.22: A major -> D#dim7
  [[69],[73],[76],[81], [80],[78],[76],[75], [81],[78],[75],[72,'natural']],
  // m.23: G#7 dominant of C# minor (with B#4 / Fx -> G#)
  [[73],[77,'sharp'],[80],[85], [83],[80],[77,'sharp'],[73], [68],[73],[77,'sharp'],[80]],
  // m.24: C# minor -> B7 pivot back to home E major!
  [[81],[78],[73],[69], [75,'sharp'],[78],[81],[83], [80],[78],[76],[75]],

  // === Bariolage II & Brilliant E-Major Finale Climb (mm. 25-33) ===
  // m.25: Open-A4 (69) & E5 (76) double-pedal cross-string sparkle
  [[76],[69],[73],[69], [76],[69],[81],[69], [80],[69],[76],[69]],
  // m.26
  [[78],[71],[75],[71], [78],[71],[83],[71], [81],[71],[78],[71]],
  // m.27: Returning to E5 bariolage climbing toward high G#6 (92)!
  [[80],[76],[83],[76], [85],[76],[87],[76], [88],[76],[90],[76]],
  // m.28: High G#6 (92) & E6 (88) virtuosic peak!
  [[92],[88],[83],[88], [90],[87],[83],[87], [88],[83],[80],[76]],
  // m.29: Sweeping three-octave E-major wave across all four strings (down to G#3=56 / E4=64)
  [[75],[78],[71],[75], [68],[71],[64],[68], [59],[64],[68],[71]],
  // m.30: Rising uninterrupted from E4 to E6
  [[64],[68],[71],[75], [76],[78],[80],[81], [83],[85],[87],[88]],
  // m.31: Subdominant-dominant cadential flourish
  [[85],[81],[76],[81], [83],[80],[76],[80], [81],[78],[75],[78]],
  // m.32: Virtuosic penultimate dominant pedal over B4/B5
  [[80],[76],[71],[76], [78],[75],[71],[75], [76],[75],[78],[75]],
  // m.33: Brilliant ascending E-major scale into the final downbeat!
  [[64],[66],[68],[69], [71],[73],[75],[76], [78],[80],[83],[87]],
];

function buildPartita3Rows(): CompactViolinNote[] {
  const rows: CompactViolinNote[] = [];
  let b = 0;

  for (let i = 0; i < PRELUDIO_PICKUP.length; i++) {
    const [m, acc] = PRELUDIO_PICKUP[i];
    rows.push([m, b, 0.25, i === 0 ? 0.88 : 0.83, undefined, acc]);
    b += 0.25;
  }

  const echoBars = new Set([1, 3, 5, 12, 13]);
  for (let barIdx = 0; barIdx < PRELUDIO_BARS.length; barIdx++) {
    const bar = PRELUDIO_BARS[barIdx];
    const isEcho = echoBars.has(barIdx);
    const baseVel = isEcho ? 0.58 : barIdx >= 26 ? 0.87 : 0.82;
    for (let i = 0; i < bar.length; i++) {
      const [m, acc] = bar[i];
      const accent = i % 4 === 0 ? 0.04 : 0;
      rows.push([m, b, 0.25, Math.min(0.95, baseVel + accent), undefined, acc]);
      b += 0.25;
    }
  }

  // m.34: Radiant 3-beat high E6 / E5 final resolution (3.0 beats -> total 104.5 beats)
  rows.push([88, b, 3.0, 0.94]);

  return rows;
}

const dynamics: DynamicEvent[] = [
  { beat: 0, marking: 'f' },
  { beat: 5.5, marking: 'p' },
  { beat: 8.5, marking: 'f' },
  { beat: 11.5, marking: 'p' },
  { beat: 14.5, marking: 'f' },
  { beat: 17.5, marking: 'p' },
  { beat: 20.5, marking: 'f' },
  { beat: 38.5, marking: 'p' },
  { beat: 44.5, marking: 'f' },
  { beat: 80.5, marking: 'ff' },
];

export const bachPartita3PreludioViolinSong: ViolinSongDefinition = {
  id: 'bach-partita-3-preludio-violin',
  slug: 'bach-partita-3-preludio-violin',
  instrument: 'violin',
  violinCategory: 'virtuoso',
  titleZh: 'E 大调无伴奏帕蒂塔：前奏曲',
  titleEn: 'Partita No. 3 in E Major: I. Preludio, BWV 1006',
  composer: '约翰·塞巴斯蒂安·巴赫 J. S. Bach',
  difficulty: 8,
  difficultyLabel: '8 级',
  bpm: 124,
  tempoMarking: 'Allegro',
  timeSignature: { numerator: 3, denominator: 4 },
  keySignature: {
    tonic: 'E',
    mode: 'major',
    sharps: 4,
    labelZh: 'E 大调 (4♯)',
    labelEn: 'E Major (4♯)',
  },
  pickupBeats: 2.5,
  totalBeats: 104.5,
  description:
    '巴赫无伴奏小提琴组曲中最灿烂辉煌的永动乐章，以 E5 空弦交替跨弦（Bariolage）在单声部线条中织出立体管风琴音响。',
  detailedIntro:
    '完稿于 1720 年科滕时期的《E 大调第三无伴奏小提琴帕蒂塔》（BWV 1006）第一乐章《前奏曲》，是巴赫在单把小提琴上构筑多声部幻象的巅峰杰作（巴赫本人后来甚至为其加上铜管与定音鼓改编为第 29 号康塔塔序曲）。全曲自 E6 高音倾泻而下的十个十六分音符起句，一气呵成毫不间断：除巴洛克标志性的强弱回声对答外，第 9 小节起登场的经典交替跨弦（Bariolage）绝技让 A 弦高把位按音（G♯5、A5、F♯5）与明亮的 E5 空弦高速交错，碰撞出如钟琴与管风琴般璀璨的泛音共鸣，经升 c 小调与五度圈序列层层攀升后直抵 G♯6 与 E6 辉煌终音。',
  detailedIntroEn:
    'Completed in Cöthen in 1720, the Preludio opening J. S. Bach’s Partita No. 3 in E major, BWV 1006 is the most radiant perpetual-motion tour de force in the solo violin canon—so festival-bright that Bach later orchestrated it with trumpets and timpani for Cantata BWV 29. Launching immediately with its iconic E6–D♯6–E6–B5–G♯5 sixteenth-note cascade and terraced piano echoes, it showcases dazzling bariolage string crossings where stopped higher notes on the A string alternate rapidly against the ringing open E5 string.',
  techniqueFocus: [
    '高速交替跨弦（Bariolage）的右手腕圆弧绕弦运动',
    '单旋律线条中隐伏低音与高音声部的层次勾勒',
    'A 弦高把位按音与 E5 空弦同度/二度交错时的指肚立起防碰弦',
  ],
  practiceTips: [
    '第 9–15 小节 Bariolage 跨弦段中，左手在 A 弦高把位按 G♯5、A5 时指尖必须垂直立起，绝不可擦碰旁边持续振动的 E5 空弦。',
    '高速跨弦完全依靠右手手腕与前臂的小幅椭圆轨迹，大臂保持在 A-E 双弦中间平面，切忌上下大幅扇动肩膀。',
    '第 2、4、6、13 小节的弱奏回声段无需减速，仅通过缩减弓幅并靠近指板即可制造清透如管风琴副键盘的回响。',
  ],
  practiceTipsEn: [
    'During the famous bariolage episodes (mm. 9–15 and 25–27), keep left-hand fingertips arched vertically on the A string so they never damp the adjacent ringing open E5.',
    'Drive rapid A–E string crossings with a compact, supple figure-eight wrist motion while keeping your upper arm poised between the two string planes.',
    'Maintain strict rhythmic pulse through the piano echo bars (mm. 2, 4, 6, 13), achieving terraced contrast purely through smaller bow strokes.',
  ],
  names: {
    officialZh: 'E 大调第三无伴奏小提琴帕蒂塔：前奏曲',
    officialEn: 'Partita No. 3 in E Major for Solo Violin, BWV 1006: I. Preludio',
    original: 'Partita III E-Dur, BWV 1006 — Preludio',
    originalLang: 'Italian',
    catalogOpus: 'BWV 1006, I',
  },
  year: '1720',
  eraOrStyle: '巴洛克无伴奏炫技经典 · Baroque Solo Virtuoso',
  accentColor: '#f97316',
  notes: buildViolinNotes('vln-bwv1006', buildPartita3Rows()),
  pedalEvents: [],
  dynamics,
};
