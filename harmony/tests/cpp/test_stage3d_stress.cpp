#include "glb_loader.h"
#include "hand_kinematics.h"
#include "piano_geometry.h"
#include "piano_renderer.h"
#include "rawfile/raw_file_manager.h"

#include <EGL/egl.h>
#include <GLES3/gl3.h>
#include <ace/xcomponent/native_interface_xcomponent.h>

#include <algorithm>
#include <chrono>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <limits>
#include <random>
#include <string>
#include <thread>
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

bool IsFiniteLitMesh(const MeshDataLit& m, float* outMinY = nullptr) {
    float minY = std::numeric_limits<float>::infinity();
    for (const auto& v : m.vertices) {
        if (!std::isfinite(v.px) || !std::isfinite(v.py) || !std::isfinite(v.pz) ||
            !std::isfinite(v.nx) || !std::isfinite(v.ny) || !std::isfinite(v.nz) ||
            !std::isfinite(v.cr) || !std::isfinite(v.cg) || !std::isfinite(v.cb) ||
            !std::isfinite(v.emScale)) {
            return false;
        }
        minY = std::min(minY, v.py);
    }
    for (uint32_t idx : m.indices) {
        if (idx >= m.vertices.size()) return false;
    }
    if (outMinY && !m.vertices.empty()) *outMinY = minY;
    return true;
}

bool IsFiniteMat4(const Mat4& m) {
    for (float f : m.m) {
        if (!std::isfinite(f)) return false;
    }
    return true;
}

bool IsFiniteHandState(const HandRuntimeState& s, const char* label) {
    bool ok = std::isfinite(s.wristPos.x) && std::isfinite(s.wristPos.y) && std::isfinite(s.wristPos.z) &&
              std::isfinite(s.targetWristPos.x) && std::isfinite(s.targetWristPos.y) && std::isfinite(s.targetWristPos.z) &&
              std::isfinite(s.opacity) && std::isfinite(s.rimBoost) &&
              std::isfinite(s.blackDepth) && std::isfinite(s.pedalLift) && std::isfinite(s.pitchTilt) &&
              IsFiniteMat4(s.rootModelMatrix);
    for (int f = 0; f < 5; ++f) {
        ok = ok && std::isfinite(s.fingerCurl[f]) && std::isfinite(s.fingerPress[f]) && std::isfinite(s.fingerSpread[f]);
        if (std::fabs(s.fingerCurl[f]) > 3.0f || std::fabs(s.fingerSpread[f]) > 1.5f) ok = false;
    }
    for (const auto& jm : s.skinningMatrices) {
        if (!IsFiniteMat4(jm)) ok = false;
    }
    if (!ok) {
        std::fprintf(stderr, "[FAIL] Non-finite or unbounded hand state in %s\n", label);
        ++gFailures;
    }
    return ok;
}

void SendTouch(OH_NativeXComponent& xc, OH_NativeXComponent_TouchEventType type, int32_t id, float x, float y,
               const std::vector<std::pair<int32_t, std::pair<float, float>>>& pts = {}) {
    xc.nextTouch = OH_NativeXComponent_TouchEvent{};
    xc.nextTouch.type = type;
    xc.nextTouch.id = id;
    xc.nextTouch.x = x;
    xc.nextTouch.y = y;
    xc.nextTouch.numPoints = static_cast<uint32_t>(std::min<size_t>(pts.size(), OH_NATIVE_XCOMPONENT_MAX_TOUCH_POINTS_NUMBER));
    for (uint32_t i = 0; i < xc.nextTouch.numPoints; ++i) {
        xc.nextTouch.touchPoints[i].id = pts[i].first;
        xc.nextTouch.touchPoints[i].x = pts[i].second.first;
        xc.nextTouch.touchPoints[i].y = pts[i].second.second;
    }
    PianoRenderer::Instance().dispatchTouchEvent(&xc, nullptr);
}

}  // namespace

