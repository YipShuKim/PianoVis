package com.ypw.pianovis.data

import android.content.Context
import android.database.Cursor
import android.database.sqlite.SQLiteDatabase
import com.ypw.pianovis.app.AppLanguage
import com.ypw.pianovis.model.LibraryInfo
import com.ypw.pianovis.model.LibraryPackRecord
import com.ypw.pianovis.model.LibrarySourceRecord
import com.ypw.pianovis.model.SongCatalogEntry
import com.ypw.pianovis.model.SongLocalizationRecord
import com.ypw.pianovis.model.SongPreview
import com.ypw.pianovis.model.SongScore
import java.io.Closeable
import java.io.File
import java.io.FileOutputStream
import java.time.Instant
import java.util.zip.Inflater

sealed class SongDatabaseException(message: String) : Exception(message) {
    class DatabaseMissing : SongDatabaseException("Library database pianovis.sqlite is missing.")
    class OpenFailed(detail: String) : SongDatabaseException("Failed to open pianovis.sqlite: $detail")
    class QueryFailed(detail: String) : SongDatabaseException("SQLite query failed: $detail")
    class ScoreNotFound(key: String) : SongDatabaseException("Score not found in library database: $key")
    class DecompressionFailed(detail: String) : SongDatabaseException("Failed to decompress score payload: $detail")
}

/**
 * Thread-safe, read-only SQLite Schema V2 (+ V1 fallback) data store for catalog metadata,
 * per-song planar preview records (256-entry LRU cache), 8-locale `song_i18n`, and raw-deflate
 * compressed score payloads. Mirrors iOS `SongDatabase.swift`.
 */
