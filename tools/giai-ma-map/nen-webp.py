#!/usr/bin/env python3
"""Nén ô ảnh bản đồ (JPG) sang WebP q=72 để giảm dung lượng trước khi cài vào assets/.

Quyết định QA #9: 3 thành thêm ~82 MB JPG; nén WebP trước khi cài.
Dùng: python nen-webp.py <thư mục bản đồ> [chất lượng]     (chạy tại chỗ: xoá .jpg sau khi nén xong)
      python nen-webp.py _giai-ma-map/ra/78 72
"""
import sys, os, glob
from PIL import Image

def nen(thu_muc, q=72):
    jpgs = sorted(glob.glob(os.path.join(thu_muc, "*.jpg"))) + sorted(glob.glob(os.path.join(thu_muc, "mini.jpg")))
    jpgs = sorted(set(jpgs))
    truoc = sum(os.path.getsize(f) for f in jpgs)
    n = 0
    for f in jpgs:
        out = f[:-4] + ".webp"
        if os.path.exists(out) and os.path.getmtime(out) >= os.path.getmtime(f):
            continue
        im = Image.open(f).convert("RGB")
        im.save(out, "WEBP", quality=q, method=5)
        os.remove(f)
        n += 1
    sau = sum(os.path.getsize(f[:-4] + ".webp") for f in jpgs)
    print("%s: %d ảnh -> WebP q%d | %.1f MB -> %.1f MB (%.0f%%)" % (
        os.path.basename(thu_muc.rstrip("\\/")), n, q, truoc / 1048576, sau / 1048576,
        100.0 * sau / max(1, truoc)))
    return n

if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    nen(sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 72)
