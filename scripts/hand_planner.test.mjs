import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createHandPlanner, hands } from './hand_planner.mjs';

function campanella() {
  const url = new URL('../public/scores/mxl-la-campanella.json', import.meta.url);
  return { ...JSON.parse(readFileSync(url, 'utf8')), id: 'la-campanella', bpm: 96 };
}

test('La Campanella keeps fast leaps, chords and trills playable in the score and display', () => {
  const song = campanella();
  const { displaySong } = hands.TranslucentHands3D.computePlannedHands(song, 'both');
  for (const { notes } of [song, displaySong]) {
    for (const hand of ['left', 'right']) {
      const part = notes.filter(n => n.hand === hand);
      let run = 1, held = [part[0]];
      for (let i = 1; i < part.length; i++) {
        const a = part[i - 1], b = part[i];
        const delta = b.startBeat - a.startBeat;
        held = held.filter(n => n.startBeat + n.durationBeats > b.startBeat + 1e-6);
        const sign = hand === 'left' ? -1 : 1;
        for (const n of held) assert.ok(sign * (b.midi - n.midi) * (b.finger - n.finger) > 0);
        held.push(b);
        if (sign === 1 && delta < 1.5 && (b.midi - a.midi) * (b.finger - a.finger) < 0)
          assert.ok(a.finger === 1 || b.finger === 1, 'unexpected reversal at ' + b.startBeat);
        if (delta <= 0.6 && a.midi !== b.midi && a.finger === b.finger) {
          assert.ok(Math.abs(a.midi - b.midi) < 5 && ++run < 3, hand + ' at ' + b.startBeat);
        } else run = 1;
      }
    }
  }
});

test('La Campanella clears the incoming wrist while retaining genuine crossed holds', () => {
  const song = campanella(), original = structuredClone(song);
  const planner = createHandPlanner();
  const at = currentBeat => planner.contactSnapshot({ currentBeat }, song, { handMode: 'both', showHands: true });
  const fingers = (beat, hand) => at(beat).activeNotes.filter(n => n.hand === hand).map(n => n.finger);
  assert.deepEqual([12.5, 12.75, 15, 15.25].map(b => fingers(b, 'right')), [[1], [5], [2], [5]]);
  assert.deepEqual([35, 35.25, 35.5, 35.75].map(b => fingers(b, 'left')), [[5], [3], [2], [1]]);
  assert.deepEqual([14.02, 47.02, 47.06, 213.06].map(b => fingers(b, 'left')), [[5], [5], [1], [2]]);
  assert.deepEqual(fingers(207.625, 'right'), [2, 5]);
  assert.deepEqual(at(161.6667).activeNotes.filter(n => n.hand === 'left').map(n => n.midi), [58, 67]);
  at(93.48);
  assert.ok(planner.leftRig.motion > 0.9);
  at(344.48);
  assert.ok(planner.rightRig.motion > 0.9);
  assert.deepEqual(song, original);
});

function planLine(pitches, fingers = '', bpm = 156, hand = 'right', step = 0.25) {
  const notes = pitches.map((midi, i) => ({
    id: String(i), midi, hand, velocity: 0.6, startBeat: i * step,
    durationBeats: 0.24, finger: Number(fingers[i]) || undefined,
  }));
  const song = { id: 'study', bpm, notes, pedalEvents: [] };
  const result = hands.TranslucentHands3D.computePlannedHands(song, 'both');
  return result.displaySong.notes.map(n => n.finger).join('');
}

test('released scales allow thumb passage in both directions', () => {
  const scale = [60,62,64,65,67,69,71,72];
  assert.equal(planLine(scale), '12312345');
  assert.equal(planLine(scale, '', 156, 'left'), '54321321');
  assert.equal(planLine(scale.reverse(), '54321321'), '54321321');
});

test('broken tenths change position on the octave, mirrored in either hand', () => {
  for (const [hand, sign] of [['left', -1], ['right', 1]]) {
    const pitches = [0,7,12,16,12,19,24,28].map(n => 62 + sign * n);
    assert.equal(planLine(pitches, '', 152, hand), '12451245');
    assert.equal(planLine(pitches, '33333333', 152, hand), '12451245');
  }
});

test('a detached bass closes onto a compact triad without modifying the score', () => {
  const notes = [38,55,58,62].map((midi, i) => ({
    id: String(i), midi, hand: 'left', velocity: 0.6, startBeat: i ? 0.5 : 0, durationBeats: 0.4,
  }));
  const song = { bpm: 88, notes, pedalEvents: [] }, original = structuredClone(song);
  const { leftPoses } = hands.TranslucentHands3D.computePlannedHands(song, 'both');
  assert.deepEqual(leftPoses.map(p => p.notes.map(n => n.finger)), [[5], [3,2,1]]);
  assert.deepEqual(song, original);
});

test('release a short articulation overlap but preserve a genuinely held voice', () => {
  for (const duration of [0.275, 1]) {
    const notes = [61,63,64].map((midi, i) => ({
      id: String(i), midi, hand: 'right', velocity: 0.6, startBeat: i * 0.25, durationBeats: i ? 0.275 : duration,
    }));
    const { rightPoses } = hands.TranslucentHands3D.computePlannedHands({ bpm: 150, notes, pedalEvents: [] }, 'both');
    assert.equal(rightPoses[1].notes.some(n => n.id === '0'), duration === 1);
    assert.equal(notes[0].durationBeats, duration);
  }
});

test('a distant sustained chord edge cannot pull a passing sixteenth off its line', () => {
  const notes = [48,55,63,72].map((midi, i) => ({
    id: String(i), midi, hand: i === 3 ? 'right' : 'left', velocity: 0.6,
    startBeat: 1, durationBeats: i === 3 ? 0.25 : 0.5,
  }));
  const left = [], right = [];
  hands.resolvePhysicalTwoHandNotes(notes, left, right);
  assert.deepEqual(right.map(n => n.midi), [72]);
  notes[3].durationBeats = 0.5;
  hands.resolvePhysicalTwoHandNotes(notes, left, right);
  assert.deepEqual(right.map(n => n.midi), [63,72]);
});

test('an interleaved octave cannot lift a continuing chord and strike it again', () => {
  for (const [arrival, duration, next] of [[0.25,0.45,0.4], [0,0.15,0.125]]) {
    const notes = [48,51,43,55,53].map((midi, i) => ({
      id: String(i), midi, hand: i === 2 || i === 3 ? 'right' : 'left', velocity: 0.6,
      startBeat: i < 2 ? 0 : i === 4 ? next : arrival, durationBeats: i < 2 ? duration : 0.125,
    }));
    const { leftPoses } = hands.TranslucentHands3D.computePlannedHands({ bpm: 90, notes, pedalEvents: [] }, 'both');
    for (const n of leftPoses[0].notes) {
      assert.ok(n.release >= next);
      assert.ok(leftPoses[1].notes.some(m => m.id === n.id && m.finger === n.finger));
    }
  }
});

test('a third attack inside a short overlap preserves the original contact', () => {
  const notes = [[48,0,0.29],[51,0.25,0.25],[53,0.275,0.125]].map(([midi,startBeat,durationBeats], i) => ({
    id: String(i), midi, hand: 'left', velocity: 0.6, startBeat, durationBeats,
  }));
  const planner = createHandPlanner(), song = { bpm: 120, notes, pedalEvents: [] };
  for (const currentBeat of [0.26,0.275]) {
    const snap = planner.contactSnapshot({ currentBeat }, song, { handMode: 'both', showHands: true });
    assert.ok(snap.activeNotes.some(n => n.id === '0'));
  }
});

test('rotate fingers at speed, keep slow repetitions stable', () => {
  assert.equal(planLine([68,68,68], '333'), '321');
  assert.equal(planLine([68,68,68,68], '3333'), '4321');
  assert.equal(planLine([68,68,68], '', 120, 'right', 1/3), '321');
  assert.equal(planLine([68,68,68,68], '', 180, 'right', 0.5), '4321');
  assert.equal(new Set(planLine([68,68,68,68], '2345', 60)).size, 1);
});

test('a held inner voice keeps its finger during four repeated upper attacks', () => {
  const notes = [60,65,65,65,65].map((midi, i) => ({
    id: String(i), midi, hand: 'right', velocity: 0.6, startBeat: i * 0.25, durationBeats: i ? 0.2 : 1.5,
  }));
  const { rightPoses } = hands.TranslucentHands3D.computePlannedHands({ bpm: 144, notes, pedalEvents: [] }, 'both');
  assert.deepEqual(rightPoses.map(p => p.notes[0].finger), [1,1,1,1,1]);
  assert.deepEqual(rightPoses.slice(1).map(p => p.notes[1].finger), [4,3,2,4]);
});

test('black-key anchors and compatible arpeggio markings survive travel costs', () => {
  assert.equal(planLine([51,75,51,75], '5555'), '1515');
  assert.equal(planLine([56,63,71,80], '5421', 156, 'left'), '5421');
  assert.equal(planLine([56,63,71,80], '5555', 156, 'left'), '5321');
  assert.equal(planLine([60,63,67,72], '1245'), '1245');
});

function roll(pitches, hand = 'left') {
  return pitches.map((midi, i) => {
    const startBeat = [0, 0.062, 0.188, 0.25][i];
    return { id: String(i), midi, startBeat, durationBeats: 2 - startBeat,
      hand, velocity: 0.55, finger: hand === 'left' ? 1 : 5 };
  });
}

function splitRoll(pitches, split, melody) {
  const notes = roll(pitches);
  for (const n of notes.slice(split)) n.hand = 'right';
  notes.splice(1, 0, { ...notes[0], id: 'top', hand: 'right', midi: melody, velocity: 0.8 });
  return notes;
}

function snapshot(notes, currentBeat, handMode = 'both', showHands = true) {
  const activeNotes = notes.filter(n => n.startBeat <= currentBeat &&
    n.startBeat + n.durationBeats > currentBeat && (handMode === 'both' || n.hand === handMode));
  return createHandPlanner().contactSnapshot({ currentBeat, activeNotes },
    { notes, bpm: 96, pedalEvents: [] }, { handMode, showHands });
}

test('reserve the whole triad from the first attack, mirrored and transposed', () => {
  for (const hand of ['left', 'right']) {
    for (const pitches of [[60, 64, 67], [53, 57, 60], [57, 60, 64]]) {
      const notes = roll(pitches, hand);
      const expected = hand === 'left' ? [5, 3, 1] : [1, 3, 5];
      for (const [i, n] of notes.entries()) {
        const frame = snapshot(notes, n.startBeat);
        assert.deepEqual(frame.activeNotes.map(n => n.finger), expected.slice(0, i + 1));
        assert.deepEqual(frame.displaySong.notes.map(n => n.finger), expected);
      }
    }
  }
});

