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
const catalogMod = await loadBundledModule(
  'src/data/catalog/musetrainerCatalog.ts',
  'catalog.mjs',
);

const { buildMeasureTimeline, normalizeTimeSignatureChanges } = sheetMod;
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
