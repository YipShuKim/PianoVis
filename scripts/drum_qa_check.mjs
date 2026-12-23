#!/usr/bin/env node
/**
 * Quality assurance audit for the PianoVis drum catalog and score JSONs.
 *
 * Usage:
 *   node scripts/drum_qa_check.mjs
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validatePreviewField } from './pack_song_previews.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DRUM_CATALOG_DIR = path.join(ROOT, 'src', 'data', 'drums', 'catalog');
const DRUM_SCORES_DIR = path.join(ROOT, 'public', 'drum-scores');
const DRUM_META_EN_FILE = path.join(ROOT, 'src', 'data', 'drums', 'drumMetaEn.ts');

const VALID_GM_DRUM_MIDIS = new Set([
  36, 37, 38, 42, 43, 44, 45, 46, 48, 49, 51, 53, 57,
]);

const CJK_RE = /[\u3000-\u303f\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\uff00-\uffef]/;

const CATALOG_FILES = [
  ['popRockCatalog.ts', 'DRUM_POP_ROCK_CATALOG'],
  ['ostCatalog.ts', 'DRUM_OST_CATALOG'],
  ['classicalCatalog.ts', 'DRUM_CLASSICAL_CATALOG'],
  ['modernGrooveCatalog.ts', 'DRUM_MODERN_CATALOG'],
  ['etudeCatalog.ts', 'DRUM_ETUDE_CATALOG'],
  ['beginnerCatalog.ts', 'DRUM_BEGINNER_CATALOG'],
];

function parseJsonExportFromTs(filePath, exportName) {
  const text = readFileSync(filePath, 'utf8');
  const marker = `export const ${exportName}`;
  const idx = text.indexOf(marker);
  if (idx < 0) throw new Error(`Export ${exportName} not found in ${filePath}`);
  const eqIdx = text.indexOf('=', idx);
  if (eqIdx < 0) throw new Error(`Assignment not found for ${exportName} in ${filePath}`);
  let body = text.slice(eqIdx + 1).trim();
  if (body.endsWith(';')) body = body.slice(0, -1).trim();
  return JSON.parse(body);
}

function collectOtherInstrumentIdsAndSlugs() {
  const ids = new Map();
  const slugs = new Map();

  const scanDir = (relDir, label) => {
    const dir = path.join(ROOT, relDir);
    if (!existsSync(dir)) return;
    for (const file of readdirSync(dir).filter((f) => f.endsWith('.ts'))) {
      const text = readFileSync(path.join(dir, file), 'utf8');
      for (const m of text.matchAll(/(?:"id"|id):\s*["']([^"']+)["']/g)) {
        ids.set(m[1], `${label}:${file}`);
      }
      for (const m of text.matchAll(/(?:"slug"|slug):\s*["']([^"']+)["']/g)) {
        slugs.set(m[1], `${label}:${file}`);
      }
    }
  };

  scanDir('src/data/catalog', 'piano');
  scanDir('src/data/violin/catalog', 'violin');
  scanDir('src/data/guitar/catalog', 'guitar');

  // Piano slugs live in src/data/songSlugs.ts
  const slugFile = path.join(ROOT, 'src', 'data', 'songSlugs.ts');
  if (existsSync(slugFile)) {
    const text = readFileSync(slugFile, 'utf8');
    for (const m of text.matchAll(/:\s*["']([^"']+)["']/g)) {
      slugs.set(m[1], 'piano:songSlugs.ts');
    }
  }

  return { ids, slugs };
}

function collectPianoCatalogMeta() {
  const map = new Map();
  const dir = path.join(ROOT, 'src', 'data', 'catalog');
  if (!existsSync(dir)) return map;
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.ts'))) {
    const text = readFileSync(path.join(dir, file), 'utf8');
    const re = /\{\s*\n\s*(?:"id"|id):\s*["']([^"']+)["']/g;
    let m;
    while ((m = re.exec(text))) {
      let depth = 0;
      let end = m.index;
      for (let i = m.index; i < text.length; i++) {
        if (text[i] === '{') depth++;
        else if (text[i] === '}') {
          depth--;
          if (depth === 0) {
            end = i + 1;
            break;
          }
        }
      }
      const block = text.slice(m.index, end);
      const bpmMatch = block.match(/(?:"bpm"|bpm):\s*([0-9.]+)/);
      const beatsMatch = block.match(/(?:"totalBeats"|totalBeats):\s*([0-9.]+)/);
      map.set(m[1], {
        bpm: bpmMatch ? Number(bpmMatch[1]) : undefined,
        totalBeats: beatsMatch ? Number(beatsMatch[1]) : undefined,
      });
    }
  }
  return map;
}

function isOffGrid(beat) {
  const d16 = Math.abs(beat - Math.round(beat * 4) / 4);
  const d12 = Math.abs(beat - Math.round(beat * 3) / 3);
  const d24 = Math.abs(beat - Math.round(beat * 6) / 6);
  return Math.min(d16, d12, d24) > 0.015;
}

function hasDuplicateSentences(texts, label, errors) {
  const seen = new Map();
  for (const { id, text } of texts) {
    const sentences = text
      .split(/[。！？；.!?;]/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 24);
    for (const s of sentences) {
      if (seen.has(s) && seen.get(s) !== id) {
        errors.push(`Boilerplate sentence shared in ${label} (${seen.get(s)} & ${id}): "${s.slice(0, 60)}"`);
      } else {
        seen.set(s, id);
      }
    }
  }
}

function runAudit() {
  const errors = [];
  const allEntries = [];

  for (const [file, exportName] of CATALOG_FILES) {
    const entries = parseJsonExportFromTs(path.join(DRUM_CATALOG_DIR, file), exportName);
    allEntries.push(...entries);
  }

  const metaEn = parseJsonExportFromTs(DRUM_META_EN_FILE, 'DRUM_META_EN');
  const other = collectOtherInstrumentIdsAndSlugs();
  const pianoMeta = collectPianoCatalogMeta();

  const seenIds = new Set();
  const seenSlugs = new Set();
  const seenIntroZh = [];
  const seenIntroEn = [];
  const seenTipsZh = [];
  const seenTipsEn = [];
  const forbiddenRepoRe = /pianovis|original|generated|synthetic|self/i;

  if (existsSync(path.join(ROOT, 'scripts', 'generate_drum_scores.mjs'))) {
    errors.push('Procedural generator scripts/generate_drum_scores.mjs must not exist');
  }

  let backingCount = 0;
  let pureCount = 0;
  let totalNotes = 0;
  let totalBackingNotes = 0;
  let totalOffGrid = 0;
  let maxLimbConflicts = 0;
  let maxSameKey = 0;

  for (const entry of allEntries) {
    if (entry.instrument !== 'drums') {
      errors.push(`${entry.id}: instrument must be 'drums' (got ${entry.instrument})`);
    }
    if (seenIds.has(entry.id)) errors.push(`Duplicate drum id: ${entry.id}`);
    seenIds.add(entry.id);
    if (seenSlugs.has(entry.slug)) errors.push(`Duplicate drum slug: ${entry.slug}`);
    seenSlugs.add(entry.slug);

    if (other.ids.has(entry.id)) {
      errors.push(`Cross-instrument id collision: ${entry.id} vs ${other.ids.get(entry.id)}`);
    }
    if (other.slugs.has(entry.slug)) {
      errors.push(`Cross-instrument slug collision: ${entry.slug} vs ${other.slugs.get(entry.slug)}`);
    }

    if (!Array.isArray(entry.previewNotes) || entry.previewNotes.length !== 0) {
      errors.push(`${entry.id}: previewNotes must be strictly [] in catalog`);
    }
    if ('detailedIntroEn' in entry || 'practiceTipsEn' in entry) {
      errors.push(`${entry.id}: English prose must live only in drumMetaEn.ts`);
    }
    if (!Array.isArray(entry.techniqueFocus) || entry.techniqueFocus.length === 0) {
      errors.push(`${entry.id}: techniqueFocus must be a non-empty array`);
    } else {
      for (const tf of entry.techniqueFocus) {
        const trimmed = typeof tf === 'string' ? tf.trim() : '';
        if (trimmed.length < 2 || trimmed.length > 12) {
          errors.push(`${entry.id}: techniqueFocus tag "${tf}" length ${trimmed.length} outside 2..12`);
        }
      }
    }
    if (!entry.detailedIntro || entry.detailedIntro.length < 40) {
      errors.push(`${entry.id}: detailedIntro is missing or too short`);
    }
    if (!Array.isArray(entry.practiceTips) || entry.practiceTips.length < 3) {
      errors.push(`${entry.id}: practiceTips must contain at least 3 tips`);
    }
    const copyBlob = [
      entry.description ?? '',
      entry.detailedIntro ?? '',
      ...(entry.techniqueFocus ?? []),
      ...(entry.practiceTips ?? []),
    ].join('\n');
    for (const phrase of [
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
      '骨骼',
    ]) {
      if (copyBlob.includes(phrase)) {
        errors.push(`${entry.id}: contains banned phrase "${phrase}"`);
      }
    }

    seenIntroZh.push({ id: entry.id, text: entry.detailedIntro });
    entry.practiceTips.forEach((tip, i) => seenTipsZh.push({ id: `${entry.id}#${i}`, text: tip }));

    // English metadata checks
    const en = metaEn[entry.id];
    if (!en) {
      errors.push(`${entry.id}: missing entry in drumMetaEn.ts`);
    } else {
      if (!en.detailedIntroEn || en.detailedIntroEn.length < 60) {
        errors.push(`${entry.id}: detailedIntroEn missing or too short`);
      }
      if (!Array.isArray(en.practiceTipsEn) || en.practiceTipsEn.length < 3) {
        errors.push(`${entry.id}: practiceTipsEn must contain at least 3 tips`);
      }
      const joinedEn = `${en.detailedIntroEn} ${(en.practiceTipsEn || []).join(' ')}`;
      if (CJK_RE.test(joinedEn)) {
        errors.push(`${entry.id}: CJK character detected in drumMetaEn.ts`);
      }
      seenIntroEn.push({ id: entry.id, text: en.detailedIntroEn });
      en.practiceTipsEn.forEach((tip, i) => seenTipsEn.push({ id: `${entry.id}#${i}`, text: tip }));
    }

    // Score JSON file checks
    const scorePath = path.join(ROOT, 'public', entry.scoreUrl.replace(/^\//, ''));
    if (!existsSync(scorePath)) {
      errors.push(`${entry.id}: missing score JSON ${entry.scoreUrl}`);
      continue;
    }

    const rawText = readFileSync(scorePath, 'utf8');
    if (!rawText.startsWith('{"preview":{')) {
      errors.push(`${entry.id}: first line must start with {"preview":{`);
    }
    const firstLine = rawText.split('\n', 1)[0];
    if (!firstLine.trimEnd().endsWith(',')) {
      errors.push(`${entry.id}: preview line must end with a trailing comma`);
    }

    const payload = JSON.parse(rawText);
    try {
      validatePreviewField(payload.preview, entry.id);
    } catch (err) {
      errors.push(err.message);
    }

    if (payload.preview.minMidi < 36 || payload.preview.maxMidi > 57) {
      errors.push(`${entry.id}: preview MIDI range ${payload.preview.minMidi}..${payload.preview.maxMidi} outside 36..57`);
    }
    if (!Array.isArray(payload.notes) || payload.notes.length === 0) {
      errors.push(`${entry.id}: score contains zero notes`);
      continue;
    }
    if (payload.notes.length !== entry.noteCount) {
      errors.push(`${entry.id}: noteCount mismatch (catalog=${entry.noteCount}, json=${payload.notes.length})`);
    }
    if (Math.abs((payload.totalBeats ?? 0) - entry.totalBeats) > 1e-4) {
      errors.push(`${entry.id}: totalBeats mismatch (catalog=${entry.totalBeats}, json=${payload.totalBeats})`);
    }

    if (!entry.sourceRepo || !entry.sourceFile) {
      errors.push(`${entry.id}: catalog entry must declare non-empty sourceRepo and sourceFile`);
    } else if (forbiddenRepoRe.test(entry.sourceRepo)) {
      errors.push(`${entry.id}: sourceRepo must reference an external real score source (got ${entry.sourceRepo})`);
    }
    if (!payload.sourceRepo || !payload.sourceFile) {
      errors.push(`${entry.id}: score JSON must declare non-empty sourceRepo and sourceFile`);
    } else if (payload.sourceRepo !== entry.sourceRepo || payload.sourceFile !== entry.sourceFile) {
      errors.push(`${entry.id}: sourceRepo/sourceFile mismatch between catalog and JSON`);
    }

    // Backing track alignment check (prefer inline same-source backingNotes, fallback to external piano URL)
    if (entry.hasBackingTrack) {
      backingCount++;
      if (Array.isArray(payload.backingNotes) && payload.backingNotes.length > 0) {
        totalBackingNotes += payload.backingNotes.length;
        for (const bn of payload.backingNotes) {
          if (bn.midi < 21 || bn.midi > 108) {
            errors.push(`${entry.id}: backing note MIDI ${bn.midi} out of piano range 21..108`);
            break;
          }
          if (bn.startBeat < -0.05 || bn.startBeat > entry.totalBeats + 0.5) {
            errors.push(`${entry.id}: backing note out of bounds (${bn.startBeat} vs ${entry.totalBeats})`);
            break;
          }
        }
      } else if (!entry.backingPianoSongId || !entry.backingPianoScoreUrl) {
        errors.push(`${entry.id}: backing song missing inline backingNotes or backingPianoScoreUrl`);
      } else {
        const pianoPath = path.join(ROOT, 'public', entry.backingPianoScoreUrl.replace(/^\//, ''));
        if (!existsSync(pianoPath)) {
          errors.push(`${entry.id}: backing piano file missing: ${entry.backingPianoScoreUrl}`);
        } else {
          const pianoJson = JSON.parse(readFileSync(pianoPath, 'utf8'));
          if (Math.abs((pianoJson.totalBeats ?? 0) - entry.totalBeats) > 0.01) {
            errors.push(`${entry.id}: totalBeats misaligned with piano JSON (${entry.totalBeats} vs ${pianoJson.totalBeats})`);
          }
          const pm = pianoMeta.get(entry.backingPianoSongId);
          if (!pm) {
            errors.push(`${entry.id}: backingPianoSongId not found in piano catalog: ${entry.backingPianoSongId}`);
          } else if (pm.bpm !== undefined && pm.bpm !== entry.bpm) {
            errors.push(`${entry.id}: bpm misaligned with piano catalog (${entry.bpm} vs ${pm.bpm})`);
          }
        }
      }
    } else {
      pureCount++;
    }

    // Note-level validation
    const sameKeySet = new Set();
    const limbSlotSet = new Set();
    const timeSlotCount = new Map();
    let songOffGrid = 0;

    for (const n of payload.notes) {
      totalNotes++;
      if (!VALID_GM_DRUM_MIDIS.has(n.midi)) {
        errors.push(`${entry.id}: invalid GM drum MIDI ${n.midi} (${n.id})`);
      }
      if (n.startBeat < -1e-4 || n.startBeat >= entry.totalBeats) {
        errors.push(`${entry.id}: note ${n.id} out of bounds (${n.startBeat} vs ${entry.totalBeats})`);
      }
      if (n.hand !== 'right' && n.hand !== 'left') {
        errors.push(`${entry.id}: note ${n.id} invalid hand '${n.hand}'`);
      }
      if (isOffGrid(n.startBeat)) songOffGrid++;

      const tKey = Math.round(n.startBeat * 1000);
      const sk = `${tKey}:${n.midi}`;
      if (sameKeySet.has(sk)) maxSameKey++;
      sameKeySet.add(sk);

      const limb = n.drumMeta?.limb;
      if (limb) {
        const lk = `${tKey}:${limb}`;
        if (limbSlotSet.has(lk)) maxLimbConflicts++;
        limbSlotSet.add(lk);
      }

      timeSlotCount.set(tKey, (timeSlotCount.get(tKey) || 0) + 1);
    }

    totalOffGrid += songOffGrid;
    const offGridRatio = songOffGrid / payload.notes.length;
    if (offGridRatio >= 0.02) {
      errors.push(`${entry.id}: offGrid ${(offGridRatio * 100).toFixed(2)}% >= 2%`);
    }

    if (entry.id === 'drm-etu-linear-16th') {
      const overlaps = [...timeSlotCount.values()].filter((c) => c > 1).length;
      if (overlaps > 0) {
        errors.push(`${entry.id}: linear etude must have 0 simultaneous hits (found ${overlaps})`);
      }
    }
  }

  // Ensure no orphan JSON files exist
  const expectedFiles = new Set(allEntries.map((e) => path.basename(e.scoreUrl)));
  const actualFiles = readdirSync(DRUM_SCORES_DIR).filter((f) => f.endsWith('.json'));
  for (const f of actualFiles) {
    if (!expectedFiles.has(f)) errors.push(`Orphan score JSON not in catalog: ${f}`);
  }

  // Boilerplate checks
  hasDuplicateSentences(seenIntroZh, 'detailedIntro', errors);
  hasDuplicateSentences(seenIntroEn, 'detailedIntroEn', errors);
  hasDuplicateSentences(seenTipsZh, 'practiceTips', errors);
  hasDuplicateSentences(seenTipsEn, 'practiceTipsEn', errors);

  // Check drumCatalogLoader has zero static data imports
  const loaderText = readFileSync(
    path.join(ROOT, 'src', 'data', 'drums', 'drumCatalogLoader.ts'),
    'utf8',
  );
  if (/^import\s+.*from\s+['"]\.\/(drumCatalog|catalog)/m.test(loaderText)) {
    errors.push('drumCatalogLoader.ts must not statically import drumCatalog or catalog chunks');
  }

  // Check extra keys in drumMetaEn
  for (const k of Object.keys(metaEn)) {
    if (!seenIds.has(k)) errors.push(`Extra unused key in drumMetaEn.ts: ${k}`);
  }

  console.log('Drum QA Summary:');
  console.log(`  Songs: ${allEntries.length} (${backingCount} with same-source backing, ${pureCount} solo)`);
  console.log(`  Total hits: ${totalNotes} (backing notes: ${totalBackingNotes})`);
  console.log(`  Off-grid: ${totalOffGrid} (${totalNotes ? ((totalOffGrid / totalNotes) * 100).toFixed(3) : 0}%)`);
  console.log(`  Same-key duplicates: ${maxSameKey}`);
  console.log(`  Limb conflicts: ${maxLimbConflicts}`);

  if (errors.length > 0) {
    console.error(`\nFAILED with ${errors.length} error(s):`);
    for (const err of errors.slice(0, 40)) console.error(`  - ${err}`);
    process.exit(1);
  }
  console.log('PASSED: all drum catalog, score, backing alignment, preview, and copy checks succeeded.');
}

runAudit();
