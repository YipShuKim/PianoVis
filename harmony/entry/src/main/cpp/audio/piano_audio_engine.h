#pragma once

#include "audio_types.h"
#include "hall_reverb.h"
#include "metronome_engine.h"
#include "solfege_voice_engine.h"

#include <atomic>
#include <cstddef>
#include <cstdint>
#include <memory>
#include <mutex>
#include <string>
#include <thread>
#include <vector>

#if defined(__OHOS__)
#include <ohaudio/native_audiorenderer.h>
#include <ohaudio/native_audiostreambuilder.h>
#include <rawfile/raw_file_manager.h>
#endif

namespace pianovis::audio {

/**
 * 64-voice sample-accurate real-time piano, metronome, solfège & Freeverb hall reverb engine.
 * Backed by HarmonyOS NDK OH_AudioRenderer when not test-muted; falls back cleanly to a
 * monotonic virtual sample clock when test-muted or on non-OHOS hosts.
 * Zero locks and zero heap allocations on the audio render thread.
 */
class PianoAudioEngine {
public:
    static PianoAudioEngine& Shared();

    PianoAudioEngine();
    ~PianoAudioEngine();

    PianoAudioEngine(const PianoAudioEngine&) = delete;
    PianoAudioEngine& operator=(const PianoAudioEngine&) = delete;

    bool Init(double sampleRate = kDefaultSampleRate);
    void Shutdown();

#if defined(__OHOS__)
    bool LoadSamplesFromRawfile(NativeResourceManager* resMgr);
#else
    bool LoadSamplesFromRawfile(void* resMgr);
#endif

    void ScheduleScore(std::unique_ptr<CompiledTimeline> timeline, double startBeat, bool autoPlay, double tempoScale);
    void UpdatePedals(bool sustain, bool sostenuto, bool unaCorda);
    void TriggerNote(int midi, double velocity = 0.72, double durationSec = 0.0, double detuneCents = 0.0);
    void ReleaseNote(int midi);
    void Stop(bool smoothFade = true);
    void Pause();
    void Resume();
    void Seek(double beatOrSec, bool isSeconds = false);
    void SetVolume(double volume);
    void SetEngineModePreference(const std::string& mode);
    void SetTestMuted(bool muted);
    void SetMetronome(bool enabled, double volume = 0.78);
    void SetVocalSolfege(VocalSolfegeMode mode, double volume = 0.85);
    void SetPlaybackConfig(double tempoScale, HandMode handMode, bool showPedal, bool metronomeEnabled, VocalSolfegeMode vocalMode);
    void SetPracticeLoop(double startBeat, double endBeat, bool enabled);

    double GetCurrentTimeSec() const noexcept;
    double GetCurrentBeat() const noexcept;
    int GetLoadedSampleCount() const noexcept;
    std::string GetEngineModeString() const;
    bool IsPlaying() const noexcept;
    bool IsTestMuted() const noexcept;

    /**
     * Offline silent render verification hook (safe on host macOS or OHOS tests).
     * Never creates or starts hardware OH_AudioRenderer.
     */
    OfflineRenderResult RenderOfflineForTest(double durationSec, double sampleRate = kDefaultSampleRate);

    // Invoked by OHAudio render callback (real-time thread exclusive).
    void RenderInterleavedFloat(float* outInterleaved, size_t frames) noexcept;
    void RenderInterleavedS16(int16_t* outInterleaved, size_t frames) noexcept;

private:
    struct Command {
        uint8_t kind = 0;
        // 0=noteOn, 1=noteOff, 2=stopSmooth, 3=stopImmediate, 4=updatePedals,
        // 5=setSampleRate, 6=loadTimeline, 7=play, 8=pause, 9=seek,
        // 10=updateConfig, 11=setPracticeLoop, 12=setEngineModePref, 13=seekSeconds
        int32_t midi = 60;
        float velocity = 0.72f;
        double durationSec = 0.0;
        double detuneCents = 0.0;
        bool flagA = false;
        bool flagB = false;
        bool flagC = false;
        uint8_t modeA = 0;
        uint8_t modeB = 0;
        double valueA = 0.0;
        double valueB = 0.0;
        uint64_t sessionId = 0;
        RTTimelineView timeline{};
    };

    struct SampleInstallCommand {
        int slotIndex = 0;
        SampleSlotView slot{};
    };

    struct PianoVoice {
        bool isActive = false;
        bool isSample = false;
        int midi = 60;
        double detuneCents = 0.0;
        uint64_t voiceOrder = 0;
        bool heldBySustain = false;
        bool heldBySostenuto = false;
        bool isReleasing = false;
        bool hasAutoRelease = false;
        int64_t autoReleaseFrame = 0;

