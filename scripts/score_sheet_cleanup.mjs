/**
 * Shared notation-grid cleaner for PianoVis external scores.
 *
 * Design invariants for clean SheetMusicView engraving:
 * - All onsets sit on the 0.25 quarter-note-beat grid (true sixteenth notes), so
 *   chord grouping at 0.01-beat precision never splits a chord into colliding groups.
 * - Every onset group (same hand, same startBeat) has ONE uniform duration chosen
 *   from clean gated note values that each fall squarely in one glyph class.
 * - Notes never cross barlines; long sustain is expressed via pedalEvents.
 * - Same-pitch and cross-beat span cleanups shorten whole groups to another clean
 *   duration so group-uniform durations are preserved end to end.
 */

const round4 = (v) => Math.round(v * 10000) / 10000;

// Clean gated values (gate = 0.96) that map unambiguously in classifyDurationBeats:
// 0.24 -> 16th, 0.48 -> 8th, 0.96 -> quarter, 1.44 -> dotted quarter,
// 1.92 -> half, 2.88 -> dotted half, 3.84 -> whole.
export const CLEAN_DURATIONS = [3.84, 2.88, 1.92, 1.44, 0.96, 0.48, 0.24];

export function snapSixteenthGrid(beat) {
  return Math.round(beat * 4) / 4;
}

export function computeBarEnd(beat, pickupBeats, barBeats) {
  if (pickupBeats > 0 && beat < pickupBeats - 1e-6) return pickupBeats;
  const base = pickupBeats > 0 ? pickupBeats : 0;
  const k = Math.floor((beat - base + 1e-6) / barBeats);
  return base + (k + 1) * barBeats;
}

function fitCleanDurationBefore(start, maxEndExclusive, maxAllowedDur) {
  for (const val of CLEAN_DURATIONS) {
    if (val > maxAllowedDur + 1e-6) continue;
    if (start + val <= maxEndExclusive + 1e-6) return val;
  }
  return null;
}

function nearestInitialDuration(rawDur) {
  const gateGuess = Math.min(4.0, Math.max(0.25, rawDur / 0.96));
  let best = 0.25;
  let bestDist = Infinity;
  for (const d of [0.25, 0.5, 1.0, 1.5, 2.0, 3.0, 4.0]) {
    const dist = Math.abs(d - gateGuess);
    if (dist < bestDist - 1e-6) {
      bestDist = dist;
      best = d;
    }
  }
  return round4(best * 0.96);
}

function spanOfNotes(list) {
  if (!list.length) return 0;
  let min = Infinity;
  let max = -Infinity;
  for (const n of list) {
    if (n.midi < min) min = n.midi;
    if (n.midi > max) max = n.midi;
  }
  return max - min;
}

function dedupeByMidi(list) {
  const m = new Map();
  for (const n of list) {
    const prev = m.get(n.midi);
    if (!prev || n.velocity > prev.velocity) m.set(n.midi, n);
  }
  return Array.from(m.values());
}

function trimGroupRegister(list, hand, maxSpan = 12, maxCount = 5) {
  let cur = list.slice();
  for (let guard = 0; guard < 24 && (cur.length > maxCount || spanOfNotes(cur) > maxSpan); guard++) {
    const s = cur.slice().sort((a, b) => a.midi - b.midi);
    const overSpan = spanOfNotes(s) > maxSpan;
    // RH: keep highest melody note; drop lowest on span overflow, middle on polyphony.
    // LH: keep lowest bass note; drop highest on span overflow, middle on polyphony.
    let target;
    if (overSpan) {
      target = hand === 'right' ? s[0] : s[s.length - 1];
    } else {
      const middleIdx = s.length > 2 ? Math.floor(s.length / 2) : (hand === 'right' ? 0 : s.length - 1);
      target = s[middleIdx];
    }
    cur = cur.filter((n) => n !== target);
  }
  return cur;
}

/**
 * Cleans candidate notes in place-friendly pure fashion.
 * candidates: Array<{ midi, startBeat, rawDur, velocity, hand: 'left'|'right', melody?: boolean }>
 */
