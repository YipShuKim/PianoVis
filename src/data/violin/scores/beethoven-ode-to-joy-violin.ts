import type { ViolinSongDefinition } from '../../../types/violin';
import { buildViolinNotes, type CompactViolinNote, type DynamicEvent } from '../scoreBuilder';

// Beethoven Symphony No. 9 "Ode to Joy" theme in D Major (32 measures = 128 beats)
// Chorus 1 (mm. 1-16): warm D-string & A-string register (A3=57 .. A4=69)
// Chorus 2 (mm. 17-32): brilliant upper octave (A4=69 .. B5=83) with Beethovenian eighth-note descant
function buildOdeToJoyRows(): CompactViolinNote[] {
  const rows: CompactViolinNote[] = [];
  let b = 0;
  const push = (midi: number, dur: number, vel: number, acc?: 'sharp' | 'flat' | 'natural') => {
    rows.push([midi, b, dur, vel, undefined, acc]);
    b += dur;
  };

  // Chorus I — mm. 1-4 (mf)
  push(66, 1, 0.75); push(66, 1, 0.74); push(67, 1, 0.76); push(69, 1, 0.78);
  push(69, 1, 0.78); push(67, 1, 0.76); push(66, 1, 0.74); push(64, 1, 0.72);
  push(62, 1, 0.74); push(62, 1, 0.74); push(64, 1, 0.75); push(66, 1, 0.77);
  push(66, 1.5, 0.78); push(64, 0.5, 0.70); push(64, 2, 0.72);

  // mm. 5-8 (mf)
  push(66, 1, 0.76); push(66, 1, 0.75); push(67, 1, 0.77); push(69, 1, 0.80);
  push(69, 1, 0.80); push(67, 1, 0.77); push(66, 1, 0.75); push(64, 1, 0.73);
  push(62, 1, 0.75); push(62, 1, 0.75); push(64, 1, 0.76); push(66, 1, 0.78);
  push(64, 1.5, 0.77); push(62, 0.5, 0.70); push(62, 2, 0.74);

  // mm. 9-12 (B bridge, mp -> cresc, dipping to resonant A3=57 on G string)
  push(64, 1, 0.66); push(64, 1, 0.66); push(66, 1, 0.68); push(62, 1, 0.65);
  push(64, 1, 0.68); push(66, 0.5, 0.70); push(67, 0.5, 0.71); push(66, 1, 0.70); push(62, 1, 0.66);
  push(64, 1, 0.70); push(66, 0.5, 0.72); push(67, 0.5, 0.74); push(66, 1, 0.73); push(64, 1, 0.72);
  push(62, 1, 0.74); push(64, 1, 0.75); push(57, 2, 0.78); // m.12: resonant A3 half note on G string

  // mm. 13-16 (f)
  push(66, 1, 0.80); push(66, 1, 0.79); push(67, 1, 0.82); push(69, 1, 0.84);
  push(69, 1, 0.84); push(67, 1, 0.81); push(66, 1, 0.79); push(64, 1, 0.77);
  push(62, 1, 0.78); push(62, 1, 0.78); push(64, 1, 0.80); push(66, 1, 0.82);
  push(64, 1.5, 0.80); push(62, 0.5, 0.74); push(62, 2, 0.78);

  // Chorus II — mm. 17-20 (f, upper octave on A & E strings with noble passing eighths)
  push(78, 1, 0.84); push(78, 1, 0.83); push(79, 1, 0.85); push(81, 1, 0.87);
  push(81, 1, 0.87); push(79, 1, 0.85); push(78, 0.5, 0.83); push(76, 0.5, 0.81); push(76, 0.5, 0.81); push(74, 0.5, 0.79);
  push(74, 1, 0.82); push(74, 0.5, 0.80); push(76, 0.5, 0.81); push(78, 1, 0.84); push(81, 1, 0.86);
  push(78, 1.5, 0.85); push(76, 0.5, 0.78); push(76, 2, 0.80);

  // mm. 21-24
  push(78, 1, 0.85); push(78, 1, 0.84); push(79, 1, 0.86); push(81, 1, 0.88);
  push(81, 0.5, 0.88); push(83, 0.5, 0.86); push(81, 0.5, 0.86); push(79, 0.5, 0.84); push(78, 1, 0.83); push(76, 1, 0.81);
  push(74, 1, 0.83); push(74, 1, 0.83); push(76, 0.5, 0.83); push(78, 0.5, 0.84); push(79, 0.5, 0.85); push(78, 0.5, 0.84);
  push(76, 1.5, 0.84); push(74, 0.5, 0.78); push(74, 2, 0.82);

  // mm. 25-28 (bridge in upper register, mf -> f with A#5/G#5 leading-tone color -> A4 dominant)
  push(76, 1, 0.75); push(76, 1, 0.75); push(78, 1, 0.77); push(74, 1, 0.74);
  push(76, 1, 0.77); push(78, 0.5, 0.79); push(79, 0.5, 0.80); push(78, 1, 0.79); push(74, 1, 0.76);
  push(76, 1, 0.80); push(78, 0.5, 0.82); push(79, 0.5, 0.83); push(78, 1, 0.82); push(76, 1, 0.81);
  push(74, 1, 0.83); push(76, 0.5, 0.84); push(73, 0.5, 0.82); push(69, 2, 0.86);

  // mm. 29-32 (ff triumphant finale)
  push(78, 1, 0.90); push(78, 1, 0.89); push(79, 1, 0.91); push(81, 1, 0.93);
  push(81, 1, 0.93); push(79, 0.5, 0.90); push(78, 0.5, 0.89); push(78, 0.5, 0.89); push(76, 0.5, 0.87); push(76, 0.5, 0.87); push(74, 0.5, 0.86);
  push(74, 1, 0.89); push(74, 1, 0.89); push(76, 1, 0.90); push(78, 1, 0.92);
  push(76, 1.5, 0.91); push(74, 0.5, 0.86); push(74, 2, 0.93);

  return rows;
}

