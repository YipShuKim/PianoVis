import Foundation

/// Real-time harmonic + fricative solfège vocal synthesizer driven by
/// `NativeData/audio/solfege/voice-bank.json` (ported cleanly from PianoVis `SingerCore`).
/// Falls back seamlessly to a warm built-in formant bank while JSON loads on a background queue.
final class SolfegeVoiceEngine: @unchecked Sendable {
    // MARK: - Constants

    private static let controlBlockSize = 32
    private static let maxHarmonics = 64
    private static let harmonicMaxHz: Double = 6000.0
    private static let harmonicTaperHz: Double = 4800.0
    private static let outputScale: Double = 0.18
    private static let legatoGapSec: Double = 0.08
    private static let fullConsonantMaxSec: Double = 0.055
    private static let rapidNoteSec: Double = 0.22
    private static let sustainNoteSec: Double = 0.35
    private static let vibratoDelaySec: Double = 0.24
    private static let vibratoRampSec: Double = 0.32
    private static let airDb: Double = -46.0
    private static let noiseBandCount = 8
    private static let shapeBandCount = 16
    private static let phaseFFTSize = 512
    private static let ln10Over20: Double = log(10.0) / 20.0
    private static let twoPi: Double = 2.0 * Double.pi
    private static let commandCapacity = 128
    private static let syllableCount = 7

    private static let syllableNames: [String] = ["do", "re", "mi", "fa", "sol", "la", "si"]

    // MARK: - Voice Bank DTOs

    private struct VoiceBankDTO: Decodable {
        let envStepHz: Double
        let envBins: Int
        let frameSec: Double
        let shapeEdgesHz: [Double]
        let noiseEdgesHz: [Double]
        let syllables: [String: [AnchorDTO]]
    }

    private struct AnchorDTO: Decodable {
        let midi: Double
        let env: [Float]
        let onset: OnsetDTO
    }

    private struct OnsetDTO: Decodable {
        let vot: Int
        let g: [Float]
        let c: [Float]
        let d: [[Float]]
        let n: [[Float]]
    }

    // MARK: - Compiled Real-Time Safe Voice Bank

    private final class CompiledOnset {
        let frameCount: Int
        let vot: Int
        let gainDb: UnsafeMutablePointer<Float>
        let cents: UnsafeMutablePointer<Float>
        let shapeDb: UnsafeMutablePointer<Float>
        let noiseDb: UnsafeMutablePointer<Float>

        init(frameCount: Int, vot: Int, gainDb: [Float], cents: [Float], shapeFlat: [Float], noiseFlat: [Float]) {
            self.frameCount = max(1, frameCount)
            self.vot = max(0, min(vot, self.frameCount - 1))

            self.gainDb = UnsafeMutablePointer<Float>.allocate(capacity: self.frameCount)
            self.cents = UnsafeMutablePointer<Float>.allocate(capacity: self.frameCount)
            let shapeLen = self.frameCount * SolfegeVoiceEngine.shapeBandCount
            let noiseLen = self.frameCount * SolfegeVoiceEngine.noiseBandCount
            self.shapeDb = UnsafeMutablePointer<Float>.allocate(capacity: shapeLen)
            self.noiseDb = UnsafeMutablePointer<Float>.allocate(capacity: noiseLen)

            for idx in 0..<self.frameCount {
                self.gainDb[idx] = idx < gainDb.count ? gainDb[idx] : 0.0
                self.cents[idx] = idx < cents.count ? cents[idx] : 0.0
            }
            for idx in 0..<shapeLen {
                self.shapeDb[idx] = idx < shapeFlat.count ? shapeFlat[idx] : 0.0
            }
            for idx in 0..<noiseLen {
                self.noiseDb[idx] = idx < noiseFlat.count ? noiseFlat[idx] : -70.0
            }
        }

        deinit {
            gainDb.deallocate()
            cents.deallocate()
            shapeDb.deallocate()
            noiseDb.deallocate()
        }
    }

    private final class CompiledAnchor {
        let midi: Double
        let envLength: Int
        let env: UnsafeMutablePointer<Float>
        let lowPeakDb: Double
        let onset: CompiledOnset

        init(midi: Double, envValues: [Float], envStepHz: Double, onset: CompiledOnset) {
            self.midi = midi
            self.envLength = max(2, envValues.count)
            self.env = UnsafeMutablePointer<Float>.allocate(capacity: self.envLength)
            for idx in 0..<self.envLength {
                self.env[idx] = idx < envValues.count ? envValues[idx] : -60.0
            }

            let startBin = max(0, Int(floor(200.0 / envStepHz)))
            let endBin = min(self.envLength - 1, Int(ceil(1100.0 / envStepHz)))
            var peak: Double = -200.0
            if startBin <= endBin {
                for bin in startBin...endBin {
                    let val = Double(self.env[bin])
                    if val > peak { peak = val }
                }
            }
            self.lowPeakDb = peak
            self.onset = onset
        }

        deinit {
            env.deallocate()
        }
    }

    // MARK: - Zero-ARC Raw Bank Views (Real-Time Thread Read-Only)

    private struct RawOnsetView {
        var frameCount: Int = 1
        var vot: Int = 0
        var gainDb: UnsafePointer<Float>? = nil
        var cents: UnsafePointer<Float>? = nil
        var shapeDb: UnsafePointer<Float>? = nil
        var noiseDb: UnsafePointer<Float>? = nil
    }

    private struct RawAnchorView {
        var midi: Double = 62.0
        var envLength: Int = 2
        var env: UnsafePointer<Float>? = nil
        var lowPeakDb: Double = -60.0
        var onset: RawOnsetView = RawOnsetView()
    }

    private struct RawSyllableView {
        var anchors: UnsafePointer<RawAnchorView>? = nil
        var count: Int = 0
    }

    private struct RawBankView {
        var envStepHz: Double = 40.0
        var envBins: Int = 176
        var maxHz: Double = 7000.0
        var frameSec: Double = 0.005
        var shapeLog0: Double = 0.0
        var shapeStep: Double = 1.0
        var syllables: UnsafePointer<RawSyllableView>? = nil
        var syllableCount: Int = 0
    }

    /// Precomputed bandpass biquad coefficients and RMS normalization gains built
    /// off the audio render thread so real-time rate/bank switches copy 48 Doubles.
    private final class CompiledNoiseCalibration {
        let sampleRate: Double
        let coef: UnsafeMutablePointer<Double>
        let norm: UnsafeMutablePointer<Double>

        init(sampleRate: Double, edges: [Double]) {
            self.sampleRate = sampleRate
            let coefCount = SolfegeVoiceEngine.noiseBandCount * 5
            self.coef = UnsafeMutablePointer<Double>.allocate(capacity: coefCount)
            self.norm = UnsafeMutablePointer<Double>.allocate(capacity: SolfegeVoiceEngine.noiseBandCount)
            for idx in 0..<coefCount { self.coef[idx] = 0.0 }
            for idx in 0..<SolfegeVoiceEngine.noiseBandCount { self.norm[idx] = 1.0 }

            guard edges.count >= SolfegeVoiceEngine.noiseBandCount + 1 else { return }
            for b in 0..<SolfegeVoiceEngine.noiseBandCount {
                let lo = edges[b]
                let hi = min(edges[b + 1], sampleRate * 0.45)
                let fc = sqrt(lo * max(hi, lo * 1.2))
                let q = SolfegeVoiceEngine.clampStatic(fc / max(hi - lo, 50.0), lo: 0.5, hi: 8.0)
                let w0 = SolfegeVoiceEngine.twoPi * min(fc, sampleRate * 0.45) / sampleRate
                let alpha = sin(w0) / (2.0 * q)
                let a0 = 1.0 + alpha
                let co = b * 5
                coef[co] = alpha / a0
                coef[co + 1] = 0.0
                coef[co + 2] = -alpha / a0
                coef[co + 3] = (-2.0 * cos(w0)) / a0
                coef[co + 4] = (1.0 - alpha) / a0

                // Calibrate bandpass RMS on white noise offline.
                var z1: Double = 0.0
                var z2: Double = 0.0
                var acc: Double = 0.0
                var seed: UInt32 = UInt32(1234 + b)
                let count = 4096
                for idx in 0..<count {
                    seed ^= seed << 13
                    seed ^= seed >> 17
                    seed ^= seed << 5
                    let x = (Double(seed) / 4294967296.0) * 2.0 - 1.0
                    let y = coef[co] * x + z1
                    z1 = coef[co + 1] * x - coef[co + 3] * y + z2
                    z2 = coef[co + 2] * x - coef[co + 4] * y
                    if idx > 512 {
                        acc += y * y
                    }
                }
                let rms = sqrt(acc / Double(count - 513))
                norm[b] = rms > 1e-9 ? (1.0 / rms) : 0.0
            }
        }

        deinit {
            coef.deallocate()
            norm.deallocate()
        }
    }

