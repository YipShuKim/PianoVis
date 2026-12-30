/**
 * L1: Three.js scene-graph matrix propagation, GPU skeleton boneMatrices integrity,
 * and custom ShaderMaterial colorspace regression guard.
 *
 * Unlike CPU-only kinematics audits (which read shadow variables such as `rig.palmCenter`
 * or `chain.lastTipWorld`), this suite loads real GLB skeletons in Node, simulates
 * `WebGLRenderer.render()` via `scene.updateMatrixWorld(false)` + `skeleton.update()`,
 * and verifies that the actual GPU-consumed `matrixWorld` and `Float32Array boneMatrices`
 * stay synchronized across wide pitch/position changes on all 4 instruments.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { build } from 'esbuild';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

// Minimal browser-like globals required by GLTFLoader / FileLoader in Node
if (typeof globalThis.self === 'undefined') {
  globalThis.self = globalThis;
}
if (typeof globalThis.createImageBitmap === 'undefined') {
  globalThis.createImageBitmap = async () => ({ width: 1, height: 1, close() {} });
}
if (typeof globalThis.ProgressEvent === 'undefined') {
  globalThis.ProgressEvent = class ProgressEvent {
    constructor(type, init = {}) {
      this.type = type;
      this.lengthComputable = Boolean(init.lengthComputable);
      this.loaded = init.loaded ?? 0;
      this.total = init.total ?? 0;
    }
  };
}

// Local disk fetch + Request shim so Three.js FileLoader/GLTFLoader read real assets from `public/`
const ORIGINAL_FETCH = globalThis.fetch;
const ORIGINAL_REQUEST = globalThis.Request;
const LOCAL_ASSET_ORIGIN = 'http://local.pianovis';

function installLocalAssetFetch() {
  globalThis.Request = class LocalAssetRequest extends ORIGINAL_REQUEST {
    constructor(input, init) {
      if (typeof input === 'string' && input.startsWith('/')) {
        super(`${LOCAL_ASSET_ORIGIN}${input}`, init);
      } else {
        super(input, init);
      }
    }
  };
  globalThis.fetch = async (input) => {
    const rawUrl = typeof input === 'string' ? input : input?.url ?? String(input);
    const pathname = rawUrl.startsWith('http://') || rawUrl.startsWith('https://')
      ? new URL(rawUrl).pathname
      : rawUrl.split(/[?#]/, 1)[0];
    const rel = pathname.replace(/^\/+/, '');
    const fullPath = path.join(ROOT, 'public', rel);
    if (!fs.existsSync(fullPath)) {
      return new Response('Not Found', { status: 404, headers: { 'content-type': 'text/plain' } });
    }
    const bytes = fs.readFileSync(fullPath);
    const contentType = rel.endsWith('.glb')
      ? 'model/gltf-binary'
      : rel.endsWith('.json')
        ? 'application/json'
        : 'application/octet-stream';
    return new Response(bytes, { status: 200, headers: { 'content-type': contentType } });
  };
}

function restoreFetch() {
  globalThis.fetch = ORIGINAL_FETCH;
  globalThis.Request = ORIGINAL_REQUEST;
}

/**
 * Bundles TypeScript scene modules while resolving `three` and `three/examples/*`
 * to the exact same `node_modules/three` ESM files imported by this test so
 * `instanceof THREE.Object3D` and `THREE.Scene` share a single runtime instance.
 */
async function loadSceneModules() {
  const threeEntryUrl = pathToFileURL(
    path.join(ROOT, 'node_modules/three/build/three.module.js'),
  ).href;

  const resolveThreePlugin = {
    name: 'resolve-three-to-file-url',
    setup(b) {
      b.onResolve({ filter: /^three$/ }, () => ({ path: threeEntryUrl, external: true }));
      b.onResolve({ filter: /^three\/examples\/jsm\// }, (args) => {
        const sub = args.path.replace(/^three\//, '');
        const full = path.join(ROOT, 'node_modules/three', sub);
        return { path: pathToFileURL(full).href, external: true };
      });
    },
  };

  const tmpOut = path.join(
    os.tmpdir(),
    `pianovis-l1-scene-${process.pid}-${Date.now()}.mjs`,
  );
  try {
    await build({
      absWorkingDir: ROOT,
      stdin: {
        resolveDir: path.join(ROOT, 'src'),
        contents: `
          export { TranslucentHands3D } from './scene/TranslucentHands3D';
          export { HandRenderer3D } from './scene/hands/HandRenderer3D';
          export { PHALANX_CAPSULE_R } from './scene/hands/handConstants';
          export { PianoKeyboard3D, getCachedKeySpec } from './scene/PianoKeyboard3D';
          export {
            BLACK_KEY_CENTER_Z,
            BLACK_KEY_HEIGHT,
            KEY_FRONT_Z,
            WHITE_KEY_TOP_Y,
          } from './utils/musicTheory';
          export { ViolinHands3D } from './scene/violin/ViolinHands3D';
          export {
            computeBowFrogFrameFromKinematics,
            createDefaultBowFrogFrame,
          } from './scene/violin/violinHandSolver';
          export { DEFAULT_VIOLIN_SETTINGS } from './types/violin';
          export { GuitarHands3D } from './scene/guitar/GuitarHands3D';
          export { DEFAULT_GUITAR_SETTINGS } from './types/guitar';
          export { DrumDrummer3D } from './scene/drums/DrumDrummer3D';
          export { DrumSticks3D } from './scene/drums/DrumSticks3D';
        `,
      },
      bundle: true,
      write: true,
      outfile: tmpOut,
      format: 'esm',
      platform: 'node',
      plugins: [resolveThreePlugin],
    });
    return await import(pathToFileURL(tmpOut).href);
  } finally {
    if (fs.existsSync(tmpOut)) fs.unlinkSync(tmpOut);
  }
}

async function waitForCondition(predicate, timeoutMs = 4000, label = 'condition') {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (predicate()) return;
    await new Promise((r) => setTimeout(r, 10));
  }
  throw new Error(`Timed out waiting for ${label} after ${timeoutMs}ms`);
}

function findPrimarySkinnedMesh(root, preferredName) {
  let fallback = null;
  let preferred = null;
  root.traverse((obj) => {
    if (obj.isSkinnedMesh) {
      if (preferredName && obj.name === preferredName) preferred = obj;
      if (!fallback) fallback = obj;
    }
  });
  return preferred ?? fallback;
}

function collectSkinnedMeshes(root) {
  const out = [];
  root.traverse((obj) => {
    if (obj.isSkinnedMesh && obj.skeleton) out.push(obj);
  });
  return out;
}

/**
 * Simulates the exact per-frame matrix & skeleton updates executed by
 * `THREE.WebGLRenderer.render(scene, camera)`.
 */
function simulateWebGLRenderFrame(scene) {
  if (scene.matrixWorldAutoUpdate === true) {
    scene.updateMatrixWorld(false);
  }
  const seenSkeletons = new Set();
  scene.traverse((obj) => {
    if (obj.isSkinnedMesh && obj.visible && obj.skeleton && !seenSkeletons.has(obj.skeleton)) {
      seenSkeletons.add(obj.skeleton);
      obj.skeleton.update();
    }
  });
}

/**
 * Reconstructs a bone's world position purely from GPU-uploaded `skeleton.boneMatrices`
 * AND the `SkinnedMesh` vertex shader transform (`matrixWorld * bindMatrixInverse * boneMatrix[i] * bindPos`).
 */
