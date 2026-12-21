import type { ViolinSongDefinition } from '../../../types/violin';
import { buildViolinNotes, type CompactViolinNote, type DynamicEvent } from '../scoreBuilder';

// Jules Massenet — Méditation from Thaïs (D Major, 4/4, Andante religioso, 24 measures = 96 beats)
function buildMassenetMeditationRows(): CompactViolinNote[] {
  const rows: CompactViolinNote[] = [];
  let b = 0;
  const push = (midi: number, dur: number, vel: number, acc?: 'sharp' | 'flat' | 'natural') => {
    rows.push([midi, b, dur, vel, undefined, acc]);
    b += dur;
  };

  // === Section A (mm. 1-8, beats 0-32, p cantabile -> mf) ===
  // m.1: Luminous F#5 half note descending to warm A4 and rising through B4-D5
  push(78, 2.0, 0.68); push(69, 1.0, 0.64); push(71, 0.5, 0.65); push(74, 0.5, 0.67);
  // m.2: Sustained A4 on A/D string -> rising D-major arpeggio pickup into soaring B5
  push(69, 2.5, 0.66); push(69, 0.5, 0.66); push(74, 0.5, 0.70); push(78, 0.5, 0.74);
  // m.3: Soaring B5 -> C#6 -> D6 peak -> tender drop to F#5
  push(83, 1.5, 0.80); push(85, 0.5, 0.82); push(86, 1.0, 0.84); push(78, 1.0, 0.75);
  // m.4: E5 lyric suspension & graceful stepwise turn
  push(76, 2.0, 0.74); push(79, 0.5, 0.73); push(78, 0.5, 0.72); push(76, 0.5, 0.70); push(74, 0.5, 0.69);
  // m.5: C#5 over A7 harmony
  push(73, 2.0, 0.70); push(76, 1.0, 0.72); push(69, 1.0, 0.66);
  // m.6: Answering F#5 -> D5 -> B4 over Bm7
  push(78, 2.0, 0.73); push(74, 1.0, 0.70); push(71, 1.0, 0.68);
  // m.7: Warm D-string G4 -> B4 -> E5 -> D5 -> B4
  push(67, 1.5, 0.68); push(71, 0.5, 0.70); push(76, 1.0, 0.73); push(74, 0.5, 0.70); push(71, 0.5, 0.68);
  // m.8: Half cadence on A4 with gentle retransition into higher phrase
  push(69, 3.0, 0.68); push(73, 0.5, 0.69); push(76, 0.5, 0.72);

  // === Section B — Passionate Romantic Surge (mm. 9-16, beats 32-64, mf -> ff appassionato -> mp) ===
  // m.9: Theme returns brighter, pushing upward
  push(78, 2.0, 0.76); push(74, 1.0, 0.74); push(76, 0.5, 0.76); push(78, 0.5, 0.78);
  // m.10: Ascending through A5 - B5 - D6 into high F#6 climax!
  push(81, 2.0, 0.82); push(81, 0.5, 0.82); push(83, 0.5, 0.85); push(86, 1.0, 0.88);
  // m.11: High F#6 (90) passionate peak!
  push(90, 1.5, 0.93); push(88, 0.5, 0.90); push(86, 1.0, 0.88); push(83, 1.0, 0.85);
  // m.12: Poignant G-minor / B-half-diminished color with Bb5 (82)
  push(81, 1.5, 0.85); push(82, 0.5, 0.86, 'flat'); push(81, 0.5, 0.83); push(79, 0.5, 0.81); push(77, 0.5, 0.79, 'natural'); push(74, 0.5, 0.77);

  // m.13: Expressive chromatic yearning (Poco più appassionato)
  push(76, 1.0, 0.82); push(80, 1.0, 0.84, 'sharp'); push(81, 1.0, 0.86); push(84, 1.0, 0.87, 'natural');
  // m.14: Cascading sixteenth/eighth sigh down from E6 (88)
  push(83, 1.0, 0.85); push(88, 1.0, 0.89);
  push(86, 0.5, 0.85); push(84, 0.5, 0.82, 'natural'); push(83, 0.5, 0.80); push(79, 0.5, 0.77);
  // m.15: Settling through F♮5 -> E5 -> G#4/A4 dominant preparation
  push(77, 1.0, 0.76, 'natural'); push(76, 1.0, 0.74); push(74, 1.0, 0.72); push(71, 1.0, 0.69);
  // m.16: Tranquil dominant A4 bridge leading back to D major
  push(69, 2.5, 0.66); push(73, 0.5, 0.64, 'sharp'); push(74, 0.5, 0.64); push(76, 0.5, 0.63);

  // === Section A' — Ethereal Recapitulation & Luminous Coda (mm. 17-24, beats 64-96, pp -> mf -> pp) ===
  // m.17: Whispered return of F#5 theme
  push(78, 2.0, 0.58); push(69, 1.0, 0.55); push(71, 0.5, 0.56); push(74, 0.5, 0.58);
  // m.18
  push(69, 2.5, 0.57); push(69, 0.5, 0.58); push(74, 0.5, 0.62); push(78, 0.5, 0.66);
  // m.19: Radiant final arch to D6
  push(83, 1.5, 0.74); push(85, 0.5, 0.76); push(86, 1.0, 0.78); push(78, 1.0, 0.70);
  // m.20: Gentle descending resolution
  push(79, 1.5, 0.70); push(78, 0.5, 0.68); push(76, 1.0, 0.66); push(73, 1.0, 0.64);

  // m.21: D5 tonic arrival & low D-string warmth (D4=62 -> F#4=66 -> A4=69 -> D5=74)
  push(74, 2.0, 0.65); push(62, 0.5, 0.58); push(66, 0.5, 0.59); push(69, 0.5, 0.60); push(74, 0.5, 0.62);
  // m.22: Ascending celestial D-major arpeggio across A5 - D6 - F#6
  push(78, 1.0, 0.63); push(81, 1.0, 0.64); push(86, 2.0, 0.62);
  // m.23: High A6 (93) harmonic-like shimmer resolving down to D6 (86)
  push(90, 1.0, 0.58); push(93, 3.0, 0.56);
  // m.24: Final tranquil D6 whole note fading into silence
  push(86, 4.0, 0.50);

  return rows;
}

