import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { relative } from 'node:path';
import { build } from 'esbuild';
import { hands } from './hand_planner.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const base = 'b4bfa9d';
function git(...args) {
  return execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 16 << 20, stdio: ['ignore', 'pipe', 'pipe'] });
}

// Read the historical planner, its local imports and its scores from the same tree.
// A source archive or shallow checkout can still run all current assertions.
async function historicalPlanner() {
  try { git('cat-file', '-e', base + '^{commit}'); }
  catch { console.warn('Historical comparison unavailable in this checkout: ' + base); return; }
  const result = await build({
    absWorkingDir: root, entryPoints: ['src/scene/TranslucentHands3D.ts'],
    bundle: true, write: false, format: 'esm', platform: 'node',
    plugins: [{ name: 'historical-source', setup(b) {
      b.onLoad({ filter: /\.ts$/ }, ({ path }) => {
        const name = relative(root, path).replaceAll('\\', '/');
        if (name.startsWith('src/')) return { contents: git('show', base + ':' + name), loader: 'ts' };
      });
    } }],
  });
  return import('data:text/javascript;base64,' + Buffer.from(result.outputFiles[0].contents).toString('base64'));
}

// Fixed passages are located by hand, onset and pitch, independently of both
// versions' finger fields. Dots omit unmarked attacks. Arrays allow alternatives.
const passages = [
  ['mxl-la-campanella', 96, add => {
    for (const beat of [0.5, 1, 1.5]) add('left', beat, [63,75], '51');
    for (const beat of [2, 2.5, 3]) add('right', beat, [87,99], '15');
    add('right', 12, [75,87,87,99,87,99,85,99,83,99,83,99,82,99,80,99,79,99,80,99,82,99,75,99],
      Array.from({ length: 24 }, (_, i) => i % 2 ? '5' : '12'));
    add('left', 35, [56,63,71,80], ['5','34','2','1']);
    add('left', 110.5, [74,86,75,87,75,87,76,88,76,88], '5151515151');
  }],
  // Presto agitato, opening inversions, alternating bass and octave accents.
  ['mxl-moonlight-sonata-3rd', 156, add => {
    for (const [beat, bass, a, b, c] of [[3,37,56,61,64], [11,36,56,60,63], [19,35,61,65,68]]) {
      add('left', beat, Array(4).fill([bass,44]).flat(), Array(4).fill(['5','12']).flat());
      add('left', beat + 4, [bass,bass+12], '51');
      for (const [i, pitches] of [[a,b,c,a+12], [b,c,a+12,b+12], [c,a+12,b+12,c+12]].entries())
        add('right', beat + i + 0.25, pitches, ['1','2','34','5']);
    }
  }],
  // Cortot, Op.25 no.12, m.1. Three attacks per octave; repeat at the boundary.
  ['cls-chpn-op25-e12', 150, add => {
    add('right', 0, [51,55,63,63,67,75,75,79,87,79,75,75,67,63,63,55], '1251251252152152');
    add('left', 0, [36,43,48,48,55,60,60,67,72,67,60,60,55,48,48,43], '5215..5.......12');
    add('right', 8, [53,60,65,65,72,77,77,84,89,84,77,77], '1351....5315');
  }],
  // Ekier, Op.25 no.11, mm.5–7. Only printed digits in the chromatic figure.
  ['cls-chpn-op25-e11', 128, add => {
    const pitches = [101,96,100,93,99,96,98,93,97,93,96,88,95,88,94,84,93,88,92,84,91,84,90,81];
    add('right', 16, pitches, '5.413.5.425152415241524.');
    for (const octave of [1,2])
      add('right', 16 + octave * 4, pitches.map(m => m - octave * 12), '5.4.3.5.4.5.5.4.5.4.5.4.');
  }],
  // Neue Liszt-Ausgabe, S.244/2, Friska, mm.142–144.
  ['cls-liz-rhap02', 136, add => {
    for (const [beat, pattern] of [[309,'4321432'], [311,'432'], [312,'432'], [313,'...143']])
      add('right', beat, Array(pattern.length).fill(73), pattern);
  }],
  ['etude-hanon-1', 90, (add, notes) => {
    const digits = '12345432'.repeat(14) + '54321234'.repeat(15) + '1';
    for (const hand of ['right','left'])
      add(hand, 0, notes.filter(n => n.hand === hand).map(n => n.midi),
        hand === 'right' ? digits : Array.from(digits, f => String(6 - Number(f))));
  }],
  // Sources below give IMSLP file numbers and PDF pages. The opening of
  // Op.10/1 assigns the first treble C to the left hand in this transcription.
  // Paderewski #843322 p.2, Cortot #626204 p.6. Same position each octave.
  ['cls-chpn-op10-e01', 173, add => {
    add('right', 0.5, [55,60,64], '245');
    for (const i of [0,1,2]) {
      add('right', 1.25+i, [60,67,72,76].map(m => m+12*i), '1245');
      add('right', 4.25+i, [96,91,84,88].map(m => m-12*i), '4215');
    }
    add('right', 7.25, [60,55], '42');
    add('right', 8.25, [48,57,60,65], '1235');
  }],
  // Paderewski #843322 p.8, mm.1–2. Include the inner parts where numbered.
  ['cls-chpn-op10-e02', 144, add => {
    add('right', 0, [60,64,69,70,71,72,64,69,73,74,75,76], '124345123434');
    add('right', 2, [69,74,77,78,79,80,74,77,81,82,83,84], '125343..4345');
    add('right', 4, [76,81,85,86,87,88,81,84,89,88,87,86], '..3434..5434');
    add('right', 6, [76,81,85,84,83,82,72,76,81,80,83,81], '..3543..4354');
  }],
  // Cortot #626204 p.25. Rising sequences followed by returning turns.
  ['cls-chpn-op10-e04', 152, add => {
    add('right', 0, [68,80,78,76,75,73,85], '.5432.5');
    add('right', 1.25, [72,73,75,76,73,75,76,78,75,76,78,80,76,78,80], '3123412341...1.');
    add('right', 5, [81,80,85,78,80,78,85,76,78,76,85,75,76,75,85], '42513251325121.');
  }],
  // Paderewski #843322 p.22, mm.1–3. Two alternatives over the opening pair.
  ['cls-chpn-op10-e05', 115, add => {
    add('right', 0, [90,94,85,90,87,90,85,90,82,85,78,82], ['23','45', ...'1424152314']);
    add('right', 2, [78,82,73,78,75,78,73,78,70,73,66,70], '2.........13');
    add('right', 4, [61,73,68,73,68,80,68,80,75,80], ['1','.','2','45', ...'151524']);
  }],
  // Paderewski #843322 p.53 and Cortot #626204 p.80, opening left-hand descent.
  ['cls-chpn-op10-e12', 147, add => {
    for (const beat of [0.482,8.496])
      add('left', beat, [68,67,65,62,63,62,59,55,56,55,53,50,51,50,47,43,44], '21243124312.....2');
    add('left', 5.74, [38,36,31,36,31,36,31,36,31,35], '1251525153');
    add('right', 16.496, [92,91,89,86,87,86], '432143');
  }],
  // Cortot #626205 pp.7–8, exercise 8 and final text. The return uses 3, not 4.
  ['cls-chpn-op25-e1', 99, add => {
    add('right', 0, [75], '4');
    for (const beat of [1,2,3,4]) add('right', beat, [75,68,72,63,68,72], '524123');
    add('left', 1.167, [51,56,60,56,51,44,51,56,60,56,51], '42123.32123');
  }],
  // Cortot #368036 p.12. His marked basses include both 3 and 5.
  ['mxl-chopin-nocturne', 56, add => {
    add('left', 0.5, [39,55,63,58,63,67,51,56,62], '3524.1352');
    add('left', 3.5, [39,55,63,58,63,67,38], '3.....3');
    add('left', 6.5, [36,55,64,58,64,67,48,55,64,60,64,70,41], '5.....5.....3');
    add('right', 0, [70,79,77,79,77,75,70,79,72,84,79,82,80,79], '25354325.52433');
  }],
  // Mikuli #74964 p.1, opening triplets and upper voice of the answer.
  ['cls-chp-op31', 168, add => {
    add('right', 0, [58,57,58,61,65], '2...5');
    add('left', 0, [46,45,46,49,53], '343.1');
    add('right', 10.498, [75,84,87,77,84,89,78,84,90,77,85,89], '..4..5..4..5');
  }],
  // Gutheil #105592 p.20 has no opening digits. Alston #627504 pp.3–4
  // numbers the lower voice of the repeated thirds and the accented arrivals.
  ['cls-rac-op23-5', 109, add => {
    for (const beat of [0.5,2.5]) add('right', beat, [58,62], '2.');
    add('right', 9.5, [62,65,67], '2.1');
    add('right', 11.5, [58,62,65], '2.1');
    add('right', 14, [63], '1');
    add('right', 16, [62], '1');
    add('right', 48, [70], '1');
    add('right', 50, [69], '1');
  }],
  // Gutheil #105592 p.6 m.4, supplemented by Alston #646932 p.3.
  ['cls-rac-op23-2', 104, add => {
    add('left', 0.167, [41,46,50,52,53,58,62,55,53,50], '5..5.....1');
    add('left', 2.5, [50], '1');
    add('left', 12.667, [52,53,58,62,55,53,50,46,41], '5.....423');
  }],
  // Peters #30364 p.1, Grave. Top digits on the dotted chord progression.
  ['cls-pathetique-1', 138, add => {
    add('right', 0, [51,55,60,55,60,55,59,62,55,60,63,57,60,63,59,62], '135.3..4..5..413');
    add('right', 8, [59,62,65,59,62,65,59,62,67,59,62,68,59,62,68], '123..4..5..4..5');
    add('left', 3.75, [48,54], '52');
  }],
  // Peters #30364 p.12, Rondo including the grace notes.
  ['cls-pathetique-3', 180, add => {
    add('right', 0, [67,72,74,75,77,74,75,72,74,72,71,72,74,77,75,74,75,77,79,79,79],
      '1343.2.14..1.4.12.434');
    add('left', 1.5, [48,51,55,60,48,53,55,59,48,51,55,60,63,67,63], '.4...3.....1212');
  }],
  // Philipp #600067 p.2, anacrusis and first two arpeggio replies.
  ['mxl-fur-elise', 60, add => {
    add('right', 0, [76,75,76,75,76,71,74,72,69,60,64,69], '434..1321124');
    add('right', 4.25, [64,68,71,72,64,76,75,76], '124..534');
    add('left', 3.75, [52,56], '42');
  }],
  // Sauer, Peters #156881 p.30, Feux follets, first two groups of turns.
  ['cls-liz-et-trans5', 96, add => {
    add('right', 0, [65,66,65,67,68,69,68,70,71,72,71,73], '231231231213');
    add('right', 1.5, [74,75,74,76,77,78,77,79,80,81,80,82,83,84,83,86], '1212131231231213');
  }],
  // Beginner, classical, etude and OST repertoire benchmarks.
  ['beg-schumann-melodie', 100, add => {
    add('right', 0, [76,74,72,71,69,72,71,74,72,67], '5432132431');
    add('left', 0, [60,67,65,67,64,67,60,64], '51213153');
  }],
  ['beg-little-star', 100, add => {
    add('left', 2, [60,67,64,67,60], '51315');
    add('right', 2, [79,79,81], '445');
  }],
  ['mxl-mozart-sonata-16', 132, add => {
    add('right', 0, [72,76,79,71,72,74,72,81,79,84,79], ['1','3','5','1','2','3','12','4','2','5','3']);
    add('left', 0, [60,67,64,67,60,67,64,67,62,67,65,67], '513151315121');
  }],
  ['mxl-turkish-march', 120, add => {
    add('right', 0, [71,69,68,69,72,74,72,71,72,76,77,76,75,76,83,81,80,81,83,81,80,81,84],
      ['4','3','2','13','34','45','3','2','13','34','45','34','23','1','4','3','2','1','4','3','2','1','5']);
  }],
  ['mxl-minuet-in-g', 116, add => {
    add('right', 0, [74,67,69,71,72,74,67,67,76,72,74,76,78,79,67,67],
      ['5','1','2','3','4','5','1','1','34','1','2','3','4','5','1','1']);
  }],
  ['mxl-bach-prelude-1', 80, add => {
    add('right', 0.5, [67,72,76,67,72,76], ['1','23','5','1','23','5']);
    add('left', 0, [60,64], '21');
  }],
  ['etude-czerny-599-1', 100, add => {
    add('right', 0, [72,74,76,72,74,76], ['12','23','34','12','23','34']);
    add('left', 0, [60,64,67,60,64,67], '531531');
  }],
  ['etude-czerny-849-1', 120, add => {
    add('right', 0, [79,72,74,76,74,72,79,72,74,76,74,72], '512321512321');
  }],
  ['etude-burg-op100-1', 138, add => {
    add('right', 0, [79,76,74,72,79,76,74,72], '53215321');
  }],
  ['ost-merry-christmas-mr-lawrence', 100, add => {
    add('right', 0, [89,87,89,94,89,87,89,87,89,94,89,87], ['3','2','3','45','3','2','3','2','3','45','3','2']);
    add('right', 160.5, [68,70,68], ['45','5','4']);
  }],
];

