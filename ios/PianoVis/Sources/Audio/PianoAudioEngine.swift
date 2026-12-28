import AVFoundation
import Combine
import Foundation
import QuartzCore

// MARK: - Zero-Allocation Real-Time Sequencer Timeline Types

/// Pure value-type piano note event for the CoreAudio real-time sequencer (zero ARC).
struct RTNoteEvent {
    var startBeat: Double
    var durationBeats: Double
    var midi: Int16
    /// 0 = right hand, 1 = left hand.
    var handRaw: UInt8
    var velocity: Float
    var detuneCents: Float
}

/// Pure value-type sustain pedal transition for the real-time sequencer.
struct RTPedalEvent {
    var beat: Double
    var active: Bool
}

/// Pure value-type lead melody solfège event with precomputed syllable indices.
struct RTLeadEvent {
    var startBeat: Double
    var durationBeats: Double
    var midi: Int16
    /// 0 = right hand, 1 = left hand.
    var handRaw: UInt8
    var fixedSyllableIndex: UInt8
    var movableSyllableIndex: UInt8
    var velocity: Float
}

/// Pure value-type precomputed metronome click event (honors pickups and meter changes).
struct RTMetronomeEvent {
    var beat: Double
    var isAccent: Bool
}

/// Raw non-owning view of a compiled timeline passed to the real-time thread (zero ARC).
struct RTTimelineView {
    var maxDuration: Double = 0
    var notes: UnsafePointer<RTNoteEvent>? = nil
    var noteCount: Int = 0
    var pedals: UnsafePointer<RTPedalEvent>? = nil
    var pedalCount: Int = 0
    var leads: UnsafePointer<RTLeadEvent>? = nil
    var leadCount: Int = 0
    var metronomes: UnsafePointer<RTMetronomeEvent>? = nil
    var metronomeCount: Int = 0
    var totalBeats: Double = 0.0
    var baseBpm: Double = 120.0
    var generation: UInt64 = 0
    var hasTimeline: Bool = false
}

/// Heap-backed immutable timeline storage retained off the render thread until the
/// real-time sequencer advances past it.
final class CompiledSequencerTimeline: @unchecked Sendable {
    let maxDuration: Double
    let noteCount: Int
    let pedalCount: Int
    let leadCount: Int
    let metronomeCount: Int
    let totalBeats: Double
    let baseBpm: Double

    private let notesPtr: UnsafeMutablePointer<RTNoteEvent>?
    private let pedalsPtr: UnsafeMutablePointer<RTPedalEvent>?
    private let leadsPtr: UnsafeMutablePointer<RTLeadEvent>?
    private let metronomesPtr: UnsafeMutablePointer<RTMetronomeEvent>?

    init(
        notes: [RTNoteEvent],
        pedals: [RTPedalEvent],
        leads: [RTLeadEvent],
        metronomes: [RTMetronomeEvent],
        totalBeats: Double,
        baseBpm: Double
    ) {
        self.maxDuration = max(notes.reduce(0) { max($0, $1.durationBeats) },
                               leads.reduce(0) { max($0, $1.durationBeats) })
        self.noteCount = notes.count
        self.pedalCount = pedals.count
        self.leadCount = leads.count
        self.metronomeCount = metronomes.count
        self.totalBeats = max(0.0, totalBeats)
        self.baseBpm = max(20.0, baseBpm)

        if notes.isEmpty {
            self.notesPtr = nil
        } else {
            let ptr = UnsafeMutablePointer<RTNoteEvent>.allocate(capacity: notes.count)
            for idx in 0..<notes.count { ptr.advanced(by: idx).initialize(to: notes[idx]) }
            self.notesPtr = ptr
        }

        if pedals.isEmpty {
            self.pedalsPtr = nil
        } else {
            let ptr = UnsafeMutablePointer<RTPedalEvent>.allocate(capacity: pedals.count)
            for idx in 0..<pedals.count { ptr.advanced(by: idx).initialize(to: pedals[idx]) }
            self.pedalsPtr = ptr
        }

        if leads.isEmpty {
            self.leadsPtr = nil
        } else {
            let ptr = UnsafeMutablePointer<RTLeadEvent>.allocate(capacity: leads.count)
            for idx in 0..<leads.count { ptr.advanced(by: idx).initialize(to: leads[idx]) }
            self.leadsPtr = ptr
        }

        if metronomes.isEmpty {
            self.metronomesPtr = nil
        } else {
            let ptr = UnsafeMutablePointer<RTMetronomeEvent>.allocate(capacity: metronomes.count)
            for idx in 0..<metronomes.count { ptr.advanced(by: idx).initialize(to: metronomes[idx]) }
            self.metronomesPtr = ptr
        }
    }

    deinit {
        if let ptr = notesPtr {
            ptr.deinitialize(count: noteCount)
            ptr.deallocate()
        }
        if let ptr = pedalsPtr {
            ptr.deinitialize(count: pedalCount)
            ptr.deallocate()
        }
        if let ptr = leadsPtr {
            ptr.deinitialize(count: leadCount)
            ptr.deallocate()
        }
        if let ptr = metronomesPtr {
            ptr.deinitialize(count: metronomeCount)
            ptr.deallocate()
        }
    }

    func makeView(generation: UInt64) -> RTTimelineView {
        RTTimelineView(
            maxDuration: maxDuration,
            notes: notesPtr.map { UnsafePointer($0) },
            noteCount: noteCount,
            pedals: pedalsPtr.map { UnsafePointer($0) },
            pedalCount: pedalCount,
            leads: leadsPtr.map { UnsafePointer($0) },
            leadCount: leadCount,
            metronomes: metronomesPtr.map { UnsafePointer($0) },
            metronomeCount: metronomeCount,
            totalBeats: totalBeats,
            baseBpm: baseBpm,
            generation: generation,
            hasTimeline: true
        )
    }
}

/// Consistent snapshot published wait-free from the CoreAudio render thread via a seqlock.
struct RTSequencerTelemetry {
    var beat: Double = 0.0
    var mediaTime: CFTimeInterval = 0.0
    var beatsPerSecond: Double = 2.0
    var totalBeats: Double = 0.0
    var sessionId: UInt64 = 0
    var activeGeneration: UInt64 = 0
    var renderHeartbeat: Int64 = 0
    var isPlaying: Bool = false
    var hasReachedEnd: Bool = false
    var scorePedalActive: Bool = false
}

/// Low-latency 100% native iOS 64-voice polyphonic piano, metronome, solfège, and
/// sample-accurate real-time sequencer engine.
/// Built on `AVAudioEngine` + `AVAudioSourceNode` + `AVAudioUnitReverb` with zero locks
/// and zero heap allocations inside real-time audio render callbacks.
final class PianoAudioEngine: ObservableObject, @unchecked Sendable {
    // Decide before constructing the shared engine. Tests must never attach a
    // hardware output, activate an audio session or take over media controls.
    static let isUIAutomation = ProcessInfo.processInfo.environment["PIANOVIS_UI_TEST"] == "1"
    static let usesOfflineAudio: Bool = {
        let process = ProcessInfo.processInfo
        return isUIAutomation || process.arguments.contains("-demoAuditTransition")
            || process.environment["XCTestConfigurationFilePath"] != nil
            || process.environment["XCTestBundlePath"] != nil
            || NSClassFromString("XCTestCase") != nil
    }()
    static let shared = PianoAudioEngine(sampleRate: 48_000.0, isTestInstance: usesOfflineAudio)

    @Published private(set) var engineMode: String = "synth"
    var onAudioInterruption: ((Bool) -> Void)?
    /// Called on the main queue when the real-time sequencer reaches `totalBeats`.
    var onSequencerEnded: ((UInt64) -> Void)?

    // MARK: - Constants

    private static let maxVoices = 64
    private static let minPianoMidi = 21
    private static let maxPianoMidi = 108
    private static let maxSamplePitchShiftSemitones = 9
    private static let coreSamplesReadyThreshold = 10
    private static let damperReleaseTauSec: Double = 0.14
    private static let restrikeFadeSec: Double = 0.045
    private static let stopAllReleaseTauSec: Double = 0.014
    private static let sampleAttackSec: Double = 0.0018
    private static let synthAttackSec: Double = 0.0022
    private static let beatEps: Double = 1e-6

    /// Progressive load priority: middle octaves first so typical songs upgrade to
    /// Salamander concert grand samples within a fraction of a second.
    private static let loadPrioritySamples: [(name: String, midi: Int)] = [
        ("C4", 60), ("Fs4", 66), ("Ds4", 63), ("A4", 69),
        ("C5", 72), ("Fs5", 78), ("Ds5", 75), ("A5", 81),
        ("C3", 48), ("Fs3", 54), ("Ds3", 51), ("A3", 57),
        ("C6", 84),
        ("C2", 36), ("Fs2", 42), ("Ds2", 39), ("A2", 45),
        ("Ds6", 87), ("Fs6", 90), ("A6", 93), ("C7", 96),
        ("A1", 33), ("Fs1", 30), ("Ds1", 27), ("C1", 24),
        ("A0", 21), ("Ds7", 99), ("Fs7", 102), ("A7", 105),
        ("C8", 108)
    ]

    // MARK: - Decoded Salamander Sample Storage

    /// Immutable PCM sample buffer retained for the lifetime of `PianoAudioEngine`
    /// so the real-time render thread reads raw pointers with zero ARC overhead.
    private final class DecodedSample {
        let midi: Int
        let sampleRate: Double
        let frameCount: Int
        let isStereo: Bool
        let left: UnsafeMutablePointer<Float>
        let right: UnsafeMutablePointer<Float>

        init(midi: Int, sampleRate: Double, leftData: [Float], rightData: [Float]?) {
            self.midi = midi
            self.sampleRate = sampleRate
            self.frameCount = leftData.count
            self.left = UnsafeMutablePointer<Float>.allocate(capacity: max(1, leftData.count))
            for idx in 0..<leftData.count {
                self.left[idx] = leftData[idx]
            }

            if let rightData, rightData.count == leftData.count {
                self.isStereo = true
                self.right = UnsafeMutablePointer<Float>.allocate(capacity: max(1, rightData.count))
                for idx in 0..<rightData.count {
                    self.right[idx] = rightData[idx]
                }
            } else {
                self.isStereo = false
                self.right = self.left
            }
        }

        deinit {
            if isStereo {
                right.deallocate()
            }
            left.deallocate()
        }
    }

    private struct SampleSlot {
        var isLoaded: Bool = false
        var midi: Int = 0
        var sampleRate: Double = 48_000.0
        var frameCount: Int = 0
        var isStereo: Bool = false
        var left: UnsafePointer<Float>? = nil
        var right: UnsafePointer<Float>? = nil
    }

