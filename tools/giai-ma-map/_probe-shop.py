"""Đọc settings/shop của server PC để trả lời: Kỳ Trân Các có HAI mức giá (giá gốc ≠ giá thực) không?
M8: nếu PC không có thì KHÔNG thêm trường `goc` (không bịa giá).
"""
import os, glob, sys
SRV = r"E:\ALL JX\NEWEST\server clone\server1\settings\shop"
print("thư mục:", SRV, "| tồn tại:", os.path.isdir(SRV))
if not os.path.isdir(SRV):
    sys.exit(0)
for p in sorted(glob.glob(os.path.join(SRV, "*"))):
    b = open(p, "rb").read()
    print("\n=== %s (%d byte) ===" % (os.path.basename(p), len(b)))
    print(b[:800].decode("gbk", "replace"))
