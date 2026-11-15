import sys, os, json, base64, struct
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import gamefs

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
meta = json.load(open(os.path.join(ROOT, "assets", "web", "map", "full", "index.json"), encoding="utf-8"))
path, key = r"\maps\两湖区\巴陵县", "c53"
j = meta["jmo"][key]
gw, gh = j["gw"], j["gh"]
x0, y0, x1, y1 = meta["maps"][key]["client"]["rect"]
B = np.unpackbits(np.frombuffer(base64.b64decode(j["obs"]), np.uint8))[: gw * gh].reshape(gh, gw).astype(bool)


def parse(nm):
    b = gamefs.read(nm)
    n, = struct.unpack("<I", b[:4])
    secs = [struct.unpack("<II", b[4 + i * 8:12 + i * 8]) for i in range(n)]
    o0, l0 = secs[0]
    grid = struct.unpack("<512I", b[52 + o0:52 + o0 + 2048]) if l0 >= 2048 else (0,) * 512
    objs = []
    if n > 5 and secs[5][1] > 0:
        oo, ol = secs[5]
        s = b[52 + oo:52 + oo + ol]
        p = 0
        while p + 60 < len(s):
            typ, = struct.unpack("<I", s[p:p + 4])
            pts = [struct.unpack("<3i", s[p + 4 + 12 * i:p + 16 + 12 * i]) for i in range(4)]
            w, h = struct.unpack("<2H", s[p + 52:p + 56])
            q = s.find(b"\x00", p + 56)
            if q < 0:
                break
            objs.append((typ, pts, w, h, s[p + 56:q]))
            p = q + 1
    return grid, objs


def poly_cells(pts, x0, y0):
    """trả (r0,r1,c0,c1, mask) theo toạ độ ô trong vùng, hoặc None"""
    P = [(p[0], p[1]) for p in pts if p != (0, 0, 0)]
    if len(P) < 3:
        return None
    xs = [p[0] / 32.0 - x0 * 16 for p in P]
    ys = [p[1] / 32.0 - y0 * 32 for p in P]
    c0, c1 = int(np.floor(min(xs))), int(np.ceil(max(xs)))
    r0, r1 = int(np.floor(min(ys))), int(np.ceil(max(ys)))
    c0, r0 = max(0, c0), max(0, r0)
    c1, r1 = min(16, c1), min(32, r1)
    if c1 <= c0 or r1 <= r0:
        return None
    m = np.zeros((r1 - r0, c1 - c0), bool)
    for r in range(r0, r1):
        for c in range(c0, c1):
            px, py = c + 0.5, r + 0.5
            inside = False
            k = len(xs)
            for i in range(k):
                x1_, y1_ = xs[i], ys[i]
                x2_, y2_ = xs[(i + 1) % k], ys[(i + 1) % k]
                if (y1_ > py) != (y2_ > py):
                    xx = x1_ + (py - y1_) * (x2_ - x1_) / (y2_ - y1_)
                    if px < xx:
                        inside = not inside
            m[r - r0, c - c0] = inside
    return r0, r1, c0, c1, m


for nhan, dung_obj, min_dien_tich in [("lưới", False, 0), ("lưới+vật thể", True, 0), ("lưới+vật thể(≥3 ô)", True, 3),
                                      ("lưới+vật thể(≥6 ô)", True, 6)]:
    ok = tot = 0
    for ry in range(y0, y1 + 1):
        for rx in range(x0, x1 + 1):
            nm = "%s\\v_%03d\\%03d_region_c.dat" % (path, ry, rx)
            blk = B[(ry - y0) * 32:(ry - y0 + 1) * 32, (rx - x0) * 16:(rx - x0 + 1) * 16]
            if not gamefs.exists(nm):
                ok += int((blk == 1).sum()); tot += 512
                continue
            grid, objs = parse(nm)
            v = (np.array(grid, np.uint32).reshape(16, 32).T != 0)
            pred = v.copy()
            if dung_obj:
                for (typ, pts, w, h, nmz) in objs:
                    pc = poly_cells(pts, x0 - 0, y0 - 0) if False else poly_cells(pts, x0, y0)
                    if not pc:
                        continue
                    r0, r1, c0, c1, m = pc
                    if min_dien_tich and m.sum() < min_dien_tich:
                        continue
                    pred[r0:r1, c0:c1] |= m
            ok += int((pred == blk.astype(bool)).sum()); tot += 512
    print("%-18s khớp %.2f%%  (chặn dự đoán %d)" % (nhan, 100.0 * ok / tot, 0))
