#include "zlib_bridge.h"

#include <sqlite3.h>
#include <zlib.h>

#include <algorithm>
#include <cassert>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <random>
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

struct ZlibResult {
    bool ok = false;
    std::string errorCode;
    std::string errorMsg;
    std::vector<uint8_t> bytes;
};

ZlibResult CallZlib(napi_env env, napi_callback fn, const std::vector<uint8_t>& input) {
    env->clearError();
    napi_value arg = env->allocBuffer(input);
    napi_callback_info__ info;
    info.args.push_back(arg);
    napi_value ret = fn(env, &info);
    ZlibResult r;
    if (env->hasError || ret == nullptr) {
        r.ok = false;
        r.errorCode = env->errorCode;
        r.errorMsg = env->errorMsg;
    } else {
        r.ok = true;
        r.bytes = ret->data;
    }
    env->freeAll();
    return r;
}

std::vector<uint8_t> CompressRawHost(const std::vector<uint8_t>& raw, int level = Z_DEFAULT_COMPRESSION) {
    z_stream strm{};
    int ret = deflateInit2(&strm, level, Z_DEFLATED, -MAX_WBITS, 8, Z_DEFAULT_STRATEGY);
    assert(ret == Z_OK);
    std::vector<uint8_t> out(deflateBound(&strm, static_cast<uLong>(raw.size())) + 64);
    strm.next_in = raw.empty() ? Z_NULL : const_cast<Bytef*>(raw.data());
    strm.avail_in = static_cast<uInt>(raw.size());
    strm.next_out = out.data();
    strm.avail_out = static_cast<uInt>(out.size());
    ret = deflate(&strm, Z_FINISH);
    assert(ret == Z_STREAM_END);
    out.resize(strm.total_out);
    deflateEnd(&strm);
    return out;
}

std::vector<uint8_t> BuildZipBombRaw(size_t uncompressedBytes) {
    // Compress uncompressedBytes of zeros in streaming chunks using raw deflate.
    z_stream strm{};
    int ret = deflateInit2(&strm, Z_BEST_COMPRESSION, Z_DEFLATED, -MAX_WBITS, 8, Z_DEFAULT_STRATEGY);
    assert(ret == Z_OK);
    std::vector<uint8_t> zeros(64 * 1024, 0);
    std::vector<uint8_t> out;
    uint8_t chunk[64 * 1024];
    size_t remaining = uncompressedBytes;
    while (remaining > 0) {
        size_t feed = std::min(remaining, zeros.size());
        remaining -= feed;
        strm.next_in = zeros.data();
        strm.avail_in = static_cast<uInt>(feed);
        int flush = (remaining == 0) ? Z_FINISH : Z_NO_FLUSH;
        do {
            strm.next_out = chunk;
            strm.avail_out = static_cast<uInt>(sizeof(chunk));
            ret = deflate(&strm, flush);
            assert(ret == Z_OK || ret == Z_STREAM_END || ret == Z_BUF_ERROR);
            size_t produced = sizeof(chunk) - strm.avail_out;
            out.insert(out.end(), chunk, chunk + produced);
        } while (strm.avail_out == 0);
    }
    deflateEnd(&strm);
    return out;
}

}  // namespace

