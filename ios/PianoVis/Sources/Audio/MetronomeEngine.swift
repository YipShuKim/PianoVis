import Foundation

/// Pre-synthesized acoustic wooden metronome played directly inside the shared
/// `AVAudioEngine` render callback with zero heap allocation and zero jitter.
final class MetronomeEngine: @unchecked Sendable {
    private struct ClickSlot {
        var isActive: Bool = false
        var isAccent: Bool = false
        var sampleIndex: Int = 0
        var gain: Float = 0.0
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

    private let lock = AudioUnfairLock()
    private let slots: UnsafeMutablePointer<ClickSlot>
    private var activeStorage: ClickBufferStorage
    private var retiredStorages: [ClickBufferStorage] = []
    private var preparedSampleRate: Double = 44_100.0

    init(sampleRate: Double = 44_100.0) {
        let validRate = sampleRate > 8_000 ? sampleRate : 44_100.0
        preparedSampleRate = validRate
        slots = UnsafeMutablePointer<ClickSlot>.allocate(capacity: MetronomeEngine.maxSlots)
        for idx in 0..<MetronomeEngine.maxSlots {
            slots.advanced(by: idx).initialize(to: ClickSlot())
        }
        activeStorage = MetronomeEngine.buildStorage(sampleRate: validRate)
    }

    deinit {
        slots.deinitialize(count: MetronomeEngine.maxSlots)
        slots.deallocate()
    }

    /// Rebuilds the pre-rendered woodblock buffers when hardware sample rate changes.
    func prepare(sampleRate: Double) {
        let validRate = sampleRate > 8_000 ? sampleRate : 44_100.0
        let currentRate = lock.withLock { preparedSampleRate }
        if abs(currentRate - validRate) < 1.0 {
            return
        }
        let nextStorage = MetronomeEngine.buildStorage(sampleRate: validRate)
        lock.withLock {
            retiredStorages.append(activeStorage)
            activeStorage = nextStorage
            preparedSampleRate = validRate
            for idx in 0..<MetronomeEngine.maxSlots {
                slots[idx].isActive = false
            }
        }
    }

    /// Triggers a crisp woodblock click on the next hardware render quantum.
    func trigger(isAccent: Bool, volume: Float = 0.72) {
        let clampedVolume = max(0.0, min(1.0, volume))
        guard clampedVolume > 0.001 else { return }

        lock.withLock {
            var chosenIndex = 0
            var oldestProgress = -1
            for idx in 0..<MetronomeEngine.maxSlots {
                if !slots[idx].isActive {
                    chosenIndex = idx
                    break
                }
                if slots[idx].sampleIndex > oldestProgress {
                    oldestProgress = slots[idx].sampleIndex
                    chosenIndex = idx
                }
            }
            slots[chosenIndex] = ClickSlot(
                isActive: true,
                isAccent: isAccent,
                sampleIndex: 0,
                gain: clampedVolume
            )
        }
    }

    /// Immediately silences all active metronome clicks.
    func stopAll() {
        lock.withLock {
            for idx in 0..<MetronomeEngine.maxSlots {
                slots[idx].isActive = false
                slots[idx].sampleIndex = 0
            }
        }
    }

    /// Real-time render method: writes stereo metronome samples into `left`/`right`.
    /// Returns `true` if any audible signal was rendered.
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

        guard lock.tryLock() else { return false }
        defer { lock.unlock() }

        let storage = activeStorage
        var renderedAny = false

        for slotIndex in 0..<MetronomeEngine.maxSlots {
            guard slots[slotIndex].isActive else { continue }
            let isAccent = slots[slotIndex].isAccent
            let srcPointer = isAccent ? storage.accentPointer : storage.beatPointer
            let srcLength = isAccent ? storage.accentLength : storage.beatLength
            let slotGain = slots[slotIndex].gain * masterGain
            var pos = slots[slotIndex].sampleIndex

            if pos >= srcLength {
                slots[slotIndex].isActive = false
                continue
            }

            let framesToCopy = min(frameCount, srcLength - pos)
            if framesToCopy > 0 {
                renderedAny = true
                for frame in 0..<framesToCopy {
                    let sample = srcPointer[pos] * slotGain
                    left[frame] += sample
                    right?[frame] += sample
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
