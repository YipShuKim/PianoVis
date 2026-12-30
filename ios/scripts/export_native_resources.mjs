import { execFileSync, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import { deflateRaw } from 'node:zlib';

const deflateRawAsync = promisify(deflateRaw);
const COMPRESS_BATCH_SIZE = 32;
import { readScorePreview, validatePreviewField } from '../../scripts/pack_song_previews.mjs';
import { CANONICAL_REPO_META, classifyPianoSong } from './piano_library_policy.mjs';

const require = createRequire(import.meta.url);
const esbuild = require('esbuild');

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(scriptDir, '../..');
const defaultNativeDataDir = path.join(repoRoot, 'ios', 'PianoVis', 'Resources', 'NativeData');
const defaultDbPath = path.join(defaultNativeDataDir, 'pianovis.sqlite');

const VALID_EDITIONS = new Set(['public-domain', 'full', 'expansion']);
const EXTRA_I18N_LOCALES = ['zh-Hant', 'ja', 'ko', 'fr', 'de', 'es'];
const ALL_I18N_LOCALES = ['zh-Hans', 'zh-Hant', 'en', ...EXTRA_I18N_LOCALES.slice(1)];

const EDITION_META = {
  'public-domain': {
    packId: 'builtin-pd',
    nameZh: '内置曲库',
    nameEn: 'Built-in Library',
  },
  full: {
    packId: 'pianovis-full',
    nameZh: '曲库',
    nameEn: 'Score Library',
  },
  expansion: {
    packId: 'pianovis-expansion',
    nameZh: '扩展曲库包',
    nameEn: 'Expansion Pack',
  },
};

function parseArgs(argv) {
  let edition = 'public-domain';
  let dbOnly = false;
  let outPath = defaultDbPath;
  let manifestPath = null;
  let aliasPath = null;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg.startsWith('--edition=')) {
      edition = arg.slice('--edition='.length);
    } else if (arg === '--edition') {
      if (i + 1 >= argv.length) throw new Error('Missing value for --edition');
      edition = argv[i + 1];
      i += 1;
    } else if (arg === '--db-only') {
      dbOnly = true;
    } else if (arg.startsWith('--out=')) {
      outPath = path.resolve(repoRoot, arg.slice('--out='.length));
    } else if (arg === '--out') {
      if (i + 1 >= argv.length) throw new Error('Missing value for --out');
      outPath = path.resolve(repoRoot, argv[i + 1]);
      i += 1;
    } else if (arg.startsWith('--manifest=')) {
      manifestPath = path.resolve(repoRoot, arg.slice('--manifest='.length));
    } else if (arg === '--manifest') {
      if (i + 1 >= argv.length) throw new Error('Missing value for --manifest');
      manifestPath = path.resolve(repoRoot, argv[i + 1]);
      i += 1;
    } else if (arg.startsWith('--alias=')) {
      aliasPath = path.resolve(repoRoot, arg.slice('--alias='.length));
    } else if (arg === '--alias') {
      if (i + 1 >= argv.length) throw new Error('Missing value for --alias');
      aliasPath = path.resolve(repoRoot, argv[i + 1]);
      i += 1;
    } else {
      throw new Error(`Unknown CLI argument: ${arg}`);
    }
  }

  if (!VALID_EDITIONS.has(edition)) {
    throw new Error(`Invalid --edition "${edition}". Expected: public-domain | full | expansion`);
  }

  return { edition, dbOnly, outPath, manifestPath, aliasPath };
}

