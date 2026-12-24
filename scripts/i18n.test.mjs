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
const SIMPLIFIED_ONLY_RE = /[钢谱练节选设隐简键响声击扫转换关乐启复随单库]/;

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

  for (const meta of config.LANGUAGE_METADATA) {
    assert.equal(REGION_SUBTAG_RE.test(meta.code), false, `Region code leaked in ${meta.code}`);
    assert.equal(meta.htmlLang, meta.code);
    assert.equal(meta.collatorLocale, meta.code);
    assert.equal(FLAG_EMOJI_RE.test(meta.nativeName), false);
    assert.equal(FLAG_EMOJI_RE.test(meta.shortLabel), false);
    for (const banned of FORBIDDEN_REGION_LABELS) {
      assert.equal(meta.nativeName.includes(banned), false);
      assert.equal(meta.shortLabel.includes(banned), false);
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
      if (lang === 'zh-Hant' || lang === 'ja') {
        assert.equal(
          SIMPLIFIED_ONLY_RE.test(value),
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
        assert.equal(SIMPLIFIED_ONLY_RE.test(val), false, `[zh-Hant] Simplified char in ${label}: "${val}"`);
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
