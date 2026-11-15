import sys, os, json, base64, struct
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import gamefs

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
meta = json.load(open(os.path.join(ROOT, "assets", "web", "map", "full", "index.json"), encoding="utf-8"))


def doc(path, x0, y0, x1, y1):
    """trả list (rx,ry, mảng bool 32x16 [hàng, cột]) — cột = lx, hàng = ly"""
    out = []
    for ry in range(y0, y1 + 1):
        for rx in range(x0, x1 + 1):
            nm = "%s\\v_%03d\\%03d_region_c.dat" % (path, ry, rx)
            if not gamefs.exists(nm):
                continue
            b = gamefs.read(nm)
            secs = [struct.unpack("<II", b[4 + i * 8:12 + i * 8]) for i in range(struct.unpack("<I", b[:4])[0])]
            o0, l0 = secs[0]
            g = struct.unpack("<512I", b[52 + o0:52 + o0 + 2048]) if l0 >= 2048 else (0,) * 512
            out.append((rx, ry, np.array(g, np.uint32).reshape(16, 32).T != 0))
    return out


def thu(mid, path):
    j = meta["jmo"]["c%d" % mid]
    gw, gh = j["gw"], j["gh"]
    x0, y0, x1, y1 = meta["maps"]["c%d" % mid]["client"]["rect"]
    B = np.unpackbits(np.frombuffer(base64.b64decode(j["obs"]), np.uint8))[: gw * gh].reshape(gh, gw).astype(bool)
    regs = doc(path, x0, y0, x1, y1)
    best = None
    for dy in range(-2, 3):
        for dx in range(-2, 3):
            for T in (False, True):
                P = np.ones((gh, gw), bool)
                for (rx, ry, m) in regs:
                    if T:
                        m2 = m.T.reshape(32, 16)  # đổi cách hiểu 32 cột x 16 hàng
                    else:
                        m2 = m
                    cy, cx = (ry - y0) * 32 + dy, (rx - x0) * 16 + dx
                    h, w = m2.shape
                    if cy < 0 or cx < 0 or cy + h > gh or cx + w > gw:
                        continue
                    P[cy:cy + h, cx:cx + w] = m2
                acc = 100.0 * float((P == B).sum()) / B.size
                if best is None or acc > best[0]:
                    best = (acc, dx, dy, T)
    print("c%-3d tốt nhất: %.2f%% với dx=%d dy=%d transposed=%s | chặn jmo %d" % (mid, best[0], best[1], best[2], best[3], int(B.sum())))
    return best


if __name__ == "__main__":
    thu(53, r"\maps\两湖区\巴陵县")
