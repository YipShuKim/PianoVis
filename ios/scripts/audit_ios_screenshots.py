#!/usr/bin/env python3
"""检查 XCTest 导出的 PNG。仅使用标准库，所有测量均取自合成画面。"""

import argparse
import json
from pathlib import Path
import statistics
import struct
import sys
import unittest
import zlib


def linear(value):
    c = value / 255
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


LINEAR = tuple(map(linear, range(256)))


def decode_png(data):
    """还原非交错的 8 位 RGB、RGBA 或灰度截图，保留等间隔的相对亮度样本。"""
    if data[:8] != b"\x89PNG\r\n\x1a\n" or data[12:16] != b"IHDR":
        raise ValueError("PNG 文件头无效")
    w, h, depth, kind, compression, filtering, interlace = struct.unpack(">IIBBBBB", data[16:29])
    channels = {0: 1, 2: 3, 4: 2, 6: 4}.get(kind)
    if not channels or depth != 8 or compression or filtering or interlace:
        raise ValueError("需要非交错的 8 位 PNG")
    if min(w, h) < 32 or w * h > 32_000_000:
        raise ValueError("截图尺寸超出范围")
    pos, chunks = 8, []
    while pos + 12 <= len(data):
        length, tag = struct.unpack_from(">I4s", data, pos)
        end = pos + 8 + length
        if end + 4 > len(data) or zlib.crc32(data[pos+4:end]) != struct.unpack_from(">I", data, end)[0]:
            raise ValueError("PNG 数据块损坏")
        if tag == b"IDAT":
            chunks.append(data[pos+8:end])
        if tag == b"IEND":
            break
        pos = end + 4
    else:
        raise ValueError("PNG 缺少结束标记")
    stride = w * channels
    size = (stride + 1) * h
    decoder = zlib.decompressobj()
    raw = decoder.decompress(b"".join(chunks), size + 1)
    if not decoder.eof or len(raw) != size:
        raise ValueError("PNG 数据长度错误")
    prev = bytearray(stride)
    step = max(1, max(w, h) // 700)
    rows = []
    for y in range(h):
        start = y * (stride + 1)
        mode = raw[start]
        if mode > 4:
            raise ValueError("PNG 行过滤类型错误")
        row = bytearray(raw[start+1:start+1+stride])
        if mode:
            for i in range(stride):
                a = row[i-channels] if i >= channels else 0
                b = prev[i]
                if mode == 1:
                    delta = a
                elif mode == 2:
                    delta = b
                elif mode == 3:
                    delta = (a + b) // 2
                else:
                    c = prev[i-channels] if i >= channels else 0
                    p = a + b - c
                    x1, x2, x3 = abs(p - a), abs(p - b), abs(p - c)
                    delta = a if x1 <= x2 and x1 <= x3 else b if x2 <= x3 else c
                row[i] = (row[i] + delta) & 255
        prev = row
        if y % step:
            continue
        values = []
        for i in range(0, stride, step * channels):
            light = LINEAR[row[i]]
            if channels >= 3:
                light = 0.2126 * light + 0.7152 * LINEAR[row[i+1]] + 0.0722 * LINEAR[row[i+2]]
            if channels in (2, 4):
                light *= row[i+channels-1] / 255
            values.append(light)
        rows.append(values)
    return rows


def audit(rows, name, mode="auto"):
    h, w = len(rows), len(rows[0])
    label = name.lower()
    if mode == "auto":
        if "sheet" in label:
            mode = "sheet"
        elif "stage" in label or "waterfall" in label:
            mode = "stage"
        elif any(part in label for part in ("home", "info", "composer", "favorites", "settings", "playlist")):
            mode = "other"
        else:
            mode = "sheet"
    result = {"name": name, "mode": mode, "errors": []}
    errors = result["errors"]

    def area(x0, y0, x1, y1):
        return sorted(v for row in rows[int(h*y0):int(h*y1)] for v in row[int(w*x0):int(w*x1)])

    if mode == "other":
        pixels = area(0.04, 0.05, 0.96, 0.95)
        if pixels[-max(1, len(pixels)//100)] - pixels[len(pixels)//100] < 0.06:
            errors.append("页面空白或接近单色")
        return result

    if mode == "sheet":
        # 避开顶部工具栏、侧边按钮和圆角边框，在乐谱中段查找羊皮纸与深色笔画。
        values = area(0.12, 0.235, 0.88, 0.365)
        paper = values[len(values)//2]
        ink = values[int(len(values)*0.0025)]
        contrast = (paper + 0.05) / (ink + 0.05)
        fraction = sum((paper + 0.05) >= 4.5 * (v + 0.05) for v in values) / len(values)
        result["sheet"] = dict(paper=paper, ink=ink, contrast=contrast, inkRatio=fraction)
        if paper < 0.70:
            errors.append("五线谱纸底过暗")
        if contrast < 4.5 or fraction < 0.005:
            errors.append("谱面墨迹不足或对比度低于 4.5:1")

    # 仅检查舞台主体，避免把乐谱、标题或进度条误当成琴键。
    y0, y1 = (0.49 if mode == "sheet" else 0.28), 0.79
    stage = area(0.12, y0, 0.88, y1)
    spread = stage[-max(1, len(stage)//50)] - stage[len(stage)//50]
    result["stageRange"] = spread
    if spread < 0.08:
        errors.append("钢琴舞台空白、全黑或接近单色")

    band = rows[int(h*y0):int(h*y1)]
    # 在深色场景中参考舞台自身的暗部，避免把琴身两端的舞台背景算作黑边。
    threshold = max(0.0031, min(0.012, stage[len(stage)//20] * 0.85))

    def margin(columns):
        for n, x in enumerate(columns):
            if sum(row[x] > threshold for row in band) >= len(band)*0.03:
                return n / w
        return 1.0

    left, right = margin(range(w)), margin(reversed(range(w)))
    result["blackBars"] = dict(left=left, right=right)
    if abs(left - right) > 0.025:
        errors.append("舞台左右黑边不对称")
    if max(left, right) > 0.08:
        errors.append("舞台单侧黑边超过 8%")

    # 逐行估计底栏背景，排除整行分隔线和系统主屏幕指示条。
    counts = [0] * w
    bar = rows[int(h*0.84):int(h*0.964)]
    # 取数行的边缘样本，避免大面积实心按钮改变整行的背景估计。
    border = max(1, w//100)
    background = statistics.median(v for row in bar for v in row[:border] + row[-border:])
    for row in bar:
        active_row = [x for x, v in enumerate(row)
                      if (max(v, background) + 0.05) / (min(v, background) + 0.05) > 1.65]
        if len(active_row) < w * 0.99:
            for x in active_row:
                counts[x] += 1
    active = [i for i, n in enumerate(counts) if n >= max(2, len(bar)*0.035)]
    if not active:
        errors.append("未找到底栏控件")
    else:
        x0, x1 = active[0], active[-1] + 1
        offset = (x0 + x1 - w) / (2*w)
        result["bar"] = dict(left=x0/w, right=x1/w, offset=offset)
        if abs(offset) > 0.035:
            errors.append("底栏水平偏移超过屏宽的 3.5%")
        if x0 == 0 or x1 == w:
            errors.append("底栏内容抵达屏幕边缘，可能被裁切")
    result["barBackground"] = background
    if ("-light" in label and background < 0.4) or ("-dark" in label and background > 0.2):
        errors.append("底栏明暗与预期主题不符")
    return result


def attachment_names(folder):
    manifest = folder / "manifest.json"
    if not manifest.exists():
        return {}
    data = json.loads(manifest.read_text(encoding="utf-8"))
    names = {}

    def visit(item):
        if isinstance(item, list):
            for child in item:
                visit(child)
        elif isinstance(item, dict):
            if item.get("exportedFileName") and item.get("suggestedHumanReadableName"):
                names[item["exportedFileName"]] = item["suggestedHumanReadableName"]
            for child in item.values():
                visit(child)
    visit(data)
    return names


def inspect(path, mode="auto"):
    files = sorted(p for p in path.rglob("*") if p.is_file() and p.suffix.lower() == ".png") if path.is_dir() else [path]
    if not files:
        raise ValueError("目录中没有 PNG 截图")
    reports = []
    names = attachment_names(path if path.is_dir() else path.parent)
    for file in files:
        name = names.get(file.name, file.name)
        try:
            result = audit(decode_png(file.read_bytes()), name, mode)
        except (OSError, ValueError, struct.error, zlib.error) as exc:
            result = {"name": name, "errors": [str(exc)]}
        result["passed"] = not result["errors"]
        reports.append(result)
    return reports


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("path", type=Path, nargs="?")
    parser.add_argument("--mode", choices=["auto", "sheet", "stage", "other"], default="auto")
    parser.add_argument("--self-test", action="store_true")
    args = parser.parse_args()
    if args.self_test:
        sys.dont_write_bytecode = True
        suite = unittest.defaultTestLoader.loadTestsFromName("test_audit_ios_screenshots")
        result = unittest.TextTestRunner().run(suite)
        print(json.dumps({"tests": result.testsRun, "passed": result.wasSuccessful()}))
        return int(not result.wasSuccessful())
    if not args.path:
        parser.error("请提供截图文件或目录")
    try:
        results = inspect(args.path, args.mode)
    except (OSError, ValueError) as exc:
        results = [{"errors": [str(exc)], "passed": False}]
    failed = sum(not r["passed"] for r in results)
    print(json.dumps({"total": len(results), "failed": failed, "results": results}, ensure_ascii=False, indent=2))
    return int(failed > 0)


if __name__ == "__main__":
    sys.exit(main())