export function cleanSheetNotation({
  candidates,
  totalBeats,
  pickupBeats = 0,
  beatsPerMeasure = 4,
  melodyRegisterMin = 54,
}) {
  // 1. Snap onsets to 0.25 quarter-beat grid and dedupe exact (hand, beat, midi).
  const snappedMap = new Map();
  for (const n of candidates) {
    const b = snapSixteenthGrid(n.startBeat);
    if (b < 0 || b >= totalBeats || n.midi < 21 || n.midi > 108) continue;
    const rawDur = Math.max(0.1, Number(n.rawDur) || 0.5);
    const key = `${n.hand}:${round4(b)}:${n.midi}`;
    const prev = snappedMap.get(key);
    const vel = Math.min(1, Math.max(0.15, n.velocity));
    if (!prev || (n.melody && !prev.melody) || vel > prev.velocity) {
      snappedMap.set(key, {
        midi: n.midi,
        startBeat: round4(b),
        rawDur,
        velocity: vel,
        hand: n.hand,
        melody: Boolean(n.melody),
      });
    }
  }

  // 2. Per-onset hand/register cleanup (inversion-free, readable treble/bass ranges).
  const byBeat = new Map();
  for (const n of snappedMap.values()) {
    if (!byBeat.has(n.startBeat)) byBeat.set(n.startBeat, []);
    byBeat.get(n.startBeat).push(n);
  }

  const outGroups = [];
  for (const beat of Array.from(byBeat.keys()).sort((a, b) => a - b)) {
    const group = byBeat.get(beat);
    let rh = dedupeByMidi(group.filter((n) => n.hand === 'right'));
    let lh = dedupeByMidi(group.filter((n) => n.hand === 'left'));

    const rhMidis = new Set(rh.map((n) => n.midi));
    lh = lh.filter((n) => !rhMidis.has(n.midi));

    // Enforce max(LH) <= min(RH): move LH upper chord tones into RH if RH can hold them, else drop top LH tone.
    for (let guard = 0; guard < 30 && lh.length && rh.length; guard++) {
      const maxL = Math.max(...lh.map((n) => n.midi));
      const minR = Math.min(...rh.map((n) => n.midi));
      if (maxL <= minR) break;
      const above = lh.filter((n) => n.midi > minR).sort((a, b) => b.midi - a.midi);
      const cand = above[0];
      const rhTry = [...rh, { ...cand, hand: 'right' }];
      if (rhTry.length <= 5 && spanOfNotes(rhTry) <= 12 && !rh.some((n) => n.midi === cand.midi)) {
        lh = lh.filter((n) => n !== cand);
        rh = rhTry;
      } else {
        lh = lh.filter((n) => n !== cand);
      }
    }

    rh = trimGroupRegister(rh, 'right', 12, 5);
    lh = trimGroupRegister(lh, 'left', 12, 5);

    // Keep RH treble notes out of deep bass register unless melody; keep LH bass notes <= C5.
    lh = lh.filter((n) => n.midi <= 72);
    const movedToLh = [];
    for (const n of rh.slice()) {
      if (n.midi < melodyRegisterMin && !n.melody) {
        const restRh = rh.filter((x) => x !== n && !movedToLh.includes(x));
        const minRemR = restRh.length ? Math.min(...restRh.map((x) => x.midi)) : Infinity;
        const lhTry = [...lh, { ...n, hand: 'left' }];
        if (
          (n.midi < minRemR || !restRh.length) &&
          spanOfNotes(lhTry) <= 12 &&
          lhTry.length <= 5 &&
          (lh.length === 0 || Math.max(...lh.map((x) => x.midi)) <= n.midi)
        ) {
          rh = rh.filter((x) => x !== n);
          lh.push({ ...n, hand: 'left' });
          movedToLh.push(n);
        } else {
          rh = rh.filter((x) => x !== n);
        }
      }
    }

    // Final inversion check after low-RH moves.
    if (lh.length && rh.length) {
      const minR = Math.min(...rh.map((n) => n.midi));
      lh = lh.filter((n) => n.midi <= minR);
    }

    outGroups.push(...rh, ...lh);
  }

  // 3. Assign clean gated duration per (hand, startBeat) group, never crossing barline.
  const groupMap = new Map();
  for (const n of outGroups) {
    const key = `${n.hand}:${n.startBeat}`;
    if (!groupMap.has(key)) groupMap.set(key, []);
    groupMap.get(key).push(n);
  }
  const groupRecords = [];
  for (const group of groupMap.values()) {
    const start = group[0].startBeat;
    const barEnd = computeBarEnd(start, pickupBeats, beatsPerMeasure);
    const bases = group.map((n) => nearestInitialDuration(n.rawDur));
    // Uniform group duration: start from smallest base requested by group, then clamp to barline.
    let baseDur = Math.min(...bases);
    const chosen = fitCleanDurationBefore(start, barEnd, baseDur);
    baseDur = chosen ?? CLEAN_DURATIONS[CLEAN_DURATIONS.length - 1];
    groupRecords.push({ startBeat: start, hand: group[0].hand, duration: baseDur, notes: group });
  }

  const setGroupDuration = (rec, newDur) => {
    if (newDur === null) {
      rec.notes.length = 0;
      rec.duration = 0;
      return;
    }
    rec.duration = newDur;
    for (const n of rec.notes) n.durationBeats = newDur;
  };

  const activeGroups = () => groupRecords.filter((g) => g.notes.length > 0);

  for (let pass = 0; pass < 4; pass++) {
    // A) Same-pitch overlaps at GROUP granularity (covers both same-hand and cross-hand sameKey rules).
    for (let gPass = 0; gPass < 3; gPass++) {
      let changed = false;
      const allNotes = activeGroups().flatMap((g) => g.notes.map((n) => ({ n, g })));
      allNotes.sort((a, b) => a.n.midi - b.n.midi || a.n.startBeat - b.n.startBeat);
      const byPitch = new Map();
      for (const item of allNotes) {
        if (!byPitch.has(item.n.midi)) byPitch.set(item.n.midi, []);
        byPitch.get(item.n.midi).push(item);
      }
      for (const list of byPitch.values()) {
        for (let i = 0; i < list.length; i++) {
          const { n: a, g: ga } = list[i];
          if (!ga.notes.length) continue;
          for (let j = i + 1; j < list.length; j++) {
            const { n: b, g: gb } = list[j];
            if (!gb.notes.length) continue;
            if (gb.startBeat >= ga.startBeat + ga.duration - 1e-6) break;
            const ds = gb.startBeat - ga.startBeat;
            if (ds < 0.05) {
              // Simultaneous same pitch across different groups/hands: remove LH copy or lower velocity one.
              if (gb.hand === 'left' && ga.hand === 'right') {
                gb.notes = gb.notes.filter((x) => x.midi !== b.midi);
                changed = true;
              } else if (ga.hand === 'left' && gb.hand === 'right') {
                ga.notes = ga.notes.filter((x) => x.midi !== a.midi);
                changed = true;
                if (ga.notes.length === 0) setGroupDuration(ga, null);
                break;
              } else {
                gb.notes = gb.notes.filter((x) => x.midi !== b.midi);
                changed = true;
              }
            } else {
              const fit = fitCleanDurationBefore(ga.startBeat, gb.startBeat - 0.01, ga.duration);
              if (fit !== null && fit < ga.duration - 1e-6) {
                setGroupDuration(ga, fit);
                changed = true;
              } else {
                gb.notes = gb.notes.filter((x) => x.midi !== b.midi);
                if (gb.notes.length === 0) setGroupDuration(gb, null);
                changed = true;
              }
            }
          }
        }
      }
      if (!changed) break;
    }

    // B) Cross-beat sustain span per hand (> 10 semitones across distinct start times).
    for (const hand of ['left', 'right']) {
      const handGroups = activeGroups()
        .filter((g) => g.hand === hand)
        .sort((a, b) => a.startBeat - b.startBeat);
      const distinctBeats = handGroups.map((g) => g.startBeat);
      for (const b of distinctBeats) {
        for (let k = 0; k < 8; k++) {
          const active = handGroups.filter(
            (g) => g.notes.length > 0 && g.startBeat <= b + 1e-6 && g.startBeat + g.duration > b + 0.02,
          );
          const minStart = active.length ? Math.min(...active.map((g) => g.startBeat)) : b;
          const maxStart = active.length ? Math.max(...active.map((g) => g.startBeat)) : b;
          if (active.length < 2 || maxStart - minStart <= 0.06 + 1e-6) break;
          const allActiveNotes = active.flatMap((g) => g.notes);
          if (spanOfNotes(allActiveNotes) <= 10) break;
          const earlier = active.filter((g) => g.startBeat < b - 1e-6);
          if (!earlier.length) break;
          for (const g of earlier) {
            const fit = fitCleanDurationBefore(g.startBeat, b - 0.01, g.duration);
            setGroupDuration(g, fit);
          }
        }
      }
    }
  }

  // 4. Materialize clean notes (uniform duration inside each chord group), bar-safe, with sequential IDs.
  const finalNotes = [];
  for (const g of activeGroups().sort((a, b) => a.startBeat - b.startBeat || a.hand.localeCompare(b.hand))) {
    const dur = round4(Math.min(g.duration, totalBeats - g.startBeat - 0.01));
    for (const n of g.notes) {
      finalNotes.push({
        midi: n.midi,
        startBeat: round4(g.startBeat),
        durationBeats: dur,
        velocity: n.velocity,
        hand: g.hand,
      });
    }
  }
  finalNotes.sort((a, b) => a.startBeat - b.startBeat || a.midi - b.midi);
  finalNotes.forEach((n, idx) => {
    n.id = `n${idx}`;
  });
  return finalNotes;
}

