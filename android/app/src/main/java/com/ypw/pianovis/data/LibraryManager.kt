package com.ypw.pianovis.data

import android.content.ContentResolver
import android.database.sqlite.SQLiteDatabase
import android.database.sqlite.SQLiteStatement
import android.net.Uri
import com.ypw.pianovis.model.LibraryInfo
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.security.MessageDigest
import java.time.Instant
import java.util.UUID

enum class LibraryImportMode(val rawValue: String) {
    AUTO("auto"),
    REPLACE("replace"),
    MERGE("merge"),
}

data class LibraryImportResult(
    val appliedMode: LibraryImportMode,
    val packNameZh: String,
    val packNameEn: String,
    val addedCount: Int,
    val updatedCount: Int,
    val skippedDuplicateCount: Int,
    val totalSongCount: Int,
)

sealed class LibraryManagerException(message: String) : Exception(message) {
    class InvalidFile(detail: String) : LibraryManagerException("Invalid library file: $detail")
    class UnsupportedSchema(detail: String) : LibraryManagerException("Unsupported library format: $detail")
    class SqliteFailed(detail: String) : LibraryManagerException("Library database error: $detail")
    class BaseDatabaseMissing : LibraryManagerException("Built-in library database is unavailable for merge.")
}

/**
 * Validates, imports, merges (deduping by id & content_hash with SHA-256 content_digest),
 * exports, and resets local PianoVis SQLite Schema V2 score libraries.
 * Never corrupts the active library on an invalid file. Exact parity with iOS `LibraryManager.swift`.
 */
class LibraryManager(private val database: SongDatabase) {
    private val operationLock = Any()

    // MARK: - Validation

    fun validateSQLiteLibrary(file: File): LibraryInfo {
        if (!file.exists()) throw LibraryManagerException.InvalidFile("File does not exist.")
        if (file.length() < 100L) throw LibraryManagerException.InvalidFile("File is too small to be a SQLite database.")

        val header = ByteArray(16)
        FileInputStream(file).use { input ->
            val read = input.read(header)
            if (read != 16 || !header.contentEquals(SQLITE_HEADER_BYTES)) {
                throw LibraryManagerException.InvalidFile("File header is not a valid SQLite 3 database.")
            }
        }

        val db = try {
            SQLiteDatabase.openDatabase(
                file.absolutePath,
                null,
                SQLiteDatabase.OPEN_READONLY or SQLiteDatabase.NO_LOCALIZED_COLLATORS,
            )
        } catch (e: Exception) {
            throw LibraryManagerException.InvalidFile(e.message ?: "Unable to open SQLite file.")
        }

        try {
            val check = querySingleText(db, "PRAGMA quick_check;")
            if (check != "ok") {
                throw LibraryManagerException.InvalidFile("SQLite integrity check failed: $check.")
            }
            for (table in REQUIRED_CORE_TABLES) {
                if (!SongDatabase.tableExists(db, table)) {
                    throw LibraryManagerException.UnsupportedSchema("Missing required table '$table'.")
                }
            }
            val format = SongDatabase.queryMetaValue(db, "format")
            val schemaVersion = SongDatabase.queryMetaValue(db, "schema_version")
            if (format != "pianovis-library" || schemaVersion != "2") {
                throw LibraryManagerException.UnsupportedSchema(
                    "Expected format=pianovis-library and schema_version=2 (got format=$format, schema_version=$schemaVersion)."
                )
            }
            val songCount = SongDatabase.queryScalarIntLocked(db, "SELECT COUNT(*) FROM songs;")
            val scoreCount = SongDatabase.queryScalarIntLocked(db, "SELECT COUNT(*) FROM scores;")
            val previewCount = SongDatabase.queryScalarIntLocked(db, "SELECT COUNT(*) FROM previews;")
            if (songCount <= 0 || scoreCount != songCount || previewCount != songCount) {
                throw LibraryManagerException.InvalidFile(
                    "Row count mismatch (songs=$songCount, scores=$scoreCount, previews=$previewCount)."
                )
            }
            sampleVerifyFirstSong(db)
        } finally {
            runCatching { db.close() }
        }

        return SongDatabase(file).use { tempDb -> tempDb.loadLibraryInfo() }
    }

    // MARK: - SAF URI Import / Export

    fun importFromUri(
        contentResolver: ContentResolver,
        uri: Uri,
        mode: LibraryImportMode = LibraryImportMode.AUTO,
        cacheDir: File = database.activeLibraryDirectory(),
    ): LibraryImportResult {
        cacheDir.mkdirs()
        val staged = File(cacheDir, "pianovis-open-${UUID.randomUUID()}.pianodb")
        return try {
            val input = contentResolver.openInputStream(uri)
                ?: throw LibraryManagerException.InvalidFile("Unable to open selected document.")
            input.use { src ->
                FileOutputStream(staged).use { dst -> src.copyTo(dst, bufferSize = 64 * 1024) }
            }
            importLocalFile(staged, mode = mode)
        } finally {
            removeDatabaseAndSidecars(staged)
        }
    }

    fun exportToUri(contentResolver: ContentResolver, uri: Uri): Long {
        val exportFile = prepareExportableSQLiteCopy()
        return try {
            val output = contentResolver.openOutputStream(uri, "wt")
                ?: throw LibraryManagerException.SqliteFailed("Unable to open destination URI for writing.")
            output.use { dst ->
                FileInputStream(exportFile).use { src -> src.copyTo(dst, bufferSize = 64 * 1024) }
            }
            exportFile.length()
        } finally {
            cleanupExportedSQLiteCopy(exportFile)
        }
    }

