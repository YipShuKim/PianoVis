package com.ypw.pianovis.data

import com.ypw.pianovis.model.PreviewNote
import com.ypw.pianovis.model.SongPreview

class SongPreviewPackException(message: String) : Exception(message)

/**
 * Decoder for PianoVis's 4-column planar preview note blob and chord overlay JSON,
 * plus legacy PVSP v1 binary preview pack reader. Exact parity with iOS `SongPreviewPack.swift`.
 */
class SongPreviewPack(private val rawData: ByteArray) {
    private data class Record(
        val songId: String,
        val startSec: Float,
        val endSec: Float,
        val totalSec: Float,
        val beatsPerMeasure: Float,
        val startBeat: Float,
        val endBeat: Float,
        val pickupBeats: Float,
        val minMidi: Int,
        val maxMidi: Int,
        val noteCount: Int,
        val chordCount: Int,
        val payloadOffset: Int,
    )

    private val symbols: List<String>
    private val recordsById: Map<String, Record>
    private val cache = LinkedHashMap<String, SongPreview>(64, 0.75f, true)
    private val cacheLock = Any()

    val count: Int get() = recordsById.size

    init {
        if (rawData.size < HEADER_SIZE) {
            throw SongPreviewPackException("PVSP preview pack data is truncated.")
        }
        val magic = readUInt32LE(rawData, 0)
        val version = readUInt16LE(rawData, 4)
        if (magic != MAGIC || version != VERSION) {
            throw SongPreviewPackException("Unsupported PVSP preview pack magic or version.")
        }

        val songCount = readUInt16LE(rawData, 6)
        val stringTableSize = readUInt32LE(rawData, 8).toInt()
        val recordsStart = HEADER_SIZE + stringTableSize
        val recordsEnd = recordsStart + songCount * RECORD_SIZE
        if (recordsEnd > rawData.size || stringTableSize < 0) {
            throw SongPreviewPackException("PVSP preview pack data is truncated.")
        }

        val stringBlock = String(rawData, HEADER_SIZE, stringTableSize, Charsets.UTF_8)
        val allStrings = stringBlock.split('\u0000')
        if (allStrings.size < songCount) {
            throw SongPreviewPackException("Invalid PVSP string table.")
        }

        symbols = allStrings.drop(songCount)
        val map = HashMap<String, Record>(songCount)

        for (idx in 0 until songCount) {
            val songId = allStrings[idx]
            if (songId.isEmpty() || map.containsKey(songId)) {
                throw SongPreviewPackException("Invalid PVSP string table entry.")
            }
            val base = recordsStart + idx * RECORD_SIZE
            val startSec = readFloat32LE(rawData, base)
            val endSec = readFloat32LE(rawData, base + 4)
            val totalSec = readFloat32LE(rawData, base + 8)
            val beatsPerMeasure = readFloat32LE(rawData, base + 12)
            val startBeat = readFloat32LE(rawData, base + 16)
            val endBeat = readFloat32LE(rawData, base + 20)
            val pickupBeats = readFloat32LE(rawData, base + 24)
            val minMidi = rawData[base + 28].toInt() and 0xFF
            val maxMidi = rawData[base + 29].toInt() and 0xFF
            val counts = readUInt16LE(rawData, base + 30)
            val noteCount = counts and 0x0FFF
            val chordCount = counts ushr 12
            val payloadOffset = readUInt32LE(rawData, base + 32).toInt()
            val payloadSize = noteCount * 4 + chordCount * 3
            if (noteCount <= 0 || minMidi >= maxMidi || chordCount > 8 ||
                payloadOffset < base + RECORD_SIZE || payloadOffset + payloadSize > rawData.size
            ) {
                throw SongPreviewPackException("Invalid PVSP preview record for $songId.")
            }
            map[songId] = Record(
                songId, startSec, endSec, totalSec, beatsPerMeasure, startBeat, endBeat,
                pickupBeats, minMidi, maxMidi, noteCount, chordCount, payloadOffset,
            )
        }
        recordsById = map
    }

