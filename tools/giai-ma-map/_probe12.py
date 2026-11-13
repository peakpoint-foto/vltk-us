import sys, os, json, base64
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import gamefs

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
meta = json.load(open(os.path.join(ROOT, "assets", "web", "map", "full", "index.json"), encoding="utf-8"))
MAPS = {53: r"\maps\两湖区\巴陵县", 37: r"\maps\中原北区\汴京\汴京"}
for mid, path in MAPS.items():
    j = meta["jmo"]["c%d" % mid]
    gw, gh = j["gw"], j["gh"]
    B = np.unpackbits(np.frombuffer(base64.b64decode(j["obs"]), np.uint8))[: gw * gh].reshape(gh, gw)
    x0, y0, x1, y1 = meta["maps"]["c%d" % mid]["client"]["rect"]
    miss = has = 0
    bmiss = bhas = 0
    for ry in range(y0, y1 + 1):
        for rx in range(x0, x1 + 1):
            nm = "%s\\v_%03d\\%03d_region_c.dat" % (path, ry, rx)
            blk = B[(ry - y0) * 32:(ry - y0 + 1) * 32, (rx - x0) * 16:(rx - x0 + 1) * 16]
            if gamefs.exists(nm):
                has += 1
                bhas += int((blk == 1).sum())
            else:
                miss += 1
                bmiss += int((blk == 1).sum())
    print("c%d: vùng có %d (chặn %.1f%%), vùng thiếu %d (chặn %.1f%% trong ô jmo)" % (
        mid, has, 100.0 * bhas / (has * 512), miss, 100.0 * bmiss / max(1, miss * 512)))
