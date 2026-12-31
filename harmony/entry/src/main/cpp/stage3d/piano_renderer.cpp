#include "piano_renderer.h"

#include <hilog/log.h>
#include <native_window/external_window.h>

#include <algorithm>
#include <chrono>
#include <cmath>
#include <cstring>

#undef LOG_DOMAIN
#undef LOG_TAG
#define LOG_DOMAIN 0x0001
#define LOG_TAG "PianoVisStage3D"

namespace pianovis::stage3d {
namespace {

constexpr float kUserZoomMin = 0.52f;
constexpr float kUserZoomMax = 1.65f;
constexpr float kUserPanXLimit = PianoMetrics::kKeyboardTotalWidth * 0.45f;
constexpr float kUserPanZLimit = 6.0f;
constexpr float kCameraPitchMin = 0.06f;
constexpr float kCameraPitchMax = 1.54f;
constexpr float kCameraDistMin = 2.6f;
constexpr float kCameraDistMax = 48.0f;

// ---------------------------------------------------------------------------
// OpenGL ES 3.0 Shaders (ANGLE/SwiftShader & Mali/Adreno compatible)
// ---------------------------------------------------------------------------

const char* kLitVS = R"(#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec3 aColor;
layout(location = 3) in float aEmScale;

uniform mat4 uModel;
uniform mat4 uViewProj;
uniform mat3 uNormalMat;

out vec3 vWorldPos;
out vec3 vWorldNormal;
out vec3 vColor;
out float vEmScale;

void main() {
    vec4 wp = uModel * vec4(aPos, 1.0);
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(uNormalMat * aNormal);
    vColor = aColor;
    vEmScale = aEmScale;
    gl_Position = uViewProj * wp;
}
)";

const char* kLitFS = R"(#version 300 es
precision highp float;

in vec3 vWorldPos;
in vec3 vWorldNormal;
in vec3 vColor;
in float vEmScale;

uniform vec3 uCamPos;
uniform vec3 uBaseColor;
uniform vec3 uSpecColor;
uniform float uShininess;
uniform vec3 uEmission;
uniform float uEmissionIntensity;
uniform float uUseVertColor;
uniform vec3 uAmbientColor;
uniform vec3 uKeyLightDir;
uniform vec3 uKeyLightColor;
uniform vec3 uRimLightDir;
uniform vec3 uRimLightColor;
uniform vec3 uFogColor;
uniform float uFogStart;
uniform float uFogEnd;

out vec4 fragColor;

vec3 linearToSrgb(vec3 c) {
    return pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));
}

void main() {
    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(uCamPos - vWorldPos);
    vec3 baseLin = mix(uBaseColor, vColor, uUseVertColor);

    float diffK = max(dot(N, uKeyLightDir), 0.0);
    vec3 Hk = normalize(uKeyLightDir + V);
    float specK = pow(max(dot(N, Hk), 0.0), uShininess);

    float diffR = max(dot(N, uRimLightDir), 0.0);
    vec3 Hr = normalize(uRimLightDir + V);
    float specR = pow(max(dot(N, Hr), 0.0), uShininess * 0.7) * 0.35;

    vec3 col = baseLin * (uAmbientColor + uKeyLightColor * diffK + uRimLightColor * diffR * 0.42);
    col += uSpecColor * (uKeyLightColor * specK + uRimLightColor * specR);
    vec3 em = mix(uEmission * uEmissionIntensity, vColor * vEmScale, uUseVertColor);
    col += em;

    float dist = length(uCamPos - vWorldPos);
    float fogF = clamp((dist - uFogStart) / max(0.001, uFogEnd - uFogStart), 0.0, 1.0);
    col = mix(col, uFogColor, fogF * fogF);

    fragColor = vec4(linearToSrgb(col), 1.0);
}
)";

const char* kFloorVS = R"(#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
uniform mat4 uViewProj;
out vec3 vWorldPos;
void main() {
    vWorldPos = aPos;
    gl_Position = uViewProj * vec4(aPos, 1.0);
}
)";

const char* kFloorFS = R"(#version 300 es
precision highp float;
in vec3 vWorldPos;
uniform vec3 uCamPos;
uniform vec3 uFloorBase;
uniform vec3 uFloorSpec;
uniform float uShininess;
uniform vec3 uFogColor;
uniform float uFogStart;
uniform float uFogEnd;
out vec4 fragColor;

void main() {
    vec3 N = vec3(0.0, 1.0, 0.0);
    vec3 V = normalize(uCamPos - vWorldPos);
    vec3 L = normalize(vec3(0.2007, 0.8027, 0.5619));
    vec3 H = normalize(L + V);
    float spec = pow(max(dot(N, H), 0.0), uShininess) * 0.38;
    vec3 col = uFloorBase + uFloorSpec * spec;
    float dist = length(uCamPos - vWorldPos);
    float fogF = clamp((dist - uFogStart) / max(0.001, uFogEnd - uFogStart), 0.0, 1.0);
    col = mix(col, uFogColor, fogF);
    fragColor = vec4(pow(clamp(col, 0.0, 1.0), vec3(1.0 / 2.2)), 1.0);
}
)";

const char* kBarVS = R"(#version 300 es
precision highp float;
layout(location = 0) in vec3 aLocalPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec4 aMeta; // handF, vel, isActive, horizonFade
layout(location = 3) in vec2 aUv;   // heightFrac, zFrac

uniform mat4 uRunwayModel;
uniform mat4 uViewProj;
uniform mat3 uNormalMat;

out vec3 vWorldPos;
out vec3 vWorldNormal;
out vec4 vMeta;
out vec2 vUv;
out float vClipZ;

void main() {
    vec4 wp = uRunwayModel * vec4(aLocalPos, 1.0);
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(uNormalMat * aNormal);
    vMeta = aMeta;
    vUv = aUv;
    vClipZ = -aLocalPos.z; // >= 0 behind strike line; < 0 clipped out
    gl_Position = uViewProj * wp;
}
)";

const char* kBarFS = R"(#version 300 es
precision highp float;
in vec3 vWorldPos;
in vec3 vWorldNormal;
in vec4 vMeta;
in vec2 vUv;
in float vClipZ;

uniform vec3 uCamPos;
uniform vec3 uRhBase;
uniform vec3 uRhBright;
uniform vec3 uLhBase;
uniform vec3 uLhBright;
uniform vec3 uHorizonCol;
uniform float uVisAlpha;
uniform float uExposure;

out vec4 fragColor;

vec3 acesTone(vec3 c, float exposure) {
    vec3 x = max(c, vec3(0.0)) * (exposure / 0.6);
    vec3 v = vec3(
        dot(vec3(0.59719, 0.35458, 0.04823), x),
        dot(vec3(0.07600, 0.90834, 0.01566), x),
        dot(vec3(0.02840, 0.13383, 0.83777), x)
    );
    vec3 a = v * (v + 0.0245786) - 0.000090537;
    vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081;
    vec3 r = a / b;
    return clamp(vec3(
        dot(vec3( 1.60475, -0.53108, -0.07367), r),
        dot(vec3(-0.10208,  1.10813, -0.00605), r),
        dot(vec3(-0.00327, -0.07276,  1.07602), r)
    ), 0.0, 1.0);
}

void main() {
    if (vClipZ < -0.002) discard; // Strict clip: bars never poke into keybed

    float hand = vMeta.x;
    float vel = vMeta.y;
    float act = vMeta.z;
    float horizon = clamp(vMeta.w, 0.0, 1.0);

    vec3 baseCol = mix(uLhBase, uRhBase, hand);
    vec3 brightCol = mix(uLhBright, uRhBright, hand);
    vec3 diffCol = mix(baseCol, brightCol, mix(0.12 + vel * 0.30, 0.62, act));
    vec3 emCol = mix(baseCol, brightCol, act);
    float emInt = mix(0.28 + vel * 0.45, 0.98 + vel * 0.52, act) * 0.62;
    float baseAlpha = mix(0.76 + vel * 0.20, 0.96, act);

    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(uCamPos - vWorldPos);
    vec3 keyDir = normalize(vec3(0.24, 0.90, 0.36));
    vec3 rimDir = normalize(vec3(-0.68, 0.44, -0.58));

    float keyDiff = max(dot(N, keyDir), 0.0);
    float rimDiff = max(dot(N, rimDir), 0.0);
    vec3 H = normalize(keyDir + V);
    float spec = pow(max(dot(N, H), 0.0), 28.0) * 0.60;
    float nv = max(1.0 - max(dot(N, V), 0.0), 0.0);
    float fresnel = nv * nv * (0.5 + 0.5 * nv);

    float bodyShade = 0.72 + clamp(vUv.x, 0.0, 1.0) * 0.28;
    float leadGlow = (1.0 - smoothstep(0.0, 0.22, clamp(vUv.y, 0.0, 1.0))) * mix(0.20, 0.46, act);

    vec3 lit = diffCol * bodyShade * (0.38 + keyDiff * 0.78 + rimDiff * 0.24);
    lit += emCol * (emInt + leadGlow);
    lit += mix(brightCol, vec3(1.0), 0.68) * (spec + fresnel * 0.22);

    vec3 mapped = acesTone(lit, uExposure);
    vec3 dissolved = mix(uHorizonCol, mapped, baseAlpha * horizon);
    float outA = clamp(horizon * uVisAlpha, 0.0, 1.0);
    fragColor = vec4(pow(clamp(dissolved, 0.0, 1.0), vec3(1.0 / 2.2)), outA);
}
)";

const char* kHandVS = R"(#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec2 aUv;      // x = wristFade
layout(location = 3) in vec4 aJoints;  // integer indices stored as float
layout(location = 4) in vec4 aWeights;

uniform mat4 uModel;
uniform mat4 uViewProj;
uniform mat4 uJoints[32];

out vec3 vWorldPos;
out vec3 vWorldNormal;
out float vWristFade;

void main() {
    int j0 = clamp(int(aJoints.x + 0.5), 0, 31);
    int j1 = clamp(int(aJoints.y + 0.5), 0, 31);
    int j2 = clamp(int(aJoints.z + 0.5), 0, 31);
    int j3 = clamp(int(aJoints.w + 0.5), 0, 31);

    mat4 skinMat =
        uJoints[j0] * aWeights.x +
        uJoints[j1] * aWeights.y +
        uJoints[j2] * aWeights.z +
        uJoints[j3] * aWeights.w;

    mat4 fullMat = uModel * skinMat;
    vec4 wp = fullMat * vec4(aPos, 1.0);
    vWorldPos = wp.xyz;

    mat3 m3 = mat3(fullMat);
    float det = determinant(m3);
    mat3 normMat = abs(det) > 1e-8 ? transpose(inverse(m3)) : m3;
    vWorldNormal = normalize(normMat * aNormal);
    vWristFade = clamp(aUv.x, 0.0, 1.0);
    gl_Position = uViewProj * wp;
}
)";

const char* kHandFS = R"(#version 300 es
precision highp float;
in vec3 vWorldPos;
in vec3 vWorldNormal;
in float vWristFade;

uniform vec3 uCamPos;
uniform vec3 uBrightCol;
uniform vec3 uRimCol;
uniform float uOpacity;
uniform float uRimBoost;
uniform float uInteriorAlpha;
uniform float uExposure;

out vec4 fragColor;

void main() {
    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(uCamPos - vWorldPos);
    vec3 L = normalize(vec3(0.22, 0.88, 0.44));
    vec3 H = normalize(L + V);

    float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
    float om = max(1.0 - ndv, 0.0001);
    float fresnel = pow(om, 1.75);
    float diff = 0.42 + max(dot(N, L), 0.0) * 0.58;
    float spec = pow(max(dot(N, H), 0.0), 64.0) * 0.45;

    float alpha = mix(uInteriorAlpha, 0.94, fresnel) * uOpacity * vWristFade;
    vec3 rimGlow = uRimCol * (1.18 + uRimBoost * 0.65);
    vec3 col = mix(uBrightCol * diff * 0.86, rimGlow, fresnel * 0.85);
    col += uRimCol * (fresnel * fresnel * fresnel) * (0.36 + uRimBoost * 0.42) + vec3(spec);
    col = clamp(col * uExposure * 0.92, 0.0, 1.0);

    fragColor = vec4(pow(col, vec3(1.0 / 2.2)), clamp(alpha, 0.0, 0.96));
}
)";

const char* kTexVS = R"(#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec2 aUv;
layout(location = 2) in vec4 aColor;

uniform mat4 uModel;
uniform mat4 uViewProj;

out vec2 vUv;
out vec4 vColor;

void main() {
    vUv = aUv;
    vColor = aColor;
    gl_Position = uViewProj * (uModel * vec4(aPos, 1.0));
}
)";

const char* kTexFS = R"(#version 300 es
precision highp float;
in vec2 vUv;
in vec4 vColor;
uniform sampler2D uTex;
uniform float uGlobalAlpha;
out vec4 fragColor;

void main() {
    vec4 t = texture(uTex, vUv);
    vec4 outC = t * vColor;
    outC.a *= uGlobalAlpha;
    if (outC.a < 0.008) discard;
    fragColor = outC;
}
)";

struct Mat3x3 {
    float m[9];
};

Mat3x3 ExtractNormalMatrix(const Mat4& model) {
    // Valid for rigid + uniform scale transforms
    Mat3x3 r{};
    r.m[0] = model.m[0]; r.m[1] = model.m[1]; r.m[2] = model.m[2];
    r.m[3] = model.m[4]; r.m[4] = model.m[5]; r.m[5] = model.m[6];
    r.m[6] = model.m[8]; r.m[7] = model.m[9]; r.m[8] = model.m[10];
    return r;
}

void AppendQuad(
    std::vector<TexturedVertex>& verts,
    std::vector<uint32_t>& idxs,
    const Vec3& p0, const Vec3& p1, const Vec3& p2, const Vec3& p3,
    float u0, float u1, float v0, float v1,
    const Vec3& rgb, float a
) {
    uint32_t base = static_cast<uint32_t>(verts.size());
    verts.push_back({p0.x, p0.y, p0.z, u0, v1, rgb.x, rgb.y, rgb.z, a});
    verts.push_back({p1.x, p1.y, p1.z, u1, v1, rgb.x, rgb.y, rgb.z, a});
    verts.push_back({p2.x, p2.y, p2.z, u1, v0, rgb.x, rgb.y, rgb.z, a});
    verts.push_back({p3.x, p3.y, p3.z, u0, v0, rgb.x, rgb.y, rgb.z, a});
    idxs.push_back(base + 0); idxs.push_back(base + 1); idxs.push_back(base + 2);
    idxs.push_back(base + 0); idxs.push_back(base + 2); idxs.push_back(base + 3);
}

void AppendBillboard(
    std::vector<TexturedVertex>& verts,
    std::vector<uint32_t>& idxs,
    const Vec3& center,
    const Vec3& rightVec,
    const Vec3& upVec,
    float halfW,
    float halfH,
    float u0, float u1, float v0, float v1,
    const Vec3& rgb, float a
) {
    Vec3 r = rightVec * halfW;
    Vec3 u = upVec * halfH;
    AppendQuad(verts, idxs,
        center - r - u, center + r - u, center + r + u, center - r + u,
        u0, u1, v0, v1, rgb, a);
}

