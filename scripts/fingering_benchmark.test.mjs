import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { relative } from 'node:path';
import { build } from 'esbuild';
import { hands } from './hand_planner.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const base = '1e1c847';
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
      size++;
      if (expected[i].includes(String(n.finger))) hits++;
    }
  }, notes);
  return { hits, size, ...anomalies(planned) };
}

// Minimum matching attacks and full-score ceilings, including when the
// historical Git object is absent. Keep the two modes independently gated.
const limits = {
  'mxl-la-campanella': [[50,0,1,6], [50,0,1,2]],
  'mxl-moonlight-sonata-3rd': [[66,0,0,3], [66,0,0,3]],
  'cls-chpn-op25-e12': [[31,3,2,19], [31,3,2,19]],
  'cls-chpn-op25-e11': [[39,0,3,0], [39,0,2,0]],
  'cls-liz-rhap02': [[16,0,0,12], [16,0,0,12]],
  'etude-hanon-1': [[466,0,0,0], [466,0,0,0]],
};

const historical = await historicalPlanner();
for (const [id, bpm, locate] of passages) {
  test(id + ' independent passages and full-score transitions', () => {
    const path = 'public/scores/' + id + '.json';
    const raw = readFileSync(root + path, 'utf8');
    const prior = historical && git('show', base + ':' + path);
    for (const blind of [true, false]) {
      const before = historical && measure(historical, prior, bpm, locate, blind);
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
