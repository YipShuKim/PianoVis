import { AppLanguage, AppLanguageStore, isChineseLanguage } from '../app/AppLanguage';
import {
  DynamicMarking,
  Hand,
  KeySignature,
  NoteBadgeMode,
  NoteEvent,
  SolfegeSystem,
  SongCatalogEntry,
  TimeSignature,
  TimeSignatureChange
} from './PianoModels';

export interface KeyGeometrySpec {
  midi: number;
  isBlack: boolean;
  x: number;
  width: number;
  depth: number;
  height: number;
  whiteIndex: number;
}

export interface StaffPosition {
  diatonicStep: number;
  accidentalSymbol?: string;
}

export interface MeasureInfo {
  measure: number;
  beatInMeasure: number;
  isPickup: boolean;
  timeSignature: TimeSignature;
  beatsPerMeasure: number;
}

export interface SolfegeDetails {
  label: string;
  syllable: string;
  degreeNumber: number;
}

const BLACK_KEY_PITCH_CLASSES: ReadonlySet<number> = new Set<number>([1, 3, 6, 8, 10]);

const NOTE_NAMES_SHARP: ReadonlyArray<string> = [
  'C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'
];
const NOTE_NAMES_FLAT: ReadonlyArray<string> = [
  'C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'
];

const SOLFEGE_DISPLAY_SHARP: ReadonlyArray<string> = [
  'Do', 'Do♯', 'Re', 'Re♯', 'Mi', 'Fa', 'Fa♯', 'Sol', 'Sol♯', 'La', 'La♯', 'Si'
];
const SOLFEGE_DISPLAY_FLAT: ReadonlyArray<string> = [
  'Do', 'Re♭', 'Re', 'Mi♭', 'Mi', 'Fa', 'Sol♭', 'Sol', 'La♭', 'La', 'Si♭', 'Si'
];

const SOLFEGE_SYLLABLE_SHARP: ReadonlyArray<string> = [
  'do', 'do', 're', 're', 'mi', 'fa', 'fa', 'sol', 'sol', 'la', 'la', 'si'
];
const SOLFEGE_SYLLABLE_FLAT: ReadonlyArray<string> = [
  'do', 're', 're', 'mi', 'mi', 'fa', 'sol', 'sol', 'la', 'la', 'si', 'si'
];

const DEGREE_NUMBERS_SHARP: ReadonlyArray<number> = [
  1, 1, 2, 2, 3, 4, 4, 5, 5, 6, 6, 7
];
const DEGREE_NUMBERS_FLAT: ReadonlyArray<number> = [
  1, 2, 2, 3, 3, 4, 5, 5, 6, 6, 7, 7
];

const JIANPU_SHARP: ReadonlyArray<string> = [
  '1', '♯1', '2', '♯2', '3', '4', '♯4', '5', '♯5', '6', '♯6', '7'
];
const JIANPU_FLAT: ReadonlyArray<string> = [
  '1', '♭2', '2', '♭3', '3', '4', '♭5', '5', '♭6', '6', '♭7', '7'
];

const LETTER_BASE_PC: ReadonlyArray<number> = [0, 2, 4, 5, 7, 9, 11];
const SHARP_ORDER: ReadonlyArray<number> = [3, 0, 4, 1, 5, 2, 6];
const FLAT_ORDER: ReadonlyArray<number> = [6, 2, 5, 1, 4, 0, 3];

function createOpticalOffsetMap(): Map<number, number> {
  const m = new Map<number, number>();
  m.set(1, -0.07);
  m.set(3, 0.07);
  m.set(6, -0.08);
  m.set(8, 0.0);
  m.set(10, 0.08);
  return m;
}

const BLACK_KEY_OPTICAL_OFFSETS: Map<number, number> = createOpticalOffsetMap();

function createTonicPitchClassMap(): Map<string, number> {
  const m = new Map<string, number>();
  m.set('C', 0); m.set('B#', 0); m.set('B♯', 0);
  m.set('C#', 1); m.set('C♯', 1); m.set('Db', 1); m.set('D♭', 1);
  m.set('D', 2);
  m.set('D#', 3); m.set('D♯', 3); m.set('Eb', 3); m.set('E♭', 3);
  m.set('E', 4); m.set('Fb', 4); m.set('F♭', 4);
  m.set('F', 5); m.set('E#', 5); m.set('E♯', 5);
  m.set('F#', 6); m.set('F♯', 6); m.set('Gb', 6); m.set('G♭', 6);
  m.set('G', 7);
  m.set('G#', 8); m.set('G♯', 8); m.set('Ab', 8); m.set('A♭', 8);
  m.set('A', 9);
  m.set('A#', 10); m.set('A♯', 10); m.set('Bb', 10); m.set('B♭', 10);
  m.set('B', 11); m.set('Cb', 11); m.set('C♭', 11);
  return m;
}

