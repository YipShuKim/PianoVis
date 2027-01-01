import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildSync } from 'esbuild';
import { fileURLToPath } from 'node:url';

const SRC_DIR = fileURLToPath(new URL('../src/', import.meta.url));
const ROOT_DIR = fileURLToPath(new URL('../', import.meta.url));

const { outputFiles } = buildSync({
  stdin: {
    resolveDir: SRC_DIR,
    contents: `
      export {
        detectChordSymbol,
        formatChordSymbolDisplay,
        buildChordSymbolLookup,
        findTrueBassMidiAtBeat,
      } from './utils/chordSymbol';
    `,
  },
  bundle: true,
  write: false,
  format: 'esm',
  platform: 'node',
});

const { detectChordSymbol, formatChordSymbolDisplay, buildChordSymbolLookup, findTrueBassMidiAtBeat } = await import(
  `data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString('base64')}`
);

const C_MAJOR = { tonic: 'C', mode: 'major', sharps: 0, labelZh: 'C 大调', labelEn: 'C Major' };
const D_MAJOR = { tonic: 'D', mode: 'major', sharps: 2, labelZh: 'D 大调', labelEn: 'D Major' };
const G_MINOR = { tonic: 'G', mode: 'minor', sharps: -2, labelZh: 'g 小调', labelEn: 'G Minor' };

let nextNoteId = 1;
function note(midi, startBeat, durationBeats, hand = 'right') {
  return {
    id: `n-${nextNoteId++}`,
    midi,
    startBeat,
    durationBeats,
    velocity: 0.75,
    hand,
    finger: 1,
  };
}

function allBothHandSymbols(lookup) {
  return [...new Set(lookup.byNoteId.values()), ...lookup.combined]
    .sort((a, b) => a.startBeat - b.startBeat)
    .map((g) => g.symbol);
}

test('two-hand true bass: LH A2 + RH C4-E4-A4 is named Am (not Am/C) while RH-only keeps Am/C', () => {
  // Direct detector API with bassMidiOverride
  assert.equal(detectChordSymbol([60, 64, 69], C_MAJOR), 'Am/C');
  assert.equal(detectChordSymbol([60, 64, 69], C_MAJOR, 45), 'Am');

  // Simultaneous attack
  const lh = note(45, 0, 2, 'left'); // A2
  const rh = [note(60, 0, 2, 'right'), note(64, 0, 2, 'right'), note(69, 0, 2, 'right')]; // C4-E4-A4
  const lookup = buildChordSymbolLookup([lh, ...rh], C_MAJOR);
  assert.equal(lookup.byNoteId.get(rh[0].id)?.symbol, 'Am');
  assert.equal(lookup.singleHandByNoteId.get(rh[0].id)?.symbol, 'Am/C');

  // Held LH bass from an earlier beat underneath a later RH inversion
  const heldLh = note(45, 0, 4, 'left');
  const lateRh = [note(60, 1, 1, 'right'), note(64, 1, 1, 'right'), note(69, 1, 1, 'right')];
  const heldLookup = buildChordSymbolLookup([heldLh, ...lateRh], C_MAJOR);
  assert.equal(heldLookup.byNoteId.get(lateRh[0].id)?.symbol, 'Am');
  assert.equal(heldLookup.singleHandByNoteId.get(lateRh[0].id)?.symbol, 'Am/C');

  // Pedaled LH bass (released key, damper pedal down) underneath RH inversion
  const pedaledLh = note(45, 0, 0.5, 'left');
  const pedaledRh = [note(60, 1, 1, 'right'), note(64, 1, 1, 'right'), note(69, 1, 1, 'right')];
  const pedalLookup = buildChordSymbolLookup([pedaledLh, ...pedaledRh], C_MAJOR, [
    { startBeat: 0, endBeat: 4 },
  ]);
  assert.equal(pedalLookup.byNoteId.get(pedaledRh[0].id)?.symbol, 'Am');
  assert.equal(findTrueBassMidiAtBeat([pedaledLh, ...pedaledRh], [{ startBeat: 0, endBeat: 4 }], 1, [60, 64, 69]), 45);
});

test('genuine slash chords are preserved when the true two-hand bass is not the root', () => {
  // LH B2 + RH G4-B4-D5 -> G/B
  assert.equal(detectChordSymbol([67, 71, 74], C_MAJOR, 47), 'G/B');
  const gbNotes = [
    note(47, 0, 2, 'left'),
    note(67, 0, 2, 'right'),
    note(71, 0, 2, 'right'),
    note(74, 0, 2, 'right'),
  ];
  const gbLookup = buildChordSymbolLookup(gbNotes, C_MAJOR);
  assert.equal(gbLookup.byNoteId.get(gbNotes[1].id)?.symbol, 'G/B');

  // Am/G, C/E, F#7/A#
  assert.equal(detectChordSymbol([57, 60, 64], C_MAJOR, 43), 'Am/G');
  assert.equal(detectChordSymbol([60, 64, 67], C_MAJOR, 40), 'C/E');
  assert.equal(detectChordSymbol([46, 54, 58, 76], D_MAJOR), 'F#7/A#');
});

