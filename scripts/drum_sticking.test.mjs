import { test } from 'node:test';
import assert from 'node:assert/strict';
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

const [stickingMod, physicsMod, settingsMod, typesMod] = await Promise.all([
  loadTsModule('../src/utils/drumSticking.ts'),
  loadTsModule('../src/utils/drumPhysics.ts'),
  loadTsModule('../src/utils/drumSettings.ts'),
  loadTsModule('../src/types/drums.ts'),
]);

const { midiToDrumPiece, DRUM_PIECE_META, planDrumPerformance } = stickingMod;
const {
  computeDrumStrikeDynamics,
  sampleStickStroke,
  sampleCymbalWobble,
  sampleHeadRipple,
  sampleKickPedalMotion,
  sampleHiHatPedalState,
  computeHiHatOpennessTransition,
} = physicsMod;
const {
  DRUM_SETTINGS_STORAGE_KEY,
  applyDrumSettingsPatch,
  loadDrumSettings,
  saveDrumSettings,
} = settingsMod;
const { DEFAULT_DRUM_SETTINGS } = typesMod;

const ALL_PIECES = [
  'kick',
  'snare',
  'rimshot',
  'hihat-closed',
  'hihat-open',
  'hihat-pedal',
  'tom-high',
  'tom-mid',
  'tom-floor',
  'crash-left',
  'crash-right',
  'ride',
  'ride-bell',
];

function makeSong(notes) {
  return {
    id: 'test-drum-song',
    instrument: 'drums',
    drumCategory: 'modern',
    titleZh: '测试鼓谱',
    titleEn: 'Test Drum Song',
    composer: 'Test',
    difficulty: 3,
    difficultyLabel: 'Intermediate',
    bpm: 120,
    tempoMarking: 'Moderato',
    timeSignature: { numerator: 4, denominator: 4 },
    keySignature: { tonic: 'C', mode: 'major', sharps: 0, labelZh: '无调号', labelEn: 'None' },
    totalBeats: 8,
    description: 'Test fixture',
    techniqueFocus: [],
    accentColor: '#f59e0b',
    notes,
    pedalEvents: [],
    dynamicEvents: [],
    measures: [],
  };
}

test('GM MIDI percussion mapping covers all 13 canonical pieces and aliases', () => {
  assert.equal(midiToDrumPiece(36), 'kick');
  assert.equal(midiToDrumPiece(35), 'kick');
  assert.equal(midiToDrumPiece(38), 'snare');
  assert.equal(midiToDrumPiece(40), 'snare');
  assert.equal(midiToDrumPiece(37), 'rimshot');
  assert.equal(midiToDrumPiece(42), 'hihat-closed');
  assert.equal(midiToDrumPiece(44), 'hihat-pedal');
  assert.equal(midiToDrumPiece(46), 'hihat-open');
  assert.equal(midiToDrumPiece(48), 'tom-high');
  assert.equal(midiToDrumPiece(50), 'tom-high');
  assert.equal(midiToDrumPiece(45), 'tom-mid');
  assert.equal(midiToDrumPiece(47), 'tom-mid');
  assert.equal(midiToDrumPiece(43), 'tom-floor');
  assert.equal(midiToDrumPiece(41), 'tom-floor');
  assert.equal(midiToDrumPiece(49), 'crash-left');
  assert.equal(midiToDrumPiece(52), 'crash-left');
  assert.equal(midiToDrumPiece(55), 'crash-left');
  assert.equal(midiToDrumPiece(57), 'crash-right');
  assert.equal(midiToDrumPiece(51), 'ride');
  assert.equal(midiToDrumPiece(53), 'ride-bell');

  for (const piece of ALL_PIECES) {
    const meta = DRUM_PIECE_META[piece];
    assert.ok(meta, `Missing DRUM_PIECE_META for ${piece}`);
    assert.equal(typeof meta.midi, 'number');
    assert.ok(meta.labelZh.length > 0);
    assert.ok(meta.labelEn.length > 0);
    assert.ok(meta.shortLabel.length > 0);
    assert.ok(meta.color.startsWith('#'));
  }
});

