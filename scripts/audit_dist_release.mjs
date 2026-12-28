/**
 * Fast post-build release checker for dist/.
 * Usage:
 *   node scripts/audit_dist_release.mjs
 */
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST_DIR = path.join(ROOT, 'dist');
const ASSETS_DIR = path.join(DIST_DIR, 'assets');
const PREVIEWS_DIR = path.join(DIST_DIR, 'previews');
const MODELS_DIR = path.join(DIST_DIR, 'models');
const AUDIO_DIR = path.join(DIST_DIR, 'audio');
const LIBRARY_DIR = path.join(DIST_DIR, 'library');
const LIBRARY_MANIFEST_PATH = path.join(LIBRARY_DIR, 'manifest.json');
const LIBRARY_DB_PATH = path.join(LIBRARY_DIR, 'pianovis-full.sqlite');
const INDEX_HTML_PATH = path.join(DIST_DIR, 'index.html');
const SW_PATH = path.join(DIST_DIR, 'sw.js');
const MANIFEST_PATH = path.join(DIST_DIR, 'scores-manifest.json');

// Current baseline (raw bytes): entry JS ~527 KB (515 KiB), entry CSS ~125 KB (122 KiB).
// Caps leave practical headroom while catching accidental bundling of three or extra catalogs.
const MAX_ENTRY_JS_BYTES = 650 * 1024;
const MAX_ENTRY_CSS_BYTES = 300 * 1024;

const FORBIDDEN_CDN_HOSTS = [
  'cdn.jsdelivr.net',
  'unpkg.com',
  'cdnjs.cloudflare.com',
  'fonts.googleapis.com',
  'fonts.gstatic.com',
  'esm.sh',
];

// SHA-256 digests of forbidden private hostnames so they are not written verbatim in source.
const FORBIDDEN_PRIVATE_HOST_SHA256 = new Set([
  '8ad80792877ad3272523252e3f1e79b939b0ba83b1abb3380f2b264ed2f5089c',
]);

const FORBIDDEN_PATH_PREFIXES = ['/Users/', 'C:\\Users\\'];
const WINDOWS_USERS_PATH_RE = /[a-z]:\\{1,2}users\\{1,2}/i;

const FORBIDDEN_TRACKED_ARTIFACTS = [
  'public/previews/song-previews.v1.bin',
  'public/scores-manifest.json',
];

const REQUIRED_SPLIT_CHUNKS = [
  { label: 'three-*.js', pattern: /^three-.+\.js$/ },
  { label: 'react-vendor-*.js', pattern: /^react-vendor-.+\.js$/ },
  { label: 'catalog-data-*.js', pattern: /^catalog-data-.+\.js$/ },
  { label: 'violin-catalog-data-*.js', pattern: /^violin-catalog-data-.+\.js$/ },
  { label: 'guitar-catalog-data-*.js', pattern: /^guitar-catalog-data-.+\.js$/ },
  { label: 'drum-catalog-data-*.js', pattern: /^drum-catalog-data-.+\.js$/ },
];

const FORBIDDEN_FIRST_SCREEN_CHUNKS = [
  { label: 'violin-catalog-data-*.js', pattern: /^violin-catalog-data-.+\.js$/ },
  { label: 'guitar-catalog-data-*.js', pattern: /^guitar-catalog-data-.+\.js$/ },
  { label: 'drum-catalog-data-*.js', pattern: /^drum-catalog-data-.+\.js$/ },
  { label: 'violinCatalog-*.js', pattern: /^violinCatalog-.+\.js$/ },
  { label: 'guitarCatalog-*.js', pattern: /^guitarCatalog-.+\.js$/ },
  { label: 'drumCatalog-*.js', pattern: /^drumCatalog-.+\.js$/ },
  { label: 'violin-meta-en-*.js', pattern: /^violin-meta-en-.+\.js$/ },
  { label: 'guitar-meta-en-*.js', pattern: /^guitar-meta-en-.+\.js$/ },
  { label: 'drum-meta-en-*.js', pattern: /^drum-meta-en-.+\.js$/ },
  { label: 'three-*.js', pattern: /^three-.+\.js$/ },
];

