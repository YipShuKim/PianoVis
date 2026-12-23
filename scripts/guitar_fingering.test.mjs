import { test } from 'node:test';
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';
import { buildSync } from 'esbuild';

function loadTsModule(relPath) {
  const { outputFiles } = buildSync({
    entryPoints: [fileURLToPath(new URL(relPath, import.meta.url))],
    bundle: true,
    write: false,
    platform: 'node',
    format: 'esm',
  });
  return import(
    `data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString('base64')}`
  );
}

const [fingeringMod, physicsMod, settingsMod, typesMod] = await Promise.all([
  loadTsModule('../src/utils/guitarFingering.ts'),
  loadTsModule('../src/utils/guitarPluckPhysics.ts'),
  loadTsModule('../src/utils/guitarSettings.ts'),
  loadTsModule('../src/types/guitar.ts'),
]);

const {
  GUITAR_OPEN_STRINGS,
  GUITAR_STRING_NAMES,
  GUITAR_STRING_NUMBERS,
  GUITAR_MAX_FRET,
  GUITAR_EXTENDED_MAX_FRET,
  getGuitarStringName,
  getGuitarStringNumber,
  midiToGuitarCandidates,
  planGuitarPerformance,
} = fingeringMod;

const { computeGuitarPluckPhysics, samplePluckEnvelope } = physicsMod;

const {
  GUITAR_SETTINGS_STORAGE_KEY,
  applyGuitarSettingsPatch,
  loadGuitarSettings,
  saveGuitarSettings,
  getGuitarResetPatch,
  isGuitarSettingsModified,
} = settingsMod;

const { DEFAULT_GUITAR_SETTINGS } = typesMod;

function makeNote(id, midi, startBeat, durationBeats = 0.5, velocity = 0.78) {
  return {
    id,
    midi,
    startBeat,
    durationBeats,
    velocity,
    hand: midi < 55 ? 'left' : 'right',
    finger: 1,
  };
}

function assertNoSameStringCollision(plans, label) {
  const byOnset = new Map();
  for (const p of plans) {
    const key = Math.round(p.startBeat * 1000);
    if (!byOnset.has(key)) byOnset.set(key, new Set());
    const used = byOnset.get(key);
    assert.ok(
      !used.has(p.stringIndex),
      `${label}: duplicate string ${p.stringName} (${p.stringIndex}) at beat ${p.startBeat}`,
    );
    used.add(p.stringIndex);
  }
}

test('guitar open string constants and helpers match standard tuning E2-A2-D3-G3-B3-E4', () => {
  assert.deepEqual([...GUITAR_OPEN_STRINGS], [40, 45, 50, 55, 59, 64]);
  assert.deepEqual([...GUITAR_STRING_NAMES], ['E6', 'A5', 'D4', 'G3', 'B2', 'e1']);
  assert.deepEqual([...GUITAR_STRING_NUMBERS], [6, 5, 4, 3, 2, 1]);
  assert.equal(GUITAR_MAX_FRET, 19);
  assert.equal(GUITAR_EXTENDED_MAX_FRET, 24);
  for (let i = 0; i < 6; i++) {
    assert.equal(getGuitarStringName(i), GUITAR_STRING_NAMES[i]);
    assert.equal(getGuitarStringNumber(i), 6 - i);
  }
});

test('midiToGuitarCandidates covers 40..83 standard frets, 84..88 extended e1, and clamps bounds', () => {
  for (let midi = 40; midi <= 83; midi++) {
    const cands = midiToGuitarCandidates(midi);
    assert.ok(cands.length >= 1, `Expected candidates for MIDI ${midi}`);
    for (const c of cands) {
      assert.equal(GUITAR_OPEN_STRINGS[c.stringIndex] + c.fret, midi);
      assert.ok(c.fret >= 0 && c.fret <= 19, `Fret ${c.fret} out of standard range for MIDI ${midi}`);
      assert.equal(c.stringName, GUITAR_STRING_NAMES[c.stringIndex]);
      assert.equal(c.stringNumber, 6 - c.stringIndex);
    }
  }

  for (let midi = 84; midi <= 88; midi++) {
    const cands = midiToGuitarCandidates(midi);
    assert.equal(cands.length, 1);
    assert.equal(cands[0].stringIndex, 5);
    assert.equal(cands[0].stringName, 'e1');
    assert.equal(cands[0].fret, midi - 64);
  }

  const low = midiToGuitarCandidates(28);
  assert.equal(low[0].stringIndex, 0);
  assert.equal(low[0].fret, 0);

  const high = midiToGuitarCandidates(105);
  assert.equal(high[0].stringIndex, 5);
  assert.equal(high[0].fret, 24);
});

