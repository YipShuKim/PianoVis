import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { buildSync } from 'esbuild';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const FINGER_BONE_NAMES = {
  1: ['thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip'],
  2: [
    'index-finger-phalanx-proximal',
    'index-finger-phalanx-intermediate',
    'index-finger-phalanx-distal',
    'index-finger-tip',
  ],
  3: [
    'middle-finger-phalanx-proximal',
    'middle-finger-phalanx-intermediate',
    'middle-finger-phalanx-distal',
    'middle-finger-tip',
  ],
  4: [
    'ring-finger-phalanx-proximal',
    'ring-finger-phalanx-intermediate',
    'ring-finger-phalanx-distal',
    'ring-finger-tip',
  ],
  5: [
    'pinky-finger-phalanx-proximal',
    'pinky-finger-phalanx-intermediate',
    'pinky-finger-phalanx-distal',
    'pinky-finger-tip',
  ],
};

function loadSolver() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pv-guitar-hands-test-'));
  const solverOut = path.join(tmpDir, 'solver.mjs');
  const geoOut = path.join(tmpDir, 'geo.mjs');
  buildSync({
    entryPoints: [path.join(ROOT, 'src/scene/guitar/guitarHandSolver.ts')],
    bundle: true,
    format: 'esm',
    platform: 'node',
    outfile: solverOut,
  });
  buildSync({
    entryPoints: [path.join(ROOT, 'src/scene/guitar/GuitarGeometry3D.ts')],
    bundle: true,
    format: 'esm',
    platform: 'node',
    outfile: geoOut,
  });
  return { tmpDir, solverOut, geoOut };
}

function parseHandSpecsFromGLB(relPath, side, solver) {
  const buf = fs.readFileSync(path.join(ROOT, relPath));
  const jsonLen = buf.readUInt32LE(12);
  const gltf = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8'));
  const nodes = gltf.nodes || [];
  const parentOf = new Int32Array(nodes.length).fill(-1);
  nodes.forEach((n, i) => (n.children || []).forEach((c) => { parentOf[c] = i; }));
  const nodeByName = new Map();
  nodes.forEach((n, i) => { if (n.name) nodeByName.set(n.name, i); });
  const armIdx = nodeByName.get('Armature');

  const nodeMat = (i) => {
    const n = nodes[i];
    return new THREE.Matrix4().compose(
      new THREE.Vector3(...(n.translation ?? [0, 0, 0])),
      new THREE.Quaternion(...(n.rotation ?? [0, 0, 0, 1])),
      new THREE.Vector3(...(n.scale ?? [1, 1, 1])),
    );
  };
  const getArm = (name) => {
    const idx = nodeByName.get(name);
    const ch = [];
    for (let c = idx; c !== -1 && c !== armIdx; c = parentOf[c]) ch.push(c);
    const w = new THREE.Matrix4();
    for (let k = ch.length - 1; k >= 0; k--) w.multiply(nodeMat(ch[k]));
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const scl = new THREE.Vector3();
    w.decompose(pos, quat, scl);
    return { pos, quat };
  };

  const wrist = getArm('wrist');
  const alignQ = wrist.quat.clone().invert();
  const toAligned = (p) => p.clone().sub(wrist.pos).applyQuaternion(alignQ);

  return [1, 2, 3, 4, 5].map((f) => {
    const pts = FINGER_BONE_NAMES[f].map((nm) => toAligned(getArm(nm).pos));
    const l0 = Math.max(0.001, pts[0].distanceTo(pts[1]));
    const l1 = Math.max(0.001, pts[1].distanceTo(pts[2]));
    const l2 = Math.max(0.001, pts[2].distanceTo(pts[3]));
    const tipSpan = pts[3].clone().sub(pts[0]);
    const restYaw = Math.atan2(tipSpan.x, -tipSpan.z);
    const gamma = solver.getGuitarFingerGamma(f, side);
    const uMax = solver.getGuitarFingerUMax(f, side);
    const reachLut = solver.buildGuitarReachLut([l0, l1, l2], gamma, uMax);
    return {
      finger: f,
      isThumb: f === 1,
      j0Aligned: { x: pts[0].x, y: pts[0].y, z: pts[0].z },
      lengths: [l0, l1, l2],
      gamma,
      uMax,
      minReachable: reachLut[64],
      reachLut,
      restYaw,
    };
  });
}

