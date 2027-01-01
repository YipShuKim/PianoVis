#pragma once

#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <string>
#include <vector>

namespace pianovis::stage3d {

constexpr float kPi = 3.14159265358979323846f;
constexpr float kUnifiedVerticalFovDeg = 38.0f;

struct Vec2 {
    float x = 0.0f;
    float y = 0.0f;
    Vec2() = default;
    Vec2(float x_, float y_) : x(x_), y(y_) {}
};

struct Vec3 {
    float x = 0.0f;
    float y = 0.0f;
    float z = 0.0f;
    Vec3() = default;
    Vec3(float x_, float y_, float z_) : x(x_), y(y_), z(z_) {}

    Vec3 operator+(const Vec3& o) const { return {x + o.x, y + o.y, z + o.z}; }
    Vec3 operator-(const Vec3& o) const { return {x - o.x, y - o.y, z - o.z}; }
    Vec3 operator-() const { return {-x, -y, -z}; }
    Vec3 operator*(float s) const { return {x * s, y * s, z * s}; }
    Vec3 operator/(float s) const { return {x / s, y / s, z / s}; }
    Vec3& operator+=(const Vec3& o) { x += o.x; y += o.y; z += o.z; return *this; }
    Vec3& operator-=(const Vec3& o) { x -= o.x; y -= o.y; z -= o.z; return *this; }
};

inline Vec3 operator*(float s, const Vec3& v) { return {v.x * s, v.y * s, v.z * s}; }

inline float Dot(const Vec3& a, const Vec3& b) {
    return a.x * b.x + a.y * b.y + a.z * b.z;
}

inline Vec3 Cross(const Vec3& a, const Vec3& b) {
    return {
        a.y * b.z - a.z * b.y,
        a.z * b.x - a.x * b.z,
        a.x * b.y - a.y * b.x
    };
}

inline float LengthSq(const Vec3& v) { return Dot(v, v); }
inline float Length(const Vec3& v) { return std::sqrt(std::max(0.0f, LengthSq(v))); }

inline Vec3 Normalize(const Vec3& v) {
    float len = Length(v);
    if (len < 1e-6f) return {0.0f, 1.0f, 0.0f};
    return v * (1.0f / len);
}

inline Vec3 Mix(const Vec3& a, const Vec3& b, float t) {
    return a + (b - a) * t;
}

inline float Clamp(float v, float lo, float hi) {
    return std::max(lo, std::min(hi, v));
}

inline float Smoothstep(float edge0, float edge1, float x) {
    float t = Clamp((x - edge0) / std::max(1e-6f, edge1 - edge0), 0.0f, 1.0f);
    return t * t * (3.0f - 2.0f * t);
}

inline Vec3 SrgbToLinear(const Vec3& srgb) {
    auto comp = [](float c) -> float {
        float cl = Clamp(c, 0.0f, 1.0f);
        return cl <= 0.04045f ? (cl / 12.92f) : std::pow((cl + 0.055f) / 1.055f, 2.4f);
    };
    return {comp(srgb.x), comp(srgb.y), comp(srgb.z)};
}

struct Vec4 {
    float x = 0.0f;
    float y = 0.0f;
    float z = 0.0f;
    float w = 0.0f;
    Vec4() = default;
    Vec4(float x_, float y_, float z_, float w_) : x(x_), y(y_), z(z_), w(w_) {}
};

struct Quat {
    float x = 0.0f;
    float y = 0.0f;
    float z = 0.0f;
    float w = 1.0f;
    Quat() = default;
    Quat(float x_, float y_, float z_, float w_) : x(x_), y(y_), z(z_), w(w_) {}

    static Quat Identity() { return {0.0f, 0.0f, 0.0f, 1.0f}; }

    static Quat FromAxisAngle(const Vec3& axis, float angleRad) {
        Vec3 n = Normalize(axis);
        float half = angleRad * 0.5f;
        float s = std::sin(half);
        return {n.x * s, n.y * s, n.z * s, std::cos(half)};
    }