const REQUIRED_MANIFEST_STRINGS = [
  'version',
  'previewsHash',
  'violinPreviewsHash',
  'guitarPreviewsHash',
  'drumPreviewsHash',
  'audioHash',
  'modelsHash',
];

const REQUIRED_MANIFEST_OBJECTS = [
  'scores',
  'violinScores',
  'guitarScores',
  'drumScores',
];

const REQUIRED_PREVIEW_PACKS = [
  'song-previews.v1.bin',
  'violin-previews.v1.bin',
  'guitar-previews.v1.bin',
  'drum-previews.v1.bin',
];

const REQUIRED_AUDIO_DIRS = ['salamander', 'violin', 'guitar', 'drums'];
const AUDIO_EXTENSIONS = new Set(['.mp3', '.wav', '.ogg', '.m4a', '.flac']);
const GLB_MAGIC_UINT32_LE = 0x46546c67; // "glTF"
const GLB_VERSION = 2;
const SQLITE_HEADER_MAGIC = Buffer.from('SQLite format 3\0', 'ascii');
const SHA256_HEX_RE = /^[0-9a-f]{64}$/i;
const HOST_TOKEN_RE = /(?:[a-z0-9-]+\.)+(?:cn|com|net|org|io|dev|local)\b/gi;
const QUOTED_ID_RE = /["']([a-z0-9]+(?:-[a-z0-9]+)+)["']/g;

const errors = [];
const stats = {
  entryJs: [],
  entryCss: [],
  glbCount: 0,
  audioCounts: {},
  previewSizes: {},
  manifestCounts: {},
  scannedAssetFiles: 0,
  iosLibrary: null,
};

function fail(message) {
  errors.push(message);
}

function relFromRoot(fullPath) {
  return path.relative(ROOT, fullPath).split(path.sep).join('/');
}

function formatKiB(bytes) {
  return `${(bytes / 1024).toFixed(2)} KiB (${bytes} B)`;
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function walkFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(fullPath));
    } else if (entry.isFile()) {
      results.push(fullPath);
    }
  }
  return results.sort();
}

function parseAttributes(tag) {
  const attrs = {};
  const attrRe = /([a-zA-Z_:][\w:.-]*)\s*(?:=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  for (const match of tag.matchAll(attrRe)) {
    const name = match[1].toLowerCase();
    const value = match[2] ?? match[3] ?? match[4] ?? '';
    attrs[name] = value;
  }
  return attrs;
}

function resolveDistPath(urlPath) {
  const cleaned = urlPath.split('#')[0].split('?')[0];
  let decoded;
  try {
    decoded = decodeURIComponent(cleaned);
  } catch {
    return null;
  }
  const relative = decoded.replace(/^\/+/, '');
  const resolved = path.resolve(DIST_DIR, relative);
  if (resolved !== DIST_DIR && !resolved.startsWith(DIST_DIR + path.sep)) {
    return null;
  }
  return resolved;
}

function extractStaticModuleSpecifiers(code) {
  const specifiers = new Set();
  const withFromRe =
    /(?:^|[;\n}])\s*(?:import|export)\s*(?:\{[^}]*\}\s*from|\*\s*(?:as\s+[A-Za-z_$][\w$]*\s*)?from|[A-Za-z_$][\w$]*(?:\s*,\s*(?:\{[^}]*\}|\*\s*as\s+[A-Za-z_$][\w$]*))?\s*from)\s*["']([^"']+)["']/g;
  for (const match of code.matchAll(withFromRe)) {
    if (match[1].startsWith('./') || match[1].startsWith('../') || match[1].startsWith('/')) {
      specifiers.add(match[1]);
    }
  }
  const sideEffectImportRe = /(?:^|[;\n}])\s*import\s*["']([^"']+)["']/g;
  for (const match of code.matchAll(sideEffectImportRe)) {
    if (match[1].startsWith('./') || match[1].startsWith('../') || match[1].startsWith('/')) {
      specifiers.add(match[1]);
    }
  }
  return [...specifiers];
}

