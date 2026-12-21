import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { buildSync } from 'esbuild';

const { outputFiles } = buildSync({
  entryPoints: [fileURLToPath(new URL('../src/utils/violinFingering.ts', import.meta.url))],
  bundle: true,
  write: false,
  platform: 'node',
  format: 'esm',
});

const {
  VIOLIN_OPEN_STRINGS,
  VIOLIN_STRING_NAMES,
  getViolinStringName,
  midiToViolinCandidates,
  planViolinPerformance,
} = await import(
  `data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString('base64')}`
);

function makeNote(id, midi, startBeat, durationBeats = 0.5, velocity = 0.78) {
  return {
    id,
    midi,
    startBeat,
    durationBeats,
    velocity,
    hand: 'right',
    finger: 1,
  };
}

test('open string constants and string name lookup match G3/D4/A4/E5', () => {
  assert.deepEqual([...VIOLIN_OPEN_STRINGS], [55, 62, 69, 76]);
  assert.deepEqual([...VIOLIN_STRING_NAMES], ['G', 'D', 'A', 'E']);
  assert.equal(getViolinStringName(0), 'G');
  assert.equal(getViolinStringName(1), 'D');
  assert.equal(getViolinStringName(2), 'A');
  assert.equal(getViolinStringName(3), 'E');
});

test('midiToViolinCandidates covers full G3..E7 range with valid positions and fingers', () => {
  for (let midi = 55; midi <= 100; midi++) {
    const cands = midiToViolinCandidates(midi);
    assert.ok(cands.length >= 1, `Expected at least 1 candidate for MIDI ${midi}`);

    for (const c of cands) {
      assert.ok([0, 1, 2, 3].includes(c.stringIndex));
      assert.equal(c.stringName, VIOLIN_STRING_NAMES[c.stringIndex]);
      assert.ok(c.semitoneOffset >= 0);
      assert.equal(
        VIOLIN_OPEN_STRINGS[c.stringIndex] + c.semitoneOffset,
        midi,
        `Pitch mismatch on MIDI ${midi}`,
      );
      assert.ok(c.position >= 1 && c.position <= 7, `Invalid position ${c.position} for MIDI ${midi}`);
      assert.ok([0, 1, 2, 3, 4].includes(c.finger), `Invalid finger ${c.finger}`);
      if (c.semitoneOffset === 0) {
        assert.equal(c.finger, 0);
        assert.equal(c.position, 1);
      } else {
        assert.ok(c.finger >= 1 && c.finger <= 4);
      }
    }
  }

  // Open strings include finger 0 and upper three open strings also include stopped lower-string alternatives
  for (const [idx, openMidi] of VIOLIN_OPEN_STRINGS.entries()) {
    const cands = midiToViolinCandidates(openMidi);
    const openCand = cands.find((c) => c.stringIndex === idx && c.finger === 0);
    assert.ok(openCand, `Missing open-string candidate for MIDI ${openMidi}`);
    if (idx > 0) {
      const stoppedAlt = cands.find((c) => c.stringIndex === idx - 1 && c.finger > 0);
      assert.ok(stoppedAlt, `Missing stopped lower-string candidate for MIDI ${openMidi}`);
      assert.equal(stoppedAlt.semitoneOffset, 7);
    }
  }

  // Out-of-range pitches clamp cleanly without throwing
  const lowClamped = midiToViolinCandidates(48);
  assert.ok(lowClamped.length >= 1);
  assert.equal(lowClamped[0].stringIndex, 0);
  assert.equal(lowClamped[0].semitoneOffset, 0);

  const highClamped = midiToViolinCandidates(108);
  assert.ok(highClamped.length >= 1);
  assert.equal(highClamped[0].stringIndex, 3);
  assert.equal(highClamped[0].semitoneOffset, 24);
});

