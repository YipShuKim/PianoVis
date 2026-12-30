#include "hall_reverb.h"
#include "metronome_engine.h"
#include "piano_audio_engine.h"
#include "solfege_voice_engine.h"

#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <fstream>
#include <limits>
#include <memory>
#include <random>
#include <string>
#include <vector>

using namespace pianovis::audio;

namespace {

int gFailures = 0;

void Check(bool cond, const char* msg) {
    if (!cond) {
        std::fprintf(stderr, "[FAIL] %s\n", msg);
        ++gFailures;
    }
}

std::string ReadText(const std::string& path) {
    std::ifstream in(path, std::ios::binary);
    if (!in) return {};
    return std::string((std::istreambuf_iterator<char>(in)), std::istreambuf_iterator<char>());
}

bool CheckBufferFiniteAndTrackPeak(const float* buf, size_t n, float& peak) {
    for (size_t i = 0; i < n; ++i) {
        if (!std::isfinite(buf[i])) return false;
        float a = std::fabs(buf[i]);
        if (a > peak) peak = a;
    }
    return true;
}

std::unique_ptr<CompiledTimeline> BuildStressTimeline() {
    auto tl = std::make_unique<CompiledTimeline>();
    tl->baseBpm = 144.0;
    tl->totalBeats = 128.0;
    tl->maxDuration = 60.0;
    for (int i = 0; i < 600; ++i) {
        RTNoteEvent n;
        n.startBeat = static_cast<double>(i) * 0.2;
        n.durationBeats = 0.25 + (i % 5) * 0.15;
        n.midi = static_cast<int16_t>(21 + (i * 7) % 88);
        n.handRaw = static_cast<uint8_t>(i % 2);
        n.velocity = 0.2f + static_cast<float>(i % 8) * 0.1f;
        tl->notes.push_back(n);
    }
    for (int i = 0; i < 64; ++i) {
        RTPedalEvent p;
        p.beat = static_cast<double>(i) * 2.0;
        p.active = (i % 2 == 0);
        tl->pedals.push_back(p);
    }
    for (int i = 0; i < 120; ++i) {
        RTLeadEvent l;
        l.startBeat = static_cast<double>(i) * 1.0;
        l.durationBeats = 0.8;
        l.midi = static_cast<int16_t>(55 + (i * 3) % 24);
        l.handRaw = 0;
        l.fixedSyllableIndex = static_cast<uint8_t>(i % 7);
        l.movableSyllableIndex = static_cast<uint8_t>((i + 2) % 7);
        l.velocity = 0.85f;
        tl->leads.push_back(l);
    }
    for (int i = 0; i < 128; ++i) {
        RTMetronomeEvent m;
        m.beat = static_cast<double>(i);
        m.isAccent = (i % 4 == 0);
        tl->metronomes.push_back(m);
    }
    return tl;
}

}  // namespace

