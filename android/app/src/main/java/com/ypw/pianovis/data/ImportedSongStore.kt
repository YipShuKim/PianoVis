package com.ypw.pianovis.data

import android.content.Context
import com.ypw.pianovis.model.SongCatalogEntry
import com.ypw.pianovis.model.SongPreview
import com.ypw.pianovis.model.SongScore
import java.io.File

/**
 * Persistent local storage for user-imported MIDI files (scores, previews, catalog index).
 * Exact parity with iOS `ImportedSongStore.swift`.
 */
class ImportedSongStore(private val directory: File) {
    constructor(context: Context) : this(File(context.filesDir, "ImportedMIDI"))

    private val lock = Any()
    private val indexFile = File(directory, "index.json")
    private val cachedEntries = mutableListOf<SongCatalogEntry>()
    private val cachedPreviews = HashMap<String, SongPreview>()
    private var didLoad = false

    init {
        directory.mkdirs()
    }

    fun loadEntries(): List<SongCatalogEntry> = synchronized(lock) {
        loadIfNeededLocked()
        cachedEntries.toList()
    }

    fun allSongIds(): Set<String> = synchronized(lock) {
        loadIfNeededLocked()
        cachedEntries.mapTo(HashSet()) { it.id }
    }

    fun save(parsed: ParsedMidiImport) {
        directory.mkdirs()
        writeAtomically(scoreFile(parsed.entry.id), JsonCodec.encodeSongScore(parsed.score))
        writeAtomically(previewFile(parsed.entry.id), JsonCodec.encodeSongPreview(parsed.preview))
        synchronized(lock) {
            loadIfNeededLocked()
            cachedEntries.removeAll { it.id == parsed.entry.id }
            cachedEntries.add(0, parsed.entry)
            cachedPreviews[parsed.entry.id] = parsed.preview
            writeAtomically(indexFile, JsonCodec.encodeSongCatalogEntries(cachedEntries))
        }
    }

    fun loadScore(id: String): SongScore {
        val file = scoreFile(id)
        if (!file.exists()) throw IllegalStateException("Imported score not found: $id")
        return JsonCodec.decodeSongScore(file.readText(Charsets.UTF_8))
            ?: throw IllegalStateException("Failed to decode imported score: $id")
    }

    fun preview(songId: String): SongPreview? = synchronized(lock) {
        loadIfNeededLocked()
        cachedPreviews[songId]?.let { return it }
        val file = previewFile(songId)
        if (!file.exists()) return null
        val decoded = JsonCodec.decodeSongPreview(file.readText(Charsets.UTF_8)) ?: return null
        cachedPreviews[songId] = decoded
        decoded
    }

    fun delete(id: String) {
        scoreFile(id).delete()
        previewFile(id).delete()
        synchronized(lock) {
            loadIfNeededLocked()
            cachedEntries.removeAll { it.id == id }
            cachedPreviews.remove(id)
            writeAtomically(indexFile, JsonCodec.encodeSongCatalogEntries(cachedEntries))
        }
    }

    private fun loadIfNeededLocked() {
        if (didLoad) return
        didLoad = true
        if (!indexFile.exists()) return
        val text = runCatching { indexFile.readText(Charsets.UTF_8) }.getOrNull() ?: return
        cachedEntries.clear()
        cachedEntries.addAll(JsonCodec.decodeSongCatalogEntries(text))
    }

    private fun scoreFile(id: String): File = File(directory, "$id.score.json")
    private fun previewFile(id: String): File = File(directory, "$id.preview.json")

    private fun writeAtomically(target: File, content: String) {
        target.parentFile?.mkdirs()
        val tmp = File(target.parentFile, "${target.name}.tmp")
        tmp.writeText(content, Charsets.UTF_8)
        if (!tmp.renameTo(target)) {
            target.writeText(content, Charsets.UTF_8)
            tmp.delete()
        }
    }

    companion object {
        const val ID_PREFIX = SongCatalogEntry.IMPORTED_MIDI_PREFIX

        fun isImportedSongId(id: String): Boolean = id.startsWith(ID_PREFIX)
    }
}
