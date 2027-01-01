package com.ypw.pianovis

import android.content.Context
import android.net.Uri
import android.os.Handler
import android.os.Looper
import com.ypw.pianovis.app.AppLanguage
import com.ypw.pianovis.app.AppStrings
import com.ypw.pianovis.audio.AudioEngineMode
import com.ypw.pianovis.audio.AudioHandMode
import com.ypw.pianovis.audio.AudioMetronomeEvent
import com.ypw.pianovis.audio.AudioNoteEvent
import com.ypw.pianovis.audio.AudioPedalEvent
import com.ypw.pianovis.audio.AudioPedalKind
import com.ypw.pianovis.audio.AudioPlaybackMetadata
import com.ypw.pianovis.audio.AudioScorePayload
import com.ypw.pianovis.audio.AudioVocalMode
import com.ypw.pianovis.audio.MediaSessionCommandListener
import com.ypw.pianovis.audio.PianoAudioEngine
import com.ypw.pianovis.audio.PianoPlaybackService
import com.ypw.pianovis.audio.SolfegeVoiceEngine
import com.ypw.pianovis.data.ChordSymbolDetector
import com.ypw.pianovis.data.LibraryImportMode
import com.ypw.pianovis.engine.AudioClockBridge
import com.ypw.pianovis.engine.AudioClockTelemetry
import com.ypw.pianovis.engine.AudioEngineDelegate
import com.ypw.pianovis.engine.HandPlan
import com.ypw.pianovis.engine.LeadMelodyNote
import com.ypw.pianovis.engine.LiveRenderSnapshot
import com.ypw.pianovis.engine.PianoVisState
import com.ypw.pianovis.engine.SolfegeRibbonSegment
import com.ypw.pianovis.model.CameraPreset
import com.ypw.pianovis.model.Hand
import com.ypw.pianovis.model.HandPracticeMode
import com.ypw.pianovis.model.HomeGroupBy
import com.ypw.pianovis.model.HomeKeyFilter
import com.ypw.pianovis.model.HomeSortBy
import com.ypw.pianovis.model.KeyLabelMode
import com.ypw.pianovis.model.LibraryInfo
import com.ypw.pianovis.model.MusicTheory
import com.ypw.pianovis.model.NoteBadgeMode
import com.ypw.pianovis.model.PedalType
import com.ypw.pianovis.model.PlayOrderMode
import com.ypw.pianovis.model.PlannedHandPose
import com.ypw.pianovis.model.PracticeLoop
import com.ypw.pianovis.model.SettingsPreset
import com.ypw.pianovis.model.SolfegeSystem
import com.ypw.pianovis.model.SongCatalogEntry
import com.ypw.pianovis.model.SongCategory
import com.ypw.pianovis.model.SongDefinition
import com.ypw.pianovis.model.SongPreview
import com.ypw.pianovis.model.VisualMode
import com.ypw.pianovis.model.VisualizerSettings
import com.ypw.pianovis.model.VocalSolfegeMode
import com.ypw.pianovis.sheet.SheetAccidental
import com.ypw.pianovis.sheet.SheetBadgeMode
import com.ypw.pianovis.sheet.SheetChordItem
import com.ypw.pianovis.sheet.SheetDynamicItem
import com.ypw.pianovis.sheet.SheetHand
import com.ypw.pianovis.sheet.SheetHandMode
import com.ypw.pianovis.sheet.SheetKeySignature
import com.ypw.pianovis.sheet.SheetMarker
import com.ypw.pianovis.sheet.SheetMarkerKind
import com.ypw.pianovis.sheet.SheetMeasureItem
import com.ypw.pianovis.sheet.SheetNoteItem
import com.ypw.pianovis.sheet.SheetOverlayState
import com.ypw.pianovis.sheet.SheetPedalSpan
import com.ypw.pianovis.sheet.SheetScoreData
import com.ypw.pianovis.sheet.SheetSolfegeSystem
import com.ypw.pianovis.sheet.SheetTempoPoint
import com.ypw.pianovis.sheet.SheetTimeSignature
import com.ypw.pianovis.sheet.SheetTimeSignatureChange
import com.ypw.pianovis.stage3d.StageActiveKey
import com.ypw.pianovis.stage3d.StageCameraPreset
import com.ypw.pianovis.stage3d.StageFrameSnapshot
import com.ypw.pianovis.stage3d.StageHandFingerTarget
import com.ypw.pianovis.stage3d.StageHandPose
import com.ypw.pianovis.stage3d.StageHandPracticeMode
import com.ypw.pianovis.stage3d.StageHandSide
import com.ypw.pianovis.stage3d.StageKeyLabelMode
import com.ypw.pianovis.stage3d.StageMetrics
import com.ypw.pianovis.stage3d.StageNoteBadgeMode
import com.ypw.pianovis.stage3d.StageNoteBar
import com.ypw.pianovis.stage3d.StageSettings
import com.ypw.pianovis.stage3d.StageSolfegeSystem
import com.ypw.pianovis.stage3d.StageVisualMode
import com.ypw.pianovis.ui.UiAudioEngineMode
import com.ypw.pianovis.ui.UiCameraPreset
import com.ypw.pianovis.ui.UiCatalogGroupMode
import com.ypw.pianovis.ui.UiCatalogSection
import com.ypw.pianovis.ui.UiCatalogSortMode
import com.ypw.pianovis.ui.UiComposerFacet
import com.ypw.pianovis.ui.UiHandPracticeMode
import com.ypw.pianovis.ui.UiKeyLabelMode
import com.ypw.pianovis.ui.UiKeySignatureFilter
import com.ypw.pianovis.ui.UiLibraryImportMode
import com.ypw.pianovis.ui.UiLibraryInfo
import com.ypw.pianovis.ui.UiLibraryPackInfo
import com.ypw.pianovis.ui.UiLibrarySourceRecord
import com.ypw.pianovis.ui.UiNoteBadgeMode
import com.ypw.pianovis.ui.UiPlayOrderMode
import com.ypw.pianovis.ui.UiPlaylistState
import com.ypw.pianovis.ui.UiPracticeLoopState
import com.ypw.pianovis.ui.UiPreviewChord
import com.ypw.pianovis.ui.UiPreviewNote
import com.ypw.pianovis.ui.UiSettingsPreset
import com.ypw.pianovis.ui.UiSolfegeNote
import com.ypw.pianovis.ui.UiSolfegePhrase
import com.ypw.pianovis.ui.UiSolfegeSystem
import com.ypw.pianovis.ui.UiSongCategory
import com.ypw.pianovis.ui.UiSongPreview
import com.ypw.pianovis.ui.UiSongSummary
import com.ypw.pianovis.ui.UiVisualizerMode
import com.ypw.pianovis.ui.UiVisualizerSettings
import com.ypw.pianovis.ui.UiVocalSolfegeMode
import java.util.concurrent.atomic.AtomicLong
import kotlin.math.abs
import kotlin.math.ceil
import kotlin.math.floor
import kotlin.math.max
import kotlin.math.min

/**
 * Wires `engine/PianoVisState` cleanly to `audio/PianoAudioEngine`, `PianoPlaybackService`,
 * `stage3d/PianoStage3DView`, `sheet/SheetMusicView`, and `ui/PianoVisRoot`.
 */
