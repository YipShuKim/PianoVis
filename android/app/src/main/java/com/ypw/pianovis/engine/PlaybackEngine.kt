package com.ypw.pianovis.engine

import androidx.compose.runtime.Immutable
import com.ypw.pianovis.model.DynamicEvent
import com.ypw.pianovis.model.DynamicMarking
import com.ypw.pianovis.model.Hand
import com.ypw.pianovis.model.HandPracticeMode
import com.ypw.pianovis.model.MusicTheory
import com.ypw.pianovis.model.NoteEvent
import com.ypw.pianovis.model.PedalEvent
import com.ypw.pianovis.model.PedalState
import com.ypw.pianovis.model.PedalType
import com.ypw.pianovis.model.PlaybackSnapshot
import com.ypw.pianovis.model.PracticeLoop
import com.ypw.pianovis.model.SongDefinition
import com.ypw.pianovis.model.SongScore
import com.ypw.pianovis.model.VisualizerSettings
import com.ypw.pianovis.model.VocalSolfegeMode
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlin.math.ceil
import kotlin.math.floor
import kotlin.math.max
import kotlin.math.min

/**
 * Lock-free audio clock telemetry supplied by `audio/` so `PlaybackEngine` stays decoupled
 * from `AudioTrack` / Oboe / AAudio implementations.
 */
@Immutable
data class AudioClockTelemetry(
    val sessionId: Long = 0L,
    val renderHeartbeat: Long = 0L,
    val beat: Double = 0.0,
    val beatsPerSecond: Double = 2.0,
    val mediaTimeSec: Double = 0.0,
    val isPlaying: Boolean = false,
    val hasReachedEnd: Boolean = false,
    val scorePedalActive: Boolean = false,
)

/**
 * Optional bridge implemented by the `audio/` module to drive sample-accurate playback.
 */
interface AudioClockBridge {
    val renderHeartbeat: Long get() = 0L
    fun readSequencerTelemetry(): AudioClockTelemetry = AudioClockTelemetry()
    fun loadTimeline(song: SongDefinition, leads: List<LeadMelodyNote>, metronomeBeats: List<Pair<Double, Boolean>>) {}
    fun updateSequencerConfig(
        tempoScale: Double,
        handMode: HandPracticeMode,
        showPedal: Boolean,
        metronomeEnabled: Boolean,
        vocalMode: VocalSolfegeMode,
    ) {}
    fun playSequencer(fromBeat: Double, sessionId: Long) {}
    fun pauseSequencer() {}
    fun seekSequencer(toBeat: Double, sessionId: Long) {}
    fun stopSequencer() {}
    fun stopAll() {}
    fun stopSolfege() {}
    fun setPracticeLoop(range: PracticeLoop.Active?, isPlaying: Boolean, sessionId: Long) {}
    fun setScorePedal(active: Boolean) {}
    fun setManualPedal(active: Boolean) {}
    fun setSostenutoPedal(active: Boolean) {}
    fun setUnaCordaPedal(active: Boolean) {}
    fun setVolume(volume: Double) {}
    fun setVocalSolfege(mode: VocalSolfegeMode, volume: Double) {}
    fun startIfNeeded() {}
    var onSequencerEnded: ((Long) -> Unit)?
        get() = null
        set(_) {}
}

/**
 * Lightweight HUD-only state updated at ~5Hz during playback.
 */
@Immutable
data class PlaybackHudState(
    val currentMeasure: Int = 1,
    val currentBeatInMeasure: Double = 0.0,
    val currentDynamic: DynamicMarking = DynamicMarking.MF,
    val pedalActive: Boolean = false,
    val pedalState: PedalState = PedalState(),
    val velocityLevel: Float = 0f,
)

/**
 * Immutable frame snapshot polled by 3D stage & sheet music renderers at 60/120Hz.
 */
@Immutable
data class LiveRenderSnapshot(
    val practiceLoop: PracticeLoop = PracticeLoop.Off,
    val currentBeat: Double = 0.0,
    val isPlaying: Boolean = false,
    val activeNotes: List<NoteEvent> = emptyList(),
    val activeLeadNote: LeadMelodyNote? = null,
    val pedalActive: Boolean = false,
    val pedalState: PedalState = PedalState(),
    val notes: List<NoteEvent> = emptyList(),
    val songId: String = "",
    val mutationVersion: Long = 0L,
    val anchorMediaTimeSec: Double = 0.0,
    val anchorBeat: Double = 0.0,
    val beatsPerSecond: Double = 2.0,
    val totalBeats: Double = 0.0,
    val effectiveBpm: Double = 120.0,
    val velocityLevel: Float = 0f,
) {
    fun interpolatedBeat(nowSec: Double = System.nanoTime() / 1_000_000_000.0): Double {
        if (!isPlaying || anchorMediaTimeSec <= 0.0) return currentBeat
        val elapsed = (nowSec - anchorMediaTimeSec).coerceIn(0.0, 0.1)
        val raw = anchorBeat + elapsed * beatsPerSecond
        val upper = if (totalBeats > 0.0) totalBeats else max(anchorBeat, raw)
        return min(upper, practiceLoop.wrappedBeat(raw))
    }
}

