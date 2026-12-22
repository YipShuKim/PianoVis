/**
 * Zero-dependency multi-format solo violin score parser and QA normalizer.
 *
 * Supported input formats:
 *   1. Standard MIDI (.mid / .midi) — SMF Type 0 / 1 / 2, multi-voice polyphonic merge
 *   2. MusicXML (.xml / .musicxml) — <chord/>, <backup>/<forward> voices, <tie>, meter/key/tempo
 *   3. Compressed MusicXML (.mxl) — pure-Node ZIP inflate + unzip fallback
 *   4. Humdrum **kern (.krn) — multi-spine polyphony, space-separated chords, ties, tuplets
 *   5. ABC Notation (.abc) — modal/major/minor keys, [CEG] chords, broken rhythms, tuplets, ties
 *
 * Preserves all genuine 2-, 3-, and 4-note violin chords (double/triple/quadruple stops).
 */
import fs from 'node:fs';
import zlib from 'node:zlib';
import { execFileSync } from 'node:child_process';

export const VIOLIN_MIN_MIDI = 55; // G3
export const VIOLIN_MAX_MIDI = 100; // E7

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

export function inferFallbackFinger(midi) {
  const opens = [76, 69, 62, 55];
  for (const open of opens) {
    if (midi >= open) {
      const semi = midi - open;
      if (semi <= 2) return 1;
      if (semi <= 4) return 2;
      if (semi <= 6) return 3;
      return 4;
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

export function parseMidiToViolinNotes(bufOrPath, opts = {}) {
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
  const tempoEvents = []; // { tick, bpm }
  const timeSigEvents = []; // { tick, numerator, denominator }
  const keySigEvents = []; // { tick, fifths, mode }
  const parsedTracks = [];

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
    const openNotes = new Map(); // `${ch}:${midi}` -> stack of { tick, vel }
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
        if (status < 0xf0) {
          runningStatus = status;
        }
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
        stack.push({ tick, vel: d2 / 127 });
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
          });
        }
      }
    }

    // Close any dangling unclosed notes gracefully
    for (const [key, stack] of openNotes.entries()) {
      const [chStr, midiStr] = key.split(':');
      for (const started of stack) {
        const durTicks = Math.max(ticksPerQuarter / 4, tick - started.tick);
        rawNotes.push({
          midi: Number(midiStr),
          startBeat: started.tick / ticksPerQuarter,
          durationBeats: durTicks / ticksPerQuarter,
          velocity: started.vel,
          channel: Number(chStr),
        });
      }
    }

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

  // Filter non-drum note-bearing tracks
  const candidateTracks = parsedTracks.filter((tr) => {
    const nonDrum = tr.notes.filter((n) => n.channel !== 9);
    return nonDrum.length > 0;
  });

  if (candidateTracks.length === 0) {
    throw new Error('MIDI contains zero playable non-percussion notes');
  }

  const isAccompName = (name) =>
    /\b(violin\s*(ii|2)|2nd\s*violin|viola|cello|violoncello|contrabass|double\s*bass|basso|continuo|cembalo|harpsichord|piano|organ|orch|accomp|guitar|harp|flute|oboe|horn|timpani)\b/i.test(
      name,
    );
  const isViolinSoloName = (name) =>
    /\b(violin|violino|vln|fiddle|solo)\b/i.test(name) && !isAccompName(name);

  let selectedTracks = [];
  if (Array.isArray(opts.trackIndices) && opts.trackIndices.length > 0) {
    const wanted = new Set(opts.trackIndices);
    selectedTracks = candidateTracks.filter((t) => wanted.has(t.trackIndex));
  } else if (typeof opts.trackIndex === 'number') {
    selectedTracks = candidateTracks.filter((t) => t.trackIndex === opts.trackIndex);
  } else if (opts.mergeAllTracks) {
    selectedTracks = candidateTracks;
  } else {
    // Check if ALL candidate tracks belong to a multi-voice solo violin piece (e.g. Bach BWV 1001-1006)
    const allInViolinRange = candidateTracks.every((tr) => {
      const label = `${tr.trackName} ${tr.instrumentName}`;
      if (isAccompName(label)) return false;
      const notes = tr.notes.filter((n) => n.channel !== 9);
      const inRange = notes.filter((n) => {
        const m = n.midi + transposeSemis;
        return m >= VIOLIN_MIN_MIDI && m <= VIOLIN_MAX_MIDI;
      }).length;
      return inRange / notes.length >= 0.96;
    });

    if (allInViolinRange && candidateTracks.length <= 6) {
      // Check merged polyphony cap: solo violin rarely exceeds 4 simultaneous notes
      const onsetBuckets = new Map();
      for (const tr of candidateTracks) {
        for (const n of tr.notes) {
          if (n.channel === 9) continue;
          const bk = Math.round(n.startBeat * 16);
          onsetBuckets.set(bk, (onsetBuckets.get(bk) ?? 0) + 1);
        }
      }
      const counts = [...onsetBuckets.values()];
      const overFour = counts.filter((c) => c > 4).length;
      if (counts.length > 0 && overFour / counts.length <= 0.03) {
        selectedTracks = candidateTracks;
      }
    }

    if (selectedTracks.length === 0) {
      // Score individual tracks to pick the best solo violin / Violin I track
      // (and merge sibling voice tracks sharing the exact same solo violin track name!)
      const scored = candidateTracks.map((tr) => {
        const notes = tr.notes.filter((n) => n.channel !== 9);
        const label = `${tr.trackName} ${tr.instrumentName}`;
        const inRange = notes.filter((n) => {
          const m = n.midi + transposeSemis;
          return m >= VIOLIN_MIN_MIDI && m <= VIOLIN_MAX_MIDI;
        }).length;
        const inRangeRatio = inRange / notes.length;
        const avgMidi = notes.reduce((s, n) => s + n.midi + transposeSemis, 0) / notes.length;
        let score = inRangeRatio * 100 + Math.min(40, Math.log2(notes.length + 1) * 5);
        if (isViolinSoloName(label)) score += 65;
        if (isAccompName(label)) score -= 80;
        if (tr.programs.includes(40)) score += 45; // GM Violin
        else if (tr.programs.some((p) => p >= 41 && p <= 49)) score += 15;
        if (avgMidi < 55 || avgMidi > 96) score -= 40;
        return { tr, score, label: label.trim() };
      });
      scored.sort((a, b) => b.score - a.score);
      const best = scored[0];
      selectedTracks = [best.tr];
      if (best.label && isViolinSoloName(best.label)) {
        for (let i = 1; i < scored.length; i++) {
          if (scored[i].label === best.label && scored[i].score >= best.score - 25) {
            selectedTracks.push(scored[i].tr);
          }
        }
      }
    }
  }

  const mergedNotes = [];
  for (const tr of selectedTracks) {
    for (const n of tr.notes) {
      if (n.channel === 9) continue;
      mergedNotes.push({
        midi: n.midi + transposeSemis,
        startBeat: n.startBeat,
        durationBeats: n.durationBeats,
        velocity: n.velocity,
      });
    }
  }

  // Representative BPM (weighted median/initial from tempo map)
  tempoEvents.sort((a, b) => a.tick - b.tick);
  let bpm = 100;
  if (tempoEvents.length > 0) {
    const bpms = tempoEvents
      .map((e) => e.bpm)
      .filter((b) => Number.isFinite(b) && b >= 24 && b <= 260);
    if (bpms.length > 0) {
      const sortedBpms = [...bpms].sort((a, b) => a - b);
      bpm = Math.round(sortedBpms[Math.floor(sortedBpms.length / 2)]);
    }
  }

  // Time signatures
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
      timeSignatureChanges.push({
        beat,
        numerator: ev.numerator,
        denominator: ev.denominator,
      });
      curTs = { numerator: ev.numerator, denominator: ev.denominator };
    }
  }

  // Key signature
  keySigEvents.sort((a, b) => a.tick - b.tick);
  const keySignature = keySigEvents[0]
    ? buildKeySignatureFromFifths(keySigEvents[0].fifths, keySigEvents[0].mode)
    : buildKeySignatureFromFifths(0, 'major');

  return {
    format,
    ticksPerQuarter,
    bpm,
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

function extractXmlNoteMarkings(inner, pizzActive) {
  let bowDirection;
  if (/<down-bow\b/i.test(inner)) bowDirection = 'down';
  else if (/<up-bow\b/i.test(inner)) bowDirection = 'up';

  let articulation;
  if (/<tremolo\b/i.test(inner)) articulation = 'tremolo';
  else if (/<spiccato\b/i.test(inner)) articulation = 'spiccato';
  else if (/<staccatissimo\b/i.test(inner) || /<staccato\b/i.test(inner)) articulation = 'staccato';
  else if (/<strong-accent\b/i.test(inner)) articulation = 'marcato';
  else if (/<accent\b/i.test(inner)) articulation = 'accent';
  else if (/<tenuto\b/i.test(inner)) articulation = 'tenuto';
  else if (pizzActive) articulation = 'pizzicato';

  const slurs = [];
  const slurRe = /<slur\b([^>]*)\/?\s*>/gi;
  let sm;
  while ((sm = slurRe.exec(inner)) !== null) {
    const attrs = sm[1] || '';
    const typeMatch = /\btype\s*=\s*["'](start|stop|continue)["']/i.exec(attrs);
    if (!typeMatch) continue;
    const numMatch = /\bnumber\s*=\s*["']([^"']+)["']/i.exec(attrs);
    slurs.push({
      type: typeMatch[1].toLowerCase(),
      number: numMatch ? numMatch[1] : '1',
    });
  }

  return { bowDirection, articulation, slurs };
}

function finalizeSlurGroups(notes) {
  const counts = new Map();
  for (const n of notes) {
    if (n.slurGroupId !== undefined) {
      const onsetKey = Math.round(n.startBeat * 64);
      let set = counts.get(n.slurGroupId);
      if (!set) {
        set = new Set();
        counts.set(n.slurGroupId, set);
      }
      set.add(onsetKey);
    }
  }
  const remap = new Map();
  let nextId = 1;
  for (const n of notes) {
    if (n.slurGroupId === undefined) continue;
    const onsetSet = counts.get(n.slurGroupId);
    if (!onsetSet || onsetSet.size < 2) {
      delete n.slurGroupId;
      continue;
    }
    if (!remap.has(n.slurGroupId)) {
      remap.set(n.slurGroupId, nextId++);
    }
    n.slurGroupId = remap.get(n.slurGroupId);
  }
}

export function parseMusicXmlToViolinNotes(xmlInput, opts = {}) {
  const xml = toText(xmlInput);
  const transposeSemis = (opts.transposeOctaves ?? 0) * 12 + (opts.transposeSemitones ?? 0);

  // Extract part metadata from <part-list>
  const partNames = new Map();
  const partListMatch = /<part-list[^>]*>([\s\S]*?)<\/part-list>/i.exec(xml);
  if (partListMatch) {
    const scorePartRe = /<score-part\b[^>]*\bid=["']([^"']+)["'][^>]*>([\s\S]*?)<\/score-part>/gi;
    let m;
    while ((m = scorePartRe.exec(partListMatch[1])) !== null) {
      partNames.set(m[1], getTagText(m[2], 'part-name') || m[1]);
    }
  }

  // Extract all <part id="..."> blocks
  const parts = [];
  const partRe = /<part\b[^>]*\bid=["']([^"']+)["'][^>]*>([\s\S]*?)<\/part>/gi;
  let pm;
  while ((pm = partRe.exec(xml)) !== null) {
    parts.push({
      id: pm[1],
      name: partNames.get(pm[1]) ?? pm[1],
      body: pm[2],
    });
  }
  if (parts.length === 0) {
    parts.push({ id: 'P1', name: 'Violin', body: xml });
  }

  let chosenPart = parts[0];
  if (opts.partId) {
    chosenPart = parts.find((p) => p.id === opts.partId) ?? parts[0];
  } else if (typeof opts.partIndex === 'number') {
    chosenPart = parts[opts.partIndex] ?? parts[0];
  } else if (parts.length > 1) {
    const best = parts.find(
      (p) =>
        /\b(violin\s*(i|1)\b|solo\s*violin|violino\s*principale|^violin$|^violino$)/i.test(
          p.name.trim(),
        ) && !/\b(ii|2|viola|cello|piano)\b/i.test(p.name),
    );
    chosenPart =
      best ??
      parts.find(
        (p) => /\b(violin|violino|vln|fiddle)\b/i.test(p.name) && !/\b(ii|2)\b/i.test(p.name),
      ) ??
      parts[0];
  }

  let divisions = 1;
  let currentTs = { numerator: 4, denominator: 4 };
  let initialTs = null;
  const timeSignatureChanges = [];
  let keySignature = null;
  let bpm = null;
  let pickupBeats = 0;

  const dynamics = [];
  const notes = [];
  const openTies = new Map(); // `${voice}:${midi}` -> noteObj
  let nextRawSlurId = 1;
  const openSlurs = new Map(); // `${voice}:${slurNum}` -> rawSlurId
  const activeSlurStackByVoice = new Map(); // voice -> rawSlurId[]
  const lastChordMarkByVoice = new Map(); // voice -> { bowDirection, slurGroupId, articulation }
  let pizzActive = false;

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
    let lastChordAnchorDivsByVoice = new Map();

    // Tokenize top-level MusicXML events inside <measure> in document order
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
          // Rescale in-measure cursor if divisions changes mid-measure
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
          if (val >= 20 && val <= 280) bpm = Math.round(val);
        }
      } else if (tag === 'direction') {
        const soundMatch = /<sound\b[^>]*\btempo\s*=\s*["']([0-9.]+)["']/i.exec(inner);
        if (soundMatch && !bpm) {
          const val = Number(soundMatch[1]);
          if (val >= 20 && val <= 280) bpm = Math.round(val);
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
        const wordsRe = /<words\b[^>]*>([\s\S]*?)<\/words>/gi;
        let wm;
        while ((wm = wordsRe.exec(inner)) !== null) {
          const txt = decodeXmlEntities(wm[1] || '').toLowerCase();
          if (/\bpizz(?:\.|icato)?\b/.test(txt)) pizzActive = true;
          else if (/\barco\b/.test(txt)) pizzActive = false;
        }
      } else if (tag === 'backup') {
        const dur = Number(getTagText(inner, 'duration') || '0');
        cursorDivs = Math.max(0, cursorDivs - dur);
      } else if (tag === 'forward') {
        const dur = Number(getTagText(inner, 'duration') || '0');
        cursorDivs += dur;
        if (cursorDivs > maxCursorDivs) maxCursorDivs = cursorDivs;
      } else if (tag === 'note') {
        if (/<grace\b/i.test(inner)) {
          continue;
        }
        const isChord = /<chord\b/i.test(inner);
        const isRest = /<rest\b/i.test(inner);
        const durDivs = Number(getTagText(inner, 'duration') || '0');
        const voice = getTagText(inner, 'voice') || '1';

        const onsetDivs = isChord
          ? lastChordAnchorDivsByVoice.get(voice) ?? cursorDivs
          : cursorDivs;

        if (!isChord) {
          lastChordAnchorDivsByVoice.set(voice, cursorDivs);
          cursorDivs += durDivs;
          if (cursorDivs > maxCursorDivs) maxCursorDivs = cursorDivs;
        }

        if (isRest || durDivs <= 0) continue;

        const pitchBlock = /<pitch\b[^>]*>([\s\S]*?)<\/pitch>/i.exec(inner);
        if (!pitchBlock) continue;
        const step = getTagText(pitchBlock[1], 'step').toUpperCase();
        const alter = Number(getTagText(pitchBlock[1], 'alter') || '0');
        const octave = Number(getTagText(pitchBlock[1], 'octave') || '4');
        if (!(step in STEP_TO_PC)) continue;

        const midi = Math.round((octave + 1) * 12 + STEP_TO_PC[step] + alter) + transposeSemis;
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

        const mark = extractXmlNoteMarkings(inner, pizzActive);
        let noteBowDirection = mark.bowDirection;
        let noteArticulation = mark.articulation;
        let noteSlurGroupId;

        if (!isChord) {
          let stack = activeSlurStackByVoice.get(voice);
          if (!stack) {
            stack = [];
            activeSlurStackByVoice.set(voice, stack);
          }

          // Process stops against previously open slurs before overwriting same slur number on start
          const stopsThisNote = [];
          const startsThisNote = [];
          for (const sl of mark.slurs) {
            const key = `${voice}:${sl.number}`;
            if (sl.type === 'stop') {
              const prevId = openSlurs.get(key);
              if (prevId !== undefined) stopsThisNote.push({ key, id: prevId });
            } else if (sl.type === 'start') {
              startsThisNote.push(key);
            }
          }

          if (stopsThisNote.length > 0 && startsThisNote.length === 0) {
            // Note closes an active slur: keep it inside the closing slur, then pop
            noteSlurGroupId = stack.length > 0 ? stack[stack.length - 1] : stopsThisNote[0].id;
            for (const st of stopsThisNote) {
              openSlurs.delete(st.key);
              const idx = stack.indexOf(st.id);
              if (idx >= 0) stack.splice(idx, 1);
            }
          } else {
            for (const st of stopsThisNote) {
              openSlurs.delete(st.key);
              const idx = stack.indexOf(st.id);
              if (idx >= 0) stack.splice(idx, 1);
            }
            for (const key of startsThisNote) {
              const id = nextRawSlurId++;
              openSlurs.set(key, id);
              stack.push(id);
            }
            if (stack.length > 0) {
              noteSlurGroupId = stack[stack.length - 1];
            }
          }

          lastChordMarkByVoice.set(voice, {
            bowDirection: noteBowDirection,
            slurGroupId: noteSlurGroupId,
            articulation: noteArticulation,
          });
        } else {
          const anchorMark = lastChordMarkByVoice.get(voice);
          if (anchorMark) {
            if (!noteBowDirection) noteBowDirection = anchorMark.bowDirection;
            if (noteSlurGroupId === undefined) noteSlurGroupId = anchorMark.slurGroupId;
            if (!noteArticulation) noteArticulation = anchorMark.articulation;
          }
        }

        if (tieStop && openTies.has(tieKey)) {
          const prevNote = openTies.get(tieKey);
          prevNote.durationBeats = startBeat + durationBeats - prevNote.startBeat;
          if (!tieStart) {
            openTies.delete(tieKey);
          }
        } else {
          const activeDyn = dynamics.length > 0 ? dynamics[dynamics.length - 1].marking : 'mf';
          const velMap = { pp: 0.34, p: 0.48, mp: 0.62, mf: 0.75, f: 0.86, ff: 0.94 };
          const noteObj = {
            midi,
            startBeat,
            durationBeats,
            velocity: velMap[activeDyn] ?? 0.76,
            ...(accidental ? { accidental } : {}),
            ...(noteBowDirection ? { bowDirection: noteBowDirection } : {}),
            ...(noteSlurGroupId !== undefined ? { slurGroupId: noteSlurGroupId } : {}),
            ...(noteArticulation ? { articulation: noteArticulation } : {}),
          };
          notes.push(noteObj);
          if (tieStart) {
            openTies.set(tieKey, noteObj);
          }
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

  finalizeSlurGroups(notes);

  return {
    title: getTagText(xml, 'work-title') || getTagText(xml, 'movement-title') || '',
    composer: (/<creator\b[^>]*type=["']composer["'][^>]*>([\s\S]*?)<\/creator>/i.exec(xml)?.[1] ?? '').trim(),
    partId: chosenPart.id,
    partName: chosenPart.name,
    bpm: bpm ?? 100,
    timeSignature: initialTs ?? currentTs,
    timeSignatureChanges: timeSignatureChanges.length > 0 ? timeSignatureChanges : undefined,
    keySignature: keySignature ?? buildKeySignatureFromFifths(0, 'major'),
    pickupBeats: pickupBeats > 0 ? pickupBeats : undefined,
    notes,
    dynamics,
  };
}

function extractZipEntriesFromBuffer(zipBuf) {
  // Walk Central Directory from End of Central Directory (EOCD) signature 0x06054b50
  let eocdOffset = -1;
  const minPos = Math.max(0, zipBuf.length - 65557);
  for (let i = zipBuf.length - 22; i >= minPos; i--) {
    if (zipBuf.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) {
    throw new Error('Not a valid ZIP/MXL archive (missing EOCD)');
  }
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

    if (method === 0) {
      entries.set(fileName, compSlice);
    } else if (method === 8) {
      entries.set(fileName, zlib.inflateRawSync(compSlice));
    }
  }
  return entries;
}

export function parseMxlToViolinNotes(mxlBufOrPath, opts = {}) {
  let xmlText = '';
  try {
    const zipBuf = toBuffer(mxlBufOrPath);
    const entries = extractZipEntriesFromBuffer(zipBuf);
    let rootPath = '';
    const containerBuf = entries.get('META-INF/container.xml');
    if (containerBuf) {
      const containerXml = containerBuf.toString('utf8');
      const rf = /full-path\s*=\s*["']([^"']+)["']/i.exec(containerXml);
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

  if (!xmlText) {
    throw new Error('Could not locate MusicXML rootfile inside .mxl container');
  }
  return parseMusicXmlToViolinNotes(xmlText, opts);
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

  // Count sharps (#) and flats (-) right after the pitch letters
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
  return {
    midi: (octave + 1) * 12 + STEP_TO_PC[upper] + alter,
    accidental,
  };
}

export function parseKernToViolinNotes(krnInput, opts = {}) {
  const text = toText(krnInput);
  const transposeSemis = (opts.transposeOctaves ?? 0) * 12 + (opts.transposeSemitones ?? 0);
  const lines = text.split(/\r?\n/);

  let spineTypes = [];
  let cursors = [];
  let openTies = new Map(); // `${col}:${midi}` -> noteObj
  let bpm = 100;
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
  let nextRawSlurId = 1;
  const slurStackBySpine = new Map(); // colIndex -> rawSlurId[]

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

    // Tandem interpretations & spine manipulators
    if (cols.every((c) => c.startsWith('*'))) {
      // Check key, meter, tempo interpretations first
      for (let i = 0; i < cols.length; i++) {
        const tok = cols[i].trim();
        const mMM = /^\*MM([0-9.]+)/.exec(tok);
        if (mMM) {
          const val = Number(mMM[1]);
          if (val >= 20 && val <= 280) bpm = Math.round(val);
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
        if (mTonic) {
          const isMinor = mTonic[1] === mTonic[1].toLowerCase();
          if (keySignature) {
            keySignature = buildKeySignatureFromFifths(
              keySignature.sharps,
              isMinor ? 'minor' : 'major',
            );
          }
        }
      }

      // Handle spine split (*^) and join (*v)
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

    // Barlines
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

    // Data record
    for (let i = 0; i < cols.length; i++) {
      const cell = cols[i].trim();
      if (!cell || cell === '.') continue;
      const st = spineTypes[i] ?? '';

      if (st === '**dynam') {
        const firstTok = cell.split(/\s+/)[0].replace(/[^a-zA-Z]/g, '');
        const norm = normalizeDynamicToken(firstTok);
        if (norm) {
          dynamics.push({
            beat: Number((cursors[i] ?? 0).toFixed(4)),
            marking: norm,
          });
        }
        continue;
      }

      if (st !== '**kern') continue;

      const subTokens = cell.split(/\s+/);
      // Grace notes do not advance spine cursor
      if (subTokens.every((t) => /[qQ]/.test(t))) {
        continue;
      }

      let stepDur = 0;
      const startBeat = cursors[i] ?? 0;

      for (const sub of subTokens) {
        if (/[qQ]/.test(sub)) continue;
        const dur = parseKernDurationBeats(sub);
        if (dur !== null && stepDur === 0) {
          stepDur = dur;
        }
        if (sub.includes('r')) continue;

        const pitch = parseKernPitchMidi(sub);
        if (!pitch || dur === null) continue;

        const midi = pitch.midi + transposeSemis;
        const tieStart = sub.includes('[');
        const tieCont = sub.includes('_');
        const tieStop = sub.includes(']') || tieCont;
        const tieKey = `${i}:${midi}`;

        let stack = slurStackBySpine.get(i);
        if (!stack) {
          stack = [];
          slurStackBySpine.set(i, stack);
        }
        const openParens = (sub.match(/\(/g) || []).length;
        const closeParens = (sub.match(/\)/g) || []).length;
        for (let k = 0; k < openParens; k++) {
          stack.push(nextRawSlurId++);
        }
        const noteSlurGroupId = stack.length > 0 ? stack[stack.length - 1] : undefined;
        for (let k = 0; k < closeParens; k++) {
          if (stack.length > 0) stack.pop();
        }

        let noteArticulation;
        if (sub.includes("'")) noteArticulation = 'staccato';
        else if (sub.includes('~')) noteArticulation = 'tenuto';
        else if (sub.includes('^')) noteArticulation = 'accent';

        if (tieStop && openTies.has(tieKey)) {
          const prevNote = openTies.get(tieKey);
          prevNote.durationBeats = startBeat + dur - prevNote.startBeat;
          if (!tieCont && !tieStart) {
            openTies.delete(tieKey);
          }
        } else {
          const activeDyn = dynamics.length > 0 ? dynamics[dynamics.length - 1].marking : 'mf';
          const velMap = { pp: 0.34, p: 0.48, mp: 0.62, mf: 0.75, f: 0.86, ff: 0.94 };
          const noteObj = {
            midi,
            startBeat,
            durationBeats: dur,
            velocity: velMap[activeDyn] ?? 0.76,
            ...(pitch.accidental ? { accidental: pitch.accidental } : {}),
            ...(noteSlurGroupId !== undefined ? { slurGroupId: noteSlurGroupId } : {}),
            ...(noteArticulation ? { articulation: noteArticulation } : {}),
          };
          notes.push(noteObj);
          if (tieStart || tieCont) {
            openTies.set(tieKey, noteObj);
          }
        }
      }

      cursors[i] = startBeat + stepDur;
    }
  }

  finalizeSlurGroups(notes);

  return {
    title,
    composer,
    bpm,
    timeSignature: initialTs ?? currentTs,
    timeSignatureChanges: timeSignatureChanges.length > 0 ? timeSignatureChanges : undefined,
    keySignature: keySignature ?? buildKeySignatureFromFifths(0, 'major'),
    pickupBeats: pickupBeats > 0 ? pickupBeats : undefined,
    notes,
    dynamics,
  };
}

/* ==========================================================================
   5. ABC Notation (.abc) Parser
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
  // Common fiddle modal keys
  Ador: [1, 'minor'], Edor: [2, 'minor'], Bdor: [3, 'minor'], Ddor: [0, 'minor'], Gdor: [-1, 'minor'],
  Dmix: [1, 'major'], Gmix: [0, 'major'], Amix: [2, 'major'], Emix: [3, 'major'],
};

const SHARP_LETTERS = ['F', 'C', 'G', 'D', 'A', 'E', 'B'];
const FLAT_LETTERS = ['B', 'E', 'A', 'D', 'G', 'C', 'F'];

function getKeyDefaultAlterMap(fifths) {
  const map = { C: 0, D: 0, E: 0, F: 0, G: 0, A: 0, B: 0 };
  if (fifths > 0) {
    for (let i = 0; i < Math.min(7, fifths); i++) map[SHARP_LETTERS[i]] = 1;
  } else if (fifths < 0) {
    for (let i = 0; i < Math.min(7, -fifths); i++) map[FLAT_LETTERS[i]] = -1;
  }
  return map;
}

function parseAbcKeyHeader(rawKey) {
  const cleaned = rawKey.trim().split(/\s+/)[0] || 'C';
  const m = /^([A-G][#b]?)(m|min|maj|major|minor|dor|mix)?/i.exec(cleaned);
  if (!m) return buildKeySignatureFromFifths(0, 'major');
  const root = m[1][0].toUpperCase() + (m[1].slice(1) || '');
  const qual = (m[2] || '').toLowerCase();
  let keyCode = root;
  if (qual === 'm' || qual === 'min' || qual === 'minor') keyCode = `${root}m`;
  else if (qual === 'dor') keyCode = `${root}dor`;
  else if (qual === 'mix') keyCode = `${root}mix`;
  const pair = ABC_KEY_FIFTHS[keyCode] ?? ABC_KEY_FIFTHS[root] ?? [0, 'major'];
  return buildKeySignatureFromFifths(pair[0], pair[1]);
}

export function parseAbcToViolinNotes(abcInput, opts = {}) {
  const fullText = toText(abcInput);
  const transposeSemis = (opts.transposeOctaves ?? 0) * 12 + (opts.transposeSemitones ?? 0);

  // Split multi-tune ABC book on X: headers if needed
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
  let unitBeats = null; // quarter-note beats per unit length L:
  let keySignature = buildKeySignatureFromFifths(0, 'major');
  let bpm = 108;
  let inBody = false;
  const bodyLines = [];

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
        if (lm && Number(lm[2]) > 0) {
          unitBeats = (Number(lm[1]) / Number(lm[2])) * 4;
        }
      } else if (field === 'Q') {
        const qm = /(?:(\d+)\/(\d+)\s*=\s*)?(\d+)/.exec(val);
        if (qm) {
          const num = Number(qm[3]);
          if (qm[1] && qm[2]) {
            const qUnit = (Number(qm[1]) / Number(qm[2])) * 4;
            bpm = Math.round(num * qUnit);
          } else {
            bpm = Math.round(num);
          }
        }
      } else if (field === 'K') {
        keySignature = parseAbcKeyHeader(val);
        inBody = true;
      }
      continue;
    }

    if (inBody) {
      if (/^[A-Za-z]:/.test(noComment) && !noComment.startsWith('|:')) {
        // Ignore inline metadata lines like w: lyrics or W: words
        continue;
      }
      bodyLines.push(noComment);
    }
  }

  if (unitBeats === null) {
    const meterVal = timeSignature.numerator / timeSignature.denominator;
    unitBeats = meterVal < 0.75 ? 0.25 : 0.5;
  }

  const defaultAlters = getKeyDefaultAlterMap(keySignature.sharps);
  let barAlters = { ...defaultAlters };
  const body = bodyLines.join(' ');

  const notes = [];
  const dynamics = [];
  const openTies = new Map(); // midi -> noteObj
  let cursor = 0;
  let sawFirstBarline = false;
  let pickupBeats = 0;
  let tupletRemaining = 0;
  let tupletScale = 1;
  let nextBrokenScale = 1;
  let nextRawSlurId = 1;
  const slurStack = [];
  let pendingArticulation;
  let pendingBowDirection;
  let pizzActive = false;

  let i = 0;
  const n = body.length;

  const parseMultiplier = () => {
    let numStr = '';
    while (i < n && /\d/.test(body[i])) numStr += body[i++];
    let num = numStr ? Number(numStr) : 1;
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
    while (i < n && (body[i] === '^' || body[i] === '_' || body[i] === '=')) {
      accStr += body[i++];
    }
    if (i >= n || !/[A-Ga-g]/.test(body[i])) return null;
    const ch = body[i++];
    const upper = ch.toUpperCase();
    let octave = ch === upper ? 4 : 5;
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

    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    // Skip quoted chord symbols "Am7"
    if (ch === '"') {
      i++;
      while (i < n && body[i] !== '"') i++;
      i++;
      continue;
    }

    // Decorations !f! or +mp+
    if (ch === '!' || ch === '+') {
      const delim = ch;
      i++;
      let dec = '';
      while (i < n && body[i] !== delim) dec += body[i++];
      i++;
      const decLow = dec.trim().toLowerCase();
      const norm = normalizeDynamicToken(decLow);
      if (norm) {
        dynamics.push({ beat: Number(cursor.toFixed(4)), marking: norm });
      } else if (decLow === 'downbow') {
        pendingBowDirection = 'down';
      } else if (decLow === 'upbow') {
        pendingBowDirection = 'up';
      } else if (decLow === 'staccato' || decLow === 'wedge') {
        pendingArticulation = 'staccato';
      } else if (decLow === 'tenuto') {
        pendingArticulation = 'tenuto';
      } else if (decLow === 'accent' || decLow === '>' || decLow === 'emphasis') {
        pendingArticulation = 'accent';
      } else if (decLow === 'marcato') {
        pendingArticulation = 'marcato';
      } else if (decLow === 'pizz' || decLow === 'pizz.') {
        pizzActive = true;
      } else if (decLow === 'arco') {
        pizzActive = false;
      }
      continue;
    }

    // ABC staccato dot '.' before note
    if (ch === '.') {
      pendingArticulation = 'staccato';
      i++;
      continue;
    }

    // ABC bowing shorthand 'u' (down-bow) / 'v' (up-bow) before note
    if (ch === 'u' || ch === 'v') {
      pendingBowDirection = ch === 'u' ? 'down' : 'up';
      i++;
      continue;
    }

    // Closing slur ')'
    if (ch === ')') {
      if (slurStack.length > 0) slurStack.pop();
      i++;
      continue;
    }

    // Skip grace notes {...}
    if (ch === '{') {
      while (i < n && body[i] !== '}') i++;
      i++;
      continue;
    }

    // Inline field [M:3/4] or ABC chord [CEG]2
    if (ch === '[') {
      if (i + 2 < n && /[A-Za-z]/.test(body[i + 1]) && body[i + 2] === ':') {
        while (i < n && body[i] !== ']') i++;
        i++;
        continue;
      }
      // First/second ending [1 or [2
      if (i + 1 < n && /\d/.test(body[i + 1])) {
        i += 2;
        continue;
      }
      // Chord [CEG]
      i++;
      const chordPitches = [];
      while (i < n && body[i] !== ']') {
        if (/\s/.test(body[i])) {
          i++;
          continue;
        }
        const nt = readSingleNoteToken();
        if (nt) chordPitches.push(nt);
        else i++;
      }
      if (i < n && body[i] === ']') i++;
      const outerMult = parseMultiplier();
      let chordTie = false;
      if (i < n && body[i] === '-') {
        chordTie = true;
        i++;
      }

      if (chordPitches.length > 0) {
        let dur = unitBeats * chordPitches[0].mult * outerMult * nextBrokenScale;
        nextBrokenScale = 1;
        if (tupletRemaining > 0) {
          dur *= tupletScale;
          tupletRemaining--;
        }
        if (i < n && (body[i] === '>' || body[i] === '<')) {
          const br = body[i++];
          if (br === '>') {
            dur *= 1.5;
            nextBrokenScale = 0.5;
          } else {
            dur *= 0.5;
            nextBrokenScale = 1.5;
          }
        }

        const activeDyn = dynamics.length > 0 ? dynamics[dynamics.length - 1].marking : 'mf';
        const velMap = { pp: 0.34, p: 0.48, mp: 0.62, mf: 0.76, f: 0.86, ff: 0.94 };
        const activeSlurId = slurStack.length > 0 ? slurStack[slurStack.length - 1] : undefined;
        const noteArt = pendingArticulation ?? (pizzActive ? 'pizzicato' : undefined);
        const noteBow = pendingBowDirection;
        pendingArticulation = undefined;
        pendingBowDirection = undefined;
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
              ...(noteBow ? { bowDirection: noteBow } : {}),
              ...(activeSlurId !== undefined ? { slurGroupId: activeSlurId } : {}),
              ...(noteArt ? { articulation: noteArt } : {}),
            };
            notes.push(noteObj);
            if (cp.tie || chordTie) openTies.set(cp.midi, noteObj);
          }
        }
        cursor += dur;
      }
      continue;
    }

    // Tuplet (3 or Slur start (
    if (ch === '(') {
      if (i + 1 < n && /[2-9]/.test(body[i + 1])) {
        const p = Number(body[i + 1]);
        i += 2;
        tupletRemaining = p;
        tupletScale = p === 3 ? 2 / 3 : p === 2 ? 3 / 2 : 2 / p;
      } else {
        slurStack.push(nextRawSlurId++);
        i++;
      }
      continue;
    }

    // Barlines | |: :| || |]
    if (ch === '|' || (ch === ':' && i + 1 < n && body[i + 1] === '|')) {
      while (i < n && (body[i] === '|' || body[i] === ':' || body[i] === ']' || /\d/.test(body[i]))) {
        i++;
      }
      barAlters = { ...defaultAlters };
      if (!sawFirstBarline && cursor > 0.05) {
        sawFirstBarline = true;
        const expected = timeSignature.numerator * (4 / timeSignature.denominator);
        if (cursor < expected - 0.05) {
          pickupBeats = Number(cursor.toFixed(4));
        }
      } else if (cursor > 0.05) {
        sawFirstBarline = true;
      }
      continue;
    }

    // Rests z / x / Z
    if (ch === 'z' || ch === 'x' || ch === 'Z') {
      i++;
      const mult = parseMultiplier();
      let dur =
        ch === 'Z'
          ? timeSignature.numerator * (4 / timeSignature.denominator) * mult
          : unitBeats * mult * nextBrokenScale;
      nextBrokenScale = 1;
      if (tupletRemaining > 0 && ch !== 'Z') {
        dur *= tupletScale;
        tupletRemaining--;
      }
      cursor += dur;
      continue;
    }

    // Note (with optional leading accidental)
    if (ch === '^' || ch === '_' || ch === '=' || /[A-Ga-g]/.test(ch)) {
      const nt = readSingleNoteToken();
      if (!nt) {
        i++;
        continue;
      }
      let dur = unitBeats * nt.mult * nextBrokenScale;
      nextBrokenScale = 1;
      if (tupletRemaining > 0) {
        dur *= tupletScale;
        tupletRemaining--;
      }
      while (i < n && body[i] === ' ') i++;
      if (i < n && (body[i] === '>' || body[i] === '<')) {
        const br = body[i++];
        if (br === '>') {
          dur *= 1.5;
          nextBrokenScale = 0.5;
        } else {
          dur *= 0.5;
          nextBrokenScale = 1.5;
        }
      }

      const activeSlurId = slurStack.length > 0 ? slurStack[slurStack.length - 1] : undefined;
      const noteArt = pendingArticulation ?? (pizzActive ? 'pizzicato' : undefined);
      const noteBow = pendingBowDirection;
      pendingArticulation = undefined;
      pendingBowDirection = undefined;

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
          ...(noteBow ? { bowDirection: noteBow } : {}),
          ...(activeSlurId !== undefined ? { slurGroupId: activeSlurId } : {}),
          ...(noteArt ? { articulation: noteArt } : {}),
        };
        notes.push(noteObj);
        if (nt.tie) openTies.set(nt.midi, noteObj);
      }
      cursor += dur;
      continue;
    }

    i++;
  }

  finalizeSlurGroups(notes);

  return {
    title,
    composer,
    bpm: Math.max(30, Math.min(240, bpm)),
    timeSignature,
    keySignature,
    pickupBeats: pickupBeats > 0 ? pickupBeats : undefined,
    notes,
    dynamics,
  };
}

/**
 * Extracts score-authored note markings (slurs, bow directions, articulations)
 * from a Schirmer/Ricordi JSON excerpt (e.g. caprice-studio books).
 */
export function parseCapriceExcerptMarkings(excerpt) {
  const bars = Array.isArray(excerpt?.bars) ? excerpt.bars : [];
  const rawSlurs = Array.isArray(excerpt?.slurs) ? excerpt.slurs : [];
  const rawTs = excerpt?.timeSignature;
  let tsNum = 4;
  let tsDen = 4;
  if (rawTs && typeof rawTs === 'object') {
    tsNum = Number(rawTs.beats ?? rawTs.numerator ?? 4);
    tsDen = Number(rawTs.beatValue ?? rawTs.denominator ?? 4);
  } else {
    const parts = String(rawTs || '4/4').split('/').map(Number);
    if (parts[0] > 0) tsNum = parts[0];
    if (parts[1] > 0) tsDen = parts[1];
  }
  const beatsPerMeasure = (tsNum > 0 ? tsNum : 4) * (4 / (tsDen > 0 ? tsDen : 4));

  const noteTokensByBar = [];
  let maxBarDurUnits = 0;

  for (let b = 0; b < bars.length; b++) {
    const tokens = String(bars[b] || '')
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    let barUnits = 0;
    const barEntries = [];
    for (let t = 0; t < tokens.length; t++) {
      const tok = tokens[t];
      const mDur = /:([0-9.]+)/.exec(tok);
      const units = mDur ? Number(mDur[1]) : 1;
      barEntries.push({ tok, units, offsetUnits: barUnits, tokIndex: t });
      barUnits += units;
    }
    if (barUnits > maxBarDurUnits) maxBarDurUnits = barUnits;
    noteTokensByBar.push({ barUnits, entries: barEntries });
  }

  const unitBeats = maxBarDurUnits > 0 ? beatsPerMeasure / maxBarDurUnits : 0.25;
  const slurByBarTok = new Map();
  let nextSlurId = 1;
  for (const s of rawSlurs) {
    if (!Array.isArray(s) || s.length < 4) continue;
    const [sb, st, eb, et] = s.map(Number);
    if (!Number.isFinite(sb) || !Number.isFinite(eb)) continue;
    const sid = nextSlurId++;
    for (let b = Math.max(0, sb); b <= Math.min(bars.length - 1, eb); b++) {
      const barInfo = noteTokensByBar[b];
      if (!barInfo) continue;
      const fromT = b === sb ? Math.max(0, st) : 0;
      const toT = b === eb ? Math.min(barInfo.entries.length - 1, et) : barInfo.entries.length - 1;
      for (let t = fromT; t <= toT; t++) {
        slurByBarTok.set(`${b}:${t}`, sid);
      }
    }
  }

  const notes = [];
  let cursorBeat = 0;
  for (let b = 0; b < noteTokensByBar.length; b++) {
    const barInfo = noteTokensByBar[b];
    for (const ent of barInfo.entries) {
      const startBeat = cursorBeat + ent.offsetUnits * unitBeats;
      const durBeats = ent.units * unitBeats;
      if (/^R:/i.test(ent.tok)) continue;
      const mainPart = ent.tok.split(':')[0].split('@')[0];
      const pitchToks = mainPart.split('+').filter(Boolean);
      const slurId = slurByBarTok.get(`${b}:${ent.tokIndex}`);
      const bowDirection = /down/i.test(ent.tok)
        ? 'down'
        : /up/i.test(ent.tok)
          ? 'up'
          : undefined;
      for (const pt of pitchToks) {
        const pm = /^([a-gA-G])([#b]?)\/(-?\d+)$/.exec(pt.trim());
        if (!pm) continue;
        const step = pm[1].toUpperCase();
        const alter = pm[2] === '#' ? 1 : pm[2] === 'b' ? -1 : 0;
        const octave = Number(pm[3]);
        const midi = (octave + 1) * 12 + STEP_TO_PC[step] + alter;
        const item = { midi, startBeat, durationBeats: durBeats };
        if (slurId !== undefined) item.slurGroupId = slurId;
        if (bowDirection) item.bowDirection = bowDirection;
        notes.push(item);
      }
    }
    cursorBeat += barInfo.barUnits * unitBeats;
  }

  finalizeSlurGroups(notes);
  return { notes };
}

/* ==========================================================================
   6. Normalizer, Grid & Range Auditor, Polyphony & Preview Builder
   ========================================================================== */

const SNAP_DENOMS = [4, 3, 6, 8, 12]; // 16ths, triplets, sextuplets, 32nds

function snapBeatLightly(val, maxSnapEps = 0.022) {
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

export function isOnViolinMusicalGrid(val) {
  const q8 = Math.abs(val * 8 - Math.round(val * 8)); // 1/4, 1/8, 1/16, 1/32
  const q12 = Math.abs(val * 12 - Math.round(val * 12)); // triplets & sextuplets
  return q8 < 0.012 || q12 < 0.016;
}

export function buildViolinPreviewNotes(notes, totalBeats, bpm = 100, targetCount = 60) {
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
    const chordsInWin = [...onsets.values()].filter((c) => c >= 2).length;
    const score = inWin.length + (maxM - minM) * 2.5 + chordsInWin * 4 - ws * 0.04;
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

  const count = Math.min(source.length, Math.max(24, Math.min(72, targetCount)));
  const stride = source.length > count ? source.length / count : 1;
  const preview = [];

  for (let i = 0; i < count; i++) {
    const idx = Math.min(source.length - 1, Math.floor(i * stride));
    const n = source[idx];
    const rawS = (n.startBeat - spanStart) / spanBeats;
    const s = Math.max(0, Math.min(0.99, Number(rawS.toFixed(4))));
    const rawD = n.durationBeats / spanBeats;
    const d = Math.max(0.008, Math.min(Number((1 - s).toFixed(4)), Number(rawD.toFixed(4))));
    preview.push({
      s,
      d,
      m: n.midi,
      h: 1,
    });
  }

  return preview;
}

export function normalizeAndAuditViolinScore(input, opts = {}) {
  const issues = [];
  const rawNotes = Array.isArray(input?.notes) ? input.notes : [];
  if (rawNotes.length === 0) {
    return {
      ok: false,
      issues: ['Score contains 0 notes'],
      stats: {
        noteCount: 0,
        chordCount: 0,
        maxPolyphony: 0,
        offGridRatio: 1,
        outOfRangeRatio: 0,
        minMidi: 0,
        maxMidi: 0,
        durationSec: 0,
      },
      payload: null,
    };
  }

  const bpm = Math.max(24, Math.min(260, Math.round(input.bpm || 100)));
  const timeSignature = input.timeSignature ?? { numerator: 4, denominator: 4 };
  const beatsPerMeasure = timeSignature.numerator * (4 / timeSignature.denominator);
  const idPrefix = opts.idPrefix ?? input.id ?? 'vln';

  // Optional whole-octave auto-shift if enabled and beneficial
  let octaveShift = (opts.transposeOctaves ?? 0) * 12;
  if (opts.autoTransposeOctave && octaveShift === 0) {
    let bestShift = 0;
    let bestInRange = -1;
    for (const candidateShift of [0, 12, -12, 24, -24]) {
      const inRange = rawNotes.filter((n) => {
        const m = Math.round(n.midi) + candidateShift;
        return m >= VIOLIN_MIN_MIDI && m <= VIOLIN_MAX_MIDI;
      }).length;
      if (inRange > bestInRange) {
        bestInRange = inRange;
        bestShift = candidateShift;
      }
    }
    octaveShift = bestShift;
  }

  // Check pitch range [55..100]
  let outOfRangeCount = 0;
  for (const n of rawNotes) {
    const m = Math.round(n.midi) + octaveShift;
    if (m < VIOLIN_MIN_MIDI || m > VIOLIN_MAX_MIDI) {
      outOfRangeCount++;
    }
  }
  const outOfRangeRatio = outOfRangeCount / rawNotes.length;
  if (outOfRangeRatio > 0.02) {
    issues.push(
      `Out-of-range pitch ratio ${(outOfRangeRatio * 100).toFixed(2)}% > 2% (${outOfRangeCount}/${rawNotes.length} outside G3..E7)`,
    );
  }

  // Trim leading empty bars (keep fractional pickup inside the first active bar!)
  const minStart = Math.min(...rawNotes.map((n) => n.startBeat));
  let leadTrimBeats = 0;
  if (!opts.keepLeadingRest && minStart >= beatsPerMeasure - 0.02) {
    leadTrimBeats = Math.floor((minStart + 0.02) / beatsPerMeasure) * beatsPerMeasure;
  }

  // Snap lightly & filter/fold rare <=2% out-of-range outliers by octave into [55..100]
  const snapped = [];
  for (const n of rawNotes) {
    if (!Number.isFinite(n.startBeat) || !Number.isFinite(n.durationBeats)) continue;
    if (n.durationBeats <= 0.01) continue;
    let m = Math.round(n.midi) + octaveShift;
    if (m < VIOLIN_MIN_MIDI || m > VIOLIN_MAX_MIDI) {
      if (opts.dropOutOfRange) continue;
      while (m < VIOLIN_MIN_MIDI) m += 12;
      while (m > VIOLIN_MAX_MIDI) m -= 12;
    }
    const startBeat = Math.max(0, snapBeatLightly(n.startBeat - leadTrimBeats));
    const durationBeats = Math.max(0.0625, snapBeatLightly(n.durationBeats));
    const vel = Number.isFinite(n.velocity)
      ? n.velocity > 1
        ? Math.min(0.98, Math.max(0.18, n.velocity / 127))
        : Math.min(0.98, Math.max(0.18, n.velocity))
      : 0.76;

    snapped.push({
      midi: m,
      startBeat,
      durationBeats,
      velocity: Number(vel.toFixed(3)),
      accidental: n.accidental,
      bowDirection: n.bowDirection,
      slurGroupId: n.slurGroupId,
      articulation: n.articulation,
    });
  }

  snapped.sort((a, b) => a.startBeat - b.startBeat || a.midi - b.midi || b.durationBeats - a.durationBeats);

  // Deduplicate identical (midi, startBeat) & cap simultaneous chord voices to max 4 violin strings
  const deduped = [];
  const onsetGroups = new Map();
  for (const n of snapped) {
    const bk = Math.round(n.startBeat * 64);
    let grp = onsetGroups.get(bk);
    if (!grp) {
      grp = [];
      onsetGroups.set(bk, grp);
    }
    if (grp.some((existing) => existing.midi === n.midi)) {
      continue;
    }
    grp.push(n);
  }

  for (const grp of onsetGroups.values()) {
    grp.sort((a, b) => a.midi - b.midi);
    // Violin has 4 strings: if an ensemble/keyboard chord had >4 simultaneous pitches,
    // keep lowest bass + highest melody + balanced inner voices (up to 4 strings).
    let chosen = grp;
    if (grp.length > 4) {
      chosen = [
        grp[0],
        grp[Math.floor(grp.length / 3)],
        grp[Math.floor((2 * grp.length) / 3)],
        grp[grp.length - 1],
      ];
    }
    for (const n of chosen) deduped.push(n);
  }

  deduped.sort((a, b) => a.startBeat - b.startBeat || a.midi - b.midi);

  // Prevent same-pitch overlap across consecutive attacks on the same MIDI pitch
  const byMidi = new Map();
  for (const n of deduped) {
    const prev = byMidi.get(n.midi);
    if (prev && prev.startBeat + prev.durationBeats > n.startBeat - 1e-6) {
      prev.durationBeats = Math.max(0.0625, Number((n.startBeat - prev.startBeat).toFixed(4)));
    }
    byMidi.set(n.midi, n);
  }

  // Assign final NoteEvent objects and measure grid & polyphony stats
  let offGridCount = 0;
  let minMidi = 127;
  let maxMidi = 0;
  let maxEndBeat = 0;
  const polyByOnset = new Map();

  const finalNotes = deduped.map((n, idx) => {
    if (!isOnViolinMusicalGrid(n.startBeat) || !isOnViolinMusicalGrid(n.durationBeats)) {
      offGridCount++;
    }
    if (n.midi < minMidi) minMidi = n.midi;
    if (n.midi > maxMidi) maxMidi = n.midi;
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
      finger: inferFallbackFinger(n.midi),
    };
    if (n.accidental) ev.accidental = n.accidental;
    if (n.bowDirection === 'down' || n.bowDirection === 'up') ev.bowDirection = n.bowDirection;
    if (n.slurGroupId !== undefined) ev.slurGroupId = n.slurGroupId;
    if (n.articulation) ev.articulation = n.articulation;
    return ev;
  });

  finalizeSlurGroups(finalNotes);

  if (finalNotes.length < 16) {
    issues.push(`Too few playable notes (${finalNotes.length} < 16)`);
  }

  const offGridRatio = finalNotes.length > 0 ? offGridCount / finalNotes.length : 1;
  if (offGridRatio >= 0.02) {
    issues.push(`Off-grid ratio ${(offGridRatio * 100).toFixed(2)}% >= 2%`);
  }

  const onsetSizes = [...polyByOnset.values()];
  const chordCount = onsetSizes.filter((c) => c >= 2).length;
  const maxPolyphony = onsetSizes.length > 0 ? Math.max(...onsetSizes) : 0;
  const totalBeats = Number(Math.max(1, maxEndBeat).toFixed(4));
  const durationSec = Number(((totalBeats / bpm) * 60).toFixed(2));

  // Normalize dynamics
  let dynamics = Array.isArray(input.dynamics)
    ? input.dynamics
        .map((d) => ({
          beat: Math.max(0, Number(((d.beat ?? 0) - leadTrimBeats).toFixed(4))),
          marking: normalizeDynamicToken(d.marking) ?? 'mf',
        }))
        .filter((d) => d.beat < totalBeats)
        .sort((a, b) => a.beat - b.beat)
    : [];

  // Deduplicate consecutive identical dynamic markings
  const cleanDynamics = [];
  for (const d of dynamics) {
    if (cleanDynamics.length === 0) {
      cleanDynamics.push(d);
    } else {
      const prev = cleanDynamics[cleanDynamics.length - 1];
      if (Math.abs(prev.beat - d.beat) < 0.25) {
        cleanDynamics[cleanDynamics.length - 1] = d;
      } else if (prev.marking !== d.marking) {
        cleanDynamics.push(d);
      }
    }
  }

  if (cleanDynamics.length === 0) {
    // Derive musical dynamics from phrase velocities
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
    if (cleanDynamics.length === 0) {
      cleanDynamics.push({ beat: 0, marking: 'mf' });
    }
  } else if (cleanDynamics[0].beat > 2) {
    cleanDynamics.unshift({ beat: 0, marking: cleanDynamics[0].marking });
  }

  // Time signature changes shifted by leadTrimBeats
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

  const previewNotes = buildViolinPreviewNotes(finalNotes, totalBeats, bpm, 60);

  const payload = {
    notes: finalNotes,
    pedalEvents: [],
    dynamics: cleanDynamics,
    totalBeats,
    ...(pickupBeats !== undefined ? { pickupBeats } : {}),
    ...(timeSignatureChanges ? { timeSignatureChanges } : {}),
    ...(input.bowingSource ? { bowingSource: input.bowingSource } : {}),
    preview: previewNotes,
    previewNotes,
  };

  return {
    ok: issues.length === 0,
    issues,
    stats: {
      noteCount: finalNotes.length,
      chordCount,
      maxPolyphony,
      offGridRatio: Number(offGridRatio.toFixed(5)),
      outOfRangeRatio: Number(outOfRangeRatio.toFixed(5)),
      minMidi: finalNotes.length > 0 ? minMidi : 0,
      maxMidi: finalNotes.length > 0 ? maxMidi : 0,
      durationSec,
      bpm,
      timeSignature,
      keySignature: input.keySignature ?? buildKeySignatureFromFifths(0, 'major'),
    },
    payload,
  };
}