class SongDatabase private constructor(
    private val context: Context?,
    private val customDatabaseFile: File?,
) : Closeable {
    constructor(context: Context) : this(context = context.applicationContext, customDatabaseFile = null)
    constructor(databaseFile: File) : this(context = null, customDatabaseFile = databaseFile)

    private val accessLock = Any()
    private var dbHandle: SQLiteDatabase? = null
    private var activeFile: File? = null
    private var activeIsExternal = false
    private var failedExternalFallback = false
    private var cachedSchemaVersion: Int? = null
    private var cachedHasPreviewsTable: Boolean? = null
    private var legacyPreviewPack: SongPreviewPack? = null
    private var didLoadLegacyPreviewPack = false
    private val previewCache = object : LinkedHashMap<String, SongPreview>(64, 0.75f, true) {
        override fun removeEldestEntry(eldest: MutableMap.MutableEntry<String, SongPreview>?): Boolean =
            size > PREVIEW_CACHE_CAPACITY
    }
    private var localizationCache: Map<String, Map<String, SongLocalizationRecord>>? = null

    val isUsingExternalLibrary: Boolean
        get() = synchronized(accessLock) {
            if (dbHandle == null) runCatching { openLockedIfNeeded() }
            activeIsExternal
        }

    fun activeLibraryDirectory(): File {
        customDatabaseFile?.parentFile?.let { return it }
        val base = context?.filesDir ?: File(System.getProperty("java.io.tmpdir") ?: ".")
        return File(base, "library").apply { mkdirs() }
    }

    fun externalLibraryFile(): File = File(activeLibraryDirectory(), EXTERNAL_DB_FILE_NAME)

    fun builtInLibraryFile(): File = File(activeLibraryDirectory(), BUNDLED_DB_FILE_NAME)

    fun activeDatabaseFile(): File? {
        customDatabaseFile?.let { return if (it.exists()) it else null }
        val external = externalLibraryFile()
        if (isReadableNonEmptyFile(external)) return external
        val builtIn = ensureBuiltInCopiedLocked()
        return builtIn?.takeIf { isReadableNonEmptyFile(it) }
    }

    fun reloadActiveDatabase() = synchronized(accessLock) {
        closeHandleLocked()
        failedExternalFallback = false
        clearRuntimeCachesLocked()
    }

    override fun close() = synchronized(accessLock) {
        closeHandleLocked()
        clearRuntimeCachesLocked()
    }

    // MARK: - Catalog Queries

    fun loadAllCatalogEntries(): List<SongCatalogEntry> {
        val jsonArray = withDatabase { db ->
            val sb = StringBuilder(2_000_000)
            sb.append('[')
            var first = true
            db.rawQuery(
                "SELECT json_payload FROM songs ORDER BY sort_order ASC, popularity_rank ASC, id ASC;",
                null,
            ).use { cursor ->
                while (cursor.moveToNext()) {
                    val payload = cursor.getString(0) ?: continue
                    if (!first) sb.append(',')
                    sb.append(payload)
                    first = false
                }
            }
            sb.append(']')
            sb.toString()
        }
        val decoded = JsonCodec.decodeSongCatalogEntries(jsonArray)
        val localized = loadCatalogLocalizations()
        if (localized.isEmpty()) return decoded
        return decoded.map { entry ->
            val recs = localized[entry.id]
            if (recs != null) entry.copy(localizations = recs) else entry
        }
    }

    fun loadCatalogEntry(id: String): SongCatalogEntry? {
        val payload = withDatabase { db ->
            db.rawQuery(
                "SELECT json_payload FROM songs WHERE id = ? OR slug = ? LIMIT 1;",
                arrayOf(id, id),
            ).use { cursor ->
                if (cursor.moveToFirst()) cursor.getString(0) else null
            }
        } ?: return null
        val entry = JsonCodec.decodeSongCatalogEntry(payload) ?: return null
        val recs = loadCatalogLocalizations()[entry.id]
        return if (recs != null) entry.copy(localizations = recs) else entry
    }

    // MARK: - Preview Queries

    fun loadPreview(songId: String): SongPreview? = synchronized(accessLock) {
        previewCache[songId]?.let { return it }
        val db = runCatching { openLockedIfNeeded() }.getOrNull() ?: return null
        val (_, hasPreviews) = detectSchemaLocked(db)
        val decoded = if (hasPreviews) {
            queryPreviewRow(db, songId)
        } else {
            if (!didLoadLegacyPreviewPack) {
                didLoadLegacyPreviewPack = true
                val packData = runCatching { loadAssetDataLocked(db, PREVIEWS_ASSET_KEY) }.getOrNull()
                if (packData != null && packData.isNotEmpty()) {
                    legacyPreviewPack = runCatching { SongPreviewPack(packData) }.getOrNull()
                }
            }
            legacyPreviewPack?.preview(songId)
        }
        if (decoded != null) previewCache[songId] = decoded
        decoded
    }

    fun loadAssetData(key: String): ByteArray? = withDatabase { db ->
        loadAssetDataLocked(db, key)
    }

    // MARK: - Score Queries

    fun loadScoreJSON(id: String, scoreFile: String? = null): ByteArray {
        val fetched = withDatabase { db ->
            val (version, _) = detectSchemaLocked(db)
            val primaryColumn = if (version >= 2) "song_id" else "id"
            fetchCompressedScore(db, "SELECT raw_size, payload FROM scores WHERE $primaryColumn = ? LIMIT 1;", id)
                ?: scoreFile?.let { file ->
                    val stem = scoreStem(file)
                    if (stem.isNotEmpty()) {
                        fetchCompressedScore(db, "SELECT raw_size, payload FROM scores WHERE score_stem = ? LIMIT 1;", stem)
                    } else null
                }
                ?: scoreStem(id).takeIf { it.isNotEmpty() }?.let { stem ->
                    fetchCompressedScore(db, "SELECT raw_size, payload FROM scores WHERE score_stem = ? LIMIT 1;", stem)
                }
        } ?: throw SongDatabaseException.ScoreNotFound(scoreFile ?: id)
        return decompressRawDeflate(fetched.second, fetched.first)
    }

    fun loadScore(id: String, scoreFile: String? = null): SongScore {
        val bytes = loadScoreJSON(id, scoreFile)
        val json = String(bytes, Charsets.UTF_8)
        return JsonCodec.decodeSongScore(json)
            ?: throw SongDatabaseException.DecompressionFailed("Unable to decode score JSON for $id.")
    }

    // MARK: - Library Metadata & Localization

    fun loadLibraryInfo(): LibraryInfo = withDatabase { db ->
        val (version, _) = detectSchemaLocked(db)
        val meta = readMetaDictionary(db)
        val actualSongCount = runCatching { queryScalarIntLocked(db, "SELECT COUNT(*) FROM songs;") }.getOrDefault(0)
        val fileSizeBytes = activeFile?.takeIf { it.exists() }?.length() ?: 0L
        val edition = meta["edition"] ?: "public-domain"
        val packId = meta["pack_id"] ?: if (edition == "full") "pianovis-full" else "builtin-pd"
        val (defaultZh, defaultEn) = defaultDisplayNames(edition)
        val nameZh = meta["pack_name_zh"]?.takeIf { it.isNotBlank() } ?: defaultZh
        val nameEn = meta["pack_name_en"]?.takeIf { it.isNotBlank() } ?: defaultEn
        val libVersion = meta["library_version"]?.takeIf { it.isNotBlank() } ?: version.toString()
        val digest = meta["content_digest"].orEmpty()
        val builtAt = meta["built_at"].orEmpty()

        val packs = if (tableExists(db, "packs")) readPacks(db) else emptyList()
        val resolvedPacks = if (packs.isNotEmpty()) {
            packs
        } else {
            listOf(
                LibraryPackRecord(
                    packId = packId,
                    edition = edition,
                    nameZh = nameZh,
                    nameEn = nameEn,
                    version = libVersion,
                    sourceUrl = null,
                    songCount = actualSongCount,
                    installedAtEpochSec = parseIsoEpochSec(builtAt),
                )
            )
        }
        val sources = if (tableExists(db, "sources")) readSources(db) else emptyList()

        LibraryInfo(
            schemaVersion = version,
            edition = edition,
            packId = packId,
            nameZh = nameZh,
            nameEn = nameEn,
            version = libVersion,
            songCount = actualSongCount,
            fileSizeBytes = fileSizeBytes,
            isExternalLibrary = activeIsExternal,
            contentDigest = digest,
            builtAt = builtAt,
            packs = resolvedPacks,
            sources = sources,
        )
    }

    fun songCount(): Int = withDatabase { db -> queryScalarIntLocked(db, "SELECT COUNT(*) FROM songs;") }
    fun scoreCount(): Int = withDatabase { db -> queryScalarIntLocked(db, "SELECT COUNT(*) FROM scores;") }

    fun supportedI18nLocales(): List<String> = runCatching {
        withDatabase { db ->
            if (tableExists(db, "meta")) {
                queryMetaValue(db, "i18n_locales")?.split(',')
                    ?.map { it.trim() }
                    ?.filter { it.isNotEmpty() }
                    ?.takeIf { it.isNotEmpty() }
                    ?.let { return@withDatabase it }
            }
            val locales = mutableListOf("zh-Hans", "en")
            if (tableExists(db, "song_i18n")) {
                db.rawQuery("SELECT DISTINCT locale FROM song_i18n ORDER BY locale ASC;", null).use { c ->
                    while (c.moveToNext()) {
                        val loc = c.getString(0)
                        if (!loc.isNullOrEmpty() && loc !in locales) locales.add(loc)
                    }
                }
            }
            locales
        }
    }.getOrDefault(listOf("zh-Hans", "en"))

    fun loadSongI18n(songId: String, locale: String): SongLocalizationRecord? =
        loadCatalogLocalizations()[songId]?.get(locale)

    fun loadAllSongI18n(locale: String): Map<String, SongLocalizationRecord> =
        loadCatalogLocalizations().mapNotNull { (id, byLocale) ->
            byLocale[locale]?.let { id to it }
        }.toMap()

    private fun loadCatalogLocalizations(): Map<String, Map<String, SongLocalizationRecord>> =
        withDatabase { db ->
            localizationCache?.let { return@withDatabase it }
            if (!tableExists(db, "song_i18n")) {
                localizationCache = emptyMap()
                return@withDatabase emptyMap()
            }
            val result = HashMap<String, MutableMap<String, SongLocalizationRecord>>()
            val sql = """
                SELECT song_id, locale, title, composer, catalog_opus, description,
                       technique_focus_json, era_or_style, original_lang,
                       detailed_intro, practice_tips_json, aliases_json
                FROM song_i18n;
            """.trimIndent()
            db.rawQuery(sql, null).use { cursor ->
                while (cursor.moveToNext()) {
                    val rec = decodeLocalizationRow(cursor) ?: continue
                    if (AppLanguage.fromCode(rec.locale) != null) {
                        result.getOrPut(rec.songId) { HashMap() }[rec.locale] = rec
                    }
                }
            }
            localizationCache = result
            result
        }

    // MARK: - Internal Helpers

    private fun <T> withDatabase(block: (SQLiteDatabase) -> T): T = synchronized(accessLock) {
        val db = openLockedIfNeeded()
        block(db)
    }

    private fun openLockedIfNeeded(): SQLiteDatabase {
        dbHandle?.takeIf { it.isOpen }?.let { return it }

        customDatabaseFile?.let { file ->
            if (!file.exists()) throw SongDatabaseException.DatabaseMissing()
            val db = openReadOnly(file)
            dbHandle = db
            activeFile = file
            activeIsExternal = false
            return db
        }

        val external = externalLibraryFile()
        if (!failedExternalFallback && isReadableNonEmptyFile(external)) {
            val attempt = runCatching {
                val db = openReadOnly(external)
                if (!tableExists(db, "songs") || queryScalarIntLocked(db, "SELECT COUNT(*) FROM songs;") <= 0) {
                    db.close()
                    throw SongDatabaseException.OpenFailed("External library database failed integrity probe.")
                }
                db
            }
            if (attempt.isSuccess) {
                val db = attempt.getOrThrow()
                dbHandle = db
                activeFile = external
                activeIsExternal = true
                return db
            }
            failedExternalFallback = true
        }

        val builtIn = ensureBuiltInCopiedLocked() ?: throw SongDatabaseException.DatabaseMissing()
        val db = openReadOnly(builtIn)
        dbHandle = db
        activeFile = builtIn
        activeIsExternal = false
        return db
    }

    private fun ensureBuiltInCopiedLocked(): File? {
        val ctx = context ?: return null
        val target = builtInLibraryFile()
        val assetPath = "NativeData/$BUNDLED_DB_FILE_NAME"
        val marker = File(activeLibraryDirectory(), "$BUNDLED_DB_FILE_NAME.version")
        val versionToken = runCatching {
            val pkg = ctx.packageManager.getPackageInfo(ctx.packageName, 0)
            "${pkg.lastUpdateTime}-${pkg.versionName}"
        }.getOrDefault("1")

        if (isReadableNonEmptyFile(target) && marker.exists() && runCatching { marker.readText() }.getOrNull() == versionToken) {
            return target
        }

        val tmp = File(activeLibraryDirectory(), "$BUNDLED_DB_FILE_NAME.copying")
        return try {
            ctx.assets.open(assetPath).use { input ->
                FileOutputStream(tmp).use { output ->
                    input.copyTo(output, bufferSize = 64 * 1024)
                }
            }
            if (target.exists()) target.delete()
            removeSidecars(target)
            if (!tmp.renameTo(target)) {
                tmp.copyTo(target, overwrite = true)
                tmp.delete()
            }
            runCatching { marker.writeText(versionToken) }
            target
        } catch (_: Exception) {
            tmp.delete()
            if (isReadableNonEmptyFile(target)) target else null
        }
    }

    private fun closeHandleLocked() {
        runCatching { dbHandle?.close() }
        dbHandle = null
        activeFile = null
        activeIsExternal = false
    }

    private fun clearRuntimeCachesLocked() {
        localizationCache = null
        cachedSchemaVersion = null
        cachedHasPreviewsTable = null
        legacyPreviewPack = null
        didLoadLegacyPreviewPack = false
        previewCache.clear()
    }

    private fun detectSchemaLocked(db: SQLiteDatabase): Pair<Int, Boolean> {
        val v = cachedSchemaVersion
        val p = cachedHasPreviewsTable
        if (v != null && p != null) return v to p
        val version = if (tableExists(db, "meta")) {
            queryMetaValue(db, "schema_version")?.toIntOrNull() ?: 1
        } else 1
        val hasPreviews = tableExists(db, "previews")
        cachedSchemaVersion = version
        cachedHasPreviewsTable = hasPreviews
        return version to hasPreviews
    }

    companion object {
        const val BUNDLED_DB_FILE_NAME = "pianovis.sqlite"
        const val EXTERNAL_DB_FILE_NAME = "active_library.sqlite"
        const val PREVIEWS_ASSET_KEY = "song_previews_v1"
        private const val PREVIEW_CACHE_CAPACITY = 256
        const val MAX_RAW_SCORE_BYTES = 64 * 1024 * 1024

        fun decompressRawDeflate(compressed: ByteArray, expectedSize: Int): ByteArray {
            if (expectedSize < 0 || expectedSize > MAX_RAW_SCORE_BYTES) {
                throw SongDatabaseException.DecompressionFailed("Invalid raw size $expectedSize.")
            }
            if (expectedSize == 0) return ByteArray(0)
            if (compressed.isEmpty()) {
                throw SongDatabaseException.DecompressionFailed("Compressed payload is empty.")
            }
            val inflater = Inflater(true) // raw RFC 1951 deflate (no zlib header/trailer)
            return try {
                inflater.setInput(compressed)
                val out = ByteArray(expectedSize)
                var total = 0
                while (total < expectedSize && !inflater.finished()) {
                    val read = inflater.inflate(out, total, expectedSize - total)
                    if (read == 0) {
                        if (inflater.needsInput() || inflater.needsDictionary()) break
                    } else {
                        total += read
                    }
                }
                if (total != expectedSize) {
                    throw SongDatabaseException.DecompressionFailed("Expected $expectedSize bytes, decoded $total bytes.")
                }
                out
            } catch (e: SongDatabaseException) {
                throw e
            } catch (e: Exception) {
                throw SongDatabaseException.DecompressionFailed(e.message ?: "zlib inflate error")
            } finally {
                inflater.end()
            }
        }

        internal fun openReadOnly(file: File): SQLiteDatabase {
            return try {
                SQLiteDatabase.openDatabase(
                    file.absolutePath,
                    null,
                    SQLiteDatabase.OPEN_READONLY or SQLiteDatabase.NO_LOCALIZED_COLLATORS,
                )
            } catch (e: Exception) {
                throw SongDatabaseException.OpenFailed(e.message ?: "SQLite open failed")
            }
        }

        internal fun isReadableNonEmptyFile(file: File): Boolean =
            file.exists() && file.canRead() && file.length() >= 100L

        internal fun removeSidecars(file: File) {
            for (suffix in listOf("-wal", "-shm", "-journal")) {
                File(file.absolutePath + suffix).delete()
            }
        }

        internal fun tableExists(db: SQLiteDatabase, name: String, schema: String = "main"): Boolean {
            db.rawQuery(
                "SELECT 1 FROM $schema.sqlite_master WHERE type = 'table' AND name = ? LIMIT 1;",
                arrayOf(name),
            ).use { return it.moveToFirst() }
        }

        internal fun queryMetaValue(db: SQLiteDatabase, key: String): String? =
            db.rawQuery("SELECT value FROM meta WHERE key = ? LIMIT 1;", arrayOf(key)).use {
                if (it.moveToFirst()) it.getString(0) else null
            }

        internal fun queryScalarIntLocked(db: SQLiteDatabase, sql: String): Int =
            db.rawQuery(sql, null).use {
                if (it.moveToFirst()) it.getInt(0) else throw SongDatabaseException.QueryFailed("No rows for $sql")
            }

        private fun readMetaDictionary(db: SQLiteDatabase): Map<String, String> {
            if (!tableExists(db, "meta")) return emptyMap()
            val out = HashMap<String, String>()
            db.rawQuery("SELECT key, value FROM meta;", null).use { c ->
                while (c.moveToNext()) {
                    val k = c.getString(0) ?: continue
                    val v = c.getString(1) ?: continue
                    out[k] = v
                }
            }
            return out
        }

        private fun loadAssetDataLocked(db: SQLiteDatabase, key: String): ByteArray? {
            if (!tableExists(db, "assets")) return null
            return db.rawQuery("SELECT payload FROM assets WHERE key = ? LIMIT 1;", arrayOf(key)).use { c ->
                if (c.moveToFirst()) c.getBlob(0) ?: ByteArray(0) else null
            }
        }

        private fun queryPreviewRow(db: SQLiteDatabase, songId: String): SongPreview? {
            val sql = """
                SELECT song_id, start_sec, end_sec, total_sec, beats_per_measure,
                       start_beat, end_beat, pickup_beats, min_midi, max_midi,
                       note_count, notes_blob, chords_json
                FROM previews WHERE song_id = ? LIMIT 1;
            """.trimIndent()
            return db.rawQuery(sql, arrayOf(songId)).use { c ->
                if (!c.moveToFirst()) return@use null
                val noteCount = c.getInt(10)
                val blob = c.getBlob(11) ?: ByteArray(0)
                val notes = runCatching { SongPreviewPack.decodePlanarNotes(blob, noteCount) }.getOrNull() ?: return@use null
                val chords = SongPreviewPack.decodeChordsJSON(c.getString(12) ?: "[]")
                SongPreview(
                    songId = c.getString(0) ?: songId,
                    startSec = c.getDouble(1).toFloat(),
                    endSec = c.getDouble(2).toFloat(),
                    totalSec = c.getDouble(3).toFloat(),
                    beatsPerMeasure = c.getDouble(4).toFloat(),
                    startBeat = c.getDouble(5).toFloat(),
                    endBeat = c.getDouble(6).toFloat(),
                    pickupBeats = c.getDouble(7).toFloat(),
                    minMidi = c.getInt(8).coerceIn(0, 127),
                    maxMidi = c.getInt(9).coerceIn(0, 127),
                    notes = notes,
                    chords = chords,
                )
            }
        }

        private fun fetchCompressedScore(db: SQLiteDatabase, sql: String, key: String): Pair<Int, ByteArray>? =
            db.rawQuery(sql, arrayOf(key)).use { c ->
                if (!c.moveToFirst()) return@use null
                c.getInt(0) to (c.getBlob(1) ?: ByteArray(0))
            }

        private fun readPacks(db: SQLiteDatabase): List<LibraryPackRecord> {
            val out = mutableListOf<LibraryPackRecord>()
            db.rawQuery(
                "SELECT pack_id, edition, name_zh, name_en, version, source_url, song_count, installed_at FROM packs ORDER BY installed_at ASC, pack_id ASC;",
                null,
            ).use { c ->
                while (c.moveToNext()) {
                    val packId = c.getString(0) ?: continue
                    val installedAt = when (c.getType(7)) {
                        Cursor.FIELD_TYPE_INTEGER, Cursor.FIELD_TYPE_FLOAT -> c.getLong(7)
                        Cursor.FIELD_TYPE_STRING -> parseIsoEpochSec(c.getString(7))
                        else -> 0L
                    }
                    out.add(
                        LibraryPackRecord(
                            packId = packId,
                            edition = c.getString(1) ?: "custom",
                            nameZh = c.getString(2) ?: packId,
                            nameEn = c.getString(3) ?: packId,
                            version = c.getString(4) ?: "1",
                            sourceUrl = c.getString(5)?.takeIf { it.isNotBlank() },
                            songCount = c.getInt(6),
                            installedAtEpochSec = installedAt,
                        )
                    )
                }
            }
            return out
        }

        private fun readSources(db: SQLiteDatabase): List<LibrarySourceRecord> {
            val out = mutableListOf<LibrarySourceRecord>()
            db.rawQuery(
                "SELECT repo_name, url, stars, license, song_count, snapshot_date FROM sources ORDER BY song_count DESC, COALESCE(stars, -1) DESC, repo_name ASC;",
                null,
            ).use { c ->
                while (c.moveToNext()) {
                    val repo = c.getString(0)?.takeIf { it.isNotBlank() } ?: continue
                    val stars = if (c.isNull(2)) null else c.getInt(2)
                    out.add(
                        LibrarySourceRecord(
                            repoName = repo,
                            urlString = c.getString(1)?.takeIf { it.isNotBlank() },
                            stars = stars,
                            license = c.getString(3).orEmpty(),
                            songCount = c.getInt(4),
                            snapshotDate = c.getString(5).orEmpty(),
                        )
                    )
                }
            }
            return out
        }

        private fun decodeLocalizationRow(c: Cursor): SongLocalizationRecord? {
            val songId = c.getString(0) ?: return null
            val locale = c.getString(1) ?: return null
            return SongLocalizationRecord(
                songId = songId,
                locale = locale,
                title = c.getString(2).orEmpty(),
                composer = c.getString(3).orEmpty(),
                catalogOpus = c.getString(4).orEmpty(),
                description = c.getString(5).orEmpty(),
                techniqueFocus = JsonCodec.decodeStringList(c.getString(6)),
                eraOrStyle = c.getString(7).orEmpty(),
                originalLang = c.getString(8).orEmpty(),
                detailedIntro = c.getString(9).orEmpty(),
                practiceTips = JsonCodec.decodeStringList(c.getString(10)),
                aliases = JsonCodec.decodeStringList(c.getString(11)),
            )
        }

        private fun parseIsoEpochSec(value: String?): Long {
            val trimmed = value?.trim().orEmpty()
            if (trimmed.isEmpty()) return 0L
            return runCatching { Instant.parse(trimmed).epochSecond }.getOrDefault(0L)
        }

        private fun defaultDisplayNames(edition: String): Pair<String, String> = when (edition) {
            "full" -> "曲库" to "Score Library"
            "expansion" -> "扩展曲库包" to "Expansion Pack"
            "merged" -> "已合并曲库" to "Merged Library"
            "public-domain" -> "内置曲库" to "Built-in Library"
            else -> "外部曲库" to "External Library"
        }

        private fun scoreStem(rawPath: String): String {
            val name = rawPath.substringAfterLast('/').substringAfterLast('\\')
            return if (name.endsWith(".json")) name.dropLast(5) else name
        }
    }
}
