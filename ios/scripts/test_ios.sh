#!/usr/bin/env bash
set -euo pipefail

export DEVELOPER_DIR="/Applications/Xcode.app/Contents/Developer"
# Xcode 27.3 swift-driver crashes (exit 133) if TMPDIR contains non-ASCII characters.
export TMPDIR="${PIANOVIS_TMPDIR:-/tmp/pianovis-ios-tmp}"
mkdir -p "$TMPDIR"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
APP_BUNDLE_ID="com.ypw.pianovis"
PREFERRED_SIM_ID="436D8A55-DF48-4239-AE78-25254ABD9891"
DERIVED_DATA_PATH="ios/build/DerivedDataSim"

SKIP_EXPORT=0
SKIP_TRANSITION_E2E=0

for arg in "$@"; do
  case "$arg" in
    --skip-export)
      SKIP_EXPORT=1
      ;;
    --skip-transition-e2e)
      SKIP_TRANSITION_E2E=1
      ;;
    -h|--help)
      echo "Usage: bash ios/scripts/test_ios.sh [--skip-export] [--skip-transition-e2e]"
      exit 0
      ;;
    *)
      echo "[test_ios] Unknown argument: $arg" >&2
      exit 2
      ;;
  esac
done

SIM_ID=""
AUDIT_DIR=""
LAUNCH_PID=""

cleanup() {
  local exit_code=$?
  if [[ -n "$LAUNCH_PID" ]]; then
    kill "$LAUNCH_PID" 2>/dev/null || true
    wait "$LAUNCH_PID" 2>/dev/null || true
    LAUNCH_PID=""
  fi
  if [[ -n "$SIM_ID" ]]; then
    xcrun simctl terminate "$SIM_ID" "$APP_BUNDLE_ID" 2>/dev/null || true
    xcrun simctl shutdown "$SIM_ID" 2>/dev/null || true
  fi
  if [[ -n "$AUDIT_DIR" && -d "$AUDIT_DIR" ]]; then
    rm -rf "$AUDIT_DIR"
  fi
  exit "$exit_code"
}
trap cleanup EXIT

cd "$REPO_ROOT"

# Step 1: Export built-in resources (unless skipped) and regenerate Xcode project + scheme.
if [[ "$SKIP_EXPORT" -eq 0 ]]; then
  echo "[test_ios] Step 1/3: Exporting built-in iOS resources..."
  node ios/scripts/export_native_resources.mjs
else
  echo "[test_ios] Step 1/3: Skipping resource export (--skip-export)."
fi

echo "[test_ios] Generating Xcode project and shared scheme..."
python3 ios/scripts/generate_xcodeproj.py

# Step 2: Dynamically choose an available iOS Simulator and run XCTest suite.
SIM_INFO="$(
  xcrun simctl list devices available --json | python3 -c '
import json, sys

preferred_id = sys.argv[1].upper()
data = json.load(sys.stdin)
devices = []
for runtime, items in data.get("devices", {}).items():
    if "iOS" not in runtime:
        continue
    for d in items:
        if d.get("isAvailable", False):
            devices.append((runtime, d))

chosen = None
for runtime, d in devices:
    if d.get("udid", "").upper() == preferred_id:
        chosen = (runtime, d)
        break
if chosen is None:
    for runtime, d in devices:
        if d.get("name") == "iPhone Duo":
            chosen = (runtime, d)
            break
if chosen is None:
    for runtime, d in devices:
        if "iPhone" in d.get("name", ""):
            chosen = (runtime, d)
            break
if chosen is None:
    sys.exit(1)

runtime, d = chosen
print(d["udid"], d["name"], runtime, sep="\t")
' "$PREFERRED_SIM_ID"
)" || {
  echo "[test_ios] ERROR: No available iPhone iOS Simulator found." >&2
  exit 1
}

IFS=$'\t' read -r SIM_ID SIM_NAME SIM_RUNTIME <<< "$SIM_INFO"
echo "[test_ios] Step 2/3: Running PianoVisTests on $SIM_NAME ($SIM_ID, $SIM_RUNTIME)..."

xcodebuild test \
  -project ios/PianoVis.xcodeproj \
  -scheme PianoVis \
  -configuration Debug \
  -sdk iphonesimulator \
  -destination "id=$SIM_ID" \
  -derivedDataPath "$DERIVED_DATA_PATH" \
  CODE_SIGNING_ALLOWED=NO

