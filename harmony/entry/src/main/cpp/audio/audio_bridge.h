#pragma once

#include "napi/native_api.h"

namespace pianovis {

/**
 * Registers NAPI methods exported by the OHAudio engine bridge.
 * Replace audio_bridge_stub.cpp in audio/sources.cmake when adding the implementation.
 */
void RegisterAudioBridge(napi_env env, napi_value exports);

}  // namespace pianovis
