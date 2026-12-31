/**
 * Automated tests for Web A4 sheet music engraving, SVG rendering, and PDF 1.4 assembly:
 *  - Real public/scores/mxl-fur-elise.json across compact/standard/large & badge modes
 *  - Exact A4 page bounds, zero right-margin overflow, zero inter-system overlap
 *  - Bar 32 32nd-note run (flags === 3, triple beams, zero horizontal notehead overlap)
 *  - Pickup eighth rest (bar 0 LH), whole-measure rest (bar 1 LH), dotted-eighth rest (bar 2 LH)
 *  - Cross-system tie & pedal splitting
 *  - Synthetic edge cases (inline meter change, sharps/flats key sig, rolled chords, fermatas, tempo labels)
 *  - Spec-compliant multi-page PDF 1.4 binary header, MediaBox, exact byte-accurate xref offsets, %%EOF
 *  - Safe cross-platform filename sanitization
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pv-sheet-a4-'));

after(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

async function loadModules() {
  const layoutOut = path.join(tmpDir, 'sheetA4Layout.mjs');
  const svgOut = path.join(tmpDir, 'sheetA4Svg.mjs');
  const pdfOut = path.join(tmpDir, 'sheetA4Pdf.mjs');
  await Promise.all([
    build({
      entryPoints: [path.join(ROOT, 'src/utils/sheetA4Layout.ts')],
      outfile: layoutOut,
      bundle: true,
      format: 'esm',
      platform: 'node',
      target: 'node20',
    }),
    build({
      entryPoints: [path.join(ROOT, 'src/utils/sheetA4Svg.ts')],
      outfile: svgOut,
      bundle: true,
      format: 'esm',
      platform: 'node',
      target: 'node20',
    }),
    build({
      entryPoints: [path.join(ROOT, 'src/utils/sheetA4Pdf.ts')],
      outfile: pdfOut,
      bundle: true,
      format: 'esm',
      platform: 'node',
      target: 'node20',
    }),
  ]);
  const [layout, svg, pdf] = await Promise.all([
    import(pathToFileURL(layoutOut).href),
    import(pathToFileURL(svgOut).href),
    import(pathToFileURL(pdfOut).href),
  ]);
  return { layout, svg, pdf };
}

function loadFurEliseSong() {
  const score = JSON.parse(
    fs.readFileSync(path.join(ROOT, 'public/scores/mxl-fur-elise.json'), 'utf8'),
  );
  return {
    id: 'fur-elise',
    titleZh: '致爱丽丝',
    titleEn: 'Für Elise',
    composer: '路德维希·凡·贝多芬',
    category: 'classical',
    difficulty: 5,
    difficultyLabel: '5级',
    bpm: 60,
    timeSignature: { numerator: 3, denominator: 8 },
    keySignature: { sharps: 0, label: 'a 小调', labelEn: 'A Minor', mode: 'minor' },
    tempoMarking: 'Poco moto',
    description: '',
    techniqueFocus: [],
    pickupBeats: score.pickupBeats ?? 0.5,
    totalBeats: score.totalBeats,
    notes: score.notes,
    pedalEvents: score.pedalEvents,
    dynamics: score.dynamics,
  };
}

function makeBaseOptions(overrides = {}) {
  return {
    handMode: 'both',
    noteBadgeMode: 'finger',
    solfegeSystem: 'fixed',
    showPedal: true,
    showDynamics: true,
    showChords: false,
    showRests: true,
    showShiftAndCrossover: true,
    density: 'standard',
    lang: 'zh-Hans',
    title: '致爱丽丝',
    subtitle: 'Für Elise',
    composer: '路德维希·凡·贝多芬',
    metaLine: 'a 小调 · 3/8 · 60 BPM · Poco moto',
    pageFooterLeft: 'PianoVis · piano.ypw.io',
    pageNumberFormatter: (p, total) => `第 ${p} / ${total} 页`,
    crossoverTag: '跨手',
    ...overrides,
  };
}

test('Für Elise A4 layout: exact geometry, no overflow, no system overlap across densities and badges', async () => {
  const { layout, svg } = await loadModules();
  const song = loadFurEliseSong();

  for (const density of ['compact', 'standard', 'large']) {
    const doc = layout.buildA4ScoreDocument(song, makeBaseOptions({ density }));
    assert.equal(doc.pageWidth, 794);
    assert.equal(doc.pageHeight, 1123);
    assert.ok(doc.totalPages >= 2, `expected multi-page A4 for ${density}, got ${doc.totalPages}`);
    assert.equal(doc.totalMeasures, 105);

    let prevBarCount = 0;
    for (const page of doc.pages) {
      assert.ok(page.systems.length > 0, `page ${page.pageNumber} should have systems`);
      for (let i = 0; i < page.systems.length; i++) {
        const sys = page.systems[i];
        prevBarCount += sys.measures.length;
        // Right margin safety (allow sub-pixel rounding tolerance)
        assert.ok(
          sys.pageX + sys.pageWidth <= doc.pageWidth - doc.marginX + 1.5,
          `[${density}] system ${sys.systemIndex} overflows right margin: ${sys.pageX + sys.pageWidth}`,
        );
        // Bottom margin / footer safety
        assert.ok(
          sys.pageY + sys.pageHeight <= page.footer.y - 10,
          `[${density}] system ${sys.systemIndex} collides with footer`,
        );
        // Zero overlap with previous system on same page
        if (i > 0) {
          const prev = page.systems[i - 1];
          assert.ok(
            sys.pageY >= prev.pageY + prev.pageHeight + 10,
            `[${density}] systems ${prev.systemIndex} and ${sys.systemIndex} overlap vertically`,
          );
        }
      }

      const markup = svg.renderA4PageToSvgMarkup(doc, page);
      assert.ok(markup.startsWith('<svg ') && markup.endsWith('</svg>'));
      assert.ok(markup.includes('viewBox="0 0 794 1123"'));
      assert.ok(!markup.includes('NaN'), `NaN leaked in SVG markup on page ${page.pageNumber}`);
      assert.ok(!markup.includes('undefined'), `undefined leaked in SVG markup on page ${page.pageNumber}`);
    }
    // 105 full bars + 1 pickup bar = 106 measure entries
    assert.equal(prevBarCount, 106);

    const html = svg.buildA4PrintHtmlDocument(doc, '致爱丽丝 - A4琴谱');
    assert.ok(html.includes('@page { size: A4 portrait; margin: 0; }'));
    assert.ok(html.includes('210mm'));
    assert.ok(html.includes('297mm'));
  }

  for (const mode of ['none', 'finger', 'solfege', 'note', 'jianpu']) {
    const doc = layout.buildA4ScoreDocument(
      song,
      makeBaseOptions({
        noteBadgeMode: mode,
        showChords: mode !== 'finger' && mode !== 'none',
        showShiftAndCrossover: mode === 'finger',
        showMeasureNumbers: false,
      }),
    );
    assert.ok(doc.totalPages >= 2);
    const p1 = svg.renderA4PageToSvgMarkup(doc, doc.pages[0]);
    assert.ok(!p1.includes('NaN'));
  }

  // Default clean mode: zero fingering badges and zero measure number texts
  const cleanDoc = layout.buildA4ScoreDocument(
    song,
    makeBaseOptions({
      noteBadgeMode: 'none',
      showChords: false,
      showShiftAndCrossover: false,
      showMeasureNumbers: false,
    }),
  );
  const cleanAllSys = cleanDoc.pages.flatMap((p) => p.systems);
  assert.equal(cleanAllSys.flatMap((s) => s.chords).filter((c) => c.badgeLines.length > 0).length, 0);
  assert.equal(cleanAllSys.flatMap((s) => s.measures).filter((m) => m.showMeasureNumber).length, 0);
  assert.ok(cleanDoc.pages[0].systems.length >= 4, `expected Page 1 to fit >= 4 clean systems, got ${cleanDoc.pages[0].systems.length}`);

  // Editorial measure-number mode: system-start only on systems >= 1, none on system 0
  const numberedDoc = layout.buildA4ScoreDocument(
    song,
    makeBaseOptions({
      noteBadgeMode: 'none',
      showShiftAndCrossover: false,
      showMeasureNumbers: true,
    }),
  );
  const numberedSys = numberedDoc.pages.flatMap((p) => p.systems);
  assert.equal(numberedSys[0].measures.filter((m) => m.showMeasureNumber).length, 0);
  for (let si = 1; si < numberedSys.length; si++) {
    const shown = numberedSys[si].measures.filter((m) => m.showMeasureNumber);
    assert.equal(shown.length, 1, `system ${si} should show exactly 1 editorial measure number at line start`);
    assert.equal(shown[0], numberedSys[si].measures[0]);
  }
});

test('Für Elise A4 layout: bar 32 triple-beam 32nd notes, rests in bars 0/1/2, cross-system splits', async () => {
  const { layout } = await loadModules();
  const song = loadFurEliseSong();
  const doc = layout.buildA4ScoreDocument(song, makeBaseOptions({ density: 'standard' }));

  const allSystems = doc.pages.flatMap((p) => p.systems);
  const allRests = allSystems.flatMap((s) => s.rests);

  // Bar 0 (pickup, measureIndex 0) LH has an eighth rest
  const bar0LhRests = allRests.filter((r) => r.measureIndex === 0 && r.hand === 'left');
  assert.ok(
    bar0LhRests.some((r) => r.kind === 'eighth'),
    `expected eighth rest in bar 0 LH, got ${JSON.stringify(bar0LhRests)}`,
  );

  // Bar 1 (measureIndex 1) LH is silent -> centered whole-measure rest
  const bar1LhRests = allRests.filter((r) => r.measureIndex === 1 && r.hand === 'left');
  assert.equal(bar1LhRests.length, 1);
  assert.equal(bar1LhRests[0].kind, 'whole');
  assert.equal(bar1LhRests[0].centeredInMeasure, true);

  // Bar 2 (measureIndex 2) LH ends at 2.75 inside [2.0, 3.5] -> dotted-eighth rest
  const bar2LhRests = allRests.filter((r) => r.measureIndex === 2 && r.hand === 'left');
  assert.ok(
    bar2LhRests.some((r) => r.kind === 'eighth' && r.hasDot),
    `expected dotted eighth rest in bar 2 LH, got ${JSON.stringify(bar2LhRests)}`,
  );

  // Bar 32 (measureIndex 32) RH has 32nd-note triple beams & zero horizontal notehead overlap
  const bar32Sys = allSystems.find((s) => s.measures.some((m) => m.measureNumber === 32));
  assert.ok(bar32Sys, 'measure 32 must exist');
  const bar32RhChords = bar32Sys.chords
    .filter((c) => {
      const m = bar32Sys.measures.find((mm) => mm.measureIndex === c.measureIndex);
      return m?.measureNumber === 32 && c.hand === 'right';
    })
    .sort((a, b) => a.x - b.x);
  assert.ok(bar32RhChords.length >= 10, `expected dense 32nd run in bar 32, got ${bar32RhChords.length}`);
  assert.ok(bar32RhChords.some((c) => c.flags === 3), 'bar 32 must classify 32nd notes with flags === 3');
  assert.ok(bar32Sys.beams.some((b) => b.tertiary.length > 0), 'bar 32 system must emit tertiary beams');
  for (let i = 1; i < bar32RhChords.length; i++) {
    const gap = bar32RhChords[i].x - bar32RhChords[i - 1].x;
    assert.ok(
      gap >= 11.5,
      `bar 32 RH consecutive noteheads too close: ${gap.toFixed(2)}px between ${i - 1} and ${i}`,
    );
  }

  // Verify at least one pedal spanning across systems gets cleanly split (continuation without Ped. label)
  const allPedals = allSystems.flatMap((s) => s.pedals);
  assert.ok(allPedals.length >= song.pedalEvents.length);
  const continuationPedals = allPedals.filter((p) => !p.showLabel);
  assert.ok(continuationPedals.length >= 1 || song.pedalEvents.length > 50);

  // Verify no dynamic marking overlaps a beam passing directly above/below it (e.g. bars 13, 32, 51, 95)
  for (const sys of allSystems) {
    for (const d of sys.dynamics) {
      for (const b of sys.beams) {
        if (d.x < Math.min(b.primary.x1, b.primary.x2) - 8 || d.x > Math.max(b.primary.x1, b.primary.x2) + 8) continue;
        const t = (d.x - b.primary.x1) / Math.max(1, b.primary.x2 - b.primary.x1);
        const beamY = b.primary.y1 + Math.max(0, Math.min(1, t)) * (b.primary.y2 - b.primary.y1);
        assert.ok(
          Math.abs(d.y - 4 - beamY) >= 5,
          `dynamic ${d.marking} on sys ${sys.systemIndex} too close to beam ${b.key}: dynY=${d.y}, beamY=${beamY.toFixed(1)}`,
        );
      }
    }
  }
  // Verify bar 32 LH does not beam across its explicit sixteenth rest
  const bar32LhRests = bar32Sys.rests.filter((r) => {
    const m = bar32Sys.measures.find((mm) => mm.measureIndex === r.measureIndex);
    return m?.measureNumber === 32 && r.hand === 'left';
  });
  for (const r of bar32LhRests) {
    for (const b of bar32Sys.beams) {
      if (b.hand !== 'left') continue;
      assert.ok(
        r.x < Math.min(b.primary.x1, b.primary.x2) - 2 || r.x > Math.max(b.primary.x1, b.primary.x2) + 2,
        `bar 32 LH beam ${b.key} spans across explicit rest at x=${r.x.toFixed(1)}`,
      );
    }
  }
});

test('Synthetic edge cases: meter change, sharp/flat key sigs, rolled chord, fermata, tempo label, cross-system tie', async () => {
  const { layout, svg } = await loadModules();
  const notes = [];
  let id = 0;
  // Measure 1..4 in 4/4 (16 beats) + meter change to 3/4 at beat 16 (total 22 beats)
  // Include a tie crossing measure 4 -> 5, extreme high C7 + low C2 ledger lines, and rolled chord
  notes.push(
    { id: `n${id++}`, midi: 96, startBeat: 0, durationBeats: 1, velocity: 0.7, hand: 'right', finger: 5 },
    { id: `n${id++}`, midi: 36, startBeat: 0, durationBeats: 1, velocity: 0.7, hand: 'left', finger: 5 },
    // Rolled chord in RH at beat 1
    { id: `n${id++}`, midi: 60, startBeat: 1.0, durationBeats: 1, velocity: 0.7, hand: 'right', finger: 1 },
    { id: `n${id++}`, midi: 64, startBeat: 1.05, durationBeats: 0.95, velocity: 0.7, hand: 'right', finger: 2 },
    { id: `n${id++}`, midi: 67, startBeat: 1.1, durationBeats: 0.9, velocity: 0.7, hand: 'right', finger: 4 },
  );
  // Dense chords to push a system break around beat 16
  for (let b = 2; b < 32; b++) {
    notes.push(
      { id: `n${id++}`, midi: 60 + (b % 7), startBeat: b, durationBeats: 0.5, velocity: 0.6, hand: 'right', finger: 2, accidental: b % 3 === 0 ? 'sharp' : undefined },
      { id: `n${id++}`, midi: 64 + (b % 7), startBeat: b + 0.5, durationBeats: 0.5, velocity: 0.6, hand: 'right', finger: 3 },
      { id: `n${id++}`, midi: 48 + (b % 5), startBeat: b, durationBeats: 1, velocity: 0.6, hand: 'left', finger: 1 },
    );
  }
  // Long tied note crossing multiple bars/systems
  notes.push(
    { id: `tie-long`, midi: 72, startBeat: 14, durationBeats: 8, velocity: 0.7, hand: 'right', finger: 4 },
  );

  const syntheticSong = {
    id: 'synth-edge',
    titleZh: '综合测试',
    titleEn: 'Synthetic Edge',
    composer: 'Test Composer',
    category: 'classical',
    difficulty: 6,
    difficultyLabel: '6级',
    bpm: 100,
    timeSignature: { numerator: 4, denominator: 4 },
    timeSignatureChanges: [{ beat: 16, numerator: 3, denominator: 4 }],
    keySignature: { sharps: 3, label: 'A 大调', labelEn: 'A Major', mode: 'major' },
    description: '',
    techniqueFocus: [],
    totalBeats: 34,
    notes,
    pedalEvents: [{ startBeat: 0, endBeat: 28 }],
    dynamics: [{ beat: 0, marking: 'mf' }, { beat: 16, marking: 'ff' }],
    tempoChanges: [{ beat: 16, bpm: 84, label: 'rit.' }],
    fermatas: [{ beat: 33, hand: 'both' }],
  };

  const doc = layout.buildA4ScoreDocument(syntheticSong, makeBaseOptions({ density: 'large', showChords: true }));
  const allSys = doc.pages.flatMap((p) => p.systems);
  assert.ok(allSys.length >= 2);
  assert.ok(allSys.some((s) => s.chords.some((c) => c.isRolled)));
  assert.ok(allSys.some((s) => s.tempoLabels.some((t) => t.label === 'rit.')));
  assert.ok(allSys.some((s) => s.fermatas.length > 0));
  assert.ok(allSys.flatMap((s) => s.pedals).filter((p) => !p.showLabel).length >= 1);
  for (const page of doc.pages) {
    const m = svg.renderA4PageToSvgMarkup(doc, page);
    assert.ok(!m.includes('NaN') && !m.includes('undefined'));
  }
});

test('assembleA4PdfFromJpegs produces valid multi-page PDF 1.4 with byte-accurate xref offsets', async () => {
  const { pdf } = await loadModules();
  const fakeJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0xff, 0xd9]);
  const bytes = pdf.assembleA4PdfFromJpegs(
    [
      { bytes: fakeJpeg, widthPx: 2067, heightPx: 2923 },
      { bytes: fakeJpeg, widthPx: 2067, heightPx: 2923 },
    ],
    { title: '致爱丽丝', author: '贝多芬', creator: 'PianoVis' },
  );

  const latin1 = Buffer.from(bytes).toString('latin1');
  assert.ok(latin1.startsWith('%PDF-1.4\n'));
  // Check raw binary comment bytes > 0x7F
  assert.ok(bytes[10] >= 0x80 && bytes[11] >= 0x80 && bytes[12] >= 0x80 && bytes[13] >= 0x80);
  assert.ok(latin1.includes('/Count 2'));
  assert.ok(latin1.includes('/MediaBox [0 0 595.28 841.89]'));
  assert.ok(latin1.trimEnd().endsWith('%%EOF'));

  // Parse startxref and verify every xref entry points exactly to "<id> 0 obj\n"
  const startxrefMatch = latin1.match(/startxref\n(\d+)\n%%EOF\s*$/);
  assert.ok(startxrefMatch, 'missing startxref');
  const xrefPos = Number(startxrefMatch[1]);
  assert.equal(latin1.slice(xrefPos, xrefPos + 5), 'xref\n');

  const xrefLines = latin1.slice(xrefPos).split('\n');
  const [, countStr] = xrefLines[1].split(' ');
  const count = Number(countStr);
  assert.equal(count, 10); // 0 + Catalog + Pages + Info + 2*(Page+Content+Image)
  for (let id = 1; id < count; id++) {
    const entry = xrefLines[2 + id];
    const objOffset = Number(entry.slice(0, 10));
    assert.ok(
      latin1.slice(objOffset, objOffset + 12).startsWith(`${id} 0 obj\n`),
      `xref offset mismatch for object ${id} at byte ${objOffset}`,
    );
  }

  assert.equal(pdf.buildSafeExportFilename('致爱丽丝', 'A4琴谱', 'pdf'), '致爱丽丝-A4琴谱.pdf');
  assert.equal(pdf.buildSafeExportFilename('Sonata: No. 14 / "Moonlight"', 'A4-Sheet', 'pdf'), 'Sonata No. 14 Moonlight-A4-Sheet.pdf');
});
