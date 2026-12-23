/**
 * Static QA & provenance auditor for PianoVis Guitar Edition.
 *
 * Verifies:
 *   1. Unique IDs & slugs across GUITAR_CATALOG, zero collisions with Piano SONG_SLUGS or VIOLIN_CATALOG
 *   2. Strict external open-source provenance (sourceRepo & sourceFile required; rejects empty/synthetic/public/scores/)
 *   3. 1:1 alignment between GUITAR_CATALOG scoreUrl and public/guitar-scores/*.json
 *   4. Pitch range E2..E6 (40..88), offGrid < 2%, dynamics, maxPoly <= 6, stripped catalog previewNotes []
 *   5. JSON preview array length in [16..80] with normalized bounds & h === 1
 *   6. Split English prose (no inline detailedIntroEn/practiceTipsEn in catalog/*.ts, 100% coverage in guitarMetaEn.ts, 0 CJK in EN)
 *   7. Zero banned boilerplate strings or disallowed wording
 *   8. Tempo & onset-density sanity audit (catches 2x double-time / half-time BPM errors)
 *   9. Per-category polyphony breakdown table requiring authentic 3-, 4-, 5-, and 6-note guitar chords
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import esbuild from 'esbuild';
import {
  isOnGuitarMusicalGrid,
  computeOnsetDensityP80,
  GUITAR_MIN_MIDI,
  GUITAR_MAX_MIDI,
  GUITAR_MAX_POLYPHONY,
} from './guitar_score_parser.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pianovis-gtr-qa-'));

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

const CJK_RE = /[\u3400-\u9fff\uf900-\ufaff]/;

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
  '\u95e8\u7981',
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
  const [{ GUITAR_CATALOG }, { GUITAR_META_EN }, { SONG_SLUGS }, { VIOLIN_CATALOG }] =
    await Promise.all([
      loadTsModule('src/data/guitar/guitarCatalog.ts', 'guitarCatalog.mjs'),
      loadTsModule('src/data/guitar/guitarMetaEn.ts', 'guitarMetaEn.mjs'),
      loadTsModule('src/data/songSlugs.ts', 'songSlugs.mjs'),
      loadTsModule('src/data/violin/violinCatalog.ts', 'violinCatalog.mjs'),
    ]);

  if (!Array.isArray(GUITAR_CATALOG) || GUITAR_CATALOG.length === 0) {
    errors.push('GUITAR_CATALOG is empty or not an array');
  }
  if (!GUITAR_META_EN || typeof GUITAR_META_EN !== 'object') {
    errors.push('GUITAR_META_EN is missing or not an object');
  }

  const pianoKeys = new Set(Object.keys(SONG_SLUGS));
  const pianoSlugs = new Set(Object.values(SONG_SLUGS));
  const violinIds = new Set(VIOLIN_CATALOG.map((e) => e.id));
  const violinSlugs = new Set(VIOLIN_CATALOG.map((e) => e.slug));

  const seenIds = new Set();
  const seenSlugs = new Set();
  const referencedFiles = new Set();
  const popScores = [];

  const catMetrics = new Map();
  for (const c of VALID_CATEGORIES) {
    catMetrics.set(c, {
      songs: 0,
      noteCounts: [],
      polySongs: 0,
      twoNote: 0,
      threeNote: 0,
      fourNote: 0,
      fiveNote: 0,
      sixNote: 0,
      maxPoly: 0,
    });
  }

  for (const entry of GUITAR_CATALOG) {
    const label = `${entry.id} (${entry.slug})`;

    if (!entry.id || typeof entry.id !== 'string') {
      errors.push(`Entry missing id: ${JSON.stringify(entry).slice(0, 80)}`);
      continue;
    }
    if (!entry.slug || typeof entry.slug !== 'string') {
      errors.push(`${entry.id}: missing slug`);
      continue;
    }
    if (seenIds.has(entry.id)) errors.push(`Duplicate guitar catalog id: ${entry.id}`);
    if (seenSlugs.has(entry.slug)) errors.push(`Duplicate guitar catalog slug: ${entry.slug}`);
    seenIds.add(entry.id);
    seenSlugs.add(entry.slug);

    // Zero Piano collisions
    if (pianoKeys.has(entry.id) || pianoSlugs.has(entry.id)) {
      errors.push(`${label}: id '${entry.id}' collides with Piano SONG_SLUGS`);
    }
    if (pianoKeys.has(entry.slug) || pianoSlugs.has(entry.slug)) {
      errors.push(`${label}: slug '${entry.slug}' collides with Piano SONG_SLUGS`);
    }

    // Zero Violin collisions
    if (violinIds.has(entry.id) || violinSlugs.has(entry.id)) {
      errors.push(`${label}: id '${entry.id}' collides with VIOLIN_CATALOG`);
    }
    if (violinIds.has(entry.slug) || violinSlugs.has(entry.slug)) {
      errors.push(`${label}: slug '${entry.slug}' collides with VIOLIN_CATALOG`);
    }

    if (entry.instrument !== 'guitar') {
      errors.push(`${label}: instrument must be 'guitar'`);
    }
    if (!VALID_CATEGORIES.has(entry.category)) {
      errors.push(`${label}: invalid category '${entry.category}'`);
    }

    if (
      typeof entry.popularityScore !== 'number' ||
      !Number.isFinite(entry.popularityScore) ||
      entry.popularityScore < 30 ||
      entry.popularityScore > 100
    ) {
      errors.push(
        `${label}: invalid popularityScore=${entry.popularityScore} (expected finite number in [30..100])`,
      );
    } else {
      popScores.push(entry.popularityScore);
    }

    const repo = String(entry.sourceRepo ?? '').trim();
    if (!repo || BANNED_PROVENANCE_RE.test(repo)) {
      errors.push(`${label}: invalid or missing external sourceRepo '${entry.sourceRepo ?? ''}'`);
    }

    const scoreUrl = String(entry.scoreUrl ?? '');
    const mUrl = /^\/guitar-scores\/([^/]+\.json)$/.exec(scoreUrl);
    if (!mUrl) {
      errors.push(`${label}: invalid scoreUrl '${scoreUrl}' (expected /guitar-scores/<file>.json)`);
      continue;
    }
    const fileName = mUrl[1];
    referencedFiles.add(fileName);
    const fullScorePath = path.join(ROOT, 'public', 'guitar-scores', fileName);
    if (!fs.existsSync(fullScorePath)) {
      errors.push(`${label}: missing score JSON file public/guitar-scores/${fileName}`);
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
      if (!Number.isInteger(n.midi) || n.midi < GUITAR_MIN_MIDI || n.midi > GUITAR_MAX_MIDI) {
        errors.push(`${label}: note ${n.id} midi=${n.midi} outside [40..88]`);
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
      if (!isOnGuitarMusicalGrid(n.startBeat) || !isOnGuitarMusicalGrid(n.durationBeats)) {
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

    const sizes = [...onsetCounts.values()];
    const maxPoly = sizes.length > 0 ? Math.max(...sizes) : 1;
    if (maxPoly > GUITAR_MAX_POLYPHONY) {
      errors.push(`${label}: maxPoly=${maxPoly} exceeds 6 guitar strings`);
    }

    if (!(scoreJson.totalBeats > 0)) {
      errors.push(`${label}: invalid totalBeats=${scoreJson.totalBeats}`);
    }

    // Catalog entries must keep previewNotes stripped [] while JSON carries `preview` [16..80]
    if (!Array.isArray(entry.previewNotes) || entry.previewNotes.length !== 0) {
      errors.push(
        `${label}: catalog previewNotes must be empty [] (hydrated via guitar-previews.v1.bin), got length=${entry.previewNotes?.length}`,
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
          pn.m < GUITAR_MIN_MIDI ||
          pn.m > GUITAR_MAX_MIDI ||
          pn.h !== 1
        ) {
          errors.push(`${label}: invalid JSON previewNote ${JSON.stringify(pn)}`);
          break;
        }
      }
    }

    // Split English prose checks (no inline EN prose in catalog/*.ts; 0 CJK in guitarMetaEn.ts)
    if (entry.detailedIntroEn !== undefined) {
      errors.push(`${label}: detailedIntroEn must not be duplicated inline in catalog/*.ts`);
    }
    if (entry.practiceTipsEn !== undefined) {
      errors.push(`${label}: practiceTipsEn must not be duplicated inline in catalog/*.ts`);
    }
    const enMeta = GUITAR_META_EN?.[entry.id];
    if (!enMeta) {
      errors.push(`${label}: missing entry in GUITAR_META_EN`);
    } else {
      if (typeof enMeta.detailedIntroEn !== 'string' || enMeta.detailedIntroEn.trim().length < 45) {
        errors.push(`${label}: detailedIntroEn too short or missing in GUITAR_META_EN`);
      } else if (CJK_RE.test(enMeta.detailedIntroEn)) {
        errors.push(`${label}: detailedIntroEn contains CJK characters`);
      }
      if (!Array.isArray(enMeta.practiceTipsEn) || enMeta.practiceTipsEn.length < 2) {
        errors.push(`${label}: practiceTipsEn must have >= 2 items in GUITAR_META_EN`);
      } else if (enMeta.practiceTipsEn.some((t) => CJK_RE.test(String(t)))) {
        errors.push(`${label}: practiceTipsEn contains CJK characters`);
      }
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
    if (!Array.isArray(entry.practiceTips) || entry.practiceTips.length < 2) {
      errors.push(`${label}: practiceTips must have >= 2 items`);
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
        errors.push(`${label}: contains banned phrase "${phrase}"`);
      }
    }

    // Tempo & onset-density sanity audit
    const bpmVal = Number(entry.bpm);
    if (!Number.isFinite(bpmVal) || bpmVal < 28 || bpmVal > 240) {
      errors.push(`${label}: invalid bpm=${entry.bpm} (expected 28..240)`);
    } else {
      const p80OnsetsPerSec = computeOnsetDensityP80(
        notes,
        Number(scoreJson.totalBeats ?? entry.totalBeats ?? 0),
        bpmVal,
      );
      const markingText = String(entry.tempoMarking ?? '');
      const isPureSlow =
        /\b(?:adagio|largo|lento|grave|sarabanda?|pavane|lullaby|notturno|andante|andantino|dolce|melancholy)\b/i.test(
          markingText,
        ) && !/[-–—]|presto|allegro|vivace|tremolo/i.test(markingText);

      if (isPureSlow && p80OnsetsPerSec > 6.5) {
        errors.push(
          `${label}: double-time tempo anomaly on '${markingText}' (bpm=${bpmVal}, p80OnsetsPerSec=${p80OnsetsPerSec.toFixed(2)} > 6.5)`,
        );
      } else if (p80OnsetsPerSec > 14.0) {
        errors.push(
          `${label}: extreme playback rate anomaly (bpm=${bpmVal}, p80OnsetsPerSec=${p80OnsetsPerSec.toFixed(2)} > 14.0)`,
        );
      }
      if (
        (entry.timeSignature?.numerator === 2 && entry.timeSignature?.denominator === 2 && bpmVal > 160) ||
        (entry.timeSignature?.numerator === 6 && entry.timeSignature?.denominator === 8 && bpmVal < 36)
      ) {
        warnings.push(`${label}: meter/tempo review suggested (${entry.timeSignature.numerator}/${entry.timeSignature.denominator} @ ${bpmVal} BPM)`);
      }
    }

    const bucket = catMetrics.get(entry.category);
    if (bucket) {
      bucket.songs++;
      bucket.noteCounts.push(notes.length);
      if (maxPoly >= 2) bucket.polySongs++;
      bucket.twoNote += sizes.filter((c) => c === 2).length;
      bucket.threeNote += sizes.filter((c) => c === 3).length;
      bucket.fourNote += sizes.filter((c) => c === 4).length;
      bucket.fiveNote += sizes.filter((c) => c === 5).length;
      bucket.sixNote += sizes.filter((c) => c === 6).length;
      if (maxPoly > bucket.maxPoly) bucket.maxPoly = maxPoly;
    }
  }

  // Orphan checks
  const orphanMetaIds = Object.keys(GUITAR_META_EN ?? {}).filter((id) => !seenIds.has(id));
  if (orphanMetaIds.length > 0) {
    errors.push(
      `Orphan IDs in GUITAR_META_EN not in GUITAR_CATALOG (${orphanMetaIds.length}): ${orphanMetaIds.slice(0, 10).join(', ')}`,
    );
  }

  const scoresDir = path.join(ROOT, 'public', 'guitar-scores');
  if (fs.existsSync(scoresDir)) {
    const diskJsonFiles = fs.readdirSync(scoresDir).filter((f) => f.endsWith('.json'));
    const orphans = diskJsonFiles.filter((f) => !referencedFiles.has(f));
    if (orphans.length > 0) {
      errors.push(
        `Orphan JSON files in public/guitar-scores/ not in GUITAR_CATALOG (${orphans.length}): ${orphans.slice(0, 10).join(', ')}`,
      );
    }
  } else {
    errors.push('Directory public/guitar-scores/ does not exist');
  }

  // Polyphony summary table
  console.log('\n[guitar:qa] Category & Polyphony Metrics:');
  console.log(
    '  Category   | Songs | Notes (min / med / max) | Poly Songs | 2-Note | 3-Note | 4-Note | 5-Note | 6-Note | Max Poly',
  );
  console.log(
    '  -----------+-------+-------------------------+------------+--------+--------+--------+--------+--------+---------',
  );

  let totalSongs = 0;
  let totalPolySongs = 0;
  let tot2 = 0;
  let tot3 = 0;
  let tot4 = 0;
  let tot5 = 0;
  let tot6 = 0;
  let globalMaxPoly = 0;

  for (const [cat, m] of catMetrics.entries()) {
    const minN = m.noteCounts.length > 0 ? Math.min(...m.noteCounts) : 0;
    const medN = median(m.noteCounts);
    const maxN = m.noteCounts.length > 0 ? Math.max(...m.noteCounts) : 0;
    totalSongs += m.songs;
    totalPolySongs += m.polySongs;
    tot2 += m.twoNote;
    tot3 += m.threeNote;
    tot4 += m.fourNote;
    tot5 += m.fiveNote;
    tot6 += m.sixNote;
    if (m.maxPoly > globalMaxPoly) globalMaxPoly = m.maxPoly;

    const notesCol = `${minN} / ${medN} / ${maxN}`;
    console.log(
      `  ${cat.padEnd(10)} | ${String(m.songs).padStart(5)} | ${notesCol.padStart(23)} | ${String(m.polySongs).padStart(10)} | ${String(m.twoNote).padStart(6)} | ${String(m.threeNote).padStart(6)} | ${String(m.fourNote).padStart(6)} | ${String(m.fiveNote).padStart(6)} | ${String(m.sixNote).padStart(6)} | ${String(m.maxPoly).padStart(8)}`,
    );
  }
  console.log(
    '  -----------+-------+-------------------------+------------+--------+--------+--------+--------+--------+---------',
  );
  console.log(
    `  TOTAL      | ${String(totalSongs).padStart(5)} |                         | ${String(totalPolySongs).padStart(10)} | ${String(tot2).padStart(6)} | ${String(tot3).padStart(6)} | ${String(tot4).padStart(6)} | ${String(tot5).padStart(6)} | ${String(tot6).padStart(6)} | ${String(globalMaxPoly).padStart(8)}\n`,
  );

  if (globalMaxPoly < 5 || tot3 === 0 || tot4 === 0 || tot5 === 0 || tot6 === 0) {
    errors.push(
      `Expected authentic 3/4/5/6-note guitar chords across repertoire (got maxPoly=${globalMaxPoly}, 3N=${tot3}, 4N=${tot4}, 5N=${tot5}, 6N=${tot6})`,
    );
  }

  if (popScores.length > 0) {
    const minPop = Math.min(...popScores);
    const maxPop = Math.max(...popScores);
    const popSpread = maxPop - minPop;
    const count100 = popScores.filter((s) => s === 100).length;
    const t98 = popScores.filter((s) => s >= 98).length;
    const t90 = popScores.filter((s) => s >= 90 && s <= 97).length;
    const t68 = popScores.filter((s) => s >= 68 && s <= 89).length;
    const t48 = popScores.filter((s) => s >= 48 && s <= 67).length;
    const t32 = popScores.filter((s) => s < 48).length;
    console.log(
      `[guitar:qa] Popularity Tiers: min=${minPop}, max=${maxPop}, spread=${popSpread} | 100:${count100} | 98-100:${t98} | 90-97:${t90} | 68-89:${t68} | 48-67:${t48} | 30-47:${t32}\n`,
    );
    if (popSpread < 50) {
      errors.push(`Popularity spread too narrow (${popSpread} < 50; min=${minPop}, max=${maxPop})`);
    }
    if (count100 > 6) {
      errors.push(`Too many Guitar entries tied at popularityScore=100 (${count100} > 6)`);
    }
  }

  for (const w of warnings) {
    console.warn(`[guitar:qa] WARN: ${w}`);
  }

  if (errors.length > 0) {
    for (const e of errors.slice(0, 30)) {
      console.error(`[guitar:qa] ERROR: ${e}`);
    }
    if (errors.length > 30) {
      console.error(`[guitar:qa] ... and ${errors.length - 30} more error(s)`);
    }
    process.exitCode = 1;
  } else {
    console.log(`[guitar:qa] PASS (${totalSongs} verified external guitar scores, 0 errors)`);
  }
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
