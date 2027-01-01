#include "stage3d_bridge.h"

#include "glb_loader.h"
#include "piano_renderer.h"
#include "stage3d_types.h"

#include <ace/xcomponent/native_interface_xcomponent.h>
#include <hilog/log.h>
#include <rawfile/raw_file_manager.h>

#include <atomic>
#include <cstring>
#include <mutex>
#include <string>
#include <vector>

#undef LOG_DOMAIN
#undef LOG_TAG
#define LOG_DOMAIN 0x0001
#define LOG_TAG "PianoVisStage3D"

namespace {

using pianovis::stage3d::CameraPreset;
using pianovis::stage3d::HandMode;
using pianovis::stage3d::HandPoseInput;
using pianovis::stage3d::HandRigData;
using pianovis::stage3d::KeyLabelMode;
using pianovis::stage3d::NoteBadgeMode;
using pianovis::stage3d::NoteSnapshot;
using pianovis::stage3d::PianoRenderer;
using pianovis::stage3d::SolfegeSystem;
using pianovis::stage3d::StageEvent;
using pianovis::stage3d::StageEventType;
using pianovis::stage3d::StageSettings;
using pianovis::stage3d::StageSnapshot;
using pianovis::stage3d::VisualMode;

std::mutex g_tsfnMutex;
napi_threadsafe_function g_eventTsfn = nullptr;

// OH_NativeXComponent static callback table
void OnSurfaceCreatedCB(OH_NativeXComponent* component, void* window) {
    PianoRenderer::Instance().onSurfaceCreated(component, window);
}

void OnSurfaceChangedCB(OH_NativeXComponent* component, void* window) {
    PianoRenderer::Instance().onSurfaceChanged(component, window);
}

void OnSurfaceDestroyedCB(OH_NativeXComponent* component, void* window) {
    PianoRenderer::Instance().onSurfaceDestroyed(component, window);
}

void DispatchTouchEventCB(OH_NativeXComponent* component, void* window) {
    PianoRenderer::Instance().dispatchTouchEvent(component, window);
}

OH_NativeXComponent_Callback g_xcomponentCallback = {
    .OnSurfaceCreated = OnSurfaceCreatedCB,
    .OnSurfaceChanged = OnSurfaceChangedCB,
    .OnSurfaceDestroyed = OnSurfaceDestroyedCB,
    .DispatchTouchEvent = DispatchTouchEventCB,
};

// Thread-safe event marshaling to ArkTS
void CallJsStageEvent(napi_env env, napi_value jsCallback, void* /*context*/, void* data) {
    auto* evt = static_cast<StageEvent*>(data);
    if (!evt) return;
    if (env && jsCallback) {
        napi_value obj = nullptr;
        napi_create_object(env, &obj);

        const char* typeStr = "keyDown";
        switch (evt->type) {
            case StageEventType::KeyDown: typeStr = "keyDown"; break;
            case StageEventType::KeyUp: typeStr = "keyUp"; break;
            case StageEventType::CameraAdjusted: typeStr = "cameraAdjusted"; break;
            case StageEventType::Fps: typeStr = "fps"; break;
        }
        napi_value vType = nullptr;
        napi_create_string_utf8(env, typeStr, NAPI_AUTO_LENGTH, &vType);
        napi_set_named_property(env, obj, "type", vType);

        if (evt->type == StageEventType::KeyDown || evt->type == StageEventType::KeyUp) {
            napi_value vMidi = nullptr;
            napi_create_int32(env, evt->midi, &vMidi);
            napi_set_named_property(env, obj, "midi", vMidi);
            if (evt->type == StageEventType::KeyDown) {
                napi_value vVel = nullptr;
                napi_create_double(env, evt->velocity, &vVel);
                napi_set_named_property(env, obj, "velocity", vVel);
            }
        } else if (evt->type == StageEventType::CameraAdjusted) {
            napi_value vAdj = nullptr;
            napi_get_boolean(env, evt->adjusted, &vAdj);
            napi_set_named_property(env, obj, "adjusted", vAdj);
        } else if (evt->type == StageEventType::Fps) {
            napi_value vFps = nullptr;
            napi_create_int32(env, evt->fps, &vFps);
            napi_set_named_property(env, obj, "fps", vFps);
        }

        napi_value undef = nullptr;
        napi_get_undefined(env, &undef);
        napi_value res = nullptr;
        napi_call_function(env, undef, jsCallback, 1, &obj, &res);
    }
    delete evt;
}

std::string ReadStringProp(napi_env env, napi_value obj, const char* name, const std::string& fallback = "") {
    bool has = false;
    if (napi_has_named_property(env, obj, name, &has) != napi_ok || !has) return fallback;
    napi_value val = nullptr;
    if (napi_get_named_property(env, obj, name, &val) != napi_ok) return fallback;
    napi_valuetype t = napi_undefined;
    napi_typeof(env, val, &t);
    if (t != napi_string) return fallback;
    size_t len = 0;
    napi_get_value_string_utf8(env, val, nullptr, 0, &len);
    std::string out(len, '\0');
    napi_get_value_string_utf8(env, val, out.data(), len + 1, &len);
    return out;
}

double ReadDoubleProp(napi_env env, napi_value obj, const char* name, double fallback = 0.0) {
    bool has = false;
    if (napi_has_named_property(env, obj, name, &has) != napi_ok || !has) return fallback;
    napi_value val = nullptr;
    if (napi_get_named_property(env, obj, name, &val) != napi_ok) return fallback;
    napi_valuetype t = napi_undefined;
    napi_typeof(env, val, &t);
    if (t != napi_number) return fallback;
    double out = fallback;
    napi_get_value_double(env, val, &out);
    return out;
}

int32_t ReadIntProp(napi_env env, napi_value obj, const char* name, int32_t fallback = 0) {
    bool has = false;
    if (napi_has_named_property(env, obj, name, &has) != napi_ok || !has) return fallback;
    napi_value val = nullptr;
    if (napi_get_named_property(env, obj, name, &val) != napi_ok) return fallback;
    napi_valuetype t = napi_undefined;
    napi_typeof(env, val, &t);
    if (t != napi_number) return fallback;
    int32_t out = fallback;
    napi_get_value_int32(env, val, &out);
    return out;
}

bool ReadBoolProp(napi_env env, napi_value obj, const char* name, bool fallback = false) {
    bool has = false;
    if (napi_has_named_property(env, obj, name, &has) != napi_ok || !has) return fallback;
    napi_value val = nullptr;
    if (napi_get_named_property(env, obj, name, &val) != napi_ok) return fallback;
    napi_valuetype t = napi_undefined;
    napi_typeof(env, val, &t);
    if (t != napi_boolean) return fallback;
    bool out = fallback;
    napi_get_value_bool(env, val, &out);
    return out;
}

std::string ReadStringArg(napi_env env, napi_value val) {
    napi_valuetype t = napi_undefined;
    napi_typeof(env, val, &t);
    if (t != napi_string) return "";
    size_t len = 0;
    napi_get_value_string_utf8(env, val, nullptr, 0, &len);
    std::string out(len, '\0');
    napi_get_value_string_utf8(env, val, out.data(), len + 1, &len);
    return out;
}

CameraPreset ParseCameraPreset(const std::string& s) {
    if (s == "performer") return CameraPreset::Performer;
    if (s == "cinematic") return CameraPreset::Cinematic;
    return CameraPreset::Classic;
}

HandPoseInput ParseHandPose(napi_env env, napi_value obj, const char* propName) {
    HandPoseInput out;
    bool has = false;
    if (napi_has_named_property(env, obj, propName, &has) != napi_ok || !has) return out;
    napi_value hObj = nullptr;
    if (napi_get_named_property(env, obj, propName, &hObj) != napi_ok) return out;
    napi_valuetype t = napi_undefined;
    napi_typeof(env, hObj, &t);
    if (t != napi_object) return out;

    out.present = ReadBoolProp(env, hObj, "present", true);
    out.wristX = static_cast<float>(ReadDoubleProp(env, hObj, "wristX", 0.0));
    out.wristY = static_cast<float>(ReadDoubleProp(env, hObj, "wristY", 0.0));
    out.wristZ = static_cast<float>(ReadDoubleProp(env, hObj, "wristZ", 0.0));
    out.spread = static_cast<float>(ReadDoubleProp(env, hObj, "spread", 1.0));
    out.blackShift = static_cast<float>(ReadDoubleProp(env, hObj, "blackShift", 0.0));
    out.pedalRelaxed = ReadBoolProp(env, hObj, "pedalRelaxed", false);

    bool hasF = false;
    if (napi_has_named_property(env, hObj, "fingerMidis", &hasF) == napi_ok && hasF) {
        napi_value arr = nullptr;
        if (napi_get_named_property(env, hObj, "fingerMidis", &arr) == napi_ok) {
            bool isArr = false;
            napi_is_array(env, arr, &isArr);
            if (isArr) {
                uint32_t len = 0;
                napi_get_array_length(env, arr, &len);
                for (uint32_t i = 0; i < len && i < 5; ++i) {
                    napi_value el = nullptr;
                    napi_get_element(env, arr, i, &el);
                    int32_t m = 0;
                    napi_get_value_int32(env, el, &m);
                    out.fingerMidis[i] = m;
                }
            }
        }
    }
    hasF = false;
    if (napi_has_named_property(env, hObj, "fingerPress", &hasF) == napi_ok && hasF) {
        napi_value arr = nullptr;
        if (napi_get_named_property(env, hObj, "fingerPress", &arr) == napi_ok) {
            bool isArr = false;
            napi_is_array(env, arr, &isArr);
            if (isArr) {
                uint32_t len = 0;
                napi_get_array_length(env, arr, &len);
                for (uint32_t i = 0; i < len && i < 5; ++i) {
                    napi_value el = nullptr;
                    napi_get_element(env, arr, i, &el);
                    double p = 0.0;
                    napi_get_value_double(env, el, &p);
                    out.fingerPress[i] = static_cast<float>(p);
                }
            }
        }
    }
    return out;
}

napi_value Stage3DInitResources(napi_env env, napi_callback_info info) {
    size_t argc = 1;
    napi_value args[1] = {nullptr};
    napi_get_cb_info(env, info, &argc, args, nullptr, nullptr);
    bool ok = false;
    if (argc >= 1 && args[0]) {
        NativeResourceManager* rm = OH_ResourceManager_InitNativeResourceManager(env, args[0]);
        if (rm) {
            HandRigData left = pianovis::stage3d::LoadHandRig(rm, false);
            HandRigData right = pianovis::stage3d::LoadHandRig(rm, true);
            ok = !left.isProceduralFallback || !right.isProceduralFallback;
            PianoRenderer::Instance().setHandRigs(std::move(left), std::move(right));
            OH_ResourceManager_ReleaseNativeResourceManager(rm);
        }
    }
    napi_value res = nullptr;
    napi_get_boolean(env, ok, &res);
    return res;
}

napi_value Stage3DUpdateSnapshot(napi_env env, napi_callback_info info) {
    size_t argc = 1;
    napi_value args[1] = {nullptr};
    napi_get_cb_info(env, info, &argc, args, nullptr, nullptr);
    if (argc >= 1 && args[0]) {
        napi_valuetype t = napi_undefined;
        napi_typeof(env, args[0], &t);
        if (t == napi_object) {
            StageSnapshot snap;
            snap.songId = ReadStringProp(env, args[0], "songId", "");
            snap.currentBeat = ReadDoubleProp(env, args[0], "currentBeat", 0.0);
            snap.isPlaying = ReadBoolProp(env, args[0], "isPlaying", false);
            snap.pedalActive = ReadBoolProp(env, args[0], "pedalActive", false);
            snap.songCenterX = static_cast<float>(ReadDoubleProp(env, args[0], "songCenterX", -0.3));
            snap.songSpanWidth = static_cast<float>(ReadDoubleProp(env, args[0], "songSpanWidth", 7.2));
            snap.beatsPerMeasure = ReadDoubleProp(env, args[0], "beatsPerMeasure", 4.0);
            snap.beatStep = ReadDoubleProp(env, args[0], "beatStep", 1.0);
            snap.pickupBeats = ReadDoubleProp(env, args[0], "pickupBeats", 0.0);
            snap.totalBeats = ReadDoubleProp(env, args[0], "totalBeats", 64.0);
            snap.keySharps = ReadIntProp(env, args[0], "keySharps", 0);
            snap.movableRootPc = ReadIntProp(env, args[0], "movableRootPc", 0);

            bool hasNotes = false;
            if (napi_has_named_property(env, args[0], "notes", &hasNotes) == napi_ok && hasNotes) {
                napi_value arr = nullptr;
                if (napi_get_named_property(env, args[0], "notes", &arr) == napi_ok) {
                    bool isArr = false;
                    napi_is_array(env, arr, &isArr);
                    if (isArr) {
                        uint32_t len = 0;
                        napi_get_array_length(env, arr, &len);
                        uint32_t cap = len > 2048 ? 2048 : len;
                        snap.notes.reserve(cap);
                        for (uint32_t i = 0; i < cap; ++i) {
                            napi_value nObj = nullptr;
                            if (napi_get_element(env, arr, i, &nObj) != napi_ok) continue;
                            NoteSnapshot ns;
                            ns.midi = ReadIntProp(env, nObj, "midi", 60);
                            ns.startBeat = ReadDoubleProp(env, nObj, "startBeat", 0.0);
                            ns.durationBeats = ReadDoubleProp(env, nObj, "durationBeats", 0.5);
                            ns.velocity = static_cast<float>(ReadDoubleProp(env, nObj, "velocity", 0.72));
                            std::string hand = ReadStringProp(env, nObj, "hand", "right");
                            ns.isRightHand = (hand != "left");
                            ns.finger = ReadIntProp(env, nObj, "finger", 1);
                            ns.isActive = ReadBoolProp(env, nObj, "isActive", false);
                            ns.isShifted = ReadBoolProp(env, nObj, "isShifted", false);
                            snap.notes.push_back(ns);
                        }
                    }
                }
            }

            bool hasManual = false;
            if (napi_has_named_property(env, args[0], "manualActiveNotes", &hasManual) == napi_ok && hasManual) {
                napi_value arr = nullptr;
                if (napi_get_named_property(env, args[0], "manualActiveNotes", &arr) == napi_ok) {
                    bool isArr = false;
                    napi_is_array(env, arr, &isArr);
                    if (isArr) {
                        uint32_t len = 0;
                        napi_get_array_length(env, arr, &len);
                        for (uint32_t i = 0; i < len && i < 64; ++i) {
                            napi_value el = nullptr;
                            napi_get_element(env, arr, i, &el);
                            int32_t m = 0;
                            napi_get_value_int32(env, el, &m);
                            snap.manualActiveNotes.push_back(m);
                        }
                    }
                }
            }

            snap.leftHand = ParseHandPose(env, args[0], "leftHand");
            snap.rightHand = ParseHandPose(env, args[0], "rightHand");
            snap.hasExternalHandPoses = snap.leftHand.present || snap.rightHand.present;

            PianoRenderer::Instance().updateSnapshot(std::move(snap));
        }
    }
    napi_value undef = nullptr;
    napi_get_undefined(env, &undef);
    return undef;
}

napi_value Stage3DSetCameraPreset(napi_env env, napi_callback_info info) {
    size_t argc = 1;
    napi_value args[1] = {nullptr};
    napi_get_cb_info(env, info, &argc, args, nullptr, nullptr);
    if (argc >= 1 && args[0]) {
        PianoRenderer::Instance().setCameraPreset(ParseCameraPreset(ReadStringArg(env, args[0])));
    }
    napi_value undef = nullptr;
    napi_get_undefined(env, &undef);
    return undef;
}

napi_value Stage3DResetCamera(napi_env env, napi_callback_info info) {
    (void)info;
    PianoRenderer::Instance().resetCamera();
    napi_value undef = nullptr;
    napi_get_undefined(env, &undef);
    return undef;
}

napi_value Stage3DSetTheme(napi_env env, napi_callback_info info) {
    size_t argc = 1;
    napi_value args[1] = {nullptr};
    napi_get_cb_info(env, info, &argc, args, nullptr, nullptr);
    if (argc >= 1 && args[0]) {
        bool isDark = true;
        napi_get_value_bool(env, args[0], &isDark);
        PianoRenderer::Instance().setTheme(isDark);
    }
    napi_value undef = nullptr;
    napi_get_undefined(env, &undef);
    return undef;
}

napi_value Stage3DSetRenderActive(napi_env env, napi_callback_info info) {
    size_t argc = 1;
    napi_value args[1] = {nullptr};
    napi_get_cb_info(env, info, &argc, args, nullptr, nullptr);
    if (argc >= 1 && args[0]) {
        bool active = true;
        napi_get_value_bool(env, args[0], &active);
        PianoRenderer::Instance().setRenderActive(active);
    }
    napi_value undef = nullptr;
    napi_get_undefined(env, &undef);
    return undef;
}

napi_value Stage3DSetSettings(napi_env env, napi_callback_info info) {
    size_t argc = 1;
    napi_value args[1] = {nullptr};
    napi_get_cb_info(env, info, &argc, args, nullptr, nullptr);
    if (argc >= 1 && args[0]) {
        napi_valuetype t = napi_undefined;
        napi_typeof(env, args[0], &t);
        if (t == napi_object) {
            StageSettings st;
            std::string mode = ReadStringProp(env, args[0], "mode", "waterfall");
            st.mode = (mode == "sheet") ? VisualMode::Sheet : VisualMode::Waterfall;
            st.cameraPreset = ParseCameraPreset(ReadStringProp(env, args[0], "cameraPreset", "classic"));
            std::string hm = ReadStringProp(env, args[0], "handMode", "both");
            st.handMode = (hm == "left") ? HandMode::Left : ((hm == "right") ? HandMode::Right : HandMode::Both);
            st.showHands = ReadBoolProp(env, args[0], "showHands", true);
            st.showPedal = ReadBoolProp(env, args[0], "showPedal", true);
            st.showDynamics = ReadBoolProp(env, args[0], "showDynamics", true);
            std::string kl = ReadStringProp(env, args[0], "keyLabelMode", "note");
            st.keyLabelMode = (kl == "none") ? KeyLabelMode::None : ((kl == "solfege") ? KeyLabelMode::Solfege : KeyLabelMode::Note);
            std::string nb = ReadStringProp(env, args[0], "noteBadgeMode", "finger");
            if (nb == "solfege") st.noteBadgeMode = NoteBadgeMode::Solfege;
            else if (nb == "note") st.noteBadgeMode = NoteBadgeMode::Note;
            else if (nb == "jianpu") st.noteBadgeMode = NoteBadgeMode::Jianpu;
            else if (nb == "none") st.noteBadgeMode = NoteBadgeMode::None;
            else st.noteBadgeMode = NoteBadgeMode::Finger;
            std::string ss = ReadStringProp(env, args[0], "solfegeSystem", "fixed");
            st.solfegeSystem = (ss == "movable") ? SolfegeSystem::Movable : SolfegeSystem::Fixed;
            st.waterfallSpeed = static_cast<float>(ReadDoubleProp(env, args[0], "waterfallSpeed", 1.0));
            PianoRenderer::Instance().setSettings(st);
        }
    }
    napi_value undef = nullptr;
    napi_get_undefined(env, &undef);
    return undef;
}

napi_value Stage3DSetCallback(napi_env env, napi_callback_info info) {
    size_t argc = 1;
    napi_value args[1] = {nullptr};
    napi_get_cb_info(env, info, &argc, args, nullptr, nullptr);

    std::lock_guard<std::mutex> lock(g_tsfnMutex);
    if (g_eventTsfn) {
        napi_release_threadsafe_function(g_eventTsfn, napi_tsfn_abort);
        g_eventTsfn = nullptr;
    }

    if (argc >= 1 && args[0]) {
        napi_valuetype t = napi_undefined;
        napi_typeof(env, args[0], &t);
        if (t == napi_function) {
            napi_value workName = nullptr;
            napi_create_string_utf8(env, "PianoVisStage3DEvent", NAPI_AUTO_LENGTH, &workName);
            napi_status st = napi_create_threadsafe_function(
                env, args[0], nullptr, workName, 0, 1,
                nullptr, nullptr, nullptr, CallJsStageEvent, &g_eventTsfn
            );
            if (st == napi_ok && g_eventTsfn) {
                PianoRenderer::Instance().setEventCallback([](const StageEvent& evt) {
                    static std::atomic<int> pendingFps{0};
                    if (evt.type == StageEventType::Fps) {
                        if (pendingFps.fetch_add(1) > 2) {
                            pendingFps.fetch_sub(1);
                            return;
                        }
                    }
                    std::lock_guard<std::mutex> lk(g_tsfnMutex);
                    if (!g_eventTsfn) {
                        if (evt.type == StageEventType::Fps) pendingFps.fetch_sub(1);
                        return;
                    }
                    auto* copy = new StageEvent(evt);
                    if (napi_call_threadsafe_function(g_eventTsfn, copy, napi_tsfn_nonblocking) != napi_ok) {
                        delete copy;
                    }
                    if (evt.type == StageEventType::Fps) pendingFps.fetch_sub(1);
                });
                napi_value undef = nullptr;
                napi_get_undefined(env, &undef);
                return undef;
            }
        }
    }

    PianoRenderer::Instance().setEventCallback(nullptr);
    napi_value undef = nullptr;
    napi_get_undefined(env, &undef);
    return undef;
}

napi_value Stage3DSetAtlasPixels(napi_env env, napi_callback_info info) {
    size_t argc = 4;
    napi_value args[4] = {nullptr};
    napi_get_cb_info(env, info, &argc, args, nullptr, nullptr);
    bool ok = false;
    std::string kind;
    int32_t w = 0, h = 0;
    size_t byteLen = 0;
    if (argc >= 4) {
        kind = ReadStringArg(env, args[0]);
        napi_get_value_int32(env, args[1], &w);
        napi_get_value_int32(env, args[2], &h);
        void* data = nullptr;
        bool isArrayBuf = false;
        napi_is_arraybuffer(env, args[3], &isArrayBuf);
        if (isArrayBuf && napi_get_arraybuffer_info(env, args[3], &data, &byteLen) == napi_ok) {
            ok = PianoRenderer::Instance().uploadAtlasPixels(
                kind, w, h, static_cast<const uint8_t*>(data), byteLen);
        } else {
            bool isTyped = false;
            napi_is_typedarray(env, args[3], &isTyped);
            if (isTyped) {
                napi_typedarray_type type;
                size_t len = 0, byteOffset = 0;
                napi_value ab = nullptr;
                if (napi_get_typedarray_info(env, args[3], &type, &len, &data, &ab, &byteOffset) == napi_ok) {
                    size_t elemSize = 1;
                    if (type == napi_int16_array || type == napi_uint16_array) elemSize = 2;
                    else if (type == napi_int32_array || type == napi_uint32_array || type == napi_float32_array) elemSize = 4;
                    else if (type == napi_float64_array) elemSize = 8;
                    byteLen = len * elemSize;
                    ok = PianoRenderer::Instance().uploadAtlasPixels(
                        kind, w, h, static_cast<const uint8_t*>(data), byteLen);
                }
            }
        }
    }
    OH_LOG_INFO(LOG_APP, "Stage3DSetAtlasPixels kind=%{public}s %dx%d bytes=%zu ok=%d",
                kind.c_str(), w, h, byteLen, ok ? 1 : 0);
    napi_value res = nullptr;
    napi_get_boolean(env, ok, &res);
    return res;
}

napi_value Stage3DSetViewportSize(napi_env env, napi_callback_info info) {
    size_t argc = 2;
    napi_value args[2] = {nullptr};
    napi_get_cb_info(env, info, &argc, args, nullptr, nullptr);
    if (argc >= 2) {
        double w = 0.0, h = 0.0;
        napi_get_value_double(env, args[0], &w);
        napi_get_value_double(env, args[1], &h);
        if (w > 1.0 && h > 1.0) {
            PianoRenderer::Instance().setViewportHintVp(static_cast<float>(w), static_cast<float>(h));
        }
    }
    napi_value undef = nullptr;
    napi_get_undefined(env, &undef);
    return undef;
}

}  // namespace