test('a quiet roll split below a louder melody stays together throughout practice', () => {
  for (const raw of [splitRoll([60, 64, 67], 2, 79), splitRoll([55, 59, 64], 1, 71)]) {
    const original = structuredClone(raw);
    const notes = hands.assignRolledVoices(raw);
    assert.deepEqual(raw, original);
    assert.deepEqual(notes.map(n => n.hand), ['left', 'right', 'left', 'left']);
    assert.deepEqual(hands.assignRolledVoices(notes), notes);
    for (const show of [false, true]) {
      const both = snapshot(notes, 0.4, 'both', show);
      assert.deepEqual(both.activeNotes.map(n => n.id), ['0', '1', '2', 'top']);
      assert.deepEqual(both.displaySong.notes.map(n => n.hand), notes.map(n => n.hand));
      for (const hand of ['left', 'right']) {
        const single = snapshot(notes, 0.4, hand, show);
        assert.deepEqual(single.activeNotes.map(n => n.id), notes.filter(n => n.hand === hand).map(n => n.id));
      }
    }
  }
});

test('a wrist shift from a lower fifth does not displace the little finger on a sustained triad', () => {
  const lead = roll([55, 62]).map(n => ({
    ...n, id: 'lead-' + n.id, startBeat: n.startBeat - 2, durationBeats: n.durationBeats - 0.062,
  }));
  const start = roll([55, 60, 64]).map(n => ({
    ...n, id: 'start-' + n.id, startBeat: n.startBeat - 4, durationBeats: n.durationBeats - 0.062,
  }));
  const phrase = [...start, ...lead, ...roll([60, 64, 67])];
  assert.deepEqual(snapshot(phrase, 0.25).activeNotes.map(n => n.finger), [5, 3, 1]);
});

test('rescuing an overloaded hand never puts two fingers on the same key', () => {
  const notes = [...roll([40, 55]), ...roll([55, 62, 67], 'right')]
    .map((n, i) => ({ ...n, id: String(i), startBeat: 0 }));
  const left = [], right = [];
  hands.resolvePhysicalTwoHandNotes(notes, left, right);
  assert.deepEqual(left.map(n => n.midi), [40]);
  assert.deepEqual(right.map(n => n.midi), [55, 62, 67]);
  notes[1].durationBeats = 2;
  notes[2].durationBeats = 0.2;
  for (const show of [false, true]) {
    assert.deepEqual(snapshot(notes, 0.5, 'both', show).activeNotes.map(n => n.midi), [40, 55, 62, 67]);
  }
  notes[2].startBeat = -0.062;
  notes[2].durationBeats = 3;
  hands.resolvePhysicalTwoHandNotes(notes, left, right);
  assert.equal(right[0].id, notes[2].id);
});

test('an unrelated sustain does not turn a loose pair into a roll', () => {
  const notes = roll([57, 60, 71]).map((n, i) => ({
    ...n, startBeat: [0, 1, 1.13][i], durationBeats: [3, 2, 1.87][i],
  }));
  assert.ok(hands.computeUnifiedAnchorCutoff(notes) > 1);
  assert.ok(hands.handNeedsRelief(notes));
});

test('idle outer fingers tuck towards a chord and clear raised keys and crossings', () => {
  for (const f of [1, 5]) {
    const normal = hands.idleFingerCurve(f, []);
    const white = roll([60, 64, 67]);
    const tucked = hands.idleFingerCurve(f, white);
    assert.ok(Math.abs(tucked.dx) < Math.abs(normal.dx));
    assert.ok(tucked.dy < normal.dy);
    assert.deepEqual(hands.idleFingerCurve(f, roll([60, 63, 67])), normal);
    white[0].isCrossover = true;
    assert.deepEqual(hands.idleFingerCurve(f, white), normal);
  }
});

test('only narrow fingers on an all-white chord land closer to the key center', () => {
  const white = roll([60, 64, 67]);
  const limit = hands.whiteKeyOffsetLimit(false, []);
  assert.ok(hands.whiteKeyOffsetLimit(false, white) < limit);
  assert.equal(hands.whiteKeyOffsetLimit(true, white), limit);
  assert.equal(hands.whiteKeyOffsetLimit(false, white.slice(1)), limit);
  assert.equal(hands.whiteKeyOffsetLimit(false, roll([60, 63, 67])), limit);
});

test('assignment respects attack order and ignores the order of simultaneous parts', () => {
  const notes = splitRoll([57, 60, 64], 2, 76);
  const reversed = [notes[1], notes[0], ...notes.slice(2)];
  const assigned = hands.assignRolledVoices(reversed);
  assert.deepEqual(assigned.map(n => n.id), reversed.map(n => n.id));
  assert.deepEqual(assigned.map(n => n.hand), ['right', 'left', 'left', 'left']);
});

test('leave independent voices, crossovers, short notes and unreachable rolls intact', () => {
  for (const change of [
    ns => { ns[1].velocity = ns[0].velocity; },
    ns => { ns[2].isCrossover = true; },
    ns => { ns[3].durationBeats = 0.05; },
    ns => { ns[3].startBeat = 0.5; },
    ns => { ns[3].midi = 73; },
    ns => { ns[0].midi -= 12; },
    ns => { ns[2].midi = ns[3].midi; },
    ns => { ns.push({ ...ns[0], id: 'jump', midi: 36, startBeat: 1 }); },
    ns => { ns.unshift({ ...ns[0], id: 'bass', midi: 38, startBeat: -1 }); },
  ]) {
    const notes = splitRoll([60, 64, 67], 2, 79);
    change(notes);
    const original = structuredClone(notes);
    assert.deepEqual(hands.assignRolledVoices(notes), original);
  }
});

test('an over-wide roll moves off its bass without refingering the held keys', () => {
  const notes = roll([72, 79, 84, 88], 'right');
  const frames = notes.map(n => snapshot(notes, n.startBeat));
  assert.deepEqual(frames[2].activeNotes.map(n => n.midi), [72, 79, 84]);
  assert.deepEqual(frames[3].activeNotes.map(n => n.midi), [79, 84, 88]);
  for (const { activeNotes, displaySong } of frames) {
    const fingers = activeNotes.map(n => n.finger);
    assert.ok(fingers.every((f, i) => !i || f > fingers[i - 1]));
    assert.deepEqual(fingers, activeNotes.map(n => displaySong.notes.find(m => m.id === n.id).finger));
  }
});

test('pedal lets the wrist follow a roll before the last attack would overextend it', () => {
  const notes = roll([72, 79, 84, 88], 'right');
  const song = { notes, bpm: 96, pedalEvents: [{ startBeat: 0, endBeat: 2 }] };
  const planner = createHandPlanner();
  const frame = currentBeat => planner.contactSnapshot({ currentBeat }, song,
    { handMode: 'both', showHands: true }).activeNotes.map(n => [n.midi, n.finger]);
  assert.deepEqual(frame(0), [[72, 1]]);
  assert.deepEqual(frame(0.062), [[72, 1], [79, 2]]);
  assert.deepEqual(frame(0.188), [[79, 2], [84, 4]]);
  assert.deepEqual(frame(0.25), [[79, 2], [84, 4], [88, 5]]);
  assert.deepEqual(frame(0.22), [[79, 2], [84, 4]]);
  assert.equal(notes[0].durationBeats, 2);
});

test('a descending roll only frees the high key early with continuous pedal coverage', () => {
  const notes = roll([76, 69, 64, 60]);
  for (const endBeat of [0.15, 1]) {
    const song = { notes, bpm: 96, pedalEvents: [{ startBeat: 0, endBeat }] };
    const frame = createHandPlanner().contactSnapshot({ currentBeat: 0.188 }, song,
      { handMode: 'both', showHands: true });
    assert.deepEqual(frame.activeNotes.map(n => n.midi), endBeat < 0.25 ? [64, 69, 76] : [64, 69]);
  }
});

test('crossHandFingeringCollision: right hand avoids outer fingers when left thumb sits close', () => {
  const song = {
    bpm: 72,
    pedalEvents: [],
    notes: [
      { id: 'lh-1', hand: 'left', midi: 60, startBeat: 0, durationBeats: 1, velocity: 0.6, finger: 1 },
      { id: 'rh-1', hand: 'right', midi: 63, startBeat: 0, durationBeats: 1, velocity: 0.8, finger: 4 },
    ],
  };
  const frame = createHandPlanner().contactSnapshot({ currentBeat: 0.1 }, song,
    { handMode: 'both', showHands: true });
  const rh = frame.activeNotes.find(n => n.id === 'rh-1');
  assert.ok(rh && rh.finger <= 2, `Expected right hand finger <= 2 near left thumb, got ${rh?.finger}`);
});

test('repeatedNoteReattackLift: same-key reattack releases before next strike even under pedal', () => {
  const song = {
    bpm: 68,
    pedalEvents: [{ startBeat: 0, endBeat: 4 }],
    notes: [
      { id: 'r1', hand: 'right', midi: 67, startBeat: 0, durationBeats: 0.23, velocity: 0.75, finger: 3 },
      { id: 'r2', hand: 'right', midi: 67, startBeat: 0.25, durationBeats: 0.23, velocity: 0.75, finger: 3 },
    ],
  };
  const planner = createHandPlanner();
  const countAt = currentBeat => planner.contactSnapshot({ currentBeat }, song,
    { handMode: 'both', showHands: true }).activeNotes.length;
  assert.equal(countAt(0.08), 1);
  assert.equal(countAt(0.235), 0, 'Expected visible lift gap before repeated strike');
  assert.equal(countAt(0.26), 1);
});

function contactStudy(events) {
  return {
    id: 'study', bpm: 88, pedalEvents: [],
    notes: events.map(([midi, hand, startBeat, durationBeats, finger], i) =>
      ({ id: String(i), midi, hand, startBeat, durationBeats, finger, velocity: 0.6 })),
  };
}

test('a held note anticipates an approaching hand only until release', () => {
  for (const [hand, other, sign] of [['left', 'right', -1], ['right', 'left', 1]]) {
    const fingerAt = arrival => {
      const song = contactStudy([[60 + sign * 7, hand, 0, 3, 5], [60 + sign * 4, other, arrival, 0.2]]);
      return hands.TranslucentHands3D.computePlannedHands(song, 'both').displaySong.notes[0].finger;
    };
    assert.ok(fingerAt(1) <= 2);
    assert.equal(fingerAt(3.1), 5);
  }
});

test('both hands can silently substitute after an octave releases its inner note', () => {
  for (const [hand, other, sign] of [['left', 'right', -1], ['right', 'left', 1]]) {
    const song = contactStudy([
      [60, hand, 0, 0.5, 1], [60 + sign * 12, hand, 0, 3, 5], [60 + sign * 8, other, 2, 0.25],
    ]);
    const plan = hands.TranslucentHands3D.computePlannedHands(song, 'both');
    const [chord, shift] = hand === 'left' ? plan.leftPoses : plan.rightPoses;
    const held = chord.notes.find(n => n.id === '1');
    assert.equal(held.finger, 5);
    assert.equal(plan.displaySong.notes[1].finger, held.finger);
    assert.equal(shift.beat, 0.5);
    assert.deepEqual(shift.notes, [{ ...held, finger: 1 }]);
    assert.equal(held.release, 3);
  }
});

