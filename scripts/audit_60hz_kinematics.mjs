#!/usr/bin/env node
/**
 * Multi-core 60Hz continuous kinematic & biomechanical fleet auditor for PianoVis.
 *
 * Covers all piano scores (built-in TypeScript SONGS + public/scores/*.json)
 * using dynamic work-stealing across `node:worker_threads`.
 *
 * CLI flags:
 *   --song <id>        Filter to a specific song ID, catalog ID, or slug
 *   --workers <n>      Override worker thread count
 *   --strip-fingers    Strip all `finger` annotations before simulation (unannotated runtime parity)
 *   --json             Emit JSON ledger to stdout
 *   --out <path>       Write detailed JSON (or .md) ledger outside git-tracked src/ and public/
 *   --report-only      Exit 0 even when defects > 0 (for baseline capture)
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { buildSync } from 'esbuild';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const DT = 1 / 60;
const PRE_ROLL_SEC = 0.5;
const TAIL_SEC = 1.5;
const BEAT_EPS = 1e-6;

const IDLE_DRIFT_MIN_GAP_SEC = 0.8;
const IDLE_DRIFT_SETTLE_SEC = 0.3;
const IDLE_DRIFT_PREP_SEC = 0.45;
const IDLE_DRIFT_MAX_METERS = 0.025;

const CHORD_HOLD_MIN_SEC = 0.45;
const CHORD_HOLD_ONSET_SETTLE_SEC = 0.22;
const CHORD_HOLD_PRE_RELEASE_SEC = 0.10;
const CHORD_HOLD_MAX_JITTER = 0.008;

const REATTACK_MAX_IOI_SEC = 0.35;
const REATTACK_MAX_PALM_X_KEYS = 0.12;
const REATTACK_MAX_PALM_Y = 0.14;

const TAIL_MAX_VEL_KEYS_PER_SEC = 15;
const TAIL_MAX_ROT_VEL_RAD_PER_SEC = 9;
const TELEPORT_VEL_KEYS_PER_SEC = 70;
const BOOMERANG_WINDOW_SEC = 0.6;
const BOOMERANG_JUMP_ST = 15;
const BOOMERANG_RETURN_ST = 10;
const LATERAL_CROWDING_MIN_KEYS = 0.55;
const MAX_ACTIVE_TIP_ERR_KEYS = 0.3;

const SPOTLIGHT_IDS = new Set([
  'ost-merry-christmas-mr-lawrence',
  'pop-famous-jj-jiangnan',
  'ost-film-let-it-go',
  'mxl-beethoven-symphony-5',
]);

// ---------------------------------------------------------------------------
// GLB v2 node descriptor parser (run once in main coordinator)
// ---------------------------------------------------------------------------
function loadGlbNodes(relPath) {
  const fullPath = path.join(ROOT, relPath);
  const buf = fs.readFileSync(fullPath);
  const magic = buf.readUInt32LE(0);
  if (magic !== 0x46546c67) {
    throw new Error(`${relPath}: invalid GLB magic 0x${magic.toString(16)}`);
  }
  const version = buf.readUInt32LE(4);
  if (version !== 2) {
    throw new Error(`${relPath}: unsupported GLB version ${version}`);
  }
  const jsonLen = buf.readUInt32LE(12);
  const chunkType = buf.readUInt32LE(16);
  if (chunkType !== 0x4e4f534a) {
    throw new Error(`${relPath}: expected JSON chunk first`);
  }
  const gltf = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8'));
  return (gltf.nodes || []).map((n) => ({
    name: n.name || '',
    translation: n.translation ? [n.translation[0], n.translation[1], n.translation[2]] : null,
    rotation: n.rotation ? [n.rotation[0], n.rotation[1], n.rotation[2], n.rotation[3]] : null,
  }));
}

function loadCatalogMetadata() {
  const bpmById = Object.create(null);
  const catalogIdByScoreId = Object.create(null);
  const catDir = path.join(ROOT, 'src/data/catalog');
  if (fs.existsSync(catDir)) {
    for (const cf of fs.readdirSync(catDir).filter((f) => f.endsWith('.ts'))) {
      const txt = fs.readFileSync(path.join(catDir, cf), 'utf8');
      const blocks = txt.split(/\{\s*id:\s*["']/);
      for (let i = 1; i < blocks.length; i++) {
        const idM = blocks[i].match(/^([^"']+)["']/);
        const scoreM = blocks[i].match(/scoreUrl:\s*["']\/scores\/([^"']+)\.json["']/);
        const bpmM = blocks[i].match(/bpm:\s*([0-9.]+)/);
        const id = idM?.[1];
        const scoreId = scoreM?.[1];
        if (scoreId && id) catalogIdByScoreId[scoreId] = id;
        if (bpmM) {
          const bpm = Number(bpmM[1]);
          if (Number.isFinite(bpm) && bpm > 0) {
            if (id) bpmById[id] = bpm;
            if (scoreId) bpmById[scoreId] = bpm;
          }
        }
      }
    }
  }
  const slugById = Object.create(null);
  const slugPath = path.join(ROOT, 'src/data/songSlugs.ts');
  if (fs.existsSync(slugPath)) {
    const src = fs.readFileSync(slugPath, 'utf8');
    const re = /"([a-z0-9-]+)"\s*:\s*"([a-z0-9-]+)"/g;
    let m;
    while ((m = re.exec(src)) !== null) {
      slugById[m[1]] = m[2];
    }
  }
  return { bpmById, catalogIdByScoreId, slugById };
}

// ---------------------------------------------------------------------------
// Worker Thread Simulation Engine
// ---------------------------------------------------------------------------
async function runWorker() {
  if (typeof globalThis.document === 'undefined') {
    globalThis.document = {
      createElement: () => ({
        width: 0,
        height: 0,
        getContext: () => ({
          font: '',
          textAlign: 'center',
          textBaseline: 'middle',
          fillStyle: '',
          strokeStyle: '',
          lineWidth: 1,
          shadowColor: '',
          shadowBlur: 0,
          createRadialGradient: () => ({ addColorStop: () => {} }),
          fillRect: () => {},
          clearRect: () => {},
          measureText: (t) => ({ width: (t || '').length * 24 }),
          beginPath: () => {},
          moveTo: () => {},
          lineTo: () => {},
          arc: () => {},
          closePath: () => {},
          fill: () => {},
          stroke: () => {},
          fillText: () => {},
        }),
      }),
    };
  }

  const { bundlePath, leftNodes, rightNodes, stripFingers } = workerData;
  const mod = await import('file:///' + bundlePath.replace(/\\/g, '/'));
  const {
    THREE: T3,
    TranslucentHands3D,
    getCachedKeySpec,
    WHITE_KEY_PITCH,
    WHITE_KEY_TOP_Y,
    BLACK_KEY_HEIGHT,
    KEY_BACK_Z,
    BLACK_KEY_DEPTH,
    KEY_FRONT_Z,
    assignRolledVoices,
    IDLE_YIELD_PALM_SEPARATION_X,
    FINGER_TIP_SKIN_RADIUS,
    FINGER_J1_SKIN_RADIUS,
    FINGER_J2_SKIN_RADIUS,
    FINGER_FOOTPRINT_RX,
    FINGER_FOOTPRINT_RZ,
    getKeySurfaceHeightAt,
  } = mod;

  TranslucentHands3D.prototype.loadHandGLB = () => {};

  const buildRigScene = (nodes) => {
    const root = new T3.Group();
    const bones = [];
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      if (!n.name || n.name === 'Armature' || n.name.includes('Mesh') || n.name.includes('Hand')) continue;
      const b = new T3.Bone();
      b.name = n.name;
      if (n.translation) b.position.set(n.translation[0], n.translation[1], n.translation[2]);
      if (n.rotation) b.quaternion.set(n.rotation[0], n.rotation[1], n.rotation[2], n.rotation[3]);
      bones.push(b);
      root.add(b);
    }
    const sm = new T3.SkinnedMesh(new T3.BufferGeometry(), new T3.MeshBasicMaterial());
    sm.skeleton = new T3.Skeleton(bones);
    root.add(sm);
    return root;
  };

  const kb = {
    getKeyStrikePoint(midi, out) {
      const spec = getCachedKeySpec(midi);
      const yBase = spec.isBlack ? WHITE_KEY_TOP_Y + BLACK_KEY_HEIGHT : WHITE_KEY_TOP_Y;
      const z = spec.isBlack ? KEY_BACK_Z + BLACK_KEY_DEPTH * 0.56 : KEY_FRONT_Z - 0.34;
      out.set(spec.x, yBase - 0.085, z);
      return out;
    },
  };

  const settings = {
    mode: 'waterfall',
    showHands: true,
    showDynamics: true,
    handMode: 'both',
    noteBadgeMode: 'none',
    solfegeSystem: 'fixed',
    playbackSpeed: 1.0,
    cameraPreset: 'classic',
    keyLabelMode: 'none',
    audioEngine: 'synth',
    vocalSolfegeMode: 'off',
  };

  const hands = new TranslucentHands3D();
  hands.setupRigFromGLTF(hands.leftRig, buildRigScene(leftNodes));
  hands.setupRigFromGLTF(hands.rightRig, buildRigScene(rightNodes));

  const resetRigState = (rig) => {
    const startX = rig.hand === 'right' ? 0.55 : -1.4;
    const startY = WHITE_KEY_TOP_Y + 0.62;
    const startZ = KEY_FRONT_Z + 0.9;
    rig.poseIndex = -1;
    rig.motion = 0;
    rig.lastSettled = false;
    rig.lastBeat = Number.NaN;
    rig.prevDisplayBeat = Number.NaN;
    rig.prevDisplaySong = undefined;
    rig.displayPalmY = startY;
    rig.displayPalmVelY = 0;
    rig.displayPalmInit = false;
    rig.lastActiveSig = 0;
    rig.lastUpcomingSig = 0;
    rig.lastSettingsSig = 0;
    rig.lastIsPlaying = false;
    rig.lastMuted = false;
    rig.inputsChanged = true;
    rig.hasActive = false;
    rig.activeMeanX = startX;
    rig.hasCrossover = false;
    rig.targetRest = 0.8;
    rig.idleYield = 1;
    rig.nextBeatDist = Infinity;
    rig.idleYieldParkX = null;
    rig.targetWeight = 0;
    rig.smoothPalmCenter.set(startX, startY, startZ);
    rig.smoothPalmSpreadX = 1.0;
    rig.smoothYaw = 0;
    rig.palmCenter.set(startX, startY, startZ);
    rig.targetPalmX = startX;
    rig.targetPalmY = startY;
    rig.targetPalmZ = startZ;
    rig.currentPalmSpreadX = 1.0;
    rig.targetPalmSpreadX = 1.0;
    rig.currentRoll = 0;
    rig.targetRoll = 0;
    rig.currentYaw = 0;
    rig.targetYaw = 0;
    rig.currentPitch = 0.04;
    rig.targetPitch = 0.04;
    rig.crossoverArc = 0;
    rig.restFactor = 0.8;
    rig.weightImpulse = 0;
    rig.prevActiveIds.length = 0;
    rig.onsetDipAge = -1;
    rig.onsetDipTau = 0.032;
    rig.onsetDipAmpY = 0;
    rig.onsetDipAmpPitch = 0;
    rig.onsetPulseCarryY = 0;
    rig.onsetPulseCarryPitch = 0;
    rig.onsetPulseY = 0;
    rig.onsetPulsePitch = 0;
    rig.reattackPalmLiftY = 0;
    rig.currentOpacity = 0.78;
    rig.collisionX = 0;
    rig.plannedX = startX;
    rig.holdKey = '';
    rig.holdDurationSec = 0;
    rig.solvedValid = false;
    for (let i = 0; i < rig.chains.length; i++) {
      const ch = rig.chains[i];
      ch.displayTipInit = false;
      ch.displayTipVelLocal.set(0, 0, 0);
      ch.wasActiveLastFrame = false;
      ch.isReattacking = false;
      ch.currentGlow = 0;
      ch.targetGlow = 0;
      ch.isActive = false;
      ch.lastActiveMidi = null;
    }
  };

  const getActiveAtBinary = (notes, beat) => {
    let lo = 0;
    let hi = notes.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (notes[mid].startBeat <= beat + BEAT_EPS) lo = mid + 1;
      else hi = mid;
    }
    const out = [];
    for (let i = lo - 1; i >= 0; i--) {
      const n = notes[i];
      if (n.startBeat + Math.max(0.01, n.durationBeats) > beat + BEAT_EPS) out.push(n);
      else if (beat - n.startBeat > 24) break;
    }
    return out;
  };

  const pickDangerBeats = (song) => {
    const notes = song.notes;
    const onsetSet = new Set();
    for (let i = 0; i < notes.length; i++) {
      onsetSet.add(Math.round(notes[i].startBeat * 1000) / 1000);
    }
    const allOnsets = Array.from(onsetSet).sort((a, b) => a - b);
    const step = Math.max(1, Math.floor(allOnsets.length / 80));
    let bestChordBeat = null;
    let bestChordScore = -1;
    let bestCloseBeat = null;
    let bestCloseGap = Infinity;
    let bestIdleBeat = null;
    let bestIdleGap = Infinity;
    let ptr = 0;
    let lastLeftX = -2.0;
    let lastRightX = 1.0;

    for (let oi = 0; oi < allOnsets.length; oi += step) {
      const b = allOnsets[oi] + 0.05;
      while (ptr < notes.length && notes[ptr].startBeat + Math.max(0.01, notes[ptr].durationBeats) <= b - BEAT_EPS) {
        ptr++;
      }
      let lMin = Infinity;
      let lMax = -Infinity;
      let lCnt = 0;
      let rMin = Infinity;
      let rMax = -Infinity;
      let rCnt = 0;
      for (let j = ptr; j < notes.length && notes[j].startBeat <= b + BEAT_EPS; j++) {
        const n = notes[j];
        if (n.startBeat + Math.max(0.01, n.durationBeats) <= b + BEAT_EPS) continue;
        if (n.hand === 'left') {
          if (n.midi < lMin) lMin = n.midi;
          if (n.midi > lMax) lMax = n.midi;
          lCnt++;
        } else {
          if (n.midi < rMin) rMin = n.midi;
          if (n.midi > rMax) rMax = n.midi;
          rCnt++;
        }
      }
      if (lCnt > 0) lastLeftX = 0.5 * (getCachedKeySpec(lMin).x + getCachedKeySpec(lMax).x);
      if (rCnt > 0) lastRightX = 0.5 * (getCachedKeySpec(rMin).x + getCachedKeySpec(rMax).x);
      const lSpan = lCnt >= 2 ? lMax - lMin : 0;
      const rSpan = rCnt >= 2 ? rMax - rMin : 0;
      const chordScore = (lCnt >= 3 ? lSpan + 4 : lSpan) + (rCnt >= 3 ? rSpan + 4 : rSpan);
      if (chordScore > bestChordScore) {
        bestChordScore = chordScore;
        bestChordBeat = b;
      }
      if (lCnt > 0 && rCnt > 0) {
        const g = getCachedKeySpec(rMin).x - getCachedKeySpec(lMax).x;
        if (g >= -0.05 && g < bestCloseGap) {
          bestCloseGap = g;
          bestCloseBeat = b;
        }
      }
      if ((lCnt === 0 && rCnt > 0) || (rCnt === 0 && lCnt > 0)) {
        const g = Math.abs(lastRightX - lastLeftX);
        if (g < bestIdleGap) {
          bestIdleGap = g;
          bestIdleBeat = b;
        }
      }
    }

    const chosen = [];
    const add = (b) => {
      if (b !== null && Number.isFinite(b) && !chosen.some((x) => Math.abs(x - b) < 0.25)) {
        chosen.push(b);
      }
    };
    if (song.id === 'ost-merry-christmas-mr-lawrence') {
      add(0.5);
      add(4.5);
      add(16.1);
    }
    if (song.id === 'pop-famous-jj-jiangnan') {
      add(10.0);
      add(14.0);
      add(63.15);
      add(194.55);
    }
    if (song.id === 'ost-film-let-it-go') {
      add(16.0);
      add(64.0);
      add(128.0);
    }
    if (song.id === 'mxl-beethoven-symphony-5') {
      add(12.5);
      add(13.0);
      add(13.5);
    }
    add(bestCloseBeat);
    add(bestChordBeat);
    add(bestIdleBeat);
    if (allOnsets.length > 0) {
      add(allOnsets[0] + 0.05);
      add(allOnsets[Math.floor(allOnsets.length * 0.5)] + 0.05);
      add(allOnsets[allOnsets.length - 1] + 0.05);
    }
    return chosen.slice(0, 5);
  };

  function buildPoseWindows(poses, bpm) {
    const secPerBeat = 60 / Math.max(1, bpm);
    const windows = [];
    for (let i = 0; i < poses.length; i++) {
      const p = poses[i];
      let releaseBeat = p.beat;
      const midiSet = [];
      let hasFreshOnset = false;
      let centerXSum = 0;
      const notesSorted = p.notes.slice().sort((a, b) => a.midi - b.midi || a.finger - b.finger);
      for (let k = 0; k < notesSorted.length; k++) {
        const n = notesSorted[k];
        if (n.release > releaseBeat) releaseBeat = n.release;
        if (!midiSet.includes(n.midi)) midiSet.push(n.midi);
        if (Math.abs(n.startBeat - p.beat) < BEAT_EPS) hasFreshOnset = true;
        centerXSum += getCachedKeySpec(n.midi).x;
      }
      midiSet.sort((a, b) => a - b);
      windows.push({
        startSec: p.beat * secPerBeat,
        releaseSec: releaseBeat * secPerBeat,
        startBeat: p.beat,
        releaseBeat,
        midis: midiSet,
        notesSorted,
        hasFreshOnset,
        centerXKeys: notesSorted.length > 0 ? centerXSum / notesSorted.length / WHITE_KEY_PITCH : 0,
      });
    }
    return windows;
  }

  function buildReattackWindows(poseWindows) {
    const windows = [];
    let cur = null;
    for (let i = 0; i + 1 < poseWindows.length; i++) {
      const a = poseWindows[i];
      const b = poseWindows[i + 1];
      const ioiSec = b.startSec - a.startSec;
      const sameMidisAndFingers =
        a.hasFreshOnset &&
        b.hasFreshOnset &&
        a.notesSorted.length > 0 &&
        a.notesSorted.length === b.notesSorted.length &&
        a.notesSorted.every((nA, idx) => {
          const nB = b.notesSorted[idx];
          if (nA.midi !== nB.midi || nA.finger !== nB.finger) return false;
          // Require unchanged held-chord set (any note held into b must be the same sustained note from a)
          const bIsHeld = nB.startBeat < b.startBeat - BEAT_EPS;
          return !bIsHeld || nA.id === nB.id;
        });
      if (sameMidisAndFingers && ioiSec > 0 && ioiSec <= REATTACK_MAX_IOI_SEC + 1e-6) {
        const winStart = a.startSec + Math.min(0.03, ioiSec * 0.2);
        const winEnd = b.startSec;
        if (!cur || winStart > cur.endSec + 0.05) {
          cur = {
            startSec: winStart,
            endSec: winEnd,
            startBeat: a.startBeat,
            endBeat: b.startBeat,
            minX: Infinity,
            maxX: -Infinity,
            minY: Infinity,
            maxY: -Infinity,
          };
          windows.push(cur);
        } else {
          cur.endSec = winEnd;
          cur.endBeat = b.startBeat;
        }
      }
    }
    return windows;
  }

  function createHandTracker(hand, poseWindows, reattackWindows, rawNotes) {
    const ownNotes = rawNotes
      .filter((n) => n.hand === hand)
      .map((n) => ({
        startBeat: n.startBeat,
        xKeys: getCachedKeySpec(n.midi).x / WHITE_KEY_PITCH,
      }));
    return {
      hand,
      poseWindows,
      poseCursor: 0,
      reattackWindows,
      reattackCursor: 0,
      ownNotes,

      prevPalmX: 0,
      prevPalmY: 0,
      prevPalmZ: 0,
      prevYaw: 0,
      prevPitch: 0,
      prevRoll: 0,
      hasPrev: false,

      // Pending 1-frame lookbehind for smooth bell-curve vs discontinuous snap teleport detection
      hasPendingVel: false,
      pendingSec: 0,
      pendingBeat: 0,
      pendingFromX: 0,
      pendingToX: 0,
      pendingDxKeys: 0,
      pendingVelKeys: 0,
      pendingReqJumpVel: 0,
      prevFrameVelKeys: 0,

      // Idle drift tracker
      inIdleWindow: false,
      idleStartBeat: 0,
      idleStartSec: 0,
      idleMinX: 0,
      idleMaxX: 0,
      idleMinY: 0,
      idleMaxY: 0,
      idleMinZ: 0,
      idleMaxZ: 0,

      // Chord hold jitter tracker (18 channels: palm x,y,z + 5 tips x,y,z)
      holdKey: '',
      holdStartSec: 0,
      holdStartBeat: 0,
      holdFrames: [],

      // Boomerang history buffer (circular or sliced every frame <= 0.6s)
      history: [],
      boomerangCooldownUntilSec: -Infinity,

      // Per-finger keystroke attack/release travel timestamps
      fingerActiveStartSec: new Float64Array(5).fill(-Infinity),
      fingerLastReleaseSec: new Float64Array(5).fill(-Infinity),
      fingerWasActive: new Uint8Array(5),
      fingerLastMidi: new Int16Array(5).fill(-1),
    };
  }

  function flushIdleWindow(tr, curBeat, curSec, metrics, samples, songId) {
    if (!tr.inIdleWindow) return;
    tr.inIdleWindow = false;
    const dx = tr.idleMaxX - tr.idleMinX;
    const dy = tr.idleMaxY - tr.idleMinY;
    const dz = tr.idleMaxZ - tr.idleMinZ;
    const drift = Math.hypot(dx, dy, dz);
    if (drift > metrics.maxIdleDriftMeters) metrics.maxIdleDriftMeters = drift;
    if (drift > IDLE_DRIFT_MAX_METERS) {
      metrics.idleDriftEvents++;
      if (samples.idleDrift.length < 10) {
        samples.idleDrift.push({
          songId,
          hand: tr.hand,
          beatStart: +tr.idleStartBeat.toFixed(2),
          beatEnd: +curBeat.toFixed(2),
          secStart: +tr.idleStartSec.toFixed(2),
          secEnd: +curSec.toFixed(2),
          drift: +drift.toFixed(4),
          dx: +dx.toFixed(4),
          dy: +dy.toFixed(4),
          dz: +dz.toFixed(4),
        });
      }
    }
  }

  function flushPendingTeleport(tr, nextVelKeys, metrics, samples, songId) {
    if (!tr.hasPendingVel) return;
    tr.hasPendingVel = false;
    const velKeys = tr.pendingVelKeys;
    const dxKeys = tr.pendingDxKeys;
    const reqThreshold = Math.max(TELEPORT_VEL_KEYS_PER_SEC, 2.25 * tr.pendingReqJumpVel);
    const overReqVel = velKeys > reqThreshold;
    const discontSnap =
      velKeys > 120 &&
      (dxKeys > 3.5 || (tr.prevFrameVelKeys < 0.4 * velKeys && nextVelKeys < 0.4 * velKeys));
    if (overReqVel || discontSnap) {
      metrics.teleports++;
      if (samples.teleports.length < 10) {
        samples.teleports.push({
          songId,
          hand: tr.hand,
          beat: +tr.pendingBeat.toFixed(2),
          sec: +tr.pendingSec.toFixed(2),
          velKeysPerSec: +velKeys.toFixed(1),
          reqJumpVel: +tr.pendingReqJumpVel.toFixed(1),
          fromX: +tr.pendingFromX.toFixed(3),
          toX: +tr.pendingToX.toFixed(3),
        });
      }
    }
    tr.prevFrameVelKeys = velKeys;
  }

  function flushHoldWindow(tr, curBeat, curSec, metrics, samples, songId) {
    if (!tr.holdKey) return;
    const dur = curSec - tr.holdStartSec;
    if (dur >= CHORD_HOLD_MIN_SEC && tr.holdFrames.length >= 3) {
      const cutoffSec = curSec - CHORD_HOLD_PRE_RELEASE_SEC;
      const lastVal = new Float64Array(18);
      const lastExtreme = new Float64Array(18);
      const dir = new Int8Array(18);
      let activeMask = 0;
      let hasReversal = false;
      let maxReversalAmp = 0;

      for (let fi = 0; fi < tr.holdFrames.length; fi++) {
        const fr = tr.holdFrames[fi];
        if (fr.sec > cutoffSec) break;
        const vals = fr.vals;
        const mask = fr.mask;
        if (activeMask !== mask) {
          activeMask = mask;
          for (let c = 0; c < 18; c++) {
            lastVal[c] = vals[c];
            lastExtreme[c] = vals[c];
            dir[c] = 0;
          }
          continue;
        }
        for (let c = 0; c < 18; c++) {
          if ((mask & (1 << c)) === 0) continue;
          const v = vals[c];
          const d = v - lastVal[c];
          if (Math.abs(d) > 1e-4) {
            const curDir = d > 0 ? 1 : -1;
            if (dir[c] !== 0 && curDir !== dir[c]) {
              const amp = Math.abs(v - lastExtreme[c]);
              hasReversal = true;
              if (amp > maxReversalAmp) maxReversalAmp = amp;
              lastExtreme[c] = lastVal[c];
            }
            dir[c] = curDir;
          }
          lastVal[c] = v;
        }
      }

      if (hasReversal) {
        if (maxReversalAmp > metrics.maxChordHoldJitter) {
          metrics.maxChordHoldJitter = maxReversalAmp;
        }
        if (maxReversalAmp > CHORD_HOLD_MAX_JITTER) {
          metrics.chordHoldJitterEvents++;
          if (samples.chordHoldJitter.length < 10) {
            samples.chordHoldJitter.push({
              songId,
              hand: tr.hand,
              beatStart: +tr.holdStartBeat.toFixed(2),
              beatEnd: +curBeat.toFixed(2),
              secStart: +tr.holdStartSec.toFixed(2),
              secEnd: +curSec.toFixed(2),
              amp: +maxReversalAmp.toFixed(4),
            });
          }
        }
      }
    }
    tr.holdKey = '';
    tr.holdFrames.length = 0;
  }

  function runSong(task) {
    const raw = JSON.parse(fs.readFileSync(task.filePath, 'utf8'));
    if (!raw?.notes?.length) return null;

    const bpm = raw.bpm || task.bpm || 100;
    const secPerBeat = 60 / Math.max(1, bpm);

    const preparedNotes = raw.notes
      .map((n, idx) => {
        const cloned = {
          id: n.id ?? `${task.id}-${idx}`,
          midi: n.midi,
          startBeat: n.startBeat,
          durationBeats: n.durationBeats > 0 ? n.durationBeats : 0.05,
          velocity: n.velocity ?? 0.72,
          hand: n.hand ?? (n.midi >= 60 ? 'right' : 'left'),
          finger: stripFingers ? undefined : n.finger,
          accidental: n.accidental,
          isCrossover: n.isCrossover,
        };
        if (stripFingers) delete cloned.finger;
        return cloned;
      })
      .sort((a, b) => a.startBeat - b.startBeat || a.midi - b.midi);

    const song = {
      id: task.id,
      bpm,
      totalBeats: raw.totalBeats || preparedNotes[preparedNotes.length - 1].startBeat + 4,
      notes: assignRolledVoices(preparedNotes),
      pedalEvents: raw.pedalEvents || [],
      dynamics: raw.dynamics || [],
      keySignature: raw.keySignature || {
        tonic: 'C',
        mode: 'major',
        sharps: 0,
        labelZh: 'C',
        labelEn: 'C',
      },
    };

    let lastNoteEndBeat = 0;
    for (let i = 0; i < song.notes.length; i++) {
      const e = song.notes[i].startBeat + Math.max(0.01, song.notes[i].durationBeats);
      if (e > lastNoteEndBeat) lastNoteEndBeat = e;
    }
    const totalTimelineBeats = Math.max(song.totalBeats, lastNoteEndBeat);
    const songDurationSec = totalTimelineBeats * secPerBeat;
    const lastActiveSec = lastNoteEndBeat * secPerBeat;

    // Reset rigs & settle at pre-roll entry (-0.5s)
    resetRigState(hands.leftRig);
    resetRigState(hands.rightRig);

    const preRollBeat = -PRE_ROLL_SEC / secPerBeat;
    const initSnap = hands.contactSnapshot(
      {
        isPlaying: false,
        currentBeat: preRollBeat,
        totalBeats: totalTimelineBeats,
        currentTimeSec: -PRE_ROLL_SEC,
        totalTimeSec: songDurationSec,
        currentMeasure: 0,
        currentBeatInMeasure: 0,
        activeNotes: [],
        upcomingNotes: [],
        pedalActive: false,
        effectiveBpm: bpm,
      },
      song,
      settings,
    );
    for (let w = 0; w < 20; w++) {
      hands.update(DT, initSnap, settings, kb, song.keySignature);
    }

    const leftPoseWin = buildPoseWindows(hands.leftRig.poses, bpm);
    const rightPoseWin = buildPoseWindows(hands.rightRig.poses, bpm);
    const leftReattack = buildReattackWindows(leftPoseWin);
    const rightReattack = buildReattackWindows(rightPoseWin);

    const trL = createHandTracker('left', leftPoseWin, leftReattack, song.notes);
    const trR = createHandTracker('right', rightPoseWin, rightReattack, song.notes);

    const metrics = {
      idleDriftEvents: 0,
      maxIdleDriftMeters: 0,
      chordHoldJitterEvents: 0,
      maxChordHoldJitter: 0,
      repeatedNoteWhiplashEvents: 0,
      endOfPieceTeleportEvents: 0,
      teleports: 0,
      boomerangs: 0,
      activeBlackKeySideClip: 0,
      fingerCapsuleSelfIntersect: 0,
      twoHandCollision: 0,
      thumbCrossDefects: 0,
      lateralCrowding: 0,
      sameKeyMultiFinger: 0,
      activeFloat: 0,
      idleTipClip: 0,
      palmUndersideClip: 0,
      activeDeepClip: 0,
      outOfBoundsZ: 0,
      maxErrKeys: 0,
      maxPalmVelKeysPerSec: 0,
      maxPalmVelZMps: 0,
      nonConvergingPausedFrames: 0,
    };

    const samples = {
      idleDrift: [],
      chordHoldJitter: [],
      repeatedNoteWhiplash: [],
      endOfPieceTeleport: [],
      teleports: [],
      boomerangs: [],
      biomech: [],
      nonConvergingPaused: [],
    };

    const totalFrames = Math.max(1, Math.ceil((songDurationSec + PRE_ROLL_SEC + TAIL_SEC) / DT));
    const activePool = [];
    let noteCursor = 0;
    const simNotes = song.notes;

    const snapInput = {
      isPlaying: true,
      currentBeat: 0,
      totalBeats: totalTimelineBeats,
      currentTimeSec: 0,
      totalTimeSec: songDurationSec,
      currentMeasure: 1,
      currentBeatInMeasure: 0,
      activeNotes: activePool,
      upcomingNotes: [],
      pedalActive: false,
      effectiveBpm: bpm,
    };

    const stepTrackerFrame = (tr, otherTr, rig, otherRig, curSec, curBeat) => {
      const px = rig.palmCenter.x;
      const py = rig.palmCenter.y;
      const pz = rig.palmCenter.z;
      const yaw = rig.currentYaw;
      const pitch = rig.currentPitch;
      const roll = rig.currentRoll;

      // Advance poseCursor first so both teleports & idleDrift see up-to-date pose context
      while (
        tr.poseCursor + 1 < tr.poseWindows.length &&
        tr.poseWindows[tr.poseCursor].releaseSec <= curSec - 1e-6
      ) {
        tr.poseCursor++;
      }

      if (tr.hasPrev) {
        const dxKeys = Math.abs(px - tr.prevPalmX) / WHITE_KEY_PITCH;
        const d3Keys = Math.hypot(px - tr.prevPalmX, py - tr.prevPalmY, pz - tr.prevPalmZ) / WHITE_KEY_PITCH;
        const velKeys = dxKeys / DT;
        const vel3Keys = d3Keys / DT;
        const velZMps = Math.abs(pz - tr.prevPalmZ) / DT;
        if (velKeys > metrics.maxPalmVelKeysPerSec) metrics.maxPalmVelKeysPerSec = velKeys;
        if (velZMps > metrics.maxPalmVelZMps) metrics.maxPalmVelZMps = velZMps;

        // Compute requiredJumpVelKeysPerSec from active-note key-center shifts across any pose gap covering curSec
        let reqJumpVel = 0;
        for (let pi = Math.max(0, tr.poseCursor - 2); pi + 1 < tr.poseWindows.length; pi++) {
          const pA = tr.poseWindows[pi];
          const pB = tr.poseWindows[pi + 1];
          const transStart = Math.min(pA.releaseSec, pB.startSec) - 0.12;
          const transEnd = pB.startSec + 0.12;
          if (pA.startSec > curSec + 0.15) break;
          if (curSec >= transStart && curSec <= transEnd) {
            const gapSec =
              pB.startSec > pA.releaseSec + 1e-4
                ? pB.startSec - pA.releaseSec
                : pB.startSec - pA.startSec;
            const deltaCenterKeys = Math.abs(pB.centerXKeys - pA.centerXKeys);
            const v = deltaCenterKeys / Math.max(0.08, gapSec);
            if (v > reqJumpVel) reqJumpVel = v;
          }
        }

        flushPendingTeleport(tr, velKeys, metrics, samples, song.id);
        tr.hasPendingVel = true;
        tr.pendingSec = curSec;
        tr.pendingBeat = curBeat;
        tr.pendingFromX = tr.prevPalmX;
        tr.pendingToX = px;
        tr.pendingDxKeys = dxKeys;
        tr.pendingVelKeys = velKeys;
        tr.pendingReqJumpVel = reqJumpVel;

        if (curSec >= lastActiveSec - 0.05) {
          const rotVel =
            Math.max(
              Math.abs(yaw - tr.prevYaw),
              Math.abs(pitch - tr.prevPitch),
              Math.abs(roll - tr.prevRoll),
            ) / DT;
          if (vel3Keys > TAIL_MAX_VEL_KEYS_PER_SEC || rotVel > TAIL_MAX_ROT_VEL_RAD_PER_SEC) {
            metrics.endOfPieceTeleportEvents++;
            if (samples.endOfPieceTeleport.length < 10) {
              samples.endOfPieceTeleport.push({
                songId: song.id,
                hand: tr.hand,
                beat: +curBeat.toFixed(2),
                sec: +curSec.toFixed(2),
                vel3Keys: +vel3Keys.toFixed(2),
                rotVel: +rotVel.toFixed(2),
              });
            }
          }
        }
      }

      // Boomerang check (0.6s window)
      const xSt = (px / WHITE_KEY_PITCH) * (12 / 7);
      tr.history.push({ sec: curSec, xSt, beat: curBeat });
      while (tr.history.length > 0 && curSec - tr.history[0].sec > BOOMERANG_WINDOW_SEC) {
        tr.history.shift();
      }
      if (curSec >= tr.boomerangCooldownUntilSec && tr.history.length >= 4) {
        let minEntry = tr.history[0];
        let maxEntry = tr.history[0];
        for (let k = 1; k < tr.history.length - 1; k++) {
          if (tr.history[k].xSt < minEntry.xSt) minEntry = tr.history[k];
          if (tr.history[k].xSt > maxEntry.xSt) maxEntry = tr.history[k];
        }
        const checkPeak = (peakEntry) => {
          const dBack = Math.abs(xSt - peakEntry.xSt);
          if (dBack < BOOMERANG_JUMP_ST) return false;
          for (let k = 0; k < tr.history.length; k++) {
            const early = tr.history[k];
            if (early.sec >= peakEntry.sec) break;
            const dOut = Math.abs(peakEntry.xSt - early.xSt);
            if (
              dOut >= BOOMERANG_JUMP_ST &&
              Math.sign(peakEntry.xSt - early.xSt) === -Math.sign(xSt - peakEntry.xSt) &&
              Math.abs(xSt - early.xSt) <= BOOMERANG_RETURN_ST
            ) {
              // Confirm own-hand score notes didn't span >= 15 st in this window
              const wStartB = early.beat - 0.15;
              const wEndB = curBeat + 0.15;
              let minOwn = Infinity;
              let maxOwn = -Infinity;
              for (let m = 0; m < tr.ownNotes.length; m++) {
                const on = tr.ownNotes[m];
                if (on.startBeat < wStartB) continue;
                if (on.startBeat > wEndB) break;
                const st = on.xKeys * (12 / 7);
                if (st < minOwn) minOwn = st;
                if (st > maxOwn) maxOwn = st;
              }
              if (maxOwn - minOwn < BOOMERANG_JUMP_ST - 2) {
                metrics.boomerangs++;
                tr.boomerangCooldownUntilSec = curSec + 0.35;
                if (samples.boomerangs.length < 10) {
                  samples.boomerangs.push({
                    songId: song.id,
                    hand: tr.hand,
                    beat: +curBeat.toFixed(2),
                    sec: +curSec.toFixed(2),
                    jumpSt: +Math.max(dOut, dBack).toFixed(1),
                  });
                }
                return true;
              }
            }
          }
          return false;
        };
        if (!checkPeak(maxEntry)) checkPeak(minEntry);
      }

      // Idle drift check (>= 0.8s inactive gap, outside 0.30s post-release settle, outside 0.45s prep & active opp yield)
      let prevReleaseSec = -Infinity;
      let nextStartSec = Infinity;
      for (let pi = Math.max(0, tr.poseCursor - 1); pi < tr.poseWindows.length; pi++) {
        const w = tr.poseWindows[pi];
        if (w.startSec <= curSec + 1e-6) {
          if (w.releaseSec > prevReleaseSec) prevReleaseSec = w.releaseSec;
        } else {
          nextStartSec = w.startSec;
          break;
        }
      }
      const gapSec = nextStartSec - prevReleaseSec;
      const sinceRelease = curSec - prevReleaseSec;
      const toNextAttack = nextStartSec - curSec;
      let otherActiveOrPhrasing = false;
      if (otherRig && !otherRig.lastMuted) {
        if (otherRig.hasActive) {
          otherActiveOrPhrasing = true;
        } else {
          let oPrevRel = -Infinity;
          let oNextStart = Infinity;
          for (let pi = Math.max(0, otherTr.poseCursor - 1); pi < otherTr.poseWindows.length; pi++) {
            const ow = otherTr.poseWindows[pi];
            if (ow.startSec <= curSec + 1e-6) {
              if (ow.releaseSec > oPrevRel) oPrevRel = ow.releaseSec;
            } else {
              oNextStart = ow.startSec;
              break;
            }
          }
          otherActiveOrPhrasing =
            oPrevRel >= curSec - IDLE_DRIFT_SETTLE_SEC || oNextStart <= curSec + IDLE_DRIFT_PREP_SEC;
        }
      }
      const oppCloseYield =
        otherActiveOrPhrasing &&
        Math.abs(hands.rightRig.palmCenter.x - hands.leftRig.palmCenter.x) <=
          IDLE_YIELD_PALM_SEPARATION_X + 0.35;
      const inSteadyIdle =
        !rig.hasActive &&
        curSec >= 0 &&
        curSec <= lastActiveSec &&
        gapSec >= IDLE_DRIFT_MIN_GAP_SEC &&
        sinceRelease >= IDLE_DRIFT_SETTLE_SEC &&
        toNextAttack >= IDLE_DRIFT_PREP_SEC &&
        !oppCloseYield;

      if (inSteadyIdle) {
        if (!tr.inIdleWindow) {
          tr.inIdleWindow = true;
          tr.idleStartBeat = curBeat;
          tr.idleStartSec = curSec;
          tr.idleMinX = px;
          tr.idleMaxX = px;
          tr.idleMinY = py;
          tr.idleMaxY = py;
          tr.idleMinZ = pz;
          tr.idleMaxZ = pz;
        } else {
          if (px < tr.idleMinX) tr.idleMinX = px;
          if (px > tr.idleMaxX) tr.idleMaxX = px;
          if (py < tr.idleMinY) tr.idleMinY = py;
          if (py > tr.idleMaxY) tr.idleMaxY = py;
          if (pz < tr.idleMinZ) tr.idleMinZ = pz;
          if (pz > tr.idleMaxZ) tr.idleMaxZ = pz;
        }
      } else {
        flushIdleWindow(tr, curBeat, curSec, metrics, samples, song.id);
      }

      // Held chord jitter check (duration >= 0.45s, window [holdStart + 0.22s, holdEnd - 0.10s])
      let holdKey = '';
      if (rig.hasActive && rig.activeNotes.length > 0) {
        for (let i = 0; i < rig.activeNotes.length; i++) {
          if (i) holdKey += ',';
          holdKey += rig.activeNotes[i].id;
        }
      }
      if (holdKey && holdKey === tr.holdKey) {
        if (curSec - tr.holdStartSec >= CHORD_HOLD_ONSET_SETTLE_SEC) {
          const vals = [px, py, pz];
          let mask = 0b111;
          for (let ci = 0; ci < 5; ci++) {
            const ch = rig.chains[ci];
            const base = 3 + ci * 3;
            vals[base] = ch.lastTipWorld.x;
            vals[base + 1] = ch.lastTipWorld.y;
            vals[base + 2] = ch.lastTipWorld.z;
            if (ch.isActive) mask |= 7 << base;
          }
          tr.holdFrames.push({ sec: curSec, vals, mask });
        }
      } else {
        flushHoldWindow(tr, curBeat, curSec, metrics, samples, song.id);
        if (holdKey) {
          tr.holdKey = holdKey;
          tr.holdStartSec = curSec;
          tr.holdStartBeat = curBeat;
          tr.holdFrames.length = 0;
        }
      }

      // Same-key repeated-attack whiplash & vertical bounce check
      while (
        tr.reattackCursor < tr.reattackWindows.length &&
        tr.reattackWindows[tr.reattackCursor].endSec < curSec
      ) {
        const w = tr.reattackWindows[tr.reattackCursor];
        if (w.maxX >= w.minX) {
          const spanXKeys = (w.maxX - w.minX) / WHITE_KEY_PITCH;
          const spanY = w.maxY - w.minY;
          if (spanXKeys > REATTACK_MAX_PALM_X_KEYS || spanY > REATTACK_MAX_PALM_Y) {
            metrics.repeatedNoteWhiplashEvents++;
            if (samples.repeatedNoteWhiplash.length < 10) {
              samples.repeatedNoteWhiplash.push({
                songId: song.id,
                hand: tr.hand,
                beatStart: +w.startBeat.toFixed(2),
                beatEnd: +w.endBeat.toFixed(2),
                spanXKeys: +spanXKeys.toFixed(3),
                spanY: +spanY.toFixed(3),
              });
            }
          }
        }
        tr.reattackCursor++;
      }
      if (tr.reattackCursor < tr.reattackWindows.length) {
        const w = tr.reattackWindows[tr.reattackCursor];
        if (curSec >= w.startSec && curSec <= w.endSec) {
          if (px < w.minX) w.minX = px;
          if (px > w.maxX) w.maxX = px;
          if (py < w.minY) w.minY = py;
          if (py > w.maxY) w.maxY = py;
        }
      }

      tr.prevPalmX = px;
      tr.prevPalmY = py;
      tr.prevPalmZ = pz;
      tr.prevYaw = yaw;
      tr.prevPitch = pitch;
      tr.prevRoll = roll;
      tr.hasPrev = true;
    };

    const KEYSTROKE_TRAVEL_GRACE_SEC = 0.085;
    const blackTopY = WHITE_KEY_TOP_Y + BLACK_KEY_HEIGHT;

    for (let frame = 0; frame <= totalFrames; frame++) {
      const curSec = -PRE_ROLL_SEC + frame * DT;
      const curBeat = curSec / secPerBeat;

      while (noteCursor < simNotes.length && simNotes[noteCursor].startBeat <= curBeat + BEAT_EPS) {
        activePool.push(simNotes[noteCursor++]);
      }
      for (let i = activePool.length - 1; i >= 0; i--) {
        if (activePool[i].startBeat + Math.max(0.01, activePool[i].durationBeats) <= curBeat + BEAT_EPS) {
          activePool.splice(i, 1);
        }
      }

      snapInput.currentBeat = curBeat;
      snapInput.currentTimeSec = curSec;
      snapInput.currentMeasure = Math.max(1, Math.floor(curBeat / 4) + 1);
      snapInput.currentBeatInMeasure = Math.max(0, ((curBeat % 4) + 4) % 4);

      const snap = hands.contactSnapshot(snapInput, song, settings);
      hands.update(DT, snap, settings, kb, song.keySignature);

      // Update per-finger onset/release timestamps
      for (const [rig, tr] of [[hands.leftRig, trL], [hands.rightRig, trR]]) {
        for (let i = 0; i < 5 && i < rig.chains.length; i++) {
          const ch = rig.chains[i];
          const actMidi = ch.isActive && ch.lastActiveMidi !== null ? ch.lastActiveMidi : -1;
          if (actMidi >= 0 && (!tr.fingerWasActive[i] || tr.fingerLastMidi[i] !== actMidi)) {
            tr.fingerActiveStartSec[i] = curSec;
            tr.fingerWasActive[i] = 1;
            tr.fingerLastMidi[i] = actMidi;
          } else if (actMidi < 0 && tr.fingerWasActive[i]) {
            tr.fingerLastReleaseSec[i] = curSec;
            tr.fingerWasActive[i] = 0;
          }
        }
      }

      stepTrackerFrame(trL, trR, hands.leftRig, hands.rightRig, curSec, curBeat);
      stepTrackerFrame(trR, trL, hands.rightRig, hands.leftRig, curSec, curBeat);

      // Every-frame biomechanical & clearance audit
      const bio = hands.getAuditBiomechanics();
      const clr = hands.getAuditClearance();

      if (bio.activeBlackKeySideClip > 0) metrics.activeBlackKeySideClip += bio.activeBlackKeySideClip;
      if (bio.fingerCapsuleSelfIntersect > 0) metrics.fingerCapsuleSelfIntersect += bio.fingerCapsuleSelfIntersect;
      let twoHandHit = bio.twoHandCollision > 0;
      if (!twoHandHit && Math.abs(hands.rightRig.palmCenter.x - hands.leftRig.palmCenter.x) < 3.1) {
        const hit = hands.findWorstTwoHandCollision(hands.leftRig, hands.rightRig);
        if (hit && hit.worstPen > 0.015) twoHandHit = true;
      }
      if (twoHandHit) metrics.twoHandCollision++;
      if (bio.thumbFingerIllegalCross > 0) metrics.thumbCrossDefects += bio.thumbFingerIllegalCross;
      if (bio.sameKeyMultiFinger > 0) metrics.sameKeyMultiFinger += bio.sameKeyMultiFinger;
      if (clr.palmUndersideClip > 0) metrics.palmUndersideClip += clr.palmUndersideClip;
      if (clr.activeDeepClip > 0) metrics.activeDeepClip += clr.activeDeepClip;

      // Active float (excluding initial 85ms keystroke descent), idle tip/joint clip (excluding initial 85ms release lift),
      // lateral crowding, active tip error, and Z bounds
      let frameActiveFloat = 0;
      let frameIdleClip = 0;
      for (const [rig, tr] of [[hands.leftRig, trL], [hands.rightRig, trR]]) {
        if (!rig.loaded || rig.lastMuted || !rig.palmGroup.visible || rig.chains.length < 5) continue;
        for (let i = 0; i < 4; i++) {
          const cA = rig.chains[i];
          const cB = rig.chains[i + 1];
          const dxKeys = Math.abs(cB.lastTipWorld.x - cA.lastTipWorld.x) / WHITE_KEY_PITCH;
          if (dxKeys < LATERAL_CROWDING_MIN_KEYS) {
            const dy = Math.abs(cB.lastTipWorld.y - cA.lastTipWorld.y);
            const dz = Math.abs(cB.lastTipWorld.z - cA.lastTipWorld.z);
            const isActWhiteBlackPair =
              cA.isActive && cB.isActive && cA.lastIsBlack !== cB.lastIsBlack;
            const isThumbCrossAllowed = cA.finger === 1 && rig.hasCrossover && dy >= 0.08;
            if (!isActWhiteBlackPair && !isThumbCrossAllowed && dy < 0.22 && dz < 0.34) {
              metrics.lateralCrowding++;
            }
          }
        }
        for (let i = 0; i < 5; i++) {
          const ch = rig.chains[i];
          const f = ch.finger;
          if (ch.isActive && ch.lastActiveMidi !== null) {
            const errKeys = Math.abs(ch.lastTipWorld.x - ch.lastKeyX) / WHITE_KEY_PITCH;
            if (errKeys > metrics.maxErrKeys) metrics.maxErrKeys = errKeys;
            const zOut = ch.lastIsBlack
              ? ch.lastTipWorld.z < KEY_BACK_Z + 0.085 || ch.lastTipWorld.z > KEY_BACK_Z + BLACK_KEY_DEPTH - 0.005
              : ch.lastTipWorld.z < KEY_BACK_Z + 0.145 || ch.lastTipWorld.z > KEY_FRONT_Z - 0.03;
            if (zOut) metrics.outOfBoundsZ++;
            if (curSec - tr.fingerActiveStartSec[i] >= KEYSTROKE_TRAVEL_GRACE_SEC) {
              const tipBot = ch.lastTipWorld.y - FINGER_TIP_SKIN_RADIUS[f];
              if (tipBot - ch.lastStrikeY > 0.035) {
                frameActiveFloat++;
                metrics.activeFloat++;
              }
            }
          } else {
            const inReleaseGrace = curSec - tr.fingerLastReleaseSec[i] < KEYSTROKE_TRAVEL_GRACE_SEC;
            const rX = FINGER_FOOTPRINT_RX[f];
            const rZ = FINGER_FOOTPRINT_RZ[f];
            const sT = getKeySurfaceHeightAt(ch.lastTipWorld.x, ch.lastTipWorld.z, rX, rZ);
            const tipBot = ch.lastTipWorld.y - FINGER_TIP_SKIN_RADIUS[f];
            if (sT > 0) {
              const whiteClip = !inReleaseGrace && tipBot < WHITE_KEY_TOP_Y - 1e-4;
              const blackClip = sT > WHITE_KEY_TOP_Y + 0.01 && tipBot < blackTopY - 1e-4;
              if (whiteClip) {
                frameIdleClip++;
                metrics.idleTipClip++;
              }
              if (blackClip && !inReleaseGrace) {
                frameIdleClip++;
                metrics.idleTipClip++;
              }
            }
            if (!inReleaseGrace) {
              const s2 = getKeySurfaceHeightAt(ch.lastJ2World.x, ch.lastJ2World.z, rX, rZ * 0.75);
              const s1 = getKeySurfaceHeightAt(ch.lastJ1World.x, ch.lastJ1World.z, rX, rZ * 0.75);
              if (
                (s2 > 0 && ch.lastJ2World.y - FINGER_J2_SKIN_RADIUS[f] < s2 - 1e-4) ||
                (s1 > 0 && ch.lastJ1World.y - FINGER_J1_SKIN_RADIUS[f] < s1 - 1e-4)
              ) {
                frameIdleClip++;
                metrics.idleTipClip++;
              }
            }
          }
        }
      }

      if (
        samples.biomech.length < 10 &&
        (bio.activeBlackKeySideClip > 0 ||
          bio.fingerCapsuleSelfIntersect > 0 ||
          twoHandHit ||
          bio.thumbFingerIllegalCross > 0 ||
          frameActiveFloat > 0 ||
          frameIdleClip > 0 ||
          clr.palmUndersideClip > 0)
      ) {
        samples.biomech.push({
          songId: song.id,
          beat: +curBeat.toFixed(2),
          sec: +curSec.toFixed(2),
          blackClip: bio.activeBlackKeySideClip,
          selfCap: bio.fingerCapsuleSelfIntersect,
          twoHand: twoHandHit ? 1 : 0,
          thumbCross: bio.thumbFingerIllegalCross,
          activeFloat: frameActiveFloat,
          idleClip: frameIdleClip,
          palmClip: clr.palmUndersideClip,
        });
      }
    }

    flushPendingTeleport(trL, 0, metrics, samples, song.id);
    flushPendingTeleport(trR, 0, metrics, samples, song.id);
    flushIdleWindow(trL, totalTimelineBeats, songDurationSec + TAIL_SEC, metrics, samples, song.id);
    flushIdleWindow(trR, totalTimelineBeats, songDurationSec + TAIL_SEC, metrics, samples, song.id);
    flushHoldWindow(trL, totalTimelineBeats, songDurationSec + TAIL_SEC, metrics, samples, song.id);
    flushHoldWindow(trR, totalTimelineBeats, songDurationSec + TAIL_SEC, metrics, samples, song.id);
    // Flush any remaining reattack windows
    for (const tr of [trL, trR]) {
      while (tr.reattackCursor < tr.reattackWindows.length) {
        const w = tr.reattackWindows[tr.reattackCursor++];
        if (w.maxX >= w.minX) {
          const spanXKeys = (w.maxX - w.minX) / WHITE_KEY_PITCH;
          const spanY = w.maxY - w.minY;
          if (spanXKeys > REATTACK_MAX_PALM_X_KEYS || spanY > REATTACK_MAX_PALM_Y) {
            metrics.repeatedNoteWhiplashEvents++;
            if (samples.repeatedNoteWhiplash.length < 10) {
              samples.repeatedNoteWhiplash.push({
                songId: song.id,
                hand: tr.hand,
                beatStart: +w.startBeat.toFixed(2),
                beatEnd: +w.endBeat.toFixed(2),
                spanXKeys: +spanXKeys.toFixed(3),
                spanY: +spanY.toFixed(3),
              });
            }
          }
        }
      }
    }

    // 5 representative/danger-beat pauseSettle probes (20 frames @ 60Hz)
    const dangerBeats = pickDangerBeats(song);
    for (const beat of dangerBeats) {
      const prevBeat = Math.max(0, beat - 0.6);
      const prevSnap = hands.contactSnapshot(
        {
          isPlaying: true,
          currentBeat: prevBeat,
          totalBeats: totalTimelineBeats,
          currentTimeSec: prevBeat * secPerBeat,
          totalTimeSec: songDurationSec,
          currentMeasure: Math.max(1, Math.floor(prevBeat / 4) + 1),
          currentBeatInMeasure: ((prevBeat % 4) + 4) % 4,
          activeNotes: getActiveAtBinary(song.notes, prevBeat),
          upcomingNotes: [],
          pedalActive: false,
          effectiveBpm: bpm,
        },
        song,
        settings,
      );
      hands.update(DT, prevSnap, settings, kb, song.keySignature);

      const pausedSnap = hands.contactSnapshot(
        {
          isPlaying: false,
          currentBeat: beat,
          totalBeats: totalTimelineBeats,
          currentTimeSec: beat * secPerBeat,
          totalTimeSec: songDurationSec,
          currentMeasure: Math.max(1, Math.floor(beat / 4) + 1),
          currentBeatInMeasure: ((beat % 4) + 4) % 4,
          activeNotes: getActiveAtBinary(song.notes, beat),
          upcomingNotes: [],
          pedalActive: false,
          effectiveBpm: bpm,
        },
        song,
        settings,
      );
      for (let w = 0; w < 20; w++) {
        hands.update(DT, pausedSnap, settings, kb, song.keySignature);
      }
      if (!(hands.leftRig.lastSettled && hands.rightRig.lastSettled)) {
        metrics.nonConvergingPausedFrames++;
        if (samples.nonConvergingPaused.length < 10) {
          samples.nonConvergingPaused.push({
            songId: song.id,
            beat: +beat.toFixed(3),
            leftSettled: hands.leftRig.lastSettled,
            rightSettled: hands.rightRig.lastSettled,
          });
        }
      }
    }

    const totalDefects =
      metrics.idleDriftEvents +
      metrics.chordHoldJitterEvents +
      metrics.repeatedNoteWhiplashEvents +
      metrics.endOfPieceTeleportEvents +
      metrics.teleports +
      metrics.boomerangs +
      metrics.activeBlackKeySideClip +
      metrics.fingerCapsuleSelfIntersect +
      metrics.twoHandCollision +
      metrics.thumbCrossDefects +
      metrics.lateralCrowding +
      metrics.sameKeyMultiFinger +
      metrics.activeFloat +
      metrics.idleTipClip +
      metrics.palmUndersideClip +
      metrics.activeDeepClip +
      metrics.outOfBoundsZ +
      metrics.nonConvergingPausedFrames +
      (metrics.maxErrKeys > MAX_ACTIVE_TIP_ERR_KEYS ? 1 : 0);

    return {
      id: song.id,
      catalogId: task.catalogId ?? song.id,
      bpm,
      noteCount: song.notes.length,
      framesSimulated: totalFrames + 1,
      pauseProbes: dangerBeats.length,
      totalDefects,
      metrics: {
        ...metrics,
        maxIdleDriftMeters: +metrics.maxIdleDriftMeters.toFixed(4),
        maxChordHoldJitter: +metrics.maxChordHoldJitter.toFixed(4),
        maxErrKeys: +metrics.maxErrKeys.toFixed(4),
        maxPalmVelKeysPerSec: +metrics.maxPalmVelKeysPerSec.toFixed(2),
        maxPalmVelZMps: +metrics.maxPalmVelZMps.toFixed(2),
      },
      samples,
    };
  }

  parentPort.on('message', (msg) => {
    if (msg.type === 'done') {
      hands.dispose();
      process.exit(0);
    }
    if (msg.type === 'task') {
      try {
        const report = runSong(msg.task);
        parentPort.postMessage({ type: 'result', report });
      } catch (err) {
        parentPort.postMessage({
          type: 'error',
          songId: msg.task.id,
          error: err instanceof Error ? err.stack || err.message : String(err),
        });
      }
    }
  });

  parentPort.postMessage({ type: 'ready' });
}

// ---------------------------------------------------------------------------
// Main Coordinator
// ---------------------------------------------------------------------------
async function runMain() {
  const args = process.argv.slice(2);
  const FLAG_JSON = args.includes('--json');
  const FLAG_STRIP_FINGERS = args.includes('--strip-fingers');
  const FLAG_REPORT_ONLY = args.includes('--report-only');

  const songArgIdx = args.indexOf('--song');
  const FILTER_SONG = songArgIdx >= 0 ? args[songArgIdx + 1] : null;
  if (songArgIdx >= 0 && !FILTER_SONG) {
    throw new Error('--song requires a song ID argument');
  }

  const workersArgIdx = args.indexOf('--workers');
  const WORKERS_ARG = workersArgIdx >= 0 ? Number(args[workersArgIdx + 1]) : null;
  if (workersArgIdx >= 0 && (!Number.isFinite(WORKERS_ARG) || WORKERS_ARG < 1)) {
    throw new Error('--workers requires a positive integer');
  }

  const outArgIdx = args.indexOf('--out');
  const OUT_PATH = outArgIdx >= 0 ? args[outArgIdx + 1] : null;
  if (outArgIdx >= 0 && !OUT_PATH) {
    throw new Error('--out requires a file path');
  }
  if (OUT_PATH) {
    const resolvedOut = path.resolve(OUT_PATH);
    const forbiddenDirs = [path.join(ROOT, 'public'), path.join(ROOT, 'src')];
    for (const dir of forbiddenDirs) {
      if (resolvedOut === dir || resolvedOut.startsWith(dir + path.sep)) {
        throw new Error(`Refusing to write --out inside git-tracked workspace directory: ${resolvedOut}`);
      }
    }
    if (resolvedOut.startsWith(ROOT + path.sep)) {
      console.warn(`[warn] --out path is inside repository root (${resolvedOut}); ensure it is not committed.`);
    }
  }

  const t0 = Date.now();
  const { bpmById, catalogIdByScoreId, slugById } = loadCatalogMetadata();
  const leftNodes = loadGlbNodes('public/models/hands/left.glb');
  const rightNodes = loadGlbNodes('public/models/hands/right.glb');

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pianovis-60hz-audit-'));
  const entryPath = path.join(tmpDir, 'entry.ts');
  const bundlePath = path.join(tmpDir, 'bundle.mjs');

  try {
    const rootPosix = ROOT.replace(/\\/g, '/');
    fs.writeFileSync(
      entryPath,
      [
        "export * as THREE from 'three';",
        `export { TranslucentHands3D, planDisplaySongForHands } from '${rootPosix}/src/scene/TranslucentHands3D.ts';`,
        `export { getCachedKeySpec } from '${rootPosix}/src/scene/PianoKeyboard3D.ts';`,
        `export { WHITE_KEY_PITCH, WHITE_KEY_TOP_Y, BLACK_KEY_HEIGHT, KEY_BACK_Z, BLACK_KEY_DEPTH, KEY_FRONT_Z } from '${rootPosix}/src/utils/musicTheory.ts';`,
        `export { assignRolledVoices } from '${rootPosix}/src/utils/handReach.ts';`,
        `export { IDLE_YIELD_PALM_SEPARATION_X, FINGER_TIP_SKIN_RADIUS, FINGER_J1_SKIN_RADIUS, FINGER_J2_SKIN_RADIUS, FINGER_FOOTPRINT_RX, FINGER_FOOTPRINT_RZ } from '${rootPosix}/src/scene/hands/handConstants.ts';`,
        `export { getKeySurfaceHeightAt } from '${rootPosix}/src/scene/hands/handIK.ts';`,
      ].join('\n'),
    );

    buildSync({
      entryPoints: [entryPath],
      bundle: true,
      format: 'esm',
      platform: 'node',
      target: 'node20',
      outfile: bundlePath,
      absWorkingDir: ROOT,
      nodePaths: [path.join(ROOT, 'node_modules')],
    });

    const tasks = [];
    const seen = new Set();

    const scoresDir = path.join(ROOT, 'public/scores');
    const jsonFiles = fs.readdirSync(scoresDir).filter((f) => f.endsWith('.json')).sort();
    for (const f of jsonFiles) {
      const id = f.slice(0, -5);
      if (seen.has(id)) continue;
      seen.add(id);
      const catalogId = catalogIdByScoreId[id] ?? id;
      tasks.push({
        kind: 'json',
        id,
        catalogId,
        bpm: bpmById[id] ?? bpmById[catalogId] ?? 100,
        filePath: path.join(scoresDir, f),
      });
    }

    const filteredTasks = FILTER_SONG
      ? tasks.filter(
          (t) =>
            t.id === FILTER_SONG ||
            t.catalogId === FILTER_SONG ||
            slugById[t.id] === FILTER_SONG ||
            slugById[t.catalogId] === FILTER_SONG,
        )
      : tasks;

    if (filteredTasks.length === 0) {
      throw new Error(`No songs matched --song ${FILTER_SONG}`);
    }

    const defaultWorkers = Math.max(1, Math.min(os.cpus().length - 1, 10));
    const workerCount = Math.min(
      filteredTasks.length,
      WORKERS_ARG ? Math.floor(WORKERS_ARG) : defaultWorkers,
    );

    const results = [];
    const errors = [];
    let nextTaskIdx = 0;

    await new Promise((resolve, reject) => {
      let activeWorkers = workerCount;
      for (let wi = 0; wi < workerCount; wi++) {
        const w = new Worker(__filename, {
          workerData: {
            bundlePath,
            leftNodes,
            rightNodes,
            stripFingers: FLAG_STRIP_FINGERS,
          },
        });
        const dispatchNext = () => {
          if (nextTaskIdx < filteredTasks.length) {
            w.postMessage({ type: 'task', task: filteredTasks[nextTaskIdx++] });
          } else {
            w.postMessage({ type: 'done' });
          }
        };
        w.on('message', (msg) => {
          if (msg.type === 'ready') {
            dispatchNext();
          } else if (msg.type === 'result') {
            if (msg.report) results.push(msg.report);
            dispatchNext();
          } else if (msg.type === 'error') {
            errors.push({ songId: msg.songId, error: msg.error });
            dispatchNext();
          }
        });
        w.on('error', (err) => {
          reject(err);
        });
        w.on('exit', (code) => {
          if (code !== 0 && errors.length === 0) {
            reject(new Error(`Worker exited with non-zero code ${code}`));
            return;
          }
          activeWorkers--;
          if (activeWorkers === 0) resolve();
        });
      }
    });

    const elapsedMs = Date.now() - t0;
    const totals = {
      songsAudited: results.length,
      notesAudited: 0,
      framesSimulated: 0,
      pauseProbes: 0,
      songsWithDefects: 0,
      totalDefects: 0,
      idleDriftEvents: 0,
      maxIdleDriftMeters: 0,
      chordHoldJitterEvents: 0,
      maxChordHoldJitter: 0,
      repeatedNoteWhiplashEvents: 0,
      endOfPieceTeleportEvents: 0,
      teleports: 0,
      boomerangs: 0,
      activeBlackKeySideClip: 0,
      fingerCapsuleSelfIntersect: 0,
      twoHandCollision: 0,
      thumbCrossDefects: 0,
      lateralCrowding: 0,
      sameKeyMultiFinger: 0,
      activeFloat: 0,
      idleTipClip: 0,
      palmUndersideClip: 0,
      activeDeepClip: 0,
      outOfBoundsZ: 0,
      nonConvergingPausedFrames: 0,
      maxErrKeys: 0,
      maxPalmVelKeysPerSec: 0,
      maxPalmVelZMps: 0,
    };

    const sampleBucket = {
      idleDrift: [],
      chordHoldJitter: [],
      repeatedNoteWhiplash: [],
      endOfPieceTeleport: [],
      teleports: [],
      boomerangs: [],
      biomech: [],
      nonConvergingPaused: [],
    };

    const spotlightBreakdown = {};

    for (const r of results) {
      totals.notesAudited += r.noteCount;
      totals.framesSimulated += r.framesSimulated;
      totals.pauseProbes += r.pauseProbes;
      if (r.totalDefects > 0) totals.songsWithDefects++;
      totals.totalDefects += r.totalDefects;

      const m = r.metrics;
      totals.idleDriftEvents += m.idleDriftEvents;
      totals.chordHoldJitterEvents += m.chordHoldJitterEvents;
      totals.repeatedNoteWhiplashEvents += m.repeatedNoteWhiplashEvents;
      totals.endOfPieceTeleportEvents += m.endOfPieceTeleportEvents;
      totals.teleports += m.teleports;
      totals.boomerangs += m.boomerangs;
      totals.activeBlackKeySideClip += m.activeBlackKeySideClip;
      totals.fingerCapsuleSelfIntersect += m.fingerCapsuleSelfIntersect;
      totals.twoHandCollision += m.twoHandCollision;
      totals.thumbCrossDefects += m.thumbCrossDefects;
      totals.lateralCrowding += m.lateralCrowding;
      totals.sameKeyMultiFinger += m.sameKeyMultiFinger;
      totals.activeFloat += m.activeFloat;
      totals.idleTipClip += m.idleTipClip;
      totals.palmUndersideClip += m.palmUndersideClip;
      totals.activeDeepClip += m.activeDeepClip;
      totals.outOfBoundsZ += m.outOfBoundsZ;
      totals.nonConvergingPausedFrames += m.nonConvergingPausedFrames;

      if (m.maxIdleDriftMeters > totals.maxIdleDriftMeters) totals.maxIdleDriftMeters = m.maxIdleDriftMeters;
      if (m.maxChordHoldJitter > totals.maxChordHoldJitter) totals.maxChordHoldJitter = m.maxChordHoldJitter;
      if (m.maxErrKeys > totals.maxErrKeys) totals.maxErrKeys = m.maxErrKeys;
      if (m.maxPalmVelKeysPerSec > totals.maxPalmVelKeysPerSec) totals.maxPalmVelKeysPerSec = m.maxPalmVelKeysPerSec;
      if (m.maxPalmVelZMps > totals.maxPalmVelZMps) totals.maxPalmVelZMps = m.maxPalmVelZMps;

      for (const k of Object.keys(sampleBucket)) {
        if (sampleBucket[k].length < 20 && r.samples[k]?.length) {
          for (const s of r.samples[k]) {
            if (sampleBucket[k].length < 20) sampleBucket[k].push(s);
          }
        }
      }

      if (SPOTLIGHT_IDS.has(r.id) || SPOTLIGHT_IDS.has(r.catalogId)) {
        spotlightBreakdown[r.id] = r;
      }
    }

    const top20Offenders = results
      .filter((r) => r.totalDefects > 0)
      .sort((a, b) => b.totalDefects - a.totalDefects)
      .slice(0, 20)
      .map((r) => ({
        id: r.id,
        catalogId: r.catalogId,
        totalDefects: r.totalDefects,
        ...r.metrics,
      }));

    const passed =
      errors.length === 0 &&
      totals.idleDriftEvents === 0 &&
      totals.chordHoldJitterEvents === 0 &&
      totals.repeatedNoteWhiplashEvents === 0 &&
      totals.endOfPieceTeleportEvents === 0 &&
      totals.teleports === 0 &&
      totals.boomerangs === 0 &&
      totals.activeBlackKeySideClip === 0 &&
      totals.fingerCapsuleSelfIntersect === 0 &&
      totals.twoHandCollision === 0 &&
      totals.thumbCrossDefects === 0 &&
      totals.lateralCrowding === 0 &&
      totals.sameKeyMultiFinger === 0 &&
      totals.activeFloat === 0 &&
      totals.idleTipClip === 0 &&
      totals.palmUndersideClip === 0 &&
      totals.activeDeepClip === 0 &&
      totals.outOfBoundsZ === 0 &&
      totals.nonConvergingPausedFrames === 0 &&
      totals.maxErrKeys <= MAX_ACTIVE_TIP_ERR_KEYS;

    const ledger = {
      generatedAt: new Date().toISOString(),
      elapsedMs,
      workers: workerCount,
      stripFingers: FLAG_STRIP_FINGERS,
      filterSong: FILTER_SONG,
      passed,
      errors,
      totals,
      spotlightBreakdown,
      top20Offenders,
      samples: sampleBucket,
    };

    if (OUT_PATH) {
      const resolvedOut = path.resolve(OUT_PATH);
      fs.mkdirSync(path.dirname(resolvedOut), { recursive: true });
      if (resolvedOut.endsWith('.md')) {
        const md = [
          '# 60Hz Continuous Kinematic Audit Ledger',
          '',
          `- Generated: ${ledger.generatedAt}`,
          `- Verdict: ${passed ? 'PASS' : 'FAIL'}`,
          `- Songs: ${totals.songsAudited} (${totals.notesAudited} notes, ${totals.framesSimulated} frames @ 60Hz)`,
          `- Workers: ${workerCount}, Elapsed: ${(elapsedMs / 1000).toFixed(2)}s`,
          `- Strip Fingers: ${FLAG_STRIP_FINGERS}`,
          '',
          '## Global Defect Totals',
          '',
          '```json',
          JSON.stringify(totals, null, 2),
          '```',
          '',
          '## Top-20 Offending Songs',
          '',
          '```json',
          JSON.stringify(top20Offenders, null, 2),
          '```',
        ].join('\n');
        fs.writeFileSync(resolvedOut, md, 'utf8');
      } else {
        fs.writeFileSync(resolvedOut, JSON.stringify(ledger, null, 2), 'utf8');
      }
    }

    if (FLAG_JSON) {
      console.log(JSON.stringify(ledger, null, 2));
    } else {
      console.log('=== PianoVis 60Hz Continuous Kinematic Audit ===');
      console.log(`Songs / notes / frames       : ${totals.songsAudited} / ${totals.notesAudited} / ${totals.framesSimulated} (${(elapsedMs / 1000).toFixed(2)}s, ${workerCount} workers)`);
      console.log(`Strip-fingers parity mode    : ${FLAG_STRIP_FINGERS}`);
      console.log(`idleDriftEvents              : ${totals.idleDriftEvents} (max=${totals.maxIdleDriftMeters})`);
      console.log(`chordHoldJitterEvents        : ${totals.chordHoldJitterEvents} (max=${totals.maxChordHoldJitter})`);
      console.log(`repeatedNoteWhiplashEvents   : ${totals.repeatedNoteWhiplashEvents}`);
      console.log(`endOfPieceTeleportEvents     : ${totals.endOfPieceTeleportEvents}`);
      console.log(`teleports (>70k/s)           : ${totals.teleports} (maxVel=${totals.maxPalmVelKeysPerSec}k/s, maxVelZ=${totals.maxPalmVelZMps}m/s)`);
      console.log(`boomerangs (>=15st<=0.6s)    : ${totals.boomerangs}`);
      console.log(`activeBlackKeySideClip       : ${totals.activeBlackKeySideClip}`);
      console.log(`fingerCapsuleSelfIntersect   : ${totals.fingerCapsuleSelfIntersect}`);
      console.log(`twoHandCollision             : ${totals.twoHandCollision}`);
      console.log(`thumbCrossDefects            : ${totals.thumbCrossDefects}`);
      console.log(`lateralCrowding              : ${totals.lateralCrowding}`);
      console.log(`sameKeyMultiFinger           : ${totals.sameKeyMultiFinger}`);
      console.log(`activeFloat                  : ${totals.activeFloat}`);
      console.log(`idleTipClip                  : ${totals.idleTipClip}`);
      console.log(`palmUndersideClip            : ${totals.palmUndersideClip}`);
      console.log(`activeDeepClip               : ${totals.activeDeepClip}`);
      console.log(`outOfBoundsZ                 : ${totals.outOfBoundsZ}`);
      console.log(`nonConvergingPausedFrames    : ${totals.nonConvergingPausedFrames}`);
      console.log(`maxErrKeys                   : ${totals.maxErrKeys}`);
      console.log(`Worker errors                : ${errors.length}`);
      if (errors.length > 0) {
        console.log('\nWorker Errors (first 5):');
        for (const e of errors.slice(0, 5)) {
          console.log(`  [${e.songId}] ${e.error.split('\n')[0]}`);
        }
      }
      if (Object.keys(spotlightBreakdown).length > 0) {
        console.log('\nSpotlight Song Breakdown:');
        for (const [sid, rep] of Object.entries(spotlightBreakdown)) {
          console.log(
            `  ${sid}: totalDefects=${rep.totalDefects}, idleDrift=${rep.metrics.idleDriftEvents}(${rep.metrics.maxIdleDriftMeters}), chordJitter=${rep.metrics.chordHoldJitterEvents}(${rep.metrics.maxChordHoldJitter}), whiplash=${rep.metrics.repeatedNoteWhiplashEvents}, tailTeleport=${rep.metrics.endOfPieceTeleportEvents}, blackClip=${rep.metrics.activeBlackKeySideClip}, selfCap=${rep.metrics.fingerCapsuleSelfIntersect}, twoHand=${rep.metrics.twoHandCollision}, thumbCross=${rep.metrics.thumbCrossDefects}, crowd=${rep.metrics.lateralCrowding}, sameKey=${rep.metrics.sameKeyMultiFinger}`,
          );
        }
      }
      if (top20Offenders.length > 0) {
        console.log(`\nTop Offenders (${top20Offenders.length}):`);
        for (const o of top20Offenders.slice(0, 10)) {
          console.log(`  ${o.id}: total=${o.totalDefects} (black=${o.activeBlackKeySideClip}, self=${o.fingerCapsuleSelfIntersect}, 2h=${o.twoHandCollision}, idleDrift=${o.idleDriftEvents}, jitter=${o.chordHoldJitterEvents}, whiplash=${o.repeatedNoteWhiplashEvents}, tail=${o.endOfPieceTeleportEvents})`);
        }
      }
      console.log(`\n60Hz Kinematic Verdict: ${passed ? 'PASS' : 'FAIL'}`);
    }

    let exitCode = 0;
    if (errors.length > 0) {
      exitCode = 2;
    } else if (!passed && !FLAG_REPORT_ONLY) {
      exitCode = 1;
    }
    return exitCode;
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

if (isMainThread) {
  runMain()
    .then((exitCode) => process.exit(exitCode))
    .catch((err) => {
      console.error('[fatal]', err);
      process.exit(2);
    });
} else {
  runWorker().catch((err) => {
    parentPort?.postMessage({ type: 'error', songId: 'worker-init', error: String(err) });
    process.exit(2);
  });
}
