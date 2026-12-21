import Combine
import Foundation
import QuartzCore

/// Main-thread frame state updated at display refresh rate (60/120Hz) so 3D SceneKit
/// and Canvas renderers read live animation state without forcing 60Hz SwiftUI view rebuilds.
public final class LiveFrameState {
    public var currentBeat: Double = 0
    public var isPlaying: Bool = false
    public var activeNotes: [NoteEvent] = []
    public var pedalActive: Bool = false
    public var effectiveBpm: Double = 120
    public var notes: [NoteEvent] = []
    public var pedalEvents: [PedalEvent] = []
    public var dynamics: [DynamicEvent] = []
    public var totalBeats: Double = 0
    public var leadMelodyNotes: [LeadMelodyNote] = []
    public var activeLeadNote: LeadMelodyNote? = nil
    public var manualPedal: Bool = false
    public var songId: String = ""

    public init() {}
}

private struct PedalTransition {
    let beat: Double
    let active: Bool
}

private final class DisplayLinkProxy: NSObject {
    weak var owner: PlaybackEngine?

    init(owner: PlaybackEngine) {
        self.owner = owner
    }

    @objc func handleFrame(_ link: CADisplayLink) {
        owner?.handleDisplayLinkTick(link)
    }
}

/// High-precision CADisplayLink playback engine driving `PianoAudioEngine.shared`,
/// `LiveFrameState` (60/120fps), and throttled SwiftUI `PlaybackSnapshot` (~15Hz).
public final class PlaybackEngine: ObservableObject {
    @Published public private(set) var snapshot: PlaybackSnapshot = .empty
    @Published public private(set) var leadMelodyNotes: [LeadMelodyNote] = []
    @Published public private(set) var activeLeadNote: LeadMelodyNote? = nil

    public let liveState = LiveFrameState()

    private var song: SongDefinition? = nil
    private var settings: VisualizerSettings = .defaultSettings
    private var manualPedalActive: Bool = false

    private var isPlaying: Bool = false
    private var currentBeat: Double = 0
    private var anchorMediaTime: CFTimeInterval = 0
    private var anchorBeat: Double = 0
    private var lastSnapshotPublishTime: CFTimeInterval = 0

    private var maxNoteDuration: Double = 0
    private var pedalTransitions: [PedalTransition] = []

    // Monotonic playback cursors
    private var nextNoteIndex: Int = 0
    private var nextLeadIndex: Int = 0
    private var nextPedalTransitionIndex: Int = 0
    private var lastMetronomeGridIndex: Int? = nil
    private var scorePedalActive: Bool = false
    private var lastDispatchedScorePedal: Bool = false
    private var lastDispatchedManualPedal: Bool = false

    private var displayLink: CADisplayLink? = nil
    private let beatEps: Double = 1e-6
    private let snapshotIntervalSec: CFTimeInterval = 1.0 / 15.0

    public init() {}

    deinit {
        invalidateDisplayLink()
    }

    // MARK: - Public API

    public func loadSong(_ song: SongDefinition) {
        stopPlaybackLoopOnly()
        PianoAudioEngine.shared.stopAll()
        PianoAudioEngine.shared.stopSolfege()
        PianoAudioEngine.shared.setScorePedal(false)
        PianoAudioEngine.shared.setManualPedal(manualPedalActive)

        let sortedNotes = song.notes.sorted { lhs, rhs in
            if lhs.startBeat != rhs.startBeat {
                return lhs.startBeat < rhs.startBeat
            }
            return lhs.midi < rhs.midi
        }
        let sortedPedals = song.pedalEvents.sorted { $0.startBeat < $1.startBeat }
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

        self.song = normalizedSong
        self.maxNoteDuration = sortedNotes.reduce(0.0) { max($0, $1.durationBeats) }
        self.pedalTransitions = buildPedalTransitions(sortedPedals)

        let extractedLeads = LeadMelodyExtractor.extract(from: normalizedSong)
        self.leadMelodyNotes = extractedLeads
        self.activeLeadNote = nil

        self.isPlaying = false
        self.currentBeat = 0
        self.anchorBeat = 0
        self.scorePedalActive = false
        self.lastDispatchedScorePedal = false
        self.lastDispatchedManualPedal = manualPedalActive
        resetPlaybackCursors(toBeat: 0)

        liveState.songId = normalizedSong.id
        liveState.notes = sortedNotes
        liveState.pedalEvents = sortedPedals
        liveState.dynamics = sortedDynamics
        liveState.totalBeats = normalizedSong.totalBeats
        liveState.leadMelodyNotes = extractedLeads
        liveState.manualPedal = manualPedalActive

        updateLiveFrameState(atBeat: 0)
        publishSnapshot(force: true)
    }

