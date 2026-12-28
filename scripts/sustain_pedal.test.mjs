import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { buildSync } from 'esbuild';

const { outputFiles } = buildSync({
  entryPoints: [fileURLToPath(new URL('../src/audio/pianoAudio.ts', import.meta.url))],
  bundle: true,
  write: false,
  platform: 'node',
  format: 'esm',
  define: { 'import.meta.env.BASE_URL': '"/"' },
});
const { PianoAudioEngine } = await import(
  `data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString('base64')}`
);

function param() {
  return {
    value: 0.25,
    events: [],
    setValueAtTime(value, time) { this.events.push(['set', value, time]); },
    linearRampToValueAtTime(value, time) { this.events.push(['linear', value, time]); },
    exponentialRampToValueAtTime(value, time) { this.events.push(['exp', value, time]); },
    setTargetAtTime(value, time) { this.events.push(['target', value, time]); },
    cancelScheduledValues(time) {
      this.events = this.events.filter((event) => event[2] < time);
    },
  };
}

function node() {
  return {
    gain: param(), frequency: param(), Q: param(), pan: param(), detune: param(),
    playbackRate: param(), stops: [],
    stop(time) { this.stops.push(time); },
    start() {}, connect() {}, disconnect() {},
  };
}

function setup(t, synth = false) {
  const ctx = {
    currentTime: 1, state: 'running', sampleRate: 48000,
    createGain: node, createBufferSource: node, createOscillator: node,
    createStereoPanner: node, createBiquadFilter: node,
  };
  const audio = new PianoAudioEngine();
  Object.assign(audio, { ctx, dryGain: node(), wetSend: node(), loadStarted: true });
  if (!synth) {
    audio.nearestSampleMidi[60] = 60;
    audio.sampleBuffers.set(60, {});
  }
  t.after(() => {
    for (const voice of audio.allVoices) audio.cleanupVoice(voice);
    audio.unregisterDiag();
  });
  function play() {
    audio.noteOn(60);
    return audio.activeVoices.get('60');
  }
  const count = () => audio.getDiagSnapshot().sustainedVoices;
  return { audio, ctx, play, count };
}

function assertDamped(voice, now) {
  const [type, value, end] = voice.outputGain.gain.events.at(-1);
  assert.equal(type, 'linear');
  assert.equal(value, 0);
  assert.ok(end > now);
  assert.ok(voice.sources[0].stops.length > 0);
}

test('manual sustain holds a released key and damps it on pedal up', (t) => {
  const { audio, ctx, play, count } = setup(t);
  const voice = play();
  audio.setManualPedal(true);
  audio.noteOff(60);
  assert.equal(count(), 1);
  assert.equal(voice.isReleasing, false);
  audio.setManualPedal(false);
  assert.equal(count(), 0);
  assertDamped(voice, ctx.currentTime);
});

test('a score lift 80 ms ahead cannot interrupt manual sustain', (t) => {
  const { audio, ctx, play, count } = setup(t);
  audio.setScorePedal(true);
  audio.setManualPedal(true);
  const voice = play();
  audio.noteOff(60);
  audio.setScorePedal(false, 1.08);
  ctx.currentTime = 1.09;
  assert.equal(count(), 1);
  assert.equal(audio.getDiagSnapshot().scorePedalDown, false);
  assert.equal(audio.getDiagSnapshot().pedalDown, true);
  assert.equal(voice.isReleasing, false);
  audio.setManualPedal(false);
  assert.equal(count(), 0);
  assertDamped(voice, 1.09);
});

test('lifting before a queued note off keeps its 120 ms release time', (t) => {
  const { audio, play, count } = setup(t);
  audio.setManualPedal(true);
  const voice = play();
  audio.noteOff(60, undefined, 1.12);
  assert.equal(count(), 1);
  audio.setManualPedal(false);
  assert.equal(count(), 0);
  assert.equal(voice.scheduledReleaseAt, 1.12);
  assert.deepEqual(voice.outputGain.gain.events.at(-2), ['set', voice.peakAmp, 1.12]);
  assert.equal(voice.outputGain.gain.events.at(-1)[0], 'exp');
  assert.deepEqual(voice.sources[0].stops, []);
});