    private struct SampleInstallCommand {
        var slotIndex: Int = 0
        var slot: SampleSlot = SampleSlot()
    }

    // MARK: - Real-Time Command & Sequencer Structs (Pure Value Types, Zero ARC)

    private struct AudioEngineCommand {
        // 0 = noteOn, 1 = noteOff, 2 = stopAll, 3 = setManualPedal, 4 = setScorePedal,
        // 5 = setSampleRate, 6 = suspendImmediate, 7 = sequencerLoadTimeline,
        // 8 = sequencerPlay, 9 = sequencerPause, 10 = sequencerStop,
        // 11 = sequencerSeek, 12 = sequencerUpdateConfig, 13 = 设置或清除练习区间
        var kind: UInt8 = 0
        var midi: Int32 = 60
        var velocity: Float = 0.72
        var durationSec: Double = 0.0
        var detuneCents: Double = 0.0
        var flag: Bool = false
        var flag2: Bool = false
        var modeRaw: UInt8 = 0
        var modeRaw2: UInt8 = 0
        var beat: Double = 0.0
        var tempoScale: Double = 1.0
        var sessionId: UInt64 = 0
        var practiceLoop: Range<Double>?
        var sampleRate: Double = 48_000.0
        var timeline: RTTimelineView = RTTimelineView()
    }

    private struct RTSequencerState {
        var practiceLoop: Range<Double>?
        var timeline: RTTimelineView = RTTimelineView()
        var isPlaying: Bool = false
        var currentBeat: Double = 0.0
        var tempoScale: Double = 1.0
        /// 0 = both, 1 = right, 2 = left.
        var handModeRaw: UInt8 = 0
        var showPedal: Bool = true
        var metronomeEnabled: Bool = false
        /// 0 = off, 1 = fixed, 2 = movable.
        var vocalModeRaw: UInt8 = 0
        var scorePedalActive: Bool = false
        var nextNoteIndex: Int = 0
        var nextPedalIndex: Int = 0
        var nextLeadIndex: Int = 0
        var nextMetronomeIndex: Int = 0
        var playbackSessionId: UInt64 = 0
        var hasReachedEnd: Bool = false

        var effectiveBps: Double {
            let baseBpm = max(20.0, timeline.baseBpm)
            let scale = max(0.25, min(2.0, tempoScale))
            return (baseBpm * scale) / 60.0
        }
    }

    // MARK: - Real-Time Voice Struct (Pure Value Type, Zero Heap Allocations)

    private struct PianoVoice {
        var isActive: Bool = false
        var isSample: Bool = false
        var midi: Int = 60
        var detuneCents: Double = 0
        var voiceOrder: UInt64 = 0
        var heldByPedal: Bool = false
        var isReleasing: Bool = false
        var hasAutoRelease: Bool = false
        var autoReleaseFrame: Int64 = 0

        // Sample playback state.
        var sampleSlotIndex: Int = 0
        var readPosition: Double = 0.0
        var readIncrement: Double = 1.0

        // Common envelope, panning & velocity tone filter.
        var gain: Float = 0.0
        var attackEnv: Float = 0.0
        var attackStep: Float = 0.02
        var releaseEnv: Float = 1.0
        var releaseDecayFactor: Float = 0.999
        var restrikeStep: Float = 0
        var panLeft: Float = 0.707
        var panRight: Float = 0.707
        var filterAlpha: Float = 1.0
        var filterStateL: Float = 0.0
        var filterStateR: Float = 0.0

        // Multi-harmonic synth fallback state (5 inharmonic partials + hammer click).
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
        var env1: Float = 1.0
        var env2: Float = 0.42
        var env3: Float = 0.21
        var env4: Float = 0.11
        var env6: Float = 0.045
        var decay1: Float = 0.9999
        var decay2: Float = 0.9998
        var decay3: Float = 0.9997
        var decay4: Float = 0.9995
        var decay6: Float = 0.9993
        var hammerFramesRemaining: Int = 0
        var hammerGain: Float = 0.0
        var hammerNoiseSeed: UInt32 = 0x13579BDF
    }

    // MARK: - Non-Real-Time Lifecycle & Retention State (Never Touched on RT Thread)

    private let engineQueue = DispatchQueue(
        label: "com.ypw.pianovis.audioengine",
        qos: .userInteractive
    )
    private let lifecycleLock = AudioUnfairLock()
    private let sampleRetentionLock = AudioUnfairLock()
    private let timelineRetentionLock = AudioUnfairLock()

    private let isTestInstance: Bool
    private var audioEngine: AVAudioEngine?
    private var pianoVocalSourceNode: AVAudioSourceNode?
    private var metronomeSourceNode: AVAudioSourceNode?
    private var reverbNode: AVAudioUnitReverb?
    private var configObserverToken: NSObjectProtocol?

    private var retainedSamples: [DecodedSample] = []
    private var retainedTimelines: [(generation: UInt64, timeline: CompiledSequencerTimeline)] = []
    private var nextTimelineGeneration: UInt64 = 0

    private var configuredSampleRate: Double
    private var isEngineRunning: Bool = false
    private var isEngineStarting: Bool = false
    private var isSuspendedForBackground: Bool = false
    private var sampleLoadingStarted: Bool = false

    // MARK: - Lock-Free Bridge & Atomic Telemetry

    private let commandRing = AudioCommandRingBuffer<AudioEngineCommand>(
        capacity: 1024,
        defaultElement: AudioEngineCommand(),
        useProducerLock: true
    )
    private let sampleInstallRing = AudioCommandRingBuffer<SampleInstallCommand>(
        capacity: 64,
        defaultElement: SampleInstallCommand(),
        useProducerLock: true
    )

    private let masterVolumeAtomic = AudioAtomicFloat(0.85)
    private let engineRunningAtomic = AudioAtomicInt32(0)
    private let renderHeartbeatAtomic = AudioAtomicInt64(0)
    private let activeTimelineGenerationAtomic = AudioAtomicInt64(0)

    private let telemetrySeq = AudioAtomicInt64(0)
    private var telemetrySlot = RTSequencerTelemetry()

    private let sequencerEndSource: DispatchSourceUserDataAdd
    private let pendingEndedSessionId = AudioAtomicInt64(0)

    // MARK: - Real-Time Audio Thread Exclusive State

    private let metronome: MetronomeEngine
    private let solfege: SolfegeVoiceEngine

    private let voices: UnsafeMutablePointer<PianoVoice>
    private let rtSampleSlots: UnsafeMutablePointer<SampleSlot>
    private var rtOutputSampleRate: Double
    private var rtRenderSampleClock: Int64 = 0
    private var rtVoiceSequence: UInt64 = 0
    private var rtManualPedalDown: Bool = false
    private var rtScorePedalDown: Bool = false
    private var rtRenderHeartbeat: Int64 = 0
    private var rtSequencer = RTSequencerState()

    private var rtEffectivePedalDown: Bool { rtManualPedalDown || rtScorePedalDown }

    // MARK: - Public Lightweight Readouts

    var renderHeartbeat: Int64 {
        renderHeartbeatAtomic.load()
    }

    var isRunning: Bool {
        engineRunningAtomic.load() != 0
    }

    // MARK: - Init / Deinit

    private init(sampleRate: Double, isTestInstance: Bool) {
        let validRate = sampleRate > 8_000 ? sampleRate : 48_000.0
        self.isTestInstance = isTestInstance
        self.configuredSampleRate = validRate
        self.rtOutputSampleRate = validRate
        self.metronome = MetronomeEngine(sampleRate: validRate)
        self.solfege = SolfegeVoiceEngine(sampleRate: validRate)

        voices = UnsafeMutablePointer<PianoVoice>.allocate(capacity: PianoAudioEngine.maxVoices)
        for idx in 0..<PianoAudioEngine.maxVoices {
            voices.advanced(by: idx).initialize(to: PianoVoice())
        }

        let totalSlots = PianoAudioEngine.loadPrioritySamples.count
        rtSampleSlots = UnsafeMutablePointer<SampleSlot>.allocate(capacity: totalSlots)
        for idx in 0..<totalSlots {
            rtSampleSlots.advanced(by: idx).initialize(to: SampleSlot())
        }

        let endSource = DispatchSource.makeUserDataAddSource(queue: .main)
        self.sequencerEndSource = endSource
        endSource.setEventHandler { [weak self] in
            guard let self else { return }
            let endedId = UInt64(bitPattern: self.pendingEndedSessionId.load())
            if endedId != 0 {
                self.onSequencerEnded?(endedId)
            }
        }
        endSource.resume()

        if !isTestInstance {
            wireSessionCallbacks()
        }
    }

    deinit {
        sequencerEndSource.cancel()
        if let token = configObserverToken {
            NotificationCenter.default.removeObserver(token)
        }
        voices.deinitialize(count: PianoAudioEngine.maxVoices)
        voices.deallocate()
        rtSampleSlots.deinitialize(count: PianoAudioEngine.loadPrioritySamples.count)
        rtSampleSlots.deallocate()
    }

    // MARK: - Testing Support (Exercises Identical Real-Time Render Kernel)

    static func makeForTesting(sampleRate: Double = 48_000.0) -> PianoAudioEngine {
        PianoAudioEngine(sampleRate: sampleRate, isTestInstance: true)
    }

    func renderOfflineBlockForTesting(
        frameCount: Int,
        pianoLeft: UnsafeMutablePointer<Float>,
        pianoRight: UnsafeMutablePointer<Float>?,
        metronomeLeft: UnsafeMutablePointer<Float>? = nil,
        metronomeRight: UnsafeMutablePointer<Float>? = nil
    ) -> (pianoRendered: Bool, metronomeRendered: Bool) {
        let pianoRendered = renderPianoAndSolfegeBuffers(
            leftPtr: pianoLeft,
            rightPtr: pianoRight,
            frameCount: frameCount
        )
        var metronomeRendered = false
        if let metronomeLeft {
            metronomeRendered = renderMetronomeBuffers(
                leftPtr: metronomeLeft,
                rightPtr: metronomeRight,
                frameCount: frameCount
            )
        }
        return (pianoRendered, metronomeRendered)
    }

    // MARK: - Public Shared Contract & Real-Time Sequencer API

    func readSequencerTelemetry() -> RTSequencerTelemetry {
        for _ in 0..<16 {
            let seq1 = telemetrySeq.load()
            if (seq1 & 1) != 0 { continue }
            let snapshot = telemetrySlot
            let seq2 = telemetrySeq.load()
            if seq1 == seq2 {
                return snapshot
            }
        }
        return telemetrySlot
    }