void AppendWaterfallBar(
    std::vector<float>& verts,
    std::vector<uint32_t>& idxs,
    float cx, float baseY, float distFromStrike,
    float w, float h, float len,
    float handF, float vel, float isAct,
    float hFront, float hBack
) {
    float hw = w * 0.5f;
    float x0 = cx - hw, x1 = cx + hw;
    float y0 = baseY, y1 = baseY + h;
    float zFront = -distFromStrike;
    float zBack = -(distFromStrike + len);

    auto pushFace = [&](const Vec3& p0, const Vec3& p1, const Vec3& p2, const Vec3& p3,
                        const Vec3& n, float hf0, float hf1, float zf0, float zf1, float hFade0, float hFade1) {
        uint32_t base = static_cast<uint32_t>(verts.size() / 12);
        const Vec3 pts[4] = {p0, p1, p2, p3};
        const float hfs[4] = {hf0, hf0, hf1, hf1};
        const float zfs[4] = {zf0, zf0, zf1, zf1};
        const float fades[4] = {hFade0, hFade0, hFade1, hFade1};
        for (int k = 0; k < 4; ++k) {
            verts.push_back(pts[k].x); verts.push_back(pts[k].y); verts.push_back(pts[k].z);
            verts.push_back(n.x); verts.push_back(n.y); verts.push_back(n.z);
            verts.push_back(handF); verts.push_back(vel); verts.push_back(isAct); verts.push_back(fades[k]);
            verts.push_back(hfs[k]); verts.push_back(zfs[k]);
        }
        idxs.push_back(base + 0); idxs.push_back(base + 1); idxs.push_back(base + 2);
        idxs.push_back(base + 0); idxs.push_back(base + 2); idxs.push_back(base + 3);
    };

    float bv = std::min(0.016f, std::min(w * 0.14f, h * 0.25f));
    // Top beveled plateau
    pushFace({x0 + bv, y1, zFront}, {x1 - bv, y1, zFront}, {x1 - bv, y1, zBack}, {x0 + bv, y1, zBack},
             {0, 1, 0}, 1.0f, 1.0f, 0.0f, 1.0f, hFront, hBack);
    // Left & right bevels
    pushFace({x0, y1 - bv, zFront}, {x0 + bv, y1, zFront}, {x0 + bv, y1, zBack}, {x0, y1 - bv, zBack},
             Normalize({-1, 1, 0}), 0.85f, 0.85f, 0.0f, 1.0f, hFront, hBack);
    pushFace({x1 - bv, y1, zFront}, {x1, y1 - bv, zFront}, {x1, y1 - bv, zBack}, {x1 - bv, y1, zBack},
             Normalize({1, 1, 0}), 0.85f, 0.85f, 0.0f, 1.0f, hFront, hBack);
    // Left & right vertical walls
    pushFace({x0, y0, zBack}, {x0, y0, zFront}, {x0, y1 - bv, zFront}, {x0, y1 - bv, zBack},
             {-1, 0, 0}, 0.0f, 0.8f, 1.0f, 0.0f, hBack, hFront);
    pushFace({x1, y0, zFront}, {x1, y0, zBack}, {x1, y1 - bv, zBack}, {x1, y1 - bv, zFront},
             {1, 0, 0}, 0.0f, 0.8f, 0.0f, 1.0f, hFront, hBack);
    // Front strike cap (bright leading edge!)
    pushFace({x0, y0, zFront}, {x1, y0, zFront}, {x1, y1 - bv, zFront}, {x0, y1 - bv, zFront},
             {0, 0, 1}, 0.2f, 1.0f, 0.0f, 0.0f, hFront, hFront);
    // Back cap
    pushFace({x1, y0, zBack}, {x0, y0, zBack}, {x0, y1 - bv, zBack}, {x1, y1 - bv, zBack},
             {0, 0, -1}, 0.0f, 0.8f, 1.0f, 1.0f, hBack, hBack);
}

int64_t NowSteadyNs() {
    auto now = std::chrono::steady_clock::now().time_since_epoch();
    return std::chrono::duration_cast<std::chrono::nanoseconds>(now).count();
}

}  // namespace

PianoRenderer& PianoRenderer::Instance() {
    static PianoRenderer inst;
    return inst;
}

PianoRenderer::PianoRenderer() {
    leftRig_ = BuildProceduralHandRig(false);
    rightRig_ = BuildProceduralHandRig(true);
    hands_.configure(leftRig_, rightRig_);
}

PianoRenderer::~PianoRenderer() {
    {
        std::lock_guard<std::mutex> lock(mutex_);
        exitRequested_ = true;
        cv_.notify_all();
    }
    if (renderThread_.joinable()) {
        renderThread_.join();
    }
}

void PianoRenderer::setHandRigs(HandRigData leftRig, HandRigData rightRig) {
    std::lock_guard<std::mutex> lock(resourceMutex_);
    pendingLeftRig_ = std::move(leftRig);
    pendingRightRig_ = std::move(rightRig);
    rigsReloadPending_ = true;
    cv_.notify_all();
}

void PianoRenderer::setEventCallback(EventCallback cb) {
    std::lock_guard<std::mutex> lock(callbackMutex_);
    eventCallback_ = std::move(cb);
}

void PianoRenderer::emitEvent(const StageEvent& evt) {
    EventCallback cb;
    {
        std::lock_guard<std::mutex> lock(callbackMutex_);
        cb = eventCallback_;
    }
    if (cb) cb(evt);
}

void PianoRenderer::updateSnapshot(StageSnapshot snapshot) {
    std::lock_guard<std::mutex> lock(mutex_);
    pendingSnapshot_ = std::move(snapshot);
    hasPendingSnapshot_ = true;
    cv_.notify_all();
}

void PianoRenderer::setSettings(const StageSettings& settings) {
    bool presetChanged = false;
    {
        std::lock_guard<std::mutex> lock(mutex_);
        presetChanged = (settings_.cameraPreset != settings.cameraPreset);
        settings_ = settings;
        if (presetChanged) {
            targetUserZoom_ = 1.0f;
            targetUserPanX_ = 0.0f;
            targetUserPanZ_ = 0.0f;
            targetUserYawDelta_ = 0.0f;
            targetUserPitchDelta_ = 0.0f;
            resetRequested_ = true;
            ++resetGeneration_;
        }
    }
    if (presetChanged) {
        StageEvent ev;
        ev.type = StageEventType::CameraAdjusted;
        ev.adjusted = false;
        emitEvent(ev);
    }
    cv_.notify_all();
}

void PianoRenderer::setCameraPreset(CameraPreset preset) {
    {
        std::lock_guard<std::mutex> lock(mutex_);
        settings_.cameraPreset = preset;
        targetUserZoom_ = 1.0f;
        targetUserPanX_ = 0.0f;
        targetUserPanZ_ = 0.0f;
        targetUserYawDelta_ = 0.0f;
        targetUserPitchDelta_ = 0.0f;
        resetRequested_ = true;
        ++resetGeneration_;
        lastReportedAdjusted_ = false;
    }
    StageEvent ev;
    ev.type = StageEventType::CameraAdjusted;
    ev.adjusted = false;
    emitEvent(ev);
    cv_.notify_all();
}

void PianoRenderer::resetCamera() {
    {
        std::lock_guard<std::mutex> lock(mutex_);
        targetUserZoom_ = 1.0f;
        targetUserPanX_ = 0.0f;
        targetUserPanZ_ = 0.0f;
        targetUserYawDelta_ = 0.0f;
        targetUserPitchDelta_ = 0.0f;
        resetRequested_ = true;
        ++resetGeneration_;
        lastReportedAdjusted_ = false;
    }
    StageEvent ev;
    ev.type = StageEventType::CameraAdjusted;
    ev.adjusted = false;
    emitEvent(ev);
    cv_.notify_all();
}

void PianoRenderer::setTheme(bool isDark) {
    std::lock_guard<std::mutex> lock(mutex_);
    isDarkTheme_ = isDark;
    cv_.notify_all();
}

void PianoRenderer::setRenderActive(bool active) {
    std::lock_guard<std::mutex> lock(mutex_);
    renderActive_ = active;
    cv_.notify_all();
}

void PianoRenderer::setViewportHintVp(float widthVp, float heightVp) {
    std::lock_guard<std::mutex> lock(mutex_);
    hintWidthVp_ = widthVp;
    hintHeightVp_ = heightVp;
    ++viewportChangeCount_;
    cv_.notify_all();
}

bool PianoRenderer::uploadAtlasPixels(const std::string& kind, int width, int height, const uint8_t* rgba, size_t byteLen) {
    if (!rgba || width <= 0 || height <= 0 || width > 4096 || height > 4096) return false;
    size_t expected = static_cast<size_t>(width) * static_cast<size_t>(height) * 4;
    if (byteLen < expected) return false;
    AtlasUpload up;
    up.kind = kind;
    up.width = width;
    up.height = height;
    up.pixels.assign(rgba, rgba + expected);
    {
        std::lock_guard<std::mutex> lock(resourceMutex_);
        pendingAtlases_.push_back(std::move(up));
    }
    cv_.notify_all();
    return true;
}

void PianoRenderer::startThreadIfNeeded() {
    if (!threadRunning_) {
        exitRequested_ = false;
        threadRunning_ = true;
        renderThread_ = std::thread(&PianoRenderer::renderThreadMain, this);
    }
}

void PianoRenderer::onSurfaceCreated(OH_NativeXComponent* component, void* window) {
    uint64_t w = 0, h = 0;
    OH_NativeXComponent_GetXComponentSize(component, window, &w, &h);
    std::lock_guard<std::mutex> lock(mutex_);
    nativeWindow_ = window;
    surfaceWidth_ = static_cast<int>(w);
    surfaceHeight_ = static_cast<int>(h);
    hasSurface_ = true;
    surfaceCreatedPending_ = true;
    surfaceDestroyedPending_ = false;
    ++viewportChangeCount_;
    startThreadIfNeeded();
    cv_.notify_all();
    OH_LOG_INFO(LOG_APP, "SurfaceCreated %dx%d", surfaceWidth_, surfaceHeight_);
}

void PianoRenderer::onSurfaceChanged(OH_NativeXComponent* component, void* window) {
    uint64_t w = 0, h = 0;
    OH_NativeXComponent_GetXComponentSize(component, window, &w, &h);
    std::lock_guard<std::mutex> lock(mutex_);
    if (window) nativeWindow_ = window;
    surfaceWidth_ = static_cast<int>(w);
    surfaceHeight_ = static_cast<int>(h);
    surfaceSizeChanged_ = true;
    ++viewportChangeCount_;
    cv_.notify_all();
}

void PianoRenderer::onSurfaceDestroyed(OH_NativeXComponent* /*component*/, void* /*window*/) {
    cancelAllKeyTouches();
    std::unique_lock<std::mutex> lock(mutex_);
    hasSurface_ = false;
    nativeWindow_ = nullptr;
    surfaceDestroyedPending_ = true;
    surfaceCreatedPending_ = false;
    cv_.notify_all();
    // Wait briefly for render thread to release EGLSurface before returning to ArkUI
    cv_.wait_for(lock, std::chrono::milliseconds(500), [this]() {
        return !surfaceDestroyedPending_ || !threadRunning_;
    });
    OH_LOG_INFO(LOG_APP, "SurfaceDestroyed completed");
}

void PianoRenderer::renderThreadMain() {
    auto lastTime = std::chrono::steady_clock::now();

    while (true) {
        void* windowToInit = nullptr;
        bool needInit = false;
        bool needDestroy = false;
        bool shouldExit = false;
        bool active = false;

        {
            std::unique_lock<std::mutex> lock(mutex_);
            cv_.wait(lock, [this]() {
                return exitRequested_ || surfaceCreatedPending_ || surfaceDestroyedPending_ ||
                       (hasSurface_ && renderActive_);
            });

            if (exitRequested_) {
                shouldExit = true;
                needDestroy = (eglDisplay_ != EGL_NO_DISPLAY);
            } else if (surfaceDestroyedPending_) {
                needDestroy = true;
            } else if (surfaceCreatedPending_) {
                needInit = true;
                windowToInit = nativeWindow_;
                surfaceCreatedPending_ = false;
            }
            active = hasSurface_ && renderActive_ && !exitRequested_;
            if (surfaceSizeChanged_) {
                surfaceSizeChanged_ = false;
            }
        }

        if (needDestroy) {
            destroyGLResources();
            destroyEGL();
            {
                std::lock_guard<std::mutex> lock(mutex_);
                surfaceDestroyedPending_ = false;
            }
            cv_.notify_all();
        }
        if (shouldExit) break;

        if (needInit && windowToInit) {
            destroyGLResources();
            destroyEGL();
            if (initEGL(windowToInit)) {
                initGLResources();
            }
            lastTime = std::chrono::steady_clock::now();
            continue;
        }

        if (!active || eglDisplay_ == EGL_NO_DISPLAY || eglSurface_ == EGL_NO_SURFACE || !glReady_) {
            continue;
        }

        // Check for GLB reload request — skip if surface not ready yet
        {
            bool reload = false;
            HandRigData nextL, nextR;
            {
                std::lock_guard<std::mutex> lock(resourceMutex_);
                if (rigsReloadPending_) {
                    nextL = std::move(pendingLeftRig_);
                    nextR = std::move(pendingRightRig_);
                    reload = true;
                    rigsReloadPending_ = false;
                }
            }
            if (reload) {
                leftRig_ = std::move(nextL);
                rightRig_ = std::move(nextR);
                hands_.configure(leftRig_, rightRig_);
                auto uploadHand = [](const HandRigData& rig, GLMesh& dst) {
                    if (dst.vao) glDeleteVertexArrays(1, &dst.vao);
                    if (dst.vbo) glDeleteBuffers(1, &dst.vbo);
                    if (dst.ebo) glDeleteBuffers(1, &dst.ebo);
                    dst = {};
                    if (rig.vertices.empty() || rig.indices.empty()) return;
                    glGenVertexArrays(1, &dst.vao);
                    glGenBuffers(1, &dst.vbo);
                    glGenBuffers(1, &dst.ebo);
                    glBindVertexArray(dst.vao);
                    glBindBuffer(GL_ARRAY_BUFFER, dst.vbo);
                    glBufferData(GL_ARRAY_BUFFER, rig.vertices.size() * sizeof(SkinnedVertex),
                        rig.vertices.data(), GL_STATIC_DRAW);
                    glBindBuffer(GL_ELEMENT_ARRAY_BUFFER, dst.ebo);
                    glBufferData(GL_ELEMENT_ARRAY_BUFFER, rig.indices.size() * sizeof(uint16_t),
                        rig.indices.data(), GL_STATIC_DRAW);
                    glEnableVertexAttribArray(0);
                    glVertexAttribPointer(0, 3, GL_FLOAT, GL_FALSE, sizeof(SkinnedVertex), (void*)0);
                    glEnableVertexAttribArray(1);
                    glVertexAttribPointer(1, 3, GL_FLOAT, GL_FALSE, sizeof(SkinnedVertex), (void*)(3 * sizeof(float)));
                    glEnableVertexAttribArray(2);
                    glVertexAttribPointer(2, 2, GL_FLOAT, GL_FALSE, sizeof(SkinnedVertex), (void*)(6 * sizeof(float)));
                    glEnableVertexAttribArray(3);
                    glVertexAttribPointer(3, 4, GL_UNSIGNED_SHORT, GL_FALSE, sizeof(SkinnedVertex), (void*)(8 * sizeof(float)));
                    glEnableVertexAttribArray(4);
                    glVertexAttribPointer(4, 4, GL_FLOAT, GL_FALSE, sizeof(SkinnedVertex), (void*)(8 * sizeof(float) + 4 * sizeof(uint16_t)));
                    glBindVertexArray(0);
                    dst.indexCount = static_cast<GLsizei>(rig.indices.size());
                };
                uploadHand(leftRig_, leftHandGL_);
                uploadHand(rightRig_, rightHandGL_);
            }
        }

        applyPendingAtlases();

        auto now = std::chrono::steady_clock::now();
        float dt = std::chrono::duration<float>(now - lastTime).count();
        lastTime = now;
        dt = Clamp(dt, 0.001f, 0.05f);

        renderFrame(dt);
        if (!eglSwapBuffers(eglDisplay_, eglSurface_)) {
            EGLint err = eglGetError();
            OH_LOG_WARN(LOG_APP, "eglSwapBuffers failed: 0x%x", err);
            if (err == EGL_BAD_SURFACE || err == EGL_CONTEXT_LOST || err == EGL_BAD_CONTEXT) {
                destroyGLResources();
                destroyEGL();
                std::lock_guard<std::mutex> lock(mutex_);
                if (hasSurface_ && nativeWindow_) {
                    surfaceCreatedPending_ = true;
                }
            }
        }

        // FPS reporting (~2Hz)
        double nowSec = std::chrono::duration<double>(now.time_since_epoch()).count();
        if (fpsWindowStart_ == 0.0) {
            fpsWindowStart_ = nowSec;
            fpsFrames_ = 0;
        }
        ++fpsFrames_;
        if (nowSec - fpsWindowStart_ >= 0.5) {
            int fps = static_cast<int>(std::llround(fpsFrames_ / (nowSec - fpsWindowStart_)));
            fpsWindowStart_ = nowSec;
            fpsFrames_ = 0;
            if (fps != lastFpsReported_) {
                lastFpsReported_ = fps;
                StageEvent ev;
                ev.type = StageEventType::Fps;
                ev.fps = fps;
                emitEvent(ev);
            }
        }

        // Cap softly near 60-120fps on platforms without vsync throttle (e.g. emulator)
        auto elapsedMs = std::chrono::duration_cast<std::chrono::milliseconds>(
            std::chrono::steady_clock::now() - now).count();
        if (elapsedMs < 8) {
            std::this_thread::sleep_for(std::chrono::milliseconds(8 - elapsedMs));
        }
    }

    std::lock_guard<std::mutex> lock(mutex_);
    threadRunning_ = false;
    cv_.notify_all();
}

