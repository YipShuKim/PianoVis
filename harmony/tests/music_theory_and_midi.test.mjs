import assert from 'node:assert/strict';
import test from 'node:test';
import { STANDARD_HARMONY_STUBS, loadEtsModule } from './helpers/ets_loader.mjs';

const { MusicTheory } = await loadEtsModule('entry/src/main/ets/model/MusicTheory.ets', STANDARD_HARMONY_STUBS);
const { AppLanguage, AppLanguageStore } = await loadEtsModule('entry/src/main/ets/app/AppLanguage.ets', STANDARD_HARMONY_STUBS);
const {
  DynamicMarking,
  Hand,
  NoteBadgeMode,
  SolfegeSystem,
} = await loadEtsModule('entry/src/main/ets/model/PianoModels.ets', STANDARD_HARMONY_STUBS);
const { MidiFileParser } = await loadEtsModule('entry/src/main/ets/data/MidiFileParser.ets', STANDARD_HARMONY_STUBS);

function encodeVlq(val) {
  let buffer = val & 0x7f;
  const bytes = [];
  while ((val >>= 7) > 0) {
    buffer <<= 8;
    buffer |= (val & 0x7f) | 0x80;
  }
  while (true) {
    bytes.push(buffer & 0xff);
    if (buffer & 0x80) {
      buffer >>= 8;
    } else {
      break;
    }
  }
  return bytes;
}

function u16be(v) {
  return [(v >> 8) & 0xff, v & 0xff];
}

function u32be(v) {
  return [(v >>> 24) & 0xff, (v >>> 16) & 0xff, (v >>> 8) & 0xff, v & 0xff];
}

function buildMidiFile(format, ppq, tracks) {
  const header = [
    0x4d, 0x54, 0x68, 0x64, // MThd
    ...u32be(6),
    ...u16be(format),
    ...u16be(tracks.length),
    ...u16be(ppq),
  ];
  const chunks = [];
  for (const trackBytes of tracks) {
    chunks.push(
      0x4d, 0x54, 0x72, 0x6b, // MTrk
      ...u32be(trackBytes.length),
      ...trackBytes
    );
  }
  return new Uint8Array([...header, ...chunks]);
}

function noteOn(delta, ch, midi, vel) {
  return [...encodeVlq(delta), 0x90 | ch, midi, vel];
}

function noteOff(delta, ch, midi, vel = 0) {
  return [...encodeVlq(delta), 0x80 | ch, midi, vel];
}

function endOfTrack(delta = 0) {
  return [...encodeVlq(delta), 0xff, 0x2f, 0x00];
}

test('MusicTheory 88-key geometry and frequencies are exact and symmetric', () => {
  assert.equal(MusicTheory.MIN_MIDI, 21);
  assert.equal(MusicTheory.MAX_MIDI, 108);
  assert.equal(MusicTheory.TOTAL_KEYS, 88);
  assert.equal(MusicTheory.TOTAL_WHITE_KEYS, 52);

  let whiteCount = 0;
  let blackCount = 0;
  for (let m = 21; m <= 108; m++) {
    const spec = MusicTheory.keyGeometrySpec(m);
    assert.equal(spec.midi, m);
    if (spec.isBlack) blackCount++;
    else whiteCount++;
  }
  assert.equal(whiteCount, 52);
  assert.equal(blackCount, 36);

  // Outer white keys A0 and C8 are symmetric around x = 0
  assert.ok(Math.abs(MusicTheory.keyCenterX(21) + MusicTheory.keyCenterX(108)) < 1e-6);
  // Black key C#4 sits between C4 and D4 with slight optical shift toward C4
  const c4 = MusicTheory.keyCenterX(60);
  const cs4 = MusicTheory.keyCenterX(61);
  const d4 = MusicTheory.keyCenterX(62);
  assert.ok(cs4 > c4 && cs4 < d4);
  assert.ok(cs4 < (c4 + d4) * 0.5);

  // Frequencies
  assert.ok(Math.abs(MusicTheory.midiToFreq(69) - 440.0) < 1e-9);
  assert.ok(Math.abs(MusicTheory.midiToFreq(57) - 220.0) < 1e-9);
  assert.ok(Math.abs(MusicTheory.midiToFreq(60) - 261.625565) < 1e-4);
  assert.ok(MusicTheory.midiToFreq(69, 100) > MusicTheory.midiToFreq(69, 0));
});

