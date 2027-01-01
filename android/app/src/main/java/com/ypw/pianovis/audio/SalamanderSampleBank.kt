package com.ypw.pianovis.audio

import android.content.Context
import android.media.AudioFormat
import android.media.MediaCodec
import android.media.MediaExtractor
import android.media.MediaFormat
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.yield
import java.io.File
import java.nio.ByteOrder
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicInteger
import java.util.concurrent.atomic.AtomicReferenceArray
import kotlin.math.abs
import kotlin.math.pow

/**
 * Decodes and caches all 30 bundled Salamander grand piano MP3 samples using Android
 * `MediaExtractor` + `MediaCodec`.
 *
 * Samples are stored as compact 16-bit signed PCM (`ShortArray`) with chunked accumulation,
 * sequential decoding, leading encoder silence trimming, trailing near-silence trimming, and a
 * smooth duration cap so the full 30-sample stereo bank uses ~28-33 MB instead of ~150+ MB.
 * Middle octaves load first so repertoire upgrades from the additive synth fallback quickly.
 */
class SalamanderSampleBank {

    class DecodedSample(
        val midi: Int,
        val sampleRate: Double,
        val frameCount: Int,
        val isStereo: Boolean,
        val left: ShortArray,
        val right: ShortArray,
    ) {
        companion object {
            /** Convenience constructor for tests or callers with normalized float PCM. */
            fun fromFloats(
                midi: Int,
                sampleRate: Double,
                left: FloatArray,
                right: FloatArray? = null,
            ): DecodedSample {
                val frames = left.size
                val isStereo = right != null && right.size == frames
                val leftShorts = ShortArray(frames) { idx ->
                    (left[idx].coerceIn(-1f, 1f) * 32767f).toInt().toShort()
                }
                val rightShorts = if (isStereo) {
                    ShortArray(frames) { idx ->
                        (right!![idx].coerceIn(-1f, 1f) * 32767f).toInt().toShort()
                    }
                } else {
                    leftShorts
                }
                return DecodedSample(
                    midi = midi,
                    sampleRate = sampleRate,
                    frameCount = frames,
                    isStereo = isStereo,
                    left = leftShorts,
                    right = rightShorts,
                )
            }
        }
    }

    data class SampleSpec(val name: String, val midi: Int)

    private val slotArray = AtomicReferenceArray<DecodedSample?>(LOAD_PRIORITY_SAMPLES.size)
    private val loadingStarted = AtomicBoolean(false)
    private val defaultScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    private val _loadedSampleCount = MutableStateFlow(0)
    val loadedSampleCount: StateFlow<Int> = _loadedSampleCount.asStateFlow()

    private val _isCoreReady = MutableStateFlow(false)
    val isCoreReady: StateFlow<Boolean> = _isCoreReady.asStateFlow()

    private val _isLoadFinished = MutableStateFlow(false)
    val isLoadFinished: StateFlow<Boolean> = _isLoadFinished.asStateFlow()

    val totalSampleCount: Int = LOAD_PRIORITY_SAMPLES.size

    /**
     * Asynchronously decodes all available Salamander MP3 files under `assets/NativeData/audio/salamander/`.
     * Decodes sequentially on IO to keep peak Java heap and CPU pressure low during cold start.
     */
    fun loadSamplesAsync(
        context: Context,
        scope: CoroutineScope? = null,
        onCoreReady: (() -> Unit)? = null,
        onComplete: ((loadedCount: Int) -> Unit)? = null,
    ) {
        if (!loadingStarted.compareAndSet(false, true)) {
            if (_isCoreReady.value) onCoreReady?.invoke()
            return
        }
        val appContext = runCatching { context.applicationContext }.getOrNull() ?: context
        val targetScope = scope ?: defaultScope

        targetScope.launch(Dispatchers.IO) {
            val coreTriggered = AtomicBoolean(false)
            val counter = AtomicInteger(0)

            for ((slotIndex, spec) in LOAD_PRIORITY_SAMPLES.withIndex()) {
                val decoded = decodeAssetMp3(appContext, spec)
                if (decoded != null) {
                    slotArray.set(slotIndex, decoded)
                    val count = counter.incrementAndGet()
                    _loadedSampleCount.value = count
                    if (count >= CORE_READY_THRESHOLD && coreTriggered.compareAndSet(false, true)) {
                        _isCoreReady.value = true
                        onCoreReady?.invoke()
                    }
                }
                yield()
            }

            val finalCount = counter.get()
            if (finalCount > 0 && !_isCoreReady.value) {
                _isCoreReady.value = true
                onCoreReady?.invoke()
            }
            _isLoadFinished.value = true
            onComplete?.invoke(finalCount)
        }
    }

