import { useEffect, useState } from 'react';
import type { ViolinSongMetaEn } from './violinMetaEn';

export type { ViolinSongMetaEn };

let cachedViolinMetaEn: Record<string, ViolinSongMetaEn> | null = null;
let pendingViolinMetaEnPromise: Promise<Record<string, ViolinSongMetaEn>> | null = null;

/**
 * Returns the cached English Violin metadata map synchronously if already loaded,
 * or `null` when still in Chinese mode or awaiting dynamic import.
 */
export function getCachedViolinMetaEn(): Record<string, ViolinSongMetaEn> | null {
  return cachedViolinMetaEn;
}

/**
 * Lazily loads the consolidated English Violin metadata chunk (`violin-meta-en`)
 * once on demand when `lang === 'en'`, keeping Chinese sessions free of English prose.
 */
export function loadViolinMetaEn(): Promise<Record<string, ViolinSongMetaEn>> {
  if (cachedViolinMetaEn) return Promise.resolve(cachedViolinMetaEn);
  if (!pendingViolinMetaEnPromise) {
    pendingViolinMetaEnPromise = import('./violinMetaEn')
      .then((mod) => {
        cachedViolinMetaEn = mod.VIOLIN_META_EN;
        return mod.VIOLIN_META_EN;
      })
      .catch((err) => {
        pendingViolinMetaEnPromise = null;
        throw err;
      });
  }
  return pendingViolinMetaEnPromise;
}

/**
 * React hook returning the English Violin metadata map when `lang === 'en'`
 * (loaded lazily and cached globally), or `null` in Chinese mode or while loading.
 */
export function useViolinMetaEn(
  lang: 'zh' | 'en',
): Record<string, ViolinSongMetaEn> | null {
  const [metaMap, setMetaMap] = useState<Record<string, ViolinSongMetaEn> | null>(
    () => (lang === 'en' ? cachedViolinMetaEn : null),
  );

  useEffect(() => {
    if (lang !== 'en') return;
    if (cachedViolinMetaEn) {
      setMetaMap(cachedViolinMetaEn);
      return;
    }
    let active = true;
    loadViolinMetaEn()
      .then((loaded) => {
        if (active) setMetaMap(loaded);
      })
      .catch(() => {
        // Silently retain fallback strings if dynamic import fails offline
      });
    return () => {
      active = false;
    };
  }, [lang]);

  return lang === 'en' ? metaMap : null;
}
