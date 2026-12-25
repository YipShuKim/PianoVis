export const LANG_STORAGE_KEY = 'pianovis.lang.v1';

export const UNIVERSAL_LANGUAGE_LABEL = 'Language';
export const UNIVERSAL_LANGUAGE_TOOLTIP = 'Language · 语言 · 言語 · 언어';

export const SUPPORTED_LANGUAGES = [
  'zh-Hans',
  'zh-Hant',
  'en',
  'ja',
  'ko',
  'fr',
  'de',
  'es',
] as const;

export type AppLanguage = (typeof SUPPORTED_LANGUAGES)[number];

/** Backward-compatible input type accepting legacy `'zh'` alongside BCP 47 tags. */
export type LanguageLike = AppLanguage | 'zh';

export interface LanguageMeta {
  code: AppLanguage;
  nativeName: string;
  internationalName: string;
  shortLabel: string;
  htmlLang: AppLanguage;
  collatorLocale: AppLanguage;
  isChinese: boolean;
  fallbackBundle: 'zh-Hans' | 'en';
}

export const LANGUAGE_METADATA: readonly LanguageMeta[] = [
  {
    code: 'zh-Hans',
    nativeName: '简体中文',
    internationalName: 'Simplified Chinese',
    shortLabel: '简体',
    htmlLang: 'zh-Hans',
    collatorLocale: 'zh-Hans',
    isChinese: true,
    fallbackBundle: 'zh-Hans',
  },
  {
    code: 'zh-Hant',
    nativeName: '繁體中文',
    internationalName: 'Traditional Chinese',
    shortLabel: '繁體',
    htmlLang: 'zh-Hant',
    collatorLocale: 'zh-Hant',
    isChinese: true,
    fallbackBundle: 'zh-Hans',
  },
  {
    code: 'en',
    nativeName: 'English',
    internationalName: 'English',
    shortLabel: 'EN',
    htmlLang: 'en',
    collatorLocale: 'en',
    isChinese: false,
    fallbackBundle: 'en',
  },
  {
    code: 'ja',
    nativeName: '日本語',
    internationalName: 'Japanese',
    shortLabel: '日本語',
    htmlLang: 'ja',
    collatorLocale: 'ja',
    isChinese: false,
    fallbackBundle: 'en',
  },
  {
    code: 'ko',
    nativeName: '한국어',
    internationalName: 'Korean',
    shortLabel: '한국어',
    htmlLang: 'ko',
    collatorLocale: 'ko',
    isChinese: false,
    fallbackBundle: 'en',
  },
  {
    code: 'fr',
    nativeName: 'Français',
    internationalName: 'French',
    shortLabel: 'FR',
    htmlLang: 'fr',
    collatorLocale: 'fr',
    isChinese: false,
    fallbackBundle: 'en',
  },
  {
    code: 'de',
    nativeName: 'Deutsch',
    internationalName: 'German',
    shortLabel: 'DE',
    htmlLang: 'de',
    collatorLocale: 'de',
    isChinese: false,
    fallbackBundle: 'en',
  },
  {
    code: 'es',
    nativeName: 'Español',
    internationalName: 'Spanish',
    shortLabel: 'ES',
    htmlLang: 'es',
    collatorLocale: 'es',
    isChinese: false,
    fallbackBundle: 'en',
  },
] as const;

export const LANGUAGE_META_BY_CODE: Readonly<Record<AppLanguage, LanguageMeta>> = {
  'zh-Hans': LANGUAGE_METADATA[0],
  'zh-Hant': LANGUAGE_METADATA[1],
  en: LANGUAGE_METADATA[2],
  ja: LANGUAGE_METADATA[3],
  ko: LANGUAGE_METADATA[4],
  fr: LANGUAGE_METADATA[5],
  de: LANGUAGE_METADATA[6],
  es: LANGUAGE_METADATA[7],
};

