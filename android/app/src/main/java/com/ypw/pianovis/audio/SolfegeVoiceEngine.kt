package com.ypw.pianovis.audio

import android.content.Context
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import org.json.JSONObject
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicInteger
import java.util.concurrent.atomic.AtomicReference
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.ceil
import kotlin.math.cos
import kotlin.math.exp
import kotlin.math.floor
import kotlin.math.ln
import kotlin.math.log10
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.roundToInt
import kotlin.math.sin
import kotlin.math.sqrt

/**
 * Real-time harmonic + fricative solfège vocal synthesizer driven by
 * `assets/NativeData/audio/solfege/voice-bank.json`.
 *
 * Uses a warm built-in vowel formant bank immediately on startup so playback never waits for JSON
 * parsing. All synthesis buffers are pre-allocated once: zero heap allocations on the audio thread.
 */
class SolfegeVoiceEngine(initialSampleRate: Double = 48_000.0) {

    private class CompiledOnset(
        val frameCount: Int,
        val vot: Int,
        val gainDb: FloatArray,
        val cents: FloatArray,
        val shapeDb: FloatArray,
        val noiseDb: FloatArray,
    )

    private class CompiledAnchor(
        val midi: Double,
        val env: FloatArray,
        val lowPeakDb: Double,
        val onset: CompiledOnset,
    )

    private class CompiledVoiceBank(
        val envStepHz: Double,
        val maxHz: Double,
        val frameSec: Double,
        val shapeLog0: Double,
        val shapeStep: Double,
        val noiseEdgesHz: DoubleArray,
        val anchorsBySyllable: Array<Array<CompiledAnchor>>,
    )

    private class CompiledNoiseCalibration(
        val sampleRate: Double,
        val coef: DoubleArray,
        val norm: DoubleArray,
    )

    private class RegisterPair {
        var syllableIndex: Int = 0
        var indexA: Int = 0
        var indexB: Int = 0
        var weight: Double = 0.0
        var lowPeakDb: Double = 0.0
    }

    private class OnsetState {
        var active: Boolean = false
        var done: Boolean = true
        var syllableIndex: Int = 0
        var anchorIndex: Int = 0
        var startTime: Double = 0.0
        var targetTime: Double = 0.0
        var consonantDur: Double = 0.02
        var attackScale: Double = 0.8
        var depth: Double = 1.0
        var noiseDb: Double = -6.0
        var isLegato: Boolean = false
    }

    private class VoiceState {
        var isOn: Boolean = false
        var syllableIndex: Int = 0
        var prevSyllableIndex: Int = 0
        var morphStart: Double = 0.0
        var morphDur: Double = 0.0
        var glideFrom: Double = 60.0
        var glideTo: Double = 60.0
        var glideStart: Double = 0.0
        var glideDur: Double = 0.0
        var noteStartTime: Double = 0.0
        var noteEndTime: Double = 0.0
        var noteDuration: Double = 0.5
        var velocity: Double = 0.8
        var levelState: Double = 0.0
        var levelTarget: Double = 0.0
        var levelTau: Double = 0.004
        var gainState: Double = 0.0
        var gainTau: Double = 0.0025
        var isReleased: Boolean = false
        var releaseStartTime: Double = 0.0
        var releaseTau: Double = 0.03
        val onset: OnsetState = OnsetState()
        var vibratoPhase: Double = 0.0
        var vibratoDepth: Double = 0.0
        var vibratoMax: Double = 0.0
        var vibratoRate: Double = 5.15
        var vibratoStartTime: Double = 0.0
        var phaseMorphStart: Double = 0.0
        var phaseMorphDur: Double = 0.0
        var phaseMorphing: Boolean = false
    }

    private class CommandRing(private val capacity: Int) {
        private val mask = capacity - 1
        private val head = AtomicInteger(0)
        private val tail = AtomicInteger(0)
        private val producerLock = Any()

        val kind = IntArray(capacity) // 0 = sing, 1 = stop, 2 = config
        val enabled = BooleanArray(capacity)
        val volume = FloatArray(capacity)
        val midi = DoubleArray(capacity)
        val syllableIndex = IntArray(capacity)
        val durationSec = DoubleArray(capacity)
        val velocity = DoubleArray(capacity)

        fun enqueue(
            cmdKind: Int,
            cmdEnabled: Boolean = false,
            cmdVolume: Float = 0.85f,
            cmdMidi: Double = 60.0,
            cmdSyllable: Int = 0,
            cmdDuration: Double = 0.5,
            cmdVelocity: Double = 0.8,
        ): Boolean {
            synchronized(producerLock) {
                val curTail = tail.get()
                val curHead = head.get()
                if (curTail - curHead >= capacity) return false
                val slot = curTail and mask
                kind[slot] = cmdKind
                enabled[slot] = cmdEnabled
                volume[slot] = cmdVolume
                midi[slot] = cmdMidi
                syllableIndex[slot] = cmdSyllable
                durationSec[slot] = cmdDuration
                velocity[slot] = cmdVelocity
                tail.lazySet(curTail + 1)
                return true
            }
        }