test('sustain pedal keeps broken arpeggio F#2 -> C#3 -> F#3 -> A3 anchored as F#m without fake inversions', () => {
  const arp = [
    note(42, 0, 0.5, 'left'), // F#2
    note(49, 0.5, 0.5, 'left'), // C#3
    note(54, 1.0, 0.5, 'left'), // F#3
    note(57, 1.5, 0.5, 'left'), // A3
  ];
  const pedals = [{ startBeat: 0, endBeat: 2.0 }];
  const lookup = buildChordSymbolLookup(arp, D_MAJOR, pedals);
  const symbols = allBothHandSymbols(lookup);
  assert.ok(symbols.includes('F#m'), `expected F#m in ${JSON.stringify(symbols)}`);
  assert.ok(!symbols.includes('F#m/C#'), `unexpected F#m/C# in ${JSON.stringify(symbols)}`);
  assert.ok(!symbols.includes('F#m/A'), `unexpected F#m/A in ${JSON.stringify(symbols)}`);

  // Syncopated pedal engaging shortly after a leaping low bass note
  const syncopated = [
    note(42, 18.0, 0.23, 'left'), // F#2
    note(66, 18.0, 0.75, 'right'), // F#4
    note(69, 18.0, 1.13, 'right'), // A4
    note(61, 18.25, 0.5, 'right'), // C#4
    note(49, 18.5, 0.63, 'left'), // C#3
    note(57, 19.0, 0.25, 'left'), // A3
    note(61, 19.0, 0.63, 'right'), // C#4
    note(66, 19.0, 0.63, 'right'), // F#4
  ];
  const syncPedals = [
    { startBeat: 16.25, endBeat: 18.0 },
    { startBeat: 18.5, endBeat: 20.0 },
  ];
  const syncLookup = buildChordSymbolLookup(syncopated, D_MAJOR, syncPedals);
  const syncSymbols = allBothHandSymbols(syncLookup);
  assert.ok(syncSymbols.includes('F#m'));
  assert.ok(!syncSymbols.includes('F#m/C#'));
  assert.ok(!syncSymbols.includes('F#m/A'));
});

test('genuine cadential Gsus4 -> G is preserved (both block chord and strong-beat sustained suspension)', () => {
  // Multi-note simultaneous block chord Gsus4 -> G
  const blockNotes = [
    note(43, 0, 1, 'left'), // G2
    note(60, 0, 1, 'right'), // C4
    note(62, 0, 1, 'right'), // D4
    note(67, 0, 1, 'right'), // G4
    note(43, 1, 1, 'left'), // G2
    note(59, 1, 1, 'right'), // B3
    note(62, 1, 1, 'right'), // D4
    note(67, 1, 1, 'right'), // G4
  ];
  const blockSymbols = allBothHandSymbols(buildChordSymbolLookup(blockNotes, C_MAJOR));
  assert.deepEqual(blockSymbols, ['Gsus4', 'G']);

  // Strong-beat sustained suspension (duration >= 0.75 beats) over held bass fifth
  const sustainedNotes = [
    note(43, 0, 2, 'left'), // G2
    note(50, 0, 2, 'left'), // D3
    note(60, 0, 1, 'right'), // C4 (sustained 1 beat -> Gsus4)
    note(59, 1, 1, 'right'), // B3 (resolves -> G)
  ];
  const sustainedSymbols = allBothHandSymbols(buildChordSymbolLookup(sustainedNotes, C_MAJOR));
  assert.deepEqual(sustainedSymbols, ['Gsus4', 'G']);
});

