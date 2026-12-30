import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { HARMONY_ROOT, REPO_ROOT } from './helpers/ets_loader.mjs';

test('C++ host unit tests: zlib_bridge + glb_loader + audio offline render', () => {
  const compiler = fs.existsSync('/usr/bin/clang++') ? '/usr/bin/clang++' : 'c++';
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pianovis-harmony-cpp-'));
  const binPath = path.join(tmpDir, 'host_unit_tests');
  const cppRoot = path.join(HARMONY_ROOT, 'entry/src/main/cpp');
  const testCppRoot = path.join(HARMONY_ROOT, 'tests/cpp');

  try {
    const sources = [
      path.join(testCppRoot, 'host_unit_tests.cpp'),
      path.join(cppRoot, 'zlib_bridge/zlib_bridge.cpp'),
      path.join(cppRoot, 'stage3d/glb_loader.cpp'),
      path.join(cppRoot, 'audio/metronome_engine.cpp'),
      path.join(cppRoot, 'audio/solfege_voice_engine.cpp'),
      path.join(cppRoot, 'audio/mp3_decoder.cpp'),
      path.join(cppRoot, 'audio/piano_audio_engine.cpp'),
    ];

    execFileSync(
      compiler,
      [
        '-std=c++17',
        '-O2',
        '-Wall',
        '-Wno-unused-parameter',
        `-I${path.join(testCppRoot, 'host_shims')}`,
        `-I${cppRoot}`,
        ...sources,
        '-lz',
        '-pthread',
        '-o',
        binPath,
      ],
      { cwd: REPO_ROOT, encoding: 'utf8', stdio: 'pipe' }
    );

    const output = execFileSync(binPath, [], {
      cwd: REPO_ROOT,
      encoding: 'utf8',
      env: process.env,
    });
    assert.match(output, /\[PASS\] zlib_bridge host tests/);
    assert.match(output, /\[PASS\] glb_loader host tests/);
    assert.match(output, /\[PASS\] audio offline render host tests/);
    assert.match(output, /ALL C\+\+ HOST UNIT TESTS PASSED/);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
