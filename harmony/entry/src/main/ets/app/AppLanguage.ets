import { i18n } from '@kit.LocalizationKit';
import { resourceManager } from '@kit.LocalizationKit';
import { util } from '@kit.ArkTS';

/**
 * Region-neutral BCP 47 language identifiers matching iOS and web catalogs.
 */
export enum AppLanguage {
  SimplifiedChinese = 'zh-Hans',
  TraditionalChinese = 'zh-Hant',
  English = 'en',
  Japanese = 'ja',
  Korean = 'ko',
  French = 'fr',
  German = 'de',
  Spanish = 'es'
}

export const ALL_APP_LANGUAGES: ReadonlyArray<AppLanguage> = [
  AppLanguage.SimplifiedChinese,
  AppLanguage.TraditionalChinese,
  AppLanguage.English,
  AppLanguage.Japanese,
  AppLanguage.Korean,
  AppLanguage.French,
  AppLanguage.German,
  AppLanguage.Spanish
];

export function isChineseLanguage(language: AppLanguage): boolean {
  return language === AppLanguage.SimplifiedChinese || language === AppLanguage.TraditionalChinese;
}

export function getLanguageNativeName(language: AppLanguage): string {
  switch (language) {
    case AppLanguage.SimplifiedChinese:
      return '简体中文';
    case AppLanguage.TraditionalChinese:
      return '繁體中文';
    case AppLanguage.English:
      return 'English';
    case AppLanguage.Japanese:
      return '日本語';
    case AppLanguage.Korean:
      return '한국어';
    case AppLanguage.French:
      return 'Français';
    case AppLanguage.German:
      return 'Deutsch';
    case AppLanguage.Spanish:
      return 'Español';
  }
}

export function normalizeAppLanguage(raw: string | undefined | null): AppLanguage | undefined {
  if (!raw) {
    return undefined;
  }
  const normalized = raw.trim().toLowerCase().replace(/_/g, '-');
  if (normalized.length === 0) {
    return undefined;
  }
  const subtags = normalized.split('-');
  const primary = subtags[0];
  if (primary === 'zh') {
    for (let i = 1; i < subtags.length; i++) {
      const tag = subtags[i];
      if (tag === 'hant' || tag === 'tw' || tag === 'hk' || tag === 'mo') {
        return AppLanguage.TraditionalChinese;
      }
    }
    return AppLanguage.SimplifiedChinese;
  }
  for (let i = 0; i < ALL_APP_LANGUAGES.length; i++) {
    if (ALL_APP_LANGUAGES[i] === primary) {
      return ALL_APP_LANGUAGES[i];
    }
  }
  return undefined;
}

export function detectSystemLanguage(): AppLanguage {
  try {
    const preferred = i18n.System.getPreferredLanguageList();
    for (let i = 0; i < preferred.length; i++) {
      const matched = normalizeAppLanguage(preferred[i]);
      if (matched !== undefined) {
        return matched;
      }
    }
  } catch {
    // Fall through to single system language query.
  }
  try {
    const fallback = normalizeAppLanguage(i18n.System.getSystemLanguage());
    if (fallback !== undefined) {
      return fallback;
    }
  } catch {
    // Keep English fallback when system locale APIs are unavailable.
  }
  return AppLanguage.English;
}

const LAUNCH_FALLBACK_ZH_HANS: ReadonlyArray<[string, string]> = [
  ['shell.subtitle', '离线三维钢琴可视化演奏'],
  ['shell.ready', '工程骨架已就绪'],
  ['shell.diagnosticsTitle', '视口与折叠状态诊断'],
  ['shell.mutedBadge', '静音测试模式已开启']
];

const LAUNCH_FALLBACK_ZH_HANT: ReadonlyArray<[string, string]> = [
  ['shell.subtitle', '離線三維鋼琴視覺化演奏'],
  ['shell.ready', '工程骨架已就緒'],
  ['shell.diagnosticsTitle', '視窗與摺疊狀態診斷'],
  ['shell.mutedBadge', '靜音測試模式已開啟']
];

const LAUNCH_FALLBACK_EN: ReadonlyArray<[string, string]> = [
  ['shell.subtitle', 'Offline 3D piano visualizer'],
  ['shell.ready', 'Native scaffold ready'],
  ['shell.diagnosticsTitle', 'Viewport & Fold Diagnostics'],
  ['shell.mutedBadge', 'Muted test mode active']
];

function getBuiltInFallbackMap(language: AppLanguage): Map<string, string> {
  const map = new Map<string, string>();
  const source: ReadonlyArray<[string, string]> =
    language === AppLanguage.SimplifiedChinese
      ? LAUNCH_FALLBACK_ZH_HANS
      : language === AppLanguage.TraditionalChinese
        ? LAUNCH_FALLBACK_ZH_HANT
        : LAUNCH_FALLBACK_EN;
  for (let i = 0; i < source.length; i++) {
    map.set(source[i][0], source[i][1]);
  }
  return map;
}

function parseJsonStringMap(rawText: string): Map<string, string> {
  const result = new Map<string, string>();
  const parsed: Object | null = JSON.parse(rawText) as Object | null;
  if (parsed === null || typeof parsed !== 'object') {
    return result;
  }
  const entries: Array<[string, Object | null | undefined]> = Object.entries(parsed);
  for (let i = 0; i < entries.length; i++) {
    const key = entries[i][0];
    const value = entries[i][1];
    if (typeof value === 'string') {
      result.set(key, value);
    }
  }
  return result;
}

export class AppLanguageStore {
  private readonly resMgr?: resourceManager.ResourceManager;
  private readonly cache: Map<AppLanguage, Map<string, string>> = new Map();
  private englishFallback?: Map<string, string>;

  constructor(resMgr?: resourceManager.ResourceManager) {
    this.resMgr = resMgr;
  }

  private readPack(language: AppLanguage): Map<string, string> {
    const cached = this.cache.get(language);
    if (cached !== undefined) {
      return cached;
    }
    let loaded = new Map<string, string>();
    if (this.resMgr !== undefined) {
      try {
        const bytes: Uint8Array = this.resMgr.getRawFileContentSync(`i18n/${language}.json`);
        const decoder = util.TextDecoder.create('utf-8', { fatal: false });
        const jsonText = decoder.decodeToString(bytes);
        loaded = parseJsonStringMap(jsonText);
      } catch {
        loaded = getBuiltInFallbackMap(language);
      }
    } else {
      loaded = getBuiltInFallbackMap(language);
    }
    this.cache.set(language, loaded);
    return loaded;
  }

  private getEnglishFallback(): Map<string, string> {
    if (this.englishFallback === undefined) {
      this.englishFallback = this.readPack(AppLanguage.English);
    }
    return this.englishFallback;
  }

  text(language: AppLanguage, key: string, args?: Map<string, string>): string {
    const countValue = args !== undefined ? args.get('count') : undefined;
    const lookupKey = key === 'ui.home.playCountBadge' && countValue === '1' ? `${key}.one` : key;
    const activeMap = this.readPack(language);
    let template = activeMap.get(lookupKey);
    if (template === undefined) {
      template = this.getEnglishFallback().get(lookupKey);
    }
    if (template === undefined) {
      template = getBuiltInFallbackMap(language).get(lookupKey);
    }
    if (template === undefined) {
      template = getBuiltInFallbackMap(AppLanguage.English).get(lookupKey) ?? lookupKey;
    }
    if (args === undefined) {
      return template;
    }
    let formatted = template;
    args.forEach((value: string, paramKey: string) => {
      formatted = formatted.split(`{${paramKey}}`).join(value);
    });
    return formatted;
  }
}
