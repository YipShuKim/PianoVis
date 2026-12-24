const PLAY_COUNTS_STORAGE_KEY = 'pianovis.playCounts.v1';
const DEDUP_WINDOW_MS = 3000;
const MAX_TICK_DELTA_SEC = 1.5;
const PERIODIC_FLUSH_SEC = 5.0;
const MIN_FLUSH_SEC = 0.25;

export interface PlayCountEntry {
  count: number;
  lastPlayedAt: number;
  playedSeconds?: number;
}

export type PlayCountsMap = Record<string, PlayCountEntry>;

type PlayCountsListener = (map: PlayCountsMap) => void;
const listeners = new Set<PlayCountsListener>();

function notifyListeners(map: PlayCountsMap): void {
  for (const listener of listeners) {
    try {
      listener(map);
    } catch {
      // Ignore subscriber errors so persistence still completes.
    }
  }
}

export function subscribePlayCounts(listener: PlayCountsListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function isValidPlayCountEntry(value: unknown): value is PlayCountEntry {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return false;
  }
  const entry = value as Record<string, unknown>;
  const validCount =
    typeof entry.count === 'number' &&
    Number.isInteger(entry.count) &&
    entry.count >= 0;
  const validPlayedSeconds =
    entry.playedSeconds === undefined ||
    (typeof entry.playedSeconds === 'number' &&
      Number.isFinite(entry.playedSeconds) &&
      entry.playedSeconds >= 0);
  const validLastPlayedAt =
    typeof entry.lastPlayedAt === 'number' &&
    Number.isFinite(entry.lastPlayedAt) &&
    entry.lastPlayedAt >= 0;
  if (!validCount || !validPlayedSeconds || !validLastPlayedAt) {
    return false;
  }
  const secs = typeof entry.playedSeconds === 'number' ? entry.playedSeconds : 0;
  return (entry.count as number) > 0 || secs > 0;
}

function persistPlayCounts(next: PlayCountsMap): void {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(PLAY_COUNTS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota or restricted-mode errors
    }
  }
  notifyListeners(next);
}

/**
 * Reads sanitized local play counts from `localStorage`.
 * Always fails soft to an empty map in restricted or corrupted storage contexts.
 */
export function getPlayCounts(): PlayCountsMap {
  const result: PlayCountsMap = {};
  if (typeof window === 'undefined') {
    return result;
  }
  try {
    const raw = window.localStorage.getItem(PLAY_COUNTS_STORAGE_KEY);
    if (!raw) return result;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return result;
    }
    for (const [songId, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (songId && isValidPlayCountEntry(value)) {
        const sanitized: PlayCountEntry = {
          count: value.count,
          lastPlayedAt: value.lastPlayedAt,
        };
        if (typeof value.playedSeconds === 'number' && value.playedSeconds > 0) {
          sanitized.playedSeconds = value.playedSeconds;
        }
        result[songId] = sanitized;
      }
    }
  } catch {
    // Ignore storage access errors or malformed JSON
  }
  return result;
}

/**
 * Increments a song's local play count unless the same `songId` was already
 * recorded within the last 3000ms (kept for compatibility with direct callers).
 */
export function recordSongPlay(songId: string): PlayCountsMap {
  const current = getPlayCounts();
  if (!songId) {
    return current;
  }
  const now = Date.now();
  const prev = current[songId];
  if (prev && prev.count > 0 && now >= prev.lastPlayedAt && now - prev.lastPlayedAt < DEDUP_WINDOW_MS) {
    return current;
  }
  const entry: PlayCountEntry = {
    count: (prev?.count ?? 0) + 1,
    lastPlayedAt: now,
  };
  if (prev?.playedSeconds && prev.playedSeconds > 0) {
    entry.playedSeconds = prev.playedSeconds;
  }
  const next: PlayCountsMap = {
    ...current,
    [songId]: entry,
  };
  persistPlayCounts(next);
  return next;
}

/**
 * Persists incremental active playback seconds and optionally increments the
 * completed play count (once active playback crosses 50% of the song length).
 */
export function recordPlaybackProgress(
  songId: string,
  deltaSeconds: number,
  incrementCount: boolean,
  now: number = Date.now(),
): PlayCountsMap {
  const current = getPlayCounts();
  if (!songId) {
    return current;
  }
  const safeDelta = Number.isFinite(deltaSeconds) && deltaSeconds > 0 ? deltaSeconds : 0;
  if (safeDelta <= 0 && !incrementCount) {
    return current;
  }
  const prev = current[songId];
  const nextSeconds = (prev?.playedSeconds ?? 0) + safeDelta;
  const nextCount = (prev?.count ?? 0) + (incrementCount ? 1 : 0);
  const entry: PlayCountEntry = {
    count: nextCount,
    lastPlayedAt: now,
  };
  if (nextSeconds > 0) {
    entry.playedSeconds = Math.round(nextSeconds * 100) / 100;
  }
  const next: PlayCountsMap = {
    ...current,
    [songId]: entry,
  };
  persistPlayCounts(next);
  return next;
}

/**
 * Computes the popularity ranking boost derived from completed play counts (>=50% length).
 */
