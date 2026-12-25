#!/usr/bin/env node
/**
 * Reproducible cleaner for 《Call of Silence》(Hiroyuki Sawano, piano solo SMF
 * from Lynri-Watts/midi-model-fork). Preserves original velocities, two-hand track
 * assignment, and CC64 sustain pedal intervals from the source score.
 *
 * Usage:
 *   node scripts/ingest_call_of_silence.mjs --midi <path.mid> [--out <path.json>] [--check-hands]
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSync } from 'esbuild';
import { auditScore } from './audit_candidate_score.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SONG_ID = 'ost-call-of-silence';
const SLUG = 'call-of-silence';
const TOTAL_BEATS = 274;
const PICKUP_BEATS = 2;
const BPM = 120;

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
        p++;
        const ln = readVarLen(buf, p);
        p = ln.pos + ln.value;
      } else if (status === 0xf0 || status === 0xf7) {
        const ln = readVarLen(buf, p);
        p = ln.pos + ln.value;
      } else {
        const kind = status & 0xf0;
        const d1 = buf[p++];
        const d2 = kind === 0xc0 || kind === 0xd0 ? undefined : buf[p++];
        raw.push({ tick, type: kind, note: d1, value: d2 ?? 0 });
      }
    }

    const openByKey = new Map();
    const notes = [];
    const cc64 = [];
    for (const ev of raw) {
      if (ev.type === 0x90 && ev.value > 0) {
        if (!openByKey.has(ev.note)) openByKey.set(ev.note, []);
        openByKey.get(ev.note).push({ tick: ev.tick, vel: ev.value });
      } else if (ev.type === 0x80 || (ev.type === 0x90 && ev.value === 0)) {
        const q = openByKey.get(ev.note);
        if (q && q.length > 0) {
          const st = q.shift();
          notes.push({ startTick: st.tick, endTick: tick, midi: ev.note, velRaw: st.vel });
        }
      } else if (ev.type === 0xb0 && ev.note === 64) {
        cc64.push({ tick: ev.tick, value: ev.value });
      }
    }
    tracks.push({
      notes: notes.filter((n) => n.endTick > n.startTick),
      cc64,
      lastTick: tick,
    });
    pos = end;
  }
  return { division, tracks };
}

const round4 = (v) => Math.round(v * 10000) / 10000;
const quantize16 = (b) => Math.round(b * 16) / 16;

function cleanTrackNotes(notes, division, hand) {
  const map = new Map();
  for (const n of notes) {
    const b = quantize16(n.startTick / division);
    if (b < 0 || b >= TOTAL_BEATS || n.midi < 21 || n.midi > 108) continue;
    const key = `${b}:${n.midi}`;
    const rawDur = (n.endTick - n.startTick) / division;
    const dur = Math.max(0.0625, round4(rawDur));
    const maxDur = Math.max(0, round4(TOTAL_BEATS - b));
    const vel = Math.min(1, Math.max(0.15, Math.round((n.velRaw / 127) * 1000) / 1000));
    const cand = { startBeat: b, durationBeats: Math.min(dur, maxDur), midi: n.midi, velocity: vel, hand };
    if (!map.has(key) || map.get(key).durationBeats < cand.durationBeats) map.set(key, cand);
  }
  return Array.from(map.values()).filter((n) => n.durationBeats >= 0.06);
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

function assignHandsPreservingTracks(rhIn, lhIn) {
  const buckets = new Map();
  for (const n of [...rhIn.map((x) => ({ ...x, hand: 'right' })), ...lhIn.map((x) => ({ ...x, hand: 'left' }))]) {
    if (!buckets.has(n.startBeat)) buckets.set(n.startBeat, []);
    buckets.get(n.startBeat).push(n);
  }
  const out = [];
  for (const beat of Array.from(buckets.keys()).sort((a, b) => a - b)) {
    const group = buckets.get(beat);
    const dedupe = (list) => {
      const m = new Map();
      for (const n of list) if (!m.has(n.midi)) m.set(n.midi, n);
      return Array.from(m.values());
    };
    let rh = dedupe(group.filter((n) => n.hand === 'right'));
    let lh = dedupe(group.filter((n) => n.hand === 'left'));
    const rhMidis = new Set(rh.map((n) => n.midi));
    lh = lh.filter((n) => !rhMidis.has(n.midi));

    const trimHand = (list, keepTop) => {
      let cur = list.slice();
      for (let g = 0; g < 20 && (cur.length > 5 || spanOf(cur) > 12); g++) {
        const s = cur.slice().sort((a, b) => a.midi - b.midi);
        let idx;
        if (spanOf(s) > 12) idx = keepTop ? 0 : s.length - 1;
        else idx = Math.max(1, Math.floor(s.length / 2));
        const target = s[idx];
        cur = cur.filter((n) => n !== target);
      }
      return cur;
    };

    // Resolve hand inversions (max LH > min RH), preferring moving LH chord tones into RH if RH can hold them.
    for (let g = 0; g < 30 && lh.length && rh.length; g++) {
      const maxL = Math.max(...lh.map((n) => n.midi));
      const minR = Math.min(...rh.map((n) => n.midi));
      if (maxL <= minR) break;
      const above = lh.filter((n) => n.midi > minR).sort((a, b) => b.midi - a.midi);
      const moveCand = above[0];
      const rhTry = [...rh, { ...moveCand, hand: 'right' }];
      if (moveCand.midi < minR || (rhTry.length <= 5 && spanOf(rhTry) <= 12 && !rh.some((n) => n.midi === moveCand.midi))) {
        lh = lh.filter((n) => n !== moveCand);
        rh = rhTry;
      } else {
        lh = lh.filter((n) => n !== moveCand);
      }
    }

    rh = trimHand(rh, true);
    lh = trimHand(lh, false);
    if (lh.length && rh.length) {
      const minR = Math.min(...rh.map((n) => n.midi));
      lh = lh.filter((n) => n.midi <= minR);
    }
    out.push(...rh, ...lh);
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
          removed.add(a.hand === 'left' && b.hand === 'right' ? a : b);
          if (removed.has(a)) break;
        } else {
          const newDur = round4(b.startBeat - a.startBeat - 0.05);
          if (newDur >= 0.0625) a.durationBeats = Math.min(a.durationBeats, newDur);
          else {
            removed.add(b.hand === 'left' && a.hand === 'right' ? b : a);
            if (removed.has(a)) break;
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
          n.durationBeats = newDur >= 0.0625 ? Math.min(n.durationBeats, newDur) : 0;
        }
        handNotes = handNotes.filter((n) => n.durationBeats >= 0.06);
      }
    }
  }
  return notes.filter((n) => n.durationBeats >= 0.06);
}

function buildPedalEvents(cc64, division) {
  const evs = cc64.slice().sort((a, b) => a.tick - b.tick || a.value - b.value);
  const spans = [];
  let downTick = null;
  for (const e of evs) {
    const on = e.value >= 64;
    if (on && downTick === null) downTick = e.tick;
    else if (!on && downTick !== null) {
      spans.push({ startBeat: downTick / division, rawEndBeat: e.tick / division });
      downTick = null;
    }
  }
  if (downTick !== null) spans.push({ startBeat: downTick / division, rawEndBeat: TOTAL_BEATS });

  const out = [];
  for (let i = 0; i < spans.length; i++) {
    const s = round4(Math.max(0, spans[i].startBeat));
    const limitEnd = i + 1 < spans.length ? round4(spans[i + 1].startBeat) : TOTAL_BEATS;
    const e = round4(Math.min(spans[i].rawEndBeat, limitEnd) - 0.06);
    if (e - s >= 0.15) out.push({ startBeat: s, endBeat: Math.min(TOTAL_BEATS - 0.05, e) });
  }
  // Ensure strictly non-overlapping pedal events.
  return out.filter((p, idx) => idx === 0 || p.startBeat >= out[idx - 1].endBeat + 0.01);
}

function buildDynamics(notes) {
  const level = (v) => (v < 0.5 ? 'p' : v < 0.58 ? 'mp' : v < 0.65 ? 'mf' : v < 0.73 ? 'f' : 'ff');
  const out = [];
  for (let seg = 0; seg < TOTAL_BEATS; seg += 16) {
    const r = notes.filter((n) => n.hand === 'right' && n.startBeat >= seg && n.startBeat < seg + 16);
    if (!r.length) continue;
    const mean = r.reduce((acc, n) => acc + n.velocity, 0) / r.length;
    const m = level(mean);
    const beat = seg === 0 ? 0 : seg;
    if (!out.length || out[out.length - 1].marking !== m) out.push({ beat, marking: m });
  }
  if (!out.length || out[0].beat !== 0) out.unshift({ beat: 0, marking: 'mp' });
  return out;
}

async function loadPlanner() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pianovis-cos-fingers-'));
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
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const smf = parseSmf(fs.readFileSync(opts.midi));
  if (smf.tracks.length < 2) throw new Error('Expected 2 piano tracks');
  const rh = cleanTrackNotes(smf.tracks[0].notes, smf.division, 'right');
  const lh = cleanTrackNotes(smf.tracks[1].notes, smf.division, 'left');
  const pedalEvents = buildPedalEvents(smf.tracks[1].cc64, smf.division);

  let notes = assignHandsPreservingTracks(rh, lh);
  for (let pass = 0; pass < 3; pass++) {
    notes = removeSamePitchOverlaps(notes);
    notes = enforceCrossBeatSpans(notes);
    notes = removeSamePitchOverlaps(notes);
  }
  notes.forEach((n, idx) => {
    n.id = `n${idx}`;
  });

  const dynamics = buildDynamics(notes);
  const mod = await loadPlanner();
  notes.forEach((n) => {
    n.finger = n.finger ?? 3;
  });
  for (let iter = 0; iter < 4; iter++) {
    const songForPlanner = {
      id: SONG_ID,
      bpm: BPM,
      totalBeats: TOTAL_BEATS,
      notes: mod.assignRolledVoices(notes),
      pedalEvents,
      dynamics,
      timeSignature: { numerator: 4, denominator: 4 },
      pickupBeats: PICKUP_BEATS,
    };
    const { displaySong } = mod.TranslucentHands3D.computePlannedHands(songForPlanner, 'both');
    const plannedById = new Map(displaySong.notes.map((n) => [n.id, n]));
    for (const n of notes) {
      const planned = plannedById.get(n.id);
      if (planned) {
        if (planned.hand === 'left' || planned.hand === 'right') n.hand = planned.hand;
        if (Number.isInteger(planned.finger) && planned.finger >= 1 && planned.finger <= 5) n.finger = planned.finger;
      }
    }
    notes = removeSamePitchOverlaps(notes);
    notes = enforceCrossBeatSpans(notes);
  }

  const finalNotes = notes.map((n) => ({
    id: n.id,
    midi: n.midi,
    startBeat: round4(n.startBeat),
    durationBeats: round4(n.durationBeats),
    velocity: n.velocity,
    hand: n.hand,
    finger: n.finger,
  }));

  const score = {
    totalBeats: TOTAL_BEATS,
    pickupBeats: PICKUP_BEATS,
    notes: finalNotes,
    pedalEvents,
    dynamics,
  };

  const auditMeta = {
    id: SONG_ID,
    slug: SLUG,
    category: 'ost',
    bpm: BPM,
    noteCount: finalNotes.length,
    totalBeats: TOTAL_BEATS,
    timeSignature: { numerator: 4, denominator: 4 },
    keySignature: {
      tonic: 'F#',
      mode: 'minor',
      sharps: 3,
      labelZh: 'f♯ 小调',
      labelEn: 'F# Minor',
    },
    tempoMarking: 'Moderato',
  };

  if (opts.out) {
    fs.mkdirSync(path.dirname(opts.out), { recursive: true });
    fs.writeFileSync(opts.out, JSON.stringify(score), 'utf8');
  }

  const report = await auditScore({
    scorePath: opts.out || undefined,
    scoreData: score,
    id: SONG_ID,
    category: 'ost',
    slug: SLUG,
    meta: auditMeta,
    checkHands: opts.checkHands,
    existingCheck: false,
  });

  console.log(
    `[audit] passed=${report.passed} notes=${report.metrics.noteCount} offGrid=${report.metrics.offGridPct}% maxCrossBeat=${report.metrics.maxCrossBeatSpan} lead=${report.metrics.leadMelodyCount} pedal=${pedalEvents.length}`,
  );
  if (report.failures.length) console.log('FAILURES:\n' + report.failures.map((f) => '  - ' + f).join('\n'));
  if (report.warnings.length) console.log('WARNINGS:\n' + report.warnings.map((w) => '  - ' + w).join('\n'));
  if (report.metrics.handAudit) {
    const h = report.metrics.handAudit;
    console.log(`[hands] passed=${h.passed} offline=${h.offlinePassed} multiframe=${h.multiframePassed} ghost=${h.ghostKeys} fpConf=${h.fingerConflicts} span=${h.excessiveSpans} err=${h.maxErrKeys}`);
  }

  if (opts.out) {
    console.log(`[ingest] wrote ${opts.out}`);
  }
  if (!report.passed) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
