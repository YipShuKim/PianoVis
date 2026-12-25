import assert from 'node:assert/strict';
import path from 'node:path';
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
        export { parseMidiMessage, WebMidiController } from './midiPractice/webMidi';
        export { buildPracticeSteps, FollowAlongSession } from './midiPractice/followAlong';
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

test('parseMidiMessage maps note on/off, zero-velocity note off and sustain pedal', async () => {
  const { parseMidiMessage } = await modPromise;
  assert.deepEqual(parseMidiMessage([0x90, 60, 127]), { type: 'noteOn', midi: 60, velocity: 1 });
  assert.deepEqual(parseMidiMessage([0x91, 64, 64]), { type: 'noteOn', midi: 64, velocity: 64 / 127 });
  assert.deepEqual(parseMidiMessage([0x80, 60, 0]), { type: 'noteOff', midi: 60 });
  assert.deepEqual(parseMidiMessage([0x90, 60, 0]), { type: 'noteOff', midi: 60 });
  assert.deepEqual(parseMidiMessage([0xb0, 64, 63]), { type: 'pedal', active: false, value: 63 });
  assert.deepEqual(parseMidiMessage([0xb0, 64, 64]), { type: 'pedal', active: true, value: 64 });
  assert.deepEqual(parseMidiMessage([0xb0, 123, 0]), { type: 'allNotesOff' });
  assert.equal(parseMidiMessage([0xe0, 0, 64]), null);
  assert.equal(parseMidiMessage([]), null);
});

test('buildPracticeSteps groups chords, dedupes unison and filters handMode', async () => {
  const { buildPracticeSteps } = await modPromise;
  const notes = [
    { id: 'n3', midi: 64, startBeat: 0, durationBeats: 1, hand: 'right' },
    { id: 'n1', midi: 60, startBeat: 1, durationBeats: 2, hand: 'left' },
    { id: 'n2', midi: 67, startBeat: 0, durationBeats: 1, hand: 'right' },
    { id: 'n4', midi: 60, startBeat: 1, durationBeats: 1, hand: 'right' },
    { id: 'n5', midi: 72, startBeat: 2.00001, durationBeats: 1, hand: 'right' },
  ];
  const both = buildPracticeSteps(notes, 'both');
  assert.equal(both.length, 3);
  assert.deepEqual(both[0].midis, [64, 67]);
  assert.deepEqual(both[1].midis, [60]);
  assert.equal(both[1].notes.length, 2);

  const rightOnly = buildPracticeSteps(notes, 'right');
  assert.deepEqual(rightOnly.map((s) => s.midis), [[64, 67], [60], [72]]);
  const leftOnly = buildPracticeSteps(notes, 'left');
  assert.deepEqual(leftOnly.map((s) => s.midis), [[60]]);
});

test('FollowAlongSession requires all chord notes, tolerates order and counts wrong notes', async () => {
  const { buildPracticeSteps, FollowAlongSession } = await modPromise;
  const steps = buildPracticeSteps([
    { id: 'a', midi: 60, startBeat: 0, durationBeats: 1, hand: 'left' },
    { id: 'b', midi: 64, startBeat: 0, durationBeats: 1, hand: 'right' },
    { id: 'c', midi: 67, startBeat: 0, durationBeats: 1, hand: 'right' },
    { id: 'd', midi: 62, startBeat: 2, durationBeats: 1, hand: 'left' },
  ]);
  const session = new FollowAlongSession(steps);
  let p = session.getSnapshot();
  assert.equal(p.targetMidis.join(','), '60,64,67');
  assert.equal(p.playheadBeat, 0);

  p = session.noteOn(67);
  assert.equal(p.advanced, false);
  assert.deepEqual(p.remainingMidis, [60, 64]);

  p = session.noteOn(66);
  assert.equal(p.advanced, false);
  assert.equal(p.wrongCount, 1);
  assert.equal(p.lastNoteCorrect, false);

  p = session.noteOn(60);
  assert.equal(p.advanced, false);
  assert.deepEqual(p.matchedMidis.sort((a, b) => a - b), [60, 67]);

  p = session.noteOn(64);
  assert.equal(p.advanced, true);
  assert.equal(p.stepIndex, 1);
  assert.deepEqual(p.targetMidis, [62]);
  assert.equal(p.playheadBeat, 2);

  p = session.noteOn(62);
  assert.equal(p.advanced, true);
  assert.equal(p.finished, true);
  assert.equal(p.playheadBeat, null);
  assert.equal(p.accuracy, 80);
  assert.equal(session.noteOn(62).finished, true);
});