test('simultaneous hand strikes never collide on the same hand', () => {
  const song = makeSong([
    // Hi-hat + snare backbeat
    { id: 'n1', midi: 42, startBeat: 1, durationBeats: 0.5, velocity: 85, hand: 'right', finger: 1 },
    { id: 'n2', midi: 38, startBeat: 1, durationBeats: 0.5, velocity: 108, hand: 'right', finger: 1 },
    // Kick + hi-hat + snare
    { id: 'n3', midi: 36, startBeat: 2, durationBeats: 0.5, velocity: 112, hand: 'left', finger: 1 },
    { id: 'n4', midi: 42, startBeat: 2, durationBeats: 0.5, velocity: 85, hand: 'right', finger: 1 },
    { id: 'n5', midi: 38, startBeat: 2, durationBeats: 0.5, velocity: 110, hand: 'right', finger: 1 },
    // Left crash + snare
    { id: 'n6', midi: 49, startBeat: 3, durationBeats: 1, velocity: 118, hand: 'right', finger: 1 },
    { id: 'n7', midi: 38, startBeat: 3, durationBeats: 0.5, velocity: 108, hand: 'right', finger: 1 },
    // Double stop / flam on snare
    { id: 'n8', midi: 38, startBeat: 4, durationBeats: 0.5, velocity: 72, hand: 'right', finger: 1 },
    { id: 'n9', midi: 38, startBeat: 4, durationBeats: 0.5, velocity: 116, hand: 'right', finger: 1 },
  ]);

  const plans = planDrumPerformance(song);
  assert.equal(plans.length, song.notes.length);

  for (const beat of [1, 2, 3, 4]) {
    const handPlans = plans.filter(
      (p) => Math.abs(p.startBeat - beat) < 1e-4 && (p.limb === 'RH' || p.limb === 'LH'),
    );
    assert.equal(handPlans.length, 2, `Expected 2 hand notes at beat ${beat}`);
    assert.notEqual(
      handPlans[0].limb,
      handPlans[1].limb,
      `Hand conflict at beat ${beat}: both assigned ${handPlans[0].limb}`,
    );
  }

  const kickPlan = plans.find((p) => p.piece === 'kick');
  assert.equal(kickPlan.limb, 'RF');
});

test('fast 16th-note snare runs alternate strictly between R and L', () => {
  const notes = [];
  for (let i = 0; i < 8; i++) {
    notes.push({
      id: `s-${i}`,
      midi: 38,
      startBeat: i * 0.25,
      durationBeats: 0.25,
      velocity: i % 4 === 0 ? 112 : i % 2 === 1 ? 38 : 88,
      hand: 'right',
      finger: 1,
    });
  }
  const plans = planDrumPerformance(makeSong(notes));
  assert.equal(plans.length, 8);
  for (let i = 1; i < plans.length; i++) {
    assert.notEqual(
      plans[i].limb,
      plans[i - 1].limb,
      `Expected alternating sticking at 16th index ${i}`,
    );
  }
  // Quiet snare velocity should be classified as ghost note.
  assert.equal(plans[1].articulation, 'ghost');
  assert.equal(plans[1].isGhost, true);
  assert.equal(plans[0].isAccent, true);
});

test('continuous hi-hat openness state follows open -> pedal -> closed transitions', () => {
  const plans = planDrumPerformance(
    makeSong([
      { id: 'h1', midi: 46, startBeat: 0, durationBeats: 1, velocity: 95, hand: 'right', finger: 1 },
      { id: 'h2', midi: 38, startBeat: 0.5, durationBeats: 0.5, velocity: 85, hand: 'right', finger: 1 },
      { id: 'h3', midi: 44, startBeat: 1, durationBeats: 0.5, velocity: 82, hand: 'left', finger: 1 },
      { id: 'h4', midi: 38, startBeat: 1.5, durationBeats: 0.5, velocity: 85, hand: 'right', finger: 1 },
      { id: 'h5', midi: 42, startBeat: 2, durationBeats: 0.5, velocity: 88, hand: 'right', finger: 1 },
      { id: 'h6', midi: 46, startBeat: 3, durationBeats: 1, velocity: 100, hand: 'right', finger: 1 },
    ]),
  );

  const byId = Object.fromEntries(plans.map((p) => [p.noteId, p]));
  assert.equal(byId.h1.hihatOpenness, 1);
  assert.equal(byId.h2.hihatOpenness, 1);
  assert.equal(byId.h3.limb, 'LF');
  assert.equal(byId.h3.hihatOpenness, 0);
  assert.equal(byId.h4.hihatOpenness, 0);
  assert.equal(byId.h5.hihatOpenness, 0);
  assert.equal(byId.h6.hihatOpenness, 1);
});

