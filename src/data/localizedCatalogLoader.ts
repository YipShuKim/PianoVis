import { useEffect, useState } from 'react';
import {
  isChineseLanguage,
  resolveAppLanguage,
  type AppLanguage,
  type LanguageLike,
} from '../i18n/config';
import { formatComposerForLang } from './songMetaEnLoader';

export type CatalogInstrument = 'piano' | 'violin' | 'guitar' | 'drums';

export interface LocalizedSongCardMeta {
  t?: string;
  c?: string;
  o?: string;
  d?: string;
  f?: string[];
  g?: string;
}

export type LocalizedCatalogBundle = Readonly<Record<string, LocalizedSongCardMeta>>;

export interface LocalizedSongDetailsMeta {
  i?: string;
  p?: string[];
  e?: string;
  l?: string;
  a?: string[];
}

export type LocalizedSongDetailsBundle = Readonly<Record<string, LocalizedSongDetailsMeta>>;

const CATALOG_CACHE = new Map<string, LocalizedCatalogBundle>();
const CATALOG_PENDING = new Map<string, Promise<LocalizedCatalogBundle | null>>();

const DETAILS_CACHE = new Map<string, LocalizedSongDetailsBundle>();
const DETAILS_PENDING = new Map<string, Promise<LocalizedSongDetailsBundle | null>>();

function cacheKey(lang: AppLanguage, instrument: CatalogInstrument): string {
  return `${lang}:${instrument}`;
}

/**
 * Returns true when the active language needs a separate localized catalog JSON
 * file (`zh-Hant`, `ja`, `ko`, `fr`, `de`, `es`). Baseline `zh-Hans` and `en`
 * use existing inline Chinese and lazy English metadata bundles.
 */
export function needsLocalizedCatalog(lang: LanguageLike): boolean {
  const resolved = resolveAppLanguage(lang);
  return resolved !== 'zh-Hans' && resolved !== 'en';
}

export function getCachedLocalizedCatalog(
  lang: LanguageLike,
  instrument: CatalogInstrument,
): LocalizedCatalogBundle | null {
  if (!needsLocalizedCatalog(lang)) return null;
  const resolved = resolveAppLanguage(lang);
  return CATALOG_CACHE.get(cacheKey(resolved, instrument)) ?? null;
}

export function loadLocalizedCatalog(
  lang: LanguageLike,
  instrument: CatalogInstrument,
): Promise<LocalizedCatalogBundle | null> {
  if (!needsLocalizedCatalog(lang)) return Promise.resolve(null);
  const resolved = resolveAppLanguage(lang);
  const key = cacheKey(resolved, instrument);
  const hit = CATALOG_CACHE.get(key);
  if (hit) return Promise.resolve(hit);
  const inflight = CATALOG_PENDING.get(key);
  if (inflight) return inflight;

  if (typeof fetch !== 'function') {
    return Promise.resolve(null);
  }

  const url = `/i18n/catalog/${resolved}/${instrument}.json`;
  const promise = fetch(url, { credentials: 'same-origin' })
    .then(async (res) => {
      if (!res.ok) return null;
      const data = (await res.json()) as unknown;
      if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
      const bundle = data as LocalizedCatalogBundle;
      CATALOG_CACHE.set(key, bundle);
      CATALOG_PENDING.delete(key);
      return bundle;
    })
    .catch(() => {
      CATALOG_PENDING.delete(key);
      return null;
    });

  CATALOG_PENDING.set(key, promise);
  return promise;
}

export function getCachedLocalizedSongDetails(
  lang: LanguageLike,
  instrument: CatalogInstrument,
): LocalizedSongDetailsBundle | null {
  if (!needsLocalizedCatalog(lang)) return null;
  const resolved = resolveAppLanguage(lang);
  return DETAILS_CACHE.get(cacheKey(resolved, instrument)) ?? null;
}