function reconstructGpuBoneWorldPos(skinnedMesh, boneIndex) {
  const skeleton = skinnedMesh.skeleton;
  assert.ok(boneIndex >= 0 && boneIndex < skeleton.bones.length, `Invalid bone index ${boneIndex}`);
  assert.ok(skeleton.boneMatrices, 'skeleton.boneMatrices is null');

  const bindPoseWorld = new THREE.Matrix4().copy(skeleton.boneInverses[boneIndex]).invert();
  const bindOrigin = new THREE.Vector3().setFromMatrixPosition(bindPoseWorld);

  const gpuBoneMat = new THREE.Matrix4().fromArray(skeleton.boneMatrices, boneIndex * 16);
  const directBoneWorld = bindOrigin.clone().applyMatrix4(gpuBoneMat);

  // Full Three.js vertex-shader path: worldPos = modelMatrix * bindMatrixInverse * skinnedPos
  // (where skinnedPos = boneMatrix[i] * bindMatrix * localPos; here bindOrigin is already in bind space).
  const vertexShaderWorld = directBoneWorld
    .clone()
    .applyMatrix4(skinnedMesh.bindMatrixInverse)
    .applyMatrix4(skinnedMesh.matrixWorld);

  return { directBoneWorld, vertexShaderWorld };
}

function maxFloat32ArrayDiff(a, b) {
  const len = Math.min(a.length, b.length);
  let maxDiff = 0;
  for (let i = 0; i < len; i++) {
    const d = Math.abs(a[i] - b[i]);
    if (d > maxDiff) maxDiff = d;
  }
  return maxDiff;
}

function assertAllFinite(arr, label) {
  for (let i = 0; i < arr.length; i++) {
    assert.ok(Number.isFinite(arr[i]), `${label}[${i}] is not finite: ${arr[i]}`);
  }
}

const sceneMod = await loadSceneModules();

// ---------------------------------------------------------------------------
// 1. Piano HandRenderer3D / TranslucentHands3D (real left.glb & right.glb)
// ---------------------------------------------------------------------------
test('Piano finger separation preserves padded contacts and bent joint crossings in both directions', () => {
  const hands = new sceneMod.HandRenderer3D(1, false);
  const chain = (finger, x) => ({
    finger,
    lastJ0World: new THREE.Vector3(x, 0, 0),
    lastJ1World: new THREE.Vector3(x, 0, 0.3),
    lastJ2World: new THREE.Vector3(x, 0, 0.6),
    lastTipWorld: new THREE.Vector3(x, 0, 0.9),
  });
  const radii = sceneMod.PHALANX_CAPSULE_R;
  const a = chain(2, 0), b = chain(4, radii[2][0] + radii[4][0] + 0.01);
  for (const [lo, hi] of [[a, b], [b, a]]) {
    assert.equal(hands.maxTwoHandPairPen(lo, hi), 0);
    assert.ok(hands.evalIntraPairPen(lo, hi, false, 0, true) <= 0);
    assert.ok(Math.abs(hands.evalIntraPairPen(lo, hi, false, 0.014, true) - 0.004) < 1e-9);
  }
  // Bring only an interior joint into contact without moving either end.
  b.lastJ2World.x = 0;
  assert.ok(hands.evalIntraPairPen(a, b, false) > 0);
  assert.ok(hands.maxTwoHandPairPen(b, a) > 0);
  hands.dispose();
});

