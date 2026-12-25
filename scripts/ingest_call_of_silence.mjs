#!/usr/bin/env node
/**
 * Reproducible cleaner for 《Call of Silence》(Hiroyuki Sawano) piano solo SMF from
 * Lynri-Watts/midi-model-fork. Preserves source velocities, track hand preference,
 * and CC64 sustain intervals while enforcing notation-grid sheet cleanliness.
 *
 * Usage:
 *   node scripts/ingest_call_of_silence.mjs --midi <path.mid> --out public/scores/ost-call-of-silence.json [--check-hands]
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { auditScore } from './audit_candidate_score.mjs';
import { cleanSheetNotation, computeCleanFingers } from './score_sheet_cleanup.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SONG_ID = 'ost-call-of-silence';
const SLUG = 'call-of-silence';
const TOTAL_BEATS = 274;
const PICKUP_BEATS = 2;
const BPM = 120;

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
  const headerLen = buf.readUInt32BE(4);
  const trackCount = buf.readUInt16BE(10);
  const division = buf.readUInt16BE(12);
  let pos = 8 + headerLen;
  const tracks = [];
  for (let t = 0; t < trackCount; t++) {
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
      if (status & 0x80) { p++; running = status; } else { status = running; }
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
    const open = new Map();
    const notes = [];
    const cc64 = [];
    for (const ev of raw) {
      if (ev.type === 0x90 && ev.value > 0) {
        if (!open.has(ev.note)) open.set(ev.note, []);
        open.get(ev.note).push({ tick: ev.tick, vel: ev.value });
      } else if (ev.type === 0x80 || (ev.type === 0x90 && ev.value === 0)) {
        const q = open.get(ev.note);
        if (q && q.length) {
          const st = q.shift();
          notes.push({ startBeat: st.tick / division, rawDur: (tick - st.tick) / division, midi: ev.note, velRaw: st.vel });
        }
      } else if (ev.type === 0xb0 && ev.note === 64) {
        cc64.push({ tick: ev.tick, value: ev.value });
      }
    }
    tracks.push({ notes, cc64 });
    pos = end;
  }
  return { division, tracks };
}

function buildPedalEvents(cc64, division) {
  const evs = cc64.slice().sort((a, b) => a.tick - b.tick || a.value - b.value);
  const rawSpans = [];
  let down = null;
  for (const e of evs) {
    if (e.value >= 64 && down === null) down = e.tick;
    else if (e.value < 64 && down !== null) {
      rawSpans.push({ s: down / division, e: e.tick / division });
      down = null;
    }
  }
  if (down !== null) rawSpans.push({ s: down / division, e: TOTAL_BEATS });

  // Map pedal down/up to clean grid-aligned boundaries so bars stay crisp and non-overlapping.
  const out = [];
  for (let i = 0; i < rawSpans.length; i++) {
    const s = Math.round(rawSpans[i].s * 4) / 4;
    const nextS = i + 1 < rawSpans.length ? Math.round(rawSpans[i + 1].s * 4) / 4 : TOTAL_BEATS;
    const rawE = Math.round(rawSpans[i].e * 4) / 4;
    const e = Math.min(TOTAL_BEATS - 0.05, nextS, rawE > s ? rawE : nextS);
    const endBeat = Math.round((e - 0.06) * 100) / 100;
    if (endBeat - s >= 0.3) {
      if (!out.length || s >= out[out.length - 1].endBeat + 0.05) out.push({ startBeat: s, endBeat });
    }
  }
  return out;
}

function buildDynamics(notes) {
  const level = (v) => (v < 0.5 ? 'p' : v < 0.58 ? 'mp' : v < 0.65 ? 'mf' : v < 0.73 ? 'f' : 'ff');
  const out = [];
  for (let seg = 0; seg < TOTAL_BEATS; seg += 16) {
    const r = notes.filter((n) => n.hand === 'right' && n.startBeat >= seg && n.startBeat < seg + 16);
    if (!r.length) continue;
    const mean = r.reduce((a, n) => a + n.velocity, 0) / r.length;
    const m = level(mean);
    const beat = seg === 0 ? 0 : seg;
    if (!out.length || out[out.length - 1].marking !== m) out.push({ beat, marking: m });
  }
  if (!out.length || out[0].beat !== 0) out.unshift({ beat: 0, marking: 'mp' });
  return out;
}

async function main() {
  const argv = process.argv.slice(2);
  const midiPath = argv[argv.indexOf('--midi') + 1];
  const outIdx = argv.indexOf('--out');
  const outPath = outIdx >= 0 ? argv[outIdx + 1] : '';
  const checkHands = argv.includes('--check-hands');
  if (!midiPath) throw new Error('Missing --midi');

  const smf = parseSmf(fs.readFileSync(midiPath));
  const candidates = [];
  smf.tracks[0].notes.forEach((n) => {
    candidates.push({
      startBeat: n.startBeat, rawDur: n.rawDur, midi: n.midi,
      velocity: Math.min(1, Math.max(0.15, Math.round((n.velRaw / 127) * 1000) / 1000)),
      hand: 'right', melody: true,
    });
  });
  smf.tracks[1].notes.forEach((n) => {
    candidates.push({
      startBeat: n.startBeat, rawDur: n.rawDur, midi: n.midi,
      velocity: Math.min(1, Math.max(0.15, Math.round((n.velRaw / 127) * 1000) / 1000)),
      hand: 'left', melody: false,
    });
  });

  const clean = cleanSheetNotation({
    candidates,
    totalBeats: TOTAL_BEATS,
    pickupBeats: PICKUP_BEATS,
    beatsPerMeasure: 4,
    melodyRegisterMin: 54,
  });
  const pedalEvents = buildPedalEvents(smf.tracks[1].cc64, smf.division);
  const dynamics = buildDynamics(clean);

  const finalNotes = await computeCleanFingers({
    notes: clean,
    songMeta: { id: SONG_ID, bpm: BPM, totalBeats: TOTAL_BEATS, pickupBeats: PICKUP_BEATS, pedalEvents, dynamics, timeSignature: { numerator: 4, denominator: 4 } },
    rootDir: ROOT,
  });

  const score = { totalBeats: TOTAL_BEATS, pickupBeats: PICKUP_BEATS, notes: finalNotes, pedalEvents, dynamics };
  if (outPath) {
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, JSON.stringify(score), 'utf8');
  }
  const meta = {
    id: SONG_ID, slug: SLUG, category: 'ost', bpm: BPM,
    noteCount: finalNotes.length, totalBeats: TOTAL_BEATS,
    timeSignature: { numerator: 4, denominator: 4 },
    keySignature: { tonic: 'F#', mode: 'minor', sharps: 3, labelZh: 'f♯ 小调', labelEn: 'F# Minor' },
    tempoMarking: 'Moderato',
  };
  const r = await auditScore({ scorePath: outPath || undefined, scoreData: score, id: SONG_ID, category: 'ost', slug: SLUG, meta, checkHands, existingCheck: false });
  console.log(`[call-of-silence] passed=${r.passed} notes=${finalNotes.length} offGrid=${r.metrics.offGridPct}% maxCrossBeat=${r.metrics.maxCrossBeatSpan} lead=${r.metrics.leadMelodyCount} pedal=${pedalEvents.length}`);
  if (r.failures.length) console.log('FAILURES:\n' + r.failures.join('\n'));
  if (!r.passed) process.exitCode = 1;
}

main().catch((e) => { console.error(e); process.exit(1); });