class PianoVisAudioBridge(
    private val context: Context,
    private val state: PianoVisState,
    val audioEngine: PianoAudioEngine,
) : AudioEngineDelegate {

    private val mainHandler = Handler(Looper.getMainLooper())
    private var lastSong: SongDefinition? = null
    private var lastLeads: List<LeadMelodyNote> = emptyList()
    private var lastMetronomeBeats: List<Pair<Double, Boolean>> = emptyList()
    private var lastPayload: AudioScorePayload = AudioScorePayload(emptyList())
    private var scheduledPayloadRef: AudioScorePayload? = null
    private var scheduledTempoScale: Double = Double.NaN
    private var scheduledHandMode: HandPracticeMode? = null
    private var currentHandMode: HandPracticeMode = HandPracticeMode.BOTH
    private var currentTempoScale: Double = 1.0
    private var currentShowPedal: Boolean = true
    private var currentMetronomeEnabled: Boolean = false
    private var currentVocalMode: VocalSolfegeMode = VocalSolfegeMode.OFF
    private var currentVocalVolume: Double = 0.72
    private var scoreSustain: Boolean = false
    private var manualSustain: Boolean = false
    private var currentSostenuto: Boolean = false
    private var currentUnaCorda: Boolean = false
    private var activeSessionId: Long = 0L
    private var isPlayingNow: Boolean = false
    private var lastAnchorBeat: Double = 0.0
    private var lastAnchorSec: Double = 0.0
    private val heartbeat = AtomicLong(0L)

    private fun pushPedals() {
        val sustain = (currentShowPedal && scoreSustain) || manualSustain
        audioEngine.updatePedals(sustain, currentSostenuto, currentUnaCorda)
    }

    private val clockBridgeImpl = object : AudioClockBridge {
        override val renderHeartbeat: Long
            get() = heartbeat.get()

        override var onSequencerEnded: ((Long) -> Unit)? = null

        override fun readSequencerTelemetry(): AudioClockTelemetry {
            val song = lastSong
            val bpm = max(1.0, song?.meta?.bpm ?: 120.0)
            val bps = (bpm * currentTempoScale) / 60.0
            val sec = audioEngine.currentAudioTimeSec()
            // `currentAudioTimeSec()` returns unscaled score seconds, so multiply by unscaled bpm / 60.
            val beat = if (song != null) sec * (bpm / 60.0) else 0.0
            val totalBeats = song?.totalBeats ?: 0.0
            val reachedEnd = isPlayingNow && totalBeats > 0.0 && beat >= totalBeats - 1e-3
            return AudioClockTelemetry(
                sessionId = activeSessionId,
                renderHeartbeat = heartbeat.incrementAndGet(),
                beat = beat.coerceIn(0.0, max(totalBeats, 0.0)),
                beatsPerSecond = bps,
                mediaTimeSec = System.nanoTime() / 1_000_000_000.0,
                isPlaying = isPlayingNow,
                hasReachedEnd = reachedEnd,
                scorePedalActive = scoreSustain,
            )
        }

        override fun loadTimeline(
            song: SongDefinition,
            leads: List<LeadMelodyNote>,
            metronomeBeats: List<Pair<Double, Boolean>>,
        ) {
            lastSong = song
            lastLeads = leads
            lastMetronomeBeats = metronomeBeats
            lastPayload = buildAudioPayload(song, leads, metronomeBeats)
            scheduledPayloadRef = lastPayload
            scheduledTempoScale = currentTempoScale
            scheduledHandMode = currentHandMode
            scoreSustain = false
            audioEngine.scheduleScore(
                payload = lastPayload,
                startSec = 0.0,
                tempoScale = currentTempoScale,
                handMode = currentHandMode.toAudio(),
            )
        }

        override fun updateSequencerConfig(
            tempoScale: Double,
            handMode: HandPracticeMode,
            showPedal: Boolean,
            metronomeEnabled: Boolean,
            vocalMode: VocalSolfegeMode,
        ) {
            currentTempoScale = tempoScale
            currentHandMode = handMode
            currentShowPedal = showPedal
            currentMetronomeEnabled = metronomeEnabled
            currentVocalMode = vocalMode
            audioEngine.setTempoScale(tempoScale)
            audioEngine.setHandMode(handMode.toAudio())
            audioEngine.setMetronomeEnabled(metronomeEnabled)
            audioEngine.setVocalSolfege(vocalMode.toAudio(), currentVocalVolume.toFloat())
        }

        override fun playSequencer(fromBeat: Double, sessionId: Long) {
            activeSessionId = sessionId
            isPlayingNow = true
            val sec = beatToAudioSec(fromBeat)
            lastAnchorBeat = fromBeat
            lastAnchorSec = sec
            if (scheduledPayloadRef !== lastPayload) {
                scheduledPayloadRef = lastPayload
                scheduledTempoScale = currentTempoScale
                scheduledHandMode = currentHandMode
                audioEngine.scheduleScore(
                    payload = lastPayload,
                    startSec = sec,
                    tempoScale = currentTempoScale,
                    handMode = currentHandMode.toAudio(),
                )
            } else {
                if (scheduledTempoScale != currentTempoScale) {
                    scheduledTempoScale = currentTempoScale
                    audioEngine.setTempoScale(currentTempoScale)
                }
                if (scheduledHandMode != currentHandMode) {
                    scheduledHandMode = currentHandMode
                    audioEngine.setHandMode(currentHandMode.toAudio())
                }
            }
            audioEngine.play(sec)
            publishMediaMetadata(isPlaying = true, positionBeat = fromBeat)
        }

        override fun pauseSequencer() {
            isPlayingNow = false
            audioEngine.pause()
            publishMediaMetadata(isPlaying = false, positionBeat = state.playbackEngine.snapshot.value.currentBeat)
        }

        override fun seekSequencer(toBeat: Double, sessionId: Long) {
            activeSessionId = sessionId
            val sec = beatToAudioSec(toBeat)
            lastAnchorBeat = toBeat
            lastAnchorSec = sec
            audioEngine.seekTo(sec)
            publishMediaMetadata(isPlaying = isPlayingNow, positionBeat = toBeat)
        }

        override fun stopSequencer() {
            isPlayingNow = false
            audioEngine.stopAll(fadeOut = true)
            PianoPlaybackService.stop(context)
        }

        override fun stopAll() {
            isPlayingNow = false
            audioEngine.stopAll(fadeOut = true)
        }

        override fun stopSolfege() {
            audioEngine.solfegeEngine.stop()
        }

        override fun setPracticeLoop(range: PracticeLoop.Active?, isPlaying: Boolean, sessionId: Long) {
            activeSessionId = sessionId
            isPlayingNow = isPlaying
        }

        override fun setScorePedal(active: Boolean) {
            scoreSustain = active
            pushPedals()
        }

        override fun setManualPedal(active: Boolean) {
            manualSustain = active
            pushPedals()
        }

        override fun setSostenutoPedal(active: Boolean) {
            currentSostenuto = active
            pushPedals()
        }

        override fun setUnaCordaPedal(active: Boolean) {
            currentUnaCorda = active
            pushPedals()
        }

        override fun setVolume(volume: Double) {
            audioEngine.setVolume(volume.toFloat())
        }

        override fun setVocalSolfege(mode: VocalSolfegeMode, volume: Double) {
            currentVocalMode = mode
            currentVocalVolume = volume
            audioEngine.setVocalSolfege(mode.toAudio(), volume.toFloat())
        }

        override fun startIfNeeded() {
            audioEngine.startIfNeeded()
        }
    }

    init {
        PianoPlaybackService.setTestMuted(audioEngine.testMuted)
        PianoPlaybackService.setCommandListener(object : MediaSessionCommandListener {
            override fun onPlay() = state.playCurrentTrack()
            override fun onPause() = state.pauseCurrentTrack()
            override fun onTogglePlayPause() = state.togglePlay()
            override fun onNextTrack() = state.playlistNext(manual = true)
            override fun onPreviousTrack() = state.playlistPrev()
            override fun onSeekTo(positionSec: Double) = state.seekToTimeSeconds(positionSec)
            override fun onStop() = state.pauseCurrentTrack()
        })
        audioEngine.onPlaybackEnded = {
            val endedSessionId = activeSessionId
            mainHandler.post {
                if (endedSessionId == activeSessionId) {
                    clockBridgeImpl.onSequencerEnded?.invoke(endedSessionId)
                }
            }
        }
        audioEngine.onAudioInterruption = { paused, _ ->
            if (paused) {
                mainHandler.post { state.pauseCurrentTrack() }
            }
        }
        audioEngine.loadSamplesAsync(context)
    }

    override fun playNote(midi: Int, velocity: Double, durationSec: Double) {
        audioEngine.triggerFreeNote(midi, velocity.toFloat())
    }

    fun releaseNote(midi: Int) {
        audioEngine.releaseFreeNote(midi)
    }

    override fun scheduleSong(song: SongDefinition, leads: List<LeadMelodyNote>, fromBeat: Double) {
        lastSong = song
        lastLeads = leads
        val payload = buildAudioPayload(song, leads, lastMetronomeBeats)
        lastPayload = payload
        scheduledPayloadRef = payload
        scheduledTempoScale = currentTempoScale
        scheduledHandMode = currentHandMode
        audioEngine.scheduleScore(
            payload = payload,
            startSec = beatToAudioSec(fromBeat),
            tempoScale = currentTempoScale,
            handMode = currentHandMode.toAudio(),
        )
    }

    override fun cancelAll() {
        isPlayingNow = false
        audioEngine.stopAll(fadeOut = true)
        PianoPlaybackService.stop(context)
    }

    override fun setPedal(type: PedalType, active: Boolean) {
        when (type) {
            PedalType.SUSTAIN -> manualSustain = active
            PedalType.SOSTENUTO -> currentSostenuto = active
            PedalType.UNA_CORDA -> currentUnaCorda = active
        }
        pushPedals()
    }

    override fun setVolume(volume: Double) {
        audioEngine.setVolume(volume.toFloat())
    }

    override fun setTempoScale(tempoScale: Double) {
        currentTempoScale = tempoScale
        audioEngine.setTempoScale(tempoScale)
    }

    override fun setVocalSolfege(mode: VocalSolfegeMode, volume: Double) {
        currentVocalMode = mode
        currentVocalVolume = volume
        audioEngine.setVocalSolfege(mode.toAudio(), volume.toFloat())
    }

    override fun setMetronomeEnabled(enabled: Boolean) {
        currentMetronomeEnabled = enabled
        audioEngine.setMetronomeEnabled(enabled)
    }

    override fun setTestMuted(muted: Boolean) {
        PianoPlaybackService.setTestMuted(muted)
    }

    fun setEngineMode(mode: UiAudioEngineMode) {
        audioEngine.setEngineMode(if (mode == UiAudioEngineMode.SYNTH) AudioEngineMode.SYNTH else AudioEngineMode.SALAMANDER)
    }

    override fun clockBridge(): AudioClockBridge = clockBridgeImpl

    fun publishMediaMetadata(isPlaying: Boolean, positionBeat: Double) {
        if (audioEngine.testMuted) return
        val song = lastSong ?: return
        val lang = state.language.value
        val strings = state.appStrings.value
        val bpm = max(1.0, song.meta.bpm)
        val totalSec = song.totalBeats * 60.0 / bpm
        val posSec = (positionBeat * 60.0 / bpm).coerceIn(0.0, totalSec)
        val playlist = state.playlistState.value
        PianoPlaybackService.startOrUpdate(
            context,
            AudioPlaybackMetadata(
                title = song.meta.displayTitle(lang),
                artist = song.meta.displayArtist(lang) { strings.text(it) },
                durationSec = totalSec,
                positionSec = posSec,
                isPlaying = isPlaying,
                queueIndex = max(0, playlist.currentIndex),
                queueCount = max(1, playlist.totalCount),
                actionPreviousLabel = strings.text("ui.controlBar.prevTrack").ifBlank { "Previous" },
                actionPlayLabel = strings.text("ui.controlBar.play").ifBlank { "Play" },
                actionPauseLabel = strings.text("ui.controlBar.pause").ifBlank { "Pause" },
                actionNextLabel = strings.text("ui.controlBar.nextTrack").ifBlank { "Next" },
                channelName = "PianoVis",
            ),
        )
    }

    fun release() {
        PianoPlaybackService.stop(context)
        PianoPlaybackService.setCommandListener(null)
        audioEngine.release()
    }

    private fun beatToAudioSec(beat: Double): Double {
        val bpm = max(1.0, lastSong?.meta?.bpm ?: 120.0)
        return max(0.0, beat) * 60.0 / bpm
    }

    private fun buildAudioPayload(
        song: SongDefinition,
        leads: List<LeadMelodyNote>,
        metronomeBeats: List<Pair<Double, Boolean>>,
    ): AudioScorePayload {
        val bpm = max(1.0, song.meta.bpm)
        val beatSec = 60.0 / bpm
        val leadById = leads.associateBy { it.id }

        val notes = song.notes.map { n ->
            val lead = leadById[n.id]
            AudioNoteEvent(
                startSec = max(0.0, n.startBeat * beatSec),
                durationSec = max(0.03, n.durationBeats * beatSec),
                midi = n.midi,
                velocity = n.velocity.toFloat().coerceIn(0.05f, 1.0f),
                hand = if (n.hand == Hand.LEFT) AudioHandMode.LEFT else AudioHandMode.RIGHT,
                detuneCents = (n.detuneCents ?: 0.0).toFloat(),
                isLead = lead != null,
                fixedSyllableIndex = lead?.let { SolfegeVoiceEngine.normalizeSyllableIndex(it.syllableFixed) } ?: 0,
                movableSyllableIndex = lead?.let { SolfegeVoiceEngine.normalizeSyllableIndex(it.syllableMovable) } ?: 0,
            )
        }

        val pedals = ArrayList<AudioPedalEvent>(song.pedalEvents.size * 2)
        for (p in song.pedalEvents) {
            val kind = when (p.type) {
                PedalType.SUSTAIN -> AudioPedalKind.SUSTAIN
                PedalType.SOSTENUTO -> AudioPedalKind.SOSTENUTO
                PedalType.UNA_CORDA -> AudioPedalKind.UNA_CORDA
            }
            pedals.add(AudioPedalEvent(max(0.0, p.startBeat * beatSec), true, kind))
            pedals.add(AudioPedalEvent(max(0.0, p.endBeat * beatSec), false, kind))
        }

        val metro = metronomeBeats.map { (beat, isAccent) ->
            AudioMetronomeEvent(max(0.0, beat * beatSec), isAccent)
        }

        return AudioScorePayload(
            notes = notes,
            pedals = pedals,
            metronomeBeats = metro,
            totalDurationSec = max(0.0, song.totalBeats * beatSec),
            baseBpm = bpm,
        )
    }

    private fun HandPracticeMode.toAudio(): AudioHandMode = when (this) {
        HandPracticeMode.LEFT -> AudioHandMode.LEFT
        HandPracticeMode.BOTH -> AudioHandMode.BOTH
        HandPracticeMode.RIGHT -> AudioHandMode.RIGHT
    }

    private fun VocalSolfegeMode.toAudio(): AudioVocalMode = when (this) {
        VocalSolfegeMode.OFF -> AudioVocalMode.OFF
        VocalSolfegeMode.FIXED -> AudioVocalMode.FIXED
        VocalSolfegeMode.MOVABLE -> AudioVocalMode.MOVABLE
    }
}

