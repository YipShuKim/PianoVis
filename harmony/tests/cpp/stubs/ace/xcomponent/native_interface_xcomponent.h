#pragma once

#include <cstdint>

#define OH_NATIVEXCOMPONENT_RESULT_SUCCESS 0
#define OH_NATIVE_XCOMPONENT_MAX_TOUCH_POINTS_NUMBER 10

enum OH_NativeXComponent_TouchEventType {
    OH_NATIVEXCOMPONENT_DOWN = 0,
    OH_NATIVEXCOMPONENT_UP = 1,
    OH_NATIVEXCOMPONENT_MOVE = 2,
    OH_NATIVEXCOMPONENT_CANCEL = 3
};

struct OH_NativeXComponent_TouchPoint {
    int32_t id = 0;
    float screenX = 0.0f;
    float screenY = 0.0f;
    float x = 0.0f;
    float y = 0.0f;
    OH_NativeXComponent_TouchEventType type = OH_NATIVEXCOMPONENT_DOWN;
    double size = 0.0;
    float force = 0.0f;
    long long timeStamp = 0;
    bool isPressed = false;
};

struct OH_NativeXComponent_TouchEvent {
    int32_t id = 0;
    float screenX = 0.0f;
    float screenY = 0.0f;
    float x = 0.0f;
    float y = 0.0f;
    OH_NativeXComponent_TouchEventType type = OH_NATIVEXCOMPONENT_DOWN;
    double size = 0.0;
    float force = 0.0f;
    long long timeStamp = 0;
    OH_NativeXComponent_TouchPoint touchPoints[OH_NATIVE_XCOMPONENT_MAX_TOUCH_POINTS_NUMBER]{};
    uint32_t numPoints = 0;
};

struct OH_NativeXComponent {
    uint64_t width = 1280;
    uint64_t height = 800;
    OH_NativeXComponent_TouchEvent nextTouch{};
};

inline int32_t OH_NativeXComponent_GetXComponentSize(OH_NativeXComponent* c, const void*, uint64_t* w, uint64_t* h) {
    if (!c || !w || !h) return -1;
    *w = c->width;
    *h = c->height;
    return OH_NATIVEXCOMPONENT_RESULT_SUCCESS;
}

inline int32_t OH_NativeXComponent_GetTouchEvent(OH_NativeXComponent* c, const void*, OH_NativeXComponent_TouchEvent* out) {
    if (!c || !out) return -1;
    *out = c->nextTouch;
    return OH_NATIVEXCOMPONENT_RESULT_SUCCESS;
}