    public func applySettings(_ newSettings: VisualizerSettings) {
        let prev = settings
        let tempoChanged = abs(prev.tempoScale - newSettings.tempoScale) > 1e-6
        let handChanged = prev.handMode != newSettings.handMode
        let metronomeChanged = prev.metronomeEnabled != newSettings.metronomeEnabled
        let vocalChanged = prev.vocalSolfegeMode != newSettings.vocalSolfegeMode
            || abs(prev.vocalSolfegeVolume - newSettings.vocalSolfegeVolume) > 1e-6
        let volumeChanged = abs(prev.volume - newSettings.volume) > 1e-6
        let pedalVisibilityChanged = prev.showPedal != newSettings.showPedal

        if isPlaying && (tempoChanged || handChanged) {
            currentBeat = computeCurrentBeat(now: CACurrentMediaTime())
        }

        settings = newSettings

        if volumeChanged {
            PianoAudioEngine.shared.setVolume(newSettings.volume)
        }
        if vocalChanged {
            PianoAudioEngine.shared.setVocalSolfege(
                mode: newSettings.vocalSolfegeMode,
                volume: newSettings.vocalSolfegeVolume
            )
            if newSettings.vocalSolfegeMode == .off {
                PianoAudioEngine.shared.stopSolfege()
            }
        }

        if isPlaying {
            if tempoChanged || handChanged {
                reanchorClock(atBeat: currentBeat)
                if handChanged {
                    PianoAudioEngine.shared.stopAll()
                    PianoAudioEngine.shared.stopSolfege()
                }
                resetPlaybackCursors(toBeat: currentBeat)
                syncPedalToAudio(atBeat: currentBeat, force: true)
            } else if metronomeChanged {
                lastMetronomeGridIndex = newSettings.metronomeEnabled
                    ? computeMetronomeGridIndex(beat: currentBeat) - 1
                    : nil
            }
            if pedalVisibilityChanged {
                syncPedalToAudio(atBeat: currentBeat, force: true)
            }
        }

        updateLiveFrameState(atBeat: currentBeat)
        publishSnapshot(force: true)
    }

    public func play() {
        guard let song, !isPlaying else { return }

        PianoAudioEngine.shared.startIfNeeded()
        PianoAudioEngine.shared.setVolume(settings.volume)
        PianoAudioEngine.shared.setVocalSolfege(
            mode: settings.vocalSolfegeMode,
            volume: settings.vocalSolfegeVolume
        )

        if currentBeat >= song.totalBeats - beatEps {
            currentBeat = 0
        }

        isPlaying = true
        reanchorClock(atBeat: currentBeat)
        resetPlaybackCursors(toBeat: currentBeat)
        syncPedalToAudio(atBeat: currentBeat, force: true)
        triggerEventsOnStart(atBeat: currentBeat)

        updateLiveFrameState(atBeat: currentBeat)
        publishSnapshot(force: true)
        startDisplayLink()
    }

