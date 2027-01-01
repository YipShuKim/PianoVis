import {
  DynamicEvent,
  DynamicMarking,
  Hand,
  KeySignature,
  NoteEvent,
  PedalEvent,
  PianoScore,
  PreviewNote,
  SongCatalogEntry,
  SongCategory,
  SongPreview,
  TimeSignature,
  TimeSignatureChange
} from '../model/PianoModels';
import { PianoDifficultyEstimator } from './PianoDifficultyEstimator';

export interface ParsedMidiImport {
  entry: SongCatalogEntry;
  score: PianoScore;
  preview: SongPreview;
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

interface RawNote {
  trackIndex: number;
  channel: number;
  midi: number;
  startTick: number;
  endTick: number;
  velocity: number;
}

interface ActiveNoteStart {
  startTick: number;
  velocity: number;
}

interface RawPedalSegment {
  startTick: number;
  endTick: number;
}

interface TimedNote {
  raw: RawNote;
  beat: number;
  duration: number;
  velocity: number;
}

interface KeyLabelInfo {
  tonic: string;
  zh: string;
  en: string;
}

interface VlqResult {
  value: number;
  next: number;
}

interface InferredKeyResult {
  sharps: number;
  isMinor: boolean;
}

const MAJOR_KEYS: ReadonlyMap<number, KeyLabelInfo> = new Map<number, KeyLabelInfo>([
  [-7, { tonic: 'Cb', zh: 'C♭ 大调 (7♭)', en: 'C♭ Major (7♭)' }],
  [-6, { tonic: 'Gb', zh: 'G♭ 大调 (6♭)', en: 'G♭ Major (6♭)' }],
  [-5, { tonic: 'Db', zh: 'D♭ 大调 (5♭)', en: 'D♭ Major (5♭)' }],
  [-4, { tonic: 'Ab', zh: 'A♭ 大调 (4♭)', en: 'A♭ Major (4♭)' }],
  [-3, { tonic: 'Eb', zh: 'E♭ 大调 (3♭)', en: 'E♭ Major (3♭)' }],
  [-2, { tonic: 'Bb', zh: 'B♭ 大调 (2♭)', en: 'B♭ Major (2♭)' }],
  [-1, { tonic: 'F', zh: 'F 大调 (1♭)', en: 'F Major (1♭)' }],
  [0, { tonic: 'C', zh: 'C 大调', en: 'C Major' }],
  [1, { tonic: 'G', zh: 'G 大调 (1♯)', en: 'G Major (1♯)' }],
  [2, { tonic: 'D', zh: 'D 大调 (2♯)', en: 'D Major (2♯)' }],
  [3, { tonic: 'A', zh: 'A 大调 (3♯)', en: 'A Major (3♯)' }],
  [4, { tonic: 'E', zh: 'E 大调 (4♯)', en: 'E Major (4♯)' }],
  [5, { tonic: 'B', zh: 'B 大调 (5♯)', en: 'B Major (5♯)' }],
  [6, { tonic: 'F#', zh: 'F♯ 大调 (6♯)', en: 'F♯ Major (6♯)' }],
  [7, { tonic: 'C#', zh: 'C♯ 大调 (7♯)', en: 'C♯ Major (7♯)' }]
]);

const MINOR_KEYS: ReadonlyMap<number, KeyLabelInfo> = new Map<number, KeyLabelInfo>([
  [-7, { tonic: 'Ab', zh: 'a♭ 小调 (7♭)', en: 'A♭ Minor (7♭)' }],
  [-6, { tonic: 'Eb', zh: 'e♭ 小调 (6♭)', en: 'E♭ Minor (6♭)' }],
  [-5, { tonic: 'Bb', zh: 'b♭ 小调 (5♭)', en: 'B♭ Minor (5♭)' }],
  [-4, { tonic: 'F', zh: 'f 小调 (4♭)', en: 'F Minor (4♭)' }],
  [-3, { tonic: 'C', zh: 'c 小调 (3♭)', en: 'C Minor (3♭)' }],
  [-2, { tonic: 'G', zh: 'g 小调 (2♭)', en: 'G Minor (2♭)' }],
  [-1, { tonic: 'D', zh: 'd 小调 (1♭)', en: 'D Minor (1♭)' }],
  [0, { tonic: 'A', zh: 'a 小调', en: 'A Minor' }],
  [1, { tonic: 'E', zh: 'e 小调 (1♯)', en: 'E Minor (1♯)' }],
  [2, { tonic: 'B', zh: 'b 小调 (2♯)', en: 'B Minor (2♯)' }],
  [3, { tonic: 'F#', zh: 'f♯ 小调 (3♯)', en: 'F♯ Minor (3♯)' }],
  [4, { tonic: 'C#', zh: 'c♯ 小调 (4♯)', en: 'C♯ Minor (4♯)' }],
  [5, { tonic: 'G#', zh: 'g♯ 小调 (5♯)', en: 'G♯ Minor (5♯)' }],
  [6, { tonic: 'D#', zh: 'd♯ 小调 (6♯)', en: 'D♯ Minor (6♯)' }],
  [7, { tonic: 'A#', zh: 'a♯ 小调 (7♯)', en: 'A♯ Minor (7♯)' }]
]);

const KS_MAJOR_PROFILE: ReadonlyArray<number> = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
const KS_MINOR_PROFILE: ReadonlyArray<number> = [6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
const PC_TO_SHARPS_MAJOR: ReadonlyArray<number> = [0, -5, 2, -3, 4, -1, 6, 1, -4, 3, -2, 5];
const PC_TO_SHARPS_MINOR: ReadonlyArray<number> = [-3, 4, -1, -6, 1, -4, 3, -2, 5, 0, -5, 2];
const ACCENT_PALETTE: ReadonlyArray<string> = ['#f5c85b', '#60a5fa', '#a78bfa', '#34d399', '#fb7185', '#f59e0b'];

export class MidiFileParser {
  private static readonly BEAT_EPS: number = 1e-6;

  static parse(bytes: Uint8Array, fileName: string): ParsedMidiImport {
    if (bytes.byteLength < 14) {
      throw new Error('Invalid MIDI header (file too short).');
    }
    if (bytes[0] !== 0x4D || bytes[1] !== 0x54 || bytes[2] !== 0x68 || bytes[3] !== 0x64) {
      throw new Error('Invalid MIDI header (missing MThd).');
    }

    const headerLen = MidiFileParser.readUInt32BE(bytes, 4);
    const format = MidiFileParser.readUInt16BE(bytes, 8);
    const trackCount = MidiFileParser.readUInt16BE(bytes, 10);
    const division = MidiFileParser.readUInt16BE(bytes, 12);

    if (format !== 0 && format !== 1 && format !== 2) {
      throw new Error(`Unsupported MIDI format: ${format}.`);
    }
    if ((division & 0x8000) !== 0) {
      throw new Error('SMPTE timecode MIDI files are not supported.');
    }
    const ppq = Math.max(1, division & 0x7FFF);

    const tempoEvents: RawTempoEvent[] = [];
    const timeSigEvents: RawTimeSigEvent[] = [];
    const keySigEvents: RawKeySigEvent[] = [];
    const rawNotes: RawNote[] = [];
    const pedalSegments: RawPedalSegment[] = [];

    let offset = 8 + headerLen;
    for (let trackIndex = 0; trackIndex < trackCount; trackIndex++) {
      if (offset + 8 > bytes.byteLength) {
        break;
      }
      const isMTrk = bytes[offset] === 0x4D
        && bytes[offset + 1] === 0x54
        && bytes[offset + 2] === 0x72
        && bytes[offset + 3] === 0x6B;
      const chunkLen = MidiFileParser.readUInt32BE(bytes, offset + 4);
      const trackComplete = offset + 8 + chunkLen <= bytes.byteLength;
      offset += 8;
      const chunkEnd = Math.min(bytes.byteLength, offset + chunkLen);
      if (!isMTrk) {
        offset = chunkEnd;
        continue;
      }

      let pos = offset;
      let absTick = 0;
      let runningStatus = 0;
      const activeNotes = new Map<number, ActiveNoteStart[]>();
      const pedalStartByChannel = new Map<number, number>();

      while (pos < chunkEnd) {
        const delta = MidiFileParser.readVLQ(bytes, pos, chunkEnd);
        if (delta === undefined) {
          break;
        }
        absTick += delta.value;
        pos = delta.next;
        if (pos >= chunkEnd) {
          break;
        }

        let status = bytes[pos];
        if (status < 0x80) {
          if (runningStatus === 0) {
            break;
          }
          status = runningStatus;
        } else {
          pos++;
          if (status < 0xF0) {
            runningStatus = status;
          }
        }

        if (status === 0xFF) {
          if (pos >= chunkEnd) {
            break;
          }
          const metaType = bytes[pos];
          pos++;
          const lenInfo = MidiFileParser.readVLQ(bytes, pos, chunkEnd);
          if (lenInfo === undefined) {
            break;
          }
          const dataStart = lenInfo.next;
          const dataEnd = Math.min(chunkEnd, dataStart + lenInfo.value);
          if (metaType === 0x51 && dataEnd - dataStart >= 3) {
            const us = (bytes[dataStart] << 16) | (bytes[dataStart + 1] << 8) | bytes[dataStart + 2];
            if (us > 0) {
              tempoEvents.push({ tick: absTick, usPerQuarter: us });
            }
          } else if (metaType === 0x58 && dataEnd - dataStart >= 2) {
            const numerator = Math.max(1, bytes[dataStart]);
            const denPow = Math.min(5, bytes[dataStart + 1]);
            timeSigEvents.push({ tick: absTick, numerator, denominator: 1 << denPow });
          } else if (metaType === 0x59 && dataEnd - dataStart >= 2) {
            const rawSf = bytes[dataStart];
            const sf = rawSf > 127 ? rawSf - 256 : rawSf;
            const isMinor = bytes[dataStart + 1] === 1;
            keySigEvents.push({ tick: absTick, sharps: Math.max(-7, Math.min(7, sf)), isMinor });
          } else if (metaType === 0x2F) {
            pos = dataEnd;
            break;
          }
          pos = dataEnd;
          continue;
        }

        if (status === 0xF0 || status === 0xF7) {
          const lenInfo = MidiFileParser.readVLQ(bytes, pos, chunkEnd);
          if (lenInfo === undefined) {
            break;
          }
          pos = Math.min(chunkEnd, lenInfo.next + lenInfo.value);
          continue;
        }

        const command = status & 0xF0;
        const channel = status & 0x0F;

        if (command === 0x80 || command === 0x90) {
          if (pos + 1 >= chunkEnd) {
            break;
          }
          const midi = bytes[pos];
          const velocity = bytes[pos + 1];
          pos += 2;
          if (channel === 9) {
            continue;
          }

          const key = (channel << 8) | midi;
          if (command === 0x90 && velocity > 0) {
            let stack = activeNotes.get(key);
            if (stack === undefined) {
              stack = [];
              activeNotes.set(key, stack);
            }
            stack.push({ startTick: absTick, velocity });
          } else {
            const stack = activeNotes.get(key);
            if (stack !== undefined && stack.length > 0) {
              const started = stack.shift();
              if (started !== undefined && absTick > started.startTick) {
                rawNotes.push({
                  trackIndex,
                  channel,
                  midi: MidiFileParser.foldToPianoRange(midi),
                  startTick: started.startTick,
                  endTick: absTick,
                  velocity: started.velocity
                });
              }
            }
          }
        } else if (command === 0xB0) {
          if (pos + 1 >= chunkEnd) {
            break;
          }
          const controller = bytes[pos];
          const value = bytes[pos + 1];
          pos += 2;
          if (controller === 64) {
            if (value >= 64) {
              if (!pedalStartByChannel.has(channel)) {
                pedalStartByChannel.set(channel, absTick);
              }
            } else {
              const start = pedalStartByChannel.get(channel);
              if (start !== undefined) {
                pedalStartByChannel.delete(channel);
                if (absTick > start) {
                  pedalSegments.push({ startTick: start, endTick: absTick });
                }
              }
            }
          }
        } else if (command === 0xC0 || command === 0xD0) {
          pos = Math.min(chunkEnd, pos + 1);
        } else if (command === 0xA0 || command === 0xE0) {
          pos = Math.min(chunkEnd, pos + 2);
        } else {
          pos = Math.min(chunkEnd, pos + 1);
        }
      }

      pedalStartByChannel.forEach((start: number) => {
        if (absTick > start) {
          pedalSegments.push({ startTick: start, endTick: absTick });
        }
      });

      if (trackComplete) {
        activeNotes.forEach((stack: ActiveNoteStart[], key: number) => {
          const midi = key & 0xFF;
          const ch = (key >> 8) & 0x0F;
          for (let i = 0; i < stack.length; i++) {
            const started = stack[i];
            rawNotes.push({
              trackIndex,
              channel: ch,
              midi: MidiFileParser.foldToPianoRange(midi),
              startTick: started.startTick,
              endTick: Math.max(absTick, started.startTick + Math.floor((ppq + 1) / 2)),
              velocity: started.velocity
            });
          }
        });
      } else {
        break;
      }

      offset = chunkEnd;
    }

    if (rawNotes.length === 0) {
      throw new Error('No playable piano notes found in this MIDI file.');
    }

    tempoEvents.sort((a, b) => a.tick - b.tick);
    timeSigEvents.sort((a, b) => a.tick - b.tick);
    keySigEvents.sort((a, b) => a.tick - b.tick);

    const initialUs = tempoEvents.length > 0 ? tempoEvents[0].usPerQuarter : 500000;
    const bpm = Math.max(30.0, Math.min(260.0, Math.round(60000000.0 / initialUs)));
    const firstTs = timeSigEvents.length > 0 ? timeSigEvents[0] : undefined;
    const timeSignature: TimeSignature = {
      numerator: firstTs !== undefined ? firstTs.numerator : 4,
      denominator: firstTs !== undefined ? firstTs.denominator : 4
    };
    const beatsPerMeasure = timeSignature.numerator * (4.0 / timeSignature.denominator);

    let minStartTick = rawNotes[0].startTick;
    for (let i = 1; i < rawNotes.length; i++) {
      if (rawNotes[i].startTick < minStartTick) {
        minStartTick = rawNotes[i].startTick;
      }
    }
    const minStartBeat = minStartTick / ppq;
    const trimMeasures = Math.floor(Math.max(0.0, minStartBeat) / beatsPerMeasure);
    const trimTicks = Math.round(trimMeasures * beatsPerMeasure * ppq);

    // Assign tracks to hands for two-track SMF 1 files with distinct registers.
    const trackMap = new Map<number, RawNote[]>();
    for (let i = 0; i < rawNotes.length; i++) {
      const rn = rawNotes[i];
      let bucket = trackMap.get(rn.trackIndex);
      if (bucket === undefined) {
        bucket = [];
        trackMap.set(rn.trackIndex, bucket);
      }
      bucket.push(rn);
    }

    const trackHands = new Map<number, Hand>();
    if (format === 1 && trackMap.size === 2) {
      const trackIds: number[] = [];
      trackMap.forEach((_list: RawNote[], tid: number) => {
        trackIds.push(tid);
      });
      trackIds.sort((a, b) => a - b);
      const t0 = trackMap.get(trackIds[0]) ?? [];
      const t1 = trackMap.get(trackIds[1]) ?? [];
      let sum0 = 0;
      for (let i = 0; i < t0.length; i++) {
        sum0 += t0[i].midi;
      }
      let sum1 = 0;
      for (let i = 0; i < t1.length; i++) {
        sum1 += t1[i].midi;
      }
      const mean0 = t0.length > 0 ? sum0 / t0.length : 60;
      const mean1 = t1.length > 0 ? sum1 / t1.length : 60;
      if (Math.abs(mean0 - mean1) >= 2.0) {
        trackHands.set(trackIds[0], mean0 > mean1 ? Hand.Right : Hand.Left);
        trackHands.set(trackIds[1], mean1 > mean0 ? Hand.Right : Hand.Left);
      }
    }

    // Deduplicate overlapping identical pitches and trim overlaps on reattack.
    const timed: TimedNote[] = [];
    for (let i = 0; i < rawNotes.length; i++) {
      const item = rawNotes[i];
      timed.push({
        raw: item,
        beat: MidiFileParser.roundBeat4(Math.max(0.0, item.startTick / ppq - trimMeasures * beatsPerMeasure)),
        duration: MidiFileParser.roundBeat4(Math.max(0.03125, (item.endTick - item.startTick) / ppq)),
        velocity: Math.max(0.15, Math.min(1.0, item.velocity / 127.0))
      });
    }
    timed.sort((a, b) => {
      if (a.beat !== b.beat) {
        return a.beat - b.beat;
      }
      return b.velocity - a.velocity;
    });

    const kept: TimedNote[] = [];
    const lastIndexByMidi = new Map<number, number>();
    for (let i = 0; i < timed.length; i++) {
      const item = timed[i];
      const midi = item.raw.midi;
      const prevIdx = lastIndexByMidi.get(midi);
      if (prevIdx !== undefined) {
        const prev = kept[prevIdx];
        const delta = item.beat - prev.beat;
        if (delta < 0.015) {
          if (item.velocity > prev.velocity) {
            kept[prevIdx] = item;
          }
          continue;
        }
        if (prev.beat + prev.duration > item.beat) {
          const trimmed = delta - 0.005;
          prev.duration = trimmed >= 0.03125
            ? MidiFileParser.roundBeat4(trimmed)
            : Math.max(0.03125, MidiFileParser.roundBeat4(delta));
        }
      }
      lastIndexByMidi.set(midi, kept.length);
      kept.push(item);
    }

    kept.sort((a, b) => {
      if (a.beat !== b.beat) {
        return a.beat - b.beat;
      }
      return a.raw.midi - b.raw.midi;
    });

    const notes: NoteEvent[] = [];
    for (let i = 0; i < kept.length; i++) {
      const item = kept[i];
      const midi = item.raw.midi;
      const hand = trackHands.get(item.raw.trackIndex) ?? (midi >= 60 ? Hand.Right : Hand.Left);
      notes.push({
        id: `m${i + 1}`,
        midi,
        startBeat: item.beat,
        durationBeats: item.duration,
        velocity: item.velocity,
        hand,
        finger: MidiFileParser.defaultFinger(midi, hand)
      });
    }

    const pedalEvents = MidiFileParser.buildPedalEvents(pedalSegments, trimTicks, ppq);
    const dynamics = MidiFileParser.buildDynamics(notes);
    const tsChanges = MidiFileParser.buildTimeSignatureChanges(timeSigEvents, trimTicks, ppq);

    let maxEndBeat = 0.0;
    for (let i = 0; i < notes.length; i++) {
      const endBeat = notes[i].startBeat + notes[i].durationBeats;
      if (endBeat > maxEndBeat) {
        maxEndBeat = endBeat;
      }
    }
    const totalBeats = Math.max(beatsPerMeasure, Math.ceil(maxEndBeat / beatsPerMeasure) * beatsPerMeasure);

    let keySig: KeySignature;
    if (keySigEvents.length > 0) {
      keySig = MidiFileParser.makeKeySignature(keySigEvents[0].sharps, keySigEvents[0].isMinor);
    } else {
      const inferred = MidiFileParser.inferKeySignature(rawNotes);
      keySig = MidiFileParser.makeKeySignature(inferred.sharps, inferred.isMinor);
    }

    const cleanTitle = MidiFileParser.cleanTitleFromFileName(fileName);
    const hashHex = MidiFileParser.stableShortHash(bytes, fileName);
    const id = `local-midi-${hashHex}`;
    const accentIdx = Math.abs(Number.parseInt(hashHex.slice(0, 6), 16) || 0) % ACCENT_PALETTE.length;
    const accent = ACCENT_PALETTE[accentIdx];
    const difficulty = PianoDifficultyEstimator.estimate(notes, totalBeats, bpm, keySig);

    const entry: SongCatalogEntry = {
      id,
      slug: id,
      titleZh: cleanTitle,
      titleEn: cleanTitle,
      composer: '本地导入',
      composerEn: 'Local MIDI',
      artistZh: '本地导入',
      category: SongCategory.Modern,
      difficulty,
      difficultyLabel: `${difficulty} 级`,
      bpm,
      tempoMarking: MidiFileParser.tempoLabelForBpm(bpm),
      timeSignature,
      timeSignatureChanges: tsChanges.length > 0 ? tsChanges : undefined,
      keySignature: keySig,
      pickupBeats: 0,
      totalBeats,
      noteCount: notes.length,
      description: `从本地 MIDI 文件导入：${fileName}`,
      descriptionEn: `Imported from local MIDI file: ${fileName}`,
      techniqueFocus: ['本地 MIDI'],
      techniqueFocusEn: ['Local MIDI'],
      accentColor: accent,
      scoreFile: `imported/${id}.json`,
      popularityRank: 0,
      popularityScore: 0,
      names: {
        popular: [cleanTitle],
        officialZh: cleanTitle,
        officialEn: cleanTitle,
        original: fileName
      },
      eraOrStyle: '本地导入 MIDI',
      eraOrStyleEn: 'Imported MIDI',
      detailedIntro: `从本地文件《${fileName}》解析导入，仅保存在当前设备。`,
      detailedIntroEn: `Parsed from local file "${fileName}" and stored strictly on this device.`
    };

    const score: PianoScore = {
      notes,
      pedalEvents,
      dynamics,
      totalBeats,
      pickupBeats: 0,
      timeSignatureChanges: tsChanges.length > 0 ? tsChanges : undefined
    };

    const preview = MidiFileParser.buildPreview(id, notes, bpm, totalBeats, beatsPerMeasure);
    return { entry, score, preview };
  }

  private static foldToPianoRange(pitch: number): number {
    let midi = pitch;
    while (midi < 21) {
      midi += 12;
    }
    while (midi > 108) {
      midi -= 12;
    }
    return midi;
  }

  private static readUInt16BE(bytes: Uint8Array, offset: number): number {
    return (bytes[offset] << 8) | bytes[offset + 1];
  }

  private static readUInt32BE(bytes: Uint8Array, offset: number): number {
    return ((bytes[offset] << 24) >>> 0)
      + ((bytes[offset + 1] << 16) >>> 0)
      + ((bytes[offset + 2] << 8) >>> 0)
      + bytes[offset + 3];
  }

  private static readVLQ(bytes: Uint8Array, start: number, end: number): VlqResult | undefined {
    let value = 0;
    let pos = start;
    let count = 0;
    while (pos < end && count < 4) {
      const byte = bytes[pos];
      pos++;
      count++;
      value = (value << 7) | (byte & 0x7F);
      if ((byte & 0x80) === 0) {
        return { value, next: pos };
      }
    }
    return undefined;
  }

  private static roundBeat4(value: number): number {
    return Math.round(value * 10000.0) / 10000.0;
  }

  private static roundBeat3(value: number): number {
    return Math.round(value * 1000.0) / 1000.0;
  }

  private static defaultFinger(midi: number, hand: Hand): number {
    const mod = ((midi % 12) + 12) % 12;
    if (hand === Hand.Right) {
      if (mod === 0 || mod === 5) {
        return 1;
      }
      if (mod === 2 || mod === 7) {
        return 2;
      }
      if (mod === 4 || mod === 9) {
        return 3;
      }
      if (mod === 11) {
        return 4;
      }
      return 3;
    }
    if (mod === 0 || mod === 5) {
      return 5;
    }
    if (mod === 2 || mod === 7) {
      return 4;
    }
    if (mod === 4 || mod === 9) {
      return 3;
    }
    if (mod === 11) {
      return 2;
    }
    return 3;
  }

  static separatePedalChanges(pedals: ReadonlyArray<PedalEvent>): PedalEvent[] {
    const sorted = pedals.slice().sort((a, b) => a.startBeat - b.startBeat);
    const holds: PedalEvent[] = [];
    for (let i = 0; i < sorted.length; i++) {
      const event = sorted[i];
      if (event.endBeat <= event.startBeat + MidiFileParser.BEAT_EPS) {
        continue;
      }
      if (holds.length > 0 && event.startBeat < holds[holds.length - 1].endBeat - MidiFileParser.BEAT_EPS) {
        const last = holds[holds.length - 1];
        holds[holds.length - 1] = {
          startBeat: last.startBeat,
          endBeat: Math.max(last.endBeat, event.endBeat)
        };
      } else {
        holds.push({ startBeat: event.startBeat, endBeat: event.endBeat });
      }
    }
    for (let i = 1; i < holds.length; i++) {
      const prev = holds[i - 1];
      const next = holds[i];
      if (next.startBeat - prev.endBeat <= MidiFileParser.BEAT_EPS) {
        const lift = Math.min(0.04, (prev.endBeat - prev.startBeat) / 4.0);
        const press = Math.min(0.04, (next.endBeat - next.startBeat) / 4.0);
        holds[i - 1] = { startBeat: prev.startBeat, endBeat: prev.endBeat - lift };
        holds[i] = { startBeat: next.startBeat + press, endBeat: next.endBeat };
      }
    }
    return holds;
  }

  private static buildPedalEvents(segments: ReadonlyArray<RawPedalSegment>, trimTicks: number, ppq: number): PedalEvent[] {
    const converted: PedalEvent[] = [];
    for (let i = 0; i < segments.length; i++) {
      const seg = segments[i];
      converted.push({
        startBeat: Math.max(0, seg.startTick - trimTicks) / ppq,
        endBeat: Math.max(0, seg.endTick - trimTicks) / ppq
      });
    }
    return MidiFileParser.separatePedalChanges(converted);
  }

  private static buildDynamics(notes: ReadonlyArray<NoteEvent>): DynamicEvent[] {
    if (notes.length === 0) {
      return [];
    }
    const result: DynamicEvent[] = [];
    let lastMarking: DynamicMarking | undefined = undefined;
    let bucketBeat = -1.0;
    let sumVel = 0.0;
    let count = 0;

    const flush = (): void => {
      if (count <= 0) {
        return;
      }
      const avg = sumVel / count;
      let marking: DynamicMarking = DynamicMarking.FF;
      if (avg < 0.28) {
        marking = DynamicMarking.PP;
      } else if (avg < 0.42) {
        marking = DynamicMarking.P;
      } else if (avg < 0.56) {
        marking = DynamicMarking.MP;
      } else if (avg < 0.72) {
        marking = DynamicMarking.MF;
      } else if (avg < 0.86) {
        marking = DynamicMarking.F;
      }
      if (marking !== lastMarking) {
        result.push({ beat: Math.max(0.0, bucketBeat), marking });
        lastMarking = marking;
      }
    };

    for (let i = 0; i < notes.length; i++) {
      const b = Math.floor(notes[i].startBeat / 4.0) * 4.0;
      if (b !== bucketBeat) {
        flush();
        bucketBeat = b;
        sumVel = notes[i].velocity;
        count = 1;
      } else {
        sumVel += notes[i].velocity;
        count++;
      }
    }
    flush();
    return result;
  }

  private static buildTimeSignatureChanges(
    events: ReadonlyArray<RawTimeSigEvent>,
    trimTicks: number,
    ppq: number
  ): TimeSignatureChange[] {
    if (events.length <= 1) {
      return [];
    }
    const out: TimeSignatureChange[] = [];
    let prev = events[0];
    for (let i = 1; i < events.length; i++) {
      const ev = events[i];
      if (ev.numerator === prev.numerator && ev.denominator === prev.denominator) {
        continue;
      }
      const beat = MidiFileParser.roundBeat3(Math.max(0.0, ev.tick - trimTicks) / ppq);
      out.push({ beat, numerator: ev.numerator, denominator: ev.denominator });
      prev = ev;
    }
    return out;
  }

  private static makeKeySignature(sharps: number, isMinor: boolean): KeySignature {
    const clamped = Math.max(-7, Math.min(7, sharps));
    const info = (isMinor ? MINOR_KEYS.get(clamped) : MAJOR_KEYS.get(clamped))
      ?? { tonic: 'C', zh: 'C 大调', en: 'C Major' };
    return {
      tonic: info.tonic,
      mode: isMinor ? 'minor' : 'major',
      sharps: clamped,
      labelZh: info.zh,
      labelEn: info.en
    };
  }

  private static inferKeySignature(notes: ReadonlyArray<RawNote>): InferredKeyResult {
    const hist: number[] = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    for (let i = 0; i < notes.length; i++) {
      const pc = ((notes[i].midi % 12) + 12) % 12;
      hist[pc] += Math.max(1, notes[i].endTick - notes[i].startTick);
    }
    let histSum = 0.0;
    for (let i = 0; i < 12; i++) {
      histSum += hist[i];
    }
    const mean = histSum / 12.0;

    const correlation = (profile: ReadonlyArray<number>, shift: number): number => {
      let profSum = 0.0;
      for (let i = 0; i < 12; i++) {
        profSum += profile[i];
      }
      const avg = profSum / 12.0;
      let product = 0.0;
      let energy = 0.0;
      let profEnergy = 0.0;
      for (let i = 0; i < 12; i++) {
        const h = hist[(i + shift) % 12] - mean;
        const p = profile[i] - avg;
        product += h * p;
        energy += h * h;
        profEnergy += p * p;
      }
      const denom = Math.sqrt(energy * profEnergy);
      return denom > 1e-6 ? product / denom : 0.0;
    };

    let bestScore = -Infinity;
    let bestSharps = 0;
    let bestMinor = false;
    for (let tonic = 0; tonic < 12; tonic++) {
      const maj = correlation(KS_MAJOR_PROFILE, tonic);
      const min = correlation(KS_MINOR_PROFILE, tonic);
      if (maj > bestScore) {
        bestScore = maj;
        bestSharps = PC_TO_SHARPS_MAJOR[tonic];
        bestMinor = false;
      }
      if (min > bestScore) {
        bestScore = min;
        bestSharps = PC_TO_SHARPS_MINOR[tonic];
        bestMinor = true;
      }
    }
    const inferred: InferredKeyResult = { sharps: bestSharps, isMinor: bestMinor };
    return inferred;
  }

  private static cleanTitleFromFileName(fileName: string): string {
    const stripped = fileName
      .replace(/\.(mid|midi)$/i, '')
      .replace(/_/g, ' ')
      .trim();
    return stripped.length > 0 ? stripped : 'Imported MIDI';
  }

  private static stableShortHash(bytes: Uint8Array, fileName: string): string {
    // 32-bit FNV-1a mix folded into a 10-hex-char deterministic identifier.
    let h1 = 0x811c9dc5;
    let h2 = 0x9e3779b1;
    for (let i = 0; i < fileName.length; i++) {
      const code = fileName.charCodeAt(i);
      h1 = Math.imul(h1 ^ (code & 0xFF), 0x01000193) >>> 0;
      h2 = Math.imul(h2 ^ ((code >> 8) & 0xFF), 0x85ebca6b) >>> 0;
    }
    const sampleCount = Math.min(bytes.byteLength, 4096);
    for (let i = 0; i < sampleCount; i++) {
      h1 = Math.imul(h1 ^ bytes[i], 0x01000193) >>> 0;
      h2 = Math.imul(h2 ^ (bytes[i] ^ (i & 0xFF)), 0x85ebca6b) >>> 0;
    }
    h1 = Math.imul(h1 ^ bytes.byteLength, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (bytes.byteLength >>> 8), 0x85ebca6b) >>> 0;
    const p1 = h1.toString(16).padStart(8, '0');
    const p2 = (h2 & 0xFF).toString(16).padStart(2, '0');
    return `${p1}${p2}`;
  }

  private static tempoLabelForBpm(bpm: number): string {
    if (bpm < 60) {
      return 'Largo';
    }
    if (bpm < 76) {
      return 'Adagio';
    }
    if (bpm < 108) {
      return 'Andante';
    }
    if (bpm < 120) {
      return 'Moderato';
    }
    if (bpm < 156) {
      return 'Allegro';
    }
    return 'Presto';
  }

  private static buildPreview(
    songId: string,
    notes: ReadonlyArray<NoteEvent>,
    bpm: number,
    totalBeats: number,
    beatsPerMeasure: number
  ): SongPreview {
    const secPerBeat = 60.0 / Math.max(1.0, bpm);
    const totalSec = totalBeats * secPerBeat;
    const windowBeats = Math.min(totalBeats, Math.max(beatsPerMeasure * 4.0, 45.0 / secPerBeat));
    const startBeat = 0.0;
    const endBeat = windowBeats;
    const spanBeats = Math.max(1.0, endBeat - startBeat);

    const previewNotes: PreviewNote[] = [];
    let minMidi = 108;
    let maxMidi = 21;
    for (let i = 0; i < notes.length && previewNotes.length < 360; i++) {
      const note = notes[i];
      if (note.startBeat >= endBeat) {
        continue;
      }
      if (note.midi < minMidi) {
        minMidi = note.midi;
      }
      if (note.midi > maxMidi) {
        maxMidi = note.midi;
      }
      const x = Math.max(0.0, Math.min(1.0, (note.startBeat - startBeat) / spanBeats));
      const w = Math.max(0.008, Math.min(1.0 - x, note.durationBeats / spanBeats));
      const velTier = Math.max(0, Math.min(3, Math.floor(note.velocity * 3.99)));
      previewNotes.push({
        xNorm: x,
        widthNorm: w,
        midi: Math.max(0, Math.min(127, note.midi)),
        isRightHand: note.hand === Hand.Right,
        isLead: note.hand === Hand.Right,
        velocityTier: velTier
      });
    }
    if (minMidi > maxMidi) {
      minMidi = 48;
      maxMidi = 72;
    }

    return {
      songId,
      startSec: 0,
      endSec: endBeat * secPerBeat,
      totalSec,
      beatsPerMeasure,
      startBeat: 0,
      endBeat,
      pickupBeats: 0,
      minMidi,
      maxMidi,
      notes: previewNotes,
      chords: []
    };
  }
}