function anomalies(notes) {
  let same = 0, reversed = 0, arpeggio = 0;
  for (const hand of ['left', 'right']) {
    const sign = hand === 'right' ? 1 : -1;
    const part = notes.filter(n => n.hand === hand);
    let run = [];
    for (const [i, n] of part.entries()) {
      if (part[i-1]?.startBeat === n.startBeat || part[i+1]?.startBeat === n.startBeat) {
        run = [];
        continue;
      }
      const prev = run.at(-1);
      if (prev) {
        const dt = n.startBeat - prev.startBeat, step = n.midi - prev.midi;
        if (dt <= 0.600001 && Math.abs(step) >= 5) {
          if (prev.finger === n.finger) same++;
          if (sign * step * (n.finger - prev.finger) < 0) reversed++;
        }
        if (dt > 0.3 || Math.abs(step) < 3 || Math.abs(step) > 9) run = [];
        else if (run.length > 1 && step * (prev.midi - run.at(-2).midi) < 0) run = [prev];
      }
      run.push(n);
      if (run.length > 4) run.shift();
      // One violation per monotone broken octave (three or four attacks).
      for (const k of [3,4]) {
        if (run.length < k || Math.abs(n.midi - run.at(-k).midi) !== 12) continue;
        if (run.slice(-k).some((b,j,a) => j && sign * (b.midi-a[j-1].midi) * (b.finger-a[j-1].finger) <= 0))
          arpeggio++;
      }
    }
  }
  return { same, reversed, arpeggio };
}