    // MARK: - Local Import / Merge / Reset / Export

    fun importLocalFile(
        file: File,
        mode: LibraryImportMode = LibraryImportMode.AUTO,
        sourceUrl: String? = null,
    ): LibraryImportResult = synchronized(operationLock) {
        val libraryDir = database.activeLibraryDirectory().apply { mkdirs() }
        val incoming = validateSQLiteLibrary(file)
        val appliedMode = if (mode == LibraryImportMode.REPLACE || (mode == LibraryImportMode.AUTO && incoming.edition == "full")) {
            LibraryImportMode.REPLACE
        } else {
            LibraryImportMode.MERGE
        }
        val activeFile = database.externalLibraryFile()
        val normalizedSource = sourceUrl?.trim()?.takeIf { it.isNotEmpty() }

        when (appliedMode) {
            LibraryImportMode.REPLACE -> {
                val staged = File(libraryDir, "active_library.sqlite.next-${UUID.randomUUID()}")
                try {
                    file.copyTo(staged, overwrite = true)
                    SongDatabase.removeSidecars(staged)
                    if (normalizedSource != null) {
                        updatePackSourceUrl(staged, incoming.packId, normalizedSource)
                    }
                    ensureDeleteJournalMode(staged)
                    atomicallyInstallDatabase(staged, activeFile)
                    database.reloadActiveDatabase()
                    LibraryImportResult(
                        appliedMode = LibraryImportMode.REPLACE,
                        packNameZh = incoming.nameZh,
                        packNameEn = incoming.nameEn,
                        addedCount = incoming.songCount,
                        updatedCount = 0,
                        skippedDuplicateCount = 0,
                        totalSongCount = incoming.songCount,
                    )
                } finally {
                    removeDatabaseAndSidecars(staged)
                }
            }
            LibraryImportMode.MERGE, LibraryImportMode.AUTO -> {
                val baseFile = when {
                    activeFile.exists() && runCatching { validateSQLiteLibrary(activeFile) }.isSuccess -> activeFile
                    else -> database.activeDatabaseFile()
                        ?.takeIf { runCatching { validateSQLiteLibrary(it) }.isSuccess }
                        ?: throw LibraryManagerException.BaseDatabaseMissing()
                }
                val mergeWork = File(libraryDir, "merge_work_${UUID.randomUUID()}.sqlite")
                val incomingStage = File(libraryDir, "incoming_stage_${UUID.randomUUID()}.sqlite")
                try {
                    baseFile.copyTo(mergeWork, overwrite = true)
                    SongDatabase.removeSidecars(mergeWork)
                    file.copyTo(incomingStage, overwrite = true)
                    SongDatabase.removeSidecars(incomingStage)

                    val counts = performMerge(mergeWork, incomingStage, normalizedSource)
                    ensureDeleteJournalMode(mergeWork)
                    atomicallyInstallDatabase(mergeWork, activeFile)
                    database.reloadActiveDatabase()

                    LibraryImportResult(
                        appliedMode = LibraryImportMode.MERGE,
                        packNameZh = incoming.nameZh,
                        packNameEn = incoming.nameEn,
                        addedCount = counts.added,
                        updatedCount = counts.updated,
                        skippedDuplicateCount = counts.skipped,
                        totalSongCount = counts.total,
                    )
                } finally {
                    removeDatabaseAndSidecars(mergeWork)
                    removeDatabaseAndSidecars(incomingStage)
                }
            }
        }
    }

    fun resetToBuiltInLibrary() = synchronized(operationLock) {
        removeDatabaseAndSidecars(database.externalLibraryFile())
        database.reloadActiveDatabase()
    }

    fun prepareExportableSQLiteCopy(): File = synchronized(operationLock) {
        val source = database.activeDatabaseFile() ?: throw LibraryManagerException.BaseDatabaseMissing()
        val info = database.loadLibraryInfo()
        val version = sanitizeExportComponent(info.version.ifEmpty { "1.0.0" })
        val prefix = if (info.isExternalLibrary) "pianovis-library" else "pianovis-builtin"
        val exportDir = File(database.activeLibraryDirectory(), "export-${UUID.randomUUID()}").apply { mkdirs() }
        val destination = File(exportDir, "$prefix-$version.pianodb")
        try {
            source.copyTo(destination, overwrite = true)
            ensureDeleteJournalMode(destination)
            SongDatabase.removeSidecars(destination)
            validateSQLiteLibrary(destination)
            destination
        } catch (e: Exception) {
            exportDir.deleteRecursively()
            throw e
        }
    }

    fun cleanupExportedSQLiteCopy(file: File) {
        val parent = file.parentFile
        if (parent != null && parent.name.startsWith("export-")) {
            parent.deleteRecursively()
        } else {
            removeDatabaseAndSidecars(file)
        }
    }

    // MARK: - Merge Engine

    private data class ExistingSongRow(val id: String, val slug: String, val contentHash: String, val jsonPayload: String)
    private data class MergeCounts(val added: Int, val updated: Int, val skipped: Int, val total: Int)