function readGlbHeader(filePath) {
  const fd = fs.openSync(filePath, 'r');
  try {
    const header = Buffer.alloc(12);
    const bytesRead = fs.readSync(fd, header, 0, 12, 0);
    return { bytesRead, header };
  } finally {
    fs.closeSync(fd);
  }
}

function checkIndexHtml() {
  if (!fs.existsSync(DIST_DIR) || !fs.statSync(DIST_DIR).isDirectory()) {
    fail('dist/ directory is missing. Run npm run build first.');
    return null;
  }
  if (!fs.existsSync(INDEX_HTML_PATH)) {
    fail('dist/index.html is missing.');
    return null;
  }
  const htmlStat = fs.statSync(INDEX_HTML_PATH);
  if (htmlStat.size === 0) {
    fail('dist/index.html is empty.');
    return null;
  }

  const html = fs.readFileSync(INDEX_HTML_PATH, 'utf8');

  let versionValue = '';
  for (const match of html.matchAll(/<meta\b[^>]*>/gi)) {
    const attrs = parseAttributes(match[0]);
    if (attrs.name === 'pianovis-version') {
      versionValue = (attrs.content ?? '').trim();
      break;
    }
  }
  if (!versionValue) {
    fail('dist/index.html is missing a non-empty <meta name="pianovis-version" content="..."> tag.');
  }

  const entryScripts = [];
  const modulePreloads = [];
  const entryStyles = [];
  const localRefs = [];

  for (const match of html.matchAll(/<script\b[^>]*>/gi)) {
    const attrs = parseAttributes(match[0]);
    if (typeof attrs.src === 'string' && attrs.src.startsWith('/') && !attrs.src.startsWith('//')) {
      localRefs.push({ tag: 'script', url: attrs.src });
      if (attrs.type === 'module' || !attrs.type) {
        entryScripts.push(attrs.src);
      }
    }
  }

  for (const match of html.matchAll(/<link\b[^>]*>/gi)) {
    const attrs = parseAttributes(match[0]);
    if (typeof attrs.href === 'string' && attrs.href.startsWith('/') && !attrs.href.startsWith('//')) {
      localRefs.push({ tag: 'link', url: attrs.href });
      const relTokens = (attrs.rel ?? '').toLowerCase().split(/\s+/);
      if (relTokens.includes('modulepreload')) {
        modulePreloads.push(attrs.href);
      }
      if (relTokens.includes('stylesheet')) {
        entryStyles.push(attrs.href);
      }
    }
  }

  if (entryScripts.length === 0) {
    fail('dist/index.html does not reference any local <script src="/..."> entry file.');
  }
  if (entryStyles.length === 0) {
    fail('dist/index.html does not reference any local <link rel="stylesheet" href="/..."> file.');
  }

  for (const ref of localRefs) {
    const resolved = resolveDistPath(ref.url);
    if (!resolved) {
      fail(`dist/index.html <${ref.tag}> has invalid local path: ${ref.url}`);
      continue;
    }
    if (!fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) {
      fail(`dist/index.html <${ref.tag}> points to missing file: ${ref.url}`);
      continue;
    }
    if (fs.statSync(resolved).size === 0) {
      fail(`dist/index.html <${ref.tag}> points to empty file: ${ref.url}`);
    }
  }

  return { html, versionValue, entryScripts, modulePreloads, entryStyles };
}

function loadScannableFiles(html) {
  const files = [];
  if (html !== null) {
    files.push({ rel: 'dist/index.html', content: html });
  }
  if (fs.existsSync(ASSETS_DIR) && fs.statSync(ASSETS_DIR).isDirectory()) {
    const assetNames = fs
      .readdirSync(ASSETS_DIR)
      .filter((name) => name.endsWith('.js') || name.endsWith('.css'))
      .sort();
    for (const name of assetNames) {
      const fullPath = path.join(ASSETS_DIR, name);
      if (fs.statSync(fullPath).isFile()) {
        files.push({
          rel: `dist/assets/${name}`,
          content: fs.readFileSync(fullPath, 'utf8'),
        });
      }
    }
  }
  stats.scannedAssetFiles = files.length;
  return files;
}

