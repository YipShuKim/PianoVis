#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/../../.." && pwd)"
CPP_DIR="${PIANOVIS_CPP_ROOT:-$ROOT_DIR/harmony/entry/src/main/cpp}"
TEST_DIR="$ROOT_DIR/harmony/tests/cpp"
STUB_DIR="$TEST_DIR/stubs"
BUILD_DIR="$TEST_DIR/build"
RAWFILE_DIR="$ROOT_DIR/harmony/entry/src/main/resources/rawfile"
NATIVE_DATA="$RAWFILE_DIR/NativeData"

mkdir -p "$BUILD_DIR"

COMMON_FLAGS=(
    -std=c++17
    -O1
    -g
    -fsanitize=address,undefined
    -fno-omit-frame-pointer
    -Wall
    -Wextra
    -Wno-unused-parameter
    -I"$STUB_DIR"
    -I"$CPP_DIR"
    -I"$CPP_DIR/zlib_bridge"
    -I"$CPP_DIR/audio"
    -I"$CPP_DIR/stage3d"
)

export UBSAN_OPTIONS="print_stacktrace=1:halt_on_error=1"
export ASAN_OPTIONS="detect_leaks=0:abort_on_error=1:halt_on_error=1"

echo "=== [1/4] Building & running test_zlib_stress ==="
clang++ "${COMMON_FLAGS[@]}" \
    "$TEST_DIR/test_zlib_stress.cpp" \
    "$CPP_DIR/zlib_bridge/zlib_bridge.cpp" \
    -lz -lsqlite3 \
    -o "$BUILD_DIR/test_zlib_stress"
"$BUILD_DIR/test_zlib_stress" "$NATIVE_DATA/pianovis.sqlite"

echo "=== [2/4] Building & running test_glb_stress ==="
clang++ "${COMMON_FLAGS[@]}" \
    "$TEST_DIR/test_glb_stress.cpp" \
    "$CPP_DIR/stage3d/glb_loader.cpp" \
    -o "$BUILD_DIR/test_glb_stress"
"$BUILD_DIR/test_glb_stress" "$RAWFILE_DIR"

echo "=== [3/4] Building & running test_audio_stress ==="
clang++ "${COMMON_FLAGS[@]}" \
    "$TEST_DIR/test_audio_stress.cpp" \
    "$CPP_DIR/audio/metronome_engine.cpp" \
    "$CPP_DIR/audio/solfege_voice_engine.cpp" \
    "$CPP_DIR/audio/mp3_decoder.cpp" \
    "$CPP_DIR/audio/piano_audio_engine.cpp" \
    -pthread \
    -o "$BUILD_DIR/test_audio_stress"
"$BUILD_DIR/test_audio_stress" "$NATIVE_DATA"

echo "=== [4/4] Building & running test_stage3d_stress ==="
clang++ "${COMMON_FLAGS[@]}" \
    "$TEST_DIR/test_stage3d_stress.cpp" \
    "$CPP_DIR/stage3d/glb_loader.cpp" \
    "$CPP_DIR/stage3d/piano_geometry.cpp" \
    "$CPP_DIR/stage3d/hand_kinematics.cpp" \
    "$CPP_DIR/stage3d/piano_renderer.cpp" \
    -pthread \
    -o "$BUILD_DIR/test_stage3d_stress"
"$BUILD_DIR/test_stage3d_stress" "$RAWFILE_DIR"

echo "=== ALL 4 HARMONYOS C++ ASAN/UBSAN STRESS SUITES PASSED ==="
