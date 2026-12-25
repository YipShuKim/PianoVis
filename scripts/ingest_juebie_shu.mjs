#!/usr/bin/env node
/**
 * Reproducible cleaner for user-supplied SMF of 《诀别书》(邓垚).
 *
 * Usage:
 *   node scripts/ingest_juebie_shu.mjs --midi <path.mid> [--out public/scores/mod-juebie-shu.json] [--check-hands]
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSync } from 'esbuild';
import { auditScore } from './audit_candidate_score.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SONG_ID = 'mod-juebie-shu';
const SLUG = 'jue-bie-shu';
const TOTAL_BEATS = 428;
const BASE_BPM = 104;

function parseArgs(argv) {
  const out = { midi: '', out: '', checkHands: false };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--midi') out.midi = argv[++i] || '';
    else if (argv[i] === '--out') out.out = argv[++i] || '';
    else if (argv[i] === '--check-hands') out.checkHands = true;
  }
  if (!out.midi) throw new Error('Missing --midi <path.mid>');
  return out;
}

function readVarLen(buf, pos) {
  let value = 0;
  let p = pos;
  while (p < buf.length) {
    const b = buf[p++];
    value = (value << 7) | (b & 0x7f);
    if ((b & 0x80) === 0) break;
  }
  return { value, pos: p };
}

function parseSmf(buf) {
  if (buf.toString('ascii', 0, 4) !== 'MThd') throw new Error('Not a standard MIDI file');
  const headerLen = buf.readUInt32BE(4);
  const format = buf.readUInt16BE(8);
  const trackCount = buf.readUInt16BE(10);
  const division = buf.readUInt16BE(12);
  if (format !== 1 || division & 0x8000) throw new Error('Expected format-1 PPQ MIDI');
  let pos = 8 + headerLen;
  const tracks = [];

  for (let t = 0; t < trackCount; t++) {
    if (buf.toString('ascii', pos, pos + 4) !== 'MTrk') throw new Error(`Bad chunk at ${pos}`);
    const len = buf.readUInt32BE(pos + 4);
    const end = pos + 8 + len;
    let p = pos + 8;
    let tick = 0;
    let running = 0;
    let name = `Track ${t}`;
    const raw = [];

    while (p < end) {
      const dt = readVarLen(buf, p);
      tick += dt.value;
      p = dt.pos;
      let status = buf[p];
      if (status & 0x80) {
        p++;
        running = status;
      } else {
        status = running;
      }
      if (status === 0xff) {
        const type = buf[p++];
        const ln = readVarLen(buf, p);
        p = ln.pos;
        if (type === 0x03) name = buf.toString('utf8', p, p + ln.value);
        p += ln.value;
      } else if (status === 0xf0 || status === 0xf7) {
        const ln = readVarLen(buf, p);
        p = ln.pos + ln.value;
      } else {
        const kind = status & 0xf0;
        const d1 = buf[p++];
        const d2 = kind === 0xc0 || kind === 0xd0 ? undefined : buf[p++];
        raw.push({ tick, type: kind, note: d1, velocity: d2 ?? 0 });
      }
    }

    const openByKey = new Map();
    const notes = [];
    for (const ev of raw) {
      if (ev.type === 0x90 && ev.velocity > 0) {
        const key = ev.note;
        if (!openByKey.has(key)) openByKey.set(key, []);
        openByKey.get(key).push({ tick: ev.tick, note: ev.note, channel: ev.type });
      } else if (ev.type === 0x80 || (ev.type === 0x90 && ev.velocity === 0)) {
        const q = openByKey.get(ev.note);
        if (q && q.length > 0) {
          const start = q.shift();
          notes.push({
            startBeat: start.tick / division,
            endBeat: tick / division,
            midi: ev.note,
          });
        }
      }
    }
    tracks.push({ name, notes: notes.filter((n) => n.endBeat > n.startBeat) });
    pos = end;
  }
  return { division, tracks };
}

const round4 = (v) => Math.round(v * 10000) / 10000;

function quantize16(beat) {
  return Math.round(beat * 16) / 16;
}

function cleanTrackNotes(notes) {
  const byPitchBucket = new Map();
  for (const n of notes) {
    const b = quantize16(n.startBeat);
    if (b < 0 || b >= TOTAL_BEATS || n.midi < 21 || n.midi > 108) continue;
    const key = `${b}:${n.midi}`;
    if (!byPitchBucket.has(key)) {
      const notated = Math.min(4, Math.max(0.25, Math.round(n.endBeat - n.startBeat) / 0.95 * 16) / 16);
      byPitchBucket.set(key, { startBeat: b, durationBeats: notated, midi: n.midi, protected: false });
    }
  }
  return Array.from(byPitchBucket.values());
}

function findChromaticGlissando(xyNotes) {
  const sorted = xyNotes.slice().sort((a, b) => a.startBeat - b.startBeat || a.midi - b.midi);
  let best = [];
  let cur = sorted.length ? [sorted[0]] : [];
  for (let i = 1; i < sorted.length; i++) {
    const db = sorted[i].startBeat - cur[cur.length - 1].startBeat;
    const dm = sorted[i].midi - cur[cur.length - 1].midi;
    if (dm === -1 && db < 0.15) {
      cur.push(sorted[i]);
    } else {
      if (cur.length > best.length) best = cur;
      cur = [sorted[i]];
    }
  }
  if (cur.length > best.length) best = cur;
  if (best.length < 12) return [];
  const start = Math.round(best[0].startBeat * 4) / 4;
  return best.map((n, i) => ({
    startBeat: round4(start + i * 0.0625),
    durationBeats: 0.06,
    midi: n.midi,
    hand: 'right',
    source: 'gliss',
    protected: true,
  }));
}

function spanOf(list) {
  if (!list.length) return 0;
  let min = Infinity;
  let max = -Infinity;
  for (const n of list) {
    if (n.midi < min) min = n.midi;
    if (n.midi > max) max = n.midi;
  }
  return max - min;
}

function trimBucketToErgo(arr, preferredDropOrder) {
  // Enforce span <= 10 and count <= 5 deterministically.
  let list = arr.slice();
  for (let guard = 0; guard < 20; guard++) {
    if (list.length <= 5 && spanOf(list) <= 10) break;
    const sorted = list.slice().sort((a, b) => a.midi - b.midi);
    const needSpanDrop = spanOf(sorted) > 10;
    let dropIdx = -1;
    // Find candidate in bucket order preference among middle notes.
    for (const pred of preferredDropOrder) {
      const idx = pred(sorted, needSpanDrop);
      if (idx >= 0) {
        dropIdx = idx;
        break;
      }
    }
    if (dropIdx < 0) break;
    const target = sorted[dropIdx];
    list = list.filter((n) => n !== target);
  }
  return list;
}

function assignHands(rawCandidates) {
  const buckets = new Map();
  for (const n of rawCandidates) {
    if (!buckets.has(n.startBeat)) buckets.set(n.startBeat, []);
    buckets.get(n.startBeat).push(n);
  }
  const out = [];
  const sortedBeats = Array.from(buckets.keys()).sort((a, b) => a - b);

  for (const beat of sortedBeats) {
    const group = buckets.get(beat);
    const gliss = group.filter((n) => n.source === 'gliss');
    let rh = [];
    let lh = [];
    for (const n of group) {
      if (n.source === 'gliss') continue;
      if (n.source === 'gp' && n.midi >= 62) rh.push({ ...n, hand: 'right', protected: true });
      else lh.push({ ...n, hand: 'left', protected: false });
    }

    // Merge RH duplicates by midi.
    const dedupeByMidi = (list) => {
      const m = new Map();
      for (const n of list) if (!m.has(n.midi)) m.set(n.midi, n);
      return Array.from(m.values());
    };
    rh = dedupeByMidi(rh);
    lh = dedupeByMidi(lh);
    const rhMidis = new Set(rh.map((n) => n.midi));
    lh = lh.filter((n) => !rhMidis.has(n.midi));

    // Inversion-free: max(LH) <= min(RH). Protect glissando & RH top melody.
    const protectMaxRh = rh.length > 0 ? Math.max(...rh.map((n) => n.midi)) : -Infinity;
    for (let guard = 0; guard < 30; guard++) {
      if (!lh.length || !rh.length) break;
      const maxL = Math.max(...lh.map((n) => n.midi));
      const minR = Math.min(...rh.map((n) => n.midi));
      if (maxL <= minR) break;
      // Drop LH top notes above RH floor first.
      const above = lh.filter((n) => n.midi > minR).sort((a, b) => b.midi - a.midi);
      if (above.length > 0) {
        const drop = above[0];
        lh = lh.filter((n) => n !== drop);
        continue;
      }
      // Otherwise RH has very low non-melody note below LH: drop lowest non-melody RH note if safe.
      const lowNonTop = rh.filter((n) => n.midi < protectMaxRh && !n.isGliss).sort((a, b) => a.midi - b.midi);
      if (lowNonTop.length > 0) {
        const drop = lowNonTop[0];
        rh = rh.filter((n) => n !== drop);
      } else break;
    }

    for (const n of rh) {
      if (n.midi === Math.max(...rh.map((x) => x.midi))) n.protected = true;
    }

    rh = trimBucketToErgo(rh, [
      (s, needSpan) => (needSpan ? 0 : s.length > 2 ? Math.floor(s.length / 2) : 0),
    ]);
    lh = trimBucketToErgo(lh, [
      (s, needSpan) => (needSpan ? s.length - 1 : s.length > 1 ? Math.floor(s.length / 2) : 0),
    ]);

    // Final inversion guard after trimming.
    if (lh.length && rh.length) {
      const minR = Math.min(...rh.map((n) => n.midi));
      lh = lh.filter((n) => n.midi <= minR);
    }

    for (const n of rh) {
      n.hand = 'right';
      if (n.source === 'gliss') n.isGliss = true;
      out.push(n);
    }
    for (const n of lh) out.push({ ...n, hand: 'left' });
  }
  return out.sort((a, b) => a.startBeat - b.startBeat || a.midi - b.midi);
}

function removeSamePitchOverlaps(notes) {
  const byMidi = new Map();
  for (const n of notes) {
    if (!byMidi.has(n.midi)) byMidi.set(n.midi, []);
    byMidi.get(n.midi).push(n);
  }
  const removed = new Set();
  for (const list of byMidi.values()) {
    list.sort((a, b) => a.startBeat - b.startBeat || a.midi - b.midi);
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      if (removed.has(a)) continue;
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j];
        if (removed.has(b)) continue;
        if (b.startBeat >= a.startBeat + a.durationBeats - 1e-6) break;
        const ds = b.startBeat - a.startBeat;
        if (ds < 0.05) {
          // Simultaneous duplicate on same pitch: drop non-protected or later one.
          if (!a.protected) removed.add(a);
          else removed.add(b);
          if (removed.has(a)) break;
        } else {
          const newDur = round4(b.startBeat - a.startBeat - 0.05);
          if (newDur >= 0.0625) {
            a.durationBeats = newDur;
          } else if (!a.protected) {
            removed.add(a);
            break;
          } else {
            removed.add(b);
          }
        }
      }
    }
  }
  return notes.filter((n) => !removed.has(n) && n.durationBeats >= 0.06);
}

function enforceCrossBeatSpans(notes) {
  for (const hand of ['left', 'right']) {
    let handNotes = notes.filter((n) => n.hand === hand);
    const distinctBeats = Array.from(new Set(handNotes.map((n) => n.startBeat))).sort((a, b) => a - b);
    for (const b of distinctBeats) {
      for (let pass = 0; pass < 4; pass++) {
        const active = handNotes.filter(
          (n) => n.startBeat <= b + 0.06 && n.startBeat + n.durationBeats > b + 0.02,
        );
        if (active.length < 2 || spanOf(active) <= 10) break;
        const earlier = active.filter((n) => n.startBeat < b - 1e-6);
        if (earlier.length === 0) break;
        for (const n of earlier) {
          const newDur = round4(b - 0.05 - n.startBeat);
          if (newDur >= 0.0625) n.durationBeats = Math.min(n.durationBeats, newDur);
          else n.durationBeats = 0;
        }
        handNotes = handNotes.filter((n) => n.durationBeats >= 0.06);
      }
    }
  }
  return notes.filter((n) => n.durationBeats >= 0.06);
}

function assignVelocitiesAndEvents(notes) {
  const sections = [
    { start: 0, end: 32, rh: 0.62, lhBass: 0.48, lhChord: 0.41, marking: 'mp' },
    { start: 32, end: 96, rh: 0.7, lhBass: 0.53, lhChord: 0.45, marking: 'mf' },
    { start: 96, end: 192, rh: 0.74, lhBass: 0.56, lhChord: 0.48, marking: 'f' },
    { start: 192, end: 256, rh: 0.77, lhBass: 0.58, lhChord: 0.5, marking: 'f' },
    { start: 256, end: 320, rh: 0.73, lhBass: 0.54, lhChord: 0.46, marking: 'mf' },
    { start: 320, end: 384, rh: 0.77, lhBass: 0.57, lhChord: 0.49, marking: 'f' },
    { start: 384, end: 400, rh: 0.86, lhBass: 0.62, lhChord: 0.55, marking: 'ff' },
    { start: 400, end: 412, rh: 0.72, lhBass: 0.53, lhChord: 0.45, marking: 'mf' },
    { start: 412, end: 428, rh: 0.58, lhBass: 0.46, lhChord: 0.39, marking: 'p' },
  ];
  const sectionAt = (b) => sections.find((s) => b >= s.start && b < s.end) || sections[sections.length - 1];

  const byBucket = new Map();
  for (const n of notes) {
    if (!byBucket.has(n.startBeat)) byBucket.set(n.startBeat, []);
    byBucket.get(n.startBeat).push(n);
  }
  for (const group of byBucket.values()) {
    const rhMax = Math.max(...group.filter((n) => n.hand === 'right').map((n) => n.midi));
    group.forEach((n, idx) => {
      const s = sectionAt(n.startBeat);
      const onBeat = n.startBeat % 1 < 1e-6 ? 0.035 : n.startBeat % 0.5 < 1e-6 ? 0.015 : 0;
      const onBar = n.startBeat % 4 < 1e-6 ? 0.03 : 0;
      const jitter = (((idx + Math.round(n.midi) + Math.round(n.startBeat * 16)) * 13) % 9 - 4) * 0.008;
      let v;
      if (n.hand === 'right') {
        v = s.rh + onBeat + onBar + (n.midi === rhMax ? 0.03 : -0.02) + jitter;
      } else {
        const lhSame = group.filter((x) => x.hand === 'left');
        const isBass = n.midi === Math.min(...lhSame.map((x) => x.midi));
        v = (isBass ? s.lhBass : s.lhChord) + onBar * 0.6 + jitter * 0.6;
      }
      if (n.source === 'gliss') v = 0.76 - idx * 0.004;
      n.velocity = Math.min(0.95, Math.max(0.25, Math.round(v * 1000) / 1000));
    });
  }

  const dynamics = sections.map((s) => ({ beat: s.start, marking: s.marking }));

  // Pedal: staccato opening bars (0..32) stay clean per public performance notes;
  // from beat 32 onward change pedal on LH chord changes (with 0.08-beat lift gap).
  const chordChangeBeats = new Set([32]);
  for (const n of notes) {
    if (n.hand !== 'left' || n.startBeat < 32) continue;
    const lhCount = notes.filter((x) => x.hand === 'left' && Math.abs(x.startBeat - n.startBeat) < 1e-6).length;
    if (lhCount >= 2) chordChangeBeats.add(n.startBeat);
  }
  const pedalBeats = Array.from(chordChangeBeats).sort((a, b) => a - b);
  const filteredPedalBeats = [];
  for (const b of pedalBeats) {
    const prev = filteredPedalBeats[filteredPedalBeats.length - 1];
    if (prev !== undefined && b - prev < 1.5) continue;
    filteredPedalBeats.push(b);
  }
  filteredPedalBeats.push(TOTAL_BEATS);
  const pedalEvents = [];
  for (let i = 0; i + 1 < filteredPedalBeats.length; i++) {
    const startBeat = filteredPedalBeats[i];
    const endBeat = round4(Math.min(TOTAL_BEATS - 0.1, filteredPedalBeats[i + 1] - 0.08));
    if (endBeat - startBeat >= 0.25) pedalEvents.push({ startBeat, endBeat });
  }

  return { dynamics, pedalEvents };
}

function computeFingers(rawNotes, songMeta) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pianovis-juebie-fingers-'));
  try {
    const entry = path.join(tmpDir, 'entry.ts');
    const bundle = path.join(tmpDir, 'bundle.mjs');
    const rootPosix = ROOT.replace(/\\/g, '/');
    fs.writeFileSync(
      entry,
      [
        `export { TranslucentHands3D } from '${rootPosix}/src/scene/TranslucentHands3D.ts';`,
        `export { assignRolledVoices } from '${rootPosix}/src/utils/handReach.ts';`,
      ].join('\n'),
      'utf8',
    );
    buildSync({
      entryPoints: [entry],
      bundle: true,
      format: 'esm',
      platform: 'node',
      target: 'node20',
      outfile: bundle,
      absWorkingDir: ROOT,
      nodePaths: [path.join(ROOT, 'node_modules')],
      define: { 'import.meta.env.BASE_URL': '"/"' },
      logLevel: 'error',
    });
    return import(`file://${bundle}`);
  } catch (err) {
    fs.rmSync(tmpDir, { recursive: true, force: true });
    throw err;
  }
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const smf = parseSmf(fs.readFileSync(opts.midi));
  console.log(
    `[ingest] MIDI tracks: ${smf.tracks.map((t) => `${t.name}(${t.notes.length})`).join(', ')}`,
  );

  const gpTrack = smf.tracks.find((t) => t.name === 'Grand Piano');
  const epTrack = smf.tracks.find((t) => t.name === 'Electric Piano');
  const xyTrack = smf.tracks.find((t) => t.name === 'Xylophone');
  if (!gpTrack || !epTrack || !xyTrack) throw new Error('Expected Grand Piano, Electric Piano and Xylophone tracks');

  const gp = cleanTrackNotes(gpTrack.notes).map((n) => ({ ...n, source: 'gp' }));
  const ep = cleanTrackNotes(epTrack.notes).map((n) => ({ ...n, source: 'ep' }));
  const gliss = findChromaticGlissando(xyTrack.notes);
  console.log(`[ingest] gp=${gp.length} ep=${ep.length} gliss=${gliss.length}`);

  // Trim notes to final bar 107 (428 beats) so last chord closes cleanly at measure end.
  for (const n of [...gp, ...ep]) {
    const maxDur = round4(TOTAL_BEATS - n.startBeat - 0.05);
    n.durationBeats = Math.max(0, Math.min(n.durationBeats, maxDur));
  }

  let notes = assignHands([...gp, ...ep, ...gliss].filter((n) => n.durationBeats >= 0.06));
  for (let pass = 0; pass < 3; pass++) {
    notes = removeSamePitchOverlaps(notes);
    notes = enforceCrossBeatSpans(notes);
    notes = removeSamePitchOverlaps(notes);
  }

  // Re-index sequential IDs and compute planned fingers from the real hand planner.
  notes.forEach((n, idx) => {
    n.id = `n${idx}`;
  });

  const { dynamics, pedalEvents } = assignVelocitiesAndEvents(notes);

  const metaMod = await computeFingers(notes);
  const songForPlanner = {
    id: SONG_ID,
    bpm: BASE_BPM,
    totalBeats: TOTAL_BEATS,
    notes: metaMod.assignRolledVoices(notes),
    pedalEvents,
    dynamics,
    timeSignature: { numerator: 4, denominator: 4 },
  };
  const { displaySong } = metaMod.TranslucentHands3D.computePlannedHands(songForPlanner, 'both');
  const plannedById = new Map(displaySong.notes.map((n) => [n.id, n]));

  const finalNotes = notes.map((n) => {
    const planned = plannedById.get(n.id);
    const finger =
      planned && planned.hand === n.hand && Number.isInteger(planned.finger)
        ? planned.finger
        : n.midi < 60
          ? 3
          : 2;
    return {
      id: n.id,
      midi: n.midi,
      startBeat: round4(n.startBeat),
      durationBeats: round4(n.durationBeats),
      velocity: n.velocity,
      hand: n.hand,
      finger,
    };
  });

  const totalBeats = TOTAL_BEATS;
  const score = {
    totalBeats,
    pickupBeats: 0,
    notes: finalNotes,
    pedalEvents,
    dynamics,
  };

  const auditMeta = {
    id: SONG_ID,
    slug: SLUG,
    category: 'modern',
    bpm: BASE_BPM,
    noteCount: finalNotes.length,
    totalBeats,
    timeSignature: { numerator: 4, denominator: 4 },
    keySignature: {
      tonic: 'F',
      mode: 'major',
      sharps: -1,
      labelZh: 'F 大调',
      labelEn: 'F Major',
    },
    tempoMarking: 'Andante espressivo',
  };

  const report = await auditScore({
    scorePath: opts.out || undefined,
    scoreData: score,
    id: SONG_ID,
    category: 'modern',
    slug: SLUG,
    meta: auditMeta,
    checkHands: opts.checkHands,
    existingCheck: false,
  });

  console.log(
    `[audit] passed=${report.passed} notes=${report.metrics.noteCount} offGrid=${report.metrics.offGridPct}% maxCrossBeat=${report.metrics.maxCrossBeatSpan} lead=${report.metrics.leadMelodyCount}`,
  );
  if (report.failures.length) console.log('FAILURES:\n' + report.failures.map((f) => '  - ' + f).join('\n'));
  if (report.warnings.length) console.log('WARNINGS:\n' + report.warnings.map((w) => '  - ' + w).join('\n'));

  if (opts.out) {
    const body = JSON.stringify(score);
    fs.mkdirSync(path.dirname(opts.out), { recursive: true });
    fs.writeFileSync(opts.out, body, 'utf8');
    console.log(`[ingest] wrote ${opts.out} (${finalNotes.length} notes, ${pedalEvents.length} pedal spans)`);
  }
  if (!report.passed) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