    private data class IncomingSongPackage(
        val id: String, val slug: String, val sortOrder: Long, val category: String,
        val titleZh: String, val titleEn: String, val composer: String, val composerEn: String, val artistZh: String,
        val difficulty: Long, val bpm: Double, val totalBeats: Double, val durationSec: Double, val noteCount: Long,
        val keyId: String, val keySharps: Long, val timeSigNum: Long, val timeSigDen: Long,
        val popularityRank: Long, val popularityScore: Long, val scoreKey: String,
        val copyrightStatus: String, val license: String, val sourceRepo: String, val packId: String,
        val contentHash: String, val searchText: String, val updatedAt: Long, val jsonPayload: String,
        val scoreStem: String, val scoreCompression: String, val scoreRawSize: Long, val scoreContentHash: String,
        val scorePayload: ByteArray,
        val previewStartSec: Double, val previewEndSec: Double, val previewTotalSec: Double,
        val previewBeatsPerMeasure: Double, val previewStartBeat: Double, val previewEndBeat: Double,
        val previewPickupBeats: Double, val previewMinMidi: Long, val previewMaxMidi: Long,
        val previewNoteCount: Long, val previewNotesBlob: ByteArray, val previewChordsJson: String,
    )

    private fun performMerge(workFile: File, incomingFile: File, sourceUrl: String?): MergeCounts {
        val db = SQLiteDatabase.openDatabase(
            workFile.absolutePath,
            null,
            SQLiteDatabase.OPEN_READWRITE or SQLiteDatabase.NO_LOCALIZED_COLLATORS,
        )
        var attached = false
        var inTx = false
        try {
            db.execSQL("PRAGMA foreign_keys = ON;")
            db.execSQL("ATTACH DATABASE ? AS incoming;", arrayOf(incomingFile.absolutePath))
            attached = true

            db.beginTransaction()
            inTx = true

            val existingById = loadExistingSongs(db)
            val idByHash = HashMap<String, String>(existingById.size)
            val idBySlug = HashMap<String, String>(existingById.size)
            for (row in existingById.values) {
                if (row.contentHash.isNotEmpty() && !idByHash.containsKey(row.contentHash)) {
                    idByHash[row.contentHash] = row.id
                }
                idBySlug[row.slug] = row.id
            }
            val songIdByStem = loadExistingScoreStems(db)
            val incomingPackages = readIncomingPackages(db)

            val insertSong = db.compileStatement(
                """
                INSERT INTO main.songs (
                    id, slug, sort_order, category, title_zh, title_en, composer, composer_en, artist_zh,
                    difficulty, bpm, total_beats, duration_sec, note_count, key_id, key_sharps,
                    time_sig_num, time_sig_den, popularity_rank, popularity_score, score_key,
                    copyright_status, license, source_repo, pack_id, content_hash, search_text,
                    updated_at, json_payload
                ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?);
                """.trimIndent()
            )
            val updateSong = db.compileStatement(
                """
                UPDATE main.songs SET
                    slug=?, sort_order=?, category=?, title_zh=?, title_en=?,
                    composer=?, composer_en=?, artist_zh=?, difficulty=?, bpm=?,
                    total_beats=?, duration_sec=?, note_count=?, key_id=?, key_sharps=?,
                    time_sig_num=?, time_sig_den=?, popularity_rank=?, popularity_score=?,
                    score_key=?, copyright_status=?, license=?, source_repo=?,
                    pack_id=?, content_hash=?, search_text=?, updated_at=?, json_payload=?
                WHERE id=?;
                """.trimIndent()
            )
            val upsertScore = db.compileStatement(
                """
                INSERT INTO main.scores (song_id, score_stem, compression, raw_size, content_hash, payload)
                VALUES (?,?,?,?,?,?)
                ON CONFLICT(song_id) DO UPDATE SET
                    score_stem=excluded.score_stem, compression=excluded.compression,
                    raw_size=excluded.raw_size, content_hash=excluded.content_hash, payload=excluded.payload;
                """.trimIndent()
            )
            val upsertPreview = db.compileStatement(
                """
                INSERT INTO main.previews (
                    song_id, start_sec, end_sec, total_sec, beats_per_measure, start_beat,
                    end_beat, pickup_beats, min_midi, max_midi, note_count, notes_blob, chords_json
                ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)
                ON CONFLICT(song_id) DO UPDATE SET
                    start_sec=excluded.start_sec, end_sec=excluded.end_sec, total_sec=excluded.total_sec,
                    beats_per_measure=excluded.beats_per_measure, start_beat=excluded.start_beat,
                    end_beat=excluded.end_beat, pickup_beats=excluded.pickup_beats, min_midi=excluded.min_midi,
                    max_midi=excluded.max_midi, note_count=excluded.note_count,
                    notes_blob=excluded.notes_blob, chords_json=excluded.chords_json;
                """.trimIndent()
            )

            var added = 0
            var updated = 0
            var skipped = 0
            val nowUnix = System.currentTimeMillis() / 1000L

            for (pkg in incomingPackages) {
                val existing = existingById[pkg.id]
                if (existing != null) {
                    if (existing.contentHash == pkg.contentHash && existing.jsonPayload == pkg.jsonPayload) {
                        skipped++
                        continue
                    }
                    val resolvedSlug = resolveUniqueSlug(pkg.slug, pkg.id, pkg.contentHash, idBySlug)
                    val resolvedPayload = if (resolvedSlug == pkg.slug) pkg.jsonPayload else JsonCodec.rewriteSlugField(pkg.jsonPayload, resolvedSlug)
                    val resolvedStem = resolveUniqueStem(pkg.scoreStem, pkg.id, pkg.contentHash, songIdByStem)
                    bindUpdateSong(updateSong, pkg, resolvedSlug, resolvedPayload, if (pkg.updatedAt > 0) pkg.updatedAt else nowUnix)
                    updateSong.executeUpdateDelete()
                    bindScore(upsertScore, pkg, resolvedStem)
                    upsertScore.execute()
                    bindPreview(upsertPreview, pkg)
                    upsertPreview.execute()

                    if (existing.slug != resolvedSlug) idBySlug.remove(existing.slug)
                    if (existing.contentHash.isNotEmpty() && idByHash[existing.contentHash] == pkg.id) idByHash.remove(existing.contentHash)
                    existingById[pkg.id] = ExistingSongRow(pkg.id, resolvedSlug, pkg.contentHash, resolvedPayload)
                    idBySlug[resolvedSlug] = pkg.id
                    if (pkg.contentHash.isNotEmpty()) idByHash[pkg.contentHash] = pkg.id
                    songIdByStem[resolvedStem] = pkg.id
                    updated++
                } else {
                    if (pkg.contentHash.isNotEmpty() && idByHash.containsKey(pkg.contentHash)) {
                        skipped++
                        continue
                    }
                    val resolvedSlug = resolveUniqueSlug(pkg.slug, pkg.id, pkg.contentHash, idBySlug)
                    val resolvedPayload = if (resolvedSlug == pkg.slug) pkg.jsonPayload else JsonCodec.rewriteSlugField(pkg.jsonPayload, resolvedSlug)
                    val resolvedStem = resolveUniqueStem(pkg.scoreStem, pkg.id, pkg.contentHash, songIdByStem)
                    bindInsertSong(insertSong, pkg, resolvedSlug, resolvedPayload, if (pkg.updatedAt > 0) pkg.updatedAt else nowUnix)
                    insertSong.executeInsert()
                    bindScore(upsertScore, pkg, resolvedStem)
                    upsertScore.execute()
                    bindPreview(upsertPreview, pkg)
                    upsertPreview.execute()

                    existingById[pkg.id] = ExistingSongRow(pkg.id, resolvedSlug, pkg.contentHash, resolvedPayload)
                    idBySlug[resolvedSlug] = pkg.id
                    if (pkg.contentHash.isNotEmpty()) idByHash[pkg.contentHash] = pkg.id
                    songIdByStem[resolvedStem] = pkg.id
                    added++
                }
            }

            // Merge packs
            db.rawQuery("SELECT pack_id, edition, name_zh, name_en, version, source_url, song_count, content_digest FROM incoming.packs;", null).use { c ->
                val stmt = db.compileStatement(
                    """
                    INSERT INTO main.packs (pack_id, edition, name_zh, name_en, version, source_url, song_count, content_digest, installed_at)
                    VALUES (?,?,?,?,?,?,?,?,?)
                    ON CONFLICT(pack_id) DO UPDATE SET
                        edition=excluded.edition, name_zh=excluded.name_zh, name_en=excluded.name_en,
                        version=excluded.version, source_url=COALESCE(excluded.source_url, main.packs.source_url),
                        song_count=excluded.song_count, content_digest=excluded.content_digest, installed_at=excluded.installed_at;
                    """.trimIndent()
                )
                while (c.moveToNext()) {
                    stmt.clearBindings()
                    stmt.bindString(1, c.getString(0) ?: continue)
                    stmt.bindString(2, c.getString(1) ?: "expansion")
                    stmt.bindString(3, c.getString(2) ?: "")
                    stmt.bindString(4, c.getString(3) ?: "")
                    stmt.bindString(5, c.getString(4) ?: "1")
                    val src = sourceUrl ?: c.getString(5)?.takeIf { it.isNotBlank() }
                    if (src != null) stmt.bindString(6, src) else stmt.bindNull(6)
                    stmt.bindLong(7, c.getLong(6))
                    stmt.bindString(8, c.getString(7) ?: "")
                    stmt.bindLong(9, nowUnix)
                    stmt.execute()
                }
            }

            // Merge sources & recompute exact song counts
            db.rawQuery("SELECT repo_name, url, stars, license, snapshot_date FROM incoming.sources;", null).use { c ->
                val stmt = db.compileStatement(
                    """
                    INSERT INTO main.sources (repo_name, url, stars, license, song_count, snapshot_date)
                    VALUES (?,?,?,?,0,?)
                    ON CONFLICT(repo_name) DO UPDATE SET
                        url=COALESCE(NULLIF(excluded.url, ''), main.sources.url),
                        stars=COALESCE(excluded.stars, main.sources.stars),
                        license=CASE WHEN excluded.license != '' THEN excluded.license ELSE main.sources.license END,
                        snapshot_date=CASE WHEN excluded.snapshot_date != '' THEN excluded.snapshot_date ELSE main.sources.snapshot_date END;
                    """.trimIndent()
                )
                while (c.moveToNext()) {
                    val repo = c.getString(0)?.takeIf { it.isNotBlank() } ?: continue
                    stmt.clearBindings()
                    stmt.bindString(1, repo)
                    val url = c.getString(1)?.takeIf { it.isNotBlank() }
                    if (url != null) stmt.bindString(2, url) else stmt.bindNull(2)
                    if (!c.isNull(2)) stmt.bindLong(3, c.getLong(2)) else stmt.bindNull(3)
                    stmt.bindString(4, c.getString(3) ?: "")
                    stmt.bindString(5, c.getString(4) ?: "")
                    stmt.execute()
                }
            }
            recomputeSourceCounts(db)

            // Merge localized song_i18n rows when present
            if (SongDatabase.tableExists(db, "song_i18n", schema = "incoming")) {
                db.execSQL(
                    """
                    CREATE TABLE IF NOT EXISTS main.song_i18n (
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
                    """.trimIndent()
                )
                db.execSQL("CREATE INDEX IF NOT EXISTS main.idx_song_i18n_locale ON song_i18n(locale, song_id);")
                db.execSQL(
                    """
                    INSERT INTO main.song_i18n (
                        song_id, locale, title, composer, catalog_opus, description,
                        technique_focus_json, era_or_style, original_lang,
                        detailed_intro, practice_tips_json, aliases_json
                    )
                    SELECT
                        i.song_id, i.locale, i.title, i.composer, i.catalog_opus, i.description,
                        i.technique_focus_json, i.era_or_style, i.original_lang,
                        i.detailed_intro, i.practice_tips_json, i.aliases_json
                    FROM incoming.song_i18n i
                    JOIN main.songs s ON s.id = i.song_id
                    WHERE true
                    ON CONFLICT(song_id, locale) DO UPDATE SET
                        title=excluded.title, composer=excluded.composer, catalog_opus=excluded.catalog_opus,
                        description=excluded.description, technique_focus_json=excluded.technique_focus_json,
                        era_or_style=excluded.era_or_style, original_lang=excluded.original_lang,
                        detailed_intro=excluded.detailed_intro, practice_tips_json=excluded.practice_tips_json,
                        aliases_json=excluded.aliases_json;
                    """.trimIndent()
                )
            }

            val finalSongCount = SongDatabase.queryScalarIntLocked(db, "SELECT COUNT(*) FROM main.songs;")
            val finalScoreCount = SongDatabase.queryScalarIntLocked(db, "SELECT COUNT(*) FROM main.scores;")
            val finalPreviewCount = SongDatabase.queryScalarIntLocked(db, "SELECT COUNT(*) FROM main.previews;")
            val finalI18nCount = if (SongDatabase.tableExists(db, "song_i18n")) {
                SongDatabase.queryScalarIntLocked(db, "SELECT COUNT(*) FROM main.song_i18n;")
            } else 0
            val cats = readDistinctCategories(db)
            val mergedEdition = if (ALL_CATEGORIES.all { it in cats }) "full" else "merged"
            val digest = computeContentDigest(db)
            val metaUpdates = mutableListOf(
                "schema_version" to "2",
                "format" to "pianovis-library",
                "edition" to mergedEdition,
                "pack_id" to if (mergedEdition == "full") "pianovis-full" else "pianovis-merged",
                "pack_name_zh" to if (mergedEdition == "full") "曲库" else "已合并曲库",
                "pack_name_en" to if (mergedEdition == "full") "Score Library" else "Merged Library",
                "song_count" to finalSongCount.toString(),
                "score_count" to finalScoreCount.toString(),
                "preview_count" to finalPreviewCount.toString(),
                "content_digest" to digest,
                "updated_at" to Instant.now().toString(),
            )
            if (finalI18nCount > 0) {
                metaUpdates.add("i18n_locales" to "zh-Hans,zh-Hant,en,ja,ko,fr,de,es")
                metaUpdates.add("i18n_row_count" to finalI18nCount.toString())
            }
            upsertMeta(db, metaUpdates)

            db.setTransactionSuccessful()
            db.endTransaction()
            inTx = false

            db.execSQL("DETACH DATABASE incoming;")
            attached = false

            val check = querySingleText(db, "PRAGMA quick_check;")
            if (check != "ok") {
                throw LibraryManagerException.SqliteFailed("Post-merge integrity check failed: $check.")
            }
            db.execSQL("PRAGMA journal_mode = DELETE;")
            return MergeCounts(added, updated, skipped, finalSongCount)
        } finally {
            if (inTx) runCatching { db.endTransaction() }
            if (attached) runCatching { db.execSQL("DETACH DATABASE incoming;") }
            runCatching { db.close() }
        }
    }

