#include "solfege_voice_engine.h"

#include <algorithm>
#include <cctype>
#include <cmath>
#include <cstdlib>
#include <cstring>

namespace pianovis::audio {

namespace {

constexpr double kPi = 3.14159265358979323846;
constexpr double kTwoPi = 2.0 * kPi;
constexpr double kLn10Over20 = 2.302585092994046 / 20.0;
constexpr const char* kSyllableNames[7] = { "do", "re", "mi", "fa", "sol", "la", "si" };

inline double ClampD(double v, double lo, double hi) noexcept {
    return v < lo ? lo : (v > hi ? hi : v);
}

inline double Smoothstep(double x) noexcept {
    if (x <= 0.0) return 0.0;
    if (x >= 1.0) return 1.0;
    return x * x * (3.0 - 2.0 * x);
}

inline double DbToLinear(double db) noexcept {
    return std::exp(db * kLn10Over20);
}

inline double MidiToHz(double midi) noexcept {
    return 440.0 * std::pow(2.0, (midi - 69.0) / 12.0);
}

inline double FormantPeak(double hz, double center, double bw, double gain) noexcept {
    const double diff = (hz - center) / bw;
    return gain / std::sqrt(1.0 + diff * diff);
}

// Lightweight read-only JSON cursor tailored for voice-bank.json (zero external dependencies).
class MiniJson {
public:
    MiniJson(const char* data, size_t size) : cur_(data), end_(data + size) {}

    void SkipWs() noexcept {
        while (cur_ < end_ && (*cur_ == ' ' || *cur_ == '\t' || *cur_ == '\r' || *cur_ == '\n')) {
            ++cur_;
        }
    }

    char Peek() noexcept {
        SkipWs();
        return cur_ < end_ ? *cur_ : '\0';
    }

    bool Consume(char ch) noexcept {
        SkipWs();
        if (cur_ < end_ && *cur_ == ch) {
            ++cur_;
            return true;
        }
        return false;
    }

    bool ParseString(std::string& out) {
        SkipWs();
        if (cur_ >= end_ || *cur_ != '"') return false;
        ++cur_;
        out.clear();
        while (cur_ < end_) {
            char c = *cur_++;
            if (c == '"') return true;
            if (c == '\\' && cur_ < end_) {
                char e = *cur_++;
                switch (e) {
                    case '"': out.push_back('"'); break;
                    case '\\': out.push_back('\\'); break;
                    case '/': out.push_back('/'); break;
                    case 'n': out.push_back('\n'); break;
                    case 'r': out.push_back('\r'); break;
                    case 't': out.push_back('\t'); break;
                    default: out.push_back(e); break;
                }
            } else {
                out.push_back(c);
            }
        }
        return false;
    }

    bool ParseDouble(double& out) noexcept {
        SkipWs();
        if (cur_ >= end_) return false;
        char buf[64];
        size_t len = 0;
        while (cur_ < end_ && len < sizeof(buf) - 1) {
            const char c = *cur_;
            if ((c >= '0' && c <= '9') || c == '-' || c == '+' || c == '.' || c == 'e' || c == 'E') {
                buf[len++] = c;
                ++cur_;
            } else {
                break;
            }
        }
        if (len == 0) return false;
        buf[len] = '\0';
        char* endPtr = nullptr;
        out = std::strtod(buf, &endPtr);
        return endPtr != buf;
    }

    template <typename T>
    bool ParseNumberArray(std::vector<T>& out) {
        out.clear();
        if (!Consume('[')) return false;
        if (Peek() == ']') {
            ++cur_;
            return true;
        }
        while (cur_ < end_) {
            double val = 0.0;
            if (!ParseDouble(val)) return false;
            out.push_back(static_cast<T>(val));
            if (Consume(',')) continue;
            return Consume(']');
        }
        return false;
    }

    bool ParseNumberMatrix(std::vector<std::vector<float>>& out) {
        out.clear();
        if (!Consume('[')) return false;
        if (Peek() == ']') {
            ++cur_;
            return true;
        }
        while (cur_ < end_) {
            std::vector<float> row;
            if (!ParseNumberArray(row)) return false;
            out.push_back(std::move(row));
            if (Consume(',')) continue;
            return Consume(']');
        }
        return false;
    }