bool PianoRenderer::initEGL(void* window) {
    eglDisplay_ = eglGetDisplay(EGL_DEFAULT_DISPLAY);
    if (eglDisplay_ == EGL_NO_DISPLAY) return false;
    EGLint major = 0, minor = 0;
    if (!eglInitialize(eglDisplay_, &major, &minor)) return false;

    const EGLint tiers[4][19] = {
        {
            EGL_RENDERABLE_TYPE, EGL_OPENGL_ES3_BIT,
            EGL_SURFACE_TYPE, EGL_WINDOW_BIT,
            EGL_RED_SIZE, 8, EGL_GREEN_SIZE, 8, EGL_BLUE_SIZE, 8, EGL_ALPHA_SIZE, 8,
            EGL_DEPTH_SIZE, 24,
            EGL_SAMPLE_BUFFERS, 1, EGL_SAMPLES, 4,
            EGL_NONE
        },
        {
            EGL_RENDERABLE_TYPE, EGL_OPENGL_ES3_BIT,
            EGL_SURFACE_TYPE, EGL_WINDOW_BIT,
            EGL_RED_SIZE, 8, EGL_GREEN_SIZE, 8, EGL_BLUE_SIZE, 8, EGL_ALPHA_SIZE, 8,
            EGL_DEPTH_SIZE, 24,
            EGL_SAMPLE_BUFFERS, 1, EGL_SAMPLES, 2,
            EGL_NONE
        },
        {
            EGL_RENDERABLE_TYPE, EGL_OPENGL_ES3_BIT,
            EGL_SURFACE_TYPE, EGL_WINDOW_BIT,
            EGL_RED_SIZE, 8, EGL_GREEN_SIZE, 8, EGL_BLUE_SIZE, 8, EGL_ALPHA_SIZE, 8,
            EGL_DEPTH_SIZE, 24,
            EGL_NONE, EGL_NONE, EGL_NONE, EGL_NONE, EGL_NONE
        },
        {
            EGL_RENDERABLE_TYPE, EGL_OPENGL_ES3_BIT,
            EGL_SURFACE_TYPE, EGL_WINDOW_BIT,
            EGL_RED_SIZE, 8, EGL_GREEN_SIZE, 8, EGL_BLUE_SIZE, 8, EGL_ALPHA_SIZE, 8,
            EGL_DEPTH_SIZE, 16,
            EGL_NONE, EGL_NONE, EGL_NONE, EGL_NONE, EGL_NONE
        }
    };
    EGLint numConfigs = 0;
    bool chosen = false;
    for (int i = 0; i < 4; ++i) {
        if (eglChooseConfig(eglDisplay_, tiers[i], &eglConfig_, 1, &numConfigs) && numConfigs >= 1) {
            chosen = true;
            break;
        }
    }
    if (!chosen) {
        OH_LOG_ERROR(LOG_APP, "eglChooseConfig failed");
        return false;
    }

    EGLint cfgSamples = 0, cfgSampleBufs = 0, cfgDepth = 0;
    eglGetConfigAttrib(eglDisplay_, eglConfig_, EGL_SAMPLES, &cfgSamples);
    eglGetConfigAttrib(eglDisplay_, eglConfig_, EGL_SAMPLE_BUFFERS, &cfgSampleBufs);
    eglGetConfigAttrib(eglDisplay_, eglConfig_, EGL_DEPTH_SIZE, &cfgDepth);
    OH_LOG_INFO(LOG_APP, "EGL config selected: sampleBuffers=%{public}d samples=%{public}d depth=%{public}d",
                cfgSampleBufs, cfgSamples, cfgDepth);

    const EGLint ctxAttribs[] = { EGL_CONTEXT_CLIENT_VERSION, 3, EGL_NONE };
    eglContext_ = eglCreateContext(eglDisplay_, eglConfig_, EGL_NO_CONTEXT, ctxAttribs);
    if (eglContext_ == EGL_NO_CONTEXT) {
        OH_LOG_ERROR(LOG_APP, "eglCreateContext failed: 0x%x", eglGetError());
        return false;
    }

    int initW = 0, initH = 0;
    {
        std::lock_guard<std::mutex> lock(mutex_);
        initW = surfaceWidth_;
        initH = surfaceHeight_;
    }
    if (initW > 0 && initH > 0) {
        OH_NativeWindow_NativeWindowHandleOpt(
            static_cast<OHNativeWindow*>(window), SET_BUFFER_GEOMETRY, initW, initH);
    }

    eglSurface_ = eglCreateWindowSurface(
        eglDisplay_, eglConfig_, reinterpret_cast<EGLNativeWindowType>(window), nullptr);
    if (eglSurface_ == EGL_NO_SURFACE) {
        OH_LOG_ERROR(LOG_APP, "eglCreateWindowSurface failed: 0x%x", eglGetError());
        destroyEGL();
        return false;
    }

    if (!eglMakeCurrent(eglDisplay_, eglSurface_, eglSurface_, eglContext_)) {
        OH_LOG_ERROR(LOG_APP, "eglMakeCurrent failed: 0x%x", eglGetError());
        destroyEGL();
        return false;
    }

    eglSwapInterval(eglDisplay_, 1);
    defaultFbSamples_ = -1;
    return true;
}

bool PianoRenderer::recreateWindowSurface(void* window, int targetW, int targetH) {
    if (!window || eglDisplay_ == EGL_NO_DISPLAY || eglContext_ == EGL_NO_CONTEXT || !eglConfig_) {
        return false;
    }
    destroyMsaaFbo();
    if (targetW > 0 && targetH > 0) {
        OH_NativeWindow_NativeWindowHandleOpt(
            static_cast<OHNativeWindow*>(window), SET_BUFFER_GEOMETRY, targetW, targetH);
    }
    eglMakeCurrent(eglDisplay_, EGL_NO_SURFACE, EGL_NO_SURFACE, EGL_NO_CONTEXT);
    if (eglSurface_ != EGL_NO_SURFACE) {
        eglDestroySurface(eglDisplay_, eglSurface_);
        eglSurface_ = EGL_NO_SURFACE;
    }
    eglSurface_ = eglCreateWindowSurface(
        eglDisplay_, eglConfig_, reinterpret_cast<EGLNativeWindowType>(window), nullptr);
    if (eglSurface_ == EGL_NO_SURFACE) {
        OH_LOG_ERROR(LOG_APP, "recreateWindowSurface failed: 0x%x", eglGetError());
        return false;
    }
    if (!eglMakeCurrent(eglDisplay_, eglSurface_, eglSurface_, eglContext_)) {
        OH_LOG_ERROR(LOG_APP, "recreateWindowSurface eglMakeCurrent failed: 0x%x", eglGetError());
        return false;
    }
    eglSwapInterval(eglDisplay_, 1);
    defaultFbSamples_ = -1;
    return true;
}

void PianoRenderer::destroyMsaaFbo() {
    if (msaaFbo_) {
        glDeleteFramebuffers(1, &msaaFbo_);
        msaaFbo_ = 0;
    }
    if (msaaColorRb_) {
        glDeleteRenderbuffers(1, &msaaColorRb_);
        msaaColorRb_ = 0;
    }
    if (msaaDepthRb_) {
        glDeleteRenderbuffers(1, &msaaDepthRb_);
        msaaDepthRb_ = 0;
    }
    msaaW_ = 0;
    msaaH_ = 0;
    msaaSamples_ = 0;
}

bool PianoRenderer::ensureMsaaFbo(int w, int h) {
    if (w <= 0 || h <= 0) return false;
    if (defaultFbSamples_ < 0) {
        GLint fbSamples = 0;
        glBindFramebuffer(GL_FRAMEBUFFER, 0);
        glGetIntegerv(GL_SAMPLES, &fbSamples);
        defaultFbSamples_ = static_cast<int>(fbSamples);
    }
    if (defaultFbSamples_ >= 2) return false;
    if (msaaFbo_ && msaaW_ == w && msaaH_ == h) return true;

    destroyMsaaFbo();
    GLint maxSamples = 0;
    glGetIntegerv(GL_MAX_SAMPLES, &maxSamples);
    int samples = std::min(4, static_cast<int>(maxSamples));
    if (samples < 2) return false;

    GLuint fbo = 0, colorRb = 0, depthRb = 0;
    glGenFramebuffers(1, &fbo);
    glGenRenderbuffers(1, &colorRb);
    glGenRenderbuffers(1, &depthRb);
    if (!fbo || !colorRb || !depthRb) {
        if (fbo) glDeleteFramebuffers(1, &fbo);
        if (colorRb) glDeleteRenderbuffers(1, &colorRb);
        if (depthRb) glDeleteRenderbuffers(1, &depthRb);
        return false;
    }

    while (glGetError() != 0) {}
    glBindRenderbuffer(GL_RENDERBUFFER, colorRb);
    glRenderbufferStorageMultisample(GL_RENDERBUFFER, samples, GL_RGBA8, w, h);
    if (glGetError() != 0) {
        glDeleteFramebuffers(1, &fbo);
        glDeleteRenderbuffers(1, &colorRb);
        glDeleteRenderbuffers(1, &depthRb);
        return false;
    }

    glBindRenderbuffer(GL_RENDERBUFFER, depthRb);
    glRenderbufferStorageMultisample(GL_RENDERBUFFER, samples, GL_DEPTH_COMPONENT24, w, h);
    if (glGetError() != 0) {
        glRenderbufferStorageMultisample(GL_RENDERBUFFER, samples, GL_DEPTH_COMPONENT16, w, h);
    }
    glBindRenderbuffer(GL_RENDERBUFFER, 0);

    glBindFramebuffer(GL_FRAMEBUFFER, fbo);
    glFramebufferRenderbuffer(GL_FRAMEBUFFER, GL_COLOR_ATTACHMENT0, GL_RENDERBUFFER, colorRb);
    glFramebufferRenderbuffer(GL_FRAMEBUFFER, GL_DEPTH_ATTACHMENT, GL_RENDERBUFFER, depthRb);
    GLenum status = glCheckFramebufferStatus(GL_FRAMEBUFFER);
    glBindFramebuffer(GL_FRAMEBUFFER, 0);
    if (status != GL_FRAMEBUFFER_COMPLETE) {
        glDeleteFramebuffers(1, &fbo);
        glDeleteRenderbuffers(1, &colorRb);
        glDeleteRenderbuffers(1, &depthRb);
        OH_LOG_WARN(LOG_APP, "Offscreen MSAA FBO incomplete: 0x%x (%dx%d %dx)", status, w, h, samples);
        return false;
    }

    msaaFbo_ = fbo;
    msaaColorRb_ = colorRb;
    msaaDepthRb_ = depthRb;
    msaaW_ = w;
    msaaH_ = h;
    msaaSamples_ = samples;
    OH_LOG_INFO(LOG_APP, "Offscreen MSAA FBO ready: %{public}dx%{public}d %{public}dx", w, h, samples);
    return true;
}

void PianoRenderer::destroyEGL() {
    if (eglDisplay_ != EGL_NO_DISPLAY) {
        eglMakeCurrent(eglDisplay_, EGL_NO_SURFACE, EGL_NO_SURFACE, EGL_NO_CONTEXT);
        if (eglSurface_ != EGL_NO_SURFACE) {
            eglDestroySurface(eglDisplay_, eglSurface_);
            eglSurface_ = EGL_NO_SURFACE;
        }
        if (eglContext_ != EGL_NO_CONTEXT) {
            eglDestroyContext(eglDisplay_, eglContext_);
            eglContext_ = EGL_NO_CONTEXT;
        }
        eglTerminate(eglDisplay_);
        eglDisplay_ = EGL_NO_DISPLAY;
    }
    glReady_ = false;
}

GLuint PianoRenderer::compileShader(GLenum type, const char* src) {
    GLuint s = glCreateShader(type);
    glShaderSource(s, 1, &src, nullptr);
    glCompileShader(s);
    GLint ok = 0;
    glGetShaderiv(s, GL_COMPILE_STATUS, &ok);
    if (!ok) {
        char log[512];
        glGetShaderInfoLog(s, sizeof(log), nullptr, log);
        OH_LOG_ERROR(LOG_APP, "Shader compile failed: %{public}s", log);
        glDeleteShader(s);
        return 0;
    }
    return s;
}

GLuint PianoRenderer::linkProgram(const char* vs, const char* fs) {
    GLuint v = compileShader(GL_VERTEX_SHADER, vs);
    GLuint f = compileShader(GL_FRAGMENT_SHADER, fs);
    if (!v || !f) {
        if (v) glDeleteShader(v);
        if (f) glDeleteShader(f);
        return 0;
    }
    GLuint p = glCreateProgram();
    glAttachShader(p, v);
    glAttachShader(p, f);
    glLinkProgram(p);
    GLint ok = 0;
    glGetProgramiv(p, GL_LINK_STATUS, &ok);
    glDeleteShader(v);
    glDeleteShader(f);
    if (!ok) {
        char log[512];
        glGetProgramInfoLog(p, sizeof(log), nullptr, log);
        OH_LOG_ERROR(LOG_APP, "Program link failed: %{public}s", log);
        glDeleteProgram(p);
        return 0;
    }
    return p;
}

GLuint PianoRenderer::createTextureRGBA(int w, int h, const uint8_t* rgba, bool clampToEdge, bool generateMipmaps) {
    GLuint tex = 0;
    glGenTextures(1, &tex);
    glBindTexture(GL_TEXTURE_2D, tex);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, generateMipmaps ? GL_LINEAR_MIPMAP_LINEAR : GL_LINEAR);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, GL_LINEAR);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_S, clampToEdge ? GL_CLAMP_TO_EDGE : GL_REPEAT);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_WRAP_T, clampToEdge ? GL_CLAMP_TO_EDGE : GL_REPEAT);
    glTexImage2D(GL_TEXTURE_2D, 0, GL_RGBA, w, h, 0, GL_RGBA, GL_UNSIGNED_BYTE, rgba);
    if (generateMipmaps) {
        glGenerateMipmap(GL_TEXTURE_2D);
    }
    return tex;
}

void PianoRenderer::updateTextureRGBA(GLuint tex, int w, int h, const uint8_t* rgba, bool generateMipmaps) {
    if (!tex) return;
    glBindTexture(GL_TEXTURE_2D, tex);
    glTexImage2D(GL_TEXTURE_2D, 0, GL_RGBA, w, h, 0, GL_RGBA, GL_UNSIGNED_BYTE, rgba);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, generateMipmaps ? GL_LINEAR_MIPMAP_LINEAR : GL_LINEAR);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, GL_LINEAR);
    if (generateMipmaps) {
        glGenerateMipmap(GL_TEXTURE_2D);
    }
}

