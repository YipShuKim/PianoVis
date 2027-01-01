package com.ypw.pianovis.audio

import java.util.concurrent.atomic.AtomicInteger
import java.util.concurrent.atomic.AtomicLong
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.ceil
import kotlin.math.cos
import kotlin.math.exp
import kotlin.math.ln
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.sin

/**
 * Pre-synthesized acoustic wooden metronome played directly inside the real-time render loop
 * with zero locks, zero heap allocations, and sample-accurate sub-slice delay offsets.
 */
class MetronomeEngine(initialSampleRate: Double = 48_000.0) {

    private class ClickSlot {
        var active: Boolean = false
        var isAccent: Boolean = false
        var sampleIndex: Int = 0
        var delayFrames: Int = 0
        var gain: Float = 0f
    }

    private class ClickBufferStorage(
        val sampleRate: Double,
        val accent: FloatArray,
        val beat: FloatArray,
    )

    private class PrimitiveCommandRing(private val capacity: Int) {
        private val mask = capacity - 1
        private val head = AtomicInteger(0)
        private val tail = AtomicInteger(0)
        private val producerLock = Any()

        // Pre-allocated struct-of-arrays storage (zero allocations on enqueue/drain).
        val kind = IntArray(capacity) // 0 = trigger, 1 = stopAll
        val isAccent = BooleanArray(capacity)
        val volume = FloatArray(capacity)
        val delayFrames = IntArray(capacity)
        val epoch = LongArray(capacity)

        fun enqueue(
            cmdKind: Int,
            accent: Boolean,
            vol: Float,
            delay: Int,
            cmdEpoch: Long,
            synchronizedProducer: Boolean,
        ): Boolean {
            return if (synchronizedProducer) {
                synchronized(producerLock) {
                    enqueueInternal(cmdKind, accent, vol, delay, cmdEpoch)
                }
            } else {
                enqueueInternal(cmdKind, accent, vol, delay, cmdEpoch)
            }
        }

        private fun enqueueInternal(
            cmdKind: Int,
            accent: Boolean,
            vol: Float,
            delay: Int,
            cmdEpoch: Long,
        ): Boolean {
            val currentTail = tail.get()
            val currentHead = head.get()
            if (currentTail - currentHead >= capacity) return false
            val slot = currentTail and mask
            kind[slot] = cmdKind
            isAccent[slot] = accent
            volume[slot] = vol
            delayFrames[slot] = delay
            epoch[slot] = cmdEpoch
            tail.lazySet(currentTail + 1)
            return true
        }

        inline fun drain(consumer: (idx: Int) -> Unit) {
            var currentHead = head.get()
            val currentTail = tail.get()
            var consumed = 0
            while (currentHead != currentTail) {
                val slot = currentHead and mask
                currentHead += 1
                consumer(slot)
                consumed += 1
            }
            if (consumed > 0) {
                head.lazySet(currentHead)
            }
        }
    }

    @Volatile
    private var preparedStorage: ClickBufferStorage

    private val externalRing = PrimitiveCommandRing(COMMAND_CAPACITY)
    private val sequencerRing = PrimitiveCommandRing(COMMAND_CAPACITY)
    private val stopEpoch = AtomicLong(0L)

    // Render-thread exclusive state.
    private val slots = Array(MAX_SLOTS) { ClickSlot() }
    private var rtLastAppliedStopEpoch = 0L

    val currentStopEpoch: Long
        get() = stopEpoch.get()

    init {
        val validRate = if (initialSampleRate > 8_000.0) initialSampleRate else 48_000.0
        preparedStorage = buildStorage(validRate)
    }

    /** Rebuilds the offline woodblock buffers when the output sample rate changes. */
    fun prepare(sampleRate: Double) {
        val validRate = if (sampleRate > 8_000.0) sampleRate else 48_000.0
        if (abs(preparedStorage.sampleRate - validRate) < 1.0) return
        preparedStorage = buildStorage(validRate)
    }

    /** Triggers a woodblock click from any non-real-time thread. */
    fun trigger(isAccent: Boolean, volume: Float = 0.78f, delayFrames: Int = 0) {
        val clamped = volume.coerceIn(0f, 1f)
        if (clamped <= 0.001f) return
        externalRing.enqueue(
            cmdKind = CMD_TRIGGER,
            accent = isAccent,
            vol = clamped,
            delay = delayFrames.coerceAtLeast(0),
            cmdEpoch = stopEpoch.get(),
            synchronizedProducer = true,
        )
    }

    /** Wait-free trigger invoked exclusively by the real-time sequencer thread. */
    fun triggerFromSequencer(
        isAccent: Boolean,
        volume: Float = 0.78f,
        delayFrames: Int = 0,
        epoch: Long,
    ) {
        val clamped = volume.coerceIn(0f, 1f)
        if (clamped <= 0.001f) return
        sequencerRing.enqueue(
            cmdKind = CMD_TRIGGER,
            accent = isAccent,
            vol = clamped,
            delay = delayFrames.coerceAtLeast(0),
            cmdEpoch = epoch,
            synchronizedProducer = false,
        )
    }

