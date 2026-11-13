#!/usr/bin/env python3
"""Phân tích: giá trị ô lưới trong *_region_c.dat nghĩa là gì, so với jmo đã có của web (đáp án đúng).

Mục đích (M1 của docs/KE-HOACH-THUC-THI-VLTK.md): TRƯỚC khi viết tool sinh jmo, phải đo xem
lưới 512 ô của client có tương quan thế nào với `jmo.obs` (bit 1 = CHẶN) của bản đồ c53/c37 đã dựng.

Cách đọc đã kiểm (dung-ban-do-tam.py): mỗi vùng 512x1024 điểm logic = 16 cột x 32 hàng ô
  index = col*32 + row          (col 0..15 trái->phải, row 0..31 trên->dưới)
  jmo:  ô (lx, ly) = (col, row), lx 0..15, ly 0..31   -> khớp cw=24 (384/16), ch=12 (384/32)

Dùng:
  python phan-tich-jmo.py            # mặc định c53 (Ba Lăng) + c37 (Biện Kinh)
Ra: bảng giá-trị-ô -> tỉ lệ bị chặn trong jmo, độ khớp của các giả thuyết, và ảnh so sánh.
"""
import sys, os, json, base64, struct
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gamefs
import region_c

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
IDX = os.path.join(ROOT, "assets", "web", "map", "full", "index.json")

# map id -> (đường dẫn gốc trong pak, tên gọi)
MAPS = {
    53: (r"\maps\两湖区\巴陵县", "Ba Lăng c53"),
    37: (r"\maps\中原北区\汴京\汴京", "Biện Kinh c37"),
}


def doc_jmo(meta, key):
    j = meta["jmo"][key]
    b = base64.b64decode(j["obs"])
    n = j["gw"] * j["gh"]
    bit = lambda i: (b[i >> 3] >> (i & 7)) & 1
    return j, bit, b, n


