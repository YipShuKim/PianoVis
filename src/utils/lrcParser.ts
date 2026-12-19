export interface LrcLine {
  timeSec: number;
  text: string;
}

export interface StoredLrcData {
  lrcText: string;
  offsetSec: number;
}

const STORAGE_PREFIX = 'pianovis.lrc.v1.';
const TIMESTAMP_RE = /\[(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?\]/g;
const METADATA_TAG_RE = /^\[(ti|ar|al|by|offset|re|ve|length|id|la|tool):/i;

/**
 * Parses standard `.lrc` lyrics text supporting `[mm:ss.xx]`, `[mm:ss.xxx]`,
 * and multiple timestamps on the same line. Strips metadata tags such as `[ti:]` / `[ar:]`.
 */
export function parseLrc(lrcText: string): LrcLine[] {
  if (!lrcText || !lrcText.trim()) return [];
  const rawLines = lrcText.replace(/\r\n?/g, '\n').split('\n');
  const parsed: LrcLine[] = [];

  for (const raw of rawLines) {
    const line = raw.trim();
    if (!line) continue;
    if (METADATA_TAG_RE.test(line)) continue;

    TIMESTAMP_RE.lastIndex = 0;
    const timestamps: number[] = [];
    let match: RegExpExecArray | null;
    while ((match = TIMESTAMP_RE.exec(line)) !== null) {
      const minutes = Number(match[1]);
      const seconds = Number(match[2]);
      const fracRaw = match[3] ?? '0';
      const frac =
        fracRaw.length === 1
          ? Number(fracRaw) / 10
          : fracRaw.length === 2
            ? Number(fracRaw) / 100
            : Number(fracRaw) / 1000;
      if (Number.isFinite(minutes) && Number.isFinite(seconds) && Number.isFinite(frac)) {
        timestamps.push(minutes * 60 + seconds + frac);
      }
    }

    if (timestamps.length === 0) continue;
    const text = line.replace(TIMESTAMP_RE, '').trim();
    if (!text) continue;

    for (const timeSec of timestamps) {
      parsed.push({ timeSec, text });
    }
  }

  parsed.sort((a, b) => a.timeSec - b.timeSec);
  return parsed;
}

export function loadStoredLrc(songId: string): StoredLrcData | null {
  if (!songId || typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${songId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredLrcData>;
    if (typeof parsed?.lrcText !== 'string') return null;
    const offsetSec =
      typeof parsed.offsetSec === 'number' && Number.isFinite(parsed.offsetSec)
        ? parsed.offsetSec
        : 0;
    return { lrcText: parsed.lrcText, offsetSec };
  } catch {
    return null;
  }
}

export function saveStoredLrc(songId: string, lrcText: string, offsetSec = 0): void {
  if (!songId || typeof window === 'undefined') return;
  try {
    const payload: StoredLrcData = {
      lrcText,
      offsetSec: Number.isFinite(offsetSec) ? offsetSec : 0,
    };
    window.localStorage.setItem(`${STORAGE_PREFIX}${songId}`, JSON.stringify(payload));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export function clearStoredLrc(songId: string): void {
  if (!songId || typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(`${STORAGE_PREFIX}${songId}`);
  } catch {
    // Ignore storage errors
  }
}