    /** Immediately silences active clicks and invalidates queued older sequencer clicks. */
    fun stopAll() {
        val nextEpoch = stopEpoch.incrementAndGet()
        externalRing.enqueue(
            cmdKind = CMD_STOP_ALL,
            accent = false,
            vol = 0f,
            delay = 0,
            cmdEpoch = nextEpoch,
            synchronizedProducer = true,
        )
    }

    /** Immediately clears active click slots on the real-time thread. */
    fun stopAllRealtime() {
        val nextEpoch = stopEpoch.incrementAndGet()
        rtLastAppliedStopEpoch = nextEpoch
        clearSlotsRealtime()
    }

    /**
     * Mixes active woodblock clicks into [left] and [right] buffers (zero allocations).
     * Returns true if any audible samples were added.
     */
    fun renderAdd(
        left: FloatArray,
        right: FloatArray?,
        frameCount: Int,
        masterGain: Float,
    ): Boolean {
        externalRing.drain { idx ->
            when (externalRing.kind[idx]) {
                CMD_TRIGGER -> {
                    if (externalRing.epoch[idx] >= rtLastAppliedStopEpoch) {
                        insertClickRealtime(
                            isAccent = externalRing.isAccent[idx],
                            volume = externalRing.volume[idx],
                            delayFrames = externalRing.delayFrames[idx],
                        )
                    }
                }

                CMD_STOP_ALL -> {
                    clearSlotsRealtime()
                    val ep = externalRing.epoch[idx]
                    if (ep > rtLastAppliedStopEpoch) {
                        rtLastAppliedStopEpoch = ep
                    }
                }
            }
        }

        val latestEpoch = stopEpoch.get()
        sequencerRing.drain { idx ->
            if (sequencerRing.kind[idx] == CMD_TRIGGER) {
                val ep = sequencerRing.epoch[idx]
                if (ep >= rtLastAppliedStopEpoch && ep >= latestEpoch) {
                    insertClickRealtime(
                        isAccent = sequencerRing.isAccent[idx],
                        volume = sequencerRing.volume[idx],
                        delayFrames = sequencerRing.delayFrames[idx],
                    )
                }
            }
        }

        val storage = preparedStorage
        val accentBuf = storage.accent
        val beatBuf = storage.beat
        var renderedAny = false

        for (slotIdx in 0 until MAX_SLOTS) {
            val slot = slots[slotIdx]
            if (!slot.active) continue

            val delay = slot.delayFrames
            if (delay >= frameCount) {
                slot.delayFrames = delay - frameCount
                continue
            }

            val startFrame = if (delay > 0) delay else 0
            slot.delayFrames = 0

            val src = if (slot.isAccent) accentBuf else beatBuf
            val srcLen = src.size
            val gain = slot.gain * masterGain
            var pos = slot.sampleIndex

            if (pos >= srcLen) {
                slot.active = false
                continue
            }

            val copyCount = min(frameCount - startFrame, srcLen - pos)
            if (copyCount > 0) {
                renderedAny = true
                for (offset in 0 until copyCount) {
                    val outIdx = startFrame + offset
                    val sample = src[pos] * gain
                    left[outIdx] += sample
                    if (right != null) {
                        right[outIdx] += sample
                    }
                    pos += 1
                }
            }

            slot.sampleIndex = pos
            if (pos >= srcLen) {
                slot.active = false
            }
        }

        return renderedAny
    }

    private fun insertClickRealtime(isAccent: Boolean, volume: Float, delayFrames: Int) {
        var chosenIndex = 0
        var foundFree = false
        var oldestProgress = -1
        for (i in 0 until MAX_SLOTS) {
            val slot = slots[i]
            if (!slot.active) {
                chosenIndex = i
                foundFree = true
                break
            }
            if (slot.sampleIndex > oldestProgress) {
                oldestProgress = slot.sampleIndex
                chosenIndex = i
            }
        }
        if (!foundFree && oldestProgress < 0) {
            chosenIndex = 0
        }
        val target = slots[chosenIndex]
        target.active = true
        target.isAccent = isAccent
        target.sampleIndex = 0
        target.delayFrames = delayFrames.coerceAtLeast(0)
        target.gain = volume
    }

    private fun clearSlotsRealtime() {
        for (i in 0 until MAX_SLOTS) {
            val slot = slots[i]
            slot.active = false
            slot.sampleIndex = 0
            slot.delayFrames = 0
        }
    }