    private final class CompiledVoiceBank {
        let envStepHz: Double
        let envBins: Int
        let maxHz: Double
        let frameSec: Double
        let shapeLog0: Double
        let shapeStep: Double
        let noiseEdgesHz: [Double]
        /// Indexed by syllable 0..6 (`do..si`), sorted ascending by `midi`.
        let anchorsBySyllable: [[CompiledAnchor]]
        private let rawAnchorBuffers: [(ptr: UnsafeMutablePointer<RawAnchorView>, count: Int)]
        private let rawSyllableBuffer: UnsafeMutablePointer<RawSyllableView>
        let rawView: RawBankView

        init(
            envStepHz: Double,
            envBins: Int,
            frameSec: Double,
            shapeEdgesHz: [Double],
            noiseEdgesHz: [Double],
            anchorsBySyllable: [[CompiledAnchor]]
        ) {
            self.envStepHz = envStepHz
            self.envBins = envBins
            self.maxHz = Double(envBins - 1) * envStepHz
            self.frameSec = frameSec
            let firstEdge = shapeEdgesHz.first ?? 90.0
            let lastEdge = shapeEdgesHz.last ?? 7000.0
            self.shapeLog0 = log2(firstEdge)
            self.shapeStep = (log2(lastEdge) - log2(firstEdge)) / Double(SolfegeVoiceEngine.shapeBandCount)
            self.noiseEdgesHz = noiseEdgesHz
            self.anchorsBySyllable = anchorsBySyllable

            let sylCount = anchorsBySyllable.count
            let sylBuf = UnsafeMutablePointer<RawSyllableView>.allocate(capacity: max(1, sylCount))
            var anchorBufs: [(ptr: UnsafeMutablePointer<RawAnchorView>, count: Int)] = []
            anchorBufs.reserveCapacity(sylCount)

            for sIdx in 0..<sylCount {
                let anchors = anchorsBySyllable[sIdx]
                let aCount = anchors.count
                let aBuf = UnsafeMutablePointer<RawAnchorView>.allocate(capacity: max(1, aCount))
                for aIdx in 0..<aCount {
                    let anchor = anchors[aIdx]
                    let onset = anchor.onset
                    let rawOnset = RawOnsetView(
                        frameCount: onset.frameCount,
                        vot: onset.vot,
                        gainDb: UnsafePointer(onset.gainDb),
                        cents: UnsafePointer(onset.cents),
                        shapeDb: UnsafePointer(onset.shapeDb),
                        noiseDb: UnsafePointer(onset.noiseDb)
                    )
                    aBuf.advanced(by: aIdx).initialize(
                        to: RawAnchorView(
                            midi: anchor.midi,
                            envLength: anchor.envLength,
                            env: UnsafePointer(anchor.env),
                            lowPeakDb: anchor.lowPeakDb,
                            onset: rawOnset
                        )
                    )
                }
                if aCount == 0 {
                    aBuf.initialize(to: RawAnchorView())
                }
                anchorBufs.append((ptr: aBuf, count: aCount))
                sylBuf.advanced(by: sIdx).initialize(
                    to: RawSyllableView(
                        anchors: aCount > 0 ? UnsafePointer(aBuf) : nil,
                        count: aCount
                    )
                )
            }
            if sylCount == 0 {
                sylBuf.initialize(to: RawSyllableView())
            }

            self.rawAnchorBuffers = anchorBufs
            self.rawSyllableBuffer = sylBuf
            self.rawView = RawBankView(
                envStepHz: envStepHz,
                envBins: envBins,
                maxHz: maxHz,
                frameSec: frameSec,
                shapeLog0: shapeLog0,
                shapeStep: shapeStep,
                syllables: sylCount > 0 ? UnsafePointer(sylBuf) : nil,
                syllableCount: sylCount
            )
        }

        deinit {
            for buf in rawAnchorBuffers {
                buf.ptr.deinitialize(count: max(1, buf.count))
                buf.ptr.deallocate()
            }
            rawSyllableBuffer.deinitialize(count: max(1, anchorsBySyllable.count))
            rawSyllableBuffer.deallocate()
        }
    }

    // MARK: - Command & Voice State Structs

    /// Pure value-type command passed over the lock-free MPSC ring buffer (zero ARC).
    private struct SolfegeCommand {
        // 0 = singNote, 1 = stop, 2 = setConfig, 3 = prepareCalibration, 4 = installBank
        var kind: UInt8 = 0
        var enabled: Bool = false
        var volumeGain: Float = 0.85
        var midi: Double = 60.0
        var syllableIndex: Int = 0
        var durationSec: Double = 0.5
        var velocity: Double = 0.8
        var sampleRate: Double = 48_000.0
        var bankView: RawBankView = RawBankView()
        var noiseCoef: UnsafePointer<Double>? = nil
        var noiseNorm: UnsafePointer<Double>? = nil
    }

    private struct PendingCommand {
        var midi: Double = 60.0
        var syllableIndex: Int = 0
        var durationSec: Double = 0.5
        var velocity: Double = 0.8
    }

    private struct OnsetState {
        var active: Bool = false
        var done: Bool = true
        var syllableIndex: Int = 0
        var anchorIndex: Int = 0
        var startTime: Double = 0.0
        var targetTime: Double = 0.0
        var consonantDur: Double = 0.02
        var attackScale: Double = 0.8
        var depth: Double = 1.0
        var noiseDb: Double = -6.0
        var isLegato: Bool = false
    }

    private struct RegisterPair {
        var syllableIndex: Int = 0
        var indexA: Int = 0
        var indexB: Int = 0
        var weight: Double = 0.0
        var lowPeakDb: Double = 0.0
    }

    private struct VoiceState {
        var isOn: Bool = false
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
        var isReleased: Bool = false
        var releaseStartTime: Double = 0.0
        var releaseTau: Double = 0.03
        var onset: OnsetState = OnsetState()
        var vibratoPhase: Double = 0.0
        var vibratoDepth: Double = 0.0
        var vibratoMax: Double = 0.0
        var vibratoRate: Double = 5.15
        var vibratoStartTime: Double = 0.0
        var phaseMorphStart: Double = 0.0
        var phaseMorphDur: Double = 0.0
        var phaseMorphing: Bool = false
    }

    // MARK: - Properties

    // Non-real-time retention state (never touched by the audio render thread).
    private let producerLock = AudioUnfairLock()
    private var preparedSampleRate: Double
    private var currentNoiseEdges: [Double]
    private var retiredBanks: [CompiledVoiceBank] = []
    private var retiredCalibrations: [CompiledNoiseCalibration] = []
    private var bankLoadStarted: Bool = false

    // Atomic mirrors for quick non-real-time gating in `singNote`.
    private let enabledAtomic = AudioAtomicInt32(0)
    private let volumeAtomic = AudioAtomicFloat(0.85)

    // MPSC lock-free ring buffer: external callers serialize among themselves while
    // the CoreAudio render thread drains 100% lock-free and wait-free.
    private let externalCommandRing = AudioCommandRingBuffer<SolfegeCommand>(
        capacity: SolfegeVoiceEngine.commandCapacity,
        defaultElement: SolfegeCommand(),
        useProducerLock: true
    )

    // Real-time audio thread exclusive state (only mutated inside `drainExternalCommands` / `renderAddSlice` / `*Realtime`).
    private var rtEnabled: Bool = false
    private var rtVolumeGain: Float = 0.85
    private var sampleRate: Double = 48_000.0
    private var controlDt: Double = Double(controlBlockSize) / 48_000.0
    private var controlRemain: Int = 0
    private var renderTimeSec: Double = 0.0
    private var isIdle: Bool = true
    private var rtBankView: RawBankView

    // Harmonic oscillator DSP buffers (pre-allocated once).
    private var phase: Double = 0.0
    private var phaseInc: Double = 0.0
    private var deltaPhaseInc: Double = 0.0
    private var activeHarmonicCount: Int = 0
    private let harmonicAmp: UnsafeMutablePointer<Double>
    private let harmonicDeltaAmp: UnsafeMutablePointer<Double>
    private let phaseCos: UnsafeMutablePointer<Double>
    private let phaseSin: UnsafeMutablePointer<Double>
    private let phaseFrom: UnsafeMutablePointer<Double>
    private let phaseTo: UnsafeMutablePointer<Double>

    // Noise filter bank buffers (pre-allocated once).
    private let noiseState: UnsafeMutablePointer<Double>
    private let noiseCoef: UnsafeMutablePointer<Double>
    private let noiseNorm: UnsafeMutablePointer<Double>
    private let noiseGain: UnsafeMutablePointer<Double>
    private let deltaNoiseGain: UnsafeMutablePointer<Double>
    private var noiseActive: Bool = false
    private var noiseSeed: UInt32 = 0x2545F491
    private var controlRngSeed: UInt32 = 0x51A7C3D9

    // Scratch buffers (pre-allocated once).
    private let shapeScratch: UnsafeMutablePointer<Double>
    private let noiseDbScratch: UnsafeMutablePointer<Double>
    private let fftRe: UnsafeMutablePointer<Double>
    private let fftIm: UnsafeMutablePointer<Double>
    private var driftPhase0: Double = 0.8
    private var driftPhase1: Double = 2.1
    private var driftPhase2: Double = 4.4

    private var voice = VoiceState()

    // MARK: - Init / Deinit