    /** Installs a pre-decoded sample directly (used by unit tests or offline loaders). */
    fun installSampleForTest(slotIndex: Int, sample: DecodedSample) {
        if (slotIndex !in 0 until LOAD_PRIORITY_SAMPLES.size) return
        val wasNull = slotArray.getAndSet(slotIndex, sample) == null
        if (wasNull) {
            val next = _loadedSampleCount.value + 1
            _loadedSampleCount.value = next
            if (next >= CORE_READY_THRESHOLD) {
                _isCoreReady.value = true
            }
        }
    }

    /** Wait-free, allocation-free lookup for the nearest decoded sample within semitone range. */
    fun findNearestSampleIndex(
        targetMidi: Int,
        maxPitchShiftSemitones: Int = MAX_PITCH_SHIFT_SEMITONES,
    ): Int {
        var bestIdx = -1
        var bestDist = maxPitchShiftSemitones + 1
        val count = LOAD_PRIORITY_SAMPLES.size
        for (idx in 0 until count) {
            val sample = slotArray.get(idx) ?: continue
            val dist = abs(sample.midi - targetMidi)
            if (dist < bestDist) {
                bestDist = dist
                bestIdx = idx
                if (dist == 0) break
            }
        }
        return bestIdx
    }

    fun sampleAt(index: Int): DecodedSample? {
        if (index < 0 || index >= LOAD_PRIORITY_SAMPLES.size) return null
        return slotArray.get(index)
    }

    fun clear() {
        for (i in 0 until LOAD_PRIORITY_SAMPLES.size) {
            slotArray.set(i, null)
        }
        loadingStarted.set(false)
        _loadedSampleCount.value = 0
        _isCoreReady.value = false
        _isLoadFinished.value = false
    }

    private fun decodeAssetMp3(context: Context, spec: SampleSpec): DecodedSample? {
        val assetPath = "$SALAMANDER_ASSET_DIR/${spec.name}.mp3"
        val extractor = MediaExtractor()
        var tempFile: File? = null
        try {
            val configured = try {
                context.assets.openFd(assetPath).use { afd ->
                    extractor.setDataSource(afd.fileDescriptor, afd.startOffset, afd.length)
                }
                true
            } catch (_: Throwable) {
                false
            }
            if (!configured) {
                val copied = tryCopyAssetToTemp(context, assetPath, spec.name) ?: return null
                tempFile = copied
                extractor.setDataSource(copied.absolutePath)
            }
            return decodeExtractor(extractor, spec.midi)
        } catch (_: Throwable) {
            return null
        } finally {
            runCatching { extractor.release() }
            runCatching { tempFile?.delete() }
        }
    }

    private fun tryCopyAssetToTemp(context: Context, assetPath: String, name: String): File? {
        return try {
            val dir = context.cacheDir ?: return null
            val outFile = File(dir, "pv_sal_${name}.mp3")
            context.assets.open(assetPath).use { input ->
                outFile.outputStream().use { output -> input.copyTo(output) }
            }
            outFile
        } catch (_: Throwable) {
            null
        }
    }

    /** Chunked fixed-size accumulator eliminating 1.5x giant array reallocation spikes. */
    private class ShortChunkAccumulator(private val chunkSize: Int) {
        private val chunks = ArrayList<ShortArray>(16)
        private var currentChunk = ShortArray(chunkSize)
        private var writeOffset = 0
        var size = 0
            private set

        fun append(value: Short) {
            if (writeOffset == chunkSize) {
                chunks.add(currentChunk)
                currentChunk = ShortArray(chunkSize)
                writeOffset = 0
            }
            currentChunk[writeOffset++] = value
            size += 1
        }

