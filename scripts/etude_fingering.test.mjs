import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createHandPlanner, hands } from './hand_planner.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const readNotes = id => JSON.parse(readFileSync(root + 'public/scores/' + id + '.json')).notes;

// C. L. Hanon, The Virtuoso Pianist, Schirmer vol. 925, nos. 2–31.
// Right up, left up, right down, left down. The two hands exchange figures
// only where the notation warrants it. Repeat counts follow the abridged scores.
const figures = {
  2: ['12543432', '53123234', '52123234', '13543432'],
  3: ['12543234', '53123432', '52123432', '13543234'],
  4: ['12125432', '54531234', '54521234', '12135432'],
  5: ['15453423', '51213243', '12132435', '54534231'],
  6: ['15453525', '51213141', '51213141', '15453525'],
  7: ['13243543', '53423134', '53423134', '13243543'],
  8: ['12453423', '54213243', '54213243', '12453423'],
  9: ['12324354', '54342312', '54342312', '12324354'],
  10: ['15432323', '51234343', '51234343', '15432323'],
  11: ['12545434', '53121232', '52121232', '13545434'],
  12: ['51321231', '15345435', '15345435', '51321231'],
  13: ['31425345', '35241321', '35243134', '31423532'],
  14: ['12434354', '54232313', '54232313', '12434354'],
  15: ['12132435', '53423121', '53423121', '12132435'],
  16: ['13235434', '53431232', '52321232', '13235434'],
  17: ['12435434', '54231232', '53231231', '12435435'],
  18: ['12435423', '54231243', '54231243', '12435423'],
  19: ['15345324', '51321342', '51321342', '15345324'],
  20: ['12454342', '54212324', '54213231', '12453435'],
  21: ['1232123454345432', '5434543212321234', '5434543212321234', '1232123454345432'],
  22: ['1323123453435432', '5343543213231234', '5343543213231234', '1323123453435432'],
  23: ['1232123215432343', '5434543451234323', '5434543451234323', '1232123215432343'],
  24: ['3231323132315342', '3435343534351324', '3545354535451324', '3121312131215342'],
  25: ['1231234234543543', '5435432432123134', '5435432432132134', '1231234234534543'],
  26: ['3453234212315454', '3213432454351212', '5345423431232121', '1321243235434545'],
  27: ['3423123454545432', '3243543212121234', '5453543212121234', '1213123454545432'],
  28: ['1323132315453423', '5343534351213243', '5343534351213243', '1323132315453423'],
  29: ['1213232434354545', '5453434232312121', '5453434232313434', '1213232434354343'],
  30: ['1212121354545453', '5454545312121213', '5454545312121213', '1212121354545453'],
  31: ['154535251515', '512131415151', '512131415151', '154535251515'],
};

// Last attacks of the ascent or descent that differ from the sequence.
const endings = {
  6: ['1', '5', '3', '3'],
  9: ['', '', '2323', '4343'],
  12: ['4', '2', '', ''],
  15: ['34', '32', '32', '34'],
  17: ['2', '4', '', ''],
  20: ['', '', '2', '4'],
  21: ['', '', '2', '4'],
  22: ['', '', '432', '234'],
  26: ['', '', '32', '34'],
  29: ['3434', '3232', '', ''],
  31: ['', '', '2', '4'],
};

function sequence(number, hand) {
  const count = number <= 10 || number === 31 ? 14 : number === 20 ? 8 : 7;
  const half = index => {
    const tail = endings[number]?.[index] || '';
    const body = figures[number][index].repeat(count);
    return body.slice(0, body.length - tail.length) + tail;
  };
  const chord = hand === 0 ? '15' : '51';
  const turn = number === 31 ? chord[0] : '';
  // Here no. 17 closes a step above B in the local score.
  const last = number === 17 ? '24'[hand] : chord[0];
  return half(hand) + turn + half(hand + 2) + ([20,31].includes(number) ? chord : last);
}

const reverse = s => [...s].reverse().join('');
const roundTrip = s => s + reverse(s);

