/**
 * Zero-dependency multi-format solo guitar score parser and QA normalizer.
 *
 * Supported input formats:
 *   1. Standard MIDI (.mid / .midi) — SMF Type 0 / 1 / 2, multi-voice solo guitar merge
 *   2. MusicXML (.xml / .musicxml) — treble-8vb / <transpose>, skips duplicate TAB staves,
 *      handles <chord/>, <backup>/<forward>, <tie>/<tied>, meter/key/tempo/dynamics
 *   3. Compressed MusicXML (.mxl) — pure-Node ZIP inflate + unzip fallback
 *   4. Humdrum **kern (.krn) — multi-spine polyphony, space-separated chords, ties, tuplets
 *   5. ABC Notation (.abc) — multi-voice V:, modal/major/minor keys, [CEG] chords, broken rhythms, tuplets
 *
 * Preserves authentic 2- to 6-string guitar polyphony (bass + melody + arpeggios + barre chords)
 * within the standard guitar pitch range E2 (40) through E6 (88).
 */
import fs from 'node:fs';
import zlib from 'node:zlib';
import { execFileSync } from 'node:child_process';

export const GUITAR_MIN_MIDI = 40; // E2 (open 6th string E6)
export const GUITAR_STANDARD_MAX_MIDI = 83; // B5 (19th fret on 1st string e1)
export const GUITAR_MAX_MIDI = 88; // E6 (24th fret / harmonic on 1st string e1)
export const GUITAR_MAX_POLYPHONY = 6;

const STEP_TO_PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

const MAJOR_TONICS_BY_SHARPS = {
  '-7': 'Cb', '-6': 'Gb', '-5': 'Db', '-4': 'Ab', '-3': 'Eb', '-2': 'Bb', '-1': 'F',
  '0': 'C', '1': 'G', '2': 'D', '3': 'A', '4': 'E', '5': 'B', '6': 'F#', '7': 'C#',
};

const MINOR_TONICS_BY_SHARPS = {
  '-7': 'Ab', '-6': 'Eb', '-5': 'Bb', '-4': 'F', '-3': 'C', '-2': 'G', '-1': 'D',
  '0': 'A', '1': 'E', '2': 'B', '3': 'F#', '4': 'C#', '5': 'G#', '6': 'D#', '7': 'A#',
};

const TONIC_ZH_DISPLAY = {
  Cb: '降 C', Gb: '降 G', Db: '降 D', Ab: '降 A', Eb: '降 E', Bb: '降 B', F: 'F',
  C: 'C', G: 'G', D: 'D', A: 'A', E: 'E', B: 'B', 'F#': '升 F', 'C#': '升 C',
  'G#': '升 G', 'D#': '升 D', 'A#': '升 A',
};

export function buildKeySignatureFromFifths(fifths = 0, mode = 'major') {
  const clamped = Math.max(-7, Math.min(7, Math.trunc(fifths)));
  const cleanMode = mode === 'minor' ? 'minor' : 'major';
  const tonic =
    cleanMode === 'minor'
      ? MINOR_TONICS_BY_SHARPS[String(clamped)] ?? 'A'
      : MAJOR_TONICS_BY_SHARPS[String(clamped)] ?? 'C';
  const accSuffix =
    clamped > 0 ? ` (${clamped}♯)` : clamped < 0 ? ` (${Math.abs(clamped)}♭)` : '';
  const zhTonic = TONIC_ZH_DISPLAY[tonic] ?? tonic;
  const labelZh =
    cleanMode === 'minor'
      ? `${zhTonic.length === 1 ? zhTonic.toLowerCase() : zhTonic} 小调${accSuffix}`
      : `${zhTonic} 大调${accSuffix}`;
  const labelEn = `${tonic.replace('#', '♯').replace('b', '♭')} ${
    cleanMode === 'minor' ? 'Minor' : 'Major'
  }${accSuffix}`;
  return {
    tonic,
    mode: cleanMode,
    sharps: clamped,
    labelZh,
    labelEn,
  };
}

export function inferFallbackGuitarFinger(midi) {
  const opens = [64, 59, 55, 50, 45, 40];
  for (const open of opens) {
    if (midi >= open) {
      const fret = midi - open;
      if (fret === 0) return 0;
      if (fret <= 4) return Math.min(4, fret);
      return ((fret - 1) % 4) + 1;
    }
  }
  return 1;
}

function velocityToDynamicMarking(vel) {
  if (vel < 0.30) return 'pp';
  if (vel < 0.46) return 'p';
  if (vel < 0.62) return 'mp';
  if (vel < 0.78) return 'mf';
  if (vel < 0.90) return 'f';
  return 'ff';
}

function normalizeDynamicToken(tok) {
  const t = String(tok || '').trim().toLowerCase();
  if (t === 'ppp' || t === 'pp') return 'pp';
  if (t === 'p') return 'p';
  if (t === 'mp') return 'mp';
  if (t === 'mf') return 'mf';
  if (t === 'f' || t === 'fz' || t === 'sf' || t === 'sfz') return 'f';
  if (t === 'ff' || t === 'fff') return 'ff';
  return null;
}

function toBuffer(bufOrPath) {
  if (typeof bufOrPath === 'string') {
    return fs.readFileSync(bufOrPath);
  }
  if (Buffer.isBuffer(bufOrPath)) return bufOrPath;
  if (bufOrPath instanceof Uint8Array) return Buffer.from(bufOrPath);
  throw new Error('Expected Buffer, Uint8Array, or file path string');
}

function toText(textOrBufOrPath) {
  if (typeof textOrBufOrPath === 'string') {
    if (
      !textOrBufOrPath.includes('\n') &&
      textOrBufOrPath.length < 4096 &&
      fs.existsSync(textOrBufOrPath)
    ) {
      return fs.readFileSync(textOrBufOrPath, 'utf8');
    }
    return textOrBufOrPath;
  }
  return toBuffer(textOrBufOrPath).toString('utf8');
}

/* ==========================================================================
   1. Standard MIDI File (.mid / .midi) Parser
   ========================================================================== */

const GUITAR_GM_PROGRAMS = new Set([24, 25, 26, 27, 28, 29, 30, 31]);

function computeWeightedMedianBpm(tempoEvents, totalTicks) {
  const valid = tempoEvents
    .filter((e) => Number.isFinite(e.bpm) && e.bpm >= 24 && e.bpm <= 260)
    .sort((a, b) => a.tick - b.tick);
  if (valid.length === 0) return { bpm: 100, hasExplicitTempo: false, tempoCount: 0 };
  if (valid.length === 1) {
    return { bpm: Math.round(valid[0].bpm), hasExplicitTempo: true, tempoCount: 1 };
  }
  const weighted = [];
  let sumW = 0;
  for (let i = 0; i < valid.length; i++) {
    const start = valid[i].tick;
    const end = i + 1 < valid.length ? valid[i + 1].tick : Math.max(start + 480, totalTicks);
    const w = Math.max(1, end - start);
    weighted.push({ bpm: valid[i].bpm, w });
    sumW += w;
  }
  weighted.sort((a, b) => a.bpm - b.bpm);
  let acc = 0;
  for (const item of weighted) {
    acc += item.w;
    if (acc >= sumW * 0.5) {
      return { bpm: Math.round(item.bpm), hasExplicitTempo: true, tempoCount: valid.length };
    }
  }
  return { bpm: Math.round(valid[0].bpm), hasExplicitTempo: true, tempoCount: valid.length };
}

