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
    std::printf("[stage3d] Cabinet lowest Y=%.3f (ebony=%.3f keybed=%.3f gold=%.3f felt=%.3f damper=%.3f)\n",
        lowestY, minCabY, minKbY, minGoldY, minFeltY, minDamperY);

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
        solver.update(dts[step % 6], s, st, piano);
        IsFiniteHandState(solver.leftState(), "leftHand");
        IsFiniteHandState(solver.rightState(), "rightHand");
    }
    std::printf("[stage3d] HandKinematicsSolver 500 extreme steps complete\n");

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

    int nonFinite = pianovis_test_gl::gNonFiniteUniforms.load();
    int swaps = pianovis_test_egl::gSwapCount.load();
    int draws = pianovis_test_gl::gDrawCalls.load();
    renderer.onSurfaceDestroyed(&xc, winPtr);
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