    private fun sampleVerifyFirstSong(db: SQLiteDatabase) {
        var songId: String? = null
        var jsonText: String? = null
        db.rawQuery("SELECT id, json_payload FROM songs ORDER BY sort_order ASC, id ASC LIMIT 1;", null).use { c ->
            if (c.moveToFirst()) {
                songId = c.getString(0)
                jsonText = c.getString(1)
            }
        }
        val id = songId ?: throw LibraryManagerException.InvalidFile("Unable to read sample song row.")
        val json = jsonText ?: throw LibraryManagerException.InvalidFile("Unable to read sample song JSON.")
        JsonCodec.decodeSongCatalogEntry(json)
            ?: throw LibraryManagerException.InvalidFile("Sample song catalog JSON failed to decode.")

        var rawSize = 0
        var compressed = ByteArray(0)
        var hasScore = false
        db.rawQuery("SELECT raw_size, payload FROM scores WHERE song_id = ? LIMIT 1;", arrayOf(id)).use { c ->
            if (c.moveToFirst()) {
                hasScore = true
                rawSize = c.getInt(0)
                compressed = c.getBlob(1) ?: ByteArray(0)
            }
        }
        if (!hasScore) throw LibraryManagerException.InvalidFile("Missing score row for sample song '$id'.")
        val decompressed = try {
            SongDatabase.decompressRawDeflate(compressed, rawSize)
        } catch (e: Exception) {
            throw LibraryManagerException.InvalidFile(e.message ?: "Score decompression failed.")
        }
        val decodedScore = JsonCodec.decodeSongScore(String(decompressed, Charsets.UTF_8))
        if (decodedScore == null || decodedScore.notes.isEmpty()) {
            throw LibraryManagerException.InvalidFile("Sample score for '$id' has no notes.")
        }

        var noteCount = 0
        var blob = ByteArray(0)
        var chordsJson = "[]"
        var hasPreview = false
        db.rawQuery("SELECT note_count, notes_blob, chords_json FROM previews WHERE song_id = ? LIMIT 1;", arrayOf(id)).use { c ->
            if (c.moveToFirst()) {
                hasPreview = true
                noteCount = c.getInt(0)
                blob = c.getBlob(1) ?: ByteArray(0)
                chordsJson = c.getString(2) ?: "[]"
            }
        }
        if (!hasPreview) throw LibraryManagerException.InvalidFile("Missing preview row for sample song '$id'.")
        val previewNotes = SongPreviewPack.decodePlanarNotes(blob, noteCount)
        if (previewNotes.isEmpty()) throw LibraryManagerException.InvalidFile("Sample preview for '$id' has no notes.")
        SongPreviewPack.decodeChordsJSON(chordsJson)
    }