    public func pause() {
        guard isPlaying else { return }
        currentBeat = computeCurrentBeat(now: CACurrentMediaTime())
        isPlaying = false
        stopPlaybackLoopOnly()

        PianoAudioEngine.shared.stopAll()
        PianoAudioEngine.shared.stopSolfege()
        scorePedalActive = false
        dispatchPedalIfNeeded(force: true)

        updateLiveFrameState(atBeat: currentBeat)
        publishSnapshot(force: true)
    }

    public func togglePlay() {
        if isPlaying {
            pause()
        } else {
            play()
        }
    }

    public func restart() {
        let wasPlaying = isPlaying
        seek(toBeat: 0)
        if !wasPlaying {
            play()
        }
    }

    public func seek(toBeat beat: Double) {
        guard let song else { return }
        let clamped = max(0.0, min(song.totalBeats, beat))
        currentBeat = clamped
        anchorBeat = clamped

        PianoAudioEngine.shared.stopAll()
        PianoAudioEngine.shared.stopSolfege()
        resetPlaybackCursors(toBeat: clamped)

        if isPlaying {
            reanchorClock(atBeat: clamped)
            syncPedalToAudio(atBeat: clamped, force: true)
            triggerEventsOnStart(atBeat: clamped)
        } else {
            scorePedalActive = computeScorePedalActive(atBeat: clamped)
            dispatchPedalIfNeeded(force: true)
        }

        updateLiveFrameState(atBeat: clamped)
        publishSnapshot(force: true)
    }

    public func setManualPedal(_ active: Bool) {
        guard manualPedalActive != active else { return }
        manualPedalActive = active
        liveState.manualPedal = active
        lastDispatchedManualPedal = active
        PianoAudioEngine.shared.setManualPedal(active)
        updateLiveFrameState(atBeat: currentBeat)
        publishSnapshot(force: true)
    }

    public func stop() {
        isPlaying = false
        stopPlaybackLoopOnly()
        currentBeat = 0
        anchorBeat = 0
        scorePedalActive = false
        resetPlaybackCursors(toBeat: 0)

        PianoAudioEngine.shared.stopAll()
        PianoAudioEngine.shared.stopSolfege()
        dispatchPedalIfNeeded(force: true)

        updateLiveFrameState(atBeat: 0)
        publishSnapshot(force: true)
    }

    // MARK: - CADisplayLink Loop

    private func startDisplayLink() {
        invalidateDisplayLink()
        let proxy = DisplayLinkProxy(owner: self)
        let link = CADisplayLink(target: proxy, selector: #selector(DisplayLinkProxy.handleFrame(_:)))
        if #available(iOS 15.0, *) {
            link.preferredFrameRateRange = CAFrameRateRange(minimum: 80, maximum: 120, preferred: 120)
        }
        link.add(to: .main, forMode: .common)
        displayLink = link
    }

    private func stopPlaybackLoopOnly() {
        invalidateDisplayLink()
    }

    private func invalidateDisplayLink() {
        displayLink?.invalidate()
        displayLink = nil
    }

    fileprivate func handleDisplayLinkTick(_ link: CADisplayLink) {
        guard isPlaying, let song else { return }

        let now = CACurrentMediaTime()
        let prevBeat = currentBeat
        let nextBeat = computeCurrentBeat(now: now)
        currentBeat = nextBeat

        processAudioEvents(fromBeat: prevBeat, toBeat: nextBeat)
        updateLiveFrameState(atBeat: nextBeat)

        if nextBeat >= song.totalBeats - beatEps {
            currentBeat = song.totalBeats
            isPlaying = false
            stopPlaybackLoopOnly()
            PianoAudioEngine.shared.stopSolfege()
            scorePedalActive = false
            dispatchPedalIfNeeded(force: true)
            updateLiveFrameState(atBeat: currentBeat)
            publishSnapshot(force: true)
            return
        }

        if now - lastSnapshotPublishTime >= snapshotIntervalSec {
            publishSnapshot(force: false)
        }
    }

