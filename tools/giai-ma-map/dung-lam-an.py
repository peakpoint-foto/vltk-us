"""Dựng thành từ client gốc vào staging; mặc định Lâm An176, --city 162/80."""
import argparse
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
    cities = {176: ("Lâm An", r"江南区\临安\临安"),
              162: ("Đại Lý", r"西南南区\大理\大理府"),
              80: ("Dương Châu", r"中原南区\扬州"),
              100: ("Chu Tiên trấn", r"中原北区\朱仙镇")}
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--city", type=int, choices=sorted(cities), default=176)
    parser.add_argument("--finish-existing", action="store_true")
    args = parser.parse_args()
    city_id = args.city
    city_name, city_path = cities[city_id]
    source = ROOT / "_giai-ma-map" / "ra" / str(city_id)
    source.mkdir(parents=True, exist_ok=True)
    wor = gamefs.read("\\maps\\" + city_path + ".wor").decode("gbk")
    match = re.search(r"rect=(\d+),(\d+),(\d+),(\d+)", wor)
    if not match:
        raise ValueError(f"{city_name} thiếu rect trong WOR")
    x0, y0, x1, y1 = map(int, match.groups())
    width, height = (x1 - x0 + 1) * 384, (y1 - y0 + 1) * 384
    meta = {"name": city_name, "w": width, "h": height,
            "tiles": {"dir": f"full/{city_id}/", "size": 768,
                      "nx": math.ceil(width / 768), "ny": math.ceil(height / 768), "ext": "webp"},
            "objects": f"full/{city_id}/objects.json", "type": "Country" if city_id == 100 else "Capital", "nguon": "giai-ma",
            "client": {"id": city_id, "path": city_path, "rect": [x0, y0, x1, y1], "region": [x0, y0]},
            "mini": {"file": f"full/{city_id}/mini.webp", "w": (x1 - x0 + 1) * 32, "h": (y1 - y0 + 1) * 32},
            "jmo": f"c{city_id}"}
    entry = source / "index-entry.json"
    print(city_name, meta["client"]["rect"], width, height, flush=True)
    if args.finish_existing:
        previous = json.loads(entry.read_text(encoding="utf-8"))
        if previous["client"] != meta["client"] or (previous["w"], previous["h"]) != (width, height):
            raise ValueError(f"Staging khác nguồn/rect {city_name} hiện tại; cần dựng lại")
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
        importlib.import_module("dung-nen-that").build(city_id, source, source)
    meta["tiles"]["n"] = len(list(source.glob("*_*.webp")))
    grid, *_ = importlib.import_module("sinh-jmo").sinh(city_id, path="\\maps\\" + city_path)
    (source / "jmo.json").write_text(json.dumps(grid, separators=(",", ":")), encoding="utf-8")
    temporary = entry.with_suffix(".json.tmp")
    temporary.write_text(json.dumps(meta, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    temporary.replace(entry)
    print("Đã dựng", meta["tiles"]["n"], "ô ảnh; lưới", grid["gw"], grid["gh"], flush=True)


if __name__ == "__main__":
    main()
