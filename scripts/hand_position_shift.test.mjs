/**
 * Unit and static verification tests for textbook hand-position shift detection (移位),
 * legend cleanup (方案 A), and circled fingering cues (方案 B).
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const ROOT = fileURLToPath(new URL('../', import.meta.url));

async function loadModules() {
  const result = await build({
    absWorkingDir: ROOT,
    stdin: {
      resolveDir: ROOT + 'src/',
      contents: `
        export * as shift from './utils/handPositionShift';
        export * as catalog from './data/songCatalog';
      `,
    },
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
  });
  const code = Buffer.from(result.outputFiles[0].contents).toString('base64');
  return import(`data:text/javascript;base64,${code}`);
}

const mods = await loadModules();
const { detectHandPositionShifts } = mods.shift;

function mkNote(id, midi, startBeat, finger, hand = 'right', durationBeats = 1) {
  return { id, midi, startBeat, durationBeats, velocity: 0.72, hand, finger };
}

test('1. Fixed five-finger position produces zero shifts for both hands', () => {
  const notes = [
    mkNote('r1', 60, 0, 1, 'right'),
    mkNote('r2', 62, 1, 2, 'right'),
    mkNote('r3', 64, 2, 3, 'right'),
    mkNote('r4', 65, 3, 4, 'right'),
    mkNote('r5', 67, 4, 5, 'right'),
    mkNote('r6', 64, 5, 3, 'right'),
    mkNote('r7', 60, 6, 1, 'right'),
    mkNote('l1', 48, 0, 5, 'left'),
    mkNote('l2', 50, 1, 4, 'left'),
    mkNote('l3', 52, 2, 3, 'left'),
    mkNote('l4', 53, 3, 2, 'left'),
    mkNote('l5', 55, 4, 1, 'left'),
    mkNote('l6', 50, 5, 4, 'left'),
  ];
  const res = detectHandPositionShifts(notes, 'both');
  assert.equal(res.leftCount, 0);
  assert.equal(res.rightCount, 0);
  assert.equal(res.totalCount, 0);
  assert.equal(res.shiftedNoteIds.size, 0);
});

test('2. Explicit hand-position jumps (C position -> G position / octave jump) mark arrival notes', () => {
  const notes = [
    mkNote('n1', 60, 0, 1, 'right'),
    mkNote('n2', 64, 1, 3, 'right'),
    mkNote('n3', 67, 2, 1, 'right'), // shift to G position (anchor 0 -> 4)
    mkNote('n4', 71, 3, 3, 'right'),
    mkNote('n5', 79, 4, 1, 'right'), // octave+ jump (anchor 4 -> 11)
  ];
  const res = detectHandPositionShifts(notes, 'right');
  assert.equal(res.rightCount, 2);
  assert.ok(res.shiftedNoteIds.has('n3'));
  assert.ok(res.shiftedNoteIds.has('n5'));
  assert.ok(!res.shiftedNoteIds.has('n1'));
  assert.ok(!res.shiftedNoteIds.has('n4'));
});

test('3. C major scale thumb-under marks F4(1) once without repeating inside the new position', () => {
  const notes = [
    mkNote('s1', 60, 0, 1, 'right'),
    mkNote('s2', 62, 1, 2, 'right'),
    mkNote('s3', 64, 2, 3, 'right'),
    mkNote('s4', 65, 3, 1, 'right'), // thumb-under arrival
    mkNote('s5', 67, 4, 2, 'right'),
    mkNote('s6', 69, 5, 3, 'right'),
    mkNote('s7', 71, 6, 4, 'right'),
    mkNote('s8', 72, 7, 5, 'right'),
  ];
  const res = detectHandPositionShifts(notes, 'right');
  assert.deepEqual([...res.shiftedNoteIds], ['s4']);
  assert.equal(res.rightCount, 1);
});

test('4. Brief single-note stretch returning immediately to prior anchor is ignored', () => {
  const notes = [
    mkNote('p1', 60, 0, 1, 'right', 0.5),
    mkNote('p2', 64, 0.5, 3, 'right', 0.5),
    mkNote('p3', 69, 1.0, 2, 'right', 0.25), // transient excursion (anchor shift +4), returns in 0.25 beats
    mkNote('p4', 62, 1.25, 2, 'right', 0.5),
    mkNote('p5', 60, 1.75, 1, 'right', 0.5),
  ];
  const res = detectHandPositionShifts(notes, 'right');
  assert.equal(res.totalCount, 0);
});

test('5. Same-key finger substitution marks the substituted note', () => {
  const notes = [
    mkNote('k1', 67, 0, 5, 'right'),
    mkNote('k2', 67, 1, 1, 'right'), // 5 -> 1 substitution shifts thumb anchor by 4 white keys
    mkNote('k3', 71, 2, 3, 'right'),
  ];
  const res = detectHandPositionShifts(notes, 'right');
  assert.deepEqual([...res.shiftedNoteIds], ['k2']);
  assert.equal(res.rightCount, 1);
});

test('6. Cooldown prevents dense spamming while still catching huge jumps', () => {
  const notes = [
    mkNote('c0', 60, 0.0, 1, 'right', 0.25),
    mkNote('c1', 67, 0.25, 1, 'right', 0.25), // shift #1 (Δ = 4)
    mkNote('c2', 71, 0.5, 1, 'right', 0.25),  // Δ = 2, below threshold anyway
    mkNote('c3', 72, 0.5, 1, 'right', 0.25),  // within cooldown and Δ < 5 -> skipped
    mkNote('c4', 84, 0.75, 1, 'right', 0.25), // huge jump Δ >= 5 bypasses cooldown
  ];
  // Remove duplicate beat so each event is distinct
  const seq = [notes[0], notes[1], { ...notes[3], startBeat: 0.5 }, notes[4]];
  const res = detectHandPositionShifts(seq, 'right');
  assert.ok(res.shiftedNoteIds.has('c1'));
  assert.ok(!res.shiftedNoteIds.has('c3'));
  assert.ok(res.shiftedNoteIds.has('c4'));
});

test('7. Single-hand practice mode counts only the selected hand', () => {
  const notes = [
    mkNote('l1', 48, 0, 5, 'left'),
    mkNote('l2', 60, 1, 5, 'left'), // left shift
    mkNote('r1', 60, 0, 1, 'right'),
    mkNote('r2', 72, 1, 1, 'right'), // right shift
  ];
  const onlyLeft = detectHandPositionShifts(notes, 'left');
  assert.equal(onlyLeft.leftCount, 1);
  assert.equal(onlyLeft.rightCount, 0);
  assert.deepEqual([...onlyLeft.shiftedNoteIds], ['l2']);

  const onlyRight = detectHandPositionShifts(notes, 'right');
  assert.equal(onlyRight.leftCount, 0);
  assert.equal(onlyRight.rightCount, 1);
  assert.deepEqual([...onlyRight.shiftedNoteIds], ['r2']);
});

test('8. Representative real scores produce restrained, valid shift ratios', () => {
  const sampleIds = ['beg-little-star', 'ode-to-joy', 'mxl-fur-elise', 'qing-tian'];
  let checked = 0;
  for (const id of sampleIds) {
    const entry = mods.catalog.SONG_CATALOG.find((s) => s.id === id);
    if (!entry || !entry.scoreUrl) continue;
    const scorePath = new URL(`../public${entry.scoreUrl}`, import.meta.url);
    if (!fs.existsSync(scorePath)) continue;
    const score = JSON.parse(fs.readFileSync(scorePath, 'utf8'));
    const res = detectHandPositionShifts(score.notes, 'both');
    const ratio = res.shiftedNoteIds.size / Math.max(1, score.notes.length);
    assert.ok(ratio < 0.45, `${id} shift ratio unexpectedly high: ${ratio.toFixed(2)}`);
    checked++;
  }
  assert.ok(checked >= 2, `Expected at least 2 real scores checked, got ${checked}`);
});

test('9. Static UI verification: dot-crossover removed, on-demand legends, clean bilingual labels', () => {
  const visSrc = fs.readFileSync(new URL('../src/components/VisualizerPage.tsx', import.meta.url), 'utf8');
  const sheetSrc = fs.readFileSync(new URL('../src/components/SheetMusicView.tsx', import.meta.url), 'utf8');
  const wfSrc = fs.readFileSync(new URL('../src/scene/WaterfallNotes3D.ts', import.meta.url), 'utf8');
  const i18nZhSrc = fs.readFileSync(new URL('../src/i18n/locales/zh-Hans.ts', import.meta.url), 'utf8');
  const i18nEnSrc = fs.readFileSync(new URL('../src/i18n/locales/en.ts', import.meta.url), 'utf8');

  assert.ok(!visSrc.includes('dot-crossover'), 'VisualizerPage must not render old dot-crossover legend');
  assert.ok(visSrc.includes('dot-shift'), 'VisualizerPage must render on-demand dot-shift legend');
  assert.ok(visSrc.includes('hasHandShifts'), 'VisualizerPage must guard shift legend on hasHandShifts');

  assert.ok(sheetSrc.includes('engraved.hasAnyCrossover'), 'SheetMusicView must gate crossover legend');
  assert.ok(sheetSrc.includes('engraved.hasAnyShift'), 'SheetMusicView must gate shift legend');
  assert.ok(sheetSrc.includes('sheet-shift-ring'), 'SheetMusicView must render textbook shift rings');
  assert.ok(sheetSrc.includes('#9333ea'), 'SheetMusicView must use distinct purple for crossover');
  assert.ok(!sheetSrc.includes('#b48216'), 'SheetMusicView must remove amber-clashing crossover color');

  assert.ok(wfSrc.includes('detectHandPositionShifts'), 'WaterfallNotes3D must detect shifts for circled badges');

  assert.ok(!i18nZhSrc.includes("crossover: '换手'"), 'i18n must replace 换手 with 跨手');
  assert.ok(!i18nZhSrc.includes("crossoverTag: '换手'"), 'i18n must replace crossoverTag 换手 with 跨手');
  assert.ok(i18nZhSrc.includes("crossover: '跨手'"), 'i18n zh-Hans crossover must be 跨手');
  assert.ok(i18nZhSrc.includes("handShift: '移位'"), 'i18n zh-Hans handShift must be 移位');
  assert.ok(i18nEnSrc.includes("handShift: 'Shift'"), 'i18n en handShift must be Shift');
  assert.ok(i18nEnSrc.includes("crossover: 'Hand Cross'"), 'i18n en crossover must be Hand Cross');
});
