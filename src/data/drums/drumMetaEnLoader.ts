import { useEffect, useState } from 'react';
import type { DrumSongMetaEn } from './drumMetaEn';

export type { DrumSongMetaEn };

let cachedDrumMetaEn: Record<string, DrumSongMetaEn> | null = null;
let pendingDrumMetaEnPromise: Promise<Record<string, DrumSongMetaEn>> | null = null;

/**
 * Returns the cached English Drum metadata map synchronously if already loaded,
 * or `null` when still in Chinese mode or awaiting dynamic import.
 */
export function getCachedDrumMetaEn(): Record<string, DrumSongMetaEn> | null {
  return cachedDrumMetaEn;
}

/**
 * Lazily loads the consolidated English Drum metadata chunk (`drum-meta-en`)
 * once on demand when `lang === 'en'`, keeping Chinese sessions free of English prose.
 */
export function loadDrumMetaEn(): Promise<Record<string, DrumSongMetaEn>> {
  if (cachedDrumMetaEn) return Promise.resolve(cachedDrumMetaEn);
  if (!pendingDrumMetaEnPromise) {
    pendingDrumMetaEnPromise = import('./drumMetaEn')
      .then((mod) => {
        cachedDrumMetaEn = mod.DRUM_META_EN;
        return mod.DRUM_META_EN;
      })
      .catch((err) => {
        pendingDrumMetaEnPromise = null;
        throw err;
      });
  }
  return pendingDrumMetaEnPromise;
}

/**
 * React hook returning the English Drum metadata map when `lang === 'en'`
 * (loaded lazily and cached globally), or `null` in Chinese mode or while loading.
 */
export function useDrumMetaEn(
  lang: 'zh' | 'en',
): Record<string, DrumSongMetaEn> | null {
  const [metaMap, setMetaMap] = useState<Record<string, DrumSongMetaEn> | null>(
    () => (lang === 'en' ? cachedDrumMetaEn : null),
  );

  useEffect(() => {
    if (lang !== 'en') return;
    if (cachedDrumMetaEn) {
      setMetaMap(cachedDrumMetaEn);
      return;
    }
    let active = true;
    loadDrumMetaEn()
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
