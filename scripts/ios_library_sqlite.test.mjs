import assert from 'node:assert/strict';
import { execFile, execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { inflateRawSync } from 'node:zlib';

const execFileAsync = promisify(execFile);
import {
  CANONICAL_REPO_META,
  FORBIDDEN_PUBLIC_DOMAIN_REPOS,
  PUBLIC_DOMAIN_BEGINNER_EXTRA_IDS,
} from '../ios/scripts/piano_library_policy.mjs';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const exportScript = path.join(repoRoot, 'ios', 'scripts', 'export_native_resources.mjs');

const REQUIRED_TABLES = ['meta', 'packs', 'sources', 'songs', 'scores', 'previews', 'assets', 'song_i18n'];
const REQUIRED_META_KEYS = [
  'schema_version',
  'format',
  'edition',
  'pack_id',
  'pack_name_zh',
  'pack_name_en',
  'library_version',
  'compression',
  'song_count',
  'score_count',
  'preview_count',
  'content_digest',
  'i18n_locales',
  'i18n_row_count',
  'built_at',
];
const REQUIRED_EXPLICIT_INDEXES = [
  'idx_songs_sort_order',
  'idx_songs_category_rank',
  'idx_songs_difficulty_rank',
  'idx_songs_key_sharps',
  'idx_songs_duration',
  'idx_songs_bpm',
  'idx_songs_pack',
  'idx_songs_source_repo',
  'idx_songs_copyright',
  'idx_songs_content_hash',
  'idx_song_i18n_locale',
];

function parseCreditsPianoSources() {
  const tsx = readFileSync(path.join(repoRoot, 'src', 'components', 'CreditsSection.tsx'), 'utf8');
  const start = tsx.indexOf("docPath: 'SCORE_SOURCES.md'");
  assert.ok(start > 0, 'Piano group not found in CreditsSection.tsx');
  const end = tsx.indexOf("docPath: 'VIOLIN_SCORE_SOURCES.md'", start);
  assert.ok(end > start, 'Piano group terminator not found in CreditsSection.tsx');
  const slice = tsx.slice(start, end);
  const map = new Map();
  const re = /\{\s*name:\s*'([^']+)',\s*count:\s*(\d+)/g;
  let match;
  while ((match = re.exec(slice)) !== null) {
    map.set(match[1], Number(match[2]));
  }
  return map;
}

