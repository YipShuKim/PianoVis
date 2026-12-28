import Combine
import Foundation
import QuartzCore
import os

enum PracticeLoop: Equatable {
    case off
    case start(Double)
    case active(Range<Double>)

    var range: Range<Double>? {
        if case let .active(range) = self { return range }
        return nil
    }

    func wrappedBeat(_ beat: Double) -> Double {
        guard let range, beat >= range.upperBound else { return beat }
        let length = range.upperBound - range.lowerBound
        return range.lowerBound + (beat - range.upperBound).truncatingRemainder(dividingBy: length)
    }
}

public struct LiveRenderSnapshot {
    var practiceLoop: PracticeLoop = .off
    public var currentBeat: Double = 0
    public var isPlaying: Bool = false
    public var activeNotes: [NoteEvent] = []
    public var pedalActive: Bool = false
    public var notes: [NoteEvent] = []
    public var songId: String = ""
    public var mutationVersion: UInt64 = 0
    public var anchorMediaTime: CFTimeInterval = 0
    public var anchorBeat: Double = 0
    public var beatsPerSecond: Double = 2.0
    public var totalBeats: Double = 0

    public init() {}

    public func interpolatedBeat(now: CFTimeInterval = CACurrentMediaTime()) -> Double {
        guard isPlaying, anchorMediaTime > 0 else { return currentBeat }
        let elapsed = max(0.0, min(0.1, now - anchorMediaTime))
        let raw = anchorBeat + elapsed * beatsPerSecond
        let upper = totalBeats > 0 ? totalBeats : max(anchorBeat, raw)
        return min(upper, practiceLoop.wrappedBeat(raw))
    }
}

/// Main-thread frame state updated at display refresh rate (60/120Hz) so 3D SceneKit
/// and Canvas renderers read live animation state without forcing 60Hz SwiftUI view rebuilds.
public final class LiveFrameState {
    var practiceLoop: PracticeLoop = .off
    public var currentBeat: Double = 0
    public var isPlaying: Bool = false
    public var activeNotes: [NoteEvent] = []
    public var pedalActive: Bool = false
    public var effectiveBpm: Double = 120
    public var anchorMediaTime: CFTimeInterval = 0
    public var anchorBeat: Double = 0
    public var beatsPerSecond: Double = 2.0
    public var notes: [NoteEvent] = []
    public var pedalEvents: [PedalEvent] = []
    public var dynamics: [DynamicEvent] = []
    public var totalBeats: Double = 0
    public var leadMelodyNotes: [LeadMelodyNote] = []
    public var activeLeadNote: LeadMelodyNote? = nil
    public var manualPedal: Bool = false
    public var songId: String = ""

    /// Optional main-thread wake callback triggered on discrete playback/seek/pedal mutations.
    public var onStateMutation: (() -> Void)? = nil

    private let renderLock = OSAllocatedUnfairLock(initialState: LiveRenderSnapshot())

    public init() {}

    public func interpolatedCurrentBeat(now: CFTimeInterval = CACurrentMediaTime()) -> Double {
        guard isPlaying, anchorMediaTime > 0 else { return currentBeat }
        let elapsed = max(0.0, min(0.1, now - anchorMediaTime))
        let raw = anchorBeat + elapsed * beatsPerSecond
        let upper = totalBeats > 0 ? totalBeats : max(anchorBeat, raw)
        return min(upper, practiceLoop.wrappedBeat(raw))
    }

    func publishRenderSnapshot(
        currentBeat: Double,
        isPlaying: Bool,
        activeNotes: [NoteEvent],
        pedalActive: Bool,
        anchorMediaTime: CFTimeInterval,
        anchorBeat: Double,
        beatsPerSecond: Double,
        totalBeats: Double,
        notes: [NoteEvent]? = nil,
        songId: String? = nil,
        bumpMutation: Bool = false
    ) {
        renderLock.withLock { box in
            box.practiceLoop = practiceLoop
            box.currentBeat = currentBeat
            box.isPlaying = isPlaying
            box.activeNotes = activeNotes
            box.pedalActive = pedalActive
            box.anchorMediaTime = anchorMediaTime
            box.anchorBeat = anchorBeat
            box.beatsPerSecond = beatsPerSecond
            box.totalBeats = totalBeats
            if let notes {
                box.notes = notes
            }
            if let songId {
                box.songId = songId
            }
            if bumpMutation {
                box.mutationVersion &+= 1
            }
        }
    }

    public func readRenderSnapshot() -> LiveRenderSnapshot {
        renderLock.withLock { $0 }
    }

    func notifyStateMutation() {
        onStateMutation?()
    }
}

private let beatEps: Double = 1e-6

private final class DisplayLinkProxy: NSObject {
    weak var owner: PlaybackEngine?

    init(owner: PlaybackEngine) {
        self.owner = owner
    }

    @objc func handleFrame(_ link: CADisplayLink) {
        owner?.handleDisplayLinkTick(link)
    }
}

/// Lightweight HUD-only observable state updated at ~5Hz so active playback ticks
/// never trigger full `VisualizerView` / `ControlBarView` / `PianoStage3DView` rebuilds.
public final class PlaybackHudState: ObservableObject {
    @Published public var currentMeasure: Int = 1
    @Published public var currentBeatInMeasure: Double = 0
    @Published public var currentDynamic: DynamicMarking = .mf
    @Published public var pedalActive: Bool = false

    public init() {}
}