function checkExternalCdnsAndLeaks(scannableFiles) {
  const privateHostCache = new Map();
  for (const file of scannableFiles) {
    const lower = file.content.toLowerCase();
    for (const host of FORBIDDEN_CDN_HOSTS) {
      if (lower.includes(host)) {
        fail(`Forbidden external CDN host "${host}" found in ${file.rel}.`);
      }
    }
    for (const prefix of FORBIDDEN_PATH_PREFIXES) {
      const hit =
        prefix === 'C:\\Users\\'
          ? WINDOWS_USERS_PATH_RE.test(file.content)
          : file.content.includes(prefix);
      if (hit) {
        fail(`Forbidden local path prefix "${prefix}" found in ${file.rel}.`);
      }
    }
    const candidates = new Set();
    for (const match of file.content.matchAll(HOST_TOKEN_RE)) {
      candidates.add(match[0].toLowerCase());
    }
    for (const host of candidates) {
      let isForbidden = privateHostCache.get(host);
      if (isForbidden === undefined) {
        const digest = crypto.createHash('sha256').update(host).digest('hex');
        isForbidden = FORBIDDEN_PRIVATE_HOST_SHA256.has(digest);
        privateHostCache.set(host, isForbidden);
      }
      if (isForbidden) {
        fail(`Forbidden private hostname "${host}" found in ${file.rel}.`);
      }
    }
  }
}