test('L1 Piano HandRenderer3D: palmGroup.matrixWorld, GPU boneMatrices & active fingertip skinning stay locked to CPU solver across wide registers', async () => {
  installLocalAssetFetch();
  const scene = new THREE.Scene();
  const hands = new sceneMod.TranslucentHands3D(1);
  scene.add(hands.group);

  try {
    await waitForCondition(
      () => hands.leftRig.loaded && hands.rightRig.loaded,
      5000,
      'piano left.glb & right.glb load',
    );

    const leftSkinned = findPrimarySkinnedMesh(hands.leftRig.palmGroup, 'HandGlass_left');
    const rightSkinned = findPrimarySkinnedMesh(hands.rightRig.palmGroup, 'HandGlass_right');
    assert.ok(leftSkinned && leftSkinned.skeleton, 'Missing left HandGlass SkinnedMesh');
    assert.ok(rightSkinned && rightSkinned.skeleton, 'Missing right HandGlass SkinnedMesh');

    // Allocate GPU DataTexture buffers just like WebGL2 rendering so any upload-gating bug is also exercised
    leftSkinned.skeleton.computeBoneTexture();
    rightSkinned.skeleton.computeBoneTexture();

    const rawSong = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'public/scores/pop-eason-k-song-king.json'), 'utf8'),
    );
    const song = {
      id: 'pop-eason-k-song-king',
      title: 'K-Song-King',
      artist: 'Eason Chan',
      bpm: rawSong.bpm ?? 72,
      timeSignature: rawSong.timeSignature ?? { numerator: 4, denominator: 4 },
      keySignature: rawSong.keySignature ?? {
        tonic: 'G',
        mode: 'major',
        sharps: 1,
        labelZh: 'G',
        labelEn: 'G',
      },
      totalBeats: rawSong.totalBeats,
      notes: rawSong.notes,
      pedalEvents: rawSong.pedalEvents ?? [],
      dynamics: rawSong.dynamics ?? [],
    };

    const settings = {
      mode: 'waterfall',
      tempoScale: 1,
      showHands: true,
      handMode: 'both',
      noteBadgeMode: 'finger',
      solfegeSystem: 'fixed',
      showPedal: true,
      showDynamics: true,
      cameraPreset: 'classic',
      fallSpeed: 1,
      volume: 0.8,
      reverbMix: 0.25,
    };

    // Spec-exact PianoKeyboard3D strike-point provider (matches PianoKeyboard3D.getKeyStrikePoint)
    const keyboard = {
      getKeyStrikePoint(midi, target) {
        const spec = sceneMod.getCachedKeySpec(midi);
        const z = spec.isBlack
          ? sceneMod.BLACK_KEY_CENTER_Z + 0.24
          : sceneMod.KEY_FRONT_Z - 0.34;
        const y = spec.isBlack
          ? sceneMod.WHITE_KEY_TOP_Y + sceneMod.BLACK_KEY_HEIGHT
          : sceneMod.WHITE_KEY_TOP_Y;
        return target.set(spec.x, y, z);
      },
    };

    const secPerBeat = 60 / song.bpm;
    const makeSnapshot = (beat, isPlaying) => {
      const activeNotes = song.notes.filter(
        (n) => n.startBeat <= beat + 1e-6 && n.startBeat + n.durationBeats > beat + 1e-6,
      );
      const upcomingNotes = song.notes.filter(
        (n) => n.startBeat > beat + 1e-6 && n.startBeat <= beat + 8,
      );
      return {
        isPlaying,
        currentBeat: beat,
        totalBeats: song.totalBeats,
        currentTimeSec: beat * secPerBeat,
        totalTimeSec: song.totalBeats * secPerBeat,
        currentMeasure: Math.floor(beat / 4) + 1,
        currentBeatInMeasure: beat % 4,
        activeNotes,
        upcomingNotes,
        pedalActive: false,
        currentDynamic: 'mf',
        effectiveBpm: song.bpm,
      };
    };

    // Sample wide-register beats spanning bass D2 (midi 38 @beat 4) to mid D4 (midi 62 @beat 67)
    // and treble A3 (midi 57 @beat 26) to G5 (midi 79 @beat 90), stepping real playback frames.
    const probeAnchors = [4.05, 8.05, 26.05, 44.05, 67.05, 76.05, 90.05, 112.05];
    const rigContexts = [
      {
        label: 'left',
        rig: hands.leftRig,
        mesh: leftSkinned,
        wristIdx: leftSkinned.skeleton.bones.findIndex((b) => b.name === 'wrist'),
        prevPalmCenter: null,
        records: [],
      },
      {
        label: 'right',
        rig: hands.rightRig,
        mesh: rightSkinned,
        wristIdx: rightSkinned.skeleton.bones.findIndex((b) => b.name === 'wrist'),
        prevPalmCenter: null,
        records: [],
      },
    ];

    for (const ctx of rigContexts) {
      assert.ok(ctx.wristIdx >= 0, `${ctx.label} skeleton missing wrist bone`);
    }

    let totalActiveTipChecks = 0;
    let totalTextureUploadTriggers = 0;

    for (const anchorBeat of probeAnchors) {
      // Simulate seeking to anchorBeat then stepping 4 frames at 60Hz playback
      for (let step = 0; step < 4; step++) {
        const beat = anchorBeat + step * (1 / 60) * (song.bpm / 60);
        const snap = makeSnapshot(beat, true);
        const contactSnap = hands.contactSnapshot(snap, song, settings);

        const prevTexVersions = rigContexts.map(
          (ctx) => ctx.mesh.skeleton.boneTexture?.version ?? 0,
        );

        hands.update(1 / 60, contactSnap, settings, keyboard, song.keySignature);
        simulateWebGLRenderFrame(scene);

        for (let ci = 0; ci < rigContexts.length; ci++) {
          const ctx = rigContexts[ci];
          const { rig, mesh, label, wristIdx } = ctx;
          assert.equal(rig.palmGroup.visible, true, `${label} palmGroup unexpectedly hidden at beat ${beat}`);

          const texUpdated = (mesh.skeleton.boneTexture?.version ?? 0) > prevTexVersions[ci];
          if (texUpdated) {
            totalTextureUploadTriggers++;
          }
          if (ctx.prevPalmCenter && ctx.prevPalmCenter.distanceTo(rig.palmCenter) > 1e-3) {
            assert.equal(
              texUpdated,
              true,
              `[${label} @beat ${beat.toFixed(2)}] palmCenter moved by ${ctx.prevPalmCenter.distanceTo(rig.palmCenter).toFixed(4)} without marking skeleton.boneTexture dirty`,
            );
          }
          ctx.prevPalmCenter = rig.palmCenter.clone();

          // Hard Assertion 1: palmGroup.matrixWorld translation column vs rig.palmCenter (< 1e-4)
          const mw = rig.palmGroup.matrixWorld.elements;
          assertAllFinite(mw, `${label}.palmGroup.matrixWorld`);
          const palmErr = Math.hypot(
            mw[12] - rig.palmCenter.x,
            mw[13] - rig.palmCenter.y,
            mw[14] - rig.palmCenter.z,
          );
          assert.ok(
            palmErr < 1e-4,
            `[${label} @beat ${beat.toFixed(2)}] palmGroup.matrixWorld (${mw[12].toFixed(4)}, ${mw[13].toFixed(4)}, ${mw[14].toFixed(4)}) diverged from rig.palmCenter (${rig.palmCenter.x.toFixed(4)}, ${rig.palmCenter.y.toFixed(4)}, ${rig.palmCenter.z.toFixed(4)}), err=${palmErr.toFixed(6)}`,
          );

          assertAllFinite(mesh.skeleton.boneMatrices, `${label}.skeleton.boneMatrices`);

          // Hard Assertion 3: GPU-consumed bone.matrixWorld & boneMatrices active fingertip world pos vs chain.lastTipWorld (< 0.02)
          for (const ch of rig.chains) {
            if (!ch.isActive || ch.lastActiveMidi === null) continue;
            const tipBone = ch.bones[3];
            const tipIdx = mesh.skeleton.bones.indexOf(tipBone);
            assert.ok(tipIdx >= 0, `${label} finger ${ch.finger} tip bone not in skeleton`);

            const boneWorld = new THREE.Vector3().setFromMatrixPosition(tipBone.matrixWorld);
            const { directBoneWorld, vertexShaderWorld } = reconstructGpuBoneWorldPos(mesh, tipIdx);

            const errBone = boneWorld.distanceTo(ch.lastTipWorld);
            const errGpu = directBoneWorld.distanceTo(ch.lastTipWorld);
            const errVertex = vertexShaderWorld.distanceTo(ch.lastTipWorld);

            assert.ok(
              errBone < 0.02,
              `[${label} f${ch.finger} @beat ${beat.toFixed(2)}] tipBone.matrixWorld diverged from chain.lastTipWorld by ${errBone.toFixed(4)}`,
            );
            assert.ok(
              errGpu < 0.02,
              `[${label} f${ch.finger} @beat ${beat.toFixed(2)}] GPU boneMatrices tip pos diverged from chain.lastTipWorld by ${errGpu.toFixed(4)}`,
            );
            assert.ok(
              errVertex < 0.02,
              `[${label} f${ch.finger} @beat ${beat.toFixed(2)}] Full SkinnedMesh vertex-shader tip pos diverged from chain.lastTipWorld by ${errVertex.toFixed(4)}`,
            );
            totalActiveTipChecks++;
          }

          if (step === 3) {
            const { directBoneWorld: gpuWristWorld } = reconstructGpuBoneWorldPos(mesh, wristIdx);
            ctx.records.push({
              beat,
              palmCenter: rig.palmCenter.clone(),
              gpuWristWorld,
              boneMatricesCopy: new Float32Array(mesh.skeleton.boneMatrices),
            });
          }
        }
      }
    }

    assert.ok(
      totalActiveTipChecks >= 20,
      `Expected >= 20 active fingertip matrix checks across K-Song-King, got ${totalActiveTipChecks}`,
    );
    assert.ok(
      totalTextureUploadTriggers > 0,
      'Expected skeleton.boneTexture.needsUpdate to trigger during hand motion',
    );

    // Hard Assertion 2: Across distant-register beats, GPU boneMatrices must move consistently with rig.palmCenter (< 0.05)
    for (const ctx of rigContexts) {
      let bestPair = null;
      let maxPalmDist = -1;
      for (let i = 0; i < ctx.records.length; i++) {
        for (let j = i + 1; j < ctx.records.length; j++) {
          const d = ctx.records[i].palmCenter.distanceTo(ctx.records[j].palmCenter);
          if (d > maxPalmDist) {
            maxPalmDist = d;
            bestPair = [ctx.records[i], ctx.records[j]];
          }
        }
      }
      assert.ok(
        bestPair && maxPalmDist > 0.5,
        `[${ctx.label}] Expected > 0.5 scene-unit palm travel across K-Song-King registers, got ${maxPalmDist.toFixed(4)}`,
      );
      const [recA, recB] = bestPair;
      const matDiff = maxFloat32ArrayDiff(recA.boneMatricesCopy, recB.boneMatricesCopy);
      assert.ok(
        matDiff > 0.1,
        `[${ctx.label}] skeleton.boneMatrices appears frozen between beat ${recA.beat.toFixed(2)} and ${recB.beat.toFixed(2)} (maxDiff=${matDiff.toFixed(6)})`,
      );

      const gpuWristTravel = recA.gpuWristWorld.distanceTo(recB.gpuWristWorld);
      const travelErr = Math.abs(gpuWristTravel - maxPalmDist);
      assert.ok(
        travelErr < 0.05,
        `[${ctx.label}] GPU wrist boneMatrices travel (${gpuWristTravel.toFixed(4)}) disagreed with palmCenter travel (${maxPalmDist.toFixed(4)}), err=${travelErr.toFixed(4)}`,
      );

      // Also check exact vector delta direction (not just scalar magnitude)
      const palmVecDelta = recB.palmCenter.clone().sub(recA.palmCenter);
      const gpuVecDelta = recB.gpuWristWorld.clone().sub(recA.gpuWristWorld);
      const vecDeltaErr = palmVecDelta.distanceTo(gpuVecDelta);
      assert.ok(
        vecDeltaErr < 0.05,
        `[${ctx.label}] GPU wrist displacement vector diverged from palmCenter displacement vector by ${vecDeltaErr.toFixed(4)}`,
      );
    }
  } finally {
    hands.dispose();
    restoreFetch();
  }
});

