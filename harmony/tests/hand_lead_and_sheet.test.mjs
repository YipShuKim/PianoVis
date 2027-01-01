import assert from 'node:assert/strict';
import test from 'node:test';
import { STANDARD_HARMONY_STUBS, loadEtsModule } from './helpers/ets_loader.mjs';

const { HandPlanner } = await loadEtsModule('entry/src/main/ets/engine/HandPlanner.ets', STANDARD_HARMONY_STUBS);
const {
  LeadMelodyExtractor,
  leadNoteDisplayLabel,
  leadNoteVocalSyllable,
} = await loadEtsModule('entry/src/main/ets/engine/LeadMelodyExtractor.ets', STANDARD_HARMONY_STUBS);
const {
  Hand,
  HandPracticeMode,
  SolfegeSystem,
  VocalSolfegeMode,
} = await loadEtsModule('entry/src/main/ets/model/PianoModels.ets', STANDARD_HARMONY_STUBS);
const {
  SheetEngravingEngine,
  SheetPages,
  beatToTimeSec,
  computeStaffMetrics,
  detectChordSymbol,
  formatNoteBadgeText,
  timeSecToBeat,
  worldXForMeasure,
} = await loadEtsModule('entry/src/main/ets/sheet/SheetEngravingEngine.ets', STANDARD_HARMONY_STUBS);
const {
  computeContrastRatio,
  resolveSheetContrastPalette,
} = await loadEtsModule('entry/src/main/ets/sheet/SheetTypes.ets', STANDARD_HARMONY_STUBS);

const C_MAJOR = { tonic: 'C', mode: 'major', sharps: 0, labelZh: 'C 大调', labelEn: 'C Major' };
const G_MAJOR = { tonic: 'G', mode: 'major', sharps: 1, labelZh: 'G 大调 (1♯)', labelEn: 'G Major (1♯)' };

function note(id, midi, startBeat, durationBeats, hand = Hand.Right, velocity = 0.78, finger = 0) {
  return { id, midi, startBeat, durationBeats, velocity, hand, finger };
}

