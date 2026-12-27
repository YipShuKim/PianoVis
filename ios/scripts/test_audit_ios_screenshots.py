import json
from pathlib import Path
import struct
import tempfile
import unittest
import zlib

if __package__:
    from .audit_ios_screenshots import audit, decode_png, inspect
else:
    from audit_ios_screenshots import audit, decode_png, inspect


def screenshot(paper=245, ink=32, left=0, right=0, bar=(12, 188), stage=True):
    def chunk(tag, data):
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data))

    pixels = bytearray()
    for y in range(200):
        pixels.append(0)
        for x in range(200):
            color = 12
            if 12 < x < 188 and 38 < y < 86:
                color = ink if y % 7 == 0 else paper
            if stage and 95 <= y <= 160 and left <= x < 200 - right:
                color = 210 if x % 9 < 5 else 60
            if 174 <= y <= 188 and bar[0] <= x < bar[1]:
                color = 240
            pixels.extend((color, color, color, 255))
    header = struct.pack(">IIBBBBB", 200, 200, 8, 6, 0, 0, 0)
    return (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", header)
            + chunk(b"IDAT", zlib.compress(pixels)) + chunk(b"IEND", b""))


class VisualTests(unittest.TestCase):
    def check(self, **kwargs):
        return audit(decode_png(screenshot(**kwargs)), "pv-03-sheet-dark.png")

    def test_paper(self):
        result = self.check()
        self.assertEqual(result["errors"], [])
        self.assertGreater(result["sheet"]["contrast"], 10)

    def test_dark_or_blank(self):
        self.assertIn("五线谱纸底过暗", self.check(paper=40, ink=20)["errors"])
        for value in (132, 245, 255):
            self.assertIn("4.5:1", str(self.check(ink=value)["errors"]))

    def test_black_bars_and_stage(self):
        self.assertIn("不对称", str(self.check(right=12)["errors"]))
        self.assertIn("超过 8%", str(self.check(left=20, right=20)["errors"]))
        self.assertIn("舞台空白", str(self.check(stage=False)["errors"]))

    def test_controls(self):
        self.assertIn("偏移", str(self.check(bar=(40, 192))["errors"]))
        self.assertIn("裁切", str(self.check(bar=(0, 200-8))["errors"]))
        self.assertIn("未找到底栏", str(self.check(bar=(0, 0))["errors"]))

    def test_export(self):
        with tempfile.TemporaryDirectory() as temp:
            folder = Path(temp)
            with self.assertRaises(ValueError):
                inspect(folder)
            file = folder / "001.png"
            file.write_bytes(screenshot(paper=12))
            self.assertFalse(inspect(file)[0]["passed"])
            manifest = [{"attachments": [{"exportedFileName": file.name,
                                           "suggestedHumanReadableName": "pv-02-stage-dark.png"}]}]
            (folder / "manifest.json").write_text(json.dumps(manifest))
            self.assertTrue(inspect(file)[0]["passed"])
            (folder / "pv-03-sheet-dark.png").write_bytes(screenshot())
            (folder / "broken.png").write_bytes(screenshot()[:-4])
            results = inspect(folder)
            self.assertEqual(len(results), 3)
            self.assertEqual(sum(r["passed"] for r in results), 2)
