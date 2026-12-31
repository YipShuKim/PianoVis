#include "hand_kinematics.h"

#include <algorithm>
#include <cmath>

namespace pianovis::stage3d {
namespace {

constexpr float kDefaultLeftX = -1.45f;
constexpr float kDefaultRightX = 1.45f;
constexpr float kMinWristSeparation = PianoMetrics::kWhiteKeyPitch * 6.8f;
constexpr float kPalmMinYOffset = 0.37f;
constexpr float kRestWristY = PianoMetrics::kWhiteKeyTopY + 0.50f; // 0.72f
constexpr float kRestWristZ = PianoMetrics::kKeyFrontZ + 1.20f;    // 1.94f
constexpr float kIdleHoverMarginBase = 0.030f;

constexpr std::array<float, 5> kWhiteStrikeZOffset = {-0.14f, -0.34f, -0.38f, -0.34f, -0.24f};
constexpr std::array<float, 5> kActiveTipYPad = {0.112f, 0.108f, 0.110f, 0.118f, 0.095f};
constexpr std::array<float, 5> kFingerTipSkinRadius = {0.105f, 0.094f, 0.105f, 0.100f, 0.078f};
constexpr std::array<float, 5> kIdleMaxSplayRad = {
    32.0f * kPi / 180.0f,
    14.0f * kPi / 180.0f,
    12.0f * kPi / 180.0f,
    14.0f * kPi / 180.0f,
    18.0f * kPi / 180.0f
};
constexpr std::array<float, 5> kActiveMaxSplayRad = {
    50.0f * kPi / 180.0f,
    27.0f * kPi / 180.0f,
    26.0f * kPi / 180.0f,
    27.0f * kPi / 180.0f,
    33.0f * kPi / 180.0f
};
const std::array<Vec3, 5> kRestCurveLocal = {{
    { 0.016f, -0.006f, -0.077f},
    {-0.004f, -0.014f, -0.068f},
    {-0.007f, -0.017f, -0.073f},
    {-0.014f, -0.014f, -0.068f},
    {-0.014f, -0.010f, -0.056f}
}};

Quat FromEulerYXZ(float pitchX, float yawY, float rollZ) {
    Quat qy = Quat::FromAxisAngle({0.0f, 1.0f, 0.0f}, yawY);
    Quat qx = Quat::FromAxisAngle({1.0f, 0.0f, 0.0f}, pitchX);
    Quat qz = Quat::FromAxisAngle({0.0f, 0.0f, 1.0f}, rollZ);
    return Quat::NormalizeQuat(qy * qx * qz);
}

Quat ShortestArcQuat(const Vec3& fromIn, const Vec3& toIn) {
    Vec3 a = Normalize(fromIn);
    Vec3 b = Normalize(toIn);
    float d = Clamp(Dot(a, b), -1.0f, 1.0f);
    if (d > 0.99999f) return Quat::Identity();
    if (d < -0.99999f) {
        Vec3 ortho = Cross({1.0f, 0.0f, 0.0f}, a);
        if (LengthSq(ortho) < 1e-5f) ortho = Cross({0.0f, 1.0f, 0.0f}, a);
        return Quat::FromAxisAngle(ortho, kPi);
    }
    Vec3 c = Cross(a, b);
    return Quat::NormalizeQuat({c.x, c.y, c.z, 1.0f + d});
}

Vec3 WorldToAlignedLocal(const Vec3& worldPt, const Vec3& palmPos, const Quat& invPalmQuat, float scale, float spreadX) {
    Vec3 localScene = invPalmQuat.Rotate(worldPt - palmPos);
    return {
        localScene.x / (scale * std::max(0.5f, spreadX)),
        localScene.y / scale,
        localScene.z / scale
    };
}

Vec3 AlignedLocalToWorld(const Vec3& localPt, const Vec3& palmPos, const Quat& palmQuat, float scale, float spreadX) {
    Vec3 scaled{
        localPt.x * scale * spreadX,
        localPt.y * scale,
        localPt.z * scale
    };
    return palmPos + palmQuat.Rotate(scaled);
}

// [4] Finger targets describe bones. Correct the outer skin after the final wrist
// placement, without feeding offsets back into the next pose or lifting other digits.
void ClearKeySurfaces(HandRuntimeState& state, const HandRigData& rig, const PianoGeometry& keyboard) {
    if (state.opacity < 0.01f) return;
    std::array<float, kMaxHandJoints> lift{};
    for (const auto& v : rig.vertices) {
        const Vec3 local{v.px, v.py, v.pz};
        const auto& skin = state.skinningMatrices;
        const Vec3 p = state.rootModelMatrix.TransformPoint(
            skin[v.j0].TransformPoint(local) * v.w0 + skin[v.j1].TransformPoint(local) * v.w1 +
            skin[v.j2].TransformPoint(local) * v.w2 + skin[v.j3].TransformPoint(local) * v.w3);
        if (p.y >= 0.56f || p.z > 0.96f) continue;
        float delta = keyboard.contactHeight(p.x, p.z) - p.y;
        if (delta <= 0.0f) continue;
        if (v.w0 > 0) lift[v.j0] = std::max(lift[v.j0], delta);
        if (v.w1 > 0) lift[v.j1] = std::max(lift[v.j1], delta);
        if (v.w2 > 0) lift[v.j2] = std::max(lift[v.j2], delta);
        if (v.w3 > 0) lift[v.j3] = std::max(lift[v.j3], delta);
    }
    const Vec3 up = state.rootModelMatrix.Inverse().TransformVector({0, 1, 0});
    for (size_t i = 0; i < lift.size(); ++i) {
        if (lift[i] <= 0.0f) continue;
        auto& m = state.skinningMatrices[i].m;
        m[12] += up.x * lift[i];
        m[13] += up.y * lift[i];
        m[14] += up.z * lift[i];
    }
}

float KeySurfaceHeightAt(float x, float z, float radiusX = 0.085f, float radiusZ = 0.095f) {
    constexpr float kFeatherX = 0.06f;
    constexpr float kFeatherZ = 0.14f;
    // [4] Resting fingertips near A0 and C8 must also clear the end blocks.
    if (std::fabs(x) + radiusX >= PianoMetrics::KeyMaxX() + 0.015f && z <= 0.96f + radiusZ) {
        return 0.565f;
    }
    if (x < PianoMetrics::KeyMinX() - radiusX - kFeatherX || x > PianoMetrics::KeyMaxX() + radiusX + kFeatherX) {
        return 0.0f;
    }
    if (z < PianoMetrics::kKeyBackZ - radiusZ - kFeatherZ || z > PianoMetrics::kKeyFrontZ + radiusZ + kFeatherZ) {
        return 0.0f;
    }
    float zHard = PianoMetrics::kBlackKeyFrontZ + radiusZ;
    float zSoft = zHard + kFeatherZ;
    float wz = 0.0f;
    if (z <= zHard) {
        wz = 1.0f;
    } else if (z < zSoft) {
        float t = 1.0f - (z - zHard) / kFeatherZ;
        wz = t * t * (3.0f - 2.0f * t);
    }
    if (wz > 0.0f) {
        float xHard = PianoMetrics::kBlackKeyWidth * 0.5f + radiusX;
        float xSoft = xHard + kFeatherX;
        float maxW = 0.0f;
        for (const auto& sp : PianoMetrics::AllKeySpecs()) {
            if (!sp.isBlack) continue;
            if (sp.x - x > xSoft) break;
            float dx = std::fabs(x - sp.x);
            if (dx <= xHard) {
                maxW = 1.0f;
                break;
            }
            if (dx < xSoft) {
                float t = 1.0f - (dx - xHard) / kFeatherX;
                float wx = t * t * (3.0f - 2.0f * t);
                if (wx > maxW) maxW = wx;
            }
        }
        if (maxW > 0.0f) {
            return PianoMetrics::kWhiteKeyTopY + PianoMetrics::kBlackKeyHeight * (maxW * wz);
        }
    }
    return PianoMetrics::kWhiteKeyTopY;
}

Vec3 RestCurveLocalFor(const FingerChainData& chain, float sign, float restFactor) {
    int fi = std::max(0, std::min(4, chain.finger - 1));
    Vec3 base = chain.restPosAligned[0];
    Vec3 curve = kRestCurveLocal[fi];
    float ox = -sign * curve.x;
    float oy = curve.y + restFactor * 0.008f;
    float oz = curve.z;
    if (!chain.isThumb) {
        float ratio = (chain.finger == 5) ? 0.868f : 0.860f;
        float len = (chain.l0 + chain.l1 + chain.l2) * ratio;
        float z2 = len * len - ox * ox - oy * oy;
        if (z2 > 0.00048f) oz = -std::sqrt(z2);
    }
    return {base.x + ox, base.y + oy, base.z + oz};
}

struct DesiredHandPose {
    float targetX = 0.0f;
    float targetY = kRestWristY;
    float targetZ = kRestWristZ;
    float targetPitch = 0.06f;
    float targetRoll = 0.0f;
    float targetSpread = 1.0f;
    float targetBlackShift = 0.0f;
    bool pedalRelax = false;
    bool hasActive = false;
    std::array<int, 5> fingerMidis{{-1, -1, -1, -1, -1}};
};

DesiredHandPose ComputeDesiredHandFromNotes(
    bool isRight,
    const StageSnapshot& snap,
    const HandPoseInput& extPose
) {
    DesiredHandPose out;
    float sign = isRight ? 1.0f : -1.0f;
    out.targetX = isRight ? kDefaultRightX : kDefaultLeftX;

    if (snap.hasExternalHandPoses && extPose.present) {
        out.targetX = extPose.wristX;
        out.targetSpread = Clamp(extPose.spread, 1.0f, 1.28f);
        out.targetBlackShift = Clamp(extPose.blackShift, -0.50f, 0.0f);
        out.pedalRelax = extPose.pedalRelaxed;

        int activeCount = 0;
        int blackCount = 0;
        bool thumbBlack = false;
        bool thumbWhite = false;
        float minX = 1e9f;
        float maxX = -1e9f;
        for (int f = 0; f < 5; ++f) {
            int m = extPose.fingerMidis[f];
            bool pressed = (extPose.fingerPress[f] > 0.05f) &&
                m >= PianoMetrics::kMinMidi && m <= PianoMetrics::kMaxMidi;
            if (pressed) {
                out.fingerMidis[f] = m;
                out.hasActive = true;
                ++activeCount;
                const auto& sp = PianoMetrics::SpecForMidi(m);
                minX = std::min(minX, sp.x);
                maxX = std::max(maxX, sp.x);
                if (sp.isBlack) {
                    ++blackCount;
                    if (f == 0) thumbBlack = true;
                } else if (f == 0) {
                    thumbWhite = true;
                }
            }
        }
        float wideT = Clamp((out.targetSpread - 1.0f) / 0.22f, 0.0f, 1.0f);
        float blackLiftY = Clamp((-out.targetBlackShift - 0.04f) / 0.14f, 0.0f, 1.0f) * PianoMetrics::kBlackKeyHeight * 0.72f;
        float restLiftY = out.hasActive ? 0.0f : 0.10f;
        out.targetY = std::max(
            PianoMetrics::kWhiteKeyTopY + kPalmMinYOffset,
            PianoMetrics::kWhiteKeyTopY + 0.40f - wideT * 0.04f + blackLiftY + restLiftY + (out.pedalRelax && !out.hasActive ? 0.08f : 0.0f)
        );
        out.targetZ = kRestWristZ - wideT * 0.10f + out.targetBlackShift;
        if (out.hasActive) {
            if (thumbBlack) {
                out.targetZ = std::min(out.targetZ, kRestWristZ - 0.50f);
            } else if (blackCount > 0) {
                bool isWide = (maxX - minX) >= PianoMetrics::kWhiteKeyPitch * 4.2f;
                out.targetZ = std::min(out.targetZ, kRestWristZ - (isWide ? 0.24f : 0.18f));
            } else if (thumbWhite) {
                out.targetZ = std::min(out.targetZ, kRestWristZ);
            }
            float blackRatio = static_cast<float>(blackCount) / static_cast<float>(std::max(1, activeCount));
            float chordSpanX = (activeCount > 1) ? (maxX - minX) : 0.0f;
            out.targetPitch = 0.02f + blackRatio * 0.04f;
            out.targetRoll = sign * std::min(0.08f, chordSpanX * 0.03f);
        }
        return out;
    }

    // Derive pose directly from active & imminent notes for that hand
    float sumX = 0.0f;
    int count = 0;
    int blackCount = 0;
    bool thumbBlack = false;
    bool thumbWhite = false;
    float minX = 1e9f;
    float maxX = -1e9f;
    float upcomingSumX = 0.0f;
    int upcomingCount = 0;

    for (const auto& n : snap.notes) {
        if (n.isRightHand != isRight) continue;
        if (n.midi < PianoMetrics::kMinMidi || n.midi > PianoMetrics::kMaxMidi) continue;
        const auto& sp = PianoMetrics::SpecForMidi(n.midi);
        bool active = n.isActive || (n.startBeat <= snap.currentBeat && (n.startBeat + n.durationBeats) > snap.currentBeat);
        if (active) {
            int fIdx = std::max(0, std::min(4, n.finger - 1));
            out.fingerMidis[fIdx] = n.midi;
            sumX += sp.x;
            ++count;
            minX = std::min(minX, sp.x);
            maxX = std::max(maxX, sp.x);
            if (sp.isBlack) {
                ++blackCount;
                if (fIdx == 0) thumbBlack = true;
            } else if (fIdx == 0) {
                thumbWhite = true;
            }
            out.hasActive = true;
        } else if (n.startBeat > snap.currentBeat && n.startBeat <= snap.currentBeat + 1.5) {
            upcomingSumX += sp.x;
            ++upcomingCount;
        }
    }

    if (count > 0) {
        out.targetX = sumX / static_cast<float>(count);
        float blackRatio = static_cast<float>(blackCount) / static_cast<float>(count);
        if (thumbBlack) {
            out.targetBlackShift = -0.50f;
        } else if (blackCount > 0) {
            bool isWide = (maxX - minX) >= PianoMetrics::kWhiteKeyPitch * 4.2f;
            out.targetBlackShift = isWide ? -0.24f : -0.18f;
        }
        float blackLiftY = Clamp((-out.targetBlackShift - 0.04f) / 0.14f, 0.0f, 1.0f) * PianoMetrics::kBlackKeyHeight * 0.72f;
        out.targetY = std::max(
            PianoMetrics::kWhiteKeyTopY + kPalmMinYOffset,
            PianoMetrics::kWhiteKeyTopY + 0.40f + blackLiftY
        );
        out.targetZ = kRestWristZ + out.targetBlackShift;
        if (thumbWhite && !thumbBlack && blackCount == 0) {
            out.targetZ = std::min(out.targetZ, kRestWristZ);
        }
        out.targetPitch = 0.02f + blackRatio * 0.04f;
        out.targetRoll = (count > 1) ? sign * std::min(0.08f, (maxX - minX) * 0.03f) : 0.0f;
    } else if (upcomingCount > 0) {
        out.targetX = upcomingSumX / static_cast<float>(upcomingCount);
        out.pedalRelax = snap.pedalActive;
        out.targetY = kRestWristY + (out.pedalRelax ? 0.08f : 0.0f);
    } else {
        out.targetX = isRight ? std::max(0.8f, snap.songCenterX + 1.15f) : std::min(-0.8f, snap.songCenterX - 1.15f);
        out.pedalRelax = snap.pedalActive;
        out.targetY = kRestWristY + (out.pedalRelax ? 0.08f : 0.0f);
    }
    return out;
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

void HandKinematicsSolver::initChainsForHand(HandRuntimeState& state, const HandRigData& rig) {
    float sign = rig.isRight ? 1.0f : -1.0f;
    state.boneCurPos.resize(rig.nodes.size());
    state.boneCurQuat.resize(rig.nodes.size());
    for (size_t i = 0; i < rig.nodes.size(); ++i) {
        state.boneCurPos[i] = rig.nodes[i].restTranslation;
        state.boneCurQuat[i] = rig.nodes[i].restRotation;
    }
    state.localMatrices.assign(rig.nodes.size(), Mat4::Identity());
    state.globalMatrices.assign(rig.nodes.size(), Mat4::Identity());
    state.skinningMatrices.fill(Mat4::Identity());
    state.poseInitialized = false;

    // Precompute armature-space rest positions (direct for flat GLB, accumulated for procedural tree)
    std::vector<Vec3> armRestPos(rig.nodes.size());
    std::vector<Quat> armRestQuat(rig.nodes.size());
    for (size_t i = 0; i < rig.nodes.size(); ++i) {
        if (rig.isProceduralFallback) {
            Vec3 p = rig.nodes[i].restTranslation;
            Quat q = rig.nodes[i].restRotation;
            int parent = rig.nodes[i].parentIndex;
            size_t guard = 0;
            while (parent >= 0 && static_cast<size_t>(parent) < rig.nodes.size() && guard++ < rig.nodes.size()) {
                p = rig.nodes[parent].restRotation.Rotate(p) + rig.nodes[parent].restTranslation;
                q = rig.nodes[parent].restRotation * q;
                parent = rig.nodes[parent].parentIndex;
            }
            armRestPos[i] = p;
            armRestQuat[i] = Quat::NormalizeQuat(q);
        } else {
            armRestPos[i] = rig.nodes[i].restTranslation;
            armRestQuat[i] = Quat::NormalizeQuat(rig.nodes[i].restRotation);
        }
    }

    for (int fi = 0; fi < 5; ++fi) {
        FingerChainData ch;
        ch.finger = fi + 1;
        ch.isThumb = (fi == 0);
        ch.valid = true;
        for (int k = 0; k < 4; ++k) {
            int ni = rig.fingerNodeIndices[fi][k];
            if (ni < 0 || static_cast<size_t>(ni) >= rig.nodes.size()) {
                ch.valid = false;
                break;
            }
            ch.boneNodeIndices[k] = ni;
            auto slotIt = rig.jointSlotByName.find(rig.nodes[ni].name);
            ch.jointSlots[k] = (slotIt != rig.jointSlotByName.end()) ? slotIt->second : -1;
            ch.restPosAligned[k] = rig.restAlignRot.Rotate(armRestPos[ni] - rig.wristRestPos);
            ch.restQuatArm[k] = armRestQuat[ni];
        }
        if (ch.valid) {
            Vec3 v0 = ch.restPosAligned[1] - ch.restPosAligned[0];
            Vec3 v1 = ch.restPosAligned[2] - ch.restPosAligned[1];
            Vec3 v2 = ch.restPosAligned[3] - ch.restPosAligned[2];
            ch.l0 = std::max(0.001f, Length(v0));
            ch.l1 = std::max(0.001f, Length(v1));
            ch.l2 = std::max(0.001f, Length(v2));
            ch.restDirAligned = {v0 * (1.0f / ch.l0), v1 * (1.0f / ch.l1), v2 * (1.0f / ch.l2)};
            Vec3 span = ch.restPosAligned[3] - ch.restPosAligned[0];
            ch.restYaw = std::atan2(span.x, -span.z);
            ch.gamma = (ch.finger == 1) ? 0.40f : ((ch.finger == 5) ? 0.42f : 0.46f);
            // [4] Let long fingers curl over a white key without reaching the adjacent black key.
            float maxDeg = (ch.finger == 1) ? 52.0f : 86.0f;
            ch.uMax = std::min(maxDeg * kPi / 180.0f, (kPi / (1.0f + ch.gamma)) * 0.92f);
            for (int k = 0; k <= 64; ++k) {
                float uk = ch.uMax * static_cast<float>(k) / 64.0f;
                float uk2 = (1.0f + ch.gamma) * uk;
                float ax = ch.l0 + ch.l1 * std::cos(uk) + ch.l2 * std::cos(uk2);
                float ay = -(ch.l1 * std::sin(uk) + ch.l2 * std::sin(uk2));
                ch.reachLut[k] = std::hypot(ax, ay);
            }
            state.currentTipLocal[fi] = RestCurveLocalFor(ch, sign, 1.0f);
            state.fingerActive[fi] = false;
        }
        state.chains[fi] = ch;
    }

    commitSkinMatrices(state, rig);
    updateRootMatrix(state, rig);
}

void HandKinematicsSolver::configure(const HandRigData& leftRig, const HandRigData& rightRig) {
    leftRig_ = &leftRig;
    rightRig_ = &rightRig;
    initChainsForHand(left_, leftRig);
    initChainsForHand(right_, rightRig);
}

void HandKinematicsSolver::update(
    float dt,
    const StageSnapshot& snap,
    const StageSettings& settings,
    const PianoGeometry& keyboard
) {
    if (!leftRig_ || !rightRig_) return;

    DesiredHandPose dL = ComputeDesiredHandFromNotes(false, snap, snap.leftHand);
    DesiredHandPose dR = ComputeDesiredHandFromNotes(true, snap, snap.rightHand);
    float lx = dL.targetX;
    float rx = dR.targetX;

    if (settings.handMode == HandMode::Both && settings.showHands) {
        if (rx - lx < kMinWristSeparation) {
            float mid = 0.5f * (lx + rx);
            lx = mid - kMinWristSeparation * 0.5f;
            rx = mid + kMinWristSeparation * 0.5f;
        }
    }

    solveSingleHand(dt, left_, *leftRig_, snap, settings, keyboard, PianoMetrics::KeyMinX() + 0.5f, rx - kMinWristSeparation);
    solveSingleHand(dt, right_, *rightRig_, snap, settings, keyboard, lx + kMinWristSeparation, PianoMetrics::KeyMaxX() - 0.5f);

    if (settings.handMode == HandMode::Both && settings.showHands &&
        left_.opacity > 0.01f && right_.opacity > 0.01f &&
        (right_.wristPos.x - left_.wristPos.x) < kMinWristSeparation) {
        float mid = 0.5f * (left_.wristPos.x + right_.wristPos.x);
        left_.wristPos.x = Clamp(mid - kMinWristSeparation * 0.5f, PianoMetrics::KeyMinX() + 0.5f, PianoMetrics::KeyMaxX() - 0.5f - kMinWristSeparation);
        right_.wristPos.x = Clamp(left_.wristPos.x + kMinWristSeparation, PianoMetrics::KeyMinX() + 0.5f + kMinWristSeparation, PianoMetrics::KeyMaxX() - 0.5f);
        updateRootMatrix(left_, *leftRig_);
        updateRootMatrix(right_, *rightRig_);
    }
    ClearKeySurfaces(left_, *leftRig_, keyboard);
    ClearKeySurfaces(right_, *rightRig_, keyboard);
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
    if (!state.poseInitialized && enabled) {
        state.opacity = desiredOpacity;
    } else {
        float opRate = 1.0f - std::exp(-dt / 0.14f);
        state.opacity += (desiredOpacity - state.opacity) * opRate;
        if (std::fabs(state.opacity - desiredOpacity) < 0.004f) state.opacity = desiredOpacity;
    }
    if (state.opacity < 0.01f) return;

    DesiredHandPose desired = ComputeDesiredHandFromNotes(
        state.isRight,
        snap,
        state.isRight ? snap.rightHand : snap.leftHand
    );

    float targetX = desired.targetX;
    if (forcedMinX < forcedMaxX) {
        targetX = Clamp(targetX, forcedMinX, forcedMaxX);
    }
    float targetY = std::max(PianoMetrics::kWhiteKeyTopY + kPalmMinYOffset, desired.targetY);
    float targetZ = Clamp(desired.targetZ, PianoMetrics::kKeyBackZ + 0.90f, PianoMetrics::kKeyFrontZ + 1.24f);

    bool snapNow = !state.poseInitialized;
    float wristTau = desired.hasActive ? 0.045f : 0.10f;
    float wRate = snapNow ? 1.0f : (1.0f - std::exp(-dt / wristTau));

    state.targetWristPos = {targetX, targetY, targetZ};
    state.wristPos = Mix(state.wristPos, state.targetWristPos, wRate);
    state.pitchTilt += (desired.targetPitch - state.pitchTilt) * wRate;
    state.rollTilt += (desired.targetRoll - state.rollTilt) * wRate;
    state.yawTilt += (0.0f - state.yawTilt) * wRate;
    state.spreadX += (desired.targetSpread - state.spreadX) * wRate;
    state.blackDepth += (desired.targetBlackShift - state.blackDepth) * wRate;
    state.pedalLift += ((desired.pedalRelax ? 1.0f : 0.0f) - state.pedalLift) * wRate;

    float targetRim = desired.hasActive ? 0.36f : 0.10f;
    state.rimBoost += (targetRim - state.rimBoost) * (snapNow ? 1.0f : (1.0f - std::exp(-dt / 0.08f)));

    Quat palmQuat = FromEulerYXZ(state.pitchTilt, state.yawTilt, state.rollTilt);
    Quat invPalmQuat = palmQuat.Inverse();
    float sign = rig.isRight ? 1.0f : -1.0f;
    float restFactor = desired.hasActive ? 0.0f : 1.0f;
    float restRate = snapNow ? 1.0f : (1.0f - std::exp(-dt / 0.060f));

    for (int fi = 0; fi < 5; ++fi) {
        const auto& ch = state.chains[fi];
        if (!ch.valid) continue;
        int midi = desired.fingerMidis[fi];
        bool active = (midi >= PianoMetrics::kMinMidi && midi <= PianoMetrics::kMaxMidi);
        Vec3 targetLocal;
        if (active) {
            const auto& sp = PianoMetrics::SpecForMidi(midi);
            float zPos = sp.isBlack
                ? (ch.isThumb ? (PianoMetrics::kKeyBackZ + PianoMetrics::kBlackKeyDepth - 0.17f) : (PianoMetrics::kBlackKeyCenterZ + 0.10f))
                : (PianoMetrics::kKeyFrontZ + kWhiteStrikeZOffset[fi]);
            Vec3 worldPt{sp.x, keyboard.contactHeight(sp.x, zPos) + kActiveTipYPad[fi], zPos};
            targetLocal = WorldToAlignedLocal(worldPt, state.wristPos, invPalmQuat, rig.handScale, state.spreadX);
            state.fingerPress[fi] = 1.0f;
        } else {
            targetLocal = RestCurveLocalFor(ch, sign, restFactor);
            state.fingerPress[fi] = 0.0f;
        }

        state.fingerActive[fi] = active;
        float rate = active ? 1.0f : restRate;
        state.currentTipLocal[fi] = Mix(state.currentTipLocal[fi], targetLocal, rate);

        if (!active) {
            Vec3 world = AlignedLocalToWorld(state.currentTipLocal[fi], state.wristPos, palmQuat, rig.handScale, state.spreadX);
            float surface = KeySurfaceHeightAt(world.x, world.z);
            float minY = surface + kFingerTipSkinRadius[fi] + kIdleHoverMarginBase;
            if (world.y < minY) {
                state.currentTipLocal[fi] = WorldToAlignedLocal({world.x, minY, world.z}, state.wristPos, invPalmQuat, rig.handScale, state.spreadX);
            }
        }

        if (!rig.isProceduralFallback) {
            Vec3 tipAligned = solveFingerIK(state, rig, ch, state.currentTipLocal[fi], active);
            state.fingerTipWorld[fi] = AlignedLocalToWorld(tipAligned, state.wristPos, palmQuat, rig.handScale, state.spreadX);
        } else {
            state.fingerTipWorld[fi] = AlignedLocalToWorld(state.currentTipLocal[fi], state.wristPos, palmQuat, rig.handScale, state.spreadX);
        }
    }

    state.poseInitialized = true;
    commitSkinMatrices(state, rig);
    updateRootMatrix(state, rig);
}

Vec3 HandKinematicsSolver::solveFingerIK(
    HandRuntimeState& state,
    const HandRigData& rig,
    const FingerChainData& chain,
    const Vec3& targetTipAligned,
    bool isActive
) {
    Vec3 j0 = chain.restPosAligned[0];
    Vec3 delta = targetTipAligned - j0;
    float l0 = chain.l0;
    float l1 = chain.l1;
    float l2 = chain.l2;
    float totalLen = l0 + l1 + l2;
    float maxTotal = totalLen * 0.992f;
    float minTotal = std::max(chain.reachLut[64] + 0.0015f, isActive ? 0.022f : totalLen * 0.72f);

    if (isActive && Length(delta) < minTotal) {
        float depth = minTotal * minTotal - delta.x * delta.x - delta.y * delta.y;
        if (depth > 1e-6f) delta.z = -std::sqrt(depth);
    }

    float horizontal = std::hypot(delta.x, delta.z);
    float rawYaw = (horizontal > (isActive ? 0.0005f : 0.008f))
        ? std::atan2(delta.x, -delta.z)
        : (isActive ? 0.0f : chain.restYaw);
    int fi = std::max(0, std::min(4, chain.finger - 1));
    float maxSplay = isActive ? kActiveMaxSplayRad[fi] : kIdleMaxSplayRad[fi];
    float yawDiff = rawYaw - chain.restYaw;
    float yaw = chain.restYaw + Clamp(std::atan2(std::sin(yawDiff), std::cos(yawDiff)), -maxSplay, maxSplay);

    float sinY = std::sin(yaw);
    float cosY = std::cos(yaw);
    Vec3 forwardDir{sinY, 0.0f, -cosY};
    float sFwd = Dot(delta, forwardDir);
    if (!chain.isThumb) {
        float minFwd = isActive ? 0.008f : 0.022f;
        if (sFwd < minFwd) sFwd = minFwd;
    }
    float sUp = delta.y;
    float rTotal = std::hypot(sFwd, sUp);
    if (rTotal > maxTotal) {
        if (isActive && std::fabs(sUp) < maxTotal * 0.96f && rTotal <= maxTotal * 1.14f) {
            sFwd = (sFwd >= 0.0f ? 1.0f : -1.0f) * std::sqrt(std::max(1e-6f, maxTotal * maxTotal - sUp * sUp));
        } else {
            float k = maxTotal / std::max(1e-5f, rTotal);
            sFwd *= k; sUp *= k;
        }
        rTotal = maxTotal;
    } else if (rTotal < minTotal) {
        if ((isActive || sUp < 0.0f) && std::fabs(sUp) < minTotal * 0.95f) {
            sFwd = std::sqrt(std::max(1e-6f, minTotal * minTotal - sUp * sUp));
        } else if (!isActive && sUp < 0.0f) {
            sUp = -minTotal * 0.95f;
            sFwd = std::sqrt(std::max(1e-6f, minTotal * minTotal - sUp * sUp));
        } else if (rTotal < 1e-4f) {
            sFwd = minTotal * 0.85f; sUp = -minTotal * 0.52f;
        } else {
            float k = minTotal / rTotal;
            sFwd *= k; sUp *= k;
        }
        rTotal = minTotal;
    }

    float u = 0.0f;
    if (rTotal < totalLen * 0.9995f) {
        if (rTotal <= chain.reachLut[64]) {
            u = chain.uMax;
        } else {
            int loI = 0, hiI = 64;
            while (hiI - loI > 1) {
                int midI = (loI + hiI) >> 1;
                if (chain.reachLut[midI] > rTotal) loI = midI; else hiI = midI;
            }
            float lo = chain.uMax * static_cast<float>(loI) / 64.0f;
            float hi = chain.uMax * static_cast<float>(hiI) / 64.0f;
            float rLo = chain.reachLut[loI];
            float rHi = chain.reachLut[hiI];
            float denom = rLo - rHi;
            u = denom > 1e-7f ? lo + ((rLo - rTotal) / denom) * (hi - lo) : 0.5f * (lo + hi);
        }
    }

    float u2 = (1.0f + chain.gamma) * u;
    float archX = l0 + l1 * std::cos(u) + l2 * std::cos(u2);
    float archY = -(l1 * std::sin(u) + l2 * std::sin(u2));
    float psi = std::atan2(sUp, sFwd);
    float theta0 = psi - std::atan2(archY, archX);
    constexpr float minT0 = -72.0f * kPi / 180.0f;
    constexpr float maxT0 = 44.0f * kPi / 180.0f;
    theta0 = isActive ? std::max(minT0, theta0) : Clamp(theta0, minT0, maxT0);
    float theta1 = theta0 - u;
    float theta2 = theta0 - u2;

    float sign = rig.isRight ? 1.0f : -1.0f;
    Vec3 j1 = j0 + forwardDir * (l0 * std::cos(theta0)) + Vec3{0.0f, l0 * std::sin(theta0), 0.0f};
    if (chain.isThumb && !isActive) {
        j1 -= Vec3{cosY, 0.0f, sinY} * (sign * 0.002f);
    }
    Vec3 j2 = j1 + forwardDir * (l1 * std::cos(theta1)) + Vec3{0.0f, l1 * std::sin(theta1), 0.0f};
    Vec3 tip = j2 + forwardDir * (l2 * std::cos(theta2)) + Vec3{0.0f, l2 * std::sin(theta2), 0.0f};

    Quat d0 = ShortestArcQuat(chain.restDirAligned[0], Normalize(j1 - j0));
    Quat d1 = ShortestArcQuat(chain.restDirAligned[1], Normalize(j2 - j1));
    Quat d2 = ShortestArcQuat(chain.restDirAligned[2], Normalize(tip - j2));

    applyBone(state, rig, chain, 0, j0, d0);
    applyBone(state, rig, chain, 1, j1, d1);
    applyBone(state, rig, chain, 2, j2, d2);
    applyBone(state, rig, chain, 3, tip, d2);
    return tip;
}

void HandKinematicsSolver::applyBone(
    HandRuntimeState& state,
    const HandRigData& rig,
    const FingerChainData& chain,
    int localIdx,
    const Vec3& posAligned,
    const Quat& deltaAligned
) {
    int ni = chain.boneNodeIndices[localIdx];
    if (ni < 0 || static_cast<size_t>(ni) >= state.boneCurPos.size()) return;
    if (localIdx != 0) {
        state.boneCurPos[ni] = rig.wristRestRot.Rotate(posAligned) + rig.wristRestPos;
    }
    state.boneCurQuat[ni] = Quat::NormalizeQuat(
        rig.wristRestRot * deltaAligned * rig.restAlignRot * chain.restQuatArm[localIdx]
    );
}

void HandKinematicsSolver::commitSkinMatrices(HandRuntimeState& state, const HandRigData& rig) {
    size_t nCount = rig.nodes.size();
    if (nCount == 0) return;
    size_t jointCount = std::min<size_t>(rig.jointNodeIndices.size(), kMaxHandJoints);
    if (!rig.isProceduralFallback) {
        for (size_t s = 0; s < jointCount; ++s) {
            int jn = rig.jointNodeIndices[s];
            const auto& nd = rig.nodes[jn];
            Mat4 boneMat = Mat4::FromTRS(state.boneCurPos[jn], state.boneCurQuat[jn], nd.restScale);
            state.skinningMatrices[s] = boneMat * rig.inverseBindMatrices[s];
        }
        return;
    }

    // Procedural fallback retains a hierarchical skeleton tree under wrist.
    if (state.localMatrices.size() != nCount) state.localMatrices.assign(nCount, Mat4::Identity());
    if (state.globalMatrices.size() != nCount) state.globalMatrices.assign(nCount, Mat4::Identity());
    for (size_t i = 0; i < nCount; ++i) {
        const auto& nd = rig.nodes[i];
        state.localMatrices[i] = Mat4::FromTRS(nd.restTranslation, nd.restRotation, nd.restScale);
    }
    std::vector<uint8_t> visitState(nCount, 0);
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
    for (size_t s = 0; s < jointCount; ++s) {
        int jn = rig.jointNodeIndices[s];
        state.skinningMatrices[s] = state.globalMatrices[jn] * rig.inverseBindMatrices[s];
    }
}

void HandKinematicsSolver::updateRootMatrix(HandRuntimeState& state, const HandRigData& rig) const {
    Quat palmQuat = FromEulerYXZ(state.pitchTilt, state.yawTilt, state.rollTilt);
    Mat4 palmM = Mat4::FromTRS(state.wristPos, palmQuat, {1.0f, 1.0f, 1.0f});
    Mat4 spreadM = Mat4::Scale(state.spreadX, 1.0f, 1.0f);
    Vec3 offset = rig.restAlignRot.Rotate(-rig.wristRestPos * rig.handScale);
    Mat4 alignM = Mat4::FromTRS(offset, rig.restAlignRot, {rig.handScale, rig.handScale, rig.handScale});
    state.rootModelMatrix = palmM * spreadM * alignM;
}

}  // namespace pianovis::stage3d
