import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function loadTsModule(relPath, extraMocks = {}) {
  const fullPath = path.join(ROOT, relPath);
  const src = fs.readFileSync(fullPath, 'utf8');
  const transpiled = ts.transpileModule(src, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true,
    },
    fileName: fullPath,
  });

  const mod = { exports: {} };
  const fn = new Function('require', 'module', 'exports', transpiled.outputText);
  fn(
    (spec) => {
      if (spec in extraMocks) return extraMocks[spec];
      if (spec === '../types/piano') {
        return {
          DEFAULT_SETTINGS: {
            mode: 'waterfall',
            handMode: 'both',
            tempoScale: 1,
            waterfallSpeed: 1,
            volume: 0.85,
            showFingering: true,
            showHands: true,
            showPedal: true,
            showDynamics: true,
            metronomeEnabled: false,
            noteBadgeMode: 'note',
            solfegeSystem: 'fixed',
            vocalSolfegeMode: 'off',
            vocalSolfegeVolume: 0.72,
            cameraPreset: 'performer',
          },
        };
      }
      if (spec === '../utils/musicTheory') {
        return {
          beatToMeasureInfo: (beat, tsSig) => ({
            measure: Math.floor(beat / (tsSig?.numerator || 4)) + 1,
            beatInMeasure: beat % (tsSig?.numerator || 4),
            isPickup: false,
          }),
          getBeatsPerMeasure: (tsSig) => tsSig?.numerator || 4,
          velocityToDynamic: () => 'mf',
        };
      }
      if (spec === '../utils/leadMelody') {
        return { extractLeadMelody: () => [] };
      }
      if (spec === '../utils/framePacer') {
        return { shouldRenderFrame: () => true };
      }
      throw new Error(`Unexpected require in test loader: ${spec}`);
    },
    mod,
    mod.exports,
  );
  return mod.exports;
}

