import sys, os, json, base64, struct
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from PIL import Image
import gamefs

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
meta = json.load(open(os.path.join(ROOT, "assets", "web", "map", "full", "index.json"), encoding="utf-8"))
path, key = r"\maps\两湖区\巴陵县", "c53"
j = meta["jmo"][key]
gw, gh = j["gw"], j["gh"]
x0, y0, x1, y1 = meta["maps"][key]["client"]["rect"]
B = np.unpackbits(np.frombuffer(base64.b64decode(j["obs"]), np.uint8))[: gw * gh].reshape(gh, gw).astype(bool)

P = np.ones((gh, gw), bool)
for ry in range(y0, y1 + 1):
    for rx in range(x0, x1 + 1):
        nm = "%s\\v_%03d\\%03d_region_c.dat" % (path, ry, rx)
        if not gamefs.exists(nm):
            continue
        b = gamefs.read(nm)
        n, = struct.unpack("<I", b[:4])
        secs = [struct.unpack("<II", b[4 + i * 8:12 + i * 8]) for i in range(n)]
        o0, l0 = secs[0]
        g = struct.unpack("<512I", b[52 + o0:52 + o0 + 2048]) if l0 >= 2048 else (0,) * 512
        P[(ry - y0) * 32:(ry - y0 + 1) * 32, (rx - x0) * 16:(rx - x0 + 1) * 16] = \
            np.array(g, np.uint32).reshape(16, 32).T != 0

img = np.zeros((gh, gw, 3), np.uint8)
img[~P & ~B] = (245, 245, 245)
img[P & B] = (70, 70, 70)
img[B & ~P] = (230, 30, 30)    # bản cũ chặn, lưới trống  -> THIẾU (nhà?)
img[P & ~B] = (30, 200, 60)    # lưới chặn, bản cũ trống  -> THỪA
out = os.path.join(ROOT, "_giai-ma-map", "kiem", "jmo-c53-diff.png")
os.makedirs(os.path.dirname(out), exist_ok=True)
Image.fromarray(img).save(out)
print("thiếu (đỏ):", int((B & ~P).sum()), "| thừa (xanh):", int((P & ~B).sum()), "| ->", out)
# cắt 1 vùng thành thị để xem gần: lấy 200x200 ô quanh tâm khu an toàn
cx, cy = 278, 333
crop = img[max(0, cy - 90):cy + 90, max(0, cx - 120):cx + 120]
Image.fromarray(crop).resize((crop.shape[1] * 3, crop.shape[0] * 3), Image.NEAREST).save(
    os.path.join(ROOT, "_giai-ma-map", "kiem", "jmo-c53-diff-zoom.png"))
print("zoom -> _giai-ma-map/kiem/jmo-c53-diff-zoom.png")