test('MusicTheory solfege, jianpu, staff steps, and measure mapping align with spec', () => {
  const cMaj = { tonic: 'C', mode: 'major', sharps: 0, labelZh: 'C 大调', labelEn: 'C Major' };
  const gMaj = { tonic: 'G', mode: 'major', sharps: 1, labelZh: 'G 大调 (1♯)', labelEn: 'G Major (1♯)' };
  const fMaj = { tonic: 'F', mode: 'major', sharps: -1, labelZh: 'F 大调 (1♭)', labelEn: 'F Major (1♭)' };
  const aMin = { tonic: 'A', mode: 'minor', sharps: 0, labelZh: 'a 小调', labelEn: 'A Minor' };

  assert.equal(MusicTheory.noteName(60, false), 'C4');
  assert.equal(MusicTheory.noteName(61, false), 'C#4');
  assert.equal(MusicTheory.noteName(61, true), 'Db4');

  // Fixed vs movable solfege — zero octave digits!
  assert.equal(MusicTheory.midiToSolfege(67, gMaj, SolfegeSystem.Fixed), 'Sol');
  assert.equal(MusicTheory.midiToSolfege(67, gMaj, SolfegeSystem.Movable), 'Do');
  assert.equal(MusicTheory.midiToSolfege(60, aMin, SolfegeSystem.Movable), 'Do');
  assert.equal(MusicTheory.midiToSolfege(70, fMaj, SolfegeSystem.Fixed), 'Si♭');
  for (let m = 21; m <= 108; m++) {
    assert.doesNotMatch(MusicTheory.midiToSolfege(m, gMaj, SolfegeSystem.Movable), /\d/);
  }

  // Jianpu octave markers
  assert.equal(MusicTheory.midiToJianpu(60, cMaj, SolfegeSystem.Fixed), '1');
  assert.equal(MusicTheory.midiToJianpu(72, cMaj, SolfegeSystem.Fixed), '1⁺');
  assert.equal(MusicTheory.midiToJianpu(48, cMaj, SolfegeSystem.Fixed), '1₋');

  // Format note badge
  const sampleNote = { id: 'n1', midi: 66, startBeat: 0, durationBeats: 1, velocity: 0.7, hand: Hand.Right, finger: 3 };
  assert.equal(MusicTheory.formatNoteBadge(sampleNote, NoteBadgeMode.Finger, gMaj, SolfegeSystem.Fixed), '3');
  assert.equal(MusicTheory.formatNoteBadge(sampleNote, NoteBadgeMode.Solfege, gMaj, SolfegeSystem.Fixed), 'Fa♯');
  assert.equal(MusicTheory.formatNoteBadge(sampleNote, NoteBadgeMode.Note, gMaj, SolfegeSystem.Fixed), 'F♯4');
  assert.equal(MusicTheory.formatNoteBadge(sampleNote, NoteBadgeMode.None, gMaj, SolfegeSystem.Fixed), '');

  // Staff position & accidental cancellation
  const fSharpInG = MusicTheory.midiToStaffStep(66, gMaj, Hand.Right);
  assert.equal(fSharpInG.diatonicStep, 3); // F4 relative to C4=0
  assert.equal(fSharpInG.accidentalSymbol, undefined);
  const fNaturalInG = MusicTheory.midiToStaffStep(65, gMaj, Hand.Right);
  assert.equal(fNaturalInG.accidentalSymbol, '♮');

  // Measure mapping with pickup + time signature change (4/4 -> 3/4 at beat 5)
  const pickupInfo = MusicTheory.beatToMeasureInfo(0.5, { numerator: 4, denominator: 4 }, 1.0);
  assert.equal(pickupInfo.isPickup, true);
  assert.equal(pickupInfo.measure, 0);

  const m1 = MusicTheory.beatToMeasureInfo(
    1.0,
    { numerator: 4, denominator: 4 },
    1.0,
    [{ beat: 5.0, numerator: 3, denominator: 4 }]
  );
  assert.equal(m1.measure, 1);
  assert.equal(m1.beatsPerMeasure, 4);

  const m2 = MusicTheory.beatToMeasureInfo(
    5.5,
    { numerator: 4, denominator: 4 },
    1.0,
    [{ beat: 5.0, numerator: 3, denominator: 4 }]
  );
  assert.equal(m2.measure, 2);
  assert.equal(m2.beatsPerMeasure, 3);
  assert.ok(Math.abs(m2.beatInMeasure - 0.5) < 1e-6);

  // Velocity -> Dynamic
  assert.equal(MusicTheory.velocityToDynamic(0.15), DynamicMarking.PP);
  assert.equal(MusicTheory.velocityToDynamic(0.32), DynamicMarking.P);
  assert.equal(MusicTheory.velocityToDynamic(0.48), DynamicMarking.MP);
  assert.equal(MusicTheory.velocityToDynamic(0.62), DynamicMarking.MF);
  assert.equal(MusicTheory.velocityToDynamic(0.78), DynamicMarking.F);
  assert.equal(MusicTheory.velocityToDynamic(0.95), DynamicMarking.FF);

  // Key labels in multiple languages
  assert.match(MusicTheory.keySignatureLabel(gMaj, AppLanguage.SimplifiedChinese), /G 大调/);
  assert.match(MusicTheory.keySignatureLabel(gMaj, AppLanguage.TraditionalChinese), /G 大調/);
  assert.equal(MusicTheory.keySignatureLabel(gMaj, AppLanguage.Japanese), 'ト長調 (1♯)');
  assert.equal(MusicTheory.keySignatureLabel(gMaj, AppLanguage.German), 'G-Dur (1♯)');
  assert.equal(MusicTheory.keySignatureLabel(aMin, AppLanguage.French), 'la mineur');
  assert.equal(MusicTheory.keySignatureLabel(aMin, AppLanguage.Spanish), 'la menor');

  const langStore = new AppLanguageStore();
  assert.ok(MusicTheory.dynamicLabel(DynamicMarking.MF, langStore, AppLanguage.English).length > 0);
});