// Nos. 39 and 41 contain twelve major keys, each with a repeated summit.
// Each row gives the opening digit, the repeating group and the summit.
function majorKeys(number, hand) {
  const common = number === 39 ? ['123123415', '543213211'] : ['12315', '54211'];
  const variants = number === 39 ? {
    5: ['123412314', common[1]],
    10: ['212312344', '321432133'],
    3: ['212341233', '321432133'],
    8: ['241231233', '321432133'],
    1: ['231234122', '321432133'],
    6: ['234123122', '432132144'],
    11: [common[0], '432143211'],
  } : {
    10: ['21244', '32133'],
    3: ['21244', '31422'],
    8: ['21244', '31422'],
    1: ['21244', '21422'],
    6: [common[0], '53211'],
    11: [common[0], '53211'],
    4: [common[0], '53211'],
    9: [common[0], '53211'],
    2: [common[0], '53211'],
  };
  return [0,5,10,3,8,1,6,11,4,9,2,7].map(key => {
    const row = (variants[key] ?? common)[hand];
    const cycle = row.slice(1,-1);
    const ascent = row[0] + cycle.repeat(4).slice(0,-1) + row.at(-1);
    // The opening A-flat uses 2–3, the inner octaves use 3–4.
    return roundTrip(number === 39 && key === 8 && !hand ? '23' + ascent.slice(2) : ascent);
  }).join('');
}

function laterStudies(number, hand, notes) {
  const left = hand === 1;
  switch (number) {
    case 39:
    case 41: return majorKeys(number, hand);
    case 40: {
      const cycle = left ? '131321313132' : '231312313131';
      return notes.map(({ midi }, i) => {
        const j = i % 98;
        const c = midi % 12 === 0;
        if (left && c && (j === 0 || j === 97)) return '4';
        if (!left && c && (j === 0 || j === 97)) return '1';
        if (!left && c && (j === 48 || j === 49)) return '5';
        if (!left && midi % 12 === 11 && (j === 47 || j === 50)) return '4';
        return cycle[midi % 12];
      }).join('');
    }
    case 42:
    case 43: {
      const seventh = left ? '54321234' + '5432143214321' + '23412341234'
        : '12345432' + '1234123412345' + '43214321432';
      const coda = number === 42 ? (left ? '123412345' : '543214321')
        : (left ? '543214321234123454321234123454325321' : '12341234543214321234543214321234125');
      return seventh.repeat(7) + coda;
    }
    case 44: return '321'.repeat(148) + '2';
    case 45: return ['12','23','34','45','13','24'].map(pair =>
      (left ? reverse(pair) : pair).repeat(16) + (left ? pair : reverse(pair)).repeat(16)
    ).join('') + (left ? '5' : '1');
    case 46: return (left ? ['54','34','32','12','32','34'] : ['12','32','34','54','34','32'])
      .map(pair => pair.repeat(8)).join('');
    case 47: return '4321'.repeat(96) + '2';
    case 50: {
      // The local extract starts directly with the scale, then minor thirds.
      const diatonic = left ? '534231' : '132435';
      const chromatic = left ? '423153423142314231534231' : '132435243513241324132435';
      // The descent skips the summit, ending on C followed by D.
      const descending = (left ? '425331' : '241335').repeat(7) + (left ? '425342' : '241324');
      return diatonic.repeat(8) + descending
        + chromatic.repeat(3) + chromatic.slice(0,2) + chromatic.repeat(3).match(/../g).reverse().join('');
    }
    case 51: return (left ? '51' : '15').repeat(128);
    case 53:
      // Schirmer, no. 53, footnote 1: use the fourth finger on black keys.
      return notes.map(({ midi }, i) => {
        if (i % 2 === hand) return '1';
        return [1,3,6,8,10].includes(midi % 12) ? '4' : '5';
      }).join('');
    default: throw new Error('Unknown study ' + number);
  }
}

const studies = [...Object.keys(figures).map(Number),39,40,41,42,43,44,45,46,47,50,51,53];
for (const number of studies) {
  test('Hanon ' + number + ' – both hands including turns and cadence', () => {
    const notes = readNotes('etude-hanon-' + number);
    for (const [index, hand] of ['right','left'].entries()) {
      const part = notes.filter(n => n.hand === hand);
      const expected = number <= 31 ? sequence(number, index) : laterStudies(number, index, part);
      assert.equal(part.length, expected.length);
      for (const [i, n] of part.entries()) {
        assert.equal(n.finger, Number(expected[i]), hand + ' at beat ' + n.startBeat + ', pitch ' + n.midi);
      }
    }
  });
}