export function parseMidiToGuitarNotes(bufOrPath, opts = {}) {
  const buf = toBuffer(bufOrPath);
  if (buf.length < 14 || buf.toString('ascii', 0, 4) !== 'MThd') {
    throw new Error('Invalid MIDI file: missing MThd header');
  }
  const headerLen = buf.readUInt32BE(4);
  const format = buf.readUInt16BE(8);
  const numTracks = buf.readUInt16BE(10);
  const rawDivision = buf.readUInt16BE(12);
  let ticksPerQuarter = 480;
  if ((rawDivision & 0x8000) === 0) {
    ticksPerQuarter = Math.max(1, rawDivision);
  } else {
    const fps = 256 - (rawDivision >> 8);
    const subFrames = rawDivision & 0xff;
    ticksPerQuarter = Math.max(1, Math.round((fps * subFrames) / 2));
  }

  let offset = 8 + headerLen;
  const tempoEvents = [];
  const timeSigEvents = [];
  const keySigEvents = [];
  const parsedTracks = [];
  let maxTrackTick = 0;

  for (let tIdx = 0; tIdx < numTracks && offset + 8 <= buf.length; tIdx++) {
    const chunkId = buf.toString('ascii', offset, offset + 4);
    const chunkLen = buf.readUInt32BE(offset + 4);
    const trackEnd = Math.min(buf.length, offset + 8 + chunkLen);
    offset += 8;

    if (chunkId !== 'MTrk') {
      offset = trackEnd;
      continue;
    }

    let pos = offset;
    let tick = 0;
    let runningStatus = 0;
    let trackName = '';
    let instrumentName = '';
    const programs = new Set();
    const channels = new Set();
    const programByChannel = new Map();
    const openNotes = new Map();
    const rawNotes = [];

    const readVarLen = () => {
      let value = 0;
      let count = 0;
      while (pos < trackEnd && count < 5) {
        const b = buf[pos++];
        value = (value << 7) | (b & 0x7f);
        count++;
        if ((b & 0x80) === 0) break;
      }
      return value;
    };

    while (pos < trackEnd) {
      tick += readVarLen();
      if (pos >= trackEnd) break;

      let status = buf[pos];
      if (status < 0x80) {
        if (!runningStatus) {
          pos++;
          continue;
        }
        status = runningStatus;
      } else {
        pos++;
        if (status < 0xf0) runningStatus = status;
      }

      if (status === 0xff) {
        if (pos >= trackEnd) break;
        const metaType = buf[pos++];
        const len = readVarLen();
        const dataStart = pos;
        pos = Math.min(trackEnd, pos + len);
        const data = buf.subarray(dataStart, pos);

        if (metaType === 0x03 && !trackName) {
          trackName = data.toString('utf8').replace(/\0/g, '').trim();
        } else if (metaType === 0x04 && !instrumentName) {
          instrumentName = data.toString('utf8').replace(/\0/g, '').trim();
        } else if (metaType === 0x51 && data.length >= 3) {
          const mpqn = (data[0] << 16) | (data[1] << 8) | data[2];
          if (mpqn > 0) {
            tempoEvents.push({ tick, bpm: 60_000_000 / mpqn });
          }
        } else if (metaType === 0x58 && data.length >= 2) {
          const numerator = Math.max(1, data[0]);
          const denominator = Math.max(1, 1 << data[1]);
          timeSigEvents.push({ tick, numerator, denominator });
        } else if (metaType === 0x59 && data.length >= 2) {
          const sf = data.readInt8(0);
          const mi = data[1] === 1 ? 'minor' : 'major';
          keySigEvents.push({ tick, fifths: sf, mode: mi });
        }
        continue;
      }

      if (status === 0xf0 || status === 0xf7) {
        const len = readVarLen();
        pos = Math.min(trackEnd, pos + len);
        continue;
      }

      const high = status & 0xf0;
      const ch = status & 0x0f;

      if (high === 0xc0 || high === 0xd0) {
        const d1 = pos < trackEnd ? buf[pos++] : 0;
        if (high === 0xc0) {
          programs.add(d1);
          channels.add(ch);
          programByChannel.set(ch, d1);
        }
        continue;
      }

      const d1 = pos < trackEnd ? buf[pos++] : 0;
      const d2 = pos < trackEnd ? buf[pos++] : 0;

      if (high === 0x90 && d2 > 0) {
        channels.add(ch);
        const key = `${ch}:${d1}`;
        let stack = openNotes.get(key);
        if (!stack) {
          stack = [];
          openNotes.set(key, stack);
        }
        stack.push({ tick, vel: d2 / 127, program: programByChannel.get(ch) ?? null });
      } else if (high === 0x80 || (high === 0x90 && d2 === 0)) {
        const key = `${ch}:${d1}`;
        const stack = openNotes.get(key);
        if (stack && stack.length > 0) {
          const started = stack.shift();
          const durTicks = Math.max(1, tick - started.tick);
          rawNotes.push({
            midi: d1,
            startBeat: started.tick / ticksPerQuarter,
            durationBeats: durTicks / ticksPerQuarter,
            velocity: started.vel,
            channel: ch,
            program: started.program,
          });
        }
      }
    }

    for (const [key, stack] of openNotes.entries()) {
      const [chStr, midiStr] = key.split(':');
      const chNum = Number(chStr);
      for (const started of stack) {
        const durTicks = Math.max(ticksPerQuarter / 4, tick - started.tick);
        rawNotes.push({
          midi: Number(midiStr),
          startBeat: started.tick / ticksPerQuarter,
          durationBeats: durTicks / ticksPerQuarter,
          velocity: started.vel,
          channel: chNum,
          program: started.program,
        });
      }
    }

    if (tick > maxTrackTick) maxTrackTick = tick;

    parsedTracks.push({
      trackIndex: tIdx,
      trackName,
      instrumentName,
      programs: [...programs],
      channels: [...channels],
      notes: rawNotes,
    });

    offset = trackEnd;
  }

  const transposeSemis = (opts.transposeOctaves ?? 0) * 12 + (opts.transposeSemitones ?? 0);

  const candidateTracks = parsedTracks.filter(
    (tr) => tr.notes.filter((n) => n.channel !== 9).length > 0,
  );
  if (candidateTracks.length === 0) {
    throw new Error('MIDI contains zero playable non-percussion notes');
  }

  const isNonGuitarTrackName = (label) =>
    /\b(drum|perc|kit|bass\s*guitar|electric\s*bass|synth\s*bass|acoustic\s*bass|contrabass|double\s*bass|cello|viola|violin|flute|oboe|clarinet|trumpet|horn|trombone|vocal|choir|voice\s*lead|lead\s*vox|piano|keys|organ|pad|strings)\b/i.test(
      label,
    ) && !/\b(guitar|chitarra|gitarre|guitare|lute|liuto|vihuela|bass\s*voice|guitar\s*bass)\b/i.test(label);

  const isGuitarTrackName = (label) =>
    /\b(guitar|gtr|chitarra|gitarre|guitare|lute|liuto|vihuela|nylon|acoustic|fingerstyle|classic|classical|steel|solo)\b/i.test(
      label,
    );

  const isSoloVoiceSplitName = (label) =>
    /\b(voice\s*[1-6]|upper|middle|lower|melody|bass|accomp|treble|staff|part\s*[1-6]|v[1-6]|ch\s*[1-6])\b/i.test(
      label,
    );

  let selectedTracks = [];
  if (Array.isArray(opts.trackIndices) && opts.trackIndices.length > 0) {
    const wanted = new Set(opts.trackIndices);
    selectedTracks = candidateTracks.filter((t) => wanted.has(t.trackIndex));
  } else if (typeof opts.trackIndex === 'number') {
    selectedTracks = candidateTracks.filter((t) => t.trackIndex === opts.trackIndex);
  } else if (opts.mergeAllTracks) {
    selectedTracks = candidateTracks;
  } else if (opts.preferGuitarProgram) {
    // Select tracks that contain GM Guitar programs (24..31), optionally restricted to nylon/steel/jazz/clean
    const allowedPrograms = Array.isArray(opts.allowedPrograms)
      ? new Set(opts.allowedPrograms)
      : GUITAR_GM_PROGRAMS;
    const gtrTracks = candidateTracks.filter((tr) => {
      const nonDrum = tr.notes.filter((n) => n.channel !== 9);
      const hasGtrProg =
        tr.programs.some((p) => allowedPrograms.has(p)) ||
        nonDrum.some((n) => n.program !== null && allowedPrograms.has(n.program));
      if (!hasGtrProg) return false;
      const inRange = nonDrum.filter((n) => {
        const m = n.midi + transposeSemis;
        return m >= GUITAR_MIN_MIDI && m <= GUITAR_MAX_MIDI;
      }).length;
      return inRange / nonDrum.length >= 0.88;
    });
    if (gtrTracks.length > 0) {
      // Score guitar tracks by note count + polyphony richness + nylon/steel preference
      const scored = gtrTracks.map((tr) => {
        const notes = tr.notes.filter((n) => n.channel !== 9 && (n.program === null || allowedPrograms.has(n.program)));
        const onsets = new Map();
        for (const n of notes) {
          const bk = Math.round(n.startBeat * 32);
          onsets.set(bk, (onsets.get(bk) ?? 0) + 1);
        }
        const polyRatio = [...onsets.values()].filter((c) => c >= 2).length / Math.max(1, onsets.size);
        const isNylonOrSteel = tr.programs.some((p) => p === 24 || p === 25);
        const isJazzOrClean = tr.programs.some((p) => p === 26 || p === 27);
        const score =
          Math.min(60, Math.log2(notes.length + 1) * 7) +
          polyRatio * 80 +
          (isNylonOrSteel ? 25 : isJazzOrClean ? 15 : 0);
        return { tr, score };
      });
      scored.sort((a, b) => b.score - a.score);
      selectedTracks = [scored[0].tr];
      // Merge companion guitar track sharing same name if clearly voice-split and combined polyphony <= 6
      if (opts.mergeGuitarTracks && gtrTracks.length > 1) {
        const onsetCheck = new Map();
        for (const tr of gtrTracks) {
          for (const n of tr.notes) {
            if (n.channel === 9) continue;
            const bk = Math.round(n.startBeat * 32);
            onsetCheck.set(bk, (onsetCheck.get(bk) ?? 0) + 1);
          }
        }
        const vals = [...onsetCheck.values()];
        const overSix = vals.filter((c) => c > 6).length;
        if (vals.length > 0 && overSix / vals.length <= 0.08) {
          selectedTracks = gtrTracks;
        }
      }
    }
  }

  if (selectedTracks.length === 0) {
    // Default solo guitar heuristic: merge all non-drum tracks when they all sit in guitar range
    // and appear to belong to a single solo guitar / lute work (e.g. MutopiaProject splits voices).
    const allSoloCandidate = candidateTracks.every((tr) => {
      const label = `${tr.trackName} ${tr.instrumentName}`;
      if (isNonGuitarTrackName(label) && !isSoloVoiceSplitName(label)) return false;
      const notes = tr.notes.filter((n) => n.channel !== 9);
      const inRange = notes.filter((n) => {
        const m = n.midi + transposeSemis;
        return m >= GUITAR_MIN_MIDI && m <= GUITAR_MAX_MIDI;
      }).length;
      return inRange / notes.length >= 0.90;
    });

    if (allSoloCandidate && candidateTracks.length <= 8) {
      const onsetBuckets = new Map();
      for (const tr of candidateTracks) {
        for (const n of tr.notes) {
          if (n.channel === 9) continue;
          const bk = Math.round(n.startBeat * 32);
          onsetBuckets.set(bk, (onsetBuckets.get(bk) ?? 0) + 1);
        }
      }
      const counts = [...onsetBuckets.values()];
      const overSix = counts.filter((c) => c > 6).length;
      if (counts.length > 0 && overSix / counts.length <= 0.05) {
        selectedTracks = candidateTracks;
      }
    }

    if (selectedTracks.length === 0) {
      const guitarNamed = candidateTracks.filter((tr) =>
        isGuitarTrackName(`${tr.trackName} ${tr.instrumentName}`),
      );
      if (guitarNamed.length > 0 && guitarNamed.length <= 6) {
        selectedTracks = guitarNamed;
      } else {
        const gtrProgTracks = candidateTracks.filter((tr) =>
          tr.programs.some((p) => GUITAR_GM_PROGRAMS.has(p)),
        );
        if (gtrProgTracks.length > 0) {
          gtrProgTracks.sort((a, b) => b.notes.length - a.notes.length);
          selectedTracks = [gtrProgTracks[0]];
        } else {
          const sorted = [...candidateTracks].sort((a, b) => b.notes.length - a.notes.length);
          selectedTracks = [sorted[0]];
        }
      }
    }
  }

  const allowedProgFilter =
    opts.preferGuitarProgram && Array.isArray(opts.allowedPrograms)
      ? new Set(opts.allowedPrograms)
      : opts.preferGuitarProgram
        ? GUITAR_GM_PROGRAMS
        : null;

  const mergedNotes = [];
  for (const tr of selectedTracks) {
    for (const n of tr.notes) {
      if (n.channel === 9) continue;
      if (allowedProgFilter && n.program !== null && !allowedProgFilter.has(n.program)) continue;
      mergedNotes.push({
        midi: n.midi + transposeSemis,
        startBeat: n.startBeat,
        durationBeats: n.durationBeats,
        velocity: n.velocity,
      });
    }
  }

  const tempoInfo = computeWeightedMedianBpm(tempoEvents, maxTrackTick);
  const initialTempoBpm =
    tempoEvents.length > 0 && tempoEvents[0].bpm >= 24 && tempoEvents[0].bpm <= 260
      ? Math.round(tempoEvents[0].bpm)
      : tempoInfo.bpm;
  const bpm = opts.initialTempoOnly ? initialTempoBpm : tempoInfo.bpm;

  timeSigEvents.sort((a, b) => a.tick - b.tick);
  const firstTs = timeSigEvents[0]
    ? { numerator: timeSigEvents[0].numerator, denominator: timeSigEvents[0].denominator }
    : { numerator: 4, denominator: 4 };
  const timeSignatureChanges = [];
  let curTs = firstTs;
  for (const ev of timeSigEvents) {
    const beat = Number((ev.tick / ticksPerQuarter).toFixed(4));
    if (beat <= 0.01) {
      curTs = { numerator: ev.numerator, denominator: ev.denominator };
      continue;
    }
    if (ev.numerator !== curTs.numerator || ev.denominator !== curTs.denominator) {
      timeSignatureChanges.push({ beat, numerator: ev.numerator, denominator: ev.denominator });
      curTs = { numerator: ev.numerator, denominator: ev.denominator };
    }
  }

  keySigEvents.sort((a, b) => a.tick - b.tick);
  const keySignature = keySigEvents[0]
    ? buildKeySignatureFromFifths(keySigEvents[0].fifths, keySigEvents[0].mode)
    : buildKeySignatureFromFifths(0, 'major');

  return {
    format,
    ticksPerQuarter,
    bpm,
    hasExplicitTempo: tempoInfo.hasExplicitTempo,
    tempoEventCount: tempoInfo.tempoCount,
    timeSignature: firstTs,
    timeSignatureChanges: timeSignatureChanges.length > 0 ? timeSignatureChanges : undefined,
    keySignature,
    notes: mergedNotes,
    dynamics: [],
    selectedTrackIndices: selectedTracks.map((t) => t.trackIndex),
    tracks: parsedTracks.map((t) => ({
      trackIndex: t.trackIndex,
      trackName: t.trackName,
      instrumentName: t.instrumentName,
      programs: t.programs,
      noteCount: t.notes.length,
    })),
  };
}

/* ==========================================================================
   2. MusicXML (.xml / .musicxml) & 3. Compressed (.mxl) Parser
   ========================================================================== */

function decodeXmlEntities(str) {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

function getTagText(xml, tag) {
  const m = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, 'i').exec(xml);
  return m ? decodeXmlEntities(m[1].trim()) : '';
}

