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

test('continuous scales turn without reversing onto a weak finger or cycling thumb and index', () => {
  for (const hand of ['left', 'right']) for (const root of [48, 53, 55]) {
    const steps = [0, 2, 4, 5, 7, 9, 11];
    const up = [...steps, ...steps.map(k => k + 12), 24];
    const run = [...up, ...up.slice(0, -1).reverse()].map(k => root + k);
    const digits = planLine(run, '', 120, hand);
    assert.doesNotMatch(digits, /1212|2121/);
    for (let i = 1; i < run.length; i++) {
      const outward = (run[i] > run[i - 1]) === (hand === 'right');
      const [inner, outer] = outward ? [digits[i - 1], digits[i]] : [digits[i], digits[i - 1]];
      assert.ok(outer > inner || (outer === '1' && '234'.includes(inner)), hand + ' ' + digits);
    }
  }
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

test('a repeated dyad can stay with the free hand only when both voices clear the held key', () => {
  for (const [lower, duration, crossed, expected] of [
    [62, 1.5, false, 'right'],
    [59, 0.52, false, 'left'],
    [62, 1.5, true, 'left'],
  ]) {
    const notes = [60, 61, 64, 64, lower, 64].map((midi, i) => ({
      id: String(i), midi, hand: [0, 3, 4].includes(i) ? 'left' : 'right', velocity: 0.6,
      startBeat: i < 3 ? 0 : i < 5 ? 0.5 : 1, durationBeats: i ? 0.5 : duration, isCrossover: crossed && i === 1,
    }));
    const frame = createHandPlanner().contactSnapshot({ currentBeat: 0.51 },
      { bpm: 120, notes, pedalEvents: [] }, { handMode: 'both', showHands: true });
    const byId = id => frame.activeNotes.find(n => n.id === id);
    assert.deepEqual(['0', '3', '4'].map(id => byId(id)?.hand), ['left', 'right', expected]);
    assert.equal(new Set(frame.activeNotes.map(n => n.hand + n.finger)).size, 3);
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

test('Bubble keeps the repeated accompaniment in the left hand when the melody reattacks', () => {
  const url = new URL('../public/scores/pop-famous-gem-paomo.json', import.meta.url);
  const { notes, pickupBeats } = JSON.parse(readFileSync(url, 'utf8'));
  for (const bar of [10, 12]) {
    const beat = pickupBeats + (bar - 1) * 4 + 2;
    const phrase = notes.filter(n => n.startBeat >= beat - 1.5 && n.startBeat < beat + 1);
    const chord = phrase.filter(n => n.startBeat === beat).sort((a, b) => a.midi - b.midi);
    const accompaniment = chord.slice(0, 2).map(n => n.midi);
    for (const input of [phrase, [...phrase].sort((a, b) => a.startBeat - b.startBeat || b.midi - a.midi)]) {
      const original = structuredClone(input);
      const fixed = hands.assignRolledVoices(input);
      assert.deepEqual(input, original);
      assert.deepEqual(hands.assignRolledVoices(fixed), fixed);
      for (const at of [beat - 0.9, beat + 0.1, beat + 0.6]) {
        const left = snapshot(fixed, at, 'left').activeNotes.map(n => n.midi);
        assert.ok(accompaniment.every(midi => left.includes(midi)), 'bar ' + bar + ' at ' + at);
      }
      assert.deepEqual(snapshot(fixed, beat + 0.1, 'right').activeNotes.map(n => n.midi), [chord[2].midi]);
    }
  }
});

test('a repeated bass needs both matching keys and a separate moving melody', () => {
  const { notes } = contactStudy([
    [48, 'left', 0, 1], [53, 'left', 0, 1],
    [48, 'left', 1, 1], [53, 'right', 1, 1], [62, 'right', 1, 0.5], [64, 'right', 1.5, 0.5],
  ]);
  notes[4].velocity = 0.8;
  assert.equal(hands.assignRolledVoices(notes)[3].hand, 'left');
  for (const [index, change] of [[1, { midi: 55 }], [3, { isCrossover: true }], [3, { durationBeats: 0.5 }],
    [3, { velocity: 0.8 }], [4, { velocity: 0.6 }], [5, { startBeat: 2 }], [5, { hand: 'left', midi: 45 }]]) {
    const altered = notes.map((n, i) => i === index ? { ...n, ...change } : n);
    assert.deepEqual(hands.assignRolledVoices(altered), altered);
  }
  const crossed = { ...notes[5], id: 'crossed', midi: 65, isCrossover: true };
  for (const chord of [[notes[5], crossed], [crossed, notes[5]]]) {
    const altered = [...notes.slice(0, 5), ...chord];
    assert.deepEqual(hands.assignRolledVoices(altered), altered);
  }
});

test('assignRolledVoices leaves a chord at the end of a moving line intact in either note order', () => {
  for (const chord of [[62, 67], [67, 62]]) {
    const notes = [0, 2].flatMap(beat => [79, 59, 64, ...chord].map((midi, i) => ({
      id: beat + '-' + midi, hand: i === 1 ? 'left' : 'right', midi, velocity: 0.5,
      startBeat: beat + Math.min(i, 3) / 2, durationBeats: i ? 0.5 : 2,
    })));
    assert.deepEqual(hands.assignRolledVoices(notes), notes);
  }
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
                 export { TrajectoryPlanner } from './scene/hands/TrajectoryPlanner';
                 export { BOTH_IDLE_PALM_SEPARATION_X, DEFAULT_HAND_FINGER_SPECS } from './scene/hands/handConstants';
                 export { solveFingerIK3Joint } from './scene/hands/handIK';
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

test('reachable fingertip targets stay accurate and bend continuously across the reach table', async () => {
  const { mod, dispose } = await createNodeHandsHarness();
  try {
    for (const hand of ['left', 'right']) for (const spec of Object.values(mod.DEFAULT_HAND_FINGER_SPECS[hand])) {
      const origin = new THREE.Vector3().copy(spec.j0Aligned);
      const axis = new THREE.Vector3(Math.sin(spec.restYaw), 0, -Math.cos(spec.restYaw));
      const lo = spec.minReachable + 0.0015, hi = spec.lengths.reduce((a, b) => a + b) * 0.992;
      let bend = Infinity;
      for (let i = 0; i <= 1000; i++) {
        const target = origin.clone().addScaledVector(axis, lo + (hi - lo) * i / 1000);
        const result = mod.solveFingerIK3Joint(spec, target, true, hand === 'left' ? -1 : 1);
        assert.ok(target.distanceTo(result.tipAligned) < 2e-6);
        assert.ok(result.pipBendDeg <= bend);
        bend = result.pipBendDeg;
      }
    }
  } finally { dispose(); }
});

test('idle thumb clears the index on the black key in Debussy’s Serenade', async () => {
  const { inst, kb, dispose } = await createNodeHandsHarness();
  try {
    const song = loadPianoStudy('cls-debussy-cc-3', 136);
    const settings = { showHands: true, showDynamics: true, handMode: 'both' };
    const frame = inst.contactSnapshot({ isPlaying: true, currentBeat: 24.8751, effectiveBpm: 136 }, song, settings);
    inst.update(1 / 60, frame, settings, kb);
    assert.deepEqual(frame.activeNotes.map(n => [n.hand, n.midi, n.finger]), [['right', 70, 2]]);
    assert.equal(inst.getAuditBiomechanics().fingerCapsuleSelfIntersect, 0);
  } finally { dispose(); }
});

test('the same key after a rest leaves the finger idle, a quick repeat lifts it', async () => {
  const { inst, kb, dispose } = await createNodeHandsHarness();
  try {
    const settings = { showHands: true, showDynamics: true, handMode: 'both', noteBadgeMode: 'none' };
    for (const [start, effectiveBpm, repeat] of [[6, 120, false], [0.5, 120, true], [0.8, 60, true], [1.1, 240, false]]) {
      const notes = [0, start].map((startBeat, i) => ({
        id: String(i), midi: 67, hand: 'right', startBeat, durationBeats: 0.25, velocity: 0.75, finger: 3,
      }));
      const song = { bpm: 120, notes, pedalEvents: [], totalBeats: 7 };
      for (let i = 0; i < start * 30; i++) {
        const currentBeat = i / 30;
        const frame = inst.contactSnapshot({ isPlaying: true, currentBeat, effectiveBpm }, song, settings);
        inst.update(2 / effectiveBpm, frame, settings, kb);
        if (start === 6 && currentBeat > 0.75 && currentBeat < start - 0.56) {
          assert.ok(inst.rightRig.chains.every(c => !c.isReattacking && c.targetGlow === 0));
        }
        if (i === 12) assert.equal(inst.rightRig.chains.some(c => c.isReattacking && c.targetGlow > 0), repeat);
      }
    }
  } finally { dispose(); }
});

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
    const settings = { showHands: true, showDynamics: true, handMode: 'both', noteBadgeMode: 'finger', solfegeSystem: 'fixed', playbackSpeed: 1.0 };
    const dt = 1 / 60;
    const totalSec = (48 / 100) * 60;
    const runStabilityPass = (song, minFrames, trimHead, trimTail) => {
      inst.setSong(song);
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
            if (curSeg && curSeg.frames.length >= minFrames) segments.push(curSeg);
            curSeg = { key, frames: [] };
          }
          curSeg.frames.push({ x: rig.palmGroup.position.x, z: rig.palmGroup.position.z });
        } else {
          if (curSeg && curSeg.frames.length >= minFrames) segments.push(curSeg);
          curSeg = null;
        }
      }
      if (curSeg && curSeg.frames.length >= minFrames) segments.push(curSeg);
      assert.ok(segments.length >= 10, `expected >= 10 sustained LH segments, got ${segments.length}`);
      for (const seg of segments) {
        const inner = seg.frames.slice(trimHead, Math.max(trimHead + 1, seg.frames.length - trimTail));
        const xs = inner.map(f => f.x), zs = inner.map(f => f.z);
        assert.ok(Math.max(...xs) - Math.min(...xs) < 0.09, `LH X jitter on ${seg.key}`);
        assert.ok(Math.max(...zs) - Math.min(...zs) < 0.04, `LH Z jitter on ${seg.key}`);
        assert.ok(countReversals(xs) <= 2, `LH X reversals on ${seg.key}`);
        assert.ok(countReversals(zs) <= 2, `LH Z reversals on ${seg.key}`);
      }
    };
    const baseNotes = mod.assignRolledVoices(score.notes);
    // Dry version preserves the original >= 45-frame full-duration SUSTAIN_LOCK stability bar.
    runStabilityPass({ ...score, id: 'ost-merry-christmas-mr-lawrence', bpm: 100, notes: baseNotes, pedalEvents: [] }, 45, 15, 6);
    // Pedalled version releases wide chords naturally after a weighted dwell while staying rock-solid before release.
    runStabilityPass({ ...score, id: 'ost-merry-christmas-mr-lawrence', bpm: 100, notes: baseNotes }, 28, 8, 4);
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

test('Stage 2 TrajectoryPlanner enforces IDLE_PARK zero-drift, SUSTAIN_LOCK, SAME_KEY_REATTACK, and END_TAIL neutral hover', async () => {
  const harness = await createNodeHandsHarness();
  try {
    const { mod } = harness;
    const tp = new mod.TrajectoryPlanner();

    // 1. IDLE_PARK: Jiangnan beats 9..18 settle cleanly with zero drift
    const jScore = JSON.parse(readFileSync(new URL('../public/scores/pop-famous-jj-jiangnan.json', import.meta.url), 'utf8'));
    const jBpm = 112;
    const jSong = { ...jScore, id: 'pop-famous-jj-jiangnan', bpm: jBpm, notes: mod.assignRolledVoices(jScore.notes) };
    const jPlanned = mod.TranslucentHands3D.computePlannedHands(jSong, 'both');
    const jPlan = jPlanned.trajectoryPlan;
    const dt = 1 / 60;
    const idleXs = [];
    let st;
    for (let beat = 10.0; beat <= 11.4; beat += 0.05) {
      st = tp.sample(jPlan, 'left', beat, true, dt, st, true);
      if (st.regime === 'IDLE_PARK') idleXs.push(st.x);
    }
    assert.ok(idleXs.length >= 10, `expected IDLE_PARK samples in Jiangnan beats 10..11.4, got ${idleXs.length}`);
    assert.ok(Math.max(...idleXs) - Math.min(...idleXs) < 1e-4, `expected zero IDLE_PARK drift, got ${(Math.max(...idleXs) - Math.min(...idleXs)).toFixed(6)}`);

    // 2. SUSTAIN_LOCK: MCML m1-m4 held LH chords stay rock solid under active RH
    const mScore = JSON.parse(readFileSync(new URL('../public/scores/ost-merry-christmas-mr-lawrence.json', import.meta.url), 'utf8'));
    const mBpm = 100;
    const mSong = { ...mScore, id: 'ost-merry-christmas-mr-lawrence', bpm: mBpm, notes: mod.assignRolledVoices(mScore.notes) };
    const mPlan = mod.TranslucentHands3D.computePlannedHands(mSong, 'both').trajectoryPlan;
    let stSustain;
    const sustainXs = [];
    for (let beat = 4.5; beat <= 15.5; beat += 0.05) {
      stSustain = tp.sample(mPlan, 'left', beat, true, dt, stSustain, true);
      if (stSustain.regime === 'SUSTAIN_LOCK') sustainXs.push(stSustain.x);
    }
    assert.ok(sustainXs.length >= 10, `expected SUSTAIN_LOCK samples in MCML m1-m4`);
    // Held chord around beats 4.5..7.7 stays rock solid
    const firstHoldXs = [];
    let stHold;
    for (let beat = 4.5; beat <= 7.5; beat += 0.05) {
      stHold = tp.sample(mPlan, 'left', beat, true, dt, stHold, true);
      if (stHold.regime === 'SUSTAIN_LOCK') firstHoldXs.push(stHold.x);
    }
    if (firstHoldXs.length >= 2) {
      assert.ok(Math.max(...firstHoldXs) - Math.min(...firstHoldXs) < 1e-4, `expected zero SUSTAIN_LOCK tremor, got ${(Math.max(...firstHoldXs) - Math.min(...firstHoldXs)).toFixed(6)}`);
    }

    // 3. SAME_KEY_REATTACK: Sym5 m7 Ab4 keeps wrist (x, z, yaw) anchored while animating reattackLiftY = h*sin^2(pi*tau)
    const sScore = JSON.parse(readFileSync(new URL('../public/scores/mxl-beethoven-symphony-5.json', import.meta.url), 'utf8'));
    const sBpm = sScore.bpm || 152;
    const sSong = { ...sScore, id: 'mxl-beethoven-symphony-5', bpm: sBpm, notes: mod.assignRolledVoices(sScore.notes) };
    const sPlan = mod.TranslucentHands3D.computePlannedHands(sSong, 'both').trajectoryPlan;
    const rxArr = [], rzArr = [], ryawArr = [];
    let maxLiftY = 0;
    let stSym;
    for (let beat = 12.55; beat <= 13.75; beat += 0.01) {
      stSym = tp.sample(sPlan, 'right', beat, true, dt, stSym, true);
      if (stSym.regime === 'SAME_KEY_REATTACK') {
        rxArr.push(stSym.x);
        rzArr.push(stSym.z);
        ryawArr.push(stSym.yaw);
        if (stSym.reattackLiftY > maxLiftY) maxLiftY = stSym.reattackLiftY;
      }
    }
    assert.ok(rxArr.length >= 20, 'expected SAME_KEY_REATTACK samples in Sym5 m7');
    assert.ok(Math.max(...rxArr) - Math.min(...rxArr) < 1e-5, `expected anchored reattack X, got ${(Math.max(...rxArr) - Math.min(...rxArr)).toFixed(6)}`);
    assert.ok(Math.max(...rzArr) - Math.min(...rzArr) < 1e-5, `expected anchored reattack Z, got ${(Math.max(...rzArr) - Math.min(...rzArr)).toFixed(6)}`);
    assert.ok(Math.max(...ryawArr) - Math.min(...ryawArr) < 1e-5, `expected anchored reattack yaw`);
    assert.ok(maxLiftY >= 0.07, `expected visible sin^2 reattackLiftY >= 0.07, got ${maxLiftY.toFixed(4)}`);

    // 4. END_TAIL: transitions cleanly to neutral C-arch (pitch=0, roll=0, yaw=0) with separation >= BOTH_IDLE_PALM_SEPARATION_X
    const endBeat = mPlan.totalBeats + (1.55 * mBpm) / 60;
    const endL = tp.sample(mPlan, 'left', endBeat, true, dt, undefined, true);
    const endR = tp.sample(mPlan, 'right', endBeat, true, dt, undefined, true);
    assert.equal(endL.regime, 'END_TAIL');
    assert.equal(endR.regime, 'END_TAIL');
    assert.ok(Math.abs(endL.pitch) < 1e-5 && Math.abs(endL.roll) < 1e-5 && Math.abs(endL.yaw) < 1e-5, 'expected neutral left END_TAIL C-arch');
    assert.ok(Math.abs(endR.pitch) < 1e-5 && Math.abs(endR.roll) < 1e-5 && Math.abs(endR.yaw) < 1e-5, 'expected neutral right END_TAIL C-arch');
    assert.ok(endR.x - endL.x >= mod.BOTH_IDLE_PALM_SEPARATION_X - 1e-4, `expected END_TAIL separation >= ${mod.BOTH_IDLE_PALM_SEPARATION_X}, got ${(endR.x - endL.x).toFixed(4)}`);
  } finally {
    harness.dispose();
  }
});

test('Stage 2 TrajectoryPlanner is 60Hz/165Hz invariant, converges <=15 frames on pause, honors single-hand mode, and builds 2500 notes within budget', async () => {
  const harness = await createNodeHandsHarness();
  try {
    const { mod, inst, kb } = harness;
    const tp = new mod.TrajectoryPlanner();

    // 60Hz vs 165Hz invariance at matching beat points
    const sScore = JSON.parse(readFileSync(new URL('../public/scores/mxl-beethoven-symphony-5.json', import.meta.url), 'utf8'));
    const bpm = 120;
    const sSong = { ...sScore, id: 'sym5-hz', bpm, notes: mod.assignRolledVoices(sScore.notes) };
    const plan = mod.TranslucentHands3D.computePlannedHands(sSong, 'both').trajectoryPlan;
    const runHz = (hz) => {
      const dt = 1 / hz;
      const out = [];
      let st;
      for (let f = 0; f <= hz * 4; f++) {
        const beat = (f * dt * bpm) / 60;
        st = tp.sample(plan, 'right', beat, true, dt, st, true);
        if (f % (hz === 60 ? 6 : 33) === 0) {
          out.push({ beat: +beat.toFixed(4), x: st.x, y: st.y, z: st.z });
        }
      }
      return out;
    };
    const s60 = runHz(60);
    const s165 = runHz(165);
    let maxHzDiff = 0;
    for (const p165 of s165) {
      const p60 = s60.find(p => Math.abs(p.beat - p165.beat) < 1e-6);
      if (p60) {
        maxHzDiff = Math.max(maxHzDiff, Math.abs(p60.x - p165.x), Math.abs(p60.y - p165.y), Math.abs(p60.z - p165.z));
      }
    }
    assert.ok(maxHzDiff < 1e-5, `expected 60Hz/165Hz exact beat invariance (< 1e-5), got ${maxHzDiff}`);

    // <= 15-frame (<=0.25s) pause convergence at 60Hz from displaced state
    const pauseSong = {
      id: 'pause-test',
      bpm: 120,
      totalBeats: 4,
      pedalEvents: [],
      notes: [
        { id: 'p1', midi: 60, hand: 'right', startBeat: 0, durationBeats: 2, finger: 1, velocity: 0.7 },
        { id: 'p2', midi: 67, hand: 'right', startBeat: 0, durationBeats: 2, finger: 5, velocity: 0.7 },
      ],
    };
    inst.setSong(pauseSong);
    const settings = { showHands: true, showDynamics: true, handMode: 'both', noteBadgeMode: 'none', solfegeSystem: 'fixed', playbackSpeed: 1.0 };
    const snap = inst.contactSnapshot({ isPlaying: false, currentBeat: 0.5, effectiveBpm: 120, activeNotes: pauseSong.notes }, pauseSong, settings);
    const rl = [], rr = [];
    mod.resolvePhysicalTwoHandNotes(snap.activeNotes, rl, rr);
    let convergedAtFrame = -1;
    for (let f = 1; f <= 15; f++) {
      inst.update(1 / 60, snap, settings, kb, undefined, { left: rl, right: rr });
      if (inst.rightRig.lastSettled && inst.leftRig.lastSettled) {
        convergedAtFrame = f;
        break;
      }
    }
    assert.ok(convergedAtFrame > 0 && convergedAtFrame <= 15, `expected <= 15 frames pause convergence at 60Hz, got ${convergedAtFrame}`);

    // Single-hand handMode parity (empty phantom left hand must match far-left reference without pushing right hand)
    const rightPoses = [];
    for (let i = 0; i < 16; i++) {
      rightPoses.push({
        beat: i * 0.5,
        x: 0.1 + (i % 3) * 0.15,
        spread: 1.0,
        notes: [{ id: `r${i}`, midi: 60 + (i % 5) * 2, hand: 'right', startBeat: i * 0.5, durationBeats: 0.45, release: i * 0.5 + 0.45, finger: ((i % 5) + 1), velocity: 0.7 }],
      });
    }
    const soloPlan = tp.buildPlan([], rightPoses, 120, 8.5, []);
    const farLeftPoses = [{
      beat: 0,
      x: -5.0,
      spread: 1.0,
      notes: [{ id: 'fl0', midi: 24, hand: 'left', startBeat: 0, durationBeats: 7.95, release: 7.95, finger: 5, velocity: 0.6 }],
    }];
    const refPlan = tp.buildPlan(farLeftPoses, rightPoses, 120, 8.5, []);
    for (let b = 0; b <= 7.75; b += 0.25) {
      const stR = tp.sample(soloPlan, 'right', b, true, 1 / 60, undefined, true);
      const stRef = tp.sample(refPlan, 'right', b, true, 1 / 60, undefined, true);
      const stL = tp.sample(soloPlan, 'left', b, true, 1 / 60, undefined, true);
      assert.ok(Math.abs(stR.x - stRef.x) < 1e-6, `expected solo right mode unpushed by empty left hand at beat ${b}: ${stR.x} vs ${stRef.x}`);
      assert.ok(stR.x - stL.x >= mod.BOTH_IDLE_PALM_SEPARATION_X - 1e-4, `expected zero phantom overlap at beat ${b}`);
    }

    // Performance budget: 2,500-note two-hand score buildPlan() (best-of-5 min after warmup)
    const perfLeft = [];
    const perfRight = [];
    for (let i = 0; i < 1250; i++) {
      const beat = i * 0.25;
      perfLeft.push({
        beat,
        x: -1.8 + ((i % 4) * 0.24),
        spread: 1.0,
        notes: [{ id: `pl${i}`, midi: 48 + (i % 5) * 2, hand: 'left', startBeat: beat, durationBeats: 0.22, release: beat + 0.22, finger: 5 - (i % 5), velocity: 0.7 }],
      });
      perfRight.push({
        beat,
        x: 0.6 + ((i % 4) * 0.24),
        spread: 1.0,
        notes: [{ id: `pr${i}`, midi: 64 + (i % 5) * 2, hand: 'right', startBeat: beat, durationBeats: 0.22, release: beat + 0.22, finger: (i % 5) + 1, velocity: 0.7 }],
      });
    }
    for (let w = 0; w < 5; w++) tp.buildPlan(perfLeft, perfRight, 120, 315, []); // JIT warmup
    const times = [];
    for (let r = 0; r < 5; r++) {
      const t0 = performance.now();
      tp.buildPlan(perfLeft, perfRight, 120, 315, []);
      times.push(performance.now() - t0);
    }
    const minMs = Math.min(...times);
    const buildPlanBudgetMs = process.env.CI ? 150 : 40;
    assert.ok(
      minMs < buildPlanBudgetMs,
      `expected buildPlan() < ${buildPlanBudgetMs}ms on 2,500 notes, got min ${minMs.toFixed(2)}ms`,
    );
  } finally {
    harness.dispose();
  }
});

test('Stage 2 60Hz regression: smooth END_TAIL exit, split-release SUSTAIN_LOCK stability, white/black SAME_KEY_REATTACK Z separation, and Jiangnan m4 zero self-collision', async () => {
  const harness = await createNodeHandsHarness();
  try {
    const { mod, inst, kb } = harness;
    const settings = { showHands: true, showDynamics: true, handMode: 'both', noteBadgeMode: 'none', solfegeSystem: 'fixed', playbackSpeed: 1.0 };
    const dt = 1 / 60;

    // 1. Jiangnan END_TAIL (with barline padding totalBeats=432 after lastReleaseBeat=428) & m4 zero f1-f2 self-collision
    const jnRaw = JSON.parse(readFileSync(new URL('../public/scores/pop-famous-jj-jiangnan.json', import.meta.url), 'utf8'));
    const jnSong = { ...jnRaw, id: 'pop-famous-jj-jiangnan', bpm: 112, totalBeats: 432, notes: mod.assignRolledVoices(jnRaw.notes) };
    inst.setSong(jnSong);

    const runWindow = (song, startBeat, endBeat, onFrame, leadBeats = 2) => {
      inst.setSong(song);
      const dBeat = dt / (60 / song.bpm);
      for (let b = Math.max(0, startBeat - leadBeats); b <= endBeat; b += dBeat) {
        const activeNotes = song.notes.filter(n => n.startBeat <= b + 1e-4 && n.startBeat + Math.max(0.01, n.durationBeats) > b + 1e-4);
        const snap = inst.contactSnapshot({ isPlaying: true, currentBeat: b, effectiveBpm: song.bpm, activeNotes }, song, settings);
        inst.update(dt, snap, settings, kb);
        if (b >= startBeat - 1e-4) onFrame(b);
      }
    };

    let selfCapHits = 0;
    runWindow(jnSong, 12.0, 16.0, () => {
      const bio = inst.getAuditBiomechanics();
      if (bio.fingerCapsuleSelfIntersect > 0) selfCapHits++;
    }, 12);
    assert.equal(selfCapHits, 0, `expected Jiangnan m4 zero fingerCapsuleSelfIntersect, got ${selfCapHits}`);

    let prevLPalm = null;
    let maxTailVel3Keys = 0;
    runWindow(jnSong, 427.0, 434.0, (b) => {
      const p = inst.leftRig.palmCenter.clone();
      if (prevLPalm && b >= 427.85) {
        const v3 = p.distanceTo(prevLPalm) / (dt * mod.WHITE_KEY_PITCH);
        if (v3 > maxTailVel3Keys) maxTailVel3Keys = v3;
      }
      prevLPalm = p;
    });
    assert.ok(maxTailVel3Keys <= 15, `expected Jiangnan END_TAIL vel3Keys <= 15, got ${maxTailVel3Keys.toFixed(2)}`);

    // 2. Split-release SUSTAIN_LOCK stability (holding [69, 72, 77] then releasing 69 before final chord)
    const splitSong = {
      id: 'split-sustain-check',
      bpm: 104,
      totalBeats: 4,
      pedalEvents: [],
      notes: [
        { id: 's0', midi: 69, hand: 'right', finger: 1, velocity: 0.7, startBeat: 0.5, durationBeats: 1.25 },
        { id: 's1', midi: 72, hand: 'right', finger: 3, velocity: 0.7, startBeat: 0.5, durationBeats: 1.45 },
        { id: 's2', midi: 77, hand: 'right', finger: 5, velocity: 0.7, startBeat: 0.5, durationBeats: 1.45 },
      ],
    };
    const xs = [], zs = [];
    runWindow(splitSong, 0.85, 1.55, () => {
      xs.push(inst.rightRig.palmCenter.x);
      zs.push(inst.rightRig.palmCenter.z);
    });
    const spanX = Math.max(...xs) - Math.min(...xs);
    const spanZ = Math.max(...zs) - Math.min(...zs);
    assert.ok(spanX < 0.008 && spanZ < 0.025, `expected split-release SUSTAIN_LOCK stability, got spanX=${spanX.toFixed(4)}, spanZ=${spanZ.toFixed(4)}`);

    // 3. MCML black-chord -> all-white-chord with shared inner note (b=141..143) separates palmZ cleanly
    const mcmlRaw = JSON.parse(readFileSync(new URL('../public/scores/ost-merry-christmas-mr-lawrence.json', import.meta.url), 'utf8'));
    const mcmlSong = { ...mcmlRaw, id: 'ost-merry-christmas-mr-lawrence', bpm: 100, notes: mod.assignRolledVoices(mcmlRaw.notes) };
    let zBlack = Infinity;
    let zWhite = -Infinity;
    runWindow(mcmlSong, 141.0, 142.5, (b) => {
      if (b >= 141.2 && b <= 141.6) zBlack = Math.min(zBlack, inst.rightRig.palmCenter.z);
      if (b >= 142.1 && b <= 142.4) zWhite = Math.max(zWhite, inst.rightRig.palmCenter.z);
    });
    assert.ok(zWhite >= zBlack + 0.25 && zWhite >= 1.72, `expected MCML b=142 all-white chord to step forward from black chord (zBlack=${zBlack.toFixed(3)}, zWhite=${zWhite.toFixed(3)})`);
  } finally {
    harness.dispose();
  }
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

test('Stage 2 coordinated fixes: bare findWorstTwoHandCollision guard, 60Hz/165Hz idle tip invariance, !showHands lastSettled, SUSTAIN_LOCK trailing stability, and ppp NaN/pause guard', async () => {
  const harness = await createNodeHandsHarness();
  try {
    const { mod, inst, kb } = harness;
    const settings = { showHands: true, showDynamics: true, handMode: 'both', noteBadgeMode: 'none', solfegeSystem: 'fixed', playbackSpeed: 1.0 };

    // 1. Bare Object.create findWorstTwoHandCollision never throws when chains.length < 5
    const bareInst = Object.create(mod.TranslucentHands3D.prototype);
    const bareL = { chains: [], palmCenter: new THREE.Vector3(), currentPitch: 0, currentYaw: 0, currentRoll: 0, sign: -1, currentPalmSpreadX: 1 };
    const bareR = { chains: [], palmCenter: new THREE.Vector3(), currentPitch: 0, currentYaw: 0, currentRoll: 0, sign: 1, currentPalmSpreadX: 1 };
    const bareHit = bareInst.findWorstTwoHandCollision(bareL, bareR);
    assert.deepEqual(bareHit, { worstPen: 0, kind: 'ff', fL: -1, fR: -1 });

    // 2. 60Hz vs 165Hz idle fingertip invariance + !showHands lastSettled convergence
    const tipSong = {
      id: 'idle-tip-hz',
      bpm: 120,
      totalBeats: 4,
      pedalEvents: [],
      notes: [
        { id: 't0', midi: 64, hand: 'right', finger: 3, velocity: 0.75, startBeat: 0, durationBeats: 0.4 },
      ],
    };
    const sampleTipsAtHz = async (hz) => {
      const h2 = await createNodeHandsHarness();
      try {
        h2.inst.setSong(tipSong);
        const dt = 1 / hz;
        for (let t = 0; t <= 0.35 + 1e-6; t += dt) {
          const beat = (t * 120) / 60;
          const activeNotes = tipSong.notes.filter(n => n.startBeat <= beat && n.startBeat + n.durationBeats > beat);
          const snap = h2.inst.contactSnapshot({ isPlaying: true, currentBeat: beat, effectiveBpm: 120, activeNotes }, tipSong, settings);
          h2.inst.update(dt, snap, settings, h2.kb);
        }
        return h2.inst.rightRig.chains.map(c => c.currentTipLocal.clone());
      } finally {
        h2.dispose();
      }
    };
    const tips60 = await sampleTipsAtHz(60);
    const tips165 = await sampleTipsAtHz(165);
    let maxTipDiff = 0;
    for (let i = 0; i < 5; i++) {
      maxTipDiff = Math.max(maxTipDiff, tips60[i].distanceTo(tips165[i]));
    }
    assert.ok(maxTipDiff < 0.015, `expected 60Hz vs 165Hz idle tip invariance < 0.015, got ${maxTipDiff.toFixed(4)}`);

    // !showHands pause convergence with finger badges sets rig.lastSettled = true
    const hiddenSettings = { ...settings, showHands: false, noteBadgeMode: 'finger' };
    inst.setSong(tipSong);
    for (let f = 0; f < 15; f++) {
      const snap = inst.contactSnapshot({ isPlaying: false, currentBeat: 0.2, effectiveBpm: 120, activeNotes: tipSong.notes }, tipSong, hiddenSettings);
      inst.update(1 / 60, snap, hiddenSettings, kb);
    }
    assert.equal(inst.rightRig.lastSettled, true, 'expected loaded rightRig.lastSettled === true when showHands=false');

    // 3. SUSTAIN_LOCK trailing knot stability on Sym5 RH b=52..55.86 (holding 59+65 under moving LH)
    const symRaw = JSON.parse(readFileSync(new URL('../public/scores/mxl-beethoven-symphony-5.json', import.meta.url), 'utf8'));
    const symSong = { ...symRaw, id: 'mxl-beethoven-symphony-5', bpm: symRaw.bpm || 152, notes: mod.assignRolledVoices(symRaw.notes) };
    inst.setSong(symSong);
    const symBpm = symSong.bpm;
    const dBeatSym = (1 / 60) / (60 / symBpm);
    const symXs = [];
    for (let b = 50.0; b <= 55.86; b += dBeatSym) {
      const activeNotes = symSong.notes.filter(n => n.startBeat <= b && n.startBeat + Math.max(0.01, n.durationBeats) > b);
      const snap = inst.contactSnapshot({ isPlaying: true, currentBeat: b, effectiveBpm: symBpm, activeNotes }, symSong, settings);
      inst.update(1 / 60, snap, settings, kb);
      if (b >= 52.5 && b <= 55.7) symXs.push(inst.rightRig.palmCenter.x);
    }
    assert.ok(Math.max(...symXs) - Math.min(...symXs) < 0.004, `expected Sym5 b=52.5..55.7 RH palm stability < 0.004, got ${(Math.max(...symXs) - Math.min(...symXs)).toFixed(4)}`);

    // 4. 'ppp' dynamic marking never produces NaN expressGain/weightImpulse/currentOpacity and converges <= 15 paused frames
    for (const [id, probeBeat] of [['cls-chpn-op10-e09', 198.7], ['cls-chpn-op9-3', 613.32]]) {
      const raw = JSON.parse(readFileSync(new URL(`../public/scores/${id}.json`, import.meta.url), 'utf8'));
      const bpm = raw.bpm || 120;
      const song = { ...raw, id, bpm, notes: mod.assignRolledVoices(raw.notes) };
      inst.setSong(song);
      const activeNotes = song.notes.filter(n => n.startBeat <= probeBeat && n.startBeat + Math.max(0.01, n.durationBeats) > probeBeat);
      for (let f = 0; f < 15; f++) {
        const snap = inst.contactSnapshot({ isPlaying: false, currentBeat: probeBeat, effectiveBpm: bpm, activeNotes }, song, settings);
        inst.update(1 / 60, snap, settings, kb);
        assert.ok(Number.isFinite(inst.leftRig.palmCenter.x) && Number.isFinite(inst.leftRig.currentOpacity), `${id} leftRig produced NaN`);
        assert.ok(Number.isFinite(inst.rightRig.palmCenter.x) && Number.isFinite(inst.rightRig.currentOpacity), `${id} rightRig produced NaN`);
      }
      assert.equal(inst.leftRig.lastSettled, true, `${id} expected leftRig settled <= 15 paused frames`);
      assert.equal(inst.rightRig.lastSettled, true, `${id} expected rightRig settled <= 15 paused frames`);
    }
  } finally {
    harness.dispose();
  }
});

test('Stage 2 continuous playback: 60Hz/165Hz idle tip invariance, splay-cone release glide, cls-alb-se5 f1-f2 clearance, and strip-fingers SUSTAIN_LOCK stability', async () => {
  const harness = await createNodeHandsHarness();
  try {
    const { mod, inst, kb } = harness;
    const settings = {
      showHands: true,
      showDynamics: true,
      handMode: 'both',
      noteBadgeMode: 'none',
      solfegeSystem: 'fixed',
      playbackSpeed: 1.0,
    };

    const loadScore = (id, bpm = 100, stripFingers = false) => {
      const raw = JSON.parse(readFileSync(new URL(`../public/scores/${id}.json`, import.meta.url), 'utf8'));
      const baseNotes = stripFingers
        ? raw.notes.map(({ finger: _f, ...rest }) => rest)
        : raw.notes;
      return { ...raw, id, bpm: bpm ?? raw.bpm ?? 100, notes: mod.assignRolledVoices(baseNotes) };
    };

    // 1. 60Hz vs 165Hz idle/prep fingertip invariance on MCML (b=0..4) and Sym5 (b=11.5..16)
    const checkTipInvariance = async (song, bEnd, checkStartBeat) => {
      const sampleAtHz = async (hz) => {
        const h2 = await createNodeHandsHarness();
        try {
          h2.inst.setSong(song);
          const dt = 1 / hz;
          const dBeat = (song.bpm / 60) * dt;
          const frames = [];
          for (let b = 0; b <= bEnd + 1e-6; b += dBeat) {
            const activeNotes = song.notes.filter(n => n.startBeat <= b && n.startBeat + Math.max(0.01, n.durationBeats) > b);
            const snap = h2.inst.contactSnapshot({ isPlaying: true, currentBeat: b, effectiveBpm: song.bpm, activeNotes }, song, settings);
            h2.inst.update(dt, snap, settings, h2.kb);
            if (b >= checkStartBeat) {
              frames.push({
                b,
                left: h2.inst.leftRig.chains.map(c => c.currentTipLocal.clone()),
                right: h2.inst.rightRig.chains.map(c => c.currentTipLocal.clone()),
              });
            }
          }
          return frames;
        } finally {
          h2.dispose();
        }
      };
      const f60 = await sampleAtHz(60);
      const f165 = await sampleAtHz(165);
      let maxDiff = 0;
      for (const a of f60) {
        let best = f165[0];
        let bestDt = Math.abs(best.b - a.b);
        for (let k = 1; k < f165.length; k++) {
          const d = Math.abs(f165[k].b - a.b);
          if (d < bestDt) {
            bestDt = d;
            best = f165[k];
          }
        }
        for (let i = 0; i < 5; i++) {
          maxDiff = Math.max(maxDiff, a.left[i].distanceTo(best.left[i]), a.right[i].distanceTo(best.right[i]));
        }
      }
      assert.ok(maxDiff < 0.025, `${song.id} expected 60Hz vs 165Hz idle tip invariance < 0.025, got ${maxDiff.toFixed(4)}`);
    };

    const mcmlSong = loadScore('ost-merry-christmas-mr-lawrence', 100);
    const symSong = loadScore('mxl-beethoven-symphony-5', 152);
    await checkTipInvariance(mcmlSong, 4.0, 0.5);
    await checkTipInvariance(symSong, 16.0, 11.8);

    // 2. Measure palm travel and thumb movement independently during grip changes.
    const peakSpeeds = (song, bStop, checkRanges) => {
      inst.setSong(song);
      const dt = 1 / 60;
      const dBeat = (song.bpm / 60) * dt;
      let prevL = null;
      let prevR = null;
      const prevThumb = inst.leftRig.chains[0].lastTipWorld.clone();
      let palm = 0, thumb = 0;
      for (let b = 0; b <= bStop + 1e-6; b += dBeat) {
        const activeNotes = song.notes.filter(n => n.startBeat <= b && n.startBeat + Math.max(0.01, n.durationBeats) > b);
        const snap = inst.contactSnapshot({ isPlaying: true, currentBeat: b, effectiveBpm: song.bpm, activeNotes }, song, settings);
        inst.update(dt, snap, settings, kb);
        const inWindow = checkRanges.some(([lo, hi]) => b >= lo && b <= hi);
        if (inWindow && prevL !== null && prevR !== null) {
          const vL = Math.abs(inst.leftRig.palmCenter.x - prevL) / (dt * mod.WHITE_KEY_PITCH);
          const vR = Math.abs(inst.rightRig.palmCenter.x - prevR) / (dt * mod.WHITE_KEY_PITCH);
          palm = Math.max(palm, vL, vR);
          thumb = Math.max(thumb, prevThumb.distanceTo(inst.leftRig.chains[0].lastTipWorld) / (dt * mod.WHITE_KEY_PITCH));
        }
        prevL = inst.leftRig.palmCenter.x;
        prevR = inst.rightRig.palmCenter.x;
        prevThumb.copy(inst.leftRig.chains[0].lastTipWorld);
      }
      return { palm, thumb };
    };

    const { palm: mcmlPeak } = peakSpeeds(mcmlSong, 91.0, [[89.0, 91.0]]);
    assert.ok(mcmlPeak < 70, `MCML m23 sub-release expected palm velocity < 70 keys/s, got ${mcmlPeak.toFixed(1)}`);

    const jiangnanSong = loadScore('pop-famous-jj-jiangnan', 112);
    const { palm: jnPeak } = peakSpeeds(jiangnanSong, 131.0, [[15.5, 17.2], [129.2, 130.8]]);
    assert.ok(jnPeak < 70, `Jiangnan release/attack glide expected palm velocity < 70 keys/s, got ${jnPeak.toFixed(1)}`);

    const bubble = peakSpeeds(loadScore('pop-famous-gem-paomo', 68), 58.7, [[58.25, 58.7]]);
    assert.ok(bubble.palm < 70, `Bubble m15 palm reached ${bubble.palm.toFixed(1)} keys/s`);
    assert.ok(bubble.thumb < 70, `Bubble m15 thumb reached ${bubble.thumb.toFixed(1)} keys/s`);

    // 3. cls-alb-se5 m1-m4 and wide octave b=64 / b=108.875 clear idle black-key clip and f1-f2 self-collision
    const alb5Song = loadScore('cls-alb-se5', 132);
    inst.setSong(alb5Song);
    const dtAlb = 1 / 60;
    const dBeatAlb = (alb5Song.bpm / 60) * dtAlb;
    for (let b = 0; b <= 110.0; b += dBeatAlb) {
      const activeNotes = alb5Song.notes.filter(n => n.startBeat <= b && n.startBeat + Math.max(0.01, n.durationBeats) > b);
      const snap = inst.contactSnapshot({ isPlaying: true, currentBeat: b, effectiveBpm: alb5Song.bpm, activeNotes }, alb5Song, settings);
      inst.update(dtAlb, snap, settings, kb);
      if ((b >= 3.8 && b <= 4.4) || (b >= 63.8 && b <= 64.3) || (b >= 108.5 && b <= 109.2)) {
        const clr = inst.getAuditClearance();
        const bio = inst.getAuditBiomechanics();
        assert.equal(clr.idleTipBlackClip, 0, `cls-alb-se5 b=${b.toFixed(3)} expected 0 idleTipBlackClip`);
        if (b <= 64.3) {
          assert.equal(bio.fingerCapsuleSelfIntersect, 0, `cls-alb-se5 b=${b.toFixed(3)} expected 0 fingerCapsuleSelfIntersect`);
        }
      }
    }

    // 4. Strip-fingers SUSTAIN_LOCK trailing stability on ost-luv-letter (no phantom drift/collapse)
    const luvStripped = loadScore('ost-luv-letter', 90, true);
    const luvDry = { ...luvStripped, pedalEvents: [] };
    inst.setSong(luvDry);
    const dtLuv = 1 / 60;
    const dBeatLuv = (luvStripped.bpm / 60) * dtLuv;
    const dryHoldXs = [];
    for (let b = 0; b <= 10.0; b += dBeatLuv) {
      const activeNotes = luvDry.notes.filter(n => n.startBeat <= b && n.startBeat + Math.max(0.01, n.durationBeats) > b);
      const snap = inst.contactSnapshot({ isPlaying: true, currentBeat: b, effectiveBpm: luvDry.bpm, activeNotes }, luvDry, settings);
      inst.update(dtLuv, snap, settings, kb);
      if (b >= 4.2 && b <= 5.6) dryHoldXs.push(inst.leftRig.palmCenter.x);
    }
    assert.ok(Math.max(...dryHoldXs) - Math.min(...dryHoldXs) < 0.005, `ost-luv-letter dry stripped LH hold expected < 0.005, got ${(Math.max(...dryHoldXs) - Math.min(...dryHoldXs)).toFixed(4)}`);

    // Pedalled version stays locked during weighted dwell (4.2..4.55) then relaxes cleanly off the keys after 5.6.
    inst.setSong(luvStripped);
    const wetDwellXs = [];
    let wetReleased = false;
    for (let b = 0; b <= 10.0; b += dBeatLuv) {
      const activeNotes = luvStripped.notes.filter(n => n.startBeat <= b && n.startBeat + Math.max(0.01, n.durationBeats) > b);
      const snap = inst.contactSnapshot({ isPlaying: true, currentBeat: b, effectiveBpm: luvStripped.bpm, activeNotes }, luvStripped, settings);
      inst.update(dtLuv, snap, settings, kb);
      if (b >= 4.2 && b <= 4.55) wetDwellXs.push(inst.leftRig.palmCenter.x);
      if (b >= 5.6 && b <= 7.0 && !inst.leftRig.hasActive) wetReleased = true;
    }
    assert.ok(Math.max(...wetDwellXs) - Math.min(...wetDwellXs) < 0.005, `ost-luv-letter pedalled dwell LH hold expected < 0.005, got ${(Math.max(...wetDwellXs) - Math.min(...wetDwellXs)).toFixed(4)}`);
    assert.equal(wetReleased, true, 'ost-luv-letter pedalled LH wide chord should relax off the keys after beat 5.6');

    // 5. Spotlight 60Hz biomechanics & jump regressions (MCML, Let It Go, Luv Letter, Sym5)
    const run60HzWindow = (songId, windows, checkFrame, bpm = 100) => {
      const song = loadScore(songId, bpm);
      inst.setSong(song);
      const dt = 1 / 60;
      const dBeat = (song.bpm / 60) * dt;
      let prevLX = null;
      let prevRX = null;
      for (const [startBeat, endBeat] of windows) {
        prevLX = null;
        prevRX = null;
        const warmupStart = Math.max(0, startBeat - 1.5);
        for (let b = warmupStart; b <= endBeat; b += dBeat) {
          const activeNotes = song.notes.filter(n => n.startBeat <= b && n.startBeat + Math.max(0.01, n.durationBeats) > b);
          const snap = inst.contactSnapshot({ isPlaying: true, currentBeat: b, effectiveBpm: song.bpm, activeNotes }, song, settings);
          inst.update(dt, snap, settings, kb);
          if (b >= startBeat) {
            const bio = inst.getAuditBiomechanics();
            const velL = prevLX == null ? 0 : Math.abs(inst.leftRig.palmCenter.x - prevLX) / dt / mod.WHITE_KEY_PITCH;
            const velR = prevRX == null ? 0 : Math.abs(inst.rightRig.palmCenter.x - prevRX) / dt / mod.WHITE_KEY_PITCH;
            checkFrame(b, bio, velL, velR);
          }
          prevLX = inst.leftRig.palmCenter.x;
          prevRX = inst.rightRig.palmCenter.x;
        }
      }
    };

    run60HzWindow('wu-wang-xin-an', [[11.9, 12.2], [73.7, 74.3], [177.4, 177.7], [262.4, 262.9], [433.4, 433.7]], (b, bio, vl, vr) => {
      assert.ok(Math.max(vl, vr) <= 70, `wrist jump at ${b}: ${vl}, ${vr}`);
      assert.equal(bio.twoHandCollision, 0, `collision at ${b}`);
    }, 130);
    run60HzWindow('ost-merry-christmas-mr-lawrence', [[89.5, 90.3]], (b, bio) => {
      assert.equal(bio.fingerCapsuleSelfIntersect, 0, `MCML b=${b.toFixed(3)} selfCap=${bio.fingerCapsuleSelfIntersect}`);
    }, 100);
    run60HzWindow('ost-film-let-it-go', [[208.3, 208.9]], (b, bio) => {
      assert.equal(bio.sameKeyMultiFinger, 0, `let-it-go b=${b.toFixed(3)} sameKey=${bio.sameKeyMultiFinger}`);
      assert.equal(bio.fingerCapsuleSelfIntersect, 0, `let-it-go b=${b.toFixed(3)} selfCap=${bio.fingerCapsuleSelfIntersect}`);
    }, 141);
    run60HzWindow('ost-luv-letter', [[392.8, 393.5]], (b, bio, velL, velR) => {
      assert.equal(bio.twoHandCollision, 0, `luv-letter b=${b.toFixed(3)} twoHand=${bio.twoHandCollision}`);
      assert.equal(bio.thumbFingerIllegalCross, 0, `luv-letter b=${b.toFixed(3)} thumbCross=${bio.thumbFingerIllegalCross}`);
      assert.equal(bio.fingerCapsuleSelfIntersect, 0, `luv-letter b=${b.toFixed(3)} selfCap=${bio.fingerCapsuleSelfIntersect}`);
      assert.ok(Math.max(velL, velR) < 105, `luv-letter b=${b.toFixed(3)} palm vel too high: ${Math.max(velL, velR).toFixed(2)}`);
    }, 90);
    run60HzWindow('mxl-beethoven-symphony-5', [[288.0, 288.6], [473.8, 474.3], [524.2, 524.8]], (b, bio) => {
      assert.equal(bio.fingerCapsuleSelfIntersect, 0, `Sym5 b=${b.toFixed(3)} selfCap=${bio.fingerCapsuleSelfIntersect}`);
      assert.equal(bio.activeBlackKeySideClip, 0, `Sym5 b=${b.toFixed(3)} blackClip=${bio.activeBlackKeySideClip}`);
    }, 152);
    run60HzWindow('pop-famous-chenli-xiaoban', [[251.5, 252.6]], (b, bio) => {
      assert.equal(bio.activeBlackKeySideClip, 0, `chenli-xiaoban b=${b.toFixed(3)} blackClip=${bio.activeBlackKeySideClip}`);
      for (const tip of inst.getAuditKinematics().tips) {
        if (tip.active) assert.ok(tip.z >= -0.74 && tip.z <= 0.74, `chenli-xiaoban b=${b.toFixed(3)} tip z=${tip.z.toFixed(3)} OOB`);
      }
    }, 86);
    run60HzWindow('etude-czerny-849-25', [[19.5, 20.6]], (b, bio) => {
      assert.equal(bio.activeBlackKeySideClip, 0, `czerny-849-25 b=${b.toFixed(3)} blackClip=${bio.activeBlackKeySideClip}`);
      for (const tip of inst.getAuditKinematics().tips) {
        if (tip.active) assert.ok(tip.z >= -0.74 && tip.z <= 0.74, `czerny-849-25 b=${b.toFixed(3)} tip z=${tip.z.toFixed(3)} OOB`);
      }
    }, 138);
    {
      const adeleSong = loadScore('adele-all-i-ask', 71);
      inst.setSong(adeleSong);
      const dtA = 1 / 60;
      const dBeatA = (adeleSong.bpm / 60) * dtA;
      const lhIdleXs = [];
      for (let b = 303.0; b <= 306.0; b += dBeatA) {
        const activeNotes = adeleSong.notes.filter(n => n.startBeat <= b && n.startBeat + Math.max(0.01, n.durationBeats) > b);
        const snap = inst.contactSnapshot({ isPlaying: true, currentBeat: b, effectiveBpm: adeleSong.bpm, activeNotes }, adeleSong, settings);
        inst.update(dtA, snap, settings, kb);
        if (b >= 304.8 && b <= 306.0) lhIdleXs.push(inst.leftRig.palmCenter.x);
      }
      const adeleDrift = (Math.max(...lhIdleXs) - Math.min(...lhIdleXs)) / mod.WHITE_KEY_PITCH;
      assert.ok(adeleDrift < 0.025, `adele-all-i-ask LH pre-tail idleDrift=${adeleDrift.toFixed(4)} >= 0.025`);
    }
    run60HzWindow('beg-kangding', [[117.5, 119.5]], (b, _bio, velL, velR) => {
      assert.ok(Math.max(velL, velR) < 15, `beg-kangding END_TAIL b=${b.toFixed(3)} vel=${Math.max(velL, velR).toFixed(2)} >= 15`);
    }, 65);
  } finally {
    harness.dispose();
  }
});

test('async single-hand GLB load never throws when one rig finishes loading before the opposite rig', async () => {
  const harness = await createNodeHandsHarness();
  try {
    const { mod, kb } = harness;
    const settings = { showHands: true, showDynamics: true, handMode: 'both', noteBadgeMode: 'none', solfegeSystem: 'fixed', playbackSpeed: 1.0 };
    const song = {
      id: 'async-single-glb-test',
      bpm: 120,
      totalBeats: 8,
      pedalEvents: [],
      notes: [
        { id: 'l1', midi: 59, hand: 'left', finger: 1, velocity: 0.75, startBeat: 0, durationBeats: 2 },
        { id: 'r1', midi: 61, hand: 'right', finger: 2, velocity: 0.75, startBeat: 0, durationBeats: 2 },
        { id: 'r2', midi: 67, hand: 'right', finger: 5, velocity: 0.75, startBeat: 0, durationBeats: 2 },
      ],
    };

    for (const unloadedSide of ['left', 'right']) {
      const h2 = await createNodeHandsHarness();
      try {
        const targetRig = unloadedSide === 'left' ? h2.inst.leftRig : h2.inst.rightRig;
        targetRig.loaded = false;
        targetRig.chains.length = 0;
        h2.inst.setSong(song);
        for (let f = 0; f < 5; f++) {
          const beat = f * 0.05;
          const snap = h2.inst.contactSnapshot(
            { isPlaying: true, currentBeat: beat, effectiveBpm: 120, activeNotes: song.notes },
            song,
            settings,
          );
          h2.inst.update(1 / 60, snap, settings, kb);
        }
      } finally {
        h2.dispose();
      }
    }
  } finally {
    harness.dispose();
  }
});

test('happy-birthday m17 broken F-major octave chord holds all 4 keys (1-2-3-5) with zero drops, zero swaps, and zero NaN', () => {
  const url = new URL('../public/scores/happy-birthday.json', import.meta.url);
  const raw = JSON.parse(readFileSync(url, 'utf8'));

  for (const bpm of [104, undefined]) {
    const song = bpm === undefined
      ? { ...raw, id: 'happy-birthday', notes: hands.assignRolledVoices(raw.notes) }
      : { ...raw, id: 'happy-birthday', bpm, notes: hands.assignRolledVoices(raw.notes) };
    const { rightPoses, leftPoses } = hands.TranslucentHands3D.computePlannedHands(song, 'both');

    for (const pose of [...leftPoses, ...rightPoses]) {
      for (const n of pose.notes) {
        assert.ok(Number.isFinite(n.release), `expected finite release on ${n.id} (bpm=${bpm}), got ${n.release}`);
      }
    }

    const p501 = rightPoses.find(p => Math.abs(p.beat - 50.1) < 1e-4);
    const p5045 = rightPoses.find(p => Math.abs(p.beat - 50.45) < 1e-4);
    assert.ok(p501, `missing right pose at b=50.1 (bpm=${bpm})`);
    assert.ok(p5045, `missing right pose at b=50.45 (bpm=${bpm})`);
    assert.deepEqual(
      p501.notes.map(n => [n.midi, n.finger]),
      [[65, 1], [69, 2], [72, 3]],
      `expected F4-A4-C5 on 1-2-3 at b=50.1 (bpm=${bpm})`,
    );
    assert.deepEqual(
      p5045.notes.map(n => [n.midi, n.finger]),
      [[65, 1], [69, 2], [72, 3], [77, 5]],
      `expected F4-A4-C5-F5 held together on 1-2-3-5 at b=50.45 (bpm=${bpm})`,
    );

    const planner = createHandPlanner();
    const expectByBeat = [
      [49.5, [[65, 1]]],
      [49.8, [[65, 1], [69, 2]]],
      [50.15, [[65, 1], [69, 2], [72, 3]]],
      [50.5, [[65, 1], [69, 2], [72, 3], [77, 5]]],
      [50.65, [[65, 1], [69, 2], [72, 3], [77, 5]]],
      [51.45, [[65, 1], [69, 2], [72, 3], [77, 5]]],
    ];
    for (const [beat, expectedRh] of expectByBeat) {
      const activeNotes = song.notes.filter(n => n.startBeat <= beat && n.startBeat + n.durationBeats > beat);
      const snap = planner.contactSnapshot(
        { currentBeat: beat, activeNotes },
        song,
        { handMode: 'both', showHands: true },
      );
      const rh = snap.activeNotes
        .filter(n => n.hand === 'right')
        .sort((a, b) => a.midi - b.midi)
        .map(n => [n.midi, n.finger]);
      assert.deepEqual(rh, expectedRh, `happy-birthday m17 mismatch at b=${beat} (bpm=${bpm})`);
    }
  }
});

test('pop-famous-jj-jiangnan m16 has zero phantom b=62.875 pose, clean close-hands thumb clearance, and curved idle f3', async () => {
  const url = new URL('../public/scores/pop-famous-jj-jiangnan.json', import.meta.url);
  const raw = JSON.parse(readFileSync(url, 'utf8'));

  for (const bpm of [112, undefined]) {
    const song = bpm === undefined
      ? { ...raw, id: 'pop-famous-jj-jiangnan', notes: hands.assignRolledVoices(raw.notes) }
      : { ...raw, id: 'pop-famous-jj-jiangnan', bpm, notes: hands.assignRolledVoices(raw.notes) };
    const { leftPoses } = hands.TranslucentHands3D.computePlannedHands(song, 'both');
    const m16Left = leftPoses.filter(p => p.beat >= 62.49 && p.beat <= 63.85);
    assert.equal(
      m16Left.some(p => Math.abs(p.beat - 62.875) < 1e-3),
      false,
      `unexpected phantom LH pose at b=62.875 (bpm=${bpm})`,
    );
    assert.deepEqual(
      m16Left.map(p => [Number(p.beat.toFixed(3)), p.notes.map(n => [n.midi, n.finger])]),
      [
        [62.5, [[64, 3], [67, 1]]],
        [63, [[62, 4], [66, 2]]],
        [63.5, [[60, 3], [64, 2]]],
      ],
      `unexpected Jiangnan m16 LH pose sequence (bpm=${bpm})`,
    );
  }

  const harness = await createNodeHandsHarness();
  try {
    const { mod, inst } = harness;
    const realKb = {
      getKeyStrikePoint(midi, out) {
        const spec = mod.getCachedKeySpec(midi);
        const yBase = spec.isBlack ? mod.WHITE_KEY_TOP_Y + mod.BLACK_KEY_HEIGHT : mod.WHITE_KEY_TOP_Y;
        const blackCenterZ = mod.KEY_BACK_Z + mod.BLACK_KEY_DEPTH * 0.5;
        const z = spec.isBlack ? blackCenterZ + 0.24 : mod.KEY_FRONT_Z - 0.34;
        out.set(spec.x, yBase - 0.085, z);
        return out;
      },
    };
    const song = { ...raw, id: 'pop-famous-jj-jiangnan', bpm: 112, notes: mod.assignRolledVoices(raw.notes) };
    const settings = { showHands: true, showDynamics: true, handMode: 'both', noteBadgeMode: 'finger', solfegeSystem: 'fixed', playbackSpeed: 1.0 };
    inst.setSong(song);

    const assertM16Posture = (mode, beat) => {
      const L = inst.leftRig;
      const R = inst.rightRig;
      const lThumb = L.chains[0];
      const rThumb = R.chains[0];
      assert.ok(rThumb.lastTipWorld.x - lThumb.lastTipWorld.x > -0.01, `${mode} b=${beat}: thumbs crossed`);
      assert.ok(rThumb.lastTipWorld.y <= 0.65 && rThumb.lastTheta0Deg <= 36, `${mode} b=${beat}: RH idle thumb lifted too high (y=${rThumb.lastTipWorld.y.toFixed(3)}, th0=${rThumb.lastTheta0Deg.toFixed(1)}°)`);
      for (const [rig, other, side] of [[L, R, 'L'], [R, L, 'R']]) {
        const t1 = rig.chains[0];
        if (!t1.isActive) {
          for (const oc of other.chains) {
            if (!oc.isActive) continue;
            const d3d = t1.lastTipWorld.distanceTo(oc.lastTipWorld);
            assert.ok(d3d >= 0.30, `${mode} b=${beat}: ${side} idle thumb too close to opposite active f${oc.finger} (d=${d3d.toFixed(3)})`);
          }
        }
      }
      const clr = inst.getAuditClearance();
      assert.equal(clr.idleTipWhiteClip, 0, `${mode} b=${beat}: idleTipWhiteClip`);
      assert.equal(clr.idleTipBlackClip, 0, `${mode} b=${beat}: idleTipBlackClip`);
      assert.equal(clr.idleJointClip, 0, `${mode} b=${beat}: idleJointClip`);
      if (beat >= 63.05 && beat <= 63.35) {
        const lf3 = L.chains[2];
        const totalL = lf3.lengths[0] + lf3.lengths[1] + lf3.lengths[2];
        const reachRatio = lf3.currentTipLocal.distanceTo(lf3.restPosAligned[0]) / totalL;
        assert.ok(lf3.lastPipBendDeg >= 24, `${mode} b=${beat}: LH idle f3 too straight PIP=${lf3.lastPipBendDeg.toFixed(1)}°`);
        assert.ok(reachRatio <= 0.90, `${mode} b=${beat}: LH idle f3 reachRatio=${reachRatio.toFixed(3)} > 0.90`);
        assert.ok(!(lf3.lastPipBendDeg > 58 && lf3.lastTheta2Deg < -65), `${mode} b=${beat}: LH idle f3 clawed`);
        assert.ok(lf3.lastTipWorld.z >= mod.KEY_BACK_Z + 0.02, `${mode} b=${beat}: LH idle f3 poked behind KEY_BACK_Z (z=${lf3.lastTipWorld.z.toFixed(3)})`);
      }
    };

    // Paused checks at m16 beat 3 and beat 4
    for (const beat of [62.65, 63.15]) {
      const activeNotes = song.notes.filter(n => n.startBeat <= beat && n.startBeat + n.durationBeats > beat);
      const snap = inst.contactSnapshot({ isPlaying: false, currentBeat: beat, effectiveBpm: 112, activeNotes }, song, settings);
      for (let i = 0; i < 30; i++) inst.update(1 / 60, snap, settings, realKb, song.keySignature);
      assertM16Posture('paused', beat);
    }

    // Playing check across m16 (b=60..63.6)
    const dt = 1 / 60;
    const dBeat = (112 / 60) * dt;
    let checkedPlay3 = false;
    let checkedPlay4 = false;
    for (let b = 60.0; b <= 63.6; b += dBeat) {
      const activeNotes = song.notes.filter(n => n.startBeat <= b && n.startBeat + n.durationBeats > b);
      const snap = inst.contactSnapshot({ isPlaying: true, currentBeat: b, effectiveBpm: 112, activeNotes }, song, settings);
      inst.update(dt, snap, settings, realKb, song.keySignature);
      if (!checkedPlay3 && b >= 62.64) { checkedPlay3 = true; assertM16Posture('playing', 62.64); }
      if (!checkedPlay4 && b >= 63.14) { checkedPlay4 = true; assertM16Posture('playing', 63.14); }
    }
    assert.ok(checkedPlay3 && checkedPlay4, 'expected playing m16 beats to be checked');
  } finally {
    harness.dispose();
  }
});

test('idle non-thumb fingers keep natural C-arch curvature (PIP >= 24°, reach <= 0.90*L, zero clawing) on A6@f4 -> C6 and white-key solo notes', async () => {
  const harness = await createNodeHandsHarness();
  try {
    const { mod, inst } = harness;
    const realKb = {
      getKeyStrikePoint(midi, out) {
        const spec = mod.getCachedKeySpec(midi);
        const yBase = spec.isBlack ? mod.WHITE_KEY_TOP_Y + mod.BLACK_KEY_HEIGHT : mod.WHITE_KEY_TOP_Y;
        const blackCenterZ = mod.KEY_BACK_Z + mod.BLACK_KEY_DEPTH * 0.5;
        const z = spec.isBlack ? blackCenterZ + 0.24 : mod.KEY_FRONT_Z - 0.34;
        out.set(spec.x, yBase - 0.085, z);
        return out;
      },
    };
    const settings = { showHands: true, showDynamics: true, handMode: 'both', noteBadgeMode: 'finger', solfegeSystem: 'fixed', playbackSpeed: 1.0 };

    const checkNaturalIdleArch = (label, rig) => {
      for (let fi = 1; fi < 5; fi++) {
        const ch = rig.chains[fi];
        if (ch.isActive) continue;
        const totalL = ch.lengths[0] + ch.lengths[1] + ch.lengths[2];
        const reachRatio = ch.currentTipLocal.distanceTo(ch.restPosAligned[0]) / totalL;
        assert.ok(
          ch.lastPipBendDeg >= 24,
          `${label} f${ch.finger}: expected natural PIP >= 24°, got ${ch.lastPipBendDeg.toFixed(1)}°`,
        );
        assert.ok(
          reachRatio <= 0.90,
          `${label} f${ch.finger}: expected curved reach <= 0.90*L, got ${reachRatio.toFixed(3)}*L`,
        );
        assert.ok(
          !(ch.lastPipBendDeg > 58 && ch.lastTheta2Deg < -65),
          `${label} f${ch.finger}: clawed idle finger (PIP=${ch.lastPipBendDeg.toFixed(1)}°, th2=${ch.lastTheta2Deg.toFixed(1)}°)`,
        );
      }
    };

    // 1. Catalog song `pop-famous-jj-buwei-shui` m4 (`A6@f4 -> C6` at b=12.5..13.5)
    const buweiRaw = JSON.parse(readFileSync(new URL('../public/scores/pop-famous-jj-buwei-shui.json', import.meta.url), 'utf8'));
    const buweiSong = { ...buweiRaw, id: 'pop-famous-jj-buwei-shui', bpm: 72, notes: mod.assignRolledVoices(buweiRaw.notes) };
    inst.setSong(buweiSong);
    for (const beat of [12.55, 12.65, 12.85]) {
      const activeNotes = buweiSong.notes.filter(n => n.startBeat <= beat && n.startBeat + n.durationBeats > beat);
      const snap = inst.contactSnapshot({ isPlaying: false, currentBeat: beat, effectiveBpm: 72, activeNotes }, buweiSong, settings);
      for (let i = 0; i < 30; i++) inst.update(1 / 60, snap, settings, realKb, buweiSong.keySignature);
      assert.ok(inst.rightRig.activeNotes.some(n => n.midi === 93 && n.finger === 4), `expected A6@f4 active at b=${beat}`);
      checkNaturalIdleArch(`buwei-shui b=${beat} RH`, inst.rightRig);
      checkNaturalIdleArch(`buwei-shui b=${beat} LH`, inst.leftRig);
      const clr = inst.getAuditClearance();
      assert.equal(clr.idleTipWhiteClip, 0);
      assert.equal(clr.idleTipBlackClip, 0);
      assert.equal(clr.idleJointClip, 0);
    }

    // 2. White-key solo notes across all 5 fingers (f1..f5)
    for (const [finger, midi] of [[1, 60], [2, 64], [3, 67], [4, 69], [5, 72]]) {
      const soloSong = {
        id: `white-solo-f${finger}`,
        bpm: 96,
        totalBeats: 4,
        pedalEvents: [],
        notes: [
          { id: 's0', hand: 'right', midi, finger, startBeat: 0, durationBeats: 2, velocity: 0.72 },
        ],
      };
      inst.setSong(soloSong);
      const snap = inst.contactSnapshot(
        { isPlaying: false, currentBeat: 0.5, effectiveBpm: 96, activeNotes: soloSong.notes },
        soloSong,
        settings,
      );
      for (let i = 0; i < 30; i++) inst.update(1 / 60, snap, settings, realKb);
      checkNaturalIdleArch(`white-solo f${finger} RH`, inst.rightRig);
      const clr = inst.getAuditClearance();
      assert.equal(clr.idleTipWhiteClip, 0);
      assert.equal(clr.idleTipBlackClip, 0);
      assert.equal(clr.idleJointClip, 0);
    }
  } finally {
    harness.dispose();
  }
});

test('Mariage dAmour opening LH eliminates white-to-black Z teleport and Bb3<->D3 Z-sawing at 60Hz and 165Hz', async () => {
  const harness = await createNodeHandsHarness();
  try {
    const { mod, inst } = harness;
    const kb = {
      getKeyStrikePoint(midi, out) {
        const spec = mod.getCachedKeySpec(midi);
        const yBase = spec.isBlack ? mod.WHITE_KEY_TOP_Y + mod.BLACK_KEY_HEIGHT : mod.WHITE_KEY_TOP_Y;
        const z = spec.isBlack ? mod.KEY_BACK_Z + mod.BLACK_KEY_DEPTH * 0.56 : mod.KEY_FRONT_Z - 0.34;
        out.set(spec.x, yBase - 0.085, z);
        return out;
      },
    };
    const settings = { showHands: true, showDynamics: true, handMode: 'both', noteBadgeMode: 'none', solfegeSystem: 'fixed', playbackSpeed: 1.0 };
    const raw = JSON.parse(readFileSync(new URL('../public/scores/mxl-mariage-damour.json', import.meta.url), 'utf8'));
    const notes = raw.notes
      .map((n, i) => ({
        id: n.id ?? `mariage-${i}`,
        midi: n.midi,
        startBeat: n.startBeat,
        durationBeats: n.durationBeats > 0 ? n.durationBeats : 0.05,
        velocity: n.velocity ?? 0.72,
        hand: n.hand ?? (n.midi >= 60 ? 'right' : 'left'),
        finger: n.finger,
      }))
      .sort((a, b) => a.startBeat - b.startBeat || a.midi - b.midi);
    const song = {
      id: 'mxl-mariage-damour',
      bpm: 72,
      totalBeats: raw.totalBeats,
      notes: mod.assignRolledVoices(notes),
      pedalEvents: raw.pedalEvents || [],
      dynamics: raw.dynamics || [],
      keySignature: { tonic: 'G', mode: 'minor', sharps: -2 },
    };

    const run = (hz, maxSec) => {
      inst.setSong(song);
      const secPerBeat = 60 / song.bpm;
      const dt = 1 / hz;
      const preSnap = inst.contactSnapshot(
        { isPlaying: false, currentBeat: -0.5 / secPerBeat, effectiveBpm: song.bpm, activeNotes: [] },
        song,
        settings,
      );
      for (let w = 0; w < 20; w++) inst.update(1 / 60, preSnap, settings, kb, song.keySignature);
      let prevZ = null;
      let maxVz = 0;
      let zSpikes15 = 0;
      let zMin = Infinity;
      let zMax = -Infinity;
      let bioDef = 0;
      let clrDef = 0;
      for (let t = 0; t <= maxSec + 1e-9; t += dt) {
        const beat = t / secPerBeat;
        const activeNotes = song.notes.filter(
          n => n.startBeat <= beat + 1e-6 && n.startBeat + Math.max(0.01, n.durationBeats) > beat + 1e-6,
        );
        const snap = inst.contactSnapshot(
          { isPlaying: true, currentBeat: beat, effectiveBpm: song.bpm, activeNotes },
          song,
          settings,
        );
        inst.update(dt, snap, settings, kb, song.keySignature);
        const z = inst.leftRig.palmCenter.z;
        if (prevZ !== null) {
          const vz = Math.abs(z - prevZ) / dt;
          if (vz > maxVz) maxVz = vz;
          if (vz > 15) zSpikes15++;
        }
        if (beat >= 1.0 && beat <= 3.0) {
          if (z < zMin) zMin = z;
          if (z > zMax) zMax = z;
        }
        const bio = inst.getAuditBiomechanics();
        const clr = inst.getAuditClearance();
        bioDef += bio.activeBlackKeySideClip + bio.fingerCapsuleSelfIntersect + bio.twoHandCollision;
        clrDef += clr.palmUndersideClip + clr.activeDeepClip;
        prevZ = z;
      }
      return { maxVz, zSpikes15, zSpan: zMax - zMin, bioDef, clrDef };
    };

    const r60Short = run(60, 3.5);
    const r165Short = run(165, 3.5);
    const r60Long = run(60, 25.0);

    assert.ok(r60Short.maxVz <= 10.5, `60Hz 0~3.5s maxVz=${r60Short.maxVz.toFixed(2)} m/s`);
    assert.ok(r165Short.maxVz <= 10.5, `165Hz 0~3.5s maxVz=${r165Short.maxVz.toFixed(2)} m/s`);
    assert.ok(r60Long.maxVz <= 14.0, `60Hz 0~25s maxVz=${r60Long.maxVz.toFixed(2)} m/s`);
    assert.equal(r60Long.zSpikes15, 0, `expected zero Z spikes >15 m/s in 0~25s, got ${r60Long.zSpikes15}`);
    assert.ok(r60Short.zSpan <= 0.05, `60Hz beat 1..3 palmZ span=${r60Short.zSpan.toFixed(3)} m`);
    assert.ok(r165Short.zSpan <= 0.05, `165Hz beat 1..3 palmZ span=${r165Short.zSpan.toFixed(3)} m`);
    assert.equal(r60Short.bioDef + r165Short.bioDef + r60Long.bioDef, 0, 'unexpected biomech defect');
    assert.equal(r60Short.clrDef + r165Short.clrDef + r60Long.clrDef, 0, 'unexpected clearance defect');
  } finally {
    harness.dispose();
  }
});

test('Sandwiched white note across opposite-hand sub-knots and solo pinky white-to-black stay smooth at 165Hz', async () => {
  const harness = await createNodeHandsHarness();
  try {
    const { mod, inst } = harness;
    const kb = {
      getKeyStrikePoint(midi, out) {
        const spec = mod.getCachedKeySpec(midi);
        const yBase = spec.isBlack ? mod.WHITE_KEY_TOP_Y + mod.BLACK_KEY_HEIGHT : mod.WHITE_KEY_TOP_Y;
        const z = spec.isBlack ? mod.KEY_BACK_Z + mod.BLACK_KEY_DEPTH * 0.56 : mod.KEY_FRONT_Z - 0.34;
        out.set(spec.x, yBase - 0.085, z);
        return out;
      },
    };
    const settings = { showHands: true, showDynamics: true, handMode: 'both', noteBadgeMode: 'none', solfegeSystem: 'fixed', playbackSpeed: 1.0 };

    const checkPhrase = (label, notes) => {
      const song = {
        id: label,
        bpm: 72,
        totalBeats: 4,
        notes: mod.assignRolledVoices(notes),
        pedalEvents: [],
        dynamics: [],
        keySignature: { tonic: 'G', mode: 'minor', sharps: -2 },
      };
      inst.setSong(song);
      const secPerBeat = 60 / song.bpm;
      const dt = 1 / 165;
      const preSnap = inst.contactSnapshot(
        { isPlaying: false, currentBeat: -0.5 / secPerBeat, effectiveBpm: song.bpm, activeNotes: [] },
        song,
        settings,
      );
      for (let w = 0; w < 20; w++) inst.update(1 / 60, preSnap, settings, kb, song.keySignature);
      let prevZ = null;
      let maxVz = 0;
      let blackClip = 0;
      for (let t = 0; t <= 2.4; t += dt) {
        const beat = t / secPerBeat;
        const activeNotes = song.notes.filter(
          n => n.startBeat <= beat + 1e-6 && n.startBeat + Math.max(0.01, n.durationBeats) > beat + 1e-6,
        );
        const snap = inst.contactSnapshot(
          { isPlaying: true, currentBeat: beat, effectiveBpm: song.bpm, activeNotes },
          song,
          settings,
        );
        inst.update(dt, snap, settings, kb, song.keySignature);
        const z = inst.leftRig.palmCenter.z;
        if (prevZ !== null) {
          const vz = Math.abs(z - prevZ) / dt;
          if (vz > maxVz) maxVz = vz;
        }
        blackClip += inst.getAuditBiomechanics().activeBlackKeySideClip;
        prevZ = z;
      }
      assert.ok(maxVz <= 13.0, `${label}: 165Hz maxVz=${maxVz.toFixed(2)} m/s`);
      assert.equal(blackClip, 0, `${label}: expected zero activeBlackKeySideClip, got ${blackClip}`);
    };

    // (a) Sandwiched D3(5) between Bb3(1) chords, split by concurrent RH eighth-note onset & release
    checkPhrase('sandwiched-opposite-hand-split', [
      { id: 'l-lead0', hand: 'left', midi: 43, finger: 5, startBeat: 0.0, durationBeats: 0.5, velocity: 0.72 },
      { id: 'l-lead1', hand: 'left', midi: 50, finger: 3, startBeat: 0.5, durationBeats: 0.5, velocity: 0.72 },
      { id: 'l0', hand: 'left', midi: 58, finger: 1, startBeat: 1.0, durationBeats: 0.5, velocity: 0.72 },
      { id: 'l1', hand: 'left', midi: 50, finger: 5, startBeat: 1.5, durationBeats: 0.5, velocity: 0.72 },
      { id: 'l2', hand: 'left', midi: 58, finger: 1, startBeat: 2.0, durationBeats: 0.5, velocity: 0.72 },
      { id: 'r0', hand: 'right', midi: 79, finger: 3, startBeat: 1.75, durationBeats: 0.23, velocity: 0.72 },
    ]);

    // (b) Solo pinky white->black transition after an octave dyad
    checkPhrase('solo-pinky-white-to-black', [
      { id: 'p0', hand: 'left', midi: 43, finger: 5, startBeat: 0.0, durationBeats: 0.5, velocity: 0.72 },
      { id: 'p1', hand: 'left', midi: 55, finger: 1, startBeat: 0.0, durationBeats: 0.5, velocity: 0.72 },
      { id: 'p2', hand: 'left', midi: 50, finger: 5, startBeat: 0.5, durationBeats: 0.5, velocity: 0.72 },
      { id: 'p3', hand: 'left', midi: 58, finger: 1, startBeat: 1.0, durationBeats: 0.5, velocity: 0.72 },
    ]);
  } finally {
    harness.dispose();
  }
});

test('only continuous held chord buildups can reserve the thumb for the final attack', () => {
  const chord = () => [1, 2, 3, 4, 5].map(size => ({
    beat: (size - 1) / 4,
    notes: Array.from({ length: size }, (_, i) => ({
      id: String(i), midi: 48 + i * 3, finger: 5 - i, startBeat: i / 4, durationBeats: 2 - i / 4, release: 2,
    })),
  }));
  const reserved = poses => hands.reservesThumbForHeldChord(poses, 3);
  assert.equal(reserved(chord()), true);
  assert.equal(reserved(chord().slice(0, 4)), false);
  for (const disrupt of [
    p => { p[4].notes[3].finger = 3; },
    p => { p[4].notes[3].id = 'reattack'; },
    p => { p[4].notes[4].finger = 2; },
    p => { p[4].notes[4].midi++; },
    p => { p[4].notes.forEach(n => { n.release = 1.01; }); },
    p => { p[4].beat = p[4].notes[4].startBeat = 1.5; },
  ]) {
    const poses = chord();
    disrupt(poses);
    assert.equal(reserved(poses), false);
  }
});

test('interlocking octaves clear both hands while retaining all four contacts', async () => {
  const { inst, kb, mod, dispose } = await createNodeHandsHarness();
  try {
    const id = 'etude-pd-scarlatti-k307', currentBeat = 124;
    const score = JSON.parse(readFileSync(new URL(`../public/scores/${id}.json`, import.meta.url), 'utf8'));
    const song = { ...score, id, bpm: 156, notes: mod.assignRolledVoices(score.notes) };
    const settings = { showHands: true, showDynamics: true, handMode: 'both', noteBadgeMode: 'none', solfegeSystem: 'fixed', playbackSpeed: 1 };
    const activeNotes = song.notes.filter(n => n.startBeat <= currentBeat && n.startBeat + n.durationBeats > currentBeat);
    inst.setSong(song);
    const rigs = [inst.leftRig, inst.rightRig];
    const fingers = rig => rig.chains.filter(c => c.isActive).map(c => c.lastActiveMidi).sort((a, b) => a - b);
    const expected = rigs.map(rig => activeNotes.filter(n => n.hand === rig.hand).map(n => n.midi).sort((a, b) => a - b));
    for (let frame = 0; frame < 8; frame++) {
      const beat = currentBeat + frame * song.bpm / 3600;
      const snap = inst.contactSnapshot({ isPlaying: true, currentBeat: beat, effectiveBpm: song.bpm, activeNotes }, song, settings);
      inst.update(1 / 60, snap, settings, kb);
      assert.deepEqual(rigs.map(fingers), expected);
      assert.ok(inst.findWorstTwoHandCollision(...rigs).worstPen <= 0.006, `frame ${frame}`);
    }
  } finally {
    dispose();
  }
});

function loadPianoStudy(id, bpm) {
  const raw = JSON.parse(readFileSync(new URL('../public/scores/' + id + '.json', import.meta.url), 'utf8'));
  const notes = hands.assignRolledVoices(raw.notes);
  assert.deepEqual(hands.assignRolledVoices(notes), notes);
  return { ...raw, id, bpm, notes };
}

test('held bass, moving melody, nearby black keys and pedal tails follow the same physical contacts', () => {
  for (const [id, bpm, beats, hand, fingers, stripPedal] of [
    ['ost-luv-letter', 90, [4.6, 6.25, 6.72, 7.5], 'left', '5321', true],
    ['ost-kiss-the-rain', 58, [8.9, 9.45, 10.3], 'right', '135', false],
    ['mod-spider-at-midnight', 144, [90.22, 90.7, 91.2], 'left', '31', false],
    ['wu-wang-xin-an', 130, [26.18, 26.37], 'left', '41', false],
  ]) {
    const rawSong = loadPianoStudy(id, bpm);
    const song = stripPedal ? { ...rawSong, pedalEvents: [] } : rawSong;
    const original = structuredClone(song);
    const planner = createHandPlanner();
    let held;
    for (const currentBeat of [...beats, beats[0]]) {
      const activeNotes = song.notes.filter(n => n.startBeat <= currentBeat && n.startBeat + n.durationBeats > currentBeat);
      const frame = planner.contactSnapshot({ currentBeat, activeNotes }, song, { handMode: 'both', showHands: true });
      const pressed = frame.activeNotes.filter(n => n.hand === hand);
      assert.equal(pressed.map(n => n.finger).join(''), fingers, id);
      const fixed = pressed.filter(n => n.durationBeats >= 1.5).map(n => [n.id, n.finger]);
      held ??= fixed;
      assert.deepEqual(fixed, held);
      const bars = frame.displaySong.notes.filter(n => n.startBeat <= currentBeat && n.startBeat + n.durationBeats > currentBeat);
      assert.deepEqual(bars.map(n => n.id).sort(), frame.activeNotes.map(n => n.id).sort());
      if (id === 'wu-wang-xin-an') {
        assert.equal(activeNotes.filter(n => n.hand === hand).length, 6);
        assert.equal(frame.activeNotes.length, 3);
      } else {
        assert.deepEqual(activeNotes.map(n => n.id).sort(), frame.activeNotes.map(n => n.id).sort());
      }
    }
    const hidden = planner.contactSnapshot({ currentBeat: beats[0], activeNotes: [] }, song, { handMode: 'both', showHands: false });
    assert.deepEqual(hidden.displaySong.notes.map(n => n.durationBeats), song.notes.map(n => n.durationBeats));
    assert.deepEqual(song, original);
  }

  // Pedalled ost-luv-letter holds '5321' at beat 4.6, then naturally releases LH under the barline pedal while preserving 4-beat written durations.
  const luvWet = loadPianoStudy('ost-luv-letter', 90);
  const wetPlanner = createHandPlanner();
  for (const currentBeat of [4.6, 6.25, 6.72, 7.5]) {
    const activeNotes = luvWet.notes.filter(n => n.startBeat <= currentBeat && n.startBeat + n.durationBeats > currentBeat);
    const frame = wetPlanner.contactSnapshot({ currentBeat, activeNotes }, luvWet, { handMode: 'both', showHands: true });
    const pressed = frame.activeNotes.filter(n => n.hand === 'left');
    const bars = frame.displaySong.notes.filter(n => n.startBeat <= currentBeat && n.startBeat + n.durationBeats > currentBeat);
    assert.deepEqual(bars.map(n => n.id).sort(), frame.activeNotes.map(n => n.id).sort());
    if (currentBeat === 4.6) {
      assert.equal(pressed.map(n => n.finger).join(''), '5321');
    } else {
      assert.equal(pressed.length, 0, `expected LH pedal release at beat ${currentBeat}`);
    }
  }
  const wetHidden = wetPlanner.contactSnapshot({ currentBeat: 4.6, activeNotes: [] }, luvWet, { handMode: 'both', showHands: false });
  assert.deepEqual(wetHidden.displaySong.notes.map(n => n.durationBeats), luvWet.notes.map(n => n.durationBeats));
});

test('a repeated inner key in a wide dyad stays with its previous hand on the first pass', () => {
  const song = loadPianoStudy('cls-bach-wtc2-f24', 72);
  const planner = createHandPlanner();
  const handsAt = currentBeat => planner.contactSnapshot({ currentBeat }, song, { handMode: 'both', showHands: true })
    .activeNotes.map(n => [n.hand, n.id]);
  const before = handsAt(43.6), after = handsAt(43.8);
  assert.deepEqual(before.map(n => n[0]), ['left', 'left', 'right']);
  assert.deepEqual(after, [before[1], ['left', song.notes.find(n => n.startBeat === 43.75).id], before[2]]);
  const first = hands.TranslucentHands3D.computePlannedHands(song, 'both');
  const second = hands.TranslucentHands3D.computePlannedHands(first.displaySong, 'both');
  for (const beat of [57, 58.5, 60.5]) {
    const pair = song.notes.filter(n => n.startBeat === beat).sort((a, b) => a.midi - b.midi);
    assert.equal(pair.length, 2);
    assert.ok(pair[1].midi - pair[0].midi > hands.MAX_HAND_SPAN_SEMITONES);
    for (const plan of [first, second]) {
      for (const [poses, note] of [[plan.leftPoses, pair[0]], [plan.rightPoses, pair[1]]]) {
        assert.ok(poses.some(p => p.beat === beat && p.notes.some(n => n.id === note.id)));
      }
    }
  }
});

test('a short pedal bridge keeps the bar until the finger releases in two-hand mode', () => {
  const song = loadPianoStudy('wu-wang-xin-an', 130);
  const planner = createHandPlanner(), currentBeat = 49.99;
  for (const handMode of ['both', 'right']) {
    const frame = planner.contactSnapshot({ currentBeat }, song, { handMode, showHands: true });
    const bars = frame.displaySong.notes.filter(n => n.hand === 'right' && n.startBeat <= currentBeat && n.startBeat + n.durationBeats > currentBeat);
    assert.equal(frame.activeNotes.length, handMode === 'both' ? 1 : 0);
    assert.deepEqual(bars.map(n => n.id), frame.activeNotes.map(n => n.id));
  }
});

test('a lasting octave can share a finger position, but a pedal, short overlap or ninth requires release', () => {
  for (const hand of ['left', 'right']) {
    const raw = roll([48, 55, 60], hand).map((n, i) => ({ ...n, startBeat: i === 2 ? 1 : 0, durationBeats: i === 2 ? 0.5 : 2 }));
    function count(notes, pedal = false) {
      const a = [], b = [];
      hands.resolvePhysicalTwoHandNotes(notes, a, b, pedal);
      return (hand === 'left' ? a : b).length;
    }
    assert.equal(count(raw), 3);
    assert.equal(count(raw, true), 1);
    assert.equal(count(raw.map((n, i) => i === 2 ? { ...n, midi: 62 } : n)), 1);
    assert.equal(count(raw.map((n, i) => i < 2 ? { ...n, durationBeats: 1.05 } : n)), 1);
  }
});

test('a reachable octave keeps the old voice across a lift and waits for a late pedal catch', () => {
  for (const hand of ['left', 'right']) {
    const notes = roll([48, 60], hand).map((n, i) => ({ ...n, startBeat: i, durationBeats: i ? 0.75 : 2 }));
    const plan = pedalEvents => hands.TranslucentHands3D.computePlannedHands({ bpm: 120, notes, pedalEvents }, 'both')[hand + 'Poses'];
    for (const tail of [[], [{ startBeat: 1.3, endBeat: 3 }]]) {
      const [first, next] = plan([{ startBeat: 0, endBeat: 1.25 }, ...tail]);
      assert.equal(first.notes[0].release, 2);
      assert.equal(next.notes.find(n => n.id === '0').release, 2);
    }
    const [first, next] = plan([{ startBeat: 0.98, endBeat: 2 }]);
    assert.ok(first.notes[0].release >= 0.98 && first.notes[0].release <= 1);
    assert.deepEqual(next.notes.map(n => n.id), ['1']);
    notes.push({ ...notes[1], id: '2', midi: 62, startBeat: 1.25, durationBeats: 0.5 });
    const [leaving, arrival] = plan([{ startBeat: 0.98, endBeat: 1.5 }]);
    assert.equal(leaving.notes[0].release, 0.98);
    assert.deepEqual(arrival.notes.map(n => n.id), ['1']);
  }
});

test('a pedalled long bass releases into idle without shortening playback or the written score', () => {
  for (const hand of ['left', 'right']) {
    const song = contactStudy([[48, hand, 0, 4, 3], [50, hand, 7, 1, 2]]);
    Object.assign(song, { bpm: 120, totalBeats: 8, pedalEvents: [{ startBeat: 0, endBeat: 4 }] });
    const original = structuredClone(song), planner = createHandPlanner();
    const settings = { handMode: 'both', showHands: true };
    assert.ok(planner.contactSnapshot({ currentBeat: 0.5 }, song, settings).activeNotes.length);
    const frame = planner.contactSnapshot({ currentBeat: 3 }, song, settings);
    const pose = planner[hand + 'Rig'].poses[0];
    assert.equal(pose.pedalRelaxed, true);
    assert.ok(pose.notes[0].release >= 1.5 && pose.notes[0].release <= 2);
    assert.equal(frame.activeNotes.length, 0);
    const planned = hands.TranslucentHands3D.computePlannedHands(song, 'both');
    assert.equal(planned.displaySong.notes[0].durationBeats, 4);
    assert.equal(frame.displaySong.notes[0].durationBeats, pose.notes[0].release);
    assert.ok(planned.trajectoryPlan[hand].segments.some(s => s.regime === 'IDLE_PARK' && s.endBeat > 3));
    assert.equal(planner.contactSnapshot({ currentBeat: 0.5 }, song, settings).activeNotes.length, 1);
    assert.deepEqual(song, original);
  }
});

test('pedalled final chords relax their wrist before the written ending at both refresh rates', async () => {
  const harness = await createNodeHandsHarness();
  try {
    const { mod } = harness, tp = new mod.TrajectoryPlanner();
    for (const hand of ['left', 'right']) for (const bpm of [60, 120, 180]) {
      const song = contactStudy([48, 55, 60].map(m => [m, hand, 0, 8]));
      Object.assign(song, { bpm, totalBeats: 8, pedalEvents: [{ startBeat: 0, endBeat: 8 }] });
      const planned = mod.TranslucentHands3D.computePlannedHands(song, 'both');
      const release = planned[hand + 'Poses'][0].notes[0].release;
      assert.ok(release * 60 / bpm >= 0.44 - 1e-6 && release * 60 / bpm <= 0.58 + 1e-6);
      for (const hz of [60, 165]) {
        let state, before;
        for (let t = 0; t < 1.8; t += 1 / hz) {
          state = tp.sample(planned.trajectoryPlan, hand, t * bpm / 60, true, 1 / hz, state, true);
          if (t < 0.3) before = state.y;
        }
        assert.equal(state.regime, 'IDLE_PARK');
        assert.equal(state.activeNotes.length, 0);
        assert.ok(state.y > before + 0.04, 'the wrist must rise before the written ending');
        assert.ok(state.spreadX < 1.08, 'the octave grip must relax');
      }
    }
  } finally { harness.dispose(); }
});

test('a wide rolled chord finishes every attack before a unified pedal release', () => {
  for (const hand of ['left', 'right']) {
    const notes = roll([48, 55, 60], hand).map((n, i) => ({ ...n, startBeat: i * 0.08, durationBeats: 6 - i * 0.08 }));
    const song = { notes, bpm: 120, totalBeats: 8, pedalEvents: [{ startBeat: 0, endBeat: 6 }] };
    const plan = hands.TranslucentHands3D.computePlannedHands(song, 'both');
    const poses = plan[hand + 'Poses'], last = poses.at(-1);
    assert.equal(last.notes.length, 3);
    assert.equal(last.pedalRelaxed, true);
    assert.equal(new Set(last.notes.map(n => n.release)).size, 1);
    assert.ok(last.notes[0].release >= 0.16 + 0.44 * 2 - 1e-6);
    assert.ok(last.notes[0].release < 3);
    assert.ok(poses.slice(0, -1).every(p => !p.pedalRelaxed));
  }
});

test('Luv Letter wide chords release naturally across barline pedal breaths', () => {
  const song = loadPianoStudy('ost-luv-letter', 90);
  const plan = hands.TranslucentHands3D.computePlannedHands(song, 'both');
  for (const beat of [0, 2, 4, 8, 10, 12, 16, 18, 20]) {
    const pose = plan.leftPoses.find(p => Math.abs(p.beat - beat) < 1e-6);
    assert.ok(pose, `missing left pose at beat ${beat}`);
    assert.equal(pose.pedalRelaxed, true, `expected pedalRelaxed at beat ${beat}`);
    const writtenEnd = Math.max(...pose.notes.map(n => n.startBeat + n.durationBeats));
    for (const n of pose.notes) {
      assert.ok(n.release < writtenEnd - 0.15, `expected early release at beat ${beat}`);
    }
  }
  assert.ok(
    plan.trajectoryPlan.left.segments.some(s => s.regime === 'IDLE_PARK' && s.startBeat >= 0.5 && s.endBeat <= 8),
    'expected visible IDLE_PARK relaxation inside the opening bars',
  );
});

test('a pedal-covered leap gets a continuous flight longer than the old transfer window', () => {
  for (const hand of ['left', 'right']) {
    const song = contactStudy([[48, hand, 0, 2], [72, hand, 2, 0.5]]);
    Object.assign(song, { bpm: 120, totalBeats: 3, pedalEvents: [{ startBeat: 0, endBeat: 2.5 }] });
    const plan = hands.TranslucentHands3D.computePlannedHands(song, 'both');
    const [from, to] = plan[hand + 'Poses'];
    assert.equal(from.pedalRelaxed, true);
    const flightSec = (to.beat - from.notes[0].release) * 0.5;
    assert.ok(flightSec >= 0.34 && flightSec <= 0.65);
    assert.ok(from.travel * 0.5 > 0.235);
    assert.ok(plan.trajectoryPlan[hand].segments.some(s => s.regime === 'ACTIVE_TRANSITION' && s.startBeat >= from.notes[0].release - 1e-6));
    assert.ok(!plan.trajectoryPlan[hand].segments.some(s => s.regime === 'IDLE_PARK' && s.startBeat < to.beat));
  }
});

test('natural pedal release requires one uninterrupted tail and a reliable late catch', () => {
  const notes = roll([48, 55, 60]).map(n => ({ ...n, startBeat: 0, durationBeats: 4 }));
  for (const pedalEvents of [[], [{ startBeat: 0, endBeat: 2 }],
    [{ startBeat: 0, endBeat: 2 }, { startBeat: 2.05, endBeat: 3.9 }],
    [{ startBeat: 3.9, endBeat: 5 }]]) {
    const { leftPoses } = hands.TranslucentHands3D.computePlannedHands({ notes, bpm: 120, totalBeats: 4, pedalEvents }, 'both');
    assert.ok(leftPoses[0].notes.every(n => n.release === 4));
    assert.equal(leftPoses[0].pedalRelaxed, undefined);
  }
  for (const bpm of [60, 120, 180]) {
    const pedalEvents = [{ startBeat: 2.5, endBeat: 4 }];
    const { leftPoses } = hands.TranslucentHands3D.computePlannedHands({ notes, bpm, totalBeats: 4, pedalEvents }, 'both');
    assert.equal(leftPoses[0].pedalRelaxed, true);
    for (const n of leftPoses[0].notes) assert.ok(n.release >= 2.5 + 0.04 * bpm / 60 - 1e-6 && n.release < 4);
  }
});

test('short connected melodies and repeated grips do not gain pedal-induced bobbing', () => {
  for (const hand of ['left', 'right']) for (const step of [0.25, 0.5, 1]) {
    const song = contactStudy([60, 62, 64, 65, 64, 62].map((m, i) => [m, hand, i * step, step]));
    song.bpm = 60;
    const dry = hands.TranslucentHands3D.computePlannedHands(song, 'both');
    const wet = hands.TranslucentHands3D.computePlannedHands({ ...song, pedalEvents: [{ startBeat: 0, endBeat: 8 }] }, 'both');
    assert.deepEqual(wet[hand + 'Poses'], dry[hand + 'Poses']);
  }
  const song = contactStudy([0, 1, 2].flatMap(beat => [48, 55, 60].map(m => [m, 'left', beat, 0.9])));
  song.pedalEvents = [{ startBeat: 0, endBeat: 4 }];
  const { leftPoses } = hands.TranslucentHands3D.computePlannedHands(song, 'both');
  assert.ok(leftPoses.every(p => !p.pedalRelaxed));
});

test('a late pedal does not take away travel time when the same finger moves an octave', () => {
  const song = loadPianoStudy('cls-grieg-spring', 162);
  const { rightPoses } = hands.TranslucentHands3D.computePlannedHands(song, 'both');
  const [from, to] = rightPoses.filter(p => p.beat === 466.75 || p.beat === 467).map(p => p.notes[0]);
  assert.equal(Math.abs(to.midi - from.midi), 12);
  assert.ok(from.finger !== to.finger || from.release < to.startBeat);
});

test('Raindrop Prelude keeps the melody on the key and waterfall through a pedal change', () => {
  const song = loadPianoStudy('cls-chpn-p15', 78);
  const planner = createHandPlanner();
  const held = song.notes.find(n => n.hand === 'right' && n.startBeat === 12 && n.durationBeats === 1.5);
  for (const currentBeat of [13.1, 13.5, 13.25]) {
    const frame = planner.contactSnapshot({ currentBeat }, song, { handMode: 'both', showHands: true });
    assert.equal(frame.activeNotes.some(n => n.id === held.id), currentBeat < 13.5);
    assert.equal(frame.displaySong.notes.find(n => n.id === held.id).durationBeats, 1.5);
  }
});

test('a repeated octave note only releases early with continuous pedal coverage', () => {
  const song = loadPianoStudy('pop-famous-gem-paomo', 68);
  const held = song.notes.find(n => n.hand === 'left' && n.startBeat === 57.5 && n.durationBeats > 1);
  for (const [pedalEvents, covered] of [[song.pedalEvents, true], [[], false],
    [[{ startBeat: 57.5, endBeat: 58.75 }], false], [[{ startBeat: 58.5, endBeat: 59.5 }], false]]) {
    const { leftPoses } = hands.TranslucentHands3D.computePlannedHands({ ...song, pedalEvents }, 'both');
    const first = leftPoses.find(p => p.beat === held.startBeat).notes.find(n => n.id === held.id);
    const next = leftPoses.find(p => p.beat === 58.5).notes;
    assert.equal(first.finger, 1);
    assert.ok(first.release > 58.25);
    assert.equal(first.release < 58.5, covered);
    assert.equal(next.some(n => n.id === held.id), !covered);
    assert.ok(next.some(n => n.startBeat === 58.5 && n.finger === 1));
  }
});

test('pedal assistance preserves the anchor of the next grip and avoids an immediate finger swap', () => {
  // A rapid turn does not leave enough time for a separate wrist transfer.
  const fast = loadPianoStudy('pop-famous-queen-bohemian', 73);
  const plan = hands.TranslucentHands3D.computePlannedHands(fast, 'both');
  assert.ok(plan.rightPoses.find(p => p.beat === 264.625).notes.some(n => n.startBeat < 264.625));

  for (const [id, bpm, hand, beat] of [
    ['pop-famous-lironghao-laoban', 67, 'right', 44.5],
    ['beg-swallow', 81, 'left', 53],
  ]) {
    const song = loadPianoStudy(id, bpm);
    const plan = hands.TranslucentHands3D.computePlannedHands(song, 'both');
    const grip = plan[hand + 'Poses'].find(p => p.beat === beat).notes;
    assert.equal(grip.length, 3, id);
    assert.ok(grip.some(n => n.startBeat < beat && n.finger === (hand === 'left' ? 5 : 1)), id);
  }
  const song = loadPianoStudy('mod-einaudi-le-onde', 112);
  const { rightPoses } = hands.TranslucentHands3D.computePlannedHands(song, 'both');
  const attacks = rightPoses.filter(p => p.beat > 429.16 && p.beat < 429.24);
  assert.equal(attacks.length, 1);
  assert.equal(attacks[0].notes.length, 2);
});

test('a wide simultaneous bass grip retains the largest reachable low chord', () => {
  const s = loadPianoStudy('wu-wang-xin-an', 130);
  const frame = createHandPlanner().contactSnapshot({ currentBeat: 24.25 }, s, { handMode: 'both', showHands: true });
  const low = frame.activeNotes.filter(n => n.hand === 'left');
  assert.equal(low.length, 4);
  assert.equal(new Set(low.map(n => n.finger)).size, 4);
  assert.equal(low[0].midi, Math.min(...s.notes.filter(n => n.startBeat === 24).map(n => n.midi)));
});

// Test the deformed surfaces, independently of the finger capsules used
// by the solver. A screen-space overlap alone is not a collision.
function handSurface(mesh) {
  mesh.skeleton.update();
  const vertices = Array.from({ length: mesh.geometry.attributes.position.count },
    (_, i) => mesh.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(mesh.matrixWorld));
  return { vertices, index: mesh.geometry.index.array, box: new THREE.Box3().setFromPoints(vertices) };
}

function surfacesIntersect(a, b) {
  if (!a.box.intersectsBox(b.box)) return false;
  const edges = (s, other) => {
    const parts = [];
    for (let i = 0; i < s.index.length; i += 3) {
      const tri = [0, 1, 2].map(k => s.vertices[s.index[i + k]]);
      const box = new THREE.Box3().setFromPoints(tri);
      if (box.intersectsBox(other.box)) parts.push({ tri, box });
    }
    return parts;
  };
  const ray = new THREE.Ray(), hit = new THREE.Vector3();
  const crosses = (tri, target) => tri.some((p, i) => {
    ray.origin.copy(p);
    ray.direction.subVectors(tri[(i + 1) % 3], p);
    const length = ray.direction.length();
    ray.direction.normalize();
    return ray.intersectTriangle(...target, false, hit) && hit.distanceTo(p) <= length;
  });
  const left = edges(a, b), right = edges(b, a);
  return left.some(x => right.some(y => x.box.intersectsBox(y.box) && (crosses(x.tri, y.tri) || crosses(y.tri, x.tri))));
}

test('skinned hand surfaces stay separate through a close pass and a held chord', async () => {
  const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
  const harness = await createNodeHandsHarness();
  try {
    const { mod } = harness;
    const inst = new mod.TranslucentHands3D(), kb = new mod.PianoKeyboard3D();
    const meshes = [];
    for (const rig of [inst.leftRig, inst.rightRig]) {
      const buf = readFileSync(new URL('../public/models/hands/' + rig.hand + '.glb', import.meta.url));
      const gltf = await new GLTFLoader().parseAsync(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), '');
      inst.setupRigFromGLTF(rig, gltf.scene);
      meshes.push(rig.armature.getObjectByName('HandGlass_' + rig.hand));
    }
    const settings = { mode: 'waterfall', showHands: true, handMode: 'both', noteBadgeMode: 'none',
      playbackSpeed: 1, showDynamics: true, keyLabelMode: 'none', solfegeSystem: 'fixed' };
    for (const [id, bpm, fps, start, count] of [
      ['mod-spider-at-midnight', 144, 60, 22.2, 10],
      ['ost-luv-letter', 90, 240, 262.15, 13],
      ['wu-wang-xin-an', 130, 60, 21.2, 13],
      ['wu-wang-xin-an', 130, 60, 24, 22],
      ['wu-wang-xin-an', 130, 60, 50.8, 8],
      ['wu-wang-xin-an', 130, 60, 121.1, 16],
      ['wu-wang-xin-an', 130, 60, 163.65, 5],
    ]) {
      const song = loadPianoStudy(id, bpm);
      for (let i = -fps * 0.75; i < count; i++) {
        const currentSec = start + i / fps, currentBeat = currentSec * bpm / 60;
        const snap = inst.contactSnapshot({ currentBeat, currentSec, effectiveBpm: bpm, isPlaying: true }, song, settings);
        const resolved = { left: [], right: [] };
        mod.resolvePhysicalTwoHandNotes(snap.activeNotes, resolved.left, resolved.right);
        kb.update(1 / fps, snap.activeNotes, [], false, settings, resolved);
        inst.update(1 / fps, snap, settings, kb, undefined, resolved);
        if (i < 0) continue;
        inst.group.updateMatrixWorld(true);
        assert.ok(!surfacesIntersect(...meshes.map(handSurface)), id + ' at ' + currentSec);
      }
    }
  } finally {
    harness.dispose();
  }
});
