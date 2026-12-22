#!/usr/bin/env node
/**
 * Code-level 3D collision & biomechanical alignment auditor for ViolinHands3D.
 *
 * Reads the real GLB skeletons (`public/models/hands/{left,right}.glb`),
 * bundles live solver constants & functions from:
 *   - `src/scene/violin/violinHandSolver.ts`
 *   - `src/utils/violinFingering.ts`
 * and scans ALL 340 violin scores (`public/violin-scores/*.json`) plus
 * synthetic torture cases (Pos 1 open+stopped, double stop, 3/4-note Bach Chaconne chord,
 * Pos 5-7 high E7 above upper bout, extreme frog/mid/tip bowing across G/D/A/E, pizzicato,
 * airborne retake, idle).
 *
 * Asserts:
 *   1. Zero solid penetration (`maxViolinPen <= 0.002` across all 10 fingers & 3 phalanges)
 *   2. Zero palm-underside penetration (`maxPalmPen <= 0.002`)
 *   3. Zero severe inter-finger capsule overlap (`maxInterFingerPen <= 0.015`)
 *   4. Zero bone length distortion (`<= 1e-4`)
 *   5. Accurate active stopped fingertip XZ contact (reports median & worst active tip error)
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { buildSync } from 'esbuild';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const MAX_VIOLIN_PEN = 0.002;
const MAX_BOW_STICK_PEN = 0.002;
const MAX_PALM_PEN = 0.002;
const MAX_INTER_FINGER_PEN = 0.015;
const MAX_BONE_LEN_ERR = 1e-4;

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

function loadLiveModules() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pv-violin-audit-'));
  const solverOut = path.join(tmpDir, 'solver.mjs');
  const fingeringOut = path.join(tmpDir, 'fingering.mjs');
  buildSync({
    entryPoints: [path.join(ROOT, 'src/scene/violin/violinHandSolver.ts')],
    bundle: true,
    format: 'esm',
    platform: 'node',
    outfile: solverOut,
  });
  buildSync({
    entryPoints: [path.join(ROOT, 'src/utils/violinFingering.ts')],
    bundle: true,
    format: 'esm',
    platform: 'node',
    outfile: fingeringOut,
  });
  return { tmpDir, solverOut, fingeringOut };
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
    if (idx === undefined) throw new Error(`${relPath}: missing bone ${name}`);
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
    const pts = FINGER_BONE_NAMES[f].map((nm) => toAligned(getArm(nm).pos));
    const l0 = Math.max(0.001, pts[0].distanceTo(pts[1]));
    const l1 = Math.max(0.001, pts[1].distanceTo(pts[2]));
    const l2 = Math.max(0.001, pts[2].distanceTo(pts[3]));
    const tipSpan = pts[3].clone().sub(pts[0]);
    const restYaw = Math.atan2(tipSpan.x, -tipSpan.z);
    const gamma = solver.getViolinFingerGamma(f, side);
    const uMax = solver.getViolinFingerUMax(f, side);
    const reachLut = solver.buildViolinReachLut([l0, l1, l2], gamma, uMax);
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

function dist3(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

const { tmpDir, solverOut, fingeringOut } = loadLiveModules();
try {
  const solver = await import(pathToFileURL(solverOut).href);
  const { planViolinPerformance } = await import(pathToFileURL(fingeringOut).href);

  const leftSpecs = parseHandSpecsFromGLB('public/models/hands/left.glb', 'left', solver);
  const rightSpecs = parseHandSpecsFromGLB('public/models/hands/right.glb', 'right', solver);

  const lhPose = solver.createEmptyViolinPoseTarget();
  const rhPose = solver.createEmptyViolinPoseTarget();
  const lhStates = solver.createSolvedViolinFingerStates();
  const rhStates = solver.createSolvedViolinFingerStates();
  const bowFrame = solver.createDefaultBowFrogFrame();

  let framesChecked = 0;
  let worstViolinPen = 0;
  let worstBowStickPen = 0;
  let worstPalmPen = 0;
  let worstInterPen = 0;
  let worstTipErrXZ = 0;
  let worstBoneErr = 0;
  let worstCase = '';
  let worstBowCase = '';
  let worstTipCase = '';
  let penViolations = 0;
  let bowPenViolations = 0;
  let palmViolations = 0;
  let interViolations = 0;
  let gripViolations = 0;
  const activeTipErrorsXZ = [];
  const violationSamples = [];

  function checkFrame(label, activePlans, bowU = 0.25, bowLiftY = 0.005, contactZ = solver.BOW_CONTACT_Z) {
    framesChecked++;
    solver.computeViolinLeftHandPose(leftSpecs, activePlans, [], lhPose);
    solver.solveViolinHandFull(
      'left', leftSpecs, lhPose.palmPos, lhPose.palmQuat,
      lhPose.tipAligned, lhPose.isActive, lhStates,
    );
    const lhAudit = solver.auditViolinHandPose(
      leftSpecs, lhPose.palmPos, lhPose.palmQuat, lhStates, lhPose.targetWorld,
    );

    // Biomechanical forearm & hand-frame assertions across ALL positions (Pos 1–7)
    const stoppedPlans = activePlans.filter((p) => p.finger > 0 && p.semitoneOffset > 0);
    if (stoppedPlans.length > 0) {
      const zAxisAll = solver.rotateVecByQuat({ x: 0, y: 0, z: 1 }, lhPose.palmQuat);
      const yAxisAll = solver.rotateVecByQuat({ x: 0, y: 1, z: 0 }, lhPose.palmQuat);
      if (zAxisAll.x > 0.42 || zAxisAll.y > -0.24 || zAxisAll.z < 0.40) {
        gripViolations++;
        if (violationSamples.length < 15) {
          violationSamples.push(`[GRIP-HIGH-FOREARM] ${label} zAxis=[${zAxisAll.x.toFixed(3)},${zAxisAll.y.toFixed(3)},${zAxisAll.z.toFixed(3)}]`);
        }
      }
      if (yAxisAll.x < 0.42) {
        gripViolations++;
        if (violationSamples.length < 15) {
          violationSamples.push(`[GRIP-HIGH-DORSUM] ${label} yAxis.x=${yAxisAll.x.toFixed(3)} < 0.42`);
        }
      }
      if (lhPose.palmPos.z > solver.VIOLIN_BODY_Z_MIN && lhStates[0].tipWorld.y > lhStates[0].j0World.y + 0.15) {
        gripViolations++;
        if (violationSamples.length < 15) {
          violationSamples.push(`[GRIP-HIGH-THUMB] ${label} tipY=${lhStates[0].tipWorld.y.toFixed(3)} > j0Y+0.15=${(lhStates[0].j0World.y + 0.15).toFixed(3)}`);
        }
      }
    }
    // Biomechanical under-neck cradle assertions on low-position active stopping frames (Pos 1–2)
    if (stoppedPlans.length > 0 && stoppedPlans.every((p) => p.position <= 2 && p.semitoneOffset <= 4)) {
      const fbTopAtPalm = solver.getViolinFingerboardTopY(
        solver.clamp(lhPose.palmPos.z, solver.NUT_Z, solver.FINGERBOARD_END_Z),
      );
      const zAxis = solver.rotateVecByQuat({ x: 0, y: 0, z: 1 }, lhPose.palmQuat);
      if (lhPose.palmPos.y >= fbTopAtPalm) {
        gripViolations++;
        if (violationSamples.length < 15) {
          violationSamples.push(`[GRIP-WRIST] ${label} palmY=${lhPose.palmPos.y.toFixed(3)} >= fbTop=${fbTopAtPalm.toFixed(3)}`);
        }
      }
      if (zAxis.y >= -0.5) {
        gripViolations++;
        if (violationSamples.length < 15) {
          violationSamples.push(`[GRIP-FOREARM] ${label} zAxis.y=${zAxis.y.toFixed(3)} >= -0.5`);
        }
      }
      if (lhPose.palmPos.z <= solver.VIOLIN_BODY_Z_MIN - 0.14 && lhStates[0].tipWorld.x >= 0) {
        gripViolations++;
        if (violationSamples.length < 15) {
          violationSamples.push(`[GRIP-THUMB] ${label} thumbX=${lhStates[0].tipWorld.x.toFixed(3)} >= 0`);
        }
      }
      for (let i = 1; i < 5; i++) {
        if (!lhStates[i].isActive) continue;
        const fbTopAtTip = solver.getViolinFingerboardTopY(
          solver.clamp(lhStates[i].tipWorld.z, solver.NUT_Z, solver.FINGERBOARD_END_Z),
        );
        if (lhStates[i].j1World.y <= fbTopAtTip + 0.05) {
          gripViolations++;
          if (violationSamples.length < 15) {
            violationSamples.push(`[GRIP-ARCH] ${label} f${i + 1} j1.y=${lhStates[i].j1World.y.toFixed(3)} <= fbTop+0.05=${(fbTopAtTip + 0.05).toFixed(3)}`);
          }
        }
      }
    }

    const avgStr = activePlans.length > 0
      ? activePlans.reduce((s, p) => s + p.stringIndex, 0) / activePlans.length
      : 1.5;
    const isPizz = activePlans.length > 0 && activePlans[0].articulation === 'pizzicato';
    const isBowing = activePlans.length > 0 && !isPizz;
    const vel = activePlans.length > 0 ? activePlans[0].velocity : 0.4;
    solver.computeBowFrogFrameFromKinematics(
      avgStr, bowU, isPizz ? 0.24 : bowLiftY, contactZ, isBowing, isPizz, vel, bowFrame,
    );

    solver.computeViolinRightHandPose(rightSpecs, bowFrame, rhPose);
    solver.solveViolinHandFull(
      'right', rightSpecs, rhPose.palmPos, rhPose.palmQuat,
      rhPose.tipAligned, rhPose.isActive, rhStates, bowFrame,
    );
    const rhAudit = solver.auditViolinHandPose(
      rightSpecs, rhPose.palmPos, rhPose.palmQuat, rhStates, rhPose.targetWorld, bowFrame,
    );

    for (const [side, specs, states, audit] of [
      ['LH', leftSpecs, lhStates, lhAudit],
      ['RH', rightSpecs, rhStates, rhAudit],
    ]) {
      if (audit.maxViolinPen > worstViolinPen) {
        worstViolinPen = audit.maxViolinPen;
        worstCase = `${label} ${side} f${audit.worstFinger} seg${audit.worstSegment}`;
      }
      if (audit.maxBowStickPen > worstBowStickPen) {
        worstBowStickPen = audit.maxBowStickPen;
        worstBowCase = `${label} ${side}`;
      }
      if (audit.maxPalmPen > worstPalmPen) worstPalmPen = audit.maxPalmPen;
      if (audit.maxInterFingerPen > worstInterPen) worstInterPen = audit.maxInterFingerPen;

      if (audit.maxViolinPen > MAX_VIOLIN_PEN) {
        penViolations++;
        if (violationSamples.length < 15) {
          violationSamples.push(`[PEN ${audit.maxViolinPen.toFixed(4)}] ${label} ${side} f${audit.worstFinger} seg${audit.worstSegment}`);
        }
      }
      if (audit.maxBowStickPen > MAX_BOW_STICK_PEN) {
        bowPenViolations++;
        if (violationSamples.length < 15) {
          violationSamples.push(`[BOW ${audit.maxBowStickPen.toFixed(4)}] ${label} ${side}`);
        }
      }
      if (audit.maxPalmPen > MAX_PALM_PEN) {
        palmViolations++;
        if (violationSamples.length < 15) {
          violationSamples.push(`[PALM ${audit.maxPalmPen.toFixed(4)}] ${label} ${side}`);
        }
      }
      if (audit.maxInterFingerPen > MAX_INTER_FINGER_PEN) {
        interViolations++;
        if (violationSamples.length < 15) {
          violationSamples.push(`[INTER ${audit.maxInterFingerPen.toFixed(4)}] ${label} ${side}`);
        }
      }

      for (let i = 0; i < 5; i++) {
        const sp = specs[i];
        const st = states[i];
        const scale = solver.VIOLIN_HAND_SCALE;
        const bErr = Math.max(
          Math.abs(dist3(st.j0World, st.j1World) / scale - sp.lengths[0]),
          Math.abs(dist3(st.j1World, st.j2World) / scale - sp.lengths[1]),
          Math.abs(dist3(st.j2World, st.tipWorld) / scale - sp.lengths[2]),
        );
        if (bErr > worstBoneErr) worstBoneErr = bErr;

        const fi = audit.fingers[i];
        if (side === 'LH' && fi.isActive && fi.finger >= 2 && fi.targetErrXZ !== null) {
          activeTipErrorsXZ.push(fi.targetErrXZ);
          if (fi.targetErrXZ > worstTipErrXZ) {
            worstTipErrXZ = fi.targetErrXZ;
            worstTipCase = `${label} ${side} f${fi.finger}`;
          }
        }
      }
    }
  }

  // 1. Synthetic torture cases covering every position, chord, bow zone, pizzicato & retake
  const synth = (noteList, name, bowU = 0.25, liftY = 0.005) => ({
    name,
    bowU,
    liftY,
    plans: noteList.map((n, i) => ({
      noteId: `syn-${i}`,
      midi: solver.VIOLIN_OPEN_MIDI[n.s] + n.semi,
      startBeat: 0,
      durationBeats: 1,
      velocity: n.vel ?? 0.85,
      stringIndex: n.s,
      stringName: ['G', 'D', 'A', 'E'][n.s],
      finger: n.fg,
      position: n.pos ?? 1,
      semitoneOffset: n.semi,
      bowDirection: n.dir ?? 'down',
      articulation: n.art ?? 'detache',
      bowStrokeId: 1,
      bowStrokeStartBeat: 0,
      bowStrokeEndBeat: 1,
      vibratoDepth: 0.2,
      chordSize: noteList.length,
    })),
  });

  const torture = [
    synth([], 'synth:idle', 0.16, 0.12),
    synth([{ s: 1, semi: 0, fg: 0, pos: 1 }, { s: 2, semi: 2, fg: 1, pos: 1 }], 'synth:pos1-open-plus-stopped', 0.12, 0.005),
    synth([{ s: 0, semi: 1, fg: 1, pos: 1 }], 'synth:pos1-low-G-semi1', 0.04, 0.005),
    synth([{ s: 3, semi: 7, fg: 4, pos: 1 }], 'synth:pos1-E-pinky-stretch', 0.04, 0.005),
    synth([
      { s: 1, semi: 5, fg: 1, pos: 3 },
      { s: 2, semi: 5, fg: 1, pos: 3 },
    ], 'synth:pos3-fifth-double-stop', 0.50, 0.005),
    synth([
      { s: 1, semi: 3, fg: 2, pos: 1 },
      { s: 2, semi: 3, fg: 3, pos: 1 },
    ], 'synth:pos1-same-stop-adjacent-fingers', 0.28, 0.005),
    // Bach Chaconne D-minor opening 4-note chord (G3 open? D minor: G=D4(7) or G#? Dm: D4 on G(7), A4 on D(7), F5 on A(10), D5... Classic Dm: G=0? D4=open, A4=open, F5=1 on E(1), A3=1 on G(2))
    synth([
      { s: 0, semi: 2, fg: 1, pos: 1 },
      { s: 1, semi: 0, fg: 0, pos: 1 },
      { s: 2, semi: 3, fg: 2, pos: 1 },
      { s: 3, semi: 5, fg: 4, pos: 1 },
    ], 'synth:bach-chaconne-4note-chord', 0.10, 0.004),
    synth([
      { s: 0, semi: 7, fg: 1, pos: 4 },
      { s: 1, semi: 9, fg: 2, pos: 4 },
      { s: 2, semi: 11, fg: 3, pos: 4 },
      { s: 3, semi: 12, fg: 4, pos: 4 },
    ], 'synth:pos4-4note-chord-over-bout', 0.06, 0.004),
    synth([{ s: 3, semi: 15, fg: 2, pos: 5 }], 'synth:pos5-high-E', 0.05, 0.005),
    synth([{ s: 3, semi: 24, fg: 4, pos: 7 }], 'synth:pos7-high-E7', 0.04, 0.005),
    synth([{ s: 0, semi: 19, fg: 3, pos: 7 }, { s: 3, semi: 24, fg: 4, pos: 7 }], 'synth:pos7-double-stop-high', 0.90, 0.005),
    synth([{ s: 2, semi: 4, fg: 2, pos: 1, art: 'pizzicato' }], 'synth:pizzicato', 0.20, 0.24),
    synth([{ s: 0, semi: 4, fg: 2, pos: 1 }], 'synth:airborne-retake-G', 0.14, 0.22),
    synth([{ s: 3, semi: 4, fg: 2, pos: 1 }], 'synth:extreme-frog-E-tilt', 0.02, 0.004),
    synth([{ s: 0, semi: 2, fg: 1, pos: 1 }], 'synth:extreme-frog-G-tilt', 0.02, 0.004),
  ];
  for (const tc of torture) checkFrame(tc.name, tc.plans, tc.bowU, tc.liftY);

  // 2. Full 340-song scan (every unique finger/stop/bow-zone signature per song!)
  const scoreDir = path.join(ROOT, 'public/violin-scores');
  const files = fs.readdirSync(scoreDir).filter((f) => f.endsWith('.json')).sort();
  const bowCycle = [0.05, 0.22, 0.50, 0.82];
  let bowCycleIdx = 0;

  for (const f of files) {
    const score = JSON.parse(fs.readFileSync(path.join(scoreDir, f), 'utf8'));
    const plans = planViolinPerformance(score.notes, {
      tempoBpm: score.bpm || 100,
      timeSignature: score.timeSignature,
      timeSignatureChanges: score.timeSignatureChanges,
      pickupBeats: score.pickupBeats,
      sourceRepo: score.sourceRepo,
    });
    const seen = new Set();
    const byBeat = new Map();
    for (const p of plans) {
      const k = Math.round(p.startBeat * 16) / 16;
      let arr = byBeat.get(k);
      if (!arr) { arr = []; byBeat.set(k, arr); }
      arr.push(p);
    }
    const slug = f.replace('.json', '');
    for (const [beat, arr] of byBeat) {
      const sig = arr
        .map((p) => `${p.stringIndex}:${p.semitoneOffset}:${p.finger}:${p.position}:${p.articulation}`)
        .sort()
        .join('|');
      if (seen.has(sig)) continue;
      seen.add(sig);
      const bowU = bowCycle[bowCycleIdx++ % bowCycle.length];
      checkFrame(`${slug}@b${beat}`, arr, bowU, 0.005);
    }
  }

  activeTipErrorsXZ.sort((a, b) => a - b);
  const medianTipErrXZ =
    activeTipErrorsXZ.length > 0
      ? activeTipErrorsXZ[Math.floor(activeTipErrorsXZ.length / 2)]
      : 0;
  const p95TipErrXZ =
    activeTipErrorsXZ.length > 0
      ? activeTipErrorsXZ[Math.floor(activeTipErrorsXZ.length * 0.95)]
      : 0;

  console.log(
    `[violin-hands:audit] songs=${files.length}, uniqueFrames=${framesChecked} | ` +
    `maxViolinPen=${worstViolinPen.toFixed(4)} (${worstCase}) | ` +
    `maxBowStickPen=${worstBowStickPen.toFixed(4)} (${worstBowCase}) | ` +
    `maxPalmPen=${worstPalmPen.toFixed(4)} | ` +
    `maxInterPen=${worstInterPen.toFixed(4)} | ` +
    `maxBoneErr=${worstBoneErr.toFixed(6)} | ` +
    `tipErrXZ(med=${medianTipErrXZ.toFixed(4)}, p95=${p95TipErrXZ.toFixed(4)}, max=${worstTipErrXZ.toFixed(4)} @ ${worstTipCase})`,
  );
  console.log(
    `[violin-hands:audit] violations: pen=${penViolations}, bow=${bowPenViolations}, palm=${palmViolations}, inter=${interViolations}, grip=${gripViolations}`,
  );
  if (violationSamples.length > 0) {
    console.log('Sample violations:');
    for (const s of violationSamples) console.log('  ' + s);
  }

  if (
    penViolations > 0 ||
    bowPenViolations > 0 ||
    palmViolations > 0 ||
    interViolations > 0 ||
    gripViolations > 0 ||
    worstBoneErr > MAX_BONE_LEN_ERR
  ) {
    process.exitCode = 1;
  } else {
    console.log(`[violin-hands:audit] PASS (0 clipping violations across all ${files.length} violin scores)`);
  }
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