test('open strings plan cleanly at fret 0 with finger 0', () => {
  const notes = GUITAR_OPEN_STRINGS.map((m, i) => makeNote(`o-${i}`, m, i * 0.5, 0.5));
  const plans = planGuitarPerformance(notes, { tempoBpm: 96, category: 'beginner' });
  assert.equal(plans.length, 6);
  for (let i = 0; i < 6; i++) {
    assert.equal(plans[i].stringIndex, i);
    assert.equal(plans[i].fret, 0);
    assert.equal(plans[i].finger, 0);
    assert.equal(plans[i].stringNumber, 6 - i);
    assert.equal(plans[i].chordRollOffsetMs, 0);
  }
});

test('6-string barre chords (F major, B minor) and open chords (E, C, Am, D, G) shape authentically', () => {
  // F major barre: F2(41) C3(48) F3(53) A3(57) C4(60) F4(65)
  const fMajor = [41, 48, 53, 57, 60, 65].map((m, i) => makeNote(`f-${i}`, m, 0, 2, 0.8));
  const fPlans = planGuitarPerformance(fMajor, { tempoBpm: 100 });
  assertNoSameStringCollision(fPlans, 'F major');
  const fSorted = [...fPlans].sort((a, b) => a.stringIndex - b.stringIndex);
  assert.deepEqual(fSorted.map((p) => p.fret), [1, 3, 3, 2, 1, 1]);
  for (const p of fSorted) {
    assert.equal(p.barreFret, 1);
    assert.equal(p.technique, 'barre');
    if (p.fret === 1) assert.equal(p.finger, 1);
  }
  const fMaxRoll = Math.max(...fPlans.map((p) => p.chordRollOffsetMs ?? 0));
  assert.ok(fMaxRoll >= 12 && fMaxRoll <= 30, `Expected F major strum roll in 12..30 ms, got ${fMaxRoll}`);

  // B minor 6-string (F#2 bass): F#2(42) B2(47) F#3(54) B3(59) D4(62) F#4(66)
  const bm6 = [42, 47, 54, 59, 62, 66].map((m, i) => makeNote(`bm6-${i}`, m, 2, 2, 0.78));
  const bm6Plans = planGuitarPerformance(bm6, { tempoBpm: 100 });
  assertNoSameStringCollision(bm6Plans, 'Bm6');
  const bm6Sorted = [...bm6Plans].sort((a, b) => a.stringIndex - b.stringIndex);
  assert.deepEqual(bm6Sorted.map((p) => p.fret), [2, 2, 4, 4, 3, 2]);
  for (const p of bm6Sorted) {
    assert.equal(p.barreFret, 2);
    if (p.fret === 2) assert.equal(p.finger, 1);
  }

  // B minor 5-string: B2(47) F#3(54) B3(59) D4(62) F#4(66)
  const bm5 = [47, 54, 59, 62, 66].map((m, i) => makeNote(`bm5-${i}`, m, 4, 2, 0.76));
  const bm5Plans = planGuitarPerformance(bm5, { tempoBpm: 100 });
  assertNoSameStringCollision(bm5Plans, 'Bm5');
  const bm5Sorted = [...bm5Plans].sort((a, b) => a.stringIndex - b.stringIndex);
  assert.deepEqual(bm5Sorted.map((p) => p.fret), [2, 4, 4, 3, 2]);
  assert.equal(bm5Sorted[0].barreFret, 2);
  assert.equal(bm5Sorted[0].finger, 1);
  assert.equal(bm5Sorted[4].finger, 1);

  // Open E major: E2(40) B2(47) E3(52) G#3(56) B3(59) E4(64)
  const eMajor = [40, 47, 52, 56, 59, 64].map((m, i) => makeNote(`e-${i}`, m, 6, 2, 0.82));
  const ePlans = planGuitarPerformance(eMajor, { tempoBpm: 100 });
  assertNoSameStringCollision(ePlans, 'E major');
  const eSorted = [...ePlans].sort((a, b) => a.stringIndex - b.stringIndex);
  assert.deepEqual(eSorted.map((p) => p.fret), [0, 2, 2, 1, 0, 0]);
  for (const p of eSorted) {
    assert.equal(p.barreFret, undefined, 'Open E major must not be flagged as barre');
  }
  const eMaxRoll = Math.max(...ePlans.map((p) => p.chordRollOffsetMs ?? 0));
  assert.ok(eMaxRoll >= 12 && eMaxRoll <= 30, `Expected E major strum roll in 12..30 ms, got ${eMaxRoll}`);

  // Common open chords must not trigger false barre flags
  const openChords = [
    { name: 'C major', midis: [48, 52, 55, 60, 64] },
    { name: 'A minor', midis: [45, 52, 57, 60, 64] },
    { name: 'D major', midis: [50, 57, 62, 66] },
    { name: 'G major', midis: [43, 47, 50, 55, 59, 67] },
  ];
  for (const chord of openChords) {
    const notes = chord.midis.map((m, i) => makeNote(`${chord.name}-${i}`, m, 0, 2, 0.78));
    const plans = planGuitarPerformance(notes, { tempoBpm: 96, category: 'pop' });
    assertNoSameStringCollision(plans, chord.name);
    for (const p of plans) {
      assert.equal(p.barreFret, undefined, `${chord.name} should remain open without barre`);
    }
    const fretted = plans.filter((p) => p.fret > 0).map((p) => p.fret);
    const span = Math.max(...fretted) - Math.min(...fretted);
    assert.ok(span <= 4, `${chord.name} fret span ${span} exceeds ergonomic 4 frets`);
  }
});