function checkBundleSplitAndSizes(indexInfo, manifest) {
  if (!fs.existsSync(ASSETS_DIR) || !fs.statSync(ASSETS_DIR).isDirectory()) {
    fail('dist/assets/ directory is missing.');
    return;
  }

  const assetEntries = fs.readdirSync(ASSETS_DIR).sort();
  const jsFiles = assetEntries.filter((name) => name.endsWith('.js'));

  for (const spec of REQUIRED_SPLIT_CHUNKS) {
    const matches = jsFiles.filter((name) => spec.pattern.test(name));
    if (matches.length === 0) {
      fail(`Missing required split chunk matching ${spec.label} in dist/assets/.`);
      continue;
    }
    for (const name of matches) {
      const size = fs.statSync(path.join(ASSETS_DIR, name)).size;
      if (size === 0) {
        fail(`Split chunk dist/assets/${name} is empty.`);
      }
    }
  }

  if (!indexInfo) return;

  for (const preloadUrl of indexInfo.modulePreloads) {
    const baseName = path.basename(preloadUrl.split('#')[0].split('?')[0]);
    for (const forbidden of FORBIDDEN_FIRST_SCREEN_CHUNKS) {
      if (forbidden.pattern.test(baseName)) {
        fail(`dist/index.html modulepreloads forbidden first-screen chunk: ${preloadUrl}`);
      }
    }
  }

  const otherInstrumentIds = new Set();
  if (manifest) {
    for (const key of ['violinScores', 'guitarScores', 'drumScores']) {
      if (isPlainObject(manifest[key])) {
        for (const id of Object.keys(manifest[key])) {
          otherInstrumentIds.add(id);
        }
      }
    }
  }

  const visited = new Set();
  const queue = [];

  for (const scriptUrl of indexInfo.entryScripts) {
    const resolved = resolveDistPath(scriptUrl);
    if (!resolved || !fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) continue;

    const baseName = path.basename(resolved);
    const size = fs.statSync(resolved).size;
    stats.entryJs.push({ name: `dist/assets/${baseName}`, bytes: size });
    if (size > MAX_ENTRY_JS_BYTES) {
      fail(
        `Entry JS dist/assets/${baseName} exceeds size cap: ${formatKiB(size)} > ${formatKiB(MAX_ENTRY_JS_BYTES)}.`,
      );
    }
    for (const forbidden of FORBIDDEN_FIRST_SCREEN_CHUNKS) {
      if (forbidden.pattern.test(baseName)) {
        fail(`dist/index.html entry script references forbidden chunk: ${scriptUrl}`);
      }
    }

    if (otherInstrumentIds.size > 0) {
      const entryText = fs.readFileSync(resolved, 'utf8');
      const leakedIds = new Set();
      for (const match of entryText.matchAll(QUOTED_ID_RE)) {
        if (otherInstrumentIds.has(match[1])) {
          leakedIds.add(match[1]);
        }
      }
      if (leakedIds.size > 0) {
        const sample = [...leakedIds].slice(0, 5).join(', ');
        fail(
          `Entry JS dist/assets/${baseName} embeds ${leakedIds.size} other-instrument score ID(s): ${sample}`,
        );
      }
    }

    visited.add(resolved);
    queue.push({ filePath: resolved, chain: [relFromRoot(resolved)] });
  }

  while (queue.length > 0) {
    const current = queue.shift();
    const code = fs.readFileSync(current.filePath, 'utf8');
    const specifiers = extractStaticModuleSpecifiers(code);
    for (const spec of specifiers) {
      const target = spec.startsWith('/')
        ? resolveDistPath(spec)
        : path.resolve(path.dirname(current.filePath), spec.split('#')[0].split('?')[0]);
      if (!target || (!target.startsWith(DIST_DIR + path.sep) && target !== DIST_DIR)) {
        fail(`Static import "${spec}" in ${current.chain.at(-1)} escapes dist/.`);
        continue;
      }
      if (!fs.existsSync(target) || !fs.statSync(target).isFile()) {
        fail(`Static import "${spec}" in ${current.chain.at(-1)} points to missing file.`);
        continue;
      }
      const targetBase = path.basename(target);
      for (const forbidden of FORBIDDEN_FIRST_SCREEN_CHUNKS) {
        if (forbidden.pattern.test(targetBase)) {
          fail(
            `First-screen static import graph reaches forbidden chunk ${relFromRoot(target)} via ${current.chain.join(' -> ')}.`,
          );
        }
      }
      if (!visited.has(target)) {
        visited.add(target);
        queue.push({ filePath: target, chain: [...current.chain, relFromRoot(target)] });
      }
    }
  }

  for (const styleUrl of indexInfo.entryStyles) {
    const resolved = resolveDistPath(styleUrl);
    if (!resolved || !fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) continue;
    const baseName = path.basename(resolved);
    const size = fs.statSync(resolved).size;
    stats.entryCss.push({ name: `dist/assets/${baseName}`, bytes: size });
    if (size > MAX_ENTRY_CSS_BYTES) {
      fail(
        `Entry CSS dist/assets/${baseName} exceeds size cap: ${formatKiB(size)} > ${formatKiB(MAX_ENTRY_CSS_BYTES)}.`,
      );
    }
  }
}

function checkServiceWorker() {
  if (!fs.existsSync(SW_PATH) || !fs.statSync(SW_PATH).isFile()) {
    fail('dist/sw.js is missing.');
    return;
  }
  if (fs.statSync(SW_PATH).size === 0) {
    fail('dist/sw.js is empty.');
    return;
  }
  const swText = fs.readFileSync(SW_PATH, 'utf8');
  if (swText.includes('__PIANOVIS_SW_VERSION__')) {
    fail('dist/sw.js still contains unreplaced __PIANOVIS_SW_VERSION__.');
  }
  try {
    execFileSync(process.execPath, ['--check', SW_PATH], { stdio: 'pipe' });
  } catch (err) {
    const detail = err.stderr?.toString('utf8').trim() || err.message;
    fail(`dist/sw.js failed syntax check: ${detail}`);
  }
}

