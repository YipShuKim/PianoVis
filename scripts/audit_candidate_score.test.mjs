import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { auditBatch, auditScore } from './audit_candidate_score.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SCRIPT = path.join(ROOT, 'scripts/audit_candidate_score.mjs');

/**
 * Generates a clean, playable 2-hand 4/4 score with natural dynamics and valid fingering.
 */
function makeCleanScore(overrides = {}) {
  const notes = [];
  const melody = [64, 65, 67, 69, 67, 65, 64, 62, 60, 62, 64, 65, 64, 62, 60, 60];
  const fingersR = [2, 3, 4, 5, 4, 3, 2, 1, 1, 2, 3, 4, 3, 2, 1, 1];
  const bass = [48, 55, 52, 55, 48, 55, 52, 55, 45, 52, 48, 52, 43, 50, 48, 48];
  const fingersL = [5, 1, 3, 1, 5, 1, 3, 1, 5, 1, 3, 1, 5, 1, 3, 3];
  let idx = 0;
  for (let i = 0; i < 16; i++) {
    const beat = i * 1.0;
    notes.push({
      id: `n${idx++}`,
      midi: bass[i],
      startBeat: beat,
      durationBeats: 0.9,
      velocity: i % 4 === 0 ? 0.56 : 0.48,
      hand: 'left',
      finger: fingersL[i],
    });
    notes.push({
      id: `n${idx++}`,
      midi: melody[i],
      startBeat: beat,
      durationBeats: 0.9,
      velocity: i % 4 === 0 ? 0.82 : 0.72,
      hand: 'right',
      finger: fingersR[i],
    });
  }
  return {
    totalBeats: 16.0,
    pickupBeats: 0,
    notes,
    pedalEvents: [
      { startBeat: 0.0, endBeat: 3.9 },
      { startBeat: 4.0, endBeat: 7.9 },
      { startBeat: 8.0, endBeat: 11.9 },
      { startBeat: 12.0, endBeat: 15.9 },
    ],
    dynamics: [
      { beat: 0.0, marking: 'mp' },
      { beat: 8.0, marking: 'mf' },
    ],
    ...overrides,
  };
}

function makeCleanMeta(overrides = {}) {
  return {
    id: 'test-clean-waltz-999',
    titleZh: '测试清风练习',
    titleEn: 'Clean Breeze Study',
    composer: 'Test Composer',
    category: 'modern',
    bpm: 96,
    tempoMarking: 'Andante',
    timeSignature: { numerator: 4, denominator: 4 },
    keySignature: { tonic: 'C', mode: 'major', sharps: 0, labelZh: 'C 大调', labelEn: 'C Major' },
    totalBeats: 16.0,
    noteCount: 32,
    pickupBeats: 0,
    slug: 'clean-breeze-study-test-999',
    detailedIntro: '一首四四拍 C 大调测试旋律，右手以级进线条展开，左手以分解低音支撑和声。',
    practiceTips: ['先分练左手低音线条，保持均匀节奏，再加入右手旋律。'],
    metaEn: {
      techniqueFocus: ['Legato phrasing', 'Hand balance'],
      eraOrStyle: 'Modern Solo Piano',
      year: '2024',
      originalLang: 'English',
      catalogOpus: 'Study No. 1',
      detailedIntro: 'A short C major piano study in 4/4 time with a stepwise right-hand melody over broken bass notes.',
      practiceTips: ['Practice the left-hand bass line evenly before adding the melody.'],
    },
    ...overrides,
  };
}

test('clean synthetic score passes all gates', async () => {
  const score = makeCleanScore();
  const meta = makeCleanMeta();
  const res = await auditScore({
    scoreData: score,
    id: meta.id,
    category: meta.category,
    slug: meta.slug,
    meta,
    existingCheck: true,
  });
  assert.equal(res.passed, true, `Expected PASS, got failures: ${res.failures.join('; ')}`);
  assert.equal(res.metrics.offGridPct, 0);
  assert.equal(res.metrics.sameKeyTotal, 0);
  assert.ok(res.metrics.leadMelodyCount > 0);
  assert.equal(res.metrics.leadBadOverlap, 0);
});