test('FollowAlongSession skip, seekToBeat and reset behave predictably', async () => {
  const { buildPracticeSteps, FollowAlongSession } = await modPromise;
  const steps = buildPracticeSteps([
    { id: 'a', midi: 48, startBeat: 1, durationBeats: 1, hand: 'left' },
    { id: 'b', midi: 60, startBeat: 3, durationBeats: 1, hand: 'right' },
    { id: 'c', midi: 72, startBeat: 5, durationBeats: 1, hand: 'right' },
  ]);
  const session = new FollowAlongSession(steps);
  assert.equal(session.skip().playheadBeat, 3);
  assert.equal(session.seekToBeat(2).playheadBeat, 3);
  assert.equal(session.seekToBeat(3).playheadBeat, 3);
  assert.equal(session.seekToBeat(10).finished, true);
  const reset = session.reset();
  assert.equal(reset.stepIndex, 0);
  assert.equal(reset.wrongCount, 0);
  assert.equal(reset.playheadBeat, 1);
});

class FakePort {
  constructor(id, name) {
    this.id = id;
    this.name = name;
    this.manufacturer = 'Medeli';
    this.state = 'connected';
    this.listeners = [];
    this.openCalls = 0;
  }
  addEventListener(type, fn) {
    if (type === 'midimessage') this.listeners.push(fn);
  }
  removeEventListener(type, fn) {
    if (type === 'midimessage') this.listeners = this.listeners.filter((l) => l !== fn);
  }
  open() {
    this.openCalls++;
    return Promise.resolve(this);
  }
  emit(data) {
    for (const fn of this.listeners) fn({ data });
  }
}

class FakeAccess {
  constructor(ports) {
    this.inputs = new Map(ports.map((p) => [p.id, p]));
    this.listeners = [];
  }
  addEventListener(type, fn) {
    if (type === 'statechange') this.listeners.push(fn);
  }
  removeEventListener(type, fn) {
    if (type === 'statechange') this.listeners = this.listeners.filter((l) => l !== fn);
  }
}

test('WebMidiController binds selected devices, tracks releases and detaches cleanly', async () => {
  const { WebMidiController } = await modPromise;
  const portA = new FakePort('sap200', 'MEDELI SAP200 MIDI 1');
  const portB = new FakePort('other', 'Other Keyboard');
  const access = new FakeAccess([portA, portB]);
  const prevNav = globalThis.navigator;
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: { requestMIDIAccess: async () => access },
  });

  try {
    const controller = new WebMidiController();
    const events = [];
    controller.onMessage((msg, inputId) => events.push({ msg, inputId }));
    assert.equal(controller.getSnapshot().supported, true);
    assert.equal(await controller.connect('sap200'), true);
    assert.equal(controller.getSnapshot().inputs.length, 2);
    assert.equal(portA.listeners.length, 1);
    assert.equal(portB.listeners.length, 0);

    portB.emit([0x90, 50, 100]);
    assert.equal(events.length, 0);

    portA.emit([0x90, 60, 90]);
    assert.equal(events.length, 1);
    assert.equal(events[0].msg.type, 'noteOn');
    assert.equal(events[0].inputId, 'sap200');

    controller.releaseActiveInput();
    assert.ok(events.some((e) => e.msg.type === 'noteOff' && e.msg.midi === 60));

    controller.selectInput('all');
    assert.equal(portB.listeners.length, 1);
    controller.selectInput('all');
    assert.equal(portA.listeners.length, 1, 're-selecting must not duplicate listeners');

    controller.dispose();
    assert.equal(portA.listeners.length, 0);
    assert.equal(access.listeners.length, 0);
  } finally {
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: prevNav,
    });
  }
});
