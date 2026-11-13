"""M9 — kiểm 3 hệ: Tháp (塔), Trùng sinh (转生), Thần khí (神器) có dữ liệu trên server PC không.
Quét tên tệp + nội dung .lua/.txt/.ini của server1 (GBK). In tệp khớp đầu tiên cho mỗi hệ.
"""
import os, re
SRV = r"E:\ALL JX\NEWEST\server clone\server1"
TU = {"Tháp (塔)": ["塔"], "Trùng sinh (转生)": ["转生", "重生"], "Thần khí (神器)": ["神器"]}
UC = {"Tháp (塔)": ["thap"], "Trùng sinh (转生)": ["trungsinh"], "Thần khí (神器)": ["thankhi"]}
ket = {k: [] for k in TU}
n = 0
for goc, _, files in os.walk(SRV):
    if any(x in goc.lower() for x in ("\\logs", "\\backup", "\\log\\")):
        continue
    for f in files:
        if not f.lower().endswith((".lua", ".txt", ".ini")):
            continue
        p = os.path.join(goc, f)
        n += 1
        for he, tu in TU.items():
            for t in tu:
                if t in f:
                    if len(ket[he]) < 6:
                        ket[he].append(("TÊN TỆP", os.path.relpath(p, SRV)))
                    break
print("đã quét", n, "tệp .lua/.txt/.ini")
for he, ds in ket.items():
    print("\n==", he, "->", len(ds), "khớp tên tệp")
    for loai, p in ds[:6]:
        print("   ", loai, p)