test('MidiFileParser parses SMF 0 with VLQ, running status, meta events, CC64, drum skip & range folding', () => {
  const ppq = 480;
  const track = [
    // Tempo 100 BPM -> 600000 us/quarter (0x0927C0)
    0x00, 0xff, 0x51, 0x03, 0x09, 0x27, 0xc0,
    // Time sig 3/4 (denominator 2^2 = 4)
    0x00, 0xff, 0x58, 0x04, 0x03, 0x02, 0x18, 0x08,
    // Key sig G major (1 sharp, major=0)
    0x00, 0xff, 0x59, 0x02, 0x01, 0x00,
    // Sustain pedal on ch0 at tick 0
    0x00, 0xb0, 64, 127,
    // Note on C4 (ch0) + running status E4 + drum note ch9 (must be ignored!)
    ...noteOn(0, 0, 60, 90),
    0x00, 64, 85, // running status 0x90
    ...noteOn(0, 9, 36, 120), // percussion -> MUST ignore
    // Out-of-range low note (midi 10 -> folds to 22) and high note (midi 120 -> folds to 108)
    ...noteOn(0, 0, 10, 75),
    ...noteOn(0, 0, 120, 75),
    // VLQ delta 480 (1 beat)
    ...noteOff(ppq, 0, 60),
    ...noteOff(0, 0, 64),
    ...noteOff(0, 9, 36),
    ...noteOff(0, 0, 10),
    ...noteOff(0, 0, 120),
    // Sustain pedal off at tick 480
    0x00, 0xb0, 64, 0,
    ...endOfTrack(0),
  ];

  const midi = buildMidiFile(0, ppq, [track]);
  const parsed = MidiFileParser.parse(midi, 'Test_Waltz.mid');

  assert.equal(parsed.entry.bpm, 100);
  assert.deepEqual(parsed.entry.timeSignature, { numerator: 3, denominator: 4 });
  assert.equal(parsed.entry.keySignature.sharps, 1);
  assert.equal(parsed.entry.keySignature.tonic, 'G');
  assert.equal(parsed.entry.keySignature.mode, 'major');
  assert.equal(parsed.score.notes.length, 4); // C4, E4, folded low 22, folded high 108 (drum excluded!)

  const midis = parsed.score.notes.map((n) => n.midi).sort((a, b) => a - b);
  assert.deepEqual(midis, [22, 60, 64, 108]);
  assert.equal(parsed.score.pedalEvents.length, 1);
  assert.ok(parsed.score.pedalEvents[0].startBeat === 0 && parsed.score.pedalEvents[0].endBeat >= 0.9);
  assert.ok(parsed.entry.difficulty >= 1 && parsed.entry.difficulty <= 10);
});

