#!/usr/bin/env node
/**
 * Unified real-score parser and normalizer for PianoVis acoustic drum charts.
 *
 * Supports:
 *   1. Standard MIDI File (SMF Type 0 / Type 1): extracts GM Channel 10 drum track
 *      plus optional same-source melodic/harmonic backing track and sustain pedals.
 *   2. AlphaTab / Guitar Pro JSON (e.g. full-band tabs): expands repeats and
 *      alternate endings identically for both percussion and backing tracks.
 *   3. MusicXML unpitched percussion scores: converts 1-indexed <midi-unpitched>
 *      (minus 1) or display-step/octave notation to canonical 13-piece GM drums.
 *
 * Zero external runtime dependencies.
 */
import fs from 'node:fs';
import { toPreviewField, validatePreviewField } from './pack_song_previews.mjs';

export const DRUM_KEY_SIGNATURE = {
  tonic: 'C',
  mode: 'major',
  sharps: 0,
  labelZh: '无调号（打击乐）',
  labelEn: 'No Key (Percussion)',
};

export const VALID_GM_DRUM_MIDIS = new Set([
  36, 37, 38, 42, 43, 44, 45, 46, 48, 49, 51, 53, 57,
]);

export const PIECE_DURATION = {
  kick: 0.25,
  snare: 0.22,
  rimshot: 0.16,
  'hihat-closed': 0.18,
  'hihat-pedal': 0.16,
  'hihat-open': 0.65,
  'tom-high': 0.35,
  'tom-mid': 0.4,
  'tom-floor': 0.5,
  'crash-left': 1.8,
  'crash-right': 1.9,
  ride: 0.7,
  'ride-bell': 0.55,
};

const FOOT_PIECES = new Set(['kick', 'hihat-pedal']);
const HAND_PRIORITY = {
  snare: 100,
  rimshot: 96,
  'crash-left': 90,
  'crash-right': 89,
  'hihat-open': 86,
  'hihat-closed': 82,
  'ride-bell': 80,
  ride: 78,
  'tom-high': 75,
  'tom-mid': 74,
  'tom-floor': 73,
};