test('existing clean songs pass spot-check including --check-hands', async () => {
  const r1 = await auditScore({
    scorePath: path.join(ROOT, 'public/scores/beg-amazing-grace.json'),
    id: 'beg-amazing-grace',
    category: 'beginner',
    meta: { timeSignature: { numerator: 3, denominator: 4 }, tempoMarking: 'Andante' },
    checkHands: true,
    existingCheck: false,
  });
  assert.equal(r1.passed, true, `beg-amazing-grace failed: ${r1.failures.join('; ')}`);
  assert.equal(r1.metrics.handAudit?.passed, true);

  const r2 = await auditScore({
    scorePath: path.join(ROOT, 'public/scores/ost-lalaland-mia-sebastian.json'),
    id: 'ost-lalaland-mia-sebastian',
    category: 'ost',
    meta: { timeSignature: { numerator: 3, denominator: 4 }, tempoMarking: 'Andante', bpm: 80 },
    checkHands: true,
    existingCheck: false,
  });
  assert.equal(r2.passed, true, `ost-lalaland-mia-sebastian failed: ${r2.failures.join('; ')}`);
  assert.equal(r2.metrics.handAudit?.passed, true);
});

test('Croatian Rhapsody retains the library pedal marks in bars 34–37 and a playable reprise', async () => {
  const id = 'ost-croatian-rhapsody';
  const score = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/scores', id + '.json'), 'utf8'));
  const result = await auditScore({ scoreData: score, id, category: 'modern', existingCheck: false });
  assert.equal(result.passed, true, result.failures.join('; '));
  assert.equal(score.notes.length, 1957);

  const middle = score.pedalEvents.filter(p => p.endBeat > 132 && p.startBeat < 148);
  assert.deepEqual(middle, [132, 136, 140, 144].map(startBeat => ({ startBeat, endBeat: startBeat + 3.88 })));
});

test('Gate 1 catches AMT off-grid drift, classical AMT entropy, semitone clusters, glitches, stuck notes, flat velocity', async () => {
  // 1a. Non-classical off-grid >= 2%
  const offScore = makeCleanScore();
  offScore.notes[2].startBeat = 1.11;
  offScore.notes[4].startBeat = 2.09;
  const rOff = await auditScore({ scoreData: offScore, id: 't-off', category: 'pop' });
  assert.equal(rOff.passed, false);
  assert.ok(rOff.failures.some((f) => f.includes('Off-grid ratio')));

  // 1b. Classical AMT uniform micro-timing scatter + scattered durations
  const amtClassical = makeCleanScore();
  amtClassical.notes.forEach((n, idx) => {
    if (idx > 1) {
      const jitter = ((idx * 37) % 19) * 0.011 + 0.055;
      n.startBeat = Number((n.startBeat + jitter).toFixed(4));
      n.durationBeats = Number((0.41 + ((idx * 17) % 13) * 0.031).toFixed(4));
    }
  });
  amtClassical.totalBeats = Math.max(...amtClassical.notes.map((n) => n.startBeat + n.durationBeats));
  const rAmtCls = await auditScore({ scoreData: amtClassical, id: 't-amt-cls', category: 'classical' });
  assert.equal(rAmtCls.passed, false);
  assert.ok(rAmtCls.failures.some((f) => f.includes('Suspected AMT')));

  // 1c. Semitone cluster >= 25%
  const clusterScore = makeCleanScore();
  for (let i = 0; i < 16; i += 2) {
    clusterScore.notes.push({
      id: `cl${i}`,
      midi: clusterScore.notes[i * 2 + 1].midi + 1,
      startBeat: i * 1.0,
      durationBeats: 0.8,
      velocity: 0.65,
      hand: 'right',
      finger: 5,
    });
  }
  const rClus = await auditScore({ scoreData: clusterScore, id: 't-clus', category: 'modern' });
  assert.equal(rClus.passed, false);
  assert.ok(rClus.failures.some((f) => f.includes('semitone cluster')));

  // 1d. Micro-glitch, stuck sustain, out-of-range MIDI, flat velocity
  const badNumeric = makeCleanScore();
  badNumeric.notes[0].durationBeats = 0.01; // < 1/32
  badNumeric.notes[1].durationBeats = 40;   // > 32
  badNumeric.notes[2].midi = 110;           // > 108
  badNumeric.notes.forEach((n) => { n.velocity = 0.7; });
  const rBadNum = await auditScore({ scoreData: badNumeric, id: 't-badnum', category: 'modern' });
  assert.equal(rBadNum.passed, false);
  assert.ok(rBadNum.failures.some((f) => f.includes('Micro-glitch')));
  assert.ok(rBadNum.failures.some((f) => f.includes('Stuck/runaway')));
  assert.ok(rBadNum.failures.some((f) => f.includes('MIDI pitch outside')));
  assert.ok(rBadNum.failures.some((f) => f.includes('Flat/constant velocity')));
});