bool PianoRenderer::initGLResources() {
    litProg_ = linkProgram(kLitVS, kLitFS);
    floorProg_ = linkProgram(kFloorVS, kFloorFS);
    barProg_ = linkProgram(kBarVS, kBarFS);
    handProg_ = linkProgram(kHandVS, kHandFS);
    texProg_ = linkProgram(kTexVS, kTexFS);
    if (!litProg_ || !floorProg_ || !barProg_ || !handProg_ || !texProg_) {
        OH_LOG_ERROR(LOG_APP, "One or more GLES 3.0 shader programs failed to link");
        return false;
    }

    auto uploadLitStatic = [](const MeshDataLit& m, GLMesh& dst) {
        glGenVertexArrays(1, &dst.vao);
        glGenBuffers(1, &dst.vbo);
        glGenBuffers(1, &dst.ebo);
        glBindVertexArray(dst.vao);
        glBindBuffer(GL_ARRAY_BUFFER, dst.vbo);
        glBufferData(GL_ARRAY_BUFFER, m.vertices.size() * sizeof(LitVertex), m.vertices.data(), GL_STATIC_DRAW);
        glBindBuffer(GL_ELEMENT_ARRAY_BUFFER, dst.ebo);
        glBufferData(GL_ELEMENT_ARRAY_BUFFER, m.indices.size() * sizeof(uint32_t), m.indices.data(), GL_STATIC_DRAW);
        glEnableVertexAttribArray(0);
        glVertexAttribPointer(0, 3, GL_FLOAT, GL_FALSE, sizeof(LitVertex), (void*)0);
        glEnableVertexAttribArray(1);
        glVertexAttribPointer(1, 3, GL_FLOAT, GL_FALSE, sizeof(LitVertex), (void*)(3 * sizeof(float)));
        glEnableVertexAttribArray(2);
        glVertexAttribPointer(2, 3, GL_FLOAT, GL_FALSE, sizeof(LitVertex), (void*)(6 * sizeof(float)));
        glEnableVertexAttribArray(3);
        glVertexAttribPointer(3, 1, GL_FLOAT, GL_FALSE, sizeof(LitVertex), (void*)(9 * sizeof(float)));
        glBindVertexArray(0);
        dst.indexCount = static_cast<GLsizei>(m.indices.size());
    };

    uploadLitStatic(piano_.keybedMesh(), keybedGL_);
    uploadLitStatic(piano_.ebonyCabinetMesh(), ebonyGL_);
    uploadLitStatic(piano_.goldTrimMesh(), goldGL_);
    uploadLitStatic(piano_.crimsonFeltMesh(), feltGL_);
    uploadLitStatic(piano_.damperBrassMesh(), damperGL_);

    auto uploadLitDynamic = [](const std::vector<LitVertex>& v, const std::vector<uint32_t>& idx, GLMesh& dst) {
        glGenVertexArrays(1, &dst.vao);
        glGenBuffers(1, &dst.vbo);
        glGenBuffers(1, &dst.ebo);
        glBindVertexArray(dst.vao);
        glBindBuffer(GL_ARRAY_BUFFER, dst.vbo);
        glBufferData(GL_ARRAY_BUFFER, v.size() * sizeof(LitVertex), v.data(), GL_DYNAMIC_DRAW);
        glBindBuffer(GL_ELEMENT_ARRAY_BUFFER, dst.ebo);
        glBufferData(GL_ELEMENT_ARRAY_BUFFER, idx.size() * sizeof(uint32_t), idx.data(), GL_STATIC_DRAW);
        glEnableVertexAttribArray(0);
        glVertexAttribPointer(0, 3, GL_FLOAT, GL_FALSE, sizeof(LitVertex), (void*)0);
        glEnableVertexAttribArray(1);
        glVertexAttribPointer(1, 3, GL_FLOAT, GL_FALSE, sizeof(LitVertex), (void*)(3 * sizeof(float)));
        glEnableVertexAttribArray(2);
        glVertexAttribPointer(2, 3, GL_FLOAT, GL_FALSE, sizeof(LitVertex), (void*)(6 * sizeof(float)));
        glEnableVertexAttribArray(3);
        glVertexAttribPointer(3, 1, GL_FLOAT, GL_FALSE, sizeof(LitVertex), (void*)(9 * sizeof(float)));
        glBindVertexArray(0);
        dst.indexCount = static_cast<GLsizei>(idx.size());
    };
    uploadLitDynamic(piano_.whiteKeyVertices(), piano_.whiteKeyIndices(), whiteKeysGL_);
    uploadLitDynamic(piano_.blackKeyVertices(), piano_.blackKeyIndices(), blackKeysGL_);

    // Concert floor plane
    const float floorVerts[] = {
        -32.0f, -0.59f,  17.5f,
         32.0f, -0.59f,  17.5f,
         32.0f, -0.59f, -24.5f,
        -32.0f, -0.59f, -24.5f,
    };
    const uint32_t floorIdxs[] = { 0, 1, 2, 0, 2, 3 };
    glGenVertexArrays(1, &floorGL_.vao);
    glGenBuffers(1, &floorGL_.vbo);
    glGenBuffers(1, &floorGL_.ebo);
    glBindVertexArray(floorGL_.vao);
    glBindBuffer(GL_ARRAY_BUFFER, floorGL_.vbo);
    glBufferData(GL_ARRAY_BUFFER, sizeof(floorVerts), floorVerts, GL_STATIC_DRAW);
    glBindBuffer(GL_ELEMENT_ARRAY_BUFFER, floorGL_.ebo);
    glBufferData(GL_ELEMENT_ARRAY_BUFFER, sizeof(floorIdxs), floorIdxs, GL_STATIC_DRAW);
    glEnableVertexAttribArray(0);
    glVertexAttribPointer(0, 3, GL_FLOAT, GL_FALSE, 3 * sizeof(float), (void*)0);
    glBindVertexArray(0);
    floorGL_.indexCount = 6;

    // Hands VAOs
    auto uploadHand = [](const HandRigData& rig, GLMesh& dst) {
        glGenVertexArrays(1, &dst.vao);
        glGenBuffers(1, &dst.vbo);
        glGenBuffers(1, &dst.ebo);
        glBindVertexArray(dst.vao);
        glBindBuffer(GL_ARRAY_BUFFER, dst.vbo);
        glBufferData(GL_ARRAY_BUFFER, rig.vertices.size() * sizeof(SkinnedVertex),
            rig.vertices.data(), GL_STATIC_DRAW);
        glBindBuffer(GL_ELEMENT_ARRAY_BUFFER, dst.ebo);
        glBufferData(GL_ELEMENT_ARRAY_BUFFER, rig.indices.size() * sizeof(uint16_t),
            rig.indices.data(), GL_STATIC_DRAW);
        glEnableVertexAttribArray(0);
        glVertexAttribPointer(0, 3, GL_FLOAT, GL_FALSE, sizeof(SkinnedVertex), (void*)0);
        glEnableVertexAttribArray(1);
        glVertexAttribPointer(1, 3, GL_FLOAT, GL_FALSE, sizeof(SkinnedVertex), (void*)(3 * sizeof(float)));
        glEnableVertexAttribArray(2);
        glVertexAttribPointer(2, 2, GL_FLOAT, GL_FALSE, sizeof(SkinnedVertex), (void*)(6 * sizeof(float)));
        glEnableVertexAttribArray(3);
        glVertexAttribPointer(3, 4, GL_UNSIGNED_SHORT, GL_FALSE, sizeof(SkinnedVertex), (void*)(8 * sizeof(float)));
        glEnableVertexAttribArray(4);
        glVertexAttribPointer(4, 4, GL_FLOAT, GL_FALSE, sizeof(SkinnedVertex), (void*)(8 * sizeof(float) + 4 * sizeof(uint16_t)));
        glBindVertexArray(0);
        dst.indexCount = static_cast<GLsizei>(rig.indices.size());
    };
    uploadHand(leftRig_, leftHandGL_);
    uploadHand(rightRig_, rightHandGL_);

    // Dynamic textured quad VAO
    glGenVertexArrays(1, &dynVao_);
    glGenBuffers(1, &dynVbo_);
    glGenBuffers(1, &dynEbo_);
    glBindVertexArray(dynVao_);
    glBindBuffer(GL_ARRAY_BUFFER, dynVbo_);
    glBindBuffer(GL_ELEMENT_ARRAY_BUFFER, dynEbo_);
    glEnableVertexAttribArray(0);
    glVertexAttribPointer(0, 3, GL_FLOAT, GL_FALSE, sizeof(TexturedVertex), (void*)0);
    glEnableVertexAttribArray(1);
    glVertexAttribPointer(1, 2, GL_FLOAT, GL_FALSE, sizeof(TexturedVertex), (void*)(3 * sizeof(float)));
    glEnableVertexAttribArray(2);
    glVertexAttribPointer(2, 4, GL_FLOAT, GL_FALSE, sizeof(TexturedVertex), (void*)(5 * sizeof(float)));
    glBindVertexArray(0);

    // Dynamic waterfall bar VAO (12 floats per vertex)
    glGenVertexArrays(1, &barVao_);
    glGenBuffers(1, &barVbo_);
    glGenBuffers(1, &barEbo_);
    glBindVertexArray(barVao_);
    glBindBuffer(GL_ARRAY_BUFFER, barVbo_);
    glBindBuffer(GL_ELEMENT_ARRAY_BUFFER, barEbo_);
    const GLsizei barStride = 12 * sizeof(float);
    glEnableVertexAttribArray(0);
    glVertexAttribPointer(0, 3, GL_FLOAT, GL_FALSE, barStride, (void*)0);
    glEnableVertexAttribArray(1);
    glVertexAttribPointer(1, 3, GL_FLOAT, GL_FALSE, barStride, (void*)(3 * sizeof(float)));
    glEnableVertexAttribArray(2);
    glVertexAttribPointer(2, 4, GL_FLOAT, GL_FALSE, barStride, (void*)(6 * sizeof(float)));
    glEnableVertexAttribArray(3);
    glVertexAttribPointer(3, 2, GL_FLOAT, GL_FALSE, barStride, (void*)(10 * sizeof(float)));
    glBindVertexArray(0);

    // Built-in bitmap fallback textures (zero FreeType dependency!)
    const uint8_t whitePx[4] = {255, 255, 255, 255};
    texWhitePixel_ = createTextureRGBA(1, 1, whitePx);

    std::vector<uint8_t> tmp;
    PianoGeometry::BuildNameplateRGBA(512, 96, tmp);
    texNameplate_ = createTextureRGBA(512, 96, tmp.data(), true, true);

    PianoGeometry::BuildKeyLabelAtlasRGBA(false, 8, 64, tmp);
    texKeyLabelsNote_ = createTextureRGBA(512, 512, tmp.data(), true, true);

    PianoGeometry::BuildKeyLabelAtlasRGBA(true, 8, 64, tmp);
    texKeyLabelsSolfege_ = createTextureRGBA(512, 512, tmp.data(), true, true);

    PianoGeometry::BuildFingerBadgeAtlasRGBA(5, 4, 64, tmp);
    texFingerBadges_ = createTextureRGBA(320, 256, tmp.data(), true, true);

    PianoGeometry::BuildDynamicBadgeAtlasRGBA(NoteBadgeMode::Note, 0, false, 16, 12, 48, 32, tmp);
    texDynamicBadges_ = createTextureRGBA(16 * 48, 12 * 32, tmp.data(), true, true);
    lastDynamicBadgeMode_ = NoteBadgeMode::Note;
    lastDynamicRootPc_ = 0;
    lastDynamicPreferFlats_ = false;
    lastSolfegeLabelRootPc_ = 0;
    lastSolfegeLabelPreferFlats_ = false;
    customSolfegeAtlasUploaded_ = false;

    PianoGeometry::BuildRippleRGBA(128, tmp);
    texRipple_ = createTextureRGBA(128, 128, tmp.data());

    PianoGeometry::BuildSparkRGBA(128, tmp);
    texSpark_ = createTextureRGBA(128, 128, tmp.data());

    PianoGeometry::BuildBackdropRGBA(true, 256, 256, tmp);
    texBackdropDark_ = createTextureRGBA(256, 256, tmp.data());

    PianoGeometry::BuildBackdropRGBA(false, 256, 256, tmp);
    texBackdropLight_ = createTextureRGBA(256, 256, tmp.data());

    glEnable(GL_DEPTH_TEST);
    glDepthFunc(GL_LEQUAL);
    glEnable(GL_CULL_FACE);
    glCullFace(GL_BACK);
    glReady_ = true;
    return true;
}

void PianoRenderer::destroyGLResources() {
    if (eglDisplay_ == EGL_NO_DISPLAY || eglContext_ == EGL_NO_CONTEXT) return;
    destroyMsaaFbo();
    auto delMesh = [](GLMesh& m) {
        if (m.vao) glDeleteVertexArrays(1, &m.vao);
        if (m.vbo) glDeleteBuffers(1, &m.vbo);
        if (m.ebo) glDeleteBuffers(1, &m.ebo);
        m = {};
    };
    delMesh(keybedGL_);
    delMesh(ebonyGL_);
    delMesh(goldGL_);
    delMesh(feltGL_);
    delMesh(damperGL_);
    delMesh(whiteKeysGL_);
    delMesh(blackKeysGL_);
    delMesh(leftHandGL_);
    delMesh(rightHandGL_);
    delMesh(floorGL_);

    if (dynVao_) glDeleteVertexArrays(1, &dynVao_);
    if (dynVbo_) glDeleteBuffers(1, &dynVbo_);
    if (dynEbo_) glDeleteBuffers(1, &dynEbo_);
    dynVao_ = dynVbo_ = dynEbo_ = 0;

    if (barVao_) glDeleteVertexArrays(1, &barVao_);
    if (barVbo_) glDeleteBuffers(1, &barVbo_);
    if (barEbo_) glDeleteBuffers(1, &barEbo_);
    barVao_ = barVbo_ = barEbo_ = 0;

    GLuint texs[] = {
        texWhitePixel_, texNameplate_, texKeyLabelsNote_, texKeyLabelsSolfege_,
        texFingerBadges_, texDynamicBadges_, texRipple_, texSpark_, texBackdropDark_, texBackdropLight_
    };
    for (GLuint t : texs) {
        if (t) glDeleteTextures(1, &t);
    }
    texWhitePixel_ = texNameplate_ = texKeyLabelsNote_ = texKeyLabelsSolfege_ = 0;
    texFingerBadges_ = texDynamicBadges_ = texRipple_ = texSpark_ = texBackdropDark_ = texBackdropLight_ = 0;

    if (litProg_) glDeleteProgram(litProg_);
    if (floorProg_) glDeleteProgram(floorProg_);
    if (barProg_) glDeleteProgram(barProg_);
    if (handProg_) glDeleteProgram(handProg_);
    if (texProg_) glDeleteProgram(texProg_);
    litProg_ = floorProg_ = barProg_ = handProg_ = texProg_ = 0;
    glReady_ = false;
}

void PianoRenderer::applyPendingAtlases() {
    std::vector<AtlasUpload> uploads;
    {
        std::lock_guard<std::mutex> lock(resourceMutex_);
        if (pendingAtlases_.empty()) return;
        uploads.swap(pendingAtlases_);
    }
    for (const auto& up : uploads) {
        if (up.kind == "keyLabelsNote") {
            updateTextureRGBA(texKeyLabelsNote_, up.width, up.height, up.pixels.data(), true);
        } else if (up.kind == "keyLabelsSolfege") {
            updateTextureRGBA(texKeyLabelsSolfege_, up.width, up.height, up.pixels.data(), true);
            customSolfegeAtlasUploaded_ = true;
            lastSolfegeLabelRootPc_ = 0;
            lastSolfegeLabelPreferFlats_ = false;
        } else if (up.kind == "nameplate") {
            updateTextureRGBA(texNameplate_, up.width, up.height, up.pixels.data(), true);
        } else if (up.kind == "fingerBadges") {
            updateTextureRGBA(texFingerBadges_, up.width, up.height, up.pixels.data(), true);
        }
    }
}

