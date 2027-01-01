#pragma once

#include "audio_types.h"

#include <atomic>
#include <cstddef>
#include <cstdint>
#include <memory>
#include <mutex>
#include <string>
#include <vector>

namespace pianovis::audio {

/**
 * Real-time harmonic + fricative solfège vocal synthesizer driven by
 * `rawfile/NativeData/audio/solfege/voice-bank.json`.
 * Immediately ready with a built-in warm vowel-formant bank fallback before JSON loads.
 * Render callbacks are 100% lock-free and allocation-free.
 */
class SolfegeVoiceEngine {
public:
    explicit SolfegeVoiceEngine(double sampleRate = kDefaultSampleRate);

    void Prepare(double sampleRate);
    void LoadVoiceBankJson(const char* jsonData, size_t jsonSize);
    void SetVocalSolfege(VocalSolfegeMode mode, double volume);
    void SingNote(int midi, const std::string& syllable, double durationSec, double velocity);
    void Stop();

    // Real-time audio thread entry points (lock-free, zero allocation).
    void DrainExternalCommands() noexcept;
    void TriggerNoteRealtime(int midi, int syllableIndex, double durationSec, double velocity) noexcept;
    void StopRealtime() noexcept;
    bool RenderAddSlice(float* left, float* right, size_t frameCount, float masterGain) noexcept;

    static int FoldToSingableRegister(int midi) noexcept;
    static int NormalizeSyllableIndex(const std::string& raw) noexcept;

private:
    static constexpr int kControlBlockSize = 32;
    static constexpr int kMaxHarmonics = 64;
    static constexpr double kHarmonicMaxHz = 6000.0;
    static constexpr double kHarmonicTaperHz = 4800.0;
    static constexpr double kOutputScale = 0.18;
    static constexpr double kLegatoGapSec = 0.08;
    static constexpr double kFullConsonantMaxSec = 0.055;
    static constexpr double kRapidNoteSec = 0.22;
    static constexpr double kSustainNoteSec = 0.35;
    static constexpr double kVibratoDelaySec = 0.24;
    static constexpr double kVibratoRampSec = 0.32;
    static constexpr double kAirDb = -46.0;
    static constexpr int kNoiseBandCount = 8;
    static constexpr int kShapeBandCount = 16;
    static constexpr int kPhaseFFTSize = 512;
    static constexpr int kSyllableCount = 7;

    struct CompiledOnset {
        int frameCount = 1;
        int vot = 0;
        std::vector<float> gainDb;
        std::vector<float> cents;
        std::vector<float> shapeFlat;
        std::vector<float> noiseFlat;
    };

    struct CompiledAnchor {
        double midi = 62.0;
        std::vector<float> env;
        double lowPeakDb = -60.0;
        CompiledOnset onset;
    };

    struct RawOnsetView {
        int frameCount = 1;
        int vot = 0;
        const float* gainDb = nullptr;
        const float* cents = nullptr;
        const float* shapeDb = nullptr;
        const float* noiseDb = nullptr;
    };

    struct RawAnchorView {
        double midi = 62.0;
        int envLength = 0;
        const float* env = nullptr;
        double lowPeakDb = -60.0;
        RawOnsetView onset{};
    };

    struct RawSyllableView {
        const RawAnchorView* anchors = nullptr;
        int count = 0;
    };

    struct RawBankView {
        double envStepHz = 40.0;
        int envBins = 176;
        double maxHz = 7000.0;
        double frameSec = 0.005;
        double shapeLog0 = 0.0;
        double shapeStep = 1.0;
        const RawSyllableView* syllables = nullptr;
        int syllableCount = 0;
    };

    struct CompiledNoiseCalibration {
        double sampleRate = kDefaultSampleRate;
        double coef[kNoiseBandCount * 5]{};
        double norm[kNoiseBandCount]{};
    };

    struct CompiledVoiceBank {
        double envStepHz = 40.0;
        int envBins = 176;
        double maxHz = 7000.0;
        double frameSec = 0.005;
        double shapeLog0 = 0.0;
        double shapeStep = 1.0;
        std::vector<double> noiseEdgesHz;
        std::vector<std::vector<CompiledAnchor>> anchorsBySyllable;
        std::vector<std::vector<RawAnchorView>> rawAnchors;
        std::vector<RawSyllableView> rawSyllables;
        RawBankView rawView{};
    };

    struct Command {
        uint8_t kind = 0;  // 0 = sing, 1 = stop, 2 = config, 3 = calibration, 4 = installBank
        bool enabled = false;
        float volumeGain = 0.85f;
        double midi = 60.0;
        int syllableIndex = 0;
        double durationSec = 0.5;
        double velocity = 0.8;
        double sampleRate = kDefaultSampleRate;
        RawBankView bankView{};
        const double* noiseCoef = nullptr;
        const double* noiseNorm = nullptr;
    };

    struct OnsetState {
        bool active = false;
        bool done = true;
        int syllableIndex = 0;
        int anchorIndex = 0;
        double startTime = 0.0;
        double targetTime = 0.0;
        double consonantDur = 0.02;
        double attackScale = 1.0;
        double depth = 1.0;
        double noiseDb = -12.0;
        bool isLegato = false;
    };

