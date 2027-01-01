#include "audio/piano_audio_engine.h"
#include "stage3d/glb_loader.h"
#include "zlib_bridge/zlib_bridge.h"

#include <napi/native_api.h>
#include <zlib.h>

#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <fstream>
#include <memory>
#include <string>
#include <vector>

namespace {

int gFailures = 0;

void Check(bool cond, const char* msg) {
    if (!cond) {
        std::fprintf(stderr, "[FAIL] %s\n", msg);
        ++gFailures;
    }
}

std::vector<uint8_t> ReadFileBytes(const std::string& path) {
    std::ifstream ifs(path, std::ios::binary);
    if (!ifs) return {};
    return std::vector<uint8_t>(std::istreambuf_iterator<char>(ifs), std::istreambuf_iterator<char>());
}

napi_value CallZlibFn(MockNapiEnv& env, napi_callback fn, napi_value argOrNull, bool passArg) {
    env.ClearException();
    env.currentArgs.clear();
    if (passArg) {
        env.currentArgs.push_back(argOrNull);
    }
    return fn(&env, nullptr);
}

void TestZlibBridge() {
    MockNapiEnv env;
    MockNapiValue exports;
    exports.kind = MockNapiValue::Kind::Object;
    pianovis::RegisterZlibBridge(&env, &exports);

    auto deflateIt = exports.props.find("deflateRaw");
    auto inflateIt = exports.props.find("inflateRaw");
    Check(deflateIt != exports.props.end(), "zlib_bridge exports deflateRaw");
    Check(inflateIt != exports.props.end(), "zlib_bridge exports inflateRaw");
    if (deflateIt == exports.props.end() || inflateIt == exports.props.end()) return;

    auto deflateFn = reinterpret_cast<napi_callback>(deflateIt->second);
    auto inflateFn = reinterpret_cast<napi_callback>(inflateIt->second);

    // 1. Empty payload round-trip
    MockNapiValue emptyArg;
    emptyArg.kind = MockNapiValue::Kind::ArrayBuffer;
    napi_value emptyDeflated = CallZlibFn(env, deflateFn, &emptyArg, true);
    Check(!env.hasException && emptyDeflated != nullptr, "deflateRaw handles empty ArrayBuffer");
    napi_value emptyInflated = CallZlibFn(env, inflateFn, emptyDeflated, true);
    Check(!env.hasException && emptyInflated != nullptr && emptyInflated->buffer.bytes.empty(),
          "inflateRaw round-trips empty payload");

    // 2. Large repetitive JSON score payload (100+ KB) round-trip
    std::string payload = "{\"notes\":[";
    for (int i = 0; i < 3000; ++i) {
        if (i > 0) payload += ",";
        payload += "{\"id\":\"n" + std::to_string(i) + "\",\"midi\":60,\"beat\":" + std::to_string(i * 0.5) + "}";
    }
    payload += "]}";

    MockNapiValue rawArg;
    rawArg.kind = MockNapiValue::Kind::ArrayBuffer;
    rawArg.buffer.bytes.assign(payload.begin(), payload.end());

    napi_value compressed = CallZlibFn(env, deflateFn, &rawArg, true);
    Check(!env.hasException && compressed != nullptr, "deflateRaw succeeds on JSON score payload");
    Check(compressed != nullptr && compressed->buffer.bytes.size() < payload.size() / 4,
          "deflateRaw actually compresses repetitive JSON payload");

    // Verify compressed stream is RFC 1951 raw deflate (no zlib header) via raw zlib inflateInit2(-MAX_WBITS)
    if (compressed != nullptr) {
        std::vector<uint8_t> rawCheck(payload.size());
        z_stream zs{};
        Check(inflateInit2(&zs, -MAX_WBITS) == Z_OK, "raw zlib inflateInit2(-MAX_WBITS) succeeds");
        zs.next_in = compressed->buffer.bytes.data();
        zs.avail_in = static_cast<uInt>(compressed->buffer.bytes.size());
        zs.next_out = rawCheck.data();
        zs.avail_out = static_cast<uInt>(rawCheck.size());
        const int zret = inflate(&zs, Z_FINISH);
        inflateEnd(&zs);
        Check(zret == Z_STREAM_END && zs.total_out == payload.size(),
              "deflateRaw emits valid RFC 1951 raw deflate stream");
    }

    napi_value restored = CallZlibFn(env, inflateFn, compressed, true);
    Check(!env.hasException && restored != nullptr, "inflateRaw succeeds on valid raw deflate");
    if (restored != nullptr) {
        Check(restored->buffer.bytes.size() == payload.size() &&
              std::memcmp(restored->buffer.bytes.data(), payload.data(), payload.size()) == 0,
              "inflateRaw restores exact byte-for-byte JSON payload");
    }

    // 3. Corrupted stream must throw error cleanly
    MockNapiValue corruptArg;
    corruptArg.kind = MockNapiValue::Kind::ArrayBuffer;
    corruptArg.buffer.bytes = { 0xDE, 0xAD, 0xBE, 0xEF, 0x01, 0x02, 0x03 };
    napi_value badOut = CallZlibFn(env, inflateFn, &corruptArg, true);
    Check(badOut == nullptr && env.hasException, "inflateRaw throws on corrupted bytes");

    // 4. Missing argument or wrong type must throw type error cleanly
    CallZlibFn(env, inflateFn, nullptr, false);
    Check(env.hasException && env.exceptionCode == "EINVAL", "inflateRaw throws EINVAL on missing arg");

    MockNapiValue nonBuf;
    nonBuf.kind = MockNapiValue::Kind::Object;
    CallZlibFn(env, deflateFn, &nonBuf, true);
    Check(env.hasException && env.exceptionCode == "EINVAL", "deflateRaw throws EINVAL on non-ArrayBuffer");

    std::printf("[PASS] zlib_bridge host tests\n");
}

void ValidateRigCommon(const pianovis::stage3d::HandRigData& rig, size_t minJoints, const char* label) {
    Check(!rig.vertices.empty(), label);
    Check(!rig.indices.empty() && (rig.indices.size() % 3 == 0), "hand rig triangles valid");
    Check(rig.jointNodeIndices.size() >= minJoints, "hand rig meets minimum bone count");
    Check(rig.jointNodeIndices.size() <= pianovis::stage3d::kMaxHandJoints, "hand rig joint count <= max");

    for (const auto& v : rig.vertices) {
        Check(std::isfinite(v.px) && std::isfinite(v.py) && std::isfinite(v.pz), "vertex pos finite");
        Check(std::isfinite(v.nx) && std::isfinite(v.ny) && std::isfinite(v.nz), "vertex normal finite");
        const float wsum = v.w0 + v.w1 + v.w2 + v.w3;
        Check(std::fabs(wsum - 1.0f) < 0.05f, "vertex skin weights normalized");
        Check(v.j0 < pianovis::stage3d::kMaxHandJoints &&
              v.j1 < pianovis::stage3d::kMaxHandJoints &&
              v.j2 < pianovis::stage3d::kMaxHandJoints &&
              v.j3 < pianovis::stage3d::kMaxHandJoints, "vertex joint indices within range");
    }
}

void TestGlbLoader() {
    // 1. Procedural fallback rigs (wrist + 5x4 finger phalanges = 21 joints)
    auto leftFallback = pianovis::stage3d::BuildProceduralHandRig(false);
    auto rightFallback = pianovis::stage3d::BuildProceduralHandRig(true);
    Check(leftFallback.isProceduralFallback && !leftFallback.isRight, "left procedural fallback flags");
    Check(rightFallback.isProceduralFallback && rightFallback.isRight, "right procedural fallback flags");
    ValidateRigCommon(leftFallback, 21, "left procedural rig valid");
    ValidateRigCommon(rightFallback, 21, "right procedural rig valid");

    // 2. Reject invalid GLB buffers safely
    pianovis::stage3d::HandRigData dummy;
    Check(!pianovis::stage3d::ParseHandGLB(nullptr, 0, true, dummy), "reject null GLB");
    const uint8_t tiny[8] = { 'g', 'l', 'T', 'F', 2, 0, 0, 0 };
    Check(!pianovis::stage3d::ParseHandGLB(tiny, sizeof(tiny), true, dummy), "reject truncated GLB header");
    const uint8_t badMagic[20] = { 'B', 'A', 'D', '!', 2, 0, 0, 0, 20, 0, 0, 0 };
    Check(!pianovis::stage3d::ParseHandGLB(badMagic, sizeof(badMagic), true, dummy), "reject bad GLB magic");
    const uint8_t badVersion[20] = { 'g', 'l', 'T', 'F', 1, 0, 0, 0, 20, 0, 0, 0 };
    Check(!pianovis::stage3d::ParseHandGLB(badVersion, sizeof(badVersion), true, dummy), "reject GLB v1");

    // 3. Optional real NativeData GLB assets (via PIANOVIS_NATIVE_DATA_DIR or relative path)
    const char* envDir = std::getenv("PIANOVIS_NATIVE_DATA_DIR");
    std::string baseDir = envDir && *envDir
        ? std::string(envDir)
        : "harmony/entry/src/main/resources/rawfile/NativeData";
    auto leftBytes = ReadFileBytes(baseDir + "/models/hands/left.glb");
    auto rightBytes = ReadFileBytes(baseDir + "/models/hands/right.glb");
    if (!leftBytes.empty() && !rightBytes.empty()) {
        pianovis::stage3d::HandRigData leftReal;
        pianovis::stage3d::HandRigData rightReal;
        Check(pianovis::stage3d::ParseHandGLB(leftBytes.data(), leftBytes.size(), false, leftReal),
              "Parse real left.glb succeeds");
        Check(pianovis::stage3d::ParseHandGLB(rightBytes.data(), rightBytes.size(), true, rightReal),
              "Parse real right.glb succeeds");
        Check(!leftReal.isProceduralFallback && !rightReal.isProceduralFallback,
              "Real GLB rigs do not fall back");
        ValidateRigCommon(leftReal, pianovis::stage3d::kHandBoneCount, "real left.glb rig valid");
        ValidateRigCommon(rightReal, pianovis::stage3d::kHandBoneCount, "real right.glb rig valid");
        std::printf("[PASS] glb_loader host tests (incl. real left/right GLBs)\n");
    } else {
        std::printf("[PASS] glb_loader host tests (procedural + malformed checks)\n");
    }
}

void CheckFinitePcm(const pianovis::audio::OfflineRenderResult& res, const char* label) {
    Check(res.channels == 2, "offline render is stereo");
    Check(res.interleavedPcm.size() == res.frames * 2, "offline render buffer size matches frames*2");
    for (float s : res.interleavedPcm) {
        if (!std::isfinite(s)) {
            Check(false, label);
            return;
        }
    }
}

float TailRms(const pianovis::audio::OfflineRenderResult& res, size_t startFrame) {
    if (startFrame >= res.frames) return 0.0f;
    double sumSq = 0.0;
    size_t count = 0;
    for (size_t f = startFrame; f < res.frames; ++f) {
        const float l = res.interleavedPcm[f * 2];
        const float r = res.interleavedPcm[f * 2 + 1];
        sumSq += static_cast<double>(l) * l + static_cast<double>(r) * r;
        count += 2;
    }
    return count > 0 ? static_cast<float>(std::sqrt(sumSq / static_cast<double>(count))) : 0.0f;
}

void TestAudioOfflineRender() {
    pianovis::audio::PianoAudioEngine engine;
    engine.SetTestMuted(true);
    Check(engine.IsTestMuted(), "engine honors testMuted");
    Check(engine.Init(48000.0), "engine Init(48000) succeeds in testMuted mode");

    // 1. Silent baseline
    auto silence = engine.RenderOfflineForTest(0.1, 48000.0);
    CheckFinitePcm(silence, "silence finite");
    Check(silence.peak < 1e-6f && silence.rms < 1e-6f, "idle engine renders exact silence");

    // 2. Single note render (synth fallback)
    engine.SetVolume(0.85);
    engine.TriggerNote(60, 0.9, 0.3);
    auto noteRes = engine.RenderOfflineForTest(0.6, 48000.0);
    CheckFinitePcm(noteRes, "note render finite");
    Check(noteRes.peak > 0.05f && noteRes.peak <= 1.0f, "note render audible and bounded <= 1.0");
    Check(noteRes.rms > 0.005f, "note render has meaningful RMS energy");

    // 3. Sustain pedal holds tail longer than damper release
    engine.Stop(false);
    (void)engine.RenderOfflineForTest(0.2, 48000.0);

    engine.UpdatePedals(false, false, false);
    engine.TriggerNote(64, 0.85, 0.1);
    auto shortTail = engine.RenderOfflineForTest(0.7, 48000.0);
    const float rmsNoPedal = TailRms(shortTail, static_cast<size_t>(0.45 * 48000.0));

    engine.Stop(false);
    (void)engine.RenderOfflineForTest(0.2, 48000.0);

    engine.UpdatePedals(true, false, false);
    engine.TriggerNote(64, 0.85, 0.1);
    auto longTail = engine.RenderOfflineForTest(0.7, 48000.0);
    const float rmsWithPedal = TailRms(longTail, static_cast<size_t>(0.45 * 48000.0));
    Check(rmsWithPedal > rmsNoPedal * 1.5f, "sustain pedal preserves significantly more tail energy");

    // 4. Smooth fade-out stop vs immediate stop
    engine.Stop(true);
    auto fadeTail = engine.RenderOfflineForTest(0.4, 48000.0);
    CheckFinitePcm(fadeTail, "smooth stop fade finite");
    Check(fadeTail.peak > 0.001f, "smooth stop lets existing voice fade out cleanly");

    engine.UpdatePedals(false, false, false);
    engine.Stop(false);
    (void)engine.RenderOfflineForTest(0.2, 48000.0);

    // 5. Sequencer with notes + metronome + vocal solfege
    auto timeline = std::make_unique<pianovis::audio::CompiledTimeline>();
    timeline->baseBpm = 120.0;
    timeline->totalBeats = 4.0;
    timeline->maxDuration = 2.0;
    timeline->notes.push_back({ 0.0, 1.0, 60, 0, 0.85f, 0.0f });
    timeline->notes.push_back({ 1.0, 1.0, 64, 0, 0.85f, 0.0f });
    timeline->leads.push_back({ 0.0, 0.9, 60, 0, 0, 0, 0.85f });
    timeline->metronomes.push_back({ 0.0, true });
    timeline->metronomes.push_back({ 1.0, false });

    engine.SetMetronome(true, 0.9);
    engine.SetVocalSolfege(pianovis::audio::VocalSolfegeMode::Fixed, 0.85);
    engine.ScheduleScore(std::move(timeline), 0.0, true, 1.0);
    auto seqRes = engine.RenderOfflineForTest(1.0, 48000.0);
    CheckFinitePcm(seqRes, "sequencer render finite");
    Check(seqRes.peak > 0.05f && seqRes.peak <= 1.0f, "sequencer render audible and soft-clipped <= 1.0");
    Check(engine.GetCurrentBeat() > 1.5, "sequencer advances currentBeat during offline render");

    // 6. Pause freezes beat, Seek jumps accurately
    engine.Pause();
    const double pausedBeat = engine.GetCurrentBeat();
    (void)engine.RenderOfflineForTest(0.15, 48000.0);
    Check(std::fabs(engine.GetCurrentBeat() - pausedBeat) < 1e-4, "Pause freezes sequencer beat");

    engine.Seek(2.5, false);
    (void)engine.RenderOfflineForTest(0.05, 48000.0);
    Check(std::fabs(engine.GetCurrentBeat() - 2.5) < 0.05, "Seek moves sequencer to target beat");

    engine.Shutdown();
    std::printf("[PASS] audio offline render host tests\n");
}

}  // namespace

int main() {
    TestZlibBridge();
    TestGlbLoader();
    TestAudioOfflineRender();
    if (gFailures > 0) {
        std::fprintf(stderr, "TOTAL C++ HOST TEST FAILURES: %d\n", gFailures);
        return 1;
    }
    std::printf("ALL C++ HOST UNIT TESTS PASSED\n");
    return 0;
}