test('Chuan Qi holds the black key through the pedal passage without writing a new attack', () => {
  const song = contactStudy([
    [40, 'left', 4, 1.5, 5], [52, 'left', 4, 0.5, 1], [56, 'right', 4, 0.25, 1],
    [59, 'right', 4, 0.5, 2], [68, 'right', 4, 2.98, 5], [47, 'left', 5.5, 0.25, 2],
    [52, 'left', 6, 0.125, 5], [56, 'left', 6, 0.125, 4], [64, 'left', 6, 0.25, 1],
  ]);
  song.bpm = 64;
  song.pedalEvents.push({ startBeat: 4.09, endBeat: 7.88 });
  const planner = createHandPlanner();
  const at = currentBeat => planner.contactSnapshot({ currentBeat }, song, { handMode: 'both', showHands: true });
  const held = beat => at(beat).activeNotes.find(n => n.midi === 68 && n.hand === 'right');
  const attack = held(4);
  assert.equal(attack.finger, 5);
  assert.equal(held(4.499).finger, 5);
  for (const beat of [4.5, 5.5, 6, 6.979]) {
    const n = held(beat);
    assert.equal(n.id, attack.id);
    assert.equal(n.finger, 2);
    assert.equal(n.startBeat, 4);
  }
  assert.equal(held(6.981), undefined);
  assert.deepEqual(at(6).activeNotes.map(n => n.midi), [52, 56, 64, 68]);
  assert.equal(at(6).displaySong.notes.find(n => n.id === attack.id).finger, 5);
});

test('interlocking chords divide at attack without losing a key or editing the score', () => {
  const song = contactStudy([54, 58, 66, 61, 70, 73].map((midi, i) => [midi, i < 3 ? 'left' : 'right', 0, 0.75]));
  const original = structuredClone(song);
  const { leftPoses, rightPoses, displaySong } = hands.TranslucentHands3D.computePlannedHands(song, 'both');
  const keys = [...leftPoses[0].notes, ...rightPoses[0].notes];
  assert.deepEqual(keys.map(n => n.midi), [54, 58, 61, 66, 70, 73]);
  for (const n of keys) {
    assert.equal(n.release, 0.75);
    const label = displaySong.notes.find(m => m.id === n.id);
    assert.equal(n.finger, label.finger);
    assert.equal(n.hand, label.hand);
  }
  assert.deepEqual(song, original);
});

test('when lateral reach runs out the deeper hand arches above the white-key thumb', () => {
  const planner = createHandPlanner();
  const rig = (x, z, midi) => ({
    targetPalmX: x, targetPalmY: 0, targetPalmZ: z, targetPalmSpreadX: 1,
    hasActive: true, activeMeanX: x, activeNotes: [{ midi, finger: 1 }],
  });
  for (const deeperLeft of [true, false]) {
    const left = rig(-0.1, deeperLeft ? -0.1 : 0, 64);
    const right = rig(0.1, deeperLeft ? 0 : -0.1, 65);
    planner.applyTwoHandCollisionAvoidance(left, right);
    const [upper, lower] = deeperLeft ? [left, right] : [right, left];
    assert.ok(upper.targetPalmY > 0.22 && upper.targetPalmZ < -0.24);
    assert.equal(lower.targetPalmZ, 0);
    assert.ok(left.targetPalmX < -0.1 && right.targetPalmX > 0.1);
  }
  const far = [rig(-3, 0, 40), rig(3, 0, 88)];
  const original = structuredClone(far);
  planner.applyTwoHandCollisionAvoidance(...far);
  assert.deepEqual(far, original);
});

test('reassigning a sustained voice never interrupts the key with hands shown or hidden', () => {
  const song = contactStudy([
    [60, 'left', 0, 2], [57, 'right', 0.5, 1], [58, 'right', 0.5, 1], [61, 'right', 0.5, 1],
  ]);
  const planner = createHandPlanner();
  for (const showHands of [true, false]) {
    for (const currentBeat of [0.25, 0.4, 0.499, 0.5, 1, 1.6]) {
      const activeNotes = song.notes.filter(n => n.startBeat <= currentBeat && n.startBeat + n.durationBeats > currentBeat);
      const snap = planner.contactSnapshot({ currentBeat, activeNotes }, song, { handMode: 'both', showHands });
      assert.deepEqual(snap.activeNotes.map(n => n.id).sort(), activeNotes.map(n => n.id).sort());
    }
  }
});

test('assignRolledVoices rescues split accompaniment dyads and 8th-note arpeggios under a held melody', () => {
  // Sub-rule 2a: simultaneous split C4(L) + E4(R) under held louder A4(R)
  const splitDyad = [
    { id: 'mel', midi: 69, startBeat: 0, durationBeats: 3, hand: 'right', velocity: 0.78 },
    { id: 'l1', midi: 60, startBeat: 1, durationBeats: 0.4, hand: 'left', velocity: 0.63 },
    { id: 'r1', midi: 64, startBeat: 1, durationBeats: 0.4, hand: 'right', velocity: 0.63 },
    { id: 'l2', midi: 60, startBeat: 1.5, durationBeats: 0.4, hand: 'left', velocity: 0.63 },
    { id: 'r2', midi: 64, startBeat: 1.5, durationBeats: 0.4, hand: 'right', velocity: 0.63 },
  ];
  const fixedDyad = hands.assignRolledVoices(splitDyad);
  assert.deepEqual(fixedDyad.map(n => n.hand), ['right', 'left', 'left', 'left', 'left']);
  assert.deepEqual(hands.assignRolledVoices(fixedDyad), fixedDyad);

  // Sub-rule 2b: continuous quiet ascending arpeggio F3-C4-F4-G4 under held louder A4(R)
  const splitArp = [
    { id: 'l0', midi: 53, startBeat: 0, durationBeats: 0.38, hand: 'left', velocity: 0.69 },
    { id: 'mel', midi: 69, startBeat: 0, durationBeats: 1.98, hand: 'right', velocity: 0.83 },
    { id: 'l1', midi: 60, startBeat: 0.5, durationBeats: 0.38, hand: 'left', velocity: 0.69 },
    { id: 'r1', midi: 65, startBeat: 1.0, durationBeats: 0.38, hand: 'right', velocity: 0.63 },
    { id: 'r2', midi: 67, startBeat: 1.5, durationBeats: 0.38, hand: 'right', velocity: 0.63 },
    { id: 'r3', midi: 69, startBeat: 2.0, durationBeats: 1.0, hand: 'right', velocity: 0.66 },
  ];
  const fixedArp = hands.assignRolledVoices(splitArp);
  assert.deepEqual(fixedArp.map(n => n.hand), ['left', 'right', 'left', 'left', 'left', 'right']);
  assert.deepEqual(hands.assignRolledVoices(fixedArp), fixedArp);

  // Sub-rule 2b: descending thirds chain E4+G4 -> D4+F#4 -> C4+E4 under held louder A4(R)
  const splitThirds = [
    { id: 'mel', midi: 69, startBeat: 0.5, durationBeats: 3.38, hand: 'right', velocity: 0.83 },
    { id: 'l0', midi: 60, startBeat: 2.0, durationBeats: 0.38, hand: 'left', velocity: 0.66 },
    { id: 'e4', midi: 64, startBeat: 2.5, durationBeats: 0.38, hand: 'right', velocity: 0.66 },
    { id: 'g4', midi: 67, startBeat: 2.5, durationBeats: 0.38, hand: 'right', velocity: 0.66 },
    { id: 'd4', midi: 62, startBeat: 3.0, durationBeats: 0.38, hand: 'right', velocity: 0.63 },
    { id: 'fs4', midi: 66, startBeat: 3.0, durationBeats: 0.38, hand: 'right', velocity: 0.63 },
    { id: 'c4', midi: 60, startBeat: 3.5, durationBeats: 0.38, hand: 'left', velocity: 0.63 },
    { id: 'e4b', midi: 64, startBeat: 3.5, durationBeats: 0.38, hand: 'right', velocity: 0.63 },
  ];
  const fixedThirds = hands.assignRolledVoices(splitThirds);
  assert.deepEqual(fixedThirds.map(n => n.hand), ['right', 'left', 'left', 'left', 'left', 'left', 'left', 'left']);

  // Negative cases: equal velocity or missing held melody stay untouched
  const equalVel = splitDyad.map(n => ({ ...n, velocity: 0.7 }));
  assert.deepEqual(hands.assignRolledVoices(equalVel), equalVel);
  const noHeld = splitArp.filter(n => n.id !== 'mel');
  assert.deepEqual(hands.assignRolledVoices(noHeld), noHeld);

  // Pass 2a non-crossing: LH cannot steal E4 over a lower rejected C4 in RH
  const noSkipOver = [
    { id: 'mel', midi: 72, startBeat: 0, durationBeats: 3, hand: 'right', velocity: 0.85 },
    { id: 'l1', midi: 55, startBeat: 1, durationBeats: 0.4, hand: 'left', velocity: 0.60 },
    { id: 'r1', midi: 60, startBeat: 1, durationBeats: 0.4, hand: 'right', velocity: 0.72 },
    { id: 'r2', midi: 64, startBeat: 1, durationBeats: 0.4, hand: 'right', velocity: 0.60 },
  ];
  assert.deepEqual(hands.assignRolledVoices(noSkipOver).map(n => n.hand), ['right', 'left', 'right', 'right']);
});

