#pragma once

#include "stage3d_types.h"

#include <array>
#include <cstdint>
#include <string>
#include <unordered_map>
#include <vector>

struct NativeResourceManager;

namespace pianovis::stage3d {

constexpr int kMaxHandJoints = 32;
constexpr int kHandBoneCount = 25;

struct SkinnedVertex {
    float px = 0.0f, py = 0.0f, pz = 0.0f;
    float nx = 0.0f, ny = 1.0f, nz = 0.0f;
    float u = 0.0f, v = 0.0f;
    uint16_t j0 = 0, j1 = 0, j2 = 0, j3 = 0;
    float w0 = 1.0f, w1 = 0.0f, w2 = 0.0f, w3 = 0.0f;
};

struct HandNodeDef {
    std::string name;
    int parentIndex = -1;
    std::vector<int> children;
    Vec3 restTranslation{};
    Quat restRotation = Quat::Identity();
    Vec3 restScale{1.0f, 1.0f, 1.0f};
};

struct HandRigData {
    bool isRight = true;
    bool isProceduralFallback = true;
    float handScale = 11.8f;

    std::vector<SkinnedVertex> vertices;
    std::vector<uint16_t> indices;

    std::vector<HandNodeDef> nodes;
    std::vector<int> jointNodeIndices;
    std::vector<Mat4> inverseBindMatrices;
    std::unordered_map<std::string, int> jointSlotByName;
    std::unordered_map<std::string, int> nodeIndexByName;

    int armatureNodeIndex = 0;
    int wristNodeIndex = -1;
    int wristJointSlot = -1;
    Vec3 wristRestPos{};
    Quat wristRestRot = Quat::Identity();
    Quat restAlignRot = Quat::Identity();
    std::array<std::array<int, 4>, 5> fingerNodeIndices{}; // [finger 0..4][phalanx 0..3]
};

/**
 * Loads rawfile/NativeData/models/hands/{left,right}.glb via OH_ResourceManager.
 * Pure C++17 GLB v2 parser with full bounds checks; falls back cleanly to an
 * articulated 25-bone capsule crystal hand rig if the asset is missing or invalid.
 */
HandRigData LoadHandRig(const NativeResourceManager* resMgr, bool isRight);

/**
 * Parses a raw GLB v2 byte buffer directly (exposed for testing/reuse).
 */
bool ParseHandGLB(const uint8_t* data, size_t size, bool isRight, HandRigData& outRig);

/**
 * Builds the clean articulated 25-bone procedural crystal hand fallback.
 */
HandRigData BuildProceduralHandRig(bool isRight);

}  // namespace pianovis::stage3d
