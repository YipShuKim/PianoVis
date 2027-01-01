#pragma once

#include "audio_types.h"

#include <memory>

#if defined(__OHOS__)
#include <rawfile/raw_file_manager.h>
#endif

namespace pianovis::audio {

/**
 * Decodes an MP3 rawfile into trimmed stereo/mono float PCM using HarmonyOS NDK
 * OH_AVSource + OH_AVDemuxer + OH_AudioCodec.
 * Returns nullptr on failure or non-OHOS hosts so the caller gracefully falls
 * back to the built-in 5-partial inharmonic additive piano synthesizer.
 */
#if defined(__OHOS__)
std::unique_ptr<DecodedPcmSample> DecodeMp3FromRawfile(
    NativeResourceManager* resMgr,
    const char* rawfilePath,
    int midi
);
#else
std::unique_ptr<DecodedPcmSample> DecodeMp3FromRawfile(
    void* resMgr,
    const char* rawfilePath,
    int midi
);
#endif

}  // namespace pianovis::audio
