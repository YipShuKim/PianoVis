import type {
  DynamicMarking,
  FingerNumber,
  KeySignature,
  NoteBadgeMode,
  TimeSignature,
} from '../types/piano';
import {
  resolveAppLanguage,
  type AppLanguage,
  type LanguageLike,
} from '../i18n/config';

/** Full 88-key piano MIDI range: A0 (21) through C8 (108). */
export const KEY_RANGE = {
  MIN_MIDI: 21,
  MAX_MIDI: 108,
} as const;

/**
 * Shared 3D keyboard geometry constants (Three.js world units).
 *
 * Coordinate convention so `PianoKeyboard3D`, `WaterfallNotes3D`, and
 * `TranslucentHands3D` align 1:1:
 * - X axis: symmetrically centered around `0` across all 52 white keys (A0..C8).
 *   Use `getKeyGeometrySpec(midi).x` as the exact X center for any key,
 *   waterfall bar, or fingertip target.
 * - Z axis:
 *   - `KEY_BACK_Z = -WHITE_KEY_DEPTH / 2` (-0.74): back pivot / fallboard edge
 *     and waterfall hit/contact line.
 *   - `KEY_FRONT_Z = +WHITE_KEY_DEPTH / 2` (+0.74): front playing edge toward
 *     the performer.
 *   - `WHITE_KEY_CENTER_Z = 0`.
 *   - `BLACK_KEY_CENTER_Z = KEY_BACK_Z + BLACK_KEY_DEPTH / 2` (-0.27): flush
 *     with the back edge of the white keys.
 * - Y axis:
 *   - `WHITE_KEY_HEIGHT = 0.22`: white key thickness (with resting top surface
 *     placed at `WHITE_KEY_TOP_Y = WHITE_KEY_HEIGHT` when base sits at `y = 0`).
 *   - `BLACK_KEY_HEIGHT = 0.20`: black key height rising above the keybed step.
 */
export const WHITE_KEY_WIDTH = 0.23;
export const WHITE_KEY_GAP = 0.012;
export const WHITE_KEY_PITCH = WHITE_KEY_WIDTH + WHITE_KEY_GAP;
export const WHITE_KEY_DEPTH = 1.48;
export const WHITE_KEY_HEIGHT = 0.22;

export const BLACK_KEY_WIDTH = 0.142;
export const BLACK_KEY_DEPTH = 0.94;
export const BLACK_KEY_HEIGHT = 0.2;

export const TOTAL_WHITE_KEYS = 52;
export const KEYBOARD_TOTAL_WIDTH =
  TOTAL_WHITE_KEYS * WHITE_KEY_PITCH - WHITE_KEY_GAP;

export const KEY_BACK_Z = -WHITE_KEY_DEPTH / 2;
export const KEY_FRONT_Z = WHITE_KEY_DEPTH / 2;
export const WHITE_KEY_CENTER_Z = 0;
export const BLACK_KEY_CENTER_Z = KEY_BACK_Z + BLACK_KEY_DEPTH / 2;
export const WHITE_KEY_TOP_Y = WHITE_KEY_HEIGHT;

const BLACK_KEY_PCS = new Set([1, 3, 6, 8, 10]);

const NOTE_NAMES_SHARP = [
  'C',
  'C#',
  'D',
  'D#',
  'E',
  'F',
  'F#',
  'G',
  'G#',
  'A',
  'A#',
  'B',
] as const;

const NOTE_NAMES_FLAT = [
  'C',
  'Db',
  'D',
  'Eb',
  'E',
  'F',
  'Gb',
  'G',
  'Ab',
  'A',
  'Bb',
  'B',
] as const;

const SOLFEGE_NAMES = [
  'Do',
  'Di',
  'Re',
  'Ri',
  'Mi',
  'Fa',
  'Fi',
  'Sol',
  'Si',
  'La',
  'Li',
  'Ti',
] as const;

const SOLFEGE_DISPLAY_SHARP = [
  'Do',
  'Do♯',
  'Re',
  'Re♯',
  'Mi',
  'Fa',
  'Fa♯',
  'Sol',
  'Sol♯',
  'La',
  'La♯',
  'Si',
] as const;

const SOLFEGE_DISPLAY_FLAT = [
  'Do',
  'Re♭',
  'Re',
  'Mi♭',
  'Mi',
  'Fa',
  'Sol♭',
  'Sol',
  'La♭',
  'La',
  'Si♭',
  'Si',
] as const;

const JIANPU_SHARP = [
  '1',
  '♯1',
  '2',
  '♯2',
  '3',
  '4',
  '♯4',
  '5',
  '♯5',
  '6',
  '♯6',
  '7',
] as const;

const JIANPU_FLAT = [
  '1',
  '♭2',
  '2',
  '♭3',
  '3',
  '4',
  '♭5',
  '5',
  '♭6',
  '6',
  '♭7',
  '7',
] as const;

// Letter index: 0=C, 1=D, 2=E, 3=F, 4=G, 5=A, 6=B
const LETTER_BASE_PC = [0, 2, 4, 5, 7, 9, 11] as const;
const SHARP_ORDER = [3, 0, 4, 1, 5, 2, 6] as const; // F C G D A E B
const FLAT_ORDER = [6, 2, 5, 1, 4, 0, 3] as const; // B E A D G C F