    func loadSequencerTimeline(_ timeline: CompiledSequencerTimeline) {
        let ackGeneration = UInt64(bitPattern: activeTimelineGenerationAtomic.load())
        let view: RTTimelineView = timelineRetentionLock.withLock {
            nextTimelineGeneration &+= 1
            let generation = nextTimelineGeneration
            retainedTimelines.append((generation: generation, timeline: timeline))
            // Retain the currently active generation plus its immediate predecessor so an
            // in-flight render callback can never read reclaimed memory.
            if ackGeneration > 1 {
                let minKeep = ackGeneration - 1
                retainedTimelines.removeAll { $0.generation < minKeep }
            }
            return timeline.makeView(generation: generation)
        }
        commandRing.enqueue(AudioEngineCommand(kind: 7, timeline: view))
    }

    func updateSequencerConfig(
        tempoScale: Double,
        handMode: HandPracticeMode,
        showPedal: Bool,
        metronomeEnabled: Bool,
        vocalMode: VocalSolfegeMode
    ) {
        let handRaw: UInt8
        switch handMode {
        case .both: handRaw = 0
        case .right: handRaw = 1
        case .left: handRaw = 2
        }
        let vocalRaw: UInt8
        switch vocalMode {
        case .off: vocalRaw = 0
        case .fixed: vocalRaw = 1
        case .movable: vocalRaw = 2
        }
        commandRing.enqueue(
            AudioEngineCommand(
                kind: 12,
                flag: showPedal,
                flag2: metronomeEnabled,
                modeRaw: handRaw,
                modeRaw2: vocalRaw,
                tempoScale: tempoScale.isFinite ? max(0.25, min(2.0, tempoScale)) : 1.0
            )
        )
    }

    func playSequencer(fromBeat beat: Double, sessionId: UInt64) {
        commandRing.enqueue(
            AudioEngineCommand(
                kind: 8,
                beat: beat.isFinite ? max(0.0, beat) : 0.0,
                sessionId: sessionId
            )
        )
    }

    func pauseSequencer() {
        commandRing.enqueue(AudioEngineCommand(kind: 9))
    }

    func setPracticeLoop(_ range: Range<Double>?, isPlaying: Bool, sessionId: UInt64) {
        commandRing.enqueue(AudioEngineCommand(
            kind: 13, flag: isPlaying, sessionId: sessionId, practiceLoop: range
        ))
    }

    func stopSequencer() {
        commandRing.enqueue(AudioEngineCommand(kind: 10))
    }

    func seekSequencer(toBeat beat: Double, sessionId: UInt64) {
        commandRing.enqueue(
            AudioEngineCommand(
                kind: 11,
                beat: beat.isFinite ? max(0.0, beat) : 0.0,
                sessionId: sessionId
            )
        )
    }

    func startIfNeeded() {
        guard !isTestInstance else { return }
        startSampleLoadingIfNeeded()
        solfege.loadVoiceBankIfNeeded()

        let alreadyActive = lifecycleLock.withLock { () -> Bool in
            isSuspendedForBackground = false
            return isEngineRunning || isEngineStarting
        }
        if alreadyActive {
            return
        }

        lifecycleLock.withLock {
            isEngineStarting = true
        }

        AudioSessionManager.shared.configureAndActivate { [weak self] sampleRate, activated in
            guard let self else { return }
            self.engineQueue.async { [weak self] in
                guard let self else { return }
                self.startEngineOnQueue(hardwareSampleRate: sampleRate, sessionActivated: activated)
            }
        }
    }

    func suspendForBackground() {
        lifecycleLock.withLock {
            isSuspendedForBackground = true
            isEngineRunning = false
            isEngineStarting = false
        }
        engineRunningAtomic.store(0)
        commandRing.enqueue(AudioEngineCommand(kind: 6))
        metronome.stopAll()
        solfege.stop()

        guard !isTestInstance else { return }
        engineQueue.async { [weak self] in
            guard let self else { return }
            let shouldSuspend = self.lifecycleLock.withLock { self.isSuspendedForBackground }
            guard shouldSuspend else { return }
            self.pauseEngineOnQueue()
            AudioSessionManager.shared.deactivate()
        }
    }

    /// Pauses audio rendering while paused in the background without deactivating the
    /// audio session, keeping PianoVis visible in Control Center for instant resume.
    func pauseEngineForIdleBackground() {
        lifecycleLock.withLock {
            isSuspendedForBackground = true
            isEngineRunning = false
            isEngineStarting = false
        }
        engineRunningAtomic.store(0)
        commandRing.enqueue(AudioEngineCommand(kind: 6))
        metronome.stopAll()
        solfege.stop()

        guard !isTestInstance else { return }
        engineQueue.async { [weak self] in
            guard let self else { return }
            let shouldPause = self.lifecycleLock.withLock { self.isSuspendedForBackground }
            guard shouldPause else { return }
            self.pauseEngineOnQueue()
        }
    }

    func setVolume(_ volume: Double) {
        let clamped = Float(max(0.0, min(1.0, volume.isFinite ? volume : 0.85)))
        masterVolumeAtomic.store(clamped)
    }

    func setSustainPedal(_ active: Bool) {
        setScorePedal(active)
    }

    func setScorePedal(_ active: Bool) {
        commandRing.enqueue(AudioEngineCommand(kind: 4, flag: active))
    }

    func setManualPedal(_ active: Bool) {
        commandRing.enqueue(AudioEngineCommand(kind: 3, flag: active))
    }

    func noteOn(midi: Int, velocity: Double, durationSec: Double? = nil, detuneCents: Double = 0) {
        if !isTestInstance && !lifecycleLock.withLock(body: { isEngineRunning || isEngineStarting }) {
            startIfNeeded()
        }

        let clampedMidi = Int32(max(0, min(127, midi)))
        let normVel = Float(PianoAudioEngine.normalizeVelocity(velocity))
        let validDuration = (durationSec != nil && durationSec!.isFinite && durationSec! > 0.0) ? durationSec! : 0.0
        let validDetune = detuneCents.isFinite ? max(-2400.0, min(2400.0, detuneCents)) : 0.0

        commandRing.enqueue(
            AudioEngineCommand(
                kind: 0,
                midi: clampedMidi,
                velocity: normVel,
                durationSec: validDuration,
                detuneCents: validDetune
            )
        )
    }

    func noteOff(midi: Int) {
        let clampedMidi = Int32(max(0, min(127, midi)))
        commandRing.enqueue(AudioEngineCommand(kind: 1, midi: clampedMidi))
    }

    func stopAll() {
        commandRing.enqueue(AudioEngineCommand(kind: 2))
        metronome.stopAll()
        solfege.stop()
    }

    func playMetronomeClick(isAccent: Bool) {
        if !isTestInstance && !lifecycleLock.withLock(body: { isEngineRunning || isEngineStarting }) {
            startIfNeeded()
        }
        metronome.trigger(isAccent: isAccent, volume: 0.78)
    }

    func setVocalSolfege(mode: VocalSolfegeMode, volume: Double) {
        solfege.setVocalSolfege(mode: mode, volume: volume)
    }

    func singSolfegeNote(midi: Int, syllable: String, durationSec: Double, velocity: Double) {
        if !isTestInstance && !lifecycleLock.withLock(body: { isEngineRunning || isEngineStarting }) {
            startIfNeeded()
        }
        solfege.singNote(midi: midi, syllable: syllable, durationSec: durationSec, velocity: velocity)
    }

    func stopSolfege() {
        solfege.stop()
    }

    // MARK: - Session & Engine Graph Lifecycle

    private func wireSessionCallbacks() {
        let sessionManager = AudioSessionManager.shared
        sessionManager.onInterruption = { [weak self] isInterrupted in
            guard let self else { return }
            if isInterrupted {
                self.stopAll()
                self.engineQueue.async { [weak self] in
                    self?.pauseEngineOnQueue()
                }
                self.onAudioInterruption?(true)
            } else {
                self.engineQueue.async { [weak self] in
                    guard let self else { return }
                    let rate = AudioSessionManager.shared.currentSampleRate
                    self.startEngineOnQueue(hardwareSampleRate: rate, sessionActivated: true)
                }
                self.onAudioInterruption?(false)
            }
        }

        sessionManager.onRouteChanged = { [weak self] newSampleRate in
            self?.engineQueue.async { [weak self] in
                self?.reconcileEngineAfterRouteChange(sampleRate: newSampleRate)
            }
        }

        sessionManager.onMediaServicesReset = { [weak self] newSampleRate in
            self?.engineQueue.async { [weak self] in
                self?.rebuildEngineOnQueue(hardwareSampleRate: newSampleRate)
            }
        }
    }

    private func startEngineOnQueue(hardwareSampleRate: Double, sessionActivated: Bool) {
        let suspended = lifecycleLock.withLock { isSuspendedForBackground }
        if suspended {
            lifecycleLock.withLock {
                isEngineRunning = false
                isEngineStarting = false
            }
            engineRunningAtomic.store(0)
            return
        }

        guard sessionActivated else {
            lifecycleLock.withLock {
                isEngineStarting = false
            }
            return
        }

        let validRate = hardwareSampleRate > 8_000 ? hardwareSampleRate : 48_000.0
        if audioEngine == nil {
            buildEngineGraphOnQueue(sampleRate: validRate)
        } else {
            let outputRate = audioEngine?.outputNode.outputFormat(forBus: 0).sampleRate ?? 0.0
            let targetRate = outputRate > 8_000 ? outputRate : validRate
            let currentConfigured = lifecycleLock.withLock { configuredSampleRate }
            if abs(currentConfigured - targetRate) > 1.0 {
                rebuildEngineOnQueue(hardwareSampleRate: targetRate)
                return
            }
        }

        guard let engine = audioEngine else {
            lifecycleLock.withLock { isEngineStarting = false }
            return
        }

        if !engine.isRunning {
            engine.prepare()
            do {
                try engine.start()
                lifecycleLock.withLock {
                    isEngineRunning = true
                    isEngineStarting = false
                }
                engineRunningAtomic.store(1)
            } catch {
                // Retry once after rebuilding graph cleanly.
                rebuildEngineOnQueue(hardwareSampleRate: validRate)
            }
        } else {
            lifecycleLock.withLock {
                isEngineRunning = true
                isEngineStarting = false
            }
            engineRunningAtomic.store(1)
        }
    }

    private func pauseEngineOnQueue() {
        audioEngine?.pause()
        lifecycleLock.withLock {
            isEngineRunning = false
            isEngineStarting = false
        }
        engineRunningAtomic.store(0)
    }

