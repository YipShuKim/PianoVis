import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  ARKTS_UTIL_STUB,
  HARMONY_ROOT,
  LOCALIZATION_KIT_STUB,
  loadEtsModule,
} from './helpers/ets_loader.mjs';

const I18N_DIR = path.join(HARMONY_ROOT, 'entry/src/main/resources/rawfile/i18n');
const EXPECTED_LOCALES = ['zh-Hans', 'zh-Hant', 'en', 'ja', 'ko', 'fr', 'de', 'es'];
const PLACEHOLDER_RE = /\{[a-zA-Z0-9_]+\}/g;
const FLAG_EMOJI_RE = /[\u{1F1E6}-\u{1F1FF}]{2}/u;
const HAN_RE = /\p{Script=Han}/u;

// Characters that are unambiguously Simplified-only (absent from standard Traditional Chinese and Japanese Kanji).
const SIMPLIFIED_ONLY_CHARS =
  '为这们个说时发对开关问题请欢没给让还进过动机长门车东书电话网线调谱乐钢琴键阶击'.replace('琴', '');

const FORBIDDEN_TERMS = [
  'SCORE_SOURCES.md',
  '完整曲库',
  '公有领域',
  '完整曲庫',
  '公有領域',
];

function loadAllPacks() {
  const packs = new Map();
  for (const locale of EXPECTED_LOCALES) {
    const filePath = path.join(I18N_DIR, `${locale}.json`);
    assert.ok(fs.existsSync(filePath), `Missing i18n pack: ${locale}.json`);
    packs.set(locale, JSON.parse(fs.readFileSync(filePath, 'utf8')));
  }
  return packs;
}

