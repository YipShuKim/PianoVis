#pragma once

#include <atomic>
#include <cstdint>

using EGLDisplay = void*;
using EGLContext = void*;
using EGLSurface = void*;
using EGLConfig = void*;
using EGLNativeWindowType = void*;
using EGLNativeDisplayType = void*;
using EGLint = int32_t;
using EGLBoolean = unsigned int;

#define EGL_NO_DISPLAY ((EGLDisplay)0)
#define EGL_NO_CONTEXT ((EGLContext)0)
#define EGL_NO_SURFACE ((EGLSurface)0)
#define EGL_DEFAULT_DISPLAY ((EGLNativeDisplayType)0)
#define EGL_FALSE 0
#define EGL_TRUE 1
#define EGL_NONE 0x3038
#define EGL_SURFACE_TYPE 0x3033
#define EGL_WINDOW_BIT 0x0004
#define EGL_RENDERABLE_TYPE 0x3040
#define EGL_OPENGL_ES3_BIT 0x0040
#define EGL_RED_SIZE 0x3024
#define EGL_GREEN_SIZE 0x3023
#define EGL_BLUE_SIZE 0x3022
#define EGL_ALPHA_SIZE 0x3021
#define EGL_DEPTH_SIZE 0x3025
#define EGL_SAMPLE_BUFFERS 0x3032
#define EGL_SAMPLES 0x3031
#define EGL_CONTEXT_CLIENT_VERSION 0x3098
#define EGL_WIDTH 0x3057
#define EGL_HEIGHT 0x3056
#define EGL_SUCCESS 0x3000
#define EGL_BAD_CONTEXT 0x3006
#define EGL_BAD_SURFACE 0x300D
#define EGL_CONTEXT_LOST 0x300E

namespace pianovis_test_egl {
inline std::atomic<int> gSurfaceWidth{1280};
inline std::atomic<int> gSurfaceHeight{800};
inline std::atomic<int> gSwapCount{0};
inline std::atomic<int> gMaxSampleDepth{0};
inline std::atomic<int> gSamples{0};
inline std::atomic<int> gDepth{0};
inline int gDummyDisplay = 1;
inline int gDummyConfig = 1;
inline int gDummyContext = 1;
inline int gDummySurface = 1;
}

inline EGLDisplay eglGetDisplay(EGLNativeDisplayType) { return &pianovis_test_egl::gDummyDisplay; }
inline EGLBoolean eglInitialize(EGLDisplay, EGLint* maj, EGLint* min) { if (maj) *maj = 1; if (min) *min = 5; return EGL_TRUE; }
inline EGLBoolean eglChooseConfig(EGLDisplay, const EGLint* attrs, EGLConfig* configs, EGLint, EGLint* numConfig) {
    int samples = 0, depth = 0;
    for (auto a = attrs; a && *a != EGL_NONE; a += 2) {
        if (*a == EGL_DEPTH_SIZE) depth = a[1];
        if (*a == EGL_SAMPLES) samples = a[1];
    }
    if (samples > 0 && depth > pianovis_test_egl::gMaxSampleDepth.load()) {
        *numConfig = 0;
        return EGL_TRUE;
    }
    pianovis_test_egl::gSamples = samples;
    pianovis_test_egl::gDepth = depth;
    if (configs) configs[0] = &pianovis_test_egl::gDummyConfig;
    if (numConfig) *numConfig = 1;
    return EGL_TRUE;
}
inline EGLBoolean eglGetConfigAttrib(EGLDisplay, EGLConfig, EGLint attr, EGLint* val) {
    if (val) {
        if (attr == EGL_SAMPLES) *val = pianovis_test_egl::gSamples.load();
        else if (attr == EGL_SAMPLE_BUFFERS) *val = pianovis_test_egl::gSamples.load() > 0;
        else if (attr == EGL_DEPTH_SIZE) *val = pianovis_test_egl::gDepth.load();
        else *val = 0;
    }
    return EGL_TRUE;
}
inline EGLContext eglCreateContext(EGLDisplay, EGLConfig, EGLContext, const EGLint*) { return &pianovis_test_egl::gDummyContext; }
inline EGLSurface eglCreateWindowSurface(EGLDisplay, EGLConfig, EGLNativeWindowType, const EGLint*) { return &pianovis_test_egl::gDummySurface; }
inline EGLBoolean eglMakeCurrent(EGLDisplay, EGLSurface, EGLSurface, EGLContext) { return EGL_TRUE; }
inline EGLBoolean eglSwapInterval(EGLDisplay, EGLint) { return EGL_TRUE; }
inline EGLBoolean eglSwapBuffers(EGLDisplay, EGLSurface) { pianovis_test_egl::gSwapCount.fetch_add(1); return EGL_TRUE; }
inline EGLBoolean eglQuerySurface(EGLDisplay, EGLSurface, EGLint attr, EGLint* val) {
    if (val) {
        if (attr == EGL_WIDTH) *val = pianovis_test_egl::gSurfaceWidth.load();
        else if (attr == EGL_HEIGHT) *val = pianovis_test_egl::gSurfaceHeight.load();
    }
    return EGL_TRUE;
}
inline EGLBoolean eglDestroySurface(EGLDisplay, EGLSurface) { return EGL_TRUE; }
inline EGLBoolean eglDestroyContext(EGLDisplay, EGLContext) { return EGL_TRUE; }
inline EGLBoolean eglTerminate(EGLDisplay) { return EGL_TRUE; }
inline EGLint eglGetError() { return 0x3000; }
