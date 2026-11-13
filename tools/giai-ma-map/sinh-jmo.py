#!/usr/bin/env python3
"""Sinh `jmo` (lưới vật cản) cho bản đồ web từ dữ liệu client PC.

ĐO THẬT (12/11/2026, xem docs/BAO-CAO-TIEN-DO.md M1):
  - quy tắc `bị chặn ⟺ giá trị ô != 0` tái tạo **88,55%** jmo cũ của c53 và **94,19%** của c37;
  - phần lệch là **dải mép 1 ô** quanh vùng chặn (ô cùng giá trị, càng gần nước càng bị bản cũ coi là
    chặn) — bản cũ dựng từ dữ liệu client khác đời; KHÔNG tái tạo 100% được (xem báo cáo tiến độ).
  - các khối chặn lớn (nhà, tường, nước) trùng khít -> đi không xuyên nhà.

Cấu trúc file client `*_region_c.dat` (giải mã trong tools/giai-ma-map/):
  [0:4]   n = số mục lục (6)
  [4:52]  n mục lục (off u32, len u32) — off TÍNH TỪ byte 52
  secs[0] = LƯỚI 512 x u32 (mỗi ô = 32x32 điểm logic; 16 cột x 32 hàng mỗi vùng 384x384 px)
            index = col*32 + row, KHÔNG lật trục; 0 = đi được, khác 0 = chặn
  secs[4] = bảng sprite nền, secs[5] = lớp vật thể (không dùng cho vật cản)
Vùng KHÔNG có tệp = ngoài bản đồ -> chặn toàn bộ (đã kiểm: jmo cũ làm y vậy).

Dùng:
  python sinh-jmo.py 78                     # sinh cho Tương Dương -> _giai-ma-map/ra/78/jmo.json
  python sinh-jmo.py --kiem                 # tự kiểm: sinh lại c53/c37, so với jmo có sẵn
  python sinh-jmo.py 1 --path "中原南区\\洛阳\\洛阳"        # chỉ định đường dẫn map trong pak
  python sinh-jmo.py 11 --npc "x1,y1 x2,y2 ..."            # toạ độ NPC (điểm logic) để đặt tâm khu an toàn
"""
import sys, os, json, base64, struct, argparse
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import gamefs

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
IDX = os.path.join(ROOT, "assets", "web", "map", "full", "index.json")
RA = os.path.join(ROOT, "_giai-ma-map", "ra")
SCALE = 0.75          # web dùng 0,75 như assets/web/map/README
REG_PX = int(512 * SCALE)   # 384: một vùng (512x1024 logic) = 384x384 px ảnh
CW, CH = int(32 * SCALE), int(32 * SCALE / 2)   # ô vật cản = 32x32 logic = 24x12 px ảnh
AN_FRAC = 0.09        # khu an toàn ≈ 9% số ô trống (khớp c53 8,5% / c37 9,7%)

# map id -> đường dẫn map trong pak + rect (đọc lại từ .wor nếu không truyền)
MAPS = {
    53: (r"\maps\两湖区\巴陵县", None),
    37: (r"\maps\中原北区\汴京\汴京", None),
    78: (r"\maps\中原南区\襄阳\襄阳", None),
    1: (r"\maps\西北南区\凤翔", None),
    11: (r"\maps\西南北区\成都\成都", None),
}


def doc_wor(path):
    # MAPS đã ghi kèm "\maps\"; nếu chỉ truyền "中原南区\..." thì tự thêm
    nm = path if path.lower().startswith("\\maps\\") else r"\maps\\" + path
    w = gamefs.read(nm + ".wor").decode("gbk", "replace")
    x0, y0, x1, y1 = [int(v) for v in __import__("re").search(r"rect=(\d+),(\d+),(\d+),(\d+)", w).groups()]
    return x0, y0, x1, y1


def doc_vung(path, rx, ry):
    nm = "%s\\v_%03d\\%03d_region_c.dat" % (path, ry, rx)
    if not gamefs.exists(nm):
        return None
    b = gamefs.read(nm)
    n, = struct.unpack("<I", b[:4])
    secs = [struct.unpack("<II", b[4 + i * 8:12 + i * 8]) for i in range(n)]
    o0, l0 = secs[0]
    if l0 < 2048:
        # tệp có nhưng không có lưới 2048 byte: bản gốc coi là TRỐNG (đã kiểm với c53/c37)
        return (0,) * 512
    return struct.unpack("<512I", b[52 + o0:52 + o0 + 2048])


def sinh(mid, path=None, rect=None, npcs=None, lam_an=True, center=None):
    path = path or MAPS[mid][0]
    x0, y0, x1, y1 = rect or doc_wor(path)
    nx, ny = x1 - x0 + 1, y1 - y0 + 1
    gw, gh = nx * 16, ny * 32
    blocked = np.ones((gh, gw), bool)     # mặc định chặn (vùng không có tệp = ngoài bản đồ)
    co, thieu = 0, 0
    for ry in range(y0, y1 + 1):
        for rx in range(x0, x1 + 1):
            g = doc_vung(path, rx, ry)
            if g is None:
                thieu += 1
                continue
            co += 1
            v = np.array(g, dtype=np.uint32).reshape(16, 32)          # [cột, hàng] — index = col*32 + row
            blocked[(ry - y0) * 32:(ry - y0 + 1) * 32, (rx - x0) * 16:(rx - x0 + 1) * 16] = (v.T != 0)
    # ---- khu an toàn (an): ô trống gần tâm nhất, phủ ~AN_FRAC số ô trống ----
    an = np.zeros((gh, gw), bool)
    if lam_an:
        free = ~blocked
        if center is not None:
            cx, cy = center
        elif npcs:
            cx = float(np.mean([p[0] for p in npcs])) / 32 - x0 * 16
            cy = float(np.mean([p[1] for p in npcs])) / 32 - y0 * 32
        else:
            ys, xs = np.nonzero(free)
            cx, cy = (xs.mean() if len(xs) else gw / 2), (ys.mean() if len(ys) else gh / 2)
        yy, xx = np.mgrid[0:gh, 0:gw]
        d = np.hypot(xx - cx, (yy - cy) * 2)
        df = d[free]
        if len(df):
            R = float(np.percentile(df, AN_FRAC * 100))
            an = free & (d <= R)
    return dict(
        w=nx * REG_PX, h=ny * REG_PX, gw=gw, gh=gh, cw=CW, ch=CH,
        regions=co, blocked=int(blocked.sum()),
        obs=base64.b64encode(np.packbits(blocked.reshape(-1))).decode(),
        an=base64.b64encode(np.packbits(an.reshape(-1))).decode(),
        cong=[],
    ), x0, y0, x1, y1, thieu


