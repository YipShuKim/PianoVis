/**
 * Automated tests for Web A4 sheet music engraving, SVG rendering, and PDF 1.4 assembly:
 *  - Real public/scores/mxl-fur-elise.json across compact/standard/large & badge modes
 *  - Exact A4 page bounds, zero right-margin overflow, zero inter-system overlap
 *  - Bar 32 32nd-note run (flags === 3, triple beams, zero horizontal notehead overlap)
 *  - Pickup eighth rest (bar 0 LH), whole-measure rest (bar 1 LH), sixteenth and eighth rests (bar 2 LH)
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
  const pedalOut = path.join(tmpDir, 'scorePedal.mjs');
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
    build({
      entryPoints: [path.join(ROOT, 'src/utils/scorePedal.ts')],
      outfile: pedalOut,
      bundle: true,
      format: 'esm',
      platform: 'node',
      target: 'node20',
    }),
  ]);
  const [layout, svg, pdf, pedal] = await Promise.all([
    import(pathToFileURL(layoutOut).href),
    import(pathToFileURL(svgOut).href),
    import(pathToFileURL(pdfOut).href),
    import(pathToFileURL(pedalOut).href),
  ]);
  return { layout, svg, pdf, pedal };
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
    metaLine: 'a 小调 · 3/8 · ♩ = 60 (♪ = 120) · Poco moto',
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
      const beams = page.systems.flatMap(s => s.beams.flatMap(b => [b.primary, ...b.secondary, ...b.tertiary]));
      const polygons = [...markup.matchAll(/<path d="M ([^"]+?) L ([^"]+?) L ([^"]+?) L ([^"]+?) Z" fill="#111111"\/>/g)];
      assert.equal(polygons.length, beams.length);
      for (const [i, seg] of beams.entries()) {
        const xs = polygons[i].slice(1).map(pair => parseFloat(pair));
        const left = Math.min(seg.x1, seg.x2) - (seg.stub === 'left' ? 0 : 0.625);
        const right = Math.max(seg.x1, seg.x2) + (seg.stub === 'right' ? 0 : 0.625);
        assert.deepEqual(xs, [left, right, right, left]);
      }
      const fmt = n => Number(n.toFixed(2));
      for (const p of page.systems.flatMap(s => s.pedals)) {
        const start = p.showLabel ? p.x1 + layout.A4_PEDAL_LABEL_WIDTH : p.x1;
        if (p.x2 <= start + 1 && !p.isCompactBracket) continue;
        const points = [`${fmt(start)} ${fmt(p.y + 2)}`, `${fmt(p.x2)} ${fmt(p.y + 2)}`];
        if (p.isCompactBracket) points.unshift(`${fmt(p.x1)} ${fmt(p.y - 5)}`);
        if (p.hasReleaseHook) points.push(`${fmt(p.x2)} ${fmt(p.y - 5)}`);
        assert.ok(markup.includes(`<path d="M ${points.join(' L ')}" fill="none" stroke="#222222" stroke-width="1.05" stroke-linejoin="miter"/>`));
      }
      if (page.titleBlock) {
        assert.doesNotMatch(markup, /[♩♪]/);
        assert.ok(markup.includes('= 60') && markup.includes('= 120'));
        assert.equal((markup.match(/scale\(0\.3\)" fill="#3a3a3a"/g) ?? []).length, 2);
      }
      assert.ok(markup.includes('viewBox="0 0 794 1123"'));
      assert.ok(!markup.includes('NaN'), `NaN leaked in SVG markup on page ${page.pageNumber}`);
      assert.ok(!markup.includes('undefined'), `undefined leaked in SVG markup on page ${page.pageNumber}`);
    }
    // 105 full bars + 1 pickup bar = 106 measure entries
    assert.equal(prevBarCount, 106);

    const html = svg.buildA4PrintHtmlDocument(doc, '致爱丽丝 - A4琴谱');
    const ids = [...html.matchAll(/<path id="([^"]+)"/g)].map(match => match[1]);
    assert.ok(ids.length > 0);
    assert.equal(new Set(ids).size, ids.length, 'glyph IDs must be unique across printed pages');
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

  // Default mode: zero fingering badges, editorial measure numbers shown at start of systems >= 1
  const cleanOpts = makeBaseOptions({
    noteBadgeMode: 'none',
    showChords: false,
    showShiftAndCrossover: false,
  });
  delete cleanOpts.showMeasureNumbers;
  const cleanDoc = layout.buildA4ScoreDocument(song, cleanOpts);
  const cleanAllSys = cleanDoc.pages.flatMap((p) => p.systems);
  assert.equal(cleanAllSys.flatMap((s) => s.chords).filter((c) => c.badgeLines.length > 0).length, 0);
  assert.equal(cleanAllSys[0].measures.filter((m) => m.showMeasureNumber).length, 0);
  for (let si = 1; si < cleanAllSys.length; si++) {
    const shown = cleanAllSys[si].measures.filter((m) => m.showMeasureNumber);
    assert.equal(shown.length, 1, `system ${si} should show exactly 1 editorial measure number at line start`);
    assert.equal(shown[0], cleanAllSys[si].measures[0]);
    assert.ok(
      cleanAllSys[si].measureNumberY >= -24 && cleanAllSys[si].measureNumberY <= -8,
      `system ${si} measureNumberY=${cleanAllSys[si].measureNumberY} drifted from treble top edge`,
    );
  }
  assert.equal(cleanDoc.totalPages, 5, `expected balanced 5 pages for Für Elise, got ${cleanDoc.totalPages}`);
  assert.ok(cleanDoc.pages[0].systems.length >= 4, `expected Page 1 to fit >= 4 clean systems, got ${cleanDoc.pages[0].systems.length}`);
  assert.ok(cleanDoc.pages[cleanDoc.pages.length - 1].systems.length >= 2, 'final page must have >= 2 systems');

  // Explicit false hides all measure numbers
  const hiddenDoc = layout.buildA4ScoreDocument(
    song,
    makeBaseOptions({
      noteBadgeMode: 'none',
      showShiftAndCrossover: false,
      showMeasureNumbers: false,
    }),
  );
  assert.equal(hiddenDoc.pages.flatMap((p) => p.systems).flatMap((s) => s.measures).filter((m) => m.showMeasureNumber).length, 0);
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

  // Bar 2 (measureIndex 2) LH ends at 2.75 inside [2.0, 3.5] -> sixteenth rest + eighth rest (3/8 beat subdivision)
  const bar2LhRests = allRests
    .filter((r) => r.measureIndex === 2 && r.hand === 'left')
    .sort((a, b) => a.x - b.x);
  assert.deepEqual(
    bar2LhRests.map((r) => [r.kind, r.hasDot]),
    [['sixteenth', false], ['eighth', false]],
    `expected [sixteenth, eighth] rests in bar 2 LH, got ${JSON.stringify(bar2LhRests)}`,
  );
  assert.ok(
    bar2LhRests[1].x - bar2LhRests[0].x >= 10,
    `bar 2 LH rests too close: ${JSON.stringify(bar2LhRests)}`,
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
  const injected = '"><script>alert(1)</script>';
  doc.pages[0].titleBlock.title = injected;
  allSys[0].dynamics[0].marking = 'constructor';
  const first = svg.renderA4PageToSvgMarkup(doc, doc.pages[0], { serif: injected, sans: injected });
  assert.ok(first.includes('&lt;script&gt;') && !first.includes('<script>'));
  assert.ok(first.includes('>constructor</text>'));
  assert.match(first, /font-family="Georgia, [^"]*serif" font-style="italic" font-weight="700" font-size="11.5"[^>]*>Ped\.<\/text>/);
  assert.equal(layout.A4_PEDAL_LABEL_WIDTH, 29);
  assert.equal(first.includes('fill="#faf6ee"'), false, 'chord symbols must render without bordered pill boxes');
  assert.match(first, /<use href="#sm-1-wiggleArpeggiatoUp"/);

  // Verify modern short Bravura ss02 flags and standard 3.5sp/4.0sp standalone flagged stems
  const { BRAVURA_GLYPHS } = await import(pathToFileURL(path.join(tmpDir, 'sheetA4Svg.mjs')).href).then(async () => {
    const out = path.join(tmpDir, 'bravuraSmufl.mjs');
    await build({ entryPoints: [path.join(ROOT, 'src/utils/bravuraSmufl.ts')], outfile: out, bundle: true, format: 'esm', platform: 'node', target: 'node20' });
    return import(pathToFileURL(out).href);
  });
  for (const name of ['flag8thUp', 'flag8thDown']) {
    assert.ok(BRAVURA_GLYPHS[name].y1 - BRAVURA_GLYPHS[name].y0 <= 23.5, `${name} too tall`);
  }
  for (const name of ['flag16thUp', 'flag16thDown']) {
    assert.ok(BRAVURA_GLYPHS[name].y1 - BRAVURA_GLYPHS[name].y0 <= 26.5, `${name} too tall`);
  }
  for (const name of ['flag32ndUp', 'flag32ndDown']) {
    assert.ok(BRAVURA_GLYPHS[name].y1 - BRAVURA_GLYPHS[name].y0 <= 34.5, `${name} too tall`);
  }
  assert.ok(BRAVURA_GLYPHS.flag32ndUp.y0 >= -0.05, 'flag32ndUp must not overshoot stem tip');
  assert.ok(BRAVURA_GLYPHS.flag32ndDown.y1 <= 0.05, 'flag32ndDown must not overshoot stem tip');
  for (const c of allSys.flatMap((s) => s.chords)) {
    if (!c.isBeamed && c.hasStem && c.flags > 0) {
      const len = Math.abs(c.stemTipY - c.stemBaseY);
      const minLen = c.flags >= 3 ? 40 : 35;
      assert.ok(len >= minLen - 0.1, `standalone flagged stem too short: flags=${c.flags}, len=${len}`);
    }
  }
  const beamedSong = {
    ...syntheticSong, totalBeats: 4, timeSignatureChanges: [], tempoChanges: [], fermatas: [],
    keySignature: { sharps: 0, mode: 'major' }, pedalEvents: [],
    notes: ['right', 'left'].flatMap(hand => [0, 0.5].map(startBeat => ({
      id: `${hand}-${startBeat}`, hand, midi: hand === 'right' ? 71 : 48,
      startBeat, durationBeats: 0.5, finger: 1, velocity: 0.7,
    }))),
    dynamics: [{ beat: 0, marking: 'mf' }],
  };
  const beamedSystem = layout.buildA4ScoreDocument(beamedSong, makeBaseOptions()).pages[0].systems[0];
  assert.ok(beamedSystem.chords.every(chord => chord.isBeamed));
  assert.equal(beamedSystem.bassTopY, 88, 'standalone flag lengths must not increase spacing for beamed notes');
  for (const hand of ['right', 'left']) for (const midi of [48, 84]) {
    for (const durationBeats of [0.5, 0.25, 0.125]) {
      const standaloneSong = { ...beamedSong, notes: [{
        id: 'standalone', hand, midi, startBeat: 1, durationBeats, finger: 1, velocity: 0.7,
      }] };
      const standalone = layout.buildA4ScoreDocument(standaloneSong, makeBaseOptions()).pages[0].systems[0].chords[0];
      assert.equal(standalone.isBeamed, false);
      assert.equal(standalone.flags, durationBeats === 0.5 ? 1 : durationBeats === 0.25 ? 2 : 3);
      assert.ok(Math.abs(standalone.stemTipY - standalone.stemBaseY) >= (durationBeats === 0.125 ? 40 : 35));
    }
  }

  // Verify multi-note chord fingerings stack vertically (highest-to-lowest) without '·'
  const fingerDoc = layout.buildA4ScoreDocument(
    {
      ...syntheticSong,
      id: 'chord-finger-stack',
      timeSignature: { numerator: 4, denominator: 4 },
      timeSignatureChanges: [],
      keySignature: { tonic: 'F', mode: 'major', sharps: -1, labelZh: 'F 大调', labelEn: 'F Major' },
      bpm: 80,
      totalBeats: 4,
      notes: [
        { id: 'prevR', midi: 84, startBeat: 0, durationBeats: 1, velocity: 0.8, hand: 'right', finger: 1 },
        { id: 'prevL', midi: 36, startBeat: 0, durationBeats: 1, velocity: 0.8, hand: 'left', finger: 5 },
        { id: 'c1', isCrossover: true, midi: 60, startBeat: 1, durationBeats: 1, velocity: 0.8, hand: 'right', finger: 1 },
        { id: 'c2', midi: 64, startBeat: 1, durationBeats: 1, velocity: 0.8, hand: 'right', finger: 3 },
        { id: 'c3', midi: 67, startBeat: 1, durationBeats: 1, velocity: 0.8, hand: 'right', finger: 5 },
        { id: 'f1', isCrossover: true, midi: 58, startBeat: 2, durationBeats: 2, velocity: 0.8, hand: 'left', finger: 5 },
        { id: 'f2', midi: 62, startBeat: 2, durationBeats: 2, velocity: 0.8, hand: 'left', finger: 3 },
        { id: 'f3', midi: 65, startBeat: 2, durationBeats: 2, velocity: 0.8, hand: 'left', finger: 1 },
      ],
      pedalEvents: [],
      dynamics: [],
      tempoChanges: [],
      fermatas: [{ beat: 1, hand: 'right' }],
    },
    makeBaseOptions({ noteBadgeMode: 'finger', showChords: true }),
  );
  const system = fingerDoc.pages[0].systems[0];
  const rhChord = system.chords.find(c => c.startBeat === 1);
  const lhChord = system.chords.find(c => c.startBeat === 2);
  assert.deepEqual(rhChord.badgeLines, ['5', '3', '1']);
  assert.deepEqual(lhChord.badgeLines, ['1', '3', '5']);
  for (const c of [rhChord, lhChord]) {
    assert.ok(c.hasCrossover && c.hasShift);
    const outerCenter = c.badgeAnchorY - 9.8 * 0.335 + (c.hand === 'right' ? -19 : 19);
    const gap = Math.abs(c.crossoverY - outerCenter) - (6.5 + 1.15 / 2) - (6.2 + 0.9 / 2);
    assert.ok(gap > 2, 'shift and crossover outlines must not overlap');
  }
  assert.ok(system.fermatas[0].y < rhChord.crossoverY - 7, 'fermata must clear the entire finger stack and crossover');
  const fingerSvg = svg.renderA4PageToSvgMarkup(fingerDoc, fingerDoc.pages[0]);
  assert.ok(fingerSvg.includes('B♭'), 'Bb chord symbol must display typographic ♭');
  assert.equal(fingerSvg.includes('fill="#faf6ee"'), false);
  assert.match(fingerSvg, /font-family="&#39;Times New Roman&#39;[^"]*serif" font-size="9\.8" font-weight="700" style="font-variant-numeric: lining-nums tabular-nums"/);
  const badgeTexts = [...fingerSvg.matchAll(/<tspan[^>]*>([^<]*)<\/tspan>/g)].map((m) => m[1]);
  assert.equal(fingerSvg.match(/width="13" height="32" rx="6\.5"/g)?.length, 2);
  assert.deepEqual(badgeTexts.slice(-6), ['5', '3', '1', '1', '3', '5'], 'SVG tspans must stack vertically highest-to-lowest');
  assert.equal(badgeTexts.some((t) => t.includes('·')), false, 'chord fingerings must not join with middle dot');

  // Verify shifted chord badge clearance (>= 5px from notehead/stem) and pedal clearance on real songs
  const kScore = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/scores/pop-eason-k-song-king.json'), 'utf8'));
  const kSong = {
    ...loadFurEliseSong(),
    id: 'k-ge-zhi-wang',
    titleZh: 'K歌之王',
    timeSignature: { numerator: 4, denominator: 4 },
    keySignature: { sharps: 2, label: 'D 大调', labelEn: 'D Major', mode: 'major' },
    bpm: 76,
    pickupBeats: kScore.pickupBeats ?? 0,
    totalBeats: kScore.totalBeats,
    notes: kScore.notes,
    pedalEvents: kScore.pedalEvents,
    dynamics: kScore.dynamics,
  };
  for (const [slug, realSong] of [['mxl-fur-elise.json', loadFurEliseSong()], ['pop-eason-k-song-king.json', kSong]]) {
    const realDoc = layout.buildA4ScoreDocument(
      realSong,
      makeBaseOptions({ noteBadgeMode: 'finger', showChords: true }),
    );
    let shiftCount = 0;
    for (const s of realDoc.pages.flatMap((p) => p.systems)) {
      for (const c of s.chords) {
        if (!c.hasShift || c.badgeLines.length === 0) continue;
        shiftCount++;
        const isSingle = c.badgeLines.length === 1 && c.badgeLines[0].length <= 1;
        const capR = isSingle ? 7.0 : 6.5;
        const outerR = capR + 0.575;
        const baseY = c.hand === 'right' ? c.badgeAnchorY - (c.badgeLines.length - 1) * 9.5 : c.badgeAnchorY;
        const topEdge = baseY - 9.8 * 0.335 - outerR;
        const botEdge = baseY + (c.badgeLines.length - 1) * 9.5 - 9.8 * 0.335 + outerR;
        if (c.hand === 'right') {
          const obsTop = c.hasStem && c.stemDir === -1 ? c.stemTipY : Math.min(...c.segments.map((seg) => seg.y)) - 4.5;
          assert.ok(obsTop - botEdge >= 5 - 1e-9, `${slug} RH shift badge too close (${(obsTop - botEdge).toFixed(2)}px)`);
        } else {
          const obsBot = c.hasStem && c.stemDir === 1 ? c.stemTipY : Math.max(...c.segments.map((seg) => seg.y)) + 4.5;
          assert.ok(topEdge - obsBot >= 5 - 1e-9, `${slug} LH shift badge too close (${(topEdge - obsBot).toFixed(2)}px)`);
          for (const p of s.pedals) {
            if (p.x2 >= c.x - capR && p.x1 <= c.x + capR) {
              assert.ok(p.y - 8 >= botEdge - 0.5, `${slug} LH shift badge collides with Ped.`);
            }
          }
        }
      }
    }
    assert.ok(shiftCount > 0, `Expected shifted chords in ${slug}`);
  }
  for (const page of doc.pages) {
    const m = svg.renderA4PageToSvgMarkup(doc, page);
    const defs = new Set([...m.matchAll(/<path id="([^"]+)"/g)].map(match => match[1]));
    for (const [, id] of m.matchAll(/<use href="#([^"]+)"/g)) assert.ok(defs.has(id), id);
    assert.ok(!m.includes('NaN') && !m.includes('undefined'));
  }
});

test('Shift circles and capsules clear both stem directions, crossover, fermata and pedals', async () => {
  const { layout, svg, pdf } = await loadModules();
  const previousPath = globalThis.Path2D;
  globalThis.Path2D = class { constructor() {} };
  try {
    const seen = new Set();
    for (const hand of ['right', 'left']) for (const root of [36, 84]) {
      for (const count of [1, 3]) for (const cross of [false, true]) {
        const song = {
          ...loadFurEliseSong(), totalBeats: 4, pickupBeats: 0, timeSignature: { numerator: 4, denominator: 4 },
          notes: [
            { id: 'previous', midi: root === 36 ? 84 : 36, hand, finger: 1, startBeat: 0, durationBeats: 1, velocity: 0.7 },
            ...[0, 4, 7].slice(0, count).map((offset, i) => ({
              id: `chord-${i}`, midi: root + offset, hand, finger: i + 1, startBeat: 1,
              durationBeats: 1, velocity: 0.7, isCrossover: cross,
            })),
          ],
          pedalEvents: [{ startBeat: 0, endBeat: 4 }], dynamics: [], fermatas: [{ beat: 1, hand }],
        };
        const doc = layout.buildA4ScoreDocument(song, makeBaseOptions());
        const sys = doc.pages[0].systems[0];
        const c = sys.chords.find(c => c.startBeat === 1);
        assert.ok(c.hasShift);
        seen.add(`${hand}:${c.stemDir}`);
        const radius = count === 1 ? 7 : 6.5;
        const span = (count - 1) * 9.5;
        const base = c.badgeAnchorY - (hand === 'right' ? span : 0);
        const top = base - 9.8 * 0.335 - radius - 0.575;
        const bottom = base + span - 9.8 * 0.335 + radius + 0.575;
        const ys = c.segments.map(s => s.y);
        const obstacle = hand === 'right'
          ? Math.min(sys.trebleTopY, ...ys.map(y => y - 4.5), c.stemDir === -1 ? c.stemTipY : Infinity)
          : Math.max(sys.bassBottomY, ...ys.map(y => y + 4.5), c.stemDir === 1 ? c.stemTipY : -Infinity);
        assert.ok(Math.abs((hand === 'right' ? obstacle - bottom : top - obstacle) - 5) < 1e-9);
        if (cross) assert.ok((hand === 'right' ? top - c.crossoverY : c.crossoverY - bottom) - 6.65 > 2);
        if (hand === 'right') assert.ok(sys.fermatas[0].y <= (cross ? c.crossoverY - 6.65 : top) - 5);
        else for (const p of sys.pedals) assert.ok(p.y - 8 > (cross ? c.crossoverY + 6.65 : bottom));

        const markup = svg.renderA4PageToSvgMarkup(doc, doc.pages[0]);
        assert.ok(markup.includes('style="font-variant-numeric: lining-nums tabular-nums"'));
        const calls = [];
        const ctx = new Proxy({
          font: '', textBaseline: '',
          measureText: text => ({ width: text.length * 5 }),
          fillText(...args) { calls.push({ name: 'fillText', args, font: this.font, baseline: this.textBaseline }); },
        }, { get: (target, key) => key in target ? target[key] : (...args) => calls.push({ name: key, args }) });
        pdf.renderA4PageToCanvas({ getContext: () => ctx }, doc, doc.pages[0], { dpi: 96, serifFont: 'Georgia', sansFont: 'Arial' });
        const digits = calls.filter(v => v.name === 'fillText' && v.args[1] === c.x && c.badgeLines.includes(v.args[0]));
        assert.deepEqual(digits.map(v => v.args[2]), c.badgeLines.map((_, i) => base + i * 9.5));
        assert.ok(digits.every(v => v.font.includes('Times New Roman') && v.baseline === 'alphabetic'));
        assert.ok(calls.some(v => count === 1
          ? v.name === 'arc' && v.args[0] === c.x && Math.abs(v.args[1] - (base - 9.8 * 0.335)) < 1e-9 && v.args[2] === radius
          : v.name === 'moveTo' && v.args[0] === c.x && Math.abs(v.args[1] - (top + 0.575)) < 1e-9));
      }
    }
    assert.deepEqual([...seen].sort(), ['left:-1', 'left:1', 'right:-1', 'right:1']);
  } finally {
    globalThis.Path2D = previousPath;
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

test('Für Elise notation audit regressions: barlines, triplets, dotted 16ths, dots, seconds, ledgers, rests, pedals, pagination', async () => {
  const { layout, svg, pedal } = await loadModules();
  const baseSong = loadFurEliseSong();
  const song = {
    ...baseSong,
    pedalEvents: pedal.resolveScorePedals(
      baseSong.notes,
      baseSong.pedalEvents,
      baseSong.timeSignature,
      baseSong.bpm,
    ),
  };

  // Helper: sample closed SVG path (M/L/C/Z) to polyline vertices for self-intersection checks
  function sampleClosedPath(d) {
    const tokens = d.match(/[MLCZmlcz]|-?\d+(?:\.\d+)?/g) || [];
    const pts = [];
    let i = 0;
    let cx = 0;
    let cy = 0;
    let cmd = '';
    while (i < tokens.length) {
      if (/^[A-Za-z]$/.test(tokens[i])) cmd = tokens[i++];
      if (cmd === 'M') {
        cx = Number(tokens[i++]);
        cy = Number(tokens[i++]);
        pts.push([cx, cy]);
        cmd = 'L';
      } else if (cmd === 'L') {
        cx = Number(tokens[i++]);
        cy = Number(tokens[i++]);
        pts.push([cx, cy]);
      } else if (cmd === 'C') {
        const x0 = cx;
        const y0 = cy;
        const x1 = Number(tokens[i++]);
        const y1 = Number(tokens[i++]);
        const x2 = Number(tokens[i++]);
        const y2 = Number(tokens[i++]);
        const x3 = Number(tokens[i++]);
        const y3 = Number(tokens[i++]);
        for (let k = 1; k <= 12; k++) {
          const t = k / 12;
          const mt = 1 - t;
          pts.push([
            mt * mt * mt * x0 + 3 * mt * mt * t * x1 + 3 * mt * t * t * x2 + t * t * t * x3,
            mt * mt * mt * y0 + 3 * mt * mt * t * y1 + 3 * mt * t * t * y2 + t * t * t * y3,
          ]);
        }
        cx = x3;
        cy = y3;
      } else if (cmd === 'Z' || cmd === 'z') {
        break;
      }
    }
    return pts;
  }
  function segIntersect(a, b, c, d) {
    const cross = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
    const o1 = cross(a, b, c);
    const o2 = cross(a, b, d);
    const o3 = cross(c, d, a);
    const o4 = cross(c, d, b);
    return o1 * o2 < 0 && o3 * o4 < 0;
  }
  function inRotatedEllipse(px, py, cx, cy, rx, ry) {
    const theta = (-18 * Math.PI) / 180;
    const cos = Math.cos(theta);
    const sin = Math.sin(theta);
    const dx = px - cx;
    const dy = py - cy;
    const u = dx * cos + dy * sin;
    const v = -dx * sin + dy * cos;
    return (u * u) / (rx * rx) + (v * v) / (ry * ry) <= 1;
  }

  // (8) Quarter rest contour has zero self-intersections
  const qPts = sampleClosedPath(svg.A4_QUARTER_REST_PATH);
  const segCount = qPts.length;
  for (let i = 0; i < segCount; i++) {
    const a = qPts[i];
    const b = qPts[(i + 1) % segCount];
    for (let j = i + 2; j < segCount; j++) {
      if (i === 0 && j === segCount - 1) continue;
      const c = qPts[j];
      const d = qPts[(j + 1) % segCount];
      assert.equal(
        segIntersect(a, b, c, d),
        false,
        `quarter rest self-intersects between seg ${i} and ${j}`,
      );
    }
  }

  // (10) Balanced final page (>= 2 systems) across all densities
  for (const density of ['compact', 'standard', 'large']) {
    const d = layout.buildA4ScoreDocument(
      song,
      makeBaseOptions({
        density,
        noteBadgeMode: 'none',
        showShiftAndCrossover: false,
        showMeasureNumbers: false,
      }),
    );
    if (d.totalPages >= 2) {
      const lastPage = d.pages[d.pages.length - 1];
      assert.ok(
        lastPage.systems.length >= 2,
        `[${density}] final page ${lastPage.pageNumber}/${d.totalPages} is an orphan with ${lastPage.systems.length} system`,
      );
    }
  }

  const doc = layout.buildA4ScoreDocument(
    song,
    makeBaseOptions({
      density: 'standard',
      noteBadgeMode: 'none',
      showShiftAndCrossover: false,
      showMeasureNumbers: false,
    }),
  );
  const allSystems = doc.pages.flatMap((p) => p.systems);
  const measureByIdx = new Map();
  for (const sys of allSystems) {
    for (const m of sys.measures) measureByIdx.set(m.measureIndex, { sys, m });
  }

  // (1) Zero barline hits across all 106 bars (noteheads, stems, accidentals, beams, flags)
  for (const sys of allSystems) {
    for (const c of sys.chords) {
      const m = sys.measures.find((mm) => mm.measureIndex === c.measureIndex);
      assert.ok(m, `missing measure for chord ${c.key}`);
      if (m.measureIndex === sys.measures[0].measureIndex && sys.systemIndex > 0) {
        // still must clear system header
        assert.ok(c.x - 5.6 > sys.headerEndX + 1, `chord ${c.key} hits system header`);
      }
      for (const seg of c.segments) {
        const nx = c.x + seg.headOffsetX;
        assert.ok(
          nx - 5.6 > m.startX + 1,
          `bar ${m.measureNumber} notehead left edge ${nx - 5.6} crosses barline ${m.startX}`,
        );
        assert.ok(
          nx + 5.6 < m.endX - 1,
          `bar ${m.measureNumber} notehead right edge ${nx + 5.6} crosses barline ${m.endX}`,
        );
        if (seg.accidentalSymbol) {
          assert.ok(
            nx + seg.accidentalOffsetX - 4.2 > m.startX + 0.5,
            `bar ${m.measureNumber} accidental crosses barline ${m.startX}`,
          );
        }
      }
      if (c.hasStem) {
        assert.ok(
          c.stemX > m.startX + 1,
          `bar ${m.measureNumber} stemX ${c.stemX} crosses barline ${m.startX}`,
        );
      }
    }
    for (const b of sys.beams) {
      const minX = Math.min(b.primary.x1, b.primary.x2);
      const maxX = Math.max(b.primary.x1, b.primary.x2);
      const owner = sys.measures.find(
        (m) => minX >= m.startX - 5 && minX <= m.endX + 5,
      );
      if (owner) {
        assert.ok(minX > owner.startX + 1, `beam ${b.key} crosses barline ${owner.startX}`);
        assert.ok(maxX < owner.endX - 1, `beam ${b.key} crosses barline ${owner.endX}`);
      }
    }
    // Dynamics clear barlines and maintain >= 18px gap
    for (let di = 0; di < sys.dynamics.length; di++) {
      const dyn = sys.dynamics[di];
      const owner = sys.measures.find((m) => dyn.x >= m.startX && dyn.x <= m.endX);
      if (owner) {
        assert.ok(dyn.x >= owner.startX + 11.5, `dynamic ${dyn.marking} too close to barline ${owner.startX}`);
      }
      if (di > 0) {
        assert.ok(
          dyn.x - sys.dynamics[di - 1].x >= 17.5,
          `consecutive dynamics crowded on sys ${sys.systemIndex}`,
        );
      }
    }
  }

  // (2) Bars 25, 26, 31 beat 3 dotted 16ths + trailing 32nd
  for (const barNo of [25, 26, 31]) {
    const entry = [...measureByIdx.values()].find((e) => e.m.measureNumber === barNo);
    const rh = entry.sys.chords
      .filter((c) => c.measureIndex === entry.m.measureIndex && c.hand === 'right')
      .sort((a, b) => a.startBeat - b.startBeat);
    const beat3 = rh.find((c) => Math.abs((c.startBeat - entry.m.startBeat) - 1.0) < 0.02);
    const trail = rh.find((c) => Math.abs((c.startBeat - entry.m.startBeat) - 1.375) < 0.02);
    assert.ok(beat3 && beat3.hasDot && beat3.flags === 2, `bar ${barNo} beat 3 must be dotted 16th`);
    assert.ok(trail && trail.flags === 3, `bar ${barNo} trailing note must be 32nd`);
  }

  // (3) Bars 79-83: 45 triplet notes, 15 tuplet '3' beams, zero beam-ledger intersections
  const tripletChords = allSystems.flatMap((s) => s.chords.filter((c) => c.tuplet === 3));
  assert.equal(tripletChords.length, 45, `expected 45 triplet notes, got ${tripletChords.length}`);
  assert.ok(tripletChords.every((c) => c.flags === 2 && !c.hasDot));
  const tupletBeams = allSystems.flatMap((s) => s.beams.filter((b) => b.tupletLabel?.text === '3'));
  assert.equal(tupletBeams.length, 15, `expected 15 triplet beams, got ${tupletBeams.length}`);
  for (const sys of allSystems) {
    for (const barNo of [79, 80, 81, 82, 83]) {
      const m = sys.measures.find((mm) => mm.measureNumber === barNo);
      if (!m) continue;
      const barBeams = sys.beams.filter(
        (b) => b.hand === 'right' && b.primary.x1 >= m.startX && b.primary.x2 <= m.endX,
      );
      assert.equal(barBeams.reduce((a, b) => a + b.tertiary.length, 0), 0, `bar ${barNo} must have no 32nd beams`);
    }
    // Zero beam-vs-ledger intersections anywhere in Bars 81-82 (and entire piece)
    for (const b of sys.beams) {
      const segs = [
        { ...b.primary, hw: 4.3 / 2 },
        ...b.secondary.map((s) => ({ ...s, hw: 3.6 / 2 })),
        ...b.tertiary.map((s) => ({ ...s, hw: 3 / 2 })),
      ];
      for (const c of sys.chords) {
        if (c.hand !== b.hand) continue;
        for (const led of c.mergedLedgers) {
          for (const bs of segs) {
            const bx1 = Math.min(bs.x1, bs.x2);
            const bx2 = Math.max(bs.x1, bs.x2);
            if (led.x2 < bx1 || led.x1 > bx2) continue;
            const ox1 = Math.max(led.x1, bx1);
            const ox2 = Math.min(led.x2, bx2);
            for (const x of [ox1, (ox1 + ox2) * 0.5, ox2]) {
              const t = bs.x1 === bs.x2 ? 0 : (x - bs.x1) / (bs.x2 - bs.x1);
              const by = bs.y1 + Math.max(0, Math.min(1, t)) * (bs.y2 - bs.y1);
              assert.ok(
                Math.abs(by - led.y) > bs.hw + 0.55,
                `beam ${b.key} intersects ledger y=${led.y} at x=${x.toFixed(1)} (by=${by.toFixed(1)})`,
              );
            }
          }
        }
      }
    }
  }

  // (4) Bars 32-36 genuine 32nds keep continuous primary beam and 4+4+4 sub-beam breaks
  for (const barNo of [32, 33, 34, 35, 36]) {
    const entry = [...measureByIdx.values()].find((e) => e.m.measureNumber === barNo);
    const barBeams = entry.sys.beams.filter(
      (b) => b.hand === 'right' && b.primary.x1 >= entry.m.startX && b.primary.x2 <= entry.m.endX,
    );
    assert.equal(barBeams.length, 1, `bar ${barNo} RH should share 1 continuous primary beam`);
    assert.equal(barBeams[0].secondary.length, 9, `bar ${barNo} RH secondary beams should split 4+4+4 (9 segments)`);
    assert.equal(barBeams[0].tertiary.length, 9, `bar ${barNo} RH tertiary beams should split 4+4+4 (9 segments)`);
  }

  // (5) Zero line-sitting dots + 4 distinct aligned dots in Bars 62 & 70
  for (const sys of allSystems) {
    for (const c of sys.chords) {
      const staffTop = c.hand === 'right' ? sys.trebleTopY : sys.bassTopY;
      for (const dot of c.dots) {
        const mod = (((dot.y - staffTop) % 10) + 10) % 10;
        assert.ok(
          Math.abs(mod - 5) < 0.25,
          `dot at y=${dot.y} sits on a staff line (staffTop=${staffTop}, mod=${mod}) in chord ${c.key}`,
        );
      }
      // (7) Merged ledgers are strictly unique per chord
      const ys = new Set(c.mergedLedgers.map((l) => Math.round(l.y * 100)));
      assert.equal(ys.size, c.mergedLedgers.length, `duplicate ledger in chord ${c.key}`);
      // (6) Zero rotated-ellipse overlap (including stroke) between any two noteheads in chord
      for (let i = 0; i < c.segments.length; i++) {
        for (let j = i + 1; j < c.segments.length; j++) {
          const ax = c.x + c.segments[i].headOffsetX;
          const ay = c.segments[i].y;
          const bx = c.x + c.segments[j].headOffsetX;
          const by = c.segments[j].y;
          let overlap = false;
          for (let sx = Math.min(ax, bx) - 6; sx <= Math.max(ax, bx) + 6 && !overlap; sx += 0.4) {
            for (let sy = Math.min(ay, by) - 5; sy <= Math.max(ay, by) + 5; sy += 0.4) {
              if (inRotatedEllipse(sx, sy, ax, ay, 6.05, 4.45) && inRotatedEllipse(sx, sy, bx, by, 6.05, 4.45)) {
                overlap = true;
                break;
              }
            }
          }
          assert.equal(overlap, false, `noteheads overlap in chord ${c.key}`);
        }
      }
    }
  }
  for (const barNo of [62, 70]) {
    const entry = [...measureByIdx.values()].find((e) => e.m.measureNumber === barNo);
    const rhChord = entry.sys.chords.find(
      (c) => c.measureIndex === entry.m.measureIndex && c.hand === 'right' && c.segments.length === 4,
    );
    assert.ok(rhChord, `bar ${barNo} RH 4-note chord missing`);
    assert.equal(rhChord.dots.length, 4, `bar ${barNo} RH chord must show 4 distinct dots`);
    const dotYs = new Set(rhChord.dots.map((d) => Math.round(d.y * 10)));
    assert.equal(dotYs.size, 4);
    const maxHeadRight = Math.max(...rhChord.segments.map((s) => rhChord.x + s.headOffsetX + 6.05));
    assert.ok(rhChord.dots[0].x > maxHeadRight + 1.5, `bar ${barNo} dots must clear displaced notehead`);
  }

  // (6b) Down-stem 2nd intervals in Bars 24, 27, 32, 34 LH place lower note left
  for (const barNo of [24, 27, 32, 34]) {
    const entry = [...measureByIdx.values()].find((e) => e.m.measureNumber === barNo);
    const seconds = entry.sys.chords.filter(
      (c) =>
        c.measureIndex === entry.m.measureIndex &&
        c.hand === 'left' &&
        c.stemDir === 1 &&
        c.segments.some((s, i) => i > 0 && Math.abs(s.diatonicStep - c.segments[i - 1].diatonicStep) === 1),
    );
    assert.ok(seconds.length > 0, `expected down-stem 2nd in bar ${barNo} LH`);
    for (const c of seconds) {
      for (let i = 0; i < c.segments.length - 1; i++) {
        if (Math.abs(c.segments[i + 1].diatonicStep - c.segments[i].diatonicStep) === 1 && c.segments[i + 1].headOffsetX === 0) {
          assert.ok(
            c.segments[i].headOffsetX < 0,
            `bar ${barNo} LH down-stem 2nd should displace lower note left`,
          );
        }
      }
    }
  }

  // (9) Bar 27/28 pedals + downbeat pedal alignment despite resolveScorePedals LIFT=0.04
  const b27 = [...measureByIdx.values()].find((e) => e.m.measureNumber === 27);
  const b28 = [...measureByIdx.values()].find((e) => e.m.measureNumber === 28);
  const b28Start = b28.m.startX;
  const b28DownbeatChord = b28.sys.chords.find((c) => c.measureIndex === b28.m.measureIndex);
  const b28Ped = b28.sys.pedals.find((p) => p.x1 >= b28Start && p.x1 <= b28.m.endX);
  assert.ok(b28Ped && b28Ped.showLabel, 'bar 28 beat-1 pedal label must remain visible');
  assert.ok(
    Math.abs(b28Ped.x1 - b28DownbeatChord.x) < 1.5,
    `bar 28 pedal misaligned with downbeat: ped=${b28Ped.x1}, chord=${b28DownbeatChord.x}`,
  );
  const b27ShortPed = b27.sys.pedals.filter((p) => p.x1 >= b27.m.startX && p.x1 < b27.m.endX).at(-1);
  assert.ok(b27ShortPed, 'bar 27 final short pedal must exist');
  if (b27.sys.systemIndex === b28.sys.systemIndex) {
    assert.ok(b27ShortPed.x2 <= b28Ped.x1 - 2.5, 'bar 27 final pedal must not collide with bar 28 Ped.');
  } else {
    assert.ok(b27ShortPed.x2 <= b27.sys.localWidth - 1.5, 'bar 27 final pedal must stay inside system width');
  }
  // Verify NO pedal pair on any system overlaps horizontally
  for (const sys of allSystems) {
    for (let i = 1; i < sys.pedals.length; i++) {
      assert.ok(
        sys.pedals[i - 1].x2 <= sys.pedals[i].x1 - 2.0,
        `pedals overlap on sys ${sys.systemIndex}: prev.x2=${sys.pedals[i - 1].x2}, cur.x1=${sys.pedals[i].x1}`,
      );
    }
  }

  // Wide-span LH beams in Bars 13, 51, 95 use optimized direction & slope (<= 79px vs 84.9px before)
  for (const barNo of [13, 51, 95]) {
    const entry = [...measureByIdx.values()].find((e) => e.m.measureNumber === barNo);
    const lhChords = entry.sys.chords.filter(
      (c) => c.measureIndex === entry.m.measureIndex && c.hand === 'left' && c.isBeamed,
    );
    assert.ok(lhChords.length > 0);
    const maxLen = Math.max(...lhChords.map((c) => Math.abs(c.stemTipY - c.stemBaseY)));
    assert.ok(maxLen <= 79, `bar ${barNo} LH beamed stem too long: ${maxLen.toFixed(2)}`);
  }
});

test('engraving polish: dynamics simplification, beam gap, beat-aware rests, and meta spacing fallback', async () => {
  const { layout, svg } = await loadModules();
  const engOut = path.join(tmpDir, 'sheetEngraving.mjs');
  await build({
    entryPoints: [path.join(ROOT, 'src/utils/sheetEngraving.ts')],
    outfile: engOut,
    bundle: true,
    format: 'esm',
    platform: 'node',
    target: 'node20',
  });
  const eng = await import(pathToFileURL(engOut).href);

  // 1. Dynamics simplification
  const furElise = loadFurEliseSong();
  const simplifiedFur = eng.simplifyDisplayDynamics(furElise.dynamics, 1.5);
  assert.ok(simplifiedFur.length <= 22, `expected <= 22 simplified Für Elise dynamics, got ${simplifiedFur.length}`);
  assert.equal(simplifiedFur[0].marking, 'pp');
  assert.deepEqual(simplifiedFur.map(d => d.beat),
    [0, 14, 18.5, 24.5, 34.5, 41.5, 47, 50, 71, 75.5, 81.5, 95, 98, 108.5, 114, 137, 141.5, 147.5]);
  const docFur = layout.buildA4ScoreDocument(furElise, makeBaseOptions({ density: 'standard', noteBadgeMode: 'none' }));
  const p1Dynamics = docFur.pages[0].systems.flatMap((s) => s.dynamics);
  assert.ok(p1Dynamics.length <= 5, `expected <= 5 page-1 dynamics, got ${p1Dynamics.length}`);

  assert.deepEqual(docFur.pages.flatMap(p => p.systems.flatMap(s => s.dynamics.map(d => d.marking))),
    simplifiedFur.map(d => d.marking));
  const subito = eng.simplifyDisplayDynamics([
    { beat: 0, marking: 'pp' },
    { beat: 1, marking: 'ff' },
    { beat: 2, marking: 'pp' },
    { beat: 6, marking: 'sfz' },
    { beat: 7, marking: 'custom' },
  ], 4);
  assert.deepEqual(subito.map((d) => d.marking), ['pp', 'ff', 'pp', 'sfz', 'custom']);

  const sparse = [
    { beat: 0, marking: 'p' },
    { beat: 48, marking: 'mf' },
    { beat: 144, marking: 'f' },
    { beat: 208, marking: 'mf' },
  ];
  assert.deepEqual(eng.simplifyDisplayDynamics(sparse, 4), sparse);
  const onePerBar = [{ beat: 0, marking: 'p' }, { beat: 4, marking: 'mp' }, { beat: 8, marking: 'mp' }];
  assert.deepEqual(eng.simplifyDisplayDynamics(onePerBar, 4), onePerBar);

  // 2. Wider secondary beam gap (>= 6.0)
  const firstSecBeam = docFur.pages[0].systems.flatMap((s) => s.beams).find((b) => b.secondary.length > 0);
  assert.ok(firstSecBeam, 'expected at least one secondary beam on page 1');
  assert.ok(
    Math.abs(firstSecBeam.secondary[0].y1 - firstSecBeam.primary.y1) >= 6.0,
    `expected secondary beam gap >= 6.0, got ${Math.abs(firstSecBeam.secondary[0].y1 - firstSecBeam.primary.y1)}`,
  );

  // 3. Beat-aware rest subdivision in 4/4 (off-beat [0.5, 2.0] and midpoint split [1.0, 3.0])
  const restSong = {
    ...furElise,
    id: 'rest-subdiv-synth',
    timeSignature: { numerator: 4, denominator: 4 },
    pickupBeats: 0,
    totalBeats: 8,
    notes: [
      { id: 'n1', midi: 60, startBeat: 0, durationBeats: 0.5, velocity: 0.7, hand: 'left', finger: 5 },
      { id: 'n2', midi: 60, startBeat: 2.0, durationBeats: 2.0, velocity: 0.7, hand: 'left', finger: 5 },
      { id: 'n3', midi: 60, startBeat: 4.0, durationBeats: 1.0, velocity: 0.7, hand: 'left', finger: 5 },
      { id: 'n4', midi: 60, startBeat: 7.0, durationBeats: 1.0, velocity: 0.7, hand: 'left', finger: 5 },
      { id: 'r1', midi: 72, startBeat: 0, durationBeats: 8.0, velocity: 0.7, hand: 'right', finger: 1 },
    ],
    pedalEvents: [],
    dynamics: [],
  };
  const restDoc = layout.buildA4ScoreDocument(restSong, makeBaseOptions({ density: 'standard', noteBadgeMode: 'none' }));
  const allRestSynth = restDoc.pages.flatMap((p) => p.systems.flatMap((s) => s.rests)).filter((r) => r.hand === 'left');
  const m0Rests = allRestSynth.filter((r) => r.measureIndex === 0).sort((a, b) => a.x - b.x);
  const m1Rests = allRestSynth.filter((r) => r.measureIndex === 1).sort((a, b) => a.x - b.x);
  assert.deepEqual(m0Rests.map((r) => [r.kind, r.hasDot]), [['eighth', false], ['quarter', false]]);
  assert.deepEqual(m1Rests.map((r) => [r.kind, r.hasDot]), [['quarter', false], ['quarter', false]]);

  // 4. Node fallback header metronome spacing stays tight (no ~110px gap before quarter note)
  const metaLine = 'a 小调 · 3/8 · ♩ = 60 (♪ = 120) · Poco moto 略带流动';
  const metaDoc = layout.buildA4ScoreDocument(furElise, makeBaseOptions({ metaLine, noteBadgeMode: 'none' }));
  const p1Svg = svg.renderA4PageToSvgMarkup(metaDoc, metaDoc.pages[0]);
  const match = p1Svg.match(/<path[^>]*transform="translate\(([0-9.]+)[, ][^"]*"[^>]*d="M12\.08 -4\.6/)
    ?? p1Svg.match(/<path[^>]*d="M12\.08 -4\.6[^"]*"[^>]*transform="translate\(([0-9.]+)/);
  assert.ok(match, 'expected metNoteQuarterUp path in SVG header');
  const quarterX = Number(match[1]);
  assert.ok(
    quarterX >= 100 && quarterX <= 128,
    `expected calibrated header quarter-note x in [100, 128], got ${quarterX}`,
  );
});

test('A4 keeps compound beats, simple beats and pickups separate even with timing noise', async () => {
  const { layout } = await loadModules();
  const song = loadFurEliseSong();
  for (const [numerator, denominator, start, end, expected, pickupBeats = 0] of [
    [3, 8, 0.75, 1.5, [0.25, 0.5]], [3, 8, 0, 0.75, [0.25, 0.5], 0.75],
    [6, 8, 0.25, 3, [0.25, 0.5, 0.5, 1.5]], [9, 8, 1.5 - 1e-6, 4.5, [1.5, 1.5]],
    [12, 8, 1.5, 6, [1.5, 1.5, 1.5]], [2, 4, 0.875, 2, [1]],
    [3, 4, 0.5, 3, [0.5, 1, 1]], [4, 4, 1 + 1e-6, 3, [1, 1]],
    [4, 4, 2, 4, [2]], [4, 4, 1.77, 2, []], [4, 4, 0, 1.5, [0.5, 1], 1.5],
  ]) {
    const totalBeats = pickupBeats || numerator * 4 / denominator;
    const note = (hand, startBeat, durationBeats) =>
      ({ id: hand + startBeat, hand, midi: 60, startBeat, durationBeats, velocity: 0.7, finger: 2 });
    const notes = [note('right', 0, totalBeats)];
    if (start) notes.push(note('left', 0, start));
    if (end < totalBeats) notes.push(note('left', end, totalBeats - end));
    const doc = layout.buildA4ScoreDocument({ ...song, timeSignature: { numerator, denominator },
      totalBeats, pickupBeats, notes, dynamics: [], pedalEvents: [] }, makeBaseOptions());
    const rests = doc.pages[0].systems[0].rests.filter(r => r.hand === 'left');
    assert.deepEqual(rests.map(r => ({ sixteenth: 0.25, eighth: 0.5, quarter: 1, half: 2 }[r.kind] *
      (r.hasDot ? 1.5 : 1))), expected, `${numerator}/${denominator} [${start}, ${end}]`);
    let cursor = start;
    for (const r of rests) {
      assert.ok(r.startBeat >= cursor - 1e-8 && r.durationBeats > 0);
      cursor = r.startBeat + r.durationBeats;
      assert.ok(cursor <= end + 1e-8);
    }
  }
});

test('A4 header uses measured advances or calibrated fallback for both tempo notes', async () => {
  const { layout } = await loadModules();
  for (const [prefix, width] of [['a 小调 · 3/8 · ', 66.34], ['A minor · 3/8 · ', 76.89], ['D Major · 12/8 · ', 81.66]]) {
    const line = prefix + '♩ = 60 (♪ = 120)';
    const measured = layout.a4MetaRuns(line, t => t === prefix ? width : 34.27);
    for (const invalid of [undefined, NaN, 0]) {
      const runs = layout.a4MetaRuns(line, () => invalid);
      assert.deepEqual(runs.filter(r => r.glyph).map(r => r.text), ['♩', '♪']);
      for (const i of [1, 3]) assert.ok(Math.abs(runs[i].x - measured[i].x) < 3);
    }
  }
});
