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


def grid_secc(b):
    n, = struct.unpack("<I", b[:4])
    secs = [struct.unpack("<II", b[4 + i * 8:12 + i * 8]) for i in range(n)]
    o0, l0 = secs[0]
    return np.array(struct.unpack("<512I", b[52 + o0:52 + o0 + 2048]) if l0 >= 2048 else (0,) * 512,
                    np.uint32).reshape(16, 32).T != 0


du = []
for ry in range(y0, y1 + 1):
    for rx in range(x0, x1 + 1):
        nm = "%s\\v_%03d\\%03d_region_c.dat" % (path, ry, rx)
        blk = B[(ry - y0) * 32:(ry - y0 + 1) * 32, (rx - x0) * 16:(rx - x0 + 1) * 16].astype(bool)
        if not gamefs.exists(nm):
            du.append((rx, ry, None, [], blk))
            continue
        b = gamefs.read(nm)
        du.append((rx, ry, grid_secc(b), region_c.parse(b)["objs"], blk))

types = {}
for (rx, ry, g, objs, blk) in du:
    for o in objs:
        types.setdefault(o["type"], 0)
        types[o["type"]] += 1
print("loại vật thể (số lượng):", sorted(types.items(), key=lambda kv: -kv[1])[:12])


def thu(dung, loai_bo, he_so, toi_da):
    ok = tot = 0
    them = 0
    for (rx, ry, g, objs, blk) in du:
        if g is None:
            ok += int(blk.sum()); tot += 512
            continue
        pred = g.copy()
        if dung:
            for o in objs:
                if o["type"] in loai_bo:
                    continue
                pts = [p for p in o["pts"] if p != (0, 0, 0)]
                if not pts:
                    continue
                ax, ay = pts[0][0], pts[0][1]
                cx = ax / 32.0 - rx * 16          # ô trong VÙNG
                cy = ay / 32.0 - ry * 32
                wpx = (o["w"] or 0) * 0.75
                if wpx <= 0:
                    continue
                hw = max(0.5, wpx * he_so / 2 / 24)   # nửa rộng (24 px/ô theo x)
                hd = max(0.5, wpx * he_so / 2 / 12)   # nửa sâu (12 px/ô theo y)
                c0, c1 = int(np.floor(cx - hw)), int(np.ceil(cx + hw))
                r0, r1 = int(np.floor(cy - hd)), int(np.ceil(cy + hd))
                if (c1 - c0) * (r1 - r0) > toi_da:
                    continue
                c0, r0 = max(0, c0), max(0, r0)
                c1, r1 = min(16, c1), min(32, r1)
                if c1 > c0 and r1 > r0:
                    truoc = int(pred[r0:r1, c0:c1].sum())
                    pred[r0:r1, c0:c1] = True
                    them += int(pred[r0:r1, c0:c1].sum()) - truoc
        ok += int((pred == blk).sum()); tot += 512
    return 100.0 * ok / tot, them


print("\nlưới một mình: %.2f%%" % thu(False, set(), 1.0, 0)[0])
for bo in (set(), {6}, {6, 107}):
    for hs in (0.35, 0.5, 0.7, 1.0):
        acc, them = thu(True, bo, hs, 400)
        print("  bỏ loại %-10s hệ số %.2f -> %.2f%% (thêm %d ô)" % (sorted(bo), hs, acc, them))
