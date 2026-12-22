/**
 * Enriches existing `public/violin-scores/*.json` files with authentic
 * score-authored bowing, slur, and articulation markings recovered from
 * reachable upstream open-source engraved repositories.
 *
 * Strict invariants:
 *   - NEVER modifies noteCount, totalBeats, bpm, preview, previewNotes, midi,
 *     startBeat, durationBeats, velocity, hand, finger, or offGrid.
 *   - Only attaches optional `bowDirection`, `slurGroupId`, `articulation`
 *     fields onto matched notes plus top-level `bowingSource`.
 *   - Tags engraved classical/etude/beginner sources with recovered markings as
 *     `bowingSource: 'authoritative'`, web-converted XMLs (`ptigas/markovjam`)
 *     as `bowingSource: 'unverified'`, and unmarked/MIDI-only scores as
 *     `bowingSource: 'none'`.
 *
 * Usage: node scripts/enrich_violin_bowings.mjs
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import {
  parseMusicXmlToViolinNotes,
  parseMxlToViolinNotes,
  parseKernToViolinNotes,
  parseCapriceExcerptMarkings,
} from './violin_score_parser.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SCORES_DIR = path.join(ROOT, 'public', 'violin-scores');
const CACHE_DIR = path.join(os.tmpdir(), 'pianovis-violin-bowing-enrich-cache');
fs.mkdirSync(CACHE_DIR, { recursive: true });

const AUTHORITATIVE_REPOS = new Set([
  'salu133445/bach-violin-dataset',
  'OpenScore/StringQuartets',
  'presto.fuzzylogic.co.za/etudes',
  'crescendoacademyec/inicio',
  'lemonzi/caprice-studio',
  'bel28kent/telemann',
  'craigsapp/vivaldi-op6',
  'rajeshprasanth/Violin-Etudes',
  'tedmuller.us/Piano/Meditation',
]);

const UNVERIFIED_XML_REPOS = new Set(['ptigas/markovjam']);

function safeCacheName(url) {
  return url.replace(/[^a-zA-Z0-9._-]+/g, '_').slice(-180);
}

async function fetchBufferCached(url) {
  const cachePath = path.join(CACHE_DIR, safeCacheName(url));
  if (fs.existsSync(cachePath)) {
    return fs.readFileSync(cachePath);
  }
  const res = await fetch(url, {
    headers: { 'User-Agent': 'PianoVis-ScoreEnricher/1.0' },
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} for ${url}`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(cachePath, buf);
  return buf;
}

async function fetchJsonCached(url) {
  const buf = await fetchBufferCached(url);
  return JSON.parse(buf.toString('utf8'));
}

function extractZipEntries(zipBuf) {
  let eocdOffset = -1;
  const minPos = Math.max(0, zipBuf.length - 65557);
  for (let i = zipBuf.length - 22; i >= minPos; i--) {
    if (zipBuf.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) {
    throw new Error('Invalid ZIP buffer (missing EOCD)');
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
    const localNameLen = zipBuf.readUInt16LE(localHeaderOffset + 26);
    const localExtraLen = zipBuf.readUInt16LE(localHeaderOffset + 28);
    const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
    const compSlice = zipBuf.subarray(dataStart, dataStart + compSize);
    if (method === 0) entries.set(fileName, compSlice);
    else if (method === 8) entries.set(fileName, zlib.inflateRawSync(compSlice));
  }
  return entries;
}

function encodeGithubPath(p) {
  return p
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
}

/**
 * Aligns parsed upstream notes onto existing score JSON notes using mode-based
 * beat-offset detection (handles pickup or trimmed leading rest differences)
 * plus exact `(beat, midi)` matching, without mutating pitch/timing fields.
 */
