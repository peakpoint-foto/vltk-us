import sys, os, json, base64, struct
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import gamefs
from collections import Counter

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
meta = json.load(open(os.path.join(ROOT, "assets", "web", "map", "full", "index.json"), encoding="utf-8"))
path, key = r"\maps\两湖区\巴陵县", "c53"
j = meta["jmo"][key]
gw, gh = j["gw"], j["gh"]
x0, y0, x1, y1 = meta["maps"][key]["client"]["rect"]
B = np.unpackbits(np.frombuffer(base64.b64decode(j["obs"]), np.uint8))[: gw * gh].reshape(gh, gw).astype(bool)

V = np.zeros((gh, gw), np.uint32)
for ry in range(y0, y1 + 1):
    for rx in range(x0, x1 + 1):
        nm = "%s\\v_%03d\\%03d_region_c.dat" % (path, ry, rx)
        if not gamefs.exists(nm):
            V[(ry - y0) * 32:(ry - y0 + 1) * 32, (rx - x0) * 16:(rx - x0 + 1) * 16] = 0xFFFF
            continue
        b = gamefs.read(nm)
        n, = struct.unpack("<I", b[:4])
        secs = [struct.unpack("<II", b[4 + i * 8:12 + i * 8]) for i in range(n)]
        o0, l0 = secs[0]
        g = struct.unpack("<512I", b[52 + o0:52 + o0 + 2048]) if l0 >= 2048 else (0,) * 512
        V[(ry - y0) * 32:(ry - y0 + 1) * 32, (rx - x0) * 16:(rx - x0 + 1) * 16] = \
            np.array(g, np.uint32).reshape(16, 32).T

nuoc = V == 0x14
# khoảng cách (số ô, 8 hướng) tới ô nước gần nhất
D = np.full((gh, gw), 99, np.int16)
D[nuoc] = 0
for _ in range(6):
    d2 = D.copy()
    d2[1:, :] = np.minimum(d2[1:, :], D[:-1, :] + 1)
    d2[:-1, :] = np.minimum(d2[:-1, :], D[1:, :] + 1)
    d2[:, 1:] = np.minimum(d2[:, 1:], D[:, :-1] + 1)
    d2[:, :-1] = np.minimum(d2[:, :-1], D[:, 1:] + 1)
    D = np.minimum(D, d2)

for ten, m in (("ô TRỐNG (value 0) bị chặn", (V == 0) & B), ("ô TRỐNG đi được", (V == 0) & ~B)):
    c = Counter(D[m].tolist())
    tong = max(1, int(m.sum()))
    print("%-26s tổng %6d | theo khoảng cách tới nước: %s" % (
        ten, tong, {k: "%.1f%%" % (100.0 * v / tong) for k, v in sorted(c.items())[:6]}))

# giá trị 0x11/0x41... bị chặn có gần nước hơn giá trị đó đi được?
for val in (0x11, 0x41, 0x31, 0x21, 0x51, 0x12):
    m1 = (V == val) & B
    m0 = (V == val) & ~B
    if m1.sum() and m0.sum():
        print("  value 0x%02x: chặn %5d (D trung bình %.2f) | trống %5d (D trung bình %.2f)" % (
            val, m1.sum(), D[m1].mean(), m0.sum(), D[m0].mean()))
