import { common } from '@kit.AbilityKit';
import { relationalStore } from '@kit.ArkData';
import { fileIo, picker } from '@kit.CoreFileKit';
import { cryptoFramework } from '@kit.CryptoArchitectureKit';
import { util } from '@kit.ArkTS';
import { LibraryImportMode, LibraryImportResult, LibraryInfo } from '../model/PianoModels';
import { NativeZlib } from './NativeZlib';
import { BUILTIN_DB_FILE_NAME, EXTERNAL_DB_FILE_NAME, SongDatabase } from './SongDatabase';

const SQLITE_HEADER_TEXT: string = 'SQLite format 3\0';
const REQUIRED_CORE_TABLES: ReadonlyArray<string> = ['meta', 'packs', 'sources', 'songs', 'scores', 'previews'];
const ALL_CATEGORIES: ReadonlyArray<string> = ['beginner', 'etude', 'classical', 'modern', 'ost', 'pop'];

export const SUPPORTED_LIBRARY_EXTENSIONS: ReadonlyArray<string> = ['.pianodb', '.sqlite', '.db'];

interface ExistingSongMeta {
  id: string;
  slug: string;
  contentHash: string;
  jsonPayload: string;
}

interface MergeCounts {
  added: number;
  updated: number;
  skipped: number;
  total: number;
}

function bytesToHex(bytes: Uint8Array): string {
  const hexChars = '0123456789abcdef';
  let out = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    const b = bytes[i];
    out += hexChars.charAt((b >> 4) & 0x0F);
    out += hexChars.charAt(b & 0x0F);
  }
  return out;
}

async function computeSha256Hex(bytes: Uint8Array): Promise<string> {
  const md = cryptoFramework.createMd('SHA256');
  await md.update({ data: bytes });
  const digest = await md.digest();
  return bytesToHex(digest.data);
}

function removeFileAndSidecars(path: string): void {
  const targets: ReadonlyArray<string> = [path, `${path}-wal`, `${path}-shm`, `${path}-journal`];
  for (let i = 0; i < targets.length; i++) {
    try {
      fileIo.unlinkSync(targets[i]);
    } catch {
      // Ignore missing files.
    }
  }
}

function copyFileBytes(srcPath: string, dstPath: string): void {
  const srcFile = fileIo.openSync(srcPath, fileIo.OpenMode.READ_ONLY);
  const dstFile = fileIo.openSync(dstPath, fileIo.OpenMode.CREATE | fileIo.OpenMode.READ_WRITE | fileIo.OpenMode.TRUNC);
  try {
    const chunk = new ArrayBuffer(256 * 1024);
    while (true) {
      const readLen = fileIo.readSync(srcFile.fd, chunk);
      if (readLen <= 0) {
        break;
      }
      if (readLen === chunk.byteLength) {
        fileIo.writeSync(dstFile.fd, chunk);
      } else {
        fileIo.writeSync(dstFile.fd, chunk.slice(0, readLen));
      }
    }
    fileIo.fsyncSync(dstFile.fd);
  } finally {
    fileIo.closeSync(srcFile);
    fileIo.closeSync(dstFile);
  }
}

function readLeadingBytes(path: string, count: number): Uint8Array {
  const file = fileIo.openSync(path, fileIo.OpenMode.READ_ONLY);
  try {
    const buf = new ArrayBuffer(count);
    const readLen = fileIo.readSync(file.fd, buf);
    return new Uint8Array(buf, 0, Math.max(0, readLen));
  } finally {
    fileIo.closeSync(file);
  }
}

function sanitizeExportComponent(raw: string): string {
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/^[._-]+|[._-]+$/g, '');
  return cleaned.length > 0 ? cleaned : 'v1';
}

function rewriteSlugInJson(jsonPayload: string, slug: string): string {
  try {
    const parsed = JSON.parse(jsonPayload) as Record<string, Object | null>;
    if (parsed !== null && typeof parsed === 'object') {
      const updated = jsonPayload.replace(/"slug"\s*:\s*"[^"]*"/, `"slug":${JSON.stringify(slug)}`);
      return updated;
    }
  } catch {
    return jsonPayload;
  }
  return jsonPayload;
}