// MARK: - Domain <-> UI / Stage3D / Sheet Mappers

object MobileBridgeMappers {

    fun SongCategory.toUi(): UiSongCategory = when (this) {
        SongCategory.BEGINNER -> UiSongCategory.BEGINNER
        SongCategory.ETUDE -> UiSongCategory.ETUDE
        SongCategory.CLASSICAL -> UiSongCategory.CLASSICAL
        SongCategory.MODERN -> UiSongCategory.MODERN
        SongCategory.OST -> UiSongCategory.OST
        SongCategory.POP -> UiSongCategory.POP
    }

    fun UiSongCategory.toDomain(): SongCategory = when (this) {
        UiSongCategory.BEGINNER -> SongCategory.BEGINNER
        UiSongCategory.ETUDE -> SongCategory.ETUDE
        UiSongCategory.CLASSICAL -> SongCategory.CLASSICAL
        UiSongCategory.MODERN -> SongCategory.MODERN
        UiSongCategory.OST -> SongCategory.OST
        UiSongCategory.POP -> SongCategory.POP
    }

    fun HomeSortBy.toUi(): UiCatalogSortMode = when (this) {
        HomeSortBy.POPULAR -> UiCatalogSortMode.POPULAR
        HomeSortBy.DIFFICULTY_ASC -> UiCatalogSortMode.DIFFICULTY_ASC
        HomeSortBy.DIFFICULTY_DESC -> UiCatalogSortMode.DIFFICULTY_DESC
        HomeSortBy.DURATION_ASC -> UiCatalogSortMode.DURATION_ASC
        HomeSortBy.DURATION_DESC -> UiCatalogSortMode.DURATION_DESC
        HomeSortBy.BPM_DESC -> UiCatalogSortMode.BPM_DESC
        HomeSortBy.TITLE -> UiCatalogSortMode.TITLE
    }

