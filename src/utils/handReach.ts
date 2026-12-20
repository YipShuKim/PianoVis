import type { Hand, NoteEvent } from '../types/piano';

/** Maximum physically playable single-hand span in semitones before rescue/release. */
export const MAX_HAND_SPAN_SEMITONES = 13;

/** Maximum combined span when keeping earlier sustained chords alongside newer attacks. */
export const MAX_CROSS_BEAT_SPAN_SEMITONES = 10;

/** Maximum span permitted when dynamically rescuing edge notes onto the opposite hand. */
export const OTHER_HAND_RESCUE_MAX_SPAN = 12;

/** Maximum distance from a rescued note to the receiving hand's nearest active note. */
export const MAX_RESCUE_GAP_SEMITONES = 9;

/** Lowest MIDI pitch the right hand may dynamically rescue from the left hand (E3). */
export const MIN_RIGHT_RESCUE_MIDI = 52;

/** Highest MIDI pitch the left hand may dynamically rescue from the right hand (C5). */
export const MAX_LEFT_RESCUE_MIDI = 72;

/** Anchor window (beats) treating near-simultaneous attacks as a single chord onset. */
export const HAND_ANCHOR_WINDOW_BEATS = 0.06;

/** Maximum number of simultaneous keys pressed by one hand. */
export const MAX_HAND_POLYPHONY = 5;

interface OnsetBucket {
  repBeat: number;
  notes: NoteEvent[];
}

interface SimultaneousOverloadInfo {
  overloaded: boolean;
  cutoff: number;
  lowIdx: number;
  highIdx: number;
}

// Reusable module-level scratch buffers for zero-allocation per-frame resolution
const scratchLeftRaw: NoteEvent[] = [];
const scratchRightRaw: NoteEvent[] = [];
const scratchLeftOut: NoteEvent[] = [];
const scratchRightOut: NoteEvent[] = [];
const scratchAnchors: NoteEvent[] = [];
const scratchEarlier: NoteEvent[] = [];
const scratchTrialDst: NoteEvent[] = [];
const scratchSimInfo: SimultaneousOverloadInfo = {
  overloaded: false,
  cutoff: 0,
  lowIdx: -1,
  highIdx: -1,
};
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
 * Inspects whether a sorted-ascending note list has a genuine simultaneous onset overload
 * (`> 5` simultaneous notes or `> 13` semitones span inside the latest anchor onset window),
 * populating `scratchSimInfo` with the anchor cutoff and lowest/highest anchor indices.
 * Cross-beat stretch alone is NOT considered a simultaneous overload (earlier sustained chords
 * are released cleanly via `resolveSingleHandWholeChords` while sustain pedal holds audio).
 */
function inspectSimultaneousOverload(sorted: readonly NoteEvent[]): void {
  const len = sorted.length;
  scratchSimInfo.overloaded = false;
  scratchSimInfo.cutoff = 0;
  scratchSimInfo.lowIdx = -1;
  scratchSimInfo.highIdx = -1;
  if (len <= 1) return;

  let latestBeat = -Infinity;
  for (let i = 0; i < len; i++) {
    if (sorted[i].startBeat > latestBeat) latestBeat = sorted[i].startBeat;
  }
  const cutoff = latestBeat - HAND_ANCHOR_WINDOW_BEATS;
  let anchorCount = 0;
  let anchorMin = Infinity;
  let anchorMax = -Infinity;
  let lowIdx = -1;
  let highIdx = -1;
  for (let i = 0; i < len; i++) {
    const n = sorted[i];
    if (n.startBeat >= cutoff) {
      anchorCount++;
      if (n.midi < anchorMin) {
        anchorMin = n.midi;
        lowIdx = i;
      }
      if (n.midi > anchorMax) {
        anchorMax = n.midi;
        highIdx = i;
      }
    }
  }
  if (anchorCount <= 1) return;
  if (anchorCount > MAX_HAND_POLYPHONY || anchorMax - anchorMin > MAX_HAND_SPAN_SEMITONES) {
    scratchSimInfo.overloaded = true;
    scratchSimInfo.cutoff = cutoff;
    scratchSimInfo.lowIdx = lowIdx;
    scratchSimInfo.highIdx = highIdx;
  }
}

