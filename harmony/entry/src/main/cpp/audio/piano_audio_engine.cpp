#include "piano_audio_engine.h"
#include "mp3_decoder.h"

#include <algorithm>
#include <array>
#include <chrono>
#include <cmath>
#include <cstdio>
#include <cstring>

#if defined(__OHOS__)
#include <hilog/log.h>
#include <rawfile/raw_file.h>
#undef LOG_DOMAIN
#undef LOG_TAG
#define LOG_DOMAIN 0x0002
#define LOG_TAG "PianoVisAudio"
#endif

namespace pianovis::audio {

namespace {

constexpr double kPi = 3.14159265358979323846;
constexpr double kTwoPi = 2.0 * kPi;

struct SampleDescriptor {
    const char* name;
    int midi;
};

constexpr std::array<SampleDescriptor, kSalamanderSampleCount> kLoadPrioritySamples = {{
    { "C4", 60 },  { "Fs4", 66 }, { "Ds4", 63 }, { "A4", 69 },
    { "C5", 72 },  { "Fs5", 78 }, { "Ds5", 75 }, { "A5", 81 },
    { "C3", 48 },  { "Fs3", 54 }, { "Ds3", 51 }, { "A3", 57 },
    { "C6", 84 },
    { "C2", 36 },  { "Fs2", 42 }, { "Ds2", 39 }, { "A2", 45 },
    { "Ds6", 87 }, { "Fs6", 90 }, { "A6", 93 },  { "C7", 96 },
    { "A1", 33 },  { "Fs1", 30 }, { "Ds1", 27 }, { "C1", 24 },
    { "A0", 21 },  { "Ds7", 99 }, { "Fs7", 102 },{ "A7", 105 },
    { "C8", 108 },
}};

#if defined(__OHOS__)
int32_t OnRendererWriteData(OH_AudioRenderer* renderer, void* userData, void* buffer, int32_t length) {
    (void)renderer;
    auto* engine = static_cast<PianoAudioEngine*>(userData);
    if (engine == nullptr || buffer == nullptr || length <= 0) {
        return 0;
    }
    const size_t frames = static_cast<size_t>(length) / (sizeof(float) * 2);
    if (frames > 0) {
        engine->RenderInterleavedFloat(static_cast<float*>(buffer), frames);
    }
    return 0;
}

int32_t OnRendererWriteDataS16(OH_AudioRenderer* renderer, void* userData, void* buffer, int32_t length) {
    (void)renderer;
    auto* engine = static_cast<PianoAudioEngine*>(userData);
    if (engine == nullptr || buffer == nullptr || length <= 0) {
        return 0;
    }
    const size_t frames = static_cast<size_t>(length) / (sizeof(int16_t) * 2);
    if (frames > 0) {
        engine->RenderInterleavedS16(static_cast<int16_t*>(buffer), frames);
    }
    return 0;
}

int32_t OnRendererStreamEvent(OH_AudioRenderer* renderer, void* userData, OH_AudioStream_Event event) {
    (void)renderer;
    (void)userData;
    (void)event;
    return 0;
}

int32_t OnRendererInterruptEvent(
    OH_AudioRenderer* renderer,
    void* userData,
    OH_AudioInterrupt_ForceType type,
    OH_AudioInterrupt_Hint hint
) {
    (void)renderer;
    auto* engine = static_cast<PianoAudioEngine*>(userData);
    if (engine == nullptr) return 0;
    if (type == AUDIOSTREAM_INTERRUPT_FORCE) {
        if (hint == AUDIOSTREAM_INTERRUPT_HINT_PAUSE || hint == AUDIOSTREAM_INTERRUPT_HINT_STOP) {
            engine->Pause();
        }
    }
    return 0;
}

int32_t OnRendererError(OH_AudioRenderer* renderer, void* userData, OH_AudioStream_Result error) {
    (void)renderer;
    (void)userData;
    OH_LOG_WARN(LOG_APP, "OHAudio renderer error: %{public}d", static_cast<int>(error));
    return 0;
}

void OnRendererOutputDeviceChanged(
    OH_AudioRenderer* renderer,
    void* userData,
    OH_AudioStream_DeviceChangeReason reason
) {
    (void)renderer;
    auto* engine = static_cast<PianoAudioEngine*>(userData);
    if (engine == nullptr) return;
    if (reason == REASON_OLD_DEVICE_UNAVAILABLE) {
        // Pause cleanly when headphones/Bluetooth output disconnects.
        engine->Pause();
    }
}
#endif

}  // namespace

PianoAudioEngine& PianoAudioEngine::Shared() {
    static PianoAudioEngine instance;
    return instance;
}

PianoAudioEngine::PianoAudioEngine()
    : metronome_(kDefaultSampleRate),
      solfege_(kDefaultSampleRate) {
    reverb_.Prepare(kDefaultSampleRate);
    PublishTelemetry(0.0, 0.0, false, false);
}

PianoAudioEngine::~PianoAudioEngine() {
    Shutdown();
}

bool PianoAudioEngine::Init(double sampleRate) {
    const double validRate = (sampleRate >= 8000.0 && sampleRate <= 96000.0) ? sampleRate : kDefaultSampleRate;
    std::lock_guard<std::mutex> lock(lifecycleMutex_);

    if (initialized_ && std::abs(configuredSampleRate_ - validRate) < 1.0) {
        if (testMuted_.load(std::memory_order_acquire)) {
            StartVirtualClockLocked();
            return true;
        }
#if defined(__OHOS__)
        if (audioRenderer_ != nullptr) {
            return true;
        }
        return StartHardwareRendererLocked();
#else
        StartVirtualClockLocked();
        return true;
#endif
    }

    configuredSampleRate_ = validRate;
    rtOutputSampleRate_ = validRate;
    Command srCmd;
    srCmd.kind = 5;
    srCmd.valueA = validRate;
    commandRing_.Push(srCmd);
    metronome_.Prepare(validRate);
    solfege_.Prepare(validRate);
    reverb_.Prepare(validRate);
    initialized_ = true;

    if (testMuted_.load(std::memory_order_acquire)) {
        StopHardwareRendererLocked();
        StartVirtualClockLocked();
        return true;
    }

#if defined(__OHOS__)
    StopVirtualClockLocked();
    if (!StartHardwareRendererLocked()) {
        // Never crash or freeze on emulators without audio sinks; fall back to virtual clock.
        StartVirtualClockLocked();
        return false;
    }
    return true;
#else
    StartVirtualClockLocked();
    return true;
#endif
}

void PianoAudioEngine::Shutdown() {
    stopLoaderThreads_.store(true, std::memory_order_release);
    std::vector<std::thread> threads;
    {
        std::lock_guard<std::mutex> lock(lifecycleMutex_);
        threads.swap(loaderThreads_);
    }
    for (auto& t : threads) {
        if (t.joinable()) {
            t.join();
        }
    }

    std::lock_guard<std::mutex> lock(lifecycleMutex_);
    StopHardwareRendererLocked();
    StopVirtualClockLocked();
#if defined(__OHOS__)
    if (resMgr_ != nullptr) {
        OH_ResourceManager_ReleaseNativeResourceManager(resMgr_);
        resMgr_ = nullptr;
    }
#endif
    initialized_ = false;
}

bool PianoAudioEngine::StartHardwareRendererLocked() {
#if defined(__OHOS__)
    if (testMuted_.load(std::memory_order_acquire)) {
        return true;
    }
    if (audioRenderer_ != nullptr) {
        OH_AudioRenderer_Start(audioRenderer_);
        return true;
    }

    auto tryCreate = [this](OH_AudioStream_SampleFormat fmt, bool useS16) -> bool {
        OH_AudioStreamBuilder* builder = nullptr;
        if (OH_AudioStreamBuilder_Create(&builder, AUDIOSTREAM_TYPE_RENDERER) != AUDIOSTREAM_SUCCESS || builder == nullptr) {
            return false;
        }
        const int32_t targetRate = static_cast<int32_t>(std::lround(configuredSampleRate_));
        OH_AudioStreamBuilder_SetSamplingRate(builder, targetRate);
        OH_AudioStreamBuilder_SetChannelCount(builder, 2);
        OH_AudioStreamBuilder_SetSampleFormat(builder, fmt);
        OH_AudioStreamBuilder_SetEncodingType(builder, AUDIOSTREAM_ENCODING_TYPE_RAW);
        OH_AudioStreamBuilder_SetLatencyMode(builder, AUDIOSTREAM_LATENCY_MODE_FAST);
        OH_AudioStreamBuilder_SetRendererInfo(builder, AUDIOSTREAM_USAGE_MUSIC);

        OH_AudioRenderer_Callbacks callbacks{};
        callbacks.OH_AudioRenderer_OnWriteData = useS16 ? OnRendererWriteDataS16 : OnRendererWriteData;
        callbacks.OH_AudioRenderer_OnStreamEvent = OnRendererStreamEvent;
        callbacks.OH_AudioRenderer_OnInterruptEvent = OnRendererInterruptEvent;
        callbacks.OH_AudioRenderer_OnError = OnRendererError;
        OH_AudioStreamBuilder_SetRendererCallback(builder, callbacks, this);
        OH_AudioStreamBuilder_SetRendererOutputDeviceChangeCallback(builder, OnRendererOutputDeviceChanged, this);

        OH_AudioRenderer* renderer = nullptr;
        const OH_AudioStream_Result res = OH_AudioStreamBuilder_GenerateRenderer(builder, &renderer);
        if (res != AUDIOSTREAM_SUCCESS || renderer == nullptr) {
            OH_AudioStreamBuilder_Destroy(builder);
            return false;
        }

        int32_t actualRate = targetRate;
        if (OH_AudioRenderer_GetSamplingRate(renderer, &actualRate) == AUDIOSTREAM_SUCCESS && actualRate >= 8000) {
            configuredSampleRate_ = static_cast<double>(actualRate);
            Command srCmd;
            srCmd.kind = 5;
            srCmd.valueA = configuredSampleRate_;
            commandRing_.Push(srCmd);
            metronome_.Prepare(configuredSampleRate_);
            solfege_.Prepare(configuredSampleRate_);
            reverb_.Prepare(configuredSampleRate_);
        }

        streamBuilder_ = builder;
        audioRenderer_ = renderer;
        rendererUsesS16_ = useS16;
        if (OH_AudioRenderer_Start(audioRenderer_) != AUDIOSTREAM_SUCCESS) {
            StopHardwareRendererLocked();
            return false;
        }
        return true;
    };

    if (tryCreate(AUDIOSTREAM_SAMPLE_F32LE, false)) {
        OH_LOG_INFO(LOG_APP, "OHAudio renderer started (F32LE, %{public}.0f Hz).", configuredSampleRate_);
        return true;
    }
    if (tryCreate(AUDIOSTREAM_SAMPLE_S16LE, true)) {
        OH_LOG_INFO(LOG_APP, "OHAudio renderer started (S16LE fallback, %{public}.0f Hz).", configuredSampleRate_);
        return true;
    }
    OH_LOG_WARN(LOG_APP, "Failed to start OHAudio renderer; virtual clock active.");
    return false;
#else
    return false;
#endif
}

void PianoAudioEngine::StopHardwareRendererLocked() {
#if defined(__OHOS__)
    if (audioRenderer_ != nullptr) {
        OH_AudioRenderer_Stop(audioRenderer_);
        OH_AudioRenderer_Release(audioRenderer_);
        audioRenderer_ = nullptr;
    }
    if (streamBuilder_ != nullptr) {
        OH_AudioStreamBuilder_Destroy(streamBuilder_);
        streamBuilder_ = nullptr;
    }
    rendererUsesS16_ = false;
#endif
}

void PianoAudioEngine::StartVirtualClockLocked() {
    if (virtualClockRunning_.load(std::memory_order_acquire)) {
        return;
    }
    virtualClockRunning_.store(true, std::memory_order_release);
    virtualClockThread_ = std::thread([this]() {
        constexpr size_t kFrames = 512;
        std::vector<float> dummy(kFrames * 2, 0.0f);
        const double sr = configuredSampleRate_ > 8000.0 ? configuredSampleRate_ : kDefaultSampleRate;
        const auto tick = std::chrono::microseconds(
            static_cast<int64_t>(std::lround((static_cast<double>(kFrames) / sr) * 1000000.0))
        );
        auto nextWake = std::chrono::steady_clock::now() + tick;
        while (virtualClockRunning_.load(std::memory_order_acquire)) {
            if (isPlayingAtomic_.load(std::memory_order_acquire)) {
                RenderInterleavedFloat(dummy.data(), kFrames);
            } else {
                // Drain pending control commands (stop/pedals/notes) even while paused.
                RenderInterleavedFloat(dummy.data(), 64);
            }
            std::this_thread::sleep_until(nextWake);
            nextWake += tick;
            const auto now = std::chrono::steady_clock::now();
            if (now > nextWake + std::chrono::milliseconds(50)) {
                nextWake = now + tick;
            }
        }
    });
}

void PianoAudioEngine::StopVirtualClockLocked() {
    virtualClockRunning_.store(false, std::memory_order_release);
    if (virtualClockThread_.joinable()) {
        virtualClockThread_.join();
    }
}

#if defined(__OHOS__)
bool PianoAudioEngine::LoadSamplesFromRawfile(NativeResourceManager* resMgr) {
    if (resMgr == nullptr) {
        return false;
    }
    std::lock_guard<std::mutex> lock(lifecycleMutex_);
    if (sampleLoadingStarted_) {
        OH_ResourceManager_ReleaseNativeResourceManager(resMgr);
        return true;
    }
    sampleLoadingStarted_ = true;
    stopLoaderThreads_.store(false, std::memory_order_release);
    resMgr_ = resMgr;
    engineModeAtomic_.store(static_cast<uint8_t>(EngineMode::Loading), std::memory_order_release);

    // Background loader for solfège voice bank JSON.
    loaderThreads_.emplace_back([this]() {
        if (stopLoaderThreads_.load(std::memory_order_acquire) || resMgr_ == nullptr) {
            return;
        }
        RawFile* rf = OH_ResourceManager_OpenRawFile(resMgr_, "NativeData/audio/solfege/voice-bank.json");
        if (rf == nullptr) {
            return;
        }
        const long fileSize = OH_ResourceManager_GetRawFileSize(rf);
        if (fileSize > 0 && fileSize < 8 * 1024 * 1024) {
            std::string json(static_cast<size_t>(fileSize), '\0');
            const int readLen = OH_ResourceManager_ReadRawFile(rf, json.data(), static_cast<size_t>(fileSize));
            if (readLen > 0) {
                solfege_.LoadVoiceBankJson(json.data(), static_cast<size_t>(readLen));
                OH_LOG_INFO(LOG_APP, "Loaded solfege voice-bank.json (%{public}d bytes).", readLen);
            }
        }
        OH_ResourceManager_CloseRawFile(rf);
    });

    // Bounded 2-worker parallel decoder for 30 Salamander priority samples (lean peak RSS).
    constexpr int kDecodeWorkers = 2;
    auto nextIndex = std::make_shared<std::atomic<size_t>>(0);
    auto remaining = std::make_shared<std::atomic<int>>(kDecodeWorkers);
    for (int worker = 0; worker < kDecodeWorkers; ++worker) {
        loaderThreads_.emplace_back([this, nextIndex, remaining]() {
            while (!stopLoaderThreads_.load(std::memory_order_acquire) && resMgr_ != nullptr) {
                const size_t slotIdx = nextIndex->fetch_add(1, std::memory_order_relaxed);
                if (slotIdx >= kLoadPrioritySamples.size()) {
                    break;
                }
                const auto& desc = kLoadPrioritySamples[slotIdx];
                char path[128]{};
                std::snprintf(path, sizeof(path), "NativeData/audio/salamander/%s.mp3", desc.name);
                auto decoded = DecodeMp3FromRawfile(resMgr_, path, desc.midi);
                if (!decoded || decoded->left.size() < 64) {
                    continue;
                }
                SampleSlotView view;
                view.isLoaded = true;
                view.midi = decoded->midi;
                view.sampleRate = decoded->sampleRate;
                view.frameCount = decoded->left.size();
                view.isStereo = decoded->isStereo && (decoded->right.size() == decoded->left.size());
                view.left = decoded->left.data();
                view.right = view.isStereo ? decoded->right.data() : decoded->left.data();
                {
                    std::lock_guard<std::mutex> retLock(retentionMutex_);
                    retainedSamples_.push_back(std::move(decoded));
                }
                SampleInstallCommand install;
                install.slotIndex = static_cast<int>(slotIdx);
                install.slot = view;
                sampleInstallRing_.Push(install);

                const int count = loadedSampleCount_.fetch_add(1, std::memory_order_acq_rel) + 1;
                if (count >= kCoreSamplesReadyThreshold) {
                    engineModeAtomic_.store(static_cast<uint8_t>(EngineMode::Salamander), std::memory_order_release);
                }
            }
            if (remaining->fetch_sub(1, std::memory_order_acq_rel) == 1) {
                const int total = loadedSampleCount_.load(std::memory_order_acquire);
                engineModeAtomic_.store(
                    static_cast<uint8_t>(total > 0 ? EngineMode::Salamander : EngineMode::Synth),
                    std::memory_order_release
                );
                OH_LOG_INFO(LOG_APP, "Salamander load finished: %{public}d/%{public}d samples.",
                    total, kSalamanderSampleCount);
            }
        });
    }
    return true;
}
#else
bool PianoAudioEngine::LoadSamplesFromRawfile(void* resMgr) {
    (void)resMgr;
    return false;
}
#endif

void PianoAudioEngine::ScheduleScore(
    std::unique_ptr<CompiledTimeline> timeline,
    double startBeat,
    bool autoPlay,
    double tempoScale
) {
    if (!timeline) {
        return;
    }
    const uint64_t gen = nextTimelineGen_.fetch_add(1, std::memory_order_relaxed);
    timeline->generation = gen;
    RTTimelineView view = timeline->MakeView();

    {
        std::lock_guard<std::mutex> retLock(retentionMutex_);
        // Keep last 4 timelines alive so RT thread never observes a dangling pointer.
        retainedTimelines_.push_back(std::move(timeline));
        if (retainedTimelines_.size() > 4) {
            retainedTimelines_.erase(retainedTimelines_.begin());
        }
    }

    Command loadCmd;
    loadCmd.kind = 6;
    loadCmd.timeline = view;
    commandRing_.Push(loadCmd);

    if (autoPlay) {
        const uint64_t session = nextSessionId_.fetch_add(1, std::memory_order_relaxed);
        Command playCmd;
        playCmd.kind = 7;
        playCmd.valueA = std::max(0.0, startBeat);
        playCmd.valueB = std::clamp(tempoScale, 0.25, 2.0);
        playCmd.sessionId = session;
        commandRing_.Push(playCmd);
        isPlayingAtomic_.store(true, std::memory_order_release);
    } else {
        Command tempoCmd;
        tempoCmd.kind = 10;
        tempoCmd.valueA = std::clamp(tempoScale, 0.25, 2.0);
        tempoCmd.modeA = 255;
        tempoCmd.modeB = 255;
        tempoCmd.flagC = false;
        commandRing_.Push(tempoCmd);
        if (startBeat > 0.0) {
            Seek(startBeat, false);
        }
    }
}

void PianoAudioEngine::UpdatePedals(bool sustain, bool sostenuto, bool unaCorda) {
    Command cmd;
    cmd.kind = 4;
    cmd.flagA = sustain;
    cmd.flagB = sostenuto;
    cmd.flagC = unaCorda;
    commandRing_.Push(cmd);
}

void PianoAudioEngine::TriggerNote(int midi, double velocity, double durationSec, double detuneCents) {
    Command cmd;
    cmd.kind = 0;
    cmd.midi = std::clamp(midi, 0, 127);
    cmd.velocity = NormalizeVelocity(velocity);
    cmd.durationSec = (std::isfinite(durationSec) && durationSec > 0.0) ? durationSec : 0.0;
    cmd.detuneCents = std::isfinite(detuneCents) ? std::clamp(detuneCents, -2400.0, 2400.0) : 0.0;
    commandRing_.Push(cmd);
}

void PianoAudioEngine::ReleaseNote(int midi) {
    Command cmd;
    cmd.kind = 1;
    cmd.midi = std::clamp(midi, 0, 127);
    commandRing_.Push(cmd);
}

void PianoAudioEngine::Stop(bool smoothFade) {
    isPlayingAtomic_.store(false, std::memory_order_release);
    Command cmd;
    cmd.kind = smoothFade ? 2 : 3;
    commandRing_.Push(cmd);
    metronome_.StopAll();
    solfege_.Stop();
}

void PianoAudioEngine::Pause() {
    isPlayingAtomic_.store(false, std::memory_order_release);
    Command cmd;
    cmd.kind = 8;
    commandRing_.Push(cmd);
    metronome_.StopAll();
    solfege_.Stop();
}

void PianoAudioEngine::Resume() {
    const uint64_t session = nextSessionId_.fetch_add(1, std::memory_order_relaxed);
    Command cmd;
    cmd.kind = 7;
    cmd.valueA = -1.0;  // Negative sentinel = resume from current beat.
    cmd.valueB = -1.0;  // Keep current tempoScale.
    cmd.sessionId = session;
    commandRing_.Push(cmd);
    isPlayingAtomic_.store(true, std::memory_order_release);
}

void PianoAudioEngine::Seek(double beatOrSec, bool isSeconds) {
    const uint64_t session = nextSessionId_.fetch_add(1, std::memory_order_relaxed);
    Command cmd;
    cmd.kind = isSeconds ? 13 : 9;
    cmd.valueA = std::max(0.0, beatOrSec);
    cmd.sessionId = session;
    commandRing_.Push(cmd);
}

void PianoAudioEngine::SetVolume(double volume) {
    const float clamped = std::isfinite(volume) ? static_cast<float>(std::clamp(volume, 0.0, 1.0)) : 0.85f;
    masterVolumeAtomic_.store(clamped, std::memory_order_release);
}

void PianoAudioEngine::SetEngineModePreference(const std::string& mode) {
    EngineModePreference pref = EngineModePreference::Auto;
    if (mode == "synth" || mode == "SYNTH") {
        pref = EngineModePreference::Synth;
    } else if (mode == "salamander" || mode == "SALAMANDER") {
        pref = EngineModePreference::Salamander;
    }
    Command cmd;
    cmd.kind = 12;
    cmd.modeA = static_cast<uint8_t>(pref);
    commandRing_.Push(cmd);
}

void PianoAudioEngine::SetTestMuted(bool muted) {
    const bool prev = testMuted_.exchange(muted, std::memory_order_acq_rel);
    if (prev == muted) {
        return;
    }
    std::lock_guard<std::mutex> lock(lifecycleMutex_);
    if (muted) {
        StopHardwareRendererLocked();
        if (initialized_) {
            StartVirtualClockLocked();
        }
    } else if (initialized_) {
#if defined(__OHOS__)
        StopVirtualClockLocked();
        if (!StartHardwareRendererLocked()) {
            StartVirtualClockLocked();
        }
#endif
    }
}

void PianoAudioEngine::SetMetronome(bool enabled, double volume) {
    if (std::isfinite(volume)) {
        metronomeVolumeAtomic_.store(static_cast<float>(std::clamp(volume, 0.0, 1.0)), std::memory_order_release);
    }
    if (!enabled) {
        metronome_.StopAll();
    }
    Command cmd;
    cmd.kind = 10;
    cmd.modeA = 255;  // Preserve handMode
    cmd.modeB = 255;  // Preserve vocalMode
    cmd.valueA = -1.0;  // Preserve tempoScale
    cmd.flagA = true;
    cmd.flagB = enabled;
    cmd.flagC = true;  // Update metronome only
    commandRing_.Push(cmd);
}

void PianoAudioEngine::SetVocalSolfege(VocalSolfegeMode mode, double volume) {
    if (std::isfinite(volume)) {
        vocalVolumeAtomic_.store(static_cast<float>(std::clamp(volume, 0.0, 1.0)), std::memory_order_release);
    }
    const float currentVol = vocalVolumeAtomic_.load(std::memory_order_acquire);
    solfege_.SetVocalSolfege(mode, static_cast<double>(currentVol));
    Command cmd;
    cmd.kind = 10;
    cmd.modeA = 255;
    cmd.modeB = static_cast<uint8_t>(mode);
    cmd.valueA = -1.0;
    cmd.flagC = false;
    commandRing_.Push(cmd);
}

void PianoAudioEngine::SetPlaybackConfig(
    double tempoScale,
    HandMode handMode,
    bool showPedal,
    bool metronomeEnabled,
    VocalSolfegeMode vocalMode
) {
    const float currentVocalVol = vocalVolumeAtomic_.load(std::memory_order_acquire);
    solfege_.SetVocalSolfege(vocalMode, static_cast<double>(currentVocalVol));
    if (!metronomeEnabled) {
        metronome_.StopAll();
    }
    Command cmd;
    cmd.kind = 10;
    cmd.valueA = std::clamp(tempoScale, 0.25, 2.0);
    cmd.modeA = static_cast<uint8_t>(handMode);
    cmd.flagA = showPedal;
    cmd.flagB = metronomeEnabled;
    cmd.modeB = static_cast<uint8_t>(vocalMode);
    cmd.flagC = true;
    commandRing_.Push(cmd);
}

void PianoAudioEngine::SetPracticeLoop(double startBeat, double endBeat, bool enabled) {
    Command cmd;
    cmd.kind = 11;
    cmd.flagA = enabled && endBeat > startBeat + 0.01;
    cmd.valueA = std::max(0.0, startBeat);
    cmd.valueB = std::max(cmd.valueA + 0.01, endBeat);
    cmd.sessionId = nextSessionId_.fetch_add(1, std::memory_order_relaxed);
    commandRing_.Push(cmd);
}

void PianoAudioEngine::PublishTelemetry(double beat, double timeSec, bool isPlaying, bool reachedEnd) noexcept {
    SequencerTelemetry next;
    next.beat = beat;
    next.timeSec = timeSec;
    next.beatsPerSecond = rtSequencer_.EffectiveBps();
    next.totalBeats = rtSequencer_.timeline.totalBeats;
    next.sessionId = rtSequencer_.playbackSessionId;
    next.activeGeneration = rtSequencer_.timeline.generation;
    next.renderHeartbeat = rtRenderSampleClock_;
    next.isPlaying = isPlaying;
    next.hasReachedEnd = reachedEnd;
    next.scorePedalActive = rtSequencer_.scorePedalActive;

    const uint64_t seq = telemetrySeq_.load(std::memory_order_relaxed);
    telemetrySeq_.store(seq + 1, std::memory_order_release);
    telemetrySlot_ = next;
    telemetrySeq_.store(seq + 2, std::memory_order_release);
}

SequencerTelemetry PianoAudioEngine::ReadTelemetry() const noexcept {
    SequencerTelemetry snap{};
    for (int attempt = 0; attempt < 8; ++attempt) {
        const uint64_t s1 = telemetrySeq_.load(std::memory_order_acquire);
        if ((s1 & 1u) != 0u) {
            continue;
        }
        snap = telemetrySlot_;
        const uint64_t s2 = telemetrySeq_.load(std::memory_order_acquire);
        if (s1 == s2) {
            return snap;
        }
    }
    return snap;
}

double PianoAudioEngine::GetCurrentTimeSec() const noexcept {
    return ReadTelemetry().timeSec;
}

double PianoAudioEngine::GetCurrentBeat() const noexcept {
    return ReadTelemetry().beat;
}

int PianoAudioEngine::GetLoadedSampleCount() const noexcept {
    return loadedSampleCount_.load(std::memory_order_acquire);
}

std::string PianoAudioEngine::GetEngineModeString() const {
    switch (static_cast<EngineMode>(engineModeAtomic_.load(std::memory_order_acquire))) {
        case EngineMode::Salamander: return "salamander";
        case EngineMode::Loading: return "loading";
        case EngineMode::Synth:
        default: return "synth";
    }
}

bool PianoAudioEngine::IsPlaying() const noexcept {
    return isPlayingAtomic_.load(std::memory_order_acquire);
}

bool PianoAudioEngine::IsTestMuted() const noexcept {
    return testMuted_.load(std::memory_order_acquire);
}

OfflineRenderResult PianoAudioEngine::RenderOfflineForTest(double durationSec, double sampleRate) {
    const double sr = (sampleRate >= 8000.0 && sampleRate <= 96000.0) ? sampleRate : kDefaultSampleRate;
    const double clampedDur = std::clamp(durationSec, 0.01, 10.0);
    const size_t totalFrames = static_cast<size_t>(std::lround(sr * clampedDur));

    rtOutputSampleRate_ = sr;
    metronome_.Prepare(sr);
    solfege_.Prepare(sr);
    reverb_.Prepare(sr);

    OfflineRenderResult result;
    result.sampleRate = sr;
    result.channels = 2;
    result.frames = totalFrames;
    result.interleavedPcm.resize(totalFrames * 2, 0.0f);

    size_t offset = 0;
    double peak = 0.0;
    double sumSq = 0.0;
    while (offset < totalFrames) {
        const size_t chunk = std::min<size_t>(256, totalFrames - offset);
        float* dst = result.interleavedPcm.data() + offset * 2;
        RenderInterleavedFloat(dst, chunk);
        for (size_t i = 0; i < chunk * 2; ++i) {
            const double v = std::fabs(static_cast<double>(dst[i]));
            if (v > peak) peak = v;
            sumSq += v * v;
        }
        offset += chunk;
    }

    result.peak = static_cast<float>(peak);
    result.rms = static_cast<float>(std::sqrt(sumSq / static_cast<double>(std::max<size_t>(1, totalFrames * 2))));
    return result;
}

void PianoAudioEngine::RenderInterleavedFloat(float* outInterleaved, size_t frames) noexcept {
    if (outInterleaved == nullptr || frames == 0) {
        return;
    }
    size_t done = 0;
    while (done < frames) {
        const size_t chunk = std::min(frames - done, kRenderScratchFrames);
        RenderStereoPlanarBlock(scratchLeft_, scratchRight_, chunk);
        float* dst = outInterleaved + done * 2;
        for (size_t i = 0; i < chunk; ++i) {
            dst[i * 2] = scratchLeft_[i];
            dst[i * 2 + 1] = scratchRight_[i];
        }
        done += chunk;
    }
}

void PianoAudioEngine::RenderInterleavedS16(int16_t* outInterleaved, size_t frames) noexcept {
    if (outInterleaved == nullptr || frames == 0) {
        return;
    }
    size_t done = 0;
    while (done < frames) {
        const size_t chunk = std::min(frames - done, kRenderScratchFrames);
        RenderStereoPlanarBlock(scratchLeft_, scratchRight_, chunk);
        int16_t* dst = outInterleaved + done * 2;
        for (size_t i = 0; i < chunk; ++i) {
            const float l = std::clamp(scratchLeft_[i], -1.0f, 1.0f);
            const float r = std::clamp(scratchRight_[i], -1.0f, 1.0f);
            dst[i * 2] = static_cast<int16_t>(l * 32767.0f);
            dst[i * 2 + 1] = static_cast<int16_t>(r * 32767.0f);
        }
        done += chunk;
    }
}

void PianoAudioEngine::RenderStereoPlanarBlock(float* left, float* right, size_t frames) noexcept {
    std::fill_n(left, frames, 0.0f);
    std::fill_n(right, frames, 0.0f);
    std::fill_n(metroLeft_, frames, 0.0f);
    std::fill_n(metroRight_, frames, 0.0f);

    sampleInstallRing_.Drain([this](const SampleInstallCommand& install) noexcept {
        if (install.slotIndex >= 0 && install.slotIndex < kSalamanderSampleCount) {
            rtSampleSlots_[install.slotIndex] = install.slot;
        }
    });
    commandRing_.Drain([this](const Command& cmd) noexcept {
        ApplyCommandRealtime(cmd);
    });
    solfege_.DrainExternalCommands();

    // Smoothly track una corda soft pedal gain and filter darkening.
    const float targetUnaGain = rtUnaCordaDown_ ? 0.72f : 1.0f;
    const float targetUnaFilter = rtUnaCordaDown_ ? 0.58f : 1.0f;
    rtUnaCordaGain_ += (targetUnaGain - rtUnaCordaGain_) * 0.25f;
    rtUnaCordaFilterScale_ += (targetUnaFilter - rtUnaCordaFilterScale_) * 0.25f;

    const float masterGain = masterVolumeAtomic_.load(std::memory_order_acquire);
    size_t sliceStart = 0;

    while (sliceStart < frames) {
        const size_t remaining = frames - sliceStart;
        if (!rtSequencer_.isPlaying || !rtSequencer_.timeline.hasTimeline) {
            RenderVoicesAndSolfegeSlice(left + sliceStart, right + sliceStart, remaining, masterGain);
            rtRenderSampleClock_ += static_cast<int64_t>(remaining);
            sliceStart += remaining;
            break;
        }

        FireSequencerEventsRealtime(sliceStart);

        if (rtSequencer_.currentBeat >= rtSequencer_.timeline.totalBeats - kBeatEps) {
            FinishSequencerRealtime();
            continue;
        }

        const double bps = std::max(0.01, rtSequencer_.EffectiveBps());
        const double beatsPerSample = bps / std::max(8000.0, rtOutputSampleRate_);
        const double nextBeat = NextSequencerEventBeatRealtime();
        const double deltaBeats = std::max(0.0, nextBeat - rtSequencer_.currentBeat);
        const double rawFrames = deltaBeats / beatsPerSample;
        size_t sliceLen = remaining;
        if (rawFrames <= 1.0) {
            sliceLen = 1;
        } else if (std::isfinite(rawFrames)) {
            sliceLen = std::max<size_t>(1, std::min(remaining, static_cast<size_t>(std::ceil(rawFrames - 1e-9))));
        }

        RenderVoicesAndSolfegeSlice(left + sliceStart, right + sliceStart, sliceLen, masterGain);
        rtRenderSampleClock_ += static_cast<int64_t>(sliceLen);
        rtSequencer_.currentBeat += static_cast<double>(sliceLen) * beatsPerSample;
        sliceStart += sliceLen;

        if (rtSequencer_.hasPracticeLoop && rtSequencer_.currentBeat >= rtSequencer_.loopEndBeat - kBeatEps) {
            const double overshoot = std::max(0.0, rtSequencer_.currentBeat - rtSequencer_.loopEndBeat);
            RestartPracticeLoopRealtime(rtSequencer_.loopStartBeat, overshoot);
        } else if (rtSequencer_.currentBeat >= rtSequencer_.timeline.totalBeats - kBeatEps) {
            FinishSequencerRealtime();
        }
    }

    // Apply concert hall reverb to piano + solfège bus (with gentle sustain shimmer).
    reverb_.Process(left, right, frames, EffectiveSustainRealtime());

    // Mix dry crisp woodblock metronome directly post-reverb so clicks remain tight.
    const float metroGain = masterGain * metronomeVolumeAtomic_.load(std::memory_order_acquire);
    if (metronome_.RenderAdd(metroLeft_, metroRight_, frames, metroGain)) {
        for (size_t i = 0; i < frames; ++i) {
            left[i] += metroLeft_[i];
            right[i] += metroRight_[i];
        }
    }

    // Gentle soft clip prevents harsh digital distortion during dense chords.
    for (size_t i = 0; i < frames; ++i) {
        left[i] = SoftClip(left[i]);
        right[i] = SoftClip(right[i]);
    }

    const double baseBpm = rtSequencer_.timeline.baseBpm > 20.0 ? rtSequencer_.timeline.baseBpm : 120.0;
    const double currentTimeSec = (rtSequencer_.currentBeat * 60.0) / baseBpm;
    PublishTelemetry(rtSequencer_.currentBeat, currentTimeSec, rtSequencer_.isPlaying, rtSequencer_.hasReachedEnd);
}

bool PianoAudioEngine::RenderVoicesAndSolfegeSlice(float* left, float* right, size_t sliceLen, float masterGain) noexcept {
    bool renderedAny = false;
    const int64_t sliceStartFrame = rtRenderSampleClock_;
    const int64_t sliceEndFrame = sliceStartFrame + static_cast<int64_t>(sliceLen);
    const double sr = rtOutputSampleRate_;
    const float pianoGain = masterGain * rtUnaCordaGain_;

    for (int i = 0; i < kMaxVoices; ++i) {
        PianoVoice& v = voices_[i];
        if (!v.isActive) continue;
        renderedAny = true;

        if (v.hasAutoRelease && !v.isReleasing && sliceEndFrame > v.autoReleaseFrame) {
            const size_t split = static_cast<size_t>(
                std::clamp<int64_t>(v.autoReleaseFrame - sliceStartFrame, 0, static_cast<int64_t>(sliceLen))
            );
            if (split > 0) {
                if (v.isSample) RenderSampleVoice(v, left, right, split, pianoGain);
                else RenderSynthVoice(v, left, right, split, pianoGain);
            }
            v.hasAutoRelease = false;
            if (EffectiveSustainRealtime()) {
                v.heldBySustain = true;
            } else if (!v.heldBySostenuto) {
                const double tau = v.midi >= 84 ? 0.20 : kDamperReleaseTauSec;
                v.isReleasing = true;
                v.releaseDecayFactor = static_cast<float>(std::exp(-1.0 / (tau * sr)));
            }
            const size_t tail = sliceLen - split;
            if (tail > 0 && v.isActive) {
                if (v.isSample) RenderSampleVoice(v, left + split, right + split, tail, pianoGain);
                else RenderSynthVoice(v, left + split, right + split, tail, pianoGain);
            }
        } else {
            if (v.isSample) RenderSampleVoice(v, left, right, sliceLen, pianoGain);
            else RenderSynthVoice(v, left, right, sliceLen, pianoGain);
        }
    }

    const bool vocalRendered = solfege_.RenderAddSlice(left, right, sliceLen, masterGain);
    return renderedAny || vocalRendered;
}

void PianoAudioEngine::RenderSampleVoice(PianoVoice& voice, float* left, float* right, size_t frames, float masterGain) noexcept {
    const SampleSlotView& sample = rtSampleSlots_[voice.sampleSlotIndex];
    if (!sample.isLoaded || sample.left == nullptr || sample.right == nullptr || sample.frameCount <= 4) {
        voice.isActive = false;
        return;
    }

    const size_t maxIndex = sample.frameCount - 2;
    const double fadeStart = static_cast<double>(sample.frameCount > 2048 ? sample.frameCount - 2048 : 0);
    const double fadeSpan = static_cast<double>(std::max<size_t>(1, sample.frameCount - static_cast<size_t>(fadeStart)));
    const float voiceGain = voice.gain * masterGain;
    const float alpha = std::clamp(voice.filterAlpha * rtUnaCordaFilterScale_, 0.04f, 1.0f);
    const float oneMinusAlpha = 1.0f - alpha;

    double pos = voice.readPosition;
    const double inc = voice.readIncrement;
    float attackEnv = voice.attackEnv;
    const float attackStep = voice.attackStep;
    float relEnv = voice.releaseEnv;
    const float relDecay = voice.releaseDecayFactor;
    const bool isReleasing = voice.isReleasing;
    const float panL = voice.panLeft;
    const float panR = voice.panRight;
    float fL = voice.filterStateL;
    float fR = voice.filterStateR;
    const bool stereo = sample.isStereo;
    const bool useLinear = std::abs(inc - 1.0) < 1e-4;
    constexpr float kInvS16 = 1.0f / 32768.0f;

    for (size_t f = 0; f < frames; ++f) {
        const size_t idx = static_cast<size_t>(pos);
        if (idx >= maxIndex) {
            voice.isActive = false;
            break;
        }
        if (attackEnv < 1.0f) {
            attackEnv = std::min(1.0f, attackEnv + attackStep);
        }
        if (isReleasing) {
            relEnv = relEnv * relDecay - voice.restrikeStep;
            if (relEnv < 0.0008f) {
                voice.isActive = false;
                break;
            }
        }
        const float endFade = pos > fadeStart ? static_cast<float>(std::max(0.0, 1.0 - (pos - fadeStart) / fadeSpan)) : 1.0f;
        const float frac = static_cast<float>(pos - static_cast<double>(idx));
        const size_t idx2 = idx + 1;
        float rawL = 0.0f;
        float rawR = 0.0f;
        if (useLinear || relEnv < 0.12f) {
            const float l0 = static_cast<float>(sample.left[idx]) * kInvS16;
            const float l1 = static_cast<float>(sample.left[idx2]) * kInvS16;
            rawL = l0 + (l1 - l0) * frac;
            if (stereo) {
                const float r0 = static_cast<float>(sample.right[idx]) * kInvS16;
                const float r1 = static_cast<float>(sample.right[idx2]) * kInvS16;
                rawR = r0 + (r1 - r0) * frac;
            } else {
                rawR = rawL;
            }
        } else {
            const size_t idx0 = idx > 0 ? idx - 1 : 0;
            const size_t idx3 = idx + 2 < sample.frameCount ? idx + 2 : sample.frameCount - 1;
            rawL = Hermite4(
                static_cast<float>(sample.left[idx0]) * kInvS16,
                static_cast<float>(sample.left[idx]) * kInvS16,
                static_cast<float>(sample.left[idx2]) * kInvS16,
                static_cast<float>(sample.left[idx3]) * kInvS16,
                frac
            );
            rawR = stereo ? Hermite4(
                static_cast<float>(sample.right[idx0]) * kInvS16,
                static_cast<float>(sample.right[idx]) * kInvS16,
                static_cast<float>(sample.right[idx2]) * kInvS16,
                static_cast<float>(sample.right[idx3]) * kInvS16,
                frac
            ) : rawL;
        }

        fL = alpha * rawL + oneMinusAlpha * fL;
        fR = alpha * rawR + oneMinusAlpha * fR;
        const float envGain = voiceGain * attackEnv * relEnv * endFade;
        if (stereo) {
            left[f] += (fL * 0.72f + fR * 0.28f) * panL * 1.414f * envGain;
            right[f] += (fR * 0.72f + fL * 0.28f) * panR * 1.414f * envGain;
        } else {
            left[f] += fL * panL * envGain;
            right[f] += fL * panR * envGain;
        }
        pos += inc;
    }

    voice.readPosition = pos;
    voice.attackEnv = attackEnv;
    voice.releaseEnv = relEnv;
    voice.filterStateL = fL;
    voice.filterStateR = fR;
}

void PianoAudioEngine::RenderSynthVoice(PianoVoice& voice, float* left, float* right, size_t frames, float masterGain) noexcept {
    const float voiceGain = voice.gain * masterGain;
    const float panL = voice.panLeft;
    const float panR = voice.panRight;
    const float alpha = std::clamp(voice.filterAlpha * rtUnaCordaFilterScale_, 0.06f, 1.0f);
    const float oneMinusAlpha = 1.0f - alpha;
    float fL = voice.filterStateL;

    float attackEnv = voice.attackEnv;
    const float attackStep = voice.attackStep;
    float relEnv = voice.releaseEnv;
    const float relDecay = voice.releaseDecayFactor;
    const bool isReleasing = voice.isReleasing;

    double p1 = voice.phase1, p2 = voice.phase2, p3 = voice.phase3, p4 = voice.phase4, p6 = voice.phase6;
    const double i1 = voice.inc1, i2 = voice.inc2, i3 = voice.inc3, i4 = voice.inc4, i6 = voice.inc6;
    float e1 = voice.env1, e2 = voice.env2, e3 = voice.env3, e4 = voice.env4, e6 = voice.env6;
    const float d1 = voice.decay1, d2 = voice.decay2, d3 = voice.decay3, d4 = voice.decay4, d6 = voice.decay6;
    int hammerRemain = voice.hammerFramesRemaining;
    const float hammerGain = voice.hammerGain;
    uint32_t seed = voice.hammerNoiseSeed;

    for (size_t f = 0; f < frames; ++f) {
        if (attackEnv < 1.0f) {
            attackEnv = std::min(1.0f, attackEnv + attackStep);
        }
        if (isReleasing) {
            relEnv = relEnv * relDecay - voice.restrikeStep;
            if (relEnv < 0.0008f) {
                voice.isActive = false;
                break;
            }
        }
        if (e1 < 0.0003f) {
            voice.isActive = false;
            break;
        }

        float sum = static_cast<float>(std::sin(p1)) * e1;
        p1 += i1; if (p1 >= kTwoPi) p1 -= kTwoPi; e1 *= d1;
        if (i2 > 0.0) { sum += static_cast<float>(std::sin(p2)) * e2; p2 += i2; if (p2 >= kTwoPi) p2 -= kTwoPi; e2 *= d2; }
        if (i3 > 0.0) { sum += static_cast<float>(std::sin(p3)) * e3; p3 += i3; if (p3 >= kTwoPi) p3 -= kTwoPi; e3 *= d3; }
        if (i4 > 0.0) { sum += static_cast<float>(std::sin(p4)) * e4; p4 += i4; if (p4 >= kTwoPi) p4 -= kTwoPi; e4 *= d4; }
        if (i6 > 0.0) { sum += static_cast<float>(std::sin(p6)) * e6; p6 += i6; if (p6 >= kTwoPi) p6 -= kTwoPi; e6 *= d6; }

        if (hammerRemain > 0) {
            seed = seed * 1664525u + 1013904223u;
            const float white = (static_cast<float>(seed) / static_cast<float>(UINT32_MAX)) * 2.0f - 1.0f;
            const float hEnv = std::min(1.0f, static_cast<float>(hammerRemain) / 180.0f);
            sum += white * hEnv * hammerGain;
            --hammerRemain;
        }

        fL = alpha * sum + oneMinusAlpha * fL;
        const float out = fL * voiceGain * attackEnv * relEnv;
        left[f] += out * panL;
        right[f] += out * panR;
    }

    voice.attackEnv = attackEnv;
    voice.releaseEnv = relEnv;
    voice.phase1 = p1; voice.phase2 = p2; voice.phase3 = p3; voice.phase4 = p4; voice.phase6 = p6;
    voice.env1 = e1; voice.env2 = e2; voice.env3 = e3; voice.env4 = e4; voice.env6 = e6;
    voice.hammerFramesRemaining = hammerRemain;
    voice.hammerNoiseSeed = seed;
    voice.filterStateL = fL;
}

void PianoAudioEngine::ApplyCommandRealtime(const Command& cmd) noexcept {
    switch (cmd.kind) {
        case 0:  // noteOn
            TriggerNoteOnRealtime(cmd.midi, cmd.velocity, cmd.durationSec, cmd.detuneCents);
            break;
        case 1:  // noteOff
            TriggerNoteOffRealtime(cmd.midi);
            break;
        case 2:  // stopSmooth: cancel future notes immediately, let ringing voices decay naturally
            rtSequencer_.isPlaying = false;
            rtSequencer_.scorePedalActive = false;
            rtScoreSustain_ = false;
            ReleaseAllVoicesRealtime(kSmoothStopReleaseTauSec, false);
            solfege_.StopRealtime();
            break;
        case 3:  // stopImmediate
            rtSequencer_.isPlaying = false;
            rtSequencer_.hasPracticeLoop = false;
            rtSequencer_.currentBeat = 0.0;
            rtSequencer_.scorePedalActive = false;
            rtScoreSustain_ = false;
            rtManualSustain_ = false;
            rtSostenutoDown_ = false;
            ReleaseAllVoicesRealtime(kFastStopReleaseTauSec, false);
            solfege_.StopRealtime();
            break;
        case 4: {  // updatePedals(sustain, sostenuto, unaCorda)
            const bool prevEffSustain = EffectiveSustainRealtime();
            rtManualSustain_ = cmd.flagA;
            if (prevEffSustain && !EffectiveSustainRealtime()) {
                ReleaseSustainedVoicesRealtime();
            }
            const bool prevSostenuto = rtSostenutoDown_;
            rtSostenutoDown_ = cmd.flagB;
            if (!prevSostenuto && rtSostenutoDown_) {
                // Capture all currently sounding non-releasing voices at moment of engagement.
                for (int i = 0; i < kMaxVoices; ++i) {
                    if (voices_[i].isActive && !voices_[i].isReleasing) {
                        voices_[i].heldBySostenuto = true;
                    }
                }
            } else if (prevSostenuto && !rtSostenutoDown_) {
                ReleaseSostenutoVoicesRealtime();
            }
            rtUnaCordaDown_ = cmd.flagC;
            break;
        }
        case 5:  // setSampleRate
            if (cmd.valueA >= 8000.0 && cmd.valueA <= 96000.0) {
                rtOutputSampleRate_ = cmd.valueA;
                reverb_.Prepare(cmd.valueA);
            }
            break;
        case 6:  // loadTimeline
            rtSequencer_.hasPracticeLoop = false;
            rtSequencer_.timeline = cmd.timeline;
            rtSequencer_.isPlaying = false;
            rtSequencer_.currentBeat = 0.0;
            rtSequencer_.hasReachedEnd = false;
            rtSequencer_.scorePedalActive = false;
            ResetSequencerCursorsRealtime(0.0);
            SyncScorePedalRealtime();
            break;
        case 7: {  // play / resume
            if (!rtSequencer_.timeline.hasTimeline) return;
            const double startBeat = (cmd.valueA >= 0.0)
                ? std::clamp(cmd.valueA, 0.0, rtSequencer_.timeline.totalBeats)
                : rtSequencer_.currentBeat;
            if (cmd.valueB >= 0.25 && cmd.valueB <= 2.0) {
                rtSequencer_.tempoScale = cmd.valueB;
            }
            rtSequencer_.playbackSessionId = cmd.sessionId;
            rtSequencer_.currentBeat = startBeat;
            rtSequencer_.hasReachedEnd = false;
            rtSequencer_.isPlaying = true;
            ResetSequencerCursorsRealtime(startBeat);
            SyncScorePedalRealtime();
            break;
        }
        case 8:  // pause
            rtSequencer_.isPlaying = false;
            rtSequencer_.scorePedalActive = false;
            SyncScorePedalRealtime();
            ReleaseAllVoicesRealtime(kDamperReleaseTauSec, false);
            solfege_.StopRealtime();
            break;
        case 9: {  // seek (beat)
            if (!rtSequencer_.timeline.hasTimeline) return;
            const double clamped = std::clamp(cmd.valueA, 0.0, rtSequencer_.timeline.totalBeats);
            rtSequencer_.playbackSessionId = cmd.sessionId;
            rtSequencer_.currentBeat = clamped;
            rtSequencer_.hasReachedEnd = false;
            ReleaseAllVoicesRealtime(kFastStopReleaseTauSec, false);
            solfege_.StopRealtime();
            ResetSequencerCursorsRealtime(clamped);
            SyncScorePedalRealtime();
            break;
        }
        case 13: {  // seek (seconds)
            if (!rtSequencer_.timeline.hasTimeline) return;
            const double baseBpm = rtSequencer_.timeline.baseBpm > 20.0 ? rtSequencer_.timeline.baseBpm : 120.0;
            const double beat = (cmd.valueA * baseBpm) / 60.0;
            const double clamped = std::clamp(beat, 0.0, rtSequencer_.timeline.totalBeats);
            rtSequencer_.playbackSessionId = cmd.sessionId;
            rtSequencer_.currentBeat = clamped;
            rtSequencer_.hasReachedEnd = false;
            ReleaseAllVoicesRealtime(kFastStopReleaseTauSec, false);
            solfege_.StopRealtime();
            ResetSequencerCursorsRealtime(clamped);
            SyncScorePedalRealtime();
            break;
        }
        case 10: {  // updateConfig
            const bool metroTurnedOn = !rtSequencer_.metronomeEnabled && cmd.flagB;
            if (cmd.valueA >= 0.25 && cmd.valueA <= 2.0) {
                rtSequencer_.tempoScale = cmd.valueA;
            }
            if (cmd.modeA != 255) {
                const HandMode nextHand = static_cast<HandMode>(std::min<uint8_t>(2, cmd.modeA));
                const bool handChanged = nextHand != rtSequencer_.handMode;
                rtSequencer_.handMode = nextHand;
                if (handChanged && rtSequencer_.isPlaying) {
                    ReleaseAllVoicesRealtime(kFastStopReleaseTauSec, false);
                    solfege_.StopRealtime();
                    ResetSequencerCursorsRealtime(rtSequencer_.currentBeat);
                }
            }
            if (cmd.flagC) {
                rtSequencer_.showPedal = cmd.flagA;
                rtSequencer_.metronomeEnabled = cmd.flagB;
                if (metroTurnedOn) {
                    rtSequencer_.nextMetronomeIndex = LowerBoundMetronomesRealtime(rtSequencer_.currentBeat - kBeatEps);
                }
            }
            if (cmd.modeB != 255) {
                const VocalSolfegeMode nextVocal = static_cast<VocalSolfegeMode>(std::min<uint8_t>(2, cmd.modeB));
                const bool vocalTurnedOn = rtSequencer_.vocalMode == VocalSolfegeMode::Off && nextVocal != VocalSolfegeMode::Off;
                const bool vocalTurnedOff = rtSequencer_.vocalMode != VocalSolfegeMode::Off && nextVocal == VocalSolfegeMode::Off;
                rtSequencer_.vocalMode = nextVocal;
                if (vocalTurnedOn) {
                    rtSequencer_.nextLeadIndex = LowerBoundLeadsRealtime(rtSequencer_.currentBeat - kBeatEps);
                }
                if (vocalTurnedOff) {
                    solfege_.StopRealtime();
                }
            }
            SyncScorePedalRealtime();
            break;
        }
        case 11:  // practiceLoop
            rtSequencer_.playbackSessionId = cmd.sessionId;
            rtSequencer_.hasPracticeLoop = cmd.flagA;
            rtSequencer_.loopStartBeat = cmd.valueA;
            rtSequencer_.loopEndBeat = cmd.valueB;
            if (cmd.flagA) {
                rtSequencer_.hasReachedEnd = false;
                RestartPracticeLoopRealtime(cmd.valueA, 0.0);
            }
            break;
        case 12:  // engineModePref
            rtEngineModePref_ = static_cast<EngineModePreference>(std::min<uint8_t>(2, cmd.modeA));
            break;
        default:
            break;
    }
}

void PianoAudioEngine::FireSequencerEventsRealtime(size_t sliceStart) noexcept {
    const RTTimelineView& tl = rtSequencer_.timeline;
    const double currentBeat = rtSequencer_.currentBeat;
    const double bps = std::max(0.01, rtSequencer_.EffectiveBps());

    if (tl.pedals != nullptr) {
        while (rtSequencer_.nextPedalIndex < tl.pedalCount) {
            const RTPedalEvent& ev = tl.pedals[rtSequencer_.nextPedalIndex];
            if (ev.beat > currentBeat + kBeatEps) break;
            ++rtSequencer_.nextPedalIndex;
            rtSequencer_.scorePedalActive = ev.active;
            SyncScorePedalRealtime();
        }
    }

    if (tl.notes != nullptr) {
        while (rtSequencer_.nextNoteIndex < tl.noteCount) {
            const RTNoteEvent& ev = tl.notes[rtSequencer_.nextNoteIndex];
            if (ev.startBeat > currentBeat + kBeatEps) break;
            ++rtSequencer_.nextNoteIndex;
            if (!MatchesHandModeRealtime(ev.handRaw)) continue;
            const double remaining = ev.durationBeats - (rtSequencer_.hasPracticeLoop ? std::max(0.0, currentBeat - ev.startBeat) : 0.0);
            if (remaining <= kBeatEps) continue;
            const double durSec = std::max(0.04, remaining / bps);
            TriggerNoteOnRealtime(ev.midi, ev.velocity, durSec, ev.detuneCents);
        }
    }

    if (rtSequencer_.vocalMode != VocalSolfegeMode::Off && tl.leads != nullptr) {
        const bool useFixed = (rtSequencer_.vocalMode == VocalSolfegeMode::Fixed);
        while (rtSequencer_.nextLeadIndex < tl.leadCount) {
            const RTLeadEvent& ev = tl.leads[rtSequencer_.nextLeadIndex];
            if (ev.startBeat > currentBeat + kBeatEps) break;
            ++rtSequencer_.nextLeadIndex;
            if (!MatchesHandModeRealtime(ev.handRaw)) continue;
            const double remaining = ev.durationBeats - (rtSequencer_.hasPracticeLoop ? std::max(0.0, currentBeat - ev.startBeat) : 0.0);
            if (remaining <= kBeatEps) continue;
            const double durSec = std::max(0.06, remaining / bps);
            const int sylIdx = useFixed ? ev.fixedSyllableIndex : ev.movableSyllableIndex;
            solfege_.TriggerNoteRealtime(ev.midi, sylIdx, durSec, ev.velocity);
        }
    }

    if (rtSequencer_.metronomeEnabled && tl.metronomes != nullptr) {
        const int64_t epoch = metronome_.CurrentStopEpoch();
        while (rtSequencer_.nextMetronomeIndex < tl.metronomeCount) {
            const RTMetronomeEvent& ev = tl.metronomes[rtSequencer_.nextMetronomeIndex];
            if (ev.beat > currentBeat + kBeatEps) break;
            ++rtSequencer_.nextMetronomeIndex;
            metronome_.TriggerFromSequencer(ev.isAccent, 0.78f, static_cast<int>(sliceStart), epoch);
        }
    }
}

double PianoAudioEngine::NextSequencerEventBeatRealtime() const noexcept {
    const RTTimelineView& tl = rtSequencer_.timeline;
    double earliest = rtSequencer_.hasPracticeLoop ? rtSequencer_.loopEndBeat : tl.totalBeats;
    if (tl.pedals != nullptr && rtSequencer_.nextPedalIndex < tl.pedalCount) {
        earliest = std::min(earliest, tl.pedals[rtSequencer_.nextPedalIndex].beat);
    }
    if (tl.notes != nullptr && rtSequencer_.nextNoteIndex < tl.noteCount) {
        earliest = std::min(earliest, tl.notes[rtSequencer_.nextNoteIndex].startBeat);
    }
    if (rtSequencer_.vocalMode != VocalSolfegeMode::Off && tl.leads != nullptr && rtSequencer_.nextLeadIndex < tl.leadCount) {
        earliest = std::min(earliest, tl.leads[rtSequencer_.nextLeadIndex].startBeat);
    }
    if (rtSequencer_.metronomeEnabled && tl.metronomes != nullptr && rtSequencer_.nextMetronomeIndex < tl.metronomeCount) {
        earliest = std::min(earliest, tl.metronomes[rtSequencer_.nextMetronomeIndex].beat);
    }
    return earliest;
}

void PianoAudioEngine::RestartPracticeLoopRealtime(double startBeat, double overshoot) noexcept {
    ReleaseAllVoicesRealtime(kFastStopReleaseTauSec, true);
    solfege_.StopRealtime();
    rtSequencer_.currentBeat = startBeat + overshoot;
    ResetSequencerCursorsRealtime(startBeat);
    SyncScorePedalRealtime();
}

void PianoAudioEngine::FinishSequencerRealtime() noexcept {
    rtSequencer_.currentBeat = rtSequencer_.timeline.totalBeats;
    rtSequencer_.isPlaying = false;
    rtSequencer_.hasReachedEnd = true;
    rtSequencer_.scorePedalActive = false;
    isPlayingAtomic_.store(false, std::memory_order_release);
    SyncScorePedalRealtime();
    solfege_.StopRealtime();
}

void PianoAudioEngine::ResetSequencerCursorsRealtime(double beat) noexcept {
    const double lookback = rtSequencer_.hasPracticeLoop ? rtSequencer_.timeline.maxDuration : 0.0;
    rtSequencer_.nextNoteIndex = LowerBoundNotesRealtime(beat - lookback - kBeatEps);
    rtSequencer_.nextLeadIndex = LowerBoundLeadsRealtime(beat - lookback - kBeatEps);
    rtSequencer_.nextMetronomeIndex = LowerBoundMetronomesRealtime(beat - kBeatEps);

    size_t pedalIdx = 0;
    bool active = false;
    if (rtSequencer_.timeline.pedals != nullptr) {
        size_t high = rtSequencer_.timeline.pedalCount;
        while (pedalIdx < high) {
            const size_t mid = (pedalIdx + high) >> 1;
            if (rtSequencer_.timeline.pedals[mid].beat <= beat + kBeatEps) {
                pedalIdx = mid + 1;
            } else {
                high = mid;
            }
        }
        if (pedalIdx > 0) {
            active = rtSequencer_.timeline.pedals[pedalIdx - 1].active;
        }
    }
    rtSequencer_.nextPedalIndex = pedalIdx;
    rtSequencer_.scorePedalActive = active;
}

void PianoAudioEngine::SyncScorePedalRealtime() noexcept {
    const bool nextScorePedal = rtSequencer_.isPlaying && rtSequencer_.showPedal && rtSequencer_.scorePedalActive;
    const bool wasEff = EffectiveSustainRealtime();
    rtScoreSustain_ = nextScorePedal;
    if (wasEff && !EffectiveSustainRealtime()) {
        ReleaseSustainedVoicesRealtime();
    }
}

bool PianoAudioEngine::MatchesHandModeRealtime(uint8_t handRaw) const noexcept {
    switch (rtSequencer_.handMode) {
        case HandMode::Right: return handRaw == 0;
        case HandMode::Left: return handRaw == 1;
        case HandMode::Both:
        default: return true;
    }
}

size_t PianoAudioEngine::LowerBoundNotesRealtime(double beat) const noexcept {
    if (rtSequencer_.timeline.notes == nullptr) return 0;
    size_t low = 0;
    size_t high = rtSequencer_.timeline.noteCount;
    while (low < high) {
        const size_t mid = (low + high) >> 1;
        if (rtSequencer_.timeline.notes[mid].startBeat < beat) low = mid + 1;
        else high = mid;
    }
    return low;
}

size_t PianoAudioEngine::LowerBoundLeadsRealtime(double beat) const noexcept {
    if (rtSequencer_.timeline.leads == nullptr) return 0;
    size_t low = 0;
    size_t high = rtSequencer_.timeline.leadCount;
    while (low < high) {
        const size_t mid = (low + high) >> 1;
        if (rtSequencer_.timeline.leads[mid].startBeat < beat) low = mid + 1;
        else high = mid;
    }
    return low;
}

size_t PianoAudioEngine::LowerBoundMetronomesRealtime(double beat) const noexcept {
    if (rtSequencer_.timeline.metronomes == nullptr) return 0;
    size_t low = 0;
    size_t high = rtSequencer_.timeline.metronomeCount;
    while (low < high) {
        const size_t mid = (low + high) >> 1;
        if (rtSequencer_.timeline.metronomes[mid].beat < beat) low = mid + 1;
        else high = mid;
    }
    return low;
}

void PianoAudioEngine::ReleaseSustainedVoicesRealtime() noexcept {
    const float factor = static_cast<float>(std::exp(-1.0 / (kDamperReleaseTauSec * rtOutputSampleRate_)));
    for (int i = 0; i < kMaxVoices; ++i) {
        if (voices_[i].isActive && voices_[i].heldBySustain) {
            voices_[i].heldBySustain = false;
            if (!voices_[i].heldBySostenuto) {
                voices_[i].isReleasing = true;
                voices_[i].releaseDecayFactor = factor;
            }
        }
    }
}

void PianoAudioEngine::ReleaseSostenutoVoicesRealtime() noexcept {
    const float factor = static_cast<float>(std::exp(-1.0 / (kDamperReleaseTauSec * rtOutputSampleRate_)));
    for (int i = 0; i < kMaxVoices; ++i) {
        if (voices_[i].isActive && voices_[i].heldBySostenuto) {
            voices_[i].heldBySostenuto = false;
            if (!voices_[i].heldBySustain && !EffectiveSustainRealtime() && !voices_[i].hasAutoRelease) {
                voices_[i].isReleasing = true;
                voices_[i].releaseDecayFactor = factor;
            }
        }
    }
}

void PianoAudioEngine::ReleaseAllVoicesRealtime(double releaseTauSec, bool preserveHeldKeys) noexcept {
    const float factor = static_cast<float>(std::exp(-1.0 / (std::max(0.005, releaseTauSec) * rtOutputSampleRate_)));
    for (int i = 0; i < kMaxVoices; ++i) {
        if (!voices_[i].isActive) continue;
        if (preserveHeldKeys && !voices_[i].hasAutoRelease && !voices_[i].heldBySustain && !voices_[i].heldBySostenuto) {
            continue;
        }
        voices_[i].heldBySustain = false;
        voices_[i].heldBySostenuto = false;
        voices_[i].hasAutoRelease = false;
        voices_[i].isReleasing = true;
        voices_[i].releaseDecayFactor = factor;
    }
}

void PianoAudioEngine::TriggerNoteOffRealtime(int midi) noexcept {
    const int clampedMidi = std::clamp(midi, 0, 127);
    const double tau = clampedMidi >= 84 ? 0.20 : kDamperReleaseTauSec;
    const float factor = static_cast<float>(std::exp(-1.0 / (tau * rtOutputSampleRate_)));
    for (int i = 0; i < kMaxVoices; ++i) {
        PianoVoice& v = voices_[i];
        if (!v.isActive || v.midi != clampedMidi || v.isReleasing) continue;
        v.hasAutoRelease = false;
        if (EffectiveSustainRealtime()) {
            v.heldBySustain = true;
        } else if (!v.heldBySostenuto) {
            v.isReleasing = true;
            v.releaseDecayFactor = factor;
        }
    }
}

void PianoAudioEngine::TriggerNoteOnRealtime(int midi, double normVel, double durationSec, double detuneCents) noexcept {
    const int clampedMidi = std::clamp(midi, 0, 127);
    const double vel = std::clamp(normVel, 0.03, 1.0);
    const double validDetune = std::isfinite(detuneCents) ? std::clamp(detuneCents, -2400.0, 2400.0) : 0.0;
    const double sr = rtOutputSampleRate_;

    int fadingIndex = -1;
    for (int i = 0; i < kMaxVoices; ++i) {
        PianoVoice& v = voices_[i];
        if (!v.isActive || v.isReleasing || v.midi != clampedMidi || v.detuneCents != validDetune) continue;
        if (v.attackEnv == 0.0f) {
            v.isActive = false;
            continue;
        }
        fadingIndex = i;
        v.heldBySustain = false;
        v.heldBySostenuto = false;
        v.hasAutoRelease = false;
        v.isReleasing = true;
        v.attackStep = 0.0f;
        v.releaseDecayFactor = 1.0f;
        v.restrikeStep = 1.0f / static_cast<float>(kRestrikeFadeSec * sr);
    }

    const int slotIndex = AllocateVoiceSlotRealtime(fadingIndex);
    ++rtVoiceSequence_;

    const double pan = MidiToPan(clampedMidi);
    const double panAngle = (pan + 1.0) * (kPi * 0.25);
    const float panL = static_cast<float>(std::cos(panAngle));
    const float panR = static_cast<float>(std::sin(panAngle));

    bool hasAuto = false;
    int64_t autoFrame = 0;
    if (std::isfinite(durationSec) && durationSec > 0.0) {
        hasAuto = true;
        autoFrame = rtRenderSampleClock_ + std::max<int64_t>(64, static_cast<int64_t>(durationSec * sr));
    }

    const double cutoffHz = 1200.0 + std::pow(vel, 1.3) * 14500.0;
    const double omega = kTwoPi * std::min(cutoffHz, sr * 0.44) / sr;
    const float filterAlpha = static_cast<float>(std::clamp(omega / (omega + 1.0), 0.05, 1.0));

    const int bestSampleIdx = (rtEngineModePref_ == EngineModePreference::Synth)
        ? -1
        : FindNearestSampleIndexRealtime(clampedMidi);

    PianoVoice voice;
    voice.isActive = true;
    voice.midi = clampedMidi;
    voice.detuneCents = validDetune;
    voice.voiceOrder = rtVoiceSequence_;
    voice.hasAutoRelease = hasAuto;
    voice.autoReleaseFrame = autoFrame;
    voice.panLeft = panL;
    voice.panRight = panR;
    voice.filterAlpha = filterAlpha;

    if (bestSampleIdx >= 0) {
        const SampleSlotView& s = rtSampleSlots_[bestSampleIdx];
        const double semitoneDiff = static_cast<double>(clampedMidi - s.midi) + validDetune / 100.0;
        voice.isSample = true;
        voice.sampleSlotIndex = bestSampleIdx;
        voice.readPosition = 0.0;
        voice.readIncrement = std::pow(2.0, semitoneDiff / 12.0) * (s.sampleRate / sr);
        voice.gain = static_cast<float>(std::pow(vel, 1.42) * 0.62);
        voice.attackStep = static_cast<float>(1.0 / std::max(1.0, kSampleAttackSec * sr));
    } else {
        const double freq = 440.0 * std::pow(2.0, (static_cast<double>(clampedMidi - 69) + validDetune / 100.0) / 12.0);
        const double inharm = MidiToInharmonicity(clampedMidi);
        const double baseDecay = MidiToDecaySeconds(clampedMidi);
        const float brightness = static_cast<float>(0.35 + 0.65 * vel);
        auto partialInc = [freq, inharm, sr](double h) noexcept -> double {
            const double stretched = freq * h * std::sqrt(1.0 + inharm * h * h);
            return stretched >= sr * 0.45 ? 0.0 : (kTwoPi * stretched / sr);
        };
        auto partialDecay = [baseDecay, sr](double mult) noexcept -> float {
            return static_cast<float>(std::exp(-1.0 / std::max(0.05, baseDecay * mult * sr)));
        };

        voice.isSample = false;
        voice.gain = static_cast<float>(std::pow(vel, 1.48) * 0.25);
        voice.attackStep = static_cast<float>(1.0 / std::max(1.0, kSynthAttackSec * sr));
        voice.inc1 = partialInc(1.0);
        voice.inc2 = partialInc(2.0);
        voice.inc3 = partialInc(3.0);
        voice.inc4 = partialInc(4.0);
        voice.inc6 = partialInc(6.0);
        voice.env1 = 1.0f;
        voice.env2 = 0.42f * brightness;
        voice.env3 = 0.21f * brightness;
        voice.env4 = 0.11f * brightness * brightness;
        voice.env6 = 0.045f * brightness * brightness;
        voice.decay1 = partialDecay(1.0);
        voice.decay2 = partialDecay(0.78);
        voice.decay3 = partialDecay(0.58);
        voice.decay4 = partialDecay(0.42);
        voice.decay6 = partialDecay(0.28);
        voice.hammerFramesRemaining = std::max(16, static_cast<int>(0.004 * sr));
        voice.hammerGain = static_cast<float>(0.14 * vel);
        voice.hammerNoiseSeed = static_cast<uint32_t>((rtVoiceSequence_ * 2654435761ull) ^ static_cast<uint64_t>(clampedMidi + 17));
    }
    voices_[slotIndex] = voice;
}

int PianoAudioEngine::AllocateVoiceSlotRealtime(int fadingIndex) noexcept {
    for (int i = 0; i < kMaxVoices; ++i) {
        if (!voices_[i].isActive) return i;
    }
    int bestRel = -1;
    float lowestEnv = 2.0f;
    for (int i = 0; i < kMaxVoices; ++i) {
        if (i != fadingIndex && voices_[i].isReleasing && voices_[i].releaseEnv < lowestEnv) {
            lowestEnv = voices_[i].releaseEnv;
            bestRel = i;
        }
    }
    if (bestRel >= 0) return bestRel;

    int oldest = fadingIndex == 0 ? 1 : 0;
    for (int i = 1; i < kMaxVoices; ++i) {
        if (i == fadingIndex) continue;
        const bool oldPed = voices_[oldest].heldBySustain || voices_[oldest].heldBySostenuto;
        const bool curPed = voices_[i].heldBySustain || voices_[i].heldBySostenuto;
        if (curPed != oldPed) {
            if (curPed) oldest = i;
        } else if (voices_[i].voiceOrder < voices_[oldest].voiceOrder) {
            oldest = i;
        }
    }
    return oldest;
}

int PianoAudioEngine::FindNearestSampleIndexRealtime(int targetMidi) const noexcept {
    int bestIdx = -1;
    int bestDist = kMaxSamplePitchShiftSemitones + 1;
    for (int i = 0; i < kSalamanderSampleCount; ++i) {
        if (!rtSampleSlots_[i].isLoaded) continue;
        const int dist = std::abs(rtSampleSlots_[i].midi - targetMidi);
        if (dist < bestDist) {
            bestDist = dist;
            bestIdx = i;
            if (dist == 0) break;
        }
    }
    return bestIdx;
}

double PianoAudioEngine::MidiToPan(int midi) noexcept {
    const double norm = static_cast<double>(midi - kMinPianoMidi) / static_cast<double>(kMaxPianoMidi - kMinPianoMidi);
    return std::clamp(norm * 1.1 - 0.55, -0.55, 0.55);
}

double PianoAudioEngine::MidiToDecaySeconds(int midi) noexcept {
    const double norm = std::clamp(
        static_cast<double>(midi - kMinPianoMidi) / static_cast<double>(kMaxPianoMidi - kMinPianoMidi),
        0.0, 1.0
    );
    return 5.1 * std::pow(0.8 / 5.1, std::pow(norm, 0.9));
}

double PianoAudioEngine::MidiToInharmonicity(int midi) noexcept {
    const double norm = std::clamp(
        static_cast<double>(midi - kMinPianoMidi) / static_cast<double>(kMaxPianoMidi - kMinPianoMidi),
        0.0, 1.0
    );
    return 0.0001 + 0.0014 * std::pow(norm, 2.1);
}

float PianoAudioEngine::Hermite4(float y0, float y1, float y2, float y3, float frac) noexcept {
    const float c0 = y1;
    const float c1 = 0.5f * (y2 - y0);
    const float c2 = y0 - 2.5f * y1 + 2.0f * y2 - 0.5f * y3;
    const float c3 = 0.5f * (y3 - y0) + 1.5f * (y1 - y2);
    return ((c3 * frac + c2) * frac + c1) * frac + c0;
}

float PianoAudioEngine::SoftClip(float x) noexcept {
    if (x > 0.85f) {
        return 0.85f + 0.15f * std::tanh((x - 0.85f) / 0.15f);
    }
    if (x < -0.85f) {
        return -0.85f + 0.15f * std::tanh((x + 0.85f) / 0.15f);
    }
    return x;
}

float PianoAudioEngine::NormalizeVelocity(double velocity) noexcept {
    if (!std::isfinite(velocity)) return 0.72f;
    const double scaled = velocity > 1.0 ? (velocity / 127.0) : velocity;
    return static_cast<float>(std::clamp(scaled, 0.03, 1.0));
}

}  // namespace pianovis::audio