/// Visual playback synchronizer backed by `PianoAudioEngine.shared`'s sample-accurate
/// CoreAudio real-time sequencer. Foreground `CADisplayLink` only reads the lock-free
/// audio clock to update `LiveFrameState` and throttled `PlaybackHudState`; background
/// mode does zero periodic polling and wakes only on track completion.
public final class PlaybackEngine: ObservableObject {
    @Published private(set) var practiceLoop: PracticeLoop = .off
    @Published public private(set) var snapshot: PlaybackSnapshot = .empty
    @Published public private(set) var leadMelodyNotes: [LeadMelodyNote] = []
    public private(set) var activeLeadNote: LeadMelodyNote? = nil

    public let hudState = PlaybackHudState()
    public let liveState = LiveFrameState()

    private var song: SongDefinition? = nil
    private var settings: VisualizerSettings = .defaultSettings
    private var manualPedalActive: Bool = false

    private var isPlaying: Bool = false
    public private(set) var isBackgroundMode: Bool = false
    public var onEnded: (() -> Void)? = nil
    public var onStateChanged: (() -> Void)? = nil
    public var onPlaybackProgressTick: ((String, Bool, Double, Double) -> Void)? = nil
    private var lastProgressTickMediaTime: CFTimeInterval = 0
    public var currentSong: SongDefinition? { song }

    private var currentBeat: Double = 0
    private var anchorMediaTime: CFTimeInterval = 0
    private var anchorBeat: Double = 0
    private var lastSnapshotPublishTime: CFTimeInterval = 0

    private var maxNoteDuration: Double = 0
    private var scorePedalActive: Bool = false

    // Monotonic session tracking so telemetry from previous engines/songs never collides.
    private static let globalSessionLock = OSAllocatedUnfairLock(initialState: UInt64(0))
    private var playbackSessionId: UInt64 = 0
    private var sessionStartHeartbeat: Int64 = 0
    private var awaitingLoopClear = false

    private var displayLink: CADisplayLink? = nil
    private var backgroundEndWatchdog: DispatchSourceTimer? = nil
    private let snapshotIntervalSec: CFTimeInterval = 1.0 / 5.0

    private var activeNotesBuffer: [NoteEvent] = []
    private var lastActiveNoteIds: [String] = []
    private var lastActiveSongId: String = ""
    private var lastPublishedHudSignature: HudPublishSignature? = nil

    private struct HudPublishSignature: Equatable {
        let isPlaying: Bool
        let measure: Int
        let beatInt: Int
        let secInt: Int
        let dynamic: DynamicMarking
        let pedalActive: Bool
        let bpmInt: Int
    }

    private struct ResolvedClock {
        let beat: Double
        let audioActive: Bool
        let reachedEnd: Bool
        let scorePedal: Bool
        let anchorMediaTime: CFTimeInterval
        let anchorBeat: Double
        let beatsPerSecond: Double
    }

    public init() {}

    deinit {
        stopPlaybackLoopOnly()
    }

    private static func nextGlobalSessionId() -> UInt64 {
        globalSessionLock.withLock { counter in
            counter &+= 1
            if counter == 0 { counter = 1 }
            return counter
        }
    }

    // MARK: - Public API

    struct PreparedSong: Sendable {
        let song: SongDefinition
        fileprivate let maxNoteDuration: Double
        fileprivate let leads: [LeadMelodyNote]
        let timeline: CompiledSequencerTimeline
    }

    // This step only reads the score. The live engine and audio state stay on the caller's thread.
    static func prepareSong(_ song: SongDefinition) -> PreparedSong {
        let sortedNotes = song.notes.sorted { lhs, rhs in
            if lhs.startBeat != rhs.startBeat {
                return lhs.startBeat < rhs.startBeat
            }
            return lhs.midi < rhs.midi
        }
        let sortedPedals = separatePedalChanges(song.pedalEvents)
        let sortedDynamics = song.dynamics.sorted { $0.beat < $1.beat }

        let normalizedScore = SongScore(
            notes: sortedNotes,
            pedalEvents: sortedPedals,
            dynamics: sortedDynamics,
            totalBeats: song.totalBeats,
            pickupBeats: song.score.pickupBeats ?? song.meta.pickupBeats,
            timeSignatureChanges: song.timeSignatureChanges
        )
        let normalizedSong = SongDefinition(meta: song.meta, score: normalizedScore)

        let leads = LeadMelodyExtractor.extract(from: normalizedSong)
        return PreparedSong(
            song: normalizedSong,
            maxNoteDuration: sortedNotes.reduce(0.0) { max($0, $1.durationBeats) },
            leads: leads,
            timeline: buildRealtimeTimeline(song: normalizedSong, leads: leads)
        )
    }

    public func loadSong(_ song: SongDefinition) {
        loadPreparedSong(Self.prepareSong(song))
    }