    private fun loadExistingSongs(db: SQLiteDatabase): HashMap<String, ExistingSongRow> {
        val map = HashMap<String, ExistingSongRow>()
        db.rawQuery("SELECT id, slug, content_hash, json_payload FROM main.songs;", null).use { c ->
            while (c.moveToNext()) {
                val id = c.getString(0) ?: continue
                map[id] = ExistingSongRow(id, c.getString(1) ?: id, c.getString(2) ?: "", c.getString(3) ?: "")
            }
        }
        return map
    }

    private fun loadExistingScoreStems(db: SQLiteDatabase): HashMap<String, String> {
        val map = HashMap<String, String>()
        db.rawQuery("SELECT score_stem, song_id FROM main.scores;", null).use { c ->
            while (c.moveToNext()) {
                val stem = c.getString(0) ?: continue
                val id = c.getString(1) ?: continue
                map[stem] = id
            }
        }
        return map
    }

    private fun readIncomingPackages(db: SQLiteDatabase): List<IncomingSongPackage> {
        val sql = """
            SELECT
                s.id, s.slug, s.sort_order, s.category, s.title_zh, s.title_en,
                s.composer, s.composer_en, s.artist_zh, s.difficulty, s.bpm,
                s.total_beats, s.duration_sec, s.note_count, s.key_id, s.key_sharps,
                s.time_sig_num, s.time_sig_den, s.popularity_rank, s.popularity_score,
                s.score_key, s.copyright_status, s.license, s.source_repo, s.pack_id,
                s.content_hash, s.search_text, s.updated_at, s.json_payload,
                sc.score_stem, sc.compression, sc.raw_size, sc.content_hash, sc.payload,
                p.start_sec, p.end_sec, p.total_sec, p.beats_per_measure, p.start_beat,
                p.end_beat, p.pickup_beats, p.min_midi, p.max_midi, p.note_count,
                p.notes_blob, p.chords_json
            FROM incoming.songs s
            JOIN incoming.scores sc ON sc.song_id = s.id
            JOIN incoming.previews p ON p.song_id = s.id
            ORDER BY s.sort_order ASC, s.id ASC;
        """.trimIndent()
        val list = mutableListOf<IncomingSongPackage>()
        db.rawQuery(sql, null).use { c ->
            while (c.moveToNext()) {
                val id = c.getString(0) ?: continue
                list.add(
                    IncomingSongPackage(
                        id = id, slug = c.getString(1) ?: id, sortOrder = c.getLong(2), category = c.getString(3) ?: "classical",
                        titleZh = c.getString(4) ?: "", titleEn = c.getString(5) ?: "", composer = c.getString(6) ?: "",
                        composerEn = c.getString(7) ?: "", artistZh = c.getString(8) ?: "", difficulty = c.getLong(9),
                        bpm = c.getDouble(10), totalBeats = c.getDouble(11), durationSec = c.getDouble(12),
                        noteCount = c.getLong(13), keyId = c.getString(14) ?: "C-major", keySharps = c.getLong(15),
                        timeSigNum = c.getLong(16), timeSigDen = c.getLong(17), popularityRank = c.getLong(18),
                        popularityScore = c.getLong(19), scoreKey = c.getString(20) ?: "scores/$id.json",
                        copyrightStatus = c.getString(21) ?: "external", license = c.getString(22) ?: "",
                        sourceRepo = c.getString(23) ?: "", packId = c.getString(24) ?: "pianovis-expansion",
                        contentHash = c.getString(25) ?: "", searchText = c.getString(26) ?: "",
                        updatedAt = c.getLong(27), jsonPayload = c.getString(28) ?: continue,
                        scoreStem = c.getString(29) ?: id, scoreCompression = c.getString(30) ?: "deflate-raw",
                        scoreRawSize = c.getLong(31), scoreContentHash = c.getString(32) ?: "",
                        scorePayload = c.getBlob(33) ?: ByteArray(0),
                        previewStartSec = c.getDouble(34), previewEndSec = c.getDouble(35), previewTotalSec = c.getDouble(36),
                        previewBeatsPerMeasure = c.getDouble(37), previewStartBeat = c.getDouble(38), previewEndBeat = c.getDouble(39),
                        previewPickupBeats = c.getDouble(40), previewMinMidi = c.getLong(41), previewMaxMidi = c.getLong(42),
                        previewNoteCount = c.getLong(43), previewNotesBlob = c.getBlob(44) ?: ByteArray(0),
                        previewChordsJson = c.getString(45) ?: "[]",
                    )
                )
            }
        }
        return list
    }