test('assignRolledVoices Pass 3 rescues split sustained LH open-octave chords without stealing genuine RH chords', () => {
  // Rolled open-octave G3-D4-G4 under active RH A5-B5-D5 (Let It Go m7)
  const rolledOct = [
    { id: 'g3', midi: 55, startBeat: 24.0, durationBeats: 3.88, hand: 'left', velocity: 0.72 },
    { id: 'a5', midi: 81, startBeat: 24.0, durationBeats: 0.38, hand: 'right', velocity: 0.72 },
    { id: 'd4', midi: 62, startBeat: 24.12, durationBeats: 3.77, hand: 'left', velocity: 0.72 },
    { id: 'g4', midi: 67, startBeat: 24.23, durationBeats: 3.65, hand: 'right', velocity: 0.72 },
    { id: 'b5', midi: 83, startBeat: 24.5, durationBeats: 0.38, hand: 'right', velocity: 0.72 },
    { id: 'd5', midi: 74, startBeat: 25.0, durationBeats: 0.38, hand: 'right', velocity: 0.72 },
  ];
  const fixedRolled = hands.assignRolledVoices(rolledOct);
  assert.deepEqual(fixedRolled.map(n => n.hand), ['left', 'right', 'left', 'left', 'right', 'right']);
  assert.deepEqual(hands.assignRolledVoices(fixedRolled), fixedRolled);

  // Simultaneous F3-A3-C4-F4 under active RH E5
  const simOct = [
    { id: 'f3', midi: 53, startBeat: 0, durationBeats: 1.5, hand: 'left', velocity: 0.72 },
    { id: 'a3', midi: 57, startBeat: 0, durationBeats: 1.5, hand: 'left', velocity: 0.72 },
    { id: 'c4', midi: 60, startBeat: 0, durationBeats: 1.5, hand: 'left', velocity: 0.72 },
    { id: 'f4', midi: 65, startBeat: 0, durationBeats: 1.5, hand: 'right', velocity: 0.72 },
    { id: 'e5', midi: 76, startBeat: 0.5, durationBeats: 0.5, hand: 'right', velocity: 0.72 },
  ];
  const fixedSim = hands.assignRolledVoices(simOct);
  assert.deepEqual(fixedSim.map(n => n.hand), ['left', 'left', 'left', 'left', 'right']);
  assert.deepEqual(hands.assignRolledVoices(fixedSim), fixedSim);

  // Negative case: genuine RH triad C4-E4-G4 under high C5 stays intact
  const rhTriad = [
    { id: 'c3', midi: 48, startBeat: 0, durationBeats: 2, hand: 'left', velocity: 0.72 },
    { id: 'c4', midi: 60, startBeat: 0, durationBeats: 2, hand: 'right', velocity: 0.72 },
    { id: 'e4', midi: 64, startBeat: 0, durationBeats: 2, hand: 'right', velocity: 0.72 },
    { id: 'g4', midi: 67, startBeat: 0, durationBeats: 2, hand: 'right', velocity: 0.72 },
    { id: 'c5', midi: 72, startBeat: 0.5, durationBeats: 0.5, hand: 'right', velocity: 0.72 },
    { id: 'c6', midi: 84, startBeat: 1.0, durationBeats: 0.5, hand: 'right', velocity: 0.72 },
  ];
  assert.deepEqual(hands.assignRolledVoices(rhTriad), rhTriad);
});

test('assignRolledVoices Pass 4 rescues sustained LH arpeggio top under moving higher RH', () => {
  // Positive case: Jiangnan m4 (A3 -> E4 -> A4 sustained under B4 -> C5 -> E5+G5 -> D5+F#5 -> C5+E5)
  const jiangnanM4 = [
    { id: 'a3', midi: 57, startBeat: 12.0, durationBeats: 0.375, hand: 'left', velocity: 0.69 },
    { id: 'a4-mel', midi: 69, startBeat: 12.0, durationBeats: 0.98, hand: 'right', velocity: 0.83 },
    { id: 'e4', midi: 64, startBeat: 12.5, durationBeats: 0.375, hand: 'right', velocity: 0.69 },
    { id: 'a4-arp', midi: 69, startBeat: 13.0, durationBeats: 2.875, hand: 'right', velocity: 0.63 },
    { id: 'b4', midi: 71, startBeat: 13.5, durationBeats: 0.375, hand: 'right', velocity: 0.63 },
    { id: 'c5', midi: 72, startBeat: 14.0, durationBeats: 0.375, hand: 'right', velocity: 0.66 },
    { id: 'e5', midi: 76, startBeat: 14.5, durationBeats: 0.375, hand: 'right', velocity: 0.66 },
    { id: 'g5', midi: 79, startBeat: 14.5, durationBeats: 0.375, hand: 'right', velocity: 0.66 },
    { id: 'd5', midi: 74, startBeat: 15.0, durationBeats: 0.375, hand: 'right', velocity: 0.63 },
    { id: 'fs5', midi: 78, startBeat: 15.0, durationBeats: 0.375, hand: 'right', velocity: 0.63 },
    { id: 'c5-end', midi: 72, startBeat: 15.5, durationBeats: 0.375, hand: 'right', velocity: 0.63 },
    { id: 'e5-end', midi: 76, startBeat: 15.5, durationBeats: 0.375, hand: 'right', velocity: 0.63 },
  ];
  const fixedM4 = hands.assignRolledVoices(jiangnanM4);
  assert.deepEqual(
    fixedM4.map(n => n.hand),
    ['left', 'right', 'left', 'left', 'right', 'right', 'right', 'right', 'right', 'right', 'right', 'right'],
  );
  assert.deepEqual(hands.assignRolledVoices(fixedM4), fixedM4);

  // Negative case 1: simultaneous RH chord tone within 9 semitones keeps note in RH
  const rhWithSimChord = [
    { id: 'a3', midi: 57, startBeat: 0.0, durationBeats: 0.375, hand: 'left', velocity: 0.69 },
    { id: 'e4', midi: 64, startBeat: 0.5, durationBeats: 0.375, hand: 'left', velocity: 0.69 },
    { id: 'a4', midi: 69, startBeat: 1.0, durationBeats: 2.0, hand: 'right', velocity: 0.65 },
    { id: 'c5-sim', midi: 72, startBeat: 1.0, durationBeats: 0.5, hand: 'right', velocity: 0.65 },
    { id: 'e5', midi: 76, startBeat: 1.5, durationBeats: 0.5, hand: 'right', velocity: 0.65 },
    { id: 'g5', midi: 79, startBeat: 2.0, durationBeats: 0.5, hand: 'right', velocity: 0.65 },
  ];
  assert.deepEqual(hands.assignRolledVoices(rhWithSimChord), rhWithSimChord);

  // Negative case 2: LH attacks again during the sustained note keeps note in RH
  const lhBusyDuringSustain = [
    { id: 'a3', midi: 57, startBeat: 0.0, durationBeats: 0.375, hand: 'left', velocity: 0.69 },
    { id: 'e4', midi: 64, startBeat: 0.5, durationBeats: 0.375, hand: 'left', velocity: 0.69 },
    { id: 'a4', midi: 69, startBeat: 1.0, durationBeats: 2.0, hand: 'right', velocity: 0.65 },
    { id: 'a3-next', midi: 57, startBeat: 1.5, durationBeats: 0.375, hand: 'left', velocity: 0.69 },
    { id: 'e5', midi: 76, startBeat: 1.5, durationBeats: 0.5, hand: 'right', velocity: 0.65 },
    { id: 'g5', midi: 79, startBeat: 2.0, durationBeats: 0.5, hand: 'right', velocity: 0.65 },
  ];
  assert.deepEqual(hands.assignRolledVoices(lhBusyDuringSustain), lhBusyDuringSustain);

  // Negative case 3: only one upper RH note or max reach < +10 without chord keeps note in RH
  const onlyOneUpper = [
    { id: 'a3', midi: 57, startBeat: 0.0, durationBeats: 0.375, hand: 'left', velocity: 0.69 },
    { id: 'e4', midi: 64, startBeat: 0.5, durationBeats: 0.375, hand: 'left', velocity: 0.69 },
    { id: 'a4', midi: 69, startBeat: 1.0, durationBeats: 2.0, hand: 'right', velocity: 0.65 },
    { id: 'g5', midi: 79, startBeat: 1.5, durationBeats: 0.5, hand: 'right', velocity: 0.65 },
  ];
  assert.deepEqual(hands.assignRolledVoices(onlyOneUpper), onlyOneUpper);

  const shallowUpper = [
    { id: 'a3', midi: 57, startBeat: 0.0, durationBeats: 0.375, hand: 'left', velocity: 0.69 },
    { id: 'e4', midi: 64, startBeat: 0.5, durationBeats: 0.375, hand: 'left', velocity: 0.69 },
    { id: 'a4', midi: 69, startBeat: 1.0, durationBeats: 2.0, hand: 'right', velocity: 0.65 },
    { id: 'c5', midi: 72, startBeat: 1.5, durationBeats: 0.5, hand: 'right', velocity: 0.65 },
    { id: 'f5', midi: 77, startBeat: 2.0, durationBeats: 0.5, hand: 'right', velocity: 0.65 },
  ];
  assert.deepEqual(hands.assignRolledVoices(shallowUpper), shallowUpper);
});