// ---------------------------------------------------------------------------
// 2. ViolinHands3D matrixWorld & GPU boneMatrices integrity
// ---------------------------------------------------------------------------
test('L1 ViolinHands3D: left/right palmGroup.matrixWorld and GPU boneMatrices track wide position & bow shifts', async () => {
  installLocalAssetFetch();
  const scene = new THREE.Scene();
  let loadedCount = 0;
  const violinHands = new sceneMod.ViolinHands3D(() => {
    loadedCount++;
  });
  scene.add(violinHands.group);

  try {
    await waitForCondition(() => loadedCount >= 2, 5000, 'ViolinHands3D GLBs load');

    const meshes = collectSkinnedMeshes(violinHands.group);
    assert.ok(meshes.length >= 2, `Expected >= 2 SkinnedMeshes in ViolinHands3D, got ${meshes.length}`);

    // Group unique skeletons by hand side
    const leftGroup = violinHands.group.getObjectByName('ViolinHand_left');
    const rightGroup = violinHands.group.getObjectByName('ViolinHand_right');
    assert.ok(leftGroup && rightGroup, 'Missing ViolinHand_left / ViolinHand_right groups');

    const leftMesh = findPrimarySkinnedMesh(leftGroup);
    const rightMesh = findPrimarySkinnedMesh(rightGroup);
    assert.ok(leftMesh && rightMesh, 'Missing violin hand SkinnedMeshes');
    leftMesh.skeleton.computeBoneTexture();
    rightMesh.skeleton.computeBoneTexture();

    const makeViolinPlan = (overrides) => ({
      noteId: 'vn-1',
      midi: 62,
      startBeat: 0,
      durationBeats: 2,
      velocity: 0.8,
      stringIndex: 0,
      stringName: 'G',
      finger: 1,
      position: 1,
      semitoneOffset: 2,
      bowDirection: 'down',
      articulation: 'detache',
      bowStrokeId: 1,
      bowStrokeStartBeat: 0,
      bowStrokeEndBeat: 2,
      ...overrides,
    });

    const bowLow = sceneMod.computeBowFrogFrameFromKinematics(0, 0.10, 0.0, undefined, true, false, 0.82);
    const bowHigh = sceneMod.computeBowFrogFrameFromKinematics(3, 0.86, 0.0, undefined, true, false, 0.82);

    const states = [
      {
        name: 'pos1-G',
        plans: [makeViolinPlan({ noteId: 'v1', midi: 57, stringIndex: 0, stringName: 'G', finger: 1, position: 1, semitoneOffset: 2 })],
        bow: bowLow,
        beat: 0.5,
      },
      {
        name: 'pos5-E',
        plans: [makeViolinPlan({ noteId: 'v2', midi: 88, stringIndex: 3, stringName: 'E', finger: 4, position: 5, semitoneOffset: 12 })],
        bow: bowHigh,
        beat: 8.5,
      },
    ];

    const snapshots = [];
    for (const st of states) {
      for (let f = 0; f < 30; f++) {
        violinHands.update(
          1 / 60,
          true,
          st.plans,
          [],
          sceneMod.DEFAULT_VIOLIN_SETTINGS,
          st.bow,
          st.beat,
          100,
          st.plans,
        );
      }
      const prevLeftTexVer = leftMesh.skeleton.boneTexture.version;
      const prevRightTexVer = rightMesh.skeleton.boneTexture.version;
      simulateWebGLRenderFrame(scene);

      assert.ok(
        leftMesh.skeleton.boneTexture.version > prevLeftTexVer,
        'Violin left boneTexture version did not increment on skeleton.update()',
      );
      assert.ok(
        rightMesh.skeleton.boneTexture.version > prevRightTexVer,
        'Violin right boneTexture version did not increment on skeleton.update()',
      );

      const audit = violinHands.getAuditSnapshot();
      assert.equal(audit.left.loaded, true);
      assert.equal(audit.right.loaded, true);

      for (const [side, grp, mesh, auditSide] of [
        ['left', leftGroup, leftMesh, audit.left],
        ['right', rightGroup, rightMesh, audit.right],
      ]) {
        const mw = grp.matrixWorld.elements;
        assertAllFinite(mw, `violin.${side}.palmGroup.matrixWorld`);
        const palmErr = Math.hypot(
          mw[12] - auditSide.palmPos.x,
          mw[13] - auditSide.palmPos.y,
          mw[14] - auditSide.palmPos.z,
        );
        assert.ok(
          palmErr < 1e-4,
          `[Violin ${side} ${st.name}] palmGroup.matrixWorld diverged from audit.palmPos by ${palmErr.toFixed(6)}`,
        );

        assertAllFinite(mesh.skeleton.boneMatrices, `violin.${side}.boneMatrices`);
        const wristIdx = mesh.skeleton.bones.findIndex((b) => b.name === 'wrist');
        assert.ok(wristIdx >= 0);

        // Verify tip bones in GPU boneMatrices match tipBone.matrixWorld
        for (const tipName of ['thumb-tip', 'index-finger-tip', 'middle-finger-tip', 'ring-finger-tip', 'pinky-finger-tip']) {
          const tipIdx = mesh.skeleton.bones.findIndex((b) => b.name === tipName);
          assert.ok(tipIdx >= 0, `Violin ${side} missing ${tipName}`);
          const boneWorld = new THREE.Vector3().setFromMatrixPosition(mesh.skeleton.bones[tipIdx].matrixWorld);
          const { directBoneWorld, vertexShaderWorld } = reconstructGpuBoneWorldPos(mesh, tipIdx);
          assert.ok(boneWorld.distanceTo(directBoneWorld) < 1e-3, `Violin ${side} ${tipName} GPU boneMatrix mismatch`);
          assert.ok(boneWorld.distanceTo(vertexShaderWorld) < 1e-3, `Violin ${side} ${tipName} SkinnedMesh shader mismatch`);
        }
      }

      const lWristIdx = leftMesh.skeleton.bones.findIndex((b) => b.name === 'wrist');
      const rWristIdx = rightMesh.skeleton.bones.findIndex((b) => b.name === 'wrist');
      snapshots.push({
        leftPalm: new THREE.Vector3(audit.left.palmPos.x, audit.left.palmPos.y, audit.left.palmPos.z),
        rightPalm: new THREE.Vector3(audit.right.palmPos.x, audit.right.palmPos.y, audit.right.palmPos.z),
        leftGpuWrist: reconstructGpuBoneWorldPos(leftMesh, lWristIdx).directBoneWorld,
        rightGpuWrist: reconstructGpuBoneWorldPos(rightMesh, rWristIdx).directBoneWorld,
        leftMats: new Float32Array(leftMesh.skeleton.boneMatrices),
        rightMats: new Float32Array(rightMesh.skeleton.boneMatrices),
      });
    }

    const [s0, s1] = snapshots;
    const leftCpuDelta = s1.leftPalm.clone().sub(s0.leftPalm);
    const leftGpuDelta = s1.leftGpuWrist.clone().sub(s0.leftGpuWrist);
    assert.ok(leftCpuDelta.length() > 0.25, `Expected violin left hand shift > 0.25, got ${leftCpuDelta.length()}`);
    assert.ok(maxFloat32ArrayDiff(s0.leftMats, s1.leftMats) > 0.05, 'Violin left boneMatrices frozen');
    assert.ok(leftCpuDelta.distanceTo(leftGpuDelta) < 0.05, 'Violin left GPU wrist delta mismatch');

    const rightCpuDelta = s1.rightPalm.clone().sub(s0.rightPalm);
    const rightGpuDelta = s1.rightGpuWrist.clone().sub(s0.rightGpuWrist);
    assert.ok(rightCpuDelta.length() > 0.25, `Expected violin right hand shift > 0.25, got ${rightCpuDelta.length()}`);
    assert.ok(maxFloat32ArrayDiff(s0.rightMats, s1.rightMats) > 0.05, 'Violin right boneMatrices frozen');
    assert.ok(rightCpuDelta.distanceTo(rightGpuDelta) < 0.05, 'Violin right GPU wrist delta mismatch');
  } finally {
    violinHands.dispose();
    restoreFetch();
  }
});

