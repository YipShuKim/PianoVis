import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import esbuild from 'esbuild';
import { analyzePianoDifficulty, estimatePianoDifficulty } from '../src/utils/pianoDifficulty.ts';

const fixtures = JSON.parse(readFileSync(new URL('./piano_difficulty.fixtures.json', import.meta.url)));

function expand(example) {
  const notes = [];
  for (let beat = 0; beat < example.beats; beat += example.step) {
    for (const hand of ['left', 'right']) {
      for (const [offset, durationBeats, ...keys] of example[hand] ?? []) {
        for (const midi of keys) notes.push({ hand, midi, startBeat: beat + offset, durationBeats });
      }
    }
  }
  return notes;
}

test('shared examples isolate repetition, synchrony, hand movement, runs and held voices', () => {
  const results = {};
  for (const example of fixtures.examples) {
    const notes = expand(example);
    const key = example.sharps == null ? undefined : example;
    const f = analyzePianoDifficulty(notes.reverse(), example.beats, example.bpm, key);
    assert.equal(f.grade, example.grade, example.name);
    results[example.name] = f;
  }
  const { repeated, moving, together, independent, held, released, flat, natural, chromatic, boundary, jump, step, run } = results;
  assert.ok(repeated.grade < moving.grade && repeated.effective < moving.effective);
  assert.equal(repeated.movingOctaves, 0);
  assert.ok(repeated.octaveSeconds > 40 && moving.movingOctaves > 0);
  assert.equal(together.sync, 1);
  assert.equal(independent.sync, 0);
  assert.ok(together.grade < independent.grade);
  assert.equal(independent.quick7, 0);
  assert.ok(held.grade > released.grade && held.hold > 0 && released.hold === 0);
  assert.equal(flat.score, natural.score);
  assert.equal(flat.chromatic, 0);
  assert.ok(chromatic.score > flat.score);
  assert.equal(boundary.attacks, 256);
  assert.equal(boundary.quick12, 128);
  assert.equal(boundary.hold, 0);
  assert.ok(jump.grade > step.grade && jump.quick12 === 255);
  assert.equal(run.longestRun, 256);
  assert.equal(run.peak, 8);
});

test('sustained octaves and concentrated runs cost more than isolated attacks', () => {
  const repeated = fixtures.examples.find(x => x.name === 'repeated');
  const notes = expand(repeated);
  const isolated = analyzePianoDifficulty(notes.slice(0, 3), repeated.beats, repeated.bpm);
  assert.equal(isolated.octaveSeconds, 0);
  assert.ok(isolated.grade < estimatePianoDifficulty(notes, repeated.beats, repeated.bpm));
  const run = expand(fixtures.examples.find(x => x.name === 'run')).slice(0, 32);
  const burst = analyzePianoDifficulty(run, 32, 120);
  const even = analyzePianoDifficulty(run.map((n, i) => ({ ...n, startBeat: i })), 32, 120);
  assert.equal(burst.effective, even.effective);
  assert.ok(burst.peak > even.peak && burst.score > even.score);
});

test('shared full scores and real excerpts match pinned grades', () => {
  for (const item of fixtures.scores) {
    const score = JSON.parse(readFileSync(new URL('../public/scores/' + item.file + '.json', import.meta.url)));
    const f = analyzePianoDifficulty(score.notes, score.totalBeats, item.bpm, item);
    assert.equal(f.grade, item.grade, item.file);
    if (item.beats) {
      const excerpt = score.notes.filter(n => n.startBeat < item.beats);
      assert.equal(estimatePianoDifficulty(excerpt, item.beats, item.bpm, item), item.excerpt, item.file);
    }
    if (item.file === 'ost-lalaland-someone-in-the-crowd') {
      assert.equal(f.rate.toFixed(2), '3.07');
      assert.deepEqual(f.repeatRates.map(x => (100 * x).toFixed(1)), ['63.3', '29.3']);
      assert.equal((100 * f.sync).toFixed(1), '69.6');
      assert.equal((100 * f.chromatic).toFixed(1), '2.4');
      assert.equal(f.hold, 0);
    }
  }
});

test('MIDI import uses the shared grade with reversed tracks, reattacks and inferred key', async () => {
  const result = await esbuild.build({
    entryPoints: ['src/utils/midiImport.ts'], bundle: true, platform: 'node', format: 'esm', write: false,
  });
  const { parseMidiBuffer } = await import('data:text/javascript;base64,' + Buffer.from(result.outputFiles[0].contents).toString('base64'));
  const { entry, song } = parseMidiBuffer(Uint8Array.from(fixtures.midi).buffer, 'test.mid');
  assert.deepEqual([entry.bpm, entry.totalBeats, entry.keySignature.sharps, entry.difficulty], [100, 4, 0, 2]);
  assert.equal(song.notes[0].durationBeats, 0.495);
  assert.deepEqual(song.notes.map(n => n.hand), ['left', 'right', 'left', 'right', 'left', 'right']);
  assert.equal(entry.difficultyLabel, '2 级');
  const truncated = Uint8Array.from(fixtures.midi.slice(0, 33));
  assert.throws(() => parseMidiBuffer(truncated.buffer, 'truncated.mid'), /No playable piano notes/);
});