test('short weak-beat melodic passing tones do not trigger noisy sus/add9/aug or phantom inversions', () => {
  // Held Em accompaniment + short 0.25-beat offbeat F#4 passing tone should NOT emit Esus2
  const emPassing = [
    note(52, 0, 2, 'left'), // E3
    note(59, 0, 1.5, 'left'), // B3
    note(64, 0, 0.5, 'right'), // E4
    note(67, 0, 0.5, 'right'), // G4
    note(66, 0.5, 0.25, 'right'), // F#4 passing tone
  ];
  const emSymbols = allBothHandSymbols(buildChordSymbolLookup(emPassing, D_MAJOR));
  assert.ok(emSymbols.includes('Em'));
  assert.ok(!emSymbols.includes('Esus2'), `unexpected Esus2 in ${JSON.stringify(emSymbols)}`);

  // Held D3 bass + offbeat short E4 passing tone + beat-2 A3/D4/F#4 -> clean D (no Dsus2, no D/A)
  const dPassing = [
    note(50, 0, 1.5, 'left'), // D3
    note(57, 0, 0.25, 'left'), // A3
    note(57, 0.5, 0.5, 'left'), // A3
    note(64, 0.75, 0.25, 'right'), // E4 passing tone
    note(57, 1.0, 0.5, 'left'), // A3
    note(62, 1.0, 0.5, 'left'), // D4
    note(66, 1.0, 0.5, 'right'), // F#4
  ];
  const dSymbols = allBothHandSymbols(buildChordSymbolLookup(dPassing, D_MAJOR));
  assert.ok(dSymbols.includes('D'), `expected D in ${JSON.stringify(dSymbols)}`);
  assert.ok(!dSymbols.includes('Dsus2'), `unexpected Dsus2 in ${JSON.stringify(dSymbols)}`);
  assert.ok(!dSymbols.includes('D/A'), `unexpected D/A in ${JSON.stringify(dSymbols)}`);

  // Static E3+C4 accompaniment with 8th-note melody B4-A4-G4 does not spam Cmaj7/E, Am/E
  const staticBass = [
    note(52, 0, 4, 'left'), // E3
    note(60, 0, 4, 'left'), // C4
    note(79, 0, 1, 'right'), // G5 -> C/E
    note(71, 1, 0.45, 'right'), // B4
    note(69, 1.5, 0.45, 'right'), // A4
    note(67, 2, 0.45, 'right'), // G4
  ];
  const staticSymbols = allBothHandSymbols(buildChordSymbolLookup(staticBass, C_MAJOR));
  assert.deepEqual(staticSymbols, ['C/E']);
});

test('representative real scores: yi-qian-nian-yi-hou m5-m8 and mariage-damour pedaled arpeggios', () => {
  const yq = JSON.parse(fs.readFileSync(`${ROOT_DIR}/public/scores/yi-qian-nian-yi-hou.json`, 'utf8'));
  const yqLookup = buildChordSymbolLookup(yq.notes, D_MAJOR, yq.pedalEvents);
  const m5to8 = [...new Set(yqLookup.byNoteId.values()), ...yqLookup.combined]
    .filter((g) => g.startBeat >= 16 - 1e-6 && g.startBeat < 32 - 1e-6)
    .map((g) => g.symbol);
  for (const noisy of ['F#m/C#', 'F#m/A', 'Esus2', 'Dsus2', 'D/A', 'A#aug']) {
    assert.ok(!m5to8.includes(noisy), `unexpected ${noisy} in yi-qian-nian-yi-hou m5-m8: ${m5to8}`);
  }
  for (const expected of ['D', 'F#m', 'Em', 'G', 'F#7/A#']) {
    assert.ok(m5to8.includes(expected), `missing ${expected} in yi-qian-nian-yi-hou m5-m8: ${m5to8}`);
  }

  const md = JSON.parse(fs.readFileSync(`${ROOT_DIR}/public/scores/mxl-mariage-damour.json`, 'utf8'));
  const mdLookup = buildChordSymbolLookup(md.notes, G_MINOR, md.pedalEvents);
  const mdOpening = [...new Set(mdLookup.byNoteId.values()), ...mdLookup.combined]
    .filter((g) => g.startBeat < 16)
    .map((g) => g.symbol);
  for (const expected of ['Gm', 'Cm', 'F']) {
    assert.ok(mdOpening.includes(expected), `missing ${expected} in mariage-damour opening: ${mdOpening}`);
  }
});

test('formatChordSymbolDisplay replaces ASCII accidentals with typographic sharp and flat symbols', () => {
  assert.equal(formatChordSymbolDisplay('G#m'), 'G♯m');
  assert.equal(formatChordSymbolDisplay('Bb'), 'B♭');
  assert.equal(formatChordSymbolDisplay('Bbm7'), 'B♭m7');
  assert.equal(formatChordSymbolDisplay('Dm7b5'), 'Dm7♭5');
  assert.equal(formatChordSymbolDisplay('F#7/A#'), 'F♯7/A♯');
  assert.equal(formatChordSymbolDisplay('B/D#'), 'B/D♯');
  assert.equal(formatChordSymbolDisplay('Cmaj7'), 'Cmaj7');
  for (const [raw, display] of Object.entries({
    'C7#9': 'C7♯9', Cb: 'C♭', Fb: 'F♭', 'E#': 'E♯', 'B#': 'B♯',
    'C/Bb': 'C/B♭', 'Bbmaj7/Db': 'B♭maj7/D♭', 'G7b9#11': 'G7♭9♯11',
    b9: '♭9', '#11': '♯11', m7b5: 'm7♭5',
  })) {
    assert.equal(formatChordSymbolDisplay(raw), display);
    assert.equal(formatChordSymbolDisplay(display), display);
  }
  for (const raw of ['C', 'Am', 'Cadd9', 'Cdim', 'Cdim7', 'Caug', 'Csus4', 'G7/B', 'b', 'sub', 'xAb']) {
    assert.equal(formatChordSymbolDisplay(raw), raw);
  }
  assert.equal(detectChordSymbol([61, 65, 68], C_MAJOR), 'C#');
  assert.equal(detectChordSymbol([58, 62, 65], G_MINOR), 'Bb');
});
