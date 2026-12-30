#pragma once

#include <cstddef>
#include <cstdint>
#include <cstring>
#include <string>
#include <vector>

struct RawFile {
    std::vector<uint8_t> bytes;
    size_t pos = 0;
};

struct RawFileDescriptor {
    int fd = -1;
    int64_t start = 0;
    int64_t length = 0;
};
