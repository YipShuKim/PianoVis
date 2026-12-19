const PLAY_COUNTS_STORAGE_KEY = 'pianovis.playCounts.v1';
const DEDUP_WINDOW_MS = 3000;

export interface PlayCountEntry {
  count: number;
  lastPlayedAt: number;
}

export type PlayCountsMap = Record<string, PlayCountEntry>;

function isValidPlayCountEntry(value: unknown): value is PlayCountEntry {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return false;
  }
  const entry = value as Record<string, unknown>;
  return (
    typeof entry.count === 'number' &&
    Number.isInteger(entry.count) &&
    entry.count > 0 &&
    typeof entry.lastPlayedAt === 'number' &&
    Number.isFinite(entry.lastPlayedAt) &&
    entry.lastPlayedAt >= 0
  );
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
        result[songId] = { count: value.count, lastPlayedAt: value.lastPlayedAt };
      }
    }
  } catch {
    // Ignore storage access errors or malformed JSON
  }
  return result;
}

/**
 * Increments a song's local play count unless the same `songId` was already
 * recorded within the last 3000ms (protects against StrictMode double effects
 * and rapid remounts).
 */
export function recordSongPlay(songId: string): PlayCountsMap {
  const current = getPlayCounts();
  if (!songId) {
    return current;
  }
  const now = Date.now();
  const prev = current[songId];
  if (prev && now >= prev.lastPlayedAt && now - prev.lastPlayedAt < DEDUP_WINDOW_MS) {
    return current;
  }
  const next: PlayCountsMap = {
    ...current,
    [songId]: {
      count: (prev?.count ?? 0) + 1,
      lastPlayedAt: now,
    },
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(PLAY_COUNTS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota or restricted-mode errors
    }
  }
  return next;
}

/**
 * Computes the popularity ranking boost derived from a song's local click count.
 */
export function computeClickBoost(count: number): number {
  if (!Number.isFinite(count) || count <= 0) {
    return 0;
  }
  return Math.min(120, Math.round(18 * Math.log2(count + 1) + count * 4));
}
