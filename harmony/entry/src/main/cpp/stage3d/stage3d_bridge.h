#pragma once

#include "napi/native_api.h"

namespace pianovis {

/**
 * Registers NAPI methods exported by the OpenGL ES 3.0 3D stage bridge.
 * Replace stage3d_bridge_stub.cpp in stage3d/sources.cmake when adding the implementation.
 */
void RegisterStage3DBridge(napi_env env, napi_value exports);

}  // namespace pianovis
