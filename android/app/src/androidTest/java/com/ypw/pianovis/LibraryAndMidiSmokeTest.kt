package com.ypw.pianovis

import android.content.Context
import android.database.sqlite.SQLiteDatabase
import androidx.test.core.app.ApplicationProvider
import androidx.test.ext.junit.runners.AndroidJUnit4
import com.ypw.pianovis.app.AppLanguage
import com.ypw.pianovis.audio.AudioHandMode
import com.ypw.pianovis.audio.AudioNoteEvent
import com.ypw.pianovis.audio.AudioScorePayload
import com.ypw.pianovis.audio.PianoAudioEngine
import com.ypw.pianovis.audio.SalamanderSampleBank
import com.ypw.pianovis.data.LibraryImportMode
import com.ypw.pianovis.data.LibraryManager
import com.ypw.pianovis.data.LibraryManagerException
import com.ypw.pianovis.data.SongDatabase
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Assert.fail
import org.junit.Test
import org.junit.runner.RunWith
import java.io.File
import java.util.UUID
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
import kotlin.math.abs
import kotlin.math.sqrt

@RunWith(AndroidJUnit4::class)
class LibraryAndMidiSmokeTest {

    private fun appContext(): Context = ApplicationProvider.getApplicationContext()

    @Test
    fun bundledDatabaseLoadsCatalogLocalesAndScoresWithoutOom() {
        val context = appContext()
        SongDatabase(context).use { db ->
            val info = db.loadLibraryInfo()
            assertEquals("Expected bundled database song count", 1002, info.songCount)
            assertEquals("Expected 1002 rows in scores table", 1002, db.scoreCount())
            assertEquals("Expected SQLite schema version 2", 2, info.schemaVersion)

            val locales = db.supportedI18nLocales()
            for (lang in AppLanguage.entries) {
                assertTrue("Missing locale '${lang.code}' in supportedI18nLocales=$locales", lang.code in locales)
            }

            // Additional locales stored directly in song_i18n table (zh-Hans & en live in songs.json_payload).
            for (code in listOf("zh-Hant", "ja", "ko", "fr", "de", "es")) {
                val localized = db.loadAllSongI18n(code)
                assertEquals("Expected 1002 song_i18n rows for locale '$code'", 1002, localized.size)
            }

            val entries = db.loadAllCatalogEntries()
            assertEquals(1002, entries.size)
            for (entry in entries.take(20)) {
                val preview = db.loadPreview(entry.id)
                assertNotNull("Expected preview for ${entry.id}", preview)
                assertTrue("Expected preview notes for ${entry.id}", preview!!.notes.isNotEmpty())
            }

            // Decompress 12 real scores spanning the catalog cleanly without OOM.
            val step = (entries.size / 12).coerceAtLeast(1)
            val sampled = (0 until 12).map { entries[it * step] }
            for (entry in sampled) {
                val raw = db.loadScoreJSON(entry.id, entry.scoreFile)
                assertTrue("Raw score JSON should be non-empty for ${entry.id}", raw.size > 100)
                val score = db.loadScore(entry.id, entry.scoreFile)
                assertTrue("Decoded score should have notes for ${entry.id}", score.notes.isNotEmpty())
            }
        }
    }

    @Test
    fun libraryManagerRejectsCorruptFilesWithoutDestroyingActiveLibrary() {
        val context = appContext()
        val tempDir = File(context.cacheDir, "lib-smoke-${UUID.randomUUID()}").apply { mkdirs() }
        try {
            // Seed an isolated copy of the bundled DB so we never mutate real app storage.
            val seededDbFile = File(tempDir, "pianovis.sqlite")
            context.assets.open("NativeData/pianovis.sqlite").use { src ->
                seededDbFile.outputStream().use { dst -> src.copyTo(dst) }
            }

            SongDatabase(seededDbFile).use { db ->
                val manager = LibraryManager(db)
                val beforeCount = db.songCount()
                assertEquals(1002, beforeCount)

                // 1. Random garbage bytes
                val garbage = File(tempDir, "garbage.pianodb").apply {
                    writeBytes("not a sqlite database at all!!!".repeat(10).toByteArray())
                }
                assertRejected(manager, garbage)

                // 2. Truncated SQLite header
                val truncated = File(tempDir, "truncated.pianodb").apply {
                    writeBytes("SQLite format 3\u0000short".toByteArray())
                }
                assertRejected(manager, truncated)

                // 3. Valid SQLite file missing required PianoVis schema tables
                val wrongSchema = File(tempDir, "wrong_schema.sqlite")
                SQLiteDatabase.openOrCreateDatabase(wrongSchema, null).use { bare ->
                    bare.execSQL("CREATE TABLE unrelated (id INTEGER PRIMARY KEY, name TEXT);")
                    bare.execSQL("INSERT INTO unrelated VALUES (1, 'hello');")
                }
                assertRejected(manager, wrongSchema)

                // Active library must remain completely intact and readable.
                assertEquals(beforeCount, db.songCount())
                assertFalse(db.loadAllCatalogEntries().isEmpty())
            }
        } finally {
            tempDir.deleteRecursively()
        }
    }

