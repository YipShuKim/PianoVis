#pragma once

#include <atomic>
#include <cstddef>
#include <cstdint>
#include <memory>
#include <vector>

namespace pianovis::audio {

constexpr int kMaxVoices = 64;
constexpr int kMinPianoMidi = 21;
constexpr int kMaxPianoMidi = 108;
constexpr int kSalamanderSampleCount = 30;
constexpr double kDefaultSampleRate = 48000.0;

enum class EngineMode : uint8_t {
    Synth = 0,
    Loading = 1,
    Salamander = 2,
};

enum class EngineModePreference : uint8_t {
    Auto = 0,
    Salamander = 1,
    Synth = 2,
};

enum class HandMode : uint8_t {
    Both = 0,
    Right = 1,
    Left = 2,
};

enum class VocalSolfegeMode : uint8_t {
    Off = 0,
    Fixed = 1,
    Movable = 2,
};

/**
 * Lock-free ring buffer with wait-free single consumer (real-time audio thread).
 * Optional producer spinlock allows safe multi-producer enqueues from non-RT threads
 * without ever blocking or acquiring a lock inside the real-time consumer.
 */
template <typename T, size_t Capacity, bool UseProducerLock = true>
class LockFreeRingBuffer {
    static_assert((Capacity & (Capacity - 1)) == 0, "Capacity must be a power of two");

public:
    LockFreeRingBuffer() = default;

    bool Push(const T& item) noexcept {
        if constexpr (UseProducerLock) {
            while (producerLock_.test_and_set(std::memory_order_acquire)) {
                // Non-RT threads contend very rarely; brief spin keeps producer lock-free.
            }
        }
        const size_t write = writeIdx_.load(std::memory_order_relaxed);
        const size_t read = readIdx_.load(std::memory_order_acquire);
        bool ok = false;
        if ((write - read) < Capacity) {
            buffer_[write & kMask] = item;
            writeIdx_.store(write + 1, std::memory_order_release);
            ok = true;
        }
        if constexpr (UseProducerLock) {
            producerLock_.clear(std::memory_order_release);
        }
        return ok;
    }

    template <typename Fn>
    void Drain(Fn&& fn) noexcept {
        size_t read = readIdx_.load(std::memory_order_relaxed);
        const size_t write = writeIdx_.load(std::memory_order_acquire);
        while (read != write) {
            fn(buffer_[read & kMask]);
            ++read;
        }
        readIdx_.store(read, std::memory_order_release);
    }

    void Clear() noexcept {
        const size_t write = writeIdx_.load(std::memory_order_acquire);
        readIdx_.store(write, std::memory_order_release);
    }

private:
    static constexpr size_t kMask = Capacity - 1;
    T buffer_[Capacity]{};
    alignas(64) std::atomic<size_t> writeIdx_{0};
    alignas(64) std::atomic<size_t> readIdx_{0};
    std::atomic_flag producerLock_ = ATOMIC_FLAG_INIT;
};

struct RTNoteEvent {
    double startBeat = 0.0;
    double durationBeats = 0.25;
    int16_t midi = 60;
    uint8_t handRaw = 0;  // 0 = right, 1 = left
    float velocity = 0.72f;
    float detuneCents = 0.0f;
};

struct RTPedalEvent {
    double beat = 0.0;
    bool active = false;
};

struct RTLeadEvent {
    double startBeat = 0.0;
    double durationBeats = 0.25;
    int16_t midi = 60;
    uint8_t handRaw = 0;
    uint8_t fixedSyllableIndex = 0;
    uint8_t movableSyllableIndex = 0;
    float velocity = 0.8f;
};

struct RTMetronomeEvent {
    double beat = 0.0;
    bool isAccent = false;
};

struct RTTimelineView {
    double maxDuration = 0.0;
    const RTNoteEvent* notes = nullptr;
    size_t noteCount = 0;
    const RTPedalEvent* pedals = nullptr;
    size_t pedalCount = 0;
    const RTLeadEvent* leads = nullptr;
    size_t leadCount = 0;
    const RTMetronomeEvent* metronomes = nullptr;
    size_t metronomeCount = 0;
    double totalBeats = 0.0;
    double baseBpm = 120.0;
    uint64_t generation = 0;
    bool hasTimeline = false;
};

struct CompiledTimeline {
    std::vector<RTNoteEvent> notes;
    std::vector<RTPedalEvent> pedals;
    std::vector<RTLeadEvent> leads;
    std::vector<RTMetronomeEvent> metronomes;
    double maxDuration = 0.0;
    double totalBeats = 0.0;
    double baseBpm = 120.0;
    uint64_t generation = 0;

    RTTimelineView MakeView() const noexcept {
        RTTimelineView v;
        v.maxDuration = maxDuration;
        v.notes = notes.empty() ? nullptr : notes.data();
        v.noteCount = notes.size();
        v.pedals = pedals.empty() ? nullptr : pedals.data();
        v.pedalCount = pedals.size();
        v.leads = leads.empty() ? nullptr : leads.data();
        v.leadCount = leads.size();
        v.metronomes = metronomes.empty() ? nullptr : metronomes.data();
        v.metronomeCount = metronomes.size();
        v.totalBeats = totalBeats;
        v.baseBpm = baseBpm > 20.0 ? baseBpm : 120.0;
        v.generation = generation;
        v.hasTimeline = true;
        return v;
    }
};

struct DecodedPcmSample {
    int midi = 60;
    double sampleRate = kDefaultSampleRate;
    bool isStereo = false;
    std::vector<int16_t> left;
    std::vector<int16_t> right;
};

struct SampleSlotView {
    bool isLoaded = false;
    int midi = 0;
    double sampleRate = kDefaultSampleRate;
    size_t frameCount = 0;
    bool isStereo = false;
    const int16_t* left = nullptr;
    const int16_t* right = nullptr;
};

struct PedalState {
    bool sustain = false;
    bool sostenuto = false;
    bool unaCorda = false;
};

struct SequencerTelemetry {
    double beat = 0.0;
    double timeSec = 0.0;
    double beatsPerSecond = 2.0;
    double totalBeats = 0.0;
    uint64_t sessionId = 0;
    uint64_t activeGeneration = 0;
    int64_t renderHeartbeat = 0;
    bool isPlaying = false;
    bool hasReachedEnd = false;
    bool scorePedalActive = false;
};

struct OfflineRenderResult {
    double sampleRate = kDefaultSampleRate;
    int channels = 2;
    size_t frames = 0;
    float peak = 0.0f;
    float rms = 0.0f;
    std::vector<float> interleavedPcm;
};

}  // namespace pianovis::audio
