#pragma once

#include "glb_loader.h"
#include "piano_geometry.h"
#include "stage3d_types.h"

#include <array>
#include <vector>

namespace pianovis::stage3d {

struct HandRuntimeState {
    bool isRight = true;
    Vec3 wristPos{};
    Vec3 targetWristPos{};
    float opacity = 0.0f;
    float rimBoost = 0.1f;
    float blackDepth = 0.0f;
    float pedalLift = 0.0f;
    float pitchTilt = 0.0f;
    std::array<float, 5> fingerCurl{};
    std::array<float, 5> fingerPress{};
    std::array<float, 5> fingerSpread{};

    std::vector<Mat4> localMatrices;
    std::vector<Mat4> globalMatrices;
    std::array<Mat4, kMaxHandJoints> skinningMatrices{};
    Mat4 rootModelMatrix = Mat4::Identity();
};

/**
 * Kinematic pose solver for both 25-bone translucent crystal hands.
 * Drives natural fingertip contact, pedal relaxation lift, black-key depth shift,
 * and dynamic LH/RH wrist separation so hands never overlap or clip.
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

    void computeSkinning(HandRuntimeState& state, const HandRigData& rig);

    const HandRigData* leftRig_ = nullptr;
    const HandRigData* rightRig_ = nullptr;
    HandRuntimeState left_;
    HandRuntimeState right_;
};

}  // namespace pianovis::stage3d