test('Gate 2 catches leading silence, bad pickup, trailing silence, and metadata count mismatch', async () => {
  // Leading empty bar
  const leadSil = makeCleanScore();
  leadSil.notes.forEach((n) => { n.startBeat += 4.0; });
  leadSil.totalBeats = 20.0;
  const rLead = await auditScore({ scoreData: leadSil, id: 't-lead', category: 'pop' });
  assert.equal(rLead.passed, false);
  assert.ok(rLead.failures.some((f) => f.includes('Leading empty measure')));

  // Trailing silence > 1 bar
  const trailSil = makeCleanScore({ totalBeats: 28.0 });
  const rTrail = await auditScore({ scoreData: trailSil, id: 't-trail', category: 'pop' });
  assert.equal(rTrail.passed, false);
  assert.ok(rTrail.failures.some((f) => f.includes('Excessive trailing silence')));

  // Invalid pickup >= beatsPerMeasure & noteCount mismatch
  const badMeta = makeCleanMeta({ noteCount: 999 });
  const badPickup = makeCleanScore({ pickupBeats: 4.0 });
  const rPick = await auditScore({ scoreData: badPickup, id: 't-pick', category: 'pop', meta: badMeta });
  assert.equal(rPick.passed, false);
  assert.ok(rPick.failures.some((f) => f.includes('Invalid pickupBeats')));
  assert.ok(rPick.failures.some((f) => f.includes('noteCount')));
});