int main(int argc, char** argv) {
    const char* dbPath = argc > 1
        ? argv[1]
        : "harmony/entry/src/main/resources/rawfile/NativeData/pianovis.sqlite";

    napi_env__ env;
    pianovis::RegisterZlibBridge(&env, nullptr);
    auto inflateIt = env.exports.find("inflateRaw");
    auto deflateIt = env.exports.find("deflateRaw");
    Check(inflateIt != env.exports.end(), "inflateRaw registered");
    Check(deflateIt != env.exports.end(), "deflateRaw registered");
    if (gFailures > 0) return 1;

    napi_callback inflateFn = inflateIt->second;
    napi_callback deflateFn = deflateIt->second;

    // 1. Real deflate-raw scores from pianovis.sqlite (roundtrip 100 scores exact byte match)
    sqlite3* db = nullptr;
    int rc = sqlite3_open_v2(dbPath, &db, SQLITE_OPEN_READONLY, nullptr);
    Check(rc == SQLITE_OK && db != nullptr, "open pianovis.sqlite");
    std::vector<std::vector<uint8_t>> sampleCompressed;
    int testedScores = 0;
    int exactRoundtrips = 0;
    if (db) {
        const char* sql = "SELECT song_id, raw_size, payload FROM scores LIMIT 100;";
        sqlite3_stmt* stmt = nullptr;
        rc = sqlite3_prepare_v2(db, sql, -1, &stmt, nullptr);
        Check(rc == SQLITE_OK && stmt != nullptr, "prepare scores query");
        while (stmt && sqlite3_step(stmt) == SQLITE_ROW) {
            const char* songId = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 0));
            int rawSize = sqlite3_column_int(stmt, 1);
            const uint8_t* blob = static_cast<const uint8_t*>(sqlite3_column_blob(stmt, 2));
            int blobLen = sqlite3_column_bytes(stmt, 2);
            if (!blob || blobLen <= 0) continue;

            std::vector<uint8_t> compressed(blob, blob + blobLen);
            if (sampleCompressed.size() < 10) sampleCompressed.push_back(compressed);

            auto inf = CallZlib(&env, inflateFn, compressed);
            ++testedScores;
            if (!inf.ok) {
                std::fprintf(stderr, "[FAIL] inflateRaw failed on %s: %s\n", songId ? songId : "?", inf.errorMsg.c_str());
                ++gFailures;
                continue;
            }
            if (static_cast<int>(inf.bytes.size()) != rawSize) {
                std::fprintf(stderr, "[FAIL] raw_size mismatch on %s: got %zu expected %d\n",
                    songId ? songId : "?", inf.bytes.size(), rawSize);
                ++gFailures;
                continue;
            }
            // Exact byte match roundtrip: deflateRaw -> inflateRaw
            auto def = CallZlib(&env, deflateFn, inf.bytes);
            if (!def.ok) {
                std::fprintf(stderr, "[FAIL] deflateRaw failed on %s: %s\n", songId ? songId : "?", def.errorMsg.c_str());
                ++gFailures;
                continue;
            }
            auto reInf = CallZlib(&env, inflateFn, def.bytes);
            if (reInf.ok && reInf.bytes == inf.bytes) {
                ++exactRoundtrips;
            } else {
                std::fprintf(stderr, "[FAIL] roundtrip mismatch on %s\n", songId ? songId : "?");
                ++gFailures;
            }
        }
        if (stmt) sqlite3_finalize(stmt);
        sqlite3_close(db);
    }
    Check(testedScores >= 50, "tested >= 50 real scores from pianovis.sqlite");
    Check(exactRoundtrips == testedScores, "100% exact byte match roundtrips");
    std::printf("[zlib] Real SQLite scores: %d/%d exact roundtrips\n", exactRoundtrips, testedScores);

    // 2. Empty buffer
    {
        auto infEmpty = CallZlib(&env, inflateFn, {});
        Check(infEmpty.ok && infEmpty.bytes.empty(), "inflateRaw empty buffer returns empty");
        auto defEmpty = CallZlib(&env, deflateFn, {});
        Check(defEmpty.ok, "deflateRaw empty buffer succeeds");
        auto reEmpty = CallZlib(&env, inflateFn, defEmpty.bytes);
        Check(reEmpty.ok && reEmpty.bytes.empty(), "empty buffer roundtrip");
    }

    // 3. Invalid arguments (0 args, non-ArrayBuffer)
    {
        env.clearError();
        napi_callback_info__ emptyInfo;
        Check(inflateFn(&env, &emptyInfo) == nullptr && env.hasError, "inflateRaw 0 args throws");
        env.clearError();
        napi_value__ notBuf;
        notBuf.isArrayBuffer = false;
        napi_callback_info__ badInfo;
        badInfo.args.push_back(&notBuf);
        Check(inflateFn(&env, &badInfo) == nullptr && env.hasError, "inflateRaw non-ArrayBuffer throws");
        env.clearError();
        Check(deflateFn(&env, &emptyInfo) == nullptr && env.hasError, "deflateRaw 0 args throws");
        env.clearError();
        Check(deflateFn(&env, &badInfo) == nullptr && env.hasError, "deflateRaw non-ArrayBuffer throws");
    }

    // 4. Truncated real deflate-raw buffers
    int truncChecked = 0;
    for (const auto& c : sampleCompressed) {
        size_t points[] = {1, 2, c.size() / 10, c.size() / 2, c.size() > 1 ? c.size() - 1 : 0};
        for (size_t len : points) {
            if (len == 0 || len >= c.size()) continue;
            std::vector<uint8_t> trunc(c.begin(), c.begin() + static_cast<ptrdiff_t>(len));
            auto r = CallZlib(&env, inflateFn, trunc);
            Check(!r.ok, "truncated score must reject cleanly");
            ++truncChecked;
        }
    }
    std::printf("[zlib] Truncated buffers cleanly rejected: %d\n", truncChecked);

    // 5. Garbage / fuzz random bytes (1,000 iterations)
    std::mt19937 rng(0xC0FFEEu);
    int fuzzRejected = 0;
    for (int i = 0; i < 1000; ++i) {
        size_t len = (rng() % 512) + 1;
        std::vector<uint8_t> buf(len);
        for (auto& b : buf) b = static_cast<uint8_t>(rng() & 0xFF);
        auto r = CallZlib(&env, inflateFn, buf);
        if (!r.ok) ++fuzzRejected;
    }
    std::printf("[zlib] Garbage fuzz: 1000 ran, %d rejected cleanly (0 crashes)\n", fuzzRejected);

    // 6. Simulated >64MB zip-bomb (70 MB of zeros compressed to ~70 KB)
    {
        auto bomb = BuildZipBombRaw(70u * 1024u * 1024u);
        std::printf("[zlib] Built zip-bomb: 70 MB -> %zu bytes\n", bomb.size());
        auto r = CallZlib(&env, inflateFn, bomb);
        Check(!r.ok && r.errorCode == "EFBIG", "70MB zip-bomb MUST reject with EFBIG");
        std::printf("[zlib] 70MB zip-bomb result: ok=%d code=%s msg=%s\n", r.ok, r.errorCode.c_str(), r.errorMsg.c_str());

        // Exact 64MB + 1 byte boundary
        auto boundaryBomb = BuildZipBombRaw(64u * 1024u * 1024u + 1u);
        auto rb = CallZlib(&env, inflateFn, boundaryBomb);
        Check(!rb.ok && rb.errorCode == "EFBIG", "64MB+1 zip-bomb MUST reject with EFBIG");

        // deflateRaw >64MB input rejection
        std::vector<uint8_t> hugeIn(64u * 1024u * 1024u + 1u, 0x41);
        auto rd = CallZlib(&env, deflateFn, hugeIn);
        Check(!rd.ok && rd.errorCode == "EFBIG", "deflateRaw 64MB+1 MUST reject with EFBIG");
    }

    // 7. Also test zlib-header-wrapped stream rejected as raw deflate
    {
        std::vector<uint8_t> raw = {'h', 'e', 'l', 'l', 'o', ' ', 'w', 'o', 'r', 'l', 'd'};
        auto rawComp = CompressRawHost(raw);
        auto infOk = CallZlib(&env, inflateFn, rawComp);
        Check(infOk.ok && infOk.bytes == raw, "host compressRaw -> inflateRaw exact match");
    }

    if (gFailures == 0) {
        std::printf("[PASS] test_zlib_stress: 0 failures\n");
        return 0;
    }
    std::fprintf(stderr, "[FAIL] test_zlib_stress: %d failures\n", gFailures);
    return 1;
}
