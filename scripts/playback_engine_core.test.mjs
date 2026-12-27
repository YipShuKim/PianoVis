/**
 * Pure-Node tests for PlaybackEngine dual-clock lookahead scheduling:
 *  - noteOn/noteOff pairing, finite monotonic `when`, and handMode filtering
 *  - seekBeat, pause/stop cleanup, and tempoScale (0.5x / 2.0x) progression
 *  - Overlapping sustain pedal merging, metronome accents (4/4 & 3/4 + pickup), lead melody sync
 *  - Smooth clock handoff when hardware AudioContext pauses or stalls
 */
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const modPromise = (async () => {
  const result = await build({
    absWorkingDir: ROOT,
    stdin: {
      resolveDir: path.join(ROOT, 'src'),
      contents: `
        export { PlaybackEngine } from './engine/playbackEngine';
        export { resolveScorePedals } from './utils/scorePedal';
        export { DEFAULT_SETTINGS } from './types/piano';
      `,
    },
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
  });
  const code = Buffer.from(result.outputFiles[0].contents).toString('base64');
  return import(`data:text/javascript;base64,${code}`);
})();

function makeVirtualClock() {
  let perfMs = 1000;
  let audioSec = 10.0;
  let audioRunning = true;
  let rafSeq = 1;
  const rafQueue = new Map();
  let intervalSeq = 1;
  const intervals = new Map();

  const prevWindow = globalThis.window;
  const prevRaf = globalThis.requestAnimationFrame;
  const prevCancelRaf = globalThis.cancelAnimationFrame;
  const prevPerf = globalThis.performance;

  const mockWindow = {
    setInterval(fn, _ms) {
      const id = intervalSeq++;
      intervals.set(id, fn);
      return id;
    },
    clearInterval(id) {
      intervals.delete(id);
    },
  };

  globalThis.window = mockWindow;
  globalThis.performance = { now: () => perfMs };
  globalThis.requestAnimationFrame = (cb) => {
    const id = rafSeq++;
    rafQueue.set(id, cb);
    return id;
  };
  globalThis.cancelAnimationFrame = (id) => {
    rafQueue.delete(id);
  };

  const clockSource = {
    getCurrentTime: () => audioSec,
    getOutputLatencySec: () => 0,
    isRunning: () => audioRunning,
  };

  function step({ deltaMs, advanceAudio = true }) {
    perfMs += deltaMs;
    if (advanceAudio && audioRunning) {
      audioSec += deltaMs / 1000;
    }
    for (const fn of [...intervals.values()]) fn();
    const pending = [...rafQueue.entries()];
    rafQueue.clear();
    for (const [, cb] of pending) cb(perfMs);
  }

  function advanceTo(totalMs, stepMs = 25, advanceAudio = true) {
    let remaining = totalMs;
    while (remaining > 0) {
      const dt = Math.min(stepMs, remaining);
      step({ deltaMs: dt, advanceAudio });
      remaining -= dt;
    }
  }

  function restore() {
    if (prevWindow === undefined) delete globalThis.window;
    else globalThis.window = prevWindow;
    if (prevRaf === undefined) delete globalThis.requestAnimationFrame;
    else globalThis.requestAnimationFrame = prevRaf;
    if (prevCancelRaf === undefined) delete globalThis.cancelAnimationFrame;
    else globalThis.cancelAnimationFrame = prevCancelRaf;
    if (prevPerf === undefined) delete globalThis.performance;
    else globalThis.performance = prevPerf;
  }

  return {
    clockSource,
    step,
    advanceTo,
    setAudioRunning: (v) => {
      audioRunning = v;
    },
    setAudioTime: (sec) => {
      audioSec = sec;
    },
    restore,
  };
}

