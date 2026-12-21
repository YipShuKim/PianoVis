import type { ViolinSongDefinition } from '../../../types/violin';
import { buildViolinNotes, type CompactViolinNote, type DynamicEvent } from '../scoreBuilder';

// Edward Elgar — Salut d'Amour (Liebesgruss), Op. 12 (E Major, 2/4, 40 measures = 80 beats)
function buildElgarSalutRows(): CompactViolinNote[] {
  const rows: CompactViolinNote[] = [];
  let b = 0;
  const push = (midi: number, dur: number, vel: number, acc?: 'sharp' | 'flat' | 'natural') => {
    rows.push([midi, b, dur, vel, undefined, acc]);
    b += dur;
  };

  // === Section A (mm. 1-16, beats 0-32, p dolce -> mf) ===
  // mm. 1-4: Iconic romantic opening phrase (G#5 - E5 G#5 | F#5. - C#5 | F#5 - D#5 F#5 | E5 - B4)
  push(80, 1.0, 0.68); push(76, 0.5, 0.64); push(80, 0.5, 0.68);
  push(78, 1.5, 0.67); push(73, 0.5, 0.62);
  push(78, 1.0, 0.66); push(75, 0.5, 0.63); push(78, 0.5, 0.66);
  push(76, 1.0, 0.65); push(71, 1.0, 0.62);

  // mm. 5-8: Poignant downward leap to F#4 on D string -> half cadence on B4
  push(76, 1.0, 0.66); push(73, 0.5, 0.63); push(76, 0.5, 0.66);
  push(75, 1.0, 0.67); push(66, 0.5, 0.62); push(75, 0.5, 0.66);
  push(75, 0.5, 0.66); push(73, 0.5, 0.65); push(71, 0.5, 0.64); push(69, 0.5, 0.63);
  push(68, 1.0, 0.65); push(71, 1.0, 0.64);

  // mm. 9-16: Consequent phrase soaring passionately up to B5!
  push(80, 1.0, 0.72); push(76, 0.5, 0.68); push(80, 0.5, 0.73);
  push(78, 1.5, 0.72); push(73, 0.5, 0.67);
  push(78, 1.0, 0.74); push(75, 0.5, 0.72); push(78, 0.5, 0.76);
  push(83, 1.5, 0.84); push(80, 0.5, 0.79); // m.12 soaring B5!
  push(83, 1.0, 0.83); push(81, 0.5, 0.80); push(80, 0.5, 0.78);
  push(78, 1.0, 0.76); push(76, 0.5, 0.73); push(75, 0.5, 0.71);
  push(78, 1.0, 0.75); push(71, 0.5, 0.70); push(75, 0.5, 0.72);
  push(76, 2.0, 0.73);

  // === Section B (mm. 17-24, beats 32-48, mf -> f appassionato, G-natural chromatic warmth) ===
  // mm. 17-20: G major / E minor tender color shift (G♮5=79, C♮5=72, D♮5=74)
  push(79, 1.0, 0.74, 'natural'); push(76, 0.5, 0.71); push(79, 0.5, 0.75, 'natural');
  push(78, 1.0, 0.75); push(74, 0.5, 0.71, 'natural'); push(78, 0.5, 0.75);
  push(76, 1.0, 0.76); push(72, 0.5, 0.72, 'natural'); push(76, 0.5, 0.77);
  push(75, 1.5, 0.78, 'sharp'); push(71, 0.5, 0.72);

  // mm. 21-24: Passionate climb to C#6 (85) -> lingering dominant B4 retransition
  push(76, 0.5, 0.78); push(78, 0.5, 0.80); push(80, 0.5, 0.82, 'sharp'); push(83, 0.5, 0.85);
  push(85, 1.5, 0.88, 'sharp'); push(81, 0.5, 0.83);
  push(80, 1.0, 0.81); push(78, 0.5, 0.77); push(76, 0.5, 0.74);
  push(75, 1.0, 0.72); push(71, 1.0, 0.66);

  // === Section A' Recapitulation & Romantic Coda (mm. 25-40, beats 48-80, pp -> mf -> pp) ===
  // mm. 25-32: Dolcissimo return of main theme
  push(80, 1.0, 0.60); push(76, 0.5, 0.57); push(80, 0.5, 0.60);
  push(78, 1.5, 0.59); push(73, 0.5, 0.55);
  push(78, 1.0, 0.61); push(75, 0.5, 0.58); push(78, 0.5, 0.62);
  push(83, 1.5, 0.74); push(80, 0.5, 0.70);
  push(83, 1.0, 0.75); push(81, 0.5, 0.72); push(80, 0.5, 0.70);
  push(78, 1.0, 0.68); push(76, 0.5, 0.66); push(75, 0.5, 0.64);
  push(78, 1.0, 0.67); push(71, 0.5, 0.63); push(75, 0.5, 0.65);
  push(76, 2.0, 0.66);

  // mm. 33-40: Wistful Elgar coda floating up to high E6 (88) and settling warmly on E5 (76)
  push(71, 0.5, 0.62); push(73, 0.5, 0.64); push(76, 0.5, 0.66); push(80, 0.5, 0.69);
  push(81, 1.5, 0.72); push(78, 0.5, 0.67);
  push(80, 1.0, 0.70); push(76, 0.5, 0.66); push(83, 0.5, 0.73);
  push(88, 2.0, 0.74); // luminous high E6 harmonic/stopped peak!
  push(87, 0.5, 0.68); push(85, 0.5, 0.66); push(83, 0.5, 0.64); push(80, 0.5, 0.62);
  push(78, 1.0, 0.60); push(75, 1.0, 0.57);
  push(76, 2.0, 0.58);
  push(76, 2.0, 0.52);

  return rows;
}