int main(int argc, char** argv) {
    const std::string rawRoot = argc > 1
        ? argv[1]
        : "harmony/entry/src/main/resources/rawfile";

    // -----------------------------------------------------------------------
    // 1. 88-key PianoGeometry invariants (exact 52 white + 36 black, tabletop!)
    // -----------------------------------------------------------------------
    const auto& specs = PianoMetrics::AllKeySpecs();
    int whiteCount = 0, blackCount = 0;
    for (const auto& sp : specs) {
        if (sp.isBlack) ++blackCount; else ++whiteCount;
        Check(std::isfinite(sp.x) && sp.width > 0.0f && sp.depth > 0.0f && sp.height > 0.0f, "valid KeySpec");
    }
    Check(whiteCount == 52, "exact 52 white keys");
    Check(blackCount == 36, "exact 36 black keys");
    std::printf("[stage3d] KeySpec counts: %d white + %d black = %d\n", whiteCount, blackCount, whiteCount + blackCount);

    PianoGeometry piano;
    float minCabY = 0.0f, minKbY = 0.0f, minGoldY = 0.0f, minFeltY = 0.0f, minDamperY = 0.0f;
    Check(IsFiniteLitMesh(piano.keybedMesh(), &minKbY), "keybedMesh finite & valid indices");
    Check(IsFiniteLitMesh(piano.ebonyCabinetMesh(), &minCabY), "ebonyCabinetMesh finite & valid indices");
    Check(IsFiniteLitMesh(piano.goldTrimMesh(), &minGoldY), "goldTrimMesh finite & valid indices");
    Check(IsFiniteLitMesh(piano.crimsonFeltMesh(), &minFeltY), "crimsonFeltMesh finite & valid indices");
    Check(IsFiniteLitMesh(piano.damperBrassMesh(), &minDamperY), "damperBrassMesh finite & valid indices");

    float lowestY = std::min({minCabY, minKbY, minGoldY, minFeltY, minDamperY});
    Check(lowestY >= -0.6f, "tabletop piano: zero legs / zero bottom pedal lyre (lowestY >= -0.6)");
    float maxCabZ = -1e9f;
    for (const auto& v : piano.ebonyCabinetMesh().vertices) {
        maxCabZ = std::max(maxCabZ, v.pz);
        float nLen = std::sqrt(v.nx * v.nx + v.ny * v.ny + v.nz * v.nz);
        Check(nLen >= 0.98f && nLen <= 1.02f, "ebony cabinet normal unit length");
    }
    Check(maxCabZ <= 0.99f, "cabinet front does not protrude past cheek front (maxZ <= 0.99)");
    std::printf("[stage3d] Cabinet lowest Y=%.3f maxZ=%.3f (ebony=%.3f keybed=%.3f gold=%.3f felt=%.3f damper=%.3f)\n",
        lowestY, maxCabZ, minCabY, minKbY, minGoldY, minFeltY, minDamperY);

    int roundFront = 0, roundBack = 0, shoulders = 0, tapered = 0;
    float outerBody = PianoMetrics::kKeyboardTotalWidth / 2 + 0.68f;
    for (const auto& v : piano.ebonyCabinetMesh().vertices) {
        if (v.py < -0.36f) Check(std::fabs(v.px) < outerBody && v.pz < 0.90f, "lower apron recessed");
        if (v.py < -0.36001f || v.py > -0.315f || std::fabs(v.px) < outerBody - 0.65f) continue;
        Check(v.py > -0.3599f || (v.pz < 0.955f && v.pz > -2.255f), "no square bottom corner");
        if (v.py > -0.3599f && v.pz > 0.915f) ++roundFront;
        if (v.py > -0.3599f && v.pz < -2.215f) ++roundBack;
    }
    Check(roundFront >= 8 && roundBack >= 8, "both cheeks have rounded profiles");
    for (const auto& v : piano.blackKeyVertices()) {
        if (v.ny > 0.75f && v.nz > 0.5f && v.cr > 0.3f && v.cb > v.cr) ++shoulders;
        if (v.ny < 0.999f) continue;
        for (const auto& key : specs) {
            if (key.isBlack && std::fabs(std::fabs(v.px - key.x) - key.width * 0.445f) < 0.0001f) ++tapered;
        }
    }
    Check(tapered == 36 * 4 && shoulders == 36 * 4, "36 tapered crowns and silver shoulders");
    Check(piano.whiteLabelVertices().size() == 52 * 4, "one label quad for each white key");

    // Dynamic white & black key buffers
    StageSnapshot snap;
    snap.currentBeat = 0.0;
    snap.isPlaying = true;
    snap.pedalActive = true;
    for (int m = 21; m <= 108; ++m) {
        NoteSnapshot ns;
        ns.midi = m;
        ns.startBeat = 0.0;
        ns.durationBeats = 2.0;
        ns.velocity = (m % 2 == 0) ? 0.95f : 0.25f;
        ns.isRightHand = m >= 60;
        ns.finger = 1 + (m % 5);
        ns.isActive = (m % 3 == 0);
        snap.notes.push_back(ns);
    }
    StageSettings settings;
    piano.update(0.016f, snap, settings, true);
    piano.update(0.016f, snap, settings, false);
    for (const auto& v : piano.whiteKeyVertices()) {
        Check(std::isfinite(v.px) && std::isfinite(v.py) && std::isfinite(v.pz) &&
              std::isfinite(v.nx) && std::isfinite(v.ny) && std::isfinite(v.nz), "white key vertex finite");
    }
    for (const auto& v : piano.blackKeyVertices()) {
        Check(std::isfinite(v.px) && std::isfinite(v.py) && std::isfinite(v.pz) &&
              std::isfinite(v.nx) && std::isfinite(v.ny) && std::isfinite(v.nz), "black key vertex finite");
    }
    Check(!piano.whiteKeyIndices().empty() && !piano.blackKeyIndices().empty(), "key indices populated");

    for (const auto& key : specs) {
        if (key.isBlack) continue;
        const auto& v = piano.whiteLabelVertices()[key.whiteIndex * 4];
        Check(v.u == (key.whiteIndex % 8) / 8.0f && v.v == (1 + key.whiteIndex / 8) / 8.0f, "label atlas cell");
        float gap = v.py - piano.contactHeight(v.px, v.pz);
        Check(gap > 0.004f && gap < 0.005f, "white labels track depressed keys");
        if (key.midi == 60) Check(v.py < PianoMetrics::kWhiteKeyTopY, "middle C label moved with key");
    }

    // Procedural bitmap fallback builders
    std::vector<uint8_t> rgba;
    PianoGeometry::BuildNameplateRGBA(256, 64, rgba); Check(rgba.size() == 256 * 64 * 4, "nameplate RGBA");
    PianoGeometry::BuildKeyLabelAtlasRGBA(false, 8, 32, rgba); Check(rgba.size() == 8 * 32 * 8 * 32 * 4, "keyLabel note RGBA");
    PianoGeometry::BuildKeyLabelAtlasRGBA(true, 8, 32, rgba); Check(rgba.size() == 8 * 32 * 8 * 32 * 4, "keyLabel solfege RGBA");
    PianoGeometry::BuildFingerBadgeAtlasRGBA(5, 4, 32, rgba); Check(rgba.size() == 5 * 32 * 4 * 32 * 4, "fingerBadge RGBA");
    PianoGeometry::BuildRippleRGBA(64, rgba); Check(rgba.size() == 64 * 64 * 4, "ripple RGBA");
    PianoGeometry::BuildSparkRGBA(64, rgba); Check(rgba.size() == 64 * 64 * 4, "spark RGBA");
    PianoGeometry::BuildBackdropRGBA(true, 64, 64, rgba); Check(rgba.size() == 64 * 64 * 4, "backdrop dark RGBA");
    PianoGeometry::BuildBackdropRGBA(false, 64, 64, rgba); Check(rgba.size() == 64 * 64 * 4, "backdrop light RGBA");

    // -----------------------------------------------------------------------
    // 2. HandKinematicsSolver stress with real GLB hands
    // -----------------------------------------------------------------------
    NativeResourceManager resMgr{rawRoot};
    HandRigData leftRig = LoadHandRig(&resMgr, false);
    HandRigData rightRig = LoadHandRig(&resMgr, true);

    HandKinematicsSolver solver;
    solver.configure(leftRig, rightRig);

    auto skinnedPoint = [](const HandRuntimeState& hand, const SkinnedVertex& v) {
        Mat4 skin{};
        for (int k = 0; k < 16; ++k) {
            skin.m[k] = v.w0 * hand.skinningMatrices[v.j0].m[k] + v.w1 * hand.skinningMatrices[v.j1].m[k]
                      + v.w2 * hand.skinningMatrices[v.j2].m[k] + v.w3 * hand.skinningMatrices[v.j3].m[k];
        }
        return (hand.rootModelMatrix * skin).TransformPoint({v.px, v.py, v.pz});
    };
    auto minClearance = [&](const HandRuntimeState& hand, const HandRigData& rig) {
        float result = 1.0f;
        if (hand.opacity < 0.01f) return result;
        for (const auto& v : rig.vertices) {
            Vec3 point = skinnedPoint(hand, v);
            result = std::min(result, point.y - piano.contactHeight(point.x, point.z));
        }
        return result;
    };
    std::mt19937 rng(0x1337BEEFu);
    const float dts[] = {0.0f, 0.001f, 0.016f, 0.033f, 0.5f, 10.0f};
    for (int step = 0; step < 500; ++step) {
        StageSnapshot s;
        s.currentBeat = static_cast<double>(step) * 0.25;
        s.isPlaying = (step % 3 != 0);
        s.pedalActive = (step % 2 == 0);
        s.hasExternalHandPoses = (step % 4 == 0);

        if (s.hasExternalHandPoses) {
            s.leftHand.present = true;
            s.leftHand.wristX = -6.0f + static_cast<float>(rng() % 1200) / 100.0f;
            s.leftHand.blackShift = -0.6f + static_cast<float>(rng() % 120) / 100.0f;
            s.leftHand.pedalRelaxed = (step % 8 == 0);
            s.rightHand.present = true;
            s.rightHand.wristX = -6.0f + static_cast<float>(rng() % 1200) / 100.0f;
            s.rightHand.blackShift = -0.6f + static_cast<float>(rng() % 120) / 100.0f;
            s.rightHand.pedalRelaxed = (step % 8 == 4);
            for (int f = 0; f < 5; ++f) {
                s.leftHand.fingerMidis[f] = 21 + static_cast<int>(rng() % 45);
                s.leftHand.fingerPress[f] = static_cast<float>(rng() % 150) / 100.0f;
                s.rightHand.fingerMidis[f] = 60 + static_cast<int>(rng() % 49);
                s.rightHand.fingerPress[f] = static_cast<float>(rng() % 150) / 100.0f;
            }
        } else {
            // Extreme chord spans, octave stretches, rapid jumps, black-only / white-only
            int baseL = (step % 2 == 0) ? 21 : (36 + static_cast<int>(rng() % 30));
            int baseR = (step % 2 == 0) ? 96 : (55 + static_cast<int>(rng() % 40));
            for (int k = 0; k < 5; ++k) {
                NoteSnapshot nl;
                nl.midi = std::min(108, baseL + k * ((step % 3 == 0) ? 3 : 2));
                nl.startBeat = s.currentBeat; nl.durationBeats = 1.0;
                nl.velocity = 0.9f; nl.isRightHand = false; nl.finger = 5 - k; nl.isActive = true;
                s.notes.push_back(nl);

                NoteSnapshot nr;
                nr.midi = std::min(108, baseR + k * ((step % 3 == 0) ? 3 : 2));
                nr.startBeat = s.currentBeat; nr.durationBeats = 1.0;
                nr.velocity = 0.9f; nr.isRightHand = true; nr.finger = 1 + k; nr.isActive = true;
                s.notes.push_back(nr);
            }
        }
        StageSettings st;
        st.showHands = true;
        st.handMode = static_cast<HandMode>(step % 3);
        piano.update(1.0f / 60.0f, s, st, step % 2 == 0);
        solver.update(dts[step % 6], s, st, piano);
        Check(minClearance(solver.leftState(), leftRig) >= -0.0001f &&
              minClearance(solver.rightState(), rightRig) >= -0.0001f, "moving skin clears rotating keys");
        IsFiniteHandState(solver.leftState(), "leftHand");
        IsFiniteHandState(solver.rightState(), "rightHand");
    }
    std::printf("[stage3d] HandKinematicsSolver 500 extreme steps complete\n");

    // -----------------------------------------------------------------------
    // 2b. Deterministic CPU-skinning envelope & black-key clearance checks
    // -----------------------------------------------------------------------
    PianoGeometry freshPiano;
    auto verifySkinnedHand = [&](const char* label, const HandRuntimeState& st, const HandRigData& rig,
                                 bool idleHand, const std::vector<int>& activeMidis) {
        Check(!rig.isProceduralFallback, (std::string(label) + ": real GLB expected").c_str());
        Check(st.wristPos.z >= 1.30f && st.wristPos.z <= 2.05f,
              (std::string(label) + ": wristZ in natural front range [1.30, 2.05]").c_str());
        Check(st.wristPos.y >= PianoMetrics::kWhiteKeyTopY + 0.36f,
              (std::string(label) + ": wristY above minimum palm height").c_str());

        float maxDist = 0.0f;
        float minZ = 1e9f;
        float penetration = 0.0f, cheek = 0.0f;
        Vec3 deep{};
        float minIdleBlackZoneY = 1e9f;
        const float blackTopY = PianoMetrics::kWhiteKeyTopY + PianoMetrics::kBlackKeyHeight;

        for (const auto& v : rig.vertices) {
            Vec3 wp = skinnedPoint(st, v);
            Check(std::isfinite(wp.x) && std::isfinite(wp.y) && std::isfinite(wp.z),
                  (std::string(label) + ": finite skinned vertex").c_str());
            maxDist = std::max(maxDist, Length(wp - st.wristPos));
            minZ = std::min(minZ, wp.z);
            Check(wp.y + 0.0001f >= freshPiano.contactHeight(wp.x, wp.z), "skin clears slopes and full cheek profile");
            if (wp.z <= 0.96f && std::fabs(wp.x) >= PianoMetrics::KeyMaxX() + 0.015f) {
                cheek = std::max(cheek, 0.44f - wp.y);
            }
            if (wp.z <= PianoMetrics::kKeyFrontZ && wp.y < 0.42f) {
                for (const auto& key : specs) {
                    if (std::fabs(wp.x - key.x) > key.width * 0.5f) continue;
                    if (key.isBlack && wp.z > PianoMetrics::kBlackKeyFrontZ - 0.13f) continue;
                    float delta = freshPiano.keyTopSurfaceY(key.midi) - wp.y;
                    if (delta > penetration) {
                        penetration = delta;
                        deep = wp;
                    }
                }
            }
            if (idleHand && wp.z >= PianoMetrics::kKeyBackZ - 0.05f && wp.z <= PianoMetrics::kBlackKeyFrontZ + 0.02f) {
                minIdleBlackZoneY = std::min(minIdleBlackZoneY, wp.y);
            }
        }
        if (penetration > 0.0001f || cheek > 0.0001f) {
            std::fprintf(stderr, "[FAIL] %s key penetration %.5f at %.3f %.3f %.3f, cheek %.3f\n",
                         label, penetration, deep.x, deep.y, deep.z, cheek);
            ++gFailures;
        }
        Check(maxDist < 2.50f, (std::string(label) + ": zero spiky outlier vertices").c_str());
        Check(minZ > PianoMetrics::kKeyBackZ - 0.15f, (std::string(label) + ": does not poke behind fallboard").c_str());
        if (idleHand && minIdleBlackZoneY < 1e8f) {
            if (minIdleBlackZoneY < blackTopY - 0.03f) {
                std::fprintf(stderr, "[FAIL] %s: idle hand sinks into black keys (minY=%.3f < %.3f)\n",
                             label, minIdleBlackZoneY, blackTopY - 0.03f);
                ++gFailures;
            }
        }
        for (int midi : activeMidis) {
            const auto& sp = PianoMetrics::SpecForMidi(midi);
            float expectedY = sp.isBlack ? blackTopY : PianoMetrics::kWhiteKeyTopY;
            float bestDx = 1e9f;
            float bestY = 0.0f;
            for (int f = 0; f < 5; ++f) {
                float dx = std::fabs(st.fingerTipWorld[f].x - sp.x);
                if (dx < bestDx) { bestDx = dx; bestY = st.fingerTipWorld[f].y; }
            }
            if (bestDx >= 0.08f || bestY < expectedY || bestY > expectedY + 0.14f) {
                std::fprintf(stderr, "[FAIL] %s: active midi=%d tip dx=%.3f y=%.3f (expected y in [%.3f, %.3f])\n",
                             label, midi, bestDx, bestY, expectedY, expectedY + 0.14f);
                ++gFailures;
            }
        }
    };

    if (!leftRig.isProceduralFallback && !rightRig.isProceduralFallback) {
        // (a) Idle rest pose
        {
            HandKinematicsSolver s;
            s.configure(leftRig, rightRig);
            StageSnapshot idleSnap;
            StageSettings st;
            st.showHands = true;
            s.update(1.0f / 60.0f, idleSnap, st, freshPiano);
            verifySkinnedHand("IdleLH", s.leftState(), leftRig, true, {});
            verifySkinnedHand("IdleRH", s.rightState(), rightRig, true, {});
        }
        // (b) Fur Elise opening: RH E5(76) f4, LH resting around A2(45)
        {
            HandKinematicsSolver s;
            s.configure(leftRig, rightRig);
            StageSnapshot fe;
            fe.hasExternalHandPoses = true;
            fe.rightHand.present = true;
            fe.rightHand.wristX = PianoMetrics::SpecForMidi(76).x - 0.15f;
            fe.rightHand.fingerMidis = {-1, -1, -1, 76, -1};
            fe.rightHand.fingerPress = {0, 0, 0, 1, 0};
            fe.leftHand.present = true;
            fe.leftHand.wristX = PianoMetrics::SpecForMidi(45).x + 0.25f;
            fe.leftHand.fingerMidis = {-1, -1, -1, -1, -1};
            StageSettings st;
            st.showHands = true;
            s.update(1.0f / 60.0f, fe, st, freshPiano);
            verifySkinnedHand("FurEliseRH", s.rightState(), rightRig, false, {76});
            verifySkinnedHand("FurEliseLH", s.leftState(), leftRig, true, {});
        }
        // (c) Black-key chords with thumb on black key
        {
            HandKinematicsSolver s;
            s.configure(leftRig, rightRig);
            StageSnapshot bc;
            bc.hasExternalHandPoses = true;
            bc.rightHand.present = true;
            bc.rightHand.wristX = PianoMetrics::SpecForMidi(70).x;
            bc.rightHand.spread = 1.08f;
            bc.rightHand.blackShift = -0.50f;
            bc.rightHand.fingerMidis = {66, -1, 70, -1, 73};
            bc.rightHand.fingerPress = {1, 0, 1, 0, 1};
            bc.leftHand.present = true;
            bc.leftHand.wristX = PianoMetrics::SpecForMidi(49).x;
            bc.leftHand.spread = 1.12f;
            bc.leftHand.blackShift = -0.50f;
            bc.leftHand.fingerMidis = {54, 49, -1, -1, 42};
            bc.leftHand.fingerPress = {1, 1, 0, 0, 1};
            StageSettings st;
            st.showHands = true;
            s.update(1.0f / 60.0f, bc, st, freshPiano);
            verifySkinnedHand("BlackChordRH", s.rightState(), rightRig, false, {66, 70, 73});
            verifySkinnedHand("BlackChordLH", s.leftState(), leftRig, false, {42, 49, 54});
        }
        {
            HandKinematicsSolver s;
            s.configure(leftRig, rightRig);
            StageSnapshot edge;
            edge.hasExternalHandPoses = true;
            edge.leftHand.present = edge.rightHand.present = true;
            edge.leftHand.wristX = PianoMetrics::KeyMinX();
            edge.rightHand.wristX = PianoMetrics::KeyMaxX();
            edge.leftHand.fingerMidis = {-1, -1, -1, -1, 21};
            edge.rightHand.fingerMidis = {-1, -1, -1, -1, 108};
            edge.leftHand.fingerPress = edge.rightHand.fingerPress = {0, 0, 0, 0, 1};
            s.update(1.0f / 60.0f, edge, StageSettings{}, freshPiano);
            verifySkinnedHand("EdgeLH", s.leftState(), leftRig, false, {21});
            verifySkinnedHand("EdgeRH", s.rightState(), rightRig, false, {108});
        }
        for (int f = 0; f < 5; ++f) {
            for (int m : {48, 49}) {
                HandKinematicsSolver s;
                s.configure(leftRig, rightRig);
                StageSnapshot one;
                one.hasExternalHandPoses = true;
                one.leftHand.present = one.rightHand.present = true;
                one.leftHand.wristX = PianoMetrics::SpecForMidi(m).x + (f - 2) * 0.2f;
                one.rightHand.wristX = PianoMetrics::SpecForMidi(m + 24).x - (f - 2) * 0.2f;
                one.leftHand.fingerMidis[f] = m;
                one.rightHand.fingerMidis[f] = m + 24;
                one.leftHand.fingerPress[f] = one.rightHand.fingerPress[f] = 1;
                if (m == 49) one.leftHand.blackShift = one.rightHand.blackShift = -0.3f;
                s.update(1.0f / 60.0f, one, StageSettings{}, freshPiano);
                std::string pose = std::to_string(m) + " finger " + std::to_string(f+1);
                verifySkinnedHand(("LH" + pose).c_str(), s.leftState(), leftRig, false, {});
                verifySkinnedHand(("RH" + pose).c_str(), s.rightState(), rightRig, false, {});
            }
        }
        // (d) Wide octave C4-C5
        {
            HandKinematicsSolver s;
            s.configure(leftRig, rightRig);
            StageSnapshot oc;
            oc.hasExternalHandPoses = true;
            oc.rightHand.present = true;
            oc.rightHand.wristX = 0.5f * (PianoMetrics::SpecForMidi(60).x + PianoMetrics::SpecForMidi(72).x);
            oc.rightHand.spread = 1.20f;
            oc.rightHand.fingerMidis = {60, -1, -1, -1, 72};
            oc.rightHand.fingerPress = {1, 0, 0, 0, 1};
            StageSettings st;
            st.showHands = true;
            s.update(1.0f / 60.0f, oc, st, freshPiano);
            verifySkinnedHand("WideOctaveRH", s.rightState(), rightRig, false, {60, 72});
        }
        std::printf("[stage3d] Real-GLB skinning & black-key clearance checks complete\n");
    }

    // -----------------------------------------------------------------------
    // 3. REAL PianoRenderer camera / projection / orbit / ray-pick across ALL 6 form factors
    // -----------------------------------------------------------------------
    struct FormFactor {
        const char* name;
        int w;
        int h;
    };
    const FormFactor formFactors[] = {
        {"compactPortrait",  360,  800},
        {"widePhonePuraX",   480,  770},
        {"compactLandscape", 852,  393},
        {"squareFoldable",   740,  800},
        {"tabletLandscape", 1280,  800},
        {"wideTriFold",     1440,  960},
    };

    PianoRenderer& renderer = PianoRenderer::Instance();
    renderer.setHandRigs(leftRig, rightRig);
    int keyEvents = 0;
    int camEvents = 0;
    renderer.setEventCallback([&](const StageEvent& ev) {
        if (ev.type == StageEventType::KeyDown || ev.type == StageEventType::KeyUp) ++keyEvents;
        if (ev.type == StageEventType::CameraAdjusted) ++camEvents;
    });

    OH_NativeXComponent xc;
    int dummyWin = 1;
    void* winPtr = &dummyWin;
    xc.width = formFactors[0].w;
    xc.height = formFactors[0].h;
    pianovis_test_egl::gSurfaceWidth.store(formFactors[0].w);
    pianovis_test_egl::gSurfaceHeight.store(formFactors[0].h);
    renderer.updateSnapshot(snap);
    renderer.setRenderActive(true);
    renderer.onSurfaceCreated(&xc, winPtr);

    auto waitFrames = [](int minAdditional) {
        int start = pianovis_test_egl::gSwapCount.load();
        auto deadline = std::chrono::steady_clock::now() + std::chrono::seconds(2);
        while (pianovis_test_egl::gSwapCount.load() < start + minAdditional &&
               std::chrono::steady_clock::now() < deadline) {
            std::this_thread::sleep_for(std::chrono::milliseconds(5));
        }
    };

    waitFrames(2);

    Check(pianovis_test_gl::gColorSamples == 4 && pianovis_test_gl::gDepthSamples == 4 &&
          pianovis_test_gl::gResolves > 0, "4x color and depth fallback resolves to single-sample window");
    std::vector<uint8_t> labels(64 * 64 * 4, 255);
    StageSettings labelSettings;
    labelSettings.keyLabelMode = KeyLabelMode::Solfege;
    renderer.setSettings(labelSettings);
    Check(renderer.uploadAtlasPixels("keyLabelsSolfege", 64, 64, labels.data(), labels.size()), "fixed atlas accepted");
    waitFrames(2);
    labelSettings.solfegeSystem = SolfegeSystem::Movable;
    snap.movableRootPc = 7;
    renderer.updateSnapshot(snap);
    renderer.setSettings(labelSettings);
    waitFrames(2);
    auto fixed = pianovis_test_gl::gFixedLabel.load();
    Check(fixed != 0 && pianovis_test_gl::gLastLabel != fixed && pianovis_test_gl::gDrawnLabel == pianovis_test_gl::gLastLabel, "movable labels keep fixed texture intact");
    snap.movableRootPc = 0;
    renderer.updateSnapshot(snap);
    waitFrames(2);

    Check(pianovis_test_gl::gDrawnLabel == fixed, "return to C restores the original atlas");

    const CameraPreset presets[] = {CameraPreset::Classic, CameraPreset::Performer, CameraPreset::Cinematic};
    const VisualMode modes[] = {VisualMode::Waterfall, VisualMode::Sheet};
    int configsTested = 0;

    for (const auto& ff : formFactors) {
        xc.width = static_cast<uint64_t>(ff.w);
        xc.height = static_cast<uint64_t>(ff.h);
        pianovis_test_egl::gSurfaceWidth.store(ff.w);
        pianovis_test_egl::gSurfaceHeight.store(ff.h);
        renderer.setViewportHintVp(static_cast<float>(ff.w), static_cast<float>(ff.h));
        renderer.onSurfaceChanged(&xc, winPtr);

        for (VisualMode mode : modes) {
            for (CameraPreset preset : presets) {
                StageSettings st;
                st.mode = mode;
                st.cameraPreset = preset;
                st.showHands = true;
                st.showPedal = true;
                st.showDynamics = true;
                st.noteBadgeMode = static_cast<NoteBadgeMode>(configsTested % 5);
                st.keyLabelMode = static_cast<KeyLabelMode>(configsTested % 3);
                st.solfegeSystem = (configsTested % 2 == 0) ? SolfegeSystem::Fixed : SolfegeSystem::Movable;
                renderer.setSettings(st);
                renderer.setTheme((configsTested % 2) == 0);
                renderer.resetCamera();
                waitFrames(2);

                // Sweep ray-pick across the viewport including corners & edges
                for (int gy = 0; gy < 5; ++gy) {
                    for (int gx = 0; gx < 5; ++gx) {
                        float px = ff.w * (gx / 4.0f);
                        float py = ff.h * (gy / 4.0f);
                        SendTouch(xc, OH_NATIVEXCOMPONENT_DOWN, 1, px, py);
                        SendTouch(xc, OH_NATIVEXCOMPONENT_UP, 1, px, py);
                    }
                }
                ++configsTested;
            }
        }

        // Orbit drag + 2-finger pinch zoom extreme in/out + pan + double-tap reset
        SendTouch(xc, OH_NATIVEXCOMPONENT_DOWN, 10, ff.w * 0.5f, ff.h * 0.2f);
        SendTouch(xc, OH_NATIVEXCOMPONENT_MOVE, 10, ff.w * 0.85f, ff.h * 0.35f, {{10, {ff.w * 0.85f, ff.h * 0.35f}}});
        SendTouch(xc, OH_NATIVEXCOMPONENT_MOVE, 10, ff.w * 0.15f, ff.h * 0.10f, {{10, {ff.w * 0.15f, ff.h * 0.10f}}});
        SendTouch(xc, OH_NATIVEXCOMPONENT_UP, 10, ff.w * 0.15f, ff.h * 0.10f);

        // 2-finger pinch zoom out/in
        SendTouch(xc, OH_NATIVEXCOMPONENT_DOWN, 20, ff.w * 0.4f, ff.h * 0.5f);
        SendTouch(xc, OH_NATIVEXCOMPONENT_DOWN, 21, ff.w * 0.6f, ff.h * 0.5f);
        SendTouch(xc, OH_NATIVEXCOMPONENT_MOVE, 20, ff.w * 0.1f, ff.h * 0.4f,
                  {{20, {ff.w * 0.1f, ff.h * 0.4f}}, {21, {ff.w * 0.9f, ff.h * 0.6f}}});
        SendTouch(xc, OH_NATIVEXCOMPONENT_MOVE, 20, ff.w * 0.49f, ff.h * 0.5f,
                  {{20, {ff.w * 0.49f, ff.h * 0.5f}}, {21, {ff.w * 0.51f, ff.h * 0.5f}}});
        SendTouch(xc, OH_NATIVEXCOMPONENT_UP, 20, ff.w * 0.49f, ff.h * 0.5f);
        SendTouch(xc, OH_NATIVEXCOMPONENT_UP, 21, ff.w * 0.51f, ff.h * 0.5f);
        waitFrames(2);
    }

    // -----------------------------------------------------------------------
    // 1b. Camera optics & framing invariants across form factors
    // -----------------------------------------------------------------------
    {
        auto projectNdc = [](const Vec3& p, const Vec3& camPos, const Vec3& lookAt, float vFovDeg, float aspect) {
            Vec3 f = Normalize(lookAt - camPos);
            float rLen = std::max(1e-6f, std::hypot(f.z, f.x));
            Vec3 r{-f.z / rLen, 0.0f, f.x / rLen};
            Vec3 u{-r.z * f.y, r.z * f.x - r.x * f.z, r.x * f.y};
            Vec3 v = p - camPos;
            float depth = std::max(1e-3f, Dot(v, f));
            float tanHalfV = std::tan(vFovDeg * 3.14159265f / 360.0f);
            float tanHalfH = tanHalfV * aspect;
            return std::pair<float, float>{Dot(v, r) / (depth * tanHalfH), Dot(v, u) / (depth * tanHalfV)};
        };

        struct CamCase { const char* name; float w; float h; VisualMode mode; CameraPreset preset; };
        const CamCase camCases[] = {
            {"phonePortraitWaterfall", 1280.0f, 2100.0f, VisualMode::Waterfall, CameraPreset::Classic},
            {"phonePortraitSheet", 1080.0f, 900.0f, VisualMode::Sheet, CameraPreset::Classic},
            {"phoneLandscapeSheet", 2832.0f, 380.0f, VisualMode::Sheet, CameraPreset::Classic},
            {"mediumLandscapeSheet", 2400.0f, 286.0f, VisualMode::Sheet, CameraPreset::Classic},
            {"shortLandscapeSheet", 2400.0f, 254.0f, VisualMode::Sheet, CameraPreset::Classic},
            {"tabletopSheet", 740.0f, 232.0f, VisualMode::Sheet, CameraPreset::Classic},
            {"tabletSheet", 2560.0f, 568.0f, VisualMode::Sheet, CameraPreset::Classic},
            {"squareExpandedWaterfall", 2160.0f, 1856.0f, VisualMode::Waterfall, CameraPreset::Classic},
            {"landscapePerformer", 2400.0f, 900.0f, VisualMode::Waterfall, CameraPreset::Performer},
            {"landscapeCinematic", 2400.0f, 900.0f, VisualMode::Waterfall, CameraPreset::Cinematic},
        };
        StageSnapshot csnap;
        csnap.songCenterX = 2.0f;
        csnap.songSpanWidth = 7.2f;
        for (const auto& cc : camCases) {
            StageSettings cst;
            cst.mode = cc.mode;
            cst.cameraPreset = cc.preset;
            auto target = PianoRenderer::ComputeBaseCameraTarget(csnap, cst, cc.w, cc.h, 0.0f);
            float aspect = cc.w / cc.h;
            float hFovDeg = 2.0f * std::atan(std::tan(target.effectiveVFovDeg * 3.14159265f / 360.0f) * aspect) * 180.0f / 3.14159265f;
            float maxH = (cc.mode == VisualMode::Sheet) ? 64.5f : 72.5f;
            Check(std::isfinite(target.pos.x) && std::isfinite(target.pos.y) && std::isfinite(target.pos.z),
                  "camera pos finite");
            Check(std::isfinite(target.lookAt.x) && std::isfinite(target.lookAt.y) && std::isfinite(target.lookAt.z),
                  "camera lookAt finite");
            Check(target.baseDist >= 2.9f && target.baseDist <= 48.0f,
                  "camera baseDist clamped within [2.9, 48.0] range");
            Check(hFovDeg <= maxH, "camera hFov capped to prevent fisheye flare");

            if (cc.mode == VisualMode::Sheet) {
                float cheekX = PianoMetrics::kKeyboardTotalWidth * 0.5f + 0.36f;
                auto fPt = projectNdc({cheekX, 0.32f, 0.96f}, target.pos, target.lookAt, target.effectiveVFovDeg, aspect);
                auto bPt = projectNdc({cheekX, 0.56f, -0.82f}, target.pos, target.lookAt, target.effectiveVFovDeg, aspect);
                float dxPx = (fPt.first - bPt.first) * 0.5f * cc.w;
                float dyPx = (bPt.second - fPt.second) * 0.5f * cc.h;
                float slantDeg = std::atan2(std::fabs(dxPx), std::max(1e-3f, std::fabs(dyPx))) * 180.0f / 3.14159265f;
                Check(slantDeg < 15.0f, "Sheet cheek slant < 15 deg");

                auto kL = projectNdc({-PianoMetrics::kWhiteKeyWidth * 0.5f, PianoMetrics::kWhiteKeyTopY, PianoMetrics::kKeyFrontZ}, target.pos, target.lookAt, target.effectiveVFovDeg, aspect);
                auto kR = projectNdc({PianoMetrics::kWhiteKeyWidth * 0.5f, PianoMetrics::kWhiteKeyTopY, PianoMetrics::kKeyFrontZ}, target.pos, target.lookAt, target.effectiveVFovDeg, aspect);
                auto kB = projectNdc({0.0f, PianoMetrics::kWhiteKeyTopY, PianoMetrics::kKeyBackZ}, target.pos, target.lookAt, target.effectiveVFovDeg, aspect);
                auto kF = projectNdc({0.0f, PianoMetrics::kWhiteKeyTopY, PianoMetrics::kKeyFrontZ}, target.pos, target.lookAt, target.effectiveVFovDeg, aspect);
                float keyWpx = std::fabs(kR.first - kL.first) * 0.5f * cc.w;
                float keyHpx = std::fabs(kB.second - kF.second) * 0.5f * cc.h;
                float hwRatio = keyHpx / std::max(1e-3f, keyWpx);
                Check(hwRatio >= 4.2f && hwRatio <= 6.4f, "Sheet white key H/W in [4.2, 6.4]");

                float yTop = projectNdc({0.0f, 0.42f, aspect > 7.5f ? PianoMetrics::kKeyBackZ : -0.92f}, target.pos, target.lookAt, target.effectiveVFovDeg, aspect).second;
                float yBot = projectNdc({0.0f, aspect > 7.5f ? 0.0f : -0.36f, aspect > 7.5f ? PianoMetrics::kKeyFrontZ : 0.96f}, target.pos, target.lookAt, target.effectiveVFovDeg, aspect).second;
                Check(std::fabs(yTop) <= 0.96f && std::fabs(yBot) <= 0.96f, "Sheet playable vertical bounds within [-0.96, 0.96]");

                float outerX = PianoMetrics::kKeyboardTotalWidth * 0.5f + 0.64f + 0.04f + 0.025f;
                float xL = projectNdc({-outerX, PianoMetrics::kWhiteKeyTopY, PianoMetrics::kKeyFrontZ}, target.pos, target.lookAt, target.effectiveVFovDeg, aspect).first;
                float xR = projectNdc({outerX, PianoMetrics::kWhiteKeyTopY, PianoMetrics::kKeyFrontZ}, target.pos, target.lookAt, target.effectiveVFovDeg, aspect).first;
                float widthPct = 50.0f * (xR - xL);
                Check(widthPct >= 80.0f && widthPct <= 98.0f && xL > -1 && xR < 1, "Sheet fits both ends at 80-98%");
                if (aspect > 7.0f) {
                    Check(widthPct * 805 / 852 >= 80.0f, "full window coverage with a 47vp side cutout");
                }

                std::printf("[stage3d] cam %-24s aspect=%.2f vFov=%.1f hFov=%.1f W=%.1f%% slant=%.1fdeg keyH/W=%.2f yTop=%.2f yBot=%.2f dist=%.2f\n",
                            cc.name, aspect, target.effectiveVFovDeg, hFovDeg, widthPct, slantDeg, hwRatio, yTop, yBot, target.baseDist);
            } else {
                std::printf("[stage3d] cam %-24s aspect=%.2f vFov=%.1f hFov=%.1f dist=%.2f\n",
                            cc.name, aspect, target.effectiveVFovDeg, hFovDeg, target.baseDist);
            }
        }
    }

    int nonFinite = pianovis_test_gl::gNonFiniteUniforms.load();
    int swaps = pianovis_test_egl::gSwapCount.load();
    int draws = pianovis_test_gl::gDrawCalls.load();
    renderer.onSurfaceDestroyed(&xc, winPtr);
    int resolves = pianovis_test_gl::gResolves.load();
    for (int depth : {16, 24}) {
        pianovis_test_egl::gMaxSampleDepth = depth;
        renderer.onSurfaceCreated(&xc, winPtr);
        waitFrames(2);
        Check(pianovis_test_egl::gSamples == 4 && pianovis_test_egl::gDepth == depth, "native 4x selected");
        Check(pianovis_test_gl::gResolves == resolves, "no resolve into a multisample window");
        renderer.onSurfaceDestroyed(&xc, winPtr);
    }
    renderer.setRenderActive(false);

    Check(swaps > 0, "renderer produced frames");
    Check(draws > 0, "renderer issued draw calls");
    Check(nonFinite == 0, "ZERO non-finite GL uniforms across all 6 form factors x presets x modes x touches");
    std::printf("[stage3d] PianoRenderer: configs=%d swaps=%d draws=%d keyEvents=%d camEvents=%d nonFiniteUniforms=%d\n",
        configsTested, swaps, draws, keyEvents, camEvents, nonFinite);

    if (gFailures == 0) {
        std::printf("[PASS] test_stage3d_stress: 0 failures\n");
        return 0;
    }
    std::fprintf(stderr, "[FAIL] test_stage3d_stress: %d failures\n", gFailures);
    return 1;
}
