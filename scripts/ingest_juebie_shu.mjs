#!/usr/bin/env node
/**
 * Reproducible cleaner for user-supplied multi-track SMF of 《诀别书》(邓垚).
 *
 * Usage:
 *   node scripts/ingest_juebie_shu.mjs --midi <path.mid> --out public/scores/mod-juebie-shu.json [--check-hands]
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { auditScore } from './audit_candidate_score.mjs';
import { cleanSheetNotation, computeCleanFingers } from './score_sheet_cleanup.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SONG_ID = 'mod-juebie-shu';
const SLUG = 'jue-bie-shu';
const TOTAL_BEATS = 428;
const BASE_BPM = 104;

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

function parseSmfTracks(buf) {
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
    let name = `Track ${t}`;
    const raw = [];
    while (p < end) {
      const dt = readVarLen(buf, p);
      tick += dt.value;
      p = dt.pos;
      let status = buf[p];
      if (status & 0x80) { p++; running = status; } else { status = running; }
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
    const open = new Map();
    const notes = [];
    for (const ev of raw) {
      if (ev.type === 0x90 && ev.velocity > 0) {
        if (!open.has(ev.note)) open.set(ev.note, []);
        open.get(ev.note).push(ev.tick);
      } else if (ev.type === 0x80 || (ev.type === 0x90 && ev.velocity === 0)) {
        const q = open.get(ev.note);
        if (q && q.length) {
          const st = q.shift();
          notes.push({ startBeat: st / division, rawDur: (ev.tick - st) / division, midi: ev.note });
        }
      }
    }
    tracks.push({ name, notes });
    pos = end;
  }
  return tracks;
}

function findGliss(xyNotes) {
  const sorted = xyNotes.slice().sort((a, b) => a.startBeat - b.startBeat || a.midi - b.midi);
  let best = [];
  let cur = sorted.length ? [sorted[0]] : [];
  for (let i = 1; i < sorted.length; i++) {
    const db = sorted[i].startBeat - cur[cur.length - 1].startBeat;
    const dm = sorted[i].midi - cur[cur.length - 1].midi;
    if (dm === -1 && db < 0.15) cur.push(sorted[i]);
    else {
      if (cur.length > best.length) best = cur;
      cur = [sorted[i]];
    }
  }
  if (cur.length > best.length) best = cur;
  if (best.length < 12) return [];
  const start = Math.round(best[0].startBeat * 4) / 4;
  return best.map((n, i) => ({
    startBeat: start + i * 0.25,
    rawDur: 0.25,
    midi: n.midi,
    velocity: 0.78,
    hand: 'right',
    melody: true,
  }));
}

function velocityFor(n) {
  const sections = [
    [0, 32, 0.62, 0.47], [32, 96, 0.7, 0.5], [96, 192, 0.74, 0.53], [192, 256, 0.77, 0.55],
    [256, 320, 0.72, 0.51], [320, 384, 0.77, 0.55], [384, 400, 0.85, 0.6], [400, 412, 0.71, 0.5], [412, 428, 0.58, 0.44],
  ];
  const s = sections.find((x) => n.startBeat >= x[0] && n.startBeat < x[1]) || sections[sections.length - 1];
  const base = n.hand === 'right' ? s[2] : s[3];
  const accent = n.startBeat % 4 === 0 ? 0.04 : n.startBeat % 1 === 0 ? 0.02 : 0;
  const det = (((Math.round(n.midi) * 7 + Math.round(n.startBeat * 4)) % 9) - 4) * 0.01;
  return Math.round(Math.min(0.95, Math.max(0.25, base + accent + det)) * 1000) / 1000;
}

function buildDynamics(notes) {
  const markings = [[0, 'mp'], [32, 'mf'], [96, 'f'], [192, 'f'], [256, 'mf'], [320, 'f'], [384, 'ff'], [400, 'mf'], [412, 'p']];
  return markings.map(([beat, marking]) => ({ beat, marking }));
}

function buildPedals(notes) {
  const chordBeats = new Set([32]);
  for (const n of notes) {
    if (n.hand !== 'left' || n.startBeat < 32) continue;
    const lhN = notes.filter((x) => x.hand === 'left' && x.startBeat === n.startBeat).length;
    if (lhN >= 2) chordBeats.add(n.startBeat);
  }
  const bs = Array.from(chordBeats).sort((a, b) => a - b).filter((b, i, arr) => i === 0 || b - arr[i - 1] >= 1.5);
  bs.push(TOTAL_BEATS);
  const out = [];
  for (let i = 0; i + 1 < bs.length; i++) {
    const s = bs[i];
    const e = Math.round(Math.min(TOTAL_BEATS - 0.1, bs[i + 1] - 0.08) * 100) / 100;
    if (e - s >= 0.3) out.push({ startBeat: s, endBeat: e });
  }
  return out;
}

async function main() {
  const argv = process.argv.slice(2);
  const midiPath = argv[argv.indexOf('--midi') + 1];
  const outIdx = argv.indexOf('--out');
  const outPath = outIdx >= 0 ? argv[outIdx + 1] : '';
  const checkHands = argv.includes('--check-hands');
  if (!midiPath) throw new Error('Missing --midi');

  const tracks = parseSmfTracks(fs.readFileSync(midiPath));
  const gp = tracks.find((t) => t.name === 'Grand Piano');
  const ep = tracks.find((t) => t.name === 'Electric Piano');
  const xy = tracks.find((t) => t.name === 'Xylophone');

  const candidates = [];
  for (const n of gp.notes) {
    if (n.midi < 52) continue;
    const hand = n.midi >= 62 ? 'right' : 'left';
    candidates.push({ ...n, hand, melody: hand === 'right' });
  }
  for (const n of ep.notes) {
    if (n.midi > 72) continue;
    candidates.push({ ...n, hand: 'left', melody: false });
  }
  for (const g of findGliss(xy.notes)) candidates.push(g);

  const candidatesWithVel = candidates.map((n) => ({ ...n, velocity: velocityFor(n) }));
  const clean = cleanSheetNotation({
    candidates: candidatesWithVel,
    totalBeats: TOTAL_BEATS,
    pickupBeats: 0,
    beatsPerMeasure: 4,
    melodyRegisterMin: 56,
  });
  const pedalEvents = buildPedals(clean);
  const dynamics = buildDynamics(clean);

  const finalNotes = await computeCleanFingers({
    notes: clean,
    songMeta: { id: SONG_ID, bpm: BASE_BPM, totalBeats: TOTAL_BEATS, pedalEvents, dynamics, timeSignature: { numerator: 4, denominator: 4 } },
    rootDir: ROOT,
  });

  const score = { totalBeats: TOTAL_BEATS, pickupBeats: 0, notes: finalNotes, pedalEvents, dynamics };
  if (outPath) {
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, JSON.stringify(score), 'utf8');
  }
  const meta = {
    id: SONG_ID, slug: SLUG, category: 'modern', bpm: BASE_BPM,
    noteCount: finalNotes.length, totalBeats: TOTAL_BEATS,
    timeSignature: { numerator: 4, denominator: 4 },
    keySignature: { tonic: 'F', mode: 'major', sharps: -1, labelZh: 'F 大调', labelEn: 'F Major' },
    tempoMarking: 'Andante con moto',
  };
  const r = await auditScore({ scorePath: outPath || undefined, scoreData: score, id: SONG_ID, category: 'modern', slug: SLUG, meta, checkHands, existingCheck: false });
  console.log(`[juebie] passed=${r.passed} notes=${finalNotes.length} offGrid=${r.metrics.offGridPct}% maxCrossBeat=${r.metrics.maxCrossBeatSpan} lead=${r.metrics.leadMelodyCount}`);
  if (r.failures.length) console.log('FAILURES:\n' + r.failures.join('\n'));
  if (!r.passed) process.exitCode = 1;
}

main().catch((e) => { console.error(e); process.exit(1); });
