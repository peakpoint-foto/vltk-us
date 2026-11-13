import sys, os, json, base64, struct
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import gamefs

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
meta = json.load(open(os.path.join(ROOT, "assets", "web", "map", "full", "index.json"), encoding="utf-8"))
MAP = {53: (r"\maps\两湖区\巴陵县", "c53"), 37: (r"\maps\中原北区\汴京\汴京", "c37")}
mid = 53
path, key = MAP[mid]
j = meta["jmo"][key]
gw, gh = j["gw"], j["gh"]
x0, y0, x1, y1 = meta["maps"][key]["client"]["rect"]
B = np.unpackbits(np.frombuffer(base64.b64decode(j["obs"]), np.uint8))[: gw * gh].reshape(gh, gw)

def vung(rx, ry):
    nm = "%s\\v_%03d\\%03d_region_c.dat" % (path, ry, rx)
    if not gamefs.exists(nm):
        return None, None
    b = gamefs.read(nm)
    n, = struct.unpack("<I", b[:4])
    secs = [struct.unpack("<II", b[4 + i * 8:12 + i * 8]) for i in range(n)]
    o0, l0 = secs[0]
    if l0 < 2048:
        return (0,) * 512, secs
    return struct.unpack("<512I", b[52 + o0:52 + o0 + 2048]), secs

xau = []
for ry in range(y0, y1 + 1):
    for rx in range(x0, x1 + 1):
        g, secs = vung(rx, ry)
        blk = B[(ry - y0) * 32:(ry - y0 + 1) * 32, (rx - x0) * 16:(rx - x0 + 1) * 16]
        if g is None:
            lech = int((blk == 0).sum())  # vùng thiếu: kỳ vọng chặn hết
            if lech:
                xau.append((rx, ry, "THIẾU", lech, secs))
            continue
        v = np.array(g, np.uint32).reshape(16, 32).T != 0
        lech = int((v != blk.astype(bool)).sum())
        if lech:
            xau.append((rx, ry, "LỆCH", lech, secs))
print("số vùng lệch:", len(xau), "/", (x1 - x0 + 1) * (y1 - y0 + 1))
for t in xau[:8]:
    print(t)
# in 1 vùng lệch: so 8x8 góc trên trái
if xau:
    rx, ry, loai, lech, secs = xau[0]
    g, secs = vung(rx, ry)
    blk = B[(ry - y0) * 32:(ry - y0 + 1) * 32, (rx - x0) * 16:(rx - x0 + 1) * 16]
    v = np.array(g, np.uint32).reshape(16, 32).T != 0
    print("\nvùng (%d,%d) loại %s lệch %d" % (rx, ry, loai, lech))
    print("  8 hàng đầu của jmo (1=chặn):")
    for r in range(8):
        print("   ", "".join(str(int(x)) for x in blk[r][:16]))
    print("  8 hàng đầu của lưới:")
    for r in range(8):
        print("   ", "".join(str(int(x)) for x in v[r][:16]))
EOF = None
