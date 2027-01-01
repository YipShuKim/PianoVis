#include "mp3_decoder.h"

#include <algorithm>
#include <atomic>
#include <chrono>
#include <cmath>
#include <condition_variable>
#include <cstring>
#include <mutex>
#include <vector>

#if defined(__OHOS__)
#include <hilog/log.h>
#include <multimedia/player_framework/native_avbuffer.h>
#include <multimedia/player_framework/native_avcodec_audiocodec.h>
#include <multimedia/player_framework/native_avcodec_base.h>
#include <multimedia/player_framework/native_avdemuxer.h>
#include <multimedia/player_framework/native_avformat.h>
#include <multimedia/player_framework/native_avsource.h>
#include <rawfile/raw_file.h>
#include <rawfile/raw_file_manager.h>

#undef LOG_DOMAIN
#undef LOG_TAG
#define LOG_DOMAIN 0x0002
#define LOG_TAG "PianoVisAudio"

namespace pianovis::audio {

namespace {

constexpr double kMaxSampleDurationSec = 6.5;
constexpr int16_t kLeadingSilenceThreshold = 15;   // ~0.00045 in float
constexpr int16_t kTrailingSilenceThreshold = 8;   // ~-72 dB

struct DecodeContext {
    std::mutex demuxMutex;
    OH_AVDemuxer* demuxer = nullptr;
    uint32_t audioTrackIndex = 0;

    std::mutex mutex;
    std::condition_variable cv;
    bool inputEos = false;
    bool outputEos = false;
    bool hasError = false;
    std::atomic<bool> stopping{false};

    int32_t sampleRate = 44100;
    int32_t channels = 2;
    int32_t sampleFormat = SAMPLE_S16LE;
    size_t maxFrames = 44100 * 7;