test('Gate 3 catches sameKey, rhStealsLhAccomp, hand inversion, spans, fingering, and exempts legal rolled chords', async () => {
  // sameKey cross-hand simultaneous
  const skScore = makeCleanScore();
  skScore.notes.push({
    id: 'sk1',
    midi: 64,
    startBeat: 0.0,
    durationBeats: 0.5,
    velocity: 0.6,
    hand: 'left',
    finger: 1,
  });
  const rSk = await auditScore({ scoreData: skScore, id: 't-sk', category: 'pop' });
  assert.equal(rSk.passed, false);
  assert.ok(rSk.failures.some((f) => f.includes('sameKey conflicts')));

  // Non-crossover hand inversion + duplicate finger + excessive onset span
  const ergoBad = makeCleanScore();
  ergoBad.notes[0].midi = 70; // L=70 > R=64 at beat 0
  ergoBad.notes.push({
    id: 'wide1',
    midi: 80, // R has 64 & 80 -> 16st span > 14, same finger 2 -> dup finger
    startBeat: 0.0,
    durationBeats: 0.9,
    velocity: 0.78,
    hand: 'right',
    finger: 2,
  });
  const rErgo = await auditScore({ scoreData: ergoBad, id: 't-ergo', category: 'pop' });
  assert.equal(rErgo.passed, false);
  assert.ok(rErgo.failures.some((f) => f.includes('Non-crossover hand inversion')));
  assert.ok(rErgo.failures.some((f) => f.includes('Simultaneous onset span > 14st')));
  assert.ok(rErgo.failures.some((f) => f.includes('duplicate finger')));

  // Cross-beat sustain span > 10st (non-rolled) FAILS
  const badCross = makeCleanScore();
  badCross.notes[1].durationBeats = 2.0; // RH midi 64 held from 0..2
  badCross.notes[3].midi = 76;           // RH midi 76 at beat 1 (span 12st, gap 1.0b -> NOT a roll)
  const rCrossBad = await auditScore({ scoreData: badCross, id: 't-cross-bad', category: 'modern' });
  assert.equal(rCrossBad.passed, false);
  assert.ok(rCrossBad.failures.some((f) => f.includes('Cross-beat sustain span')));

  // Legal rolled chord of 12 semitones (step 0.08b, spread 0.16b, shared sustain) PASSES
  const rollScore = makeCleanScore();
  // Replace beat 0 RH note (64) with a 3-note rolled chord 64-71-76 (12st) ending together at 0.9
  rollScore.notes = rollScore.notes.filter((n) => !(n.hand === 'right' && n.startBeat === 0));
  rollScore.notes.push(
    { id: 'r1', midi: 64, startBeat: 0.0, durationBeats: 0.9, velocity: 0.72, hand: 'right', finger: 1 },
    { id: 'r2', midi: 71, startBeat: 0.08, durationBeats: 0.82, velocity: 0.76, hand: 'right', finger: 3 },
    { id: 'r3', midi: 76, startBeat: 0.16, durationBeats: 0.74, velocity: 0.82, hand: 'right', finger: 5 },
  );
  const rRoll = await auditScore({ scoreData: rollScore, id: 't-roll', category: 'classical' });
  assert.equal(rRoll.passed, true, `Legal rolled chord should pass, got: ${rRoll.failures.join('; ')}`);

  // rhStealsLhAccomp in pop
  const stealScore = makeCleanScore();
  // Beat 1 RH dips from 64/67 down to 52 (within LH register, >=12st below prev/next RH) while LH is idle at beat 1
  stealScore.notes = stealScore.notes.filter((n) => !(n.hand === 'left' && n.startBeat === 1.0));
  const rhBeat0 = stealScore.notes.find((n) => n.hand === 'right' && n.startBeat === 0.0);
  const rhBeat1 = stealScore.notes.find((n) => n.hand === 'right' && n.startBeat === 1.0);
  const rhBeat2 = stealScore.notes.find((n) => n.hand === 'right' && n.startBeat === 2.0);
  rhBeat0.midi = 72;
  rhBeat1.midi = 55; // 17st dip, <=67, near LH 48/52
  rhBeat1.velocity = 0.65;
  rhBeat2.midi = 72;
  const rSteal = await auditScore({ scoreData: stealScore, id: 't-steal', category: 'pop' });
  assert.equal(rSteal.passed, false);
  assert.ok(rSteal.failures.some((f) => f.includes('rhStealsLhAccomp')));
});

test('Gate 5 catches bad tempoMarking, BANNED_COPY, CJK in EN, invalid/duplicate slug & duplicate ID', async () => {
  const score = makeCleanScore();
  const badMeta = makeCleanMeta({
    id: 'beg-amazing-grace', // duplicate existing ID
    slug: 'amazing-grace',   // duplicate existing slug
    tempoMarking: 'SuperHyperMegaSpeed',
    detailedIntro: '本版本整理自公共领域，旋律动人，情感层次鲜明，由 MIDI 分轨生成。',
    metaEn: {
      techniqueFocus: ['Legato'],
      eraOrStyle: 'Modern 钢琴',
      year: '2024',
      originalLang: 'English',
      catalogOpus: 'Op. 1',
      detailedIntro: 'A nice piece 很好听.',
      practiceTips: ['Play slowly.'],
    },
  });
  const res = await auditScore({
    scoreData: score,
    id: badMeta.id,
    category: badMeta.category,
    slug: badMeta.slug,
    meta: badMeta,
    existingCheck: true,
  });
  assert.equal(res.passed, false);
  assert.ok(res.failures.some((f) => f.includes('tempoMarking')));
  assert.ok(res.failures.some((f) => f.includes('BANNED_COPY')));
  assert.ok(res.failures.some((f) => f.includes('MIDI')));
  assert.ok(res.failures.some((f) => f.includes('CJK character found')));
  assert.ok(res.failures.some((f) => f.includes('Duplicate song ID')));
  assert.ok(res.failures.some((f) => f.includes('Duplicate slug')));
});

