import type { Hand, NoteEvent } from '../types/piano';

/** Maximum physically playable single-hand span in semitones before rescue/release. */
export const MAX_HAND_SPAN_SEMITONES = 13;

/** Maximum combined span when keeping earlier sustained chords alongside newer attacks. */
export const MAX_CROSS_BEAT_SPAN_SEMITONES = 10;

/** Maximum span permitted when dynamically rescuing edge notes onto the opposite hand. */
export const OTHER_HAND_RESCUE_MAX_SPAN = 12;

/** Anchor window (beats) treating near-simultaneous attacks as a single chord onset. */
export const HAND_ANCHOR_WINDOW_BEATS = 0.06;

/** Maximum number of simultaneous keys pressed by one hand. */
export const MAX_HAND_POLYPHONY = 5;

interface OnsetBucket {
  repBeat: number;
  notes: NoteEvent[];
}

// Reusable module-level scratch buffers for zero-allocation per-frame resolution
const scratchLeftRaw: NoteEvent[] = [];
const scratchRightRaw: NoteEvent[] = [];
const scratchLeftOut: NoteEvent[] = [];
const scratchRightOut: NoteEvent[] = [];
const scratchAnchors: NoteEvent[] = [];
const scratchEarlier: NoteEvent[] = [];
const scratchBucketPool: OnsetBucket[] = Array.from({ length: 16 }, () => ({
  repBeat: 0,
  notes: [],
}));
const scratchBuckets: OnsetBucket[] = [];
const scratchBucketOrder: number[] = [];

function dedupHand(
  activeNotes: readonly NoteEvent[],
  hand: Hand,
  out: NoteEvent[],
): void {
  out.length = 0;
  for (let i = 0; i < activeNotes.length; i++) {
    const n = activeNotes[i];
    if (n.hand !== hand) continue;
    let foundIdx = -1;
    for (let j = 0; j < out.length; j++) {
      if (out[j].midi === n.midi) {
        foundIdx = j;
        break;
      }
    }
    if (foundIdx === -1) {
      out.push(n);
    } else {
      const prev = out[foundIdx];
      if (
        n.startBeat > prev.startBeat ||
        (n.startBeat === prev.startBeat && n.velocity > prev.velocity)
      ) {
        out[foundIdx] = n;
      }
    }
  }
}

function sortByMidiAsc(arr: NoteEvent[]): void {
  for (let i = 1; i < arr.length; i++) {
    const cur = arr[i];
    let j = i - 1;
    while (j >= 0 && arr[j].midi > cur.midi) {
      arr[j + 1] = arr[j];
      j--;
    }
    arr[j + 1] = cur;
  }
}

/**
 * Checks whether a sorted-ascending note list exceeds single-hand span (>13),
 * polyphony (>5), or cross-beat stretch (>10 between anchor onset & earlier sustains).
 */
function handNeedsRelief(sorted: readonly NoteEvent[]): boolean {
  const len = sorted.length;
  if (len <= 1) return false;
  if (len > MAX_HAND_POLYPHONY) return true;
  if (sorted[len - 1].midi - sorted[0].midi > MAX_HAND_SPAN_SEMITONES) return true;

  let latestBeat = -Infinity;
  for (let i = 0; i < len; i++) {
    if (sorted[i].startBeat > latestBeat) latestBeat = sorted[i].startBeat;
  }
  const cutoff = latestBeat - HAND_ANCHOR_WINDOW_BEATS;
  let anchorMin = Infinity;
  let anchorMax = -Infinity;
  let hasEarlier = false;
  for (let i = 0; i < len; i++) {
    const n = sorted[i];
    if (n.startBeat >= cutoff) {
      if (n.midi < anchorMin) anchorMin = n.midi;
      if (n.midi > anchorMax) anchorMax = n.midi;
    } else {
      hasEarlier = true;
    }
  }
  if (!hasEarlier) return false;

  for (let i = 0; i < len; i++) {
    const n = sorted[i];
    if (n.startBeat >= cutoff) continue;
    const nextMin = n.midi < anchorMin ? n.midi : anchorMin;
    const nextMax = n.midi > anchorMax ? n.midi : anchorMax;
    if (nextMax - nextMin > MAX_CROSS_BEAT_SPAN_SEMITONES) return true;
  }
  return false;
}

/**
 * Dynamically rescues edge notes from an overloaded hand onto the opposite hand
 * when the opposite hand stays within `OTHER_HAND_RESCUE_MAX_SPAN` (12 semitones),
 * `MAX_HAND_POLYPHONY` (5), and strictly non-crossing `max(LH) < min(RH)`.
 */