    private func reconcileEngineAfterRouteChange(sampleRate: Double) {
        let engineOutputRate = audioEngine?.outputNode.outputFormat(forBus: 0).sampleRate ?? 0.0
        let targetRate = engineOutputRate > 8_000 ? engineOutputRate : (sampleRate > 8_000 ? sampleRate : 48_000.0)
        let currentRate = lifecycleLock.withLock { configuredSampleRate }
        let wasRunning = lifecycleLock.withLock { isEngineRunning }

        if audioEngine != nil && abs(currentRate - targetRate) > 1.0 {
            rebuildEngineOnQueue(hardwareSampleRate: targetRate)
            return
        }

        if wasRunning, let engine = audioEngine, !engine.isRunning {
            do {
                try engine.start()
            } catch {
                rebuildEngineOnQueue(hardwareSampleRate: targetRate)
            }
        }
    }

    private func rebuildEngineOnQueue(hardwareSampleRate: Double) {
        teardownEngineOnQueue()
        let validRate = hardwareSampleRate > 8_000 ? hardwareSampleRate : 48_000.0
        buildEngineGraphOnQueue(sampleRate: validRate)
        guard let engine = audioEngine else {
            lifecycleLock.withLock {
                isEngineRunning = false
                isEngineStarting = false
            }
            engineRunningAtomic.store(0)
            return
        }
        engine.prepare()
        do {
            try engine.start()
            lifecycleLock.withLock {
                isEngineRunning = true
                isEngineStarting = false
            }
            engineRunningAtomic.store(1)
        } catch {
            lifecycleLock.withLock {
                isEngineRunning = false
                isEngineStarting = false
            }
            engineRunningAtomic.store(0)
        }
    }

    private func teardownEngineOnQueue() {
        if let token = configObserverToken {
            NotificationCenter.default.removeObserver(token)
            configObserverToken = nil
        }
        if let engine = audioEngine {
            engine.stop()
            engine.reset()
        }
        audioEngine = nil
        pianoVocalSourceNode = nil
        metronomeSourceNode = nil
        reverbNode = nil
        lifecycleLock.withLock {
            isEngineRunning = false
        }
        engineRunningAtomic.store(0)
    }

    private func buildEngineGraphOnQueue(sampleRate: Double) {
        let engine = AVAudioEngine()
        let outputRate = engine.outputNode.outputFormat(forBus: 0).sampleRate
        let resolvedRate = outputRate > 8_000 ? outputRate : sampleRate

        guard let renderFormat = AVAudioFormat(
            standardFormatWithSampleRate: resolvedRate,
            channels: 2
        ) else {
            return
        }

        lifecycleLock.withLock {
            configuredSampleRate = resolvedRate
        }
        commandRing.enqueue(AudioEngineCommand(kind: 5, sampleRate: resolvedRate))
        metronome.prepare(sampleRate: resolvedRate)
        solfege.prepare(sampleRate: resolvedRate)

        let pianoAndVocalNode = AVAudioSourceNode(format: renderFormat) {
            [weak self] silenceFlag, _, frameCount, audioBufferList -> OSStatus in
            guard let self else {
                silenceFlag.pointee = true
                return noErr
            }
            let abl = UnsafeMutableAudioBufferListPointer(audioBufferList)
            guard !abl.isEmpty,
                  let leftPtr = abl[0].mData?.assumingMemoryBound(to: Float.self)
            else {
                silenceFlag.pointee = true
                return noErr
            }
            let rightPtr: UnsafeMutablePointer<Float>? = abl.count > 1
                ? abl[1].mData?.assumingMemoryBound(to: Float.self)
                : nil
            let rendered = self.renderPianoAndSolfegeBuffers(
                leftPtr: leftPtr,
                rightPtr: rightPtr,
                frameCount: Int(frameCount)
            )
            silenceFlag.pointee = ObjCBool(!rendered)
            return noErr
        }

        let clickNode = AVAudioSourceNode(format: renderFormat) {
            [weak self] silenceFlag, _, frameCount, audioBufferList -> OSStatus in
            guard let self else {
                silenceFlag.pointee = true
                return noErr
            }
            let abl = UnsafeMutableAudioBufferListPointer(audioBufferList)
            guard !abl.isEmpty,
                  let leftPtr = abl[0].mData?.assumingMemoryBound(to: Float.self)
            else {
                silenceFlag.pointee = true
                return noErr
            }
            let rightPtr: UnsafeMutablePointer<Float>? = abl.count > 1
                ? abl[1].mData?.assumingMemoryBound(to: Float.self)
                : nil
            let rendered = self.renderMetronomeBuffers(
                leftPtr: leftPtr,
                rightPtr: rightPtr,
                frameCount: Int(frameCount)
            )
            silenceFlag.pointee = ObjCBool(!rendered)
            return noErr
        }

        let reverb = AVAudioUnitReverb()
        reverb.loadFactoryPreset(.largeHall)
        reverb.wetDryMix = 18.0

        engine.attach(pianoAndVocalNode)
        engine.attach(clickNode)
        engine.attach(reverb)

        engine.connect(pianoAndVocalNode, to: reverb, format: renderFormat)
        engine.connect(reverb, to: engine.mainMixerNode, format: renderFormat)
        engine.connect(clickNode, to: engine.mainMixerNode, format: renderFormat)
        engine.mainMixerNode.outputVolume = 1.0

        configObserverToken = NotificationCenter.default.addObserver(
            forName: .AVAudioEngineConfigurationChange,
            object: engine,
            queue: nil
        ) { [weak self] _ in
            self?.engineQueue.async { [weak self] in
                guard let self else { return }
                let rate = AudioSessionManager.shared.currentSampleRate
                self.reconcileEngineAfterRouteChange(sampleRate: rate)
            }
        }

        audioEngine = engine
        pianoVocalSourceNode = pianoAndVocalNode
        metronomeSourceNode = clickNode
        reverbNode = reverb
    }

    // MARK: - Real-Time Audio Render Callbacks (100% Lock-Free, Zero Heap Allocation)

    private func renderPianoAndSolfegeBuffers(
        leftPtr: UnsafeMutablePointer<Float>,
        rightPtr: UnsafeMutablePointer<Float>?,
        frameCount: Int
    ) -> Bool {
        guard frameCount > 0 else { return false }

        for frame in 0..<frameCount {
            leftPtr[frame] = 0.0
            rightPtr?[frame] = 0.0
        }

        // Drain lock-free sample installs and external commands on the RT thread.
        sampleInstallRing.drain { install in
            if install.slotIndex >= 0 && install.slotIndex < PianoAudioEngine.loadPrioritySamples.count {
                rtSampleSlots[install.slotIndex] = install.slot
            }
        }
        commandRing.drain { cmd in
            applyCommandRealtime(cmd)
        }
        solfege.drainExternalCommands()

        let masterGain = masterVolumeAtomic.load()
        var renderedAny = false
        var sliceStart = 0
        var endedSessionToSignal: UInt64 = 0

        while sliceStart < frameCount {
            let remaining = frameCount - sliceStart

            if !rtSequencer.isPlaying || !rtSequencer.timeline.hasTimeline {
                let sliceRendered = renderVoicesAndSolfegeSlice(
                    leftPtr: leftPtr.advanced(by: sliceStart),
                    rightPtr: rightPtr.map { $0.advanced(by: sliceStart) },
                    sliceLen: remaining,
                    masterGain: masterGain
                )
                if sliceRendered { renderedAny = true }
                rtRenderSampleClock += Int64(remaining)
                sliceStart += remaining
                break
            }

            // Fire all events due at the exact current sub-slice boundary.
            fireSequencerEventsAtCurrentBeatRealtime(sliceStart: sliceStart)

            // Check end-of-song right before advancing further.
            if rtSequencer.currentBeat >= rtSequencer.timeline.totalBeats - PianoAudioEngine.beatEps {
                finishSequencerRealtime()
                endedSessionToSignal = rtSequencer.playbackSessionId
                continue
            }

            let bps = max(0.01, rtSequencer.effectiveBps)
            let beatsPerSample = bps / max(8_000.0, rtOutputSampleRate)
            let nextEventBeat = nextSequencerEventBeatRealtime()
            let deltaBeats = max(0.0, nextEventBeat - rtSequencer.currentBeat)
            let rawFrames = deltaBeats / beatsPerSample
            let sliceLen: Int
            if rawFrames <= 1.0 {
                sliceLen = 1
            } else if rawFrames.isFinite {
                sliceLen = max(1, min(remaining, Int(ceil(rawFrames - 1e-9))))
            } else {
                sliceLen = remaining
            }

            let sliceRendered = renderVoicesAndSolfegeSlice(
                leftPtr: leftPtr.advanced(by: sliceStart),
                rightPtr: rightPtr.map { $0.advanced(by: sliceStart) },
                sliceLen: sliceLen,
                masterGain: masterGain
            )
            if sliceRendered { renderedAny = true }

            rtRenderSampleClock += Int64(sliceLen)
            rtSequencer.currentBeat += Double(sliceLen) * beatsPerSample
            sliceStart += sliceLen

            if let loop = rtSequencer.practiceLoop, rtSequencer.currentBeat >= loop.upperBound - Self.beatEps {
                // 保留不足一个采样点的余量，避免长时间重复后累积偏差。B 点的事件不发声。
                let overshoot = max(0, rtSequencer.currentBeat - loop.upperBound)
                restartPracticeLoopRealtime(at: loop.lowerBound, overshoot: overshoot)
            } else if rtSequencer.currentBeat >= rtSequencer.timeline.totalBeats - PianoAudioEngine.beatEps {
                finishSequencerRealtime()
                endedSessionToSignal = rtSequencer.playbackSessionId
            }
        }

        if renderedAny {
            for frame in 0..<frameCount {
                leftPtr[frame] = PianoAudioEngine.softClip(leftPtr[frame])
                if let rightPtr {
                    rightPtr[frame] = PianoAudioEngine.softClip(rightPtr[frame])
                }
            }
        }

        // Publish wait-free clock telemetry via seqlock.
        rtRenderHeartbeat &+= 1
        let nowMediaTime = CACurrentMediaTime()
        let nextTelemetry = RTSequencerTelemetry(
            beat: rtSequencer.currentBeat,
            mediaTime: nowMediaTime,
            beatsPerSecond: rtSequencer.effectiveBps,
            totalBeats: rtSequencer.timeline.totalBeats,
            sessionId: rtSequencer.playbackSessionId,
            activeGeneration: rtSequencer.timeline.generation,
            renderHeartbeat: rtRenderHeartbeat,
            isPlaying: rtSequencer.isPlaying,
            hasReachedEnd: rtSequencer.hasReachedEnd,
            scorePedalActive: rtSequencer.scorePedalActive
        )
        let seq = telemetrySeq.load()
        telemetrySeq.store(seq &+ 1)
        telemetrySlot = nextTelemetry
        telemetrySeq.store(seq &+ 2)
        renderHeartbeatAtomic.store(rtRenderHeartbeat)
        activeTimelineGenerationAtomic.store(Int64(bitPattern: rtSequencer.timeline.generation))

        if endedSessionToSignal != 0 {
            pendingEndedSessionId.store(Int64(bitPattern: endedSessionToSignal))
            sequencerEndSource.add(data: 1)
        }

        return renderedAny
    }