function runPythonJson(script, args = []) {
  const output = execFileSync('python3', ['-c', script, ...args], {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
  return JSON.parse(output);
}

function inspectDb(dbPath) {
  return runPythonJson(
    `
import hashlib, json, sqlite3, sys
conn = sqlite3.connect(sys.argv[1])
tables = sorted(r[0] for r in conn.execute("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'"))
indexes = sorted(r[0] for r in conn.execute("SELECT name FROM sqlite_master WHERE type='index' AND name NOT LIKE 'sqlite_%'"))
meta = dict(conn.execute("SELECT key, value FROM meta").fetchall())
packs = conn.execute("SELECT pack_id, edition, song_count, content_digest FROM packs ORDER BY pack_id").fetchall()
sources = dict(conn.execute("SELECT repo_name, song_count FROM sources").fetchall())
categories = dict(conn.execute("SELECT category, COUNT(*) FROM songs GROUP BY category").fetchall())
song_count = conn.execute("SELECT COUNT(*) FROM songs").fetchone()[0]
score_count = conn.execute("SELECT COUNT(*) FROM scores").fetchone()[0]
preview_count = conn.execute("SELECT COUNT(*) FROM previews").fetchone()[0]
asset_count = conn.execute("SELECT COUNT(*) FROM assets").fetchone()[0]
i18n_count = conn.execute("SELECT COUNT(*) FROM song_i18n").fetchone()[0]
i18n_by_locale = dict(conn.execute("SELECT locale, COUNT(*) FROM song_i18n GROUP BY locale").fetchall())
clair_ja = conn.execute("SELECT title, composer FROM song_i18n WHERE song_id = 'clair-de-lune' AND locale = 'ja'").fetchone()
quick_check = [r[0] for r in conn.execute("PRAGMA quick_check").fetchall()]
fk_errors = conn.execute("PRAGMA foreign_key_check").fetchall()
bad_previews = conn.execute("SELECT COUNT(*) FROM previews WHERE length(notes_blob) != note_count * 4").fetchone()[0]
hash_mismatch = conn.execute("""
    SELECT COUNT(*) FROM songs s
    JOIN scores sc ON s.id = sc.song_id
    WHERE s.content_hash != sc.content_hash
""").fetchone()[0]
order_rows = conn.execute("SELECT id, sort_order, popularity_rank, popularity_score, content_hash FROM songs ORDER BY sort_order ASC, id ASC").fetchall()
digest_rows = [
    [r[0], r[1], hashlib.sha256((r[2] or "").encode("utf-8")).hexdigest()]
    for r in conn.execute("SELECT id, content_hash, json_payload FROM songs ORDER BY id ASC").fetchall()
]
conn.close()
print(json.dumps({
    "tables": tables,
    "indexes": indexes,
    "meta": meta,
    "packs": packs,
    "sources": sources,
    "categories": categories,
    "song_count": song_count,
    "score_count": score_count,
    "preview_count": preview_count,
    "asset_count": asset_count,
    "i18n_count": i18n_count,
    "i18n_by_locale": i18n_by_locale,
    "clair_ja": list(clair_ja) if clair_ja else None,
    "quick_check": quick_check,
    "fk_errors": fk_errors,
    "bad_previews": bad_previews,
    "hash_mismatch": hash_mismatch,
    "order_rows": order_rows,
    "digest_rows": digest_rows,
}))
`,
    [dbPath],
  );
}

function sampleCheckScores(dbPath, sampleCount = 12) {
  const rows = runPythonJson(
    `
import base64, json, sqlite3, sys
conn = sqlite3.connect(sys.argv[1])
limit = int(sys.argv[2])
total = conn.execute("SELECT COUNT(*) FROM scores").fetchone()[0]
step = max(1, total // limit)
selected = conn.execute("""
    SELECT song_id, raw_size, content_hash, payload
    FROM scores
    ORDER BY song_id ASC
""").fetchall()[::step][:limit]
conn.close()
print(json.dumps([
    {"song_id": r[0], "raw_size": r[1], "content_hash": r[2], "payload_b64": base64.b64encode(r[3]).decode("ascii")}
    for r in selected
]))
`,
    [dbPath, String(sampleCount)],
  );

  assert.ok(rows.length > 0, 'Expected sampled scores');
  for (const row of rows) {
    const raw = inflateRawSync(Buffer.from(row.payload_b64, 'base64'));
    assert.equal(raw.length, row.raw_size, `raw_size mismatch for ${row.song_id}`);
    const digest = createHash('sha256').update(raw).digest('hex');
    assert.equal(digest, row.content_hash, `content_hash mismatch for ${row.song_id}`);
    const parsed = JSON.parse(raw.toString('utf8'));
    assert.equal(
      Object.prototype.hasOwnProperty.call(parsed, 'preview'),
      false,
      `score payload must not include preview key for ${row.song_id}`,
    );
    assert.ok(Array.isArray(parsed.notes) && parsed.notes.length > 0, `empty notes for ${row.song_id}`);
  }
}

function checkPerformanceEvents(dbPath) {
  const issues = runPythonJson(`
import json, pathlib, sqlite3, sys, zlib
conn = sqlite3.connect(sys.argv[1])
issues = []
for stem, payload, bpm in conn.execute("SELECT score_stem, payload, bpm FROM scores JOIN songs ON id=song_id"):
    source = json.loads((pathlib.Path(sys.argv[2]) / (stem + ".json")).read_bytes())
    score = json.loads(zlib.decompress(payload, -15))
    if score["notes"] != source["notes"]:
        issues.append([stem, "changed notes"])
    previous = -1
    for p in score.get("pedalEvents", []):
        start, end = p["startBeat"], p["endBeat"]
        if start <= previous or end <= start:
            issues.append([stem, "missing pedal lift", start])
        previous = end
        if (end - start) * 60 / bpm >= 20:
            keys = [n["midi"] for n in score["notes"] if start <= n["startBeat"] < end]
            if len(keys) >= 48 and len(set(keys)) >= 12 and len({k % 12 for k in keys}) >= 6:
                issues.append([stem, "unbroken dense pedal", start])
conn.close()
print(json.dumps(issues))
`, [dbPath, path.join(repoRoot, 'public/scores')]);
  assert.deepEqual(issues, []);
}

function mergeIntoTarget(targetDb, expansionDb) {
  return runPythonJson(
    `
import json, sqlite3, sys
target_path, incoming_path = sys.argv[1], sys.argv[2]
conn = sqlite3.connect(target_path, isolation_level=None)
conn.execute("PRAGMA foreign_keys = ON;")
conn.execute("ATTACH DATABASE ? AS incoming;", (incoming_path,))
conn.execute("BEGIN IMMEDIATE;")

added = 0
updated = 0
skipped = 0

rows = conn.execute("""
    SELECT i.id, i.content_hash, t.content_hash
    FROM incoming.songs i
    LEFT JOIN main.songs t ON t.id = i.id
""").fetchall()
for song_id, inc_hash, cur_hash in rows:
    if cur_hash is None:
        added += 1
    elif cur_hash == inc_hash:
        skipped += 1
    else:
        updated += 1

song_cols = [r[1] for r in conn.execute("PRAGMA main.table_info(songs)").fetchall()]
score_cols = [r[1] for r in conn.execute("PRAGMA main.table_info(scores)").fetchall()]
preview_cols = [r[1] for r in conn.execute("PRAGMA main.table_info(previews)").fetchall()]
pack_cols = [r[1] for r in conn.execute("PRAGMA main.table_info(packs)").fetchall()]
i18n_cols = [r[1] for r in conn.execute("PRAGMA main.table_info(song_i18n)").fetchall()]

def upsert_sql(table, cols):
    col_list = ", ".join(cols)
    return f"INSERT OR REPLACE INTO main.{table} ({col_list}) SELECT {col_list} FROM incoming.{table}"

conn.execute(upsert_sql("songs", song_cols))
conn.execute(upsert_sql("scores", score_cols))
conn.execute(upsert_sql("previews", preview_cols))
conn.execute(upsert_sql("packs", pack_cols))
conn.execute(upsert_sql("song_i18n", i18n_cols))

conn.execute("""
    INSERT INTO main.sources (repo_name, url, stars, license, song_count, snapshot_date)
    SELECT repo_name, url, stars, license, 0, snapshot_date FROM incoming.sources
    WHERE true
    ON CONFLICT(repo_name) DO UPDATE SET
        url = excluded.url,
        stars = excluded.stars,
        license = excluded.license,
        snapshot_date = excluded.snapshot_date
""")
conn.execute("""
    UPDATE main.sources SET song_count = (
        SELECT COUNT(*) FROM main.songs WHERE main.songs.source_repo = main.sources.repo_name
    )
""")
conn.execute("DELETE FROM main.sources WHERE song_count = 0")

total_songs = conn.execute("SELECT COUNT(*) FROM main.songs").fetchone()[0]
total_i18n = conn.execute("SELECT COUNT(*) FROM main.song_i18n").fetchone()[0]
conn.execute("UPDATE main.meta SET value = ? WHERE key = 'song_count'", (str(total_songs),))
conn.execute("UPDATE main.meta SET value = ? WHERE key = 'score_count'", (str(total_songs),))
conn.execute("UPDATE main.meta SET value = ? WHERE key = 'preview_count'", (str(total_songs),))
conn.execute("UPDATE main.meta SET value = ? WHERE key = 'i18n_row_count'", (str(total_i18n),))
conn.execute("COMMIT;")
conn.execute("DETACH DATABASE incoming;")

fk_errors = conn.execute("PRAGMA foreign_key_check;").fetchall()
quick_check = [r[0] for r in conn.execute("PRAGMA quick_check;").fetchall()]
order_rows = conn.execute("SELECT id, sort_order, popularity_rank, popularity_score, content_hash FROM songs ORDER BY sort_order ASC, id ASC").fetchall()
conn.close()
print(json.dumps({
    "added": added,
    "updated": updated,
    "skipped": skipped,
    "total_songs": total_songs,
    "total_i18n": total_i18n,
    "fk_errors": fk_errors,
    "quick_check": quick_check,
    "order_rows": order_rows,
}))
`,
    [targetDb, expansionDb],
  );
}

test('iOS SQLite Schema V2 export, source parity, and idempotent expansion merge', async () => {
  assert.equal(PUBLIC_DOMAIN_BEGINNER_EXTRA_IDS.size, 19);
  assert.equal(Object.keys(CANONICAL_REPO_META).length, 24);

  const tmpDir = mkdtempSync(path.join(os.tmpdir(), 'pianovis-sqlite-test-'));
  try {
    const pdDb = path.join(tmpDir, 'pd.sqlite');
    const pdManifest = path.join(tmpDir, 'pd-manifest.json');
    const fullDb = path.join(tmpDir, 'full.sqlite');
    const fullAlias = path.join(tmpDir, 'data.pianodb');
    const fullManifest = path.join(tmpDir, 'full-manifest.json');
    const expDb = path.join(tmpDir, 'expansion.sqlite');
    const expManifest = path.join(tmpDir, 'expansion-manifest.json');
    const mergedDb = path.join(tmpDir, 'merged.sqlite');

    await Promise.all([
      execFileAsync(
        'node',
        [exportScript, '--edition=public-domain', '--db-only', '--out', pdDb, '--manifest', pdManifest],
        { cwd: repoRoot, maxBuffer: 16 * 1024 * 1024 },
      ),
      execFileAsync(
        'node',
        [exportScript, '--edition=full', '--db-only', '--out', fullDb, '--manifest', fullManifest, '--alias', fullAlias],
        { cwd: repoRoot, maxBuffer: 16 * 1024 * 1024 },
      ),
      execFileAsync(
        'node',
        [exportScript, '--edition=expansion', '--db-only', '--out', expDb, '--manifest', expManifest],
        { cwd: repoRoot, maxBuffer: 16 * 1024 * 1024 },
      ),
    ]);

    // 1. Validate public-domain build (986 songs)
    const pd = inspectDb(pdDb);
    assert.deepEqual(pd.tables, [...REQUIRED_TABLES].sort());
    for (const key of REQUIRED_META_KEYS) {
      assert.ok(key in pd.meta, `Missing meta key ${key} in PD DB`);
    }
    for (const idx of REQUIRED_EXPLICIT_INDEXES) {
      assert.ok(pd.indexes.includes(idx), `Missing index ${idx} in PD DB`);
    }
    assert.equal(pd.meta.schema_version, '2');
    assert.equal(pd.meta.format, 'pianovis-library');
    assert.equal(pd.meta.edition, 'public-domain');
    assert.equal(pd.meta.pack_id, 'builtin-pd');
    assert.equal(pd.meta.compression, 'deflate-raw');
    assert.equal(pd.song_count, 1002);
    assert.equal(pd.score_count, 1002);
    assert.equal(pd.preview_count, 1002);
    assert.equal(pd.asset_count, 0);
    assert.equal(pd.meta.i18n_locales, 'zh-Hans,zh-Hant,en,ja,ko,fr,de,es');
    assert.equal(pd.meta.i18n_row_count, String(1002 * 6));
    assert.equal(pd.i18n_count, 1002 * 6);
    assert.deepEqual(pd.i18n_by_locale, {
      'zh-Hant': 1002,
      ja: 1002,
      ko: 1002,
      fr: 1002,
      de: 1002,
      es: 1002,
    });
    assert.ok(pd.clair_ja && pd.clair_ja[0].includes('月の光'), 'Expected ja title for clair-de-lune');
    assert.deepEqual(pd.categories, { beginner: 58, etude: 481, classical: 463 });
    assert.deepEqual(pd.quick_check, ['ok']);
    assert.deepEqual(pd.fk_errors, []);
    assert.equal(pd.bad_previews, 0);
    assert.equal(pd.hash_mismatch, 0);
    assert.equal(pd.sources['ypwhs/PianoVis'], 5);
    for (const forbidden of FORBIDDEN_PUBLIC_DOMAIN_REPOS) {
      assert.equal(
        forbidden in pd.sources,
        false,
        `Forbidden repo ${forbidden} must not appear in PD sources table`,
      );
    }
    sampleCheckScores(pdDb);

    // Verify manifest matches DB file
    const pdManifestJson = JSON.parse(readFileSync(pdManifest, 'utf8'));
    const pdBytes = readFileSync(pdDb);
    assert.equal(pdManifestJson.format, 'pianovis-library-manifest');
    assert.equal(pdManifestJson.schemaVersion, 2);
    assert.equal(pdManifestJson.edition, 'public-domain');
    assert.equal(pdManifestJson.songCount, 1002);
    assert.equal(pdManifestJson.byteSize, pdBytes.length);
    assert.equal(pdManifestJson.sha256, createHash('sha256').update(pdBytes).digest('hex'));
    assert.equal(pdManifestJson.url, 'pd.sqlite');

    // Verify content_digest over sorted id:content_hash:payload_hash lines (differs from legacy score-only digest)
    const pdDigestLines = pd.digest_rows.map((r) => `${r[0]}:${r[1]}:${r[2]}\n`).sort().join('');
    const pdLegacyDigestLines = pd.order_rows.map((r) => `${r[0]}:${r[4]}\n`).sort().join('');
    const pdExpectedDigest = createHash('sha256').update(pdDigestLines).digest('hex');
    const pdLegacyDigest = createHash('sha256').update(pdLegacyDigestLines).digest('hex');
    assert.equal(pd.meta.content_digest, pdExpectedDigest);
    assert.notEqual(pd.meta.content_digest, pdLegacyDigest);

    // 2. Validate full build (1,572 songs) & 0-delta parity with CreditsSection.tsx
    const full = inspectDb(fullDb);
    assert.deepEqual(full.tables, [...REQUIRED_TABLES].sort());
    for (const idx of REQUIRED_EXPLICIT_INDEXES) {
      assert.ok(full.indexes.includes(idx), `Missing index ${idx} in full DB`);
    }
    assert.equal(full.meta.edition, 'full');
    assert.equal(full.meta.pack_id, 'pianovis-full');
    assert.equal(full.meta.pack_name_zh, '曲库');
    assert.equal(full.meta.pack_name_en, 'Score Library');
    assert.equal(full.song_count, 1977);
    assert.equal(full.score_count, 1977);
    assert.equal(full.preview_count, 1977);
    assert.equal(full.asset_count, 0);
    assert.equal(full.i18n_count, 1977 * 6);
    assert.equal(full.meta.i18n_row_count, String(1977 * 6));

    const fullManifestJson = JSON.parse(readFileSync(fullManifest, 'utf8'));
    const fullBytes = readFileSync(fullDb);
    const aliasBytes = readFileSync(fullAlias);
    assert.equal(aliasBytes.subarray(0, 16).toString('ascii'), 'SQLite format 3\0');
    assert.equal(aliasBytes.length, fullBytes.length);
    assert.equal(
      createHash('sha256').update(aliasBytes).digest('hex'),
      createHash('sha256').update(fullBytes).digest('hex'),
    );
    assert.equal(fullManifestJson.format, 'pianovis-library-manifest');
    assert.equal(fullManifestJson.schemaVersion, 2);
    assert.equal(fullManifestJson.edition, 'full');
    assert.equal(fullManifestJson.packId, 'pianovis-full');
    assert.equal(fullManifestJson.packNameZh, '曲库');
    assert.equal(fullManifestJson.packNameEn, 'Score Library');
    assert.equal(fullManifestJson.songCount, 1977);
    assert.equal(fullManifestJson.byteSize, fullBytes.length);
    assert.equal(fullManifestJson.sha256, createHash('sha256').update(fullBytes).digest('hex'));
    assert.equal(fullManifestJson.url, 'full.sqlite');
    assert.deepEqual(full.categories, {
      beginner: 108,
      etude: 481,
      classical: 463,
      modern: 217,
      ost: 183,
      pop: 525,
    });
    assert.deepEqual(full.quick_check, ['ok']);
    assert.deepEqual(full.fk_errors, []);
    assert.equal(full.bad_previews, 0);
    assert.equal(full.hash_mismatch, 0);
    const fullDigestLines = full.digest_rows.map((r) => `${r[0]}:${r[1]}:${r[2]}\n`).sort().join('');
    assert.equal(full.meta.content_digest, createHash('sha256').update(fullDigestLines).digest('hex'));
    sampleCheckScores(fullDb);
    checkPerformanceEvents(fullDb);

    const creditsMap = parseCreditsPianoSources();
    assert.equal(creditsMap.size, 24, 'Expected 24 piano sources in CreditsSection.tsx');
    assert.equal(Object.keys(full.sources).length, 24, 'Expected 24 sources in full SQLite');
    for (const [repo, count] of creditsMap.entries()) {
      assert.equal(
        full.sources[repo],
        count,
        `Source count mismatch for ${repo}: sqlite=${full.sources[repo]} credits=${count}`,
      );
    }

    // 3. Validate expansion build (586 songs, disjoint from PD)
    const exp = inspectDb(expDb);
    assert.equal(exp.meta.edition, 'expansion');
    assert.equal(exp.meta.pack_id, 'pianovis-expansion');
    assert.equal(exp.song_count, 975);
    assert.equal(exp.score_count, 975);
    assert.equal(exp.preview_count, 975);
    assert.equal(exp.i18n_count, 975 * 6);
    assert.deepEqual(exp.categories, {
      beginner: 50,
      modern: 217,
      ost: 183,
      pop: 525,
    });
    assert.deepEqual(exp.quick_check, ['ok']);
    assert.deepEqual(exp.fk_errors, []);
    assert.equal(exp.bad_previews, 0);
    assert.equal(exp.hash_mismatch, 0);

    const pdIds = new Set(pd.order_rows.map((r) => r[0]));
    const expIds = new Set(exp.order_rows.map((r) => r[0]));
    for (const id of expIds) {
      assert.equal(pdIds.has(id), false, `Song ${id} must not exist in both PD and expansion`);
    }

    // 4. Merge expansion into a copy of PD and verify exact parity + idempotency
    execFileSync('cp', [pdDb, mergedDb]);
    const firstMerge = mergeIntoTarget(mergedDb, expDb);
    assert.equal(firstMerge.added, 975);
    assert.equal(firstMerge.updated, 0);
    assert.equal(firstMerge.skipped, 0);
    assert.equal(firstMerge.total_songs, 1977);
    assert.equal(firstMerge.total_i18n, 1977 * 6);
    assert.deepEqual(firstMerge.quick_check, ['ok']);
    assert.deepEqual(firstMerge.fk_errors, []);
    assert.deepEqual(firstMerge.order_rows, full.order_rows);

    const secondMerge = mergeIntoTarget(mergedDb, expDb);
    assert.equal(secondMerge.added, 0);
    assert.equal(secondMerge.updated, 0);
    assert.equal(secondMerge.skipped, 975);
    assert.equal(secondMerge.total_songs, 1977);
    assert.equal(secondMerge.total_i18n, 1977 * 6);
    assert.deepEqual(secondMerge.quick_check, ['ok']);
    assert.deepEqual(secondMerge.fk_errors, []);
  } finally {
    rmSync(tmpDir, { recursive: true, force: true });
  }
});