export function computeClickBoost(count: number): number {
  if (!Number.isFinite(count) || count <= 0) {
    return 0;
  }
  return Math.min(120, Math.round(18 * Math.log2(count + 1) + count * 4));
}

/**
 * Computes the softer popularity boost derived from active preview seconds (<50% length).
 * Always strictly below the minimum completed-play boost (22) so >=50% plays outrank previews.
 */
export function computeSecondsBoost(playedSeconds: number): number {
  if (!Number.isFinite(playedSeconds) || playedSeconds <= 0) {
    return 0;
  }
  return Math.min(18, Math.round(2.5 * Math.log2(playedSeconds + 1) + Math.min(playedSeconds, 180) * 0.03));
}

/**
 * Unified popularity boost: >=50% completed plays rank by count; <50% previews rank by seconds.
 */
export function computePlayBoost(entry?: PlayCountEntry): number {
  if (!entry) return 0;
  if (entry.count > 0) return computeClickBoost(entry.count);
  const secs = entry.playedSeconds ?? 0;
  if (secs > 0) return computeSecondsBoost(secs);
  return 0;
}

export interface PlaybackProgressTracker {
  tick: (
    isPlaying: boolean,
    currentTimeSec: number,
    totalDurationSec: number,
    nowSec: number,
  ) => void;
  finishCycle: (nowSec: number) => void;
  dispose: (nowSec: number) => void;
}

/**
 * Tracks active playback duration per cycle. Accumulates seconds only while playing,
 * credits one play count when active playback crosses 50% of the song length, and
 * resets the cycle after a completed/looped playback so replays count accurately.
 */
export function createPlaybackProgressTracker(
  songId: string,
  initialTotalDurationSec: number,
  onCommit: (deltaSec: number, incrementCount: boolean) => void = (deltaSec, incrementCount) => {
    recordPlaybackProgress(songId, deltaSec, incrementCount);
  },
): PlaybackProgressTracker {
  let totalDurationSec = Number.isFinite(initialTotalDurationSec) && initialTotalDurationSec > 0
    ? initialTotalDurationSec
    : 0;
  let sessionPlayedSec = 0;
  let unflushedSec = 0;
  let creditedInCycle = false;
  let lastTickSec: number | null = null;
  let lastPlayheadSec = 0;

  const thresholdSec = () => Math.max(1.0, totalDurationSec * 0.5);

  const flush = (forceMin: boolean) => {
    const threshold = thresholdSec();
    if (!creditedInCycle && sessionPlayedSec >= threshold) {
      creditedInCycle = true;
      const delta = unflushedSec;
      unflushedSec = 0;
      onCommit(delta, true);
      return;
    }
    if (unflushedSec >= (forceMin ? MIN_FLUSH_SEC : PERIODIC_FLUSH_SEC)) {
      const delta = unflushedSec;
      unflushedSec = 0;
      onCommit(delta, false);
    }
  };

  const clampDt = (nowSec: number) => {
    if (lastTickSec === null || !Number.isFinite(nowSec)) return 0;
    const raw = nowSec - lastTickSec;
    if (!Number.isFinite(raw) || raw <= 0) return 0;
    return Math.min(MAX_TICK_DELTA_SEC, raw);
  };

  return {
    tick(isPlaying, currentTimeSec, reportedTotalDurationSec, nowSec) {
      if (Number.isFinite(reportedTotalDurationSec) && reportedTotalDurationSec > 0) {
        totalDurationSec = reportedTotalDurationSec;
      }
      const threshold = thresholdSec();
      const safePlayhead = Number.isFinite(currentTimeSec) ? Math.max(0, currentTimeSec) : 0;

      if (isPlaying) {
        if (lastTickSec !== null) {
          if (
            lastPlayheadSec >= threshold &&
            totalDurationSec > 0 &&
            safePlayhead < totalDurationSec * 0.15
          ) {
            sessionPlayedSec = 0;
            creditedInCycle = false;
          }
          const dt = clampDt(nowSec);
          sessionPlayedSec += dt;
          unflushedSec += dt;
          flush(false);
        }
        lastTickSec = nowSec;
        lastPlayheadSec = safePlayhead;
      } else {
        if (lastTickSec !== null) {
          const dt = clampDt(nowSec);
          sessionPlayedSec += dt;
          unflushedSec += dt;
          lastTickSec = null;
        }
        flush(true);
        if (
          totalDurationSec > 0 &&
          (safePlayhead >= totalDurationSec - 0.25 ||
            (lastPlayheadSec >= threshold && safePlayhead < totalDurationSec * 0.15))
        ) {
          sessionPlayedSec = 0;
          creditedInCycle = false;
        }
        lastPlayheadSec = safePlayhead;
      }
    },

    finishCycle(nowSec) {
      if (lastTickSec !== null) {
        const dt = clampDt(nowSec);
        sessionPlayedSec += dt;
        unflushedSec += dt;
        lastTickSec = null;
      }
      flush(true);
      sessionPlayedSec = 0;
      creditedInCycle = false;
      lastPlayheadSec = 0;
    },

    dispose(nowSec) {
      if (lastTickSec !== null) {
        const dt = clampDt(nowSec);
        sessionPlayedSec += dt;
        unflushedSec += dt;
        lastTickSec = null;
      }
      flush(true);
    },
  };
}
