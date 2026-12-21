import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { buildSync } from 'esbuild';

const { outputFiles } = buildSync({
  entryPoints: [fileURLToPath(new URL('../src/utils/visualizerSettings.ts', import.meta.url))],
  bundle: true,
  write: false,
  platform: 'node',
  format: 'esm',
});

const mod = await import(
  `data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString('base64')}`
);

const typesOutput = buildSync({
  entryPoints: [fileURLToPath(new URL('../src/types/piano.ts', import.meta.url))],
  bundle: true,
  write: false,
  platform: 'node',
  format: 'esm',
});

const { DEFAULT_SETTINGS } = await import(
  `data:text/javascript;base64,${Buffer.from(typesOutput.outputFiles[0].contents).toString('base64')}`
);

function createMemoryWindow(initial = {}) {
  const store = new Map(Object.entries(initial));
  return {
    localStorage: {
      getItem(key) {
        return store.has(key) ? store.get(key) : null;
      },
      setItem(key, value) {
        store.set(key, String(value));
      },
    },
  };
}

test('applyVisualizerSettingsPatch syncs noteBadgeMode and showFingering', () => {
  const hidden = mod.applyVisualizerSettingsPatch(DEFAULT_SETTINGS, { noteBadgeMode: 'none' });
  assert.equal(hidden.noteBadgeMode, 'none');
  assert.equal(hidden.showFingering, false);

  const restored = mod.applyVisualizerSettingsPatch(hidden, { showFingering: true });
  assert.equal(restored.noteBadgeMode, 'finger');
  assert.equal(restored.showFingering, true);

  const byFlagOff = mod.applyVisualizerSettingsPatch(restored, { showFingering: false });
  assert.equal(byFlagOff.noteBadgeMode, 'none');
  assert.equal(byFlagOff.showFingering, false);

  const solfege = mod.applyVisualizerSettingsPatch(byFlagOff, { noteBadgeMode: 'solfege' });
  assert.equal(solfege.noteBadgeMode, 'solfege');
  assert.equal(solfege.showFingering, true);
});

test('applyVisualizerSettingsPatch keeps solfegeSystem as single source of truth for active vocal guide', () => {
  const switchedWhileOff = mod.applyVisualizerSettingsPatch(DEFAULT_SETTINGS, {
    solfegeSystem: 'movable',
  });
  assert.equal(switchedWhileOff.solfegeSystem, 'movable');
  assert.equal(switchedWhileOff.vocalSolfegeMode, 'off');

  const vocalOn = mod.applyVisualizerSettingsPatch(switchedWhileOff, {
    vocalSolfegeMode: 'movable',
  });
  assert.equal(vocalOn.solfegeSystem, 'movable');
  assert.equal(vocalOn.vocalSolfegeMode, 'movable');

  const switchedWhileOn = mod.applyVisualizerSettingsPatch(vocalOn, {
    solfegeSystem: 'fixed',
  });
  assert.equal(switchedWhileOn.solfegeSystem, 'fixed');
  assert.equal(switchedWhileOn.vocalSolfegeMode, 'fixed');

  const vocalDirectMovable = mod.applyVisualizerSettingsPatch(switchedWhileOn, {
    vocalSolfegeMode: 'movable',
  });
  assert.equal(vocalDirectMovable.solfegeSystem, 'movable');
  assert.equal(vocalDirectMovable.vocalSolfegeMode, 'movable');
});

test('applyVisualizerSettingsPatch clamps numeric ranges and ignores non-finite values', () => {
  const clamped = mod.applyVisualizerSettingsPatch(DEFAULT_SETTINGS, {
    waterfallSpeed: 3.5,
    volume: -0.4,
    vocalSolfegeVolume: 1.8,
    tempoScale: 0.1,
  });
  assert.equal(clamped.waterfallSpeed, 1.8);
  assert.equal(clamped.volume, 0);
  assert.equal(clamped.vocalSolfegeVolume, 1);
  assert.equal(clamped.tempoScale, 0.25);

  const fallback = mod.applyVisualizerSettingsPatch(clamped, {
    waterfallSpeed: Number.NaN,
    volume: Number.POSITIVE_INFINITY,
  });
  assert.equal(fallback.waterfallSpeed, 1.8);
  assert.equal(fallback.volume, 0);
});