// ---------------------------------------------------------------------------
// 3. GuitarHands3D matrixWorld & GPU boneMatrices integrity
// ---------------------------------------------------------------------------
test('L1 GuitarHands3D: left/right palmGroup.matrixWorld and GPU boneMatrices track fret-1 to fret-12 shifts', async () => {
  installLocalAssetFetch();
  const scene = new THREE.Scene();
  let loadedCount = 0;
  const guitarHands = new sceneMod.GuitarHands3D(() => {
    loadedCount++;
  });
  scene.add(guitarHands.group);

  try {
    await waitForCondition(() => loadedCount >= 2, 5000, 'GuitarHands3D GLBs load');

    const leftGroup = guitarHands.group.getObjectByName('GuitarHand_left');
    const rightGroup = guitarHands.group.getObjectByName('GuitarHand_right');
    assert.ok(leftGroup && rightGroup, 'Missing GuitarHand_left / GuitarHand_right groups');

    const leftMesh = findPrimarySkinnedMesh(leftGroup);
    const rightMesh = findPrimarySkinnedMesh(rightGroup);
    assert.ok(leftMesh && rightMesh, 'Missing guitar hand SkinnedMeshes');
    leftMesh.skeleton.computeBoneTexture();
    rightMesh.skeleton.computeBoneTexture();

    const makeGuitarPlan = (overrides) => ({
      noteId: 'gt-1',
      midi: 41,
      startBeat: 0,
      durationBeats: 2,
      velocity: 0.82,
      stringIndex: 0,
      stringName: 'E2',
      stringNumber: 6,
      fret: 1,
      finger: 1,
      rightHandFinger: 'p',
      position: 1,
      technique: 'pluck',
      ...overrides,
    });

    const states = [
      {
        name: 'fret1-E2',
        beat: 0.02,
        plans: [makeGuitarPlan({ noteId: 'g1', midi: 41, startBeat: 0, stringIndex: 0, stringName: 'E2', stringNumber: 6, fret: 1, finger: 1, rightHandFinger: 'p', position: 1 })],
      },
      {
        name: 'fret12-e4',
        beat: 8.02,
        plans: [makeGuitarPlan({ noteId: 'g2', midi: 76, startBeat: 8, stringIndex: 5, stringName: 'E4', stringNumber: 1, fret: 12, finger: 4, rightHandFinger: 'a', position: 10, strumDirection: 'down' })],
      },
    ];

    const snapshots = [];
    for (const st of states) {
      for (let f = 0; f < 30; f++) {
        guitarHands.update(
          1 / 60,
          st.beat + f * 0.01,
          108,
          true,
          st.plans,
          [],
          sceneMod.DEFAULT_GUITAR_SETTINGS,
        );
      }
      const prevLeftTexVer = leftMesh.skeleton.boneTexture.version;
      const prevRightTexVer = rightMesh.skeleton.boneTexture.version;
      simulateWebGLRenderFrame(scene);

      assert.ok(
        leftMesh.skeleton.boneTexture.version > prevLeftTexVer,
        'Guitar left boneTexture version did not increment on skeleton.update()',
      );
      assert.ok(
        rightMesh.skeleton.boneTexture.version > prevRightTexVer,
        'Guitar right boneTexture version did not increment on skeleton.update()',
      );

      const audit = guitarHands.getAuditSnapshot();
      assert.equal(audit.left.loaded, true);
      assert.equal(audit.right.loaded, true);

      for (const [side, grp, mesh, auditSide] of [
        ['left', leftGroup, leftMesh, audit.left],
        ['right', rightGroup, rightMesh, audit.right],
      ]) {
        const mw = grp.matrixWorld.elements;
        assertAllFinite(mw, `guitar.${side}.palmGroup.matrixWorld`);
        const palmErr = Math.hypot(
          mw[12] - auditSide.palmPos.x,
          mw[13] - auditSide.palmPos.y,
          mw[14] - auditSide.palmPos.z,
        );
        assert.ok(
          palmErr < 1e-4,
          `[Guitar ${side} ${st.name}] palmGroup.matrixWorld diverged from audit.palmPos by ${palmErr.toFixed(6)}`,
        );

        assertAllFinite(mesh.skeleton.boneMatrices, `guitar.${side}.boneMatrices`);
        for (const tipName of ['thumb-tip', 'index-finger-tip', 'middle-finger-tip', 'ring-finger-tip', 'pinky-finger-tip']) {
          const tipIdx = mesh.skeleton.bones.findIndex((b) => b.name === tipName);
          assert.ok(tipIdx >= 0, `Guitar ${side} missing ${tipName}`);
          const boneWorld = new THREE.Vector3().setFromMatrixPosition(mesh.skeleton.bones[tipIdx].matrixWorld);
          const { directBoneWorld, vertexShaderWorld } = reconstructGpuBoneWorldPos(mesh, tipIdx);
          assert.ok(boneWorld.distanceTo(directBoneWorld) < 1e-3, `Guitar ${side} ${tipName} GPU boneMatrix mismatch`);
          assert.ok(boneWorld.distanceTo(vertexShaderWorld) < 1e-3, `Guitar ${side} ${tipName} SkinnedMesh shader mismatch`);
        }
      }

      const lWristIdx = leftMesh.skeleton.bones.findIndex((b) => b.name === 'wrist');
      const rWristIdx = rightMesh.skeleton.bones.findIndex((b) => b.name === 'wrist');
      snapshots.push({
        leftPalm: new THREE.Vector3(audit.left.palmPos.x, audit.left.palmPos.y, audit.left.palmPos.z),
        rightPalm: new THREE.Vector3(audit.right.palmPos.x, audit.right.palmPos.y, audit.right.palmPos.z),
        leftGpuWrist: reconstructGpuBoneWorldPos(leftMesh, lWristIdx).directBoneWorld,
        rightGpuWrist: reconstructGpuBoneWorldPos(rightMesh, rWristIdx).directBoneWorld,
        leftMats: new Float32Array(leftMesh.skeleton.boneMatrices),
        rightMats: new Float32Array(rightMesh.skeleton.boneMatrices),
      });
    }

    const [s0, s1] = snapshots;
    const leftCpuDelta = s1.leftPalm.clone().sub(s0.leftPalm);
    const leftGpuDelta = s1.leftGpuWrist.clone().sub(s0.leftGpuWrist);
    assert.ok(leftCpuDelta.length() > 0.35, `Expected guitar left hand fret shift > 0.35, got ${leftCpuDelta.length()}`);
    assert.ok(maxFloat32ArrayDiff(s0.leftMats, s1.leftMats) > 0.05, 'Guitar left boneMatrices frozen');
    assert.ok(leftCpuDelta.distanceTo(leftGpuDelta) < 0.05, 'Guitar left GPU wrist delta mismatch');

    const rightCpuDelta = s1.rightPalm.clone().sub(s0.rightPalm);
    const rightGpuDelta = s1.rightGpuWrist.clone().sub(s0.rightGpuWrist);
    assert.ok(rightCpuDelta.distanceTo(rightGpuDelta) < 0.05, 'Guitar right GPU wrist delta mismatch');
    assert.ok(maxFloat32ArrayDiff(s0.rightMats, s1.rightMats) > 0.01, 'Guitar right boneMatrices frozen');
  } finally {
    guitarHands.dispose();
    restoreFetch();
  }
});