const EXACT_TAG_MAP: Readonly<Record<string, AppLanguage>> = {
  'zh-hans': 'zh-Hans',
  'zh-hant': 'zh-Hant',
  zh: 'zh-Hans',
  en: 'en',
  ja: 'ja',
  ko: 'ko',
  fr: 'fr',
  de: 'de',
  es: 'es',
};

const TRADITIONAL_SUBTAGS = new Set(['hant', 'tw', 'hk', 'mo']);

/**
 * Normalizes any BCP 47 tag or legacy stored language value into one of our
 * region-neutral standard `AppLanguage` tags, or `null` if unsupported.
 */
export function normalizeAppLanguage(
  raw: string | null | undefined,
): AppLanguage | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().toLowerCase().replace(/_/g, '-');
  if (!cleaned) return null;

  const exact = EXACT_TAG_MAP[cleaned];
  if (exact) return exact;

  const parts = cleaned.split('-').filter(Boolean);
  const primary = parts[0];
  if (primary === 'zh') {
    for (let i = 1; i < parts.length; i++) {
      if (TRADITIONAL_SUBTAGS.has(parts[i])) {
        return 'zh-Hant';
      }
    }
    return 'zh-Hans';
  }
  if (primary === 'en') return 'en';
  if (primary === 'ja') return 'ja';
  if (primary === 'ko') return 'ko';
  if (primary === 'fr') return 'fr';
  if (primary === 'de') return 'de';
  if (primary === 'es') return 'es';
  return null;
}

export function resolveAppLanguage(
  raw: string | null | undefined,
  fallback: AppLanguage = 'zh-Hans',
): AppLanguage {
  return normalizeAppLanguage(raw) ?? fallback;
}

export function isChineseLanguage(
  lang: LanguageLike | string | null | undefined,
): boolean {
  const normalized = normalizeAppLanguage(lang);
  return normalized === 'zh-Hans' || normalized === 'zh-Hant';
}

export function usesEnglishSongMeta(
  lang: LanguageLike | string | null | undefined,
): boolean {
  return !isChineseLanguage(lang);
}

/**
 * Detects the best matching `AppLanguage` from browser language preferences.
 * When no language list is available (e.g. SSR/Node), defaults to `'zh-Hans'`.
 * When browser languages are present but none match our supported set, returns `fallback` (`'en'`).
 */
export function detectBrowserLanguage(
  languages?: readonly string[] | null,
  fallback: AppLanguage = 'en',
): AppLanguage {
  let candidates: readonly string[] | null = languages ?? null;
  if (candidates === null) {
    if (typeof navigator === 'undefined') {
      return 'zh-Hans';
    }
    const navList = Array.isArray(navigator.languages) && navigator.languages.length > 0
      ? navigator.languages
      : navigator.language
        ? [navigator.language]
        : [];
    candidates = navList;
  }

  if (candidates.length === 0) {
    return 'zh-Hans';
  }

  for (const tag of candidates) {
    const matched = normalizeAppLanguage(tag);
    if (matched) return matched;
  }
  return fallback;
}

/**
 * Reads the persisted language preference from storage, silently migrating
 * legacy `'zh'` to `'zh-Hans'`, or falls back to `detectBrowserLanguage`.
 */
export function readStoredAppLanguage(
  storage?: Pick<Storage, 'getItem' | 'setItem'> | null,
  navLanguages?: readonly string[] | null,
): AppLanguage {
  const targetStorage =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined'
        ? (() => {
            try {
              return window.localStorage;
            } catch {
              return null;
            }
          })()
        : null;

  if (targetStorage) {
    try {
      const raw = targetStorage.getItem(LANG_STORAGE_KEY);
      if (raw !== null) {
        const normalized = normalizeAppLanguage(raw);
        if (normalized) {
          if (raw.trim() !== normalized) {
            try {
              targetStorage.setItem(LANG_STORAGE_KEY, normalized);
            } catch {
              // Ignore write failures in private/quota-limited contexts
            }
          }
          return normalized;
        }
      }
    } catch {
      // Ignore storage read failures
    }
  }

  return detectBrowserLanguage(navLanguages);
}