        int sampleSlotIndex = 0;
        double readPosition = 0.0;
        double readIncrement = 1.0;

        float gain = 0.0f;
        float attackEnv = 0.0f;
        float attackStep = 0.02f;
        float releaseEnv = 1.0f;
        float releaseDecayFactor = 0.999f;
        float restrikeStep = 0.0f;
        float panLeft = 0.707f;
        float panRight = 0.707f;
        float filterAlpha = 1.0f;
        float filterStateL = 0.0f;
        float filterStateR = 0.0f;

        double phase1 = 0.0;
        double phase2 = 0.0;
        double phase3 = 0.0;
        double phase4 = 0.0;
        double phase6 = 0.0;
        double inc1 = 0.0;
        double inc2 = 0.0;
        double inc3 = 0.0;
        double inc4 = 0.0;
        double inc6 = 0.0;
        float env1 = 1.0f;
        float env2 = 0.42f;
        float env3 = 0.21f;
        float env4 = 0.11f;
        float env6 = 0.045f;
        float decay1 = 0.9999f;
        float decay2 = 0.9998f;
        float decay3 = 0.9997f;
        float decay4 = 0.9995f;
        float decay6 = 0.9993f;
        int hammerFramesRemaining = 0;
        float hammerGain = 0.0f;
        uint32_t hammerNoiseSeed = 0x13579BDFu;
    };

    struct RTSequencerState {
        bool hasPracticeLoop = false;
        double loopStartBeat = 0.0;
        double loopEndBeat = 0.0;
        RTTimelineView timeline{};
        bool isPlaying = false;
        double currentBeat = 0.0;
        double tempoScale = 1.0;
        HandMode handMode = HandMode::Both;
        bool showPedal = true;
        bool metronomeEnabled = false;
        VocalSolfegeMode vocalMode = VocalSolfegeMode::Off;
        bool scorePedalActive = false;
        size_t nextNoteIndex = 0;
        size_t nextPedalIndex = 0;
        size_t nextLeadIndex = 0;
        size_t nextMetronomeIndex = 0;
        uint64_t playbackSessionId = 0;
        bool hasReachedEnd = false;

        double EffectiveBps() const noexcept {
            const double baseBpm = timeline.baseBpm > 20.0 ? timeline.baseBpm : 120.0;
            const double scale = (tempoScale < 0.25) ? 0.25 : (tempoScale > 2.0 ? 2.0 : tempoScale);
            return (baseBpm * scale) / 60.0;
        }
    };

    static constexpr size_t kRenderScratchFrames = 4096;
    static constexpr double kBeatEps = 1e-6;
    static constexpr double kDamperReleaseTauSec = 0.14;
    static constexpr double kSmoothStopReleaseTauSec = 0.28;
    static constexpr double kFastStopReleaseTauSec = 0.014;
    static constexpr double kRestrikeFadeSec = 0.045;
    static constexpr double kSampleAttackSec = 0.0018;
    static constexpr double kSynthAttackSec = 0.0022;
    static constexpr int kMaxSamplePitchShiftSemitones = 9;
    static constexpr int kCoreSamplesReadyThreshold = 10;

    static double MidiToPan(int midi) noexcept;
    static double MidiToDecaySeconds(int midi) noexcept;
    static double MidiToInharmonicity(int midi) noexcept;
    static float Hermite4(float y0, float y1, float y2, float y3, float frac) noexcept;
    static float SoftClip(float x) noexcept;
    static float NormalizeVelocity(double velocity) noexcept;

    bool StartHardwareRendererLocked();
    void StopHardwareRendererLocked();
    void StartVirtualClockLocked();
    void StopVirtualClockLocked();
    void PublishTelemetry(double beat, double timeSec, bool isPlaying, bool reachedEnd) noexcept;
    SequencerTelemetry ReadTelemetry() const noexcept;