    private func renderVoicesAndSolfegeSlice(
        leftPtr: UnsafeMutablePointer<Float>,
        rightPtr: UnsafeMutablePointer<Float>?,
        sliceLen: Int,
        masterGain: Float
    ) -> Bool {
        var pianoRendered = false
        let sliceStartFrame = rtRenderSampleClock
        let sliceEndFrame = sliceStartFrame + Int64(sliceLen)
        let sampleRate = rtOutputSampleRate

        for voiceIndex in 0..<PianoAudioEngine.maxVoices {
            guard voices[voiceIndex].isActive else { continue }
            pianoRendered = true

            if voices[voiceIndex].hasAutoRelease && !voices[voiceIndex].isReleasing
                && sliceEndFrame > voices[voiceIndex].autoReleaseFrame {
                let splitOffset = max(0, min(sliceLen, Int(voices[voiceIndex].autoReleaseFrame - sliceStartFrame)))
                if splitOffset > 0 {
                    renderSingleVoiceSlice(
                        voice: &voices[voiceIndex],
                        leftOut: leftPtr,
                        rightOut: rightPtr,
                        frameCount: splitOffset,
                        masterGain: masterGain
                    )
                }

                voices[voiceIndex].hasAutoRelease = false
                if rtEffectivePedalDown {
                    voices[voiceIndex].heldByPedal = true
                } else {
                    let releaseTau = voices[voiceIndex].midi >= 84 ? 0.20 : PianoAudioEngine.damperReleaseTauSec
                    voices[voiceIndex].isReleasing = true
                    voices[voiceIndex].releaseDecayFactor = Float(exp(-1.0 / (releaseTau * sampleRate)))
                }

                let tailLen = sliceLen - splitOffset
                if tailLen > 0 && voices[voiceIndex].isActive {
                    renderSingleVoiceSlice(
                        voice: &voices[voiceIndex],
                        leftOut: leftPtr.advanced(by: splitOffset),
                        rightOut: rightPtr.map { $0.advanced(by: splitOffset) },
                        frameCount: tailLen,
                        masterGain: masterGain
                    )
                }
            } else {
                renderSingleVoiceSlice(
                    voice: &voices[voiceIndex],
                    leftOut: leftPtr,
                    rightOut: rightPtr,
                    frameCount: sliceLen,
                    masterGain: masterGain
                )
            }
        }

        let solfegeRendered = solfege.renderAddSlice(
            left: leftPtr,
            right: rightPtr,
            frameCount: sliceLen,
            masterGain: masterGain
        )
        return pianoRendered || solfegeRendered
    }

    @inline(__always)
    private func renderSingleVoiceSlice(
        voice: inout PianoVoice,
        leftOut: UnsafeMutablePointer<Float>,
        rightOut: UnsafeMutablePointer<Float>?,
        frameCount: Int,
        masterGain: Float
    ) {
        if voice.isSample {
            renderSampleVoice(
                voice: &voice,
                leftOut: leftOut,
                rightOut: rightOut,
                frameCount: frameCount,
                masterGain: masterGain
            )
        } else {
            renderSynthVoice(
                voice: &voice,
                leftOut: leftOut,
                rightOut: rightOut,
                frameCount: frameCount,
                masterGain: masterGain
            )
        }
    }

    private func renderMetronomeBuffers(
        leftPtr: UnsafeMutablePointer<Float>,
        rightPtr: UnsafeMutablePointer<Float>?,
        frameCount: Int
    ) -> Bool {
        let currentMaster = masterVolumeAtomic.load()
        return metronome.render(
            left: leftPtr,
            right: rightPtr,
            frameCount: frameCount,
            masterGain: currentMaster
        )
    }

    // MARK: - Real-Time Command & Sequencer Dispatch (RT Thread Exclusive)

    private func applyCommandRealtime(_ cmd: AudioEngineCommand) {
        switch cmd.kind {
        case 0: // noteOn
            triggerNoteOnRealtime(
                midi: Int(cmd.midi),
                normVel: Double(cmd.velocity),
                durationSec: cmd.durationSec > 0.0 ? cmd.durationSec : nil,
                detuneCents: cmd.detuneCents
            )
        case 1: // noteOff
            triggerNoteOffRealtime(midi: Int(cmd.midi))
        case 2: // stopAll
            rtScorePedalDown = false
            rtSequencer.scorePedalActive = false
            releaseAllVoicesFastRealtime()
            solfege.stopRealtime()
        case 3: // setManualPedal
            if rtManualPedalDown != cmd.flag {
                let wasEffective = rtEffectivePedalDown
                rtManualPedalDown = cmd.flag
                if wasEffective && !rtEffectivePedalDown {
                    releaseSustainedVoicesRealtime()
                }
            }
        case 4: // setScorePedal
            let wasEffective = rtEffectivePedalDown
            rtScorePedalDown = cmd.flag
            if wasEffective && !rtEffectivePedalDown {
                releaseSustainedVoicesRealtime()
            }
        case 5: // setSampleRate
            if cmd.sampleRate > 8_000 {
                rtOutputSampleRate = cmd.sampleRate
            }
        case 6: // suspendImmediate
            rtScorePedalDown = false
            rtManualPedalDown = false
            rtSequencer.scorePedalActive = false
            for idx in 0..<PianoAudioEngine.maxVoices {
                if voices[idx].isActive {
                    voices[idx].isActive = false
                    voices[idx].heldByPedal = false
                    voices[idx].hasAutoRelease = false
                    voices[idx].isReleasing = false
                }
            }
            solfege.stopRealtime()
        case 7: // sequencerLoadTimeline
            rtSequencer.practiceLoop = nil
            rtSequencer.timeline = cmd.timeline
            rtSequencer.isPlaying = false
            rtSequencer.currentBeat = 0.0
            rtSequencer.hasReachedEnd = false
            rtSequencer.scorePedalActive = false
            resetSequencerCursorsRealtime(toBeat: 0.0)
            syncScorePedalRealtime()
        case 8: // sequencerPlay
            guard rtSequencer.timeline.hasTimeline else { return }
            let clamped = max(0.0, min(rtSequencer.timeline.totalBeats, cmd.beat))
            rtSequencer.playbackSessionId = cmd.sessionId
            rtSequencer.currentBeat = clamped
            rtSequencer.hasReachedEnd = false
            rtSequencer.isPlaying = true
            resetSequencerCursorsRealtime(toBeat: clamped)
            syncScorePedalRealtime()
        case 9: // sequencerPause
            rtSequencer.isPlaying = false
            rtSequencer.scorePedalActive = false
            syncScorePedalRealtime()
        case 10: // sequencerStop
            rtSequencer.practiceLoop = nil
            rtSequencer.isPlaying = false
            rtSequencer.currentBeat = 0.0
            rtSequencer.hasReachedEnd = false
            rtSequencer.scorePedalActive = false
            resetSequencerCursorsRealtime(toBeat: 0.0)
            syncScorePedalRealtime()
        case 11: // sequencerSeek
            guard rtSequencer.timeline.hasTimeline else { return }
            let clamped = max(0.0, min(rtSequencer.timeline.totalBeats, cmd.beat))
            rtSequencer.playbackSessionId = cmd.sessionId
            rtSequencer.currentBeat = clamped
            rtSequencer.hasReachedEnd = false
            resetSequencerCursorsRealtime(toBeat: clamped)
            syncScorePedalRealtime()
        case 12: // sequencerUpdateConfig
            let handChanged = rtSequencer.handModeRaw != cmd.modeRaw
            let metroTurnedOn = !rtSequencer.metronomeEnabled && cmd.flag2
            let vocalTurnedOn = rtSequencer.vocalModeRaw == 0 && cmd.modeRaw2 != 0
            let vocalTurnedOff = rtSequencer.vocalModeRaw != 0 && cmd.modeRaw2 == 0

            rtSequencer.tempoScale = max(0.25, min(2.0, cmd.tempoScale))
            rtSequencer.handModeRaw = cmd.modeRaw
            rtSequencer.showPedal = cmd.flag
            rtSequencer.metronomeEnabled = cmd.flag2
            rtSequencer.vocalModeRaw = cmd.modeRaw2

            if handChanged && rtSequencer.isPlaying {
                releaseAllVoicesFastRealtime()
                solfege.stopRealtime()
                resetSequencerCursorsRealtime(toBeat: rtSequencer.currentBeat)
            } else {
                if metroTurnedOn {
                    rtSequencer.nextMetronomeIndex = lowerBoundMetronomesRealtime(beat: rtSequencer.currentBeat - PianoAudioEngine.beatEps)
                }
                if vocalTurnedOn {
                    rtSequencer.nextLeadIndex = lowerBoundLeadsRealtime(beat: rtSequencer.currentBeat - PianoAudioEngine.beatEps)
                }
                if vocalTurnedOff {
                    solfege.stopRealtime()
                }
            }
            syncScorePedalRealtime()
        case 13:
            rtSequencer.playbackSessionId = cmd.sessionId
            rtSequencer.practiceLoop = cmd.practiceLoop
            if let loop = cmd.practiceLoop {
                rtSequencer.isPlaying = cmd.flag
                rtSequencer.hasReachedEnd = false
                restartPracticeLoopRealtime(at: loop.lowerBound, overshoot: 0)
            }
        default:
            break
        }
    }