    private fun bindInsertSong(stmt: SQLiteStatement, p: IncomingSongPackage, slug: String, json: String, updatedAt: Long) {
        stmt.clearBindings()
        stmt.bindString(1, p.id); stmt.bindString(2, slug); stmt.bindLong(3, p.sortOrder)
        stmt.bindString(4, p.category); stmt.bindString(5, p.titleZh); stmt.bindString(6, p.titleEn)
        stmt.bindString(7, p.composer); stmt.bindString(8, p.composerEn); stmt.bindString(9, p.artistZh)
        stmt.bindLong(10, p.difficulty); stmt.bindDouble(11, p.bpm); stmt.bindDouble(12, p.totalBeats)
        stmt.bindDouble(13, p.durationSec); stmt.bindLong(14, p.noteCount); stmt.bindString(15, p.keyId)
        stmt.bindLong(16, p.keySharps); stmt.bindLong(17, p.timeSigNum); stmt.bindLong(18, p.timeSigDen)
        stmt.bindLong(19, p.popularityRank); stmt.bindLong(20, p.popularityScore); stmt.bindString(21, p.scoreKey)
        stmt.bindString(22, p.copyrightStatus); stmt.bindString(23, p.license); stmt.bindString(24, p.sourceRepo)
        stmt.bindString(25, p.packId); stmt.bindString(26, p.contentHash); stmt.bindString(27, p.searchText)
        stmt.bindLong(28, updatedAt); stmt.bindString(29, json)
    }

