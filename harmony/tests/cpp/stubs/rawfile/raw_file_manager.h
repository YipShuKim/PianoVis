#pragma once

#include "raw_file.h"
#include <cstdio>
#include <string>

struct NativeResourceManager {
    std::string rootDir;
};

inline RawFile* OH_ResourceManager_OpenRawFile(const NativeResourceManager* mgr, const char* path) {
    if (!mgr || !path) return nullptr;
    std::string full = mgr->rootDir + "/" + path;
    FILE* f = std::fopen(full.c_str(), "rb");
    if (!f) return nullptr;
    std::fseek(f, 0, SEEK_END);
    long sz = std::ftell(f);
    std::fseek(f, 0, SEEK_SET);
    if (sz < 0) {
        std::fclose(f);
        return nullptr;
    }
    auto* rf = new RawFile();
    rf->bytes.resize(static_cast<size_t>(sz));
    if (sz > 0) {
        size_t got = std::fread(rf->bytes.data(), 1, static_cast<size_t>(sz), f);
        rf->bytes.resize(got);
    }
    std::fclose(f);
    return rf;
}

inline long OH_ResourceManager_GetRawFileSize(RawFile* rf) {
    if (!rf) return 0;
    return static_cast<long>(rf->bytes.size());
}

inline int OH_ResourceManager_ReadRawFile(RawFile* rf, void* buf, size_t len) {
    if (!rf || !buf || len == 0) return 0;
    size_t avail = rf->bytes.size() - rf->pos;
    size_t n = len < avail ? len : avail;
    if (n > 0) {
        std::memcpy(buf, rf->bytes.data() + rf->pos, n);
        rf->pos += n;
    }
    return static_cast<int>(n);
}

inline void OH_ResourceManager_CloseRawFile(RawFile* rf) {
    delete rf;
}

inline bool OH_ResourceManager_GetRawFileDescriptorData(RawFile*, RawFileDescriptor*) {
    return false;
}

inline bool OH_ResourceManager_ReleaseRawFileDescriptorData(RawFileDescriptor*) {
    return true;
}
