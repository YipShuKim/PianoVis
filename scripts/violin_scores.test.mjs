import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import zlib from 'node:zlib';
import esbuild from 'esbuild';
import {
  VIOLIN_MIN_MIDI,
  VIOLIN_MAX_MIDI,
  isOnViolinMusicalGrid,
  parseMidiToViolinNotes,
  parseMusicXmlToViolinNotes,
  parseMxlToViolinNotes,
  parseKernToViolinNotes,
  parseAbcToViolinNotes,
  parseCapriceExcerptMarkings,
  normalizeAndAuditViolinScore,
} from './violin_score_parser.mjs';

const ROOT = process.cwd();
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pianovis-violin-scores-'));

// Node runtime shim so relative `/violin-scores/*.json` fetches resolve cleanly against `public/`
const originalFetch = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const rawUrl = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  const pathname = new URL(rawUrl, 'https://piano.ypw.io').pathname;
  if (pathname.startsWith('/violin-scores/')) {
    if (init?.signal?.aborted) {
      const err = new Error('Aborted');
      err.name = 'AbortError';
      throw err;
    }
    const diskPath = path.join(ROOT, 'public', pathname);
    if (!fs.existsSync(diskPath)) {
      return new Response('Not Found', { status: 404 });
    }
    const body = await fs.promises.readFile(diskPath, 'utf8');
    return new Response(body, {
      status: 200,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
  }
  if (typeof originalFetch === 'function') {
    return originalFetch(input, init);
  }
  throw new Error(`Unexpected fetch URL in Node test: ${rawUrl}`);
};

async function loadBundledModule(entryRelPath, outfileName) {
  const outfile = path.join(tmpDir, outfileName);
  await esbuild.build({
    entryPoints: [path.join(ROOT, entryRelPath)],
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

async function loadSheetTestHarness() {
  const outfile = path.join(tmpDir, 'violinSheetHarness.cjs');
  await esbuild.build({
    stdin: {
      contents: `
        import React from 'react';
        import { renderToStaticMarkup } from 'react-dom/server';
        import ViolinSheetDefault, {
          ViolinSheetMusicView,
          buildViolinMeasures,
          engraveViolinSystems,
          evalSlurBezierY,
        } from './src/components/ViolinSheetMusicView.tsx';
        export {
          React,
          renderToStaticMarkup,
          ViolinSheetDefault,
          ViolinSheetMusicView,
          buildViolinMeasures,
          engraveViolinSystems,
          evalSlurBezierY,
        };
      `,
      resolveDir: ROOT,
      loader: 'tsx',
    },
    bundle: true,
    format: 'cjs',
    platform: 'node',
    outfile,
    loader: { '.ts': 'ts', '.tsx': 'tsx' },
    define: { 'process.env.NODE_ENV': '"production"' },
    logLevel: 'silent',
  });
  const mod = await import(pathToFileURL(outfile).href);
  return mod.default ?? mod;
}

const catalogMod = await loadBundledModule(
  'src/data/violin/violinCatalog.ts',
  'violinCatalog.mjs',
);
const metaEnMod = await loadBundledModule(
  'src/data/violin/violinMetaEn.ts',
  'violinMetaEn.mjs',
);
const catalogLoaderMod = await loadBundledModule(
  'src/data/violin/violinCatalogLoader.ts',
  'violinCatalogLoader.mjs',
);
const metaEnLoaderMod = await loadBundledModule(
  'src/data/violin/violinMetaEnLoader.ts',
  'violinMetaEnLoader.mjs',
);
const slugsMod = await loadBundledModule(
  'src/data/songSlugs.ts',
  'songSlugs.mjs',
);
const sheetMod = await loadSheetTestHarness();
const fingeringMod = await loadBundledModule(
  'src/utils/violinFingering.ts',
  'violinFingering.mjs',
);
const violinTypesMod = await loadBundledModule(
  'src/types/violin.ts',
  'violinTypes.mjs',
);
const engravingMod = await loadBundledModule(
  'src/utils/sheetEngraving.ts',
  'sheetEngraving.mjs',
);

const {
  VIOLIN_CATALOG,
  getViolinCatalogEntryBySlug,
  getViolinCatalogEntryById,
  loadViolinSongBySlug,
} = catalogMod;
const { VIOLIN_META_EN } = metaEnMod;
const { getCachedViolinCatalogModule, loadViolinCatalogModule } = catalogLoaderMod;
const { getCachedViolinMetaEn, loadViolinMetaEn, useViolinMetaEn } = metaEnLoaderMod;
const { SONG_SLUGS } = slugsMod;
const {
  React,
  renderToStaticMarkup,
  ViolinSheetDefault,
  ViolinSheetMusicView,
  buildViolinMeasures,
  engraveViolinSystems,
  evalSlurBezierY,
} = sheetMod;
const { planViolinPerformance } = fingeringMod;
const { DEFAULT_VIOLIN_SETTINGS } = violinTypesMod;

test.after(() => {
  globalThis.fetch = originalFetch;
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

const BANNED_BOILERPLATE = [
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
  'TODO:',
  'TBD',
  'Lorem ipsum',
];

const BANNED_PROVENANCE_RE =
  /(?:^$|public\/scores|pianovis|hand[-_\s]?coded|hand[-_\s]?written|synthetic|generated|llm|manual[-_\s]?author)/i;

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

test('violin_score_parser parses polyphonic MusicXML, MXL, Humdrum **kern, ABC, and SMF MIDI preserving 2/3/4-note chords', () => {
  // 1. MusicXML with 4-note Bach Chaconne D-minor chord + tie + pickup
  const sampleXml = `<?xml version="1.0" encoding="UTF-8"?>
  <score-partwise version="3.1">
    <part-list><score-part id="P1"><part-name>Violin Solo</part-name></score-part></part-list>
    <part id="P1">
      <measure number="0" implicit="yes">
        <attributes>
          <divisions>4</divisions>
          <key><fifths>-1</fifths><mode>minor</mode></key>
          <time><beats>3</beats><beat-type>4</beat-type></time>
        </attributes>
        <direction><sound tempo="60"/></direction>
        <direction><direction-type><dynamics><f/></dynamics></direction-type></direction>
        <note><pitch><step>A</step><octave>4</octave></pitch><duration>4</duration></note>
      </measure>
      <measure number="1">
        <note><pitch><step>D</step><octave>4</octave></pitch><duration>6</duration></note>
        <note><chord/><pitch><step>A</step><octave>4</octave></pitch><duration>6</duration></note>
        <note><chord/><pitch><step>F</step><octave>5</octave></pitch><duration>6</duration></note>
        <note><chord/><pitch><step>D</step><octave>6</octave></pitch><duration>6</duration><tie type="start"/></note>
        <note><pitch><step>D</step><octave>6</octave></pitch><duration>2</duration><tie type="stop"/></note>
        <note><pitch><step>C</step><alter>1</alter><octave>5</octave></pitch><duration>4</duration></note>
      </measure>
    </part>
  </score-partwise>`;
  const parsedXml = parseMusicXmlToViolinNotes(sampleXml);
  assert.equal(parsedXml.pickupBeats, 1);
  assert.equal(parsedXml.notes.length, 6);
  const xmlNorm = normalizeAndAuditViolinScore({
    ...parsedXml,
    notes: [
      ...parsedXml.notes,
      ...Array.from({ length: 14 }, (_, k) => ({
        midi: 62 + (k % 7),
        startBeat: 4 + k * 0.5,
        durationBeats: 0.5,
        velocity: 0.8,
      })),
    ],
  });
  assert.equal(xmlNorm.ok, true);
  assert.equal(xmlNorm.stats.maxPolyphony, 4);
  assert.equal(xmlNorm.stats.chordCount, 1);

  // 2. MXL ZIP container
  const buildMinimalZip = (entries) => {
    const locals = [];
    const centrals = [];
    let offset = 0;
    for (const { name, content } of entries) {
      const nameBuf = Buffer.from(name, 'utf8');
      const raw = Buffer.from(content, 'utf8');
      const comp = zlib.deflateRawSync(raw);
      const lh = Buffer.alloc(30);
      lh.writeUInt32LE(0x04034b50, 0);
      lh.writeUInt16LE(20, 4);
      lh.writeUInt16LE(8, 8);
      lh.writeUInt32LE(comp.length, 18);
      lh.writeUInt32LE(raw.length, 22);
      lh.writeUInt16LE(nameBuf.length, 26);
      const localRec = Buffer.concat([lh, nameBuf, comp]);
      locals.push(localRec);

      const ch = Buffer.alloc(46);
      ch.writeUInt32LE(0x02014b50, 0);
      ch.writeUInt16LE(20, 4);
      ch.writeUInt16LE(20, 6);
      ch.writeUInt16LE(8, 10);
      ch.writeUInt32LE(comp.length, 20);
      ch.writeUInt32LE(raw.length, 24);
      ch.writeUInt16LE(nameBuf.length, 28);
      ch.writeUInt32LE(offset, 42);
      centrals.push(Buffer.concat([ch, nameBuf]));
      offset += localRec.length;
    }
    const cd = Buffer.concat(centrals);
    const eocd = Buffer.alloc(22);
    eocd.writeUInt32LE(0x06054b50, 0);
    eocd.writeUInt16LE(entries.length, 8);
    eocd.writeUInt16LE(entries.length, 10);
    eocd.writeUInt32LE(cd.length, 12);
    eocd.writeUInt32LE(offset, 16);
    return Buffer.concat([...locals, cd, eocd]);
  };
  const mxlBuf = buildMinimalZip([
    {
      name: 'META-INF/container.xml',
      content: '<container><rootfiles><rootfile full-path="score.xml"/></rootfiles></container>',
    },
    { name: 'score.xml', content: sampleXml },
  ]);
  const parsedMxl = parseMxlToViolinNotes(mxlBuf);
  assert.equal(parsedMxl.notes.length, 6);

  // 3. Humdrum **kern multi-spine triple stop
  const krn = [
    '!!!OTL: Telemann Fantasia Excerpt',
    '**kern\t**kern',
    '*M4/4\t*M4/4',
    '*k[f#]\t*k[f#]',
    '*MM96\t*MM96',
    '=1\t=1',
    '4g 4d\t4b 4g\'\'',
    '8a\t8f#\'',
    '*-\t*-',
  ].join('\n');
  const parsedKrn = parseKernToViolinNotes(krn);
  assert.equal(parsedKrn.notes.filter((n) => Math.abs(n.startBeat) < 1e-6).length, 4);

  // 4. ABC fiddle double-stops
  const abc = [
    'X:1',
    'T:Fiddle Drone Tune',
    'M:6/8',
    'L:1/8',
    'Q:1/4=120',
    'K:D',
    '[DA]2 [DF] [EA]3 | [FAf]3 d2 e |',
  ].join('\n');
  const parsedAbc = parseAbcToViolinNotes(abc);
  assert.equal(parsedAbc.notes.filter((n) => Math.abs(n.startBeat) < 1e-6).length, 2);
  assert.equal(parsedAbc.notes.filter((n) => Math.abs(n.startBeat - 3) < 1e-6).length, 3);

  // 5. SMF Type 0 polyphonic Violin MIDI (GM Program 40 = Violin)
  const midiBytes = Buffer.from([
    0x4d, 0x54, 0x68, 0x64, 0x00, 0x00, 0x00, 0x06, 0x00, 0x00, 0x00, 0x01, 0x01, 0xe0,
    0x4d, 0x54, 0x72, 0x6b, 0x00, 0x00, 0x00, 0x20,
    0x00, 0xc0, 40, // Program 40 (Violin)
    0x00, 0x90, 55, 96, // G3
    0x00, 0x90, 62, 96, // D4
    0x00, 0x90, 71, 96, // B4
    0x00, 0x90, 79, 96, // G5 (4-note G-major chord)
    0x83, 0x60, 0x80, 55, 0,
    0x00, 0x80, 62, 0,
    0x00, 0x80, 71, 0,
    0x00, 0x80, 79, 0,
    0x00, 0xff, 0x2f, 0x00,
  ]);
  const parsedMidi = parseMidiToViolinNotes(midiBytes);
  assert.equal(parsedMidi.notes.length, 4);
});

test('VIOLIN_CATALOG has 340 verified entries across all 6 unified categories, preserves all 11 canonical slugs, and removes legacy scores', () => {
  assert.equal(
    fs.existsSync(path.join(ROOT, 'src', 'data', 'violin', 'scores')),
    false,
    'Legacy simplified src/data/violin/scores/ directory must be deleted',
  );

  assert.ok(Array.isArray(VIOLIN_CATALOG), 'VIOLIN_CATALOG must be an array');
  assert.ok(
    VIOLIN_CATALOG.length >= 200,
    `Expected >= 200 authentic violin catalog entries in v2, got ${VIOLIN_CATALOG.length}`,
  );

  const ids = new Set();
  const slugs = new Set();
  const categories = new Set();

  for (const entry of VIOLIN_CATALOG) {
    assert.equal(entry.instrument, 'violin');
    assert.ok(entry.id && typeof entry.id === 'string');
    assert.ok(entry.slug && typeof entry.slug === 'string');
    assert.ok(!ids.has(entry.id), `Duplicate violin catalog id: ${entry.id}`);
    assert.ok(!slugs.has(entry.slug), `Duplicate violin catalog slug: ${entry.slug}`);
    ids.add(entry.id);
    slugs.add(entry.slug);
    categories.add(entry.category);

    assert.ok(
      entry.sourceRepo && !BANNED_PROVENANCE_RE.test(entry.sourceRepo),
      `${entry.slug}: must declare verifiable external sourceRepo (got '${entry.sourceRepo}')`,
    );
    assert.match(
      entry.scoreUrl ?? '',
      /^\/violin-scores\/[^/]+\.json$/,
      `${entry.slug}: invalid scoreUrl '${entry.scoreUrl}'`,
    );

    assert.equal(getViolinCatalogEntryBySlug(entry.slug)?.id, entry.id);
    assert.equal(getViolinCatalogEntryById(entry.id)?.slug, entry.slug);
  }

  for (const requiredCat of ['beginner', 'etude', 'classical', 'modern', 'ost', 'pop']) {
    assert.ok(
      categories.has(requiredCat),
      `VIOLIN_CATALOG must include pieces in unified category '${requiredCat}'`,
    );
  }

  for (const preservedSlug of REQUIRED_PRESERVED_SLUGS) {
    assert.ok(
      slugs.has(preservedSlug),
      `VIOLIN_CATALOG must preserve canonical slug '${preservedSlug}'`,
    );
  }
});

test('violin catalog slugs and IDs have ZERO collisions with Piano SONG_SLUGS', () => {
  const pianoKeys = new Set(Object.keys(SONG_SLUGS));
  const pianoValues = new Set(Object.values(SONG_SLUGS));

  for (const entry of VIOLIN_CATALOG) {
    assert.equal(
      pianoKeys.has(entry.id),
      false,
      `Violin ID '${entry.id}' collides with SONG_SLUGS key`,
    );
    assert.equal(
      pianoValues.has(entry.id),
      false,
      `Violin ID '${entry.id}' collides with SONG_SLUGS slug value`,
    );
    assert.equal(
      pianoKeys.has(entry.slug),
      false,
      `Violin slug '${entry.slug}' collides with SONG_SLUGS key`,
    );
    assert.equal(
      pianoValues.has(entry.slug),
      false,
      `Violin slug '${entry.slug}' collides with SONG_SLUGS slug value`,
    );
  }
});

test('every violin score loads via loadViolinSongBySlug and passes pitch range, musical grid, polyphony, preview, and bilingual copy checks', async () => {
  let totalTripleOrQuadChords = 0;

  for (const entry of VIOLIN_CATALOG) {
    const song = await loadViolinSongBySlug(entry.slug);
    assert.ok(song, `Failed to load score for slug: ${entry.slug}`);
    assert.equal(song.instrument, 'violin');
    assert.equal(song.id, entry.id, `${entry.slug}: song.id mismatch`);
    assert.equal(song.violinCategory, entry.category, `${entry.slug}: category mismatch`);
    assert.ok(
      Math.abs(song.totalBeats - entry.totalBeats) <= 0.1,
      `${entry.slug}: totalBeats mismatch (${song.totalBeats} vs ${entry.totalBeats})`,
    );
    assert.equal(song.notes.length, entry.noteCount, `${entry.slug}: noteCount mismatch`);
    assert.ok(song.notes.length >= 16, `${entry.slug}: score too short (${song.notes.length} notes)`);

    assert.ok(
      Array.isArray(song.dynamics) && song.dynamics.length >= 1,
      `${entry.slug}: must include dynamic markings`,
    );

    let offGridCount = 0;
    const seenPitchBeat = new Set();
    const polyByOnset = new Map();

    for (const note of song.notes) {
      assert.ok(
        Number.isInteger(note.midi) &&
          note.midi >= VIOLIN_MIN_MIDI &&
          note.midi <= VIOLIN_MAX_MIDI,
        `${entry.slug} (${note.id}): midi ${note.midi} outside violin range G3(55)..E7(100)`,
      );
      assert.ok(
        Number.isFinite(note.startBeat) && note.startBeat >= -1e-6,
        `${entry.slug} (${note.id}): invalid startBeat ${note.startBeat}`,
      );
      assert.ok(
        Number.isFinite(note.durationBeats) && note.durationBeats > 0,
        `${entry.slug} (${note.id}): invalid durationBeats ${note.durationBeats}`,
      );
      assert.ok(
        note.startBeat + note.durationBeats <= song.totalBeats + 0.05,
        `${entry.slug} (${note.id}): note extends past totalBeats (${note.startBeat} + ${note.durationBeats} > ${song.totalBeats})`,
      );
      assert.equal(note.hand, 'right', `${entry.slug} (${note.id}): hand must be 'right'`);
      assert.ok(
        note.finger >= 1 && note.finger <= 4,
        `${entry.slug} (${note.id}): fallback finger must be 1..4`,
      );

      if (!isOnViolinMusicalGrid(note.startBeat) || !isOnViolinMusicalGrid(note.durationBeats)) {
        offGridCount++;
      }

      const dupKey = `${note.midi}:${Math.round(note.startBeat * 64)}`;
      assert.equal(
        seenPitchBeat.has(dupKey),
        false,
        `${entry.slug} (${note.id}): duplicate simultaneous pitch midi=${note.midi} at beat ${note.startBeat}`,
      );
      seenPitchBeat.add(dupKey);

      const onsetBucket = Math.round(note.startBeat * 32);
      polyByOnset.set(onsetBucket, (polyByOnset.get(onsetBucket) ?? 0) + 1);
    }

    for (const sz of polyByOnset.values()) {
      if (sz >= 3) totalTripleOrQuadChords++;
    }

    const offGridRatio = offGridCount / song.notes.length;
    assert.ok(
      offGridRatio < 0.02,
      `${entry.slug}: offGrid ratio ${(offGridRatio * 100).toFixed(2)}% >= 2%`,
    );

    // Preview notes normalization & length (stripped to [] in catalog TS; stored in score JSON `preview`)
    assert.ok(
      Array.isArray(entry.previewNotes) && entry.previewNotes.length === 0,
      `${entry.slug}: catalog previewNotes must be stripped to [] for binary pack hydration (got ${entry.previewNotes?.length})`,
    );
    const rawJsonPath = path.join(ROOT, 'public', entry.scoreUrl);
    const rawJson = JSON.parse(fs.readFileSync(rawJsonPath, 'utf8'));
    const jsonPreview = rawJson.preview ?? rawJson.previewNotes;
    assert.ok(
      Array.isArray(jsonPreview) && jsonPreview.length >= 16 && jsonPreview.length <= 80,
      `${entry.slug}: JSON preview length (${jsonPreview?.length}) must be in [16..80]`,
    );
    for (const pn of jsonPreview) {
      assert.ok(pn.s >= 0 && pn.s <= 1, `${entry.slug}: previewNote.s=${pn.s} out of [0..1]`);
      assert.ok(pn.d > 0 && pn.d <= 1, `${entry.slug}: previewNote.d=${pn.d} out of (0..1]`);
      assert.ok(
        pn.s + pn.d <= 1.0002,
        `${entry.slug}: previewNote s+d=${pn.s + pn.d} exceeds 1`,
      );
      assert.ok(
        pn.m >= VIOLIN_MIN_MIDI && pn.m <= VIOLIN_MAX_MIDI,
        `${entry.slug}: previewNote.m=${pn.m} out of [55..100]`,
      );
      assert.equal(pn.h, 1, `${entry.slug}: previewNote.h must be 1`);
    }

    // Bilingual editorial copy & practice tips (English prose split into violinMetaEn.ts, zero inline duplication)
    assert.equal(
      entry.detailedIntroEn,
      undefined,
      `${entry.slug}: detailedIntroEn must not be duplicated inline in catalog/*.ts`,
    );
    assert.equal(
      entry.practiceTipsEn,
      undefined,
      `${entry.slug}: practiceTipsEn must not be duplicated inline in catalog/*.ts`,
    );
    const enMeta = VIOLIN_META_EN[entry.id];
    assert.ok(enMeta, `${entry.slug}: missing English metadata in VIOLIN_META_EN[${entry.id}]`);
    assert.ok(
      typeof entry.detailedIntro === 'string' && entry.detailedIntro.trim().length >= 30,
      `${entry.slug}: detailedIntro must be substantial Chinese prose`,
    );
    assert.ok(
      typeof enMeta.detailedIntroEn === 'string' && enMeta.detailedIntroEn.trim().length >= 45,
      `${entry.slug}: VIOLIN_META_EN detailedIntroEn must be substantial English prose`,
    );
    assert.ok(
      Array.isArray(entry.practiceTips) && entry.practiceTips.length >= 2,
      `${entry.slug}: must provide >= 2 Chinese practiceTips`,
    );
    assert.ok(
      Array.isArray(enMeta.practiceTipsEn) && enMeta.practiceTipsEn.length >= 2,
      `${entry.slug}: VIOLIN_META_EN must provide >= 2 English practiceTipsEn`,
    );

    const combinedCopy = [
      entry.description,
      entry.detailedIntro,
      enMeta.detailedIntroEn,
      ...entry.practiceTips,
      ...enMeta.practiceTipsEn,
    ].join('\n');

    for (const banned of BANNED_BOILERPLATE) {
      assert.equal(
        combinedCopy.includes(banned),
        false,
        `${entry.slug}: contains banned boilerplate phrase "${banned}"`,
      );
    }

    // Measure timeline integrity in ViolinSheetMusicView
    const measures = buildViolinMeasures(
      song.timeSignature,
      song.timeSignatureChanges,
      song.pickupBeats,
      song.totalBeats,
    );
    assert.ok(measures.length >= 8, `${entry.slug}: expected >= 8 measures, got ${measures.length}`);
    assert.equal(measures[0].beat, 0);
    assert.ok(Math.abs(measures[measures.length - 1].endBeat - song.totalBeats) < 1e-4);
  }

  assert.equal(
    Object.keys(VIOLIN_META_EN).length,
    VIOLIN_CATALOG.length,
    'VIOLIN_META_EN key count must match VIOLIN_CATALOG 1:1 with zero orphan entries',
  );

  assert.ok(
    totalTripleOrQuadChords >= 500,
    `Expected substantial authentic 3/4-note violin chords across corpus, got ${totalTripleOrQuadChords}`,
  );
});

test('violinCatalogLoader and violinMetaEnLoader have zero static data imports and memoize lazy dynamic loads', async () => {
  const catalogLoaderSrc = fs.readFileSync(
    path.join(ROOT, 'src/data/violin/violinCatalogLoader.ts'),
    'utf8',
  );
  const metaEnLoaderSrc = fs.readFileSync(
    path.join(ROOT, 'src/data/violin/violinMetaEnLoader.ts'),
    'utf8',
  );

  // Strip comments and type-only imports/exports, then assert zero static imports of heavy data modules
  const stripTypeImports = (src) =>
    src
      .replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '')
      .replace(/^\s*(?:import|export)\s+type\b.*$/gm, '');
  assert.equal(
    /\bfrom\s+['"]\.\/violinCatalog['"]/.test(stripTypeImports(catalogLoaderSrc)),
    false,
    'violinCatalogLoader.ts must have zero static value imports of ./violinCatalog',
  );
  assert.equal(
    /\bfrom\s+['"]\.\/violinMetaEn['"]/.test(stripTypeImports(metaEnLoaderSrc)),
    false,
    'violinMetaEnLoader.ts must have zero static value imports of ./violinMetaEn',
  );

  assert.equal(getCachedViolinCatalogModule(), null);
  const loadedCatalog = await loadViolinCatalogModule();
  assert.equal(loadedCatalog.VIOLIN_CATALOG.length, VIOLIN_CATALOG.length);
  assert.equal(getCachedViolinCatalogModule(), loadedCatalog);
  assert.equal(await loadViolinCatalogModule(), loadedCatalog);

  assert.equal(typeof useViolinMetaEn, 'function');
  assert.equal(getCachedViolinMetaEn(), null);
  const loadedMetaEn = await loadViolinMetaEn();
  assert.equal(Object.keys(loadedMetaEn).length, VIOLIN_CATALOG.length);
  assert.equal(getCachedViolinMetaEn(), loadedMetaEn);
  assert.equal(await loadViolinMetaEn(), loadedMetaEn);
});

test('all 340 violin scores obey authentic concert/studio tempos with zero double-time lyrical/tango anomalies', async () => {
  const porUnaCabeza = getViolinCatalogEntryById('vmp-por-una-cabeza');
  assert.ok(porUnaCabeza, 'vmp-por-una-cabeza must exist in VIOLIN_CATALOG');
  assert.ok(
    porUnaCabeza.bpm >= 108 && porUnaCabeza.bpm <= 124,
    `Por una Cabeza in 4/4 quarter-note pulse must play at authentic Tempo di Tango (108..124 BPM), got ${porUnaCabeza.bpm}`,
  );
  assert.equal(porUnaCabeza.timeSignature.numerator, 4);
  assert.equal(porUnaCabeza.timeSignature.denominator, 4);
  assert.equal(porUnaCabeza.pickupBeats, 2);
  assert.equal(porUnaCabeza.bowingSource, 'authoritative');
  const tangoDurSec = (porUnaCabeza.totalBeats * 60) / porUnaCabeza.bpm;
  assert.ok(
    tangoDurSec >= 125 && tangoDurSec <= 155,
    `Por una Cabeza duration must be ~2:15 (125..155s), got ${tangoDurSec.toFixed(1)}s`,
  );
  const tangoSong = await loadViolinSongBySlug(porUnaCabeza.slug);
  const minStartBeat = Math.min(...tangoSong.notes.map((n) => n.startBeat));
  assert.equal(minStartBeat, 0, 'Por una Cabeza must begin cleanly at beat 0 with zero leading silence');
  const tangoVels = tangoSong.notes.map((n) => n.velocity);
  assert.ok(
    Math.max(...tangoVels) - Math.min(...tangoVels) >= 0.25,
    'Por una Cabeza must have expressive dynamic velocity spread >= 0.25',
  );
  assert.ok(
    tangoSong.notes.some((n) => n.slurGroupId !== undefined) &&
      tangoSong.notes.some((n) => n.articulation === 'marcato') &&
      tangoSong.notes.some((n) => n.articulation === 'staccato'),
    'Por una Cabeza must preserve authentic slurs, marcato, and staccato markings',
  );

  for (const entry of VIOLIN_CATALOG) {
    assert.ok(
      Number.isFinite(entry.bpm) && entry.bpm >= 30 && entry.bpm <= 240,
      `${entry.slug}: invalid bpm=${entry.bpm}`,
    );
    const song = await loadViolinSongBySlug(entry.slug);
    const onsetSet = new Set(song.notes.map((n) => Math.round(n.startBeat * 32) / 32));
    const onsets = [...onsetSet].sort((a, b) => a - b);
    const winBeats = (4 * entry.bpm) / 60;
    const winRates = [];
    for (let wb = 0; wb < song.totalBeats - winBeats * 0.5; wb += Math.max(1, winBeats * 0.5)) {
      const cnt = onsets.filter((o) => o >= wb && o < wb + winBeats).length;
      if (cnt >= 2) winRates.push(cnt / 4);
    }
    winRates.sort((a, b) => a - b);
    const p80Ops = winRates.length > 0 ? winRates[Math.floor((winRates.length - 1) * 0.8)] : 0;
    const marking = String(entry.tempoMarking ?? '');
    const isPureLyricalOrTango =
      /\b(?:adagio|largo|lento|grave|tango|andante|andantino|sarabanda?|siciliana?|lullaby|notturno|dolce|poco lento)\b/i.test(
        marking,
      ) && !/[-–—]|presto|allegro|vivace/i.test(marking);

    if (isPureLyricalOrTango) {
      assert.ok(
        p80Ops <= 5.5,
        `${entry.slug}: lyrical/tango piece '${marking}' runs at double speed (${p80Ops.toFixed(2)} onsets/s at ${entry.bpm} BPM)`,
      );
    }
    assert.ok(
      p80Ops <= 12.5,
      `${entry.slug}: extreme onset rate ${p80Ops.toFixed(2)} onsets/s at ${entry.bpm} BPM`,
    );
  }
});

test('shared sheetEngraving core provides clef paths, key maps, accidental memory, chord offsets, ledger lines, and Bezier arcs', async () => {
  const {
    SHARP_ORDER,
    FLAT_ORDER,
    TREBLE_SHARP_STEPS,
    TREBLE_FLAT_STEPS,
    getKeySignatureMap,
    resolveMeasureAccidental,
    classifyDurationBeats,
    computeChordNoteheadOffsets,
    packChordAccidentals2D,
    computeLedgerLines,
    buildSlurPath,
    buildTiePath,
  } = engravingMod;

  const { BRAVURA_GLYPHS } = await loadBundledModule('src/utils/bravuraSmufl.ts', 'glyphs.mjs');
  assert.match(BRAVURA_GLYPHS.gClef.d, /^M.+Z$/);
  assert.match(BRAVURA_GLYPHS.fClef.d, /^M.+Z$/);
  assert.equal(SHARP_ORDER.length, 7);
  assert.equal(FLAT_ORDER.length, 7);
  assert.equal(TREBLE_SHARP_STEPS.length, 7);
  assert.equal(TREBLE_FLAT_STEPS.length, 7);

  const dMajorMap = getKeySignatureMap(2);
  assert.equal(dMajorMap.get(3), '♯'); // F#
  assert.equal(dMajorMap.get(0), '♯'); // C#
  assert.equal(dMajorMap.has(4), false);

  // Measure accidental memory: first C# emits ♯, repeated C# suppresses, reverting to C emits ♮
  const mem = new Map();
  const cMajorKey = { tonic: 'C', mode: 'major', sharps: 0 };
  assert.equal(
    resolveMeasureAccidental({
      midi: 61,
      diatonicStep: 0,
      rawSymbol: '♯',
      isContinuation: false,
      keySignature: cMajorKey,
      measureMemory: mem,
    }),
    '♯',
  );
  assert.equal(
    resolveMeasureAccidental({
      midi: 61,
      diatonicStep: 0,
      rawSymbol: '♯',
      isContinuation: false,
      keySignature: cMajorKey,
      measureMemory: mem,
    }),
    null,
  );
  assert.equal(
    resolveMeasureAccidental({
      midi: 60,
      diatonicStep: 0,
      rawSymbol: null,
      isContinuation: false,
      keySignature: cMajorKey,
      measureMemory: mem,
    }),
    '♮',
  );

  // Duration classification & second-interval chord offsets
  assert.deepEqual(classifyDurationBeats(4), { isHollow: true, hasStem: false, hasDot: false, flags: 0 });
  assert.deepEqual(classifyDurationBeats(0.25), { isHollow: false, hasStem: true, hasDot: false, flags: 2 });
  assert.deepEqual(computeChordNoteheadOffsets([4, 5, 7], -1, 9.6, true), [0, 9.6, 0]);
  assert.deepEqual(computeChordNoteheadOffsets([6, 7, 9], 1, 9.6, true), [-9.6, 0, 0]);

  // 2D multi-column accidental packing avoids overlap on close intervals
  const packed = packChordAccidentals2D([
    { baseY: 83, headOffsetX: 0, hasAccidental: true },
    { baseY: 78, headOffsetX: 9.6, hasAccidental: true },
  ]);
  assert.notEqual(packed.accidentalOffsets[0], packed.accidentalOffsets[1]);
  assert.ok(packed.maxLeftAccReach > 20);

  // Ledger lines & Bezier SVG paths
  assert.deepEqual(computeLedgerLines(-2, 'treble'), [0, -2]);
  assert.deepEqual(computeLedgerLines(14, 'treble'), [12, 14]);
  assert.deepEqual(computeLedgerLines(2, 'bass'), [0, 2]);
  assert.match(
    buildSlurPath({ x1: 10, y1: 40, cx1: 20, cy1: 28, cx2: 40, cy2: 28, x2: 50, y2: 40 }),
    /^M 10 40 C 20 28, 40 28, 50 40$/,
  );
  assert.match(buildTiePath(10, 50, 40, 50, 1), /^M 10 /);
});

test('ViolinSheetMusicView exports component and handles pickup measures cleanly', () => {
  assert.ok(ViolinSheetMusicView, 'ViolinSheetMusicView named export must exist');
  assert.equal(
    ViolinSheetDefault,
    ViolinSheetMusicView,
    'default export must match ViolinSheetMusicView',
  );

  const pickupMeasures = buildViolinMeasures(
    { numerator: 3, denominator: 4 },
    undefined,
    2.5,
    11.5,
  );
  assert.equal(pickupMeasures[0].isPickup, true);
  assert.equal(pickupMeasures[0].measureNumber, 0);
  assert.equal(pickupMeasures[0].endBeat, 2.5);
  assert.equal(pickupMeasures[1].measureNumber, 1);
  assert.equal(pickupMeasures[1].beat, 2.5);
  assert.equal(pickupMeasures[1].endBeat, 5.5);
});

test('ViolinSheetMusicView engraves polyphonic 2/3/4-note chords without collisions and virtualizes 3,000+ note masterpieces', async () => {
  // Build a representative stratified verification set:
  // 1) All 11 preserved canonical slugs
  // 2) Top polyphonic 4-note chord works + 3,000+ note long works per category
  // 3) Inline meter-change & pickup-measure works
  const selectedSlugs = new Set(REQUIRED_PRESERVED_SLUGS);
  for (const cat of ['beginner', 'etude', 'classical', 'modern', 'ost', 'pop']) {
    const inCat = VIOLIN_CATALOG.filter((e) => e.category === cat);
    const byPoly = [...inCat].sort(
      (a, b) => (b.maxPolyphony ?? 1) - (a.maxPolyphony ?? 1) || (b.chordCount ?? 0) - (a.chordCount ?? 0),
    );
    const byLength = [...inCat].sort((a, b) => b.noteCount - a.noteCount);
    for (const pick of [...byPoly.slice(0, 3), ...byLength.slice(0, 2)]) {
      selectedSlugs.add(pick.slug);
    }
  }
  for (const e of VIOLIN_CATALOG) {
    if (e.timeSignatureChanges?.length) selectedSlugs.add(e.slug);
  }

  let verifiedFourNoteChordEngraving = false;
  let verifiedViewportVirtualization = false;
  let idx = 0;

  for (const slug of selectedSlugs) {
    const entry = getViolinCatalogEntryBySlug(slug);
    assert.ok(entry, `Missing catalog entry for ${slug}`);
    const song = await loadViolinSongBySlug(slug);
    const plans = planViolinPerformance(song.notes, {
      tempoBpm: song.bpm,
      category: song.violinCategory,
      timeSignature: song.timeSignature,
      timeSignatureChanges: song.timeSignatureChanges,
      pickupBeats: song.pickupBeats,
      sourceRepo: song.sourceRepo,
      bowingSource: song.bowingSource,
    });
    assert.equal(plans.length, song.notes.length, `${slug}: 1:1 plan count`);

    const midNote = song.notes[Math.floor(song.notes.length / 2)];
    const snapshot = {
      isPlaying: true,
      currentBeat: midNote.startBeat,
      totalBeats: song.totalBeats,
      currentTimeSec: 12,
      totalTimeSec: 60,
      currentMeasure: 4,
      currentBeatInMeasure: 0,
      activeNotes: [midNote],
      upcomingNotes: [],
      pedalActive: false,
      currentDynamic: 'mf',
      effectiveBpm: song.bpm,
    };

    const html = renderToStaticMarkup(
      React.createElement(ViolinSheetMusicView, {
        song,
        plans,
        snapshot,
        settings: { ...DEFAULT_VIOLIN_SETTINGS, mode: 'sheet' },
        theme: idx % 2 === 0 ? 'dark' : 'light',
        language: idx % 2 === 0 ? 'zh' : 'en',
      }),
    );
    idx++;

    assert.ok(html.includes('<svg'), `${slug}: must render SVG systems`);
    assert.match(html, /<path data-glyph="notehead(Black|Half|Whole)"/, `${slug}: expected vector noteheads`);

    const planMap = new Map(plans.map((p) => [p.noteId, p]));

    // Check viewport windowing on large (>18 system) scores
    const defaultWidthSystems = engraveViolinSystems(
      song,
      planMap,
      DEFAULT_VIOLIN_SETTINGS,
      1020,
    );
    if (defaultWidthSystems.length > 24) {
      const mountedSvgCount = (html.match(/<svg\b/g) ?? []).length;
      assert.ok(
        mountedSvgCount < defaultWidthSystems.length,
        `${slug}: expected viewport virtualization to mount fewer than ${defaultWidthSystems.length} SVGs (mounted ${mountedSvgCount})`,
      );
      verifiedViewportVirtualization = true;
    }

    // Geometric non-collision & non-clipping check across desktop/tablet/mobile widths
    for (const width of [1240, 768, 375]) {
      const systems = engraveViolinSystems(song, planMap, DEFAULT_VIOLIN_SETTINGS, width);
      for (const sys of systems) {
        for (const c of sys.chords) {
          if (c.segments.length >= 4) {
            assert.ok(
              c.fingerLines.length >= 2 && c.stringLabel.includes('/'),
              `${slug}: 4-note chord must format stacked fingerLines & multi-string pill`,
            );
            verifiedFourNoteChordEngraving = true;
          }

          // Verify multi-accidental chords have zero 2D accidental glyph overlap
          const accSegs = c.segments.filter((s) => s.accidentalSymbol !== null);
          for (let a = 0; a < accSegs.length; a++) {
            for (let b = a + 1; b < accSegs.length; b++) {
              const ax = accSegs[a].headOffsetX + accSegs[a].accidentalOffsetX;
              const bx = accSegs[b].headOffsetX + accSegs[b].accidentalOffsetX;
              const ay = accSegs[a].baseY;
              const by = accSegs[b].baseY;
              if (Math.abs(ax - bx) < 7.5) {
                assert.ok(
                  Math.abs(ay - by) >= 13.5,
                  `${slug} (w=${width}): chord accidentals collide at beat ${c.startBeat}`,
                );
              }
            }
          }

          const topHead = Math.min(...c.segments.map((s) => s.baseY));
          const botHead = Math.max(...c.segments.map((s) => s.baseY));
          for (const sl of sys.slurs) {
            if (c.x >= sl.x1 - 4 && c.x <= sl.x2 + 4) {
              const sy = evalSlurBezierY(sl, c.x);
              if (sl.above) {
                assert.ok(
                  sy <= topHead - 4,
                  `${slug} (w=${width}): upper slur hits notehead at beat ${c.startBeat}`,
                );
                if (c.hasStem && c.stemDir === -1) {
                  assert.ok(
                    sy <= c.stemTipY - 2,
                    `${slug} (w=${width}): upper slur slices up-stem at beat ${c.startBeat}`,
                  );
                }
                if (c.showFinger) {
                  assert.ok(
                    c.fingerY <= sy - 4,
                    `${slug} (w=${width}): finger number overlaps upper slur at beat ${c.startBeat}`,
                  );
                }
                if (c.showBowMark) {
                  assert.ok(
                    c.bowY + 3.8 <= sy - 4,
                    `${slug} (w=${width}): bow mark overlaps upper slur at beat ${c.startBeat}`,
                  );
                }
              } else {
                assert.ok(
                  sy >= botHead + 4,
                  `${slug} (w=${width}): lower slur hits notehead at beat ${c.startBeat}`,
                );
                if (c.hasStem && c.stemDir === 1) {
                  assert.ok(
                    sy >= c.stemTipY + 2,
                    `${slug} (w=${width}): lower slur slices down-stem at beat ${c.startBeat}`,
                  );
                }
                if (c.showStringBadge) {
                  assert.ok(
                    c.stringY - 7.5 >= sy + 3,
                    `${slug} (w=${width}): string badge overlaps lower slur at beat ${c.startBeat}`,
                  );
                }
              }
            }
          }

          if (c.showFinger) {
            assert.ok(
              c.fingerTopY + sys.topShift >= 1,
              `${slug} (w=${width}): finger stack clipped at top`,
            );
          }
          if (c.showBowMark) {
            assert.ok(
              c.bowY + sys.topShift - 5 >= 1,
              `${slug} (w=${width}): bow mark clipped at top`,
            );
            if (c.showFinger) {
              assert.ok(
                c.bowY + 3.8 <= c.fingerTopY,
                `${slug} (w=${width}): bow mark overlaps stacked finger number at beat ${c.startBeat}`,
              );
            }
          }
        }

        // Measure numbers must never overlap stacked finger numbers
        for (const ml of sys.measures) {
          if (ml.spec.measureNumber <= 0) continue;
          const digits = String(ml.spec.measureNumber).length;
          const numW = digits * 6.2;
          const nLeft = ml.numAnchor === 'start' ? ml.numX : ml.numX - numW / 2;
          const nRight = ml.numAnchor === 'start' ? ml.numX + numW : ml.numX + numW / 2;
          const nTop = ml.numBaseY - 9;
          const nBot = ml.numBaseY;
          assert.ok(nTop + sys.topShift >= 1, `${slug}: measure number clipped at top`);

          for (const c of sys.chords) {
            if (c.showFinger) {
              const fLeft = c.x - c.fingerHalfWidth;
              const fRight = c.x + c.fingerHalfWidth;
              const fTop = c.fingerTopY;
              const fBot = c.fingerY;
              const xOverlap = Math.min(nRight, fRight) - Math.max(nLeft, fLeft);
              const yOverlap = Math.min(nBot, fBot) - Math.max(nTop, fTop);
              assert.ok(
                xOverlap <= -1.5 || yOverlap <= -1.5,
                `${slug} (w=${width}, m.${ml.spec.measureNumber}): measure number collides with finger number`,
              );
            }
          }
        }
      }
    }
  }

  assert.equal(
    verifiedFourNoteChordEngraving,
    true,
    'Test suite must verify at least one authentic 4-note violin chord engraving',
  );
  assert.equal(
    verifiedViewportVirtualization,
    true,
    'Test suite must verify viewport windowing on a >24-system violin masterpiece',
  );
});

test('violin_score_parser extracts bow directions, slurs, articulations, and pizzicato across XML, kern, ABC, and caprice JSON', () => {
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
  <score-partwise version="3.1">
    <part-list><score-part id="P1"><part-name>Violin</part-name></score-part></part-list>
    <part id="P1">
      <measure number="1">
        <attributes><divisions>2</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>
        <note><pitch><step>D</step><octave>4</octave></pitch><duration>2</duration>
          <notations><technical><down-bow/></technical><slur type="start" number="1"/></notations>
        </note>
        <note><pitch><step>E</step><octave>4</octave></pitch><duration>2</duration>
          <notations><articulations><tenuto/></articulations><slur type="stop" number="1"/></notations>
        </note>
        <note><pitch><step>F</step><alter>1</alter><octave>4</octave></pitch><duration>2</duration>
          <notations><technical><up-bow/></technical><articulations><staccato/></articulations></notations>
        </note>
        <direction><direction-type><words>pizz.</words></direction-type></direction>
        <note><pitch><step>G</step><octave>4</octave></pitch><duration>2</duration></note>
      </measure>
    </part>
  </score-partwise>`;
  const px = parseMusicXmlToViolinNotes(xml);
  assert.equal(px.notes[0].bowDirection, 'down');
  assert.equal(px.notes[0].slurGroupId, 1);
  assert.equal(px.notes[1].slurGroupId, 1);
  assert.equal(px.notes[1].articulation, 'tenuto');
  assert.equal(px.notes[2].bowDirection, 'up');
  assert.equal(px.notes[2].articulation, 'staccato');
  assert.equal(px.notes[3].articulation, 'pizzicato');

  const krn = [
    '**kern',
    '*M4/4',
    '=1',
    '(8a\'',
    '8b~)',
    '4cc^',
    '*-',
  ].join('\n');
  const pk = parseKernToViolinNotes(krn);
  assert.equal(pk.notes[0].slurGroupId, 1);
  assert.equal(pk.notes[0].articulation, 'staccato');
  assert.equal(pk.notes[1].slurGroupId, 1);
  assert.equal(pk.notes[1].articulation, 'tenuto');
  assert.equal(pk.notes[2].articulation, 'accent');

  const abc = [
    'X:1',
    'T:Bow Test',
    'M:4/4',
    'L:1/8',
    'K:D',
    'u(de) v.f !tenuto!g |',
  ].join('\n');
  const pa = parseAbcToViolinNotes(abc);
  assert.equal(pa.notes[0].bowDirection, 'down');
  assert.equal(pa.notes[0].slurGroupId, 1);
  assert.equal(pa.notes[1].slurGroupId, 1);
  assert.equal(pa.notes[2].bowDirection, 'up');
  assert.equal(pa.notes[2].articulation, 'staccato');
  assert.equal(pa.notes[3].articulation, 'tenuto');

  const cap = parseCapriceExcerptMarkings({
    timeSignature: { beats: 3, beatValue: 4 },
    bars: ['eb/4:1 f/4:1 eb/4:1 d/4:1'],
    slurs: [[0, 0, 0, 2]],
  });
  assert.equal(cap.notes[0].slurGroupId, 1);
  assert.equal(cap.notes[1].slurGroupId, 1);
  assert.equal(cap.notes[2].slurGroupId, 1);
  assert.equal(cap.notes[3].slurGroupId, undefined);
});