test('classical bass+treble polyphony assigns p/i/m/a and tight 0..6 ms roll offset', () => {
  const notes = [
    // 2-note classical dyad: A2 + C4
    makeNote('d1-b', 45, 0, 1, 0.7),
    makeNote('d1-t', 60, 0, 1, 0.72),
    // 3-note classical chord: E2 + G#3 + E4
    makeNote('t1-b', 40, 1, 1, 0.72),
    makeNote('t1-m', 56, 1, 1, 0.68),
    makeNote('t1-t', 64, 1, 1, 0.74),
    // 4-note classical soft block chord (p-i-m-a)
    makeNote('q1-1', 45, 2, 1, 0.58),
    makeNote('q1-2', 52, 2, 1, 0.55),
    makeNote('q1-3', 57, 2, 1, 0.56),
    makeNote('q1-4', 64, 2, 1, 0.6),
  ];
  const plans = planGuitarPerformance(notes, { tempoBpm: 92, category: 'classical' });
  assertNoSameStringCollision(plans, 'classical polyphony');

  const triad = plans.slice(2, 5).sort((a, b) => a.stringIndex - b.stringIndex);
  assert.equal(triad[0].rightHandFinger, 'p');
  assert.equal(triad[1].rightHandFinger, 'i');
  assert.equal(triad[2].rightHandFinger, 'm');
  assert.ok(Math.max(...triad.map((p) => p.chordRollOffsetMs ?? 0)) <= 6);

  const block4 = plans.slice(5, 9).sort((a, b) => a.stringIndex - b.stringIndex);
  assert.deepEqual(block4.map((p) => p.rightHandFinger), ['p', 'i', 'm', 'a']);
  assert.ok(Math.max(...block4.map((p) => p.chordRollOffsetMs ?? 0)) <= 6);
});