/**
 * Subtle optical offsets (as a fraction of `WHITE_KEY_PITCH`) applied to black
 * keys relative to the midpoint between their neighboring white keys, matching
 * acoustic grand piano geometry.
 */
const BLACK_KEY_OPTICAL_OFFSETS: Readonly<Record<number, number>> = {
  1: -0.07, // C#
  3: 0.07, // D#
  6: -0.08, // F#
  8: 0, // G#
  10: 0.08, // A#
};

function positiveMod(n: number, m: number): number {
  return ((n % m) + m) % m;
}

/** Returns true if the given MIDI note number corresponds to a black key. */
export function isBlackKey(midi: number): boolean {
  return BLACK_KEY_PCS.has(positiveMod(Math.round(midi), 12));
}

/**
 * Converts a MIDI note number to scientific pitch notation (e.g. `C4`, `F#4`,
 * or `Bb4` when `preferFlats` is true).
 */
export function midiToNoteName(midi: number, preferFlats = false): string {
  const rounded = Math.round(midi);
  const pc = positiveMod(rounded, 12);
  const octave = Math.floor(rounded / 12) - 1;
  const names = preferFlats ? NOTE_NAMES_FLAT : NOTE_NAMES_SHARP;
  return `${names[pc]}${octave}`;
}

/**
 * Converts a MIDI note number to fixed-do solfege (`Do`, `Di`, `Re`, ...).
 */
export function midiToSolfege(midi: number): string {
  const pc = positiveMod(Math.round(midi), 12);
  return SOLFEGE_NAMES[pc];
}

/**
 * Converts a MIDI note number to readable fixed-do solfege with crisp
 * accidental glyphs (`Do`, `Do♯`/`Re♭`, `Re`, ..., `Si`).
 */
export function midiToSolfegeDisplay(midi: number, preferFlats = false): string {
  const pc = positiveMod(Math.round(midi), 12);
  return preferFlats ? SOLFEGE_DISPLAY_FLAT[pc] : SOLFEGE_DISPLAY_SHARP[pc];
}

/**
 * Converts a MIDI note number to numbered musical notation (简谱 `'1'..'7'`)
 * with crisp accidental symbols (`♯`/`♭`) and octave dots (`⁺` above B4,
 * `₋` below C4, clean `'1'..'7'` for C4–B4).
 */
export function midiToJianpu(midi: number, preferFlats = false): string {
  const rounded = Math.round(midi);
  const pc = positiveMod(rounded, 12);
  const octave = Math.floor(rounded / 12) - 1;
  const base = preferFlats ? JIANPU_FLAT[pc] : JIANPU_SHARP[pc];
  const octDiff = octave - 4;
  if (octDiff > 0) {
    return `${base}${'⁺'.repeat(Math.min(octDiff, 3))}`;
  }
  if (octDiff < 0) {
    return `${base}${'₋'.repeat(Math.min(-octDiff, 3))}`;
  }
  return base;
}

const TONIC_PC_MAP: Readonly<Record<string, number>> = {
  C: 0, 'B#': 0, 'B♯': 0,
  'C#': 1, 'C♯': 1, Db: 1, 'D♭': 1,
  D: 2,
  'D#': 3, 'D♯': 3, Eb: 3, 'E♭': 3,
  E: 4, Fb: 4, 'F♭': 4,
  F: 5, 'E#': 5, 'E♯': 5,
  'F#': 6, 'F♯': 6, Gb: 6, 'G♭': 6,
  G: 7,
  'G#': 8, 'G♯': 8, Ab: 8, 'A♭': 8,
  A: 9,
  'A#': 10, 'A♯': 10, Bb: 10, 'B♭': 10,
  B: 11, Cb: 11, 'C♭': 11,
};

/**
 * Returns the pitch class (`0..11`) representing movable-Do (`1 = Do`) for the
 * given key signature. Minor keys use standard la-based movable-Do (relative
 * major = tonic + 3 semitones). Defaults to `0` (C) when omitted.
 */
export function getMovableDoRootPc(keySignature?: KeySignature): number {
  if (!keySignature) return 0;
  const raw = (keySignature.tonic ?? 'C').trim();
  if (!raw) return 0;
  const normalized = raw.charAt(0).toUpperCase() + raw.slice(1);
  const tonicPc = TONIC_PC_MAP[normalized] ?? 0;
  return keySignature.mode === 'minor' ? positiveMod(tonicPc + 3, 12) : tonicPc;
}

const LETTER_NAMES = ['C', 'D', 'E', 'F', 'G', 'A', 'B'] as const;

/**
 * Formats the per-note badge label shown on waterfall notes, translucent hands,
 * and sheet music according to the active `NoteBadgeMode` and solfège system.
 */