function resolveLibraryVersion() {
  try {
    const tag = execFileSync('git', ['describe', '--tags', '--exact-match'], {
      cwd: repoRoot,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    if (tag) return tag;
  } catch {
    // Not on an exact tag; fall back to short commit hash.
  }
  try {
    const hash = execFileSync('git', ['rev-parse', '--short', 'HEAD'], {
      cwd: repoRoot,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    if (hash) return hash;
  } catch {
    // Ignore git failures in detached source bundles.
  }
  return '2.0';
}

function ensureDir(dirPath) {
  mkdirSync(dirPath, { recursive: true });
}

function copyDirectoryFiles(srcDir, dstDir, filterFn) {
  ensureDir(dstDir);
  const files = readdirSync(srcDir)
    .filter((name) => (filterFn ? filterFn(name) : true))
    .sort();
  let copied = 0;
  for (const name of files) {
    const srcPath = path.join(srcDir, name);
    if (!statSync(srcPath).isFile()) continue;
    copyFileSync(srcPath, path.join(dstDir, name));
    copied += 1;
  }
  return copied;
}

async function loadTypeScriptDataModules() {
  const entrySource = `
    export { resolveScorePedals } from './src/utils/scorePedal.ts';
    export { SONG_CATALOG } from './src/data/songCatalog.ts';
    export { SONG_META_EN } from './src/data/songMetaEn.ts';
    export { getSongPopularity, extractDisplayArtist } from './src/data/songPopularity.ts';
    export { formatComposerForLang, translateOriginalLangToEn } from './src/data/songMetaEnLoader.ts';
  `;

  const result = await esbuild.build({
    stdin: {
      contents: entrySource,
      resolveDir: repoRoot,
      sourcefile: 'export_entry.ts',
      loader: 'ts',
    },
    bundle: true,
    platform: 'node',
    format: 'esm',
    target: 'node20',
    write: false,
    plugins: [
      {
        name: 'stub-web-runtime',
        setup(build) {
          build.onResolve({ filter: /^react$/ }, () => ({
            path: 'react',
            namespace: 'stub-react',
          }));
          build.onLoad({ filter: /.*/, namespace: 'stub-react' }, () => ({
            contents:
              'const React = {}; export default React; export function useEffect() {} export function useState(v) { return [v, () => {}]; } export function useMemo(fn) { return fn(); } export function useRef(v) { return { current: v }; } export function useCallback(fn) { return fn; }',
            loader: 'js',
          }));
          build.onResolve({ filter: /(?:^|\/)modulePreload(?:\.ts)?$/ }, () => ({
            path: 'modulePreload',
            namespace: 'stub-module-preload',
          }));
          build.onLoad({ filter: /.*/, namespace: 'stub-module-preload' }, () => ({
            contents: 'export async function fetchScoreJsonCached() { return null; }',
            loader: 'js',
          }));
        },
      },
    ],
    define: {
      'import.meta.env': '{}',
    },
    logLevel: 'silent',
  });

  const code = result.outputFiles[0].text;
  const tmpBase = process.env.TMPDIR || os.tmpdir();
  ensureDir(tmpBase);
  const bundlePath = path.join(
    tmpBase,
    `pianovis-export-${process.pid}-${Date.now()}.mjs`,
  );
  writeFileSync(bundlePath, code, 'utf8');
  try {
    return await import(pathToFileURL(bundlePath).href);
  } finally {
    rmSync(bundlePath, { force: true });
  }
}

function normalizeScoreFile(entry) {
  if (entry.scoreUrl && typeof entry.scoreUrl === 'string') {
    const clean = entry.scoreUrl.split(/[?#]/, 1)[0].replace(/^\/+/, '');
    if (clean.startsWith('scores/')) {
      return clean;
    }
    return `scores/${path.basename(clean)}`;
  }
  return `scores/${entry.id}.json`;
}

function scoreStemFromFile(scoreFile) {
  return path.basename(scoreFile, '.json');
}

function sha256Hex(data) {
  return createHash('sha256').update(data).digest('hex');
}

function buildSearchText(item, localizedTokens = []) {
  const parts = [
    item.id,
    item.slug,
    item.titleZh,
    item.titleEn,
    item.composer,
    item.composerEn,
    item.artistZh,
    item.keySignature?.labelZh,
    item.keySignature?.labelEn,
    item.eraOrStyle,
    item.eraOrStyleEn,
    item.names?.officialZh,
    item.names?.officialEn,
    item.names?.original,
    item.names?.catalogOpus,
  ];
  if (Array.isArray(item.names?.popular)) {
    parts.push(...item.names.popular);
  }
  if (Array.isArray(localizedTokens) && localizedTokens.length > 0) {
    parts.push(...localizedTokens);
  }
  const tokens = parts
    .filter((v) => typeof v === 'string' && v.trim().length > 0)
    .map((v) => v.trim().toLowerCase().replace(/\s+/g, ' '));
  return Array.from(new Set(tokens)).join(' ');
}

function loadLocalizedPianoCatalogs() {
  const catalogRoot = path.join(repoRoot, 'public', 'i18n', 'catalog');
  const bundles = new Map();
  for (const locale of EXTRA_I18N_LOCALES) {
    const cardPath = path.join(catalogRoot, locale, 'piano.json');
    const detailPath = path.join(catalogRoot, locale, 'piano-details.json');
    if (!existsSync(cardPath) || !existsSync(detailPath)) {
      throw new Error(`Missing i18n catalog files for locale "${locale}" under ${catalogRoot}`);
    }
    const card = JSON.parse(readFileSync(cardPath, 'utf8'));
    const detail = JSON.parse(readFileSync(detailPath, 'utf8'));
    bundles.set(locale, { card, detail });
  }
  return bundles;
}

function cleanStringArray(value) {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item) => typeof item === 'string' && item.trim().length > 0)
    .map((item) => item.trim());
}

function stripPreviewFromScore(parsed) {
  const stripped = {};
  for (const key of Object.keys(parsed)) {
    if (key === 'preview') continue;
    stripped[key] = parsed[key];
  }
  return stripped;
}

function encodeUInt32LE(value) {
  const buf = Buffer.allocUnsafe(4);
  buf.writeUInt32LE(value >>> 0, 0);
  return buf;
}

function encodeInt32LE(value) {
  const buf = Buffer.allocUnsafe(4);
  buf.writeInt32LE(value | 0, 0);
  return buf;
}

function encodeUInt64LE(value) {
  const buf = Buffer.allocUnsafe(8);
  buf.writeBigUInt64LE(BigInt(Math.max(0, Math.trunc(value))), 0);
  return buf;
}

function encodeFloat64LE(value) {
  const buf = Buffer.allocUnsafe(8);
  buf.writeDoubleLE(Number.isFinite(value) ? value : 0, 0);
  return buf;
}

function encodeLengthPrefixedBytes(buf) {
  return Buffer.concat([encodeUInt32LE(buf.length), buf]);
}

function encodeLengthPrefixedString(str) {
  return encodeLengthPrefixedBytes(Buffer.from(String(str ?? ''), 'utf8'));
}

const SQLITE_PACKER_PYTHON = `
import sqlite3
import struct
import sys

def read_exact(stream, size):
    chunks = []
    remaining = size
    while remaining > 0:
        chunk = stream.read(remaining)
        if not chunk:
            raise EOFError(f"Unexpected EOF while reading {size} bytes")
        chunks.append(chunk)
        remaining -= len(chunk)
    return b"".join(chunks)

def read_u8(stream):
    return read_exact(stream, 1)[0]

def read_u32(stream):
    return struct.unpack("<I", read_exact(stream, 4))[0]

def read_i32(stream):
    return struct.unpack("<i", read_exact(stream, 4))[0]

def read_u64(stream):
    return struct.unpack("<Q", read_exact(stream, 8))[0]

def read_f64(stream):
    return struct.unpack("<d", read_exact(stream, 8))[0]

def read_bytes(stream):
    length = read_u32(stream)
    return read_exact(stream, length)

def read_str(stream):
    return read_bytes(stream).decode("utf-8")

def read_opt_str(stream):
    present = read_u8(stream)
    if present == 0:
        return None
    return read_str(stream)

def read_opt_i32(stream):
    present = read_u8(stream)
    if present == 0:
        return None
    return read_i32(stream)

def main():
    db_path = sys.argv[1]
    stream = sys.stdin.buffer

    conn = sqlite3.connect(db_path, isolation_level=None)
    conn.execute("PRAGMA page_size = 4096;")
    conn.execute("PRAGMA journal_mode = DELETE;")
    conn.execute("PRAGMA synchronous = OFF;")
    conn.execute("PRAGMA temp_store = MEMORY;")
    conn.execute("PRAGMA foreign_keys = ON;")

    conn.execute("BEGIN;")
    conn.execute("""
        CREATE TABLE meta (
            key TEXT PRIMARY KEY NOT NULL,
            value TEXT NOT NULL
        );
    """)
    conn.execute("""
        CREATE TABLE packs (
            pack_id TEXT PRIMARY KEY NOT NULL,
            edition TEXT NOT NULL,
            name_zh TEXT NOT NULL,
            name_en TEXT NOT NULL,
            version TEXT NOT NULL,
            source_url TEXT,
            song_count INTEGER NOT NULL DEFAULT 0,
            content_digest TEXT NOT NULL DEFAULT '',
            installed_at INTEGER NOT NULL
        );
    """)
    conn.execute("""
        CREATE TABLE sources (
            repo_name TEXT PRIMARY KEY NOT NULL,
            url TEXT,
            stars INTEGER,
            license TEXT NOT NULL DEFAULT '',
            song_count INTEGER NOT NULL DEFAULT 0,
            snapshot_date TEXT NOT NULL DEFAULT '2026-12'
        );
    """)
    conn.execute("""
        CREATE TABLE songs (
            id TEXT PRIMARY KEY NOT NULL,
            slug TEXT NOT NULL UNIQUE,
            sort_order INTEGER NOT NULL,
            category TEXT NOT NULL CHECK (category IN ('beginner','etude','classical','modern','ost','pop')),
            title_zh TEXT NOT NULL,
            title_en TEXT NOT NULL,
            composer TEXT NOT NULL,
            composer_en TEXT NOT NULL DEFAULT '',
            artist_zh TEXT NOT NULL DEFAULT '',
            difficulty INTEGER NOT NULL CHECK (difficulty BETWEEN 1 AND 10),
            bpm REAL NOT NULL CHECK (bpm > 0),
            total_beats REAL NOT NULL CHECK (total_beats >= 0),
            duration_sec REAL NOT NULL CHECK (duration_sec >= 0),
            note_count INTEGER NOT NULL CHECK (note_count >= 0),
            key_id TEXT NOT NULL,
            key_sharps INTEGER NOT NULL,
            time_sig_num INTEGER NOT NULL DEFAULT 4,
            time_sig_den INTEGER NOT NULL DEFAULT 4,
            popularity_rank INTEGER NOT NULL,
            popularity_score INTEGER NOT NULL DEFAULT 50,
            score_key TEXT NOT NULL,
            copyright_status TEXT NOT NULL DEFAULT 'public_domain' CHECK (copyright_status IN ('public_domain','external','user_imported')),
            license TEXT NOT NULL DEFAULT 'Public Domain',
            source_repo TEXT NOT NULL DEFAULT '',
            pack_id TEXT NOT NULL DEFAULT 'builtin-pd',
            content_hash TEXT NOT NULL,
            search_text TEXT NOT NULL DEFAULT '',
            updated_at INTEGER NOT NULL DEFAULT 0,
            json_payload TEXT NOT NULL
        );
    """)
    conn.execute("""
        CREATE TABLE scores (
            song_id TEXT PRIMARY KEY NOT NULL REFERENCES songs(id) ON DELETE CASCADE,
            score_stem TEXT NOT NULL UNIQUE,
            compression TEXT NOT NULL DEFAULT 'deflate-raw',
            raw_size INTEGER NOT NULL CHECK (raw_size >= 0),
            content_hash TEXT NOT NULL,
            payload BLOB NOT NULL
        );
    """)
    conn.execute("""
        CREATE TABLE previews (
            song_id TEXT PRIMARY KEY NOT NULL REFERENCES songs(id) ON DELETE CASCADE,
            start_sec REAL NOT NULL,
            end_sec REAL NOT NULL,
            total_sec REAL NOT NULL,
            beats_per_measure REAL NOT NULL,
            start_beat REAL NOT NULL,
            end_beat REAL NOT NULL,
            pickup_beats REAL NOT NULL DEFAULT 0,
            min_midi INTEGER NOT NULL,
            max_midi INTEGER NOT NULL,
            note_count INTEGER NOT NULL,
            notes_blob BLOB NOT NULL,
            chords_json TEXT NOT NULL DEFAULT '[]'
        );
    """)
    conn.execute("""
        CREATE TABLE assets (
            key TEXT PRIMARY KEY NOT NULL,
            payload BLOB NOT NULL
        );
    """)
    conn.execute("""
        CREATE TABLE song_i18n (
            song_id TEXT NOT NULL REFERENCES songs(id) ON DELETE CASCADE,
            locale TEXT NOT NULL CHECK (locale IN ('zh-Hant','ja','ko','fr','de','es')),
            title TEXT NOT NULL DEFAULT '',
            composer TEXT NOT NULL DEFAULT '',
            catalog_opus TEXT NOT NULL DEFAULT '',
            description TEXT NOT NULL DEFAULT '',
            technique_focus_json TEXT NOT NULL DEFAULT '[]',
            era_or_style TEXT NOT NULL DEFAULT '',
            original_lang TEXT NOT NULL DEFAULT '',
            detailed_intro TEXT NOT NULL DEFAULT '',
            practice_tips_json TEXT NOT NULL DEFAULT '[]',
            aliases_json TEXT NOT NULL DEFAULT '[]',
            PRIMARY KEY (song_id, locale)
        );
    """)

    meta_rows = []
    pack_rows = []
    source_rows = []
    song_rows = []
    score_rows = []
    preview_rows = []
    asset_rows = []
    i18n_rows = []

    while True:
        tag_byte = stream.read(1)
        if not tag_byte:
            break
        tag = tag_byte[0]
        if tag == 0:
            break
        elif tag == 1:
            meta_rows.append((read_str(stream), read_str(stream)))
        elif tag == 2:
            pack_id = read_str(stream)
            edition = read_str(stream)
            name_zh = read_str(stream)
            name_en = read_str(stream)
            version = read_str(stream)
            source_url = read_opt_str(stream)
            song_count = read_u32(stream)
            content_digest = read_str(stream)
            installed_at = read_u64(stream)
            pack_rows.append((pack_id, edition, name_zh, name_en, version, source_url, song_count, content_digest, installed_at))
        elif tag == 3:
            repo_name = read_str(stream)
            url = read_opt_str(stream)
            stars = read_opt_i32(stream)
            license_str = read_str(stream)
            song_count = read_u32(stream)
            snapshot_date = read_str(stream)
            source_rows.append((repo_name, url, stars, license_str, song_count, snapshot_date))
        elif tag == 4:
            sort_order = read_u32(stream)
            difficulty = read_u32(stream)
            note_count = read_u32(stream)
            key_sharps = read_i32(stream)
            time_sig_num = read_u32(stream)
            time_sig_den = read_u32(stream)
            popularity_rank = read_u32(stream)
            popularity_score = read_u32(stream)
            updated_at = read_u64(stream)
            bpm = read_f64(stream)
            total_beats = read_f64(stream)
            duration_sec = read_f64(stream)
            song_id = read_str(stream)
            slug = read_str(stream)
            category = read_str(stream)
            title_zh = read_str(stream)
            title_en = read_str(stream)
            composer = read_str(stream)
            composer_en = read_str(stream)
            artist_zh = read_str(stream)
            key_id = read_str(stream)
            score_key = read_str(stream)
            copyright_status = read_str(stream)
            license_str = read_str(stream)
            source_repo = read_str(stream)
            pack_id = read_str(stream)
            content_hash = read_str(stream)
            search_text = read_str(stream)
            json_payload = read_str(stream)
            song_rows.append((
                song_id, slug, sort_order, category, title_zh, title_en,
                composer, composer_en, artist_zh, difficulty, bpm, total_beats,
                duration_sec, note_count, key_id, key_sharps, time_sig_num,
                time_sig_den, popularity_rank, popularity_score, score_key,
                copyright_status, license_str, source_repo, pack_id,
                content_hash, search_text, updated_at, json_payload,
            ))
        elif tag == 5:
            raw_size = read_u32(stream)
            song_id = read_str(stream)
            score_stem = read_str(stream)
            compression = read_str(stream)
            content_hash = read_str(stream)
            payload = read_bytes(stream)
            score_rows.append((song_id, score_stem, compression, raw_size, content_hash, sqlite3.Binary(payload)))
        elif tag == 6:
            min_midi = read_u32(stream)
            max_midi = read_u32(stream)
            note_count = read_u32(stream)
            start_sec = read_f64(stream)
            end_sec = read_f64(stream)
            total_sec = read_f64(stream)
            beats_per_measure = read_f64(stream)
            start_beat = read_f64(stream)
            end_beat = read_f64(stream)
            pickup_beats = read_f64(stream)
            song_id = read_str(stream)
            notes_blob = read_bytes(stream)
            chords_json = read_str(stream)
            preview_rows.append((
                song_id, start_sec, end_sec, total_sec, beats_per_measure,
                start_beat, end_beat, pickup_beats, min_midi, max_midi,
                note_count, sqlite3.Binary(notes_blob), chords_json,
            ))
        elif tag == 7:
            key = read_str(stream)
            payload = read_bytes(stream)
            asset_rows.append((key, sqlite3.Binary(payload)))
        elif tag == 8:
            song_id = read_str(stream)
            locale = read_str(stream)
            title = read_str(stream)
            composer = read_str(stream)
            catalog_opus = read_str(stream)
            description = read_str(stream)
            technique_focus_json = read_str(stream)
            era_or_style = read_str(stream)
            original_lang = read_str(stream)
            detailed_intro = read_str(stream)
            practice_tips_json = read_str(stream)
            aliases_json = read_str(stream)
            i18n_rows.append((
                song_id, locale, title, composer, catalog_opus, description,
                technique_focus_json, era_or_style, original_lang,
                detailed_intro, practice_tips_json, aliases_json,
            ))
        else:
            raise ValueError(f"Unknown frame tag: {tag}")

    conn.executemany("INSERT INTO meta (key, value) VALUES (?, ?);", meta_rows)
    conn.executemany("""
        INSERT INTO packs (
            pack_id, edition, name_zh, name_en, version,
            source_url, song_count, content_digest, installed_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);
    """, pack_rows)
    conn.executemany("""
        INSERT INTO sources (
            repo_name, url, stars, license, song_count, snapshot_date
        ) VALUES (?, ?, ?, ?, ?, ?);
    """, source_rows)
    conn.executemany("""
        INSERT INTO songs (
            id, slug, sort_order, category, title_zh, title_en,
            composer, composer_en, artist_zh, difficulty, bpm, total_beats,
            duration_sec, note_count, key_id, key_sharps, time_sig_num,
            time_sig_den, popularity_rank, popularity_score, score_key,
            copyright_status, license, source_repo, pack_id,
            content_hash, search_text, updated_at, json_payload
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
    """, song_rows)
    conn.executemany("""
        INSERT INTO scores (song_id, score_stem, compression, raw_size, content_hash, payload)
        VALUES (?, ?, ?, ?, ?, ?);
    """, score_rows)
    conn.executemany("""
        INSERT INTO previews (
            song_id, start_sec, end_sec, total_sec, beats_per_measure,
            start_beat, end_beat, pickup_beats, min_midi, max_midi,
            note_count, notes_blob, chords_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
    """, preview_rows)
    if asset_rows:
        conn.executemany("INSERT INTO assets (key, payload) VALUES (?, ?);", asset_rows)
    if i18n_rows:
        conn.executemany("""
            INSERT INTO song_i18n (
                song_id, locale, title, composer, catalog_opus, description,
                technique_focus_json, era_or_style, original_lang,
                detailed_intro, practice_tips_json, aliases_json
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
        """, i18n_rows)

    conn.execute("CREATE INDEX idx_songs_sort_order ON songs(sort_order);")
    conn.execute("CREATE INDEX idx_songs_category_rank ON songs(category, popularity_rank, id);")
    conn.execute("CREATE INDEX idx_songs_difficulty_rank ON songs(difficulty, popularity_rank);")
    conn.execute("CREATE INDEX idx_songs_key_sharps ON songs(key_sharps, key_id);")
    conn.execute("CREATE INDEX idx_songs_duration ON songs(duration_sec);")
    conn.execute("CREATE INDEX idx_songs_bpm ON songs(bpm);")
    conn.execute("CREATE INDEX idx_songs_pack ON songs(pack_id);")
    conn.execute("CREATE INDEX idx_songs_source_repo ON songs(source_repo);")
    conn.execute("CREATE INDEX idx_songs_copyright ON songs(copyright_status);")
    conn.execute("CREATE INDEX idx_songs_content_hash ON songs(content_hash);")
    conn.execute("CREATE INDEX idx_song_i18n_locale ON song_i18n(locale, song_id);")
    conn.execute("COMMIT;")

    fk_errors = conn.execute("PRAGMA foreign_key_check;").fetchall()
    if fk_errors:
        raise RuntimeError(f"Foreign key check failed: {fk_errors[:5]}")
    quick_check = conn.execute("PRAGMA quick_check;").fetchall()
    if quick_check != [("ok",)]:
        raise RuntimeError(f"SQLite quick_check failed: {quick_check}")

    conn.execute("ANALYZE;")
    conn.execute("VACUUM;")
    conn.execute("PRAGMA journal_mode = DELETE;")
    conn.close()

if __name__ == "__main__":
    main()
`;

function writeChunk(stream, chunk) {
  if (stream.write(chunk)) {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    stream.once('drain', resolve);
  });
}

function encodeOptString(value) {
  if (value === null || value === undefined || value === '') {
    return Buffer.from([0]);
  }
  return Buffer.concat([Buffer.from([1]), encodeLengthPrefixedString(value)]);
}

function encodeOptInt32(value) {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return Buffer.from([0]);
  }
  return Buffer.concat([Buffer.from([1]), encodeInt32LE(value)]);
}

async function packSQLiteDatabase({
  dbPath,
  metaEntries,
  packRows,
  sourceRows,
  songRows,
  scoreRows,
  previewRows,
  assetRows = [],
  i18nRows = [],
}) {
  ensureDir(path.dirname(dbPath));
  const tmpDbPath = `${dbPath}.tmp`;
  rmSync(tmpDbPath, { force: true });
  rmSync(`${tmpDbPath}-wal`, { force: true });
  rmSync(`${tmpDbPath}-shm`, { force: true });
  rmSync(`${tmpDbPath}-journal`, { force: true });

  const proc = spawn('python3', ['-c', SQLITE_PACKER_PYTHON, tmpDbPath], {
    stdio: ['pipe', 'inherit', 'pipe'],
  });

  let stderrText = '';
  proc.stderr.on('data', (chunk) => {
    stderrText += chunk.toString('utf8');
  });

  const exitPromise = new Promise((resolve, reject) => {
    proc.on('error', reject);
    proc.on('close', (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`SQLite packer exited with code ${code}: ${stderrText.trim()}`));
      }
    });
  });

  for (const [key, value] of metaEntries) {
    await writeChunk(
      proc.stdin,
      Buffer.concat([
        Buffer.from([1]),
        encodeLengthPrefixedString(key),
        encodeLengthPrefixedString(value),
      ]),
    );
  }

  for (const pack of packRows) {
    await writeChunk(
      proc.stdin,
      Buffer.concat([
        Buffer.from([2]),
        encodeLengthPrefixedString(pack.packId),
        encodeLengthPrefixedString(pack.edition),
        encodeLengthPrefixedString(pack.nameZh),
        encodeLengthPrefixedString(pack.nameEn),
        encodeLengthPrefixedString(pack.version),
        encodeOptString(pack.sourceUrl),
        encodeUInt32LE(pack.songCount),
        encodeLengthPrefixedString(pack.contentDigest),
        encodeUInt64LE(pack.installedAt),
      ]),
    );
  }

  for (const src of sourceRows) {
    await writeChunk(
      proc.stdin,
      Buffer.concat([
        Buffer.from([3]),
        encodeLengthPrefixedString(src.repoName),
        encodeOptString(src.url),
        encodeOptInt32(src.stars),
        encodeLengthPrefixedString(src.license),
        encodeUInt32LE(src.songCount),
        encodeLengthPrefixedString(src.snapshotDate),
      ]),
    );
  }

  for (const row of songRows) {
    await writeChunk(
      proc.stdin,
      Buffer.concat([
        Buffer.from([4]),
        encodeUInt32LE(row.sortOrder),
        encodeUInt32LE(row.difficulty),
        encodeUInt32LE(row.noteCount),
        encodeInt32LE(row.keySharps),
        encodeUInt32LE(row.timeSigNum),
        encodeUInt32LE(row.timeSigDen),
        encodeUInt32LE(row.popularityRank),
        encodeUInt32LE(row.popularityScore),
        encodeUInt64LE(row.updatedAt),
        encodeFloat64LE(row.bpm),
        encodeFloat64LE(row.totalBeats),
        encodeFloat64LE(row.durationSec),
        encodeLengthPrefixedString(row.id),
        encodeLengthPrefixedString(row.slug),
        encodeLengthPrefixedString(row.category),
        encodeLengthPrefixedString(row.titleZh),
        encodeLengthPrefixedString(row.titleEn),
        encodeLengthPrefixedString(row.composer),
        encodeLengthPrefixedString(row.composerEn),
        encodeLengthPrefixedString(row.artistZh),
        encodeLengthPrefixedString(row.keyId),
        encodeLengthPrefixedString(row.scoreKey),
        encodeLengthPrefixedString(row.copyrightStatus),
        encodeLengthPrefixedString(row.license),
        encodeLengthPrefixedString(row.sourceRepo),
        encodeLengthPrefixedString(row.packId),
        encodeLengthPrefixedString(row.contentHash),
        encodeLengthPrefixedString(row.searchText),
        encodeLengthPrefixedString(row.jsonPayload),
      ]),
    );
  }

  for (const row of scoreRows) {
    await writeChunk(
      proc.stdin,
      Buffer.concat([
        Buffer.from([5]),
        encodeUInt32LE(row.rawSize),
        encodeLengthPrefixedString(row.songId),
        encodeLengthPrefixedString(row.scoreStem),
        encodeLengthPrefixedString(row.compression),
        encodeLengthPrefixedString(row.contentHash),
        encodeLengthPrefixedBytes(row.payload),
      ]),
    );
  }

  for (const row of previewRows) {
    await writeChunk(
      proc.stdin,
      Buffer.concat([
        Buffer.from([6]),
        encodeUInt32LE(row.minMidi),
        encodeUInt32LE(row.maxMidi),
        encodeUInt32LE(row.noteCount),
        encodeFloat64LE(row.startSec),
        encodeFloat64LE(row.endSec),
        encodeFloat64LE(row.totalSec),
        encodeFloat64LE(row.beatsPerMeasure),
        encodeFloat64LE(row.startBeat),
        encodeFloat64LE(row.endBeat),
        encodeFloat64LE(row.pickupBeats),
        encodeLengthPrefixedString(row.songId),
        encodeLengthPrefixedBytes(row.notesBlob),
        encodeLengthPrefixedString(row.chordsJson),
      ]),
    );
  }

  for (const asset of assetRows) {
    await writeChunk(
      proc.stdin,
      Buffer.concat([
        Buffer.from([7]),
        encodeLengthPrefixedString(asset.key),
        encodeLengthPrefixedBytes(asset.payload),
      ]),
    );
  }

  for (const row of i18nRows) {
    await writeChunk(
      proc.stdin,
      Buffer.concat([
        Buffer.from([8]),
        encodeLengthPrefixedString(row.songId),
        encodeLengthPrefixedString(row.locale),
        encodeLengthPrefixedString(row.title),
        encodeLengthPrefixedString(row.composer),
        encodeLengthPrefixedString(row.catalogOpus),
        encodeLengthPrefixedString(row.description),
        encodeLengthPrefixedString(row.techniqueFocusJson),
        encodeLengthPrefixedString(row.eraOrStyle),
        encodeLengthPrefixedString(row.originalLang),
        encodeLengthPrefixedString(row.detailedIntro),
        encodeLengthPrefixedString(row.practiceTipsJson),
        encodeLengthPrefixedString(row.aliasesJson),
      ]),
    );
  }

  await writeChunk(proc.stdin, Buffer.from([0]));
  proc.stdin.end();
  await exitPromise;

  rmSync(`${dbPath}-wal`, { force: true });
  rmSync(`${dbPath}-shm`, { force: true });
  rmSync(`${dbPath}-journal`, { force: true });
  renameSync(tmpDbPath, dbPath);
}