function checkManifestAndPreviews() {
  let manifest = null;
  if (!fs.existsSync(MANIFEST_PATH) || !fs.statSync(MANIFEST_PATH).isFile()) {
    fail('dist/scores-manifest.json is missing.');
  } else if (fs.statSync(MANIFEST_PATH).size === 0) {
    fail('dist/scores-manifest.json is empty.');
  } else {
    try {
      const parsed = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
      if (!isPlainObject(parsed)) {
        fail('dist/scores-manifest.json root value must be a JSON object.');
      } else {
        manifest = parsed;
        for (const field of REQUIRED_MANIFEST_STRINGS) {
          if (typeof manifest[field] !== 'string' || manifest[field].trim().length === 0) {
            fail(`dist/scores-manifest.json field "${field}" must be a non-empty string.`);
          }
        }
        for (const field of REQUIRED_MANIFEST_OBJECTS) {
          const val = manifest[field];
          if (!isPlainObject(val) || Object.keys(val).length === 0) {
            fail(`dist/scores-manifest.json field "${field}" must be a non-empty object.`);
          } else {
            stats.manifestCounts[field] = Object.keys(val).length;
          }
        }
      }
    } catch (err) {
      fail(`dist/scores-manifest.json failed to parse as JSON: ${err.message}`);
    }
  }

  for (const packName of REQUIRED_PREVIEW_PACKS) {
    const packPath = path.join(PREVIEWS_DIR, packName);
    if (!fs.existsSync(packPath) || !fs.statSync(packPath).isFile()) {
      fail(`Missing required preview pack: dist/previews/${packName}`);
      continue;
    }
    const size = fs.statSync(packPath).size;
    if (size === 0) {
      fail(`Preview pack is empty: dist/previews/${packName}`);
      continue;
    }
    stats.previewSizes[packName] = size;
  }

  return manifest;
}

function checkModelsAndAudio() {
  const modelFiles = walkFiles(MODELS_DIR).filter((filePath) =>
    filePath.toLowerCase().endsWith('.glb'),
  );
  stats.glbCount = modelFiles.length;
  if (modelFiles.length === 0) {
    fail('dist/models/ contains no .glb files.');
  }
  for (const glbPath of modelFiles) {
    const size = fs.statSync(glbPath).size;
    const rel = relFromRoot(glbPath);
    if (size < 12) {
      fail(`GLB file ${rel} is truncated (${size} bytes).`);
      continue;
    }
    const { bytesRead, header } = readGlbHeader(glbPath);
    if (bytesRead < 12) {
      fail(`Failed to read 12-byte GLB header from ${rel}.`);
      continue;
    }
    const magic = header.readUInt32LE(0);
    const version = header.readUInt32LE(4);
    const declaredLength = header.readUInt32LE(8);
    if (magic !== GLB_MAGIC_UINT32_LE) {
      fail(
        `GLB file ${rel} has invalid magic 0x${magic.toString(16)} (expected 0x${GLB_MAGIC_UINT32_LE.toString(16)}).`,
      );
    }
    if (version !== GLB_VERSION) {
      fail(`GLB file ${rel} has unexpected version ${version} (expected ${GLB_VERSION}).`);
    }
    if (declaredLength !== size) {
      fail(`GLB file ${rel} header length ${declaredLength} does not match file size ${size}.`);
    }
  }

  if (!fs.existsSync(AUDIO_DIR) || !fs.statSync(AUDIO_DIR).isDirectory()) {
    fail('dist/audio/ directory is missing.');
    return;
  }

  const allAudioFiles = walkFiles(AUDIO_DIR);
  for (const filePath of allAudioFiles) {
    if (fs.statSync(filePath).size === 0) {
      fail(`Empty file found under dist/audio/: ${relFromRoot(filePath)}`);
    }
  }

  for (const dirName of REQUIRED_AUDIO_DIRS) {
    const dirPath = path.join(AUDIO_DIR, dirName);
    if (!fs.existsSync(dirPath) || !fs.statSync(dirPath).isDirectory()) {
      fail(`Missing required audio directory: dist/audio/${dirName}`);
      continue;
    }
    const mediaFiles = walkFiles(dirPath).filter(
      (filePath) =>
        AUDIO_EXTENSIONS.has(path.extname(filePath).toLowerCase()) &&
        fs.statSync(filePath).size > 0,
    );
    stats.audioCounts[dirName] = mediaFiles.length;
    if (mediaFiles.length === 0) {
      fail(`Audio directory dist/audio/${dirName} contains no non-empty audio files.`);
    }
  }
}