    fun UiCatalogSortMode.toDomain(): HomeSortBy = when (this) {
        UiCatalogSortMode.POPULAR -> HomeSortBy.POPULAR
        UiCatalogSortMode.DIFFICULTY_ASC -> HomeSortBy.DIFFICULTY_ASC
        UiCatalogSortMode.DIFFICULTY_DESC -> HomeSortBy.DIFFICULTY_DESC
        UiCatalogSortMode.DURATION_ASC -> HomeSortBy.DURATION_ASC
        UiCatalogSortMode.DURATION_DESC -> HomeSortBy.DURATION_DESC
        UiCatalogSortMode.BPM_DESC -> HomeSortBy.BPM_DESC
        UiCatalogSortMode.TITLE -> HomeSortBy.TITLE
    }

    fun HomeGroupBy.toUi(): UiCatalogGroupMode = when (this) {
        HomeGroupBy.NONE -> UiCatalogGroupMode.NONE
        HomeGroupBy.CATEGORY -> UiCatalogGroupMode.CATEGORY
        HomeGroupBy.DIFFICULTY -> UiCatalogGroupMode.DIFFICULTY
        HomeGroupBy.KEY -> UiCatalogGroupMode.KEY
        HomeGroupBy.ARTIST -> UiCatalogGroupMode.ARTIST
    }

    fun UiCatalogGroupMode.toDomain(): HomeGroupBy = when (this) {
        UiCatalogGroupMode.NONE -> HomeGroupBy.NONE
        UiCatalogGroupMode.CATEGORY -> HomeGroupBy.CATEGORY
        UiCatalogGroupMode.DIFFICULTY -> HomeGroupBy.DIFFICULTY
        UiCatalogGroupMode.KEY -> HomeGroupBy.KEY
        UiCatalogGroupMode.ARTIST -> HomeGroupBy.ARTIST
    }

    fun HomeKeyFilter.toUi(): UiKeySignatureFilter = when (this) {
        HomeKeyFilter.ALL -> UiKeySignatureFilter.ALL
        HomeKeyFilter.NATURAL -> UiKeySignatureFilter.NATURAL
        HomeKeyFilter.SHARP -> UiKeySignatureFilter.SHARP
        HomeKeyFilter.FLAT -> UiKeySignatureFilter.FLAT
    }

    fun UiKeySignatureFilter.toDomain(): HomeKeyFilter = when (this) {
        UiKeySignatureFilter.ALL -> HomeKeyFilter.ALL
        UiKeySignatureFilter.NATURAL -> HomeKeyFilter.NATURAL
        UiKeySignatureFilter.SHARP -> HomeKeyFilter.SHARP
        UiKeySignatureFilter.FLAT -> HomeKeyFilter.FLAT
    }

    fun PlayOrderMode.toUi(): UiPlayOrderMode = when (this) {
        PlayOrderMode.LIST_LOOP -> UiPlayOrderMode.LIST_LOOP
        PlayOrderMode.SINGLE_LOOP -> UiPlayOrderMode.SINGLE_LOOP
        PlayOrderMode.SHUFFLE -> UiPlayOrderMode.SHUFFLE
    }

    fun UiPlayOrderMode.toDomain(): PlayOrderMode = when (this) {
        UiPlayOrderMode.LIST_LOOP -> PlayOrderMode.LIST_LOOP
        UiPlayOrderMode.SINGLE_LOOP -> PlayOrderMode.SINGLE_LOOP
        UiPlayOrderMode.SHUFFLE -> PlayOrderMode.SHUFFLE
    }

    fun UiLibraryImportMode.toDomain(): LibraryImportMode = when (this) {
        UiLibraryImportMode.AUTO -> LibraryImportMode.AUTO
        UiLibraryImportMode.MERGE -> LibraryImportMode.MERGE
        UiLibraryImportMode.REPLACE -> LibraryImportMode.REPLACE
    }

    fun UiSettingsPreset.toDomain(): SettingsPreset = when (this) {
        UiSettingsPreset.CONCERT -> SettingsPreset.CONCERT
        UiSettingsPreset.PRACTICE -> SettingsPreset.PRACTICE
        UiSettingsPreset.SIGHT_READ -> SettingsPreset.SIGHT_READ
    }