export function mapRawPercussionMidi(rawMidi) {
  switch (Math.round(rawMidi)) {
    case 35:
    case 36:
      return { midi: 36, piece: 'kick' };
    case 37:
      return { midi: 37, piece: 'rimshot', articulation: 'cross-stick' };
    case 38:
    case 39:
      return { midi: 38, piece: 'snare' };
    case 40:
      return { midi: 38, piece: 'snare', articulation: 'rimshot' };
    case 42:
    case 22: // Roland TD-11 closed hi-hat edge
      return { midi: 42, piece: 'hihat-closed' };
    case 44:
      return { midi: 44, piece: 'hihat-pedal' };
    case 46:
    case 26: // Roland TD-11 open hi-hat edge
      return { midi: 46, piece: 'hihat-open', articulation: 'open' };
    case 41:
    case 43:
    case 58: // Roland TD-11 floor tom rim
      return { midi: 43, piece: 'tom-floor' };
    case 45:
    case 47:
      return { midi: 45, piece: 'tom-mid' };
    case 48:
    case 50:
      return { midi: 48, piece: 'tom-high' };
    case 49:
    case 55: // Splash mapped cleanly to left crash
      return { midi: 49, piece: 'crash-left' };
    case 57:
    case 52: // China mapped cleanly to right crash
      return { midi: 57, piece: 'crash-right' };
    case 51:
    case 59:
      return { midi: 51, piece: 'ride' };
    case 53:
      return { midi: 53, piece: 'ride-bell', articulation: 'bell' };
    default:
      return null;
  }
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function round4(v) {
  return Math.round(v * 10000) / 10000;
}

function readBuffer(bufOrPath) {
  if (Buffer.isBuffer(bufOrPath)) return bufOrPath;
  if (bufOrPath instanceof Uint8Array) return Buffer.from(bufOrPath);
  if (typeof bufOrPath === 'string') return fs.readFileSync(bufOrPath);
  throw new Error('Expected Buffer, Uint8Array, or file path');
}

function snapBeatToGrid(beat, gridMode = 'auto', rawBeatsHint = null) {
  const d16 = Math.round(beat * 4) / 4;
  if (gridMode === 'straight') return round4(d16);

  const d12 = Math.round(beat * 3) / 3;
  const d24 = Math.round(beat * 6) / 6;
  const e16 = Math.abs(beat - d16);
  const e12 = Math.abs(beat - d12);
  const e24 = Math.abs(beat - d24);

  if (gridMode === 'triplet') {
    if (e16 <= e12 && e16 <= e24) return round4(d16);
    if (e12 <= e24) return round4(d12);
    return round4(d24);
  }

  // Auto mode: keep 1/16 if close, otherwise preserve triplet/swing subdivision
  if (rawBeatsHint === 'swing') {
    if (e12 <= 0.09) return round4(d12);
  }
  if (e16 <= 0.045 || (e16 <= e12 + 0.01 && e16 <= e24 + 0.01)) return round4(d16);
  if (e12 <= e24 + 0.01) return round4(d12);
  return round4(d24);
}

/**
 * Computes weighted dominant BPM from SMF tempo events so brief intros/ritards
 * do not distort the canonical song tempo.
 */
function pickDominantBpm(tempoEvents, maxTick) {
  if (!tempoEvents || tempoEvents.length === 0) return 120;
  const sorted = [...tempoEvents].sort((a, b) => a.tick - b.tick);
  const buckets = new Map();
  for (let i = 0; i < sorted.length; i++) {
    const start = sorted[i].tick;
    const end = i + 1 < sorted.length ? sorted[i + 1].tick : Math.max(start + 1, maxTick);
    const dur = Math.max(0, end - start);
    const bpm = clamp(Math.round(60_000_000 / Math.max(1000, sorted[i].usPerQuarter)), 35, 260);
    buckets.set(bpm, (buckets.get(bpm) || 0) + dur);
  }
  let bestBpm = 120;
  let bestDur = -1;
  for (const [bpm, dur] of buckets.entries()) {
    if (dur > bestDur) {
      bestDur = dur;
      bestBpm = bpm;
    }
  }
  return bestBpm;
}

/**
 * Parses a Standard MIDI File (Type 0 or Type 1) and extracts Channel 10 drum hits
 * alongside optional same-source melodic/harmonic backing notes and sustain pedals.
 */
export function parseMidiToDrumScore(bufOrPath, options = {}) {
  const buf = readBuffer(bufOrPath);
  if (buf.length < 14 || buf.toString('ascii', 0, 4) !== 'MThd') {
    throw new Error('Invalid MIDI header');
  }
  const headerLen = buf.readUInt32BE(4);
  const numTracks = buf.readUInt16BE(10);
  const division = buf.readUInt16BE(12);
  if ((division & 0x8000) !== 0) {
    throw new Error('SMPTE timecode MIDI division is not supported');
  }
  const tpq = division;
  if (tpq <= 0) throw new Error('Invalid MIDI TPQ');

  let pos = 8 + headerLen;
  const tempoEvents = [];
  const timeSigEvents = [];
  const rawDrumHits = [];
  const rawBackingNotes = [];
  const rawPedals = [];
  const channelProgram = new Array(16).fill(0);
  let maxTick = 0;

  const extractBacking = options.extractBacking !== false;

  for (let ti = 0; ti < numTracks && pos + 8 <= buf.length; ti++) {
    const tag = buf.toString('ascii', pos, pos + 4);
    const trkLen = buf.readUInt32BE(pos + 4);
    pos += 8;
    const end = Math.min(buf.length, pos + trkLen);
    if (tag !== 'MTrk') {
      pos = end;
      continue;
    }

    let p = pos;
    let tick = 0;
    let runningStatus = 0;
    let trkName = '';
    const openNotes = new Map();

    const readVlq = () => {
      let val = 0;
      for (let k = 0; k < 4 && p < end; k++) {
        const b = buf[p++];
        val = (val << 7) | (b & 0x7f);
        if ((b & 0x80) === 0) break;
      }
      return val;
    };

    while (p < end) {
      const delta = readVlq();
      tick += delta;
      if (tick > maxTick) maxTick = tick;
      if (p >= end) break;

      let status = buf[p];
      if (status >= 0x80) {
        p++;
        if (status < 0xf0) runningStatus = status;
      } else {
        if (runningStatus === 0) break;
        status = runningStatus;
      }

      if (status === 0xff) {
        if (p >= end) break;
        const metaType = buf[p++];
        const metaLen = readVlq();
        const mStart = p;
        const mEnd = Math.min(end, p + metaLen);
        if (metaType === 0x51 && mEnd - mStart >= 3) {
          const us = (buf[mStart] << 16) | (buf[mStart + 1] << 8) | buf[mStart + 2];
          if (us > 0) tempoEvents.push({ tick, usPerQuarter: us });
        } else if (metaType === 0x58 && mEnd - mStart >= 2) {
          const numerator = buf[mStart];
          const denominator = Math.pow(2, buf[mStart + 1]);
          if (numerator > 0 && denominator > 0 && denominator <= 32) {
            timeSigEvents.push({ tick, numerator, denominator });
          }
        } else if (metaType === 0x03) {
          trkName = buf.toString('utf8', mStart, mEnd).trim();
        }
        p = mEnd;
        continue;
      }

      if (status === 0xf0 || status === 0xf7) {
        const sysLen = readVlq();
        p = Math.min(end, p + sysLen);
        continue;
      }

      if (status >= 0xf8) {
        // Real-time single-byte message
        continue;
      }
      if (status >= 0xf0) {
        // System common messages
        if (status === 0xf1 || status === 0xf3) p = Math.min(end, p + 1);
        else if (status === 0xf2) p = Math.min(end, p + 2);
        continue;
      }

      const hi = status & 0xf0;
      const ch = status & 0x0f;

      if (hi === 0x90 || hi === 0x80) {
        if (p + 2 > end) break;
        const note = buf[p++];
        const vel = buf[p++];
        const isNoteOn = hi === 0x90 && vel > 0;

        if (ch === 9) {
          if (isNoteOn) {
            const mapped = mapRawPercussionMidi(note);
            if (mapped) {
              rawDrumHits.push({
                rawTick: tick,
                rawBeat: tick / tpq,
                rawMidi: note,
                midi: mapped.midi,
                piece: mapped.piece,
                articulation: mapped.articulation,
                velocity: clamp(vel, 18, 127),
              });
            }
          }
        } else if (extractBacking) {
          const key = `${ch}:${note}`;
          if (isNoteOn) {
            const prev = openNotes.get(key);
            if (prev) {
              rawBackingNotes.push({
                startBeat: prev.tick / tpq,
                durationBeats: Math.max(0.08, (tick - prev.tick) / tpq),
                midi: note,
                velocity: prev.vel,
                program: prev.program,
                ch,
                trkName,
              });
            }
            openNotes.set(key, { tick, vel, program: channelProgram[ch] || 0 });
          } else {
            const prev = openNotes.get(key);
            if (prev) {
              openNotes.delete(key);
              rawBackingNotes.push({
                startBeat: prev.tick / tpq,
                durationBeats: Math.max(0.08, (tick - prev.tick) / tpq),
                midi: note,
                velocity: prev.vel,
                program: prev.program,
                ch,
                trkName,
              });
            }
          }
        }
      } else if (hi === 0xb0) {
        if (p + 2 > end) break;
        const cc = buf[p++];
        const val = buf[p++];
        if (extractBacking && cc === 64 && ch !== 9) {
          rawPedals.push({ beat: tick / tpq, active: val >= 64 });
        }
      } else if (hi === 0xc0) {
        if (p + 1 > end) break;
        const prog = buf[p++];
        channelProgram[ch] = prog;
      } else if (hi === 0xa0 || hi === 0xe0) {
        if (p + 2 > end) break;
        p += 2;
      } else if (hi === 0xd0) {
        if (p + 1 > end) break;
        p += 1;
      }
    }

    if (extractBacking) {
      for (const [key, prev] of openNotes.entries()) {
        const note = Number(key.split(':')[1]);
        rawBackingNotes.push({
          startBeat: prev.tick / tpq,
          durationBeats: Math.max(0.12, (maxTick - prev.tick) / tpq),
          midi: note,
          velocity: prev.vel,
          program: prev.program,
          trkName,
        });
      }
    }
    pos = end;
  }

  // Build time signature schedule
  const sortedTs = timeSigEvents.sort((a, b) => a.tick - b.tick);
  const initialTs =
    sortedTs.length > 0
      ? { numerator: sortedTs[0].numerator, denominator: sortedTs[0].denominator }
      : { numerator: 4, denominator: 4 };
  const timeSignatureChanges = [];
  for (let i = 0; i < sortedTs.length; i++) {
    const ev = sortedTs[i];
    const beat = round4(ev.tick / tpq);
    const prev = timeSignatureChanges[timeSignatureChanges.length - 1];
    if (prev && prev.numerator === ev.numerator && prev.denominator === ev.denominator) continue;
    timeSignatureChanges.push({ beat, numerator: ev.numerator, denominator: ev.denominator });
  }

  const bpm = pickDominantBpm(tempoEvents, maxTick);
  return {
    bpm,
    timeSignature: initialTs,
    timeSignatureChanges: timeSignatureChanges.length > 1 ? timeSignatureChanges : [],
    rawDrumHits,
    rawBackingNotes,
    rawPedals,
    rawTotalBeats: round4(maxTick / tpq),
  };
}

/**
 * Parses an AlphaTab / Guitar Pro JSON full-band score and extracts the real
 * percussion track alongside optional same-source backing tracks using identical
 * repeat and alternate-ending expansion.
 */
export function parseAlphaTabJsonToDrumScore(jsonOrPath, options = {}) {
  let data;
  if (typeof jsonOrPath === 'string') {
    const t = jsonOrPath.trim();
    data = t.startsWith('{') ? JSON.parse(t) : JSON.parse(fs.readFileSync(jsonOrPath, 'utf8'));
  } else if (Buffer.isBuffer(jsonOrPath) || jsonOrPath instanceof Uint8Array) {
    data = JSON.parse(Buffer.from(jsonOrPath).toString('utf8'));
  } else {
    data = jsonOrPath;
  }

  const mbs = Array.isArray(data.masterbars)
    ? data.masterbars
    : Array.isArray(data.masterBars)
      ? data.masterBars
      : [];
  const tracks = Array.isArray(data.tracks) ? data.tracks : [];
  if (tracks.length === 0 || mbs.length === 0) {
    throw new Error('Invalid AlphaTab JSON: missing tracks or masterbars');
  }

  // Locate primary drum / percussion track
  const isDrumTrack = (t) => {
    const ch = Number(
      t?.playbackinfo?.primarychannel ??
        t?.playbackInfo?.primaryChannel ??
        t?.channel?.channel1 ??
        -1,
    );
    const st = t?.staves?.[0];
    const name = String(t?.name || '');
    return Boolean(
      ch === 9 ||
        st?.ispercussion ||
        st?.isPercussion ||
        /drum|perc|kit|鼓/i.test(name),
    );
  };

  let drumTrackIdx = -1;
  let bestDrumCount = -1;
  for (let ti = 0; ti < tracks.length; ti++) {
    const t = tracks[ti];
    if (!isDrumTrack(t)) continue;
    const bars = t?.staves?.[0]?.bars ?? [];
    let cnt = 0;
    for (const b of bars) {
      for (const v of b?.voices ?? []) {
        for (const bt of v?.beats ?? []) {
          if (bt?.isempty || bt?.isEmpty) continue;
          cnt += (bt?.notes ?? []).length;
        }
      }
    }
    if (cnt > bestDrumCount) {
      bestDrumCount = cnt;
      drumTrackIdx = ti;
    }
  }
  if (drumTrackIdx < 0 || bestDrumCount <= 0) {
    throw new Error('No playable percussion/drum track found in AlphaTab JSON');
  }

  // Expand repeats & alternate endings once so drums and backing stay 100% locked
  const expandedOrder = [];
  {
    let i = 0;
    let repeatStart = 0;
    let pass = 1;
    const visitedCounts = new Map();
    const maxSteps = Math.max(64, mbs.length * 4);
    let steps = 0;
    while (i < mbs.length && steps < maxSteps) {
      const mb = mbs[i] || {};
      const alt = Number(mb.alternateendings ?? mb.alternateEndings ?? 0) || 0;
      const isRepStart = Boolean(mb.isrepeatstart ?? mb.isRepeatStart);
      const repCount = Number(mb.repeatcount ?? mb.repeatCount ?? 0) || 0;
      if (isRepStart && (pass === 1 || i !== repeatStart)) {
        if (i !== repeatStart) {
          repeatStart = i;
          pass = 1;
        }
      }
      if (alt > 0) {
        const bit = 1 << (pass - 1);
        if ((alt & bit) === 0) {
          i++;
          continue;
        }
      }
      expandedOrder.push(i);
      steps++;
      if (repCount >= 2) {
        const key = `${repeatStart}:${i}`;
        const seen = (visitedCounts.get(key) ?? 0) + 1;
        visitedCounts.set(key, seen);
        if (seen < repCount) {
          pass = seen + 1;
          i = repeatStart;
          continue;
        }
        visitedCounts.delete(key);
        pass = 1;
        repeatStart = i + 1;
      }
      i++;
    }
  }

  const TICKS_PER_QUARTER = 960;
  // AlphaTab DynamicValue enum: 0=PPP..7=FFF
  const DYN_VEL = [38, 46, 58, 72, 86, 98, 110, 120];
  let curNum = 4;
  let curDen = 4;
  let initialTs = null;
  const tempoBuckets = new Map();
  let initialBpm = Number(data.tempo ?? 0) || 0;
  const timeSignatureChanges = [];

  const barOffsets = [];
  let beatCursor = 0;
  for (let ei = 0; ei < expandedOrder.length; ei++) {
    const barIdx = expandedOrder[ei];
    const mb = mbs[barIdx] || {};
    const nNum = Number(mb.timesignaturenumerator ?? mb.timeSignatureNumerator ?? 0);
    const nDen = Number(mb.timesignaturedenominator ?? mb.timeSignatureDenominator ?? 0);
    if (nNum > 0 && nDen > 0) {
      if (!initialTs) initialTs = { numerator: nNum, denominator: nDen };
      if (nNum !== curNum || nDen !== curDen) {
        curNum = nNum;
        curDen = nDen;
        timeSignatureChanges.push({ beat: round4(beatCursor), numerator: curNum, denominator: curDen });
      }
    } else if (!initialTs) {
      initialTs = { numerator: curNum, denominator: curDen };
    }
    const barBeats = (curNum * 4) / curDen;
    const tas = mb.tempoautomations ?? mb.tempoAutomations ?? [];
    if (Array.isArray(tas)) {
      for (const ta of tas) {
        const v = Number(ta?.value ?? 0);
        if (v >= 35 && v <= 260) {
          if (initialBpm <= 0) initialBpm = Math.round(v);
          tempoBuckets.set(Math.round(v), (tempoBuckets.get(Math.round(v)) || 0) + barBeats);
        }
      }
    }
    barOffsets.push({ barIdx, startBeat: beatCursor, barBeats });
    beatCursor += barBeats;
  }

  let bpm = initialBpm > 0 ? Math.round(initialBpm) : 120;
  if (tempoBuckets.size > 0) {
    let bestDur = -1;
    for (const [b, dur] of tempoBuckets.entries()) {
      if (dur > bestDur) {
        bestDur = dur;
        bpm = b;
      }
    }
  }

  // Extract drum hits
  const rawDrumHits = [];
  const drumTrack = tracks[drumTrackIdx];
  const drumArts = drumTrack.percussionarticulations ?? drumTrack.percussionArticulations ?? [];
  const drumBars = drumTrack.staves[0].bars;

  for (const { barIdx, startBeat } of barOffsets) {
    const bar = drumBars[barIdx];
    if (!bar) continue;
    for (const voice of bar.voices ?? []) {
      let localBeat = 0;
      for (const bt of voice.beats ?? []) {
        const durTicks = Number(bt.playbackduration ?? bt.playbackDuration ?? bt.displayduration ?? bt.displayDuration ?? 0);
        const durBeats = durTicks > 0 ? durTicks / TICKS_PER_QUARTER : 0.25;
        if (!(bt.isempty || bt.isEmpty) && Array.isArray(bt.notes) && bt.notes.length > 0) {
          const baseDyn = Number(bt.dynamics ?? 4);
          let vel = DYN_VEL[clamp(baseDyn, 0, 7)] ?? 86;
          for (const n of bt.notes) {
            const paIdx = Number(n.percussionarticulation ?? n.percussionArticulation ?? -1);
            let rawMidi = -1;
            if (paIdx >= 0) {
              const artObj = Array.isArray(drumArts) ? drumArts[paIdx] : null;
              rawMidi = Number(artObj?.outputmidinumber ?? artObj?.outputMidiNumber ?? paIdx);
            } else if (Number.isFinite(Number(n.element)) && Number.isFinite(Number(n.variation))) {
              rawMidi = Number(n.element);
            } else if (Number.isFinite(Number(n.fret))) {
              rawMidi = Number(n.fret);
            }
            const mapped = mapRawPercussionMidi(rawMidi);
            if (!mapped) continue;
            let nVel = vel;
            if (n.isghost || n.isGhost) nVel = Math.min(nVel, 44);
            if (Number(n.accentuated ?? 0) > 0) nVel = Math.min(122, nVel + 16);
            if (Number.isFinite(Number(n.dynamics))) {
              nVel = DYN_VEL[clamp(Number(n.dynamics), 0, 7)] ?? nVel;
            }
            rawDrumHits.push({
              rawBeat: startBeat + localBeat,
              rawMidi,
              midi: mapped.midi,
              piece: mapped.piece,
              articulation: n.isghost || n.isGhost ? 'ghost' : mapped.articulation,
              velocity: clamp(nVel, 22, 124),
            });
          }
        }
        localBeat += durBeats;
      }
    }
  }

  // Extract same-source backing tracks (Piano, Keyboard, Strings, Guitars, Bass)
  const rawBackingNotes = [];
  if (options.extractBacking !== false) {
    for (let ti = 0; ti < tracks.length; ti++) {
      if (ti === drumTrackIdx) continue;
      const t = tracks[ti];
      if (isDrumTrack(t)) continue;
      const prog = Number(t?.playbackinfo?.program ?? t?.playbackInfo?.program ?? 0);
      const tName = String(t?.name || '');
      for (const staff of t?.staves ?? []) {
        const rawTuning = staff.stringtuning?.tunings ?? staff.stringTuning?.tunings ?? staff.tuning;
        const tuning = Array.isArray(rawTuning) && rawTuning.length > 0 ? rawTuning.map(Number) : [64, 59, 55, 50, 45, 40];
        const capo = Number(staff.capo ?? 0) || 0;
        const bars = staff.bars ?? [];
        for (const { barIdx, startBeat } of barOffsets) {
          const bar = bars[barIdx];
          if (!bar) continue;
          for (const voice of bar.voices ?? []) {
            let localBeat = 0;
            for (const bt of voice.beats ?? []) {
              const durTicks = Number(bt.playbackduration ?? bt.playbackDuration ?? bt.displayduration ?? bt.displayDuration ?? 0);
              const durBeats = durTicks > 0 ? durTicks / TICKS_PER_QUARTER : 0.25;
              if (!(bt.isempty || bt.isEmpty) && Array.isArray(bt.notes) && bt.notes.length > 0) {
                const dyn = Number(bt.dynamics ?? 4);
                const vel = DYN_VEL[clamp(dyn, 0, 7)] ?? 76;
                for (const n of bt.notes) {
                  if (n.istiedestination || n.isTieDestination) continue;
                  let midi = -1;
                  if (Number.isFinite(Number(n.string)) && Number.isFinite(Number(n.fret))) {
                    const strNum = Number(n.string);
                    const tIdx = tuning.length - strNum;
                    if (tIdx >= 0 && tIdx < tuning.length) {
                      midi = tuning[tIdx] + Number(n.fret) + capo;
                    }
                  } else if (Number.isFinite(Number(n.octave)) && Number.isFinite(Number(n.tone))) {
                    midi = (Number(n.octave) + 1) * 12 + Number(n.tone);
                  }
                  if (midi >= 24 && midi <= 108) {
                    rawBackingNotes.push({
                      startBeat: startBeat + localBeat,
                      durationBeats: Math.max(0.125, durBeats),
                      midi,
                      velocity: vel,
                      program: prog,
                      trkName: tName,
                    });
                  }
                }
              }
              localBeat += durBeats;
            }
          }
        }
      }
    }
  }

  return {
    bpm,
    timeSignature: initialTs ?? { numerator: 4, denominator: 4 },
    timeSignatureChanges,
    rawDrumHits,
    rawBackingNotes,
    rawPedals: [],
    rawTotalBeats: round4(beatCursor),
  };
}

/**
 * Fallback step+octave table for unpitched MusicXML notes lacking <midi-unpitched>.
 */
function displayPitchToGmDrum(step, octave, notehead = '') {
  const key = `${step}${octave}`;
  const isX = /x|cross/i.test(notehead);
  switch (key) {
    case 'F4': return 36; // Kick
    case 'C5': return isX ? 37 : 38; // Snare / cross-stick
    case 'G5': return isX ? 42 : 48; // Closed HH / High tom
    case 'A5': return isX ? 49 : 48; // Crash
    case 'F5': return isX ? 51 : 48; // Ride
    case 'E5': return 45; // Mid tom
    case 'D5': return 45;
    case 'A4': return 43; // Floor tom
    case 'D4': return 44; // Pedal HH
    default: return 38;
  }
}

function getXmlTagText(xml, tag) {
  const m = xml.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`));
  return m ? m[1].trim() : '';
}

/**
 * Parses a MusicXML unpitched percussion score (e.g. stickflow-drum-patterns CC0).
 * Properly converts 1-indexed <midi-unpitched> values by subtracting 1 for GM MIDI.
 */
export function parseMusicXmlToDrumScore(xmlInput, options = {}) {
  const xml = typeof xmlInput === 'string' && !xmlInput.trim().startsWith('<')
    ? fs.readFileSync(xmlInput, 'utf8')
    : String(xmlInput);

  // Build score-instrument ID -> GM drum MIDI map from <part-list>
  const instToMidi = new Map();
  for (const m of xml.matchAll(/<midi-instrument\s+id="([^"]+)">([\s\S]*?)<\/midi-instrument>/g)) {
    const id = m[1];
    const body = m[2];
    const mu = getXmlTagText(body, 'midi-unpitched');
    if (mu && Number.isFinite(Number(mu))) {
      instToMidi.set(id, Number(mu) - 1);
    }
  }
  // Instrument name fallback if <midi-unpitched> missing
  const nameToMidi = new Map();
  for (const m of xml.matchAll(/<score-instrument\s+id="([^"]+)">([\s\S]*?)<\/score-instrument>/g)) {
    const id = m[1];
    const nm = getXmlTagText(m[2], 'instrument-name').toLowerCase();
    if (!instToMidi.has(id)) {
      if (nm.includes('bass drum') || nm.includes('kick')) nameToMidi.set(id, 36);
      else if (nm.includes('side stick') || nm.includes('cross')) nameToMidi.set(id, 37);
      else if (nm.includes('snare')) nameToMidi.set(id, 38);
      else if (nm.includes('closed hi-hat')) nameToMidi.set(id, 42);
      else if (nm.includes('pedal hi-hat')) nameToMidi.set(id, 44);
      else if (nm.includes('open hi-hat')) nameToMidi.set(id, 46);
      else if (nm.includes('floor tom')) nameToMidi.set(id, 43);
      else if (nm.includes('mid tom') || nm.includes('low tom')) nameToMidi.set(id, 45);
      else if (nm.includes('high tom')) nameToMidi.set(id, 48);
      else if (nm.includes('crash cymbal 2')) nameToMidi.set(id, 57);
      else if (nm.includes('crash')) nameToMidi.set(id, 49);
      else if (nm.includes('ride bell')) nameToMidi.set(id, 53);
      else if (nm.includes('ride')) nameToMidi.set(id, 51);
    }
  }

  let bpm = options.bpmOverride ?? 0;
  if (!bpm) {
    const soundTempo = xml.match(/<sound[^>]*tempo="([0-9.]+)"/);
    if (soundTempo) bpm = Math.round(Number(soundTempo[1]));
  }
  if (!bpm) {
    const miscTempo = xml.match(/<miscellaneous-field\s+name="defaultBpm">([0-9.]+)<\/miscellaneous-field>/);
    if (miscTempo) bpm = Math.round(Number(miscTempo[1]));
  }
  if (!bpm || bpm < 35 || bpm > 260) bpm = 100;

  let curDiv = 1;
  let curNum = 4;
  let curDen = 4;
  let initialTs = null;
  const timeSignatureChanges = [];
  const baseHits = [];

  const partMatch = xml.match(/<part[^>]*>([\s\S]*?)<\/part>/);
  if (!partMatch) throw new Error('No <part> element found in MusicXML');
  const partBody = partMatch[1];

  let measureStartBeat = 0;
  for (const mm of partBody.matchAll(/<measure[^>]*>([\s\S]*?)<\/measure>/g)) {
    const mXml = mm[1];
    const divTxt = getXmlTagText(mXml, 'divisions');
    if (divTxt && Number(divTxt) > 0) curDiv = Number(divTxt);

    const timeBlock = mXml.match(/<time[^>]*>([\s\S]*?)<\/time>/);
    if (timeBlock) {
      const nb = Number(getXmlTagText(timeBlock[1], 'beats'));
      const bt = Number(getXmlTagText(timeBlock[1], 'beat-type'));
      if (nb > 0 && bt > 0) {
        if (!initialTs) initialTs = { numerator: nb, denominator: bt };
        if (nb !== curNum || bt !== curDen) {
          curNum = nb;
          curDen = bt;
          timeSignatureChanges.push({ beat: round4(measureStartBeat), numerator: curNum, denominator: curDen });
        }
      }
    } else if (!initialTs) {
      initialTs = { numerator: curNum, denominator: curDen };
    }

    let cursorDiv = 0;
    let lastNoteStartDiv = 0;

    const tokenRe = /<(note|backup|forward)(?:\s[^>]*)?>([\s\S]*?)<\/\1>/g;
    for (const tm of mXml.matchAll(tokenRe)) {
      const kind = tm[1];
      const body = tm[2];
      const durVal = Number(getXmlTagText(body, 'duration') || 0);
      if (kind === 'backup') {
        cursorDiv = Math.max(0, cursorDiv - durVal);
        continue;
      }
      if (kind === 'forward') {
        cursorDiv += durVal;
        continue;
      }
      const isRest = /<rest(?:\s|\/|>)/.test(body);
      const isGrace = /<grace(?:\s|\/|>)/.test(body);
      const isChord = /<chord(?:\s|\/|>)/.test(body);
      const noteStartDiv = isChord ? lastNoteStartDiv : cursorDiv;
      if (!isRest && !isGrace) {
        const instMatch = body.match(/<instrument\s+id="([^"]+)"/);
        const instId = instMatch ? instMatch[1] : '';
        let rawMidi = instToMidi.get(instId) ?? nameToMidi.get(instId);
        if (rawMidi === undefined) {
          const step = getXmlTagText(body, 'display-step');
          const oct = getXmlTagText(body, 'display-octave');
          const head = getXmlTagText(body, 'notehead');
          if (step && oct) rawMidi = displayPitchToGmDrum(step, oct, head);
        }
        const mapped = rawMidi !== undefined ? mapRawPercussionMidi(rawMidi) : null;
        if (mapped) {
          const isAccent = /<accent(?:\s|\/|>)/.test(body);
          const isParentheses = /notehead[^>]*parentheses="yes"/.test(body);
          const vel = isParentheses ? 40 : isAccent ? 110 : 88;
          baseHits.push({
            rawBeat: measureStartBeat + noteStartDiv / curDiv,
            rawMidi,
            midi: mapped.midi,
            piece: mapped.piece,
            articulation: isParentheses ? 'ghost' : isAccent ? 'accent' : mapped.articulation,
            velocity: vel,
          });
        }
      }
      if (!isChord && !isGrace) {
        lastNoteStartDiv = cursorDiv;
        cursorDiv += durVal;
      }
    }

    measureStartBeat += (curNum * 4) / curDen;
  }

  const repeatCount = Math.max(1, Math.round(options.repeatCount ?? 1));
  const rawDrumHits = [];
  for (let r = 0; r < repeatCount; r++) {
    const offset = r * measureStartBeat;
    for (const h of baseHits) {
      rawDrumHits.push({ ...h, rawBeat: h.rawBeat + offset });
    }
  }

  return {
    bpm,
    timeSignature: initialTs ?? { numerator: 4, denominator: 4 },
    timeSignatureChanges: timeSignatureChanges.length > 0 && repeatCount === 1 ? timeSignatureChanges : [],
    rawDrumHits,
    rawBackingNotes: [],
    rawPedals: [],
    rawTotalBeats: round4(measureStartBeat * repeatCount),
  };
}

/**
 * Selects a balanced polyphonic backing accompaniment (max 6 voices per time slot,
 * preserving highest melody + lowest bass + spread inner voices) and folds pitches
 * into piano range 28..96 with gentle backing velocities.
 */
function buildCleanBackingNotes(rawBackingNotes, trimBeats, totalBeats) {
  if (!Array.isArray(rawBackingNotes) || rawBackingNotes.length === 0) return [];
  const filtered = [];
  for (const n of rawBackingNotes) {
    // Skip GM sound effects (112..127) and excessively noisy micro-glitches
    if (n.program >= 112) continue;
    const sb = n.startBeat - trimBeats;
    if (sb < -0.02 || sb >= totalBeats - 0.05) continue;
    let midi = Math.round(n.midi);
    while (midi < 28) midi += 12;
    while (midi > 96) midi -= 12;
    filtered.push({
      startBeat: round4(Math.max(0, sb)),
      durationBeats: round4(clamp(n.durationBeats, 0.125, 4.0)),
      midi,
      velocity: clamp(Math.round(36 + (clamp(n.velocity, 20, 127) / 127) * 52), 34, 88),
      isBass: (n.program >= 32 && n.program <= 39) || /bass|贝斯|贝司/i.test(n.trkName || ''),
    });
  }

  // Group by 1/16 beat slot and dedup same MIDI keeping longest/loudest
  const slots = new Map();
  for (const n of filtered) {
    const sk = Math.round(n.startBeat * 4);
    if (!slots.has(sk)) slots.set(sk, new Map());
    const byMidi = slots.get(sk);
    const prev = byMidi.get(n.midi);
    if (!prev || n.velocity > prev.velocity || n.durationBeats > prev.durationBeats) {
      byMidi.set(n.midi, n);
    }
  }

  const out = [];
  let idx = 0;
  for (const sk of [...slots.keys()].sort((a, b) => a - b)) {
    const arr = [...slots.get(sk).values()].sort((a, b) => a.midi - b.midi);
    let chosen;
    if (arr.length <= 6) {
      chosen = arr;
    } else {
      // Always keep lowest bass + highest melody + 4 evenly spread inner voices
      chosen = [arr[0]];
      const inner = arr.slice(1, arr.length - 1);
      for (let k = 0; k < 4; k++) {
        const ii = Math.min(inner.length - 1, Math.floor((k * inner.length) / 4));
        chosen.push(inner[ii]);
      }
      chosen.push(arr[arr.length - 1]);
    }
    for (const c of chosen) {
      out.push({
        id: `bg-${idx++}`,
        midi: c.midi,
        startBeat: c.startBeat,
        durationBeats: c.durationBeats,
        velocity: c.velocity,
        hand: c.midi < 60 ? 'left' : 'right',
      });
    }
  }
  return out;
}

/**
 * Normalizes parsed raw drum events + optional backing track into a canonical
 * PianoVis drum JSON payload with zero same-key duplicates, zero limb conflicts,
 * strict offGrid < 2%, dynamics markers, and a validated PVSP v1 preview.
 */
export function normalizeDrumScore(parsed, options = {}) {
  const ts = parsed.timeSignature ?? { numerator: 4, denominator: 4 };
  const barBeats = (ts.numerator * 4) / ts.denominator;
  const gridMode = options.gridMode ?? 'auto';
  const maxBeats = options.maxBeats ?? Infinity;
  const rawHits = parsed.rawDrumHits ?? [];
  if (rawHits.length === 0) throw new Error('Score has zero mapped drum hits');

  // Measure leading silence in whole bars so harmonic downbeat phase never shifts
  const earliestRaw = Math.min(...rawHits.map((h) => h.rawBeat));
  const trimWholeBars = options.trimLeadingSilence === false ? 0 : Math.max(0, Math.floor((earliestRaw - 0.05) / barBeats));
  const trimBeats = trimWholeBars * barBeats;

  // Snap to musical grid & dedup same (slot, midi) keeping loudest hit
  const slotMap = new Map();
  for (const h of rawHits) {
    const shifted = h.rawBeat - trimBeats;
    if (shifted < -0.05 || shifted >= maxBeats) continue;
    const snapped = snapBeatToGrid(Math.max(0, shifted), gridMode, options.feel);
    const tKey = Math.round(snapped * 1000);
    const dKey = `${tKey}:${h.midi}`;
    const prev = slotMap.get(dKey);
    if (!prev || h.velocity > prev.velocity) {
      slotMap.set(dKey, {
        piece: h.piece,
        midi: h.midi,
        startBeat: snapped,
        tKey,
        durationBeats: PIECE_DURATION[h.piece] ?? 0.25,
        velocity: clamp(Math.round(h.velocity), 24, 122),
        articulation: h.articulation,
      });
    }
  }

  // Group by simultaneous time slot to enforce at most 2 hand hits (0 limb conflicts)
  const byTime = new Map();
  for (const hit of slotMap.values()) {
    if (!byTime.has(hit.tKey)) byTime.set(hit.tKey, []);
    byTime.get(hit.tKey).push(hit);
  }

  const finalHits = [];
  let prevSingleHand = 'LH';
  let prevSingleBeat = -10;

  for (const tKey of [...byTime.keys()].sort((a, b) => a - b)) {
    const group = byTime.get(tKey);
    const feet = [];
    const hands = [];
    for (const h of group) {
      if (FOOT_PIECES.has(h.piece)) feet.push(h);
      else hands.push(h);
    }

    for (const f of feet) {
      finalHits.push({
        ...f,
        limb: f.piece === 'kick' ? 'RF' : 'LF',
        hand: 'left',
      });
    }

    // If a busy MIDI slot has 3+ simultaneous hand drums, retain top 2 by priority & velocity
    hands.sort((a, b) => {
      const pa = (HAND_PRIORITY[a.piece] ?? 50) + a.velocity * 0.25;
      const pb = (HAND_PRIORITY[b.piece] ?? 50) + b.velocity * 0.25;
      return pb - pa;
    });
    const keptHands = hands.slice(0, 2);

    if (keptHands.length === 2) {
      const [a, b] = keptHands;
      const isTimekeeper = (p) => p === 'hihat-closed' || p === 'hihat-open' || p === 'ride' || p === 'ride-bell';
      const isBackbeat = (p) => p === 'snare' || p === 'rimshot' || p === 'crash-left';
      if (isTimekeeper(a.piece) && !isTimekeeper(b.piece)) {
        finalHits.push({ ...a, limb: 'RH', hand: 'right' });
        finalHits.push({ ...b, limb: 'LH', hand: 'right' });
      } else if (isTimekeeper(b.piece) && !isTimekeeper(a.piece)) {
        finalHits.push({ ...b, limb: 'RH', hand: 'right' });
        finalHits.push({ ...a, limb: 'LH', hand: 'right' });
      } else if (isBackbeat(a.piece) && !isBackbeat(b.piece)) {
        finalHits.push({ ...a, limb: 'LH', hand: 'right' });
        finalHits.push({ ...b, limb: 'RH', hand: 'right' });
      } else if (a.piece === 'tom-floor' || a.piece === 'crash-right') {
        finalHits.push({ ...a, limb: 'RH', hand: 'right' });
        finalHits.push({ ...b, limb: 'LH', hand: 'right' });
      } else {
        finalHits.push({ ...a, limb: 'RH', hand: 'right' });
        finalHits.push({ ...b, limb: 'LH', hand: 'right' });
      }
      prevSingleBeat = keptHands[0].startBeat;
      prevSingleHand = 'RH';
    } else if (keptHands.length === 1) {
      const h = keptHands[0];
      let limb;
      if (h.piece === 'hihat-closed' || h.piece === 'hihat-open' || h.piece === 'ride' || h.piece === 'ride-bell' || h.piece === 'crash-right' || h.piece === 'tom-floor') {
        limb = h.startBeat - prevSingleBeat <= 0.30 && prevSingleHand === 'RH' && h.piece === 'tom-floor' ? 'LH' : 'RH';
      } else if (h.piece === 'crash-left' || h.piece === 'rimshot') {
        limb = 'LH';
      } else if (h.startBeat - prevSingleBeat <= 0.30) {
        // Alternate fast consecutive snare/tom strokes
        limb = prevSingleHand === 'RH' ? 'LH' : 'RH';
      } else {
        limb = h.piece === 'snare' ? 'LH' : 'RH';
      }
      finalHits.push({ ...h, limb, hand: 'right' });
      prevSingleHand = limb;
      prevSingleBeat = h.startBeat;
    }
  }

  const limbOrder = { RH: 0, LH: 1, RF: 2, LF: 3 };
  finalHits.sort((a, b) => a.startBeat - b.startBeat || (limbOrder[a.limb] ?? 9) - (limbOrder[b.limb] ?? 9));

  const lastHitBeat = finalHits.length > 0 ? finalHits[finalHits.length - 1].startBeat : 0;
  const totalBeats = round4(
    Math.max(
      barBeats,
      Math.ceil((lastHitBeat + 0.5) / barBeats) * barBeats,
    ),
  );

  // Convert hits to canonical PianoVis NoteEvent list
  const notes = finalHits.map((h, i) => {
    const art =
      h.articulation ??
      (h.piece === 'hihat-open'
        ? 'open'
        : h.piece === 'ride-bell'
          ? 'bell'
          : h.piece === 'rimshot'
            ? 'cross-stick'
            : h.velocity <= 46
              ? 'ghost'
              : h.velocity >= 106
                ? 'accent'
                : 'normal');
    return {
      id: `n-${i}`,
      midi: h.midi,
      startBeat: h.startBeat,
      durationBeats: h.durationBeats,
      velocity: h.velocity,
      hand: h.hand,
      drumMeta: {
        piece: h.piece,
        limb: h.limb,
        articulation: art,
      },
    };
  });

  // Derive coarse dynamics markings every 4 bars
  const dynamics = [];
  let lastDyn = '';
  for (let b = 0; b < totalBeats; b += barBeats * 4) {
    const slice = notes.filter((n) => n.startBeat >= b && n.startBeat < b + barBeats * 4);
    if (slice.length === 0) continue;
    const avg = slice.reduce((s, n) => s + n.velocity, 0) / slice.length;
    const mark = avg >= 104 ? 'ff' : avg >= 92 ? 'f' : avg >= 76 ? 'mf' : avg >= 60 ? 'mp' : 'p';
    if (mark !== lastDyn) {
      dynamics.push({ beat: round4(b), marking: mark });
      lastDyn = mark;
    }
  }
  if (dynamics.length === 0) dynamics.push({ beat: 0, marking: 'mf' });

  const backingNotes = buildCleanBackingNotes(parsed.rawBackingNotes ?? [], trimBeats, totalBeats);
  const backingPedalEvents = (parsed.rawPedals ?? [])
    .map((p) => ({ beat: round4(p.beat - trimBeats), active: Boolean(p.active) }))
    .filter((p) => p.beat >= 0 && p.beat < totalBeats);

  const timeSignatureChanges = (parsed.timeSignatureChanges ?? [])
    .map((c) => ({ ...c, beat: round4(c.beat - trimBeats) }))
    .filter((c) => c.beat > 0 && c.beat < totalBeats);

  const kitPieces = [...new Set(finalHits.map((h) => h.piece))];
  const bpm = options.bpmOverride ?? parsed.bpm ?? 120;

  // Build validated PVSP v1 preview header picking the richest ~16-32 beat excerpt
  const winBeats = Math.min(totalBeats, Math.max(barBeats * 4, Math.min(barBeats * 12, (bpm / 60) * 32)));
  let bestStart = 0;
  let bestScore = -1;
  for (let sb = 0; sb <= Math.max(0, totalBeats - winBeats); sb += barBeats) {
    const eb = sb + winBeats;
    let cnt = 0;
    const pcs = new Set();
    for (const n of notes) {
      if (n.startBeat >= sb && n.startBeat < eb) {
        cnt++;
        pcs.add(n.midi);
      }
    }
    const sc = cnt + pcs.size * 18;
    if (sc > bestScore) {
      bestScore = sc;
      bestStart = sb;
    }
  }
  const endBeat = Math.min(totalBeats, Math.max(bestStart + 0.5, bestStart + winBeats));
  const spanBeats = Math.max(0.5, endBeat - bestStart);
  const rawPreviewNotes = notes
    .filter((n) => n.startBeat >= bestStart && n.startBeat < endBeat)
    .slice(0, 480)
    .map((n) => {
      const x = clamp((n.startBeat - bestStart) / spanBeats, 0, 0.999);
      const w = clamp(n.durationBeats / spanBeats, 0.004, Math.max(0.004, 1 - x));
      return {
        x,
        w,
        midi: n.midi,
        hand: n.hand === 'left' ? 1 : 0,
        isLead: n.midi === 38 || n.midi === 49 || n.midi === 57,
        velTier: n.velocity >= 102 ? 3 : n.velocity >= 84 ? 2 : n.velocity >= 60 ? 1 : 0,
      };
    })
    .sort((a, b) => a.x - b.x || a.midi - b.midi);

  const preview = toPreviewField({
    id: options.id || 'drum-score',
    startSec: (bestStart / Math.max(1, bpm)) * 60,
    endSec: (endBeat / Math.max(1, bpm)) * 60,
    totalSec: (totalBeats / Math.max(1, bpm)) * 60,
    beatsPerMeasure: barBeats,
    startBeat: bestStart,
    endBeat,
    pickupBeats: 0,
    minMidi: 36,
    maxMidi: 57,
    notes: rawPreviewNotes.length > 0 ? rawPreviewNotes : [{ x: 0, w: 0.05, midi: 36, hand: 1, isLead: false, velTier: 2 }],
    chords: [],
  });
  validatePreviewField(preview, options.id || 'drum-score');

  return {
    preview,
    bpm,
    timeSignature: ts,
    ...(timeSignatureChanges.length > 0 ? { timeSignatureChanges } : {}),
    totalBeats,
    noteCount: notes.length,
    kitPieces,
    dynamics,
    notes,
    pedalEvents: [],
    hasBackingTrack: backingNotes.length >= 16,
    ...(backingNotes.length >= 16 ? { backingNotes } : {}),
    ...(backingNotes.length >= 16 && backingPedalEvents.length > 0 ? { backingPedalEvents } : {}),
  };
}

export function isDrumHitOffGrid(beat) {
  const d16 = Math.abs(beat - Math.round(beat * 4) / 4);
  const d12 = Math.abs(beat - Math.round(beat * 3) / 3);
  const d24 = Math.abs(beat - Math.round(beat * 6) / 6);
  return Math.min(d16, d12, d24) > 0.015;
}
