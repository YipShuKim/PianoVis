#!/usr/bin/env python3
"""Capture App Store screenshots (iPhone 6.9" and iPad 13") on headless simulators.

Output layout:
  ios/build/appstore-screenshots/{zh-Hans,en-US}/{iphone-6.9,ipad-13}/NN_name.png
Every final PNG is an opaque RGB image with an App Store Connect accepted size.
Only the Simulator app is reinstalled; physical devices are never touched.
Run with a python3 that has Pillow installed.
"""

import argparse
import json
import os
from pathlib import Path
import plistlib
import shutil
import sqlite3
import subprocess
import sys
import time

from PIL import Image, ImageDraw, ImageFont

REPO_ROOT = Path(__file__).resolve().parents[2]
APP_BUNDLE_ID = "com.ypw.pianovis"
APP_PATH = REPO_ROOT / "ios/build/DerivedDataSim/Build/Products/Debug-iphonesimulator/PianoVis.app"
SQLITE_PATH = REPO_ROOT / "ios/PianoVis/Resources/NativeData/pianovis.sqlite"
OUT_ROOT = REPO_ROOT / "ios/build/appstore-screenshots"
MIRROR_ROOT = Path.home() / "工作目录" / "pianovis-appstore-screenshots"
RAW_DIR = Path("/tmp/pianovis-appstore-raw")
EXPECTED_SONGS = 986

# App Store Connect accepted sizes (width x height), portrait listed; landscape is swapped.
ACCEPTED = {
    "iphone-6.9": [(1320, 2868), (1290, 2796), (1260, 2736)],
    "iphone-duo": [(1398, 2034), (2007, 2853)],
    "ipad-13": [(2064, 2752), (2048, 2732)],
}
RESIZE_FALLBACK = {
    "iphone-6.9": (1320, 2868),
    "iphone-duo": (1398, 2034),
    "ipad-13": (2064, 2752),
}

DEVICES = {
    "iphone-6.9": {"name": "iPhone 18 Pro Max", "udid": "880330D2-CFC2-4811-B2ED-CE4F4AAC31B0"},
    "iphone-duo": {
        "name": "iPhone Duo",
        "udid": "436D8A55-DF48-4239-AE78-25254ABD9891",
        "display": "1",
        "force_landscape_bundle": True,
        "rotate_portrait_raw_ccw": True,
    },
    "ipad-13": {
        "name": "NNP-iPad-13-M5",
        "udid": "A427034E-3014-4F6C-BEF5-03BCE18218A9",
        "force_landscape_bundle": True,
        "rotate_portrait_raw_ccw": True,
    },
}
LANDSCAPE_TMP_DIR = Path("/tmp/pianovis-sim-landscape-app")
LANGS = {"zh-Hans": "zh", "en-US": "en"}

# (file stem, launch args, wait seconds, orientation by device class)
# iPad 13" and iPhone Duo are captured in landscape using a temporary landscape-only Info.plist app copy
# (rotating portrait-native simulator framebuffers 90° CCW to upright landscape pixels).
SCENES = [
    ("01_home_catalog", [], 5.0,
     {"iphone-6.9": "portrait", "iphone-duo": "landscape", "ipad-13": "landscape"}),
    ("02_waterfall_3d_hands",
     ["-demoSong", "clair-de-lune", "-demoMode", "waterfall", "-demoSeekBeat", "24"], 8.0,
     {"iphone-6.9": "landscape", "iphone-duo": "landscape", "ipad-13": "landscape"}),
    ("03_grand_staff_sheet",
     ["-demoSong", "twinkle-variations", "-demoMode", "sheet", "-demoSeekBeat", "12"], 8.0,
     {"iphone-6.9": "landscape", "iphone-duo": "landscape", "ipad-13": "landscape"}),
    ("04_playlist_drawer",
     ["-demoSong", "cls-chpn-op66", "-demoMode", "waterfall", "-demoSeekBeat", "16", "-demoOpenPlaylist"], 9.0,
     {"iphone-6.9": "landscape", "iphone-duo": "landscape", "ipad-13": "landscape"}),
    ("05_library_manager", ["-demoOpenLibrary"], 6.0,
     {"iphone-6.9": "portrait", "iphone-duo": "landscape", "ipad-13": "landscape"}),
    ("06_settings_solfege",
     ["-demoSong", "ode-to-joy", "-demoMode", "waterfall", "-demoSeekBeat", "8", "-demoOpenSettings"], 8.5,
     {"iphone-6.9": "portrait", "iphone-duo": "landscape", "ipad-13": "landscape"}),
]
# Verification only (never part of the final set): expanded credits, scrolled to score sources.
CREDITS_CHECK = (
    "credits_check",
    ["-demoSong", "ode-to-joy", "-demoMode", "waterfall", "-demoSeekBeat", "8",
     "-demoOpenSettings", "-demoExpandCredits", "-demoScrollScoreSources"],
    8.0,
)


