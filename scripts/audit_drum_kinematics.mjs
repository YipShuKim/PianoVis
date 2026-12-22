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
  DRUM_PIECES_LAYOUT,
  KICK_AXLE_POS,
  KICK_BATTER_Z,
  KICK_BEATER_FELT_RADIUS,
  KICK_BEATER_IMPACT_ANGLE,
  KICK_BEATER_LENGTH,
  KICK_BEATER_REST_ANGLE,
  KICK_CENTER_Y,
  HIHAT_OPEN_MAX_GAP,
  HIHAT_PEDAL_HINGE_POS,
  HIHAT_PEDAL_LENGTH,
  HIHAT_PEDAL_YAW,
  KICK_PEDAL_HINGE_POS,
  KICK_PEDAL_LENGTH,
  RUG_TOP_Y,
  getStrikeTarget,
  getKickPedalWorldPose,
  getHiHatPedalWorldPose,
} from './scene/drums/DrumGeometry3D.ts';
export {
  STICK_TIP_LEN_M,
  STICK_BUTT_LEN_M,
  STICK_LENGTH_M,
  computeSingleStickPose,
} from './scene/drums/DrumSticks3D.ts';
export {
  getMatchedGripFulcrumLocal,
  computeHandWorldFromStick,
} from './scene/drums/DrumHands3D.ts';
export {
  evaluatePedalKinematics,
} from './scene/drums/DrumFeet3D.ts';`;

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
      DRUM_PIECES_LAYOUT,
      KICK_AXLE_POS,
      KICK_BATTER_Z,
      KICK_BEATER_FELT_RADIUS,
      KICK_BEATER_IMPACT_ANGLE,
      KICK_BEATER_LENGTH,
      KICK_CENTER_Y,
      HIHAT_OPEN_MAX_GAP,
      HIHAT_PEDAL_LENGTH,
      KICK_PEDAL_LENGTH,
      RUG_TOP_Y,
      getStrikeTarget,
      getKickPedalWorldPose,
      getHiHatPedalWorldPose,
      STICK_TIP_LEN_M,
      computeSingleStickPose,
      getMatchedGripFulcrumLocal,
      computeHandWorldFromStick,
      evaluatePedalKinematics,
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

    // 3. Verify right foot stays flush on kick pedal across full travel [0..1]
    let maxKickFootErr = 0;
    for (const d of [0, 0.25, 0.5, 0.75, 1.0]) {
      const kp = getKickPedalWorldPose(d);
      const footBallWorld = new THREE.Vector3(0, 0.012, -KICK_PEDAL_LENGTH * 0.72)
        .applyEuler(new THREE.Euler(kp.angle, 0, 0, 'XYZ'))
        .add(kp.hingePos);
      const err = footBallWorld.distanceTo(kp.ballPos);
      maxKickFootErr = Math.max(maxKickFootErr, err);
      assert.ok(err < 0.008, `Kick foot contact error ${(err * 100).toFixed(2)} cm exceeds 0.8 cm`);
    }

    // 4. Verify left foot stays flush on hi-hat pedal & top cymbal lifts linearly with openness
    let maxHhFootErr = 0;
    for (const o of [0, 0.5, 1.0]) {
      const hp = getHiHatPedalWorldPose(o);
      assert.ok(
        Math.abs(hp.topCymbalLift - o * HIHAT_OPEN_MAX_GAP) < 1e-5,
        'Hi-hat upper cymbal lift mismatch',
      );
      const footEuler = new THREE.Euler(hp.angle, hp.yaw, 0, 'YXZ');
      const footBallWorld = new THREE.Vector3(0, 0.012, -HIHAT_PEDAL_LENGTH * 0.72)
        .applyEuler(footEuler)
        .add(hp.hingePos);
      const err = footBallWorld.distanceTo(hp.ballPos);
      maxHhFootErr = Math.max(maxHhFootErr, err);
      assert.ok(err < 0.008, `Hi-hat foot contact error ${(err * 100).toFixed(2)} cm exceeds 0.8 cm`);
    }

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

    console.log(
      JSON.stringify(
        {
          status: 'PASS',
          piecesChecked: ALL_DRUM_PIECE_IDS.length,
          maxStickTipErrorCm: Number((maxStickTipErr * 100).toFixed(4)),
          maxHandBindErrorCm: Number((maxHandBindErr * 100).toFixed(4)),
          kickBeaterGapCm: Number((beaterGapZ * 100).toFixed(4)),
          maxKickFootErrorCm: Number((maxKickFootErr * 100).toFixed(4)),
          maxHiHatFootErrorCm: Number((maxHhFootErr * 100).toFixed(4)),
          kickPedalDownAngleRad: Number(kpDown.angle.toFixed(4)),
          pausedKickDepress: pausedEvalA.kickDepress01,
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
