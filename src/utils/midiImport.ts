import type {
  DifficultyGrade,
  DynamicEvent,
  DynamicMarking,
  FingerNumber,
  Hand,
  KeySignature,
  NoteEvent,
  PedalEvent,
  PreviewNote,
  SongCatalogEntry,
  SongDefinition,
  TimeSignature,
  TimeSignatureChange,
} from '../types/piano';
import { clampDifficultyGrade } from './difficulty';
import { assignRolledVoices } from './handReach';
import { KEY_RANGE, getBeatsPerMeasure, velocityToDynamic } from './musicTheory';

export interface ImportedMidiRecord {
  id: string;
  fileName: string;
  importedAt: number;
  entry: SongCatalogEntry;
  notes: NoteEvent[];
  pedalEvents: PedalEvent[];
  dynamics: DynamicEvent[];
  timeSignatureChanges?: TimeSignatureChange[];
}

export interface ImportedMidiResult {
  record: ImportedMidiRecord;
  entry: SongCatalogEntry;
  song: SongDefinition;
}

interface RawTempoEvent {
  tick: number;
  usPerQuarter: number;
}

interface RawTimeSigEvent {
  tick: number;
  numerator: number;
  denominator: number;
}

interface RawKeySigEvent {
  tick: number;
  sharps: number;
  isMinor: boolean;
}

interface RawMidiNote {
  trackIndex: number;
  channel: number;
  midi: number;
  startTick: number;
  endTick: number;
  velocity: number;
}

interface RawPedalSegment {
  startTick: number;
  endTick: number;
}

const MAJOR_KEYS_BY_SHARPS: Readonly<Record<number, { tonic: string; zh: string; en: string }>> = {
  [-7]: { tonic: 'Cb', zh: 'C♭ 大调 (7♭)', en: 'C♭ Major (7♭)' },
  [-6]: { tonic: 'Gb', zh: 'G♭ 大调 (6♭)', en: 'G♭ Major (6♭)' },
  [-5]: { tonic: 'Db', zh: 'D♭ 大调 (5♭)', en: 'D♭ Major (5♭)' },
  [-4]: { tonic: 'Ab', zh: 'A♭ 大调 (4♭)', en: 'A♭ Major (4♭)' },
  [-3]: { tonic: 'Eb', zh: 'E♭ 大调 (3♭)', en: 'E♭ Major (3♭)' },
  [-2]: { tonic: 'Bb', zh: 'B♭ 大调 (2♭)', en: 'B♭ Major (2♭)' },
  [-1]: { tonic: 'F', zh: 'F 大调 (1♭)', en: 'F Major (1♭)' },
  0: { tonic: 'C', zh: 'C 大调', en: 'C Major' },
  1: { tonic: 'G', zh: 'G 大调 (1♯)', en: 'G Major (1♯)' },
  2: { tonic: 'D', zh: 'D 大调 (2♯)', en: 'D Major (2♯)' },
  3: { tonic: 'A', zh: 'A 大调 (3♯)', en: 'A Major (3♯)' },
  4: { tonic: 'E', zh: 'E 大调 (4♯)', en: 'E Major (4♯)' },
  5: { tonic: 'B', zh: 'B 大调 (5♯)', en: 'B Major (5♯)' },
  6: { tonic: 'F#', zh: 'F♯ 大调 (6♯)', en: 'F♯ Major (6♯)' },
  7: { tonic: 'C#', zh: 'C♯ 大调 (7♯)', en: 'C♯ Major (7♯)' },
};