    init(sampleRate: Double = 48_000.0) {
        let validRate = sampleRate > 8_000 ? sampleRate : 48_000.0
        let initialBank = SolfegeVoiceEngine.buildFallbackBank()
        let initialCalibration = CompiledNoiseCalibration(sampleRate: validRate, edges: initialBank.noiseEdgesHz)

        self.preparedSampleRate = validRate
        self.currentNoiseEdges = initialBank.noiseEdgesHz
        self.retiredBanks = [initialBank]
        self.retiredCalibrations = [initialCalibration]
        self.rtBankView = initialBank.rawView
        self.sampleRate = validRate
        self.controlDt = Double(SolfegeVoiceEngine.controlBlockSize) / validRate

        let harmonicSlots = SolfegeVoiceEngine.maxHarmonics + 1
        harmonicAmp = UnsafeMutablePointer<Double>.allocate(capacity: harmonicSlots)
        harmonicDeltaAmp = UnsafeMutablePointer<Double>.allocate(capacity: harmonicSlots)
        phaseCos = UnsafeMutablePointer<Double>.allocate(capacity: harmonicSlots)
        phaseSin = UnsafeMutablePointer<Double>.allocate(capacity: harmonicSlots)
        phaseFrom = UnsafeMutablePointer<Double>.allocate(capacity: harmonicSlots)
        phaseTo = UnsafeMutablePointer<Double>.allocate(capacity: harmonicSlots)
        for idx in 0..<harmonicSlots {
            harmonicAmp[idx] = 0.0
            harmonicDeltaAmp[idx] = 0.0
            phaseCos[idx] = 1.0
            phaseSin[idx] = 0.0
            phaseFrom[idx] = 0.0
            phaseTo[idx] = 0.0
        }

        noiseState = UnsafeMutablePointer<Double>.allocate(capacity: SolfegeVoiceEngine.noiseBandCount * 2)
        noiseCoef = UnsafeMutablePointer<Double>.allocate(capacity: SolfegeVoiceEngine.noiseBandCount * 5)
        noiseNorm = UnsafeMutablePointer<Double>.allocate(capacity: SolfegeVoiceEngine.noiseBandCount)
        noiseGain = UnsafeMutablePointer<Double>.allocate(capacity: SolfegeVoiceEngine.noiseBandCount)
        deltaNoiseGain = UnsafeMutablePointer<Double>.allocate(capacity: SolfegeVoiceEngine.noiseBandCount)
        for idx in 0..<(SolfegeVoiceEngine.noiseBandCount * 2) { noiseState[idx] = 0.0 }
        for idx in 0..<(SolfegeVoiceEngine.noiseBandCount * 5) { noiseCoef[idx] = initialCalibration.coef[idx] }
        for idx in 0..<SolfegeVoiceEngine.noiseBandCount {
            noiseNorm[idx] = initialCalibration.norm[idx]
            noiseGain[idx] = 0.0
            deltaNoiseGain[idx] = 0.0
        }

        shapeScratch = UnsafeMutablePointer<Double>.allocate(capacity: SolfegeVoiceEngine.shapeBandCount)
        noiseDbScratch = UnsafeMutablePointer<Double>.allocate(capacity: SolfegeVoiceEngine.noiseBandCount)
        fftRe = UnsafeMutablePointer<Double>.allocate(capacity: SolfegeVoiceEngine.phaseFFTSize)
        fftIm = UnsafeMutablePointer<Double>.allocate(capacity: SolfegeVoiceEngine.phaseFFTSize)
        for idx in 0..<SolfegeVoiceEngine.shapeBandCount { shapeScratch[idx] = 0.0 }
        for idx in 0..<SolfegeVoiceEngine.noiseBandCount { noiseDbScratch[idx] = -120.0 }
        for idx in 0..<SolfegeVoiceEngine.phaseFFTSize {
            fftRe[idx] = 0.0
            fftIm[idx] = 0.0
        }
    }

    deinit {
        harmonicAmp.deallocate()
        harmonicDeltaAmp.deallocate()
        phaseCos.deallocate()
        phaseSin.deallocate()
        phaseFrom.deallocate()
        phaseTo.deallocate()
        noiseState.deallocate()
        noiseCoef.deallocate()
        noiseNorm.deallocate()
        noiseGain.deallocate()
        deltaNoiseGain.deallocate()
        shapeScratch.deallocate()
        noiseDbScratch.deallocate()
        fftRe.deallocate()
        fftIm.deallocate()
    }

    // MARK: - Public Controls

    func prepare(sampleRate: Double) {
        let validRate = sampleRate > 8_000 ? sampleRate : 48_000.0
        let edgesToBuild: [Double]? = producerLock.withLock {
            if abs(self.preparedSampleRate - validRate) < 1.0 { return nil }
            return self.currentNoiseEdges
        }
        guard let edges = edgesToBuild else { return }

        let calibration = CompiledNoiseCalibration(sampleRate: validRate, edges: edges)
        producerLock.withLock {
            if abs(self.preparedSampleRate - validRate) < 1.0 { return }
            self.preparedSampleRate = validRate
            self.retiredCalibrations.append(calibration)
            self.externalCommandRing.enqueue(
                SolfegeCommand(
                    kind: 3,
                    sampleRate: validRate,
                    noiseCoef: UnsafePointer(calibration.coef),
                    noiseNorm: UnsafePointer(calibration.norm)
                )
            )
        }
    }

    /// Loads `NativeData/audio/solfege/voice-bank.json` asynchronously on a background queue.
    func loadVoiceBankIfNeeded() {
        let shouldStart = producerLock.withLock { () -> Bool in
            if bankLoadStarted { return false }
            bankLoadStarted = true
            return true
        }
        guard shouldStart else { return }

        DispatchQueue.global(qos: .userInitiated).async { [weak self] in
            guard let self else { return }
            guard let baseURL = Bundle.main.url(forResource: "NativeData", withExtension: nil) else {
                return
            }
            let bankURL = baseURL.appendingPathComponent("audio/solfege/voice-bank.json")
            guard let data = try? Data(contentsOf: bankURL),
                  let dto = try? JSONDecoder().decode(VoiceBankDTO.self, from: data)
            else {
                return
            }

            let compiled = SolfegeVoiceEngine.compileBank(dto: dto)
            let targetRate = self.producerLock.withLock { self.preparedSampleRate }
            let calibration = CompiledNoiseCalibration(sampleRate: targetRate, edges: compiled.noiseEdgesHz)
            self.producerLock.withLock {
                self.retiredBanks.append(compiled)
                self.retiredCalibrations.append(calibration)
                self.currentNoiseEdges = compiled.noiseEdgesHz
                self.externalCommandRing.enqueue(
                    SolfegeCommand(
                        kind: 4,
                        sampleRate: targetRate,
                        bankView: compiled.rawView,
                        noiseCoef: UnsafePointer(calibration.coef),
                        noiseNorm: UnsafePointer(calibration.norm)
                    )
                )
            }
        }
    }

    func setVocalSolfege(mode: VocalSolfegeMode, volume: Double) {
        let clampedVol = Float(max(0.0, min(1.0, volume.isFinite ? volume : 0.85)))
        let shouldEnable = mode != .off

        enabledAtomic.store(shouldEnable ? 1 : 0)
        volumeAtomic.store(clampedVol)
        externalCommandRing.enqueue(
            SolfegeCommand(
                kind: 2,
                enabled: shouldEnable,
                volumeGain: clampedVol
            )
        )

        if shouldEnable {
            loadVoiceBankIfNeeded()
        } else {
            stop()
        }
    }

    func singNote(midi: Int, syllable: String, durationSec: Double, velocity: Double) {
        guard enabledAtomic.load() != 0 && volumeAtomic.load() > 0.001 else { return }

        let syllableIdx = SolfegeVoiceEngine.normalizeSyllableIndex(syllable)
        let foldedMidi = SolfegeVoiceEngine.foldToSingableRegister(midi: midi)
        let clampedDur = max(0.07, min(10.0, durationSec.isFinite ? durationSec : 0.45))
        let clampedVel = max(0.15, min(1.0, velocity.isFinite ? velocity : 0.8))

        externalCommandRing.enqueue(
            SolfegeCommand(
                kind: 0,
                midi: Double(foldedMidi),
                syllableIndex: syllableIdx,
                durationSec: clampedDur,
                velocity: clampedVel
            )
        )
    }

    func stop() {
        externalCommandRing.enqueue(SolfegeCommand(kind: 1))
    }

    // MARK: - Real-Time Audio Render (Lock-Free, Zero Allocation, Zero ARC)

    /// Drains all queued external commands on the CoreAudio real-time thread.
    func drainExternalCommands() {
        externalCommandRing.drain { cmd in
            switch cmd.kind {
            case 0:
                applySingCommand(
                    PendingCommand(
                        midi: cmd.midi,
                        syllableIndex: cmd.syllableIndex,
                        durationSec: cmd.durationSec,
                        velocity: cmd.velocity
                    )
                )
            case 1:
                applyStopCommand()
            case 2:
                rtEnabled = cmd.enabled
                rtVolumeGain = cmd.volumeGain
                if !cmd.enabled {
                    applyStopCommand()
                }
            case 3:
                applyCalibrationRealtime(
                    sampleRate: cmd.sampleRate,
                    noiseCoefPtr: cmd.noiseCoef,
                    noiseNormPtr: cmd.noiseNorm
                )
            case 4:
                if cmd.bankView.syllables != nil && cmd.bankView.syllableCount > 0 {
                    rtBankView = cmd.bankView
                }
                applyCalibrationRealtime(
                    sampleRate: cmd.sampleRate,
                    noiseCoefPtr: cmd.noiseCoef,
                    noiseNormPtr: cmd.noiseNorm
                )
            default:
                break
            }
        }
    }