/**
 * Prepared song bundle computed off the main thread for zero-jank track switching.
 */
data class PreparedSong(
    val song: SongDefinition,
    val maxNoteDuration: Double,
    val leads: List<LeadMelodyNote>,
    val ribbonSegments: List<SolfegeRibbonSegment>,
    val metronomeBeats: List<Pair<Double, Boolean>>,
)

/**
 * Sample-accurate monotonic playback clock synchronized with an optional [AudioClockBridge].
 * Mirrors iOS `PlaybackEngine.swift` behavior: play/pause/seek/stop/restart, 0.25x–2.0x speed,
 * A–B practice loop, layered manual + score pedals, hand filtering, active note tracking,
 * velocity meter, and solfège lead-note tracking.
 */
class PlaybackEngine(
    var clockBridge: AudioClockBridge? = null,
    private val nanoTimeProvider: () -> Long = { System.nanoTime() },
) {
    private val _snapshot = MutableStateFlow(PlaybackSnapshot.EMPTY)
    val snapshot: StateFlow<PlaybackSnapshot> = _snapshot.asStateFlow()

    private val _hudState = MutableStateFlow(PlaybackHudState())
    val hudState: StateFlow<PlaybackHudState> = _hudState.asStateFlow()

    private val _liveState = MutableStateFlow(LiveRenderSnapshot())
    val liveState: StateFlow<LiveRenderSnapshot> = _liveState.asStateFlow()

    private val _practiceLoop = MutableStateFlow<PracticeLoop>(PracticeLoop.Off)
    val practiceLoop: StateFlow<PracticeLoop> = _practiceLoop.asStateFlow()

    private val _leadMelodyNotes = MutableStateFlow<List<LeadMelodyNote>>(emptyList())
    val leadMelodyNotes: StateFlow<List<LeadMelodyNote>> = _leadMelodyNotes.asStateFlow()

    private val _ribbonSegments = MutableStateFlow<List<SolfegeRibbonSegment>>(emptyList())
    val ribbonSegments: StateFlow<List<SolfegeRibbonSegment>> = _ribbonSegments.asStateFlow()

    private val _activeLeadNote = MutableStateFlow<LeadMelodyNote?>(null)
    val activeLeadNote: StateFlow<LeadMelodyNote?> = _activeLeadNote.asStateFlow()

    var onEnded: (() -> Unit)? = null
    var onStateChanged: (() -> Unit)? = null
    var onPlaybackProgressTick: ((songId: String, isPlaying: Boolean, currentTimeSec: Double, totalTimeSec: Double) -> Unit)? = null
    var onStateMutation: (() -> Unit)? = null

    var currentSong: SongDefinition? = null
        private set
    var isBackgroundMode: Boolean = false
        private set

    private var settings: VisualizerSettings = VisualizerSettings.DEFAULT
    private var manualPedalActive = false
    private var sostenutoPedalActive = false
    private var unaCordaPedalActive = false
    private var scorePedalActive = false
    private var isPlaying = false
    private var currentBeat = 0.0
    private var anchorBeat = 0.0
    private var anchorMediaTimeSec = 0.0
    private var lastSnapshotPublishSec = 0.0
    private var lastProgressTickSec = 0.0
    private var maxNoteDuration = 0.0
    private var playbackSessionId = 0L
    private var sessionStartHeartbeat = 0L
    private var awaitingLoopClear = false
    private var mutationVersion = 0L

    private val activeNotesBuffer = mutableListOf<NoteEvent>()
    private var lastActiveNoteIds: List<String> = emptyList()
    private var lastActiveSongId = ""

    val effectiveBpm: Double
        get() {
            val baseBpm = max(20.0, currentSong?.meta?.bpm ?: 120.0)
            return baseBpm * settings.tempoScale.coerceIn(0.25, 2.0)
        }

    val beatsPerSecond: Double get() = effectiveBpm / 60.0

    val pedalState: PedalState
        get() = PedalState(
            scoreSustain = scorePedalActive,
            manualSustain = manualPedalActive,
            sostenuto = sostenutoPedalActive,
            unaCorda = unaCordaPedalActive,
            showScorePedal = settings.showPedal,
        )

    private fun nowSec(): Double = nanoTimeProvider() / 1_000_000_000.0

    fun loadSong(song: SongDefinition) {
        loadPreparedSong(prepareSong(song))
    }

    fun loadPreparedSong(prepared: PreparedSong) {
        clockBridge?.apply {
            stopSequencer()
            stopAll()
            stopSolfege()
            setScorePedal(false)
            setManualPedal(manualPedalActive)
            setSostenutoPedal(sostenutoPedalActive)
            setUnaCordaPedal(unaCordaPedalActive)
        }

        val normalized = prepared.song
        _practiceLoop.value = PracticeLoop.Off
        awaitingLoopClear = false
        currentSong = normalized
        maxNoteDuration = prepared.maxNoteDuration
        _leadMelodyNotes.value = prepared.leads
        _ribbonSegments.value = prepared.ribbonSegments
        _activeLeadNote.value = null

        clockBridge?.loadTimeline(normalized, prepared.leads, prepared.metronomeBeats)
        pushSequencerConfig()

        isPlaying = false
        currentBeat = 0.0
        anchorBeat = 0.0
        anchorMediaTimeSec = nowSec()
        scorePedalActive = false
        playbackSessionId = 0L
        sessionStartHeartbeat = clockBridge?.renderHeartbeat ?: 0L
        lastActiveNoteIds = emptyList()
        lastActiveSongId = normalized.id

        updateLiveState(atBeat = 0.0, sampleTimeSec = anchorMediaTimeSec, bumpMutation = true)
        publishSnapshot(force = true)
        onStateMutation?.invoke()
        onStateChanged?.invoke()
    }

    fun setBackgroundMode(inBackground: Boolean) {
        if (isBackgroundMode == inBackground) return
        isBackgroundMode = inBackground
        val now = nowSec()
        if (isPlaying) {
            val clock = resolveClock(now)
            currentBeat = clock.beat
            scorePedalActive = clock.scorePedal
            if (!inBackground) {
                if (clock.reachedEnd) {
                    finishSongPlayback(now)
                    return
                }
                updateLiveState(clock.beat, clock.anchorTimeSec, clock.anchorBeat, clock.bps, bumpMutation = true)
                publishSnapshot(force = true)
                emitProgressTick(now, force = true)
                onStateMutation?.invoke()
            }
        }
    }

    fun applySettings(newSettings: VisualizerSettings) {
        val prev = settings
        val tempoChanged = kotlin.math.abs(prev.tempoScale - newSettings.tempoScale) > 1e-6
        val handChanged = prev.handMode != newSettings.handMode
        val vocalChanged = prev.vocalSolfegeMode != newSettings.vocalSolfegeMode ||
            kotlin.math.abs(prev.vocalSolfegeVolume - newSettings.vocalSolfegeVolume) > 1e-6
        val volumeChanged = kotlin.math.abs(prev.volume - newSettings.volume) > 1e-6

        if (isPlaying && (tempoChanged || handChanged)) {
            val clock = resolveClock(nowSec())
            currentBeat = clock.beat
            scorePedalActive = clock.scorePedal
        }

        settings = newSettings
        clockBridge?.let { bridge ->
            if (volumeChanged) bridge.setVolume(newSettings.volume)
            if (vocalChanged) {
                bridge.setVocalSolfege(newSettings.vocalSolfegeMode, newSettings.vocalSolfegeVolume)
                if (newSettings.vocalSolfegeMode == VocalSolfegeMode.OFF) bridge.stopSolfege()
            }
        }
        pushSequencerConfig()

        if (isPlaying && tempoChanged) {
            reanchorClock(currentBeat)
        }
        updateLiveState(currentBeat, bumpMutation = true)
        publishSnapshot(force = true)
        onStateMutation?.invoke()
        if (tempoChanged) onStateChanged?.invoke()
    }

    fun play() {
        val song = currentSong ?: return
        if (isPlaying) return
        val bridge = clockBridge
        bridge?.onSequencerEnded = { endedSessionId ->
            if (isPlaying && endedSessionId == playbackSessionId) {
                finishSongPlayback(nowSec())
            }
        }
        bridge?.startIfNeeded()
        bridge?.setVolume(settings.volume)
        bridge?.setVocalSolfege(settings.vocalSolfegeMode, settings.vocalSolfegeVolume)

        if (currentBeat >= song.totalBeats - BEAT_EPS) {
            currentBeat = _practiceLoop.value.activeRange?.startBeat ?: 0.0
        }
        playbackSessionId = nextSessionId()
        sessionStartHeartbeat = bridge?.renderHeartbeat ?: 0L
        isPlaying = true
        val now = nowSec()
        reanchorClock(currentBeat, now)
        scorePedalActive = computeScorePedalActive(currentBeat)
        pushSequencerConfig()
        bridge?.playSequencer(currentBeat, playbackSessionId)

        updateLiveState(currentBeat, now, bumpMutation = true)
        publishSnapshot(force = true)
        emitProgressTick(now, force = true)
        onStateMutation?.invoke()
        onStateChanged?.invoke()
    }

    fun pause() {
        if (!isPlaying) return
        val now = nowSec()
        val clock = resolveClock(now)
        currentBeat = clock.beat
        isPlaying = false
        clockBridge?.apply {
            pauseSequencer()
            stopAll()
            stopSolfege()
        }
        scorePedalActive = false
        updateLiveState(currentBeat, now, bumpMutation = true)
        publishSnapshot(force = true)
        emitProgressTick(now, force = true)
        onStateMutation?.invoke()
        onStateChanged?.invoke()
    }

    fun togglePlay() {
        if (isPlaying) pause() else play()
    }

    fun setSpeed(tempoScale: Double) {
        applySettings(settings.copy(tempoScale = tempoScale.coerceIn(0.25, 2.0)))
    }

    fun togglePracticeLoop() {
        val song = currentSong ?: return
        if (song.totalBeats <= BEAT_EPS) return
        val now = nowSec()
        val beat = if (isPlaying) resolveClock(now).beat else currentBeat
        val nextLoop = when (val cur = _practiceLoop.value) {
            is PracticeLoop.Off -> PracticeLoop.Start(min(beat, max(0.0, song.totalBeats - 0.25)))
            is PracticeLoop.Start -> {
                val b = if (beat > cur.beat + 0.25) beat else min(cur.beat + 8.0, song.totalBeats)
                currentBeat = cur.beat
                PracticeLoop.Active(cur.beat, b)
            }
            is PracticeLoop.Active -> {
                currentBeat = beat
                PracticeLoop.Off
            }
        }
        _practiceLoop.value = nextLoop
        if (nextLoop is PracticeLoop.Start) return

        playbackSessionId = nextSessionId()
        sessionStartHeartbeat = clockBridge?.renderHeartbeat ?: 0L
        awaitingLoopClear = isPlaying && nextLoop == PracticeLoop.Off
        clockBridge?.setPracticeLoop(nextLoop.activeRange, isPlaying, playbackSessionId)
        reanchorClock(currentBeat, now)
        scorePedalActive = computeScorePedalActive(currentBeat)
        updateLiveState(currentBeat, now, bumpMutation = true)
        publishSnapshot(force = true)
        onStateMutation?.invoke()
        onStateChanged?.invoke()
    }

    fun clearPracticeLoop() {
        if (_practiceLoop.value == PracticeLoop.Off) return
        _practiceLoop.value = PracticeLoop.Off
        clockBridge?.setPracticeLoop(null, isPlaying, playbackSessionId)
        updateLiveState(currentBeat, bumpMutation = true)
        publishSnapshot(force = true)
    }

    fun restart() {
        val wasPlaying = isPlaying
        seekToBeat(0.0)
        if (!wasPlaying) play()
    }

    fun seekToTimeSeconds(seconds: Double) {
        val clamped = if (seconds.isFinite()) max(0.0, seconds) else 0.0
        val unscaledBps = max(20.0, currentSong?.meta?.bpm ?: 120.0) / 60.0
        seekToBeat(clamped * unscaledBps)
    }

    fun seek(beat: Double) = seekToBeat(beat)

    fun seekToBeat(beat: Double) {
        val song = currentSong ?: return
        val activeRange = _practiceLoop.value.activeRange
        val clamped = if (activeRange != null && (!activeRange.contains(beat) || beat >= activeRange.endBeat - BEAT_EPS)) {
            activeRange.startBeat
        } else {
            beat.coerceIn(0.0, song.totalBeats)
        }
        currentBeat = clamped
        anchorBeat = clamped
        val now = nowSec()
        if (isPlaying) {
            playbackSessionId = nextSessionId()
            sessionStartHeartbeat = clockBridge?.renderHeartbeat ?: 0L
            reanchorClock(clamped, now)
        } else {
            clockBridge?.apply {
                stopAll()
                stopSolfege()
            }
        }
        scorePedalActive = computeScorePedalActive(clamped)
        clockBridge?.seekSequencer(clamped, playbackSessionId)

        updateLiveState(clamped, now, bumpMutation = true)
        publishSnapshot(force = true)
        emitProgressTick(now, force = true)
        onStateMutation?.invoke()
        onStateChanged?.invoke()
    }

    fun setManualPedal(active: Boolean) {
        if (manualPedalActive == active) return
        manualPedalActive = active
        clockBridge?.setManualPedal(active)
        updateLiveState(currentBeat, bumpMutation = true)
        publishSnapshot(force = true)
        onStateMutation?.invoke()
    }

    fun setSostenutoPedal(active: Boolean) {
        if (sostenutoPedalActive == active) return
        sostenutoPedalActive = active
        clockBridge?.setSostenutoPedal(active)
        updateLiveState(currentBeat, bumpMutation = true)
        publishSnapshot(force = true)
        onStateMutation?.invoke()
    }

    fun setUnaCordaPedal(active: Boolean) {
        if (unaCordaPedalActive == active) return
        unaCordaPedalActive = active
        clockBridge?.setUnaCordaPedal(active)
        updateLiveState(currentBeat, bumpMutation = true)
        publishSnapshot(force = true)
        onStateMutation?.invoke()
    }

    fun setPedal(type: PedalType, active: Boolean) = when (type) {
        PedalType.SUSTAIN -> setManualPedal(active)
        PedalType.SOSTENUTO -> setSostenutoPedal(active)
        PedalType.UNA_CORDA -> setUnaCordaPedal(active)
    }

    fun stop() {
        _practiceLoop.value = PracticeLoop.Off
        isPlaying = false
        currentBeat = 0.0
        anchorBeat = 0.0
        scorePedalActive = false
        playbackSessionId = 0L
        clockBridge?.apply {
            stopSequencer()
            stopAll()
            stopSolfege()
            setScorePedal(false)
            setManualPedal(manualPedalActive)
        }
        val now = nowSec()
        updateLiveState(0.0, now, bumpMutation = true)
        publishSnapshot(force = true)
        emitProgressTick(now, force = true)
        onStateMutation?.invoke()
        onStateChanged?.invoke()
    }

    /**
     * Driven at display refresh rate (60/120Hz) in the foreground to advance visual state.
     * Can also be invoked deterministically in unit tests with an explicit [nowTimeSec].
     */
    fun tick(nowTimeSec: Double = nowSec()) {
        if (!isPlaying || currentSong == null) return
        val clock = resolveClock(nowTimeSec)
        currentBeat = clock.beat
        scorePedalActive = clock.scorePedal
        if (clock.didLoopWrap) {
            // Keep audio sequencer playing and strictly locked inside the A-B practice loop.
            playbackSessionId = nextSessionId()
            sessionStartHeartbeat = clockBridge?.renderHeartbeat ?: 0L
            reanchorClock(clock.beat, nowTimeSec)
            clockBridge?.seekSequencer(clock.beat, playbackSessionId)
            updateLiveState(clock.beat, nowTimeSec, clock.beat, clock.bps, bumpMutation = true)
            publishSnapshot(force = true)
            emitProgressTick(nowTimeSec, force = true)
            onStateMutation?.invoke()
            return
        }
        if (clock.reachedEnd) {
            finishSongPlayback(nowTimeSec)
            return
        }
        updateLiveState(clock.beat, clock.anchorTimeSec, clock.anchorBeat, clock.bps)
        emitProgressTick(nowTimeSec, force = false)
        if (nowTimeSec - lastSnapshotPublishSec >= SNAPSHOT_INTERVAL_SEC) {
            publishSnapshot(force = false)
        }
    }

    private fun finishSongPlayback(now: Double) {
        val song = currentSong ?: return
        if (!isPlaying) return
        currentBeat = song.totalBeats
        isPlaying = false
        scorePedalActive = false
        updateLiveState(currentBeat, now, bumpMutation = true)
        publishSnapshot(force = true)
        emitProgressTick(now, force = true)
        onStateChanged?.invoke()
        onEnded?.invoke()
    }

    private fun emitProgressTick(now: Double, force: Boolean) {
        val song = currentSong ?: return
        val cb = onPlaybackProgressTick ?: return
        if (!force && now - lastProgressTickSec < 1.0) return
        lastProgressTickSec = now
        val bps = max(0.01, beatsPerSecond)
        cb(song.id, isPlaying, currentBeat / bps, song.totalBeats / bps)
    }

    private data class ResolvedClock(
        val beat: Double,
        val reachedEnd: Boolean,
        val scorePedal: Boolean,
        val anchorTimeSec: Double,
        val anchorBeat: Double,
        val bps: Double,
        val didLoopWrap: Boolean = false,
    )

    private fun reanchorClock(atBeat: Double, now: Double = nowSec()) {
        anchorBeat = atBeat
        anchorMediaTimeSec = now
    }

    private fun resolveClock(now: Double): ResolvedClock {
        val song = currentSong ?: return ResolvedClock(0.0, false, false, now, 0.0, beatsPerSecond)
        val loop = _practiceLoop.value
        val telemetry = clockBridge?.readSequencerTelemetry()
        val audioActive = telemetry != null &&
            playbackSessionId != 0L &&
            telemetry.sessionId == playbackSessionId &&
            telemetry.renderHeartbeat > sessionStartHeartbeat

        if (audioActive) {
            if (telemetry.hasReachedEnd) {
                val activeRange = loop.activeRange
                if (activeRange != null) {
                    return ResolvedClock(
                        beat = activeRange.startBeat,
                        reachedEnd = false,
                        scorePedal = computeScorePedalActive(activeRange.startBeat),
                        anchorTimeSec = now,
                        anchorBeat = activeRange.startBeat,
                        bps = max(0.01, telemetry.beatsPerSecond),
                        didLoopWrap = true,
                    )
                }
                return ResolvedClock(song.totalBeats, true, false, now, song.totalBeats, max(0.01, telemetry.beatsPerSecond))
            }
            val activeBps = if (telemetry.beatsPerSecond > 0.01) telemetry.beatsPerSecond else beatsPerSecond
            val elapsed = (now - telemetry.mediaTimeSec).coerceIn(0.0, 0.1)
            val rawBeat = if (telemetry.isPlaying) telemetry.beat + elapsed * activeBps else telemetry.beat
            val wrapped = loop.wrappedBeat(rawBeat)
            val didWrap = loop.activeRange != null && wrapped < rawBeat - BEAT_EPS
            val clamped = if (loop.activeRange != null || awaitingLoopClear) {
                min(song.totalBeats, wrapped)
            } else {
                min(song.totalBeats, max(currentBeat, rawBeat))
            }
            awaitingLoopClear = false
            return ResolvedClock(
                beat = clamped,
                reachedEnd = loop.activeRange == null && clamped >= song.totalBeats - BEAT_EPS,
                scorePedal = if (didWrap) computeScorePedalActive(wrapped) else telemetry.scorePedalActive,
                anchorTimeSec = telemetry.mediaTimeSec,
                anchorBeat = telemetry.beat,
                bps = activeBps,
                didLoopWrap = didWrap,
            )
        }

        val elapsed = max(0.0, now - anchorMediaTimeSec)
        val computed = anchorBeat + elapsed * beatsPerSecond
        val wrapped = loop.wrappedBeat(computed)
        val didWrap = loop.activeRange != null && wrapped < computed - BEAT_EPS
        val clamped = if (loop.activeRange == null) {
            min(song.totalBeats, max(currentBeat, computed))
        } else {
            wrapped
        }
        return ResolvedClock(
            beat = clamped,
            reachedEnd = loop.activeRange == null && clamped >= song.totalBeats - BEAT_EPS,
            scorePedal = computeScorePedalActive(clamped),
            anchorTimeSec = now,
            anchorBeat = clamped,
            bps = beatsPerSecond,
            didLoopWrap = didWrap,
        )
    }

    private fun pushSequencerConfig() {
        clockBridge?.updateSequencerConfig(
            tempoScale = settings.tempoScale,
            handMode = settings.handMode,
            showPedal = settings.showPedal,
            metronomeEnabled = settings.metronomeEnabled,
            vocalMode = settings.vocalSolfegeMode,
        )
    }

    private fun updateLiveState(
        atBeat: Double,
        sampleTimeSec: Double = nowSec(),
        anchorBeatOverride: Double? = null,
        bpsOverride: Double? = null,
        bumpMutation: Boolean = false,
    ) {
        fillActiveNotesBuffer(atBeat)
        val pedals = pedalState
        val lead = queryActiveLeadNote(atBeat)
        val velLevel = activeNotesBuffer.maxOfOrNull { it.velocity.toFloat().coerceIn(0f, 1f) } ?: 0f
        if (bumpMutation) mutationVersion++

        val snapshotNotes = currentSong?.notes ?: emptyList()
        _liveState.value = LiveRenderSnapshot(
            practiceLoop = _practiceLoop.value,
            currentBeat = atBeat,
            isPlaying = isPlaying,
            activeNotes = activeNotesBuffer.toList(),
            activeLeadNote = lead,
            pedalActive = pedals.activeSustain,
            pedalState = pedals,
            notes = snapshotNotes,
            songId = currentSong?.id.orEmpty(),
            mutationVersion = mutationVersion,
            anchorMediaTimeSec = sampleTimeSec,
            anchorBeat = anchorBeatOverride ?: atBeat,
            beatsPerSecond = bpsOverride ?: beatsPerSecond,
            totalBeats = currentSong?.totalBeats ?: 0.0,
            effectiveBpm = effectiveBpm,
            velocityLevel = velLevel,
        )
        if (_activeLeadNote.value?.id != lead?.id) {
            _activeLeadNote.value = lead
        }
    }

    private fun publishSnapshot(force: Boolean) {
        val now = nowSec()
        if (!force && now - lastSnapshotPublishSec < SNAPSHOT_INTERVAL_SEC) return
        lastSnapshotPublishSec = now
        val song = currentSong
        if (song == null) {
            _snapshot.value = PlaybackSnapshot.EMPTY
            _hudState.value = PlaybackHudState()
            return
        }
        val bps = max(0.01, beatsPerSecond)
        val measureInfo = MusicTheory.beatToMeasureInfo(
            beat = currentBeat,
            timeSignature = song.meta.timeSignature,
            pickupBeats = song.pickupBeats,
            timeSignatureChanges = song.timeSignatureChanges,
        )
        val dynamic = queryCurrentDynamic(currentBeat)
        val pedals = pedalState
        val live = _liveState.value

        _hudState.value = PlaybackHudState(
            currentMeasure = measureInfo.measure,
            currentBeatInMeasure = measureInfo.beatInMeasure,
            currentDynamic = dynamic,
            pedalActive = pedals.activeSustain,
            pedalState = pedals,
            velocityLevel = live.velocityLevel,
        )
        _snapshot.value = PlaybackSnapshot(
            isPlaying = isPlaying,
            currentBeat = currentBeat,
            totalBeats = song.totalBeats,
            currentTimeSec = currentBeat / bps,
            totalTimeSec = song.totalBeats / bps,
            currentMeasure = measureInfo.measure,
            currentBeatInMeasure = measureInfo.beatInMeasure,
            activeNotes = live.activeNotes,
            upcomingNotes = emptyList(),
            pedalActive = pedals.activeSustain,
            pedalState = pedals,
            currentDynamic = dynamic,
            effectiveBpm = effectiveBpm,
        )
    }

    private fun matchesHandMode(hand: Hand): Boolean = when (settings.handMode) {
        HandPracticeMode.BOTH -> true
        HandPracticeMode.RIGHT -> hand == Hand.RIGHT
        HandPracticeMode.LEFT -> hand == Hand.LEFT
    }

    private fun fillActiveNotesBuffer(beat: Double): Boolean {
        activeNotesBuffer.clear()
        val song = currentSong ?: run {
            val changed = lastActiveNoteIds.isNotEmpty()
            lastActiveNoteIds = emptyList()
            return changed
        }
        val notes = song.notes
        if (notes.isNotEmpty()) {
            val minStart = beat - maxNoteDuration - BEAT_EPS
            val startIdx = lowerBoundNotes(notes, minStart)
            for (idx in startIdx until notes.size) {
                val note = notes[idx]
                if (note.startBeat > beat + BEAT_EPS) break
                if (note.endBeat > beat + BEAT_EPS && matchesHandMode(note.hand)) {
                    activeNotesBuffer.add(note)
                }
            }
        }
        val changed = song.id != lastActiveSongId ||
            activeNotesBuffer.size != lastActiveNoteIds.size ||
            activeNotesBuffer.indices.any { activeNotesBuffer[it].id != lastActiveNoteIds[it] }
        if (changed) {
            lastActiveSongId = song.id
            lastActiveNoteIds = activeNotesBuffer.map { it.id }
        }
        return changed
    }

    private fun queryActiveLeadNote(beat: Double): LeadMelodyNote? {
        val leads = _leadMelodyNotes.value
        if (leads.isEmpty()) return null
        var lo = 0
        var hi = leads.size
        while (lo < hi) {
            val mid = (lo + hi) ushr 1
            if (leads[mid].startBeat <= beat + BEAT_EPS) lo = mid + 1 else hi = mid
        }
        val candidate = leads.getOrNull(lo - 1) ?: return null
        return if (candidate.endBeat > beat + BEAT_EPS && matchesHandMode(candidate.hand)) candidate else null
    }

    private fun queryCurrentDynamic(beat: Double): DynamicMarking {
        val dynamics = currentSong?.dynamics ?: return DynamicMarking.MF
        if (dynamics.isNotEmpty()) {
            var lo = 0
            var hi = dynamics.size
            while (lo < hi) {
                val mid = (lo + hi) ushr 1
                if (dynamics[mid].beat <= beat + BEAT_EPS) lo = mid + 1 else hi = mid
            }
            if (lo > 0) return dynamics[lo - 1].marking
        }
        return _liveState.value.activeNotes.maxByOrNull { it.velocity }?.let {
            MusicTheory.velocityToDynamic(it.velocity)
        } ?: DynamicMarking.MF
    }

    private fun computeScorePedalActive(beat: Double): Boolean {
        val pedals = currentSong?.pedalEvents ?: return false
        for (p in pedals) {
            if (p.startBeat > beat + BEAT_EPS) break
            if (p.endBeat > beat + BEAT_EPS) return true
        }
        return false
    }

    private fun lowerBoundNotes(notes: List<NoteEvent>, beat: Double): Int {
        var lo = 0
        var hi = notes.size
        while (lo < hi) {
            val mid = (lo + hi) ushr 1
            if (notes[mid].startBeat < beat) lo = mid + 1 else hi = mid
        }
        return lo
    }

    companion object {
        private const val BEAT_EPS = 1e-6
        private const val SNAPSHOT_INTERVAL_SEC = 0.2
        private var sessionCounter = 0L

        @Synchronized
        private fun nextSessionId(): Long {
            sessionCounter++
            if (sessionCounter == 0L) sessionCounter = 1L
            return sessionCounter
        }

        fun prepareSong(song: SongDefinition): PreparedSong {
            val sortedNotes = song.notes.sortedWith(compareBy<NoteEvent> { it.startBeat }.thenBy { it.midi })
            val sortedPedals = separatePedalChanges(song.pedalEvents)
            val sortedDynamics = song.dynamics.sortedBy { it.beat }
            val normalizedScore = SongScore(
                notes = sortedNotes,
                pedalEvents = sortedPedals,
                dynamics = sortedDynamics,
                totalBeats = song.totalBeats,
                pickupBeats = song.score.pickupBeats ?: song.meta.pickupBeats,
                timeSignatureChanges = song.timeSignatureChanges,
                tempoEvents = song.score.tempoEvents,
                keySignatureEvents = song.score.keySignatureEvents,
            )
            val normalizedSong = SongDefinition(song.meta, normalizedScore)
            val leads = LeadMelodyExtractor.extract(normalizedSong)
            val segments = LeadMelodyExtractor.buildRibbonSegments(leads)
            val metronomeStep = metronomeStepBeats(normalizedSong)
            val metronome = mutableListOf<Pair<Double, Boolean>>()
            if (metronomeStep > 0.01 && normalizedSong.totalBeats > 0.0) {
                var idx = 0
                while (true) {
                    val b = idx * metronomeStep
                    if (b > normalizedSong.totalBeats + BEAT_EPS) break
                    val info = MusicTheory.beatToMeasureInfo(
                        beat = b,
                        timeSignature = normalizedSong.meta.timeSignature,
                        pickupBeats = normalizedSong.pickupBeats,
                        timeSignatureChanges = normalizedSong.timeSignatureChanges,
                    )
                    metronome.add(b to (!info.isPickup && info.beatInMeasure < 1e-3))
                    idx++
                }
            }
            return PreparedSong(
                song = normalizedSong,
                maxNoteDuration = sortedNotes.maxOfOrNull { it.durationBeats } ?: 0.0,
                leads = leads,
                ribbonSegments = segments,
                metronomeBeats = metronome,
            )
        }

        private fun metronomeStepBeats(song: SongDefinition): Double {
            val ts = song.meta.timeSignature
            if (ts.denominator == 8 && ts.numerator >= 6 && ts.numerator % 3 == 0) return 1.5
            if (ts.denominator == 8) return 0.5
            return 1.0
        }

        /** Merges overlapping holds and carves up to 0.04 beats gap at shared pedal-change boundaries. */
        fun separatePedalChanges(pedals: List<PedalEvent>): List<PedalEvent> {
            val holds = mutableListOf<PedalEvent>()
            for (event in pedals.sortedBy { it.startBeat }) {
                if (event.endBeat <= event.startBeat + BEAT_EPS) continue
                val last = holds.lastOrNull()
                if (last != null && event.startBeat < last.endBeat - BEAT_EPS) {
                    holds[holds.lastIndex] = last.copy(endBeat = max(last.endBeat, event.endBeat))
                } else {
                    holds.add(event)
                }
            }
            for (i in 1 until holds.size) {
                val prev = holds[i - 1]
                val next = holds[i]
                if (next.startBeat - prev.endBeat > BEAT_EPS) continue
                val lift = min(0.04, (prev.endBeat - prev.startBeat) / 4.0)
                val press = min(0.04, (next.endBeat - next.startBeat) / 4.0)
                holds[i - 1] = prev.copy(endBeat = prev.endBeat - lift)
                holds[i] = next.copy(startBeat = next.startBeat + press)
            }
            return holds
        }
    }
}
