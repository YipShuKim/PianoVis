#!/usr/bin/env python3
"""Headless iOS UI preview and reserved-region probe script (no GUI windows)."""

import argparse
import json
import os
from pathlib import Path
import re
import struct
import subprocess
import sys
import time

REPO_ROOT = Path(__file__).resolve().parents[2]
APP_BUNDLE_ID = "com.ypw.pianovis"
DEFAULT_APP_PATH = REPO_ROOT / "ios/build/DerivedDataSim/Build/Products/Debug-iphonesimulator/PianoVis.app"


def make_env():
    env = dict(os.environ)
    env["SIMCTL_CHILD_PIANOVIS_UI_TEST"] = "1"
    env.setdefault("DEVELOPER_DIR", "/Applications/Xcode.app/Contents/Developer")
    tmp_dir = env.get("PIANOVIS_TMPDIR", "/tmp/pianovis-ios-tmp")
    os.makedirs(tmp_dir, exist_ok=True)
    env.setdefault("TMPDIR", tmp_dir)
    return env


def run(cmd, env, timeout=120, check=True):
    proc = subprocess.run(cmd, env=env, text=True, capture_output=True, timeout=timeout)
    if check and proc.returncode != 0:
        raise RuntimeError(
            f"Command failed ({proc.returncode}): {' '.join(cmd)}\n"
            f"STDOUT:\n{proc.stdout}\nSTDERR:\n{proc.stderr}"
        )
    return proc


def resolve_device(query, env):
    proc = run(["xcrun", "simctl", "list", "devices", "available", "--json"], env)
    data = json.loads(proc.stdout)
    matches = []
    for runtime, devices in data.get("devices", {}).items():
        for dev in devices:
            if not dev.get("isAvailable", False):
                continue
            if dev.get("udid", "").lower() == query.lower() or dev.get("name") == query:
                matches.append((dev, runtime))
    if len(matches) != 1:
        names = [f"{d['name']} ({d['udid']})" for d, _ in matches]
        raise ValueError(f"Expected 1 simulator matching '{query}', found {len(matches)}: {names}")
    return matches[0]


def parse_displays(enumeration_text):
    displays = []
    for block in re.split(r"(?m)^Port:\s*$", enumeration_text):
        def field(key):
            m = re.search(r"(?m)^\s*" + re.escape(key) + r":\s*(.*?)\s*$", block)
            return m.group(1) if m else None

        if field("Class") != "Display":
            continue
        uuid = field("UUID")
        width = field("Default width")
        height = field("Default height")
        if uuid and width and height:
            displays.append({
                "uuid": uuid,
                "name": field("Name"),
                "deviceName": field("Device Name"),
                "width": int(width),
                "height": int(height),
                "displayClass": field("Display class"),
                "scale": float(field("Preferred UI Scale") or "1"),
            })
    return displays


def png_size(path):
    with path.open("rb") as stream:
        header = stream.read(24)
    if len(header) != 24 or header[:8] != b"\x89PNG\r\n\x1a\n" or header[12:16] != b"IHDR":
        raise ValueError(f"Invalid PNG header: {path}")
    return list(struct.unpack(">II", header[16:24]))


def parse_logs(log_text):
    layout_lines = [line.strip() for line in log_text.splitlines() if "PIANOVIS_LAYOUT" in line]
    reserved_lines = [line.strip() for line in log_text.splitlines() if "PIANOVIS_RESERVED" in line]
    last_layout = layout_lines[-1] if layout_lines else None
    last_reserved = reserved_lines[-1] if reserved_lines else None
    full_size_pt = None
    if last_layout:
        m = re.search(r"full=([0-9.]+)x([0-9.]+)", last_layout)
        if m:
            full_size_pt = [float(m.group(1)), float(m.group(2))]
    return {
        "layout": last_layout,
        "reserved": last_reserved,
        "fullSizePt": full_size_pt,
        "layoutCount": len(layout_lines),
        "reservedCount": len(reserved_lines),
    }


def select_display(displays, full_size_pt):
    integrated = [d for d in displays if d.get("displayClass") == "0"]
    if full_size_pt:
        target_sorted = sorted((round(full_size_pt[0]), round(full_size_pt[1])))
        for disp in integrated:
            pt_w = disp["width"] / max(1.0, disp["scale"])
            pt_h = disp["height"] / max(1.0, disp["scale"])
            if sorted((round(pt_w), round(pt_h))) == target_sorted:
                return disp
        for disp in integrated:
            if sorted((round(disp["width"] / max(1.0, disp["scale"])), round(disp["height"] / max(1.0, disp["scale"])))) == sorted((round(target_sorted[0]), round(target_sorted[1]))):
                return disp
        # Fallback: closest aspect/area match among integrated displays
        target_area = full_size_pt[0] * full_size_pt[1]
        if integrated:
            return min(
                integrated,
                key=lambda d: abs((d["width"] / max(1.0, d["scale"])) * (d["height"] / max(1.0, d["scale"])) - target_area),
            )
    if integrated:
        return integrated[0]
    if displays:
        return displays[0]
    raise RuntimeError("No Display ports reported by simctl io enumerate")


