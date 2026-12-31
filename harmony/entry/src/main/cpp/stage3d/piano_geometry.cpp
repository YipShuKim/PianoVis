#include "piano_geometry.h"

#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstring>

namespace pianovis::stage3d {
namespace {

const Vec3 kWhiteKeyBase{0.969f, 0.957f, 0.925f};     // #f7f4ec warm ivory
const Vec3 kBlackKeyBase{0.102f, 0.122f, 0.169f};     // #1a1f2b obsidian

const Vec3 kRhBlackBase{0.961f, 0.620f, 0.043f};      // #f59e0b
const Vec3 kRhBright{0.988f, 0.827f, 0.302f};         // #fcd34d
const Vec3 kRhWhiteDeep{0.851f, 0.467f, 0.024f};      // #d97706
const Vec3 kRhWhiteActive{0.918f, 0.596f, 0.039f};    // #ea980a

const Vec3 kLhBlackBase{0.220f, 0.741f, 0.973f};      // #38bdf8
const Vec3 kLhBright{0.490f, 0.827f, 0.988f};         // #7dd3fc
const Vec3 kLhWhiteDeep{0.008f, 0.518f, 0.780f};      // #0284c7
const Vec3 kLhWhiteActive{0.055f, 0.647f, 0.914f};    // #0ea5e9

const Vec3 kManualBlackBase{0.204f, 0.827f, 0.600f};  // #34d399
const Vec3 kManualBright{0.431f, 0.906f, 0.718f};     // #6ee7b7
const Vec3 kManualWhiteDeep{0.020f, 0.588f, 0.412f};  // #059669
const Vec3 kManualWhiteActive{0.063f, 0.725f, 0.506f};// #10b981

float MapDynamicIntensity(float velocity) {
    float v = Clamp(velocity, 0.05f, 1.0f);
    float x = Clamp((v - 0.15f) / 0.85f, 0.0f, 1.0f);
    float s = x * x * (3.0f - 2.0f * x);
    return 0.35f * x + 0.65f * s;
}

void AppendBox(
    MeshDataLit& mesh,
    const Vec3& center,
    float w,
    float h,
    float d,
    const Vec3& color = {1.0f, 1.0f, 1.0f},
    float emScale = 0.0f
) {
    float hw = w * 0.5f;
    float hh = h * 0.5f;
    float hd = d * 0.5f;
    struct Face {
        Vec3 n, u, v;
        float nn, nu, nv;
    };
    const Face faces[6] = {
        {{0, 0, 1},  {1, 0, 0},  {0, 1, 0},  hd, hw, hh}, // front
        {{0, 0, -1}, {-1, 0, 0}, {0, 1, 0},  hd, hw, hh}, // back
        {{0, 1, 0},  {1, 0, 0},  {0, 0, -1}, hh, hw, hd}, // top
        {{0, -1, 0}, {1, 0, 0},  {0, 0, 1},  hh, hw, hd}, // bottom
        {{1, 0, 0},  {0, 0, -1}, {0, 1, 0},  hw, hd, hh}, // right
        {{-1, 0, 0}, {0, 0, 1},  {0, 1, 0},  hw, hd, hh}, // left
    };
    const float cu[4] = {-1, 1, 1, -1};
    const float cv[4] = {-1, -1, 1, 1};
    for (const auto& f : faces) {
        uint32_t base = static_cast<uint32_t>(mesh.vertices.size());
        for (int k = 0; k < 4; ++k) {
            Vec3 p = center + f.n * f.nn + f.u * (cu[k] * f.nu) + f.v * (cv[k] * f.nv);
            mesh.vertices.push_back({p.x, p.y, p.z, f.n.x, f.n.y, f.n.z, color.x, color.y, color.z, emScale});
        }
        mesh.indices.push_back(base + 0); mesh.indices.push_back(base + 1); mesh.indices.push_back(base + 2);
        mesh.indices.push_back(base + 0); mesh.indices.push_back(base + 2); mesh.indices.push_back(base + 3);
    }
}

// Slightly chamfered key prism (flat faces + subtle top bevel strip for specular rim glints!)
void AppendKeySlice(
    KeyMeshSlice& slice,
    std::vector<uint32_t>& outIndices,
    size_t vertexStart,
    const Vec3& center,
    float w,
    float h,
    float d,
    float bevel
) {
    float hw = w * 0.5f;
    float hh = h * 0.5f;
    float hd = d * 0.5f;
    float b = std::min(bevel, std::min(hw, std::min(hh, hd)) * 0.35f);

    auto pushQuad = [&](const Vec3& p0, const Vec3& p1, const Vec3& p2, const Vec3& p3, const Vec3& n) {
        uint32_t base = static_cast<uint32_t>(vertexStart + slice.positions.size() / 3);
        const Vec3 pts[4] = {p0, p1, p2, p3};
        for (int k = 0; k < 4; ++k) {
            slice.positions.push_back(pts[k].x);
            slice.positions.push_back(pts[k].y);
            slice.positions.push_back(pts[k].z);
            slice.normals.push_back(n.x);
            slice.normals.push_back(n.y);
            slice.normals.push_back(n.z);
        }
        outIndices.push_back(base + 0); outIndices.push_back(base + 1); outIndices.push_back(base + 2);
        outIndices.push_back(base + 0); outIndices.push_back(base + 2); outIndices.push_back(base + 3);
    };

    float x0 = center.x - hw, x1 = center.x + hw;
    float ix0 = x0 + b, ix1 = x1 - b;
    float y0 = center.y - hh, y1 = center.y + hh;
    float ty = y1 - b;
    float z0 = center.z - hd, z1 = center.z + hd;
    float iz0 = z0 + b, iz1 = z1 - b;

    // Top flat
    pushQuad({ix0, y1, iz1}, {ix1, y1, iz1}, {ix1, y1, iz0}, {ix0, y1, iz0}, {0, 1, 0});
    // Top bevel skirts
    pushQuad({x0, ty, z1}, {x1, ty, z1}, {ix1, y1, iz1}, {ix0, y1, iz1}, Normalize({0, 1, 1}));
    pushQuad({x1, ty, z0}, {x0, ty, z0}, {ix0, y1, iz0}, {ix1, y1, iz0}, Normalize({0, 1, -1}));
    pushQuad({x1, ty, z1}, {x1, ty, z0}, {ix1, y1, iz0}, {ix1, y1, iz1}, Normalize({1, 1, 0}));
    pushQuad({x0, ty, z0}, {x0, ty, z1}, {ix0, y1, iz1}, {ix0, y1, iz0}, Normalize({-1, 1, 0}));
    // Side walls
    pushQuad({x0, y0, z1}, {x1, y0, z1}, {x1, ty, z1}, {x0, ty, z1}, {0, 0, 1});
    pushQuad({x1, y0, z0}, {x0, y0, z0}, {x0, ty, z0}, {x1, ty, z0}, {0, 0, -1});
    pushQuad({x1, y0, z1}, {x1, y0, z0}, {x1, ty, z0}, {x1, ty, z1}, {1, 0, 0});
    pushQuad({x0, y0, z0}, {x0, y0, z1}, {x0, ty, z1}, {x0, ty, z0}, {-1, 0, 0});
    // Bottom
    pushQuad({x0, y0, z0}, {x1, y0, z0}, {x1, y0, z1}, {x0, y0, z1}, {0, -1, 0});
}

// Compact 5x7 uppercase/symbol bitmap glyphs for zero-dependency texture baking
struct Glyph5x7 {
    char ch;
    uint8_t rows[7];
};

const Glyph5x7 kFont5x7[] = {
    {' ', {0x00,0x00,0x00,0x00,0x00,0x00,0x00}},
    {'A', {0x0E,0x11,0x11,0x1F,0x11,0x11,0x11}},
    {'B', {0x1E,0x11,0x11,0x1E,0x11,0x11,0x1E}},
    {'C', {0x0E,0x11,0x10,0x10,0x10,0x11,0x0E}},
    {'D', {0x1C,0x12,0x11,0x11,0x11,0x12,0x1C}},
    {'E', {0x1F,0x10,0x10,0x1E,0x10,0x10,0x1F}},
    {'F', {0x1F,0x10,0x10,0x1E,0x10,0x10,0x10}},
    {'G', {0x0E,0x11,0x10,0x17,0x11,0x11,0x0F}},
    {'I', {0x0E,0x04,0x04,0x04,0x04,0x04,0x0E}},
    {'L', {0x10,0x10,0x10,0x10,0x10,0x10,0x1F}},
    {'M', {0x11,0x1B,0x15,0x15,0x11,0x11,0x11}},
    {'N', {0x11,0x19,0x15,0x13,0x11,0x11,0x11}},
    {'O', {0x0E,0x11,0x11,0x11,0x11,0x11,0x0E}},
    {'P', {0x1E,0x11,0x11,0x1E,0x10,0x10,0x10}},
    {'R', {0x1E,0x11,0x11,0x1E,0x14,0x12,0x11}},
    {'S', {0x0F,0x10,0x10,0x0E,0x01,0x01,0x1E}},
    {'V', {0x11,0x11,0x11,0x11,0x11,0x0A,0x04}},
    {'a', {0x00,0x00,0x0E,0x01,0x0F,0x11,0x0F}},
    {'b', {0x10,0x10,0x1E,0x11,0x11,0x11,0x1E}},
    {'e', {0x00,0x00,0x0E,0x11,0x1F,0x10,0x0E}},
    {'i', {0x04,0x00,0x0C,0x04,0x04,0x04,0x0E}},
    {'l', {0x0C,0x04,0x04,0x04,0x04,0x04,0x0E}},
    {'o', {0x00,0x00,0x0E,0x11,0x11,0x11,0x0E}},
    {'#', {0x0A,0x0A,0x1F,0x0A,0x1F,0x0A,0x0A}},
    {'+', {0x00,0x04,0x04,0x1F,0x04,0x04,0x00}},
    {'-', {0x00,0x00,0x00,0x1F,0x00,0x00,0x00}},
    {'0', {0x0E,0x11,0x13,0x15,0x19,0x11,0x0E}},
    {'1', {0x04,0x0C,0x04,0x04,0x04,0x04,0x0E}},
    {'2', {0x0E,0x11,0x01,0x06,0x08,0x10,0x1F}},
    {'3', {0x1E,0x01,0x01,0x0E,0x01,0x01,0x1E}},
    {'4', {0x02,0x06,0x0A,0x12,0x1F,0x02,0x02}},
    {'5', {0x1F,0x10,0x1E,0x01,0x01,0x11,0x0E}},
    {'6', {0x06,0x08,0x10,0x1E,0x11,0x11,0x0E}},
    {'7', {0x1F,0x01,0x02,0x04,0x08,0x08,0x08}},
    {'8', {0x0E,0x11,0x11,0x0E,0x11,0x11,0x0E}},
    {'9', {0x0E,0x11,0x11,0x0F,0x01,0x02,0x0C}},
};

const uint8_t* LookupGlyph(char c) {
    for (const auto& g : kFont5x7) {
        if (g.ch == c) return g.rows;
    }
    return kFont5x7[0].rows;
}

void BlendPixel(std::vector<uint8_t>& buf, int w, int h, int x, int y, uint8_t r, uint8_t g, uint8_t b, uint8_t a) {
    if (x < 0 || x >= w || y < 0 || y >= h || a == 0) return;
    size_t idx = (static_cast<size_t>(y) * static_cast<size_t>(w) + static_cast<size_t>(x)) * 4;
    float sa = a / 255.0f;
    float da = buf[idx + 3] / 255.0f;
    float outA = sa + da * (1.0f - sa);
    if (outA < 1e-4f) return;
    buf[idx + 0] = static_cast<uint8_t>(Clamp((r * sa + buf[idx + 0] * da * (1.0f - sa)) / outA, 0.0f, 255.0f));
    buf[idx + 1] = static_cast<uint8_t>(Clamp((g * sa + buf[idx + 1] * da * (1.0f - sa)) / outA, 0.0f, 255.0f));
    buf[idx + 2] = static_cast<uint8_t>(Clamp((b * sa + buf[idx + 2] * da * (1.0f - sa)) / outA, 0.0f, 255.0f));
    buf[idx + 3] = static_cast<uint8_t>(Clamp(outA * 255.0f, 0.0f, 255.0f));
}

void DrawString5x7(
    std::vector<uint8_t>& buf,
    int w,
    int h,
    const char* text,
    int cx,
    int cy,
    int scale,
    int tracking,
    uint8_t r,
    uint8_t g,
    uint8_t b,
    uint8_t a
) {
    int len = static_cast<int>(std::strlen(text));
    if (len <= 0) return;
    int gw = 5 * scale;
    int gh = 7 * scale;
    int totalW = len * gw + (len - 1) * tracking;
    int sx = cx - totalW / 2;
    int sy = cy - gh / 2;
    for (int ci = 0; ci < len; ++ci) {
        const uint8_t* rows = LookupGlyph(text[ci]);
        int gx = sx + ci * (gw + tracking);
        for (int row = 0; row < 7; ++row) {
            for (int col = 0; col < 5; ++col) {
                if ((rows[row] & (1 << (4 - col))) != 0) {
                    for (int dy = 0; dy < scale; ++dy) {
                        for (int dx = 0; dx < scale; ++dx) {
                            BlendPixel(buf, w, h, gx + col * scale + dx, sy + row * scale + dy, r, g, b, a);
                        }
                    }
                }
            }
        }
    }
}

void DrawFilledRoundedRect(
    std::vector<uint8_t>& buf,
    int w,
    int h,
    int x0,
    int y0,
    int rw,
    int rh,
    float radius,
    uint8_t r,
    uint8_t g,
    uint8_t b,
    uint8_t a
) {
    float cx0 = x0 + radius;
    float cx1 = x0 + rw - radius;
    float cy0 = y0 + radius;
    float cy1 = y0 + rh - radius;
    for (int y = std::max(0, y0); y < std::min(h, y0 + rh); ++y) {
        for (int x = std::max(0, x0); x < std::min(w, x0 + rw); ++x) {
            float dx = 0.0f;
            float dy = 0.0f;
            if (x < cx0) dx = cx0 - x;
            else if (x > cx1) dx = x - cx1;
            if (y < cy0) dy = cy0 - y;
            else if (y > cy1) dy = y - cy1;
            float dist = std::sqrt(dx * dx + dy * dy);
            if (dist <= radius + 0.7f) {
                float edge = Clamp(radius + 0.7f - dist, 0.0f, 1.0f);
                BlendPixel(buf, w, h, x, y, r, g, b, static_cast<uint8_t>(a * edge));
            }
        }
    }
}

}  // namespace

PianoGeometry::PianoGeometry() {
    keyIndexByMidi_.fill(-1);
    keyDipByMidi_.fill(0.0f);
    ripples_.resize(kRipplePoolSize);
    buildCabinet();
    buildKeys();
    buildWhiteKeyLabelQuads();
}

void PianoGeometry::buildCabinet() {
    const float totalW = PianoMetrics::kKeyboardTotalWidth;
    const float cheekW = 0.56f;
    const float fullBodyW = totalW + cheekW * 2.0f + 0.08f;
    const float keyBackZ = PianoMetrics::kKeyBackZ;
    const float keyFrontZ = PianoMetrics::kKeyFrontZ;

    // 1. Keybed base underneath keys (tabletop chassis — NO legs, NO pedal lyre!)
    AppendBox(keybedMesh_, {0.0f, -0.14f, 0.04f}, fullBodyW, 0.26f, PianoMetrics::kWhiteKeyDepth + 0.62f);

    // 2. Satin ebony cabinet: apron + front keyslip + rear fallboard
    AppendBox(ebonyCabinetMesh_, {0.0f, -0.42f, 0.06f}, fullBodyW + 0.08f, 0.34f, PianoMetrics::kWhiteKeyDepth + 0.72f);
    AppendBox(ebonyCabinetMesh_, {0.0f, 0.005f, keyFrontZ + 0.08f}, totalW + 0.08f, 0.22f, 0.14f);
    AppendBox(ebonyCabinetMesh_, {0.0f, 0.31f, keyBackZ - 0.10f}, totalW + 0.10f, 0.22f, 0.16f);

    // 3. Sculpted curved grand-piano cheek blocks (left & right)
    float cheekOffsetX = totalW * 0.5f + cheekW * 0.5f + 0.04f;
    buildCheekBlock(ebonyCabinetMesh_, -cheekOffsetX, cheekW, false);
    buildCheekBlock(ebonyCabinetMesh_, cheekOffsetX, cheekW, true);

    // 4. Champagne-gold front & rear trim inlays
    AppendBox(goldTrimMesh_, {0.0f, 0.115f, keyFrontZ + 0.145f}, totalW + 0.08f, 0.016f, 0.018f);
    AppendBox(goldTrimMesh_, {0.0f, 0.414f, keyBackZ - 0.016f}, totalW + 0.08f, 0.012f, 0.016f);

    // 5. Deep crimson velvet felt strip along keyBackZ
    AppendBox(crimsonFeltMesh_, {0.0f, PianoMetrics::kWhiteKeyTopY + 0.026f, keyBackZ - 0.012f},
        totalW + 0.04f, 0.056f, 0.068f);

    // 6. Animated polished brass sustain damper rail + 9 lift brackets
    AppendBox(damperBrassMesh_, {0.0f, PianoMetrics::kWhiteKeyTopY + 0.046f, keyBackZ - 0.010f},
        totalW + 0.04f, 0.028f, 0.024f);
    const int bracketCount = 9;
    for (int i = 0; i < bracketCount; ++i) {
        float t = static_cast<float>(i) / static_cast<float>(bracketCount - 1) - 0.5f;
        AppendBox(damperBrassMesh_,
            {t * totalW * 0.94f, PianoMetrics::kWhiteKeyTopY + 0.044f, keyBackZ - 0.012f},
            0.048f, 0.050f, 0.028f);
    }
}

void PianoGeometry::buildCheekBlock(MeshDataLit& mesh, float xCenter, float cheekWidth, bool /*isRight*/) {
    // Extrude a smooth curved side silhouette matching iOS SCNShape profile
    const float czBack = PianoMetrics::kKeyBackZ - 0.32f;
    const float czFront = PianoMetrics::kKeyFrontZ + 0.16f;
    const float yBot = -0.26f;

    struct Pt { float z; float yTop; };
    std::vector<Pt> profile;
    const int segs = 12;
    for (int i = 0; i <= segs; ++i) {
        float t = static_cast<float>(i) / static_cast<float>(segs);
        float z = czBack + (czFront - czBack) * t;
        float yTop;
        if (t < 0.36f) {
            float u = t / 0.36f;
            yTop = 0.64f - 0.08f * (u * u);
        } else if (t < 0.78f) {
            float u = (t - 0.36f) / 0.42f;
            yTop = 0.56f - 0.14f * u;
        } else {
            float u = (t - 0.78f) / 0.22f;
            yTop = 0.42f - 0.14f * (u * u);
        }
        profile.push_back({z, yTop});
    }

    float hx = cheekWidth * 0.5f;
    float xl = xCenter - hx;
    float xr = xCenter + hx;

    auto pushQuad = [&](const Vec3& p0, const Vec3& p1, const Vec3& p2, const Vec3& p3, const Vec3& n) {
        uint32_t base = static_cast<uint32_t>(mesh.vertices.size());
        const Vec3 pts[4] = {p0, p1, p2, p3};
        for (int k = 0; k < 4; ++k) {
            mesh.vertices.push_back({pts[k].x, pts[k].y, pts[k].z, n.x, n.y, n.z, 1.0f, 1.0f, 1.0f, 0.0f});
        }
        mesh.indices.push_back(base + 0); mesh.indices.push_back(base + 1); mesh.indices.push_back(base + 2);
        mesh.indices.push_back(base + 0); mesh.indices.push_back(base + 2); mesh.indices.push_back(base + 3);
    };

    for (size_t i = 0; i + 1 < profile.size(); ++i) {
        float z0 = profile[i].z, y0 = profile[i].yTop;
        float z1 = profile[i + 1].z, y1 = profile[i + 1].yTop;
        // Top curved slope
        Vec3 tang{0.0f, y1 - y0, z1 - z0};
        Vec3 topN = Normalize({0.0f, tang.z, -tang.y});
        pushQuad({xl, y0, z0}, {xl, y1, z1}, {xr, y1, z1}, {xr, y0, z0}, topN);
        // Bottom
        pushQuad({xr, yBot, z0}, {xr, yBot, z1}, {xl, yBot, z1}, {xl, yBot, z0}, {0, -1, 0});
        // Left side face
        pushQuad({xl, yBot, z0}, {xl, yBot, z1}, {xl, y1, z1}, {xl, y0, z0}, {-1, 0, 0});
        // Right side face
        pushQuad({xr, yBot, z1}, {xr, yBot, z0}, {xr, y0, z0}, {xr, y1, z1}, {1, 0, 0});
    }
    // Back cap
    pushQuad({xr, yBot, profile.front().z}, {xl, yBot, profile.front().z},
             {xl, profile.front().yTop, profile.front().z}, {xr, profile.front().yTop, profile.front().z}, {0, 0, -1});
    // Front cap
    pushQuad({xl, yBot, profile.back().z}, {xr, yBot, profile.back().z},
             {xr, profile.back().yTop, profile.back().z}, {xl, profile.back().yTop, profile.back().z}, {0, 0, 1});
}

void PianoGeometry::buildKeys() {
    keys_.clear();
    keys_.reserve(PianoMetrics::kTotalKeys);
    whiteRestSlices_.clear();
    blackRestSlices_.clear();
    whiteKeyIndices_.clear();
    blackKeyIndices_.clear();

    size_t whiteVertCount = 0;
    size_t blackVertCount = 0;
    int blackCursor = 0;

    for (const auto& spec : PianoMetrics::AllKeySpecs()) {
        float pivotY = spec.isBlack
            ? (PianoMetrics::kWhiteKeyTopY + PianoMetrics::kBlackKeyHeight)
            : PianoMetrics::kWhiteKeyTopY;

        KeyMeshSlice slice;
        KeyState ks;
        ks.midi = spec.midi;
        ks.isBlack = spec.isBlack;
        ks.pivotY = pivotY;
        ks.maxDipAngle = spec.isBlack ? 0.076f : 0.082f;
        ks.leverArm = spec.isBlack
            ? (PianoMetrics::kBlackKeyCenterZ + 0.24f - PianoMetrics::kKeyBackZ)
            : (PianoMetrics::kKeyFrontZ - 0.34f - PianoMetrics::kKeyBackZ);

        if (spec.isBlack) {
            ks.batchSlotIndex = blackCursor++;
            ks.vertexStart = blackVertCount;
            AppendKeySlice(
                slice, blackKeyIndices_, blackVertCount,
                {spec.x, pivotY - (PianoMetrics::kBlackKeyHeight + 0.04f) * 0.5f,
                 PianoMetrics::kKeyBackZ + PianoMetrics::kBlackKeyDepth * 0.5f},
                PianoMetrics::kBlackKeyWidth, PianoMetrics::kBlackKeyHeight + 0.04f, PianoMetrics::kBlackKeyDepth, 0.013f
            );
            ks.vertexCount = slice.positions.size() / 3;
            blackVertCount += ks.vertexCount;
            blackRestSlices_.push_back(std::move(slice));
        } else {
            ks.batchSlotIndex = spec.whiteIndex;
            ks.vertexStart = whiteVertCount;
            AppendKeySlice(
                slice, whiteKeyIndices_, whiteVertCount,
                {spec.x, pivotY - PianoMetrics::kWhiteKeyHeight * 0.5f,
                 PianoMetrics::kKeyBackZ + PianoMetrics::kWhiteKeyDepth * 0.5f},
                PianoMetrics::kWhiteKeyWidth, PianoMetrics::kWhiteKeyHeight, PianoMetrics::kWhiteKeyDepth, 0.011f
            );
            ks.vertexCount = slice.positions.size() / 3;
            whiteVertCount += ks.vertexCount;
            whiteRestSlices_.push_back(std::move(slice));
        }

        keyIndexByMidi_[spec.midi] = static_cast<int>(keys_.size());
        keys_.push_back(ks);
    }

    whiteKeyVertices_.resize(whiteVertCount);
    blackKeyVertices_.resize(blackVertCount);
    for (auto& ks : keys_) {
        updateKeySliceInBuffer(ks);
    }
    whiteKeysDirty_ = true;
    blackKeysDirty_ = true;
}

void PianoGeometry::buildWhiteKeyLabelQuads() {
    whiteLabelVertices_.resize(PianoMetrics::kTotalWhiteKeys * 4);
    whiteLabelIndices_.reserve(PianoMetrics::kTotalWhiteKeys * 6);
    const float grid = 8.0f;
    for (const auto& spec : PianoMetrics::AllKeySpecs()) {
        if (spec.isBlack) continue;
        int idx = spec.whiteIndex;
        int col = idx % 8;
        int row = idx / 8;
        float u0 = col / grid;
        float u1 = (col + 1) / grid;
        float v0 = row / grid;
        float v1 = (row + 1) / grid;
        uint32_t base = static_cast<uint32_t>(idx * 4);
        whiteLabelVertices_[base + 0].u = u0; whiteLabelVertices_[base + 0].v = v1;
        whiteLabelVertices_[base + 1].u = u1; whiteLabelVertices_[base + 1].v = v1;
        whiteLabelVertices_[base + 2].u = u1; whiteLabelVertices_[base + 2].v = v0;
        whiteLabelVertices_[base + 3].u = u0; whiteLabelVertices_[base + 3].v = v0;
        for (int k = 0; k < 4; ++k) {
            whiteLabelVertices_[base + k].cr = 1.0f;
            whiteLabelVertices_[base + k].cg = 1.0f;
            whiteLabelVertices_[base + k].cb = 1.0f;
            whiteLabelVertices_[base + k].ca = 0.92f;
        }
        whiteLabelIndices_.push_back(base + 0); whiteLabelIndices_.push_back(base + 1); whiteLabelIndices_.push_back(base + 2);
        whiteLabelIndices_.push_back(base + 0); whiteLabelIndices_.push_back(base + 2); whiteLabelIndices_.push_back(base + 3);
        updateWhiteKeyLabelQuad(spec, 0.0f);
    }
    labelsDirty_ = true;
}

void PianoGeometry::updateWhiteKeyLabelQuad(const PianoMetrics::KeySpec& spec, float angle) {
    float cosA = std::cos(angle);
    float sinA = std::sin(angle);
    float pivotY = PianoMetrics::kWhiteKeyTopY;
    float keyBackZ = PianoMetrics::kKeyBackZ;
    float hw = PianoMetrics::kWhiteKeyWidth * 0.44f;
    float zFront = PianoMetrics::kKeyFrontZ - 0.06f;
    float zBack = zFront - PianoMetrics::kWhiteKeyWidth * 0.88f;
    float localY = 0.0045f;

    auto xf = [&](float x, float z) -> Vec3 {
        float dz = z - keyBackZ;
        return {x, pivotY + localY * cosA - dz * sinA, keyBackZ + localY * sinA + dz * cosA};
    };
    Vec3 p0 = xf(spec.x - hw, zFront);
    Vec3 p1 = xf(spec.x + hw, zFront);
    Vec3 p2 = xf(spec.x + hw, zBack);
    Vec3 p3 = xf(spec.x - hw, zBack);

    size_t base = static_cast<size_t>(spec.whiteIndex) * 4;
    whiteLabelVertices_[base + 0].px = p0.x; whiteLabelVertices_[base + 0].py = p0.y; whiteLabelVertices_[base + 0].pz = p0.z;
    whiteLabelVertices_[base + 1].px = p1.x; whiteLabelVertices_[base + 1].py = p1.y; whiteLabelVertices_[base + 1].pz = p1.z;
    whiteLabelVertices_[base + 2].px = p2.x; whiteLabelVertices_[base + 2].py = p2.y; whiteLabelVertices_[base + 2].pz = p2.z;
    whiteLabelVertices_[base + 3].px = p3.x; whiteLabelVertices_[base + 3].py = p3.y; whiteLabelVertices_[base + 3].pz = p3.z;
}

void PianoGeometry::updateKeySliceInBuffer(KeyState& ks) {
    const KeyMeshSlice& slice = ks.isBlack ? blackRestSlices_[ks.batchSlotIndex] : whiteRestSlices_[ks.batchSlotIndex];
    std::vector<LitVertex>& dst = ks.isBlack ? blackKeyVertices_ : whiteKeyVertices_;

    float angle = ks.lastAppliedAngle;
    bool rotated = std::fabs(angle) > 0.0002f;
    float cosA = std::cos(angle);
    float sinA = std::sin(angle);
    float pivotY = ks.pivotY;
    float keyBackZ = PianoMetrics::kKeyBackZ;

    Vec3 colorLin;
    float emScale = 0.0f;
    if (ks.isLit) {
        const Vec3 baseRgb = ks.isBlack ? kBlackKeyBase : kWhiteKeyBase;
        float tintAmt = ks.isBlack
            ? std::min(0.70f, ks.currentGlow * 0.64f)
            : std::min(0.92f, std::max(ks.currentPress * 0.88f, ks.currentGlow * 0.86f));
        colorLin = SrgbToLinear(Mix(baseRgb, ks.activeColor, tintAmt));
        emScale = ks.currentGlow > 0.005f
            ? (ks.isBlack ? ks.currentGlow * 0.72f : ks.currentGlow * 0.14f)
            : 0.0f;
    } else {
        colorLin = SrgbToLinear(ks.isBlack ? kBlackKeyBase : kWhiteKeyBase);
    }

    for (size_t i = 0; i < ks.vertexCount; ++i) {
        size_t pBase = i * 3;
        float px = slice.positions[pBase + 0];
        float py = slice.positions[pBase + 1];
        float pz = slice.positions[pBase + 2];
        float nx = slice.normals[pBase + 0];
        float ny = slice.normals[pBase + 1];
        float nz = slice.normals[pBase + 2];
        LitVertex& v = dst[ks.vertexStart + i];
        if (rotated) {
            float dy = py - pivotY;
            float dz = pz - keyBackZ;
            v.px = px;
            v.py = pivotY + dy * cosA - dz * sinA;
            v.pz = keyBackZ + dy * sinA + dz * cosA;
            v.nx = nx;
            v.ny = ny * cosA - nz * sinA;
            v.nz = ny * sinA + nz * cosA;
        } else {
            v.px = px; v.py = py; v.pz = pz;
            v.nx = nx; v.ny = ny; v.nz = nz;
        }
        v.cr = colorLin.x;
        v.cg = colorLin.y;
        v.cb = colorLin.z;
        v.emScale = emScale;
    }
}

void PianoGeometry::rebuildLedStrips() {
    ledStripVertices_.clear();
    ledStripIndices_.clear();
    const float keyBackZ = PianoMetrics::kKeyBackZ;
    for (const auto& ks : keys_) {
        if (!ks.stripVisible) continue;
        const auto& spec = PianoMetrics::SpecForMidi(ks.midi);
        float hw = (ks.isBlack ? (PianoMetrics::kBlackKeyWidth - 0.032f) : (PianoMetrics::kWhiteKeyWidth - 0.026f)) * 0.5f;
        float hh = (ks.isBlack ? 0.022f : 0.032f) * 0.5f;
        float localY = ks.isBlack ? -0.012f : -0.016f;
        float localZ = ks.isBlack ? (PianoMetrics::kBlackKeyDepth - 0.06f) : (PianoMetrics::kWhiteKeyDepth + 0.008f);
        float cosA = std::cos(ks.lastAppliedAngle);
        float sinA = std::sin(ks.lastAppliedAngle);

        auto xf = [&](float lx, float ly, float lz) -> Vec3 {
            float py = localY + ly;
            float pz = localZ + lz;
            return {spec.x + lx, ks.pivotY + py * cosA - pz * sinA, keyBackZ + py * sinA + pz * cosA};
        };

        // Front-facing LED strip bar
        Vec3 c0 = xf(-hw, -hh, 0.006f);
        Vec3 c1 = xf( hw, -hh, 0.006f);
        Vec3 c2 = xf( hw,  hh, 0.006f);
        Vec3 c3 = xf(-hw,  hh, 0.006f);
        uint32_t base = static_cast<uint32_t>(ledStripVertices_.size());
        const Vec3 pts[4] = {c0, c1, c2, c3};
        for (int k = 0; k < 4; ++k) {
            ledStripVertices_.push_back({pts[k].x, pts[k].y, pts[k].z, 0.5f, 0.5f,
                ks.stripColor.x, ks.stripColor.y, ks.stripColor.z, ks.stripAlpha});
        }
        ledStripIndices_.push_back(base + 0); ledStripIndices_.push_back(base + 1); ledStripIndices_.push_back(base + 2);
        ledStripIndices_.push_back(base + 0); ledStripIndices_.push_back(base + 2); ledStripIndices_.push_back(base + 3);
    }
}

void PianoGeometry::spawnRipple(int midi, const Vec3& color, float velocity, bool showDynamics, bool isDarkTheme) {
    int slotIdx = -1;
    int oldestIdx = 0;
    for (int i = 0; i < kRipplePoolSize; ++i) {
        if (!ripples_[i].active) { slotIdx = i; break; }
        if (ripples_[i].age > ripples_[oldestIdx].age) oldestIdx = i;
    }
    if (slotIdx < 0) slotIdx = oldestIdx;
    auto& slot = ripples_[slotIdx];
    const auto& spec = PianoMetrics::SpecForMidi(midi);
    float v = showDynamics ? velocity : 0.70f;
    slot.active = true;
    slot.age = 0.0f;
    slot.midi = midi;
    slot.x = spec.x;
    slot.z = spec.isBlack ? (PianoMetrics::kBlackKeyCenterZ + 0.16f) : (PianoMetrics::kKeyFrontZ - 0.34f);
    slot.isBlack = spec.isBlack;
    slot.duration = 0.34f + v * 0.22f;
    slot.maxScale = (spec.isBlack ? 0.32f : 0.42f) + v * 0.28f;
    slot.baseOpacity = (isDarkTheme ? 0.24f : 0.30f) + v * 0.30f;
    slot.color = color;
}

float PianoGeometry::keyDipOffsetY(int midi) const {
    if (midi < 0 || midi >= 128) return 0.0f;
    return keyDipByMidi_[midi];
}

float PianoGeometry::keyTopSurfaceY(int midi) const {
    const auto& spec = PianoMetrics::SpecForMidi(midi);
    float restTop = spec.isBlack
        ? (PianoMetrics::kWhiteKeyTopY + PianoMetrics::kBlackKeyHeight)
        : PianoMetrics::kWhiteKeyTopY;
    return restTop + keyDipOffsetY(midi);
}

void PianoGeometry::update(float dt, const StageSnapshot& snap, const StageSettings& settings, bool isDarkTheme) {
    for (auto& ks : keys_) {
        ks.targetPress = 0.0f;
        ks.targetGlow = 0.0f;
        ks.targetOwner = 0;
    }

    // Active playback notes
    for (const auto& n : snap.notes) {
        bool reached = n.startBeat <= snap.currentBeat && (n.startBeat + n.durationBeats) > snap.currentBeat;
        if (!n.isActive && !reached) continue;
        if (settings.handMode == HandMode::Left && n.isRightHand) continue;
        if (settings.handMode == HandMode::Right && !n.isRightHand) continue;
        if (n.midi < PianoMetrics::kMinMidi || n.midi > PianoMetrics::kMaxMidi) continue;
        int idx = keyIndexByMidi_[n.midi];
        if (idx < 0) continue;
        KeyState& ks = keys_[idx];
        float vel = settings.showDynamics ? Clamp(n.velocity, 0.05f, 1.0f) : 0.72f;
        float pressVel = settings.showDynamics ? vel : 0.78f;
        float strength = 0.68f + pressVel * 0.32f;
        if (strength >= ks.targetPress) {
            ks.targetPress = strength;
            ks.targetVelocity = vel;
            ks.targetGlow = 0.45f + pressVel * 0.75f;
            ks.targetOwner = n.isRightHand ? 2 : 1;
            if (ks.isBlack) {
                ks.targetColor = Mix(n.isRightHand ? kRhBlackBase : kLhBlackBase,
                                     n.isRightHand ? kRhBright : kLhBright, pressVel * 0.42f);
            } else {
                ks.targetColor = Mix(n.isRightHand ? kRhWhiteDeep : kLhWhiteDeep,
                                     n.isRightHand ? kRhWhiteActive : kLhWhiteActive, pressVel * 0.45f);
            }
            int noteKey = static_cast<int>(std::llround(n.startBeat * 100.0)) * 2 + (n.isRightHand ? 1 : 0);
            if (!ks.wasPressed || ks.lastNoteKey != noteKey) {
                spawnRipple(n.midi, n.isRightHand ? kRhBright : kLhBright, pressVel, settings.showDynamics, isDarkTheme);
                ks.lastNoteKey = noteKey;
            }
        }
    }

    // Manual touch notes (emerald)
    for (int midi : snap.manualActiveNotes) {
        if (midi < PianoMetrics::kMinMidi || midi > PianoMetrics::kMaxMidi) continue;
        int idx = keyIndexByMidi_[midi];
        if (idx < 0) continue;
        KeyState& ks = keys_[idx];
        ks.targetPress = 0.96f;
        ks.targetVelocity = 0.85f;
        ks.targetGlow = 0.95f;
        ks.targetOwner = 3;
        ks.targetColor = ks.isBlack
            ? Mix(kManualBlackBase, kManualBright, 0.32f)
            : Mix(kManualWhiteDeep, kManualWhiteActive, 0.35f);
        if (!ks.wasPressed) {
            spawnRipple(midi, kManualBright, 0.85f, true, isDarkTheme);
        }
    }

    float neutralAttack = 1.0f - std::exp(-dt / 0.012f);
    float neutralRelease = 1.0f - std::exp(-dt / 0.028f);
    float colorRate = 1.0f - std::exp(-dt / 0.040f);
    bool anyStripDirty = false;
    bool anyLabelMoved = false;

    for (auto& ks : keys_) {
        bool targetActive = ks.targetPress > 0.0f;
        if (!targetActive && ks.currentPress == 0.0f && ks.currentGlow == 0.0f && !ks.isLit && !ks.stripVisible) {
            ks.wasPressed = false;
            continue;
        }
        bool pressing = ks.targetPress > ks.currentPress;
        float rate = neutralRelease;
        if (settings.showDynamics) {
            float dyn = MapDynamicIntensity(ks.targetVelocity);
            float tau = pressing ? (0.034f - 0.026f * dyn) : (0.034f - 0.012f * dyn);
            rate = 1.0f - std::exp(-dt / std::max(0.006f, tau));
        } else {
            rate = pressing ? neutralAttack : neutralRelease;
        }

        ks.currentPress += (ks.targetPress - ks.currentPress) * rate;
        if (std::fabs(ks.targetPress - ks.currentPress) <= 0.001f) ks.currentPress = ks.targetPress;

        ks.currentGlow += (ks.targetGlow - ks.currentGlow) * rate;
        if (std::fabs(ks.targetGlow - ks.currentGlow) <= 0.001f) ks.currentGlow = ks.targetGlow;

        ks.activeColor = Mix(ks.activeColor, ks.targetColor, colorRate);
        ks.wasPressed = targetActive;
        if (ks.targetOwner != 0) ks.activeOwner = ks.targetOwner;
        else if (ks.currentPress == 0.0f && ks.currentGlow == 0.0f) ks.activeOwner = 0;

        float angle = ks.currentPress * ks.maxDipAngle;
        if (std::fabs(angle - ks.lastAppliedAngle) > 0.0002f) {
            ks.lastAppliedAngle = angle;
            keyDipByMidi_[ks.midi] = -std::sin(angle) * ks.leverArm;
            if (!ks.isBlack) {
                updateWhiteKeyLabelQuad(PianoMetrics::SpecForMidi(ks.midi), angle);
                anyLabelMoved = true;
            }
            anyStripDirty = true;
        }

        bool shouldLight = (ks.currentPress > 0.001f || ks.currentGlow > 0.001f) && ks.activeOwner != 0;
        ks.isLit = shouldLight;
        if (shouldLight && ks.currentPress > 0.015f && ks.currentGlow > 0.004f) {
            Vec3 bright = ks.activeOwner == 2 ? kRhBright : (ks.activeOwner == 1 ? kLhBright : kManualBright);
            ks.stripColor = SrgbToLinear(Mix(ks.activeColor, bright, 0.45f));
            ks.stripAlpha = std::min(0.95f, ks.currentPress * (ks.isBlack ? 0.88f : 0.94f));
            ks.stripVisible = true;
            anyStripDirty = true;
        } else if (ks.stripVisible) {
            ks.stripVisible = false;
            ks.stripAlpha = 0.0f;
            anyStripDirty = true;
        }

        updateKeySliceInBuffer(ks);
        if (ks.isBlack) blackKeysDirty_ = true;
        else whiteKeysDirty_ = true;
    }

    if (anyStripDirty) rebuildLedStrips();
    if (anyLabelMoved) labelsDirty_ = true;

    for (auto& r : ripples_) {
        if (!r.active) continue;
        r.age += dt;
        if (r.age >= r.duration) r.active = false;
    }

    float targetLift = snap.pedalActive ? 1.0f : 0.0f;
    float liftTau = targetLift > damperLift_ ? 0.042f : 0.075f;
    float damperRate = 1.0f - std::exp(-dt / liftTau);
    damperLift_ += (targetLift - damperLift_) * damperRate;
    if (std::fabs(damperLift_ - targetLift) < 0.001f) damperLift_ = targetLift;
}

void PianoGeometry::BuildNameplateRGBA(int w, int h, std::vector<uint8_t>& outRgba) {
    outRgba.assign(static_cast<size_t>(w) * static_cast<size_t>(h) * 4, 0);
    // Subtle dark bezel + champagne gold border + PIANOVIS letters
    for (int y = 0; y < h; ++y) {
        for (int x = 0; x < w; ++x) {
            bool border = (x < 3 || x >= w - 3 || y < 3 || y >= h - 3);
            if (border) {
                BlendPixel(outRgba, w, h, x, y, 229, 193, 104, 150);
            } else {
                BlendPixel(outRgba, w, h, x, y, 16, 20, 30, 110);
            }
        }
    }
    int scale = std::max(2, h / 12);
    DrawString5x7(outRgba, w, h, "PIANOVIS", w / 2, h / 2, scale, scale * 2, 240, 205, 118, 240);
}

void PianoGeometry::BuildKeyLabelAtlasRGBA(bool solfegeMode, int gridSize, int cellPx, std::vector<uint8_t>& outRgba,
                                           int movableRootPc, bool preferFlats) {
    int total = gridSize * cellPx;
    outRgba.assign(static_cast<size_t>(total) * static_cast<size_t>(total) * 4, 0);
    static const char* kNoteSharps[12] = {"C","C#","D","D#","E","F","F#","G","G#","A","A#","B"};
    static const char* kNoteFlats[12]  = {"C","Db","D","Eb","E","F","Gb","G","Ab","A","Bb","B"};
    static const char* kSolfegeSharps[12] = {"Do","Do#","Re","Re#","Mi","Fa","Fa#","Sol","Sol#","La","La#","Si"};
    static const char* kSolfegeFlats[12]  = {"Do","Reb","Re","Mib","Mi","Fa","Solb","Sol","Lab","La","Sib","Si"};
    for (const auto& spec : PianoMetrics::AllKeySpecs()) {
        if (spec.isBlack) continue;
        int idx = spec.whiteIndex;
        int col = idx % gridSize;
        int row = idx / gridSize;
        int ox = col * cellPx;
        int oy = row * cellPx;
        int pc = ((spec.midi % 12) + 12) % 12;
        int oct = (spec.midi / 12) - 1;
        char text[16];
        if (solfegeMode) {
            int spc = (((spec.midi - movableRootPc) % 12) + 12) % 12;
            std::snprintf(text, sizeof(text), "%s", preferFlats ? kSolfegeFlats[spc] : kSolfegeSharps[spc]);
        } else {
            std::snprintf(text, sizeof(text), "%s%d", preferFlats ? kNoteFlats[pc] : kNoteSharps[pc], oct);
        }
        bool isMiddleC = (spec.midi == 60);
        uint8_t cr = isMiddleC ? 186 : 42;
        uint8_t cg = isMiddleC ? 115 : 46;
        uint8_t cb = isMiddleC ? 18  : 58;
        int len = static_cast<int>(std::strlen(text));
        int scale = std::max(1, cellPx / (len >= 4 ? 26 : (solfegeMode ? 22 : 16)));
        DrawString5x7(outRgba, total, total, text, ox + cellPx / 2, oy + cellPx / 2, scale, 1, cr, cg, cb, 235);
    }
}

void PianoGeometry::BuildFingerBadgeAtlasRGBA(int cols, int rows, int cellPx, std::vector<uint8_t>& outRgba) {
    int w = cols * cellPx;
    int h = rows * cellPx;
    outRgba.assign(static_cast<size_t>(w) * static_cast<size_t>(h) * 4, 0);
    for (int row = 0; row < rows; ++row) {
        bool isRight = (row % 2) == 1;
        bool isShifted = row >= 2;
        uint8_t bgR = isRight ? 245 : 56;
        uint8_t bgG = isRight ? 158 : 189;
        uint8_t bgB = isRight ? 11  : 248;
        for (int col = 0; col < cols; ++col) {
            int ox = col * cellPx;
            int oy = row * cellPx;
            int pad = cellPx / 8;
            if (isShifted) {
                DrawFilledRoundedRect(outRgba, w, h, ox + pad - 3, oy + pad - 3,
                    cellPx - 2 * pad + 6, cellPx - 2 * pad + 6, cellPx * 0.36f, 255, 255, 255, 230);
            }
            DrawFilledRoundedRect(outRgba, w, h, ox + pad, oy + pad,
                cellPx - 2 * pad, cellPx - 2 * pad, cellPx * 0.32f, bgR, bgG, bgB, 238);
            char digit[2] = {static_cast<char>('1' + col), '\0'};
            int scale = std::max(2, cellPx / 12);
            DrawString5x7(outRgba, w, h, digit, ox + cellPx / 2, oy + cellPx / 2, scale, 0, 12, 16, 24, 255);
        }
    }
}

void PianoGeometry::BuildDynamicBadgeAtlasRGBA(NoteBadgeMode mode, int movableRootPc, bool preferFlats,
                                               int cols, int rows, int cellW, int cellH, std::vector<uint8_t>& outRgba) {
    int w = cols * cellW;
    int h = rows * cellH;
    outRgba.assign(static_cast<size_t>(w) * static_cast<size_t>(h) * 4, 0);

    static const char* kNoteSharps[12] = {"C","C#","D","D#","E","F","F#","G","G#","A","A#","B"};
    static const char* kNoteFlats[12]  = {"C","Db","D","Eb","E","F","Gb","G","Ab","A","Bb","B"};
    static const char* kSolfegeSharps[12] = {"Do","Do#","Re","Re#","Mi","Fa","Fa#","Sol","Sol#","La","La#","Si"};
    static const char* kSolfegeFlats[12]  = {"Do","Reb","Re","Mib","Mi","Fa","Solb","Sol","Lab","La","Sib","Si"};
    static const char* kJianpuSharps[12]  = {"1","#1","2","#2","3","4","#4","5","#5","6","#6","7"};
    static const char* kJianpuFlats[12]   = {"1","b2","2","b3","3","4","b5","5","b6","6","b7","7"};

    // Cells 0..87 = LH midi 21..108, Cells 88..175 = RH midi 21..108
    for (int side = 0; side < 2; ++side) {
        bool isRight = (side == 1);
        uint8_t bgR = isRight ? 245 : 56;
        uint8_t bgG = isRight ? 158 : 189;
        uint8_t bgB = isRight ? 11  : 248;

        for (int k = 0; k < PianoMetrics::kTotalKeys; ++k) {
            int cellIdx = side * PianoMetrics::kTotalKeys + k;
            int col = cellIdx % cols;
            int row = cellIdx / cols;
            if (row >= rows) break;

            int midi = PianoMetrics::kMinMidi + k;
            char text[16] = {};
            if (mode == NoteBadgeMode::Note) {
                int pc = ((midi % 12) + 12) % 12;
                int oct = (midi / 12) - 1;
                std::snprintf(text, sizeof(text), "%s%d", preferFlats ? kNoteFlats[pc] : kNoteSharps[pc], oct);
            } else if (mode == NoteBadgeMode::Solfege) {
                int spc = (((midi - movableRootPc) % 12) + 12) % 12;
                std::snprintf(text, sizeof(text), "%s", preferFlats ? kSolfegeFlats[spc] : kSolfegeSharps[spc]);
            } else if (mode == NoteBadgeMode::Jianpu) {
                int shifted = midi - movableRootPc;
                int spc = ((shifted % 12) + 12) % 12;
                int oct = (shifted / 12) - 1;
                int diff = oct - 4;
                const char* base = preferFlats ? kJianpuFlats[spc] : kJianpuSharps[spc];
                if (diff > 0) {
                    int n = std::min(diff, 2);
                    std::snprintf(text, sizeof(text), "%s%s", base, n == 2 ? "++" : "+");
                } else if (diff < 0) {
                    int n = std::min(-diff, 2);
                    std::snprintf(text, sizeof(text), "%s%s", base, n == 2 ? "--" : "-");
                } else {
                    std::snprintf(text, sizeof(text), "%s", base);
                }
            } else {
                continue;
            }

            int ox = col * cellW;
            int oy = row * cellH;
            int pad = 3;
            DrawFilledRoundedRect(outRgba, w, h, ox + pad, oy + pad,
                cellW - 2 * pad, cellH - 2 * pad, cellH * 0.30f, bgR, bgG, bgB, 238);
            int len = static_cast<int>(std::strlen(text));
            int scale = (len >= 4) ? 1 : (len == 3 ? 2 : 2);
            int tracking = (len >= 4) ? 1 : 1;
            int maxW = cellW - 10;
            while (scale > 1 && (len * 5 * scale + (len - 1) * tracking) > maxW) {
                --scale;
            }
            DrawString5x7(outRgba, w, h, text, ox + cellW / 2, oy + cellH / 2, scale, tracking, 12, 16, 24, 255);
        }
    }
}

void PianoGeometry::BuildRippleRGBA(int size, std::vector<uint8_t>& outRgba) {
    outRgba.assign(static_cast<size_t>(size) * static_cast<size_t>(size) * 4, 0);
    float c = (size - 1) * 0.5f;
    float invR = 1.0f / std::max(1.0f, c);
    for (int y = 0; y < size; ++y) {
        for (int x = 0; x < size; ++x) {
            float dx = (x - c) * invR;
            float dy = (y - c) * invR;
            float r = std::sqrt(dx * dx + dy * dy);
            if (r > 1.0f) continue;
            float ring = std::exp(-std::pow((r - 0.72f) / 0.14f, 2.0f));
            float core = std::exp(-std::pow(r / 0.36f, 2.0f)) * 0.35f;
            float a = Clamp(ring + core, 0.0f, 1.0f);
            size_t idx = (static_cast<size_t>(y) * size + x) * 4;
            outRgba[idx + 0] = 255;
            outRgba[idx + 1] = 255;
            outRgba[idx + 2] = 255;
            outRgba[idx + 3] = static_cast<uint8_t>(a * 255.0f);
        }
    }
}

void PianoGeometry::BuildSparkRGBA(int size, std::vector<uint8_t>& outRgba) {
    outRgba.assign(static_cast<size_t>(size) * static_cast<size_t>(size) * 4, 0);
    float c = (size - 1) * 0.5f;
    float invR = 1.0f / std::max(1.0f, c);
    for (int y = 0; y < size; ++y) {
        for (int x = 0; x < size; ++x) {
            float dx = (x - c) * invR;
            float dy = (y - c) * invR;
            float r = std::sqrt(dx * dx + dy * dy);
            if (r > 1.0f) continue;
            float glow = std::pow(1.0f - r, 2.2f);
            float core = std::exp(-r * r * 12.0f) * 0.75f;
            float a = Clamp(glow * 0.78f + core, 0.0f, 1.0f);
            size_t idx = (static_cast<size_t>(y) * size + x) * 4;
            outRgba[idx + 0] = 255;
            outRgba[idx + 1] = 255;
            outRgba[idx + 2] = 255;
            outRgba[idx + 3] = static_cast<uint8_t>(a * 255.0f);
        }
    }
}

void PianoGeometry::BuildBackdropRGBA(bool isDark, int w, int h, std::vector<uint8_t>& outRgba) {
    outRgba.assign(static_cast<size_t>(w) * static_cast<size_t>(h) * 4, 0);
    // Subtle studio gradient along V (bottom=strike rail, top=horizon fade)
    for (int y = 0; y < h; ++y) {
        float t = static_cast<float>(y) / std::max(1, h - 1);
        uint8_t r, g, b;
        if (isDark) {
            r = static_cast<uint8_t>(6 + (16 - 6) * (1.0f - t));
            g = static_cast<uint8_t>(8 + (22 - 8) * (1.0f - t));
            b = static_cast<uint8_t>(14 + (38 - 14) * (1.0f - t));
        } else {
            r = static_cast<uint8_t>(230 + (216 - 230) * (1.0f - t));
            g = static_cast<uint8_t>(234 + (223 - 234) * (1.0f - t));
            b = static_cast<uint8_t>(242 + (235 - 242) * (1.0f - t));
        }
        for (int x = 0; x < w; ++x) {
            // Subtle vertical lane markers for black key gaps
            float u = static_cast<float>(x) / std::max(1, w - 1);
            float octavePos = std::fmod(u * 7.4f, 1.0f);
            float stripe = (std::fabs(octavePos - 0.0f) < 0.008f) ? (isDark ? 9.0f : -10.0f) : 0.0f;
            size_t idx = (static_cast<size_t>(y) * w + x) * 4;
            outRgba[idx + 0] = static_cast<uint8_t>(Clamp(r + stripe, 0.0f, 255.0f));
            outRgba[idx + 1] = static_cast<uint8_t>(Clamp(g + stripe, 0.0f, 255.0f));
            outRgba[idx + 2] = static_cast<uint8_t>(Clamp(b + stripe, 0.0f, 255.0f));
            outRgba[idx + 3] = 255;
        }
    }
}

}  // namespace pianovis::stage3d
