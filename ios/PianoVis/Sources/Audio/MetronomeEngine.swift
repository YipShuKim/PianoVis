import Foundation

/// Pre-synthesized acoustic wooden metronome played directly inside the shared
/// `AVAudioEngine` render callback with zero locks, zero heap allocation, and
/// sample-accurate onset delay offsets.
final class MetronomeEngine: @unchecked Sendable {
    private struct ClickSlot {
        var isActive: Bool = false
        var isAccent: Bool = false
        var sampleIndex: Int = 0
        var delayFrames: Int = 0
        var gain: Float = 0.0
    }

    /// Pure value-type command passed over lock-free ring buffers (zero ARC).
    private struct MetronomeCommand {
        // 0 = trigger, 1 = stopAll, 2 = swapBuffer
        var kind: UInt8 = 0
        var isAccent: Bool = false
        var volume: Float = 0.0
        var delayFrames: Int = 0
        var epoch: Int64 = 0
        var sampleRate: Double = 48_000.0
        var accentPointer: UnsafePointer<Float>? = nil
        var accentLength: Int = 0
        var beatPointer: UnsafePointer<Float>? = nil
        var beatLength: Int = 0
    }

    private final class ClickBufferStorage {
        let sampleRate: Double
        let accentPointer: UnsafeMutablePointer<Float>
        let accentLength: Int
        let beatPointer: UnsafeMutablePointer<Float>
        let beatLength: Int

        init(sampleRate: Double, accent: [Float], beat: [Float]) {
            self.sampleRate = sampleRate
            self.accentLength = accent.count
            self.accentPointer = UnsafeMutablePointer<Float>.allocate(capacity: max(1, accent.count))
            for idx in 0..<accent.count {
                accentPointer[idx] = accent[idx]
            }

            self.beatLength = beat.count
            self.beatPointer = UnsafeMutablePointer<Float>.allocate(capacity: max(1, beat.count))
            for idx in 0..<beat.count {
                beatPointer[idx] = beat[idx]
            }
        }

        deinit {
            accentPointer.deallocate()
            beatPointer.deallocate()
        }
    }

    private static let maxSlots = 4

    // Non-real-time retention state (never touched by the audio render thread).
    private let producerLock = AudioUnfairLock()
    private var preparedSampleRate: Double
    private var retainedStorages: [ClickBufferStorage] = []

    // Lock-free command queues:
    // - externalCommandRing: MPSC from main/engine threads (consumer is lock-free)
    // - sequencerCommandRing: SPSC from PianoAudioEngine real-time sequencer thread
    private let externalCommandRing = AudioCommandRingBuffer<MetronomeCommand>(
        capacity: 128,
        defaultElement: MetronomeCommand(),
        useProducerLock: true
    )
    private let sequencerCommandRing = AudioCommandRingBuffer<MetronomeCommand>(
        capacity: 128,
        defaultElement: MetronomeCommand(),
        useProducerLock: false
    )
    private let stopEpochAtomic = AudioAtomicInt64(0)

    // Real-time audio thread exclusive state (only mutated inside `render`).
    private let slots: UnsafeMutablePointer<ClickSlot>
    private var rtAccentPointer: UnsafePointer<Float>
    private var rtAccentLength: Int
    private var rtBeatPointer: UnsafePointer<Float>
    private var rtBeatLength: Int
    private var rtSampleRate: Double
    private var rtLastAppliedStopEpoch: Int64 = 0

    var currentStopEpoch: Int64 {
        stopEpochAtomic.load()
    }

    init(sampleRate: Double = 48_000.0) {
        let validRate = sampleRate > 8_000 ? sampleRate : 48_000.0
        let initialStorage = MetronomeEngine.buildStorage(sampleRate: validRate)
        self.preparedSampleRate = validRate
        self.retainedStorages = [initialStorage]
        self.rtAccentPointer = UnsafePointer(initialStorage.accentPointer)
        self.rtAccentLength = initialStorage.accentLength
        self.rtBeatPointer = UnsafePointer(initialStorage.beatPointer)
        self.rtBeatLength = initialStorage.beatLength
        self.rtSampleRate = validRate

        slots = UnsafeMutablePointer<ClickSlot>.allocate(capacity: MetronomeEngine.maxSlots)
        for idx in 0..<MetronomeEngine.maxSlots {
            slots.advanced(by: idx).initialize(to: ClickSlot())
        }
    }

