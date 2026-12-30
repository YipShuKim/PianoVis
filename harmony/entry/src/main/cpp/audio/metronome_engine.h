#pragma once

#include "audio_types.h"

#include <atomic>
#include <cstddef>
#include <cstdint>
#include <memory>
#include <mutex>
#include <vector>

namespace pianovis::audio {

/**
 * Pre-synthesized acoustic wooden metronome rendered directly inside the real-time
 * audio callback with zero locks, zero heap allocations, and sample-accurate delay offsets.
 */
class MetronomeEngine {
public:
    explicit MetronomeEngine(double sampleRate = kDefaultSampleRate);

    void Prepare(double sampleRate);
    void Trigger(bool isAccent, float volume = 0.72f, int delayFrames = 0);
    void TriggerFromSequencer(bool isAccent, float volume, int delayFrames, int64_t epoch) noexcept;
    void StopAll();
    int64_t CurrentStopEpoch() const noexcept {
        return stopEpoch_.load(std::memory_order_acquire);
    }

    /**
     * Mixes stereo metronome clicks into left/right buffers (additive).
     * Completely lock-free and allocation-free.
     */
    bool RenderAdd(float* left, float* right, size_t frameCount, float masterGain) noexcept;

private:
    struct ClickSlot {
        bool isActive = false;
        bool isAccent = false;
        size_t sampleIndex = 0;
        int delayFrames = 0;
        float gain = 0.0f;
    };

    struct Command {
        uint8_t kind = 0;  // 0 = trigger, 1 = stopAll, 2 = swapBuffer
        bool isAccent = false;
        float volume = 0.0f;
        int delayFrames = 0;
        int64_t epoch = 0;
        double sampleRate = kDefaultSampleRate;
        const float* accentPtr = nullptr;
        size_t accentLen = 0;
        const float* beatPtr = nullptr;
        size_t beatLen = 0;
    };

    struct ClickBufferStorage {
        double sampleRate = kDefaultSampleRate;
        std::vector<float> accent;
        std::vector<float> beat;
    };

    static constexpr size_t kMaxSlots = 4;

    static std::unique_ptr<ClickBufferStorage> BuildStorage(double sampleRate);
    static std::vector<float> SynthesizeWoodblock(double sampleRate, bool isAccent);

    void InsertClickRealtime(bool isAccent, float volume, int delayFrames) noexcept;
    void ClearSlotsRealtime() noexcept;

    std::mutex producerMutex_;
    double preparedSampleRate_ = kDefaultSampleRate;
    std::vector<std::unique_ptr<ClickBufferStorage>> retainedStorages_;

    LockFreeRingBuffer<Command, 128, true> externalRing_;
    LockFreeRingBuffer<Command, 128, false> sequencerRing_;
    std::atomic<int64_t> stopEpoch_{0};

    // Real-time thread exclusive state.
    ClickSlot slots_[kMaxSlots]{};
    const float* rtAccentPtr_ = nullptr;
    size_t rtAccentLen_ = 0;
    const float* rtBeatPtr_ = nullptr;
    size_t rtBeatLen_ = 0;
    double rtSampleRate_ = kDefaultSampleRate;
    int64_t rtLastAppliedStopEpoch_ = 0;
};

}  // namespace pianovis::audio