namespace pianovis {

void RegisterStage3DBridge(napi_env env, napi_value exports) {
    // 1. Register NAPI control functions on exports
    napi_property_descriptor desc[] = {
        { "stage3dInitResources", nullptr, Stage3DInitResources, nullptr, nullptr, nullptr, napi_default, nullptr },
        { "stage3dUpdateSnapshot", nullptr, Stage3DUpdateSnapshot, nullptr, nullptr, nullptr, napi_default, nullptr },
        { "stage3dSetCameraPreset", nullptr, Stage3DSetCameraPreset, nullptr, nullptr, nullptr, napi_default, nullptr },
        { "stage3dResetCamera", nullptr, Stage3DResetCamera, nullptr, nullptr, nullptr, napi_default, nullptr },
        { "stage3dSetTheme", nullptr, Stage3DSetTheme, nullptr, nullptr, nullptr, napi_default, nullptr },
        { "stage3dSetRenderActive", nullptr, Stage3DSetRenderActive, nullptr, nullptr, nullptr, napi_default, nullptr },
        { "stage3dSetSettings", nullptr, Stage3DSetSettings, nullptr, nullptr, nullptr, napi_default, nullptr },
        { "stage3dSetCallback", nullptr, Stage3DSetCallback, nullptr, nullptr, nullptr, napi_default, nullptr },
        { "stage3dSetAtlasPixels", nullptr, Stage3DSetAtlasPixels, nullptr, nullptr, nullptr, napi_default, nullptr },
        { "stage3dSetViewportSize", nullptr, Stage3DSetViewportSize, nullptr, nullptr, nullptr, napi_default, nullptr },
    };
    napi_define_properties(env, exports, sizeof(desc) / sizeof(desc[0]), desc);

    // 2. Safely attach OH_NativeXComponent callbacks when loaded by XComponent({ libraryname: 'pianovis_native' })
    bool hasXComp = false;
    if (napi_has_named_property(env, exports, OH_NATIVE_XCOMPONENT_OBJ, &hasXComp) == napi_ok && hasXComp) {
        napi_value exportInstance = nullptr;
        if (napi_get_named_property(env, exports, OH_NATIVE_XCOMPONENT_OBJ, &exportInstance) == napi_ok && exportInstance) {
            napi_valuetype vtype = napi_undefined;
            napi_typeof(env, exportInstance, &vtype);
            if (vtype == napi_object) {
                OH_NativeXComponent* nativeXComponent = nullptr;
                if (napi_unwrap(env, exportInstance, reinterpret_cast<void**>(&nativeXComponent)) == napi_ok &&
                    nativeXComponent != nullptr) {
                    int32_t ret = OH_NativeXComponent_RegisterCallback(nativeXComponent, &g_xcomponentCallback);
                    OH_LOG_INFO(LOG_APP, "Registered OH_NativeXComponent stage3d callbacks (ret=%d)", ret);
                }
            }
        }
    }
}

}  // namespace pianovis