export function formatNoteBadgeText(
  midi: number,
  finger: FingerNumber,
  mode: NoteBadgeMode,
  keySignature?: KeySignature,
  solfegeSystem: 'fixed' | 'movable' = 'fixed',
  explicitAccidental?: 'sharp' | 'flat' | 'natural',
): string {
  const preferFlats = (keySignature?.sharps ?? 0) < 0;
  const rootPc =
    solfegeSystem === 'movable' && keySignature
      ? getMovableDoRootPc(keySignature)
      : 0;
  switch (mode) {
    case 'finger':
      return String(finger);
    case 'solfege':
      return midiToSolfegeDisplay(midi - rootPc, preferFlats);
    case 'note': {
      if (explicitAccidental) {
        const alteration =
          explicitAccidental === 'sharp' ? 1 : explicitAccidental === 'flat' ? -1 : 0;
        const spelling = findSpellingByAlteration(Math.round(midi), alteration);
        if (spelling) {
          const acc =
            spelling.alteration === 1 ? '♯' : spelling.alteration === -1 ? '♭' : '';
          return `${LETTER_NAMES[spelling.letterIndex]}${acc}${spelling.octave}`;
        }
      }
      return midiToNoteName(midi, preferFlats)
        .replace(/#/g, '♯')
        .replace(/b/g, '♭');
    }
    case 'jianpu':
      return midiToJianpu(midi - rootPc, preferFlats);
    case 'none':
      return '';
  }
}

/** Converts a MIDI note number to equal-temperament frequency in Hz (A4 = 440). */
export function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/**
 * Returns the length of one measure expressed in quarter-note beats.
 * E.g. 4/4 -> 4, 3/4 -> 3, 6/8 -> 3, 2/2 -> 4.
 */
export function getBeatsPerMeasure(ts: TimeSignature): number {
  return ts.numerator * (4 / ts.denominator);
}

/**
 * Maps a continuous beat position (in quarter-note beats) to measure number
 * (1-based; 0 for pickup/anacrusis) and 0-based beat offset inside the measure.
 */
export function beatToMeasureInfo(
  beat: number,
  ts: TimeSignature,
  pickupBeats = 0,
): { measure: number; beatInMeasure: number; isPickup: boolean } {
  const beatsPerMeasure = getBeatsPerMeasure(ts);
  const pickup = pickupBeats > 0 ? pickupBeats : 0;
  const eps = 1e-9;

  if (pickup > 0 && beat + eps < pickup) {
    return {
      measure: 0,
      beatInMeasure: Math.max(0, beat),
      isPickup: true,
    };
  }

  const shifted = Math.max(0, beat - pickup) + eps;
  const measure = Math.floor(shifted / beatsPerMeasure) + 1;
  const rawBeatInMeasure = shifted % beatsPerMeasure;
  const beatInMeasure = Math.max(0, rawBeatInMeasure - eps);

  return {
    measure,
    beatInMeasure,
    isPickup: false,
  };
}

/** Maps MIDI velocity (0..127) to a standard dynamic marking. */
export function velocityToDynamic(velocity: number): DynamicMarking {
  if (velocity < 30) return 'pp';
  if (velocity < 50) return 'p';
  if (velocity < 70) return 'mp';
  if (velocity < 90) return 'mf';
  if (velocity < 110) return 'f';
  return 'ff';
}

const DYNAMIC_LABELS_ZH: Readonly<Record<DynamicMarking, string>> = {
  pp: 'pp 极弱',
  p: 'p 弱',
  mp: 'mp 中弱',
  mf: 'mf 中强',
  f: 'f 强',
  ff: 'ff 极强',
};

/** Returns the bilingual Chinese dynamic label (e.g. `mf 中强`). */
export function dynamicToLabelZh(marking: DynamicMarking): string {
  return DYNAMIC_LABELS_ZH[marking];
}

const DYNAMIC_LABELS_EN: Readonly<Record<DynamicMarking, string>> = {
  pp: 'pp pianissimo',
  p: 'p piano',
  mp: 'mp mezzo-piano',
  mf: 'mf mezzo-forte',
  f: 'f forte',
  ff: 'ff fortissimo',
};

const DYNAMIC_LABELS_BY_LANG: Readonly<
  Record<AppLanguage, Readonly<Record<DynamicMarking, string>>>
> = {
  'zh-Hans': DYNAMIC_LABELS_ZH,
  'zh-Hant': {
    pp: 'pp 極弱',
    p: 'p 弱',
    mp: 'mp 中弱',
    mf: 'mf 中強',
    f: 'f 強',
    ff: 'ff 極強',
  },
  en: DYNAMIC_LABELS_EN,
  ja: {
    pp: 'pp ピアニッシモ',
    p: 'p ピアノ',
    mp: 'mp メゾピアノ',
    mf: 'mf メゾフォルテ',
    f: 'f フォルテ',
    ff: 'ff フォルティッシモ',
  },
  ko: {
    pp: 'pp 피아니시모',
    p: 'p 피아노',
    mp: 'mp 메조피아노',
    mf: 'mf 메조포르테',
    f: 'f 포르테',
    ff: 'ff 포르티시모',
  },
  fr: {
    pp: 'pp pianissimo',
    p: 'p piano',
    mp: 'mp mezzo-piano',
    mf: 'mf mezzo-forte',
    f: 'f forte',
    ff: 'ff fortissimo',
  },
  de: {
    pp: 'pp pianissimo',
    p: 'p piano',
    mp: 'mp mezzopiano',
    mf: 'mf mezzoforte',
    f: 'f forte',
    ff: 'ff fortissimo',
  },
  es: {
    pp: 'pp pianísimo',
    p: 'p piano',
    mp: 'mp mezzo-piano',
    mf: 'mf mezzo-forte',
    f: 'f forte',
    ff: 'ff fortísimo',
  },
};

/** Returns a localized dynamic label across all supported BCP 47 locales. */
export function dynamicToLabel(
  marking: DynamicMarking,
  lang: LanguageLike = 'zh-Hans',
): string {
  const resolved = resolveAppLanguage(lang);
  return DYNAMIC_LABELS_BY_LANG[resolved][marking];
}

const TEMPO_MARKING_ZH: Readonly<Record<string, string>> = {
  adagio: '柔板',
  'adagio / allegro': '柔板 / 快板',
  'adagio cantabile': '如歌的柔板',
  'adagio sostenuto': '持续的柔板',
  allegretto: '小快板',
  allegro: '快板',
  'allegro con brio': '充满活力的快板',
  'allegro moderato': '中庸的快板',
  animato: '活泼地',
  andante: '行板',
  'andante con moto': '流动的行板',
  'andante espressivo': '富有表现力的行板',
  'andante non troppo': '不太慢的行板',
  'andante très expressif': '富有表现力的行板',
  andantino: '小行板',
  'andantino con moto': '流动的小行板',
  larghetto: '小广板',
  largo: '广板',
  'largo / moderato': '广板 / 中板',
  lent: '慢板',
  'lent et douloureux': '缓慢而悲痛地',
  'lento con gran espressione': '充满深情的慢板',
  moderato: '中板',
  'not fast (ragtime)': '不快（拉格泰姆）',
  'poco allegro, con affetto': '稍快板，深情地',
  'poco moto': '略带流动',
  presto: '急板',
  'presto agitato': '激动的急板',
  'sehr langsam': '极慢',
  'tempo di marcia': '进行曲速度',
  'tempo di valse': '圆舞曲速度',
  'tempo giusto': '严格按速度',
};

const TEMPO_WORD_ZH: Readonly<Record<string, string>> = {
  grave: '庄板',
  largo: '广板',
  larghetto: '小广板',
  lento: '慢板',
  lent: '慢板',
  adagio: '柔板',
  andante: '行板',
  andantino: '小行板',
  moderato: '中板',
  allegretto: '小快板',
  allegro: '快板',
  animato: '活泼地',
  vivace: '活泼的快板',
  vivo: '生动地',
  presto: '急板',
  prestissimo: '最急板',
  cantabile: '如歌地',
  sostenuto: '持续地',
  espressivo: '富有表现力',
  expressif: '富有表现力',
  'très': '非常',
  tres: '非常',
  agitato: '激动地',
  brio: '活力',
  moto: '流动',
  poco: '略微',
  non: '不',
  troppo: '过分',
  ma: '但',
  con: '带',
  gran: '极大',
  espressione: '表情',
  affetto: '深情',
  tempo: '速度',
  marcia: '进行曲',
  valse: '圆舞曲',
  giusto: '严格',
  sehr: '极',
  langsam: '慢',
  douloureux: '悲痛地',
  et: '而',
  di: '',
  ragtime: '拉格泰姆',
  fast: '快',
  not: '不',
};

function normalizeTempoKey(marking: string): string {
  return marking.trim().replace(/\s+/g, ' ').toLowerCase();
}

/**
 * Returns the Chinese translation for a tempo marking (Italian / French /
 * German / English), covering all catalog markings with a word-dictionary
 * fallback for unknown compound terms. Returns `''` when no match exists.
 */
export function getTempoMarkingZh(marking: string): string {
  const normalized = normalizeTempoKey(marking);
  if (!normalized) return '';

  const exact = TEMPO_MARKING_ZH[normalized];
  if (exact) return exact;

  // Fallback: translate slash-separated parts first, then word tokens.
  if (normalized.includes(' / ')) {
    const parts = normalized.split(' / ').map((p) => getTempoMarkingZh(p));
    if (parts.every(Boolean)) return parts.join(' / ');
  }

  const tokens = normalized
    .split(/[\s,()]+/)
    .map((t) => t.trim())
    .filter(Boolean);
  const translated = tokens
    .map((tok) => TEMPO_WORD_ZH[tok] ?? '')
    .filter(Boolean);

  if (translated.length > 0 && translated.length >= Math.ceil(tokens.length * 0.5)) {
    return translated.join(' ');
  }
  return '';
}

/**
 * Formats a tempo marking bilingually as `<original> <中文>` (e.g.
 * `Allegretto 小快板`, `Andante 行板`). Returns the trimmed original string
 * if it already contains Chinese characters or has no known translation.
 */
export function formatTempoMarkingBilingual(marking: string): string {
  const trimmed = marking.trim();
  if (!trimmed) return '';
  if (/[\u4e00-\u9fff]/.test(trimmed)) return trimmed;
  const zh = getTempoMarkingZh(trimmed);
  return zh ? `${trimmed} ${zh}` : trimmed;
}

export type PedalType = 'unaCorda' | 'sostenuto' | 'sustain';

export interface BilingualPedalLabel {
  zh: string;
  en: string;
  shortZh: string;
  bilingual: string;
  shortBilingual: string;
}

/** Bilingual labels for the three acoustic grand piano pedals. */
export const PEDAL_LABELS: Readonly<Record<PedalType, BilingualPedalLabel>> = {
  unaCorda: {
    zh: '柔音踏板',
    en: 'Una Corda',
    shortZh: '柔音',
    bilingual: '柔音踏板 Una Corda',
    shortBilingual: '柔音 Una Corda',
  },
  sostenuto: {
    zh: '持音踏板',
    en: 'Sostenuto',
    shortZh: '持音',
    bilingual: '持音踏板 Sostenuto',
    shortBilingual: '持音 Sostenuto',
  },
  sustain: {
    zh: '延音踏板',
    en: 'Sustain',
    shortZh: '延音',
    bilingual: '延音踏板 Sustain',
    shortBilingual: '延音 Sustain',
  },
};

/** Compact bilingual labels for common music theory and UI terminology. */
export const MUSIC_TERM_LABELS = {
  bpm: 'BPM 拍/分',
  keySignature: '调号 Key',
  timeSignature: '拍号 Time',
  tempo: '速度 Tempo',
  dynamic: '力度 Dynamic',
  pedal: '踏板 Pedal',
  sustainMark: 'Ped. 延音',
  fingering: '指法 Fingering',
  solfege: '唱名 Solfège',
  pitchName: '音名 Pitch',
  jianpu: '简谱 Jianpu',
  metronome: '节拍器 Metronome',
  measure: '小节 Bar',
  beat: '拍 Beat',
  difficulty: '难度 Level',
  notes: '音符 Notes',
  duration: '时长 Duration',
} as const;

/**
 * Formats a `KeySignature` bilingually without repeating accidental counts
 * (e.g. `C 大调 · C Major`, `A 大调 · A Major (3♯)`).
 */
export function formatKeySignatureBilingual(ks: KeySignature): string {
  const zh = ks.labelZh.trim();
  const en = ks.labelEn.trim();
  if (!en) return zh;
  if (!zh) return en;
  const zhBase = zh.replace(/\s*\([^)]*[♯♭][^)]*\)\s*$/, '').trim();
  return `${zhBase} · ${en}`;
}