test('MidiFileParser parses SMF 1 two-track hand separation and infers key via Krumhansl-Schmuckler', () => {
  const ppq = 480;
  // Track 0: high melody (C5-D5-E5-G5-C5)
  const rhTrack = [
    ...noteOn(0, 0, 72, 92), ...noteOff(ppq, 0, 72),
    ...noteOn(0, 0, 74, 88), ...noteOff(ppq, 0, 74),
    ...noteOn(0, 0, 76, 95), ...noteOff(ppq, 0, 76),
    ...noteOn(0, 0, 79, 98), ...noteOff(ppq, 0, 79),
    ...noteOn(0, 0, 72, 96), ...noteOff(ppq * 2, 0, 72),
    ...endOfTrack(0),
  ];
  // Track 1: bass C major triad (C3-G3-E3-C3)
  const lhTrack = [
    ...noteOn(0, 0, 48, 70), ...noteOff(ppq * 2, 0, 48),
    ...noteOn(0, 0, 55, 68), ...noteOff(ppq, 0, 55),
    ...noteOn(0, 0, 52, 68), ...noteOff(ppq, 0, 52),
    ...noteOn(0, 0, 48, 72), ...noteOff(ppq * 2, 0, 48),
    ...endOfTrack(0),
  ];

  const midi = buildMidiFile(1, ppq, [rhTrack, lhTrack]);
  const parsed = MidiFileParser.parse(midi, 'TwoTrack.midi');

  const rhNotes = parsed.score.notes.filter((n) => n.hand === Hand.Right);
  const lhNotes = parsed.score.notes.filter((n) => n.hand === Hand.Left);
  assert.equal(rhNotes.length, 5);
  assert.equal(lhNotes.length, 4);
  assert.ok(rhNotes.every((n) => n.midi >= 72));
  assert.ok(lhNotes.every((n) => n.midi <= 55));
  // Clear C major pitch distribution -> sharps === 0, major
  assert.equal(parsed.entry.keySignature.tonic, 'C');
  assert.equal(parsed.entry.keySignature.mode, 'major');
  assert.equal(parsed.entry.keySignature.sharps, 0);
});

test('MidiFileParser rejects malformed/SMPTE/empty MIDI and separates adjacent pedals', () => {
  assert.throws(() => MidiFileParser.parse(new Uint8Array([1, 2, 3]), 'tiny.mid'), /too short/i);
  assert.throws(() => MidiFileParser.parse(new Uint8Array(20), 'bad.mid'), /MThd/i);

  // SMPTE timecode flag (bit 15 set)
  const smpte = new Uint8Array([
    0x4d, 0x54, 0x68, 0x64, ...u32be(6), ...u16be(0), ...u16be(1), 0xe7, 0x28,
  ]);
  assert.throws(() => MidiFileParser.parse(smpte, 'smpte.mid'), /SMPTE/i);

  // Valid header but drum-only notes
  const drumsOnly = buildMidiFile(0, 480, [[
    ...noteOn(0, 9, 36, 100), ...noteOff(480, 9, 36), ...endOfTrack(0),
  ]]);
  assert.throws(() => MidiFileParser.parse(drumsOnly, 'drums.mid'), /No playable/i);

  // Separate adjacent pedals so damper lift gap is visible
  const separated = MidiFileParser.separatePedalChanges([
    { startBeat: 0, endBeat: 4 },
    { startBeat: 4, endBeat: 8 },
    { startBeat: 1, endBeat: 3 }, // overlapping inside [0, 4] -> merged
  ]);
  assert.equal(separated.length, 2);
  assert.ok(separated[0].endBeat < 4.0);
  assert.ok(separated[1].startBeat > 4.0);
});
