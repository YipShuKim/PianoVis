import { spawn } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
} from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { deflateRawSync } from 'node:zlib';
import { collectSongPreviews, packSongPreviews } from '../../scripts/pack_song_previews.mjs';

const require = createRequire(import.meta.url);
const esbuild = require('esbuild');

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(scriptDir, '../..');
const outDir = path.join(repoRoot, 'ios', 'PianoVis', 'Resources', 'NativeData');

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
    export { SONG_CATALOG } from './src/data/songCatalog.ts';
    export { SONGS } from './src/data/songs/index.ts';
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
            contents:
              'export async function fetchScoreJsonCached() { return null; }',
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
  const { writeFileSync } = await import('node:fs');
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

function encodeUInt32LE(value) {
  const buf = Buffer.allocUnsafe(4);
  buf.writeUInt32LE(value >>> 0, 0);
  return buf;
}

function encodeLengthPrefixedBytes(buf) {
  return Buffer.concat([encodeUInt32LE(buf.length), buf]);
}

function encodeLengthPrefixedString(str) {
  return encodeLengthPrefixedBytes(Buffer.from(String(str), 'utf8'));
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

def read_u32(stream):
    return struct.unpack("<I", read_exact(stream, 4))[0]

def read_bytes(stream):
    length = read_u32(stream)
    return read_exact(stream, length)

def read_str(stream):
    return read_bytes(stream).decode("utf-8")

def main():
    db_path = sys.argv[1]
    stream = sys.stdin.buffer

    conn = sqlite3.connect(db_path, isolation_level=None)
    conn.execute("PRAGMA page_size = 4096;")
    conn.execute("PRAGMA journal_mode = DELETE;")
    conn.execute("PRAGMA synchronous = OFF;")
    conn.execute("PRAGMA temp_store = MEMORY;")

    conn.execute("BEGIN;")
    conn.execute("""
        CREATE TABLE meta (
            key TEXT PRIMARY KEY NOT NULL,
            value TEXT NOT NULL
        );
    """)
    conn.execute("""
        CREATE TABLE songs (
            sort_order INTEGER NOT NULL,
            id TEXT PRIMARY KEY NOT NULL,
            slug TEXT NOT NULL,
            category TEXT NOT NULL,
            title TEXT NOT NULL,
            title_en TEXT NOT NULL,
            composer TEXT NOT NULL,
            difficulty INTEGER NOT NULL,
            popularity_rank INTEGER NOT NULL,
            score_key TEXT NOT NULL,
            json_payload TEXT NOT NULL
        );
    """)
    conn.execute("""
        CREATE TABLE scores (
            id TEXT PRIMARY KEY NOT NULL,
            score_stem TEXT NOT NULL,
            raw_size INTEGER NOT NULL,
            payload BLOB NOT NULL
        );
    """)
    conn.execute("""
        CREATE TABLE assets (
            key TEXT PRIMARY KEY NOT NULL,
            payload BLOB NOT NULL
        );
    """)

    meta_rows = []
    song_rows = []
    score_rows = []
    asset_rows = []

    while True:
        tag_byte = stream.read(1)
        if not tag_byte:
            break
        tag = tag_byte[0]
        if tag == 0:
            break
        elif tag == 1:
            key = read_str(stream)
            val = read_str(stream)
            meta_rows.append((key, val))
        elif tag == 2:
            sort_order = read_u32(stream)
            difficulty = read_u32(stream)
            popularity_rank = read_u32(stream)
            song_id = read_str(stream)
            slug = read_str(stream)
            category = read_str(stream)
            title = read_str(stream)
            title_en = read_str(stream)
            composer = read_str(stream)
            score_key = read_str(stream)
            json_payload = read_str(stream)
            song_rows.append((
                sort_order,
                song_id,
                slug,
                category,
                title,
                title_en,
                composer,
                difficulty,
                popularity_rank,
                score_key,
                json_payload,
            ))
        elif tag == 3:
            raw_size = read_u32(stream)
            score_id = read_str(stream)
            score_stem = read_str(stream)
            payload = read_bytes(stream)
            score_rows.append((score_id, score_stem, raw_size, sqlite3.Binary(payload)))
        elif tag == 4:
            key = read_str(stream)
            payload = read_bytes(stream)
            asset_rows.append((key, sqlite3.Binary(payload)))
        else:
            raise ValueError(f"Unknown frame tag: {tag}")

    conn.executemany("INSERT INTO meta (key, value) VALUES (?, ?);", meta_rows)
    conn.executemany("""
        INSERT INTO songs (
            sort_order, id, slug, category, title, title_en,
            composer, difficulty, popularity_rank, score_key, json_payload
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
    """, song_rows)
    conn.executemany("""
        INSERT INTO scores (id, score_stem, raw_size, payload)
        VALUES (?, ?, ?, ?);
    """, score_rows)
    conn.executemany("INSERT INTO assets (key, payload) VALUES (?, ?);", asset_rows)

    conn.execute("CREATE INDEX idx_songs_sort_order ON songs(sort_order);")
    conn.execute("CREATE INDEX idx_songs_category ON songs(category, popularity_rank);")
    conn.execute("CREATE INDEX idx_songs_slug ON songs(slug);")
    conn.execute("CREATE UNIQUE INDEX idx_scores_stem ON scores(score_stem);")
    conn.execute("COMMIT;")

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

async function packSQLiteDatabase({ dbPath, metaEntries, catalogEntries, scoreRows, assetRows }) {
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

  for (let idx = 0; idx < catalogEntries.length; idx += 1) {
    const item = catalogEntries[idx];
    const jsonPayload = JSON.stringify(item);
    await writeChunk(
      proc.stdin,
      Buffer.concat([
        Buffer.from([2]),
        encodeUInt32LE(idx),
        encodeUInt32LE(item.difficulty ?? 1),
        encodeUInt32LE(item.popularityRank ?? catalogEntries.length),
        encodeLengthPrefixedString(item.id),
        encodeLengthPrefixedString(item.slug ?? item.id),
        encodeLengthPrefixedString(item.category),
        encodeLengthPrefixedString(item.titleZh ?? ''),
        encodeLengthPrefixedString(item.titleEn ?? ''),
        encodeLengthPrefixedString(item.composer ?? ''),
        encodeLengthPrefixedString(scoreStemFromFile(item.scoreFile)),
        encodeLengthPrefixedString(jsonPayload),
      ]),
    );
  }

  for (const row of scoreRows) {
    await writeChunk(
      proc.stdin,
      Buffer.concat([
        Buffer.from([3]),
        encodeUInt32LE(row.rawSize),
        encodeLengthPrefixedString(row.id),
        encodeLengthPrefixedString(row.scoreStem),
        encodeLengthPrefixedBytes(row.payload),
      ]),
    );
  }

  for (const asset of assetRows) {
    await writeChunk(
      proc.stdin,
      Buffer.concat([
        Buffer.from([4]),
        encodeLengthPrefixedString(asset.key),
        encodeLengthPrefixedBytes(asset.payload),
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

async function main() {
  const startedAt = Date.now();
  const {
    SONG_CATALOG,
    SONGS,
    SONG_META_EN,
    getSongPopularity,
    extractDisplayArtist,
    formatComposerForLang,
    translateOriginalLangToEn,
  } = await loadTypeScriptDataModules();

  ensureDir(outDir);
  const publicScoresDir = path.join(repoRoot, 'public', 'scores');
  const salamanderOutDir = path.join(outDir, 'audio', 'salamander');
  const solfegeOutDir = path.join(outDir, 'audio', 'solfege');
  const handsOutDir = path.join(outDir, 'models', 'hands');

  ensureDir(salamanderOutDir);
  ensureDir(solfegeOutDir);
  ensureDir(handsOutDir);

  // 1. Compute deterministic 1-based popularityRank (1 = most popular)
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

  // 2. Build catalog entries and collect + compress all scores (public + built-in)
  const builtinById = new Map(SONGS.map((song) => [song.id, song]));
  const catalogEntries = [];
  const scoreRows = [];
  let diskScoresCount = 0;
  let builtinScoresCount = 0;
  let totalRawScoreBytes = 0;
  let totalCompressedScoreBytes = 0;

  for (const entry of SONG_CATALOG) {
    const enMeta = SONG_META_EN[entry.id];
    const scoreFile = normalizeScoreFile(entry);
    const scoreStem = scoreStemFromFile(scoreFile);
    const srcScorePath = path.join(publicScoresDir, path.basename(scoreFile));

    let rawJsonString;
    if (existsSync(srcScorePath)) {
      const parsed = JSON.parse(readFileSync(srcScorePath, 'utf8'));
      rawJsonString = JSON.stringify(parsed);
      diskScoresCount += 1;
    } else {
      const builtin = builtinById.get(entry.id);
      if (!builtin) {
        throw new Error(`Missing score file and built-in definition for song: ${entry.id}`);
      }
      const payload = {
        notes: builtin.notes,
        pedalEvents: builtin.pedalEvents ?? [],
        dynamics: builtin.dynamics ?? [],
        totalBeats: builtin.totalBeats,
        pickupBeats: builtin.pickupBeats ?? 0,
      };
      if (builtin.timeSignatureChanges && builtin.timeSignatureChanges.length > 0) {
        payload.timeSignatureChanges = builtin.timeSignatureChanges;
      }
      rawJsonString = JSON.stringify(payload);
      builtinScoresCount += 1;
    }

    const rawBuf = Buffer.from(rawJsonString, 'utf8');
    const compressedBuf = deflateRawSync(rawBuf, { level: 9 });
    totalRawScoreBytes += rawBuf.length;
    totalCompressedScoreBytes += compressedBuf.length;

    scoreRows.push({
      id: entry.id,
      scoreStem,
      rawSize: rawBuf.length,
      payload: compressedBuf,
    });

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

    catalogEntries.push({
      id: entry.id,
      slug: entry.slug ?? entry.id,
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
      noteCount: entry.noteCount,
      description: entry.description,
      descriptionEn: enMeta?.description ?? entry.description,
      techniqueFocus: entry.techniqueFocus ?? [],
      techniqueFocusEn: enMeta?.techniqueFocus ?? entry.techniqueFocus ?? [],
      accentColor: entry.accentColor,
      scoreFile,
      popularityRank: rankById.get(entry.id) ?? SONG_CATALOG.length,
      popularityScore: scoreById.get(entry.id) ?? 50,
      names,
      year: entry.year ?? enMeta?.year ?? null,
      eraOrStyle: entry.eraOrStyle ?? null,
      eraOrStyleEn: enMeta?.eraOrStyle ?? entry.eraOrStyle ?? null,
      detailedIntro: entry.detailedIntro ?? entry.description,
      detailedIntroEn:
        enMeta?.detailedIntro ??
        enMeta?.description ??
        entry.detailedIntro ??
        entry.description,
      practiceTips: entry.practiceTips ?? [],
      practiceTipsEn: enMeta?.practiceTips ?? entry.practiceTips ?? [],
    });
  }

  // 3. Pack PVSP v1 previews into binary buffer
  const previewCollection = collectSongPreviews();
  const previewPack = packSongPreviews(previewCollection.entries);

  // 4. Write single read-only SQLite database
  const dbPath = path.join(outDir, 'pianovis.sqlite');
  await packSQLiteDatabase({
    dbPath,
    metaEntries: [
      ['schema_version', '1'],
      ['compression', 'deflate-raw'],
      ['song_count', String(catalogEntries.length)],
      ['score_count', String(scoreRows.length)],
      ['preview_count', String(previewCollection.entries.length)],
    ],
    catalogEntries,
    scoreRows,
    assetRows: [
      {
        key: 'song_previews_v1',
        payload: previewPack,
      },
    ],
  });

  // 5. Remove legacy loose score/catalog/preview files from NativeData
  rmSync(path.join(outDir, 'scores'), { recursive: true, force: true });
  rmSync(path.join(outDir, 'catalog.json'), { force: true });
  rmSync(path.join(outDir, 'song-previews.v1.bin'), { force: true });

  // 6. Copy Salamander MP3s, Solfege voice-bank.json, and 3D hand GLBs
  const copiedAudio = copyDirectoryFiles(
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

  // 7. Verify category counts & report metrics
  const categoryCounts = {};
  for (const item of catalogEntries) {
    categoryCounts[item.category] = (categoryCounts[item.category] ?? 0) + 1;
  }

  const dbSizeBytes = statSync(dbPath).size;
  const compressionRatio = ((1 - totalCompressedScoreBytes / totalRawScoreBytes) * 100).toFixed(1);
  const elapsedMs = Date.now() - startedAt;

  console.log(
    `Exported NativeData in ${elapsedMs}ms:\n` +
      `  pianovis.sqlite: ${dbSizeBytes} bytes (${formatMB(dbSizeBytes)})\n` +
      `  songs table: ${catalogEntries.length} songs (${JSON.stringify(categoryCounts)})\n` +
      `  scores table: ${scoreRows.length} scores (${diskScoresCount} public + ${builtinScoresCount} built-in)\n` +
      `  score payload: ${formatMB(totalRawScoreBytes)} raw -> ${formatMB(totalCompressedScoreBytes)} deflate-raw (${compressionRatio}% reduction)\n` +
      `  assets['song_previews_v1']: ${previewCollection.entries.length} previews (${previewPack.length} bytes)\n` +
      `  audio/salamander/*.mp3: ${copiedAudio} files\n` +
      `  audio/solfege/voice-bank.json + models/hands/{left,right}.glb: OK`,
  );
}

main().catch((err) => {
  console.error('export_native_resources failed:', err);
  process.exit(1);
});