function makeSong(overrides = {}) {
  return {
    id: 'test-core-song',
    titleZh: '核心调度测试曲',
    titleEn: 'Core Engine Test',
    composer: 'Test',
    category: 'beginner',
    difficulty: 1,
    bpm: 120, // 2 beats/sec
    tempoMarking: 'Allegro',
    timeSignature: { numerator: 4, denominator: 4 },
    timeSignatureChanges: [],
    keySignature: { tonic: 'C', mode: 'major', sharps: 0, labelZh: 'C大调', labelEn: 'C major' },
    pickupBeats: 0,
    totalBeats: 16,
    description: 'Test',
    techniqueFocus: [],
    accentColor: '#ffffff',
    notes: [
      { id: 'r1', midi: 64, startBeat: 0, durationBeats: 1, hand: 'right', finger: 3, velocity: 84 },
      { id: 'l1', midi: 48, startBeat: 0, durationBeats: 2, hand: 'left', finger: 5, velocity: 72 },
      { id: 'r2', midi: 67, startBeat: 1, durationBeats: 1, hand: 'right', finger: 5, velocity: 88 },
      { id: 'r3', midi: 69, startBeat: 2, durationBeats: 2, hand: 'right', finger: 4, velocity: 90 },
      { id: 'l2', midi: 55, startBeat: 2, durationBeats: 2, hand: 'left', finger: 1, velocity: 74 },
      { id: 'r4', midi: 72, startBeat: 4, durationBeats: 1, hand: 'right', finger: 5, velocity: 92 },
    ],
    pedalEvents: [],
    dynamics: [],
    ...overrides,
  };
}

test('lookahead noteOn/noteOff pairing with monotonic finite `when` and handMode switch cleanup', async () => {
  const { PlaybackEngine, DEFAULT_SETTINGS } = await modPromise;
  const v = makeVirtualClock();
  const engine = new PlaybackEngine();
  try {
    engine.setClockSource(v.clockSource);
    const song = makeSong({ totalBeats: 8 });
    engine.loadSong(song);

    const onEvents = [];
    const offEvents = [];
    let cancels = 0;
    engine.onNoteOn((note, when) => onEvents.push({ id: note.id, hand: note.hand, when }));
    engine.onNoteOff((note, when) => offEvents.push({ id: note.id, hand: note.hand, when }));
    engine.onCancelScheduled(() => {
      cancels++;
    });

    engine.play();
    v.advanceTo(3000, 25); // 6 beats at 120 BPM

    const seenOn = new Map();
    for (const ev of onEvents) {
      assert.equal(Number.isFinite(ev.when), true, `non-finite when on ${ev.id}`);
      assert.equal(seenOn.has(ev.id), false, `duplicate noteOn for ${ev.id}`);
      seenOn.set(ev.id, ev.when);
    }
    assert.equal(onEvents.length, song.notes.length);
    for (let i = 1; i < onEvents.length; i++) {
      assert.ok(onEvents[i].when >= onEvents[i - 1].when - 1e-9);
    }
    assert.equal(offEvents.length, song.notes.length);
    for (const ev of offEvents) {
      assert.equal(Number.isFinite(ev.when), true, `non-finite off when on ${ev.id}`);
      assert.ok(ev.when >= seenOn.get(ev.id), `noteOff before noteOn for ${ev.id}`);
    }

    // Switch to right-hand-only mid-playback and verify left-hand notes are canceled & filtered
    engine.stop();
    onEvents.length = 0;
    offEvents.length = 0;
    cancels = 0;

    engine.play();
    v.advanceTo(250, 25); // beat ~0.5: r1 & l1 active
    assert.ok(onEvents.some((e) => e.hand === 'left'));

    const cancelsBefore = cancels;
    engine.setSettings({ ...DEFAULT_SETTINGS, handMode: 'right' });
    assert.ok(cancels > cancelsBefore, 'switching handMode must cancel previously scheduled notes');
    assert.ok(offEvents.some((e) => e.id === 'l1'), 'active left note must be released immediately');

    onEvents.length = 0;
    v.advanceTo(2500, 25);
    assert.ok(onEvents.length > 0);
    assert.ok(onEvents.every((e) => e.hand === 'right'), 'right-hand mode must not schedule left-hand notes');
  } finally {
    engine.dispose();
    v.restore();
  }
});

