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

def grid_of(dirn, filen):
    nm = "%s\\v_%03d\\%03d_region_c.dat" % (path, dirn, filen)
    if not gamefs.exists(nm):
        return None
    b = gamefs.read(nm)
    secs = [struct.unpack("<II", b[4 + i * 8:12 + i * 8]) for i in range(struct.unpack("<I", b[:4])[0])]
    o0, l0 = secs[0]
    if l0 < 2048:
        return (0,) * 512
    return struct.unpack("<512I", b[52 + o0:52 + o0 + 2048])

def khop(g, rx, ry):
    if g is None:
        return 0
    v = np.array(g, np.uint32).reshape(16, 32).T != 0
    blk = B[(ry - y0) * 32:(ry - y0 + 1) * 32, (rx - x0) * 16:(rx - x0 + 1) * 16]
    return int((v == blk.astype(bool)).sum())

a = b_ = c = d = 0
for ry in range(y0, y1 + 1):
    for rx in range(x0, x1 + 1):
        k1 = khop(grid_of(ry, rx), rx, ry)      # v_<Y>\<X>  (đang dùng)
        k2 = khop(grid_of(rx, ry), rx, ry)      # v_<X>\<Y>  (đảo)
        a += k1; b_ += k2; c += 512; d += 512
print("theo v_<Y>\\<X>: %.2f%%   |  theo v_<X>\\<Y>: %.2f%%" % (100.0 * a / c, 100.0 * b_ / d))
# tổng theo K max của từng vùng
tot = 0
for ry in range(y0, y1 + 1):
    for rx in range(x0, x1 + 1):
        tot += max(khop(grid_of(ry, rx), rx, ry), khop(grid_of(rx, ry), rx, ry))
print("lấy max mỗi vùng: %.2f%%" % (100.0 * tot / c))