    deinit {
        slots.deinitialize(count: MetronomeEngine.maxSlots)
        slots.deallocate()
    }

    /// Rebuilds the pre-rendered woodblock buffers off the render thread and queues an
    /// atomic pointer swap when hardware sample rate changes.
    func prepare(sampleRate: Double) {
        let validRate = sampleRate > 8_000 ? sampleRate : 48_000.0
        let shouldRebuild = producerLock.withLock { () -> Bool in
            if abs(preparedSampleRate - validRate) < 1.0 {
                return false
            }
            return true
        }
        guard shouldRebuild else { return }

        let nextStorage = MetronomeEngine.buildStorage(sampleRate: validRate)
        producerLock.withLock {
            if abs(preparedSampleRate - validRate) < 1.0 {
                return
            }
            retainedStorages.append(nextStorage)
            preparedSampleRate = validRate
            externalCommandRing.enqueue(
                MetronomeCommand(
                    kind: 2,
                    isAccent: false,
                    volume: 0.0,
                    delayFrames: 0,
                    epoch: 0,
                    sampleRate: validRate,
                    accentPointer: UnsafePointer(nextStorage.accentPointer),
                    accentLength: nextStorage.accentLength,
                    beatPointer: UnsafePointer(nextStorage.beatPointer),
                    beatLength: nextStorage.beatLength
                )
            )
        }
    }

    /// Triggers a crisp woodblock click from a non-real-time thread.
    func trigger(isAccent: Bool, volume: Float = 0.72, delayFrames: Int = 0) {
        let clampedVolume = max(0.0, min(1.0, volume))
        guard clampedVolume > 0.001 else { return }
        let epoch = stopEpochAtomic.load()
        externalCommandRing.enqueue(
            MetronomeCommand(
                kind: 0,
                isAccent: isAccent,
                volume: clampedVolume,
                delayFrames: max(0, delayFrames),
                epoch: epoch
            )
        )
    }

    /// Lock-free, wait-free SPSC trigger invoked exclusively by the real-time sequencer thread.
    func triggerFromSequencer(isAccent: Bool, volume: Float = 0.72, delayFrames: Int = 0, epoch: Int64) {
        let clampedVolume = max(0.0, min(1.0, volume))
        guard clampedVolume > 0.001 else { return }
        sequencerCommandRing.enqueue(
            MetronomeCommand(
                kind: 0,
                isAccent: isAccent,
                volume: clampedVolume,
                delayFrames: max(0, delayFrames),
                epoch: epoch
            )
        )
    }

    /// Immediately invalidates queued sequencer clicks and silences all active clicks.
    func stopAll() {
        let newEpoch = stopEpochAtomic.incrementAndLoad()
        externalCommandRing.enqueue(
            MetronomeCommand(kind: 1, epoch: newEpoch)
        )
    }