test('seekBeat, pause/stop cleanup, and tempoScale (0.5x / 2.0x) progression', async () => {
  const { PlaybackEngine, DEFAULT_SETTINGS } = await modPromise;
  const v = makeVirtualClock();
  const engine = new PlaybackEngine();
  try {
    engine.setClockSource(v.clockSource);
    engine.loadSong(makeSong({ totalBeats: 16 }));

    const onEvents = [];
    const offEvents = [];
    let cancels = 0;
    engine.onNoteOn((n) => onEvents.push(n.id));
    engine.onNoteOff((n) => offEvents.push(n.id));
    engine.onCancelScheduled(() => {
      cancels++;
    });

    // Forward seek while playing cancels old audio and avoids replaying earlier notes
    engine.play();
    v.advanceTo(200, 25);
    const cancelsBeforeSeek = cancels;
    onEvents.length = 0;
    offEvents.length = 0;

    engine.seekBeat(3.0);
    assert.ok(cancels > cancelsBeforeSeek);
    assert.ok(offEvents.length > 0);
    assert.ok(Math.abs(engine.getSnapshot().currentBeat - 3.0) < 1e-3);
    assert.equal(onEvents.includes('r1'), false, 'past note r1 must not replay after seeking to beat 3');
    assert.equal(onEvents.includes('r2'), false, 'past note r2 must not replay after seeking to beat 3');

    // tempoScale = 2.0 (120 BPM * 2 => 4 beats/sec): 1000ms => +4 beats
    engine.setSettings({ ...DEFAULT_SETTINGS, tempoScale: 2.0 });
    const bFastStart = engine.getSnapshot().currentBeat;
    v.advanceTo(1000, 25);
    const bFastDelta = engine.getSnapshot().currentBeat - bFastStart;
    assert.ok(Number.isFinite(bFastDelta) && Math.abs(bFastDelta - 4.0) < 0.25, `expected ~4 beats at 2x, got ${bFastDelta}`);

    // tempoScale = 0.5 (120 BPM * 0.5 => 1 beat/sec): 1000ms => +1 beat
    engine.setSettings({ ...DEFAULT_SETTINGS, tempoScale: 0.5 });
    const bSlowStart = engine.getSnapshot().currentBeat;
    v.advanceTo(1000, 25);
    const bSlowDelta = engine.getSnapshot().currentBeat - bSlowStart;
    assert.ok(Number.isFinite(bSlowDelta) && Math.abs(bSlowDelta - 1.0) < 0.2, `expected ~1 beat at 0.5x, got ${bSlowDelta}`);

    // pause stops beat progression cleanly
    engine.pause();
    const pausedBeat = engine.getSnapshot().currentBeat;
    v.advanceTo(1000, 25);
    assert.equal(engine.getSnapshot().isPlaying, false);
    assert.equal(engine.getSnapshot().currentBeat, pausedBeat);

    // stop resets to beat 0 and cancels
    const cancelsBeforeStop = cancels;
    engine.stop();
    assert.ok(cancels > cancelsBeforeStop);
    assert.equal(engine.getSnapshot().currentBeat, 0);
    assert.equal(engine.getSnapshot().isPlaying, false);
  } finally {
    engine.dispose();
    v.restore();
  }
});