function resolveUniqueToken(
  preferred: string,
  songId: string,
  contentHash: string,
  ownerByToken: Map<string, string>
): string {
  const base = preferred.trim().length > 0 ? preferred.trim() : songId;
  const owner = ownerByToken.get(base);
  if (owner === undefined || owner === songId) {
    return base;
  }
  const suffix = contentHash.length >= 6 ? contentHash.slice(0, 6) : 'ext';
  let candidate = `${base}-${suffix}`;
  let counter = 2;
  while (true) {
    const existingOwner = ownerByToken.get(candidate);
    if (existingOwner === undefined || existingOwner === songId) {
      return candidate;
    }
    candidate = `${base}-${suffix}-${counter}`;
    counter++;
  }
}

export class LibraryManager {
  private static sharedInstance?: LibraryManager = undefined;

  static get shared(): LibraryManager {
    if (LibraryManager.sharedInstance === undefined) {
      LibraryManager.sharedInstance = new LibraryManager();
    }
    return LibraryManager.sharedInstance;
  }

  private async openRdbByFileName(
    context: common.Context,
    fileName: string,
    readOnly: boolean
  ): Promise<relationalStore.RdbStore> {
    const config: relationalStore.StoreConfig = {
      name: fileName,
      securityLevel: relationalStore.SecurityLevel.S1,
      encrypt: false,
      isReadOnly: readOnly
    };
    return await relationalStore.getRdbStore(context, config);
  }

  async validateLibraryFile(context: common.Context, filePath: string): Promise<LibraryInfo> {
    let fileSize = 0;
    try {
      const stat = fileIo.statSync(filePath);
      fileSize = stat.size;
    } catch {
      throw new Error('Library file does not exist.');
    }
    if (fileSize < 100) {
      throw new Error('File is too small to be a valid SQLite database.');
    }

    const headerBytes = readLeadingBytes(filePath, 16);
    if (headerBytes.byteLength < 16) {
      throw new Error('File header is truncated.');
    }
    for (let i = 0; i < 16; i++) {
      if (headerBytes[i] !== SQLITE_HEADER_TEXT.charCodeAt(i)) {
        throw new Error('File header is not a valid SQLite 3 database.');
      }
    }

    const rdbDir = `${context.databaseDir}/rdb`;
    try {
      fileIo.mkdirSync(rdbDir, true);
    } catch {
      // Directory already exists.
    }

    const stageName = `validate_${Date.now()}_${Math.floor(Math.random() * 100000)}.sqlite`;
    const stagePath = `${rdbDir}/${stageName}`;
    copyFileBytes(filePath, stagePath);
    let store: relationalStore.RdbStore | undefined = undefined;
    try {
      store = await this.openRdbByFileName(context, stageName, true);
      const qcRs = await store.querySql('PRAGMA quick_check;');
      let qcResult = '';
      try {
        if (qcRs.goToFirstRow()) {
          qcResult = qcRs.getString(0);
        }
      } finally {
        qcRs.close();
      }
      if (qcResult !== 'ok') {
        throw new Error(`SQLite integrity check failed: ${qcResult}`);
      }

      for (let i = 0; i < REQUIRED_CORE_TABLES.length; i++) {
        const exists = await SongDatabase.tableExists(store, REQUIRED_CORE_TABLES[i]);
        if (!exists) {
          throw new Error(`Missing required table '${REQUIRED_CORE_TABLES[i]}'.`);
        }
      }

      const format = await SongDatabase.queryMetaValue(store, 'format');
      const schemaVersion = await SongDatabase.queryMetaValue(store, 'schema_version');
      if (format !== 'pianovis-library' || schemaVersion !== '2') {
        throw new Error(`Unsupported library format=${format ?? 'nil'} schema_version=${schemaVersion ?? 'nil'}.`);
      }

      const songCount = await SongDatabase.queryScalarInt(store, 'SELECT COUNT(*) FROM songs;');
      const scoreCount = await SongDatabase.queryScalarInt(store, 'SELECT COUNT(*) FROM scores;');
      const previewCount = await SongDatabase.queryScalarInt(store, 'SELECT COUNT(*) FROM previews;');
      if (songCount <= 0 || scoreCount !== songCount || previewCount !== songCount) {
        throw new Error(`Row count mismatch (songs=${songCount}, scores=${scoreCount}, previews=${previewCount}).`);
      }

      // Sample-verify first score decompression against raw_size when native zlib is available.
      if (NativeZlib.isAvailable()) {
        const scoreRs = await store.querySql('SELECT raw_size, payload FROM scores LIMIT 1;');
        try {
          if (scoreRs.goToFirstRow()) {
            const rawSize = Number(scoreRs.getLong(0));
            const payload = scoreRs.getBlob(1);
            NativeZlib.inflateRaw(payload, rawSize);
          }
        } finally {
          scoreRs.close();
        }
      }

      return await SongDatabase.readLibraryInfoFromStore(store, filePath, true);
    } finally {
      if (store !== undefined) {
        try {
          await store.close();
        } catch {
          // Ignore close failure.
        }
      }
      removeFileAndSidecars(stagePath);
    }
  }