        fun get(index: Int): Short {
            val chunkIdx = index / chunkSize
            val offset = index % chunkSize
            return if (chunkIdx < chunks.size) chunks[chunkIdx][offset] else currentChunk[offset]
        }

        fun copyRangeToExact(start: Int, endExclusive: Int): ShortArray {
            val length = (endExclusive - start).coerceAtLeast(0)
            val result = ShortArray(length)
            var dst = 0
            var src = start
            while (dst < length) {
                val chunkIdx = src / chunkSize
                val offset = src % chunkSize
                val buf = if (chunkIdx < chunks.size) chunks[chunkIdx] else currentChunk
                val available = minOf(chunkSize - offset, length - dst)
                System.arraycopy(buf, offset, result, dst, available)
                src += available
                dst += available
            }
            return result
        }

        fun clear() {
            chunks.clear()
        }
    }

    private fun decodeExtractor(extractor: MediaExtractor, midi: Int): DecodedSample? {
        var trackIndex = -1
        var trackFormat: MediaFormat? = null
        for (i in 0 until extractor.trackCount) {
            val fmt = extractor.getTrackFormat(i)
            val mime = fmt.getString(MediaFormat.KEY_MIME) ?: continue
            if (mime.startsWith("audio/")) {
                trackIndex = i
                trackFormat = fmt
                break
            }
        }
        if (trackIndex < 0 || trackFormat == null) return null

        val mime = trackFormat.getString(MediaFormat.KEY_MIME) ?: return null
        extractor.selectTrack(trackIndex)

        var codec: MediaCodec? = null
        val leftAcc = ShortChunkAccumulator(CHUNK_FRAMES)
        val rightAcc = ShortChunkAccumulator(CHUNK_FRAMES)
        try {
            codec = MediaCodec.createDecoderByType(mime)
            codec.configure(trackFormat, null, null, 0)
            codec.start()

            var outputFormat = codec.outputFormat
            var sampleRate = readIntOrDefault(outputFormat, MediaFormat.KEY_SAMPLE_RATE, 44_100)
            var channelCount = readIntOrDefault(outputFormat, MediaFormat.KEY_CHANNEL_COUNT, 2)
            var pcmEncoding = readIntOrDefault(
                outputFormat,
                MediaFormat.KEY_PCM_ENCODING,
                AudioFormat.ENCODING_PCM_16BIT,
            )

            // Cap decode length (allowing up to 80 ms leading encoder silence) to save CPU & RAM.
            var maxDecodeFrames = ((sampleRate * (MAX_SAMPLE_DURATION_SEC + 0.08))).toInt()
            var totalFrames = 0

            val bufferInfo = MediaCodec.BufferInfo()
            var inputDone = false
            var outputDone = false
            val timeoutUs = 10_000L

            while (!outputDone) {
                if (!inputDone) {
                    val inIndex = codec.dequeueInputBuffer(timeoutUs)
                    if (inIndex >= 0) {
                        val inBuffer = codec.getInputBuffer(inIndex)
                        if (inBuffer != null) {
                            inBuffer.clear()
                            val readSize = extractor.readSampleData(inBuffer, 0)
                            if (readSize < 0 || totalFrames >= maxDecodeFrames) {
                                codec.queueInputBuffer(
                                    inIndex,
                                    0,
                                    0,
                                    0L,
                                    MediaCodec.BUFFER_FLAG_END_OF_STREAM,
                                )
                                inputDone = true
                            } else {
                                codec.queueInputBuffer(inIndex, 0, readSize, extractor.sampleTime, 0)
                                extractor.advance()
                            }
                        }
                    }
                }

                val outIndex = codec.dequeueOutputBuffer(bufferInfo, timeoutUs)
                when {
                    outIndex == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED -> {
                        outputFormat = codec.outputFormat
                        sampleRate = readIntOrDefault(outputFormat, MediaFormat.KEY_SAMPLE_RATE, sampleRate)
                        channelCount = readIntOrDefault(outputFormat, MediaFormat.KEY_CHANNEL_COUNT, channelCount)
                        pcmEncoding = readIntOrDefault(
                            outputFormat,
                            MediaFormat.KEY_PCM_ENCODING,
                            AudioFormat.ENCODING_PCM_16BIT,
                        )
                        maxDecodeFrames = ((sampleRate * (MAX_SAMPLE_DURATION_SEC + 0.08))).toInt()
                    }

                    outIndex >= 0 -> {
                        val outBuffer = codec.getOutputBuffer(outIndex)
                        if (outBuffer != null && bufferInfo.size > 0 && totalFrames < maxDecodeFrames) {
                            outBuffer.position(bufferInfo.offset)
                            outBuffer.limit(bufferInfo.offset + bufferInfo.size)
                            outBuffer.order(ByteOrder.nativeOrder())

                            val isFloat = pcmEncoding == AudioFormat.ENCODING_PCM_FLOAT
                            val bytesPerSample = if (isFloat) 4 else 2
                            val ch = channelCount.coerceAtLeast(1)
                            val rawFrames = bufferInfo.size / (bytesPerSample * ch)
                            val framesToRead = minOf(rawFrames, maxDecodeFrames - totalFrames)

                            if (framesToRead > 0) {
                                if (isFloat) {
                                    val floatView = outBuffer.asFloatBuffer()
                                    if (ch >= 2) {
                                        for (f in 0 until framesToRead) {
                                            leftAcc.append(floatToShort(floatView.get()))
                                            rightAcc.append(floatToShort(floatView.get()))
                                            for (extra in 2 until ch) floatView.get()
                                        }
                                    } else {
                                        for (f in 0 until framesToRead) {
                                            leftAcc.append(floatToShort(floatView.get()))
                                        }
                                    }
                                } else {
                                    val shortView = outBuffer.asShortBuffer()
                                    if (ch >= 2) {
                                        for (f in 0 until framesToRead) {
                                            leftAcc.append(shortView.get())
                                            rightAcc.append(shortView.get())
                                            for (extra in 2 until ch) shortView.get()
                                        }
                                    } else {
                                        for (f in 0 until framesToRead) {
                                            leftAcc.append(shortView.get())
                                        }
                                    }
                                }
                                totalFrames += framesToRead
                            }
                        }
                        codec.releaseOutputBuffer(outIndex, false)
                        if ((bufferInfo.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM) != 0 || totalFrames >= maxDecodeFrames) {
                            outputDone = true
                        }
                    }
                }
            }

            if (totalFrames <= 64 || sampleRate <= 8_000) return null

            val isStereo = channelCount >= 2 && rightAcc.size >= totalFrames

            // Trim MP3 encoder leading silence (up to 65 ms) for crisp key response.
            val maxTrimFrames = minOf(totalFrames - 64, (sampleRate * 0.065).toInt())
            var firstAudible = 0
            for (idx in 0 until maxTrimFrames) {
                val ampL = abs(leftAcc.get(idx).toInt())
                val ampR = if (isStereo) abs(rightAcc.get(idx).toInt()) else 0
                if (ampL >= LEADING_SILENCE_THRESHOLD_INT16 || ampR >= LEADING_SILENCE_THRESHOLD_INT16) {
                    firstAudible = idx
                    break
                }
            }
            val trimStart = maxOf(0, firstAudible - 16)

            // Trim trailing near-silence past 1.5s to shrink long silent decay tails cleanly.
            val minKeepEnd = minOf(totalFrames, trimStart + (sampleRate * 1.5).toInt())
            val cappedEnd = minOf(totalFrames, trimStart + (sampleRate * MAX_SAMPLE_DURATION_SEC).toInt())
            var trimEnd = cappedEnd
            var idx = cappedEnd - 1
            while (idx > minKeepEnd) {
                val ampL = abs(leftAcc.get(idx).toInt())
                val ampR = if (isStereo) abs(rightAcc.get(idx).toInt()) else 0
                if (ampL >= TRAILING_SILENCE_THRESHOLD_INT16 || ampR >= TRAILING_SILENCE_THRESHOLD_INT16) {
                    trimEnd = minOf(cappedEnd, idx + 256)
                    break
                }
                idx -= 8
            }
            if (idx <= minKeepEnd) {
                trimEnd = minKeepEnd
            }

            val finalFrames = trimEnd - trimStart
            if (finalFrames <= 64) return null

            val trimmedLeft = leftAcc.copyRangeToExact(trimStart, trimEnd)
            val trimmedRight = if (isStereo) rightAcc.copyRangeToExact(trimStart, trimEnd) else trimmedLeft

            return DecodedSample(
                midi = midi,
                sampleRate = sampleRate.toDouble(),
                frameCount = finalFrames,
                isStereo = isStereo,
                left = trimmedLeft,
                right = trimmedRight,
            )
        } finally {
            leftAcc.clear()
            rightAcc.clear()
            runCatching { codec?.stop() }
            runCatching { codec?.release() }
        }
    }