test('DP keeps beginner D-major scale in 1st position and avoids erratic string crossings on neighbor turns', () => {
  // D4 E4 F#4 G4 A4 B4 C#5 D5
  const dMajorPitches = [62, 64, 66, 67, 69, 71, 73, 74];
  const scaleNotes = dMajorPitches.map((m, i) => makeNote(`s-${i}`, m, i * 0.5, 0.5));
  const scalePlans = planViolinPerformance(scaleNotes, {
    tempoBpm: 96,
    category: 'beginner',
    preferLowerPosition: true,
  });

  assert.equal(scalePlans.length, scaleNotes.length);
  for (const p of scalePlans) {
    assert.equal(p.position, 1, `Beginner D-major scale should stay in 1st position (got ${p.position} on MIDI ${p.midi})`);
  }
  // Open D4 and open A4 used naturally in beginner 1st position
  assert.equal(scalePlans[0].finger, 0);
  assert.equal(scalePlans[0].stringName, 'D');
  assert.equal(scalePlans[4].finger, 0);
  assert.equal(scalePlans[4].stringName, 'A');

  // Fast neighbor figure D5-E5-D5-E5-D5 should stay on A string with 4th finger rather than crossing A-E-A-E-A
  const turnPitches = [74, 76, 74, 76, 74];
  const turnNotes = turnPitches.map((m, i) => makeNote(`t-${i}`, m, i * 0.25, 0.25));
  const turnPlans = planViolinPerformance(turnNotes, {
    tempoBpm: 132,
    category: 'etude',
  });
  const crossings = turnPlans.slice(1).filter((p, i) => p.stringIndex !== turnPlans[i].stringIndex).length;
  assert.equal(crossings, 0, 'Fast D5-E5 neighbor turn should avoid rapid A/E string-crossing jitter');
  assert.equal(turnPlans[1].stringName, 'A');
  assert.equal(turnPlans[1].finger, 4);
});

test('high virtuoso passage climbs smoothly across positions up to E7 (100)', () => {
  const climbPitches = [76, 78, 80, 81, 83, 85, 87, 88, 90, 92, 93, 95, 97, 99, 100];
  const notes = climbPitches.map((m, i) => makeNote(`v-${i}`, m, i * 0.25, 0.25, 0.84));
  const plans = planViolinPerformance(notes, { tempoBpm: 120, category: 'virtuoso' });

  assert.equal(plans.length, climbPitches.length);
  assert.equal(plans.at(-1).midi, 100);
  assert.equal(plans.at(-1).stringName, 'E');
  assert.equal(plans.at(-1).position, 7);
  assert.ok(plans.at(-1).finger >= 1 && plans.at(-1).finger <= 4);

  // Positions should ascend monotonically without wild oscillation
  for (let i = 1; i < plans.length; i++) {
    assert.ok(
      plans[i].position >= plans[i - 1].position - 1,
      `Unexpected backward position jump from ${plans[i - 1].position} to ${plans[i].position}`,
    );
  }
});

test('simultaneous double, triple, and quadruple stops have zero same-string collisions', () => {
  const chords = [
    [55, 62],             // Open G + Open D
    [60, 67],             // C4 + G4 fifth/octave double stop
    [69, 69],             // Unison A4 across D and A strings
    [91, 96],             // High double stop G6 + C7 across A and E strings
    [57, 64, 73],         // A-major triple stop
    [55, 62, 69, 76],     // 4-open-string chord
    [56, 64, 71, 76],     // Bach E-major 4-voice chord (G#3, E4, B4, E5)
    [55, 62, 70, 79],     // Bach G-minor 4-voice chord (G3, D4, Bb4, G5)
  ];

  const notes = [];
  chords.forEach((pitches, chordIdx) => {
    const beat = chordIdx * 2;
    pitches.forEach((midi, voiceIdx) => {
      notes.push(makeNote(`c-${chordIdx}-${voiceIdx}`, midi, beat, 1.5, 0.86));
    });
  });

  const plans = planViolinPerformance(notes, { tempoBpm: 84, category: 'baroque' });
  assert.equal(plans.length, notes.length);

  for (let chordIdx = 0; chordIdx < chords.length; chordIdx++) {
    const beat = chordIdx * 2;
    const slicePlans = plans.filter((p) => Math.abs(p.startBeat - beat) < 1e-4);
    assert.equal(slicePlans.length, chords[chordIdx].length);

    const distinctStrings = new Set(slicePlans.map((p) => p.stringIndex));
    assert.equal(
      distinctStrings.size,
      slicePlans.length,
      `Same-string collision in chord ${JSON.stringify(chords[chordIdx])}: ${JSON.stringify(slicePlans.map((p) => p.stringName))}`,
    );

    const bowDirs = new Set(slicePlans.map((p) => p.bowDirection));
    assert.equal(bowDirs.size, 1, 'Simultaneous chord voices must share a unified bow direction');
    for (const p of slicePlans) {
      assert.equal(p.isDoubleStop, true);
    }
  }
});