    fun VisualizerSettings.toUi(
        isDarkTheme: Boolean,
        audioEngineMode: UiAudioEngineMode,
    ): UiVisualizerSettings = UiVisualizerSettings(
        mode = if (mode == VisualMode.SHEET) UiVisualizerMode.SHEET else UiVisualizerMode.WATERFALL,
        handMode = when (handMode) {
            HandPracticeMode.LEFT -> UiHandPracticeMode.LEFT
            HandPracticeMode.BOTH -> UiHandPracticeMode.BOTH
            HandPracticeMode.RIGHT -> UiHandPracticeMode.RIGHT
        },
        noteBadgeMode = when (noteBadgeMode) {
            NoteBadgeMode.FINGER -> UiNoteBadgeMode.FINGER
            NoteBadgeMode.SOLFEGE -> UiNoteBadgeMode.SOLFEGE
            NoteBadgeMode.NOTE -> UiNoteBadgeMode.NOTE
            NoteBadgeMode.JIANPU -> UiNoteBadgeMode.JIANPU
            NoteBadgeMode.NONE -> UiNoteBadgeMode.NONE
        },
        keyLabelMode = when (keyLabelMode) {
            KeyLabelMode.NONE -> UiKeyLabelMode.NONE
            KeyLabelMode.NOTE -> UiKeyLabelMode.NOTE
            KeyLabelMode.SOLFEGE -> UiKeyLabelMode.SOLFEGE
        },
        cameraPreset = when (cameraPreset) {
            CameraPreset.CLASSIC -> UiCameraPreset.CLASSIC
            CameraPreset.PERFORMER -> UiCameraPreset.PERFORMER
            CameraPreset.CINEMATIC -> UiCameraPreset.CINEMATIC
        },
        showHands = showHands,
        showDynamics = showDynamics,
        showPedal = showPedal,
        showLyricsBar = showLyricsBar,
        metronomeEnabled = metronomeEnabled,
        solfegeSystem = if (solfegeSystem == SolfegeSystem.MOVABLE) UiSolfegeSystem.MOVABLE else UiSolfegeSystem.FIXED,
        vocalSolfegeMode = when (vocalSolfegeMode) {
            VocalSolfegeMode.OFF -> UiVocalSolfegeMode.OFF
            VocalSolfegeMode.FIXED -> UiVocalSolfegeMode.FIXED
            VocalSolfegeMode.MOVABLE -> UiVocalSolfegeMode.MOVABLE
        },
        vocalVolume = vocalSolfegeVolume.toFloat(),
        volume = volume.toFloat(),
        tempoScale = tempoScale.toFloat(),
        waterfallSpeed = waterfallSpeed.toFloat(),
        audioEngineMode = audioEngineMode,
        isDarkTheme = isDarkTheme,
    )

    fun UiVisualizerSettings.toDomain(): VisualizerSettings = VisualizerSettings(
        mode = if (mode == UiVisualizerMode.SHEET) VisualMode.SHEET else VisualMode.WATERFALL,
        tempoScale = tempoScale.toDouble(),
        handMode = when (handMode) {
            UiHandPracticeMode.LEFT -> HandPracticeMode.LEFT
            UiHandPracticeMode.BOTH -> HandPracticeMode.BOTH
            UiHandPracticeMode.RIGHT -> HandPracticeMode.RIGHT
        },
        showHands = showHands,
        showFingering = noteBadgeMode == UiNoteBadgeMode.FINGER,
        noteBadgeMode = when (noteBadgeMode) {
            UiNoteBadgeMode.FINGER -> NoteBadgeMode.FINGER
            UiNoteBadgeMode.SOLFEGE -> NoteBadgeMode.SOLFEGE
            UiNoteBadgeMode.NOTE -> NoteBadgeMode.NOTE
            UiNoteBadgeMode.JIANPU -> NoteBadgeMode.JIANPU
            UiNoteBadgeMode.NONE -> NoteBadgeMode.NONE
        },
        showDynamics = showDynamics,
        showPedal = showPedal,
        keyLabelMode = when (keyLabelMode) {
            UiKeyLabelMode.NONE -> KeyLabelMode.NONE
            UiKeyLabelMode.NOTE -> KeyLabelMode.NOTE
            UiKeyLabelMode.SOLFEGE -> KeyLabelMode.SOLFEGE
        },
        metronomeEnabled = metronomeEnabled,
        solfegeSystem = if (solfegeSystem == UiSolfegeSystem.MOVABLE) SolfegeSystem.MOVABLE else SolfegeSystem.FIXED,
        vocalSolfegeMode = when (vocalSolfegeMode) {
            UiVocalSolfegeMode.OFF -> VocalSolfegeMode.OFF
            UiVocalSolfegeMode.FIXED -> VocalSolfegeMode.FIXED
            UiVocalSolfegeMode.MOVABLE -> VocalSolfegeMode.MOVABLE
        },
        vocalSolfegeVolume = vocalVolume.toDouble(),
        showLyricsBar = showLyricsBar,
        cameraPreset = when (cameraPreset) {
            UiCameraPreset.CLASSIC -> CameraPreset.CLASSIC
            UiCameraPreset.PERFORMER -> CameraPreset.PERFORMER
            UiCameraPreset.CINEMATIC -> CameraPreset.CINEMATIC
        },
        waterfallSpeed = waterfallSpeed.toDouble(),
        volume = volume.toDouble(),
    )

    fun SongPreview.toUi(): UiSongPreview = UiSongPreview(
        minMidi = minMidi,
        maxMidi = maxMidi,
        beatsPerMeasure = beatsPerMeasure,
        pickupBeats = pickupBeats,
        startBeat = startBeat,
        endBeat = endBeat,
        startSec = startSec,
        endSec = endSec,
        totalSec = totalSec,
        notes = notes.map { n ->
            UiPreviewNote(
                xNorm = n.xNorm,
                widthNorm = n.widthNorm,
                midi = n.midi,
                isRightHand = n.isRightHand,
                isLead = n.isLead,
                velocityLevel = n.velocityTier,
            )
        },
        chords = chords.map { (x, label) -> UiPreviewChord(xNorm = x, label = label) },
    )

    fun SongCatalogEntry.toUi(
        language: AppLanguage,
        strings: AppStrings,
        playCount: Int,
        isFavorite: Boolean,
        preview: SongPreview?,
        englishOpusFallback: (String) -> String?,
        scorePitchRange: String? = null,
        measureCount: Int = 0,
    ): UiSongSummary {
        val artist = displayArtist(language) { strings.text(it) }
        val bpmVal = max(1.0, bpm)
        val beatsPerMeasure = max(1.0, (timeSignature.numerator * 4.0) / max(1, timeSignature.denominator))
        val computedMeasures = if (measureCount > 0) measureCount else max(1, ceil((totalBeats - (pickupBeats ?: 0.0)) / beatsPerMeasure).toInt())
        return UiSongSummary(
            id = id,
            title = displayTitle(language),
            subtitle = displaySubtitle(language),
            composer = artist,
            composerKey = artist.trim().lowercase(),
            category = category.toUi(),
            difficulty = difficulty.coerceIn(1, 10),
            keySignatureLabel = keySignature.displayLabel(language),
            timeSignatureNumerator = timeSignature.numerator,
            timeSignatureDenominator = timeSignature.denominator,
            bpm = bpmVal,
            durationSec = displayDurationSec,
            totalBeats = totalBeats,
            pickupBeats = pickupBeats ?: 0.0,
            accentColorHex = accentColor,
            playCount = playCount,
            isFavorite = isFavorite,
            isImported = isImported,
            year = year,
            eraOrStyle = displayEraOrStyle(language) { strings.text(it) },
            catalogOpus = displayCatalogOpus(language, englishOpusFallback),
            tempoMarking = tempoMarking,
            aliases = displayAliases(language),
            originalTitle = displayOriginalTitle(language),
            originalLang = displayOriginalLang(language),
            officialZh = names?.officialZh.orEmpty(),
            officialEn = names?.officialEn.orEmpty(),
            techniqueFocus = displayTechniqueFocus(language) { strings.text(it) },
            detailedIntro = displayDetailedIntro(language) { strings.text(it) },
            practiceTips = displayPracticeTips(language),
            measureCount = computedMeasures,
            noteCount = noteCount,
            pitchRangeLabel = scorePitchRange ?: "—",
            preview = preview?.toUi(),
        )
    }