test('tremolo detector recognizes Recuerdos-style p-a-m-i cells', () => {
  const notes = [];
  for (let bar = 0; bar < 4; bar++) {
    const base = bar * 1.0;
    notes.push(makeNote(`tr-${bar}-p`, 45, base, 0.25, 0.76));
    notes.push(makeNote(`tr-${bar}-a`, 69, base + 0.25, 0.25, 0.68));
    notes.push(makeNote(`tr-${bar}-m`, 69, base + 0.5, 0.25, 0.66));
    notes.push(makeNote(`tr-${bar}-i`, 69, base + 0.75, 0.25, 0.64));
  }
  const plans = planGuitarPerformance(notes, { tempoBpm: 112, category: 'classical' });
  assert.equal(plans[0].technique, 'tremolo');
  assert.deepEqual(
    plans.slice(0, 4).map((p) => p.rightHandFinger),
    ['p', 'a', 'm', 'i'],
  );
  assert.deepEqual(
    plans.slice(4, 8).map((p) => p.rightHandFinger),
    ['p', 'a', 'm', 'i'],
  );
});

test('handles extreme high notes (MIDI 84..88) without crashing and stays smooth across positions', () => {
  const notes = [
    makeNote('hi-0', 81, 0, 0.5, 0.7),
    makeNote('hi-1', 83, 0.5, 0.5, 0.72),
    makeNote('hi-2', 84, 1.0, 0.5, 0.75),
    makeNote('hi-3', 86, 1.5, 0.5, 0.75),
    makeNote('hi-4', 88, 2.0, 1.0, 0.8),
  ];
  const plans = planGuitarPerformance(notes, { tempoBpm: 108, category: 'classical' });
  assert.equal(plans.length, 5);
  assert.equal(plans[2].stringName, 'e1');
  assert.equal(plans[2].fret, 20);
  assert.equal(plans[4].fret, 24);
  assert.ok(plans[4].position >= 1 && plans[4].position <= 15);
});

test('guitarPluckPhysics computes realistic pluck point, wound-bass decay, brightness, and envelope', () => {
  const softBass = computeGuitarPluckPhysics(
    {
      noteId: 'b-soft',
      midi: 40,
      startBeat: 0,
      durationBeats: 2,
      velocity: 0.25,
      stringIndex: 0,
      stringName: 'E6',
      stringNumber: 6,
      fret: 0,
      finger: 0,
      rightHandFinger: 'p',
      position: 1,
      technique: 'free-stroke',
    },
    100,
    1,
  );
  const loudBass = computeGuitarPluckPhysics(
    {
      noteId: 'b-loud',
      midi: 40,
      startBeat: 0,
      durationBeats: 2,
      velocity: 0.95,
      stringIndex: 0,
      stringName: 'E6',
      stringNumber: 6,
      fret: 0,
      finger: 0,
      rightHandFinger: 'p',
      position: 1,
      technique: 'rest-stroke',
    },
    100,
    1,
  );
  const highFretTreble = computeGuitarPluckPhysics(
    {
      noteId: 't-high',
      midi: 76,
      startBeat: 0,
      durationBeats: 0.5,
      velocity: 0.75,
      stringIndex: 5,
      stringName: 'e1',
      stringNumber: 1,
      fret: 12,
      finger: 1,
      rightHandFinger: 'i',
      position: 12,
      technique: 'free-stroke',
    },
    100,
    1,
  );

  // Stronger pluck shifts toward bridge (sul ponticello) and raises brightness cutoff.
  assert.ok(loudBass.pluckPositionNorm > softBass.pluckPositionNorm);
  assert.ok(loudBass.brightnessHz > softBass.brightnessHz);
  assert.ok(loudBass.initialAmplitude > softBass.initialAmplitude);
  // Open wound bass decays significantly longer than fretted high treble.
  assert.ok(softBass.decayTimeSec > highFretTreble.decayTimeSec * 2.5);

  // Envelope bounds, attack, monotonic decay, and smooth release damping.
  assert.equal(samplePluckEnvelope(-0.01, 1.0, loudBass, false, 0), 0);
  const envStart = samplePluckEnvelope(0.0005, 1.0, loudBass, false, 0);
  const envPeak = samplePluckEnvelope(loudBass.attackSec, 1.0, loudBass, false, 0);
  const envMid = samplePluckEnvelope(0.4, 1.0, loudBass, false, 0);
  const envLate = samplePluckEnvelope(1.8, 2.0, loudBass, false, 0);
  const envRel = samplePluckEnvelope(0.6, 0.4, highFretTreble, true, 0.25);

  assert.ok(envStart > 0 && envStart < envPeak);
  assert.ok(envPeak >= 0.99 && envPeak <= 1.0);
  assert.ok(envMid < envPeak && envLate < envMid);
  assert.ok(envRel < samplePluckEnvelope(0.35, 0.4, highFretTreble, false, 0));
  assert.ok(envRel >= 0 && envRel <= 1);
  assert.equal(samplePluckEnvelope(15, 0.4, highFretTreble, true, 14.6), 0);
});