export function parseMusicXmlToGuitarNotes(xmlInput, opts = {}) {
  const xml = toText(xmlInput);
  const explicitTransposeSemis = (opts.transposeOctaves ?? 0) * 12 + (opts.transposeSemitones ?? 0);

  const partNames = new Map();
  const partListMatch = /<part-list[^>]*>([\s\S]*?)<\/part-list>/i.exec(xml);
  if (partListMatch) {
    const scorePartRe = /<score-part\b[^>]*\bid=["']([^"']+)["'][^>]*>([\s\S]*?)<\/score-part>/gi;
    let m;
    while ((m = scorePartRe.exec(partListMatch[1])) !== null) {
      partNames.set(m[1], getTagText(m[2], 'part-name') || m[1]);
    }
  }

  const parts = [];
  const partRe = /<part\b[^>]*\bid=["']([^"']+)["'][^>]*>([\s\S]*?)<\/part>/gi;
  let pm;
  while ((pm = partRe.exec(xml)) !== null) {
    const body = pm[2];
    const hasTabClef = /<sign\s*>\s*TAB\s*<\/sign>/i.test(body);
    const hasStandardClef = /<sign\s*>\s*[GFC]\s*<\/sign>/i.test(body);
    parts.push({
      id: pm[1],
      name: partNames.get(pm[1]) ?? pm[1],
      body,
      isTabOnly: hasTabClef && !hasStandardClef,
    });
  }
  if (parts.length === 0) {
    parts.push({ id: 'P1', name: 'Guitar', body: xml, isTabOnly: false });
  }

  let chosenPart = parts[0];
  if (opts.partId) {
    chosenPart = parts.find((p) => p.id === opts.partId) ?? parts[0];
  } else if (typeof opts.partIndex === 'number') {
    chosenPart = parts[opts.partIndex] ?? parts[0];
  } else if (parts.length > 1) {
    const pitched = parts.filter((p) => !p.isTabOnly);
    const pool = pitched.length > 0 ? pitched : parts;
    const isGuitarName = (name) =>
      /\b(guitar|gtr|chitarra|gitarre|guitare|lute|liuto|vihuela|nylon|acoustic|classical|fingerstyle)\b/i.test(
        name,
      ) && !/\b(bass\s*guitar|electric\s*bass)\b/i.test(name);
    chosenPart =
      pool.find((p) => /\b(solo\s*guitar|classical\s*guitar|^guitar$|^chitarra$|^gitarre$)\b/i.test(p.name.trim())) ??
      pool.find((p) => isGuitarName(p.name)) ??
      pool[0];
  }

  let divisions = 1;
  let currentTs = { numerator: 4, denominator: 4 };
  let initialTs = null;
  const timeSignatureChanges = [];
  let keySignature = null;
  let bpm = null;
  let hasExplicitTempo = false;
  let pickupBeats = 0;
  let transposeChromatic = 0;
  let transposeOctaveChange = 0;
  const tabStaves = new Set();

  const dynamics = [];
  const notes = [];
  const openTies = new Map();

  const measureRe = /<measure\b([^>]*)>([\s\S]*?)<\/measure>/gi;
  let mm;
  let measureIdx = 0;
  let measureStartBeat = 0;

  while ((mm = measureRe.exec(chosenPart.body)) !== null) {
    const mAttrs = mm[1];
    const mBody = mm[2];
    const isImplicit = /\bimplicit\s*=\s*["']yes["']/i.test(mAttrs);

    let cursorDivs = 0;
    let maxCursorDivs = 0;
    const lastChordAnchorDivsByVoice = new Map();

    const eventRe =
      /<(attributes|direction|sound|backup|forward|note)\b([^>]*)(?:\/>|>([\s\S]*?)<\/\1>)/gi;
    let ev;

    while ((ev = eventRe.exec(mBody)) !== null) {
      const tag = ev[1].toLowerCase();
      const attrs = ev[2] || '';
      const inner = ev[3] || '';

      if (tag === 'attributes') {
        const divText = getTagText(inner, 'divisions');
        if (divText && Number(divText) > 0) {
          const nextDiv = Number(divText);
          cursorDivs = (cursorDivs / divisions) * nextDiv;
          maxCursorDivs = (maxCursorDivs / divisions) * nextDiv;
          divisions = nextDiv;
        }

        const keyBlock = /<key\b[^>]*>([\s\S]*?)<\/key>/i.exec(inner);
        if (keyBlock && !keySignature) {
          const fifths = Number(getTagText(keyBlock[1], 'fifths') || '0');
          const mode = (getTagText(keyBlock[1], 'mode') || 'major').toLowerCase();
          keySignature = buildKeySignatureFromFifths(fifths, mode);
        }

        const clefRe = /<clef\b([^>]*)>([\s\S]*?)<\/clef>/gi;
        let cm;
        while ((cm = clefRe.exec(inner)) !== null) {
          const numMatch = /\bnumber\s*=\s*["'](\d+)["']/i.exec(cm[1] || '');
          const staffNum = numMatch ? numMatch[1] : '1';
          if (/<sign\s*>\s*TAB\s*<\/sign>/i.test(cm[2])) {
            tabStaves.add(staffNum);
          }
        }

        const trBlock = /<transpose\b[^>]*>([\s\S]*?)<\/transpose>/i.exec(inner);
        if (trBlock && !opts.ignoreTranspose) {
          transposeChromatic = Number(getTagText(trBlock[1], 'chromatic') || '0');
          transposeOctaveChange = Number(getTagText(trBlock[1], 'octave-change') || '0');
        }

        const timeBlock = /<time\b[^>]*>([\s\S]*?)<\/time>/i.exec(inner);
        if (timeBlock) {
          const beatsNum = Number(getTagText(timeBlock[1], 'beats') || '4');
          const beatType = Number(getTagText(timeBlock[1], 'beat-type') || '4');
          if (beatsNum > 0 && beatType > 0) {
            const nextTs = { numerator: beatsNum, denominator: beatType };
            const atBeat = Number((measureStartBeat + cursorDivs / divisions).toFixed(4));
            if (!initialTs || atBeat <= 0.01) {
              initialTs = nextTs;
            } else if (
              nextTs.numerator !== currentTs.numerator ||
              nextTs.denominator !== currentTs.denominator
            ) {
              timeSignatureChanges.push({ beat: atBeat, ...nextTs });
            }
            currentTs = nextTs;
          }
        }
      } else if (tag === 'sound') {
        const tm = /\btempo\s*=\s*["']([0-9.]+)["']/i.exec(attrs);
        if (tm && !bpm) {
          const val = Number(tm[1]);
          if (val >= 20 && val <= 280) {
            bpm = Math.round(val);
            hasExplicitTempo = true;
          }
        }
      } else if (tag === 'direction') {
        const soundMatch = /<sound\b[^>]*\btempo\s*=\s*["']([0-9.]+)["']/i.exec(inner);
        if (soundMatch && !bpm) {
          const val = Number(soundMatch[1]);
          if (val >= 20 && val <= 280) {
            bpm = Math.round(val);
            hasExplicitTempo = true;
          }
        }
        if (!bpm) {
          const perMin = Number(getTagText(inner, 'per-minute') || '0');
          const beatUnit = getTagText(inner, 'beat-unit').toLowerCase();
          if (perMin > 0) {
            const mult =
              beatUnit === 'half'
                ? 2
                : beatUnit === 'eighth'
                  ? 0.5
                  : beatUnit === '16th'
                    ? 0.25
                    : 1;
            const hasDot = /<beat-unit-dot\s*\/>/i.test(inner) ? 1.5 : 1;
            bpm = Math.round(perMin * mult * hasDot);
            hasExplicitTempo = true;
          }
        }
        const dynBlock = /<dynamics\b[^>]*>([\s\S]*?)<\/dynamics>/i.exec(inner);
        if (dynBlock) {
          const dynTag = /<([a-z]+)\b/i.exec(dynBlock[1]);
          const norm = dynTag ? normalizeDynamicToken(dynTag[1]) : null;
          if (norm) {
            dynamics.push({
              beat: Number((measureStartBeat + cursorDivs / divisions).toFixed(4)),
              marking: norm,
            });
          }
        }
      } else if (tag === 'backup') {
        const dur = Number(getTagText(inner, 'duration') || '0');
        cursorDivs = Math.max(0, cursorDivs - dur);
      } else if (tag === 'forward') {
        const dur = Number(getTagText(inner, 'duration') || '0');
        cursorDivs += dur;
        if (cursorDivs > maxCursorDivs) maxCursorDivs = cursorDivs;
      } else if (tag === 'note') {
        if (/<grace\b/i.test(inner)) continue;
        const staffNum = getTagText(inner, 'staff') || '1';
        const isChord = /<chord\b/i.test(inner);
        const isRest = /<rest\b/i.test(inner);
        const durDivs = Number(getTagText(inner, 'duration') || '0');
        const voice = getTagText(inner, 'voice') || '1';

        const onsetDivs = isChord
          ? lastChordAnchorDivsByVoice.get(`${staffNum}:${voice}`) ?? cursorDivs
          : cursorDivs;

        if (!isChord) {
          lastChordAnchorDivsByVoice.set(`${staffNum}:${voice}`, cursorDivs);
          cursorDivs += durDivs;
          if (cursorDivs > maxCursorDivs) maxCursorDivs = cursorDivs;
        }

        // Skip duplicate TAB staff when a standard pitched staff exists in the same part
        if (!chosenPart.isTabOnly && tabStaves.has(staffNum)) continue;
        if (isRest || durDivs <= 0) continue;

        const pitchBlock = /<pitch\b[^>]*>([\s\S]*?)<\/pitch>/i.exec(inner);
        if (!pitchBlock) continue;
        const step = getTagText(pitchBlock[1], 'step').toUpperCase();
        const alter = Number(getTagText(pitchBlock[1], 'alter') || '0');
        const octave = Number(getTagText(pitchBlock[1], 'octave') || '4');
        if (!(step in STEP_TO_PC)) continue;

        const autoTranspose = opts.ignoreTranspose
          ? 0
          : transposeChromatic + transposeOctaveChange * 12;
        const midi =
          Math.round((octave + 1) * 12 + STEP_TO_PC[step] + alter) +
          autoTranspose +
          explicitTransposeSemis;
        const startBeat = measureStartBeat + onsetDivs / divisions;
        const durationBeats = durDivs / divisions;

        const accText = getTagText(inner, 'accidental').toLowerCase();
        const accidental =
          accText === 'sharp'
            ? 'sharp'
            : accText === 'flat'
              ? 'flat'
              : accText === 'natural'
                ? 'natural'
                : undefined;

        const tieStart = /<(?:tie|tied)\b[^>]*\btype\s*=\s*["']start["']/i.test(inner);
        const tieStop = /<(?:tie|tied)\b[^>]*\btype\s*=\s*["']stop["']/i.test(inner);
        const tieKey = `${voice}:${midi}`;

        if (tieStop && openTies.has(tieKey)) {
          const prevNote = openTies.get(tieKey);
          prevNote.durationBeats = startBeat + durationBeats - prevNote.startBeat;
          if (!tieStart) openTies.delete(tieKey);
        } else {
          const activeDyn = dynamics.length > 0 ? dynamics[dynamics.length - 1].marking : 'mf';
          const velMap = { pp: 0.34, p: 0.48, mp: 0.62, mf: 0.75, f: 0.86, ff: 0.94 };
          const noteObj = {
            midi,
            startBeat,
            durationBeats,
            velocity: velMap[activeDyn] ?? 0.76,
            ...(accidental ? { accidental } : {}),
          };
          notes.push(noteObj);
          if (tieStart) openTies.set(tieKey, noteObj);
        }
      }
    }

    const actualBeats = maxCursorDivs / divisions;
    const expectedBeats = currentTs.numerator * (4 / currentTs.denominator);
    if (
      measureIdx === 0 &&
      actualBeats > 0.05 &&
      (isImplicit || actualBeats < expectedBeats - 0.05)
    ) {
      pickupBeats = Number(actualBeats.toFixed(4));
    }

    measureStartBeat += actualBeats > 0.001 ? actualBeats : expectedBeats;
    measureIdx++;
  }

  return {
    title: getTagText(xml, 'work-title') || getTagText(xml, 'movement-title') || '',
    composer: (
      /<creator\b[^>]*type=["']composer["'][^>]*>([\s\S]*?)<\/creator>/i.exec(xml)?.[1] ?? ''
    ).trim(),
    partId: chosenPart.id,
    partName: chosenPart.name,
    bpm: bpm ?? 100,
    hasExplicitTempo,
    timeSignature: initialTs ?? currentTs,
    timeSignatureChanges: timeSignatureChanges.length > 0 ? timeSignatureChanges : undefined,
    keySignature: keySignature ?? buildKeySignatureFromFifths(0, 'major'),
    pickupBeats: pickupBeats > 0 ? pickupBeats : undefined,
    notes,
    dynamics,
  };
}

function extractZipEntriesFromBuffer(zipBuf) {
  let eocdOffset = -1;
  const minPos = Math.max(0, zipBuf.length - 65557);
  for (let i = zipBuf.length - 22; i >= minPos; i--) {
    if (zipBuf.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) throw new Error('Not a valid ZIP/MXL archive (missing EOCD)');
  const cdSize = zipBuf.readUInt32LE(eocdOffset + 12);
  const cdOffset = zipBuf.readUInt32LE(eocdOffset + 16);
  const entries = new Map();

  let pos = cdOffset;
  const cdEnd = Math.min(zipBuf.length, cdOffset + cdSize);
  while (pos + 46 <= cdEnd && zipBuf.readUInt32LE(pos) === 0x02014b50) {
    const method = zipBuf.readUInt16LE(pos + 10);
    const compSize = zipBuf.readUInt32LE(pos + 20);
    const nameLen = zipBuf.readUInt16LE(pos + 28);
    const extraLen = zipBuf.readUInt16LE(pos + 30);
    const commentLen = zipBuf.readUInt16LE(pos + 32);
    const localHeaderOffset = zipBuf.readUInt32LE(pos + 42);
    const fileName = zipBuf.toString('utf8', pos + 46, pos + 46 + nameLen);
    pos += 46 + nameLen + extraLen + commentLen;

    if (localHeaderOffset + 30 > zipBuf.length) continue;
    if (zipBuf.readUInt32LE(localHeaderOffset) !== 0x04034b50) continue;
    const localNameLen = zipBuf.readUInt16LE(localHeaderOffset + 26);
    const localExtraLen = zipBuf.readUInt16LE(localHeaderOffset + 28);
    const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
    const compSlice = zipBuf.subarray(dataStart, dataStart + compSize);

    if (method === 0) entries.set(fileName, compSlice);
    else if (method === 8) entries.set(fileName, zlib.inflateRawSync(compSlice));
  }
  return entries;
}

export function parseMxlToGuitarNotes(mxlBufOrPath, opts = {}) {
  let xmlText = '';
  try {
    const zipBuf = toBuffer(mxlBufOrPath);
    const entries = extractZipEntriesFromBuffer(zipBuf);
    let rootPath = '';
    const containerBuf = entries.get('META-INF/container.xml');
    if (containerBuf) {
      const rf = /full-path\s*=\s*["']([^"']+)["']/i.exec(containerBuf.toString('utf8'));
      if (rf) rootPath = rf[1];
    }
    if (rootPath && entries.has(rootPath)) {
      xmlText = entries.get(rootPath).toString('utf8');
    } else {
      for (const [name, data] of entries.entries()) {
        if (!name.startsWith('META-INF/') && /\.(musicxml|xml)$/i.test(name)) {
          xmlText = data.toString('utf8');
          break;
        }
      }
    }
  } catch (zipErr) {
    if (typeof mxlBufOrPath === 'string' && fs.existsSync(mxlBufOrPath)) {
      const containerXml = execFileSync('unzip', ['-p', mxlBufOrPath, 'META-INF/container.xml'], {
        encoding: 'utf8',
        maxBuffer: 32 * 1024 * 1024,
      });
      const rf = /full-path\s*=\s*["']([^"']+)["']/i.exec(containerXml);
      if (!rf) throw zipErr;
      xmlText = execFileSync('unzip', ['-p', mxlBufOrPath, rf[1]], {
        encoding: 'utf8',
        maxBuffer: 32 * 1024 * 1024,
      });
    } else {
      throw zipErr;
    }
  }

  if (!xmlText) throw new Error('Could not locate MusicXML rootfile inside .mxl container');
  return parseMusicXmlToGuitarNotes(xmlText, opts);
}

/* ==========================================================================
   4. Humdrum **kern (.krn) Parser
   ========================================================================== */

function parseKernDurationBeats(token) {
  const m = /^(\d+)(\.*)/.exec(token.replace(/^[\[\(\{]+/, ''));
  if (!m) return null;
  const recip = Number(m[1]);
  const dots = m[2].length;
  let base = recip === 0 ? 8.0 : 4.0 / recip;
  let mult = 1;
  let add = 0.5;
  for (let i = 0; i < dots; i++) {
    mult += add;
    add *= 0.5;
  }
  return base * mult;
}

function parseKernPitchMidi(token) {
  const pitchMatch = /([A-Ga-g]+)(#|-+|n)*/.exec(token);
  if (!pitchMatch) return null;
  const letters = pitchMatch[1];
  const ch = letters[0];
  const upper = ch.toUpperCase();
  if (!(upper in STEP_TO_PC)) return null;
  const len = letters.length;
  const octave = ch === upper ? 4 - len : 3 + len;
  const after = token.slice(pitchMatch.index + letters.length);
  const accMatch = /^([#\-n]+)/.exec(after);
  let alter = 0;
  let accidental;
  if (accMatch) {
    for (const c of accMatch[1]) {
      if (c === '#') alter++;
      else if (c === '-') alter--;
    }
    if (accMatch[1].includes('n')) accidental = 'natural';
    else if (alter > 0) accidental = 'sharp';
    else if (alter < 0) accidental = 'flat';
  }
  return { midi: (octave + 1) * 12 + STEP_TO_PC[upper] + alter, accidental };
}

export function parseKernToGuitarNotes(krnInput, opts = {}) {
  const text = toText(krnInput);
  const transposeSemis = (opts.transposeOctaves ?? 0) * 12 + (opts.transposeSemitones ?? 0);
  const lines = text.split(/\r?\n/);

  let spineTypes = [];
  let cursors = [];
  const openTies = new Map();
  let bpm = 100;
  let hasExplicitTempo = false;
  let initialTs = null;
  let currentTs = { numerator: 4, denominator: 4 };
  const timeSignatureChanges = [];
  let keySignature = null;
  let pickupBeats = 0;
  let sawFirstBarline = false;
  let title = '';
  let composer = '';

  const notes = [];
  const dynamics = [];

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    if (line.startsWith('!!!')) {
      const mOTL = /^!!!OTL[^:]*:\s*(.+)$/i.exec(line);
      if (mOTL && !title) title = mOTL[1].trim();
      const mCOM = /^!!!COM[^:]*:\s*(.+)$/i.exec(line);
      if (mCOM && !composer) composer = mCOM[1].trim();
      continue;
    }
    if (line.startsWith('!')) continue;

    const cols = line.split('\t');
    if (cols.some((c) => c.startsWith('**'))) {
      spineTypes = cols.map((c) => c.trim());
      cursors = cols.map(() => 0);
      continue;
    }
    if (spineTypes.length === 0) continue;

    if (cols.every((c) => c.startsWith('*'))) {
      for (let i = 0; i < cols.length; i++) {
        const tok = cols[i].trim();
        const mMM = /^\*MM([0-9.]+)/.exec(tok);
        if (mMM) {
          const val = Number(mMM[1]);
          if (val >= 20 && val <= 280) {
            bpm = Math.round(val);
            hasExplicitTempo = true;
          }
        }
        const mMeter = /^\*M(\d+)\/(\d+)/.exec(tok);
        if (mMeter) {
          const nextTs = { numerator: Number(mMeter[1]), denominator: Number(mMeter[2]) };
          const atBeat = Number((cursors[i] ?? 0).toFixed(4));
          if (!initialTs || atBeat <= 0.01) {
            initialTs = nextTs;
          } else if (
            nextTs.numerator !== currentTs.numerator ||
            nextTs.denominator !== currentTs.denominator
          ) {
            timeSignatureChanges.push({ beat: atBeat, ...nextTs });
          }
          currentTs = nextTs;
        }
        const mKey = /^\*k\[([^\]]*)\]/.exec(tok);
        if (mKey && !keySignature) {
          const content = mKey[1];
          const sharps = (content.match(/#/g) || []).length;
          const flats = (content.match(/-/g) || []).length;
          keySignature = buildKeySignatureFromFifths(sharps > 0 ? sharps : -flats, 'major');
        }
        const mTonic = /^\*([A-Ga-g])([#\-]?):/.exec(tok);
        if (mTonic && keySignature) {
          const isMinor = mTonic[1] === mTonic[1].toLowerCase();
          keySignature = buildKeySignatureFromFifths(keySignature.sharps, isMinor ? 'minor' : 'major');
        }
      }

      if (cols.includes('*^') || cols.includes('*v')) {
        const nextTypes = [];
        const nextCursors = [];
        let i = 0;
        while (i < cols.length) {
          const tok = cols[i].trim();
          const st = spineTypes[i] ?? '**kern';
          const cur = cursors[i] ?? 0;
          if (tok === '*^') {
            nextTypes.push(st, st);
            nextCursors.push(cur, cur);
            i++;
          } else if (tok === '*v') {
            let maxCur = cur;
            while (i < cols.length && cols[i].trim() === '*v') {
              maxCur = Math.max(maxCur, cursors[i] ?? 0);
              i++;
            }
            nextTypes.push(st);
            nextCursors.push(maxCur);
          } else {
            nextTypes.push(st);
            nextCursors.push(cur);
            i++;
          }
        }
        spineTypes = nextTypes;
        cursors = nextCursors;
      }
      continue;
    }

    if (cols[0].startsWith('=')) {
      const maxBeat = Math.max(0, ...cursors);
      if (!sawFirstBarline) {
        sawFirstBarline = true;
        const expected = currentTs.numerator * (4 / currentTs.denominator);
        if (maxBeat > 0.05 && maxBeat < expected - 0.05) {
          pickupBeats = Number(maxBeat.toFixed(4));
        }
      }
      cursors = cursors.map(() => maxBeat);
      continue;
    }

    for (let i = 0; i < cols.length; i++) {
      const cell = cols[i].trim();
      if (!cell || cell === '.') continue;
      const st = spineTypes[i] ?? '';

      if (st === '**dynam') {
        const firstTok = cell.split(/\s+/)[0].replace(/[^a-zA-Z]/g, '');
        const norm = normalizeDynamicToken(firstTok);
        if (norm) dynamics.push({ beat: Number((cursors[i] ?? 0).toFixed(4)), marking: norm });
        continue;
      }
      if (st !== '**kern') continue;

      const subTokens = cell.split(/\s+/);
      if (subTokens.every((t) => /[qQ]/.test(t))) continue;

      let stepDur = 0;
      const startBeat = cursors[i] ?? 0;

      for (const sub of subTokens) {
        if (/[qQ]/.test(sub)) continue;
        const dur = parseKernDurationBeats(sub);
        if (dur !== null && stepDur === 0) stepDur = dur;
        if (sub.includes('r')) continue;

        const pitch = parseKernPitchMidi(sub);
        if (!pitch || dur === null) continue;

        const midi = pitch.midi + transposeSemis;
        const tieStart = sub.includes('[');
        const tieCont = sub.includes('_');
        const tieStop = sub.includes(']') || tieCont;
        const tieKey = `${i}:${midi}`;

        if (tieStop && openTies.has(tieKey)) {
          const prevNote = openTies.get(tieKey);
          prevNote.durationBeats = startBeat + dur - prevNote.startBeat;
          if (!tieCont && !tieStart) openTies.delete(tieKey);
        } else {
          const activeDyn = dynamics.length > 0 ? dynamics[dynamics.length - 1].marking : 'mf';
          const velMap = { pp: 0.34, p: 0.48, mp: 0.62, mf: 0.75, f: 0.86, ff: 0.94 };
          const noteObj = {
            midi,
            startBeat,
            durationBeats: dur,
            velocity: velMap[activeDyn] ?? 0.76,
            ...(pitch.accidental ? { accidental: pitch.accidental } : {}),
          };
          notes.push(noteObj);
          if (tieStart || tieCont) openTies.set(tieKey, noteObj);
        }
      }
      cursors[i] = startBeat + stepDur;
    }
  }

  return {
    title,
    composer,
    bpm,
    hasExplicitTempo,
    timeSignature: initialTs ?? currentTs,
    timeSignatureChanges: timeSignatureChanges.length > 0 ? timeSignatureChanges : undefined,
    keySignature: keySignature ?? buildKeySignatureFromFifths(0, 'major'),
    pickupBeats: pickupBeats > 0 ? pickupBeats : undefined,
    notes,
    dynamics,
  };
}

/* ==========================================================================
   5. ABC Notation (.abc) Parser (with multi-voice V: support)
   ========================================================================== */

const ABC_KEY_FIFTHS = {
  C: [0, 'major'], G: [1, 'major'], D: [2, 'major'], A: [3, 'major'], E: [4, 'major'],
  B: [5, 'major'], 'F#': [6, 'major'], 'C#': [7, 'major'],
  F: [-1, 'major'], Bb: [-2, 'major'], Eb: [-3, 'major'], Ab: [-4, 'major'],
  Db: [-5, 'major'], Gb: [-6, 'major'], Cb: [-7, 'major'],
  Am: [0, 'minor'], Em: [1, 'minor'], Bm: [2, 'minor'], 'F#m': [3, 'minor'],
  'C#m': [4, 'minor'], 'G#m': [5, 'minor'], 'D#m': [6, 'minor'],
  Dm: [-1, 'minor'], Gm: [-2, 'minor'], Cm: [-3, 'minor'], Fm: [-4, 'minor'],
  Bbm: [-5, 'minor'], Ebm: [-6, 'minor'],
  Ador: [1, 'minor'], Edor: [2, 'minor'], Bdor: [3, 'minor'], Ddor: [0, 'minor'], Gdor: [-1, 'minor'],
  Dmix: [1, 'major'], Gmix: [0, 'major'], Amix: [2, 'major'], Emix: [3, 'major'],
};

const SHARP_LETTERS = ['F', 'C', 'G', 'D', 'A', 'E', 'B'];
const FLAT_LETTERS = ['B', 'E', 'A', 'D', 'G', 'C', 'F'];

function getKeyDefaultAlterMap(fifths) {
  const map = { C: 0, D: 0, E: 0, F: 0, G: 0, A: 0, B: 0 };
  if (fifths > 0) for (let i = 0; i < Math.min(7, fifths); i++) map[SHARP_LETTERS[i]] = 1;
  else if (fifths < 0) for (let i = 0; i < Math.min(7, -fifths); i++) map[FLAT_LETTERS[i]] = -1;
  return map;
}

function parseAbcKeyHeader(rawKey) {
  const cleaned = rawKey.trim().split(/\s+/)[0] || 'C';
  const m = /^([A-G][#b]?)(m|min|maj|major|minor|dor|mix)?/i.exec(cleaned);
  const octMatch = /\boctave\s*=\s*(-?\d+)/i.exec(rawKey);
  const octaveOffset = octMatch ? Number(octMatch[1]) : 0;
  if (!m) return { keySignature: buildKeySignatureFromFifths(0, 'major'), octaveOffset };
  const root = m[1][0].toUpperCase() + (m[1].slice(1) || '');
  const qual = (m[2] || '').toLowerCase();
  let keyCode = root;
  if (qual === 'm' || qual === 'min' || qual === 'minor') keyCode = `${root}m`;
  else if (qual === 'dor') keyCode = `${root}dor`;
  else if (qual === 'mix') keyCode = `${root}mix`;
  const pair = ABC_KEY_FIFTHS[keyCode] ?? ABC_KEY_FIFTHS[root] ?? [0, 'major'];
  return { keySignature: buildKeySignatureFromFifths(pair[0], pair[1]), octaveOffset };
}

export function parseAbcToGuitarNotes(abcInput, opts = {}) {
  const fullText = toText(abcInput);
  const transposeSemis = (opts.transposeOctaves ?? 0) * 12 + (opts.transposeSemitones ?? 0);

  const tunes = fullText
    .split(/(?=^X:\s*\d+)/m)
    .map((s) => s.trim())
    .filter(Boolean);
  let tuneText = tunes[0] ?? fullText;
  if (typeof opts.tuneIndex === 'number' && tunes[opts.tuneIndex]) {
    tuneText = tunes[opts.tuneIndex];
  } else if (opts.xref !== undefined) {
    const found = tunes.find((t) => new RegExp(`^X:\\s*${opts.xref}\\b`, 'm').test(t));
    if (found) tuneText = found;
  }

  let title = '';
  let composer = '';
  let timeSignature = { numerator: 4, denominator: 4 };
  let unitBeats = null;
  let keySignature = buildKeySignatureFromFifths(0, 'major');
  let keyOctave = 0;
  let bpm = 100;
  let hasExplicitTempo = false;
  let inBody = false;
  const voiceChunks = new Map(); // voiceId -> string[]
  let currentVoice = '1';

  for (const rawLine of tuneText.split(/\r?\n/)) {
    const noComment = rawLine.replace(/%.*$/, '').trim();
    if (!noComment) continue;

    if (!inBody && /^[A-Za-z]:/.test(noComment)) {
      const field = noComment[0].toUpperCase();
      const val = noComment.slice(2).trim();
      if (field === 'T' && !title) title = val;
      else if (field === 'C' && !composer) composer = val;
      else if (field === 'M') {
        if (val === 'C') timeSignature = { numerator: 4, denominator: 4 };
        else if (val === 'C|') timeSignature = { numerator: 2, denominator: 2 };
        else {
          const mm = /^(\d+)\/(\d+)/.exec(val);
          if (mm) timeSignature = { numerator: Number(mm[1]), denominator: Number(mm[2]) };
        }
      } else if (field === 'L') {
        const lm = /^(\d+)\/(\d+)/.exec(val);
        if (lm && Number(lm[2]) > 0) unitBeats = (Number(lm[1]) / Number(lm[2])) * 4;
      } else if (field === 'Q') {
        const qm = /(?:(\d+)\/(\d+)\s*=\s*)?(\d+)/.exec(val);
        if (qm) {
          const num = Number(qm[3]);
          bpm = qm[1] && qm[2] ? Math.round(num * (Number(qm[1]) / Number(qm[2])) * 4) : Math.round(num);
          hasExplicitTempo = true;
        }
      } else if (field === 'K') {
        const parsed = parseAbcKeyHeader(val);
        keySignature = parsed.keySignature;
        keyOctave = parsed.octaveOffset;
        inBody = true;
      }
      continue;
    }

    if (inBody) {
      if (/^V:\s*(\S+)/i.test(noComment)) {
        currentVoice = /^V:\s*(\S+)/i.exec(noComment)[1];
        continue;
      }
      if (/^[A-Za-z]:/.test(noComment) && !noComment.startsWith('|:')) continue;
      if (!voiceChunks.has(currentVoice)) voiceChunks.set(currentVoice, []);
      voiceChunks.get(currentVoice).push(noComment);
    }
  }

  if (unitBeats === null) {
    const meterVal = timeSignature.numerator / timeSignature.denominator;
    unitBeats = meterVal < 0.75 ? 0.25 : 0.5;
  }

  const defaultAlters = getKeyDefaultAlterMap(keySignature.sharps);
  const notes = [];
  const dynamics = [];
  let pickupBeats = 0;

  for (const [, lines] of voiceChunks.entries()) {
    let barAlters = { ...defaultAlters };
    const body = lines.join(' ');
    const openTies = new Map();
    let cursor = 0;
    let sawFirstBarline = false;
    let tupletRemaining = 0;
    let tupletScale = 1;
    let nextBrokenScale = 1;
    let i = 0;
    const n = body.length;

    const parseMultiplier = () => {
      let numStr = '';
      while (i < n && /\d/.test(body[i])) numStr += body[i++];
      const num = numStr ? Number(numStr) : 1;
      let den = 1;
      if (i < n && body[i] === '/') {
        let slashCount = 0;
        while (i < n && body[i] === '/') {
          slashCount++;
          i++;
        }
        let denStr = '';
        while (i < n && /\d/.test(body[i])) denStr += body[i++];
        den = denStr ? Number(denStr) : Math.pow(2, slashCount);
      }
      return num / den;
    };

    const readSingleNoteToken = () => {
      let accStr = '';
      while (i < n && (body[i] === '^' || body[i] === '_' || body[i] === '=')) accStr += body[i++];
      if (i >= n || !/[A-Ga-g]/.test(body[i])) return null;
      const ch = body[i++];
      const upper = ch.toUpperCase();
      let octave = (ch === upper ? 4 : 5) + keyOctave;
      while (i < n && (body[i] === "'" || body[i] === ',')) {
        if (body[i] === "'") octave++;
        else octave--;
        i++;
      }
      const mult = parseMultiplier();
      let alter = barAlters[`${upper}${octave}`] ?? barAlters[upper] ?? 0;
      let accidental;
      if (accStr) {
        if (accStr === '=') {
          alter = 0;
          accidental = 'natural';
        } else if (accStr.startsWith('^')) {
          alter = accStr.length;
          accidental = 'sharp';
        } else if (accStr.startsWith('_')) {
          alter = -accStr.length;
          accidental = 'flat';
        }
        barAlters[`${upper}${octave}`] = alter;
      }
      let tie = false;
      while (i < n && body[i] === ' ') i++;
      if (i < n && body[i] === '-') {
        tie = true;
        i++;
      }
      const midi = (octave + 1) * 12 + STEP_TO_PC[upper] + alter + transposeSemis;
      return { midi, mult, accidental, tie };
    };

    while (i < n) {
      const ch = body[i];
      if (/\s/.test(ch)) { i++; continue; }
      if (ch === '"') { i++; while (i < n && body[i] !== '"') i++; i++; continue; }
      if (ch === '!' || ch === '+') {
        const delim = ch;
        i++;
        let dec = '';
        while (i < n && body[i] !== delim) dec += body[i++];
        i++;
        const norm = normalizeDynamicToken(dec);
        if (norm) dynamics.push({ beat: Number(cursor.toFixed(4)), marking: norm });
        continue;
      }
      if (ch === '{') { while (i < n && body[i] !== '}') i++; i++; continue; }
      if (ch === '[') {
        if (i + 2 < n && /[A-Za-z]/.test(body[i + 1]) && body[i + 2] === ':') {
          while (i < n && body[i] !== ']') i++;
          i++;
          continue;
        }
        if (i + 1 < n && /\d/.test(body[i + 1])) { i += 2; continue; }
        i++;
        const chordPitches = [];
        while (i < n && body[i] !== ']') {
          if (/\s/.test(body[i])) { i++; continue; }
          const nt = readSingleNoteToken();
          if (nt) chordPitches.push(nt);
          else i++;
        }
        if (i < n && body[i] === ']') i++;
        const outerMult = parseMultiplier();
        let chordTie = false;
        if (i < n && body[i] === '-') { chordTie = true; i++; }
        if (chordPitches.length > 0) {
          let dur = unitBeats * chordPitches[0].mult * outerMult * nextBrokenScale;
          nextBrokenScale = 1;
          if (tupletRemaining > 0) { dur *= tupletScale; tupletRemaining--; }
          if (i < n && (body[i] === '>' || body[i] === '<')) {
            const br = body[i++];
            dur *= br === '>' ? 1.5 : 0.5;
            nextBrokenScale = br === '>' ? 0.5 : 1.5;
          }
          const activeDyn = dynamics.length > 0 ? dynamics[dynamics.length - 1].marking : 'mf';
          const velMap = { pp: 0.34, p: 0.48, mp: 0.62, mf: 0.76, f: 0.86, ff: 0.94 };
          for (const cp of chordPitches) {
            if (openTies.has(cp.midi)) {
              const prev = openTies.get(cp.midi);
              prev.durationBeats = cursor + dur - prev.startBeat;
              if (!cp.tie && !chordTie) openTies.delete(cp.midi);
            } else {
              const noteObj = {
                midi: cp.midi,
                startBeat: cursor,
                durationBeats: dur,
                velocity: velMap[activeDyn] ?? 0.76,
                ...(cp.accidental ? { accidental: cp.accidental } : {}),
              };
              notes.push(noteObj);
              if (cp.tie || chordTie) openTies.set(cp.midi, noteObj);
            }
          }
          cursor += dur;
        }
        continue;
      }
      if (ch === '(' && i + 1 < n && /[2-9]/.test(body[i + 1])) {
        const p = Number(body[i + 1]);
        i += 2;
        tupletRemaining = p;
        tupletScale = p === 3 ? 2 / 3 : p === 2 ? 3 / 2 : 2 / p;
        continue;
      }
      if (ch === '|' || (ch === ':' && i + 1 < n && body[i + 1] === '|')) {
        while (i < n && (body[i] === '|' || body[i] === ':' || body[i] === ']' || /\d/.test(body[i]))) i++;
        barAlters = { ...defaultAlters };
        if (!sawFirstBarline && cursor > 0.05) {
          sawFirstBarline = true;
          const expected = timeSignature.numerator * (4 / timeSignature.denominator);
          if (cursor < expected - 0.05 && pickupBeats === 0) pickupBeats = Number(cursor.toFixed(4));
        } else if (cursor > 0.05) {
          sawFirstBarline = true;
        }
        continue;
      }
      if (ch === 'z' || ch === 'x' || ch === 'Z') {
        i++;
        const mult = parseMultiplier();
        let dur =
          ch === 'Z'
            ? timeSignature.numerator * (4 / timeSignature.denominator) * mult
            : unitBeats * mult * nextBrokenScale;
        nextBrokenScale = 1;
        if (tupletRemaining > 0 && ch !== 'Z') { dur *= tupletScale; tupletRemaining--; }
        cursor += dur;
        continue;
      }
      if (ch === '^' || ch === '_' || ch === '=' || /[A-Ga-g]/.test(ch)) {
        const nt = readSingleNoteToken();
        if (!nt) { i++; continue; }
        let dur = unitBeats * nt.mult * nextBrokenScale;
        nextBrokenScale = 1;
        if (tupletRemaining > 0) { dur *= tupletScale; tupletRemaining--; }
        while (i < n && body[i] === ' ') i++;
        if (i < n && (body[i] === '>' || body[i] === '<')) {
          const br = body[i++];
          dur *= br === '>' ? 1.5 : 0.5;
          nextBrokenScale = br === '>' ? 0.5 : 1.5;
        }
        if (openTies.has(nt.midi)) {
          const prev = openTies.get(nt.midi);
          prev.durationBeats = cursor + dur - prev.startBeat;
          if (!nt.tie) openTies.delete(nt.midi);
        } else {
          const activeDyn = dynamics.length > 0 ? dynamics[dynamics.length - 1].marking : 'mf';
          const velMap = { pp: 0.34, p: 0.48, mp: 0.62, mf: 0.76, f: 0.86, ff: 0.94 };
          const noteObj = {
            midi: nt.midi,
            startBeat: cursor,
            durationBeats: dur,
            velocity: velMap[activeDyn] ?? 0.76,
            ...(nt.accidental ? { accidental: nt.accidental } : {}),
          };
          notes.push(noteObj);
          if (nt.tie) openTies.set(nt.midi, noteObj);
        }
        cursor += dur;
        continue;
      }
      i++;
    }
  }

  return {
    title,
    composer,
    bpm: Math.max(30, Math.min(240, bpm)),
    hasExplicitTempo,
    timeSignature,
    keySignature,
    pickupBeats: pickupBeats > 0 ? pickupBeats : undefined,
    notes,
    dynamics,
  };
}

/* ==========================================================================
   6. Normalizer, Grid & Range Auditor, Polyphony & Preview Builder
   ========================================================================== */

const SNAP_DENOMS = [4, 3, 6, 8, 12];

function snapBeatLightly(val, maxSnapEps = 0.028) {
  let best = val;
  let bestDiff = maxSnapEps + 1e-9;
  for (const den of SNAP_DENOMS) {
    const candidate = Math.round(val * den) / den;
    const diff = Math.abs(val - candidate);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = candidate;
    }
  }
  return Number(best.toFixed(4));
}

export function isOnGuitarMusicalGrid(val) {
  const q8 = Math.abs(val * 8 - Math.round(val * 8));
  const q12 = Math.abs(val * 12 - Math.round(val * 12));
  return q8 < 0.012 || q12 < 0.016;
}

export function computeOnsetDensityP80(notes, totalBeats, bpm) {
  if (!notes || notes.length === 0 || !(totalBeats > 0) || !(bpm > 0)) return 0;
  const onsetSet = new Set();
  for (const n of notes) onsetSet.add(Math.round(n.startBeat * 32));
  const onsetBeats = [...onsetSet].map((bk) => bk / 32).sort((a, b) => a - b);
  const winBeats = (4 * bpm) / 60;
  const winRates = [];
  for (let wb = 0; wb < totalBeats - winBeats * 0.5; wb += Math.max(1, winBeats * 0.5)) {
    const cnt = onsetBeats.filter((o) => o >= wb && o < wb + winBeats).length;
    if (cnt >= 2) winRates.push(cnt / 4);
  }
  if (winRates.length === 0) return onsetBeats.length / Math.max(1, (totalBeats / bpm) * 60);
  winRates.sort((a, b) => a - b);
  return Number(winRates[Math.floor((winRates.length - 1) * 0.8)].toFixed(2));
}

export function buildGuitarPreviewNotes(notes, totalBeats, bpm = 100, targetCount = 64) {
  if (!notes || notes.length === 0 || totalBeats <= 0) return [];
  const sorted = [...notes].sort((a, b) => a.startBeat - b.startBeat || a.midi - b.midi);
  const beatsPerSec = Math.max(0.5, bpm / 60);
  const maxExcerptBeats = Math.min(totalBeats, Math.round(48 * beatsPerSec));
  const minExcerptBeats = Math.min(totalBeats, Math.round(30 * beatsPerSec));
  const windowBeats = Math.max(minExcerptBeats, Math.min(totalBeats, maxExcerptBeats));

  let bestStart = 0;
  let bestScore = -1;
  const maxStart = Math.max(0, totalBeats - windowBeats);
  const stepBeats = Math.max(2, Math.floor(windowBeats / 8));

  for (let ws = 0; ws <= maxStart + 1e-6; ws += stepBeats) {
    const we = ws + windowBeats;
    const inWin = sorted.filter((n) => n.startBeat >= ws - 1e-6 && n.startBeat < we - 1e-6);
    if (inWin.length < 16) continue;
    let minM = 127;
    let maxM = 0;
    const onsets = new Map();
    for (const n of inWin) {
      if (n.midi < minM) minM = n.midi;
      if (n.midi > maxM) maxM = n.midi;
      const bk = Math.round(n.startBeat * 16);
      onsets.set(bk, (onsets.get(bk) ?? 0) + 1);
    }
    const vals = [...onsets.values()];
    const chordsInWin = vals.filter((c) => c >= 2).length;
    const richChords = vals.filter((c) => c >= 3).length;
    const score = inWin.length + (maxM - minM) * 2.2 + chordsInWin * 3.5 + richChords * 5 - ws * 0.03;
    if (score > bestScore) {
      bestScore = score;
      bestStart = ws;
    }
  }

  const winEnd = bestStart + windowBeats;
  const excerpt = sorted.filter(
    (n) => n.startBeat >= bestStart - 1e-6 && n.startBeat < winEnd - 1e-6,
  );
  const source = excerpt.length >= 16 ? excerpt : sorted;
  const spanStart = excerpt.length >= 16 ? bestStart : 0;
  const spanBeats = Math.max(1, excerpt.length >= 16 ? windowBeats : totalBeats);

  const count = Math.min(source.length, Math.max(16, Math.min(80, targetCount)));
  const stride = source.length > count ? source.length / count : 1;
  const preview = [];

  for (let i = 0; i < count; i++) {
    const idx = Math.min(source.length - 1, Math.floor(i * stride));
    const n = source[idx];
    const rawS = (n.startBeat - spanStart) / spanBeats;
    const s = Math.max(0, Math.min(0.99, Number(rawS.toFixed(4))));
    const rawD = n.durationBeats / spanBeats;
    const d = Math.max(0.008, Math.min(Number((1 - s).toFixed(4)), Number(rawD.toFixed(4))));
    preview.push({ s, d, m: n.midi, h: 1 });
  }
  return preview;
}

/**
 * Cleanly trims an onset group with >6 simultaneous notes to 6 guitar voices:
 * lowest bass + highest melody + 4 evenly spaced core harmony voices.
 */
export function capGuitarChordVoices(chordGroup, maxVoices = GUITAR_MAX_POLYPHONY) {
  const sorted = [...chordGroup].sort((a, b) => a.midi - b.midi || b.durationBeats - a.durationBeats);
  if (sorted.length <= maxVoices) return sorted;
  const picked = new Set([0, sorted.length - 1]);
  const innerCount = maxVoices - 2;
  for (let k = 1; k <= innerCount; k++) {
    const idx = Math.round((k * (sorted.length - 1)) / (innerCount + 1));
    picked.add(idx);
  }
  let cursor = 1;
  while (picked.size < maxVoices && cursor < sorted.length - 1) {
    picked.add(cursor);
    cursor++;
  }
  return [...picked].sort((a, b) => a - b).map((idx) => sorted[idx]);
}

/**
 * Parse AlphaTab / Guitar Pro exported JSON (e.g., jitashe.org v2 GTP JSON) into solo guitar notes.
 *
 * AlphaTab conventions verified against live scores:
 *   - `masterbars` (lowercase keys), 960 ticks per quarter-note beat
 *   - `staff.stringtuning.tunings` ordered high-to-low (standard: [64, 59, 55, 50, 45, 40])
 *   - `note.string` is 1-based from lowest string (1 = E2 = 40, 6 = E4 = 64)
 *   - `midi = tuning[tuning.length - note.string] + note.fret + capo`
 *   - `alternateendings` is a bitmask (1 = 1st ending, 2 = 2nd, 4 = 3rd, 8 = 4th)
 */
export function parseAlphaTabJsonToGuitarNotes(jsonOrPath, options = {}) {
  let data;
  if (typeof jsonOrPath === 'string') {
    const trimmed = jsonOrPath.trim();
    if (trimmed.startsWith('{')) {
      data = JSON.parse(trimmed);
    } else {
      data = JSON.parse(fs.readFileSync(jsonOrPath, 'utf8'));
    }
  } else if (Buffer.isBuffer(jsonOrPath) || jsonOrPath instanceof Uint8Array) {
    data = JSON.parse(Buffer.from(jsonOrPath).toString('utf8'));
  } else if (jsonOrPath && typeof jsonOrPath === 'object') {
    data = jsonOrPath;
  } else {
    throw new Error('Expected AlphaTab JSON object, string, Buffer, or file path');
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

  // Pick best solo guitar track (or honor explicit options.trackIndex)
  let trackIdx =
    Number.isInteger(options.trackIndex) && options.trackIndex >= 0 && options.trackIndex < tracks.length
      ? options.trackIndex
      : -1;
  if (trackIdx < 0) {
    let bestScore = -Infinity;
    for (let ti = 0; ti < tracks.length; ti++) {
      const t = tracks[ti];
      const st = t?.staves?.[0];
      if (!st || st.ispercussion || st.isPercussion) continue;
      const tuning =
        st.stringtuning?.tunings ?? st.stringTuning?.tunings ?? st.tuning ?? [];
      const bars = Array.isArray(st.bars) ? st.bars : [];
      let noteCount = 0;
      for (const b of bars) {
        for (const v of b?.voices ?? []) {
          for (const bt of v?.beats ?? []) {
            if (bt?.isempty || bt?.isEmpty) continue;
            noteCount += (bt?.notes ?? []).length;
          }
        }
      }
      if (noteCount === 0) continue;
      const prog = Number(t?.playbackinfo?.program ?? t?.playbackInfo?.program ?? -1);
      let score = noteCount;
      if (Array.isArray(tuning) && tuning.length === 6) score += 2000;
      if (prog >= 24 && prog <= 31) score += 500;
      if (score > bestScore) {
        bestScore = score;
        trackIdx = ti;
      }
    }
    if (trackIdx < 0) trackIdx = 0;
  }

  const track = tracks[trackIdx];
  const staff = track?.staves?.[0];
  if (!staff || !Array.isArray(staff.bars)) {
    throw new Error(`AlphaTab track ${trackIdx} has no playable staff bars`);
  }

  const rawTuning =
    staff.stringtuning?.tunings ?? staff.stringTuning?.tunings ?? staff.tuning;
  const tuning =
    Array.isArray(rawTuning) && rawTuning.length > 0
      ? rawTuning.map((v) => Number(v))
      : [64, 59, 55, 50, 45, 40];
  const capo = Number(staff.capo ?? 0) || 0;
  const TICKS_PER_QUARTER = 960;

  // AlphaTab DynamicValue enum: 0=PPP,1=PP,2=P,3=MP,4=MF,5=F,6=FF,7=FFF
  const DYN_VEL = [0.32, 0.38, 0.48, 0.60, 0.72, 0.82, 0.90, 0.95];
  const DYN_MARK = ['pp', 'pp', 'p', 'mp', 'mf', 'f', 'ff', 'ff'];

  // Expand repeats & alternate endings into playback order
  const expandedOrder = [];
  if (options.expandRepeats === false) {
    for (let i = 0; i < mbs.length; i++) expandedOrder.push(i);
  } else {
    let i = 0;
    let repeatStart = 0;
    let pass = 1; // 1-based pass count inside current repeat section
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
        // Finished this repeat block
        visitedCounts.delete(key);
        pass = 1;
        repeatStart = i + 1;
      }
      i++;
    }
  }

  let curNum = 4;
  let curDen = 4;
  let initialTimeSig = null;
  let initialBpm = Number(data.tempo ?? 0) || 0;
  let initialKeyFifths = null;
  const timeSignatureChanges = [];
  const dynamics = [];
  const notes = [];
  const openByOriginId = new Map();
  const openByVoiceString = new Map();

  let beatCursor = 0;
  let lastDynMark = null;

  for (let ei = 0; ei < expandedOrder.length; ei++) {
    const barIdx = expandedOrder[ei];
    const mb = mbs[barIdx] || {};
    const nextMb = mbs[barIdx + 1];

    const nNum = Number(mb.timesignaturenumerator ?? mb.timeSignatureNumerator ?? 0);
    const nDen = Number(mb.timesignaturedenominator ?? mb.timeSignatureDenominator ?? 0);
    if (nNum > 0 && nDen > 0) {
      if (!initialTimeSig) {
        initialTimeSig = { numerator: nNum, denominator: nDen };
      } else if (nNum !== curNum || nDen !== curDen) {
        timeSignatureChanges.push({
          beat: Number(beatCursor.toFixed(4)),
          numerator: nNum,
          denominator: nDen,
        });
      }
      curNum = nNum;
      curDen = nDen;
    } else if (!initialTimeSig) {
      initialTimeSig = { numerator: curNum, denominator: curDen };
    }

    const ks = mb.keysignature ?? mb.keySignature;
    if (initialKeyFifths === null && Number.isFinite(Number(ks))) {
      initialKeyFifths = Number(ks);
    }

    const mbTempos = mb.tempoautomations ?? mb.tempoAutomations ?? [];
    if (initialBpm <= 0 && Array.isArray(mbTempos)) {
      for (const ta of mbTempos) {
        const val = Number(ta?.value ?? 0);
        if (val > 20 && val < 300) {
          initialBpm = Math.round(val);
          break;
        }
      }
    }

    const barBeats = (curNum * 4) / curDen;
    const bar = staff.bars[barIdx];
    let maxVoiceBeats = 0;

    if (bar && Array.isArray(bar.voices)) {
      for (let vi = 0; vi < bar.voices.length; vi++) {
        const voice = bar.voices[vi];
        const beats = Array.isArray(voice?.beats) ? voice.beats : [];
        let vCursor = 0;

        for (const bt of beats) {
          if (!bt || bt.isempty || bt.isEmpty) continue;

          // Fallback tempo detection from beat automations
          if (initialBpm <= 0 && Array.isArray(bt.automations)) {
            for (const a of bt.automations) {
              if (Number(a?.type) === 0 && Number(a?.value) > 20 && Number(a?.value) < 300) {
                initialBpm = Math.round(Number(a.value));
                break;
              }
            }
          }

          let durBeats = 0;
          const rawDisp = Number(bt.displayduration ?? bt.displayDuration ?? bt.playbackduration ?? bt.playbackDuration ?? 0);
          if (rawDisp > 0) {
            durBeats = rawDisp / TICKS_PER_QUARTER;
          } else {
            const denom = Number(bt.duration ?? 4) || 4;
            durBeats = 4 / denom;
            const dots = Number(bt.dots ?? 0) || 0;
            if (dots === 1) durBeats *= 1.5;
            else if (dots >= 2) durBeats *= 1.75;
            const tNum = Number(bt.tupletnumerator ?? bt.tupletNumerator ?? 0);
            const tDen = Number(bt.tupletdenominator ?? bt.tupletDenominator ?? 0);
            if (tNum > 0 && tDen > 0) durBeats *= tDen / tNum;
          }
          if (!(durBeats > 0)) continue;

          const startBeat = beatCursor + vCursor;
          const rawNotes = Array.isArray(bt.notes) ? bt.notes : [];
          const isRest = Boolean(bt.isrest ?? bt.isRest) || rawNotes.length === 0;

          if (!isRest) {
            const dynRaw = bt.dynamics;
            const dynIdx =
              Number.isInteger(dynRaw) && dynRaw >= 0 && dynRaw < DYN_VEL.length ? dynRaw : 4;
            const mark = DYN_MARK[dynIdx];
            if (mark !== lastDynMark && ei >= 0) {
              dynamics.push({ beat: Number(startBeat.toFixed(4)), marking: mark });
              lastDynMark = mark;
            }
            const beatVel = DYN_VEL[dynIdx];

            for (const n of rawNotes) {
              if (!n || n.isdead || n.isDead) continue;
              const str = Number(n.string ?? 0);
              const fret = Number(n.fret ?? -1);
              if (!(str >= 1 && str <= tuning.length) || fret < 0) continue;

              const isTieDst = Boolean(n.istiedestination ?? n.isTieDestination);
              if (isTieDst) {
                const originId = n.tieoriginnoteid ?? n.tieOriginNoteId;
                const vsKey = `${vi}:${str}`;
                const target =
                  (originId !== undefined ? openByOriginId.get(originId) : undefined) ??
                  openByVoiceString.get(vsKey);
                if (target) {
                  const newEnd = startBeat + durBeats;
                  if (newEnd > target.startBeat + target.durationBeats) {
                    target.durationBeats = newEnd - target.startBeat;
                  }
                  if (n.id !== undefined) openByOriginId.set(n.id, target);
                  openByVoiceString.set(vsKey, target);
                  continue;
                }
              }

              const openMidi = tuning[tuning.length - str];
              let midi = openMidi + fret + capo;
              const harmType = Number(n.harmonictype ?? n.harmonicType ?? 0);
              if (harmType === 1) {
                // Natural harmonic pitch offset relative to open string (+ capo)
                if (fret === 12) midi = openMidi + capo + 12;
                else if (fret === 7 || fret === 19) midi = openMidi + capo + 19;
                else if (fret === 5 || fret === 24) midi = openMidi + capo + 24;
                else if (fret === 4 || fret === 9 || fret === 16) midi = openMidi + capo + 28;
              }

              const noteDynRaw = n.dynamics;
              const vel =
                Number.isInteger(noteDynRaw) && noteDynRaw >= 0 && noteDynRaw < DYN_VEL.length
                  ? DYN_VEL[noteDynRaw]
                  : beatVel;
              const noteObj = {
                midi,
                startBeat,
                durationBeats: durBeats,
                velocity: Number(
                  Math.max(0.25, Math.min(0.98, vel + (n.isaccentuated ? 0.08 : 0))).toFixed(3),
                ),
              };
              notes.push(noteObj);
              if (n.id !== undefined) openByOriginId.set(n.id, noteObj);
              openByVoiceString.set(`${vi}:${str}`, noteObj);
            }
          }

          vCursor += durBeats;
        }
        if (vCursor > maxVoiceBeats) maxVoiceBeats = vCursor;
      }
    }

    // Use bar nominal length from masterbar start diff if available, else meter length
    let advance = barBeats;
    if (
      nextMb &&
      Number.isFinite(Number(mb.start ?? 0)) &&
      Number.isFinite(Number(nextMb.start))
    ) {
      const mbSpan = (Number(nextMb.start) - Number(mb.start ?? 0)) / TICKS_PER_QUARTER;
      if (mbSpan > 0.25 && mbSpan <= barBeats * 1.5) advance = mbSpan;
    } else if (barIdx === 0 && maxVoiceBeats > 0.24 && maxVoiceBeats < barBeats - 0.1) {
      advance = maxVoiceBeats;
    }
    beatCursor += advance;
  }

  const bpm = initialBpm > 0 ? initialBpm : 80;
  const timeSignature = initialTimeSig ?? { numerator: 4, denominator: 4 };
  const keySignature =
    initialKeyFifths !== null
      ? buildKeySignatureFromFifths(initialKeyFifths, 'major')
      : buildKeySignatureFromFifths(0, 'major');

  return {
    notes,
    bpm,
    timeSignature,
    timeSignatureChanges,
    keySignature,
    dynamics: dynamics.length > 0 ? dynamics : [{ beat: 0, marking: 'mf' }],
    totalBeats: Number(Math.max(1, beatCursor).toFixed(4)),
    title: typeof data.title === 'string' ? data.title.trim() : '',
    artist: typeof data.artist === 'string' ? data.artist.trim() : '',
    capo,
    trackIndex: trackIdx,
    expandedBars: expandedOrder.length,
  };
}

export function normalizeAndAuditGuitarScore(input, opts = {}) {
  const issues = [];
  const rawNotes = Array.isArray(input?.notes) ? input.notes : [];
  if (rawNotes.length === 0) {
    return {
      ok: false,
      issues: ['Score contains 0 notes'],
      stats: {
        noteCount: 0,
        chordCount: 0,
        twoNoteCount: 0,
        triadPlusCount: 0,
        fourPlusCount: 0,
        fivePlusCount: 0,
        sixNoteCount: 0,
        maxPolyphony: 0,
        offGridRatio: 1,
        outOfRangeRatio: 0,
        minMidi: 0,
        maxMidi: 0,
        overFret19Count: 0,
        durationSec: 0,
        bpm: 0,
        p80OnsetsPerSec: 0,
      },
      payload: null,
    };
  }

  const bpm = Math.max(28, Math.min(240, Math.round(opts.overrideBpm ?? input.bpm ?? 100)));
  const timeSignature = input.timeSignature ?? { numerator: 4, denominator: 4 };
  const beatsPerMeasure = timeSignature.numerator * (4 / timeSignature.denominator);
  const idPrefix = opts.idPrefix ?? input.id ?? 'gtr';
  const maxSnapEps = opts.snapEps ?? 0.028;

  // Optional whole-octave shift ONLY when requested explicitly
  let octaveShift = (opts.transposeOctaves ?? 0) * 12;
  if (opts.autoTransposeOctave && octaveShift === 0) {
    let bestShift = 0;
    let bestScore = -1;
    for (const candidateShift of [0, -12, 12]) {
      const inRange = rawNotes.filter((n) => {
        const m = Math.round(n.midi) + candidateShift;
        return m >= GUITAR_MIN_MIDI && m <= GUITAR_MAX_MIDI;
      }).length;
      const inStd = rawNotes.filter((n) => {
        const m = Math.round(n.midi) + candidateShift;
        return m >= GUITAR_MIN_MIDI && m <= GUITAR_STANDARD_MAX_MIDI;
      }).length;
      const score = inRange * 2 + inStd * 0.25 + (candidateShift === 0 ? 0.5 : 0);
      if (score > bestScore) {
        bestScore = score;
        bestShift = candidateShift;
      }
    }
    octaveShift = bestShift;
  }

  let outOfRangeCount = 0;
  for (const n of rawNotes) {
    const m = Math.round(n.midi) + octaveShift;
    if (m < GUITAR_MIN_MIDI || m > GUITAR_MAX_MIDI) outOfRangeCount++;
  }
  const outOfRangeRatio = outOfRangeCount / rawNotes.length;
  if (outOfRangeRatio > 0.02) {
    issues.push(
      `Out-of-range pitch ratio ${(outOfRangeRatio * 100).toFixed(2)}% > 2% (${outOfRangeCount}/${rawNotes.length} outside E2..E6)`,
    );
  }

  // Trim leading empty bars while preserving genuine pickup measures
  const minStart = Math.min(...rawNotes.map((n) => n.startBeat));
  let leadTrimBeats = 0;
  if (!opts.keepLeadingRest && minStart >= beatsPerMeasure - 0.02) {
    leadTrimBeats = Math.floor((minStart + 0.02) / beatsPerMeasure) * beatsPerMeasure;
  }

  const snapped = [];
  for (const n of rawNotes) {
    if (!Number.isFinite(n.startBeat) || !Number.isFinite(n.durationBeats)) continue;
    if (n.durationBeats <= 0.01) continue;
    let m = Math.round(n.midi) + octaveShift;
    if (m < GUITAR_MIN_MIDI || m > GUITAR_MAX_MIDI) {
      if (opts.dropOutOfRange) continue;
      while (m < GUITAR_MIN_MIDI) m += 12;
      while (m > GUITAR_MAX_MIDI) m -= 12;
    }
    const startBeat = Math.max(0, snapBeatLightly(n.startBeat - leadTrimBeats, maxSnapEps));
    const durationBeats = Math.max(0.0625, snapBeatLightly(Math.min(n.durationBeats, 24), maxSnapEps));
    const vel = Number.isFinite(n.velocity)
      ? n.velocity > 1
        ? Math.min(0.98, Math.max(0.18, n.velocity / 127))
        : Math.min(0.98, Math.max(0.18, n.velocity))
      : 0.75;
    snapped.push({
      midi: m,
      startBeat,
      durationBeats,
      velocity: Number(vel.toFixed(3)),
      accidental: n.accidental,
    });
  }

  snapped.sort((a, b) => a.startBeat - b.startBeat || a.midi - b.midi || b.durationBeats - a.durationBeats);

  // Deduplicate identical MIDI at same onset & cap simultaneous notes at 6 strings
  const onsetGroups = new Map();
  for (const n of snapped) {
    const bk = Math.round(n.startBeat * 64);
    let grp = onsetGroups.get(bk);
    if (!grp) {
      grp = [];
      onsetGroups.set(bk, grp);
    }
    const existingIdx = grp.findIndex((existing) => existing.midi === n.midi);
    if (existingIdx >= 0) {
      if (n.durationBeats > grp[existingIdx].durationBeats) grp[existingIdx].durationBeats = n.durationBeats;
      if (n.velocity > grp[existingIdx].velocity) grp[existingIdx].velocity = n.velocity;
      continue;
    }
    grp.push(n);
  }

  const deduped = [];
  for (const grp of onsetGroups.values()) {
    const chosen = capGuitarChordVoices(grp, GUITAR_MAX_POLYPHONY);
    for (const n of chosen) deduped.push(n);
  }

  deduped.sort((a, b) => a.startBeat - b.startBeat || a.midi - b.midi);

  // Prevent same-pitch overlap across consecutive attacks
  const byMidi = new Map();
  for (const n of deduped) {
    const prev = byMidi.get(n.midi);
    if (prev && prev.startBeat + prev.durationBeats > n.startBeat - 1e-6) {
      prev.durationBeats = Math.max(0.0625, Number((n.startBeat - prev.startBeat).toFixed(4)));
    }
    byMidi.set(n.midi, n);
  }

  let offGridCount = 0;
  let minMidi = 127;
  let maxMidi = 0;
  let overFret19Count = 0;
  let maxEndBeat = 0;
  const polyByOnset = new Map();

  const finalNotes = deduped.map((n, idx) => {
    if (!isOnGuitarMusicalGrid(n.startBeat) || !isOnGuitarMusicalGrid(n.durationBeats)) {
      offGridCount++;
    }
    if (n.midi < minMidi) minMidi = n.midi;
    if (n.midi > maxMidi) maxMidi = n.midi;
    if (n.midi > GUITAR_STANDARD_MAX_MIDI) overFret19Count++;
    if (n.startBeat + n.durationBeats > maxEndBeat) {
      maxEndBeat = n.startBeat + n.durationBeats;
    }
    const bk = Math.round(n.startBeat * 32);
    polyByOnset.set(bk, (polyByOnset.get(bk) ?? 0) + 1);

    const ev = {
      id: `${idPrefix}-${idx}`,
      midi: n.midi,
      startBeat: Number(n.startBeat.toFixed(4)),
      durationBeats: Number(n.durationBeats.toFixed(4)),
      velocity: n.velocity,
      hand: 'right',
      finger: inferFallbackGuitarFinger(n.midi),
    };
    if (n.accidental) ev.accidental = n.accidental;
    return ev;
  });

  if (finalNotes.length < 16) {
    issues.push(`Too few playable notes (${finalNotes.length} < 16)`);
  }

  const offGridRatio = finalNotes.length > 0 ? offGridCount / finalNotes.length : 1;
  if (offGridRatio >= 0.02) {
    issues.push(`Off-grid ratio ${(offGridRatio * 100).toFixed(2)}% >= 2%`);
  }

  const onsetSizes = [...polyByOnset.values()];
  const twoNoteCount = onsetSizes.filter((c) => c === 2).length;
  const triadPlusCount = onsetSizes.filter((c) => c >= 3).length;
  const fourPlusCount = onsetSizes.filter((c) => c >= 4).length;
  const fivePlusCount = onsetSizes.filter((c) => c >= 5).length;
  const sixNoteCount = onsetSizes.filter((c) => c === 6).length;
  const chordCount = twoNoteCount + triadPlusCount;
  const maxPolyphony = onsetSizes.length > 0 ? Math.max(...onsetSizes) : 0;
  const totalBeats = Number(Math.max(1, maxEndBeat).toFixed(4));
  const durationSec = Number(((totalBeats / bpm) * 60).toFixed(2));
  const p80OnsetsPerSec = computeOnsetDensityP80(finalNotes, totalBeats, bpm);

  let dynamics = Array.isArray(input.dynamics)
    ? input.dynamics
        .map((d) => ({
          beat: Math.max(0, Number(((d.beat ?? 0) - leadTrimBeats).toFixed(4))),
          marking: normalizeDynamicToken(d.marking) ?? 'mf',
        }))
        .filter((d) => d.beat < totalBeats)
        .sort((a, b) => a.beat - b.beat)
    : [];

  const cleanDynamics = [];
  for (const d of dynamics) {
    if (cleanDynamics.length === 0) cleanDynamics.push(d);
    else {
      const prev = cleanDynamics[cleanDynamics.length - 1];
      if (Math.abs(prev.beat - d.beat) < 0.25) cleanDynamics[cleanDynamics.length - 1] = d;
      else if (prev.marking !== d.marking) cleanDynamics.push(d);
    }
  }
  if (cleanDynamics.length === 0) {
    const windowSize = Math.max(beatsPerMeasure * 4, 12);
    let lastMarking = null;
    for (let wb = 0; wb < totalBeats - 1; wb += windowSize) {
      const slice = finalNotes.filter((n) => n.startBeat >= wb && n.startBeat < wb + windowSize);
      if (slice.length === 0) continue;
      const avgVel = slice.reduce((s, n) => s + n.velocity, 0) / slice.length;
      const marking = velocityToDynamicMarking(avgVel);
      if (marking !== lastMarking) {
        cleanDynamics.push({ beat: Number(wb.toFixed(4)), marking });
        lastMarking = marking;
      }
    }
    if (cleanDynamics.length === 0) cleanDynamics.push({ beat: 0, marking: 'mf' });
  } else if (cleanDynamics[0].beat > 2) {
    cleanDynamics.unshift({ beat: 0, marking: cleanDynamics[0].marking });
  }

  let timeSignatureChanges;
  if (Array.isArray(input.timeSignatureChanges) && input.timeSignatureChanges.length > 0) {
    const shifted = input.timeSignatureChanges
      .map((c) => ({
        beat: Number(Math.max(0, c.beat - leadTrimBeats).toFixed(4)),
        numerator: c.numerator,
        denominator: c.denominator,
      }))
      .filter((c) => c.beat > 0.01 && c.beat < totalBeats - 0.02);
    if (shifted.length > 0) timeSignatureChanges = shifted;
  }

  const pickupBeats =
    input.pickupBeats && input.pickupBeats > 0 && input.pickupBeats < beatsPerMeasure
      ? Number(input.pickupBeats.toFixed(4))
      : undefined;

  const preview = buildGuitarPreviewNotes(finalNotes, totalBeats, bpm, 64);

  const payload = {
    ...(opts.id ? { id: opts.id } : {}),
    ...(opts.slug ? { slug: opts.slug } : {}),
    notes: finalNotes,
    pedalEvents: [],
    dynamics: cleanDynamics,
    totalBeats,
    ...(pickupBeats !== undefined ? { pickupBeats } : {}),
    ...(timeSignatureChanges ? { timeSignatureChanges } : {}),
    preview,
    ...(opts.sourceRepo ? { sourceRepo: opts.sourceRepo } : {}),
    ...(opts.sourceFile ? { sourceFile: opts.sourceFile } : {}),
    bpm,
    timeSignature,
    keySignature: input.keySignature ?? buildKeySignatureFromFifths(0, 'major'),
  };

  return {
    ok: issues.length === 0,
    issues,
    stats: {
      noteCount: finalNotes.length,
      chordCount,
      twoNoteCount,
      triadPlusCount,
      fourPlusCount,
      fivePlusCount,
      sixNoteCount,
      maxPolyphony,
      offGridRatio: Number(offGridRatio.toFixed(5)),
      outOfRangeRatio: Number(outOfRangeRatio.toFixed(5)),
      minMidi: finalNotes.length > 0 ? minMidi : 0,
      maxMidi: finalNotes.length > 0 ? maxMidi : 0,
      overFret19Count,
      durationSec,
      bpm,
      p80OnsetsPerSec,
      timeSignature,
      keySignature: input.keySignature ?? buildKeySignatureFromFifths(0, 'major'),
      octaveShift,
    },
    payload,
  };
}
