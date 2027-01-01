#pragma once

#include <cstdint>

struct OHNativeWindow {};

enum NativeWindowOperation {
    SET_BUFFER_GEOMETRY = 0,
};

inline int32_t OH_NativeWindow_NativeWindowHandleOpt(OHNativeWindow*, int, ...) {
    return 0;
}