    fun LibraryInfo.toUi(language: AppLanguage, strings: AppStrings, categoryCounts: Map<UiSongCategory, Int>): UiLibraryInfo =
        UiLibraryInfo(
            name = displayName(language) { strings.text(it) },
            version = version,
            isExternal = isExternalLibrary,
            schemaVersion = schemaVersion,
            builtAt = builtAt,
            fileSizeBytes = fileSizeBytes,
            songCount = songCount,
            categoryCounts = categoryCounts,
            packs = packs.map { p ->
                UiLibraryPackInfo(
                    id = p.packId,
                    name = if (language == AppLanguage.SIMPLIFIED_CHINESE) p.nameZh.ifBlank { p.nameEn } else p.nameEn.ifBlank { p.nameZh },
                    songCount = p.songCount,
                )
            },
            sources = sources.map { s ->
                UiLibrarySourceRecord(
                    name = s.repoName,
                    songCount = s.songCount,
                    license = s.license,
                    author = "",
                    snapshotDate = s.snapshotDate,
                )
            },
        )

    fun buildSolfegePhrases(
        segments: List<SolfegeRibbonSegment>,
        system: SolfegeSystem,
    ): List<UiSolfegePhrase> {
        var cursor = 0
        return segments.map { seg ->
            val startIdx = cursor
            val notes = seg.notes.map { n ->
                UiSolfegeNote(
                    id = n.id,
                    startBeat = n.startBeat,
                    durationBeats = n.durationBeats,
                    label = n.displayLabel(system),
                    isLeftHand = n.hand == Hand.LEFT,
                )
            }
            cursor += notes.size
            UiSolfegePhrase(startIndex = startIdx, endIndex = cursor, notes = notes)
        }
    }

    fun buildWaveformPeaks(song: SongDefinition?, buckets: Int = 72): List<Float> {
        val src = song ?: return emptyList()
        if (src.notes.isEmpty() || src.totalBeats <= 0.0 || buckets <= 0) return emptyList()
        val acc = FloatArray(buckets)
        for (n in src.notes) {
            val idx = ((n.startBeat / src.totalBeats) * buckets).toInt().coerceIn(0, buckets - 1)
            val v = n.velocity.toFloat().coerceIn(0.05f, 1.0f)
            if (v > acc[idx]) acc[idx] = v
        }
        var maxPeak = 0.01f
        for (p in acc) if (p > maxPeak) maxPeak = p
        return acc.map { (it / maxPeak).coerceIn(0.08f, 1.0f) }
    }

    data class CachedStageBars(
        val songId: String,
        val notes: List<StageNoteBar>,
        val songCenterX: Float,
        val songSpanWidth: Float,
        val beatsPerMeasure: Double,
        val beatStep: Double,
        val preferFlats: Boolean,
        val movableRootPc: Int,
        val bpm: Double,
    )

    fun buildCachedStageBars(
        song: SongDefinition,
        handPlan: HandPlan?,
        settings: VisualizerSettings,
    ): CachedStageBars {
        val notes = if (handPlan != null && handPlan.displayNotes.isNotEmpty()) handPlan.displayNotes else song.notes
        val bpm = max(1.0, song.meta.bpm)
        val ts = song.meta.timeSignature
        val beatsPerMeasure = max(1.0, (ts.numerator * 4.0) / max(1, ts.denominator))
        val beatStep = if (ts.denominator == 8) 0.5 else 1.0
        val preferFlats = song.meta.keySignature.sharps < 0
        val movableRootPc = MusicTheory.movableDoRootPc(song.meta.keySignature)

        val chordLookup = ChordSymbolDetector.buildLookup(notes, song.meta.keySignature, song.pedalEvents)
        val shiftIds = handPlan?.shifts?.shiftedNoteIds.orEmpty()

        var minX = Float.POSITIVE_INFINITY
        var maxX = Float.NEGATIVE_INFINITY
        val stageNotes = ArrayList<StageNoteBar>(notes.size)
        for (n in notes) {
            val kx = StageMetrics.keySpec(n.midi).x
            if (kx < minX) minX = kx
            if (kx > maxX) maxX = kx
            val isShifted = n.id in shiftIds
            val chordGroup = chordLookup.byNoteId[n.id]
            val customLabel = when (settings.noteBadgeMode) {
                NoteBadgeMode.SOLFEGE -> MusicTheory.midiToSolfege(n.midi, song.meta.keySignature, settings.solfegeSystem)
                NoteBadgeMode.JIANPU -> MusicTheory.midiToJianpu(n.midi, song.meta.keySignature, settings.solfegeSystem)
                NoteBadgeMode.NOTE -> MusicTheory.noteName(n.midi, preferFlats)
                else -> null
            }
            stageNotes.add(
                StageNoteBar(
                    id = n.id,
                    midi = n.midi,
                    startBeat = n.startBeat,
                    durationBeats = n.durationBeats,
                    velocity = n.velocity,
                    hand = if (n.hand == Hand.LEFT) StageHandSide.LEFT else StageHandSide.RIGHT,
                    finger = n.finger.coerceIn(1, 5),
                    isActive = false,
                    isShifted = isShifted,
                    chordSymbol = chordGroup?.symbol,
                    chordAnchorId = chordGroup?.anchorId,
                    chordCenterX = chordGroup?.centerX,
                    customLabel = customLabel,
                ),
            )
        }
        val songCenterX = if (minX.isFinite() && maxX.isFinite()) (minX + maxX) * 0.5f else 0f
        val songSpanWidth = if (minX.isFinite() && maxX.isFinite()) max(2.0f, maxX - minX + 1.0f) else StageMetrics.KEYBOARD_TOTAL_WIDTH
        return CachedStageBars(
            songId = song.id,
            notes = stageNotes,
            songCenterX = songCenterX,
            songSpanWidth = songSpanWidth,
            beatsPerMeasure = beatsPerMeasure,
            beatStep = beatStep,
            preferFlats = preferFlats,
            movableRootPc = movableRootPc,
            bpm = bpm,
        )
    }

