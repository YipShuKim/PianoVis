#pragma once

#include <atomic>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstring>
#include <mutex>
#include <string>

using GLenum = unsigned int;
using GLboolean = unsigned char;
using GLbitfield = unsigned int;
using GLint = int;
using GLuint = unsigned int;
using GLsizei = int;
using GLsizeiptr = std::ptrdiff_t;
using GLintptr = std::ptrdiff_t;
using GLfloat = float;
using GLchar = char;

#define GL_FALSE 0
#define GL_TRUE 1
#define GL_ARRAY_BUFFER 0x8892
#define GL_ELEMENT_ARRAY_BUFFER 0x8893
#define GL_STATIC_DRAW 0x88E4
#define GL_DYNAMIC_DRAW 0x88E8
#define GL_VERTEX_SHADER 0x8B31
#define GL_FRAGMENT_SHADER 0x8B30
#define GL_COMPILE_STATUS 0x8B81
#define GL_LINK_STATUS 0x8B82
#define GL_COLOR_BUFFER_BIT 0x4000
#define GL_DEPTH_BUFFER_BIT 0x0100
#define GL_DEPTH_TEST 0x0B71
#define GL_LEQUAL 0x0203
#define GL_CULL_FACE 0x0B44
#define GL_BACK 0x0405
#define GL_BLEND 0x0BE2
#define GL_SRC_ALPHA 0x0302
#define GL_ONE 1
#define GL_ONE_MINUS_SRC_ALPHA 0x0303
#define GL_TRIANGLES 0x0004
#define GL_FLOAT 0x1406
#define GL_UNSIGNED_BYTE 0x1401
#define GL_UNSIGNED_SHORT 0x1403
#define GL_UNSIGNED_INT 0x1405
#define GL_TEXTURE0 0x84C0
#define GL_TEXTURE_2D 0x0DE1
#define GL_RGBA 0x1908
#define GL_TEXTURE_MIN_FILTER 0x2801
#define GL_TEXTURE_MAG_FILTER 0x2800
#define GL_TEXTURE_WRAP_S 0x2802
#define GL_TEXTURE_WRAP_T 0x2803
#define GL_LINEAR 0x2601
#define GL_LINEAR_MIPMAP_LINEAR 0x2703
#define GL_NEAREST 0x2600
#define GL_CLAMP_TO_EDGE 0x812F
#define GL_REPEAT 0x2901
#define GL_FRAMEBUFFER 0x8D40
#define GL_READ_FRAMEBUFFER 0x8CA8
#define GL_DRAW_FRAMEBUFFER 0x8CA9
#define GL_RENDERBUFFER 0x8D41
#define GL_RGBA8 0x8058
#define GL_DEPTH_COMPONENT24 0x81A6
#define GL_DEPTH_COMPONENT16 0x81A5
#define GL_COLOR_ATTACHMENT0 0x8CE0
#define GL_DEPTH_ATTACHMENT 0x8D00
#define GL_FRAMEBUFFER_COMPLETE 0x8CD5
#define GL_SAMPLES 0x80A9
#define GL_MAX_SAMPLES 0x8D57

#include <EGL/egl.h>
namespace pianovis_test_gl {
inline std::atomic<int> gResolves{0}, gColorSamples{0}, gDepthSamples{0};
inline std::atomic<GLuint> gTexture{0}, gFixedLabel{0}, gLastLabel{0}, gDrawnLabel{0};
inline std::atomic<GLuint> gNextId{1};
inline std::atomic<int> gNonFiniteUniforms{0};
inline std::atomic<int> gDrawCalls{0};
inline std::atomic<int> gViewportW{0};
inline std::atomic<int> gViewportH{0};
inline std::mutex gMutex;
inline float gLastCamPos[3] = {0, 0, 0};
inline float gLastViewProj[16] = {0};
inline bool gSawCamPos = false;
inline bool gSawViewProj = false;
inline GLint gLastLocKind = 0; // 1 = uViewProj, 2 = uCamPos
inline std::string gLastUniformName;
}

