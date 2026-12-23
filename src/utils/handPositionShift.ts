import type { Hand, NoteEvent, VisualizerSettings } from '../types/piano';
import { WHITE_KEY_PITCH, getKeyGeometrySpec } from './musicTheory';

export interface HandPositionShiftResult {
  shiftedNoteIds: Set<string>;
  leftCount: number;
  rightCount: number;
  totalCount: number;
}

const CHORD_ONSET_EPS_BEATS = 0.03;
const SHIFT_THRESHOLD_WHITE_KEYS = 2.5;
const SAME_KEY_SUBSTITUTION_THRESHOLD = 2.0;
const RETURN_GRACE_MAX_BEATS = 0.6;
const RETURN_ANCHOR_TOLERANCE = 1.2;
const COOLDOWN_MIN_BEATS = 1.0;
const COOLDOWN_MIN_EVENTS = 2;
const BIG_JUMP_BYPASS_THRESHOLD = 5.0;

interface HandPositionEvent {
  startBeat: number;
  notes: NoteEvent[];
  anchorPos: number;
}

/**
 * Maps a MIDI note onto continuous white-key units aligned with the 3D keyboard geometry.
 * Black keys fall naturally between their neighboring white keys.
 */
export function midiToWhiteKeyPos(midi: number): number {
  return getKeyGeometrySpec(midi).x / WHITE_KEY_PITCH;
}

function isValidFinger(finger: unknown): finger is 1 | 2 | 3 | 4 | 5 {
  return typeof finger === 'number' && Number.isInteger(finger) && finger >= 1 && finger <= 5;
}

function computeThumbAnchor(notes: readonly NoteEvent[], hand: Hand): number {
  const sign = hand === 'right' ? 1 : -1;
  let sum = 0;
  for (let i = 0; i < notes.length; i++) {
    const n = notes[i];
    sum += midiToWhiteKeyPos(n.midi) - sign * (n.finger - 1);
  }
  return sum / notes.length;
}

function groupHandEvents(
  notes: readonly NoteEvent[],
  hand: Hand,
): HandPositionEvent[] {
  const handNotes = notes
    .filter(
      (n) =>
        n &&
        n.hand === hand &&
        Number.isFinite(n.startBeat) &&
        Number.isFinite(n.midi) &&
        isValidFinger(n.finger),
    )
    .slice()
    .sort((a, b) => a.startBeat - b.startBeat || a.midi - b.midi);

  const events: HandPositionEvent[] = [];
  for (let i = 0; i < handNotes.length; i++) {
    const n = handNotes[i];
    const last = events[events.length - 1];
    if (last && Math.abs(n.startBeat - last.startBeat) <= CHORD_ONSET_EPS_BEATS) {
      last.notes.push(n);
    } else {
      events.push({ startBeat: n.startBeat, notes: [n], anchorPos: 0 });
    }
  }

  for (let i = 0; i < events.length; i++) {
    events[i].anchorPos = computeThumbAnchor(events[i].notes, hand);
  }
  return events;
}

function detectForSingleHand(
  events: readonly HandPositionEvent[],
  shiftedNoteIds: Set<string>,
): number {
  if (events.length < 2) return 0;

  let currentAnchor = events[0].anchorPos;
  let lastShiftBeat = -Infinity;
  let lastShiftIndex = -999;
  let count = 0;

  for (let i = 1; i < events.length; i++) {
    const prev = events[i - 1];
    const ev = events[i];
    const deltaAnchor = Math.abs(ev.anchorPos - currentAnchor);

    const isSameKeySubstitution =
      prev.notes.length === 1 &&
      ev.notes.length === 1 &&
      prev.notes[0].midi === ev.notes[0].midi &&
      prev.notes[0].finger !== ev.notes[0].finger &&
      deltaAnchor >= SAME_KEY_SUBSTITUTION_THRESHOLD;

    let isShiftCandidate = isSameKeySubstitution || deltaAnchor >= SHIFT_THRESHOLD_WHITE_KEYS;
    if (!isShiftCandidate) continue;

    // Ignore brief single-note ornament/stretch excursions that immediately snap back.
    if (!isSameKeySubstitution && ev.notes.length === 1 && i + 1 < events.length) {
      const next = events[i + 1];
      const dtNext = next.startBeat - ev.startBeat;
      if (
        dtNext <= RETURN_GRACE_MAX_BEATS &&
        Math.abs(next.anchorPos - currentAnchor) <= RETURN_ANCHOR_TOLERANCE
      ) {
        continue;
      }
    }

    const inCooldown =
      ev.startBeat - lastShiftBeat < COOLDOWN_MIN_BEATS &&
      i - lastShiftIndex < COOLDOWN_MIN_EVENTS;
    if (inCooldown && deltaAnchor < BIG_JUMP_BYPASS_THRESHOLD) {
      continue;
    }

    for (let k = 0; k < ev.notes.length; k++) {
      shiftedNoteIds.add(ev.notes[k].id);
    }
    currentAnchor = ev.anchorPos;
    lastShiftBeat = ev.startBeat;
    lastShiftIndex = i;
    count++;
  }

  return count;
}

/**
 * Detects textbook piano hand-position shifts (移位) from fingered note events.
 * Same five-finger position produces zero drift; crossing thumb-under/over, position jumps,
 * and same-key finger substitutions mark the arrival note(s) for circled fingering cues.
 */
export function detectHandPositionShifts(
  notes: readonly NoteEvent[],
  handMode: VisualizerSettings['handMode'] = 'both',
): HandPositionShiftResult {
  const shiftedNoteIds = new Set<string>();
  const leftCount =
    handMode === 'right'
      ? 0
      : detectForSingleHand(groupHandEvents(notes, 'left'), shiftedNoteIds);
  const rightCount =
    handMode === 'left'
      ? 0
      : detectForSingleHand(groupHandEvents(notes, 'right'), shiftedNoteIds);

  return {
    shiftedNoteIds,
    leftCount,
    rightCount,
    totalCount: leftCount + rightCount,
  };
}