    // MARK: - Clock & Event Scheduling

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

    private func computeCurrentBeat(now: CFTimeInterval) -> Double {
        guard let song else { return 0 }
        let elapsed = max(0.0, now - anchorMediaTime)
        let computed = anchorBeat + elapsed * beatsPerSecond
        return min(song.totalBeats, max(currentBeat, computed))
    }

    private func resetPlaybackCursors(toBeat beat: Double) {
        guard let song else {
            nextNoteIndex = 0
            nextLeadIndex = 0
            nextPedalTransitionIndex = 0
            lastMetronomeGridIndex = nil
            scorePedalActive = false
            return
        }

        nextNoteIndex = lowerBoundNotes(song.notes, beat: beat - beatEps)
        nextLeadIndex = lowerBoundLeads(leadMelodyNotes, beat: beat - beatEps)

        var pedalIdx = 0
        while pedalIdx < pedalTransitions.count && pedalTransitions[pedalIdx].beat <= beat + beatEps {
            pedalIdx += 1
        }
        nextPedalTransitionIndex = pedalIdx
        scorePedalActive = computeScorePedalActive(atBeat: beat)
        lastMetronomeGridIndex = nil
    }

    private func triggerEventsOnStart(atBeat beat: Double) {
        guard let song else { return }
        let bps = max(0.01, beatsPerSecond)
        let audio = PianoAudioEngine.shared

        // Trigger notes starting exactly at the playhead beat
        while nextNoteIndex < song.notes.count {
            let note = song.notes[nextNoteIndex]
            if note.startBeat > beat + beatEps { break }
            nextNoteIndex += 1
            if note.startBeat >= beat - beatEps && matchesHandMode(note.hand) {
                let durSec = max(0.04, note.durationBeats / bps)
                audio.noteOn(
                    midi: note.midi,
                    velocity: note.velocity,
                    durationSec: durSec,
                    detuneCents: note.detuneCents ?? 0
                )
            }
        }

        if settings.vocalSolfegeMode != .off {
            while nextLeadIndex < leadMelodyNotes.count {
                let lead = leadMelodyNotes[nextLeadIndex]
                if lead.startBeat > beat + beatEps { break }
                nextLeadIndex += 1
                if lead.startBeat >= beat - beatEps && matchesHandMode(lead.hand) {
                    let durSec = max(0.06, lead.durationBeats / bps)
                    audio.singSolfegeNote(
                        midi: lead.midi,
                        syllable: lead.vocalSyllable(mode: settings.vocalSolfegeMode),
                        durationSec: durSec,
                        velocity: lead.velocity
                    )
                }
            }
        }

        if settings.metronomeEnabled {
            let step = metronomeStepBeats()
            let gridIdx = Int(floor((beat + 1e-4) / step))
            if abs(Double(gridIdx) * step - beat) <= 0.02 {
                fireMetronome(gridBeat: Double(gridIdx) * step, step: step)
                lastMetronomeGridIndex = gridIdx
            } else {
                lastMetronomeGridIndex = gridIdx
            }
        }
    }

