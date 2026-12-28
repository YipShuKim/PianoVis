import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import esbuild from 'esbuild';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');

async function loadBundle() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'drum-kinematics-audit-'));
  const outfile = path.join(tmpDir, 'bundle.mjs');

  const contents = `export * as THREE from 'three';
export {
  ALL_DRUM_PIECE_IDS,
  DRUM_LABEL_BASE_ANCHORS,
  DRUM_PIECES_LAYOUT,
  KICK_AXLE_POS,
  KICK_BATTER_Z,
  KICK_BEATER_FELT_RADIUS,
  KICK_BEATER_IMPACT_ANGLE,
  KICK_BEATER_LENGTH,
  KICK_BEATER_REST_ANGLE,
  KICK_CENTER_X,
  KICK_CENTER_Y,
  KICK_CENTER_Z,
  KICK_RADIUS,
  HIHAT_OPEN_MAX_GAP,
  HIHAT_PEDAL_HINGE_POS,
  HIHAT_PEDAL_LENGTH,
  HIHAT_PEDAL_YAW,
  KICK_PEDAL_HINGE_POS,
  KICK_PEDAL_LENGTH,
  RUG_TOP_Y,
  THRONE_POS_X,
  THRONE_POS_Z,
  THRONE_TOP_Y,
  getStrikeTarget,
  getKickPedalWorldPose,
  getHiHatPedalWorldPose,
} from './scene/drums/DrumGeometry3D.ts';
export {
  STICK_TIP_LEN_M,
  STICK_BUTT_LEN_M,
  STICK_LENGTH_M,
  computeSingleStickPose,
  normalizeDrumVelocity,
} from './scene/drums/DrumSticks3D.ts';
export {
  getMatchedGripFulcrumLocal,
  computeHandWorldFromStick,
} from './scene/drums/DrumHands3D.ts';
export {
  evaluatePedalKinematics,
} from './scene/drums/DrumFeet3D.ts';
export {
  DRUMMER_HIP_OFFSET_Y,
  DRUMMER_MODEL_SCALE,
  MATCHED_GRIP_CONFIG,
  buildStickInHandMatrix,
  buildDrummerRigFromRoot,
  solveDrummerPoseAndIK,
  DRUMMER_CAMERA_FADE_CONFIG,
  DRUMMER_HEAD_MATERIAL_NAMES,
  computeDrummerHeadFade,
} from './scene/drums/DrumDrummer3D.ts';
export {
  getCameraPresetFraming,
  resolveDrumLabelPositions,
} from './scene/drums/DrumSceneManager.ts';`;

  await esbuild.build({
    stdin: {
      contents,
      resolveDir: path.join(repoRoot, 'src'),
      loader: 'ts',
    },
    bundle: true,
    format: 'esm',
    platform: 'node',
    outfile,
    logLevel: 'silent',
  });

  const mod = await import(pathToFileURL(outfile).href);
  return {
    mod,
    cleanup: () => fs.rmSync(tmpDir, { recursive: true, force: true }),
  };
}

