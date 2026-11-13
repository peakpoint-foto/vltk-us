"""Đọc NPC có script của Lâm An từ region_s trong maps.pak server1."""
import json
from pathlib import Path
import struct

from pak import Pak

ROOT = Path(__file__).resolve().parents[2]


def main():
    folder = ROOT / "_giai-ma-map" / "ra" / "176"
    meta = json.loads((folder / "index-entry.json").read_text(encoding="utf-8"))["client"]
    archive = Pak(ROOT.parent / "server clone" / "server1" / "pak" / "maps.pak")
    x0, y0, x1, y1 = meta["rect"]
    found = {}
    for ry in range(y0, y1 + 1):
        for rx in range(x0, x1 + 1):
            name = "\\maps\\" + meta["path"] + f"\\v_{ry:03}\\{rx:03}_region_s.dat"
            if not archive.has(name):
                continue
            data = archive.read(name)
            pos = 2100
            while True:
                at = data.find(b"\\script\\", pos)
                if at < 0:
                    break
                pos = at + 8
                start = at - 60
                if start < 2100:
                    continue
                tpl, x, y = struct.unpack_from("<III", data, start)
                # Object scripts share the region section but have another
                # record layout; their bytes are not an NPC template/position.
                if not (0 <= tpl < 10000 and x0 * 512 <= x < (x1 + 1) * 512
                        and y0 * 1024 <= y < (y1 + 1) * 1024):
                    continue
                length, = struct.unpack_from("<H", data, at - 2)
                if not 0 < length <= 1024 or at + length > len(data):
                    raise ValueError(f"NPC script invalid: {name}")
                script = data[at:at + length].split(b"\0", 1)[0].decode("gbk")
                found[(tpl, x, y, script)] = {"tpl": tpl, "x": x, "y": y, "script": script}
    output = list(found.values())
    (folder / "npc-region.json").write_text(json.dumps(output, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print("NPC region Lâm An:", len(output))


if __name__ == "__main__":
    main()
