import { useEffect, useState } from 'react';
import type { GuitarSongMetaEn } from './guitarMetaEn';

export type { GuitarSongMetaEn };

let cachedGuitarMetaEn: Record<string, GuitarSongMetaEn> | null = null;
let pendingGuitarMetaEnPromise: Promise<Record<string, GuitarSongMetaEn>> | null = null;

/**
 * Returns the cached English Guitar metadata map synchronously if already loaded,
 * or `null` when still in Chinese mode or awaiting dynamic import.
 */
export function getCachedGuitarMetaEn(): Record<string, GuitarSongMetaEn> | null {
  return cachedGuitarMetaEn;
}

/**
 * Lazily loads the consolidated English Guitar metadata chunk (`guitar-meta-en`)
 * once on demand when `lang === 'en'`, keeping Chinese sessions free of English prose.
 */
export function loadGuitarMetaEn(): Promise<Record<string, GuitarSongMetaEn>> {
  if (cachedGuitarMetaEn) return Promise.resolve(cachedGuitarMetaEn);
  if (!pendingGuitarMetaEnPromise) {
    pendingGuitarMetaEnPromise = import('./guitarMetaEn')
      .then((mod) => {
        cachedGuitarMetaEn = mod.GUITAR_META_EN;
        return mod.GUITAR_META_EN;
      })
      .catch((err) => {
        pendingGuitarMetaEnPromise = null;
        throw err;
      });
  }
  return pendingGuitarMetaEnPromise;
}

/**
 * React hook returning the English Guitar metadata map when `lang === 'en'`
 * (loaded lazily and cached globally), or `null` in Chinese mode or while loading.
 */
export function useGuitarMetaEn(
  lang: 'zh' | 'en',
): Record<string, GuitarSongMetaEn> | null {
  const [metaMap, setMetaMap] = useState<Record<string, GuitarSongMetaEn> | null>(
    () => (lang === 'en' ? cachedGuitarMetaEn : null),
  );

  useEffect(() => {
    if (lang !== 'en') return;
    if (cachedGuitarMetaEn) {
      setMetaMap(cachedGuitarMetaEn);
      return;
    }
    let active = true;
    loadGuitarMetaEn()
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