    /// Triggers a solfège note directly from the real-time sequencer thread at the exact sub-slice boundary.
    func triggerNoteRealtime(midi: Int, syllableIndex: Int, durationSec: Double, velocity: Double) {
        guard rtEnabled && rtVolumeGain > 0.001 else { return }
        let clampedSyllable = max(0, min(SolfegeVoiceEngine.syllableCount - 1, syllableIndex))
        let foldedMidi = SolfegeVoiceEngine.foldToSingableRegister(midi: midi)
        let clampedDur = max(0.07, min(10.0, durationSec.isFinite ? durationSec : 0.45))
        let clampedVel = max(0.15, min(1.0, velocity.isFinite ? velocity : 0.8))
        applySingCommand(
            PendingCommand(
                midi: Double(foldedMidi),
                syllableIndex: clampedSyllable,
                durationSec: clampedDur,
                velocity: clampedVel
            )
        )
    }

    /// Releases any currently singing vocal directly on the real-time sequencer thread.
    func stopRealtime() {
        applyStopCommand()
    }

    /// Renders a sub-slice of mono singing vocal mixed cleanly into stereo `left`/`right` buffers
    /// without draining external commands (caller drains once per audio quantum).
    func renderAddSlice(
        left: UnsafeMutablePointer<Float>,
        right: UnsafeMutablePointer<Float>?,
        frameCount: Int,
        masterGain: Float
    ) -> Bool {
        guard frameCount > 0 else { return false }
        let currentVol: Float = rtEnabled ? rtVolumeGain : 0.0
        let effectiveGain = currentVol * masterGain
        if isIdle && !voice.isOn {
            renderTimeSec += Double(frameCount) / sampleRate
            return false
        }

        var offset = 0
        var producedAudio = false
        while offset < frameCount {
            if controlRemain <= 0 {
                let blockTime = renderTimeSec + Double(offset) / sampleRate
                updateControl(at: blockTime)
                controlRemain = SolfegeVoiceEngine.controlBlockSize
            }
            let chunkLen = min(frameCount - offset, controlRemain)
            if !isIdle && effectiveGain > 0.0001 {
                synthesizeAdd(
                    left: left,
                    right: right,
                    start: offset,
                    length: chunkLen,
                    gain: effectiveGain
                )
                producedAudio = true
            }
            offset += chunkLen
            controlRemain -= chunkLen
        }

        renderTimeSec += Double(frameCount) / sampleRate
        return producedAudio
    }

    /// Convenience real-time render entry point that drains external commands and renders one quantum.
    func renderAdd(
        left: UnsafeMutablePointer<Float>,
        right: UnsafeMutablePointer<Float>?,
        frameCount: Int,
        masterGain: Float
    ) -> Bool {
        drainExternalCommands()
        return renderAddSlice(
            left: left,
            right: right,
            frameCount: frameCount,
            masterGain: masterGain
        )
    }

    private func applyCalibrationRealtime(
        sampleRate newRate: Double,
        noiseCoefPtr: UnsafePointer<Double>?,
        noiseNormPtr: UnsafePointer<Double>?
    ) {
        if newRate > 8_000 {
            self.sampleRate = newRate
            self.controlDt = Double(SolfegeVoiceEngine.controlBlockSize) / newRate
        }
        if let noiseCoefPtr {
            let count = SolfegeVoiceEngine.noiseBandCount * 5
            for idx in 0..<count {
                noiseCoef[idx] = noiseCoefPtr[idx]
            }
        }
        if let noiseNormPtr {
            for idx in 0..<SolfegeVoiceEngine.noiseBandCount {
                noiseNorm[idx] = noiseNormPtr[idx]
            }
        }
    }

    // MARK: - SingerCore Control & Synthesis

    private func applyStopCommand() {
        voice.onset.active = false
        voice.onset.done = true
        releaseVoice(at: renderTimeSec, tau: 0.015)
    }

    private func applySingCommand(_ cmd: PendingCommand) {
        let now = renderTimeSec
        let bank = rtBankView
        let rapid = cmd.durationSec < SolfegeVoiceEngine.rapidNoteSec
        let audible = voice.isOn && voice.levelState > 0.03
        let isLegato = voice.isOn && !voice.isReleased && (voice.noteEndTime >= now - SolfegeVoiceEngine.legatoGapSec)

        let anchorIdx = nearestAnchorIndex(syllableIndex: cmd.syllableIndex, midi: cmd.midi, bank: bank)
        guard let anchor = anchorView(syllableIndex: cmd.syllableIndex, anchorIndex: anchorIdx, bank: bank) else {
            return
        }

        let consDur: Double
        if isLegato {
            consDur = rapid ? 0.020 : 0.030
        } else {
            let votSec = Double(anchor.onset.vot) * bank.frameSec
            let scale = rapid ? 0.36 : (cmd.durationSec < 0.5 ? 0.48 : 0.60)
            consDur = max(0.012, min(votSec * scale, rapid ? 0.036 : SolfegeVoiceEngine.fullConsonantMaxSec))
        }

        let targetTime = now + consDur
        if isLegato && audible {
            startTransition(
                cmd: cmd,
                now: now,
                targetTime: targetTime,
                consDur: consDur,
                depth: rapid ? 0.28 : 0.44,
                rapid: rapid,
                anchorIndex: anchorIdx
            )
        } else if audible {
            startTransition(
                cmd: cmd,
                now: now,
                targetTime: targetTime,
                consDur: max(consDur, 0.024),
                depth: 0.72,
                rapid: rapid,
                anchorIndex: anchorIdx
            )
        } else {
            startOnset(
                cmd: cmd,
                now: now,
                targetTime: targetTime,
                consDur: consDur,
                rapid: rapid,
                anchorIndex: anchorIdx
            )
        }
    }

    private func releaseVoice(at now: Double, tau: Double) {
        guard voice.isOn else { return }
        if voice.isReleased && voice.releaseTau <= tau { return }
        if !voice.isReleased {
            voice.releaseStartTime = now
        }
        voice.isReleased = true
        voice.releaseTau = tau
        voice.levelTarget = 0.0
        voice.levelTau = tau
    }

    private func setupNoteCommon(cmd: PendingCommand, targetTime: Double) {
        voice.noteStartTime = targetTime
        voice.noteDuration = cmd.durationSec
        voice.noteEndTime = targetTime + cmd.durationSec
        voice.velocity = cmd.velocity
        voice.levelTarget = 0.55 + 0.45 * cmd.velocity
        voice.isReleased = false
        voice.isOn = true
        voice.vibratoRate = 5.0 + 0.3 * nextControlRandom()
        voice.vibratoStartTime = targetTime + SolfegeVoiceEngine.vibratoDelaySec
        let highFactor = clamp((cmd.midi - 64.0) / 10.0, lo: 0.0, hi: 1.0)
        if cmd.durationSec >= SolfegeVoiceEngine.sustainNoteSec {
            voice.vibratoMax = (cmd.durationSec >= 0.6 ? 22.0 : 16.0) * (1.0 - 0.2 * highFactor)
        } else {
            voice.vibratoMax = 0.0
        }
    }

    private func planOnset(
        syllableIndex: Int,
        anchorIndex: Int,
        start: Double,
        targetTime: Double,
        consDur: Double,
        depth: Double,
        durationSec: Double,
        rapid: Bool,
        legato: Bool
    ) -> OnsetState {
        let attackScale = legato ? 0.55 : (rapid ? 0.60 : (durationSec > 0.5 ? 1.0 : 0.80))
        var noiseDb = legato ? (rapid ? -21.0 : -16.0) : (rapid ? -9.0 : -6.0)
        if depth > 0.6 && legato {
            noiseDb = -10.0
        }
        return OnsetState(
            active: true,
            done: false,
            syllableIndex: syllableIndex,
            anchorIndex: anchorIndex,
            startTime: start,
            targetTime: targetTime,
            consonantDur: max(consDur, 1e-4),
            attackScale: attackScale,
            depth: depth,
            noiseDb: noiseDb,
            isLegato: legato
        )
    }

