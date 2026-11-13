#!/usr/bin/env python3
"""Lấp ô ảnh còn thiếu của bản đồ dựng từ client bằng ô nền tối (tránh 404 mỗi lần cuộn tới vùng trống).
Ô thiếu = ngoài khung bản đồ (vùng không có tệp region_c). Ảnh 768x768 đúng cỡ ô để drawBg vẽ liền mạch.
Dùng: python lap-o-trong.py <id> [màu hex]      vd: python lap-o-trong.py 78 12181a
"""
import sys, os, json
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
IDX = os.path.join(ROOT, "assets", "web", "map", "full", "index.json")

def lap(mid, mau="#14181a"):
    idx = json.load(open(IDX, encoding="utf-8"))
    m = idx["maps"]["c%d" % mid]
    T = m["tiles"]
    d = os.path.join(ROOT, "assets", "web", "map", "full", str(mid))
    size = T.get("size", 768)
    im = Image.new("RGB", (size, size), tuple(int(mau[i:i + 2], 16) for i in (1, 3, 5)))
    thieu = []
    for ty in range(T["ny"]):
        for tx in range(T["nx"]):
            f = os.path.join(d, "%d_%d.webp" % (tx, ty))
            if not os.path.exists(f):
                im.save(f, "WEBP", quality=70, method=4)
                thieu.append("%d_%d" % (tx, ty))
    print("map %d: lấp %d ô trống / tổng %d" % (mid, len(thieu), T["nx"] * T["ny"]))
    return len(thieu)

if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    for i in range(1, len(sys.argv)):
        a = sys.argv[i]
        if a.startswith("#"):
            continue
        lap(int(a), sys.argv[2] if len(sys.argv) > 2 and sys.argv[2].startswith("#") else "#14181a")
