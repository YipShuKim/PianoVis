#!/usr/bin/env bash
set -euo pipefail

export DEVELOPER_DIR="/Applications/Xcode.app/Contents/Developer"
# Xcode 27.3 swift-driver crashes (exit 133) if TMPDIR contains non-ASCII characters.
export TMPDIR="${PIANOVIS_TMPDIR:-/tmp/pianovis-ios-tmp}"
mkdir -p "$TMPDIR"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
SKIP_EXPORT=0

for arg in "$@"; do
  if [[ "$arg" == "--skip-export" ]]; then
    SKIP_EXPORT=1
  fi
done

cd "$REPO_ROOT"

if [[ "$SKIP_EXPORT" -eq 0 ]]; then
  echo "[build_simulator] Exporting native resources..."
  node ios/scripts/export_native_resources.mjs
  echo "[build_simulator] Generating Xcode project..."
  python3 ios/scripts/generate_xcodeproj.py
else
  if [[ ! -f "ios/PianoVis.xcodeproj/project.pbxproj" ]]; then
    echo "[build_simulator] Generating Xcode project..."
    python3 ios/scripts/generate_xcodeproj.py
  fi
fi

echo "[build_simulator] Building PianoVis for iOS Simulator..."
xcodebuild \
  -project ios/PianoVis.xcodeproj \
  -scheme PianoVis \
  -configuration Debug \
  -sdk iphonesimulator \
  -destination 'generic/platform=iOS Simulator' \
  -derivedDataPath ios/build/DerivedDataSim \
  CODE_SIGNING_ALLOWED=NO \
  build

echo "[build_simulator] Done."
