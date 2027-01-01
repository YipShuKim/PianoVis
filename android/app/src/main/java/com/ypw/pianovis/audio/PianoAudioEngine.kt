package com.ypw.pianovis.audio

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioTrack
import android.os.Handler
import android.os.Looper
import android.os.Process
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicInteger
import java.util.concurrent.atomic.AtomicReference
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.ceil
import kotlin.math.cos
import kotlin.math.exp
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.sin
import kotlin.math.sqrt
import kotlin.math.tanh

/**
 * Low-latency 64-voice polyphonic real-time piano audio engine with Salamander concert grand
 * sampling, additive synth fallback, 3-pedal modeling (sustain, sostenuto, una corda), lightweight
 * stereo concert-hall reverb, solfège singing voice, woodblock metronome, and strict test-mute
 * isolation.
 *
 * Hot audio render loop contract: zero locks and zero heap allocations.
 */
class PianoAudioEngine(
    context: Context? = null,
    override val testMuted: Boolean = false,
    initialSampleRate: Int = DEFAULT_SAMPLE_RATE,
    val sampleBank: SalamanderSampleBank = SalamanderSampleBank(),
    val solfegeEngine: SolfegeVoiceEngine = SolfegeVoiceEngine(initialSampleRate.toDouble()),
    val metronomeEngine: MetronomeEngine = MetronomeEngine(initialSampleRate.toDouble()),
) : PlaybackAudioController {

    private class Voice {
        var active: Boolean = false
        var isSample: Boolean = false
        var midi: Int = 60
        var detuneCents: Double = 0.0
        var voiceOrder: Long = 0L
        var isPressed: Boolean = false
        var heldByPedal: Boolean = false
        var heldBySostenuto: Boolean = false
        var isReleasing: Boolean = false
        var hasAutoRelease: Boolean = false
        var autoReleaseFrame: Long = 0L

        var sampleSlotIndex: Int = 0
        var readPosition: Double = 0.0
        var readIncrement: Double = 1.0

        var gain: Float = 0f
        var attackEnv: Float = 0f
        var attackStep: Float = 0.02f
        var releaseEnv: Float = 1f
        var releaseDecayFactor: Float = 0.999f
        var restrikeStep: Float = 0f
        var panLeft: Float = 0.707f
        var panRight: Float = 0.707f
        var baseFilterAlpha: Float = 1f
        var filterAlpha: Float = 1f
        var filterStateL: Float = 0f
        var filterStateR: Float = 0f

        var phase1: Double = 0.0
        var phase2: Double = 0.0
        var phase3: Double = 0.0
        var phase4: Double = 0.0
        var phase6: Double = 0.0
        var inc1: Double = 0.0
        var inc2: Double = 0.0
        var inc3: Double = 0.0
        var inc4: Double = 0.0
        var inc6: Double = 0.0
        var env1: Float = 1f
        var env2: Float = 0.42f
        var env3: Float = 0.21f
        var env4: Float = 0.11f
        var env6: Float = 0.045f
        var decay1: Float = 0.9999f
        var decay2: Float = 0.9998f
        var decay3: Float = 0.9997f
        var decay4: Float = 0.9995f
        var decay6: Float = 0.9993f
        var hammerFramesRemaining: Int = 0
        var hammerGain: Float = 0f
        var hammerNoiseSeed: Int = 0x13579BDF
    }

    /** Flat primitive arrays read wait-free on the real-time render thread. */
    private class CompiledTimeline(
        val noteCount: Int,
        val noteStartSec: DoubleArray,
        val noteDurSec: DoubleArray,
        val noteMidi: IntArray,
        val noteHand: IntArray, // 0 = BOTH, 1 = RIGHT, 2 = LEFT
        val noteVel: FloatArray,
        val noteDetune: FloatArray,
        val pedalCount: Int,
        val pedalTimeSec: DoubleArray,
        val pedalActive: BooleanArray,
        val pedalKind: IntArray, // 0 = SUSTAIN, 1 = SOSTENUTO, 2 = UNA_CORDA
        val leadCount: Int,
        val leadStartSec: DoubleArray,
        val leadDurSec: DoubleArray,
        val leadMidi: IntArray,
        val leadHand: IntArray,
        val leadFixedSyl: IntArray,
        val leadMovableSyl: IntArray,
        val leadVel: FloatArray,
        val metroCount: Int,
        val metroTimeSec: DoubleArray,
        val metroAccent: BooleanArray,
        val totalDurationSec: Double,
        val baseBpm: Double,
    )

    /** Pre-allocated struct-of-arrays MPSC command ring (lock-free consumer, zero allocations). */
    private class CommandRing(private val capacity: Int) {
        private val mask = capacity - 1
        private val head = AtomicInteger(0)
        private val tail = AtomicInteger(0)
        private val producerLock = Any()

        val kind = IntArray(capacity)
        val midi = IntArray(capacity)
        val velocity = FloatArray(capacity)
        val durationSec = DoubleArray(capacity)
        val detuneCents = DoubleArray(capacity)
        val flag1 = BooleanArray(capacity)
        val flag2 = BooleanArray(capacity)
        val flag3 = BooleanArray(capacity)
        val mode1 = IntArray(capacity)
        val timeSec = DoubleArray(capacity)
        val tempoScale = DoubleArray(capacity)

        fun enqueue(
            cmdKind: Int,
            cmdMidi: Int = 60,
            cmdVel: Float = 0.72f,
            cmdDur: Double = 0.0,
            cmdDetune: Double = 0.0,
            f1: Boolean = false,
            f2: Boolean = false,
            f3: Boolean = false,
            m1: Int = 0,
            tSec: Double = 0.0,
            tScale: Double = 1.0,
        ): Boolean {
            synchronized(producerLock) {
                val curTail = tail.get()
                val curHead = head.get()
                if (curTail - curHead >= capacity) return false
                val slot = curTail and mask
                kind[slot] = cmdKind
                midi[slot] = cmdMidi
                velocity[slot] = cmdVel
                durationSec[slot] = cmdDur
                detuneCents[slot] = cmdDetune
                flag1[slot] = f1
                flag2[slot] = f2
                flag3[slot] = f3
                mode1[slot] = m1
                timeSec[slot] = tSec
                tempoScale[slot] = tScale
                tail.lazySet(curTail + 1)
                return true
            }
        }

        inline fun drain(consumer: (slot: Int) -> Unit) {
            var curHead = head.get()
            val curTail = tail.get()
            var consumed = 0
            while (curHead != curTail) {
                consumer(curHead and mask)
                curHead += 1
                consumed += 1
            }
            if (consumed > 0) {
                head.lazySet(curHead)
            }
        }
    }

    /** Zero-allocation stereo Freeverb hall reverb (8 combs + 4 allpasses per channel). */
    private class HallReverb(initialSampleRate: Double) {
        private var sampleRate = 48_000.0
        private lateinit var combBufL: Array<FloatArray>
        private lateinit var combBufR: Array<FloatArray>
        private val combIdxL = IntArray(8)
        private val combIdxR = IntArray(8)
        private val combStoreL = FloatArray(8)
        private val combStoreR = FloatArray(8)

        private lateinit var allpassBufL: Array<FloatArray>
        private lateinit var allpassBufR: Array<FloatArray>
        private val allpassIdxL = IntArray(4)
        private val allpassIdxR = IntArray(4)

        init {
            prepare(initialSampleRate)
        }

        fun prepare(newSampleRate: Double) {
            val validRate = if (newSampleRate > 8_000.0) newSampleRate else 48_000.0
            sampleRate = validRate
            val scale = validRate / 44_100.0
            combBufL = Array(8) { i -> FloatArray(max(16, (COMB_TUNINGS[i] * scale).toInt())) }
            combBufR = Array(8) { i -> FloatArray(max(16, ((COMB_TUNINGS[i] + STEREO_SPREAD) * scale).toInt())) }
            allpassBufL = Array(4) { i -> FloatArray(max(8, (ALLPASS_TUNINGS[i] * scale).toInt())) }
            allpassBufR = Array(4) { i -> FloatArray(max(8, ((ALLPASS_TUNINGS[i] + STEREO_SPREAD) * scale).toInt())) }
            clear()
        }

        fun clear() {
            for (i in 0 until 8) {
                combBufL[i].fill(0f)
                combBufR[i].fill(0f)
                combIdxL[i] = 0
                combIdxR[i] = 0
                combStoreL[i] = 0f
                combStoreR[i] = 0f
            }
            for (i in 0 until 4) {
                allpassBufL[i].fill(0f)
                allpassBufR[i].fill(0f)
                allpassIdxL[i] = 0
                allpassIdxR[i] = 0
            }
        }

        fun processStereo(
            left: FloatArray,
            right: FloatArray,
            frameCount: Int,
            sustainActive: Boolean,
        ) {
            val feedback = if (sustainActive) SUSTAIN_FEEDBACK else BASE_FEEDBACK
            val damp1 = DAMPING
            val damp2 = 1f - damp1
            val wet = if (sustainActive) SUSTAIN_WET_MIX else BASE_WET_MIX
            val dry = 1f - wet * 0.35f

            for (frame in 0 until frameCount) {
                val dryL = left[frame]
                val dryR = right[frame]
                val input = (dryL + dryR) * INPUT_GAIN

                var accL = 0f
                var accR = 0f

                for (c in 0 until 8) {
                    val bufL = combBufL[c]
                    val idxL = combIdxL[c]
                    val outL = bufL[idxL]
                    val sL = outL * damp2 + combStoreL[c] * damp1
                    combStoreL[c] = sL
                    bufL[idxL] = input + sL * feedback
                    val nextL = idxL + 1
                    combIdxL[c] = if (nextL >= bufL.size) 0 else nextL
                    accL += outL

                    val bufR = combBufR[c]
                    val idxR = combIdxR[c]
                    val outR = bufR[idxR]
                    val sR = outR * damp2 + combStoreR[c] * damp1
                    combStoreR[c] = sR
                    bufR[idxR] = input + sR * feedback
                    val nextR = idxR + 1
                    combIdxR[c] = if (nextR >= bufR.size) 0 else nextR
                    accR += outR
                }

                for (a in 0 until 4) {
                    val bufL = allpassBufL[a]
                    val idxL = allpassIdxL[a]
                    val bOutL = bufL[idxL]
                    bufL[idxL] = accL + bOutL * ALLPASS_FEEDBACK
                    accL = bOutL - accL
                    val nextL = idxL + 1
                    allpassIdxL[a] = if (nextL >= bufL.size) 0 else nextL

                    val bufR = allpassBufR[a]
                    val idxR = allpassIdxR[a]
                    val bOutR = bufR[idxR]
                    bufR[idxR] = accR + bOutR * ALLPASS_FEEDBACK
                    accR = bOutR - accR
                    val nextR = idxR + 1
                    allpassIdxR[a] = if (nextR >= bufR.size) 0 else nextR
                }

                left[frame] = dryL * dry + accL * wet
                right[frame] = dryR * dry + accR * wet
            }
        }

        private companion object {
            val COMB_TUNINGS = intArrayOf(1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617)
            val ALLPASS_TUNINGS = intArrayOf(556, 441, 341, 225)
            const val STEREO_SPREAD = 23
            const val INPUT_GAIN = 0.015f
            const val BASE_FEEDBACK = 0.80f
            const val SUSTAIN_FEEDBACK = 0.84f
            const val DAMPING = 0.32f
            const val ALLPASS_FEEDBACK = 0.5f
            const val BASE_WET_MIX = 0.19f
            const val SUSTAIN_WET_MIX = 0.24f
        }
    }

    /** Optional callback invoked when the score timeline reaches the end. */
    @Volatile
    var onPlaybackEnded: (() -> Unit)? = null

    /** Optional callback invoked when audio focus asks the UI/engine to pause or resume. */
    @Volatile
    var onAudioInterruption: ((paused: Boolean, permanentLoss: Boolean) -> Unit)? = null

    override val loadedSampleCount: StateFlow<Int> = sampleBank.loadedSampleCount

    private val _engineMode = MutableStateFlow(AudioEngineMode.SALAMANDER)
    override val engineMode: StateFlow<AudioEngineMode> = _engineMode.asStateFlow()

    @Volatile
    private var rtEngineMode: AudioEngineMode = AudioEngineMode.SALAMANDER

    @Volatile
    private var masterVolume: Float = 0.85f

    @Volatile
    private var focusDuckGain: Float = 1.0f

    @Volatile
    private var metronomeVolume: Float = 0.78f

    @Volatile
    private var vocalMode: AudioVocalMode = AudioVocalMode.OFF

    @Volatile
    private var currentSampleRate: Double = initialSampleRate.toDouble().coerceAtLeast(8_000.0)

    private val runningFlag = AtomicBoolean(false)
    private val releasedFlag = AtomicBoolean(false)
    override val isRunning: Boolean
        get() = runningFlag.get()

    private val pendingTimelineRef = AtomicReference<CompiledTimeline?>(null)
    private val commandRing = CommandRing(COMMAND_CAPACITY)

    private val appContext: Context? = context?.let {
        runCatching { it.applicationContext }.getOrNull() ?: it
    }

    private val mainHandler: Handler? = runCatching { Handler(Looper.getMainLooper()) }.getOrNull()
    private val playbackEndedRunnable = Runnable { onPlaybackEnded?.invoke() }

    private val audioFocusManager: AudioFocusManager? = if (!testMuted && appContext != null) {
        AudioFocusManager(
            context = appContext,
            testMuted = false,
            callbacks = object : AudioFocusManager.Callbacks {
                override fun onPauseRequested(permanentLoss: Boolean) {
                    if (permanentLoss) {
                        stopAll(fadeOut = false)
                    } else {
                        pause()
                    }
                    onAudioInterruption?.invoke(true, permanentLoss)
                }

                override fun onFocusRegained() {
                    onAudioInterruption?.invoke(false, false)
                }

                override fun onDuckChanged(ducked: Boolean) {
                    focusDuckGain = if (ducked) 0.28f else 1.0f
                }
            },
        )
    } else {
        null
    }

    // Virtual monotonic clock used strictly when testMuted == true.
    @Volatile
    private var virtualPlaying: Boolean = false

    @Volatile
    private var virtualTempoScale: Double = 1.0

    @Volatile
    private var virtualAnchorTimeSec: Double = 0.0

    @Volatile
    private var virtualAnchorNanoTime: Long = System.nanoTime()

    @Volatile
    private var virtualTotalDurationSec: Double = 0.0

    // Wait-free playback clock telemetry published by the real-time render thread.
    @Volatile
    private var telemetryTimeSec: Double = 0.0

    @Volatile
    private var telemetryPlaying: Boolean = false

    @Volatile
    private var telemetryTempoScale: Double = 1.0

    @Volatile
    private var telemetryNanoTime: Long = System.nanoTime()

    // Dedicated audio thread lifecycle.
    private var renderThread: Thread? = null
    private var audioTrack: AudioTrack? = null

    // Render-thread exclusive state (zero allocations during render).
    private val voices = Array(MAX_VOICES) { Voice() }
    private val reverb = HallReverb(currentSampleRate)
    private var rtSampleClock: Long = 0L
    private var rtVoiceSequence: Long = 0L

    private var rtManualSustainDown: Boolean = false
    private var rtScoreSustainDown: Boolean = false
    private var rtSostenutoDown: Boolean = false
    private var rtUnaCordaDown: Boolean = false
    private val rtEffectiveSustain: Boolean
        get() = rtManualSustainDown || rtScoreSustainDown

    private var rtTimeline: CompiledTimeline? = null
    private var rtSeqPlaying: Boolean = false
    private var rtSeqTimeSec: Double = 0.0
    private var rtSeqTempoScale: Double = 1.0
    private var rtSeqHandMode: AudioHandMode = AudioHandMode.BOTH
    private var rtSeqMetronomeEnabled: Boolean = false
    private var rtSeqVocalMode: AudioVocalMode = AudioVocalMode.OFF
    private var rtNextNoteIdx: Int = 0
    private var rtNextPedalIdx: Int = 0
    private var rtNextLeadIdx: Int = 0
    private var rtNextMetroIdx: Int = 0
    private var rtSeqEndedNotified: Boolean = false
    private var rtImmediateMuteRequested: Boolean = false

    // Pre-allocated scratch render buffers.
    private val pianoLeft = FloatArray(RENDER_BLOCK_FRAMES)
    private val pianoRight = FloatArray(RENDER_BLOCK_FRAMES)
    private val metroLeft = FloatArray(RENDER_BLOCK_FRAMES)
    private val metroRight = FloatArray(RENDER_BLOCK_FRAMES)
    private val interleavedFloat = FloatArray(RENDER_BLOCK_FRAMES * 2)
    private val interleavedShort = ShortArray(RENDER_BLOCK_FRAMES * 2)

    init {
        PianoPlaybackService.setTestMuted(testMuted)
    }

    override fun loadSamplesAsync(context: Context) {
        sampleBank.loadSamplesAsync(context)
        solfegeEngine.loadVoiceBankAsync(context)
    }

    override fun scheduleScore(
        notes: List<AudioNoteEvent>,
        pedals: List<AudioPedalEvent>,
        startSec: Double,
        tempoScale: Double,
        handMode: AudioHandMode,
    ) {
        val inferredDuration = maxOf(
            notes.maxOfOrNull { it.startSec + it.durationSec } ?: 0.0,
            pedals.maxOfOrNull { it.timeSec } ?: 0.0,
        )
        scheduleScore(
            payload = AudioScorePayload(
                notes = notes,
                pedals = pedals,
                totalDurationSec = inferredDuration,
            ),
            startSec = startSec,
            tempoScale = tempoScale,
            handMode = handMode,
        )
    }

    override fun scheduleScore(
        payload: AudioScorePayload,
        startSec: Double,
        tempoScale: Double,
        handMode: AudioHandMode,
    ) {
        val sortedNotes = payload.notes.sortedBy { it.startSec }
        val sortedPedals = payload.pedals.sortedBy { it.timeSec }
        val leadNotes = sortedNotes.filter { it.isLead }
        val sortedMetro = payload.metronomeBeats.sortedBy { it.timeSec }
        val totalDur = max(
            payload.totalDurationSec,
            sortedNotes.maxOfOrNull { it.startSec + it.durationSec } ?: 0.0,
        )

        val compiled = CompiledTimeline(
            noteCount = sortedNotes.size,
            noteStartSec = DoubleArray(sortedNotes.size) { sortedNotes[it].startSec },
            noteDurSec = DoubleArray(sortedNotes.size) { sortedNotes[it].durationSec.coerceAtLeast(0.02) },
            noteMidi = IntArray(sortedNotes.size) { sortedNotes[it].midi.coerceIn(0, 127) },
            noteHand = IntArray(sortedNotes.size) { sortedNotes[it].hand.ordinal },
            noteVel = FloatArray(sortedNotes.size) { normalizeVelocity(sortedNotes[it].velocity) },
            noteDetune = FloatArray(sortedNotes.size) { sortedNotes[it].detuneCents },
            pedalCount = sortedPedals.size,
            pedalTimeSec = DoubleArray(sortedPedals.size) { sortedPedals[it].timeSec },
            pedalActive = BooleanArray(sortedPedals.size) { sortedPedals[it].active },
            pedalKind = IntArray(sortedPedals.size) { sortedPedals[it].kind.ordinal },
            leadCount = leadNotes.size,
            leadStartSec = DoubleArray(leadNotes.size) { leadNotes[it].startSec },
            leadDurSec = DoubleArray(leadNotes.size) { leadNotes[it].durationSec.coerceAtLeast(0.04) },
            leadMidi = IntArray(leadNotes.size) { leadNotes[it].midi.coerceIn(0, 127) },
            leadHand = IntArray(leadNotes.size) { leadNotes[it].hand.ordinal },
            leadFixedSyl = IntArray(leadNotes.size) { leadNotes[it].fixedSyllableIndex },
            leadMovableSyl = IntArray(leadNotes.size) { leadNotes[it].movableSyllableIndex },
            leadVel = FloatArray(leadNotes.size) { normalizeVelocity(leadNotes[it].velocity) },
            metroCount = sortedMetro.size,
            metroTimeSec = DoubleArray(sortedMetro.size) { sortedMetro[it].timeSec },
            metroAccent = BooleanArray(sortedMetro.size) { sortedMetro[it].isAccent },
            totalDurationSec = totalDur,
            baseBpm = payload.baseBpm.coerceIn(20.0, 320.0),
        )

        val safeStart = startSec.takeIf { it.isFinite() }?.coerceAtLeast(0.0) ?: 0.0
        val safeTempo = tempoScale.takeIf { it.isFinite() }?.coerceIn(0.25, 2.0) ?: 1.0

        virtualTotalDurationSec = totalDur
        virtualAnchorTimeSec = safeStart
        virtualAnchorNanoTime = System.nanoTime()
        virtualTempoScale = safeTempo
        if (testMuted) {
            virtualPlaying = false
            telemetryPlaying = false
            telemetryTimeSec = safeStart
            telemetryTempoScale = safeTempo
            telemetryNanoTime = virtualAnchorNanoTime
        }

        pendingTimelineRef.set(compiled)
        commandRing.enqueue(
            cmdKind = CMD_LOAD_TIMELINE,
            tSec = safeStart,
            tScale = safeTempo,
            m1 = handMode.ordinal,
        )
    }

    override fun play(startSec: Double) {
        val safeStart = startSec.takeIf { it.isFinite() }?.coerceAtLeast(0.0) ?: 0.0
        if (testMuted) {
            virtualAnchorTimeSec = safeStart
            virtualAnchorNanoTime = System.nanoTime()
            virtualPlaying = true
            telemetryTimeSec = safeStart
            telemetryPlaying = true
            telemetryNanoTime = virtualAnchorNanoTime
            // Keep the command queue synced so renderOfflineForTest() plays the scheduled score.
            commandRing.enqueue(cmdKind = CMD_PLAY, tSec = safeStart)
            return
        }
        ensureEngineThreadStarted()
        audioFocusManager?.requestFocus()
        commandRing.enqueue(cmdKind = CMD_PLAY, tSec = safeStart)
    }

    override fun pause() {
        if (testMuted) {
            val nowSec = currentAudioTimeSec()
            virtualAnchorTimeSec = nowSec
            virtualAnchorNanoTime = System.nanoTime()
            virtualPlaying = false
            telemetryTimeSec = nowSec
            telemetryPlaying = false
            telemetryNanoTime = virtualAnchorNanoTime
            commandRing.enqueue(cmdKind = CMD_PAUSE)
            return
        }
        commandRing.enqueue(cmdKind = CMD_PAUSE)
    }

    override fun updatePedals(sustain: Boolean, sostenuto: Boolean, unaCorda: Boolean) {
        commandRing.enqueue(
            cmdKind = CMD_UPDATE_PEDALS,
            f1 = sustain,
            f2 = sostenuto,
            f3 = unaCorda,
        )
    }

    override fun triggerFreeNote(midi: Int, velocity: Float) {
        if (!testMuted) {
            ensureEngineThreadStarted()
            audioFocusManager?.requestFocus()
        }
        commandRing.enqueue(
            cmdKind = CMD_NOTE_ON,
            cmdMidi = midi.coerceIn(0, 127),
            cmdVel = normalizeVelocity(velocity),
            cmdDur = 0.0,
        )
    }

    override fun releaseFreeNote(midi: Int) {
        commandRing.enqueue(
            cmdKind = CMD_NOTE_OFF,
            cmdMidi = midi.coerceIn(0, 127),
        )
    }

    override fun stopAll(fadeOut: Boolean) {
        if (testMuted) {
            val nowSec = currentAudioTimeSec()
            virtualPlaying = false
            virtualAnchorTimeSec = nowSec
            virtualAnchorNanoTime = System.nanoTime()
            telemetryPlaying = false
            telemetryTimeSec = nowSec
            telemetryNanoTime = virtualAnchorNanoTime
        }
        commandRing.enqueue(cmdKind = CMD_STOP_ALL, f1 = fadeOut)
        metronomeEngine.stopAll()
        solfegeEngine.stop()
    }

    override fun seekTo(timeSec: Double) {
        val safeTime = timeSec.takeIf { it.isFinite() }?.coerceAtLeast(0.0) ?: 0.0
        if (testMuted) {
            virtualAnchorTimeSec = if (virtualTotalDurationSec > 0.0) {
                safeTime.coerceAtMost(virtualTotalDurationSec)
            } else {
                safeTime
            }
            virtualAnchorNanoTime = System.nanoTime()
            telemetryTimeSec = virtualAnchorTimeSec
            telemetryNanoTime = virtualAnchorNanoTime
        }
        commandRing.enqueue(cmdKind = CMD_SEEK, tSec = safeTime)
    }

    override fun setVolume(volume: Float) {
        masterVolume = volume.takeIf { it.isFinite() }?.coerceIn(0f, 1f) ?: 0.85f
    }

    override fun setEngineMode(mode: AudioEngineMode) {
        rtEngineMode = mode
        _engineMode.value = mode
    }

    override fun setTempoScale(scale: Double) {
        val safeScale = scale.takeIf { it.isFinite() }?.coerceIn(0.25, 2.0) ?: 1.0
        if (testMuted) {
            val now = System.nanoTime()
            virtualAnchorTimeSec = computeVirtualTime(now)
            virtualAnchorNanoTime = now
            virtualTempoScale = safeScale
        }
        commandRing.enqueue(cmdKind = CMD_SET_TEMPO, tScale = safeScale)
    }

    override fun setHandMode(mode: AudioHandMode) {
        commandRing.enqueue(cmdKind = CMD_SET_HAND_MODE, m1 = mode.ordinal)
    }

    override fun setVocalSolfege(mode: AudioVocalMode, volume: Float) {
        vocalMode = mode
        solfegeEngine.setVocalSolfege(mode, volume)
        commandRing.enqueue(cmdKind = CMD_SET_VOCAL_MODE, m1 = mode.ordinal)
    }

    override fun setMetronomeEnabled(enabled: Boolean, volume: Float) {
        metronomeVolume = volume.takeIf { it.isFinite() }?.coerceIn(0f, 1f) ?: 0.78f
        commandRing.enqueue(cmdKind = CMD_SET_METRONOME, f1 = enabled)
    }

    override fun triggerMetronomeClick(isAccent: Boolean, volume: Float) {
        if (!testMuted) {
            ensureEngineThreadStarted()
        }
        metronomeEngine.trigger(isAccent = isAccent, volume = volume.coerceIn(0f, 1f))
    }

    override fun currentAudioTimeSec(): Double {
        if (testMuted) {
            return computeVirtualTime(System.nanoTime())
        }
        val baseTime = telemetryTimeSec
        if (!telemetryPlaying) return baseTime
        val elapsedSec = ((System.nanoTime() - telemetryNanoTime).coerceAtLeast(0L)) * 1e-9
        // Cap extrapolation to 120 ms so pauses/stalls never overshoot visibly.
        return baseTime + min(elapsedSec, 0.12) * telemetryTempoScale
    }

    /**
     * Renders interleaved stereo PCM (`frameCount * 2` floats) directly through the exact same
     * real-time DSP kernel, pedals, hall reverb, solfège, and metronome with zero hardware I/O.
     */
    override fun renderOfflineForTest(durationSec: Double, sampleRate: Int): FloatArray {
        val safeRate = sampleRate.coerceIn(8_000, 96_000)
        val totalFrames = max(1, ceil(durationSec.coerceAtLeast(0.0) * safeRate).toInt())
        val output = FloatArray(totalFrames * 2)

        val prevRate = currentSampleRate
        currentSampleRate = safeRate.toDouble()
        reverb.prepare(currentSampleRate)
        solfegeEngine.prepare(currentSampleRate)
        metronomeEngine.prepare(currentSampleRate)

        try {
            var written = 0
            while (written < totalFrames) {
                val block = min(RENDER_BLOCK_FRAMES, totalFrames - written)
                renderAudioBlock(block)
                var outIdx = written * 2
                for (i in 0 until block) {
                    output[outIdx++] = pianoLeft[i]
                    output[outIdx++] = pianoRight[i]
                }
                written += block
            }
        } finally {
            currentSampleRate = prevRate
            reverb.prepare(prevRate)
            solfegeEngine.prepare(prevRate)
            metronomeEngine.prepare(prevRate)
        }
        return output
    }

    /** Starts the low-latency hardware audio thread if not already running and not test-muted. */
    fun startIfNeeded() {
        if (testMuted || releasedFlag.get()) return
        ensureEngineThreadStarted()
    }

    /** Releases AudioTrack, audio thread, and audio focus resources cleanly. */
    override fun release() {
        if (!releasedFlag.compareAndSet(false, true)) return
        runningFlag.set(false)
        audioFocusManager?.release()
        val thread = renderThread
        renderThread = null
        if (thread != null && thread !== Thread.currentThread()) {
            runCatching { thread.join(350L) }
        }
        runCatching { audioTrack?.pause() }
        runCatching { audioTrack?.flush() }
        runCatching { audioTrack?.release() }
        audioTrack = null
    }

    private fun computeVirtualTime(nowNano: Long): Double {
        if (!virtualPlaying) return virtualAnchorTimeSec
        val elapsed = ((nowNano - virtualAnchorNanoTime).coerceAtLeast(0L)) * 1e-9
        val candidate = virtualAnchorTimeSec + elapsed * virtualTempoScale
        val total = virtualTotalDurationSec
        return if (total > 0.0 && candidate >= total) {
            total
        } else {
            candidate
        }
    }

    @Synchronized
    private fun ensureEngineThreadStarted() {
        if (testMuted || releasedFlag.get() || runningFlag.get()) return
        val track = createLowLatencyAudioTrack(currentSampleRate.toInt()) ?: return
        audioTrack = track
        runningFlag.set(true)

        val isFloat = track.audioFormat == AudioFormat.ENCODING_PCM_FLOAT
        val thread = Thread(
            {
                runCatching { Process.setThreadPriority(Process.THREAD_PRIORITY_URGENT_AUDIO) }
                runCatching { track.play() }
                while (runningFlag.get()) {
                    renderAudioBlock(RENDER_BLOCK_FRAMES)
                    val written = if (isFloat) {
                        var idx = 0
                        for (i in 0 until RENDER_BLOCK_FRAMES) {
                            interleavedFloat[idx++] = pianoLeft[i]
                            interleavedFloat[idx++] = pianoRight[i]
                        }
                        track.write(
                            interleavedFloat,
                            0,
                            RENDER_BLOCK_FRAMES * 2,
                            AudioTrack.WRITE_BLOCKING,
                        )
                    } else {
                        var idx = 0
                        for (i in 0 until RENDER_BLOCK_FRAMES) {
                            interleavedShort[idx++] = (pianoLeft[i] * 32767f).toInt().coerceIn(-32768, 32767).toShort()
                            interleavedShort[idx++] = (pianoRight[i] * 32767f).toInt().coerceIn(-32768, 32767).toShort()
                        }
                        track.write(
                            interleavedShort,
                            0,
                            RENDER_BLOCK_FRAMES * 2,
                            AudioTrack.WRITE_BLOCKING,
                        )
                    }
                    if (written < 0) {
                        break
                    }
                }
                runCatching { track.pause() }
                runCatching { track.flush() }
            },
            "PianoVisAudioRender",
        ).apply {
            isDaemon = true
            priority = Thread.MAX_PRIORITY
        }
        renderThread = thread
        thread.start()
    }

    private fun createLowLatencyAudioTrack(sampleRate: Int): AudioTrack? {
        val attributes = AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_MEDIA)
            .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
            .build()

        // Prefer 32-bit float low-latency output; fall back cleanly to 16-bit PCM for broad support.
        val attempts = arrayOf(
            Triple(AudioFormat.ENCODING_PCM_FLOAT, AudioTrack.PERFORMANCE_MODE_LOW_LATENCY, true),
            Triple(AudioFormat.ENCODING_PCM_16BIT, AudioTrack.PERFORMANCE_MODE_LOW_LATENCY, true),
            Triple(AudioFormat.ENCODING_PCM_16BIT, AudioTrack.PERFORMANCE_MODE_NONE, false),
        )
        for ((encoding, perfMode, preferCompactBuf) in attempts) {
            try {
                val minBuf = AudioTrack.getMinBufferSize(
                    sampleRate,
                    AudioFormat.CHANNEL_OUT_STEREO,
                    encoding,
                )
                if (minBuf <= 0) continue
                val bytesPerFrame = if (encoding == AudioFormat.ENCODING_PCM_FLOAT) 8 else 4
                val targetBytes = if (preferCompactBuf) {
                    max(minBuf, RENDER_BLOCK_FRAMES * 4 * bytesPerFrame)
                } else {
                    max(minBuf, RENDER_BLOCK_FRAMES * 6 * bytesPerFrame)
                }
                val format = AudioFormat.Builder()
                    .setEncoding(encoding)
                    .setSampleRate(sampleRate)
                    .setChannelMask(AudioFormat.CHANNEL_OUT_STEREO)
                    .build()
                val track = AudioTrack.Builder()
                    .setAudioAttributes(attributes)
                    .setAudioFormat(format)
                    .setBufferSizeInBytes(targetBytes)
                    .setTransferMode(AudioTrack.MODE_STREAM)
                    .setPerformanceMode(perfMode)
                    .build()
                if (track.state == AudioTrack.STATE_INITIALIZED) {
                    return track
                }
                track.release()
            } catch (_: Throwable) {
                // Try next compatibility tier.
            }
        }
        return null
    }

    // MARK: - Zero-Allocation Real-Time Render Kernel

    private fun renderAudioBlock(frameCount: Int) {
        for (i in 0 until frameCount) {
            pianoLeft[i] = 0f
            pianoRight[i] = 0f
            metroLeft[i] = 0f
            metroRight[i] = 0f
        }

        // Pull newly published timeline atomically before draining commands.
        val incomingTimeline = pendingTimelineRef.getAndSet(null)
        if (incomingTimeline != null) {
            rtTimeline = incomingTimeline
            rtSeqPlaying = false
            rtSeqEndedNotified = false
            rtScoreSustainDown = false
        }

        commandRing.drain { slot -> applyCommandRealtime(slot) }
        solfegeEngine.drainExternalCommands()

        if (rtImmediateMuteRequested) {
            rtImmediateMuteRequested = false
            reverb.clear()
        }

        val masterGain = masterVolume * focusDuckGain
        val sr = currentSampleRate
        var sliceStart = 0
        var endedThisBlock = false

        while (sliceStart < frameCount) {
            val remaining = frameCount - sliceStart
            val timeline = rtTimeline

            if (!rtSeqPlaying || timeline == null) {
                renderVoicesAndSolfegeSlice(sliceStart, remaining, masterGain, sr)
                rtSampleClock += remaining.toLong()
                sliceStart += remaining
                break
            }

            fireSequencerEventsRealtime(timeline, sliceStart)

            if (rtSeqTimeSec >= timeline.totalDurationSec - TIME_EPS && timeline.totalDurationSec > 0.0) {
                rtSeqPlaying = false
                rtSeqTimeSec = timeline.totalDurationSec
                rtScoreSustainDown = false
                if (!rtSeqEndedNotified) {
                    rtSeqEndedNotified = true
                    endedThisBlock = true
                }
                continue
            }

            val nextEventTime = nextSequencerEventTimeRealtime(timeline)
            val deltaScoreSec = max(0.0, nextEventTime - rtSeqTimeSec)
            val scoreSecPerSample = rtSeqTempoScale / sr
            val rawFrames = if (scoreSecPerSample > 0.0) deltaScoreSec / scoreSecPerSample else remaining.toDouble()
            val sliceLen = when {
                rawFrames <= 1.0 -> 1
                rawFrames.isFinite() -> min(remaining, max(1, ceil(rawFrames - 1e-9).toInt()))
                else -> remaining
            }

            renderVoicesAndSolfegeSlice(sliceStart, sliceLen, masterGain, sr)
            rtSampleClock += sliceLen.toLong()
            rtSeqTimeSec += sliceLen.toDouble() * scoreSecPerSample
            sliceStart += sliceLen

            if (rtSeqTimeSec >= timeline.totalDurationSec - TIME_EPS && timeline.totalDurationSec > 0.0) {
                rtSeqPlaying = false
                rtSeqTimeSec = timeline.totalDurationSec
                rtScoreSustainDown = false
                if (!rtSeqEndedNotified) {
                    rtSeqEndedNotified = true
                    endedThisBlock = true
                }
            }
        }

        // Apply stereo concert-hall reverb only to piano + vocal (metronome stays crisp & dry).
        reverb.processStereo(pianoLeft, pianoRight, frameCount, rtEffectiveSustain)

        // Mix crisp woodblock metronome dry on top.
        metronomeEngine.renderAdd(metroLeft, metroRight, frameCount, masterGain)

        // Soft limiter protecting output bus against hot chords.
        for (i in 0 until frameCount) {
            pianoLeft[i] = softClip(pianoLeft[i] + metroLeft[i])
            pianoRight[i] = softClip(pianoRight[i] + metroRight[i])
        }

        // Publish wait-free clock telemetry for UI/3D sync.
        telemetryTimeSec = rtSeqTimeSec
        telemetryPlaying = rtSeqPlaying
        telemetryTempoScale = rtSeqTempoScale
        telemetryNanoTime = System.nanoTime()

        if (endedThisBlock) {
            val handler = mainHandler
            if (handler != null) {
                handler.post(playbackEndedRunnable)
            } else {
                onPlaybackEnded?.invoke()
            }
        }
    }

    private fun applyCommandRealtime(slot: Int) {
        when (commandRing.kind[slot]) {
            CMD_NOTE_ON -> triggerNoteOnRealtime(
                midi = commandRing.midi[slot],
                normVel = commandRing.velocity[slot].toDouble(),
                durationSec = commandRing.durationSec[slot],
                detuneCents = commandRing.detuneCents[slot],
                isFreeNote = true,
            )

            CMD_NOTE_OFF -> triggerNoteOffRealtime(commandRing.midi[slot])

            CMD_STOP_ALL -> {
                val fadeOut = commandRing.flag1[slot]
                rtSeqPlaying = false
                rtScoreSustainDown = false
                solfegeEngine.stopRealtime()
                metronomeEngine.stopAllRealtime()
                if (fadeOut) {
                    // Cancel future notes immediately, let ringing voices + reverb fade smoothly.
                    releaseAllVoicesSmoothRealtime(SMOOTH_EXIT_RELEASE_TAU_SEC)
                } else {
                    // Permanent loss / hard mute: silence voices and clear reverb immediately.
                    rtManualSustainDown = false
                    rtSostenutoDown = false
                    hardClearAllVoicesRealtime()
                    rtImmediateMuteRequested = true
                }
            }

            CMD_UPDATE_PEDALS -> {
                val nextManualSustain = commandRing.flag1[slot]
                val nextSostenuto = commandRing.flag2[slot]
                val nextUnaCorda = commandRing.flag3[slot]

                val wasEffectiveSustain = rtEffectiveSustain
                rtManualSustainDown = nextManualSustain
                if (wasEffectiveSustain && !rtEffectiveSustain) {
                    releaseDamperHeldVoicesRealtime()
                }

                if (!rtSostenutoDown && nextSostenuto) {
                    // Rising edge: capture only currently pressed unreleased notes.
                    for (i in 0 until MAX_VOICES) {
                        val v = voices[i]
                        if (v.active && !v.isReleasing && v.isPressed) {
                            v.heldBySostenuto = true
                        }
                    }
                } else if (rtSostenutoDown && !nextSostenuto) {
                    // Falling edge: release notes captured by sostenuto (unless sustain holds them).
                    releaseSostenutoHeldVoicesRealtime()
                }
                rtSostenutoDown = nextSostenuto

                if (rtUnaCordaDown != nextUnaCorda) {
                    rtUnaCordaDown = nextUnaCorda
                    refreshUnaCordaFiltersRealtime()
                }
            }

            CMD_LOAD_TIMELINE -> {
                rtSeqTimeSec = commandRing.timeSec[slot]
                rtSeqTempoScale = commandRing.tempoScale[slot].coerceIn(0.25, 2.0)
                rtSeqHandMode = AudioHandMode.entries.getOrElse(commandRing.mode1[slot]) { AudioHandMode.BOTH }
                rtSeqPlaying = false
                rtSeqEndedNotified = false
                rtTimeline?.let { resetSequencerCursorsRealtime(it, rtSeqTimeSec) }
            }

            CMD_PLAY -> {
                val timeline = rtTimeline ?: return
                val clamped = commandRing.timeSec[slot].coerceIn(0.0, max(0.0, timeline.totalDurationSec))
                rtSeqTimeSec = clamped
                rtSeqPlaying = true
                rtSeqEndedNotified = false
                resetSequencerCursorsRealtime(timeline, clamped)
            }

            CMD_PAUSE -> {
                rtSeqPlaying = false
                rtScoreSustainDown = false
                if (!rtManualSustainDown) {
                    releaseDamperHeldVoicesRealtime()
                }
                solfegeEngine.stopRealtime()
            }

            CMD_SEEK -> {
                val timeline = rtTimeline ?: return
                val clamped = commandRing.timeSec[slot].coerceIn(0.0, max(0.0, timeline.totalDurationSec))
                rtSeqTimeSec = clamped
                rtSeqEndedNotified = false
                releaseAllVoicesSmoothRealtime(FAST_RELEASE_TAU_SEC)
                solfegeEngine.stopRealtime()
                resetSequencerCursorsRealtime(timeline, clamped)
            }

            CMD_SET_TEMPO -> {
                rtSeqTempoScale = commandRing.tempoScale[slot].coerceIn(0.25, 2.0)
            }

            CMD_SET_HAND_MODE -> {
                val nextMode = AudioHandMode.entries.getOrElse(commandRing.mode1[slot]) { AudioHandMode.BOTH }
                if (nextMode != rtSeqHandMode) {
                    rtSeqHandMode = nextMode
                    if (rtSeqPlaying) {
                        releaseAllVoicesSmoothRealtime(FAST_RELEASE_TAU_SEC)
                        solfegeEngine.stopRealtime()
                        rtTimeline?.let { resetSequencerCursorsRealtime(it, rtSeqTimeSec) }
                    }
                }
            }

            CMD_SET_VOCAL_MODE -> {
                val nextVocal = AudioVocalMode.entries.getOrElse(commandRing.mode1[slot]) { AudioVocalMode.OFF }
                val turnedOn = rtSeqVocalMode == AudioVocalMode.OFF && nextVocal != AudioVocalMode.OFF
                val turnedOff = rtSeqVocalMode != AudioVocalMode.OFF && nextVocal == AudioVocalMode.OFF
                rtSeqVocalMode = nextVocal
                if (turnedOn) {
                    rtTimeline?.let { rtNextLeadIdx = lowerBound(it.leadStartSec, it.leadCount, rtSeqTimeSec - TIME_EPS) }
                } else if (turnedOff) {
                    solfegeEngine.stopRealtime()
                }
            }

            CMD_SET_METRONOME -> {
                val enabled = commandRing.flag1[slot]
                if (!rtSeqMetronomeEnabled && enabled) {
                    rtTimeline?.let { rtNextMetroIdx = lowerBound(it.metroTimeSec, it.metroCount, rtSeqTimeSec - TIME_EPS) }
                }
                rtSeqMetronomeEnabled = enabled
                if (!enabled) {
                    metronomeEngine.stopAllRealtime()
                }
            }
        }
    }

    private fun fireSequencerEventsRealtime(timeline: CompiledTimeline, sliceStart: Int) {
        val nowSec = rtSeqTimeSec
        val tempo = max(0.25, rtSeqTempoScale)

        // 1. Pedals.
        while (rtNextPedalIdx < timeline.pedalCount) {
            val t = timeline.pedalTimeSec[rtNextPedalIdx]
            if (t > nowSec + TIME_EPS) break
            val active = timeline.pedalActive[rtNextPedalIdx]
            val kind = timeline.pedalKind[rtNextPedalIdx]
            rtNextPedalIdx += 1
            when (kind) {
                0 -> { // SUSTAIN
                    val was = rtEffectiveSustain
                    rtScoreSustainDown = active
                    if (was && !rtEffectiveSustain) {
                        releaseDamperHeldVoicesRealtime()
                    }
                }

                1 -> { // SOSTENUTO
                    if (!rtSostenutoDown && active) {
                        for (i in 0 until MAX_VOICES) {
                            val v = voices[i]
                            if (v.active && !v.isReleasing && v.isPressed) {
                                v.heldBySostenuto = true
                            }
                        }
                    } else if (rtSostenutoDown && !active) {
                        releaseSostenutoHeldVoicesRealtime()
                    }
                    rtSostenutoDown = active
                }

                2 -> { // UNA_CORDA
                    if (rtUnaCordaDown != active) {
                        rtUnaCordaDown = active
                        refreshUnaCordaFiltersRealtime()
                    }
                }
            }
        }

        // 2. Piano notes.
        while (rtNextNoteIdx < timeline.noteCount) {
            val t = timeline.noteStartSec[rtNextNoteIdx]
            if (t > nowSec + TIME_EPS) break
            val idx = rtNextNoteIdx
            rtNextNoteIdx += 1
            if (!matchesHandMode(timeline.noteHand[idx])) continue
            val realDur = max(0.04, timeline.noteDurSec[idx] / tempo)
            triggerNoteOnRealtime(
                midi = timeline.noteMidi[idx],
                normVel = timeline.noteVel[idx].toDouble(),
                durationSec = realDur,
                detuneCents = timeline.noteDetune[idx].toDouble(),
                isFreeNote = false,
            )
        }

        // 3. Lead melody singing solfège.
        if (rtSeqVocalMode != AudioVocalMode.OFF) {
            val useFixed = rtSeqVocalMode == AudioVocalMode.FIXED
            while (rtNextLeadIdx < timeline.leadCount) {
                val t = timeline.leadStartSec[rtNextLeadIdx]
                if (t > nowSec + TIME_EPS) break
                val idx = rtNextLeadIdx
                rtNextLeadIdx += 1
                if (!matchesHandMode(timeline.leadHand[idx])) continue
                val realDur = max(0.06, timeline.leadDurSec[idx] / tempo)
                val syl = if (useFixed) timeline.leadFixedSyl[idx] else timeline.leadMovableSyl[idx]
                solfegeEngine.triggerNoteRealtime(
                    midi = timeline.leadMidi[idx],
                    syllableIndex = syl,
                    durationSec = realDur,
                    velocity = timeline.leadVel[idx].toDouble(),
                )
            }
        }

        // 4. Metronome clicks with exact sub-slice delayFrames.
        if (rtSeqMetronomeEnabled) {
            val epoch = metronomeEngine.currentStopEpoch
            val vol = metronomeVolume
            while (rtNextMetroIdx < timeline.metroCount) {
                val t = timeline.metroTimeSec[rtNextMetroIdx]
                if (t > nowSec + TIME_EPS) break
                val isAccent = timeline.metroAccent[rtNextMetroIdx]
                rtNextMetroIdx += 1
                metronomeEngine.triggerFromSequencer(
                    isAccent = isAccent,
                    volume = vol,
                    delayFrames = sliceStart,
                    epoch = epoch,
                )
            }
        }
    }

    private fun nextSequencerEventTimeRealtime(timeline: CompiledTimeline): Double {
        var earliest = timeline.totalDurationSec
        if (rtNextPedalIdx < timeline.pedalCount) {
            val t = timeline.pedalTimeSec[rtNextPedalIdx]
            if (t < earliest) earliest = t
        }
        if (rtNextNoteIdx < timeline.noteCount) {
            val t = timeline.noteStartSec[rtNextNoteIdx]
            if (t < earliest) earliest = t
        }
        if (rtSeqVocalMode != AudioVocalMode.OFF && rtNextLeadIdx < timeline.leadCount) {
            val t = timeline.leadStartSec[rtNextLeadIdx]
            if (t < earliest) earliest = t
        }
        if (rtSeqMetronomeEnabled && rtNextMetroIdx < timeline.metroCount) {
            val t = timeline.metroTimeSec[rtNextMetroIdx]
            if (t < earliest) earliest = t
        }
        return earliest
    }

    private fun resetSequencerCursorsRealtime(timeline: CompiledTimeline, timeSec: Double) {
        rtNextNoteIdx = lowerBound(timeline.noteStartSec, timeline.noteCount, timeSec - TIME_EPS)
        rtNextLeadIdx = lowerBound(timeline.leadStartSec, timeline.leadCount, timeSec - TIME_EPS)
        rtNextMetroIdx = lowerBound(timeline.metroTimeSec, timeline.metroCount, timeSec - TIME_EPS)

        var pIdx = 0
        var sustainActive = false
        var sostenutoActive = false
        var unaCordaActive = false
        while (pIdx < timeline.pedalCount && timeline.pedalTimeSec[pIdx] <= timeSec + TIME_EPS) {
            when (timeline.pedalKind[pIdx]) {
                0 -> sustainActive = timeline.pedalActive[pIdx]
                1 -> sostenutoActive = timeline.pedalActive[pIdx]
                2 -> unaCordaActive = timeline.pedalActive[pIdx]
            }
            pIdx += 1
        }
        rtNextPedalIdx = pIdx
        rtScoreSustainDown = sustainActive
        rtSostenutoDown = sostenutoActive
        if (rtUnaCordaDown != unaCordaActive) {
            rtUnaCordaDown = unaCordaActive
            refreshUnaCordaFiltersRealtime()
        }
    }

    private fun lowerBound(arr: DoubleArray, count: Int, target: Double): Int {
        var low = 0
        var high = count
        while (low < high) {
            val mid = (low + high) ushr 1
            if (arr[mid] < target) {
                low = mid + 1
            } else {
                high = mid
            }
        }
        return low
    }

    private fun matchesHandMode(handOrdinal: Int): Boolean {
        return when (rtSeqHandMode) {
            AudioHandMode.BOTH -> true
            AudioHandMode.RIGHT -> handOrdinal == 1 || handOrdinal == 0
            AudioHandMode.LEFT -> handOrdinal == 2 || handOrdinal == 0
        }
    }

    private fun renderVoicesAndSolfegeSlice(
        sliceStart: Int,
        sliceLen: Int,
        masterGain: Float,
        sampleRate: Double,
    ) {
        val endFrame = rtSampleClock + sliceLen.toLong()
        for (i in 0 until MAX_VOICES) {
            val v = voices[i]
            if (!v.active) continue

            if (v.hasAutoRelease && !v.isReleasing && endFrame > v.autoReleaseFrame) {
                val splitOffset = (v.autoReleaseFrame - rtSampleClock).toInt().coerceIn(0, sliceLen)
                if (splitOffset > 0) {
                    renderSingleVoice(v, sliceStart, splitOffset, masterGain)
                }
                v.hasAutoRelease = false
                v.isPressed = false
                if (rtEffectiveSustain || v.heldBySostenuto) {
                    v.heldByPedal = rtEffectiveSustain
                } else {
                    val tau = if (v.midi >= 84) HIGH_REGISTER_RELEASE_TAU_SEC else DAMPER_RELEASE_TAU_SEC
                    v.isReleasing = true
                    v.releaseDecayFactor = exp(-1.0 / (tau * sampleRate)).toFloat()
                }
                val tailLen = sliceLen - splitOffset
                if (tailLen > 0 && v.active) {
                    renderSingleVoice(v, sliceStart + splitOffset, tailLen, masterGain)
                }
            } else {
                renderSingleVoice(v, sliceStart, sliceLen, masterGain)
            }
        }

        solfegeEngine.renderAddSlice(pianoLeft, pianoRight, sliceStart, sliceLen, masterGain)
    }

    private fun renderSingleVoice(v: Voice, startOffset: Int, frameCount: Int, masterGain: Float) {
        if (v.isSample) {
            renderSampleVoice(v, startOffset, frameCount, masterGain)
        } else {
            renderSynthVoice(v, startOffset, frameCount, masterGain)
        }
    }

    private fun renderSampleVoice(v: Voice, startOffset: Int, frameCount: Int, masterGain: Float) {
        val sample = sampleBank.sampleAt(v.sampleSlotIndex)
        if (sample == null || sample.frameCount <= 4) {
            v.active = false
            return
        }

        val srcL = sample.left
        val srcR = sample.right
        val maxIndex = sample.frameCount - 2
        // Smooth 0.45s tail fade so capped long bass notes blend seamlessly into hall reverb.
        val endFadeFrames = min(sample.frameCount / 3, max(2048, (sample.sampleRate * 0.45).toInt()))
        val fadeStart = max(0, sample.frameCount - endFadeFrames).toDouble()
        val fadeSpan = max(1, sample.frameCount - fadeStart.toInt()).toDouble()
        val invInt16 = SalamanderSampleBank.INV_INT16
        val unaCordaGain = if (rtUnaCordaDown) UNA_CORDA_GAIN else 1f
        val voiceGain = v.gain * masterGain * unaCordaGain
        val alpha = v.filterAlpha
        val oneMinusAlpha = 1f - alpha

        var pos = v.readPosition
        val inc = v.readIncrement
        var attackEnv = v.attackEnv
        val attackStep = v.attackStep
        var relEnv = v.releaseEnv
        val relDecay = v.releaseDecayFactor
        val isReleasing = v.isReleasing
        val restrikeStep = v.restrikeStep
        val panL = v.panLeft
        val panR = v.panRight
        var fL = v.filterStateL
        var fR = v.filterStateR
        val stereo = sample.isStereo
        val useLinear = abs(inc - 1.0) < 1e-4

        for (i in 0 until frameCount) {
            val idx = pos.toInt()
            if (idx >= maxIndex) {
                v.active = false
                break
            }

            if (attackEnv < 1f) {
                attackEnv = min(1f, attackEnv + attackStep)
            }
            if (isReleasing) {
                relEnv = relEnv * relDecay - restrikeStep
                if (relEnv < 0.001f) {
                    v.active = false
                    break
                }
            }

            val endFade = if (pos > fadeStart) {
                max(0.0, 1.0 - (pos - fadeStart) / fadeSpan).toFloat()
            } else {
                1f
            }

            val frac = (pos - idx.toDouble()).toFloat()
            val idx2 = idx + 1
            val rawL: Float
            val rawR: Float
            if (useLinear || relEnv < 0.12f) {
                val y1L = srcL[idx].toFloat()
                rawL = (y1L + (srcL[idx2].toFloat() - y1L) * frac) * invInt16
                if (stereo) {
                    val y1R = srcR[idx].toFloat()
                    rawR = (y1R + (srcR[idx2].toFloat() - y1R) * frac) * invInt16
                } else {
                    rawR = rawL
                }
            } else {
                val idx0 = if (idx > 0) idx - 1 else 0
                val idx3 = if (idx + 2 < sample.frameCount) idx + 2 else sample.frameCount - 1
                rawL = hermite4(
                    srcL[idx0].toFloat(),
                    srcL[idx].toFloat(),
                    srcL[idx2].toFloat(),
                    srcL[idx3].toFloat(),
                    frac,
                ) * invInt16
                rawR = if (stereo) {
                    hermite4(
                        srcR[idx0].toFloat(),
                        srcR[idx].toFloat(),
                        srcR[idx2].toFloat(),
                        srcR[idx3].toFloat(),
                        frac,
                    ) * invInt16
                } else {
                    rawL
                }
            }

            fL = alpha * rawL + oneMinusAlpha * fL
            fR = alpha * rawR + oneMinusAlpha * fR

            val envGain = voiceGain * attackEnv * relEnv * endFade
            val outIdx = startOffset + i
            if (stereo) {
                pianoLeft[outIdx] += (fL * 0.72f + fR * 0.28f) * panL * SQRT2 * envGain
                pianoRight[outIdx] += (fR * 0.72f + fL * 0.28f) * panR * SQRT2 * envGain
            } else {
                pianoLeft[outIdx] += fL * panL * envGain
                pianoRight[outIdx] += fL * panR * envGain
            }
            pos += inc
        }

        v.readPosition = pos
        v.attackEnv = attackEnv
        v.releaseEnv = relEnv
        v.filterStateL = fL
        v.filterStateR = fR
    }

    private fun renderSynthVoice(v: Voice, startOffset: Int, frameCount: Int, masterGain: Float) {
        val unaCordaGain = if (rtUnaCordaDown) UNA_CORDA_GAIN else 1f
        val voiceGain = v.gain * masterGain * unaCordaGain
        val panL = v.panLeft
        val panR = v.panRight
        val alpha = v.filterAlpha
        val oneMinusAlpha = 1f - alpha
        var fState = v.filterStateL

        var attackEnv = v.attackEnv
        val attackStep = v.attackStep
        var relEnv = v.releaseEnv
        val relDecay = v.releaseDecayFactor
        val isReleasing = v.isReleasing
        val restrikeStep = v.restrikeStep

        var p1 = v.phase1
        var p2 = v.phase2
        var p3 = v.phase3
        var p4 = v.phase4
        var p6 = v.phase6
        val i1 = v.inc1
        val i2 = v.inc2
        val i3 = v.inc3
        val i4 = v.inc4
        val i6 = v.inc6
        var e1 = v.env1
        var e2 = v.env2
        var e3 = v.env3
        var e4 = v.env4
        var e6 = v.env6
        val d1 = v.decay1
        val d2 = v.decay2
        val d3 = v.decay3
        val d4 = v.decay4
        val d6 = v.decay6
        var hammerRemain = v.hammerFramesRemaining
        val hammerGain = v.hammerGain
        var hammerSeed = v.hammerNoiseSeed

        for (i in 0 until frameCount) {
            if (attackEnv < 1f) attackEnv = min(1f, attackEnv + attackStep)
            if (isReleasing) {
                relEnv = relEnv * relDecay - restrikeStep
                if (relEnv < 0.001f) {
                    v.active = false
                    break
                }
            }
            if (e1 < 0.0003f) {
                v.active = false
                break
            }

            var sum = sin(p1).toFloat() * e1
            p1 += i1
            if (p1 >= TWO_PI) p1 -= TWO_PI
            e1 *= d1

            if (i2 > 0.0) {
                sum += sin(p2).toFloat() * e2
                p2 += i2
                if (p2 >= TWO_PI) p2 -= TWO_PI
                e2 *= d2
            }
            if (i3 > 0.0) {
                sum += sin(p3).toFloat() * e3
                p3 += i3
                if (p3 >= TWO_PI) p3 -= TWO_PI
                e3 *= d3
            }
            if (i4 > 0.0) {
                sum += sin(p4).toFloat() * e4
                p4 += i4
                if (p4 >= TWO_PI) p4 -= TWO_PI
                e4 *= d4
            }
            if (i6 > 0.0) {
                sum += sin(p6).toFloat() * e6
                p6 += i6
                if (p6 >= TWO_PI) p6 -= TWO_PI
                e6 *= d6
            }

            if (hammerRemain > 0) {
                hammerSeed = hammerSeed * 1664525 + 1013904223
                val white = ((hammerSeed.toLong() and 0xFFFFFFFFL).toFloat() / 4294967295f) * 2f - 1f
                val hammerEnv = min(1f, hammerRemain.toFloat() / 180f)
                sum += white * hammerEnv * hammerGain
                hammerRemain -= 1
            }

            fState = alpha * sum + oneMinusAlpha * fState
            val out = fState * voiceGain * attackEnv * relEnv
            val outIdx = startOffset + i
            pianoLeft[outIdx] += out * panL
            pianoRight[outIdx] += out * panR
        }

        v.attackEnv = attackEnv
        v.releaseEnv = relEnv
        v.filterStateL = fState
        v.phase1 = p1
        v.phase2 = p2
        v.phase3 = p3
        v.phase4 = p4
        v.phase6 = p6
        v.env1 = e1
        v.env2 = e2
        v.env3 = e3
        v.env4 = e4
        v.env6 = e6
        v.hammerFramesRemaining = hammerRemain
        v.hammerNoiseSeed = hammerSeed
    }

    private fun triggerNoteOnRealtime(
        midi: Int,
        normVel: Double,
        durationSec: Double,
        detuneCents: Double,
        isFreeNote: Boolean,
    ) {
        val clampedMidi = midi.coerceIn(0, 127)
        val vel = normVel.coerceIn(0.03, 1.0)
        val validDetune = detuneCents.takeIf { it.isFinite() }?.coerceIn(-2400.0, 2400.0) ?: 0.0
        val sr = currentSampleRate

        var fadingIndex = -1
        for (i in 0 until MAX_VOICES) {
            val existing = voices[i]
            if (!existing.active || existing.isReleasing || existing.midi != clampedMidi || existing.detuneCents != validDetune) {
                continue
            }
            if (existing.attackEnv == 0f) {
                existing.active = false
                continue
            }
            fadingIndex = i
            existing.isPressed = false
            existing.heldByPedal = false
            existing.heldBySostenuto = false
            existing.hasAutoRelease = false
            existing.isReleasing = true
            existing.attackStep = 0f
            existing.releaseDecayFactor = 1f
            existing.restrikeStep = 1f / (RESTRIKE_FADE_SEC * sr).toFloat()
        }

        val slotIndex = allocateVoiceSlotRealtime(fadingIndex)
        val v = voices[slotIndex]
        rtVoiceSequence += 1L

        val pan = SalamanderSampleBank.AdditivePianoSynth.midiToPan(clampedMidi)
        val panAngle = (pan + 1.0) * (PI * 0.25)
        val panL = cos(panAngle).toFloat()
        val panR = sin(panAngle).toFloat()

        val hasAuto = durationSec > 0.0 && !isFreeNote
        val autoFrame = if (hasAuto) rtSampleClock + max(64L, (durationSec * sr).toLong()) else 0L

        val cutoffHz = 1200.0 + vel.pow(1.3) * 14_500.0
        val omega = 2.0 * PI * min(cutoffHz, sr * 0.44) / sr
        val baseAlpha = (omega / (omega + 1.0)).coerceIn(0.05, 1.0).toFloat()
        val effAlpha = if (rtUnaCordaDown) (baseAlpha * UNA_CORDA_FILTER_SCALE).coerceAtLeast(0.04f) else baseAlpha

        val useSample = rtEngineMode == AudioEngineMode.SALAMANDER
        val sampleIdx = if (useSample) sampleBank.findNearestSampleIndex(clampedMidi) else -1
        val sample = if (sampleIdx >= 0) sampleBank.sampleAt(sampleIdx) else null

        v.active = true
        v.midi = clampedMidi
        v.detuneCents = validDetune
        v.voiceOrder = rtVoiceSequence
        v.isPressed = true
        v.heldByPedal = false
        v.heldBySostenuto = false
        v.isReleasing = false
        v.hasAutoRelease = hasAuto
        v.autoReleaseFrame = autoFrame
        v.attackEnv = 0f
        v.releaseEnv = 1f
        v.releaseDecayFactor = 0.999f
        v.restrikeStep = 0f
        v.panLeft = panL
        v.panRight = panR
        v.baseFilterAlpha = baseAlpha
        v.filterAlpha = effAlpha
        v.filterStateL = 0f
        v.filterStateR = 0f

        if (sample != null) {
            val semitoneDiff = (clampedMidi - sample.midi).toDouble() + validDetune / 100.0
            v.isSample = true
            v.sampleSlotIndex = sampleIdx
            v.readPosition = 0.0
            v.readIncrement = 2.0.pow(semitoneDiff / 12.0) * (sample.sampleRate / sr)
            v.gain = (vel.pow(1.42) * 0.62).toFloat()
            v.attackStep = (1.0 / max(1.0, SAMPLE_ATTACK_SEC * sr)).toFloat()
        } else {
            val freq = 440.0 * 2.0.pow(((clampedMidi - 69).toDouble() + validDetune / 100.0) / 12.0)
            val inharm = SalamanderSampleBank.AdditivePianoSynth.midiToInharmonicity(clampedMidi)
            val baseDecay = SalamanderSampleBank.AdditivePianoSynth.midiToDecaySeconds(clampedMidi)
            val brightness = (0.35 + 0.65 * vel).toFloat()

            v.isSample = false
            v.gain = (vel.pow(1.48) * 0.25).toFloat()
            v.attackStep = (1.0 / max(1.0, SYNTH_ATTACK_SEC * sr)).toFloat()
            v.phase1 = 0.0
            v.phase2 = 0.0
            v.phase3 = 0.0
            v.phase4 = 0.0
            v.phase6 = 0.0
            v.inc1 = partialInc(freq, 1.0, inharm, sr)
            v.inc2 = partialInc(freq, 2.0, inharm, sr)
            v.inc3 = partialInc(freq, 3.0, inharm, sr)
            v.inc4 = partialInc(freq, 4.0, inharm, sr)
            v.inc6 = partialInc(freq, 6.0, inharm, sr)
            v.env1 = 1f
            v.env2 = 0.42f * brightness
            v.env3 = 0.21f * brightness
            v.env4 = 0.11f * brightness * brightness
            v.env6 = 0.045f * brightness * brightness
            v.decay1 = exp(-1.0 / max(0.05, baseDecay * 1.0 * sr)).toFloat()
            v.decay2 = exp(-1.0 / max(0.05, baseDecay * 0.78 * sr)).toFloat()
            v.decay3 = exp(-1.0 / max(0.05, baseDecay * 0.58 * sr)).toFloat()
            v.decay4 = exp(-1.0 / max(0.05, baseDecay * 0.42 * sr)).toFloat()
            v.decay6 = exp(-1.0 / max(0.05, baseDecay * 0.28 * sr)).toFloat()
            v.hammerFramesRemaining = max(16, (0.004 * sr).toInt())
            v.hammerGain = (0.14 * vel).toFloat()
            v.hammerNoiseSeed = ((rtVoiceSequence * 2654435761L) xor (clampedMidi + 17).toLong()).toInt()
        }
    }

    private fun triggerNoteOffRealtime(midi: Int) {
        val clamped = midi.coerceIn(0, 127)
        val sr = currentSampleRate
        val tau = if (clamped >= 84) HIGH_REGISTER_RELEASE_TAU_SEC else DAMPER_RELEASE_TAU_SEC
        val factor = exp(-1.0 / (tau * sr)).toFloat()
        for (i in 0 until MAX_VOICES) {
            val v = voices[i]
            if (!v.active || v.midi != clamped || v.isReleasing) continue
            v.isPressed = false
            v.hasAutoRelease = false
            if (rtEffectiveSustain || v.heldBySostenuto) {
                if (rtEffectiveSustain) v.heldByPedal = true
            } else {
                v.isReleasing = true
                v.releaseDecayFactor = factor
            }
        }
    }

    private fun releaseDamperHeldVoicesRealtime() {
        val factor = exp(-1.0 / (DAMPER_RELEASE_TAU_SEC * currentSampleRate)).toFloat()
        for (i in 0 until MAX_VOICES) {
            val v = voices[i]
            if (v.active && v.heldByPedal) {
                v.heldByPedal = false
                if (!v.heldBySostenuto && !v.isPressed) {
                    v.isReleasing = true
                    v.releaseDecayFactor = factor
                }
            }
        }
    }

    private fun releaseSostenutoHeldVoicesRealtime() {
        val factor = exp(-1.0 / (DAMPER_RELEASE_TAU_SEC * currentSampleRate)).toFloat()
        for (i in 0 until MAX_VOICES) {
            val v = voices[i]
            if (v.active && v.heldBySostenuto) {
                v.heldBySostenuto = false
                if (!v.isPressed && !rtEffectiveSustain) {
                    v.isReleasing = true
                    v.releaseDecayFactor = factor
                }
            }
        }
    }

    private fun releaseAllVoicesSmoothRealtime(tauSec: Double) {
        val factor = exp(-1.0 / (tauSec * currentSampleRate)).toFloat()
        for (i in 0 until MAX_VOICES) {
            val v = voices[i]
            if (v.active) {
                v.isPressed = false
                v.heldByPedal = false
                v.heldBySostenuto = false
                v.hasAutoRelease = false
                v.isReleasing = true
                v.releaseDecayFactor = factor
            }
        }
    }

    private fun hardClearAllVoicesRealtime() {
        for (i in 0 until MAX_VOICES) {
            val v = voices[i]
            v.active = false
            v.isPressed = false
            v.heldByPedal = false
            v.heldBySostenuto = false
            v.hasAutoRelease = false
            v.isReleasing = false
        }
    }

    private fun refreshUnaCordaFiltersRealtime() {
        for (i in 0 until MAX_VOICES) {
            val v = voices[i]
            if (!v.active) continue
            v.filterAlpha = if (rtUnaCordaDown) {
                (v.baseFilterAlpha * UNA_CORDA_FILTER_SCALE).coerceAtLeast(0.04f)
            } else {
                v.baseFilterAlpha
            }
        }
    }

    private fun allocateVoiceSlotRealtime(preservingIndex: Int): Int {
        for (i in 0 until MAX_VOICES) {
            if (!voices[i].active) return i
        }
        var bestReleasing = -1
        var lowestEnv = 2f
        for (i in 0 until MAX_VOICES) {
            val v = voices[i]
            if (i != preservingIndex && v.isReleasing && v.releaseEnv < lowestEnv) {
                lowestEnv = v.releaseEnv
                bestReleasing = i
            }
        }
        if (bestReleasing >= 0) return bestReleasing

        var oldest = if (preservingIndex == 0) 1 else 0
        for (i in 1 until MAX_VOICES) {
            if (i == preservingIndex) continue
            val cand = voices[i]
            val cur = voices[oldest]
            if (cand.heldByPedal != cur.heldByPedal) {
                if (cand.heldByPedal) oldest = i
            } else if (cand.voiceOrder < cur.voiceOrder) {
                oldest = i
            }
        }
        return oldest
    }

    private fun partialInc(freq: Double, harmonic: Double, inharm: Double, sampleRate: Double): Double {
        val stretched = freq * harmonic * sqrt(1.0 + inharm * harmonic * harmonic)
        return if (stretched >= sampleRate * 0.45) 0.0 else TWO_PI * stretched / sampleRate
    }

    private fun normalizeVelocity(velocity: Float): Float {
        if (!velocity.isFinite()) return 0.72f
        val scaled = if (velocity > 1f) velocity / 127f else velocity
        return scaled.coerceIn(0.03f, 1f)
    }

    private fun hermite4(y0: Float, y1: Float, y2: Float, y3: Float, frac: Float): Float {
        val c0 = y1
        val c1 = 0.5f * (y2 - y0)
        val c2 = y0 - 2.5f * y1 + 2.0f * y2 - 0.5f * y3
        val c3 = 0.5f * (y3 - y0) + 1.5f * (y1 - y2)
        return ((c3 * frac + c2) * frac + c1) * frac + c0
    }

    private fun softClip(x: Float): Float {
        return when {
            x > 0.85f -> 0.85f + 0.15f * tanh((x - 0.85f) / 0.15f)
            x < -0.85f -> -0.85f + 0.15f * tanh((x + 0.85f) / 0.15f)
            else -> x
        }
    }

    companion object {
        const val DEFAULT_SAMPLE_RATE = 48_000
        private const val RENDER_BLOCK_FRAMES = 256
        private const val MAX_VOICES = 64
        private const val COMMAND_CAPACITY = 1024
        private const val TIME_EPS = 1e-6
        private const val TWO_PI = 2.0 * PI
        private const val SQRT2 = 1.4142135f

        private const val SAMPLE_ATTACK_SEC = 0.0018
        private const val SYNTH_ATTACK_SEC = 0.0022
        private const val DAMPER_RELEASE_TAU_SEC = 0.14
        private const val HIGH_REGISTER_RELEASE_TAU_SEC = 0.20
        private const val FAST_RELEASE_TAU_SEC = 0.018
        private const val SMOOTH_EXIT_RELEASE_TAU_SEC = 0.18
        private const val RESTRIKE_FADE_SEC = 0.045
        private const val UNA_CORDA_GAIN = 0.76f
        private const val UNA_CORDA_FILTER_SCALE = 0.58f

        private const val CMD_NOTE_ON = 0
        private const val CMD_NOTE_OFF = 1
        private const val CMD_STOP_ALL = 2
        private const val CMD_UPDATE_PEDALS = 3
        private const val CMD_LOAD_TIMELINE = 4
        private const val CMD_PLAY = 5
        private const val CMD_PAUSE = 6
        private const val CMD_SEEK = 7
        private const val CMD_SET_TEMPO = 8
        private const val CMD_SET_HAND_MODE = 9
        private const val CMD_SET_VOCAL_MODE = 10
        private const val CMD_SET_METRONOME = 11
    }
}