    static Quat NormalizeQuat(const Quat& q) {
        float len = std::sqrt(q.x * q.x + q.y * q.y + q.z * q.z + q.w * q.w);
        if (len < 1e-6f) return Identity();
        float inv = 1.0f / len;
        return {q.x * inv, q.y * inv, q.z * inv, q.w * inv};
    }

    Quat Inverse() const {
        float n = x * x + y * y + z * z + w * w;
        if (n < 1e-6f) return Identity();
        float inv = 1.0f / n;
        return {-x * inv, -y * inv, -z * inv, w * inv};
    }

    Quat operator*(const Quat& o) const {
        return {
            w * o.x + x * o.w + y * o.z - z * o.y,
            w * o.y - x * o.z + y * o.w + z * o.x,
            w * o.z + x * o.y - y * o.x + z * o.w,
            w * o.w - x * o.x - y * o.y - z * o.z
        };
    }

    Vec3 Rotate(const Vec3& v) const {
        Vec3 qv{x, y, z};
        Vec3 t = Cross(qv, v) * 2.0f;
        return v + t * w + Cross(qv, t);
    }

    static Quat Slerp(const Quat& aIn, const Quat& bIn, float t) {
        Quat a = NormalizeQuat(aIn);
        Quat b = NormalizeQuat(bIn);
        float dot = a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w;
        if (dot < 0.0f) {
            dot = -dot;
            b = {-b.x, -b.y, -b.z, -b.w};
        }
        if (dot > 0.9995f) {
            return NormalizeQuat({
                a.x + (b.x - a.x) * t,
                a.y + (b.y - a.y) * t,
                a.z + (b.z - a.z) * t,
                a.w + (b.w - a.w) * t
            });
        }
        float theta0 = std::acos(Clamp(dot, -1.0f, 1.0f));
        float theta = theta0 * t;
        float sinTheta = std::sin(theta);
        float sinTheta0 = std::sin(theta0);
        float s0 = std::cos(theta) - dot * sinTheta / sinTheta0;
        float s1 = sinTheta / sinTheta0;
        return NormalizeQuat({
            s0 * a.x + s1 * b.x,
            s0 * a.y + s1 * b.y,
            s0 * a.z + s1 * b.z,
            s0 * a.w + s1 * b.w
        });
    }
};

struct Mat4 {
    // Column-major OpenGL order: m[col * 4 + row]
    std::array<float, 16> m{};

    static Mat4 Identity() {
        Mat4 out;
        out.m[0] = out.m[5] = out.m[10] = out.m[15] = 1.0f;
        return out;
    }

    static Mat4 Translation(float x, float y, float z) {
        Mat4 out = Identity();
        out.m[12] = x;
        out.m[13] = y;
        out.m[14] = z;
        return out;
    }

    static Mat4 Scale(float x, float y, float z) {
        Mat4 out;
        out.m[0] = x;
        out.m[5] = y;
        out.m[10] = z;
        out.m[15] = 1.0f;
        return out;
    }

    static Mat4 RotationX(float rad) {
        Mat4 out = Identity();
        float c = std::cos(rad);
        float s = std::sin(rad);
        out.m[5] = c;
        out.m[6] = s;
        out.m[9] = -s;
        out.m[10] = c;
        return out;
    }

    static Mat4 RotationY(float rad) {
        Mat4 out = Identity();
        float c = std::cos(rad);
        float s = std::sin(rad);
        out.m[0] = c;
        out.m[2] = -s;
        out.m[8] = s;
        out.m[10] = c;
        return out;
    }

    static Mat4 FromQuat(const Quat& qIn) {
        Quat q = Quat::NormalizeQuat(qIn);
        float xx = q.x * q.x, yy = q.y * q.y, zz = q.z * q.z;
        float xy = q.x * q.y, xz = q.x * q.z, yz = q.y * q.z;
        float wx = q.w * q.x, wy = q.w * q.y, wz = q.w * q.z;
        Mat4 out = Identity();
        out.m[0] = 1.0f - 2.0f * (yy + zz);
        out.m[1] = 2.0f * (xy + wz);
        out.m[2] = 2.0f * (xz - wy);
        out.m[4] = 2.0f * (xy - wz);
        out.m[5] = 1.0f - 2.0f * (xx + zz);
        out.m[6] = 2.0f * (yz + wx);
        out.m[8] = 2.0f * (xz + wy);
        out.m[9] = 2.0f * (yz - wx);
        out.m[10] = 1.0f - 2.0f * (xx + yy);
        return out;
    }

