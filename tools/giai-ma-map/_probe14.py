import sys, os, json, base64, struct
from collections import Counter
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

def grid(rx, ry):
    nm = "%s\\v_%03d\\%03d_region_c.dat" % (path, ry, rx)
    if not gamefs.exists(nm):
        return None
    b = gamefs.read(nm)
    n, = struct.unpack("<I", b[:4])
    secs = [struct.unpack("<II", b[4 + i * 8:12 + i * 8]) for i in range(n)]
    o0, l0 = secs[0]
    if l0 < 2048:
        return (0,) * 512
    return struct.unpack("<512I", b[52 + o0:52 + o0 + 2048])

conf = Counter()   # (value, blocked) -> số ô
vi_tri = []
for ry in range(y0, y1 + 1):
    for rx in range(x0, x1 + 1):
        g = grid(rx, ry)
        blk = B[(ry - y0) * 32:(ry - y0 + 1) * 32, (rx - x0) * 16:(rx - x0 + 1) * 16]
        if g is None:
            conf[("THIẾU", bool(blk.any()))] += 1
            continue
        v = np.array(g, np.uint32).reshape(16, 32).T
        for r in range(32):
            for c in range(16):
                val = int(v[r, c])
                b = bool(blk[r, c])
                conf[(val, b)] += 1
                if (val != 0) != b and len(vi_tri) < 12:
                    vi_tri.append((rx, ry, r, c, hex(val), b))

print("các cặp (giá trị, bị chặn) phổ biến:")
for k, n in conf.most_common(16):
    print("   ", k, n)
print("\nví dụ ô lệch (rx,ry,row,col,giá trị,jmo chặn):")
for t in vi_tri:
    print("   ", t)
