import AVFoundation
import Combine
import Foundation

/// Low-latency 100% native iOS 64-voice polyphonic piano, metronome, and solfège audio engine.
/// Built on `AVAudioEngine` + `AVAudioSourceNode` + `AVAudioUnitReverb` with zero allocations
/// inside real-time audio render callbacks.
final class PianoAudioEngine: ObservableObject, @unchecked Sendable {
    static let shared = PianoAudioEngine()

    @Published private(set) var engineMode: String = "synth"
    var onAudioInterruption: ((Bool) -> Void)?

    // MARK: - Constants

    private static let maxVoices = 64
    private static let minPianoMidi = 21
    private static let maxPianoMidi = 108
    private static let maxSamplePitchShiftSemitones = 9
    private static let coreSamplesReadyThreshold = 10
    private static let damperReleaseTauSec: Double = 0.14
    private static let fastStealReleaseTauSec: Double = 0.012
    private static let stopAllReleaseTauSec: Double = 0.014
    private static let sampleAttackSec: Double = 0.0018
    private static let synthAttackSec: Double = 0.0022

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
        var sampleRate: Double = 44_100.0
        var frameCount: Int = 0
        var isStereo: Bool = false
        var left: UnsafePointer<Float>? = nil
        var right: UnsafePointer<Float>? = nil
    }

    // MARK: - Real-Time Voice Struct (Pure Value Type, Zero Heap Allocations)

    private struct PianoVoice {
        var isActive: Bool = false
        var isSample: Bool = false
        var midi: Int = 60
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

    // MARK: - Engine & DSP State

    private let engineQueue = DispatchQueue(
        label: "com.ypw.pianovis.audioengine",
        qos: .userInitiated
    )
    private let renderLock = AudioUnfairLock()

    private var audioEngine: AVAudioEngine?
    private var pianoVocalSourceNode: AVAudioSourceNode?
    private var metronomeSourceNode: AVAudioSourceNode?
    private var reverbNode: AVAudioUnitReverb?
    private var configObserverToken: NSObjectProtocol?

    private let metronome = MetronomeEngine()
    private let solfege = SolfegeVoiceEngine()

    private let voices: UnsafeMutablePointer<PianoVoice>
    private let sampleSlots: UnsafeMutablePointer<SampleSlot>
    private var retainedSamples: [DecodedSample] = []

    private var outputSampleRate: Double = 44_100.0
    private var renderSampleClock: Int64 = 0
    private var voiceSequence: UInt64 = 0
    private var masterVolume: Float = 0.85
    private var manualPedalDown: Bool = false
    private var scorePedalDown: Bool = false
    private var effectivePedalDownLocked: Bool { manualPedalDown || scorePedalDown }

    private var isEngineRunning: Bool = false
    private var isEngineStarting: Bool = false
    private var isSuspendedForBackground: Bool = false
    private var sampleLoadingStarted: Bool = false

    // MARK: - Init / Deinit

    private init() {
        voices = UnsafeMutablePointer<PianoVoice>.allocate(capacity: PianoAudioEngine.maxVoices)
        for idx in 0..<PianoAudioEngine.maxVoices {
            voices.advanced(by: idx).initialize(to: PianoVoice())
        }

        let totalSlots = PianoAudioEngine.loadPrioritySamples.count
        sampleSlots = UnsafeMutablePointer<SampleSlot>.allocate(capacity: totalSlots)
        for idx in 0..<totalSlots {
            sampleSlots.advanced(by: idx).initialize(to: SampleSlot())
        }

        wireSessionCallbacks()
    }

    deinit {
        if let token = configObserverToken {
            NotificationCenter.default.removeObserver(token)
        }
        voices.deinitialize(count: PianoAudioEngine.maxVoices)
        voices.deallocate()
        sampleSlots.deinitialize(count: PianoAudioEngine.loadPrioritySamples.count)
        sampleSlots.deallocate()
    }

    // MARK: - Public Shared Contract

    func startIfNeeded() {
        startSampleLoadingIfNeeded()
        solfege.loadVoiceBankIfNeeded()

        let alreadyActive = renderLock.withLock { () -> Bool in
            isSuspendedForBackground = false
            return isEngineRunning || isEngineStarting
        }
        if alreadyActive {
            return
        }

        renderLock.withLock {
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
        renderLock.withLock {
            isSuspendedForBackground = true
            isEngineRunning = false
            isEngineStarting = false
            scorePedalDown = false
            manualPedalDown = false
            for idx in 0..<PianoAudioEngine.maxVoices {
                if voices[idx].isActive {
                    voices[idx].isActive = false
                    voices[idx].heldByPedal = false
                    voices[idx].hasAutoRelease = false
                    voices[idx].isReleasing = false
                }
            }
        }
        metronome.stopAll()
        solfege.stop()

        engineQueue.async { [weak self] in
            guard let self else { return }
            let shouldSuspend = self.renderLock.withLock { self.isSuspendedForBackground }
            guard shouldSuspend else { return }
            self.pauseEngineOnQueue()
            AudioSessionManager.shared.deactivate()
        }
    }

    /// Pauses audio rendering while paused in the background without deactivating the
    /// audio session, keeping PianoVis visible in Control Center for instant resume.
    func pauseEngineForIdleBackground() {
        renderLock.withLock {
            isSuspendedForBackground = true
            isEngineRunning = false
            isEngineStarting = false
            scorePedalDown = false
            manualPedalDown = false
            for idx in 0..<PianoAudioEngine.maxVoices {
                if voices[idx].isActive {
                    voices[idx].isActive = false
                    voices[idx].heldByPedal = false
                    voices[idx].hasAutoRelease = false
                    voices[idx].isReleasing = false
                }
            }
        }
        metronome.stopAll()
        solfege.stop()

        engineQueue.async { [weak self] in
            guard let self else { return }
            let shouldPause = self.renderLock.withLock { self.isSuspendedForBackground }
            guard shouldPause else { return }
            self.pauseEngineOnQueue()
        }
    }

    func setVolume(_ volume: Double) {
        let clamped = Float(max(0.0, min(1.0, volume.isFinite ? volume : 0.85)))
        renderLock.withLock {
            masterVolume = clamped
        }
    }

    func setSustainPedal(_ active: Bool) {
        setScorePedal(active)
    }

    func setScorePedal(_ active: Bool) {
        renderLock.withLock {
            let wasEffective = effectivePedalDownLocked
            scorePedalDown = active
            if wasEffective && !effectivePedalDownLocked {
                releaseSustainedVoicesLocked()
            }
        }
    }

    func setManualPedal(_ active: Bool) {
        renderLock.withLock {
            guard manualPedalDown != active else { return }
            let wasEffective = effectivePedalDownLocked
            manualPedalDown = active
            if wasEffective && !effectivePedalDownLocked {
                releaseSustainedVoicesLocked()
            }
        }
    }

    private func releaseSustainedVoicesLocked() {
        let sampleRate = outputSampleRate
        let releaseFactor = Float(exp(-1.0 / (PianoAudioEngine.damperReleaseTauSec * sampleRate)))
        for idx in 0..<PianoAudioEngine.maxVoices {
            if voices[idx].isActive && voices[idx].heldByPedal {
                voices[idx].heldByPedal = false
                voices[idx].isReleasing = true
                voices[idx].releaseDecayFactor = releaseFactor
            }
        }
    }

    func noteOn(midi: Int, velocity: Double, durationSec: Double? = nil, detuneCents: Double = 0) {
        if !renderLock.withLock(body: { isEngineRunning || isEngineStarting }) {
            startIfNeeded()
        }

        let clampedMidi = max(0, min(127, midi))
        let normVel = PianoAudioEngine.normalizeVelocity(velocity)
        let validDetune = detuneCents.isFinite ? max(-2400.0, min(2400.0, detuneCents)) : 0.0

        renderLock.withLock {
            let sampleRate = outputSampleRate
            let nowFrame = renderSampleClock

            // Gently damp any existing sounding voice of the exact same MIDI pitch to prevent phase mud.
            let repeatReleaseFactor = Float(exp(-1.0 / (0.024 * sampleRate)))
            for idx in 0..<PianoAudioEngine.maxVoices {
                if voices[idx].isActive && voices[idx].midi == clampedMidi && !voices[idx].isReleasing {
                    voices[idx].heldByPedal = false
                    voices[idx].isReleasing = true
                    voices[idx].hasAutoRelease = false
                    voices[idx].releaseDecayFactor = repeatReleaseFactor
                }
            }

            let slotIndex = allocateVoiceSlotLocked()
            voiceSequence &+= 1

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
            let cutoffHz = 1200.0 + pow(normVel, 1.3) * 14_500.0
            let omega = 2.0 * Double.pi * min(cutoffHz, sampleRate * 0.44) / sampleRate
            let filterAlpha = Float(max(0.05, min(1.0, omega / (omega + 1.0))))

            if let bestSampleIdx = findNearestSampleIndexLocked(targetMidi: clampedMidi) {
                let sample = sampleSlots[bestSampleIdx]
                let semitoneDiff = Double(clampedMidi - sample.midi) + validDetune / 100.0
                let readInc = pow(2.0, semitoneDiff / 12.0) * (sample.sampleRate / sampleRate)
                let gain = Float(pow(normVel, 1.42) * 0.62)
                let attackStep = Float(1.0 / max(1.0, PianoAudioEngine.sampleAttackSec * sampleRate))

                var voice = PianoVoice()
                voice.isActive = true
                voice.isSample = true
                voice.midi = clampedMidi
                voice.voiceOrder = voiceSequence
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
                let brightness = Float(0.35 + 0.65 * normVel)
                let gain = Float(pow(normVel, 1.48) * 0.25)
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
                voice.voiceOrder = voiceSequence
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
                voice.hammerGain = Float(0.14 * normVel)
                voice.hammerNoiseSeed = UInt32(truncatingIfNeeded: (voiceSequence &* 2654435761) ^ UInt64(clampedMidi + 17))
                voices[slotIndex] = voice
            }
        }
    }

    func noteOff(midi: Int) {
        let clampedMidi = max(0, min(127, midi))
        renderLock.withLock {
            let sampleRate = outputSampleRate
            let releaseTau = clampedMidi >= 84 ? 0.20 : PianoAudioEngine.damperReleaseTauSec
            let releaseFactor = Float(exp(-1.0 / (releaseTau * sampleRate)))

            for idx in 0..<PianoAudioEngine.maxVoices {
                guard voices[idx].isActive && voices[idx].midi == clampedMidi else { continue }
                if voices[idx].isReleasing { continue }
                voices[idx].hasAutoRelease = false
                if effectivePedalDownLocked {
                    voices[idx].heldByPedal = true
                } else {
                    voices[idx].isReleasing = true
                    voices[idx].releaseDecayFactor = releaseFactor
                }
            }
        }
    }

    func stopAll() {
        renderLock.withLock {
            scorePedalDown = false
            let sampleRate = outputSampleRate
            let fastFactor = Float(exp(-1.0 / (PianoAudioEngine.stopAllReleaseTauSec * sampleRate)))
            for idx in 0..<PianoAudioEngine.maxVoices {
                if voices[idx].isActive {
                    voices[idx].heldByPedal = false
                    voices[idx].hasAutoRelease = false
                    voices[idx].isReleasing = true
                    voices[idx].releaseDecayFactor = fastFactor
                }
            }
        }
        metronome.stopAll()
        solfege.stop()
    }

    func playMetronomeClick(isAccent: Bool) {
        if !renderLock.withLock(body: { isEngineRunning || isEngineStarting }) {
            startIfNeeded()
        }
        metronome.trigger(isAccent: isAccent, volume: 0.78)
    }

    func setVocalSolfege(mode: VocalSolfegeMode, volume: Double) {
        solfege.setVocalSolfege(mode: mode, volume: volume)
    }

    func singSolfegeNote(midi: Int, syllable: String, durationSec: Double, velocity: Double) {
        if !renderLock.withLock(body: { isEngineRunning || isEngineStarting }) {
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
        let suspended = renderLock.withLock { isSuspendedForBackground }
        if suspended {
            renderLock.withLock {
                isEngineRunning = false
                isEngineStarting = false
            }
            return
        }

        guard sessionActivated else {
            renderLock.withLock {
                isEngineStarting = false
            }
            return
        }

        let validRate = hardwareSampleRate > 8_000 ? hardwareSampleRate : 44_100.0
        if audioEngine == nil {
            buildEngineGraphOnQueue(sampleRate: validRate)
        } else if abs(renderLock.withLock(body: { outputSampleRate }) - validRate) > 1.0 {
            rebuildEngineOnQueue(hardwareSampleRate: validRate)
            return
        }

        guard let engine = audioEngine else {
            renderLock.withLock { isEngineStarting = false }
            return
        }

        if !engine.isRunning {
            engine.prepare()
            do {
                try engine.start()
                renderLock.withLock {
                    isEngineRunning = true
                    isEngineStarting = false
                }
            } catch {
                // Retry once after rebuilding graph cleanly.
                rebuildEngineOnQueue(hardwareSampleRate: validRate)
            }
        } else {
            renderLock.withLock {
                isEngineRunning = true
                isEngineStarting = false
            }
        }
    }

    private func pauseEngineOnQueue() {
        audioEngine?.pause()
        renderLock.withLock {
            isEngineRunning = false
            isEngineStarting = false
        }
    }

    private func reconcileEngineAfterRouteChange(sampleRate: Double) {
        let engineOutputRate = audioEngine?.outputNode.outputFormat(forBus: 0).sampleRate ?? 0.0
        let targetRate = engineOutputRate > 8_000 ? engineOutputRate : (sampleRate > 8_000 ? sampleRate : 44_100.0)
        let currentRate = renderLock.withLock { outputSampleRate }
        let wasRunning = renderLock.withLock { isEngineRunning }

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
        let validRate = hardwareSampleRate > 8_000 ? hardwareSampleRate : 44_100.0
        buildEngineGraphOnQueue(sampleRate: validRate)
        guard let engine = audioEngine else {
            renderLock.withLock {
                isEngineRunning = false
                isEngineStarting = false
            }
            return
        }
        engine.prepare()
        do {
            try engine.start()
            renderLock.withLock {
                isEngineRunning = true
                isEngineStarting = false
            }
        } catch {
            renderLock.withLock {
                isEngineRunning = false
                isEngineStarting = false
            }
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
        renderLock.withLock {
            isEngineRunning = false
        }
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

        renderLock.withLock {
            outputSampleRate = resolvedRate
        }
        metronome.prepare(sampleRate: resolvedRate)
        solfege.prepare(sampleRate: resolvedRate)

        let pianoAndVocalNode = AVAudioSourceNode(format: renderFormat) {
            [weak self] silenceFlag, _, frameCount, audioBufferList -> OSStatus in
            guard let self else {
                silenceFlag.pointee = true
                return noErr
            }
            let rendered = self.renderPianoAndSolfege(
                audioBufferList: audioBufferList,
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
            let rendered = self.renderMetronome(
                audioBufferList: audioBufferList,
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

    // MARK: - Real-Time Audio Render Callbacks (Zero Heap Allocation)

    private func renderPianoAndSolfege(
        audioBufferList: UnsafeMutablePointer<AudioBufferList>,
        frameCount: Int
    ) -> Bool {
        let abl = UnsafeMutableAudioBufferListPointer(audioBufferList)
        guard !abl.isEmpty,
              let leftPtr = abl[0].mData?.assumingMemoryBound(to: Float.self)
        else {
            return false
        }
        let rightPtr: UnsafeMutablePointer<Float>? = abl.count > 1
            ? abl[1].mData?.assumingMemoryBound(to: Float.self)
            : nil

        for frame in 0..<frameCount {
            leftPtr[frame] = 0.0
            rightPtr?[frame] = 0.0
        }

        var masterGain: Float = 0.85
        var pianoRendered = false

        if renderLock.tryLock() {
            masterGain = masterVolume
            let blockStartFrame = renderSampleClock
            let blockEndFrame = blockStartFrame + Int64(frameCount)
            let sampleRate = outputSampleRate

            for voiceIndex in 0..<PianoAudioEngine.maxVoices {
                guard voices[voiceIndex].isActive else { continue }
                pianoRendered = true

                // Handle exact frame-accurate automatic durationSec note-off.
                if voices[voiceIndex].hasAutoRelease && !voices[voiceIndex].isReleasing {
                    if blockEndFrame >= voices[voiceIndex].autoReleaseFrame {
                        voices[voiceIndex].hasAutoRelease = false
                        if effectivePedalDownLocked {
                            voices[voiceIndex].heldByPedal = true
                        } else {
                            let releaseTau = voices[voiceIndex].midi >= 84 ? 0.20 : PianoAudioEngine.damperReleaseTauSec
                            voices[voiceIndex].isReleasing = true
                            voices[voiceIndex].releaseDecayFactor = Float(exp(-1.0 / (releaseTau * sampleRate)))
                        }
                    }
                }

                if voices[voiceIndex].isSample {
                    renderSampleVoice(
                        voice: &voices[voiceIndex],
                        leftOut: leftPtr,
                        rightOut: rightPtr,
                        frameCount: frameCount,
                        masterGain: masterGain
                    )
                } else {
                    renderSynthVoice(
                        voice: &voices[voiceIndex],
                        leftOut: leftPtr,
                        rightOut: rightPtr,
                        frameCount: frameCount,
                        masterGain: masterGain
                    )
                }
            }

            renderSampleClock = blockEndFrame
            renderLock.unlock()
        }

        // Mix vocal solfège smoothly into the same concert-hall bus.
        let solfegeRendered = solfege.renderAdd(
            left: leftPtr,
            right: rightPtr,
            frameCount: frameCount,
            masterGain: masterGain
        )

        if pianoRendered || solfegeRendered {
            // Soft-clipping limiter prevents harsh digital clipping on dense fortissimo chords.
            for frame in 0..<frameCount {
                leftPtr[frame] = PianoAudioEngine.softClip(leftPtr[frame])
                if let rightPtr {
                    rightPtr[frame] = PianoAudioEngine.softClip(rightPtr[frame])
                }
            }
            return true
        }
        return false
    }

    private func renderMetronome(
        audioBufferList: UnsafeMutablePointer<AudioBufferList>,
        frameCount: Int
    ) -> Bool {
        let abl = UnsafeMutableAudioBufferListPointer(audioBufferList)
        guard !abl.isEmpty,
              let leftPtr = abl[0].mData?.assumingMemoryBound(to: Float.self)
        else {
            return false
        }
        let rightPtr: UnsafeMutablePointer<Float>? = abl.count > 1
            ? abl[1].mData?.assumingMemoryBound(to: Float.self)
            : nil

        let currentMaster: Float
        if renderLock.tryLock() {
            currentMaster = masterVolume
            renderLock.unlock()
        } else {
            currentMaster = 0.85
        }

        return metronome.render(
            left: leftPtr,
            right: rightPtr,
            frameCount: frameCount,
            masterGain: currentMaster
        )
    }

    private func renderSampleVoice(
        voice: inout PianoVoice,
        leftOut: UnsafeMutablePointer<Float>,
        rightOut: UnsafeMutablePointer<Float>?,
        frameCount: Int,
        masterGain: Float
    ) {
        let sample = sampleSlots[voice.sampleSlotIndex]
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
                relEnv *= relDecay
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
                relEnv *= relDecay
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

    // MARK: - Voice Allocation & Sample Lookup (Under `renderLock`)

    private func allocateVoiceSlotLocked() -> Int {
        for idx in 0..<PianoAudioEngine.maxVoices {
            if !voices[idx].isActive {
                return idx
            }
        }

        // Prefer stealing the quietest releasing voice first.
        var bestReleasingIdx = -1
        var lowestReleaseEnv: Float = 2.0
        for idx in 0..<PianoAudioEngine.maxVoices {
            if voices[idx].isReleasing && voices[idx].releaseEnv < lowestReleaseEnv {
                lowestReleaseEnv = voices[idx].releaseEnv
                bestReleasingIdx = idx
            }
        }
        if bestReleasingIdx >= 0 {
            return bestReleasingIdx
        }

        // Otherwise steal the oldest active voice.
        var oldestIdx = 0
        var oldestOrder = voices[0].voiceOrder
        for idx in 1..<PianoAudioEngine.maxVoices {
            if voices[idx].voiceOrder < oldestOrder {
                oldestOrder = voices[idx].voiceOrder
                oldestIdx = idx
            }
        }
        return oldestIdx
    }

    private func findNearestSampleIndexLocked(targetMidi: Int) -> Int? {
        let count = PianoAudioEngine.loadPrioritySamples.count
        var bestIdx = -1
        var bestDist = PianoAudioEngine.maxSamplePitchShiftSemitones + 1

        for idx in 0..<count {
            let slot = sampleSlots[idx]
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
        let shouldStart = renderLock.withLock { () -> Bool in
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

                self.renderLock.withLock {
                    self.retainedSamples.append(decoded)
                    self.sampleSlots[slotIndex] = SampleSlot(
                        isLoaded: true,
                        midi: decoded.midi,
                        sampleRate: decoded.sampleRate,
                        frameCount: decoded.frameCount,
                        isStereo: decoded.isStereo,
                        left: UnsafePointer(decoded.left),
                        right: UnsafePointer(decoded.right)
                    )
                }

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
