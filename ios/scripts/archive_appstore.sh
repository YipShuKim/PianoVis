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

AUTH_ARGS=()
if [[ -n "${ASC_ISSUER_ID:-}" ]]; then
  KEY_DIR="$HOME/.appstoreconnect/private_keys"
  RESOLVED_KEY_ID="${ASC_KEY_ID:-}"
  RESOLVED_KEY_PATH="${ASC_KEY_PATH:-}"

  if [[ -z "$RESOLVED_KEY_ID" ]]; then
    shopt -s nullglob
    FOUND_KEYS=("$KEY_DIR"/AuthKey_*.p8)
    shopt -u nullglob
    if [[ "${#FOUND_KEYS[@]}" -eq 1 ]]; then
      KEY_BASENAME="$(basename "${FOUND_KEYS[0]}")"
      RESOLVED_KEY_ID="${KEY_BASENAME#AuthKey_}"
      RESOLVED_KEY_ID="${RESOLVED_KEY_ID%.p8}"
      if [[ -z "$RESOLVED_KEY_PATH" ]]; then
        RESOLVED_KEY_PATH="${FOUND_KEYS[0]}"
      fi
    else
      echo "[archive_appstore] Error: ASC_KEY_ID is unset and $KEY_DIR has ${#FOUND_KEYS[@]} AuthKey_*.p8 files (expected exactly 1)." >&2
      exit 1
    fi
  fi

  if [[ -z "$RESOLVED_KEY_PATH" ]]; then
    RESOLVED_KEY_PATH="$KEY_DIR/AuthKey_${RESOLVED_KEY_ID}.p8"
  fi

  if [[ ! -f "$RESOLVED_KEY_PATH" ]]; then
    echo "[archive_appstore] Error: App Store Connect API key file not found at $RESOLVED_KEY_PATH" >&2
    exit 1
  fi

  echo "[archive_appstore] Using App Store Connect API Key ID: $RESOLVED_KEY_ID"
  AUTH_ARGS=(
    -authenticationKeyPath "$RESOLVED_KEY_PATH"
    -authenticationKeyID "$RESOLVED_KEY_ID"
    -authenticationKeyIssuerID "$ASC_ISSUER_ID"
  )
fi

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
  ${AUTH_ARGS[@]+"${AUTH_ARGS[@]}"} \
  archive

echo "[archive_appstore] Exporting App Store IPA..."
xcodebuild \
  -exportArchive \
  -archivePath "$ARCHIVE_PATH" \
  -exportPath "$EXPORT_PATH" \
  -exportOptionsPlist ios/ExportOptions.plist \
  -allowProvisioningUpdates \
  ${AUTH_ARGS[@]+"${AUTH_ARGS[@]}"}

echo "[archive_appstore] Done: $EXPORT_PATH/PianoVis.ipa"