const MINOR_KEYS_BY_SHARPS: Readonly<Record<number, { tonic: string; zh: string; en: string }>> = {
  [-7]: { tonic: 'Ab', zh: 'a♭ 小调 (7♭)', en: 'A♭ Minor (7♭)' },
  [-6]: { tonic: 'Eb', zh: 'e♭ 小调 (6♭)', en: 'E♭ Minor (6♭)' },
  [-5]: { tonic: 'Bb', zh: 'b♭ 小调 (5♭)', en: 'B♭ Minor (5♭)' },
  [-4]: { tonic: 'F', zh: 'f 小调 (4♭)', en: 'F Minor (4♭)' },
  [-3]: { tonic: 'C', zh: 'c 小调 (3♭)', en: 'C Minor (3♭)' },
  [-2]: { tonic: 'G', zh: 'g 小调 (2♭)', en: 'G Minor (2♭)' },
  [-1]: { tonic: 'D', zh: 'd 小调 (1♭)', en: 'D Minor (1♭)' },
  0: { tonic: 'A', zh: 'a 小调', en: 'A Minor' },
  1: { tonic: 'E', zh: 'e 小调 (1♯)', en: 'E Minor (1♯)' },
  2: { tonic: 'B', zh: 'b 小调 (2♯)', en: 'B Minor (2♯)' },
  3: { tonic: 'F#', zh: 'f♯ 小调 (3♯)', en: 'F♯ Minor (3♯)' },
  4: { tonic: 'C#', zh: 'c♯ 小调 (4♯)', en: 'C♯ Minor (4♯)' },
  5: { tonic: 'G#', zh: 'g♯ 小调 (5♯)', en: 'G♯ Minor (5♯)' },
  6: { tonic: 'D#', zh: 'd♯ 小调 (6♯)', en: 'D♯ Minor (6♯)' },
  7: { tonic: 'A#', zh: 'a♯ 小调 (7♯)', en: 'A♯ Minor (7♯)' },
};

// Krumhansl-Schmuckler tonal profiles
const MAJOR_PROFILE = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
const MINOR_PROFILE = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
const MAJOR_SHARPS_BY_PC = [0, -5, 2, -3, 4, -1, 6, 1, -4, 3, -2, 5];
const MINOR_SHARPS_BY_PC = [-3, 4, -1, -6, 1, -4, 3, -2, 5, 0, -5, 2];

function readAscii(bytes: Uint8Array, offset: number, length: number): string {
  let out = '';
  for (let i = 0; i < length; i++) {
    out += String.fromCharCode(bytes[offset + i]);
  }
  return out;
}

function readUint32BE(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset] << 24) >>> 0) |
    (bytes[offset + 1] << 16) |
    (bytes[offset + 2] << 8) |
    bytes[offset + 3]
  ) >>> 0;
}

function readUint16BE(bytes: Uint8Array, offset: number): number {
  return ((bytes[offset] << 8) | bytes[offset + 1]) >>> 0;
}

function readVlq(bytes: Uint8Array, start: number, end: number): { value: number; next: number } {
  let value = 0;
  let pos = start;
  let count = 0;
  while (pos < end && count < 4) {
    const b = bytes[pos++];
    value = (value << 7) | (b & 0x7f);
    count++;
    if ((b & 0x80) === 0) {
      return { value, next: pos };
    }
  }
  throw new Error('无效的 MIDI 可变长度数值（VLQ） / Invalid MIDI variable-length integer');
}

function keySignatureFromSharps(sharps: number, isMinor: boolean): KeySignature {
  const clamped = Math.max(-7, Math.min(7, sharps));
  const table = isMinor ? MINOR_KEYS_BY_SHARPS : MAJOR_KEYS_BY_SHARPS;
  const info = table[clamped] ?? table[0];
  return {
    tonic: info.tonic,
    mode: isMinor ? 'minor' : 'major',
    sharps: clamped,
    labelZh: info.zh,
    labelEn: info.en,
  };
}