def make_env():
    env = dict(os.environ)
    env["SIMCTL_CHILD_PIANOVIS_UI_TEST"] = "1"
    env["DEVELOPER_DIR"] = "/Applications/Xcode.app/Contents/Developer"
    tmp_dir = env.get("PIANOVIS_TMPDIR", "/tmp/pianovis-ios-tmp")
    os.makedirs(tmp_dir, exist_ok=True)
    env["TMPDIR"] = tmp_dir
    return env


def run(cmd, env, timeout=180, check=True):
    proc = subprocess.run(cmd, env=env, text=True, capture_output=True, timeout=timeout)
    if check and proc.returncode != 0:
        raise RuntimeError(
            f"Command failed ({proc.returncode}): {' '.join(cmd)}\nSTDOUT:\n{proc.stdout}\nSTDERR:\n{proc.stderr}"
        )
    return proc


def verify_library():
    conn = sqlite3.connect(f"file:{SQLITE_PATH}?mode=ro", uri=True)
    try:
        meta = dict(conn.execute("select key, value from meta").fetchall())
    finally:
        conn.close()
    if meta.get("edition") != "public-domain" or int(meta.get("song_count", "0")) != EXPECTED_SONGS:
        raise RuntimeError(f"Unexpected library: edition={meta.get('edition')} song_count={meta.get('song_count')}")
    print(f"Library OK: edition={meta['edition']} songs={meta['song_count']} version={meta.get('library_version')}")


def build_landscape_app_bundle(env):
    """Copy Simulator Debug .app to /tmp, force landscape-only Info.plist, and re-sign ad-hoc."""
    tmp_app = LANDSCAPE_TMP_DIR / "PianoVis.app"
    if LANDSCAPE_TMP_DIR.exists():
        shutil.rmtree(LANDSCAPE_TMP_DIR)
    LANDSCAPE_TMP_DIR.mkdir(parents=True, exist_ok=True)
    shutil.copytree(APP_PATH, tmp_app, symlinks=True)
    plist_path = tmp_app / "Info.plist"
    with open(plist_path, "rb") as f:
        pl = plistlib.load(f)
    orientations = [
        "UIInterfaceOrientationLandscapeRight",
        "UIInterfaceOrientationLandscapeLeft",
    ]
    pl["UIRequiresFullScreen"] = True
    pl["UISupportedInterfaceOrientations"] = orientations
    pl["UISupportedInterfaceOrientations~ipad"] = orientations
    with open(plist_path, "wb") as f:
        plistlib.dump(pl, f)
    run(["codesign", "--force", "--sign", "-", str(tmp_app)], env, timeout=120)
    return tmp_app


def normalize(raw_path, device_key, final_path, want_landscape, rotate_portrait_raw_ccw=False):
    """Convert to opaque RGB; rotate portrait-native landscape framebuffer 90° CCW; keep accepted pixel size."""
    img = Image.open(raw_path)
    raw_size = img.size
    img = img.convert("RGB")
    if want_landscape and rotate_portrait_raw_ccw and img.height > img.width:
        img = img.rotate(90, expand=True)
    portrait_sizes = ACCEPTED[device_key]
    accepted = [(w, h) for w, h in portrait_sizes] + [(h, w) for w, h in portrait_sizes]
    is_landscape = img.width > img.height
    if is_landscape != want_landscape:
        print(f"  WARNING orientation mismatch for {final_path.name}: raw {raw_size} -> {img.size}, want landscape={want_landscape}")
    if img.size not in accepted:
        tw, th = RESIZE_FALLBACK[device_key]
        target = (th, tw) if is_landscape else (tw, th)
        img = img.resize(target, Image.Resampling.LANCZOS)
    final_path.parent.mkdir(parents=True, exist_ok=True)
    img.save(final_path, format="PNG", optimize=True)
    return raw_size, img.size


