import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import zlib from 'node:zlib';
import esbuild from 'esbuild';
import {
  GUITAR_MIN_MIDI,
  GUITAR_MAX_MIDI,
  GUITAR_MAX_POLYPHONY,
  isOnGuitarMusicalGrid,
  computeOnsetDensityP80,
  capGuitarChordVoices,
  parseMidiToGuitarNotes,
  parseMusicXmlToGuitarNotes,
  parseMxlToGuitarNotes,
  parseKernToGuitarNotes,
  parseAbcToGuitarNotes,
  parseAlphaTabJsonToGuitarNotes,
  normalizeAndAuditGuitarScore,
} from './guitar_score_parser.mjs';

const ROOT = process.cwd();
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pianovis-guitar-scores-'));

// Node runtime shim so relative `/guitar-scores/*.json` fetches resolve cleanly against `public/`
const originalFetch = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const rawUrl = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  const pathname = new URL(rawUrl, 'https://piano.ypw.io').pathname;
  if (pathname.startsWith('/guitar-scores/')) {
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
  const outfile = path.join(tmpDir, 'guitarSheetHarness.cjs');
  await esbuild.build({
    stdin: {
      contents: `
        import React from 'react';
        import { renderToStaticMarkup } from 'react-dom/server';
        import GuitarSheetDefault, {
          GuitarSheetMusicView,
          buildGuitarMeasures,
          engraveGuitarSystems,
        } from './src/components/GuitarSheetMusicView.tsx';
        export {
          React,
          renderToStaticMarkup,
          GuitarSheetDefault,
          GuitarSheetMusicView,
          buildGuitarMeasures,
          engraveGuitarSystems,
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

const catalogMod = await loadBundledModule('src/data/guitar/guitarCatalog.ts', 'guitarCatalog.mjs');
const metaEnMod = await loadBundledModule('src/data/guitar/guitarMetaEn.ts', 'guitarMetaEn.mjs');
const catalogLoaderMod = await loadBundledModule(
  'src/data/guitar/guitarCatalogLoader.ts',
  'guitarCatalogLoader.mjs',
);
const metaEnLoaderMod = await loadBundledModule(
  'src/data/guitar/guitarMetaEnLoader.ts',
  'guitarMetaEnLoader.mjs',
);
const slugsMod = await loadBundledModule('src/data/songSlugs.ts', 'songSlugs.mjs');
const violinCatalogMod = await loadBundledModule(
  'src/data/violin/violinCatalog.ts',
  'violinCatalog.mjs',
);
const sheetMod = await loadSheetTestHarness();
const fingeringMod = await loadBundledModule('src/utils/guitarFingering.ts', 'guitarFingering.mjs');
const guitarTypesMod = await loadBundledModule('src/types/guitar.ts', 'guitarTypes.mjs');

const {
  GUITAR_CATALOG,
  getGuitarCatalogEntryBySlug,
  getGuitarCatalogEntryById,
  loadGuitarSongBySlug,
} = catalogMod;
const { GUITAR_META_EN } = metaEnMod;
const { getCachedGuitarCatalogModule, loadGuitarCatalogModule } = catalogLoaderMod;
const { getCachedGuitarMetaEn, loadGuitarMetaEn } = metaEnLoaderMod;
const { SONG_SLUGS } = slugsMod;
const { VIOLIN_CATALOG } = violinCatalogMod;
const {
  React,
  renderToStaticMarkup,
  GuitarSheetDefault,
  GuitarSheetMusicView,
  buildGuitarMeasures,
  engraveGuitarSystems,
} = sheetMod;
const { planGuitarPerformance } = fingeringMod;
const { DEFAULT_GUITAR_SETTINGS } = guitarTypesMod;

test.after(() => {
  globalThis.fetch = originalFetch;
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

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
  'TODO:',
  'TBD',
  'Lorem ipsum',
];

const BANNED_PROVENANCE_RE =
  /(?:^$|public\/scores|pianovis|hand[-_\s]?coded|hand[-_\s]?written|synthetic|generated|llm|manual[-_\s]?author)/i;

const FLAGSHIP_SLUGS = [
  'tarrega-recuerdos-de-la-alhambra-guitar',
  'romance-anonimo-guitar',
  'albeniz-asturias-guitar',
  'tarrega-lagrima-guitar',
  'bach-bourree-bwv996-guitar',
  'bach-prelude-bwv999-guitar',
];

test('guitar_score_parser parses MusicXML (with treble-8vb transpose & TAB skip), MXL, **kern, multi-voice ABC, and SMF MIDI preserving 2–6 string polyphony', () => {
  // 1. MusicXML with <transpose octave-change="-1">, duplicate TAB staff (must be skipped!), pickup, tie, 6-string E major chord
  const sampleXml = `<?xml version="1.0" encoding="UTF-8"?>
  <score-partwise version="3.1">
    <part-list><score-part id="P1"><part-name>Classical Guitar</part-name></score-part></part-list>
    <part id="P1">
      <measure number="0" implicit="yes">
        <attributes>
          <divisions>4</divisions>
          <key><fifths>4</fifths><mode>major</mode></key>
          <time><beats>4</beats><beat-type>4</beat-type></time>
          <clef number="1"><sign>G</sign><line>2</line></clef>
          <clef number="2"><sign>TAB</sign><line>5</line></clef>
          <transpose><chromatic>0</chromatic><octave-change>-1</octave-change></transpose>
        </attributes>
        <direction><sound tempo="72"/></direction>
        <direction><direction-type><dynamics><f/></dynamics></direction-type></direction>
        <note><pitch><step>B</step><octave>4</octave></pitch><duration>4</duration><staff>1</staff></note>
      </measure>
      <measure number="1">
        <note><pitch><step>E</step><octave>3</octave></pitch><duration>8</duration><voice>1</voice><staff>1</staff></note>
        <note><chord/><pitch><step>B</step><octave>3</octave></pitch><duration>8</duration><voice>1</voice><staff>1</staff></note>
        <note><chord/><pitch><step>E</step><octave>4</octave></pitch><duration>8</duration><voice>1</voice><staff>1</staff></note>
        <note><chord/><pitch><step>G</step><alter>1</alter><octave>4</octave></pitch><duration>8</duration><voice>1</voice><staff>1</staff></note>
        <note><chord/><pitch><step>B</step><octave>4</octave></pitch><duration>8</duration><voice>1</voice><staff>1</staff></note>
        <note><chord/><pitch><step>E</step><octave>5</octave></pitch><duration>8</duration><voice>1</voice><staff>1</staff><tie type="start"/></note>
        <note><pitch><step>E</step><octave>5</octave></pitch><duration>4</duration><voice>1</voice><staff>1</staff><tie type="stop"/></note>
        <note><pitch><step>D</step><alter>1</alter><octave>5</octave></pitch><duration>4</duration><voice>1</voice><staff>1</staff></note>
        <backup><duration>16</duration></backup>
        <note><pitch><step>E</step><octave>3</octave></pitch><duration>16</duration><voice>2</voice><staff>2</staff></note>
      </measure>
    </part>
  </score-partwise>`;

  const parsedXml = parseMusicXmlToGuitarNotes(sampleXml);
  assert.equal(parsedXml.pickupBeats, 1);
  // Staff 2 TAB note MUST be skipped; tie merges E5; total = 1 pickup + 6 chord + 1 D#5 = 8
  assert.equal(parsedXml.notes.length, 8);
  assert.equal(
    Math.min(...parsedXml.notes.map((n) => n.midi)),
    40,
    'Written E3 with <octave-change>-1 must sound as E2 (40)',
  );

  const xmlNorm = normalizeAndAuditGuitarScore({
    ...parsedXml,
    notes: [
      ...parsedXml.notes,
      ...Array.from({ length: 12 }, (_, k) => ({
        midi: 52 + (k % 8),
        startBeat: 5 + k * 0.5,
        durationBeats: 0.5,
        velocity: 0.78,
      })),
    ],
  });
  assert.equal(xmlNorm.ok, true);
  assert.equal(xmlNorm.stats.maxPolyphony, 6);
  assert.equal(xmlNorm.stats.sixNoteCount, 1);
  assert.ok(xmlNorm.payload.preview.length >= 16 && xmlNorm.payload.preview.length <= 80);

  // 2. Cap >6 simultaneous voices cleanly keeping bass + melody + 4 inner voices
  const eightVoice = [40, 45, 50, 55, 59, 64, 67, 76].map((midi) => ({
    midi,
    startBeat: 0,
    durationBeats: 1,
    velocity: 0.8,
  }));
  const capped = capGuitarChordVoices(eightVoice, GUITAR_MAX_POLYPHONY);
  assert.equal(capped.length, 6);
  assert.equal(capped[0].midi, 40, 'Must retain lowest bass voice');
  assert.equal(capped[5].midi, 76, 'Must retain highest melody voice');

  // 3. MXL container
  const buildZip = (entries) => {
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
  const parsedMxl = parseMxlToGuitarNotes(
    buildZip([
      {
        name: 'META-INF/container.xml',
        content: '<container><rootfiles><rootfile full-path="score.xml"/></rootfiles></container>',
      },
      { name: 'score.xml', content: sampleXml },
    ]),
  );
  assert.equal(parsedMxl.notes.length, 8);

  // 4. Humdrum **kern 5-note guitar voicing
  const krn = [
    '!!!OTL: Lute Chord Test',
    '**kern\t**kern',
    '*M4/4\t*M4/4',
    '*k[]\t*k[]',
    '*MM84\t*MM84',
    '=1\t=1',
    '4AA 4E 4A\t4c 4e',
    '4G\t4d',
    '*-\t*-',
  ].join('\n');
  const parsedKrn = parseKernToGuitarNotes(krn);
  assert.equal(parsedKrn.notes.filter((n) => Math.abs(n.startBeat) < 1e-6).length, 5);

  // 5. Multi-voice ABC guitar snippet (bass + treble)
  const abc = [
    'X:1',
    'T:Guitar Two Voice',
    'M:3/4',
    'L:1/8',
    'Q:1/4=96',
    'K:Em octave=-1',
    'V:1',
    '[GB]2 e2 g2 | f2 d2 B2 |',
    'V:2',
    'E,6 | G,6 |',
  ].join('\n');
  const parsedAbc = parseAbcToGuitarNotes(abc);
  assert.equal(parsedAbc.notes.filter((n) => Math.abs(n.startBeat) < 1e-6).length, 3);
  assert.equal(Math.min(...parsedAbc.notes.map((n) => n.midi)), 40);

  // 6. SMF Type 0 polyphonic nylon guitar MIDI (GM Program 24, 6-string E major)
  const midiBytes = Buffer.from([
    0x4d, 0x54, 0x68, 0x64, 0x00, 0x00, 0x00, 0x06, 0x00, 0x00, 0x00, 0x01, 0x01, 0xe0,
    0x4d, 0x54, 0x72, 0x6b, 0x00, 0x00, 0x00, 0x2c,
    0x00, 0xc0, 24, // Program 24 (Nylon Guitar)
    0x00, 0x90, 40, 96, // E2
    0x00, 0x90, 47, 92, // B2
    0x00, 0x90, 52, 92, // E3
    0x00, 0x90, 56, 94, // G#3
    0x00, 0x90, 59, 92, // B3
    0x00, 0x90, 64, 98, // E4
    0x83, 0x60, 0x80, 40, 0,
    0x00, 0x80, 47, 0,
    0x00, 0x80, 52, 0,
    0x00, 0x80, 56, 0,
    0x00, 0x80, 59, 0,
    0x00, 0x80, 64, 0,
    0x00, 0xff, 0x2f, 0x00,
  ]);
  const parsedMidi = parseMidiToGuitarNotes(midiBytes, { preferGuitarProgram: true });
  assert.equal(parsedMidi.notes.length, 6);

  // 7. AlphaTab JSON (jitashe.org GTP v2 schema): verify string numbering, capo, repeat + 1st/2nd ending, tie merge, dead-note skip
  const alphaTabSample = {
    title: 'AlphaTab Test',
    artist: 'Test Artist',
    masterbars: [
      {
        start: 0,
        timesignaturenumerator: 4,
        timesignaturedenominator: 4,
        keysignature: 0,
        tempoautomations: [{ type: 0, value: 80 }],
      },
      { start: 3840, isrepeatstart: true },
      { start: 7680, alternateendings: 1, repeatcount: 2 },
      { start: 11520, alternateendings: 2 },
    ],
    tracks: [
      {
        name: 'Steel Guitar',
        playbackinfo: { program: 25 },
        staves: [
          {
            capo: 0,
            stringtuning: { tunings: [64, 59, 55, 50, 45, 40] },
            bars: [
              {
                voices: [
                  {
                    beats: [
                      {
                        duration: 4,
                        displayduration: 960,
                        dynamics: 4,
                        notes: [
                          { id: 1, string: 6, fret: 0 }, // E4 = 64
                          { id: 2, string: 5, fret: 1 }, // C4 = 60
                          { id: 3, string: 4, fret: 0 }, // G3 = 55
                          { id: 4, string: 2, fret: 3 }, // C3 = 48
                          { id: 5, string: 1, fret: 0, isdead: true }, // dead note skipped
                        ],
                      },
                      {
                        duration: 4,
                        displayduration: 960,
                        dynamics: 4,
                        notes: [
                          { id: 6, string: 6, fret: 0, istiedestination: true, tieoriginnoteid: 1 },
                        ],
                      },
                      { duration: 2, displayduration: 1920, notes: [] },
                    ],
                  },
                ],
              },
              {
                voices: [
                  {
                    beats: [
                      { duration: 1, displayduration: 3840, notes: [{ id: 10, string: 1, fret: 3 }] }, // G2 = 43 (played twice)
                    ],
                  },
                ],
              },
              {
                voices: [
                  {
                    beats: [
                      { duration: 1, displayduration: 3840, notes: [{ id: 20, string: 1, fret: 1 }] }, // F2 = 41 (1st ending only)
                    ],
                  },
                ],
              },
              {
                voices: [
                  {
                    beats: [
                      { duration: 1, displayduration: 3840, notes: [{ id: 30, string: 1, fret: 0 }] }, // E2 = 40 (2nd ending only)
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  };
  const parsedAt = parseAlphaTabJsonToGuitarNotes(alphaTabSample);
  assert.equal(parsedAt.expandedBars, 5, 'Should expand to [0, 1, 2, 1, 3]');
  const bar0Midis = parsedAt.notes
    .filter((n) => Math.abs(n.startBeat) < 1e-6)
    .map((n) => n.midi)
    .sort((a, b) => a - b);
  assert.deepEqual(bar0Midis, [48, 55, 60, 64], 'AlphaTab string 1..6 must map low-to-high -> C major chord');
  const tiedE4 = parsedAt.notes.find((n) => n.midi === 64 && Math.abs(n.startBeat) < 1e-6);
  assert.equal(tiedE4?.durationBeats, 2, 'Tied E4 should merge across two quarter beats');
  assert.deepEqual(
    parsedAt.notes.filter((n) => n.startBeat >= 4).map((n) => n.midi),
    [43, 41, 43, 40],
    'Repeats and 1st/2nd alternate endings must unfold accurately',
  );
  // Also verify capo transposition (+2 semitones)
  const capoSample = structuredClone(alphaTabSample);
  capoSample.tracks[0].staves[0].capo = 2;
  const parsedCapo = parseAlphaTabJsonToGuitarNotes(capoSample);
  assert.deepEqual(
    parsedCapo.notes.filter((n) => Math.abs(n.startBeat) < 1e-6).map((n) => n.midi).sort((a, b) => a - b),
    [50, 57, 62, 66],
    'Capo 2 must transpose C major chord up to D major',
  );
});

test('GUITAR_CATALOG has 200+ verified works across all 6 unified categories, zero Piano/Violin collisions, and split lazy metadata', () => {
  assert.ok(Array.isArray(GUITAR_CATALOG));
  assert.ok(
    GUITAR_CATALOG.length >= 200,
    `Expected >= 200 authentic guitar catalog entries, got ${GUITAR_CATALOG.length}`,
  );

  const pianoKeys = new Set(Object.keys(SONG_SLUGS));
  const pianoSlugs = new Set(Object.values(SONG_SLUGS));
  const violinIds = new Set(VIOLIN_CATALOG.map((e) => e.id));
  const violinSlugs = new Set(VIOLIN_CATALOG.map((e) => e.slug));
  const seenIds = new Set();
  const seenSlugs = new Set();
  const catCounts = new Map();

  for (const entry of GUITAR_CATALOG) {
    assert.equal(seenIds.has(entry.id), false, `Duplicate guitar id: ${entry.id}`);
    assert.equal(seenSlugs.has(entry.slug), false, `Duplicate guitar slug: ${entry.slug}`);
    seenIds.add(entry.id);
    seenSlugs.add(entry.slug);

    assert.equal(pianoKeys.has(entry.id) || pianoSlugs.has(entry.id), false, `Piano collision on id ${entry.id}`);
    assert.equal(pianoKeys.has(entry.slug) || pianoSlugs.has(entry.slug), false, `Piano collision on slug ${entry.slug}`);
    assert.equal(violinIds.has(entry.id) || violinSlugs.has(entry.id), false, `Violin collision on id ${entry.id}`);
    assert.equal(violinIds.has(entry.slug) || violinSlugs.has(entry.slug), false, `Violin collision on slug ${entry.slug}`);

    assert.equal(entry.instrument, 'guitar');
    assert.ok(Array.isArray(entry.previewNotes) && entry.previewNotes.length === 0, `${entry.id} must keep previewNotes empty []`);
    assert.equal(entry.detailedIntroEn, undefined, `${entry.id} must not inline detailedIntroEn`);
    assert.equal(entry.practiceTipsEn, undefined, `${entry.id} must not inline practiceTipsEn`);
    assert.ok(entry.sourceRepo && !BANNED_PROVENANCE_RE.test(entry.sourceRepo), `${entry.id} missing valid sourceRepo`);

    const en = GUITAR_META_EN[entry.id];
    assert.ok(en, `${entry.id} missing from GUITAR_META_EN`);
    assert.ok(typeof en.detailedIntroEn === 'string' && en.detailedIntroEn.length >= 45);
    assert.equal(CJK_RE.test(en.detailedIntroEn), false, `${entry.id} detailedIntroEn has CJK`);
    assert.ok(Array.isArray(en.practiceTipsEn) && en.practiceTipsEn.length >= 2);
    assert.equal(en.practiceTipsEn.some((t) => CJK_RE.test(String(t))), false, `${entry.id} practiceTipsEn has CJK`);

    const copyBlob = [entry.description, entry.detailedIntro, en.detailedIntroEn, ...entry.practiceTips, ...en.practiceTipsEn].join('\n');
    for (const phrase of BANNED_COPY) {
      assert.equal(copyBlob.includes(phrase), false, `${entry.id} contains banned phrase: ${phrase}`);
    }

    catCounts.set(entry.category, (catCounts.get(entry.category) ?? 0) + 1);
  }

  for (const cat of ['beginner', 'etude', 'classical', 'modern', 'ost', 'pop']) {
    assert.ok((catCounts.get(cat) ?? 0) >= 15, `Category '${cat}' expected >= 15 entries, got ${catCounts.get(cat) ?? 0}`);
  }

  for (const slug of FLAGSHIP_SLUGS) {
    assert.ok(getGuitarCatalogEntryBySlug(slug), `Flagship classical slug missing: ${slug}`);
  }
  assert.ok(getGuitarCatalogEntryById(GUITAR_CATALOG[0].id));
});

test('All external guitar score JSONs satisfy range 40..88, offGrid < 2%, maxPoly <= 6, preview [16..80], tempo sanity, and authentic 3/4/5/6-note chords', async () => {
  let tot3 = 0;
  let tot4 = 0;
  let tot5 = 0;
  let tot6 = 0;
  let globalMaxPoly = 0;

  for (const entry of GUITAR_CATALOG) {
    const filePath = path.join(ROOT, 'public', entry.scoreUrl);
    assert.equal(fs.existsSync(filePath), true, `Missing JSON: ${entry.scoreUrl}`);
    const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));

    assert.ok(data.sourceRepo && !BANNED_PROVENANCE_RE.test(data.sourceRepo), `${entry.id} JSON bad sourceRepo`);
    assert.ok(data.sourceFile && !/public\/scores/i.test(data.sourceFile), `${entry.id} JSON bad sourceFile`);
    assert.equal(data.notes.length, entry.noteCount, `${entry.id} noteCount mismatch`);
    assert.ok(Array.isArray(data.dynamics) && data.dynamics.length > 0, `${entry.id} missing dynamics`);
    assert.ok(Array.isArray(data.preview) && data.preview.length >= 16 && data.preview.length <= 80, `${entry.id} preview len out of [16..80]`);

    let offGrid = 0;
    const onsetCounts = new Map();
    for (const n of data.notes) {
      assert.ok(Number.isInteger(n.midi) && n.midi >= GUITAR_MIN_MIDI && n.midi <= GUITAR_MAX_MIDI, `${entry.id} midi=${n.midi} out of range`);
      assert.ok(n.durationBeats > 0, `${entry.id} non-positive duration`);
      if (!isOnGuitarMusicalGrid(n.startBeat) || !isOnGuitarMusicalGrid(n.durationBeats)) offGrid++;
      const bk = Math.round(n.startBeat * 32);
      onsetCounts.set(bk, (onsetCounts.get(bk) ?? 0) + 1);
    }
    assert.ok(offGrid / data.notes.length < 0.02, `${entry.id} offGrid >= 2%`);

    const sizes = [...onsetCounts.values()];
    const maxPoly = Math.max(...sizes);
    assert.ok(maxPoly <= GUITAR_MAX_POLYPHONY, `${entry.id} maxPoly=${maxPoly} > 6`);
    tot3 += sizes.filter((c) => c === 3).length;
    tot4 += sizes.filter((c) => c === 4).length;
    tot5 += sizes.filter((c) => c === 5).length;
    tot6 += sizes.filter((c) => c === 6).length;
    if (maxPoly > globalMaxPoly) globalMaxPoly = maxPoly;

    const p80 = computeOnsetDensityP80(data.notes, data.totalBeats, entry.bpm);
    assert.ok(p80 <= 14.0, `${entry.id} extreme onset density p80=${p80}`);
  }

  assert.equal(globalMaxPoly, 6, `Expected 6-string chords in repertoire, got maxPoly=${globalMaxPoly}`);
  assert.ok(tot3 > 0 && tot4 > 0 && tot5 > 0 && tot6 > 0, `Expected 3/4/5/6-note chords (3N=${tot3}, 4N=${tot4}, 5N=${tot5}, 6N=${tot6})`);

  // Verify lazy loader & full loadGuitarSongBySlug pipeline
  const catMod = await loadGuitarCatalogModule();
  assert.equal(getCachedGuitarCatalogModule(), catMod);
  const enMod = await loadGuitarMetaEn();
  assert.equal(getCachedGuitarMetaEn(), enMod);
  const loaded = await loadGuitarSongBySlug('tarrega-recuerdos-de-la-alhambra-guitar');
  assert.equal(loaded.instrument, 'guitar');
  assert.ok(loaded.notes.length >= 200);
});

test('GuitarSheetMusicView engraves synchronized Treble-8vb + 6-line TAB, multi-string chords, barre brackets, and virtualizes long scores', async () => {
  assert.equal(GuitarSheetDefault, GuitarSheetMusicView);

  let verifiedFourPlusChord = false;
  let verifiedVirtualization = false;

  for (const slug of ['tarrega-recuerdos-de-la-alhambra-guitar', 'albeniz-asturias-guitar', 'romance-anonimo-guitar']) {
    const song = await loadGuitarSongBySlug(slug);
    const plans = planGuitarPerformance(song.notes, { bpm: song.bpm, timeSignature: song.timeSignature });
    const planMap = new Map(plans.map((p) => [p.noteId, p]));

    const measures = buildGuitarMeasures(
      song.timeSignature,
      song.timeSignatureChanges,
      song.pickupBeats,
      song.totalBeats,
    );
    assert.ok(measures.length > 0, `${slug}: expected measures`);

    const mockSnapshot = {
      currentBeat: 0,
      currentTimeSec: 0,
      totalBeats: song.totalBeats,
      totalTimeSec: (song.totalBeats / song.bpm) * 60,
      isPlaying: false,
      activeNotes: [],
      tempoScale: 1,
      effectiveBpm: song.bpm,
      loopA: null,
      loopB: null,
      loopEnabled: false,
    };

    const html = renderToStaticMarkup(
      React.createElement(GuitarSheetMusicView, {
        song,
        plans,
        snapshot: mockSnapshot,
        settings: { ...DEFAULT_GUITAR_SETTINGS, sheetMode: 'both' },
        theme: 'dark',
        language: 'en',
        onSeekBeat: () => {},
        onChangeSheetMode: () => {},
      }),
    );
    assert.ok(html.includes('<svg'), `${slug}: expected rendered SVG`);
    assert.ok(html.includes('>8<') || html.includes('8vb') || html.includes('treble'), `${slug}: expected Treble-8vb clef cue`);
    assert.ok(html.includes('>T<') && html.includes('>A<') && html.includes('>B<'), `${slug}: expected 6-line TAB clef`);

    const wideSystems = engraveGuitarSystems(song, planMap, { ...DEFAULT_GUITAR_SETTINGS, sheetMode: 'both' }, 1040);
    assert.ok(wideSystems.length > 0);
    if (wideSystems.length > 24) {
      const svgCount = (html.match(/<svg\b/g) ?? []).length;
      assert.ok(svgCount < wideSystems.length, `${slug}: expected viewport virtualization (${svgCount} < ${wideSystems.length})`);
      verifiedVirtualization = true;
    }

    for (const width of [1240, 768, 375]) {
      const systems = engraveGuitarSystems(song, planMap, { ...DEFAULT_GUITAR_SETTINGS, sheetMode: 'both' }, width);
      for (const sys of systems) {
        assert.ok(sys.logicalWidth >= 300 && sys.svgHeight > 120, `${slug} (w=${width}): invalid SVG dimensions ${sys.logicalWidth}x${sys.svgHeight}`);
        for (const c of sys.chords ?? []) {
          assert.ok(c.x >= 0 && c.x <= sys.logicalWidth, `${slug} (w=${width}): chord x=${c.x} outside [0..${sys.logicalWidth}]`);
          if ((c.segments?.length ?? 0) >= 4 || (c.tabNotes?.length ?? 0) >= 4) {
            verifiedFourPlusChord = true;
          }
        }
        for (const ml of sys.measures ?? []) {
          if (ml.spec.measureNumber > 0) {
            assert.ok(ml.numBaseY - 9 + sys.topShift >= 0, `${slug} (w=${width}, m.${ml.spec.measureNumber}): measure number clipped at top`);
          }
        }
      }
    }

    // Verify TAB-only and Staff-only render cleanly
    const tabHtml = renderToStaticMarkup(
      React.createElement(GuitarSheetMusicView, {
        song,
        plans,
        snapshot: mockSnapshot,
        settings: { ...DEFAULT_GUITAR_SETTINGS, sheetMode: 'tab' },
        theme: 'light',
        language: 'zh',
        onSeekBeat: () => {},
        onChangeSheetMode: () => {},
      }),
    );
    assert.ok(tabHtml.includes('<svg'), `${slug}: TAB-only mode must render SVG`);

    const staffHtml = renderToStaticMarkup(
      React.createElement(GuitarSheetMusicView, {
        song,
        plans,
        snapshot: mockSnapshot,
        settings: { ...DEFAULT_GUITAR_SETTINGS, sheetMode: 'staff' },
        theme: 'dark',
        language: 'en',
        onSeekBeat: () => {},
        onChangeSheetMode: () => {},
      }),
    );
    assert.ok(staffHtml.includes('<svg'), `${slug}: Staff-only mode must render SVG`);
  }

  assert.equal(verifiedFourPlusChord, true, 'Expected >=4-note chord engraving across flagship classical scores');
  assert.equal(verifiedVirtualization, true, 'Expected viewport virtualization on a >24-system guitar piece');
});
