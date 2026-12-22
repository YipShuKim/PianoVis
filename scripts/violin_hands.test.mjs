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
  // Active index fingertip accuracy (D1+A4 is a wide 5-semitone stretch chord so pinky stretches close)
  assert.ok(audit.fingers[1].targetErrXZ < 0.02, `index XZ err ${audit.fingers[1].targetErrXZ}`);
  assert.ok(audit.fingers[4].targetErrXZ < 0.14, `pinky stretch XZ err ${audit.fingers[4].targetErrXZ}`);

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
  // 3. Thumb sits on the G-string side of the maple neck (-X)
  assert.ok(
    states[0].tipWorld.x < -0.05,
    `expected LH thumb x (${states[0].tipWorld.x.toFixed(3)}) < -0.05 (G-string flank)`,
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
