import sys, struct, re
sys.path.insert(0, ".")
import gamefs

nm = r"\maps\两湖区\巴陵县\v_090\082_region_c.dat"
b = gamefs.read(nm)
print("len", len(b), "grid @", len(b) - 2048)
print("header 52:", b[:52].hex())
blk = b[52:2100]
print("\n-- 120 byte đầu của khối 2048 (52..2100) --")
print(blk[:120].hex())
print("ASCII:", re.sub(rb"[^\x20-\x7e]", b".", blk[:120]))
print("\n-- các chuỗi .spr trong khối này --")
for m in list(re.finditer(rb"\\[\x20-\x7e\x80-\xff]{2,80}?\.spr", blk))[:6]:
    P = m.start()
    pre = blk[max(0, P - 60):P]
    print("  off=%4d %s" % (P, m.group().decode("gbk", "replace")))
    print("      trước 60 byte:", pre.hex())
print("\n-- 2048 có chia hết cho 56/60/64 không:", 2048 / 56, 2048 / 64, 2048 / 60)
# đếm số chuỗi .spr trong toàn file
print("\ntổng .spr trong file:", len(re.findall(rb"\.spr", b)))
EOF = None