void PianoRenderer::renderFrame(float dt) {
    StageSettings settings;
    bool isDark = true;
    int reqW = 0, reqH = 0;
    void* winPtr = nullptr;
    {
        std::lock_guard<std::mutex> lock(mutex_);
        if (hasPendingSnapshot_) {
            activeSnapshot_ = std::move(pendingSnapshot_);
            hasPendingSnapshot_ = false;
        }
        settings = settings_;
        isDark = isDarkTheme_;
        reqW = surfaceWidth_;
        reqH = surfaceHeight_;
        winPtr = nativeWindow_;
    }

    EGLint surfW = 0, surfH = 0;
    eglQuerySurface(eglDisplay_, eglSurface_, EGL_WIDTH, &surfW);
    eglQuerySurface(eglDisplay_, eglSurface_, EGL_HEIGHT, &surfH);
    if (winPtr && reqW > 0 && reqH > 0 && (surfW != reqW || surfH != reqH)) {
        OH_NativeWindow_NativeWindowHandleOpt(
            static_cast<OHNativeWindow*>(winPtr), SET_BUFFER_GEOMETRY, reqW, reqH);
        eglQuerySurface(eglDisplay_, eglSurface_, EGL_WIDTH, &surfW);
        eglQuerySurface(eglDisplay_, eglSurface_, EGL_HEIGHT, &surfH);
        if (surfW != reqW || surfH != reqH) {
            if (recreateWindowSurface(winPtr, reqW, reqH)) {
                eglQuerySurface(eglDisplay_, eglSurface_, EGL_WIDTH, &surfW);
                eglQuerySurface(eglDisplay_, eglSurface_, EGL_HEIGHT, &surfH);
            } else {
                return;
            }
        }
    }
    if (surfW <= 0 || surfH <= 0) {
        surfW = std::max(1, reqW);
        surfH = std::max(1, reqH);
    }
    if (surfW != lastLoggedSurfW_ || surfH != lastLoggedSurfH_) {
        lastLoggedSurfW_ = surfW;
        lastLoggedSurfH_ = surfH;
        OH_LOG_INFO(LOG_APP, "Stage3D surface active=%{public}dx%{public}d req=%{public}dx%{public}d aspect=%{public}.3f",
                    surfW, surfH, reqW, reqH, static_cast<float>(surfW) / std::max(1, surfH));
    }

    bool useMsaaFbo = ensureMsaaFbo(surfW, surfH);
    glBindFramebuffer(GL_FRAMEBUFFER, useMsaaFbo ? msaaFbo_ : 0);
    glViewport(0, 0, surfW, surfH);
    if (isDark) {
        glClearColor(6.0f / 255.0f, 8.0f / 255.0f, 14.0f / 255.0f, 1.0f);
    } else {
        glClearColor(230.0f / 255.0f, 234.0f / 255.0f, 242.0f / 255.0f, 1.0f); // #E6EAF2 silver-slate studio (matches iOS)
    }
    glClear(GL_COLOR_BUFFER_BIT | GL_DEPTH_BUFFER_BIT);

    if (activeSnapshot_.isPlaying) {
        elapsedPlayTime_ += dt;
        pulsePhase_ += dt * 7.5f;
    }

    updateCamera(dt, activeSnapshot_, settings, surfW, surfH);
    float aspect = static_cast<float>(surfW) / static_cast<float>(std::max(1, surfH));
    projMatrix_ = Mat4::Perspective(currentVFovDeg_, aspect, 0.1f, 160.0f);
    viewMatrix_ = Mat4::LookAt(currentCamPos_, currentLookAt_, {0.0f, 1.0f, 0.0f});
    Mat4 vp = projMatrix_ * viewMatrix_;
    {
        std::lock_guard<std::mutex> lock(cameraMatrixMutex_);
        invViewProj_ = vp.Inverse();
    }

    // Update piano keys, ripples, damper rail & hands
    piano_.update(dt, activeSnapshot_, settings, isDark);
    hands_.update(dt, activeSnapshot_, settings, piano_);

    if (piano_.consumeWhiteKeysDirty()) {
        glBindBuffer(GL_ARRAY_BUFFER, whiteKeysGL_.vbo);
        glBufferSubData(GL_ARRAY_BUFFER, 0, piano_.whiteKeyVertices().size() * sizeof(LitVertex),
                        piano_.whiteKeyVertices().data());
    }
    if (piano_.consumeBlackKeysDirty()) {
        glBindBuffer(GL_ARRAY_BUFFER, blackKeysGL_.vbo);
        glBufferSubData(GL_ARRAY_BUFFER, 0, piano_.blackKeyVertices().size() * sizeof(LitVertex),
                        piano_.blackKeyVertices().data());
    }

    // 1. Concert hall floor
    glUseProgram(floorProg_);
    glUniformMatrix4fv(glGetUniformLocation(floorProg_, "uViewProj"), 1, GL_FALSE, vp.m.data());
    glUniform3f(glGetUniformLocation(floorProg_, "uCamPos"), currentCamPos_.x, currentCamPos_.y, currentCamPos_.z);
    Vec3 floorBase = isDark ? SrgbToLinear({0.036f, 0.048f, 0.082f}) : SrgbToLinear({0.863f, 0.886f, 0.925f}); // #DCE2EC
    Vec3 floorSpec = isDark ? SrgbToLinear({0.141f, 0.188f, 0.271f}) : SrgbToLinear({0.973f, 0.980f, 0.988f}); // #F8FAFC
    Vec3 fogCol = isDark ? SrgbToLinear({0.024f, 0.031f, 0.055f}) : SrgbToLinear({0.902f, 0.918f, 0.949f});    // #E6EAF2
    glUniform3f(glGetUniformLocation(floorProg_, "uFloorBase"), floorBase.x, floorBase.y, floorBase.z);
    glUniform3f(glGetUniformLocation(floorProg_, "uFloorSpec"), floorSpec.x, floorSpec.y, floorSpec.z);
    glUniform1f(glGetUniformLocation(floorProg_, "uShininess"), isDark ? 44.0f : 26.0f);
    glUniform3f(glGetUniformLocation(floorProg_, "uFogColor"), fogCol.x, fogCol.y, fogCol.z);
    float camDist = Length(currentCamPos_ - currentLookAt_);
    float fogStart = std::max(isDark ? 14.0f : 18.0f, camDist * 1.15f);
    float fogEnd = std::max(isDark ? 44.0f : 54.0f, camDist * 2.85f);
    glUniform1f(glGetUniformLocation(floorProg_, "uFogStart"), fogStart);
    glUniform1f(glGetUniformLocation(floorProg_, "uFogEnd"), fogEnd);
    glBindVertexArray(floorGL_.vao);
    glDrawElements(GL_TRIANGLES, floorGL_.indexCount, GL_UNSIGNED_INT, nullptr);

    // Refresh dynamic note/solfege/jianpu badge atlas & movable solfege key labels if key/mode changed
    refreshDynamicBadgeAtlasIfNeeded(activeSnapshot_, settings);

    // 2. Piano chassis (tabletop ebony cabinet, curved cheeks, gold trim, felt, damper bar)
    Vec3 ebonyCol = isDark ? SrgbToLinear({0.145f, 0.180f, 0.251f}) : SrgbToLinear({0.165f, 0.200f, 0.271f});
    Vec3 ebonySpec = SrgbToLinear({0.46f, 0.54f, 0.68f});
    Vec3 ebonyEm = isDark ? SrgbToLinear({0.043f, 0.063f, 0.114f}) : SrgbToLinear({0.071f, 0.094f, 0.149f});
    Vec3 innerCol = isDark ? SrgbToLinear({0.086f, 0.114f, 0.169f}) : SrgbToLinear({0.110f, 0.141f, 0.204f});
    Vec3 goldCol = SrgbToLinear({0.898f, 0.757f, 0.408f});
    Vec3 goldSpec = SrgbToLinear({1.0f, 0.961f, 0.800f});
    Vec3 goldEm = SrgbToLinear({0.361f, 0.259f, 0.071f});
    Vec3 feltCol = SrgbToLinear({0.561f, 0.094f, 0.141f});
    Vec3 feltEm = SrgbToLinear({0.231f, 0.031f, 0.055f});
    Vec3 brassCol = SrgbToLinear({0.902f, 0.745f, 0.388f});
    Vec3 brassSpec = SrgbToLinear({1.0f, 0.953f, 0.769f});
    Vec3 brassEm = SrgbToLinear({0.706f, 0.482f, 0.094f});

    drawLitMesh(keybedGL_.vao, keybedGL_.indexCount, Mat4::Identity(), innerCol, {0.1f, 0.1f, 0.1f}, 16.0f, {0,0,0}, 0.0f, false, isDark);
    drawLitMesh(ebonyGL_.vao, ebonyGL_.indexCount, Mat4::Identity(), ebonyCol, ebonySpec, isDark ? 38.0f : 32.0f, ebonyEm, isDark ? 0.14f : 0.30f, false, isDark);
    drawLitMesh(goldGL_.vao, goldGL_.indexCount, Mat4::Identity(), goldCol, goldSpec, 112.0f, goldEm, 0.46f, false, isDark);
    drawLitMesh(feltGL_.vao, feltGL_.indexCount, Mat4::Identity(), feltCol, {0.05f,0.05f,0.05f}, 8.0f, feltEm, 0.50f, false, isDark);

    if (settings.showPedal) {
        Mat4 damperModel = Mat4::Translation(0.0f, piano_.damperLift() * 0.048f, 0.0f);
        drawLitMesh(damperGL_.vao, damperGL_.indexCount, damperModel, brassCol, brassSpec, 130.0f,
                    brassEm, 0.22f + piano_.damperLift() * 0.68f, false, isDark);
    }

    // 3. 88 chamfered piano keys (per-vertex dynamic color + emission)
    drawLitMesh(whiteKeysGL_.vao, whiteKeysGL_.indexCount, Mat4::Identity(),
                {1,1,1}, SrgbToLinear({0.333f, 0.322f, 0.290f}), 92.0f, {0,0,0}, 0.0f, true, isDark);
    drawLitMesh(blackKeysGL_.vao, blackKeysGL_.indexCount, Mat4::Identity(),
                {1,1,1}, SrgbToLinear({0.68f, 0.76f, 0.88f}), 56.0f, {0,0,0}, 0.0f, true, isDark);

    // 4. PIANOVIS champagne-gold nameplate centered on fallboard (slightly proud of front face)
    quadVertsScratch_.clear();
    quadIdxScratch_.clear();
    AppendQuad(quadVertsScratch_, quadIdxScratch_,
        {-0.46f, 0.255f, PianoMetrics::kKeyBackZ - 0.010f},
        { 0.46f, 0.255f, PianoMetrics::kKeyBackZ - 0.010f},
        { 0.46f, 0.415f, PianoMetrics::kKeyBackZ - 0.010f},
        {-0.46f, 0.415f, PianoMetrics::kKeyBackZ - 0.010f},
        0.0f, 1.0f, 0.0f, 1.0f, {1, 1, 1}, 0.96f);
    drawTexturedQuads(texNameplate_, quadVertsScratch_, quadIdxScratch_, false, false, Mat4::Identity(), 1.0f);

    // 5. White key labels (Note / Solfege / None)
    if (settings.keyLabelMode != KeyLabelMode::None) {
        GLuint labelTex = (settings.keyLabelMode == KeyLabelMode::Solfege) ? texKeyLabelsSolfege_ : texKeyLabelsNote_;
        drawTexturedQuads(labelTex, piano_.whiteLabelVertices(), piano_.whiteLabelIndices(),
                          false, false, Mat4::Identity(), isDark ? 0.92f : 0.88f);
    }

    // 6. Waterfall cascade (backdrop + grid lines + beveled bars + strike rail + sparks + badges)
    drawWaterfall(dt, activeSnapshot_, settings, isDark);

    // 7. LED front contact strips + expanding strike ripple rings
    drawRipplesAndStrips(isDark);

    // 8. Translucent skinned 3D crystal hands (shared depth prepass + Fresnel translucent pass)
    drawHandsPair(isDark);

    if (useMsaaFbo) {
        glBindFramebuffer(GL_READ_FRAMEBUFFER, msaaFbo_);
        glBindFramebuffer(GL_DRAW_FRAMEBUFFER, 0);
        glBlitFramebuffer(0, 0, surfW, surfH, 0, 0, surfW, surfH, GL_COLOR_BUFFER_BIT, GL_NEAREST);
        glBindFramebuffer(GL_FRAMEBUFFER, 0);
    }

    glBindVertexArray(0);
}

void PianoRenderer::refreshDynamicBadgeAtlasIfNeeded(const StageSnapshot& snap, const StageSettings& settings) {
    bool preferFlats = (snap.keySharps < 0);
    int rootPc = (settings.solfegeSystem == SolfegeSystem::Movable) ? (((snap.movableRootPc % 12) + 12) % 12) : 0;

    if (settings.noteBadgeMode == NoteBadgeMode::Note ||
        settings.noteBadgeMode == NoteBadgeMode::Solfege ||
        settings.noteBadgeMode == NoteBadgeMode::Jianpu) {
        if (lastDynamicBadgeMode_ != settings.noteBadgeMode ||
            lastDynamicRootPc_ != rootPc ||
            lastDynamicPreferFlats_ != preferFlats) {
            std::vector<uint8_t> tmp;
            PianoGeometry::BuildDynamicBadgeAtlasRGBA(settings.noteBadgeMode, rootPc, preferFlats, 16, 12, 48, 32, tmp);
            updateTextureRGBA(texDynamicBadges_, 16 * 48, 12 * 32, tmp.data(), true);
            lastDynamicBadgeMode_ = settings.noteBadgeMode;
            lastDynamicRootPc_ = rootPc;
            lastDynamicPreferFlats_ = preferFlats;
        }
    }

    if (settings.keyLabelMode == KeyLabelMode::Solfege &&
        !(customSolfegeAtlasUploaded_ && rootPc == 0 && !preferFlats) &&
        (lastSolfegeLabelRootPc_ != rootPc || lastSolfegeLabelPreferFlats_ != preferFlats)) {
        std::vector<uint8_t> tmp;
        PianoGeometry::BuildKeyLabelAtlasRGBA(true, 8, 64, tmp, rootPc, preferFlats);
        updateTextureRGBA(texKeyLabelsSolfege_, 512, 512, tmp.data(), true);
        lastSolfegeLabelRootPc_ = rootPc;
        lastSolfegeLabelPreferFlats_ = preferFlats;
    }
}

void PianoRenderer::drawLitMesh(
    GLuint vao, GLsizei indexCount, const Mat4& model,
    const Vec3& baseColor, const Vec3& specColor, float shininess,
    const Vec3& emission, float emissionIntensity, bool useVertexColor, bool isDark
) {
    if (!vao || indexCount <= 0) return;
    Mat4 vp = projMatrix_ * viewMatrix_;
    Mat3x3 nm = ExtractNormalMatrix(model);

    glUseProgram(litProg_);
    glUniformMatrix4fv(glGetUniformLocation(litProg_, "uModel"), 1, GL_FALSE, model.m.data());
    glUniformMatrix4fv(glGetUniformLocation(litProg_, "uViewProj"), 1, GL_FALSE, vp.m.data());
    glUniformMatrix3fv(glGetUniformLocation(litProg_, "uNormalMat"), 1, GL_FALSE, nm.m);
    glUniform3f(glGetUniformLocation(litProg_, "uCamPos"), currentCamPos_.x, currentCamPos_.y, currentCamPos_.z);
    glUniform3f(glGetUniformLocation(litProg_, "uBaseColor"), baseColor.x, baseColor.y, baseColor.z);
    glUniform3f(glGetUniformLocation(litProg_, "uSpecColor"), specColor.x, specColor.y, specColor.z);
    glUniform1f(glGetUniformLocation(litProg_, "uShininess"), shininess);
    glUniform3f(glGetUniformLocation(litProg_, "uEmission"), emission.x, emission.y, emission.z);
    glUniform1f(glGetUniformLocation(litProg_, "uEmissionIntensity"), emissionIntensity);
    glUniform1f(glGetUniformLocation(litProg_, "uUseVertColor"), useVertexColor ? 1.0f : 0.0f);

    Vec3 amb = isDark ? SrgbToLinear({0.831f, 0.890f, 0.973f}) * 0.34f : Vec3{0.52f, 0.54f, 0.58f};
    Vec3 keyDir = Normalize({0.20f, 0.80f, 0.56f});
    Vec3 keyCol = isDark ? SrgbToLinear({1.0f, 0.953f, 0.863f}) * 0.98f : SrgbToLinear({1.0f, 0.973f, 0.922f}) * 0.82f;
    Vec3 rimDir = Normalize({-0.55f, 0.52f, -0.65f});
    Vec3 rimCol = isDark ? SrgbToLinear({0.576f, 0.773f, 0.992f}) * 0.78f : SrgbToLinear({0.859f, 0.918f, 0.996f}) * 0.45f;
    Vec3 fogCol = isDark ? SrgbToLinear({0.024f, 0.031f, 0.055f}) : SrgbToLinear({0.902f, 0.918f, 0.949f}); // #E6EAF2

    glUniform3f(glGetUniformLocation(litProg_, "uAmbientColor"), amb.x, amb.y, amb.z);
    glUniform3f(glGetUniformLocation(litProg_, "uKeyLightDir"), keyDir.x, keyDir.y, keyDir.z);
    glUniform3f(glGetUniformLocation(litProg_, "uKeyLightColor"), keyCol.x, keyCol.y, keyCol.z);
    glUniform3f(glGetUniformLocation(litProg_, "uRimLightDir"), rimDir.x, rimDir.y, rimDir.z);
    glUniform3f(glGetUniformLocation(litProg_, "uRimLightColor"), rimCol.x, rimCol.y, rimCol.z);
    glUniform3f(glGetUniformLocation(litProg_, "uFogColor"), fogCol.x, fogCol.y, fogCol.z);
    float camDist = Length(currentCamPos_ - currentLookAt_);
    float fogStart = std::max(isDark ? 14.0f : 18.0f, camDist * 1.15f);
    float fogEnd = std::max(isDark ? 44.0f : 54.0f, camDist * 2.85f);
    glUniform1f(glGetUniformLocation(litProg_, "uFogStart"), fogStart);
    glUniform1f(glGetUniformLocation(litProg_, "uFogEnd"), fogEnd);

    glBindVertexArray(vao);
    glDrawElements(GL_TRIANGLES, indexCount, GL_UNSIGNED_INT, nullptr);
}