    func loadPreparedSong(_ prepared: PreparedSong) {
        stopPlaybackLoopOnly()
        let audio = PianoAudioEngine.shared
        audio.stopSequencer()
        audio.stopAll()
        audio.stopSolfege()
        audio.setScorePedal(false)
        audio.setManualPedal(manualPedalActive)

        let normalizedSong = prepared.song
        practiceLoop = .off
        awaitingLoopClear = false
        self.song = normalizedSong
        maxNoteDuration = prepared.maxNoteDuration
        leadMelodyNotes = prepared.leads
        activeLeadNote = nil
        audio.loadSequencerTimeline(prepared.timeline)
        pushSequencerConfigToAudio()

        self.isPlaying = false
        self.currentBeat = 0
        self.anchorBeat = 0
        self.scorePedalActive = false
        self.playbackSessionId = 0
        self.sessionStartHeartbeat = audio.renderHeartbeat

        liveState.songId = normalizedSong.id
        liveState.notes = normalizedSong.notes
        liveState.pedalEvents = normalizedSong.pedalEvents
        liveState.dynamics = normalizedSong.dynamics
        liveState.totalBeats = normalizedSong.totalBeats
        liveState.leadMelodyNotes = prepared.leads
        liveState.manualPedal = manualPedalActive

        lastActiveNoteIds.removeAll(keepingCapacity: true)
        lastActiveSongId = normalizedSong.id
        lastPublishedHudSignature = nil

        updateLiveFrameState(atBeat: 0, notesOverride: normalizedSong.notes, songIdOverride: normalizedSong.id, bumpMutation: true)
        publishSnapshot(force: true)
        liveState.notifyStateMutation()
        onStateChanged?()
    }

    public func setBackgroundMode(_ inBackground: Bool) {
        guard isBackgroundMode != inBackground else { return }
        isBackgroundMode = inBackground

        if isPlaying {
            let now = CACurrentMediaTime()
            let clock = resolveAudioOrFallbackClock(now: now)
            currentBeat = clock.beat
            scorePedalActive = clock.scorePedal
            stopPlaybackLoopOnly()
            startPlaybackLoop()
        }

        if !inBackground {
            let now = CACurrentMediaTime()
            if isPlaying {
                let clock = resolveAudioOrFallbackClock(now: now)
                currentBeat = clock.beat
                scorePedalActive = clock.scorePedal
                if clock.reachedEnd {
                    finishSongPlayback(now: now)
                    return
                }
                updateLiveFrameState(
                    atBeat: clock.beat,
                    sampleTime: clock.anchorMediaTime,
                    anchorBeatOverride: clock.anchorBeat,
                    bpsOverride: clock.beatsPerSecond,
                    bumpMutation: true
                )
            } else {
                updateLiveFrameState(atBeat: currentBeat, sampleTime: now, bumpMutation: true)
            }
            publishSnapshot(force: true)
            emitProgressTick(now: now, force: true)
            liveState.notifyStateMutation()
        }
    }

    public func applySettings(_ newSettings: VisualizerSettings) {
        let prev = settings
        let tempoChanged = abs(prev.tempoScale - newSettings.tempoScale) > 1e-6
        let handChanged = prev.handMode != newSettings.handMode
        let vocalChanged = prev.vocalSolfegeMode != newSettings.vocalSolfegeMode
            || abs(prev.vocalSolfegeVolume - newSettings.vocalSolfegeVolume) > 1e-6
        let volumeChanged = abs(prev.volume - newSettings.volume) > 1e-6

        if isPlaying && (tempoChanged || handChanged) {
            let now = CACurrentMediaTime()
            let clock = resolveAudioOrFallbackClock(now: now)
            currentBeat = clock.beat
            scorePedalActive = clock.scorePedal
        }

        settings = newSettings

        let audio = PianoAudioEngine.shared
        if volumeChanged {
            audio.setVolume(newSettings.volume)
        }
        if vocalChanged {
            audio.setVocalSolfege(
                mode: newSettings.vocalSolfegeMode,
                volume: newSettings.vocalSolfegeVolume
            )
            if newSettings.vocalSolfegeMode == .off {
                audio.stopSolfege()
            }
        }
        pushSequencerConfigToAudio()

        if isPlaying && tempoChanged {
            reanchorClock(atBeat: currentBeat)
            if isBackgroundMode {
                scheduleBackgroundEndWatchdog()
            }
        }

        updateLiveFrameState(atBeat: currentBeat, bumpMutation: true)
        publishSnapshot(force: true)
        liveState.notifyStateMutation()
        if tempoChanged {
            onStateChanged?()
        }
    }

    public func play() {
        guard let song, !isPlaying else { return }

        let audio = PianoAudioEngine.shared
        audio.onSequencerEnded = { [weak self] endedSessionId in
            self?.handleSequencerEndedFromAudioThread(sessionId: endedSessionId)
        }
        audio.startIfNeeded()
        audio.setVolume(settings.volume)
        audio.setVocalSolfege(
            mode: settings.vocalSolfegeMode,
            volume: settings.vocalSolfegeVolume
        )

        if currentBeat >= song.totalBeats - beatEps {
            currentBeat = practiceLoop.range?.lowerBound ?? 0
        }

        playbackSessionId = PlaybackEngine.nextGlobalSessionId()
        sessionStartHeartbeat = audio.renderHeartbeat
        isPlaying = true
        reanchorClock(atBeat: currentBeat)
        scorePedalActive = computeScorePedalActive(atBeat: currentBeat)

        pushSequencerConfigToAudio()
        audio.playSequencer(fromBeat: currentBeat, sessionId: playbackSessionId)

        let now = CACurrentMediaTime()
        updateLiveFrameState(atBeat: currentBeat, sampleTime: now, bumpMutation: true)
        publishSnapshot(force: true)
        emitProgressTick(now: now, force: true)
        startPlaybackLoop()
        liveState.notifyStateMutation()
        onStateChanged?()
    }