function estimateKeySignature(notes: readonly RawMidiNote[]): KeySignature {
  const hist = new Array<number>(12).fill(0);
  for (const n of notes) {
    const pc = ((n.midi % 12) + 12) % 12;
    hist[pc] += Math.max(1, n.endTick - n.startTick);
  }
  let bestScore = -Infinity;
  let bestSharps = 0;
  let bestMinor = false;

  const meanH = hist.reduce((a, b) => a + b, 0) / 12;
  const corr = (profile: number[], shift: number): number => {
    const meanP = profile.reduce((a, b) => a + b, 0) / 12;
    let num = 0;
    let dH = 0;
    let dP = 0;
    for (let i = 0; i < 12; i++) {
      const h = hist[(i + shift) % 12] - meanH;
      const p = profile[i] - meanP;
      num += h * p;
      dH += h * h;
      dP += p * p;
    }
    const denom = Math.sqrt(dH * dP);
    return denom > 1e-6 ? num / denom : 0;
  };

  for (let tonic = 0; tonic < 12; tonic++) {
    const maj = corr(MAJOR_PROFILE, tonic);
    if (maj > bestScore) {
      bestScore = maj;
      bestSharps = MAJOR_SHARPS_BY_PC[tonic];
      bestMinor = false;
    }
    const min = corr(MINOR_PROFILE, tonic);
    if (min > bestScore) {
      bestScore = min;
      bestSharps = MINOR_SHARPS_BY_PC[tonic];
      bestMinor = true;
    }
  }
  return keySignatureFromSharps(bestSharps, bestMinor);
}

function bpmToTempoMarking(bpm: number): string {
  if (bpm < 56) return 'Largo';
  if (bpm < 72) return 'Adagio';
  if (bpm < 96) return 'Andante';
  if (bpm < 116) return 'Moderato';
  if (bpm < 138) return 'Allegro';
  if (bpm < 168) return 'Vivace';
  return 'Presto';
}

function cleanDisplayTitle(rawName: string): string {
  const withoutExt = rawName.replace(/\.(mid|midi)$/i, '');
  const normalized = withoutExt.replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim();
  return normalized || 'Imported MIDI';
}

function clampMidiPitch(midi: number): number {
  let m = midi;
  while (m < KEY_RANGE.MIN_MIDI) m += 12;
  while (m > KEY_RANGE.MAX_MIDI) m -= 12;
  return Math.max(KEY_RANGE.MIN_MIDI, Math.min(KEY_RANGE.MAX_MIDI, Math.round(m)));
}

function assignErgonomicFingers(notes: NoteEvent[]): void {
  const byHand = (hand: Hand) =>
    notes
      .filter((n) => n.hand === hand)
      .sort((a, b) => (a.startBeat !== b.startBeat ? a.startBeat - b.startBeat : a.midi - b.midi));

  for (const hand of ['left', 'right'] as const) {
    const list = byHand(hand);
    let i = 0;
    while (i < list.length) {
      const anchorBeat = list[i].startBeat;
      const chord: NoteEvent[] = [];
      while (i < list.length && Math.abs(list[i].startBeat - anchorBeat) <= 0.04) {
        chord.push(list[i]);
        i++;
      }
      if (chord.length === 1) {
        const n = chord[0];
        if (hand === 'right') {
          n.finger = (n.midi >= 76 ? 5 : n.midi >= 69 ? 4 : n.midi >= 64 ? 3 : n.midi >= 60 ? 2 : 1) as FingerNumber;
        } else {
          n.finger = (n.midi <= 43 ? 5 : n.midi <= 48 ? 4 : n.midi <= 53 ? 3 : n.midi <= 57 ? 2 : 1) as FingerNumber;
        }
      } else {
        const sorted = hand === 'right' ? chord : [...chord].reverse();
        const count = sorted.length;
        for (let k = 0; k < count; k++) {
          const fingerNum = count === 2
            ? (k === 0 ? 1 : 5)
            : Math.min(5, Math.max(1, Math.round(1 + (k / Math.max(1, count - 1)) * 4)));
          sorted[k].finger = fingerNum as FingerNumber;
        }
      }
    }
  }
}

function buildPreviewNotes(notes: readonly NoteEvent[], totalBeats: number): PreviewNote[] {
  if (notes.length === 0) return [];
  const total = Math.max(1, totalBeats);
  const maxNotes = 72;
  const step = notes.length > maxNotes ? notes.length / maxNotes : 1;
  const out: PreviewNote[] = [];
  const limit = Math.min(notes.length, maxNotes);
  for (let i = 0; i < limit; i++) {
    const n = notes[Math.min(notes.length - 1, Math.floor(i * step))];
    const s = Math.max(0, Math.min(1, Number((n.startBeat / total).toFixed(4))));
    const d = Math.max(0.008, Math.min(1 - s, Number((n.durationBeats / total).toFixed(4))));
    out.push({ s, d, m: n.midi, h: n.hand === 'right' ? 1 : 0 });
  }
  return out;
}