export function loadLocalizedSongDetails(
  lang: LanguageLike,
  instrument: CatalogInstrument,
): Promise<LocalizedSongDetailsBundle | null> {
  if (!needsLocalizedCatalog(lang)) return Promise.resolve(null);
  const resolved = resolveAppLanguage(lang);
  const key = cacheKey(resolved, instrument);
  const hit = DETAILS_CACHE.get(key);
  if (hit) return Promise.resolve(hit);
  const inflight = DETAILS_PENDING.get(key);
  if (inflight) return inflight;

  if (typeof fetch !== 'function') {
    return Promise.resolve(null);
  }

  const url = `/i18n/catalog/${resolved}/${instrument}-details.json`;
  const promise = fetch(url, { credentials: 'same-origin' })
    .then(async (res) => {
      if (!res.ok) return null;
      const data = (await res.json()) as unknown;
      if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
      const bundle = data as LocalizedSongDetailsBundle;
      DETAILS_CACHE.set(key, bundle);
      DETAILS_PENDING.delete(key);
      return bundle;
    })
    .catch(() => {
      DETAILS_PENDING.delete(key);
      return null;
    });

  DETAILS_PENDING.set(key, promise);
  return promise;
}

export function useLocalizedCatalog(
  lang: LanguageLike,
  instrument: CatalogInstrument,
  enabled = true,
): LocalizedCatalogBundle | null {
  const needs = enabled && needsLocalizedCatalog(lang);
  const resolved = resolveAppLanguage(lang);
  const [bundle, setBundle] = useState<LocalizedCatalogBundle | null>(() =>
    needs ? getCachedLocalizedCatalog(resolved, instrument) : null,
  );

  useEffect(() => {
    if (!needs) {
      setBundle(null);
      return;
    }
    const cached = getCachedLocalizedCatalog(resolved, instrument);
    if (cached) {
      setBundle(cached);
      return;
    }
    let active = true;
    setBundle(null);
    void loadLocalizedCatalog(resolved, instrument).then((loaded) => {
      if (active) setBundle(loaded);
    });
    return () => {
      active = false;
    };
  }, [needs, resolved, instrument]);

  if (!needs) return null;
  return bundle ?? getCachedLocalizedCatalog(resolved, instrument);
}

export function useLocalizedSongDetails(
  lang: LanguageLike,
  instrument: CatalogInstrument,
  enabled = true,
): LocalizedSongDetailsBundle | null {
  const needs = enabled && needsLocalizedCatalog(lang);
  const resolved = resolveAppLanguage(lang);
  const [bundle, setBundle] = useState<LocalizedSongDetailsBundle | null>(() =>
    needs ? getCachedLocalizedSongDetails(resolved, instrument) : null,
  );

  useEffect(() => {
    if (!needs) {
      setBundle(null);
      return;
    }
    const cached = getCachedLocalizedSongDetails(resolved, instrument);
    if (cached) {
      setBundle(cached);
      return;
    }
    let active = true;
    setBundle(null);
    void loadLocalizedSongDetails(resolved, instrument).then((loaded) => {
      if (active) setBundle(loaded);
    });
    return () => {
      active = false;
    };
  }, [needs, resolved, instrument]);

  if (!needs) return null;
  return bundle ?? getCachedLocalizedSongDetails(resolved, instrument);
}

export function resolveLocalizedSongTitle(
  entry: { id: string; titleZh: string; titleEn: string },
  lang: LanguageLike,
  bundle?: LocalizedCatalogBundle | null,
): string {
  const localized = needsLocalizedCatalog(lang) ? bundle?.[entry.id]?.t : undefined;
  if (localized && localized.trim()) return localized.trim();
  return isChineseLanguage(lang)
    ? entry.titleZh || entry.titleEn
    : entry.titleEn || entry.titleZh;
}

export function resolveLocalizedSongComposer(
  songId: string,
  composer: string,
  lang: LanguageLike,
  bundle?: LocalizedCatalogBundle | null,
): string {
  const localized = needsLocalizedCatalog(lang) ? bundle?.[songId]?.c : undefined;
  if (localized && localized.trim()) return localized.trim();
  return formatComposerForLang(composer, lang);
}
