import type { ViolinSongDefinition } from '../../../types/violin';
import { buildViolinNotes, type CompactViolinNote, type DynamicEvent } from '../scoreBuilder';

// J. S. Bach — Air from Orchestral Suite No. 3, BWV 1068 (G Major low singing register, 18 measures = 72 beats)
// Complete 6-measure A section + 12-measure B section in warm G3..F5 cantabile register.
function buildBachAirRows(): CompactViolinNote[] {
  const rows: CompactViolinNote[] = [];
  let b = 0;
  const push = (midi: number, dur: number, vel: number, acc?: 'sharp' | 'flat' | 'natural') => {
    rows.push([midi, b, dur, vel, undefined, acc]);
    b += dur;
  };

  // === Section A (mm. 1-6, beats 0-24) ===
  // m.1 (4.0) + m.2 beat 1 (0.5) = 4.5-beat sustained B4 singing opening!
  push(71, 4.5, 0.72);
  push(76, 0.25, 0.70); push(72, 0.25, 0.68);
  push(69, 0.25, 0.68); push(67, 0.25, 0.67); push(66, 0.25, 0.66); push(67, 0.25, 0.68);
  push(66, 1.0, 0.70); push(64, 0.25, 0.65); push(62, 0.75, 0.64); // end of m.2 (beat 8.0)

  // m.3 (beats 8-12): soaring D5 with F♮4 / G#4 poignant diminished sigh
  push(74, 2.25, 0.76);
  push(71, 0.25, 0.72); push(65, 0.25, 0.70, 'natural'); push(64, 0.25, 0.69);
  push(69, 0.25, 0.72); push(68, 0.25, 0.72, 'sharp'); push(74, 0.25, 0.75); push(72, 0.25, 0.74);

  // m.4 (beats 12-16): C5 sustained over A minor -> F#4 leading into G/D
  push(72, 2.25, 0.75);
  push(69, 0.25, 0.71); push(64, 0.25, 0.69); push(62, 0.25, 0.68);
  push(67, 0.25, 0.71); push(66, 0.25, 0.71, 'sharp'); push(72, 0.25, 0.74); push(71, 0.25, 0.73);

  // m.5 (beats 16-20): modulates toward D major with C#5 -> A3/D4 cadence
  push(71, 1.5, 0.74); push(73, 0.25, 0.74, 'sharp'); push(74, 0.25, 0.76);
  push(67, 0.5, 0.72); push(67, 0.25, 0.70); push(69, 0.25, 0.72);
  push(71, 0.25, 0.73); push(69, 0.25, 0.71); push(69, 0.25, 0.70); push(67, 0.25, 0.68);

  // m.6 (beats 20-24): cadential sigh into D4
  push(66, 0.25, 0.70); push(64, 0.25, 0.68); push(64, 0.25, 0.68); push(66, 0.25, 0.70);
  push(67, 0.75, 0.72); push(66, 0.25, 0.68); push(64, 0.5, 0.67); push(62, 1.5, 0.68);

  // === Section B (mm. 7-18, beats 24-72) ===
  // m.7 (beats 24-28, mp): D4 sustained -> expressive C♮5 minor-seventh turn toward E minor
  push(66, 1.5, 0.64);
  push(67, 0.25, 0.65); push(66, 0.25, 0.64);
  push(64, 0.5, 0.65); push(72, 1.0, 0.72, 'natural'); push(71, 0.5, 0.70);

  // m.8 (beats 28-32): B4 -> D#4 (63) -> E4 on G/D strings!
  push(71, 1.0, 0.72); push(69, 0.5, 0.70); push(67, 0.5, 0.69);
  push(66, 0.5, 0.70); push(63, 0.5, 0.72, 'sharp'); push(64, 1.0, 0.73);

  // m.9 (beats 32-36): Low G-string singing episode (A3=57, B3=59, C4=60, E4=64, A4=69)
  push(59, 0.5, 0.70); push(64, 1.0, 0.74); push(63, 0.5, 0.72, 'sharp');
  push(64, 0.5, 0.74); push(69, 0.5, 0.76); push(67, 0.5, 0.74); push(66, 0.5, 0.72);

  // m.10 (beats 36-40): E minor cadence dipping to low G3=55 / B3=59
  push(67, 0.75, 0.75); push(66, 0.25, 0.72); push(64, 0.5, 0.71); push(63, 0.5, 0.72, 'sharp');
  push(64, 1.5, 0.72); push(59, 0.5, 0.66);

  // m.11 (beats 40-44, mf -> f): Long rising arch from G4 up to E5 & F♮5
  push(67, 2.5, 0.76);
  push(69, 0.25, 0.76); push(71, 0.25, 0.77); push(72, 0.25, 0.78); push(74, 0.25, 0.80);
  push(76, 0.25, 0.82); push(74, 0.25, 0.79);

  // m.12 (beats 44-48): Sequential baroque suspension chain
  push(72, 0.5, 0.80); push(71, 0.5, 0.78); push(69, 1.5, 0.80);
  push(71, 0.25, 0.78); push(72, 0.25, 0.80); push(74, 0.5, 0.82); push(72, 0.5, 0.79);

  // m.13 (beats 48-52): Climax reaching F♮5 (77) -> B4 -> C5 -> A4
  push(71, 1.0, 0.82); push(77, 1.0, 0.86, 'natural');
  push(76, 0.5, 0.84); push(74, 0.25, 0.81); push(72, 0.25, 0.80);
  push(71, 0.5, 0.78); push(69, 0.5, 0.77);

  // m.14 (beats 52-56): Settling back into G major via F#4
  push(68, 0.5, 0.76, 'sharp'); push(69, 1.0, 0.78); push(66, 0.5, 0.75, 'sharp');
  push(67, 1.5, 0.78); push(62, 0.5, 0.70);

  // m.15 (beats 56-60, p -> cresc): Deep G-string & D-string cantabile (G3=55 -> G4=67 -> C5=72)
  push(55, 1.0, 0.68); push(67, 1.5, 0.74);
  push(66, 0.25, 0.72); push(64, 0.25, 0.71); push(66, 0.5, 0.73); push(69, 0.5, 0.75);

  // m.16 (beats 60-64): Soaring final G-major arch
  push(67, 0.5, 0.76); push(72, 1.0, 0.80); push(71, 0.5, 0.78);
  push(69, 0.5, 0.77); push(74, 1.0, 0.82); push(72, 0.5, 0.79);

  // m.17 (beats 64-68): Ornate baroque cadential descent
  push(71, 0.75, 0.80); push(69, 0.25, 0.76); push(67, 0.5, 0.75); push(72, 0.5, 0.77);
  push(71, 0.5, 0.76); push(69, 0.5, 0.74); push(69, 0.75, 0.74); push(67, 0.25, 0.70);

  // m.18 (beats 68-72, p): Peaceful final G4 whole note
  push(67, 4.0, 0.68);

  return rows;
}