    struct VoiceState {
        bool isOn = false;
        bool isReleased = false;
        int syllableIndex = 0;
        int prevSyllableIndex = 0;
        double noteStartTime = 0.0;
        double noteDuration = 0.0;
        double noteEndTime = 0.0;
        double releaseStartTime = 0.0;
        double releaseTau = 0.03;
        double velocity = 0.8;
        double levelTarget = 0.0;
        double levelState = 0.0;
        double levelTau = 0.005;
        double gainState = 0.0;
        double gainTau = 0.003;
        double morphStart = 0.0;
        double morphDur = 0.0;
        double glideFrom = 60.0;
        double glideTo = 60.0;
        double glideStart = 0.0;
        double glideDur = 0.0;
        double phaseMorphStart = 0.0;
        double phaseMorphDur = 0.0;
        bool phaseMorphing = false;
        double vibratoRate = 5.1;
        double vibratoStartTime = 0.0;
        double vibratoMax = 0.0;
        double vibratoDepth = 0.0;
        double vibratoPhase = 0.0;
        OnsetState onset{};
    };

    struct RegisterPair {
        int syllableIndex = 0;
        int indexA = 0;
        int indexB = 0;
        double weight = 0.0;
        double lowPeakDb = -60.0;
    };

    static std::unique_ptr<CompiledVoiceBank> BuildFallbackBank();
    static std::unique_ptr<CompiledVoiceBank> ParseVoiceBankJson(const char* data, size_t size);
    static void FinalizeBankViews(CompiledVoiceBank& bank, const std::vector<double>& shapeEdges);
    static std::unique_ptr<CompiledNoiseCalibration> BuildNoiseCalibration(double sampleRate, const std::vector<double>& edges);
    static void Radix2FFT(double* re, double* im, int count, bool inverse) noexcept;

    void ApplyCalibrationRealtime(double sampleRate, const double* coef, const double* norm) noexcept;
    void ApplyStopCommand() noexcept;
    void ApplySingCommand(double midi, int syllableIndex, double durationSec, double velocity) noexcept;
    void ReleaseVoice(double now, double tau) noexcept;
    void SetupNoteCommon(double midi, double durationSec, double velocity, double targetTime) noexcept;
    void StartOnset(double midi, int syllableIndex, double durationSec, double velocity, double now, double targetTime, double consDur, bool rapid, int anchorIndex) noexcept;
    void StartTransition(double midi, int syllableIndex, double durationSec, double velocity, double now, double targetTime, double consDur, double depth, bool rapid, int anchorIndex) noexcept;
    void UpdateControl(double blockTime) noexcept;
    void SynthesizeAdd(float* left, float* right, size_t start, size_t length, float gain) noexcept;

    double GlidePitch(double timeSec) const noexcept;
    const RawAnchorView* AnchorView(int syllableIndex, int anchorIndex, const RawBankView& bank) const noexcept;
    int NearestAnchorIndex(int syllableIndex, double midi, const RawBankView& bank) const noexcept;
    RegisterPair LookupRegister(int syllableIndex, double pitch, const RawBankView& bank) const noexcept;
    double EnvelopeDb(const RawAnchorView& anchor, double freq, const RawBankView& bank) const noexcept;
    double RegisterEnvDb(const RegisterPair& reg, double freq, const RawBankView& bank) const noexcept;
    bool OnsetFramePosition(double timeSec, const RawBankView& bank, double& outPos) noexcept;
    void ComputeTargetPhases(int syllableIndex, double pitch) noexcept;
    double NextControlRandom() noexcept;

    std::mutex producerMutex_;
    double preparedSampleRate_ = kDefaultSampleRate;
    std::vector<double> currentNoiseEdges_;
    std::vector<std::unique_ptr<CompiledVoiceBank>> retiredBanks_;
    std::vector<std::unique_ptr<CompiledNoiseCalibration>> retiredCalibrations_;

    std::atomic<bool> enabledAtomic_{false};
    std::atomic<float> volumeAtomic_{0.85f};
    LockFreeRingBuffer<Command, 128, true> externalRing_;

    // Real-time thread exclusive state.
    double sampleRate_ = kDefaultSampleRate;
    double controlDt_ = static_cast<double>(kControlBlockSize) / kDefaultSampleRate;
    double renderTimeSec_ = 0.0;
    int controlRemain_ = 0;
    bool isIdle_ = true;
    bool rtEnabled_ = false;
    float rtVolumeGain_ = 0.85f;
    RawBankView rtBankView_{};
    VoiceState voice_{};

    int activeHarmonicCount_ = 0;
    double phase_ = 0.0;
    double phaseInc_ = 0.0;
    double deltaPhaseInc_ = 0.0;
    double harmonicAmp_[kMaxHarmonics + 1]{};
    double harmonicDeltaAmp_[kMaxHarmonics + 1]{};
    double phaseFrom_[kMaxHarmonics + 1]{};
    double phaseTo_[kMaxHarmonics + 1]{};
    double phaseCos_[kMaxHarmonics + 1]{};
    double phaseSin_[kMaxHarmonics + 1]{};

    double shapeScratch_[kShapeBandCount]{};
    double noiseDbScratch_[kNoiseBandCount]{};
    double noiseCoef_[kNoiseBandCount * 5]{};
    double noiseNorm_[kNoiseBandCount]{};
    double noiseState_[kNoiseBandCount * 2]{};
    double noiseGain_[kNoiseBandCount]{};
    double deltaNoiseGain_[kNoiseBandCount]{};
    bool noiseActive_ = false;

    double driftPhase0_ = 0.0;
    double driftPhase1_ = 0.0;
    double driftPhase2_ = 0.0;
    uint32_t noiseSeed_ = 0x12345678u;
    uint32_t controlRngSeed_ = 0x9E3779B9u;

    double fftRe_[kPhaseFFTSize]{};
    double fftIm_[kPhaseFFTSize]{};
};

}  // namespace pianovis::audio
