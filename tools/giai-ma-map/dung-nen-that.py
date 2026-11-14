#!/usr/bin/env python3
"""Build the three cities from the PC region ground and built-in object sections.

Usage: dung-nen-that.py <id> <directory containing index-entry.json> <output>
Set JX_CLIENT_DATA to the PC client's data directory.
"""
import json
import math
from pathlib import Path
import struct
import sys
from functools import lru_cache

from PIL import Image

import gamefs
from spr import Spr

SCALE = 0.75
REGION = 512
CHUNK = 1024
TILE = 768
MAPS = {1, 11, 78, 80, 100, 162, 176}
BG = (24, 24, 28, 255)
COS30 = math.sqrt(3) / 2


def section(data, index):
    count, = struct.unpack_from("<I", data)
    if index >= count:
        return b""
    offset, size = struct.unpack_from("<II", data, 4 + index * 8)
    start = 4 + count * 8 + offset
    if start + size > len(data):
        raise ValueError("Section extends past region data")
    return data[start:start + size]


def image_path(raw):
    return raw.split(b"\0", 1)[0].decode("gbk")


def ground(data):
    if not data:
        return [], []
    node_count, cover_count, cover_offset = struct.unpack_from("<III", data)
    nodes = []
    offset = 12
    for _ in range(node_count):
        h, v, index, length = struct.unpack_from("<4H", data, offset)
        offset += 8
        nodes.append((h * 32, v * 32, image_path(data[offset:offset + length]), index))
        offset += length
    if offset != cover_offset or cover_offset + cover_count * 146 != len(data):
        raise ValueError("Invalid PC ground section size")
    covers = []
    for offset in range(cover_offset, len(data), 146):
        x, y = struct.unpack_from("<ii", data, offset)
        path = image_path(data[offset + 8:offset + 136])
        _, _, index, _, order, layer = struct.unpack_from("<HHHBBh", data, offset + 136)
        covers.append((order, layer, x, y, path, index))
    return nodes, covers


def buildings(data):
    if not data:
        return []
    count, = struct.unpack_from("<I", data)
    if 16 + count * 228 > len(data):
        raise ValueError("Invalid PC built-in object section size")
    objects = []
    for offset in range(16, 16 + count * 228, 228):
        props, x, y, z = struct.unpack_from("<I3i", data, offset)
        path = image_path(data[offset + 56:offset + 184])
        index, _, speed, _ = struct.unpack_from("<4H", data, offset + 188)
        ax, ay, az, bx, by, _ = struct.unpack_from("<6i", data, offset + 196)
        objects.append((path, index, speed, props, (x, y, z), (ax, ay, az), (bx, by)))
    return objects


@lru_cache(maxsize=128)
def sprite(path):
    try:
        data = gamefs.read(path)
    except KeyError:
        data = gamefs.read(path.lower())
    return Spr(data)


@lru_cache(maxsize=256)
def frame(path, index):
    spr = sprite(path)
    pixels, ox, oy = spr.frame(index)
    return Image.fromarray(pixels), ox, oy


def clipped(canvas, img, x, y):
    left = max(0, -x)
    top = max(0, -y)
    right = min(img.width, canvas.width - x)
    bottom = min(img.height, canvas.height - y)
    if left < right and top < bottom:
        canvas.alpha_composite(img.crop((left, top, right, bottom)), (x + left, y + top))