    private fun floatToShort(value: Float): Short {
        return (value.coerceIn(-1f, 1f) * 32767f).toInt().toShort()
    }

    private fun readIntOrDefault(format: MediaFormat, key: String, default: Int): Int {
        return if (format.containsKey(key)) format.getInteger(key) else default
    }

    /** Acoustic piano helper parameters shared by the additive synth fallback. */
    object AdditivePianoSynth {
        const val MIN_PIANO_MIDI = 21
        const val MAX_PIANO_MIDI = 108

        fun midiToPan(midi: Int): Double {
            val norm = (midi - MIN_PIANO_MIDI).toDouble() / (MAX_PIANO_MIDI - MIN_PIANO_MIDI).toDouble()
            return (norm * 1.1 - 0.55).coerceIn(-0.55, 0.55)
        }

        fun midiToDecaySeconds(midi: Int): Double {
            val norm = ((midi - MIN_PIANO_MIDI).toDouble() / (MAX_PIANO_MIDI - MIN_PIANO_MIDI).toDouble())
                .coerceIn(0.0, 1.0)
            return 5.1 * (0.8 / 5.1).pow(norm.pow(0.9))
        }

        fun midiToInharmonicity(midi: Int): Double {
            val norm = ((midi - MIN_PIANO_MIDI).toDouble() / (MAX_PIANO_MIDI - MIN_PIANO_MIDI).toDouble())
                .coerceIn(0.0, 1.0)
            return 0.0001 + 0.0014 * norm.pow(2.1)
        }
    }