    public func pause() {
        guard isPlaying else { return }
        let now = CACurrentMediaTime()
        let clock = resolveAudioOrFallbackClock(now: now)
        currentBeat = clock.beat
        isPlaying = false
        stopPlaybackLoopOnly()

        let audio = PianoAudioEngine.shared
        audio.pauseSequencer()
        audio.stopAll()
        audio.stopSolfege()
        scorePedalActive = false

        updateLiveFrameState(atBeat: currentBeat, sampleTime: now, bumpMutation: true)
        publishSnapshot(force: true)
        emitProgressTick(now: now, force: true)
        liveState.notifyStateMutation()
        onStateChanged?()
    }

    public func togglePlay() {
        if isPlaying {
            pause()
        } else {
            play()
        }
    }

    func togglePracticeLoop() {
        guard let song, song.totalBeats > beatEps else { return }
        let now = CACurrentMediaTime()
        let beat = isPlaying ? resolveAudioOrFallbackClock(now: now).beat : currentBeat
        switch practiceLoop {
        case .off:
            practiceLoop = .start(min(beat, max(0, song.totalBeats - 0.25)))
            return
        case let .start(a):
            let b = beat > a + 0.25 ? beat : min(a + 8, song.totalBeats)
            practiceLoop = .active(a..<b)
            currentBeat = a
        case .active:
            practiceLoop = .off
            currentBeat = beat
        }

        // 新的播放编号使旧的曲终通知失效。清除循环时保留正在发声的琴键。
        let audio = PianoAudioEngine.shared
        playbackSessionId = Self.nextGlobalSessionId()
        sessionStartHeartbeat = audio.renderHeartbeat
        awaitingLoopClear = isPlaying && practiceLoop == .off
        audio.setPracticeLoop(practiceLoop.range, isPlaying: isPlaying, sessionId: playbackSessionId)
        reanchorClock(atBeat: currentBeat)
        scorePedalActive = computeScorePedalActive(atBeat: currentBeat)
        if isBackgroundMode { scheduleBackgroundEndWatchdog() }
        updateLiveFrameState(atBeat: currentBeat, sampleTime: now, bumpMutation: true)
        publishSnapshot(force: true)
        liveState.notifyStateMutation()
        onStateChanged?()
    }

    public func restart() {
        let wasPlaying = isPlaying
        seek(toBeat: 0)
        if !wasPlaying {
            play()
        }
    }

    public func seek(toTimeSeconds seconds: Double) {
        let clampedSec = seconds.isFinite ? max(0.0, seconds) : 0.0
        seek(toBeat: clampedSec * beatsPerSecond)
    }

    public func seek(toBeat beat: Double) {
        guard let song else { return }
        let clamped: Double
        if let range = practiceLoop.range, !range.contains(beat) || beat >= range.upperBound - beatEps {
            clamped = range.lowerBound
        } else {
            clamped = max(0.0, min(song.totalBeats, beat))
        }
        currentBeat = clamped
        anchorBeat = clamped

        let audio = PianoAudioEngine.shared
        audio.stopAll()
        audio.stopSolfege()

        if isPlaying {
            playbackSessionId = PlaybackEngine.nextGlobalSessionId()
            sessionStartHeartbeat = audio.renderHeartbeat
            reanchorClock(atBeat: clamped)
            scorePedalActive = computeScorePedalActive(atBeat: clamped)
            audio.seekSequencer(toBeat: clamped, sessionId: playbackSessionId)
            if isBackgroundMode {
                scheduleBackgroundEndWatchdog()
            }
        } else {
            scorePedalActive = computeScorePedalActive(atBeat: clamped)
            audio.seekSequencer(toBeat: clamped, sessionId: playbackSessionId)
        }

        let now = CACurrentMediaTime()
        updateLiveFrameState(atBeat: clamped, sampleTime: now, bumpMutation: true)
        publishSnapshot(force: true)
        emitProgressTick(now: now, force: true)
        liveState.notifyStateMutation()
        onStateChanged?()
    }

    public func setManualPedal(_ active: Bool) {
        guard manualPedalActive != active else { return }
        manualPedalActive = active
        liveState.manualPedal = active
        PianoAudioEngine.shared.setManualPedal(active)
        updateLiveFrameState(atBeat: currentBeat, bumpMutation: true)
        publishSnapshot(force: true)
        liveState.notifyStateMutation()
    }

    public func stop() {
        practiceLoop = .off
        isPlaying = false
        stopPlaybackLoopOnly()
        currentBeat = 0
        anchorBeat = 0
        scorePedalActive = false
        playbackSessionId = 0

        let audio = PianoAudioEngine.shared
        audio.stopSequencer()
        audio.stopAll()
        audio.stopSolfege()
        audio.setScorePedal(false)
        audio.setManualPedal(manualPedalActive)

        let now = CACurrentMediaTime()
        updateLiveFrameState(atBeat: 0, sampleTime: now, bumpMutation: true)
        publishSnapshot(force: true)
        emitProgressTick(now: now, force: true)
        liveState.notifyStateMutation()
        onStateChanged?()
    }

    // MARK: - Foreground CADisplayLink & Background One-Shot Completion Wake

    private func startPlaybackLoop() {
        stopPlaybackLoopOnly()
        if isBackgroundMode {
            scheduleBackgroundEndWatchdog()
        } else {
            startDisplayLink()
        }
    }