    void RenderStereoPlanarBlock(float* left, float* right, size_t frames) noexcept;
    bool RenderVoicesAndSolfegeSlice(float* left, float* right, size_t sliceLen, float masterGain) noexcept;
    void RenderSampleVoice(PianoVoice& voice, float* left, float* right, size_t frames, float masterGain) noexcept;
    void RenderSynthVoice(PianoVoice& voice, float* left, float* right, size_t frames, float masterGain) noexcept;
    void ApplyCommandRealtime(const Command& cmd) noexcept;
    void FireSequencerEventsRealtime(size_t sliceStart) noexcept;
    double NextSequencerEventBeatRealtime() const noexcept;
    void RestartPracticeLoopRealtime(double startBeat, double overshoot) noexcept;
    void FinishSequencerRealtime() noexcept;
    void ResetSequencerCursorsRealtime(double beat) noexcept;
    void SyncScorePedalRealtime() noexcept;
    bool MatchesHandModeRealtime(uint8_t handRaw) const noexcept;
    size_t LowerBoundNotesRealtime(double beat) const noexcept;
    size_t LowerBoundLeadsRealtime(double beat) const noexcept;
    size_t LowerBoundMetronomesRealtime(double beat) const noexcept;
    void ReleaseSustainedVoicesRealtime() noexcept;
    void ReleaseSostenutoVoicesRealtime() noexcept;
    void ReleaseAllVoicesRealtime(double releaseTauSec, bool preserveHeldKeys = false) noexcept;
    void TriggerNoteOnRealtime(int midi, double normVel, double durationSec, double detuneCents) noexcept;
    void TriggerNoteOffRealtime(int midi) noexcept;
    int AllocateVoiceSlotRealtime(int fadingIndex) noexcept;
    int FindNearestSampleIndexRealtime(int targetMidi) const noexcept;

    bool EffectiveSustainRealtime() const noexcept {
        return rtManualSustain_ || rtScoreSustain_;
    }

    // Lifecycle state (non-RT).
    mutable std::mutex lifecycleMutex_;
    bool initialized_ = false;
    bool sampleLoadingStarted_ = false;
    double configuredSampleRate_ = kDefaultSampleRate;
    std::atomic<bool> testMuted_{false};
    std::atomic<bool> isPlayingAtomic_{false};
    std::atomic<bool> stopLoaderThreads_{false};
    std::atomic<int> loadedSampleCount_{0};
    std::atomic<uint8_t> engineModeAtomic_{static_cast<uint8_t>(EngineMode::Synth)};
    std::atomic<float> masterVolumeAtomic_{0.85f};
    std::atomic<float> metronomeVolumeAtomic_{0.78f};
    std::atomic<float> vocalVolumeAtomic_{0.85f};
    std::atomic<uint64_t> nextSessionId_{1};
    std::atomic<uint64_t> nextTimelineGen_{1};

    std::mutex retentionMutex_;
    std::vector<std::unique_ptr<DecodedPcmSample>> retainedSamples_;
    std::vector<std::unique_ptr<CompiledTimeline>> retainedTimelines_;
    std::vector<std::thread> loaderThreads_;

#if defined(__OHOS__)
    OH_AudioRenderer* audioRenderer_ = nullptr;
    OH_AudioStreamBuilder* streamBuilder_ = nullptr;
    bool rendererUsesS16_ = false;
    NativeResourceManager* resMgr_ = nullptr;
#endif

    std::atomic<bool> virtualClockRunning_{false};
    std::thread virtualClockThread_;

    // Lock-free command queues.
    LockFreeRingBuffer<Command, 1024, true> commandRing_;
    LockFreeRingBuffer<SampleInstallCommand, 64, true> sampleInstallRing_;

    // Seqlock telemetry.
    mutable std::atomic<uint64_t> telemetrySeq_{0};
    SequencerTelemetry telemetrySlot_{};

    // Real-time audio thread exclusive state.
    MetronomeEngine metronome_;
    SolfegeVoiceEngine solfege_;
    HallReverb reverb_;

    PianoVoice voices_[kMaxVoices]{};
    SampleSlotView rtSampleSlots_[kSalamanderSampleCount]{};
    RTSequencerState rtSequencer_{};
    EngineModePreference rtEngineModePref_ = EngineModePreference::Auto;

    double rtOutputSampleRate_ = kDefaultSampleRate;
    int64_t rtRenderSampleClock_ = 0;
    uint64_t rtVoiceSequence_ = 0;
    bool rtManualSustain_ = false;
    bool rtScoreSustain_ = false;
    bool rtSostenutoDown_ = false;
    bool rtUnaCordaDown_ = false;
    float rtUnaCordaGain_ = 1.0f;
    float rtUnaCordaFilterScale_ = 1.0f;

    // Pre-allocated render scratch buffers (zero malloc in callback).
    float scratchLeft_[kRenderScratchFrames]{};
    float scratchRight_[kRenderScratchFrames]{};
    float metroLeft_[kRenderScratchFrames]{};
    float metroRight_[kRenderScratchFrames]{};
};

}  // namespace pianovis::audio