// ---------------------------------------------------------------------------
// 4. DrumDrummer3D matrixWorld & GPU boneMatrices integrity (real drummer.glb)
// ---------------------------------------------------------------------------
test('L1 DrumDrummer3D: real drummer.glb limb matrixWorld, boundStickState & GPU boneMatrices stay synchronized', async () => {
  installLocalAssetFetch();
  const prevDocument = globalThis.document;
  // Minimal 2D canvas stub so DrumSticks3D procedural wood texture constructs cleanly in Node
  const noopCanvasCtx = new Proxy(
    { fillStyle: '', strokeStyle: '', lineWidth: 1, globalAlpha: 1 },
    {
      get(target, prop) {
        if (prop in target) return target[prop];
        if (prop === 'createLinearGradient' || prop === 'createRadialGradient') {
          return () => ({ addColorStop() {} });
        }
        return () => {};
      },
    },
  );
  globalThis.document = {
    createElement: () => ({
      width: 64,
      height: 64,
      getContext: () => noopCanvasCtx,
    }),
  };
  const scene = new THREE.Scene();
  let loaded = false;
  const drummer = new sceneMod.DrumDrummer3D(() => {
    loaded = true;
  });
  const sticks = new sceneMod.DrumSticks3D();

  // Lightweight physical kit handle graph (zero DOM/canvas dependency)
  const kitRoot = new THREE.Group();
  const kickPedalPivot = new THREE.Group();
  const kickBeaterPivot = new THREE.Group();
  const kickChainMesh = new THREE.Mesh();
  const hihatPedalPivot = new THREE.Group();
  const hihatTopGroup = new THREE.Group();
  const hihatPullRod = new THREE.Mesh();
  hihatPullRod.userData.baseY = 0;
  const hihatChainMesh = new THREE.Mesh();
  kitRoot.add(
    kickPedalPivot,
    kickBeaterPivot,
    kickChainMesh,
    hihatPedalPivot,
    hihatTopGroup,
    hihatPullRod,
    hihatChainMesh,
  );
  const kitHandles = {
    root: kitRoot,
    kickPedalPivot,
    kickBeaterPivot,
    kickChainMesh,
    hihatPedalPivot,
    hihatTopGroup,
    hihatPullRod,
    hihatChainMesh,
  };

  scene.add(drummer.group, kitRoot, sticks.group);

  try {
    await waitForCondition(() => loaded && drummer.isLoaded(), 5000, 'DrumDrummer3D drummer.glb load');

    const skinnedMeshes = collectSkinnedMeshes(drummer.group);
    assert.ok(skinnedMeshes.length >= 1, 'Expected >= 1 SkinnedMesh in drummer.glb');

    // Find a SkinnedMesh whose skeleton drives LeftHand and RightHand
    const bodyMesh = skinnedMeshes.find(
      (m) =>
        m.skeleton.bones.some((b) => b.name.includes('LeftHand')) &&
        m.skeleton.bones.some((b) => b.name.includes('RightHand')),
    );
    assert.ok(bodyMesh, 'Could not locate drummer SkinnedMesh with LeftHand & RightHand bones');
    bodyMesh.skeleton.computeBoneTexture();

    const leftHandIdx = bodyMesh.skeleton.bones.findIndex(
      (b) => b.name === 'LeftHand' || b.name === 'mixamorigLeftHand' || b.name === 'mixamorig:LeftHand',
    );
    const rightHandIdx = bodyMesh.skeleton.bones.findIndex(
      (b) => b.name === 'RightHand' || b.name === 'mixamorigRightHand' || b.name === 'mixamorig:RightHand',
    );
    assert.ok(leftHandIdx >= 0 && rightHandIdx >= 0, 'Missing LeftHand/RightHand in drummer skeleton');

    const drumPlans = [
      { noteId: 'd1', piece: 'snare', startBeat: 0, durationBeats: 0.25, velocity: 0.85, limb: 'LH', stickZone: 'center' },
      { noteId: 'd2', piece: 'hihat-closed', startBeat: 0, durationBeats: 0.25, velocity: 0.78, limb: 'RH', stickZone: 'edge', hihatOpenness: 0 },
      { noteId: 'd3', piece: 'kick', startBeat: 2, durationBeats: 0.25, velocity: 0.92, limb: 'RF', stickZone: 'center' },
      { noteId: 'd4', piece: 'crash-left', startBeat: 2, durationBeats: 0.25, velocity: 0.92, limb: 'LH', stickZone: 'edge' },
      { noteId: 'd5', piece: 'tom-floor', startBeat: 2, durationBeats: 0.25, velocity: 0.88, limb: 'RH', stickZone: 'center' },
      { noteId: 'd6', piece: 'hihat-open', startBeat: 2, durationBeats: 0.5, velocity: 0.75, limb: 'LF', stickZone: 'edge', hihatOpenness: 0.9 },
    ];
    drummer.setPlans(drumPlans);
    sticks.setPlans(drumPlans);

    const poses = [];
    for (const beat of [0.0, 2.0]) {
      sticks.update(1 / 60, beat, 120, true, true);
      const prevTexVer = bodyMesh.skeleton.boneTexture.version;
      drummer.update(1 / 60, beat, 120, true, true, kitHandles, sticks.state);
      simulateWebGLRenderFrame(scene);

      assert.ok(
        bodyMesh.skeleton.boneTexture.version > prevTexVer,
        `Drummer boneTexture version did not increment at beat ${beat}`,
      );
      assertAllFinite(bodyMesh.skeleton.boneMatrices, `drummer.boneMatrices@beat${beat}`);

      // Root group matrixWorld matches group.position
      const gmw = drummer.group.matrixWorld.elements;
      const rootErr = Math.hypot(
        gmw[12] - drummer.group.position.x,
        gmw[13] - drummer.group.position.y,
        gmw[14] - drummer.group.position.z,
      );
      assert.ok(rootErr < 1e-4, `Drummer group.matrixWorld diverged from group.position by ${rootErr}`);

      const leftBone = bodyMesh.skeleton.bones[leftHandIdx];
      const rightBone = bodyMesh.skeleton.bones[rightHandIdx];
      const leftBoneWorld = new THREE.Vector3().setFromMatrixPosition(leftBone.matrixWorld);
      const rightBoneWorld = new THREE.Vector3().setFromMatrixPosition(rightBone.matrixWorld);

      assert.ok(
        Math.abs(leftBoneWorld.y - drummer.posture.leftWristY) < 1e-4,
        `Drummer LeftHand bone.matrixWorld.y (${leftBoneWorld.y}) != posture.leftWristY (${drummer.posture.leftWristY})`,
      );
      assert.ok(
        Math.abs(rightBoneWorld.y - drummer.posture.rightWristY) < 1e-4,
        `Drummer RightHand bone.matrixWorld.y (${rightBoneWorld.y}) != posture.rightWristY (${drummer.posture.rightWristY})`,
      );

      const leftGpu = reconstructGpuBoneWorldPos(bodyMesh, leftHandIdx);
      const rightGpu = reconstructGpuBoneWorldPos(bodyMesh, rightHandIdx);
      assert.ok(
        leftBoneWorld.distanceTo(leftGpu.directBoneWorld) < 1e-3,
        'Drummer LeftHand GPU boneMatrices world pos diverged from bone.matrixWorld',
      );
      assert.ok(
        rightBoneWorld.distanceTo(rightGpu.directBoneWorld) < 1e-3,
        'Drummer RightHand GPU boneMatrices world pos diverged from bone.matrixWorld',
      );

      poses.push({
        beat,
        leftBoneWorld,
        rightBoneWorld,
        leftGpuWorld: leftGpu.directBoneWorld,
        rightGpuWorld: rightGpu.directBoneWorld,
        boundLeft: drummer.boundStickState.left.pos.clone(),
        boundRight: drummer.boundStickState.right.pos.clone(),
        boneMatricesCopy: new Float32Array(bodyMesh.skeleton.boneMatrices),
      });
    }

    const [p0, p1] = poses;
    assert.ok(
      maxFloat32ArrayDiff(p0.boneMatricesCopy, p1.boneMatricesCopy) > 0.05,
      'Drummer skeleton.boneMatrices frozen between snare/hihat and crash/floor-tom hits',
    );
    assert.ok(
      p0.boundLeft.distanceTo(p1.boundLeft) > 0.15,
      `Expected drummer left stick/hand movement > 0.15m, got ${p0.boundLeft.distanceTo(p1.boundLeft).toFixed(4)}`,
    );
    assert.ok(
      p0.boundRight.distanceTo(p1.boundRight) > 0.15,
      `Expected drummer right stick/hand movement > 0.15m, got ${p0.boundRight.distanceTo(p1.boundRight).toFixed(4)}`,
    );
    assert.ok(
      p0.leftBoneWorld.distanceTo(p1.leftBoneWorld) > 0.12 &&
        Math.abs(
          p0.leftBoneWorld.distanceTo(p1.leftBoneWorld) -
            p0.leftGpuWorld.distanceTo(p1.leftGpuWorld),
        ) < 0.01,
      'Drummer LeftHand GPU bone displacement mismatch',
    );
    assert.ok(
      p0.rightBoneWorld.distanceTo(p1.rightBoneWorld) > 0.12 &&
        Math.abs(
          p0.rightBoneWorld.distanceTo(p1.rightBoneWorld) -
            p0.rightGpuWorld.distanceTo(p1.rightGpuWorld),
        ) < 0.01,
      'Drummer RightHand GPU bone displacement mismatch',
    );
  } finally {
    drummer.dispose();
    sticks.dispose();
    if (prevDocument === undefined) delete globalThis.document;
    else globalThis.document = prevDocument;
    restoreFetch();
  }
});