const TONIC_PITCH_CLASS_MAP: Map<string, number> = createTonicPitchClassMap();

function makeStringMap(pairs: ReadonlyArray<[string, string]>): Map<string, string> {
  const map = new Map<string, string>();
  for (let i = 0; i < pairs.length; i++) {
    map.set(pairs[i][0], pairs[i][1]);
  }
  return map;
}

const TEMPO_MARKING_ZH: Map<string, string> = makeStringMap([
  ['adagio', '柔板'],
  ['adagio / allegro', '柔板 / 快板'],
  ['adagio cantabile', '如歌的柔板'],
  ['adagio sostenuto', '持续的柔板'],
  ['allegretto', '小快板'],
  ['allegro', '快板'],
  ['allegro con brio', '充满活力的快板'],
  ['allegro moderato', '中庸的快板'],
  ['animato', '活泼地'],
  ['andante', '行板'],
  ['andante con moto', '流动的行板'],
  ['andante espressivo', '富有表现力的行板'],
  ['andante non troppo', '不太慢的行板'],
  ['andante très expressif', '富有表现力的行板'],
  ['andantino', '小行板'],
  ['andantino con moto', '流动的小行板'],
  ['larghetto', '小广板'],
  ['largo', '广板'],
  ['largo / moderato', '广板 / 中板'],
  ['lent', '慢板'],
  ['lent et douloureux', '缓慢而悲痛地'],
  ['lento con gran espressione', '充满深情的慢板'],
  ['moderato', '中板'],
  ['not fast (ragtime)', '不快（拉格泰姆）'],
  ['poco allegro, con affetto', '稍快板，深情地'],
  ['poco moto', '略带流动'],
  ['presto', '急板'],
  ['presto agitato', '激动的急板'],
  ['sehr langsam', '极慢'],
  ['tempo di marcia', '进行曲速度'],
  ['tempo di valse', '圆舞曲速度'],
  ['tempo giusto', '严格按速度']
]);

const TEMPO_WORD_ZH: Map<string, string> = makeStringMap([
  ['grave', '庄板'], ['largo', '广板'], ['larghetto', '小广板'], ['lento', '慢板'], ['lent', '慢板'],
  ['adagio', '柔板'], ['andante', '行板'], ['andantino', '小行板'], ['moderato', '中板'], ['allegretto', '小快板'],
  ['allegro', '快板'], ['animato', '活泼地'], ['vivace', '活泼的快板'], ['vivo', '生动地'], ['presto', '急板'],
  ['prestissimo', '最急板'], ['cantabile', '如歌地'], ['sostenuto', '持续地'], ['espressivo', '富有表现力'],
  ['expressif', '富有表现力'], ['très', '非常'], ['tres', '非常'], ['agitato', '激动地'], ['brio', '活力'],
  ['moto', '流动'], ['poco', '略微'], ['non', '不'], ['troppo', '过分'], ['ma', '但'], ['con', '带'],
  ['gran', '极大'], ['espressione', '表情'], ['affetto', '深情'], ['tempo', '速度'], ['marcia', '进行曲'],
  ['valse', '圆舞曲'], ['giusto', '严格'], ['sehr', '极'], ['langsam', '慢'], ['douloureux', '悲痛地'],
  ['et', '而'], ['di', ''], ['ragtime', '拉格泰姆'], ['fast', '快'], ['not', '不']
]);

const JAPANESE_TONICS: Map<string, string> = makeStringMap([
  ['C', 'ハ'], ['C#', '嬰ハ'], ['Db', '変ニ'], ['D', 'ニ'], ['D#', '嬰ニ'], ['Eb', '変ホ'],
  ['E', 'ホ'], ['F', 'ヘ'], ['F#', '嬰ヘ'], ['Gb', '変ト'], ['G', 'ト'], ['G#', '嬰ト'],
  ['Ab', '変イ'], ['A', 'イ'], ['A#', '嬰イ'], ['Bb', '変ロ'], ['B', 'ロ'],
  ['Cb', '変ハ'], ['B#', '嬰ロ'], ['E#', '嬰ホ'], ['Fb', '変ヘ']
]);

