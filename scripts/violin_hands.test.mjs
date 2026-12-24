import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { buildSync } from 'esbuild';

const SRC_DIR = fileURLToPath(new URL('../src/', import.meta.url));
const ROOT_DIR = fileURLToPath(new URL('../', import.meta.url));

if (typeof globalThis.self === 'undefined') {
  globalThis.self = globalThis;
}
if (typeof globalThis.createImageBitmap === 'undefined') {
  globalThis.createImageBitmap = async () => ({ width: 4, height: 4, close() {} });
}

const { outputFiles } = buildSync({
  stdin: {
    resolveDir: SRC_DIR,
    contents: `
      export * from './scene/violin/violinHandSolver';
      export {
        DEFAULT_VIOLIN_SETTINGS,
      } from './types/violin';
      export {
        VIOLIN_SETTINGS_STORAGE_KEY,
        applyViolinSettingsPatch,
        loadViolinSettings,
        saveViolinSettings,
        getViolinResetPatch,
        isViolinSettingsModified,
      } from './utils/violinSettings';
      export {
        VIOLIN_LEFT_HAND_MODEL_URL,
        VIOLIN_RIGHT_HAND_MODEL_URL,
        VIOLIN_HAND_MODEL_URLS,
        getCachedViolinHandTemplate,
        cloneSkinnedViolinModelSharingResources,
        isSharedViolinResource,
        clearViolinRuntimeCachesForTest,
      } from './utils/violinModelCache';
      export { planViolinPerformance } from './utils/violinFingering';
      export {
        NUT_Z as GEOM_NUT_Z,
        BRIDGE_Z as GEOM_BRIDGE_Z,
        FINGERBOARD_END_Z as GEOM_FINGERBOARD_END_Z,
        STRING_NUT_X as GEOM_STRING_NUT_X,
        STRING_NUT_Y as GEOM_STRING_NUT_Y,
        STRING_BRIDGE_X as GEOM_STRING_BRIDGE_X,
        STRING_BRIDGE_Y as GEOM_STRING_BRIDGE_Y,
      } from './scene/violin/ViolinGeometry3D';
    `,
  },
  bundle: true,
  write: false,
  format: 'esm',
  platform: 'node',
});

const mod = await import(
  `data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString('base64')}`
);