function estimateDifficulty(notes: readonly NoteEvent[], totalBeats: number, bpm: number): DifficultyGrade {
  if (notes.length === 0) return 1;
  const durationSec = Math.max(1, (totalBeats * 60) / Math.max(20, bpm));
  const nps = notes.length / durationSec;
  let pitchSum = 0;
  let maxStep = 0;
  for (let i = 0; i < notes.length; i++) {
    pitchSum += notes[i].midi;
    if (i > 0) {
      const gap = Math.abs(notes[i].midi - notes[i - 1].midi);
      if (gap > maxStep && Math.abs(notes[i].startBeat - notes[i - 1].startBeat) < 0.5) {
        maxStep = gap;
      }
    }
  }
  const score = 1 + nps * 0.72 + (maxStep >= 12 ? 1.0 : 0) + (pitchSum > 0 && notes.length > 1500 ? 0.8 : 0);
  return clampDifficultyGrade(Math.round(score));
}

function buildDynamics(notes: readonly NoteEvent[], beatsPerMeasure: number): DynamicEvent[] {
  if (notes.length === 0) return [{ beat: 0, marking: 'mf' }];
  const stepBeats = Math.max(2, beatsPerMeasure * 2);
  const buckets = new Map<number, number[]>();
  for (const n of notes) {
    const idx = Math.floor(n.startBeat / stepBeats);
    const list = buckets.get(idx);
    if (list) list.push(n.velocity);
    else buckets.set(idx, [n.velocity]);
  }
  const out: DynamicEvent[] = [];
  let prev: DynamicMarking | null = null;
  const sortedKeys = Array.from(buckets.keys()).sort((a, b) => a - b);
  for (const idx of sortedKeys) {
    const vels = buckets.get(idx)!;
    const avg = vels.reduce((s, v) => s + v, 0) / vels.length;
    const marking = velocityToDynamic(avg);
    if (marking !== prev) {
      out.push({ beat: Number((idx * stepBeats).toFixed(4)), marking });
      prev = marking;
    }
  }
  if (out.length === 0) out.push({ beat: 0, marking: 'mf' });
  return out;
}

function dedupeSameKeyOverlaps(notes: NoteEvent[]): NoteEvent[] {
  const byMidi = new Map<number, NoteEvent[]>();
  for (const n of notes) {
    const list = byMidi.get(n.midi);
    if (list) list.push(n);
    else byMidi.set(n.midi, [n]);
  }
  const out: NoteEvent[] = [];
  for (const list of byMidi.values()) {
    list.sort((a, b) => (a.startBeat !== b.startBeat ? a.startBeat - b.startBeat : b.velocity - a.velocity));
    const kept: NoteEvent[] = [];
    for (const n of list) {
      const prev = kept[kept.length - 1];
      if (!prev) {
        kept.push(n);
        continue;
      }
      if (Math.abs(n.startBeat - prev.startBeat) < 0.015) {
        if (n.velocity > prev.velocity) {
          kept[kept.length - 1] = n;
        }
        continue;
      }
      const prevEnd = prev.startBeat + prev.durationBeats;
      if (prevEnd > n.startBeat) {
        const trimmed = n.startBeat - prev.startBeat - 0.005;
        if (trimmed >= 0.03125) {
          prev.durationBeats = Number(trimmed.toFixed(4));
        } else {
          prev.durationBeats = Math.max(0.03125, Number((n.startBeat - prev.startBeat).toFixed(4)));
        }
      }
      kept.push(n);
    }
    out.push(...kept);
  }
  out.sort((a, b) => (a.startBeat !== b.startBeat ? a.startBeat - b.startBeat : a.midi - b.midi));
  return out;
}