const dynamics: DynamicEvent[] = [
  { beat: 0, marking: 'mf' },
  { beat: 32, marking: 'mp' },
  { beat: 48, marking: 'f' },
  { beat: 64, marking: 'f' },
  { beat: 96, marking: 'mf' },
  { beat: 112, marking: 'ff' },
];

export const beethovenOdeToJoyViolinSong: ViolinSongDefinition = {
  id: 'beethoven-ode-to-joy-violin',
  slug: 'beethoven-ode-to-joy-violin',
  instrument: 'violin',
  violinCategory: 'beginner',
  titleZh: '欢乐颂（小提琴版）',
  titleEn: 'Ode to Joy (Violin Solo)',
  composer: '路德维希·凡·贝多芬 Ludwig van Beethoven',
  difficulty: 2,
  difficultyLabel: '2 级',
  bpm: 108,
  tempoMarking: 'Allegro assai',
  timeSignature: { numerator: 4, denominator: 4 },
  keySignature: {
    tonic: 'D',
    mode: 'major',
    sharps: 2,
    labelZh: 'D 大调 (2♯)',
    labelEn: 'D Major (2♯)',
  },
  pickupBeats: 0,
  totalBeats: 128,
  description:
    '选自贝多芬《第九交响曲》终乐章，以最嘹亮的 D 大调铺陈两轮主题：先在 D 弦醇厚咏唱，再跃升至高八度辉煌绽放。',
  detailedIntro:
    '贝多芬《d 小调第九交响曲》（Op. 125）第四乐章的《欢乐颂》主题以级进四度音程构筑出人类音乐史上最宽广质朴的颂歌。小提琴独奏版定于共鸣最通透的 D 大调：前十六小节扎根于 D 弦中音区与 G 弦低音属音 A3，音色温润庄重；第十七小节起整体翻高八度跃上 A 弦与 E 弦，在保留原曲标志性附点切分呼吸的同时融入古典经过音装饰，以饱满的长弓推向终曲高潮。',
  detailedIntroEn:
    'Drawn from the finale of Beethoven’s Symphony No. 9 in D minor, Op. 125, this D-major violin solo setting pairs beginner-friendly first-position geometry with genuine symphonic breadth. The opening 16-measure statement sings warmly across the D string and dips to a resonant A3 on the G string at the half-cadence, before soaring an octave higher onto the A and E strings with expressive passing-note figuration for a triumphant fortissimo close.',
  techniqueFocus: [
    'D 大调四根琴弦（G/D/A/E）全音阶顺畅衔接',
    '附点四分音符接八分音符的弓速分配',
    '中音区与高八度两轮主题的音色对比',
  ],
  practiceTips: [
    '第 4、8、16 小节的“附点四分音符 + 八分音符”乐句中，附点音需预留约四分之一弓长给随后的八分音符，避免弓尖或弓根局促。',
    '第 12 小节下潜至 G 弦一指 A3 时，右手手肘平稳抬高至 G 弦平面，让属音低音饱满共鸣。',
    '第 17 小节进入高八度第二遍合唱时，贴弦点可略微靠近琴码，用更充沛的弓速拉出辉煌明亮的 E 弦音色。',
  ],
  practiceTipsEn: [
    'On the dotted-quarter/eighth cadences (mm. 4, 8, 16), save enough bow length on the dotted note so the eighth note speaks cleanly without rushing.',
    'When dipping to A3 on the G string in measure 12, raise your right arm smoothly to the G-string plane for a warm dominant resonance.',
    'Draw the bow slightly closer to the bridge in measure 17 as the theme leaps up an octave onto the brilliant E string.',
  ],
  names: {
    officialZh: '欢乐颂',
    officialEn: 'Ode to Joy (Symphony No. 9, Op. 125)',
    original: 'An die Freude',
    originalLang: 'German',
    catalogOpus: 'Op. 125, IV',
  },
  year: '1824',
  eraOrStyle: '古典/浪漫之交 · Classical-Romantic',
  accentColor: '#eab308',
  notes: buildViolinNotes('vln-ode', buildOdeToJoyRows()),
  pedalEvents: [],
  dynamics,
};