int main(int argc, char** argv) {
    const std::string rawRoot = argc > 1
        ? argv[1]
        : "harmony/entry/src/main/resources/rawfile/NativeData";

    // -----------------------------------------------------------------------
    // 1. PianoAudioEngine: 10,000+ rapid note on/off events across 64+ voices
    // -----------------------------------------------------------------------
    PianoAudioEngine engine;
    engine.SetTestMuted(true);
    Check(engine.Init(48000.0), "PianoAudioEngine::Init");
    Check(engine.IsTestMuted(), "PianoAudioEngine is test-muted");

    std::vector<float> block(512 * 2, 0.0f);
    float peak = 0.0f;
    bool allFinite = true;
    std::mt19937 rng(0x5A1A3A7u);

    for (int i = 0; i < 10500; ++i) {
        int midi = static_cast<int>(rng() % 140) - 10; // includes out-of-range <21 and >108!
        double vel = (i % 500 == 0) ? std::numeric_limits<double>::quiet_NaN()
                   : (i % 333 == 0) ? 2.5
                   : (i % 250 == 0) ? -0.5
                   : static_cast<double>(rng() % 100) / 100.0;
        engine.TriggerNote(midi, vel, (i % 4 == 0) ? 0.08 : 0.0, (i % 13 == 0) ? 15.0 : 0.0);
        if (i % 3 == 0) engine.ReleaseNote(midi);
        if (i % 20 == 0) {
            engine.RenderInterleavedFloat(block.data(), 512);
            if (!CheckBufferFiniteAndTrackPeak(block.data(), block.size(), peak)) {
                allFinite = false;
                break;
            }
        }
        if (i % 100 == 0) {
            engine.UpdatePedals((i / 100) % 2 == 0, (i / 100) % 3 == 0, (i / 100) % 5 == 0);
        }
    }
    Check(allFinite, "10,500 rapid note on/off events: zero NaN/Inf");
    Check(peak > 0.0f && peak < 2.0f, "10,500 rapid note on/off events: peak finite and bounded");
    std::printf("[audio] 10,500 note on/off stress: finite=%d peak=%.4f\n", allFinite, peak);

    // -----------------------------------------------------------------------
    // 2. Rapid seek/stop/restart/tempo changes (0.25x..2.0x) + pedal storm
    // -----------------------------------------------------------------------
    engine.SetMetronome(true, 0.8);
    engine.SetVocalSolfege(VocalSolfegeMode::Fixed, 0.85);
    engine.ScheduleScore(BuildStressTimeline(), 0.0, true, 1.0);

    float seqPeak = 0.0f;
    bool seqFinite = true;
    const double tempos[] = {0.25, 0.5, 0.75, 1.0, 1.25, 1.5, 2.0, 0.1, 4.0};
    for (int i = 0; i < 300; ++i) {
        double tempo = tempos[i % 9];
        HandMode hm = static_cast<HandMode>(i % 3);
        VocalSolfegeMode vm = static_cast<VocalSolfegeMode>(i % 3);
        engine.SetPlaybackConfig(tempo, hm, (i % 2 == 0), (i % 2 == 1), vm);
        engine.UpdatePedals((i % 2 == 0), (i % 3 == 0), (i % 4 == 0));

        if (i % 7 == 0) engine.Seek(static_cast<double>(rng() % 130), false);
        if (i % 11 == 0) engine.Seek(static_cast<double>(rng() % 60), true);
        if (i % 17 == 0) engine.SetPracticeLoop(10.0, 22.0, (i % 34 == 0));
        if (i % 23 == 0) engine.Stop(i % 46 == 0);
        if (i % 29 == 0) {
            engine.Resume();
            engine.ScheduleScore(BuildStressTimeline(), static_cast<double>(i % 40), true, tempo);
        }
        engine.RenderInterleavedFloat(block.data(), 512);
        if (!CheckBufferFiniteAndTrackPeak(block.data(), block.size(), seqPeak)) {
            seqFinite = false;
            break;
        }
    }
    Check(seqFinite, "rapid seek/stop/tempo/pedal storm: zero NaN/Inf");
    Check(seqPeak < 2.5f, "rapid seek/stop/tempo/pedal storm: peak bounded");
    std::printf("[audio] Sequencer storm (300 cycles): finite=%d peak=%.4f\n", seqFinite, seqPeak);

    // Offline render hook check + S16 render path
    engine.ScheduleScore(BuildStressTimeline(), 0.0, true, 1.25);
    OfflineRenderResult off = engine.RenderOfflineForTest(1.0, 48000.0);
    Check(off.frames > 0 && std::isfinite(off.peak) && std::isfinite(off.rms), "RenderOfflineForTest finite");
    std::vector<int16_t> s16Buf(512 * 2, 0);
    engine.RenderInterleavedS16(s16Buf.data(), 512);
    std::printf("[audio] Offline 1s render: frames=%zu peak=%.4f rms=%.4f\n", off.frames, off.peak, off.rms);
    engine.Shutdown();

    // -----------------------------------------------------------------------
    // 3. Real voice-bank.json SolfegeVoiceEngine stress + JSON fuzz
    // -----------------------------------------------------------------------
    {
        SolfegeVoiceEngine solfege(48000.0);
        std::string bankJson = ReadText(rawRoot + "/audio/solfege/voice-bank.json");
        Check(!bankJson.empty(), "read real voice-bank.json");
        solfege.LoadVoiceBankJson(bankJson.data(), bankJson.size());
        solfege.SetVocalSolfege(VocalSolfegeMode::Fixed, 0.9);
        solfege.DrainExternalCommands();

        std::vector<float> l(256, 0.0f), r(256, 0.0f);
        float sPeak = 0.0f;
        bool sFinite = true;
        for (int i = 0; i < 400; ++i) {
            int midi = 21 + (i * 5) % 88;
            int syl = i % 7;
            double dur = (i % 5 == 0) ? 0.02 : (0.1 + (i % 6) * 0.2);
            solfege.TriggerNoteRealtime(midi, syl, dur, 0.3 + (i % 7) * 0.1);
            std::fill(l.begin(), l.end(), 0.0f);
            std::fill(r.begin(), r.end(), 0.0f);
            solfege.RenderAddSlice(l.data(), r.data(), l.size(), 1.0f);
            if (!CheckBufferFiniteAndTrackPeak(l.data(), l.size(), sPeak) ||
                !CheckBufferFiniteAndTrackPeak(r.data(), r.size(), sPeak)) {
                sFinite = false;
                break;
            }
        }
        Check(sFinite && sPeak > 0.0f && sPeak < 2.0f, "SolfegeVoiceEngine real voice-bank finite & audible");
        std::printf("[audio] Solfege real voice-bank (400 notes): finite=%d peak=%.4f\n", sFinite, sPeak);

        // Fuzz LoadVoiceBankJson
        const char* badJsons[] = {"", "{", "{\"anchors\":[", "null", "12345", "{\"envStepHz\":-1,\"maxHz\":1e309}"};
        for (const char* bj : badJsons) {
            solfege.LoadVoiceBankJson(bj, std::strlen(bj));
            solfege.DrainExternalCommands();
            solfege.TriggerNoteRealtime(60, 0, 0.3, 0.8);
            std::fill(l.begin(), l.end(), 0.0f);
            std::fill(r.begin(), r.end(), 0.0f);
            solfege.RenderAddSlice(l.data(), r.data(), l.size(), 1.0f);
            Check(CheckBufferFiniteAndTrackPeak(l.data(), l.size(), sPeak), "fuzzed voice-bank remains finite");
        }
        solfege.Stop();
    }

    // -----------------------------------------------------------------------
    // 4. MetronomeEngine stress across sample rates
    // -----------------------------------------------------------------------
    {
        const double rates[] = {22050.0, 44100.0, 48000.0, 96000.0};
        float mPeak = 0.0f;
        bool mFinite = true;
        std::vector<float> l(512, 0.0f), r(512, 0.0f);
        MetronomeEngine metro(48000.0);
        for (double sr : rates) {
            metro.Prepare(sr);
            for (int i = 0; i < 60; ++i) {
                metro.Trigger(i % 4 == 0, 0.85f, i % 128);
                std::fill(l.begin(), l.end(), 0.0f);
                std::fill(r.begin(), r.end(), 0.0f);
                metro.RenderAdd(l.data(), r.data(), l.size(), 1.0f);
                if (!CheckBufferFiniteAndTrackPeak(l.data(), l.size(), mPeak) ||
                    !CheckBufferFiniteAndTrackPeak(r.data(), r.size(), mPeak)) {
                    mFinite = false;
                }
            }
            metro.StopAll();
        }
        Check(mFinite && mPeak > 0.0f && mPeak < 2.0f, "MetronomeEngine multi-rate finite & audible");
        std::printf("[audio] Metronome multi-rate stress: finite=%d peak=%.4f\n", mFinite, mPeak);
    }

    // -----------------------------------------------------------------------
    // 5. HallReverb Freeverb tail decay verification
    // -----------------------------------------------------------------------
    {
        for (bool sustain : {false, true}) {
            HallReverb rev;
            rev.Prepare(48000.0);
            constexpr size_t kBlock = 1024;
            std::vector<float> l(kBlock, 0.0f), r(kBlock, 0.0f);
            // Unit impulse
            l[0] = 1.0f;
            r[0] = 1.0f;
            rev.Process(l.data(), r.data(), kBlock, sustain);
            float earlyRms = 0.0f;
            for (size_t i = 0; i < kBlock; ++i) earlyRms += l[i] * l[i] + r[i] * r[i];
            earlyRms = std::sqrt(earlyRms / (2.0f * kBlock));

            float midPeak = 0.0f, latePeak = 0.0f;
            bool ok = true;
            for (int b = 0; b < 250; ++b) { // ~5.3 seconds tail
                std::fill(l.begin(), l.end(), 0.0f);
                std::fill(r.begin(), r.end(), 0.0f);
                rev.Process(l.data(), r.data(), kBlock, sustain);
                float bp = 0.0f;
                if (!CheckBufferFiniteAndTrackPeak(l.data(), kBlock, bp) ||
                    !CheckBufferFiniteAndTrackPeak(r.data(), kBlock, bp)) {
                    ok = false;
                    break;
                }
                if (b == 10) midPeak = bp;
                if (b == 249) latePeak = bp;
            }
            Check(ok, "HallReverb zero NaN/Inf across 5.3s tail");
            Check(midPeak > 0.0f, "HallReverb produces audible tail");
            Check(latePeak < midPeak && latePeak < 0.01f, "HallReverb decays cleanly toward silence");
            std::printf("[audio] HallReverb (sustain=%d): earlyRms=%.5f midPeak=%.5f latePeak=%.6f\n",
                sustain, earlyRms, midPeak, latePeak);
        }
    }

    if (gFailures == 0) {
        std::printf("[PASS] test_audio_stress: 0 failures\n");
        return 0;
    }
    std::fprintf(stderr, "[FAIL] test_audio_stress: %d failures\n", gFailures);
    return 1;
}
