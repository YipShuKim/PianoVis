#!/usr/bin/env bash
set -euo pipefail

export DEVELOPER_DIR="/Applications/Xcode.app/Contents/Developer"
# Xcode 27.3 swift-driver crashes (exit 133) if TMPDIR contains non-ASCII characters.
export TMPDIR="${PIANOVIS_TMPDIR:-/tmp/pianovis-ios-tmp}"
mkdir -p "$TMPDIR"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
DEVICE_ID="00008160-00026D0C2630000A"
SKIP_EXPORT=0
CONFIGURATION="Debug"

for arg in "$@"; do
  case "$arg" in
    --skip-export)
      SKIP_EXPORT=1
      ;;
    --release)
      CONFIGURATION="Release"
      ;;
    --debug)
      CONFIGURATION="Debug"
      ;;
    *)
      echo "[install_device] Unknown argument: $arg" >&2
      echo "Usage: $0 [--skip-export] [--release|--debug]" >&2
      exit 1
      ;;
  esac
done

cd "$REPO_ROOT"

if [[ "$SKIP_EXPORT" -eq 0 ]]; then
  echo "[install_device] Exporting native resources..."
  node ios/scripts/export_native_resources.mjs
  echo "[install_device] Generating Xcode project..."
  python3 ios/scripts/generate_xcodeproj.py
elif [[ ! -f "ios/PianoVis.xcodeproj/project.pbxproj" ]]; then
  python3 ios/scripts/generate_xcodeproj.py
fi

echo "[install_device] Building PianoVis ($CONFIGURATION) for physical iOS device..."
xcodebuild \
  -project ios/PianoVis.xcodeproj \
  -scheme PianoVis \
  -configuration "$CONFIGURATION" \
  -sdk iphoneos \
  -destination "id=$DEVICE_ID" \
  -derivedDataPath ios/build/DerivedDataDevice \
  DEVELOPMENT_TEAM=W26WBSVK66 \
  -allowProvisioningUpdates \
  build

APP_PATH="ios/build/DerivedDataDevice/Build/Products/${CONFIGURATION}-iphoneos/PianoVis.app"
echo "[install_device] Installing $APP_PATH onto $DEVICE_ID..."
xcrun devicectl device install app --device "$DEVICE_ID" "$APP_PATH"
echo "[install_device] Done."
