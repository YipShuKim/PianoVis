import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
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