    static Mat4 FromTRS(const Vec3& t, const Quat& r, const Vec3& s) {
        Mat4 rot = FromQuat(r);
        rot.m[0] *= s.x; rot.m[1] *= s.x; rot.m[2] *= s.x;
        rot.m[4] *= s.y; rot.m[5] *= s.y; rot.m[6] *= s.y;
        rot.m[8] *= s.z; rot.m[9] *= s.z; rot.m[10] *= s.z;
        rot.m[12] = t.x;
        rot.m[13] = t.y;
        rot.m[14] = t.z;
        return rot;
    }

    static Mat4 Perspective(float vFovDeg, float aspect, float zNear, float zFar) {
        Mat4 out;
        float f = 1.0f / std::tan(vFovDeg * (kPi / 180.0f) * 0.5f);
        float nf = 1.0f / (zNear - zFar);
        out.m[0] = f / std::max(0.01f, aspect);
        out.m[5] = f;
        out.m[10] = (zFar + zNear) * nf;
        out.m[11] = -1.0f;
        out.m[14] = (2.0f * zFar * zNear) * nf;
        return out;
    }

    static Mat4 LookAt(const Vec3& eye, const Vec3& target, const Vec3& up) {
        Vec3 f = Normalize(target - eye);
        Vec3 s = Normalize(Cross(f, up));
        Vec3 u = Cross(s, f);
        Mat4 out = Identity();
        out.m[0] = s.x;  out.m[4] = s.y;  out.m[8] = s.z;
        out.m[1] = u.x;  out.m[5] = u.y;  out.m[9] = u.z;
        out.m[2] = -f.x; out.m[6] = -f.y; out.m[10] = -f.z;
        out.m[12] = -Dot(s, eye);
        out.m[13] = -Dot(u, eye);
        out.m[14] = Dot(f, eye);
        return out;
    }

    Mat4 operator*(const Mat4& b) const {
        Mat4 r;
        for (int c = 0; c < 4; ++c) {
            for (int row = 0; row < 4; ++row) {
                r.m[c * 4 + row] =
                    m[0 * 4 + row] * b.m[c * 4 + 0] +
                    m[1 * 4 + row] * b.m[c * 4 + 1] +
                    m[2 * 4 + row] * b.m[c * 4 + 2] +
                    m[3 * 4 + row] * b.m[c * 4 + 3];
            }
        }
        return r;
    }

    Vec3 TransformPoint(const Vec3& p) const {
        return {
            m[0] * p.x + m[4] * p.y + m[8] * p.z + m[12],
            m[1] * p.x + m[5] * p.y + m[9] * p.z + m[13],
            m[2] * p.x + m[6] * p.y + m[10] * p.z + m[14]
        };
    }

    Vec3 TransformVector(const Vec3& v) const {
        return {
            m[0] * v.x + m[4] * v.y + m[8] * v.z,
            m[1] * v.x + m[5] * v.y + m[9] * v.z,
            m[2] * v.x + m[6] * v.y + m[10] * v.z
        };
    }

    Vec4 TransformVec4(const Vec4& v) const {
        return {
            m[0] * v.x + m[4] * v.y + m[8] * v.z + m[12] * v.w,
            m[1] * v.x + m[5] * v.y + m[9] * v.z + m[13] * v.w,
            m[2] * v.x + m[6] * v.y + m[10] * v.z + m[14] * v.w,
            m[3] * v.x + m[7] * v.y + m[11] * v.z + m[15] * v.w
        };
    }

