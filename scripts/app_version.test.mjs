import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { buildSync } from 'esbuild';

async function loadAppVersionModule(injectedVersion) {
  const { outputFiles } = buildSync({
    entryPoints: [fileURLToPath(new URL('../src/utils/appVersion.ts', import.meta.url))],
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
    define: {
      __APP_VERSION__: JSON.stringify(injectedVersion),
    },
  });
  return import(
    `data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString('base64')}`
  );
}

test('RELEASE_TAG_RE accepts valid vYYYY.M.D.P and aN tags and rejects leading zeros', async () => {
  const { RELEASE_TAG_RE } = await loadAppVersionModule('v2026.12.21.0');
  assert.equal(RELEASE_TAG_RE.test('v2026.12.21.0'), true);
  assert.equal(RELEASE_TAG_RE.test('v2026.12.21.0a0'), true);
  assert.equal(RELEASE_TAG_RE.test('v2026.1.5.2'), true);
  assert.equal(RELEASE_TAG_RE.test('v2026.01.05.0'), false);
  assert.equal(RELEASE_TAG_RE.test('2026.12.21.0'), false);
  assert.equal(RELEASE_TAG_RE.test('v1.0.0'), false);
  assert.equal(RELEASE_TAG_RE.test('dev'), false);
});

test('getVersionTagUrl maps release tags, describe offsets, and fallback values', async () => {
  const { getVersionTagUrl, APP_VERSION } = await loadAppVersionModule('v2026.12.21.0');
  assert.equal(APP_VERSION, 'v2026.12.21.0');
  assert.equal(
    getVersionTagUrl('v2026.12.21.0'),
    'https://github.com/ypwhs/PianoVis/tree/v2026.12.21.0',
  );
  assert.equal(
    getVersionTagUrl('v2026.12.21.0a0'),
    'https://github.com/ypwhs/PianoVis/tree/v2026.12.21.0a0',
  );
  assert.equal(
    getVersionTagUrl('v2026.12.21.0-2-g1a2b3c4'),
    'https://github.com/ypwhs/PianoVis/commit/1a2b3c4',
  );
  assert.equal(
    getVersionTagUrl('dev'),
    'https://github.com/ypwhs/PianoVis',
  );
  assert.equal(
    getVersionTagUrl('v2026.01.05.0'),
    'https://github.com/ypwhs/PianoVis',
  );
});

test('APP_VERSION falls back to dev when injected version is empty', async () => {
  const { APP_VERSION } = await loadAppVersionModule('   ');
  assert.equal(APP_VERSION, 'dev');
});