    fun preview(songId: String): SongPreview? {
        synchronized(cacheLock) {
            cache[songId]?.let { return it }
        }
        val record = recordsById[songId] ?: return null
        val slice = rawData.copyOfRange(record.payloadOffset, record.payloadOffset + record.noteCount * 4)
        val notes = try {
            decodePlanarNotes(slice, record.noteCount)
        } catch (_: Exception) {
            emptyList()
        }
        val chords = ArrayList<Pair<Float, String>>(record.chordCount)
        var pos = record.payloadOffset + record.noteCount * 4
        for (i in 0 until record.chordCount) {
            val xNorm = (rawData[pos].toInt() and 0xFF) / 255f
            val symIdx = readUInt16LE(rawData, pos + 1)
            val symbol = symbols.getOrNull(symIdx)
            if (!symbol.isNullOrEmpty()) chords.add(xNorm to symbol)
            pos += 3
        }
        val decoded = SongPreview(
            songId = record.songId,
            startSec = record.startSec,
            endSec = record.endSec,
            totalSec = record.totalSec,
            beatsPerMeasure = record.beatsPerMeasure,
            startBeat = record.startBeat,
            endBeat = record.endBeat,
            pickupBeats = record.pickupBeats,
            minMidi = record.minMidi,
            maxMidi = record.maxMidi,
            notes = notes,
            chords = chords,
        )
        synchronized(cacheLock) {
            if (cache.size >= MAX_CACHE_ENTRIES) {
                val eldest = cache.keys.iterator()
                if (eldest.hasNext()) {
                    eldest.next()
                    eldest.remove()
                }
            }
            cache[songId] = decoded
        }
        return decoded
    }

    companion object {
        const val MAGIC: Long = 0x50535650L // "PVSP" little-endian
        const val VERSION: Int = 1
        const val HEADER_SIZE: Int = 12
        const val RECORD_SIZE: Int = 36
        const val X_MAX: Float = 4095f
        private const val MAX_CACHE_ENTRIES = 256

        fun decodePlanarNotes(blob: ByteArray, noteCount: Int): List<PreviewNote> {
            if (noteCount < 0) throw SongPreviewPackException("Negative note count.")
            if (noteCount == 0) return emptyList()
            if (blob.size < noteCount * 4) throw SongPreviewPackException("Preview note blob truncated.")

            val notes = ArrayList<PreviewNote>(noteCount)
            var accumX = 0
            val col1Offset = noteCount
            val col2Offset = noteCount * 2
            val col3Offset = noteCount * 3

            for (idx in 0 until noteCount) {
                val deltaLow = blob[idx].toInt() and 0xFF
                val flags = blob[col1Offset + idx].toInt() and 0xFF
                accumX += deltaLow + ((flags and 0x0F) shl 8)
                val widthRoot = (blob[col2Offset + idx].toInt() and 0xFF) / 255f
                val midi = blob[col3Offset + idx].toInt() and 0xFF
                if (midi > 127) {
                    throw SongPreviewPackException("Invalid preview MIDI value $midi at note-$idx.")
                }
                notes.add(
                    PreviewNote(
                        xNorm = accumX.toFloat() / X_MAX,
                        widthNorm = widthRoot * widthRoot,
                        midi = midi,
                        isRightHand = (flags and 16) != 0,
                        isLead = (flags and 32) != 0,
                        velocityTier = flags ushr 6,
                    )
                )
            }
            return notes
        }

        fun decodeChordsJSON(jsonString: String): List<Pair<Float, String>> {
            val trimmed = jsonString.trim()
            if (trimmed.isEmpty()) return emptyList()
            val rawArray = JsonCodec.parseArray(trimmed) ?: return emptyList()
            val chords = ArrayList<Pair<Float, String>>(rawArray.size)
            for (entry in rawArray) {
                val pair = entry as? List<*> ?: continue
                if (pair.size < 2) continue
                val num = pair[0] as? Number ?: continue
                val symbol = pair[1] as? String ?: continue
                if (symbol.isEmpty() || symbol.contains('\u0000')) continue
                val xByte = num.toDouble()
                if (!xByte.isFinite() || xByte < 0.0 || xByte > 255.0) continue
                chords.add((xByte / 255.0).toFloat() to symbol)
            }
            return chords
        }

        private fun readUInt16LE(data: ByteArray, offset: Int): Int =
            (data[offset].toInt() and 0xFF) or ((data[offset + 1].toInt() and 0xFF) shl 8)

        private fun readUInt32LE(data: ByteArray, offset: Int): Long =
            (data[offset].toLong() and 0xFFL) or
                ((data[offset + 1].toLong() and 0xFFL) shl 8) or
                ((data[offset + 2].toLong() and 0xFFL) shl 16) or
                ((data[offset + 3].toLong() and 0xFFL) shl 24)

        private fun readFloat32LE(data: ByteArray, offset: Int): Float =
            Float.fromBits(readUInt32LE(data, offset).toInt())
    }
}