    bool SkipValue() {
        const char ch = Peek();
        if (ch == '"') {
            std::string dummy;
            return ParseString(dummy);
        }
        if (ch == '[') {
            ++cur_;
            if (Peek() == ']') { ++cur_; return true; }
            while (cur_ < end_) {
                if (!SkipValue()) return false;
                if (Consume(',')) continue;
                return Consume(']');
            }
            return false;
        }
        if (ch == '{') {
            ++cur_;
            if (Peek() == '}') { ++cur_; return true; }
            while (cur_ < end_) {
                std::string k;
                if (!ParseString(k) || !Consume(':') || !SkipValue()) return false;
                if (Consume(',')) continue;
                return Consume('}');
            }
            return false;
        }
        if (ch == 't' && end_ - cur_ >= 4 && std::memcmp(cur_, "true", 4) == 0) {
            cur_ += 4;
            return true;
        }
        if (ch == 'f' && end_ - cur_ >= 5 && std::memcmp(cur_, "false", 5) == 0) {
            cur_ += 5;
            return true;
        }
        if (ch == 'n' && end_ - cur_ >= 4 && std::memcmp(cur_, "null", 4) == 0) {
            cur_ += 4;
            return true;
        }
        double dummy = 0.0;
        return ParseDouble(dummy);
    }

private:
    const char* cur_;
    const char* end_;
};

}  // namespace

SolfegeVoiceEngine::SolfegeVoiceEngine(double sampleRate) {
    const double validRate = sampleRate > 8000.0 ? sampleRate : kDefaultSampleRate;
    preparedSampleRate_ = validRate;
    sampleRate_ = validRate;
    controlDt_ = static_cast<double>(kControlBlockSize) / validRate;

    auto fallback = BuildFallbackBank();
    currentNoiseEdges_ = fallback->noiseEdgesHz;
    auto calibration = BuildNoiseCalibration(validRate, currentNoiseEdges_);

    rtBankView_ = fallback->rawView;
    std::memcpy(noiseCoef_, calibration->coef, sizeof(noiseCoef_));
    std::memcpy(noiseNorm_, calibration->norm, sizeof(noiseNorm_));

    retiredBanks_.push_back(std::move(fallback));
    retiredCalibrations_.push_back(std::move(calibration));
}

void SolfegeVoiceEngine::Prepare(double sampleRate) {
    const double validRate = sampleRate > 8000.0 ? sampleRate : kDefaultSampleRate;
    std::vector<double> edges;
    {
        std::lock_guard<std::mutex> lock(producerMutex_);
        if (std::abs(preparedSampleRate_ - validRate) < 1.0) {
            return;
        }
        edges = currentNoiseEdges_;
    }
    auto cal = BuildNoiseCalibration(validRate, edges);
    std::lock_guard<std::mutex> lock(producerMutex_);
    if (std::abs(preparedSampleRate_ - validRate) < 1.0) {
        return;
    }
    preparedSampleRate_ = validRate;
    Command cmd;
    cmd.kind = 3;
    cmd.sampleRate = validRate;
    cmd.noiseCoef = cal->coef;
    cmd.noiseNorm = cal->norm;
    retiredCalibrations_.push_back(std::move(cal));
    externalRing_.Push(cmd);
}

void SolfegeVoiceEngine::LoadVoiceBankJson(const char* jsonData, size_t jsonSize) {
    if (jsonData == nullptr || jsonSize == 0) {
        return;
    }
    auto compiled = ParseVoiceBankJson(jsonData, jsonSize);
    if (!compiled) {
        return;
    }
    double targetRate = kDefaultSampleRate;
    {
        std::lock_guard<std::mutex> lock(producerMutex_);
        targetRate = preparedSampleRate_;
    }
    auto cal = BuildNoiseCalibration(targetRate, compiled->noiseEdgesHz);
    std::lock_guard<std::mutex> lock(producerMutex_);
    currentNoiseEdges_ = compiled->noiseEdgesHz;
    Command cmd;
    cmd.kind = 4;
    cmd.sampleRate = targetRate;
    cmd.bankView = compiled->rawView;
    cmd.noiseCoef = cal->coef;
    cmd.noiseNorm = cal->norm;
    retiredBanks_.push_back(std::move(compiled));
    retiredCalibrations_.push_back(std::move(cal));
    externalRing_.Push(cmd);
}

void SolfegeVoiceEngine::SetVocalSolfege(VocalSolfegeMode mode, double volume) {
    const float clampedVol = std::isfinite(volume) ? static_cast<float>(std::clamp(volume, 0.0, 1.0)) : 0.85f;
    const bool shouldEnable = (mode != VocalSolfegeMode::Off);
    enabledAtomic_.store(shouldEnable, std::memory_order_release);
    volumeAtomic_.store(clampedVol, std::memory_order_release);

    Command cmd;
    cmd.kind = 2;
    cmd.enabled = shouldEnable;
    cmd.volumeGain = clampedVol;
    externalRing_.Push(cmd);
    if (!shouldEnable) {
        Stop();
    }
}

void SolfegeVoiceEngine::SingNote(int midi, const std::string& syllable, double durationSec, double velocity) {
    if (!enabledAtomic_.load(std::memory_order_acquire) || volumeAtomic_.load(std::memory_order_acquire) <= 0.001f) {
        return;
    }
    Command cmd;
    cmd.kind = 0;
    cmd.midi = static_cast<double>(FoldToSingableRegister(midi));
    cmd.syllableIndex = NormalizeSyllableIndex(syllable);
    cmd.durationSec = std::isfinite(durationSec) ? std::clamp(durationSec, 0.07, 10.0) : 0.45;
    cmd.velocity = std::isfinite(velocity) ? std::clamp(velocity, 0.15, 1.0) : 0.8;
    externalRing_.Push(cmd);
}

void SolfegeVoiceEngine::Stop() {
    Command cmd;
    cmd.kind = 1;
    externalRing_.Push(cmd);
}

void SolfegeVoiceEngine::DrainExternalCommands() noexcept {
    externalRing_.Drain([this](const Command& cmd) noexcept {
        switch (cmd.kind) {
            case 0:
                ApplySingCommand(cmd.midi, cmd.syllableIndex, cmd.durationSec, cmd.velocity);
                break;
            case 1:
                ApplyStopCommand();
                break;
            case 2:
                rtEnabled_ = cmd.enabled;
                rtVolumeGain_ = cmd.volumeGain;
                if (!cmd.enabled) {
                    ApplyStopCommand();
                }
                break;
            case 3:
                ApplyCalibrationRealtime(cmd.sampleRate, cmd.noiseCoef, cmd.noiseNorm);
                break;
            case 4:
                if (cmd.bankView.syllables != nullptr && cmd.bankView.syllableCount > 0) {
                    rtBankView_ = cmd.bankView;
                }
                ApplyCalibrationRealtime(cmd.sampleRate, cmd.noiseCoef, cmd.noiseNorm);
                break;
            default:
                break;
        }
    });
}

void SolfegeVoiceEngine::TriggerNoteRealtime(int midi, int syllableIndex, double durationSec, double velocity) noexcept {
    if (!rtEnabled_ || rtVolumeGain_ <= 0.001f) {
        return;
    }
    const int syl = std::clamp(syllableIndex, 0, kSyllableCount - 1);
    const double folded = static_cast<double>(FoldToSingableRegister(midi));
    const double dur = std::isfinite(durationSec) ? std::clamp(durationSec, 0.07, 10.0) : 0.45;
    const double vel = std::isfinite(velocity) ? std::clamp(velocity, 0.15, 1.0) : 0.8;
    ApplySingCommand(folded, syl, dur, vel);
}

void SolfegeVoiceEngine::StopRealtime() noexcept {
    ApplyStopCommand();
}

bool SolfegeVoiceEngine::RenderAddSlice(float* left, float* right, size_t frameCount, float masterGain) noexcept {
    if (frameCount == 0 || left == nullptr) {
        return false;
    }
    const float currentVol = rtEnabled_ ? rtVolumeGain_ : 0.0f;
    const float effectiveGain = currentVol * masterGain;
    if (isIdle_ && !voice_.isOn) {
        renderTimeSec_ += static_cast<double>(frameCount) / sampleRate_;
        return false;
    }

    size_t offset = 0;
    bool produced = false;
    while (offset < frameCount) {
        if (controlRemain_ <= 0) {
            UpdateControl(renderTimeSec_ + static_cast<double>(offset) / sampleRate_);
            controlRemain_ = kControlBlockSize;
        }
        const size_t chunk = std::min(frameCount - offset, static_cast<size_t>(controlRemain_));
        if (!isIdle_ && effectiveGain > 0.0001f) {
            SynthesizeAdd(left, right, offset, chunk, effectiveGain);
            produced = true;
        }
        offset += chunk;
        controlRemain_ -= static_cast<int>(chunk);
    }
    renderTimeSec_ += static_cast<double>(frameCount) / sampleRate_;
    return produced;
}

void SolfegeVoiceEngine::ApplyCalibrationRealtime(double sampleRate, const double* coef, const double* norm) noexcept {
    if (sampleRate > 8000.0) {
        sampleRate_ = sampleRate;
        controlDt_ = static_cast<double>(kControlBlockSize) / sampleRate;
    }
    if (coef != nullptr) {
        std::memcpy(noiseCoef_, coef, sizeof(noiseCoef_));
    }
    if (norm != nullptr) {
        std::memcpy(noiseNorm_, norm, sizeof(noiseNorm_));
    }
}

void SolfegeVoiceEngine::ApplyStopCommand() noexcept {
    voice_.onset.active = false;
    voice_.onset.done = true;
    ReleaseVoice(renderTimeSec_, 0.015);
}

void SolfegeVoiceEngine::ApplySingCommand(double midi, int syllableIndex, double durationSec, double velocity) noexcept {
    const double now = renderTimeSec_;
    const RawBankView& bank = rtBankView_;
    const bool rapid = durationSec < kRapidNoteSec;
    const bool audible = voice_.isOn && voice_.levelState > 0.03;
    const bool isLegato = voice_.isOn && !voice_.isReleased && (voice_.noteEndTime >= now - kLegatoGapSec);

    const int anchorIdx = NearestAnchorIndex(syllableIndex, midi, bank);
    const RawAnchorView* anchor = AnchorView(syllableIndex, anchorIdx, bank);
    if (anchor == nullptr) {
        return;
    }

    double consDur = 0.02;
    if (isLegato) {
        consDur = rapid ? 0.020 : 0.030;
    } else {
        const double votSec = static_cast<double>(anchor->onset.vot) * bank.frameSec;
        const double scale = rapid ? 0.36 : (durationSec < 0.5 ? 0.48 : 0.60);
        consDur = std::max(0.012, std::min(votSec * scale, rapid ? 0.036 : kFullConsonantMaxSec));
    }

    const double targetTime = now + consDur;
    if (isLegato && audible) {
        StartTransition(midi, syllableIndex, durationSec, velocity, now, targetTime, consDur, rapid ? 0.28 : 0.44, rapid, anchorIdx);
    } else if (audible) {
        StartTransition(midi, syllableIndex, durationSec, velocity, now, targetTime, std::max(consDur, 0.024), 0.72, rapid, anchorIdx);
    } else {
        StartOnset(midi, syllableIndex, durationSec, velocity, now, targetTime, consDur, rapid, anchorIdx);
    }
}

void SolfegeVoiceEngine::ReleaseVoice(double now, double tau) noexcept {
    if (!voice_.isOn) return;
    if (voice_.isReleased && voice_.releaseTau <= tau) return;
    if (!voice_.isReleased) {
        voice_.releaseStartTime = now;
    }
    voice_.isReleased = true;
    voice_.releaseTau = tau;
    voice_.levelTarget = 0.0;
    voice_.levelTau = tau;
}

void SolfegeVoiceEngine::SetupNoteCommon(double midi, double durationSec, double velocity, double targetTime) noexcept {
    voice_.noteStartTime = targetTime;
    voice_.noteDuration = durationSec;
    voice_.noteEndTime = targetTime + durationSec;
    voice_.velocity = velocity;
    voice_.levelTarget = 0.55 + 0.45 * velocity;
    voice_.isReleased = false;
    voice_.isOn = true;
    voice_.vibratoRate = 5.0 + 0.3 * NextControlRandom();
    voice_.vibratoStartTime = targetTime + kVibratoDelaySec;
    const double highFactor = ClampD((midi - 64.0) / 10.0, 0.0, 1.0);
    if (durationSec >= kSustainNoteSec) {
        voice_.vibratoMax = (durationSec >= 0.6 ? 22.0 : 16.0) * (1.0 - 0.2 * highFactor);
    } else {
        voice_.vibratoMax = 0.0;
    }
}

void SolfegeVoiceEngine::StartOnset(
    double midi, int syllableIndex, double durationSec, double velocity,
    double now, double targetTime, double consDur, bool rapid, int anchorIndex
) noexcept {
    const bool hadFaintTail = voice_.isOn && voice_.levelState >= 1e-4;
    if (!hadFaintTail) {
        voice_.levelState = 0.0;
        voice_.gainState = 0.0;
        voice_.vibratoDepth = 0.0;
        std::fill_n(harmonicAmp_, kMaxHarmonics + 1, 0.0);
    }
    SetupNoteCommon(midi, durationSec, velocity, targetTime);
    voice_.syllableIndex = syllableIndex;
    voice_.prevSyllableIndex = syllableIndex;
    voice_.morphStart = now;
    voice_.morphDur = 0.0;
    voice_.glideFrom = midi;
    voice_.glideTo = midi;
    voice_.glideStart = now;
    voice_.glideDur = 0.0;
    voice_.levelTau = 0.004;
    voice_.gainTau = 0.0025;

    OnsetState onset;
    onset.active = true;
    onset.done = false;
    onset.syllableIndex = syllableIndex;
    onset.anchorIndex = anchorIndex;
    onset.startTime = now;
    onset.targetTime = targetTime;
    onset.consonantDur = std::max(consDur, 1e-4);
    onset.attackScale = rapid ? 0.60 : (durationSec > 0.5 ? 1.0 : 0.80);
    onset.depth = 1.0;
    onset.noiseDb = rapid ? -9.0 : -6.0;
    onset.isLegato = false;
    voice_.onset = onset;

    ComputeTargetPhases(syllableIndex, midi);
    if (hadFaintTail) {
        for (int k = 0; k <= kMaxHarmonics; ++k) {
            phaseFrom_[k] = std::atan2(phaseSin_[k], phaseCos_[k]);
        }
        voice_.phaseMorphStart = now;
        voice_.phaseMorphDur = 0.02;
        voice_.phaseMorphing = true;
    } else {
        for (int k = 0; k <= kMaxHarmonics; ++k) {
            phaseFrom_[k] = phaseTo_[k];
            phaseCos_[k] = std::cos(phaseTo_[k]);
            phaseSin_[k] = std::sin(phaseTo_[k]);
        }
        voice_.phaseMorphing = false;
        phaseInc_ = kTwoPi * MidiToHz(midi) / sampleRate_;
    }
    isIdle_ = false;
}

void SolfegeVoiceEngine::StartTransition(
    double midi, int syllableIndex, double durationSec, double velocity,
    double now, double targetTime, double consDur, double depth, bool rapid, int anchorIndex
) noexcept {
    const double fromPitch = GlidePitch(now);
    const double interval = std::abs(midi - fromPitch);
    double glideDur = ClampD(0.022 + 0.0025 * interval, 0.022, 0.05);
    if (rapid) glideDur *= 0.85;

    const int oldSyl = voice_.syllableIndex;
    SetupNoteCommon(midi, durationSec, velocity, targetTime);
    voice_.prevSyllableIndex = oldSyl;
    voice_.syllableIndex = syllableIndex;
    voice_.morphStart = now;
    voice_.morphDur = std::max(consDur + 0.025, 0.035);
    voice_.glideFrom = fromPitch;
    voice_.glideTo = midi;
    voice_.glideStart = std::max(now, targetTime - glideDur * 0.5);
    voice_.glideDur = glideDur;
    voice_.levelTau = depth > 0.6 ? 0.015 : 0.006;
    voice_.gainTau = depth > 0.6 ? 0.005 : 0.008;

    OnsetState onset;
    onset.active = true;
    onset.done = false;
    onset.syllableIndex = syllableIndex;
    onset.anchorIndex = anchorIndex;
    onset.startTime = now;
    onset.targetTime = targetTime;
    onset.consonantDur = std::max(consDur, 1e-4);
    onset.attackScale = 0.55;
    onset.depth = depth;
    onset.noiseDb = depth > 0.6 ? -10.0 : (rapid ? -21.0 : -16.0);
    onset.isLegato = true;
    voice_.onset = onset;

    for (int k = 0; k <= kMaxHarmonics; ++k) {
        phaseFrom_[k] = std::atan2(phaseSin_[k], phaseCos_[k]);
    }
    ComputeTargetPhases(syllableIndex, midi);
    voice_.phaseMorphStart = now;
    voice_.phaseMorphDur = voice_.morphDur;
    voice_.phaseMorphing = true;
    isIdle_ = false;
}

void SolfegeVoiceEngine::UpdateControl(double blockTime) noexcept {
    const RawBankView& bank = rtBankView_;
    const double endTime = blockTime + controlDt_;
    const double ctrlSteps = static_cast<double>(kControlBlockSize);

    int kOld = activeHarmonicCount_;
    while (kOld > 0 && harmonicAmp_[kOld] == 0.0) {
        --kOld;
    }

    if (!voice_.isOn) {
        bool anyAmp = false;
        for (int k = 1; k <= kOld; ++k) {
            if (harmonicAmp_[k] != 0.0) anyAmp = true;
            harmonicDeltaAmp_[k] = -harmonicAmp_[k] / ctrlSteps;
        }
        bool anyNoise = false;
        for (int b = 0; b < kNoiseBandCount; ++b) {
            if (std::abs(noiseGain_[b]) > 1e-9) {
                anyNoise = true;
            } else {
                noiseGain_[b] = 0.0;
            }
            deltaNoiseGain_[b] = -noiseGain_[b] / ctrlSteps;
        }
        deltaPhaseInc_ = 0.0;
        activeHarmonicCount_ = kOld;
        noiseActive_ = anyNoise;
        isIdle_ = !anyAmp && !anyNoise;
        return;
    }
    isIdle_ = false;

    const double levelAlpha = 1.0 - std::exp(-controlDt_ / std::max(voice_.levelTau, 1e-4));
    double targetLevel = voice_.levelTarget;
    if (!voice_.isReleased && endTime > voice_.noteStartTime + 0.3) {
        targetLevel *= DbToLinear(-2.5 * std::min(1.0, (endTime - voice_.noteStartTime - 0.3) / 2.0));
    }
    voice_.levelState += (targetLevel - voice_.levelState) * levelAlpha;

    if (!voice_.isReleased && endTime >= voice_.noteEndTime) {
        ReleaseVoice(endTime, voice_.noteDuration < 0.3 ? 0.024 : 0.036);
    }
    if (voice_.isReleased && voice_.levelState < 2e-4 && (endTime - voice_.releaseStartTime) > 0.02) {
        voice_.isOn = false;
        voice_.levelState = 0.0;
        voice_.onset.active = false;
        voice_.onset.done = true;
        UpdateControl(blockTime);
        return;
    }

    double gainDbOffset = 0.0;
    double scoopCents = 0.0;
    bool shapeActive = false;
    double pos = 0.0;
    if (OnsetFramePosition(endTime, bank, pos)) {
        const RawAnchorView* anchor = AnchorView(voice_.onset.syllableIndex, voice_.onset.anchorIndex, bank);
        if (anchor != nullptr && anchor->onset.gainDb != nullptr && anchor->onset.cents != nullptr &&
            anchor->onset.shapeDb != nullptr && anchor->onset.noiseDb != nullptr && anchor->onset.frameCount >= 2) {
            const RawOnsetView& od = anchor->onset;
            const int idx = std::min(static_cast<int>(pos), od.frameCount - 2);
            const double frac = pos - static_cast<double>(idx);
            const double postVot = static_cast<double>(od.frameCount - 1 - od.vot);
            const double fadeIn = postVot > 0.0
                ? (1.0 - Smoothstep(((pos - static_cast<double>(od.vot)) / postVot) * 1.25 - 0.25))
                : 1.0;
            const double legWin = (voice_.onset.isLegato && pos < static_cast<double>(od.vot))
                ? Smoothstep(pos / std::max(static_cast<double>(od.vot) * 0.45, 1e-3))
                : 1.0;
            const double weight = (pos < static_cast<double>(od.vot) ? 1.0 : fadeIn) * legWin;
            const double depth = voice_.onset.depth;

            const double gVal = od.gainDb[idx] + (od.gainDb[idx + 1] - od.gainDb[idx]) * frac;
            gainDbOffset = gVal * weight * depth;

            if (!voice_.onset.isLegato && pos >= static_cast<double>(od.vot)) {
                const double cVal = od.cents[idx] + (od.cents[idx + 1] - od.cents[idx]) * frac;
                scoopCents = 0.5 * weight * cVal;
            }

            const int dBase = idx * kShapeBandCount;
            const int dNext = (idx + 1) * kShapeBandCount;
            for (int b = 0; b < kShapeBandCount; ++b) {
                const double d0 = od.shapeDb[dBase + b];
                const double d1 = od.shapeDb[dNext + b];
                shapeScratch_[b] = (d0 + (d1 - d0) * frac) * weight * depth;
            }
            shapeActive = true;

            const int nBase = idx * kNoiseBandCount;
            const int nNext = (idx + 1) * kNoiseBandCount;
            const double noiseWeight = pos < static_cast<double>(od.vot) ? legWin : weight;
            const double noiseWeightDb = 20.0 * std::log10(std::max(noiseWeight, 1e-3));
            for (int b = 0; b < kNoiseBandCount; ++b) {
                const double n0 = od.noiseDb[nBase + b];
                const double n1 = od.noiseDb[nNext + b];
                const double topAtten = (b == kNoiseBandCount - 1) ? -6.0 : 0.0;
                noiseDbScratch_[b] = (n0 + (n1 - n0) * frac) + voice_.onset.noiseDb + topAtten + noiseWeightDb;
            }
        } else {
            std::fill_n(noiseDbScratch_, kNoiseBandCount, -120.0);
        }
    } else {
        std::fill_n(noiseDbScratch_, kNoiseBandCount, -120.0);
    }

    const double pitchBase = GlidePitch(endTime);
    const double vibTarget = endTime < voice_.vibratoStartTime
        ? 0.0
        : voice_.vibratoMax * Smoothstep((endTime - voice_.vibratoStartTime) / kVibratoRampSec);
    voice_.vibratoDepth += (vibTarget - voice_.vibratoDepth) * (1.0 - std::exp(-controlDt_ / 0.05));
    voice_.vibratoPhase += kTwoPi * voice_.vibratoRate * controlDt_;
    if (voice_.vibratoPhase > kTwoPi) voice_.vibratoPhase -= kTwoPi;

    driftPhase0_ += kTwoPi * 0.73 * controlDt_;
    driftPhase1_ += kTwoPi * 1.37 * controlDt_;
    driftPhase2_ += kTwoPi * 3.10 * controlDt_;
    if (driftPhase0_ > kTwoPi) driftPhase0_ -= kTwoPi;
    if (driftPhase1_ > kTwoPi) driftPhase1_ -= kTwoPi;
    if (driftPhase2_ > kTwoPi) driftPhase2_ -= kTwoPi;

    const double driftCents = 2.0 * std::sin(driftPhase0_) + 1.4 * std::sin(driftPhase1_) + 0.6 * std::sin(driftPhase2_);
    const double releaseFall = voice_.isReleased ? (-18.0 * (1.0 - std::exp(-(endTime - voice_.releaseStartTime) / 0.06))) : 0.0;
    const double pitch = pitchBase + (scoopCents + driftCents + voice_.vibratoDepth * std::sin(voice_.vibratoPhase) + releaseFall) / 100.0;
    const double f0 = MidiToHz(pitch);
    const double f0Base = MidiToHz(pitchBase);

    const double morphRatio = voice_.morphDur > 0.0 ? Smoothstep((endTime - voice_.morphStart) / voice_.morphDur) : 1.0;
    const RegisterPair regCur = LookupRegister(voice_.syllableIndex, pitchBase, bank);
    const bool isMorphing = morphRatio < 1.0 && voice_.prevSyllableIndex != voice_.syllableIndex;
    const RegisterPair regPrev = isMorphing ? LookupRegister(voice_.prevSyllableIndex, pitchBase, bank) : regCur;
    const double lowPeak = isMorphing ? (regPrev.lowPeakDb + (regCur.lowPeakDb - regPrev.lowPeakDb) * morphRatio) : regCur.lowPeakDb;
    const double f1Tune = ClampD((f0Base - 250.0) / 120.0, 0.0, 1.0);

    if (voice_.phaseMorphing) {
        const double pm = voice_.phaseMorphDur > 0.0 ? Smoothstep((endTime - voice_.phaseMorphStart) / voice_.phaseMorphDur) : 1.0;
        for (int k = 1; k <= kMaxHarmonics; ++k) {
            double diff = phaseTo_[k] - phaseFrom_[k];
            diff -= kTwoPi * std::round(diff / kTwoPi);
            const double ph = phaseFrom_[k] + diff * pm;
            phaseCos_[k] = std::cos(ph);
            phaseSin_[k] = std::sin(ph);
        }
        if (pm >= 1.0) {
            voice_.phaseMorphing = false;
        }
    }

    auto highFreqTaper = [](double freq) noexcept -> double {
        if (freq <= kHarmonicTaperHz) return 1.0;
        const double r = (freq - kHarmonicTaperHz) / (kHarmonicMaxHz - kHarmonicTaperHz);
        return r >= 1.0 ? 0.0 : (0.5 + 0.5 * std::cos(kPi * r));
    };

    auto chestTilt = [](double freq, double p) noexcept -> double {
        const double hi = Smoothstep((p - 61.0) / 13.0);
        if (hi <= 0.0 || freq <= 2000.0) return 0.0;
        return -hi * 7.5 * std::log2(freq / 2000.0);
    };

    const double nyquistLimit = std::min(kHarmonicMaxHz, sampleRate_ * 0.45);
    const int kNew = std::min(kMaxHarmonics, static_cast<int>(std::floor(nyquistLimit / std::max(f0, 40.0))));
    const int kBase = std::min(kMaxHarmonics, static_cast<int>(std::floor(nyquistLimit / std::max(f0Base, 40.0))));

    double normPower = 0.0;
    for (int k = 1; k <= kBase; ++k) {
        const double freq = static_cast<double>(k) * f0Base;
        double envDb = RegisterEnvDb(regCur, freq, bank);
        if (isMorphing) {
            const double prevDb = RegisterEnvDb(regPrev, freq, bank);
            envDb = prevDb + (envDb - prevDb) * morphRatio;
        }
        envDb += chestTilt(freq, pitchBase);
        if (k == 1 && f1Tune > 0.0) {
            envDb = std::max(envDb, envDb + (lowPeak - 3.0 - envDb) * f1Tune);
        }
        const double ampVal = DbToLinear(envDb) * highFreqTaper(freq);
        normPower += 0.5 * ampVal * ampVal;
    }

    const double normFactor = normPower > 1e-12 ? (1.0 / std::sqrt(normPower)) : 0.0;
    const double shimmer = 1.0 + 0.012 * std::sin(driftPhase1_ * 2.3 + 0.7);
    const double gainTarget = voice_.levelState * DbToLinear(gainDbOffset) * normFactor * kOutputScale * shimmer;
    voice_.gainState += (gainTarget - voice_.gainState) * (1.0 - std::exp(-controlDt_ / std::max(voice_.gainTau, 1e-4)));
    const double gain = voice_.gainState;

    const int loopMax = std::max(kOld, kNew);
    for (int k = 1; k <= loopMax; ++k) {
        double targetAmp = 0.0;
        if (k <= kNew) {
            const double freq = static_cast<double>(k) * f0;
            double envDb = RegisterEnvDb(regCur, freq, bank);
            if (isMorphing) {
                const double prevDb = RegisterEnvDb(regPrev, freq, bank);
                envDb = prevDb + (envDb - prevDb) * morphRatio;
            }
            envDb += chestTilt(freq, pitchBase);
            if (k == 1 && f1Tune > 0.0) {
                envDb = std::max(envDb, envDb + (lowPeak - 3.0 - envDb) * f1Tune);
            }
            if (shapeActive) {
                double sp = (std::log2(std::max(freq, 20.0)) - bank.shapeLog0) / bank.shapeStep - 0.5;
                sp = ClampD(sp, 0.0, static_cast<double>(kShapeBandCount - 1));
                const int si = std::min(static_cast<int>(sp), kShapeBandCount - 2);
                const double sf = sp - static_cast<double>(si);
                envDb += shapeScratch_[si] + (shapeScratch_[si + 1] - shapeScratch_[si]) * sf;
            }
            targetAmp = DbToLinear(envDb) * highFreqTaper(freq) * gain;
        }
        harmonicDeltaAmp_[k] = (targetAmp - harmonicAmp_[k]) / ctrlSteps;
    }
    activeHarmonicCount_ = loopMax;

    const double noiseBase = voice_.levelState * kOutputScale;
    const double airScale = std::min(1.0, gain / std::max(normFactor * kOutputScale, 1e-9));
    const double airLin = DbToLinear(kAirDb) * airScale;
    bool anyNoise = false;
    for (int b = 0; b < kNoiseBandCount; ++b) {
        double lin = DbToLinear(noiseDbScratch_[b]);
        if (b >= 3 && b <= 6) {
            lin += airLin;
        }
        const double target = lin * noiseBase * noiseNorm_[b];
        deltaNoiseGain_[b] = (target - noiseGain_[b]) / ctrlSteps;
        if (target > 1e-6 || noiseGain_[b] > 1e-6) {
            anyNoise = true;
        }
    }
    noiseActive_ = anyNoise;
    const double incTarget = kTwoPi * f0 / sampleRate_;
    deltaPhaseInc_ = (incTarget - phaseInc_) / ctrlSteps;
}

void SolfegeVoiceEngine::SynthesizeAdd(float* left, float* right, size_t start, size_t length, float gain) noexcept {
    const int harmonicLimit = activeHarmonicCount_;
    double curPhase = phase_;
    double curInc = phaseInc_;
    const double dInc = deltaPhaseInc_;
    const bool noiseOn = noiseActive_;
    uint32_t seed = noiseSeed_;
    const double gainD = static_cast<double>(gain);

    for (size_t idx = 0; idx < length; ++idx) {
        curInc += dInc;
        curPhase += curInc;
        if (curPhase > kTwoPi) curPhase -= kTwoPi;

        const double cos1 = std::cos(curPhase);
        const double sin1 = std::sin(curPhase);
        double re = cos1;
        double im = sin1;
        double acc = 0.0;

        for (int k = 1; k <= harmonicLimit; ++k) {
            const double a = harmonicAmp_[k];
            acc += a * (phaseCos_[k] * re - phaseSin_[k] * im);
            harmonicAmp_[k] = a + harmonicDeltaAmp_[k];
            const double nextRe = re * cos1 - im * sin1;
            im = re * sin1 + im * cos1;
            re = nextRe;
        }

        if (noiseOn) {
            seed ^= seed << 13;
            seed ^= seed >> 17;
            seed ^= seed << 5;
            const double white = (static_cast<double>(seed) / 4294967296.0) * 2.0 - 1.0;
            for (int b = 0; b < kNoiseBandCount; ++b) {
                const int co = b * 5;
                const int so = b * 2;
                const double y = noiseCoef_[co] * white + noiseState_[so];
                noiseState_[so] = noiseCoef_[co + 1] * white - noiseCoef_[co + 3] * y + noiseState_[so + 1];
                noiseState_[so + 1] = noiseCoef_[co + 2] * white - noiseCoef_[co + 4] * y;
                acc += y * noiseGain_[b];
                noiseGain_[b] += deltaNoiseGain_[b];
            }
        }

        const float out = static_cast<float>(acc * gainD);
        const size_t outIdx = start + idx;
        left[outIdx] += out;
        if (right != nullptr) {
            right[outIdx] += out;
        }
    }

    phase_ = curPhase;
    phaseInc_ = curInc;
    noiseSeed_ = seed;

    for (int k = 1; k <= harmonicLimit; ++k) {
        if (std::abs(harmonicAmp_[k]) < 1e-12) {
            harmonicAmp_[k] = 0.0;
        }
    }
}

double SolfegeVoiceEngine::GlidePitch(double timeSec) const noexcept {
    if (voice_.glideDur <= 0.0 || timeSec >= voice_.glideStart + voice_.glideDur) {
        return voice_.glideTo;
    }
    if (timeSec <= voice_.glideStart) {
        return voice_.glideFrom;
    }
    const double ratio = (timeSec - voice_.glideStart) / voice_.glideDur;
    return voice_.glideFrom + (voice_.glideTo - voice_.glideFrom) * (0.5 - 0.5 * std::cos(kPi * ratio));
}

const SolfegeVoiceEngine::RawAnchorView* SolfegeVoiceEngine::AnchorView(int syllableIndex, int anchorIndex, const RawBankView& bank) const noexcept {
    if (bank.syllables == nullptr || syllableIndex < 0 || syllableIndex >= bank.syllableCount) {
        return nullptr;
    }
    const RawSyllableView& syl = bank.syllables[syllableIndex];
    if (syl.anchors == nullptr || syl.count <= 0) {
        return nullptr;
    }
    const int idx = std::clamp(anchorIndex, 0, syl.count - 1);
    return &syl.anchors[idx];
}

int SolfegeVoiceEngine::NearestAnchorIndex(int syllableIndex, double midi, const RawBankView& bank) const noexcept {
    if (bank.syllables == nullptr || syllableIndex < 0 || syllableIndex >= bank.syllableCount) {
        return 0;
    }
    const RawSyllableView& syl = bank.syllables[syllableIndex];
    if (syl.anchors == nullptr || syl.count <= 0) {
        return 0;
    }
    int best = 0;
    double bestDist = std::abs(syl.anchors[0].midi - midi);
    for (int i = 1; i < syl.count; ++i) {
        const double d = std::abs(syl.anchors[i].midi - midi);
        if (d < bestDist) {
            bestDist = d;
            best = i;
        }
    }
    return best;
}

SolfegeVoiceEngine::RegisterPair SolfegeVoiceEngine::LookupRegister(int syllableIndex, double pitch, const RawBankView& bank) const noexcept {
    RegisterPair pair;
    pair.syllableIndex = syllableIndex;
    if (bank.syllables == nullptr || syllableIndex < 0 || syllableIndex >= bank.syllableCount) {
        return pair;
    }
    const RawSyllableView& syl = bank.syllables[syllableIndex];
    if (syl.anchors == nullptr || syl.count <= 0) {
        return pair;
    }
    if (syl.count == 1 || pitch <= syl.anchors[0].midi) {
        pair.indexA = pair.indexB = 0;
        pair.lowPeakDb = syl.anchors[0].lowPeakDb;
        return pair;
    }
    const int last = syl.count - 1;
    if (pitch >= syl.anchors[last].midi) {
        pair.indexA = pair.indexB = last;
        pair.lowPeakDb = syl.anchors[last].lowPeakDb;
        return pair;
    }
    int idx = 0;
    while (idx < last - 1 && pitch > syl.anchors[idx + 1].midi) {
        ++idx;
    }
    const double span = std::max(0.001, syl.anchors[idx + 1].midi - syl.anchors[idx].midi);
    pair.indexA = idx;
    pair.indexB = idx + 1;
    pair.weight = (pitch - syl.anchors[idx].midi) / span;
    pair.lowPeakDb = syl.anchors[idx].lowPeakDb + (syl.anchors[idx + 1].lowPeakDb - syl.anchors[idx].lowPeakDb) * pair.weight;
    return pair;
}

double SolfegeVoiceEngine::EnvelopeDb(const RawAnchorView& anchor, double freq, const RawBankView& bank) const noexcept {
    if (anchor.env == nullptr || anchor.envLength < 2) {
        return -60.0;
    }
    if (freq >= bank.maxHz) {
        return anchor.env[anchor.envLength - 1] - 12.0 * std::log2(freq / bank.maxHz);
    }
    const double x = std::max(0.0, freq / bank.envStepHz);
    const int idx = std::min(static_cast<int>(x), anchor.envLength - 2);
    const double frac = x - static_cast<double>(idx);
    return anchor.env[idx] + (anchor.env[idx + 1] - anchor.env[idx]) * frac;
}

double SolfegeVoiceEngine::RegisterEnvDb(const RegisterPair& reg, double freq, const RawBankView& bank) const noexcept {
    const RawAnchorView* a = AnchorView(reg.syllableIndex, reg.indexA, bank);
    if (a == nullptr) return -60.0;
    const double ea = EnvelopeDb(*a, freq, bank);
    if (reg.weight == 0.0) return ea;
    const RawAnchorView* b = AnchorView(reg.syllableIndex, reg.indexB, bank);
    if (b == nullptr) return ea;
    const double eb = EnvelopeDb(*b, freq, bank);
    return ea + (eb - ea) * reg.weight;
}

bool SolfegeVoiceEngine::OnsetFramePosition(double timeSec, const RawBankView& bank, double& outPos) noexcept {
    if (!voice_.onset.active || voice_.onset.done) return false;
    const RawAnchorView* anchor = AnchorView(voice_.onset.syllableIndex, voice_.onset.anchorIndex, bank);
    if (anchor == nullptr) return false;
    const RawOnsetView& src = anchor->onset;
    double pos = 0.0;
    if (timeSec < voice_.onset.targetTime) {
        pos = static_cast<double>(src.vot) * (timeSec - voice_.onset.startTime) / voice_.onset.consonantDur;
        if (pos < 0.0) pos = 0.0;
    } else {
        pos = static_cast<double>(src.vot) + (timeSec - voice_.onset.targetTime) / (bank.frameSec * voice_.onset.attackScale);
    }
    if (pos >= static_cast<double>(src.frameCount - 1)) {
        voice_.onset.done = true;
        voice_.onset.active = false;
        return false;
    }
    outPos = pos;
    return true;
}

void SolfegeVoiceEngine::ComputeTargetPhases(int syllableIndex, double pitch) noexcept {
    const RawBankView& bank = rtBankView_;
    const RegisterPair reg = LookupRegister(syllableIndex, pitch, bank);
    const int n = kPhaseFFTSize;
    const int half = n >> 1;

    auto chestTilt = [](double freq, double p) noexcept -> double {
        const double hi = Smoothstep((p - 61.0) / 13.0);
        if (hi <= 0.0 || freq <= 2000.0) return 0.0;
        return -hi * 7.5 * std::log2(freq / 2000.0);
    };

    for (int b = 0; b <= half; ++b) {
        const double freq = static_cast<double>(b) * sampleRate_ / static_cast<double>(n);
        double db = RegisterEnvDb(reg, std::max(freq, 20.0), bank) + chestTilt(freq, pitch);
        if (db < -90.0) db = -90.0;
        const double val = db * kLn10Over20;
        fftRe_[b] = val;
        fftIm_[b] = 0.0;
        if (b > 0 && b < half) {
            fftRe_[n - b] = val;
            fftIm_[n - b] = 0.0;
        }
    }

    Radix2FFT(fftRe_, fftIm_, n, true);
    for (int i = 0; i < n; ++i) {
        fftIm_[i] = 0.0;
        if (i > 0 && i < half) {
            fftRe_[i] *= 2.0;
        } else if (i > half) {
            fftRe_[i] = 0.0;
        }
    }
    Radix2FFT(fftRe_, fftIm_, n, false);

    const double f0 = MidiToHz(pitch);
    for (int k = 1; k <= kMaxHarmonics; ++k) {
        const double pos = std::min((static_cast<double>(k) * f0 * static_cast<double>(n)) / sampleRate_, static_cast<double>(half - 1));
        const int idx = static_cast<int>(pos);
        const double frac = pos - static_cast<double>(idx);
        phaseTo_[k] = fftIm_[idx] + (fftIm_[idx + 1] - fftIm_[idx]) * frac;
    }
}

double SolfegeVoiceEngine::NextControlRandom() noexcept {
    controlRngSeed_ ^= controlRngSeed_ << 13;
    controlRngSeed_ ^= controlRngSeed_ >> 17;
    controlRngSeed_ ^= controlRngSeed_ << 5;
    return static_cast<double>(controlRngSeed_) / 4294967296.0;
}

void SolfegeVoiceEngine::Radix2FFT(double* re, double* im, int count, bool inverse) noexcept {
    int j = 0;
    for (int i = 1; i < count; ++i) {
        int bit = count >> 1;
        while ((j & bit) != 0) {
            j ^= bit;
            bit >>= 1;
        }
        j ^= bit;
        if (i < j) {
            std::swap(re[i], re[j]);
            std::swap(im[i], im[j]);
        }
    }
    for (int len = 2; len <= count; len <<= 1) {
        const double angle = (inverse ? 2.0 : -2.0) * kPi / static_cast<double>(len);
        const double wr = std::cos(angle);
        const double wi = std::sin(angle);
        const int half = len >> 1;
        for (int i = 0; i < count; i += len) {
            double cr = 1.0;
            double ci = 0.0;
            for (int k = 0; k < half; ++k) {
                const int upper = i + k + half;
                const int lower = i + k;
                const double tr = re[upper] * cr - im[upper] * ci;
                const double ti = re[upper] * ci + im[upper] * cr;
                re[upper] = re[lower] - tr;
                im[upper] = im[lower] - ti;
                re[lower] += tr;
                im[lower] += ti;
                const double nextCr = cr * wr - ci * wi;
                ci = cr * wi + ci * wr;
                cr = nextCr;
            }
        }
    }
    if (inverse) {
        const double invN = 1.0 / static_cast<double>(count);
        for (int i = 0; i < count; ++i) {
            re[i] *= invN;
            im[i] *= invN;
        }
    }
}

int SolfegeVoiceEngine::FoldToSingableRegister(int midi) noexcept {
    int folded = midi;
    while (folded < 48) folded += 12;
    while (folded > 77) folded -= 12;
    return folded;
}

int SolfegeVoiceEngine::NormalizeSyllableIndex(const std::string& raw) noexcept {
    std::string cleaned;
    cleaned.reserve(raw.size());
    for (char ch : raw) {
        if (ch == ' ' || ch == '\t' || ch == '\r' || ch == '\n' || ch == '#' || ch == 'b') continue;
        cleaned.push_back(static_cast<char>(std::tolower(static_cast<unsigned char>(ch))));
    }
    if (cleaned == "do" || cleaned == "di" || cleaned == "1" || cleaned.rfind("do", 0) == 0 || cleaned.rfind("di", 0) == 0) return 0;
    if (cleaned == "re" || cleaned == "ra" || cleaned == "ri" || cleaned == "2" || cleaned.rfind("re", 0) == 0 || cleaned.rfind("ra", 0) == 0) return 1;
    if (cleaned == "mi" || cleaned == "me" || cleaned == "3" || cleaned.rfind("mi", 0) == 0 || cleaned.rfind("me", 0) == 0) return 2;
    if (cleaned == "fa" || cleaned == "fi" || cleaned == "4" || cleaned.rfind("fa", 0) == 0 || cleaned.rfind("fi", 0) == 0) return 3;
    if (cleaned == "sol" || cleaned == "so" || cleaned == "se" || cleaned == "5" || cleaned.rfind("so", 0) == 0 || cleaned.rfind("se", 0) == 0) return 4;
    if (cleaned == "la" || cleaned == "le" || cleaned == "li" || cleaned == "6" || cleaned.rfind("la", 0) == 0 || cleaned.rfind("le", 0) == 0) return 5;
    if (cleaned == "si" || cleaned == "ti" || cleaned == "te" || cleaned == "7" || cleaned.rfind("si", 0) == 0 || cleaned.rfind("ti", 0) == 0 || cleaned.rfind("te", 0) == 0) return 6;
    return 0;
}

std::unique_ptr<SolfegeVoiceEngine::CompiledNoiseCalibration> SolfegeVoiceEngine::BuildNoiseCalibration(
    double sampleRate, const std::vector<double>& edges
) {
    auto cal = std::make_unique<CompiledNoiseCalibration>();
    cal->sampleRate = sampleRate;
    std::fill_n(cal->norm, kNoiseBandCount, 1.0);
    if (edges.size() < static_cast<size_t>(kNoiseBandCount + 1)) {
        return cal;
    }
    for (int b = 0; b < kNoiseBandCount; ++b) {
        const double lo = edges[static_cast<size_t>(b)];
        const double hi = std::min(edges[static_cast<size_t>(b + 1)], sampleRate * 0.45);
        const double fc = std::sqrt(lo * std::max(hi, lo * 1.2));
        const double q = ClampD(fc / std::max(hi - lo, 50.0), 0.5, 8.0);
        const double w0 = kTwoPi * std::min(fc, sampleRate * 0.45) / sampleRate;
        const double alpha = std::sin(w0) / (2.0 * q);
        const double a0 = 1.0 + alpha;
        const int co = b * 5;
        cal->coef[co] = alpha / a0;
        cal->coef[co + 1] = 0.0;
        cal->coef[co + 2] = -alpha / a0;
        cal->coef[co + 3] = (-2.0 * std::cos(w0)) / a0;
        cal->coef[co + 4] = (1.0 - alpha) / a0;

        double z1 = 0.0;
        double z2 = 0.0;
        double acc = 0.0;
        uint32_t seed = static_cast<uint32_t>(1234 + b);
        const int count = 4096;
        for (int i = 0; i < count; ++i) {
            seed ^= seed << 13;
            seed ^= seed >> 17;
            seed ^= seed << 5;
            const double x = (static_cast<double>(seed) / 4294967296.0) * 2.0 - 1.0;
            const double y = cal->coef[co] * x + z1;
            z1 = cal->coef[co + 1] * x - cal->coef[co + 3] * y + z2;
            z2 = cal->coef[co + 2] * x - cal->coef[co + 4] * y;
            if (i > 512) {
                acc += y * y;
            }
        }
        const double rms = std::sqrt(acc / static_cast<double>(count - 513));
        cal->norm[b] = rms > 1e-9 ? (1.0 / rms) : 0.0;
    }
    return cal;
}

void SolfegeVoiceEngine::FinalizeBankViews(CompiledVoiceBank& bank, const std::vector<double>& shapeEdges) {
    bank.maxHz = static_cast<double>(std::max(1, bank.envBins - 1)) * bank.envStepHz;
    const double firstEdge = shapeEdges.empty() ? 90.0 : shapeEdges.front();
    const double lastEdge = shapeEdges.empty() ? 7000.0 : shapeEdges.back();
    bank.shapeLog0 = std::log2(std::max(firstEdge, 20.0));
    bank.shapeStep = (std::log2(std::max(lastEdge, firstEdge + 1.0)) - bank.shapeLog0) / static_cast<double>(kShapeBandCount);

    bank.rawAnchors.clear();
    bank.rawAnchors.resize(bank.anchorsBySyllable.size());
    bank.rawSyllables.clear();
    bank.rawSyllables.resize(bank.anchorsBySyllable.size());

    for (size_t s = 0; s < bank.anchorsBySyllable.size(); ++s) {
        auto& list = bank.anchorsBySyllable[s];
        std::sort(list.begin(), list.end(), [](const CompiledAnchor& a, const CompiledAnchor& b) {
            return a.midi < b.midi;
        });
        auto& rawList = bank.rawAnchors[s];
        rawList.resize(list.size());
        for (size_t a = 0; a < list.size(); ++a) {
            const CompiledAnchor& anchor = list[a];
            RawAnchorView view;
            view.midi = anchor.midi;
            view.envLength = static_cast<int>(anchor.env.size());
            view.env = anchor.env.data();
            view.lowPeakDb = anchor.lowPeakDb;
            view.onset.frameCount = anchor.onset.frameCount;
            view.onset.vot = anchor.onset.vot;
            view.onset.gainDb = anchor.onset.gainDb.data();
            view.onset.cents = anchor.onset.cents.data();
            view.onset.shapeDb = anchor.onset.shapeFlat.data();
            view.onset.noiseDb = anchor.onset.noiseFlat.data();
            rawList[a] = view;
        }
        bank.rawSyllables[s].anchors = rawList.empty() ? nullptr : rawList.data();
        bank.rawSyllables[s].count = static_cast<int>(rawList.size());
    }

    bank.rawView.envStepHz = bank.envStepHz;
    bank.rawView.envBins = bank.envBins;
    bank.rawView.maxHz = bank.maxHz;
    bank.rawView.frameSec = bank.frameSec;
    bank.rawView.shapeLog0 = bank.shapeLog0;
    bank.rawView.shapeStep = bank.shapeStep;
    bank.rawView.syllables = bank.rawSyllables.empty() ? nullptr : bank.rawSyllables.data();
    bank.rawView.syllableCount = static_cast<int>(bank.rawSyllables.size());
}

std::unique_ptr<SolfegeVoiceEngine::CompiledVoiceBank> SolfegeVoiceEngine::BuildFallbackBank() {
    auto bank = std::make_unique<CompiledVoiceBank>();
    bank->envStepHz = 40.0;
    bank->envBins = 176;
    bank->frameSec = 0.005;
    std::vector<double> shapeEdges = {
        90, 118.1, 155.1, 203.6, 267.3, 350.9, 460.6, 604.6, 793.7,
        1042, 1367.8, 1795.6, 2357.1, 3094.3, 4062, 5332.4, 7000
    };
    bank->noiseEdgesHz = { 250, 600, 1000, 1600, 2400, 3400, 4700, 6200, 8500 };

    static constexpr double kFormants[7][3] = {
        { 460.0,  860.0, 2500.0 },  // do
        { 500.0, 1850.0, 2650.0 },  // re
        { 310.0, 2250.0, 3050.0 },  // mi
        { 710.0, 1180.0, 2550.0 },  // fa
        { 480.0,  900.0, 2500.0 },  // sol
        { 730.0, 1220.0, 2600.0 },  // la
        { 320.0, 2280.0, 3100.0 },  // si
    };

    bank->anchorsBySyllable.resize(kSyllableCount);
    for (int s = 0; s < kSyllableCount; ++s) {
        CompiledAnchor anchor;
        anchor.midi = 62.0;
        anchor.env.resize(static_cast<size_t>(bank->envBins), -60.0f);
        double lowPeak = -200.0;
        for (int bin = 0; bin < bank->envBins; ++bin) {
            const double hz = static_cast<double>(bin) * bank->envStepHz;
            const double p1 = FormantPeak(hz, kFormants[s][0], 95.0, 1.0);
            const double p2 = FormantPeak(hz, kFormants[s][1], 140.0, 0.55);
            const double p3 = FormantPeak(hz, kFormants[s][2], 210.0, 0.22);
            const double tilt = hz > 400.0 ? std::pow(400.0 / hz, 0.85) : 1.0;
            const double mag = std::max(1e-4, (p1 + p2 + p3) * tilt);
            const float db = static_cast<float>(20.0 * std::log10(mag));
            anchor.env[static_cast<size_t>(bin)] = db;
            if (hz >= 200.0 && hz <= 1100.0 && db > lowPeak) {
                lowPeak = db;
            }
        }
        anchor.lowPeakDb = lowPeak > -199.0 ? lowPeak : -12.0;
        anchor.onset.frameCount = 8;
        anchor.onset.vot = 2;
        anchor.onset.gainDb = { -24.0f, -14.0f, -6.0f, -2.0f, 0.0f, 0.0f, 0.0f, 0.0f };
        anchor.onset.cents.assign(8, 0.0f);
        anchor.onset.shapeFlat.assign(8 * kShapeBandCount, 0.0f);
        anchor.onset.noiseFlat.assign(8 * kNoiseBandCount, -70.0f);
        bank->anchorsBySyllable[static_cast<size_t>(s)].push_back(std::move(anchor));
    }

    FinalizeBankViews(*bank, shapeEdges);
    return bank;
}

std::unique_ptr<SolfegeVoiceEngine::CompiledVoiceBank> SolfegeVoiceEngine::ParseVoiceBankJson(const char* data, size_t size) {
    MiniJson json(data, size);
    if (!json.Consume('{')) {
        return nullptr;
    }

    auto fallback = BuildFallbackBank();
    auto bank = std::make_unique<CompiledVoiceBank>();
    bank->envStepHz = 40.0;
    bank->envBins = 176;
    bank->frameSec = 0.005;
    std::vector<double> shapeEdges = {
        90, 118.1, 155.1, 203.6, 267.3, 350.9, 460.6, 604.6, 793.7,
        1042, 1367.8, 1795.6, 2357.1, 3094.3, 4062, 5332.4, 7000
    };
    bank->noiseEdgesHz = { 250, 600, 1000, 1600, 2400, 3400, 4700, 6200, 8500 };
    bank->anchorsBySyllable = fallback->anchorsBySyllable;

    bool parsedAnySyllable = false;
    while (json.Peek() != '}' && json.Peek() != '\0') {
        std::string key;
        if (!json.ParseString(key) || !json.Consume(':')) {
            return nullptr;
        }
        if (key == "envStepHz") {
            if (!json.ParseDouble(bank->envStepHz)) return nullptr;
        } else if (key == "envBins") {
            double v = 176.0;
            if (!json.ParseDouble(v)) return nullptr;
            bank->envBins = std::max(2, static_cast<int>(std::lround(v)));
        } else if (key == "frameSec") {
            if (!json.ParseDouble(bank->frameSec)) return nullptr;
        } else if (key == "shapeEdgesHz") {
            if (!json.ParseNumberArray(shapeEdges)) return nullptr;
        } else if (key == "noiseEdgesHz") {
            if (!json.ParseNumberArray(bank->noiseEdgesHz)) return nullptr;
        } else if (key == "syllables") {
            if (!json.Consume('{')) return nullptr;
            while (json.Peek() != '}' && json.Peek() != '\0') {
                std::string sylKey;
                if (!json.ParseString(sylKey) || !json.Consume(':')) return nullptr;
                int sylIdx = -1;
                for (int i = 0; i < kSyllableCount; ++i) {
                    if (sylKey == kSyllableNames[i]) {
                        sylIdx = i;
                        break;
                    }
                }
                if (sylIdx < 0) {
                    if (!json.SkipValue()) return nullptr;
                } else {
                    if (!json.Consume('[')) return nullptr;
                    std::vector<CompiledAnchor> list;
                    while (json.Peek() != ']' && json.Peek() != '\0') {
                        if (!json.Consume('{')) return nullptr;
                        CompiledAnchor anchor;
                        std::vector<std::vector<float>> dRows;
                        std::vector<std::vector<float>> nRows;
                        while (json.Peek() != '}' && json.Peek() != '\0') {
                            std::string ak;
                            if (!json.ParseString(ak) || !json.Consume(':')) return nullptr;
                            if (ak == "midi") {
                                if (!json.ParseDouble(anchor.midi)) return nullptr;
                            } else if (ak == "env") {
                                if (!json.ParseNumberArray(anchor.env)) return nullptr;
                            } else if (ak == "onset") {
                                if (!json.Consume('{')) return nullptr;
                                while (json.Peek() != '}' && json.Peek() != '\0') {
                                    std::string ok;
                                    if (!json.ParseString(ok) || !json.Consume(':')) return nullptr;
                                    if (ok == "vot") {
                                        double v = 0.0;
                                        if (!json.ParseDouble(v)) return nullptr;
                                        anchor.onset.vot = static_cast<int>(std::lround(v));
                                    } else if (ok == "g") {
                                        if (!json.ParseNumberArray(anchor.onset.gainDb)) return nullptr;
                                    } else if (ok == "c") {
                                        if (!json.ParseNumberArray(anchor.onset.cents)) return nullptr;
                                    } else if (ok == "d") {
                                        if (!json.ParseNumberMatrix(dRows)) return nullptr;
                                    } else if (ok == "n") {
                                        if (!json.ParseNumberMatrix(nRows)) return nullptr;
                                    } else {
                                        if (!json.SkipValue()) return nullptr;
                                    }
                                    json.Consume(',');
                                }
                                if (!json.Consume('}')) return nullptr;
                            } else {
                                if (!json.SkipValue()) return nullptr;
                            }
                            json.Consume(',');
                        }
                        if (!json.Consume('}')) return nullptr;

                        if (anchor.env.size() >= 2 && !anchor.onset.gainDb.empty()) {
                            const int nFrames = static_cast<int>(anchor.onset.gainDb.size());
                            anchor.onset.frameCount = nFrames;
                            anchor.onset.vot = std::clamp(anchor.onset.vot, 0, nFrames - 1);
                            anchor.onset.cents.resize(static_cast<size_t>(nFrames), 0.0f);
                            anchor.onset.shapeFlat.assign(static_cast<size_t>(nFrames * kShapeBandCount), 0.0f);
                            anchor.onset.noiseFlat.assign(static_cast<size_t>(nFrames * kNoiseBandCount), -70.0f);
                            for (int f = 0; f < nFrames; ++f) {
                                if (static_cast<size_t>(f) < dRows.size()) {
                                    const auto& row = dRows[static_cast<size_t>(f)];
                                    for (int b = 0; b < std::min(kShapeBandCount, static_cast<int>(row.size())); ++b) {
                                        anchor.onset.shapeFlat[static_cast<size_t>(f * kShapeBandCount + b)] = row[static_cast<size_t>(b)];
                                    }
                                }
                                if (static_cast<size_t>(f) < nRows.size()) {
                                    const auto& row = nRows[static_cast<size_t>(f)];
                                    for (int b = 0; b < std::min(kNoiseBandCount, static_cast<int>(row.size())); ++b) {
                                        anchor.onset.noiseFlat[static_cast<size_t>(f * kNoiseBandCount + b)] = row[static_cast<size_t>(b)];
                                    }
                                }
                            }
                            const int startBin = std::max(0, static_cast<int>(std::floor(200.0 / bank->envStepHz)));
                            const int endBin = std::min(static_cast<int>(anchor.env.size()) - 1, static_cast<int>(std::ceil(1100.0 / bank->envStepHz)));
                            double lowPeak = -200.0;
                            for (int bin = startBin; bin <= endBin; ++bin) {
                                if (anchor.env[static_cast<size_t>(bin)] > lowPeak) {
                                    lowPeak = anchor.env[static_cast<size_t>(bin)];
                                }
                            }
                            anchor.lowPeakDb = lowPeak > -199.0 ? lowPeak : -12.0;
                            list.push_back(std::move(anchor));
                        }
                        json.Consume(',');
                    }
                    if (!json.Consume(']')) return nullptr;
                    if (!list.empty()) {
                        bank->anchorsBySyllable[static_cast<size_t>(sylIdx)] = std::move(list);
                        parsedAnySyllable = true;
                    }
                }
                json.Consume(',');
            }
            if (!json.Consume('}')) return nullptr;
        } else {
            if (!json.SkipValue()) return nullptr;
        }
        json.Consume(',');
    }
    if (!json.Consume('}') || !parsedAnySyllable) {
        return nullptr;
    }

    FinalizeBankViews(*bank, shapeEdges);
    return bank;
}

}  // namespace pianovis::audio