const SIMP_TO_TRAD_MUSIC_MAP: ReadonlyArray<readonly [string, string]> = [
  ['大调', '大調'],
  ['小调', '小調'],
  ['充满', '充滿'],
  ['庄', '莊'],
  ['广', '廣'],
  ['泼', '潑'],
  ['欢', '歡'],
  ['优', '優'],
  ['轻', '輕'],
  ['带', '帶'],
  ['流动', '流動'],
  ['动', '動'],
  ['表现', '表現'],
  ['持续', '持續'],
  ['慢', '慢'],
  ['缓', '緩'],
  ['极', '極'],
  ['严', '嚴'],
  ['圆', '圓'],
  ['舞', '舞'],
  ['曲', '曲'],
  ['进', '進'],
  ['行', '行'],
  ['态', '態'],
  ['气', '氣'],
  ['略', '略'],
  ['表', '表'],
  ['情', '情'],
  ['过', '過'],
  ['满', '滿'],
  ['现', '現'],
  ['续', '續'],
  ['调', '調'],
  ['乐', '樂'],
  ['声', '聲'],
  ['节', '節'],
  ['激', '激'],
  ['拉格泰姆', '拉格泰姆'],
];

function toTraditionalMusicText(text: string): string {
  let out = text;
  for (const [simp, trad] of SIMP_TO_TRAD_MUSIC_MAP) {
    if (out.includes(simp)) out = out.split(simp).join(trad);
  }
  return out;
}

