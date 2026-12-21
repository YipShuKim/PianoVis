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
  echo "[archive_appstore] Exporting native resources..."
  node ios/scripts/export_native_resources.mjs
  echo "[archive_appstore] Generating Xcode project..."
  python3 ios/scripts/generate_xcodeproj.py
elif [[ ! -f "ios/PianoVis.xcodeproj/project.pbxproj" ]]; then
  python3 ios/scripts/generate_xcodeproj.py
fi

ARCHIVE_PATH="ios/build/PianoVis.xcarchive"
EXPORT_PATH="ios/build/export"
rm -rf "$ARCHIVE_PATH" "$EXPORT_PATH"
mkdir -p "ios/build"

echo "[archive_appstore] Archiving Release build..."
xcodebuild \
  -project ios/PianoVis.xcodeproj \
  -scheme PianoVis \
  -configuration Release \
  -sdk iphoneos \
  -destination 'generic/platform=iOS' \
  -archivePath "$ARCHIVE_PATH" \
  DEVELOPMENT_TEAM=W26WBSVK66 \
  -allowProvisioningUpdates \
  archive

echo "[archive_appstore] Exporting App Store IPA..."
xcodebuild \
  -exportArchive \
  -archivePath "$ARCHIVE_PATH" \
  -exportPath "$EXPORT_PATH" \
  -exportOptionsPlist ios/ExportOptions.plist \
  -allowProvisioningUpdates

echo "[archive_appstore] Done: $EXPORT_PATH/PianoVis.ipa"