  async pickAndImportLibrary(
    context: common.Context,
    mode: LibraryImportMode = LibraryImportMode.Auto
  ): Promise<LibraryImportResult | undefined> {
    const docPicker = new picker.DocumentViewPicker(context);
    const selectOptions: picker.DocumentSelectOptions = {
      maxSelectNumber: 1,
      fileSuffixFilters: SUPPORTED_LIBRARY_EXTENSIONS.slice()
    };
    const uris = await docPicker.select(selectOptions);
    if (uris.length === 0) {
      return undefined;
    }
    return this.importFromUri(context, uris[0], mode);
  }

  async importFromUri(
    context: common.Context,
    uri: string,
    mode: LibraryImportMode = LibraryImportMode.Auto
  ): Promise<LibraryImportResult> {
    const rdbDir = `${context.databaseDir}/rdb`;
    try {
      fileIo.mkdirSync(rdbDir, true);
    } catch {
      // Directory already exists.
    }

    const tempPath = `${rdbDir}/import_src_${Date.now()}.sqlite`;
    const srcFile = fileIo.openSync(uri, fileIo.OpenMode.READ_ONLY);
    const dstFile = fileIo.openSync(tempPath, fileIo.OpenMode.CREATE | fileIo.OpenMode.READ_WRITE | fileIo.OpenMode.TRUNC);
    try {
      const buf = new ArrayBuffer(256 * 1024);
      while (true) {
        const readLen = fileIo.readSync(srcFile.fd, buf);
        if (readLen <= 0) {
          break;
        }
        fileIo.writeSync(dstFile.fd, readLen === buf.byteLength ? buf : buf.slice(0, readLen));
      }
      fileIo.fsyncSync(dstFile.fd);
    } finally {
      fileIo.closeSync(srcFile);
      fileIo.closeSync(dstFile);
    }

    try {
      return await this.importLocalFile(context, tempPath, mode);
    } finally {
      removeFileAndSidecars(tempPath);
    }
  }

  async importLocalFile(
    context: common.Context,
    sourcePath: string,
    mode: LibraryImportMode = LibraryImportMode.Auto
  ): Promise<LibraryImportResult> {
    SongDatabase.shared.attachContext(context);
    const incoming = await this.validateLibraryFile(context, sourcePath);
    const appliedMode: LibraryImportMode = (mode === LibraryImportMode.Replace
      || (mode === LibraryImportMode.Auto && incoming.edition === 'full'))
      ? LibraryImportMode.Replace
      : LibraryImportMode.Merge;

    const rdbDir = `${context.databaseDir}/rdb`;
    const activePath = `${rdbDir}/${EXTERNAL_DB_FILE_NAME}`;

    if (appliedMode === LibraryImportMode.Replace) {
      const stageName = `active_next_${Date.now()}.sqlite`;
      const stagePath = `${rdbDir}/${stageName}`;
      copyFileBytes(sourcePath, stagePath);
      removeFileAndSidecars(`${stagePath}-wal`);
      await this.ensureDeleteJournalMode(context, stageName);

      await SongDatabase.shared.closeStore();
      removeFileAndSidecars(activePath);
      fileIo.renameSync(stagePath, activePath);
      await SongDatabase.shared.reloadActiveDatabase();

      return {
        appliedMode: LibraryImportMode.Replace,
        packNameZh: incoming.nameZh,
        packNameEn: incoming.nameEn,
        addedCount: incoming.songCount,
        updatedCount: 0,
        skippedDuplicateCount: 0,
        totalSongCount: incoming.songCount
      };
    }

    // Merge mode: clone active external (or built-in) DB and merge incoming records with id + hash dedupe.
    let basePath = '';
    if (SongDatabase.isReadableNonEmptyFile(activePath)) {
      basePath = activePath;
    } else {
      await SongDatabase.shared.ensureBuiltInDatabaseCopied();
      basePath = `${rdbDir}/${BUILTIN_DB_FILE_NAME}`;
    }

    const workName = `merge_work_${Date.now()}.sqlite`;
    const workPath = `${rdbDir}/${workName}`;
    const incomingName = `merge_in_${Date.now()}.sqlite`;
    const incomingPath = `${rdbDir}/${incomingName}`;

    copyFileBytes(basePath, workPath);
    copyFileBytes(sourcePath, incomingPath);

    try {
      const counts = await this.performMerge(context, workName, incomingName);
      await this.ensureDeleteJournalMode(context, workName);
      await SongDatabase.shared.closeStore();
      removeFileAndSidecars(activePath);
      fileIo.renameSync(workPath, activePath);
      await SongDatabase.shared.reloadActiveDatabase();

      return {
        appliedMode: LibraryImportMode.Merge,
        packNameZh: incoming.nameZh,
        packNameEn: incoming.nameEn,
        addedCount: counts.added,
        updatedCount: counts.updated,
        skippedDuplicateCount: counts.skipped,
        totalSongCount: counts.total
      };
    } catch (err) {
      removeFileAndSidecars(workPath);
      throw new Error(`Library merge failed: ${String(err)}`);
    } finally {
      removeFileAndSidecars(incomingPath);
    }
  }