test('bow direction favors up-bow on pickups, alternates on detached runs, and groups legato slurs', () => {
  // Pickup upbeat on beat 3.5 leading into downbeat 4.0 followed by staccato eighths
  const staccatoPhrase = [
    makeNote('p0', 69, 3.5, 0.5, 0.7),   // pickup -> up-bow
    makeNote('p1', 74, 4.0, 0.25, 0.8),  // downbeat staccato -> down-bow
    makeNote('p2', 76, 4.5, 0.25, 0.75), // staccato -> up-bow
    makeNote('p3', 74, 5.0, 0.25, 0.75), // staccato -> down-bow
    makeNote('p4', 71, 5.5, 0.25, 0.75), // staccato -> up-bow
  ];
  const stacPlans = planViolinPerformance(staccatoPhrase, { tempoBpm: 108, category: 'classical' });
  assert.equal(stacPlans[0].bowDirection, 'up');
  assert.equal(stacPlans[1].bowDirection, 'down');
  assert.equal(stacPlans[2].bowDirection, 'up');
  assert.equal(stacPlans[3].bowDirection, 'down');
  assert.equal(stacPlans[4].bowDirection, 'up');
  for (let i = 1; i < stacPlans.length; i++) {
    assert.ok(stacPlans[i].articulation === 'staccato' || stacPlans[i].articulation === 'spiccato');
    assert.equal(stacPlans[i].slurGroupId, undefined);
  }

  // Stepwise lyrical legato phrase groups notes under slurGroupIds with shared bow direction per slur
  const lyricalNotes = [
    makeNote('l0', 66, 0.0, 0.5, 0.74),
    makeNote('l1', 67, 0.5, 0.5, 0.75),
    makeNote('l2', 69, 1.0, 0.5, 0.76),
    makeNote('l3', 71, 1.5, 0.5, 0.77),
    makeNote('l4', 73, 2.0, 0.5, 0.78),
    makeNote('l5', 74, 2.5, 0.5, 0.79),
    makeNote('l6', 76, 3.0, 1.0, 0.82),
  ];
  const lyricalPlans = planViolinPerformance(lyricalNotes, { tempoBpm: 72, category: 'romantic' });
  const slurred = lyricalPlans.filter((p) => p.slurGroupId !== undefined);
  assert.ok(slurred.length >= 4, 'Connected romantic stepwise line should form slur groups');

  const bySlur = new Map();
  for (const p of slurred) {
    const arr = bySlur.get(p.slurGroupId) ?? [];
    arr.push(p);
    bySlur.set(p.slurGroupId, arr);
  }
  for (const [slurId, group] of bySlur.entries()) {
    assert.ok(group.length >= 2, `Slur group ${slurId} must contain at least 2 notes`);
    const dirs = new Set(group.map((g) => g.bowDirection));
    assert.equal(dirs.size, 1, `Notes inside slur ${slurId} must share one bow stroke`);
  }
});

test('vibratoDepth is strictly 0 on open strings and short notes, and warm on sustained stopped notes', () => {
  const notes = [
    makeNote('open-g', 55, 0, 2.0, 0.8),       // Open G3 sustained -> vibrato MUST be 0
    makeNote('short-stop', 71, 2.0, 0.15, 0.8), // Very short B4 -> vibrato MUST be 0
    makeNote('long-stop', 74, 3.0, 2.5, 0.85),  // Long stopped D5 -> expressive vibrato > 0.4
  ];

  const romanticPlans = planViolinPerformance(notes, { tempoBpm: 76, category: 'romantic' });
  assert.equal(romanticPlans[0].finger, 0);
  assert.equal(romanticPlans[0].vibratoDepth, 0);
  assert.equal(romanticPlans[1].vibratoDepth, 0);
  assert.ok(romanticPlans[2].finger > 0);
  assert.ok(
    romanticPlans[2].vibratoDepth > 0.45 && romanticPlans[2].vibratoDepth <= 1,
    `Expected warm romantic vibrato, got ${romanticPlans[2].vibratoDepth}`,
  );

  const beginnerPlans = planViolinPerformance(notes, { tempoBpm: 76, category: 'beginner' });
  assert.ok(
    romanticPlans[2].vibratoDepth > beginnerPlans[2].vibratoDepth,
    'Romantic sustained note should have warmer vibrato than beginner style',
  );
});

test('planViolinPerformance preserves input note order and is strictly deterministic', () => {
  const unsorted = [
    makeNote('n-late', 74, 2.0, 1.0, 0.8),
    makeNote('n-early', 62, 0.0, 1.0, 0.72),
    makeNote('n-mid', 66, 1.0, 1.0, 0.76),
  ];

  const runA = planViolinPerformance(unsorted, { tempoBpm: 92, category: 'classical' });
  const runB = planViolinPerformance(unsorted, { tempoBpm: 92, category: 'classical' });

  assert.deepEqual(runA, runB);
  assert.deepEqual(
    runA.map((p) => p.noteId),
    ['n-late', 'n-early', 'n-mid'],
  );
});
