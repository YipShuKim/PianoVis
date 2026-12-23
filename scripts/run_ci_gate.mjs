#!/usr/bin/env node
/**
 * Parallel wave runner for `npm run ci:gate`.
 *
 * Wave 1 (solo): `npm test` runs on a clean CPU so runtime micro-benchmarks
 *                stay deterministic and free of cross-process contention.
 * Wave 2 (dynamic pool): build + audit:dist, urtext audit, 4-instrument QA
 *                + etude + drums + 60Hz spotlights, violin + guitar 3D audits,
 *                scheduled largest-first across 2..4 workers matching CPU count.
 * Wave 3 (full worker pool): multi-worker full-catalog multiframe hand audit.
 */
import { spawn } from 'node:child_process';
import os from 'node:os';

const IS_WIN = process.platform === 'win32';
const NPM_BIN = IS_WIN ? 'npm.cmd' : 'npm';
const SKIP_MULTIFRAME = process.argv.includes('--skip-multiframe');

function runCommand(label, cmd, args) {
  const t0 = Date.now();
  return new Promise((resolve, reject) => {
    const chunks = [];
    const child = spawn(cmd, args, {
      stdio: ['ignore', 'pipe', 'pipe'],
      env: process.env,
    });
    child.stdout.on('data', (d) => chunks.push(d));
    child.stderr.on('data', (d) => chunks.push(d));
    child.on('error', (err) => {
      reject(new Error(`[${label}] failed to spawn: ${err.message}`));
    });
    child.on('close', (code) => {
      const elapsedMs = Date.now() - t0;
      const output = Buffer.concat(chunks).toString('utf8');
      if (code === 0) {
        resolve({ label, elapsedMs, output });
      } else {
        const err = new Error(`[${label}] exited with code ${code} after ${(elapsedMs / 1000).toFixed(2)}s`);
        err.output = output;
        reject(err);
      }
    });
  });
}

async function runSequence(laneName, steps) {
  const laneStart = Date.now();
  const stepTimings = [];
  for (const [label, cmd, args] of steps) {
    const res = await runCommand(label, cmd, args);
    stepTimings.push({ label: res.label, elapsedMs: res.elapsedMs });
    console.log(`[PASS] ${res.label} (${(res.elapsedMs / 1000).toFixed(2)}s)`);
  }
  return { laneName, elapsedMs: Date.now() - laneStart, stepTimings };
}

function runStreaming(label, cmd, args) {
  const t0 = Date.now();
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, {
      stdio: 'inherit',
      env: process.env,
    });
    child.on('error', reject);
    child.on('close', (code) => {
      const elapsedMs = Date.now() - t0;
      if (code === 0) {
        console.log(`[PASS] ${label} (${(elapsedMs / 1000).toFixed(2)}s)`);
        resolve({ label, elapsedMs });
      } else {
        reject(new Error(`[${label}] exited with code ${code} after ${(elapsedMs / 1000).toFixed(2)}s`));
      }
    });
  });
}

async function main() {
  const totalStart = Date.now();
  const summary = [];

  console.log('=== Wave 1/3: Unit tests (solo CPU for stable benchmarks) ===');
  const w1 = await runStreaming('npm test', NPM_BIN, ['test']);
  summary.push(w1);

  const wave2Concurrency = Math.max(2, Math.min(4, os.cpus().length));
  console.log(`\n=== Wave 2/3: Parallel QA, 3D audits, Urtext & production build (concurrency=${wave2Concurrency}) ===`);
  const wave2Start = Date.now();
  const wave2Tasks = [
    ['build+dist', [
      ['npm run build', NPM_BIN, ['run', 'build']],
      ['npm run audit:dist', NPM_BIN, ['run', 'audit:dist']],
    ]],
    ['urtext', [
      ['audit_pig_urtext_alignment', process.execPath, ['scripts/audit_pig_urtext_alignment.mjs']],
    ]],
    ['check:guitar-hands', [
      ['check:guitar-hands', NPM_BIN, ['run', 'check:guitar-hands']],
    ]],
    ['check:violin-hands', [
      ['check:violin-hands', NPM_BIN, ['run', 'check:violin-hands']],
    ]],
    ['audit_60hz (merry-christmas)', [
      ['audit_60hz (merry-christmas)', process.execPath, ['scripts/audit_60hz_kinematics.mjs', '--song', 'ost-merry-christmas-mr-lawrence']],
    ]],
    ['audit_60hz (jiangnan)', [
      ['audit_60hz (jiangnan)', process.execPath, ['scripts/audit_60hz_kinematics.mjs', '--song', 'pop-famous-jj-jiangnan']],
    ]],
    ['qa:check', [
      ['qa:check', NPM_BIN, ['run', 'qa:check']],
    ]],
    ['qa:violin', [
      ['qa:violin', NPM_BIN, ['run', 'qa:violin']],
    ]],
    ['qa:guitar', [
      ['qa:guitar', NPM_BIN, ['run', 'qa:guitar']],
    ]],
    ['qa:drums', [
      ['qa:drums', NPM_BIN, ['run', 'qa:drums']],
    ]],
    ['etude_fingering.test', [
      ['etude_fingering.test', process.execPath, ['--test', 'scripts/etude_fingering.test.mjs']],
    ]],
    ['check:drums', [
      ['check:drums', NPM_BIN, ['run', 'check:drums']],
    ]],
  ];

  const wave2Results = new Array(wave2Tasks.length);
  let nextTaskIdx = 0;
  async function runWave2Worker() {
    while (true) {
      const idx = nextTaskIdx++;
      if (idx >= wave2Tasks.length) break;
      const [taskName, steps] = wave2Tasks[idx];
      try {
        const value = await runSequence(taskName, steps);
        wave2Results[idx] = { status: 'fulfilled', value };
      } catch (reason) {
        wave2Results[idx] = { status: 'rejected', reason };
      }
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(wave2Concurrency, wave2Tasks.length) }, () => runWave2Worker()),
  );

  const wave2Failures = [];
  for (const res of wave2Results) {
    if (res.status === 'fulfilled') {
      for (const s of res.value.stepTimings) summary.push(s);
    } else {
      wave2Failures.push(res.reason);
    }
  }
  if (wave2Failures.length > 0) {
    for (const err of wave2Failures) {
      console.error(`\n[FAIL] ${err.message}`);
      if (err.output) console.error(err.output);
    }
    process.exit(1);
  }
  console.log(`--- Wave 2/3 wall time: ${((Date.now() - wave2Start) / 1000).toFixed(2)}s ---`);

  if (SKIP_MULTIFRAME) {
    console.log('\n=== Wave 3/3: Skipped (--skip-multiframe; runs in dedicated CI job) ===');
  } else {
    console.log('\n=== Wave 3/3: Full-catalog multi-frame hand audit (parallel workers) ===');
    const w3 = await runStreaming('audit_hand_key_alignment --multiframe-only', process.execPath, [
      'scripts/audit_hand_key_alignment.mjs',
      '--multiframe-only',
    ]);
    summary.push(w3);
  }

  const totalSec = ((Date.now() - totalStart) / 1000).toFixed(2);
  console.log(`\n=== ci:gate summary: ${summary.length} checks passed in ${totalSec}s ===`);
}

main().catch((err) => {
  console.error(`\n[ci:gate FAIL] ${err?.message || err}`);
  if (err?.output) console.error(err.output);
  process.exit(1);
});