    private func processAudioEvents(fromBeat: Double, toBeat: Double) {
        guard let song else { return }
        let bps = max(0.01, beatsPerSecond)
        let audio = PianoAudioEngine.shared

        // 1. Pedal transitions
        while nextPedalTransitionIndex < pedalTransitions.count {
            let transition = pedalTransitions[nextPedalTransitionIndex]
            if transition.beat > toBeat + beatEps { break }
            nextPedalTransitionIndex += 1
            scorePedalActive = transition.active
            dispatchPedalIfNeeded(force: false)
        }

        // 2. Piano notes
        let notes = song.notes
        while nextNoteIndex < notes.count {
            let note = notes[nextNoteIndex]
            if note.startBeat > toBeat + beatEps { break }
            nextNoteIndex += 1
            if note.startBeat < fromBeat - beatEps { continue }
            if !matchesHandMode(note.hand) { continue }

            let durSec = max(0.04, note.durationBeats / bps)
            audio.noteOn(
                midi: note.midi,
                velocity: note.velocity,
                durationSec: durSec,
                detuneCents: note.detuneCents ?? 0
            )
        }

        // 3. Vocal solfege lead melody
        if settings.vocalSolfegeMode != .off {
            while nextLeadIndex < leadMelodyNotes.count {
                let lead = leadMelodyNotes[nextLeadIndex]
                if lead.startBeat > toBeat + beatEps { break }
                nextLeadIndex += 1
                if lead.startBeat < fromBeat - beatEps { continue }
                if !matchesHandMode(lead.hand) { continue }

                let durSec = max(0.06, lead.durationBeats / bps)
                audio.singSolfegeNote(
                    midi: lead.midi,
                    syllable: lead.vocalSyllable(mode: settings.vocalSolfegeMode),
                    durationSec: durSec,
                    velocity: lead.velocity
                )
            }
        }

        // 4. Metronome clicks
        if settings.metronomeEnabled {
            let step = metronomeStepBeats()
            var gridIdx = lastMetronomeGridIndex.map { $0 + 1 }
                ?? Int(ceil((fromBeat - 1e-4) / step))
            while Double(gridIdx) * step <= toBeat + beatEps {
                let gridBeat = Double(gridIdx) * step
                if gridBeat <= song.totalBeats + beatEps {
                    fireMetronome(gridBeat: gridBeat, step: step)
                }
                lastMetronomeGridIndex = gridIdx
                gridIdx += 1
            }
        }
    }

    private func fireMetronome(gridBeat: Double, step: Double) {
        guard let song else { return }
        let info = MusicTheory.beatToMeasureInfo(
            beat: gridBeat,
            timeSignature: song.meta.timeSignature,
            pickupBeats: song.pickupBeats,
            timeSignatureChanges: song.timeSignatureChanges
        )
        let isAccent = !info.isPickup && info.beatInMeasure < 1e-3
        PianoAudioEngine.shared.playMetronomeClick(isAccent: isAccent)
    }

    private func metronomeStepBeats() -> Double {
        guard let ts = song?.meta.timeSignature else { return 1.0 }
        if ts.denominator == 8 && ts.numerator >= 6 && ts.numerator % 3 == 0 {
            return 1.5
        }
        if ts.denominator == 8 {
            return 0.5
        }
        return 1.0
    }

    private func computeMetronomeGridIndex(beat: Double) -> Int {
        let step = metronomeStepBeats()
        return Int(ceil((beat - 1e-4) / step))
    }

    // MARK: - Live State & Snapshot

    private func updateLiveFrameState(atBeat beat: Double) {
        let active = queryActiveNotes(atBeat: beat)
        let effectivePedal = (settings.showPedal && scorePedalActive) || manualPedalActive
        let lead = queryActiveLeadNote(atBeat: beat)

        liveState.currentBeat = beat
        liveState.isPlaying = isPlaying
        liveState.activeNotes = active
        liveState.pedalActive = effectivePedal
        liveState.effectiveBpm = effectiveBpm
        liveState.activeLeadNote = lead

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
            snapshot = .empty
            return
        }

        let bps = max(0.01, beatsPerSecond)
        let measureInfo = MusicTheory.beatToMeasureInfo(
            beat: currentBeat,
            timeSignature: song.meta.timeSignature,
            pickupBeats: song.pickupBeats,
            timeSignatureChanges: song.timeSignatureChanges
        )
        let upcoming = queryUpcomingNotes(afterBeat: currentBeat, windowBeats: 8.0)
        let currentDynamic = queryCurrentDynamic(atBeat: currentBeat)