    private fun assertRejected(manager: LibraryManager, badFile: File) {
        try {
            manager.validateSQLiteLibrary(badFile)
            fail("Expected validateSQLiteLibrary to reject ${badFile.name}")
        } catch (_: LibraryManagerException) {
            // Expected
        }
        try {
            manager.importLocalFile(badFile, mode = LibraryImportMode.AUTO)
            fail("Expected importLocalFile to reject ${badFile.name}")
        } catch (_: LibraryManagerException) {
            // Expected
        }
    }

    @Test
    fun salamanderSampleBankAndAudioEngineWorkSilentlyUnderHeapBudget() {
        val context = appContext()
        val sampleBank = SalamanderSampleBank()
        val engine = PianoAudioEngine(
            context = context,
            testMuted = true,
            sampleBank = sampleBank,
        )
        assertTrue("Engine must stay testMuted=true", engine.testMuted)

        val latch = CountDownLatch(1)
        var loadedCount = 0
        try {
            sampleBank.loadSamplesAsync(
                context = context,
                onComplete = { count ->
                    loadedCount = count
                    latch.countDown()
                },
            )
            assertTrue("Timed out waiting for Salamander sample decode", latch.await(60L, TimeUnit.SECONDS))
            assertEquals("Expected all 30 Salamander samples decoded", 30, loadedCount)
            assertEquals(30, sampleBank.loadedSampleCount.value)

            System.gc()
            Thread.sleep(150L)
            val runtime = Runtime.getRuntime()
            val usedBytes = runtime.totalMemory() - runtime.freeMemory()
            val usedMb = usedBytes / (1024.0 * 1024.0)
            assertTrue(
                "Java heap after loading all 30 Salamander samples should stay < 80 MB, actual=${"%.1f".format(usedMb)} MB",
                usedMb < 80.0,
            )

            // Verify silent offline render produces finite non-zero PCM with zero hardware I/O.
            engine.scheduleScore(
                payload = AudioScorePayload(
                    notes = listOf(
                        AudioNoteEvent(0.0, 0.35, 60, 0.8f, AudioHandMode.RIGHT),
                        AudioNoteEvent(0.0, 0.35, 64, 0.72f, AudioHandMode.RIGHT),
                        AudioNoteEvent(0.15, 0.35, 48, 0.68f, AudioHandMode.LEFT),
                    ),
                    totalDurationSec = 0.6,
                    baseBpm = 120.0,
                ),
                startSec = 0.0,
                tempoScale = 1.0,
                handMode = AudioHandMode.BOTH,
            )
            engine.play(0.0)
            val pcm = engine.renderOfflineForTest(durationSec = 0.5, sampleRate = 44_100)
            assertTrue("Expected non-empty stereo PCM output", pcm.size >= 44_100)

            var peak = 0f
            var sumSq = 0.0
            for (s in pcm) {
                assertTrue("PCM sample must be finite", s.isFinite())
                val a = abs(s)
                if (a > peak) peak = a
                sumSq += s.toDouble() * s.toDouble()
            }
            val rms = sqrt(sumSq / pcm.size)
            assertTrue("Expected audible peak in offline render buffer, peak=$peak", peak > 0.01f)
            assertTrue("Expected non-zero RMS in offline render buffer, rms=$rms", rms > 0.002)
        } finally {
            engine.release()
            sampleBank.clear()
        }
    }
}