test('batch mode & CLI --score --check-hands work on staged directory outside public/scores/ with zero leftover temp files', async () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'pianovis-audit-test-'));
  try {
    const scoresDir = path.join(tmpRoot, 'scores');
    fs.mkdirSync(scoresDir, { recursive: true });
    const score = makeCleanScore();
    const meta = makeCleanMeta();
    const scoreFile = path.join(scoresDir, `${meta.id}.json`);
    fs.writeFileSync(scoreFile, JSON.stringify(score), 'utf8');
    fs.writeFileSync(
      path.join(tmpRoot, 'registry.json'),
      JSON.stringify({
        slugs: { [meta.id]: meta.slug },
        newComposersEn: {},
        sourcesMd: '- Test source',
      }),
      'utf8',
    );
    fs.writeFileSync(
      path.join(tmpRoot, 'catalog.ts'),
      `import type { SongCatalogEntry } from '../../src/types/piano';
export const TEST_CATALOG: SongCatalogEntry[] = [${JSON.stringify({
        id: meta.id,
        titleZh: meta.titleZh,
        titleEn: meta.titleEn,
        composer: meta.composer,
        category: meta.category,
        difficulty: 2,
        difficultyLabel: '2 级',
        bpm: meta.bpm,
        tempoMarking: meta.tempoMarking,
        timeSignature: meta.timeSignature,
        keySignature: meta.keySignature,
        totalBeats: meta.totalBeats,
        noteCount: meta.noteCount,
        pickupBeats: meta.pickupBeats,
        description: meta.titleZh,
        techniqueFocus: ['连奏'],
        accentColor: '#34d399',
        scoreUrl: `/scores/${meta.id}.json`,
        previewNotes: [],
      })}];`,
      'utf8',
    );
    fs.writeFileSync(
      path.join(tmpRoot, 'details.ts'),
      `export const TEST_DETAILS = { "${meta.id}": { names: { popular: [], officialZh: "${meta.titleZh}", officialEn: "${meta.titleEn}", original: "${meta.titleEn}", originalLang: "English", catalogOpus: "Study 1" }, year: "2024", eraOrStyle: "Modern", detailedIntro: "${meta.detailedIntro}", practiceTips: ${JSON.stringify(meta.practiceTips)} } };`,
      'utf8',
    );
    fs.writeFileSync(
      path.join(tmpRoot, 'metaEn.ts'),
      `export const TEST_META_EN = { "${meta.id}": ${JSON.stringify(meta.metaEn)} };`,
      'utf8',
    );

    const beforeTmpFiles = fs
      .readdirSync(path.join(ROOT, 'public/scores'))
      .filter((f) => f.startsWith('__tmp_audit_'));

    const batchRes = await auditBatch({
      batchDir: tmpRoot,
      checkHands: true,
      existingCheck: true,
    });
    assert.equal(batchRes.passed, true, `Batch failed: ${JSON.stringify(batchRes.batchErrors)} ${JSON.stringify(batchRes.results[0]?.failures)}`);
    assert.equal(batchRes.passedCount, 1);

    // Also test CLI invocation with --json
    const cliOut = execFileSync(
      process.execPath,
      [SCRIPT, '--batch', tmpRoot, '--json'],
      { cwd: ROOT, encoding: 'utf8' },
    );
    const cliJson = JSON.parse(cliOut);
    assert.equal(cliJson.passed, true);
    assert.equal(cliJson.total, 1);

    // Ensure zero leftover __tmp_audit_* files in public/scores/
    const afterTmpFiles = fs
      .readdirSync(path.join(ROOT, 'public/scores'))
      .filter((f) => f.startsWith('__tmp_audit_'));
    assert.deepEqual(afterTmpFiles, beforeTmpFiles);
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});