const dynamics: DynamicEvent[] = [
  { beat: 0, marking: 'mp' },
  { beat: 8, marking: 'mf' },
  { beat: 20, marking: 'mp' },
  { beat: 32, marking: 'mf' },
  { beat: 40, marking: 'f' },
  { beat: 56, marking: 'mp' },
  { beat: 68, marking: 'p' },
];

export const bachAirOnGStringViolinSong: ViolinSongDefinition = {
  id: 'bach-air-on-g-string-violin',
  slug: 'bach-air-on-g-string-violin',
  instrument: 'violin',
  violinCategory: 'baroque',
  titleZh: 'G 弦上的咏叹调',
  titleEn: 'Air on the G String, BWV 1068',
  composer: '约翰·塞巴斯蒂安·巴赫 J. S. Bach',
  difficulty: 4,
  difficultyLabel: '4 级',
  bpm: 52,
  tempoMarking: 'Lento cantabile',
  timeSignature: { numerator: 4, denominator: 4 },
  keySignature: {
    tonic: 'G',
    mode: 'major',
    sharps: 1,
    labelZh: 'G 大调 (1♯)',
    labelEn: 'G Major (1♯)',
  },
  pickupBeats: 0,
  totalBeats: 72,
  description:
    '源自巴赫《第三管弦乐组曲》第二乐章，移至醇厚的 G 大调中低音区，以绵长跨小节延留音与叹息式十六分音符尽展歌唱魅力。',
  detailedIntro:
    '《咏叹调》出自巴赫约 1731 年谱写的《D 大调第三管弦乐组曲》（BWV 1068）第二乐章，19 世纪德国小提琴家威廉密将其移入浑厚低音区独奏后，世人遂以《G 弦上的咏叹调》传颂至今。本谱定于温暖丰润的 G 大调，音域集中于 G3 空弦至 F5 的中低歌唱区：开篇 B4 长音跨越小节线悬停四拍半，随后化作细腻的十六分音符巴洛克级进回旋；后半部转入 e 小调并多次触及深沉的 G 弦低音与减七和弦色彩变化音（F♮、G♯、D♯），在悠缓呼吸间流淌出静谧而崇高的诗意。',
  detailedIntroEn:
    'Originally the second movement of J. S. Bach’s Orchestral Suite No. 3 in D major, BWV 1068, this timeless cantabile movement became known as the "Air on the G String" after 19th-century violinists transposed it into the instrument’s dark lower register. Set here in warm G major spanning open G3 to F5, the melody opens with a 4.5-beat suspended B4 tied across the barline before unfurling in delicate sixteenth-note sighs, chromatic suspensions, and deep G-string phrases.',
  techniqueFocus: [
    '跨小节超长延留音的极慢弓速分配（Son filé）',
    'G 弦与 D 弦中低把位持续温暖揉弦',
    '长音末尾衔接十六分音符装饰句的气息过渡',
  ],
  practiceTips: [
    '第 1 小节延续四拍半的开篇 B4 长音切忌前两拍就把弓拉完：前半弓极度克制弓速，随渐强在后半拍自然展开揉弦。',
    '第 3、4 小节出现 F♮4 与 G♯4 增二度巴洛克表情音程，注意手指半音与增音程伸展的纯净度。',
    '第 9–10、15 小节下潜至 G 弦低音区时，略微增加弓毛贴弦宽度并远离琴码少许，可获得如大提琴般醇厚的共鸣。',
  ],
  practiceTipsEn: [
    'Ration your bow carefully during the opening 4.5-beat tied B4, saving bow length in the first two beats so the tone blooms seamlessly across the barline.',
    'Listen carefully to the expressive chromatic intervals (F♮4 against G♯4 in m. 3, and D♯4 in mm. 8–10) that give Bach’s suspensions their poignancy.',
    'On the deep G-string phrases (mm. 9–10 and 15), use flat bow hair and warm continuous vibrato for a dark, vocal timbre.',
  ],
  names: {
    officialZh: 'G 弦上的咏叹调',
    officialEn: 'Air on the G String (Orchestral Suite No. 3, BWV 1068)',
    original: 'Air (Ouvertüre Nr. 3 D-Dur, BWV 1068)',
    originalLang: 'German',
    catalogOpus: 'BWV 1068, II',
  },
  year: 'ca. 1731',
  eraOrStyle: '巴洛克抒情慢板 · Baroque Cantabile',
  accentColor: '#3b82f6',
  notes: buildViolinNotes('vln-air', buildBachAirRows()),
  pedalEvents: [],
  dynamics,
};
