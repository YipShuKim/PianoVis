import type { InstrumentMode } from './catalogOrdering';

export const FAVORITES_STORAGE_KEY = 'pianovis.favorites.v1';
type Favorites = Record<InstrumentMode, readonly string[]>;

function readFavorites(): Favorites {
  const result: Favorites = { piano: [], violin: [], guitar: [], drums: [] };
  try {
    const data = JSON.parse(window.localStorage.getItem(FAVORITES_STORAGE_KEY) ?? '{}');
    for (const key of Object.keys(result) as InstrumentMode[]) {
      const list: unknown = data?.[key];
      if (Array.isArray(list)) {
        result[key] = [...new Set(list.filter((id) => typeof id === 'string' && id.trim()))];
      }
    }
  } catch {
    // 浏览器限制存储或旧数据损坏时，本次会话仍可收藏。
  }
  return result;
}

let favorites: Favorites | undefined;
const listeners = new Set<() => void>();

function refresh(event: StorageEvent) {
  if (event.key !== null && event.key !== FAVORITES_STORAGE_KEY) return;
  favorites = readFavorites();
  listeners.forEach((notify) => notify());
}

export function subscribeFavorites(notify: () => void) {
  if (!listeners.size && typeof window !== 'undefined') window.addEventListener?.('storage', refresh);
  listeners.add(notify);
  return () => {
    listeners.delete(notify);
    if (!listeners.size && typeof window !== 'undefined') window.removeEventListener?.('storage', refresh);
  };
}

export function getFavorites(instrument: InstrumentMode): readonly string[] {
  favorites ??= readFavorites();
  return favorites[instrument];
}

export function isFavorite(instrument: InstrumentMode, id: string): boolean {
  return getFavorites(instrument).includes(id);
}

export function toggleFavorite(instrument: InstrumentMode, id: string): boolean {
  if (!id.trim()) return false;
  favorites ??= readFavorites();
  const current = favorites[instrument];
  const add = !current.includes(id);
  favorites = {
    ...favorites,
    [instrument]: add ? [id, ...current] : current.filter((key) => key !== id),
  };
  try {
    window.localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(favorites));
  } catch {
    // 存储空间不足时保留内存中的选择。
  }
  listeners.forEach((notify) => notify());
  return add;
}
