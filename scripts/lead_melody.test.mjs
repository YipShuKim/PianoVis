import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { buildSync } from 'esbuild';

const { outputFiles } = buildSync({
  entryPoints: [fileURLToPath(new URL('../src/utils/leadMelody.ts', import.meta.url))],
  bundle: true, write: false, format: 'esm', platform: 'node',
});
const { extractLeadMelody } = await import(
  `data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString('base64')}`
);

const keySignature = { tonic: 'C', mode: 'major', sharps: 0 };
function leadFor(id) {
  const score = JSON.parse(readFileSync(new URL(`../public/scores/${id}.json`, import.meta.url)));
  return extractLeadMelody({ ...score, keySignature });
}

const myth = leadFor('ost-film-meili-shenhua');
const byBeat = new Map(myth.map(n => [n.startBeat, n]));

test('美丽的神话 keeps sustained weak-beat harmony tops across registers', () => {
  for (const [midi, beats] of [
    [71, [14.1]], [76, [51, 75, 163, 187]], [79, [85, 93, 101, 109]], [88, [87.75, 103.75]],
  ]) {
    for (const beat of beats) assert.equal(byBeat.get(beat)?.midi, midi, `beat ${beat}`);
  }
  assert.equal(byBeat.get(87.75).durationBeats, 1.2);
});

test('美丽的神话 keeps the chorus through the full weak-beat run and repeats', () => {
  for (const start of [95.5, 207.5, 275.5]) {
    const run = myth.filter(n => n.startBeat >= start && n.startBeat < start + 2.5);
    assert.deepEqual(run.map(n => [n.startBeat - start, n.midi]), [[0, 84], [0.25, 84], [1.5, 81], [2, 83]]);
  }
  const chorus = myth.filter(n => n.startBeat >= 84 && n.startBeat <= 98);
  for (const [i, n] of chorus.slice(1).entries()) {
    assert.ok(n.startBeat - chorus[i].startBeat - chorus[i].durationBeats <= 0.06, `gap before ${n.startBeat}`);
  }
});

test('美丽的神话 still excludes quiet inner fills', () => {
  for (const beat of [6.5, 7.5, 48.5, 56.75, 70.75, 80.75]) assert.ok(!byBeat.has(beat), `beat ${beat}`);
});

test('晴天 keeps both phrase edges but drops the sustained pad and quiet interlude', () => {
  const lead = leadFor('qing-tian');
  for (const start of [75.75, 187.75]) {
    const phrase = lead.filter(n => n.startBeat >= start && n.startBeat <= start + 3.25);
    assert.deepEqual(phrase.map(n => n.startBeat), [start, start + 3.25]);
  }
});

test('a frequent inner chord level under louder attacks is not a metric accent', () => {
  const lead = leadFor('pop-famous-beatles-hey-jude');
  assert.deepEqual(lead.filter(n => n.startBeat >= 10 && n.startBeat <= 11.5)
    .map(n => [n.startBeat, n.midi]), [[10, 77], [11.5, 77]]);
});

test('mixed runs keep weak melody notes without reviving the low accompaniment', () => {
  const lead = leadFor('ost-film-bellas-lullaby');
  assert.deepEqual(lead.filter(n => n.startBeat >= 45 && n.startBeat < 48.5)
    .map(n => [n.startBeat, n.midi]), [[45, 83], [45.5, 79], [47, 76]]);
  const sustained = leadFor('ost-tv-liangliang').find(n => n.startBeat === 389);
  assert.equal(sustained?.midi, 79);
  assert.equal(sustained.durationBeats, 2.925);
});

test('two regular levels keep the upper line even with a wider accent difference', () => {
  const notes = Array.from({ length: 8 }, (_, startBeat) => {
    const weak = startBeat % 2 === 1;
    return [72, weak ? 77 : 76].map(midi => ({
      id: `${startBeat}-${midi}`, midi, startBeat, durationBeats: 0.95,
      hand: 'right', velocity: weak ? 0.68 : 0.9,
    }));
  }).flat();
  assert.deepEqual(extractLeadMelody({ notes, keySignature }).map(n => n.midi),
    [76, 77, 76, 77, 76, 77, 76, 77]);
});