test('overlapping sustain pedals merge seamlessly, metronome accents match meter/pickup, and lead melody syncs', async () => {
  const { PlaybackEngine, DEFAULT_SETTINGS } = await modPromise;
  const v = makeVirtualClock();
  const engine = new PlaybackEngine();
  try {
    engine.setClockSource(v.clockSource);
    const song = makeSong({
      totalBeats: 8,
      timeSignature: { numerator: 3, denominator: 4 },
      pickupBeats: 1,
      pedalEvents: [
        { startBeat: 0, endBeat: 4 },
        { startBeat: 3.5, endBeat: 7 },
      ],
      notes: [
        { id: 'm1', midi: 72, startBeat: 0, durationBeats: 1, hand: 'right', finger: 5, velocity: 88 },
        { id: 'm2', midi: 74, startBeat: 1, durationBeats: 1, hand: 'right', finger: 5, velocity: 90 },
        { id: 'm3', midi: 76, startBeat: 2, durationBeats: 1, hand: 'right', finger: 5, velocity: 86 },
        { id: 'm4', midi: 77, startBeat: 3, durationBeats: 1, hand: 'right', finger: 5, velocity: 86 },
        { id: 'm5', midi: 79, startBeat: 4, durationBeats: 1, hand: 'right', finger: 5, velocity: 92 },
        { id: 'm6', midi: 81, startBeat: 5, durationBeats: 1, hand: 'right', finger: 5, velocity: 88 },
      ],
    });
    engine.loadSong(song);

    const pedalTransitions = [];
    const metTicks = [];
    const leadOns = [];
    const leadOffs = [];
    engine.onPedalChange((active, when) => pedalTransitions.push({ active, when }));
    engine.onMetronomeBeat((isAccent, beatNumber, when) => metTicks.push({ isAccent, beatNumber, when }));
    engine.onLeadNoteOn((lead, when) => leadOns.push({ id: lead.id, when }));
    engine.onLeadNoteOff((lead, when) => leadOffs.push({ id: lead.id, when }));

    // Metronome disabled by default => zero ticks
    engine.play();
    v.advanceTo(1000, 25);
    assert.equal(metTicks.length, 0);
    engine.stop();

    // Enable metronome in 3/4 with 1-beat pickup
    pedalTransitions.length = 0;
    metTicks.length = 0;
    leadOns.length = 0;
    leadOffs.length = 0;

    engine.setSettings({ ...DEFAULT_SETTINGS, metronomeEnabled: true });
    engine.play();
    v.advanceTo(3800, 25); // 7.6 beats

    // Overlapping [0..4] + [3.5..7] must emit a single true -> false pair without mid-release dip
    const activeFlags = pedalTransitions.map((t) => t.active);
    assert.deepEqual(activeFlags, [true, false], `expected merged pedal transitions, got ${JSON.stringify(pedalTransitions)}`);

    // Pickup beat (beat 0) is NOT accented; bar 1 downbeat (beat 1) and bar 2 downbeat (beat 4) ARE accented
    assert.ok(metTicks.length >= 6);
    assert.equal(metTicks[0].isAccent, false, 'pickup beat must not be accented');
    assert.equal(metTicks[1].isAccent, true, 'measure 1 downbeat must be accented');
    assert.equal(metTicks[2].isAccent, false);
    assert.equal(metTicks[3].isAccent, false);
    assert.equal(metTicks[4].isAccent, true, 'measure 2 downbeat must be accented');

    // Lead melody callbacks fire in sync and release cleanly on seek
    assert.ok(leadOns.length >= 5);
    assert.ok(leadOns.every((l) => Number.isFinite(l.when)));
    assert.ok(leadOffs.length >= 4);

    const leadOffCountBeforeSeek = leadOffs.length;
    engine.seekBeat(0);
    assert.ok(leadOffs.length >= leadOffCountBeforeSeek);
  } finally {
    engine.dispose();
    v.restore();
  }
});