// Only explicitly printed digits, checked against pitch, beat and hand.
// Format: hand, startBeat, stepBeats, MIDI, digits. '?' means no printed digit.
// C. F. Peters #2721, plate 8033, ca. 1895. IMSLP #81208, pp. 24, 25, 41, 42, 58.
// G. Schirmer #925, plate 15538, ca. 1900. IMSLP #91547, pp. 8, 72, 78.
// The lower line in Beyer 55 m. 6 differs in pitch after its first note.
// Compare only common material rather than treating it as an alternate fingering.
const printedExamples = [
  ['beyer-101-12',100,['r',0,1,[72,74,76,77,79],'12345'],['l',0,4,[60,67],'51']],
  ['beyer-101-13',100,['r',0,4,[72,79],'15'],['l',0,1,[60,62,64,65,67],'54321']],
  ['beyer-101-16',100,['r',0,1,[72,76,74,77,76,72,74],'1324312']],
  ['beyer-101-17',112,['l',0,1,[64,67],'31']],
  ['beyer-101-54',88,['r',0,0,[72],'1'],['l',.5,.5,[60,64,67],'531'],['l',2.5,.5,[59,62,67],'531'],['l',10.5,.5,[55,60,64],'521'],['r',14,.5,[72,84,72],'151']],
  ['beyer-101-55',100,['l',0,.5,[60,67,64,67],'5131'],['l',12,.5,[55,62,59,62],'5131'],['l',20,.5,[55],'5'],['l',24,2,[55,67],'51'],['l',32,.5,[60,69,65,69],'5121']],
  ['beyer-101-83',108,['r',0,.5,[64,60,62,64,65],'31??1'],['l',4,.5,[52,48,50,52,53,55,57],'35????3'],['r',28,.5,[84,79,83,81,79,77,76,74],'52432132']],
  ['hanon-7',90,...['r','l'].map((h,k)=>[h,0,.25,[48,52,50,53,52,55,53,52,50,53,52,55,53,57,55,53].map(n=>n-12*k),['13243543','53423134'][k].repeat(2)])],
  ['hanon-44',96,...['r','l'].map((h,k)=>[h,0,1/3,Array(12).fill(48-12*k),'321'.repeat(4)])],
  ['hanon-47',92,...['r','l'].map((h,k)=>[h,0,.25,Array(8).fill(48-12*k),'4321'.repeat(2)])],
];

for (const [slug, bpm, ...examples] of printedExamples) {
  test('Printed fingering with and without stored digits – ' + slug, () => {
    const id = 'etude-' + slug;
    const score = JSON.parse(readFileSync(root + 'public/scores/' + id + '.json'));
    for (const blind of [true, false]) {
      const input = blind ? score.notes.map(({ finger, ...n }) => n) : score.notes;
      const notes = hands.assignRolledVoices(input);
      const result = hands.TranslucentHands3D.computePlannedHands({ ...score, notes, id, bpm }, 'both');
      for (const [hand, beat, step, pitches, digits] of examples) {
        const poses = hand === 'r' ? result.rightPoses : result.leftPoses;
        for (const [i, midi] of pitches.entries()) {
          if (digits[i] === '?') continue;
          const start = beat + i * step;
          const n = result.displaySong.notes.find(n => Math.abs(n.startBeat - start) < .001 && n.midi === midi && n.hand[0] === hand);
          const pose = poses.find(p => Math.abs(p.beat - start) < .001);
          const where = [id, blind ? 'blind' : 'marked', hand, start, midi].join(' ');
          assert.equal(n?.finger, Number(digits[i]), where);
          assert.equal(pose?.notes.find(c => c.id === n.id)?.finger, n.finger, where + ' contact');
        }
      }
    }
  });
}

test('wide voice recovery respects key order, marked crossings and playable single attacks', () => {
  const notes = [[72, 0, 2], [60, 0, 1], [64, 0, 1], [64, 1, 1], [60, 1, 1], [50, 3, 1]]
    .map(([midi, startBeat, durationBeats], i) => ({
      id: String(i), midi, startBeat, durationBeats, velocity: 0.7, hand: i === 5 ? 'left' : 'right',
    }));
  assert.deepEqual(hands.assignRolledVoices(notes).map(n => n.hand), ['right', 'left', 'left', 'left', 'left', 'left']);
  const crossed = notes.map((n, i) => i === 3 ? { ...n, isCrossover: true } : n);
  assert.deepEqual(hands.assignRolledVoices(crossed), crossed);
  const single = [notes[0], { ...notes[1], midi: 59 }, notes[5]];
  assert.deepEqual(hands.assignRolledVoices(single), single);
});