    private func startDisplayLink() {
        invalidateDisplayLink()
        let proxy = DisplayLinkProxy(owner: self)
        let link = CADisplayLink(target: proxy, selector: #selector(DisplayLinkProxy.handleFrame(_:)))
        if #available(iOS 15.0, *) {
            // 60 Hz display sync reads the lock-free CoreAudio clock without scheduling audio on the main thread.
            link.preferredFrameRateRange = CAFrameRateRange(minimum: 60, maximum: 60, preferred: 60)
        }
        link.add(to: .main, forMode: .common)
        displayLink = link
    }

    /// One-shot watchdog used exclusively as a safety net for simulators without hardware
    /// audio output. On real hardware, the CoreAudio thread wakes `onSequencerEnded` directly
    /// with zero periodic background timers or snapshot polling.
    private func scheduleBackgroundEndWatchdog() {
        invalidateBackgroundWatchdog()
        guard isPlaying, isBackgroundMode, practiceLoop.range == nil, let song else { return }

        let bps = max(0.01, beatsPerSecond)
        let remainingSec = max(0.0, (song.totalBeats - currentBeat) / bps)
        let delayMs = max(20, Int(ceil((remainingSec + 0.05) * 1000.0)))

        let timer = DispatchSource.makeTimerSource(flags: [], queue: .main)
        timer.schedule(deadline: .now() + .milliseconds(delayMs), leeway: .milliseconds(25))
        timer.setEventHandler { [weak self] in
            guard let self else { return }
            self.invalidateBackgroundWatchdog()
            guard self.isPlaying, self.isBackgroundMode else { return }
            let now = CACurrentMediaTime()
            let clock = self.resolveAudioOrFallbackClock(now: now)
            self.currentBeat = clock.beat
            self.scorePedalActive = clock.scorePedal
            if clock.reachedEnd {
                self.finishSongPlayback(now: now)
            } else {
                self.scheduleBackgroundEndWatchdog()
            }
        }
        backgroundEndWatchdog = timer
        timer.resume()
    }

    private func stopPlaybackLoopOnly() {
        invalidateDisplayLink()
        invalidateBackgroundWatchdog()
    }

    private func invalidateDisplayLink() {
        displayLink?.invalidate()
        displayLink = nil
    }

    private func invalidateBackgroundWatchdog() {
        if let timer = backgroundEndWatchdog {
            timer.setEventHandler {}
            timer.cancel()
            backgroundEndWatchdog = nil
        }
    }

    fileprivate func handleDisplayLinkTick(_ link: CADisplayLink) {
        handleForegroundSyncTick(now: CACurrentMediaTime())
    }

    private func handleForegroundSyncTick(now: CFTimeInterval) {
        guard isPlaying, song != nil else { return }

        let clock = resolveAudioOrFallbackClock(now: now)
        currentBeat = clock.beat
        scorePedalActive = clock.scorePedal

        if clock.reachedEnd {
            finishSongPlayback(now: now)
            return
        }

        updateLiveFrameState(
            atBeat: clock.beat,
            sampleTime: clock.anchorMediaTime,
            anchorBeatOverride: clock.anchorBeat,
            bpsOverride: clock.beatsPerSecond
        )
        emitProgressTick(now: now, force: false)

        if now - lastSnapshotPublishTime >= snapshotIntervalSec {
            publishSnapshot(force: false)
        }
    }

    private func handleSequencerEndedFromAudioThread(sessionId: UInt64) {
        guard isPlaying, sessionId == playbackSessionId else { return }
        finishSongPlayback(now: CACurrentMediaTime())
    }

    private func finishSongPlayback(now: CFTimeInterval) {
        guard isPlaying, let song else { return }
        currentBeat = song.totalBeats
        isPlaying = false
        stopPlaybackLoopOnly()
        scorePedalActive = false

        updateLiveFrameState(atBeat: currentBeat, sampleTime: now, bumpMutation: true)
        publishSnapshot(force: true)
        emitProgressTick(now: now, force: true)
        onStateChanged?()
        onEnded?()
    }

    private func emitProgressTick(now: CFTimeInterval, force: Bool) {
        guard let song, let onPlaybackProgressTick else { return }
        if !force && now - lastProgressTickMediaTime < 1.0 {
            return
        }
        lastProgressTickMediaTime = now
        let bps = max(0.01, beatsPerSecond)
        onPlaybackProgressTick(song.id, isPlaying, currentBeat / bps, song.totalBeats / bps)
    }

    // MARK: - Clock & Realtime Timeline Compilation

    private var effectiveBpm: Double {
        let baseBpm = max(20.0, song?.meta.bpm ?? 120.0)
        let scale = max(0.25, min(2.0, settings.tempoScale))
        return baseBpm * scale
    }

    private var beatsPerSecond: Double {
        effectiveBpm / 60.0
    }

    private func reanchorClock(atBeat beat: Double) {
        anchorBeat = beat
        anchorMediaTime = CACurrentMediaTime()
    }