function makePlan(notes) {
  return notes.map((n, i) => ({
    noteId: `t-${i}`,
    startBeat: 0,
    durationBeats: 1,
    midi: 40 + n.s * 5 + n.f,
    stringIndex: n.s,
    fret: n.f,
    finger: n.fg,
    position: n.pos || Math.max(1, n.f),
    barreFret: n.barre || 0,
    rightHandFinger: n.rh || 'i',
    strumDirection: n.strum,
    chordSize: notes.length,
    velocity: 0.85,
  }));
}

const { tmpDir, solverOut, geoOut } = loadSolver();
const solver = await import(pathToFileURL(solverOut).href);
const geo = await import(pathToFileURL(geoOut).href);
const leftSpecs = parseHandSpecsFromGLB('public/models/hands/left.glb', 'left', solver);
const rightSpecs = parseHandSpecsFromGLB('public/models/hands/right.glb', 'right', solver);

test.after(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('basisToQuat matches THREE.Quaternion.setFromRotationMatrix', () => {
  for (const cross of [-1, 0, 1]) {
    for (const barre of [false, true]) {
      for (const heel of [0, 0.5, 1]) {
        const b = solver.buildLeftHandGripBasis(cross, barre, heel);
        const m = new THREE.Matrix4().makeBasis(
          new THREE.Vector3(b.xAxis.x, b.xAxis.y, b.xAxis.z),
          new THREE.Vector3(b.yAxis.x, b.yAxis.y, b.yAxis.z),
          new THREE.Vector3(b.zAxis.x, b.zAxis.y, b.zAxis.z),
        );
        const expected = new THREE.Quaternion().setFromRotationMatrix(m);
        const dot = Math.abs(
          b.quat.x * expected.x + b.quat.y * expected.y + b.quat.z * expected.z + b.quat.w * expected.w,
        );
        assert.ok(dot > 0.999999, `basisToQuat mismatch for cross=${cross} barre=${barre} heel=${heel}: dot=${dot}`);
      }
    }
  }
});

test('left hand uses authentic under-neck grip on open chords and barre chords', () => {
  const cases = [
    { name: 'open-C', plans: makePlan([{ s: 0, f: 3, fg: 3 }, { s: 1, f: 2, fg: 2 }, { s: 4, f: 1, fg: 1 }]) },
    { name: 'fret1-E6', plans: makePlan([{ s: 0, f: 1, fg: 1 }]) },
    { name: 'fret1-e1', plans: makePlan([{ s: 5, f: 1, fg: 1 }]) },
    {
      name: 'barre7',
      plans: makePlan([
        { s: 0, f: 7, fg: 1, barre: 7 },
        { s: 1, f: 9, fg: 3, barre: 7 },
        { s: 2, f: 9, fg: 4, barre: 7 },
        { s: 3, f: 8, fg: 2, barre: 7 },
        { s: 4, f: 7, fg: 1, barre: 7 },
        { s: 5, f: 7, fg: 1, barre: 7 },
      ]),
    },
  ];
  const pose = solver.createEmptyPoseTarget();
  const states = solver.createSolvedFingerStates();
  for (const c of cases) {
    solver.computeLeftHandPose(leftSpecs, c.plans, [], pose);
    solver.solveGuitarHandFull(
      'left', leftSpecs, pose.palmPos, pose.palmQuat,
      pose.tipAligned, pose.isActive, pose.barreBlend, states,
    );
    const audit = solver.auditGuitarHandPose(leftSpecs, pose.palmPos, pose.palmQuat, states, pose.targetWorld);
    const zAxis = solver.rotateVecByQuat({ x: 0, y: 0, z: 1 }, pose.palmQuat);
    const thumbTip = audit.fingers[0].tipWorld;
    const neckMinY = solver.getGuitarNeckMinY(thumbTip.z);

    assert.ok(pose.palmPos.y < geo.FRET_TOP_Y, `${c.name}: LH wrist must stay below fretboard (got ${pose.palmPos.y})`);
    assert.ok(zAxis.y < -0.5, `${c.name}: LH forearm +Z must exit downward (got ${zAxis.y})`);
    assert.ok(thumbTip.y < neckMinY, `${c.name}: LH thumb must sit behind neck underside (${thumbTip.y} >= ${neckMinY})`);
    assert.ok(audit.maxGuitarPen <= 0.002, `${c.name}: guitar penetration ${audit.maxGuitarPen}`);
    assert.ok(audit.maxPalmPen <= 0.002, `${c.name}: palm penetration ${audit.maxPalmPen}`);
    for (let i = 1; i < 5; i++) {
      if (!audit.fingers[i].isActive) continue;
      assert.ok(
        audit.fingers[i].j1World.y > geo.FRET_TOP_Y + 0.05,
        `${c.name} f${i + 1}: active fretting finger must arch high (j1.y=${audit.fingers[i].j1World.y})`,
      );
    }
  }
});

test('left hand transitions smoothly above upper bout at fret 15 with zero clipping', () => {
  const pose = solver.createEmptyPoseTarget();
  const states = solver.createSolvedFingerStates();
  const plans = makePlan([{ s: 0, f: 15, fg: 2, pos: 14 }, { s: 5, f: 17, fg: 4, pos: 14 }]);
  solver.computeLeftHandPose(leftSpecs, plans, [], pose);
  solver.solveGuitarHandFull(
    'left', leftSpecs, pose.palmPos, pose.palmQuat,
    pose.tipAligned, pose.isActive, pose.barreBlend, states,
  );
  const audit = solver.auditGuitarHandPose(leftSpecs, pose.palmPos, pose.palmQuat, states, pose.targetWorld);
  assert.ok(pose.palmPos.y > geo.SOUNDBOARD_Y, `fret 15 palm must clear soundboard (got ${pose.palmPos.y})`);
  assert.ok(audit.maxGuitarPen <= 0.002, `fret 15 guitar penetration ${audit.maxGuitarPen}`);
  assert.ok(audit.maxPalmPen <= 0.002, `fret 15 palm penetration ${audit.maxPalmPen}`);
});

test('left-hand palm clearance pushes downward/outward under neck, never +Y through neck wood', () => {
  const { quat } = solver.buildLeftHandGripBasis(0, false, 0);
  const palmPos = { x: 0.22, y: 0.14, z: -1.35 };
  const startY = palmPos.y;
  solver.enforceGuitarPalmUndersideClearance(palmPos, quat, solver.GUITAR_PALM_CLEARANCE_MARGIN, 'left');
  assert.ok(palmPos.y <= startY + 1e-6, `under-neck LH palm must never be pushed +Y (start=${startY}, end=${palmPos.y})`);
});

test('right plucking hand adopts arched fingerstyle posture over soundhole with zero clipping', () => {
  const pose = solver.createEmptyPoseTarget();
  const states = solver.createSolvedFingerStates();
  const plans = makePlan([
    { s: 0, f: 0, fg: 0, rh: 'p' },
    { s: 3, f: 2, fg: 2, rh: 'i' },
    { s: 4, f: 1, fg: 1, rh: 'm' },
  ]);
  solver.computeRightHandPose(rightSpecs, 0.04, 100, true, plans, [], pose);
  solver.solveGuitarHandFull(
    'right', rightSpecs, pose.palmPos, pose.palmQuat,
    pose.tipAligned, pose.isActive, pose.barreBlend, states,
  );
  const audit = solver.auditGuitarHandPose(rightSpecs, pose.palmPos, pose.palmQuat, states, pose.targetWorld);
  const thumbWorld = audit.fingers[0].tipWorld;
  const indexWorld = audit.fingers[1].tipWorld;

  assert.ok(pose.palmPos.y >= geo.SOUNDBOARD_Y + 0.40 && pose.palmPos.y <= geo.SOUNDBOARD_Y + 0.48);
  assert.ok(thumbWorld.z < indexWorld.z, 'RH thumb p should sit forward (-Z) of finger i');
  assert.ok(audit.maxGuitarPen <= 0.002, `RH guitar penetration ${audit.maxGuitarPen}`);
  assert.ok(audit.maxPalmPen <= 0.002, `RH palm penetration ${audit.maxPalmPen}`);
});

test('right hand strumming sweeps across E6..e1 directly over soundhole with forearm rotation and zero clipping', () => {
  const mkStrum = (dir) =>
    [0, 1, 2, 3, 4, 5].map((s, idx) => ({
      stringIndex: s,
      fret: 1,
      finger: 1,
      midi: 41 + s * 5,
      startBeat: 0,
      durationBeats: 1,
      velocity: 0.85,
      rightHandFinger: dir === 'down' ? 'strum-down' : 'strum-up',
      strumDirection: dir,
      technique: 'strum',
      chordRollOffsetMs: idx * 4,
    }));

  const evalAt = (dir, elapsedMs) => {
    const pose = solver.createEmptyPoseTarget();
    const states = solver.createSolvedFingerStates();
    const bpm = 80;
    const beat = elapsedMs / (60000 / bpm);
    solver.computeRightHandPose(rightSpecs, beat, bpm, true, mkStrum(dir), [], pose);
    solver.solveGuitarHandFull(
      'right', rightSpecs, pose.palmPos, pose.palmQuat,
      pose.tipAligned, pose.isActive, pose.barreBlend, states,
    );
    const audit = solver.auditGuitarHandPose(rightSpecs, pose.palmPos, pose.palmQuat, states, pose.targetWorld);
    return { pose, states, audit };
  };

  const d0 = evalAt('down', 0);
  const dMid = evalAt('down', 60);
  const dEnd = evalAt('down', 180);
  assert.ok(dEnd.states[1].tipWorld.x > d0.states[1].tipWorld.x + 0.25, 'downstrum index tip must sweep from bass E6 (-X) to treble e1 (+X)');
  assert.ok(dEnd.pose.palmEuler.z < d0.pose.palmEuler.z - 0.15, 'downstrum must pronate forearm (euler.z decreases)');
  assert.ok(Math.abs(dMid.states[1].tipWorld.z - geo.SOUNDHOLE_Z) < 0.12, 'strum contact must cross directly over soundhole rosette');

  const u0 = evalAt('up', 0);
  const uEnd = evalAt('up', 180);
  assert.ok(uEnd.states[0].tipWorld.x < u0.states[0].tipWorld.x - 0.25, 'upstrum thumb tip must sweep from treble e1 (+X) back to bass E6 (-X)');
  assert.ok(uEnd.pose.palmEuler.z > u0.pose.palmEuler.z + 0.15, 'upstrum must supinate forearm (euler.z increases)');

  for (const [label, res] of [['d0', d0], ['dMid', dMid], ['dEnd', dEnd], ['u0', u0], ['uEnd', uEnd]]) {
    assert.ok(res.audit.maxGuitarPen <= 0.002, `${label}: guitar pen ${res.audit.maxGuitarPen}`);
    assert.ok(res.audit.maxPalmPen <= 0.002, `${label}: palm pen ${res.audit.maxPalmPen}`);
    assert.ok(res.audit.maxInterFingerPen <= 0.015, `${label}: inter pen ${res.audit.maxInterFingerPen}`);
    // Verify NO right-hand fingertip pokes below the string plane (~0.320) into the soundhole
    for (let fIdx = 0; fIdx < 5; fIdx++) {
      const tip = res.states[fIdx].tipWorld;
      const r = solver.GUITAR_PHALANX_R[fIdx + 1][2];
      assert.ok(tip.y - r >= 0.312, `${label} f${fIdx + 1} bottom ${(tip.y - r).toFixed(3)} poked below string plane!`);
    }
  }

  // Verify 1-to-1 moment-to-moment paused scrubbing: isPlaying=false MUST produce exact same strum pose as isPlaying=true
  const pausedPose = solver.createEmptyPoseTarget();
  solver.computeRightHandPose(rightSpecs, 60 / (60000 / 80), 80, false, mkStrum('down'), [], pausedPose);
  assert.ok(Math.abs(pausedPose.palmPos.x - dMid.pose.palmPos.x) < 1e-6, 'paused scrub must match playing strum palmPos.x 1-to-1');
  assert.ok(Math.abs(pausedPose.palmEuler.z - dMid.pose.palmEuler.z) < 1e-6, 'paused scrub must match playing strum forearm rotation 1-to-1');

  // Verify adaptive string span: 4-string upper chord starts further treble (+X) than 6-string full strum
  const upper4Plans = [2, 3, 4, 5].map((s, idx) => ({
    stringIndex: s,
    fret: 1,
    finger: 1,
    midi: 41 + s * 5,
    startBeat: 0,
    durationBeats: 1,
    velocity: 0.85,
    rightHandFinger: 'strum-down',
    strumDirection: 'down',
    technique: 'strum',
    chordRollOffsetMs: idx * 4,
  }));
  const upperPose = solver.createEmptyPoseTarget();
  const upperStates = solver.createSolvedFingerStates();
  solver.computeRightHandPose(rightSpecs, 0, 80, true, upper4Plans, [], upperPose);
  solver.solveGuitarHandFull(
    'right', rightSpecs, upperPose.palmPos, upperPose.palmQuat,
    upperPose.tipAligned, upperPose.isActive, upperPose.barreBlend, upperStates,
  );
  assert.ok(
    upperStates[1].tipWorld.x > d0.states[1].tipWorld.x + 0.08,
    `4-string upper chord downstrum should start further treble (upper=${upperStates[1].tipWorld.x.toFixed(3)} vs full=${d0.states[1].tipWorld.x.toFixed(3)})`,
  );

  // Verify authentic diagonal bridge-side forearm posture and zero claw-hand hyperextension
  assert.ok(
    dMid.pose.palmPos.z >= 1.36,
    `strum wrist must sit near bridge rim (got z=${dMid.pose.palmPos.z.toFixed(3)})`,
  );
  assert.ok(
    dMid.pose.palmEuler.y >= -1.42 && dMid.pose.palmEuler.y <= -1.10,
    `strum forearm must enter diagonally (got euler.y=${dMid.pose.palmEuler.y.toFixed(3)})`,
  );
  assert.ok(
    dMid.pose.palmEuler.z <= 0.06,
    `strum forearm roll must keep thumb above pinky (got euler.z=${dMid.pose.palmEuler.z.toFixed(3)})`,
  );
  for (const [label, res] of [['d0', d0], ['dMid', dMid], ['dEnd', dEnd], ['u0', u0], ['uEnd', uEnd]]) {
    for (const fi of res.audit.fingers) {
      assert.ok(
        fi.theta0Deg <= 12,
        `${label} f${fi.finger} knuckle hyperextended (${fi.theta0Deg.toFixed(1)}° > 12°)`,
      );
    }
  }

  // Verify rectangular strum ribbon mesh has been removed from GuitarFretboard3D.ts
  const fretboardSrc = fs.readFileSync(
    path.join(ROOT, 'src/scene/guitar/GuitarFretboard3D.ts'),
    'utf8',
  );
  assert.ok(!fretboardSrc.includes('strumRibbonMesh'), 'GuitarFretboard3D must not include strumRibbonMesh');
  assert.ok(!fretboardSrc.includes('PlaneGeometry(0.42, 0.085)'), 'GuitarFretboard3D must not build rectangular strum plane');
});

test('left & right active fingertips make real string contact across frets 1-19, chords, sustained plucks, and strums', () => {
  const lhPose = solver.createEmptyPoseTarget();
  const lhStates = solver.createSolvedFingerStates();

  // 1. Single-note LH contact across entire neck + upper bout
  for (const fret of [1, 3, 5, 7, 10, 12, 14, 15, 17, 19]) {
    for (const s of [0, 5]) {
      const plans = makePlan([{ s, f: fret, fg: 1, pos: fret, rh: 'm' }]);
      solver.computeLeftHandPose(leftSpecs, plans, [], lhPose);
      solver.solveGuitarHandFull(
        'left', leftSpecs, lhPose.palmPos, lhPose.palmQuat,
        lhPose.tipAligned, lhPose.isActive, lhPose.barreBlend, lhStates,
      );
      const audit = solver.auditGuitarHandPose(leftSpecs, lhPose.palmPos, lhPose.palmQuat, lhStates, lhPose.targetWorld);
      const tw = lhPose.targetWorld[1];
      const st = lhStates[1];
      const strY = tw.y - solver.GUITAR_ACTIVE_TIP_PAD_Y[2];
      const gapY = st.tipWorld.y - solver.GUITAR_TIP_SKIN_R[2] - strY;
      const errXZ = Math.hypot(st.tipWorld.x - tw.x, st.tipWorld.z - tw.z);
      assert.ok(audit.maxGuitarPen <= 0.002, `LH fret=${fret} s=${s} pen=${audit.maxGuitarPen}`);
      assert.ok(errXZ <= 0.030, `LH fret=${fret} s=${s} errXZ=${errXZ.toFixed(3)}`);
      assert.ok(gapY <= 0.020, `LH fret=${fret} s=${s} floating gapY=${gapY.toFixed(3)}`);
    }
  }

  // 2. Despacito Pos XIV sustained note (e1 14th fret, LH finger 3, RH m sustained at 300ms)
  const despPlans = [{
    noteId: 'desp-bar4',
    startBeat: 8,
    durationBeats: 2,
    midi: 78,
    stringIndex: 5,
    fret: 14,
    finger: 3,
    position: 14,
    barreFret: 0,
    rightHandFinger: 'm',
    chordSize: 1,
    velocity: 0.72,
  }];
  solver.computeLeftHandPose(leftSpecs, despPlans, [], lhPose);
  solver.solveGuitarHandFull(
    'left', leftSpecs, lhPose.palmPos, lhPose.palmQuat,
    lhPose.tipAligned, lhPose.isActive, lhPose.barreBlend, lhStates,
  );
  {
    const tw = lhPose.targetWorld[3];
    const st = lhStates[3];
    const strY = tw.y - solver.GUITAR_ACTIVE_TIP_PAD_Y[4];
    const gapY = st.tipWorld.y - solver.GUITAR_TIP_SKIN_R[4] - strY;
    const errXZ = Math.hypot(st.tipWorld.x - tw.x, st.tipWorld.z - tw.z);
    assert.ok(errXZ <= 0.025, `Despacito LH Pos XIV errXZ=${errXZ.toFixed(3)}`);
    assert.ok(gapY <= 0.015, `Despacito LH Pos XIV gapY=${gapY.toFixed(3)}`);
  }

  const rhPose = solver.createEmptyPoseTarget();
  const rhStates = solver.createSolvedFingerStates();
  // Sustained at +300ms (178 BPM -> +0.89 beats)
  solver.computeRightHandPose(rightSpecs, 8.89, 178, true, despPlans, [], rhPose);
  solver.solveGuitarHandFull(
    'right', rightSpecs, rhPose.palmPos, rhPose.palmQuat,
    rhPose.tipAligned, rhPose.isActive, rhPose.barreBlend, rhStates,
  );
  {
    assert.ok(rhStates[2].isActive, 'Despacito sustained RH m must stay active on e1');
    const tw = rhPose.targetWorld[2];
    const st = rhStates[2];
    const strY = tw.y - solver.GUITAR_PHALANX_R[3][2] - 0.004;
    const skinGap = st.tipWorld.y - solver.GUITAR_PHALANX_R[3][2] - strY;
    const errXZ = Math.hypot(st.tipWorld.x - tw.x, st.tipWorld.z - tw.z);
    assert.ok(errXZ <= 0.025, `Despacito RH sustained m errXZ=${errXZ.toFixed(3)}`);
    assert.ok(skinGap <= 0.015, `Despacito RH sustained m skinGap=${skinGap.toFixed(3)}`);
  }

  // 3. Open C, Open D, and F#7 Pos II barre chord contact
  const chords = [
    { name: 'open-C', plans: makePlan([{ s: 1, f: 3, fg: 3 }, { s: 2, f: 2, fg: 2 }, { s: 4, f: 1, fg: 1 }]) },
    { name: 'open-D', plans: makePlan([{ s: 3, f: 2, fg: 1 }, { s: 4, f: 3, fg: 3 }, { s: 5, f: 2, fg: 2 }]) },
    {
      name: 'F#7-barre2',
      plans: makePlan([
        { s: 0, f: 2, fg: 1, barre: 2 },
        { s: 1, f: 4, fg: 3, barre: 2 },
        { s: 2, f: 2, fg: 1, barre: 2 },
        { s: 3, f: 3, fg: 2, barre: 2 },
        { s: 4, f: 2, fg: 1, barre: 2 },
        { s: 5, f: 2, fg: 1, barre: 2 },
      ]),
    },
  ];
  for (const ch of chords) {
    solver.computeLeftHandPose(leftSpecs, ch.plans, [], lhPose);
    solver.solveGuitarHandFull(
      'left', leftSpecs, lhPose.palmPos, lhPose.palmQuat,
      lhPose.tipAligned, lhPose.isActive, lhPose.barreBlend, lhStates,
    );
    const audit = solver.auditGuitarHandPose(leftSpecs, lhPose.palmPos, lhPose.palmQuat, lhStates, lhPose.targetWorld);
    assert.ok(audit.maxGuitarPen <= 0.002, `${ch.name} pen=${audit.maxGuitarPen}`);
    for (let i = 1; i < 5; i++) {
      if (!lhStates[i].isActive || !lhPose.targetWorld[i]) continue;
      const tw = lhPose.targetWorld[i];
      const strY = tw.y - solver.GUITAR_ACTIVE_TIP_PAD_Y[i + 1];
      const gapY = lhStates[i].tipWorld.y - solver.GUITAR_TIP_SKIN_R[i + 1] - strY;
      const errXZ = Math.hypot(lhStates[i].tipWorld.x - tw.x, lhStates[i].tipWorld.z - tw.z);
      assert.ok(errXZ <= 0.030, `${ch.name} f${i + 1} errXZ=${errXZ.toFixed(3)}`);
      assert.ok(gapY <= 0.020, `${ch.name} f${i + 1} gapY=${gapY.toFixed(3)}`);
    }
  }

  // 4. RH mid-strum f2 & f3 directly graze the string plane
  const strumPlans = [0, 1, 2, 3, 4, 5].map((s, idx) => ({
    stringIndex: s, fret: 2, finger: 1, midi: 42 + s * 5,
    startBeat: 0, durationBeats: 1, velocity: 0.85,
    rightHandFinger: 'strum-down', strumDirection: 'down', technique: 'strum',
    chordRollOffsetMs: idx * 4,
  }));
  solver.computeRightHandPose(rightSpecs, 60 / (60000 / 80), 80, true, strumPlans, [], rhPose);
  solver.solveGuitarHandFull(
    'right', rightSpecs, rhPose.palmPos, rhPose.palmQuat,
    rhPose.tipAligned, rhPose.isActive, rhPose.barreBlend, rhStates,
  );
  for (const idx of [1, 2]) {
    const f = idx + 1;
    const capBot = rhStates[idx].tipWorld.y - solver.GUITAR_PHALANX_R[f][2];
    const strY = 0.320;
    assert.ok(capBot >= 0.312, `mid-strum f${f} poked below string plane (${capBot.toFixed(3)})`);
    assert.ok(capBot <= strY + 0.016, `mid-strum f${f} floating above strings (${capBot.toFixed(3)})`);
  }
});

test('lookahead strum timeline drives anticipation, continuous pendulum, ghost-return lift, and adaptive chord spans', () => {
  const mkChordStrum = (startBeat, dir, strings, vel = 0.85) =>
    strings.map((s, idx) => ({
      noteId: `st-${startBeat}-${s}`,
      startBeat,
      durationBeats: 0.5,
      midi: 40 + s * 5 + 2,
      stringIndex: s,
      fret: 2,
      finger: 1,
      position: 2,
      barreFret: 0,
      rightHandFinger: dir === 'down' ? 'strum-down' : 'strum-up',
      strumDirection: dir,
      technique: 'strum',
      chordSize: strings.length,
      chordRollOffsetMs: idx * 4,
      velocity: vel,
    }));

  // Classic acoustic pattern: ↓(0) ↓(1) ↑(1.75) ↓(2) ↑(2.25) ↓(2.5) with 6-string -> 4-string span transition
  const bpm = 82;
  const plans = [
    ...mkChordStrum(0.0, 'down', [0, 1, 2, 3, 4, 5]),
    ...mkChordStrum(1.0, 'down', [0, 1, 2, 3, 4, 5]),
    ...mkChordStrum(1.75, 'up', [2, 3, 4, 5]),
    ...mkChordStrum(2.0, 'down', [2, 3, 4, 5]),
    ...mkChordStrum(2.25, 'up', [2, 3, 4, 5]),
    ...mkChordStrum(2.5, 'down', [2, 3, 4, 5]),
  ];
  const timeline = solver.buildGuitarStrumTimeline(plans, bpm);
  assert.equal(timeline.length, 6, 'strum timeline should cluster 6 distinct chord strums');
  assert.equal(timeline[0].minString, 0);
  assert.equal(timeline[0].maxString, 5);
  assert.equal(timeline[2].minString, 2);
  assert.equal(timeline[2].maxString, 5);

  const evalBeat = (beat, isPlaying = true) => {
    const pose = solver.createEmptyPoseTarget();
    const states = solver.createSolvedFingerStates();
    const active = plans.filter(
      (p) => p.startBeat <= beat + 0.02 && p.startBeat + p.durationBeats >= beat - 0.02,
    );
    const sample = solver.sampleGuitarStrumTrajectory(timeline, beat, bpm, false);
    solver.computeRightHandPose(rightSpecs, beat, bpm, isPlaying, active, [], pose, timeline);
    solver.solveGuitarHandFull(
      'right', rightSpecs, pose.palmPos, pose.palmQuat,
      pose.tipAligned, pose.isActive, pose.barreBlend, states,
    );
    const audit = solver.auditGuitarHandPose(rightSpecs, pose.palmPos, pose.palmQuat, states, pose.targetWorld);
    return { sample, pose, states, audit };
  };

  // 1. Pre-strum anticipation before beat 0: hand lifts & coils toward bass edge before onset
  const farIdle = evalBeat(-1.0);
  const prepMid = evalBeat(-0.2);
  const onset0 = evalBeat(0.0);
  assert.equal(farIdle.sample.phase, 'none');
  assert.equal(prepMid.sample.phase, 'prep');
  assert.ok(prepMid.sample.blend > 0.3 && prepMid.sample.blend < 0.99, 'prep should blend smoothly');
  assert.ok(prepMid.pose.palmPos.x < farIdle.pose.palmPos.x - 0.03, 'prep must pull toward bass edge before downstrum');
  assert.ok(prepMid.pose.palmPos.y > onset0.pose.palmPos.y - 0.005, 'prep must hover ready above downstrum onset');

  // 2. Repeated down -> down ghost-return lifts fingers clearly above strings while returning to bass side
  const downStrokeMid = evalBeat(0.08);
  const ghostMid = evalBeat(0.62);
  assert.equal(ghostMid.sample.phase, 'ghost-return');
  assert.ok(
    ghostMid.states[1].tipWorld.y > downStrokeMid.states[1].tipWorld.y + 0.03,
    `ghost-return index tip must lift above string crossing (ghost=${ghostMid.states[1].tipWorld.y.toFixed(3)} vs stroke=${downStrokeMid.states[1].tipWorld.y.toFixed(3)})`,
  );
  assert.ok(
    ghostMid.sample.sweep < 0.85 && ghostMid.sample.sweep > 0.15,
    `ghost-return should traverse smoothly back across span (got ${ghostMid.sample.sweep.toFixed(2)})`,
  );

  // 3. Opposite direction down(1.0) -> up(1.75) holds continuous pendulum hover near treble edge
  const pendMid = evalBeat(1.45);
  assert.equal(pendMid.sample.phase, 'pendulum');
  assert.equal(pendMid.sample.blend, 1, 'pendulum turnaround must not drop back to fingerstyle rest pose');
  assert.ok(pendMid.sample.sweep > 0.90, `pendulum must wait poised near treble side (got ${pendMid.sample.sweep.toFixed(2)})`);
  assert.ok(pendMid.pose.palmPos.x > farIdle.pose.palmPos.x + 0.15, 'pendulum wrist stays positioned on treble side');

  // 4. Adaptive chord-span transition: 4-string downstrum at b=2.0 starts further treble than 6-string b=0.0
  const onset4Str = evalBeat(2.0);
  assert.ok(
    onset4Str.states[1].tipWorld.x > onset0.states[1].tipWorld.x + 0.08,
    `4-string downstrum should start further treble (b2=${onset4Str.states[1].tipWorld.x.toFixed(3)} vs b0=${onset0.states[1].tipWorld.x.toFixed(3)})`,
  );

  // 5. Biomechanical elbow arc + pronation/supination across rapid ↓ ↑ ↓ ↑ groove
  const downMid = evalBeat(2.08);
  const upStart = evalBeat(2.25);
  const upEnd = evalBeat(2.42);
  assert.ok(
    Math.abs(onset0.pose.palmPos.z - downStrokeMid.pose.palmPos.z) > 0.004 ||
      Math.abs(onset0.pose.palmEuler.y - upStart.pose.palmEuler.y) > 0.12,
    'strumming must exhibit curved elbow/forearm pivot arc rather than pure X slide',
  );
  assert.ok(
    upStart.pose.palmEuler.z < onset0.pose.palmEuler.z - 0.25,
    `downstrum must pronate strongly (onset=${onset0.pose.palmEuler.z.toFixed(3)} vs treble=${upStart.pose.palmEuler.z.toFixed(3)})`,
  );
  assert.ok(
    upEnd.pose.palmEuler.z > upStart.pose.palmEuler.z + 0.25,
    `upstrum must supinate strongly back (treble=${upStart.pose.palmEuler.z.toFixed(3)} vs end=${upEnd.pose.palmEuler.z.toFixed(3)})`,
  );

  // 6. Paused scrubbing matches playing 1-to-1 with timeline
  const scrubCheck = evalBeat(2.08, false);
  assert.ok(Math.abs(scrubCheck.pose.palmPos.x - downMid.pose.palmPos.x) < 1e-6);
  assert.ok(Math.abs(scrubCheck.pose.palmEuler.z - downMid.pose.palmEuler.z) < 1e-6);

  // 7. Dense trajectory sweep: zero clipping, zero palm pen, zero knuckle hyperextension
  for (let b = -0.5; b <= 3.1; b += 0.05) {
    const res = evalBeat(b);
    assert.ok(res.audit.maxGuitarPen <= 0.002, `beat ${b.toFixed(2)}: guitar pen ${res.audit.maxGuitarPen}`);
    assert.ok(res.audit.maxPalmPen <= 0.002, `beat ${b.toFixed(2)}: palm pen ${res.audit.maxPalmPen}`);
    assert.ok(res.audit.maxInterFingerPen <= 0.015, `beat ${b.toFixed(2)}: inter pen ${res.audit.maxInterFingerPen}`);
    for (const fi of res.audit.fingers) {
      assert.ok(fi.theta0Deg <= 12, `beat ${b.toFixed(2)} f${fi.finger} knuckle hyperextended ${fi.theta0Deg.toFixed(1)}°`);
    }
  }
});