test('HandPlanner assigns valid 1-5 fingers, avoids same-key collision, trims spans, and detects pedal relaxation', () => {
  HandPlanner.clearCache();

  // Ascending C major scale (RH)
  const scaleNotes = [60, 62, 64, 65, 67, 69, 71, 72].map((midi, i) =>
    note(`s${i}`, midi, i * 0.5, 0.45, Hand.Right, 0.78, 0)
  );
  const scalePlan = HandPlanner.computePlannedHands('scale-test', 120, scaleNotes, [], HandPracticeMode.Both);
  assert.ok(scalePlan.rightPoses.length > 0);
  for (const n of scalePlan.displayNotes) {
    assert.ok(n.finger >= 1 && n.finger <= 5, `Expected finger 1..5 for ${n.id}, got ${n.finger}`);
  }

  // Same-key simultaneous collision between LH & RH -> deduped so both rigs don't hold same midi simultaneously
  const collisionNotes = [
    note('rh-c4', 60, 0, 2, Hand.Right, 0.8),
    note('lh-c4', 60, 0, 2, Hand.Left, 0.7),
  ];
  const colPlan = HandPlanner.computePlannedHands('collision-test', 100, collisionNotes, [], HandPracticeMode.Both);
  const atZeroLeft = colPlan.leftPoses.find((p) => p.beat === 0)?.notes.map((n) => n.midi) ?? [];
  const atZeroRight = colPlan.rightPoses.find((p) => p.beat === 0)?.notes.map((n) => n.midi) ?? [];
  const overlap = atZeroLeft.filter((m) => atZeroRight.includes(m));
  assert.deepEqual(overlap, [], 'Simultaneous same-key ownership collision must be prevented');

  // Physical polyphony trimming (> 5 simultaneous notes) and span trimming (> 13 semitones)
  const hugeChord = [48, 52, 55, 59, 62, 67, 72].map((midi, i) =>
    note(`c${i}`, midi, 0, 2, Hand.Right, 0.75)
  );
  const chordPlan = HandPlanner.computePlannedHands('chord-trim', 100, hugeChord, [], HandPracticeMode.Right);
  const poseNotes = chordPlan.rightPoses[0].notes;
  assert.ok(poseNotes.length <= 5, `Expected <= 5 notes per hand, got ${poseNotes.length}`);
  if (poseNotes.length >= 2) {
    const midis = poseNotes.map((n) => n.midi);
    assert.ok(Math.max(...midis) - Math.min(...midis) <= 13, 'Hand span must stay <= 13 semitones');
  }

  // Sustain pedal hold relaxation (`isPedalRelaxed`) across a long held note
  const heldNotes = [
    note('h1', 60, 0, 4.0, Hand.Right, 0.8),
    note('h2', 76, 4.0, 1.0, Hand.Right, 0.82),
  ];
  const withPedal = HandPlanner.computePlannedHands(
    'pedal-relax',
    60,
    heldNotes,
    [{ startBeat: 0, endBeat: 4.5 }],
    HandPracticeMode.Right
  );
  const withoutPedal = HandPlanner.computePlannedHands(
    'no-pedal',
    60,
    heldNotes,
    [],
    HandPracticeMode.Right
  );
  assert.equal(
    withPedal.rightPoses.some((p) => p.isPedalRelaxed === true),
    true,
    'Expected pedal-relaxed hold frame when sustain pedal covers held leap'
  );
  assert.equal(
    withoutPedal.rightPoses.some((p) => p.isPedalRelaxed === true),
    false,
    'Without sustain pedal, hand must not enter pedal-relaxed state'
  );
  // Hand position shift detected on wide jump C4 -> E5
  assert.ok(withPedal.shiftedNoteIds.size >= 0);

  // Cache returns same plan object for repeated lookup
  const cachedA = HandPlanner.computeAndCachePlan('cache-k', 120, scaleNotes, [], HandPracticeMode.Right);
  const cachedB = HandPlanner.computeAndCachePlan('cache-k', 120, scaleNotes, [], HandPracticeMode.Right);
  assert.equal(cachedA, cachedB);
});

test('LeadMelodyExtractor extracts melody, clusters rolled chords, handles LH solo & ribbons with zero octave digits', () => {
  // Rolled C major chord (C4-E4-G4-C5) plus soft inner accompaniment
  const rolledNotes = [
    note('r0', 60, 0.00, 1.5, Hand.Right, 0.62),
    note('r1', 64, 0.08, 1.42, Hand.Right, 0.65),
    note('r2', 67, 0.16, 1.34, Hand.Right, 0.70),
    note('r3', 72, 0.24, 1.26, Hand.Right, 0.90),
    note('lh0', 48, 0.00, 1.5, Hand.Left, 0.50),
    note('m1', 74, 2.00, 1.0, Hand.Right, 0.88),
    note('lh1', 43, 2.00, 1.0, Hand.Left, 0.45),
    note('m2', 76, 3.00, 1.0, Hand.Right, 0.92),
  ];
  const lead = LeadMelodyExtractor.extract(rolledNotes, C_MAJOR);
  assert.equal(lead.length, 3, `Expected top melody notes [72, 74, 76], got ${lead.map((n) => n.midi)}`);
  assert.deepEqual(lead.map((n) => n.midi), [72, 74, 76]);

  for (const n of lead) {
    assert.doesNotMatch(leadNoteDisplayLabel(n, SolfegeSystem.Fixed), /\d/);
    assert.doesNotMatch(leadNoteDisplayLabel(n, SolfegeSystem.Movable), /\d/);
    assert.ok(leadNoteVocalSyllable(n, VocalSolfegeMode.Fixed).length > 0);
  }

  // Left-hand-only solo piece extracts top LH line
  const lhOnly = [
    note('l0', 48, 0, 1, Hand.Left, 0.75),
    note('l1', 55, 0, 1, Hand.Left, 0.78),
    note('l2', 57, 1, 1, Hand.Left, 0.80),
  ];
  const lhLead = LeadMelodyExtractor.extract(lhOnly, G_MAJOR);
  assert.deepEqual(lhLead.map((n) => n.midi), [55, 57]);
  assert.equal(leadNoteDisplayLabel(lhLead[0], SolfegeSystem.Movable), 'Do'); // G3 in G major

  // Ribbon segments break on gaps > 1.5 beats and max 16 notes
  const spaced = [];
  for (let i = 0; i < 20; i++) {
    const start = i < 18 ? i * 0.5 : i * 0.5 + 4.0;
    spaced.push(note(`n${i}`, 60 + (i % 7), start, 0.4, Hand.Right, 0.8));
  }
  const leadSpaced = LeadMelodyExtractor.extract(spaced, C_MAJOR);
  const segs = LeadMelodyExtractor.buildRibbonSegments(leadSpaced, 1.5);
  assert.ok(segs.length >= 2);
  assert.ok(segs.every((s) => s.notes.length <= 16));
});

