import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { packSongPreviews, validatePreviewField } from './pack_song_previews.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DRUM_CATALOG_DIR = path.join(ROOT, 'src', 'data', 'drums', 'catalog');
const DRUM_SCORES_DIR = path.join(ROOT, 'public', 'drum-scores');
const DRUM_META_EN_FILE = path.join(ROOT, 'src', 'data', 'drums', 'drumMetaEn.ts');
const DRUM_LOADER_FILE = path.join(ROOT, 'src', 'data', 'drums', 'drumCatalogLoader.ts');
const DRUM_META_LOADER_FILE = path.join(ROOT, 'src', 'data', 'drums', 'drumMetaEnLoader.ts');
const DRUM_CATALOG_INDEX_FILE = path.join(ROOT, 'src', 'data', 'drums', 'drumCatalog.ts');

const VALID_GM_DRUM_MIDIS = new Set([
  36, 37, 38, 42, 43, 44, 45, 46, 48, 49, 51, 53, 57,
]);

function parseJsonExport(filePath, exportName) {
  const text = readFileSync(filePath, 'utf8');
  const idx = text.indexOf(`export const ${exportName}`);
  assert.ok(idx >= 0, `Missing export ${exportName} in ${filePath}`);
  const eq = text.indexOf('=', idx);
  let body = text.slice(eq + 1).trim();
  if (body.endsWith(';')) body = body.slice(0, -1).trim();
  return JSON.parse(body);
}

function loadAllCatalogEntries() {
  const specs = [
    ['popRockCatalog.ts', 'DRUM_POP_ROCK_CATALOG'],
    ['ostCatalog.ts', 'DRUM_OST_CATALOG'],
    ['classicalCatalog.ts', 'DRUM_CLASSICAL_CATALOG'],
    ['modernGrooveCatalog.ts', 'DRUM_MODERN_CATALOG'],
    ['etudeCatalog.ts', 'DRUM_ETUDE_CATALOG'],
    ['beginnerCatalog.ts', 'DRUM_BEGINNER_CATALOG'],
  ];
  return specs.flatMap(([f, exp]) => parseJsonExport(path.join(DRUM_CATALOG_DIR, f), exp));
}

test('drum_qa_check script passes end-to-end', () => {
  const out = execFileSync(process.execPath, [path.join(ROOT, 'scripts', 'drum_qa_check.mjs')], {
    encoding: 'utf8',
  });
  assert.match(out, /PASSED:/);
});

test('drum catalog contains 53 unique songs with 33 synced piano backings and 20 standalone tracks', () => {
  const entries = loadAllCatalogEntries();
  assert.equal(entries.length, 53);
  const backing = entries.filter((e) => e.hasBackingTrack === true);
  const standalone = entries.filter((e) => e.hasBackingTrack === false);
  assert.equal(backing.length, 33);
  assert.equal(standalone.length, 20);
  assert.equal(new Set(entries.map((e) => e.id)).size, 53);
  assert.equal(new Set(entries.map((e) => e.slug)).size, 53);
  for (const e of entries) {
    assert.equal(e.instrument, 'drums');
    assert.deepEqual(e.previewNotes, []);
    assert.equal(e.keySignature.sharps, 0);
  }
});

test('every drum score JSON starts with a valid PVSP v1 preview and packs cleanly', () => {
  const files = readdirSync(DRUM_SCORES_DIR).filter((f) => f.endsWith('.json')).sort();
  assert.equal(files.length, 53);
  const previews = [];
  for (const file of files) {
    const raw = readFileSync(path.join(DRUM_SCORES_DIR, file), 'utf8');
    assert.ok(raw.startsWith('{"preview":{'), `${file} must place preview on line 1`);
    const parsed = JSON.parse(raw);
    validatePreviewField(parsed.preview, file);
    assert.ok(parsed.preview.minMidi >= 36 && parsed.preview.maxMidi <= 57);
    previews.push(parsed.preview);
    for (const n of parsed.notes) {
      assert.ok(VALID_GM_DRUM_MIDIS.has(n.midi), `Invalid MIDI ${n.midi} in ${file}`);
    }
  }
  const packed = packSongPreviews(previews);
  assert.equal(packed.readUInt16LE(6), 53);
  assert.ok(packed.length > 0);
});

test('backing drum scores align strictly with piano scores', () => {
  const entries = loadAllCatalogEntries().filter((e) => e.hasBackingTrack);
  for (const e of entries) {
    const pianoFile = path.join(ROOT, 'public', e.backingPianoScoreUrl.replace(/^\//, ''));
    assert.ok(existsSync(pianoFile), `Missing backing piano file ${e.backingPianoScoreUrl}`);
    const piano = JSON.parse(readFileSync(pianoFile, 'utf8'));
    assert.ok(Math.abs(piano.totalBeats - e.totalBeats) < 0.01);
  }
});

test('English metadata covers all 53 songs with zero CJK leakage', () => {
  const entries = loadAllCatalogEntries();
  const metaEn = parseJsonExport(DRUM_META_EN_FILE, 'DRUM_META_EN');
  const cjk = /[\u3000-\u303f\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\uff00-\uffef]/;
  assert.equal(Object.keys(metaEn).length, 53);
  for (const e of entries) {
    const m = metaEn[e.id];
    assert.ok(m, `Missing EN meta for ${e.id}`);
    assert.ok(!cjk.test(m.detailedIntroEn), `CJK leaked in detailedIntroEn for ${e.id}`);
    for (const tip of m.practiceTipsEn) {
      assert.ok(!cjk.test(tip), `CJK leaked in practiceTipsEn for ${e.id}`);
    }
  }
});

test('drum loader and catalog modules follow lazy-splitting contracts', () => {
  const loader = readFileSync(DRUM_LOADER_FILE, 'utf8');
  assert.match(loader, /export function getCachedDrumCatalogModule/);
  assert.match(loader, /export function loadDrumCatalogModule/);
  assert.doesNotMatch(loader, /^import\s+.*from\s+['"]\.\/(drumCatalog|catalog)/m);

  const metaLoader = readFileSync(DRUM_META_LOADER_FILE, 'utf8');
  assert.match(metaLoader, /export function useDrumMetaEn/);

  const catalog = readFileSync(DRUM_CATALOG_INDEX_FILE, 'utf8');
  for (const sym of [
    'DRUM_SONG_CATALOG',
    'getDrumCatalogEntryById',
    'getDrumCatalogEntryBySlug',
    'loadDrumSongBySlug',
    'loadDrumSongById',
    'invalidateLoadedDrumScoreCache',
  ]) {
    assert.ok(catalog.includes(`export `) && catalog.includes(sym), `Missing export ${sym}`);
  }
});