        inline fun drain(consumer: (idx: Int) -> Unit) {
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

    // Non-real-time atomic publications (swapped cleanly without locks on RT thread).
    private val bankRef: AtomicReference<CompiledVoiceBank>
    private val calibrationRef: AtomicReference<CompiledNoiseCalibration>
    private val loadStarted = AtomicBoolean(false)
    private val ioScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    @Volatile
    private var preparedSampleRate: Double

    @Volatile
    private var enabledMirror: Boolean = false

    @Volatile
    private var volumeMirror: Float = 0.85f

    private val externalRing = CommandRing(COMMAND_CAPACITY)

    // Real-time thread exclusive state.
    private var rtEnabled: Boolean = false
    private var rtVolumeGain: Float = 0.85f
    private var sampleRate: Double
    private var controlDt: Double
    private var controlRemain: Int = 0
    private var renderTimeSec: Double = 0.0
    private var isIdle: Boolean = true
    private var rtActiveBank: CompiledVoiceBank
    private var rtActiveCalibration: CompiledNoiseCalibration

    // Harmonic oscillator DSP buffers (pre-allocated once).
    private var phase: Double = 0.0
    private var phaseInc: Double = 0.0
    private var deltaPhaseInc: Double = 0.0
    private var activeHarmonicCount: Int = 0
    private val harmonicAmp = DoubleArray(MAX_HARMONICS + 1)
    private val harmonicDeltaAmp = DoubleArray(MAX_HARMONICS + 1)
    private val phaseCos = DoubleArray(MAX_HARMONICS + 1) { 1.0 }
    private val phaseSin = DoubleArray(MAX_HARMONICS + 1)
    private val phaseFrom = DoubleArray(MAX_HARMONICS + 1)
    private val phaseTo = DoubleArray(MAX_HARMONICS + 1)

    // Noise filter bank buffers (pre-allocated once).
    private val noiseState = DoubleArray(NOISE_BAND_COUNT * 2)
    private val noiseCoef = DoubleArray(NOISE_BAND_COUNT * 5)
    private val noiseNorm = DoubleArray(NOISE_BAND_COUNT) { 1.0 }
    private val noiseGain = DoubleArray(NOISE_BAND_COUNT)
    private val deltaNoiseGain = DoubleArray(NOISE_BAND_COUNT)
    private var noiseActive: Boolean = false
    private var noiseSeed: Int = 0x2545F491
    private var controlRngSeed: Int = 0x51A7C3D9

    // Scratch buffers (pre-allocated once, zero allocations in render path).
    private val shapeScratch = DoubleArray(SHAPE_BAND_COUNT)
    private val noiseDbScratch = DoubleArray(NOISE_BAND_COUNT) { -120.0 }
    private val fftRe = DoubleArray(PHASE_FFT_SIZE)
    private val fftIm = DoubleArray(PHASE_FFT_SIZE)
    private val regCurScratch = RegisterPair()
    private val regPrevScratch = RegisterPair()
    private var driftPhase0: Double = 0.8
    private var driftPhase1: Double = 2.1
    private var driftPhase2: Double = 4.4

    private val voice = VoiceState()

    init {
        val validRate = if (initialSampleRate > 8_000.0) initialSampleRate else 48_000.0
        val fallback = buildFallbackBank()
        val initialCal = buildNoiseCalibration(validRate, fallback.noiseEdgesHz)
        bankRef = AtomicReference(fallback)
        calibrationRef = AtomicReference(initialCal)
        preparedSampleRate = validRate
        sampleRate = validRate
        controlDt = CONTROL_BLOCK_SIZE.toDouble() / validRate
        rtActiveBank = fallback
        rtActiveCalibration = initialCal
        copyCalibrationToRealtime(initialCal)
    }

    /** Recomputes noise bandpass calibration off the audio thread when sample rate changes. */
    fun prepare(sampleRate: Double) {
        val validRate = if (sampleRate > 8_000.0) sampleRate else 48_000.0
        if (abs(preparedSampleRate - validRate) < 1.0) return
        val bank = bankRef.get()
        val cal = buildNoiseCalibration(validRate, bank.noiseEdgesHz)
        preparedSampleRate = validRate
        calibrationRef.set(cal)
    }

    /** Asynchronously loads `assets/NativeData/audio/solfege/voice-bank.json`. Safe if missing. */
    fun loadVoiceBankAsync(context: Context, scope: CoroutineScope? = null) {
        if (!loadStarted.compareAndSet(false, true)) return
        val appContext = runCatching { context.applicationContext }.getOrNull() ?: context
        val targetScope = scope ?: ioScope
        targetScope.launch(Dispatchers.IO) {
            try {
                val jsonText = appContext.assets.open(VOICE_BANK_ASSET_PATH).bufferedReader().use { it.readText() }
                val compiled = parseVoiceBank(jsonText) ?: return@launch
                val cal = buildNoiseCalibration(preparedSampleRate, compiled.noiseEdgesHz)
                bankRef.set(compiled)
                calibrationRef.set(cal)
            } catch (_: Throwable) {
                // Keep warm vowel-formant fallback bank silently.
            }
        }
    }

    fun setVocalSolfege(mode: AudioVocalMode, volume: Float) {
        val clampedVol = volume.takeIf { it.isFinite() }?.coerceIn(0f, 1f) ?: 0.85f
        val shouldEnable = mode != AudioVocalMode.OFF
        enabledMirror = shouldEnable
        volumeMirror = clampedVol
        externalRing.enqueue(
            cmdKind = CMD_CONFIG,
            cmdEnabled = shouldEnable,
            cmdVolume = clampedVol,
        )
        if (!shouldEnable) {
            stop()
        }
    }

    fun singNote(midi: Int, syllable: String, durationSec: Double, velocity: Double) {
        if (!enabledMirror || volumeMirror <= 0.001f) return
        val sylIdx = normalizeSyllableIndex(syllable)
        val folded = foldToSingableRegister(midi)
        val clampedDur = durationSec.takeIf { it.isFinite() }?.coerceIn(0.07, 10.0) ?: 0.45
        val clampedVel = velocity.takeIf { it.isFinite() }?.coerceIn(0.15, 1.0) ?: 0.8
        externalRing.enqueue(
            cmdKind = CMD_SING,
            cmdMidi = folded.toDouble(),
            cmdSyllable = sylIdx,
            cmdDuration = clampedDur,
            cmdVelocity = clampedVel,
        )
    }

    fun stop() {
        externalRing.enqueue(cmdKind = CMD_STOP)
    }

    /** Drains queued external commands on the audio render thread (lock-free, zero allocations). */
    fun drainExternalCommands() {
        syncBankAndCalibrationRealtime()
        externalRing.drain { idx ->
            when (externalRing.kind[idx]) {
                CMD_SING -> applySingCommand(
                    midi = externalRing.midi[idx],
                    syllableIndex = externalRing.syllableIndex[idx],
                    durationSec = externalRing.durationSec[idx],
                    velocity = externalRing.velocity[idx],
                )

                CMD_STOP -> applyStopCommand()

                CMD_CONFIG -> {
                    rtEnabled = externalRing.enabled[idx]
                    rtVolumeGain = externalRing.volume[idx]
                    if (!rtEnabled) {
                        applyStopCommand()
                    }
                }
            }
        }
    }

    /** Sample-accurate vocal trigger called directly by the real-time sequencer thread. */
    fun triggerNoteRealtime(
        midi: Int,
        syllableIndex: Int,
        durationSec: Double,
        velocity: Double,
    ) {
        if (!rtEnabled || rtVolumeGain <= 0.001f) return
        val clampedSyl = syllableIndex.coerceIn(0, SYLLABLE_COUNT - 1)
        val folded = foldToSingableRegister(midi)
        val clampedDur = durationSec.takeIf { it.isFinite() }?.coerceIn(0.07, 10.0) ?: 0.45
        val clampedVel = velocity.takeIf { it.isFinite() }?.coerceIn(0.15, 1.0) ?: 0.8
        applySingCommand(
            midi = folded.toDouble(),
            syllableIndex = clampedSyl,
            durationSec = clampedDur,
            velocity = clampedVel,
        )
    }

    fun stopRealtime() {
        applyStopCommand()
    }

    /**
     * Mixes a sub-slice of mono singing vocal into stereo [left]/[right] buffers.
     * Caller drains external commands once per audio block via [drainExternalCommands].
     */
    fun renderAddSlice(
        left: FloatArray,
        right: FloatArray?,
        startOffset: Int,
        frameCount: Int,
        masterGain: Float,
    ): Boolean {
        if (frameCount <= 0) return false
        syncBankAndCalibrationRealtime()
        val effectiveGain = (if (rtEnabled) rtVolumeGain else 0f) * masterGain
        if (isIdle && !voice.isOn) {
            renderTimeSec += frameCount.toDouble() / sampleRate
            return false
        }

        var offset = 0
        var producedAudio = false
        while (offset < frameCount) {
            if (controlRemain <= 0) {
                val blockTime = renderTimeSec + offset.toDouble() / sampleRate
                updateControl(blockTime)
                controlRemain = CONTROL_BLOCK_SIZE
            }
            val chunkLen = min(frameCount - offset, controlRemain)
            if (!isIdle && effectiveGain > 0.0001f) {
                synthesizeAdd(left, right, startOffset + offset, chunkLen, effectiveGain)
                producedAudio = true
            }
            offset += chunkLen
            controlRemain -= chunkLen
        }

        renderTimeSec += frameCount.toDouble() / sampleRate
        return producedAudio
    }

    private fun syncBankAndCalibrationRealtime() {
        val latestBank = bankRef.get()
        if (latestBank !== rtActiveBank) {
            rtActiveBank = latestBank
        }
        val latestCal = calibrationRef.get()
        if (latestCal !== rtActiveCalibration) {
            rtActiveCalibration = latestCal
            sampleRate = latestCal.sampleRate
            controlDt = CONTROL_BLOCK_SIZE.toDouble() / sampleRate
            copyCalibrationToRealtime(latestCal)
        }
    }

    private fun copyCalibrationToRealtime(cal: CompiledNoiseCalibration) {
        System.arraycopy(cal.coef, 0, noiseCoef, 0, NOISE_BAND_COUNT * 5)
        System.arraycopy(cal.norm, 0, noiseNorm, 0, NOISE_BAND_COUNT)
    }

    private fun applyStopCommand() {
        voice.onset.active = false
        voice.onset.done = true
        releaseVoice(renderTimeSec, tau = 0.015)
    }

    private fun applySingCommand(
        midi: Double,
        syllableIndex: Int,
        durationSec: Double,
        velocity: Double,
    ) {
        val now = renderTimeSec
        val bank = rtActiveBank
        val rapid = durationSec < RAPID_NOTE_SEC
        val audible = voice.isOn && voice.levelState > 0.03
        val isLegato = voice.isOn && !voice.isReleased && (voice.noteEndTime >= now - LEGATO_GAP_SEC)

        val anchorIdx = nearestAnchorIndex(syllableIndex, midi, bank)
        val anchor = getAnchor(syllableIndex, anchorIdx, bank) ?: return

        val consDur = if (isLegato) {
            if (rapid) 0.020 else 0.030
        } else {
            val votSec = anchor.onset.vot * bank.frameSec
            val scale = if (rapid) 0.36 else if (durationSec < 0.5) 0.48 else 0.60
            max(0.012, min(votSec * scale, if (rapid) 0.036 else FULL_CONSONANT_MAX_SEC))
        }

        val targetTime = now + consDur
        if (isLegato && audible) {
            startTransition(
                midi = midi,
                syllableIndex = syllableIndex,
                durationSec = durationSec,
                velocity = velocity,
                now = now,
                targetTime = targetTime,
                consDur = consDur,
                depth = if (rapid) 0.28 else 0.44,
                rapid = rapid,
                anchorIndex = anchorIdx,
            )
        } else if (audible) {
            startTransition(
                midi = midi,
                syllableIndex = syllableIndex,
                durationSec = durationSec,
                velocity = velocity,
                now = now,
                targetTime = targetTime,
                consDur = max(consDur, 0.024),
                depth = 0.72,
                rapid = rapid,
                anchorIndex = anchorIdx,
            )
        } else {
            startOnset(
                midi = midi,
                syllableIndex = syllableIndex,
                durationSec = durationSec,
                velocity = velocity,
                now = now,
                targetTime = targetTime,
                consDur = consDur,
                rapid = rapid,
                anchorIndex = anchorIdx,
            )
        }
    }

    private fun releaseVoice(now: Double, tau: Double) {
        if (!voice.isOn) return
        if (voice.isReleased && voice.releaseTau <= tau) return
        if (!voice.isReleased) {
            voice.releaseStartTime = now
        }
        voice.isReleased = true
        voice.releaseTau = tau
        voice.levelTarget = 0.0
        voice.levelTau = tau
    }

    private fun setupNoteCommon(
        midi: Double,
        durationSec: Double,
        velocity: Double,
        targetTime: Double,
    ) {
        voice.noteStartTime = targetTime
        voice.noteDuration = durationSec
        voice.noteEndTime = targetTime + durationSec
        voice.velocity = velocity
        voice.levelTarget = 0.55 + 0.45 * velocity
        voice.isReleased = false
        voice.isOn = true
        voice.vibratoRate = 5.0 + 0.3 * nextControlRandom()
        voice.vibratoStartTime = targetTime + VIBRATO_DELAY_SEC
        val highFactor = clamp((midi - 64.0) / 10.0, 0.0, 1.0)
        voice.vibratoMax = if (durationSec >= SUSTAIN_NOTE_SEC) {
            (if (durationSec >= 0.6) 22.0 else 16.0) * (1.0 - 0.2 * highFactor)
        } else {
            0.0
        }
    }

    private fun writeOnsetState(
        syllableIndex: Int,
        anchorIndex: Int,
        start: Double,
        targetTime: Double,
        consDur: Double,
        depth: Double,
        durationSec: Double,
        rapid: Boolean,
        legato: Boolean,
    ) {
        val onset = voice.onset
        onset.active = true
        onset.done = false
        onset.syllableIndex = syllableIndex
        onset.anchorIndex = anchorIndex
        onset.startTime = start
        onset.targetTime = targetTime
        onset.consonantDur = max(consDur, 1e-4)
        onset.attackScale = if (legato) 0.55 else if (rapid) 0.60 else if (durationSec > 0.5) 1.0 else 0.80
        var nDb = if (legato) (if (rapid) -21.0 else -16.0) else (if (rapid) -9.0 else -6.0)
        if (depth > 0.6 && legato) nDb = -10.0
        onset.depth = depth
        onset.noiseDb = nDb
        onset.isLegato = legato
    }

    private fun startOnset(
        midi: Double,
        syllableIndex: Int,
        durationSec: Double,
        velocity: Double,
        now: Double,
        targetTime: Double,
        consDur: Double,
        rapid: Boolean,
        anchorIndex: Int,
    ) {
        val hadFaintTail = voice.isOn && voice.levelState >= 1e-4
        if (!hadFaintTail) {
            voice.levelState = 0.0
            voice.gainState = 0.0
            voice.vibratoDepth = 0.0
            for (k in 0..MAX_HARMONICS) {
                harmonicAmp[k] = 0.0
            }
        }

        setupNoteCommon(midi, durationSec, velocity, targetTime)
        voice.syllableIndex = syllableIndex
        voice.prevSyllableIndex = syllableIndex
        voice.morphStart = now
        voice.morphDur = 0.0
        voice.glideFrom = midi
        voice.glideTo = midi
        voice.glideStart = now
        voice.glideDur = 0.0
        voice.levelTau = 0.004
        voice.gainTau = 0.0025
        writeOnsetState(
            syllableIndex = syllableIndex,
            anchorIndex = anchorIndex,
            start = now,
            targetTime = targetTime,
            consDur = consDur,
            depth = 1.0,
            durationSec = durationSec,
            rapid = rapid,
            legato = false,
        )

        computeTargetPhases(syllableIndex, midi)
        if (hadFaintTail) {
            for (k in 0..MAX_HARMONICS) {
                phaseFrom[k] = kotlin.math.atan2(phaseSin[k], phaseCos[k])
            }
            voice.phaseMorphStart = now
            voice.phaseMorphDur = 0.02
            voice.phaseMorphing = true
        } else {
            for (k in 0..MAX_HARMONICS) {
                phaseFrom[k] = phaseTo[k]
                phaseCos[k] = cos(phaseTo[k])
                phaseSin[k] = sin(phaseTo[k])
            }
            voice.phaseMorphing = false
            phaseInc = TWO_PI * midiToHz(midi) / sampleRate
        }
        isIdle = false
    }

    private fun startTransition(
        midi: Double,
        syllableIndex: Int,
        durationSec: Double,
        velocity: Double,
        now: Double,
        targetTime: Double,
        consDur: Double,
        depth: Double,
        rapid: Boolean,
        anchorIndex: Int,
    ) {
        val fromPitch = glidePitch(now)
        val interval = abs(midi - fromPitch)
        var glideDur = clamp(0.022 + 0.0025 * interval, 0.022, 0.05)
        if (rapid) glideDur *= 0.85

        val oldSyllable = voice.syllableIndex
        setupNoteCommon(midi, durationSec, velocity, targetTime)
        voice.prevSyllableIndex = oldSyllable
        voice.syllableIndex = syllableIndex
        voice.morphStart = now
        voice.morphDur = max(consDur + 0.025, 0.035)
        voice.glideFrom = fromPitch
        voice.glideTo = midi
        voice.glideStart = max(now, targetTime - glideDur * 0.5)
        voice.glideDur = glideDur
        voice.levelTau = if (depth > 0.6) 0.015 else 0.006
        voice.gainTau = if (depth > 0.6) 0.005 else 0.008
        writeOnsetState(
            syllableIndex = syllableIndex,
            anchorIndex = anchorIndex,
            start = now,
            targetTime = targetTime,
            consDur = consDur,
            depth = depth,
            durationSec = durationSec,
            rapid = rapid,
            legato = true,
        )

        for (k in 0..MAX_HARMONICS) {
            phaseFrom[k] = kotlin.math.atan2(phaseSin[k], phaseCos[k])
        }
        computeTargetPhases(syllableIndex, midi)
        voice.phaseMorphStart = now
        voice.phaseMorphDur = voice.morphDur
        voice.phaseMorphing = true
        isIdle = false
    }

    private fun updateControl(blockTime: Double) {
        val bank = rtActiveBank
        val endTime = blockTime + controlDt
        val ctrlSteps = CONTROL_BLOCK_SIZE.toDouble()

        var kOld = activeHarmonicCount
        while (kOld > 0 && harmonicAmp[kOld] == 0.0) {
            kOld -= 1
        }

        if (!voice.isOn) {
            var anyAmp = false
            for (k in 1..kOld) {
                if (harmonicAmp[k] != 0.0) anyAmp = true
                harmonicDeltaAmp[k] = -harmonicAmp[k] / ctrlSteps
            }
            var anyNoise = false
            for (b in 0 until NOISE_BAND_COUNT) {
                if (abs(noiseGain[b]) > 1e-9) {
                    anyNoise = true
                } else {
                    noiseGain[b] = 0.0
                }
                deltaNoiseGain[b] = -noiseGain[b] / ctrlSteps
            }
            deltaPhaseInc = 0.0
            activeHarmonicCount = kOld
            noiseActive = anyNoise
            isIdle = !anyAmp && !anyNoise
            return
        }
        isIdle = false

        // Natural one-pole amplitude envelope with subtle breath taper on held notes.
        val levelAlpha = 1.0 - exp(-controlDt / max(voice.levelTau, 1e-4))
        var targetLevel = voice.levelTarget
        if (!voice.isReleased && endTime > voice.noteStartTime + 0.3) {
            targetLevel *= dbToLinear(-2.5 * min(1.0, (endTime - voice.noteStartTime - 0.3) / 2.0))
        }
        voice.levelState += (targetLevel - voice.levelState) * levelAlpha

        if (!voice.isReleased && endTime >= voice.noteEndTime) {
            releaseVoice(endTime, tau = if (voice.noteDuration < 0.3) 0.024 else 0.036)
        }
        if (voice.isReleased && voice.levelState < 2e-4 && (endTime - voice.releaseStartTime) > 0.02) {
            voice.isOn = false
            voice.levelState = 0.0
            voice.onset.active = false
            voice.onset.done = true
            updateControl(blockTime)
            return
        }

        // Onset consonant trajectory.
        var gainDbOffset = 0.0
        var scoopCents = 0.0
        var shapeActive = false

        val pos = onsetFramePosition(endTime, bank)
        val onsetAnchor = if (!pos.isNaN()) {
            getAnchor(voice.onset.syllableIndex, voice.onset.anchorIndex, bank)
        } else {
            null
        }
        if (onsetAnchor != null) {
            val onset = onsetAnchor.onset
            val idx = min(pos.toInt(), max(0, onset.frameCount - 2))
            val frac = pos - idx.toDouble()
            val postVotFrames = (onset.frameCount - 1 - onset.vot).toDouble()
            val fadeIn = if (postVotFrames > 0.0) {
                1.0 - smoothstep(((pos - onset.vot.toDouble()) / postVotFrames) * 1.25 - 0.25)
            } else {
                1.0
            }
            val legWin = if (voice.onset.isLegato && pos < onset.vot.toDouble()) {
                smoothstep(pos / max(onset.vot.toDouble() * 0.45, 1e-3))
            } else {
                1.0
            }
            val weight = (if (pos < onset.vot.toDouble()) 1.0 else fadeIn) * legWin
            val depth = voice.onset.depth

            val g0 = onset.gainDb[idx].toDouble()
            val g1 = onset.gainDb[idx + 1].toDouble()
            gainDbOffset = (g0 + (g1 - g0) * frac) * weight * depth

            if (!voice.onset.isLegato && pos >= onset.vot.toDouble()) {
                val c0 = onset.cents[idx].toDouble()
                val c1 = onset.cents[idx + 1].toDouble()
                scoopCents = 0.5 * weight * (c0 + (c1 - c0) * frac)
            }

            val dBase = idx * SHAPE_BAND_COUNT
            val dNext = (idx + 1) * SHAPE_BAND_COUNT
            for (b in 0 until SHAPE_BAND_COUNT) {
                val d0 = onset.shapeDb[dBase + b].toDouble()
                val d1 = onset.shapeDb[dNext + b].toDouble()
                shapeScratch[b] = (d0 + (d1 - d0) * frac) * weight * depth
            }
            shapeActive = true

            val nBase = idx * NOISE_BAND_COUNT
            val nNext = (idx + 1) * NOISE_BAND_COUNT
            val noiseWeight = if (pos < onset.vot.toDouble()) legWin else weight
            val noiseWeightDb = 20.0 * log10(max(noiseWeight, 1e-3))
            for (b in 0 until NOISE_BAND_COUNT) {
                val n0 = onset.noiseDb[nBase + b].toDouble()
                val n1 = onset.noiseDb[nNext + b].toDouble()
                val topBandAtten = if (b == NOISE_BAND_COUNT - 1) -6.0 else 0.0
                noiseDbScratch[b] = (n0 + (n1 - n0) * frac) + voice.onset.noiseDb + topBandAtten + noiseWeightDb
            }
        } else {
            for (b in 0 until NOISE_BAND_COUNT) {
                noiseDbScratch[b] = -120.0
            }
        }

        // Pitch: glide + scoop + delayed vibrato + gentle drift + release fall.
        val pitchBase = glidePitch(endTime)
        val vibTarget = if (endTime < voice.vibratoStartTime) {
            0.0
        } else {
            voice.vibratoMax * smoothstep((endTime - voice.vibratoStartTime) / VIBRATO_RAMP_SEC)
        }
        voice.vibratoDepth += (vibTarget - voice.vibratoDepth) * (1.0 - exp(-controlDt / 0.05))
        voice.vibratoPhase += TWO_PI * voice.vibratoRate * controlDt
        if (voice.vibratoPhase > TWO_PI) voice.vibratoPhase -= TWO_PI

        driftPhase0 += TWO_PI * 0.73 * controlDt
        driftPhase1 += TWO_PI * 1.37 * controlDt
        driftPhase2 += TWO_PI * 3.10 * controlDt
        if (driftPhase0 > TWO_PI) driftPhase0 -= TWO_PI
        if (driftPhase1 > TWO_PI) driftPhase1 -= TWO_PI
        if (driftPhase2 > TWO_PI) driftPhase2 -= TWO_PI

        val driftCents = 2.0 * sin(driftPhase0) + 1.4 * sin(driftPhase1) + 0.6 * sin(driftPhase2)
        val releaseFall = if (voice.isReleased) {
            -18.0 * (1.0 - exp(-(endTime - voice.releaseStartTime) / 0.06))
        } else {
            0.0
        }
        val pitch = pitchBase + (scoopCents + driftCents + voice.vibratoDepth * sin(voice.vibratoPhase) + releaseFall) / 100.0
        val f0 = midiToHz(pitch)
        val f0Base = midiToHz(pitchBase)

        // Vowel morph between previous and current syllable.
        val morphRatio = if (voice.morphDur > 0.0) {
            smoothstep((endTime - voice.morphStart) / voice.morphDur)
        } else {
            1.0
        }
        fillRegister(voice.syllableIndex, pitchBase, bank, regCurScratch)
        val isMorphing = morphRatio < 1.0 && voice.prevSyllableIndex != voice.syllableIndex
        if (isMorphing) {
            fillRegister(voice.prevSyllableIndex, pitchBase, bank, regPrevScratch)
        }
        val lowPeak = if (isMorphing) {
            regPrevScratch.lowPeakDb + (regCurScratch.lowPeakDb - regPrevScratch.lowPeakDb) * morphRatio
        } else {
            regCurScratch.lowPeakDb
        }
        val f1Tune = clamp((f0Base - 250.0) / 120.0, 0.0, 1.0)

        if (voice.phaseMorphing) {
            val pm = if (voice.phaseMorphDur > 0.0) {
                smoothstep((endTime - voice.phaseMorphStart) / voice.phaseMorphDur)
            } else {
                1.0
            }
            for (k in 1..MAX_HARMONICS) {
                var diff = phaseTo[k] - phaseFrom[k]
                diff -= TWO_PI * (diff / TWO_PI).roundToInt().toDouble()
                val ph = phaseFrom[k] + diff * pm
                phaseCos[k] = cos(ph)
                phaseSin[k] = sin(ph)
            }
            if (pm >= 1.0) {
                voice.phaseMorphing = false
            }
        }

        // Normalized harmonic amplitudes.
        val nyquistLimit = min(HARMONIC_MAX_HZ, sampleRate * 0.45)
        val kNew = min(MAX_HARMONICS, floor(nyquistLimit / max(f0, 40.0)).toInt())
        val kBase = min(MAX_HARMONICS, floor(nyquistLimit / max(f0Base, 40.0)).toInt())

        var normPower = 0.0
        for (k in 1..kBase) {
            val freq = k.toDouble() * f0Base
            var envDb = registerEnvDb(regCurScratch, freq, bank)
            if (isMorphing) {
                val prevDb = registerEnvDb(regPrevScratch, freq, bank)
                envDb = prevDb + (envDb - prevDb) * morphRatio
            }
            envDb += chestToHeadTiltDb(freq, pitchBase)
            if (k == 1 && f1Tune > 0.0) {
                envDb = max(envDb, envDb + (lowPeak - 3.0 - envDb) * f1Tune)
            }
            val ampVal = dbToLinear(envDb) * highFreqTaper(freq)
            normPower += 0.5 * ampVal * ampVal
        }
        val normFactor = if (normPower > 1e-12) 1.0 / sqrt(normPower) else 0.0
        val shimmer = 1.0 + 0.012 * sin(driftPhase1 * 2.3 + 0.7)
        val gainTarget = voice.levelState * dbToLinear(gainDbOffset) * normFactor * OUTPUT_SCALE * shimmer
        voice.gainState += (gainTarget - voice.gainState) * (1.0 - exp(-controlDt / max(voice.gainTau, 1e-4)))
        val gain = voice.gainState

        val loopMax = max(kOld, kNew)
        for (k in 1..loopMax) {
            var targetAmp = 0.0
            if (k <= kNew) {
                val freq = k.toDouble() * f0
                var envDb = registerEnvDb(regCurScratch, freq, bank)
                if (isMorphing) {
                    val prevDb = registerEnvDb(regPrevScratch, freq, bank)
                    envDb = prevDb + (envDb - prevDb) * morphRatio
                }
                envDb += chestToHeadTiltDb(freq, pitchBase)
                if (k == 1 && f1Tune > 0.0) {
                    envDb = max(envDb, envDb + (lowPeak - 3.0 - envDb) * f1Tune)
                }
                if (shapeActive) {
                    var sp = (ln(max(freq, 20.0)) * INV_LN2 - bank.shapeLog0) / bank.shapeStep - 0.5
                    sp = clamp(sp, 0.0, (SHAPE_BAND_COUNT - 1).toDouble())
                    val si = min(sp.toInt(), SHAPE_BAND_COUNT - 2)
                    val sf = sp - si.toDouble()
                    envDb += shapeScratch[si] + (shapeScratch[si + 1] - shapeScratch[si]) * sf
                }
                targetAmp = dbToLinear(envDb) * highFreqTaper(freq) * gain
            }
            harmonicDeltaAmp[k] = (targetAmp - harmonicAmp[k]) / ctrlSteps
        }
        activeHarmonicCount = loopMax

        // Fricative + gentle air noise bands.
        val noiseBase = voice.levelState * OUTPUT_SCALE
        val airScale = min(1.0, gain / max(normFactor * OUTPUT_SCALE, 1e-9))
        val airLin = dbToLinear(AIR_DB) * airScale
        var anyNoiseActive = false
        for (b in 0 until NOISE_BAND_COUNT) {
            var lin = dbToLinear(noiseDbScratch[b])
            if (b in 3..6) lin += airLin
            val targetNoise = lin * noiseBase * noiseNorm[b]
            deltaNoiseGain[b] = (targetNoise - noiseGain[b]) / ctrlSteps
            if (targetNoise > 1e-6 || noiseGain[b] > 1e-6) {
                anyNoiseActive = true
            }
        }
        noiseActive = anyNoiseActive

        val incTarget = TWO_PI * f0 / sampleRate
        deltaPhaseInc = (incTarget - phaseInc) / ctrlSteps
    }

    private fun synthesizeAdd(
        left: FloatArray,
        right: FloatArray?,
        start: Int,
        length: Int,
        gain: Float,
    ) {
        val harmonicLimit = activeHarmonicCount
        var curPhase = phase
        var curInc = phaseInc
        val dInc = deltaPhaseInc
        val noiseOn = noiseActive
        var seed = noiseSeed
        val gainD = gain.toDouble()

        for (idx in 0 until length) {
            curInc += dInc
            curPhase += curInc
            if (curPhase > TWO_PI) curPhase -= TWO_PI

            val cos1 = cos(curPhase)
            val sin1 = sin(curPhase)
            var re = cos1
            var im = sin1
            var acc = 0.0

            for (k in 1..harmonicLimit) {
                val a = harmonicAmp[k]
                acc += a * (phaseCos[k] * re - phaseSin[k] * im)
                harmonicAmp[k] = a + harmonicDeltaAmp[k]
                val nextRe = re * cos1 - im * sin1
                im = re * sin1 + im * cos1
                re = nextRe
            }

            if (noiseOn) {
                seed = seed xor (seed shl 13)
                seed = seed xor (seed ushr 17)
                seed = seed xor (seed shl 5)
                val white = ((seed.toLong() and 0xFFFFFFFFL).toDouble() / 4294967296.0) * 2.0 - 1.0
                for (b in 0 until NOISE_BAND_COUNT) {
                    val co = b * 5
                    val so = b * 2
                    val y = noiseCoef[co] * white + noiseState[so]
                    noiseState[so] = noiseCoef[co + 1] * white - noiseCoef[co + 3] * y + noiseState[so + 1]
                    noiseState[so + 1] = noiseCoef[co + 2] * white - noiseCoef[co + 4] * y
                    acc += y * noiseGain[b]
                    noiseGain[b] += deltaNoiseGain[b]
                }
            }

            val outSample = (acc * gainD).toFloat()
            val outIdx = start + idx
            left[outIdx] += outSample
            if (right != null) {
                right[outIdx] += outSample
            }
        }

        phase = curPhase
        phaseInc = curInc
        noiseSeed = seed

        for (k in 1..harmonicLimit) {
            if (abs(harmonicAmp[k]) < 1e-12) {
                harmonicAmp[k] = 0.0
            }
        }
    }

    private fun glidePitch(timeSec: Double): Double {
        if (voice.glideDur <= 0.0 || timeSec >= voice.glideStart + voice.glideDur) {
            return voice.glideTo
        }
        if (timeSec <= voice.glideStart) {
            return voice.glideFrom
        }
        val ratio = (timeSec - voice.glideStart) / voice.glideDur
        return voice.glideFrom + (voice.glideTo - voice.glideFrom) * (0.5 - 0.5 * cos(PI * ratio))
    }

    private fun getAnchor(
        syllableIndex: Int,
        anchorIndex: Int,
        bank: CompiledVoiceBank,
    ): CompiledAnchor? {
        if (syllableIndex !in bank.anchorsBySyllable.indices) return null
        val list = bank.anchorsBySyllable[syllableIndex]
        if (list.isEmpty()) return null
        return list[anchorIndex.coerceIn(0, list.size - 1)]
    }

    private fun nearestAnchorIndex(
        syllableIndex: Int,
        midi: Double,
        bank: CompiledVoiceBank,
    ): Int {
        if (syllableIndex !in bank.anchorsBySyllable.indices) return 0
        val list = bank.anchorsBySyllable[syllableIndex]
        if (list.isEmpty()) return 0
        var bestIdx = 0
        var bestDist = abs(list[0].midi - midi)
        for (idx in 1 until list.size) {
            val dist = abs(list[idx].midi - midi)
            if (dist < bestDist) {
                bestDist = dist
                bestIdx = idx
            }
        }
        return bestIdx
    }

    private fun fillRegister(
        syllableIndex: Int,
        pitch: Double,
        bank: CompiledVoiceBank,
        out: RegisterPair,
    ) {
        out.syllableIndex = syllableIndex
        if (syllableIndex !in bank.anchorsBySyllable.indices) {
            out.indexA = 0
            out.indexB = 0
            out.weight = 0.0
            out.lowPeakDb = -60.0
            return
        }
        val anchors = bank.anchorsBySyllable[syllableIndex]
        if (anchors.isEmpty()) {
            out.indexA = 0
            out.indexB = 0
            out.weight = 0.0
            out.lowPeakDb = -60.0
            return
        }
        if (anchors.size == 1 || pitch <= anchors[0].midi) {
            out.indexA = 0
            out.indexB = 0
            out.weight = 0.0
            out.lowPeakDb = anchors[0].lowPeakDb
            return
        }
        val lastIdx = anchors.size - 1
        if (pitch >= anchors[lastIdx].midi) {
            out.indexA = lastIdx
            out.indexB = lastIdx
            out.weight = 0.0
            out.lowPeakDb = anchors[lastIdx].lowPeakDb
            return
        }
        var idx = 0
        while (idx < lastIdx - 1 && pitch > anchors[idx + 1].midi) {
            idx += 1
        }
        val span = max(0.001, anchors[idx + 1].midi - anchors[idx].midi)
        val w = (pitch - anchors[idx].midi) / span
        out.indexA = idx
        out.indexB = idx + 1
        out.weight = w
        out.lowPeakDb = anchors[idx].lowPeakDb + (anchors[idx + 1].lowPeakDb - anchors[idx].lowPeakDb) * w
    }

    private fun envelopeDb(anchor: CompiledAnchor, freq: Double, bank: CompiledVoiceBank): Double {
        val env = anchor.env
        if (env.size < 2) return -60.0
        if (freq >= bank.maxHz) {
            return env[env.size - 1].toDouble() - 12.0 * (ln(freq / bank.maxHz) * INV_LN2)
        }
        val x = max(0.0, freq / bank.envStepHz)
        val idx = min(x.toInt(), env.size - 2)
        val frac = x - idx.toDouble()
        val e0 = env[idx].toDouble()
        val e1 = env[idx + 1].toDouble()
        return e0 + (e1 - e0) * frac
    }

    private fun registerEnvDb(reg: RegisterPair, freq: Double, bank: CompiledVoiceBank): Double {
        val a = getAnchor(reg.syllableIndex, reg.indexA, bank) ?: return -60.0
        val ea = envelopeDb(a, freq, bank)
        if (reg.weight == 0.0) return ea
        val b = getAnchor(reg.syllableIndex, reg.indexB, bank) ?: return ea
        val eb = envelopeDb(b, freq, bank)
        return ea + (eb - ea) * reg.weight
    }

    private fun chestToHeadTiltDb(freq: Double, pitch: Double): Double {
        val hi = smoothstep((pitch - 61.0) / 13.0)
        if (hi <= 0.0 || freq <= 2000.0) return 0.0
        return -hi * 7.5 * (ln(freq / 2000.0) * INV_LN2)
    }

    private fun highFreqTaper(freq: Double): Double {
        if (freq <= HARMONIC_TAPER_HZ) return 1.0
        val ratio = (freq - HARMONIC_TAPER_HZ) / (HARMONIC_MAX_HZ - HARMONIC_TAPER_HZ)
        return if (ratio >= 1.0) 0.0 else (0.5 + 0.5 * cos(PI * ratio))
    }

    private fun onsetFramePosition(timeSec: Double, bank: CompiledVoiceBank): Double {
        if (!voice.onset.active || voice.onset.done) return Double.NaN
        val anchor = getAnchor(voice.onset.syllableIndex, voice.onset.anchorIndex, bank) ?: return Double.NaN
        val src = anchor.onset
        var pos = if (timeSec < voice.onset.targetTime) {
            src.vot.toDouble() * (timeSec - voice.onset.startTime) / voice.onset.consonantDur
        } else {
            src.vot.toDouble() + (timeSec - voice.onset.targetTime) / (bank.frameSec * voice.onset.attackScale)
        }
        if (pos < 0.0) pos = 0.0
        if (pos >= (src.frameCount - 1).toDouble()) {
            voice.onset.done = true
            voice.onset.active = false
            return Double.NaN
        }
        return pos
    }

    private fun computeTargetPhases(syllableIndex: Int, pitch: Double) {
        val bank = rtActiveBank
        fillRegister(syllableIndex, pitch, bank, regCurScratch)
        val n = PHASE_FFT_SIZE
        val half = n shr 1

        for (b in 0..half) {
            val freq = b.toDouble() * sampleRate / n.toDouble()
            var db = registerEnvDb(regCurScratch, max(freq, 20.0), bank) + chestToHeadTiltDb(freq, pitch)
            if (db < -90.0) db = -90.0
            val value = db * LN10_OVER_20
            fftRe[b] = value
            fftIm[b] = 0.0
            if (b in 1 until half) {
                fftRe[n - b] = value
                fftIm[n - b] = 0.0
            }
        }

        radix2FFT(fftRe, fftIm, n, inverse = true)
        for (idx in 0 until n) {
            fftIm[idx] = 0.0
            if (idx in 1 until half) {
                fftRe[idx] *= 2.0
            } else if (idx > half) {
                fftRe[idx] = 0.0
            }
        }
        radix2FFT(fftRe, fftIm, n, inverse = false)

        val f0 = midiToHz(pitch)
        for (k in 1..MAX_HARMONICS) {
            val pos = min((k.toDouble() * f0 * n.toDouble()) / sampleRate, (half - 1).toDouble())
            val idx = pos.toInt()
            val frac = pos - idx.toDouble()
            phaseTo[k] = fftIm[idx] + (fftIm[idx + 1] - fftIm[idx]) * frac
        }
    }

    private fun nextControlRandom(): Double {
        controlRngSeed = controlRngSeed xor (controlRngSeed shl 13)
        controlRngSeed = controlRngSeed xor (controlRngSeed ushr 17)
        controlRngSeed = controlRngSeed xor (controlRngSeed shl 5)
        return (controlRngSeed.toLong() and 0xFFFFFFFFL).toDouble() / 4294967296.0
    }

    private fun clamp(value: Double, lo: Double, hi: Double): Double =
        if (value < lo) lo else if (value > hi) hi else value

    private fun smoothstep(x: Double): Double {
        if (x <= 0.0) return 0.0
        if (x >= 1.0) return 1.0
        return x * x * (3.0 - 2.0 * x)
    }

    private fun dbToLinear(db: Double): Double = exp(db * LN10_OVER_20)

    private fun midiToHz(midi: Double): Double = 440.0 * 2.0.pow((midi - 69.0) / 12.0)

    companion object {
        const val VOICE_BANK_ASSET_PATH = "NativeData/audio/solfege/voice-bank.json"

        private const val CONTROL_BLOCK_SIZE = 32
        private const val MAX_HARMONICS = 64
        private const val HARMONIC_MAX_HZ = 6000.0
        private const val HARMONIC_TAPER_HZ = 4800.0
        private const val OUTPUT_SCALE = 0.18
        private const val LEGATO_GAP_SEC = 0.08
        private const val FULL_CONSONANT_MAX_SEC = 0.055
        private const val RAPID_NOTE_SEC = 0.22
        private const val SUSTAIN_NOTE_SEC = 0.35
        private const val VIBRATO_DELAY_SEC = 0.24
        private const val VIBRATO_RAMP_SEC = 0.32
        private const val AIR_DB = -46.0
        private const val NOISE_BAND_COUNT = 8
        private const val SHAPE_BAND_COUNT = 16
        private const val PHASE_FFT_SIZE = 512
        private const val COMMAND_CAPACITY = 128
        private const val CMD_SING = 0
        private const val CMD_STOP = 1
        private const val CMD_CONFIG = 2
        private const val SYLLABLE_COUNT = 7
        private const val TWO_PI = 2.0 * PI
        private val LN10_OVER_20 = ln(10.0) / 20.0
        private val INV_LN2 = 1.0 / ln(2.0)

        private val SYLLABLE_NAMES = arrayOf("do", "re", "mi", "fa", "sol", "la", "si")

        fun foldToSingableRegister(midi: Int): Int {
            var folded = midi
            while (folded < 48) folded += 12
            while (folded > 77) folded -= 12
            return folded
        }

        fun normalizeSyllableIndex(raw: String): Int {
            val cleaned = raw.lowercase()
                .trim()
                .replace("#", "")
                .replace("♯", "")
                .replace("b", "")
                .replace("♭", "")
                .replace("升", "")
                .replace("降", "")
            return when (cleaned) {
                "do", "di", "1" -> 0
                "re", "ra", "ri", "2" -> 1
                "mi", "me", "3" -> 2
                "fa", "fi", "4" -> 3
                "sol", "so", "se", "5" -> 4
                "la", "le", "li", "6" -> 5
                "si", "ti", "te", "7" -> 6
                else -> when {
                    cleaned.startsWith("do") || cleaned.startsWith("di") -> 0
                    cleaned.startsWith("re") || cleaned.startsWith("ra") -> 1
                    cleaned.startsWith("mi") || cleaned.startsWith("me") -> 2
                    cleaned.startsWith("fa") || cleaned.startsWith("fi") -> 3
                    cleaned.startsWith("so") || cleaned.startsWith("se") -> 4
                    cleaned.startsWith("la") || cleaned.startsWith("le") -> 5
                    cleaned.startsWith("si") || cleaned.startsWith("ti") || cleaned.startsWith("te") -> 6
                    else -> 0
                }
            }
        }

        private fun radix2FFT(re: DoubleArray, im: DoubleArray, count: Int, inverse: Boolean) {
            var j = 0
            for (i in 1 until count) {
                var bit = count shr 1
                while ((j and bit) != 0) {
                    j = j xor bit
                    bit = bit shr 1
                }
                j = j xor bit
                if (i < j) {
                    val tmpR = re[i]
                    re[i] = re[j]
                    re[j] = tmpR
                    val tmpI = im[i]
                    im[i] = im[j]
                    im[j] = tmpI
                }
            }

            var len = 2
            while (len <= count) {
                val angle = (if (inverse) 2.0 else -2.0) * PI / len.toDouble()
                val wr = cos(angle)
                val wi = sin(angle)
                val half = len shr 1
                var i = 0
                while (i < count) {
                    var cr = 1.0
                    var ci = 0.0
                    for (k in 0 until half) {
                        val upper = i + k + half
                        val lower = i + k
                        val ar = re[upper]
                        val ai = im[upper]
                        val tr = ar * cr - ai * ci
                        val ti = ar * ci + ai * cr
                        re[upper] = re[lower] - tr
                        im[upper] = im[lower] - ti
                        re[lower] += tr
                        im[lower] += ti
                        val nextCr = cr * wr - ci * wi
                        ci = cr * wi + ci * wr
                        cr = nextCr
                    }
                    i += len
                }
                len = len shl 1
            }

            if (inverse) {
                val invN = 1.0 / count.toDouble()
                for (idx in 0 until count) {
                    re[idx] *= invN
                    im[idx] *= invN
                }
            }
        }

        private fun buildNoiseCalibration(
            sampleRate: Double,
            edges: DoubleArray,
        ): CompiledNoiseCalibration {
            val coef = DoubleArray(NOISE_BAND_COUNT * 5)
            val norm = DoubleArray(NOISE_BAND_COUNT) { 1.0 }
            if (edges.size < NOISE_BAND_COUNT + 1) {
                return CompiledNoiseCalibration(sampleRate, coef, norm)
            }

            for (b in 0 until NOISE_BAND_COUNT) {
                val lo = edges[b]
                val hi = min(edges[b + 1], sampleRate * 0.45)
                val fc = sqrt(lo * max(hi, lo * 1.2))
                val q = (fc / max(hi - lo, 50.0)).coerceIn(0.5, 8.0)
                val w0 = TWO_PI * min(fc, sampleRate * 0.45) / sampleRate
                val alpha = sin(w0) / (2.0 * q)
                val a0 = 1.0 + alpha
                val co = b * 5
                coef[co] = alpha / a0
                coef[co + 1] = 0.0
                coef[co + 2] = -alpha / a0
                coef[co + 3] = (-2.0 * cos(w0)) / a0
                coef[co + 4] = (1.0 - alpha) / a0

                var z1 = 0.0
                var z2 = 0.0
                var acc = 0.0
                var seed = 1234 + b
                val count = 4096
                for (idx in 0 until count) {
                    seed = seed xor (seed shl 13)
                    seed = seed xor (seed ushr 17)
                    seed = seed xor (seed shl 5)
                    val x = ((seed.toLong() and 0xFFFFFFFFL).toDouble() / 4294967296.0) * 2.0 - 1.0
                    val y = coef[co] * x + z1
                    z1 = coef[co + 1] * x - coef[co + 3] * y + z2
                    z2 = coef[co + 2] * x - coef[co + 4] * y
                    if (idx > 512) acc += y * y
                }
                val rms = sqrt(acc / (count - 513).toDouble())
                norm[b] = if (rms > 1e-9) 1.0 / rms else 0.0
            }

            return CompiledNoiseCalibration(sampleRate, coef, norm)
        }

        private fun parseVoiceBank(jsonText: String): CompiledVoiceBank? {
            return try {
                val root = JSONObject(jsonText)
                val envStepHz = root.getDouble("envStepHz")
                val envBins = root.getInt("envBins")
                val frameSec = root.getDouble("frameSec")

                val shapeArr = root.getJSONArray("shapeEdgesHz")
                val shapeEdges = DoubleArray(shapeArr.length()) { shapeArr.getDouble(it) }
                val noiseArr = root.getJSONArray("noiseEdgesHz")
                val noiseEdges = DoubleArray(noiseArr.length()) { noiseArr.getDouble(it) }

                val sylObj = root.getJSONObject("syllables")
                val fallback = buildFallbackBank()
                val compiledBySyl = Array(SYLLABLE_COUNT) { sylIdx ->
                    val name = SYLLABLE_NAMES[sylIdx]
                    val arr = sylObj.optJSONArray(name)
                    if (arr == null || arr.length() == 0) {
                        fallback.anchorsBySyllable[sylIdx]
                    } else {
                        val anchors = ArrayList<CompiledAnchor>(arr.length())
                        for (i in 0 until arr.length()) {
                            val aObj = arr.getJSONObject(i)
                            val midi = aObj.getDouble("midi")
                            val envArr = aObj.getJSONArray("env")
                            val envValues = FloatArray(max(2, envArr.length())) { idx ->
                                if (idx < envArr.length()) envArr.getDouble(idx).toFloat() else -60f
                            }
                            val onsetObj = aObj.getJSONObject("onset")
                            val vot = onsetObj.getInt("vot")
                            val gArr = onsetObj.getJSONArray("g")
                            val cArr = onsetObj.getJSONArray("c")
                            val dArr = onsetObj.getJSONArray("d")
                            val nArr = onsetObj.getJSONArray("n")
                            val nFrames = max(1, gArr.length())
                            val gValues = FloatArray(nFrames) { idx ->
                                if (idx < gArr.length()) gArr.getDouble(idx).toFloat() else 0f
                            }
                            val cValues = FloatArray(nFrames) { idx ->
                                if (idx < cArr.length()) cArr.getDouble(idx).toFloat() else 0f
                            }
                            val flatD = FloatArray(nFrames * SHAPE_BAND_COUNT)
                            val flatN = FloatArray(nFrames * NOISE_BAND_COUNT) { -70f }
                            for (f in 0 until nFrames) {
                                val dRow = dArr.optJSONArray(f)
                                if (dRow != null) {
                                    for (b in 0 until min(SHAPE_BAND_COUNT, dRow.length())) {
                                        flatD[f * SHAPE_BAND_COUNT + b] = dRow.getDouble(b).toFloat()
                                    }
                                }
                                val nRow = nArr.optJSONArray(f)
                                if (nRow != null) {
                                    for (b in 0 until min(NOISE_BAND_COUNT, nRow.length())) {
                                        flatN[f * NOISE_BAND_COUNT + b] = nRow.getDouble(b).toFloat()
                                    }
                                }
                            }
                            val onset = CompiledOnset(
                                frameCount = nFrames,
                                vot = vot.coerceIn(0, nFrames - 1),
                                gainDb = gValues,
                                cents = cValues,
                                shapeDb = flatD,
                                noiseDb = flatN,
                            )
                            anchors.add(
                                CompiledAnchor(
                                    midi = midi,
                                    env = envValues,
                                    lowPeakDb = computeLowPeakDb(envValues, envStepHz),
                                    onset = onset,
                                ),
                            )
                        }
                        anchors.sortBy { it.midi }
                        anchors.toTypedArray()
                    }
                }

                val firstEdge = shapeEdges.firstOrNull() ?: 90.0
                val lastEdge = shapeEdges.lastOrNull() ?: 7000.0
                val shapeLog0 = ln(firstEdge) * INV_LN2
                val shapeStep = ((ln(lastEdge) * INV_LN2) - shapeLog0) / SHAPE_BAND_COUNT.toDouble()

                CompiledVoiceBank(
                    envStepHz = envStepHz,
                    maxHz = (envBins - 1).toDouble() * envStepHz,
                    frameSec = frameSec,
                    shapeLog0 = shapeLog0,
                    shapeStep = shapeStep,
                    noiseEdgesHz = noiseEdges,
                    anchorsBySyllable = compiledBySyl,
                )
            } catch (_: Throwable) {
                null
            }
        }

        private fun computeLowPeakDb(env: FloatArray, envStepHz: Double): Double {
            val startBin = max(0, floor(200.0 / envStepHz).toInt())
            val endBin = min(env.size - 1, ceil(1100.0 / envStepHz).toInt())
            var peak = -200.0
            for (bin in startBin..endBin) {
                val v = env[bin].toDouble()
                if (v > peak) peak = v
            }
            return peak
        }

        private fun buildFallbackBank(): CompiledVoiceBank {
            val envStepHz = 40.0
            val envBins = 176
            val firstEdge = 90.0
            val lastEdge = 7000.0
            val noiseEdges = doubleArrayOf(250.0, 600.0, 1000.0, 1600.0, 2400.0, 3400.0, 4700.0, 6200.0, 8500.0)
            val formants = arrayOf(
                doubleArrayOf(460.0, 860.0, 2500.0),   // do
                doubleArrayOf(500.0, 1850.0, 2650.0),  // re
                doubleArrayOf(310.0, 2250.0, 3050.0),  // mi
                doubleArrayOf(710.0, 1180.0, 2550.0),  // fa
                doubleArrayOf(480.0, 900.0, 2500.0),   // sol
                doubleArrayOf(730.0, 1220.0, 2600.0),  // la
                doubleArrayOf(320.0, 2280.0, 3100.0),  // si
            )
            val defaultFrames = 8
            val defaultG = floatArrayOf(-24f, -14f, -6f, -2f, 0f, 0f, 0f, 0f)
            val defaultC = FloatArray(defaultFrames)
            val defaultShape = FloatArray(defaultFrames * SHAPE_BAND_COUNT)
            val defaultNoise = FloatArray(defaultFrames * NOISE_BAND_COUNT) { -70f }

            val bySyllable = Array(SYLLABLE_COUNT) { idx ->
                val f = formants[idx]
                val env = FloatArray(envBins) { bin ->
                    val hz = bin.toDouble() * envStepHz
                    val p1 = formantPeak(hz, f[0], 95.0, 1.0)
                    val p2 = formantPeak(hz, f[1], 140.0, 0.55)
                    val p3 = formantPeak(hz, f[2], 210.0, 0.22)
                    val tilt = if (hz > 400.0) (400.0 / hz).pow(0.85) else 1.0
                    val mag = max(1e-4, (p1 + p2 + p3) * tilt)
                    (20.0 * log10(mag)).toFloat()
                }
                val onset = CompiledOnset(
                    frameCount = defaultFrames,
                    vot = 2,
                    gainDb = defaultG,
                    cents = defaultC,
                    shapeDb = defaultShape,
                    noiseDb = defaultNoise,
                )
                arrayOf(
                    CompiledAnchor(
                        midi = 62.0,
                        env = env,
                        lowPeakDb = computeLowPeakDb(env, envStepHz),
                        onset = onset,
                    ),
                )
            }

            val shapeLog0 = ln(firstEdge) * INV_LN2
            val shapeStep = ((ln(lastEdge) * INV_LN2) - shapeLog0) / SHAPE_BAND_COUNT.toDouble()
            return CompiledVoiceBank(
                envStepHz = envStepHz,
                maxHz = (envBins - 1).toDouble() * envStepHz,
                frameSec = 0.005,
                shapeLog0 = shapeLog0,
                shapeStep = shapeStep,
                noiseEdgesHz = noiseEdges,
                anchorsBySyllable = bySyllable,
            )
        }

        private fun formantPeak(hz: Double, center: Double, bw: Double, gain: Double): Double {
            val diff = (hz - center) / bw
            return gain / sqrt(1.0 + diff * diff)
        }
    }
}