inline GLuint glCreateShader(GLenum) { return pianovis_test_gl::gNextId.fetch_add(1); }
inline void glShaderSource(GLuint, GLsizei, const GLchar* const*, const GLint*) {}
inline void glCompileShader(GLuint) {}
inline void glGetShaderiv(GLuint, GLenum pname, GLint* params) { if (params && pname == GL_COMPILE_STATUS) *params = GL_TRUE; }
inline void glGetShaderInfoLog(GLuint, GLsizei, GLsizei* len, GLchar* log) { if (len) *len = 0; if (log) log[0] = '\0'; }
inline void glDeleteShader(GLuint) {}
inline GLuint glCreateProgram() { return pianovis_test_gl::gNextId.fetch_add(1); }
inline void glAttachShader(GLuint, GLuint) {}
inline void glLinkProgram(GLuint) {}
inline void glGetProgramiv(GLuint, GLenum pname, GLint* params) { if (params && pname == GL_LINK_STATUS) *params = GL_TRUE; }
inline void glGetProgramInfoLog(GLuint, GLsizei, GLsizei* len, GLchar* log) { if (len) *len = 0; if (log) log[0] = '\0'; }
inline void glDeleteProgram(GLuint) {}
inline void glUseProgram(GLuint) {}

inline GLint glGetUniformLocation(GLuint, const GLchar* name) {
    if (!name) return -1;
    if (std::strcmp(name, "uViewProj") == 0) return 101;
    if (std::strcmp(name, "uCamPos") == 0) return 102;
    return 1;
}

inline void glUniform1i(GLint, GLint) {}
inline void glUniform1f(GLint, GLfloat v0) {
    if (!std::isfinite(v0)) pianovis_test_gl::gNonFiniteUniforms.fetch_add(1);
}
inline void glUniform3f(GLint loc, GLfloat v0, GLfloat v1, GLfloat v2) {
    if (!std::isfinite(v0) || !std::isfinite(v1) || !std::isfinite(v2)) {
        pianovis_test_gl::gNonFiniteUniforms.fetch_add(1);
    }
    if (loc == 102) {
        std::lock_guard<std::mutex> lock(pianovis_test_gl::gMutex);
        pianovis_test_gl::gLastCamPos[0] = v0;
        pianovis_test_gl::gLastCamPos[1] = v1;
        pianovis_test_gl::gLastCamPos[2] = v2;
        pianovis_test_gl::gSawCamPos = true;
    }
}
inline void glUniformMatrix3fv(GLint, GLsizei count, GLboolean, const GLfloat* value) {
    if (!value) return;
    for (int i = 0; i < count * 9; ++i) {
        if (!std::isfinite(value[i])) pianovis_test_gl::gNonFiniteUniforms.fetch_add(1);
    }
}
inline void glUniformMatrix4fv(GLint loc, GLsizei count, GLboolean, const GLfloat* value) {
    if (!value) return;
    for (int i = 0; i < count * 16; ++i) {
        if (!std::isfinite(value[i])) pianovis_test_gl::gNonFiniteUniforms.fetch_add(1);
    }
    if (loc == 101 && count >= 1) {
        std::lock_guard<std::mutex> lock(pianovis_test_gl::gMutex);
        std::memcpy(pianovis_test_gl::gLastViewProj, value, 16 * sizeof(float));
        pianovis_test_gl::gSawViewProj = true;
    }
}

