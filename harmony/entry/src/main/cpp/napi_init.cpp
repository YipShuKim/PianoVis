#include "napi/native_api.h"
#include "audio/audio_bridge.h"
#include "stage3d/stage3d_bridge.h"
#include "zlib_bridge/zlib_bridge.h"

#include <hilog/log.h>

#undef LOG_DOMAIN
#undef LOG_TAG
#define LOG_DOMAIN 0x0001
#define LOG_TAG "PianoVisNative"

namespace {

napi_value GetNativeInfo(napi_env env, napi_callback_info info) {
    (void)info;

    napi_value result = nullptr;
    napi_create_object(env, &result);

    napi_value moduleName = nullptr;
    napi_create_string_utf8(env, "pianovis_native", NAPI_AUTO_LENGTH, &moduleName);
    napi_set_named_property(env, result, "moduleName", moduleName);

    napi_value apiVersion = nullptr;
    napi_create_int32(env, 1, &apiVersion);
    napi_set_named_property(env, result, "apiVersion", apiVersion);

    napi_value modules = nullptr;
    napi_create_array_with_length(env, 3, &modules);
    const char* names[3] = { "zlib_bridge", "audio", "stage3d" };
    for (uint32_t i = 0; i < 3; ++i) {
        napi_value item = nullptr;
        napi_create_string_utf8(env, names[i], NAPI_AUTO_LENGTH, &item);
        napi_set_element(env, modules, i, item);
    }
    napi_set_named_property(env, result, "modules", modules);

    return result;
}

}  // namespace

EXTERN_C_START
static napi_value Init(napi_env env, napi_value exports) {
    napi_property_descriptor desc[] = {
        { "getNativeInfo", nullptr, GetNativeInfo, nullptr, nullptr, nullptr, napi_default, nullptr }
    };
    napi_define_properties(env, exports, sizeof(desc) / sizeof(desc[0]), desc);

    pianovis::RegisterZlibBridge(env, exports);
    pianovis::RegisterAudioBridge(env, exports);
    pianovis::RegisterStage3DBridge(env, exports);

    OH_LOG_INFO(LOG_APP, "Initialized libpianovis_native.so module hooks.");
    return exports;
}
EXTERN_C_END

static napi_module g_pianoVisModule = {
    .nm_version = 1,
    .nm_flags = 0,
    .nm_filename = nullptr,
    .nm_register_func = Init,
    .nm_modname = "pianovis_native",
    .nm_priv = nullptr,
    .reserved = { 0 },
};

extern "C" __attribute__((constructor)) void RegisterPianoVisNativeModule(void) {
    napi_module_register(&g_pianoVisModule);
}
