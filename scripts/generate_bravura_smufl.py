#!/usr/bin/env python3
"""Refresh the marked data tables from local Steinberg Bravura SMuFL vector outlines into lightweight TypeScript and Swift code modules.

Source: https://github.com/steinbergmedia/bravura (SIL Open Font License 1.1)
Scale: 1 staff space = 250 font units -> 10.0 px (scale = 0.04, 1 em = 40.0 px), Y-down screen coordinates.
"""
from __future__ import annotations

import argparse
import re
from pathlib import Path

from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont

REPO_ROOT = Path(__file__).resolve().parent.parent
TS_OUT = REPO_ROOT / "src" / "utils" / "bravuraSmufl.ts"
SWIFT_OUT = REPO_ROOT / "ios" / "PianoVis" / "Sources" / "SheetExport" / "BravuraSmuflGlyphs.swift"

SCALE = 10.0 / 250.0  # 0.04

GLYPHS: list[tuple[str, int]] = [
    # Brace & Clefs
    ("brace", 0xE000),
    ("gClef", 0xE050),
    ("fClef", 0xE062),
    # Time signatures (0..9)
    ("timeSig0", 0xE080),
    ("timeSig1", 0xE081),
    ("timeSig2", 0xE082),
    ("timeSig3", 0xE083),
    ("timeSig4", 0xE084),
    ("timeSig5", 0xE085),
    ("timeSig6", 0xE086),
    ("timeSig7", 0xE087),
    ("timeSig8", 0xE088),
    ("timeSig9", 0xE089),
    # Noteheads & augmentation dot
    ("noteheadWhole", 0xE0A2),
    ("noteheadHalf", 0xE0A3),
    ("noteheadBlack", 0xE0A4),
    ("augmentationDot", 0xE1E7),
    # Flags
    ("flag8thUp", 0xE240),
    ("flag8thDown", 0xE241),
    ("flag16thUp", 0xE242),
    ("flag16thDown", 0xE243),
    ("flag32ndUp", 0xE244),
    ("flag32ndDown", 0xE245),
    # Accidentals
    ("accidentalFlat", 0xE260),
    ("accidentalNatural", 0xE261),
    ("accidentalSharp", 0xE262),
    # Rests
    ("restWhole", 0xE4E3),
    ("restHalf", 0xE4E4),
    ("restQuarter", 0xE4E5),
    ("rest8th", 0xE4E6),
    ("rest16th", 0xE4E7),
    ("wiggleArpeggiatoUp", 0xEAA9),
    # Dynamics
    ("dynamicPiano", 0xE520),
    ("dynamicForte", 0xE522),
    ("dynamicPP", 0xE52B),
    ("dynamicMP", 0xE52C),
    ("dynamicMF", 0xE52D),
    ("dynamicFF", 0xE52F),
    ("metNoteQuarterUp", 0xECA5),
    ("metNote8thUp", 0xECA7),
    ("tuplet3", 0xE883),
]

WEB_ONLY = [
    ("dynamicPPP", 0xE52A),
    ("gClef8vb", 0xE052),
    ("unpitchedPercussionClef1", 0xE069),
    ("tabClef", 0xE06D),
    ("noteheadXBlack", 0xE0A9),
    ("noteheadCircleX", 0xE0B3),
    ("noteheadDiamondBlack", 0xE0DB),
    ("noteheadParenthesisLeft", 0xE0F5),
    ("noteheadParenthesisRight", 0xE0F6),
    ("articAccentAbove", 0xE4A0),
    ("fermataAbove", 0xE4C0),
    ("fermataBelow", 0xE4C1),
    ("brassMuteClosed", 0xE5E5),
    ("brassMuteOpen", 0xE5E7),
    ("stringsDownBow", 0xE610),
    ("stringsUpBow", 0xE612),
    ("arrowOpenUp", 0xEB70),
    ("arrowOpenDown", 0xEB74),
    ("arrowheadOpenUp", 0xEB88),
    ("arrowheadOpenDown", 0xEB8C),
]


def fmt_num(v: float) -> str:
    s = f"{v:.2f}".rstrip("0").rstrip(".")
    return "0" if s in ("-0", "") else s