function measure(module, raw, bpm, locate, blind) {
  const score = JSON.parse(raw);
  const notes = blind ? score.notes.map(({ finger, ...n }) => n) : score.notes;
  const song = { ...score, notes, id: score.preview.id, bpm };
  const planned = module.TranslucentHands3D.computePlannedHands(song, 'both').displaySong.notes;
  let hits = 0, size = 0;
  locate((hand, beat, pitches, expected) => {
    const part = planned.filter(n => n.hand === hand && n.startBeat >= beat - 0.01).slice(0,pitches.length);
    assert.deepEqual(part.map(n => n.midi), pitches);
    assert.equal(part.length, expected.length);
    for (const [i,n] of part.entries()) {
      if (expected[i] === '.') continue;
      assert.match(expected[i], /^[1-5]+$/, 'reference digit');
      size++;
      if (expected[i].includes(String(n.finger))) hits++;
    }
  }, notes);
  return { hits, size, ...anomalies(planned) };
}

// Minimum matching attacks and full-score ceilings, including when the
// historical Git object is absent. Keep the two modes independently gated.
const limits = {
  'mxl-la-campanella': [[50,0,0,2], [50,0,1,2]],
  'mxl-moonlight-sonata-3rd': [[66,0,0,0], [66,0,0,0]],
  'cls-chpn-op25-e12': [[31,3,0,14], [31,3,0,14]],
  'cls-chpn-op25-e11': [[44,0,2,0], [44,0,2,0]],
  'cls-liz-rhap02': [[16,0,0,12], [16,0,0,12]],
  'etude-hanon-1': [[466,0,0,0], [466,0,0,0]],
  'cls-chpn-op10-e01': [[33,0,0,0], [33,0,0,0]],
  'cls-chpn-op10-e02': [[31,0,0,0], [31,0,0,0]],
  'cls-chpn-op10-e04': [[25,0,0,8], [25,0,0,8]],
  'cls-chpn-op10-e05': [[18,0,0,0], [20,0,0,0]],
  'cls-chpn-op10-e12': [[31,0,1,10], [35,0,1,10]],
  'cls-chpn-op25-e1': [[34,0,0,58], [34,0,0,58]],
  'mxl-chopin-nocturne': [[11,0,0,0], [21,0,0,0]],
  'cls-chp-op31': [[5,5,0,6], [8,5,0,6]],
  'cls-rac-op23-5': [[9,3,1,26], [9,3,1,26]],
  'cls-rac-op23-2': [[4,5,1,29], [4,5,1,29]],
  'cls-pathetique-1': [[12,0,0,0], [13,0,0,0]],
  // Eliminating the invalid B4(1)->C5(1) thumb slide shifts the blind-mode run off Peters' offset; runtime stays >= 14.
  'cls-pathetique-3': [[6,0,0,0], [14,0,0,0]],
  'mxl-fur-elise': [[11,0,0,6], [15,0,0,6]],
  'cls-liz-et-trans5': [[21,0,1,0], [25,0,1,0]],
  'beg-schumann-melodie': [[18,0,0,0], [18,0,0,0]],
  'beg-little-star': [[8,0,0,0], [5,0,0,0]],
  'mxl-mozart-sonata-16': [[23,0,0,0], [23,0,0,0]],
  'mxl-turkish-march': [[20,0,0,0], [20,0,0,0]],
  'mxl-minuet-in-g': [[16,0,0,0], [16,0,0,0]],
  'mxl-bach-prelude-1': [[8,0,0,0], [8,0,0,0]],
  'etude-czerny-599-1': [[12,0,0,0], [12,0,0,0]],
  'etude-czerny-849-1': [[12,0,0,0], [12,0,0,0]],
  'etude-burg-op100-1': [[8,0,0,0], [8,0,0,0]],
  'ost-merry-christmas-mr-lawrence': [[15,0,0,0], [15,0,0,0]],
};