function makeStableId(fileName: string, noteCount: number, totalBeats: number): string {
  let hash = 2166136261;
  const seed = `${fileName}|${noteCount}|${Math.round(totalBeats * 100)}`;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  return `local-midi-${hash.toString(36)}`;
}

export function parseMidiBuffer(buffer: ArrayBuffer, fileName: string): ImportedMidiResult {
  const bytes = new Uint8Array(buffer);
  if (bytes.length < 14 || readAscii(bytes, 0, 4) !== 'MThd') {
    throw new Error('不是有效的 MIDI 文件（缺少 MThd 文件头） / Invalid MIDI file (missing MThd header)');
  }

  const headerLen = readUint32BE(bytes, 4);
  if (headerLen < 6 || 8 + headerLen > bytes.length) {
    throw new Error('MIDI 文件头已损坏 / Corrupted MIDI header');
  }

  const format = readUint16BE(bytes, 8);
  const trackCount = readUint16BE(bytes, 10);
  const division = readUint16BE(bytes, 12);

  if (format !== 0 && format !== 1) {
    throw new Error(`暂不支持 MIDI 格式 ${format}（仅支持 Type 0 / Type 1） / Unsupported SMF format ${format}`);
  }
  if ((division & 0x8000) !== 0 || division === 0) {
    throw new Error('暂不支持 SMPTE 时间码格式的 MIDI / SMPTE MIDI timing is not supported');
  }
  const ticksPerQuarter = division;

  const tempoEvents: RawTempoEvent[] = [];
  const timeSigEvents: RawTimeSigEvent[] = [];
  const keySigEvents: RawKeySigEvent[] = [];
  const rawNotes: RawMidiNote[] = [];
  const rawPedals: RawPedalSegment[] = [];
  const trackNames: string[] = [];

  let offset = 8 + headerLen;
  for (let t = 0; t < trackCount && offset + 8 <= bytes.length; t++) {
    const chunkId = readAscii(bytes, offset, 4);
    const chunkLen = readUint32BE(bytes, offset + 4);
    offset += 8;
    const chunkEnd = Math.min(bytes.length, offset + chunkLen);
    if (chunkId !== 'MTrk') {
      offset = chunkEnd;
      continue;
    }

    let pos = offset;
    let absTick = 0;
    let runningStatus = 0;
    const activeNotes = new Map<number, { startTick: number; velocity: number }[]>();
    const activePedal = new Map<number, number>();

    while (pos < chunkEnd) {
      const vlq = readVlq(bytes, pos, chunkEnd);
      absTick += vlq.value;
      pos = vlq.next;
      if (pos >= chunkEnd) break;

      let status = bytes[pos];
      if (status < 0x80) {
        if (runningStatus === 0) break;
        status = runningStatus;
      } else {
        pos++;
        if (status < 0xf0) {
          runningStatus = status;
        }
      }

      if (status === 0xff) {
        if (pos >= chunkEnd) break;
        const metaType = bytes[pos++];
        const lenVlq = readVlq(bytes, pos, chunkEnd);
        const dataStart = lenVlq.next;
        const dataEnd = Math.min(chunkEnd, dataStart + lenVlq.value);

        if (metaType === 0x51 && dataEnd - dataStart >= 3) {
          const us = (bytes[dataStart] << 16) | (bytes[dataStart + 1] << 8) | bytes[dataStart + 2];
          if (us > 0) tempoEvents.push({ tick: absTick, usPerQuarter: us });
        } else if (metaType === 0x58 && dataEnd - dataStart >= 2) {
          const num = Math.max(1, bytes[dataStart]);
          const denPow = Math.min(5, bytes[dataStart + 1]);
          timeSigEvents.push({ tick: absTick, numerator: num, denominator: 1 << denPow });
        } else if (metaType === 0x59 && dataEnd - dataStart >= 2) {
          const sf = bytes[dataStart] > 127 ? bytes[dataStart] - 256 : bytes[dataStart];
          const isMinor = bytes[dataStart + 1] === 1;
          keySigEvents.push({ tick: absTick, sharps: Math.max(-7, Math.min(7, sf)), isMinor });
        } else if (metaType === 0x03 && dataEnd > dataStart) {
          try {
            const label = new TextDecoder('utf-8', { fatal: false })
              .decode(bytes.subarray(dataStart, dataEnd))
              .trim();
            if (label && !trackNames[t]) trackNames[t] = label;
          } catch {
            // ignore undecodable track text
          }
        } else if (metaType === 0x2f) {
          pos = dataEnd;
          break;
        }
        pos = dataEnd;
        continue;
      }

      if (status === 0xf0 || status === 0xf7) {
        const lenVlq = readVlq(bytes, pos, chunkEnd);
        pos = Math.min(chunkEnd, lenVlq.next + lenVlq.value);
        continue;
      }

      const cmd = status & 0xf0;
      const ch = status & 0x0f;

      if (cmd === 0x80 || cmd === 0x90) {
        if (pos + 1 >= chunkEnd) break;
        const midi = bytes[pos++];
        const vel = bytes[pos++];
        if (ch === 9) continue; // Skip General MIDI percussion channel

        const key = (ch << 8) | midi;
        if (cmd === 0x90 && vel > 0) {
          const stack = activeNotes.get(key);
          if (stack) stack.push({ startTick: absTick, velocity: vel });
          else activeNotes.set(key, [{ startTick: absTick, velocity: vel }]);
        } else {
          const stack = activeNotes.get(key);
          if (stack && stack.length > 0) {
            const started = stack.shift()!;
            if (absTick > started.startTick) {
              rawNotes.push({
                trackIndex: t,
                channel: ch,
                midi: clampMidiPitch(midi),
                startTick: started.startTick,
                endTick: absTick,
                velocity: started.velocity,
              });
            }
          }
        }
      } else if (cmd === 0xb0) {
        if (pos + 1 >= chunkEnd) break;
        const cc = bytes[pos++];
        const value = bytes[pos++];
        if (ch !== 9 && cc === 64) {
          const downTick = activePedal.get(ch);
          if (value >= 64) {
            if (downTick === undefined) activePedal.set(ch, absTick);
          } else if (downTick !== undefined) {
            if (absTick > downTick) {
              rawPedals.push({ startTick: downTick, endTick: absTick });
            }
            activePedal.delete(ch);
          }
        }
      } else if (cmd === 0xa0 || cmd === 0xe0) {
        pos = Math.min(chunkEnd, pos + 2);
      } else if (cmd === 0xc0 || cmd === 0xd0) {
        pos = Math.min(chunkEnd, pos + 1);
      }
    }

    // Close hanging Note On events cleanly at end of track
    for (const [key, stack] of activeNotes.entries()) {
      const ch = key >> 8;
      const midi = key & 0xff;
      if (ch === 9) continue;
      for (const started of stack) {
        rawNotes.push({
          trackIndex: t,
          channel: ch,
          midi: clampMidiPitch(midi),
          startTick: started.startTick,
          endTick: Math.max(absTick, started.startTick + Math.round(ticksPerQuarter * 0.5)),
          velocity: started.velocity,
        });
      }
    }
    for (const downTick of activePedal.values()) {
      if (absTick > downTick) {
        rawPedals.push({ startTick: downTick, endTick: absTick });
      }
    }

    offset = chunkEnd;
  }

  if (rawNotes.length === 0) {
    throw new Error('该 MIDI 文件中未找到可演奏的钢琴音符 / No playable piano notes found in MIDI file');
  }

  // Primary tempo (first tempo event, or weighted average if multiple exist)
  tempoEvents.sort((a, b) => a.tick - b.tick);
  const initialUsPerQuarter = tempoEvents[0]?.usPerQuarter ?? 500_000;
  const bpm = Math.max(30, Math.min(260, Math.round(60_000_000 / initialUsPerQuarter)));

  // Time signature & changes
  timeSigEvents.sort((a, b) => a.tick - b.tick);
  const initialTimeSig: TimeSignature = timeSigEvents[0]
    ? { numerator: timeSigEvents[0].numerator, denominator: timeSigEvents[0].denominator }
    : { numerator: 4, denominator: 4 };
  const beatsPerMeasure = getBeatsPerMeasure(initialTimeSig);

  // Key signature
  keySigEvents.sort((a, b) => a.tick - b.tick);
  const keySignature: KeySignature = keySigEvents[0]
    ? keySignatureFromSharps(keySigEvents[0].sharps, keySigEvents[0].isMinor)
    : estimateKeySignature(rawNotes);

  // Convert ticks to quarter-note beats and trim leading empty whole measures
  const minStartBeat = Math.min(...rawNotes.map((n) => n.startTick / ticksPerQuarter));
  const shiftMeasures = minStartBeat >= beatsPerMeasure ? Math.floor(minStartBeat / beatsPerMeasure) : 0;
  const shiftBeats = shiftMeasures * beatsPerMeasure;
  const pickupBeats = Number((minStartBeat - shiftBeats).toFixed(4));
  const effectivePickup = pickupBeats > 0.05 && pickupBeats < beatsPerMeasure - 0.05 ? pickupBeats : 0;

  // Hand assignment: if Format 1 has exactly 2 pitched tracks, assign higher mean-pitch track to RH
  const pitchedTracks = Array.from(new Set(rawNotes.map((n) => n.trackIndex)));
  let trackHandMap: Map<number, Hand> | null = null;
  if (format === 1 && pitchedTracks.length === 2) {
    const avg = (trk: number) => {
      const list = rawNotes.filter((n) => n.trackIndex === trk);
      return list.reduce((s, n) => s + n.midi, 0) / Math.max(1, list.length);
    };
    const [t0, t1] = pitchedTracks;
    const mean0 = avg(t0);
    const mean1 = avg(t1);
    if (Math.abs(mean0 - mean1) >= 2.0) {
      trackHandMap = new Map([
        [t0, mean0 >= mean1 ? 'right' : 'left'],
        [t1, mean1 > mean0 ? 'right' : 'left'],
      ]);
    }
  }

  let notes: NoteEvent[] = [];
  let noteSeq = 0;
  for (const rn of rawNotes) {
    const startBeat = Math.max(0, rn.startTick / ticksPerQuarter - shiftBeats);
    const rawDur = (rn.endTick - rn.startTick) / ticksPerQuarter;
    const durationBeats = Math.max(0.03125, rawDur);
    if (!Number.isFinite(startBeat) || !Number.isFinite(durationBeats)) continue;
    const vel = Math.max(0.15, Math.min(1.0, rn.velocity / 127));
    const hand: Hand = trackHandMap?.get(rn.trackIndex) ?? (rn.midi >= 60 ? 'right' : 'left');
    notes.push({
      id: `lm-${noteSeq++}`,
      midi: rn.midi,
      startBeat: Number(startBeat.toFixed(4)),
      durationBeats: Number(durationBeats.toFixed(4)),
      velocity: Number(vel.toFixed(3)),
      hand,
      finger: 1,
    });
  }

  notes = dedupeSameKeyOverlaps(notes);
  notes = assignRolledVoices(notes);
  assignErgonomicFingers(notes);

  const maxEndBeat = notes.reduce((m, n) => Math.max(m, n.startBeat + n.durationBeats), 0);
  const totalBeats = Math.max(beatsPerMeasure, Number((Math.ceil(maxEndBeat / beatsPerMeasure) * beatsPerMeasure).toFixed(4)));

  // Normalize pedal events (merged, trimmed to [0, totalBeats])
  const pedalEvents: PedalEvent[] = rawPedals
    .map((p) => ({
      startBeat: Math.max(0, Number((p.startTick / ticksPerQuarter - shiftBeats).toFixed(4))),
      endBeat: Math.min(totalBeats, Number((p.endTick / ticksPerQuarter - shiftBeats).toFixed(4))),
    }))
    .filter((p) => p.endBeat - p.startBeat >= 0.1)
    .sort((a, b) => a.startBeat - b.startBeat);

  // Normalize mid-song time signature changes
  const timeSignatureChanges: TimeSignatureChange[] = timeSigEvents
    .map((ev) => ({
      beat: Math.max(0, Number((ev.tick / ticksPerQuarter - shiftBeats).toFixed(4))),
      numerator: ev.numerator,
      denominator: ev.denominator,
    }))
    .filter((ev) => ev.beat > 0.01 && ev.beat < totalBeats);

  const dynamics = buildDynamics(notes, beatsPerMeasure);
  const displayTitle = cleanDisplayTitle(fileName);
  const firstNamedTrack = trackNames.find((s) => s && s.length > 0 && s.length <= 40);
  const difficulty = estimateDifficulty(notes, totalBeats, bpm);
  const tempoMarking = bpmToTempoMarking(bpm);
  const id = makeStableId(fileName, notes.length, totalBeats);

  const entry: SongCatalogEntry = {
    id,
    slug: id,
    titleZh: displayTitle,
    titleEn: displayTitle,
    composer: firstNamedTrack ? `本地导入 · ${firstNamedTrack}` : '本地导入 MIDI',
    category: 'modern',
    difficulty,
    difficultyLabel: `${difficulty} 级`,
    bpm,
    tempoMarking,
    timeSignature: initialTimeSig,
    ...(timeSignatureChanges.length > 0 ? { timeSignatureChanges } : {}),
    keySignature,
    pickupBeats: effectivePickup,
    totalBeats,
    noteCount: notes.length,
    description: `从本地文件「${fileName}」导入（仅保存在当前浏览器本地，不会上传）。`,
    techniqueFocus: ['本地 MIDI 练习', '双手配合', '节奏与力度控制'],
    accentColor: '#38bdf8',
    previewNotes: buildPreviewNotes(notes, totalBeats),
  };

  const song: SongDefinition = {
    id: entry.id,
    slug: entry.slug,
    titleZh: entry.titleZh,
    titleEn: entry.titleEn,
    composer: entry.composer,
    category: entry.category,
    difficulty: entry.difficulty,
    difficultyLabel: entry.difficultyLabel,
    bpm: entry.bpm,
    tempoMarking: entry.tempoMarking,
    timeSignature: entry.timeSignature,
    ...(timeSignatureChanges.length > 0 ? { timeSignatureChanges } : {}),
    keySignature: entry.keySignature,
    pickupBeats: entry.pickupBeats,
    totalBeats: entry.totalBeats,
    description: entry.description,
    techniqueFocus: entry.techniqueFocus,
    accentColor: entry.accentColor,
    notes,
    pedalEvents,
    dynamics,
  };

  const record: ImportedMidiRecord = {
    id,
    fileName,
    importedAt: Date.now(),
    entry,
    notes,
    pedalEvents,
    dynamics,
    ...(timeSignatureChanges.length > 0 ? { timeSignatureChanges } : {}),
  };

  return { record, entry, song };
}

export function recordToSongDefinition(record: ImportedMidiRecord): SongDefinition {
  const e = record.entry;
  return {
    id: e.id,
    slug: e.slug,
    titleZh: e.titleZh,
    titleEn: e.titleEn,
    composer: e.composer,
    category: e.category,
    difficulty: e.difficulty,
    difficultyLabel: e.difficultyLabel,
    bpm: e.bpm,
    tempoMarking: e.tempoMarking,
    timeSignature: e.timeSignature,
    ...(record.timeSignatureChanges && record.timeSignatureChanges.length > 0
      ? { timeSignatureChanges: record.timeSignatureChanges }
      : {}),
    keySignature: e.keySignature,
    pickupBeats: e.pickupBeats,
    totalBeats: e.totalBeats,
    description: e.description,
    techniqueFocus: e.techniqueFocus,
    accentColor: e.accentColor,
    notes: record.notes,
    pedalEvents: record.pedalEvents,
    dynamics: record.dynamics,
  };
}