void PianoRenderer::drawWaterfall(float dt, const StageSnapshot& snap, const StageSettings& settings, bool isDark) {
    float targetOp = (settings.mode == VisualMode::Waterfall) ? 1.0f : 0.0f;
    float fadeRate = 1.0f - std::exp(-dt / 0.14f);
    waterfallOpacity_ += (targetOp - waterfallOpacity_) * fadeRate;
    if (std::fabs(targetOp - waterfallOpacity_) < 0.005f) waterfallOpacity_ = targetOp;
    if (waterfallOpacity_ < 0.015f) return;

    Mat4 runwayModel = Mat4::Translation(0.0f, 0.43f, PianoMetrics::kKeyBackZ - 0.03f) *
                       Mat4::RotationX(PianoMetrics::kRunwayTiltX);
    float halfRunwayW = (PianoMetrics::kKeyboardTotalWidth + 0.30f) * 0.5f;

    // 1. Runway backdrop plane
    quadVertsScratch_.clear();
    quadIdxScratch_.clear();
    AppendQuad(quadVertsScratch_, quadIdxScratch_,
        {-halfRunwayW, -0.02f, 0.0f},
        { halfRunwayW, -0.02f, 0.0f},
        { halfRunwayW, -0.02f, -PianoMetrics::kRunwayLength},
        {-halfRunwayW, -0.02f, -PianoMetrics::kRunwayLength},
        0.0f, 1.0f, 0.0f, 1.0f, {1, 1, 1}, waterfallOpacity_);
    drawTexturedQuads(isDark ? texBackdropDark_ : texBackdropLight_,
                      quadVertsScratch_, quadIdxScratch_, false, true, runwayModel, 1.0f);

    // 2. Measure & beat grid lines
    float speedScale = Clamp(settings.waterfallSpeed, 0.4f, 3.0f);
    float speedUnit = PianoMetrics::kBaseSpeedUnit * speedScale;
    double maxLookahead = static_cast<double>(PianoMetrics::kRunwayLength / speedUnit);
    double endBeat = snap.currentBeat + maxLookahead;
    double bpmMeasure = std::max(1.0, snap.beatsPerMeasure);
    double bStep = std::max(0.25, snap.beatStep);
    double pickup = std::max(0.0, snap.pickupBeats);
    float halfLineW = (PianoMetrics::kKeyboardTotalWidth + 0.10f) * 0.5f;

    quadVertsScratch_.clear();
    quadIdxScratch_.clear();
    Vec3 measureCol = isDark ? Vec3{0.996f, 0.953f, 0.780f} : Vec3{0.580f, 0.639f, 0.722f};
    Vec3 beatCol = isDark ? Vec3{0.580f, 0.639f, 0.722f} : Vec3{0.796f, 0.835f, 0.882f};

    int step = static_cast<int>(std::ceil((snap.currentBeat - pickup) / bStep));
    for (int iter = 0; iter < 128; ++iter, ++step) {
        double sb = pickup + step * bStep;
        if (sb < snap.currentBeat - 0.01) continue;
        if (sb > endBeat) break;
        double dist = (sb - snap.currentBeat) * speedUnit;
        if (dist > PianoMetrics::kRunwayLength) break;
        double rel = sb - pickup;
        bool isMeasure = rel >= 0.0 && std::fabs(rel - std::round(rel / bpmMeasure) * bpmMeasure) < 0.02;
        float fade = Clamp((PianoMetrics::kRunwayLength - static_cast<float>(dist)) / 2.2f, 0.0f, 1.0f);
        float hd = isMeasure ? 0.018f : 0.008f;
        float a = (isMeasure ? (isDark ? 0.30f : 0.55f) : (isDark ? 0.13f : 0.35f)) * fade * waterfallOpacity_;
        Vec3 c = isMeasure ? measureCol : beatCol;
        AppendQuad(quadVertsScratch_, quadIdxScratch_,
            {-halfLineW, isMeasure ? 0.005f : 0.002f, -static_cast<float>(dist) + hd},
            { halfLineW, isMeasure ? 0.005f : 0.002f, -static_cast<float>(dist) + hd},
            { halfLineW, isMeasure ? 0.005f : 0.002f, -static_cast<float>(dist) - hd},
            {-halfLineW, isMeasure ? 0.005f : 0.002f, -static_cast<float>(dist) - hd},
            0.0f, 1.0f, 0.0f, 1.0f, c, a);
    }
    drawTexturedQuads(texWhitePixel_, quadVertsScratch_, quadIdxScratch_, false, false, runwayModel, 1.0f);

    // 3. Beveled glass waterfall bars (strictly clipped at z = 0)
    barVertsScratch_.clear();
    barIdxScratch_.clear();
    std::vector<TexturedVertex> badgeVerts;
    std::vector<uint32_t> badgeIdxs;
    std::vector<TexturedVertex> sparkVerts;
    std::vector<uint32_t> sparkIdxs;

    // View-aligned billboard vectors
    Vec3 camRight{viewMatrix_.m[0], viewMatrix_.m[4], viewMatrix_.m[8]};
    Vec3 camUp{viewMatrix_.m[1], viewMatrix_.m[5], viewMatrix_.m[9]};

    for (const auto& n : snap.notes) {
        if (settings.handMode == HandMode::Left && n.isRightHand) continue;
        if (settings.handMode == HandMode::Right && !n.isRightHand) continue;
        if (n.midi < PianoMetrics::kMinMidi || n.midi > PianoMetrics::kMaxMidi) continue;
        double nEnd = n.startBeat + n.durationBeats;
        if (nEnd <= snap.currentBeat || n.startBeat > endBeat) continue;

        bool reached = n.startBeat <= snap.currentBeat;
        bool isAct = n.isActive || (reached && nEnd > snap.currentBeat);

        const auto& sp = PianoMetrics::SpecForMidi(n.midi);
        float vel = settings.showDynamics ? Clamp(n.velocity, 0.05f, 1.0f) : 0.72f;
        double visStart = std::max(snap.currentBeat, n.startBeat);
        double visEnd = std::min(endBeat, nEnd);
        float dist = static_cast<float>((visStart - snap.currentBeat) * speedUnit);
        if (dist >= PianoMetrics::kRunwayLength) continue;
        float rawLen = static_cast<float>((visEnd - visStart) * speedUnit);
        float gap = (nEnd <= endBeat) ? std::min(0.06f, rawLen * 0.16f) : 0.0f;
        float barLen = std::max(0.06f, rawLen - gap);
        float barW = sp.width * (sp.isBlack ? 0.88f : 0.86f);
        float barH = (sp.isBlack ? 0.11f : 0.095f) + (settings.showDynamics ? vel * 0.048f : 0.025f);
        float baseY = sp.isBlack ? 0.05f : 0.015f;
        float hFront = Clamp((PianoMetrics::kRunwayLength - dist) / 2.2f, 0.0f, 1.0f);
        float hBack = Clamp((PianoMetrics::kRunwayLength - (dist + barLen)) / 2.2f, 0.0f, 1.0f);

        AppendWaterfallBar(barVertsScratch_, barIdxScratch_,
                           sp.x, baseY, dist, barW, barH, barLen,
                           n.isRightHand ? 1.0f : 0.0f, vel, isAct ? 1.0f : 0.0f,
                           hFront, hBack);

        // Waterfall note badges (Finger / Solfege / Note / Jianpu)
        if (settings.noteBadgeMode != NoteBadgeMode::None && hFront > 0.35f && dist >= 0.08f &&
            dist < PianoMetrics::kRunwayLength - 1.5f) {
            Vec3 localC{sp.x, baseY + barH + 0.12f, -(dist + 0.16f)};
            Vec3 worldC = runwayModel.TransformPoint(localC);
            if (settings.noteBadgeMode == NoteBadgeMode::Finger) {
                int fCol = std::max(0, std::min(4, n.finger - 1));
                int fRow = (n.isRightHand ? 1 : 0) + (n.isShifted ? 2 : 0);
                float u0 = fCol / 5.0f, u1 = (fCol + 1) / 5.0f;
                float v0 = fRow / 4.0f, v1 = (fRow + 1) / 4.0f;
                AppendBillboard(badgeVerts, badgeIdxs, worldC, camRight, camUp, 0.08f, 0.08f,
                                u0, u1, v0, v1, {1, 1, 1}, hFront * 0.94f * waterfallOpacity_);
            } else {
                int side = n.isRightHand ? 1 : 0;
                int cellIdx = side * PianoMetrics::kTotalKeys + (n.midi - PianoMetrics::kMinMidi);
                int col = cellIdx % 16;
                int row = cellIdx / 16;
                float u0 = col / 16.0f, u1 = (col + 1) / 16.0f;
                float v0 = row / 12.0f, v1 = (row + 1) / 12.0f;
                AppendBillboard(badgeVerts, badgeIdxs, worldC, camRight, camUp, 0.115f, 0.076f,
                                u0, u1, v0, v1, {1, 1, 1}, hFront * 0.94f * waterfallOpacity_);
            }
        }

        // Impact sparks at strike line
        if (isAct) {
            float pulse = 0.88f + std::sin(pulsePhase_ + n.midi) * 0.12f;
            float sz = (0.48f + vel * 0.44f) * pulse;
            Vec3 sparkCol = n.isRightHand ? Vec3{0.988f, 0.827f, 0.302f} : Vec3{0.490f, 0.827f, 0.988f};
            if (isDark) sparkCol = Mix(sparkCol, {1, 1, 1}, 0.42f);
            Vec3 worldC = runwayModel.TransformPoint({sp.x, baseY + 0.08f, 0.02f});
            AppendBillboard(sparkVerts, sparkIdxs, worldC, camRight, camUp, sz * 0.5f, sz * 0.36f,
                            0.0f, 1.0f, 0.0f, 1.0f, sparkCol, Clamp(0.62f + vel * 0.38f, 0.0f, 1.0f));
        }
    }

    if (!barIdxScratch_.empty()) {
        glEnable(GL_BLEND);
        glBlendFunc(GL_SRC_ALPHA, GL_ONE_MINUS_SRC_ALPHA);
        glDepthMask(GL_TRUE);

        Mat4 vp = projMatrix_ * viewMatrix_;
        Mat3x3 nm = ExtractNormalMatrix(runwayModel);
        glUseProgram(barProg_);
        glUniformMatrix4fv(glGetUniformLocation(barProg_, "uRunwayModel"), 1, GL_FALSE, runwayModel.m.data());
        glUniformMatrix4fv(glGetUniformLocation(barProg_, "uViewProj"), 1, GL_FALSE, vp.m.data());
        glUniformMatrix3fv(glGetUniformLocation(barProg_, "uNormalMat"), 1, GL_FALSE, nm.m);
        glUniform3f(glGetUniformLocation(barProg_, "uCamPos"), currentCamPos_.x, currentCamPos_.y, currentCamPos_.z);
        Vec3 rhB = SrgbToLinear({0.961f, 0.620f, 0.043f});
        Vec3 rhBr = SrgbToLinear({0.988f, 0.827f, 0.302f});
        Vec3 lhB = SrgbToLinear({0.220f, 0.741f, 0.973f});
        Vec3 lhBr = SrgbToLinear({0.490f, 0.827f, 0.988f});
        Vec3 hz = isDark ? SrgbToLinear({0.024f, 0.031f, 0.055f}) : SrgbToLinear({0.902f, 0.918f, 0.949f}); // #E6EAF2
        glUniform3f(glGetUniformLocation(barProg_, "uRhBase"), rhB.x, rhB.y, rhB.z);
        glUniform3f(glGetUniformLocation(barProg_, "uRhBright"), rhBr.x, rhBr.y, rhBr.z);
        glUniform3f(glGetUniformLocation(barProg_, "uLhBase"), lhB.x, lhB.y, lhB.z);
        glUniform3f(glGetUniformLocation(barProg_, "uLhBright"), lhBr.x, lhBr.y, lhBr.z);
        glUniform3f(glGetUniformLocation(barProg_, "uHorizonCol"), hz.x, hz.y, hz.z);
        glUniform1f(glGetUniformLocation(barProg_, "uVisAlpha"), waterfallOpacity_);
        glUniform1f(glGetUniformLocation(barProg_, "uExposure"), isDark ? 1.15f : 1.08f);

        glBindVertexArray(barVao_);
        glBindBuffer(GL_ARRAY_BUFFER, barVbo_);
        glBufferData(GL_ARRAY_BUFFER, barVertsScratch_.size() * sizeof(float), barVertsScratch_.data(), GL_DYNAMIC_DRAW);
        glBindBuffer(GL_ELEMENT_ARRAY_BUFFER, barEbo_);
        glBufferData(GL_ELEMENT_ARRAY_BUFFER, barIdxScratch_.size() * sizeof(uint32_t), barIdxScratch_.data(), GL_DYNAMIC_DRAW);
        glDrawElements(GL_TRIANGLES, static_cast<GLsizei>(barIdxScratch_.size()), GL_UNSIGNED_INT, nullptr);
        glDisable(GL_BLEND);
    }

    // 4. Glowing strike rail bar at z = 0
    quadVertsScratch_.clear();
    quadIdxScratch_.clear();
    Vec3 railCol = isDark ? Vec3{0.992f, 0.902f, 0.541f} : Vec3{0.851f, 0.467f, 0.024f};
    float railAlpha = (isDark ? 0.78f : 0.85f) * waterfallOpacity_;
    AppendQuad(quadVertsScratch_, quadIdxScratch_,
        {-halfRunwayW, 0.015f, 0.03f},
        { halfRunwayW, 0.015f, 0.03f},
        { halfRunwayW, 0.015f, -0.03f},
        {-halfRunwayW, 0.015f, -0.03f},
        0.0f, 1.0f, 0.0f, 1.0f, railCol, railAlpha);
    drawTexturedQuads(texWhitePixel_, quadVertsScratch_, quadIdxScratch_, isDark, false, runwayModel, 1.0f);

    // 5. Impact sparks & finger badges
    if (!sparkIdxs.empty()) {
        drawTexturedQuads(texSpark_, sparkVerts, sparkIdxs, isDark, false, Mat4::Identity(), 1.0f);
    }
    if (!badgeIdxs.empty()) {
        GLuint activeBadgeTex = (settings.noteBadgeMode == NoteBadgeMode::Finger) ? texFingerBadges_ : texDynamicBadges_;
        drawTexturedQuads(activeBadgeTex, badgeVerts, badgeIdxs, false, false, Mat4::Identity(), 1.0f);
    }
}

void PianoRenderer::drawRipplesAndStrips(bool isDark) {
    if (!piano_.ledStripIndices().empty()) {
        drawTexturedQuads(texWhitePixel_, piano_.ledStripVertices(), piano_.ledStripIndices(),
                          isDark, false, Mat4::Identity(), 1.0f);
    }
    quadVertsScratch_.clear();
    quadIdxScratch_.clear();
    for (const auto& r : piano_.ripples()) {
        if (!r.active) continue;
        float p = Clamp(r.age / std::max(0.01f, r.duration), 0.0f, 1.0f);
        float alpha = r.baseOpacity * std::pow(1.0f - p, 1.8f);
        if (alpha < 0.015f) continue;
        float eased = 1.0f - std::pow(1.0f - p, 2.4f);
        float hs = (0.12f + eased * r.maxScale) * 0.5f;
        float y = piano_.keyTopSurfaceY(r.midi) + 0.016f;
        AppendQuad(quadVertsScratch_, quadIdxScratch_,
            {r.x - hs, y, r.z + hs}, {r.x + hs, y, r.z + hs},
            {r.x + hs, y, r.z - hs}, {r.x - hs, y, r.z - hs},
            0.0f, 1.0f, 0.0f, 1.0f, r.color, alpha);
    }
    if (!quadIdxScratch_.empty()) {
        drawTexturedQuads(texRipple_, quadVertsScratch_, quadIdxScratch_, isDark, false, Mat4::Identity(), 1.0f);
    }
}