    Mat4 Inverse() const {
        // General 4x4 matrix inversion (cofactor expansion)
        const float* a = m.data();
        float inv[16];
        inv[0] = a[5] * a[10] * a[15] - a[5] * a[11] * a[14] - a[9] * a[6] * a[15]
               + a[9] * a[7] * a[14] + a[13] * a[6] * a[11] - a[13] * a[7] * a[10];
        inv[4] = -a[4] * a[10] * a[15] + a[4] * a[11] * a[14] + a[8] * a[6] * a[15]
               - a[8] * a[7] * a[14] - a[12] * a[6] * a[11] + a[12] * a[7] * a[10];
        inv[8] = a[4] * a[9] * a[15] - a[4] * a[11] * a[13] - a[8] * a[5] * a[15]
               + a[8] * a[7] * a[13] + a[12] * a[5] * a[11] - a[12] * a[7] * a[9];
        inv[12] = -a[4] * a[9] * a[14] + a[4] * a[10] * a[13] + a[8] * a[5] * a[14]
                - a[8] * a[6] * a[13] - a[12] * a[5] * a[10] + a[12] * a[6] * a[9];
        inv[1] = -a[1] * a[10] * a[15] + a[1] * a[11] * a[14] + a[9] * a[2] * a[15]
               - a[9] * a[3] * a[14] - a[13] * a[2] * a[11] + a[13] * a[3] * a[10];
        inv[5] = a[0] * a[10] * a[15] - a[0] * a[11] * a[14] - a[8] * a[2] * a[15]
               + a[8] * a[3] * a[14] + a[12] * a[2] * a[11] - a[12] * a[3] * a[10];
        inv[9] = -a[0] * a[9] * a[15] + a[0] * a[11] * a[13] + a[8] * a[1] * a[15]
               - a[8] * a[3] * a[13] - a[12] * a[1] * a[11] + a[12] * a[3] * a[9];
        inv[13] = a[0] * a[9] * a[14] - a[0] * a[10] * a[13] - a[8] * a[1] * a[14]
                + a[8] * a[2] * a[13] + a[12] * a[1] * a[10] - a[12] * a[2] * a[9];
        inv[2] = a[1] * a[6] * a[15] - a[1] * a[7] * a[14] - a[5] * a[2] * a[15]
               + a[5] * a[3] * a[14] + a[13] * a[2] * a[7] - a[13] * a[3] * a[6];
        inv[6] = -a[0] * a[6] * a[15] + a[0] * a[7] * a[14] + a[4] * a[2] * a[15]
               - a[4] * a[3] * a[14] - a[12] * a[2] * a[7] + a[12] * a[3] * a[6];
        inv[10] = a[0] * a[5] * a[15] - a[0] * a[7] * a[13] - a[4] * a[1] * a[15]
                + a[4] * a[3] * a[13] + a[12] * a[1] * a[7] - a[12] * a[3] * a[5];
        inv[14] = -a[0] * a[5] * a[14] + a[0] * a[6] * a[13] + a[4] * a[1] * a[14]
                - a[4] * a[2] * a[13] - a[12] * a[1] * a[6] + a[12] * a[2] * a[5];
        inv[3] = -a[1] * a[6] * a[11] + a[1] * a[7] * a[10] + a[5] * a[2] * a[11]
               - a[5] * a[3] * a[10] - a[9] * a[2] * a[7] + a[9] * a[3] * a[6];
        inv[7] = a[0] * a[6] * a[11] - a[0] * a[7] * a[10] - a[4] * a[2] * a[11]
               + a[4] * a[3] * a[10] + a[8] * a[2] * a[7] - a[8] * a[3] * a[6];
        inv[11] = -a[0] * a[5] * a[11] + a[0] * a[7] * a[9] + a[4] * a[1] * a[11]
                - a[4] * a[3] * a[9] - a[8] * a[1] * a[7] + a[8] * a[3] * a[5];
        inv[15] = a[0] * a[5] * a[10] - a[0] * a[6] * a[9] - a[4] * a[1] * a[10]
                + a[4] * a[2] * a[9] + a[8] * a[1] * a[6] - a[8] * a[2] * a[5];
        float det = a[0] * inv[0] + a[1] * inv[4] + a[2] * inv[8] + a[3] * inv[12];
        if (std::fabs(det) < 1e-8f) return Identity();
        det = 1.0f / det;
        Mat4 out;
        for (int i = 0; i < 16; ++i) out.m[i] = inv[i] * det;
        return out;
    }
};

// Exact PianoVis 88-key geometry constants matching Web & iOS 1:1
struct PianoMetrics {
    static constexpr int kMinMidi = 21;   // A0
    static constexpr int kMaxMidi = 108;  // C8
    static constexpr int kTotalKeys = 88;
    static constexpr int kTotalWhiteKeys = 52;