    private func resolveAudioOrFallbackClock(now: CFTimeInterval) -> ResolvedClock {
        guard let song else {
            return ResolvedClock(
                beat: 0,
                audioActive: false,
                reachedEnd: false,
                scorePedal: false,
                anchorMediaTime: now,
                anchorBeat: 0,
                beatsPerSecond: beatsPerSecond
            )
        }

        let telemetry = PianoAudioEngine.shared.readSequencerTelemetry()
        let audioActive = (telemetry.sessionId == playbackSessionId)
            && (playbackSessionId != 0)
            && (telemetry.renderHeartbeat > sessionStartHeartbeat)

        if audioActive {
            if telemetry.hasReachedEnd {
                return ResolvedClock(
                    beat: song.totalBeats,
                    audioActive: true,
                    reachedEnd: true,
                    scorePedal: false,
                    anchorMediaTime: now,
                    anchorBeat: song.totalBeats,
                    beatsPerSecond: max(0.01, telemetry.beatsPerSecond)
                )
            }
            let activeBps = telemetry.beatsPerSecond > 0.01 ? telemetry.beatsPerSecond : beatsPerSecond
            let elapsed = max(0.0, min(0.1, now - telemetry.mediaTime))
            let rawBeat = telemetry.isPlaying ? (telemetry.beat + elapsed * activeBps) : telemetry.beat
            // 循环内允许时钟从 B 回到 A。若恰在换段时清除，采用音频线程确认的位置。
            let wrapped = practiceLoop.wrappedBeat(rawBeat)
            let clamped = practiceLoop.range != nil || awaitingLoopClear
                ? min(song.totalBeats, wrapped)
                : min(song.totalBeats, max(currentBeat, rawBeat))
            awaitingLoopClear = false
            return ResolvedClock(
                beat: clamped,
                audioActive: true,
                reachedEnd: practiceLoop.range == nil && clamped >= song.totalBeats - beatEps,
                scorePedal: wrapped < rawBeat ? computeScorePedalActive(atBeat: wrapped) : telemetry.scorePedalActive,
                anchorMediaTime: telemetry.mediaTime,
                anchorBeat: telemetry.beat,
                beatsPerSecond: activeBps
            )
        }

        // Fallback software clock while the engine warms up or on simulators without audio hardware.
        let elapsed = max(0.0, now - anchorMediaTime)
        let computed = anchorBeat + elapsed * beatsPerSecond
        let clamped = practiceLoop.range == nil
            ? min(song.totalBeats, max(currentBeat, computed))
            : practiceLoop.wrappedBeat(computed)
        return ResolvedClock(
            beat: clamped,
            audioActive: false,
            reachedEnd: practiceLoop.range == nil && clamped >= song.totalBeats - beatEps,
            scorePedal: computeScorePedalActive(atBeat: clamped),
            anchorMediaTime: now,
            anchorBeat: clamped,
            beatsPerSecond: beatsPerSecond
        )
    }

    private func pushSequencerConfigToAudio() {
        PianoAudioEngine.shared.updateSequencerConfig(
            tempoScale: settings.tempoScale,
            handMode: settings.handMode,
            showPedal: settings.showPedal,
            metronomeEnabled: settings.metronomeEnabled,
            vocalMode: settings.vocalSolfegeMode
        )
    }

    private static func buildRealtimeTimeline(
        song: SongDefinition,
        leads: [LeadMelodyNote]
    ) -> CompiledSequencerTimeline {
        var rtNotes: [RTNoteEvent] = []
        rtNotes.reserveCapacity(song.notes.count)
        for note in song.notes {
            rtNotes.append(
                RTNoteEvent(
                    startBeat: note.startBeat,
                    durationBeats: note.durationBeats,
                    midi: Int16(max(0, min(127, note.midi))),
                    handRaw: note.hand == .right ? 0 : 1,
                    velocity: Float(note.velocity.isFinite ? note.velocity : 0.72),
                    detuneCents: Float(note.detuneCents ?? 0.0)
                )
            )
        }

        var rtLeads: [RTLeadEvent] = []
        rtLeads.reserveCapacity(leads.count)
        for lead in leads {
            let fixedIdx = SolfegeVoiceEngine.normalizeSyllableIndex(lead.vocalSyllable(mode: .fixed))
            let movableIdx = SolfegeVoiceEngine.normalizeSyllableIndex(lead.vocalSyllable(mode: .movable))
            rtLeads.append(
                RTLeadEvent(
                    startBeat: lead.startBeat,
                    durationBeats: lead.durationBeats,
                    midi: Int16(max(0, min(127, lead.midi))),
                    handRaw: lead.hand == .right ? 0 : 1,
                    fixedSyllableIndex: UInt8(max(0, min(6, fixedIdx))),
                    movableSyllableIndex: UInt8(max(0, min(6, movableIdx))),
                    velocity: Float(lead.velocity.isFinite ? lead.velocity : 0.8)
                )
            )
        }

        let step = metronomeStepBeats(for: song)
        var rtMetronomes: [RTMetronomeEvent] = []
        if step > 0.01 && song.totalBeats > 0.0 {
            let estimated = Int(ceil(song.totalBeats / step)) + 2
            rtMetronomes.reserveCapacity(estimated)
            var idx = 0
            while true {
                let gridBeat = Double(idx) * step
                if gridBeat > song.totalBeats + beatEps { break }
                let info = MusicTheory.beatToMeasureInfo(
                    beat: gridBeat,
                    timeSignature: song.meta.timeSignature,
                    pickupBeats: song.pickupBeats,
                    timeSignatureChanges: song.timeSignatureChanges
                )
                let isAccent = !info.isPickup && info.beatInMeasure < 1e-3
                rtMetronomes.append(RTMetronomeEvent(beat: gridBeat, isAccent: isAccent))
                idx += 1
            }
        }

        return CompiledSequencerTimeline(
            notes: rtNotes,
            pedals: buildPedalTransitions(song.pedalEvents),
            leads: rtLeads,
            metronomes: rtMetronomes,
            totalBeats: song.totalBeats,
            baseBpm: max(20.0, song.meta.bpm)
        )
    }