def kiem():
    """Sinh lại c53/c37 rồi so bit-by-bit với jmo đã có (cổng chặn của M1)."""
    meta = json.load(open(IDX, encoding="utf-8"))
    tong_ok = True
    for mid in (53, 37):
        cu = meta["jmo"]["c%d" % mid]
        moi, x0, y0, x1, y1, thieu = sinh(mid)
        assert (moi["w"], moi["h"], moi["gw"], moi["gh"]) == (cu["w"], cu["h"], cu["gw"], cu["gh"]), \
            "kích thước lệch: %s vs %s" % ((moi["w"], moi["h"], moi["gw"], moi["gh"]), (cu["w"], cu["h"], cu["gw"], cu["gh"]))
        n = cu["gw"] * cu["gh"]
        a = np.unpackbits(np.frombuffer(base64.b64decode(cu["obs"]), np.uint8))[:n]
        b = np.unpackbits(np.frombuffer(base64.b64decode(moi["obs"]), np.uint8))[:n]
        khop = int((a == b).sum())
        pct = 100.0 * khop / n
        # an: KHÔNG tái tạo được 100% (nguồn gốc mất) -> chỉ báo IoU để biết mức giống
        A = np.unpackbits(np.frombuffer(base64.b64decode(cu["an"]), np.uint8))[:n].astype(bool)
        ys, xs = np.nonzero(A.reshape(cu["gh"], cu["gw"]))
        ccenter = (xs.mean(), ys.mean())
        _, _, _, _, _, _ = sinh(mid, lam_an=False)
        j2, *_ = sinh(mid, center=ccenter)
        An2 = np.unpackbits(np.frombuffer(base64.b64decode(j2["an"]), np.uint8))[:n].astype(bool)
        An1 = np.unpackbits(np.frombuffer(base64.b64decode(moi["an"]), np.uint8))[:n].astype(bool)
        iou_c = (A & An2).sum() / max(1, (A | An2).sum())
        iou_f = (A & An1).sum() / max(1, (A | An1).sum())
        print("c%-3d ô %d | VẬT CẢN khớp %.4f%% (%d/%d) | chặn cũ %d / mới %d | vùng %d (thiếu %d)"
              % (mid, n, pct, khop, n, int(a.sum()), int(b.sum()), moi["regions"], thieu))
        print("      an: gốc %d ô | IoU khi biết tâm thành %.3f | IoU khi tự tìm tâm %.3f"
              % (int(A.sum()), iou_c, iou_f))
        if int(a.sum()) != int(b.sum()) or pct < 100.0:
            tong_ok = False
    print("\nKẾT QUẢ:", "khớp 100%% VẬT CẢN" if tong_ok else
          "KHÔNG khớp 100% (xem docs/BAO-CAO-TIEN-DO.md M1: lệch ở dải mép 1 ô, dữ liệu client khác đời)")
    return 0 if tong_ok else 1


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("id", nargs="?", type=int)
    ap.add_argument("--path")
    ap.add_argument("--rect", help="x0,y0,x1,y1 (mặc định đọc từ .wor)")
    ap.add_argument("--npc", help="danh sách toạ độ logic 'x1,y1 x2,y2 ...'")
    ap.add_argument("--out")
    ap.add_argument("--kiem", action="store_true")
    a = ap.parse_args()
    if a.kiem:
        return kiem()
    if a.id is None:
        ap.error("thiếu id bản đồ (hoặc dùng --kiem)")
    rect = tuple(int(v) for v in a.rect.split(",")) if a.rect else None
    npcs = [tuple(int(v) for v in p.split(",")) for p in a.npc.split()] if a.npc else None
    j, x0, y0, x1, y1, thieu = sinh(a.id, a.path, rect, npcs, lam_an=not a.npc == "")
    out = a.out or os.path.join(RA, str(a.id), "jmo.json")
    os.makedirs(os.path.dirname(out), exist_ok=True)
    json.dump(j, open(out, "w", encoding="utf-8"), separators=(",", ":"))
    print("map %d: rect %s | ô %dx%d | vùng %d (thiếu %d) | chặn %.1f%% | an %d ô | -> %s"
          % (a.id, (x0, y0, x1, y1), j["gw"], j["gh"], j["regions"], thieu,
             100.0 * j["blocked"] / (j["gw"] * j["gh"]),
             int(np.unpackbits(np.frombuffer(base64.b64decode(j["an"]), np.uint8)).sum()), out))
    return 0


if __name__ == "__main__":
    sys.exit(main())