        snapshot = PlaybackSnapshot(
            isPlaying: isPlaying,
            currentBeat: currentBeat,
            totalBeats: song.totalBeats,
            currentTimeSec: currentBeat / bps,
            totalTimeSec: song.totalBeats / bps,
            currentMeasure: measureInfo.measure,
            currentBeatInMeasure: measureInfo.beatInMeasure,
            activeNotes: liveState.activeNotes,
            upcomingNotes: upcoming,
            pedalActive: liveState.pedalActive,
            currentDynamic: currentDynamic,
            effectiveBpm: effectiveBpm
        )
    }

    // MARK: - Queries

    private func matchesHandMode(_ hand: Hand) -> Bool {
        switch settings.handMode {
        case .both: return true
        case .right: return hand == .right
        case .left: return hand == .left
        }
    }

    private func queryActiveNotes(atBeat beat: Double) -> [NoteEvent] {
        guard let song else { return [] }
        let notes = song.notes
        guard !notes.isEmpty else { return [] }

        let minStart = beat - maxNoteDuration - beatEps
        let startIdx = lowerBoundNotes(notes, beat: minStart)
        var active: [NoteEvent] = []

        for idx in startIdx..<notes.count {
            let note = notes[idx]
            if note.startBeat > beat + beatEps { break }
            if note.endBeat > beat + beatEps && matchesHandMode(note.hand) {
                active.append(note)
            }
        }
        return active
    }

    private func queryUpcomingNotes(afterBeat beat: Double, windowBeats: Double) -> [NoteEvent] {
        guard let song else { return [] }
        let notes = song.notes
        guard !notes.isEmpty else { return [] }

        let startIdx = lowerBoundNotes(notes, beat: beat + beatEps)
        let maxBeat = beat + windowBeats
        var upcoming: [NoteEvent] = []

        for idx in startIdx..<notes.count {
            let note = notes[idx]
            if note.startBeat > maxBeat { break }
            if matchesHandMode(note.hand) {
                upcoming.append(note)
            }
        }
        return upcoming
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

    private func syncPedalToAudio(atBeat beat: Double, force: Bool) {
        scorePedalActive = computeScorePedalActive(atBeat: beat)
        dispatchPedalIfNeeded(force: force)
    }

    private func dispatchPedalIfNeeded(force: Bool) {
        let scoreEffective = isPlaying && settings.showPedal && scorePedalActive
        if force || scoreEffective != lastDispatchedScorePedal {
            lastDispatchedScorePedal = scoreEffective
            PianoAudioEngine.shared.setScorePedal(scoreEffective)
        }
        if force || manualPedalActive != lastDispatchedManualPedal {
            lastDispatchedManualPedal = manualPedalActive
            PianoAudioEngine.shared.setManualPedal(manualPedalActive)
        }
    }

    private func buildPedalTransitions(_ pedals: [PedalEvent]) -> [PedalTransition] {
        guard !pedals.isEmpty else { return [] }
        var merged: [PedalEvent] = []
        for event in pedals {
            if event.endBeat <= event.startBeat + beatEps { continue }
            if let last = merged.last, event.startBeat <= last.endBeat + beatEps {
                if event.endBeat > last.endBeat {
                    merged[merged.count - 1] = PedalEvent(startBeat: last.startBeat, endBeat: event.endBeat)
                }
            } else {
                merged.append(event)
            }
        }
        var transitions: [PedalTransition] = []
        transitions.reserveCapacity(merged.count * 2)
        for item in merged {
            transitions.append(PedalTransition(beat: item.startBeat, active: true))
            transitions.append(PedalTransition(beat: item.endBeat, active: false))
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

    private func lowerBoundLeads(_ leads: [LeadMelodyNote], beat: Double) -> Int {
        var low = 0
        var high = leads.count
        while low < high {
            let mid = (low + high) >> 1
            if leads[mid].startBeat < beat {
                low = mid + 1
            } else {
                high = mid
            }
        }
        return low
    }
}
