#pragma once

#include "napi/native_api.h"

namespace pianovis {

/**
 * Registers NAPI methods exported by the zlib decompression bridge.
 * Replace zlib_bridge_stub.cpp in zlib_bridge/sources.cmake when adding the implementation.
 */
void RegisterZlibBridge(napi_env env, napi_value exports);

}  // namespace pianovis
