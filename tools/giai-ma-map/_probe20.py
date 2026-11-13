import sys, os, json, base64, struct
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import gamefs, region_c

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
S = 0.75
path = r"\maps\两湖区\巴陵县"
x0r, y0r = 82, 89

def grid_secc(b):
    n, = struct.unpack("<I", b[:4])
    secs = [struct.unpack("<II", b[4 + i * 8:12 + i * 8]) for i in range(n)]
    o0, l0 = secs[0]
    return struct.unpack("<512I", b[52 + o0:52 + o0 + 2048]) if l0 >= 2048 else (0,) * 512

J = json.load(open(os.path.join(ROOT, "assets", "web", "map", "full", "53", "objects.json"), encoding="utf-8"))
objs_json = J["objs"]

for (rx, ry) in [(90, 90), (95, 100)]:
    b = gamefs.read("%s\\v_%03d\\%03d_region_c.dat" % (path, ry, rx))
    r = region_c.parse(b)
    g = grid_secc(b)
    print("\nvùng (%d,%d): %d vật thể, lưới nonzero %d" % (rx, ry, len(r["objs"]), sum(1 for x in g if x)))
    for o in r["objs"][:4]:
        pts = [p for p in o["pts"] if p != (0, 0, 0)]
        if not pts:
            continue
        left = min(p[0] for p in pts)
        zmin = min(p[2] for p in pts)
        pz = [p for p in pts if p[2] == zmin][0]
        bottom = pz[1] / 2 - zmin * 0.866
        L = (left - x0r * 512) * S
        B = (bottom - y0r * 512) * S
        print("  type %d w,h %s  pts %s" % (o["type"], (o["w"], o["h"]), o["pts"][:2]))
        print("     -> ảnh L=%.1f B=%.1f  path %s" % (L, B, o["path"][-30:]))
        gan = sorted(objs_json, key=lambda e: (e[1] - L) ** 2 + (e[2] - B) ** 2)[:1]
        if gan:
            e = gan[0]
            print("     objects.json gần nhất: x=%s y=%s lệch (%.1f, %.1f)" % (e[1], e[2], e[1] - L, e[2] - B))
