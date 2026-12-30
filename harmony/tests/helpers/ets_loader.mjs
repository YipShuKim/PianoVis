import fs from 'node:fs';
import { createRequire, stripTypeScriptTypes } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HELPERS_DIR = path.dirname(fileURLToPath(import.meta.url));
export const HARMONY_ROOT = path.resolve(HELPERS_DIR, '../..');
export const REPO_ROOT = path.resolve(HARMONY_ROOT, '..');

let cachedCompiler = null;

function getCompiler() {
  if (cachedCompiler !== null) {
    return cachedCompiler;
  }
  const requireFromHere = createRequire(import.meta.url);
  try {
    cachedCompiler = { kind: 'esbuild', mod: requireFromHere('esbuild') };
    return cachedCompiler;
  } catch {
    // Try typescript next.
  }
  try {
    cachedCompiler = { kind: 'typescript', mod: requireFromHere('typescript') };
    return cachedCompiler;
  } catch {
    // Fall back to Node built-in type stripping plus enum rewrite.
  }
  cachedCompiler = { kind: 'node-strip', mod: null };
  return cachedCompiler;
}

/**
 * Rewrites TypeScript `enum Name { ... }` blocks into plain frozen objects
 * so Node's built-in strip-only TypeScript mode can execute `.ets` modules with zero dependencies.
 */
function rewriteEnumsForStripMode(source) {
  return source.replace(
    /^(\s*)(export\s+)?enum\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*\{([\s\S]*?)^\1\}/gm,
    (_match, indent, exportKw, enumName, body) => {
      const entries = [];
      let nextNumeric = 0;
      for (const rawLine of body.split('\n')) {
        const line = rawLine.replace(/\/\/.*$/, '').trim().replace(/,$/, '');
        if (!line) continue;
        const eqIdx = line.indexOf('=');
        if (eqIdx === -1) {
          entries.push(`${indent}  ${line}: ${nextNumeric}`);
          nextNumeric += 1;
        } else {
          const key = line.slice(0, eqIdx).trim();
          const val = line.slice(eqIdx + 1).trim();
          const numericVal = Number(val);
          if (Number.isInteger(numericVal) && /^-?\d+$/.test(val)) {
            nextNumeric = numericVal + 1;
          }
          entries.push(`${indent}  ${key}: ${val}`);
        }
      }
      return `${indent}${exportKw ?? ''}const ${enumName} = Object.freeze({\n${entries.join(',\n')}\n${indent}});`;
    }
  );
}

function transpileEtsToJs(source, filePath) {
  const compiler = getCompiler();
  if (compiler.kind === 'esbuild') {
    return compiler.mod.transformSync(source, {
      loader: 'ts',
      format: 'esm',
      target: 'es2022',
      sourcefile: filePath,
    }).code;
  }
  if (compiler.kind === 'typescript') {
    const ts = compiler.mod;
    return ts.transpileModule(source, {
      fileName: filePath,
      compilerOptions: {
        module: ts.ModuleKind.ESNext,
        target: ts.ScriptTarget.ES2022,
        isolatedModules: true,
      },
    }).outputText;
  }
  if (typeof stripTypeScriptTypes === 'function') {
    const enumRewritten = rewriteEnumsForStripMode(source);
    return stripTypeScriptTypes(enumRewritten, { mode: 'strip' });
  }
  throw new Error(
    `Cannot transpile ${filePath}: neither esbuild, typescript, nor node:module stripTypeScriptTypes is available.`
  );
}

function encodeDataModule(jsCode) {
  return `data:text/javascript;base64,${Buffer.from(jsCode, 'utf8').toString('base64')}`;
}

function resolveRelativeSource(fromFile, specifier) {
  const base = path.resolve(path.dirname(fromFile), specifier);
  const candidates = [
    base,
    `${base}.ets`,
    `${base}.ts`,
    `${base}.mts`,
    `${base}.mjs`,
    path.join(base, 'index.ets'),
    path.join(base, 'index.ts'),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      return candidate;
    }
  }
  throw new Error(`Cannot resolve import "${specifier}" from ${fromFile}`);
}

const compiledUrlCache = new Map();
const valueExportsCache = new Map();

function collectExportedTypes(rawSource) {
  const typeNames = new Set();
  for (const match of rawSource.matchAll(/^\s*export\s+(?:interface|type)\s+([A-Za-z_$][A-Za-z0-9_$]*)\b/gm)) {
    typeNames.add(match[1]);
  }
  return typeNames;
}