    fun buildStageSnapshot(
        song: SongDefinition?,
        cachedBars: CachedStageBars?,
        handPlan: HandPlan?,
        live: LiveRenderSnapshot,
        settings: VisualizerSettings,
        manualActiveNotes: Set<Int>,
    ): StageFrameSnapshot {
        val src = song ?: return StageFrameSnapshot.Empty
        val bars = cachedBars ?: buildCachedStageBars(src, handPlan, settings)
        val activeIds = HashSet<String>(live.activeNotes.size)
        val activeVelByMidi = HashMap<Int, Float>(live.activeNotes.size)
        for (n in live.activeNotes) {
            activeIds.add(n.id)
            activeVelByMidi[n.midi] = n.velocity.toFloat()
        }
        val stageNotes = if (activeIds.isEmpty()) {
            bars.notes
        } else {
            bars.notes.map { b -> if (b.id in activeIds) b.copy(isActive = true) else b }
        }
        val activeKeys = live.activeNotes.map { n ->
            StageActiveKey(
                midi = n.midi,
                hand = if (n.hand == Hand.LEFT) StageHandSide.LEFT else StageHandSide.RIGHT,
                velocity = n.velocity,
                noteId = n.id,
            )
        }

        val poseFrame = handPlan?.sampleFrameAtBeat(live.currentBeat, bpmOverride = bars.bpm)
        val leftPose = poseFrame?.let { toStageHandPose(StageHandSide.LEFT, it.leftX, it.leftBlackShift, it.leftIsPedalRelaxed, it.activeLeftFingers, activeVelByMidi, it.leftPose) }
        val rightPose = poseFrame?.let { toStageHandPose(StageHandSide.RIGHT, it.rightX, it.rightBlackShift, it.rightIsPedalRelaxed, it.activeRightFingers, activeVelByMidi, it.rightPose) }

        return StageFrameSnapshot(
            songId = src.id,
            currentBeat = live.currentBeat,
            isPlaying = live.isPlaying,
            bpm = bars.bpm,
            beatsPerMeasure = bars.beatsPerMeasure,
            beatStep = bars.beatStep,
            pickupBeats = src.pickupBeats,
            totalBeats = src.totalBeats,
            preferFlats = bars.preferFlats,
            movableRootPc = bars.movableRootPc,
            songCenterX = bars.songCenterX,
            songSpanWidth = bars.songSpanWidth,
            pedalActive = live.pedalActive,
            notes = stageNotes,
            activeKeys = activeKeys,
            manualActiveNotes = manualActiveNotes,
            leftHandPose = leftPose,
            rightHandPose = rightPose,
            settings = StageSettings(
                mode = if (settings.mode == VisualMode.SHEET) StageVisualMode.SHEET else StageVisualMode.WATERFALL,
                handMode = when (settings.handMode) {
                    HandPracticeMode.LEFT -> StageHandPracticeMode.LEFT
                    HandPracticeMode.BOTH -> StageHandPracticeMode.BOTH
                    HandPracticeMode.RIGHT -> StageHandPracticeMode.RIGHT
                },
                cameraPreset = when (settings.cameraPreset) {
                    CameraPreset.CLASSIC -> StageCameraPreset.CLASSIC
                    CameraPreset.PERFORMER -> StageCameraPreset.PERFORMER
                    CameraPreset.CINEMATIC -> StageCameraPreset.CINEMATIC
                },
                waterfallSpeed = settings.waterfallSpeed.toFloat(),
                noteBadgeMode = when (settings.noteBadgeMode) {
                    NoteBadgeMode.FINGER -> StageNoteBadgeMode.FINGER
                    NoteBadgeMode.SOLFEGE -> StageNoteBadgeMode.SOLFEGE
                    NoteBadgeMode.NOTE -> StageNoteBadgeMode.NOTE
                    NoteBadgeMode.JIANPU -> StageNoteBadgeMode.JIANPU
                    NoteBadgeMode.NONE -> StageNoteBadgeMode.NONE
                },
                keyLabelMode = when (settings.keyLabelMode) {
                    KeyLabelMode.NONE -> StageKeyLabelMode.NONE
                    KeyLabelMode.NOTE -> StageKeyLabelMode.NOTE
                    KeyLabelMode.SOLFEGE -> StageKeyLabelMode.SOLFEGE
                },
                solfegeSystem = if (settings.solfegeSystem == SolfegeSystem.MOVABLE) StageSolfegeSystem.MOVABLE else StageSolfegeSystem.FIXED,
                showHands = settings.showHands,
                showPedal = settings.showPedal,
                showDynamics = settings.showDynamics,
            ),
        )
    }

    private fun toStageHandPose(
        side: StageHandSide,
        wristX: Float,
        blackShift: Float,
        pedalRelaxed: Boolean,
        activeFingers: Map<Int, Int>,
        activeVelByMidi: Map<Int, Float>,
        plannedPose: PlannedHandPose?,
    ): StageHandPose {
        val activeByFinger = HashMap<Int, Int>(activeFingers.size)
        for ((midi, finger) in activeFingers) {
            activeByFinger[finger.coerceIn(1, 5)] = midi
        }
        val fingers = (1..5).map { f ->
            val midi = activeByFinger[f]
            StageHandFingerTarget(
                finger = f,
                midi = midi,
                isActive = midi != null,
                isBlack = midi?.let { StageMetrics.isBlackPitch(it) } ?: false,
                velocity = midi?.let { activeVelByMidi[it] } ?: 0.72f,
                contactWeight = if (midi != null) 1.0f else 0.0f,
                targetX = midi?.let { StageMetrics.keySpec(it).x },
            )
        }
        val hasActive = activeByFinger.isNotEmpty()
        val sign = if (side == StageHandSide.RIGHT) 1f else -1f
        val spread = (plannedPose?.spread ?: 1.0f).coerceIn(1.0f, 1.28f)
        val wideT = ((spread - 1.0f) / 0.22f).coerceIn(0f, 1f)
        val blackShiftZ = blackShift.coerceIn(-0.50f, 0.0f)
        val blackLiftY = (((-blackShiftZ - 0.04f) / 0.14f).coerceIn(0f, 1f)) * StageMetrics.BLACK_KEY_HEIGHT * 0.72f
        val restLiftY = if (hasActive) 0f else 0.10f
        // Keep base wristY here; GLBHandLoader applies the single +0.08f pedalRelaxed lift.
        val wristY = max(
            StageMetrics.WHITE_KEY_TOP_Y + 0.37f,
            StageMetrics.WHITE_KEY_TOP_Y + 0.40f - wideT * 0.04f + blackLiftY + restLiftY,
        )
        var wristZ = StageMetrics.KEY_FRONT_Z + 1.20f - wideT * 0.10f + blackShiftZ

        var blackCount = 0
        var anyBlack = false
        var thumbBlack = false
        var thumbWhite = false
        var minActiveX = Float.POSITIVE_INFINITY
        var maxActiveX = Float.NEGATIVE_INFINITY
        for ((f, midi) in activeByFinger) {
            val spec = StageMetrics.keySpec(midi)
            if (spec.x < minActiveX) minActiveX = spec.x
            if (spec.x > maxActiveX) maxActiveX = spec.x
            if (spec.isBlack) {
                anyBlack = true
                blackCount += 1
                if (f == 1) thumbBlack = true
            } else if (f == 1) {
                thumbWhite = true
            }
        }
        if (hasActive) {
            if (thumbBlack) {
                wristZ = min(wristZ, StageMetrics.KEY_FRONT_Z + 1.20f - 0.50f)
            } else if (anyBlack) {
                val isWide = maxActiveX - minActiveX >= StageMetrics.WHITE_KEY_PITCH * 4.2f
                wristZ = min(wristZ, StageMetrics.KEY_FRONT_Z + 1.20f - (if (isWide) 0.24f else 0.18f))
            } else if (thumbWhite) {
                wristZ = min(wristZ, StageMetrics.KEY_FRONT_Z + 1.20f)
            }
        }
        val blackRatio = if (hasActive) blackCount.toFloat() / activeByFinger.size else 0f
        val chordSpanX = if (activeByFinger.size > 1) maxActiveX - minActiveX else 0f
        val palmPitch = if (hasActive) 0.02f + blackRatio * 0.04f else 0.06f
        val palmRoll = if (hasActive) sign * min(0.08f, chordSpanX * 0.03f) else 0f

        return StageHandPose(
            hand = side,
            wristX = wristX,
            wristY = wristY,
            wristZ = wristZ,
            palmRoll = palmRoll,
            palmPitch = palmPitch,
            palmYaw = 0f,
            pedalRelaxed = pedalRelaxed,
            motion = if (plannedPose != null && plannedPose.travel > 0.0) min(1f, plannedPose.travel.toFloat()) else 0f,
            spreadX = spread,
            blackShift = blackShiftZ,
            fingers = fingers,
        )
    }