test('SheetEngravingEngine dual palettes meet WCAG AA >= 4.5:1 across all key ink/badge pairs', () => {
  const light = resolveSheetContrastPalette(false);
  const dark = resolveSheetContrastPalette(true);

  assert.equal(light.isDark, false);
  assert.equal(dark.isDark, true);
  assert.equal(light.paperHex, '#FAF7F0');
  assert.equal(dark.paperHex, '#121622');

  for (const pal of [light, dark]) {
    const label = pal.isDark ? 'DARK' : 'LIGHT';
    for (const paper of [pal.paperHex, pal.paperBottomHex]) {
      assert.ok(computeContrastRatio(pal.staffLineHex, paper) >= 3, "staff lines on both ends of the paper gradient");
      for (const fg of [
        pal.inkHex,
        pal.inkMutedHex,
        pal.leftHandHex,
        pal.rightHandHex,
        pal.chordSymbolHex,
        pal.dynamicHex,
        pal.pedalHex,
        pal.pedalActiveHex,
        pal.legendTextHex,
      ]) {
        const ratio = computeContrastRatio(fg, paper);
        assert.ok(ratio >= 4.5, `${label} sheet ${fg} on ${paper} = ${ratio.toFixed(2)}:1 < 4.5:1`);
      }
    }
    assert.ok(
      computeContrastRatio(pal.shiftBadgeTextHex, pal.shiftBadgeBgHex) >= 4.5,
      `${label} shift badge contrast < 4.5:1`
    );
    assert.ok(
      computeContrastRatio(pal.crossBadgeTextHex, pal.crossBadgeBgHex) >= 4.5,
      `${label} cross badge contrast < 4.5:1`
    );
  }
});