def capture_one(env, udid, args, wait, orientation, raw_path, lang_code, display=None):
    run(["xcrun", "simctl", "terminate", udid, APP_BUNDLE_ID], env, check=False)
    launch = [
        "xcrun", "simctl", "launch", "--terminate-running-process", udid, APP_BUNDLE_ID,
        "-pianovis.lang.v1", lang_code, "-pianovis.theme.v1", "dark",
        "-demoOrientation", orientation,
        "-demoHideFPS",
    ] + args
    run(launch, env, timeout=60)
    time.sleep(wait)
    shot_cmd = ["xcrun", "simctl", "io", udid, "screenshot", "--type=png"]
    if display:
        shot_cmd.append(f"--display={display}")
    shot_cmd.append(str(raw_path))
    run(shot_cmd, env, timeout=60)


def prepare_language(env, udid, lang_code, install_app_path):
    run(["xcrun", "simctl", "terminate", udid, APP_BUNDLE_ID], env, check=False)
    run(["xcrun", "simctl", "uninstall", udid, APP_BUNDLE_ID], env, check=False)
    run(["xcrun", "simctl", "install", udid, str(install_app_path)], env, timeout=120)
    for key, value in (("pianovis.lang.v1", lang_code), ("pianovis.theme.v1", "dark")):
        run(["xcrun", "simctl", "spawn", udid, "defaults", "write", APP_BUNDLE_ID, key, "-string", value], env, check=False)


def preserve_existing_other_devices(selected_devices):
    """When capturing a subset of devices, copy untouched device folders from MIRROR_ROOT into OUT_ROOT."""
    if not MIRROR_ROOT.exists():
        return
    for lang_dir in LANGS:
        for device_key in DEVICES:
            if device_key in selected_devices:
                continue
            dst = OUT_ROOT / lang_dir / device_key
            src = MIRROR_ROOT / lang_dir / device_key
            if not dst.exists() and src.exists():
                dst.parent.mkdir(parents=True, exist_ok=True)
                shutil.copytree(src, dst)
                print(f"Preserved existing {lang_dir}/{device_key} from {src}")


def capture_all(args, env, report):
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    landscape_app_path = None
    if any(DEVICES[d].get("force_landscape_bundle") for d in args.devices):
        landscape_app_path = build_landscape_app_bundle(env)
        print(f"Prepared landscape-only Simulator bundle: {landscape_app_path}")
    for device_key in args.devices:
        dev = DEVICES[device_key]
        udid = dev["udid"]
        display = dev.get("display")
        install_app_path = landscape_app_path if dev.get("force_landscape_bundle") else APP_PATH
        rotate_ccw = bool(dev.get("rotate_portrait_raw_ccw"))
        run(["xcrun", "simctl", "boot", udid], env, check=False)
        bs = run(["xcrun", "simctl", "bootstatus", udid, "-b"], env, timeout=240, check=False)
        if bs.returncode != 0 or "Failed" in (bs.stdout + bs.stderr):
            print(f"  NOTE {device_key} bootstatus non-clean (RC={bs.returncode}); waiting 4s before continuing")
            time.sleep(4.0)
        run([
            "xcrun", "simctl", "status_bar", udid, "override", "--time", "9:41",
            "--batteryState", "charged", "--batteryLevel", "100",
            "--wifiBars", "3", "--cellularMode", "active", "--cellularBars", "4",
        ], env, check=False)
        for lang_dir in args.langs:
            lang_code = LANGS[lang_dir]
            prepare_language(env, udid, lang_code, install_app_path)
            for stem, scene_args, wait, orient_map in SCENES:
                if args.only and not any(stem.startswith(o) for o in args.only):
                    continue
                orientation = orient_map[device_key]
                raw_path = RAW_DIR / f"{device_key}_{lang_dir}_{stem}.png"
                capture_one(env, udid, scene_args, wait, orientation, raw_path, lang_code, display=display)
                final_path = OUT_ROOT / lang_dir / device_key / f"{stem}.png"
                raw_size, final_size = normalize(
                    raw_path, device_key, final_path, orientation == "landscape",
                    rotate_portrait_raw_ccw=rotate_ccw,
                )
                print(f"{device_key} {lang_dir} {stem}: raw={raw_size} final={final_size}")
                report.append({
                    "device": device_key, "lang": lang_dir, "scene": stem,
                    "raw": list(raw_size), "final": list(final_size), "path": str(final_path),
                })
            if args.credits_check and lang_dir == args.langs[0]:
                stem, scene_args, wait = CREDITS_CHECK
                orientation = "portrait"
                raw_path = Path("/tmp") / f"pianovis_{device_key}_{lang_dir}_{stem}.png"
                capture_one(env, udid, scene_args, wait, orientation, raw_path, lang_code, display=display)
                print(f"credits check capture: {raw_path}")