def extract_glyph_path(gs, gname: str, matrix: tuple[float, float, float, float, float, float]) -> str:
    pen = SVGPathPen(gs, ntos=fmt_num)
    tpen = TransformPen(pen, matrix)
    gs[gname].draw(tpen)
    d = pen.getCommands()
    # Tighten whitespace around commands for compact output while keeping valid SVG syntax
    d = re.sub(r"\s*([MLHVCQZ])\s*", r"\1", d)
    # SVGPathPen emits absolute commands. Fixed decimals exclude exponents and non-finite values.
    if not re.fullmatch(r"M[MLHVCQZ0-9. -]+Z", d):
        raise ValueError(f"Unexpected SVG path in {gname}")
    return d


FLAG_OVERRIDES: dict[str, tuple[str, float, bool]] = {
    "flag8thUp": ("uniE240.ss02", 1.0, False),
    "flag8thDown": ("uniE240.ss02", -1.0, False),
    "flag16thUp": ("uniE242.ss02", 1.0, False),
    "flag16thDown": ("uniE242.ss02", -1.0, False),
    "flag32ndUp": ("uniE244.ss02", 1.0, True),
    "flag32ndDown": ("uniE244.ss02", -1.0, True),
}


def replace_table(path: Path, body: str) -> None:
    source = path.read_text(encoding="utf-8")
    start = source.index("// BEGIN SMuFL data") + len("// BEGIN SMuFL data")
    end = source.index("// END SMuFL data", start)
    path.write_text(source[:start] + "\n" + body + "\n" + source[end:], encoding="utf-8")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("font", type=Path, help="Existing local Bravura 1.482 font")
    font = TTFont(parser.parse_args().font)
    if (font["name"].getDebugName(1), font["name"].getDebugName(5), font["head"].unitsPerEm) != ("Bravura", "Version 1.482", 1000):
        raise ValueError("Expected Bravura 1.482 with 1000 units per em")
    cmap = font.getBestCmap()
    gs = font.getGlyphSet()
    hmtx = font["hmtx"]

    ts = ["export const BRAVURA_GLYPHS = {"]
    swift = ["enum SmuflGlyph: String, CaseIterable {"]
    metrics = []
    for name, cp in GLYPHS + WEB_ONLY:
        override = FLAG_OVERRIDES.get(name)
        if override is not None:
            gname, sy, snap_outer = override
            if gname not in gs:
                raise ValueError(f"Missing SMuFL flag override glyph {gname} for {name}")
        else:
            gname, sy, snap_outer = cmap.get(cp), 1.0, False
            if not gname:
                raise ValueError(f"Missing SMuFL glyph {name} U+{cp:04X}")
        raw_matrix = (SCALE, 0, 0, -SCALE * sy, 0, 0)
        bp0 = BoundsPen(gs)
        gs[gname].draw(TransformPen(bp0, raw_matrix))
        if not bp0.bounds:
            raise ValueError(f"Empty bounds for {name}")
        _, ymin0, _, ymax0 = bp0.bounds
        dy = (-ymin0 if sy > 0 else -ymax0) if snap_outer else 0.0
        matrix = (SCALE, 0, 0, -SCALE * sy, 0, dy)
        bp = BoundsPen(gs)
        gs[gname].draw(TransformPen(bp, matrix))
        if not bp.bounds:
            raise ValueError(f"Empty bounds for {name}")
        x0, y0, x1, y1 = bp.bounds
        x0s = round(x0, 2)
        x1s = round(x1, 2)
        y0s = round(y0, 2)  # top in Y-down
        y1s = round(y1, 2)  # bottom in Y-down
        cx = round((x0s + x1s) * 0.5, 2)
        adv = round(hmtx[gname][0] * SCALE, 2)
        d = extract_glyph_path(gs, gname, matrix)
        bounds = f"x0: {x0s}, x1: {x1s}, y0: {y0s}, y1: {y1s}, cx: {cx}, adv: {adv}"
        ts.append(f"  {name}: {{ codepoint: 'U+{cp:04X}', d: '{d}', {bounds} }},")
        if (name, cp) in GLYPHS:
            swift.append(f"    case {name}")
            metrics.append(f'    .{name}: SmuflGlyphMetrics(d: "{d}", {bounds}),')
    ts.append("} as const satisfies Record<string, SmuflGlyphMetrics>;")
    swift.extend(["}", "", "private let allMetrics: [SmuflGlyph: SmuflGlyphMetrics] = [", *metrics, "]"])
    replace_table(TS_OUT, "\n".join(ts))
    replace_table(SWIFT_OUT, "\n".join(swift))


if __name__ == "__main__":
    main()