    static constexpr float kWhiteKeyWidth = 0.23f;
    static constexpr float kWhiteKeyGap = 0.012f;
    static constexpr float kWhiteKeyPitch = kWhiteKeyWidth + kWhiteKeyGap; // 0.242
    static constexpr float kWhiteKeyDepth = 1.48f;
    static constexpr float kWhiteKeyHeight = 0.22f;

    static constexpr float kBlackKeyWidth = 0.142f;
    static constexpr float kBlackKeyDepth = 0.94f;
    static constexpr float kBlackKeyHeight = 0.20f;

    static constexpr float kKeyboardTotalWidth = static_cast<float>(kTotalWhiteKeys) * kWhiteKeyPitch - kWhiteKeyGap; // 12.572
    static constexpr float kKeyBackZ = -kWhiteKeyDepth * 0.5f;   // -0.74
    static constexpr float kKeyFrontZ = kWhiteKeyDepth * 0.5f;   // +0.74
    static constexpr float kBlackKeyCenterZ = kKeyBackZ + kBlackKeyDepth * 0.5f; // -0.27
    static constexpr float kBlackKeyFrontZ = kKeyBackZ + kBlackKeyDepth;         // +0.20
    static constexpr float kWhiteKeyTopY = kWhiteKeyHeight;      // 0.22

    static constexpr float kRunwayLength = 13.5f;
    static constexpr float kRunwayTiltX = 0.14f;
    static constexpr float kBaseSpeedUnit = 1.18f;

    struct KeySpec {
        int midi = 60;
        bool isBlack = false;
        float x = 0.0f;
        float width = kWhiteKeyWidth;
        float depth = kWhiteKeyDepth;
        float height = kWhiteKeyHeight;
        int whiteIndex = 0;
    };

    static bool IsBlackPitch(int midi) {
        int pc = ((midi % 12) + 12) % 12;
        return pc == 1 || pc == 3 || pc == 6 || pc == 8 || pc == 10;
    }

    static const std::array<KeySpec, kTotalKeys>& AllKeySpecs() {
        static const std::array<KeySpec, kTotalKeys> specs = []() {
            std::array<KeySpec, kTotalKeys> out{};
            std::array<int, 128> whiteIndices{};
            int whiteCursor = 0;
            for (int m = kMinMidi; m <= kMaxMidi; ++m) {
                if (IsBlackPitch(m)) {
                    whiteIndices[m] = whiteCursor - 1;
                } else {
                    whiteIndices[m] = whiteCursor;
                    ++whiteCursor;
                }
            }
            auto whiteX = [](int idx) -> float {
                return (static_cast<float>(idx) - static_cast<float>(kTotalWhiteKeys - 1) * 0.5f) * kWhiteKeyPitch;
            };
            auto blackOffset = [](int pc) -> float {
                switch (pc) {
                    case 1: return -0.07f;
                    case 3: return 0.07f;
                    case 6: return -0.08f;
                    case 8: return 0.0f;
                    case 10: return 0.08f;
                    default: return 0.0f;
                }
            };
            for (int m = kMinMidi; m <= kMaxMidi; ++m) {
                bool black = IsBlackPitch(m);
                int wIdx = whiteIndices[m];
                KeySpec ks;
                ks.midi = m;
                ks.isBlack = black;
                ks.whiteIndex = wIdx;
                if (!black) {
                    ks.x = whiteX(wIdx);
                    ks.width = kWhiteKeyWidth;
                    ks.depth = kWhiteKeyDepth;
                    ks.height = kWhiteKeyHeight;
                } else {
                    int pc = ((m % 12) + 12) % 12;
                    ks.x = (whiteX(wIdx) + whiteX(wIdx + 1)) * 0.5f + blackOffset(pc) * kWhiteKeyPitch;
                    ks.width = kBlackKeyWidth;
                    ks.depth = kBlackKeyDepth;
                    ks.height = kBlackKeyHeight;
                }
                out[m - kMinMidi] = ks;
            }
            return out;
        }();
        return specs;
    }