  private async performMerge(
    context: common.Context,
    workName: string,
    incomingName: string
  ): Promise<MergeCounts> {
    const workDb = await this.openRdbByFileName(context, workName, false);
    const inDb = await this.openRdbByFileName(context, incomingName, true);
    let added = 0;
    let updated = 0;
    let skipped = 0;

    try {
      const existingById = new Map<string, ExistingSongMeta>();
      const idByHash = new Map<string, string>();
      const idBySlug = new Map<string, string>();
      const existingRs = await workDb.querySql('SELECT id, slug, content_hash, json_payload FROM songs;');
      try {
        while (existingRs.goToNextRow()) {
          const id = existingRs.getString(0);
          const slug = existingRs.getString(1);
          const hash = existingRs.getString(2);
          const jsonPayload = existingRs.getString(3);
          existingById.set(id, { id, slug, contentHash: hash, jsonPayload });
          idBySlug.set(slug, id);
          if (hash.length > 0 && !idByHash.has(hash)) {
            idByHash.set(hash, id);
          }
        }
      } finally {
        existingRs.close();
      }

      const songIdByStem = new Map<string, string>();
      const stemRs = await workDb.querySql('SELECT song_id, score_stem FROM scores;');
      try {
        while (stemRs.goToNextRow()) {
          songIdByStem.set(stemRs.getString(1), stemRs.getString(0));
        }
      } finally {
        stemRs.close();
      }

      workDb.beginTransaction();
      const nowSec = Math.floor(Date.now() / 1000);

      const inSongsRs = await inDb.querySql(
        'SELECT s.id, s.slug, s.sort_order, s.category, s.title_zh, s.title_en, s.composer, ' +
        's.composer_en, s.artist_zh, s.difficulty, s.bpm, s.total_beats, s.duration_sec, ' +
        's.note_count, s.key_id, s.key_sharps, s.time_sig_num, s.time_sig_den, s.popularity_rank, ' +
        's.popularity_score, s.score_key, s.copyright_status, s.license, s.source_repo, s.pack_id, ' +
        's.content_hash, s.search_text, s.updated_at, s.json_payload, ' +
        'sc.score_stem, sc.compression, sc.raw_size, sc.content_hash, sc.payload, ' +
        'p.start_sec, p.end_sec, p.total_sec, p.beats_per_measure, p.start_beat, p.end_beat, ' +
        'p.pickup_beats, p.min_midi, p.max_midi, p.note_count, p.notes_blob, p.chords_json ' +
        'FROM songs s JOIN scores sc ON sc.song_id = s.id JOIN previews p ON p.song_id = s.id;'
      );

      try {
        while (inSongsRs.goToNextRow()) {
          const id = inSongsRs.getString(0);
          const slug = inSongsRs.getString(1);
          const sortOrder = Number(inSongsRs.getLong(2));
          const category = inSongsRs.getString(3);
          const titleZh = inSongsRs.getString(4);
          const titleEn = inSongsRs.getString(5);
          const composer = inSongsRs.getString(6);
          const composerEn = inSongsRs.getString(7);
          const artistZh = inSongsRs.getString(8);
          const difficulty = Number(inSongsRs.getLong(9));
          const bpm = inSongsRs.getDouble(10);
          const totalBeats = inSongsRs.getDouble(11);
          const durationSec = inSongsRs.getDouble(12);
          const noteCount = Number(inSongsRs.getLong(13));
          const keyId = inSongsRs.getString(14);
          const keySharps = Number(inSongsRs.getLong(15));
          const timeSigNum = Number(inSongsRs.getLong(16));
          const timeSigDen = Number(inSongsRs.getLong(17));
          const popularityRank = Number(inSongsRs.getLong(18));
          const popularityScore = Number(inSongsRs.getLong(19));
          const scoreKey = inSongsRs.getString(20);
          const copyrightStatus = inSongsRs.getString(21);
          const license = inSongsRs.getString(22);
          const sourceRepo = inSongsRs.getString(23);
          const packId = inSongsRs.getString(24);
          const contentHash = inSongsRs.getString(25);
          const searchText = inSongsRs.getString(26);
          const updatedAt = Number(inSongsRs.getLong(27)) || nowSec;
          const jsonPayload = inSongsRs.getString(28);

          const scoreStem = inSongsRs.getString(29);
          const scoreCompression = inSongsRs.getString(30);
          const scoreRawSize = Number(inSongsRs.getLong(31));
          const scoreContentHash = inSongsRs.getString(32);
          const scorePayload = inSongsRs.getBlob(33);

          const pStartSec = inSongsRs.getDouble(34);
          const pEndSec = inSongsRs.getDouble(35);
          const pTotalSec = inSongsRs.getDouble(36);
          const pBpm = inSongsRs.getDouble(37);
          const pStartBeat = inSongsRs.getDouble(38);
          const pEndBeat = inSongsRs.getDouble(39);
          const pPickup = inSongsRs.getDouble(40);
          const pMinMidi = Number(inSongsRs.getLong(41));
          const pMaxMidi = Number(inSongsRs.getLong(42));
          const pNoteCount = Number(inSongsRs.getLong(43));
          const pNotesBlob = inSongsRs.getBlob(44);
          const pChordsJson = inSongsRs.getString(45);

          const existing = existingById.get(id);
          if (existing !== undefined) {
            if (existing.contentHash === contentHash && existing.jsonPayload === jsonPayload) {
              skipped++;
              continue;
            }
          } else if (contentHash.length > 0 && idByHash.has(contentHash)) {
            skipped++;
            continue;
          }

          const resolvedSlug = resolveUniqueToken(slug, id, contentHash, idBySlug);
          const resolvedPayload = resolvedSlug === slug ? jsonPayload : rewriteSlugInJson(jsonPayload, resolvedSlug);
          const resolvedStem = resolveUniqueToken(scoreStem, id, contentHash, songIdByStem);

          if (existing !== undefined) {
            await workDb.executeSql(
              'UPDATE songs SET slug = ?, sort_order = ?, category = ?, title_zh = ?, title_en = ?, ' +
              'composer = ?, composer_en = ?, artist_zh = ?, difficulty = ?, bpm = ?, total_beats = ?, ' +
              'duration_sec = ?, note_count = ?, key_id = ?, key_sharps = ?, time_sig_num = ?, ' +
              'time_sig_den = ?, popularity_rank = ?, popularity_score = ?, score_key = ?, ' +
              'copyright_status = ?, license = ?, source_repo = ?, pack_id = ?, content_hash = ?, ' +
              'search_text = ?, updated_at = ?, json_payload = ? WHERE id = ?;',
              [
                resolvedSlug, sortOrder, category, titleZh, titleEn,
                composer, composerEn, artistZh, difficulty, bpm, totalBeats,
                durationSec, noteCount, keyId, keySharps, timeSigNum,
                timeSigDen, popularityRank, popularityScore, scoreKey,
                copyrightStatus, license, sourceRepo, packId, contentHash,
                searchText, updatedAt, resolvedPayload, id
              ]
            );
            updated++;
          } else {
            await workDb.executeSql(
              'INSERT INTO songs (id, slug, sort_order, category, title_zh, title_en, composer, ' +
              'composer_en, artist_zh, difficulty, bpm, total_beats, duration_sec, note_count, ' +
              'key_id, key_sharps, time_sig_num, time_sig_den, popularity_rank, popularity_score, ' +
              'score_key, copyright_status, license, source_repo, pack_id, content_hash, search_text, ' +
              'updated_at, json_payload) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?);',
              [
                id, resolvedSlug, sortOrder, category, titleZh, titleEn, composer,
                composerEn, artistZh, difficulty, bpm, totalBeats, durationSec, noteCount,
                keyId, keySharps, timeSigNum, timeSigDen, popularityRank, popularityScore,
                scoreKey, copyrightStatus, license, sourceRepo, packId, contentHash, searchText,
                updatedAt, resolvedPayload
              ]
            );
            added++;
          }

          await workDb.executeSql(
            'INSERT OR REPLACE INTO scores (song_id, score_stem, compression, raw_size, content_hash, payload) ' +
            'VALUES (?, ?, ?, ?, ?, ?);',
            [id, resolvedStem, scoreCompression, scoreRawSize, scoreContentHash, scorePayload]
          );

          await workDb.executeSql(
            'INSERT OR REPLACE INTO previews (song_id, start_sec, end_sec, total_sec, beats_per_measure, ' +
            'start_beat, end_beat, pickup_beats, min_midi, max_midi, note_count, notes_blob, chords_json) ' +
            'VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);',
            [
              id, pStartSec, pEndSec, pTotalSec, pBpm,
              pStartBeat, pEndBeat, pPickup, pMinMidi, pMaxMidi, pNoteCount, pNotesBlob, pChordsJson
            ]
          );

          existingById.set(id, { id, slug: resolvedSlug, contentHash, jsonPayload: resolvedPayload });
          idBySlug.set(resolvedSlug, id);
          if (contentHash.length > 0) {
            idByHash.set(contentHash, id);
          }
          songIdByStem.set(resolvedStem, id);
        }
      } finally {
        inSongsRs.close();
      }

      // Merge song_i18n records when present.
      if (await SongDatabase.tableExists(inDb, 'song_i18n') && await SongDatabase.tableExists(workDb, 'song_i18n')) {
        const i18nRs = await inDb.querySql(
          'SELECT song_id, locale, title, composer, catalog_opus, description, ' +
          'technique_focus_json, era_or_style, original_lang, detailed_intro, ' +
          'practice_tips_json, aliases_json FROM song_i18n;'
        );
        try {
          while (i18nRs.goToNextRow()) {
            const sId = i18nRs.getString(0);
            if (!existingById.has(sId)) {
              continue;
            }
            await workDb.executeSql(
              'INSERT OR REPLACE INTO song_i18n (song_id, locale, title, composer, catalog_opus, ' +
              'description, technique_focus_json, era_or_style, original_lang, detailed_intro, ' +
              'practice_tips_json, aliases_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);',
              [
                sId, i18nRs.getString(1), i18nRs.getString(2), i18nRs.getString(3),
                i18nRs.getString(4), i18nRs.getString(5), i18nRs.getString(6), i18nRs.getString(7),
                i18nRs.getString(8), i18nRs.getString(9), i18nRs.getString(10), i18nRs.getString(11)
              ]
            );
          }
        } finally {
          i18nRs.close();
        }
      }

      // Recompute canonical content_digest over sorted songs.
      const total = await SongDatabase.queryScalarInt(workDb, 'SELECT COUNT(*) FROM songs;');
      const digestParts: string[] = [];
      const digestRs = await workDb.querySql('SELECT id, content_hash, json_payload FROM songs ORDER BY id ASC;');
      try {
        const encoder = util.TextEncoder.create('utf-8');
        while (digestRs.goToNextRow()) {
          const id = digestRs.getString(0);
          const hash = digestRs.getString(1);
          const payloadBytes = encoder.encodeInto(digestRs.getString(2));
          const payloadSha = await computeSha256Hex(payloadBytes);
          digestParts.push(`${id}:${hash}:${payloadSha}`);
        }
      } finally {
        digestRs.close();
      }
      const encoder = util.TextEncoder.create('utf-8');
      const contentDigest = await computeSha256Hex(encoder.encodeInto(digestParts.join('\n')));

      const catSet = new Set<string>();
      const catRs = await workDb.querySql('SELECT DISTINCT category FROM songs;');
      try {
        while (catRs.goToNextRow()) {
          catSet.add(catRs.getString(0));
        }
      } finally {
        catRs.close();
      }
      let hasAllCategories = true;
      for (let i = 0; i < ALL_CATEGORIES.length; i++) {
        if (!catSet.has(ALL_CATEGORIES[i])) {
          hasAllCategories = false;
          break;
        }
      }
      const mergedEdition = hasAllCategories ? 'full' : 'merged';
      const metaEntries: ReadonlyArray<[string, string]> = [
        ['schema_version', '2'],
        ['format', 'pianovis-library'],
        ['edition', mergedEdition],
        ['pack_id', mergedEdition === 'full' ? 'pianovis-full' : 'pianovis-merged'],
        ['pack_name_zh', mergedEdition === 'full' ? '曲库' : '已合并曲库'],
        ['pack_name_en', mergedEdition === 'full' ? 'Score Library' : 'Merged Library'],
        ['song_count', String(total)],
        ['score_count', String(total)],
        ['preview_count', String(total)],
        ['content_digest', contentDigest],
        ['updated_at', new Date().toISOString()]
      ];
      for (let i = 0; i < metaEntries.length; i++) {
        await workDb.executeSql(
          'INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?);',
          [metaEntries[i][0], metaEntries[i][1]]
        );
      }

      workDb.commit();
      const counts: MergeCounts = { added, updated, skipped, total };
      return counts;
    } catch (err) {
      workDb.rollBack();
      throw new Error(String(err));
    } finally {
      await inDb.close();
      await workDb.close();
    }
  }