test('pressing during a 100 ms release lookahead restores sample and synth envelopes', (t) => {
  for (const synth of [false, true]) {
    const { audio, ctx, play, count } = setup(t, synth);
    const voice = play();
    const stops = [...voice.sources[0].stops];
    audio.noteOff(60, undefined, 1.10);
    assert.deepEqual(voice.sources[0].stops, stops);
    assert.ok(audio.pendingCleanupVoices.has(voice));
    ctx.currentTime = 1.05;
    audio.setManualPedal(true);
    assert.equal(count(), 1);
    assert.equal(voice.heldByPedalAt, 1.10);
    assert.equal(voice.scheduledReleaseAt, null);
    assert.equal(voice.isReleasing, false);
    assert.equal(audio.pendingCleanupVoices.has(voice), false);
    const events = voice.outputGain.gain.events.filter((e) => e[2] >= 1.05);
    assert.deepEqual(events, synth
      ? [['set', 0.25, 1.05], ['exp', 0.0006, voice.naturalEndAt]]
      : [['set', voice.peakAmp, 1.05]]);
    ctx.currentTime = 1.20;
    audio.setManualPedal(false);
    assert.equal(count(), 0);
    assertDamped(voice, 1.20);
  }
});

test('score sustain survives manual release until the next score lift', (t) => {
  const { audio, play, count } = setup(t);
  audio.setPedal(true);
  const voice = play();
  audio.noteOff(60);
  audio.setManualPedal(true);
  audio.setManualPedal(false);
  assert.equal(count(), 1);
  audio.setScorePedal(false);
  assert.equal(count(), 0);
  assertDamped(voice, 1);

  audio.setScorePedal(true);
  audio.setScorePedal(false, 1.16);
  audio.setManualPedal(true);
  const next = play();
  audio.noteOff(60, undefined, 1.08);
  assert.equal(count(), 1);
  audio.setManualPedal(false);
  assert.equal(count(), 0);
  assert.equal(next.scheduledReleaseAt, 1.16);
});

test('stopAll clears score events and notes while Shift stays down', (t) => {
  const { audio, play } = setup(t);
  audio.setScorePedal(true);
  audio.setScorePedal(false, 1.15);
  audio.setManualPedal(true);
  const voice = play();
  audio.noteOff(60);
  audio.stopAll();
  const d = audio.getDiagSnapshot();
  assert.equal(d.manualPedalDown, true);
  assert.equal(d.pedalDown, true);
  assert.equal(d.scorePedalDown, false);
  assert.equal(d.pedalTimelineLen, 0);
  assert.equal(d.activeVoices + d.sustainedVoices, 0);
  assertDamped(voice, 1);
});

test('repeated Shift cycles work across free play and playback without stopping', (t) => {
  const { audio, ctx, play, count } = setup(t);
  for (let i = 0; i < 10; i++) {
    const voice = play();
    audio.setManualPedal(true);
    audio.noteOff(60, undefined, i % 2 ? ctx.currentTime + 0.1 : undefined);
    assert.equal(count(), 1);
    ctx.currentTime += 0.15;
    audio.setManualPedal(false);
    assert.equal(count(), 0);
    assert.equal(audio.getDiagSnapshot().pedalDown, false);
    assertDamped(voice, ctx.currentTime);
  }
});

test('releaseAllWithTail decays active and sustained notes smoothly with open reverb bus', (t) => {
  const { audio, ctx, play } = setup(t);
  const stopFadeGain = node();
  stopFadeGain.gain.value = 1;
  Object.assign(audio, { stopFadeGain, stopMuted: false });

  audio.setScorePedal(true);
  audio.setManualPedal(true);
  const sustained = play();
  audio.noteOff(60);

  audio.noteOn(64);
  const active = audio.activeVoices.get('64');

  audio.releaseAllWithTail();

  const d = audio.getDiagSnapshot();
  assert.equal(d.activeVoices + d.sustainedVoices, 0);
  assert.equal(d.scorePedalDown, false);
  assert.equal(d.pedalTimelineLen, 0);
  assert.equal(d.manualPedalDown, true);
  assert.equal(d.stopMuted, false);
  assert.equal(stopFadeGain.gain.events.length, 0);

  for (const voice of [sustained, active]) {
    assert.equal(voice.isReleasing, true);
    assert.equal(voice.scheduledReleaseAt, null);
    assert.equal(voice.isDisposed, false);
    const lastEv = voice.outputGain.gain.events.at(-1);
    assert.equal(lastEv[0], 'target');
    assert.equal(lastEv[1], 0);
    assert.equal(lastEv[2], ctx.currentTime);
    assert.ok(voice.sources[0].stops.at(-1) > ctx.currentTime + 1.0);
  }
});