async function createNodeHandsHarness() {
  const T3 = await import('three');
  const noop = () => {};
  const grad = () => ({ addColorStop: noop });
  const prevDoc = globalThis.document;
  globalThis.document = {
    createElement: () => ({
      width: 0,
      height: 0,
      getContext: () => new Proxy({}, {
        get: (_, k) => k === 'measureText' ? () => ({ width: 10 })
          : (k === 'createLinearGradient' || k === 'createRadialGradient') ? grad : noop,
      }),
    }),
  };
  const { buildSync } = await import('esbuild');
  const { fileURLToPath } = await import('node:url');
  const { outputFiles } = buildSync({
    stdin: {
      resolveDir: fileURLToPath(new URL('../src/', import.meta.url)),
      contents: `export { TranslucentHands3D } from './scene/TranslucentHands3D';
                 export { assignRolledVoices, resolvePhysicalTwoHandNotes } from './utils/handReach';
                 export { PianoKeyboard3D, getCachedKeySpec, mapDynamicIntensity, normalizeVelocity } from './scene/PianoKeyboard3D';
                 export { WHITE_KEY_TOP_Y, BLACK_KEY_HEIGHT, KEY_BACK_Z, BLACK_KEY_DEPTH, KEY_FRONT_Z, WHITE_KEY_PITCH } from './utils/musicTheory';`,
    },
    bundle: true, write: false, format: 'esm', platform: 'node',
  });
  const mod = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString('base64')}`);
  const origLoad = mod.TranslucentHands3D.prototype.loadHandGLB;
  mod.TranslucentHands3D.prototype.loadHandGLB = noop;
  const loadNodes = (rel) => {
    const buf = readFileSync(new URL('../' + rel, import.meta.url));
    return JSON.parse(buf.subarray(20, 20 + buf.readUInt32LE(12)).toString('utf8')).nodes || [];
  };
  const buildRigScene = (nodes) => {
    const root = new T3.Group();
    const bones = [];
    for (const n of nodes) {
      if (!n.name || n.name === 'Armature' || n.name.includes('Mesh') || n.name.includes('Hand')) continue;
      const b = new T3.Bone();
      b.name = n.name;
      if (n.translation) b.position.set(...n.translation);
      if (n.rotation) b.quaternion.set(...n.rotation);
      bones.push(b);
      root.add(b);
    }
    const sm = new T3.SkinnedMesh(new T3.BufferGeometry(), new T3.MeshBasicMaterial());
    sm.skeleton = new T3.Skeleton(bones);
    root.add(sm);
    return root;
  };
  const kb = {
    getKeyStrikePoint(midi, out) {
      const spec = mod.getCachedKeySpec(midi);
      const yBase = spec.isBlack ? mod.WHITE_KEY_TOP_Y + mod.BLACK_KEY_HEIGHT : mod.WHITE_KEY_TOP_Y;
      const z = spec.isBlack ? mod.KEY_BACK_Z + mod.BLACK_KEY_DEPTH * 0.56 : mod.KEY_FRONT_Z - 0.34;
      out.set(spec.x, yBase - 0.085, z);
      return out;
    },
  };
  const inst = new mod.TranslucentHands3D();
  inst.setupRigFromGLTF(inst.leftRig, buildRigScene(loadNodes('public/models/hands/left.glb')));
  inst.setupRigFromGLTF(inst.rightRig, buildRigScene(loadNodes('public/models/hands/right.glb')));
  return {
    mod,
    inst,
    kb,
    dispose() {
      mod.TranslucentHands3D.prototype.loadHandGLB = origLoad;
      globalThis.document = prevDoc;
    },
  };
}

function countReversals(vals, threshold = 0.002) {
  let r = 0, lastDir = 0;
  for (let i = 1; i < vals.length; i++) {
    const d = vals[i] - vals[i - 1];
    if (Math.abs(d) <= threshold) continue;
    const dir = Math.sign(d);
    if (lastDir && dir !== lastDir) r++;
    lastDir = dir;
  }
  return r;
}

test('Merry Christmas Mr. Lawrence m1-m12 sustained LH chords stay stable at 60Hz', async () => {
  const harness = await createNodeHandsHarness();
  try {
    const { mod, inst, kb } = harness;
    const score = JSON.parse(readFileSync(new URL('../public/scores/ost-merry-christmas-mr-lawrence.json', import.meta.url), 'utf8'));
    const song = { ...score, id: 'ost-merry-christmas-mr-lawrence', bpm: 100, notes: mod.assignRolledVoices(score.notes) };
    inst.setSong(song);
    const settings = { showHands: true, showDynamics: true, handMode: 'both', noteBadgeMode: 'finger', solfegeSystem: 'fixed', playbackSpeed: 1.0 };
    const dt = 1 / 60;
    const totalSec = (48 / 100) * 60;
    const segments = [];
    let curSeg = null;
    for (let t = 0; t <= totalSec; t += dt) {
      const beat = (t * 100) / 60;
      const activeNotes = song.notes.filter(n => n.startBeat <= beat && n.startBeat + n.durationBeats > beat);
      const snap = inst.contactSnapshot({ isPlaying: true, currentBeat: beat, effectiveBpm: 100, activeNotes }, song, settings);
      const rl = [], rr = [];
      mod.resolvePhysicalTwoHandNotes(snap.activeNotes, rl, rr);
      inst.update(dt, snap, settings, kb, song.keySignature, { left: rl, right: rr });
      const rig = inst.leftRig;
      const key = rig.activeNotes.map(n => n.id).sort().join(',');
      if (rig.hasActive && rig.activeNotes.length >= 2 && key) {
        if (!curSeg || curSeg.key !== key) {
          if (curSeg && curSeg.frames.length >= 45) segments.push(curSeg);
          curSeg = { key, frames: [] };
        }
        curSeg.frames.push({ x: rig.palmGroup.position.x, z: rig.palmGroup.position.z });
      } else {
        if (curSeg && curSeg.frames.length >= 45) segments.push(curSeg);
        curSeg = null;
      }
    }
    if (curSeg && curSeg.frames.length >= 45) segments.push(curSeg);
    assert.ok(segments.length >= 10, `expected >= 10 sustained LH segments, got ${segments.length}`);
    for (const seg of segments) {
      const inner = seg.frames.slice(15, Math.max(16, seg.frames.length - 6));
      const xs = inner.map(f => f.x), zs = inner.map(f => f.z);
      assert.ok(Math.max(...xs) - Math.min(...xs) < 0.09, `LH X jitter on ${seg.key}`);
      assert.ok(Math.max(...zs) - Math.min(...zs) < 0.04, `LH Z jitter on ${seg.key}`);
      assert.ok(countReversals(xs) <= 2, `LH X reversals on ${seg.key}`);
      assert.ok(countReversals(zs) <= 2, `LH Z reversals on ${seg.key}`);
    }
  } finally {
    harness.dispose();
  }
});

test('Jiangnan 00:04.5-00:10.5 keeps idle LH steady and assigns m4 A4 to LH', async () => {
  const harness = await createNodeHandsHarness();
  try {
    const { mod, inst, kb } = harness;
    const score = JSON.parse(readFileSync(new URL('../public/scores/pop-famous-jj-jiangnan.json', import.meta.url), 'utf8'));
    const bpm = 112;
    const song = { ...score, id: 'pop-famous-jj-jiangnan', bpm, notes: mod.assignRolledVoices(score.notes) };
    inst.setSong(song);
    const settings = { showHands: true, showDynamics: true, handMode: 'both', noteBadgeMode: 'finger', solfegeSystem: 'fixed', playbackSpeed: 1.0 };
    const dt = 1 / 60;
    const m3 = [];
    const m5 = [];
    let sawM4LhA4 = false;
    let sawM4RhA4 = false;
    for (let t = 0; t <= 11.0; t += dt) {
      const beat = (t * bpm) / 60;
      const activeNotes = song.notes.filter(n => n.startBeat <= beat && n.startBeat + n.durationBeats > beat);
      const snap = inst.contactSnapshot({ isPlaying: true, currentBeat: beat, effectiveBpm: bpm, activeNotes }, song, settings);
      const rl = [], rr = [];
      mod.resolvePhysicalTwoHandNotes(snap.activeNotes, rl, rr);
      inst.update(dt, snap, settings, kb, song.keySignature, { left: rl, right: rr });
      const L = inst.leftRig;
      const R = inst.rightRig;
      const lx = L.palmGroup.position.x;
      if (t >= 4.90 && t <= 6.20) m3.push({ t, x: lx, act: L.hasActive });
      if (t >= 8.95 && t <= 10.45) m5.push({ t, x: lx, act: L.hasActive });
      if (beat >= 13.05 && beat <= 15.80) {
        if (L.activeNotes.some(n => n.midi === 69)) sawM4LhA4 = true;
        if (R.activeNotes.some(n => n.midi === 69)) sawM4RhA4 = true;
      }
    }
    assert.equal(sawM4LhA4, true, 'expected m4 sustained A4(69) on LH');
    assert.equal(sawM4RhA4, false, 'expected m4 sustained A4(69) absent from RH');
    assert.equal(m3.every(p => !p.act), true, 'expected LH idle in m3 window');
    assert.equal(m5.every(p => !p.act), true, 'expected LH idle in m5 window');
    assert.equal(countReversals(m3.map(p => p.x)), 0, 'expected 0 LH X reversals in m3');
    assert.equal(countReversals(m5.map(p => p.x)), 0, 'expected 0 LH X reversals in m5');
    const m3Settled = m3.filter(p => p.t >= 5.35 && p.t <= 6.15).map(p => p.x);
    const m5Settled = m5.filter(p => p.t >= 9.10 && p.t <= 10.40).map(p => p.x);
    assert.ok(Math.max(...m3Settled) - Math.min(...m3Settled) < 0.025, 'expected settled m3 LH span < 0.025');
    assert.ok(Math.max(...m5Settled) - Math.min(...m5Settled) < 0.025, 'expected settled m5 LH span < 0.025');
  } finally {
    harness.dispose();
  }
});

test('Jiangnan m8b4 keeps LH C4+E4 on 3-1 without thumb over-stretch and keeps RH idle thumb relaxed', async () => {
  const harness = await createNodeHandsHarness();
  try {
    const { mod, inst, kb } = harness;
    const score = JSON.parse(readFileSync(new URL('../public/scores/pop-famous-jj-jiangnan.json', import.meta.url), 'utf8'));
    const bpm = 112;
    const song = { ...score, id: 'pop-famous-jj-jiangnan', bpm, notes: mod.assignRolledVoices(score.notes) };
    inst.setSong(song);
    const settings = { showHands: true, showDynamics: true, handMode: 'both', noteBadgeMode: 'note', solfegeSystem: 'fixed', playbackSpeed: 1.0 };
    const dt = 1 / 60;
    const P = mod.WHITE_KEY_PITCH;
    let checkedM2 = false;
    let checkedM4 = false;
    let checkedM8a = false;
    let checkedM8b = false;
    for (let t = 0; t <= 17.0; t += dt) {
      const beat = (t * bpm) / 60;
      const activeNotes = song.notes.filter(n => n.startBeat <= beat && n.startBeat + n.durationBeats > beat);
      const snap = inst.contactSnapshot({ isPlaying: true, currentBeat: beat, effectiveBpm: bpm, activeNotes }, song, settings);
      const rl = [], rr = [];
      mod.resolvePhysicalTwoHandNotes(snap.activeNotes, rl, rr);
      inst.update(dt, snap, settings, kb, song.keySignature, { left: rl, right: rr });
      const L = inst.leftRig;
      const R = inst.rightRig;
      const lThumbDx = Math.abs(L.chains[0].lastTipWorld.x - L.palmCenter.x) / P;
      const rThumbDx = Math.abs(R.chains[0].lastTipWorld.x - R.palmCenter.x) / P;
      if (!checkedM2 && beat >= 5.60) {
        checkedM2 = true;
        assert.ok(lThumbDx <= 2.85, `expected m2 LH active thumb <= 2.85k, got ${lThumbDx.toFixed(2)}k`);
        assert.ok(rThumbDx <= 2.85, `expected m2 RH active thumb <= 2.85k, got ${rThumbDx.toFixed(2)}k`);
      }
      if (!checkedM4 && beat >= 13.69) {
        checkedM4 = true;
        assert.ok(lThumbDx <= 2.85, `expected m4 LH active thumb <= 2.85k, got ${lThumbDx.toFixed(2)}k`);
        assert.ok(rThumbDx <= 2.85, `expected m4 RH active thumb <= 2.85k, got ${rThumbDx.toFixed(2)}k`);
      }
      if ((!checkedM8a && beat >= 31.14) || (!checkedM8b && beat >= 31.64)) {
        if (!checkedM8a && beat >= 31.14) checkedM8a = true;
        else checkedM8b = true;
        const c4 = L.activeNotes.find(n => n.midi === 60);
        const e4 = L.activeNotes.find(n => n.midi === 64);
        assert.equal(c4?.finger, 3, `expected LH C4 on finger 3 at beat ${beat.toFixed(2)}`);
        assert.equal(e4?.finger, 1, `expected LH E4 on finger 1 at beat ${beat.toFixed(2)}`);
        assert.ok(lThumbDx <= 2.75, `expected m8 LH active thumb <= 2.75k, got ${lThumbDx.toFixed(2)}k`);
        assert.ok(L.palmCenter.z >= 1.92, `expected m8 LH palmZ >= 1.92, got ${L.palmCenter.z.toFixed(3)}`);
        assert.ok(R.chains[0].lastTipWorld.y <= 0.39, `expected m8 RH idle thumb tipY <= 0.39, got ${R.chains[0].lastTipWorld.y.toFixed(3)}`);
        assert.ok(R.chains[0].lastTheta0Deg <= 22, `expected m8 RH idle thumb theta0 <= 22°, got ${R.chains[0].lastTheta0Deg.toFixed(1)}°`);
      }
    }
    assert.ok(checkedM2 && checkedM4 && checkedM8a && checkedM8b, 'expected all target beats to be visited');
  } finally {
    harness.dispose();
  }
});

test('Live playback maintains zero 3D two-hand collisions and no mid-chord role flip across flagship songs', async () => {
  const PHALANX_R = {
    1: [0.095, 0.088, 0.0915],
    2: [0.078, 0.072, 0.068],
    3: [0.080, 0.074, 0.070],
    4: [0.075, 0.070, 0.066],
    5: [0.068, 0.063, 0.059],
  };
  const PALM_SPH = [
    { x: 0.0, y: -0.02, z: 0.36, r: 0.26 },
    { x: -0.24, y: -0.03, z: 0.28, r: 0.23 },
    { x: 0.24, y: -0.03, z: 0.28, r: 0.23 },
  ];
  const segSegDist3D = (a0, a1, b0, b1) => {
    const ux = a1.x - a0.x, uy = a1.y - a0.y, uz = a1.z - a0.z;
    const vx = b1.x - b0.x, vy = b1.y - b0.y, vz = b1.z - b0.z;
    const wx = a0.x - b0.x, wy = a0.y - b0.y, wz = a0.z - b0.z;
    const a = ux * ux + uy * uy + uz * uz;
    const b = ux * vx + uy * vy + uz * vz;
    const c = vx * vx + vy * vy + vz * vz;
    const d = ux * wx + uy * wy + uz * wz;
    const e = vx * wx + vy * wy + vz * wz;
    const D = a * c - b * b;
    let sN, sD = D, tN, tD = D;
    if (D < 1e-8) { sN = 0; sD = 1; tN = e; tD = c; }
    else {
      sN = b * e - c * d; tN = a * e - b * d;
      if (sN < 0) { sN = 0; tN = e; tD = c; }
      else if (sN > sD) { sN = sD; tN = e + b; tD = c; }
    }
    if (tN < 0) {
      tN = 0;
      if (-d < 0) sN = 0; else if (-d > a) sN = sD; else { sN = -d; sD = a; }
    } else if (tN > tD) {
      tN = tD;
      if (-d + b < 0) sN = 0; else if (-d + b > a) sN = sD; else { sN = -d + b; sD = a; }
    }
    const sc = Math.abs(sN) < 1e-8 ? 0 : sN / sD;
    const tc = Math.abs(tN) < 1e-8 ? 0 : tN / tD;
    return Math.hypot(wx + sc * ux - tc * vx, wy + sc * uy - tc * vy, wz + sc * uz - tc * vz);
  };
  const pointSegDist3D = (p, a, b) => {
    const abx = b.x - a.x, aby = b.y - a.y, abz = b.z - a.z;
    const len2 = abx * abx + aby * aby + abz * abz;
    let t = len2 > 1e-8 ? ((p.x - a.x) * abx + (p.y - a.y) * aby + (p.z - a.z) * abz) / len2 : 0;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(p.x - (a.x + abx * t), p.y - (a.y + aby * t), p.z - (a.z + abz * t));
  };

  const cases = [
    { id: 'pop-famous-jj-jiangnan', bpm: 112, checkThumbCross: true },
    { id: 'ost-merry-christmas-mr-lawrence', bpm: 100, checkThumbCross: true },
    { id: 'ost-kiss-the-rain', bpm: 58, checkThumbCross: false },
    { id: 'pop-famous-guangliang-tonghua', bpm: 70, checkThumbCross: true },
    { id: 'ost-luv-letter', bpm: 90, checkThumbCross: true },
    { id: 'wo-yuan-yi', bpm: 82, checkThumbCross: true },
  ];

  const harness = await createNodeHandsHarness();
  try {
    const { mod, inst, kb } = harness;
    const settings = { showHands: true, showDynamics: true, handMode: 'both', noteBadgeMode: 'none', solfegeSystem: 'fixed', playbackSpeed: 1.0 };
    const dt = 1 / 30;
    for (const tc of cases) {
      const score = JSON.parse(readFileSync(new URL(`../public/scores/${tc.id}.json`, import.meta.url), 'utf8'));
      const song = { ...score, id: tc.id, bpm: tc.bpm, notes: mod.assignRolledVoices(score.notes) };
      inst.setSong(song);
      const totalSec = (song.totalBeats * 60) / tc.bpm;
      const qL = new THREE.Quaternion();
      const qR = new THREE.Quaternion();
      const eul = new THREE.Euler();
      const sphL = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
      const sphR = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
      let penHits = 0;
      let maxPen = 0;
      let thumbCrossHits = 0;
      let self12Hits = 0;
      const m16RightY = [];
      let m16ThumbOrdered = true;

      for (let t = 0; t <= totalSec; t += dt) {
        const beat = (t * tc.bpm) / 60;
        const activeNotes = song.notes.filter(n => n.startBeat <= beat && n.startBeat + n.durationBeats > beat);
        const snap = inst.contactSnapshot({ isPlaying: true, currentBeat: beat, effectiveBpm: tc.bpm, activeNotes }, song, settings);
        const rl = [], rr = [];
        mod.resolvePhysicalTwoHandNotes(snap.activeNotes, rl, rr);
        inst.update(dt, snap, settings, kb, song.keySignature, { left: rl, right: rr });
        const L = inst.leftRig;
        const R = inst.rightRig;
        if (!L.loaded || !R.loaded || !L.palmGroup.visible || !R.palmGroup.visible) continue;
        const isCross = L.hasActive && R.hasActive && L.activeMeanX > R.activeMeanX + 0.12;
        if (isCross || R.palmCenter.x - L.palmCenter.x <= 3.1) {
          let wp = 0;
          for (let i = 0; i < 5; i++) {
            const cL = L.chains[i], rL = PHALANX_R[cL.finger];
            for (let j = 0; j < 5; j++) {
              const cR = R.chains[j], rR = PHALANX_R[cR.finger];
              if (Math.abs(cL.lastTipWorld.x - cR.lastTipWorld.x) > 1.35 && Math.abs(cL.lastJ0World.x - cR.lastJ0World.x) > 1.35) continue;
              for (let sL = 0; sL < 3; sL++) {
                const a0 = sL === 0 ? cL.lastJ0World : sL === 1 ? cL.lastJ1World : cL.lastJ2World;
                const a1 = sL === 0 ? cL.lastJ1World : sL === 1 ? cL.lastJ2World : cL.lastTipWorld;
                for (let sR = 0; sR < 3; sR++) {
                  const b0 = sR === 0 ? cR.lastJ0World : sR === 1 ? cR.lastJ1World : cR.lastJ2World;
                  const b1 = sR === 0 ? cR.lastJ1World : sR === 1 ? cR.lastJ2World : cR.lastTipWorld;
                  const p = rL[sL] + rR[sR] - segSegDist3D(a0, a1, b0, b1);
                  if (p > wp) wp = p;
                }
              }
            }
          }
          eul.set(L.currentPitch, L.currentYaw, L.currentRoll, 'YXZ');
          qL.setFromEuler(eul);
          eul.set(R.currentPitch, R.currentYaw, R.currentRoll, 'YXZ');
          qR.setFromEuler(eul);
          for (let i = 0; i < PALM_SPH.length; i++) {
            const s = PALM_SPH[i];
            sphL[i].set(s.x * L.sign * L.currentPalmSpreadX, s.y, s.z).applyQuaternion(qL).add(L.palmCenter);
            sphR[i].set(s.x * R.sign * R.currentPalmSpreadX, s.y, s.z).applyQuaternion(qR).add(R.palmCenter);
          }
          for (let p = 0; p < PALM_SPH.length; p++) {
            for (let j = 0; j < 5; j++) {
              const cR = R.chains[j], rR = PHALANX_R[cR.finger];
              for (let sR = 0; sR < 3; sR++) {
                const b0 = sR === 0 ? cR.lastJ0World : sR === 1 ? cR.lastJ1World : cR.lastJ2World;
                const b1 = sR === 0 ? cR.lastJ1World : sR === 1 ? cR.lastJ2World : cR.lastTipWorld;
                const pen = PALM_SPH[p].r + rR[sR] - pointSegDist3D(sphL[p], b0, b1);
                if (pen > wp) wp = pen;
              }
              const cL = L.chains[j], rL = PHALANX_R[cL.finger];
              for (let sL = 0; sL < 3; sL++) {
                const a0 = sL === 0 ? cL.lastJ0World : sL === 1 ? cL.lastJ1World : cL.lastJ2World;
                const a1 = sL === 0 ? cL.lastJ1World : sL === 1 ? cL.lastJ2World : cL.lastTipWorld;
                const pen = PALM_SPH[p].r + rL[sL] - pointSegDist3D(sphR[p], a0, a1);
                if (pen > wp) wp = pen;
              }
            }
            for (let q = 0; q < PALM_SPH.length; q++) {
              const pen = PALM_SPH[p].r + PALM_SPH[q].r - sphL[p].distanceTo(sphR[q]);
              if (pen > wp) wp = pen;
            }
          }
          if (wp > maxPen) maxPen = wp;
          if (wp > 0.025) penHits++;
          if (!isCross) {
            const lT = L.chains[0].lastTipWorld;
            const rT = R.chains[0].lastTipWorld;
            if (lT.x - rT.x > 0.02 && Math.abs(lT.y - rT.y) < 0.22) thumbCrossHits++;
          }
        }
        for (const rig of [L, R]) {
          if (rig.hasCrossover) continue;
          const s = rig.sign;
          const c1 = rig.chains[0];
          for (let f = 1; f < 5; f++) {
            const cf = rig.chains[f];
            if ((cf.lastTipWorld.x - c1.lastTipWorld.x) * s < -0.02 || (cf.lastJ2World.x - c1.lastJ2World.x) * s < -0.02) {
              if (cf.lastJ2World.y - c1.lastTipWorld.y < 0.04) self12Hits++;
            }
          }
        }
        if (tc.id === 'pop-famous-jj-jiangnan' && beat >= 63.0 && beat <= 63.4) {
          if (L.chains[0].lastTipWorld.x >= R.chains[0].lastTipWorld.x) m16ThumbOrdered = false;
          m16RightY.push(R.palmCenter.y);
        }
      }
      assert.equal(penHits, 0, `expected 0 live 3D two-hand collisions on ${tc.id}, got ${penHits} (maxPen=${maxPen.toFixed(3)})`);
      if (tc.checkThumbCross) {
        assert.equal(thumbCrossHits, 0, `expected 0 coplanar two-hand thumb crossings on ${tc.id}, got ${thumbCrossHits}`);
      }
      assert.equal(self12Hits, 0, `expected 0 same-hand [1.2] thumb crossings on ${tc.id}, got ${self12Hits}`);
      if (tc.id === 'pop-famous-jj-jiangnan') {
        assert.equal(m16ThumbOrdered, true, 'expected Lf1.x < Rf1.x across Jiangnan m16b4.0');
        assert.ok(m16RightY.length > 0, 'expected Jiangnan m16b4.0 frames visited');
        assert.ok(Math.max(...m16RightY) - Math.min(...m16RightY) < 0.03, `expected RH palmY span < 0.03 at Jiangnan m16b4.0, got ${(Math.max(...m16RightY) - Math.min(...m16RightY)).toFixed(3)}`);
      }
    }
  } finally {
    harness.dispose();
  }
});

test('mapDynamicIntensity follows a monotonic S-curve calibrated to real catalog regimes', async () => {
  const harness = await createNodeHandsHarness();
  try {
    const { mapDynamicIntensity, normalizeVelocity } = harness.mod;
    assert.equal(mapDynamicIntensity(0.15), 0);
    assert.equal(mapDynamicIntensity(1.0), 1);
    assert.equal(mapDynamicIntensity(127), 1);
    // Classical pp (0.26) stays hushed; compressed MCML (0.50-0.63) stays mp-mf without hitting ff
    const dPp = mapDynamicIntensity(0.26);
    const dMcmlLo = mapDynamicIntensity(0.50);
    const dMcmlHi = mapDynamicIntensity(0.63);
    const dF = mapDynamicIntensity(0.80);
    const dFf = mapDynamicIntensity(0.95);
    assert.ok(dPp > 0.04 && dPp < 0.12, `expected classical pp around 0.08, got ${dPp.toFixed(3)}`);
    assert.ok(dMcmlLo > 0.35 && dMcmlLo < 0.43, `expected MCML low around 0.39, got ${dMcmlLo.toFixed(3)}`);
    assert.ok(dMcmlHi > 0.54 && dMcmlHi < 0.63, `expected MCML high around 0.59, got ${dMcmlHi.toFixed(3)}`);
    assert.ok(dF > 0.78 && dF < 0.87, `expected f around 0.83, got ${dF.toFixed(3)}`);
    assert.ok(dFf > 0.94 && dFf <= 1.0, `expected ff near 0.97, got ${dFf.toFixed(3)}`);
    assert.ok(Math.abs(mapDynamicIntensity(102) - mapDynamicIntensity(102 / 127)) < 1e-6);
    let prev = -1;
    for (let v = 0.05; v <= 1.0001; v += 0.05) {
      const cur = mapDynamicIntensity(Math.min(1, v));
      assert.ok(cur >= prev, `expected monotonic curve at v=${v.toFixed(2)}`);
      prev = cur;
    }
    assert.ok(normalizeVelocity(0.01) === 0.05);
  } finally {
    harness.dispose();
  }
});

test('PianoKeyboard3D scales key attackTau and targetPress with velocity and honors showDynamics', async () => {
  const harness = await createNodeHandsHarness();
  try {
    const { PianoKeyboard3D } = harness.mod;
    const baseSettings = {
      showHands: true,
      showDynamics: true,
      handMode: 'both',
      noteBadgeMode: 'none',
      solfegeSystem: 'fixed',
      keyLabelMode: 'note',
      showPedal: false,
      playbackSpeed: 1.0,
    };
    const runStrike = (velocity, showDynamics, steps = 3, dt = 1 / 120) => {
      const kb = new PianoKeyboard3D(1);
      try {
        const note = { id: 'n1', midi: 60, hand: 'right', startBeat: 0, durationBeats: 2, velocity };
        const s = { ...baseSettings, showDynamics };
        const trace = [];
        for (let i = 0; i < steps; i++) {
          kb.update(dt, [note], [], false, s, { left: [], right: [note] });
          trace.push(kb.getKeyDipOffset(60));
        }
        // Release phase check
        for (let i = 0; i < 6; i++) {
          kb.update(dt, [], [], false, s, { left: [], right: [] });
        }
        const afterRelease = kb.getKeyDipOffset(60);
        // Settled target check
        for (let i = 0; i < 40; i++) {
          kb.update(dt, [note], [], false, s, { left: [], right: [note] });
        }
        const settled = kb.getKeyDipOffset(60);
        return { earlyDip: trace[steps - 1], afterRelease, settled };
      } finally {
        kb.dispose();
      }
    };

    const pp = runStrike(0.20, true);
    const ff = runStrike(1.00, true);
    assert.ok(ff.earlyDip > pp.earlyDip * 2.0, `expected ff early dip > 2x pp (ff=${ff.earlyDip.toFixed(4)}, pp=${pp.earlyDip.toFixed(4)})`);
    assert.ok(ff.settled > pp.settled * 1.2, `expected ff full dip > 1.2x pp (ff=${ff.settled.toFixed(4)}, pp=${pp.settled.toFixed(4)})`);
    assert.ok(ff.afterRelease / ff.settled < pp.afterRelease / pp.settled, 'expected ff key release recoil fraction faster than pp');

    const offPp = runStrike(0.20, false);
    const offFf = runStrike(1.00, false);
    assert.ok(Math.abs(offPp.earlyDip - offFf.earlyDip) < 1e-6, 'expected neutral attackTau when showDynamics=false');
    assert.ok(Math.abs(offPp.settled - offFf.settled) < 1e-6, 'expected neutral targetPress when showDynamics=false');
  } finally {
    harness.dispose();
  }
});

test('Expressive hand kinematics contrast ff vs pp, honor showDynamics=false, and snap on pause', async () => {
  const simulate = async (velocity, showDynamics, { finger = 3, m1 = 72, m2 = 76, bpm = 120 } = {}) => {
    const harness = await createNodeHandsHarness();
    try {
      const { mod, inst, kb } = harness;
      const notes = [
        { id: 'prep', midi: m1, hand: 'right', startBeat: 0.0, durationBeats: 0.4, velocity: 0.5, finger },
        { id: 'target', midi: m2, hand: 'right', startBeat: 2.0, durationBeats: 2.0, velocity, finger },
      ];
      const song = { id: 'dyn-test', bpm, totalBeats: 4.5, pedalEvents: [], notes };
      inst.setSong(song);
      const settings = {
        showHands: true,
        showDynamics,
        handMode: 'both',
        noteBadgeMode: 'none',
        solfegeSystem: 'fixed',
        playbackSpeed: 1.0,
      };
      const dt = 1 / 60;
      let maxPrePalmY = -Infinity;
      let maxPreTipY = -Infinity;
      let minPrePitch = Infinity;
      let maxOnsetDip = 0;
      let maxOnsetPitch = -Infinity;
      let downstrokeTipDrop = 0;
      let prevTipY = null;
      let settledPalmY = 0;
      let holdDipEnd = 0;
      for (let i = 0; i <= 140; i++) {
        const t = i * dt;
        const beat = (t * bpm) / 60;
        const activeNotes = notes.filter(n => n.startBeat <= beat && n.startBeat + n.durationBeats > beat);
        const snap = inst.contactSnapshot({ isPlaying: true, currentBeat: beat, effectiveBpm: bpm, activeNotes }, song, settings);
        const rl = [], rr = [];
        mod.resolvePhysicalTwoHandNotes(snap.activeNotes, rl, rr);
        // Simulate real PianoKeyboard3D.getKeyStrikePoint (unpressed keys stay at surface; active keys dip 0.085)
        const liveKb = {
          getKeyStrikePoint(midi, out) {
            const spec = mod.getCachedKeySpec(midi);
            const yBase = spec.isBlack ? mod.WHITE_KEY_TOP_Y + mod.BLACK_KEY_HEIGHT : mod.WHITE_KEY_TOP_Y;
            const z = spec.isBlack ? mod.KEY_BACK_Z + mod.BLACK_KEY_DEPTH * 0.56 : mod.KEY_FRONT_Z - 0.34;
            const isPressed = activeNotes.some(n => n.midi === midi);
            out.set(spec.x, isPressed ? yBase - 0.085 : yBase, z);
            return out;
          },
        };
        inst.update(dt, snap, settings, liveKb, undefined, { left: rl, right: rr });
        const R = inst.rightRig;
        const tipY = R.chains[finger - 1].lastTipWorld.y;
        const secToAttack = (2.0 - beat) * 60 / bpm;
        if (secToAttack > 0.04 && secToAttack <= 0.16) {
          if (R.palmCenter.y > maxPrePalmY) maxPrePalmY = R.palmCenter.y;
          if (tipY > maxPreTipY) maxPreTipY = tipY;
          if (R.currentPitch < minPrePitch) minPrePitch = R.currentPitch;
        }
        if (beat >= 2.0 && beat <= 2.35) {
          if (R.onsetPulseY > maxOnsetDip) maxOnsetDip = R.onsetPulseY;
          if (R.onsetPulsePitch > maxOnsetPitch) maxOnsetPitch = R.onsetPulsePitch;
          if (prevTipY !== null && beat <= 2.12) {
            const drop = prevTipY - tipY;
            if (drop > downstrokeTipDrop) downstrokeTipDrop = drop;
          }
        }
        if (beat >= 3.2 && beat <= 3.5) {
          settledPalmY = R.palmCenter.y;
          holdDipEnd = R.onsetPulseY;
        }
        prevTipY = tipY;
      }

      // Pause snapping check: onset transients immediately reset and paused rig converges cleanly
      const pauseBeat = 2.05;
      const pauseActive = notes.filter(n => n.startBeat <= pauseBeat && n.startBeat + n.durationBeats > pauseBeat);
      let settled = false;
      for (let i = 0; i < 20; i++) {
        const snap = inst.contactSnapshot({ isPlaying: false, currentBeat: pauseBeat, effectiveBpm: bpm, activeNotes: pauseActive }, song, settings);
        const rl = [], rr = [];
        mod.resolvePhysicalTwoHandNotes(snap.activeNotes, rl, rr);
        inst.update(dt, snap, settings, kb, undefined, { left: rl, right: rr });
        assert.equal(inst.rightRig.onsetPulseY, 0, 'expected onsetPulseY reset on pause');
        assert.equal(inst.rightRig.onsetPulsePitch, 0, 'expected onsetPulsePitch reset on pause');
        if (inst.rightRig.lastSettled) settled = true;
      }
      assert.equal(settled, true, 'expected paused hand rig to converge cleanly');

      return {
        maxPrePalmY,
        maxPreTipY,
        minPrePitch,
        maxOnsetDip,
        maxOnsetPitch,
        downstrokeTipDrop,
        settledPalmY,
        holdDipEnd,
        palmZ: inst.rightRig.palmCenter.z,
        pausedPitch: inst.rightRig.currentPitch,
      };
    } finally {
      harness.dispose();
    }
  };

  const pp = await simulate(0.20, true);
  const ff = await simulate(1.00, true);
  assert.ok(ff.maxPrePalmY > pp.maxPrePalmY + 0.04, `expected ff pre-strike wrist lift > pp (ff=${ff.maxPrePalmY.toFixed(4)}, pp=${pp.maxPrePalmY.toFixed(4)})`);
  assert.ok(ff.minPrePitch < pp.minPrePitch - 0.01, `expected ff pre-strike -pitch lift > pp (ff=${ff.minPrePitch.toFixed(4)}, pp=${pp.minPrePitch.toFixed(4)})`);
  assert.ok(ff.maxOnsetDip > pp.maxOnsetDip * 4.0, `expected ff onset wrist dip > 4x pp (ff=${ff.maxOnsetDip.toFixed(4)}, pp=${pp.maxOnsetDip.toFixed(4)})`);
  assert.ok(ff.maxOnsetPitch > pp.maxOnsetPitch * 4.0, `expected ff onset dip pitch > 4x pp (ff=${ff.maxOnsetPitch.toFixed(4)}, pp=${pp.maxOnsetPitch.toFixed(4)})`);
  assert.ok(ff.downstrokeTipDrop > pp.downstrokeTipDrop * 1.4, `expected ff downstroke speed > pp (ff=${ff.downstrokeTipDrop.toFixed(4)}, pp=${pp.downstrokeTipDrop.toFixed(4)})`);
  assert.ok(ff.settledPalmY > pp.settledPalmY + 0.025, `expected ff arched steady palmY > pp (ff=${ff.settledPalmY.toFixed(4)}, pp=${pp.settledPalmY.toFixed(4)})`);
  assert.ok(ff.holdDipEnd < 0.002, `expected ff onset dip settled during hold, got ${ff.holdDipEnd.toFixed(5)}`);

  // On the front white apron (clear of raised black keys), ff fingertip hover lifts noticeably above pp
  const thumbPp = await simulate(0.20, true, { finger: 1, m1: 72, m2: 74 });
  const thumbFf = await simulate(1.00, true, { finger: 1, m1: 72, m2: 74 });
  assert.ok(thumbFf.maxPreTipY > thumbPp.maxPreTipY + 0.015, `expected ff front-apron hover > pp (ff=${thumbFf.maxPreTipY.toFixed(4)}, pp=${thumbPp.maxPreTipY.toFixed(4)})`);

  const offPp = await simulate(0.20, false);
  const offFf = await simulate(1.00, false);
  assert.ok(Math.abs(offPp.maxPrePalmY - offFf.maxPrePalmY) < 1e-6, 'expected neutral pre-strike lift when showDynamics=false');
  assert.ok(Math.abs(offPp.maxPreTipY - offFf.maxPreTipY) < 1e-6, 'expected neutral hover cap when showDynamics=false');
  assert.ok(Math.abs(offPp.settledPalmY - offFf.settledPalmY) < 1e-6, 'expected neutral palmY when showDynamics=false');
  assert.ok(Math.abs(offPp.palmZ - offFf.palmZ) < 1e-6, 'expected neutral palmZ when showDynamics=false');
  assert.ok(Math.abs(offPp.pausedPitch - offFf.pausedPitch) < 1e-6, 'expected neutral pitch when showDynamics=false');
  assert.equal(offFf.maxOnsetDip, 0, 'expected zero onset pulse when showDynamics=false');
});

test('Beethoven Symphony No. 5 m7/m8/m11 repeated notes stay free of lateral palm whiplash and vertical bounce at 60Hz and 165Hz', async () => {
  const score = JSON.parse(readFileSync(new URL('../public/scores/mxl-beethoven-symphony-5.json', import.meta.url), 'utf8'));
  const bpm = score.bpm || 152;
  const runAtHz = async (hz) => {
    const harness = await createNodeHandsHarness();
    try {
      const { mod, inst, kb } = harness;
      const song = { ...score, id: 'mxl-beethoven-symphony-5', bpm, notes: mod.assignRolledVoices(score.notes) };
      inst.setSong(song);
      const settings = {
        showHands: true,
        showDynamics: true,
        handMode: 'both',
        noteBadgeMode: 'none',
        solfegeSystem: 'fixed',
        playbackSpeed: 1.0,
      };
      const dt = 1 / hz;
      const ab4X = mod.getCachedKeySpec(68).x;
      let prevRx = null;
      let prevRy = null;
      let m7MaxDx = 0;
      let m7MaxDy = 0;
      let m7MaxRf2Err = 0;
      let m7MinRf2Y = Infinity;
      let m7MaxRf2Y = -Infinity;
      let m7MaxPen = 0;
      let m8MaxDx = 0;
      let m8MaxDy = 0;
      let m11MaxDx = 0;
      let m11MaxDy = 0;
      const maxT = (25.0 * 60) / bpm;
      for (let t = 0; t <= maxT; t += dt) {
        const beat = (t * bpm) / 60;
        const activeNotes = song.notes.filter(n => n.startBeat <= beat && n.startBeat + n.durationBeats > beat);
        const snap = inst.contactSnapshot({ isPlaying: true, currentBeat: beat, effectiveBpm: bpm, activeNotes }, song, settings);
        const rl = [];
        const rr = [];
        mod.resolvePhysicalTwoHandNotes(snap.activeNotes, rl, rr);
        inst.update(dt, snap, settings, kb, song.keySignature, { left: rl, right: rr });
        const L = inst.leftRig;
        const R = inst.rightRig;
        const rf2 = R.chains[1].lastTipWorld;
        if (prevRx !== null && prevRy !== null) {
          const dx = Math.abs(R.palmCenter.x - prevRx);
          const dy = Math.abs(R.palmCenter.y - prevRy);
          if (beat >= 12.40 && beat <= 14.10) {
            if (dx > m7MaxDx) m7MaxDx = dx;
            if (dy > m7MaxDy) m7MaxDy = dy;
            const hit = inst.findWorstTwoHandCollision(L, R);
            if (hit.worstPen > m7MaxPen) m7MaxPen = hit.worstPen;
          }
          if (beat >= 12.60 && beat <= 13.78) {
            const err = Math.abs(rf2.x - ab4X);
            if (err > m7MaxRf2Err) m7MaxRf2Err = err;
            if (rf2.y < m7MinRf2Y) m7MinRf2Y = rf2.y;
            if (rf2.y > m7MaxRf2Y) m7MaxRf2Y = rf2.y;
          }
          if (beat >= 14.55 && beat <= 15.80) {
            if (dx > m8MaxDx) m8MaxDx = dx;
            if (dy > m8MaxDy) m8MaxDy = dy;
          }
          if (beat >= 20.40 && beat <= 22.10) {
            if (dx > m11MaxDx) m11MaxDx = dx;
            if (dy > m11MaxDy) m11MaxDy = dy;
          }
        }
        prevRx = R.palmCenter.x;
        prevRy = R.palmCenter.y;
      }
      assert.ok(m7MaxDx <= 0.08, `${hz}Hz m7 max|dR.palmX|=${m7MaxDx.toFixed(4)} > 0.08`);
      assert.ok(m7MaxDy <= 0.035, `${hz}Hz m7 max|dR.palmY|=${m7MaxDy.toFixed(4)} > 0.035`);
      assert.ok(m7MaxRf2Err <= 0.035, `${hz}Hz m7 max|Rf2.x-Ab4.x|=${m7MaxRf2Err.toFixed(4)} > 0.035`);
      assert.ok(m7MaxRf2Y - m7MinRf2Y >= 0.06, `${hz}Hz m7 expected visible Rf2 reattack lift >= 0.06, got ${(m7MaxRf2Y - m7MinRf2Y).toFixed(4)}`);
      assert.ok(m7MaxPen <= 0.015, `${hz}Hz m7 worstTwoHandPen=${m7MaxPen.toFixed(4)} > 0.015`);
      assert.ok(m8MaxDx <= 0.06, `${hz}Hz m8 max|dR.palmX|=${m8MaxDx.toFixed(4)} > 0.06`);
      assert.ok(m8MaxDy <= 0.025, `${hz}Hz m8 max|dR.palmY|=${m8MaxDy.toFixed(4)} > 0.025`);
      assert.ok(m11MaxDx <= 0.08, `${hz}Hz m11 max|dR.palmX|=${m11MaxDx.toFixed(4)} > 0.08`);
      assert.ok(m11MaxDy <= 0.035, `${hz}Hz m11 max|dR.palmY|=${m11MaxDy.toFixed(4)} > 0.035`);
    } finally {
      harness.dispose();
    }
  };
  await runAtHz(60);
  await runAtHz(165);
});

test('ye-qu measure 52-53 LH uses natural 3-1 fourth and keeps m53 b2.75 comfortable', () => {
  const url = new URL('../public/scores/ye-qu.json', import.meta.url);
  const song = { ...JSON.parse(readFileSync(url, 'utf8')), id: 'ye-qu', bpm: 87 };
  const { leftPoses } = hands.TranslucentHands3D.computePlannedHands(song, 'both');
  for (const beat of [205.5, 206.25, 207.5]) {
    const pose = leftPoses.find(p => Math.abs(p.beat - beat) < 1e-4);
    assert.ok(pose, `missing left pose at beat ${beat}`);
    const byMidi = Object.fromEntries(pose.notes.map(n => [n.midi, n.finger]));
    assert.deepEqual(byMidi, { 48: 3, 53: 1 }, `expected natural 3-1 C3+F3 at beat ${beat}, got ${JSON.stringify(byMidi)}`);
  }
  const m53Pose = leftPoses.find(p => Math.abs(p.beat - 209.75) < 1e-4);
  assert.ok(m53Pose, 'missing left pose at beat 209.75');
  assert.deepEqual(
    Object.fromEntries(m53Pose.notes.map(n => [n.midi, n.finger])),
    m53Pose.notes.map(n => n.finger).includes(2) ? { 48: 2, 53: 1 } : { 48: 3, 53: 1 },
  );
  // Ensure even if 2-1 is held across from F2:f5+C3:f2, index finger is not pushed excessively left.
  const c3X = -2.299;
  const f3X = -1.573;
  const whitePitch = 0.242;
  const c3Note = m53Pose.notes.find(n => n.midi === 48);
  const f3Note = m53Pose.notes.find(n => n.midi === 53);
  if (c3Note.finger === 2 && f3Note.finger === 1) {
    const idxRestX = m53Pose.x + 0.95 * whitePitch;
    const dxIdxKeys = (c3X - idxRestX) / whitePitch;
    assert.ok(dxIdxKeys >= -0.95, `index finger pulled too far left at m53 b2.75: dxKeys=${dxIdxKeys.toFixed(3)}`);
    const thumbRestX = m53Pose.x + 2.55 * whitePitch;
    assert.ok((f3X - thumbRestX) / whitePitch <= 1.15, 'thumb reach exceeded');
  }
});