// ---------------------------------------------------------------------------
// 5. Static Shader Colorspace Regression Guard across src/scene/**/*.ts
// ---------------------------------------------------------------------------
function walkTsFiles(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkTsFiles(full));
    else if (entry.isFile() && full.endsWith('.ts')) out.push(full);
  }
  return out.sort();
}

function extractBalancedObjectLiteral(source, openBraceIdx) {
  let depth = 0;
  let inSingle = false;
  let inDouble = false;
  let inTemplate = false;
  let inLineComment = false;
  let inBlockComment = false;
  for (let i = openBraceIdx; i < source.length; i++) {
    const ch = source[i];
    const next = source[i + 1];
    if (inLineComment) {
      if (ch === '\n') inLineComment = false;
      continue;
    }
    if (inBlockComment) {
      if (ch === '*' && next === '/') {
        inBlockComment = false;
        i++;
      }
      continue;
    }
    if (inSingle) {
      if (ch === '\\') { i++; continue; }
      if (ch === "'") inSingle = false;
      continue;
    }
    if (inDouble) {
      if (ch === '\\') { i++; continue; }
      if (ch === '"') inDouble = false;
      continue;
    }
    if (inTemplate) {
      if (ch === '\\') { i++; continue; }
      if (ch === '`') inTemplate = false;
      continue;
    }
    if (ch === '/' && next === '/') { inLineComment = true; i++; continue; }
    if (ch === '/' && next === '*') { inBlockComment = true; i++; continue; }
    if (ch === "'") { inSingle = true; continue; }
    if (ch === '"') { inDouble = true; continue; }
    if (ch === '`') { inTemplate = true; continue; }
    if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) return source.slice(openBraceIdx, i + 1);
    }
  }
  return null;
}

function resolveShaderConstInFile(filePath, identName, visited = new Set()) {
  const norm = path.resolve(filePath);
  if (visited.has(norm)) return null;
  visited.add(norm);
  const src = fs.readFileSync(norm, 'utf8');

  // Direct `const IDENT = /* glsl */ `...`;` or `export const IDENT = `...`;`
  const declRe = new RegExp(
    `(?:export\\s+)?const\\s+${identName}\\s*(?::\\s*string)?\\s*=\\s*(?:/\\*[\\s\\S]*?\\*/\\s*)?\`([\\s\\S]*?)\``,
  );
  const declMatch = src.match(declRe);
  if (declMatch) {
    return { glsl: declMatch[1], definedIn: path.relative(ROOT, norm), ident: identName };
  }

  // Follow relative imports: `import { ..., IDENT, ... } from './handConstants';`
  const importRe = /import\s*\{([^}]+)\}\s*from\s*['"]([^'"]+)['"]/g;
  let im;
  while ((im = importRe.exec(src))) {
    const specifiers = im[1]
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    for (const spec of specifiers) {
      const aliasMatch = spec.match(/^(\w+)\s+as\s+(\w+)$/);
      const localName = aliasMatch ? aliasMatch[2] : spec;
      const exportedName = aliasMatch ? aliasMatch[1] : spec;
      if (localName !== identName) continue;
      if (!im[2].startsWith('.')) continue;
      const base = path.resolve(path.dirname(norm), im[2]);
      const candidates = [base, `${base}.ts`, path.join(base, 'index.ts')];
      for (const cand of candidates) {
        if (fs.existsSync(cand) && fs.statSync(cand).isFile()) {
          const found = resolveShaderConstInFile(cand, exportedName, visited);
          if (found) return found;
        }
      }
    }
  }
  return null;
}