test('drum physics settles strictly to zero vibration/motion when paused', () => {
  const crashDyn = computeDrumStrikeDynamics('crash-left', 118, 'accent');
  const ghostDyn = computeDrumStrikeDynamics('snare', 32, 'ghost');
  assert.ok(crashDyn.prepHeightM > ghostDyn.prepHeightM);
  assert.ok(crashDyn.cymbalWobbleRad > 0);
  assert.equal(ghostDyn.cymbalWobbleRad, 0);

  // Active playback produces motion.
  const hit = sampleStickStroke(0, crashDyn, true);
  assert.ok(hit.heightM < 0.005);
  assert.ok(hit.contactFactor > 0.9);
  const wobbleActive = sampleCymbalWobble(0.08, crashDyn.cymbalWobbleRad, crashDyn.cymbalDecaySec, true);
  assert.ok(wobbleActive.envelope > 0);
  assert.ok(Math.abs(wobbleActive.tiltXRad) + Math.abs(wobbleActive.tiltZRad) > 0);
  assert.ok(sampleHeadRipple(0.04, 0.9, true) > 0);
  assert.ok(sampleKickPedalMotion(0, 0.95, true).beaterProgress > 0.8);

  // Paused strictly zeroes all damping, wobble, ripple, and kick travel.
  const wobblePaused = sampleCymbalWobble(0.08, crashDyn.cymbalWobbleRad, crashDyn.cymbalDecaySec, false);
  assert.equal(wobblePaused.tiltXRad, 0);
  assert.equal(wobblePaused.tiltZRad, 0);
  assert.equal(wobblePaused.envelope, 0);
  assert.equal(sampleHeadRipple(0.04, 0.9, false), 0);
  const kickPaused = sampleKickPedalMotion(0, 0.95, false);
  assert.equal(kickPaused.beaterProgress, 0);
  assert.equal(kickPaused.pedalPress, 0);
  assert.equal(kickPaused.headImpact, 0);
  assert.equal(sampleStickStroke(0, crashDyn, false).phase, 'rest');

  const hhOpen = sampleHiHatPedalState(0, 1, 1, 0, true);
  const hhClosed = sampleHiHatPedalState(1, 0, 1, 0, true);
  assert.ok(hhOpen.gapMeters > hhClosed.gapMeters);
  assert.ok(hhClosed.pedalPress > hhOpen.pedalPress);
  assert.ok(computeHiHatOpennessTransition(0, 1, 0.05, 0.09) > 0.5);
});

test('drum settings contract, clamping, and localStorage persistence', () => {
  assert.equal(DRUM_SETTINGS_STORAGE_KEY, 'pianovis.drumSettings.v1');
  assert.equal(DEFAULT_DRUM_SETTINGS.cameraPreset, 'third-person');
  assert.equal(DEFAULT_DRUM_SETTINGS.backingVolume, 0.55);
  assert.equal(DEFAULT_DRUM_SETTINGS.volume, 0.85);
  assert.equal(DEFAULT_DRUM_SETTINGS.reverbMix, 0.24);

  const patched = applyDrumSettingsPatch(DEFAULT_DRUM_SETTINGS, {
    tempoScale: 9,
    volume: -0.5,
    backingVolume: 1.8,
    reverbMix: 0.4,
    cameraPreset: 'pedals',
    mode: 'sheet',
  });
  assert.equal(patched.tempoScale, 1.5);
  assert.equal(patched.volume, 0);
  assert.equal(patched.backingVolume, 1);
  assert.equal(patched.reverbMix, 0.4);
  assert.equal(patched.cameraPreset, 'pedals');
  assert.equal(patched.mode, 'sheet');

  const sidePatched = applyDrumSettingsPatch(DEFAULT_DRUM_SETTINGS, {
    cameraPreset: 'side-profile',
  });
  assert.equal(sidePatched.cameraPreset, 'side-profile');

  const store = new Map();
  globalThis.window = {
    localStorage: {
      getItem: (k) => store.get(k) ?? null,
      setItem: (k, v) => store.set(k, v),
    },
  };
  saveDrumSettings(patched);
  const loaded = loadDrumSettings();
  assert.deepEqual(loaded, patched);
  delete globalThis.window;
});
