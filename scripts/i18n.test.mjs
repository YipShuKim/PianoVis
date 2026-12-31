/**
 * Comprehensive tests for PianoVis international standard multi-language system:
 * - BCP 47 region-neutral tags & zero flag emojis / controversial region names
 * - Legacy 'zh' migration & browser language detection
 * - Deep key-parity & formatter smoke across all 8 locales
 * - Script hygiene (zero Simplified-only leaks in zh-Hant/ja; zero Han in en/fr/de/es/ko)
 * - Pure utils (musicTheory, difficulty, catalogOrdering, playlistQueue, modulePreload, composer formatter)
 * - Lazy-chunk isolation guard on src/i18n/index.ts
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const HAN_RE = /[\u4e00-\u9fff]/;
const KANA_RE = /[\u3040-\u30ff]/;
const HANGUL_RE = /[\uac00-\ud7af]/;
const FLAG_EMOJI_RE = /[\u{1f1e6}-\u{1f1ff}]{2}/u;
const REGION_SUBTAG_RE = /-(?:CN|TW|HK|MO|US|GB|JP|KR|FR|DE|ES|SG|MY)\b/i;
const FORBIDDEN_REGION_LABELS = [
  '中国台湾',
  '中國台灣',
  '台灣地區',
  '中国香港',
  '中國香港',
  '中国澳门',
  '中國澳門',
  'zh-CN',
  'zh-TW',
  'zh-HK',
  'zh-MO',
];
const ZH_HANT_SIMPLIFIED_ONLY_RE = /[钢谱练节选设隐简键响声击扫转换关乐启复随单库]/;
const JA_SIMPLIFIED_ONLY_RE = /[钢谱练节选设隐简键响击扫转换关乐启复单库]/;
const LITERAL_KEY_LEAK_RE = /(?:[A-G][♯♭#b]?\s+[長短]調|[A-G][♯♭#b]?\s+[장단]조|[A-G][♯♭#b]?\s+(?:majeur|mineur|mayor|menor)\b)/;

async function bundleAndImport(contents) {
  const result = await build({
    absWorkingDir: ROOT,
    stdin: {
      resolveDir: ROOT + 'src/',
      contents,
    },
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
  });
  const code = Buffer.from(result.outputFiles[0].contents).toString('base64');
  return import(`data:text/javascript;base64,${code}`);
}

const modPromise = bundleAndImport(`
  export * as config from './i18n/config';
  export { LOCALE_ZH_HANS } from './i18n/locales/zh-Hans';
  export { LOCALE_ZH_HANT } from './i18n/locales/zh-Hant';
  export { LOCALE_EN } from './i18n/locales/en';
  export { LOCALE_JA } from './i18n/locales/ja';
  export { LOCALE_KO } from './i18n/locales/ko';
  export { LOCALE_FR } from './i18n/locales/fr';
  export { LOCALE_DE } from './i18n/locales/de';
  export { LOCALE_ES } from './i18n/locales/es';
  export * as musicTheory from './utils/musicTheory';
  export * as difficulty from './utils/difficulty';
  export * as catalogOrdering from './utils/catalogOrdering';
  export * as playlistQueue from './utils/playlistQueue';
  export * as modulePreload from './utils/modulePreload';
  export { formatComposerForLang } from './data/songMetaEnLoader';
`);

function getPackMap(m) {
  return {
    'zh-Hans': m.LOCALE_ZH_HANS,
    'zh-Hant': m.LOCALE_ZH_HANT,
    en: m.LOCALE_EN,
    ja: m.LOCALE_JA,
    ko: m.LOCALE_KO,
    fr: m.LOCALE_FR,
    de: m.LOCALE_DE,
    es: m.LOCALE_ES,
  };
}

function collectStrings(obj, pathPrefix = '', out = []) {
  if (typeof obj === 'string') {
    out.push({ path: pathPrefix, value: obj });
    return out;
  }
  if (Array.isArray(obj)) {
    obj.forEach((item, idx) => collectStrings(item, `${pathPrefix}[${idx}]`, out));
    return out;
  }
  if (obj && typeof obj === 'object') {
    for (const [k, v] of Object.entries(obj)) {
      collectStrings(v, pathPrefix ? `${pathPrefix}.${k}` : k, out);
    }
  }
  return out;
}

function invokeFormatterSample(fnPath, fn) {
  if (fnPath.endsWith('versionTitle')) return fn('v2026.12.24.3');
  if (fnPath.endsWith('showingCount')) return fn(12, 100);
  if (fnPath.endsWith('showingRange')) return fn(1, 100, 1571);
  if (fnPath.endsWith('artistCountMeta')) return fn(24);
  if (fnPath.endsWith('playCountBadge')) return fn(3);
  if (fnPath.endsWith('crossCategoryBanner')) return fn(5);
  if (fnPath.endsWith('noteEvents')) return fn(420);
  if (fnPath.endsWith('songCountSuffix')) return fn(18);
  if (fnPath.endsWith('alsoKnownAs')) return fn('Canon');
  if (fnPath.endsWith('expandAllArtists')) return fn(42);
  if (fnPath.endsWith('gradeLabel')) return fn(5);
  if (fnPath.endsWith('paginationSummary')) return fn(1571, 1, 16, 1, 100);
  if (fnPath.endsWith('deleteImportedAria')) return fn('Test.mid');
  if (fnPath.endsWith('importMidiError')) return fn('bad.mid', 'Parse error');
  if (fnPath.endsWith('violinPolyTooltip')) return fn(8, 3);
  if (fnPath.endsWith('guitarChordTooltip')) return fn(12, 6);
  if (fnPath.endsWith('measureBeat')) return fn(4, 2);
  if (fnPath.endsWith('pickupBeat')) return fn(1);
  if (fnPath.endsWith('measureOnly')) return fn(7);
  if (fnPath.endsWith('stage3dUnavailable')) return fn('Piano');
  if (fnPath.endsWith('prevTrackTitle') || fnPath.endsWith('nextTrackTitle')) return fn('Nocturne');
  if (fnPath.endsWith('playlistToggleTitle')) return fn(2, 10, 'Prelude', false);
  if (fnPath.endsWith('playModeButtonTitle')) return fn('shuffle', 'Prelude');
  if (fnPath.endsWith('singleLoopBannerDesc')) return fn('Prelude');
  if (fnPath.endsWith('filteredCount')) return fn(4, 20);
  if (fnPath.endsWith('vocalModeDesc')) return fn('fixed');
  if (fnPath.endsWith('engineLoading')) return fn(10, 30);
  if (fnPath.endsWith('violinSheetAria') || fnPath.endsWith('guitarSheetAria') || fnPath.endsWith('drumSheetAria')) {
    return fn('Etude');
  }
  if (fnPath.endsWith('drumSystemAria')) return fn(2);
  if (fnPath.endsWith('avgMaxTooltip')) return fn('16.2', '24.5');
  if (fnPath.endsWith('frameTimeSummary')) return fn('16.2', '24.5');
  if (fnPath.endsWith('windowLabel')) return fn(20);
  if (fnPath.endsWith('idleTooltip') || fnPath.endsWith('ariaRate') || fnPath.endsWith('ariaRateIdle')) {
    return fn(60);
  }
  if (fnPath.endsWith('positionLabel')) return fn(3);
  if (fnPath.endsWith('polyChordBadge')) return fn(4);
  if (fnPath.endsWith('fretLabel')) return fn(5);
  if (fnPath.endsWith('barreLabel')) return fn('III');
  if (fnPath.endsWith('chordBadgeCount')) return fn(14);
  if (fnPath.endsWith('chordStrBadge')) return fn(6);
  if (fnPath.endsWith('starsSnapshot')) return fn('2026-12');
  if (fnPath.endsWith('songCountChip')) return fn(42);
  if (fnPath.endsWith('scoreNotFound') || fnPath.endsWith('scoreLoadFailed')) {
    return fn('Piano', 'Etude');
  }
  if (fnPath.endsWith('importedNotFound')) return fn('Demo.mid');
  if (fnPath.endsWith('sheetExport.summary')) return fn(4, 105);
  if (fnPath.endsWith('sheetExport.pageCounter')) return fn(2, 4);
  if (fnPath.endsWith('sheetExport.downloadingPdf')) return fn(2, 4);
  return fn('Sample');
}

function compareStructure(base, candidate, lang, pathPrefix = '') {
  assert.equal(typeof candidate, typeof base, `[${lang}] type mismatch at ${pathPrefix}`);
  if (typeof base === 'function') {
    const out = invokeFormatterSample(pathPrefix, candidate);
    assert.equal(typeof out, 'string', `[${lang}] fn ${pathPrefix} must return string`);
    assert.ok(out.trim().length > 0, `[${lang}] fn ${pathPrefix} returned empty string`);
    assert.ok(!/\b(undefined|NaN)\b/.test(out), `[${lang}] fn ${pathPrefix} leaked invalid token: ${out}`);
    return out;
  }
  if (Array.isArray(base)) {
    assert.ok(Array.isArray(candidate), `[${lang}] expected array at ${pathPrefix}`);
    assert.equal(candidate.length, base.length, `[${lang}] array length mismatch at ${pathPrefix}`);
    for (let i = 0; i < base.length; i++) {
      compareStructure(base[i], candidate[i], lang, `${pathPrefix}[${i}]`);
      if (base[i] && typeof base[i] === 'object' && 'value' in base[i]) {
        assert.equal(
          candidate[i].value,
          base[i].value,
          `[${lang}] array discriminant mismatch at ${pathPrefix}[${i}].value`,
        );
      }
    }
    return '';
  }
  if (base && typeof base === 'object') {
    const baseKeys = Object.keys(base).sort();
    const candKeys = Object.keys(candidate).sort();
    assert.deepEqual(candKeys, baseKeys, `[${lang}] key mismatch at ${pathPrefix || '<root>'}`);
    for (const k of baseKeys) {
      compareStructure(base[k], candidate[k], lang, pathPrefix ? `${pathPrefix}.${k}` : k);
    }
  } else if (typeof base === 'string') {
    assert.ok(candidate.trim().length > 0, `[${lang}] empty string at ${pathPrefix}`);
  }
  return '';
}

test('1. SUPPORTED_LANGUAGES are region-neutral BCP 47 tags with zero flags or region labels', async () => {
  const { config } = await modPromise;
  assert.deepEqual(
    [...config.SUPPORTED_LANGUAGES],
    ['zh-Hans', 'zh-Hant', 'en', 'ja', 'ko', 'fr', 'de', 'es'],
  );
  assert.equal(config.LANGUAGE_METADATA.length, config.SUPPORTED_LANGUAGES.length);
  assert.equal(config.UNIVERSAL_LANGUAGE_LABEL, 'Language');
  assert.ok(config.UNIVERSAL_LANGUAGE_TOOLTIP.includes('Language'));
  assert.ok(config.UNIVERSAL_LANGUAGE_TOOLTIP.includes('语言'));
  assert.ok(config.UNIVERSAL_LANGUAGE_TOOLTIP.includes('言語'));
  assert.ok(config.UNIVERSAL_LANGUAGE_TOOLTIP.includes('언어'));

  for (const meta of config.LANGUAGE_METADATA) {
    assert.equal(REGION_SUBTAG_RE.test(meta.code), false, `Region code leaked in ${meta.code}`);
    assert.equal(meta.htmlLang, meta.code);
    assert.equal(meta.collatorLocale, meta.code);
    assert.equal(FLAG_EMOJI_RE.test(meta.nativeName), false);
    assert.equal(FLAG_EMOJI_RE.test(meta.shortLabel), false);
    assert.equal(FLAG_EMOJI_RE.test(meta.internationalName), false);
    assert.ok(meta.internationalName.trim().length > 0);
    for (const banned of FORBIDDEN_REGION_LABELS) {
      assert.equal(meta.nativeName.includes(banned), false);
      assert.equal(meta.shortLabel.includes(banned), false);
      assert.equal(meta.internationalName.includes(banned), false);
    }
  }
});

test('2. normalizeAppLanguage, detectBrowserLanguage, and legacy zh migration', async () => {
  const { config } = await modPromise;

  assert.equal(config.normalizeAppLanguage('zh'), 'zh-Hans');
  assert.equal(config.normalizeAppLanguage('zh-CN'), 'zh-Hans');
  assert.equal(config.normalizeAppLanguage('zh-SG'), 'zh-Hans');
  assert.equal(config.normalizeAppLanguage('zh-Hans'), 'zh-Hans');
  assert.equal(config.normalizeAppLanguage('zh-TW'), 'zh-Hant');
  assert.equal(config.normalizeAppLanguage('zh-HK'), 'zh-Hant');
  assert.equal(config.normalizeAppLanguage('zh-MO'), 'zh-Hant');
  assert.equal(config.normalizeAppLanguage('zh-Hant'), 'zh-Hant');
  assert.equal(config.normalizeAppLanguage('en-US'), 'en');
  assert.equal(config.normalizeAppLanguage('ja-JP'), 'ja');
  assert.equal(config.normalizeAppLanguage('ko-KR'), 'ko');
  assert.equal(config.normalizeAppLanguage('fr-FR'), 'fr');
  assert.equal(config.normalizeAppLanguage('de-DE'), 'de');
  assert.equal(config.normalizeAppLanguage('es-MX'), 'es');
  assert.equal(config.normalizeAppLanguage('ru-RU'), null);

  assert.equal(config.detectBrowserLanguage(['pt-BR', 'ja-JP', 'en-US']), 'ja');
  assert.equal(config.detectBrowserLanguage(['ru-RU']), 'en');
  assert.equal(config.detectBrowserLanguage(['zh-TW', 'en']), 'zh-Hant');
  assert.equal(config.detectBrowserLanguage(['zh-CN']), 'zh-Hans');
  assert.equal(config.detectBrowserLanguage(['ko-KR']), 'ko');
  assert.equal(config.detectBrowserLanguage([]), 'zh-Hans');

  const store = new Map([['pianovis.lang.v1', 'zh']]);
  const storage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
  };
  assert.equal(config.readStoredAppLanguage(storage, ['en-US']), 'zh-Hans');
  assert.equal(store.get('pianovis.lang.v1'), 'zh-Hans');

  assert.equal(config.isChineseLanguage('zh-Hans'), true);
  assert.equal(config.isChineseLanguage('zh-Hant'), true);
  assert.equal(config.isChineseLanguage('zh'), true);
  assert.equal(config.isChineseLanguage('ja'), false);
  assert.equal(config.usesEnglishSongMeta('ja'), true);
  assert.equal(config.usesEnglishSongMeta('ko'), true);
  assert.equal(config.usesEnglishSongMeta('zh-Hant'), false);
});

test('3. All 8 locale packs have 100% key parity, valid formatters, and clean scripts', async () => {
  const m = await modPromise;
  const packs = getPackMap(m);
  const baseline = packs.en;

  for (const [lang, pack] of Object.entries(packs)) {
    compareStructure(baseline, pack, lang);
    const strings = collectStrings(pack);
    assert.ok(strings.length > 200, `[${lang}] expected rich string table`);

    for (const { path: keyPath, value } of strings) {
      assert.equal(FLAG_EMOJI_RE.test(value), false, `[${lang}] flag emoji in ${keyPath}`);
      for (const banned of FORBIDDEN_REGION_LABELS) {
        assert.equal(value.includes(banned), false, `[${lang}] forbidden region label "${banned}" in ${keyPath}`);
      }
      if (['en', 'fr', 'de', 'es', 'ko'].includes(lang)) {
        assert.equal(HAN_RE.test(value), false, `[${lang}] Han char leaked at ${keyPath}: ${value}`);
      }
      if (lang === 'zh-Hant') {
        assert.equal(
          ZH_HANT_SIMPLIFIED_ONLY_RE.test(value),
          false,
          `[${lang}] Simplified-only char leaked at ${keyPath}: ${value}`,
        );
      }
      if (lang === 'ja') {
        assert.equal(
          JA_SIMPLIFIED_ONLY_RE.test(value),
          false,
          `[${lang}] Simplified-only char leaked at ${keyPath}: ${value}`,
        );
      }
    }

    if (lang === 'ja') {
      const joined = strings.map((s) => s.value).join('');
      assert.equal(KANA_RE.test(joined), true, 'Japanese locale must contain Kana');
    }
    if (lang === 'ko') {
      const joined = strings.map((s) => s.value).join('');
      assert.equal(HANGUL_RE.test(joined), true, 'Korean locale must contain Hangul');
    }
    if (lang === 'zh-Hant') {
      const joined = strings.map((s) => s.value).join('');
      for (const ch of ['鋼', '譜', '練', '節', '設', '鍵']) {
        assert.ok(joined.includes(ch), `zh-Hant should contain Traditional char "${ch}"`);
      }
    }
  }
});

test('4. Utility modules support all 8 locales plus legacy zh without Han leaks', async () => {
  const m = await modPromise;
  const sampleKey = { tonic: 'A', mode: 'minor', sharps: 0, labelZh: 'a 小调', labelEn: 'A Minor' };
  const sampleSource = {
    instrument: 'piano',
    category: 'classical',
    artist: 'Chopin',
    difficulty: 6,
    keyFilter: 'flat',
    sortBy: 'duration-asc',
    groupBy: 'artist',
    searchQuery: 'nocturne',
  };

  for (const lang of [...m.config.SUPPORTED_LANGUAGES, 'zh']) {
    const dyn = m.musicTheory.dynamicToLabel('mf', lang);
    const keyShort = m.musicTheory.formatKeySignatureShort(sampleKey, lang);
    const keyFull = m.musicTheory.formatKeySignature(sampleKey, lang);
    const tempo = m.musicTheory.formatTempoMarking('Allegro con brio', lang);
    const pedal = m.musicTheory.getPedalLabel('sustain', lang, true);
    const grade = m.difficulty.formatGradeLabel(5, lang, 'full');
    const gradeDesc = m.difficulty.getGradeDescription(5, lang);
    const tierLabel = m.difficulty.getDifficultyTierLabel('intermediate', lang, 'full');
    const srcLabel = m.playlistQueue.formatPlaylistSourceLabel(sampleSource, lang);
    const errMsg = m.modulePreload.formatPlayerLoadError(
      new TypeError('Failed to fetch dynamically imported module: /x.js'),
      { lang, offline: false },
    );
    const composer = m.formatComposerForLang('肖邦', lang);

    for (const [label, val] of Object.entries({
      dyn,
      keyShort,
      keyFull,
      tempo,
      pedal,
      grade,
      gradeDesc,
      tierLabel,
      srcLabel,
      errMsg,
      composer,
    })) {
      assert.ok(typeof val === 'string' && val.trim().length > 0, `[${lang}] ${label} empty`);
      assert.ok(!/dynamically imported module/i.test(val), `[${lang}] raw error leaked`);
      if (['en', 'fr', 'de', 'es', 'ko'].includes(lang)) {
        assert.equal(HAN_RE.test(val), false, `[${lang}] Han char leaked in ${label}: "${val}"`);
      }
      if (lang === 'zh-Hant') {
        assert.equal(ZH_HANT_SIMPLIFIED_ONLY_RE.test(val), false, `[zh-Hant] Simplified char in ${label}: "${val}"`);
      }
    }
  }
});

test('5. src/i18n/index.ts lazy-loads secondary locales without static imports', () => {
  const src = fs.readFileSync(ROOT + 'src/i18n/index.ts', 'utf8');
  for (const lazy of ['zh-Hant', 'ja', 'ko', 'fr', 'de', 'es']) {
    const staticImportRe = new RegExp(`^\\s*import\\s+(?:type\\s+)?[^;(]+?\\bfrom\\s+['"]\\.\\/locales\\/${lazy}['"]`, 'm');
    const sideEffectRe = new RegExp(`^\\s*import\\s+['"]\\.\\/locales\\/${lazy}['"]`, 'm');
    assert.equal(staticImportRe.test(src) || sideEffectRe.test(src), false, `src/i18n/index.ts must not statically import ${lazy}`);
    assert.ok(src.includes(`import('./locales/${lazy}')`), `Missing dynamic import for ${lazy}`);
  }
});

test('6. Universal compact LanguageSelector, clean header, and SW I18N_CACHE wiring', () => {
  const selectorSrc = fs.readFileSync(ROOT + 'src/components/LanguageSelector.tsx', 'utf8');
  assert.ok(selectorSrc.includes('Languages'), 'LanguageSelector must use Languages icon');
  assert.ok(selectorSrc.includes('UNIVERSAL_LANGUAGE_LABEL'), 'LanguageSelector must render universal label');
  assert.ok(selectorSrc.includes('UNIVERSAL_LANGUAGE_TOOLTIP'), 'LanguageSelector must use multilingual tooltip');
  assert.equal(selectorSrc.includes('lang-selector-tag'), false, 'Dropdown rows must omit redundant BCP 47 tag column');
  assert.equal(selectorSrc.includes('lang-selector-label'), false, 'LanguageSelector trigger must be icon-only without text label');
  assert.equal(selectorSrc.includes('lang-selector-caret'), false, 'LanguageSelector trigger must omit caret icon');
  assert.ok(selectorSrc.includes('pref-btn-icon'), 'LanguageSelector home trigger must use square pref-btn-icon styling');

  const homeSrc = fs.readFileSync(ROOT + 'src/components/HomePage.tsx', 'utf8');
  assert.equal(homeSrc.includes('home-subtitle'), false, 'HomePage must not render truncated home-subtitle');
  assert.equal(homeSrc.includes('home-brand-divider'), false, 'HomePage must not render orphaned home-brand-divider');

  const swSrc = fs.readFileSync(ROOT + 'public/sw.js', 'utf8');
  assert.ok(swSrc.includes('const I18N_CACHE ='), 'sw.js must define versioned I18N_CACHE');
  assert.ok(swSrc.includes('I18N_CACHE,'), 'sw.js must register I18N_CACHE in ACTIVE_CACHES');
  assert.ok(swSrc.includes('isLocalizedCatalogJsonPath'), 'sw.js must route localized catalog JSON requests');
});

test('7. Authoritative Wikipedia & textbook music key signatures and terminology', async () => {
  const m = await modPromise;
  const packs = getPackMap(m);
  const keyCases = [
    {
      ks: { tonic: 'C', mode: 'major', sharps: 0, labelZh: 'C 大调', labelEn: 'C Major' },
      exp: { ja: 'ハ長調', ko: '다장조', fr: 'do majeur', de: 'C-Dur', es: 'do mayor', 'zh-Hant': 'C 大調' },
    },
    {
      ks: { tonic: 'A', mode: 'minor', sharps: 0, labelZh: 'a 小调', labelEn: 'A Minor' },
      exp: { ja: 'イ短調', ko: '가단조', fr: 'la mineur', de: 'a-Moll', es: 'la menor', 'zh-Hant': 'a 小調' },
    },
    {
      ks: { tonic: 'F', mode: 'major', sharps: -1, labelZh: 'F 大调', labelEn: 'F Major' },
      exp: { ja: 'ヘ長調', ko: '바장조', fr: 'fa majeur', de: 'F-Dur', es: 'fa mayor', 'zh-Hant': 'F 大調' },
    },
    {
      ks: { tonic: 'G', mode: 'minor', sharps: -2, labelZh: 'g 小调', labelEn: 'G Minor (2♭)' },
      exp: { ja: 'ト短調 (2♭)', ko: '사단조 (2♭)', fr: 'sol mineur (2♭)', de: 'g-Moll (2♭)', es: 'sol menor (2♭)', 'zh-Hant': 'g 小調' },
    },
    {
      ks: { tonic: 'Eb', mode: 'major', sharps: -3, labelZh: 'E♭ 大调', labelEn: 'Eb Major (3♭)' },
      exp: { ja: '変ホ長調 (3♭)', ko: '내림마장조 (3♭)', fr: 'mi bémol majeur (3♭)', de: 'Es-Dur (3♭)', es: 'mi bemol mayor (3♭)', 'zh-Hant': 'E♭ 大調' },
    },
    {
      ks: { tonic: 'F#', mode: 'minor', sharps: 3, labelZh: 'f♯ 小调', labelEn: 'F# Minor (3♯)' },
      exp: { ja: '嬰ヘ短調 (3♯)', ko: '올림바단조 (3♯)', fr: 'fa dièse mineur (3♯)', de: 'fis-Moll (3♯)', es: 'fa sostenido menor (3♯)', 'zh-Hant': 'f♯ 小調' },
    },
    {
      ks: { tonic: 'B', mode: 'major', sharps: 5, labelZh: 'B 大调', labelEn: 'B Major (5♯)' },
      exp: { ja: 'ロ長調 (5♯)', ko: '나장조 (5♯)', fr: 'si majeur (5♯)', de: 'H-Dur (5♯)', es: 'si mayor (5♯)', 'zh-Hant': 'B 大調' },
    },
    {
      ks: { tonic: 'Bb', mode: 'major', sharps: -2, labelZh: 'B♭ 大调', labelEn: 'Bb Major (2♭)' },
      exp: { ja: '変ロ長調 (2♭)', ko: '내림나장조 (2♭)', fr: 'si bémol majeur (2♭)', de: 'B-Dur (2♭)', es: 'si bemol mayor (2♭)', 'zh-Hant': 'B♭ 大調' },
    },
    {
      ks: { tonic: 'B', mode: 'minor', sharps: 2, labelZh: 'b 小调', labelEn: 'B Minor (2♯)' },
      exp: { ja: 'ロ短調 (2♯)', ko: '나단조 (2♯)', fr: 'si mineur (2♯)', de: 'h-Moll (2♯)', es: 'si menor (2♯)', 'zh-Hant': 'b 小調' },
    },
    {
      ks: { tonic: 'Bb', mode: 'minor', sharps: -5, labelZh: 'b♭ 小调', labelEn: 'Bb Minor (5♭)' },
      exp: { ja: '変ロ短調 (5♭)', ko: '내림나단조 (5♭)', fr: 'si bémol mineur (5♭)', de: 'b-Moll (5♭)', es: 'si bemol menor (5♭)', 'zh-Hant': 'b♭ 小調' },
    },
  ];

  for (const { ks, exp } of keyCases) {
    for (const [lang, expected] of Object.entries(exp)) {
      assert.equal(m.musicTheory.formatKeySignatureShort(ks, lang), expected, `[${lang}] ${ks.labelEn}`);
    }
  }

  assert.equal(packs.ja.ui.common.sustainPedal, 'ダンパーペダル');
  assert.equal(packs.ja.ui.violin.downBow, '下げ弓');
  assert.equal(packs.ja.ui.violin.upBow, '上げ弓');
  assert.equal(packs.ja.ui.visualizer.modeWaterfall, 'ノーツ落下');
  assert.equal(packs.ja.ui.visualizer.velocityLabel, '打鍵の強さ');
  assert.equal(packs.ja.categories.piano.labels.beginner, '入門');
  assert.equal(packs.ja.categories.piano.badges.beginner, '入門');
  assert.equal(packs.ja.ui.drums.showSticking, 'スティッキング (R/L)');
  assert.equal(packs.ko.ui.visualizer.modeWaterfall, '노트 낙하');
  assert.equal(packs.ko.ui.visualizer.timeShort, '박자표');
  assert.equal(packs.ko.ui.visualizer.velocityLabel, '타건 세기');
  assert.equal(packs.ko.ui.settingsDrawer.dynamicsLabel, '셈여림표 (pp–ff)');
  assert.equal(packs.fr.ui.common.sustainPedal, 'Pédale forte');
  assert.equal(packs.fr.ui.drums.showSticking, 'Sticking (R/L)');
  assert.equal(packs.de.ui.visualizer.modeWaterfall, 'Notenfall');
  assert.equal(packs.es.ui.common.sustainPedal, 'Pedal de resonancia');
  assert.equal(packs.es.ui.visualizer.velocityLabel, 'Pulsación');
  assert.equal(packs.es.ui.drums.showSticking, 'Baqueteo (R/L)');
  assert.equal(packs['zh-Hant'].ui.visualizer.clefShort, '譜號');
});

test('8. Shipped localized catalog JSON files cover 100% of IDs and pass script hygiene', async () => {
  const catalogMod = await bundleAndImport(`
    export { SONG_CATALOG } from './data/songCatalog';
    export { VIOLIN_CATALOG } from './data/violin/violinCatalog';
    export { GUITAR_CATALOG } from './data/guitar/guitarCatalog';
    export { DRUM_SONG_CATALOG } from './data/drums/drumCatalog';
  `);
  const expectedIds = {
    piano: catalogMod.SONG_CATALOG.map((s) => s.id),
    violin: catalogMod.VIOLIN_CATALOG.map((s) => s.id),
    guitar: catalogMod.GUITAR_CATALOG.map((s) => s.id),
    drums: catalogMod.DRUM_SONG_CATALOG.map((s) => s.id),
  };
  const requiredLangs = ['zh-Hant', 'ja', 'ko', 'fr', 'de', 'es'];
  const catalogRoot = `${ROOT}public/i18n/catalog`;
  assert.ok(fs.existsSync(catalogRoot), `Missing ${catalogRoot}`);
  const discoveredLangs = fs
    .readdirSync(catalogRoot, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !d.name.startsWith('.'))
    .map((d) => d.name);
  const langs = [...new Set([...requiredLangs, ...discoveredLangs])];

  for (const lang of langs) {
    for (const inst of ['piano', 'violin', 'guitar', 'drums']) {
      const cardPath = `${ROOT}public/i18n/catalog/${lang}/${inst}.json`;
      const detPath = `${ROOT}public/i18n/catalog/${lang}/${inst}-details.json`;
      assert.ok(fs.existsSync(cardPath), `Missing ${cardPath}`);
      assert.ok(fs.existsSync(detPath), `Missing ${detPath}`);

      const cards = JSON.parse(fs.readFileSync(cardPath, 'utf8'));
      const dets = JSON.parse(fs.readFileSync(detPath, 'utf8'));
      const ids = expectedIds[inst];
      assert.ok(Object.keys(cards).length >= ids.length, `[${lang}/${inst}] card count mismatch`);

      for (const id of ids) {
        const c = cards[id];
        assert.ok(c && typeof c === 'object', `[${lang}/${inst}] missing card id=${id}`);
        assert.ok(typeof c.t === 'string' && c.t.trim().length > 0, `[${lang}/${inst}] empty t id=${id}`);
        assert.ok(typeof c.c === 'string' && c.c.trim().length > 0, `[${lang}/${inst}] empty c id=${id}`);
        assert.ok(typeof c.d === 'string' && c.d.trim().length > 0, `[${lang}/${inst}] empty d id=${id}`);
        assert.ok(dets[id] && typeof dets[id] === 'object', `[${lang}/${inst}] missing details id=${id}`);
      }
      assert.equal(Object.keys(cards).length, ids.length, `[${lang}/${inst}] card count must match catalog (${ids.length})`);
      assert.equal(Object.keys(dets).length, ids.length, `[${lang}/${inst}] details count must match catalog (${ids.length})`);

      for (const [bundleLabel, data] of [['cards', cards], ['details', dets]]) {
        const raw = JSON.stringify(data);
        assert.equal(FLAG_EMOJI_RE.test(raw), false, `[${lang}/${inst} ${bundleLabel}] flag emoji`);
        for (const banned of FORBIDDEN_REGION_LABELS) {
          assert.equal(raw.includes(banned), false, `[${lang}/${inst} ${bundleLabel}] forbidden region label ${banned}`);
        }
        if (lang === 'zh-Hant') {
          assert.equal(
            ZH_HANT_SIMPLIFIED_ONLY_RE.test(raw),
            false,
            `[${lang}/${inst} ${bundleLabel}] Simplified-only char leaked: ${raw.match(ZH_HANT_SIMPLIFIED_ONLY_RE)?.[0]}`,
          );
        }
        if (lang === 'ja') {
          assert.equal(
            JA_SIMPLIFIED_ONLY_RE.test(raw),
            false,
            `[${lang}/${inst} ${bundleLabel}] Simplified-only char leaked: ${raw.match(JA_SIMPLIFIED_ONLY_RE)?.[0]}`,
          );
          assert.equal(
            /北京語|北京官話/.test(raw),
            false,
            `[${lang}/${inst} ${bundleLabel}] non-standard Chinese label (北京語/北京官話) leaked`,
          );
        }
        if (['ko', 'fr', 'de', 'es'].includes(lang)) {
          assert.equal(
            HAN_RE.test(raw),
            false,
            `[${lang}/${inst} ${bundleLabel}] Han char leaked: ${raw.match(HAN_RE)?.[0]}`,
          );
        }
        if (['ja', 'ko', 'fr', 'de', 'es'].includes(lang)) {
          assert.equal(
            LITERAL_KEY_LEAK_RE.test(raw),
            false,
            `[${lang}/${inst} ${bundleLabel}] literal key leak: ${raw.match(LITERAL_KEY_LEAK_RE)?.[0]}`,
          );
        }
      }
      // Guard against raw internal song IDs leaking into localized prose strings
      const RAW_INTERNAL_ID_RE = /\b(?:drm|gcl|gmp|gpop|gbg|get|vcl|vbg|vet|vmp)-[a-z0-9-]+\b/;
      for (const [bundleLabel, data] of [['cards', cards], ['details', dets]]) {
        for (const [entryId, entry] of Object.entries(data)) {
          const proseStrings = collectStrings(entry);
          for (const { path: fieldPath, value } of proseStrings) {
            assert.equal(
              RAW_INTERNAL_ID_RE.test(value),
              false,
              `[${lang}/${inst} ${bundleLabel}] raw internal ID leaked at ${entryId}.${fieldPath}: ${value}`,
            );
          }
        }
      }
    }
  }
});

test('9. No non-standard originalLang codes or leaks across localized catalogs and metadata', async () => {
  const BANNED_LANG_VALUES = new Set([
    'en',
    'zh',
    'ja',
    'ko',
    'fr',
    'de',
    'es',
    'Mandarin',
    'Mandarin Chinese',
    'Chinese',
    'European classical',
    '北京語',
    '北京官話',
    '만다린어',
    '중국어 만다린어',
    '欧洲经典原题',
    '歐洲經典原題',
    '歐洲古典原題',
    'ヨーロッパ・クラシック',
    '유럽 클래식',
    'Classique européen',
    'Europäische Klassik',
    'Clásica europea',
    '中文',
    '漢語',
  ]);
  const BANNED_LANG_RE = /北京語|北京官話|만다린어|(?:德|法|俄)語原題|欧洲经典原题|歐洲經典原題|歐洲古典原題|ヨーロッパ・クラシック|유럽 클래식|Classique européen|Europäische Klassik|Clásica europea|cantonais\s*:|kantonesisches|광동어:|原版|Original von/i;

  for (const lang of ['zh-Hant', 'ja', 'ko', 'fr', 'de', 'es']) {
    for (const inst of ['piano', 'violin', 'guitar', 'drums']) {
      const detPath = `${ROOT}public/i18n/catalog/${lang}/${inst}-details.json`;
      const dets = JSON.parse(fs.readFileSync(detPath, 'utf8'));
      for (const [id, entry] of Object.entries(dets)) {
        if (!entry || typeof entry.l !== 'string') continue;
        const val = entry.l.trim();
        assert.ok(val.length > 0, `[${lang}/${inst}] empty l on ${id}`);
        assert.equal(BANNED_LANG_VALUES.has(val), false, `[${lang}/${inst}] non-standard l="${val}" on ${id}`);
        assert.equal(BANNED_LANG_RE.test(val), false, `[${lang}/${inst}] leaky l="${val}" on ${id}`);
        if (lang !== 'zh-Hant') {
          assert.equal(
            /^(?:French|German|Italian|Russian|Spanish|Japanese|Korean|Polish|Portuguese|Norwegian|Swedish|Ukrainian|Hindi)$/.test(val),
            false,
            `[${lang}/${inst}] English originalLang leak l="${val}" on ${id}`,
          );
        }
      }
    }
  }

  const metaMod = await bundleAndImport(`
    export { SONG_CATALOG, resolveSongDetails } from './data/songCatalog';
    export { SONG_META_EN } from './data/songMetaEn';
    export { VIOLIN_CATALOG } from './data/violin/violinCatalog';
    export { GUITAR_CATALOG } from './data/guitar/guitarCatalog';
    export { DRUM_SONG_CATALOG } from './data/drums/drumCatalog';
  `);

  const bannedEnMetaLang = new Set(['en', 'zh', 'Mandarin', 'Mandarin Chinese', 'Chinese', 'European classical', 'Instrumental / English']);
  for (const [id, meta] of Object.entries(metaMod.SONG_META_EN)) {
    const val = meta.originalLang;
    assert.ok(typeof val === 'string' && val.trim().length > 0, `[SONG_META_EN] missing originalLang on ${id}`);
    assert.equal(bannedEnMetaLang.has(val), false, `[SONG_META_EN] non-standard originalLang="${val}" on ${id}`);
  }
  assert.equal(Object.keys(metaMod.SONG_META_EN).length, metaMod.SONG_CATALOG.length, 'SONG_META_EN must cover 100% of SONG_CATALOG');

  for (const song of metaMod.SONG_CATALOG) {
    const details = metaMod.resolveSongDetails(song);
    const val = details.names?.originalLang;
    assert.ok(typeof val === 'string' && val.trim().length > 0, `[songDetails] missing originalLang on ${song.id}`);
    assert.equal(BANNED_LANG_VALUES.has(val), false, `[songDetails] non-standard originalLang="${val}" on ${song.id}`);
    assert.equal(BANNED_LANG_RE.test(val), false, `[songDetails] leaky originalLang="${val}" on ${song.id}`);
  }

  for (const [inst, cat] of [
    ['violin', metaMod.VIOLIN_CATALOG],
    ['guitar', metaMod.GUITAR_CATALOG],
    ['drums', metaMod.DRUM_SONG_CATALOG],
  ]) {
    for (const song of cat) {
      const val = song.names?.originalLang;
      assert.ok(typeof val === 'string' && val.trim().length > 0, `[${inst}] missing names.originalLang on ${song.id}`);
      assert.equal(bannedEnMetaLang.has(val), false, `[${inst}] non-standard originalLang="${val}" on ${song.id}`);
    }
  }
});

test('10. Non-English catalog entries preserve authentic originalTitle and avoid literal titleEn regressions', async () => {
  const catalogMod = await bundleAndImport(`
    export { SONG_CATALOG, resolveSongDetails } from './data/songCatalog';
    export { VIOLIN_CATALOG } from './data/violin/violinCatalog';
    export { GUITAR_CATALOG } from './data/guitar/guitarCatalog';
    export { DRUM_SONG_CATALOG } from './data/drums/drumCatalog';
  `);

  const pianoById = new Map(catalogMod.SONG_CATALOG.map((s) => [s.id, s]));
  const pianoOriginalChecks = [
    ['beg-little-boat', '반달'],
    ['beg-three-bears', '곰 세 마리'],
    ['beg-painter', 'Jestem malarzem'],
    ['beg-red-riding-hood', 'Chapeuzinho Vermelho'],
    ['beg-little-star', 'Ah ! vous dirai-je, maman'],
    ['cls-chpn-op10-e01', 'Étude en ut majeur, Op. 10 n° 1'],
    ['etude-pd-scarlatti-k52', 'Sonata in re minore, K. 52 (L. 267)'],
    ['cls-ty-juni', 'Июнь. Баркарола (Времена года, соч. 37a)'],
    ['cls-pd-rac-op33-5', 'Этюд-картина ре минор, соч. 33 № 5'],
    ['cls-grieg-butterfly', 'Sommerfugl, Op. 43 Nr. 1'],
    ['ost-game-tetris', 'Коробейники'],
    ['ost-nausicaa', '風の谷のナウシカ'],
    ['ost-cruel-angel', '残酷な天使のテーゼ'],
    ['pop-famous-jay-bencaogangmu', '本草纲目'],
  ];
  for (const [id, expectedOrig] of pianoOriginalChecks) {
    const song = pianoById.get(id);
    assert.ok(song, `Missing piano song ${id}`);
    const details = catalogMod.resolveSongDetails(song);
    assert.equal(details.names?.original, expectedOrig, `[piano/${id}] originalTitle regressed`);
  }

  const bannedTitleEnSubstrings = ['Chinese Herbal Manual', 'Suddenly Myself'];
  for (const [inst, list] of [
    ['piano', catalogMod.SONG_CATALOG],
    ['violin', catalogMod.VIOLIN_CATALOG],
    ['guitar', catalogMod.GUITAR_CATALOG],
    ['drums', catalogMod.DRUM_SONG_CATALOG],
  ]) {
    for (const song of list) {
      for (const bad of bannedTitleEnSubstrings) {
        assert.equal(
          (song.titleEn || '').includes(bad),
          false,
          `[${inst}/${song.id}] literal mistranslation "${bad}" regressed in titleEn: ${song.titleEn}`,
        );
        assert.equal(
          (song.description || '').includes(bad),
          false,
          `[${inst}/${song.id}] literal mistranslation "${bad}" regressed in description: ${song.description}`,
        );
      }
    }
  }
  const bannedLocalizedTitlesByLang = {
    fr: ['Black Key Étude', 'Winter Wind Étude', 'Ocean Étude', 'Raindrop Prélude', 'The Seasons', 'Bridal Chorus', 'The Happy Farmer', 'Child Falling Asleep', 'Pleading Child', 'Spring Song', 'Christmas Knot'],
    de: ['Black Key Étude', 'Winter Wind Étude', 'Ocean Étude', 'Raindrop Präludium', 'The Seasons', 'Bridal Chorus', 'The Happy Farmer', 'Child Falling Asleep', 'Pleading Child', 'Spring Song', 'Christmas Knot'],
    es: ['Black Key Étude', 'Winter Wind Étude', 'Ocean Étude', 'Raindrop Prelude', 'The Seasons', 'Bridal Chorus', 'The Happy Farmer', 'Child Falling Asleep', 'Pleading Child', 'Spring Song', 'Christmas Knot'],
    ja: ['喜歓你'],
  };
  for (const lang of ['zh-Hant', 'ja', 'ko', 'fr', 'de', 'es']) {
    for (const inst of ['piano', 'violin', 'guitar', 'drums']) {
      const raw = fs.readFileSync(`${ROOT}public/i18n/catalog/${lang}/${inst}.json`, 'utf8');
      for (const bad of bannedTitleEnSubstrings) {
        assert.equal(raw.includes(bad), false, `[${lang}/${inst}] literal mistranslation "${bad}" leaked in localized catalog`);
      }
      const cards = JSON.parse(raw);
      const bannedForLang = bannedLocalizedTitlesByLang[lang] || [];
      for (const [id, entry] of Object.entries(cards)) {
        const title = entry?.t || '';
        for (const badTitle of bannedForLang) {
          assert.equal(
            title.includes(badTitle),
            false,
            `[${lang}/${inst}/${id}] banned title fragment "${badTitle}" regressed in t="${title}"`,
          );
        }
      }
    }
  }

  const guitarById = new Map(catalogMod.GUITAR_CATALOG.map((s) => [s.id, s]));
  for (const [id, expectedOrig] of [
    ['gmp-naruto-sadness-sorrow', '哀と悲'],
    ['gpop-qi-yue-shang', '七月上'],
    ['gpop-ceng-jing-de-ni', '曾经的你'],
    ['gpop-hua-hai', '花海'],
    ['gpop-scarborough-fair', 'Scarborough Fair'],
    ['gpop-besame-mucho', 'Bésame Mucho'],
  ]) {
    const song = guitarById.get(id);
    assert.ok(song, `Missing guitar song ${id}`);
    assert.equal(song.names?.original, expectedOrig, `[guitar/${id}] originalTitle regressed`);
  }

  const violinById = new Map(catalogMod.VIOLIN_CATALOG.map((s) => [s.id, s]));
  const chopinNocturne = violinById.get('vcl-chopin-nocturne-20-violin');
  assert.ok(chopinNocturne, 'Missing violin song vcl-chopin-nocturne-20-violin');
  assert.equal(chopinNocturne.names?.original, 'Nocturne en ut dièse mineur, op. posth.');
});

test('Topbar HUD badges (key, time, tempo) and GitHub button stay visible on tablet/compact landscape breakpoints', () => {
  const css = fs.readFileSync(path.join(ROOT, 'src/styles/app.css'), 'utf8');

  const bp1180 = css.match(/@media\s*\(max-width:\s*1180px\)\s*\{([\s\S]*?)\n\}/);
  assert.ok(bp1180, 'Expected @media (max-width: 1180px) block in src/styles/app.css');
  for (const cls of ['.hud-badge-key', '.hud-badge-time', '.hud-badge-tempo']) {
    assert.equal(
      bp1180[1].includes(cls),
      false,
      `@media (max-width: 1180px) must not hide ${cls}`,
    );
  }

  const bp1220 = css.match(/@media\s*\(max-width:\s*1220px\)\s*\{([\s\S]*?)\n\}/);
  assert.ok(bp1220, 'Expected @media (max-width: 1220px) block in src/styles/app.css');
  assert.equal(
    bp1220[1].includes('.btn-github-hud'),
    false,
    '@media (max-width: 1220px) must not hide .btn-github-hud',
  );
});