function formatMB(bytes) {
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function shouldIncludeSong(edition, copyrightStatus) {
  if (edition === 'full') return true;
  if (edition === 'public-domain') return copyrightStatus === 'public_domain';
  if (edition === 'expansion') return copyrightStatus === 'external';
  return false;
}

async function main() {
  const startedAt = Date.now();
  const { edition, dbOnly, outPath, manifestPath, aliasPath } = parseArgs(process.argv.slice(2));
  const editionMeta = EDITION_META[edition];
  const libraryVersion = resolveLibraryVersion();
  const builtAt = new Date().toISOString();
  const installedAtSec = Math.floor(Date.now() / 1000);

  const {
    SONG_CATALOG,
    resolveScorePedals,
    SONG_META_EN,
    getSongPopularity,
    extractDisplayArtist,
    formatComposerForLang,
    translateOriginalLangToEn,
  } = await loadTypeScriptDataModules();

  const publicScoresDir = path.join(repoRoot, 'public', 'scores');
  const localizedBundles = loadLocalizedPianoCatalogs();

  // 1. Compute global sort_order (0..N-1), popularity_rank (1..N), and popularity_score
  //    over the FULL catalog before filtering by edition so replace and merge stay identical.
  const scoredEntries = SONG_CATALOG.map((entry, idx) => ({
    id: entry.id,
    idx,
    score: getSongPopularity(entry),
  }));
  scoredEntries.sort((a, b) => b.score - a.score || a.idx - b.idx);
  const rankById = new Map();
  const scoreById = new Map();
  scoredEntries.forEach((item, rankIdx) => {
    rankById.set(item.id, rankIdx + 1);
    scoreById.set(item.id, item.score);
  });

  // 2. Filter songs for the requested edition and build rows.
  const songRows = [];
  const scoreRows = [];
  const previewRows = [];
  const i18nRows = [];
  const sourceCountByRepo = new Map();
  const categoryCounts = {};
  let totalRawScoreBytes = 0;
  let totalCompressedScoreBytes = 0;
  let totalPreviewBytes = 0;
  let compressBatch = [];

  async function flushCompressBatch() {
    if (compressBatch.length === 0) return;
    const batch = compressBatch;
    compressBatch = [];
    const compressedList = await Promise.all(
      batch.map(({ rawBuf }) => deflateRawAsync(rawBuf, { level: 9 })),
    );
    for (let i = 0; i < batch.length; i += 1) {
      const compressedBuf = compressedList[i];
      batch[i].scoreRow.payload = compressedBuf;
      totalCompressedScoreBytes += compressedBuf.length;
    }
  }

  for (let sortOrder = 0; sortOrder < SONG_CATALOG.length; sortOrder += 1) {
    const entry = SONG_CATALOG[sortOrder];
    const classification = classifyPianoSong(entry);
    if (!shouldIncludeSong(edition, classification.copyrightStatus)) {
      continue;
    }

    const enMeta = SONG_META_EN[entry.id];
    const scoreFile = normalizeScoreFile(entry);
    const scoreStem = scoreStemFromFile(scoreFile);
    const srcScorePath = path.join(publicScoresDir, path.basename(scoreFile));

    if (!existsSync(srcScorePath)) {
      throw new Error(`Missing score file for song: ${entry.id} (${srcScorePath})`);
    }

    const parsed = JSON.parse(readFileSync(srcScorePath, 'utf8'));
    const previewField = parsed.preview ?? readScorePreview(srcScorePath);
    const previewNotesBytes = validatePreviewField(previewField, entry.id);

    const strippedScore = stripPreviewFromScore(parsed);
    if (strippedScore.pedalEvents?.length) {
      strippedScore.pedalEvents = resolveScorePedals(
        strippedScore.notes, strippedScore.pedalEvents, entry.timeSignature, entry.bpm,
      );
    }
    const rawJsonString = JSON.stringify(strippedScore);
    const rawBuf = Buffer.from(rawJsonString, 'utf8');
    const contentHash = sha256Hex(rawBuf);

    totalRawScoreBytes += rawBuf.length;
    totalPreviewBytes += previewNotesBytes.length;

    const composerEn = formatComposerForLang(entry.composer, 'en');
    const artistZh = extractDisplayArtist(entry.composer);

    let names = null;
    if (entry.names) {
      names = {
        popular: entry.names.popular ?? null,
        officialZh: entry.names.officialZh ?? null,
        officialEn: entry.names.officialEn ?? null,
        original: entry.names.original ?? null,
        originalLang: entry.names.originalLang ?? null,
        originalLangEn:
          enMeta?.originalLang ?? translateOriginalLangToEn(entry.names.originalLang) ?? null,
        catalogOpus: entry.names.catalogOpus ?? enMeta?.catalogOpus ?? null,
      };
    }

    const totalBeats = Number(strippedScore.totalBeats || entry.totalBeats || 0);
    const bpm = Number(entry.bpm || 0);
    const durationSec = bpm > 0 ? Number(((totalBeats * 60) / bpm).toFixed(4)) : 0;
    const keyTonic = entry.keySignature?.tonic ?? 'C';
    const keyMode = entry.keySignature?.mode ?? 'major';
    const keyId = `${keyTonic}-${keyMode}`;
    const keySharps = Number(entry.keySignature?.sharps ?? 0);
    const timeSigNum = Number(entry.timeSignature?.numerator ?? 4);
    const timeSigDen = Number(entry.timeSignature?.denominator ?? 4);
    const noteCount = Array.isArray(strippedScore.notes)
      ? strippedScore.notes.length
      : Number(entry.noteCount ?? 0);
    const popularityRank = rankById.get(entry.id) ?? SONG_CATALOG.length;
    const popularityScore = scoreById.get(entry.id) ?? 50;
    const slug = entry.slug ?? entry.id;
    const packId =
      classification.copyrightStatus === 'public_domain' ? 'builtin-pd' : 'pianovis-expansion';
    const eraOrStyle = entry.eraOrStyle ?? null;
    const eraOrStyleEn = enMeta?.eraOrStyle ?? entry.eraOrStyle ?? null;

    const catalogItem = {
      id: entry.id,
      slug,
      titleZh: entry.titleZh,
      titleEn: entry.titleEn,
      composer: entry.composer,
      composerEn,
      artistZh,
      category: entry.category,
      difficulty: entry.difficulty,
      difficultyLabel: entry.difficultyLabel,
      bpm: entry.bpm,
      tempoMarking: entry.tempoMarking,
      timeSignature: entry.timeSignature,
      timeSignatureChanges:
        entry.timeSignatureChanges && entry.timeSignatureChanges.length > 0
          ? entry.timeSignatureChanges
          : null,
      keySignature: entry.keySignature,
      pickupBeats: entry.pickupBeats ?? 0,
      totalBeats: entry.totalBeats,
      noteCount,
      description: entry.description,
      descriptionEn: enMeta?.description ?? entry.description,
      techniqueFocus: entry.techniqueFocus ?? [],
      techniqueFocusEn: enMeta?.techniqueFocus ?? entry.techniqueFocus ?? [],
      accentColor: entry.accentColor,
      scoreFile,
      popularityRank,
      popularityScore,
      names,
      year: entry.year ?? enMeta?.year ?? null,
      eraOrStyle,
      eraOrStyleEn,
      detailedIntro: entry.detailedIntro ?? entry.description,
      detailedIntroEn:
        enMeta?.detailedIntro ??
        enMeta?.description ??
        entry.detailedIntro ??
        entry.description,
      practiceTips: entry.practiceTips ?? [],
      practiceTipsEn: enMeta?.practiceTips ?? entry.practiceTips ?? [],
      sourceRepo: classification.sourceRepo,
      copyrightStatus: classification.copyrightStatus,
      license: classification.license,
      packId,
      contentHash,
    };

    const localizedSearchTokens = [];
    for (const locale of EXTRA_I18N_LOCALES) {
      const bundle = localizedBundles.get(locale);
      const cardMeta = bundle?.card?.[entry.id] ?? {};
      const detailMeta = bundle?.detail?.[entry.id] ?? {};
      const locTitle = typeof cardMeta.t === 'string' ? cardMeta.t.trim() : '';
      const locComposer = typeof cardMeta.c === 'string' ? cardMeta.c.trim() : '';
      const locCatalogOpus = typeof cardMeta.o === 'string' ? cardMeta.o.trim() : '';
      const locDescription = typeof cardMeta.d === 'string' ? cardMeta.d.trim() : '';
      const locFocus = cleanStringArray(cardMeta.f);
      const locEraOrStyle = typeof detailMeta.e === 'string' ? detailMeta.e.trim() : '';
      const locOriginalLang = typeof detailMeta.l === 'string' ? detailMeta.l.trim() : '';
      const locDetailedIntro = typeof detailMeta.i === 'string' ? detailMeta.i.trim() : '';
      const locPracticeTips = cleanStringArray(detailMeta.p);
      const locAliases = cleanStringArray(detailMeta.a);

      if (locTitle) localizedSearchTokens.push(locTitle);
      if (locComposer) localizedSearchTokens.push(locComposer);
      if (locAliases.length > 0) localizedSearchTokens.push(...locAliases);

      i18nRows.push({
        songId: entry.id,
        locale,
        title: locTitle,
        composer: locComposer,
        catalogOpus: locCatalogOpus,
        description: locDescription,
        techniqueFocusJson: JSON.stringify(locFocus),
        eraOrStyle: locEraOrStyle,
        originalLang: locOriginalLang,
        detailedIntro: locDetailedIntro,
        practiceTipsJson: JSON.stringify(locPracticeTips),
        aliasesJson: JSON.stringify(locAliases),
      });
    }

    const searchText = buildSearchText(catalogItem, localizedSearchTokens);

    songRows.push({
      id: entry.id,
      slug,
      sortOrder,
      category: entry.category,
      titleZh: entry.titleZh,
      titleEn: entry.titleEn,
      composer: entry.composer,
      composerEn,
      artistZh,
      difficulty: entry.difficulty,
      bpm: entry.bpm,
      totalBeats,
      durationSec,
      noteCount,
      keyId,
      keySharps,
      timeSigNum,
      timeSigDen,
      popularityRank,
      popularityScore,
      scoreKey: scoreStem,
      copyrightStatus: classification.copyrightStatus,
      license: classification.license,
      sourceRepo: classification.sourceRepo,
      packId,
      contentHash,
      searchText,
      updatedAt: installedAtSec,
      jsonPayload: JSON.stringify(catalogItem),
    });

    const scoreRow = {
      songId: entry.id,
      scoreStem,
      compression: 'deflate-raw',
      rawSize: rawBuf.length,
      contentHash,
      payload: null,
    };
    scoreRows.push(scoreRow);
    compressBatch.push({ scoreRow, rawBuf });
    if (compressBatch.length >= COMPRESS_BATCH_SIZE) {
      await flushCompressBatch();
    }

    previewRows.push({
      songId: entry.id,
      startSec: Number(previewField.startSec),
      endSec: Number(previewField.endSec),
      totalSec: Number(previewField.totalSec),
      beatsPerMeasure: Number(previewField.beatsPerMeasure),
      startBeat: Number(previewField.startBeat),
      endBeat: Number(previewField.endBeat),
      pickupBeats: Number(previewField.pickupBeats ?? 0),
      minMidi: previewField.minMidi,
      maxMidi: previewField.maxMidi,
      noteCount: previewNotesBytes.length / 4,
      notesBlob: previewNotesBytes,
      chordsJson: JSON.stringify(previewField.chords),
    });

    categoryCounts[entry.category] = (categoryCounts[entry.category] ?? 0) + 1;
    sourceCountByRepo.set(
      classification.sourceRepo,
      (sourceCountByRepo.get(classification.sourceRepo) ?? 0) + 1,
    );
  }

  await flushCompressBatch();

  // 3. Build deterministic content digest over sorted id:content_hash:payload_hash lines
  //    so catalog metadata updates (difficulty, popularity, descriptions) also bust iCloud sync dedup.
  const digestLines = songRows
    .map((row) => `${row.id}:${row.contentHash}:${sha256Hex(Buffer.from(row.jsonPayload, 'utf8'))}\n`)
    .sort()
    .join('');
  const contentDigest = sha256Hex(Buffer.from(digestLines, 'utf8'));

  // 4. Build sources rows (strictly only repos with count > 0 in this edition).
  const sourceRows = [];
  for (const [repoName, songCount] of sourceCountByRepo.entries()) {
    const meta = CANONICAL_REPO_META[repoName];
    if (!meta) {
      throw new Error(`Missing CANONICAL_REPO_META entry for sourceRepo: ${repoName}`);
    }
    sourceRows.push({
      repoName: meta.repoName,
      url: meta.url ?? null,
      stars: typeof meta.stars === 'number' ? meta.stars : null,
      license: meta.license ?? '',
      songCount,
      snapshotDate: meta.snapshotDate ?? '2026-12',
    });
  }
  sourceRows.sort(
    (a, b) =>
      b.songCount - a.songCount ||
      (b.stars ?? -1) - (a.stars ?? -1) ||
      a.repoName.localeCompare(b.repoName),
  );

  // 5. Write SQLite Schema V2 database.
  const metaEntries = [
    ['schema_version', '2'],
    ['format', 'pianovis-library'],
    ['edition', edition],
    ['pack_id', editionMeta.packId],
    ['pack_name_zh', editionMeta.nameZh],
    ['pack_name_en', editionMeta.nameEn],
    ['library_version', libraryVersion],
    ['compression', 'deflate-raw'],
    ['song_count', String(songRows.length)],
    ['score_count', String(scoreRows.length)],
    ['preview_count', String(previewRows.length)],
    ['content_digest', contentDigest],
    ['i18n_locales', ALL_I18N_LOCALES.join(',')],
    ['i18n_row_count', String(i18nRows.length)],
    ['built_at', builtAt],
  ];

  const packRows = [
    {
      packId: editionMeta.packId,
      edition,
      nameZh: editionMeta.nameZh,
      nameEn: editionMeta.nameEn,
      version: libraryVersion,
      sourceUrl: null,
      songCount: songRows.length,
      contentDigest,
      installedAt: installedAtSec,
    },
  ];

  await packSQLiteDatabase({
    dbPath: outPath,
    metaEntries,
    packRows,
    sourceRows,
    songRows,
    scoreRows,
    previewRows,
    assetRows: [],
    i18nRows,
  });

  const dbBytes = readFileSync(outPath);
  const dbSizeBytes = dbBytes.length;
  const dbSha256 = sha256Hex(dbBytes);

  // 5b. Optional alias symlink (with copy fallback) for short URLs such as dist/data.pianodb.
  if (aliasPath) {
    ensureDir(path.dirname(aliasPath));
    rmSync(aliasPath, { force: true });
    try {
      symlinkSync(path.relative(path.dirname(aliasPath), outPath), aliasPath);
    } catch {
      copyFileSync(outPath, aliasPath);
    }
  }

  // 6. Optional manifest JSON output.
  if (manifestPath) {
    ensureDir(path.dirname(manifestPath));
    const manifest = {
      format: 'pianovis-library-manifest',
      schemaVersion: 2,
      edition,
      packId: editionMeta.packId,
      packNameZh: editionMeta.nameZh,
      packNameEn: editionMeta.nameEn,
      version: libraryVersion,
      songCount: songRows.length,
      i18nLocales: ALL_I18N_LOCALES,
      i18nRowCount: i18nRows.length,
      categories: categoryCounts,
      byteSize: dbSizeBytes,
      sha256: dbSha256,
      url: path.basename(outPath),
      builtAt,
    };
    writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
  }

  // 7. Copy Salamander MP3s, Solfege voice-bank.json, and 3D hand GLBs unless --db-only.
  let copiedAudio = 0;
  if (!dbOnly) {
    const outDir = path.dirname(outPath);
    const salamanderOutDir = path.join(outDir, 'audio', 'salamander');
    const solfegeOutDir = path.join(outDir, 'audio', 'solfege');
    const handsOutDir = path.join(outDir, 'models', 'hands');
    ensureDir(salamanderOutDir);
    ensureDir(solfegeOutDir);
    ensureDir(handsOutDir);

    if (outDir === defaultNativeDataDir) {
      rmSync(path.join(outDir, 'scores'), { recursive: true, force: true });
      rmSync(path.join(outDir, 'catalog.json'), { force: true });
      rmSync(path.join(outDir, 'song-previews.v1.bin'), { force: true });
    }

    copiedAudio = copyDirectoryFiles(
      path.join(repoRoot, 'public', 'audio', 'salamander'),
      salamanderOutDir,
      (name) => name.endsWith('.mp3'),
    );
    copyFileSync(
      path.join(repoRoot, 'public', 'audio', 'solfege', 'voice-bank.json'),
      path.join(solfegeOutDir, 'voice-bank.json'),
    );
    copyFileSync(
      path.join(repoRoot, 'public', 'models', 'hands', 'left.glb'),
      path.join(handsOutDir, 'left.glb'),
    );
    copyFileSync(
      path.join(repoRoot, 'public', 'models', 'hands', 'right.glb'),
      path.join(handsOutDir, 'right.glb'),
    );
  }

  const compressionRatio =
    totalRawScoreBytes > 0
      ? ((1 - totalCompressedScoreBytes / totalRawScoreBytes) * 100).toFixed(1)
      : '0.0';
  const elapsedMs = Date.now() - startedAt;

  console.log(
    `Exported PianoVis library (schema v2, edition=${edition}, version=${libraryVersion}) in ${elapsedMs}ms:\n` +
      `  database: ${path.basename(outPath)} (${dbSizeBytes} bytes, ${formatMB(dbSizeBytes)}, sha256=${dbSha256.slice(0, 12)}...)\n` +
      `  songs: ${songRows.length} (${JSON.stringify(categoryCounts)})\n` +
      `  sources: ${sourceRows.length} repos\n` +
      `  scores: ${scoreRows.length} (${formatMB(totalRawScoreBytes)} raw -> ${formatMB(totalCompressedScoreBytes)} deflate-raw, ${compressionRatio}% reduction)\n` +
      `  previews: ${previewRows.length} rows (${totalPreviewBytes} note bytes)\n` +
      `  i18n: ${i18nRows.length} rows (${ALL_I18N_LOCALES.join(', ')})` +
      (manifestPath ? `\n  manifest: ${path.basename(manifestPath)}` : '') +
      (aliasPath ? `\n  alias: ${path.relative(repoRoot, aliasPath)}` : '') +
      (!dbOnly
        ? `\n  assets copied: ${copiedAudio} Salamander MP3s, voice-bank.json, hand GLBs`
        : ''),
  );
}

main().catch((err) => {
  console.error('export_native_resources failed:', err);
  process.exit(1);
});