const KOREAN_TONICS: Map<string, string> = makeStringMap([
  ['C', '다'], ['C#', '올림다'], ['Db', '내림라'], ['D', '라'], ['D#', '올림라'], ['Eb', '내림마'],
  ['E', '마'], ['F', '바'], ['F#', '올림바'], ['Gb', '내림사'], ['G', '사'], ['G#', '올림사'],
  ['Ab', '내림가'], ['A', '가'], ['A#', '올림가'], ['Bb', '내림나'], ['B', '나'],
  ['Cb', '내림다'], ['B#', '올림나'], ['E#', '올림마'], ['Fb', '내림바']
]);

const FRENCH_TONICS: Map<string, string> = makeStringMap([
  ['C', 'do'], ['C#', 'do dièse'], ['Db', 'ré bémol'], ['D', 'ré'], ['D#', 'ré dièse'], ['Eb', 'mi bémol'],
  ['E', 'mi'], ['F', 'fa'], ['F#', 'fa dièse'], ['Gb', 'sol bémol'], ['G', 'sol'], ['G#', 'sol dièse'],
  ['Ab', 'la bémol'], ['A', 'la'], ['A#', 'la dièse'], ['Bb', 'si bémol'], ['B', 'si'],
  ['Cb', 'do bémol'], ['B#', 'si dièse'], ['E#', 'mi dièse'], ['Fb', 'fa bémol']
]);

const GERMAN_MAJOR_TONICS: Map<string, string> = makeStringMap([
  ['C', 'C'], ['C#', 'Cis'], ['Db', 'Des'], ['D', 'D'], ['D#', 'Dis'], ['Eb', 'Es'],
  ['E', 'E'], ['F', 'F'], ['F#', 'Fis'], ['Gb', 'Ges'], ['G', 'G'], ['G#', 'Gis'],
  ['Ab', 'As'], ['A', 'A'], ['A#', 'Ais'], ['Bb', 'B'], ['B', 'H'],
  ['Cb', 'Ces'], ['B#', 'His'], ['E#', 'Eis'], ['Fb', 'Fes']
]);

const GERMAN_MINOR_TONICS: Map<string, string> = makeStringMap([
  ['C', 'c'], ['C#', 'cis'], ['Db', 'des'], ['D', 'd'], ['D#', 'dis'], ['Eb', 'es'],
  ['E', 'e'], ['F', 'f'], ['F#', 'fis'], ['Gb', 'ges'], ['G', 'g'], ['G#', 'gis'],
  ['Ab', 'as'], ['A', 'a'], ['A#', 'ais'], ['Bb', 'b'], ['B', 'h'],
  ['Cb', 'ces'], ['B#', 'his'], ['E#', 'eis'], ['Fb', 'fes']
]);

const SPANISH_TONICS: Map<string, string> = makeStringMap([
  ['C', 'do'], ['C#', 'do sostenido'], ['Db', 're bemol'], ['D', 're'], ['D#', 're sostenido'], ['Eb', 'mi bemol'],
  ['E', 'mi'], ['F', 'fa'], ['F#', 'fa sostenido'], ['Gb', 'sol bemol'], ['G', 'sol'], ['G#', 'sol sostenido'],
  ['Ab', 'la bemol'], ['A', 'la'], ['A#', 'la sostenido'], ['Bb', 'si bemol'], ['B', 'si'],
  ['Cb', 'do bemol'], ['B#', 'si sostenido'], ['E#', 'mi sostenido'], ['Fb', 'fa bemol']
]);

const TRADITIONAL_MUSIC_PAIRS: ReadonlyArray<[string, string]> = [
  ['大调', '大調'], ['小调', '小調'], ['充满', '充滿'], ['庄', '莊'], ['广', '廣'], ['泼', '潑'],
  ['欢', '歡'], ['优', '優'], ['轻', '輕'], ['带', '帶'], ['流动', '流動'], ['动', '動'],
  ['表现', '表現'], ['持续', '持續'], ['缓', '緩'], ['极', '極'], ['严', '嚴'], ['圆', '圓'],
  ['进', '進'], ['态', '態'], ['气', '氣'], ['过', '過'], ['满', '滿'], ['现', '現'],
  ['续', '續'], ['调', '調'], ['乐', '樂'], ['声', '聲'], ['节', '節'], ['激', '激']
];