test('guitarSettings validates, clamps, migrates aliases, persists, and detects modification', () => {
  assert.equal(DEFAULT_GUITAR_SETTINGS.showHands, true);
  const patched = applyGuitarSettingsPatch(DEFAULT_GUITAR_SETTINGS, {
    mode: 'invalid-mode',
    sheetMode: 'tab',
    cameraPreset: 'overhead',
    tempoScale: 5.0,
    highwaySpeed: 0.1,
    volume: -2,
    reverbMix: 1.5,
    showHands: false,
    showFretGuide: 'yes',
    solfegeSystem: 'movable',
  });
  assert.equal(patched.mode, 'stage');
  assert.equal(patched.sheetMode, 'tab');
  assert.equal(patched.cameraPreset, 'fretboard');
  assert.equal(patched.tempoScale, 1.5);
  assert.equal(patched.highwaySpeed, 0.5);
  assert.equal(patched.volume, 0);
  assert.equal(patched.reverbMix, 1);
  assert.equal(patched.showHands, false);
  assert.equal(patched.showFretGuide, DEFAULT_GUITAR_SETTINGS.showFretGuide);
  assert.equal(patched.solfegeSystem, 'movable');
  assert.equal(isGuitarSettingsModified(DEFAULT_GUITAR_SETTINGS), false);
  assert.equal(isGuitarSettingsModified(patched), true);

  const handsOnly = applyGuitarSettingsPatch(DEFAULT_GUITAR_SETTINGS, { showHands: false });
  assert.equal(handsOnly.showHands, false);
  assert.equal(isGuitarSettingsModified(handsOnly), true);
  assert.equal(
    applyGuitarSettingsPatch(handsOnly, { showHands: 'invalid' }).showHands,
    false,
  );

  const reset = applyGuitarSettingsPatch(patched, getGuitarResetPatch());
  assert.equal(reset.showHands, true);
  assert.equal(isGuitarSettingsModified(reset), false);

  const store = new Map();
  const prevWindow = globalThis.window;
  globalThis.window = {
    localStorage: {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
    },
  };
  try {
    saveGuitarSettings(patched);
    assert.ok(store.has(GUITAR_SETTINGS_STORAGE_KEY));
    const loaded = loadGuitarSettings();
    assert.equal(loaded.sheetMode, 'tab');
    assert.equal(loaded.cameraPreset, 'fretboard');
    assert.equal(loaded.volume, 0);

    store.set(GUITAR_SETTINGS_STORAGE_KEY, '{corrupt json');
    assert.deepEqual(loadGuitarSettings(), DEFAULT_GUITAR_SETTINGS);
  } finally {
    globalThis.window = prevWindow;
  }
});