const dynamics: DynamicEvent[] = [
  { beat: 0, marking: 'p' },
  { beat: 8, marking: 'mf' },
  { beat: 24, marking: 'p' },
  { beat: 32, marking: 'mf' },
  { beat: 40, marking: 'ff' },
  { beat: 56, marking: 'mp' },
  { beat: 64, marking: 'pp' },
  { beat: 72, marking: 'mf' },
  { beat: 84, marking: 'pp' },
];

export const massenetMeditationThaisSong: ViolinSongDefinition = {
  id: 'massenet-meditation-thais',
  slug: 'massenet-meditation-thais',
  instrument: 'violin',
  violinCategory: 'romantic',
  titleZh: '沉思曲（选自《泰伊斯》）',
  titleEn: 'Méditation from Thaïs',
  composer: '儒勒·马斯内 Jules Massenet',
  difficulty: 7,
  difficultyLabel: '7 级',
  bpm: 66,
  tempoMarking: 'Andante religioso',
  timeSignature: { numerator: 4, denominator: 4 },
  keySignature: {
    tonic: 'D',
    mode: 'major',
    sharps: 2,
    labelZh: 'D 大调 (2♯)',
    labelEn: 'D Major (2♯)',
  },
  pickupBeats: 0,
  totalBeats: 96,
  description:
    '法国歌剧《泰伊斯》最著名的幕间小提琴独奏曲，以虔诚悠长的 D 大调高把位歌唱线直抵 E 弦极高音泛音意境。',
  detailedIntro:
    '《沉思曲》出自马斯内 1894 年在巴黎歌剧院首演的歌剧《泰伊斯》第二幕幕间曲，描绘女主人公在静夜思索中由尘世浮华转向心灵澄明的转折，亦是浪漫主义小提琴音乐会安可曲目的巅峰代表。旋律标记为“虔诚的行板”（Andante religioso）：独奏小提琴自高音 F♯5 悠然落向温暖的 A4，随即乘分解和弦扶摇直上高把位 D6；中段情绪激荡（appassionato），一口气攀升至 E 弦明亮炽热的 F♯6 并融入半音阶叹息，再现段则化作极弱（pp）的天籁低语，最终沿 D 大调琶音袅袅升入 A6 与 D6 的空灵高处。',
  detailedIntroEn:
    'Composed as the Act II symphonic intermezzo of Jules Massenet’s 1894 Paris Opéra drama Thaïs, the Méditation portrays an inward spiritual awakening and stands among the most beloved violin solos ever written. Marked Andante religioso in luminous D major, its long-breathed F♯5 melody descends to the warm open-A register before soaring effortlessly to high D6; an impassioned middle climax surges to F♯6 with chromatic longing before returning in hushed pianissimo and ascending into celestial high A6 and D6.',
  techniqueFocus: [
    'E 弦第三至第七把位大跨度歌唱性换把与滑音克制',
    '高音区（D6–A6）饱满绵密揉弦与纯净音芯保持',
    '极慢全弓连奏（Legatissimo）从 p 至 ff 再归于 pp 的动态雕塑',
  ],
  practiceTips: [
    '第 1 小节 F♯5 下跳六度至 A4 再经第 2–3 小节攀上 B5–C♯6–D6 时，换把动作需由手臂提前引导，滑音干净克制而不腻滞。',
    '第 11 小节高潮 F♯6 处在 E 弦高把位弦长较短，切忌猛压弓杆，应用充足弓速与贴近琴码的触弦点激发通透共鸣。',
    '尾声第 22–24 小节上行至 A6 与 D6 长音时，将弓速放缓如丝缕，揉弦幅度渐收，营造悬停于空中的泛音般余韵。',
  ],
  practiceTipsEn: [
    'Lead the wide shifts up to B5, C♯6, and D6 (m. 3) from the arm rather than squeezing the thumb, keeping expressive portamento tasteful and seamless.',
    'At the F♯6 fortissimo peak in measure 11, rely on fast, free bow speed near the bridge rather than excess vertical pressure on the shortened E string.',
    'Draw a feather-light, steady bow on the closing ascent to high A6 and D6 (mm. 22–24) so the final tone evaporates cleanly without wavering.',
  ],
  names: {
    officialZh: '泰伊斯冥想曲（沉思曲）',
    officialEn: 'Méditation from Thaïs',
    original: 'Méditation de Thaïs',
    originalLang: 'French',
  },
  year: '1894',
  eraOrStyle: '法国浪漫歌剧间奏曲 · French Romantic Opera Intermezzo',
  accentColor: '#a855f7',
  notes: buildViolinNotes('vln-thais', buildMassenetMeditationRows()),
  pedalEvents: [],
  dynamics,
};