test('SETTINGS_PRESETS and matchSettingsPreset identify presets accurately', () => {
  assert.equal(mod.matchSettingsPreset(DEFAULT_SETTINGS), 'practice');

  const sightRead = mod.applyVisualizerSettingsPatch(
    DEFAULT_SETTINGS,
    mod.SETTINGS_PRESETS.sightRead,
  );
  assert.equal(mod.matchSettingsPreset(sightRead), 'sightRead');

  const concert = mod.applyVisualizerSettingsPatch(
    sightRead,
    mod.SETTINGS_PRESETS.concert,
  );
  assert.equal(mod.matchSettingsPreset(concert), 'concert');

  const custom = mod.applyVisualizerSettingsPatch(concert, { waterfallSpeed: 1.4 });
  assert.equal(mod.matchSettingsPreset(custom), null);
});

test('getDrawerResetPatch and isDrawerSettingsModified preserve mode, handMode, and tempoScale', () => {
  assert.equal(mod.isDrawerSettingsModified(DEFAULT_SETTINGS), false);

  const nonDrawerChanged = mod.applyVisualizerSettingsPatch(DEFAULT_SETTINGS, {
    mode: 'sheet',
    handMode: 'right',
    tempoScale: 0.75,
  });
  assert.equal(mod.isDrawerSettingsModified(nonDrawerChanged), false);

  const drawerChanged = mod.applyVisualizerSettingsPatch(nonDrawerChanged, {
    cameraPreset: 'cinematic',
    volume: 0.5,
    vocalSolfegeMode: 'movable',
  });
  assert.equal(mod.isDrawerSettingsModified(drawerChanged), true);

  const reset = mod.applyVisualizerSettingsPatch(drawerChanged, mod.getDrawerResetPatch());
  assert.equal(mod.isDrawerSettingsModified(reset), false);
  assert.equal(reset.mode, 'sheet');
  assert.equal(reset.handMode, 'right');
  assert.equal(reset.tempoScale, 0.75);
  assert.equal(reset.cameraPreset, DEFAULT_SETTINGS.cameraPreset);
  assert.equal(reset.volume, DEFAULT_SETTINGS.volume);
  assert.equal(reset.vocalSolfegeMode, DEFAULT_SETTINGS.vocalSolfegeMode);
});

test('loadVisualizerSettings migrates legacy data and handles corrupted JSON', () => {
  const prevWindow = globalThis.window;
  try {
    globalThis.window = createMemoryWindow({
      [mod.SETTINGS_STORAGE_KEY]: '{broken-json',
    });
    assert.deepEqual(mod.loadVisualizerSettings(), DEFAULT_SETTINGS);

    globalThis.window = createMemoryWindow({
      [mod.SETTINGS_STORAGE_KEY]: JSON.stringify({
        showFingering: false,
        vocalSolfegeMode: 'movable',
        vocalSolfegeVolume: 2.5,
        waterfallSpeed: 0.2,
        volume: -1,
        cameraPreset: 'unknown',
      }),
    });
    const loaded = mod.loadVisualizerSettings();
    assert.equal(loaded.noteBadgeMode, 'none');
    assert.equal(loaded.showFingering, false);
    assert.equal(loaded.solfegeSystem, 'movable');
    assert.equal(loaded.vocalSolfegeMode, 'movable');
    assert.equal(loaded.vocalSolfegeVolume, 1);
    assert.equal(loaded.waterfallSpeed, 0.6);
    assert.equal(loaded.volume, 0);
    assert.equal(loaded.cameraPreset, DEFAULT_SETTINGS.cameraPreset);
  } finally {
    globalThis.window = prevWindow;
  }
});