def phan_tich(mid):
    meta = json.load(open(IDX, encoding="utf-8"))
    key = "c%d" % mid
    j, bit, _, n = doc_jmo(meta, key)
    m = meta["maps"][key]
    x0, y0, x1, y1 = m["client"]["rect"]
    path = MAPS[mid][0]
    gw, gh, cw, ch = j["gw"], j["gh"], j["cw"], j["ch"]

    # số ô mỗi vùng theo lưới jmo
    per_x, per_y = 384 // cw, 384 // ch
    print("\n=== %s === %s" % (MAPS[mid][1], key))
    print("jmo %dx%d ô, ô %dx%d px -> %d cột x %d hàng mỗi vùng 384x384" % (gw, gh, cw, ch, per_x, per_y))
    print("rect", (x0, y0, x1, y1), "vùng", (x1 - x0 + 1), "x", (y1 - y0 + 1))

    co = co_khop = 0          # đếm ô có dữ liệu vùng
    theo_gia_tri = {}         # value -> [chặn, tổng]
    vung_co = 0
    vung_thieu = 0
    o_ngoai = 0
    for ry in range(y0, y1 + 1):
        for rx in range(x0, x1 + 1):
            nm = "%s\\v_%03d\\%03d_region_c.dat" % (path, ry, rx)
            if not gamefs.exists(nm):
                vung_thieu += 1
                continue
            vung_co += 1
            r = region_c.parse(gamefs.read(nm))
            g = r["grid"]
            for ly in range(per_y):
                for lx in range(per_x):
                    if per_y == 32 and per_x == 16:
                        val = g[lx * 32 + (31 - ly)]
                    else:
                        val = g[ly * per_x + lx]
                    cx = (rx - x0) * per_x + lx
                    cy = (ry - y0) * per_y + ly
                    if cx >= gw or cy >= gh:
                        o_ngoai += 1
                        continue
                    blk = bit(cy * gw + cx)
                    co += 1
                    if val != 0:
                        co_khop += 1 if blk else 0
                    t = theo_gia_tri.setdefault(val, [0, 0])
                    t[0] += blk
                    t[1] += 1
    print("vùng có dữ liệu", vung_co, "/ thiếu", vung_thieu, "| ô so được", co, "| ô ngoài khung", o_ngoai)

    nblocked = sum(t[0] for t in theo_gia_tri.values())
    print("ô bị chặn trong vùng so được: %d (%.1f%%)" % (nblocked, 100.0 * nblocked / max(1, co)))

    # các giả thuyết
    def acc(pred):
        hit = sum(1 for v, t in theo_gia_tri.items() for _ in range(0))
        # tính lại đúng: dùng bảng value -> [chặn, tổng]
        tot = sum(t[1] for t in theo_gia_tri.values())
        ok = 0
        for v, (b, t) in theo_gia_tri.items():
            if pred(v) == bool(b * 2 > t):  # dự đoán chặn/không so với đa số
                ok += t
        return 100.0 * ok / max(1, tot)

    print("\n-- tỉ lệ bị chặn theo giá trị ô (chỉ giá trị xuất hiện >= 200 ô) --")
    rows = sorted(theo_gia_tri.items(), key=lambda kv: -kv[1][1])
    for v, (b, t) in rows[:24]:
        if t < 200:
            continue
        print("  value 0x%02x (%6d ô): chặn %5.1f%%" % (v, t, 100.0 * b / t))

    # độ khớp tổng của "value != 0 -> chặn"
    pred_no = sum(t[1] for v, (b, t) in theo_gia_tri.items() if v != 0)
    pred_yes = sum(t[1] for v, (b, t) in theo_gia_tri.items() if v == 0)
    hit = pred_no - 0
    # đếm chính xác
    ok = 0
    for v, (b, t) in theo_gia_tri.items():
        ok += b if v != 0 else (t - b)
    print("\nGiả thuyết A  value != 0  -> CHẶN : khớp %.2f%%" % (100.0 * ok / max(1, co)))
    okB = co - ok
    print("Giả thuyết B  value == 0  -> CHẶN : khớp %.2f%%" % (100.0 * okB / max(1, co)))
    base = max(nblocked, co - nblocked) * 100.0 / max(1, co)
    print("Mức nền (đoán 'toàn chặn' hoặc 'toàn trống'): %.2f%%" % base)

    # ảnh so sánh: đỏ = jmo chặn mà lưới trống, xanh = lưới chặn mà jmo trống
    try:
        from PIL import Image
        import numpy as np
        W, H = gw, gh
        a = np.zeros((H, W, 3), np.uint8)
        for ry in range(y0, y1 + 1):
            for rx in range(x0, x1 + 1):
                nm = "%s\\v_%03d\\%03d_region_c.dat" % (path, ry, rx)
                if not gamefs.exists(nm):
                    continue
                g = region_c.parse(gamefs.read(nm))["grid"]
                for ly in range(per_y):
                    for lx in range(per_x):
                        val = g[lx * 32 + (31 - ly)]
                        cx = (rx - x0) * per_x + lx
                        cy = (ry - y0) * per_y + ly
                        if cx >= gw or cy >= gh:
                            continue
                        blk = bit(cy * gw + cx)
                        if val != 0 and blk:
                            a[cy, cx] = (60, 60, 60)
                        elif val != 0 and not blk:
                            a[cy, cx] = (40, 220, 40)
                        elif val == 0 and blk:
                            a[cy, cx] = (220, 40, 40)
                        else:
                            a[cy, cx] = (245, 245, 245)
        out = os.path.join(ROOT, "_giai-ma-map", "kiem")
        os.makedirs(out, exist_ok=True)
        f = os.path.join(out, "jmo-%s.png" % key)
        Image.fromarray(a).save(f)
        print("ảnh so sánh:", f, "(đỏ: jmo chặn/lưới trống; xanh: lưới chặn/jmo trống; xám: cả hai chặn)")
    except Exception as e:
        print("không vẽ được ảnh:", e)


if __name__ == "__main__":
    for mid in (53, 37):
        phan_tich(mid)
