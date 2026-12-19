import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { build } from 'esbuild';

// Bundle the same TypeScript modules as the player, in memory and without a dev server.
const root = new URL('../', import.meta.url);
const { outputFiles } = await build({
  stdin: {
    resolveDir: fileURLToPath(root),
    contents: `
      export { SONG_CATALOG, loadSongBySlug } from './src/data/songCatalog';
      export { extractLeadMelody } from './src/utils/leadMelody';
      export { buildChordSymbolLookup } from './src/utils/chordSymbol';
      export { getBeatsPerMeasure } from './src/utils/musicTheory';
      export { PREVIEW_PACK, parseSongPreviewPack } from './src/utils/songPreviewPack';
    `,
  },
  platform: 'node', format: 'esm', bundle: true, write: false,
});
const { SONG_CATALOG, loadSongBySlug, extractLeadMelody, buildChordSymbolLookup,
  getBeatsPerMeasure, PREVIEW_PACK, parseSongPreviewPack } =
  await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));

const noteBudget = 280;
const clamp = (x) => Math.max(0, Math.min(1, x));
const inBand = (x, low, high) => Math.min(1, x / low, high / Math.max(x, high));
const byBeat = (a, b) => a.startBeat - b.startBeat;
const endOf = (note) => note.startBeat + note.durationBeats;

