import type { Hand, NoteEvent } from '../types/piano';

/** Maximum physically playable single-hand span in semitones before dropping stale sustains. */
export const MAX_HAND_SPAN_SEMITONES = 13;

/** Anchor window (beats) treating near-simultaneous attacks as a single chord strike. */
export const HAND_ANCHOR_WINDOW_BEATS = 0.06;

/** Maximum number of simultaneous keys pressed by one hand. */
export const MAX_HAND_POLYPHONY = 5;

// Reusable module-level scratch buffers for zero-allocation per-frame filtering
const scratchDedup: NoteEvent[] = [];
const scratchAnchors: NoteEvent[] = [];
const scratchEarlier: NoteEvent[] = [];

/**
 * Shared zero-allocation physical hand-span filter used by both `TranslucentHands3D`
 * and `PianoKeyboard3D` so score-driven lit/pressed keys match the physically pressed
 * fingertips 1:1 (preventing unreachable "ghost" lit keys while keeping audio intact):
 *
 * 1. Filters `activeNotes` to the requested `hand` and deduplicates same-MIDI notes
 *    (preferring latest `startBeat`, tie-breaking by highest `velocity`).
 * 2. If span > `MAX_HAND_SPAN_SEMITONES` (13) or count > 5, anchors on newest strikes
 *    (within `0.06` beats of `latestStartBeat`) and greedily admits earlier sustained
 *    notes closest in pitch and recency only while total span stays <= 13 semitones.
 * 3. Returns `out` sorted ascending by `midi` (`<= 5` items).
 */
export function filterPhysicalHandNotes(
  activeNotes: readonly NoteEvent[],
  hand: Hand,
  out: NoteEvent[],
): NoteEvent[] {
  out.length = 0;
  if (activeNotes.length === 0) return out;

  // 1. Collect target hand & deduplicate by MIDI (keep newest strike; tie-break highest velocity)
  scratchDedup.length = 0;
  for (let i = 0; i < activeNotes.length; i++) {
    const n = activeNotes[i];
    if (n.hand !== hand) continue;
    let foundIdx = -1;
    for (let j = 0; j < scratchDedup.length; j++) {
      if (scratchDedup[j].midi === n.midi) {
        foundIdx = j;
        break;
      }
    }
    if (foundIdx === -1) {
      scratchDedup.push(n);
    } else {
      const prev = scratchDedup[foundIdx];
      if (
        n.startBeat > prev.startBeat ||
        (n.startBeat === prev.startBeat && n.velocity > prev.velocity)
      ) {
        scratchDedup[foundIdx] = n;
      }
    }
  }

  const dedupLen = scratchDedup.length;
  if (dedupLen === 0) return out;

  let minMidi = Infinity;
  let maxMidi = -Infinity;
  let latestStartBeat = -Infinity;
  for (let i = 0; i < dedupLen; i++) {
    const n = scratchDedup[i];
    if (n.midi < minMidi) minMidi = n.midi;
    if (n.midi > maxMidi) maxMidi = n.midi;
    if (n.startBeat > latestStartBeat) latestStartBeat = n.startBeat;
  }

  // 2. Physical span filter (<= 13 semitones, <= 5 fingers)
  if (maxMidi - minMidi <= MAX_HAND_SPAN_SEMITONES && dedupLen <= MAX_HAND_POLYPHONY) {
    for (let i = 0; i < dedupLen; i++) {
      out.push(scratchDedup[i]);
    }
  } else {
    scratchAnchors.length = 0;
    scratchEarlier.length = 0;
    const anchorCutoff = latestStartBeat - HAND_ANCHOR_WINDOW_BEATS;

    for (let i = 0; i < dedupLen; i++) {
      const n = scratchDedup[i];
      if (n.startBeat >= anchorCutoff) {
        scratchAnchors.push(n);
      } else {
        scratchEarlier.push(n);
      }
    }

    if (scratchAnchors.length === 0) {
      scratchAnchors.push(scratchDedup[0]);
    }

    // Insertion-sort anchors by velocity desc, startBeat desc
    for (let i = 1; i < scratchAnchors.length; i++) {
      const cur = scratchAnchors[i];
      let j = i - 1;
      while (
        j >= 0 &&
        (scratchAnchors[j].velocity < cur.velocity ||
          (scratchAnchors[j].velocity === cur.velocity &&
            scratchAnchors[j].startBeat < cur.startBeat))
      ) {
        scratchAnchors[j + 1] = scratchAnchors[j];
        j--;
      }
      scratchAnchors[j + 1] = cur;
    }

    let keptMin = Infinity;
    let keptMax = -Infinity;
    for (let i = 0; i < scratchAnchors.length && out.length < MAX_HAND_POLYPHONY; i++) {
      const n = scratchAnchors[i];
      if (out.length === 0) {
        out.push(n);
        keptMin = n.midi;
        keptMax = n.midi;
      } else {
        const nextMin = n.midi < keptMin ? n.midi : keptMin;
        const nextMax = n.midi > keptMax ? n.midi : keptMax;
        if (nextMax - nextMin <= MAX_HAND_SPAN_SEMITONES) {
          out.push(n);
          keptMin = nextMin;
          keptMax = nextMax;
        }
      }
    }

    // Greedily admit earlier sustained notes closest in pitch & recency if still within span
    if (scratchEarlier.length > 0 && out.length < MAX_HAND_POLYPHONY) {
      const keptCenter = (keptMin + keptMax) * 0.5;
      for (let i = 1; i < scratchEarlier.length; i++) {
        const cur = scratchEarlier[i];
        const curScore =
          Math.abs(cur.midi - keptCenter) +
          Math.max(0, latestStartBeat - cur.startBeat) * 1.5;
        let j = i - 1;
        while (j >= 0) {
          const pj = scratchEarlier[j];
          const prevScore =
            Math.abs(pj.midi - keptCenter) +
            Math.max(0, latestStartBeat - pj.startBeat) * 1.5;
          if (prevScore <= curScore) break;
          scratchEarlier[j + 1] = pj;
          j--;
        }
        scratchEarlier[j + 1] = cur;
      }

      for (let i = 0; i < scratchEarlier.length && out.length < MAX_HAND_POLYPHONY; i++) {
        const n = scratchEarlier[i];
        const nextMin = n.midi < keptMin ? n.midi : keptMin;
        const nextMax = n.midi > keptMax ? n.midi : keptMax;
        if (nextMax - nextMin <= MAX_HAND_SPAN_SEMITONES) {
          out.push(n);
          keptMin = nextMin;
          keptMax = nextMax;
        }
      }
    }
  }

  // 3. Sort ascending by MIDI (insertion sort, <= 5 items)
  for (let i = 1; i < out.length; i++) {
    const cur = out[i];
    let j = i - 1;
    while (j >= 0 && out[j].midi > cur.midi) {
      out[j + 1] = out[j];
      j--;
    }
    out[j + 1] = cur;
  }

  return out;
}
