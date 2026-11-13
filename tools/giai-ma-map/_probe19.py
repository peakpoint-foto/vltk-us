import sys, os, json, base64, struct
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import gamefs, region_c

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
meta = json.load(open(os.path.join(ROOT, "assets", "web", "map", "full", "index.json"), encoding="utf-8"))
path, key = r"\maps\两湖区\巴陵县", "c53"
j = meta["jmo"][key]
gw, gh = j["gw"], j["gh"]
x0, y0, x1, y1 = meta["maps"][key]["client"]["rect"]
B = np.unpackbits(np.frombuffer(base64.b64decode(j["obs"]), np.uint8))[: gw * gh].reshape(gh, gw).astype(bool)


def vung(rx, ry):
    nm = "%s\\v_%03d\\%03d_region_c.dat" % (path, ry, rx)
    if not gamefs.exists(nm):
        return None, []
    b = gamefs.read(nm)
    r = region_c.parse(b)
    g = r["grid"]
    objs = r["objs"]
    return g, objs


def dem(rx, ry, g, objs, dung_obj, min_o):
    blk = B[(ry - y0) * 32:(ry - y0 + 1) * 32, (rx - x0) * 16:(rx - x0 + 1) * 16].astype(bool)
    v = np.array(g, np.uint32).reshape(16, 32).T != 0
    pred = v.copy()
    if dung_obj:
        for o in objs:
            pts = [p for p in o["pts"] if p != (0, 0, 0)]
            if len(pts) < 3:
                continue
            xs = [p[0] / 32.0 - x0 * 16 for p in pts]
            ys = [p[1] / 32.0 - y0 * 32 for p in pts]
            c0, c1 = int(np.floor(min(xs))), int(np.ceil(max(xs)))
            r0, r1 = int(np.floor(min(ys))), int(np.ceil(max(ys)))
            c0, r0 = max(0, c0), max(0, r0)
            c1, r1 = min(16, c1), min(32, r1)
            if c1 <= c0 or r1 <= r0:
                continue
            m = np.zeros((r1 - r0, c1 - c0), bool)
            for r in range(r0, r1):
                for c in range(c0, c1):
                    px, py = c + 0.5, r + 0.5
                    ins = False
                    k = len(xs)
                    for i in range(k):
                        ax, ay = xs[i], ys[i]
                        bx, by = xs[(i + 1) % k], ys[(i + 1) % k]
                        if (ay > py) != (by > py):
                            xx = ax + (py - ay) * (bx - ax) / (by - ay)
                            if px < xx:
                                ins = not ins
                    m[r - r0, c - c0] = ins
            if min_o and m.sum() < min_o:
                continue
            pred[r0:r1, c0:c1] |= m
    return int((pred == blk).sum()), 512, int(pred.sum()), int(blk.sum())


for nhan, use, mo in [("lưới", False, 0), ("+vật thể", True, 0), ("+vật thể ≥2 ô", True, 2), ("+vật thể ≥4 ô", True, 4)]:
    ok = tot = ps = bs = 0
    nrobj = 0
    for ry in range(y0, y1 + 1):
        for rx in range(x0, x1 + 1):
            g, objs = vung(rx, ry)
            if g is None:
                ok += int(B[(ry - y0) * 32:(ry - y0 + 1) * 32, (rx - x0) * 16:(rx - x0 + 1) * 16].sum())
                tot += 512
                continue
            nrobj += len(objs)
            a, t, p, b2 = dem(rx, ry, g, objs, use, mo)
            ok += a; tot += t; ps += p; bs += b2
    print("%-16s khớp %6.2f%% | ô chặn: dự đoán %6d / jmo %6d | vật thể đọc được %d"
          % (nhan, 100.0 * ok / tot, ps, bs, nrobj))