function attachMarkingsToScoreNotes(targetNotes, sourceNotes) {
  if (!Array.isArray(sourceNotes) || sourceNotes.length === 0) {
    return { matched: 0, bowMarks: 0, slurNotes: 0, articulations: 0 };
  }

  // Group source notes by midi for fast offset discovery
  const srcByMidi = new Map();
  for (const sn of sourceNotes) {
    let arr = srcByMidi.get(sn.midi);
    if (!arr) {
      arr = [];
      srcByMidi.set(sn.midi, arr);
    }
    arr.push(sn);
  }

  // Find dominant beat offset `delta = target.startBeat - source.startBeat`
  // Use a fast 3-note melodic-interval window first (O(N)) for large multi-movement files
  const deltaCounts = new Map();
  const sampleStep = Math.max(1, Math.floor(targetNotes.length / 60));
  for (let i = 0; i < targetNotes.length; i += sampleStep) {
    const tn = targetNotes[i];
    const cands = srcByMidi.get(tn.midi);
    if (!cands) continue;
    const stride = cands.length > 80 ? Math.ceil(cands.length / 80) : 1;
    for (let c = 0; c < cands.length; c += stride) {
      const sn = cands[c];
      const diff = tn.startBeat - sn.startBeat;
      if (Math.abs(diff) > 2000) continue;
      const bucket = Math.round(diff * 16);
      deltaCounts.set(bucket, (deltaCounts.get(bucket) ?? 0) + 1);
    }
  }

  let bestDelta = 0;
  let bestCount = 0;
  for (const [bucket, count] of deltaCounts.entries()) {
    if (count > bestCount || (count === bestCount && Math.abs(bucket) < Math.abs(bestDelta * 16))) {
      bestCount = count;
      bestDelta = bucket / 16;
    }
  }

  // Index source notes by quantized `(beat + bestDelta, midi)`
  const srcMap = new Map();
  for (const sn of sourceNotes) {
    const bk = Math.round((sn.startBeat + bestDelta) * 16);
    const key = `${bk}:${sn.midi}`;
    if (!srcMap.has(key)) {
      srcMap.set(key, sn);
    }
  }

  let matched = 0;
  let bowMarks = 0;
  let slurNotes = 0;
  let articulations = 0;
  const rawSlurMap = new Map();

  for (const tn of targetNotes) {
    // Strip any prior run's bowing fields before re-applying cleanly
    delete tn.bowDirection;
    delete tn.slurGroupId;
    delete tn.articulation;

    const bk = Math.round(tn.startBeat * 16);
    const sn =
      srcMap.get(`${bk}:${tn.midi}`) ??
      srcMap.get(`${bk - 1}:${tn.midi}`) ??
      srcMap.get(`${bk + 1}:${tn.midi}`);
    if (!sn) continue;
    matched++;

    if (sn.bowDirection === 'down' || sn.bowDirection === 'up') {
      tn.bowDirection = sn.bowDirection;
      bowMarks++;
    }
    if (sn.slurGroupId !== undefined) {
      tn.slurGroupId = sn.slurGroupId;
      let onsetSet = rawSlurMap.get(sn.slurGroupId);
      if (!onsetSet) {
        onsetSet = new Set();
        rawSlurMap.set(sn.slurGroupId, onsetSet);
      }
      onsetSet.add(Math.round(tn.startBeat * 64));
    }
    if (sn.articulation) {
      tn.articulation = sn.articulation;
      articulations++;
    }
  }

  // Keep only slurs that survive with >= 2 distinct onsets and renumber 1..K
  const slurRemap = new Map();
  let nextSlurId = 1;
  for (const tn of targetNotes) {
    if (tn.slurGroupId === undefined) continue;
    const onsetSet = rawSlurMap.get(tn.slurGroupId);
    if (!onsetSet || onsetSet.size < 2) {
      delete tn.slurGroupId;
      continue;
    }
    if (!slurRemap.has(tn.slurGroupId)) {
      slurRemap.set(tn.slurGroupId, nextSlurId++);
    }
    tn.slurGroupId = slurRemap.get(tn.slurGroupId);
    slurNotes++;
  }

  return { matched, bowMarks, slurNotes, articulations, delta: bestDelta };
}

