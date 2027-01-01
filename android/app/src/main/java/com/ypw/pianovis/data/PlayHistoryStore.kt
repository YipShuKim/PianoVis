package com.ypw.pianovis.data

import android.content.Context
import android.content.SharedPreferences
import com.ypw.pianovis.model.SongPlayStats
import kotlin.math.round

/**
 * SharedPreferences-backed local play history store (play counts, seconds played, last played timestamp).
 */
class PlayHistoryStore(private val prefs: SharedPreferences) {
    constructor(context: Context) : this(context.getSharedPreferences(FavoritesStore.PREFS_NAME, Context.MODE_PRIVATE))

    private val lock = Any()
    private val counts = HashMap<String, Int>()
    private val seconds = HashMap<String, Double>()
    private val lastPlayedAtSec = HashMap<String, Double>()

    init {
        loadLocked()
    }

    fun playCounts(): Map<String, Int> = synchronized(lock) { HashMap(counts) }
    fun playSeconds(): Map<String, Double> = synchronized(lock) { HashMap(seconds) }
    fun lastPlayedAt(): Map<String, Double> = synchronized(lock) { HashMap(lastPlayedAtSec) }

    fun playCount(songId: String): Int = synchronized(lock) { counts[songId] ?: 0 }

    fun stats(songId: String): SongPlayStats = synchronized(lock) {
        SongPlayStats(
            songId = songId,
            playCount = counts[songId] ?: 0,
            totalSeconds = seconds[songId] ?: 0.0,
            lastPlayedAtMs = ((lastPlayedAtSec[songId] ?: 0.0) * 1000.0).toLong(),
        )
    }

    fun commit(songId: String, deltaSeconds: Double, incrementCount: Boolean): Unit = synchronized(lock) {
        if (songId.isEmpty()) return
        val safeDelta = if (deltaSeconds.isFinite() && deltaSeconds > 0.0) deltaSeconds else 0.0
        if (safeDelta <= 0.0 && !incrementCount) return
        val nowSec = System.currentTimeMillis() / 1000.0
        val editor = prefs.edit()
        if (safeDelta > 0.0) {
            val nextSec = round(((seconds[songId] ?: 0.0) + safeDelta) * 100.0) / 100.0
            seconds[songId] = nextSec
            editor.putString(PLAY_SECONDS_KEY, JsonCodec.stringify(seconds))
        }
        lastPlayedAtSec[songId] = nowSec
        editor.putString(PLAY_LAST_KEY, JsonCodec.stringify(lastPlayedAtSec))
        if (incrementCount) {
            counts[songId] = (counts[songId] ?: 0) + 1
            editor.putString(PLAY_COUNTS_KEY, JsonCodec.stringify(counts))
        }
        editor.apply()
    }

    private fun loadLocked() {
        JsonCodec.parseObject(prefs.getString(PLAY_COUNTS_KEY, null).orEmpty())?.forEach { (k, v) ->
            (v as? Number)?.toInt()?.let { counts[k] = it }
        }
        JsonCodec.parseObject(prefs.getString(PLAY_SECONDS_KEY, null).orEmpty())?.forEach { (k, v) ->
            (v as? Number)?.toDouble()?.let { seconds[k] = it }
        }
        JsonCodec.parseObject(prefs.getString(PLAY_LAST_KEY, null).orEmpty())?.forEach { (k, v) ->
            (v as? Number)?.toDouble()?.let { lastPlayedAtSec[k] = it }
        }
    }

    companion object {
        private const val PLAY_COUNTS_KEY = "pianovis.playCounts.v1"
        private const val PLAY_SECONDS_KEY = "pianovis.playSeconds.v1"
        private const val PLAY_LAST_KEY = "pianovis.playLastPlayedAt.v1"
    }
}
