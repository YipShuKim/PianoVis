#include "zlib_bridge.h"

#include <hilog/log.h>
#include <zlib.h>

#include <algorithm>
#include <cstdint>
#include <cstring>
#include <string>
#include <vector>

#undef LOG_DOMAIN
#undef LOG_TAG
#define LOG_DOMAIN 0x0001
#define LOG_TAG "PianoVisZlib"

namespace {

// Cap decompressed and compressed output to 64 MB to prevent zip-bomb allocations.
constexpr size_t kMaxZlibOutputBytes = 64u * 1024u * 1024u;
constexpr size_t kChunkBytes = 64u * 1024u;

bool ExtractArrayBufferArg(
    napi_env env,
    napi_callback_info info,
    const uint8_t** outData,
    size_t* outLength
) {
    size_t argc = 1;
    napi_value argv[1] = { nullptr };
    napi_status status = napi_get_cb_info(env, info, &argc, argv, nullptr, nullptr);
    if (status != napi_ok || argc < 1) {
        napi_throw_type_error(env, "EINVAL", "Expected 1 ArrayBuffer argument.");
        return false;
    }

    bool isArrayBuffer = false;
    status = napi_is_arraybuffer(env, argv[0], &isArrayBuffer);
    if (status != napi_ok || !isArrayBuffer) {
        napi_throw_type_error(env, "EINVAL", "Argument must be an ArrayBuffer.");
        return false;
    }

    void* rawData = nullptr;
    size_t byteLength = 0;
    status = napi_get_arraybuffer_info(env, argv[0], &rawData, &byteLength);
    if (status != napi_ok) {
        napi_throw_error(env, "EIO", "Failed to read ArrayBuffer metadata.");
        return false;
    }

    if (byteLength > 0 && rawData == nullptr) {
        napi_throw_error(env, "EINVAL", "ArrayBuffer backing store is null.");
        return false;
    }

    *outData = static_cast<const uint8_t*>(rawData);
    *outLength = byteLength;
    return true;
}

napi_value CreateArrayBufferFromVector(napi_env env, const std::vector<uint8_t>& buffer) {
    void* outPtr = nullptr;
    napi_value result = nullptr;
    napi_status status = napi_create_arraybuffer(env, buffer.size(), &outPtr, &result);
    if (status != napi_ok || result == nullptr) {
        napi_throw_error(env, "ENOMEM", "Failed to allocate output ArrayBuffer.");
        return nullptr;
    }
    if (!buffer.empty() && outPtr != nullptr) {
        std::memcpy(outPtr, buffer.data(), buffer.size());
    }
    return result;
}

napi_value InflateRaw(napi_env env, napi_callback_info info) {
    const uint8_t* inputData = nullptr;
    size_t inputLen = 0;
    if (!ExtractArrayBufferArg(env, info, &inputData, &inputLen)) {
        return nullptr;
    }

    if (inputLen == 0) {
        std::vector<uint8_t> empty;
        return CreateArrayBufferFromVector(env, empty);
    }

    z_stream stream;
    std::memset(&stream, 0, sizeof(stream));

    // -MAX_WBITS selects raw RFC 1951 deflate without zlib/gzip headers.
    int initRet = inflateInit2(&stream, -MAX_WBITS);
    if (initRet != Z_OK) {
        napi_throw_error(env, "EZLIB", "inflateInit2 failed.");
        return nullptr;
    }

    stream.next_in = const_cast<Bytef*>(static_cast<const Bytef*>(inputData));
    stream.avail_in = static_cast<uInt>(std::min(inputLen, static_cast<size_t>(UINT32_MAX)));
    size_t inputOffset = stream.avail_in;

    std::vector<uint8_t> output;
    const size_t initialReserve = std::min(kMaxZlibOutputBytes, std::max(kChunkBytes, inputLen * 4u));
    output.reserve(initialReserve);

    uint8_t chunk[kChunkBytes];
    int ret = Z_OK;
    bool overflow = false;

    do {
        if (stream.avail_in == 0 && inputOffset < inputLen) {
            const size_t remaining = inputLen - inputOffset;
            const uInt feed = static_cast<uInt>(std::min(remaining, static_cast<size_t>(UINT32_MAX)));
            stream.next_in = const_cast<Bytef*>(static_cast<const Bytef*>(inputData + inputOffset));
            stream.avail_in = feed;
            inputOffset += feed;
        }

        stream.next_out = chunk;
        stream.avail_out = static_cast<uInt>(sizeof(chunk));
        ret = inflate(&stream, Z_NO_FLUSH);

        const size_t produced = sizeof(chunk) - static_cast<size_t>(stream.avail_out);
        if (produced > 0) {
            if (output.size() > kMaxZlibOutputBytes - produced) {
                overflow = true;
                break;
            }
            output.insert(output.end(), chunk, chunk + produced);
        }

        if (ret == Z_STREAM_END) {
            break;
        }
        if (ret != Z_OK && ret != Z_BUF_ERROR) {
            break;
        }
        if (ret == Z_BUF_ERROR && produced == 0 && stream.avail_in == 0 && inputOffset >= inputLen) {
            break;
        }
    } while (true);

    inflateEnd(&stream);

    if (overflow) {
        OH_LOG_ERROR(LOG_APP, "inflateRaw aborted: output exceeded %{public}zu bytes", kMaxZlibOutputBytes);
        napi_throw_error(env, "EFBIG", "Inflated output exceeded 64 MB safety limit.");
        return nullptr;
    }

    if (ret != Z_STREAM_END) {
        std::string msg = "Raw deflate inflate failed (zlib code " + std::to_string(ret) + ").";
        OH_LOG_ERROR(LOG_APP, "%{public}s", msg.c_str());
        napi_throw_error(env, "EZLIB", msg.c_str());
        return nullptr;
    }

    return CreateArrayBufferFromVector(env, output);
}

napi_value DeflateRaw(napi_env env, napi_callback_info info) {
    const uint8_t* inputData = nullptr;
    size_t inputLen = 0;
    if (!ExtractArrayBufferArg(env, info, &inputData, &inputLen)) {
        return nullptr;
    }

    if (inputLen > kMaxZlibOutputBytes) {
        napi_throw_error(env, "EFBIG", "Input exceeds 64 MB safety limit.");
        return nullptr;
    }

    z_stream stream;
    std::memset(&stream, 0, sizeof(stream));

    // -MAX_WBITS emits raw RFC 1951 deflate without zlib/gzip headers.
    int initRet = deflateInit2(
        &stream,
        Z_DEFAULT_COMPRESSION,
        Z_DEFLATED,
        -MAX_WBITS,
        8,
        Z_DEFAULT_STRATEGY
    );
    if (initRet != Z_OK) {
        napi_throw_error(env, "EZLIB", "deflateInit2 failed.");
        return nullptr;
    }

    stream.next_in = inputLen > 0
        ? const_cast<Bytef*>(static_cast<const Bytef*>(inputData))
        : Z_NULL;
    stream.avail_in = static_cast<uInt>(std::min(inputLen, static_cast<size_t>(UINT32_MAX)));
    size_t inputOffset = stream.avail_in;

    std::vector<uint8_t> output;
    const size_t bound = static_cast<size_t>(deflateBound(&stream, static_cast<uLong>(inputLen)));
    output.reserve(std::min(kMaxZlibOutputBytes, std::max(kChunkBytes, bound)));

    uint8_t chunk[kChunkBytes];
    int ret = Z_OK;
    bool overflow = false;

    do {
        if (stream.avail_in == 0 && inputOffset < inputLen) {
            const size_t remaining = inputLen - inputOffset;
            const uInt feed = static_cast<uInt>(std::min(remaining, static_cast<size_t>(UINT32_MAX)));
            stream.next_in = const_cast<Bytef*>(static_cast<const Bytef*>(inputData + inputOffset));
            stream.avail_in = feed;
            inputOffset += feed;
        }

        const int flush = (inputOffset >= inputLen) ? Z_FINISH : Z_NO_FLUSH;
        stream.next_out = chunk;
        stream.avail_out = static_cast<uInt>(sizeof(chunk));
        ret = deflate(&stream, flush);

        const size_t produced = sizeof(chunk) - static_cast<size_t>(stream.avail_out);
        if (produced > 0) {
            if (output.size() > kMaxZlibOutputBytes - produced) {
                overflow = true;
                break;
            }
            output.insert(output.end(), chunk, chunk + produced);
        }

        if (ret == Z_STREAM_END) {
            break;
        }
        if (ret != Z_OK && ret != Z_BUF_ERROR) {
            break;
        }
    } while (true);

    deflateEnd(&stream);

    if (overflow) {
        OH_LOG_ERROR(LOG_APP, "deflateRaw aborted: output exceeded %{public}zu bytes", kMaxZlibOutputBytes);
        napi_throw_error(env, "EFBIG", "Deflated output exceeded 64 MB safety limit.");
        return nullptr;
    }

    if (ret != Z_STREAM_END) {
        std::string msg = "Raw deflate compression failed (zlib code " + std::to_string(ret) + ").";
        OH_LOG_ERROR(LOG_APP, "%{public}s", msg.c_str());
        napi_throw_error(env, "EZLIB", msg.c_str());
        return nullptr;
    }

    return CreateArrayBufferFromVector(env, output);
}

}  // namespace

namespace pianovis {

void RegisterZlibBridge(napi_env env, napi_value exports) {
    napi_property_descriptor desc[] = {
        { "inflateRaw", nullptr, InflateRaw, nullptr, nullptr, nullptr, napi_default, nullptr },
        { "deflateRaw", nullptr, DeflateRaw, nullptr, nullptr, nullptr, napi_default, nullptr }
    };
    napi_define_properties(env, exports, sizeof(desc) / sizeof(desc[0]), desc);
}

}  // namespace pianovis