test('benchmark: plans 3,200 mixed guitar notes (chords, barres, tremolo, runs) within performance budget', () => {
  const notes = [];
  let beat = 0;
  let id = 0;
  const chords = [
    [40, 47, 52, 56, 59, 64], // E major
    [41, 48, 53, 57, 60, 65], // F major barre
    [45, 52, 57, 60, 64], // A minor
    [47, 54, 59, 62, 66], // B minor barre
    [43, 47, 50, 55, 59, 67], // G major
  ];

  while (notes.length < 3200) {
    const chord = chords[Math.floor(beat) % chords.length];
    for (let k = 0; k < chord.length; k++) {
      notes.push(makeNote(`bm-${id++}`, chord[k], beat, 0.75, 0.78));
    }
    beat += 1.0;

    // 4-note tremolo cell
    notes.push(makeNote(`bm-${id++}`, 45, beat, 0.25, 0.72));
    notes.push(makeNote(`bm-${id++}`, 69, beat + 0.25, 0.25, 0.65));
    notes.push(makeNote(`bm-${id++}`, 69, beat + 0.5, 0.25, 0.65));
    notes.push(makeNote(`bm-${id++}`, 69, beat + 0.75, 0.25, 0.65));
    beat += 1.0;

    // Ascending melody run
    for (let step = 0; step < 6; step++) {
      notes.push(makeNote(`bm-${id++}`, 52 + step * 2, beat + step * 0.25, 0.25, 0.74));
    }
    beat += 1.5;
  }

  // Warm up JIT twice before collecting median of 5 timed runs
  for (let w = 0; w < 2; w++) {
    planGuitarPerformance(notes, { tempoBpm: 112, category: 'classical' });
  }

  let plans = [];
  const samples = [];
  for (let r = 0; r < 5; r++) {
    const t0 = performance.now();
    plans = planGuitarPerformance(notes, { tempoBpm: 112, category: 'classical' });
    samples.push(performance.now() - t0);
  }
  samples.sort((a, b) => a - b);
  const medianMs = samples[2];
  const budgetMs = process.env.CI ? 150 : 60;

  assert.equal(plans.length, notes.length);
  assertNoSameStringCollision(plans, '3200-note benchmark');
  assert.ok(
    medianMs < budgetMs,
    `Expected 3,200-note guitar planning median under ${budgetMs} ms, got ${medianMs.toFixed(2)} ms`,
  );
  console.log(
    `[guitar benchmark] planned ${notes.length} notes in median ${medianMs.toFixed(2)} ms (<${budgetMs} ms)`,
  );
});