test('releaseAllWithTail immediately cancels future-scheduled notes without ghost sound', (t) => {
  const { audio, ctx } = setup(t);
  audio.noteOn(60, 0.8, 'future-note', ctx.currentTime + 0.1);
  const futureVoice = audio.activeVoices.get('future-note');
  assert.ok(futureVoice);

  audio.releaseAllWithTail();

  assert.equal(futureVoice.isDisposed, true);
  const lastEv = futureVoice.outputGain.gain.events.at(-1);
  assert.equal(lastEv[0], 'set');
  assert.equal(lastEv[1], 0);
  assert.equal(audio.getDiagSnapshot().activeVoices, 0);
});

test('releaseAllWithTail is idempotent and stopAll still hard-mutes a ringing tail', (t) => {
  const { audio, ctx, play } = setup(t);
  const stopFadeGain = node();
  stopFadeGain.gain.value = 1;
  Object.assign(audio, { stopFadeGain, stopMuted: false });

  const voice = play();
  audio.releaseAllWithTail();
  const eventsAfterFirst = voice.outputGain.gain.events.length;
  const stopsAfterFirst = voice.sources[0].stops.length;

  ctx.currentTime += 0.2;
  audio.releaseAllWithTail();
  assert.equal(voice.outputGain.gain.events.length, eventsAfterFirst);
  assert.equal(voice.sources[0].stops.length, stopsAfterFirst);
  assert.equal(audio.getDiagSnapshot().stopMuted, false);

  audio.stopAll();
  assert.equal(audio.getDiagSnapshot().stopMuted, true);
  assert.equal(stopFadeGain.gain.events.at(-1)[0], 'linear');
  assert.equal(stopFadeGain.gain.events.at(-1)[1], 0);
  assertDamped(voice, ctx.currentTime);
});

test('a re-strike fades only the released string at the new attack, even with a queued pedal lift', (t) => {
  for (const synth of [false, true]) {
    for (const queued of [false, true]) {
      const { audio, count } = setup(t, synth);
      audio.setScorePedal(true);
      audio.noteOn(60, 0.7, 'first');
      const first = audio.activeVoices.get('first');
      audio.noteOff(60, 'first', 1.02);
      if (queued) audio.setScorePedal(false, 1.15);
      audio.noteOn(60, 0.7, 'second', 1.08);
      assert.equal(count(), 0);
      assertDamped(first, 1.08);
      assert.ok(first.sources[0].stops.at(-1) < 1.15);
      assert.equal(first.outputGain.gain.events.at(-2)[2], 1.08);
      audio.setManualPedal(true);
      assert.equal(count(), 0, 'Shift cannot resurrect a replaced pedal tail');
      audio.noteOff(60, 'second', 1.12);
      assert.equal(count(), 1);
    }
  }
});

test('a queued release later than a re-strike, a different key and a detuned voice stay independent', (t) => {
  const { audio, count } = setup(t);
  audio.setManualPedal(true);
  for (const [id, midi, cents, off] of [['held', 60, 0, 1.12], ['other', 61, 0, 1], ['tuned', 60, 25, 1]]) {
    audio.noteOn(midi, 0.7, id, 1, cents);
    audio.noteOff(midi, id, off);
  }
  audio.noteOn(60, 0.7, 'new', 1.10);
  assert.equal(count(), 3);
  assert.ok([...audio.sustainedVoices].every(v => !v.isReleasing));
});

test('voice pressure reclaims a real fade before a future key-up or re-strike', (t) => {
  const { audio } = setup(t);
  audio.noteOn(61);
  audio.noteOff(61, undefined, 1.15);
  audio.setScorePedal(true);
  audio.noteOn(60, 0.7, 'prior');
  audio.noteOff(60, 'prior');
  audio.noteOn(60, 0.7, 'new', 1.10);
  audio.setScorePedal(false);
  audio.noteOn(62);
  audio.noteOff(62);
  for (let i = 0; i < 45; i++) audio.noteOn(64, 0.7, 'key-' + i);
  const keys = new Set([...audio.allVoices].map(v => v.key));
  assert.equal(keys.size, 48);
  assert.ok(keys.has('61') && keys.has('prior') && keys.has('new') && !keys.has('62'));
});

test('returning before a planned re-strike cancels it and restores the current natural tail', (t) => {
  const { audio, ctx, play } = setup(t);
  audio.setScorePedal(true);
  const first = play();
  ctx.currentTime = 1.25;
  audio.noteOff(60, undefined, 1.26);
  audio.noteOn(60, 0.7, 'future', 1.35);
  const future = audio.activeVoices.get('future');
  audio.releaseAllWithTail();
  assert.ok(future.isDisposed);
  assert.ok(first.sources[0].stops.at(-1) > ctx.currentTime + 1);
  const stops = [...first.sources[0].stops];
  audio.releaseAllWithTail();
  assert.deepEqual(first.sources[0].stops, stops);
});
