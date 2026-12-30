/**
 * Exports synchronized 8-locale JSON packs for Android and HarmonyOS from:
 *   - src/i18n/locales/*.ts
 *   - ios/PianoVis/Sources/App/NativeStrings.swift
 *   - ios/PianoVis/Sources/App/MusicStrings.swift
 *   - ios/PianoVis/Sources/App/StateStrings.swift
 *   - ios/PianoVis/Sources/App/WebStrings.swift (parity check + missing variant merge)
 *
 * Output schema:
 *   Flat UTF-8 JSON object (`Record<string, string>`) sorted lexicographically by key.
 *   - Arrays of `{ value, ... }` objects flatten to `<path>.<value>.<field>`.
 *   - Web formatter functions serialize to named `{param}` templates matching `src/i18n/types.ts`.
 *   - Branching formatters emit deterministic variant keys (for example `.one`, `.empty`, `.noNext`,
 *     `.singleLoop`, `.fixed`, `.movable`, `.listLoop`, `.shuffle`, `.double`, `.open`, `.poly`).
 *   - Swift native/music/state keys preserve their existing placeholders (`{p0}`, `{count}`, `{query}`, etc.).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(scriptDir, '..');

export const LOCALES = ['zh-Hans', 'zh-Hant', 'en', 'ja', 'ko', 'fr', 'de', 'es'];

const SWIFT_CASE_TO_LOCALE = {
  simplifiedChinese: 'zh-Hans',
  traditionalChinese: 'zh-Hant',
  english: 'en',
  japanese: 'ja',
  korean: 'ko',
  french: 'fr',
  german: 'de',
  spanish: 'es',
};

const HAN_RE = /[\u4e00-\u9fff]/;
const FLAG_EMOJI_RE = /[\u{1f1e6}-\u{1f1ff}]{2}/u;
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
const BANNED_MOBILE_SUBSTRINGS = ['SCORE_SOURCES.md', '完整曲库', '公有领域'];
const BANNED_MOBILE_RE = /score_sources\.md/i;
const PLACEHOLDER_RE = /\{([a-zA-Z0-9_]+)\}/g;

const FUNCTION_SERIALIZERS = {
  'ui.common.versionTitle': (fn) => [['', fn('{version}')]],
  'ui.home.showingCount': (fn) => [['', fn('{shown}', '{total}')]],
  'ui.home.showingRange': (fn) => [['', fn('{start}', '{end}', '{total}')]],
  'ui.home.artistCountMeta': (fn) => [['', fn('{count}')]],
  'ui.home.playCountBadge': (fn) => [
    ['', fn('{count}')],
    ['.one', replaceStandaloneNumber(fn(1), 1, '{count}')],
  ],
  'ui.home.crossCategoryBanner': (fn) => [['', fn('{count}')]],
  'ui.home.noteEvents': (fn) => [['', fn('{count}')]],
  'ui.home.songCountSuffix': (fn) => [['', fn('{count}')]],
  'ui.home.alsoKnownAs': (fn) => [['', fn('{alias}')]],
  'ui.home.expandAllArtists': (fn) => [['', fn('{count}')]],
  'ui.home.gradeLabel': (fn) => [['', fn('{grade}')]],
  'ui.home.paginationSummary': (fn) => [
    ['', fn('{total}', '{page}', '{totalPages}', '{start}', '{end}')],
  ],
  'ui.home.deleteImportedAria': (fn) => [['', fn('{title}')]],
  'ui.home.importMidiError': (fn) => [['', fn('{fileName}', '{reason}')]],
  'ui.home.violinPolyTooltip': (fn) => [['', fn('{chordCount}', '{maxPoly}')]],
  'ui.home.guitarChordTooltip': (fn) => [['', fn('{chordCount}', '{maxPoly}')]],
  'ui.visualizer.measureBeat': (fn) => [['', fn('{measure}', '{beat}')]],
  'ui.visualizer.pickupBeat': (fn) => [['', fn('{beat}')]],
  'ui.visualizer.measureOnly': (fn) => [['', fn('{measure}')]],
  'ui.visualizer.stage3dUnavailable': (fn) => [['', fn('{instrument}')]],
  'ui.controlBar.prevTrackTitle': (fn) => [
    ['', fn('{trackTitle}')],
    ['.empty', fn(undefined)],
  ],
  'ui.controlBar.nextTrackTitle': (fn) => [
    ['', fn('{trackTitle}')],
    ['.empty', fn(undefined)],
  ],
  'ui.controlBar.playlistToggleTitle': (fn) => [
    ['', fn('{pos}', '{total}', '{nextTitle}', false)],
    ['.noNext', fn('{pos}', '{total}', undefined, false)],
    ['.singleLoop', fn('{pos}', '{total}', undefined, true)],
  ],
  'ui.controlBar.playModeButtonTitle': (fn) => [
    ['.listLoop', fn('list-loop', '{nextTitle}')],
    ['.listLoop.noNext', fn('list-loop', undefined)],
    ['.singleLoop', fn('single-loop', undefined)],
    ['.shuffle', fn('shuffle', '{nextTitle}')],
    ['.shuffle.noNext', fn('shuffle', undefined)],
  ],
  'ui.playlist.singleLoopBannerDesc': (fn) => [
    ['', fn('{manualNextTitle}')],
    ['.empty', fn(undefined)],
  ],
  'ui.playlist.filteredCount': (fn) => [['', fn('{shown}', '{total}')]],
  'ui.settingsDrawer.vocalModeDesc': (fn) => [
    ['.fixed', fn('fixed')],
    ['.movable', fn('movable')],
  ],
  'ui.settingsDrawer.engineLoading': (fn) => [['', fn('{loaded}', '{total}')]],
  'ui.sheet.violinSheetAria': (fn) => [['', fn('{title}')]],
  'ui.sheet.guitarSheetAria': (fn) => [['', fn('{title}')]],
  'ui.sheet.drumSheetAria': (fn) => [['', fn('{title}')]],
  'ui.sheet.drumSystemAria': (fn) => [['', fn('{index}')]],
  'ui.fpsBadge.avgMaxTooltip': (fn) => [['', fn('{avgMs}', '{maxMs}')]],
  'ui.fpsBadge.idleTooltip': (fn) => [['', fn('{fps}')]],
  'ui.fpsBadge.ariaRate': (fn) => [['', fn('{fps}')]],
  'ui.fpsBadge.ariaRateIdle': (fn) => [['', fn('{fps}')]],
  'ui.fpsBadge.frameTimeSummary': (fn) => [['', fn('{avgMs}', '{maxMs}')]],
  'ui.fpsBadge.windowLabel': (fn) => [['', fn('{seconds}')]],
  'ui.violin.positionLabel': (fn) => [['', fn('{pos}')]],
  'ui.violin.polyChordBadge': (fn) => [
    ['.chord', replaceStandaloneNumber(fn(3), 3, '{maxPoly}')],
    ['.double', fn(2)],
  ],
  'ui.guitar.fretLabel': (fn) => [
    ['', fn('{fret}')],
    ['.open', fn(0)],
  ],
  'ui.guitar.positionLabel': (fn) => [['', fn('{pos}')]],
  'ui.guitar.barreLabel': (fn) => [['', fn('{romanFret}')]],
  'ui.guitar.chordBadgeCount': (fn) => [['', fn('{count}')]],
  'ui.guitar.chordStrBadge': (fn) => [['', fn('{count}')]],
  'ui.guitar.polyChordBadge': (fn) => [
    ['.strings', replaceStandaloneNumber(fn(5), 5, '{maxPoly}')],
    ['.notes', replaceStandaloneNumber(fn(3), 3, '{maxPoly}')],
    ['.poly', fn(2)],
  ],
  'ui.credits.starsSnapshot': (fn) => [['', fn('{date}')]],
  'ui.credits.songCountChip': (fn) => [['', fn('{count}')]],
  'ui.errors.scoreNotFound': (fn) => [['', fn('{instrument}', '{label}')]],
  'ui.errors.scoreLoadFailed': (fn) => [['', fn('{instrument}', '{label}')]],
  'ui.errors.importedNotFound': (fn) => [['', fn('{title}')]],
};

function replaceStandaloneNumber(text, num, replacement) {
  const pattern = new RegExp(`(?<!\\d)${num}(?!\\d)`);
  if (!pattern.test(text)) {
    throw new Error(`Expected numeric placeholder ${num} in formatted string: "${text}"`);
  }
  return text.replace(pattern, replacement);
}

function parseArgs(argv) {
  let workspaceRoot = repoRoot;
  let outAndroid = null;
  let outHarmony = null;
  let check = false;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--check') {
      check = true;
    } else if (arg.startsWith('--workspace-root=')) {
      workspaceRoot = path.resolve(arg.slice('--workspace-root='.length));
    } else if (arg === '--workspace-root') {
      if (i + 1 >= argv.length) throw new Error('Missing value for --workspace-root');
      workspaceRoot = path.resolve(argv[i + 1]);
      i += 1;
    } else if (arg.startsWith('--out-android=')) {
      outAndroid = path.resolve(arg.slice('--out-android='.length));
    } else if (arg === '--out-android') {
      if (i + 1 >= argv.length) throw new Error('Missing value for --out-android');
      outAndroid = path.resolve(argv[i + 1]);
      i += 1;
    } else if (arg.startsWith('--out-harmony=')) {
      outHarmony = path.resolve(arg.slice('--out-harmony='.length));
    } else if (arg === '--out-harmony') {
      if (i + 1 >= argv.length) throw new Error('Missing value for --out-harmony');
      outHarmony = path.resolve(argv[i + 1]);
      i += 1;
    } else {
      throw new Error(`Unknown CLI argument: ${arg}`);
    }
  }

  return {
    workspaceRoot,
    outAndroid: outAndroid ?? path.join(workspaceRoot, 'android', 'app', 'src', 'main', 'assets', 'i18n'),
    outHarmony:
      outHarmony ?? path.join(workspaceRoot, 'harmony', 'entry', 'src', 'main', 'resources', 'rawfile', 'i18n'),
    check,
  };
}

async function loadWebLocalePacks() {
  const result = await build({
    absWorkingDir: repoRoot,
    stdin: {
      resolveDir: path.join(repoRoot, 'src'),
      contents: `
        export { LOCALE_ZH_HANS } from './i18n/locales/zh-Hans';
        export { LOCALE_ZH_HANT } from './i18n/locales/zh-Hant';
        export { LOCALE_EN } from './i18n/locales/en';
        export { LOCALE_JA } from './i18n/locales/ja';
        export { LOCALE_KO } from './i18n/locales/ko';
        export { LOCALE_FR } from './i18n/locales/fr';
        export { LOCALE_DE } from './i18n/locales/de';
        export { LOCALE_ES } from './i18n/locales/es';
      `,
    },
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
    logLevel: 'silent',
  });
  const code = Buffer.from(result.outputFiles[0].contents).toString('base64');
  const mod = await import(`data:text/javascript;base64,${code}`);
  return {
    'zh-Hans': mod.LOCALE_ZH_HANS,
    'zh-Hant': mod.LOCALE_ZH_HANT,
    en: mod.LOCALE_EN,
    ja: mod.LOCALE_JA,
    ko: mod.LOCALE_KO,
    fr: mod.LOCALE_FR,
    de: mod.LOCALE_DE,
    es: mod.LOCALE_ES,
  };
}

function flattenWebPack(obj, prefix = '', out = {}) {
  if (typeof obj === 'string') {
    out[prefix] = obj;
    return out;
  }
  if (typeof obj === 'function') {
    const serializer = FUNCTION_SERIALIZERS[prefix];
    if (!serializer) {
      throw new Error(`No serializer configured for formatter function: ${prefix}`);
    }
    for (const [suffix, rendered] of serializer(obj)) {
      if (typeof rendered !== 'string' || rendered.trim().length === 0) {
        throw new Error(`Serializer returned empty value for ${prefix}${suffix}`);
      }
      out[`${prefix}${suffix}`] = rendered;
    }
    return out;
  }
  if (Array.isArray(obj)) {
    obj.forEach((item, index) => {
      if (item && typeof item === 'object' && typeof item.value === 'string') {
        for (const [field, value] of Object.entries(item)) {
          if (field === 'value') continue;
          flattenWebPack(value, `${prefix}.${item.value}.${field}`, out);
        }
      } else {
        flattenWebPack(item, `${prefix}[${index}]`, out);
      }
    });
    return out;
  }
  if (obj && typeof obj === 'object') {
    for (const [key, value] of Object.entries(obj)) {
      flattenWebPack(value, prefix ? `${prefix}.${key}` : key, out);
    }
  }
  return out;
}

class SwiftScanner {
  constructor(source, fileLabel) {
    this.source = source;
    this.fileLabel = fileLabel;
    this.pos = 0;
  }

  skipTrivia() {
    while (this.pos < this.source.length) {
      const ch = this.source[this.pos];
      const next = this.source[this.pos + 1];
      if (ch === ' ' || ch === '\t' || ch === '\r' || ch === '\n') {
        this.pos += 1;
      } else if (ch === '/' && next === '/') {
        this.pos += 2;
        while (this.pos < this.source.length && this.source[this.pos] !== '\n') {
          this.pos += 1;
        }
      } else if (ch === '/' && next === '*') {
        this.pos += 2;
        while (
          this.pos + 1 < this.source.length &&
          !(this.source[this.pos] === '*' && this.source[this.pos + 1] === '/')
        ) {
          this.pos += 1;
        }
        this.pos += 2;
      } else {
        break;
      }
    }
  }

  peek() {
    this.skipTrivia();
    return this.source[this.pos];
  }

  expect(char) {
    this.skipTrivia();
    if (this.source[this.pos] !== char) {
      throw new Error(`${this.fileLabel}: expected '${char}' at offset ${this.pos}`);
    }
    this.pos += 1;
  }

  readIdentifier() {
    this.skipTrivia();
    const start = this.pos;
    while (this.pos < this.source.length && /[a-zA-Z0-9_]/.test(this.source[this.pos])) {
      this.pos += 1;
    }
    if (this.pos === start) {
      throw new Error(`${this.fileLabel}: expected identifier at offset ${this.pos}`);
    }
    return this.source.slice(start, this.pos);
  }

  readString() {
    this.expect('"');
    let out = '';
    while (this.pos < this.source.length) {
      const ch = this.source[this.pos];
      this.pos += 1;
      if (ch === '"') {
        return out;
      }
      if (ch === '\\') {
        const esc = this.source[this.pos];
        this.pos += 1;
        if (esc === '"') out += '"';
        else if (esc === '\\') out += '\\';
        else if (esc === 'n') out += '\n';
        else if (esc === 'r') out += '\r';
        else if (esc === 't') out += '\t';
        else if (esc === '0') out += '\0';
        else if (esc === 'u' && this.source[this.pos] === '{') {
          const endBrace = this.source.indexOf('}', this.pos + 1);
          if (endBrace === -1) {
            throw new Error(`${this.fileLabel}: unterminated \\u{ escape at offset ${this.pos}`);
          }
          const codePoint = parseInt(this.source.slice(this.pos + 1, endBrace), 16);
          out += String.fromCodePoint(codePoint);
          this.pos = endBrace + 1;
        } else {
          throw new Error(`${this.fileLabel}: unsupported escape \\${esc} at offset ${this.pos}`);
        }
      } else {
        out += ch;
      }
    }
    throw new Error(`${this.fileLabel}: unterminated string literal`);
  }
}

function findDictionaryStart(source, declarationPattern, fileLabel) {
  const match = declarationPattern.exec(source);
  if (!match) {
    throw new Error(`${fileLabel}: could not locate dictionary declaration`);
  }
  const eqIndex = source.indexOf('=', match.index);
  const bracketIndex = source.indexOf('[', eqIndex);
  if (eqIndex === -1 || bracketIndex === -1) {
    throw new Error(`${fileLabel}: could not locate dictionary opening bracket`);
  }
  return bracketIndex;
}

function parseSwiftLanguageMap(relativePath) {
  const filePath = path.join(repoRoot, relativePath);
  const source = readFileSync(filePath, 'utf8');
  const start = findDictionaryStart(
    source,
    /static\s+let\s+values\s*:\s*\[String\s*:\s*\[AppLanguage\s*:\s*String\]\]/,
    relativePath,
  );
  const scanner = new SwiftScanner(source, relativePath);
  scanner.pos = start;
  scanner.expect('[');

  const entries = {};
  while (scanner.peek() !== ']') {
    const key = scanner.readString();
    scanner.expect(':');
    scanner.expect('[');
    const translations = {};
    while (scanner.peek() !== ']') {
      scanner.expect('.');
      const langCase = scanner.readIdentifier();
      const locale = SWIFT_CASE_TO_LOCALE[langCase];
      if (!locale) {
        throw new Error(`${relativePath}: unknown AppLanguage case ".${langCase}" for key "${key}"`);
      }
      scanner.expect(':');
      if (locale in translations) {
        throw new Error(`${relativePath}: duplicate locale "${locale}" for key "${key}"`);
      }
      translations[locale] = scanner.readString();
      if (scanner.peek() === ',') {
        scanner.expect(',');
      }
    }
    scanner.expect(']');
    if (key in entries) {
      throw new Error(`${relativePath}: duplicate key "${key}"`);
    }
    for (const locale of LOCALES) {
      if (!(locale in translations)) {
        throw new Error(`${relativePath}: missing locale "${locale}" for key "${key}"`);
      }
    }
    entries[key] = translations;
    if (scanner.peek() === ',') {
      scanner.expect(',');
    }
  }
  scanner.expect(']');
  return entries;
}

function parseSwiftRowArray(relativePath) {
  const filePath = path.join(repoRoot, relativePath);
  const source = readFileSync(filePath, 'utf8');
  const start = findDictionaryStart(
    source,
    /static\s+let\s+rows\s*:\s*\[String\s*:\s*\[String\]\]/,
    relativePath,
  );
  const scanner = new SwiftScanner(source, relativePath);
  scanner.pos = start;
  scanner.expect('[');

  const entries = {};
  while (scanner.peek() !== ']') {
    const key = scanner.readString();
    scanner.expect(':');
    scanner.expect('[');
    const values = [];
    while (scanner.peek() !== ']') {
      values.push(scanner.readString());
      if (scanner.peek() === ',') {
        scanner.expect(',');
      }
    }
    scanner.expect(']');
    if (values.length !== LOCALES.length) {
      throw new Error(
        `${relativePath}: expected ${LOCALES.length} translations for "${key}", got ${values.length}`,
      );
    }
    if (key in entries) {
      throw new Error(`${relativePath}: duplicate key "${key}"`);
    }
    const translations = {};
    LOCALES.forEach((locale, idx) => {
      translations[locale] = values[idx];
    });
    entries[key] = translations;
    if (scanner.peek() === ',') {
      scanner.expect(',');
    }
  }
  scanner.expect(']');
  return entries;
}

function extractPlaceholders(value) {
  const tokens = new Set();
  for (const match of value.matchAll(PLACEHOLDER_RE)) {
    tokens.add(match[1]);
  }
  return Array.from(tokens).sort();
}

function sortObjectKeys(obj) {
  const sorted = {};
  for (const key of Object.keys(obj).sort()) {
    sorted[key] = obj[key];
  }
  return sorted;
}

function validatePacks(packs) {
  const baselineKeys = Object.keys(packs.en).sort();
  if (baselineKeys.length === 0) {
    throw new Error('Baseline locale pack is empty');
  }

  const baselinePlaceholders = new Map();
  for (const key of baselineKeys) {
    baselinePlaceholders.set(key, extractPlaceholders(packs.en[key]));
  }

  for (const locale of LOCALES) {
    const pack = packs[locale];
    if (!pack) {
      throw new Error(`Missing locale pack: ${locale}`);
    }
    const keys = Object.keys(pack).sort();
    if (keys.length !== baselineKeys.length || keys.some((k, idx) => k !== baselineKeys[idx])) {
      const missing = baselineKeys.filter((k) => !(k in pack));
      const extra = keys.filter((k) => !(k in packs.en));
      throw new Error(
        `[${locale}] key parity mismatch (missing=${missing.slice(0, 5).join(',')}, extra=${extra.slice(0, 5).join(',')})`,
      );
    }

    for (const key of keys) {
      const value = pack[key];
      if (typeof value !== 'string' || value.trim().length === 0) {
        throw new Error(`[${locale}] empty string at "${key}"`);
      }
      if (/\b(undefined|NaN)\b/.test(value)) {
        throw new Error(`[${locale}] leaked invalid token at "${key}": ${value}`);
      }
      if (FLAG_EMOJI_RE.test(value)) {
        throw new Error(`[${locale}] flag emoji found at "${key}"`);
      }
      for (const banned of FORBIDDEN_REGION_LABELS) {
        if (value.includes(banned)) {
          throw new Error(`[${locale}] forbidden region label "${banned}" at "${key}"`);
        }
      }
      for (const banned of BANNED_MOBILE_SUBSTRINGS) {
        if (value.includes(banned)) {
          throw new Error(`[${locale}] banned mobile string "${banned}" at "${key}": ${value}`);
        }
      }
      if (BANNED_MOBILE_RE.test(value)) {
        throw new Error(`[${locale}] banned source reference at "${key}": ${value}`);
      }
      if (['en', 'ko', 'fr', 'de', 'es'].includes(locale) && HAN_RE.test(value)) {
        throw new Error(`[${locale}] Han character leaked at "${key}": ${value}`);
      }
      if (locale === 'zh-Hant' && ZH_HANT_SIMPLIFIED_ONLY_RE.test(value)) {
        throw new Error(`[${locale}] Simplified-only character leaked at "${key}": ${value}`);
      }
      if (locale === 'ja' && JA_SIMPLIFIED_ONLY_RE.test(value)) {
        throw new Error(`[${locale}] Simplified-only character leaked at "${key}": ${value}`);
      }

      const expectedTokens = baselinePlaceholders.get(key);
      const actualTokens = extractPlaceholders(value);
      if (expectedTokens.join(',') !== actualTokens.join(',')) {
        throw new Error(
          `[${locale}] placeholder mismatch at "${key}": expected [${expectedTokens.join(', ')}], got [${actualTokens.join(', ')}]`,
        );
      }
    }
  }

  return baselineKeys.length;
}

export async function buildMobileI18nPacks() {
  const webRawPacks = await loadWebLocalePacks();
  const nativeEntries = parseSwiftLanguageMap('ios/PianoVis/Sources/App/NativeStrings.swift');
  const musicEntries = parseSwiftLanguageMap('ios/PianoVis/Sources/App/MusicStrings.swift');
  const stateEntries = parseSwiftRowArray('ios/PianoVis/Sources/App/StateStrings.swift');
  const webMirrorEntries = parseSwiftLanguageMap('ios/PianoVis/Sources/App/WebStrings.swift');

  const merged = {};
  for (const locale of LOCALES) {
    merged[locale] = flattenWebPack(webRawPacks[locale]);
  }

  const webKeyCount = Object.keys(merged.en).length;
  const swiftGroups = [
    ['NativeStrings.swift', nativeEntries],
    ['MusicStrings.swift', musicEntries],
    ['StateStrings.swift', stateEntries],
  ];

  for (const [label, group] of swiftGroups) {
    for (const [key, translations] of Object.entries(group)) {
      if (key in merged.en) {
        throw new Error(`Key collision while merging ${label}: "${key}" already exists`);
      }
      for (const locale of LOCALES) {
        merged[locale][key] = translations[locale];
      }
    }
  }

  const webMirrorMerged = [];
  const webMirrorDrift = [];
  for (const [key, translations] of Object.entries(webMirrorEntries)) {
    if (!(key in merged.en)) {
      for (const locale of LOCALES) {
        merged[locale][key] = translations[locale];
      }
      webMirrorMerged.push(key);
      continue;
    }
    for (const locale of LOCALES) {
      if (merged[locale][key] !== translations[locale]) {
        webMirrorDrift.push(`${key} [${locale}]`);
      }
    }
  }

  const sortedPacks = {};
  for (const locale of LOCALES) {
    sortedPacks[locale] = sortObjectKeys(merged[locale]);
  }

  const totalKeyCount = validatePacks(sortedPacks);

  return {
    packs: sortedPacks,
    stats: {
      localeCount: LOCALES.length,
      webKeyCount,
      nativeKeyCount: Object.keys(nativeEntries).length,
      musicKeyCount: Object.keys(musicEntries).length,
      stateKeyCount: Object.keys(stateEntries).length,
      webMirrorKeyCount: Object.keys(webMirrorEntries).length,
      webMirrorMerged,
      webMirrorDrift,
      totalKeyCount,
    },
  };
}

function serializePack(pack) {
  return `${JSON.stringify(pack, null, 2)}\n`;
}

function displayDir(dirPath, workspaceRoot) {
  const rel = path.relative(workspaceRoot, dirPath);
  if (rel && !rel.startsWith('..') && !path.isAbsolute(rel)) {
    return rel;
  }
  return path.basename(dirPath);
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  const { packs, stats } = await buildMobileI18nPacks();

  const targets = [
    { name: 'android', dir: options.outAndroid },
    { name: 'harmony', dir: options.outHarmony },
  ];

  const driftFiles = [];
  let writtenBytes = 0;

  for (const target of targets) {
    if (!options.check) {
      mkdirSync(target.dir, { recursive: true });
    }
    for (const locale of LOCALES) {
      const filePath = path.join(target.dir, `${locale}.json`);
      const content = serializePack(packs[locale]);
      if (options.check) {
        if (!existsSync(filePath)) {
          driftFiles.push(`${target.name}/${locale}.json (missing)`);
        } else {
          const existing = readFileSync(filePath, 'utf8');
          if (existing !== content) {
            driftFiles.push(`${target.name}/${locale}.json (modified)`);
          }
        }
      } else {
        writeFileSync(filePath, content, 'utf8');
        writtenBytes += Buffer.byteLength(content, 'utf8');
      }
    }
  }

  if (options.check && driftFiles.length > 0) {
    console.error(`Mobile i18n packs out of sync (${driftFiles.length} file(s)):`);
    for (const item of driftFiles) {
      console.error(`  - ${item}`);
    }
    process.exit(1);
  }

  const modeLabel = options.check ? 'Verified (zero drift)' : `Wrote ${LOCALES.length * targets.length} files (${(writtenBytes / 1024).toFixed(1)} KiB)`;
  console.log(
    `${modeLabel}: ${stats.totalKeyCount} keys x ${stats.localeCount} locales ` +
      `(web=${stats.webKeyCount}, native=${stats.nativeKeyCount}, music=${stats.musicKeyCount}, state=${stats.stateKeyCount}, mirrorMerged=${stats.webMirrorMerged.length})`,
  );
  if (stats.webMirrorDrift.length > 0) {
    console.log(`Note: ${stats.webMirrorDrift.length} WebStrings.swift mirror value(s) differ from Web locales (Web kept as canonical).`);
  }
  for (const target of targets) {
    console.log(`  ${target.name}: ${displayDir(target.dir, options.workspaceRoot)}`);
  }
}

const invokedPath = process.argv[1] ? path.resolve(process.argv[1]) : '';
if (invokedPath === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(`sync_mobile_i18n failed: ${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  });
}