    private func fireSequencerEventsAtCurrentBeatRealtime(sliceStart: Int) {
        let timeline = rtSequencer.timeline
        let currentBeat = rtSequencer.currentBeat
        let bps = max(0.01, rtSequencer.effectiveBps)
        let eps = PianoAudioEngine.beatEps

        // 1. Sustain pedal transitions.
        if let pedals = timeline.pedals {
            while rtSequencer.nextPedalIndex < timeline.pedalCount {
                let ev = pedals[rtSequencer.nextPedalIndex]
                if ev.beat > currentBeat + eps { break }
                rtSequencer.nextPedalIndex += 1
                rtSequencer.scorePedalActive = ev.active
                syncScorePedalRealtime()
            }
        }

        // 2. Piano notes.
        if let notes = timeline.notes {
            while rtSequencer.nextNoteIndex < timeline.noteCount {
                let ev = notes[rtSequencer.nextNoteIndex]
                if ev.startBeat > currentBeat + eps { break }
                rtSequencer.nextNoteIndex += 1
                guard matchesHandModeRealtime(ev.handRaw) else { continue }
                let remaining = ev.durationBeats - (rtSequencer.practiceLoop == nil ? 0 : max(0, currentBeat - ev.startBeat))
                guard remaining > eps else { continue }
                let durSec = max(0.04, remaining / bps)
                triggerNoteOnRealtime(
                    midi: Int(ev.midi),
                    normVel: Double(ev.velocity),
                    durationSec: durSec,
                    detuneCents: Double(ev.detuneCents)
                )
            }
        }

        // 3. Vocal solfège lead melody (sample-accurate sub-slice trigger).
        if rtSequencer.vocalModeRaw != 0, let leads = timeline.leads {
            let useFixed = (rtSequencer.vocalModeRaw == 1)
            while rtSequencer.nextLeadIndex < timeline.leadCount {
                let ev = leads[rtSequencer.nextLeadIndex]
                if ev.startBeat > currentBeat + eps { break }
                rtSequencer.nextLeadIndex += 1
                guard matchesHandModeRealtime(ev.handRaw) else { continue }
                let remaining = ev.durationBeats - (rtSequencer.practiceLoop == nil ? 0 : max(0, currentBeat - ev.startBeat))
                guard remaining > eps else { continue }
                let durSec = max(0.06, remaining / bps)
                let sylIdx = useFixed ? Int(ev.fixedSyllableIndex) : Int(ev.movableSyllableIndex)
                solfege.triggerNoteRealtime(
                    midi: Int(ev.midi),
                    syllableIndex: sylIdx,
                    durationSec: durSec,
                    velocity: Double(ev.velocity)
                )
            }
        }

        // 4. Metronome clicks (wait-free SPSC with exact sub-slice delayFrames).
        if rtSequencer.metronomeEnabled, let metronomes = timeline.metronomes {
            let epoch = metronome.currentStopEpoch
            while rtSequencer.nextMetronomeIndex < timeline.metronomeCount {
                let ev = metronomes[rtSequencer.nextMetronomeIndex]
                if ev.beat > currentBeat + eps { break }
                rtSequencer.nextMetronomeIndex += 1
                metronome.triggerFromSequencer(
                    isAccent: ev.isAccent,
                    volume: 0.78,
                    delayFrames: sliceStart,
                    epoch: epoch
                )
            }
        }
    }

    private func nextSequencerEventBeatRealtime() -> Double {
        let timeline = rtSequencer.timeline
        var earliest = rtSequencer.practiceLoop?.upperBound ?? timeline.totalBeats

        if let pedals = timeline.pedals, rtSequencer.nextPedalIndex < timeline.pedalCount {
            let beat = pedals[rtSequencer.nextPedalIndex].beat
            if beat < earliest { earliest = beat }
        }
        if let notes = timeline.notes, rtSequencer.nextNoteIndex < timeline.noteCount {
            let beat = notes[rtSequencer.nextNoteIndex].startBeat
            if beat < earliest { earliest = beat }
        }
        if rtSequencer.vocalModeRaw != 0, let leads = timeline.leads, rtSequencer.nextLeadIndex < timeline.leadCount {
            let beat = leads[rtSequencer.nextLeadIndex].startBeat
            if beat < earliest { earliest = beat }
        }
        if rtSequencer.metronomeEnabled, let metronomes = timeline.metronomes, rtSequencer.nextMetronomeIndex < timeline.metronomeCount {
            let beat = metronomes[rtSequencer.nextMetronomeIndex].beat
            if beat < earliest { earliest = beat }
        }
        return earliest
    }

    private func restartPracticeLoopRealtime(at start: Double, overshoot: Double) {
        releaseAllVoicesFastRealtime(preserveHeldKeys: true)
        solfege.stopRealtime()
        rtSequencer.currentBeat = start + overshoot
        resetSequencerCursorsRealtime(toBeat: start)
        syncScorePedalRealtime()
    }

    private func finishSequencerRealtime() {
        rtSequencer.currentBeat = rtSequencer.timeline.totalBeats
        rtSequencer.isPlaying = false
        rtSequencer.hasReachedEnd = true
        rtSequencer.scorePedalActive = false
        syncScorePedalRealtime()
        solfege.stopRealtime()
    }

    private func resetSequencerCursorsRealtime(toBeat beat: Double) {
        let eps = PianoAudioEngine.beatEps
        // 从长音中间开始练习时，补奏仍按住的琴键及唱名，时值只取剩余部分。
        let lookback = rtSequencer.practiceLoop == nil ? 0 : rtSequencer.timeline.maxDuration
        rtSequencer.nextNoteIndex = lowerBoundNotesRealtime(beat: beat - lookback - eps)
        rtSequencer.nextLeadIndex = lowerBoundLeadsRealtime(beat: beat - lookback - eps)
        rtSequencer.nextMetronomeIndex = lowerBoundMetronomesRealtime(beat: beat - eps)

        var pedalIdx = 0
        var active = false
        if let pedals = rtSequencer.timeline.pedals {
            var high = rtSequencer.timeline.pedalCount
            while pedalIdx < high {
                let mid = (pedalIdx + high) >> 1
                if pedals[mid].beat <= beat + eps { pedalIdx = mid + 1 } else { high = mid }
            }
            if pedalIdx > 0 { active = pedals[pedalIdx - 1].active }
        }
        rtSequencer.nextPedalIndex = pedalIdx
        rtSequencer.scorePedalActive = active
    }

    @inline(__always)
    private func syncScorePedalRealtime() {
        let nextScorePedal = rtSequencer.isPlaying && rtSequencer.showPedal && rtSequencer.scorePedalActive
        let wasEffective = rtEffectivePedalDown
        rtScorePedalDown = nextScorePedal
        if wasEffective && !rtEffectivePedalDown {
            releaseSustainedVoicesRealtime()
        }
    }

    @inline(__always)
    private func matchesHandModeRealtime(_ handRaw: UInt8) -> Bool {
        switch rtSequencer.handModeRaw {
        case 0: return true
        case 1: return handRaw == 0
        case 2: return handRaw == 1
        default: return true
        }
    }

