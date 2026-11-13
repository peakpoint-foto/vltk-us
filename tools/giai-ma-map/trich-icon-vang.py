#!/usr/bin/env python3
"""Trích icon trang bị vàng còn thiếu: đọc spr từ client (gamefs), khung 0 -> PNG vào assets/web/icon/<đường dẫn>.png
Dùng: python3 trich-icon-vang.py   (sau khi chạy tools/chuan-hoa/do-vang.mjs --sinh; chạy lại do-vang.mjs --sinh để nối icon)"""
import sys, os, json
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import gamefs
from spr import Spr
from PIL import Image
WEB = os.path.abspath(os.path.join(HERE, "..", ".."))
d = json.load(open(os.path.join(WEB, "assets/data/do-vang.json"), encoding="utf-8"))
mat = {}
for k, m in d["items"].items():
    if not m.get("ic") and m.get("spr"): mat[m["spr"]] = 1
ok = 0; loi = []
for p in mat:
    out = os.path.join(WEB, "assets/web/icon", p.replace("\\", "/").lstrip("/").replace("spr/", "", 1).rsplit(".", 1)[0] + ".png")
    try:
        s = Spr(gamefs.read(p)); im, ox, oy = s.frame(0)
        os.makedirs(os.path.dirname(out), exist_ok=True)
        Image.fromarray(im).save(out); ok += 1
    except Exception as e:
        loi.append((p, str(e)[:60]))
print("icon trích:", ok, "lỗi:", len(loi), loi[:5])