async function resolveUpstreamParsed(scoreJson, caches) {
  const repo = scoreJson.sourceRepo || '';
  const srcFile = scoreJson.sourceFile || '';

  if (repo === 'salu133445/bach-violin-dataset') {
    const base = path.basename(srcFile);
    const m = /^(bwv\d+)/i.exec(base);
    if (!m) return null;
    const bwv = m[1].toLowerCase();
    const url = `https://raw.githubusercontent.com/salu133445/bach-violin-dataset/main/bach-violin/scores/${bwv}/${base}`;
    const buf = await fetchBufferCached(url);
    return parseMxlToViolinNotes(buf);
  }

  if (repo === 'OpenScore/StringQuartets') {
    if (!caches.openScoreTree) {
      const tree = await fetchJsonCached(
        'https://api.github.com/repos/OpenScore/StringQuartets/git/trees/main?recursive=1',
      );
      caches.openScoreTree = (tree.tree || [])
        .map((x) => x.path)
        .filter((p) => p.endsWith('.mxl'));
    }
    const dirHint = path.dirname(srcFile).toLowerCase();
    const baseHint = path.basename(srcFile).toLowerCase();
    let bestPath = caches.openScoreTree.find((p) => p.toLowerCase().endsWith(baseHint));
    if (!bestPath) {
      // Match composer + opus/quartet tokens against OpenScore folder names
      const norm = (s) =>
        s
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/[^a-z0-9]+/g, ' ')
          .trim();
      const targetTokens = norm(dirHint).split(' ').filter((w) => w.length > 0 && w !== 'scores');
      const candidates = [];
      for (const p of caches.openScoreTree) {
        const pt = norm(p);
        let sc = 0;
        for (const tok of targetTokens) {
          if (pt.includes(tok)) sc += tok.length;
        }
        const nums = targetTokens.filter((w) => /^\d+$/.test(w));
        let numHits = 0;
        for (const nm of nums) {
          if (new RegExp(`\\b${nm}\\b`).test(pt)) numHits++;
        }
        if (nums.length > 0 && numHits === nums.length) sc += 20;
        if (sc >= 18) candidates.push({ p, sc });
      }
      candidates.sort((a, b) => b.sc - a.sc);
      if (candidates.length === 0) return null;
      // Pick the first candidate matching the target movement, else try top 2
      bestPath = candidates[0].p;
      if (candidates.length > 1) {
        let bestParsed = null;
        let bestRatio = -1;
        for (const cand of candidates.slice(0, 2)) {
          try {
            const cUrl = `https://raw.githubusercontent.com/OpenScore/StringQuartets/main/${encodeGithubPath(cand.p)}`;
            const cBuf = await fetchBufferCached(cUrl);
            const parsed = parseMxlToViolinNotes(cBuf);
            const probe = attachMarkingsToScoreNotes(
              scoreJson.notes.map((n) => ({ ...n })),
              parsed.notes,
            );
            const ratio = probe.matched / Math.max(1, scoreJson.notes.length);
            if (ratio > bestRatio) {
              bestRatio = ratio;
              bestParsed = parsed;
            }
            if (ratio >= 0.6) break;
          } catch {
            // ignore
          }
        }
        return bestParsed;
      }
    }
    const url = `https://raw.githubusercontent.com/OpenScore/StringQuartets/main/${encodeGithubPath(bestPath)}`;
    const buf = await fetchBufferCached(url);
    return parseMxlToViolinNotes(buf);
  }

  if (repo === 'presto.fuzzylogic.co.za/etudes') {
    const [zipName, innerName] = srcFile.split('#');
    if (!zipName || !innerName) return null;
    if (!caches.prestoZips.has(zipName)) {
      const url = `https://presto.fuzzylogic.co.za/etudes/${zipName}`;
      const buf = await fetchBufferCached(url);
      caches.prestoZips.set(zipName, extractZipEntries(buf));
    }
    const entries = caches.prestoZips.get(zipName);
    let xmlBuf = entries.get(innerName);
    if (!xmlBuf) {
      for (const [k, v] of entries.entries()) {
        if (path.basename(k).toLowerCase() === path.basename(innerName).toLowerCase()) {
          xmlBuf = v;
          break;
        }
      }
    }
    if (!xmlBuf) return null;
    return parseMusicXmlToViolinNotes(xmlBuf.toString('utf8'));
  }

  if (repo === 'crescendoacademyec/inicio') {
    const url = `https://raw.githubusercontent.com/crescendoacademyec/inicio/main/${encodeGithubPath(srcFile)}`;
    const buf = await fetchBufferCached(url);
    return parseMusicXmlToViolinNotes(buf.toString('utf8'));
  }

  if (repo === 'lemonzi/caprice-studio') {
    const [bookPath, excerptId] = srcFile.split('#');
    if (!bookPath || !excerptId) return null;
    if (!caches.capriceBooks.has(bookPath)) {
      const url = `https://raw.githubusercontent.com/lemonzi/caprice-studio/main/${encodeGithubPath(bookPath)}`;
      caches.capriceBooks.set(bookPath, await fetchJsonCached(url));
    }
    const book = caches.capriceBooks.get(bookPath);
    const ex = (book.excerpts || []).find((e) => e.id === excerptId);
    if (!ex) return null;
    return parseCapriceExcerptMarkings(ex);
  }

  if (repo === 'bel28kent/telemann') {
    const base = path.basename(srcFile);
    const url = `https://raw.githubusercontent.com/bel28kent/telemann/main/krn/fantasias/violin/${encodeURIComponent(base)}`;
    const buf = await fetchBufferCached(url);
    return parseKernToViolinNotes(buf.toString('utf8'));
  }

  if (repo === 'craigsapp/vivaldi-op6') {
    const base = path.basename(srcFile);
    const url = `https://raw.githubusercontent.com/craigsapp/vivaldi-op6/main/kern/${encodeURIComponent(base)}`;
    const buf = await fetchBufferCached(url);
    return parseKernToViolinNotes(buf.toString('utf8'));
  }

  if (repo === 'rajeshprasanth/Violin-Etudes') {
    const url = `https://raw.githubusercontent.com/rajeshprasanth/Violin-Etudes/master/${encodeGithubPath(srcFile)}`;
    const buf = await fetchBufferCached(url);
    return parseMusicXmlToViolinNotes(buf.toString('utf8'));
  }

  if (repo === 'tedmuller.us/Piano/Meditation') {
    const url = 'https://tedmuller.us/Piano/Meditation/Meditation.zip';
    const buf = await fetchBufferCached(url);
    const entries = extractZipEntries(buf);
    const medXml = [...entries.entries()].find(([k]) => /meditation.*\.(musicxml|xml)$/i.test(k));
    if (medXml) {
      return parseMusicXmlToViolinNotes(medXml[1].toString('utf8'));
    }
    return null;
  }

  if (repo === 'ptigas/markovjam') {
    const url = `https://raw.githubusercontent.com/ptigas/markovjam/master/${encodeGithubPath(srcFile)}`;
    const buf = await fetchBufferCached(url);
    return parseMusicXmlToViolinNotes(buf.toString('utf8'));
  }

  return null;
}