test('smooth clock handoff when hardware AudioContext is suspended or stalls', async () => {
  const { PlaybackEngine } = await modPromise;
  const v = makeVirtualClock();
  const engine = new PlaybackEngine();
  try {
    engine.setClockSource(v.clockSource);
    engine.loadSong(makeSong({ totalBeats: 20 }));

    // 1. Advance normally on hardware audio clock
    engine.play();
    v.advanceTo(500, 25);
    const beatBeforeFreeze = engine.getSnapshot().currentBeat;
    assert.ok(beatBeforeFreeze > 0.7 && beatBeforeFreeze < 1.3);

    // 2. Hardware clock stalls mid-song (still reports running, but currentTime stops advancing)
    let prevBeat = beatBeforeFreeze;
    for (let i = 0; i < 100; i++) {
      v.step({ deltaMs: 25, advanceAudio: false });
      const b = engine.getSnapshot().currentBeat;
      assert.equal(Number.isFinite(b), true);
      assert.ok(b >= prevBeat - 1e-9, `beat moved backward during stall: ${prevBeat} -> ${b}`);
      prevBeat = b;
    }
    assert.ok(prevBeat > beatBeforeFreeze + 1.2, `expected monotonic fallback advance during stall, got ${beatBeforeFreeze} -> ${prevBeat}`);

    // 3. Hardware clock suspended -> stays monotonic on performance.now fallback
    v.setAudioRunning(false);
    const beatAtSuspend = prevBeat;
    for (let i = 0; i < 20; i++) {
      v.step({ deltaMs: 25, advanceAudio: false });
      const b = engine.getSnapshot().currentBeat;
      assert.ok(b >= prevBeat - 1e-9);
      prevBeat = b;
    }
    assert.ok(prevBeat > beatAtSuspend + 0.5);

    // 4. Resume hardware clock & reset tracker without backward jump
    v.setAudioTime(25.0);
    v.setAudioRunning(true);
    engine.resetClockTracker();
    const beatAtResume = engine.getSnapshot().currentBeat;
    assert.ok(beatAtResume >= prevBeat - 1e-3);
    v.advanceTo(500, 25, true);
    assert.ok(engine.getSnapshot().currentBeat > beatAtResume + 0.7);
  } finally {
    engine.dispose();
    v.restore();
  }
});

test('simultaneous chord and back-to-back repeated pitch emit zero dropped notes with noteOff before next noteOn', async () => {
  const { PlaybackEngine } = await modPromise;
  const v = makeVirtualClock();
  const engine = new PlaybackEngine();
  try {
    engine.setClockSource(v.clockSource);
    const chordAndRepeatSong = makeSong({
      totalBeats: 4,
      notes: [
        // 4-note simultaneous chord at beat 0
        { id: 'c1', midi: 48, startBeat: 0, durationBeats: 1, hand: 'left', finger: 5, velocity: 78 },
        { id: 'c2', midi: 55, startBeat: 0, durationBeats: 1, hand: 'left', finger: 1, velocity: 76 },
        { id: 'c3', midi: 60, startBeat: 0, durationBeats: 1, hand: 'right', finger: 1, velocity: 82 },
        { id: 'c4', midi: 64, startBeat: 0, durationBeats: 1, hand: 'right', finger: 3, velocity: 86 },
        // Same-pitch seamless re-attack right at beat 1 (midi 64 -> 64) and beat 2 (midi 64 -> 64)
        { id: 'rep1', midi: 64, startBeat: 1, durationBeats: 1, hand: 'right', finger: 3, velocity: 88 },
        { id: 'rep2', midi: 64, startBeat: 2, durationBeats: 1, hand: 'right', finger: 3, velocity: 90 },
      ],
    });
    engine.loadSong(chordAndRepeatSong);

    const events = [];
    engine.onNoteOn((n, when) => events.push({ kind: 'on', id: n.id, midi: n.midi, when }));
    engine.onNoteOff((n, when) => events.push({ kind: 'off', id: n.id, midi: n.midi, when }));

    engine.play();
    v.advanceTo(2200, 25); // 4.4 beats at 120 BPM (past song end)

    // Every note must trigger exactly 1 noteOn and 1 noteOff (zero dropped notes)
    for (const note of chordAndRepeatSong.notes) {
      assert.equal(events.filter((e) => e.kind === 'on' && e.id === note.id).length, 1, `expected 1 noteOn for ${note.id}`);
      assert.equal(events.filter((e) => e.kind === 'off' && e.id === note.id).length, 1, `expected 1 noteOff for ${note.id}`);
    }

    // Repeated MIDI 64 sequence must emit off before next on
    const c4OffIdx = events.findIndex((e) => e.kind === 'off' && e.id === 'c4');
    const rep1OnIdx = events.findIndex((e) => e.kind === 'on' && e.id === 'rep1');
    const rep1OffIdx = events.findIndex((e) => e.kind === 'off' && e.id === 'rep1');
    const rep2OnIdx = events.findIndex((e) => e.kind === 'on' && e.id === 'rep2');
    assert.ok(c4OffIdx >= 0 && c4OffIdx < rep1OnIdx, 'c4 noteOff must precede rep1 noteOn');
    assert.ok(rep1OffIdx >= 0 && rep1OffIdx < rep2OnIdx, 'rep1 noteOff must precede rep2 noteOn');
  } finally {
    engine.dispose();
    v.restore();
  }
});

