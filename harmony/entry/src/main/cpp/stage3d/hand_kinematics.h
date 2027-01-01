#pragma once

#include "glb_loader.h"
#include "piano_geometry.h"
#include "stage3d_types.h"

#include <array>
#include <vector>

namespace pianovis::stage3d {

struct FingerChainData {
    int finger = 1; // 1..5
    bool isThumb = false;
    bool valid = false;
    std::array<int, 4> boneNodeIndices{{-1, -1, -1, -1}};
    std::array<int, 4> jointSlots{{-1, -1, -1, -1}};
    std::array<Vec3, 4> restPosAligned{};
    std::array<Quat, 4> restQuatArm{};
    std::array<Vec3, 3> restDirAligned{};
    float l0 = 0.03f;
    float l1 = 0.025f;
    float l2 = 0.015f;
    float restYaw = 0.0f;
    float gamma = 0.46f;
    float uMax = 1.25f;
    std::array<float, 65> reachLut{};
};

struct HandRuntimeState {
    bool isRight = true;
    bool poseInitialized = false;
    Vec3 wristPos{};
    Vec3 targetWristPos{};
    float opacity = 0.0f;
    float rimBoost = 0.1f;
    float blackDepth = 0.0f;
    float pedalLift = 0.0f;
    float pitchTilt = 0.06f;
    float rollTilt = 0.0f;
    float yawTilt = 0.0f;
    float spreadX = 1.0f;
    std::array<float, 5> fingerCurl{};
    std::array<float, 5> fingerPress{};
    std::array<float, 5> fingerSpread{};
    std::array<Vec3, 5> currentTipLocal{};
    std::array<Vec3, 5> fingerTipWorld{};
    std::array<bool, 5> fingerActive{};

    std::vector<Vec3> boneCurPos;
    std::vector<Quat> boneCurQuat;
    std::vector<Mat4> localMatrices;
    std::vector<Mat4> globalMatrices;
    std::array<Mat4, kMaxHandJoints> skinningMatrices{};
    std::array<FingerChainData, 5> chains{};
    Mat4 rootModelMatrix = Mat4::Identity();
};

/**
 * Kinematic pose solver for both 25-bone translucent crystal hands.
 * Uses the exact coupled-arch 3-segment analytical finger IK solver matching iOS/Android,
 * key-surface clearance over raised black keys, pedal relaxation lift, and LH/RH separation.
 */
class HandKinematicsSolver {
public:
    HandKinematicsSolver();

    void configure(const HandRigData& leftRig, const HandRigData& rightRig);

    void update(
        float dt,
        const StageSnapshot& snap,
        const StageSettings& settings,
        const PianoGeometry& keyboard
    );

    const HandRuntimeState& leftState() const { return left_; }
    const HandRuntimeState& rightState() const { return right_; }

private:
    void initChainsForHand(HandRuntimeState& state, const HandRigData& rig);
    void solveSingleHand(
        float dt,
        HandRuntimeState& state,
        const HandRigData& rig,
        const StageSnapshot& snap,
        const StageSettings& settings,
        const PianoGeometry& keyboard,
        float forcedMinX,
        float forcedMaxX
    );
    Vec3 solveFingerIK(
        HandRuntimeState& state,
        const HandRigData& rig,
        const FingerChainData& chain,
        const Vec3& targetTipAligned,
        bool isActive
    );
    void applyBone(
        HandRuntimeState& state,
        const HandRigData& rig,
        const FingerChainData& chain,
        int localIdx,
        const Vec3& posAligned,
        const Quat& deltaAligned
    );
    void commitSkinMatrices(HandRuntimeState& state, const HandRigData& rig);
    void updateRootMatrix(HandRuntimeState& state, const HandRigData& rig) const;

    const HandRigData* leftRig_ = nullptr;
    const HandRigData* rightRig_ = nullptr;
    HandRuntimeState left_;
    HandRuntimeState right_;
};

}  // namespace pianovis::stage3d