test('Beyer sustained voices survive later strikes on both staves', () => {
  for (const [num, bpm] of [[62, 90], [81, 108], [83, 108], [98, 132], [100, 132], [101, 100], [105, 132], [106, 132]]) {
    const id = 'etude-beyer-101-' + num;
    const source = readNotes(id), notes = hands.assignRolledVoices(source);
    assert.deepEqual(hands.assignRolledVoices(notes), notes);
    if (num === 105) {
      const reversed = hands.assignRolledVoices([...source].reverse().sort((a, b) => a.startBeat - b.startBeat));
      for (const part of [notes, reversed]) for (const beat of [14, 15, 17]) {
        const chord = part.filter(n => n.startBeat === beat && n.durationBeats > 0.8);
        assert.deepEqual(chord.map(n => n.hand), ['left', 'left']);
      }
    }
    const planner = createHandPlanner(), song = { id, bpm, notes };
    for (const startBeat of new Set(source.map(n => n.startBeat))) {
      const long = source.filter(n => n.durationBeats >= 0.8 && n.startBeat + 0.05 < startBeat &&
        n.startBeat + n.durationBeats > startBeat + 0.15);
      if (!long.length) continue;
      const frame = planner.contactSnapshot({ currentBeat: startBeat + 0.006 }, song, { handMode: 'both', showHands: true });
      const expected = long.concat(source.filter(n => n.startBeat === startBeat));
      for (const n of expected) assert.ok(frame.activeNotes.some(m => m.id === n.id), id + ' lost a contact at ' + startBeat);
    }
  }
});

// A 30-millibeat tolerance excludes short articulation overlaps. The span
// limits are semitones for simultaneously held fingers, not melodic jumps.
const reach = { 12: 7, 13: 10, 14: 12, 15: 13, 23: 5, 24: 7, 25: 10, 34: 4, 35: 7, 45: 4 };
function anomalies(notes) {
  let leaps = 0, run = 0, crowd = 0, conflicts = 0, span = 0;
  for (const hand of ['right', 'left']) {
    const sign = hand === 'right' ? 1 : -1;
    const part = notes.filter(n => n.hand === hand).sort((a,b) => a.startBeat - b.startBeat);
    let held = [], previous;
    for (const [i,n] of part.entries()) {
      held = held.filter(a => a.startBeat === n.startBeat || a.startBeat + a.durationBeats > n.startBeat + 0.03);
      for (const a of held) {
        const delta = n.midi - a.midi;
        if (!delta) continue;
        const pair = [a.finger, n.finger].sort().join('');
        if (sign * delta * (n.finger - a.finger) <= 0) conflicts++;
        else if (Math.abs(delta) > reach[pair]) span++;
        else if (pair === '45' && Math.abs(delta) >= 3) crowd++;
      }
      held.push(n);
      if (part[i-1]?.startBeat === n.startBeat || part[i+1]?.startBeat === n.startBeat) {
        previous = undefined;
        continue;
      }
      if (previous && n.startBeat - previous.startBeat <= 0.600001) {
        const delta = n.midi - previous.midi;
        const interval = Math.abs(delta);
        const pair = [previous.finger, n.finger].sort().join('');
        if (sign * delta * (n.finger - previous.finger) <= 0) {
          if (interval >= 5) leaps++;
          else if (interval && !['12','13','14'].includes(pair)) run++;
        }
        if (interval >= 3 && interval <= 4 && pair === '45') crowd++;
      }
      previous = n;
    }
  }
  return { leaps, total: leaps + run + crowd + conflicts + span };
}