test('variable tempoChanges and fermata slowdown drive exact playback durations, effectiveBpm, when timestamps, and seekTimeSec', async () => {
  const { PlaybackEngine, DEFAULT_SETTINGS } = await modPromise;
  const v = makeVirtualClock();
  const engine = new PlaybackEngine();
  try {
    engine.setClockSource(v.clockSource);
    const song = makeSong({
      bpm: 120, // 0.5 s/beat on beat 0..2
      totalBeats: 8,
      tempoChanges: [
        { beat: 2, bpm: 60, label: 'rit.' }, // 1.0 s/beat on beat 2..4 (2s)
        { beat: 4, bpm: 40 }, // 1.5 s/beat on beat 4..6 (3s fermata hold)
        { beat: 6, bpm: 160, label: 'Presto' }, // 0.375 s/beat on beat 6..8 (0.75s)
      ],
      fermatas: [{ beat: 4, hand: 'both' }],
      notes: [
        { id: 't0', midi: 60, startBeat: 0, durationBeats: 2, hand: 'right', finger: 1, velocity: 80 },
        { id: 't1', midi: 62, startBeat: 2, durationBeats: 2, hand: 'right', finger: 2, velocity: 80 },
        { id: 't2', midi: 64, startBeat: 4, durationBeats: 2, hand: 'right', finger: 3, velocity: 90 },
        { id: 't3', midi: 67, startBeat: 6, durationBeats: 2, hand: 'right', finger: 5, velocity: 95 },
      ],
    });
    engine.loadSong(song);

    // Total base duration = 2*0.5 + 2*1.0 + 2*1.5 + 2*0.375 = 6.75s
    assert.ok(Math.abs(engine.getSnapshot().totalTimeSec - 6.75) < 1e-6);
    assert.equal(engine.getSnapshot().effectiveBpm, 120);

    // Verify seekTimeSec <-> seekBeat round-trip across every tempo boundary
    engine.seekTimeSec(1.5); // 1.0s into beat 0..2 + 0.5s into 60 BPM => beat 2.5
    assert.ok(Math.abs(engine.getSnapshot().currentBeat - 2.5) < 1e-6);
    assert.equal(engine.getSnapshot().effectiveBpm, 60);

    engine.seekBeat(4.5); // 1.0 + 2.0 + 0.75 = 3.75s
    assert.ok(Math.abs(engine.getSnapshot().currentTimeSec - 3.75) < 1e-6);
    assert.equal(engine.getSnapshot().effectiveBpm, 40);

    engine.seekTimeSec(6.375); // 6.0 + 0.375 => beat 7.0
    assert.ok(Math.abs(engine.getSnapshot().currentBeat - 7.0) < 1e-6);
    assert.equal(engine.getSnapshot().effectiveBpm, 160);

    // Verify tempoScale (0.5x doubles totalTimeSec and halves effectiveBpm)
    engine.setSettings({ ...DEFAULT_SETTINGS, tempoScale: 0.5 });
    assert.ok(Math.abs(engine.getSnapshot().totalTimeSec - 13.5) < 1e-6);
    assert.equal(engine.getSnapshot().effectiveBpm, 80);

    // Schedule from start at 1.0x and assert exact hardware `when` gaps match fermata hold
    engine.setSettings({ ...DEFAULT_SETTINGS, tempoScale: 1.0 });
    engine.seekBeat(0);
    const onWhen = new Map();
    const offWhen = new Map();
    engine.onNoteOn((n, when) => onWhen.set(n.id, when));
    engine.onNoteOff((n, when) => offWhen.set(n.id, when));

    engine.play();
    v.advanceTo(7000, 25);

    assert.ok(Math.abs(onWhen.get('t1') - onWhen.get('t0') - 1.0) < 1e-6, 'beat 0..2 at 120 BPM = 1.0s');
    assert.ok(Math.abs(onWhen.get('t2') - onWhen.get('t1') - 2.0) < 1e-6, 'beat 2..4 at 60 BPM = 2.0s');
    assert.ok(Math.abs(offWhen.get('t2') - onWhen.get('t2') - 3.0) < 1e-6, 'beat 4..6 fermata at 40 BPM = 3.0s');
    assert.ok(Math.abs(onWhen.get('t3') - onWhen.get('t2') - 3.0) < 1e-6, 'beat 6 onset follows 3.0s fermata');
    assert.ok(Math.abs(offWhen.get('t3') - onWhen.get('t3') - 0.75) < 1e-6, 'beat 6..8 Presto at 160 BPM = 0.75s');
  } finally {
    engine.dispose();
    v.restore();
  }
});