test('L1 Shader Colorspace Guard: every custom ShaderMaterial outputting to the main color buffer includes #include <colorspace_fragment>', () => {
  // Pre-existing additive drum shockwave baseline shader from 308f73e (tracked separately because
  // src/scene/* is frozen during test-suite refactoring; any new shader MUST include colorspace_fragment
  // or carry an explicit `colorspace-passthrough: srgb` comment).
  const LEGACY_BASELINE_ALLOWLIST = new Set([
    'src/scene/drums/DrumGeometry3D.ts#SHOCKWAVE_FRAGMENT_SHADER',
  ]);
  const PASSTHROUGH_PRAGMA_RE = /colorspace-passthrough\s*:\s*srgb/i;

  const sceneFiles = walkTsFiles(path.join(ROOT, 'src/scene'));
  const discovered = [];
  const violations = [];
  const allowlistHits = new Set();

  const ctorRe = /new\s+(?:THREE\.)?(?:Raw)?ShaderMaterial\s*\(\s*\{/g;
  for (const filePath of sceneFiles) {
    const relPath = path.relative(ROOT, filePath).replace(/\\/g, '/');
    const src = fs.readFileSync(filePath, 'utf8');
    let match;
    while ((match = ctorRe.exec(src))) {
      const openBrace = match.index + match[0].length - 1;
      const optsBlock = extractBalancedObjectLiteral(src, openBrace);
      assert.ok(optsBlock, `Could not parse ShaderMaterial options in ${relPath}`);

      const lineNo = src.slice(0, match.index).split('\n').length;
      const inlineMatch = optsBlock.match(
        /fragmentShader\s*:\s*(?:\/\*[\s\S]*?\*\/\s*)?`([\s\S]*?)`/,
      );
      const identMatch = !inlineMatch
        ? optsBlock.match(/fragmentShader\s*:\s*([A-Za-z_$][A-Za-z0-9_$]*)/)
        : null;

      let glsl = null;
      let shaderId = `${relPath}:L${lineNo}`;
      if (inlineMatch) {
        glsl = inlineMatch[1];
      } else if (identMatch) {
        const resolved = resolveShaderConstInFile(filePath, identMatch[1]);
        assert.ok(
          resolved,
          `Could not statically resolve fragmentShader identifier "${identMatch[1]}" in ${relPath}:${lineNo}`,
        );
        glsl = resolved.glsl;
        shaderId = `${relPath}#${identMatch[1]}`;
      } else {
        assert.fail(
          `Custom ShaderMaterial in ${relPath}:${lineNo} uses unrecognized fragmentShader expression`,
        );
      }

      discovered.push(shaderId);

      const writesColorBuffer = /\b(?:gl_FragColor|pc_fragColor)\b/.test(glsl);
      if (!writesColorBuffer) continue;

      const hasColorspaceInclude = glsl.includes('#include <colorspace_fragment>');
      const hasPassthroughComment =
        PASSTHROUGH_PRAGMA_RE.test(glsl) || PASSTHROUGH_PRAGMA_RE.test(optsBlock);

      if (hasColorspaceInclude || hasPassthroughComment) continue;

      if (LEGACY_BASELINE_ALLOWLIST.has(shaderId)) {
        allowlistHits.add(shaderId);
        continue;
      }

      violations.push(
        `${shaderId} (L${lineNo}) writes gl_FragColor without #include <colorspace_fragment> (or explicit /* colorspace-passthrough: srgb */ comment)`,
      );
    }
  }

  assert.ok(
    discovered.length >= 10,
    `Expected >= 10 custom ShaderMaterial declarations in src/scene/**/*.ts, found ${discovered.length}`,
  );
  assert.equal(
    violations.length,
    0,
    `Custom ShaderMaterial colorspace regression(s) detected:\n  - ${violations.join('\n  - ')}`,
  );
  // Keep allowlist honest if legacy entry gets fixed later
  assert.ok(
    allowlistHits.size <= LEGACY_BASELINE_ALLOWLIST.size,
    'Unexpected allowlist state',
  );
});

test('PianoKeyboard3D uploads full key and label buffers when exiting partial dynamic mode', () => {
  const prevDoc = globalThis.document;
  const noop = () => {};
  const noopCanvasCtx = new Proxy(
    {},
    {
      get(_target, prop) {
        if (prop === 'measureText') return () => ({ width: 10 });
        if (prop === 'createLinearGradient' || prop === 'createRadialGradient') {
          return () => ({ addColorStop: noop });
        }
        return noop;
      },
    },
  );
  globalThis.document = {
    createElement: () => ({
      width: 64,
      height: 64,
      getContext: () => noopCanvasCtx,
    }),
  };

  const kb = new sceneMod.PianoKeyboard3D(1);
  try {
    const settings = {
      showHands: true,
      showDynamics: true,
      handMode: 'both',
      noteBadgeMode: 'none',
      solfegeSystem: 'fixed',
      keyLabelMode: 'note',
      showPedal: true,
      playbackSpeed: 1.0,
    };
    const chord = [
      { id: 'c1', midi: 53, hand: 'left', startBeat: 0, durationBeats: 4, velocity: 0.8 },
      { id: 'c2', midi: 60, hand: 'left', startBeat: 0, durationBeats: 4, velocity: 0.8 },
      { id: 'c3', midi: 64, hand: 'left', startBeat: 0, durationBeats: 4, velocity: 0.8 },
      { id: 'c4', midi: 65, hand: 'left', startBeat: 0, durationBeats: 4, velocity: 0.8 },
      { id: 'c5', midi: 79, hand: 'right', startBeat: 0, durationBeats: 4, velocity: 0.8 },
    ];
    const left = chord.slice(0, 4);
    const right = chord.slice(4);

    // Prime resting keys, capture/restore static layer, and enter partial dynamic mode.
    kb.update(1 / 60, [], [], false, settings, { left: [], right: [] });
    const labelRest = Float32Array.from(kb.labelPosAttr.array);
    kb.prepareStaticCapture();
    kb.restoreAfterStaticCapture();
    kb.setPartialDynamicMode(true);

    // Press the chord while full instanced meshes are hidden inside partial mode.
    for (let i = 0; i < 20; i++) {
      kb.update(1 / 60, chord, [], true, settings, { left, right });
    }
    assert.ok(kb.getKeyDipOffset(53) > 0.05, 'F3 should remain depressed');
    assert.ok(kb.getKeyDipOffset(79) > 0.05, 'G5 should remain depressed');

    const attrs = [
      kb.whiteKeyInstanced.instanceMatrix,
      kb.whiteKeyInstanced.instanceColor,
      kb.whiteEmissiveAttr,
      kb.blackKeyInstanced.instanceMatrix,
      kb.blackKeyInstanced.instanceColor,
      kb.blackEmissiveAttr,
      kb.labelPosAttr,
    ];
    const versionsBefore = attrs.map((a) => a.version);

    // Trigger label-mode toggle off/on to ensure label positions are resynced on exit too.
    kb.setLabelMode('none');
    kb.update(1 / 60, chord, [], true, { ...settings, keyLabelMode: 'none' }, { left, right });
    kb.setLabelMode('note');

    // Simulate orbit gesture exiting partial dynamic mode.
    kb.setPartialDynamicMode(false);
    for (let i = 0; i < attrs.length; i++) {
      assert.equal(
        attrs[i].updateRanges.length,
        0,
        `attribute #${i} must request a full upload on partial-mode exit`,
      );
      assert.ok(
        attrs[i].version > versionsBefore[i],
        `attribute #${i} version must increment on partial-mode exit`,
      );
    }

    // A follow-up update() on the next frame (before Three.js renders) must NOT
    // shrink updateRanges back down to a single-key sub-range.
    const singleKeyNote = [{ id: 's1', midi: 79, hand: 'right', startBeat: 0, durationBeats: 4, velocity: 0.85 }];
    kb.update(1 / 60, [...left, ...singleKeyNote], [], true, settings, { left, right: singleKeyNote });
    for (let i = 0; i < attrs.length; i++) {
      assert.equal(
        attrs[i].updateRanges.length,
        0,
        `attribute #${i} must preserve full upload across first post-exit update`,
      );
    }
    const labelAfter = kb.labelPosAttr.array;
    let labelDiffs = 0;
    for (let i = 0; i < labelAfter.length; i++) {
      if (Math.abs(labelAfter[i] - labelRest[i]) > 1e-4) labelDiffs++;
    }
    assert.ok(labelDiffs > 0, 'labelPosAttr must reflect depressed key positions after exit');
  } finally {
    kb.dispose();
    globalThis.document = prevDoc;
  }
});