    private func lowerBoundNotesRealtime(beat: Double) -> Int {
        guard let notes = rtSequencer.timeline.notes else { return 0 }
        var low = 0
        var high = rtSequencer.timeline.noteCount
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

    private func lowerBoundLeadsRealtime(beat: Double) -> Int {
        guard let leads = rtSequencer.timeline.leads else { return 0 }
        var low = 0
        var high = rtSequencer.timeline.leadCount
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

    private func lowerBoundMetronomesRealtime(beat: Double) -> Int {
        guard let metronomes = rtSequencer.timeline.metronomes else { return 0 }
        var low = 0
        var high = rtSequencer.timeline.metronomeCount
        while low < high {
            let mid = (low + high) >> 1
            if metronomes[mid].beat < beat {
                low = mid + 1
            } else {
                high = mid
            }
        }
        return low
    }

    private func releaseSustainedVoicesRealtime() {
        let sampleRate = rtOutputSampleRate
        let releaseFactor = Float(exp(-1.0 / (PianoAudioEngine.damperReleaseTauSec * sampleRate)))
        for idx in 0..<PianoAudioEngine.maxVoices {
            if voices[idx].isActive && voices[idx].heldByPedal {
                voices[idx].heldByPedal = false
                voices[idx].isReleasing = true
                voices[idx].releaseDecayFactor = releaseFactor
            }
        }
    }

    private func releaseAllVoicesFastRealtime(preserveHeldKeys: Bool = false) {
        let sampleRate = rtOutputSampleRate
        let fastFactor = Float(exp(-1.0 / (PianoAudioEngine.stopAllReleaseTauSec * sampleRate)))
        for idx in 0..<PianoAudioEngine.maxVoices {
            if voices[idx].isActive {
                if preserveHeldKeys && !voices[idx].hasAutoRelease && !voices[idx].heldByPedal { continue }
                voices[idx].heldByPedal = false
                voices[idx].hasAutoRelease = false
                voices[idx].isReleasing = true
                voices[idx].releaseDecayFactor = fastFactor
            }
        }
    }

    private func triggerNoteOffRealtime(midi: Int) {
        let clampedMidi = max(0, min(127, midi))
        let sampleRate = rtOutputSampleRate
        let releaseTau = clampedMidi >= 84 ? 0.20 : PianoAudioEngine.damperReleaseTauSec
        let releaseFactor = Float(exp(-1.0 / (releaseTau * sampleRate)))

        for idx in 0..<PianoAudioEngine.maxVoices {
            guard voices[idx].isActive && voices[idx].midi == clampedMidi else { continue }
            if voices[idx].isReleasing { continue }
            voices[idx].hasAutoRelease = false
            if rtEffectivePedalDown {
                voices[idx].heldByPedal = true
            } else {
                voices[idx].isReleasing = true
                voices[idx].releaseDecayFactor = releaseFactor
            }
        }
    }

    private func triggerNoteOnRealtime(midi: Int, normVel: Double, durationSec: Double?, detuneCents: Double) {
        let clampedMidi = max(0, min(127, midi))
        let vel = max(0.03, min(1.0, normVel))
        let validDetune = detuneCents.isFinite ? max(-2400.0, min(2400.0, detuneCents)) : 0.0
        let sampleRate = rtOutputSampleRate
        let nowFrame = rtRenderSampleClock

        // 在新音起奏的采样点，从旧音当前的音量开始线性淡出，保留不同微调音高的声部。
        var fadingIndex = -1
        for idx in 0..<PianoAudioEngine.maxVoices {
            guard voices[idx].isActive, !voices[idx].isReleasing,
                  voices[idx].midi == clampedMidi, voices[idx].detuneCents == validDetune else { continue }
            if voices[idx].attackEnv == 0 {
                // 同一采样点收到的重复触发只起奏一次。
                voices[idx].isActive = false
                continue
            }
            fadingIndex = idx
            voices[idx].heldByPedal = false
            voices[idx].hasAutoRelease = false
            voices[idx].isReleasing = true
            voices[idx].attackStep = 0
            voices[idx].releaseDecayFactor = 1
            voices[idx].restrikeStep = 1 / Float(PianoAudioEngine.restrikeFadeSec * sampleRate)
        }

        let slotIndex = allocateVoiceSlotRealtime(preserving: fadingIndex)
        rtVoiceSequence &+= 1

        let pan = PianoAudioEngine.midiToPan(clampedMidi)
        let panAngle = (pan + 1.0) * (Double.pi * 0.25)
        let panL = Float(cos(panAngle))
        let panR = Float(sin(panAngle))

        var hasAuto = false
        var autoFrame: Int64 = 0
        if let durationSec, durationSec.isFinite, durationSec > 0.0 {
            hasAuto = true
            let durSamples = max(Int64(64), Int64(durationSec * sampleRate))
            autoFrame = nowFrame + durSamples
        }

        // Velocity-driven low-pass tone warmth (soft notes slightly warmer, loud notes open).
        let cutoffHz = 1200.0 + pow(vel, 1.3) * 14_500.0
        let omega = 2.0 * Double.pi * min(cutoffHz, sampleRate * 0.44) / sampleRate
        let filterAlpha = Float(max(0.05, min(1.0, omega / (omega + 1.0))))

        if let bestSampleIdx = findNearestSampleIndexRealtime(targetMidi: clampedMidi) {
            let sample = rtSampleSlots[bestSampleIdx]
            let semitoneDiff = Double(clampedMidi - sample.midi) + validDetune / 100.0
            let readInc = pow(2.0, semitoneDiff / 12.0) * (sample.sampleRate / sampleRate)
            let gain = Float(pow(vel, 1.42) * 0.62)
            let attackStep = Float(1.0 / max(1.0, PianoAudioEngine.sampleAttackSec * sampleRate))

            var voice = PianoVoice()
            voice.isActive = true
            voice.isSample = true
            voice.midi = clampedMidi
            voice.detuneCents = validDetune
            voice.voiceOrder = rtVoiceSequence
            voice.hasAutoRelease = hasAuto
            voice.autoReleaseFrame = autoFrame
            voice.sampleSlotIndex = bestSampleIdx
            voice.readPosition = 0.0
            voice.readIncrement = readInc
            voice.gain = gain
            voice.attackEnv = 0.0
            voice.attackStep = attackStep
            voice.releaseEnv = 1.0
            voice.panLeft = panL
            voice.panRight = panR
            voice.filterAlpha = filterAlpha
            voices[slotIndex] = voice
        } else {
            // Instant multi-harmonic piano synth fallback with string inharmonicity & hammer transient.
            let freq = 440.0 * pow(2.0, (Double(clampedMidi - 69) + validDetune / 100.0) / 12.0)
            let inharm = PianoAudioEngine.midiToInharmonicity(clampedMidi)
            let baseDecaySec = PianoAudioEngine.midiToDecaySeconds(clampedMidi)
            let brightness = Float(0.35 + 0.65 * vel)
            let gain = Float(pow(vel, 1.48) * 0.25)
            let attackStep = Float(1.0 / max(1.0, PianoAudioEngine.synthAttackSec * sampleRate))

            func partialInc(_ harmonic: Double) -> Double {
                let stretched = freq * harmonic * sqrt(1.0 + inharm * harmonic * harmonic)
                if stretched >= sampleRate * 0.45 { return 0.0 }
                return 2.0 * Double.pi * stretched / sampleRate
            }

            func partialDecay(_ mult: Double) -> Float {
                Float(exp(-1.0 / max(0.05, baseDecaySec * mult * sampleRate)))
            }

            var voice = PianoVoice()
            voice.isActive = true
            voice.isSample = false
            voice.midi = clampedMidi
            voice.detuneCents = validDetune
            voice.voiceOrder = rtVoiceSequence
            voice.hasAutoRelease = hasAuto
            voice.autoReleaseFrame = autoFrame
            voice.gain = gain
            voice.attackEnv = 0.0
            voice.attackStep = attackStep
            voice.releaseEnv = 1.0
            voice.panLeft = panL
            voice.panRight = panR
            voice.filterAlpha = filterAlpha
            voice.inc1 = partialInc(1.0)
            voice.inc2 = partialInc(2.0)
            voice.inc3 = partialInc(3.0)
            voice.inc4 = partialInc(4.0)
            voice.inc6 = partialInc(6.0)
            voice.env1 = 1.0
            voice.env2 = 0.42 * brightness
            voice.env3 = 0.21 * brightness
            voice.env4 = 0.11 * brightness * brightness
            voice.env6 = 0.045 * brightness * brightness
            voice.decay1 = partialDecay(1.0)
            voice.decay2 = partialDecay(0.78)
            voice.decay3 = partialDecay(0.58)
            voice.decay4 = partialDecay(0.42)
            voice.decay6 = partialDecay(0.28)
            voice.hammerFramesRemaining = max(16, Int(0.004 * sampleRate))
            voice.hammerGain = Float(0.14 * vel)
            voice.hammerNoiseSeed = UInt32(truncatingIfNeeded: (rtVoiceSequence &* 2654435761) ^ UInt64(clampedMidi + 17))
            voices[slotIndex] = voice
        }
    }

    // MARK: - Voice Synthesis Kernels

    private func renderSampleVoice(
        voice: inout PianoVoice,
        leftOut: UnsafeMutablePointer<Float>,
        rightOut: UnsafeMutablePointer<Float>?,
        frameCount: Int,
        masterGain: Float
    ) {
        let sample = rtSampleSlots[voice.sampleSlotIndex]
        guard sample.isLoaded,
              let srcLeft = sample.left,
              let srcRight = sample.right,
              sample.frameCount > 4
        else {
            voice.isActive = false
            return
        }

        let maxIndex = sample.frameCount - 2
        let fadeStart = Double(max(0, sample.frameCount - 2048))
        let fadeSpan = Double(max(1, sample.frameCount - Int(fadeStart)))
        let voiceGain = voice.gain * masterGain
        let alpha = voice.filterAlpha
        let oneMinusAlpha = 1.0 - alpha

        var pos = voice.readPosition
        let inc = voice.readIncrement
        var attackEnv = voice.attackEnv
        let attackStep = voice.attackStep
        var relEnv = voice.releaseEnv
        let relDecay = voice.releaseDecayFactor
        let isReleasing = voice.isReleasing
        let panL = voice.panLeft
        let panR = voice.panRight
        var fL = voice.filterStateL
        var fR = voice.filterStateR
        let stereoSample = sample.isStereo
        let useLinearBase = abs(inc - 1.0) < 1e-4

        for frame in 0..<frameCount {
            let idx = Int(pos)
            if idx >= maxIndex {
                voice.isActive = false
                break
            }

            if attackEnv < 1.0 {
                attackEnv = min(1.0, attackEnv + attackStep)
            }
            if isReleasing {
                relEnv = relEnv * relDecay - voice.restrikeStep
                if relEnv < 0.001 {
                    voice.isActive = false
                    break
                }
            }

            var endFade: Float = 1.0
            if pos > fadeStart {
                endFade = Float(max(0.0, 1.0 - (pos - fadeStart) / fadeSpan))
            }

            let frac = Float(pos - Double(idx))
            let idx2 = idx + 1
            let rawL: Float
            let rawR: Float
            if useLinearBase || relEnv < 0.12 {
                let y1L = srcLeft[idx]
                rawL = y1L + (srcLeft[idx2] - y1L) * frac
                if stereoSample {
                    let y1R = srcRight[idx]
                    rawR = y1R + (srcRight[idx2] - y1R) * frac
                } else {
                    rawR = rawL
                }
            } else {
                let idx0 = idx > 0 ? idx - 1 : 0
                let idx3 = idx + 2 < sample.frameCount ? idx + 2 : sample.frameCount - 1
                rawL = PianoAudioEngine.hermite4(
                    y0: srcLeft[idx0],
                    y1: srcLeft[idx],
                    y2: srcLeft[idx2],
                    y3: srcLeft[idx3],
                    frac: frac
                )
                if stereoSample {
                    rawR = PianoAudioEngine.hermite4(
                        y0: srcRight[idx0],
                        y1: srcRight[idx],
                        y2: srcRight[idx2],
                        y3: srcRight[idx3],
                        frac: frac
                    )
                } else {
                    rawR = rawL
                }
            }

            // One-pole velocity tone warmth filter.
            fL = alpha * rawL + oneMinusAlpha * fL
            fR = alpha * rawR + oneMinusAlpha * fR

            let envGain = voiceGain * attackEnv * relEnv * endFade
            if let rightOut {
                if stereoSample {
                    // Preserve natural stereo recording width while shifting key panorama subtly.
                    leftOut[frame] += (fL * 0.72 + fR * 0.28) * panL * 1.414 * envGain
                    rightOut[frame] += (fR * 0.72 + fL * 0.28) * panR * 1.414 * envGain
                } else {
                    leftOut[frame] += fL * panL * envGain
                    rightOut[frame] += fL * panR * envGain
                }
            } else {
                leftOut[frame] += (fL + fR) * 0.5 * envGain
            }

            pos += inc
        }

        voice.readPosition = pos
        voice.attackEnv = attackEnv
        voice.releaseEnv = relEnv
        voice.filterStateL = fL
        voice.filterStateR = fR
    }

    private func renderSynthVoice(
        voice: inout PianoVoice,
        leftOut: UnsafeMutablePointer<Float>,
        rightOut: UnsafeMutablePointer<Float>?,
        frameCount: Int,
        masterGain: Float
    ) {
        let twoPi = 2.0 * Double.pi
        let voiceGain = voice.gain * masterGain
        let panL = voice.panLeft
        let panR = voice.panRight
        var attackEnv = voice.attackEnv
        let attackStep = voice.attackStep
        var relEnv = voice.releaseEnv
        let relDecay = voice.releaseDecayFactor
        let isReleasing = voice.isReleasing

        var p1 = voice.phase1
        var p2 = voice.phase2
        var p3 = voice.phase3
        var p4 = voice.phase4
        var p6 = voice.phase6
        let i1 = voice.inc1
        let i2 = voice.inc2
        let i3 = voice.inc3
        let i4 = voice.inc4
        let i6 = voice.inc6
        var e1 = voice.env1
        var e2 = voice.env2
        var e3 = voice.env3
        var e4 = voice.env4
        var e6 = voice.env6
        let d1 = voice.decay1
        let d2 = voice.decay2
        let d3 = voice.decay3
        let d4 = voice.decay4
        let d6 = voice.decay6
        var hammerRemain = voice.hammerFramesRemaining
        let hammerGain = voice.hammerGain
        var hammerSeed = voice.hammerNoiseSeed

        for frame in 0..<frameCount {
            if attackEnv < 1.0 {
                attackEnv = min(1.0, attackEnv + attackStep)
            }
            if isReleasing {
                relEnv = relEnv * relDecay - voice.restrikeStep
                if relEnv < 0.001 {
                    voice.isActive = false
                    break
                }
            }
            if e1 < 0.0003 {
                voice.isActive = false
                break
            }

            var sum: Float = Float(sin(p1)) * e1
            p1 += i1
            if p1 >= twoPi { p1 -= twoPi }
            e1 *= d1

            if i2 > 0.0 {
                sum += Float(sin(p2)) * e2
                p2 += i2
                if p2 >= twoPi { p2 -= twoPi }
                e2 *= d2
            }
            if i3 > 0.0 {
                sum += Float(sin(p3)) * e3
                p3 += i3
                if p3 >= twoPi { p3 -= twoPi }
                e3 *= d3
            }
            if i4 > 0.0 {
                sum += Float(sin(p4)) * e4
                p4 += i4
                if p4 >= twoPi { p4 -= twoPi }
                e4 *= d4
            }
            if i6 > 0.0 {
                sum += Float(sin(p6)) * e6
                p6 += i6
                if p6 >= twoPi { p6 -= twoPi }
                e6 *= d6
            }

            // Subtle felt hammer impact transient during first ~4ms.
            if hammerRemain > 0 {
                hammerSeed = hammerSeed &* 1664525 &+ 1013904223
                let white = (Float(hammerSeed) / Float(UInt32.max)) * 2.0 - 1.0
                let hammerEnv = Float(hammerRemain) / 180.0
                sum += white * min(1.0, hammerEnv) * hammerGain
                hammerRemain -= 1
            }

            let out = sum * voiceGain * attackEnv * relEnv
            if let rightOut {
                leftOut[frame] += out * panL
                rightOut[frame] += out * panR
            } else {
                leftOut[frame] += out
            }
        }

        voice.attackEnv = attackEnv
        voice.releaseEnv = relEnv
        voice.phase1 = p1
        voice.phase2 = p2
        voice.phase3 = p3
        voice.phase4 = p4
        voice.phase6 = p6
        voice.env1 = e1
        voice.env2 = e2
        voice.env3 = e3
        voice.env4 = e4
        voice.env6 = e6
        voice.hammerFramesRemaining = hammerRemain
        voice.hammerNoiseSeed = hammerSeed
    }

    // MARK: - Voice Allocation & Sample Lookup (RT Thread Exclusive)

    private func allocateVoiceSlotRealtime(preserving fadingIndex: Int) -> Int {
        for idx in 0..<PianoAudioEngine.maxVoices {
            if !voices[idx].isActive {
                return idx
            }
        }

        // Prefer stealing the quietest releasing voice first.
        var bestReleasingIdx = -1
        var lowestReleaseEnv: Float = 2.0
        for idx in 0..<PianoAudioEngine.maxVoices {
            if idx != fadingIndex && voices[idx].isReleasing && voices[idx].releaseEnv < lowestReleaseEnv {
                lowestReleaseEnv = voices[idx].releaseEnv
                bestReleasingIdx = idx
            }
        }
        if bestReleasingIdx >= 0 {
            return bestReleasingIdx
        }

        // 声部已满时优先回收踏板留下的旧音，避免刚开始淡出的同键声部被立刻覆盖。
        var oldestIdx = fadingIndex == 0 ? 1 : 0
        for idx in 1..<PianoAudioEngine.maxVoices where idx != fadingIndex {
            if voices[idx].heldByPedal != voices[oldestIdx].heldByPedal {
                if voices[idx].heldByPedal { oldestIdx = idx }
            } else if voices[idx].voiceOrder < voices[oldestIdx].voiceOrder {
                oldestIdx = idx
            }
        }
        return oldestIdx
    }

    private func findNearestSampleIndexRealtime(targetMidi: Int) -> Int? {
        let count = PianoAudioEngine.loadPrioritySamples.count
        var bestIdx = -1
        var bestDist = PianoAudioEngine.maxSamplePitchShiftSemitones + 1

        for idx in 0..<count {
            let slot = rtSampleSlots[idx]
            guard slot.isLoaded else { continue }
            let dist = abs(slot.midi - targetMidi)
            if dist < bestDist {
                bestDist = dist
                bestIdx = idx
                if dist == 0 { break }
            }
        }
        return bestIdx >= 0 ? bestIdx : nil
    }

    // MARK: - Parallel Background Salamander MP3 Decoder

    private func startSampleLoadingIfNeeded() {
        let shouldStart = lifecycleLock.withLock { () -> Bool in
            if sampleLoadingStarted { return false }
            sampleLoadingStarted = true
            return true
        }
        guard shouldStart else { return }

        guard let nativeDataURL = Bundle.main.url(forResource: "NativeData", withExtension: nil) else {
            return
        }
        let salamanderDir = nativeDataURL.appendingPathComponent("audio/salamander", isDirectory: true)
        guard FileManager.default.fileExists(atPath: salamanderDir.path) else {
            return
        }

        updateEngineMode("loading")

        let samplesToLoad = PianoAudioEngine.loadPrioritySamples
        let decodeQueue = DispatchQueue(
            label: "com.ypw.pianovis.salamander.decode",
            qos: .userInitiated,
            attributes: .concurrent
        )
        let concurrencyGate = DispatchSemaphore(value: 4)
        let group = DispatchGroup()
        let countLock = AudioUnfairLock()
        var decodedCount = 0
        var promotedToSalamander = false

        for (slotIndex, item) in samplesToLoad.enumerated() {
            let fileURL = salamanderDir.appendingPathComponent("\(item.name).mp3")
            guard FileManager.default.fileExists(atPath: fileURL.path) else { continue }

            group.enter()
            decodeQueue.async { [weak self] in
                concurrencyGate.wait()
                defer {
                    concurrencyGate.signal()
                    group.leave()
                }
                guard let self else { return }
                guard let decoded = PianoAudioEngine.decodeMP3(url: fileURL, midi: item.midi) else {
                    return
                }

                // Retain decoded sample off the render thread and publish raw pointers lock-free.
                self.sampleRetentionLock.withLock {
                    self.retainedSamples.append(decoded)
                }
                let slot = SampleSlot(
                    isLoaded: true,
                    midi: decoded.midi,
                    sampleRate: decoded.sampleRate,
                    frameCount: decoded.frameCount,
                    isStereo: decoded.isStereo,
                    left: UnsafePointer(decoded.left),
                    right: UnsafePointer(decoded.right)
                )
                self.sampleInstallRing.enqueue(
                    SampleInstallCommand(slotIndex: slotIndex, slot: slot)
                )

                let shouldPromote = countLock.withLock { () -> Bool in
                    decodedCount += 1
                    if !promotedToSalamander && decodedCount >= PianoAudioEngine.coreSamplesReadyThreshold {
                        promotedToSalamander = true
                        return true
                    }
                    return false
                }
                if shouldPromote {
                    self.updateEngineMode("salamander")
                }
            }
        }

        group.notify(queue: DispatchQueue.global(qos: .utility)) { [weak self] in
            guard let self else { return }
            let finalCount = countLock.withLock { decodedCount }
            if finalCount > 0 {
                self.updateEngineMode("salamander")
            } else {
                self.updateEngineMode("synth")
            }
        }
    }

    private func updateEngineMode(_ mode: String) {
        DispatchQueue.main.async { [weak self] in
            guard let self else { return }
            if self.engineMode != mode {
                self.engineMode = mode
            }
        }
    }

    private static func decodeMP3(url: URL, midi: Int) -> DecodedSample? {
        guard let audioFile = try? AVAudioFile(forReading: url) else {
            return nil
        }

        let format = audioFile.processingFormat
        let channelCount = Int(format.channelCount)
        let sampleRate = format.sampleRate
        guard channelCount >= 1, sampleRate > 8_000 else { return nil }

        let estimatedFrames = max(4096, Int(audioFile.length))
        var leftSamples: [Float] = []
        leftSamples.reserveCapacity(estimatedFrames)
        var rightSamples: [Float]? = channelCount >= 2 ? [] : nil
        rightSamples?.reserveCapacity(estimatedFrames)

        let chunkCapacity: AVAudioFrameCount = 32_768
        guard let pcmBuffer = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: chunkCapacity) else {
            return nil
        }

        while true {
            pcmBuffer.frameLength = 0
            do {
                try audioFile.read(into: pcmBuffer, frameCount: chunkCapacity)
            } catch {
                break
            }
            let framesRead = Int(pcmBuffer.frameLength)
            if framesRead == 0 {
                break
            }
            guard let channelData = pcmBuffer.floatChannelData else {
                break
            }
            let ch0 = channelData[0]
            for idx in 0..<framesRead {
                leftSamples.append(ch0[idx])
            }
            if channelCount >= 2 {
                let ch1 = channelData[1]
                for idx in 0..<framesRead {
                    rightSamples?.append(ch1[idx])
                }
            }
        }

        guard leftSamples.count > 64 else { return nil }

        // Trim MP3 encoder leading silence (typically 25-50ms) for razor-sharp key response.
        let maxTrimFrames = min(leftSamples.count - 64, Int(sampleRate * 0.065))
        let silenceThreshold: Float = 0.00045
        var firstAudibleIndex = 0
        for idx in 0..<maxTrimFrames {
            let ampL = abs(leftSamples[idx])
            let ampR = rightSamples != nil ? abs(rightSamples![idx]) : 0.0
            if ampL >= silenceThreshold || ampR >= silenceThreshold {
                firstAudibleIndex = idx
                break
            }
        }

        let trimStart = max(0, firstAudibleIndex - 16)
        if trimStart > 0 {
            leftSamples.removeFirst(trimStart)
            rightSamples?.removeFirst(trimStart)
        }

        return DecodedSample(
            midi: midi,
            sampleRate: sampleRate,
            leftData: leftSamples,
            rightData: rightSamples
        )
    }

    // MARK: - Piano Physics & Math Helpers

    private static func normalizeVelocity(_ velocity: Double) -> Double {
        guard velocity.isFinite else { return 0.72 }
        let scaled = velocity > 1.0 ? (velocity / 127.0) : velocity
        return max(0.03, min(1.0, scaled))
    }

    private static func midiToPan(_ midi: Int) -> Double {
        let norm = Double(midi - minPianoMidi) / Double(maxPianoMidi - minPianoMidi)
        return max(-0.55, min(0.55, norm * 1.1 - 0.55))
    }

    private static func midiToDecaySeconds(_ midi: Int) -> Double {
        let norm = max(0.0, min(1.0, Double(midi - minPianoMidi) / Double(maxPianoMidi - minPianoMidi)))
        return 5.1 * pow(0.8 / 5.1, pow(norm, 0.9))
    }

    private static func midiToInharmonicity(_ midi: Int) -> Double {
        let norm = max(0.0, min(1.0, Double(midi - minPianoMidi) / Double(maxPianoMidi - minPianoMidi)))
        return 0.0001 + 0.0014 * pow(norm, 2.1)
    }

    private static func hermite4(y0: Float, y1: Float, y2: Float, y3: Float, frac: Float) -> Float {
        let c0 = y1
        let c1 = 0.5 * (y2 - y0)
        let c2 = y0 - 2.5 * y1 + 2.0 * y2 - 0.5 * y3
        let c3 = 0.5 * (y3 - y0) + 1.5 * (y1 - y2)
        return ((c3 * frac + c2) * frac + c1) * frac + c0
    }

    private static func softClip(_ x: Float) -> Float {
        if x > 0.85 {
            return 0.85 + 0.15 * tanh((x - 0.85) / 0.15)
        } else if x < -0.85 {
            return -0.85 + 0.15 * tanh((x + 0.85) / 0.15)
        }
        return x
    }
}