def safe_stem(value):
    return re.sub(r"[^\w.-]+", "-", value).strip(".-") or "device"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--device", default="NNP-Duo-Inner", help="Simulator name or UDID")
    parser.add_argument("--song", default="chuan-qi", help="Song slug passed via -demoSong")
    parser.add_argument("--out", type=Path, default=Path("/tmp/pianovis-ui-preview"), help="Output directory")
    parser.add_argument("--skip-build", action="store_true", help="Reuse existing simulator Debug build")
    parser.add_argument("--wait", type=float, default=3.5, help="Seconds to wait after launch before capture")
    parser.add_argument("--keep-booted", action="store_true", help="Do not shut down simulator on exit")
    args = parser.parse_args()

    env = make_env()
    if not args.skip_build:
        subprocess.run(["bash", str(REPO_ROOT / "ios/scripts/build_simulator.sh"), "--skip-export"], env=env, check=True)

    if not DEFAULT_APP_PATH.exists():
        raise FileNotFoundError(f"App bundle not found: {DEFAULT_APP_PATH}")

    dev, runtime = resolve_device(args.device, env)
    udid = dev["udid"]
    name = dev["name"]
    out_dir = args.out.resolve()
    out_dir.mkdir(parents=True, exist_ok=True)
    png_path = out_dir / f"{safe_stem(name)}.png"
    report_path = out_dir / "report.json"

    booted_by_script = False
    try:
        if dev.get("state") != "Booted":
            run(["xcrun", "simctl", "boot", udid], env, check=False)
            booted_by_script = True
        run(["xcrun", "simctl", "bootstatus", udid, "-b"], env, timeout=120)
        run(["xcrun", "simctl", "install", udid, str(DEFAULT_APP_PATH)], env, timeout=120)
        run(["xcrun", "simctl", "terminate", udid, APP_BUNDLE_ID], env, check=False)
        run(
            ["xcrun", "simctl", "launch", "--terminate-running-process", udid, APP_BUNDLE_ID, "-demoSong", args.song],
            env,
            timeout=60,
        )
        time.sleep(max(1.0, args.wait))

        log_proc = run(
            [
                "xcrun",
                "simctl",
                "spawn",
                udid,
                "log",
                "show",
                "--last",
                "25s",
                "--style",
                "compact",
                "--predicate",
                'composedMessage CONTAINS "PIANOVIS_"',
            ],
            env,
            timeout=60,
            check=False,
        )
        parsed = parse_logs(log_proc.stdout)
        enum_proc = run(["xcrun", "simctl", "io", udid, "enumerate"], env, timeout=30)
        displays = parse_displays(enum_proc.stdout)
        selected = select_display(displays, parsed["fullSizePt"])

        run(
            [
                "xcrun",
                "simctl",
                "io",
                udid,
                "screenshot",
                "--type=png",
                "--display",
                selected["uuid"],
                "--mask=black",
                str(png_path),
            ],
            env,
            timeout=60,
        )
        pixels = png_size(png_path)

        report = {
            "device": {"name": name, "udid": udid, "runtime": runtime},
            "song": args.song,
            "screenshot": str(png_path),
            "pixels": pixels,
            "selectedDisplay": selected,
            "allDisplays": displays,
            "logs": parsed,
        }
        report_path.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

        print(f"Device: {name} ({udid})")
        print(f"Display: {selected.get('name')} ({selected['uuid']}) {selected['width']}x{selected['height']} @{selected['scale']}x")
        print(f"Screenshot: {png_path} ({pixels[0]}x{pixels[1]})")
        if parsed["layout"]:
            print(f"Layout: {parsed['layout']}")
        if parsed["reserved"]:
            print(f"Reserved: {parsed['reserved']}")
        print(f"Report: {report_path}")
    finally:
        run(["xcrun", "simctl", "terminate", udid, APP_BUNDLE_ID], env, check=False)
        if not args.keep_booted and (booted_by_script or dev.get("state") == "Booted"):
            run(["xcrun", "simctl", "shutdown", udid], env, check=False)


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        sys.exit(1)
