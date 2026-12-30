#include "hand_kinematics.h"

#include <algorithm>
#include <cmath>

namespace pianovis::stage3d {
namespace {

constexpr float kDefaultLeftX = -1.6f;
constexpr float kDefaultRightX = 1.4f;
constexpr float kMinWristSeparation = 1.38f;
constexpr float kRestWristY = 0.62f;
constexpr float kRestWristZ = PianoMetrics::kKeyFrontZ + 0.92f;

void ComputeDesiredHandFromNotes(
    bool isRight,
    const StageSnapshot& snap,
    const HandPoseInput& extPose,
    float& outX,
    float& outBlackDepth,
    float& outRelax,
    std::array<float, 5>& outPress,
    std::array<float, 5>& outSpread,
    bool& outHasActive
) {
    outPress.fill(0.0f);
    outSpread.fill(0.0f);
    outRelax = 0.0f;
    outBlackDepth = 0.0f;
    outHasActive = false;

    if (snap.hasExternalHandPoses && extPose.present) {
        outX = extPose.wristX;
        outBlackDepth = Clamp(extPose.blackShift, -0.45f, 0.25f);
        outRelax = extPose.pedalRelaxed ? 1.0f : 0.0f;
        for (int f = 0; f < 5; ++f) {
            outPress[f] = Clamp(extPose.fingerPress[f], 0.0f, 1.0f);
            if (outPress[f] > 0.02f) outHasActive = true;
            if (extPose.fingerMidis[f] > 0) {
                const auto& sp = PianoMetrics::SpecForMidi(extPose.fingerMidis[f]);
                outSpread[f] = Clamp((sp.x - outX) * 0.22f, -0.32f, 0.32f);
                if (sp.isBlack) outBlackDepth = std::min(outBlackDepth, -0.24f);
            }
        }
        return;
    }

    // Derive natural pose directly from active & imminent notes for that hand
    float sumX = 0.0f;
    int count = 0;
    int blackCount = 0;
    float upcomingSumX = 0.0f;
    int upcomingCount = 0;

    for (const auto& n : snap.notes) {
        if (n.isRightHand != isRight) continue;
        if (n.midi < PianoMetrics::kMinMidi || n.midi > PianoMetrics::kMaxMidi) continue;
        const auto& sp = PianoMetrics::SpecForMidi(n.midi);
        bool active = n.isActive || (n.startBeat <= snap.currentBeat && (n.startBeat + n.durationBeats) > snap.currentBeat);
        if (active) {
            sumX += sp.x;
            ++count;
            if (sp.isBlack) ++blackCount;
            int fIdx = std::max(0, std::min(4, n.finger - 1));
            float vel = Clamp(n.velocity, 0.2f, 1.0f);
            outPress[fIdx] = std::max(outPress[fIdx], 0.65f + vel * 0.35f);
            outHasActive = true;
        } else if (n.startBeat > snap.currentBeat && n.startBeat <= snap.currentBeat + 1.5) {
            upcomingSumX += sp.x;
            ++upcomingCount;
        }
    }

    if (count > 0) {
        outX = sumX / static_cast<float>(count);
        outBlackDepth = (blackCount > 0) ? -0.26f : 0.0f;
        // Relaxed lift when pedal sustains long held notes
        if (snap.pedalActive && !snap.isPlaying) {
            outRelax = 0.35f;
        }
        for (const auto& n : snap.notes) {
            if (n.isRightHand != isRight) continue;
            bool active = n.isActive || (n.startBeat <= snap.currentBeat && (n.startBeat + n.durationBeats) > snap.currentBeat);
            if (!active) continue;
            int fIdx = std::max(0, std::min(4, n.finger - 1));
            const auto& sp = PianoMetrics::SpecForMidi(n.midi);
            outSpread[fIdx] = Clamp((sp.x - outX) * 0.22f, -0.32f, 0.32f);
        }
    } else if (upcomingCount > 0) {
        outX = upcomingSumX / static_cast<float>(upcomingCount);
        outRelax = snap.pedalActive ? 0.65f : 0.40f;
    } else {
        outX = isRight ? std::max(0.8f, snap.songCenterX + 1.15f) : std::min(-0.8f, snap.songCenterX - 1.15f);
        outRelax = 0.85f;
    }
}

}  // namespace

HandKinematicsSolver::HandKinematicsSolver() {
    left_.isRight = false;
    right_.isRight = true;
    left_.wristPos = {kDefaultLeftX, kRestWristY, kRestWristZ};
    right_.wristPos = {kDefaultRightX, kRestWristY, kRestWristZ};
    left_.targetWristPos = left_.wristPos;
    right_.targetWristPos = right_.wristPos;
    left_.skinningMatrices.fill(Mat4::Identity());
    right_.skinningMatrices.fill(Mat4::Identity());
}

void HandKinematicsSolver::configure(const HandRigData& leftRig, const HandRigData& rightRig) {
    leftRig_ = &leftRig;
    rightRig_ = &rightRig;
    left_.localMatrices.assign(leftRig.nodes.size(), Mat4::Identity());
    left_.globalMatrices.assign(leftRig.nodes.size(), Mat4::Identity());
    right_.localMatrices.assign(rightRig.nodes.size(), Mat4::Identity());
    right_.globalMatrices.assign(rightRig.nodes.size(), Mat4::Identity());
    computeSkinning(left_, leftRig);
    computeSkinning(right_, rightRig);
}

void HandKinematicsSolver::update(
    float dt,
    const StageSnapshot& snap,
    const StageSettings& settings,
    const PianoGeometry& keyboard
) {
    if (!leftRig_ || !rightRig_) return;

    // Resolve desired wrist X first so we can separate LH/RH wrists cleanly (zero overlap/clipping!)
    float lx = kDefaultLeftX, rx = kDefaultRightX;
    float lBlack = 0, rBlack = 0, lRelax = 0, rRelax = 0;
    std::array<float, 5> lPress{}, rPress{}, lSpread{}, rSpread{};
    bool lActive = false, rActive = false;

    ComputeDesiredHandFromNotes(false, snap, snap.leftHand, lx, lBlack, lRelax, lPress, lSpread, lActive);
    ComputeDesiredHandFromNotes(true, snap, snap.rightHand, rx, rBlack, rRelax, rPress, rSpread, rActive);

    if (settings.handMode == HandMode::Both && settings.showHands) {
        if (rx - lx < kMinWristSeparation) {
            float mid = 0.5f * (lx + rx);
            lx = mid - kMinWristSeparation * 0.5f;
            rx = mid + kMinWristSeparation * 0.5f;
        }
    }

    solveSingleHand(dt, left_, *leftRig_, snap, settings, keyboard, PianoMetrics::KeyMinX() + 0.5f, rx - kMinWristSeparation);
    solveSingleHand(dt, right_, *rightRig_, snap, settings, keyboard, lx + kMinWristSeparation, PianoMetrics::KeyMaxX() - 0.5f);

    // Post-smoothing separation clamp so wrists never briefly overlap during rapid crossings
    if (settings.handMode == HandMode::Both && settings.showHands &&
        left_.opacity > 0.01f && right_.opacity > 0.01f &&
        (right_.wristPos.x - left_.wristPos.x) < kMinWristSeparation) {
        float mid = 0.5f * (left_.wristPos.x + right_.wristPos.x);
        left_.wristPos.x = Clamp(mid - kMinWristSeparation * 0.5f, PianoMetrics::KeyMinX() + 0.5f, PianoMetrics::KeyMaxX() - 0.5f - kMinWristSeparation);
        right_.wristPos.x = Clamp(left_.wristPos.x + kMinWristSeparation, PianoMetrics::KeyMinX() + 0.5f + kMinWristSeparation, PianoMetrics::KeyMaxX() - 0.5f);
        auto updateRoot = [](HandRuntimeState& st, const HandRigData& rig) {
            Quat worldTilt = Quat::FromAxisAngle({1.0f, 0.0f, 0.0f}, st.pitchTilt);
            Quat finalRot = worldTilt * rig.restAlignRot;
            Vec3 offset = finalRot.Rotate(-rig.wristRestPos * rig.handScale);
            st.rootModelMatrix = Mat4::FromTRS(st.wristPos + offset, finalRot,
                {rig.handScale, rig.handScale, rig.handScale});
        };
        updateRoot(left_, *leftRig_);
        updateRoot(right_, *rightRig_);
    }
}

void HandKinematicsSolver::solveSingleHand(
    float dt,
    HandRuntimeState& state,
    const HandRigData& rig,
    const StageSnapshot& snap,
    const StageSettings& settings,
    const PianoGeometry& keyboard,
    float forcedMinX,
    float forcedMaxX
) {
    bool enabled = settings.showHands &&
        ((state.isRight && settings.handMode != HandMode::Left) ||
         (!state.isRight && settings.handMode != HandMode::Right));

    float desiredOpacity = enabled ? 1.0f : 0.0f;
    float opRate = 1.0f - std::exp(-dt / 0.14f);
    state.opacity += (desiredOpacity - state.opacity) * opRate;
    if (std::fabs(state.opacity - desiredOpacity) < 0.004f) state.opacity = desiredOpacity;
    if (state.opacity < 0.01f) return;

    float targetX = 0.0f;
    float targetBlack = 0.0f;
    float targetRelax = 0.0f;
    std::array<float, 5> targetPress{};
    std::array<float, 5> targetSpread{};
    bool hasActive = false;

    ComputeDesiredHandFromNotes(
        state.isRight,
        snap,
        state.isRight ? snap.rightHand : snap.leftHand,
        targetX, targetBlack, targetRelax, targetPress, targetSpread, hasActive
    );

    if (forcedMinX < forcedMaxX) {
        targetX = Clamp(targetX, forcedMinX, forcedMaxX);
    }

    // Damp wrist motion smoothly
    float wristTau = hasActive ? 0.065f : 0.11f;
    float wRate = 1.0f - std::exp(-dt / wristTau);
    float relaxRate = 1.0f - std::exp(-dt / 0.12f);

    state.blackDepth += (targetBlack - state.blackDepth) * wRate;
    state.pedalLift += (targetRelax - state.pedalLift) * relaxRate;

    float targetY = kRestWristY + state.pedalLift * 0.14f + (hasActive ? -0.04f : 0.04f);
    float targetZ = kRestWristZ + state.blackDepth + state.pedalLift * 0.09f;

    // Subtle press dip tied to active key surface
    if (hasActive) {
        float dipSum = 0.0f;
        int dipCnt = 0;
        for (const auto& n : snap.notes) {
            if (n.isRightHand != state.isRight) continue;
            bool active = n.isActive || (n.startBeat <= snap.currentBeat && (n.startBeat + n.durationBeats) > snap.currentBeat);
            if (!active) continue;
            dipSum += keyboard.keyDipOffsetY(n.midi);
            ++dipCnt;
        }
        if (dipCnt > 0) targetY += (dipSum / static_cast<float>(dipCnt)) * 0.35f;
    }

    state.targetWristPos = {targetX, targetY, targetZ};
    state.wristPos = Mix(state.wristPos, state.targetWristPos, wRate);

    float targetRim = hasActive ? 0.42f : 0.10f;
    state.rimBoost += (targetRim - state.rimBoost) * (1.0f - std::exp(-dt / 0.09f));

    // Smooth finger flexion & splay
    float fAttack = 1.0f - std::exp(-dt / 0.032f);
    float fRelease = 1.0f - std::exp(-dt / 0.060f);
    for (int f = 0; f < 5; ++f) {
        float fr = targetPress[f] > state.fingerPress[f] ? fAttack : fRelease;
        state.fingerPress[f] += (targetPress[f] - state.fingerPress[f]) * fr;
        state.fingerSpread[f] += (targetSpread[f] - state.fingerSpread[f]) * wRate;
        // Rest arch curl vs active strike curl
        float baseCurl = (f == 0) ? 0.14f : (0.20f + 0.03f * static_cast<float>(f));
        float pressCurl = (f == 0) ? 0.18f : 0.36f;
        state.fingerCurl[f] = baseCurl + state.fingerPress[f] * pressCurl - state.pedalLift * 0.08f;
    }

    // Gentle wrist pitch tilt when pedal relaxes
    float desiredTilt = -0.06f + state.pedalLift * 0.11f;
    state.pitchTilt += (desiredTilt - state.pitchTilt) * relaxRate;

    computeSkinning(state, rig);
}

void HandKinematicsSolver::computeSkinning(HandRuntimeState& state, const HandRigData& rig) {
    size_t nCount = rig.nodes.size();
    if (nCount == 0) return;
    if (state.localMatrices.size() != nCount) state.localMatrices.assign(nCount, Mat4::Identity());
    if (state.globalMatrices.size() != nCount) state.globalMatrices.assign(nCount, Mat4::Identity());

    for (size_t i = 0; i < nCount; ++i) {
        const auto& nd = rig.nodes[i];
        Quat rot = nd.restRotation;
        state.localMatrices[i] = Mat4::FromTRS(nd.restTranslation, rot, nd.restScale);
    }

    // Apply coupled-arc finger flexion & splay on MCP / PIP / DIP joints
    float sign = rig.isRight ? 1.0f : -1.0f;
    for (int f = 0; f < 5; ++f) {
        float curl = state.fingerCurl[f];
        float spread = state.fingerSpread[f];
        float mcpCurl = curl * (f == 0 ? 0.72f : 1.05f);
        float pipCurl = curl * (f == 0 ? 0.55f : 0.85f);
        float dipCurl = curl * (f == 0 ? 0.42f : 0.58f);

        int n0 = rig.fingerNodeIndices[f][0];
        int n1 = rig.fingerNodeIndices[f][1];
        int n2 = rig.fingerNodeIndices[f][2];
        if (n0 >= 0 && static_cast<size_t>(n0) < nCount) {
            const auto& nd = rig.nodes[n0];
            Quat qYaw = Quat::FromAxisAngle({0.0f, 1.0f, 0.0f}, spread * (f == 0 ? 0.7f : 0.85f) * -sign);
            Quat qFlex = Quat::FromAxisAngle({1.0f, 0.0f, 0.0f}, -mcpCurl);
            state.localMatrices[n0] = Mat4::FromTRS(nd.restTranslation, qYaw * nd.restRotation * qFlex, nd.restScale);
        }
        if (n1 >= 0 && static_cast<size_t>(n1) < nCount) {
            const auto& nd = rig.nodes[n1];
            Quat qFlex = Quat::FromAxisAngle({1.0f, 0.0f, 0.0f}, -pipCurl);
            state.localMatrices[n1] = Mat4::FromTRS(nd.restTranslation, nd.restRotation * qFlex, nd.restScale);
        }
        if (n2 >= 0 && static_cast<size_t>(n2) < nCount) {
            const auto& nd = rig.nodes[n2];
            Quat qFlex = Quat::FromAxisAngle({1.0f, 0.0f, 0.0f}, -dipCurl);
            state.localMatrices[n2] = Mat4::FromTRS(nd.restTranslation, nd.restRotation * qFlex, nd.restScale);
        }
    }

    // Evaluate node hierarchy globals with explicit cycle & depth guard
    std::vector<uint8_t> visitState(nCount, 0); // 0=unvisited, 1=visiting, 2=done
    auto evalNode = [&](auto&& self, int idx, size_t depth) -> void {
        if (idx < 0 || static_cast<size_t>(idx) >= nCount || visitState[idx] == 2) return;
        if (visitState[idx] == 1 || depth > nCount) {
            state.globalMatrices[idx] = state.localMatrices[idx];
            visitState[idx] = 2;
            return;
        }
        visitState[idx] = 1;
        int parent = rig.nodes[idx].parentIndex;
        if (parent >= 0 && static_cast<size_t>(parent) < nCount) {
            self(self, parent, depth + 1);
            state.globalMatrices[idx] = state.globalMatrices[parent] * state.localMatrices[idx];
        } else {
            state.globalMatrices[idx] = state.localMatrices[idx];
        }
        visitState[idx] = 2;
    };
    for (size_t i = 0; i < nCount; ++i) {
        evalNode(evalNode, static_cast<int>(i), 0);
    }

    size_t jointCount = std::min<size_t>(rig.jointNodeIndices.size(), kMaxHandJoints);
    for (size_t s = 0; s < jointCount; ++s) {
        int jn = rig.jointNodeIndices[s];
        state.skinningMatrices[s] = state.globalMatrices[jn] * rig.inverseBindMatrices[s];
    }

    // Root transform aligns rest wrist origin to world wristPos with subtle natural pitch tilt
    Quat worldTilt = Quat::FromAxisAngle({1.0f, 0.0f, 0.0f}, state.pitchTilt);
    Quat finalRot = worldTilt * rig.restAlignRot;
    Vec3 offset = finalRot.Rotate(-rig.wristRestPos * rig.handScale);
    state.rootModelMatrix = Mat4::FromTRS(state.wristPos + offset, finalRot,
        {rig.handScale, rig.handScale, rig.handScale});
}

}  // namespace pianovis::stage3d