# Step 3: Fast headless simulator enter/back transition stability audit.
if [[ "$SKIP_TRANSITION_E2E" -eq 0 ]]; then
  APP_PATH="$REPO_ROOT/$DERIVED_DATA_PATH/Build/Products/Debug-iphonesimulator/PianoVis.app"
  if [[ ! -d "$APP_PATH" ]]; then
    echo "[test_ios] ERROR: Built app bundle not found at $APP_PATH" >&2
    exit 1
  fi

  echo "[test_ios] Step 3/3: Running headless transition stability check on $SIM_NAME ($SIM_ID)..."
  AUDIT_DIR="$(mktemp -d "$TMPDIR/pianovis-transition-e2e.XXXXXX")"
  AUDIT_LOG="$AUDIT_DIR/console.log"
  : > "$AUDIT_LOG"

  xcrun simctl boot "$SIM_ID" 2>/dev/null || true
  xcrun simctl bootstatus "$SIM_ID" -b
  xcrun simctl install "$SIM_ID" "$APP_PATH"
  xcrun simctl terminate "$SIM_ID" "$APP_BUNDLE_ID" 2>/dev/null || true

  xcrun simctl launch \
    --terminate-running-process \
    --console-pty \
    "$SIM_ID" \
    "$APP_BUNDLE_ID" \
    -demoSong la-campanella \
    -demoMode waterfall \
    -demoAuditTransition > "$AUDIT_LOG" 2>&1 &
  LAUNCH_PID=$!

  DEADLINE=$((SECONDS + 25))
  while [[ "$SECONDS" -lt "$DEADLINE" ]]; do
    if grep -q "event=teardownCompleted" "$AUDIT_LOG" 2>/dev/null; then
      break
    fi
    if ! kill -0 "$LAUNCH_PID" 2>/dev/null; then
      break
    fi
    sleep 0.25
  done

  xcrun simctl terminate "$SIM_ID" "$APP_BUNDLE_ID" 2>/dev/null || true
  if [[ -n "$LAUNCH_PID" ]]; then
    kill "$LAUNCH_PID" 2>/dev/null || true
    wait "$LAUNCH_PID" 2>/dev/null || true
    LAUNCH_PID=""
  fi

  python3 - "$AUDIT_LOG" <<'PY'
import re
import sys
from pathlib import Path

log_path = Path(sys.argv[1])
text = log_path.read_text(encoding="utf-8", errors="replace") if log_path.exists() else ""
audit_lines = [line.strip() for line in text.splitlines() if "[TRANSITION_AUDIT]" in line]

for line in audit_lines:
    print(f"  {line}")

errors = []
has_init = any("event=init" in line for line in audit_lines)
has_back = any("event=backTriggered" in line for line in audit_lines)
has_teardown = any("event=teardownCompleted" in line for line in audit_lines)

sample_800 = [line for line in audit_lines if "event=sample" in line and "tMs=800" in line]
max_cam_delta = None
if sample_800:
    m = re.search(r"maxCamDelta=([0-9.]+)", sample_800[-1])
    if m:
        max_cam_delta = float(m.group(1))

if not has_init:
    errors.append("Missing [TRANSITION_AUDIT] event=init")
if not sample_800:
    errors.append("Missing [TRANSITION_AUDIT] event=sample tMs=800")
elif max_cam_delta is None:
    errors.append("Could not parse maxCamDelta from tMs=800 sample line")
elif max_cam_delta >= 0.02:
    errors.append(f"Transition camera jump too large: maxCamDelta={max_cam_delta:.4f} >= 0.02")
if not has_back:
    errors.append("Missing [TRANSITION_AUDIT] event=backTriggered")
if not has_teardown:
    errors.append("Missing [TRANSITION_AUDIT] event=teardownCompleted")

if errors:
    print("[test_ios] Transition audit FAILED:", file=sys.stderr)
    for err in errors:
        print(f"  - {err}", file=sys.stderr)
    tail = text.strip()
    if tail:
        print("[test_ios] Console log tail:", file=sys.stderr)
        print(tail[-1200:], file=sys.stderr)
    sys.exit(1)

print(
    f"[test_ios] Transition audit PASS: init=OK, tMs=800 maxCamDelta={max_cam_delta:.4f} (< 0.02), "
    "backTriggered=OK, teardownCompleted=OK"
)
PY
else
  echo "[test_ios] Step 3/3: Skipping transition stability check (--skip-transition-e2e)."
fi

echo "[test_ios] All iOS checks passed."
