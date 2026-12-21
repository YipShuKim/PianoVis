/**
 * Static QA guard for PianoVis catalog integrity, docs counts, metadata, boilerplate copy, and song previews.
 * Usage:
 *   npm run qa:check
 *   node scripts/qa_check.mjs --strict-copy   # fail on boilerplate hits too
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  BUILTIN_PREVIEWS_FILE,
  PREVIEW_ASSET,
  packSongPreviews,
  readBuiltinPreviews,
  readScorePreview,
  validatePreviewField,
} from './pack_song_previews.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const STRICT_COPY = process.argv.includes('--strict-copy');
const BUILTIN_COUNT = 5;

const errors = [];
const warnings = [];

function readText(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}

function listFiles(relDir, filterFn) {
  const full = path.join(ROOT, relDir);
  if (!fs.existsSync(full)) return [];
  return fs
    .readdirSync(full)
    .filter(filterFn)
    .sort()
    .map((f) => path.join(relDir, f));
}

// 1. Score JSON files vs catalog entries
const scoreFiles = listFiles('public/scores', (f) => f.endsWith('.json'));
const scoreIds = new Set(scoreFiles.map((f) => path.basename(f, '.json')));

const catalogFiles = listFiles('src/data/catalog', (f) => f.endsWith('.ts'));
const catalogIds = [];
const scoreUrls = [];
const scoreIdToCategory = new Map();
for (const rel of catalogFiles) {
  const src = readText(rel);
  for (const m of src.matchAll(/\bid:\s*['"]([^'"]+)['"]/g)) catalogIds.push(m[1]);
  for (const m of src.matchAll(/scoreUrl:\s*['"]\/scores\/([^'"]+)\.json['"]/g)) scoreUrls.push(m[1]);
  for (const block of src.split(/(?=\{\s*\r?\n\s*id:)/)) {
    const idM = block.match(/\bid:\s*['"]([^'"]+)['"]/);
    const catM = block.match(/\bcategory:\s*['"]([^'"]+)['"]/);
    const urlM = block.match(/scoreUrl:\s*['"]\/scores\/([^'"]+)\.json['"]/);
    if (catM && (urlM || idM)) {
      scoreIdToCategory.set((urlM ?? idM)[1], catM[1]);
    }
  }
}
const dupCatalogIds = catalogIds.filter((id, i) => catalogIds.indexOf(id) !== i);
if (dupCatalogIds.length > 0) {
  errors.push(`Duplicate catalog ids: ${dupCatalogIds.slice(0, 10).join(', ')}`);
}
const missingScoreFiles = scoreUrls.filter((id) => !scoreIds.has(id));
if (missingScoreFiles.length > 0) {
  errors.push(`Catalog references missing score JSONs: ${missingScoreFiles.slice(0, 10).join(', ')}`);
}
const expectedTotal = BUILTIN_COUNT + scoreFiles.length;
if (catalogIds.length !== scoreFiles.length) {
  errors.push(`Catalog external count (${catalogIds.length}) != public/scores/*.json (${scoreFiles.length})`);
}
if (scoreIdToCategory.size !== scoreFiles.length) {
  errors.push(`Catalog category map (${scoreIdToCategory.size}) != public/scores/*.json (${scoreFiles.length})`);
}

const VALID_CATEGORIES = new Set(['beginner', 'etude', 'classical', 'modern', 'ost', 'pop']);
const invalidCategories = [...scoreIdToCategory.entries()].filter(([, cat]) => !VALID_CATEGORIES.has(cat));
if (invalidCategories.length > 0) {
  errors.push(`Invalid categories: ${invalidCategories.slice(0, 10).map(([id, cat]) => `${id}=${cat}`).join(', ')}`);
}

// 2. SONG_SLUGS uniqueness & completeness
const slugSrc = readText('src/data/songSlugs.ts');
const slugEntries = [...slugSrc.matchAll(/['"]([^'"]+)['"]\s*:\s*['"]([^'"]+)['"]/g)];
const slugToIds = new Map();
const idToSlug = new Map();
for (const [, id, slug] of slugEntries) {
  idToSlug.set(id, slug);
  if (!slugToIds.has(slug)) slugToIds.set(slug, []);
  slugToIds.get(slug).push(id);
}
const dupSlugs = [...slugToIds.entries()].filter(([, ids]) => ids.length > 1);
if (dupSlugs.length > 0) {
  errors.push(`Duplicate slugs: ${dupSlugs.slice(0, 10).map(([s, ids]) => `${s}(${ids.join(',')})`).join(', ')}`);
}
const missingSlugs = catalogIds.filter((id) => !idToSlug.has(id));
if (missingSlugs.length > 0) {
  errors.push(`Missing slugs for ${missingSlugs.length} songs: ${missingSlugs.slice(0, 10).join(', ')}`);
}

// 3. Docs total count alignment
const readme = readText('README.md');
const sources = readText('docs/SCORE_SOURCES.md');
if (!readme.includes(`${expectedTotal} 首`) || !readme.includes(`${scoreFiles.length} 个`)) {
  errors.push(`README.md counts out of date (expected total ${expectedTotal} / external ${scoreFiles.length})`);
}
if (!sources.includes(`${expectedTotal} 首`) || !sources.includes(`${scoreFiles.length} 份`)) {
  errors.push(`docs/SCORE_SOURCES.md counts out of date (expected total ${expectedTotal} / external ${scoreFiles.length})`);
}

// 4. English metadata coverage check (spot major gaps)
const enFiles = listFiles('src/data', (f) => /^songMetaEn.*\.ts$/.test(f) && !/(Loader|Types)\.ts$/.test(f));
const enIds = new Set();
for (const rel of enFiles) {
  const src = readText(rel);
  for (const m of src.matchAll(/^\s*['"]([a-z0-9-]+)['"]\s*:\s*\{/gm)) enIds.add(m[1]);
}
const missingEn = catalogIds.filter((id) => !enIds.has(id));
if (missingEn.length > 10) {
  errors.push(`Missing English metadata for ${missingEn.length} songs: ${missingEn.slice(0, 10).join(', ')}`);
} else if (missingEn.length > 0) {
  warnings.push(`Missing English metadata for ${missingEn.length} songs: ${missingEn.join(', ')}`);
}

// 5. Known opus mismatch guard (cls-br-rhap / cls-br-im2)
const detailFiles = listFiles('src/data', (f) => /^songDetails.*\.ts$/.test(f));
const allDetailsSrc = detailFiles.map((f) => readText(f)).join('\n');
const rhapBlock = allDetailsSrc.match(/['"]cls-br-rhap['"]\s*:\s*\{[\s\S]{0,1200}?\n  \},/);
if (rhapBlock && /Op\.?\s*79\s*No\.?\s*2/i.test(rhapBlock[0])) {
  warnings.push('cls-br-rhap detail block still mentions Op.79 No.2 (title is Op.119 No.4)');
}
const im2Block = allDetailsSrc.match(/['"]cls-br-im2['"]\s*:\s*\{[\s\S]{0,1200}?\n  \},/);
if (im2Block && /Op\.?\s*118\s*No\.?\s*2/i.test(im2Block[0])) {
  warnings.push('cls-br-im2 detail block still mentions Op.118 No.2 (title is Op.116 No.2)');
}

// 6. Boilerplate copy check
const BANNED_COPY = [
  '旋律动人，情感层次鲜明',
  '旋律细腻动人，情感层次丰富',
  '呈现饱满声部层次与动人旋律',
  '呈现细腻声部层次与动人旋律',
  '经过动态音高序分手动校与人体工学指法优化',
  '左右手声部清晰不打架',
  '左右手清晰不倒置',
  '适合流畅视奏与情感表达',
  '采用非倒置双轨重排与人体工学指法',
  '打开即弹',
  '打开即可流畅演奏',
  '源自 piano-midi.de',
  '本版本整理自公共领域',
  '本版本源自公开钢琴谱库',
  '已重新规范左右手分配',
  '并已清理开头空白小节',
  '保留完整双轨声部与',
  '保留了演奏级力度起伏与真实 CC64',
];
const copyCorpus = [...detailFiles, ...catalogFiles].map((f) => readText(f)).join('\n');
let totalHits = 0;
for (const phrase of BANNED_COPY) {
  const count = copyCorpus.split(phrase).length - 1;
  if (count > 0) {
    totalHits += count;
    const msg = `Boilerplate phrase "${phrase}": ${count}x`;
    if (STRICT_COPY) errors.push(msg);
    else warnings.push(msg);
  }
}

// 7. Per-song homepage previews; the PVSP pack itself is built by Vite and stays out of Git.
const previewFields = [];
const previewErrors = [];
for (const rel of scoreFiles) {
  try {
    const field = readScorePreview(path.join(ROOT, rel));
    validatePreviewField(field, rel);
    previewFields.push(field);
  } catch (error) {
    previewErrors.push(error.message);
  }
}
let builtinPreviews = {};
try {
  builtinPreviews = readBuiltinPreviews();
} catch (error) {
  previewErrors.push(`${path.relative(ROOT, BUILTIN_PREVIEWS_FILE)}: ${error.message}`);
}
for (const [id, field] of Object.entries(builtinPreviews)) {
  try {
    validatePreviewField(field, `builtin ${id}`);
    previewFields.push(field);
  } catch (error) {
    previewErrors.push(error.message);
  }
}
if (Object.keys(builtinPreviews).length !== BUILTIN_COUNT) {
  previewErrors.push(`Expected ${BUILTIN_COUNT} built-in previews, found ${Object.keys(builtinPreviews).length}`);
}
const previewIds = new Set(previewFields.map((f) => f?.id));
const missingPreviewIds = catalogIds.filter((id) => !previewIds.has(id));
if (missingPreviewIds.length > 0) {
  previewErrors.push(`Catalog songs without a preview: ${missingPreviewIds.slice(0, 10).join(', ')}`);
}
let packBytes = 0;
if (previewErrors.length === 0) {
  try {
    packBytes = packSongPreviews(previewFields).length;
  } catch (error) {
    previewErrors.push(error.message);
  }
}
if (previewErrors.length > 0) {
  errors.push(
    `${previewErrors.length} preview problem(s), run "npm run generate:previews -- --song <id>": ` +
      previewErrors.slice(0, 5).join('; '),
  );
}
const packRel = `public/${PREVIEW_ASSET}`;
try {
  if (execFileSync('git', ['ls-files', '--', packRel], { cwd: ROOT, encoding: 'utf8' }).trim()) {
    errors.push(`${packRel} is generated at build time and must not be tracked by Git (git rm --cached ${packRel})`);
  }
} catch {
  warnings.push(`git unavailable; skipped the tracked ${packRel} check`);
}

// 8. Same-key conflict guard across all external score JSON files.
const SIMUL_BEAT_EPS = 0.05;
const OVERLAP_BEAT_EPS = 1e-6;
let dupSameHandSameKey = 0;
let simulCrossHandSameKey = 0;
let overlapCrossHandSameKey = 0;
const conflictSamples = [];

for (const rel of scoreFiles) {
  let scoreData;
  try {
    scoreData = JSON.parse(readText(rel));
  } catch {
    continue;
  }
  const byMidi = new Map();
  for (const n of scoreData.notes || []) {
    let arr = byMidi.get(n.midi);
    if (!arr) {
      arr = [];
      byMidi.set(n.midi, arr);
    }
    arr.push(n);
  }
  let fileDup = 0;
  let fileSimul = 0;
  let fileOverlap = 0;
  for (const [midi, list] of byMidi.entries()) {
    list.sort((a, b) => a.startBeat - b.startBeat || (a.hand < b.hand ? -1 : a.hand > b.hand ? 1 : 0));
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j];
        const ds = b.startBeat - a.startBeat;
        if (a.hand === b.hand) {
          if (ds < SIMUL_BEAT_EPS) {
            fileDup++;
            if (conflictSamples.length < 10) {
              conflictSamples.push(`${rel} dup(${a.hand}) midi=${midi} b=${a.startBeat}/${b.startBeat}`);
            }
          } else if (ds > 20) {
            break;
          }
        } else if (ds < SIMUL_BEAT_EPS) {
          fileSimul++;
          if (conflictSamples.length < 10) {
            conflictSamples.push(`${rel} simul(${a.hand}/${b.hand}) midi=${midi} b=${a.startBeat}/${b.startBeat}`);
          }
        } else if (a.startBeat + a.durationBeats > b.startBeat + OVERLAP_BEAT_EPS) {
          fileOverlap++;
          if (conflictSamples.length < 10) {
            conflictSamples.push(
              `${rel} overlap(${a.hand}->${b.hand}) midi=${midi} ${a.startBeat}+${a.durationBeats}>${b.startBeat}`,
            );
          }
        } else if (ds > 20) {
          break;
        }
      }
    }
  }
  dupSameHandSameKey += fileDup;
  simulCrossHandSameKey += fileSimul;
  overlapCrossHandSameKey += fileOverlap;
}

if (dupSameHandSameKey > 0 || simulCrossHandSameKey > 0 || overlapCrossHandSameKey > 0) {
  errors.push(
    `Score same-key conflicts detected: dupSameHandSameKey=${dupSameHandSameKey}, ` +
      `simulCrossHandSameKey=${simulCrossHandSameKey}, overlapCrossHandSameKey=${overlapCrossHandSameKey}` +
      (conflictSamples.length ? ` | samples: ${conflictSamples.join('; ')}` : ''),
  );
}

// 9. Permanent hand-split & phrasing blind-spot scans on pop/modern/ost/beg scores (non-blocking WARN summary).
let swappedHandInversionSongs = 0;
const swappedSamples = [];
let midArpeggioHandFlipNotes = 0;
const flipSamples = [];
let barPhaseMismatchSongs = 0;
const phaseSamples = [];
let rhStealsLhAccompSongs = 0;
let rhStealsLhAccompNotes = 0;
const rhStealSamples = [];
let severePopOffGridSongs = 0;
const offGridSamples = [];

function distToGrid(beat, subdiv) {
  const scaled = beat * subdiv;
  return Math.abs(scaled - Math.round(scaled)) / subdiv;
}

let checkedPopSongs = 0;
for (const rel of scoreFiles) {
  const base = path.basename(rel);
  const scoreId = path.basename(rel, '.json');
  const category = scoreIdToCategory.get(scoreId);
  if (!(category === 'pop' || category === 'modern' || category === 'ost' || base.startsWith('beg-'))) continue;
  let scoreData;
  try {
    scoreData = JSON.parse(readText(rel));
  } catch {
    continue;
  }
  const notes = scoreData.notes || [];
  if (notes.length < 16) continue;

  // 9a. swappedHandInversion: sustained LH.midi > RH.midi bars
  const byBeat = new Map();
  for (const n of notes) {
    const k = Math.round(n.startBeat * 100);
    let arr = byBeat.get(k);
    if (!arr) { arr = []; byBeat.set(k, arr); }
    arr.push(n);
  }
  let invBeats = 0;
  for (const arr of byBeat.values()) {
    let maxL = -1;
    let minR = 999;
    for (const n of arr) {
      if (n.hand === 'left' && n.midi > maxL) maxL = n.midi;
      if (n.hand === 'right' && n.midi < minR) minR = n.midi;
    }
    if (maxL >= 0 && minR < 999 && maxL > minR) invBeats++;
  }
  if (invBeats >= 3) {
    swappedHandInversionSongs++;
    if (swappedSamples.length < 8) swappedSamples.push(`${base}(${invBeats})`);
  }

  // 9b. midArpeggioHandFlip: isolated mid-register RH note flanked by LH ±3 semitones while LH is idle
  let fileFlips = 0;
  for (let i = 0; i < notes.length; i++) {
    const n = notes[i];
    if (n.hand !== 'right' || n.midi > 67) continue;
    const nEnd = n.startBeat + n.durationBeats;
    let lhBusy = false;
    let lhNear = false;
    let rhClose = false;
    for (let j = Math.max(0, i - 16); j < Math.min(notes.length, i + 16); j++) {
      if (j === i) continue;
      const m = notes[j];
      const mEnd = m.startBeat + m.durationBeats;
      if (m.hand === 'left') {
        if (m.startBeat < nEnd - 1e-4 && mEnd > n.startBeat + 1e-4) { lhBusy = true; break; }
        if (Math.abs(m.startBeat - n.startBeat) <= 1.0 && Math.abs(m.midi - n.midi) <= 3) lhNear = true;
      } else if (Math.abs(m.startBeat - n.startBeat) < 1e-3 && m.midi < n.midi + 8) {
        rhClose = true;
        break;
      }
    }
    if (!lhBusy && lhNear && !rhClose) fileFlips++;
  }
  if (fileFlips > 0) {
    midArpeggioHandFlipNotes += fileFlips;
    if (flipSamples.length < 8) flipSamples.push(`${base}(${fileFlips})`);
  }

  // 9c. barPhaseMismatch: pickupBeats === 0 with bass downbeats overwhelmingly off beat 0 mod 4
  if (!scoreData.pickupBeats || scoreData.pickupBeats === 0) {
    const mod = [0, 0, 0, 0];
    let totalBass = 0;
    for (const n of notes) {
      if (n.hand === 'left' && n.midi <= 55 && Math.abs(n.startBeat - Math.round(n.startBeat)) < 0.05) {
        const b = ((Math.round(n.startBeat) % 4) + 4) % 4;
        mod[b]++;
        totalBass++;
      }
    }
    if (totalBass >= 24) {
      const best = Math.max(...mod);
      if (best !== mod[0] && best > mod[0] * 1.45) {
        barPhaseMismatchSongs++;
        if (phaseSamples.length < 8) phaseSamples.push(`${base}(b${mod.indexOf(best)}=${best}/b0=${mod[0]})`);
      }
    }
  }

  // 9d. rhStealsLhAccomp: pop scores where RH dips >=12st into LH accompaniment register while LH can take it
  if (category === 'pop') {
    checkedPopSongs++;
    const rhGroups = [];
    const lhNotes = [];
    for (let i = 0; i < notes.length; i++) {
      const n = notes[i];
      if (n.hand === 'left') {
        lhNotes.push(n);
      } else {
        const last = rhGroups[rhGroups.length - 1];
        if (last && Math.abs(n.startBeat - last.beat) < 0.04) last.items.push({ n, idx: i });
        else rhGroups.push({ beat: n.startBeat, items: [{ n, idx: i }] });
      }
    }
    let fileSteals = 0;
    for (let g = 1; g + 1 < rhGroups.length; g++) {
      const cur = rhGroups[g];
      const prev = rhGroups[g - 1];
      const next = rhGroups[g + 1];
      const curMax = Math.max(...cur.items.map((x) => x.n.midi));
      const curMin = Math.min(...cur.items.map((x) => x.n.midi));
      const curMaxVel = Math.max(...cur.items.map((x) => x.n.velocity ?? 0.65));
      const prevMin = Math.min(...prev.items.map((x) => x.n.midi));
      const nextMin = Math.min(...next.items.map((x) => x.n.midi));
      const prevMaxVel = Math.max(...prev.items.map((x) => x.n.velocity ?? 0.65));
      const nextMaxVel = Math.max(...next.items.map((x) => x.n.velocity ?? 0.65));
      const dtPrev = cur.beat - prev.beat;
      const dtNext = next.beat - cur.beat;
      const normalDip = curMax <= 67 && prevMin - curMax >= 12 && nextMin - curMax >= 12 && dtPrev <= 2.0 && dtNext <= 2.0;
      const extremeDip = curMax <= 71 && prevMin - curMax >= 18 && nextMin - curMax >= 18 && dtPrev <= 1.25 && dtNext <= 1.25;
      if (!normalDip && !extremeDip) continue;
      if (curMaxVel > Math.max(prevMaxVel, nextMaxVel) + 0.12) continue;
      const maxPitchDist = extremeDip ? 24 : 16;
      if (
        !lhNotes.some(
          (l) =>
            Math.abs(l.startBeat - cur.beat) <= 2.0 &&
            (Math.abs(l.midi - curMin) <= maxPitchDist || Math.abs(l.midi - curMax) <= maxPitchDist),
        )
      ) {
        continue;
      }
      const lhSimul = lhNotes.filter((l) => Math.abs(l.startBeat - cur.beat) < 0.06);
      const combMidis = [...lhSimul.map((l) => l.midi), ...cur.items.map((x) => x.n.midi)];
      if (Math.max(...combMidis) - Math.min(...combMidis) > 13 || new Set(combMidis).size > 5) continue;
      const idxSet = new Set(cur.items.map((x) => x.idx));
      let conflict = false;
      for (const { n } of cur.items) {
        const nEnd = n.startBeat + n.durationBeats;
        for (let i = 0; i < notes.length; i++) {
          if (idxSet.has(i)) continue;
          const m = notes[i];
          if (m.midi !== n.midi) continue;
          if (Math.abs(m.startBeat - n.startBeat) < 0.05) {
            conflict = true;
            break;
          }
          if (m.hand === 'right' && m.startBeat < nEnd - 1e-6 && m.startBeat + m.durationBeats > n.startBeat + 1e-6) {
            conflict = true;
            break;
          }
        }
        if (conflict) break;
      }
      if (!conflict) fileSteals += cur.items.length;
    }
    if (fileSteals > 0) {
      rhStealsLhAccompSongs++;
      rhStealsLhAccompNotes += fileSteals;
      if (rhStealSamples.length < 8) rhStealSamples.push(`${base}(${fileSteals})`);
    }

    // 9e. severePopOffGrid: pop scores with severe off-grid beat drift (>8% non-32nd-run or >12% total off 16th/triplet)
    const onsetKeys = new Set(notes.map((n) => Math.round(n.startBeat * 1000)));
    let offBothCount = 0;
    let offNon32Count = 0;
    for (const n of notes) {
      const b = n.startBeat;
      if (distToGrid(b, 4) > 0.04 && distToGrid(b, 6) > 0.04) {
        offBothCount++;
        const k = Math.round(b * 1000);
        const isConsecutive32nd =
          distToGrid(b, 8) <= 0.015 &&
          n.durationBeats <= 0.26 &&
          (onsetKeys.has(k - 125) || onsetKeys.has(k + 125));
        if (!isConsecutive32nd) offNon32Count++;
      }
    }
    const offBothPct = (offBothCount / notes.length) * 100;
    const offNon32Pct = (offNon32Count / notes.length) * 100;
    if (offNon32Pct > 8.0 || offBothPct > 12.0) {
      severePopOffGridSongs++;
      if (offGridSamples.length < 10) {
        offGridSamples.push(`${base}(off=${offBothPct.toFixed(1)}%,non32=${offNon32Pct.toFixed(1)}%)`);
      }
    }
  }
}

if (severePopOffGridSongs > 0) {
  errors.push(
    `Severe pop beat-grid drift detected in ${severePopOffGridSongs} song(s): ${offGridSamples.join(', ')}`,
  );
}

if (swappedHandInversionSongs > 0) {
  warnings.push(`swappedHandInversion: ${swappedHandInversionSongs} songs (e.g. ${swappedSamples.join(', ')})`);
}
if (midArpeggioHandFlipNotes > 0) {
  warnings.push(`midArpeggioHandFlip: ${midArpeggioHandFlipNotes} notes (e.g. ${flipSamples.join(', ')})`);
}
if (barPhaseMismatchSongs > 0) {
  warnings.push(`barPhaseMismatch: ${barPhaseMismatchSongs} songs (e.g. ${phaseSamples.join(', ')})`);
}
if (rhStealsLhAccompNotes > 0) {
  warnings.push(
    `rhStealsLhAccomp: ${rhStealsLhAccompNotes} notes in ${rhStealsLhAccompSongs} pop songs (e.g. ${rhStealSamples.join(', ')})`,
  );
}

console.log(
  `[qa:check] total=${expectedTotal} (builtin=${BUILTIN_COUNT}, json=${scoreFiles.length}), slugs=${slugEntries.length}, enMeta=${enIds.size}, copyHits=${totalHits}, previews=${previewFields.length} (${packBytes} B pack), sameKey=(dup:${dupSameHandSameKey}, simul:${simulCrossHandSameKey}, overlap:${overlapCrossHandSameKey}), popChecked=${checkedPopSongs}, offGridPop=${severePopOffGridSongs}, blindSpots=(swap:${swappedHandInversionSongs}, flip:${midArpeggioHandFlipNotes}, phase:${barPhaseMismatchSongs}, rhSteal:${rhStealsLhAccompNotes})`,
);
for (const w of warnings) console.warn(`[qa:check] WARN: ${w}`);
for (const e of errors) console.error(`[qa:check] FAIL: ${e}`);
if (errors.length > 0) process.exit(1);
console.log('[qa:check] PASS');