const dynamics: DynamicEvent[] = [
  { beat: 0, marking: 'p' },
  { beat: 16, marking: 'mf' },
  { beat: 22, marking: 'f' },
  { beat: 32, marking: 'mf' },
  { beat: 40, marking: 'f' },
  { beat: 48, marking: 'pp' },
  { beat: 54, marking: 'mf' },
  { beat: 72, marking: 'pp' },
];

export const elgarSalutDamourViolinSong: ViolinSongDefinition = {
  id: 'elgar-salut-damour-violin',
  slug: 'elgar-salut-damour-violin',
  instrument: 'violin',
  violinCategory: 'romantic',
  titleZh: '爱的礼赞',
  titleEn: "Salut d'Amour, Op. 12",
  composer: '爱德华·埃尔加 Edward Elgar',
  difficulty: 5,
  difficultyLabel: '5 级',
  bpm: 70,
  tempoMarking: 'Andantino',
  timeSignature: { numerator: 2, denominator: 4 },
  keySignature: {
    tonic: 'E',
    mode: 'major',
    sharps: 4,
    labelZh: 'E 大调 (4♯)',
    labelEn: 'E Major (4♯)',
  },
  pickupBeats: 0,
  totalBeats: 80,
  description:
    '埃尔加献给未婚妻的浪漫主义小提琴珠玉小品，原调 E 大调的切分叹息旋律与温润换把尽显英伦抒情风范。',
  detailedIntro:
    '1888 年夏天，爱德华·埃尔加为未婚妻卡罗琳·爱丽丝谱写了这首小提琴与钢琴小品，原题德文《Liebesgruss》，出版时改用更受沙龙欢迎的法文名《Salut d’Amour》（Op. 12），由此奠定其享誉世界的浪漫小品地位。原调 E 大调赋予小提琴 E 弦与 A 弦格外甜美丝滑的泛音光泽：开篇 G♯5–E5–G♯5 的三度摇曳紧接跨拍切分重音，第 6 小节骤然下潜至 D 弦低音 F♯4 倾诉柔情，第 12 小节再一跃攀上高音 B5；中段借还原 G♮5 与 C♮5 染上一抹色彩明暗转折，最终在极弱（pp）的高把位泛音般尾声里悄然收束。',
  detailedIntroEn:
    'Written in July 1888 as an engagement gift for Caroline Alice Roberts, Edward Elgar’s Salut d’Amour, Op. 12 captures late-Romantic salon lyricism in its original luminous E-major violin key. Built on gently rocking 2/4 syncopations (G♯5–E5–G♯5 resolving into warm appoggiaturas), the melody dips tenderly to F♯4 on the D string before arching up to B5 and C♯6, visits G-natural chiaroscuro harmonies in its middle episode, and fades away in a whispered high-E6 coda.',
  techniqueFocus: [
    'E 大调第一至第三、五把位的歌唱性顺滑换把',
    '浪漫派连弓旋律中的揉弦速率与渐强渐弱呼吸',
    'D 弦 F♯4 至 E 弦高音区的大跨度柔美过弦',
  ],
  practiceTips: [
    '开篇“四分音符 + 两八分音符”切忌拉成机械节拍：第一个 G♯5 用柔暖揉弦轻托，第二个八分音符顺势引向下一小节长音 F♯5。',
    '第 6 小节从 D♯5 跳至 D 弦二指 F♯4 再回到 D♯5 时，左手保留指框架稳定，右手腕柔和过渡两根弦以保持连贯语调。',
    '第 25 小节再现段标记为 pp（极弱），可将琴弓移至指板边缘（Sul tasto），用轻而快的气声弓速营造朦胧甜美的质感。',
  ],
  practiceTipsEn: [
    'Shape the opening quarter-plus-two-eighths lilt vocally, leaning warmly into the downbeat appoggiaturas of measures 2 and 12.',
    'Keep a relaxed hand frame across the expressive ninth leap down to F♯4 on the D string in measure 6 so the slur stays silky.',
    'Float near the fingerboard (sul tasto) with light, airy bow speed for the pianissimo recapitulation at measure 25 and the high E6 coda.',
  ],
  names: {
    officialZh: '爱的礼赞（爱的致意）',
    officialEn: "Salut d'Amour (Love's Greeting), Op. 12",
    original: "Salut d'Amour / Liebesgruss, Op. 12",
    originalLang: 'French',
    catalogOpus: 'Op. 12',
  },
  year: '1888',
  eraOrStyle: '英国浪漫主义小品 · Late-Romantic Salon Miniature',
  accentColor: '#ec4899',
  notes: buildViolinNotes('vln-salut', buildElgarSalutRows()),
  pedalEvents: [],
  dynamics,
};
