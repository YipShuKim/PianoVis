#pragma once

#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdint>

namespace pianovis::audio {

/**
 * Zero-allocation, lock-free stereo Freeverb / Schroeder concert hall reverb.
 * Pre-sized fixed buffers support sample rates up to 96 kHz with zero heap activity
 * inside the real-time audio callback.
 */
class HallReverb {
public:
    HallReverb() noexcept {
        Prepare(48000.0);
    }

    void Prepare(double sampleRate) noexcept {
        const double sr = (sampleRate >= 8000.0 && sampleRate <= 96000.0) ? sampleRate : 48000.0;
        if (std::abs(sr - sampleRate_) < 1.0 && initialized_) {
            return;
        }
        sampleRate_ = sr;
        const double scale = sr / 44100.0;

        static constexpr int kBaseComb[kNumCombs] = {
            1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617
        };
        static constexpr int kBaseAllpass[kNumAllpass] = {
            556, 441, 341, 225
        };
        static constexpr int kStereoSpread = 23;

        for (int i = 0; i < kNumCombs; ++i) {
            combLenL_[i] = std::clamp(static_cast<int>(std::lround(kBaseComb[i] * scale)), 64, kMaxCombLen);
            combLenR_[i] = std::clamp(static_cast<int>(std::lround((kBaseComb[i] + kStereoSpread) * scale)), 64, kMaxCombLen);
            combIdxL_[i] = 0;
            combIdxR_[i] = 0;
            combFilterL_[i] = 0.0f;
            combFilterR_[i] = 0.0f;
        }
        for (int i = 0; i < kNumAllpass; ++i) {
            allpassLenL_[i] = std::clamp(static_cast<int>(std::lround(kBaseAllpass[i] * scale)), 32, kMaxAllpassLen);
            allpassLenR_[i] = std::clamp(static_cast<int>(std::lround((kBaseAllpass[i] + kStereoSpread) * scale)), 32, kMaxAllpassLen);
            allpassIdxL_[i] = 0;
            allpassIdxR_[i] = 0;
        }
        Reset();
        initialized_ = true;
    }

    void Reset() noexcept {
        for (int i = 0; i < kNumCombs; ++i) {
            std::fill_n(combBufL_[i], kMaxCombLen, 0.0f);
            std::fill_n(combBufR_[i], kMaxCombLen, 0.0f);
            combIdxL_[i] = 0;
            combIdxR_[i] = 0;
            combFilterL_[i] = 0.0f;
            combFilterR_[i] = 0.0f;
        }
        for (int i = 0; i < kNumAllpass; ++i) {
            std::fill_n(allpassBufL_[i], kMaxAllpassLen, 0.0f);
            std::fill_n(allpassBufR_[i], kMaxAllpassLen, 0.0f);
            allpassIdxL_[i] = 0;
            allpassIdxR_[i] = 0;
        }
        wetSmoothed_ = kBaseWetMix;
        feedbackSmoothed_ = kBaseFeedback;
    }

    /**
     * Processes stereo buffers in-place with concert hall reverb.
     * When sustain pedal is active, smoothly adds gentle shimmer bloom.
     */
    void Process(float* left, float* right, size_t frames, bool sustainActive) noexcept {
        const float targetWet = sustainActive ? kSustainWetMix : kBaseWetMix;
        const float targetFeedback = sustainActive ? kSustainFeedback : kBaseFeedback;
        const float coeff = 0.002f;
        const float damp1 = kDamping;
        const float damp2 = 1.0f - damp1;
        const float inputGain = 0.015f;

        for (size_t i = 0; i < frames; ++i) {
            wetSmoothed_ += (targetWet - wetSmoothed_) * coeff;
            feedbackSmoothed_ += (targetFeedback - feedbackSmoothed_) * coeff;

            const float inL = left[i];
            const float inR = right[i];
            const float monoIn = (inL + inR) * inputGain;

            float outL = 0.0f;
            float outR = 0.0f;

            for (int c = 0; c < kNumCombs; ++c) {
                const int idxL = combIdxL_[c];
                float bufL = combBufL_[c][idxL];
                combFilterL_[c] = bufL * damp2 + combFilterL_[c] * damp1;
                combBufL_[c][idxL] = monoIn + combFilterL_[c] * feedbackSmoothed_;
                combIdxL_[c] = (idxL + 1 >= combLenL_[c]) ? 0 : (idxL + 1);
                outL += bufL;

                const int idxR = combIdxR_[c];
                float bufR = combBufR_[c][idxR];
                combFilterR_[c] = bufR * damp2 + combFilterR_[c] * damp1;
                combBufR_[c][idxR] = monoIn + combFilterR_[c] * feedbackSmoothed_;
                combIdxR_[c] = (idxR + 1 >= combLenR_[c]) ? 0 : (idxR + 1);
                outR += bufR;
            }

            for (int a = 0; a < kNumAllpass; ++a) {
                const int idxL = allpassIdxL_[a];
                float bufL = allpassBufL_[a][idxL];
                float yL = -outL + bufL;
                allpassBufL_[a][idxL] = outL + bufL * 0.5f;
                allpassIdxL_[a] = (idxL + 1 >= allpassLenL_[a]) ? 0 : (idxL + 1);
                outL = yL;

                const int idxR = allpassIdxR_[a];
                float bufR = allpassBufR_[a][idxR];
                float yR = -outR + bufR;
                allpassBufR_[a][idxR] = outR + bufR * 0.5f;
                allpassIdxR_[a] = (idxR + 1 >= allpassLenR_[a]) ? 0 : (idxR + 1);
                outR = yR;
            }

            const float dry = 1.0f - wetSmoothed_ * 0.25f;
            const float wetL = outL * kWetScale + outR * kCrossScale;
            const float wetR = outR * kWetScale + outL * kCrossScale;
            left[i] = inL * dry + wetL * wetSmoothed_;
            right[i] = inR * dry + wetR * wetSmoothed_;
        }
    }

private:
    static constexpr int kNumCombs = 8;
    static constexpr int kNumAllpass = 4;
    static constexpr int kMaxCombLen = 4096;
    static constexpr int kMaxAllpassLen = 1536;
    static constexpr float kBaseWetMix = 0.18f;
    static constexpr float kSustainWetMix = 0.23f;
    static constexpr float kBaseFeedback = 0.84f;
    static constexpr float kSustainFeedback = 0.875f;
    static constexpr float kDamping = 0.28f;
    static constexpr float kWetScale = 0.90f;
    static constexpr float kCrossScale = 0.10f;

    double sampleRate_ = 48000.0;
    bool initialized_ = false;
    float wetSmoothed_ = kBaseWetMix;
    float feedbackSmoothed_ = kBaseFeedback;

    int combLenL_[kNumCombs]{};
    int combLenR_[kNumCombs]{};
    int combIdxL_[kNumCombs]{};
    int combIdxR_[kNumCombs]{};
    float combFilterL_[kNumCombs]{};
    float combFilterR_[kNumCombs]{};
    float combBufL_[kNumCombs][kMaxCombLen]{};
    float combBufR_[kNumCombs][kMaxCombLen]{};

    int allpassLenL_[kNumAllpass]{};
    int allpassLenR_[kNumAllpass]{};
    int allpassIdxL_[kNumAllpass]{};
    int allpassIdxR_[kNumAllpass]{};
    float allpassBufL_[kNumAllpass][kMaxAllpassLen]{};
    float allpassBufR_[kNumAllpass][kMaxAllpassLen]{};
};

}  // namespace pianovis::audio