    static const KeySpec& SpecForMidi(int midi) {
        int clamped = std::max(kMinMidi, std::min(kMaxMidi, midi));
        return AllKeySpecs()[clamped - kMinMidi];
    }

    static float KeyMinX() { return SpecForMidi(kMinMidi).x - kWhiteKeyWidth * 0.5f; }
    static float KeyMaxX() { return SpecForMidi(kMaxMidi).x + kWhiteKeyWidth * 0.5f; }
};

enum class CameraPreset : int {
    Classic = 0,
    Performer = 1,
    Cinematic = 2
};

enum class VisualMode : int {
    Waterfall = 0,
    Sheet = 1
};

enum class HandMode : int {
    Both = 0,
    Left = 1,
    Right = 2
};

enum class KeyLabelMode : int {
    None = 0,
    Note = 1,
    Solfege = 2
};

enum class NoteBadgeMode : int {
    Finger = 0,
    Solfege = 1,
    Note = 2,
    Jianpu = 3,
    None = 4
};

enum class SolfegeSystem : int {
    Fixed = 0,
    Movable = 1
};

struct StageSettings {
    VisualMode mode = VisualMode::Waterfall;
    CameraPreset cameraPreset = CameraPreset::Classic;
    HandMode handMode = HandMode::Both;
    bool showHands = true;
    bool showPedal = true;
    bool showDynamics = true;
    KeyLabelMode keyLabelMode = KeyLabelMode::Note;
    NoteBadgeMode noteBadgeMode = NoteBadgeMode::Finger;
    SolfegeSystem solfegeSystem = SolfegeSystem::Fixed;
    float waterfallSpeed = 1.0f;
};

struct NoteSnapshot {
    int midi = 60;
    double startBeat = 0.0;
    double durationBeats = 1.0;
    float velocity = 0.72f;
    bool isRightHand = true;
    int finger = 1;
    bool isActive = false;
    bool isShifted = false;
};

struct HandPoseInput {
    bool present = false;
    float wristX = 0.0f;
    float wristY = 0.0f;
    float wristZ = 0.0f;
    float spread = 1.0f;
    float blackShift = 0.0f;
    bool pedalRelaxed = false;
    std::array<int, 5> fingerMidis{};     // 0 = inactive
    std::array<float, 5> fingerPress{};   // 0..1
};

struct StageSnapshot {
    std::string songId;
    double currentBeat = 0.0;
    bool isPlaying = false;
    bool pedalActive = false;
    float songCenterX = -0.3f;
    float songSpanWidth = 7.2f;
    double beatsPerMeasure = 4.0;
    double beatStep = 1.0;
    double pickupBeats = 0.0;
    double totalBeats = 64.0;
    int keySharps = 0;
    int movableRootPc = 0;
    std::vector<NoteSnapshot> notes;
    std::vector<int> manualActiveNotes;
    HandPoseInput leftHand;
    HandPoseInput rightHand;
    bool hasExternalHandPoses = false;
};

enum class StageEventType : int {
    KeyDown = 0,
    KeyUp = 1,
    CameraAdjusted = 2,
    Fps = 3
};

struct StageEvent {
    StageEventType type = StageEventType::KeyDown;
    int midi = 60;
    double velocity = 0.75;
    bool adjusted = false;
    int fps = 60;
};

}  // namespace pianovis::stage3d