// Counts measured at b4bfa9d and ceilings for the stored digits. Some
// sustained polyphony exceeds one hand's reach regardless of fingering.
const limits = [
  ['etude-czerny-599-65', 100, 0],
  ['etude-czerny-299-8', 106, 0],
  ['etude-czerny-840-6', 207, 0],
  ['etude-czerny-849-15', 122, 1],
  ['etude-burg-op100-12', 82, 0],
  ['etude-beyer-101-106', 123, 10],
  ['cls-bach-wtc1-p06', 566, 34],
  ['cls-bach-wtc1-f15', 659, 133],
  ['cls-bach-wtc2-p21', 614, 34],
];
for (const [id, baseline, ceiling] of limits) {
  test(id + ' – fast transitions and simultaneous reach', () => {
    const { leaps, total } = anomalies(readNotes(id));
    assert.equal(leaps, 0);
    assert.ok(total <= ceiling && total < baseline / 4, id + ' flags: ' + total);
  });
}

// Different editions may offer alternatives. The reference here is the
// right-hand part of Tim Burgess's transcription of L'Arabesque.
test('Op.100 no.2 – opening five-note figures and reprise', () => {
  const right = readNotes('etude-burg-op100-2').filter(n => n.hand === 'right');
  const marked = [
    [4,69,1], [8,74,1], [10,81,1], [12.5,76,3], [19,76,5], [22,76,5], [23.5,71,2],
    [25.5,69,1], [31.5,76,2], [32,77,3], [34.5,72,3], [36,68,2], [38,69,1], [42,74,1], [44,81,1],
  ];
  for (const [beat, pitch, finger] of marked) {
    assert.equal(right.find(n => n.startBeat === beat && n.midi === pitch)?.finger, finger);
  }
  for (const beat of [4,38]) {
    const notes = right.filter(n => n.startBeat >= beat && n.startBeat < beat + 8);
    assert.equal(notes.map(n => n.finger).join(''), '12321123451234512345');
  }
});

// Hanon's repeated-note substitutions and long arpeggio crossings are
// intentional. Gate those by the score-specific figures above instead.
for (const [prefix, count, ceiling] of [
  ['etude-czerny-', 158, 43],
  ['etude-burg-', 31, 117],
  ['etude-beyer-', 108, 263],
  ['cls-bach-', 95, 5016],
]) {
  test(prefix + ' full series – no fast same-finger or reversed leaps', () => {
    const files = readdirSync(root + 'public/scores').filter(f => f.startsWith(prefix) && f.endsWith('.json'));
    assert.ok(files.length >= count);
    let sum = 0;
    for (const f of files) {
      const { leaps, total } = anomalies(readNotes(f.slice(0,-5)));
      assert.equal(leaps, 0, f);
      sum += total;
    }
    assert.ok(sum <= ceiling, prefix + ' flags: ' + sum);
  });
}

function git(args, input) {
  return execFileSync('git', args, {
    cwd: root, encoding: 'latin1', input, maxBuffer: 128 << 20, stdio: ['pipe','pipe','pipe'],
  });
}

test('Changed score bytes differ only at existing finger digits', t => {
  try { git(['rev-parse', '--verify', 'origin/master^{commit}']); }
  catch { return t.skip('origin/master is unavailable'); }
  const files = git(['diff', '--no-renames', '--diff-filter=M', '--name-only', '-z', 'origin/master', '--', 'public/scores/*.json'])
    .split('\0').filter(Boolean);
  if (!files.length) return;

  // Apply the checkout filters to the base only. Latin-1 maps one byte to one
  // character, so even whitespace, line endings and digit positions are checked.
  // Batch in chunks so large catalog solidifications stay well under git maxBuffer.
  const mask = s => s.replace(/("finger":\s*)[1-5](?=[,}])/g, '$1_');
  for (let start = 0; start < files.length; start += 100) {
    const chunk = files.slice(start, start + 100);
    const input = chunk.map(f => 'origin/master:' + f + ' ' + f + '\n').join('');
    const batch = git(['cat-file', '--filters', '--batch=@@score@@'], input);
    const originals = batch.split('@@score@@\n');
    assert.equal(originals.shift(), '');
    assert.equal(originals.length, chunk.length);
    for (const [i,f] of chunk.entries()) {
      assert.match(f, /^public\/scores\/(?:(?:etude-|cls-|beg-|mxl-|ost-|pop-|mod-)[^/]+|[a-z0-9][a-z0-9._-]*)\.json$/);
      assert.notEqual(f, 'public/scores/etude-hanon-1.json');
      const current = readFileSync(root + f, 'latin1');
      const original = originals[i].slice(0,-1);
      assert.ok(mask(current) === mask(original), 'Unexpected byte change in ' + f);
    }
  }
});