function getExportedTypes(absPath) {
  if (valueExportsCache.has(absPath)) {
    return valueExportsCache.get(absPath);
  }
  const types = collectExportedTypes(fs.readFileSync(absPath, 'utf8'));
  valueExportsCache.set(absPath, types);
  return types;
}

function stripTypeOnlySpecifiers(jsCode, importedFile, typeNames) {
  if (typeNames.size === 0) return jsCode;
  return jsCode.replace(
    /import\s*\{([^}]+)\}\s*from\s*(['"])([^'"]+)\2\s*;?/g,
    (full, specList, quote, spec) => {
      if (spec !== importedFile) return full;
      const kept = specList
        .split(',')
        .map((s) => s.trim())
        .filter((s) => {
          if (!s) return false;
          if (s.startsWith('type ')) return false;
          const origName = s.split(/\s+as\s+/)[0].trim();
          return !typeNames.has(origName);
        });
      if (kept.length === 0) {
        return '';
      }
      return `import { ${kept.join(', ')} } from ${quote}${spec}${quote};`;
    }
  );
}

function compileFileToDataUrl(absPath, stubDataUrls) {
  const cacheKey = `${absPath}|${[...stubDataUrls.keys()].sort().join(',')}`;
  if (compiledUrlCache.has(cacheKey)) {
    return compiledUrlCache.get(cacheKey);
  }
  const rawSource = fs.readFileSync(absPath, 'utf8');
  const compiler = getCompiler();
  let jsCode = transpileEtsToJs(rawSource, absPath);

  if (compiler.kind === 'node-strip') {
    const relativeSpecs = new Set();
    for (const match of jsCode.matchAll(/\bfrom\s+['"](\.[^'"]+)['"]/g)) {
      relativeSpecs.add(match[1]);
    }
    for (const spec of relativeSpecs) {
      const targetPath = resolveRelativeSource(absPath, spec);
      const targetTypes = getExportedTypes(targetPath);
      jsCode = stripTypeOnlySpecifiers(jsCode, spec, targetTypes);
    }
  }

  // Rewrite static import/export `from '...'` specifiers recursively.
  jsCode = jsCode.replace(
    /(\bfrom\s+)(['"])([^'"]+)\2/g,
    (full, prefix, quote, specifier) => {
      if (stubDataUrls.has(specifier)) {
        return `${prefix}${quote}${stubDataUrls.get(specifier)}${quote}`;
      }
      if (specifier.startsWith('.')) {
        const targetPath = resolveRelativeSource(absPath, specifier);
        const childUrl = compileFileToDataUrl(targetPath, stubDataUrls);
        return `${prefix}${quote}${childUrl}${quote}`;
      }
      return full;
    }
  );

  const url = encodeDataModule(jsCode);
  compiledUrlCache.set(cacheKey, url);
  return url;
}

/**
 * Loads a Harmony `.ets` module (and all relative `.ets`/`.ts` imports) into Node
 * as an ES module, substituting any `@kit.*` (or custom) specifier with an in-memory stub.
 */
export async function loadEtsModule(relPathFromHarmony, moduleStubs = {}) {
  const absPath = path.resolve(HARMONY_ROOT, relPathFromHarmony);
  const stubDataUrls = new Map();
  for (const [specifier, stubSource] of Object.entries(moduleStubs)) {
    stubDataUrls.set(specifier, encodeDataModule(stubSource));
  }
  const entryUrl = compileFileToDataUrl(absPath, stubDataUrls);
  return import(entryUrl);
}

export const ARKUI_DISPLAY_STUB = `
export const display = {
  FoldStatus: Object.freeze({
    FOLD_STATUS_UNKNOWN: 0,
    FOLD_STATUS_EXPANDED: 1,
    FOLD_STATUS_FOLDED: 2,
    FOLD_STATUS_HALF_FOLDED: 3,
  }),
};
`;

export const LOCALIZATION_KIT_STUB = `
export const i18n = {
  System: {
    getPreferredLanguageList: () => ['en-US'],
    getSystemLanguage: () => 'en-US',
  },
};
export const resourceManager = {};
`;

export const ARKTS_UTIL_STUB = `
export const util = {
  TextDecoder: {
    create: (encoding, options) => {
      const decoder = new TextDecoder(encoding, options);
      return {
        decodeToString: (bytes) => decoder.decode(bytes),
        decodeWithStream: (bytes) => decoder.decode(bytes),
      };
    },
  },
};
`;

export const STANDARD_HARMONY_STUBS = Object.freeze({
  '@kit.ArkUI': ARKUI_DISPLAY_STUB,
  '@kit.LocalizationKit': LOCALIZATION_KIT_STUB,
  '@kit.ArkTS': ARKTS_UTIL_STUB,
});