async function runAudit() {
  const { mod, cleanup } = await loadBundle();
  try {
    const {
      THREE,
      ALL_DRUM_PIECE_IDS,
      DRUM_LABEL_BASE_ANCHORS,
      DRUM_PIECES_LAYOUT,
      KICK_AXLE_POS,
      KICK_BATTER_Z,
      KICK_BEATER_FELT_RADIUS,
      KICK_BEATER_IMPACT_ANGLE,
      KICK_BEATER_LENGTH,
      KICK_CENTER_X,
      KICK_CENTER_Y,
      KICK_CENTER_Z,
      KICK_RADIUS,
      HIHAT_OPEN_MAX_GAP,
      HIHAT_PEDAL_LENGTH,
      HIHAT_PEDAL_YAW,
      KICK_PEDAL_LENGTH,
      RUG_TOP_Y,
      THRONE_POS_X,
      THRONE_POS_Z,
      THRONE_TOP_Y,
      getStrikeTarget,
      getKickPedalWorldPose,
      getHiHatPedalWorldPose,
      STICK_TIP_LEN_M,
      computeSingleStickPose,
      normalizeDrumVelocity,
      getMatchedGripFulcrumLocal,
      computeHandWorldFromStick,
      evaluatePedalKinematics,
      DRUMMER_HIP_OFFSET_Y,
      DRUMMER_MODEL_SCALE,
      MATCHED_GRIP_CONFIG,
      buildStickInHandMatrix,
      buildDrummerRigFromRoot,
      solveDrummerPoseAndIK,
      DRUMMER_CAMERA_FADE_CONFIG,
      DRUMMER_HEAD_MATERIAL_NAMES,
      computeDrummerHeadFade,
      getCameraPresetFraming,
      resolveDrumLabelPositions,
    } = mod;

    let maxStickTipErr = 0;
    let maxHandBindErr = 0;

    // 1. Validate all 13 drum piece strike targets, tip impact errors (< 1.5 cm), and hand grip binding (< 1 cm)
    assert.equal(ALL_DRUM_PIECE_IDS.length, 13, 'Must cover all 13 GM drum piece IDs');

    for (const piece of ALL_DRUM_PIECE_IDS) {
      const target = getStrikeTarget(piece, 'center');
      assert.ok(
        Number.isFinite(target.position.x) &&
          Number.isFinite(target.position.y) &&
          Number.isFinite(target.position.z),
        `Invalid strike target for ${piece}`,
      );
      assert.ok(
        Math.abs(target.normal.length() - 1) < 1e-4,
        `Surface normal not unit length for ${piece}`,
      );
      assert.ok(target.position.y > RUG_TOP_Y, `${piece} target must be above rug surface`);

      if (piece === 'kick' || piece === 'hihat-pedal') {
        continue;
      }

      const hand = piece === 'snare' || piece === 'rimshot' || piece === 'crash-left' ? 'LH' : 'RH';
      const side = hand === 'LH' ? 'left' : 'right';
      const stickOut = {
        fulcrumPos: new THREE.Vector3(),
        fulcrumQuat: new THREE.Quaternion(),
        tipPos: new THREE.Vector3(),
        piece,
        contact01: 0,
      };
      // Evaluate strictly at impact (currentBeat === startBeat === 2.0)
      computeSingleStickPose(
        hand,
        2.0,
        120,
        true,
        [{ startBeat: 2.0, piece, stickZone: 'center', velocity: 0.9 }],
        null,
        stickOut,
      );

      const tipErr = stickOut.tipPos.distanceTo(target.position);
      maxStickTipErr = Math.max(maxStickTipErr, tipErr);
      assert.ok(
        tipErr < 0.015,
        `Stick tip error for ${piece} (${(tipErr * 100).toFixed(2)} cm) exceeds 1.5 cm`,
      );

      // Verify actual 3D stick local tip vertex (-Z * STICK_TIP_LEN_M) equals target
      const worldTipFromFulcrum = new THREE.Vector3(0, 0, -STICK_TIP_LEN_M)
        .applyQuaternion(stickOut.fulcrumQuat)
        .add(stickOut.fulcrumPos);
      const geomTipErr = worldTipFromFulcrum.distanceTo(target.position);
      assert.ok(
        geomTipErr < 0.015,
        `Fulcrum->Tip geometry error for ${piece} (${(geomTipErr * 100).toFixed(2)} cm) exceeds 1.5 cm`,
      );

      // Verify matched-grip hand pinch binding error (< 1 cm)
      const handPos = new THREE.Vector3();
      const handQuat = new THREE.Quaternion();
      computeHandWorldFromStick(side, stickOut.fulcrumPos, stickOut.fulcrumQuat, handPos, handQuat);
      const pinchWorld = getMatchedGripFulcrumLocal(side).applyQuaternion(handQuat).add(handPos);
      const bindErr = pinchWorld.distanceTo(stickOut.fulcrumPos);
      maxHandBindErr = Math.max(maxHandBindErr, bindErr);
      assert.ok(
        bindErr < 0.01,
        `Hand matched-grip bind error for ${piece} (${(bindErr * 100).toFixed(2)} cm) exceeds 1.0 cm`,
      );
    }

    // 2. Verify Kick drum felt beater contacts batter head cleanly at depress === 1
    const kpDown = getKickPedalWorldPose(1.0);
    const beaterTipZ = KICK_AXLE_POS.z + Math.sin(KICK_BEATER_IMPACT_ANGLE) * KICK_BEATER_LENGTH;
    const beaterTipY = KICK_AXLE_POS.y + Math.cos(KICK_BEATER_IMPACT_ANGLE) * KICK_BEATER_LENGTH;
    const beaterFrontSurfaceZ = beaterTipZ - KICK_BEATER_FELT_RADIUS;
    const beaterGapZ = Math.abs(beaterFrontSurfaceZ - KICK_BATTER_Z);
    const beaterGapY = Math.abs(beaterTipY - KICK_CENTER_Y);
    assert.ok(
      beaterGapZ < 0.005,
      `Kick beater front face gap ${(beaterGapZ * 100).toFixed(2)} cm exceeds 0.5 cm`,
    );
    assert.ok(
      beaterGapY < 0.005,
      `Kick beater vertical offset ${(beaterGapY * 100).toFixed(2)} cm exceeds 0.5 cm`,
    );

    // 3. Verify right foot stays flush on kick pedal across full travel [0..1] (52% ball contact, +13mm grip strip top)
    let maxKickFootErr = 0;
    for (const d of [0, 0.25, 0.5, 0.75, 1.0]) {
      const kp = getKickPedalWorldPose(d);
      const footBallWorld = new THREE.Vector3(0, 0.013, -KICK_PEDAL_LENGTH * 0.52)
        .applyEuler(new THREE.Euler(kp.angle, 0, 0, 'XYZ'))
        .add(kp.hingePos);
      const err = footBallWorld.distanceTo(kp.ballPos);
      maxKickFootErr = Math.max(maxKickFootErr, err);
      assert.ok(err < 0.008, `Kick foot contact error ${(err * 100).toFixed(2)} cm exceeds 0.8 cm`);
    }

    // 3b. Verify right toe tip stays strictly above pedal top (>= 0 mm) and clear behind axle/chain/batter head
    const toeLenM = 0.099 * 0.94;
    const kpRest = getKickPedalWorldPose(0);
    const kickToeTip = new THREE.Vector3(0, 0, -toeLenM)
      .applyEuler(new THREE.Euler(kpRest.angle, 0, 0, 'XYZ'))
      .add(kpRest.ballPos);
    const pedalSurfaceAtToeY =
      kpRest.hingePos.y + Math.sin(kpRest.angle) * (KICK_PEDAL_LENGTH * 0.52 + toeLenM) + 0.012;
    assert.ok(
      kickToeTip.y >= pedalSurfaceAtToeY,
      `Right shoe toe penetrates pedal: toeY=${kickToeTip.y.toFixed(4)} < surfaceY=${pedalSurfaceAtToeY.toFixed(4)}`,
    );
    const toeToAxleGapCm = (kickToeTip.z - KICK_AXLE_POS.z) * 100;
    assert.ok(
      toeToAxleGapCm >= 1.0,
      `Right shoe toe too close to kick axle/chain: gap=${toeToAxleGapCm.toFixed(2)} cm (must be >= 1 cm)`,
    );
    const toeToBatterGapCm = (kickToeTip.z - KICK_BATTER_Z) * 100;
    assert.ok(
      toeToBatterGapCm >= 5.0,
      `Right shoe toe too close to kick batter head: gap=${toeToBatterGapCm.toFixed(2)} cm`,
    );
    assert.equal(
      DRUM_PIECES_LAYOUT.kick.position.x,
      KICK_AXLE_POS.x,
      'Kick drum center X and pedal axle X must match',
    );

    // 4. Verify left foot stays flush on hi-hat pedal & top cymbal lifts linearly with openness
    let maxHhFootErr = 0;
    for (const o of [0, 0.5, 1.0]) {
      const hp = getHiHatPedalWorldPose(o);
      assert.ok(
        Math.abs(hp.topCymbalLift - o * HIHAT_OPEN_MAX_GAP) < 1e-5,
        'Hi-hat upper cymbal lift mismatch',
      );
      const footEuler = new THREE.Euler(hp.angle, hp.yaw, 0, 'YXZ');
      const footBallWorld = new THREE.Vector3(0, 0.013, -HIHAT_PEDAL_LENGTH * 0.54)
        .applyEuler(footEuler)
        .add(hp.hingePos);
      const err = footBallWorld.distanceTo(hp.ballPos);
      maxHhFootErr = Math.max(maxHhFootErr, err);
      assert.ok(err < 0.008, `Hi-hat foot contact error ${(err * 100).toFixed(2)} cm exceeds 0.8 cm`);
    }

    // 4b. Verify snare tripod legs clear both right & left shoe bounding boxes (>= 3 cm 3D distance)
    const snarePos = DRUM_PIECES_LAYOUT.snare.position;
    const snareSpread = 0.165;
    const snareYaw = 0.960;
    const kickShoeBox = {
      x0: KICK_AXLE_POS.x - 0.055,
      x1: KICK_AXLE_POS.x + 0.055,
      y0: RUG_TOP_Y + 0.01,
      y1: RUG_TOP_Y + 0.16,
      z0: kickToeTip.z,
      z1: kpRest.hingePos.z + 0.06,
    };
    const hpRest = getHiHatPedalWorldPose(0);
    const leftShoeBox = {
      x0: Math.min(hpRest.hingePos.x, DRUM_PIECES_LAYOUT['hihat-closed'].position.x) - 0.055,
      x1: Math.max(hpRest.hingePos.x, DRUM_PIECES_LAYOUT['hihat-closed'].position.x) + 0.055,
      y0: RUG_TOP_Y + 0.01,
      y1: RUG_TOP_Y + 0.16,
      z0: DRUM_PIECES_LAYOUT['hihat-closed'].position.z + 0.02,
      z1: hpRest.hingePos.z + 0.06,
    };
    const segToBox3D = (a, b, box) => {
      let min = Infinity;
      for (let s = 0; s <= 24; s++) {
        const t = s / 24;
        const x = a.x + (b.x - a.x) * t;
        const y = a.y + (b.y - a.y) * t;
        const z = a.z + (b.z - a.z) * t;
        const dx = Math.max(box.x0 - x, 0, x - box.x1);
        const dy = Math.max(box.y0 - y, 0, y - box.y1);
        const dz = Math.max(box.z0 - z, 0, z - box.z1);
        min = Math.min(min, Math.hypot(dx, dy, dz));
      }
      return min;
    };
    let minSnareLegClearCm = Infinity;
    for (let i = 0; i < 3; i++) {
      const ang = (i * Math.PI * 2) / 3 + snareYaw;
      const hip = new THREE.Vector3(snarePos.x, RUG_TOP_Y + 0.18, snarePos.z);
      const foot = new THREE.Vector3(
        snarePos.x + Math.cos(ang) * snareSpread,
        RUG_TOP_Y + 0.012,
        snarePos.z + Math.sin(ang) * snareSpread,
      );
      minSnareLegClearCm = Math.min(
        minSnareLegClearCm,
        segToBox3D(hip, foot, kickShoeBox) * 100,
        segToBox3D(hip, foot, leftShoeBox) * 100,
      );
    }
    assert.ok(
      minSnareLegClearCm >= 3.0,
      `Snare tripod leg too close to shoe: ${minSnareLegClearCm.toFixed(2)} cm (must be >= 3 cm)`,
    );

    const hihatPos = DRUM_PIECES_LAYOUT['hihat-closed'].position;
    const hihatSpread = 0.21;
    const hihatYaw = 4.35;
    // Check splayed leg segments in 3D against oriented left shoe footprint (heel -> toe, y <= 0.11m)
    const hhPedalFwd = new THREE.Vector3(-Math.sin(hpRest.yaw), 0, -Math.cos(hpRest.yaw));
    const hhHeel = hpRest.hingePos.clone().addScaledVector(hhPedalFwd, -0.02);
    const hhToe = hpRest.hingePos.clone().addScaledVector(hhPedalFwd, HIHAT_PEDAL_LENGTH * 0.85);
    const segToShoeCapsule3D = (a, b, q1, q2, halfW, yTop) => {
      let min = Infinity;
      for (let s = 0; s <= 24; s++) {
        const t = s / 24;
        const px = a.x + (b.x - a.x) * t;
        const py = a.y + (b.y - a.y) * t;
        const pz = a.z + (b.z - a.z) * t;
        const dy = Math.max(RUG_TOP_Y + 0.01 - py, 0, py - yTop);
        let dXZ = Infinity;
        for (let u = 0; u <= 24; u++) {
          const v = u / 24;
          const qx = q1.x + (q2.x - q1.x) * v;
          const qz = q1.z + (q2.z - q1.z) * v;
          dXZ = Math.min(dXZ, Math.max(0, Math.hypot(px - qx, pz - qz) - halfW));
        }
        min = Math.min(min, Math.hypot(dXZ, dy));
      }
      return min;
    };
    let minHiHatLegClearCm = Infinity;
    for (let i = 0; i < 3; i++) {
      const ang = (i * Math.PI * 2) / 3 + hihatYaw;
      const legStart = new THREE.Vector3(hihatPos.x, RUG_TOP_Y + 0.28, hihatPos.z);
      const legFoot = new THREE.Vector3(
        hihatPos.x + Math.cos(ang) * hihatSpread,
        RUG_TOP_Y + 0.012,
        hihatPos.z + Math.sin(ang) * hihatSpread,
      );
      const legRadiusM = 0.008;
      minHiHatLegClearCm = Math.min(
        minHiHatLegClearCm,
        (segToShoeCapsule3D(legStart, legFoot, hhHeel, hhToe, 0.055, RUG_TOP_Y + 0.11) - legRadiusM) * 100,
        (segToBox3D(legStart, legFoot, kickShoeBox) - legRadiusM) * 100,
      );
    }
    assert.ok(
      minHiHatLegClearCm >= 3.0,
      `Hi-hat tripod leg too close to shoe: ${minHiHatLegClearCm.toFixed(2)} cm (must be >= 3 cm)`,
    );

    // 5. Verify paused/stopped state produces strictly zero vibration / pedal oscillation
    const pausedEvalA = evaluatePedalKinematics(2.0, 120, false, [2.0], [], null, null);
    const pausedEvalB = evaluatePedalKinematics(2.05, 120, false, [2.0], [], null, null);
    assert.equal(pausedEvalA.kickDepress01, 0, 'Paused kick depression must be strictly 0');
    assert.equal(pausedEvalB.kickDepress01, 0, 'Paused kick depression must remain strictly 0');

    // 6. Verify suspended toms clear 22" kick shell top cleanly
    const kickTopY = DRUM_PIECES_LAYOUT.kick.position.y + DRUM_PIECES_LAYOUT.kick.radius;
    for (const tomId of ['tom-high', 'tom-mid']) {
      const tom = DRUM_PIECES_LAYOUT[tomId];
      const lowestRimY =
        tom.position.y - tom.depth * Math.cos(tom.rotation.x) - tom.radius * Math.sin(tom.rotation.x);
      assert.ok(
        lowestRimY > kickTopY + 0.015,
        `${tomId} lowest rim (${lowestRimY.toFixed(3)} m) collides with kick top (${kickTopY.toFixed(3)} m)`,
      );
    }

    // 7. Verify 10" and 12" toms do not overlap horizontally
    const th = DRUM_PIECES_LAYOUT['tom-high'];
    const tm = DRUM_PIECES_LAYOUT['tom-mid'];
    const tomDist = Math.hypot(tm.position.x - th.position.x, tm.position.z - th.position.z);
    assert.ok(
      tomDist > th.radius + tm.radius + 0.02,
      `Toms too close: ${tomDist.toFixed(3)} m vs sum radii ${(th.radius + tm.radius).toFixed(3)} m`,
    );

    // 8. Verify expressive power, tension, velocity normalization, and Moeller whip physics:
    //    - normalizeDrumVelocity properly separates raw MIDI 30 vs 115 (never clamps both to 1.0)
    //    - Ghost note (v=0.30): low wrist swing <= 3.0 cm
    //    - Normal groove (v=0.68): crisp wrist swing in [4.0, 9.5] cm
    //    - Heavy accent / backbeat (v=0.96): athletic wrist swing in [11.0, 18.5] cm & world tip elevation >= 36°
    //    - Analytical forearm-to-stick wrist bend <= 38° on heavy accents (arm/forearm drives the lift!)
    //    - Asymmetric whip acceleration: peak downstroke angular velocity >= 2.2x average upstroke velocity
    //    - Moeller phase lag: at mid-downstroke wrist leads stick tip drop (wristDrop > tipDrop + 15%)
    //    - Wide sideways glancing sweep on crash cymbal follow-through (>= 9.0 cm)
    const normLow = normalizeDrumVelocity(30);
    const normHigh = normalizeDrumVelocity(115);
    assert.ok(
      normLow > 0.15 && normLow < 0.30 && normHigh > 0.85 && normHigh < 0.96,
      `normalizeDrumVelocity failed to separate raw MIDI velocities: low=${normLow}, high=${normHigh}`,
    );

    const ghostEventsLH = [
      { startBeat: 1.0, piece: 'snare', stickZone: 'center', velocity: 0.30 },
      { startBeat: 3.0, piece: 'snare', stickZone: 'center', velocity: 0.30 },
    ];
    const grooveEventsLH = [
      { startBeat: 1.0, piece: 'snare', stickZone: 'center', velocity: 0.68 },
      { startBeat: 3.0, piece: 'snare', stickZone: 'center', velocity: 0.70 },
    ];
    const grooveEventsRH = [
      { startBeat: 0.0, piece: 'hihat-closed', stickZone: 'center', velocity: 0.66 },
      { startBeat: 0.5, piece: 'hihat-closed', stickZone: 'center', velocity: 0.56 },
      { startBeat: 1.0, piece: 'hihat-closed', stickZone: 'center', velocity: 0.68 },
      { startBeat: 1.5, piece: 'hihat-closed', stickZone: 'center', velocity: 0.56 },
      { startBeat: 2.0, piece: 'hihat-closed', stickZone: 'center', velocity: 0.66 },
    ];
    const accentEventsLH = [
      { startBeat: 0.0, piece: 'snare', stickZone: 'center', velocity: 0.96 },
      { startBeat: 1.0, piece: 'snare', stickZone: 'center', velocity: 0.96 },
    ];
    const tmpStick = {
      fulcrumPos: new THREE.Vector3(),
      fulcrumQuat: new THREE.Quaternion(),
      tipPos: new THREE.Vector3(),
      piece: 'snare',
      contact01: 0,
      armLift01: 0,
    };
    const shoulderPosL = new THREE.Vector3(-0.156, 1.02, 0.56);
    const armUpperLen = 0.285 * 0.94;
    const armForeLen = 0.252 * 0.94;
    const estimateForearmElevDeg = (wristPos) => {
      const toW = wristPos.clone().sub(shoulderPosL);
      const d = Math.min(armUpperLen + armForeLen - 0.008, Math.max(0.05, toW.length()));
      const dir = toW.clone().normalize();
      const cosA = THREE.MathUtils.clamp(
        (armUpperLen * armUpperLen + d * d - armForeLen * armForeLen) / (2 * armUpperLen * d),
        -1,
        1,
      );
      const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
      const poleHint = new THREE.Vector3(-0.45, -0.82, 0.18).normalize();
      const polePerp = poleHint.clone().addScaledVector(dir, -poleHint.dot(dir)).normalize();
      const elbow = shoulderPosL.clone().addScaledVector(dir, armUpperLen * cosA).addScaledVector(polePerp, armUpperLen * sinA);
      const foreDir = wristPos.clone().sub(elbow).normalize();
      return (Math.asin(THREE.MathUtils.clamp(foreDir.y, -1, 1)) * 180) / Math.PI;
    };
    const sampleStrokeRange = (hand, events, bStart, bEnd) => {
      let minY = Infinity, maxY = -Infinity;
      let maxElev = -Infinity, minElev = Infinity;
      let maxRelWristDeg = 0;
      const fwd = new THREE.Vector3();
      for (let b = bStart; b <= bEnd; b += 0.01) {
        computeSingleStickPose(hand, b, 100, true, events, null, tmpStick);
        minY = Math.min(minY, tmpStick.fulcrumPos.y);
        maxY = Math.max(maxY, tmpStick.fulcrumPos.y);
        fwd.set(0, 0, -1).applyQuaternion(tmpStick.fulcrumQuat).normalize();
        const elevDeg = (Math.asin(THREE.MathUtils.clamp(fwd.y, -1, 1)) * 180) / Math.PI;
        minElev = Math.min(minElev, elevDeg);
        maxElev = Math.max(maxElev, elevDeg);
        if (hand === 'LH') {
          const foreElevDeg = estimateForearmElevDeg(tmpStick.fulcrumPos);
          maxRelWristDeg = Math.max(maxRelWristDeg, Math.abs(elevDeg - foreElevDeg));
        }
      }
      return {
        swingCm: (maxY - minY) * 100,
        rangeDeg: maxElev - minElev,
        minY,
        maxY,
        minElev,
        maxElev,
        maxRelWristDeg,
      };
    };
    const lhGhost = sampleStrokeRange('LH', ghostEventsLH, 1.0, 3.0);
    const lhGroove = sampleStrokeRange('LH', grooveEventsLH, 1.0, 3.0);
    const rhGroove = sampleStrokeRange('RH', grooveEventsRH, 0.0, 2.0);
    const lhAccent = sampleStrokeRange('LH', accentEventsLH, 0.0, 1.0);
    const lhGhostWristSwingCm = lhGhost.swingCm;
    const lhWristSwingCm = lhGroove.swingCm;
    const rhWristSwingCm = rhGroove.swingCm;
    const accentWristSwingCm = lhAccent.swingCm;
    assert.ok(
      lhGhostWristSwingCm <= 3.0,
      `Ghost note wrist swing too high (${lhGhostWristSwingCm.toFixed(2)} cm, must be <= 3.0 cm)`,
    );
    assert.ok(
      lhWristSwingCm >= 4.0 && lhWristSwingCm <= 9.5 && rhWristSwingCm >= 4.0 && rhWristSwingCm <= 9.5,
      `Normal groove wrist swing out of [4.0, 9.5] cm: LH=${lhWristSwingCm.toFixed(2)}cm RH=${rhWristSwingCm.toFixed(2)}cm`,
    );
    assert.ok(
      accentWristSwingCm >= 11.0 && accentWristSwingCm <= 18.5,
      `Accent wrist swing out of [11.0, 18.5] cm: ${accentWristSwingCm.toFixed(2)}cm`,
    );
    assert.ok(
      lhAccent.maxElev >= 36.0,
      `Heavy accent max world stick elevation ${lhAccent.maxElev.toFixed(1)}° must be >= 36°`,
    );
    assert.ok(
      lhAccent.maxRelWristDeg <= 38.0,
      `Relative forearm-to-stick wrist bend on heavy accent exceeded 38°: ${lhAccent.maxRelWristDeg.toFixed(1)}°`,
    );
    assert.ok(
      lhGroove.rangeDeg <= 36.0 && rhGroove.rangeDeg <= 36.0,
      `Groove wrist swing angle exceeded 36°: grooveLH=${lhGroove.rangeDeg.toFixed(1)}° grooveRH=${rhGroove.rangeDeg.toFixed(1)}°`,
    );

    // Moeller phase lag & asymmetric explosive whip acceleration on accentEventsLH
    // At 100 BPM (0.6 s/beat), heavy downstrokeSec = 0.095 s = 0.1583 beats, reboundSec = 0.095 s
    const impactBeat = 1.0;
    const downSec = 0.095;
    const downStartBeat = impactBeat - downSec / 0.6;
    const midDownBeat = impactBeat - (downSec * 0.5) / 0.6;
    const readPose = (b) => {
      computeSingleStickPose('LH', b, 100, true, accentEventsLH, null, tmpStick);
      const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(tmpStick.fulcrumQuat).normalize();
      return { y: tmpStick.fulcrumPos.y, elev: Math.asin(THREE.MathUtils.clamp(fwd.y, -1, 1)) };
    };
    const pStart = readPose(downStartBeat);
    const pMid = readPose(midDownBeat);
    const pEnd = readPose(impactBeat);
    const wristDropFrac = (pStart.y - pMid.y) / Math.max(1e-5, pStart.y - pEnd.y);
    const tipDropFrac = (pStart.elev - pMid.elev) / Math.max(1e-5, pStart.elev - pEnd.elev);
    assert.ok(
      wristDropFrac > tipDropFrac + 0.15,
      `Expected Moeller phase lag (wrist leads downstroke): wristDrop=${(wristDropFrac * 100).toFixed(1)}% vs tipDrop=${(tipDropFrac * 100).toFixed(1)}%`,
    );

    // Peak downstroke angular velocity vs average upstroke angular velocity (must be >= 2.2x)
    const upStartBeat = 0.095 / 0.6;
    const upEndBeat = downStartBeat;
    const upDurSec = (upEndBeat - upStartBeat) * 0.6;
    const upStartElev = readPose(upStartBeat).elev;
    const upEndElev = pStart.elev;
    const avgUpVel = Math.max(1e-4, Math.abs(upEndElev - upStartElev) / upDurSec);
    let peakDownVel = 0;
    const stepBeat = 0.004 / 0.6;
    for (let b = downStartBeat; b < impactBeat - stepBeat; b += stepBeat) {
      const e0 = readPose(b).elev;
      const e1 = readPose(b + stepBeat).elev;
      const vel = Math.abs(e0 - e1) / 0.004;
      if (vel > peakDownVel) peakDownVel = vel;
    }
    const whipAccelRatio = peakDownVel / avgUpVel;
    assert.ok(
      whipAccelRatio >= 2.2,
      `Expected explosive downstroke whip ratio >= 2.2x, got ${whipAccelRatio.toFixed(2)}x`,
    );

    // Crash glancing sideways sweep check (>= 9.0 cm lateral displacement during rebound follow-through)
    const crashEventsRH = [
      { startBeat: 1.0, piece: 'crash-right', stickZone: 'edge', velocity: 0.95 },
      { startBeat: 3.0, piece: 'crash-right', stickZone: 'edge', velocity: 0.95 },
    ];
    const crashAtImpact = readPose.call(null, 1.0);
    computeSingleStickPose('RH', 1.0, 100, true, crashEventsRH, null, tmpStick);
    const crashImpactPos = tmpStick.fulcrumPos.clone();
    let maxCrashLateralCm = 0;
    for (let b = 1.0; b <= 1.0 + 0.12 / 0.6; b += 0.005) {
      computeSingleStickPose('RH', b, 100, true, crashEventsRH, null, tmpStick);
      const latCm = Math.hypot(tmpStick.fulcrumPos.x - crashImpactPos.x, tmpStick.fulcrumPos.z - crashImpactPos.z) * 100;
      if (latCm > maxCrashLateralCm) maxCrashLateralCm = latCm;
    }
    void crashAtImpact;
    assert.ok(
      maxCrashLateralCm >= 9.0,
      `Crash glancing sweep too small (${maxCrashLateralCm.toFixed(2)} cm, must be >= 9.0 cm)`,
    );

    // 8b. Verify smooth geometric armLift01 on 72 BPM Guanghui Suiyue-style rhythm (zero contact-window spikes, 0 when paused)
    const ghEventsLH = [
      { startBeat: 59.0, piece: 'snare', stickZone: 'center', velocity: 0.89 },
      { startBeat: 61.0, piece: 'snare', stickZone: 'center', velocity: 0.89 },
      { startBeat: 63.0, piece: 'snare', stickZone: 'center', velocity: 0.89 },
    ];
    computeSingleStickPose('LH', 61.0, 72, false, ghEventsLH, null, tmpStick);
    assert.equal(tmpStick.armLift01, 0, 'Paused armLift01 must be strictly 0');
    let prevArmLift = null;
    let maxArmLiftStep = 0;
    for (let b = 60.5; b <= 61.5; b += 0.01) {
      computeSingleStickPose('LH', b, 72, true, ghEventsLH, null, tmpStick);
      const lift = tmpStick.armLift01 ?? 0;
      if (prevArmLift !== null) {
        maxArmLiftStep = Math.max(maxArmLiftStep, Math.abs(lift - prevArmLift));
      }
      prevArmLift = lift;
    }
    assert.ok(
      maxArmLiftStep < 0.25,
      `armLift01 jumped sharply near impact (maxStep=${maxArmLiftStep.toFixed(3)}, must be < 0.25)`,
    );

    // 9. Verify overhead V-angle between left & right sticks converging on snare center (50..95 deg)
    const lhStick = {
      fulcrumPos: new THREE.Vector3(),
      fulcrumQuat: new THREE.Quaternion(),
      tipPos: new THREE.Vector3(),
      piece: 'snare',
      contact01: 0,
    };
    const rhStick = {
      fulcrumPos: new THREE.Vector3(),
      fulcrumQuat: new THREE.Quaternion(),
      tipPos: new THREE.Vector3(),
      piece: 'snare',
      contact01: 0,
    };
    computeSingleStickPose('LH', 1.0, 100, true, [{ startBeat: 1.0, piece: 'snare', stickZone: 'center', velocity: 0.7 }], null, lhStick);
    computeSingleStickPose('RH', 1.0, 100, true, [{ startBeat: 1.0, piece: 'snare', stickZone: 'center', velocity: 0.7 }], null, rhStick);
    const dirLH = lhStick.tipPos.clone().sub(lhStick.fulcrumPos);
    const dirRH = rhStick.tipPos.clone().sub(rhStick.fulcrumPos);
    dirLH.y = 0; dirRH.y = 0;
    dirLH.normalize(); dirRH.normalize();
    const overheadVAngleDeg = (Math.acos(Math.max(-1, Math.min(1, dirLH.dot(dirRH)))) * 180) / Math.PI;
    assert.ok(
      overheadVAngleDeg >= 50 && overheadVAngleDeg <= 95,
      `Overhead stick V-angle ${overheadVAngleDeg.toFixed(1)} deg outside [50, 95] deg`,
    );

    // 10. Verify relaxed elbow stays strictly below shoulder in groove posture (analytical 2-bone check)
    const shoulderY = 1.02;
    const armUpper = 0.285 * 0.94;
    const armFore = 0.252 * 0.94;
    computeSingleStickPose('LH', 1.0, 100, true, grooveEventsLH, null, lhStick);
    const wristDist = Math.hypot(lhStick.fulcrumPos.x - (-0.156), lhStick.fulcrumPos.z - 0.56);
    const elbowDrop = Math.sqrt(Math.max(0.01, armUpper * armUpper - Math.pow(Math.min(armUpper * 0.85, wristDist * 0.5), 2)));
    const approxElbowY = (shoulderY + lhStick.fulcrumPos.y) * 0.5 - elbowDrop * 0.45;
    assert.ok(
      approxElbowY < shoulderY,
      `Expected relaxed elbow (${approxElbowY.toFixed(3)}m) strictly below shoulder (${shoulderY.toFixed(3)}m)`,
    );

    // 11. Full-GLB skeletal reach, boundStickState tip accuracy, leg/knee, cymbal clearances & label layout
    //     Loads public/models/drums/drummer.glb (Ready Player Me adult rig) and runs the EXACT
    //     exported buildDrummerRigFromRoot + solveDrummerPoseAndIK solver used at runtime.
    const glbBuf = fs.readFileSync(path.join(repoRoot, 'public/models/drums/drummer.glb'));
    const glbJsonLen = glbBuf.readUInt32LE(12);
    const glbJson = JSON.parse(glbBuf.subarray(20, 20 + glbJsonLen).toString('utf8'));
    assert.ok(MATCHED_GRIP_CONFIG.fulcrumLocal.z > 0, 'Stick fulcrum must sit on palm +Z side');
    assert.ok(MATCHED_GRIP_CONFIG.palmExitLocal.z > 0, 'Stick palm exit must sit on palm +Z side');

    // Build complete Three.js hierarchy from GLB nodes
    const glbNodes = glbJson.nodes.map((n, idx) => {
      const o = new THREE.Object3D();
      o.name = n.name || `node_${idx}`;
      if (n.translation) o.position.fromArray(n.translation);
      if (n.rotation) o.quaternion.fromArray(n.rotation);
      if (n.scale) o.scale.fromArray(n.scale);
      return o;
    });
    glbJson.nodes.forEach((n, idx) => {
      if (Array.isArray(n.children)) {
        for (const c of n.children) glbNodes[idx].add(glbNodes[c]);
      }
    });
    const glbSceneRoot = new THREE.Group();
    const glbDefaultScene = glbJson.scenes[glbJson.scene ?? 0];
    for (const rootIdx of glbDefaultScene.nodes) glbSceneRoot.add(glbNodes[rootIdx]);

    const modelRoot = new THREE.Group();
    modelRoot.rotation.set(0, Math.PI, 0);
    modelRoot.scale.setScalar(DRUMMER_MODEL_SCALE);
    modelRoot.add(glbSceneRoot);

    const hipGroup = new THREE.Group();
    hipGroup.add(modelRoot);
    const hipWorldBase = new THREE.Vector3(
      THRONE_POS_X,
      THRONE_TOP_Y + DRUMMER_HIP_OFFSET_Y,
      THRONE_POS_Z,
    );
    const drummerRig = buildDrummerRigFromRoot(glbSceneRoot, hipGroup, hipWorldBase);
    const stickInL = buildStickInHandMatrix(true, DRUMMER_MODEL_SCALE);
    const stickInR = buildStickInHandMatrix(false, DRUMMER_MODEL_SCALE);
    const handInL = stickInL.clone().invert();
    const handInR = stickInR.clone().invert();
    const kpPoseRest = getKickPedalWorldPose(0);
    const hpPoseClosed = getHiHatPedalWorldPose(0);

    const outBoundLeft = { pos: new THREE.Vector3(), quat: new THREE.Quaternion() };
    const outBoundRight = { pos: new THREE.Vector3(), quat: new THREE.Quaternion() };
    const realBoundTip = new THREE.Vector3();
    let maxBoundTipErrCm = 0;
    let maxReachRatioPct = 0;
    const boundPieceResults = {};

    const evalFullBodyHit = (hand, piece, stickZone, currentBeat, bpm, events, label) => {
      const otherHand = hand === 'LH' ? 'RH' : 'LH';
      const otherPiece = hand === 'LH' ? 'hihat-closed' : 'snare';
      const sLeft = {
        fulcrumPos: new THREE.Vector3(),
        fulcrumQuat: new THREE.Quaternion(),
        tipPos: new THREE.Vector3(),
        piece: hand === 'LH' ? piece : otherPiece,
        contact01: 0,
        armLift01: 0,
      };
      const sRight = {
        fulcrumPos: new THREE.Vector3(),
        fulcrumQuat: new THREE.Quaternion(),
        tipPos: new THREE.Vector3(),
        piece: hand === 'RH' ? piece : otherPiece,
        contact01: 0,
        armLift01: 0,
      };
      computeSingleStickPose('LH', currentBeat, bpm, true, hand === 'LH' ? events : [], null, sLeft);
      computeSingleStickPose('RH', currentBeat, bpm, true, hand === 'RH' ? events : [], null, sRight);
      const metrics = solveDrummerPoseAndIK({
        hipGroup,
        rig: drummerRig,
        hipWorldBase,
        sticks: { left: sLeft, right: sRight },
        stickInHandLeft: stickInL,
        stickInHandRight: stickInR,
        handInStickLeft: handInL,
        handInStickRight: handInR,
        kickBallWorld: kpPoseRest.ballPos,
        kickPedalPitch: kpPoseRest.angle,
        rightHeelLiftM: 0.024,
        hihatBallWorld: hpPoseClosed.ballPos,
        hihatPedalPitch: hpPoseClosed.angle,
        hihatPedalYaw: HIHAT_PEDAL_YAW,
        currentBeat,
        isPlaying: true,
        outBoundLeft,
        outBoundRight,
      });

      const tgt = getStrikeTarget(piece, stickZone);
      const bound = hand === 'LH' ? outBoundLeft : outBoundRight;
      realBoundTip.set(0, 0, -STICK_TIP_LEN_M).applyQuaternion(bound.quat).add(bound.pos);
      const errCm = realBoundTip.distanceTo(tgt.position) * 100;
      const rawM = hand === 'LH' ? metrics.leftRawReachM : metrics.rightRawReachM;
      const maxM = hand === 'LH' ? metrics.leftMaxReachM : metrics.rightMaxReachM;
      const clamped = hand === 'LH' ? metrics.leftReachClamped : metrics.rightReachClamped;
      const armTotalM = drummerRig.armLenUpper + drummerRig.armLenFore;
      const ratioPct = (rawM / armTotalM) * 100;
      maxBoundTipErrCm = Math.max(maxBoundTipErrCm, errCm);
      maxReachRatioPct = Math.max(maxReachRatioPct, ratioPct);
      boundPieceResults[label] = {
        errCm: Number(errCm.toFixed(2)),
        reachPct: Number(ratioPct.toFixed(1)),
        clamped,
        leanDeg: Number(((metrics.leanRad * 180) / Math.PI).toFixed(1)),
        twistDeg: Number(((metrics.torsoTwistRad * 180) / Math.PI).toFixed(1)),
      };
      assert.ok(
        errCm < 1.5,
        `Real GLB boundStickState tip error for ${label} (${errCm.toFixed(2)} cm) exceeds 1.5 cm (raw=${(rawM*100).toFixed(1)}cm max=${(maxM*100).toFixed(1)}cm)`,
      );
      assert.ok(
        !clamped,
        `Arm locked/clamped at impact on ${label}: raw=${(rawM*100).toFixed(1)}cm > max=${(maxM*100).toFixed(1)}cm`,
      );
      return metrics;
    };

    // Check every hand-struck GM piece (both hands on snare & toms, edge on crashes, bell on ride-bell)
    const pieceChecks = [
      ['LH', 'snare', 'center'],
      ['RH', 'snare', 'center'],
      ['LH', 'rimshot', 'rim'],
      ['RH', 'hihat-closed', 'center'],
      ['RH', 'hihat-open', 'center'],
      ['LH', 'tom-high', 'center'],
      ['RH', 'tom-high', 'center'],
      ['LH', 'tom-mid', 'center'],
      ['RH', 'tom-mid', 'center'],
      ['RH', 'tom-floor', 'center'],
      ['LH', 'crash-left', 'center'],
      ['RH', 'crash-right', 'center'],
      ['RH', 'ride', 'center'],
      ['RH', 'ride-bell', 'bell'],
    ];
    for (const [hand, piece, zone] of pieceChecks) {
      evalFullBodyHit(
        hand,
        piece,
        zone,
        2.0,
        120,
        [{ startBeat: 2.0, piece, stickZone: zone, velocity: 0.9 }],
        `${piece}:${hand}`,
      );
    }

    // Explicitly replay Guanghui Suiyue bar 2 beat 1 (beat 4.0 @ 72 BPM: crash-right + kick)
    const ghPath = path.join(repoRoot, 'public/drum-scores/drm-pop-guanghui-suiyue.json');
    const ghScore = JSON.parse(fs.readFileSync(ghPath, 'utf8'));
    const ghRhEvents = ghScore.notes
      .filter((n) => n.drumMeta?.limb === 'RH' && n.startBeat <= 8)
      .map((n) => ({
        startBeat: n.startBeat,
        piece: n.drumMeta.piece,
        stickZone: n.drumMeta.stickZone ?? 'center',
        velocity: n.velocity,
      }));
    const ghLhEvents = ghScore.notes
      .filter((n) => n.drumMeta?.limb === 'LH' && n.startBeat <= 8)
      .map((n) => ({
        startBeat: n.startBeat,
        piece: n.drumMeta.piece,
        stickZone: n.drumMeta.stickZone ?? 'center',
        velocity: n.velocity,
      }));
    const ghCrashStickR = {
      fulcrumPos: new THREE.Vector3(),
      fulcrumQuat: new THREE.Quaternion(),
      tipPos: new THREE.Vector3(),
      piece: 'crash-right',
      contact01: 0,
      armLift01: 0,
    };
    const ghCrashStickL = {
      fulcrumPos: new THREE.Vector3(),
      fulcrumQuat: new THREE.Quaternion(),
      tipPos: new THREE.Vector3(),
      piece: 'snare',
      contact01: 0,
      armLift01: 0,
    };
    computeSingleStickPose('LH', 4.0, ghScore.bpm, true, ghLhEvents, null, ghCrashStickL);
    computeSingleStickPose('RH', 4.0, ghScore.bpm, true, ghRhEvents, null, ghCrashStickR);
    const kpDownGh = getKickPedalWorldPose(1.0);
    const ghMetrics = solveDrummerPoseAndIK({
      hipGroup,
      rig: drummerRig,
      hipWorldBase,
      sticks: { left: ghCrashStickL, right: ghCrashStickR },
      stickInHandLeft: stickInL,
      stickInHandRight: stickInR,
      handInStickLeft: handInL,
      handInStickRight: handInR,
      kickBallWorld: kpDownGh.ballPos,
      kickPedalPitch: kpDownGh.angle,
      rightHeelLiftM: 0.028,
      hihatBallWorld: hpPoseClosed.ballPos,
      hihatPedalPitch: hpPoseClosed.angle,
      hihatPedalYaw: HIHAT_PEDAL_YAW,
      currentBeat: 4.0,
      isPlaying: true,
      outBoundLeft,
      outBoundRight,
    });
    const ghCrashTarget = getStrikeTarget('crash-right', 'center');
    const ghBoundTip = new THREE.Vector3(0, 0, -STICK_TIP_LEN_M)
      .applyQuaternion(outBoundRight.quat)
      .add(outBoundRight.pos);
    const ghCrashErrCm = ghBoundTip.distanceTo(ghCrashTarget.position) * 100;
    assert.ok(
      ghCrashErrCm < 1.5 && !ghMetrics.rightReachClamped,
      `Guanghui Suiyue beat 4 crash-right failed: err=${ghCrashErrCm.toFixed(2)}cm clamped=${ghMetrics.rightReachClamped}`,
    );

    // Check right/left knee bend angles and thigh-to-snare horizontal clearance
    const rHipP = drummerRig.rightUpLeg.node.getWorldPosition(new THREE.Vector3());
    const rKneeP = drummerRig.rightLeg.node.getWorldPosition(new THREE.Vector3());
    const rAnkleP = drummerRig.rightFoot.node.getWorldPosition(new THREE.Vector3());
    const lHipP = drummerRig.leftUpLeg.node.getWorldPosition(new THREE.Vector3());
    const lKneeP = drummerRig.leftLeg.node.getWorldPosition(new THREE.Vector3());
    const lAnkleP = drummerRig.leftFoot.node.getWorldPosition(new THREE.Vector3());
    const angleDeg = (a, b, c) => {
      const v1 = a.clone().sub(b).normalize();
      const v2 = c.clone().sub(b).normalize();
      return (Math.acos(THREE.MathUtils.clamp(v1.dot(v2), -1, 1)) * 180) / Math.PI;
    };
    const rKneeDeg = angleDeg(rHipP, rKneeP, rAnkleP);
    const lKneeDeg = angleDeg(lHipP, lKneeP, lAnkleP);
    assert.ok(rKneeDeg >= 75 && rKneeDeg <= 125, `Right knee angle ${rKneeDeg.toFixed(1)}° outside [75, 125]`);
    assert.ok(lKneeDeg >= 75 && lKneeDeg <= 125, `Left knee angle ${lKneeDeg.toFixed(1)}° outside [75, 125]`);

    // Check 3D cymbal surface clearances (>= 4.0 cm)
    const sampleCym = (id) => {
      const lay = DRUM_PIECES_LAYOUT[id];
      const q = new THREE.Quaternion().setFromEuler(
        new THREE.Euler(lay.rotation.x, lay.rotation.y, lay.rotation.z, 'XYZ'),
      );
      const c = new THREE.Vector3(lay.position.x, lay.position.y, lay.position.z);
      const pts = [];
      for (let ri = 1; ri <= 6; ri++) {
        const rad = (ri / 6) * lay.radius;
        for (let i = 0; i < 24; i++) {
          const a = (i / 24) * Math.PI * 2;
          pts.push(new THREE.Vector3(Math.cos(a) * rad, 0, Math.sin(a) * rad).applyQuaternion(q).add(c));
        }
      }
      return pts;
    };
    const minCloudDistCm = (ptsA, ptsB) => {
      let best = Infinity;
      for (const a of ptsA) for (const b of ptsB) {
        const d = a.distanceTo(b);
        if (d < best) best = d;
      }
      return best * 100;
    };
    const crashRightRideGapCm = minCloudDistCm(sampleCym('crash-right'), sampleCym('ride'));
    const crashLeftHihatGapCm = minCloudDistCm(sampleCym('crash-left'), sampleCym('hihat-open'));
    assert.ok(
      crashRightRideGapCm >= 4.0,
      `crash-right and ride too close (${crashRightRideGapCm.toFixed(1)} cm < 4 cm)`,
    );
    assert.ok(
      crashLeftHihatGapCm >= 4.0,
      `crash-left and hihat-open too close (${crashLeftHihatGapCm.toFixed(1)} cm < 4 cm)`,
    );

    // Check zero projected 3D label overlap in third-person preset (1280x720)
    const tp = getCameraPresetFraming('third-person');
    const tpCam = new THREE.PerspectiveCamera(tp.fov, 16 / 9, 0.04, 80);
    tpCam.position.copy(tp.pos);
    tpCam.lookAt(tp.lookAt);
    tpCam.updateMatrixWorld(true);
    const labelItems = Object.entries(DRUM_LABEL_BASE_ANCHORS).map(([id, anc]) => ({
      id,
      anchor: new THREE.Vector3(anc.x, anc.y, anc.z),
      scaleX: 0.19,
      scaleY: 0.0475,
      outWorldPos: new THREE.Vector3(),
    }));
    resolveDrumLabelPositions(tpCam, labelItems);
    const tanH = Math.tan(THREE.MathUtils.degToRad(tpCam.fov * 0.5));
    const projRects = labelItems.map((it) => {
      const ndc = it.outWorldPos.clone().project(tpCam);
      const viewZ = it.outWorldPos.clone().applyMatrix4(tpCam.matrixWorldInverse).z;
      const depth = Math.max(0.25, -viewZ);
      return {
        id: it.id,
        x: ndc.x,
        y: ndc.y,
        hw: (it.scaleX * 0.5) / (depth * tanH * tpCam.aspect),
        hh: (it.scaleY * 0.5) / (depth * tanH),
      };
    });
    let labelOverlapCount = 0;
    for (let i = 0; i < projRects.length; i++) {
      for (let j = i + 1; j < projRects.length; j++) {
        const a = projRects[i];
        const b = projRects[j];
        if (Math.abs(a.x - b.x) < a.hw + b.hw && Math.abs(a.y - b.y) < a.hh + b.hh) {
          labelOverlapCount++;
          assert.fail(`3D labels overlap in third-person view: ${a.id} vs ${b.id}`);
        }
      }
    }

    const gripMetrics = {};
    const axX = new THREE.Vector3(1, 0, 0);
    const axY = new THREE.Vector3(0, 1, 0);
    const axZ = new THREE.Vector3(0, 0, 1);
    const makeJoint = (nm) => {
      const n = glbJson.nodes.find((x) => x.name === nm);
      assert.ok(n, `Missing GLB hand joint ${nm}`);
      const o = new THREE.Object3D();
      if (n.translation) o.position.fromArray(n.translation);
      if (n.rotation) o.quaternion.fromArray(n.rotation);
      return o;
    };
    const rotJoint = (o, ax, rad) => o.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(ax, rad));
    const distLine = (p, a, d) => p.distanceTo(a.clone().addScaledVector(d, p.clone().sub(a).dot(d)));

    for (const isLeft of [true, false]) {
      const side = isLeft ? 'Left' : 'Right';
      const s = isLeft ? -1 : 1;
      const hand = new THREE.Object3D();
      hand.scale.setScalar(0.94);
      const chain = (parts) => {
        let par = hand;
        return parts.map((pt) => {
          const j = makeJoint(`${side}Hand${pt}`);
          par.add(j);
          par = j;
          return j;
        });
      };
      const T = chain(['Thumb1', 'Thumb2', 'Thumb3', 'Thumb4']);
      const I = chain(['Index1', 'Index2', 'Index3', 'Index4']);
      const M = chain(['Middle1', 'Middle2', 'Middle3', 'Middle4']);
      const R = chain(['Ring1', 'Ring2', 'Ring3', 'Ring4']);
      const P = chain(['Pinky1', 'Pinky2', 'Pinky3', 'Pinky4']);
      const cfg = MATCHED_GRIP_CONFIG;
      rotJoint(T[0], axZ, s * cfg.thumb.z);
      rotJoint(T[0], axY, -s * cfg.thumb.y);
      rotJoint(T[0], axX, cfg.thumb.x);
      rotJoint(T[1], axX, cfg.thumb.x2);
      rotJoint(T[2], axX, cfg.thumb.x3);
      for (const [arr, ang] of [[I, cfg.index], [M, cfg.middle], [R, cfg.ring], [P, cfg.pinky]]) {
        rotJoint(arr[0], axX, ang[0]);
        rotJoint(arr[1], axX, ang[1]);
        rotJoint(arr[2], axX, ang[2]);
      }
      const mHandInv = buildStickInHandMatrix(isLeft).clone().invert();
      const hPos = new THREE.Vector3();
      const hQuat = new THREE.Quaternion();
      const hScl = new THREE.Vector3();
      mHandInv.decompose(hPos, hQuat, hScl);
      hand.position.copy(hPos);
      hand.quaternion.copy(hQuat);
      hand.updateMatrixWorld(true);

      const stickOrigin = new THREE.Vector3(0, 0, 0);
      const stickDirW = new THREE.Vector3(0, 0, -1);
      const tTip = T[3].getWorldPosition(new THREE.Vector3());
      const i2 = I[1].getWorldPosition(new THREE.Vector3());
      const mTip = M[3].getWorldPosition(new THREE.Vector3());
      const rTip = R[3].getWorldPosition(new THREE.Vector3());
      const pTip = P[3].getWorldPosition(new THREE.Vector3());

      const pinchCm = tTip.distanceTo(i2) * 100;
      const mCm = distLine(mTip, stickOrigin, stickDirW) * 100;
      const rCm = distLine(rTip, stickOrigin, stickDirW) * 100;
      const pCm = distLine(pTip, stickOrigin, stickDirW) * 100;
      assert.ok(pinchCm >= 1.2 && pinchCm <= 2.6, `${side} pinch ${pinchCm.toFixed(2)} cm outside [1.2, 2.6]`);
      assert.ok(mCm <= 1.4 && rCm <= 1.4 && pCm <= 1.4, `${side} wrap too loose: M=${mCm.toFixed(2)} R=${rCm.toFixed(2)} P=${pCm.toFixed(2)} cm`);
      gripMetrics[side.toLowerCase()] = {
        pinchCm: Number(pinchCm.toFixed(2)),
        middleCm: Number(mCm.toFixed(2)),
        ringCm: Number(rCm.toFixed(2)),
        pinkyCm: Number(pCm.toFixed(2)),
      };
    }

    // Verify near-camera drummer fade rules prevent inside-head rendering without clipping elbows/pedals
    assert.equal(computeDrummerHeadFade(0.0), 0, 'head must be invisible at 0.0 m');
    assert.equal(computeDrummerHeadFade(0.15), 0, 'head must be invisible at 0.15 m');
    assert.equal(computeDrummerHeadFade(DRUMMER_CAMERA_FADE_CONFIG.headFadeStartM), 0, 'head must be invisible at headFadeStartM');
    const midFade = computeDrummerHeadFade(
      (DRUMMER_CAMERA_FADE_CONFIG.headFadeStartM + DRUMMER_CAMERA_FADE_CONFIG.headFadeEndM) * 0.5,
    );
    assert.ok(midFade > 0 && midFade < 1, `head fade must smoothly transition at midpoint, got ${midFade}`);
    assert.equal(computeDrummerHeadFade(DRUMMER_CAMERA_FADE_CONFIG.headFadeEndM), 1, 'head must be solid at headFadeEndM');
    assert.equal(computeDrummerHeadFade(1.2), 1, 'head must be solid at 1.2 m');
    for (const matName of ['Wolf3D_Eye', 'Wolf3D_Skin', 'Wolf3D_Teeth', 'Wolf3D_Beard', 'Wolf3D_Headwear']) {
      assert.ok(DRUMMER_HEAD_MATERIAL_NAMES.has(matName), `Missing head material in fade set: ${matName}`);
    }
    assert.ok(
      DRUMMER_CAMERA_FADE_CONFIG.collarFadeOuterM < 0.48,
      `collarFadeOuterM (${DRUMMER_CAMERA_FADE_CONFIG.collarFadeOuterM}) must stay below elbow distance`,
    );
    assert.ok(
      DRUMMER_CAMERA_FADE_CONFIG.nearCamFadeOuterM < 0.25,
      `nearCamFadeOuterM (${DRUMMER_CAMERA_FADE_CONFIG.nearCamFadeOuterM}) must stay below pedal/hand close-up distance`,
    );

    console.log(
      JSON.stringify(
        {
          status: 'PASS',
          piecesChecked: ALL_DRUM_PIECE_IDS.length,
          maxStickTipErrorCm: Number((maxStickTipErr * 100).toFixed(4)),
          maxBoundStickTipErrorCm: Number(maxBoundTipErrCm.toFixed(4)),
          maxArmReachRatioPct: Number(maxReachRatioPct.toFixed(1)),
          ghBar2Beat1CrashErrCm: Number(ghCrashErrCm.toFixed(4)),
          ghBar2Beat1CrashReachPct: Number(((ghMetrics.rightRawReachM / (drummerRig.armLenUpper + drummerRig.armLenFore)) * 100).toFixed(1)),
          rightKneeDeg: Number(rKneeDeg.toFixed(1)),
          leftKneeDeg: Number(lKneeDeg.toFixed(1)),
          crashRightRideGapCm: Number(crashRightRideGapCm.toFixed(1)),
          crashLeftHihatGapCm: Number(crashLeftHihatGapCm.toFixed(1)),
          labelOverlapCount,
          boundPieceResults,
          maxHandBindErrorCm: Number((maxHandBindErr * 100).toFixed(4)),
          kickBeaterGapCm: Number((beaterGapZ * 100).toFixed(4)),
          maxKickFootErrorCm: Number((maxKickFootErr * 100).toFixed(4)),
          maxHiHatFootErrorCm: Number((maxHhFootErr * 100).toFixed(4)),
          kickPedalDownAngleRad: Number(kpDown.angle.toFixed(4)),
          pausedKickDepress: pausedEvalA.kickDepress01,
          normalizedMidiLow: Number(normLow.toFixed(3)),
          normalizedMidiHigh: Number(normHigh.toFixed(3)),
          lhGhostWristSwingCm: Number(lhGhostWristSwingCm.toFixed(2)),
          lhGrooveWristSwingCm: Number(lhWristSwingCm.toFixed(2)),
          rhGrooveWristSwingCm: Number(rhWristSwingCm.toFixed(2)),
          accentWristSwingCm: Number(accentWristSwingCm.toFixed(2)),
          accentMaxElevDeg: Number(lhAccent.maxElev.toFixed(1)),
          accentMaxRelWristDeg: Number(lhAccent.maxRelWristDeg.toFixed(1)),
          maxGrooveWristBendDeg: Number(Math.max(lhGroove.rangeDeg, rhGroove.rangeDeg).toFixed(1)),
          moellerMidDownWristDropPct: Number((wristDropFrac * 100).toFixed(1)),
          moellerMidDownTipDropPct: Number((tipDropFrac * 100).toFixed(1)),
          whipAccelRatio: Number(whipAccelRatio.toFixed(2)),
          crashGlanceSweepCm: Number(maxCrashLateralCm.toFixed(2)),
          maxArmLiftStep72Bpm: Number(maxArmLiftStep.toFixed(4)),
          overheadVAngleDeg: Number(overheadVAngleDeg.toFixed(1)),
          approxElbowBelowShoulderCm: Number(((shoulderY - approxElbowY) * 100).toFixed(1)),
          toeToAxleGapCm: Number(toeToAxleGapCm.toFixed(2)),
          toeToBatterGapCm: Number(toeToBatterGapCm.toFixed(2)),
          minSnareLegClearCm: Number(minSnareLegClearCm.toFixed(2)),
          minHiHatLegClearCm: Number(minHiHatLegClearCm.toFixed(2)),
          gripMetrics,
          armSegmentsM: { upper: Number(armUpper.toFixed(3)), fore: Number(armFore.toFixed(3)) },
        },
        null,
        2,
      ),
    );
  } finally {
    cleanup();
  }
}

runAudit().catch((err) => {
  console.error('DRUM KINEMATICS AUDIT FAILED:', err);
  process.exit(1);
});
