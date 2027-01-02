import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import esbuild from 'esbuild';

const ROOT = process.cwd();
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pianovis-meter-'));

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

const sheetMod = await loadBundledModule(
  'src/components/SheetMusicView.tsx',
  'sheet.mjs',
);
const engravingMod = await loadBundledModule(
  'src/utils/sheetEngraving.ts',
  'engraving.mjs',
);
const catalogMod = await loadBundledModule(
  'src/data/catalog/musetrainerCatalog.ts',
  'catalog.mjs',
);

const { buildMeasureTimeline, normalizeTimeSignatureChanges } = sheetMod;
const {
  buildTiePath,
  computeTieCurveDirection,
  detectRolledChordAnchors,
} = engravingMod;
const { MUSETRAINER_CATALOG } = catalogMod;
const mariageScoreJson = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'public/scores/mxl-mariage-damour.json'), 'utf8'),
);
const mariageCatalogMeta = MUSETRAINER_CATALOG.find((s) => s.id === 'mariage-damour');
const mariageDamourSong = {
  ...mariageCatalogMeta,
  ...mariageScoreJson,
  timeSignatureChanges:
    mariageScoreJson.timeSignatureChanges ?? mariageCatalogMeta?.timeSignatureChanges,
};

test.after(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('single-meter song stays strictly linear with no inline time signatures', () => {
  const tl = buildMeasureTimeline(
    { timeSignature: { numerator: 4, denominator: 4 }, totalBeats: 16, pickupBeats: 0 },
    78,
  );
  assert.equal(tl.hasMeterChanges, false);
  assert.deepEqual(tl.boundaries, [0, 4, 8, 12, 16]);
  assert.deepEqual(tl.measures.map((m) => m.measureNumber), [1, 2, 3, 4]);
  assert.equal(tl.measures.some((m) => m.timeSignatureChange), false);
  assert.equal(tl.beatToX(0), 24);
  assert.equal(tl.beatToX(8), 24 + 8 * 78);
  assert.equal(tl.xToBeat(24 + 8 * 78), 8);
  assert.equal(tl.totalWidth, 24 + 16 * 78 + 56);
});

test('fast piano pages keep complete bars stationary and fit the cursor after meter changes and seeks', () => {
  const song = { timeSignature: { numerator: 4, denominator: 4 }, totalBeats: 48 };
  const tl = buildMeasureTimeline(song, 78);
  const x = tl.beatToX;
  const left = sheetMod.buildSheetPages(tl.measures, x(48), 940);
  assert.equal(left(x(7.99)), 0);
  assert.ok(left(x(8)) > 0);
  assert.equal(left(x(8)), left(x(15.99)));
  const chord = (at, sharp) => ({
    x: at, segments: [{ headOffsetX: 0, accidentalOffsetX: -12, accidentalSymbol: sharp ? '♯' : null }],
  });
  sheetMod.layoutPianoBarlines(tl.measures, [chord(x(4), true), chord(x(8) - 13), chord(x(8)), chord(x(12))]);
  assert.ok(tl.measures[1].ruleX <= x(4) - 19);
  assert.equal(tl.measures[2].ruleX, null, 'crowded barline stays between the staves');
  assert.equal(tl.measures[3].ruleX, x(12) - 10);
  assert.equal(left(x(0)), 0);

  const mixed = buildMeasureTimeline({
    ...song, pickupBeats: 1, timeSignatureChanges: [{ beat: 9, numerator: 6, denominator: 8 }],
  }, 116);
  for (const width of [180, 330, 768, 1366]) {
    const page = sheetMod.buildSheetPages(mixed.measures, mixed.beatToX(48), width);
    for (let beat = 48; beat >= 0; beat -= 0.125) {
      const px = mixed.beatToX(beat);
      const cursor = px - page(px);
      assert.ok(cursor >= 0 && cursor < width, `cursor clipped at beat ${beat} on width ${width}`);
    }
  }
});

test('single-meter song with pickup keeps measure 0 anacrusis', () => {
  const tl = buildMeasureTimeline(
    { timeSignature: { numerator: 3, denominator: 4 }, totalBeats: 10, pickupBeats: 1 },
    78,
  );
  assert.equal(tl.hasMeterChanges, false);
  assert.deepEqual(tl.boundaries, [0, 1, 4, 7, 10]);
  assert.deepEqual(tl.measures.map((m) => m.measureNumber), [0, 1, 2, 3]);
  assert.equal(tl.measures[0].isPickupStart, true);
  assert.equal(tl.measureAtBeat(0.5), 0);
  assert.equal(tl.measureAtBeat(1.0), 1);
  assert.equal(tl.measureAtBeat(4.0), 2);
});

test('normalizeTimeSignatureChanges sorts, deduplicates, and handles beat 0 override', () => {
  const norm = normalizeTimeSignatureChanges(
    { numerator: 4, denominator: 4 },
    [
      { beat: 12, numerator: 6, denominator: 8 },
      { beat: 0, numerator: 3, denominator: 4 },
      { beat: 6, numerator: 3, denominator: 4 },
      { beat: 12, numerator: 12, denominator: 8 },
      { beat: 18, numerator: 12, denominator: 8 },
      { beat: 25, numerator: 4, denominator: 4 }, // past totalBeats
    ],
    24,
  );
  assert.deepEqual(norm.startTimeSignature, { numerator: 3, denominator: 4 });
  assert.deepEqual(norm.inlineChanges, [
    { beat: 12, numerator: 12, denominator: 8 },
  ]);
});

test('mid-bar meter change splits the previous bar cleanly at the change beat', () => {
  const tl = buildMeasureTimeline(
    {
      timeSignature: { numerator: 4, denominator: 4 },
      timeSignatureChanges: [{ beat: 3, numerator: 6, denominator: 8 }],
      totalBeats: 9,
    },
    78,
  );
  assert.equal(tl.hasMeterChanges, true);
  assert.deepEqual(tl.boundaries, [0, 3, 6, 9]);
  assert.equal(tl.measures[0].endBeat, 3);
  assert.deepEqual(tl.measures[1].timeSignatureChange, { numerator: 6, denominator: 8 });
  assert.equal(tl.measures[1].timeSignature.numerator, 6);
  assert.equal(tl.measures[2].timeSignatureChange, undefined);
});

test('Mariage dAmour mixed-meter timeline aligns with score and catalog entry', () => {
  const catalogEntry = MUSETRAINER_CATALOG.find((s) => s.id === 'mariage-damour');
  assert.ok(catalogEntry, 'mariage-damour catalog entry must exist');
  assert.deepEqual(catalogEntry.timeSignatureChanges, mariageDamourSong.timeSignatureChanges);

  const tl = buildMeasureTimeline(mariageDamourSong, 78);
  assert.equal(tl.hasMeterChanges, true);

  // Verify opening transitions: 4/4 -> 4/4 -> 3/4 -> 7/8 -> 6/8 -> 12/8 -> 9/8
  const opening = tl.measures.slice(0, 7).map((m) => ({
    n: m.measureNumber,
    s: m.beat,
    e: m.endBeat,
    ts: `${m.timeSignature.numerator}/${m.timeSignature.denominator}`,
    chg: m.timeSignatureChange
      ? `${m.timeSignatureChange.numerator}/${m.timeSignatureChange.denominator}`
      : null,
  }));
  assert.deepEqual(opening, [
    { n: 1, s: 0, e: 4, ts: '4/4', chg: null },
    { n: 2, s: 4, e: 8, ts: '4/4', chg: null },
    { n: 3, s: 8, e: 11, ts: '3/4', chg: '3/4' },
    { n: 4, s: 11, e: 14.5, ts: '7/8', chg: '7/8' },
    { n: 5, s: 14.5, e: 17.5, ts: '6/8', chg: '6/8' },
    { n: 6, s: 17.5, e: 23.5, ts: '12/8', chg: '12/8' },
    { n: 7, s: 23.5, e: 28, ts: '9/8', chg: '9/8' },
  ]);

  // Verify recapitulation restores 4/4 at beat 121
  const recap = tl.measures.find((m) => m.beat === 121);
  assert.ok(recap);
  assert.deepEqual(recap.timeSignatureChange, { numerator: 4, denominator: 4 });
  assert.equal(recap.endBeat, 125);

  // Verify beat 196 returns to 9/8
  const m196 = tl.measures.find((m) => m.beat === 196);
  assert.ok(m196);
  assert.deepEqual(m196.timeSignatureChange, { numerator: 9, denominator: 8 });
  assert.equal(m196.endBeat, 200.5);

  // Verify every meter change has non-overlapping gutter geometry
  let prevX = -1;
  for (const m of tl.measures) {
    const startX = tl.beatToX(m.beat);
    assert.ok(m.barX > prevX, `barX monotonic at measure ${m.measureNumber}`);
    assert.ok(startX >= m.barX, `note start after barline at measure ${m.measureNumber}`);
    if (m.timeSignatureChange) {
      assert.ok(m.sigX > m.barX, `sigX after barline at measure ${m.measureNumber}`);
      assert.ok(startX - m.sigX >= 30, `clear gap before downbeat at measure ${m.measureNumber}`);
      assert.equal(tl.xToBeat(m.sigX), m.beat, `click on time sig snaps to beat ${m.beat}`);
    }
    assert.ok(Math.abs(tl.xToBeat(startX + 10) - (m.beat + 10 / 78)) < 1e-6);
    prevX = startX;
  }

  // Verify timeSignatureAtBeat lookup across transitions
  assert.deepEqual(tl.timeSignatureAtBeat(7.5), { numerator: 4, denominator: 4 });
  assert.deepEqual(tl.timeSignatureAtBeat(8.0), { numerator: 3, denominator: 4 });
  assert.deepEqual(tl.timeSignatureAtBeat(12.0), { numerator: 7, denominator: 8 });
  assert.deepEqual(tl.timeSignatureAtBeat(15.0), { numerator: 6, denominator: 8 });
  assert.deepEqual(tl.timeSignatureAtBeat(18.0), { numerator: 12, denominator: 8 });
  assert.deepEqual(tl.timeSignatureAtBeat(24.0), { numerator: 9, denominator: 8 });
  assert.deepEqual(tl.timeSignatureAtBeat(122.0), { numerator: 4, denominator: 4 });
  assert.deepEqual(tl.timeSignatureAtBeat(200.0), { numerator: 9, denominator: 8 });

  // Verify all 31 inline changes are rendered
  const inlineCount = tl.measures.filter((m) => m.timeSignatureChange).length;
  assert.equal(inlineCount, 31);
  assert.equal(tl.boundaries[tl.boundaries.length - 1], 208);
});

test('detectRolledChordAnchors aligns Fushishanxia Bar 106 rolled Fmaj7 and ignores non-rolled passages', () => {
  const fushi = JSON.parse(
    fs.readFileSync(path.join(ROOT, 'public/scores/pop-eason-fushishanxia.json'), 'utf8'),
  );
  const getMeasure = (beat) => (beat < 2 ? 0 : 1 + Math.floor((beat - 2) / 4));
  const anchors = detectRolledChordAnchors(fushi.notes, getMeasure);
  assert.equal(anchors.get('pe-fush-1094'), 422);
  assert.equal(anchors.get('pe-fush-1095'), 422);
  assert.equal(anchors.get('pe-fush-1096'), 422);
  assert.equal(anchors.has('pe-fush-1093'), false);

  // Ignore simultaneous micro-jitter (<= 0.025), cross-barline rolls, and fast non-overlapping runs
  const synthetic = [
    { id: 'sim1', midi: 60, startBeat: 0, durationBeats: 2, velocity: 0.7, hand: 'right' },
    { id: 'sim2', midi: 64, startBeat: 0.02, durationBeats: 1.98, velocity: 0.7, hand: 'right' },
    { id: 'xb1', midi: 60, startBeat: 3.95, durationBeats: 2, velocity: 0.7, hand: 'right' },
    { id: 'xb2', midi: 67, startBeat: 4.05, durationBeats: 1.9, velocity: 0.7, hand: 'right' },
    { id: 'run1', midi: 60, startBeat: 8.0, durationBeats: 0.25, velocity: 0.7, hand: 'right' },
    { id: 'run2', midi: 62, startBeat: 8.25, durationBeats: 0.25, velocity: 0.7, hand: 'right' },
  ];
  const synAnchors = detectRolledChordAnchors(synthetic, (b) => Math.floor(b / 4));
  assert.equal(synAnchors.size, 0);

  // Verify final sustained Fmaj7 in Fushishanxia has a single continuous pedal event (422..429.9)
  const tailPedals = fushi.pedalEvents.filter((p) => p.endBeat >= 422);
  assert.deepEqual(tailPedals, [{ startBeat: 422, endBeat: 429.9 }]);
});

test('SMuFL arpeggios, tie direction and adaptive ties follow grand-staff engraving', async () => {
  const { arpeggioSegments, BRAVURA_GLYPHS } = await loadBundledModule('src/utils/bravuraSmufl.ts', 'glyphs.mjs');
  const arp = arpeggioSegments(40, 87, 112);
  assert.equal(arp[0].y, 116);
  assert.ok(arp.length >= 3);
  const advance = BRAVURA_GLYPHS.wiggleArpeggiatoUp.adv;
  for (const [i, seg] of arp.entries()) {
    assert.ok(Math.abs(seg.y - seg.scaleX * advance - (arp[i + 1]?.y ?? 83)) < 1e-6);
  }

  // C4 (y=112), E4 (y=102), A4 (y=87) sorted ascending by diatonicStep
  const ys = [112, 102, 87];
  assert.equal(computeTieCurveDirection(0, ys, -1, 'right', 0), 1); // C4 down
  assert.equal(computeTieCurveDirection(1, ys, -1, 'right', 2), -1); // E4 up into wider E4-A4 gap
  assert.equal(computeTieCurveDirection(2, ys, -1, 'right', 5), -1); // A4 up
  assert.equal(computeTieCurveDirection(0, [219], 1, 'left', -19), -1); // single bass F1 up

  // Explicit archDepth keeps legacy quadratic Q path for Violin/Guitar callers
  assert.match(buildTiePath(10, 50, 40, 50, 1, 3.5, 10), /^M 10 53\.5 Q 25 60 40 53\.5$/);

  // Omitted archDepth produces span-adaptive cubic Bezier C path
  const shortTie = buildTiePath(10, 100, 80, 100, 1, 4);
  const longTie = buildTiePath(10, 100, 460, 100, 1, 4);
  assert.match(shortTie, /^M 10 104 C /);
  assert.match(longTie, /^M 10 104 C /);
  const cyShort = Number(shortTie.match(/C [\d.]+ ([\d.]+)/)[1]);
  const cyLong = Number(longTie.match(/C [\d.]+ ([\d.]+)/)[1]);
  assert.ok(cyLong > cyShort, `expected longer tie bulge (${cyLong}) > shorter tie bulge (${cyShort})`);
  assert.ok(cyLong - 104 >= 17, `expected 450px tie bulge near 18px, got ${cyLong - 104}`);
});

test('beam quads keep vertical edges, stem overlap and free stub ends', () => {
  const { computeBeamQuad, buildBeamPolygonPath } = engravingMod;
  const q = computeBeamQuad({ x1: 100, y1: 80, x2: 140, y2: 72 }, 3.8, 0.65);
  assert.equal(q[0][0], q[3][0], 'left edge must be strictly vertical');
  assert.equal(q[1][0], q[2][0], 'right edge must be strictly vertical');
  assert.ok(Math.abs(q[0][0] - 99.35) < 1e-6);
  assert.ok(Math.abs(q[1][0] - 140.65) < 1e-6);
  assert.ok(Math.abs((q[3][1] - q[0][1]) - 3.8) < 1e-6);
  assert.ok(Math.abs((q[2][1] - q[1][1]) - 3.8) < 1e-6);
  const slope = (72 - 80) / (140 - 100);
  assert.ok(Math.abs((q[1][1] - q[0][1]) / (q[1][0] - q[0][0]) - slope) < 1e-6);

  const stubR = computeBeamQuad({ x1: 100, y1: 80, x2: 109.2, y2: 78.16, stub: 'right' }, 2.9, 0.625);
  assert.ok(Math.abs(stubR[0][0] - 99.375) < 1e-6, 'stem end extends by halfStemWidth');
  assert.ok(Math.abs(stubR[1][0] - 109.2) < 1e-6, 'free right stub end does not overshoot');
  const path = buildBeamPolygonPath({ x1: 100, y1: 80, x2: 140, y2: 72 }, 3.6, 0.625);
  assert.match(path, /^M 99\.375 .* L 140\.625 .* L 140\.625 .* L 99\.375 .* Z$/);
  for (const dx of [0, 1e-9]) {
    const tiny = computeBeamQuad({ x1: 2, y1: 5, x2: 2 + dx, y2: 5 }, 3, 0.65);
    assert.ok(tiny.flat().every(Number.isFinite));
    assert.equal(tiny[1][1], 3.5);
  }
  for (const stemDir of [1, -1]) {
    for (const side of ['left', 'right']) {
      const i = side === 'left' ? 1 : 0;
      const group = [0, 1].map(j => ({ x: 100 + 6 * j, flags: i === j ? 2 : 1, stemDir, noteYs: [70 + j] }));
      const geom = engravingMod.computeBeamGroupGeometry(group);
      const [stub] = geom.secondary;
      assert.equal(stub.stub, side);
      assert.ok(Math.abs(stub.y1 - geom.stemTipYs[i] + stemDir * 6.2) < 1e-6);
      assert.ok(Math.abs(stub.x2 - stub.x1) <= 3);
      const quad = computeBeamQuad(stub, 3, 0.65);
      assert.equal(quad[i][0], stub.x1 + (i ? 0.65 : -0.65));
      assert.equal(quad[1 - i][0], stub.x2);
    }
  }
});

test('Bravura meters keep a clear middle-line gap', async () => {
  const {
    BRAVURA_GLYPHS,
    TIME_SIG_INITIAL_SCALE,
    TIME_SIG_INLINE_SCALE,
    TIME_SIG_NUM_OFFSET_Y,
    TIME_SIG_DEN_OFFSET_Y,
  } = await loadBundledModule('src/utils/bravuraSmufl.ts', 'glyphs-meter.mjs');
  assert.deepEqual([TIME_SIG_INITIAL_SCALE, TIME_SIG_INLINE_SCALE, TIME_SIG_NUM_OFFSET_Y, TIME_SIG_DEN_OFFSET_Y],
    [0.92, 0.86, 9.5, 30.5]);
  for (const [num, den] of [[2, 4], [3, 8], [2, 8], [4, 4], [6, 8]]) {
    const gn = BRAVURA_GLYPHS[`timeSig${num}`];
    const gd = BRAVURA_GLYPHS[`timeSig${den}`];
    const numTop = TIME_SIG_NUM_OFFSET_Y + gn.y0 * TIME_SIG_INITIAL_SCALE;
    const numBot = TIME_SIG_NUM_OFFSET_Y + gn.y1 * TIME_SIG_INITIAL_SCALE;
    const denTop = TIME_SIG_DEN_OFFSET_Y + gd.y0 * TIME_SIG_INITIAL_SCALE;
    const denBot = TIME_SIG_DEN_OFFSET_Y + gd.y1 * TIME_SIG_INITIAL_SCALE;
    assert.ok(numTop >= -0.05, `${num}/${den} numerator top clipped: ${numTop}`);
    assert.ok(denBot <= 40.05, `${num}/${den} denominator bottom clipped: ${denBot}`);
    assert.ok(denTop - numBot >= 2.0, `${num}/${den} middle-line gap too tight: ${denTop - numBot}`);
  }
});

test('piano dynamics keep sparse repeats, unknown text and brief contrasts without mutating the source', () => {
  const simplify = engravingMod.simplifyDisplayDynamics;
  const d = (beat, marking) => Object.freeze({ beat, marking });
  const events = Object.freeze([d(0, 'pp'), d(0, 'p'), d(0.1, 'ff'), d(0.2, 'pp'),
    d(0.3, 'sfz'), d(0.3, 'constructor'), d(0.4, 'sfz'), d(10, 'p'), d(48, 'p')]);
  for (const bar of [1e-9, 1.5, 4, 1e9, NaN, Infinity]) {
    assert.deepEqual(simplify([], bar), []);
    assert.deepEqual(simplify(events.slice(0, 1), bar), [events[0]]);
    assert.deepEqual(simplify([events.at(-1), ...events.slice(0, -1)], bar), [events[0], ...events.slice(2)]);
    assert.deepEqual(simplify([d(0, 'p'), d(0, 'p'), d(1, ' P '), d(48, 'p')], bar), [d(0, 'p'), d(48, 'p')]);
  }
  for (const timeSignature of [null, {}, '3/8', { numerator: 0, denominator: 4 }, { numerator: 3, denominator: 0 }]) {
    assert.deepEqual(buildMeasureTimeline({ totalBeats: 8, timeSignature }, 78).boundaries, [0, 4, 8]);
  }
});

test('live piano beams leave clear white space on both sides of the staff', () => {
  const { PIANO_BEAM: b, computeBeamGroupGeometry } = engravingMod;
  for (const stemDir of [1, -1]) {
    const g = computeBeamGroupGeometry([3, 3, 2].map((flags, i) =>
      ({ flags, stemDir, x: 20 * i, noteYs: [50 + 4 * i] })));
    assert.equal(g.tertiary.length, 1);
    assert.equal(g.secondary.length, 2);
    assert.ok(Math.abs(g.primary.y1 - g.secondary[0].y1) - (b.primary + b.secondary) / 2 >= 2.24);
    assert.ok(Math.abs(g.secondary[0].y1 - g.tertiary[0].y1) - (b.secondary + b.tertiary) / 2 >= 2.89);
    assert.ok(g.stemTipYs.every((y, i) => (y - g.stemBaseYs[i]) * stemDir >= 29 - 1e-6));
  }
});