    private fun bindUpdateSong(stmt: SQLiteStatement, p: IncomingSongPackage, slug: String, json: String, updatedAt: Long) {
        stmt.clearBindings()
        stmt.bindString(1, slug); stmt.bindLong(2, p.sortOrder); stmt.bindString(3, p.category)
        stmt.bindString(4, p.titleZh); stmt.bindString(5, p.titleEn); stmt.bindString(6, p.composer)
        stmt.bindString(7, p.composerEn); stmt.bindString(8, p.artistZh); stmt.bindLong(9, p.difficulty)
        stmt.bindDouble(10, p.bpm); stmt.bindDouble(11, p.totalBeats); stmt.bindDouble(12, p.durationSec)
        stmt.bindLong(13, p.noteCount); stmt.bindString(14, p.keyId); stmt.bindLong(15, p.keySharps)
        stmt.bindLong(16, p.timeSigNum); stmt.bindLong(17, p.timeSigDen); stmt.bindLong(18, p.popularityRank)
        stmt.bindLong(19, p.popularityScore); stmt.bindString(20, p.scoreKey); stmt.bindString(21, p.copyrightStatus)
        stmt.bindString(22, p.license); stmt.bindString(23, p.sourceRepo); stmt.bindString(24, p.packId)
        stmt.bindString(25, p.contentHash); stmt.bindString(26, p.searchText); stmt.bindLong(27, updatedAt)
        stmt.bindString(28, json); stmt.bindString(29, p.id)
    }

    private fun bindScore(stmt: SQLiteStatement, p: IncomingSongPackage, stem: String) {
        stmt.clearBindings()
        stmt.bindString(1, p.id); stmt.bindString(2, stem); stmt.bindString(3, p.scoreCompression)
        stmt.bindLong(4, p.scoreRawSize); stmt.bindString(5, p.scoreContentHash); stmt.bindBlob(6, p.scorePayload)
    }

    private fun bindPreview(stmt: SQLiteStatement, p: IncomingSongPackage) {
        stmt.clearBindings()
        stmt.bindString(1, p.id); stmt.bindDouble(2, p.previewStartSec); stmt.bindDouble(3, p.previewEndSec)
        stmt.bindDouble(4, p.previewTotalSec); stmt.bindDouble(5, p.previewBeatsPerMeasure)
        stmt.bindDouble(6, p.previewStartBeat); stmt.bindDouble(7, p.previewEndBeat)
        stmt.bindDouble(8, p.previewPickupBeats); stmt.bindLong(9, p.previewMinMidi)
        stmt.bindLong(10, p.previewMaxMidi); stmt.bindLong(11, p.previewNoteCount)
        stmt.bindBlob(12, p.previewNotesBlob); stmt.bindString(13, p.previewChordsJson)
    }

    private fun resolveUniqueSlug(preferred: String, songId: String, hash: String, idBySlug: Map<String, String>): String {
        val owner = idBySlug[preferred]
        if (owner == null || owner == songId) return preferred
        val suffix = hash.take(6).ifEmpty { "ext" }
        val base = "$preferred-$suffix"
        if (idBySlug[base] == null || idBySlug[base] == songId) return base
        var n = 2
        while (idBySlug["$base-$n"] != null && idBySlug["$base-$n"] != songId) n++
        return "$base-$n"
    }

    private fun resolveUniqueStem(preferred: String, songId: String, hash: String, byStem: Map<String, String>): String {
        val owner = byStem[preferred]
        if (owner == null || owner == songId) return preferred
        if (byStem[songId] == null || byStem[songId] == songId) return songId
        val suffix = hash.take(6).ifEmpty { "ext" }
        val base = "$songId-$suffix"
        if (byStem[base] == null || byStem[base] == songId) return base
        var n = 2
        while (byStem["$base-$n"] != null && byStem["$base-$n"] != songId) n++
        return "$base-$n"
    }

