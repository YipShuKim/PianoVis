package com.ypw.pianovis.data

import android.content.Context
import android.content.SharedPreferences

data class FavoriteRecord(
    val isFavorite: Boolean,
    val updatedAtMs: Long,
)

/**
 * SharedPreferences-backed favorites persistence matching iOS `AppViewModel` favorites behavior.
 */
class FavoritesStore(private val prefs: SharedPreferences) {
    constructor(context: Context) : this(context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE))

    private val lock = Any()
    private val records = LinkedHashMap<String, FavoriteRecord>()

    init {
        loadLocked()
    }

    fun favoriteIds(): Set<String> = synchronized(lock) {
        records.entries.filter { it.value.isFavorite }.mapTo(LinkedHashSet()) { it.key }
    }

    fun isFavorite(songId: String): Boolean = synchronized(lock) {
        records[songId]?.isFavorite == true
    }

    fun toggle(songId: String): Boolean = synchronized(lock) {
        val now = System.currentTimeMillis()
        val prev = records[songId]?.updatedAtMs ?: 0L
        val next = !(records[songId]?.isFavorite ?: false)
        val ts = maxOf(now, if (prev == Long.MAX_VALUE) prev else prev + 1L)
        records[songId] = FavoriteRecord(isFavorite = next, updatedAtMs = ts)
        persistLocked()
        next
    }

    fun setFavorite(songId: String, favorite: Boolean) = synchronized(lock) {
        val now = System.currentTimeMillis()
        val prev = records[songId]?.updatedAtMs ?: 0L
        val ts = maxOf(now, if (prev == Long.MAX_VALUE) prev else prev + 1L)
        records[songId] = FavoriteRecord(isFavorite = favorite, updatedAtMs = ts)
        persistLocked()
    }

    fun allRecords(): Map<String, FavoriteRecord> = synchronized(lock) {
        LinkedHashMap(records)
    }

    private fun loadLocked() {
        val rawRecords = prefs.getString(RECORDS_KEY, null)
        if (!rawRecords.isNullOrBlank()) {
            val map = JsonCodec.parseObject(rawRecords)
            if (map != null) {
                for ((id, value) in map) {
                    val m = value as? Map<*, *> ?: continue
                    val isFav = m["isFavorite"] as? Boolean ?: continue
                    val ts = (m["updatedAtMs"] as? Number)?.toLong() ?: 0L
                    records[id] = FavoriteRecord(isFav, ts)
                }
            }
        }
        val legacyIds = prefs.getStringSet(IDS_KEY, null).orEmpty()
        for (id in legacyIds) {
            if (!records.containsKey(id)) {
                records[id] = FavoriteRecord(isFavorite = true, updatedAtMs = 0L)
            }
        }
    }

    private fun persistLocked() {
        val map = LinkedHashMap<String, Any?>(records.size)
        val ids = HashSet<String>()
        for ((id, rec) in records) {
            map[id] = linkedMapOf("isFavorite" to rec.isFavorite, "updatedAtMs" to rec.updatedAtMs)
            if (rec.isFavorite) ids.add(id)
        }
        prefs.edit()
            .putString(RECORDS_KEY, JsonCodec.stringify(map))
            .putStringSet(IDS_KEY, ids)
            .apply()
    }

    companion object {
        const val PREFS_NAME = "pianovis_prefs"
        private const val IDS_KEY = "pianovis.favorites.v1"
        private const val RECORDS_KEY = "pianovis.favorites.records.v1"
    }
}