function readRepoFile(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

function makeShortSong(bpm = 120, totalBeats = 4) {
  return {
    id: 'bg-web-test',
    slug: 'bg-web-test',
    titleZh: '后台测试曲',
    titleEn: 'Background Test',
    composer: 'Tester',
    bpm,
    timeSignature: { numerator: 4, denominator: 4 },
    keySignature: { tonic: 'C', mode: 'major', sharps: 0, labelZh: 'C 大调', labelEn: 'C Major' },
    totalBeats,
    notes: [
      { id: 'n1', midi: 60, startBeat: 0, durationBeats: 1, velocity: 0.7, hand: 'right' },
      { id: 'n2', midi: 64, startBeat: 2, durationBeats: 1, velocity: 0.7, hand: 'right' },
    ],
    pedalEvents: [],
    dynamics: [],
  };
}

test('PlaybackEngine finishes track and fires onEnded on scheduler clock even when rAF never fires', () => {
  const prevRaf = globalThis.requestAnimationFrame;
  const prevCaf = globalThis.cancelAnimationFrame;
  const prevWindow = globalThis.window;
  const prevWorker = globalThis.Worker;

  let intervalCb = null;
  let audioTime = 10.0;

  globalThis.Worker = undefined;
  globalThis.requestAnimationFrame = () => 1; // intentionally never invokes callback (hidden tab!)
  globalThis.cancelAnimationFrame = () => {};
  globalThis.window = {
    setInterval: (cb) => {
      intervalCb = cb;
      return 99;
    },
    clearInterval: () => {
      intervalCb = null;
    },
  };

  try {
    const { PlaybackEngine } = loadTsModule('src/engine/playbackEngine.ts');
    const engine = new PlaybackEngine();
    engine.setClockSource({
      getCurrentTime: () => audioTime,
      getOutputLatencySec: () => 0,
      isRunning: () => true,
    });

    const song = makeShortSong(120, 4); // 2 beats/sec => finishes in 2.0 sec
    let endedCount = 0;
    engine.onEnded(() => {
      endedCount += 1;
    });
    engine.loadSong(song);
    engine.play();
    assert.equal(typeof intervalCb, 'function', 'fallback scheduler interval must start');

    // Advance audio clock past track end without EVER firing rAF.
    audioTime = 12.5;
    intervalCb();

    const snap = engine.getSnapshot();
    assert.equal(endedCount, 1, 'onEnded must fire when background scheduler clock reaches totalBeats');
    assert.equal(snap.isPlaying, false);
    assert.equal(snap.currentBeat, 4);
    engine.dispose();
  } finally {
    globalThis.requestAnimationFrame = prevRaf;
    globalThis.cancelAnimationFrame = prevCaf;
    globalThis.window = prevWindow;
    globalThis.Worker = prevWorker;
  }
});

test('PlaybackEngine.seekTimeSec honors tempoScale and resumeVisualLoop restarts rAF cleanly', () => {
  const prevRaf = globalThis.requestAnimationFrame;
  const prevCaf = globalThis.cancelAnimationFrame;
  const prevWindow = globalThis.window;
  const prevWorker = globalThis.Worker;

  const rafQueue = [];
  let audioTime = 0;
  globalThis.Worker = undefined;
  globalThis.requestAnimationFrame = (cb) => {
    rafQueue.push(cb);
    return rafQueue.length;
  };
  globalThis.cancelAnimationFrame = () => {};
  globalThis.window = {
    setInterval: () => 1,
    clearInterval: () => {},
  };

  try {
    const { PlaybackEngine } = loadTsModule('src/engine/playbackEngine.ts');
    const engine = new PlaybackEngine();
    engine.setClockSource({
      getCurrentTime: () => audioTime,
      getOutputLatencySec: () => 0,
      isRunning: () => true,
    });
    engine.loadSong(makeShortSong(120, 16)); // 2 beats/sec at 1.0x

    engine.seekTimeSec(3.0);
    assert.equal(engine.getSnapshot().currentBeat, 6);

    engine.setSettings({
      mode: 'waterfall',
      handMode: 'both',
      tempoScale: 0.5,
      waterfallSpeed: 1,
      volume: 0.85,
      showFingering: true,
      showHands: true,
      showPedal: true,
      showDynamics: true,
      metronomeEnabled: false,
      noteBadgeMode: 'note',
      solfegeSystem: 'fixed',
      vocalSolfegeMode: 'off',
      vocalSolfegeVolume: 0.72,
      cameraPreset: 'performer',
    });
    engine.seekTimeSec(3.0);
    assert.equal(engine.getSnapshot().currentBeat, 3);

    engine.seekTimeSec(999);
    assert.equal(engine.getSnapshot().currentBeat, 16);

    engine.seekBeat(0);
    engine.play();
    rafQueue.length = 0; // simulate rAF paused in background
    audioTime = 2.0;
    engine.resumeVisualLoop();
    assert.ok(engine.getSnapshot().currentBeat >= 1.5);
    assert.ok(rafQueue.length >= 1 || engine.getSnapshot().isPlaying);
    engine.dispose();
  } finally {
    globalThis.requestAnimationFrame = prevRaf;
    globalThis.cancelAnimationFrame = prevCaf;
    globalThis.window = prevWindow;
    globalThis.Worker = prevWorker;
  }
});

test('buildSilentWavBytes and clampPositionState produce valid payloads', () => {
  const { buildSilentWavBytes, clampPositionState } = loadTsModule('src/utils/mediaSessionBridge.ts');

  const wav = buildSilentWavBytes(1, 8000);
  const ascii = (offset, len) => String.fromCharCode(...wav.slice(offset, offset + len));
  assert.equal(ascii(0, 4), 'RIFF');
  assert.equal(ascii(8, 4), 'WAVE');
  assert.equal(ascii(12, 4), 'fmt ');
  assert.equal(ascii(36, 4), 'data');
  assert.equal(wav.length, 44 + 8000);
  assert.equal(wav[44], 0x80);
  assert.equal(wav[wav.length - 1], 0x80);

  assert.equal(clampPositionState(0, 5, true), null);
  assert.equal(clampPositionState(Number.NaN, 0, false), null);
  assert.deepEqual(clampPositionState(120, -10, true), {
    duration: 120,
    position: 0,
    playbackRate: 1,
  });
  assert.deepEqual(clampPositionState(120, 200, false), {
    duration: 120,
    position: 120,
    playbackRate: 0,
  });
});

test('createMediaSessionController wires metadata, audioSession, keepalive audio, and remote actions', () => {
  const { createMediaSessionController } = loadTsModule('src/utils/mediaSessionBridge.ts');

  const actionMap = new Map();
  const posCalls = [];
  let playCalls = 0;
  let pauseCalls = 0;
  let clockMs = 0;
  const mockAudioSession = { type: 'auto' };
  const mockMediaSession = {
    metadata: null,
    playbackState: 'none',
    setActionHandler(action, fn) {
      if (fn) actionMap.set(action, fn);
      else actionMap.delete(action);
    },
    setPositionState(state) {
      posCalls.push(state);
    },
  };
  const mockAudio = {
    src: 'blob:silent',
    loop: true,
    volume: 0.01,
    play() {
      playCalls += 1;
      return Promise.resolve();
    },
    pause() {
      pauseCalls += 1;
    },
  };

  const events = [];
  const controller = createMediaSessionController({
    getMediaSession: () => mockMediaSession,
    getAudioSession: () => mockAudioSession,
    createMetadata: (init) => ({ ...init }),
    createKeepaliveAudio: () => mockAudio,
    nowMs: () => clockMs,
  });

  controller.update(
    {
      title: '钟',
      artist: '李斯特',
      album: 'PianoVis',
      isPlaying: true,
      currentTimeSec: 12,
      totalTimeSec: 279,
      canStep: true,
    },
    {
      onPlay: () => events.push('play'),
      onPause: () => events.push('pause'),
      onPrev: () => events.push('prev'),
      onNext: () => events.push('next'),
      onSeekTo: (s) => events.push(`seek:${s}`),
    },
  );

  assert.equal(mockAudioSession.type, 'playback');
  assert.equal(playCalls, 1);
  assert.equal(mockMediaSession.playbackState, 'playing');
  assert.equal(mockMediaSession.metadata.title, '钟');
  assert.equal(mockMediaSession.metadata.artist, '李斯特');
  assert.equal(posCalls.length, 1);
  assert.deepEqual(posCalls[0], { duration: 279, position: 12, playbackRate: 1 });

  actionMap.get('play')?.();
  actionMap.get('pause')?.();
  actionMap.get('previoustrack')?.();
  actionMap.get('nexttrack')?.();
  actionMap.get('seekto')?.({ seekTime: 42.5 });
  assert.deepEqual(events, ['play', 'pause', 'prev', 'next', 'seek:42.5']);

  clockMs = 1500;
  controller.update(
    {
      title: '钟',
      artist: '李斯特',
      album: 'PianoVis',
      isPlaying: false,
      currentTimeSec: 42.5,
      totalTimeSec: 279,
      canStep: true,
    },
    {
      onPlay: () => events.push('play'),
      onPause: () => events.push('pause'),
      onPrev: () => events.push('prev'),
      onNext: () => events.push('next'),
      onSeekTo: (s) => events.push(`seek:${s}`),
    },
  );
  assert.equal(pauseCalls, 1);
  assert.equal(mockMediaSession.playbackState, 'paused');

  controller.clear();
  assert.equal(mockMediaSession.metadata, null);
  assert.equal(mockMediaSession.playbackState, 'none');
  assert.equal(actionMap.size, 0);
});

test('Web App and all 4 visualizers keep playing when hidden and wire webMediaSession', () => {
  const appSrc = readRepoFile('src/App.tsx');
  const markMatch = appSrc.match(/const\s+markBackgrounded\s*=\s*\(\)\s*=>\s*\{[\s\S]*?\n    \};/);
  assert.ok(markMatch, 'App.tsx must define markBackgrounded');
  assert.equal(
    markMatch[0].includes('pianoAudio.stopAll()'),
    false,
    'App.tsx markBackgrounded must not stop playing audio on visibilitychange',
  );

  for (const relPath of [
    'src/components/VisualizerPage.tsx',
    'src/components/ViolinVisualizerPage.tsx',
    'src/components/GuitarVisualizerPage.tsx',
    'src/components/DrumVisualizerPage.tsx',
  ]) {
    const src = readRepoFile(relPath);
    assert.ok(src.includes('webMediaSession.update('), `${relPath} must call webMediaSession.update(...)`);
    assert.ok(src.includes('webMediaSession.clear()'), `${relPath} must call webMediaSession.clear()`);
    assert.ok(src.includes('resumeVisualLoop()'), `${relPath} must call resumeVisualLoop() on foreground return`);
    assert.doesNotMatch(
      src,
      /const\s+unsubEnded[\s\S]{0,200}document\.hidden/,
      `${relPath} must not suppress onEnded auto-advance when document.hidden`,
    );
  }

  for (const [relPath, audioStop] of [
    ['src/components/ViolinVisualizerPage.tsx', 'violinAudio.stopAll()'],
    ['src/components/GuitarVisualizerPage.tsx', 'guitarAudio.stopAll()'],
    ['src/components/DrumVisualizerPage.tsx', 'drumAudio.stopAll()'],
  ]) {
    const src = readRepoFile(relPath);
    const visMatch = src.match(/const\s+handleVisibility\s*=\s*\(\)\s*=>\s*\{[\s\S]*?\n    \};/);
    assert.ok(visMatch, `${relPath} must define handleVisibility`);
    assert.equal(
      visMatch[0].includes(audioStop),
      false,
      `${relPath} handleVisibility must not call ${audioStop}`,
    );
  }
});