test('guitarHandSolver: zero clipping on Pos II narrow chord, Pos VII barre, Pos XVI upper bout, and RH pluck/strum', async () => {
  const { buildSync } = await import('esbuild');
  const os = await import('node:os');
  const path = await import('node:path');
  const fs = await import('node:fs');
  const { pathToFileURL } = await import('node:url');
  const THREE = await import('three');

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pv-gh-unit-'));
  try {
    const out = path.join(tmpDir, 'solver.mjs');
    buildSync({
      entryPoints: [path.resolve('src/scene/guitar/guitarHandSolver.ts')],
      bundle: true,
      format: 'esm',
      platform: 'node',
      outfile: out,
    });
    const solver = await import(pathToFileURL(out).href);

    const loadSpecs = (glbPath, side) => {
      const buf = fs.readFileSync(glbPath);
      const gltf = JSON.parse(buf.subarray(20, 20 + buf.readUInt32LE(12)).toString('utf8'));
      const nodes = gltf.nodes;
      const byName = new Map(nodes.map((n, i) => [n.name, i]));
      const getT = (nm) => {
        const n = nodes[byName.get(nm)];
        return {
          pos: new THREE.Vector3(...(n.translation || [0, 0, 0])),
          quat: new THREE.Quaternion(...(n.rotation || [0, 0, 0, 1])),
        };
      };
      const w = getT('wrist');
      const aq = w.quat.clone().invert();
      const toA = (v) => v.clone().sub(w.pos).applyQuaternion(aq);
      return [1, 2, 3, 4, 5].map((f) => {
        const pts = solver.GUITAR_FINGER_BONE_NAMES[f].map((nm) => toA(getT(nm).pos));
        const lengths = [pts[0].distanceTo(pts[1]), pts[1].distanceTo(pts[2]), pts[2].distanceTo(pts[3])];
        const gamma = solver.getGuitarFingerGamma(f, side);
        const uMax = solver.getGuitarFingerUMax(f, side);
        const reachLut = solver.buildGuitarReachLut(lengths, gamma, uMax);
        const tipSpan = pts[3].clone().sub(pts[0]);
        return {
          finger: f,
          isThumb: f === 1,
          j0Aligned: { x: pts[0].x, y: pts[0].y, z: pts[0].z },
          lengths,
          gamma,
          uMax,
          minReachable: reachLut[64],
          reachLut,
          restYaw: Math.atan2(tipSpan.x, -tipSpan.z),
        };
      });
    };

    const leftSpecs = loadSpecs(path.resolve('public/models/hands/left.glb'), 'left');
    const rightSpecs = loadSpecs(path.resolve('public/models/hands/right.glb'), 'right');
    const lhPose = solver.createEmptyPoseTarget();
    const rhPose = solver.createEmptyPoseTarget();
    const lhStates = solver.createSolvedFingerStates();
    const rhStates = solver.createSolvedFingerStates();

    const makePlan = (s, f, fg, barre = 0, rh = 'i', strum = undefined) => ({
      noteId: `t-${s}-${f}`, startBeat: 0, durationBeats: 1, midi: 40 + s * 5 + f,
      stringIndex: s, fret: f, finger: fg, position: Math.max(1, f),
      barreFret: barre, rightHandFinger: rh, strumDirection: strum, chordSize: 2, velocity: 0.85,
    });

    const cases = [
      { name: 'Pos II narrow chord (f1+f2)', plans: [makePlan(1, 2, 2, 0, 'p'), makePlan(2, 2, 1, 0, 'i')] },
      {
        name: 'Pos VII 6-string barre',
        plans: [
          makePlan(0, 7, 1, 7, 'strum-down', 'down'), makePlan(1, 9, 3, 7),
          makePlan(2, 9, 4, 7), makePlan(3, 8, 2, 7),
          makePlan(4, 7, 1, 7), makePlan(5, 7, 1, 7),
        ],
      },
      { name: 'Pos XVI high fret over upper bout', plans: [makePlan(4, 16, 2, 0, 'm'), makePlan(5, 17, 3, 0, 'a')] },
      { name: 'Idle rest pose', plans: [] },
    ];

    for (const tc of cases) {
      solver.computeLeftHandPose(leftSpecs, tc.plans, [], lhPose);
      solver.solveGuitarHandFull('left', leftSpecs, lhPose.palmPos, lhPose.palmQuat, lhPose.tipAligned, lhPose.isActive, lhPose.barreBlend, lhStates);
      const lhAudit = solver.auditGuitarHandPose(leftSpecs, lhPose.palmPos, lhPose.palmQuat, lhStates, lhPose.targetWorld);
      assert.ok(lhAudit.maxGuitarPen <= 0.002, `${tc.name} LH pen=${lhAudit.maxGuitarPen}`);
      assert.ok(lhAudit.maxPalmPen <= 0.002, `${tc.name} LH palmPen=${lhAudit.maxPalmPen}`);
      assert.ok(lhAudit.maxInterFingerPen <= 0.015, `${tc.name} LH interPen=${lhAudit.maxInterFingerPen}`);

      solver.computeRightHandPose(rightSpecs, 0.03, 112, true, tc.plans, [], rhPose);
      solver.solveGuitarHandFull('right', rightSpecs, rhPose.palmPos, rhPose.palmQuat, rhPose.tipAligned, rhPose.isActive, rhPose.barreBlend, rhStates);
      const rhAudit = solver.auditGuitarHandPose(rightSpecs, rhPose.palmPos, rhPose.palmQuat, rhStates, rhPose.targetWorld);
      assert.ok(rhAudit.maxGuitarPen <= 0.002, `${tc.name} RH pen=${rhAudit.maxGuitarPen}`);
      assert.ok(rhAudit.maxPalmPen <= 0.002, `${tc.name} RH palmPen=${rhAudit.maxPalmPen}`);
      assert.ok(rhAudit.maxInterFingerPen <= 0.015, `${tc.name} RH interPen=${rhAudit.maxInterFingerPen}`);
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
