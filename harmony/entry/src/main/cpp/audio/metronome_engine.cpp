#include "metronome_engine.h"

#include <algorithm>
#include <cmath>

namespace pianovis::audio {

namespace {
constexpr double kPi = 3.14159265358979323846;
}  // namespace

MetronomeEngine::MetronomeEngine(double sampleRate) {
    const double validRate = sampleRate > 8000.0 ? sampleRate : kDefaultSampleRate;
    auto storage = BuildStorage(validRate);
    preparedSampleRate_ = validRate;
    rtSampleRate_ = validRate;
    rtAccentPtr_ = storage->accent.data();
    rtAccentLen_ = storage->accent.size();
    rtBeatPtr_ = storage->beat.data();
    rtBeatLen_ = storage->beat.size();
    retainedStorages_.push_back(std::move(storage));
}

void MetronomeEngine::Prepare(double sampleRate) {
    const double validRate = sampleRate > 8000.0 ? sampleRate : kDefaultSampleRate;
    {
        std::lock_guard<std::mutex> lock(producerMutex_);
        if (std::abs(preparedSampleRate_ - validRate) < 1.0) {
            return;
        }
    }
    auto next = BuildStorage(validRate);
    std::lock_guard<std::mutex> lock(producerMutex_);
    if (std::abs(preparedSampleRate_ - validRate) < 1.0) {
        return;
    }
    Command cmd;
    cmd.kind = 2;
    cmd.sampleRate = validRate;
    cmd.accentPtr = next->accent.data();
    cmd.accentLen = next->accent.size();
    cmd.beatPtr = next->beat.data();
    cmd.beatLen = next->beat.size();
    preparedSampleRate_ = validRate;
    retainedStorages_.push_back(std::move(next));
    externalRing_.Push(cmd);
}

void MetronomeEngine::Trigger(bool isAccent, float volume, int delayFrames) {
    const float clamped = std::clamp(volume, 0.0f, 1.0f);
    if (clamped <= 0.001f) {
        return;
    }
    Command cmd;
    cmd.kind = 0;
    cmd.isAccent = isAccent;
    cmd.volume = clamped;
    cmd.delayFrames = std::max(0, delayFrames);
    cmd.epoch = stopEpoch_.load(std::memory_order_acquire);
    externalRing_.Push(cmd);
}

void MetronomeEngine::TriggerFromSequencer(bool isAccent, float volume, int delayFrames, int64_t epoch) noexcept {
    const float clamped = std::clamp(volume, 0.0f, 1.0f);
    if (clamped <= 0.001f) {
        return;
    }
    Command cmd;
    cmd.kind = 0;
    cmd.isAccent = isAccent;
    cmd.volume = clamped;
    cmd.delayFrames = std::max(0, delayFrames);
    cmd.epoch = epoch;
    sequencerRing_.Push(cmd);
}

void MetronomeEngine::StopAll() {
    const int64_t newEpoch = stopEpoch_.fetch_add(1, std::memory_order_acq_rel) + 1;
    Command cmd;
    cmd.kind = 1;
    cmd.epoch = newEpoch;
    externalRing_.Push(cmd);
}

bool MetronomeEngine::RenderAdd(float* left, float* right, size_t frameCount, float masterGain) noexcept {
    if (frameCount == 0 || left == nullptr) {
        return false;
    }

    externalRing_.Drain([this](const Command& cmd) noexcept {
        switch (cmd.kind) {
            case 0:
                if (cmd.epoch >= rtLastAppliedStopEpoch_) {
                    InsertClickRealtime(cmd.isAccent, cmd.volume, cmd.delayFrames);
                }
                break;
            case 1:
                ClearSlotsRealtime();
                if (cmd.epoch > rtLastAppliedStopEpoch_) {
                    rtLastAppliedStopEpoch_ = cmd.epoch;
                }
                break;
            case 2:
                if (cmd.accentPtr != nullptr && cmd.beatPtr != nullptr) {
                    rtAccentPtr_ = cmd.accentPtr;
                    rtAccentLen_ = cmd.accentLen;
                    rtBeatPtr_ = cmd.beatPtr;
                    rtBeatLen_ = cmd.beatLen;
                    rtSampleRate_ = cmd.sampleRate;
                    ClearSlotsRealtime();
                }
                break;
            default:
                break;
        }
    });

    const int64_t latestEpoch = stopEpoch_.load(std::memory_order_acquire);
    sequencerRing_.Drain([this, latestEpoch](const Command& cmd) noexcept {
        if (cmd.kind == 0 && cmd.epoch >= rtLastAppliedStopEpoch_ && cmd.epoch >= latestEpoch) {
            InsertClickRealtime(cmd.isAccent, cmd.volume, cmd.delayFrames);
        }
    });

    bool renderedAny = false;
    for (size_t i = 0; i < kMaxSlots; ++i) {
        ClickSlot& slot = slots_[i];
        if (!slot.isActive) {
            continue;
        }
        if (slot.delayFrames >= static_cast<int>(frameCount)) {
            slot.delayFrames -= static_cast<int>(frameCount);
            continue;
        }
        const size_t startFrame = static_cast<size_t>(std::max(0, slot.delayFrames));
        slot.delayFrames = 0;

        const float* src = slot.isAccent ? rtAccentPtr_ : rtBeatPtr_;
        const size_t srcLen = slot.isAccent ? rtAccentLen_ : rtBeatLen_;
        if (src == nullptr || slot.sampleIndex >= srcLen) {
            slot.isActive = false;
            continue;
        }

        const float slotGain = slot.gain * masterGain;
        const size_t framesToCopy = std::min(frameCount - startFrame, srcLen - slot.sampleIndex);
        if (framesToCopy > 0) {
            renderedAny = true;
            for (size_t offset = 0; offset < framesToCopy; ++offset) {
                const float sample = src[slot.sampleIndex + offset] * slotGain;
                const size_t outIdx = startFrame + offset;
                left[outIdx] += sample;
                if (right != nullptr) {
                    right[outIdx] += sample;
                }
            }
            slot.sampleIndex += framesToCopy;
        }
        if (slot.sampleIndex >= srcLen) {
            slot.isActive = false;
        }
    }
    return renderedAny;
}

void MetronomeEngine::InsertClickRealtime(bool isAccent, float volume, int delayFrames) noexcept {
    size_t chosen = 0;
    bool foundFree = false;
    size_t oldestProgress = 0;
    for (size_t i = 0; i < kMaxSlots; ++i) {
        if (!slots_[i].isActive) {
            chosen = i;
            foundFree = true;
            break;
        }
        if (slots_[i].sampleIndex >= oldestProgress) {
            oldestProgress = slots_[i].sampleIndex;
            chosen = i;
        }
    }
    if (!foundFree && oldestProgress == 0) {
        chosen = 0;
    }
    ClickSlot next;
    next.isActive = true;
    next.isAccent = isAccent;
    next.sampleIndex = 0;
    next.delayFrames = std::max(0, delayFrames);
    next.gain = volume;
    slots_[chosen] = next;
}

void MetronomeEngine::ClearSlotsRealtime() noexcept {
    for (size_t i = 0; i < kMaxSlots; ++i) {
        slots_[i] = ClickSlot{};
    }
}

std::unique_ptr<MetronomeEngine::ClickBufferStorage> MetronomeEngine::BuildStorage(double sampleRate) {
    auto storage = std::make_unique<ClickBufferStorage>();
    storage->sampleRate = sampleRate;
    storage->accent = SynthesizeWoodblock(sampleRate, true);
    storage->beat = SynthesizeWoodblock(sampleRate, false);
    return storage;
}

std::vector<float> MetronomeEngine::SynthesizeWoodblock(double sampleRate, bool isAccent) {
    const double durationSec = isAccent ? 0.064 : 0.054;
    const size_t sampleCount = std::max<size_t>(64, static_cast<size_t>(std::ceil(sampleRate * durationSec)));
    std::vector<float> out(sampleCount, 0.0f);

    const double baseLevel = isAccent ? 0.54 : 0.36;
    const double startFreq = isAccent ? 1580.0 : 1120.0;
    const double endFreq = isAccent ? 1180.0 : 820.0;
    const double bodyDecay = isAccent ? 0.044 : 0.036;
    const double overtoneDecay = isAccent ? 0.024 : 0.018;
    const double overtoneGain = isAccent ? 0.38 : 0.24;
    const double snapGain = isAccent ? 0.55 : 0.40;
    const double snapDuration = 0.014;

    const double snapCenterHz = isAccent ? 3600.0 : 2600.0;
    const double snapQ = 2.6;
    const double omega = 2.0 * kPi * std::min(snapCenterHz, sampleRate * 0.44) / sampleRate;
    const double alpha = std::sin(omega) / (2.0 * snapQ);
    const double a0 = 1.0 + alpha;
    const double b0 = alpha / a0;
    const double b2 = -alpha / a0;
    const double a1 = (-2.0 * std::cos(omega)) / a0;
    const double a2 = (1.0 - alpha) / a0;

    double bpZ1 = 0.0;
    double bpZ2 = 0.0;
    uint32_t rng = isAccent ? 0x7A4D2C91u : 0x5B2E91C3u;
    double bodyPhase = 0.0;
    double overtonePhase = 0.0;

    const double bodyDecayRate = std::log(0.0001) / bodyDecay;
    const double overtoneDecayRate = std::log(0.0001) / overtoneDecay;
    const double snapDecayRate = std::log(0.0001) / 0.011;

    for (size_t idx = 0; idx < sampleCount; ++idx) {
        const double t = static_cast<double>(idx) / sampleRate;

        const double bodyGlide = std::min(1.0, t / 0.010);
        const double bodyFreq = startFreq * std::pow(endFreq / startFreq, bodyGlide);
        bodyPhase += bodyFreq / sampleRate;
        if (bodyPhase >= 1.0) {
            bodyPhase -= 1.0;
        }
        const double tri = 4.0 * std::abs(bodyPhase - 0.5) - 1.0;
        const double bodyEnv = (t < 0.0012) ? (t / 0.0012) : std::exp(bodyDecayRate * (t - 0.0012));

        const double ovGlide = std::min(1.0, t / 0.008);
        const double ovFreq = (startFreq * 2.42) * std::pow((endFreq * 2.35) / (startFreq * 2.42), ovGlide);
        overtonePhase += 2.0 * kPi * ovFreq / sampleRate;
        if (overtonePhase > 2.0 * kPi) {
            overtonePhase -= 2.0 * kPi;
        }
        const double ovEnv = (t < 0.001) ? (t / 0.001) : std::exp(overtoneDecayRate * (t - 0.001));

        double snapSample = 0.0;
        if (t < snapDuration) {
            rng = rng * 1664525u + 1013904223u;
            const double white = (static_cast<double>(rng) / static_cast<double>(UINT32_MAX)) * 2.0 - 1.0;
            const double shaped = white * std::pow(1.0 - t / snapDuration, 2.4);
            const double filtered = b0 * shaped + bpZ1;
            bpZ1 = -a1 * filtered + bpZ2;
            bpZ2 = b2 * shaped - a2 * filtered;
            snapSample = filtered * std::exp(snapDecayRate * t) * snapGain;
        }

        const double combined = baseLevel * (
            tri * bodyEnv +
            std::sin(overtonePhase) * ovEnv * overtoneGain +
            snapSample
        );
        out[idx] = static_cast<float>(std::clamp(combined, -1.0, 1.0));
    }
    return out;
}

}  // namespace pianovis::audio