    private func startOnset(
        cmd: PendingCommand,
        now: Double,
        targetTime: Double,
        consDur: Double,
        rapid: Bool,
        anchorIndex: Int
    ) {
        let hadFaintTail = voice.isOn && voice.levelState >= 1e-4
        if !hadFaintTail {
            voice.levelState = 0.0
            voice.gainState = 0.0
            voice.vibratoDepth = 0.0
            for k in 0...SolfegeVoiceEngine.maxHarmonics {
                harmonicAmp[k] = 0.0
            }
        }

        setupNoteCommon(cmd: cmd, targetTime: targetTime)
        voice.syllableIndex = cmd.syllableIndex
        voice.prevSyllableIndex = cmd.syllableIndex
        voice.morphStart = now
        voice.morphDur = 0.0
        voice.glideFrom = cmd.midi
        voice.glideTo = cmd.midi
        voice.glideStart = now
        voice.glideDur = 0.0
        voice.levelTau = 0.004
        voice.gainTau = 0.0025
        voice.onset = planOnset(
            syllableIndex: cmd.syllableIndex,
            anchorIndex: anchorIndex,
            start: now,
            targetTime: targetTime,
            consDur: consDur,
            depth: 1.0,
            durationSec: cmd.durationSec,
            rapid: rapid,
            legato: false
        )

        computeTargetPhases(syllableIndex: cmd.syllableIndex, pitch: cmd.midi)
        if hadFaintTail {
            for k in 0...SolfegeVoiceEngine.maxHarmonics {
                phaseFrom[k] = atan2(phaseSin[k], phaseCos[k])
            }
            voice.phaseMorphStart = now
            voice.phaseMorphDur = 0.02
            voice.phaseMorphing = true
        } else {
            for k in 0...SolfegeVoiceEngine.maxHarmonics {
                phaseFrom[k] = phaseTo[k]
                phaseCos[k] = cos(phaseTo[k])
                phaseSin[k] = sin(phaseTo[k])
            }
            voice.phaseMorphing = false
            phaseInc = SolfegeVoiceEngine.twoPi * midiToHz(cmd.midi) / sampleRate
        }
        isIdle = false
    }

    private func startTransition(
        cmd: PendingCommand,
        now: Double,
        targetTime: Double,
        consDur: Double,
        depth: Double,
        rapid: Bool,
        anchorIndex: Int
    ) {
        let fromPitch = glidePitch(at: now)
        let interval = abs(cmd.midi - fromPitch)
        var glideDur = clamp(0.022 + 0.0025 * interval, lo: 0.022, hi: 0.05)
        if rapid { glideDur *= 0.85 }

        let oldSyllable = voice.syllableIndex
        setupNoteCommon(cmd: cmd, targetTime: targetTime)
        voice.prevSyllableIndex = oldSyllable
        voice.syllableIndex = cmd.syllableIndex
        voice.morphStart = now
        voice.morphDur = max(consDur + 0.025, 0.035)
        voice.glideFrom = fromPitch
        voice.glideTo = cmd.midi
        voice.glideStart = max(now, targetTime - glideDur * 0.5)
        voice.glideDur = glideDur
        voice.levelTau = depth > 0.6 ? 0.015 : 0.006
        voice.gainTau = depth > 0.6 ? 0.005 : 0.008
        voice.onset = planOnset(
            syllableIndex: cmd.syllableIndex,
            anchorIndex: anchorIndex,
            start: now,
            targetTime: targetTime,
            consDur: consDur,
            depth: depth,
            durationSec: cmd.durationSec,
            rapid: rapid,
            legato: true
        )

        for k in 0...SolfegeVoiceEngine.maxHarmonics {
            phaseFrom[k] = atan2(phaseSin[k], phaseCos[k])
        }
        computeTargetPhases(syllableIndex: cmd.syllableIndex, pitch: cmd.midi)
        voice.phaseMorphStart = now
        voice.phaseMorphDur = voice.morphDur
        voice.phaseMorphing = true
        isIdle = false
    }

