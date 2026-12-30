#include "glb_loader.h"
#include "hand_kinematics.h"
#include "rawfile/raw_file_manager.h"

#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <fstream>
#include <random>
#include <string>
#include <vector>

using namespace pianovis::stage3d;

namespace {

int gFailures = 0;

void Check(bool cond, const char* msg) {
    if (!cond) {
        std::fprintf(stderr, "[FAIL] %s\n", msg);
        ++gFailures;
    }
}

void PushU32(std::vector<uint8_t>& out, uint32_t v) {
    out.push_back(static_cast<uint8_t>(v & 0xFF));
    out.push_back(static_cast<uint8_t>((v >> 8) & 0xFF));
    out.push_back(static_cast<uint8_t>((v >> 16) & 0xFF));
    out.push_back(static_cast<uint8_t>((v >> 24) & 0xFF));
}

void PushF32(std::vector<uint8_t>& out, float v) {
    uint32_t u = 0;
    std::memcpy(&u, &v, 4);
    PushU32(out, u);
}

std::vector<uint8_t> PackGLB(const std::string& json, const std::vector<uint8_t>& bin) {
    std::string j = json;
    while (j.size() % 4 != 0) j.push_back(' ');
    std::vector<uint8_t> b = bin;
    while (b.size() % 4 != 0) b.push_back(0);
    uint32_t total = static_cast<uint32_t>(12 + 8 + j.size() + 8 + b.size());
    std::vector<uint8_t> glb;
    glb.reserve(total);
    PushU32(glb, 0x46546C67u); // "glTF"
    PushU32(glb, 2u);
    PushU32(glb, total);
    PushU32(glb, static_cast<uint32_t>(j.size()));
    PushU32(glb, 0x4E4F534Au); // "JSON"
    glb.insert(glb.end(), j.begin(), j.end());
    PushU32(glb, static_cast<uint32_t>(b.size()));
    PushU32(glb, 0x004E4942u); // "BIN\0"
    glb.insert(glb.end(), b.begin(), b.end());
    return glb;
}

std::vector<uint8_t> ReadFile(const std::string& path) {
    std::ifstream in(path, std::ios::binary);
    if (!in) return {};
    return std::vector<uint8_t>((std::istreambuf_iterator<char>(in)), std::istreambuf_iterator<char>());
}

bool IsFiniteVec3(const Vec3& v) {
    return std::isfinite(v.x) && std::isfinite(v.y) && std::isfinite(v.z);
}

bool IsFiniteQuat(const Quat& q) {
    return std::isfinite(q.x) && std::isfinite(q.y) && std::isfinite(q.z) && std::isfinite(q.w);
}

bool IsFiniteMat4(const Mat4& m) {
    for (float f : m.m) {
        if (!std::isfinite(f)) return false;
    }
    return true;
}

void ValidateRig(const HandRigData& rig, const char* label, bool expectReal) {
    if (expectReal) {
        Check(!rig.isProceduralFallback, (std::string(label) + ": expected real GLB, got fallback").c_str());
    }
    Check(!rig.vertices.empty(), (std::string(label) + ": vertices non-empty").c_str());
    Check(!rig.indices.empty() && rig.indices.size() % 3 == 0, (std::string(label) + ": indices valid triangles").c_str());
    Check(rig.jointNodeIndices.size() >= 21 && rig.jointNodeIndices.size() <= kMaxHandJoints,
          (std::string(label) + ": joint count in [21,32]").c_str());
    Check(rig.inverseBindMatrices.size() == rig.jointNodeIndices.size(),
          (std::string(label) + ": IBM count matches joints").c_str());

    size_t badVerts = 0, badWeights = 0, badJoints = 0, badIdxs = 0, badIbms = 0, badNodes = 0;
    for (const auto& v : rig.vertices) {
        if (!std::isfinite(v.px) || !std::isfinite(v.py) || !std::isfinite(v.pz) ||
            !std::isfinite(v.nx) || !std::isfinite(v.ny) || !std::isfinite(v.nz) ||
            !std::isfinite(v.u) || !std::isfinite(v.v)) {
            ++badVerts;
        }
        float wsum = v.w0 + v.w1 + v.w2 + v.w3;
        if (!std::isfinite(wsum) || !std::isfinite(v.w0) || !std::isfinite(v.w1) ||
            !std::isfinite(v.w2) || !std::isfinite(v.w3) || wsum < 0.99f || wsum > 1.01f) {
            ++badWeights;
        }
        if (v.j0 >= rig.jointNodeIndices.size() || v.j1 >= rig.jointNodeIndices.size() ||
            v.j2 >= rig.jointNodeIndices.size() || v.j3 >= rig.jointNodeIndices.size()) {
            ++badJoints;
        }
    }
    for (uint16_t idx : rig.indices) {
        if (idx >= rig.vertices.size()) ++badIdxs;
    }
    for (const auto& m : rig.inverseBindMatrices) {
        if (!IsFiniteMat4(m)) ++badIbms;
    }
    for (const auto& nd : rig.nodes) {
        if (!IsFiniteVec3(nd.restTranslation) || !IsFiniteQuat(nd.restRotation) || !IsFiniteVec3(nd.restScale)) {
            ++badNodes;
        }
    }
    Check(badVerts == 0, (std::string(label) + ": zero NaN/Inf vertices").c_str());
    Check(badWeights == 0, (std::string(label) + ": all weights finite & normalized").c_str());
    Check(badJoints == 0, (std::string(label) + ": all joint indices in bounds").c_str());
    Check(badIdxs == 0, (std::string(label) + ": all triangle indices in bounds").c_str());
    Check(badIbms == 0, (std::string(label) + ": zero NaN/Inf IBMs").c_str());
    Check(badNodes == 0, (std::string(label) + ": zero NaN/Inf node transforms").c_str());

    std::printf("[glb] %s: fallback=%d verts=%zu idxs=%zu nodes=%zu joints=%zu ibms=%zu\n",
        label, rig.isProceduralFallback, rig.vertices.size(), rig.indices.size(),
        rig.nodes.size(), rig.jointNodeIndices.size(), rig.inverseBindMatrices.size());
}

// Build a minimal valid rigged GLB with customizable joint index, weights, or float values.
std::vector<uint8_t> BuildCraftedRigGLB(
    uint8_t jointIdx0,
    float w0, float w1, float w2, float w3,
    float posX,
    const std::string& extraCountOverride = "",
    bool cyclicNodes = false
) {
    // 25 bones needed: wrist + 5*4 finger bones (actually 21 unique names).
    const char* names[21] = {
        "wrist",
        "thumb-metacarpal", "thumb-phalanx-proximal", "thumb-phalanx-distal", "thumb-tip",
        "index-finger-phalanx-proximal", "index-finger-phalanx-intermediate", "index-finger-phalanx-distal", "index-finger-tip",
        "middle-finger-phalanx-proximal", "middle-finger-phalanx-intermediate", "middle-finger-phalanx-distal", "middle-finger-tip",
        "ring-finger-phalanx-proximal", "ring-finger-phalanx-intermediate", "ring-finger-phalanx-distal", "ring-finger-tip",
        "pinky-finger-phalanx-proximal", "pinky-finger-phalanx-intermediate", "pinky-finger-phalanx-distal", "pinky-finger-tip"
    };

    std::vector<uint8_t> bin;
    // bv0: POSITION (3 verts * 12 bytes = 36)
    PushF32(bin, posX); PushF32(bin, 0.0f); PushF32(bin, 0.0f);
    PushF32(bin, 0.1f); PushF32(bin, 0.0f); PushF32(bin, 0.0f);
    PushF32(bin, 0.0f); PushF32(bin, 0.1f); PushF32(bin, 0.0f);
    // bv1: NORMAL (36 bytes) at offset 36
    for (int i = 0; i < 3; ++i) { PushF32(bin, 0.0f); PushF32(bin, 0.0f); PushF32(bin, 1.0f); }
    // bv2: JOINTS_0 ubyte4 (12 bytes) at offset 72
    bin.push_back(jointIdx0); bin.push_back(0); bin.push_back(0); bin.push_back(0);
    bin.push_back(0); bin.push_back(0); bin.push_back(0); bin.push_back(0);
    bin.push_back(0); bin.push_back(0); bin.push_back(0); bin.push_back(0);
    // bv3: WEIGHTS_0 float4 (48 bytes) at offset 84
    PushF32(bin, w0); PushF32(bin, w1); PushF32(bin, w2); PushF32(bin, w3);
    for (int i = 0; i < 2; ++i) { PushF32(bin, 1.0f); PushF32(bin, 0.0f); PushF32(bin, 0.0f); PushF32(bin, 0.0f); }
    // bv4: indices u16 (6 bytes -> pad to 8) at offset 132
    bin.push_back(0); bin.push_back(0);
    bin.push_back(1); bin.push_back(0);
    bin.push_back(2); bin.push_back(0);
    bin.push_back(0); bin.push_back(0);
    // bv5: IBMs (21 * 64 = 1344 bytes) at offset 140
    for (int j = 0; j < 21; ++j) {
        for (int k = 0; k < 16; ++k) PushF32(bin, (k % 5 == 0) ? 1.0f : 0.0f);
    }

    std::string nodesJson = "[";
    for (int i = 0; i < 21; ++i) {
        if (i > 0) nodesJson += ",";
        nodesJson += "{\"name\":\"";
        nodesJson += names[i];
        nodesJson += "\"";
        if (cyclicNodes && i == 0) nodesJson += ",\"children\":[1]";
        if (cyclicNodes && i == 1) nodesJson += ",\"children\":[0]";
        nodesJson += "}";
    }
    nodesJson += "]";

    std::string countField = extraCountOverride.empty() ? "3" : extraCountOverride;
    std::string json =
        "{\"nodes\":" + nodesJson + ","
        "\"meshes\":[{\"primitives\":[{\"attributes\":{\"POSITION\":0,\"NORMAL\":1,\"JOINTS_0\":2,\"WEIGHTS_0\":3},\"indices\":4}]}],"
        "\"skins\":[{\"inverseBindMatrices\":5,\"joints\":[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20]}],"
        "\"bufferViews\":["
        "{\"buffer\":0,\"byteOffset\":0,\"byteLength\":36},"
        "{\"buffer\":0,\"byteOffset\":36,\"byteLength\":36},"
        "{\"buffer\":0,\"byteOffset\":72,\"byteLength\":12},"
        "{\"buffer\":0,\"byteOffset\":84,\"byteLength\":48},"
        "{\"buffer\":0,\"byteOffset\":132,\"byteLength\":6},"
        "{\"buffer\":0,\"byteOffset\":140,\"byteLength\":1344}"
        "],"
        "\"accessors\":["
        "{\"bufferView\":0,\"componentType\":5126,\"count\":" + countField + ",\"type\":\"VEC3\"},"
        "{\"bufferView\":1,\"componentType\":5126,\"count\":3,\"type\":\"VEC3\"},"
        "{\"bufferView\":2,\"componentType\":5121,\"count\":3,\"type\":\"VEC4\"},"
        "{\"bufferView\":3,\"componentType\":5126,\"count\":3,\"type\":\"VEC4\"},"
        "{\"bufferView\":4,\"componentType\":5123,\"count\":3,\"type\":\"SCALAR\"},"
        "{\"bufferView\":5,\"componentType\":5126,\"count\":21,\"type\":\"MAT4\"}"
        "]}";
    return PackGLB(json, bin);
}

}  // namespace