test('two touching pedal markings release notes on the boundary and re-engage afterwards', async () => {
  const { PlaybackEngine } = await modPromise;
  const v = makeVirtualClock();
  const engine = new PlaybackEngine();
  try {
    engine.setClockSource(v.clockSource);
    engine.loadSong(makeSong({ pedalEvents: [{ startBeat: 2, endBeat: 4 }, { startBeat: 0, endBeat: 2 }] }));
    const events = [];
    engine.onPedalChange((active, when) => events.push({ active, when }));
    engine.play();
    v.advanceTo(2500, 25);
    assert.deepEqual(events.map(e => e.active), [true, false, true, false]);
    assert.ok(events[1].when < 11 && events[2].when > 11);
  } finally {
    engine.dispose();
    v.restore();
  }
});

test('regular full/half bars clear only sustained bass seconds, including a release at pedal down', async () => {
  const { resolveScorePedals } = await modPromise;
  const meter = { numerator: 4, denominator: 4 };
  const pedals = [0, 4, 6, 8].map(startBeat => ({ startBeat, endBeat: startBeat + (startBeat === 0 ? 3.92 : 1.92) }));
  const notes = [
    { midi: 43, startBeat: 0, durationBeats: 3 },
    { midi: 44, startBeat: 1, durationBeats: 3 },
    { midi: 42, startBeat: 4, durationBeats: 0.5 },
    { midi: 43, startBeat: 5, durationBeats: 1 },
  ];
  const result = resolveScorePedals(notes, pedals, meter, 120);
  assert.deepEqual(result[0], pedals[0], 'do not split intentional held dissonance');
  assert.ok(result[1].startBeat > 4 && result[1].endBeat < 5 && result[2].startBeat > 5);
  assert.deepEqual(resolveScorePedals(notes, result, meter, 120), result);
  const free = [{ startBeat: 3.973, endBeat: 5.95 }];
  assert.deepEqual(resolveScorePedals(notes, free, meter, 120), free);
  const long = [{ startBeat: 0, endBeat: 120 }];
  const repeated = Array.from({ length: 90 }, (_, startBeat) =>
    [42, 43].map(midi => ({ midi, startBeat, durationBeats: 0.5 }))).flat();
  assert.deepEqual(resolveScorePedals(repeated, long, meter, 120), long);
});

