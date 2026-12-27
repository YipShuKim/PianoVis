/**
 * Pure-Node 3D non-hand instrument stage matrix propagation tests.
 *
 * Mounts real Three.js stage objects inside a real `THREE.Scene`, executes each
 * class's production `update()` method across wide beats / pitches / frets / strikes,
 * simulates `WebGLRenderer.render()` via `scene.updateMatrixWorld(false)`, and
 * verifies that real GPU-consumed transforms (`matrixWorld`, `instanceMatrix`,
 * and vertex attribute buffers) genuinely move, settle back to rest, and never emit NaN.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from '../node_modules/three/build/three.module.js';
import { build } from 'esbuild';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// Minimal 2D canvas stub so procedural textures in 3D classes initialize cleanly in Node
function makeStubCtx2D() {
  const grad = { addColorStop() {} };
  return {
    fillStyle: '#000',
    strokeStyle: '#000',
    globalAlpha: 1,
    lineWidth: 1,
    lineCap: 'round',
    lineJoin: 'round',
    font: '16px sans-serif',
    textAlign: 'center',
    textBaseline: 'middle',
    letterSpacing: '0px',
    shadowColor: 'transparent',
    shadowBlur: 0,
    shadowOffsetX: 0,
    shadowOffsetY: 0,
    fillRect() {},
    clearRect() {},
    strokeRect() {},
    fillText() {},
    strokeText() {},
    measureText: (t) => ({ width: String(t || '').length * 10 }),
    createLinearGradient: () => grad,
    createRadialGradient: () => grad,
    beginPath() {},
    closePath() {},
    moveTo() {},
    lineTo() {},
    quadraticCurveTo() {},
    bezierCurveTo() {},
    arc() {},
    ellipse() {},
    rect() {},
    roundRect() {},
    fill() {},
    stroke() {},
    save() {},
    restore() {},
    translate() {},
    rotate() {},
    scale() {},
    setTransform() {},
    drawImage() {},
    putImageData() {},
    createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }),
    getImageData: (_x, _y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }),
  };
}

if (typeof globalThis.document === 'undefined') {
  globalThis.document = {
    createElement: () => ({
      width: 256,
      height: 256,
      getContext: () => makeStubCtx2D(),
    }),
  };
}
if (typeof globalThis.self === 'undefined') {
  globalThis.self = globalThis;
}

async function loadStageModules() {
  const threeEntryUrl = pathToFileURL(
    path.join(ROOT, 'node_modules/three/build/three.module.js'),
  ).href;

  const resolveThreePlugin = {
    name: 'resolve-three-to-file-url',
    setup(b) {
      b.onResolve({ filter: /^three$/ }, () => ({ path: threeEntryUrl, external: true }));
      b.onResolve({ filter: /^three\/examples\/jsm\// }, (args) => {
        const sub = args.path.replace(/^three\//, '');
        return { path: pathToFileURL(path.join(ROOT, 'node_modules/three', sub)).href, external: true };
      });
    },
  };

  const tmpOut = path.join(
    os.tmpdir(),
    `pianovis-stage-matrix-${process.pid}-${Date.now()}.mjs`,
  );
  try {
    await build({
      absWorkingDir: ROOT,
      stdin: {
        resolveDir: path.join(ROOT, 'src'),
        contents: `
          export { PianoKeyboard3D } from './scene/PianoKeyboard3D';
          export { HandVisualOverlays } from './scene/hands/HandVisualOverlays';
          export { PianoSceneManager } from './scene/PianoSceneManager';
          export { WaterfallNotes3D } from './scene/WaterfallNotes3D';
          export { ViolinBow3D } from './scene/violin/ViolinBow3D';
          export { ViolinHighway3D } from './scene/violin/ViolinHighway3D';
          export { GuitarFretboard3D } from './scene/guitar/GuitarFretboard3D';
          export { DrumFeet3D } from './scene/drums/DrumFeet3D';
          export { DrumSticks3D } from './scene/drums/DrumSticks3D';
          export { buildDrumKitMesh } from './scene/drums/DrumGeometry3D';
          export { DEFAULT_SETTINGS } from './types/piano';
          export { DEFAULT_VIOLIN_SETTINGS } from './types/violin';
          export { DEFAULT_GUITAR_SETTINGS } from './types/guitar';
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

function assertObjectMatricesFinite(root, label) {
  root.traverse((obj) => {
    const e = obj.matrixWorld.elements;
    for (let i = 0; i < e.length; i++) {
      assert.ok(Number.isFinite(e[i]), `${label} matrixWorld[${i}] non-finite on ${obj.name || obj.type}`);
    }
    if (obj.isInstancedMesh && obj.instanceMatrix?.array) {
      const a = obj.instanceMatrix.array;
      for (let i = 0; i < obj.count * 16; i++) {
        assert.ok(Number.isFinite(a[i]), `${label} instanceMatrix[${i}] non-finite on ${obj.name || obj.type}`);
      }
    }
  });
}

function snapshotStageTransforms(root) {
  const worldMats = new Map();
  const instanceArrays = new Map();
  const geomPositions = new Map();
  const instancedAttrs = new Map();
  let idx = 0;
  root.traverse((obj) => {
    const key = obj.uuid || `${obj.type}_${idx++}`;
    worldMats.set(key, Float32Array.from(obj.matrixWorld.elements));
    if (obj.isInstancedMesh && obj.instanceMatrix?.array) {
      instanceArrays.set(key, {
        count: obj.count,
        version: obj.instanceMatrix.version,
        data: Float32Array.from(obj.instanceMatrix.array.subarray(0, Math.min(obj.count, 64) * 16)),
      });
    }
    if (obj.isMesh && obj.geometry?.attributes) {
      const pos = obj.geometry.attributes.position;
      if (pos?.array && pos.version > 0) {
        geomPositions.set(key, {
          version: pos.version,
          data: Float32Array.from(pos.array.subarray(0, Math.min(pos.array.length, 300))),
        });
      }
      for (const [attrName, attr] of Object.entries(obj.geometry.attributes)) {
        const arr = attr?.array ?? attr?.data?.array;
        const ver = attr?.version ?? attr?.data?.version ?? 0;
        if (arr && ver > 0 && (attr.isInstancedBufferAttribute || attr.isInterleavedBufferAttribute || attrName === 'aNoteRect' || attrName === 'aPos' || attrName === 'position')) {
          instancedAttrs.set(`${key}:${attrName}`, {
            version: ver,
            instanceCount: obj.geometry.instanceCount ?? 0,
            data: Float32Array.from(arr.subarray(0, Math.min(arr.length, 512))),
          });
        }
      }
    }
  });
  return { worldMats, instanceArrays, geomPositions, instancedAttrs };
}

function maxTransformDelta(snapA, snapB) {
  let maxWorld = 0;
  let maxInstance = 0;
  let maxGeom = 0;
  let maxAttr = 0;
  let changedObjects = 0;
  let changedInstances = 0;
  let changedAttrVersions = 0;

  for (const [k, a] of snapA.worldMats.entries()) {
    const b = snapB.worldMats.get(k);
    if (!b) continue;
    let objMax = 0;
    for (let i = 0; i < 16; i++) objMax = Math.max(objMax, Math.abs(b[i] - a[i]));
    if (objMax > 1e-4) changedObjects++;
    if (objMax > maxWorld) maxWorld = objMax;
  }
  for (const [k, a] of snapA.instanceArrays.entries()) {
    const b = snapB.instanceArrays.get(k);
    if (!b) continue;
    if (a.count !== b.count) maxInstance = Math.max(maxInstance, Math.abs(b.count - a.count));
    const slotCount = Math.min(a.data.length, b.data.length) / 16;
    for (let s = 0; s < slotCount; s++) {
      let slotMax = 0;
      for (let i = 0; i < 16; i++) {
        slotMax = Math.max(slotMax, Math.abs(b.data[s * 16 + i] - a.data[s * 16 + i]));
      }
      if (slotMax > 1e-4) changedInstances++;
      if (slotMax > maxInstance) maxInstance = slotMax;
    }
  }
  for (const [k, a] of snapA.geomPositions.entries()) {
    const b = snapB.geomPositions.get(k);
    if (!b) continue;
    const len = Math.min(a.data.length, b.data.length);
    for (let i = 0; i < len; i++) {
      maxGeom = Math.max(maxGeom, Math.abs(b.data[i] - a.data[i]));
    }
  }
  for (const [k, a] of snapA.instancedAttrs.entries()) {
    const b = snapB.instancedAttrs.get(k);
    if (!b) continue;
    if (b.version !== a.version) changedAttrVersions++;
    const len = Math.min(a.data.length, b.data.length);
    for (let i = 0; i < len; i++) {
      maxAttr = Math.max(maxAttr, Math.abs(b.data[i] - a.data[i]));
    }
  }
  return { maxWorld, maxInstance, maxGeom, maxAttr, changedObjects, changedInstances, changedAttrVersions };
}

const stage = await loadStageModules();

test('Hand labels draw only the final packing, with one shadow per hand and one texture upload', () => {
  const overlay = new stage.HandVisualOverlays(new THREE.Group());
  const ctx = overlay.badgeAtlasCtx;
  let fills = 0, labels = 0, uploads = 0;
  ctx.fill = () => fills++;
  ctx.fillText = () => labels++;
  const rig = () => ({ badgeEntry: [], lastBadgeMidi: [], lastBadgeFinger: [], lastBadgeLabel: [] });
  const chords = Array.from({ length: 200 }, (_, i) => ({ symbol: String(i) }));
  const song = { notes: [] };
  const lookup = { combined: chords, byNoteId: new Map(), singleHandByNoteId: new Map() };
  const renderer = { initTexture(tex) { if (tex === overlay.badgeAtlasTex) uploads++; } };
  overlay.initTextures(renderer);
  overlay.setSong(song, rig(), rig(), lookup, renderer);
  assert.ok(overlay.badgeAtlasScale < 1);
  assert.equal(fills, 2);
  assert.equal(uploads, 1);
  assert.equal(labels, overlay.badgeAtlasEntries.left.size + overlay.badgeAtlasEntries.right.size);
  for (const { symbol } of chords) assert.ok(overlay.badgeAtlasEntries.right.has(symbol));
  const extra = overlay.getOrCreateBadgeTexture('left', 'extra');
  assert.ok(extra);
  assert.equal(overlay.getOrCreateBadgeTexture('left', 'extra'), extra);
  assert.equal(fills, 3);
  overlay.dispose();
});

test('PianoSceneManager defers uniform reads until linking completes and stops when idle', (t) => {
  const raf = globalThis.requestAnimationFrame;
  let scheduled = 0;
  globalThis.requestAnimationFrame = () => ++scheduled;
  t.after(() => {
    if (raf) globalThis.requestAnimationFrame = raf;
    else delete globalThis.requestAnimationFrame;
  });
  const events = [];
  let linked = false;
  const gl = { getExtension: () => ({}), getProgramParameter: () => linked, isContextLost: () => false };
  const manager = Object.assign(Object.create(stage.PianoSceneManager.prototype), {
    renderer: { getContext: () => gl, render: () => events.push('draw') },
    scenePrograms: [{ getUniforms: () => events.push('uniforms') }],
    warmupDeadline: Infinity, warmingHands: [],
  });
  manager.tick(0);
  assert.deepEqual(events, []);
  assert.equal(manager.rafId, 1);
  linked = true;
  manager.tick(16);
  assert.equal(scheduled, 1, 'the paused scene must not request another frame');
  assert.deepEqual(events, ['uniforms', 'draw']);
});

test('PianoSceneManager: the last light pulse settles and stops scheduling paused frames at high refresh rates', (t) => {
  const raf = globalThis.requestAnimationFrame;
  globalThis.requestAnimationFrame = () => 1;
  t.after(() => {
    if (raf) globalThis.requestAnimationFrame = raf;
    else delete globalThis.requestAnimationFrame;
  });

  for (const hz of [60, 165, 240]) {
    const manager = Object.assign(Object.create(stage.PianoSceneManager.prototype), {
      lastFrameTime: 0, latestSnapshot: { isPlaying: false, activeNotes: [] },
      latestSettings: stage.DEFAULT_SETTINGS, latestSong: {}, latestManualNotes: [],
      hands: { contactSnapshot: (snapshot) => snapshot, update() {} },
      keyboard: { update: () => false }, waterfall: { update: () => false },
      renderer: { render() {} }, resolvedTwoHand: { left: [], right: [] },
      cameraSettled: true, cameraDragMode: 'none', activePointers: new Map(), warmingHands: [], scenePrograms: [],
      keyLight: new THREE.DirectionalLight(0xffffff, 2.45), keyLightBaseIntensity: 2.45,
      smoothedKeyLightIntensity: 2.45, lastFlushedKeyLightIntensity: 2.45,
    });
    manager.tick(1000 / hz);
    assert.ok(manager.smoothedKeyLightIntensity > 2.29 && manager.smoothedKeyLightIntensity < 2.45);
    assert.notEqual(manager.rafId, null);
    for (let i = 2; i <= hz && manager.rafId !== null; i++) manager.tick(i * 1000 / hz);
    assert.equal(manager.rafId, null, `still rendering at ${hz} Hz`);
    assert.ok(Math.abs(manager.keyLight.intensity - 2.29) < 1e-6);
  }
});

test('PianoKeyboard3D: active key matrixWorld depresses across registers and returns cleanly to rest', () => {
  const scene = new THREE.Scene();
  const keyboard = new stage.PianoKeyboard3D(4);
  scene.add(keyboard.group);

  // Rest frame
  keyboard.update(0.016, [], [], false, stage.DEFAULT_SETTINGS);
  scene.updateMatrixWorld(false);
  const restSnap = snapshotStageTransforms(keyboard.group);
  assertObjectMatricesFinite(keyboard.group, 'PianoKeyboard3D rest');

  // Press a physically playable 4-note chord spanning white & black keys (C3, G3, C4, F#4)
  const activeNotes = [
    { id: 'n1', midi: 48, startBeat: 0, durationBeats: 2, velocity: 0.9, hand: 'left' },
    { id: 'n2', midi: 55, startBeat: 0, durationBeats: 2, velocity: 0.85, hand: 'left' },
    { id: 'n3', midi: 60, startBeat: 0, durationBeats: 2, velocity: 0.9, hand: 'right' },
    { id: 'n4', midi: 66, startBeat: 0, durationBeats: 2, velocity: 0.9, hand: 'right' },
  ];
  for (let i = 0; i < 12; i++) {
    keyboard.update(0.016, activeNotes, [], false, stage.DEFAULT_SETTINGS);
  }
  scene.updateMatrixWorld(false);
  const pressedSnap = snapshotStageTransforms(keyboard.group);
  assertObjectMatricesFinite(keyboard.group, 'PianoKeyboard3D pressed');

  const pressedDelta = maxTransformDelta(restSnap, pressedSnap);
  assert.ok(
    pressedDelta.maxInstance > 0.01 && pressedDelta.changedInstances >= 4,
    `Expected >= 4 key instances to move in InstancedMesh matrix buffer, got ${JSON.stringify(pressedDelta)}`,
  );
  for (const midi of [48, 55, 60, 66]) {
    assert.ok(keyboard.getKeyDipOffset(midi) > 0.02, `Expected key dip > 0.02 for midi ${midi}`);
  }
  const litMidis = keyboard.getAuditLitScoreKeys().map((k) => k.midi).sort((a, b) => a - b);
  assert.deepEqual(litMidis, [48, 55, 60, 66]);

  // Release notes and allow spring-back settle
  for (let i = 0; i < 40; i++) {
    keyboard.update(0.025, [], [], false, stage.DEFAULT_SETTINGS);
  }
  scene.updateMatrixWorld(false);
  const releasedSnap = snapshotStageTransforms(keyboard.group);
  const releaseResidual = maxTransformDelta(restSnap, releasedSnap);
  assert.ok(
    releaseResidual.maxInstance < 0.01 && releaseResidual.maxWorld < 0.01,
    `Expected released key instances to settle back to rest (<0.01), got ${JSON.stringify(releaseResidual)}`,
  );
  keyboard.dispose();
});

test('PianoKeyboard3D: concert grand pedal lyre proportions and sustain pedal animation', () => {
  const scene = new THREE.Scene();
  const keyboard = new stage.PianoKeyboard3D(4);
  scene.add(keyboard.group);

  keyboard.update(0.016, [], [], false, stage.DEFAULT_SETTINGS);
  scene.updateMatrixWorld(false);
  assertObjectMatricesFinite(keyboard.group, 'pedal rest');
  const rest = keyboard.getSustainPedalState();
  assert.ok(rest.floorY <= -6.0, `floorY=${rest.floorY} too high`);
  assert.ok(rest.pivotY >= rest.floorY + 0.5 && rest.pivotY <= rest.floorY + 1.2,
    `pivotY=${rest.pivotY} disproportionate to floorY=${rest.floorY}`);
  assert.ok(rest.pivotY < -5.0, `pedal lyre must hang well below belly (-0.64), got ${rest.pivotY}`);
  assert.ok(Math.abs(rest.angle - (-0.04)) < 1e-4, `rest angle=${rest.angle}`);
  assert.ok(Math.abs(rest.rodOffsetY) < 1e-4, `rest rodOffsetY=${rest.rodOffsetY}`);
  assert.ok(rest.tipWorldY > rest.floorY + 0.4, `rest tipWorldY=${rest.tipWorldY} too close to floor`);

  for (let i = 0; i < 20; i++) {
    keyboard.update(0.025, [], [], true, stage.DEFAULT_SETTINGS);
  }
  scene.updateMatrixWorld(false);
  assertObjectMatricesFinite(keyboard.group, 'pedal pressed');
  const pressed = keyboard.getSustainPedalState();
  assert.ok(pressed.angle > rest.angle + 0.2, `expected pedal angle to drop down: ${rest.angle} -> ${pressed.angle}`);
  assert.ok(pressed.rodOffsetY > 0.14, `expected push-rod to lift: ${pressed.rodOffsetY}`);
  assert.ok(pressed.tipWorldY < rest.tipWorldY - 0.2, `expected tip to lower: ${rest.tipWorldY} -> ${pressed.tipWorldY}`);
  assert.ok(pressed.tipWorldY > pressed.floorY + 0.4, `pressed tip must clear floor: ${pressed.tipWorldY} vs ${pressed.floorY}`);

  // Static capture resets pedal to rest, restore brings back pressed state, partial hides it cleanly
  keyboard.prepareStaticCapture();
  assert.ok(Math.abs(keyboard.getSustainPedalState().angle - (-0.04)) < 1e-4);
  keyboard.restoreAfterStaticCapture();
  assert.ok(keyboard.getSustainPedalState().angle > 0.15);
  keyboard.setPartialDynamicMode(true);
  const pedalPivot = keyboard.group.getObjectByName('SustainPedalPivot');
  const pedalRod = keyboard.group.getObjectByName('SustainPedalRod');
  assert.equal(pedalPivot?.visible, false);
  assert.equal(pedalRod?.visible, false);
  keyboard.setPartialDynamicMode(false);
  assert.equal(pedalPivot?.visible, true);
  assert.equal(pedalRod?.visible, true);

  for (let i = 0; i < 30; i++) {
    keyboard.update(0.025, [], [], false, stage.DEFAULT_SETTINGS);
  }
  const released = keyboard.getSustainPedalState();
  assert.ok(Math.abs(released.angle - rest.angle) < 1e-3, `released angle=${released.angle} did not return to ${rest.angle}`);
  assert.ok(Math.abs(released.rodOffsetY) < 1e-3, `released rodOffsetY=${released.rodOffsetY}`);
  keyboard.dispose();
});

test('WaterfallNotes3D: note transforms advance across beats and restore cleanly on rewind', () => {
  const rawScore = JSON.parse(
    fs.readFileSync(path.join(ROOT, 'public/scores/beg-little-star.json'), 'utf8'),
  );
  const song = {
    id: 'beg-little-star',
    title: 'Twinkle',
    bpm: rawScore.bpm || 96,
    totalBeats: rawScore.totalBeats,
    timeSignature: rawScore.timeSignature || { numerator: 4, denominator: 4 },
    notes: rawScore.notes,
    pedalEvents: rawScore.pedalEvents || [],
    dynamics: [],
    keySignature: { tonic: 'C', mode: 'major', sharps: 0, labelZh: 'C', labelEn: 'C' },
  };
  const settings = { ...stage.DEFAULT_SETTINGS, mode: 'waterfall' };
  const scene = new THREE.Scene();
  const waterfall = new stage.WaterfallNotes3D(4);
  scene.add(waterfall.group);

  const sampleAtBeat = (beat, camera) => {
    waterfall.update(
      0.016,
      {
        isPlaying: true,
        currentBeat: beat,
        currentSec: (beat * 60) / song.bpm,
        effectiveBpm: song.bpm,
        activeNotes: [],
        pedalActive: false,
        progress: beat / song.totalBeats,
      },
      song,
      settings,
      undefined,
      camera,
    );
    scene.updateMatrixWorld(false);
    assertObjectMatricesFinite(waterfall.group, `WaterfallNotes3D beat=${beat}`);
    return snapshotStageTransforms(waterfall.group);
  };

  const snap0 = sampleAtBeat(0);
  const snap8 = sampleAtBeat(8);
  const snap24 = sampleAtBeat(24);
  const snapRewind = sampleAtBeat(0);

  const d0to8 = maxTransformDelta(snap0, snap8);
  const d8to24 = maxTransformDelta(snap8, snap24);
  assert.ok(
    d0to8.maxAttr > 0.1 || d0to8.maxInstance > 0.1 || d0to8.maxWorld > 0.1,
    `Waterfall frozen between beat 0 and 8: ${JSON.stringify(d0to8)}`,
  );
  assert.ok(
    d8to24.maxAttr > 0.1 || d8to24.maxInstance > 0.1 || d8to24.maxWorld > 0.1,
    `Waterfall frozen between beat 8 and 24: ${JSON.stringify(d8to24)}`,
  );
  const rewindResidual = maxTransformDelta(snap0, snapRewind);
  assert.ok(
    rewindResidual.maxAttr < 1e-3 && rewindResidual.maxInstance < 1e-3 && rewindResidual.maxWorld < 1e-3,
    `Waterfall did not restore on rewind to beat 0: ${JSON.stringify(rewindResidual)}`,
  );
  // A fixed overhead view can omit distant notes, but must not resize the
  // retained bars. Starting an orbit at the same beat restores the full list.
  const fullCount = waterfall.barGeo.instanceCount;
  const original = waterfall.barInterleaved.array.slice(0, fullCount * 10);
  const camera = new THREE.PerspectiveCamera(38, 2, 0.1, 80);
  camera.position.set(0, 7, 3);
  camera.lookAt(0, 0, -1);
  sampleAtBeat(0, camera);
  const kept = waterfall.barGeo.instanceCount;
  assert.ok(kept > 0 && kept < fullCount, `Expected a visible prefix, got ${kept}/${fullCount}`);
  assert.deepEqual(waterfall.barInterleaved.array.slice(0, kept * 10), original.slice(0, kept * 10));
  sampleAtBeat(0);
  assert.equal(waterfall.barGeo.instanceCount, fullCount);
  waterfall.dispose();
});

test('ViolinBow3D & ViolinHighway3D: bow and highway note transforms track string shifts and beats', () => {
  const scene = new THREE.Scene();
  const bow = new stage.ViolinBow3D(4);
  const highway = new stage.ViolinHighway3D(4);
  scene.add(bow.group);
  scene.add(highway.group);

  const plans = [
    {
      noteId: 'v1',
      midi: 55,
      stringIndex: 0,
      stringName: 'G',
      semitoneOffset: 0,
      finger: 0,
      startBeat: 0,
      durationBeats: 2,
      velocity: 0.8,
      bowDirection: 'down',
    },
    {
      noteId: 'v2',
      midi: 76,
      stringIndex: 3,
      stringName: 'E',
      semitoneOffset: 0,
      finger: 0,
      startBeat: 2,
      durationBeats: 2,
      velocity: 0.85,
      bowDirection: 'up',
    },
    {
      noteId: 'v3',
      midi: 81,
      stringIndex: 3,
      stringName: 'E',
      semitoneOffset: 5,
      finger: 4,
      startBeat: 4,
      durationBeats: 2,
      velocity: 0.85,
      bowDirection: 'down',
    },
  ];
  const settings = { ...stage.DEFAULT_VIOLIN_SETTINGS, showBow: true, showNoteHighway: true };

  // Beat 0.2 on G string (down-bow)
  for (let i = 0; i < 10; i++) {
    bow.update(0.02, 0.2 + i * 0.02, 0.2 + i * 0.04, 100, true, [plans[0]], [], settings, plans);
    highway.update(0.02, 0.2 + i * 0.04, 100, plans, settings);
  }
  scene.updateMatrixWorld(false);
  assertObjectMatricesFinite(bow.group, 'ViolinBow3D G-string');
  assertObjectMatricesFinite(highway.group, 'ViolinHighway3D beat=0.6');
  const bowSnapG = snapshotStageTransforms(bow.group);
  const hwSnap0 = snapshotStageTransforms(highway.group);

  // Beat 2.8 on E string (up-bow)
  for (let i = 0; i < 18; i++) {
    bow.update(0.02, 1.0 + i * 0.02, 2.2 + i * 0.04, 100, true, [plans[1]], [], settings, plans);
    highway.update(0.02, 2.2 + i * 0.04, 100, plans, settings);
  }
  scene.updateMatrixWorld(false);
  assertObjectMatricesFinite(bow.group, 'ViolinBow3D E-string');
  assertObjectMatricesFinite(highway.group, 'ViolinHighway3D beat=2.9');
  const bowSnapE = snapshotStageTransforms(bow.group);
  const hwSnap2 = snapshotStageTransforms(highway.group);

  const bowDelta = maxTransformDelta(bowSnapG, bowSnapE);
  const hwDelta = maxTransformDelta(hwSnap0, hwSnap2);
  assert.ok(bowDelta.maxWorld > 0.02, `ViolinBow3D matrixWorld frozen across G->E shift: ${JSON.stringify(bowDelta)}`);
  assert.ok(
    hwDelta.maxWorld > 0.01 || hwDelta.maxInstance > 0.01,
    `ViolinHighway3D transforms frozen across beats: ${JSON.stringify(hwDelta)}`,
  );

  bow.dispose();
  highway.dispose();
});

test('GuitarFretboard3D: markers & string vibration move across frets and settle when paused', () => {
  const scene = new THREE.Scene();
  const fretboard = new stage.GuitarFretboard3D();
  scene.add(fretboard.group);

  const lowPlan = {
    noteId: 'g1',
    midi: 41,
    stringIndex: 0,
    fret: 1,
    leftFinger: 1,
    rightFinger: 'p',
    startBeat: 0,
    durationBeats: 2,
    velocity: 0.9,
  };
  const highPlan = {
    noteId: 'g2',
    midi: 76,
    stringIndex: 5,
    fret: 12,
    leftFinger: 4,
    rightFinger: 'a',
    startBeat: 4,
    durationBeats: 2,
    velocity: 0.9,
  };
  const settings = { ...stage.DEFAULT_GUITAR_SETTINGS, showFingerMarkers: true, showStringLabels: true };

  // Low fret playing
  for (let i = 0; i < 8; i++) {
    fretboard.update(0.016, 0.1 + i * 0.016, 0.2, 100, true, [lowPlan], [], settings);
  }
  scene.updateMatrixWorld(false);
  assertObjectMatricesFinite(fretboard.group, 'GuitarFretboard3D low fret');
  const lowSnap = snapshotStageTransforms(fretboard.group);

  // High fret playing
  for (let i = 0; i < 8; i++) {
    fretboard.update(0.016, 2.5 + i * 0.016, 4.2, 100, true, [highPlan], [], settings);
  }
  scene.updateMatrixWorld(false);
  assertObjectMatricesFinite(fretboard.group, 'GuitarFretboard3D high fret');
  const highSnap = snapshotStageTransforms(fretboard.group);

  const delta = maxTransformDelta(lowSnap, highSnap);
  assert.ok(
    delta.maxWorld > 0.02 || delta.maxGeom > 0.0005,
    `GuitarFretboard3D transforms frozen from fret 1 to fret 12: ${JSON.stringify(delta)}`,
  );

  // Paused frames settle cleanly with zero vibration drift
  fretboard.update(0.016, 2.7, 4.2, 100, false, [highPlan], [], settings);
  scene.updateMatrixWorld(false);
  const pauseA = snapshotStageTransforms(fretboard.group);
  fretboard.update(0.016, 2.9, 4.2, 100, false, [highPlan], [], settings);
  scene.updateMatrixWorld(false);
  const pauseB = snapshotStageTransforms(fretboard.group);
  const pausedDelta = maxTransformDelta(pauseA, pauseB);
  assert.ok(
    pausedDelta.maxGeom < 1e-4,
    `Expected zero string vibration drift when paused, got maxGeom=${pausedDelta.maxGeom}`,
  );
  fretboard.dispose();
});

test('DrumFeet3D & DrumSticks3D: pedal, beater, and sticks displace on hits and return cleanly to rest', () => {
  const scene = new THREE.Scene();
  const kit = stage.buildDrumKitMesh();
  const feet = new stage.DrumFeet3D();
  const sticks = new stage.DrumSticks3D();
  scene.add(kit.root);
  scene.add(feet.group);
  scene.add(sticks.group);

  const plans = [
    {
      noteId: 'd1',
      piece: 'kick',
      midi: 36,
      limb: 'RF',
      startBeat: 2,
      durationBeats: 0.25,
      velocity: 0.95,
    },
    {
      noteId: 'd2',
      piece: 'snare',
      midi: 38,
      limb: 'LH',
      startBeat: 2,
      durationBeats: 0.25,
      velocity: 0.9,
    },
    {
      noteId: 'd3',
      piece: 'hihat-closed',
      midi: 42,
      limb: 'RH',
      startBeat: 2,
      durationBeats: 0.25,
      velocity: 0.85,
    },
  ];
  feet.setPlans(plans);
  sticks.setPlans(plans);

  // Rest before hit
  feet.update(0.016, 0.0, 120, true, true, kit);
  sticks.update(0.016, 0.0, 120, true, true);
  scene.updateMatrixWorld(false);
  assertObjectMatricesFinite(kit.root, 'DrumKit rest');
  assertObjectMatricesFinite(feet.group, 'DrumFeet rest');
  assertObjectMatricesFinite(sticks.group, 'DrumSticks rest');
  const kitRest = snapshotStageTransforms(kit.root);
  const feetRest = snapshotStageTransforms(feet.group);
  const sticksRest = snapshotStageTransforms(sticks.group);

  // Impact moment (beat = 2.0)
  feet.update(0.016, 2.0, 120, true, true, kit);
  sticks.update(0.016, 2.0, 120, true, true);
  scene.updateMatrixWorld(false);
  assertObjectMatricesFinite(kit.root, 'DrumKit hit');
  assertObjectMatricesFinite(feet.group, 'DrumFeet hit');
  assertObjectMatricesFinite(sticks.group, 'DrumSticks hit');
  const kitHit = snapshotStageTransforms(kit.root);
  const feetHit = snapshotStageTransforms(feet.group);
  const sticksHit = snapshotStageTransforms(sticks.group);

  assert.ok(
    maxTransformDelta(kitRest, kitHit).maxWorld > 0.02,
    'Kick pedal / beater matrixWorld did not move on kick hit',
  );
  assert.ok(
    maxTransformDelta(feetRest, feetHit).maxWorld > 0.005,
    'DrumFeet3D matrixWorld did not move on kick hit',
  );
  assert.ok(
    maxTransformDelta(sticksRest, sticksHit).maxWorld > 0.05,
    'DrumSticks3D matrixWorld did not move on snare/hi-hat hit',
  );

  // Return to rest long after hit
  feet.update(0.016, 10.0, 120, true, true, kit);
  sticks.update(0.016, 10.0, 120, true, true);
  scene.updateMatrixWorld(false);
  const sticksAfter = snapshotStageTransforms(sticks.group);
  assert.ok(
    maxTransformDelta(sticksRest, sticksAfter).maxWorld < 0.05,
    'DrumSticks3D did not settle back near rest after strike',
  );

  feet.dispose();
  sticks.dispose();
});

test('only the new contact reaches the strike line on a repeated pedalled key', () => {
  const waterfall = new stage.WaterfallNotes3D(4);
  const base = { midi: 60, hand: 'left', velocity: .5, finger: 3, durationBeats: 4 };
  const notes = ['tail', 'repeat', 'future'].map((id, startBeat) => ({ ...base, id, startBeat }));
  const song = { notes, bpm: 90, totalBeats: 8, timeSignature: { numerator: 4, denominator: 4 },
    keySignature: { tonic: 'C', sharps: 0, mode: 'major' } };
  const draw = (currentBeat, showHands, left) => {
    waterfall.update(1 / 60, { currentBeat, activeNotes: left, pedalActive: true }, song,
      { ...stage.DEFAULT_SETTINGS, mode: 'waterfall', showHands }, { left, right: [] });
    // One halo per actual contact. Upcoming bars and pedal tails add no highlights.
    const glows = waterfall.runwayGroup.children.filter(mesh =>
      mesh.visible && mesh.geometry?.isInstancedBufferGeometry && mesh.material.blending === THREE.AdditiveBlending);
    assert.equal(glows.reduce((sum, mesh) => sum + mesh.geometry.instanceCount, 0), left.length);
    return waterfall.barGeo.instanceCount;
  };
  assert.equal(draw(1.1, true, [notes[1]]), 2);
  assert.equal(draw(1.2, true, []), 1);
  assert.equal(draw(1.2, false, []), 3);
  assert.equal(draw(0.2, true, [notes[0]]), 3);
  waterfall.dispose();
});