    /// Real-time render method: writes stereo metronome samples into `left`/`right`.
    /// Completely lock-free and allocation-free; returns `true` if any audible signal was rendered.
    func render(
        left: UnsafeMutablePointer<Float>,
        right: UnsafeMutablePointer<Float>?,
        frameCount: Int,
        masterGain: Float
    ) -> Bool {
        for frame in 0..<frameCount {
            left[frame] = 0.0
            right?[frame] = 0.0
        }

        externalCommandRing.drain { cmd in
            switch cmd.kind {
            case 0:
                if cmd.epoch >= rtLastAppliedStopEpoch {
                    insertClickRealtime(
                        isAccent: cmd.isAccent,
                        volume: cmd.volume,
                        delayFrames: cmd.delayFrames
                    )
                }
            case 1:
                clearSlotsRealtime()
                if cmd.epoch > rtLastAppliedStopEpoch {
                    rtLastAppliedStopEpoch = cmd.epoch
                }
            case 2:
                if let accentPtr = cmd.accentPointer, let beatPtr = cmd.beatPointer {
                    rtAccentPointer = accentPtr
                    rtAccentLength = cmd.accentLength
                    rtBeatPointer = beatPtr
                    rtBeatLength = cmd.beatLength
                    rtSampleRate = cmd.sampleRate
                    clearSlotsRealtime()
                }
            default:
                break
            }
        }

        let latestStopEpoch = stopEpochAtomic.load()
        sequencerCommandRing.drain { cmd in
            if cmd.kind == 0 && cmd.epoch >= rtLastAppliedStopEpoch && cmd.epoch >= latestStopEpoch {
                insertClickRealtime(
                    isAccent: cmd.isAccent,
                    volume: cmd.volume,
                    delayFrames: cmd.delayFrames
                )
            }
        }

        var renderedAny = false

        for slotIndex in 0..<MetronomeEngine.maxSlots {
            guard slots[slotIndex].isActive else { continue }
            let delay = slots[slotIndex].delayFrames
            if delay >= frameCount {
                slots[slotIndex].delayFrames = delay - frameCount
                continue
            }

            let startFrame = max(0, delay)
            slots[slotIndex].delayFrames = 0

            let isAccent = slots[slotIndex].isAccent
            let srcPointer = isAccent ? rtAccentPointer : rtBeatPointer
            let srcLength = isAccent ? rtAccentLength : rtBeatLength
            let slotGain = slots[slotIndex].gain * masterGain
            var pos = slots[slotIndex].sampleIndex

            if pos >= srcLength {
                slots[slotIndex].isActive = false
                continue
            }

            let framesToCopy = min(frameCount - startFrame, srcLength - pos)
            if framesToCopy > 0 {
                renderedAny = true
                for offset in 0..<framesToCopy {
                    let outIdx = startFrame + offset
                    let sample = srcPointer[pos] * slotGain
                    left[outIdx] += sample
                    right?[outIdx] += sample
                    pos += 1
                }
            }

            slots[slotIndex].sampleIndex = pos
            if pos >= srcLength {
                slots[slotIndex].isActive = false
            }
        }

        return renderedAny
    }

    // MARK: - Real-Time Thread Private Helpers

    @inline(__always)
    private func insertClickRealtime(isAccent: Bool, volume: Float, delayFrames: Int) {
        var chosenIndex = 0
        var foundFree = false
        var oldestProgress = -1
        for idx in 0..<MetronomeEngine.maxSlots {
            if !slots[idx].isActive {
                chosenIndex = idx
                foundFree = true
                break
            }
            if slots[idx].sampleIndex > oldestProgress {
                oldestProgress = slots[idx].sampleIndex
                chosenIndex = idx
            }
        }
        if !foundFree && oldestProgress < 0 {
            chosenIndex = 0
        }
        slots[chosenIndex] = ClickSlot(
            isActive: true,
            isAccent: isAccent,
            sampleIndex: 0,
            delayFrames: max(0, delayFrames),
            gain: volume
        )
    }

    @inline(__always)
    private func clearSlotsRealtime() {
        for idx in 0..<MetronomeEngine.maxSlots {
            slots[idx].isActive = false
            slots[idx].sampleIndex = 0
            slots[idx].delayFrames = 0
        }
    }

    // MARK: - Acoustic Woodblock Synthesis (Offline Pre-render)

    private static func buildStorage(sampleRate: Double) -> ClickBufferStorage {
        let accent = synthesizeWoodblock(sampleRate: sampleRate, isAccent: true)
        let beat = synthesizeWoodblock(sampleRate: sampleRate, isAccent: false)
        return ClickBufferStorage(sampleRate: sampleRate, accent: accent, beat: beat)
    }