test('Croatian Rhapsody sustains each middle bar without carrying adjacent bass notes across changes', async () => {
  const { resolveScorePedals } = await modPromise;
  const score = JSON.parse(readFileSync(path.join(ROOT, 'public/scores/ost-croatian-rhapsody.json')));
  const resolve = events => resolveScorePedals(score.notes, events, { numerator: 4, denominator: 4 }, 96);
  const pedals = resolve(score.pedalEvents);
  const outside = p => p.endBeat <= 132 || p.startBeat >= 148;
  assert.deepEqual(resolve(pedals), pedals);
  assert.deepEqual(pedals.filter(outside), resolve(score.pedalEvents.filter(outside)));
  for (let start = 132; start < 148; start += 4) {
    const releases = score.notes.map(n => n.startBeat + n.durationBeats).filter(t => t >= start && t < start + 4);
    assert.ok(releases.some(t => pedals.some(p => p.startBeat <= t && t < p.endBeat)), 'expected actual sustain');
  }
  // Check what is still ringing when the next bass note starts, including pedal holds.
  const ringing = new Map();
  for (const { midi, startBeat, durationBeats } of score.notes) {
    if (midi > 53) continue; // Bass line through F3
    for (const [key, end] of ringing) {
      if (end <= startBeat) ringing.delete(key);
      else assert.ok(key === midi || Math.abs(key - midi) > 2, `Bass clash at beat ${startBeat}`);
    }
    const off = startBeat + durationBeats;
    const pedal = pedals.find(p => p.startBeat <= off && off < p.endBeat);
    ringing.set(midi, pedal?.endBeat ?? off);
  }
});

test('rapid changes do not erase a whole pedal or a bar within a longer pedal', async () => {
  const { resolveScorePedals } = await modPromise;
  const meter = { numerator: 4, denominator: 4 };
  const run = Array.from({ length: 64 }, (_, i) => ({
    startBeat: i / 4, durationBeats: 0.2, midi: 45 + (i % 2),
  }));
  const bars = [0, 4, 8, 12].map(startBeat => ({ startBeat, endBeat: startBeat + 3.88 }));
  for (const source of [bars, [{ startBeat: 0, endBeat: 16 }]]) {
    const notes = source.length === 1 ? run.slice(8, 56) : run;
    const pedals = resolveScorePedals(notes, source, meter, 96);
    assert.deepEqual(resolveScorePedals(notes, pedals, meter, 96), pedals);
    for (const { startBeat } of bars) {
      assert.ok(pedals.some(p => p.startBeat < startBeat + 4 && p.endBeat > startBeat));
    }
    for (const [i, p] of pedals.entries()) {
      assert.ok(p.startBeat < p.endBeat && (!i || pedals[i - 1].endBeat < p.startBeat));
      assert.ok(source.some(s => s.startBeat <= p.startBeat && p.endBeat <= s.endBeat));
    }
  }
});

test('循环期间不提前发出 B 点音符，回到 A 点恢复踏板，切歌清除区间', async () => {
  const { PlaybackEngine } = await modPromise;
  const v = makeVirtualClock();
  const engine = new PlaybackEngine();
  try {
    engine.setClockSource(v.clockSource);
    engine.loadSong(makeSong({ pedalEvents: [{ startBeat: 0.5, endBeat: 1.5 }] }));
    engine.seekBeat(1);
    engine.togglePracticeLoop();
    engine.seekBeat(2);
    engine.togglePracticeLoop();
    const started = [];
    const pedal = [];
    engine.onNoteOn((note) => started.push(note.id));
    engine.onPedalChange((down) => pedal.push(down));
    engine.play();
    v.advanceTo(1240, 23);
    assert.equal(engine.getSnapshot().isPlaying, true);
    assert.ok(Math.abs(engine.getSnapshot().currentBeat - 1.444) < 0.001);
    assert.equal(started.filter((id) => id === 'r2').length, 3);
    assert.ok(!started.includes('r3'));
    assert.deepEqual(pedal.slice(0, 5), [true, false, true, false, true]);
    engine.loadSong(makeSong({ id: 'next' }));
    engine.play();
    v.advanceTo(1250, 10);
    assert.ok(engine.getSnapshot().currentBeat > 2);
    assert.ok(started.includes('r3'));
  } finally {
    engine.dispose();
    v.restore();
  }
});