function tryRescueEdgeNotes(
  src: NoteEvent[],
  dst: NoteEvent[],
  isSrcRight: boolean,
): void {
  if (!handNeedsRelief(src)) return;
  if (dst.length >= MAX_HAND_POLYPHONY) return;

  let dstMin = dst.length > 0 ? dst[0].midi : Infinity;
  let dstMax = dst.length > 0 ? dst[dst.length - 1].midi : -Infinity;

  while (src.length > 1 && dst.length < MAX_HAND_POLYPHONY && handNeedsRelief(src)) {
    const candidate = isSrcRight ? src[0] : src[src.length - 1];
    const remainingEdge = isSrcRight ? src[1].midi : src[src.length - 2].midi;

    const nextDstMin = candidate.midi < dstMin ? candidate.midi : dstMin;
    const nextDstMax = candidate.midi > dstMax ? candidate.midi : dstMax;

    // Enforce strict non-crossing: max(LH) < min(RH)
    if (isSrcRight) {
      if (nextDstMax >= remainingEdge) break;
    } else {
      if (nextDstMin <= remainingEdge) break;
    }

    if (nextDstMax - nextDstMin > OTHER_HAND_RESCUE_MAX_SPAN) break;

    if (isSrcRight) {
      src.shift();
      dst.push(candidate);
    } else {
      src.pop();
      dst.unshift(candidate);
    }
    dstMin = nextDstMin;
    dstMax = nextDstMax;
  }

  if (dst.length > 1) sortByMidiAsc(dst);
}

/**
 * Resolves a single hand using whole-chord consistent release:
 * - Always anchors on the newest chord onset (within `0.06` beats of `latestStartBeat`).
 * - Groups earlier sustained notes into `0.06`-beat chord buckets.
 * - Admits an earlier bucket ONLY if ALL of its notes fit together within
 *   `MAX_CROSS_BEAT_SPAN_SEMITONES` (10) and `MAX_HAND_POLYPHONY` (5).
 *   Otherwise releases the entire chord bucket together (audio/sustain pedal continues).
 */
function resolveSingleHandWholeChords(
  src: readonly NoteEvent[],
  out: NoteEvent[],
): void {
  out.length = 0;
  const len = src.length;
  if (len === 0) return;

  if (!handNeedsRelief(src)) {
    for (let i = 0; i < len; i++) {
      out.push(src[i]);
    }
    return;
  }

  let latestStartBeat = -Infinity;
  for (let i = 0; i < len; i++) {
    if (src[i].startBeat > latestStartBeat) latestStartBeat = src[i].startBeat;
  }
  const anchorCutoff = latestStartBeat - HAND_ANCHOR_WINDOW_BEATS;

  scratchAnchors.length = 0;
  scratchEarlier.length = 0;
  for (let i = 0; i < len; i++) {
    const n = src[i];
    if (n.startBeat >= anchorCutoff) {
      scratchAnchors.push(n);
    } else {
      scratchEarlier.push(n);
    }
  }

  if (scratchAnchors.length === 0) {
    scratchAnchors.push(src[0]);
  }

  // Sort anchor onset by velocity desc, startBeat desc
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

  // Group earlier sustained notes into 0.06-beat onset buckets (all-or-nothing retention)
  if (scratchEarlier.length > 0 && out.length < MAX_HAND_POLYPHONY) {
    // Sort earlier notes by startBeat desc so newest chord buckets form cleanly
    for (let i = 1; i < scratchEarlier.length; i++) {
      const cur = scratchEarlier[i];
      let j = i - 1;
      while (j >= 0 && scratchEarlier[j].startBeat < cur.startBeat) {
        scratchEarlier[j + 1] = scratchEarlier[j];
        j--;
      }
      scratchEarlier[j + 1] = cur;
    }

    scratchBuckets.length = 0;
    scratchBucketOrder.length = 0;
    let poolUsed = 0;

    for (let i = 0; i < scratchEarlier.length; i++) {
      const n = scratchEarlier[i];
      let bucket: OnsetBucket | null = null;
      for (let b = 0; b < scratchBuckets.length; b++) {
        if (Math.abs(scratchBuckets[b].repBeat - n.startBeat) <= HAND_ANCHOR_WINDOW_BEATS) {
          bucket = scratchBuckets[b];
          break;
        }
      }
      if (!bucket) {
        if (poolUsed >= scratchBucketPool.length) {
          scratchBucketPool.push({ repBeat: 0, notes: [] });
        }
        bucket = scratchBucketPool[poolUsed++];
        bucket.repBeat = n.startBeat;
        bucket.notes.length = 0;
        scratchBuckets.push(bucket);
      }
      bucket.notes.push(n);
    }

    const keptCenter = (keptMin + keptMax) * 0.5;
    // Order buckets by recency desc, tie-break closeness to keptCenter
    for (let b = 0; b < scratchBuckets.length; b++) {
      scratchBucketOrder.push(b);
    }
    for (let i = 1; i < scratchBucketOrder.length; i++) {
      const curIdx = scratchBucketOrder[i];
      const curB = scratchBuckets[curIdx];
      let curDist = 0;
      for (let k = 0; k < curB.notes.length; k++) {
        curDist += Math.abs(curB.notes[k].midi - keptCenter);
      }
      curDist /= curB.notes.length;

      let j = i - 1;
      while (j >= 0) {
        const prevB = scratchBuckets[scratchBucketOrder[j]];
        const beatDiff = curB.repBeat - prevB.repBeat;
        if (beatDiff < -1e-6) break;
        if (Math.abs(beatDiff) <= 1e-6) {
          let prevDist = 0;
          for (let k = 0; k < prevB.notes.length; k++) {
            prevDist += Math.abs(prevB.notes[k].midi - keptCenter);
          }
          prevDist /= prevB.notes.length;
          if (prevDist <= curDist) break;
        }
        scratchBucketOrder[j + 1] = scratchBucketOrder[j];
        j--;
      }
      scratchBucketOrder[j + 1] = curIdx;
    }

    for (let i = 0; i < scratchBucketOrder.length; i++) {
      const bNotes = scratchBuckets[scratchBucketOrder[i]].notes;
      if (out.length + bNotes.length > MAX_HAND_POLYPHONY) continue;

      let nextMin = keptMin;
      let nextMax = keptMax;
      for (let k = 0; k < bNotes.length; k++) {
        const m = bNotes[k].midi;
        if (m < nextMin) nextMin = m;
        if (m > nextMax) nextMax = m;
      }
      // Whole-chord retention: keep ALL notes of this earlier chord, or release ALL together
      if (nextMax - nextMin <= MAX_CROSS_BEAT_SPAN_SEMITONES) {
        for (let k = 0; k < bNotes.length; k++) {
          out.push(bNotes[k]);
        }
        keptMin = nextMin;
        keptMax = nextMax;
      }
    }
  }

  sortByMidiAsc(out);
}