const PEDAL_LABELS_BY_LANG: Readonly<
  Record<AppLanguage, Readonly<Record<PedalType, { short: string; full: string }>>>
> = {
  'zh-Hans': {
    unaCorda: { short: '柔音 Una Corda', full: '柔音踏板 Una Corda' },
    sostenuto: { short: '持音 Sostenuto', full: '持音踏板 Sostenuto' },
    sustain: { short: '延音 Sustain', full: '延音踏板 Sustain' },
  },
  'zh-Hant': {
    unaCorda: { short: '柔音 Una Corda', full: '柔音踏板 Una Corda' },
    sostenuto: { short: '持音 Sostenuto', full: '持音踏板 Sostenuto' },
    sustain: { short: '延音 Sustain', full: '延音踏板 Sustain' },
  },
  en: {
    unaCorda: { short: 'Una Corda', full: 'Una Corda Pedal' },
    sostenuto: { short: 'Sostenuto', full: 'Sostenuto Pedal' },
    sustain: { short: 'Sustain', full: 'Sustain Pedal' },
  },
  ja: {
    unaCorda: { short: 'ウナ・コルダ', full: 'ウナ・コルダ（弱音ペダル）' },
    sostenuto: { short: 'ソステヌート', full: 'ソステヌートペダル' },
    sustain: { short: 'ダンパー', full: 'ダンパーペダル' },
  },
  ko: {
    unaCorda: { short: '우나 코르다', full: '우나 코르다 페달' },
    sostenuto: { short: '소스테누토', full: '소스테누토 페달' },
    sustain: { short: '댐퍼', full: '댐퍼(서스테인) 페달' },
  },
  fr: {
    unaCorda: { short: 'Una Corda', full: 'Pédale douce (Una Corda)' },
    sostenuto: { short: 'Sostenuto', full: 'Pédale tonale (Sostenuto)' },
    sustain: { short: 'Pédale forte', full: 'Pédale forte' },
  },
  de: {
    unaCorda: { short: 'Una Corda', full: 'Una-Corda-Pedal (Leisepedal)' },
    sostenuto: { short: 'Sostenuto', full: 'Sostenuto-Pedal' },
    sustain: { short: 'Haltepedal', full: 'Haltepedal (Dämpferpedal)' },
  },
  es: {
    unaCorda: { short: 'Una Corda', full: 'Pedal celeste (Una Corda)' },
    sostenuto: { short: 'Sostenuto', full: 'Pedal tonal (Sostenuto)' },
    sustain: { short: 'Resonancia', full: 'Pedal de resonancia' },
  },
};

