#include "audio_bridge.h"
#include "piano_audio_engine.h"

#include <algorithm>
#include <cstring>
#include <memory>
#include <string>

#if defined(__OHOS__)
#include <rawfile/raw_file_manager.h>
#endif

namespace pianovis {

namespace {

using audio::HandMode;
using audio::PianoAudioEngine;
using audio::VocalSolfegeMode;

bool GetBoolArg(napi_env env, napi_value val, bool fallback = false) {
    bool out = fallback;
    if (val != nullptr && napi_get_value_bool(env, val, &out) == napi_ok) {
        return out;
    }
    return fallback;
}

double GetDoubleArg(napi_env env, napi_value val, double fallback = 0.0) {
    double out = fallback;
    if (val != nullptr && napi_get_value_double(env, val, &out) == napi_ok) {
        return out;
    }
    return fallback;
}

int32_t GetInt32Arg(napi_env env, napi_value val, int32_t fallback = 0) {
    int32_t out = fallback;
    if (val != nullptr && napi_get_value_int32(env, val, &out) == napi_ok) {
        return out;
    }
    return fallback;
}

std::string GetStringArg(napi_env env, napi_value val) {
    size_t len = 0;
    if (val == nullptr || napi_get_value_string_utf8(env, val, nullptr, 0, &len) != napi_ok || len == 0) {
        return {};
    }
    std::string out(len, '\0');
    napi_get_value_string_utf8(env, val, out.data(), len + 1, &len);
    out.resize(len);
    return out;
}

napi_value MakeBool(napi_env env, bool value) {
    napi_value out = nullptr;
    napi_get_boolean(env, value, &out);
    return out;
}

napi_value MakeDouble(napi_env env, double value) {
    napi_value out = nullptr;
    napi_create_double(env, value, &out);
    return out;
}

napi_value MakeInt32(napi_env env, int32_t value) {
    napi_value out = nullptr;
    napi_create_int32(env, value, &out);
    return out;
}

napi_value MakeString(napi_env env, const std::string& value) {
    napi_value out = nullptr;
    napi_create_string_utf8(env, value.c_str(), value.size(), &out);
    return out;
}

napi_value MakeUndefined(napi_env env) {
    napi_value out = nullptr;
    napi_get_undefined(env, &out);
    return out;
}

double GetPropDouble(napi_env env, napi_value obj, const char* name, double fallback) {
    bool has = false;
    if (napi_has_named_property(env, obj, name, &has) != napi_ok || !has) return fallback;
    napi_value v = nullptr;
    if (napi_get_named_property(env, obj, name, &v) != napi_ok) return fallback;
    return GetDoubleArg(env, v, fallback);
}

bool GetPropBool(napi_env env, napi_value obj, const char* name, bool fallback) {
    bool has = false;
    if (napi_has_named_property(env, obj, name, &has) != napi_ok || !has) return fallback;
    napi_value v = nullptr;
    if (napi_get_named_property(env, obj, name, &v) != napi_ok) return fallback;
    return GetBoolArg(env, v, fallback);
}

int32_t GetPropInt32(napi_env env, napi_value obj, const char* name, int32_t fallback) {
    bool has = false;
    if (napi_has_named_property(env, obj, name, &has) != napi_ok || !has) return fallback;
    napi_value v = nullptr;
    if (napi_get_named_property(env, obj, name, &v) != napi_ok) return fallback;
    return GetInt32Arg(env, v, fallback);
}

VocalSolfegeMode ParseVocalMode(napi_env env, napi_value val) {
    napi_valuetype type = napi_undefined;
    if (val == nullptr || napi_typeof(env, val, &type) != napi_ok) {
        return VocalSolfegeMode::Off;
    }
    if (type == napi_number) {
        const int32_t raw = GetInt32Arg(env, val, 0);
        if (raw == 1) return VocalSolfegeMode::Fixed;
        if (raw == 2) return VocalSolfegeMode::Movable;
        return VocalSolfegeMode::Off;
    }
    if (type == napi_string) {
        const std::string s = GetStringArg(env, val);
        if (s == "fixed" || s == "FIXED") return VocalSolfegeMode::Fixed;
        if (s == "movable" || s == "MOVABLE") return VocalSolfegeMode::Movable;
    }
    return VocalSolfegeMode::Off;
}

napi_value AudioInit(napi_env env, napi_callback_info info) {
    size_t argc = 1;
    napi_value argv[1]{};
    napi_get_cb_info(env, info, &argc, argv, nullptr, nullptr);
    const double sr = argc >= 1 ? GetDoubleArg(env, argv[0], 48000.0) : 48000.0;
    const bool ok = PianoAudioEngine::Shared().Init(sr);
    return MakeBool(env, ok);
}

napi_value AudioLoadSamplesFromRawfile(napi_env env, napi_callback_info info) {
    size_t argc = 1;
    napi_value argv[1]{};
    napi_get_cb_info(env, info, &argc, argv, nullptr, nullptr);
    if (argc < 1) {
        return MakeBool(env, false);
    }
#if defined(__OHOS__)
    NativeResourceManager* resMgr = OH_ResourceManager_InitNativeResourceManager(env, argv[0]);
    if (resMgr == nullptr) {
        return MakeBool(env, false);
    }
    const bool started = PianoAudioEngine::Shared().LoadSamplesFromRawfile(resMgr);
    if (!started) {
        OH_ResourceManager_ReleaseNativeResourceManager(resMgr);
    }
    return MakeBool(env, started);
#else
    return MakeBool(env, false);
#endif
}

napi_value AudioScheduleScore(napi_env env, napi_callback_info info) {
    size_t argc = 4;
    napi_value argv[4]{};
    napi_get_cb_info(env, info, &argc, argv, nullptr, nullptr);
    if (argc < 1) {
        return MakeBool(env, false);
    }

    napi_valuetype type = napi_undefined;
    if (napi_typeof(env, argv[0], &type) != napi_ok || type != napi_object) {
        return MakeBool(env, false);
    }

    auto timeline = std::make_unique<audio::CompiledTimeline>();
    timeline->baseBpm = GetPropDouble(env, argv[0], "baseBpm", 120.0);
    timeline->totalBeats = GetPropDouble(env, argv[0], "totalBeats", 0.0);

    napi_value arr = nullptr;
    uint32_t len = 0;

    if (napi_get_named_property(env, argv[0], "notes", &arr) == napi_ok) {
        bool isArr = false;
        napi_is_array(env, arr, &isArr);
        if (isArr && napi_get_array_length(env, arr, &len) == napi_ok) {
            timeline->notes.reserve(len);
            for (uint32_t i = 0; i < len; ++i) {
                napi_value item = nullptr;
                if (napi_get_element(env, arr, i, &item) != napi_ok) continue;
                audio::RTNoteEvent ev;
                ev.startBeat = GetPropDouble(env, item, "startBeat", 0.0);
                ev.durationBeats = GetPropDouble(env, item, "durationBeats", 0.25);
                ev.midi = static_cast<int16_t>(std::clamp<int32_t>(GetPropInt32(env, item, "midi", 60), 0, 127));
                ev.handRaw = static_cast<uint8_t>(std::clamp<int32_t>(GetPropInt32(env, item, "hand", 0), 0, 1));
                ev.velocity = static_cast<float>(std::clamp(GetPropDouble(env, item, "velocity", 0.72), 0.03, 1.0));
                ev.detuneCents = static_cast<float>(GetPropDouble(env, item, "detuneCents", 0.0));
                if (ev.durationBeats > timeline->maxDuration) timeline->maxDuration = ev.durationBeats;
                if (ev.startBeat + ev.durationBeats > timeline->totalBeats) {
                    timeline->totalBeats = ev.startBeat + ev.durationBeats;
                }
                timeline->notes.push_back(ev);
            }
            std::sort(timeline->notes.begin(), timeline->notes.end(),
                [](const audio::RTNoteEvent& a, const audio::RTNoteEvent& b) {
                    return a.startBeat < b.startBeat;
                });
        }
    }

    if (napi_get_named_property(env, argv[0], "pedals", &arr) == napi_ok) {
        bool isArr = false;
        napi_is_array(env, arr, &isArr);
        if (isArr && napi_get_array_length(env, arr, &len) == napi_ok) {
            timeline->pedals.reserve(len);
            for (uint32_t i = 0; i < len; ++i) {
                napi_value item = nullptr;
                if (napi_get_element(env, arr, i, &item) != napi_ok) continue;
                audio::RTPedalEvent ev;
                ev.beat = GetPropDouble(env, item, "beat", 0.0);
                ev.active = GetPropBool(env, item, "active", false);
                timeline->pedals.push_back(ev);
            }
            std::sort(timeline->pedals.begin(), timeline->pedals.end(),
                [](const audio::RTPedalEvent& a, const audio::RTPedalEvent& b) {
                    return a.beat < b.beat;
                });
        }
    }

    if (napi_get_named_property(env, argv[0], "leads", &arr) == napi_ok) {
        bool isArr = false;
        napi_is_array(env, arr, &isArr);
        if (isArr && napi_get_array_length(env, arr, &len) == napi_ok) {
            timeline->leads.reserve(len);
            for (uint32_t i = 0; i < len; ++i) {
                napi_value item = nullptr;
                if (napi_get_element(env, arr, i, &item) != napi_ok) continue;
                audio::RTLeadEvent ev;
                ev.startBeat = GetPropDouble(env, item, "startBeat", 0.0);
                ev.durationBeats = GetPropDouble(env, item, "durationBeats", 0.25);
                ev.midi = static_cast<int16_t>(std::clamp<int32_t>(GetPropInt32(env, item, "midi", 60), 0, 127));
                ev.handRaw = static_cast<uint8_t>(std::clamp<int32_t>(GetPropInt32(env, item, "hand", 0), 0, 1));
                ev.fixedSyllableIndex = static_cast<uint8_t>(std::clamp<int32_t>(GetPropInt32(env, item, "fixedSyllable", 0), 0, 6));
                ev.movableSyllableIndex = static_cast<uint8_t>(std::clamp<int32_t>(GetPropInt32(env, item, "movableSyllable", 0), 0, 6));
                ev.velocity = static_cast<float>(std::clamp(GetPropDouble(env, item, "velocity", 0.8), 0.1, 1.0));
                if (ev.durationBeats > timeline->maxDuration) timeline->maxDuration = ev.durationBeats;
                timeline->leads.push_back(ev);
            }
            std::sort(timeline->leads.begin(), timeline->leads.end(),
                [](const audio::RTLeadEvent& a, const audio::RTLeadEvent& b) {
                    return a.startBeat < b.startBeat;
                });
        }
    }

    if (napi_get_named_property(env, argv[0], "metronomes", &arr) == napi_ok) {
        bool isArr = false;
        napi_is_array(env, arr, &isArr);
        if (isArr && napi_get_array_length(env, arr, &len) == napi_ok) {
            timeline->metronomes.reserve(len);
            for (uint32_t i = 0; i < len; ++i) {
                napi_value item = nullptr;
                if (napi_get_element(env, arr, i, &item) != napi_ok) continue;
                audio::RTMetronomeEvent ev;
                ev.beat = GetPropDouble(env, item, "beat", 0.0);
                ev.isAccent = GetPropBool(env, item, "isAccent", false);
                timeline->metronomes.push_back(ev);
            }
            std::sort(timeline->metronomes.begin(), timeline->metronomes.end(),
                [](const audio::RTMetronomeEvent& a, const audio::RTMetronomeEvent& b) {
                    return a.beat < b.beat;
                });
        }
    }

    const double startBeat = argc >= 2 ? GetDoubleArg(env, argv[1], 0.0) : 0.0;
    const bool autoPlay = argc >= 3 ? GetBoolArg(env, argv[2], true) : true;
    const double tempoScale = argc >= 4 ? GetDoubleArg(env, argv[3], 1.0) : 1.0;

    PianoAudioEngine::Shared().ScheduleScore(std::move(timeline), startBeat, autoPlay, tempoScale);
    return MakeBool(env, true);
}

napi_value AudioUpdatePedals(napi_env env, napi_callback_info info) {
    size_t argc = 3;
    napi_value argv[3]{};
    napi_get_cb_info(env, info, &argc, argv, nullptr, nullptr);
    const bool sustain = argc >= 1 ? GetBoolArg(env, argv[0], false) : false;
    const bool sostenuto = argc >= 2 ? GetBoolArg(env, argv[1], false) : false;
    const bool unaCorda = argc >= 3 ? GetBoolArg(env, argv[2], false) : false;
    PianoAudioEngine::Shared().UpdatePedals(sustain, sostenuto, unaCorda);
    return MakeUndefined(env);
}

napi_value AudioTriggerNote(napi_env env, napi_callback_info info) {
    size_t argc = 4;
    napi_value argv[4]{};
    napi_get_cb_info(env, info, &argc, argv, nullptr, nullptr);
    if (argc < 1) return MakeUndefined(env);
    const int32_t midi = GetInt32Arg(env, argv[0], 60);
    const double velocity = argc >= 2 ? GetDoubleArg(env, argv[1], 0.72) : 0.72;
    const double durationSec = argc >= 3 ? GetDoubleArg(env, argv[2], 0.0) : 0.0;
    const double detuneCents = argc >= 4 ? GetDoubleArg(env, argv[3], 0.0) : 0.0;
    PianoAudioEngine::Shared().TriggerNote(midi, velocity, durationSec, detuneCents);
    return MakeUndefined(env);
}

napi_value AudioReleaseNote(napi_env env, napi_callback_info info) {
    size_t argc = 1;
    napi_value argv[1]{};
    napi_get_cb_info(env, info, &argc, argv, nullptr, nullptr);
    if (argc >= 1) {
        PianoAudioEngine::Shared().ReleaseNote(GetInt32Arg(env, argv[0], 60));
    }
    return MakeUndefined(env);
}

napi_value AudioStop(napi_env env, napi_callback_info info) {
    size_t argc = 1;
    napi_value argv[1]{};
    napi_get_cb_info(env, info, &argc, argv, nullptr, nullptr);
    const bool smoothFade = argc >= 1 ? GetBoolArg(env, argv[0], true) : true;
    PianoAudioEngine::Shared().Stop(smoothFade);
    return MakeUndefined(env);
}

napi_value AudioPause(napi_env env, napi_callback_info info) {
    (void)info;
    PianoAudioEngine::Shared().Pause();
    return MakeUndefined(env);
}

napi_value AudioResume(napi_env env, napi_callback_info info) {
    (void)info;
    PianoAudioEngine::Shared().Resume();
    return MakeUndefined(env);
}

napi_value AudioSeek(napi_env env, napi_callback_info info) {
    size_t argc = 2;
    napi_value argv[2]{};
    napi_get_cb_info(env, info, &argc, argv, nullptr, nullptr);
    const double target = argc >= 1 ? GetDoubleArg(env, argv[0], 0.0) : 0.0;
    const bool isSeconds = argc >= 2 ? GetBoolArg(env, argv[1], false) : false;
    PianoAudioEngine::Shared().Seek(target, isSeconds);
    return MakeUndefined(env);
}

napi_value AudioSetVolume(napi_env env, napi_callback_info info) {
    size_t argc = 1;
    napi_value argv[1]{};
    napi_get_cb_info(env, info, &argc, argv, nullptr, nullptr);
    const double volume = argc >= 1 ? GetDoubleArg(env, argv[0], 0.85) : 0.85;
    PianoAudioEngine::Shared().SetVolume(volume);
    return MakeUndefined(env);
}

napi_value AudioSetEngineMode(napi_env env, napi_callback_info info) {
    size_t argc = 1;
    napi_value argv[1]{};
    napi_get_cb_info(env, info, &argc, argv, nullptr, nullptr);
    const std::string mode = argc >= 1 ? GetStringArg(env, argv[0]) : "auto";
    PianoAudioEngine::Shared().SetEngineModePreference(mode);
    return MakeUndefined(env);
}

napi_value AudioSetTestMuted(napi_env env, napi_callback_info info) {
    size_t argc = 1;
    napi_value argv[1]{};
    napi_get_cb_info(env, info, &argc, argv, nullptr, nullptr);
    const bool muted = argc >= 1 ? GetBoolArg(env, argv[0], false) : false;
    PianoAudioEngine::Shared().SetTestMuted(muted);
    return MakeUndefined(env);
}

napi_value AudioGetCurrentTime(napi_env env, napi_callback_info info) {
    (void)info;
    return MakeDouble(env, PianoAudioEngine::Shared().GetCurrentTimeSec());
}

napi_value AudioGetCurrentBeat(napi_env env, napi_callback_info info) {
    (void)info;
    return MakeDouble(env, PianoAudioEngine::Shared().GetCurrentBeat());
}

napi_value AudioGetLoadedSampleCount(napi_env env, napi_callback_info info) {
    (void)info;
    return MakeInt32(env, PianoAudioEngine::Shared().GetLoadedSampleCount());
}

napi_value AudioGetEngineMode(napi_env env, napi_callback_info info) {
    (void)info;
    return MakeString(env, PianoAudioEngine::Shared().GetEngineModeString());
}

napi_value AudioSetMetronome(napi_env env, napi_callback_info info) {
    size_t argc = 2;
    napi_value argv[2]{};
    napi_get_cb_info(env, info, &argc, argv, nullptr, nullptr);
    const bool enabled = argc >= 1 ? GetBoolArg(env, argv[0], false) : false;
    const double volume = argc >= 2 ? GetDoubleArg(env, argv[1], 0.78) : 0.78;
    PianoAudioEngine::Shared().SetMetronome(enabled, volume);
    return MakeUndefined(env);
}

napi_value AudioSetVocalSolfege(napi_env env, napi_callback_info info) {
    size_t argc = 2;
    napi_value argv[2]{};
    napi_get_cb_info(env, info, &argc, argv, nullptr, nullptr);
    const VocalSolfegeMode mode = argc >= 1 ? ParseVocalMode(env, argv[0]) : VocalSolfegeMode::Off;
    const double volume = argc >= 2 ? GetDoubleArg(env, argv[1], 0.85) : 0.85;
    PianoAudioEngine::Shared().SetVocalSolfege(mode, volume);
    return MakeUndefined(env);
}

napi_value AudioSetPlaybackConfig(napi_env env, napi_callback_info info) {
    size_t argc = 5;
    napi_value argv[5]{};
    napi_get_cb_info(env, info, &argc, argv, nullptr, nullptr);
    const double tempoScale = argc >= 1 ? GetDoubleArg(env, argv[0], 1.0) : 1.0;
    const HandMode handMode = static_cast<HandMode>(std::clamp<int32_t>(argc >= 2 ? GetInt32Arg(env, argv[1], 0) : 0, 0, 2));
    const bool showPedal = argc >= 3 ? GetBoolArg(env, argv[2], true) : true;
    const bool metro = argc >= 4 ? GetBoolArg(env, argv[3], false) : false;
    const VocalSolfegeMode vocal = argc >= 5 ? ParseVocalMode(env, argv[4]) : VocalSolfegeMode::Off;
    PianoAudioEngine::Shared().SetPlaybackConfig(tempoScale, handMode, showPedal, metro, vocal);
    return MakeUndefined(env);
}

napi_value AudioSetPracticeLoop(napi_env env, napi_callback_info info) {
    size_t argc = 3;
    napi_value argv[3]{};
    napi_get_cb_info(env, info, &argc, argv, nullptr, nullptr);
    const double startBeat = argc >= 1 ? GetDoubleArg(env, argv[0], 0.0) : 0.0;
    const double endBeat = argc >= 2 ? GetDoubleArg(env, argv[1], 0.0) : 0.0;
    const bool enabled = argc >= 3 ? GetBoolArg(env, argv[2], false) : false;
    PianoAudioEngine::Shared().SetPracticeLoop(startBeat, endBeat, enabled);
    return MakeUndefined(env);
}

napi_value AudioRenderOfflineForTest(napi_env env, napi_callback_info info) {
    size_t argc = 2;
    napi_value argv[2]{};
    napi_get_cb_info(env, info, &argc, argv, nullptr, nullptr);
    const double durationSec = argc >= 1 ? GetDoubleArg(env, argv[0], 0.5) : 0.5;
    const double sampleRate = argc >= 2 ? GetDoubleArg(env, argv[1], 48000.0) : 48000.0;

    const auto rendered = PianoAudioEngine::Shared().RenderOfflineForTest(durationSec, sampleRate);

    napi_value obj = nullptr;
    napi_create_object(env, &obj);
    napi_set_named_property(env, obj, "sampleRate", MakeDouble(env, rendered.sampleRate));
    napi_set_named_property(env, obj, "channels", MakeInt32(env, rendered.channels));
    napi_set_named_property(env, obj, "frames", MakeInt32(env, static_cast<int32_t>(rendered.frames)));
    napi_set_named_property(env, obj, "peak", MakeDouble(env, rendered.peak));
    napi_set_named_property(env, obj, "rms", MakeDouble(env, rendered.rms));

    void* bufData = nullptr;
    napi_value arrayBuffer = nullptr;
    const size_t byteLen = rendered.interleavedPcm.size() * sizeof(float);
    if (napi_create_arraybuffer(env, byteLen, &bufData, &arrayBuffer) == napi_ok && bufData != nullptr && byteLen > 0) {
        std::memcpy(bufData, rendered.interleavedPcm.data(), byteLen);
        napi_value typedArray = nullptr;
        napi_create_typedarray(env, napi_float32_array, rendered.interleavedPcm.size(), arrayBuffer, 0, &typedArray);
        napi_set_named_property(env, obj, "buffer", typedArray);
    }
    return obj;
}

}  // namespace

void RegisterAudioBridge(napi_env env, napi_value exports) {
    napi_property_descriptor desc[] = {
        { "audioInit", nullptr, AudioInit, nullptr, nullptr, nullptr, napi_default, nullptr },
        { "audioLoadSamplesFromRawfile", nullptr, AudioLoadSamplesFromRawfile, nullptr, nullptr, nullptr, napi_default, nullptr },
        { "audioScheduleScore", nullptr, AudioScheduleScore, nullptr, nullptr, nullptr, napi_default, nullptr },
        { "audioUpdatePedals", nullptr, AudioUpdatePedals, nullptr, nullptr, nullptr, napi_default, nullptr },
        { "audioTriggerNote", nullptr, AudioTriggerNote, nullptr, nullptr, nullptr, napi_default, nullptr },
        { "audioReleaseNote", nullptr, AudioReleaseNote, nullptr, nullptr, nullptr, napi_default, nullptr },
        { "audioStop", nullptr, AudioStop, nullptr, nullptr, nullptr, napi_default, nullptr },
        { "audioPause", nullptr, AudioPause, nullptr, nullptr, nullptr, napi_default, nullptr },
        { "audioResume", nullptr, AudioResume, nullptr, nullptr, nullptr, napi_default, nullptr },
        { "audioSeek", nullptr, AudioSeek, nullptr, nullptr, nullptr, napi_default, nullptr },
        { "audioSetVolume", nullptr, AudioSetVolume, nullptr, nullptr, nullptr, napi_default, nullptr },
        { "audioSetEngineMode", nullptr, AudioSetEngineMode, nullptr, nullptr, nullptr, napi_default, nullptr },
        { "audioSetTestMuted", nullptr, AudioSetTestMuted, nullptr, nullptr, nullptr, napi_default, nullptr },
        { "audioGetCurrentTime", nullptr, AudioGetCurrentTime, nullptr, nullptr, nullptr, napi_default, nullptr },
        { "audioGetCurrentBeat", nullptr, AudioGetCurrentBeat, nullptr, nullptr, nullptr, napi_default, nullptr },
        { "audioGetLoadedSampleCount", nullptr, AudioGetLoadedSampleCount, nullptr, nullptr, nullptr, napi_default, nullptr },
        { "audioGetEngineMode", nullptr, AudioGetEngineMode, nullptr, nullptr, nullptr, napi_default, nullptr },
        { "audioSetMetronome", nullptr, AudioSetMetronome, nullptr, nullptr, nullptr, napi_default, nullptr },
        { "audioSetVocalSolfege", nullptr, AudioSetVocalSolfege, nullptr, nullptr, nullptr, napi_default, nullptr },
        { "audioSetPlaybackConfig", nullptr, AudioSetPlaybackConfig, nullptr, nullptr, nullptr, napi_default, nullptr },
        { "audioSetPracticeLoop", nullptr, AudioSetPracticeLoop, nullptr, nullptr, nullptr, napi_default, nullptr },
        { "audioRenderOfflineForTest", nullptr, AudioRenderOfflineForTest, nullptr, nullptr, nullptr, napi_default, nullptr },
    };
    napi_define_properties(env, exports, sizeof(desc) / sizeof(desc[0]), desc);
}

}  // namespace pianovis
