import { MusicTheory } from './MusicTheory';
import { Hand, HandPracticeMode, NoteEvent } from './PianoModels';

export interface HandPositionShiftResult {
  shiftedNoteIds: Set<string>;
  leftCount: number;
  rightCount: number;
  totalCount: number;
}

interface ShiftEvent {
  notes: NoteEvent[];
  beat: number;
  thumb: number;
}

/**
 * Detects hand position shifts per hand by estimating thumb position in white-key units.
 * Matches iOS `HandPositionShift.swift` exactly.
 */
export class HandPositionShift {
  static detect(notes: ReadonlyArray<NoteEvent>, handMode: HandPracticeMode = HandPracticeMode.Both): HandPositionShiftResult {
    const shiftedNoteIds = new Set<string>();
    let leftCount = 0;
    let rightCount = 0;
    if (handMode !== HandPracticeMode.Right) {
      leftCount = HandPositionShift.detectForHand(notes, Hand.Left, shiftedNoteIds);
    }
    if (handMode !== HandPracticeMode.Left) {
      rightCount = HandPositionShift.detectForHand(notes, Hand.Right, shiftedNoteIds);
    }
    return {
      shiftedNoteIds,
      leftCount,
      rightCount,
      totalCount: leftCount + rightCount
    };
  }

  private static detectForHand(
    notes: ReadonlyArray<NoteEvent>,
    hand: Hand,
    shifted: Set<string>
  ): number {
    const ordered: NoteEvent[] = [];
    for (let i = 0; i < notes.length; i++) {
      const n = notes[i];
      if (n.hand === hand && Number.isFinite(n.startBeat) && n.finger >= 1 && n.finger <= 5) {
        ordered.push(n);
      }
    }
    ordered.sort((a, b) => {
      if (a.startBeat !== b.startBeat) {
        return a.startBeat - b.startBeat;
      }
      return a.midi - b.midi;
    });

    const direction = hand === Hand.Right ? 1.0 : -1.0;
    const events: ShiftEvent[] = [];
    let start = 0;
    while (start < ordered.length) {
      const beat = ordered[start].startBeat;
      let end = start;
      let sum = 0.0;
      const group: NoteEvent[] = [];
      while (end < ordered.length && ordered[end].startBeat - beat <= 0.03) {
        const note = ordered[end];
        const position = MusicTheory.keyCenterX(note.midi) / MusicTheory.WHITE_KEY_PITCH;
        sum += position - direction * (note.finger - 1);
        group.push(note);
        end++;
      }
      events.push({ notes: group, beat, thumb: sum / (end - start) });
      start = end;
    }

    if (events.length === 0) {
      return 0;
    }

    let thumb = events[0].thumb;
    let lastShift = -1;
    let count = 0;
    for (let index = 1; index < events.length; index++) {
      const current = events[index];
      const previous = events[index - 1];
      const distance = Math.abs(current.thumb - thumb);
      const substitution = previous.notes.length === 1
        && current.notes.length === 1
        && previous.notes[0].midi === current.notes[0].midi
        && previous.notes[0].finger !== current.notes[0].finger
        && distance >= 2;
      if (!substitution && distance < 2.5) {
        continue;
      }

      if (!substitution && current.notes.length === 1 && index + 1 < events.length) {
        const next = events[index + 1];
        if (next.beat - current.beat <= 0.6 && Math.abs(next.thumb - thumb) <= 1.2) {
          continue;
        }
      }

      if (lastShift >= 0 && index - lastShift < 2
        && current.beat - events[lastShift].beat < 1
        && distance < 5) {
        continue;
      }

      for (let k = 0; k < current.notes.length; k++) {
        shifted.add(current.notes[k].id);
      }
      thumb = current.thumb;
      lastShift = index;
      count++;
    }
    return count;
  }
}
