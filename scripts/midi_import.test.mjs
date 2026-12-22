import assert from 'node:assert/strict';
import { test } from 'node:test';
import esbuild from 'esbuild';

async function loadMidiImport() {
  const result = await esbuild.build({
    entryPoints: ['src/utils/midiImport.ts'],
    bundle: true,
    format: 'esm',
    platform: 'node',
    write: false,
  });
  const code = result.outputFiles[0].text;
  const mod = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
  return mod;
}

function writeVlq(value) {
  const out = [value & 0x7f];
  let v = value >> 7;
  while (v > 0) {
    out.unshift((v & 0x7f) | 0x80);
    v >>= 7;
  }
  return out;
}

function buildMidiBytes(format, ticksPerQuarter, tracks) {
  const u16 = (v) => [(v >> 8) & 0xff, v & 0xff];
  const u32 = (v) => [(v >> 24) & 0xff, (v >> 16) & 0xff, (v >> 8) & 0xff, v & 0xff];
  const bytes = [
    0x4d, 0x54, 0x68, 0x64,
    ...u32(6),
    ...u16(format),
    ...u16(tracks.length),
    ...u16(ticksPerQuarter),
  ];
  for (const track of tracks) {
    bytes.push(0x4d, 0x54, 0x72, 0x6b, ...u32(track.length), ...track);
  }
  return new Uint8Array(bytes).buffer;
}

test('parseMidiBuffer parses SMF format 0 with tempo, meter, key, CC64 pedal, leading silence trim, and drum skip', async () => {
  const { parseMidiBuffer } = await loadMidiImport();
  const tpq = 480;
  const track = [
    // Tempo = 100 BPM (600000 us/quarter)
    0x00, 0xff, 0x51, 0x03, 0x09, 0x27, 0xc0,
    // Time sig 3/4
    0x00, 0xff, 0x58, 0x04, 0x03, 0x02, 0x18, 0x08,
    // Key sig G major (1 sharp)
    0x00, 0xff, 0x59, 0x02, 0x01, 0x00,
    // Track name "Demo"
    0x00, 0xff, 0x03, 0x04, 0x44, 0x65, 0x6d, 0x6f,
    // 1 whole empty measure (3 beats = 1440 ticks) before first note
    ...writeVlq(1440), 0xb0, 64, 127, // pedal down
    0x00, 0x90, 67, 92, // G4 on
    0x00, 0x99, 36, 100, // drum channel 9 kick (MUST be ignored)
    ...writeVlq(480), 0x80, 67, 0, // G4 off (1 beat)
    0x00, 0x89, 36, 0, // drum off
    0x00, 0x90, 71, 88, // B4 on
    ...writeVlq(480), 0x90, 71, 0, // B4 off via running vel=0
    0x00, 0xb0, 64, 0, // pedal up (2 beats total)
    0x00, 0xff, 0x2f, 0x00,
  ];
  const res = parseMidiBuffer(buildMidiBytes(0, tpq, [track]), 'My_Test_Song.mid');
  assert.equal(res.entry.bpm, 100);
  assert.equal(res.entry.timeSignature.numerator, 3);
  assert.equal(res.entry.timeSignature.denominator, 4);
  assert.equal(res.entry.keySignature.tonic, 'G');
  assert.equal(res.entry.keySignature.sharps, 1);
  assert.equal(res.song.notes.length, 2, 'drum note must be ignored');
  assert.equal(res.song.notes[0].startBeat, 0, 'leading whole measure must be trimmed');
  assert.equal(res.song.notes[0].midi, 67);
  assert.equal(res.song.notes[1].midi, 71);
  assert.equal(res.song.pedalEvents.length, 1);
  assert.equal(res.song.pedalEvents[0].startBeat, 0);
  assert.equal(res.song.pedalEvents[0].endBeat, 2);
  assert.equal(res.entry.titleZh, 'My Test Song');
  assert.ok(res.entry.previewNotes.length === 2);
});

test('parseMidiBuffer splits SMF format 1 two-track piano cleanly into left/right hands', async () => {
  const { parseMidiBuffer } = await loadMidiImport();
  const tpq = 480;
  const rh = [
    0x00, 0xff, 0x51, 0x03, 0x07, 0xa1, 0x20, // 120 BPM
    0x00, 0x90, 72, 95,
    ...writeVlq(480), 0x80, 72, 0,
    0x00, 0x90, 74, 90,
    ...writeVlq(480), 0x80, 74, 0,
    0x00, 0xff, 0x2f, 0x00,
  ];
  const lh = [
    0x00, 0x91, 48, 70,
    ...writeVlq(960), 0x81, 48, 0,
    0x00, 0xff, 0x2f, 0x00,
  ];
  const res = parseMidiBuffer(buildMidiBytes(1, tpq, [rh, lh]), 'TwoTrack.midi');
  assert.equal(res.entry.bpm, 120);
  assert.equal(res.song.notes.length, 3);
  const leftNotes = res.song.notes.filter((n) => n.hand === 'left');
  const rightNotes = res.song.notes.filter((n) => n.hand === 'right');
  assert.equal(leftNotes.length, 1);
  assert.equal(rightNotes.length, 2);
  assert.equal(leftNotes[0].midi, 48);
});

test('parseMidiBuffer rejects invalid header and empty MIDI', async () => {
  const { parseMidiBuffer } = await loadMidiImport();
  assert.throws(() => parseMidiBuffer(new Uint8Array([1, 2, 3]).buffer, 'bad.mid'));
  assert.throws(() => parseMidiBuffer(buildMidiBytes(0, 480, [[0x00, 0xff, 0x2f, 0x00]]), 'empty.mid'));
});