    private func updateControl(at blockTime: Double) {
        let bank = rtBankView
        let endTime = blockTime + controlDt
        let ctrlSteps = Double(SolfegeVoiceEngine.controlBlockSize)

        var kOld = activeHarmonicCount
        while kOld > 0 && harmonicAmp[kOld] == 0.0 {
            kOld -= 1
        }

        if !voice.isOn {
            var anyAmp = false
            for k in 1...max(1, kOld) where k <= kOld {
                if harmonicAmp[k] != 0.0 { anyAmp = true }
                harmonicDeltaAmp[k] = -harmonicAmp[k] / ctrlSteps
            }
            var anyNoise = false
            for b in 0..<SolfegeVoiceEngine.noiseBandCount {
                if abs(noiseGain[b]) > 1e-9 {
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

        // One-pole level envelope with natural breath taper on sustained notes.
        let levelAlpha = 1.0 - exp(-controlDt / max(voice.levelTau, 1e-4))
        var targetLevel = voice.levelTarget
        if !voice.isReleased && endTime > voice.noteStartTime + 0.3 {
            targetLevel *= dbToLinear(-2.5 * min(1.0, (endTime - voice.noteStartTime - 0.3) / 2.0))
        }
        voice.levelState += (targetLevel - voice.levelState) * levelAlpha

        // Automatic release when note duration ends.
        if !voice.isReleased && endTime >= voice.noteEndTime {
            releaseVoice(at: endTime, tau: voice.noteDuration < 0.3 ? 0.024 : 0.036)
        }
        if voice.isReleased && voice.levelState < 2e-4 && (endTime - voice.releaseStartTime) > 0.02 {
            voice.isOn = false
            voice.levelState = 0.0
            voice.onset.active = false
            voice.onset.done = true
            updateControl(at: blockTime)
            return
        }

        // Onset consonant trajectory.
        var gainDbOffset: Double = 0.0
        var scoopCents: Double = 0.0
        var shapeActive = false

        if let pos = onsetFramePosition(at: endTime, bank: bank),
           let anchor = anchorView(syllableIndex: voice.onset.syllableIndex, anchorIndex: voice.onset.anchorIndex, bank: bank),
           let gainDbPtr = anchor.onset.gainDb,
           let centsPtr = anchor.onset.cents,
           let shapeDbPtr = anchor.onset.shapeDb,
           let noiseDbPtr = anchor.onset.noiseDb {
            let onsetData = anchor.onset
            let idx = min(Int(pos), max(0, onsetData.frameCount - 2))
            let frac = pos - Double(idx)
            let postVotFrames = Double(onsetData.frameCount - 1 - onsetData.vot)
            let fadeIn: Double = postVotFrames > 0.0
                ? (1.0 - smoothstep(((pos - Double(onsetData.vot)) / postVotFrames) * 1.25 - 0.25))
                : 1.0
            let legWin: Double = (voice.onset.isLegato && pos < Double(onsetData.vot))
                ? smoothstep(pos / max(Double(onsetData.vot) * 0.45, 1e-3))
                : 1.0
            let weight = (pos < Double(onsetData.vot) ? 1.0 : fadeIn) * legWin
            let depth = voice.onset.depth

            let gVal = Double(gainDbPtr[idx]) + (Double(gainDbPtr[idx + 1]) - Double(gainDbPtr[idx])) * frac
            gainDbOffset = gVal * weight * depth

            if !voice.onset.isLegato && pos >= Double(onsetData.vot) {
                let cVal = Double(centsPtr[idx]) + (Double(centsPtr[idx + 1]) - Double(centsPtr[idx])) * frac
                scoopCents = 0.5 * weight * cVal
            }

            let dBase = idx * SolfegeVoiceEngine.shapeBandCount
            let dNext = (idx + 1) * SolfegeVoiceEngine.shapeBandCount
            for b in 0..<SolfegeVoiceEngine.shapeBandCount {
                let d0 = Double(shapeDbPtr[dBase + b])
                let d1 = Double(shapeDbPtr[dNext + b])
                shapeScratch[b] = (d0 + (d1 - d0) * frac) * weight * depth
            }
            shapeActive = true

            let nBase = idx * SolfegeVoiceEngine.noiseBandCount
            let nNext = (idx + 1) * SolfegeVoiceEngine.noiseBandCount
            let noiseWeight = pos < Double(onsetData.vot) ? legWin : weight
            let noiseWeightDb = 20.0 * log10(max(noiseWeight, 1e-3))
            for b in 0..<SolfegeVoiceEngine.noiseBandCount {
                let n0 = Double(noiseDbPtr[nBase + b])
                let n1 = Double(noiseDbPtr[nNext + b])
                let topBandAtten = (b == SolfegeVoiceEngine.noiseBandCount - 1) ? -6.0 : 0.0
                noiseDbScratch[b] = (n0 + (n1 - n0) * frac) + voice.onset.noiseDb + topBandAtten + noiseWeightDb
            }
        } else {
            for b in 0..<SolfegeVoiceEngine.noiseBandCount {
                noiseDbScratch[b] = -120.0
            }
        }

        // Pitch: glide + scoop + delayed vibrato + subtle organic drift + release fall.
        let pitchBase = glidePitch(at: endTime)
        let vibTarget = endTime < voice.vibratoStartTime
            ? 0.0
            : voice.vibratoMax * smoothstep((endTime - voice.vibratoStartTime) / SolfegeVoiceEngine.vibratoRampSec)
        voice.vibratoDepth += (vibTarget - voice.vibratoDepth) * (1.0 - exp(-controlDt / 0.05))
        voice.vibratoPhase += SolfegeVoiceEngine.twoPi * voice.vibratoRate * controlDt
        if voice.vibratoPhase > SolfegeVoiceEngine.twoPi {
            voice.vibratoPhase -= SolfegeVoiceEngine.twoPi
        }

        driftPhase0 += SolfegeVoiceEngine.twoPi * 0.73 * controlDt
        driftPhase1 += SolfegeVoiceEngine.twoPi * 1.37 * controlDt
        driftPhase2 += SolfegeVoiceEngine.twoPi * 3.10 * controlDt
        if driftPhase0 > SolfegeVoiceEngine.twoPi { driftPhase0 -= SolfegeVoiceEngine.twoPi }
        if driftPhase1 > SolfegeVoiceEngine.twoPi { driftPhase1 -= SolfegeVoiceEngine.twoPi }
        if driftPhase2 > SolfegeVoiceEngine.twoPi { driftPhase2 -= SolfegeVoiceEngine.twoPi }

        let driftCents = 2.0 * sin(driftPhase0) + 1.4 * sin(driftPhase1) + 0.6 * sin(driftPhase2)
        let releaseFall = voice.isReleased ? (-18.0 * (1.0 - exp(-(endTime - voice.releaseStartTime) / 0.06))) : 0.0
        let pitch = pitchBase + (scoopCents + driftCents + voice.vibratoDepth * sin(voice.vibratoPhase) + releaseFall) / 100.0
        let f0 = midiToHz(pitch)
        let f0Base = midiToHz(pitchBase)

        // Vowel morph between previous and current syllable.
        let morphRatio = voice.morphDur > 0.0 ? smoothstep((endTime - voice.morphStart) / voice.morphDur) : 1.0
        let regCur = lookupRegister(syllableIndex: voice.syllableIndex, pitch: pitchBase, bank: bank)
        let isMorphing = morphRatio < 1.0 && voice.prevSyllableIndex != voice.syllableIndex
        let regPrev = isMorphing
            ? lookupRegister(syllableIndex: voice.prevSyllableIndex, pitch: pitchBase, bank: bank)
            : regCur
        let lowPeak = isMorphing ? (regPrev.lowPeakDb + (regCur.lowPeakDb - regPrev.lowPeakDb) * morphRatio) : regCur.lowPeakDb
        let f1Tune = clamp((f0Base - 250.0) / 120.0, lo: 0.0, hi: 1.0)

        if voice.phaseMorphing {
            let pm = voice.phaseMorphDur > 0.0 ? smoothstep((endTime - voice.phaseMorphStart) / voice.phaseMorphDur) : 1.0
            for k in 1...SolfegeVoiceEngine.maxHarmonics {
                var diff = phaseTo[k] - phaseFrom[k]
                diff -= SolfegeVoiceEngine.twoPi * (diff / SolfegeVoiceEngine.twoPi).rounded()
                let ph = phaseFrom[k] + diff * pm
                phaseCos[k] = cos(ph)
                phaseSin[k] = sin(ph)
            }
            if pm >= 1.0 {
                voice.phaseMorphing = false
            }
        }

        // Compute normalized harmonic amplitudes.
        let nyquistLimit = min(SolfegeVoiceEngine.harmonicMaxHz, sampleRate * 0.45)
        let kNew = min(SolfegeVoiceEngine.maxHarmonics, Int(floor(nyquistLimit / max(f0, 40.0))))
        let kBase = min(SolfegeVoiceEngine.maxHarmonics, Int(floor(nyquistLimit / max(f0Base, 40.0))))

        var normPower: Double = 0.0
        if kBase >= 1 {
            for k in 1...kBase {
                let freq = Double(k) * f0Base
                var envDb = registerEnvDb(reg: regCur, freq: freq, bank: bank)
                if isMorphing {
                    let prevDb = registerEnvDb(reg: regPrev, freq: freq, bank: bank)
                    envDb = prevDb + (envDb - prevDb) * morphRatio
                }
                envDb += chestToHeadTiltDb(freq: freq, pitch: pitchBase)
                if k == 1 && f1Tune > 0.0 {
                    envDb = max(envDb, envDb + (lowPeak - 3.0 - envDb) * f1Tune)
                }
                let ampVal = dbToLinear(envDb) * highFreqTaper(freq: freq)
                normPower += 0.5 * ampVal * ampVal
            }
        }
        let normFactor = normPower > 1e-12 ? (1.0 / sqrt(normPower)) : 0.0
        let shimmer = 1.0 + 0.012 * sin(driftPhase1 * 2.3 + 0.7)
        let gainTarget = voice.levelState * dbToLinear(gainDbOffset) * normFactor * SolfegeVoiceEngine.outputScale * shimmer
        voice.gainState += (gainTarget - voice.gainState) * (1.0 - exp(-controlDt / max(voice.gainTau, 1e-4)))
        let gain = voice.gainState

        let loopMax = max(kOld, kNew)
        if loopMax >= 1 {
            for k in 1...loopMax {
                var targetAmp: Double = 0.0
                if k <= kNew {
                    let freq = Double(k) * f0
                    var envDb = registerEnvDb(reg: regCur, freq: freq, bank: bank)
                    if isMorphing {
                        let prevDb = registerEnvDb(reg: regPrev, freq: freq, bank: bank)
                        envDb = prevDb + (envDb - prevDb) * morphRatio
                    }
                    envDb += chestToHeadTiltDb(freq: freq, pitch: pitchBase)
                    if k == 1 && f1Tune > 0.0 {
                        envDb = max(envDb, envDb + (lowPeak - 3.0 - envDb) * f1Tune)
                    }
                    if shapeActive {
                        var sp = (log2(max(freq, 20.0)) - bank.shapeLog0) / bank.shapeStep - 0.5
                        sp = clamp(sp, lo: 0.0, hi: Double(SolfegeVoiceEngine.shapeBandCount - 1))
                        let si = min(Int(sp), SolfegeVoiceEngine.shapeBandCount - 2)
                        let sf = sp - Double(si)
                        envDb += shapeScratch[si] + (shapeScratch[si + 1] - shapeScratch[si]) * sf
                    }
                    targetAmp = dbToLinear(envDb) * highFreqTaper(freq: freq) * gain
                }
                harmonicDeltaAmp[k] = (targetAmp - harmonicAmp[k]) / ctrlSteps
            }
        }
        activeHarmonicCount = loopMax

        // Noise band gains (fricatives + breath air).
        let noiseBase = voice.levelState * SolfegeVoiceEngine.outputScale
        let airScale = min(1.0, gain / max(normFactor * SolfegeVoiceEngine.outputScale, 1e-9))
        let airLin = dbToLinear(SolfegeVoiceEngine.airDb) * airScale
        var anyNoiseActive = false
        for b in 0..<SolfegeVoiceEngine.noiseBandCount {
            var lin = dbToLinear(noiseDbScratch[b])
            if b >= 3 && b <= 6 {
                lin += airLin
            }
            let targetNoise = lin * noiseBase * noiseNorm[b]
            deltaNoiseGain[b] = (targetNoise - noiseGain[b]) / ctrlSteps
            if targetNoise > 1e-6 || noiseGain[b] > 1e-6 {
                anyNoiseActive = true
            }
        }
        noiseActive = anyNoiseActive

        let incTarget = SolfegeVoiceEngine.twoPi * f0 / sampleRate
        deltaPhaseInc = (incTarget - phaseInc) / ctrlSteps
    }

    private func synthesizeAdd(
        left: UnsafeMutablePointer<Float>,
        right: UnsafeMutablePointer<Float>?,
        start: Int,
        length: Int,
        gain: Float
    ) {
        let harmonicLimit = activeHarmonicCount
        var curPhase = phase
        var curInc = phaseInc
        let dInc = deltaPhaseInc
        let noiseOn = noiseActive
        var seed = noiseSeed
        let gainD = Double(gain)

        for idx in 0..<length {
            curInc += dInc
            curPhase += curInc
            if curPhase > SolfegeVoiceEngine.twoPi {
                curPhase -= SolfegeVoiceEngine.twoPi
            }
            let cos1 = cos(curPhase)
            let sin1 = sin(curPhase)
            var re = cos1
            var im = sin1
            var acc: Double = 0.0

            if harmonicLimit >= 1 {
                for k in 1...harmonicLimit {
                    let a = harmonicAmp[k]
                    acc += a * (phaseCos[k] * re - phaseSin[k] * im)
                    harmonicAmp[k] = a + harmonicDeltaAmp[k]
                    let nextRe = re * cos1 - im * sin1
                    im = re * sin1 + im * cos1
                    re = nextRe
                }
            }

            if noiseOn {
                seed ^= seed << 13
                seed ^= seed >> 17
                seed ^= seed << 5
                let white = (Double(seed) / 4294967296.0) * 2.0 - 1.0
                for b in 0..<SolfegeVoiceEngine.noiseBandCount {
                    let co = b * 5
                    let so = b * 2
                    let y = noiseCoef[co] * white + noiseState[so]
                    noiseState[so] = noiseCoef[co + 1] * white - noiseCoef[co + 3] * y + noiseState[so + 1]
                    noiseState[so + 1] = noiseCoef[co + 2] * white - noiseCoef[co + 4] * y
                    acc += y * noiseGain[b]
                    noiseGain[b] += deltaNoiseGain[b]
                }
            }

            let outSample = Float(acc * gainD)
            let outIndex = start + idx
            left[outIndex] += outSample
            right?[outIndex] += outSample
        }

        phase = curPhase
        phaseInc = curInc
        noiseSeed = seed

        if harmonicLimit >= 1 {
            for k in 1...harmonicLimit {
                if abs(harmonicAmp[k]) < 1e-12 {
                    harmonicAmp[k] = 0.0
                }
            }
        }
    }

    // MARK: - Envelope, Register & Minimum-Phase Helpers

    private func glidePitch(at timeSec: Double) -> Double {
        if voice.glideDur <= 0.0 || timeSec >= voice.glideStart + voice.glideDur {
            return voice.glideTo
        }
        if timeSec <= voice.glideStart {
            return voice.glideFrom
        }
        let ratio = (timeSec - voice.glideStart) / voice.glideDur
        return voice.glideFrom + (voice.glideTo - voice.glideFrom) * (0.5 - 0.5 * cos(Double.pi * ratio))
    }

    @inline(__always)
    private func anchorView(syllableIndex: Int, anchorIndex: Int, bank: RawBankView) -> RawAnchorView? {
        guard let sylPtr = bank.syllables, syllableIndex >= 0, syllableIndex < bank.syllableCount else {
            return nil
        }
        let syl = sylPtr[syllableIndex]
        guard let anchors = syl.anchors, syl.count > 0 else { return nil }
        let clampedIdx = max(0, min(syl.count - 1, anchorIndex))
        return anchors[clampedIdx]
    }

    private func nearestAnchorIndex(syllableIndex: Int, midi: Double, bank: RawBankView) -> Int {
        guard let sylPtr = bank.syllables, syllableIndex >= 0, syllableIndex < bank.syllableCount else {
            return 0
        }
        let syl = sylPtr[syllableIndex]
        guard let anchors = syl.anchors, syl.count > 0 else { return 0 }
        var bestIdx = 0
        var bestDist = abs(anchors[0].midi - midi)
        for idx in 1..<syl.count {
            let dist = abs(anchors[idx].midi - midi)
            if dist < bestDist {
                bestDist = dist
                bestIdx = idx
            }
        }
        return bestIdx
    }

    private func lookupRegister(syllableIndex: Int, pitch: Double, bank: RawBankView) -> RegisterPair {
        guard let sylPtr = bank.syllables, syllableIndex >= 0, syllableIndex < bank.syllableCount else {
            return RegisterPair()
        }
        let syl = sylPtr[syllableIndex]
        guard let anchors = syl.anchors, syl.count > 0 else {
            return RegisterPair()
        }
        if syl.count == 1 || pitch <= anchors[0].midi {
            return RegisterPair(
                syllableIndex: syllableIndex,
                indexA: 0,
                indexB: 0,
                weight: 0.0,
                lowPeakDb: anchors[0].lowPeakDb
            )
        }
        let lastIdx = syl.count - 1
        if pitch >= anchors[lastIdx].midi {
            return RegisterPair(
                syllableIndex: syllableIndex,
                indexA: lastIdx,
                indexB: lastIdx,
                weight: 0.0,
                lowPeakDb: anchors[lastIdx].lowPeakDb
            )
        }
        var idx = 0
        while idx < lastIdx - 1 && pitch > anchors[idx + 1].midi {
            idx += 1
        }
        let span = max(0.001, anchors[idx + 1].midi - anchors[idx].midi)
        let w = (pitch - anchors[idx].midi) / span
        let lowPeak = anchors[idx].lowPeakDb + (anchors[idx + 1].lowPeakDb - anchors[idx].lowPeakDb) * w
        return RegisterPair(
            syllableIndex: syllableIndex,
            indexA: idx,
            indexB: idx + 1,
            weight: w,
            lowPeakDb: lowPeak
        )
    }

    private func envelopeDb(anchor: RawAnchorView, freq: Double, bank: RawBankView) -> Double {
        guard let envPtr = anchor.env, anchor.envLength >= 2 else { return -60.0 }
        if freq >= bank.maxHz {
            return Double(envPtr[anchor.envLength - 1]) - 12.0 * log2(freq / bank.maxHz)
        }
        let x = max(0.0, freq / bank.envStepHz)
        let idx = min(Int(x), anchor.envLength - 2)
        let frac = x - Double(idx)
        let e0 = Double(envPtr[idx])
        let e1 = Double(envPtr[idx + 1])
        return e0 + (e1 - e0) * frac
    }

    private func registerEnvDb(reg: RegisterPair, freq: Double, bank: RawBankView) -> Double {
        guard let anchorA = anchorView(syllableIndex: reg.syllableIndex, anchorIndex: reg.indexA, bank: bank) else {
            return -60.0
        }
        let ea = envelopeDb(anchor: anchorA, freq: freq, bank: bank)
        if reg.weight == 0.0 { return ea }
        guard let anchorB = anchorView(syllableIndex: reg.syllableIndex, anchorIndex: reg.indexB, bank: bank) else {
            return ea
        }
        let eb = envelopeDb(anchor: anchorB, freq: freq, bank: bank)
        return ea + (eb - ea) * reg.weight
    }

    private func chestToHeadTiltDb(freq: Double, pitch: Double) -> Double {
        let hi = smoothstep((pitch - 61.0) / 13.0)
        if hi <= 0.0 || freq <= 2000.0 { return 0.0 }
        return -hi * 7.5 * log2(freq / 2000.0)
    }

    private func highFreqTaper(freq: Double) -> Double {
        if freq <= SolfegeVoiceEngine.harmonicTaperHz { return 1.0 }
        let ratio = (freq - SolfegeVoiceEngine.harmonicTaperHz) / (SolfegeVoiceEngine.harmonicMaxHz - SolfegeVoiceEngine.harmonicTaperHz)
        return ratio >= 1.0 ? 0.0 : (0.5 + 0.5 * cos(Double.pi * ratio))
    }

    private func onsetFramePosition(at timeSec: Double, bank: RawBankView) -> Double? {
        guard voice.onset.active && !voice.onset.done else { return nil }
        guard let anchor = anchorView(syllableIndex: voice.onset.syllableIndex, anchorIndex: voice.onset.anchorIndex, bank: bank) else {
            return nil
        }
        let src = anchor.onset

        var pos: Double
        if timeSec < voice.onset.targetTime {
            pos = Double(src.vot) * (timeSec - voice.onset.startTime) / voice.onset.consonantDur
            if pos < 0.0 { pos = 0.0 }
        } else {
            pos = Double(src.vot) + (timeSec - voice.onset.targetTime) / (bank.frameSec * voice.onset.attackScale)
        }
        if pos >= Double(src.frameCount - 1) {
            voice.onset.done = true
            voice.onset.active = false
            return nil
        }
        return pos
    }

    private func computeTargetPhases(syllableIndex: Int, pitch: Double) {
        let bank = rtBankView
        let reg = lookupRegister(syllableIndex: syllableIndex, pitch: pitch, bank: bank)
        let n = SolfegeVoiceEngine.phaseFFTSize
        let half = n >> 1

        for b in 0...half {
            let freq = Double(b) * sampleRate / Double(n)
            var db = registerEnvDb(reg: reg, freq: max(freq, 20.0), bank: bank) + chestToHeadTiltDb(freq: freq, pitch: pitch)
            if db < -90.0 { db = -90.0 }
            let val = db * SolfegeVoiceEngine.ln10Over20
            fftRe[b] = val
            fftIm[b] = 0.0
            if b > 0 && b < half {
                fftRe[n - b] = val
                fftIm[n - b] = 0.0
            }
        }

        SolfegeVoiceEngine.radix2FFT(re: fftRe, im: fftIm, count: n, inverse: true)
        for idx in 0..<n {
            fftIm[idx] = 0.0
            if idx > 0 && idx < half {
                fftRe[idx] *= 2.0
            } else if idx > half {
                fftRe[idx] = 0.0
            }
        }
        SolfegeVoiceEngine.radix2FFT(re: fftRe, im: fftIm, count: n, inverse: false)

        let f0 = midiToHz(pitch)
        for k in 1...SolfegeVoiceEngine.maxHarmonics {
            let pos = min((Double(k) * f0 * Double(n)) / sampleRate, Double(half - 1))
            let idx = Int(pos)
            let frac = pos - Double(idx)
            phaseTo[k] = fftIm[idx] + (fftIm[idx + 1] - fftIm[idx]) * frac
        }
    }

    // MARK: - Math & Normalization Utilities

    private static func clampStatic(_ value: Double, lo: Double, hi: Double) -> Double {
        value < lo ? lo : (value > hi ? hi : value)
    }

    private func nextControlRandom() -> Double {
        controlRngSeed ^= controlRngSeed << 13
        controlRngSeed ^= controlRngSeed >> 17
        controlRngSeed ^= controlRngSeed << 5
        return Double(controlRngSeed) / 4294967296.0
    }

    private func clamp(_ value: Double, lo: Double, hi: Double) -> Double {
        value < lo ? lo : (value > hi ? hi : value)
    }

    private func smoothstep(_ x: Double) -> Double {
        if x <= 0.0 { return 0.0 }
        if x >= 1.0 { return 1.0 }
        return x * x * (3.0 - 2.0 * x)
    }

    private func dbToLinear(_ db: Double) -> Double {
        exp(db * SolfegeVoiceEngine.ln10Over20)
    }

    private func midiToHz(_ midi: Double) -> Double {
        440.0 * pow(2.0, (midi - 69.0) / 12.0)
    }

    private static func radix2FFT(
        re: UnsafeMutablePointer<Double>,
        im: UnsafeMutablePointer<Double>,
        count: Int,
        inverse: Bool
    ) {
        var j = 0
        for i in 1..<count {
            var bit = count >> 1
            while (j & bit) != 0 {
                j ^= bit
                bit >>= 1
            }
            j ^= bit
            if i < j {
                let tmpR = re[i]
                re[i] = re[j]
                re[j] = tmpR
                let tmpI = im[i]
                im[i] = im[j]
                im[j] = tmpI
            }
        }

        var len = 2
        while len <= count {
            let angle = (inverse ? 2.0 : -2.0) * Double.pi / Double(len)
            let wr = cos(angle)
            let wi = sin(angle)
            let half = len >> 1
            var i = 0
            while i < count {
                var cr = 1.0
                var ci = 0.0
                for k in 0..<half {
                    let upper = i + k + half
                    let lower = i + k
                    let ar = re[upper]
                    let ai = im[upper]
                    let tr = ar * cr - ai * ci
                    let ti = ar * ci + ai * cr
                    re[upper] = re[lower] - tr
                    im[upper] = im[lower] - ti
                    re[lower] += tr
                    im[lower] += ti
                    let nextCr = cr * wr - ci * wi
                    ci = cr * wi + ci * wr
                    cr = nextCr
                }
                i += len
            }
            len <<= 1
        }

        if inverse {
            let invN = 1.0 / Double(count)
            for idx in 0..<count {
                re[idx] *= invN
                im[idx] *= invN
            }
        }
    }

    static func foldToSingableRegister(midi: Int) -> Int {
        var folded = midi
        while folded < 48 { folded += 12 }
        while folded > 77 { folded -= 12 }
        return folded
    }

    static func normalizeSyllableIndex(_ raw: String) -> Int {
        let cleaned = raw
            .lowercased()
            .trimmingCharacters(in: .whitespacesAndNewlines)
            .replacingOccurrences(of: "#", with: "")
            .replacingOccurrences(of: "♯", with: "")
            .replacingOccurrences(of: "b", with: "")
            .replacingOccurrences(of: "♭", with: "")
            .replacingOccurrences(of: "升", with: "")
            .replacingOccurrences(of: "降", with: "")

        switch cleaned {
        case "do", "di", "1": return 0
        case "re", "ra", "ri", "2": return 1
        case "mi", "me", "3": return 2
        case "fa", "fi", "4": return 3
        case "sol", "so", "se", "5": return 4
        case "la", "le", "li", "6": return 5
        case "si", "ti", "te", "7": return 6
        default:
            if cleaned.hasPrefix("do") || cleaned.hasPrefix("di") { return 0 }
            if cleaned.hasPrefix("re") || cleaned.hasPrefix("ra") { return 1 }
            if cleaned.hasPrefix("mi") || cleaned.hasPrefix("me") { return 2 }
            if cleaned.hasPrefix("fa") || cleaned.hasPrefix("fi") { return 3 }
            if cleaned.hasPrefix("so") || cleaned.hasPrefix("se") { return 4 }
            if cleaned.hasPrefix("la") || cleaned.hasPrefix("le") { return 5 }
            if cleaned.hasPrefix("si") || cleaned.hasPrefix("ti") || cleaned.hasPrefix("te") { return 6 }
            return 0
        }
    }

    // MARK: - Bank Compilation & Formant Fallback

    private static func compileBank(dto: VoiceBankDTO) -> CompiledVoiceBank {
        var anchorsBySyllable: [[CompiledAnchor]] = []
        anchorsBySyllable.reserveCapacity(syllableCount)

        let fallback = buildFallbackBank()
        for (sylIdx, name) in syllableNames.enumerated() {
            if let list = dto.syllables[name], !list.isEmpty {
                let compiledList = list.map { anchorDto -> CompiledAnchor in
                    let onsetDto = anchorDto.onset
                    let nFrames = onsetDto.g.count
                    var flatD = [Float](repeating: 0.0, count: nFrames * shapeBandCount)
                    var flatN = [Float](repeating: -70.0, count: nFrames * noiseBandCount)
                    for f in 0..<nFrames {
                        if f < onsetDto.d.count {
                            let row = onsetDto.d[f]
                            for b in 0..<min(shapeBandCount, row.count) {
                                flatD[f * shapeBandCount + b] = row[b]
                            }
                        }
                        if f < onsetDto.n.count {
                            let row = onsetDto.n[f]
                            for b in 0..<min(noiseBandCount, row.count) {
                                flatN[f * noiseBandCount + b] = row[b]
                            }
                        }
                    }
                    let compiledOnset = CompiledOnset(
                        frameCount: nFrames,
                        vot: onsetDto.vot,
                        gainDb: onsetDto.g,
                        cents: onsetDto.c,
                        shapeFlat: flatD,
                        noiseFlat: flatN
                    )
                    return CompiledAnchor(
                        midi: anchorDto.midi,
                        envValues: anchorDto.env,
                        envStepHz: dto.envStepHz,
                        onset: compiledOnset
                    )
                }.sorted { $0.midi < $1.midi }
                anchorsBySyllable.append(compiledList)
            } else {
                anchorsBySyllable.append(fallback.anchorsBySyllable[sylIdx])
            }
        }

        return CompiledVoiceBank(
            envStepHz: dto.envStepHz,
            envBins: dto.envBins,
            frameSec: dto.frameSec,
            shapeEdgesHz: dto.shapeEdgesHz,
            noiseEdgesHz: dto.noiseEdgesHz,
            anchorsBySyllable: anchorsBySyllable
        )
    }

    /// Synthesizes warm vowel-formant spectral envelopes (F1/F2/F3) for immediate playback
    /// before `voice-bank.json` finishes loading or if the JSON asset is unavailable.
    private static func buildFallbackBank() -> CompiledVoiceBank {
        let envStepHz: Double = 40.0
        let envBins = 176
        let shapeEdges: [Double] = [
            90, 118.1, 155.1, 203.6, 267.3, 350.9, 460.6, 604.6, 793.7,
            1042, 1367.8, 1795.6, 2357.1, 3094.3, 4062, 5332.4, 7000
        ]
        let noiseEdges: [Double] = [250, 600, 1000, 1600, 2400, 3400, 4700, 6200, 8500]

        // (F1, F2, F3) vowel formant centers in Hz for do/o/, re/e/, mi/i/, fa/a/, sol/o/, la/a/, si/i/.
        let formants: [(Double, Double, Double)] = [
            (460.0, 860.0, 2500.0),   // do
            (500.0, 1850.0, 2650.0),  // re
            (310.0, 2250.0, 3050.0),  // mi
            (710.0, 1180.0, 2550.0),  // fa
            (480.0, 900.0, 2500.0),   // sol
            (730.0, 1220.0, 2600.0),  // la
            (320.0, 2280.0, 3100.0)   // si
        ]

        let defaultOnsetFrames = 8
        let defaultG: [Float] = [-24, -14, -6, -2, 0, 0, 0, 0]
        let defaultC: [Float] = [0, 0, 0, 0, 0, 0, 0, 0]
        let defaultShape = [Float](repeating: 0.0, count: defaultOnsetFrames * shapeBandCount)
        let defaultNoise = [Float](repeating: -70.0, count: defaultOnsetFrames * noiseBandCount)

        var anchorsBySyllable: [[CompiledAnchor]] = []
        for idx in 0..<syllableCount {
            let f = formants[idx]
            var env = [Float](repeating: -60.0, count: envBins)
            for bin in 0..<envBins {
                let hz = Double(bin) * envStepHz
                let p1 = formantPeak(hz: hz, center: f.0, bw: 95.0, gain: 1.0)
                let p2 = formantPeak(hz: hz, center: f.1, bw: 140.0, gain: 0.55)
                let p3 = formantPeak(hz: hz, center: f.2, bw: 210.0, gain: 0.22)
                let tilt = hz > 400.0 ? pow(400.0 / hz, 0.85) : 1.0
                let mag = max(1e-4, (p1 + p2 + p3) * tilt)
                env[bin] = Float(20.0 * log10(mag))
            }
            let onset = CompiledOnset(
                frameCount: defaultOnsetFrames,
                vot: 2,
                gainDb: defaultG,
                cents: defaultC,
                shapeFlat: defaultShape,
                noiseFlat: defaultNoise
            )
            let anchor = CompiledAnchor(midi: 62.0, envValues: env, envStepHz: envStepHz, onset: onset)
            anchorsBySyllable.append([anchor])
        }

        return CompiledVoiceBank(
            envStepHz: envStepHz,
            envBins: envBins,
            frameSec: 0.005,
            shapeEdgesHz: shapeEdges,
            noiseEdgesHz: noiseEdges,
            anchorsBySyllable: anchorsBySyllable
        )
    }

    private static func formantPeak(hz: Double, center: Double, bw: Double, gain: Double) -> Double {
        let diff = (hz - center) / bw
        return gain / sqrt(1.0 + diff * diff)
    }
}