const KEY_LABEL_REGEX: RegExp = /^([A-Ga-g])([♯♭#b]?)\s*(Major|Minor)(\s*\([^)]*\))?$/i;

interface PitchSpelling {
  letterIndex: number;
  octave: number;
  alteration: number;
}

export class MusicTheory {
  static readonly MIN_MIDI: number = 21;
  static readonly MAX_MIDI: number = 108;
  static readonly TOTAL_KEYS: number = 88;
  static readonly TOTAL_WHITE_KEYS: number = 52;

  static readonly WHITE_KEY_WIDTH: number = 0.23;
  static readonly WHITE_KEY_GAP: number = 0.012;
  static readonly WHITE_KEY_PITCH: number = MusicTheory.WHITE_KEY_WIDTH + MusicTheory.WHITE_KEY_GAP;
  static readonly WHITE_KEY_DEPTH: number = 1.48;
  static readonly WHITE_KEY_HEIGHT: number = 0.22;

  static readonly BLACK_KEY_WIDTH: number = 0.142;
  static readonly BLACK_KEY_DEPTH: number = 0.94;
  static readonly BLACK_KEY_HEIGHT: number = 0.20;

  static readonly KEYBOARD_TOTAL_WIDTH: number =
    MusicTheory.TOTAL_WHITE_KEYS * MusicTheory.WHITE_KEY_PITCH - MusicTheory.WHITE_KEY_GAP;

  static readonly KEY_BACK_Z: number = -MusicTheory.WHITE_KEY_DEPTH * 0.5;
  static readonly KEY_FRONT_Z: number = MusicTheory.WHITE_KEY_DEPTH * 0.5;
  static readonly WHITE_KEY_CENTER_Z: number = 0;
  static readonly BLACK_KEY_CENTER_Z: number = MusicTheory.KEY_BACK_Z + MusicTheory.BLACK_KEY_DEPTH * 0.5;
  static readonly WHITE_KEY_TOP_Y: number = MusicTheory.WHITE_KEY_HEIGHT;

  private static whiteIndexTable: number[] = MusicTheory.buildWhiteIndexTable();
  private static keySpecTable: KeyGeometrySpec[] = MusicTheory.buildKeySpecTable();

  private static buildWhiteIndexTable(): number[] {
    const table: number[] = new Array<number>(MusicTheory.MAX_MIDI + 1).fill(0);
    let whiteIdx = 0;
    for (let midi = MusicTheory.MIN_MIDI; midi <= MusicTheory.MAX_MIDI; midi++) {
      if (BLACK_KEY_PITCH_CLASSES.has(MusicTheory.positiveMod(midi, 12))) {
        table[midi] = Math.max(0, whiteIdx - 1);
      } else {
        table[midi] = whiteIdx;
        whiteIdx++;
      }
    }
    return table;
  }

  private static buildKeySpecTable(): KeyGeometrySpec[] {
    const specs: KeyGeometrySpec[] = [];
    for (let midi = MusicTheory.MIN_MIDI; midi <= MusicTheory.MAX_MIDI; midi++) {
      const pc = MusicTheory.positiveMod(midi, 12);
      const isBlack = BLACK_KEY_PITCH_CLASSES.has(pc);
      const whiteIdx = MusicTheory.whiteIndexTable[midi];
      if (!isBlack) {
        specs.push({
          midi,
          isBlack: false,
          x: MusicTheory.whiteIndexToX(whiteIdx),
          width: MusicTheory.WHITE_KEY_WIDTH,
          depth: MusicTheory.WHITE_KEY_DEPTH,
          height: MusicTheory.WHITE_KEY_HEIGHT,
          whiteIndex: whiteIdx
        });
      } else {
        const prevX = MusicTheory.whiteIndexToX(whiteIdx);
        const nextX = MusicTheory.whiteIndexToX(whiteIdx + 1);
        const optical = (BLACK_KEY_OPTICAL_OFFSETS.get(pc) ?? 0) * MusicTheory.WHITE_KEY_PITCH;
        specs.push({
          midi,
          isBlack: true,
          x: (prevX + nextX) * 0.5 + optical,
          width: MusicTheory.BLACK_KEY_WIDTH,
          depth: MusicTheory.BLACK_KEY_DEPTH,
          height: MusicTheory.BLACK_KEY_HEIGHT,
          whiteIndex: whiteIdx
        });
      }
    }
    return specs;
  }

  static positiveMod(value: number, modulus: number): number {
    return ((value % modulus) + modulus) % modulus;
  }

  static isBlackKey(midi: number): boolean {
    return BLACK_KEY_PITCH_CLASSES.has(MusicTheory.positiveMod(midi, 12));
  }

  static whiteKeyIndex(midi: number): number {
    const clamped = Math.max(MusicTheory.MIN_MIDI, Math.min(MusicTheory.MAX_MIDI, Math.trunc(midi)));
    return MusicTheory.whiteIndexTable[clamped];
  }

  static whiteIndexToX(whiteIndex: number): number {
    return (whiteIndex - (MusicTheory.TOTAL_WHITE_KEYS - 1) * 0.5) * MusicTheory.WHITE_KEY_PITCH;
  }

  static keyCenterX(midi: number): number {
    return MusicTheory.keyGeometrySpec(midi).x;
  }

  static keyGeometrySpec(midi: number): KeyGeometrySpec {
    const clamped = Math.max(MusicTheory.MIN_MIDI, Math.min(MusicTheory.MAX_MIDI, Math.trunc(midi)));
    return MusicTheory.keySpecTable[clamped - MusicTheory.MIN_MIDI];
  }

  static midiToFreq(midi: number, detuneCents: number = 0): number {
    return 440.0 * Math.pow(2.0, (midi - 69 + detuneCents / 100.0) / 12.0);
  }

  static noteName(midi: number, preferFlats: boolean = false): string {
    const pc = MusicTheory.positiveMod(midi, 12);
    const octave = Math.floor(midi / 12.0) - 1;
    const name = preferFlats ? NOTE_NAMES_FLAT[pc] : NOTE_NAMES_SHARP[pc];
    return `${name}${octave}`;
  }

  static movableDoRootPc(keySignature?: KeySignature): number {
    if (keySignature === undefined) {
      return 0;
    }
    const raw = keySignature.tonic.trim();
    if (raw.length === 0) {
      return 0;
    }
    const normalized = raw.charAt(0).toUpperCase() + raw.slice(1);
    const tonicPc = TONIC_PITCH_CLASS_MAP.get(normalized) ?? 0;
    return keySignature.mode.toLowerCase() === 'minor'
      ? MusicTheory.positiveMod(tonicPc + 3, 12)
      : tonicPc;
  }

  static midiToSolfege(
    midi: number,
    keySignature?: KeySignature,
    system: SolfegeSystem = SolfegeSystem.Fixed
  ): string {
    const preferFlats = (keySignature?.sharps ?? 0) < 0;
    const rootPc = system === SolfegeSystem.Movable ? MusicTheory.movableDoRootPc(keySignature) : 0;
    const pc = MusicTheory.positiveMod(midi - rootPc, 12);
    return preferFlats ? SOLFEGE_DISPLAY_FLAT[pc] : SOLFEGE_DISPLAY_SHARP[pc];
  }

  static solfegeDetails(
    midi: number,
    keySignature: KeySignature | undefined,
    system: SolfegeSystem
  ): SolfegeDetails {
    const preferFlats = (keySignature?.sharps ?? 0) < 0;
    const rootPc = system === SolfegeSystem.Movable ? MusicTheory.movableDoRootPc(keySignature) : 0;
    const pc = MusicTheory.positiveMod(midi - rootPc, 12);
    if (preferFlats) {
      return {
        label: SOLFEGE_DISPLAY_FLAT[pc],
        syllable: SOLFEGE_SYLLABLE_FLAT[pc],
        degreeNumber: DEGREE_NUMBERS_FLAT[pc]
      };
    }
    return {
      label: SOLFEGE_DISPLAY_SHARP[pc],
      syllable: SOLFEGE_SYLLABLE_SHARP[pc],
      degreeNumber: DEGREE_NUMBERS_SHARP[pc]
    };
  }

  static midiToJianpu(
    midi: number,
    keySignature?: KeySignature,
    system: SolfegeSystem = SolfegeSystem.Fixed
  ): string {
    const preferFlats = (keySignature?.sharps ?? 0) < 0;
    const rootPc = system === SolfegeSystem.Movable ? MusicTheory.movableDoRootPc(keySignature) : 0;
    const shifted = midi - rootPc;
    const pc = MusicTheory.positiveMod(shifted, 12);
    const octave = Math.floor(shifted / 12.0) - 1;
    const base = preferFlats ? JIANPU_FLAT[pc] : JIANPU_SHARP[pc];
    const octDiff = octave - 4;
    if (octDiff > 0) {
      return base + '⁺'.repeat(Math.min(octDiff, 3));
    }
    if (octDiff < 0) {
      return base + '₋'.repeat(Math.min(-octDiff, 3));
    }
    return base;
  }

  static formatNoteBadge(
    note: NoteEvent,
    mode: NoteBadgeMode,
    keySignature: KeySignature | undefined,
    solfegeSystem: SolfegeSystem
  ): string {
    switch (mode) {
      case NoteBadgeMode.Finger:
        return note.finger > 0 ? String(note.finger) : '';
      case NoteBadgeMode.Solfege:
        return MusicTheory.midiToSolfege(note.midi, keySignature, solfegeSystem);
      case NoteBadgeMode.Note: {
        const preferFlats = (keySignature?.sharps ?? 0) < 0;
        return MusicTheory.noteName(note.midi, preferFlats)
          .replace(/#/g, '♯')
          .replace(/b/g, '♭');
      }
      case NoteBadgeMode.Jianpu:
        return MusicTheory.midiToJianpu(note.midi, keySignature, solfegeSystem);
      case NoteBadgeMode.None:
        return '';
    }
  }

  private static keySignatureAlterations(sharps: number): number[] {
    const alts: number[] = [0, 0, 0, 0, 0, 0, 0];
    const clamped = Math.max(-7, Math.min(7, Math.trunc(sharps)));
    if (clamped > 0) {
      for (let i = 0; i < clamped; i++) {
        alts[SHARP_ORDER[i]] = 1;
      }
    } else if (clamped < 0) {
      for (let i = 0; i < -clamped; i++) {
        alts[FLAT_ORDER[i]] = -1;
      }
    }
    return alts;
  }

  private static findSpelling(midi: number, alteration: number): PitchSpelling | undefined {
    const baseOctave = Math.floor(midi / 12.0) - 1;
    for (let octOffset = -1; octOffset <= 1; octOffset++) {
      const octave = baseOctave + octOffset;
      for (let letterIndex = 0; letterIndex < 7; letterIndex++) {
        const naturalMidi = (octave + 1) * 12 + LETTER_BASE_PC[letterIndex];
        if (naturalMidi + alteration === midi) {
          return { letterIndex, octave, alteration };
        }
      }
    }
    return undefined;
  }

  static midiToStaffStep(
    midi: number,
    keySignature: KeySignature,
    _hand: Hand = Hand.Right,
    accidental?: string
  ): StaffPosition {
    const sigAlts = MusicTheory.keySignatureAlterations(keySignature.sharps);
    const preferFlats = keySignature.sharps < 0;

    let spelling: PitchSpelling | undefined = undefined;
    if (accidental === 'sharp') {
      spelling = MusicTheory.findSpelling(midi, 1);
    } else if (accidental === 'flat') {
      spelling = MusicTheory.findSpelling(midi, -1);
    } else if (accidental === 'natural') {
      spelling = MusicTheory.findSpelling(midi, 0);
    }

    if (spelling === undefined) {
      spelling = MusicTheory.findSpelling(midi, 0);
    }

    if (spelling === undefined) {
      const sharpSpell = MusicTheory.findSpelling(midi, 1);
      const flatSpell = MusicTheory.findSpelling(midi, -1);
      if (sharpSpell !== undefined && sigAlts[sharpSpell.letterIndex] === 1) {
        spelling = sharpSpell;
      } else if (flatSpell !== undefined && sigAlts[flatSpell.letterIndex] === -1) {
        spelling = flatSpell;
      } else {
        spelling = preferFlats ? (flatSpell ?? sharpSpell) : (sharpSpell ?? flatSpell);
      }
    }

    if (spelling === undefined) {
      const octave = Math.floor(midi / 12.0) - 1;
      return { diatonicStep: (octave - 4) * 7 };
    }

    const diatonicStep = (spelling.octave - 4) * 7 + spelling.letterIndex;
    const sigAlt = sigAlts[spelling.letterIndex];
    let symbol: string | undefined = undefined;
    if (spelling.alteration !== sigAlt) {
      if (spelling.alteration === 1) {
        symbol = '♯';
      } else if (spelling.alteration === -1) {
        symbol = '♭';
      } else {
        symbol = '♮';
      }
    }
    return { diatonicStep, accidentalSymbol: symbol };
  }

  static beatsPerMeasure(ts: TimeSignature): number {
    const denom = Math.max(1, ts.denominator);
    return Math.max(1, ts.numerator) * (4.0 / denom);
  }

  static beatToMeasureInfoForSong(beat: number, songMeta: SongCatalogEntry): MeasureInfo {
    return MusicTheory.beatToMeasureInfo(
      beat,
      songMeta.timeSignature,
      songMeta.pickupBeats ?? 0,
      songMeta.timeSignatureChanges
    );
  }

  static beatToMeasureInfo(
    beat: number,
    timeSignature: TimeSignature,
    pickupBeats: number = 0,
    timeSignatureChanges?: TimeSignatureChange[]
  ): MeasureInfo {
    const eps = 1e-9;
    const pickup = pickupBeats > 0 ? pickupBeats : 0;
    const initialBpm = MusicTheory.beatsPerMeasure(timeSignature);

    if (pickup > 0 && beat + eps < pickup) {
      return {
        measure: 0,
        beatInMeasure: Math.max(0, beat),
        isPickup: true,
        timeSignature,
        beatsPerMeasure: initialBpm
      };
    }

    if (timeSignatureChanges === undefined || timeSignatureChanges.length === 0) {
      const shifted = Math.max(0, beat - pickup) + eps;
      const measure = Math.floor(shifted / initialBpm) + 1;
      const rawInMeasure = shifted % initialBpm;
      return {
        measure,
        beatInMeasure: Math.max(0, rawInMeasure - eps),
        isPickup: false,
        timeSignature,
        beatsPerMeasure: initialBpm
      };
    }

    const sortedChanges = timeSignatureChanges.slice().sort((a, b) => a.beat - b.beat);
    let curBeat = pickup;
    let curMeasure = 1;
    let curTs: TimeSignature = timeSignature;
    let curBpm = initialBpm;

    for (let i = 0; i < sortedChanges.length; i++) {
      const change = sortedChanges[i];
      const changeBeat = Math.max(curBeat, change.beat);
      if (beat + eps < changeBeat) {
        break;
      }
      const span = changeBeat - curBeat;
      if (span > eps) {
        const fullMeasures = Math.floor((span + eps) / curBpm);
        curMeasure += Math.max(0, fullMeasures);
        curBeat = changeBeat;
      }
      curTs = { numerator: change.numerator, denominator: change.denominator };
      curBpm = MusicTheory.beatsPerMeasure(curTs);
    }

    const remaining = Math.max(0, beat - curBeat) + eps;
    const addedMeasures = Math.floor(remaining / curBpm);
    const rawInMeasure = remaining % curBpm;
    return {
      measure: curMeasure + addedMeasures,
      beatInMeasure: Math.max(0, rawInMeasure - eps),
      isPickup: false,
      timeSignature: curTs,
      beatsPerMeasure: curBpm
    };
  }

  static velocityToDynamic(velocity: number): DynamicMarking {
    const midiVel = velocity <= 1.0 ? velocity * 127.0 : velocity;
    if (midiVel < 30) {
      return DynamicMarking.PP;
    }
    if (midiVel < 50) {
      return DynamicMarking.P;
    }
    if (midiVel < 70) {
      return DynamicMarking.MP;
    }
    if (midiVel < 90) {
      return DynamicMarking.MF;
    }
    if (midiVel < 110) {
      return DynamicMarking.F;
    }
    return DynamicMarking.FF;
  }

  static dynamicLabel(marking: DynamicMarking, langStore: AppLanguageStore, language: AppLanguage): string {
    return langStore.text(language, `music.dynamic.${marking}`);
  }

  private static toTraditionalMusicText(text: string): string {
    let value = text;
    for (let i = 0; i < TRADITIONAL_MUSIC_PAIRS.length; i++) {
      const pair = TRADITIONAL_MUSIC_PAIRS[i];
      value = value.split(pair[0]).join(pair[1]);
    }
    return value;
  }

  private static translateTempoMarking(marking: string): string {
    const parts = marking.split(/\s+/);
    const cleaned: string[] = [];
    for (let i = 0; i < parts.length; i++) {
      if (parts[i].length > 0) {
        cleaned.push(parts[i]);
      }
    }
    const normalized = cleaned.join(' ').toLowerCase();
    const exact = TEMPO_MARKING_ZH.get(normalized);
    if (exact !== undefined) {
      return exact;
    }
    if (normalized.indexOf(' / ') >= 0) {
      const segments = normalized.split(' / ');
      const mapped: string[] = [];
      let allOk = true;
      for (let i = 0; i < segments.length; i++) {
        const t = MusicTheory.translateTempoMarking(segments[i]);
        if (t.length === 0) {
          allOk = false;
          break;
        }
        mapped.push(t);
      }
      if (allOk) {
        return mapped.join(' / ');
      }
    }
    const rawTokens = normalized.split(/[ ,()]+/);
    const tokens: string[] = [];
    const translated: string[] = [];
    for (let i = 0; i < rawTokens.length; i++) {
      if (rawTokens[i].length === 0) {
        continue;
      }
      tokens.push(rawTokens[i]);
      const word = TEMPO_WORD_ZH.get(rawTokens[i]);
      if (word !== undefined && word.length > 0) {
        translated.push(word);
      }
    }
    if (translated.length > 0 && translated.length * 2 >= tokens.length) {
      return translated.join(' ');
    }
    return '';
  }

  static tempoMarkingLabel(marking: string, language: AppLanguage = AppLanguage.SimplifiedChinese): string {
    const trimmed = marking.trim();
    if (!isChineseLanguage(language)) {
      return trimmed;
    }
    const translation = MusicTheory.translateTempoMarking(trimmed);
    let hasHan = false;
    for (let i = 0; i < trimmed.length; i++) {
      const code = trimmed.charCodeAt(i);
      if (code >= 0x4E00 && code <= 0x9FFF) {
        hasHan = true;
        break;
      }
    }
    const label = hasHan || translation.length === 0 ? trimmed : `${trimmed} ${translation}`;
    return language === AppLanguage.TraditionalChinese ? MusicTheory.toTraditionalMusicText(label) : label;
  }

  private static localizedKeyPart(label: string, language: AppLanguage): string {
    const value = label.trim();
    const match = KEY_LABEL_REGEX.exec(value);
    if (match === null) {
      return value;
    }
    const letter = match[1].toUpperCase();
    const acc = match[2].replace(/♯/g, '#').replace(/♭/g, 'b');
    const key = letter + acc;
    const isMinor = match[3].toLowerCase() === 'minor';
    const suffix = match[4] ?? '';
    switch (language) {
      case AppLanguage.Japanese:
        return (JAPANESE_TONICS.get(key) ?? key) + (isMinor ? '短調' : '長調') + suffix;
      case AppLanguage.Korean:
        return (KOREAN_TONICS.get(key) ?? key) + (isMinor ? '단조' : '장조') + suffix;
      case AppLanguage.French:
        return (FRENCH_TONICS.get(key) ?? key.toLowerCase()) + (isMinor ? ' mineur' : ' majeur') + suffix;
      case AppLanguage.German: {
        const name = isMinor
          ? (GERMAN_MINOR_TONICS.get(key) ?? key.toLowerCase())
          : (GERMAN_MAJOR_TONICS.get(key) ?? key);
        return name + (isMinor ? '-Moll' : '-Dur') + suffix;
      }
      case AppLanguage.Spanish:
        return (SPANISH_TONICS.get(key) ?? key.toLowerCase()) + (isMinor ? ' menor' : ' mayor') + suffix;
      default:
        return value;
    }
  }

  static keySignatureLabel(keySignature: KeySignature, language: AppLanguage): string {
    const zh = keySignature.labelZh.trim();
    const en = keySignature.labelEn.trim();
    if (isChineseLanguage(language)) {
      const zhBase = zh.replace(/\s*\([^)]*[♯♭][^)]*\)\s*$/, '').trim();
      const label = en.length === 0 ? zh : (zh.length === 0 ? en : `${zhBase} · ${en}`);
      return language === AppLanguage.TraditionalChinese ? MusicTheory.toTraditionalMusicText(label) : label;
    }
    const base = en.length === 0
      ? `${keySignature.tonic} ${keySignature.mode.toLowerCase() === 'minor' ? 'Minor' : 'Major'}`
      : en;
    const parts = base.split(' / ');
    const mapped: string[] = [];
    for (let i = 0; i < parts.length; i++) {
      mapped.push(MusicTheory.localizedKeyPart(parts[i], language));
    }
    return mapped.join(' / ');
  }
}