    std::vector<int16_t> left;
    std::vector<int16_t> right;
};

int16_t FloatToS16(float x) noexcept {
    const float clamped = std::clamp(x, -1.0f, 1.0f);
    return static_cast<int16_t>(std::lround(clamped * 32767.0f));
}

void TrimAndCompactSample(DecodedPcmSample& sample) {
    if (sample.left.size() <= 64) {
        return;
    }

    // 1. Trim MP3 encoder leading silence (up to 65ms) for razor-sharp key response.
    const size_t maxLeadTrim = std::min(sample.left.size() - 64, static_cast<size_t>(sample.sampleRate * 0.065));
    size_t firstAudible = 0;
    for (size_t i = 0; i < maxLeadTrim; ++i) {
        const int32_t ampL = std::abs(static_cast<int32_t>(sample.left[i]));
        const int32_t ampR = (sample.isStereo && i < sample.right.size())
            ? std::abs(static_cast<int32_t>(sample.right[i]))
            : 0;
        if (ampL >= kLeadingSilenceThreshold || ampR >= kLeadingSilenceThreshold) {
            firstAudible = i;
            break;
        }
    }
    const size_t trimStart = firstAudible > 16 ? (firstAudible - 16) : 0;
    if (trimStart > 0) {
        sample.left.erase(sample.left.begin(), sample.left.begin() + static_cast<ptrdiff_t>(trimStart));
        if (sample.isStereo && sample.right.size() > trimStart) {
            sample.right.erase(sample.right.begin(), sample.right.begin() + static_cast<ptrdiff_t>(trimStart));
        }
    }

    // 2. Cap maximum sample duration to keep total mobile RSS lean (~20-28 MB for 30 samples).
    const size_t maxFrames = std::max<size_t>(1024, static_cast<size_t>(sample.sampleRate * kMaxSampleDurationSec));
    if (sample.left.size() > maxFrames) {
        sample.left.resize(maxFrames);
        if (sample.isStereo && sample.right.size() > maxFrames) {
            sample.right.resize(maxFrames);
        }
    }

    // 3. Trim trailing dead silence while preserving a 1024-frame natural tail margin.
    size_t lastAudible = sample.left.size();
    while (lastAudible > 1024) {
        const size_t idx = lastAudible - 1;
        const int32_t ampL = std::abs(static_cast<int32_t>(sample.left[idx]));
        const int32_t ampR = (sample.isStereo && idx < sample.right.size())
            ? std::abs(static_cast<int32_t>(sample.right[idx]))
            : 0;
        if (ampL >= kTrailingSilenceThreshold || ampR >= kTrailingSilenceThreshold) {
            break;
        }
        --lastAudible;
    }
    const size_t trimmedEnd = std::min(sample.left.size(), lastAudible + 1024);
    if (trimmedEnd < sample.left.size()) {
        sample.left.resize(trimmedEnd);
        if (sample.isStereo && sample.right.size() > trimmedEnd) {
            sample.right.resize(trimmedEnd);
        }
    }

    // 4. Gentle tail fade-out on the last 0.25s so capped bass samples never cut abruptly.
    const size_t fadeLen = std::min(sample.left.size() / 4, static_cast<size_t>(sample.sampleRate * 0.25));
    if (fadeLen > 16) {
        const size_t start = sample.left.size() - fadeLen;
        for (size_t i = 0; i < fadeLen; ++i) {
            const float gain = 1.0f - static_cast<float>(i) / static_cast<float>(fadeLen);
            sample.left[start + i] = static_cast<int16_t>(sample.left[start + i] * gain);
            if (sample.isStereo && (start + i) < sample.right.size()) {
                sample.right[start + i] = static_cast<int16_t>(sample.right[start + i] * gain);
            }
        }
    }

    // 5. Release unused vector capacity immediately.
    sample.left.shrink_to_fit();
    if (sample.isStereo) {
        sample.right.shrink_to_fit();
    } else {
        std::vector<int16_t>().swap(sample.right);
    }
}

void OnCodecError(OH_AVCodec* codec, int32_t errorCode, void* userData) {
    (void)codec;
    (void)errorCode;
    auto* ctx = static_cast<DecodeContext*>(userData);
    if (ctx == nullptr) return;
    std::lock_guard<std::mutex> lock(ctx->mutex);
    ctx->hasError = true;
    ctx->cv.notify_all();
}

void OnCodecStreamChanged(OH_AVCodec* codec, OH_AVFormat* format, void* userData) {
    (void)codec;
    auto* ctx = static_cast<DecodeContext*>(userData);
    if (ctx == nullptr || format == nullptr) return;
    std::lock_guard<std::mutex> lock(ctx->mutex);
    int32_t sr = 0;
    int32_t ch = 0;
    int32_t fmt = 0;
    if (OH_AVFormat_GetIntValue(format, OH_MD_KEY_AUD_SAMPLE_RATE, &sr) && sr > 8000) {
        ctx->sampleRate = sr;
        ctx->maxFrames = static_cast<size_t>(std::ceil(static_cast<double>(sr) * (kMaxSampleDurationSec + 0.15)));
    }
    if (OH_AVFormat_GetIntValue(format, OH_MD_KEY_AUD_CHANNEL_COUNT, &ch) && ch >= 1 && ch <= 8) {
        ctx->channels = ch;
    }
    if (OH_AVFormat_GetIntValue(format, OH_MD_KEY_AUDIO_SAMPLE_FORMAT, &fmt)) {
        ctx->sampleFormat = fmt;
    }
}

void OnCodecNeedInputBuffer(OH_AVCodec* codec, uint32_t index, OH_AVBuffer* buffer, void* userData) {
    auto* ctx = static_cast<DecodeContext*>(userData);
    if (ctx == nullptr || codec == nullptr || buffer == nullptr) return;

    if (ctx->stopping.load(std::memory_order_acquire)) {
        return;
    }

    OH_AVErrCode readErr = AV_ERR_UNKNOWN;
    {
        std::lock_guard<std::mutex> demuxLock(ctx->demuxMutex);
        {
            std::lock_guard<std::mutex> lock(ctx->mutex);
            if (ctx->inputEos || ctx->hasError || ctx->demuxer == nullptr) {
                return;
            }
            // Stop feeding input early once we have captured the full sample duration cap.
            if (ctx->left.size() >= ctx->maxFrames) {
                OH_AVCodecBufferAttr attr{};
                attr.flags = AVCODEC_BUFFER_FLAGS_EOS;
                OH_AVBuffer_SetBufferAttr(buffer, &attr);
                ctx->inputEos = true;
                ctx->outputEos = true;
                ctx->cv.notify_all();
                return;
            }
        }
        readErr = OH_AVDemuxer_ReadSampleBuffer(ctx->demuxer, ctx->audioTrackIndex, buffer);
    }

    if (readErr != AV_ERR_OK) {
        OH_AVCodecBufferAttr attr{};
        attr.flags = AVCODEC_BUFFER_FLAGS_EOS;
        OH_AVBuffer_SetBufferAttr(buffer, &attr);
        {
            std::lock_guard<std::mutex> lock(ctx->mutex);
            ctx->inputEos = true;
        }
        OH_AudioCodec_PushInputBuffer(codec, index);
        return;
    }

    OH_AVCodecBufferAttr attr{};
    OH_AVBuffer_GetBufferAttr(buffer, &attr);
    if ((attr.flags & AVCODEC_BUFFER_FLAGS_EOS) != 0 || attr.size == 0) {
        attr.flags = AVCODEC_BUFFER_FLAGS_EOS;
        OH_AVBuffer_SetBufferAttr(buffer, &attr);
        std::lock_guard<std::mutex> lock(ctx->mutex);
        ctx->inputEos = true;
    }
    OH_AudioCodec_PushInputBuffer(codec, index);
}

void AppendDecodedBytes(DecodeContext& ctx, const uint8_t* data, int32_t sizeBytes) {
    if (data == nullptr || sizeBytes <= 0 || ctx.channels <= 0 || ctx.left.size() >= ctx.maxFrames) {
        return;
    }
    const int32_t ch = ctx.channels;
    const bool stereo = ch >= 2;
    const size_t remaining = ctx.maxFrames - ctx.left.size();

    if (ctx.sampleFormat == SAMPLE_F32LE) {
        const size_t totalSamples = static_cast<size_t>(sizeBytes) / sizeof(float);
        const size_t frames = std::min(remaining, totalSamples / static_cast<size_t>(ch));
        const size_t base = ctx.left.size();
        ctx.left.resize(base + frames);
        if (stereo) ctx.right.resize(base + frames);
        float sampleBuf[8]{};
        for (size_t f = 0; f < frames; ++f) {
            const size_t copyCount = static_cast<size_t>(std::min(ch, 8));
            std::memcpy(sampleBuf, data + f * static_cast<size_t>(ch) * sizeof(float), copyCount * sizeof(float));
            ctx.left[base + f] = FloatToS16(sampleBuf[0]);
            if (stereo) ctx.right[base + f] = FloatToS16(sampleBuf[1]);
        }
    } else if (ctx.sampleFormat == SAMPLE_S32LE) {
        const size_t totalSamples = static_cast<size_t>(sizeBytes) / sizeof(int32_t);
        const size_t frames = std::min(remaining, totalSamples / static_cast<size_t>(ch));
        const size_t base = ctx.left.size();
        ctx.left.resize(base + frames);
        if (stereo) ctx.right.resize(base + frames);
        int32_t sampleBuf[8]{};
        for (size_t f = 0; f < frames; ++f) {
            const size_t copyCount = static_cast<size_t>(std::min(ch, 8));
            std::memcpy(sampleBuf, data + f * static_cast<size_t>(ch) * sizeof(int32_t), copyCount * sizeof(int32_t));
            ctx.left[base + f] = static_cast<int16_t>(sampleBuf[0] >> 16);
            if (stereo) ctx.right[base + f] = static_cast<int16_t>(sampleBuf[1] >> 16);
        }
    } else {
        // Default: SAMPLE_S16LE (zero float conversion overhead).
        const size_t totalSamples = static_cast<size_t>(sizeBytes) / sizeof(int16_t);
        const size_t frames = std::min(remaining, totalSamples / static_cast<size_t>(ch));
        const size_t base = ctx.left.size();
        ctx.left.resize(base + frames);
        if (stereo) ctx.right.resize(base + frames);
        int16_t sampleBuf[8]{};
        for (size_t f = 0; f < frames; ++f) {
            const size_t copyCount = static_cast<size_t>(std::min(ch, 8));
            std::memcpy(sampleBuf, data + f * static_cast<size_t>(ch) * sizeof(int16_t), copyCount * sizeof(int16_t));
            ctx.left[base + f] = sampleBuf[0];
            if (stereo) ctx.right[base + f] = sampleBuf[1];
        }
    }
}

void OnCodecNewOutputBuffer(OH_AVCodec* codec, uint32_t index, OH_AVBuffer* buffer, void* userData) {
    auto* ctx = static_cast<DecodeContext*>(userData);
    if (ctx == nullptr || codec == nullptr || buffer == nullptr) return;

    OH_AVCodecBufferAttr attr{};
    OH_AVBuffer_GetBufferAttr(buffer, &attr);
    const uint8_t* addr = OH_AVBuffer_GetAddr(buffer);

    {
        std::lock_guard<std::mutex> lock(ctx->mutex);
        if (addr != nullptr && attr.size > 0 && ctx->left.size() < ctx->maxFrames) {
            AppendDecodedBytes(*ctx, addr + attr.offset, attr.size);
        }
        if ((attr.flags & AVCODEC_BUFFER_FLAGS_EOS) != 0 || ctx->left.size() >= ctx->maxFrames) {
            ctx->outputEos = true;
            ctx->cv.notify_all();
        }
    }
    OH_AudioCodec_FreeOutputBuffer(codec, index);
}

}  // namespace

std::unique_ptr<DecodedPcmSample> DecodeMp3FromRawfile(
    NativeResourceManager* resMgr,
    const char* rawfilePath,
    int midi
) {
    if (resMgr == nullptr || rawfilePath == nullptr) {
        return nullptr;
    }

    RawFile* rawFile = OH_ResourceManager_OpenRawFile(resMgr, rawfilePath);
    if (rawFile == nullptr) {
        return nullptr;
    }

    RawFileDescriptor desc{};
    if (!OH_ResourceManager_GetRawFileDescriptorData(rawFile, &desc)) {
        OH_ResourceManager_CloseRawFile(rawFile);
        return nullptr;
    }

    OH_AVSource* source = OH_AVSource_CreateWithFD(desc.fd, desc.start, desc.length);
    OH_AVDemuxer* demuxer = nullptr;
    OH_AVCodec* codec = nullptr;
    OH_AVFormat* sourceFormat = nullptr;
    OH_AVFormat* trackFormat = nullptr;
    std::unique_ptr<DecodedPcmSample> result;

    do {
        if (source == nullptr) break;
        demuxer = OH_AVDemuxer_CreateWithSource(source);
        if (demuxer == nullptr) break;

        sourceFormat = OH_AVSource_GetSourceFormat(source);
        if (sourceFormat == nullptr) break;

        int32_t trackCount = 0;
        OH_AVFormat_GetIntValue(sourceFormat, OH_MD_KEY_TRACK_COUNT, &trackCount);
        int32_t audioTrack = -1;
        for (int32_t i = 0; i < trackCount; ++i) {
            OH_AVFormat* tf = OH_AVSource_GetTrackFormat(source, static_cast<uint32_t>(i));
            if (tf == nullptr) continue;
            int32_t trackType = -1;
            OH_AVFormat_GetIntValue(tf, OH_MD_KEY_TRACK_TYPE, &trackType);
            if (trackType == MEDIA_TYPE_AUD) {
                audioTrack = i;
                trackFormat = tf;
                break;
            }
            OH_AVFormat_Destroy(tf);
        }
        if (audioTrack < 0 || trackFormat == nullptr) break;

        if (OH_AVDemuxer_SelectTrackByID(demuxer, static_cast<uint32_t>(audioTrack)) != AV_ERR_OK) {
            break;
        }

        codec = OH_AudioCodec_CreateByMime(OH_AVCODEC_MIMETYPE_AUDIO_MPEG, false);
        if (codec == nullptr) break;

        DecodeContext ctx;
        ctx.demuxer = demuxer;
        ctx.audioTrackIndex = static_cast<uint32_t>(audioTrack);
        OH_AVFormat_GetIntValue(trackFormat, OH_MD_KEY_AUD_SAMPLE_RATE, &ctx.sampleRate);
        OH_AVFormat_GetIntValue(trackFormat, OH_MD_KEY_AUD_CHANNEL_COUNT, &ctx.channels);
        if (ctx.sampleRate < 8000) ctx.sampleRate = 44100;
        if (ctx.channels < 1) ctx.channels = 2;
        ctx.maxFrames = static_cast<size_t>(std::ceil(static_cast<double>(ctx.sampleRate) * (kMaxSampleDurationSec + 0.15)));

        // Request S16LE for universal hardware + emulator decoder compatibility and minimal RSS.
        OH_AVFormat_SetIntValue(trackFormat, OH_MD_KEY_AUDIO_SAMPLE_FORMAT, SAMPLE_S16LE);

        OH_AVCodecCallback cb{};
        cb.onError = OnCodecError;
        cb.onStreamChanged = OnCodecStreamChanged;
        cb.onNeedInputBuffer = OnCodecNeedInputBuffer;
        cb.onNewOutputBuffer = OnCodecNewOutputBuffer;

        if (OH_AudioCodec_RegisterCallback(codec, cb, &ctx) != AV_ERR_OK) break;
        if (OH_AudioCodec_Configure(codec, trackFormat) != AV_ERR_OK) break;
        if (OH_AudioCodec_Prepare(codec) != AV_ERR_OK) break;
        if (OH_AudioCodec_Start(codec) != AV_ERR_OK) break;

        {
            std::unique_lock<std::mutex> lock(ctx.mutex);
            ctx.cv.wait_for(lock, std::chrono::seconds(5), [&ctx]() {
                return ctx.outputEos || ctx.hasError;
            });
            ctx.stopping.store(true, std::memory_order_release);
        }
        {
            // Ensure any in-flight ReadSampleBuffer completes before stopping codec / destroying demuxer.
            std::lock_guard<std::mutex> demuxLock(ctx.demuxMutex);
            ctx.demuxer = nullptr;
        }
        OH_AudioCodec_Stop(codec);

        if (!ctx.hasError && ctx.left.size() > 64) {
            result = std::make_unique<DecodedPcmSample>();
            result->midi = midi;
            result->sampleRate = static_cast<double>(ctx.sampleRate);
            result->isStereo = (ctx.channels >= 2 && ctx.right.size() == ctx.left.size());
            result->left = std::move(ctx.left);
            if (result->isStereo) {
                result->right = std::move(ctx.right);
            }
            TrimAndCompactSample(*result);
        }
    } while (false);

    if (codec != nullptr) OH_AudioCodec_Destroy(codec);
    if (trackFormat != nullptr) OH_AVFormat_Destroy(trackFormat);
    if (sourceFormat != nullptr) OH_AVFormat_Destroy(sourceFormat);
    if (demuxer != nullptr) OH_AVDemuxer_Destroy(demuxer);
    if (source != nullptr) OH_AVSource_Destroy(source);
    OH_ResourceManager_ReleaseRawFileDescriptorData(&desc);
    OH_ResourceManager_CloseRawFile(rawFile);

    if (!result) {
        OH_LOG_WARN(LOG_APP, "MP3 decode unavailable for %{public}s; falling back to synth.", rawfilePath);
    }
    return result;
}

}  // namespace pianovis::audio

#else

namespace pianovis::audio {

std::unique_ptr<DecodedPcmSample> DecodeMp3FromRawfile(void* resMgr, const char* rawfilePath, int midi) {
    (void)resMgr;
    (void)rawfilePath;
    (void)midi;
    return nullptr;
}

}  // namespace pianovis::audio

#endif