/**
 * Dynamically rescues edge notes from a simultaneously overloaded anchor chord (`> 13`
 * semitones or `> 5` notes at the same onset) onto an active opposite hand when:
 * - The opposite hand is already active (`dst.length > 0`; never steal onto an idle hand
 *   or pull a hand across the keyboard during an articulation gap);
 * - The candidate belongs to the source hand's current anchor onset (never steal earlier
 *   sustained notes, which belong to `resolveSingleHandWholeChords`);
 * - The candidate stays inside the receiving hand's natural register (`>= E3` for RH,
 *   `<= C5` for LH), satisfies strict non-crossing (`max(LH) < min(RH)`), and keeps the
 *   receiving hand comfortable (`<= 12` semitones if simultaneous, `<= 10` cross-beat,
 *   `<= 5` notes, and `!handNeedsRelief`).
 */
function tryRescueEdgeNotes(
  src: NoteEvent[],
  dst: NoteEvent[],
  isSrcRight: boolean,
): void {
  if (dst.length === 0 || dst.length >= MAX_HAND_POLYPHONY) return;
  inspectSimultaneousOverload(src);
  if (!scratchSimInfo.overloaded) return;

  let dstMin = dst[0].midi;
  let dstMax = dst[dst.length - 1].midi;
  let dstLatestBeat = -Infinity;
  for (let i = 0; i < dst.length; i++) {
    if (dst[i].startBeat > dstLatestBeat) dstLatestBeat = dst[i].startBeat;
  }

  while (dst.length < MAX_HAND_POLYPHONY && scratchSimInfo.overloaded) {
    const candIdx = isSrcRight ? scratchSimInfo.lowIdx : scratchSimInfo.highIdx;
    if (candIdx < 0) break;
    const candidate = src[candIdx];

    // Natural register guard: never pull RH into bass or LH into high treble
    if (isSrcRight) {
      if (candidate.midi > MAX_LEFT_RESCUE_MIDI) break;
    } else {
      if (candidate.midi < MIN_RIGHT_RESCUE_MIDI) break;
    }

    // Locate remaining inner edge among source anchor notes
    let remainingEdge = isSrcRight ? Infinity : -Infinity;
    for (let i = 0; i < src.length; i++) {
      if (i === candIdx || src[i].startBeat < scratchSimInfo.cutoff) continue;
      if (isSrcRight) {
        if (src[i].midi < remainingEdge) remainingEdge = src[i].midi;
      } else {
        if (src[i].midi > remainingEdge) remainingEdge = src[i].midi;
      }
    }
    if (!Number.isFinite(remainingEdge)) break;

    const nextDstMin = candidate.midi < dstMin ? candidate.midi : dstMin;
    const nextDstMax = candidate.midi > dstMax ? candidate.midi : dstMax;

    // Enforce strict non-crossing: max(LH) < min(RH)
    if (isSrcRight) {
      if (nextDstMax >= remainingEdge) break;
    } else {
      if (nextDstMin <= remainingEdge) break;
    }

    // Proximity check: candidate must sit comfortably near the receiving hand's active notes
    const nearestGap = isSrcRight
      ? candidate.midi - dstMax
      : dstMin - candidate.midi;
    if (nearestGap > MAX_RESCUE_GAP_SEMITONES) break;

    const isSimultaneousWithDst =
      Math.abs(candidate.startBeat - dstLatestBeat) <= HAND_ANCHOR_WINDOW_BEATS;
    const maxAllowedSpan = isSimultaneousWithDst
      ? OTHER_HAND_RESCUE_MAX_SPAN
      : MAX_CROSS_BEAT_SPAN_SEMITONES;
    if (nextDstMax - nextDstMin > maxAllowedSpan) break;

    // Never overload the receiving hand or force it to drop its own notes
    scratchTrialDst.length = 0;
    for (let i = 0; i < dst.length; i++) scratchTrialDst.push(dst[i]);
    scratchTrialDst.push(candidate);
    sortByMidiAsc(scratchTrialDst);
    if (handNeedsRelief(scratchTrialDst)) break;

    src.splice(candIdx, 1);
    dst.push(candidate);
    sortByMidiAsc(dst);
    dstMin = nextDstMin;
    dstMax = nextDstMax;
    if (candidate.startBeat > dstLatestBeat) dstLatestBeat = candidate.startBeat;

    inspectSimultaneousOverload(src);
  }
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
 * 2. Dynamically rescues edge notes ONLY from a simultaneously overloaded anchor chord
 *    (`> 13` semitones or `> 5` notes at the same onset) onto an already-active opposite
 *    hand inside its natural register (`>= E3` for RH, `<= C5` for LH), keeping `span <= 12`
 *    (or `<= 10` cross-beat), `count <= 5`, strict `max(LH) < min(RH)`, and never overloading
 *    the receiving hand. Never steals cross-beat sustains or pulls an idle opposite hand.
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