int main(int argc, char** argv) {
    const std::string rawRoot = argc > 1
        ? argv[1]
        : "harmony/entry/src/main/resources/rawfile";

    NativeResourceManager resMgr{rawRoot};

    // 1. Real left.glb & right.glb
    HandRigData leftRig = LoadHandRig(&resMgr, false);
    HandRigData rightRig = LoadHandRig(&resMgr, true);
    ValidateRig(leftRig, "real left.glb", true);
    ValidateRig(rightRig, "real right.glb", true);

    // 2. Fallback procedural rig when resMgr is nullptr
    HandRigData fbL = LoadHandRig(nullptr, false);
    HandRigData fbR = LoadHandRig(nullptr, true);
    Check(fbL.isProceduralFallback && fbR.isProceduralFallback, "null resMgr returns fallback");
    ValidateRig(fbL, "procedural left", false);
    ValidateRig(fbR, "procedural right", false);

    // 3. Truncated headers, invalid magic, wrong version, corrupted chunk lengths
    HandRigData tmp;
    Check(!ParseHandGLB(nullptr, 0, true, tmp), "null buffer rejected");
    Check(!ParseHandGLB(nullptr, 100, true, tmp), "null ptr nonzero size rejected");
    std::vector<uint8_t> leftBytes = ReadFile(rawRoot + "/NativeData/models/hands/left.glb");
    std::vector<uint8_t> rightBytes = ReadFile(rawRoot + "/NativeData/models/hands/right.glb");
    Check(!leftBytes.empty() && !rightBytes.empty(), "read raw left/right GLB bytes");

    for (size_t len = 0; len < 64; ++len) {
        std::vector<uint8_t> t(leftBytes.begin(), leftBytes.begin() + std::min(len, leftBytes.size()));
        Check(!ParseHandGLB(t.data(), t.size(), false, tmp), "truncated GLB header rejected");
    }

    // Invalid magic
    {
        auto bad = leftBytes;
        bad[0] = 'X';
        Check(!ParseHandGLB(bad.data(), bad.size(), false, tmp), "invalid magic rejected");
    }
    // Invalid version
    {
        auto bad = leftBytes;
        bad[4] = 1;
        Check(!ParseHandGLB(bad.data(), bad.size(), false, tmp), "invalid version rejected");
    }
    // totalLen > size
    {
        auto bad = leftBytes;
        bad[8] = 0xFF; bad[9] = 0xFF; bad[10] = 0xFF; bad[11] = 0x7F;
        Check(!ParseHandGLB(bad.data(), bad.size(), false, tmp), "overflow totalLen rejected");
    }
    // totalLen < 20
    {
        auto bad = leftBytes;
        bad[8] = 12; bad[9] = 0; bad[10] = 0; bad[11] = 0;
        Check(!ParseHandGLB(bad.data(), bad.size(), false, tmp), "totalLen < 20 rejected");
    }
    // Huge corrupted chunk lengths (0xFFFFFFFF, 0x80000000)
    {
        auto bad = leftBytes;
        bad[12] = 0xFF; bad[13] = 0xFF; bad[14] = 0xFF; bad[15] = 0xFF;
        Check(!ParseHandGLB(bad.data(), bad.size(), false, tmp), "chunkLen 0xFFFFFFFF rejected");
        bad[12] = 0x00; bad[13] = 0x00; bad[14] = 0x00; bad[15] = 0x80;
        Check(!ParseHandGLB(bad.data(), bad.size(), false, tmp), "chunkLen 0x80000000 rejected");
    }

    // Deeply nested JSON (depth 2000)
    {
        std::string deep(2000, '[');
        deep += std::string(2000, ']');
        auto g = PackGLB(deep, {0, 0, 0, 0});
        Check(!ParseHandGLB(g.data(), g.size(), false, tmp), "deeply nested JSON rejected");
    }

    // Out-of-range joint index (255) — parser clamps cleanly, validate no OOB!
    {
        auto g = BuildCraftedRigGLB(255, 1.0f, 0.0f, 0.0f, 0.0f, 0.0f);
        bool ok = ParseHandGLB(g.data(), g.size(), true, tmp);
        if (ok) {
            ValidateRig(tmp, "crafted OOB jointIdx=255 (clamped)", false);
        }
    }

    // Negative / overflow counts & offsets
    {
        const char* badCounts[] = {"-1", "2147483647", "-2147483648", "1e30", "1e309"};
        for (const char* bc : badCounts) {
            auto g = BuildCraftedRigGLB(0, 1.0f, 0.0f, 0.0f, 0.0f, 0.0f, bc);
            bool ok = ParseHandGLB(g.data(), g.size(), true, tmp);
            Check(!ok, (std::string("crafted bad count rejected: ") + bc).c_str());
        }
    }

    // NaN / Inf in POSITION and WEIGHTS_0
    {
        float nanF = std::numeric_limits<float>::quiet_NaN();
        float infF = std::numeric_limits<float>::infinity();
        auto gNan = BuildCraftedRigGLB(0, nanF, 0.0f, 0.0f, 0.0f, nanF);
        bool okNan = ParseHandGLB(gNan.data(), gNan.size(), true, tmp);
        if (okNan) {
            bool allFinite = true;
            for (const auto& v : tmp.vertices) {
                if (!std::isfinite(v.px) || !std::isfinite(v.w0)) allFinite = false;
            }
            if (!allFinite) {
                std::fprintf(stderr, "[BUG] ParseHandGLB accepted NaN POSITION/WEIGHTS_0!\n");
                ++gFailures;
            }
        }
        auto gInf = BuildCraftedRigGLB(0, infF, 0.0f, 0.0f, 0.0f, infF);
        bool okInf = ParseHandGLB(gInf.data(), gInf.size(), true, tmp);
        if (okInf) {
            bool allFinite = true;
            for (const auto& v : tmp.vertices) {
                if (!std::isfinite(v.px) || !std::isfinite(v.w0)) allFinite = false;
            }
            if (!allFinite) {
                std::fprintf(stderr, "[BUG] ParseHandGLB accepted Inf POSITION/WEIGHTS_0 (w0*inv -> NaN)!\n");
                ++gFailures;
            }
        }
    }

    // Check cyclic parentIndex detection (DO NOT invoke if parser doesn't guard cycles — check directly!)
    {
        auto gCycle = BuildCraftedRigGLB(0, 1.0f, 0.0f, 0.0f, 0.0f, 0.0f, "", true);
        bool okCycle = ParseHandGLB(gCycle.data(), gCycle.size(), true, tmp);
        if (okCycle && tmp.nodes.size() >= 2 &&
            tmp.nodes[0].parentIndex == 1 && tmp.nodes[1].parentIndex == 0) {
            std::fprintf(stderr, "[BUG] ParseHandGLB accepted cyclic node graph (node 0 <-> node 1); HandKinematicsSolver::computeSkinning would stack-overflow!\n");
            ++gFailures;
        }
    }

    // 4. Random bit-flip & truncation fuzz on real left.glb / right.glb (500 iterations)
    std::mt19937 rng(0xBADA55u);
    int mutAccepted = 0, mutRejected = 0;
    for (int i = 0; i < 500; ++i) {
        std::vector<uint8_t> mut = (i % 2 == 0) ? leftBytes : rightBytes;
        int flips = 1 + static_cast<int>(rng() % 8);
        for (int f = 0; f < flips; ++f) {
            size_t idx = rng() % mut.size();
            mut[idx] ^= static_cast<uint8_t>(1u << (rng() % 8));
        }
        if (i % 5 == 0) {
            mut.resize(rng() % mut.size());
        }
        HandRigData fuzzRig;
        if (ParseHandGLB(mut.data(), mut.size(), (i % 2 != 0), fuzzRig)) {
            ++mutAccepted;
            // Any accepted rig MUST have valid in-bounds indices & joint indices
            for (uint16_t ix : fuzzRig.indices) {
                Check(ix < fuzzRig.vertices.size(), "fuzz accepted rig index in bounds");
            }
            for (const auto& v : fuzzRig.vertices) {
                Check(v.j0 < fuzzRig.jointNodeIndices.size(), "fuzz accepted rig j0 in bounds");
            }
        } else {
            ++mutRejected;
        }
    }
    std::printf("[glb] Mutation fuzz: 500 ran, %d rejected, %d accepted\n", mutRejected, mutAccepted);

    // 5. Completely random garbage buffers (200 iterations)
    for (int i = 0; i < 200; ++i) {
        std::vector<uint8_t> garbage((rng() % 1024) + 1);
        for (auto& b : garbage) b = static_cast<uint8_t>(rng() & 0xFF);
        ParseHandGLB(garbage.data(), garbage.size(), false, tmp);
    }
    std::printf("[glb] Garbage fuzz: 200 ran (0 crashes)\n");

    if (gFailures == 0) {
        std::printf("[PASS] test_glb_stress: 0 failures\n");
        return 0;
    }
    std::fprintf(stderr, "[FAIL] test_glb_stress: %d failures\n", gFailures);
    return 1;
}
