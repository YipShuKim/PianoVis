/**
 * Static QA & provenance auditor for PianoVis Violin Edition v2.
 *
 * Verifies:
 *   1. Unique IDs & slugs across VIOLIN_CATALOG, zero collisions with Piano SONG_SLUGS
 *   2. Preserved canonical slugs & deleted legacy simplified src/data/violin/scores/*.ts
 *   3. Strict external open-source provenance (sourceRepo required; rejects empty/synthetic/public/scores/)
 *   4. 1:1 alignment between VIOLIN_CATALOG scoreUrl and public/violin-scores/*.json
 *   5. Pitch range G3..E7 (55..100), offGrid < 2%, dynamics, normalized previewNotes, bilingual intros
 *   6. Per-category polyphony & chord distribution metrics (double-stops, 3/4-note chords, maxPolyphony)
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import esbuild from 'esbuild';
import { isOnViolinMusicalGrid, VIOLIN_MIN_MIDI, VIOLIN_MAX_MIDI } from './violin_score_parser.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pianovis-vln-qa-'));

async function loadTsModule(relPath, outName) {
  const outfile = path.join(tmpDir, outName);
  await esbuild.build({
    entryPoints: [path.join(ROOT, relPath)],
    bundle: true,
    format: 'esm',
    platform: 'node',
    outfile,
    loader: { '.ts': 'ts', '.tsx': 'tsx' },
    define: { 'process.env.NODE_ENV': '"production"' },
    logLevel: 'silent',
  });
  return import(pathToFileURL(outfile).href);
}

const VALID_CATEGORIES = new Set(['beginner', 'etude', 'classical', 'modern', 'ost', 'pop']);

const REQUIRED_PRESERVED_SLUGS = [
  'twinkle-variations-violin',
  'beethoven-ode-to-joy-violin',
  'bach-minuet-in-g-violin',
  'kreutzer-etude-2-violin',
  'pachelbel-canon-violin',
  'bach-air-on-g-string-violin',
  'vivaldi-spring-violin',
  'elgar-salut-damour-violin',
  'massenet-meditation-thais',
  'bach-partita-3-preludio-violin',
  'paganini-caprice-24-violin',
];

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
  '骨骼',
  '至高无上',
  '巅峰圣殿',
  '试金石',
  '奇幻魔力',
  '一缕暖阳',
  '巧夺天工',
  '恒定节拍统御力',
  '渐弱消融的微表情',
  '天籁收束',
  '摄人心魄',
  'Lorem ipsum',
  'TODO:',
  'TBD',
];

const BANNED_PROVENANCE_RE =
  /(?:^$|public\/scores|pianovis|hand[-_\s]?coded|hand[-_\s]?written|synthetic|generated|llm|manual[-_\s]?author)/i;

function median(nums) {
  if (nums.length === 0) return 0;
  const s = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 1 ? s[mid] : Math.round((s[mid - 1] + s[mid]) / 2);
}

const errors = [];
const warnings = [];

try {
  // 0. Ensure legacy simplified src/data/violin/scores/*.ts directory is removed
  const legacyDir = path.join(ROOT, 'src', 'data', 'violin', 'scores');
  if (fs.existsSync(legacyDir)) {
    const leftover = fs.readdirSync(legacyDir).filter((f) => f.endsWith('.ts'));
    if (leftover.length > 0) {
      errors.push(
        `Legacy simplified score files still present in src/data/violin/scores/: ${leftover.join(', ')}`,
      );
    }
  }

  const [{ VIOLIN_CATALOG }, { VIOLIN_META_EN }, { SONG_SLUGS }] = await Promise.all([
    loadTsModule('src/data/violin/violinCatalog.ts', 'violinCatalog.mjs'),
    loadTsModule('src/data/violin/violinMetaEn.ts', 'violinMetaEn.mjs'),
    loadTsModule('src/data/songSlugs.ts', 'songSlugs.mjs'),
  ]);

  if (!Array.isArray(VIOLIN_CATALOG) || VIOLIN_CATALOG.length === 0) {
    errors.push('VIOLIN_CATALOG is empty or not an array');
  }
  if (!VIOLIN_META_EN || typeof VIOLIN_META_EN !== 'object') {
    errors.push('VIOLIN_META_EN is missing or not an object');
  }

  const pianoKeys = new Set(Object.keys(SONG_SLUGS));
  const pianoSlugs = new Set(Object.values(SONG_SLUGS));

  const seenIds = new Set();
  const seenSlugs = new Set();
  const referencedFiles = new Set();

  // Per-category stats accumulator
  const catMetrics = new Map();
  for (const c of VALID_CATEGORIES) {
    catMetrics.set(c, {
      songs: 0,
      noteCounts: [],
      polySongs: 0,
      doubleStopOnsets: 0,
      tripleQuadOnsets: 0,
      maxPoly: 0,
    });
  }

  for (const entry of VIOLIN_CATALOG) {
    const label = `${entry.id} (${entry.slug})`;

    if (!entry.id || typeof entry.id !== 'string') {
      errors.push(`Entry missing id: ${JSON.stringify(entry).slice(0, 80)}`);
      continue;
    }
    if (!entry.slug || typeof entry.slug !== 'string') {
      errors.push(`${entry.id}: missing slug`);
      continue;
    }
    if (seenIds.has(entry.id)) errors.push(`Duplicate violin catalog id: ${entry.id}`);
    if (seenSlugs.has(entry.slug)) errors.push(`Duplicate violin catalog slug: ${entry.slug}`);
    seenIds.add(entry.id);
    seenSlugs.add(entry.slug);

    // Zero Piano slug/ID collisions
    if (pianoKeys.has(entry.id) || pianoSlugs.has(entry.id)) {
      errors.push(`${label}: id '${entry.id}' collides with Piano SONG_SLUGS`);
    }
    if (pianoKeys.has(entry.slug) || pianoSlugs.has(entry.slug)) {
      errors.push(`${label}: slug '${entry.slug}' collides with Piano SONG_SLUGS`);
    }

    if (entry.instrument !== 'violin') {
      errors.push(`${label}: instrument must be 'violin'`);
    }
    if (!VALID_CATEGORIES.has(entry.category)) {
      errors.push(`${label}: invalid category '${entry.category}'`);
    }

    // Strict external provenance check (#37)
    const repo = String(entry.sourceRepo ?? '').trim();
    if (!repo || BANNED_PROVENANCE_RE.test(repo)) {
      errors.push(`${label}: invalid or missing external sourceRepo '${entry.sourceRepo ?? ''}'`);
    }

    // Score URL & JSON file audit
    const scoreUrl = String(entry.scoreUrl ?? '');
    const mUrl = /^\/violin-scores\/([^/]+\.json)$/.exec(scoreUrl);
    if (!mUrl) {
      errors.push(`${label}: invalid scoreUrl '${scoreUrl}' (expected /violin-scores/<file>.json)`);
      continue;
    }
    const fileName = mUrl[1];
    referencedFiles.add(fileName);
    const fullScorePath = path.join(ROOT, 'public', 'violin-scores', fileName);
    if (!fs.existsSync(fullScorePath)) {
      errors.push(`${label}: missing score JSON file public/violin-scores/${fileName}`);
      continue;
    }

    let scoreJson;
    try {
      scoreJson = JSON.parse(fs.readFileSync(fullScorePath, 'utf8'));
    } catch (err) {
      errors.push(`${label}: malformed JSON in ${fileName}: ${err.message}`);
      continue;
    }

    if (!scoreJson.sourceRepo || BANNED_PROVENANCE_RE.test(String(scoreJson.sourceRepo).trim())) {
      errors.push(`${label}: JSON missing or invalid sourceRepo '${scoreJson.sourceRepo ?? ''}'`);
    }
    if (!scoreJson.sourceFile || typeof scoreJson.sourceFile !== 'string' || !scoreJson.sourceFile.trim()) {
      errors.push(`${label}: JSON missing exact sourceFile provenance`);
    } else if (/public\/scores/i.test(String(scoreJson.sourceFile))) {
      errors.push(`${label}: JSON sourceFile '${scoreJson.sourceFile}' references Piano public/scores/`);
    }

    const notes = scoreJson.notes;
    if (!Array.isArray(notes) || notes.length < 16) {
      errors.push(`${label}: too few notes (${notes?.length ?? 0})`);
      continue;
    }
    if (entry.noteCount !== notes.length) {
      errors.push(`${label}: catalog noteCount (${entry.noteCount}) != JSON notes (${notes.length})`);
    }
    if (Math.abs((entry.totalBeats ?? 0) - (scoreJson.totalBeats ?? 0)) > 0.1) {
      errors.push(
        `${label}: catalog totalBeats (${entry.totalBeats}) != JSON totalBeats (${scoreJson.totalBeats})`,
      );
    }
    if (!Array.isArray(scoreJson.dynamics) || scoreJson.dynamics.length === 0) {
      errors.push(`${label}: missing dynamics array in ${fileName}`);
    }

    let offGrid = 0;
    const onsetCounts = new Map();
    const seenPitchBeat = new Set();

    for (const n of notes) {
      if (!Number.isInteger(n.midi) || n.midi < VIOLIN_MIN_MIDI || n.midi > VIOLIN_MAX_MIDI) {
        errors.push(`${label}: note ${n.id} midi=${n.midi} outside [55..100]`);
        break;
      }
      if (!Number.isFinite(n.startBeat) || n.startBeat < -1e-6) {
        errors.push(`${label}: note ${n.id} invalid startBeat=${n.startBeat}`);
        break;
      }
      if (!Number.isFinite(n.durationBeats) || n.durationBeats <= 0) {
        errors.push(`${label}: note ${n.id} invalid durationBeats=${n.durationBeats}`);
        break;
      }
      if (!isOnViolinMusicalGrid(n.startBeat) || !isOnViolinMusicalGrid(n.durationBeats)) {
        offGrid++;
      }
      const bk = Math.round(n.startBeat * 32);
      onsetCounts.set(bk, (onsetCounts.get(bk) ?? 0) + 1);

      const dupKey = `${n.midi}:${Math.round(n.startBeat * 64)}`;
      if (seenPitchBeat.has(dupKey)) {
        errors.push(`${label}: duplicate simultaneous pitch midi=${n.midi} at beat ${n.startBeat}`);
        break;
      }
      seenPitchBeat.add(dupKey);
    }

    const offGridRatio = offGrid / notes.length;
    if (offGridRatio >= 0.02) {
      errors.push(
        `${label}: offGridRatio ${(offGridRatio * 100).toFixed(2)}% >= 2% (${offGrid}/${notes.length})`,
      );
    }

    // Measure timeline integrity check
    const measures = scoreJson.totalBeats > 0 ? scoreJson.totalBeats : 0;
    if (!(measures > 0)) {
      errors.push(`${label}: invalid totalBeats=${scoreJson.totalBeats}`);
    }

    // Preview notes validation (catalog entries keep stripped [] while score JSONs carry `preview`)
    if (!Array.isArray(entry.previewNotes) || entry.previewNotes.length !== 0) {
      errors.push(
        `${label}: catalog previewNotes must be empty [] (hydrated via violin-previews.v1.bin), got length=${entry.previewNotes?.length}`,
      );
    }
    const pNotes = scoreJson.preview ?? scoreJson.previewNotes;
    if (!Array.isArray(pNotes) || pNotes.length < 16 || pNotes.length > 80) {
      errors.push(
        `${label}: JSON preview length (${pNotes?.length ?? 0}) in ${fileName} must be in [16..80]`,
      );
    } else {
      for (const pn of pNotes) {
        if (
          !(pn.s >= 0 && pn.s <= 1) ||
          !(pn.d > 0 && pn.d <= 1) ||
          pn.s + pn.d > 1.0002 ||
          pn.m < VIOLIN_MIN_MIDI ||
          pn.m > VIOLIN_MAX_MIDI ||
          pn.h !== 1
        ) {
          errors.push(`${label}: invalid JSON previewNote ${JSON.stringify(pn)}`);
          break;
        }
      }
    }

    // Bilingual intros & anti-boilerplate check (English prose split into violinMetaEn.ts)
    if (entry.detailedIntroEn !== undefined) {
      errors.push(`${label}: detailedIntroEn must not be duplicated inline in catalog/*.ts`);
    }
    if (entry.practiceTipsEn !== undefined) {
      errors.push(`${label}: practiceTipsEn must not be duplicated inline in catalog/*.ts`);
    }
    const enMeta = VIOLIN_META_EN?.[entry.id];
    if (!enMeta) {
      errors.push(`${label}: missing entry in VIOLIN_META_EN`);
    }
    if (!Array.isArray(entry.techniqueFocus) || entry.techniqueFocus.length === 0) {
      errors.push(`${label}: techniqueFocus must be a non-empty array`);
    } else {
      for (const tf of entry.techniqueFocus) {
        const trimmed = typeof tf === 'string' ? tf.trim() : '';
        if (trimmed.length < 2 || trimmed.length > 12) {
          errors.push(`${label}: techniqueFocus tag "${tf}" length ${trimmed.length} outside 2..12`);
        }
      }
    }

    if (typeof entry.detailedIntro !== 'string' || entry.detailedIntro.trim().length < 30) {
      errors.push(`${label}: detailedIntro too short or missing`);
    }
    if (typeof enMeta?.detailedIntroEn !== 'string' || enMeta.detailedIntroEn.trim().length < 45) {
      errors.push(`${label}: detailedIntroEn too short or missing in VIOLIN_META_EN`);
    }
    if (!Array.isArray(entry.practiceTips) || entry.practiceTips.length < 2) {
      errors.push(`${label}: practiceTips must have >= 2 items`);
    }
    if (!Array.isArray(enMeta?.practiceTipsEn) || enMeta.practiceTipsEn.length < 2) {
      errors.push(`${label}: practiceTipsEn must have >= 2 items in VIOLIN_META_EN`);
    }

    const copyBlob = [
      entry.description,
      entry.detailedIntro,
      enMeta?.detailedIntroEn ?? '',
      ...(entry.practiceTips ?? []),
      ...(enMeta?.practiceTipsEn ?? []),
    ].join('\n');

    for (const phrase of BANNED_COPY) {
      if (copyBlob.includes(phrase)) {
        errors.push(`${label}: contains banned boilerplate phrase "${phrase}"`);
      }
    }

    // Tempo & rhythmic onset-density sanity audit (catches double-time / half-time BPM errors)
    const bpmVal = Number(entry.bpm);
    if (!Number.isFinite(bpmVal) || bpmVal < 30 || bpmVal > 240) {
      errors.push(`${label}: invalid bpm=${entry.bpm} (expected 30..240)`);
    } else {
      const onsetBeats = [...onsetCounts.keys()]
        .map((bk) => bk / 32)
        .sort((a, b) => a - b);
      const totalBeatsVal = Number(scoreJson.totalBeats ?? entry.totalBeats ?? 0);
      const winBeats = (4 * bpmVal) / 60;
      const winRates = [];
      for (
        let wb = 0;
        wb < totalBeatsVal - winBeats * 0.5;
        wb += Math.max(1, winBeats * 0.5)
      ) {
        const cnt = onsetBeats.filter((o) => o >= wb && o < wb + winBeats).length;
        if (cnt >= 2) winRates.push(cnt / 4);
      }
      winRates.sort((a, b) => a - b);
      const p80Idx = winRates.length > 0 ? Math.floor((winRates.length - 1) * 0.8) : 0;
      const p80OnsetsPerSec = winRates.length > 0 ? winRates[p80Idx] : 0;

      const markingText = String(entry.tempoMarking ?? '');
      const isPureLyricalOrTango =
        /\b(?:adagio|largo|lento|grave|tango|andante|andantino|sarabanda?|siciliana?|lullaby|notturno|dolce|poco lento)\b/i.test(
          markingText,
        ) && !/[-–—]|presto|allegro|vivace/i.test(markingText);

      if (isPureLyricalOrTango && p80OnsetsPerSec > 5.5) {
        errors.push(
          `${label}: double-time tempo anomaly on '${markingText}' (bpm=${bpmVal}, p80OnsetsPerSec=${p80OnsetsPerSec.toFixed(2)} > 5.5)`,
        );
      } else if (p80OnsetsPerSec > 12.5) {
        errors.push(
          `${label}: extreme playback rate anomaly (bpm=${bpmVal}, p80OnsetsPerSec=${p80OnsetsPerSec.toFixed(2)} > 12.5)`,
        );
      }
    }

    // Accumulate polyphony metrics
    const sizes = [...onsetCounts.values()];
    const dsCount = sizes.filter((c) => c === 2).length;
    const tqCount = sizes.filter((c) => c >= 3).length;
    const maxPoly = sizes.length > 0 ? Math.max(...sizes) : 1;

    const bucket = catMetrics.get(entry.category);
    if (bucket) {
      bucket.songs++;
      bucket.noteCounts.push(notes.length);
      if (maxPoly >= 2) bucket.polySongs++;
      bucket.doubleStopOnsets += dsCount;
      bucket.tripleQuadOnsets += tqCount;
      if (maxPoly > bucket.maxPoly) bucket.maxPoly = maxPoly;
    }
  }

  // Check orphan keys in VIOLIN_META_EN
  const orphanMetaIds = Object.keys(VIOLIN_META_EN ?? {}).filter((id) => !seenIds.has(id));
  if (orphanMetaIds.length > 0) {
    errors.push(
      `Orphan IDs in VIOLIN_META_EN not in VIOLIN_CATALOG (${orphanMetaIds.length}): ${orphanMetaIds.slice(0, 10).join(', ')}`,
    );
  }

  // Check preserved canonical slugs
  for (const reqSlug of REQUIRED_PRESERVED_SLUGS) {
    if (!seenSlugs.has(reqSlug)) {
      warnings.push(`Preserved canonical slug '${reqSlug}' not found in VIOLIN_CATALOG`);
    }
  }

  // Check orphan JSON files in public/violin-scores/
  const scoresDir = path.join(ROOT, 'public', 'violin-scores');
  if (fs.existsSync(scoresDir)) {
    const diskJsonFiles = fs.readdirSync(scoresDir).filter((f) => f.endsWith('.json'));
    const orphans = diskJsonFiles.filter((f) => !referencedFiles.has(f));
    if (orphans.length > 0) {
      errors.push(
        `Orphan JSON files in public/violin-scores/ not in VIOLIN_CATALOG (${orphans.length}): ${orphans.slice(0, 10).join(', ')}`,
      );
    }
  } else {
    errors.push('Directory public/violin-scores/ does not exist');
  }

  // Print Per-Category Polyphony & Provenance Summary Table
  console.log('\n[violin:qa] Category & Polyphony Metrics:');
  console.log(
    '  Category   | Songs | Notes (min / med / max) | Poly Songs | 2-Note Stops | 3/4-Note Chords | Max Poly',
  );
  console.log(
    '  -----------+-------+-------------------------+------------+--------------+-----------------+---------',
  );

  let totalSongs = 0;
  let totalPolySongs = 0;
  let totalDoubleStops = 0;
  let totalTripleQuad = 0;
  let globalMaxPoly = 0;

  for (const [cat, m] of catMetrics.entries()) {
    const minN = m.noteCounts.length > 0 ? Math.min(...m.noteCounts) : 0;
    const medN = median(m.noteCounts);
    const maxN = m.noteCounts.length > 0 ? Math.max(...m.noteCounts) : 0;
    totalSongs += m.songs;
    totalPolySongs += m.polySongs;
    totalDoubleStops += m.doubleStopOnsets;
    totalTripleQuad += m.tripleQuadOnsets;
    if (m.maxPoly > globalMaxPoly) globalMaxPoly = m.maxPoly;

    const notesCol = `${minN} / ${medN} / ${maxN}`;
    console.log(
      `  ${cat.padEnd(10)} | ${String(m.songs).padStart(5)} | ${notesCol.padStart(23)} | ${String(m.polySongs).padStart(10)} | ${String(m.doubleStopOnsets).padStart(12)} | ${String(m.tripleQuadOnsets).padStart(15)} | ${String(m.maxPoly).padStart(8)}`,
    );
  }
  console.log(
    '  -----------+-------+-------------------------+------------+--------------+-----------------+---------',
  );
  console.log(
    `  TOTAL      | ${String(totalSongs).padStart(5)} |                         | ${String(totalPolySongs).padStart(10)} | ${String(totalDoubleStops).padStart(12)} | ${String(totalTripleQuad).padStart(15)} | ${String(globalMaxPoly).padStart(8)}\n`,
  );

  if (globalMaxPoly < 3 || totalTripleQuad === 0) {
    errors.push(
      `Expected authentic 3/4-note violin chords in classical/etude repertoire (got maxPoly=${globalMaxPoly}, 3/4-note chords=${totalTripleQuad})`,
    );
  }

  for (const w of warnings) {
    console.warn(`[violin:qa] WARN: ${w}`);
  }

  if (errors.length > 0) {
    for (const e of errors.slice(0, 30)) {
      console.error(`[violin:qa] ERROR: ${e}`);
    }
    if (errors.length > 30) {
      console.error(`[violin:qa] ... and ${errors.length - 30} more error(s)`);
    }
    process.exitCode = 1;
  } else {
    console.log(`[violin:qa] PASS (${totalSongs} verified external violin scores, 0 errors)`);
  }
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
