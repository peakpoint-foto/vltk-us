"""Read server PACK records; emit carriage provenance without editing the pack."""
import argparse
import hashlib
import json
import re
import struct
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools/giai-ma-map"))
from pak import Pak  # noqa: E402 -- existing validated PACK/UCL reader


def digest(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def npc_records(data):
    if len(data) < 4:
        raise ValueError("Truncated region header")
    sections = struct.unpack_from("<I", data)[0]
    header_size = 4 + sections * 8
    if not 3 <= sections <= 64 or header_size > len(data):
        raise ValueError("Invalid region section table")
    for index in range(sections):
        offset, size = struct.unpack_from("<II", data, 4 + index * 8)
        if offset + size > len(data) - header_size:
            raise ValueError("Region section outside payload")
    offset, size = struct.unpack_from("<II", data, 4 + 2 * 8)
    if size == 0:
        return
    if size < 12:
        raise ValueError("Truncated NPC section header")
    start, end = header_size + offset, header_size + offset + size
    count = struct.unpack_from("<I", data, start)[0]
    if count > (size - 12) // 60:
        raise ValueError("NPC count exceeds section")
    cursor = start + 12
    for _ in range(count):
        if cursor + 60 > end:
            raise ValueError("Truncated NPC record")
        length = struct.unpack_from("<H", data, cursor + 58)[0]
        if length > 1024 or cursor + 60 + length > end:
            raise ValueError("NPC script outside section")
        tpl, x, y = struct.unpack_from("<III", data, cursor)
        script = data[cursor + 60:cursor + 60 + length].split(b"\0")[0]
        yield tpl, x, y, script
        cursor += 60 + length
    if cursor != end:
        raise ValueError("Unparsed bytes in NPC section")


def extract(pack_path, index_path, npcs_path):
    base = json.loads((ROOT / "assets/web/map/map.json").read_text(encoding="utf8"))
    full = json.loads((ROOT / "assets/web/map/full/index.json").read_text(encoding="utf8"))
    zones = base["zones"] + [z for z in full["zones"] if not any(b["map"] == z["map"] for b in base["zones"])]
    images = {**base["maps"], **full["maps"]}
    rows = [line.split("\t") for line in index_path.read_bytes().decode("gbk").splitlines()[2:] if line.strip()]
    npc_rows = npcs_path.read_bytes().splitlines()
    resource_column = npc_rows[0].split(b"\t").index(b"NpcResType")
    maps = {}
    pack = Pak(str(pack_path))
    try:
        if pack.count != len(rows):
            raise ValueError("PACK/text index count mismatch")
        for zone in zones:
            if zone["kind"] not in ("thành", "thôn"):
                continue
            image = images[zone["map"]]
            prefix = "\\maps\\" + image["client"]["path"].strip("\\") + "\\v_"
            found = []
            for row in rows:
                path = row[3]
                if not (path.startswith(prefix) and path.endswith("_region_s.dat") and int(row[4]) > 2100):
                    continue
                region = re.search(r"v_(\d+)\\(\d+)_region_s", path)
                if not region:
                    raise ValueError("Unrecognized region path")
                ry, rx = map(int, region.groups())
                data = pack.read(path)
                for tpl, x, y, script_bytes in npc_records(data):
                    if "车夫".encode("gbk") not in script_bytes:
                        continue
                    script = script_bytes.decode("gbk")
                    if not (rx * 512 <= x < (rx + 1) * 512 and ry * 1024 <= y < (ry + 1) * 1024):
                        raise ValueError("NPC coordinate/region mismatch")
                    if tpl + 1 >= len(npc_rows):
                        raise ValueError("NPC template out of range")
                    resource = npc_rows[tpl + 1].split(b"\t")[resource_column].decode("ascii")
                    if not script.lower().endswith(".lua") or not resource:
                        raise ValueError("Invalid carriage script/resource")
                    found.append({"tpl": tpl, "res": resource, "x": x, "y": y, "script": script, "region": path})
            maps[str(zone["id"])] = sorted(found, key=lambda n: (n["x"], n["y"], n["tpl"]))
    finally:
        pack.f.close()
    sources = {"maps.pak": digest(pack_path), "maps.pak.txt": digest(index_path), "npcs.txt": digest(npcs_path)}
    for relative in ("assets/web/map/map.json", "assets/web/map/full/index.json", "tools/trich-xa-phu-pak.py", "tools/giai-ma-map/pak.py", "tools/giai-ma-map/ucl.py"):
        sources[relative] = digest(ROOT / relative)
    return {"sources": sources, "maps": maps}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    server = ROOT.parent / "server clone/server1"
    parser.add_argument("--pak", type=Path, default=server / "pak/maps.pak")
    parser.add_argument("--index", type=Path, default=server / "pak/maps.pak.txt")
    parser.add_argument("--npcs", type=Path, default=server / "settings/npcs.txt")
    parser.add_argument("--output", type=Path, default=ROOT / "docs/AUDIT-ONLINE-20261113-2237/xa-phu-source.json")
    args = parser.parse_args()
    result = extract(args.pak, args.index, args.npcs)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf8")
    print(json.dumps({"towns": len(result["maps"]), "carriages": {key: len(value) for key, value in result["maps"].items()}}))


if __name__ == "__main__":
    main()
