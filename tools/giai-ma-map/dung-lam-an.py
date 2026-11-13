"""Dựng Lâm An176 từ client gốc vào staging; không thay bản đồ đang dùng."""
import importlib
import json
import math
import os
from pathlib import Path
import re
import sys
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
os.environ.setdefault("JX_CLIENT_DATA", str(ROOT.parent / "Client_VLTK" / "data"))
import gamefs


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    source = ROOT / "_giai-ma-map" / "ra" / "176"
    source.mkdir(parents=True, exist_ok=True)
    city_path = r"江南区\临安\临安"
    wor = gamefs.read("\\maps\\" + city_path + ".wor").decode("gbk")
    match = re.search(r"rect=(\d+),(\d+),(\d+),(\d+)", wor)
    if not match:
        raise ValueError("Lâm An thiếu rect trong WOR")
    x0, y0, x1, y1 = map(int, match.groups())
    width, height = (x1 - x0 + 1) * 384, (y1 - y0 + 1) * 384
    meta = {"name": "Lâm An", "w": width, "h": height,
            "tiles": {"dir": "full/176/", "size": 768,
                      "nx": math.ceil(width / 768), "ny": math.ceil(height / 768), "ext": "webp"},
            "objects": "full/176/objects.json", "type": "Capital", "nguon": "giai-ma",
            "client": {"id": 176, "path": city_path, "rect": [x0, y0, x1, y1], "region": [x0, y0]},
            "mini": {"file": "full/176/mini.webp", "w": (x1 - x0 + 1) * 32, "h": (y1 - y0 + 1) * 32},
            "jmo": "c176"}
    entry = source / "index-entry.json"
    print("Lâm An", meta["client"]["rect"], width, height, flush=True)
    if "--finish-existing" in sys.argv:
        previous = json.loads(entry.read_text(encoding="utf-8"))
        if previous["client"] != meta["client"] or (previous["w"], previous["h"]) != (width, height):
            raise ValueError("Staging khác nguồn/rect Lâm An hiện tại; cần dựng lại")
        def verify_image(name, size):
            target = (source / name).resolve()
            if not target.is_relative_to(source.resolve()):
                raise ValueError("Ảnh nằm ngoài staging")
            with Image.open(target) as img:
                if img.size != tuple(size):
                    raise ValueError(f"Sai kích thước ảnh {name}")
                img.verify()
            # Pillow's verify for some formats only checks headers; decode too.
            with Image.open(target) as img:
                img.load()
        # Resume only after checking native region coverage and every exported
        # object image. The renderer may have finished but failed printing GBK.
        for ry in range(y0, y1 + 1):
            for rx in range(x0, x1 + 1):
                name = "\\maps\\" + city_path + f"\\v_{ry:03}\\{rx:03}_region_c.dat"
                if gamefs.exists(name) and not (source / f"{(rx - x0) // 2}_{(ry - y0) // 2}.webp").is_file():
                    raise ValueError(f"Chưa dựng đủ vùng {rx}/{ry}")
        objects = json.loads((source / "objects.json").read_text(encoding="utf-8"))
        if not objects["imgs"] or not objects["objs"]:
            raise ValueError("Thiếu lớp vật thể Lâm An")
        for obj in objects["objs"]:
            if len(obj) not in (5, 7) or not isinstance(obj[0], int) or not 0 <= obj[0] < len(objects["imgs"]):
                raise ValueError("Tham chiếu vật thể không hợp lệ")
        for tile in source.glob("*_*.webp"):
            verify_image(tile.name, (768, 768))
        verify_image("mini.webp", (meta["mini"]["w"], meta["mini"]["h"]))
        for name, w, h in objects["imgs"]:
            verify_image(name, (w, h))
    else:
        entry.write_text(json.dumps(meta, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        importlib.import_module("dung-nen-that").build(176, source, source)
    meta["tiles"]["n"] = len(list(source.glob("*_*.webp")))
    grid, *_ = importlib.import_module("sinh-jmo").sinh(176, path="\\maps\\" + city_path)
    (source / "jmo.json").write_text(json.dumps(grid, separators=(",", ":")), encoding="utf-8")
    temporary = entry.with_suffix(".json.tmp")
    temporary.write_text(json.dumps(meta, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    temporary.replace(entry)
    print("Đã dựng", meta["tiles"]["n"], "ô ảnh; lưới", grid["gw"], grid["gh"], flush=True)


if __name__ == "__main__":
    main()