def mirror_outputs():
    if MIRROR_ROOT.exists():
        shutil.rmtree(MIRROR_ROOT)
    shutil.copytree(OUT_ROOT, MIRROR_ROOT)
    print(f"Mirrored to {MIRROR_ROOT}")


def validate_outputs():
    ok = 0
    problems = []
    for lang_dir in LANGS:
        for device_key in DEVICES:
            for stem, _, _, _ in SCENES:
                path = OUT_ROOT / lang_dir / device_key / f"{stem}.png"
                if not path.exists():
                    problems.append(f"missing {path}")
                    continue
                with Image.open(path) as img:
                    size = img.size
                    mode = img.mode
                accepted = ACCEPTED[device_key] + [(h, w) for w, h in ACCEPTED[device_key]]
                if mode != "RGB" or size not in accepted:
                    problems.append(f"bad {path}: mode={mode} size={size}")
                else:
                    ok += 1
    print(f"Validated {ok} PNG(s) as opaque RGB with accepted sizes")
    for problem in problems:
        print(f"  PROBLEM: {problem}")
    return not problems


def build_contact_sheet(out_path):
    """One labeled sheet per device class stacked: rows = language, columns = six scenes."""
    try:
        font = ImageFont.truetype("/System/Library/Fonts/Helvetica.ttc", 28)
    except Exception:
        font = ImageFont.load_default()
    thumb_h = 360
    margin = 16
    label_h = 44
    sections = []
    for device_key in DEVICES:
        for lang_dir in LANGS:
            row = []
            for stem, _, _, _ in SCENES:
                path = OUT_ROOT / lang_dir / device_key / f"{stem}.png"
                if not path.exists():
                    continue
                img = Image.open(path).convert("RGB")
                scale = thumb_h / img.height if img.height >= img.width else thumb_h / img.width * 0.62
                tw = max(1, int(img.width * scale))
                th = max(1, int(img.height * scale))
                row.append((stem, img.resize((tw, th), Image.Resampling.LANCZOS)))
            if row:
                sections.append((f"{device_key} / {lang_dir}", row))
    if not sections:
        return
    sheet_w = max(sum(t.width for _, t in row) + margin * (len(row) + 1) for _, row in sections)
    rows_h = [max(t.height for _, t in row) + label_h + margin for _, row in sections]
    sheet = Image.new("RGB", (sheet_w, sum(rows_h) + margin), (18, 20, 28))
    draw = ImageDraw.Draw(sheet)
    y = margin
    for (title, row), row_h in zip(sections, rows_h):
        draw.text((margin, y), title, fill=(232, 200, 120), font=font)
        x = margin
        for stem, thumb in row:
            sheet.paste(thumb, (x, y + label_h))
            x += thumb.width + margin
        y += row_h
    out_path.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(out_path, format="PNG", optimize=True)
    print(f"Contact sheet: {out_path} ({sheet.width}x{sheet.height})")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--skip-build", action="store_true", help="Reuse existing Simulator Debug build")
    parser.add_argument("--devices", nargs="+", default=list(DEVICES), choices=list(DEVICES))
    parser.add_argument("--langs", nargs="+", default=list(LANGS), choices=list(LANGS))
    parser.add_argument("--only", nargs="*", default=[], help="Scene prefixes, e.g. 01 05")
    parser.add_argument("--credits-check", action="store_true", help="Extra /tmp capture of expanded credits")
    parser.add_argument("--contact-sheet", type=Path, default=None, help="Write overview PNG to this path")
    parser.add_argument("--no-mirror", action="store_true")
    args = parser.parse_args()

    env = make_env()
    verify_library()
    if not args.skip_build:
        subprocess.run(["bash", str(REPO_ROOT / "ios/scripts/build_simulator.sh"), "--skip-export"], env=env, check=True)
    if not APP_PATH.exists():
        raise FileNotFoundError(f"App bundle not found: {APP_PATH}")

    report = []
    try:
        preserve_existing_other_devices(set(args.devices))
        capture_all(args, env, report)
    finally:
        run(["xcrun", "simctl", "shutdown", "all"], env, check=False)
    (OUT_ROOT).mkdir(parents=True, exist_ok=True)
    (OUT_ROOT / "report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    all_ok = validate_outputs() if not args.only else True
    if args.contact_sheet:
        build_contact_sheet(args.contact_sheet)
    if not args.no_mirror and not args.only:
        mirror_outputs()
    if not all_ok:
        sys.exit(1)


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        sys.exit(1)