    fun buildSheetScore(
        song: SongDefinition,
        handPlan: HandPlan?,
        language: AppLanguage,
    ): SheetScoreData {
        val notes = if (handPlan != null && handPlan.displayNotes.isNotEmpty()) handPlan.displayNotes else song.notes
        val shiftIds = handPlan?.shifts?.shiftedNoteIds.orEmpty()
        val crossIds = handPlan?.crossHandNoteIds.orEmpty()
        val chordLookup = ChordSymbolDetector.buildLookup(notes, song.meta.keySignature, song.pedalEvents)

        val sheetNotes = notes.map { n ->
            SheetNoteItem(
                id = n.id,
                midi = n.midi,
                startBeat = n.startBeat,
                durationBeats = n.durationBeats,
                velocity = n.velocity.toFloat(),
                hand = if (n.hand == Hand.LEFT) SheetHand.LEFT else SheetHand.RIGHT,
                finger = n.finger.takeIf { it in 1..5 },
                accidental = SheetAccidental.fromName(n.accidental),
                isCrossover = n.id in crossIds || (n.isCrossover == true),
                isShifted = n.id in shiftIds,
                chordSymbol = chordLookup.byNoteId[n.id]?.symbol,
            )
        }

        val markers = ArrayList<SheetMarker>()
        for (n in sheetNotes) {
            if (n.isShifted) {
                markers.add(
                    SheetMarker(
                        id = "shift-${n.id}",
                        beat = n.startBeat,
                        hand = n.hand,
                        kind = SheetMarkerKind.HAND_SHIFT,
                        midi = n.midi,
                    ),
                )
            }
            if (n.isCrossover) {
                markers.add(
                    SheetMarker(
                        id = "cross-${n.id}",
                        beat = n.startBeat,
                        hand = n.hand,
                        kind = SheetMarkerKind.CROSS_HAND,
                        midi = n.midi,
                    ),
                )
            }
        }

        val ts = song.meta.timeSignature
        val sheetTs = SheetTimeSignature(ts.numerator, ts.denominator)
        val changes = song.timeSignatureChanges.orEmpty().map {
            SheetTimeSignatureChange(it.beat, SheetTimeSignature(it.numerator, it.denominator))
        }
        val pedalSpans = song.pedalEvents
            .filter { it.type == PedalType.SUSTAIN && it.endBeat > it.startBeat }
            .map { SheetPedalSpan(it.startBeat, it.endBeat) }
        val dynamics = song.dynamics.map { SheetDynamicItem(it.beat, it.marking.rawValue) }
        val tempoPts = song.score.tempoEvents.orEmpty().map { SheetTempoPoint(it.beat, it.bpm) }

        val chordItems = ArrayList<SheetChordItem>()
        var lastChord = ""
        var lastChordBeat = -1.0
        for (n in sheetNotes.sortedBy { it.startBeat }) {
            val c = n.chordSymbol ?: continue
            if (c != lastChord || n.startBeat - lastChordBeat >= 2.0) {
                chordItems.add(SheetChordItem(n.startBeat, c))
                lastChord = c
                lastChordBeat = n.startBeat
            }
        }

        return SheetScoreData(
            id = song.id,
            title = song.meta.displayTitle(language),
            bpm = song.meta.bpm,
            totalBeats = song.totalBeats,
            pickupBeats = song.pickupBeats,
            timeSignature = sheetTs,
            timeSignatureChanges = changes,
            keySignature = SheetKeySignature(song.meta.keySignature.sharps),
            notes = sheetNotes,
            measures = emptyList<SheetMeasureItem>(),
            pedalSpans = pedalSpans,
            dynamics = dynamics,
            markers = markers,
            chords = chordItems,
            tempoPoints = tempoPts,
        )
    }

    fun buildSheetOverlayState(
        live: LiveRenderSnapshot,
        settings: VisualizerSettings,
        strings: AppStrings,
        isBackgrounded: Boolean,
    ): SheetOverlayState = SheetOverlayState(
        currentTimeSec = live.currentBeat * 60.0 / max(1.0, live.effectiveBpm),
        currentBeat = live.currentBeat,
        isPlaying = live.isPlaying,
        handMode = when (settings.handMode) {
            HandPracticeMode.LEFT -> SheetHandMode.LEFT
            HandPracticeMode.BOTH -> SheetHandMode.BOTH
            HandPracticeMode.RIGHT -> SheetHandMode.RIGHT
        },
        badgeMode = when (settings.noteBadgeMode) {
            NoteBadgeMode.NONE -> SheetBadgeMode.NONE
            NoteBadgeMode.FINGER -> SheetBadgeMode.FINGER
            NoteBadgeMode.NOTE -> SheetBadgeMode.NOTE_NAME
            NoteBadgeMode.SOLFEGE -> SheetBadgeMode.SOLFEGE
            NoteBadgeMode.JIANPU -> SheetBadgeMode.NUMBERED
        },
        solfegeSystem = if (settings.solfegeSystem == SolfegeSystem.MOVABLE) SheetSolfegeSystem.MOVABLE else SheetSolfegeSystem.FIXED,
        showPedal = settings.showPedal,
        showDynamics = settings.showDynamics,
        showChordSymbols = true,
        tempoScale = settings.tempoScale,
        isBackgrounded = isBackgrounded,
        activePedalManual = live.pedalState.manualSustain,
        shiftLabel = strings.text("ui.sheet.handShift").ifBlank { "Shift" },
        crossHandLabel = strings.text("ui.sheet.crossoverTag").ifBlank { "Cross" },
        seekHintLabel = strings.text("native.seekHint").ifBlank { "Drag or tap to seek" },
    )

    fun extractDisplayName(context: Context, uri: Uri): String {
        val cursor = runCatching {
            context.contentResolver.query(uri, arrayOf(android.provider.OpenableColumns.DISPLAY_NAME), null, null, null)
        }.getOrNull()
        cursor?.use {
            if (it.moveToFirst()) {
                val idx = it.getColumnIndex(android.provider.OpenableColumns.DISPLAY_NAME)
                if (idx >= 0) {
                    val name = it.getString(idx)
                    if (!name.isNullOrBlank()) return name
                }
            }
        }
        return uri.lastPathSegment?.substringAfterLast('/') ?: "import.mid"
    }
}
