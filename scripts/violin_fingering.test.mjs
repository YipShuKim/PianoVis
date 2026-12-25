import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';
import { buildSync } from 'esbuild';

const { outputFiles } = buildSync({
  entryPoints: [fileURLToPath(new URL('../src/utils/violinFingering.ts', import.meta.url))],
  bundle: true,
  write: false,
  platform: 'node',
  format: 'esm',
});

const { outputFiles: bowPhysicsOut } = buildSync({
  entryPoints: [fileURLToPath(new URL('../src/utils/violinBowPhysics.ts', import.meta.url))],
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

const {
  createInitialBowKinematicState,
  selectActiveBowStroke,
  stepBowKinematics,
} = await import(
  `data:text/javascript;base64,${Buffer.from(bowPhysicsOut[0].contents).toString('base64')}`
);

const SCORES_DIR = fileURLToPath(new URL('../public/violin-scores', import.meta.url));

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
    assert.equal(p.chordSize, 1);
    assert.equal(p.isDoubleStop, false);
    assert.equal(p.chordRollOffsetMs, 0);
  }
  assert.equal(scalePlans[0].finger, 0);
  assert.equal(scalePlans[0].stringName, 'D');
  assert.equal(scalePlans[4].finger, 0);
  assert.equal(scalePlans[4].stringName, 'A');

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

test('high virtuoso classical passage climbs smoothly across positions up to E7 (100)', () => {
  const climbPitches = [76, 78, 80, 81, 83, 85, 87, 88, 90, 92, 93, 95, 97, 99, 100];
  const notes = climbPitches.map((m, i) => makeNote(`v-${i}`, m, i * 0.25, 0.25, 0.84));
  const plans = planViolinPerformance(notes, { tempoBpm: 120, category: 'classical' });

  assert.equal(plans.length, climbPitches.length);
  assert.equal(plans.at(-1).midi, 100);
  assert.equal(plans.at(-1).stringName, 'E');
  assert.equal(plans.at(-1).position, 7);
  assert.ok(plans.at(-1).finger >= 1 && plans.at(-1).finger <= 4);

  for (let i = 1; i < plans.length; i++) {
    assert.ok(
      plans[i].position >= plans[i - 1].position - 1,
      `Unexpected backward position jump from ${plans[i - 1].position} to ${plans[i].position}`,
    );
  }
});

test('Bach 3/4-note chords and octave/sixth double stops get exact chordSize, roll timings, and distinct strings', () => {
  const chords = [
    // Double stops (sixths, octaves, unisons, high stops) -> chordSize=2, roll=[0, 0]
    { pitches: [64, 73], expectedSize: 2, expectedRoll: [0, 0] }, // E4 + C#5 sixth
    { pitches: [66, 74], expectedSize: 2, expectedRoll: [0, 0] }, // F#4 + D5 sixth
    { pitches: [55, 67], expectedSize: 2, expectedRoll: [0, 0] }, // G3 + G4 octave
    { pitches: [62, 74], expectedSize: 2, expectedRoll: [0, 0] }, // D4 + D5 octave
    { pitches: [69, 69], expectedSize: 2, expectedRoll: [0, 0] }, // Unison A4
    { pitches: [91, 96], expectedSize: 2, expectedRoll: [0, 0] }, // High G6 + C7
    // 3-note Bach Chaconne chords -> chordSize=3, roll=[0, 28, 56] low-string -> high-string
    { pitches: [62, 69, 77], expectedSize: 3, expectedRoll: [0, 28, 56] }, // D minor (D4, A4, F5)
    { pitches: [57, 64, 73], expectedSize: 3, expectedRoll: [0, 28, 56] }, // A major (A3, E4, C#5)
    // 4-note Bach Sonatas/Partitas chords -> chordSize=4, roll=[0, 26, 54, 82] low-string -> high-string
    { pitches: [55, 62, 70, 79], expectedSize: 4, expectedRoll: [0, 26, 54, 82] }, // G minor (G3, D4, Bb4, G5)
    { pitches: [56, 64, 71, 76], expectedSize: 4, expectedRoll: [0, 26, 54, 82] }, // E major (G#3, E4, B4, E5)
    { pitches: [55, 62, 69, 76], expectedSize: 4, expectedRoll: [0, 26, 54, 82] }, // Open G-D-A-E
  ];

  const notes = [];
  chords.forEach((entry, chordIdx) => {
    const beat = chordIdx * 2;
    entry.pitches.forEach((midi, voiceIdx) => {
      notes.push(makeNote(`c-${chordIdx}-${voiceIdx}`, midi, beat, 1.5, 0.86));
    });
  });

  const plans = planViolinPerformance(notes, { tempoBpm: 72, category: 'classical' });
  assert.equal(plans.length, notes.length);

  for (let chordIdx = 0; chordIdx < chords.length; chordIdx++) {
    const beat = chordIdx * 2;
    const spec = chords[chordIdx];
    const slicePlans = plans
      .filter((p) => Math.abs(p.startBeat - beat) < 1e-4)
      .sort((a, b) => a.stringIndex - b.stringIndex);

    assert.equal(slicePlans.length, spec.expectedSize);

    const distinctStrings = new Set(slicePlans.map((p) => p.stringIndex));
    assert.equal(
      distinctStrings.size,
      spec.expectedSize,
      `Same-string collision in chord ${JSON.stringify(spec.pitches)}`,
    );

    const bowDirs = new Set(slicePlans.map((p) => p.bowDirection));
    assert.equal(bowDirs.size, 1, 'Simultaneous chord voices must share a unified bow direction');

    for (const p of slicePlans) {
      assert.equal(p.isDoubleStop, true);
      assert.equal(p.chordSize, spec.expectedSize);
    }

    assert.deepEqual(
      slicePlans.map((p) => p.chordRollOffsetMs),
      spec.expectedRoll,
      `Roll mismatch on chord ${JSON.stringify(spec.pitches)}`,
    );
  }

  // Verify graceful clamping on very fast 16th-note 4-note chords (0.125 beats at 160 BPM = 46.8ms duration)
  const fastChordNotes = [
    makeNote('fc-0', 55, 0, 0.125, 0.85),
    makeNote('fc-1', 62, 0, 0.125, 0.85),
    makeNote('fc-2', 69, 0, 0.125, 0.85),
    makeNote('fc-3', 76, 0, 0.125, 0.85),
    makeNote('fc-next', 74, 0.125, 0.25, 0.8),
  ];
  const fastPlans = planViolinPerformance(fastChordNotes, { tempoBpm: 160, category: 'classical' });
  const fastRolls = fastPlans
    .slice(0, 4)
    .sort((a, b) => a.stringIndex - b.stringIndex)
    .map((p) => p.chordRollOffsetMs);
  assert.equal(fastRolls[0], 0);
  assert.ok(fastRolls[3] < 82 && fastRolls[3] <= 32, `Expected clamped fast roll, got ${fastRolls}`);
  assert.ok(fastRolls[0] < fastRolls[1] && fastRolls[1] < fastRolls[2] && fastRolls[2] < fastRolls[3]);
});

test('sustained drone/pedal voices under and over moving lines have zero same-string collisions', () => {
  // Scenario A: Held A4 (69) drone for 4 beats while B4-C#5-D5-C#5-B4-C#5-D5-E5 moves right above it!
  // Since B4..D5 (< 76) need the A string (or lower), A4 drone + upper voice must never share a string.
  const lowerDronePassage = [
    makeNote('drone-a4', 69, 0.0, 4.0, 0.78),
    ...[71, 73, 74, 73, 71, 73, 74, 76].map((m, i) =>
      makeNote(`upper-${i}`, m, i * 0.5, 0.5, 0.8),
    ),
  ];
  const plansA = planViolinPerformance(lowerDronePassage, { tempoBpm: 88, category: 'classical' });
  const dronePlanA = plansA.find((p) => p.noteId === 'drone-a4');
  for (const p of plansA) {
    if (p.noteId === 'drone-a4') continue;
    assert.notEqual(
      p.stringIndex,
      dronePlanA.stringIndex,
      `Upper voice ${p.noteId} (MIDI ${p.midi}) collided with held A4 drone on ${dronePlanA.stringName} string`,
    );
  }

  // Scenario B: Held open E5 (76) upper pedal for 4 beats while A-string melody moves underneath
  const upperPedalPassage = [
    makeNote('pedal-e5', 76, 0.0, 4.0, 0.76),
    ...[69, 71, 73, 74, 73, 71, 69, 68].map((m, i) =>
      makeNote(`lower-${i}`, m, i * 0.5, 0.5, 0.78),
    ),
  ];
  const plansB = planViolinPerformance(upperPedalPassage, { tempoBpm: 92, category: 'classical' });
  const pedalPlanB = plansB.find((p) => p.noteId === 'pedal-e5');
  for (const p of plansB) {
    if (p.noteId === 'pedal-e5') continue;
    assert.notEqual(
      p.stringIndex,
      pedalPlanB.stringIndex,
      `Lower melody ${p.noteId} (MIDI ${p.midi}) collided with held E5 pedal on ${pedalPlanB.stringName} string`,
    );
  }
});

test('bow direction, slurs, vibrato, and unified V2 categories behave musically', () => {
  const staccatoPhrase = [
    makeNote('p0', 69, 3.5, 0.5, 0.7),
    makeNote('p1', 74, 4.0, 0.25, 0.8),
    makeNote('p2', 76, 4.5, 0.25, 0.75),
    makeNote('p3', 74, 5.0, 0.25, 0.75),
    makeNote('p4', 71, 5.5, 0.25, 0.75),
  ];
  const stacPlans = planViolinPerformance(staccatoPhrase, { tempoBpm: 108, category: 'classical' });
  assert.deepEqual(
    stacPlans.map((p) => p.bowDirection),
    ['up', 'down', 'up', 'down', 'up'],
  );

  const lyricalNotes = [
    makeNote('l0', 66, 0.0, 0.5, 0.74),
    makeNote('l1', 67, 0.5, 0.5, 0.75),
    makeNote('l2', 69, 1.0, 0.5, 0.76),
    makeNote('l3', 71, 1.5, 0.5, 0.77),
    makeNote('l4', 73, 2.0, 0.5, 0.78),
    makeNote('l5', 74, 2.5, 0.5, 0.79),
    makeNote('l6', 76, 3.0, 1.0, 0.82),
  ];
  const ostPlans = planViolinPerformance(lyricalNotes, { tempoBpm: 72, category: 'ost' });
  const slurred = ostPlans.filter((p) => p.slurGroupId !== undefined);
  assert.ok(slurred.length >= 4, 'Connected OST cantabile line should form slur groups');

  // Verify vibrato across all 6 unified categories: beginner, etude, classical, modern, ost, pop
  const vibProbeNotes = [
    makeNote('open-g', 55, 0, 2.0, 0.8),
    makeNote('short-stop', 71, 2.0, 0.15, 0.8),
    makeNote('long-stop', 74, 3.0, 2.5, 0.85),
  ];
  for (const cat of ['beginner', 'etude', 'classical', 'modern', 'ost', 'pop']) {
    const p = planViolinPerformance(vibProbeNotes, { tempoBpm: 76, category: cat });
    assert.equal(p[0].vibratoDepth, 0);
    assert.equal(p[1].vibratoDepth, 0);
    assert.ok(p[2].vibratoDepth > 0.25 && p[2].vibratoDepth <= 1);
  }
  const ostVib = planViolinPerformance(vibProbeNotes, { tempoBpm: 76, category: 'ost' })[2].vibratoDepth;
  const begVib = planViolinPerformance(vibProbeNotes, { tempoBpm: 76, category: 'beginner' })[2].vibratoDepth;
  assert.ok(ostVib > begVib);
});

test('3,000-note polyphonic Bach Chaconne benchmark completes within performance budget with zero collisions', () => {
  // Construct a realistic 3,000-note polyphonic Chaconne score mixing 4-note chords,
  // 3-note chords, double-stop sixths, held bass pedals, and 16th-note bariolage runs.
  const notes = [];
  let beat = 0;
  let idCounter = 0;

  const fourVoiceChords = [
    [55, 62, 70, 79],
    [57, 65, 74, 81],
    [57, 64, 73, 81],
    [62, 69, 77, 86],
  ];
  const threeVoiceChords = [
    [62, 69, 77],
    [60, 67, 76],
    [58, 67, 74],
    [57, 64, 73],
  ];
  const doubleStops = [
    [65, 74],
    [64, 73],
    [62, 70],
    [61, 69],
  ];
  const bariolageRun = [62, 69, 77, 69, 64, 69, 76, 69, 65, 69, 74, 69, 67, 69, 73, 69];

  while (notes.length < 3000) {
    const cycle = Math.floor(notes.length / 40) % 4;
    if (cycle === 0) {
      for (const ch of fourVoiceChords) {
        for (const m of ch) {
          if (notes.length < 3000) notes.push(makeNote(`ch-${idCounter++}`, m, beat, 1.0, 0.86));
        }
        beat += 1.0;
      }
    } else if (cycle === 1) {
      for (const ch of threeVoiceChords) {
        for (const m of ch) {
          if (notes.length < 3000) notes.push(makeNote(`tr-${idCounter++}`, m, beat, 0.75, 0.82));
        }
        beat += 0.75;
      }
    } else if (cycle === 2) {
      for (const ds of doubleStops) {
        for (const m of ds) {
          if (notes.length < 3000) notes.push(makeNote(`ds-${idCounter++}`, m, beat, 0.5, 0.78));
        }
        beat += 0.5;
      }
    } else {
      for (const m of bariolageRun) {
        if (notes.length < 3000) notes.push(makeNote(`br-${idCounter++}`, m, beat, 0.25, 0.75));
        beat += 0.25;
      }
    }
  }

  assert.equal(notes.length, 3000);

  // Warm up JIT twice before collecting best-of-5 min across 5 timed runs
  for (let w = 0; w < 2; w++) {
    planViolinPerformance(notes, { tempoBpm: 66, category: 'classical' });
  }
  let plans = [];
  const samples = [];
  for (let r = 0; r < 5; r++) {
    const t0 = performance.now();
    plans = planViolinPerformance(notes, { tempoBpm: 66, category: 'classical' });
    samples.push(performance.now() - t0);
  }
  const minMs = Math.min(...samples);
  const budgetMs = process.env.CI ? 500 : 180;

  assert.equal(plans.length, 3000);
  assert.ok(
    minMs < budgetMs,
    `3,000-note Chaconne planning min took ${minMs.toFixed(2)} ms (must be < ${budgetMs} ms)`,
  );

  // Verify zero same-string collisions across every multi-note onset in all 3,000 notes
  const byBeat = new Map();
  for (const p of plans) {
    const key = Math.round(p.startBeat * 1000);
    const list = byBeat.get(key) ?? [];
    list.push(p);
    byBeat.set(key, list);
  }
  for (const [, group] of byBeat) {
    if (group.length > 1) {
      const strings = new Set(group.map((g) => g.stringIndex));
      assert.equal(strings.size, group.length);
    }
  }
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

function simulateBowOverPlans(plans, bpm, maxBeats = Infinity) {
  const sorted = [...plans].sort((a, b) => a.startBeat - b.startBeat || a.midi - b.midi);
  const state = createInitialBowKinematicState();
  const dt = 1 / 60;
  const beatStep = (bpm / 60) * dt;
  const endBeat = Math.min(
    maxBeats,
    Math.max(...sorted.map((p) => p.startBeat + p.durationBeats)) + 0.25,
  );

  let onStringBackwardJumps = 0;
  let onStringTeleports = 0;
  let maxStallRunFrames = 0;
  let curStallRunFrames = 0;
  const firstViolationSamples = [];
  const retakePeakLiftByStrokeId = new Map();
  let prevU = null;
  let prevStrokeId = -1;
  let prevDir = null;
  let maxLiftDuringTransition = 0;
  let activeRetakeTarget = -1;

  for (let beat = 0; beat <= endBeat; beat += beatStep) {
    const activePlans = [];
    for (let i = 0; i < sorted.length; i++) {
      const p = sorted[i];
      if (p.startBeat > beat + 0.02) break;
      if (p.startBeat + p.durationBeats >= beat - 0.02) {
        activePlans.push(p);
      }
    }
    const primary = activePlans.length > 0 ? selectActiveBowStroke(beat, activePlans, sorted) : null;

    let nextStroke = null;
    let prevStrokeEndBeat = null;
    const subBounds = [];
    if (primary) {
      let lastBound = -1;
      for (let i = 0; i < sorted.length; i++) {
        const p = sorted[i];
        if (p.bowStrokeId === primary.bowStrokeId) {
          if (primary.bowStrokeType === 'hooked' && Math.abs(p.startBeat - lastBound) > 1e-3) {
            subBounds.push(p.startBeat);
            lastBound = p.startBeat;
          }
          continue;
        }
        if (p.bowStrokeId > primary.bowStrokeId && p.bowStrokeStartBeat >= primary.bowStrokeEndBeat - 0.05) {
          nextStroke = p;
          break;
        }
      }
    } else {
      for (let i = 0; i < sorted.length; i++) {
        const p = sorted[i];
        if (p.startBeat > beat) {
          nextStroke = p;
          break;
        }
        const eb = p.bowStrokeEndBeat;
        if (prevStrokeEndBeat === null || eb > prevStrokeEndBeat) prevStrokeEndBeat = eb;
      }
    }

    const out = stepBowKinematics(state, {
      dt,
      currentBeat: beat,
      effectiveBpm: bpm,
      isPlaying: true,
      primaryStroke: primary,
      nextStroke,
      prevStrokeEndBeat,
      strokeSubNoteBoundaries: subBounds.length >= 2 ? subBounds : undefined,
    });

    if (out.inRetakeArc && nextStroke?.bowRetakeBefore) {
      activeRetakeTarget = nextStroke.bowStrokeId;
      if (out.liftY > maxLiftDuringTransition) maxLiftDuringTransition = out.liftY;
    }

    if (primary) {
      const wasFirstNote = prevStrokeId === -1;
      if (primary.bowStrokeId !== prevStrokeId) {
        if (primary.bowRetakeBefore && activeRetakeTarget === primary.bowStrokeId) {
          retakePeakLiftByStrokeId.set(primary.bowStrokeId, maxLiftDuringTransition);
        }
        maxLiftDuringTransition = 0;
        activeRetakeTarget = -1;
        prevStrokeId = primary.bowStrokeId;
        prevDir = primary.bowDirection;
      }

      const isPizz = activePlans.every((p) => p.articulation === 'pizzicato');
      const isTrem =
        primary.articulation === 'tremolo' && activePlans.some((p) => p.articulation === 'tremolo');

      if (
        !wasFirstNote &&
        prevU !== null &&
        !out.inRetakeArc &&
        out.liftY < 0.03 &&
        !isTrem &&
        !isPizz &&
        prevDir === primary.bowDirection
      ) {
        const du = out.u - prevU;
        if (Math.abs(du) > 0.15) {
          onStringTeleports++;
          if (firstViolationSamples.length < 5) {
            firstViolationSamples.push({ beat, du, u: out.u, prevU, liftY: out.liftY, dir: primary.bowDirection });
          }
        }
        if ((primary.bowDirection === 'down' && du < -0.002) || (primary.bowDirection === 'up' && du > 0.002)) {
          onStringBackwardJumps++;
          if (firstViolationSamples.length < 5) {
            firstViolationSamples.push({ beat, du, u: out.u, prevU, liftY: out.liftY, dir: primary.bowDirection });
          }
        }
      }

      if (!wasFirstNote && prevU !== null) {
        const speed = Math.abs(out.u - prevU) / dt;
        const isBowedActive = !isPizz && !isTrem && !out.inRetakeArc && primary.bowStrokeType !== 'hooked';
        if (isBowedActive && speed < 0.025) {
          curStallRunFrames++;
          if (curStallRunFrames > maxStallRunFrames) maxStallRunFrames = curStallRunFrames;
        } else {
          curStallRunFrames = 0;
        }
      }
    } else {
      curStallRunFrames = 0;
    }

    prevU = out.u;
  }

  return {
    onStringBackwardJumps,
    onStringTeleports,
    maxStallSec: maxStallRunFrames * dt,
    firstViolationSamples,
    retakePeakLiftByStrokeId,
  };
}

test('pachelbel-canon-violin Bar 1 alternates down/up cleanly and all 593 notes have zero on-string jumps', () => {
  const canon = JSON.parse(fs.readFileSync(path.join(SCORES_DIR, 'vcl-pachelbel-canon.json'), 'utf8'));
  assert.equal(canon.notes.length, 593);

  const plans = planViolinPerformance(canon.notes, {
    tempoBpm: 60,
    category: 'classical',
    timeSignature: { numerator: 4, denominator: 4 },
    sourceRepo: canon.sourceRepo,
    bowingSource: canon.bowingSource,
  });

  // Bar 1: F#5 -> E5 -> D5 -> C#5 must alternate down/up/down/up with NO auto-slur
  assert.deepEqual(
    plans.slice(0, 4).map((p) => p.bowDirection),
    ['down', 'up', 'down', 'up'],
  );
  assert.deepEqual(
    plans.slice(0, 4).map((p) => p.slurGroupId),
    [undefined, undefined, undefined, undefined],
  );
  assert.equal(plans[0].bowingSource, 'algorithm');
  assert.deepEqual(
    plans.slice(0, 4).map((p) => p.bowStrokeId),
    [1, 2, 3, 4],
  );

  // Full 593-note kinematic simulation: ZERO backward jumps & ZERO teleports on string
  const sim = simulateBowOverPlans(plans, 60);
  assert.equal(
    sim.onStringBackwardJumps,
    0,
    `Unexpected on-string backward jumps: ${JSON.stringify(sim.firstViolationSamples)}`,
  );
  assert.equal(
    sim.onStringTeleports,
    0,
    `Unexpected on-string teleports: ${JSON.stringify(sim.firstViolationSamples)}`,
  );
});

test('3-tier bowing priority: Tier 1 authoritative score, Tier 2 unverified repair, Tier 3 meter-aware algorithm', () => {
  // Tier 1: Authoritative score slurs, explicit consecutive down-bows, hooked bowing, pizzicato
  const tier1Notes = [
    { ...makeNote('a0', 62, 0.0, 0.5, 0.8), bowDirection: 'down', slurGroupId: 1, articulation: 'tenuto' },
    { ...makeNote('a1', 64, 0.5, 0.5, 0.8), slurGroupId: 1, articulation: 'tenuto' },
    { ...makeNote('a2', 66, 1.0, 1.0, 0.85), bowDirection: 'down' },
    { ...makeNote('a3', 67, 2.0, 1.0, 0.85), bowDirection: 'down' }, // explicit authoritative consecutive down-bow retake
    { ...makeNote('a4', 69, 3.0, 1.0, 0.72), articulation: 'pizzicato' },
  ];
  const t1Plans = planViolinPerformance(tier1Notes, {
    tempoBpm: 84,
    category: 'classical',
    timeSignature: { numerator: 4, denominator: 4 },
    bowingSource: 'authoritative',
  });
  assert.equal(t1Plans[0].bowingSource, 'score');
  assert.equal(t1Plans[0].bowStrokeType, 'hooked');
  assert.equal(t1Plans[0].bowStrokeId, t1Plans[1].bowStrokeId);
  assert.equal(t1Plans[0].bowDirection, 'down');
  assert.equal(t1Plans[1].bowDirection, 'down');
  assert.equal(t1Plans[2].bowDirection, 'down');
  assert.equal(t1Plans[3].bowDirection, 'down');
  assert.equal(t1Plans[3].bowRetakeBefore, true);
  assert.equal(t1Plans[3].bowStrokeType, 'retake');
  assert.equal(t1Plans[4].articulation, 'pizzicato');

  // Verify airborne circular lift on authoritative consecutive down-bow retake (a2 -> a3)
  const simT1 = simulateBowOverPlans(t1Plans, 84);
  assert.equal(simT1.onStringBackwardJumps, 0);
  const peakLift = simT1.retakePeakLiftByStrokeId.get(t1Plans[3].bowStrokeId) ?? 0;
  assert.ok(peakLift >= 0.15, `Expected airborne retake lift >= 0.15, got ${peakLift}`);

  // Tier 2: Unverified web XML with corrupted rest-spanning slur & rapid impossible down-bows
  const tier2Notes = [
    { ...makeNote('u0', 69, 0.0, 0.5, 0.75), bowDirection: 'down', slurGroupId: 9 },
    { ...makeNote('u1', 71, 1.0, 0.5, 0.75), bowDirection: 'down', slurGroupId: 9 }, // 0.5-beat rest inside slur!
    { ...makeNote('u2', 73, 1.5, 0.25, 0.75), bowDirection: 'down' },
    { ...makeNote('u3', 74, 1.75, 0.25, 0.75), bowDirection: 'down' }, // 0ms gap forced down->down!
  ];
  const t2Plans = planViolinPerformance(tier2Notes, {
    tempoBpm: 120,
    category: 'pop',
    timeSignature: { numerator: 4, denominator: 4 },
    bowingSource: 'unverified',
  });
  assert.equal(t2Plans[0].bowingSource, 'repaired');
  assert.equal(t2Plans[0].slurGroupId, undefined, 'Slur spanning >0.15-beat rest must be split');
  assert.notEqual(
    t2Plans[2].bowDirection,
    t2Plans[3].bowDirection,
    'Impossible rapid unslurred same-direction mark must be repaired to alternate',
  );

  // Tier 3: Meter-aware 3/4 with pickup & 6/8 compound meter
  const waltzPickup = [
    makeNote('w0', 69, 0.0, 1.0, 0.72), // pickup beat -> up-bow
    makeNote('w1', 74, 1.0, 1.0, 0.8),  // Bar 1 beat 1 -> down-bow
    makeNote('w2', 73, 2.0, 1.0, 0.74), // Bar 1 beat 2 -> up-bow
    makeNote('w3', 71, 3.0, 1.0, 0.74), // Bar 1 beat 3 -> down-bow (NOT strong beat retake)
  ];
  const waltzPlans = planViolinPerformance(waltzPickup, {
    tempoBpm: 112,
    category: 'classical',
    timeSignature: { numerator: 3, denominator: 4 },
    pickupBeats: 1,
    bowingSource: 'none',
  });
  assert.deepEqual(
    waltzPlans.map((p) => p.bowDirection),
    ['up', 'down', 'up', 'down'],
  );

  const jig68 = [
    makeNote('j0', 69, 0.0, 0.5, 0.72), // pickup eighth -> up-bow
    makeNote('j1', 74, 0.5, 0.5, 0.8),  // Bar 1 beat 1 -> down-bow
    makeNote('j2', 76, 1.0, 0.5, 0.74),
    makeNote('j3', 78, 1.5, 0.5, 0.74),
    makeNote('j4', 79, 2.0, 0.5, 0.76), // second dotted-quarter pulse (beat 4 of 6/8)
    makeNote('j5', 78, 2.5, 0.5, 0.74),
  ];
  const jigPlans = planViolinPerformance(jig68, {
    tempoBpm: 120,
    category: 'beginner',
    timeSignature: { numerator: 6, denominator: 8 },
    pickupBeats: 0.5,
    bowingSource: 'none',
  });
  assert.equal(jigPlans[0].bowDirection, 'up');
  assert.equal(jigPlans[1].bowDirection, 'down');
  assert.equal(
    jigPlans[3].slurGroupId === undefined || jigPlans[3].slurGroupId !== jigPlans[4].slurGroupId,
    true,
    '6/8 auto-slur must not bridge across dotted-quarter pulse boundary',
  );

  // Instant pause damping check
  const pauseState = createInitialBowKinematicState();
  const pausedOut = stepBowKinematics(pauseState, {
    dt: 1 / 60,
    currentBeat: 0.25,
    effectiveBpm: 84,
    isPlaying: false,
    primaryStroke: t1Plans[0],
    nextStroke: t1Plans[2],
    prevStrokeEndBeat: null,
  });
  assert.equal(pausedOut.suppressFriction, true);
});

test('real-score bow kinematic simulation has zero on-string teleports across Bach Chaconne, Vivaldi Spring, and Kreutzer No. 2', () => {
  const cases = [
    { file: 'vcl-bach-bwv1004-5-chaconne.json', bpm: 60, cat: 'classical', ts: { numerator: 3, denominator: 4 }, maxBeats: 64 },
    { file: 'vcl-vivaldi-spring-1.json', bpm: 108, cat: 'classical', ts: { numerator: 4, denominator: 4 }, maxBeats: 64 },
    { file: 'vet-kreutzer-02.json', bpm: 112, cat: 'etude', ts: { numerator: 4, denominator: 4 }, maxBeats: 64 },
  ];

  for (const c of cases) {
    const score = JSON.parse(fs.readFileSync(path.join(SCORES_DIR, c.file), 'utf8'));
    const plans = planViolinPerformance(score.notes, {
      tempoBpm: c.bpm,
      category: c.cat,
      timeSignature: c.ts,
      pickupBeats: score.pickupBeats,
      sourceRepo: score.sourceRepo,
      bowingSource: score.bowingSource,
    });
    const sim = simulateBowOverPlans(plans, c.bpm, c.maxBeats);
    assert.equal(
      sim.onStringBackwardJumps,
      0,
      `${c.file}: unexpected on-string backward jumps: ${JSON.stringify(sim.firstViolationSamples)}`,
    );
    assert.equal(
      sim.onStringTeleports,
      0,
      `${c.file}: unexpected on-string teleports: ${JSON.stringify(sim.firstViolationSamples)}`,
    );
    assert.ok(
      sim.maxStallSec < 0.15,
      `${c.file}: unexpected bow stall of ${sim.maxStallSec.toFixed(3)}s`,
    );
  }
});

test('Viva La Vida bars 18-26 and full score maintain continuous non-stalling bow travel across sustained double-stops', () => {
  const score = JSON.parse(
    fs.readFileSync(path.join(SCORES_DIR, 'vmp-coldplay-viva-la-vida.json'), 'utf8'),
  );
  const bpm = 138;
  const plans = planViolinPerformance(score.notes, {
    tempoBpm: bpm,
    category: 'pop',
    timeSignature: { numerator: 4, denominator: 4 },
    pickupBeats: score.pickupBeats,
    sourceRepo: score.sourceRepo,
    bowingSource: score.bowingSource,
  });

  // 1. Stroke intervals across the entire score must never overlap chronologically
  const strokesById = new Map();
  for (const p of plans) {
    if (!strokesById.has(p.bowStrokeId)) {
      strokesById.set(p.bowStrokeId, {
        id: p.bowStrokeId,
        start: p.bowStrokeStartBeat,
        end: p.bowStrokeEndBeat,
        dir: p.bowDirection,
      });
    }
  }
  const orderedStrokes = [...strokesById.values()].sort((a, b) => a.id - b.id);
  for (let i = 1; i < orderedStrokes.length; i++) {
    assert.ok(
      orderedStrokes[i - 1].end <= orderedStrokes[i].start + 1e-4,
      `Stroke ${orderedStrokes[i - 1].id} (${orderedStrokes[i - 1].start}..${orderedStrokes[i - 1].end}) overlapped next stroke ${orderedStrokes[i].id} starting at ${orderedStrokes[i].start}`,
    );
  }

  // 2. Full-song simulation (including Bar 18-26 ostinato+sustain & 28-beat pedal at Bar 97-103)
  const fullSim = simulateBowOverPlans(plans, bpm);
  assert.equal(fullSim.onStringBackwardJumps, 0);
  assert.equal(fullSim.onStringTeleports, 0);
  assert.ok(
    fullSim.maxStallSec < 0.15,
    `Viva La Vida full score stalled for ${fullSim.maxStallSec.toFixed(3)}s`,
  );

  // 3. Detailed Bar 18-26 (beats 68..104) verification: bow must switch direction cleanly
  //    on overlapping re-articulations and maintain continuous healthy velocity throughout.
  const sorted = [...plans].sort((a, b) => a.startBeat - b.startBeat || a.midi - b.midi);
  const state = createInitialBowKinematicState();
  const dt = 1 / 60;
  const beatStep = (bpm / 60) * dt;
  let prevU = state.currentU;
  let bar18to26ActiveFrames = 0;
  let bar18to26MovingFrames = 0;
  let bar18to26DirectionChanges = 0;
  let lastBarDir = null;

  for (let beat = 64; beat <= 104; beat += beatStep) {
    const activePlans = [];
    for (let i = 0; i < sorted.length; i++) {
      const p = sorted[i];
      if (p.startBeat > beat + 0.02) break;
      if (p.startBeat + p.durationBeats >= beat - 0.02) activePlans.push(p);
    }
    const primary = activePlans.length > 0 ? selectActiveBowStroke(beat, activePlans, sorted) : null;
    let nextStroke = null;
    if (primary) {
      for (let i = 0; i < sorted.length; i++) {
        const p = sorted[i];
        if (p.bowStrokeId > primary.bowStrokeId && p.bowStrokeStartBeat >= primary.bowStrokeEndBeat - 0.05) {
          nextStroke = p;
          break;
        }
      }
    }
    const out = stepBowKinematics(state, {
      dt,
      currentBeat: beat,
      effectiveBpm: bpm,
      isPlaying: true,
      primaryStroke: primary,
      nextStroke,
      prevStrokeEndBeat: null,
    });
    if (beat >= 68 && primary) {
      bar18to26ActiveFrames++;
      const speed = Math.abs(out.u - prevU) / dt;
      if (speed >= 0.05) bar18to26MovingFrames++;
      if (lastBarDir !== null && out.bowDirection !== lastBarDir) {
        bar18to26DirectionChanges++;
      }
      lastBarDir = out.bowDirection;
    }
    prevU = out.u;
  }

  assert.ok(bar18to26ActiveFrames > 400);
  assert.ok(
    bar18to26MovingFrames / bar18to26ActiveFrames >= 0.94,
    `Expected >=94% actively moving frames in Bars 18-26, got ${(
      (bar18to26MovingFrames / bar18to26ActiveFrames) *
      100
    ).toFixed(1)}%`,
  );
  assert.ok(
    bar18to26DirectionChanges >= 30,
    `Expected active alternating bow reversals across Bars 18-26, got ${bar18to26DirectionChanges}`,
  );
});

test('polyphonic fugues, fantasias, concertos, asymmetric rhythms, and pause damping have zero bow freezes or teleports', () => {
  const polyCases = [
    { file: 'vcl-bach-bwv1005-2-fuga.json', bpm: 136, cat: 'classical', ts: { numerator: 2, denominator: 2 }, maxBeats: 160 },
    { file: 'vcl-telemann-fantasia-3-presto.json', bpm: 132, cat: 'classical', ts: { numerator: 3, denominator: 8 }, maxBeats: 120 },
    { file: 'vcl-beethoven-concerto-op61-2.json', bpm: 48, cat: 'classical', ts: { numerator: 4, denominator: 4 }, maxBeats: 220 },
    { file: 'vmp-hes-a-pirate.json', bpm: 152, cat: 'ost', ts: { numerator: 6, denominator: 8 }, maxBeats: 120 },
    { file: 'vmp-one-summers-day.json', bpm: 84, cat: 'ost', ts: { numerator: 4, denominator: 4 }, maxBeats: 120 },
  ];

  for (const c of polyCases) {
    const score = JSON.parse(fs.readFileSync(path.join(SCORES_DIR, c.file), 'utf8'));
    const plans = planViolinPerformance(score.notes, {
      tempoBpm: c.bpm,
      category: c.cat,
      timeSignature: c.ts,
      pickupBeats: score.pickupBeats,
      sourceRepo: score.sourceRepo,
      bowingSource: score.bowingSource,
    });
    const sim = simulateBowOverPlans(plans, c.bpm, c.maxBeats);
    assert.equal(
      sim.onStringBackwardJumps,
      0,
      `${c.file}: unexpected on-string backward jumps: ${JSON.stringify(sim.firstViolationSamples)}`,
    );
    assert.equal(
      sim.onStringTeleports,
      0,
      `${c.file}: unexpected on-string teleports: ${JSON.stringify(sim.firstViolationSamples)}`,
    );
    assert.ok(
      sim.maxStallSec < 0.15,
      `${c.file}: unexpected bow freeze of ${sim.maxStallSec.toFixed(3)}s`,
    );
  }

  // Pause stillness invariant: once paused at a fixed beat, bow position u freezes immediately
  const simplePlans = planViolinPerformance(
    [makeNote('p0', 69, 0, 2.0, 0.8), makeNote('p1', 71, 2.0, 2.0, 0.8)],
    { tempoBpm: 96, category: 'classical' },
  );
  const pauseState = createInitialBowKinematicState();
  const playingStep = stepBowKinematics(pauseState, {
    dt: 1 / 60,
    currentBeat: 0.5,
    effectiveBpm: 96,
    isPlaying: true,
    primaryStroke: simplePlans[0],
    nextStroke: simplePlans[1],
    prevStrokeEndBeat: null,
  });
  const paused1 = stepBowKinematics(pauseState, {
    dt: 1 / 60,
    currentBeat: 0.5,
    effectiveBpm: 96,
    isPlaying: false,
    primaryStroke: simplePlans[0],
    nextStroke: simplePlans[1],
    prevStrokeEndBeat: null,
  });
  const paused2 = stepBowKinematics(pauseState, {
    dt: 1 / 60,
    currentBeat: 0.5,
    effectiveBpm: 96,
    isPlaying: false,
    primaryStroke: simplePlans[0],
    nextStroke: simplePlans[1],
    prevStrokeEndBeat: null,
  });
  assert.equal(paused1.suppressFriction, true);
  assert.equal(paused1.u, playingStep.u);
  assert.equal(paused2.u, playingStep.u);
});

test('simultaneous chords assign strictly monotonic ergonomic fingers without wasted-finger wide stretches', () => {
  const chordCases = [
    { label: 'G major 4-note chord', midis: [67, 71, 74, 79], bpm: 92 },
    { label: 'Bach Fuga 3-note chord', midis: [62, 64, 79], bpm: 76 },
    { label: 'D3+E8 double-stop', midis: [65, 84], bpm: 112 },
  ];

  for (const tc of chordCases) {
    const notes = tc.midis.map((midi, idx) => makeNote(`c-${idx}`, midi, 0, 1.0, 0.85));
    const plans = planViolinPerformance(notes, { tempoBpm: tc.bpm, category: 'classical' });
    const stopped = plans
      .filter((p) => p.finger > 0 && p.semitoneOffset > 0)
      .sort((a, b) => a.semitoneOffset - b.semitoneOffset || a.stringIndex - b.stringIndex);

    for (let i = 1; i < stopped.length; i++) {
      const prev = stopped[i - 1];
      const curr = stopped[i];
      if (curr.semitoneOffset > prev.semitoneOffset) {
        assert.ok(
          curr.finger > prev.finger,
          `${tc.label}: inverted/duplicate fingers prev(s${prev.stringIndex}:${prev.semitoneOffset}=f${prev.finger}) curr(s${curr.stringIndex}:${curr.semitoneOffset}=f${curr.finger})`,
        );
      } else {
        assert.ok(
          curr.finger >= prev.finger,
          `${tc.label}: decreasing finger on equal semitone`,
        );
      }
      const df = curr.finger - prev.finger;
      const ds = curr.semitoneOffset - prev.semitoneOffset;
      const span = stopped[stopped.length - 1].semitoneOffset - stopped[0].semitoneOffset;
      if (df > 0 && span <= 7) {
        assert.ok(ds / df <= 2.5, `${tc.label}: excessive stretch ds=${ds}, df=${df}`);
      }
    }

    if (stopped.length >= 2) {
      const span = stopped[stopped.length - 1].semitoneOffset - stopped[0].semitoneOffset;
      const minF = Math.min(...stopped.map((p) => p.finger));
      const maxF = Math.max(...stopped.map((p) => p.finger));
      if (span >= 4) assert.equal(minF, 1, `${tc.label}: wide span ${span} must anchor finger 1`);
      if (span >= 5) assert.equal(maxF, 4, `${tc.label}: wide span ${span} must use finger 4`);
    }
  }
});
