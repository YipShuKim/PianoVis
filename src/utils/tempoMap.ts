import type { TempoChange } from '../types/piano';

export interface TempoSegment {
  startBeat: number;
  startSec: number;
  bpm: number;
  secPerBeat: number;
}

export interface TempoMap {
  baseBpm: number;
  baseSecPerBeat: number;
  baseBeatsPerSec: number;
  isConstant: boolean;
  segments: readonly TempoSegment[];
}

const BEAT_DEDUP_EPS = 1e-6;

function normalizeBaseBpm(baseBpm: number): number {
  return Number.isFinite(baseBpm) && baseBpm > 0 ? baseBpm : 120;
}

export function createTempoMap(
  baseBpm: number,
  tempoChanges?: readonly TempoChange[],
): TempoMap {
  const safeBaseBpm = normalizeBaseBpm(baseBpm);
  const baseSecPerBeat = 60 / safeBaseBpm;
  const baseBeatsPerSec = safeBaseBpm / 60;

  if (!tempoChanges || tempoChanges.length === 0) {
    return {
      baseBpm: safeBaseBpm,
      baseSecPerBeat,
      baseBeatsPerSec,
      isConstant: true,
      segments: [],
    };
  }

  const valid = tempoChanges
    .filter(
      (c) =>
        c &&
        Number.isFinite(c.beat) &&
        c.beat >= 0 &&
        Number.isFinite(c.bpm) &&
        c.bpm > 0,
    )
    .map((c, idx) => ({ beat: c.beat, bpm: c.bpm, idx }))
    .sort((a, b) => a.beat - b.beat || a.idx - b.idx);

  if (valid.length === 0) {
    return {
      baseBpm: safeBaseBpm,
      baseSecPerBeat,
      baseBeatsPerSec,
      isConstant: true,
      segments: [],
    };
  }

  // Deduplicate equal beats so the last change at a beat wins.
  const dedup: { beat: number; bpm: number }[] = [];
  for (let i = 0; i < valid.length; i++) {
    const item = valid[i];
    const last = dedup[dedup.length - 1];
    if (last && Math.abs(item.beat - last.beat) < BEAT_DEDUP_EPS) {
      last.bpm = item.bpm;
    } else {
      dedup.push({ beat: item.beat, bpm: item.bpm });
    }
  }

  const segments: TempoSegment[] = [];
  if (dedup[0].beat > BEAT_DEDUP_EPS) {
    segments.push({
      startBeat: 0,
      startSec: 0,
      bpm: safeBaseBpm,
      secPerBeat: baseSecPerBeat,
    });
  }

  for (let i = 0; i < dedup.length; i++) {
    const item = dedup[i];
    const prev = segments[segments.length - 1];
    const startSec = prev
      ? prev.startSec + (item.beat - prev.startBeat) * prev.secPerBeat
      : 0;
    segments.push({
      startBeat: prev ? item.beat : 0,
      startSec,
      bpm: item.bpm,
      secPerBeat: 60 / item.bpm,
    });
  }

  return {
    baseBpm: safeBaseBpm,
    baseSecPerBeat,
    baseBeatsPerSec,
    isConstant: false,
    segments,
  };
}

function findSegmentByBeat(segments: readonly TempoSegment[], beat: number): TempoSegment {
  let lo = 0;
  let hi = segments.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >>> 1;
    if (segments[mid].startBeat <= beat + BEAT_DEDUP_EPS) {
      lo = mid;
    } else {
      hi = mid - 1;
    }
  }
  return segments[lo];
}

function findSegmentBySec(segments: readonly TempoSegment[], sec: number): TempoSegment {
  let lo = 0;
  let hi = segments.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >>> 1;
    if (segments[mid].startSec <= sec + 1e-9) {
      lo = mid;
    } else {
      hi = mid - 1;
    }
  }
  return segments[lo];
}

export function beatToBaseSec(map: TempoMap, beat: number): number {
  const safeBeat = Number.isFinite(beat) ? Math.max(0, beat) : 0;
  if (map.isConstant) {
    return safeBeat * map.baseSecPerBeat;
  }
  const seg = findSegmentByBeat(map.segments, safeBeat);
  return seg.startSec + (safeBeat - seg.startBeat) * seg.secPerBeat;
}

export function baseSecToBeat(map: TempoMap, sec: number): number {
  const safeSec = Number.isFinite(sec) ? Math.max(0, sec) : 0;
  if (map.isConstant) {
    return safeSec * map.baseBeatsPerSec;
  }
  const seg = findSegmentBySec(map.segments, safeSec);
  return seg.startBeat + (safeSec - seg.startSec) / seg.secPerBeat;
}

export function bpmAtBeat(map: TempoMap, beat: number): number {
  if (map.isConstant) {
    return map.baseBpm;
  }
  const safeBeat = Number.isFinite(beat) ? Math.max(0, beat) : 0;
  return findSegmentByBeat(map.segments, safeBeat).bpm;
}