    private fun recomputeSourceCounts(db: SQLiteDatabase) {
        db.execSQL("UPDATE main.sources SET song_count = 0;")
        val counts = mutableListOf<Pair<String, Long>>()
        db.rawQuery("SELECT source_repo, COUNT(*) FROM main.songs WHERE source_repo != '' GROUP BY source_repo;", null).use { c ->
            while (c.moveToNext()) {
                val repo = c.getString(0)?.takeIf { it.isNotBlank() } ?: continue
                counts.add(repo to c.getLong(1))
            }
        }
        val stmt = db.compileStatement(
            "INSERT INTO main.sources (repo_name, url, stars, license, song_count, snapshot_date) VALUES (?,NULL,NULL,'',?,'') ON CONFLICT(repo_name) DO UPDATE SET song_count=excluded.song_count;"
        )
        for ((repo, count) in counts) {
            stmt.clearBindings()
            stmt.bindString(1, repo)
            stmt.bindLong(2, count)
            stmt.execute()
        }
        db.execSQL("DELETE FROM main.sources WHERE song_count <= 0;")
    }

    private fun readDistinctCategories(db: SQLiteDatabase): Set<String> {
        val set = HashSet<String>()
        db.rawQuery("SELECT DISTINCT category FROM main.songs;", null).use { c ->
            while (c.moveToNext()) c.getString(0)?.let(set::add)
        }
        return set
    }

    private fun computeContentDigest(db: SQLiteDatabase): String {
        val outer = MessageDigest.getInstance("SHA-256")
        db.rawQuery("SELECT id, content_hash, json_payload FROM main.songs ORDER BY id ASC;", null).use { c ->
            while (c.moveToNext()) {
                val id = c.getString(0) ?: ""
                val hash = c.getString(1) ?: ""
                val payload = c.getString(2) ?: ""
                val payloadHash = sha256Hex(payload.toByteArray(Charsets.UTF_8))
                outer.update("$id:$hash:$payloadHash\n".toByteArray(Charsets.UTF_8))
            }
        }
        return outer.digest().joinToString("") { "%02x".format(it) }
    }

    private fun upsertMeta(db: SQLiteDatabase, entries: List<Pair<String, String>>) {
        val stmt = db.compileStatement(
            "INSERT INTO main.meta (key, value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value;"
        )
        for ((k, v) in entries) {
            stmt.clearBindings()
            stmt.bindString(1, k)
            stmt.bindString(2, v)
            stmt.execute()
        }
    }

    private fun updatePackSourceUrl(file: File, packId: String, sourceUrl: String) {
        val db = SQLiteDatabase.openDatabase(file.absolutePath, null, SQLiteDatabase.OPEN_READWRITE)
        try {
            db.execSQL("UPDATE packs SET source_url = ? WHERE pack_id = ?;", arrayOf(sourceUrl, packId))
            db.execSQL("PRAGMA journal_mode = DELETE;")
        } finally {
            runCatching { db.close() }
        }
    }

    private fun ensureDeleteJournalMode(file: File) {
        val db = SQLiteDatabase.openDatabase(file.absolutePath, null, SQLiteDatabase.OPEN_READWRITE)
        try {
            runCatching { db.rawQuery("PRAGMA wal_checkpoint(TRUNCATE);", null).close() }
            runCatching { db.rawQuery("PRAGMA journal_mode = DELETE;", null).close() }
        } finally {
            runCatching { db.close() }
        }
    }

    private fun atomicallyInstallDatabase(staged: File, active: File) {
        SongDatabase.removeSidecars(active)
        val backup = File(active.parentFile, "${active.name}.bak")
        if (backup.exists()) backup.delete()
        val hadActive = active.exists()
        if (hadActive && !active.renameTo(backup)) {
            active.delete()
        }
        if (!staged.renameTo(active)) {
            staged.copyTo(active, overwrite = true)
            staged.delete()
        }
        backup.delete()
        SongDatabase.removeSidecars(active)
    }

    private fun removeDatabaseAndSidecars(file: File) {
        file.delete()
        SongDatabase.removeSidecars(file)
    }

    private fun querySingleText(db: SQLiteDatabase, sql: String): String? =
        db.rawQuery(sql, null).use { if (it.moveToFirst()) it.getString(0) else null }

    private fun sha256Hex(bytes: ByteArray): String =
        MessageDigest.getInstance("SHA-256").digest(bytes).joinToString("") { "%02x".format(it) }

    private fun sanitizeExportComponent(raw: String): String {
        val cleaned = raw.trim().map { ch ->
            if (ch.isLetterOrDigit() || ch == '.' || ch == '_' || ch == '-') ch else '-'
        }.joinToString("").trim('.', '-', '_')
        return cleaned.ifEmpty { "v1" }
    }

    companion object {
        val SUPPORTED_LIBRARY_EXTENSIONS: Set<String> = setOf("pianodb", "sqlite", "db")
        private val SQLITE_HEADER_BYTES = "SQLite format 3\u0000".toByteArray(Charsets.US_ASCII)
        private val REQUIRED_CORE_TABLES = listOf("meta", "packs", "sources", "songs", "scores", "previews")
        private val ALL_CATEGORIES = setOf("beginner", "etude", "classical", "modern", "ost", "pop")
    }
}
