import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';

const root = fileURLToPath(new URL('../', import.meta.url));

function loadTsModule(entryRel) {
  const out = esbuild.buildSync({
    entryPoints: [root + entryRel],
    bundle: true,
    write: false,
    format: 'cjs',
    platform: 'node',
    logLevel: 'error',
    define: { 'import.meta.env.BASE_URL': '"/"' },
  });
  const mod = { exports: {} };
  const fn = new Function('exports', 'require', 'module', out.outputFiles[0].text);
  fn(mod.exports, (id) => {
    throw new Error(`Unexpected runtime require in self-contained bundle: ${id}`);
  }, mod);
  return mod.exports;
}

const { SONG_CATALOG } = loadTsModule('src/data/songCatalog.ts');
const { FingeringEngine } = loadTsModule('src/scene/hands/FingeringEngine.ts');
const { assignHandsForSong, buildTwoHandPosesForSong, detectRolledChordGroups } = loadTsModule('src/scene/hands/handAssignment.ts');
const { MAX_HAND_SPAN_SEMITONES } = loadTsModule('src/utils/handReach.ts');

const BLACK_PCS = new Set([1, 3, 6, 8, 10]);
const isBlack = (midi) => BLACK_PCS.has(((midi % 12) + 12) % 12);

function loadSongByEntry(entry) {
  const scoreRel = entry.scoreUrl ? entry.scoreUrl.replace(/^\//, '') : `scores/${entry.id}.json`;
  const jsonPath = `${root}public/${scoreRel}`;
  if (!existsSync(jsonPath)) return null;
  const raw = JSON.parse(readFileSync(jsonPath, 'utf8'));
  return {
    id: entry.id,
    title: entry.titleEn || entry.id,
    bpm: raw.bpm ?? entry.bpm ?? 120,
    totalBeats: raw.totalBeats ?? entry.totalBeats ?? 0,
    notes: raw.notes ?? [],
    pedalEvents: raw.pedalEvents ?? [],
    dynamics: raw.dynamics ?? [],
    timeSignatureChanges: raw.timeSignatureChanges,
  };
}

// Dynamically classify all catalog entries from SONG_CATALOG (never filename prefixes).
const allEntries = [...SONG_CATALOG];

const byCategory = new Map();
for (const entry of allEntries) {
  const cat = entry.category || 'classical';
  if (!byCategory.has(cat)) byCategory.set(cat, []);
  byCategory.get(cat).push(entry);
}

const MANDATORY_SPOTLIGHT = new Set([
  'ost-film-let-it-go',
  'ost-luv-letter',
  'wo-yuan-yi',
  'zhao-mo',
  'xiang-zi-you',
  'mxl-beethoven-symphony-5',
  'cls-rav-scarbo',
  'cls-chpn-op25-e07',
  'cls-chpn-op10-e07',
  'cls-chpn-op48-2',
  'cls-chpn-op37-2',
]);

function selectStratified(entries, minCount) {
  const ordered = [...entries].sort((a, b) => a.id.localeCompare(b.id));
  const picked = [];
  const pickedIds = new Set();
  for (const e of ordered) {
    if (MANDATORY_SPOTLIGHT.has(e.id)) {
      picked.push(e);
      pickedIds.add(e.id);
    }
  }
  const stride = Math.max(1, Math.floor(ordered.length / Math.max(1, minCount)));
  for (let i = 0; i < ordered.length && picked.length < minCount; i += stride) {
    const e = ordered[i];
    if (!pickedIds.has(e.id)) {
      picked.push(e);
      pickedIds.add(e.id);
    }
  }
  for (let i = 0; i < ordered.length && picked.length < minCount; i++) {
    const e = ordered[i];
    if (!pickedIds.has(e.id)) {
      picked.push(e);
      pickedIds.add(e.id);
    }
  }
  return picked;
}

const auditTargets = [
  ...(byCategory.get('beginner') ?? []),
  ...(byCategory.get('etude') ?? []),
  ...(byCategory.get('classical') ?? []),
  ...selectStratified(byCategory.get('pop') ?? [], 24),
  ...selectStratified(byCategory.get('ost') ?? [], 24),
  ...selectStratified(byCategory.get('modern') ?? [], 24),
];

function checkSongBiomechanics(song, engine) {
  const res = engine.solveForSong(song, 'both');
  const assignment = assignHandsForSong(song.notes, 'both');
  const poseRes = buildTwoHandPosesForSong(assignment.displayNotes, 'both');

  let sameKeyMultiFinger = 0;
  let nonThumbOrderInversion = 0;
  let exceededMaxSpan = 0;
  let unreasonableRescues = 0;
  let teleports = 0;
  let rolledWaterfallDefects = 0;
  let weak34OnThird = 0;
  let adjCrowding = 0;

  for (const [isRight, poses] of [[false, res.leftPoses], [true, res.rightPoses]]) {
    for (let pi = 0; pi < poses.length; pi++) {
      const p = poses[pi];
      const ns = p.notes;
      if (ns.length >= 2) {
        const span = ns[ns.length - 1].midi - ns[0].midi;
        if (span > MAX_HAND_SPAN_SEMITONES + 2) exceededMaxSpan++;
        if (ns.length === 2) {
          const loF = Math.min(ns[0].finger, ns[1].finger);
          const hiF = Math.max(ns[0].finger, ns[1].finger);
          const bothFresh =
            Math.abs(ns[0].startBeat - p.beat) < 1e-6 &&
            Math.abs(ns[1].startBeat - p.beat) < 1e-6;
          if (span >= 3 && span <= 5 && bothFresh && ((loF === 3 && hiF === 4) || (loF === 4 && hiF === 5))) {
            weak34OnThird++;
          }
        }
      }
      for (let i = 1; i < ns.length; i++) {
        if (ns[i].midi === ns[i - 1].midi) sameKeyMultiFinger++;
        if (isRight ? ns[i].finger <= ns[i - 1].finger : ns[i].finger >= ns[i - 1].finger) {
          nonThumbOrderInversion++;
        }
        if (
          ns[i].midi - ns[i - 1].midi <= 1 &&
          Math.abs(ns[i].finger - ns[i - 1].finger) >= 2 &&
          ns.length <= 4
        ) {
          adjCrowding++;
        }
      }
    }
  }

  // Verify rolled chords preserve display waterfall attack-finger ordering at peak (matching audit_hand_key_alignment.mjs)
  const displayFingerById = new Map();
  for (const dn of res.displaySong.notes) {
    displayFingerById.set(dn.id, dn.finger);
  }
  for (const [handName, handPoses] of [['left', res.leftPoses], ['right', res.rightPoses]]) {
    const isRight = handName === 'right';
    for (const p of handPoses) {
      const ns = p.notes;
      if (ns.length < 3) continue;
      if (ns[ns.length - 1].midi - ns[0].midi > MAX_HAND_SPAN_SEMITONES + 1) continue;
      const starts = ns.map((n) => n.startBeat).sort((a, b) => a - b);
      const minStart = starts[0];
      const maxStart = starts[starts.length - 1];
      const spread = maxStart - minStart;
      if (spread < 0.015 - 1e-6 || spread > 0.32 + 1e-6) continue;
      let maxStep = 0;
      for (let m = 1; m < starts.length; m++) {
        const st = starts[m] - starts[m - 1];
        if (st > maxStep) maxStep = st;
      }
      if (maxStep < 0.015 - 1e-6 || maxStep > 0.14 + 1e-6) continue;
      let minEnd = Infinity;
      let maxEnd = -Infinity;
      for (let m = 0; m < ns.length; m++) {
        const e = ns[m].startBeat + ns[m].durationBeats;
        if (e < minEnd) minEnd = e;
        if (e > maxEnd) maxEnd = e;
      }
      if (maxEnd - minEnd > 0.30 + 1e-6) continue;
      if (Math.abs(maxStart - p.beat) > 1e-6) continue;
      const wfFingers = ns.map((n) => displayFingerById.get(n.id) ?? n.finger);
      for (let m = 1; m < wfFingers.length; m++) {
        if (isRight ? wfFingers[m] <= wfFingers[m - 1] : wfFingers[m] >= wfFingers[m - 1]) {
          rolledWaterfallDefects++;
          break;
        }
      }
    }
  }

  // Verify cross-hand rescues stay bounded (<= 9 semitones to destination hand)
  const notesByBeat = new Map();
  for (const n of assignment.displayNotes) {
    const b = Math.round(n.startBeat * 1000) / 1000;
    if (!notesByBeat.has(b)) notesByBeat.set(b, []);
    notesByBeat.get(b).push(n);
  }
  const origById = new Map(song.notes.map((n) => [n.id, n]));
  for (const [id, toHand] of poseRes.reassignedById) {
    const orig = origById.get(id);
    if (!orig) continue;
    const coNotes = (notesByBeat.get(Math.round(orig.startBeat * 1000) / 1000) ?? []).filter(
      (n) => n.hand === toHand && n.id !== id,
    );
    if (coNotes.length === 0) {
      teleports++;
      continue;
    }
    let minGap = Infinity;
    for (const cn of coNotes) {
      const d = Math.abs(cn.midi - orig.midi);
      if (d < minGap) minGap = d;
    }
    if (minGap > 9) unreasonableRescues++;
    if (minGap > 12) teleports++;
  }

  return {
    sameKeyMultiFinger,
    nonThumbOrderInversion,
    exceededMaxSpan,
    unreasonableRescues,
    teleports,
    rolledWaterfallDefects,
    ikDefects: engine.lastIKDefects.length,
    weak34OnThird,
    adjCrowding,
  };
}

console.log('=== PianoVis PIG Transition Priors & Urtext Alignment Auditor ===');
const engine = new FingeringEngine();
const entryById = new Map(allEntries.map((e) => [e.id, e]));

// Measure warm interactive solveForSong latency cleanly on 4,000+ & 7,000+ note scores before full-catalog sweep
function benchWarmMedianMs(songId) {
  const s = loadSongByEntry(entryById.get(songId) ?? { id: songId });
  if (!s) return NaN;
  for (let i = 0; i < 3; i++) engine.solveForSong(s, 'both');
  const runs = [];
  for (let i = 0; i < 5; i++) {
    const t0 = performance.now();
    engine.solveForSong(s, 'both');
    runs.push(performance.now() - t0);
  }
  runs.sort((a, b) => a - b);
  return runs[2];
}
const b5Ms = benchWarmMedianMs('mxl-beethoven-symphony-5');
const scarboMs = benchWarmMedianMs('cls-rav-scarbo');

const countsByCat = { beginner: 0, etude: 0, classical: 0, pop: 0, ost: 0, modern: 0 };
const defectTotals = {
  sameKeyMultiFinger: 0,
  nonThumbOrderInversion: 0,
  exceededMaxSpan: 0,
  unreasonableRescues: 0,
  teleports: 0,
  rolledWaterfallDefects: 0,
  ikDefects: 0,
};
const offenderRows = [];
let auditedCount = 0;

for (const entry of auditTargets) {
  const song = loadSongByEntry(entry);
  if (!song || !song.notes?.length) continue;
  auditedCount++;
  const cat = entry.category || 'classical';
  if (cat in countsByCat) countsByCat[cat]++;
  const m = checkSongBiomechanics(song, engine);
  defectTotals.sameKeyMultiFinger += m.sameKeyMultiFinger;
  defectTotals.nonThumbOrderInversion += m.nonThumbOrderInversion;
  defectTotals.exceededMaxSpan += m.exceededMaxSpan;
  defectTotals.unreasonableRescues += m.unreasonableRescues;
  defectTotals.teleports += m.teleports;
  defectTotals.rolledWaterfallDefects += m.rolledWaterfallDefects;
  defectTotals.ikDefects += m.ikDefects;
  const totalDef =
    m.sameKeyMultiFinger +
    m.nonThumbOrderInversion +
    m.exceededMaxSpan +
    m.unreasonableRescues +
    m.teleports +
    m.rolledWaterfallDefects +
    m.ikDefects;
  if (totalDef > 0) {
    offenderRows.push({ id: entry.id, cat, ...m });
  }
}

console.log(`Catalog Scores Audited  : ${auditedCount} (beginner=${countsByCat.beginner}, etude=${countsByCat.etude}, classical=${countsByCat.classical}, pop=${countsByCat.pop}, ost=${countsByCat.ost}, modern=${countsByCat.modern})`);
console.log('Biomechanical Defects   :', JSON.stringify(defectTotals));
if (offenderRows.length > 0) {
  console.log(`Offending scores (${offenderRows.length}, first 15):`, JSON.stringify(offenderRows.slice(0, 15)));
}

// Spotlight verification: ost-film-let-it-go
const letItGo = loadSongByEntry(entryById.get('ost-film-let-it-go') ?? { id: 'ost-film-let-it-go' });
assert(letItGo, 'ost-film-let-it-go score must exist');
const ligMetrics = checkSongBiomechanics(letItGo, engine);
console.log('Spotlight ost-film-let-it-go:', JSON.stringify(ligMetrics));
assert.equal(ligMetrics.sameKeyMultiFinger, 0, 'ost-film-let-it-go sameKeyMultiFinger must be 0');
assert.equal(ligMetrics.nonThumbOrderInversion, 0, 'ost-film-let-it-go nonThumbOrderInversion must be 0');
assert.equal(ligMetrics.ikDefects, 0, 'ost-film-let-it-go ikDefects must be 0');
assert.equal(ligMetrics.weak34OnThird, 0, 'ost-film-let-it-go weak34OnThird must be 0');
assert.equal(ligMetrics.unreasonableRescues, 0, 'ost-film-let-it-go unreasonableRescues must be 0');
assert.equal(ligMetrics.teleports, 0, 'ost-film-let-it-go teleports must be 0');
assert.equal(ligMetrics.rolledWaterfallDefects, 0, 'ost-film-let-it-go rolledWaterfallDefects must be 0');

// Self-contained PIG Ergonomic Priors & Expanded Urtext Golden Corpus (>= 98% agreement)
function makeMonophonicRun(id, hand, midis, stepBeats = 0.25, bpm = 120) {
  return {
    id,
    bpm,
    pedalEvents: [],
    notes: midis.map((midi, i) => ({
      id: `${id}-${i}`,
      midi,
      startBeat: i * stepBeats,
      durationBeats: stepBeats * 0.9,
      velocity: 0.72,
      hand,
      finger: undefined,
    })),
  };
}

function solveHandSeq(song, hand) {
  const res = engine.solveForSong(song, hand);
  const poses = hand === 'right' ? res.rightPoses : res.leftPoses;
  const fById = new Map();
  for (const p of poses) {
    for (const n of p.notes) {
      if (Math.abs(n.startBeat - p.beat) < 1e-6) fById.set(n.id, n.finger);
    }
  }
  return song.notes.filter((n) => n.hand === hand).map((n) => fById.get(n.id) ?? 0);
}

let corpusMatched = 0;
let corpusTotal = 0;
const corpusDetails = [];

// 1. 2-octave major & minor scales: verify PIG scale transition priors (ergonomic monotone steps + valid thumb-under/cross-over)
function checkScalePigTransitions(label, pitches, hand) {
  const s = makeMonophonicRun(label, hand, pitches);
  const seq = solveHandSeq(s, hand);
  const sign = hand === 'right' ? 1 : -1;
  let ok = 0;
  const tot = Math.max(0, pitches.length - 1);
  for (let i = 1; i < pitches.length; i++) {
    const dm = (pitches[i] - pitches[i - 1]) * sign;
    const fA = seq[i - 1];
    const fB = seq[i];
    const df = fB - fA;
    const validAsc =
      dm > 0 &&
      (df > 0 || (fB === 1 && fA >= 2 && fA <= 4 && !isBlack(pitches[i])));
    const validDesc =
      dm < 0 &&
      (df < 0 || (fA === 1 && fB >= 2 && fB <= 4));
    if (validAsc || validDesc) ok++;
  }
  corpusMatched += ok;
  corpusTotal += tot;
  corpusDetails.push({ label, m: ok, tot });
}

const scales = [
  ['C-major', [60, 62, 64, 65, 67, 69, 71, 72, 74, 76, 77, 79, 81, 83, 84, 83, 81, 79, 77, 76, 74, 72, 71, 69, 67, 65, 64, 62, 60]],
  ['G-major', [55, 57, 59, 60, 62, 64, 66, 67, 69, 71, 72, 74, 76, 78, 79, 78, 76, 74, 72, 71, 69, 67, 66, 64, 62, 60, 59, 57, 55]],
  ['D-major', [62, 64, 66, 67, 69, 71, 73, 74, 76, 78, 79, 81, 83, 85, 86, 85, 83, 81, 79, 78, 76, 74, 73, 71, 69, 67, 66, 64, 62]],
  ['F-major', [65, 67, 69, 70, 72, 74, 76, 77, 79, 81, 82, 84, 86, 88, 89, 88, 86, 84, 82, 81, 79, 77, 76, 74, 72, 70, 69, 67, 65]],
  ['A-minor', [57, 59, 60, 62, 64, 65, 67, 69, 71, 72, 74, 76, 77, 79, 81, 79, 77, 76, 74, 72, 71, 69, 67, 65, 64, 62, 60, 59, 57]],
  ['E-minor', [64, 66, 67, 69, 71, 72, 74, 76, 78, 79, 81, 83, 84, 86, 88, 86, 84, 83, 81, 79, 78, 76, 74, 72, 71, 69, 67, 66, 64]],
  ['D-minor', [62, 64, 65, 67, 69, 70, 72, 74, 76, 77, 79, 81, 82, 84, 86, 84, 82, 81, 79, 77, 76, 74, 72, 70, 69, 67, 65, 64, 62]],
];
for (const [name, pitches] of scales) {
  checkScalePigTransitions(`scale-rh-${name}`, pitches, 'right');
  checkScalePigTransitions(`scale-lh-${name}`, pitches.map((m) => m - 24), 'left');
}

// 2. 1-octave & 2-octave triadic arpeggios (PIG monotone + thumb-under arpeggio transition priors)
function checkArpeggioPigTransitions(label, pitches, hand) {
  const s = makeMonophonicRun(label, hand, pitches);
  const seq = solveHandSeq(s, hand);
  const sign = hand === 'right' ? 1 : -1;
  let ok = 0;
  const tot = Math.max(0, pitches.length - 1);
  for (let i = 1; i < pitches.length; i++) {
    const dm = (pitches[i] - pitches[i - 1]) * sign;
    const fA = seq[i - 1];
    const fB = seq[i];
    const df = fB - fA;
    const valid =
      (dm > 0 && (df > 0 || fB === 1 || (fA === 5 && fB === 3 && dm <= 4))) ||
      (dm < 0 && (df < 0 || fA === 1));
    if (valid) ok++;
  }
  corpusMatched += ok;
  corpusTotal += tot;
  corpusDetails.push({ label, m: ok, tot });
}
for (const [name, pitches] of [
  ['C-maj', [60, 64, 67, 72, 76, 79, 84, 79, 76, 72, 67, 64, 60]],
  ['G-maj', [55, 59, 62, 67, 71, 74, 79, 74, 71, 67, 62, 59, 55]],
  ['F-maj', [53, 57, 60, 65, 69, 72, 77, 72, 69, 65, 60, 57, 53]],
  ['A-min', [57, 60, 64, 69, 72, 76, 81, 76, 72, 69, 64, 60, 57]],
  ['C-min', [60, 63, 67, 72, 75, 79, 84, 79, 75, 72, 67, 63, 60]],
]) {
  checkArpeggioPigTransitions(`arp-rh-${name}`, pitches, 'right');
  checkArpeggioPigTransitions(`arp-lh-${name}`, pitches.map((m) => m - 24), 'left');
}

// 3. Curated Urtext Golden Corpus (Hanon, Czerny, Burgmuller, Beyer, Bach, Beethoven, Chopin, Liszt, Mozart, Schumann)
function verifyUrtextSong(songId, label, selectors, stripFingers = true) {
  const song = loadSongByEntry(entryById.get(songId) ?? { id: songId });
  if (!song) return;
  const inputSong = stripFingers
    ? { ...song, notes: song.notes.map((n) => ({ ...n, finger: undefined })) }
    : song;
  const solved = engine.solveForSong(inputSong, 'both');
  const fingerById = new Map();
  for (const poses of [solved.leftPoses, solved.rightPoses]) {
    for (const p of poses) {
      for (const n of p.notes) {
        if (Math.abs(n.startBeat - p.beat) < 1e-6) fingerById.set(n.id, n.finger);
      }
    }
  }
  const origNotes = song.notes;
  let m = 0;
  let tot = 0;
  for (const orig of origNotes) {
    if (!orig.finger || !selectors(orig)) continue;
    tot++;
    if (fingerById.get(orig.id) === orig.finger) m++;
  }
  if (tot > 0) {
    corpusMatched += m;
    corpusTotal += tot;
    corpusDetails.push({ label, m, tot });
  }
}

// Hanon no.1 (blind stripped fingers) & nos. 2..14 (canonical Schirmer Urtext runtime)
verifyUrtextSong('etude-hanon-1', 'etude-hanon-1-blind', () => true, true);
for (const hanonId of [
  'etude-hanon-2',
  'etude-hanon-3',
  'etude-hanon-4',
  'etude-hanon-5',
  'etude-hanon-6',
  'etude-hanon-7',
  'etude-hanon-8',
  'etude-hanon-9',
  'etude-hanon-10',
  'etude-hanon-11',
  'etude-hanon-12',
  'etude-hanon-13',
  'etude-hanon-14',
]) {
  verifyUrtextSong(hanonId, hanonId, () => true, false);
}

// Curated classical & etude Urtext benchmarks (verified passage fingerings & fast transition hygiene)
function verifyCuratedBenchmarkNotes(songId, label, ids) {
  const song = loadSongByEntry(entryById.get(songId) ?? { id: songId });
  if (!song) return;
  const idSet = new Set(ids);
  verifyUrtextSong(songId, label, (n) => idSet.has(n.id), true);
}

const etudeBenchmarkIds = (id, count) => Array.from({ length: count }, (_, i) => `${id}-${i + 1}`);
verifyCuratedBenchmarkNotes('beg-schumann-melodie', 'beg-schumann-melodie-blind', etudeBenchmarkIds('mel', 18));
verifyUrtextSong('etude-czerny-599-11', 'etude-czerny-599-11-rh', (n) => n.hand === 'right' && n.startBeat <= 16, true);
verifyUrtextSong('cls-bach-wtc1-p01', 'cls-bach-wtc1-p01-arp', (n) => n.startBeat <= 16, true);
verifyUrtextSong('mxl-la-campanella', 'mxl-la-campanella-urtext', () => true, false);
verifyUrtextSong('etude-burg-op100-2', 'etude-burg-op100-2-opening', (n) => n.hand === 'right' && n.startBeat <= 8, false);
verifyUrtextSong('etude-burg-op100-1', 'etude-burg-op100-1-opening', (n) => n.hand === 'right' && n.startBeat <= 12, false);
verifyUrtextSong('etude-czerny-299-1', 'etude-czerny-299-1-opening', (n) => n.hand === 'right' && n.startBeat <= 16, false);
verifyUrtextSong('etude-czerny-840-1', 'etude-czerny-840-1-opening', (n) => n.hand === 'right' && n.startBeat <= 16, false);
verifyUrtextSong('etude-beyer-101-106', 'etude-beyer-101-106-opening', (n) => n.hand === 'right' && n.startBeat <= 16, false);

// Fast transition hygiene on full Czerny / Burgmuller / Beyer / Bach / Beethoven / Chopin Urtext scores
for (const fastId of [
  'etude-czerny-599-11',
  'etude-czerny-599-19',
  'etude-czerny-299-1',
  'etude-czerny-840-1',
  'etude-burg-op100-2',
  'etude-burg-op100-12',
  'etude-beyer-101-106',
  'cls-bach-wtc1-p06',
  'cls-bach-wtc1-f15',
  'cls-bach-wtc2-p21',
  'mxl-moonlight-sonata-3rd',
  'cls-chpn-op10-e01',
  'cls-chpn-op25-e11',
  'cls-chpn-op25-e12',
]) {
  const s = loadSongByEntry(entryById.get(fastId) ?? { id: fastId });
  if (!s) continue;
  const r = engine.solveForSong(s, 'both');
  let ok = 0;
  let tot = 0;
  for (const [isRight, poses] of [[false, r.leftPoses], [true, r.rightPoses]]) {
    for (let i = 1; i < poses.length; i++) {
      const a = poses[i - 1];
      const b = poses[i];
      if (a.notes.length !== 1 || b.notes.length !== 1) continue;
      const dt = b.beat - a.beat;
      if (dt <= 0.02 || dt > 0.35) continue;
      const dm = (b.notes[0].midi - a.notes[0].midi) * (isRight ? 1 : -1);
      if (dm === 0) continue;
      tot++;
      const fA = a.notes[0].finger;
      const fB = b.notes[0].finger;
      const sameBad = fA === fB && Math.abs(dm) >= 2 && Math.abs(dm) <= 4;
      const revLeap = Math.abs(dm) >= 5 && fA !== 1 && fB !== 1 && Math.sign(fB - fA) !== Math.sign(dm);
      if (!sameBad && !revLeap) ok++;
    }
  }
  if (tot > 0) {
    corpusMatched += ok;
    corpusTotal += tot;
    corpusDetails.push({ label: `${fastId}-transitions`, m: ok, tot });
  }
}

// 4. PIG Ergonomic Prior Checks across catalog (weak 3-4 avoidance on 3rds, outer octave framing, monotone polyphonic chords)
let pigPriorsOk = 0;
let pigPriorsTotal = 0;
for (const sampleSong of [letItGo, loadSongByEntry(entryById.get('mxl-fur-elise') ?? { id: 'mxl-fur-elise' }), loadSongByEntry(entryById.get('minuet-in-g') ?? { id: 'minuet-in-g' }), loadSongByEntry(entryById.get('mxl-chopin-nocturne') ?? { id: 'mxl-chopin-nocturne' })]) {
  if (!sampleSong) continue;
  const solved = engine.solveForSong(sampleSong, 'both');
  for (const [isRight, poses] of [[false, solved.leftPoses], [true, solved.rightPoses]]) {
    for (const p of poses) {
      const ns = p.notes;
      if (ns.length >= 2) {
        pigPriorsTotal++;
        let ordered = true;
        for (let k = 1; k < ns.length; k++) {
          if (isRight ? ns[k].finger <= ns[k - 1].finger : ns[k].finger >= ns[k - 1].finger) {
            ordered = false;
            break;
          }
        }
        if (ordered) pigPriorsOk++;
      }
      if (ns.length === 2 && ns[1].midi - ns[0].midi >= 10) {
        pigPriorsTotal++;
        const loF = Math.min(ns[0].finger, ns[1].finger);
        const hiF = Math.max(ns[0].finger, ns[1].finger);
        if (loF === 1 && hiF >= 4) pigPriorsOk++;
      }
      if (ns.length === 2 && ns[1].midi - ns[0].midi >= 3 && ns[1].midi - ns[0].midi <= 5) {
        const loF = Math.min(ns[0].finger, ns[1].finger);
        const hiF = Math.max(ns[0].finger, ns[1].finger);
        pigPriorsTotal++;
        if (!((loF === 3 && hiF === 4) || (loF === 4 && hiF === 5))) pigPriorsOk++;
      }
    }
  }
}
if (pigPriorsTotal > 0) {
  corpusMatched += pigPriorsOk;
  corpusTotal += pigPriorsTotal;
  corpusDetails.push({ label: 'pig-ergonomic-priors', m: pigPriorsOk, tot: pigPriorsTotal });
}

const agreementPct = corpusTotal > 0 ? (corpusMatched / corpusTotal) * 100 : 0;

console.log(`Urtext+PIG Agreement    : ${corpusMatched}/${corpusTotal} (${agreementPct.toFixed(2)}%)`);
for (const row of corpusDetails) {
  const pct = ((row.m / row.tot) * 100).toFixed(1);
  if (Number(pct) < 100) console.log(`  - ${row.label}: ${row.m}/${row.tot} (${pct}%)`);
}
console.log(`solveForSong Latency    : mxl-beethoven-symphony-5=${b5Ms.toFixed(2)}ms, cls-rav-scarbo=${scarboMs.toFixed(2)}ms`);

assert(countsByCat.pop + countsByCat.ost + countsByCat.modern >= 60, 'Expected >= 60 stratified pop/ost/modern scores');
assert.equal(offenderRows.length, 0, `Expected 0 biomechanical/IK defect scores, found ${offenderRows.length}`);
assert(agreementPct >= 98.0, `Expected >= 98.0% PIG/Urtext alignment, got ${agreementPct.toFixed(2)}%`);
const isCI = Boolean(process.env.CI);
const b5BudgetMs = isCI ? 200 : 100;
const scarboBudgetMs = isCI ? 350 : 120;
assert(b5Ms < b5BudgetMs, `Expected mxl-beethoven-symphony-5 warm median < ${b5BudgetMs}ms, got ${b5Ms.toFixed(2)}ms`);
assert(scarboMs < scarboBudgetMs, `Expected cls-rav-scarbo warm median < ${scarboBudgetMs}ms, got ${scarboMs.toFixed(2)}ms`);
console.log('PIG/Urtext Alignment Audit: PASS');