const JA_TONIC_NAMES: Readonly<Record<string, string>> = {
  C: 'ハ', 'C#': '嬰ハ', Db: '変ニ', D: 'ニ', 'D#': '嬰ニ', Eb: '変ホ',
  E: 'ホ', F: 'ヘ', 'F#': '嬰ヘ', Gb: '変ト', G: 'ト', 'G#': '嬰ト',
  Ab: '変イ', A: 'イ', 'A#': '嬰イ', Bb: '変ロ', B: 'ロ',
  Cb: '変ハ', 'B#': '嬰ロ', 'E#': '嬰ホ', Fb: '変ヘ',
};

const KO_TONIC_NAMES: Readonly<Record<string, string>> = {
  C: '다', 'C#': '올림다', Db: '내림라', D: '라', 'D#': '올림라', Eb: '내림마',
  E: '마', F: '바', 'F#': '올림바', Gb: '내림사', G: '사', 'G#': '올림사',
  Ab: '내림가', A: '가', 'A#': '올림가', Bb: '내림나', B: '나',
  Cb: '내림다', 'B#': '올림나', 'E#': '올림마', Fb: '내림바',
};

const FR_TONIC_NAMES: Readonly<Record<string, string>> = {
  C: 'do', 'C#': 'do dièse', Db: 'ré bémol', D: 'ré', 'D#': 'ré dièse', Eb: 'mi bémol',
  E: 'mi', F: 'fa', 'F#': 'fa dièse', Gb: 'sol bémol', G: 'sol', 'G#': 'sol dièse',
  Ab: 'la bémol', A: 'la', 'A#': 'la dièse', Bb: 'si bémol', B: 'si',
  Cb: 'do bémol', 'B#': 'si dièse', 'E#': 'mi dièse', Fb: 'fa bémol',
};

const DE_MAJOR_TONIC_NAMES: Readonly<Record<string, string>> = {
  C: 'C', 'C#': 'Cis', Db: 'Des', D: 'D', 'D#': 'Dis', Eb: 'Es',
  E: 'E', F: 'F', 'F#': 'Fis', Gb: 'Ges', G: 'G', 'G#': 'Gis',
  Ab: 'As', A: 'A', 'A#': 'Ais', Bb: 'B', B: 'H',
  Cb: 'Ces', 'B#': 'His', 'E#': 'Eis', Fb: 'Fes',
};

const DE_MINOR_TONIC_NAMES: Readonly<Record<string, string>> = {
  C: 'c', 'C#': 'cis', Db: 'des', D: 'd', 'D#': 'dis', Eb: 'es',
  E: 'e', F: 'f', 'F#': 'fis', Gb: 'ges', G: 'g', 'G#': 'gis',
  Ab: 'as', A: 'a', 'A#': 'ais', Bb: 'b', B: 'h',
  Cb: 'ces', 'B#': 'his', 'E#': 'eis', Fb: 'fes',
};

const ES_TONIC_NAMES: Readonly<Record<string, string>> = {
  C: 'do', 'C#': 'do sostenido', Db: 're bemol', D: 're', 'D#': 're sostenido', Eb: 'mi bemol',
  E: 'mi', F: 'fa', 'F#': 'fa sostenido', Gb: 'sol bemol', G: 'sol', 'G#': 'sol sostenido',
  Ab: 'la bemol', A: 'la', 'A#': 'la sostenido', Bb: 'si bemol', B: 'si',
  Cb: 'do bemol', 'B#': 'si sostenido', 'E#': 'mi sostenido', Fb: 'fa bemol',
};