function checkIosLibraryRelease() {
  if (!fs.existsSync(LIBRARY_MANIFEST_PATH) || !fs.statSync(LIBRARY_MANIFEST_PATH).isFile()) {
    fail('dist/library/manifest.json is missing. Run npm run build (with export:ios-library).');
    return;
  }

  let manifest = null;
  try {
    const parsed = JSON.parse(fs.readFileSync(LIBRARY_MANIFEST_PATH, 'utf8'));
    if (!isPlainObject(parsed)) {
      fail('dist/library/manifest.json root value must be a JSON object.');
      return;
    }
    manifest = parsed;
  } catch (err) {
    fail(`dist/library/manifest.json failed to parse as JSON: ${err.message}`);
    return;
  }

  if (manifest.format !== 'pianovis-library-manifest') {
    fail(
      `dist/library/manifest.json has invalid format "${manifest.format}" (expected "pianovis-library-manifest").`,
    );
  }
  if (manifest.schemaVersion !== 2) {
    fail(`dist/library/manifest.json has invalid schemaVersion ${manifest.schemaVersion} (expected 2).`);
  }
  if (manifest.edition !== 'full') {
    fail(`dist/library/manifest.json has invalid edition "${manifest.edition}" (expected "full").`);
  }
  if (typeof manifest.songCount !== 'number' || !Number.isInteger(manifest.songCount) || manifest.songCount <= 0) {
    fail(`dist/library/manifest.json has invalid songCount: ${manifest.songCount}.`);
  }
  if (typeof manifest.sha256 !== 'string' || !SHA256_HEX_RE.test(manifest.sha256)) {
    fail('dist/library/manifest.json must contain a valid 64-character hex sha256.');
  }
  if (typeof manifest.url !== 'string' || manifest.url.trim().length === 0) {
    fail('dist/library/manifest.json must contain a non-empty url.');
  }
  if (typeof manifest.packNameZh !== 'string' || manifest.packNameZh.trim().length === 0) {
    fail('dist/library/manifest.json must contain a non-empty packNameZh.');
  } else if (manifest.packNameZh === '完整曲库') {
    fail('dist/library/manifest.json packNameZh must not be "完整曲库".');
  }
  if (manifest.packNameEn === 'Full Library') {
    fail('dist/library/manifest.json packNameEn must not be "Full Library".');
  }
  if (typeof manifest.byteSize !== 'number' || !Number.isInteger(manifest.byteSize) || manifest.byteSize <= 0) {
    fail(`dist/library/manifest.json has invalid byteSize: ${manifest.byteSize}.`);
  }

  if (!fs.existsSync(LIBRARY_DB_PATH) || !fs.statSync(LIBRARY_DB_PATH).isFile()) {
    fail('dist/library/pianovis-full.sqlite is missing.');
    return;
  }

  const dbSize = fs.statSync(LIBRARY_DB_PATH).size;
  if (typeof manifest.byteSize === 'number' && dbSize !== manifest.byteSize) {
    fail(
      `dist/library/pianovis-full.sqlite size (${dbSize} B) does not match manifest.byteSize (${manifest.byteSize} B).`,
    );
  }

  const dbBuffer = fs.readFileSync(LIBRARY_DB_PATH);
  if (dbBuffer.length < SQLITE_HEADER_MAGIC.length || !dbBuffer.subarray(0, 16).equals(SQLITE_HEADER_MAGIC)) {
    fail('dist/library/pianovis-full.sqlite does not start with the SQLite format 3 header.');
  }

  const actualSha256 = crypto.createHash('sha256').update(dbBuffer).digest('hex');
  if (typeof manifest.sha256 === 'string' && actualSha256 !== manifest.sha256.toLowerCase()) {
    fail(
      `dist/library/pianovis-full.sqlite sha256 (${actualSha256}) does not match manifest.sha256 (${manifest.sha256}).`,
    );
  }

  const aliasPath = path.join(DIST_DIR, 'data.pianodb');
  if (!fs.existsSync(aliasPath)) {
    fail('dist/data.pianodb is missing. Run npm run build (with --alias dist/data.pianodb).');
  } else {
    const aliasStat = fs.statSync(aliasPath);
    if (!aliasStat.isFile()) {
      fail('dist/data.pianodb must resolve to a regular file.');
    } else if (aliasStat.size !== dbSize) {
      fail(`dist/data.pianodb size (${aliasStat.size} B) does not match pianovis-full.sqlite (${dbSize} B).`);
    } else {
      const aliasBuf = fs.readFileSync(aliasPath);
      if (aliasBuf.length < SQLITE_HEADER_MAGIC.length || !aliasBuf.subarray(0, 16).equals(SQLITE_HEADER_MAGIC)) {
        fail('dist/data.pianodb does not start with the SQLite format 3 header.');
      }
      const aliasSha256 = crypto.createHash('sha256').update(aliasBuf).digest('hex');
      if (aliasSha256 !== actualSha256) {
        fail(`dist/data.pianodb sha256 (${aliasSha256}) does not match pianovis-full.sqlite (${actualSha256}).`);
      }
    }
  }

  stats.iosLibrary = {
    songCount: manifest.songCount,
    byteSize: dbSize,
    version: manifest.version ?? '',
    packNameZh: manifest.packNameZh ?? '',
    sha256: actualSha256,
  };
}