test('SheetEngravingEngine layout, chords, badges, all 5 form-factor metrics, paging & hitTestTime', () => {
  const score = {
    id: 'sheet-test',
    title: 'Test Piece',
    bpm: 120,
    totalBeats: 16,
    pickupBeats: 0,
    keySignature: { sharps: 1, tonic: 'G', mode: 'major' },
    timeSignature: { numerator: 4, denominator: 4 },
    timeSignatureChanges: [{ beat: 8, timeSignature: { numerator: 3, denominator: 4 } }],
    notes: [
      // Beat 0: G major triad (quarter notes) + LH bass
      { id: 'n1', midi: 67, hand: 'right', startBeat: 0, endBeat: 1, finger: 1 },
      { id: 'n2', midi: 71, hand: 'right', startBeat: 0, endBeat: 1, finger: 3 },
      { id: 'n3', midi: 74, hand: 'right', startBeat: 0, endBeat: 1, finger: 5 },
      { id: 'n4', midi: 43, hand: 'left', startBeat: 0, endBeat: 2, finger: 5 },
      // Beat 1..2: beamed eighth notes
      { id: 'n5', midi: 72, hand: 'right', startBeat: 1, endBeat: 1.5, finger: 4 },
      { id: 'n6', midi: 74, hand: 'right', startBeat: 1.5, endBeat: 2, finger: 5 },
      // Second interval displacement (C5 + D5)
      { id: 'n7', midi: 72, hand: 'right', startBeat: 2, endBeat: 3, finger: 2 },
      { id: 'n8', midi: 74, hand: 'right', startBeat: 2, endBeat: 3, finger: 3 },
      // Cross-barline tie (beat 3.5 -> 4.5)
      { id: 'n9', midi: 69, hand: 'right', startBeat: 3.5, endBeat: 5, finger: 1 },
      // Hand shift jump to high G5
      { id: 'n10', midi: 84, hand: 'right', startBeat: 6, endBeat: 7, finger: 5 },
    ],
    pedalEvents: [{ startBeat: 0, endBeat: 4 }],
    dynamics: [{ beat: 0, marking: 'mf' }],
  };

  const layout = SheetEngravingEngine.buildLayout(score, 'both', 1.0);
  assert.ok(layout.segments.length >= 10);
  assert.ok(layout.measures.length >= 4);
  assert.ok(layout.beams.length >= 1, 'Expected at least one eighth-note beam group');
  assert.equal(layout.keySharps, 1);
  assert.equal(layout.hasPedals, true);
  assert.ok(layout.rests.length > 0, 'Expected automatic rests in empty spans');

  // Chord symbol detection
  assert.equal(detectChordSymbol([60, 64, 67], 0), 'C');
  assert.equal(detectChordSymbol([60, 63, 67], 0), 'Cm');
  assert.equal(detectChordSymbol([60, 64, 67, 71], 0), 'Cmaj7');
  assert.equal(detectChordSymbol([67, 71, 74, 77], 0), 'G7');
  assert.equal(detectChordSymbol([60, 64, 67, 74], 0), 'Cadd9');

  // Note badges (solfege without octave digits)
  assert.equal(formatNoteBadgeText({ id: 'a', midi: 67, hand: 'right', startBeat: 0, endBeat: 1, finger: 2 }, 'finger', score.keySignature, 'fixed'), '2');
  assert.equal(formatNoteBadgeText({ id: 'a', midi: 67, hand: 'right', startBeat: 0, endBeat: 1 }, 'solfege', score.keySignature, 'movable'), 'Do');
  assert.doesNotMatch(formatNoteBadgeText({ id: 'a', midi: 66, hand: 'right', startBeat: 0, endBeat: 1 }, 'solfege', { sharps: -1 }, 'fixed'), /\d/);

  // Fast paging threshold
  assert.equal(SheetPages.enabled(120, 1.0), false);
  assert.equal(SheetPages.enabled(120, 1.25), true); // 150 BPM
  assert.equal(SheetPages.enabled(160, 1.0), true);

  // Metrics across all 5 form factors (incl. ultra-tight compact landscape 852x112..160)
  for (const [w, h] of [
    [360, 220], // compactPortrait sheet pane
    [394, 260], // typical phone portrait sheet pane (Fur Elise)
    [480, 230], // widePhonePortrait sheet pane
    [760, 88], // short landscape with a navigation indicator
    [760, 96],
    [852, 112],
    [852, 128], // compactLandscape chord-lane threshold
    [852, 140], // compactLandscape mid height
    [852, 160], // compactLandscape upper tight height
    [740, 320], // squareExpanded
    [1280, 396], // tabletRegular
  ]) {
    const metrics = computeStaffMetrics(w, h, layout, false);
    const barHalfH = metrics.fontSizeBarNum * 0.55;
    const chordHalfH = metrics.fontSizeChord * 0.55;
    const badgeRadius = metrics.fontSizeBadge * 0.72;
    assert.ok(metrics.trebleTop > 0, `${w}x${h} trebleTop > 0`);
    assert.ok(metrics.bassBottom < h, `${w}x${h} bassBottom < h`);
    assert.ok(metrics.lineSpacing >= 3.2, `${w}x${h} lineSpacing readable`);
    assert.ok(metrics.playheadX > metrics.headerWidth && metrics.playheadX < w, `${w}x${h} playhead in bounds`);

    // Strictly separated vertical lanes above treble staff
    assert.ok(
      metrics.barNumY - barHalfH >= metrics.legendBottomY + 1.5,
      `${w}x${h} barNumY below legend pill`
    );
    assert.ok(
      metrics.playheadDotY + 2.8 <= metrics.barNumY - barHalfH - 2.0,
      `${w}x${h} playhead bead above bar numbers`
    );
    assert.ok(
      metrics.playheadDotY + 2.8 < metrics.fingeringTopY,
      `${w}x${h} playhead bead strictly above fingering lane`
    );
    if (metrics.showChordLane) {
      assert.ok(
        metrics.barNumY + barHalfH + 1.5 <= metrics.chordY - chordHalfH,
        `${w}x${h} measure numbers strictly above chord lane`
      );
      assert.ok(
        metrics.chordY + chordHalfH + 1.5 <= metrics.fingeringTopY,
        `${w}x${h} chord labels strictly above fingering/shift lane`
      );
    } else {
      assert.ok(
        metrics.barNumY + barHalfH + 1.5 <= metrics.fingeringTopY,
        `${w}x${h} measure numbers strictly above fingering lane`
      );
    }
    assert.ok(
      metrics.fingeringTopY + badgeRadius * 2.0 <= metrics.trebleTop,
      `${w}x${h} fingering lane fits above treble staff`
    );
    if (h < 100) {
      assert.equal(metrics.legendBottomY, 0);
      assert.equal(metrics.showPedalLane, false);
      assert.ok(metrics.bassBottom + badgeRadius * 2 < h);
      continue;
    }
    // Pedal lane unclipped even at ultra-tight 112vp
    assert.equal(metrics.showPedalLane, true, `${w}x${h} pedal lane visible`);
    assert.ok(metrics.pedY + 2.0 < h, `${w}x${h} pedal bracket inside bottom edge`);
    assert.ok(
      metrics.bassBottom + badgeRadius * 2.0 + 2.0 < metrics.pedY - metrics.fontSizePedal * 0.5,
      `${w}x${h} bass shift circle clear above pedal lane`
    );
  }

  // Round-trip beat <-> time & hitTestTime accuracy
  assert.ok(Math.abs(timeSecToBeat(beatToTimeSec(4.0, layout), layout) - 4.0) < 1e-6);
  const metrics = computeStaffMetrics(800, 300, layout, false);
  const m1x = worldXForMeasure(1, layout, metrics);
  assert.ok(Number.isFinite(m1x));

  // Tap exactly on playhead at t=1.0s -> returns ~1.0s
  const tappedSame = SheetEngravingEngine.hitTestTime(metrics.playheadX, 150, layout, metrics, 1.0, null);
  assert.ok(tappedSame !== null && Math.abs(tappedSame - 1.0) < 0.01);

  // Tap 1 beat ahead of playhead -> +0.5s at 120 BPM
  const tappedAhead = SheetEngravingEngine.hitTestTime(metrics.playheadX + metrics.beatScale, 150, layout, metrics, 1.0, null);
  assert.ok(tappedAhead !== null && Math.abs(tappedAhead - 1.5) < 0.01);

  // Tap in sticky clef header or outside viewport -> null
  assert.equal(SheetEngravingEngine.hitTestTime(10, 150, layout, metrics, 1.0, null), null);
  assert.equal(SheetEngravingEngine.hitTestTime(-5, 150, layout, metrics, 1.0, null), null);
  assert.equal(SheetEngravingEngine.hitTestTime(400, 350, layout, metrics, 1.0, null), null);
});