void PianoRenderer::drawHandsPair(bool isDark) {
    const auto& lState = hands_.leftState();
    const auto& rState = hands_.rightState();
    bool drawL = (leftHandGL_.vao != 0 && leftHandGL_.indexCount > 0 && lState.opacity >= 0.02f);
    bool drawR = (rightHandGL_.vao != 0 && rightHandGL_.indexCount > 0 && rState.opacity >= 0.02f);
    if (!drawL && !drawR) return;

    Mat4 vp = projMatrix_ * viewMatrix_;
    glUseProgram(handProg_);
    glUniformMatrix4fv(glGetUniformLocation(handProg_, "uViewProj"), 1, GL_FALSE, vp.m.data());
    glUniform3f(glGetUniformLocation(handProg_, "uCamPos"), currentCamPos_.x, currentCamPos_.y, currentCamPos_.z);
    glUniform1f(glGetUniformLocation(handProg_, "uInteriorAlpha"), isDark ? 0.36f : 0.42f);
    glUniform1f(glGetUniformLocation(handProg_, "uExposure"), isDark ? 1.15f : 1.08f);

    glEnable(GL_CULL_FACE);
    glCullFace(GL_BACK);

    auto drawPass = [&](const HandRuntimeState& hand, const HandRigData& rig, GLuint vao, GLsizei indexCount, bool colorPass) {
        glUniformMatrix4fv(glGetUniformLocation(handProg_, "uModel"), 1, GL_FALSE, hand.rootModelMatrix.m.data());
        glUniformMatrix4fv(glGetUniformLocation(handProg_, "uJoints"), kMaxHandJoints, GL_FALSE,
                           hand.skinningMatrices[0].m.data());
        if (colorPass) {
            Vec3 bright = rig.isRight ? SrgbToLinear({0.992f, 0.878f, 0.525f}) : SrgbToLinear({0.490f, 0.827f, 0.988f});
            Vec3 rim = isDark
                ? (rig.isRight ? SrgbToLinear({1.0f, 0.922f, 0.675f}) : SrgbToLinear({0.761f, 0.914f, 0.996f}))
                : (rig.isRight ? SrgbToLinear({0.984f, 0.859f, 0.510f}) : SrgbToLinear({0.549f, 0.851f, 0.988f}));
            glUniform3f(glGetUniformLocation(handProg_, "uBrightCol"), bright.x, bright.y, bright.z);
            glUniform3f(glGetUniformLocation(handProg_, "uRimCol"), rim.x, rim.y, rim.z);
            glUniform1f(glGetUniformLocation(handProg_, "uOpacity"), hand.opacity);
            glUniform1f(glGetUniformLocation(handProg_, "uRimBoost"), hand.rimBoost);
        }
        glBindVertexArray(vao);
        glDrawElements(GL_TRIANGLES, indexCount, GL_UNSIGNED_SHORT, nullptr);
    };

    // Pass 1: depth-only prepass for BOTH hands to prevent overlapping internal polygons
    glColorMask(GL_FALSE, GL_FALSE, GL_FALSE, GL_FALSE);
    glDepthMask(GL_TRUE);
    glDisable(GL_BLEND);
    if (drawL) drawPass(lState, leftRig_, leftHandGL_.vao, leftHandGL_.indexCount, false);
    if (drawR) drawPass(rState, rightRig_, rightHandGL_.vao, rightHandGL_.indexCount, false);

    // Pass 2: Crystal Fresnel glass pass for BOTH hands
    glColorMask(GL_TRUE, GL_TRUE, GL_TRUE, GL_TRUE);
    glDepthMask(GL_FALSE);
    glEnable(GL_BLEND);
    glBlendFunc(GL_SRC_ALPHA, GL_ONE_MINUS_SRC_ALPHA);
    if (drawL) drawPass(lState, leftRig_, leftHandGL_.vao, leftHandGL_.indexCount, true);
    if (drawR) drawPass(rState, rightRig_, rightHandGL_.vao, rightHandGL_.indexCount, true);

    glDepthMask(GL_TRUE);
    glDisable(GL_BLEND);
}

void PianoRenderer::drawTexturedQuads(
    GLuint tex, const std::vector<TexturedVertex>& verts,
    const std::vector<uint32_t>& indices, bool additive, bool depthWrite,
    const Mat4& model, float globalAlpha
) {
    if (!tex || verts.empty() || indices.empty()) return;
    Mat4 vp = projMatrix_ * viewMatrix_;
    glUseProgram(texProg_);
    glUniformMatrix4fv(glGetUniformLocation(texProg_, "uModel"), 1, GL_FALSE, model.m.data());
    glUniformMatrix4fv(glGetUniformLocation(texProg_, "uViewProj"), 1, GL_FALSE, vp.m.data());
    glUniform1f(glGetUniformLocation(texProg_, "uGlobalAlpha"), globalAlpha);
    glActiveTexture(GL_TEXTURE0);
    glBindTexture(GL_TEXTURE_2D, tex);
    glUniform1i(glGetUniformLocation(texProg_, "uTex"), 0);

    glEnable(GL_BLEND);
    glBlendFunc(GL_SRC_ALPHA, additive ? GL_ONE : GL_ONE_MINUS_SRC_ALPHA);
    glDepthMask(depthWrite ? GL_TRUE : GL_FALSE);
    glDisable(GL_CULL_FACE);

    glBindVertexArray(dynVao_);
    glBindBuffer(GL_ARRAY_BUFFER, dynVbo_);
    glBufferData(GL_ARRAY_BUFFER, verts.size() * sizeof(TexturedVertex), verts.data(), GL_DYNAMIC_DRAW);
    glBindBuffer(GL_ELEMENT_ARRAY_BUFFER, dynEbo_);
    glBufferData(GL_ELEMENT_ARRAY_BUFFER, indices.size() * sizeof(uint32_t), indices.data(), GL_DYNAMIC_DRAW);
    glDrawElements(GL_TRIANGLES, static_cast<GLsizei>(indices.size()), GL_UNSIGNED_INT, nullptr);

    glEnable(GL_CULL_FACE);
    glDepthMask(GL_TRUE);
    glDisable(GL_BLEND);
}

// ---------------------------------------------------------------------------
// Camera Framing (exact 38° vFov + all 5 form factors auto-fit)
// ---------------------------------------------------------------------------

PianoRenderer::BaseCameraTarget PianoRenderer::ComputeBaseCameraTarget(
    const StageSnapshot& snap, const StageSettings& settings, float width, float height, float elapsedPlayTime
) {
    float aspect = std::max(0.35f, width / std::max(1.0f, height));
    float tanHalfBaseV = std::tan(kUnifiedVerticalFovDeg * kPi / 360.0f);
    float maxHFovDeg = (settings.mode == VisualMode::Sheet) ? 64.0f : 72.0f;
    float tanHalfMaxH = std::tan(maxHFovDeg * kPi / 360.0f);
    float tanHalfV = std::min(tanHalfBaseV, tanHalfMaxH / aspect);
    float vFovRad = 2.0f * std::atan(tanHalfV);
    float effectiveVFovDeg = vFovRad * 180.0f / kPi;
    float tanHalfH = tanHalfV * aspect;

    // Frame full 88-key cabinet + cheeks on tablet/landscape (aspect >= 1.4), tight readable view on portrait
    float songPaddedSpan = std::min(
        PianoMetrics::kKeyboardTotalWidth + 0.22f,
        std::max(4.6f, snap.songSpanWidth + 1.4f));
    bool isWide = (aspect >= 1.4f);
    float paddedSpan = isWide
        ? std::max(songPaddedSpan, PianoMetrics::kKeyboardTotalWidth + 1.45f)
        : songPaddedSpan;
    float halfSpan = paddedSpan * 0.5f;
    float fillRatio = (settings.mode == VisualMode::Sheet && isWide)
        ? 0.92f : ((settings.mode == VisualMode::Sheet) ? 0.94f : 0.96f);
    float baseDist = std::max(
        4.4f,
        std::min(18.5f, halfSpan / std::max(0.28f, tanHalfH * fillRatio)));

    float keyFrontZ = PianoMetrics::kKeyFrontZ;
    float keyTopY = PianoMetrics::kWhiteKeyTopY;
    float wideFactor = Clamp((aspect - 1.35f) / 0.45f, 0.0f, 1.0f);
    float cx = isWide ? 0.0f : snap.songCenterX;
    Vec3 basePos, baseLook;
    float finalDist = baseDist;

    if (settings.mode == VisualMode::Sheet) {
        float narrow = Clamp((1.65f - aspect) / 0.65f, 0.0f, 1.0f);
        float yK = 0.88f + narrow * 0.06f;
        float zK = 0.40f - narrow * 0.06f;
        float d = baseDist * (0.94f - narrow * 0.13f);

        if (!isWide) {
            Vec3 refPos{0.0f, 1.25f + d * yK, keyFrontZ + 0.32f + d * zK};
            Vec3 refLook{0.0f, keyTopY + 0.06f, -0.06f + narrow * 0.40f};
            Vec3 refForward = Normalize(refLook - refPos);
            float kbDepth = Dot(Vec3{0.0f, keyTopY, 0.25f} - refPos, refForward);
            if (kbDepth > 1e-3f) {
                float visHalfW = kbDepth * tanHalfH;
                float halfBoard = PianoMetrics::kKeyboardTotalWidth * 0.5f + 0.35f;
                float maxCx = std::max(0.0f, halfBoard - visHalfW * 0.98f);
                cx = Clamp(snap.songCenterX, -maxCx, maxCx);
            }
        }

        auto buildCentered = [&](float dVal, Vec3& outPos, Vec3& outLook) {
            outPos = {cx, 1.25f + dVal * yK, keyFrontZ + 0.32f + dVal * zK};
            outLook = {cx, keyTopY + 0.06f, -0.06f + narrow * 0.40f};
            Vec3 f = outLook - outPos;
            float fLen = std::max(1e-6f, Length(f));
            float fx = f.x / fLen, fy = f.y / fLen, fz = f.z / fLen;
            float rLen = std::max(1e-6f, std::hypot(fz, fx));
            float rx = -fz / rLen, rz = fx / rLen;
            float ux = -rz * fy, uy = rz * fx - rx * fz, uz = rx * fy;

            float midY = 0.5f * (0.48f - 0.54f);
            float midZ = 0.5f * (-1.35f + 0.96f);
            float vx = cx - outPos.x, vy = midY - outPos.y, vz = midZ - outPos.z;
            float depth = vx * fx + vy * fy + vz * fz;
            if (depth > 1e-3f) {
                float upProj = vx * ux + vy * uy + vz * uz;
                float targetMidNdcY = 0.02f;
                float denom = targetMidNdcY * tanHalfV * fz - uz;
                if (std::fabs(denom) > 1e-4f) {
                    float shiftZ = Clamp((targetMidNdcY * tanHalfV * depth - upProj) / denom, -4.0f, 4.0f);
                    outPos.z += shiftZ;
                    outLook.z += shiftZ;
                }
            }
        };

        buildCentered(d, basePos, baseLook);

        Vec3 f = baseLook - basePos;
        float fLen = std::max(1e-6f, Length(f));
        float fx = f.x / fLen, fy = f.y / fLen, fz = f.z / fLen;
        float rLen = std::max(1e-6f, std::hypot(fz, fx));
        float rx = -fz / rLen, rz = fx / rLen;
        float ux = -rz * fy, uy = rz * fx - rx * fz, uz = rx * fy;
        auto projNdcY = [&](float py, float pz) {
            float vx = cx - basePos.x, vy = py - basePos.y, vz = pz - basePos.z;
            float depth = std::max(1e-3f, vx * fx + vy * fy + vz * fz);
            return (vx * ux + vy * uy + vz * uz) / (depth * tanHalfV);
        };
        float yTop = projNdcY(0.56f, -1.25f);
        float yRear = projNdcY(0.44f, -2.26f);
        float yBot = projNdcY(-0.56f, 0.96f);
        float vMax = std::max({std::fabs(yTop), std::fabs(yRear), std::fabs(yBot)});
        if (vMax > 0.86f) {
            d *= (vMax / 0.84f);
            buildCentered(d, basePos, baseLook);
        }
        finalDist = d;
    } else {
        switch (settings.cameraPreset) {
            case CameraPreset::Performer: {
                float d = baseDist * 1.01f;
                float shiftZ = 0.088f * wideFactor * baseDist;
                basePos = {cx, 1.45f + d * 0.72f, keyFrontZ + 0.5f + d * 0.5f};
                baseLook = {cx, keyTopY + 0.06f, -0.95f - shiftZ};
                break;
            }
            case CameraPreset::Cinematic: {
                float driftX = std::sin(elapsedPlayTime * 0.18f) * 1.15f;
                float driftY = std::cos(elapsedPlayTime * 0.14f) * 0.16f;
                float d = baseDist * 1.02f;
                float shiftZ = 0.115f * wideFactor * baseDist;
                basePos = {cx - 2.1f + driftX, 1.35f + d * 0.58f + driftY, keyFrontZ + 0.6f + d * 0.64f};
                baseLook = {cx + 0.1f, keyTopY + 0.16f, -1.25f - shiftZ};
                break;
            }
            case CameraPreset::Classic:
            default: {
                float d = baseDist * 0.875f;
                basePos = {cx, 1.55f + d * 0.92f, keyFrontZ + 0.25f + d * 0.42f};
                baseLook = {cx, keyTopY + 0.08f, -1.55f};
                break;
            }
        }
    }

    // Closed-form pure-Z shift for portrait/16:10/square viewports to remove bottom void
    if (settings.mode != VisualMode::Sheet) {
        Vec3 f = Normalize(baseLook - basePos);
        float rLen = std::max(1e-6f, std::hypot(f.z, f.x));
        float rx = -f.z / rLen, rz = f.x / rLen;
        Vec3 u{-rz * f.y, rz * f.x - rx * f.z, rx * f.y};
        Vec3 v{cx - basePos.x, keyTopY + 0.32f - basePos.y, keyFrontZ + 1.55f - basePos.z};
        float depth = Dot(v, f);
        if (depth > 1e-3f) {
            float upProj = Dot(v, u);
            float curNdcY = upProj / (depth * tanHalfV);
            float squareBoost = (aspect >= 0.65f && aspect <= 1.25f) ? 1.0f
                : (aspect < 0.65f ? Clamp((aspect - 0.45f) / 0.20f, 0.5f, 1.0f)
                                  : Clamp((1.45f - aspect) / 0.20f, 0.0f, 1.0f));
            float targetNdcY = -0.84f - 0.05f * squareBoost;
            if (curNdcY > targetNdcY) {
                float denom = u.z - targetNdcY * tanHalfV * f.z;
                if (std::fabs(denom) > 1e-4f) {
                    float shiftZ = Clamp((targetNdcY * tanHalfV * depth - upProj) / denom, 0.0f, 12.0f);
                    basePos.z -= shiftZ;
                    baseLook.z -= shiftZ;
                }
            }
        }
    }

    Vec3 off = basePos - baseLook;
    float baseR = std::max(0.001f, Length(off));
    float baseYaw = std::atan2(off.x, off.z);
    float basePitch = std::asin(Clamp(off.y / baseR, -0.999f, 0.999f));
    return {basePos, baseLook, baseYaw, basePitch, finalDist, effectiveVFovDeg};
}

PianoRenderer::BaseCameraTarget PianoRenderer::computeBaseCamera(
    const StageSnapshot& snap, const StageSettings& settings, float width, float height
) {
    return ComputeBaseCameraTarget(snap, settings, width, height, elapsedPlayTime_);
}

void PianoRenderer::computeFinalCamera(const Vec3& basePos, const Vec3& baseLook, Vec3& outPos, Vec3& outLook) {
    Vec3 off = basePos - baseLook;
    float baseR = std::max(0.001f, Length(off));
    float baseYaw = std::atan2(off.x, off.z);
    float basePitch = std::asin(Clamp(off.y / baseR, -0.999f, 0.999f));

    float newR = Clamp(baseR * currentUserZoom_, kCameraDistMin, kCameraDistMax);
    float newPitch = Clamp(basePitch + currentUserPitchDelta_, kCameraPitchMin, kCameraPitchMax);
    float newYaw = baseYaw + currentUserYawDelta_;

    outLook = {baseLook.x + currentUserPanX_, baseLook.y, baseLook.z + currentUserPanZ_};
    float cosP = std::cos(newPitch);
    outPos = {
        outLook.x + std::sin(newYaw) * cosP * newR,
        outLook.y + std::sin(newPitch) * newR,
        outLook.z + std::cos(newYaw) * cosP * newR
    };
}

