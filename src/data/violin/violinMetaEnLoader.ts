import { useEffect, useState } from 'react';
import { usesEnglishSongMeta, type LanguageLike } from '../../i18n/config';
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
 * once on demand when using English metadata (`en`, `ja`, `ko`, `fr`, `de`, `es`), keeping Chinese sessions free of extra bytes.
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
 * React hook returning the English Violin metadata map for non-Chinese locales
 * (loaded lazily and cached globally), or `null` in Chinese mode or while loading.
 */
export function useViolinMetaEn(
  lang: LanguageLike,
): Record<string, ViolinSongMetaEn> | null {
  const needsEn = usesEnglishSongMeta(lang);
  const [metaMap, setMetaMap] = useState<Record<string, ViolinSongMetaEn> | null>(
    () => (needsEn ? cachedViolinMetaEn : null),
  );

  useEffect(() => {
    if (!needsEn) return;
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
  }, [needsEn]);

  return needsEn ? metaMap : null;
}