function lowerBound(events, beat) {
  let lo = 0, hi = events.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (events[mid].startBeat < beat) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

function within(events, start, end) {
  return events.slice(lowerBound(events, start), lowerBound(events, end));
}

function scoreMelody(melody, length, bucket) {
  const active = new Set();
  let low = 128, high = 0, motion = 0, volume = 0;
  for (let i = 0; i < melody.length; i++) {
    const n = melody[i];
    active.add(bucket(n.startBeat));
    low = Math.min(low, n.midi);
    high = Math.max(high, n.midi);
    volume += n.velocity;
    if (i) {
      const step = Math.abs(n.midi - melody[i - 1].midi);
      if (step) motion += Math.min(1, 7 / step);
    }
  }
  const density = melody.length / length;
  const presence = active.size / 8;
  const expression = 15 * presence + 10 * inBand(density, 0.8, 4.5)
    + 9 * inBand(high - low, 7, 24) + 12 * motion / melody.length + 6 * volume / melody.length;
  return { expression, density, presence };
}

function scoreHarmony(chords, bucket) {
  const names = new Set();
  const pulses = Array(8).fill(0);
  for (const chord of chords) {
    names.add(chord.symbol);
    pulses[bucket(chord.startBeat)]++;
  }
  const mean = chords.length / 8;
  const regularity = mean ? 1 - pulses.reduce((sum, n) => sum + Math.abs(n - mean), 0) / (16 * mean) : 0;
  const harmony = 11 * clamp(names.size / 3) + 9 * regularity;
  return { harmony, varied: names.size >= 3, regularity };
}

function scoreTexture(notes, start, end) {
  let left = 0, bass = 0, treble = 0;
  const a = lowerBound(notes, start), b = lowerBound(notes, end);
  for (let i = a; i < b; i++) {
    const n = notes[i];
    if (n.hand === 'left') {
      left++;
      bass += n.midi;
    } else treble += n.midi;
  }
  const right = b - a - left;
  const balance = left / (b - a);
  const separation = left && right ? clamp((treble / right - bass / left) / 12) : 0;
  return 10 * Math.min(1, balance / 0.2, (1 - balance) / 0.25) + 7 * separation;
}

function scoreWindow(song, start, end) {
  const { secondsPerBeat, totalBeats } = song;
  const length = (end - start) * secondsPerBeat;
  const melody = within(song.melody, start, end);
  if (!melody.length) return -Infinity;
  // Reward a continuous, moving tune across the phrase, not a single dense flourish.
  const bucket = (beat) => Math.floor((beat - start) * 8 / (end - start));
  const { expression, density, presence } = scoreMelody(melody, length, bucket);
  const { harmony, varied, regularity } = scoreHarmony(within(song.chords, start, end), bucket);
  const texture = scoreTexture(song.notes, start, end);
  const position = start / totalBeats;
  const fullOpening = !start && density >= 0.8 && presence >= 0.875 && varied &&
    regularity >= 0.5 && melody[0].startBeat * secondsPerBeat < 2.5;
  let prior = position >= 0.1 && position <= 0.55 ? 5 : 0;
  if (fullOpening) prior += 8;
  if (position > 0.8) prior -= 14;
  if (end / totalBeats > 0.95) prior -= 3;
  return expression + harmony + texture + prior - Math.abs(length - 42) * 0.4
    - Math.max(0, melody.length - noteBudget + 24) * 0.14;
}

function selectWindow(song) {
  const { totalBeats, secondsPerBeat, pickupBeats, beatsPerMeasure: bar } = song;
  if (totalBeats * secondsPerBeat <= 50) return [0, totalBeats];
  let best, bestScore = -Infinity;
  // The downbeat after an anacrusis is the grid origin. Also allow the pickup itself.
  const starts = pickupBeats ? [0] : [];
  for (let beat = pickupBeats; beat < totalBeats; beat += 2 * bar) starts.push(beat);
  for (const start of starts) {
    const firstBar = Math.ceil((start + 36 / secondsPerBeat - pickupBeats) / bar - 1e-9);
    for (let end = pickupBeats + firstBar * bar; end <= totalBeats; end += bar) {
      if ((end - start) * secondsPerBeat > 48 + 1e-9) break;
      const score = scoreWindow(song, start, end);
      if (score > bestScore) {
        best = [start, end];
        bestScore = score;
      }
    }
  }
  if (!best) throw new Error(`No aligned phrase for ${song.id}`);
  return best;
}

function metricWeight(beat, song) {
  const offset = beat - song.pickupBeats;
  const near = (unit) => Math.abs(offset - Math.round(offset / unit) * unit) < 0.055;
  return near(song.beatsPerMeasure) ? 1 : near(1) ? 0.65 : near(0.5) ? 0.3 : 0;
}

function selectChords(song, start, end) {
  const labels = [];
  const events = within(song.chords, start, end);
  for (let i = 0; i < 7; i++) {
    let best, bestScore = -Infinity;
    const last = labels.at(-1);
    for (const { startBeat, symbol } of events) {
      const x = (startBeat - start) / (end - start);
      if (Math.floor(7 * x) !== i || (last && (last.text === symbol || x - last.x < 0.095))) continue;
      const score = metricWeight(startBeat, song) - Math.abs(7 * x - i - 0.35)
        - symbol.length * 0.065 + (labels.some(c => c.text === symbol) ? 0 : 0.35);
      if (score > bestScore) {
        bestScore = score;
        best = { x, text: symbol };
      }
    }
    if (best) labels.push(best);
  }
  return labels;
}

// Rank attacks within each time slice, then take one per slice before filling in details.
function sampleVoice(notes, limit) {
  if (notes.length <= limit) return notes;
  if (!limit) return [];
  const buckets = Array.from({ length: Math.min(20, limit) }, () => []);
  for (const n of notes) buckets[Math.floor(n.x * buckets.length)].push(n);
  const byWeight = (a, b) => b.weight - a.weight;
  for (const bucket of buckets) bucket.sort(byWeight);
  const result = [];
  for (let rank = 0; result.length < limit; rank++) {
    const round = buckets.map(bucket => bucket[rank]).filter(Boolean);
    result.push(...round.sort(byWeight).slice(0, limit - result.length));
  }
  return result;
}

function selectNotes(song, start, end) {
  const leadById = new Map(song.melody.map(n => [n.id, n]));
  const selected = [], pitches = [];
  const left = [], inner = [];
  let lastBassBeat = -Infinity;
  for (const note of song.notes) {
    if (note.startBeat >= end) break;
    const lead = leadById.get(note.id);
    const n = lead ?? note;
    if (endOf(n) <= start) continue;
    const x = (Math.max(start, n.startBeat) - start) / (end - start);
    const w = (Math.min(end, endOf(n)) - Math.max(start, n.startBeat)) / (end - start);
    pitches.push(n.midi);
    const event = { x, w, midi: n.midi, hand: Number(n.hand === 'right'), isLead: !!lead,
      velTier: Math.round(3 * clamp((n.velocity - 0.35) / 0.6)) };
    if (lead) {
      selected.push(event);
      continue;
    }
    // Sorted low to high at each attack. Keep bass anchors and chord stacks in each time slice.
    const bass = !event.hand && lastBassBeat !== n.startBeat;
    if (bass) lastBassBeat = n.startBeat;
    event.weight = n.velocity + metricWeight(n.startBeat, song) + (bass ? 0.65 : 0)
      + (song.chordMembers.has(n.id) ? 0.42 : 0) + 0.2 * Math.min(1, n.durationBeats);
    (event.hand ? inner : left).push(event);
  }

  // A handful of fast études exceed the soft limit with the lead alone. Keep that line
  // intact and reserve a sparse rhythmic skeleton, including inner voices when present.
  const budget = Math.max(12, noteBudget - selected.length);
  const share = left.length / Math.max(1, left.length + inner.length);
  const quota = Math.round(budget * Math.min(0.8, Math.max(0.35, share)));
  const leftCount = Math.min(left.length, Math.max(quota, budget - inner.length));
  selected.push(...sampleVoice(left, leftCount), ...sampleVoice(inner, budget - leftCount));
  pitches.sort((a, b) => a - b);
  return {
    minMidi: pitches[Math.floor(pitches.length * 0.02)] - 2,
    maxMidi: pitches[Math.ceil(pitches.length * 0.98) - 1] + 2,
    notes: selected.sort((a, b) => a.x - b.x || a.midi - b.midi),
  };
}

function makePreview(source) {
  const { notes, keySignature, bpm } = source;
  const { byNoteId, combined } = buildChordSymbolLookup(notes, keySignature);
  const song = {
    ...source,
    pickupBeats: source.pickupBeats ?? 0,
    beatsPerMeasure: getBeatsPerMeasure(source.timeSignature),
    secondsPerBeat: 60 / bpm,
    melody: extractLeadMelody(source),
    chords: [...new Set(byNoteId.values()), ...combined].sort(byBeat),
    chordMembers: new Set(byNoteId.keys()),
    notes: notes.slice().sort((a, b) => byBeat(a, b) || a.midi - b.midi),
  };
  for (const chord of combined) for (const id of chord.memberIds) song.chordMembers.add(id);
  const [startBeat, endBeat] = selectWindow(song);
  return {
    id: song.id, title: song.titleZh,
    startSec: startBeat * song.secondsPerBeat, endSec: endBeat * song.secondsPerBeat,
    totalSec: song.totalBeats * song.secondsPerBeat,
    beatsPerMeasure: song.beatsPerMeasure, pickupBeats: song.pickupBeats, startBeat, endBeat,
    ...selectNotes(song, startBeat, endBeat),
    chords: selectChords(song, startBeat, endBeat),
  };
}

function encode(previews) {
  const { magic, version, headerSize, recordSize, xMax } = PREVIEW_PACK;
  const symbols = new Map();
  for (const p of previews) for (const { text } of p.chords) {
    if (!symbols.has(text)) symbols.set(text, symbols.size);
  }
  const strings = Buffer.from([...previews.map(p => p.id), ...symbols.keys()].join('\0'));
  let offset = headerSize + strings.length + recordSize * previews.length;
  const size = previews.reduce((sum, p) => sum + p.notes.length * 4 + p.chords.length * 3, offset);
  const out = Buffer.alloc(size);
  out.writeUInt32LE(magic, 0);
  out.writeUInt16LE(version, 4);
  out.writeUInt16LE(previews.length, 6);
  out.writeUInt32LE(strings.length, 8);
  strings.copy(out, headerSize);
  let index = headerSize + strings.length;
  for (const p of previews) {
    const count = p.notes.length;
    if (count > 4095) throw new Error(`Too many notes: ${p.id}`);
    for (const value of [p.startSec, p.endSec, p.totalSec, p.beatsPerMeasure,
      p.startBeat, p.endBeat, p.pickupBeats]) {
      index = out.writeFloatLE(value, index);
    }
    out[index++] = p.minMidi;
    out[index++] = p.maxMidi;
    index = out.writeUInt16LE(count | p.chords.length << 12, index);
    index = out.writeUInt32LE(offset, index);

    // Columnar deltas compress repeated rhythms. Square-root widths favor short attacks.
    let previous = 0;
    for (const [i, n] of p.notes.entries()) {
      const x = Math.round(n.x * xMax);
      const delta = x - previous;
      previous = x;
      out[offset + i] = delta & 255;
      out[offset + count + i] = delta >>> 8 | n.hand << 4 | Number(n.isLead) << 5 | n.velTier << 6;
      out[offset + 2 * count + i] = Math.max(1, Math.round(Math.sqrt(n.w) * 255));
      out[offset + 3 * count + i] = n.midi;
    }
    offset += 4 * count;
    for (const chord of p.chords) {
      out[offset++] = Math.round(chord.x * 255);
      offset = out.writeUInt16LE(symbols.get(chord.text), offset);
    }
  }
  return out;
}

const scores = new Set(readdirSync(new URL('public/scores/', root)).filter(f => f.endsWith('.json')));
const external = scores.size;
const previews = [];
for (const entry of SONG_CATALOG) {
  if (!entry.scoreUrl) {
    previews.push(makePreview(await loadSongBySlug(entry.slug)));
    continue;
  }
  if (!scores.delete(entry.scoreUrl.slice('/scores/'.length))) {
    throw new Error(`Missing or duplicate score: ${entry.scoreUrl}`);
  }
  const score = JSON.parse(readFileSync(new URL('public' + entry.scoreUrl, root), 'utf8'));
  previews.push(makePreview({ ...entry, ...score, totalBeats: score.totalBeats || entry.totalBeats,
    pickupBeats: score.pickupBeats ?? entry.pickupBeats }));
}
if (scores.size) throw new Error(`Unindexed scores: ${[...scores].join(', ')}`);
const pack = encode(previews);
const parsed = parseSongPreviewPack(pack.buffer);
const gzip = gzipSync(pack).length;
mkdirSync(new URL('public/previews/', root), { recursive: true });
writeFileSync(new URL('public/previews/song-previews.v1.bin', root), pack);
console.log(`Coverage: ${parsed.size}/${SONG_CATALOG.length} (${parsed.size - external} builtin + ${external} JSON)`);
console.log(`PVSP v1: ${pack.length} bytes, gzip: ${gzip} bytes`);
console.log(`Full songs: ${previews.filter(p => p.totalSec <= 50).length}, no recognized chords: ${previews.filter(p => !p.chords.length).length}, lead alone > ${noteBudget}: ${previews.filter(p => p.notes.filter(n => n.isLead).length > noteBudget).length}`);
for (const id of ['pop-516', 'ost-lyphard-melodie', 'mariage-damour', 'fur-elise',
  'ost-lalaland-another-day-of-sun', 'ost-cornfield-chase', 'beg-little-star', 'ost-castle-in-the-sky']) {
  const p = parsed.get(id);
  const title = previews.find(item => item.id === id).title;
  console.log(`${title} [${id}] ${p.startSec.toFixed(2)}–${p.endSec.toFixed(2)}s | ${p.chords.map(c => c.text).join(' · ') || '—'}`);
}