assert.deepEqual(passages.map(([id]) => id), Object.keys(limits));
const historical = await historicalPlanner();
for (const [id, bpm, locate] of passages) {
  test(id + ' independent passages and full-score transitions', () => {
    const path = 'public/scores/' + id + '.json';
    const raw = readFileSync(root + path, 'utf8');
    let prior;
    if (historical) {
      try { prior = git('show', base + ':' + path); } catch { prior = undefined; }
    }
    for (const blind of [true, false]) {
      const before = historical && prior && measure(historical, prior, bpm, locate, blind);
      const now = measure(hands, raw, bpm, locate, blind);
      const row = m => m ? [m.hits + '/' + m.size, (100*m.hits/m.size).toFixed(2)+'%', m.same, m.reversed, m.arpeggio].join(' ') : 'n/a';
      console.log(id, blind ? 'blind' : 'runtime', 'hits rate same reversed arpeggio', base, row(before), '=>', row(now));
      const [hits, same, reversed, arpeggio] = limits[id][blind ? 0 : 1];
      assert.ok(now.hits >= hits, 'passage matches');
      assert.ok(now.same <= same, 'same-finger leaps');
      assert.ok(now.reversed <= reversed, 'reversed leaps');
      assert.ok(now.arpeggio <= arpeggio, 'broken octaves');
    }
  });
}