    private static func synthesizeWoodblock(sampleRate: Double, isAccent: Bool) -> [Float] {
        let durationSec = isAccent ? 0.064 : 0.054
        let sampleCount = max(64, Int(ceil(sampleRate * durationSec)))
        var output = [Float](repeating: 0.0, count: sampleCount)

        let baseLevel: Double = isAccent ? 0.54 : 0.36
        let startFreq: Double = isAccent ? 1580.0 : 1120.0
        let endFreq: Double = isAccent ? 1180.0 : 820.0
        let bodyDecay: Double = isAccent ? 0.044 : 0.036
        let overtoneDecay: Double = isAccent ? 0.024 : 0.018
        let overtoneGain: Double = isAccent ? 0.38 : 0.24
        let snapGain: Double = isAccent ? 0.55 : 0.40
        let snapDuration: Double = 0.014

        // Bandpass biquad coefficients for crisp transient snap.
        let snapCenterHz: Double = isAccent ? 3600.0 : 2600.0
        let snapQ: Double = 2.6
        let omega = 2.0 * Double.pi * min(snapCenterHz, sampleRate * 0.44) / sampleRate
        let alpha = sin(omega) / (2.0 * snapQ)
        let a0 = 1.0 + alpha
        let b0 = alpha / a0
        let b2 = -alpha / a0
        let a1 = (-2.0 * cos(omega)) / a0
        let a2 = (1.0 - alpha) / a0

        var bpZ1: Double = 0.0
        var bpZ2: Double = 0.0
        var rngState: UInt32 = isAccent ? 0x7A4D2C91 : 0x5B2E91C3
        var bodyPhase: Double = 0.0
        var overtonePhase: Double = 0.0

        let bodyDecayRate = log(0.0001) / bodyDecay
        let overtoneDecayRate = log(0.0001) / overtoneDecay
        let snapDecayRate = log(0.0001) / 0.011

        for idx in 0..<sampleCount {
            let timeSec = Double(idx) / sampleRate

            // Exponential frequency glide matching acoustic woodblock pitch bend.
            let bodyGlideRatio = min(1.0, timeSec / 0.010)
            let bodyFreq = startFreq * pow(endFreq / startFreq, bodyGlideRatio)
            bodyPhase += bodyFreq / sampleRate
            if bodyPhase >= 1.0 { bodyPhase -= 1.0 }

            // Triangle wave for hollow resonant woodblock body.
            let tri = 4.0 * abs(bodyPhase - 0.5) - 1.0
            let bodyEnv: Double
            if timeSec < 0.0012 {
                bodyEnv = timeSec / 0.0012
            } else {
                bodyEnv = exp(bodyDecayRate * (timeSec - 0.0012))
            }

            // Secondary wooden cavity sine overtone.
            let overtoneGlideRatio = min(1.0, timeSec / 0.008)
            let overtoneFreq = (startFreq * 2.42) * pow((endFreq * 2.35) / (startFreq * 2.42), overtoneGlideRatio)
            overtonePhase += 2.0 * Double.pi * overtoneFreq / sampleRate
            if overtonePhase > 2.0 * Double.pi { overtonePhase -= 2.0 * Double.pi }
            let overtoneEnv: Double
            if timeSec < 0.001 {
                overtoneEnv = timeSec / 0.001
            } else {
                overtoneEnv = exp(overtoneDecayRate * (timeSec - 0.001))
            }

            // Crisp mechanical transient snap through bandpass filter.
            var snapSample: Double = 0.0
            if timeSec < snapDuration {
                rngState = rngState &* 1664525 &+ 1013904223
                let white = (Double(rngState) / Double(UInt32.max)) * 2.0 - 1.0
                let shapedNoise = white * pow(1.0 - timeSec / snapDuration, 2.4)
                let filtered = b0 * shapedNoise + bpZ1
                bpZ1 = -a1 * filtered + bpZ2
                bpZ2 = b2 * shapedNoise - a2 * filtered
                let snapEnv = exp(snapDecayRate * timeSec)
                snapSample = filtered * snapEnv * snapGain
            }

            let combined = baseLevel * (
                tri * bodyEnv
                + sin(overtonePhase) * overtoneEnv * overtoneGain
                + snapSample
            )
            output[idx] = Float(max(-1.0, min(1.0, combined)))
        }

        return output
    }
}
