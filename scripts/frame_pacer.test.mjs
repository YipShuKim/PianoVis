/**
 * Pure-Node unit tests for `src/utils/framePacer.ts`:
 *  - Verifies default `'native'` mode renders every single frame (0 drops) at
 *    60Hz / 75Hz / 120Hz / 144Hz / 165Hz / 240Hz.
 *  - Verifies `'60'` mode renders every frame on 60Hz/75Hz displays and fast
 *    synthetic ticks, and paces smoothly to ~60 FPS on > 75Hz displays.
 *  - Verifies live mode switching (`'native' <-> '60'`), subscriber callbacks,
 *    same-vsync decision deduplication, and `localStorage` persistence.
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

function createMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem(key) {
      return map.has(key) ? map.get(key) : null;
    },
    setItem(key, value) {
      map.set(String(key), String(value));
    },
    removeItem(key) {
      map.delete(key);
    },
    clear() {
      map.clear();
    },
  };
}

function withMockStorage(storage, fn) {
  const prevDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    value: storage,
    configurable: true,
    writable: true,
  });
  try {
    return fn();
  } finally {
    if (prevDescriptor) {
      Object.defineProperty(globalThis, 'localStorage', prevDescriptor);
    } else {
      delete globalThis.localStorage;
    }
  }
}

function simulateRefreshHz(hz, mode = 'native', durationSec = 2.0) {
  fp.resetFramePacerForTest();
  if (mode !== 'native') {
    fp.setFrameRateMode(mode);
  }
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

test('default mode is native and renders every frame with zero drops at 60Hz..240Hz', () => {
  fp.resetFramePacerForTest();
  assert.equal(fp.getFrameRateMode(), 'native');

  for (const hz of [60, 75, 120, 144, 165, 240]) {
    const r = simulateRefreshHz(hz, 'native', 2.0);
    assert.equal(
      r.rendered,
      r.totalFrames,
      `native mode dropped frames at ${hz}Hz: ${JSON.stringify(r)}`,
    );
  }
});

test('60 FPS saver mode preserves zero drops on 60Hz and 75Hz displays', () => {
  const r60 = simulateRefreshHz(60, '60', 2.0);
  assert.equal(r60.rendered, r60.totalFrames, `60Hz dropped frames: ${JSON.stringify(r60)}`);

  const r75 = simulateRefreshHz(75, '60', 2.0);
  assert.equal(r75.rendered, r75.totalFrames, `75Hz dropped frames: ${JSON.stringify(r75)}`);
});

test('60 FPS saver mode smoothly paces 120Hz, 144Hz, 165Hz, and 240Hz displays to ~60 FPS', () => {
  for (const hz of [120, 144, 165, 240]) {
    const r = simulateRefreshHz(hz, '60', 2.0);
    assert.ok(
      r.fps >= 55 && r.fps <= 63,
      `${hz}Hz in 60 FPS saver mode expected 55..63 FPS, got ${r.fps.toFixed(1)} FPS (${r.rendered}/${r.totalFrames})`,
    );
  }
});

test('fast synthetic test ticks (<1ms) never trigger high-refresh throttling even in 60 FPS mode', () => {
  fp.resetFramePacerForTest();
  fp.setFrameRateMode('60');
  let now = 500;
  for (let i = 0; i < 20; i++) {
    assert.equal(fp.shouldRenderFrame(now), true);
    now += 0.25;
  }
});

test('in 60 FPS saver mode, moving from 165Hz back to 60Hz restores 100% passthrough', () => {
  fp.resetFramePacerForTest();
  fp.setFrameRateMode('60');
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

test('switching between native and 60 FPS takes effect immediately and notifies subscribers', () => {
  fp.resetFramePacerForTest();
  const seen = [];
  const unsubscribe = fp.subscribeFrameRateMode((mode) => seen.push(mode));

  let now = 1000;
  const dt165 = 1000 / 165;

  // Starts in native: 100% of 165Hz frames run
  let nativeRendered = 0;
  for (let i = 0; i < 165; i++) {
    if (fp.shouldRenderFrame(now)) nativeRendered++;
    now += dt165;
  }
  assert.equal(nativeRendered, 165);

  // Switch live to 60 FPS saver: immediately paces down to ~60 FPS
  fp.setFrameRateMode('60');
  assert.equal(fp.getFrameRateMode(), '60');
  let saverRendered = 0;
  for (let i = 0; i < 165; i++) {
    if (fp.shouldRenderFrame(now)) saverRendered++;
    now += dt165;
  }
  assert.ok(
    saverRendered >= 55 && saverRendered <= 64,
    `Expected ~60 rendered frames after live switch to '60', got ${saverRendered}`,
  );

  // Switch live back to native: 100% of subsequent 165Hz frames run immediately
  fp.setFrameRateMode('native');
  assert.equal(fp.getFrameRateMode(), 'native');
  let restoredRendered = 0;
  for (let i = 0; i < 165; i++) {
    if (fp.shouldRenderFrame(now)) restoredRendered++;
    now += dt165;
  }
  assert.equal(restoredRendered, 165);

  assert.deepEqual(seen, ['60', 'native']);
  unsubscribe();
  fp.setFrameRateMode('60');
  assert.deepEqual(seen, ['60', 'native']);
});

test('frame rate mode persists to localStorage and restores across reloads', () => {
  const storage = createMemoryStorage();
  withMockStorage(storage, () => {
    fp.resetFramePacerForTest();
    assert.equal(fp.getFrameRateMode(), 'native');

    fp.setFrameRateMode('60');
    assert.equal(storage.getItem(fp.FRAME_RATE_MODE_STORAGE_KEY), '60');

    // Simulate reload: reset in-memory cache and re-read from storage
    fp.resetFramePacerForTest();
    assert.equal(fp.getFrameRateMode(), '60');

    // Switch back to native and verify reload keeps native
    fp.setFrameRateMode('native');
    assert.equal(storage.getItem(fp.FRAME_RATE_MODE_STORAGE_KEY), 'native');
    fp.resetFramePacerForTest();
    assert.equal(fp.getFrameRateMode(), 'native');

    // Corrupted / unknown storage value safely falls back to native
    storage.setItem(fp.FRAME_RATE_MODE_STORAGE_KEY, 'invalid-value');
    fp.resetFramePacerForTest();
    assert.equal(fp.getFrameRateMode(), 'native');
  });
});

test('broadcastRenderActivity syncs global activity state for late-mounting listeners', () => {
  fp.resetFramePacerForTest();
  assert.equal(fp.getLatestRenderActivity(), null);
  fp.broadcastRenderActivity(true);
  assert.equal(fp.getLatestRenderActivity(), true);
  fp.broadcastRenderActivity(false);
  assert.equal(fp.getLatestRenderActivity(), false);
});