/**
 * Positional monotonic fingering fallback that is guaranteed non-duplicate and
 * non-inverted within each simultaneous chord on a hand.
 */
export function positionalChordFingers(notes) {
  const buckets = new Map();
  for (const n of notes) {
    const key = `${n.hand}:${n.startBeat}`;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(n);
  }
  const fingers = new Map();
  for (const group of buckets.values()) {
    const sorted = group.slice().sort((a, b) => a.midi - b.midi);
    const k = sorted.length;
    sorted.forEach((n, idx) => {
      const f = n.hand === 'right' ? idx + 1 : 6 - k + idx;
      fingers.set(n.id, Math.min(5, Math.max(1, f)));
    });
  }
  return fingers;
}


import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildSync } from 'esbuild';

export async function computeCleanFingers({ notes, songMeta, rootDir }) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pianovis-clean-fingers-'));
  try {
    const entry = path.join(tmpDir, 'entry.ts');
    const bundle = path.join(tmpDir, 'bundle.mjs');
    const rootPosix = rootDir.replace(/\\/g, '/');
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
      absWorkingDir: rootDir,
      nodePaths: [path.join(rootDir, 'node_modules')],
      define: { 'import.meta.env.BASE_URL': '"/"' },
      logLevel: 'error',
    });
    const mod = await import(`file://${bundle}`);
    const prepared = notes.map((n) => ({ ...n, finger: 3 }));
    const songForPlanner = {
      ...songMeta,
      notes: mod.assignRolledVoices(prepared),
    };
    const { displaySong } = mod.TranslucentHands3D.computePlannedHands(songForPlanner, 'both');
    const plannedById = new Map(displaySong.notes.map((n) => [n.id, n]));
    const fallback = positionalChordFingers(prepared);
    const groups = new Map();
    for (const n of prepared) {
      const key = `${n.hand}:${n.startBeat}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(n);
    }
    for (const group of groups.values()) {
      const sorted = group.slice().sort((a, b) => a.midi - b.midi);
      const plannedFingers = sorted.map((n) => {
        const p = plannedById.get(n.id);
        return p && p.hand === n.hand ? p.finger : null;
      });
      let ok = plannedFingers.every((f) => Number.isInteger(f) && f >= 1 && f <= 5);
      const fSet = new Set(plannedFingers);
      if (fSet.size !== plannedFingers.length) ok = false;
      for (let k = 1; ok && k < sorted.length; k++) {
        const prevF = plannedFingers[k - 1];
        const curF = plannedFingers[k];
        if (prevF !== null && curF !== null) {
          if (group[0].hand === 'right' && curF <= prevF) ok = false;
          if (group[0].hand === 'left' && curF >= prevF) ok = false;
        }
      }
      sorted.forEach((n, idx) => {
        n.finger = ok ? plannedFingers[idx] : fallback.get(n.id) ?? 3;
      });
    }
    return prepared.map((n) => ({
      id: n.id,
      midi: n.midi,
      startBeat: n.startBeat,
      durationBeats: n.durationBeats,
      velocity: n.velocity,
      hand: n.hand,
      finger: n.finger,
    }));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}