function checkForbiddenTrackedArtifacts() {
  try {
    const out = execFileSync(
      'git',
      ['ls-files', '--', ...FORBIDDEN_TRACKED_ARTIFACTS],
      { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
    ).trim();
    if (out.length > 0) {
      const tracked = out.split(/\r?\n/).filter(Boolean).join(', ');
      fail(`Forbidden generated artifact(s) tracked in git: ${tracked}`);
    }
  } catch (err) {
    const detail = err.stderr?.toString('utf8').trim() || err.message;
    fail(`git ls-files check failed: ${detail}`);
  }
}

const startedAt = performance.now();

const indexInfo = checkIndexHtml();
const scannableFiles = loadScannableFiles(indexInfo?.html ?? null);
checkExternalCdnsAndLeaks(scannableFiles);
const manifest = checkManifestAndPreviews();
checkBundleSplitAndSizes(indexInfo, manifest);
checkServiceWorker();
checkModelsAndAudio();
checkIosLibraryRelease();
checkForbiddenTrackedArtifacts();

const elapsedMs = (performance.now() - startedAt).toFixed(1);

if (errors.length > 0) {
  console.error(`[audit_dist_release] FAILED (${errors.length} issue(s), ${elapsedMs} ms):`);
  for (const err of errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

const jsSummary = stats.entryJs.map((f) => `${f.name}=${formatKiB(f.bytes)}`).join(', ');
const cssSummary = stats.entryCss.map((f) => `${f.name}=${formatKiB(f.bytes)}`).join(', ');
const audioSummary = Object.entries(stats.audioCounts)
  .map(([k, v]) => `${k}:${v}`)
  .join(', ');
const manifestSummary = Object.entries(stats.manifestCounts)
  .map(([k, v]) => `${k}:${v}`)
  .join(', ');

console.log(`[audit_dist_release] PASS (${elapsedMs} ms)`);
console.log(`  version: ${indexInfo.versionValue}`);
console.log(`  entry JS (cap ${formatKiB(MAX_ENTRY_JS_BYTES)}): ${jsSummary}`);
console.log(`  entry CSS (cap ${formatKiB(MAX_ENTRY_CSS_BYTES)}): ${cssSummary}`);
console.log(`  scanned HTML/JS/CSS files: ${stats.scannedAssetFiles}`);
console.log(`  manifest counts: ${manifestSummary}`);
console.log(`  GLB v2 models verified: ${stats.glbCount}`);
console.log(`  audio files: ${audioSummary}`);
if (stats.iosLibrary) {
  console.log(
    `  iOS library: ${stats.iosLibrary.songCount} songs, ${formatKiB(stats.iosLibrary.byteSize)}, pack="${stats.iosLibrary.packNameZh}", version=${stats.iosLibrary.version}, sha256=${stats.iosLibrary.sha256.slice(0, 12)}...`,
  );
}