    private static func metronomeStepBeats(for song: SongDefinition) -> Double {
        let ts = song.meta.timeSignature
        if ts.denominator == 8 && ts.numerator >= 6 && ts.numerator % 3 == 0 {
            return 1.5
        }
        if ts.denominator == 8 {
            return 0.5
        }
        return 1.0
    }

    // MARK: - Live State & Snapshot

    private func updateLiveFrameState(
        atBeat beat: Double,
        sampleTime: CFTimeInterval = CACurrentMediaTime(),
        anchorBeatOverride: Double? = nil,
        bpsOverride: Double? = nil,
        notesOverride: [NoteEvent]? = nil,
        songIdOverride: String? = nil,
        bumpMutation: Bool = false
    ) {
        let activeChanged = fillActiveNotesBuffer(atBeat: beat)
        let effectivePedal = (settings.showPedal && scorePedalActive) || manualPedalActive
        let lead = queryActiveLeadNote(atBeat: beat)
        let bps = bpsOverride ?? beatsPerSecond
        let resolvedAnchorBeat = anchorBeatOverride ?? beat
        let total = song?.totalBeats ?? liveState.totalBeats

        liveState.practiceLoop = practiceLoop
        liveState.currentBeat = beat
        liveState.isPlaying = isPlaying
        if activeChanged || bumpMutation {
            liveState.activeNotes = activeNotesBuffer
        }
        liveState.pedalActive = effectivePedal
        liveState.effectiveBpm = effectiveBpm
        liveState.anchorMediaTime = sampleTime
        liveState.anchorBeat = resolvedAnchorBeat
        liveState.beatsPerSecond = bps
        liveState.totalBeats = total
        liveState.activeLeadNote = lead

        liveState.publishRenderSnapshot(
            currentBeat: beat,
            isPlaying: isPlaying,
            activeNotes: liveState.activeNotes,
            pedalActive: effectivePedal,
            anchorMediaTime: sampleTime,
            anchorBeat: resolvedAnchorBeat,
            beatsPerSecond: bps,
            totalBeats: total,
            notes: notesOverride,
            songId: songIdOverride,
            bumpMutation: bumpMutation
        )

        if activeLeadNote?.id != lead?.id {
            activeLeadNote = lead
        }
    }

    private func publishSnapshot(force: Bool) {
        let now = CACurrentMediaTime()
        if !force && now - lastSnapshotPublishTime < snapshotIntervalSec {
            return
        }
        lastSnapshotPublishTime = now

        guard let song else {
            lastPublishedHudSignature = nil
            snapshot = .empty
            if hudState.currentMeasure != 1 { hudState.currentMeasure = 1 }
            if hudState.currentBeatInMeasure != 0 { hudState.currentBeatInMeasure = 0 }
            if hudState.currentDynamic != .mf { hudState.currentDynamic = .mf }
            if hudState.pedalActive != false { hudState.pedalActive = false }
            return
        }

        let bps = max(0.01, beatsPerSecond)
        let currentTimeSec = currentBeat / bps
        let totalTimeSec = song.totalBeats / bps
        let measureInfo = MusicTheory.beatToMeasureInfo(
            beat: currentBeat,
            timeSignature: song.meta.timeSignature,
            pickupBeats: song.pickupBeats,
            timeSignatureChanges: song.timeSignatureChanges
        )
        let currentDynamic = queryCurrentDynamic(atBeat: currentBeat)
        let signature = HudPublishSignature(
            isPlaying: isPlaying,
            measure: measureInfo.measure,
            beatInt: Int(floor(measureInfo.beatInMeasure)),
            secInt: Int(floor(currentTimeSec)),
            dynamic: currentDynamic,
            pedalActive: liveState.pedalActive,
            bpmInt: Int(effectiveBpm.rounded())
        )
        if !force && signature == lastPublishedHudSignature {
            return
        }
        lastPublishedHudSignature = signature

        // Only update coarse PlaybackSnapshot on play/pause/song/tempo transitions or explicit force;
        // regular playback ticks update ONLY the tiny leaf PlaybackHudState properties!
        let coarseChanged = force
            || snapshot.isPlaying != isPlaying
            || abs(snapshot.totalBeats - song.totalBeats) > 1e-6
            || abs(snapshot.totalTimeSec - totalTimeSec) > 0.05
            || abs(snapshot.effectiveBpm - effectiveBpm) > 0.05

        if hudState.currentMeasure != measureInfo.measure {
            hudState.currentMeasure = measureInfo.measure
        }
        if Int(floor(hudState.currentBeatInMeasure)) != Int(floor(measureInfo.beatInMeasure)) || force {
            hudState.currentBeatInMeasure = measureInfo.beatInMeasure
        }
        if hudState.currentDynamic != currentDynamic {
            hudState.currentDynamic = currentDynamic
        }
        if hudState.pedalActive != liveState.pedalActive {
            hudState.pedalActive = liveState.pedalActive
        }

        if coarseChanged {
            snapshot = PlaybackSnapshot(
                isPlaying: isPlaying,
                currentBeat: currentBeat,
                totalBeats: song.totalBeats,
                currentTimeSec: currentTimeSec,
                totalTimeSec: totalTimeSec,
                currentMeasure: measureInfo.measure,
                currentBeatInMeasure: measureInfo.beatInMeasure,
                activeNotes: liveState.activeNotes,
                upcomingNotes: [],
                pedalActive: liveState.pedalActive,
                currentDynamic: currentDynamic,
                effectiveBpm: effectiveBpm
            )
        }
    }