    companion object {
        const val SALAMANDER_ASSET_DIR = "NativeData/audio/salamander"
        const val MAX_PITCH_SHIFT_SEMITONES = 9
        const val CORE_READY_THRESHOLD = 10
        const val INV_INT16 = 1f / 32768f

        private const val CHUNK_FRAMES = 16_384
        private const val MAX_SAMPLE_DURATION_SEC = 6.5
        // ~0.00045 normalized amplitude (~-67 dB)
        private const val LEADING_SILENCE_THRESHOLD_INT16 = 15
        // ~0.00090 normalized amplitude (~-61 dB) for quiet tail trimming
        private const val TRAILING_SILENCE_THRESHOLD_INT16 = 30

        /**
         * Middle-octave-first priority matching iOS `PianoAudioEngine.loadPrioritySamples`.
         */
        val LOAD_PRIORITY_SAMPLES: List<SampleSpec> = listOf(
            SampleSpec("C4", 60), SampleSpec("Fs4", 66), SampleSpec("Ds4", 63), SampleSpec("A4", 69),
            SampleSpec("C5", 72), SampleSpec("Fs5", 78), SampleSpec("Ds5", 75), SampleSpec("A5", 81),
            SampleSpec("C3", 48), SampleSpec("Fs3", 54), SampleSpec("Ds3", 51), SampleSpec("A3", 57),
            SampleSpec("C6", 84),
            SampleSpec("C2", 36), SampleSpec("Fs2", 42), SampleSpec("Ds2", 39), SampleSpec("A2", 45),
            SampleSpec("Ds6", 87), SampleSpec("Fs6", 90), SampleSpec("A6", 93), SampleSpec("C7", 96),
            SampleSpec("A1", 33), SampleSpec("Fs1", 30), SampleSpec("Ds1", 27), SampleSpec("C1", 24),
            SampleSpec("A0", 21), SampleSpec("Ds7", 99), SampleSpec("Fs7", 102), SampleSpec("A7", 105),
            SampleSpec("C8", 108),
        )
    }
}