    companion object {
        private const val MAX_SLOTS = 4
        private const val COMMAND_CAPACITY = 128
        private const val CMD_TRIGGER = 0
        private const val CMD_STOP_ALL = 1

        /** Builds metronome events across [totalDurationSec] for a given BPM and time signature. */
        fun buildBeatsFromMeter(
            totalDurationSec: Double,
            bpm: Double,
            beatsPerMeasure: Int = 4,
            pickupBeats: Int = 0,
        ): List<AudioMetronomeEvent> {
            val safeBpm = bpm.coerceIn(20.0, 320.0)
            val safeMeter = beatsPerMeasure.coerceAtLeast(1)
            val secPerBeat = 60.0 / safeBpm
            val result = ArrayList<AudioMetronomeEvent>()
            var beatIndex = 0
            var time = 0.0
            while (time < totalDurationSec - 1e-4) {
                val adjusted = beatIndex - pickupBeats
                val isAccent = if (adjusted < 0) {
                    beatIndex == 0
                } else {
                    (adjusted % safeMeter) == 0
                }
                result.add(AudioMetronomeEvent(timeSec = time, isAccent = isAccent))
                beatIndex += 1
                time = beatIndex * secPerBeat
            }
            return result
        }

        private fun buildStorage(sampleRate: Double): ClickBufferStorage {
            return ClickBufferStorage(
                sampleRate = sampleRate,
                accent = synthesizeWoodblock(sampleRate, isAccent = true),
                beat = synthesizeWoodblock(sampleRate, isAccent = false),
            )
        }

        private fun synthesizeWoodblock(sampleRate: Double, isAccent: Boolean): FloatArray {
            val durationSec = if (isAccent) 0.064 else 0.054
            val sampleCount = maxOf(64, ceil(sampleRate * durationSec).toInt())
            val output = FloatArray(sampleCount)

            val baseLevel = if (isAccent) 0.54 else 0.36
            val startFreq = if (isAccent) 1580.0 else 1120.0
            val endFreq = if (isAccent) 1180.0 else 820.0
            val bodyDecay = if (isAccent) 0.044 else 0.036
            val overtoneDecay = if (isAccent) 0.024 else 0.018
            val overtoneGain = if (isAccent) 0.38 else 0.24
            val snapGain = if (isAccent) 0.55 else 0.40
            val snapDuration = 0.014

            val snapCenterHz = if (isAccent) 3600.0 else 2600.0
            val snapQ = 2.6
            val omega = 2.0 * PI * min(snapCenterHz, sampleRate * 0.44) / sampleRate
            val alpha = sin(omega) / (2.0 * snapQ)
            val a0 = 1.0 + alpha
            val b0 = alpha / a0
            val b2 = -alpha / a0
            val a1 = (-2.0 * cos(omega)) / a0
            val a2 = (1.0 - alpha) / a0

            var bpZ1 = 0.0
            var bpZ2 = 0.0
            var rngState: Int = if (isAccent) 0x7A4D2C91 else 0x5B2E91C3
            var bodyPhase = 0.0
            var overtonePhase = 0.0

            val bodyDecayRate = ln(0.0001) / bodyDecay
            val overtoneDecayRate = ln(0.0001) / overtoneDecay
            val snapDecayRate = ln(0.0001) / 0.011

            for (idx in 0 until sampleCount) {
                val timeSec = idx.toDouble() / sampleRate

                val bodyGlideRatio = min(1.0, timeSec / 0.010)
                val bodyFreq = startFreq * (endFreq / startFreq).pow(bodyGlideRatio)
                bodyPhase += bodyFreq / sampleRate
                if (bodyPhase >= 1.0) bodyPhase -= 1.0

                val tri = 4.0 * abs(bodyPhase - 0.5) - 1.0
                val bodyEnv = if (timeSec < 0.0012) {
                    timeSec / 0.0012
                } else {
                    exp(bodyDecayRate * (timeSec - 0.0012))
                }

                val overtoneGlideRatio = min(1.0, timeSec / 0.008)
                val overtoneFreq =
                    (startFreq * 2.42) * ((endFreq * 2.35) / (startFreq * 2.42)).pow(overtoneGlideRatio)
                overtonePhase += 2.0 * PI * overtoneFreq / sampleRate
                if (overtonePhase > 2.0 * PI) overtonePhase -= 2.0 * PI
                val overtoneEnv = if (timeSec < 0.001) {
                    timeSec / 0.001
                } else {
                    exp(overtoneDecayRate * (timeSec - 0.001))
                }

                var snapSample = 0.0
                if (timeSec < snapDuration) {
                    rngState = rngState * 1664525 + 1013904223
                    val white = ((rngState.toLong() and 0xFFFFFFFFL).toDouble() / 4294967295.0) * 2.0 - 1.0
                    val shapedNoise = white * (1.0 - timeSec / snapDuration).pow(2.4)
                    val filtered = b0 * shapedNoise + bpZ1
                    bpZ1 = -a1 * filtered + bpZ2
                    bpZ2 = b2 * shapedNoise - a2 * filtered
                    val snapEnv = exp(snapDecayRate * timeSec)
                    snapSample = filtered * snapEnv * snapGain
                }

                val combined = baseLevel * (
                    tri * bodyEnv +
                        sin(overtonePhase) * overtoneEnv * overtoneGain +
                        snapSample
                    )
                output[idx] = combined.coerceIn(-1.0, 1.0).toFloat()
            }

            return output
        }
    }
}