inline void glGenVertexArrays(GLsizei n, GLuint* arrays) { for (GLsizei i = 0; i < n; ++i) arrays[i] = pianovis_test_gl::gNextId.fetch_add(1); }
inline void glDeleteVertexArrays(GLsizei, const GLuint*) {}
inline void glBindVertexArray(GLuint) {}
inline void glGenBuffers(GLsizei n, GLuint* buffers) { for (GLsizei i = 0; i < n; ++i) buffers[i] = pianovis_test_gl::gNextId.fetch_add(1); }
inline void glDeleteBuffers(GLsizei, const GLuint*) {}
inline void glBindBuffer(GLenum, GLuint) {}
inline void glBufferData(GLenum, GLsizeiptr, const void*, GLenum) {}
inline void glBufferSubData(GLenum, GLintptr, GLsizeiptr, const void*) {}
inline void glEnableVertexAttribArray(GLuint) {}
inline void glVertexAttribPointer(GLuint, GLint, GLenum, GLboolean, GLsizei, const void*) {}
inline void glGenTextures(GLsizei n, GLuint* textures) { for (GLsizei i = 0; i < n; ++i) textures[i] = pianovis_test_gl::gNextId.fetch_add(1); }
inline void glDeleteTextures(GLsizei, const GLuint*) {}
inline void glActiveTexture(GLenum) {}
inline void glBindTexture(GLenum, GLuint t) { pianovis_test_gl::gTexture = t; }
inline void glTexImage2D(GLenum, GLint, GLint, GLsizei w, GLsizei h, GLint, GLenum, GLenum, const void*) {
    if (w == 64 && h == 64) pianovis_test_gl::gFixedLabel = pianovis_test_gl::gTexture.load();
    if (w == 512 && h == 512) pianovis_test_gl::gLastLabel = pianovis_test_gl::gTexture.load();
}
inline void glGenerateMipmap(GLenum) {}
inline void glTexParameteri(GLenum, GLenum, GLint) {}
inline void glGetIntegerv(GLenum pname, GLint* data) {
    if (!data) return;
    if (pname == GL_SAMPLES) *data = pianovis_test_egl::gSamples.load();
    else if (pname == GL_MAX_SAMPLES) *data = 4;
    else *data = 0;
}
inline GLenum glGetError() { return 0; }
inline void glGenFramebuffers(GLsizei n, GLuint* fbs) { for (GLsizei i = 0; i < n; ++i) fbs[i] = pianovis_test_gl::gNextId.fetch_add(1); }
inline void glDeleteFramebuffers(GLsizei, const GLuint*) {}
inline void glBindFramebuffer(GLenum, GLuint) {}
inline void glGenRenderbuffers(GLsizei n, GLuint* rbs) { for (GLsizei i = 0; i < n; ++i) rbs[i] = pianovis_test_gl::gNextId.fetch_add(1); }
inline void glDeleteRenderbuffers(GLsizei, const GLuint*) {}
inline void glBindRenderbuffer(GLenum, GLuint) {}
inline void glRenderbufferStorageMultisample(GLenum, GLsizei n, GLenum format, GLsizei, GLsizei) {
    (format == GL_RGBA8 ? pianovis_test_gl::gColorSamples : pianovis_test_gl::gDepthSamples) = n;
}
inline void glFramebufferRenderbuffer(GLenum, GLenum, GLenum, GLuint) {}
inline GLenum glCheckFramebufferStatus(GLenum) { return GL_FRAMEBUFFER_COMPLETE; }
inline void glBlitFramebuffer(GLint, GLint, GLint, GLint, GLint, GLint, GLint, GLint, GLbitfield, GLenum) { ++pianovis_test_gl::gResolves; }
inline void glViewport(GLint, GLint, GLsizei w, GLsizei h) {
    pianovis_test_gl::gViewportW.store(w);
    pianovis_test_gl::gViewportH.store(h);
}
inline void glClearColor(GLfloat, GLfloat, GLfloat, GLfloat) {}
inline void glClear(GLbitfield) {}
inline void glEnable(GLenum) {}
inline void glDisable(GLenum) {}
inline void glDepthFunc(GLenum) {}
inline void glDepthMask(GLboolean) {}
inline void glCullFace(GLenum) {}
inline void glBlendFunc(GLenum, GLenum) {}
inline void glColorMask(GLboolean, GLboolean, GLboolean, GLboolean) {}
inline void glDrawElements(GLenum, GLsizei count, GLenum, const void*) {
    if (count == 52 * 6) pianovis_test_gl::gDrawnLabel = pianovis_test_gl::gTexture.load();
    pianovis_test_gl::gDrawCalls.fetch_add(1);
}
