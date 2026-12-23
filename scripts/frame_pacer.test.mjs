/**
 * Pure-Node unit tests for `src/utils/framePacer.ts`:
 *  - Verifies zero dropped frames on 60Hz/75Hz displays and fast synthetic test ticks.
 *  - Verifies ~60 FPS pacing on high-refresh displays (120Hz / 144Hz / 165Hz / 240Hz).
 *  - Verifies same-vsync decision deduplication across multiple rAF callbacks.
 *  - Verifies seamless return to passthrough when switching back from 165Hz to 60Hz.
 *  - Verifies render-activity global state synchronization.
 */
import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

async function loadFramePacer() {
  const result = await build({
    absWorkingDir: ROOT,
    entryPoints: [path.join(ROOT, 'src/utils/framePacer.ts')],
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
  });
  const b64 = Buffer.from(result.outputFiles[0].contents).toString('base64');
  return import(`data:text/javascript;base64,${b64}`);
}

const fp = await loadFramePacer();

function simulateRefreshHz(hz, durationSec = 2.0) {
  fp.resetFramePacerForTest();
  const dt = 1000 / hz;
  const totalFrames = Math.round(hz * durationSec);
  let rendered = 0;
  let now = 1000;
  for (let i = 0; i < totalFrames; i++) {
    const decision = fp.shouldRenderFrame(now);
    // Secondary callbacks on the exact same vsync must receive the identical decision
    assert.equal(fp.shouldRenderFrame(now), decision);
    assert.equal(fp.shouldRenderFrame(now + 0.1), decision);
    if (decision) rendered++;
    now += dt;
  }
  return { totalFrames, rendered, fps: rendered / durationSec };
}

test('60Hz and 75Hz displays render every single frame with zero drops', () => {
  const r60 = simulateRefreshHz(60, 2.0);
  assert.equal(r60.rendered, r60.totalFrames, `60Hz dropped frames: ${JSON.stringify(r60)}`);

  const r75 = simulateRefreshHz(75, 2.0);
  assert.equal(r75.rendered, r75.totalFrames, `75Hz dropped frames: ${JSON.stringify(r75)}`);
});

test('120Hz, 144Hz, 165Hz, and 240Hz displays pace smoothly to ~60 FPS', () => {
  for (const hz of [120, 144, 165, 240]) {
    const r = simulateRefreshHz(hz, 2.0);
    assert.ok(
      r.fps >= 55 && r.fps <= 63,
      `${hz}Hz expected 55..63 FPS, got ${r.fps.toFixed(1)} FPS (${r.rendered}/${r.totalFrames})`,
    );
  }
});

test('fast synthetic test ticks (<1ms) never trigger high-refresh throttling', () => {
  fp.resetFramePacerForTest();
  let now = 500;
  for (let i = 0; i < 20; i++) {
    assert.equal(fp.shouldRenderFrame(now), true);
    now += 0.25;
  }
});

test('moving from 165Hz back to 60Hz restores 100% passthrough with zero drops', () => {
  fp.resetFramePacerForTest();
  let now = 1000;
  // 1s at 165Hz -> enters high-refresh mode
  for (let i = 0; i < 165; i++) {
    fp.shouldRenderFrame(now);
    now += 1000 / 165;
  }
  // Switch to 60Hz for 10 warm frames, then verify 60 consecutive 60Hz frames render 100%
  for (let i = 0; i < 10; i++) {
    fp.shouldRenderFrame(now);
    now += 1000 / 60;
  }
  let rendered = 0;
  for (let i = 0; i < 60; i++) {
    if (fp.shouldRenderFrame(now)) rendered++;
    now += 1000 / 60;
  }
  assert.equal(rendered, 60, `Expected 60/60 frames after switching back to 60Hz, got ${rendered}`);
});

test('broadcastRenderActivity syncs global activity state for late-mounting listeners', () => {
  fp.resetFramePacerForTest();
  assert.equal(fp.getLatestRenderActivity(), null);
  fp.broadcastRenderActivity(true);
  assert.equal(fp.getLatestRenderActivity(), true);
  fp.broadcastRenderActivity(false);
  assert.equal(fp.getLatestRenderActivity(), false);
});
