#pragma once

#include <cstdint>

struct RawFile;
struct NativeResourceManager;

inline RawFile* OH_ResourceManager_OpenRawFile(const NativeResourceManager*, const char*) {
    return nullptr;
}
inline long OH_ResourceManager_GetRawFileSize(RawFile*) { return 0; }
inline int OH_ResourceManager_ReadRawFile(RawFile*, void*, size_t) { return 0; }
inline void OH_ResourceManager_CloseRawFile(RawFile*) {}