/**
 * Shared zero-allocation two-hand physical reach resolver used by `PianoKeyboard3D`,
 * `TranslucentHands3D`, and `WaterfallNotes3D` so pressed keys, glowing strike sparks,
 * and translucent fingertips stay 1:1 synchronized:
 *
 * 1. Deduplicates each hand by MIDI (prefer latest `startBeat`, then highest `velocity`).
 * 2. Dynamically rescues edge notes onto the opposite hand when the source hand is
 *    overloaded (>13 semitones, >5 notes, or >10 cross-beat stretch) and the opposite
 *    hand can play them cleanly (`span <= 12`, `count <= 5`, strict `max(LH) < min(RH)`).
 * 3. Releases remaining unreachable earlier sustained chords **whole** (all-or-nothing
 *    by `0.06`-beat onset bucket) when cross-beat span exceeds 10 semitones or polyphony > 5.
 * 4. Audio in `PlaybackEngine` remains 100% full duration (sustain pedal holds released notes).
 */
export function resolvePhysicalTwoHandNotes(
  activeNotes: readonly NoteEvent[],
  outLeft: NoteEvent[],
  outRight: NoteEvent[],
): void {
  outLeft.length = 0;
  outRight.length = 0;
  if (activeNotes.length === 0) return;

  dedupHand(activeNotes, 'left', scratchLeftRaw);
  dedupHand(activeNotes, 'right', scratchRightRaw);
  sortByMidiAsc(scratchLeftRaw);
  sortByMidiAsc(scratchRightRaw);

  // Dynamic cross-hand rescue (avoid rescuing back into a hand that itself needs relief)
  tryRescueEdgeNotes(scratchRightRaw, scratchLeftRaw, true);
  tryRescueEdgeNotes(scratchLeftRaw, scratchRightRaw, false);

  resolveSingleHandWholeChords(scratchLeftRaw, outLeft);
  resolveSingleHandWholeChords(scratchRightRaw, outRight);
}

/** Backward-compatible single-hand wrapper around `resolvePhysicalTwoHandNotes`. */
export function filterPhysicalHandNotes(
  activeNotes: readonly NoteEvent[],
  hand: Hand,
  out: NoteEvent[],
): NoteEvent[] {
  resolvePhysicalTwoHandNotes(activeNotes, scratchLeftOut, scratchRightOut);
  const src = hand === 'left' ? scratchLeftOut : scratchRightOut;
  out.length = 0;
  for (let i = 0; i < src.length; i++) {
    out.push(src[i]);
  }
  return out;
}