void PianoRenderer::updateCamera(float dt, const StageSnapshot& snap, const StageSettings& settings, int surfW, int surfH) {
    float tZoom, tPanX, tPanZ, tYaw, tPitch;
    bool gestureActive, resetFlag;
    int resetGen;
    uint64_t vpCount;
    {
        std::lock_guard<std::mutex> lock(mutex_);
        tZoom = targetUserZoom_;
        tPanX = targetUserPanX_;
        tPanZ = targetUserPanZ_;
        tYaw = targetUserYawDelta_;
        tPitch = targetUserPitchDelta_;
        gestureActive = userGestureActive_;
        resetFlag = resetRequested_;
        resetRequested_ = false;
        resetGen = resetGeneration_;
        vpCount = viewportChangeCount_;
    }
    float w = static_cast<float>(std::max(1, surfW));
    float h = static_cast<float>(std::max(1, surfH));

    if (resetFlag || resetGen != lastHandledResetGen_) {
        lastHandledResetGen_ = resetGen;
        currentUserYawDelta_ = std::atan2(std::sin(currentUserYawDelta_), std::cos(currentUserYawDelta_));
    }

    float userRate = 1.0f - std::exp(-dt / 0.08f);
    currentUserZoom_ += (tZoom - currentUserZoom_) * userRate;
    currentUserPanX_ += (tPanX - currentUserPanX_) * userRate;
    currentUserPanZ_ += (tPanZ - currentUserPanZ_) * userRate;
    currentUserYawDelta_ += (tYaw - currentUserYawDelta_) * userRate;
    currentUserPitchDelta_ += (tPitch - currentUserPitchDelta_) * userRate;

    BaseCameraTarget base = computeBaseCamera(snap, settings, w, h);
    {
        std::lock_guard<std::mutex> lock(mutex_);
        baseYawHint_ = base.baseYaw;
        basePitchHint_ = base.basePitch;
    }

    bool vpChanged = (vpCount != lastAppliedViewportCount_);
    bool modeChanged = (settings.mode != lastMode_);
    lastAppliedViewportCount_ = vpCount;
    lastMode_ = settings.mode;

    if (!cameraInitialized_ || (vpChanged && !modeChanged)) {
        smoothedBasePos_ = base.pos;
        smoothedBaseLook_ = base.lookAt;
        currentVFovDeg_ = base.effectiveVFovDeg;
        cameraInitialized_ = true;
    } else {
        float baseTau = gestureActive ? 0.08f : 0.28f;
        float baseRate = 1.0f - std::exp(-dt / baseTau);
        smoothedBasePos_ = Mix(smoothedBasePos_, base.pos, baseRate);
        smoothedBaseLook_ = Mix(smoothedBaseLook_, base.lookAt, baseRate);
        currentVFovDeg_ += (base.effectiveVFovDeg - currentVFovDeg_) * baseRate;
    }

    computeFinalCamera(smoothedBasePos_, smoothedBaseLook_, currentCamPos_, currentLookAt_);
}

// ---------------------------------------------------------------------------
// Multi-touch Gesture & Key Hit-Testing
// ---------------------------------------------------------------------------

bool PianoRenderer::isCameraAdjustedLocked() const {
    return std::fabs(targetUserZoom_ - 1.0f) > 0.008f ||
           std::fabs(targetUserPanX_) > 0.02f ||
           std::fabs(targetUserPanZ_) > 0.02f ||
           std::fabs(targetUserPitchDelta_) > 0.006f ||
           std::fabs(targetUserYawDelta_) > 0.006f;
}

bool PianoRenderer::hitTestKey(float x, float y, int& outMidi, double& outVelocity) {
    float w = 1.0f, h = 1.0f;
    Mat4 invVP;
    {
        std::lock_guard<std::mutex> lock(mutex_);
        w = static_cast<float>(std::max(1, surfaceWidth_));
        h = static_cast<float>(std::max(1, surfaceHeight_));
    }
    {
        std::lock_guard<std::mutex> lock(cameraMatrixMutex_);
        invVP = invViewProj_;
    }

    float ndcX = (x / w) * 2.0f - 1.0f;
    float ndcY = 1.0f - (y / h) * 2.0f;

    auto unproj = [&](float nz) -> Vec3 {
        Vec4 p = invVP.TransformVec4({ndcX, ndcY, nz, 1.0f});
        float invW = std::fabs(p.w) > 1e-6f ? (1.0f / p.w) : 1.0f;
        return {p.x * invW, p.y * invW, p.z * invW};
    };

    Vec3 nearP = unproj(-1.0f);
    Vec3 farP = unproj(1.0f);
    Vec3 dir = farP - nearP;
    if (std::fabs(dir.y) < 1e-6f) return false;

    auto hitPlane = [&](float planeY, Vec3& outHit) -> bool {
        float t = (planeY - nearP.y) / dir.y;
        if (t < 0.0f || t > 1.0f) return false;
        outHit = nearP + dir * t;
        return true;
    };

    // 1. Test raised black key top surface first
    Vec3 hit;
    float blackTopY = PianoMetrics::kWhiteKeyTopY + PianoMetrics::kBlackKeyHeight;
    if (hitPlane(blackTopY, hit) &&
        hit.z >= PianoMetrics::kKeyBackZ - 0.02f &&
        hit.z <= PianoMetrics::kBlackKeyFrontZ + 0.02f) {
        int bestMidi = -1;
        float bestDist = 1e9f;
        float halfBlack = PianoMetrics::kBlackKeyWidth * 0.5f + 0.012f;
        for (const auto& sp : PianoMetrics::AllKeySpecs()) {
            if (!sp.isBlack) continue;
            float d = std::fabs(hit.x - sp.x);
            if (d <= halfBlack && d < bestDist) {
                bestDist = d;
                bestMidi = sp.midi;
            }
        }
        if (bestMidi >= 0) {
            float zn = Clamp((hit.z - PianoMetrics::kKeyBackZ) / (PianoMetrics::kKeyFrontZ - PianoMetrics::kKeyBackZ), 0.0f, 1.0f);
            outMidi = bestMidi;
            outVelocity = 0.48 + zn * 0.44;
            return true;
        }
    }

    // 2. Test white key top surface
    if (hitPlane(PianoMetrics::kWhiteKeyTopY, hit) &&
        hit.z >= PianoMetrics::kKeyBackZ - 0.02f &&
        hit.z <= PianoMetrics::kKeyFrontZ + 0.04f &&
        hit.x >= PianoMetrics::KeyMinX() - 0.04f &&
        hit.x <= PianoMetrics::KeyMaxX() + 0.04f) {
        int bestMidi = -1;
        float bestDist = 1e9f;
        float halfPitch = PianoMetrics::kWhiteKeyPitch * 0.5f + 0.014f;
        for (const auto& sp : PianoMetrics::AllKeySpecs()) {
            if (sp.isBlack) continue;
            float d = std::fabs(hit.x - sp.x);
            if (d <= halfPitch && d < bestDist) {
                bestDist = d;
                bestMidi = sp.midi;
            }
        }
        if (bestMidi >= 0) {
            float zn = Clamp((hit.z - PianoMetrics::kKeyBackZ) / (PianoMetrics::kKeyFrontZ - PianoMetrics::kKeyBackZ), 0.0f, 1.0f);
            outMidi = bestMidi;
            outVelocity = 0.48 + zn * 0.44;
            return true;
        }
    }
    return false;
}

void PianoRenderer::cancelAllKeyTouches() {
    for (const auto& kv : activeKeyTouches_) {
        StageEvent ev;
        ev.type = StageEventType::KeyUp;
        ev.midi = kv.second;
        emitEvent(ev);
    }
    activeKeyTouches_.clear();
}

void PianoRenderer::initPinchState() {
    std::vector<int32_t> valid;
    for (int32_t id : touchOrder_) {
        if (allTouches_.count(id) > 0) valid.push_back(id);
    }
    if (valid.size() < 2) {
        pinchIdA_ = pinchIdB_ = -1;
        lastPinchDist_ = 0.0f;
        return;
    }
    pinchIdA_ = valid[0];
    pinchIdB_ = valid[1];
    const auto& a = allTouches_[pinchIdA_];
    const auto& b = allTouches_[pinchIdB_];
    lastPinchDist_ = std::max(1.0f, std::hypot(b.x - a.x, b.y - a.y));
    lastPinchMidX_ = (a.x + b.x) * 0.5f;
    lastPinchMidY_ = (a.y + b.y) * 0.5f;
}

void PianoRenderer::dispatchTouchEvent(OH_NativeXComponent* component, void* window) {
    OH_NativeXComponent_TouchEvent te{};
    if (OH_NativeXComponent_GetTouchEvent(component, window, &te) != OH_NATIVEXCOMPONENT_RESULT_SUCCESS) {
        return;
    }

    auto notifyAdjusted = [this](bool adj) {
        bool changed = false;
        {
            std::lock_guard<std::mutex> lock(mutex_);
            if (adj != lastReportedAdjusted_) {
                lastReportedAdjusted_ = adj;
                changed = true;
            }
        }
        if (changed) {
            StageEvent ev;
            ev.type = StageEventType::CameraAdjusted;
            ev.adjusted = adj;
            emitEvent(ev);
        }
    };

    if (te.type == OH_NATIVEXCOMPONENT_DOWN) {
        if (allTouches_.count(te.id) == 0) touchOrder_.push_back(te.id);
        allTouches_[te.id] = {te.x, te.y};

        // 2nd finger landing anywhere promotes immediately to 2-finger pinch/pan & releases keys!
        if (allTouches_.size() >= 2) {
            cancelAllKeyTouches();
            orbitTouchId_ = -1;
            orbitEngaged_ = false;
            orbitTravel_ = 0.0f;
            lastEmptyTapNs_ = 0;
            bool wasTwo = twoFingerActive_;
            twoFingerActive_ = true;
            {
                std::lock_guard<std::mutex> lock(mutex_);
                userGestureActive_ = true;
            }
            if (!wasTwo || pinchIdA_ < 0 || pinchIdB_ < 0) {
                initPinchState();
            }
            return;
        }
        if (twoFingerActive_) return;

        int midi = -1;
        double vel = 0.75;
        if (hitTestKey(te.x, te.y, midi, vel)) {
            lastEmptyTapNs_ = 0;
            activeKeyTouches_[te.id] = midi;
            StageEvent ev;
            ev.type = StageEventType::KeyDown;
            ev.midi = midi;
            ev.velocity = vel;
            emitEvent(ev);
            return;
        }

        orbitTouchId_ = te.id;
        orbitStartX_ = te.x;
        orbitStartY_ = te.y;
        lastOrbitX_ = te.x;
        lastOrbitY_ = te.y;
        orbitTravel_ = 0.0f;
        orbitEngaged_ = false;
        {
            std::lock_guard<std::mutex> lock(mutex_);
            userGestureActive_ = true;
        }
    } else if (te.type == OH_NATIVEXCOMPONENT_MOVE) {
        for (uint32_t i = 0; i < te.numPoints && i < OH_NATIVE_XCOMPONENT_MAX_TOUCH_POINTS_NUMBER; ++i) {
            const auto& pt = te.touchPoints[i];
            if (allTouches_.count(pt.id) > 0) {
                allTouches_[pt.id] = {pt.x, pt.y};
            }
        }
        if (allTouches_.size() >= 2) {
            if (pinchIdA_ < 0 || pinchIdB_ < 0 ||
                allTouches_.count(pinchIdA_) == 0 || allTouches_.count(pinchIdB_) == 0) {
                initPinchState();
            }
            if (pinchIdA_ >= 0 && pinchIdB_ >= 0) {
                const auto& a = allTouches_[pinchIdA_];
                const auto& b = allTouches_[pinchIdB_];
                float dist = std::max(1.0f, std::hypot(b.x - a.x, b.y - a.y));
                float midX = (a.x + b.x) * 0.5f;
                float midY = (a.y + b.y) * 0.5f;
                if (lastPinchDist_ > 0.0f) {
                    float scaleRatio = lastPinchDist_ / dist;
                    float pdx = midX - lastPinchMidX_;
                    float pdy = midY - lastPinchMidY_;
                    bool adj = false;
                    {
                        std::lock_guard<std::mutex> lock(mutex_);
                        float densityScale = (hintWidthVp_ > 10.0f && surfaceWidth_ > 10)
                            ? (hintWidthVp_ / static_cast<float>(surfaceWidth_)) : 0.35f;
                        targetUserZoom_ = Clamp(targetUserZoom_ * scaleRatio, kUserZoomMin, kUserZoomMax);
                        float panScale = 0.009f * targetUserZoom_ * densityScale;
                        float yaw = baseYawHint_ + targetUserYawDelta_;
                        float cosY = std::cos(yaw), sinY = std::sin(yaw);
                        float deltaX = (-pdx * cosY - pdy * sinY) * panScale;
                        float deltaZ = (pdx * sinY - pdy * cosY) * panScale;
                        targetUserPanX_ = Clamp(targetUserPanX_ + deltaX, -kUserPanXLimit, kUserPanXLimit);
                        targetUserPanZ_ = Clamp(targetUserPanZ_ + deltaZ, -kUserPanZLimit, kUserPanZLimit);
                        adj = isCameraAdjustedLocked();
                    }
                    notifyAdjusted(adj);
                }
                lastPinchDist_ = dist;
                lastPinchMidX_ = midX;
                lastPinchMidY_ = midY;
            }
            return;
        }
        if (twoFingerActive_) return;

        // 1-finger orbit drag
        if (orbitTouchId_ == te.id) {
            float dx = te.x - lastOrbitX_;
            float dy = te.y - lastOrbitY_;
            lastOrbitX_ = te.x;
            lastOrbitY_ = te.y;
            orbitTravel_ += std::hypot(dx, dy);
            if (!orbitEngaged_ && orbitTravel_ >= 6.0f) orbitEngaged_ = true;
            if (orbitEngaged_ && (std::fabs(dx) > 0.01f || std::fabs(dy) > 0.01f)) {
                bool adj = false;
                {
                    std::lock_guard<std::mutex> lock(mutex_);
                    float densityScale = (hintWidthVp_ > 10.0f && surfaceWidth_ > 10)
                        ? (hintWidthVp_ / static_cast<float>(surfaceWidth_)) : 0.35f;
                    targetUserYawDelta_ -= dx * densityScale * 0.0045f;
                    float minDelta = kCameraPitchMin - basePitchHint_;
                    float maxDelta = kCameraPitchMax - basePitchHint_;
                    targetUserPitchDelta_ = Clamp(targetUserPitchDelta_ + dy * densityScale * 0.0034f, minDelta, maxDelta);
                    adj = isCameraAdjustedLocked();
                }
                notifyAdjusted(adj);
            }
            return;
        }

        // 1-finger piano key glissando
        auto kit = activeKeyTouches_.find(te.id);
        if (kit != activeKeyTouches_.end()) {
            int prevMidi = kit->second;
            int midi = -1;
            double vel = 0.75;
            if (hitTestKey(te.x, te.y, midi, vel)) {
                if (midi != prevMidi) {
                    StageEvent up; up.type = StageEventType::KeyUp; up.midi = prevMidi; emitEvent(up);
                    kit->second = midi;
                    StageEvent dn; dn.type = StageEventType::KeyDown; dn.midi = midi; dn.velocity = vel; emitEvent(dn);
                }
            } else {
                activeKeyTouches_.erase(kit);
                StageEvent up; up.type = StageEventType::KeyUp; up.midi = prevMidi; emitEvent(up);
            }
        }
    } else if (te.type == OH_NATIVEXCOMPONENT_UP || te.type == OH_NATIVEXCOMPONENT_CANCEL) {
        bool cancelled = (te.type == OH_NATIVEXCOMPONENT_CANCEL);
        bool wasTwo = twoFingerActive_;
        bool endedOrbit = (orbitTouchId_ == te.id);
        float travel = orbitTravel_;
        float netDisp = std::hypot(te.x - orbitStartX_, te.y - orbitStartY_);

        allTouches_.erase(te.id);
        touchOrder_.erase(std::remove(touchOrder_.begin(), touchOrder_.end(), te.id), touchOrder_.end());

        auto kit = activeKeyTouches_.find(te.id);
        if (kit != activeKeyTouches_.end()) {
            StageEvent up; up.type = StageEventType::KeyUp; up.midi = kit->second; emitEvent(up);
            activeKeyTouches_.erase(kit);
        }
        if (endedOrbit) {
            orbitTouchId_ = -1;
            orbitEngaged_ = false;
            orbitTravel_ = 0.0f;
            float tapThresh = (hintWidthVp_ > 10.0f && surfaceWidth_ > 10)
                ? (static_cast<float>(surfaceWidth_) / hintWidthVp_) : 3.0f;
            if (!cancelled && !wasTwo && allTouches_.empty() && travel < 8.0f * tapThresh && netDisp < 8.0f * tapThresh) {
                int64_t nowNs = NowSteadyNs();
                float distPrev = std::hypot(te.x - lastEmptyTapX_, te.y - lastEmptyTapY_);
                if (lastEmptyTapNs_ > 0 && (nowNs - lastEmptyTapNs_) < 350000000LL && distPrev < 44.0f * tapThresh) {
                    lastEmptyTapNs_ = 0;
                    resetCamera();
                } else {
                    lastEmptyTapNs_ = nowNs;
                    lastEmptyTapX_ = te.x;
                    lastEmptyTapY_ = te.y;
                }
            } else {
                lastEmptyTapNs_ = 0;
            }
        }
        if (allTouches_.size() < 2) {
            lastPinchDist_ = 0.0f;
            pinchIdA_ = pinchIdB_ = -1;
        }
        if (allTouches_.empty()) {
            twoFingerActive_ = false;
            std::lock_guard<std::mutex> lock(mutex_);
            userGestureActive_ = false;
        }
    }
}

}  // namespace pianovis::stage3d
