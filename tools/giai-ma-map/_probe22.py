import sys, os, json, base64, struct
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from pak import Pak, fid

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
meta = json.load(open(os.path.join(ROOT, "assets", "web", "map", "full", "index.json"), encoding="utf-8"))
CP = Pak(r"E:\ALL JX\NEWEST\Client_VLTK\data\maps.pak")
SP = Pak(r"E:\ALL JX\NEWEST\server clone\server1\pak\maps.pak")

MAP = {53: r"\maps\两湖区\巴陵县", 37: r"\maps\中原北区\汴京\汴京"}


def grid_of(pak, nm):
    try:
        b = pak.read(nm)
    except KeyError:
        return None
    n, = struct.unpack("<I", b[:4])
    secs = [struct.unpack("<II", b[4 + i * 8:12 + i * 8]) for i in range(n)]
    o0, l0 = secs[0]
    if l0 < 2048:
        return np.zeros((32, 16), bool)
    return np.array(struct.unpack("<512I", b[52 + o0:52 + o0 + 2048]), np.uint32).reshape(16, 32).T != 0


for mid, path in MAP.items():
    j = meta["jmo"]["c%d" % mid]
    gw, gh = j["gw"], j["gh"]
    x0, y0, x1, y1 = meta["maps"]["c%d" % mid]["client"]["rect"]
    B = np.unpackbits(np.frombuffer(base64.b64decode(j["obs"]), np.uint8))[: gw * gh].reshape(gh, gw).astype(bool)
    res = {"client": 0, "server": 0, "hoặc": 0, "và": 0}
    tot = 0
    co_s = 0
    for ry in range(y0, y1 + 1):
        for rx in range(x0, x1 + 1):
            blk = B[(ry - y0) * 32:(ry - y0 + 1) * 32, (rx - x0) * 16:(rx - x0 + 1) * 16]
            gc = grid_of(CP, "%s\\v_%03d\\%03d_region_c.dat" % (path, ry, rx))
            gs = grid_of(SP, "%s\\v_%03d\\%03d_region_s.dat" % (path, ry, rx))
            if gc is None and gs is None:
                tot += 512
                for k in res:
                    res[k] += int(blk.sum())
                continue
            if gc is None:
                gc = np.ones((32, 16), bool)   # vùng không có ở client -> coi chặn
            if gs is None:
                gs = np.ones((32, 16), bool)
            else:
                co_s += 1
            pc, ps = gc, gs
            for k, p in (("client", pc), ("server", ps), ("hoặc", pc | ps), ("và", pc & ps)):
                res[k] += int((p == blk).sum())
            tot += 512
    print("c%-3d (vùng server %d) | " % (mid, co_s) + " | ".join(
        "%s %.2f%%" % (k, 100.0 * v / tot) for k, v in res.items()))
