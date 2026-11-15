#!/usr/bin/env python3
"""Đo quan hệ lưới *_region_c.dat <-> jmo web. Có so với MỨC NỀN (đoán toàn chặn / toàn trống).

Kiểm cả biến thể lật trục ở mức VÙNG (ry tăng xuống hay lên), vì chỉ cần sai chiều là mất hết tín hiệu.
"""
import sys, os, json, base64, struct
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gamefs

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
IDX = os.path.join(ROOT, "assets", "web", "map", "full", "index.json")
MAPS = {53: r"\maps\两湖区\巴陵县", 37: r"\maps\中原北区\汴京\汴京"}


def read_region(nm):
    b = gamefs.read(nm)
    n, = struct.unpack("<I", b[:4])
    secs = [struct.unpack("<II", b[4 + i * 8:12 + i * 8]) for i in range(n)]
    o0, l0 = secs[0]
    grid = struct.unpack("<512I", b[52 + o0:52 + o0 + l0]) if l0 >= 2048 else (0,) * 512
    return grid, secs


def jmo(mid):
    meta = json.load(open(IDX, encoding="utf-8"))
    j = meta["jmo"]["c%d" % mid]
    bits = base64.b64decode(j["obs"])
    gw = j["gw"]
    return j, (lambda cx, cy: (bits[(cy * gw + cx) >> 3] >> ((cy * gw + cx) & 7)) & 1)


def collect(mid):
    j, blk = jmo(mid)
    meta = json.load(open(IDX, encoding="utf-8"))
    x0, y0, x1, y1 = meta["maps"]["c%d" % mid]["client"]["rect"]
    gw, gh = j["gw"], j["gh"]
    path = MAPS[mid]
    out, thieu = [], 0
    for ry in range(y0, y1 + 1):
        for rx in range(x0, x1 + 1):
            nm = "%s\\v_%03d\\%03d_region_c.dat" % (path, ry, rx)
            if not gamefs.exists(nm):
                thieu += 1
                continue
            grid, secs = read_region(nm)
            out.append((rx - x0, ry - y0, grid, [blk((rx - x0) * 16 + lx, (ry - y0) * 32 + ly)
                                                for ly in range(32) for lx in range(16)]))
    return out, thieu


# giá trị ô: lấy theo (cột, hàng) trong vùng -> chỉ số mảng
IDXMAP = {
    "col*32+row":       lambda c, r: c * 32 + r,
    "col*32+(31-r)":    lambda c, r: c * 32 + (31 - r),
    "row*16+col":       lambda c, r: r * 16 + c,
    "(31-r)*16+col":    lambda c, r: (31 - r) * 16 + c,
    "row*16+(15-c)":    lambda c, r: r * 16 + (15 - c),
    "(31-r)*16+(15-c)": lambda c, r: (31 - r) * 16 + (15 - c),
}


def pairs_for(regs, idxf, flipx, flipy):
    out = []
    for (gx, gy, grid, blocked) in regs:
        for r in range(32):
            for c in range(16):
                v = grid[idxf(15 - c if flipx else c, 31 - r if flipy else r)]
                out.append((v, blocked[r * 16 + c]))
    return out


def score(pairs):
    per = {}
    for v, b in pairs:
        t = per.setdefault(v, [0, 0])
        t[0] += b
        t[1] += 1
    tot = sum(t for (b, t) in per.values())
    nb = sum(b for (b, t) in per.values())
    base = max(nb, tot - nb) * 100.0 / tot
    S = {v for v, (b, t) in per.items() if b * 2 > t}
    ok = sum(b if v in S else (t - b) for v, (b, t) in per.items())
    return 100.0 * ok / tot, base, S, per


if __name__ == "__main__":
    regs53, thieu53 = collect(53)
    print("c53: vùng %d, thiếu %d, ô %d, mức chặn %.1f%%" % (
        len(regs53), thieu53, len(regs53) * 512,
        100.0 * sum(sum(r[3]) for r in regs53) / (len(regs53) * 512)))
    best = None
    for name, idxf in IDXMAP.items():
        for fx in (0, 1):
            for fy in (0, 1):
                acc, base, S, per = score(pairs_for(regs53, idxf, fx, fy))
                tag = "%s fx=%d fy=%d" % (name, fx, fy)
                if best is None or acc - base > best[0] - best[1]:
                    best = (acc, base, tag, S, per)
                if acc - base > 8:
                    print("  %-30s khớp %6.2f%%  nền %5.2f%%  +%.2f" % (tag, acc, base, acc - base))
    acc, base, tag, S, per = best
    print("-> tốt nhất: %s | khớp %.2f%% (nền %.2f%%)" % (tag, acc, base))
    print("\ngiá trị phổ biến:")
    for v, (b, t) in sorted(per.items(), key=lambda kv: -kv[1][1])[:12]:
        print("  0x%02x %7d ô: chặn %5.1f%% %s" % (v, t, 100.0 * b / t, "CHẶN" if v in S else ""))

    cells37, thieu37 = collect(37)
    print("\nc37: vùng %d, thiếu %d" % (len(cells37), thieu37))
    idxf = IDXMAP[tag.split()[0]]
    fx = int(tag.split("fx=")[1][0]); fy = int(tag.split("fy=")[1][0])
    p37 = pairs_for(cells37, idxf, fx, fy)
    ok = sum((1 if v in S else 0) == b for v, b in p37)
    tot = len(p37)
    nb = sum(b for v, b in p37)
    print("  áp S từ c53: %.2f%% | nền %.2f%%" % (100.0 * ok / tot, 100.0 * max(nb, tot - nb) / tot))
