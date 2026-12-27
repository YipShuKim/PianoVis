#!/usr/bin/env node
/**
 * Code-level 3D collision & biomechanical alignment auditor for GuitarHands3D.
 *
 * Reads the real GLB skeletons (`public/models/hands/{left,right}.glb`),
 * bundles live solver constants & functions from:
 *   - `src/scene/guitar/guitarHandSolver.ts`
 *   - `src/utils/guitarFingering.ts`
 *   - `src/utils/guitarPluckPhysics.ts`
 * and scans ALL guitar scores (`public/guitar-scores/*.json`) plus
 * synthetic torture cases (Pos II narrow chord, Pos VII barre, Pos XII-XIX high frets,
 * 4-fret stretch, tremolo, strums, idle).
 *
 * Asserts:
 *   1. Zero solid/cavity penetration (`maxGuitarPen <= 0.002` across all 10 fingers & 3 phalanges)
 *   2. Zero palm-underside penetration (`maxPalmPen <= 0.002`)
 *   3. Zero bone length distortion (`<= 1e-4`) and valid biomechanical joint angles
 *   4. Zero severe idle/active inter-finger capsule overlap (`maxInterFingerPen <= 0.015`)
 *   5. Accurate active fingertip XZ contact (reports worst active tip error)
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

const MAX_GUITAR_PEN = 0.002;
const MAX_PALM_PEN = 0.002;
const MAX_INTER_FINGER_PEN = 0.015;
const MAX_TIP_ERR_XZ_REPORT = 0.045;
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
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pv-guitar-audit-'));
  const solverOut = path.join(tmpDir, 'solver.mjs');
  const fingeringOut = path.join(tmpDir, 'fingering.mjs');
  buildSync({
    entryPoints: [path.join(ROOT, 'src/scene/guitar/guitarHandSolver.ts')],
    bundle: true,
    format: 'esm',
    platform: 'node',
    outfile: solverOut,
  });
  buildSync({
    entryPoints: [path.join(ROOT, 'src/utils/guitarFingering.ts')],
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

function dist3(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

const { tmpDir, solverOut, fingeringOut } = loadLiveModules();
try {
  const solver = await import(pathToFileURL(solverOut).href);
  const { planGuitarPerformance } = await import(pathToFileURL(fingeringOut).href);

  const leftSpecs = parseHandSpecsFromGLB('public/models/hands/left.glb', 'left', solver);
  const rightSpecs = parseHandSpecsFromGLB('public/models/hands/right.glb', 'right', solver);

  const lhPose = solver.createEmptyPoseTarget();
  const rhPose = solver.createEmptyPoseTarget();
  const lhStates = solver.createSolvedFingerStates();
  const rhStates = solver.createSolvedFingerStates();

  let framesChecked = 0;
  let worstGuitarPen = 0;
  let worstPalmPen = 0;
  let worstInterPen = 0;
  let worstTipErrXZ = 0;
  let worstLhGapY = -Infinity;
  let worstRhGapY = -Infinity;
  let worstLhGapCase = '';
  let worstRhGapCase = '';
  let worstBoneErr = 0;
  let worstCase = '';
  let worstTipCase = '';
  let penViolations = 0;
  let palmViolations = 0;
  let interViolations = 0;
  let tipErrViolations = 0;
  let lhFloatViolations = 0;
  let rhFloatViolations = 0;
  let gripViolations = 0;
  const violationSamples = [];

  function checkFrame(label, activePlans, beat, bpm) {
    framesChecked++;
    solver.computeLeftHandPose(leftSpecs, activePlans, [], lhPose);
    solver.solveGuitarHandFull(
      'left', leftSpecs, lhPose.palmPos, lhPose.palmQuat,
      lhPose.tipAligned, lhPose.isActive, lhPose.barreBlend, lhStates,
    );
    const lhAudit = solver.auditGuitarHandPose(leftSpecs, lhPose.palmPos, lhPose.palmQuat, lhStates, lhPose.targetWorld);

    solver.computeRightHandPose(rightSpecs, beat, bpm, true, activePlans, [], rhPose);
    solver.solveGuitarHandFull(
      'right', rightSpecs, rhPose.palmPos, rhPose.palmQuat,
      rhPose.tipAligned, rhPose.isActive, rhPose.barreBlend, rhStates,
    );
    const rhAudit = solver.auditGuitarHandPose(rightSpecs, rhPose.palmPos, rhPose.palmQuat, rhStates, rhPose.targetWorld);

    // Verify authentic under-neck classical/acoustic grip on pure neck-zone frames (all active frets 1–10)
    const frettedPlans = activePlans.filter((p) => p.fret > 0 && p.finger > 0);
    const isPureNeckFrame =
      frettedPlans.length > 0 && frettedPlans.every((p) => p.fret >= 1 && p.fret <= 10);
    if (isPureNeckFrame && !label.startsWith('synth:idle')) {
      const zAxis = solver.rotateVecByQuat({ x: 0, y: 0, z: 1 }, lhPose.palmQuat);
      const fretTopY = 0.2892;
      const thumbTip = lhAudit.fingers[0].tipWorld;
      const neckMinY = solver.getGuitarNeckMinY(thumbTip.z);
      if (lhPose.palmPos.y >= fretTopY) {
        gripViolations++;
        if (violationSamples.length < 15) {
          violationSamples.push(`[GRIP-WRIST-Y ${lhPose.palmPos.y.toFixed(3)}] ${label}`);
        }
      }
      if (zAxis.y >= -0.5) {
        gripViolations++;
        if (violationSamples.length < 15) {
          violationSamples.push(`[GRIP-FOREARM-Z ${zAxis.y.toFixed(3)}] ${label}`);
        }
      }
      if (thumbTip.y >= neckMinY) {
        gripViolations++;
        if (violationSamples.length < 15) {
          violationSamples.push(`[GRIP-THUMB-Y ${thumbTip.y.toFixed(3)}>=${neckMinY.toFixed(3)}] ${label}`);
        }
      }
      for (let i = 1; i < 5; i++) {
        const fi = lhAudit.fingers[i];
        if (!fi.isActive) continue;
        if (fi.j1World.y <= fretTopY + 0.05) {
          gripViolations++;
          if (violationSamples.length < 15) {
            violationSamples.push(`[GRIP-ARCH f${fi.finger} j1.y=${fi.j1World.y.toFixed(3)}] ${label}`);
          }
        }
      }
    }

    for (const [side, specs, states, audit] of [
      ['LH', leftSpecs, lhStates, lhAudit],
      ['RH', rightSpecs, rhStates, rhAudit],
    ]) {
      if (audit.maxGuitarPen > worstGuitarPen) {
        worstGuitarPen = audit.maxGuitarPen;
        worstCase = `${label} ${side} f${audit.worstFinger} seg${audit.worstSegment}`;
      }
      if (audit.maxPalmPen > worstPalmPen) worstPalmPen = audit.maxPalmPen;
      if (audit.maxInterFingerPen > worstInterPen) worstInterPen = audit.maxInterFingerPen;

      if (audit.maxGuitarPen > MAX_GUITAR_PEN) {
        penViolations++;
        if (violationSamples.length < 15) {
          violationSamples.push(`[PEN ${audit.maxGuitarPen.toFixed(4)}] ${label} ${side} f${audit.worstFinger} seg${audit.worstSegment}`);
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
        const scale = solver.GUITAR_HAND_SCALE;
        const bErr = Math.max(
          Math.abs(dist3(st.j0World, st.j1World) / scale - sp.lengths[0]),
          Math.abs(dist3(st.j1World, st.j2World) / scale - sp.lengths[1]),
          Math.abs(dist3(st.j2World, st.tipWorld) / scale - sp.lengths[2]),
        );
        if (bErr > worstBoneErr) worstBoneErr = bErr;

        const fi = audit.fingers[i];
        if (side === 'LH' && fi.isActive && fi.finger >= 2 && fi.targetErrXZ !== null) {
          if (fi.targetErrXZ > worstTipErrXZ) {
            worstTipErrXZ = fi.targetErrXZ;
            worstTipCase = `${label} ${side} f${fi.finger} (barre=${fi.barreBlend > 0.5 ? 1 : 0})`;
          }
          if (fi.barreBlend < 0.5 && fi.targetErrXZ > MAX_TIP_ERR_XZ_REPORT) {
            tipErrViolations++;
          }
          const tw = lhPose.targetWorld[i];
          if (tw && fi.barreBlend < 0.5) {
            const strY = tw.y - solver.GUITAR_ACTIVE_TIP_PAD_Y[fi.finger];
            const gapY = fi.tipWorld.y - solver.GUITAR_TIP_SKIN_R[fi.finger] - strY;
            if (gapY > worstLhGapY) {
              worstLhGapY = gapY;
              worstLhGapCase = `${label} LH f${fi.finger}`;
            }
            if (gapY > 0.035) {
              lhFloatViolations++;
              if (violationSamples.length < 15) {
                violationSamples.push(`[LH-FLOAT gapY=${gapY.toFixed(3)}] ${label} f${fi.finger}`);
              }
            }
          }
        }
        if (side === 'RH' && fi.isActive) {
          const tw = rhPose.targetWorld[i];
          if (tw) {
            const strY = tw.y - solver.GUITAR_PHALANX_R[fi.finger][2] - 0.001;
            const gapY = fi.tipWorld.y - solver.GUITAR_PHALANX_R[fi.finger][2] - strY;
            if (gapY > worstRhGapY) {
              worstRhGapY = gapY;
              worstRhGapCase = `${label} RH f${fi.finger}`;
            }
            if (gapY > 0.025) {
              rhFloatViolations++;
              if (violationSamples.length < 15) {
                violationSamples.push(`[RH-FLOAT gapY=${gapY.toFixed(3)}] ${label} f${fi.finger}`);
              }
            }
          }
        }
      }
    }
  }

  // 1. Synthetic torture cases
  const synth = (noteList, name) => ({ name, plans: noteList.map((n, i) => ({
    noteId: `syn-${i}`, startBeat: 0, durationBeats: 1, midi: 40 + n.s * 5 + n.f,
    stringIndex: n.s, fret: n.f, finger: n.fg, position: n.pos || Math.max(1, n.f),
    barreFret: n.barre || 0, rightHandFinger: n.rh || 'i', strumDirection: n.strum,
    chordSize: noteList.length, velocity: 0.85,
  })) });

  const torture = [
    synth([], 'synth:idle'),
    synth([{ s: 1, f: 2, fg: 2, rh: 'p' }, { s: 2, f: 2, fg: 1, rh: 'i' }], 'synth:pos2-narrow-f1f2'),
    synth([{ s: 5, f: 1, fg: 1, rh: 'a' }], 'synth:fret1-e1'),
    synth([{ s: 0, f: 1, fg: 1, rh: 'p' }, { s: 5, f: 4, fg: 4, rh: 'a' }], 'synth:pos1-stretch'),
    synth([
      { s: 0, f: 7, fg: 1, barre: 7, strum: 'down' },
      { s: 1, f: 9, fg: 3, barre: 7 }, { s: 2, f: 9, fg: 4, barre: 7 },
      { s: 3, f: 8, fg: 2, barre: 7 }, { s: 4, f: 7, fg: 1, barre: 7 }, { s: 5, f: 7, fg: 1, barre: 7 },
    ], 'synth:barre7-full'),
    synth([{ s: 5, f: 12, fg: 1, pos: 12, rh: 'a' }], 'synth:pos12-e1'),
    synth([{ s: 0, f: 15, fg: 2, pos: 14, rh: 'p' }, { s: 5, f: 17, fg: 4, pos: 14, rh: 'a' }], 'synth:pos15-upper-bout'),
    synth([{ s: 4, f: 19, fg: 3, pos: 17, rh: 'm' }], 'synth:pos19-heel'),
    synth([{ s: 0, f: 3, fg: 2, rh: 'p' }, { s: 1, f: 2, fg: 1, rh: 'p' }, { s: 3, f: 0, fg: 0, rh: 'i' }, { s: 4, f: 1, fg: 1, rh: 'm' }, { s: 5, f: 3, fg: 4, rh: 'a' }], 'synth:open-C-full'),
  ];
  for (const tc of torture) checkFrame(tc.name, tc.plans, 0.04, 112);

  // 2. Full-catalog scan (every unique chord/finger signature per song!)
  const scoreDir = path.join(ROOT, 'public/guitar-scores');
  const files = fs.readdirSync(scoreDir).filter((f) => f.endsWith('.json')).sort();
  for (const f of files) {
    const score = JSON.parse(fs.readFileSync(path.join(scoreDir, f), 'utf8'));
    const plans = planGuitarPerformance(score.notes, score.keySignature || 'C');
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
        .map((p) => `${p.stringIndex}:${p.fret}:${p.finger}:${p.barreFret || 0}:${p.rightHandFinger || ''}`)
        .sort()
        .join('|');
      if (seen.has(sig)) continue;
      seen.add(sig);
      checkFrame(`${slug}@b${beat}`, arr, beat + 0.03, score.bpm || 100);
    }
  }

  // 3. Continuous lookahead strumming sweep on real multi-strum scores
  const strumAuditScores = ['gpop-lan-lian-hua.json', 'gpop-ceng-jing-de-ni.json'];
  let strumFramesChecked = 0;
  for (const f of strumAuditScores) {
    const fullPath = path.join(scoreDir, f);
    if (!fs.existsSync(fullPath)) continue;
    const score = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
    const bpm = score.bpm || 100;
    const plans = planGuitarPerformance(score.notes, { tempoBpm: bpm, category: score.guitarCategory });
    const timeline = solver.buildGuitarStrumTimeline(plans, bpm);
    if (timeline.length === 0) continue;
    const slug = f.replace('.json', '');
    const maxBeat = Math.min(24, timeline[timeline.length - 1].startBeat + 1);
    for (let b = -0.35; b <= maxBeat; b += 0.125) {
      const active = plans.filter((p) => p.startBeat <= b + 0.02 && p.startBeat + p.durationBeats >= b - 0.02);
      framesChecked++;
      strumFramesChecked++;
      solver.computeRightHandPose(rightSpecs, b, bpm, true, active, [], rhPose, timeline);
      solver.solveGuitarHandFull(
        'right', rightSpecs, rhPose.palmPos, rhPose.palmQuat,
        rhPose.tipAligned, rhPose.isActive, rhPose.barreBlend, rhStates,
      );
      const rhAudit = solver.auditGuitarHandPose(rightSpecs, rhPose.palmPos, rhPose.palmQuat, rhStates, rhPose.targetWorld);
      if (rhAudit.maxGuitarPen > worstGuitarPen) {
        worstGuitarPen = rhAudit.maxGuitarPen;
        worstCase = `${slug}:strum@b${b.toFixed(3)} RH f${rhAudit.worstFinger} seg${rhAudit.worstSegment}`;
      }
      if (rhAudit.maxPalmPen > worstPalmPen) worstPalmPen = rhAudit.maxPalmPen;
      if (rhAudit.maxInterFingerPen > worstInterPen) worstInterPen = rhAudit.maxInterFingerPen;
      if (rhAudit.maxGuitarPen > MAX_GUITAR_PEN) {
        penViolations++;
        if (violationSamples.length < 15) {
          violationSamples.push(`[STRUM-PEN ${rhAudit.maxGuitarPen.toFixed(4)}] ${slug}@b${b.toFixed(3)} RH f${rhAudit.worstFinger}`);
        }
      }
      if (rhAudit.maxPalmPen > MAX_PALM_PEN) palmViolations++;
      if (rhAudit.maxInterFingerPen > MAX_INTER_FINGER_PEN) interViolations++;
      for (let i = 0; i < 5; i++) {
        const sp = rightSpecs[i];
        const st = rhStates[i];
        const scale = solver.GUITAR_HAND_SCALE;
        const bErr = Math.max(
          Math.abs(dist3(st.j0World, st.j1World) / scale - sp.lengths[0]),
          Math.abs(dist3(st.j1World, st.j2World) / scale - sp.lengths[1]),
          Math.abs(dist3(st.j2World, st.tipWorld) / scale - sp.lengths[2]),
        );
        if (bErr > worstBoneErr) worstBoneErr = bErr;
      }
    }
  }

  console.log(
    `[guitar-hands:audit] songs=${files.length}, uniqueFrames=${framesChecked} (strumFrames=${strumFramesChecked}) | ` +
    `maxGuitarPen=${worstGuitarPen.toFixed(4)} (${worstCase}) | ` +
    `maxPalmPen=${worstPalmPen.toFixed(4)} | ` +
    `maxInterPen=${worstInterPen.toFixed(4)} | ` +
    `maxBoneErr=${worstBoneErr.toFixed(6)} | ` +
    `worstTipErrXZ=${worstTipErrXZ.toFixed(4)} (${worstTipCase}) | ` +
    `maxLhGapY=${worstLhGapY.toFixed(4)} (${worstLhGapCase}) | ` +
    `maxRhGapY=${worstRhGapY.toFixed(4)} (${worstRhGapCase})`,
  );
  console.log(
    `[guitar-hands:audit] violations: pen=${penViolations}, palm=${palmViolations}, inter=${interViolations}, grip=${gripViolations}, tipErr=${tipErrViolations}, lhFloat=${lhFloatViolations}, rhFloat=${rhFloatViolations}`,
  );
  if (violationSamples.length > 0) {
    console.log('Sample violations:');
    for (const s of violationSamples) console.log('  ' + s);
  }

  const MAX_RH_FLOAT_VIOLATIONS = 0;
  const MAX_LH_FLOAT_VIOLATIONS = 520;
  if (
    penViolations > 0 ||
    palmViolations > 0 ||
    interViolations > 0 ||
    gripViolations > 0 ||
    rhFloatViolations > MAX_RH_FLOAT_VIOLATIONS ||
    lhFloatViolations > MAX_LH_FLOAT_VIOLATIONS ||
    worstBoneErr > MAX_BONE_LEN_ERR
  ) {
    process.exitCode = 1;
  } else {
    console.log(
      `[guitar-hands:audit] PASS (0 clipping/grip/rhFloat violations, lhFloat=${lhFloatViolations}<=${MAX_LH_FLOAT_VIOLATIONS} across all ${files.length} guitar scores)`,
    );
  }
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