    // MARK: - Queries

    private func matchesHandMode(_ hand: Hand) -> Bool {
        switch settings.handMode {
        case .both: return true
        case .right: return hand == .right
        case .left: return hand == .left
        }
    }

    private func fillActiveNotesBuffer(atBeat beat: Double) -> Bool {
        activeNotesBuffer.removeAll(keepingCapacity: true)
        guard let song else {
            let changed = !lastActiveNoteIds.isEmpty
            lastActiveNoteIds.removeAll(keepingCapacity: true)
            return changed
        }
        let notes = song.notes
        if !notes.isEmpty {
            let minStart = beat - maxNoteDuration - beatEps
            let startIdx = lowerBoundNotes(notes, beat: minStart)

            for idx in startIdx..<notes.count {
                let note = notes[idx]
                if note.startBeat > beat + beatEps { break }
                if note.endBeat > beat + beatEps && matchesHandMode(note.hand) {
                    activeNotesBuffer.append(note)
                }
            }
        }

        var changed = (song.id != lastActiveSongId) || (activeNotesBuffer.count != lastActiveNoteIds.count)
        if !changed {
            for idx in 0..<activeNotesBuffer.count where activeNotesBuffer[idx].id != lastActiveNoteIds[idx] {
                changed = true
                break
            }
        }
        if changed {
            lastActiveSongId = song.id
            lastActiveNoteIds.removeAll(keepingCapacity: true)
            for note in activeNotesBuffer {
                lastActiveNoteIds.append(note.id)
            }
        }
        return changed
    }

    private func queryActiveLeadNote(atBeat beat: Double) -> LeadMelodyNote? {
        guard !leadMelodyNotes.isEmpty else { return nil }
        var low = 0
        var high = leadMelodyNotes.count
        while low < high {
            let mid = (low + high) >> 1
            if leadMelodyNotes[mid].startBeat <= beat + beatEps {
                low = mid + 1
            } else {
                high = mid
            }
        }
        let candidateIdx = low - 1
        guard candidateIdx >= 0 else { return nil }
        let candidate = leadMelodyNotes[candidateIdx]
        if candidate.endBeat > beat + beatEps && matchesHandMode(candidate.hand) {
            return candidate
        }
        return nil
    }

    private func queryCurrentDynamic(atBeat beat: Double) -> DynamicMarking {
        guard let song else { return .mf }
        let dynamics = song.dynamics
        if !dynamics.isEmpty {
            var low = 0
            var high = dynamics.count
            while low < high {
                let mid = (low + high) >> 1
                if dynamics[mid].beat <= beat + beatEps {
                    low = mid + 1
                } else {
                    high = mid
                }
            }
            if low > 0 {
                return dynamics[low - 1].marking
            }
        }
        if let loudest = liveState.activeNotes.max(by: { $0.velocity < $1.velocity }) {
            return MusicTheory.velocityToDynamic(loudest.velocity)
        }
        return .mf
    }

    private func computeScorePedalActive(atBeat beat: Double) -> Bool {
        guard let song else { return false }
        for pedal in song.pedalEvents {
            if pedal.startBeat > beat + beatEps { break }
            if pedal.endBeat > beat + beatEps { return true }
        }
        return false
    }

    /// 只有实际重叠的区间才是同一次踩踏。共享端点表示在这一拍换踏。
    static func separatePedalChanges(_ pedals: [PedalEvent]) -> [PedalEvent] {
        var holds: [PedalEvent] = []
        for event in pedals.sorted(by: { $0.startBeat < $1.startBeat }) {
            guard event.endBeat > event.startBeat + beatEps else { continue }
            if let last = holds.last, event.startBeat < last.endBeat - beatEps {
                holds[holds.count - 1] = PedalEvent(startBeat: last.startBeat, endBeat: max(last.endBeat, event.endBeat))
            } else {
                holds.append(event)
            }
        }
        // 换踏前后各留最多 0.04 拍，让恰在此时松开的琴键止音。短踏最多缩短四分之一。
        for i in holds.indices.dropFirst() {
            let previous = holds[i - 1], next = holds[i]
            guard next.startBeat - previous.endBeat <= beatEps else { continue }
            let lift = min(0.04, (previous.endBeat - previous.startBeat) / 4)
            let press = min(0.04, (next.endBeat - next.startBeat) / 4)
            holds[i - 1] = PedalEvent(startBeat: previous.startBeat, endBeat: previous.endBeat - lift)
            holds[i] = PedalEvent(startBeat: next.startBeat + press, endBeat: next.endBeat)
        }
        return holds
    }

    private static func buildPedalTransitions(_ pedals: [PedalEvent]) -> [RTPedalEvent] {
        var transitions: [RTPedalEvent] = []
        transitions.reserveCapacity(pedals.count * 2)
        for item in pedals {
            transitions.append(RTPedalEvent(beat: item.startBeat, active: true))
            transitions.append(RTPedalEvent(beat: item.endBeat, active: false))
        }
        return transitions
    }

    private func lowerBoundNotes(_ notes: [NoteEvent], beat: Double) -> Int {
        var low = 0
        var high = notes.count
        while low < high {
            let mid = (low + high) >> 1
            if notes[mid].startBeat < beat {
                low = mid + 1
            } else {
                high = mid
            }
        }
        return low
    }
}