async function runPool(items, concurrency, fn) {
  let idx = 0;
  const workers = Array.from({ length: concurrency }, async () => {
    while (idx < items.length) {
      const myIdx = idx++;
      await fn(items[myIdx], myIdx);
    }
  });
  await Promise.all(workers);
}

async function main() {
  const files = fs
    .readdirSync(SCORES_DIR)
    .filter((f) => f.endsWith('.json'))
    .sort();

  const caches = {
    openScoreTree: null,
    prestoZips: new Map(),
    capriceBooks: new Map(),
  };

  let enrichedCount = 0;
  let authoritativeCount = 0;
  let unverifiedCount = 0;
  let noneCount = 0;
  let totalBowMarks = 0;
  let totalSlurNotes = 0;
  let totalSlurGroups = 0;
  let totalArticulations = 0;
  const failures = [];
  const repoStats = new Map();

  await runPool(files, 6, async (file) => {
    const fullPath = path.join(SCORES_DIR, file);
    const scoreJson = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
    const repo = scoreJson.sourceRepo || '(none)';
    const isAuthRepo = AUTHORITATIVE_REPOS.has(repo);
    const isUnverifiedRepo = UNVERIFIED_XML_REPOS.has(repo);

    if (!repoStats.has(repo)) {
      repoStats.set(repo, { total: 0, enriched: 0, bowMarks: 0, slurNotes: 0, articulations: 0 });
    }
    const rs = repoStats.get(repo);
    rs.total++;

    if (!isAuthRepo && !isUnverifiedRepo) {
      // Clear stale markings if any, keep core fields untouched
      for (const n of scoreJson.notes) {
        delete n.bowDirection;
        delete n.slurGroupId;
        delete n.articulation;
      }
      scoreJson.bowingSource = 'none';
      noneCount++;
      fs.writeFileSync(fullPath, JSON.stringify(scoreJson, null, 2) + '\n');
      return;
    }

    try {
      const parsed = await resolveUpstreamParsed(scoreJson, caches);
      if (!parsed || !parsed.notes || parsed.notes.length === 0) {
        scoreJson.bowingSource = 'none';
        noneCount++;
        fs.writeFileSync(fullPath, JSON.stringify(scoreJson, null, 2) + '\n');
        failures.push(`${file} (${repo}): upstream missing or empty`);
        return;
      }

      const res = attachMarkingsToScoreNotes(scoreJson.notes, parsed.notes);
      const hasAnyMark = res.bowMarks > 0 || res.slurNotes > 0 || res.articulations > 0;
      const matchRatio = res.matched / Math.max(1, scoreJson.notes.length);

      if (hasAnyMark && matchRatio >= 0.4) {
        const trust = isAuthRepo ? 'authoritative' : 'unverified';
        scoreJson.bowingSource = trust;
        if (isAuthRepo) authoritativeCount++;
        else unverifiedCount++;
        enrichedCount++;
        totalBowMarks += res.bowMarks;
        totalSlurNotes += res.slurNotes;
        totalArticulations += res.articulations;
        const slurSet = new Set(
          scoreJson.notes.filter((n) => n.slurGroupId !== undefined).map((n) => n.slurGroupId),
        );
        totalSlurGroups += slurSet.size;
        rs.enriched++;
        rs.bowMarks += res.bowMarks;
        rs.slurNotes += res.slurNotes;
        rs.articulations += res.articulations;
      } else {
        // Not enough aligned markings -> revert to clean unmarked 'none'
        for (const n of scoreJson.notes) {
          delete n.bowDirection;
          delete n.slurGroupId;
          delete n.articulation;
        }
        scoreJson.bowingSource = 'none';
        noneCount++;
        if (hasAnyMark && matchRatio < 0.4) {
          failures.push(
            `${file} (${repo}): low match ratio ${(matchRatio * 100).toFixed(1)}% (${res.matched}/${scoreJson.notes.length})`,
          );
        }
      }

      fs.writeFileSync(fullPath, JSON.stringify(scoreJson, null, 2) + '\n');
    } catch (err) {
      for (const n of scoreJson.notes) {
        delete n.bowDirection;
        delete n.slurGroupId;
        delete n.articulation;
      }
      scoreJson.bowingSource = 'none';
      noneCount++;
      fs.writeFileSync(fullPath, JSON.stringify(scoreJson, null, 2) + '\n');
      failures.push(`${file} (${repo}): ${err.message}`);
    }
  });

  console.log('=== Violin Bowing Enrichment Summary ===');
  console.log(`Total score JSONs:      ${files.length}`);
  console.log(`Enriched with markings: ${enrichedCount}`);
  console.log(`  authoritative:        ${authoritativeCount}`);
  console.log(`  unverified:           ${unverifiedCount}`);
  console.log(`  none (MIDI/unmarked): ${noneCount}`);
  console.log(`Total bow marks (⊓/∨):  ${totalBowMarks}`);
  console.log(`Total slur groups:      ${totalSlurGroups} (${totalSlurNotes} notes)`);
  console.log(`Total articulations:    ${totalArticulations}`);
  console.log('\nBy repo:');
  for (const [repo, rs] of [...repoStats.entries()].sort((a, b) => b[1].enriched - a[1].enriched)) {
    if (rs.enriched > 0 || AUTHORITATIVE_REPOS.has(repo) || UNVERIFIED_XML_REPOS.has(repo)) {
      console.log(
        `  ${repo}: ${rs.enriched}/${rs.total} enriched (bow=${rs.bowMarks}, slurNotes=${rs.slurNotes}, art=${rs.articulations})`,
      );
    }
  }
  if (failures.length > 0) {
    console.log(`\nNotes / skipped (${failures.length}):`);
    for (const f of failures) console.log('  -', f);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