function parseHarmonyColor(hex) {
  const clean = hex.replace(/^#/, '');
  if (clean.length === 6) {
    return {
      a: 1,
      r: parseInt(clean.slice(0, 2), 16),
      g: parseInt(clean.slice(2, 4), 16),
      b: parseInt(clean.slice(4, 6), 16),
    };
  }
  if (clean.length === 8) {
    return {
      a: parseInt(clean.slice(0, 2), 16) / 255,
      r: parseInt(clean.slice(2, 4), 16),
      g: parseInt(clean.slice(4, 6), 16),
      b: parseInt(clean.slice(6, 8), 16),
    };
  }
  throw new Error(`Invalid Harmony color hex: ${hex}`);
}

function compositeOver(fg, bg) {
  return {
    a: 1,
    r: fg.r * fg.a + bg.r * (1 - fg.a),
    g: fg.g * fg.a + bg.g * (1 - fg.a),
    b: fg.b * fg.a + bg.b * (1 - fg.a),
  };
}

function relativeLuminance(color) {
  const channels = [color.r, color.g, color.b].map((value) => {
    const s = value / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrastRatio(c1, c2) {
  const l1 = relativeLuminance(c1);
  const l2 = relativeLuminance(c2);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

test('exactly 8 region-neutral i18n packs exist with 100% key and placeholder parity', () => {
  const actualFiles = fs
    .readdirSync(I18N_DIR)
    .filter((name) => name.endsWith('.json'))
    .map((name) => name.replace(/\.json$/, ''))
    .sort();
  assert.deepEqual(actualFiles, [...EXPECTED_LOCALES].sort());

  const packs = loadAllPacks();
  const basePack = packs.get('en');
  const baseKeys = Object.keys(basePack).sort();
  assert.ok(baseKeys.length >= 800, `Expected full localization pack, got ${baseKeys.length} keys`);

  for (const [locale, pack] of packs.entries()) {
    const keys = Object.keys(pack).sort();
    const missing = baseKeys.filter((k) => !(k in pack));
    const extra = keys.filter((k) => !(k in basePack));
    assert.deepEqual(missing, [], `${locale} missing keys`);
    assert.deepEqual(extra, [], `${locale} extra keys`);

    for (const key of baseKeys) {
      const value = pack[key];
      assert.equal(typeof value, 'string', `${locale}.${key} must be a string`);
      assert.ok(value.trim().length > 0, `${locale}.${key} must be non-empty`);

      const expectedPh = (basePack[key].match(PLACEHOLDER_RE) ?? []).sort();
      const actualPh = (value.match(PLACEHOLDER_RE) ?? []).sort();
      assert.deepEqual(actualPh, expectedPh, `Placeholder mismatch in ${locale}.${key}`);
    }
  }
});

test('i18n packs contain zero flag emojis, zero forbidden terms, and clean script separation', () => {
  const packs = loadAllPacks();

  // Sanity-check that the Simplified-only detector actually triggers on zh-Hans
  const zhHansText = Object.values(packs.get('zh-Hans')).join('');
  assert.ok(
    [...SIMPLIFIED_ONLY_CHARS].some((ch) => zhHansText.includes(ch)),
    'SIMPLIFIED_ONLY_CHARS sanity check failed'
  );

  for (const [locale, pack] of packs.entries()) {
    for (const [key, value] of Object.entries(pack)) {
      assert.equal(FLAG_EMOJI_RE.test(value), false, `Flag emoji leak in ${locale}.${key}: ${value}`);
      for (const term of FORBIDDEN_TERMS) {
        assert.equal(
          value.includes(term),
          false,
          `Forbidden term "${term}" in ${locale}.${key}: ${value}`
        );
      }

      if (locale === 'zh-Hant' || locale === 'ja') {
        for (const ch of SIMPLIFIED_ONLY_CHARS) {
          assert.equal(
            value.includes(ch),
            false,
            `Simplified-only char "${ch}" leaked into ${locale}.${key}: ${value}`
          );
        }
      }

      if (['en', 'ko', 'fr', 'de', 'es'].includes(locale)) {
        assert.equal(
          HAN_RE.test(value),
          false,
          `Han character leaked into ${locale}.${key}: ${value}`
        );
      }
    }
  }
});

test('playCountBadge.one rule is present and singularized across packs', () => {
  const packs = loadAllPacks();
  for (const [locale, pack] of packs.entries()) {
    const plural = pack['ui.home.playCountBadge'];
    const singular = pack['ui.home.playCountBadge.one'];
    assert.ok(plural && plural.includes('{count}'), `${locale} missing plural playCountBadge`);
    assert.ok(singular && singular.includes('{count}'), `${locale} missing singular playCountBadge.one`);
  }
  assert.match(packs.get('en')['ui.home.playCountBadge.one'], /\btime\b/);
  assert.doesNotMatch(packs.get('en')['ui.home.playCountBadge.one'], /\btimes\b/);
  assert.match(packs.get('es')['ui.home.playCountBadge.one'], /\bvez\b/);
  assert.doesNotMatch(packs.get('es')['ui.home.playCountBadge.one'], /\bveces\b/);
});

test('AppLanguage.ets normalizes tags and applies playCountBadge.one rule', async () => {
  const {
    ALL_APP_LANGUAGES,
    AppLanguage,
    AppLanguageStore,
    getLanguageNativeName,
    isChineseLanguage,
    normalizeAppLanguage,
  } = await loadEtsModule('entry/src/main/ets/app/AppLanguage.ets', {
    '@kit.LocalizationKit': LOCALIZATION_KIT_STUB,
    '@kit.ArkTS': ARKTS_UTIL_STUB,
  });

  assert.deepEqual([...ALL_APP_LANGUAGES].sort(), [...EXPECTED_LOCALES].sort());
  assert.equal(normalizeAppLanguage('zh_CN'), AppLanguage.SimplifiedChinese);
  assert.equal(normalizeAppLanguage('zh-Hans-CN'), AppLanguage.SimplifiedChinese);
  assert.equal(normalizeAppLanguage('zh-TW'), AppLanguage.TraditionalChinese);
  assert.equal(normalizeAppLanguage('zh_Hant_HK'), AppLanguage.TraditionalChinese);
  assert.equal(normalizeAppLanguage('zh-MO'), AppLanguage.TraditionalChinese);
  assert.equal(normalizeAppLanguage('en-US'), AppLanguage.English);
  assert.equal(normalizeAppLanguage('ja_JP'), AppLanguage.Japanese);
  assert.equal(normalizeAppLanguage('ko-KR'), AppLanguage.Korean);
  assert.equal(normalizeAppLanguage('fr-FR'), AppLanguage.French);
  assert.equal(normalizeAppLanguage('de-DE'), AppLanguage.German);
  assert.equal(normalizeAppLanguage('es-MX'), AppLanguage.Spanish);
  assert.equal(normalizeAppLanguage('pt-BR'), undefined);
  assert.equal(normalizeAppLanguage(''), undefined);

  assert.equal(isChineseLanguage(AppLanguage.SimplifiedChinese), true);
  assert.equal(isChineseLanguage(AppLanguage.TraditionalChinese), true);
  assert.equal(isChineseLanguage(AppLanguage.Japanese), false);

  for (const lang of ALL_APP_LANGUAGES) {
    assert.ok(getLanguageNativeName(lang).length > 0);
  }

  const encoder = new TextEncoder();
  const fakeResMgr = {
    getRawFileContentSync: (relPath) => {
      const fullPath = path.join(HARMONY_ROOT, 'entry/src/main/resources/rawfile', relPath);
      return encoder.encode(fs.readFileSync(fullPath, 'utf8'));
    },
  };
  const store = new AppLanguageStore(fakeResMgr);
  assert.equal(
    store.text(AppLanguage.English, 'ui.home.playCountBadge', new Map([['count', '1']])),
    'Played 1 time locally'
  );
  assert.equal(
    store.text(AppLanguage.English, 'ui.home.playCountBadge', new Map([['count', '4']])),
    'Played 4 times locally'
  );
  assert.equal(
    store.text(AppLanguage.TraditionalChinese, 'ui.home.playCountBadge', new Map([['count', '1']])),
    '本機播放 1 次'
  );
  // Missing key falls back gracefully to key string
  assert.equal(store.text(AppLanguage.English, 'nonexistent.missing.key'), 'nonexistent.missing.key');
});

test('Theme.ets matches parity palette tokens and passes WCAG AA (>= 4.5:1) contrast', async () => {
  const {
    DARK_THEME,
    LIGHT_THEME,
    SELECTION_GRADIENT_END,
    SELECTION_GRADIENT_START,
    resolvePianoTheme,
  } = await loadEtsModule('entry/src/main/ets/app/Theme.ets');

  assert.equal(resolvePianoTheme(true), DARK_THEME);
  assert.equal(resolvePianoTheme(false), LIGHT_THEME);

  // Exact spec parity check against docs/MOBILE_PARITY_SPEC.md
  assert.equal(DARK_THEME.background, '#080A0F');
  assert.equal(DARK_THEME.backgroundElevated, '#121621');
  assert.equal(DARK_THEME.cardBackground, '#10141F');
  assert.equal(DARK_THEME.textPrimary, '#F6F2E9');
  assert.equal(DARK_THEME.textSecondary, '#D5CFC3');
  assert.equal(DARK_THEME.textMuted, '#8F98A8');
  assert.equal(DARK_THEME.gold, '#D4AF5A');
  assert.equal(DARK_THEME.goldBright, '#F5C85B');
  assert.equal(DARK_THEME.rightHand, '#F59E0B');
  assert.equal(DARK_THEME.leftHand, '#38BDF8');
  assert.equal(DARK_THEME.emerald, '#34D399');
  assert.equal(DARK_THEME.rose, '#FB7185');

  assert.equal(LIGHT_THEME.background, '#F6F1E7');
  assert.equal(LIGHT_THEME.backgroundElevated, '#FFFFFF');
  assert.equal(LIGHT_THEME.cardBackground, '#FFFDF8');
  assert.equal(LIGHT_THEME.textPrimary, '#1B1813');
  assert.equal(LIGHT_THEME.textSecondary, '#4A4338');
  assert.equal(LIGHT_THEME.textMuted, '#665D50');
  assert.equal(LIGHT_THEME.gold, '#805813');
  assert.equal(LIGHT_THEME.goldBright, '#714905');
  assert.equal(LIGHT_THEME.rightHand, '#D97706');
  assert.equal(LIGHT_THEME.leftHand, '#0284C7');
  assert.equal(LIGHT_THEME.emerald, '#006447');
  assert.equal(LIGHT_THEME.rose, '#B9133B');

  for (const [label, theme] of [
    ['DARK', DARK_THEME],
    ['LIGHT', LIGHT_THEME],
  ]) {
    const baseBg = parseHarmonyColor(theme.background);
    const surfaces = {
      background: baseBg,
      backgroundElevated: parseHarmonyColor(theme.backgroundElevated),
      cardBackground: parseHarmonyColor(theme.cardBackground),
      surface: compositeOver(parseHarmonyColor(theme.surface), baseBg),
      surfaceStrong: compositeOver(parseHarmonyColor(theme.surfaceStrong), baseBg),
    };

    for (const [bgName, bgColor] of Object.entries(surfaces)) {
      for (const fgKey of ['textPrimary', 'textSecondary', 'textMuted']) {
        const ratio = contrastRatio(parseHarmonyColor(theme[fgKey]), bgColor);
        assert.ok(
          ratio >= 4.5,
          `${label} ${fgKey} on ${bgName} contrast ${ratio.toFixed(2)}:1 < 4.5:1`
        );
      }
    }

    for (const fgKey of ['gold', 'goldBright', 'rightHandBright', 'leftHandBright', 'emerald', 'rose']) {
      const ratio = contrastRatio(parseHarmonyColor(theme[fgKey]), baseBg);
      assert.ok(
        ratio >= 4.5,
        `${label} ${fgKey} on background contrast ${ratio.toFixed(2)}:1 < 4.5:1`
      );
    }

    const paper = parseHarmonyColor(theme.paperBackground);
    for (const inkKey of ['ink', 'inkMuted']) {
      const ratio = contrastRatio(parseHarmonyColor(theme[inkKey]), paper);
      assert.ok(
        ratio >= 4.5,
        `${label} ${inkKey} on paperBackground contrast ${ratio.toFixed(2)}:1 < 4.5:1`
      );
    }
  }

  // Solid gold selection button labels use dark ink text in both themes
  const darkLabel = parseHarmonyColor(LIGHT_THEME.textPrimary);
  assert.ok(contrastRatio(darkLabel, parseHarmonyColor(SELECTION_GRADIENT_START)) >= 4.5);
  assert.ok(contrastRatio(darkLabel, parseHarmonyColor(SELECTION_GRADIENT_END)) >= 4.5);
});

test('[2,3] all player and secondary screen strings resolve in every bundled locale', () => {
  const packs = loadAllPacks();
  const dir = path.join(HARMONY_ROOT, 'entry/src/main/ets/views');
  const keys = new Set();
  for (const view of ['ControlBarView', 'PedalLyreView', 'VisualizerView', 'SolfegeRibbonView', 'HomeView',
    'FavoritesView', 'ComposerSongsView', 'SongCardView', 'PlaylistSheet', 'SettingsSheet', 'SongInfoSheet', 'LibraryManagerSheet']) {
    const text = fs.readFileSync(path.join(dir, view + '.ets'), 'utf8');
    for (const match of text.matchAll(/'((?:ui|native)\.[a-zA-Z0-9.]+)'/g)) keys.add(match[1]);
  }
  assert.ok(keys.size > 100);
  for (const [locale, pack] of packs) {
    for (const key of keys) assert.ok(pack[key]?.trim(), locale + ' ' + key);
  }
});

test('[2,3] pedal, library reset, category counts and loop markers remain legible in both themes', async () => {
  const { DARK_THEME, LIGHT_THEME } = await loadEtsModule('entry/src/main/ets/app/Theme.ets');
  const reset = fs.readFileSync(path.join(HARMONY_ROOT, 'entry/src/main/ets/views/LibraryManagerSheet.ets'), 'utf8');
  const [, darkInk, lightInk] = reset.match(/fontColor\(this\.isDarkMode \? '(#\w+)' : '(#\w+)'\)/);
  for (const [theme, ink, pedalBg, loop, track] of [
    [DARK_THEME, darkInk, '#161410', '#7DD3FC', '#0D111B'],
    [LIGHT_THEME, lightInk, '#EDE5D5', '#005682', '#E6DFD0'],
  ]) {
    const slider = theme.isDark ? '#70798A' : '#817A74';
    const future = theme.isDark ? '#AD94A3B8' : '#CE45566C';
    const trackColor = parseHarmonyColor(track);
    assert.ok(contrastRatio(compositeOver(parseHarmonyColor(future), trackColor), trackColor) >= 3);
    assert.ok(contrastRatio(parseHarmonyColor(slider), parseHarmonyColor(pedalBg)) >= 3);
    for (const [fg, bg] of [[ink, theme.rose], [theme.textSecondary, pedalBg], [theme.leftHandBright, theme.background],
      [theme.textMuted, theme.background], [loop, track]]) {
      assert.ok(contrastRatio(parseHarmonyColor(fg), parseHarmonyColor(bg)) >= 4.5, fg + ' on ' + bg);
    }
  }
});