def build(mid, source, out):
    if mid not in MAPS:
        raise ValueError(f"Unsupported city {mid}")
    with (source / "index-entry.json").open(encoding="utf-8") as f:
        meta = json.load(f)["client"]
    x0, y0, x1, y1 = meta["rect"]
    cols, rows = x1 - x0 + 1, y1 - y0 + 1
    origin_x, origin_y = x0 * REGION, y0 * REGION
    path = "\\maps\\" + meta["path"] + "\\"
    (out / "o").mkdir(parents=True, exist_ok=True)

    regions = {}
    covers = {}
    objects = {}
    for ry in range(y0, y1 + 1):
        for rx in range(x0, x1 + 1):
            name = path + f"v_{ry:03}\\{rx:03}_region_c.dat"
            if not gamefs.exists(name):
                continue
            data = gamefs.read(name)
            nodes, decals = ground(section(data, 4))
            regions[(rx - x0, ry - y0)] = nodes
            for obj in decals:
                covers.setdefault(obj, None)
            for obj in buildings(section(data, 5)):
                objects.setdefault(obj, None)

    missing = set()
    def load(path, index):
        try:
            return frame(path, index)
        except (KeyError, IndexError):
            missing.add((path, index))
            return None

    # The PC sorts ground overlays by order, layer, then world Y.
    buckets = {}
    for _, _, x, y, path, index in sorted(covers, key=lambda o: (o[0], o[1], o[3])):
        fr = load(path, index)
        if fr is None:
            continue
        img, _, _ = fr
        x, y = x - origin_x, y // 2 - origin_y
        for ty in range(y // CHUNK, (y + img.height - 1) // CHUNK + 1):
            for tx in range(x // CHUNK, (x + img.width - 1) // CHUNK + 1):
                buckets.setdefault((tx, ty), []).append((x, y, path, index))

    mini = Image.new("RGB", (cols * 32, rows * 32), BG[:3])
    count = 0
    for ty in range(math.ceil(rows / 2)):
        for tx in range(math.ceil(cols / 2)):
            cells = [(x, y) for y in range(ty * 2, ty * 2 + 2)
                     for x in range(tx * 2, tx * 2 + 2) if (x, y) in regions]
            if not cells and (tx, ty) not in buckets:
                continue
            canvas = Image.new("RGBA", (CHUNK, CHUNK), BG)
            for rx, ry in cells:
                ox, oy = rx % 2 * REGION, ry % 2 * REGION
                for x, y, path, index in regions[(rx, ry)]:
                    fr = load(path, index)
                    if fr is not None:
                        img, dx, dy = fr
                        clipped(canvas, img, ox + x + dx, oy + y + dy)
            for x, y, path, index in buckets.get((tx, ty), []):
                img, _, _ = frame(path, index)
                clipped(canvas, img, x - tx * CHUNK, y - ty * CHUNK)
            tile = canvas.convert("RGB").resize((TILE, TILE), Image.Resampling.LANCZOS)
            tile.save(out / f"{tx}_{ty}.webp", quality=72, method=4)
            mini.paste(tile.resize((64, 64), Image.Resampling.BILINEAR), (tx * 64, ty * 64))
            count += 1
    mini.save(out / "mini.webp", quality=80, method=4)

    imgs, instances, indices = [], [], {}
    for path, index, speed, props, start, anchor, end in objects:
        fr = load(path, index)
        if fr is None:
            continue
        img, dx, dy = fr
        x, y, z = start
        ax, ay, az = anchor
        if speed:
            spr = sprite(path)
            x, y, z = ax - spr.cx + dx, ay, az
            dy -= spr.cy
        else:
            dy = 0
        left = (x - origin_x) * SCALE
        top = (y / 2 - z * COS30 - origin_y + dy) * SCALE
        key = (path, index)
        if key not in indices:
            width, height = max(1, round(img.width * SCALE)), max(1, round(img.height * SCALE))
            i = len(imgs)
            name = f"o/{i}.png"
            img.resize((width, height), Image.Resampling.LANCZOS).save(out / name)
            indices[key] = i
            imgs.append([name, width, height])
        i = indices[key]
        pos = [left, top, (ax - origin_x) * SCALE, (ay / 2 - origin_y) * SCALE]
        if props & 0x300 and end != (0, 0):
            bx, by = end
            pos.extend([(bx - origin_x) * SCALE, (by / 2 - origin_y) * SCALE])
        instances.append([i, *(round(n, 1) for n in pos)])
    with (out / "objects.json").open("w", encoding="utf-8") as f:
        json.dump({"imgs": imgs, "objs": instances}, f, separators=(",", ":"))
    print(f"{mid}: {len(regions)} regions, {count} tiles, {len(covers)} ground overlays, "
          f"{len(instances)} built-in objects, {len(missing)} missing sprite frames")
    for entry in sorted(missing)[:10]:
        print("missing:", entry)


if __name__ == "__main__":
    build(int(sys.argv[1]), Path(sys.argv[2]), Path(sys.argv[3]))