function loadSpecs(relPath, side) {
  const buf = fs.readFileSync(path.join(ROOT_DIR, relPath));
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
    const m = new THREE.Matrix4();
    m.compose(
      new THREE.Vector3(...(n.translation ?? [0, 0, 0])),
      new THREE.Quaternion(...(n.rotation ?? [0, 0, 0, 1])),
      new THREE.Vector3(...(n.scale ?? [1, 1, 1])),
    );
    return m;
  };
  const getArm = (name) => {
    const idx = nodeByName.get(name);
    const n = nodes[idx];
    if (parentOf[idx] === armIdx || parentOf[idx] === -1) {
      return {
        pos: new THREE.Vector3(...(n.translation ?? [0, 0, 0])),
        quat: new THREE.Quaternion(...(n.rotation ?? [0, 0, 0, 1])),
      };
    }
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
    const pts = mod.VIOLIN_FINGER_BONE_NAMES[f].map((nm) => toAligned(getArm(nm).pos));
    const l0 = Math.max(0.001, pts[0].distanceTo(pts[1]));
    const l1 = Math.max(0.001, pts[1].distanceTo(pts[2]));
    const l2 = Math.max(0.001, pts[2].distanceTo(pts[3]));
    const tipSpan = pts[3].clone().sub(pts[0]);
    const restYaw = Math.atan2(tipSpan.x, -tipSpan.z);
    const gamma = mod.getViolinFingerGamma(f, side);
    const uMax = mod.getViolinFingerUMax(f, side);
    const reachLut = mod.buildViolinReachLut([l0, l1, l2], gamma, uMax);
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

test('violinHandSolver constants stay strictly synchronized with ViolinGeometry3D', () => {
  assert.equal(mod.NUT_Z, mod.GEOM_NUT_Z);
  assert.equal(mod.BRIDGE_Z, mod.GEOM_BRIDGE_Z);
  assert.equal(mod.FINGERBOARD_END_Z, mod.GEOM_FINGERBOARD_END_Z);
  assert.deepEqual([...mod.STRING_NUT_X], [...mod.GEOM_STRING_NUT_X]);
  assert.deepEqual([...mod.STRING_NUT_Y], [...mod.GEOM_STRING_NUT_Y]);
  assert.deepEqual([...mod.STRING_BRIDGE_X], [...mod.GEOM_STRING_BRIDGE_X]);
  assert.deepEqual([...mod.STRING_BRIDGE_Y], [...mod.GEOM_STRING_BRIDGE_Y]);
});

test('violinHandSolver left hand places index toward nut, pinky toward bridge, lifts open strings, and has zero clipping across Pos 1–7', () => {
  const leftSpecs = loadSpecs('public/models/hands/left.glb', 'left');
  const pose = mod.createEmptyViolinPoseTarget();
  const states = mod.createSolvedViolinFingerStates();

  // Pos 1: finger 1 on D-string (semi 2) + finger 4 on A-string (semi 7)
  const plans = [
    {
      noteId: 'n1', midi: 64, startBeat: 0, durationBeats: 1, velocity: 0.85,
      stringIndex: 1, stringName: 'D', finger: 1, position: 1, semitoneOffset: 2,
      bowDirection: 'down', articulation: 'detache', bowStrokeId: 1, bowStrokeStartBeat: 0, bowStrokeEndBeat: 1, vibratoDepth: 0.2,
    },
    {
      noteId: 'n2', midi: 76, startBeat: 0, durationBeats: 1, velocity: 0.85,
      stringIndex: 2, stringName: 'A', finger: 4, position: 1, semitoneOffset: 7,
      bowDirection: 'down', articulation: 'detache', bowStrokeId: 1, bowStrokeStartBeat: 0, bowStrokeEndBeat: 1, vibratoDepth: 0.2,
    },
  ];

  mod.computeViolinLeftHandPose(leftSpecs, plans, [], pose);
  mod.solveViolinHandFull('left', leftSpecs, pose.palmPos, pose.palmQuat, pose.tipAligned, pose.isActive, states);
  const audit = mod.auditViolinHandPose(leftSpecs, pose.palmPos, pose.palmQuat, states, pose.targetWorld);

  assert.ok(audit.maxViolinPen <= 0.002, `expected <= 0.002 pen, got ${audit.maxViolinPen}`);
  assert.ok(audit.maxPalmPen <= 0.002, `expected <= 0.002 palm pen, got ${audit.maxPalmPen}`);
  assert.ok(audit.maxInterFingerPen <= 0.015, `expected <= 0.015 inter pen, got ${audit.maxInterFingerPen}`);

  // Ergonomic check: index (f=2, states[1]) must be closer to nut (-Z) than pinky (f=5, states[4])
  assert.ok(
    states[1].tipWorld.z < states[4].tipWorld.z,
    `expected index Z (${states[1].tipWorld.z}) < pinky Z (${states[4].tipWorld.z})`,
  );
  // Active fingertip accuracy (D1+A4 is a wide 5-semitone stretch chord balanced evenly across index & pinky)
  assert.ok(audit.fingers[1].targetErrXZ < 0.09, `index XZ err ${audit.fingers[1].targetErrXZ}`);
  assert.ok(Math.abs(audit.fingers[1].targetErrY) < 0.025, `index Y err ${audit.fingers[1].targetErrY}`);
  assert.ok(audit.fingers[4].targetErrXZ < 0.05, `pinky stretch XZ err ${audit.fingers[4].targetErrXZ}`);
  assert.ok(Math.abs(audit.fingers[4].targetErrY) < 0.025, `pinky Y err ${audit.fingers[4].targetErrY}`);

  // Authentic under-neck cradle assertions in low position (Pos 1):
  // 1. Wrist sits BELOW the fingerboard surface
  const fbTopAtPalm = mod.getViolinFingerboardTopY(pose.palmPos.z);
  assert.ok(
    pose.palmPos.y < fbTopAtPalm,
    `expected LH wrist y (${pose.palmPos.y.toFixed(3)}) < fbTop (${fbTopAtPalm.toFixed(3)})`,
  );
  // 2. Forearm exit (+Z_local) points clearly downward (-Y_world)
  const zAxis = mod.rotateVecByQuat({ x: 0, y: 0, z: 1 }, pose.palmQuat);
  assert.ok(zAxis.y < -0.5, `expected forearm +Z_local.y (${zAxis.y.toFixed(3)}) < -0.5`);
  // 3. Thumb stays on the G-string side of the maple neck centerline (-X)
  assert.ok(
    states[0].tipWorld.x < 0,
    `expected LH thumb x (${states[0].tipWorld.x.toFixed(3)}) < 0 (G-string side)`,
  );
  // 4. Active stopping fingers arch high ABOVE the fingerboard (j1.y > fbTop + 0.05)
  for (const fi of [1, 4]) {
    const fbAtTip = mod.getViolinFingerboardTopY(states[fi].tipWorld.z);
    assert.ok(
      states[fi].j1World.y > fbAtTip + 0.05,
      `expected LH f${fi + 1} j1.y (${states[fi].j1World.y.toFixed(3)}) > fbTop+0.05 (${(fbAtTip + 0.05).toFixed(3)})`,
    );
  }

  // Open string leaves fingers 1..4 lifted (inactive)
  const openPlans = [
    {
      noteId: 'o1', midi: 69, startBeat: 0, durationBeats: 1, velocity: 0.8,
      stringIndex: 2, stringName: 'A', finger: 0, position: 1, semitoneOffset: 0,
      bowDirection: 'down', articulation: 'detache', bowStrokeId: 1, bowStrokeStartBeat: 0, bowStrokeEndBeat: 1, vibratoDepth: 0,
    },
  ];
  mod.computeViolinLeftHandPose(leftSpecs, openPlans, [], pose);
  assert.deepEqual(pose.isActive, [false, false, false, false, false]);

  // Pos 1 G-string single note verifies G-string flank thumb & tight fingertip contact
  const gSingle = [
    {
      noteId: 'g1', midi: 57, startBeat: 0, durationBeats: 1, velocity: 0.85,
      stringIndex: 0, stringName: 'G', finger: 1, position: 1, semitoneOffset: 2,
      bowDirection: 'down', articulation: 'detache', bowStrokeId: 1, bowStrokeStartBeat: 0, bowStrokeEndBeat: 1, vibratoDepth: 0,
    },
  ];
  mod.computeViolinLeftHandPose(leftSpecs, gSingle, [], pose);
  mod.solveViolinHandFull('left', leftSpecs, pose.palmPos, pose.palmQuat, pose.tipAligned, pose.isActive, states);
  const gAudit = mod.auditViolinHandPose(leftSpecs, pose.palmPos, pose.palmQuat, states, pose.targetWorld);
  assert.ok(gAudit.maxViolinPen <= 0.002, `Pos 1 G1 pen=${gAudit.maxViolinPen}`);
  assert.ok(
    states[0].tipWorld.x < -0.09,
    `expected Pos 1 G1 thumb x (${states[0].tipWorld.x.toFixed(3)}) < -0.09 on G-string flank`,
  );
  assert.ok(gAudit.fingers[1].targetErrXZ < 0.035, `Pos 1 G1 f2 err=${gAudit.fingers[1].targetErrXZ}`);

  // Pos 1 E-string single note verifies tight fingertip contact & wrist below fingerboard
  const eSingle = [
    {
      noteId: 'e1', midi: 78, startBeat: 0, durationBeats: 1, velocity: 0.85,
      stringIndex: 3, stringName: 'E', finger: 1, position: 1, semitoneOffset: 2,
      bowDirection: 'down', articulation: 'detache', bowStrokeId: 1, bowStrokeStartBeat: 0, bowStrokeEndBeat: 1, vibratoDepth: 0,
    },
  ];
  mod.computeViolinLeftHandPose(leftSpecs, eSingle, [], pose);
  mod.solveViolinHandFull('left', leftSpecs, pose.palmPos, pose.palmQuat, pose.tipAligned, pose.isActive, states);
  const eAudit = mod.auditViolinHandPose(leftSpecs, pose.palmPos, pose.palmQuat, states, pose.targetWorld);
  assert.ok(eAudit.maxViolinPen <= 0.002, `Pos 1 E1 pen=${eAudit.maxViolinPen}`);
  assert.ok(eAudit.fingers[1].targetErrXZ < 0.02, `Pos 1 E1 f2 err=${eAudit.fingers[1].targetErrXZ}`);

  // Pos 1 semitone 1 near nut must stay 100% clear of pegbox and tuning pegs
  const lowSemi1 = [
    {
      noteId: 'p1', midi: 56, startBeat: 0, durationBeats: 1, velocity: 0.85,
      stringIndex: 0, stringName: 'G', finger: 1, position: 1, semitoneOffset: 1,
      bowDirection: 'down', articulation: 'detache', bowStrokeId: 1, bowStrokeStartBeat: 0, bowStrokeEndBeat: 1, vibratoDepth: 0,
    },
  ];
  mod.computeViolinLeftHandPose(leftSpecs, lowSemi1, [], pose);
  mod.solveViolinHandFull('left', leftSpecs, pose.palmPos, pose.palmQuat, pose.tipAligned, pose.isActive, states);
  const pegAudit = mod.auditViolinHandPose(leftSpecs, pose.palmPos, pose.palmQuat, states, pose.targetWorld);
  assert.ok(pegAudit.maxViolinPen <= 0.002, `Pos 1 semi 1 peg/neck pen=${pegAudit.maxViolinPen}`);
  assert.ok(pegAudit.maxPalmPen <= 0.002, `Pos 1 semi 1 palm/peg pen=${pegAudit.maxPalmPen}`);

  // High Position 7 (E7 = semi 24 on E string) over upper bout clears body completely
  const highPlans = [
    {
      noteId: 'h1', midi: 100, startBeat: 0, durationBeats: 1, velocity: 0.9,
      stringIndex: 3, stringName: 'E', finger: 4, position: 7, semitoneOffset: 24,
      bowDirection: 'up', articulation: 'legato', bowStrokeId: 2, bowStrokeStartBeat: 0, bowStrokeEndBeat: 1, vibratoDepth: 0.5,
    },
  ];
  mod.computeViolinLeftHandPose(leftSpecs, highPlans, [], pose);
  mod.solveViolinHandFull('left', leftSpecs, pose.palmPos, pose.palmQuat, pose.tipAligned, pose.isActive, states);
  const highAudit = mod.auditViolinHandPose(leftSpecs, pose.palmPos, pose.palmQuat, states, pose.targetWorld);
  assert.ok(highAudit.maxViolinPen <= 0.002, `Pos 7 pen=${highAudit.maxViolinPen}`);
  assert.ok(highAudit.maxPalmPen <= 0.002, `Pos 7 palmPen=${highAudit.maxPalmPen}`);
});

test('violinHandSolver right bow hand tracks live bow frog across G/D/A/E strings and frog-to-tip strokes with zero violin clipping', () => {
  const rightSpecs = loadSpecs('public/models/hands/right.glb', 'right');
  const pose = mod.createEmptyViolinPoseTarget();
  const states = mod.createSolvedViolinFingerStates();
  const frame = mod.createDefaultBowFrogFrame();

  for (const strIdx of [0, 1, 2, 3]) {
    for (const u of [0.02, 0.20, 0.50, 0.90]) {
      mod.computeBowFrogFrameFromKinematics(strIdx, u, 0.005, mod.BOW_CONTACT_Z, true, false, 0.85, frame);
      mod.computeViolinRightHandPose(rightSpecs, frame, pose);
      mod.solveViolinHandFull('right', rightSpecs, pose.palmPos, pose.palmQuat, pose.tipAligned, pose.isActive, states, frame);
      const audit = mod.auditViolinHandPose(rightSpecs, pose.palmPos, pose.palmQuat, states, pose.targetWorld, frame);
      assert.ok(audit.maxViolinPen <= 0.002, `RH str=${strIdx} u=${u} pen=${audit.maxViolinPen}`);
      assert.ok(audit.maxBowStickPen <= 0.002, `RH str=${strIdx} u=${u} bowStickPen=${audit.maxBowStickPen}`);
      assert.ok(audit.maxPalmPen <= 0.002, `RH str=${strIdx} u=${u} palmPen=${audit.maxPalmPen}`);
      assert.ok(audit.maxInterFingerPen <= 0.015, `RH str=${strIdx} u=${u} interPen=${audit.maxInterFingerPen}`);

      const invBowQ = mod.invertUnitQuat(frame.assemblyQuat);
      for (let fi = 0; fi < 5; fi++) {
        const tw = states[fi].tipWorld;
        const tb = mod.rotateVecByQuat(
          {
            x: tw.x - frame.assemblyPos.x,
            y: tw.y - frame.assemblyPos.y,
            z: tw.z - frame.assemblyPos.z,
          },
          invBowQ,
        );
        const dStick = Math.hypot(
          Math.max(0, Math.max(mod.BOW_STICK_Y_MIN - tb.y, tb.y - mod.BOW_STICK_Y_MAX)),
          Math.max(0, Math.abs(tb.z) - mod.BOW_STICK_HALF_Z),
        );
        const gap = Math.max(0, dStick - mod.VIOLIN_PHALANX_R[fi + 1][2]);
        assert.ok(gap <= 0.045, `RH str=${strIdx} u=${u} f${fi + 1} bow gap=${gap.toFixed(4)} > 0.045`);
      }
    }
  }
});

test('violinSettings showHands defaults to true, toggles, persists to localStorage, and resets cleanly', () => {
  assert.equal(mod.DEFAULT_VIOLIN_SETTINGS.showHands, true);
  assert.equal(mod.isViolinSettingsModified(mod.DEFAULT_VIOLIN_SETTINGS), false);

  const toggledOff = mod.applyViolinSettingsPatch(mod.DEFAULT_VIOLIN_SETTINGS, { showHands: false });
  assert.equal(toggledOff.showHands, false);
  assert.equal(mod.isViolinSettingsModified(toggledOff), true);

  // Invalid type falls back safely
  const invalidPatch = mod.applyViolinSettingsPatch(toggledOff, { showHands: 'yes' });
  assert.equal(invalidPatch.showHands, false);

  const origWindow = globalThis.window;
  const store = new Map();
  globalThis.window = {
    localStorage: {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
    },
  };
  try {
    mod.saveViolinSettings(toggledOff);
    const loaded = mod.loadViolinSettings();
    assert.equal(loaded.showHands, false);

    // Older saved payloads lacking showHands default cleanly to true
    store.set(mod.VIOLIN_SETTINGS_STORAGE_KEY, JSON.stringify({ showBow: true }));
    const migrated = mod.loadViolinSettings();
    assert.equal(migrated.showHands, true);

    const reset = mod.applyViolinSettingsPatch(toggledOff, mod.getViolinResetPatch());
    assert.equal(reset.showHands, true);
    assert.equal(mod.isViolinSettingsModified(reset), false);
  } finally {
    globalThis.window = origWindow;
  }
});

test('violinModelCache caches left/right hand GLB templates and clones independent skeletons sharing GPU geometry', async () => {
  mod.clearViolinRuntimeCachesForTest();
  assert.equal(mod.VIOLIN_LEFT_HAND_MODEL_URL, '/models/hands/left.glb');
  assert.equal(mod.VIOLIN_RIGHT_HAND_MODEL_URL, '/models/hands/right.glb');

  const leftBuf = fs.readFileSync(path.join(ROOT_DIR, 'public/models/hands/left.glb'));
  const rightBuf = fs.readFileSync(path.join(ROOT_DIR, 'public/models/hands/right.glb'));
  const counts = { left: 0, right: 0 };

  const mockFetch = async (url) => {
    const pathname = new URL(String(url), 'https://piano.ypw.io').pathname;
    if (pathname === '/models/hands/left.glb') {
      counts.left += 1;
      return new Response(leftBuf, { status: 200, headers: { 'content-type': 'model/gltf-binary' } });
    }
    if (pathname === '/models/hands/right.glb') {
      counts.right += 1;
      return new Response(rightBuf, { status: 200, headers: { 'content-type': 'model/gltf-binary' } });
    }
    return new Response('not found', { status: 404 });
  };

  const [l1, l2, r1] = await Promise.all([
    mod.getCachedViolinHandTemplate('left', { fetchFn: mockFetch, cachesApi: null }),
    mod.getCachedViolinHandTemplate('left', { fetchFn: mockFetch, cachesApi: null }),
    mod.getCachedViolinHandTemplate('right', { fetchFn: mockFetch, cachesApi: null }),
  ]);
  assert.equal(counts.left, 1);
  assert.equal(counts.right, 1);
  assert.equal(l1, l2);

  const cloneA = mod.cloneSkinnedViolinModelSharingResources(l1);
  const cloneB = mod.cloneSkinnedViolinModelSharingResources(r1);
  assert.notEqual(cloneA, l1);
  assert.notEqual(cloneB, r1);

  let foundSkinned = false;
  cloneA.traverse((n) => {
    if (n.isSkinnedMesh) {
      foundSkinned = true;
      assert.equal(mod.isSharedViolinResource(n.geometry), true);
    }
  });
  assert.equal(foundSkinned, true);
  mod.clearViolinRuntimeCachesForTest();
});

test('resolveEffectiveViolinLeftHandPlans keeps finger & palm rock-solid across repeated staccato notes in Viva La Vida', () => {
  const leftSpecs = loadSpecs('public/models/hands/left.glb', 'left');
  const score = JSON.parse(
    fs.readFileSync(path.join(ROOT_DIR, 'public/violin-scores/vmp-coldplay-viva-la-vida.json'), 'utf8'),
  );
  const plans = mod.planViolinPerformance(score.notes, {
    tempoBpm: 138,
    category: 'modern',
  });

  const pose = mod.createEmptyViolinPoseTarget();
  const states = mod.createSolvedViolinFingerStates();
  const buf = [];

  // b=8.0..15.5: 9 consecutive identical staccato C#4 notes (G-string f=3)
  let prevPalm = null;
  let prevRingTip = null;
  let totalPalmTravel = 0;
  let totalRingTipTravel = 0;
  let lastPos = 1;
  for (let b = 8.0; b <= 15.5; b += 0.1) {
    const active = plans.filter((p) => p.startBeat <= b + 0.02 && p.startBeat + p.durationBeats >= b - 0.02);
    const effective = mod.resolveEffectiveViolinLeftHandPlans(b, 138, active, plans, buf);
    if (effective[0]?.position >= 1) lastPos = effective[0].position;
    mod.computeViolinLeftHandPose(leftSpecs, effective, [], pose, lastPos);
    mod.solveViolinHandFull('left', leftSpecs, pose.palmPos, pose.palmQuat, pose.tipAligned, pose.isActive, states);
    if (prevPalm) {
      totalPalmTravel += Math.hypot(
        pose.palmPos.x - prevPalm.x,
        pose.palmPos.y - prevPalm.y,
        pose.palmPos.z - prevPalm.z,
      );
      totalRingTipTravel += Math.hypot(
        states[3].tipWorld.x - prevRingTip.x,
        states[3].tipWorld.y - prevRingTip.y,
        states[3].tipWorld.z - prevRingTip.z,
      );
    }
    prevPalm = { ...pose.palmPos };
    prevRingTip = { ...states[3].tipWorld };
  }

  assert.ok(totalPalmTravel < 1e-6, `expected zero palm thrash across repeated C#4, got ${totalPalmTravel}`);
  assert.ok(totalRingTipTravel < 1e-6, `expected zero ring-finger thrash across repeated C#4, got ${totalRingTipTravel}`);

  // b=30.0..31.5: polyphonic partial release (G f=1 repeating under sustained D f=4)
  // Note: at b=30.0..31.4, D f=4 is held continuously across b=30.0..32.0, while G f=1 repeats
  // at 30.0..30.5 and 31.0..31.5. Check that G f=1 stays retained during b=30.55..30.95 AND
  // that both fingers stay locked in place with 0 jump across b=30.0..31.4.
  let prevPolyPalm = null;
  let polyPalmTravel = 0;
  let prevF1Tip = null;
  let polyF1Travel = 0;
  for (let b = 30.05; b <= 31.4; b += 0.05) {
    const active = plans.filter((p) => p.startBeat <= b + 0.02 && p.startBeat + p.durationBeats >= b - 0.02);
    const effective = mod.resolveEffectiveViolinLeftHandPlans(b, 138, active, plans, buf);
    if (b >= 30.55 && b <= 30.95) {
      assert.ok(
        effective.some((p) => p.stringIndex === 0 && p.finger === 1 && p.semitoneOffset === 6),
        `expected G f=1 retained during polyphonic gap at b=${b.toFixed(2)}`,
      );
    }
    if (effective[0]?.position >= 1) lastPos = effective[0].position;
    mod.computeViolinLeftHandPose(leftSpecs, effective, [], pose, lastPos);
    mod.solveViolinHandFull('left', leftSpecs, pose.palmPos, pose.palmQuat, pose.tipAligned, pose.isActive, states);
    if (prevPolyPalm) {
      const dp = Math.hypot(
        pose.palmPos.x - prevPolyPalm.x,
        pose.palmPos.y - prevPolyPalm.y,
        pose.palmPos.z - prevPolyPalm.z,
      );
      if (dp > 1e-6) {
        assert.fail(
          `unexpected palm jump ${dp} at b=${b.toFixed(2)} eff=[${effective.map((p) => `${p.stringName}f${p.finger}s${p.semitoneOffset}`).join(',')}]`,
        );
      }
      polyPalmTravel += dp;
      polyF1Travel += Math.hypot(
        states[1].tipWorld.x - prevF1Tip.x,
        states[1].tipWorld.y - prevF1Tip.y,
        states[1].tipWorld.z - prevF1Tip.z,
      );
    }
    prevPolyPalm = { ...pose.palmPos };
    prevF1Tip = { ...states[1].tipWorld };
  }
  assert.ok(polyPalmTravel < 1e-6, `expected zero palm jump in polyphonic b=30.05..31.4, got ${polyPalmTravel}`);
  assert.ok(polyF1Travel < 1e-6, `expected zero index-finger jump in polyphonic b=30.05..31.4, got ${polyF1Travel}`);
});

test('resolveEffectiveViolinLeftHandPlans releases higher stopped finger when open string or lower pitch interrupts', () => {
  const mk = (id, beat, dur, str, semi, finger) => ({
    noteId: id,
    midi: 55 + str * 7 + semi,
    startBeat: beat,
    durationBeats: dur,
    velocity: 0.8,
    stringIndex: str,
    stringName: ['G', 'D', 'A', 'E'][str],
    finger,
    position: 1,
    semitoneOffset: semi,
    bowDirection: 'down',
    articulation: 'staccato',
    bowStrokeId: beat,
    bowStrokeStartBeat: beat,
    bowStrokeEndBeat: beat + dur,
    vibratoDepth: 0.2,
  });

  // Open G (semi=0, finger=0) sounds actively during gap -> G f=3 MUST be released
  const openInterrupt = [mk('n1', 0, 0.5, 0, 6, 3), mk('open', 0.6, 0.3, 0, 0, 0), mk('n2', 1.0, 0.5, 0, 6, 3)];
  const out = [];
  mod.resolveEffectiveViolinLeftHandPlans(0.7, 120, [openInterrupt[1]], openInterrupt, out);
  assert.equal(out.length, 0, 'open string on same string must release previously stopped finger');

  // Lower stopped note (semi=2, finger=1) between prev and currentBeat -> G f=3 MUST be released
  const lowerInterrupt = [mk('n1', 0, 0.4, 0, 6, 3), mk('low', 0.45, 0.2, 0, 2, 1), mk('n2', 1.0, 0.5, 0, 6, 3)];
  mod.resolveEffectiveViolinLeftHandPlans(0.8, 120, [], lowerInterrupt, out);
  assert.ok(!out.some((p) => p.finger === 3), 'lower pitch on same string must release higher stopped finger');
});

test('planViolinPerformance keeps consistent string and finger on repeated identical pitches', () => {
  const mkNote = (id, beat, midi) => ({
    id,
    midi,
    startBeat: beat,
    durationBeats: 0.5,
    velocity: 0.75,
    hand: 'RH',
  });
  const notes = [mkNote('a1', 0, 69), mkNote('a2', 0.6, 69), mkNote('a3', 1.2, 69)];
  const plans = mod.planViolinPerformance(notes, { tempoBpm: 120, category: 'modern' });
  assert.equal(plans.length, 3);
  assert.equal(plans[1].stringIndex, plans[0].stringIndex);
  assert.equal(plans[1].finger, plans[0].finger);
  assert.equal(plans[2].stringIndex, plans[0].stringIndex);
  assert.equal(plans[2].finger, plans[0].finger);
});

test('60Hz live ViolinHands3D stepRig has ZERO palm oscillation and tight fingertip contact on Viva La Vida', () => {
  const leftSpecs = loadSpecs('public/models/hands/left.glb', 'left');
  const score = JSON.parse(
    fs.readFileSync(path.join(ROOT_DIR, 'public/violin-scores/vmp-coldplay-viva-la-vida.json'), 'utf8'),
  );
  const plans = mod.planViolinPerformance(score.notes, {
    tempoBpm: 138,
    category: 'modern',
  });

  const pose = mod.createEmptyViolinPoseTarget();
  const states = mod.createSolvedViolinFingerStates();
  const effBuf = [];

  // 1. Steady-state solveViolinHandFull palm jump must be strictly 0.0000 across key positions
  const steadyCases = [
    ['Bar3 G-f3 (C#4)', plans.filter((p) => p.startBeat === 8)],
    ['Bar8 G-f1+D-f4 (Pos3)', plans.filter((p) => p.startBeat === 30)],
    ['Bar8 D-f4 solo (Pos3)', plans.filter((p) => p.startBeat === 30 && p.stringIndex === 1)],
    ['Bar15 G-f2+D-f4', plans.filter((p) => p.startBeat === 56)],
  ];
  for (const [label, ps] of steadyCases) {
    mod.computeViolinLeftHandPose(leftSpecs, ps, [], pose);
    const p2 = { ...pose.palmPos };
    mod.solveViolinHandFull('left', leftSpecs, p2, pose.palmQuat, pose.tipAligned, pose.isActive, states);
    const jump = Math.hypot(p2.x - pose.palmPos.x, p2.y - pose.palmPos.y, p2.z - pose.palmPos.z);
    assert.ok(jump < 1e-4, `${label} unexpected palm clearance jump ${jump}`);
    const audit = mod.auditViolinHandPose(leftSpecs, p2, pose.palmQuat, states, pose.targetWorld);
    assert.ok(audit.maxViolinPen <= 0.002, `${label} pen ${audit.maxViolinPen}`);
    assert.ok(audit.maxPalmPen <= 0.002, `${label} palmPen ${audit.maxPalmPen}`);
  }

  // Tight contact checks on single stops & Bar 8 double-stop
  mod.computeViolinLeftHandPose(leftSpecs, plans.filter((p) => p.startBeat === 8), [], pose);
  mod.solveViolinHandFull('left', leftSpecs, pose.palmPos, pose.palmQuat, pose.tipAligned, pose.isActive, states);
  let a = mod.auditViolinHandPose(leftSpecs, pose.palmPos, pose.palmQuat, states, pose.targetWorld);
  assert.ok(a.fingers[3].targetErrXZ < 0.025, `Bar3 G-f3 errXZ ${a.fingers[3].targetErrXZ}`);
  assert.ok(Math.abs(a.fingers[3].tipWorld.y - pose.targetWorld[3].y) < 0.025, 'Bar3 G-f3 errY');

  mod.computeViolinLeftHandPose(leftSpecs, plans.filter((p) => p.startBeat === 30 && p.stringIndex === 1), [], pose);
  mod.solveViolinHandFull('left', leftSpecs, pose.palmPos, pose.palmQuat, pose.tipAligned, pose.isActive, states);
  a = mod.auditViolinHandPose(leftSpecs, pose.palmPos, pose.palmQuat, states, pose.targetWorld);
  assert.ok(a.fingers[4].targetErrXZ < 0.02, `Bar8 D-f4 solo errXZ ${a.fingers[4].targetErrXZ}`);
  assert.ok(Math.abs(a.fingers[4].tipWorld.y - pose.targetWorld[4].y) < 0.025, 'Bar8 D-f4 solo errY');

  mod.computeViolinLeftHandPose(leftSpecs, plans.filter((p) => p.startBeat === 30), [], pose);
  mod.solveViolinHandFull('left', leftSpecs, pose.palmPos, pose.palmQuat, pose.tipAligned, pose.isActive, states);
  a = mod.auditViolinHandPose(leftSpecs, pose.palmPos, pose.palmQuat, states, pose.targetWorld);
  assert.ok(a.fingers[1].targetErrXZ < 0.18, `Bar8 G-f1 errXZ ${a.fingers[1].targetErrXZ}`);
  assert.ok(a.fingers[4].targetErrXZ < 0.07, `Bar8 D-f4 errXZ ${a.fingers[4].targetErrXZ}`);

  // Pos 3–7 biomechanical forearm & fingertip accuracy (including Flight of the Bumblebee Pos III E6)
  const highCases = [
    {
      label: 'Flight of the Bumblebee Pos III E6',
      pos: 3, s: 3, semi: 12, fg: 4, midi: 88, checkHighForearm: true,
    },
    {
      label: 'Viva La Vida Bar 3 G-f3 (Pos I)',
      pos: 1, s: 0, semi: 6, fg: 3, midi: 61, checkHighForearm: false,
    },
    {
      label: 'Pos V A-f3',
      pos: 5, s: 2, semi: 13, fg: 3, midi: 82, checkHighForearm: true,
    },
    {
      label: 'Pos VII E-f4',
      pos: 7, s: 3, semi: 19, fg: 4, midi: 95, checkHighForearm: true,
    },
  ];
  for (const hc of highCases) {
    const ps = [{
      noteId: `hc-${hc.label}`,
      midi: hc.midi,
      startBeat: 0,
      durationBeats: 1,
      velocity: 0.85,
      stringIndex: hc.s,
      stringName: ['G', 'D', 'A', 'E'][hc.s],
      finger: hc.fg,
      position: hc.pos,
      semitoneOffset: hc.semi,
      bowDirection: 'down',
      articulation: 'detache',
      bowStrokeId: 1,
      bowStrokeStartBeat: 0,
      bowStrokeEndBeat: 1,
      vibratoDepth: 0.2,
    }];
    mod.computeViolinLeftHandPose(leftSpecs, ps, [], pose);
    mod.solveViolinHandFull('left', leftSpecs, pose.palmPos, pose.palmQuat, pose.tipAligned, pose.isActive, states);
    const hcAudit = mod.auditViolinHandPose(leftSpecs, pose.palmPos, pose.palmQuat, states, pose.targetWorld);
    const zAxis = mod.rotateVecByQuat({ x: 0, y: 0, z: 1 }, pose.palmQuat);
    const yAxis = mod.rotateVecByQuat({ x: 0, y: 1, z: 0 }, pose.palmQuat);
    const fi = hc.fg;
    const tipAudit = hcAudit.fingers[fi];
    const fbTop = mod.getViolinFingerboardTopY(mod.clamp(states[fi].tipWorld.z, mod.NUT_Z, mod.FINGERBOARD_END_Z));

    if (hc.checkHighForearm) {
      assert.ok(zAxis.x <= 0.38, `${hc.label} zAxis.x=${zAxis.x.toFixed(3)} > 0.38`);
      assert.ok(zAxis.y <= -0.25, `${hc.label} zAxis.y=${zAxis.y.toFixed(3)} > -0.25`);
      assert.ok(zAxis.z >= 0.80, `${hc.label} zAxis.z=${zAxis.z.toFixed(3)} < 0.80`);
      assert.ok(yAxis.x >= 0.45, `${hc.label} yAxis.x=${yAxis.x.toFixed(3)} < 0.45`);
      assert.ok(
        states[0].tipWorld.y <= states[0].j0World.y + 0.12,
        `${hc.label} thumb flipped up: tipY=${states[0].tipWorld.y.toFixed(3)} > j0Y+0.12=${(states[0].j0World.y + 0.12).toFixed(3)}`,
      );
    }
    assert.ok(tipAudit.targetErrXZ < 0.035, `${hc.label} errXZ=${tipAudit.targetErrXZ.toFixed(4)}`);
    assert.ok(
      Math.abs(states[fi].tipWorld.y - pose.targetWorld[fi].y) < 0.03,
      `${hc.label} errY=${(states[fi].tipWorld.y - pose.targetWorld[fi].y).toFixed(4)}`,
    );
    assert.ok(hcAudit.maxViolinPen <= 0.002, `${hc.label} pen=${hcAudit.maxViolinPen}`);
    assert.ok(hcAudit.maxPalmPen <= 0.002, `${hc.label} palmPen=${hcAudit.maxPalmPen}`);
    assert.ok(
      states[fi].j1World.y > fbTop + 0.05,
      `${hc.label} j1.y=${states[fi].j1World.y.toFixed(3)} <= fbTop+0.05=${(fbTop + 0.05).toFixed(3)}`,
    );
  }

  // 2. Full 60Hz non-feedback smoothing simulation across b=8.0..15.4
  const dt = 1 / 60;
  const beatsPerSec = 138 / 60;
  const curPos = new THREE.Vector3();
  const curQuat = new THREE.Quaternion();
  const curTips = [0, 1, 2, 3, 4].map(() => new THREE.Vector3());
  let init = false;
  let lastPos = 1;
  let prevRendered = null;
  let maxOscDelta = 0;

  for (let frame = 0; frame < 60 * 4; frame++) {
    const b = 8.0 + frame * dt * beatsPerSec;
    const active = plans.filter((p) => p.startBeat <= b + 0.02 && p.startBeat + p.durationBeats >= b - 0.02);
    const eff = mod.resolveEffectiveViolinLeftHandPlans(b, 138, active, plans, effBuf);
    if (eff[0]?.position >= 1) lastPos = eff[0].position;
    mod.computeViolinLeftHandPose(leftSpecs, eff, [], pose, lastPos);

    const tPos = new THREE.Vector3(pose.palmPos.x, pose.palmPos.y, pose.palmPos.z);
    const tQuat = new THREE.Quaternion(pose.palmQuat.x, pose.palmQuat.y, pose.palmQuat.z, pose.palmQuat.w);
    const posRate = init ? 1 - Math.exp(-dt / 0.055) : 1.0;
    const tipRate = init ? 1 - Math.exp(-dt / 0.025) : 1.0;
    if (!init) {
      curPos.copy(tPos);
      curQuat.copy(tQuat);
      for (let i = 0; i < 5; i++) curTips[i].set(pose.tipAligned[i].x, pose.tipAligned[i].y, pose.tipAligned[i].z);
    } else {
      curPos.lerp(tPos, posRate);
      curQuat.slerp(tQuat, posRate);
      for (let i = 0; i < 5; i++) {
        curTips[i].x += (pose.tipAligned[i].x - curTips[i].x) * tipRate;
        curTips[i].y += (pose.tipAligned[i].y - curTips[i].y) * tipRate;
        curTips[i].z += (pose.tipAligned[i].z - curTips[i].z) * tipRate;
      }
    }
    const tmpPos = { x: curPos.x, y: curPos.y, z: curPos.z };
    const tmpQuat = { x: curQuat.x, y: curQuat.y, z: curQuat.z, w: curQuat.w };
    const tmpTips = curTips.map((v) => ({ x: v.x, y: v.y, z: v.z }));
    mod.solveViolinHandFull('left', leftSpecs, tmpPos, tmpQuat, tmpTips, pose.isActive, states, null);
    init = true;

    if (prevRendered && b >= 8.5 && b <= 15.2) {
      const dp = Math.hypot(tmpPos.x - prevRendered.x, tmpPos.y - prevRendered.y, tmpPos.z - prevRendered.z);
      if (dp > maxOscDelta) maxOscDelta = dp;
    }
    prevRendered = { ...tmpPos };
  }
  assert.ok(maxOscDelta < 1e-5, `expected zero 60Hz steady-state palm jitter, got maxDelta=${maxOscDelta}`);
});

test('Pos I to Pos V mid-transition lerp keeps left thumb tucked with zero upward flip or clipping', () => {
  const leftSpecs = loadSpecs('public/models/hands/left.glb', 'left');
  const p0 = mod.createEmptyViolinPoseTarget();
  const p1 = mod.createEmptyViolinPoseTarget();
  const states = mod.createSolvedViolinFingerStates();

  mod.computeViolinLeftHandPose(leftSpecs, [], [], p0, 1);
  mod.computeViolinLeftHandPose(
    leftSpecs,
    [{
      noteId: 'p5-a4',
      midi: 84,
      startBeat: 34.17,
      durationBeats: 0.17,
      velocity: 0.85,
      stringIndex: 2,
      stringName: 'A',
      finger: 4,
      position: 5,
      semitoneOffset: 15,
      bowDirection: 'up',
      articulation: 'detache',
      bowStrokeId: 1,
      bowStrokeStartBeat: 0,
      bowStrokeEndBeat: 1,
      vibratoDepth: 0.2,
    }],
    [],
    p1,
    5,
  );

  const q0 = new THREE.Quaternion(p0.palmQuat.x, p0.palmQuat.y, p0.palmQuat.z, p0.palmQuat.w);
  const q1 = new THREE.Quaternion(p1.palmQuat.x, p1.palmQuat.y, p1.palmQuat.z, p1.palmQuat.w);

  for (const alpha of [0, 0.25, 0.5, 0.75, 1.0]) {
    const pos = {
      x: p0.palmPos.x + (p1.palmPos.x - p0.palmPos.x) * alpha,
      y: p0.palmPos.y + (p1.palmPos.y - p0.palmPos.y) * alpha,
      z: p0.palmPos.z + (p1.palmPos.z - p0.palmPos.z) * alpha,
    };
    const q = q0.clone().slerp(q1, alpha);
    const tipAl = p0.tipAligned.map((t, i) => ({
      x: t.x + (p1.tipAligned[i].x - t.x) * alpha,
      y: t.y + (p1.tipAligned[i].y - t.y) * alpha,
      z: t.z + (p1.tipAligned[i].z - t.z) * alpha,
    }));
    mod.solveViolinHandFull('left', leftSpecs, pos, q, tipAl, p1.isActive, states);
    const audit = mod.auditViolinHandPose(leftSpecs, pos, q, states, [null, ...p1.targetWorld.slice(1)]);
    const thumbDy = states[0].tipWorld.y - states[0].j0World.y;
    assert.ok(
      thumbDy <= 0.15,
      `alpha=${alpha} thumb flipped upward: tipY=${states[0].tipWorld.y.toFixed(3)} j0Y=${states[0].j0World.y.toFixed(3)} dy=${thumbDy.toFixed(3)}`,
    );
    assert.ok(
      audit.maxViolinPen <= 0.002,
      `alpha=${alpha} maxViolinPen=${audit.maxViolinPen.toFixed(4)}`,
    );
  }
});

test('Por Una Cabeza M9B2 double-stop, single notes across G/D/A/E, wide double-stops, and Chaconne 4-note chord stay planted with poised idle fingers', () => {
  const leftSpecs = loadSpecs('public/models/hands/left.glb', 'left');
  const pose = mod.createEmptyViolinPoseTarget();
  const states = mod.createSolvedViolinFingerStates();
  const mkPlan = (id, s, semi, fg, pos) => ({
    noteId: id,
    midi: mod.VIOLIN_OPEN_MIDI[s] + semi,
    startBeat: 0,
    durationBeats: 1,
    velocity: 0.85,
    stringIndex: s,
    stringName: ['G', 'D', 'A', 'E'][s],
    finger: fg,
    position: pos,
    semitoneOffset: semi,
    bowDirection: 'down',
    articulation: 'detache',
    bowStrokeId: 1,
    bowStrokeStartBeat: 0,
    bowStrokeEndBeat: 1,
    vibratoDepth: 0.2,
  });

  // 1. Exact regression for Por Una Cabeza Measure 9 Beat 2 (D1 semi=2 + G3 semi=6 in Pos I)
  const pucPlans = [mkPlan('d1', 1, 2, 1, 1), mkPlan('g3', 0, 6, 3, 1)];
  mod.computeViolinLeftHandPose(leftSpecs, pucPlans, [], pose);
  mod.solveViolinHandFull('left', leftSpecs, pose.palmPos, pose.palmQuat, pose.tipAligned, pose.isActive, states);
  const pucAudit = mod.auditViolinHandPose(leftSpecs, pose.palmPos, pose.palmQuat, states, pose.targetWorld);
  assert.ok(pucAudit.maxViolinPen <= 0.002, `PUC pen=${pucAudit.maxViolinPen}`);
  assert.ok(pucAudit.maxPalmPen <= 0.002, `PUC palmPen=${pucAudit.maxPalmPen}`);
  assert.ok(pucAudit.maxInterFingerPen <= 0.015, `PUC inter=${pucAudit.maxInterFingerPen}`);
  assert.ok(pucAudit.fingers[1].targetErr3D < 0.08, `PUC f2 err3D=${pucAudit.fingers[1].targetErr3D}`);
  assert.ok(pucAudit.fingers[3].targetErr3D < 0.035, `PUC f4 err3D=${pucAudit.fingers[3].targetErr3D}`);
  for (const fi of [1, 3]) {
    assert.ok(Math.abs(pucAudit.fingers[fi].targetErrY) < 0.025, `PUC f${fi + 1} errY=${pucAudit.fingers[fi].targetErrY}`);
  }
  for (const fi of [2, 4]) {
    const fbTop = mod.getViolinFingerboardTopY(mod.clamp(states[fi].tipWorld.z, mod.NUT_Z, mod.FINGERBOARD_END_Z));
    const hoverY = states[fi].tipWorld.y - fbTop;
    assert.ok(hoverY >= 0.06 && hoverY <= 0.24, `PUC idle f${fi + 1} hoverY=${hoverY.toFixed(4)} out of [0.06, 0.24]`);
  }

  // 2. Single notes across G/D/A/E in Pos 1 & Pos 3 (including E3 s=6, E4 s=7, G1 s=5)
  const singles = [
    [0, 2, 1, 1], [0, 4, 2, 1], [0, 6, 3, 1], [0, 7, 4, 1],
    [1, 2, 1, 1], [1, 4, 2, 1], [1, 6, 3, 1], [1, 7, 4, 1],
    [2, 2, 1, 1], [2, 4, 2, 1], [2, 6, 3, 1], [2, 7, 4, 1],
    [3, 2, 1, 1], [3, 4, 2, 1], [3, 6, 3, 1], [3, 7, 4, 1],
    [0, 5, 1, 3], [0, 9, 3, 3], [3, 5, 1, 3], [3, 12, 4, 3],
  ];
  for (const [s, semi, fg, pos] of singles) {
    mod.computeViolinLeftHandPose(leftSpecs, [mkPlan(`s-${s}-${semi}`, s, semi, fg, pos)], [], pose);
    mod.solveViolinHandFull('left', leftSpecs, pose.palmPos, pose.palmQuat, pose.tipAligned, pose.isActive, states);
    const sa = mod.auditViolinHandPose(leftSpecs, pose.palmPos, pose.palmQuat, states, pose.targetWorld);
    assert.ok(sa.maxViolinPen <= 0.002, `single s${s}:${semi}:f${fg}:P${pos} pen=${sa.maxViolinPen}`);
    assert.ok(sa.fingers[fg].targetErr3D < 0.035, `single s${s}:${semi}:f${fg}:P${pos} err3D=${sa.fingers[fg].targetErr3D}`);
  }

  // 3. Wide double-stops & Bach Chaconne 4-note chord
  // Note: G1(s=1)+D3(s=6) is a 0.792u index-to-ring extreme nut stretch beyond Pos I chord span.
  const wideCases = [
    ['G1+D3', [mkPlan('a', 0, 1, 1, 1), mkPlan('b', 1, 6, 3, 1)], 0.24],
    ['G1+D4', [mkPlan('a', 0, 2, 1, 1), mkPlan('b', 1, 7, 4, 1)], 0.16],
    ['Chaconne4', [mkPlan('a', 0, 2, 1, 1), mkPlan('b', 1, 0, 0, 1), mkPlan('c', 2, 3, 2, 1), mkPlan('d', 3, 5, 4, 1)], 0.09],
  ];
  for (const [label, arr, maxErr] of wideCases) {
    mod.computeViolinLeftHandPose(leftSpecs, arr, [], pose);
    mod.solveViolinHandFull('left', leftSpecs, pose.palmPos, pose.palmQuat, pose.tipAligned, pose.isActive, states);
    const wa = mod.auditViolinHandPose(leftSpecs, pose.palmPos, pose.palmQuat, states, pose.targetWorld);
    assert.ok(wa.maxViolinPen <= 0.002, `${label} pen=${wa.maxViolinPen}`);
    assert.ok(wa.maxPalmPen <= 0.002, `${label} palmPen=${wa.maxPalmPen}`);
    for (let fi = 1; fi < 5; fi++) {
      if (!wa.fingers[fi].isActive) continue;
      assert.ok(wa.fingers[fi].targetErr3D <= maxErr, `${label} f${fi + 1} err3D=${wa.fingers[fi].targetErr3D.toFixed(4)} > ${maxErr}`);
    }
  }
});
