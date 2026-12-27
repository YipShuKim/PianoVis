import React, {
  createContext,
  startTransition,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type { SongCategory } from '../types/piano';
import type { ViolinCategory } from '../types/violin';
import type { GuitarCategory } from '../types/guitar';
import type { DrumCategory } from '../types/drums';
import {
  LANG_STORAGE_KEY,
  LANGUAGE_META_BY_CODE,
  LANGUAGE_METADATA,
  SUPPORTED_LANGUAGES,
  UNIVERSAL_LANGUAGE_LABEL,
  UNIVERSAL_LANGUAGE_TOOLTIP,
  detectBrowserLanguage,
  isChineseLanguage,
  normalizeAppLanguage,
  readStoredAppLanguage,
  resolveAppLanguage,
  usesEnglishSongMeta,
  type AppLanguage,
  type LanguageLike,
  type LanguageMeta,
} from './config';
import type { LocalePack, UiTextBundle } from './types';
import { LOCALE_ZH_HANS } from './locales/zh-Hans';
import { LOCALE_EN } from './locales/en';

export {
  LANG_STORAGE_KEY,
  LANGUAGE_META_BY_CODE,
  LANGUAGE_METADATA,
  SUPPORTED_LANGUAGES,
  UNIVERSAL_LANGUAGE_LABEL,
  UNIVERSAL_LANGUAGE_TOOLTIP,
  detectBrowserLanguage,
  isChineseLanguage,
  normalizeAppLanguage,
  readStoredAppLanguage,
  resolveAppLanguage,
  usesEnglishSongMeta,
  type AppLanguage,
  type LanguageLike,
  type LanguageMeta,
  type LocalePack,
  type UiTextBundle,
};

export type AppTheme = 'dark' | 'light';

export interface AppPreferencesValue {
  lang: AppLanguage;
  setLang: (next: LanguageLike) => void;
  toggleLang: () => void;
  theme: AppTheme;
  setTheme: (next: AppTheme) => void;
  toggleTheme: () => void;
  localeReady: boolean;
  localeRevision: number;
}

const THEME_STORAGE_KEY = 'pianovis.theme.v1';

const LOADED_PACKS: Partial<Record<AppLanguage, LocalePack>> = {
  'zh-Hans': LOCALE_ZH_HANS,
  en: LOCALE_EN,
};

const IN_FLIGHT_LOADERS: Partial<Record<AppLanguage, Promise<LocalePack>>> = {};

const LOCALE_LOADERS: Readonly<
  Partial<Record<AppLanguage, () => Promise<LocalePack>>>
> = {
  'zh-Hant': () => import('./locales/zh-Hant').then((m) => m.LOCALE_ZH_HANT),
  ja: () => import('./locales/ja').then((m) => m.LOCALE_JA),
  ko: () => import('./locales/ko').then((m) => m.LOCALE_KO),
  fr: () => import('./locales/fr').then((m) => m.LOCALE_FR),
  de: () => import('./locales/de').then((m) => m.LOCALE_DE),
  es: () => import('./locales/es').then((m) => m.LOCALE_ES),
};

export function isLocaleLoaded(lang: LanguageLike): boolean {
  return Boolean(LOADED_PACKS[resolveAppLanguage(lang)]);
}

/**
 * Lazily loads a locale chunk on demand with memoized caching and in-flight
 * deduplication. Baseline locales (`zh-Hans`, `en`) resolve immediately.
 */
export function ensureLocaleLoaded(lang: LanguageLike): Promise<LocalePack> {
  const code = resolveAppLanguage(lang);
  const existing = LOADED_PACKS[code];
  if (existing) {
    return Promise.resolve(existing);
  }
  const loader = LOCALE_LOADERS[code];
  if (!loader) {
    const fallback =
      LANGUAGE_META_BY_CODE[code].fallbackBundle === 'zh-Hans'
        ? LOCALE_ZH_HANS
        : LOCALE_EN;
    return Promise.resolve(fallback);
  }
  const pending = IN_FLIGHT_LOADERS[code];
  if (pending) return pending;

  const promise = loader()
    .then((pack) => {
      LOADED_PACKS[code] = pack;
      delete IN_FLIGHT_LOADERS[code];
      return pack;
    })
    .catch((err) => {
      delete IN_FLIGHT_LOADERS[code];
      throw err;
    });
  IN_FLIGHT_LOADERS[code] = promise;
  return promise;
}

export function getLocalePack(lang: LanguageLike): LocalePack {
  const code = resolveAppLanguage(lang);
  const loaded = LOADED_PACKS[code];
  if (loaded) return loaded;
  return LANGUAGE_META_BY_CODE[code].fallbackBundle === 'zh-Hans'
    ? LOCALE_ZH_HANS
    : LOCALE_EN;
}

export function getUiText(lang: LanguageLike): UiTextBundle {
  return getLocalePack(lang).ui;
}

export function getCategoryLabels(
  lang: LanguageLike,
): Readonly<Record<SongCategory, string>> {
  return getLocalePack(lang).categories.piano.labels;
}

export function getCategoryBadges(
  lang: LanguageLike,
): Readonly<Record<SongCategory, string>> {
  return getLocalePack(lang).categories.piano.badges;
}

export function getViolinCategoryLabels(
  lang: LanguageLike,
): Readonly<Record<ViolinCategory, string>> {
  return getLocalePack(lang).categories.violin.labels;
}

export function getViolinCategoryBadges(
  lang: LanguageLike,
): Readonly<Record<ViolinCategory, string>> {
  return getLocalePack(lang).categories.violin.badges;
}

export function getGuitarCategoryLabels(
  lang: LanguageLike,
): Readonly<Record<GuitarCategory, string>> {
  return getLocalePack(lang).categories.guitar.labels;
}

export function getGuitarCategoryBadges(
  lang: LanguageLike,
): Readonly<Record<GuitarCategory, string>> {
  return getLocalePack(lang).categories.guitar.badges;
}

export function getDrumCategoryLabels(
  lang: LanguageLike,
): Readonly<Record<DrumCategory, string>> {
  return getLocalePack(lang).categories.drums.labels;
}

export function getDrumCategoryBadges(
  lang: LanguageLike,
): Readonly<Record<DrumCategory, string>> {
  return getLocalePack(lang).categories.drums.badges;
}

function createCategoryProxy<T extends string>(
  getter: (lang: LanguageLike) => Readonly<Record<T, string>>,
): Readonly<Record<LanguageLike, Readonly<Record<T, string>>>> {
  return new Proxy({} as Record<LanguageLike, Readonly<Record<T, string>>>, {
    get(_target, prop) {
      if (typeof prop !== 'string') return undefined;
      return getter(prop as LanguageLike);
    },
  });
}

export const CATEGORY_LABELS_BY_LANG = createCategoryProxy(getCategoryLabels);
export const CATEGORY_BADGES_BY_LANG = createCategoryProxy(getCategoryBadges);
export const VIOLIN_CATEGORY_LABELS_BY_LANG = createCategoryProxy(getViolinCategoryLabels);
export const VIOLIN_CATEGORY_BADGES_BY_LANG = createCategoryProxy(getViolinCategoryBadges);
export const GUITAR_CATEGORY_LABELS_BY_LANG = createCategoryProxy(getGuitarCategoryLabels);
export const GUITAR_CATEGORY_BADGES_BY_LANG = createCategoryProxy(getGuitarCategoryBadges);
export const DRUM_CATEGORY_LABELS_BY_LANG = createCategoryProxy(getDrumCategoryLabels);
export const DRUM_CATEGORY_BADGES_BY_LANG = createCategoryProxy(getDrumCategoryBadges);

function readStoredTheme(): AppTheme {
  if (typeof window === 'undefined') return 'dark';
  try {
    const val = window.localStorage.getItem(THEME_STORAGE_KEY);
    return val === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

function applyDocumentPreferences(lang: AppLanguage, theme: AppTheme): void {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
  document.documentElement.lang = LANGUAGE_META_BY_CODE[lang].htmlLang;
}

if (typeof window !== 'undefined') {
  const initial = readStoredAppLanguage();
  if (!LOADED_PACKS[initial]) {
    void ensureLocaleLoaded(initial).catch(() => {
      // Fallback bundle stays active if offline on initial load
    });
  }
}

const DEFAULT_VALUE: AppPreferencesValue = {
  lang: 'zh-Hans',
  setLang: () => {},
  toggleLang: () => {},
  theme: 'dark',
  setTheme: () => {},
  toggleTheme: () => {},
  localeReady: true,
  localeRevision: 0,
};

const AppPreferencesContext = createContext<AppPreferencesValue>(DEFAULT_VALUE);

export interface AppPreferencesProviderProps {
  children: React.ReactNode;
}

export const AppPreferencesProvider: React.FC<AppPreferencesProviderProps> = ({
  children,
}) => {
  const [lang, setLangState] = useState<AppLanguage>(() => readStoredAppLanguage());
  const [theme, setThemeState] = useState<AppTheme>(readStoredTheme);
  const [localeRevision, setLocaleRevision] = useState<number>(0);

  const localeReady = Boolean(LOADED_PACKS[lang]);

  useEffect(() => {
    applyDocumentPreferences(lang, theme);
  }, [lang, theme, localeRevision]);

  useEffect(() => {
    if (LOADED_PACKS[lang]) return;
    let active = true;
    ensureLocaleLoaded(lang)
      .then(() => {
        if (active) {
          setLocaleRevision((prev) => prev + 1);
        }
      })
      .catch(() => {
        // Keep fallback pack active when offline or chunk fetch fails
      });
    return () => {
      active = false;
    };
  }, [lang]);

  const setLang = useCallback((nextInput: LanguageLike) => {
    const next = resolveAppLanguage(nextInput);
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, next);
    } catch {
      // Ignore storage quota / private mode failures
    }
    if (!LOADED_PACKS[next]) {
      void ensureLocaleLoaded(next)
        .then(() => {
          setLocaleRevision((prev) => prev + 1);
        })
        .catch(() => {
          // Ignore offline failure and use fallback bundle
        });
    }
    startTransition(() => {
      setLangState(next);
    });
  }, []);

  const toggleLang = useCallback(() => {
    setLangState((prev) => {
      const next: AppLanguage = isChineseLanguage(prev) ? 'en' : 'zh-Hans';
      try {
        window.localStorage.setItem(LANG_STORAGE_KEY, next);
      } catch {
        // Ignore storage failures
      }
      return next;
    });
  }, []);

  const setTheme = useCallback((next: AppTheme) => {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Ignore storage failures
    }
    startTransition(() => {
      setThemeState(next);
    });
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => {
      const next: AppTheme = prev === 'dark' ? 'light' : 'dark';
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // Ignore storage failures
      }
      return next;
    });
  }, []);

  const value = useMemo<AppPreferencesValue>(
    () => ({
      lang,
      setLang,
      toggleLang,
      theme,
      setTheme,
      toggleTheme,
      localeReady,
      localeRevision,
    }),
    [lang, setLang, toggleLang, theme, setTheme, toggleTheme, localeReady, localeRevision],
  );

  return React.createElement(
    AppPreferencesContext.Provider,
    { value },
    children,
  );
};

export function useAppPreferences(): AppPreferencesValue {
  return useContext(AppPreferencesContext);
}
