package com.ypw.pianovis.audio

import android.content.Context
import kotlinx.coroutines.flow.StateFlow

/** Active piano synthesis backend mode. */
enum class AudioEngineMode {
    SALAMANDER,
    SYNTH,
}

/** Practice hand filter applied inside the audio sequencer. */
enum class AudioHandMode {
    BOTH,
    RIGHT,
    LEFT,
}

/** Real-time singing solfège mode. */
enum class AudioVocalMode {
    OFF,
    FIXED,
    MOVABLE,
}

/** Piano pedal channel identifiers. */
enum class AudioPedalKind {
    SUSTAIN,
    SOSTENUTO,
    UNA_CORDA,
}

/** Value-type note event accepted by the standalone audio engine. */
data class AudioNoteEvent(
    val startSec: Double,
    val durationSec: Double,
    val midi: Int,
    val velocity: Float,
    val hand: AudioHandMode = AudioHandMode.RIGHT,
    val detuneCents: Float = 0f,
    val isLead: Boolean = false,
    val fixedSyllableIndex: Int = 0,
    val movableSyllableIndex: Int = 0,
)

/** Value-type pedal transition event accepted by the standalone audio engine. */
data class AudioPedalEvent(
    val timeSec: Double,
    val active: Boolean,
    val kind: AudioPedalKind = AudioPedalKind.SUSTAIN,
)

/** Value-type metronome click event (honors pickups and meter changes). */
data class AudioMetronomeEvent(
    val timeSec: Double,
    val isAccent: Boolean,
)

/** Compiled score timeline payload decoupled from the data/engine packages. */
data class AudioScorePayload(
    val notes: List<AudioNoteEvent>,
    val pedals: List<AudioPedalEvent> = emptyList(),
    val metronomeBeats: List<AudioMetronomeEvent> = emptyList(),
    val totalDurationSec: Double = 0.0,
    val baseBpm: Double = 120.0,
)

/** Lock-screen / notification playback metadata published via MediaSessionCompat. */
data class AudioPlaybackMetadata(
    val title: String,
    val artist: String,
    val album: String = "PianoVis",
    val durationSec: Double = 0.0,
    val positionSec: Double = 0.0,
    val isPlaying: Boolean = false,
    val queueIndex: Int = 0,
    val queueCount: Int = 1,
    val actionPreviousLabel: String = "Previous",
    val actionPlayLabel: String = "Play",
    val actionPauseLabel: String = "Pause",
    val actionNextLabel: String = "Next",
    val channelName: String = "PianoVis",
)

/** Callbacks invoked by system media controls (notification, lock screen, headset). */
interface MediaSessionCommandListener {
    fun onPlay()
    fun onPause()
    fun onTogglePlayPause()
    fun onNextTrack()
    fun onPreviousTrack()
    fun onSeekTo(positionSec: Double)
    fun onStop() {}
}

/** Standalone audio engine control surface for clean integration with the engine package. */
interface PlaybackAudioController {
    val loadedSampleCount: StateFlow<Int>
    val engineMode: StateFlow<AudioEngineMode>
    val isRunning: Boolean
    val testMuted: Boolean

    fun loadSamplesAsync(context: Context)

    fun scheduleScore(
        notes: List<AudioNoteEvent>,
        pedals: List<AudioPedalEvent> = emptyList(),
        startSec: Double = 0.0,
        tempoScale: Double = 1.0,
        handMode: AudioHandMode = AudioHandMode.BOTH,
    )

    fun scheduleScore(
        payload: AudioScorePayload,
        startSec: Double = 0.0,
        tempoScale: Double = 1.0,
        handMode: AudioHandMode = AudioHandMode.BOTH,
    )

    fun play(startSec: Double = currentAudioTimeSec())
    fun pause()
    fun updatePedals(sustain: Boolean, sostenuto: Boolean, unaCorda: Boolean)
    fun triggerFreeNote(midi: Int, velocity: Float)
    fun releaseFreeNote(midi: Int)
    fun stopAll(fadeOut: Boolean = true)
    fun seekTo(timeSec: Double)
    fun setVolume(volume: Float)
    fun setEngineMode(mode: AudioEngineMode)
    fun setTempoScale(scale: Double)
    fun setHandMode(mode: AudioHandMode)
    fun setVocalSolfege(mode: AudioVocalMode, volume: Float)
    fun setMetronomeEnabled(enabled: Boolean, volume: Float = 0.78f)
    fun triggerMetronomeClick(isAccent: Boolean, volume: Float = 0.78f)
    fun currentAudioTimeSec(): Double
    fun renderOfflineForTest(durationSec: Double, sampleRate: Int = 48_000): FloatArray
    fun release()
}
