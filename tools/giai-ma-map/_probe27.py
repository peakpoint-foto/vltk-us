import sys, os, json, base64, struct
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import gamefs

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
meta = json.load(open(os.path.join(ROOT, "assets", "web", "map", "full", "index.json"), encoding="utf-8"))


def nap(mid, path):
    j = meta["jmo"]["c%d" % mid]
    gw, gh = j["gw"], j["gh"]
    x0, y0, x1, y1 = meta["maps"]["c%d" % mid]["client"]["rect"]
    B = np.unpackbits(np.frombuffer(base64.b64decode(j["obs"]), np.uint8))[: gw * gh].reshape(gh, gw).astype(bool)
    V = np.full((gh, gw), 0xFFFF, np.uint32)
    for ry in range(y0, y1 + 1):
        for rx in range(x0, x1 + 1):
            nm = "%s\\v_%03d\\%03d_region_c.dat" % (path, ry, rx)
            blk = (ry - y0) * 32, (rx - x0) * 16
            if not gamefs.exists(nm):
                continue
            b = gamefs.read(nm)
            n, = struct.unpack("<I", b[:4])
            secs = [struct.unpack("<II", b[4 + i * 8:12 + i * 8]) for i in range(n)]
            o0, l0 = secs[0]
            g = struct.unpack("<512I", b[52 + o0:52 + o0 + 2048]) if l0 >= 2048 else (0,) * 512
            V[blk[0]:blk[0] + 32, blk[1]:blk[1] + 16] = np.array(g, np.uint32).reshape(16, 32).T
    return B, V


def lan(V, seed_vals, cho_qua, so_buoc):
    """seed = ô chặn gốc; lan sang ô 'cho_qua' kề 8 hướng, tối đa so_buoc vòng"""
    blk = np.isin(V, list(seed_vals))
    for _ in range(so_buoc):
        d = blk.copy()
        d[1:, :] |= blk[:-1, :]
        d[:-1, :] |= blk[1:, :]
        d[:, 1:] |= blk[:, :-1]
        d[:, :-1] |= blk[:, 1:]
        d[1:, 1:] |= blk[:-1, :-1]
        d[1:, :-1] |= blk[:-1, 1:]
        d[:-1, 1:] |= blk[1:, :-1]
        d[:-1, :-1] |= blk[1:, 1:]
        moi = d & np.isin(V, list(cho_qua)) & ~blk
        if not moi.any():
            break
        blk = blk | moi
    return blk


for mid, path in ((53, r"\maps\两湖区\巴陵县"), (37, r"\maps\中原北区\汴京\汴京")):
    B, V = nap(mid, path)
    tong = B.size
    gia_tri = [int(v) for v in np.unique(V) if v != 0xFFFF]
    print("\nc%d: giá trị lưới %s" % (mid, [hex(v) for v in gia_tri][:16]))
    for so_buoc in (0, 1, 2, 3, 5):
        blk = lan(V, {0x14}, set(gia_tri) - {0}, so_buoc)
        acc = 100.0 * float((blk == B).sum()) / tong
        print("  seed 0x14, lan %d bước: %.2f%% (chặn %d / thật %d)" % (so_buoc, acc, int(blk.sum()), int(B.sum())))
    for so_buoc in (0, 1, 2, 3, 5):
        blk = lan(V, {0x14, 0x12}, set(gia_tri) - {0}, so_buoc)
        acc = 100.0 * float((blk == B).sum()) / tong
        print("  seed 0x14+0x12, lan %d bước: %.2f%% (chặn %d)" % (so_buoc, acc, int(blk.sum())))