  private async ensureDeleteJournalMode(context: common.Context, fileName: string): Promise<void> {
    const db = await this.openRdbByFileName(context, fileName, false);
    try {
      await db.executeSql('PRAGMA journal_mode = DELETE;');
    } catch {
      // Ignore if database rejects pragma change.
    } finally {
      await db.close();
    }
  }

  async exportLibrary(context: common.Context): Promise<string | undefined> {
    SongDatabase.shared.attachContext(context);
    const info = await SongDatabase.shared.loadLibraryInfo();
    const sourcePath = SongDatabase.shared.getActiveDbPath();
    if (sourcePath.length === 0) {
      throw new Error('Active library database path is unavailable.');
    }

    const version = sanitizeExportComponent(info.version.length > 0 ? info.version : '1.0.0');
    const prefix = info.isExternalLibrary ? 'pianovis-library' : 'pianovis-builtin';
    const suggestedName = `${prefix}-${version}.pianodb`;

    const docPicker = new picker.DocumentViewPicker(context);
    const saveOptions: picker.DocumentSaveOptions = {
      newFileNames: [suggestedName]
    };
    const uris = await docPicker.save(saveOptions);
    if (uris.length === 0) {
      return undefined;
    }

    const targetUri = uris[0];
    const rdbDir = `${context.databaseDir}/rdb`;
    const copyName = `export_tmp_${Date.now()}.sqlite`;
    const copyPath = `${rdbDir}/${copyName}`;
    copyFileBytes(sourcePath, copyPath);
    try {
      await this.ensureDeleteJournalMode(context, copyName);
      const srcFile = fileIo.openSync(copyPath, fileIo.OpenMode.READ_ONLY);
      const dstFile = fileIo.openSync(targetUri, fileIo.OpenMode.CREATE | fileIo.OpenMode.READ_WRITE | fileIo.OpenMode.TRUNC);
      try {
        const buf = new ArrayBuffer(256 * 1024);
        while (true) {
          const readLen = fileIo.readSync(srcFile.fd, buf);
          if (readLen <= 0) {
            break;
          }
          fileIo.writeSync(dstFile.fd, readLen === buf.byteLength ? buf : buf.slice(0, readLen));
        }
        fileIo.fsyncSync(dstFile.fd);
      } finally {
        fileIo.closeSync(srcFile);
        fileIo.closeSync(dstFile);
      }
      return targetUri;
    } finally {
      removeFileAndSidecars(copyPath);
    }
  }

  async resetToBuiltInLibrary(context: common.Context): Promise<void> {
    SongDatabase.shared.attachContext(context);
    await SongDatabase.shared.closeStore();
    const extPath = `${context.databaseDir}/rdb/${EXTERNAL_DB_FILE_NAME}`;
    removeFileAndSidecars(extPath);
    await SongDatabase.shared.reloadActiveDatabase();
  }
}