function formatSingleKeyPart(raw: string, resolved: AppLanguage): string {
  const m = raw.trim().match(/^([A-Ga-g])([♯♭#b]?)\s*(Major|Minor)(\s*\([^)]*\))?$/i);
  if (!m) return raw.trim();
  const [, letterRaw, accRaw, modeRaw, suffix = ''] = m;
  const letter = letterRaw.toUpperCase();
  const acc = accRaw === '♯' ? '#' : accRaw === '♭' ? 'b' : accRaw;
  const keyId = `${letter}${acc}`;
  const isMinor = modeRaw.toLowerCase() === 'minor';
  switch (resolved) {
    case 'ja': {
      const note = JA_TONIC_NAMES[keyId] ?? keyId;
      return `${note}${isMinor ? '短調' : '長調'}${suffix}`;
    }
    case 'ko': {
      const note = KO_TONIC_NAMES[keyId] ?? keyId;
      return `${note}${isMinor ? '단조' : '장조'}${suffix}`;
    }
    case 'fr': {
      const note = FR_TONIC_NAMES[keyId] ?? keyId.toLowerCase();
      return `${note} ${isMinor ? 'mineur' : 'majeur'}${suffix}`;
    }
    case 'de': {
      const note = isMinor
        ? DE_MINOR_TONIC_NAMES[keyId] ?? keyId.toLowerCase()
        : DE_MAJOR_TONIC_NAMES[keyId] ?? keyId;
      return `${note}-${isMinor ? 'Moll' : 'Dur'}${suffix}`;
    }
    case 'es': {
      const note = ES_TONIC_NAMES[keyId] ?? keyId.toLowerCase();
      return `${note} ${isMinor ? 'menor' : 'mayor'}${suffix}`;
    }
    default:
      return `${letter}${accRaw} ${isMinor ? 'Minor' : 'Major'}${suffix}`;
  }
}

/** Formats a compact localized key signature label for badges and cards. */
export function formatKeySignatureShort(
  ks: KeySignature,
  lang: LanguageLike = 'zh-Hans',
): string {
  const resolved = resolveAppLanguage(lang);
  if (resolved === 'zh-Hans') return ks.labelZh.trim() || ks.labelEn.trim();
  if (resolved === 'zh-Hant') {
    return toTraditionalMusicText(ks.labelZh.trim()) || ks.labelEn.trim();
  }
  const en = ks.labelEn.trim();
  if (!en) return toTraditionalMusicText(ks.labelZh.trim());
  if (resolved === 'en') return en;
  if (en.includes(' / ')) {
    return en
      .split(' / ')
      .map((part) => formatSingleKeyPart(part, resolved))
      .join(' / ');
  }
  return formatSingleKeyPart(en, resolved);
}

/** Formats a tempo marking according to active UI language. */
export function formatTempoMarking(
  marking: string,
  lang: LanguageLike = 'zh-Hans',
): string {
  const resolved = resolveAppLanguage(lang);
  if (resolved === 'zh-Hans') return formatTempoMarkingBilingual(marking);
  if (resolved === 'zh-Hant') {
    return toTraditionalMusicText(formatTempoMarkingBilingual(marking));
  }
  return marking.trim();
}

/** Formats a key signature according to active UI language. */
export function formatKeySignature(
  ks: KeySignature,
  lang: LanguageLike = 'zh-Hans',
): string {
  const resolved = resolveAppLanguage(lang);
  if (resolved === 'zh-Hans') return formatKeySignatureBilingual(ks);
  if (resolved === 'zh-Hant') {
    return toTraditionalMusicText(formatKeySignatureBilingual(ks));
  }
  return formatKeySignatureShort(ks, resolved);
}

/** Returns a compact or full localized pedal label. */
export function getPedalLabel(
  type: PedalType,
  lang: LanguageLike = 'zh-Hans',
  full = false,
): string {
  const resolved = resolveAppLanguage(lang);
  const entry = PEDAL_LABELS_BY_LANG[resolved][type];
  return full ? entry.full : entry.short;
}

function getKeySignatureAlterations(sharps: number): number[] {
  const alterations = [0, 0, 0, 0, 0, 0, 0];
  const clamped = Math.max(-7, Math.min(7, Math.trunc(sharps)));
  if (clamped > 0) {
    for (let i = 0; i < clamped; i++) {
      alterations[SHARP_ORDER[i]] = 1;
    }
  } else if (clamped < 0) {
    for (let i = 0; i < -clamped; i++) {
      alterations[FLAT_ORDER[i]] = -1;
    }
  }
  return alterations;
}

function findSpellingByAlteration(
  midi: number,
  alteration: -1 | 0 | 1,
): { letterIndex: number; octave: number; alteration: -1 | 0 | 1 } | null {
  const baseOctave = Math.floor(midi / 12) - 1;
  for (let octOffset = -1; octOffset <= 1; octOffset++) {
    const octave = baseOctave + octOffset;
    for (let letterIndex = 0; letterIndex < 7; letterIndex++) {
      const naturalMidi = (octave + 1) * 12 + LETTER_BASE_PC[letterIndex];
      if (naturalMidi + alteration === midi) {
        return { letterIndex, octave, alteration };
      }
    }
  }
  return null;
}

/**
 * Computes grand-staff vertical position and displayed accidental symbol for a
 * MIDI note under the given key signature.
 *
 * Step convention: C4 = 0, D4 = 1, E4 = 2, F4 = 3, G4 = 4, A4 = 5, B4 = 6,
 * C5 = 7, B3 = -1, C3 = -7.
 *
 * Notes already altered by the key signature (e.g. F#4 in G major, Bb4 in
 * F major) return `accidentalSymbol: null`. Naturalized notes affected by the
 * key signature (e.g. F4 in G major) return `♮`.
 */
export function midiToStaffPosition(
  midi: number,
  keySignature: KeySignature,
  accidental?: 'sharp' | 'flat' | 'natural',
): { diatonicStep: number; accidentalSymbol: '♯' | '♭' | '♮' | null } {
  const rounded = Math.round(midi);
  const sigAlts = getKeySignatureAlterations(keySignature.sharps);
  const preferFlats = keySignature.sharps < 0;

  let spelling: {
    letterIndex: number;
    octave: number;
    alteration: -1 | 0 | 1;
  } | null = null;

  if (accidental === 'sharp') {
    spelling = findSpellingByAlteration(rounded, 1);
  } else if (accidental === 'flat') {
    spelling = findSpellingByAlteration(rounded, -1);
  } else if (accidental === 'natural') {
    spelling = findSpellingByAlteration(rounded, 0);
  }

  if (!spelling) {
    // Prefer natural white-key spelling first (so F4 in G major renders as F♮).
    spelling = findSpellingByAlteration(rounded, 0);
  }

  if (!spelling) {
    // Black key: check whether the key signature natively supplies a sharp or flat.
    const sharpSpell = findSpellingByAlteration(rounded, 1);
    const flatSpell = findSpellingByAlteration(rounded, -1);

    if (sharpSpell && sigAlts[sharpSpell.letterIndex] === 1) {
      spelling = sharpSpell;
    } else if (flatSpell && sigAlts[flatSpell.letterIndex] === -1) {
      spelling = flatSpell;
    } else {
      spelling = preferFlats ? flatSpell ?? sharpSpell : sharpSpell ?? flatSpell;
    }
  }

  // Fallback should never occur for valid integer MIDI pitches.
  if (!spelling) {
    const octave = Math.floor(rounded / 12) - 1;
    return { diatonicStep: (octave - 4) * 7, accidentalSymbol: null };
  }

  const diatonicStep = (spelling.octave - 4) * 7 + spelling.letterIndex;
  const sigAlt = sigAlts[spelling.letterIndex] ?? 0;

  let accidentalSymbol: '♯' | '♭' | '♮' | null = null;
  if (spelling.alteration !== sigAlt) {
    if (spelling.alteration === 1) accidentalSymbol = '♯';
    else if (spelling.alteration === -1) accidentalSymbol = '♭';
    else accidentalSymbol = '♮';
  }

  return { diatonicStep, accidentalSymbol };
}

export interface KeyGeometrySpec {
  midi: number;
  isBlack: boolean;
  x: number;
  width: number;
  depth: number;
  height: number;
  whiteIndex: number;
}

const WHITE_INDEX_BY_MIDI: number[] = [];
(() => {
  let whiteIdx = 0;
  for (let m = KEY_RANGE.MIN_MIDI; m <= KEY_RANGE.MAX_MIDI; m++) {
    if (isBlackKey(m)) {
      // Associate each black key with its immediately preceding white key.
      WHITE_INDEX_BY_MIDI[m] = whiteIdx - 1;
    } else {
      WHITE_INDEX_BY_MIDI[m] = whiteIdx;
      whiteIdx++;
    }
  }
})();

function whiteIndexToX(whiteIndex: number): number {
  return (whiteIndex - (TOTAL_WHITE_KEYS - 1) / 2) * WHITE_KEY_PITCH;
}

/**
 * Returns exact 3D placement and dimensions for any key on the 88-key piano
 * (MIDI 21..108), symmetrically centered around `x = 0`.
 *
 * For black keys, `whiteIndex` is the index of the white key immediately to
 * the left of the black key.
 */
export function getKeyGeometrySpec(midi: number): KeyGeometrySpec {
  const clamped = Math.max(
    KEY_RANGE.MIN_MIDI,
    Math.min(KEY_RANGE.MAX_MIDI, Math.round(midi)),
  );
  const black = isBlackKey(clamped);
  const whiteIndex = WHITE_INDEX_BY_MIDI[clamped];

  if (!black) {
    return {
      midi: clamped,
      isBlack: false,
      x: whiteIndexToX(whiteIndex),
      width: WHITE_KEY_WIDTH,
      depth: WHITE_KEY_DEPTH,
      height: WHITE_KEY_HEIGHT,
      whiteIndex,
    };
  }

  const pc = positiveMod(clamped, 12);
  const prevWhiteX = whiteIndexToX(whiteIndex);
  const nextWhiteX = whiteIndexToX(whiteIndex + 1);
  const opticalOffset = (BLACK_KEY_OPTICAL_OFFSETS[pc] ?? 0) * WHITE_KEY_PITCH;

  return {
    midi: clamped,
    isBlack: true,
    x: (prevWhiteX + nextWhiteX) / 2 + opticalOffset,
    width: BLACK_KEY_WIDTH,
    depth: BLACK_KEY_DEPTH,
    height: BLACK_KEY_HEIGHT,
    whiteIndex,
  };
}

/**
 * Computes MIDI range and horizontal X span of a set of notes for smart camera
 * framing. Falls back to C3..C5 if `notes` is empty.
 */
export function getSongMidiBounds(notes: { midi: number }[]): {
  minMidi: number;
  maxMidi: number;
  centerX: number;
  width: number;
} {
  if (notes.length === 0) {
    const minSpec = getKeyGeometrySpec(48);
    const maxSpec = getKeyGeometrySpec(72);
    const leftEdge = minSpec.x - minSpec.width / 2;
    const rightEdge = maxSpec.x + maxSpec.width / 2;
    return {
      minMidi: 48,
      maxMidi: 72,
      centerX: (leftEdge + rightEdge) / 2,
      width: rightEdge - leftEdge,
    };
  }

  let minMidi = notes[0].midi;
  let maxMidi = notes[0].midi;
  for (let i = 1; i < notes.length; i++) {
    const m = notes[i].midi;
    if (m < minMidi) minMidi = m;
    if (m > maxMidi) maxMidi = m;
  }

  const minSpec = getKeyGeometrySpec(minMidi);
  const maxSpec = getKeyGeometrySpec(maxMidi);
  const leftEdge = minSpec.x - minSpec.width / 2;
  const rightEdge = maxSpec.x + maxSpec.width / 2;

  return {
    minMidi: minSpec.midi,
    maxMidi: maxSpec.midi,
    centerX: (leftEdge + rightEdge) / 2,
    width: rightEdge - leftEdge,
  };
}

/** Formats a duration in seconds as `mm:ss`. */
export function formatTime(seconds: number): string {
  const safe = Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0;
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
